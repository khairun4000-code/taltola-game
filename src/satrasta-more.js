import * as THREE from 'three';
import { createConfiguredGLTFLoader } from './gltf-loader.js';
import { box, cylinder, rodBetween, mergeStaticMeshes } from './scene-utils.js';
import { decorateCorridorPole } from './khulna-street-props.js';
import { createTripoFoliageBatcher } from './tripo-median-foliage.js';
import {
  seeded,
  addRotBox,
  applyWorldPlanarUV,
  makeTileFloorTexture,
  makeMenuBoardTexture,
  makeDoctorScheduleBoardMaterial,
  createSatrastaKit,
  addSignBox,
  addSplitAcUnit,
  addPottedLeafyPalm,
  addSidewalkBench,
  addCollapsibleScissorGate,
  addCutout3DCalligraphy,
  addSidewalkStandee,
  addReal3DStorefrontBay,
  addSteelTrussRooftopBillboard,
  buildSatrastaMultiBayBuilding,
  buildSatrastaKmpBox,
  addSolarMedianStreetlamp,
  addHighMast12Floodlight,
  addTeaTableProps,
  buildSatrastaShopkeeperNPC,
  buildSatrastaHandheldConsumable,
} from './satrasta-more-kit.js';

/**
 * SATRASTA MORE (খুলনা সাতরাস্তার মোড় · 7 Rasta More) & FULL 315m KDA AVENUE (N7) — ROYAL-PARITY AAA EDITION
 * World Center: (-1030.0, -292.0) | Welded 1:1 to Royal More West Exit (-836..-842) -> West KDA (-1148.0)
 *
 * Signature Features:
 *  1. 1:1 Seamless Weld with Royal More: Identical world-planar dry bitumen tarmac, KCC red-and-grey
 *     herringbone brick pavers (`khulna_pavers.webp`), painted black/yellow & black/white curbs, and
 *     zero-gap gateway commercial blocks bridging Prince Hospital & MR Paribahan directly into KDA Avenue.
 *  2. Authentic 7-Road Junction & Banyan Monument Plaza: Segmented black/yellow island collar, Tripo 3D
 *     Matte-Black Leafless Banyan Monument (`satrasta_banyan_monument.glb`), 6 Yellow Police Pyramid Blocks,
 *     Stainless-Railed Black Granite Stele, Tiled Bakul Tree Bench, KMP Traffic Police Box & 16.5m 12-LED
 *     High-Mast Crown Floodlight ("বারোপল").
 *  3. 100% Multi-Bay 3D Storefronts + 9 New 1K Satrasta Interior/Ad WebP Textures: Every building features
 *     recessed 1.35m illuminated 3D shop interiors or real weathered shutters, brushed ACP cassette cladding,
 *     `mezzanine_window.webp` commercial glazing, GREE split ACs, A-frame standees & X-braced steel-truss
 *     rooftop billboards.
 *  4. 5 Full Walk-In Landmarks Preserved & Upgraded: Kacchi Ghor Khulna, Star Kabab & Green Line, Shamim Hotel
 *     & Trust Bank, Al-Madina Bakery & Billal Bhai Viral Malta Tea House, and 5-Story Walkable Shimla Plaza
 *     Kacchi Bhai (GF -> 2F -> 3F -> 4F VIP Halls).
 */

export const SATRASTA_MORE_CENTER = { x: -1030.0, z: -292.0 };

function sampleSpline2D(ctrlPts, subdivisions = 36) {
  if (ctrlPts.length <= 2) return ctrlPts;
  const v3 = ctrlPts.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(v3, false, 'centripetal', 0.35);
  return curve.getPoints(subdivisions).map((p) => [p.x, p.z]);
}

export function buildSatrastaMoreDistrict(parent, m, _botanicalFoliage = null) {
  const CX = SATRASTA_MORE_CENTER.x; // -1030.0
  const CZ = SATRASTA_MORE_CENTER.z; // -292.0

  const root = new THREE.Group();
  root.name = 'KhulnaLandmark_SatrastaMore';
  const staticG = new THREE.Group();
  const dynamicG = new THREE.Group();
  const liveG = new THREE.Group();
  liveG.name = 'SatrastaMore_LiveActors';
  root.add(staticG, dynamicG, liveG);
  parent.add(root);

  const bank = createSatrastaKit(m);
  const tripoFoliage = createTripoFoliageBatcher(root, m.shaderUniforms);
  const TRIPO_IXORA_URL = './assets/kda_median_ixora_bush.glb';
  const TRIPO_HEDGE_URL = './assets/kda_median_green_hedge.glb';
  const TRIPO_ASHOK_URL = './assets/kda_median_ashok_tree.glb';
  const TRIPO_BAKUL_URL = './assets/satrasta_bakul_tree.glb';

  let currentQuality = 'high';
  let currentSoftwareFast = false;
  let currentEnvMap = null;
  const banyanState = { meshes: [], materials: [] };

  const tileFloorMat = new THREE.MeshStandardMaterial({
    map: makeTileFloorTexture('#ece8df', '#ded8ca', '#b5ad9d'),
    roughness: 0.32,
    metalness: 0.05,
  });
  const luxuryMarbleMat = new THREE.MeshStandardMaterial({
    map: makeTileFloorTexture('#f5f1e8', '#e5dbc6', '#c4a25e'),
    roughness: 0.22,
    metalness: 0.08,
  });
  const kacchiGhorFloorMat = new THREE.MeshStandardMaterial({
    map: makeTileFloorTexture('#f0ebe0', '#d5dfd4', '#a4b0a2'),
    roughness: 0.26,
    metalness: 0.06,
  });

  // Physics, Walkable Slabs, Stairs, Doors, Seats & Interior Culling Registries
  const circles = [];
  const obbs = [];
  const walkableSlabs = [];
  const stairRamps = [];
  const interactiveDoors = [];
  const animatedFans = [];
  const animatedShopkeepers = [];
  const animatedRotisseries = [];
  const animatedSteamPuffs = [];
  const serviceStations = [];
  const seats = [];
  const interiorGroups = [];
  const shopZones = [];
  const handheldConsumable = buildSatrastaHandheldConsumable(bank);
  root.add(handheldConsumable.holder);
  const consumeState = {
    active: false,
    timer: 0,
    duration: 6.2,
    variant: 'malta_tea',
    label: '',
  };

  function registerServiceStation({
    id,
    x,
    z,
    y = 0.18,
    radius = 2.65,
    items,
  }) {
    serviceStations.push({
      id,
      x,
      z,
      y,
      radius,
      selectedIndex: 0,
      items,
    });
  }

  function spawnAnimatedSteam(worldX, worldY, worldZ, count = 3, spread = 0.10) {
    const smMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, depthWrite: false });
    for (let i = 0; i < count; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.055 + i * 0.015, 7, 5), smMat);
      const ox = worldX + (i - (count - 1) * 0.5) * spread;
      puff.position.set(ox, worldY + i * 0.14, worldZ);
      liveG.add(puff);
      animatedSteamPuffs.push({ mesh: puff, baseX: ox, baseY: worldY, baseZ: worldZ, phase: i * 2.1 + (worldX * 0.3) });
    }
  }

  const addCircle = (x, z, r, maxH = 12, minH = -1) => circles.push({ x, z, r, minH, maxH });
  const addOBB = (cx, cz, width, depth, rotY = 0, maxH = 18, minH = -1) => obbs.push({
    cx, cz, hx: width * 0.5, hz: depth * 0.5, cos: Math.cos(rotY), sin: Math.sin(rotY), minH, maxH,
  });
  const addWalkableSlab = (cx, cz, width, depth, rotY = 0, topY = 0.162) => walkableSlabs.push({
    cx, cz, hx: width * 0.5, hz: depth * 0.5, cos: Math.cos(rotY), sin: Math.sin(rotY), topY,
  });

  function addSpinningFan(lx, ly, lz, parentG) {
    const fg = new THREE.Group();
    fg.position.set(lx, ly, lz);
    parentG.add(fg);
    cylinder(fg, 0.02, 0.02, 0.30, [0, -0.15, 0], bank.stainlessChrome, 6);
    const rotor = new THREE.Group();
    rotor.position.set(0, -0.30, 0);
    fg.add(rotor);
    cylinder(rotor, 0.13, 0.13, 0.06, [0, 0, 0], bank.modernWhite, 8);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.014, 0.11), bank.modernWhite);
      blade.position.set(Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32);
      blade.rotation.y = -a;
      rotor.add(blade);
    }
    animatedFans.push(rotor);
  }

  function addChandelier(parentG, x, y, z) {
    cylinder(parentG, 0.02, 0.02, 0.45, [x, y - 0.22, z], bank.brass, 6);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.028, 8, 20), bank.brass);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, y - 0.48, z);
    parentG.add(ring);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), bank.lampGlow);
      bulb.position.set(x + Math.cos(a) * 0.46, y - 0.42, z + Math.sin(a) * 0.46);
      parentG.add(bulb);
    }
  }

  function addIndoorSplitAC(parentG, x, y, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    box(g, [1.05, 0.30, 0.24], [0, 0, 0], bank.modernWhite);
    box(g, [0.95, 0.05, 0.26], [0, -0.09, 0.02], bank.steelDark);
    parentG.add(g);
  }

  function addNaturalShadeTree(x, z, scale = 1.0, trunkBaseY = 0.24) {
    tripoFoliage.add(TRIPO_BAKUL_URL, x, trunkBaseY - 0.04, z, 5.6 * scale, 0.55, {
      scaleXZ: 1.02,
      swayAmp: 0.024,
      castShadow: true,
    });
  }

  function addWeepingAshokSapling(x, z, baseY = 0.25, seedVal = 1) {
    const rnd = seeded(Math.abs(Math.round(x * 13 + z * 17 + seedVal * 29)));
    const h = 3.05 + rnd() * 0.75;
    tripoFoliage.add(TRIPO_ASHOK_URL, x, baseY - 0.03, z, h, rnd() * Math.PI * 2, {
      scaleXZ: 0.96,
      swayAmp: 0.028,
      castShadow: true,
    });
  }

  function addDoubleLamp(x, z, rotY = 0) {
    addSolarMedianStreetlamp(staticG, dynamicG, bank, x, z, rotY);
  }

  function addNaturalPlantedMedianStrip(pts, width = 1.56, { withLamps = true, withSaplings = true } = {}) {
    let runDist = 0;
    let nextLamp = 16.0;
    let nextSapling = 7.0;
    let nextRing = 11.0;
    let curbIndex = 0;
    let shrubSerial = 0;

    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.45) continue;
      const yaw = Math.atan2(dx, dz);
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      const nx = Math.cos(yaw);
      const nz = -Math.sin(yaw);

      const steps = Math.max(1, Math.round(segLen / 1.15));
      const blockL = segLen / steps;
      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps;
        const sx = x0 + dx * t;
        const sz = z0 + dz * t;
        const cm = (curbIndex++ % 2 === 0) ? bank.curbStoneBlack : bank.curbStoneYellow;
        for (const sgn of [-1, 1]) {
          const off = (width * 0.5 - 0.11) * sgn;
          addRotBox(staticG, [0.22, 0.28, blockL - 0.025], [sx + nx * off, 0.14, sz + nz * off], cm, yaw, { castShadow: false });
        }
      }

      addRotBox(staticG, [width - 0.42, 0.23, segLen + 0.08], [mx, 0.125, mz], bank.soilBed, yaw, { castShadow: false, uvScale: 2.2 });

      for (const sgn of [-1, 1]) {
        const off = (width * 0.5 - 0.13) * sgn;
        rodBetween(staticG, [x0 + nx * off, 0.50, z0 + nz * off], [x1 + nx * off, 0.50, z1 + nz * off], 0.008, bank.steelDark, 4);
        rodBetween(staticG, [x0 + nx * off, 0.36, z0 + nz * off], [x1 + nx * off, 0.36, z1 + nz * off], 0.008, bank.steelDark, 4);
        if (i % 2 === 0) {
          cylinder(staticG, 0.015, 0.017, 0.40, [x0 + nx * off, 0.42, z0 + nz * off], bank.terracotta, 5);
        }
      }

      const rnd = seeded(Math.abs(Math.round(mx * 19 + mz * 29 + i * 7)));
      const tufts = Math.max(2, Math.round(segLen / 0.96));
      for (let k = 0; k < tufts; k++) {
        const t = (k + 0.5) / tufts;
        const lat = (rnd() - 0.5) * Math.min(0.22, Math.max(0.06, width - 1.28));
        const px = x0 + dx * t + nx * lat;
        const pz = z0 + dz * t + nz * lat;
        const hBase = 0.62 + rnd() * 0.18;
        tripoFoliage.add(TRIPO_HEDGE_URL, px, 0.18, pz, hBase, rnd() * Math.PI * 2, {
          scaleXZ: 1.10 + rnd() * 0.14,
          swayAmp: 0.016,
          castShadow: false,
          maxDist: 86,
        });
        if ((shrubSerial++ % 3) === 1) {
          tripoFoliage.add(TRIPO_IXORA_URL, px + (rnd() - 0.5) * 0.12, 0.24, pz + (rnd() - 0.5) * 0.12, 0.68 + rnd() * 0.16, rnd() * Math.PI * 2, {
            scaleXZ: 0.94 + rnd() * 0.10,
            swayAmp: 0.020,
            castShadow: false,
            maxDist: 76,
          });
        }
      }

      const grassSteps = Math.max(2, Math.round(segLen / 1.45));
      for (let g = 0; g < grassSteps; g++) {
        const t = (g + 0.5) / grassSteps;
        for (const sgn of [-1, 1]) {
          const gLat = sgn * Math.max(0.18, width * 0.5 - 0.52);
          tripoFoliage.add('./assets/durba_grass_3d.glb', x0 + dx * t + nx * gLat, 0.21, z0 + dz * t + nz * gLat, 0.22 + rnd() * 0.10, rnd() * Math.PI * 2, {
            scaleXZ: 0.85,
            swayAmp: 0.015,
            castShadow: false,
            maxDist: 56,
          });
        }
      }

      const segEndDist = runDist + segLen;
      while (nextRing < segEndDist) {
        const t = (nextRing - runDist) / segLen;
        const rx = x0 + dx * t;
        const rz = z0 + dz * t;
        cylinder(staticG, 0.36, 0.38, 0.38, [rx, 0.40, rz], bank.concreteRing, 12);
        tripoFoliage.add(TRIPO_IXORA_URL, rx, 0.46, rz, 0.66, (nextRing * 0.7) % (Math.PI * 2), {
          scaleXZ: 0.90,
          swayAmp: 0.018,
          castShadow: false,
          maxDist: 86,
        });
        nextRing += 16.5;
      }
      if (withSaplings) {
        while (nextSapling < segEndDist) {
          const t = (nextSapling - runDist) / segLen;
          addWeepingAshokSapling(x0 + dx * t, z0 + dz * t, 0.23, Math.round(nextSapling));
          nextSapling += 14.0;
        }
      }
      if (withLamps) {
        while (nextLamp < segEndDist) {
          const t = (nextLamp - runDist) / segLen;
          addDoubleLamp(x0 + dx * t, z0 + dz * t, yaw);
          nextLamp += 30.0;
        }
      }

      addOBB(mx, mz, width, segLen, yaw, 0.90);
      runDist = segEndDist;
    }
  }

  const PITCH_UV_SCALE = 6.4;

  function addSmoothRoadRibbon(pts, width, y = 0.0221) {
    const pos = [];
    const norm = [];
    const uv = [];
    const idx = [];
    const halfW = width * 0.5;

    for (let i = 0; i < pts.length; i++) {
      const [px, pz] = pts[i];
      let tx = 0;
      let tz = 0;
      if (i < pts.length - 1) {
        tx += pts[i + 1][0] - px;
        tz += pts[i + 1][1] - pz;
      }
      if (i > 0) {
        tx += px - pts[i - 1][0];
        tz += pz - pts[i - 1][1];
      }
      const len = Math.hypot(tx, tz) || 1;
      const nx = (-tz / len) * halfW;
      const nz = (tx / len) * halfW;

      const lx = px - nx;
      const lz = pz - nz;
      const rx = px + nx;
      const rz = pz + nz;

      pos.push(lx, y, lz, rx, y, rz);
      norm.push(0, 1, 0, 0, 1, 0);
      uv.push(lx / PITCH_UV_SCALE, lz / PITCH_UV_SCALE, rx / PITCH_UV_SCALE, rz / PITCH_UV_SCALE);

      if (i < pts.length - 1) {
        const b = i * 2;
        idx.push(b, b + 1, b + 3, b, b + 3, b + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, bank.asphalt);
    mesh.receiveShadow = true;
    staticG.add(mesh);
    return mesh;
  }

  function addFlatRoadStripe(w, l, cx, y, cz, mat, yaw) {
    const geo = new THREE.PlaneGeometry(w, l);
    geo.rotateX(-Math.PI * 0.5);
    geo.rotateY(yaw);
    geo.translate(cx, y, cz);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    staticG.add(mesh);
    return mesh;
  }

  function addRoadMarkings(pts, width, { dashedWhite = false, dashedYellow = false, whiteEdges = false, y = 0.0242 } = {}) {
    const halfW = width * 0.5;
    let dashAcc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.35) continue;
      const yaw = Math.atan2(dx, dz);
      const nx = dz / segLen;
      const nz = -dx / segLen;
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;

      if (whiteEdges) {
        const edgeOff = halfW - 0.55;
        for (const sgn of [-1, 1]) {
          addFlatRoadStripe(0.11, segLen + 0.10, mx + nx * edgeOff * sgn, y, mz + nz * edgeOff * sgn, bank.roadLineWhite, yaw);
        }
      }
      if (dashedWhite || dashedYellow) {
        const lineMat = dashedYellow ? bank.roadLineYellow : bank.roadLineWhite;
        const step = 7.4;
        let d = ((step - (dashAcc % step)) % step);
        while (d + 1.8 < segLen) {
          const t = (d + 1.4) / segLen;
          addFlatRoadStripe(0.13, 2.6, x0 + dx * t, y, z0 + dz * t, lineMat, yaw);
          d += step;
        }
        dashAcc += segLen;
      }
    }
  }

  function addSidewalkAlongPolyline(pts, roadHalfW, sideSign, { walkWidth = 2.4, curbMat = bank.curbBlackYellow, addGrates = true } = {}) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.4) continue;
      const yaw = Math.atan2(dx, dz);
      const nx = (dz / segLen) * sideSign;
      const nz = (-dx / segLen) * sideSign;
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;

      const curbOff = roadHalfW + 0.13;
      addRotBox(staticG, [0.26, 0.18, segLen + 0.24], [mx + nx * curbOff, 0.09, mz + nz * curbOff], curbMat, yaw, { castShadow: false, uvScale: 1.7 });

      const walkOff = roadHalfW + 0.26 + walkWidth * 0.5;
      const wx = mx + nx * walkOff;
      const wz = mz + nz * walkOff;
      addRotBox(staticG, [walkWidth, 0.16, segLen + 0.28], [wx, 0.08, wz], bank.footpath, yaw, { castShadow: false, uvScale: 1.55 });
      addWalkableSlab(wx - nx * 0.13, wz - nz * 0.13, walkWidth + 0.26, segLen + 0.20, yaw, 0.16);

      if (addGrates && i % 3 === 1) {
        const grateOff = roadHalfW - 0.28;
        addRotBox(staticG, [0.44, 0.008, 0.82], [mx + nx * grateOff, 0.024, mz + nz * grateOff], bank.drainGrate, yaw, { castShadow: false });
      }
    }
  }

  function addZebraCrosswalk(cx, cz, yaw, roadWidth = 8.0) {
    const nx = Math.cos(yaw);
    const nz = -Math.sin(yaw);
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const stripes = Math.max(4, Math.floor(roadWidth / 0.98));
    const start = -((stripes - 1) * 0.92) * 0.5;
    for (let i = 0; i < stripes; i++) {
      const off = start + i * 0.92;
      addFlatRoadStripe(0.42, 2.25, cx + nx * off, 0.0246, cz + nz * off, bank.roadLineWhite, yaw);
    }
    addFlatRoadStripe(roadWidth - 0.8, 0.30, cx + fx * 1.95, 0.0246, cz + fz * 1.95, bank.roadLineWhite, yaw);
  }

  function addDetailedDiningBooth(intG, tx, tz, cushionMat, toWorld, seatYaw, seatLabel, fy = 0.18, serviceId = null, tableProp = null) {
    box(intG, [1.90, 0.07, 1.06], [tx, 0.76, tz], bank.darkWood);
    box(intG, [1.92, 0.02, 0.34], [tx, 0.80, tz], cushionMat);
    box(intG, [0.14, 0.74, 0.54], [tx, 0.37, tz], bank.steelDark);
    box(intG, [0.68, 0.05, 0.68], [tx, 0.03, tz], bank.steelDark);
    for (const px of [-0.50, 0.50]) {
      cylinder(intG, 0.14, 0.11, 0.03, [tx + px, 0.815, tz - 0.26], bank.porcelain, 10);
      cylinder(intG, 0.14, 0.11, 0.03, [tx + px, 0.815, tz + 0.26], bank.porcelain, 10);
      cylinder(intG, 0.04, 0.032, 0.11, [tx + px + 0.19, 0.855, tz - 0.26], bank.modernWhite, 8);
      cylinder(intG, 0.04, 0.032, 0.11, [tx + px + 0.19, 0.855, tz + 0.26], bank.modernWhite, 8);
    }
    if (tableProp) {
      addTeaTableProps(intG, bank, tx, 0.81, tz, tableProp);
    } else {
      box(intG, [0.22, 0.08, 0.12], [tx, 0.84, tz], bank.brass);
    }
    for (const szOff of [-0.84, 0.84]) {
      box(intG, [1.84, 0.44, 0.48], [tx, 0.22, tz + szOff], cushionMat);
      box(intG, [1.84, 0.54, 0.12], [tx, 0.68, tz + szOff + Math.sign(szOff) * 0.20], cushionMat);
    }
    const sw = toWorld(tx, tz + 0.82);
    seats.push({ seatX: sw.x, seatZ: sw.z, seatY: 0.46, yaw: seatYaw, fy, label: seatLabel, shopServiceId: serviceId });
    const sw2 = toWorld(tx, tz - 0.82);
    seats.push({ seatX: sw2.x, seatZ: sw2.z, seatY: 0.46, yaw: seatYaw + Math.PI, fy, label: seatLabel, shopServiceId: serviceId });
  }

  function addRusticTeaAddaTable(intG, tx, tz, toWorld, seatYaw, seatLabel, fy = 0.18, serviceId = 'billal_tea') {
    // Classic Bangladeshi tea-stall wooden table + 2 rustic benches + bKash QR plaque + steaming Malta & Malai Cha cups!
    box(intG, [1.68, 0.06, 0.88], [tx, 0.74, tz], bank.warmWood);
    for (const [lx, lz] of [[-0.74, -0.36], [0.74, -0.36], [-0.74, 0.36], [0.74, 0.36]]) {
      box(intG, [0.07, 0.72, 0.07], [tx + lx, 0.36, tz + lz], bank.darkWood);
    }
    addTeaTableProps(intG, bank, tx - 0.36, 0.77, tz - 0.12, 'malta');
    addTeaTableProps(intG, bank, tx + 0.38, 0.77, tz + 0.14, 'malai');
    const qrStand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.19, 0.02), bank.bkashNagadPlaque);
    qrStand.position.set(tx, 0.865, tz);
    intG.add(qrStand);

    for (const szOff of [-0.74, 0.74]) {
      box(intG, [1.62, 0.06, 0.36], [tx, 0.44, tz + szOff], bank.warmWood);
      box(intG, [0.08, 0.42, 0.32], [tx - 0.68, 0.21, tz + szOff], bank.darkWood);
      box(intG, [0.08, 0.42, 0.32], [tx + 0.68, 0.21, tz + szOff], bank.darkWood);
    }
    const sA = toWorld(tx, tz + 0.74);
    seats.push({ seatX: sA.x, seatZ: sA.z, seatY: 0.48, yaw: seatYaw, fy, label: seatLabel, shopServiceId: serviceId });
    const sB = toWorld(tx, tz - 0.74);
    seats.push({ seatX: sB.x, seatZ: sB.z, seatY: 0.48, yaw: seatYaw + Math.PI, fy, label: seatLabel, shopServiceId: serviceId });
  }

  // ============================================================================
  // 1) FULL 315m KDA AVENUE ROADS, HERRINGBONE BRICK FOOTPATHS & 7-ROAD JUNCTION
  //    Welded 1:1 to Royal More West Exit at [-842.0, -292.5] & [-842.0, -285.0]!
  // ============================================================================
  box(staticG, [340, 0.02, 210], [-992, -0.048, -292], bank.urbanLot, { castShadow: false, uvScale: 16.0 });

  // Central Satrasta More Open Tarmac Plaza (r = 19.2m, world-planar seamless UVs!)
  const plazaGeo = new THREE.CircleGeometry(19.2, 64);
  plazaGeo.rotateX(-Math.PI / 2);
  plazaGeo.translate(CX, 0.0224, CZ);
  applyWorldPlanarUV(plazaGeo, PITCH_UV_SCALE);
  const plazaMesh = new THREE.Mesh(plazaGeo, bank.asphalt);
  plazaMesh.receiveShadow = true;
  staticG.add(plazaMesh);

  // Broad herringbone brick corner plazas around the 7-road roundabout perimeter (zero dirt edges!)
  for (const [apX, apZ, apW, apD, apYaw] of [
    [CX + 16.5, -304.8, 12.0, 9.5, 0.05],
    [CX - 18.0, -304.2, 12.0, 8.5, 0.0],
    [CX + 17.5, -279.6, 12.0, 8.5, 0.0],
    [CX - 18.5, -279.8, 12.0, 8.5, 0.0],
  ]) {
    addRotBox(staticG, [apW, 0.16, apD], [apX, 0.08, apZ], bank.footpath, apYaw, { castShadow: false, uvScale: 1.55 });
    addWalkableSlab(apX, apZ, apW, apD, apYaw, 0.16);
  }

  // 1a & 1b. GRAND 185m EAST KDA AVENUE DUAL-CARRIAGEWAY (Royal More Seam -842.0 -> Satrasta -1025.0)
  const kdaEastNorthPts = sampleSpline2D([
    [CX + 5.0, CZ - 4.2],
    [-990.0, -296.4],
    [-940.0, -296.4],
    [-892.0, -295.6],
    [-860.0, -294.2],
    [-842.0, -292.5],
  ], 42);

  const kdaEastSouthPts = sampleSpline2D([
    [CX + 5.0, CZ + 4.4],
    [-990.0, -287.2],
    [-940.0, -287.1],
    [-892.0, -286.8],
    [-860.0, -286.0],
    [-842.0, -285.0],
  ], 42);

  addSmoothRoadRibbon(kdaEastNorthPts, 9.2, 0.0221);
  addSmoothRoadRibbon(kdaEastSouthPts, 9.4, 0.0221);
  addRoadMarkings(kdaEastNorthPts.slice(3), 9.2, { dashedWhite: true, y: 0.0242 });
  addRoadMarkings(kdaEastSouthPts.slice(3), 9.4, { dashedWhite: true, y: 0.0242 });
  // Match Royal More 1:1: Black-and-Yellow curb on North KDA, Black-and-White curb on South KDA!
  addSidewalkAlongPolyline(kdaEastNorthPts.slice(2), 4.6, 1, { walkWidth: 2.55, curbMat: bank.curbBlackYellow, addGrates: true });
  addSidewalkAlongPolyline(kdaEastSouthPts.slice(2), 4.7, -1, { walkWidth: 2.55, curbMat: bank.curbBlackWhite, addGrates: true });

  // 2. WEST KDA AVENUE (N7 TOWARD MOYLAPOTA: -1038.5 -> -1148.0)
  const kdaWestPts = sampleSpline2D([
    [CX - 8.5, CZ],
    [CX - 40.0, CZ],
    [CX - 80.0, CZ],
    [CX - 118.0, CZ],
  ], 24);
  addSmoothRoadRibbon(kdaWestPts, 15.4, 0.0221);
  addRoadMarkings([[CX - 18.5, CZ - 4.15], [CX - 118.0, CZ - 4.15]], 6.9, { dashedWhite: true, y: 0.0242 });
  addRoadMarkings([[CX - 18.5, CZ + 4.15], [CX - 118.0, CZ + 4.15]], 6.9, { dashedWhite: true, y: 0.0242 });
  addSidewalkAlongPolyline(kdaWestPts.slice(2), 7.7, -1, { walkWidth: 2.45, curbMat: bank.curbBlackYellow, addGrates: true });
  addSidewalkAlongPolyline(kdaWestPts.slice(2), 7.7, 1, { walkWidth: 2.45, curbMat: bank.curbBlackYellow, addGrates: true });

  // 3-7. FIVE RADIAL ROADS OF 7 RASTA MORE (Connected 1:1 to Khulna OSM City Network!)
  const radialRoads = [
    { pts: sampleSpline2D([[CX - 7.5, CZ - 9.0], [CX - 32.0, -332.0], [CX - 65.0, -372.0]], 16), w: 10.6, y: 0.0218 }, // NW Majid Sarani
    { pts: sampleSpline2D([[CX + 5.5, CZ - 10.0], [CX + 22.0, -332.0], [CX + 42.0, -372.0]], 16), w: 9.6, y: 0.0218 }, // NNE Tarer Pukur Rd
    { pts: sampleSpline2D([[CX - 7.5, CZ + 9.0], [CX - 32.0, -252.0], [CX - 65.0, -214.0]], 16), w: 10.2, y: 0.0218 }, // SW Iqbalnagar Rd
    { pts: sampleSpline2D([[CX + 7.5, CZ + 9.5], [CX + 30.0, -254.0], [CX + 58.0, -218.0]], 16), w: 9.4, y: 0.0218 }, // SE Dolkhola Link
    { pts: sampleSpline2D([[CX - 0.2, CZ + 11.0], [CX, -252.0], [CX, -214.0]], 14), w: 7.8, y: 0.0218 },               // South Islampur Rd
  ];
  for (const r of radialRoads) {
    addSmoothRoadRibbon(r.pts, r.w, r.y);
    addRoadMarkings(r.pts.slice(2), r.w, { dashedYellow: true, y: 0.0242 });
    addSidewalkAlongPolyline(r.pts.slice(2), r.w * 0.5, 1, { walkWidth: 1.95, curbMat: bank.curbBlackYellow, addGrates: false });
    addSidewalkAlongPolyline(r.pts.slice(2), r.w * 0.5, -1, { walkWidth: 1.95, curbMat: bank.curbBlackYellow, addGrates: false });
  }

  addZebraCrosswalk(CX + 12.6, CZ - 5.35, Math.PI * 0.5, 6.4);
  addZebraCrosswalk(CX - 15.8, CZ - 4.15, -Math.PI * 0.5, 5.8);
  addZebraCrosswalk(CX - 15.8, CZ + 4.15, -Math.PI * 0.5, 5.8);
  addZebraCrosswalk(CX, CZ + 16.4, 0.0, 6.4);

  // Sidewalk passenger waiting benches along KDA Avenue
  for (const [bx, bz, byaw] of [
    [-878.0, -281.4, Math.PI],
    [-946.0, -281.2, Math.PI],
    [-904.0, -301.8, 0],
    [-968.0, -301.9, 0],
  ]) {
    addSidewalkBench(staticG, bank, bx, bz, byaw);
  }

  // ============================================================================
  // 2) SATRASTA MORE MONUMENT ISLAND, POLICE PYRAMIDS, KMP BOX & HIGH-MAST LIGHT
  // ============================================================================
  {
    addCircle(CX, CZ, 2.15, 9.5);

    // Segmented Black-and-Yellow Raised Concrete Island Collar + Flush Banyan Stone Plinth!
    const segCount = 24;
    const outerR = 1.98;
    for (let i = 0; i < segCount; i++) {
      const a = (i / segCount) * Math.PI * 2;
      const cm = i % 2 === 0 ? bank.curbStoneBlack : bank.curbStoneYellow;
      addRotBox(
        staticG,
        [0.24, 0.28, (2 * Math.PI * outerR) / segCount + 0.02],
        [CX + Math.cos(a) * outerR, 0.14, CZ + Math.sin(a) * outerR],
        cm,
        -a,
        { castShadow: false },
      );
    }
    const islandPaverGeo = new THREE.CylinderGeometry(1.88, 1.88, 0.22, 32);
    islandPaverGeo.translate(CX, 0.11, CZ);
    applyWorldPlanarUV(islandPaverGeo, 1.55);
    staticG.add(new THREE.Mesh(islandPaverGeo, bank.footpath));

    for (let u = 0; u < 4; u++) {
      const ua = (u / 4) * Math.PI * 2 + Math.PI * 0.25;
      cylinder(dynamicG, 0.09, 0.12, 0.10, [CX + Math.cos(ua) * 1.62, 0.24, CZ + Math.sin(ua) * 1.62], bank.uplightGold, 8);
    }

    // Tripo 3D Matte-Black Leafless Banyan Monument GLB (`satrasta_banyan_monument.glb`) seated flush inside collar!
    const banyanHolder = new THREE.Group();
    banyanHolder.name = 'SatrastaMore_TripoBlackBanyan3D';
    banyanHolder.position.set(CX, 0.02, CZ);
    root.add(banyanHolder);

    const fallbackGroup = new THREE.Group();
    cylinder(fallbackGroup, 0.36, 0.48, 4.4, [0, 2.30, 0], bank.steelDark, 10);
    banyanHolder.add(fallbackGroup);

    const gltfLoader = createConfiguredGLTFLoader();
    gltfLoader.load(
      './assets/satrasta_banyan_monument.glb',
      (gltf) => {
        const model = gltf.scene;
        const S = 5.05;
        model.scale.setScalar(S);
        model.position.set(0, 0.4893 * S - 0.01, 0);
        model.rotation.y = -0.45;

        const meshes = [];
        const mats = [];
        model.traverse((child) => {
          if (!child.isMesh) return;
          child.castShadow = currentQuality !== 'low' && !currentSoftwareFast;
          child.receiveShadow = !currentSoftwareFast;
          meshes.push(child);
          const ms = Array.isArray(child.material) ? child.material : [child.material];
          for (const mt of ms) {
            if (!mt) continue;
            mt.userData._origNormalMap = mt.normalMap || null;
            mt.userData._origRoughnessMap = mt.roughnessMap || null;
            if (currentQuality === 'low' || currentSoftwareFast) {
              mt.normalMap = null;
              mt.roughnessMap = null;
              mt.envMap = null;
              mt.envMapIntensity = 0;
            } else {
              mt.envMap = currentEnvMap;
              mt.envMapIntensity = 0.78;
            }
            mt.needsUpdate = true;
            mats.push(mt);
          }
        });

        fallbackGroup.removeFromParent();
        banyanHolder.add(model);
        banyanState.meshes = meshes;
        banyanState.materials = mats;
      },
      undefined,
      () => {},
    );

    // 6 Weathered Yellow Truncated-Pyramid Concrete Police Divider Blocks ("পুলিশকে সহায়তা করুন")
    const blockStart = [CX + 2.25, CZ + 1.85];
    const blockEnd = [CX + 7.95, CZ + 4.85];
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const bx = blockStart[0] + (blockEnd[0] - blockStart[0]) * t;
      const bz = blockStart[1] + (blockEnd[1] - blockStart[1]) * t;
      const pyrGeo = new THREE.CylinderGeometry(0.22, 0.38, 0.86, 4);
      pyrGeo.rotateY(Math.PI * 0.25);
      const pyr = new THREE.Mesh(pyrGeo, bank.policeBlock);
      pyr.position.set(bx, 0.43, bz);
      pyr.rotation.y = -0.46 + (i % 2) * 0.05;
      pyr.castShadow = true;
      pyr.receiveShadow = true;
      staticG.add(pyr);

      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 6, 12, Math.PI), bank.steelDark);
      loop.position.set(bx, 0.86, bz);
      loop.rotation.y = -0.46;
      staticG.add(loop);
      addCircle(bx, bz, 0.34, 0.95);
    }

    // KMP Traffic Police Control Box on NE Roundabout Apron & 16.5m 12-LED High-Mast Floodlight ("বারোপল") on West Median Nose!
    buildSatrastaKmpBox(staticG, dynamicG, bank, addCircle, CX + 13.6, -304.2, -0.35);
    addHighMast12Floodlight(staticG, dynamicG, bank, addCircle, CX - 11.2, CZ);

    // EAST KDA MEDIAN NOSE (-1021.2 .. -1011.8): U-Bumper + Railed Black Granite Stele + Tiled Bakul Bench!
    const noseZ = -291.8;
    const noseTipX = CX + 8.8;
    const noseMidX = CX + 13.4;
    for (let k = 0; k < 8; k++) {
      const kx = noseTipX + 0.55 + k * 1.15;
      const cm = k % 2 === 0 ? bank.curbStoneBlack : bank.curbStoneYellow;
      box(staticG, [1.12, 0.24, 0.20], [kx, 0.12, noseZ - 0.88], cm);
      box(staticG, [1.12, 0.24, 0.20], [kx, 0.12, noseZ + 0.88], cm);
    }
    box(staticG, [9.2, 0.228, 1.56], [noseMidX, 0.114, noseZ], bank.footpath, { uvScale: 1.55 });
    cylinder(staticG, 0.98, 0.98, 0.212, [noseTipX, 0.106, noseZ], bank.curbStoneYellow, 20);
    cylinder(staticG, 0.78, 0.78, 0.230, [noseTipX, 0.115, noseZ], bank.footpath, 20);
    addOBB(noseMidX, noseZ, 10.6, 1.98, 0, 1.15);

    const bumperArc = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.032, 8, 20, Math.PI), bank.steelDark);
    bumperArc.rotation.x = Math.PI / 2;
    bumperArc.rotation.z = Math.PI / 2;
    bumperArc.position.set(noseTipX + 0.05, 0.31, noseZ);
    staticG.add(bumperArc);
    for (const sz of [-0.84, 0, 0.84]) {
      cylinder(staticG, 0.025, 0.025, 0.16, [noseTipX + 0.05 + (sz === 0 ? -0.84 : 0), 0.23, noseZ + sz], bank.steelDark, 6);
    }

    const steleX = CX + 11.1;
    box(staticG, [1.22, 0.10, 0.96], [steleX, 0.29, noseZ], bank.porcelain);
    box(staticG, [0.84, 0.16, 0.44], [steleX, 0.42, noseZ], bank.blackGraniteStele);
    box(staticG, [0.16, 1.24, 0.72], [steleX, 1.12, noseZ], bank.blackGraniteStele);
    const archCrown = cylinder(staticG, 0.36, 0.36, 0.16, [steleX, 1.74, noseZ], bank.blackGraniteStele, 24);
    archCrown.rotation.z = Math.PI / 2;
    box(staticG, [0.18, 0.56, 0.035], [steleX, 1.72, noseZ], bank.modernWhite);

    const rHx = 1.18;
    const rHz = 0.76;
    for (const px of [-rHx, 0, rHx]) {
      for (const pz of [-rHz, rHz]) {
        cylinder(staticG, 0.022, 0.024, 0.58, [steleX + px, 0.53, noseZ + pz], bank.stainlessChrome, 8);
      }
    }
    for (const ry of [0.54, 0.78]) {
      rodBetween(staticG, [steleX - rHx, ry, noseZ - rHz], [steleX + rHx, ry, noseZ - rHz], 0.018, bank.stainlessChrome, 6);
      rodBetween(staticG, [steleX - rHx, ry, noseZ + rHz], [steleX + rHx, ry, noseZ + rHz], 0.018, bank.stainlessChrome, 6);
      rodBetween(staticG, [steleX - rHx, ry, noseZ - rHz], [steleX - rHx, ry, noseZ + rHz], 0.018, bank.stainlessChrome, 6);
      rodBetween(staticG, [steleX + rHx, ry, noseZ - rHz], [steleX + rHx, ry, noseZ + rHz], 0.018, bank.stainlessChrome, 6);
    }

    const bakulX = CX + 15.8;
    box(staticG, [1.55, 0.36, 1.44], [CX + 13.4, 0.40, noseZ], bank.benchTile);
    box(staticG, [1.30, 0.37, 1.20], [CX + 13.4, 0.405, noseZ], bank.soilBed);
    tripoFoliage.add(TRIPO_IXORA_URL, CX + 13.4, 0.56, noseZ, 0.82, 0.65, { scaleXZ: 1.05, swayAmp: 0.020, castShadow: true });
    box(staticG, [2.35, 0.48, 2.08], [bakulX, 0.46, noseZ], bank.benchTile);
    box(staticG, [2.42, 0.06, 2.14], [bakulX, 0.72, noseZ], bank.porcelain);
    box(staticG, [0.76, 0.14, 0.76], [bakulX, 0.76, noseZ], bank.darkConcrete);
    addNaturalShadeTree(bakulX, noseZ, 1.15, 0.78);
    addOBB(bakulX, noseZ, 2.42, 2.14, 0, 1.2);
    seats.push({ seatX: bakulX, seatZ: noseZ + 1.05, seatY: 0.75, yaw: 0, fy: 0.16, label: 'সাতরাস্তা বকুলতলার টাইলস বেদী' });
    seats.push({ seatX: bakulX, seatZ: noseZ - 1.05, seatY: 0.75, yaw: Math.PI, fy: 0.16, label: 'সাতরাস্তা বকুলতলার টাইলস বেদী' });

    // FULL 176m NATURAL PLANTED EAST KDA MEDIAN (-1012.0 -> Royal More -836.0)
    const kdaMedianSpline = sampleSpline2D([
      [CX + 18.0, -291.8],
      [-980.0, -291.8],
      [-935.0, -291.7],
      [-892.0, -291.2],
      [-860.0, -290.1],
      [-836.0, -288.0],
    ], 34);
    addNaturalPlantedMedianStrip(kdaMedianSpline, 1.56, { withLamps: true, withSaplings: true });

    // 3 Authentic Illuminated Median Pedestal Billboards spaced cleanly midway between solar lamp poles!
    for (const [bx, bz, title, sub, bg] of [
      [-982.5, -291.8, 'টানা ৪ বছর OOKLA FASTEST', 'banglalink 4G · KHULNA KDA AVENUE', '#ea580c'],
      [-922.5, -291.6, 'পরিচ্ছন্ন ও সবুজ খুলনা গড়ুন', 'খুলনা সিটি কর্পোরেশন · KCC', '#065f46'],
      [-862.5, -290.2, 'সবচেয়ে শক্তিশালী ৪জি', 'গ্রামীণফোন · কেডিএ এভিনিউ খুলনা', '#0284c7'],
    ]) {
      cylinder(staticG, 0.08, 0.095, 1.66, [bx, 0.83, bz], bank.modernWhite, 8);
      addSignBox(dynamicG, bank, {
        title, subtitle: sub, bg, fg: '#ffffff', accent: '#fde047', width: 448, height: 512, align: 'center',
      }, [bx, 2.75, bz], Math.PI * 0.5, 1.48, 2.05);
    }

    // West KDA Median Nose + Planted Median West (-1041.2 -> -1140.0)
    cylinder(staticG, 0.85, 0.88, 0.92, [CX - 11.2, 0.46, CZ], bank.acpMaroon, 16);
    cylinder(staticG, 0.94, 0.96, 0.22, [CX - 11.2, 0.11, CZ], bank.curbStoneYellow, 18);
    addCircle(CX - 11.2, CZ, 0.94, 2.8);
    cylinder(staticG, 0.08, 0.09, 1.70, [CX - 14.0, 0.85, CZ], bank.modernWhite, 8);
    addSignBox(dynamicG, bank, {
      title: 'সাতরাস্তা মোড় · কেডিএ এভিনিউ',
      subtitle: '← ময়লাপোতা মোড়  |  রয়্যাল মোড় →',
      bg: '#b45309', fg: '#ffffff', accent: '#fef08a', width: 512, height: 448, align: 'center',
    }, [CX - 14.0, 2.62, CZ], -Math.PI * 0.5, 1.52, 1.78);

    const westMedianSpline = sampleSpline2D([
      [CX - 12.6, CZ],
      [CX - 52.0, CZ],
      [CX - 110.0, CZ],
    ], 18);
    addNaturalPlantedMedianStrip(westMedianSpline, 1.44, { withLamps: true, withSaplings: true });

    // Clean Roadside Concrete Utility Poles with Khulna Bangla Posters (zero tangled overhead clutter!)
    const cornerPoles = [
      [-980.0, -303.2, 0.0],
      [-938.0, -303.0, 0.0],
      [-895.0, -302.4, 0.0],
      [-854.0, -301.2, 0.0],
      [-975.0, -280.2, Math.PI],
      [-930.0, -280.1, Math.PI],
      [-886.0, -279.8, Math.PI],
      [CX - 54.0, -302.0, 0.0],
    ];
    for (let i = 0; i < cornerPoles.length; i++) {
      const [px, pz, pyaw] = cornerPoles[i];
      cylinder(staticG, 0.10, 0.15, 9.0, [px, 4.5, pz], bank.darkConcrete, 8);
      addCircle(px, pz, 0.22, 9.0);
      decorateCorridorPole(dynamicG, px, pz, pyaw, 1420 + i);
    }
  }

  // ============================================================================
  // HELPER: ENTERABLE ROYAL-PARITY GROUND-FLOOR LANDMARK RESTAURANT / SHOP
  // ============================================================================
  function createEnterableLandmark({
    name, zoneLabel, cx, cz, rotY = 0, w, d, h = 4.05, upperFloors = 0,
    wallMat = bank.crispWhite, accentMat = bank.darkConcrete, floorMat = tileFloorMat,
    gfFasciaMat = null, doorWidth = 3.8, hasGlassDoor = false,
    openLeftSidePortal = false, openRightSidePortal = false,
    signTitle, signSub, signBg = '#143829', signFg = '#f8fafc', signAccent = '#eab308', signEmblem = null,
    leftWingBay = null, rightWingBay = null,
    upperSign = null, rooftopBillboard = null, customExterior = null,
    buildInterior,
  }) {
    const hw = w * 0.5;
    const hd = d * 0.5;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const toWorld = (lx, lz) => ({
      x: cx + lx * cosR + lz * sinR,
      z: cz - lx * sinR + lz * cosR,
    });

    const shopStatic = new THREE.Group();
    shopStatic.position.set(cx, 0, cz);
    shopStatic.rotation.y = rotY;
    staticG.add(shopStatic);

    const shopDyn = new THREE.Group();
    shopDyn.position.set(cx, 0, cz);
    shopDyn.rotation.y = rotY;
    dynamicG.add(shopDyn);

    // Interior tiled slab + continuous exterior herringbone brick sidewalk apron (including side portals!)
    box(shopStatic, [w, 0.18, d], [0, 0.09, 0], floorMat, { uvScale: 1.8 });
    const apronExtraL = openLeftSidePortal ? 3.4 : 0.7;
    const apronExtraR = openRightSidePortal ? 3.4 : 0.7;
    const apronW = w + apronExtraL + apronExtraR;
    const apronOffX = (apronExtraR - apronExtraL) * 0.5;
    box(shopStatic, [apronW, 0.162, 3.4], [apronOffX, 0.081, hd + 1.5], bank.footpath, { castShadow: false, uvScale: 1.55 });
    if (openLeftSidePortal) {
      box(shopStatic, [3.4, 0.162, d + 2.0], [-hw - 1.5, 0.081, 0.8], bank.footpath, { castShadow: false, uvScale: 1.55 });
      box(shopStatic, [0.52, 0.10, hd + 0.8], [-hw - 0.24, 0.12, (hd - 0.8) * 0.5], bank.marbleWhite, { uvScale: 1.2 });
      const sideAwnL = box(shopStatic, [1.45, 0.07, hd + 1.4], [-hw - 0.68, 2.86, (hd - 0.8) * 0.5 + 0.2], bank.corrugatedTin, { uvScale: 1.4 });
      sideAwnL.rotation.z = 0.15;
    }
    if (openRightSidePortal) {
      box(shopStatic, [3.4, 0.162, d + 2.0], [hw + 1.5, 0.081, 0.8], bank.footpath, { castShadow: false, uvScale: 1.55 });
      box(shopStatic, [0.52, 0.10, hd + 0.8], [hw + 0.24, 0.12, (hd - 0.8) * 0.5], bank.marbleWhite, { uvScale: 1.2 });
      const sideAwnR = box(shopStatic, [1.45, 0.07, hd + 1.4], [hw + 0.68, 2.86, (hd - 0.8) * 0.5 + 0.2], bank.corrugatedTin, { uvScale: 1.4 });
      sideAwnR.rotation.z = -0.15;
    }
    const slabCenter = toWorld(apronOffX, 0.9);
    addWalkableSlab(slabCenter.x, slabCenter.z, apronW, d + 4.2, rotY, 0.18);

    // Veined white marble entrance steps across the walk-in portal
    box(shopStatic, [doorWidth + 0.5, 0.10, 0.52], [0, 0.12, hd + 0.24], bank.marbleWhite, { uvScale: 1.2 });
    box(shopStatic, [Math.min(1.6, doorWidth * 0.45), 0.024, 0.52], [0, 0.175, hd + 0.56], bank.doormatGreen);

    box(shopStatic, [w + 0.30, 0.24, d + 0.30], [0, h, 0], bank.darkConcrete);
    box(shopStatic, [w - 0.48, 0.05, d - 0.48], [0, h - 0.14, 0], bank.ceilingBright, { castShadow: false });

    for (const px of [-hw + 0.20, hw - 0.20]) {
      box(shopStatic, [0.44, h, 0.44], [px, h * 0.5, hd - 0.06], accentMat, { uvScale: 1.2 });
      box(shopStatic, [0.50, 0.46, 0.50], [px, 0.23, hd - 0.06], bank.blackGranite);
      const cp = toWorld(px, hd - 0.06);
      addOBB(cp.x, cp.z, 0.46, 0.46, rotY, h);
    }

    const addLocalWall = (lx, lz, sw, sd, sy = h) => {
      box(shopStatic, [sw, sy, sd], [lx, sy * 0.5, lz], wallMat, { uvScale: 2.6 });
      const wp = toWorld(lx, lz);
      addOBB(wp.x, wp.z, sw, sd, rotY, sy);
    };
    if (openLeftSidePortal) {
      const backSegL = hd - 0.85;
      addLocalWall(-hw + 0.14, -hd + backSegL * 0.5, 0.28, backSegL);
      box(shopStatic, [0.32, h - 2.72, hd + 0.85], [-hw + 0.14, 2.72 + (h - 2.72) * 0.5, (hd - 0.85) * 0.5], gfFasciaMat || accentMat);
    } else {
      addLocalWall(-hw + 0.14, 0, 0.28, d);
    }
    if (openRightSidePortal) {
      const backSegR = hd - 0.85;
      addLocalWall(hw - 0.14, -hd + backSegR * 0.5, 0.28, backSegR);
      box(shopStatic, [0.32, h - 2.72, hd + 0.85], [hw - 0.14, 2.72 + (h - 2.72) * 0.5, (hd - 0.85) * 0.5], gfFasciaMat || accentMat);
    } else {
      addLocalWall(hw - 0.14, 0, 0.28, d);
    }
    addLocalWall(0, -hd + 0.14, w, 0.28);

    const sideW = (w - doorWidth) * 0.5;
    if (sideW > 0.45) {
      for (const [sgn, wingSpec] of [[-1, leftWingBay], [1, rightWingBay]]) {
        if ((sgn === -1 && openLeftSidePortal && !wingSpec) || (sgn === 1 && openRightSidePortal && !wingSpec)) {
          // Wrap-around open corner veranda — keep front corner open (`sideW`) for walk-in flow!
          continue;
        }
        const wx = sgn * (hw - sideW * 0.5);
        if (wingSpec) {
          if (wingSpec.walkInAtm) {
            // 100% WALK-IN 3D 24/7 ATM BOOTH!
            const atmRoomD = 3.2;
            const atmBackZ = hd - atmRoomD;
            addLocalWall(wx, atmBackZ, sideW, 0.24);
            addLocalWall(wx - sgn * (sideW * 0.5 - 0.12), hd - atmRoomD * 0.5, 0.24, atmRoomD);
            box(shopStatic, [0.32, h, 0.42], [wx - sgn * (sideW * 0.5 - 0.16), h * 0.5, hd - 0.08], wingSpec.pierMat || accentMat);
            // Glowing 3D CRM/ATM machine inside the walk-in booth!
            box(shopStatic, [0.96, 1.88, 0.72], [wx, 1.12, atmBackZ + 0.52], bank.modernSlate);
            const atmFace = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 1.72), bank.atmFront);
            atmFace.position.set(wx, 1.14, atmBackZ + 0.90);
            shopDyn.add(atmFace);
            const atmPosW = toWorld(wx, atmBackZ + 1.35);
            registerServiceStation({
              id: `atm_${Math.round(atmPosW.x)}`,
              x: atmPosW.x,
              z: atmPosW.z,
              radius: 2.15,
              items: [{
                prompt: `🏧 [E] ${wingSpec.title} থেকে ৳৫০০ টাকা তুলুন`,
                atmCash: 500,
                toast: `🏧 ${wingSpec.title}: ৳৫০০ ক্যাশ উত্তোলন সফল হয়েছে!`,
              }],
            });
          } else {
            const backWallZ = hd - 1.52;
            box(shopStatic, [sideW, h, 0.24], [wx, h * 0.5, backWallZ], wallMat);
            const wp = toWorld(wx, hd - 0.76);
            addOBB(wp.x, wp.z, sideW, 1.52, rotY, h);
            box(shopStatic, [0.30, h, 0.42], [wx - sgn * (sideW * 0.5 - 0.15), h * 0.5, hd - 0.08], wingSpec.pierMat || accentMat);
            addReal3DStorefrontBay(shopStatic, shopDyn, bank, {
              cx: wx,
              frontZ: hd - 0.10,
              w: sideW - 0.42,
              h: 2.64,
              baseY: 0.18,
              kind: wingSpec.kind || 'glass',
              shutterMat: wingSpec.shutterMat || bank.shutterNavy,
              interiorKind: wingSpec.interiorKind || 'atm',
              redBandGlass: Boolean(wingSpec.redBandGlass),
              steps: wingSpec.steps ?? 1,
              stepMat: bank.blackGranite,
            });
          }
          if (wingSpec.title) {
            addSignBox(shopDyn, bank, {
              title: wingSpec.title,
              subtitle: wingSpec.sub || '',
              bg: wingSpec.bg || '#0f172a',
              fg: wingSpec.fg || '#ffffff',
              accent: wingSpec.accent || '#fde047',
              emblem: wingSpec.emblem || null,
              frameless: true,
              width: 448,
              height: 136,
              align: wingSpec.emblem ? 'left' : 'center',
            }, [wx, 3.46, hd + 0.26], 0, sideW - 0.16, 0.98);
          }
        } else {
          // Clear architectural display window looking straight into the walk-in restaurant!
          addLocalWall(wx, hd - 0.14, sideW, 0.28, 0.88);
          const winH = h - 1.30;
          const winY = 0.88 + winH * 0.5;
          const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(sideW - 0.18, winH), bank.shopClearGlass);
          glassPane.position.set(wx, winY, hd - 0.10);
          glassPane.renderOrder = 2;
          shopDyn.add(glassPane);
          box(shopStatic, [sideW, 0.07, 0.16], [wx, 0.91, hd - 0.10], bank.acpBlack);
          box(shopStatic, [sideW, 0.07, 0.16], [wx, h - 0.40, hd - 0.10], bank.acpBlack);
          box(shopStatic, [0.06, winH, 0.14], [wx, winY, hd - 0.10], bank.acpBlack);
        }
      }
    }

    const headerMat = gfFasciaMat || accentMat;
    box(shopStatic, [w + 0.10, h - 2.72, 0.32], [0, 2.72 + (h - 2.72) * 0.5, hd - 0.02], headerMat, { uvScale: 2.0 });

    // Corrugated rusted tin passenger sun-awning + Contact AO strip + warm LED soffit bulbs
    const awn = box(shopStatic, [w + 0.3, 0.07, 1.55], [0, 2.88, hd + 0.72], bank.corrugatedTin, { uvScale: 1.4 });
    awn.rotation.x = 0.15;
    for (let lx = -hw + 1.8; lx <= hw - 1.8; lx += 3.2) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), bank.lampGlow);
      b.position.set(lx, 2.76, hd + 0.72);
      shopDyn.add(b);
    }

    if (signTitle) {
      const mainSignW = (leftWingBay || rightWingBay)
        ? Math.min(doorWidth + (leftWingBay ? 0 : sideW) + (rightWingBay ? 0 : sideW) - 0.25, 13.8)
        : Math.min(w - 0.4, 14.8);
      const mainSignX = ((leftWingBay ? sideW * 0.5 : 0) - (rightWingBay ? sideW * 0.5 : 0));
      addSignBox(shopDyn, bank, {
        title: signTitle,
        subtitle: signSub,
        bg: signBg,
        fg: signFg,
        accent: signAccent,
        emblem: signEmblem,
        floodlights: 3,
        width: 896,
        height: 200,
        align: signEmblem ? 'left' : 'center',
      }, [mainSignX, h - 0.46, hd + 0.26], 0, mainSignW, 1.12);
    }

    if (hasGlassDoor) {
      const piv = new THREE.Group();
      piv.position.set(-doorWidth * 0.5 + 0.06, 0.18, hd - 0.12);
      const dg = new THREE.Group();
      const dw = doorWidth * 0.48;
      box(dg, [dw, 2.46, 0.05], [dw * 0.5, 1.23, 0], bank.glassClearTint, { castShadow: false });
      box(dg, [dw, 0.07, 0.08], [dw * 0.5, 2.44, 0], bank.acpBlack);
      box(dg, [dw, 0.07, 0.08], [dw * 0.5, 0.04, 0], bank.acpBlack);
      box(dg, [0.04, 0.54, 0.12], [dw - 0.14, 1.20, 0], bank.stainlessChrome);
      piv.add(dg);
      piv.rotation.y = Math.PI * 0.52;
      shopDyn.add(piv);
      const dwPos = toWorld(0, hd);
      interactiveDoors.push({
        label: name, pivot: piv, x: dwPos.x, z: dwPos.z, open: true, angle: Math.PI * 0.52, openAngle: Math.PI * 0.52,
      });
    }

    const flH = 3.12;
    const topY = h + upperFloors * flH;
    if (upperFloors > 0) {
      const upH = upperFloors * flH;
      const rnd = seeded(Math.abs(Math.round(cx * 13 + cz * 7)));
      box(shopStatic, [w, upH, d], [0, h + upH * 0.5, 0], wallMat, { uvScale: 3.0 });

      for (const sgn of [-1, 1]) {
        cylinder(shopStatic, 0.045, 0.045, topY, [sgn * (hw + 0.06), topY * 0.5, hd - 0.72], bank.pvcPipe, 7);
      }

      for (let f = 0; f < upperFloors; f++) {
        const fy = h + f * flH;
        box(shopStatic, [w + 0.30, 0.18, d + 0.30], [0, fy + flH, 0], bank.darkConcrete);
        for (let wx = -hw + 2.2; wx <= hw - 2.1; wx += 3.6) {
          const wy = fy + 1.54;
          const lit = rnd() > 0.68;
          const wm = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.52, 0.10), lit ? bank.mezWindowLit : bank.mezWindow);
          wm.position.set(wx, wy, hd + 0.02);
          (lit ? shopDyn : shopStatic).add(wm);
          box(shopStatic, [2.52, 0.10, 0.42], [wx, wy + 0.86, hd + 0.18], bank.darkConcrete);
          box(shopStatic, [2.36, 0.09, 0.22], [wx, wy - 0.82, hd + 0.10], accentMat);
          if (!(upperSign && f <= 1) && rnd() > 0.48 && Math.abs(wx) < hw - 3.2) {
            addSplitAcUnit(shopStatic, bank, [wx + 1.44, fy + 0.88, hd + 0.18]);
          }
        }
        // Side-elevation `mezzanine_window.webp` windows (zero blank side walls!)
        for (const sgn of [-1, 1]) {
          for (const wz of [-d * 0.24, d * 0.24]) {
            const swm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.44, 1.92), bank.mezWindow);
            swm.position.set(sgn * (hw + 0.02), fy + 1.54, wz);
            shopStatic.add(swm);
            box(shopStatic, [0.34, 0.09, 2.16], [sgn * (hw + 0.14), fy + 2.32, wz], bank.darkConcrete);
          }
        }
      }

      box(shopStatic, [w + 0.24, 0.88, 0.22], [0, topY + 0.44, hd], accentMat);
      box(shopStatic, [w + 0.24, 0.88, 0.22], [0, topY + 0.44, -hd], bank.darkConcrete);
      cylinder(shopStatic, 0.62, 0.66, 1.38, [-hw + 2.4, topY + 0.70, -hd + 2.2], bank.waterTank, 12);

      if (upperSign) {
        addSignBox(shopDyn, bank, upperSign, [0, h + 1.66, hd + 0.46], 0, Math.min(w - 0.8, 14.4), 1.18);
      }
    }

    if (rooftopBillboard) {
      addSteelTrussRooftopBillboard(shopStatic, shopDyn, bank, {
        x: rooftopBillboard.x || 0,
        baseY: topY + 0.06,
        z: hd - 0.65,
        rotY: rooftopBillboard.rotY || 0,
        w: rooftopBillboard.w || Math.min(w - 1.0, 16.8),
        h: rooftopBillboard.h || 7.4,
        legH: rooftopBillboard.legH || 1.45,
        variant: rooftopBillboard.variant ?? 0,
        twoSided: Boolean(rooftopBillboard.twoSided),
      });
    }

    customExterior?.(shopStatic, shopDyn, { w, d, h, hw, hd, topY, toWorld });

    const intG = new THREE.Group();
    intG.position.set(cx, 0.18, cz);
    intG.rotation.y = rotY;
    buildInterior(intG, shopDyn, toWorld, { w, d, h, hw, hd });
    mergeStaticMeshes(intG);
    root.add(intG);
    interiorGroups.push({ group: intG, cx, cz, maxDistSq: 78 * 78 });
    shopZones.push({ cx, cz, hx: hw, hz: hd, cos: cosR, sin: sinR, minY: -1, maxY: h + 0.5, label: zoneLabel });
  }

  // ============================================================================
  // HELPER: 100% WALK-IN MULTI-SHOP ARCADE BUILDING (FOR ALL NEIGHBORING SHOPS!)
  // ============================================================================
  function createWalkInMultiShopArcade({
    cx, cz, rotY = 0, w = 18.0, d = 11.4, floors = 4, gfH = 3.92,
    wallMat = bank.creamWall, trimMat = bank.darkConcrete, accentMat = bank.acpRed,
    rooftopBillboard = null, seed = 801, shops = [],
  }) {
    const hw = w * 0.5;
    const hd = d * 0.5;
    const flH = 3.05;
    const totalH = gfH + Math.max(0, floors - 1) * flH;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const toWorld = (lx, lz) => ({
      x: cx + lx * cosR + lz * sinR,
      z: cz - lx * sinR + lz * cosR,
    });

    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = rotY;
    staticG.add(g);

    const dg = new THREE.Group();
    dg.position.set(cx, 0, cz);
    dg.rotation.y = rotY;
    dynamicG.add(dg);

    const intG = new THREE.Group();
    intG.position.set(cx, 0.18, cz);
    intG.rotation.y = rotY;

    box(g, [w, 0.18, d], [0, 0.09, 0], tileFloorMat, { uvScale: 1.8 });
    box(g, [w + 1.6, 0.162, 3.4], [0, 0.081, hd + 1.5], bank.footpath, { castShadow: false, uvScale: 1.55 });
    const slabW = toWorld(0, 0.8);
    addWalkableSlab(slabW.x, slabW.z, w + 1.6, d + 4.0, rotY, 0.18);

    const addWall = (lx, lz, sw, sd, sy = gfH, mat = wallMat) => {
      box(g, [sw, sy, sd], [lx, sy * 0.5, lz], mat, { uvScale: 2.5 });
      const wp = toWorld(lx, lz);
      addOBB(wp.x, wp.z, sw, sd, rotY, sy);
    };

    // Solid outer shell walls (back, left, right) + bright cream subway tile interior lining!
    addWall(-hw + 0.15, 0, 0.30, d);
    addWall(hw - 0.15, 0, 0.30, d);
    addWall(0, -hd + 0.15, w, 0.30);
    const lTile = new THREE.Mesh(new THREE.PlaneGeometry(d - 0.5, gfH - 0.25), bank.creamSubwayTile);
    lTile.position.set(-hw + 0.32, (gfH - 0.25) * 0.5, 0);
    lTile.rotation.y = Math.PI * 0.5;
    intG.add(lTile);
    const rTile = new THREE.Mesh(new THREE.PlaneGeometry(d - 0.5, gfH - 0.25), bank.creamSubwayTile);
    rTile.position.set(hw - 0.32, (gfH - 0.25) * 0.5, 0);
    rTile.rotation.y = -Math.PI * 0.5;
    intG.add(rTile);
    box(g, [w + 0.28, 0.22, d + 0.28], [0, gfH, 0], trimMat);
    box(g, [w - 0.5, 0.05, d - 0.5], [0, gfH - 0.12, 0], bank.ceilingBright, { castShadow: false });

    const nShops = Math.max(1, shops.length);
    const bayW = w / nShops;

    for (let i = 0; i <= nShops; i++) {
      const px = -hw + i * bayW;
      const pMat = shops[Math.min(i, nShops - 1)]?.pierMat || accentMat;
      box(g, [0.34, gfH, 0.44], [px, gfH * 0.5, hd - 0.10], pMat);
      const pW = toWorld(px, hd - 0.10);
      addOBB(pW.x, pW.z, 0.36, 0.46, rotY, gfH);
      if (i > 0 && i < nShops) {
        addWall(px, -0.2, 0.24, d - 0.5, gfH, bank.creamSubwayTile);
      }
    }

    for (let b = 0; b < nShops; b++) {
      const sp = shops[b];
      const bx = -hw + (b + 0.5) * bayW;
      const doorW = Math.min(bayW - 1.5, 4.6);
      const wingW = Math.max(0.35, (bayW - doorW - 0.34) * 0.5);

      // Marble walk-in step + welcome mat + tin awning + warm soffit light
      box(g, [doorW + 0.4, 0.10, 0.50], [bx, 0.12, hd + 0.24], bank.marbleWhite);
      box(g, [Math.min(1.4, doorW * 0.45), 0.024, 0.48], [bx, 0.175, hd + 0.52], bank.doormatGreen);
      const awn = box(g, [bayW - 0.14, 0.065, 1.28], [bx, 2.86, hd + 0.52], bank.corrugatedTin, { uvScale: 1.4 });
      awn.rotation.x = 0.15;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), bank.lampGlow);
      bulb.position.set(bx, 2.74, hd + 0.48);
      dg.add(bulb);
      const inBulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), bank.lampGlow);
      inBulb.position.set(bx, gfH - 0.22, 0.4);
      dg.add(inBulb);

      // Clear side display windows framing the open walk-in doorway!
      if (wingW > 0.38) {
        for (const sgn of [-1, 1]) {
          const wx = bx + sgn * (doorW * 0.5 + wingW * 0.5);
          addWall(wx, hd - 0.14, wingW, 0.26, 0.86, sp.pierMat || trimMat);
          const gl = new THREE.Mesh(new THREE.PlaneGeometry(wingW - 0.10, 1.86), bank.shopClearGlass);
          gl.position.set(wx, 1.82, hd - 0.10);
          gl.renderOrder = 2;
          dg.add(gl);
        }
      }

      box(g, [bayW, gfH - 2.76, 0.30], [bx, 2.76 + (gfH - 2.76) * 0.5, hd - 0.06], sp.pierMat || accentMat);
      addSignBox(dg, bank, {
        title: sp.title,
        subtitle: sp.sub || '',
        bg: sp.bg || '#1e293b',
        fg: sp.fg || '#ffffff',
        accent: sp.accent || '#fde047',
        emblem: sp.emblem || null,
        frameless: true,
        width: Math.max(448, Math.round(bayW * 96)),
        height: 148,
        align: sp.emblem ? 'left' : 'center',
      }, [bx, 3.44, hd + 0.26], 0, bayW - 0.12, 1.02);

      // Build rich walk-in 3D interior by shop archetype!
      const kind = sp.kind || 'rice_hotel';
      const backZ = -hd + 0.34;
      const cntZ = -hd + 2.25;

      if (kind === 'atm') {
        const backMural = new THREE.Mesh(new THREE.PlaneGeometry(bayW - 0.6, 2.6), bank.intAtm);
        backMural.position.set(bx, 1.50, backZ);
        intG.add(backMural);
        box(intG, [1.08, 1.92, 0.78], [bx, 0.96, -hd + 1.35], bank.modernSlate);
        const af = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.76), bank.atmFront);
        af.position.set(bx, 1.00, -hd + 1.76);
        dg.add(af);
        const cw = toWorld(bx, -hd + 1.35);
        addOBB(cw.x, cw.z, 1.15, 0.85, rotY, 2.2);
        addIndoorSplitAC(intG, bx, gfH - 0.68, backZ + 0.12, 0);
      } else {
        const muralMat = kind === 'pharmacy' ? bank.shamimPharmShelves
          : kind === 'shawarma' ? bank.intKabab
            : kind === 'sweets' ? bank.intSweets
              : kind === 'juice' ? bank.billalShelfWall
                : kind === 'dept_store' ? bank.intDeptStore
                  : kind === 'travels' ? bank.intBus
                    : bank.intRiceHotel;
        const backMural = new THREE.Mesh(new THREE.PlaneGeometry(bayW - 0.55, 2.75), muralMat);
        backMural.position.set(bx, 1.56, backZ);
        intG.add(backMural);

        // Solid 3D Service Counter + NPC Shopkeeper!
        const cntW = Math.min(bayW - 1.4, 4.6);
        box(intG, [cntW, 1.00, 0.92], [bx, 0.50, cntZ], sp.counterMat || bank.emeraldWall);
        box(intG, [cntW + 0.08, 0.07, 0.98], [bx, 1.02, cntZ], bank.stainlessChrome);
        const cntWorld = toWorld(bx, cntZ);
        addOBB(cntWorld.x, cntWorld.z, cntW, 0.96, rotY, 1.35);

        if (kind === 'khichuri') {
          for (const dx of [-1.1, 0.0, 1.1]) {
            cylinder(intG, 0.36, 0.30, 0.44, [bx + dx, 1.28, cntZ], bank.brass, 12);
            cylinder(intG, 0.38, 0.38, 0.06, [bx + dx, 1.52, cntZ], bank.copper, 12);
          }
          const stP = toWorld(bx, cntZ);
          spawnAnimatedSteam(stP.x, 1.92, stP.z, 3, 0.55);
          for (const tz of [0.2, 2.8]) {
            addDetailedDiningBooth(intG, bx - bayW * 0.20, tz, bank.emeraldWall, toWorld, rotY, `${sp.title} টেবিল`, 0.18, sp.serviceId, 'meal');
          }
        } else if (kind === 'shawarma') {
          // Live vertical rotating Chicken Shawarma cone!
          box(intG, [0.68, 0.92, 0.56], [bx + cntW * 0.28, 1.50, cntZ + 0.05], bank.stainlessChrome);
          box(intG, [0.46, 0.72, 0.06], [bx + cntW * 0.28, 1.50, cntZ - 0.16], bank.emberGlow, { castShadow: false });
          const shSpit = new THREE.Group();
          const shWorld = toWorld(bx + cntW * 0.28, cntZ + 0.10);
          shSpit.position.set(shWorld.x, 1.66, shWorld.z);
          cylinder(shSpit, 0.19, 0.11, 0.56, [0, 0, 0], bank.goldenRoast, 12);
          cylinder(shSpit, 0.018, 0.018, 0.76, [0, 0, 0], bank.stainlessChrome, 6);
          liveG.add(shSpit);
          animatedRotisseries.push({ group: shSpit, axis: 'y' });
          for (const tz of [0.4, 2.9]) {
            addDetailedDiningBooth(intG, bx - bayW * 0.18, tz, bank.acpRed, toWorld, rotY, `${sp.title} বুথ`, 0.18, sp.serviceId, 'meal');
          }
        } else if (kind === 'sweets' || kind === 'juice') {
          const sFront = new THREE.Mesh(new THREE.PlaneGeometry(cntW - 0.16, 0.68), bank.sweetShowcaseFront);
          sFront.position.set(bx, 1.38, cntZ + 0.46);
          dg.add(sFront);
          box(intG, [cntW, 0.74, 0.88], [bx, 1.38, cntZ], bank.glassClearTint, { castShadow: false });
          if (kind === 'juice') {
            for (let mIdx = -2; mIdx <= 2; mIdx++) {
              const fr = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mIdx % 2 === 0 ? bank.maltaOrange : bank.lemonGreen);
              fr.position.set(bx + mIdx * 0.28, 1.82, cntZ + 0.15);
              intG.add(fr);
            }
          }
          for (const sxOff of [-0.9, 0.9]) {
            cylinder(intG, 0.22, 0.18, 0.46, [bx + sxOff, 0.23, cntZ + 1.35], bank.acpRed, 10);
            const stW = toWorld(bx + sxOff, cntZ + 1.35);
            seats.push({ seatX: stW.x, seatZ: stW.z, seatY: 0.48, yaw: rotY + Math.PI, fy: 0.18, label: `${sp.title} টুল`, shopServiceId: sp.serviceId });
          }
        } else {
          // Pharmacy / Dept Store / Travels visitor stools
          for (const sxOff of [-0.85, 0.85]) {
            cylinder(intG, 0.22, 0.18, 0.46, [bx + sxOff, 0.23, cntZ + 1.35], bank.policeBlue, 10);
            const stW = toWorld(bx + sxOff, cntZ + 1.35);
            seats.push({ seatX: stW.x, seatZ: stW.z, seatY: 0.48, yaw: rotY + Math.PI, fy: 0.18, label: `${sp.title} আসন`, shopServiceId: sp.serviceId });
          }
        }

        if (sp.npcRole) {
          const npcPos = toWorld(bx, cntZ - 0.82);
          const npc = buildSatrastaShopkeeperNPC(bank, {
            x: npcPos.x,
            y: 0.18,
            z: npcPos.z,
            rotY,
            role: sp.npcRole,
            shirtColor: sp.npcShirt || 0x1e3a8a,
            apronColor: sp.npcApron ?? 0xf8fafc,
            wearLungi: sp.npcLungi !== false,
            wearCap: Boolean(sp.npcCap),
          });
          liveG.add(npc.group);
          animatedShopkeepers.push(npc);
        }
        addSpinningFan(bx, gfH - 0.18, 0.8, dg);
      }

      if (sp.serviceItems && sp.serviceItems.length > 0) {
        const svPos = toWorld(bx, kind === 'atm' ? (-hd + 2.35) : (cntZ + 1.20));
        registerServiceStation({
          id: sp.serviceId || `shop_${Math.round(svPos.x)}_${b}`,
          x: svPos.x,
          z: svPos.z,
          radius: 2.55,
          items: sp.serviceItems,
        });
      }

      const zCenter = toWorld(bx, 0);
      shopZones.push({
        cx: zCenter.x, cz: zCenter.z, hx: bayW * 0.5, hz: hd, cos: cosR, sin: sinR,
        minY: -1, maxY: gfH + 0.5, label: `SATRASTA MORE · ${sp.zoneName || sp.title}`,
      });
    }

    // Upper architectural floors + parapet + optional rooftop billboard
    if (floors > 1) {
      const rnd = seeded(seed);
      box(g, [w, totalH - gfH, d], [0, gfH + (totalH - gfH) * 0.5, 0], wallMat, { uvScale: 3.0 });
      const winCols = Math.max(3, Math.round(w / 4.2));
      const winStep = w / winCols;
      for (let f = 1; f < floors; f++) {
        const fy = gfH + (f - 1) * flH;
        box(g, [w + 0.24, 0.16, d + 0.24], [0, fy + flH, 0], trimMat);
        for (let c = 0; c < winCols; c++) {
          const wx = -hw + (c + 0.5) * winStep;
          const lit = rnd() > 0.70;
          const wm = new THREE.Mesh(new THREE.BoxGeometry(winStep * 0.60, 1.50, 0.10), lit ? bank.mezWindowLit : bank.mezWindow);
          wm.position.set(wx, fy + 1.50, hd + 0.02);
          (lit ? dg : g).add(wm);
          box(g, [winStep * 0.68, 0.10, 0.42], [wx, fy + 2.32, hd + 0.18], bank.darkConcrete);
        }
        for (const sgn of [-1, 1]) {
          for (const sz of [-d * 0.23, d * 0.23]) {
            const swm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.42, 1.88), bank.mezWindow);
            swm.position.set(sgn * (hw + 0.02), fy + 1.50, sz);
            g.add(swm);
          }
        }
      }
      box(g, [w + 0.24, 0.86, 0.20], [0, totalH + 0.43, hd], accentMat);
      box(g, [w + 0.24, 0.86, 0.20], [0, totalH + 0.43, -hd], trimMat);
      cylinder(g, 0.62, 0.66, 1.38, [w * 0.24, totalH + 0.70, -1.5], bank.waterTank, 10);
    }
    if (rooftopBillboard) {
      addSteelTrussRooftopBillboard(g, dg, bank, {
        x: rooftopBillboard.x || 0, baseY: totalH + 0.05, z: hd - 0.65,
        rotY: rooftopBillboard.rotY || 0, w: rooftopBillboard.w || Math.min(w - 1.0, 15.6),
        h: rooftopBillboard.h || 6.8, legH: rooftopBillboard.legH || 1.35, variant: rooftopBillboard.variant ?? 1,
      });
    }

    mergeStaticMeshes(intG);
    root.add(intG);
    interiorGroups.push({ group: intG, cx, cz, maxDistSq: 76 * 76 });
  }

  // ============================================================================
  // 3) NORTH KDA AVENUE CORRIDOR (ROYAL MORE GATEWAY -840.8 -> SATRASTA -1031.5)
  // ============================================================================

  // 3-GATEWAY-N) Bridges Prince Hospital (-831.5) seamlessly to Khulna Medical Diagnostic (-850.25)!
  buildSatrastaMultiBayBuilding(staticG, dynamicG, bank, addOBB, addWalkableSlab, {
    cx: -840.8, cz: -306.8, rotY: 0.08, w: 17.6, d: 11.4, floors: 4,
    wallMat: bank.whitewash, trimMat: bank.darkConcrete, accentMat: bank.acpRed, seed: 305,
    bays: [
      { title: 'ইসলামী হাসপাতাল ফার্মেসী', sub: 'দেশী-বিদেশী ঔষধ · ২৪ ঘণ্টা', bg: '#064e3b', accent: '#6ee7b7', emblem: 'medcross', kind: 'glass', interiorKind: 'pharm', pierMat: bank.acpEmerald },
      { title: 'RFL BEST BUY · বেস্ট বাই', sub: 'গৃহস্থালি ও প্লাস্টিক সামগ্রী', bg: '#b91c1c', accent: '#fde047', kind: 'glass', interiorKind: 'elec', pierMat: bank.acpRed },
      { title: 'অপটিক্যাল প্যালেস খুলনা', sub: 'কম্পিউটার চক্ষু পরীক্ষা', bg: '#1e293b', accent: '#38bdf8', kind: 'shutter', shutterMat: bank.shutterNavy },
      { title: 'APEX · এপেক্স গ্যালারি', sub: 'কেডিএ এভিনিউ শাখা', bg: '#0f172a', accent: '#f8fafc', kind: 'glass', interiorKind: 'elec', pierMat: bank.acpBlack },
    ],
  });

  // 3A) Khulna Medical Diagnostic & Dr. Sayedur Rahman Chambers (-860.0, -310.4)
  {
    const docBoardMat = makeDoctorScheduleBoardMaterial('খুলনা মেডিকেল ডায়াগনস্টিক · বিশেষজ্ঞ চেম্বার', 311);
    buildSatrastaMultiBayBuilding(staticG, dynamicG, bank, addOBB, addWalkableSlab, {
      cx: -860.0, cz: -310.4, rotY: -0.05, w: 19.5, d: 11.8, floors: 5,
      wallMat: bank.modernWhite, trimMat: bank.travertine, accentMat: bank.hospitalBlue, seed: 311,
      upperSign: {
        title: 'খুলনা মেডিকেল ডায়াগনস্টিক এন্ড কনসালটেশন সেন্টার',
        sub: 'ডাঃ এম.ডি. সায়েদুর রহমান · ডিজিটাল এক্স-রে, আল্ট্রাসনোগ্রাফি ও ইকো · কেডিএ এভিনিউ',
        bg: '#0c4a6e', accent: '#fde047', emblem: 'medcross',
      },
      bays: [
        { title: 'খুলনা মডেল ফার্মেসী', sub: '২৪/৭ মেডিসিন কর্নার', bg: '#15803d', accent: '#fef08a', emblem: 'medcross', kind: 'glass', interiorKind: 'pharm', pierMat: bank.acpEmerald },
        { title: 'ডায়াগনস্টিক রিসেপশন', sub: 'রোগী ভর্তি ও রিপোর্ট ডেলিভারি', bg: '#0369a1', accent: '#ffffff', kind: 'glass', interiorKind: 'diagnostic', steps: 2, pierMat: bank.travertine },
        { title: 'ডিজিটাল প্যাথলজি ল্যাব', sub: 'রক্ত ও হরমোন পরীক্ষা বিভাগ', bg: '#1e3a8a', accent: '#bae6fd', kind: 'glass', interiorKind: 'diagnostic', steps: 2, pierMat: bank.travertine },
        { title: 'সার্জিক্যাল ও অক্সিজেন মার্ট', sub: 'মেডিকেল ইকুইপমেন্ট', bg: '#334155', accent: '#fde047', kind: 'shutter', shutterMat: bank.shutterTeal },
      ],
      customBuild(g, _dg, { frontZ }) {
        addCollapsibleScissorGate(g, bank, -2.4, 0.40, frontZ + 0.04, 2.8, 2.25);
        const db = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.18, 0.05), docBoardMat);
        db.position.set(0.0, 1.48, frontZ + 0.14);
        g.add(db);
        const ramp = box(g, [2.1, 0.14, 0.92], [-2.4, 0.08, frontZ + 1.15], bank.concrete, { castShadow: false });
        ramp.rotation.x = 0.12;
      },
    });
  }

  // 3B) ENTERABLE কাচ্চি ঘর খুলনা (KACCHI GHOR) & পদ্মা ব্যাংক (PADMA BANK) (-889.0, -311.0) + GIANT ROOFTOP BILLBOARD!
  createEnterableLandmark({
    name: 'কাচ্চি ঘর খুলনা (KACCHI GHOR)',
    zoneLabel: 'SATRASTA MORE · GRAND KACCHI GHOR RESTAURANT',
    cx: -889.0, cz: -311.0, rotY: -0.03, w: 21.8, d: 13.6, h: 4.35, upperFloors: 3,
    wallMat: bank.crispWhite, accentMat: bank.redBrickPillar, floorMat: kacchiGhorFloorMat,
    gfFasciaMat: bank.blackDiagSlat, doorWidth: 4.4, hasGlassDoor: true,
    signTitle: 'কাচ্চি ঘর খুলনা · KACCHI GHOR',
    signSub: 'খাসির স্পেশাল বাসমতি কাচ্চি · চুইঝাল বিফ · বোরহানি · ফ্যামিলি ডাইনিং',
    signBg: '#18181b', signFg: '#fde047', signAccent: '#ef4444', signEmblem: 'kacchi',
    rightWingBay: {
      title: 'পদ্মা ব্যাংক ২৪/৭ ATM',
      sub: 'PADMA BANK CRM / ATM',
      bg: '#4c1d95', fg: '#ffffff', accent: '#f472b6', emblem: 'padmabank',
      kind: 'glass', interiorKind: 'atm', redBandGlass: true, steps: 2, pierMat: bank.acpBlack, walkInAtm: true,
    },
    upperSign: {
      title: 'PADMA BANK PLC  |  পদ্মা ব্যাংক পিএলসি',
      subtitle: 'TOGETHER IN EVERY STEP · কেডিএ এভিনিউ শাখা, খুলনা',
      bg: '#f8fafc', fg: '#1e293b', accent: '#7c3aed', border: '#94a3b8', emblem: 'padmabank', width: 1024, height: 220, align: 'left',
    },
    rooftopBillboard: { w: 18.2, h: 7.8, legH: 1.50, variant: 0 },
    customExterior(sG, dG, { h, hw, hd }) {
      box(sG, [3.8, 1.08, 0.62], [-hw + 1.95, h + 0.62, hd + 0.26], bank.redBrickPillar, { uvScale: 1.1 });
      box(sG, [3.8, 1.08, 0.62], [hw - 1.95, h + 0.62, hd + 0.26], bank.redBrickPillar, { uvScale: 1.1 });
      // Champagne-silver louver crown badge above main entrance with glowing 3D crimson "কাচ্চি ঘর" calligraphy!
      box(sG, [3.2, 0.86, 0.26], [0, h + 0.56, hd + 0.30], bank.acpBlack);
      addCutout3DCalligraphy(sG, dG, bank, 'কাচ্চি ঘর', [0, h + 0.56, hd + 0.46], 2.75, 0.72);
      for (const ax of [-5.8, 5.8]) {
        addSplitAcUnit(sG, bank, [ax, h + 0.66, hd + 0.18]);
      }
      addSidewalkStandee(sG, dG, bank, { x: -3.2, z: hd + 1.25, yaw: 0.16, title: 'কাচ্চি ঘর', sub: 'শাহী মাটন কাচ্চি ৪২০/-' });
      addSidewalkStandee(sG, dG, bank, { x: 2.6, z: hd + 1.25, yaw: -0.14, title: 'চুইঝাল বিফ', sub: 'খুলনার ঐতিহ্যবাহী স্বাদ' });
      addPottedLeafyPalm(sG, bank, -2.5, 0.16, hd + 0.72);
      addPottedLeafyPalm(sG, bank, 2.4, 0.16, hd + 0.72);
    },
    buildInterior(intG, shopDyn, toWorld, { hw, hd, h }) {
      const steamMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.30, roughness: 1.0 });
      box(intG, [10.4, 1.06, 1.02], [-1.2, 0.53, -hd + 1.75], bank.emeraldWall);
      box(intG, [10.5, 0.08, 1.10], [-1.2, 1.08, -hd + 1.75], bank.brass);
      for (const dx of [-4.6, -2.6, -0.6, 1.4]) {
        cylinder(intG, 0.46, 0.38, 0.56, [dx, 1.38, -hd + 1.75], bank.redCloth, 14);
        cylinder(intG, 0.48, 0.48, 0.08, [dx, 1.68, -hd + 1.75], bank.copper, 14);
        cylinder(intG, 0.14, 0.14, 0.06, [dx, 1.75, -hd + 1.75], bank.brass, 10);
        const st = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), steamMat);
        st.position.set(dx, 1.98, -hd + 1.75);
        intG.add(st);
      }
      box(intG, [2.1, 1.06, 0.88], [-7.8, 0.53, -hd + 1.75], bank.darkWood);
      box(intG, [2.4, 1.62, 0.85], [5.8, 0.81, -hd + 1.75], bank.modernWhite);
      box(intG, [2.2, 1.02, 0.88], [5.8, 1.08, -hd + 1.75], bank.glassClearTint, { castShadow: false });
      const kgMenu = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 1.95), new THREE.MeshStandardMaterial({
        map: makeMenuBoardTexture('কাচ্চি ঘর খুলনা · স্পেশাল মেনু', [
          'খাসির শাহী কাচ্চি বিরিয়ানি .......... ৪২০ টাকা',
          'খুলনার স্পেশাল চুইঝাল গরুর মাংস ...... ৩২০ টাকা',
          'বিফ তেহারি ও মোরগ পোলাও ............. ২৬০ টাকা',
          'স্পেশাল বোরহানি ও জর্দা ............. ৮০ টাকা',
        ], '#064e3b', '#fde047'),
      }));
      kgMenu.position.set(-1.2, 2.76, -hd + 0.34);
      intG.add(kgMenu);
      box(intG, [0.64, 0.88, 2.10], [hw - 0.62, 0.44, 0.2], bank.porcelain);
      box(intG, [0.06, 0.98, 1.80], [hw - 0.34, 1.66, 0.2], bank.mirrorSurface);
      for (const tx of [-7.0, -0.4, 6.2]) {
        for (const tz of [-2.4, 0.8, 4.0]) {
          addDetailedDiningBooth(intG, tx, tz, bank.emeraldWall, toWorld, Math.PI - 0.03, 'কাচ্চি ঘর ডাইনিং টেবিল', 0.18, 'kacchi_ghor', 'meal');
        }
      }
      const kgSv = toWorld(-1.2, -hd + 3.0);
      registerServiceStation({
        id: 'kacchi_ghor',
        x: kgSv.x,
        z: kgSv.z,
        radius: 2.8,
        items: [
          { label: 'খাসির শাহী বাসমতি কাচ্চি', price: 420, heal: 80, variant: 'khichuri_tehari', prompt: '🍛 [E] কাচ্চি ঘরের শাহী মাটন কাচ্চি খান (৳৪২০) · [K] মেনু বদলান', toast: '🍛 আহ্! কাচ্চি ঘর খুলনার গরম শাহী মাটন কাচ্চি ও বোরহানি!' },
          { label: 'খুলনার স্পেশাল চুইঝাল বিফ ও পোলাও', price: 320, heal: 70, variant: 'khichuri_tehari', prompt: '🥩 [E] খুলনার ঐতিহ্যবাহী চুইঝাল বিফ ও পোলাও খান (৳৩২০) · [K] মেনু বদলান', toast: '🥩 দারুণ ঝাল ও ঘ্রাণ! খুলনার স্পেশাল চুইঝাল গরুর মাংস!' },
        ],
      });
      for (const cxCh of [-6.8, -0.4, 6.0]) addChandelier(intG, cxCh, h - 0.15, 0.8);
      for (const fx of [-5.2, 4.6]) {
        for (const fz of [-1.8, 3.6]) addSpinningFan(fx, h - 0.18, fz, shopDyn);
      }
    },
  });

  // 3C) Kacchi Ghor Party Center · Walton Smart Plaza · Modern Optics (-919.5, -310.8) + WALTON BILLBOARD!
  buildSatrastaMultiBayBuilding(staticG, dynamicG, bank, addOBB, addWalkableSlab, {
    cx: -919.5, cz: -310.8, rotY: -0.02, w: 19.0, d: 11.8, floors: 4,
    wallMat: bank.garibSandWall, trimMat: bank.redBrickPillar, accentMat: bank.acpBlue, seed: 331,
    upperSign: {
      title: 'কাচ্চি ঘর পার্টি সেন্টার ও কমিউনিটি হল (২য় ও ৩য় তলা)',
      sub: 'বিবাহ · বৌভাত · জন্মদিন ও কর্পোরেট সেমিনার বুকিং · কেডিএ এভিনিউ',
      bg: '#451a03', accent: '#fde047',
    },
    rooftopBillboard: { w: 16.2, h: 7.0, legH: 1.40, variant: 1 },
    bays: [
      { title: 'WALTON · ওয়ালটন প্লাজা', sub: 'ফ্রিজ · এসি · এলইডি টিভি শোরুম', bg: '#1d4ed8', accent: '#ffffff', kind: 'glass', interiorKind: 'elec', pierMat: bank.acpBlue, steps: 1 },
      { title: 'আধুনিক চশমা ঘর ও অপটিক্স', sub: 'কম্পিউটারাইজড চক্ষু পরীক্ষা', bg: '#0f172a', accent: '#fde047', kind: 'glass', interiorKind: 'elec', pierMat: bank.acpBlack, steps: 1 },
      { title: 'পার্টি সেন্টার রিসেপশন ↑', sub: 'কাচ্চি ঘর ব্যাংকুয়েট এন্ট্রি', bg: '#7f1d1d', accent: '#fef08a', emblem: 'kacchi', kind: 'glass', interiorKind: 'kacchi', runnerCarpet: true, steps: 2, pierMat: bank.redBrickPillar },
      { title: 'জননী ফার্মেসী ও সার্জিক্যাল', sub: 'কেডিএ এভিনিউ, খুলনা', bg: '#14532d', accent: '#bbf7d0', kind: 'shutter', shutterMat: bank.shutterTerra },
    ],
  });

  // 3D) Sky-Blue 3F Meem Departmental Store · Bonoful Fast Food & Sweets · Salmas Beauty (-948.5, -310.8)
  buildSatrastaMultiBayBuilding(staticG, dynamicG, bank, addOBB, addWalkableSlab, {
    cx: -948.5, cz: -310.8, rotY: -0.02, w: 16.6, d: 11.6, floors: 3,
    wallMat: bank.meemSkyBlueWall, trimMat: bank.modernWhite, accentMat: bank.acpBlue, seed: 347,
    upperSign: {
      title: 'সালমাস বিউটি পার্লার এন্ড স্পা  ·  মীম ডিপার্টমেন্টাল স্টোর',
      sub: 'SALMAS BEAUTY PARLOUR & MEEM SUPER SHOP · SATRASTA, KHULNA',
      bg: '#831843', accent: '#fde047',
    },
    bays: [
      { title: 'মীম বিভাগীয় স্টোর', sub: 'গ্রোসারি · প্রসাধনী · বেবি ফুড', bg: '#1e3a8a', accent: '#fde047', kind: 'glass', interiorKind: 'dept_store', steps: 1, pierMat: bank.acpBlue },
      { title: 'বনফুল সুইটস এন্ড ফাস্ট ফুড', sub: 'BONOFUL & CO. · মিষ্টান্ন ও বেকারী', bg: '#b91c1c', fg: '#fde047', accent: '#ffffff', emblem: 'sweets', kind: 'glass', interiorKind: 'sweets', steps: 2, runnerCarpet: true, pierMat: bank.acpRed },
      { title: 'ইগলু আইসক্রিম ও ডেইরী কর্নার', sub: 'দই · ঘি · মালাই কুলফি', bg: '#0284c7', accent: '#fef08a', kind: 'glass', interiorKind: 'malta_tea', steps: 1 },
      { title: 'বিকাশ · নগদ · মোবাইল পয়েন্ট', sub: 'ফ্লেক্সিলোড ও পেমেন্ট', bg: '#9d174d', accent: '#fde047', flex: true, kind: 'shutter', shutterMat: bank.shutterNavy },
    ],
    customBuild(g, dg, { frontZ }) {
      // Exterior stocked glass sweet showcase & Igloo chest freezer outside Bonoful!
      box(g, [1.85, 0.48, 0.62], [-2.1, 0.40, frontZ + 0.52], bank.stainlessChrome);
      const sTray = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 0.62), bank.sweetShowcaseFront);
      sTray.position.set(-2.1, 0.96, frontZ + 0.84);
      dg.add(sTray);
      box(g, [1.90, 0.05, 0.66], [-2.1, 1.30, frontZ + 0.52], bank.stainlessChrome);
      addSidewalkStandee(g, dg, bank, {
        x: -0.5, z: frontZ + 1.18, yaw: -0.15, title: 'বনফুল মিষ্টান্ন', sub: 'খাঁটি গাওয়া ঘিয়ে ভাজা', photoRel: 'assets/royal_more/textures/sweets_platter.webp',
      });
    },
  });

  // 3E) 4F White-ACP & Sapphire Ribbon-Glass: Noor Kacchi + Bright Diagnostic + Maa Pharmacy (-985.5, -310.9)
  {
    const bCx = -985.5;
    const bCz = -310.9;
    const bW = 24.0;
    const bD = 12.0;
    const gfH = 3.92;
    const totalH = 13.8;
    const frontZ = bD * 0.5;
    addOBB(bCx, bCz, bW, bD, -0.01, totalH + 1.5);
    const bg = new THREE.Group();
    bg.position.set(bCx, 0, bCz);
    bg.rotation.y = -0.01;
    staticG.add(bg);
    const bdg = new THREE.Group();
    bdg.position.set(bCx, 0, bCz);
    bdg.rotation.y = -0.01;
    dynamicG.add(bdg);

    box(bg, [bW + 1.4, 0.162, bD + 3.0], [0, 0.081, 1.2], bank.footpath, { castShadow: false, uvScale: 1.55 });
    addWalkableSlab(bCx, bCz, bW + 1.4, bD + 3.0, -0.01, 0.162);

    box(bg, [bW, gfH, bD - 1.58], [0, gfH * 0.5, -0.79], bank.modernWhite, { uvScale: 2.6 });
    box(bg, [bW, 1.18, 1.58], [0, gfH - 0.59, frontZ - 0.79], bank.modernWhite, { uvScale: 2.2 });
    box(bg, [bW, totalH - gfH, bD], [0, gfH + (totalH - gfH) * 0.5, 0], bank.modernWhite, { uvScale: 2.8 });
    box(bg, [bW + 0.28, 0.84, bD + 0.28], [0, totalH + 0.42, 0], bank.acpBlue);

    // Sapphire blue reflective curtain-wall ribbons across upper 3 floors + side windows!
    for (const ry of [5.45, 8.65, 11.85]) {
      box(bg, [bW - 1.0, 1.56, 0.10], [0, ry, frontZ + 0.04], bank.glassRibbonSapphire);
      box(bg, [bW + 0.24, 0.22, bD + 0.24], [0, ry - 0.96, 0], bank.aluminum);
      for (let mx = -bW * 0.46; mx <= bW * 0.47; mx += 2.2) {
        box(bg, [0.07, 1.58, 0.14], [mx, ry, frontZ + 0.05], bank.aluminum);
      }
      for (const sgn of [-1, 1]) {
        for (const wz of [-3.0, 2.8]) {
          const swm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.45, 2.1), bank.mezWindow);
          swm.position.set(sgn * (bW * 0.5 + 0.02), ry, wz);
          bg.add(swm);
        }
      }
    }

    // 5 Individualized 3D Ground-Floor Storefronts
    const subBays = [
      { cx: -9.4, w: 5.0, kind: 'glass', interiorKind: 'kacchi', steps: 1, runnerCarpet: true, pierMat: bank.acpRed },
      { cx: -4.8, w: 4.0, kind: 'shutter', shutterMat: bank.shutterNavy, pierMat: bank.darkConcrete },
      { cx: 0.4, w: 6.2, kind: 'glass', interiorKind: 'diagnostic', steps: 2, pierMat: bank.acpBlue },
      { cx: 5.3, w: 3.4, kind: 'glass', interiorKind: 'diagnostic', steps: 1, pierMat: bank.acpBlue },
      { cx: 9.4, w: 4.6, kind: 'glass', interiorKind: 'pharm', steps: 1, pierMat: bank.acpRed },
    ];
    for (const sb of subBays) {
      box(bg, [0.32, gfH, 0.42], [sb.cx - sb.w * 0.5, gfH * 0.5, frontZ - 0.10], sb.pierMat);
      addReal3DStorefrontBay(bg, bdg, bank, {
        cx: sb.cx, frontZ: frontZ - 0.12, w: sb.w - 0.34, h: 2.62,
        kind: sb.kind, shutterMat: sb.shutterMat, interiorKind: sb.interiorKind,
        steps: sb.steps || 0, runnerCarpet: Boolean(sb.runnerCarpet),
      });
      const awn = box(bg, [sb.w - 0.16, 0.065, 1.15], [sb.cx, 2.86, frontZ + 0.42], bank.corrugatedTin, { uvScale: 1.4 });
      awn.rotation.x = 0.15;
    }
    const brightDocMat = makeDoctorScheduleBoardMaterial('ব্রাইট ডায়াগনস্টিক · বিশেষজ্ঞ ডাক্তার তালিকা', 359);
    const dBoard = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.20, 0.05), brightDocMat);
    dBoard.position.set(3.45, 1.48, frontZ + 0.14);
    bg.add(dBoard);
    addCollapsibleScissorGate(bg, bank, 0.4, 0.40, frontZ + 0.04, 3.2, 2.25);

    addSignBox(bdg, bank, {
      title: 'নূর কাচ্চি হাউজ', subtitle: 'এন্ড চাইনিজ রেস্টুরেন্ট · সাতরাস্তা',
      bg: '#e0f2fe', fg: '#1e3a8a', accent: '#b91c1c', border: '#38bdf8', emblem: 'kacchi', width: 576, height: 152,
    }, [-7.4, 3.48, frontZ + 0.24], 0, 8.8, 1.04);
    addSignBox(bdg, bank, {
      title: 'ব্রাইট ডায়াগনস্টিক এন্ড কনসালটেশন সেন্টার',
      subtitle: 'ডাঃ মোহাম্মদ হাসান · ৭ ইসলামপুর রোড, সাতরাস্তা খুলনা',
      bg: '#f8fafc', fg: '#0f172a', accent: '#0284c7', border: '#cbd5e1', emblem: 'medcross', width: 768, height: 152,
    }, [1.9, 3.48, frontZ + 0.24], 0, 9.4, 1.04);
    addSignBox(bdg, bank, {
      title: 'মা ফার্মেসী · ২৪ ঘণ্টা',
      subtitle: 'দেশী-বিদেশী ঔষধ ও সার্জিক্যাল',
      bg: '#b91c1c', fg: '#ffffff', accent: '#fde047', emblem: 'medcross', width: 448, height: 152,
    }, [9.3, 3.48, frontZ + 0.24], 0, 4.9, 1.02);
  }

  // 3F) HERO ROUNDABOUT FOCAL BUILDING BEHIND BANYAN MONUMENT: বেঙ্গল এন্ড কোং (BENGAL & CO.) (CX - 1.5, -318.8)
  {
    const bx = CX - 1.5;
    const bz = -318.8;
    const bw = 18.2;
    const bd = 11.6;
    const gfH = 3.92;
    const bh = 10.65;
    const brot = 0.08;
    const frontZ = bd * 0.5;
    addOBB(bx, bz, bw, bd, brot, bh + 8.5);
    const bg = new THREE.Group();
    bg.position.set(bx, 0, bz);
    bg.rotation.y = brot;
    staticG.add(bg);
    const bdg = new THREE.Group();
    bdg.position.set(bx, 0, bz);
    bdg.rotation.y = brot;
    dynamicG.add(bdg);

    box(bg, [bw + 2.4, 0.162, bd + 4.2], [0, 0.081, 1.4], bank.footpath, { castShadow: false, uvScale: 1.55 });
    addWalkableSlab(bx, bz, bw + 2.4, bd + 4.2, brot, 0.162);

    // Heritage crimson-rose brick & pilaster masonry with recessed ground-floor shell!
    box(bg, [bw - 0.3, gfH, bd - 1.58], [0, gfH * 0.5, -0.79], bank.bengalDeepTrim, { uvScale: 2.6 });
    box(bg, [bw - 0.3, 1.18, 1.58], [0, gfH - 0.59, frontZ - 0.79], bank.bengalDeepTrim, { uvScale: 2.2 });
    box(bg, [bw - 0.3, bh - gfH, bd - 0.3], [0, gfH + (bh - gfH) * 0.5, 0], bank.bengalDeepTrim, { uvScale: 2.8 });
    box(bg, [bw + 0.24, 0.88, bd + 0.24], [0, bh + 0.44, 0], bank.bengalRoseWall);
    box(bg, [3.8, 1.55, 3.8], [bw * 0.5 - 1.9, bh + 0.78, frontZ - 1.9], bank.bengalRoseWall);

    for (let cxP = -bw * 0.5; cxP <= bw * 0.5 + 0.05; cxP += bw / 5) {
      box(bg, [0.42, bh + 0.85, 0.46], [cxP, (bh + 0.85) * 0.5, frontZ - 0.10], bank.redBrickPillar, { uvScale: 1.15 });
    }
    for (let czP = -bd * 0.5; czP <= bd * 0.5 + 0.05; czP += bd / 3) {
      box(bg, [0.46, bh + 0.85, 0.42], [bw * 0.5 - 0.10, (bh + 0.85) * 0.5, czP], bank.bengalRoseWall);
      box(bg, [0.46, bh + 0.85, 0.42], [-bw * 0.5 + 0.10, (bh + 0.85) * 0.5, czP], bank.bengalRoseWall);
    }
    for (const fy of [gfH, 7.22, bh]) {
      box(bg, [bw + 0.26, 0.30, bd + 0.26], [0, fy, 0], bank.creamWall);
    }

    // 5 Authentic Ground-Floor Bays (2 Warm Lit Showrooms + Painted Berger Shutter + Terracotta & Crimson Shutters!)
    const bayW = bw / 5;
    const baySpecs = [
      { kind: 'shutter', shutterMat: bank.shutterTerra },
      { kind: 'glass', interiorKind: 'elec', steps: 1 },
      { kind: 'shutter', shutterMat: bank.bergerShutter },
      { kind: 'glass', interiorKind: 'dept_store', steps: 1 },
      { kind: 'shutter', shutterMat: bank.shutterRed },
    ];
    for (let i = 0; i < 5; i++) {
      const lx = -bw * 0.5 + (i + 0.5) * bayW;
      const sp = baySpecs[i];
      addReal3DStorefrontBay(bg, bdg, bank, {
        cx: lx, frontZ: frontZ - 0.14, w: bayW - 0.44, h: 2.58,
        kind: sp.kind, shutterMat: sp.shutterMat, interiorKind: sp.interiorKind, steps: sp.steps || 0,
      });
      const awn = box(bg, [bayW - 0.22, 0.065, 1.08], [lx, 2.84, frontZ + 0.36], bank.corrugatedTin, { uvScale: 1.4 });
      awn.rotation.x = 0.16;

      // Upper 2 floors: crisp `mezzanine_window.webp` commercial windows + concrete sunshades + GREE ACs!
      for (const [wy, lit] of [[5.50, i % 2 === 1], [8.85, i === 2]]) {
        const wm = new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.68, 1.56, 0.10), lit ? bank.mezWindowLit : bank.mezWindow);
        wm.position.set(lx, wy, frontZ - 0.04);
        (lit ? bdg : bg).add(wm);
        box(bg, [bayW - 0.44, 0.10, 0.38], [lx, wy + 0.86, frontZ + 0.14], bank.creamWall);
      }
    }
    addSplitAcUnit(bg, bank, [-bayW * 1.0, 4.55, frontZ + 0.14]);
    addSplitAcUnit(bg, bank, [bayW * 1.0, 4.55, frontZ + 0.14]);

    // Side-wall `mezzanine_window.webp` windows facing Tarer Pukur & Majid Sarani!
    for (const sgn of [-1, 1]) {
      for (const wz of [-2.8, 2.4]) {
        for (const wy of [5.50, 8.85]) {
          const swm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.48, 2.0), bank.mezWindow);
          swm.position.set(sgn * (bw * 0.5 - 0.02), wy, wz);
          bg.add(swm);
        }
      }
    }

    addSignBox(bdg, bank, {
      title: 'বেঙ্গল এন্ড কোং  ·  BENGAL & CO.',
      subtitle: 'সাতরাস্তা মোড় · খুলনা (বার্জার পেইন্টস, সিমেন্ট ও হার্ডওয়্যারের ঐতিহ্যবাহী প্রতিষ্ঠান)',
      bg: '#691b26', fg: '#fde047', accent: '#ffffff', border: '#f59e0b', floodlights: 4, width: 896, height: 168, align: 'center',
    }, [0.4, 3.44, frontZ + 0.24], 0, 14.8, 1.04);
    addSignBox(bdg, bank, {
      title: 'বেঙ্গল এন্ড কোং',
      subtitle: 'BENGAL & CO. · KHULNA',
      bg: '#691b26', fg: '#fde047', accent: '#ffffff', border: '#f59e0b', width: 512, height: 152, align: 'center',
    }, [bw * 0.5 + 0.18, 3.44, 1.6], Math.PI * 0.5, 6.2, 0.98);

    // Towering 4-Story X-Braced Steel-Truss BASHUNDHARA CEMENT / PADMA BRIDGE Billboard crowning Satrasta More!
    addSteelTrussRooftopBillboard(bg, bdg, bank, {
      x: 0, baseY: bh + 0.88, z: frontZ - 0.85, w: 16.4, h: 7.6, legH: 1.55, variant: 3,
    });
  }

  // ============================================================================
  // 4) SOUTH KDA AVENUE CORRIDOR (ROYAL MORE GATEWAY -850.6 -> SATRASTA -1000.6)
  // ============================================================================

  // 4-GATEWAY-S) Bridges Royal More's MR Paribahan (-846.25) seamlessly to Star Kabab (-854.9)!
  buildSatrastaMultiBayBuilding(staticG, dynamicG, bank, addOBB, addWalkableSlab, {
    cx: -850.6, cz: -272.6, rotY: Math.PI - 0.08, w: 8.4, d: 10.8, floors: 2,
    wallMat: bank.concrete, trimMat: bank.darkConcrete, accentMat: bank.acpBlue, seed: 403,
    bays: [
      { title: 'ডাচ-বাংলা ফাস্ট ট্র্যাক', sub: 'DBBL 24/7 ATM & CRM', bg: '#1e3a8a', accent: '#ef4444', emblem: 'dbbl', kind: 'glass', interiorKind: 'atm', redBandGlass: true, steps: 2, pierMat: bank.acpBlue },
      { title: 'ডিজিটাল ফটো ও ফটোকপি', sub: 'অনলাইন আবেদন ও প্রিন্টিং', bg: '#0f172a', accent: '#fde047', kind: 'shutter', shutterMat: bank.shutterTeal },
    ],
  });

  // 4A) ENTERABLE স্টার কাবাব এন্ড রেস্টুরেন্ট (STAR KABAB) + গ্রীন লাইন পরিবহন + MOJO (-864.5, -273.3)
  createEnterableLandmark({
    name: 'স্টার কাবাব এন্ড রেস্টুরেন্ট (STAR KABAB)',
    zoneLabel: 'SATRASTA MORE · STAR KABAB & RESTAURANT',
    cx: -864.5, cz: -273.3, rotY: Math.PI - 0.05, w: 19.2, d: 11.6, h: 4.00, upperFloors: 2,
    wallMat: bank.crispWhite, accentMat: bank.acpRed, floorMat: tileFloorMat,
    gfFasciaMat: bank.acpBlack, doorWidth: 4.6, hasGlassDoor: false,
    signTitle: 'স্টার কাবাব এন্ড রেস্টুরেন্ট · STAR KABAB',
    signSub: 'শিক কাবাব · তন্দুরি চিকেন · স্পেশাল নান · কাচ্চি ও ফালুদা',
    signBg: '#f8fafc', signFg: '#991b1b', signAccent: '#dc2626',
    leftWingBay: {
      title: 'গ্রীন লাইন পরিবহন',
      sub: 'GREEN LINE VOLVO AC · ঢাকা ⇄ খুলনা',
      bg: '#064e3b', fg: '#ffffff', accent: '#a7f3d0', emblem: 'coach',
      kind: 'glass', interiorKind: 'bus', steps: 1, pierMat: bank.acpEmerald,
    },
    upperSign: {
      title: 'খুলনা গার্ডেন আবাসিক  ·  স্টার কাবাব ২য় তলা এসি ফ্যামিলি ডাইনিং',
      subtitle: 'AC FAMILY DINING HALL & RESIDENTIAL · KDA AVENUE, KHULNA',
      bg: '#18181b', fg: '#fde047', accent: '#ef4444', width: 896, height: 200, align: 'center',
    },
    rooftopBillboard: { w: 16.4, h: 7.0, legH: 1.40, variant: 5 },
    customExterior(sG, dG, { hd }) {
      addSidewalkStandee(sG, dG, bank, {
        x: 2.5, z: hd + 1.15, yaw: -0.16, title: 'স্টার কাবাব', sub: 'গরম শিক কাবাব ও নান', photoRel: 'assets/satrasta_more/textures/interior_star_kabab.webp',
      });
    },
    buildInterior(intG, shopDyn, toWorld, { hd, h }) {
      box(intG, [3.8, 0.96, 0.96], [2.4, 0.48, hd - 1.55], bank.steelDark);
      box(intG, [3.5, 0.08, 0.70], [2.4, 0.98, hd - 1.55], bank.emberGlow, { castShadow: false });
      for (let kx = 1.0; kx <= 3.8; kx += 0.36) {
        rodBetween(intG, [kx, 1.08, hd - 1.98], [kx, 1.08, hd - 1.12], 0.014, bank.stainlessChrome, 5);
        cylinder(intG, 0.048, 0.048, 0.46, [kx, 1.08, hd - 1.55], bank.meatSkew, 6);
      }
      box(intG, [4.0, 0.52, 1.10], [2.4, 2.42, hd - 1.55], bank.stainlessChrome);
      cylinder(intG, 0.22, 0.14, 0.78, [-0.8, 1.48, hd - 1.55], bank.meatSkew, 10);
      cylinder(intG, 0.58, 0.64, 0.98, [3.4, 0.49, -hd + 1.40], bank.copper, 12);
      cylinder(intG, 0.34, 0.34, 0.06, [3.4, 1.00, -hd + 1.40], bank.emberGlow, 10);
      for (const tx of [-3.4, 3.2]) {
        for (const tz of [-2.0, 0.8]) {
          addDetailedDiningBooth(intG, tx, tz, bank.redCloth, toWorld, -0.05, 'স্টার কাবাব ডাইনিং টেবিল', 0.18, 'star_kabab', 'meal');
        }
      }
      const skSv = toWorld(1.8, hd - 2.65);
      registerServiceStation({
        id: 'star_kabab',
        x: skSv.x,
        z: skSv.z,
        radius: 2.75,
        items: [
          { label: 'কয়লার শিক কাবাব ও গরম নান', price: 180, heal: 60, variant: 'grill_paratha', prompt: '🍢 [E] স্টার কাবাবের গরম শিক কাবাব ও স্পেশাল নান খান (৳১৮০)', toast: '🍢 স্টার কাবাবের ধোঁয়া ওঠা কয়লার শিক কাবাব ও গরম তন্দুরি নান!' },
        ],
      });
      addChandelier(intG, 0, h - 0.15, -0.5);
      addSpinningFan(-2.8, h - 0.18, -0.4, shopDyn);
      addSpinningFan(2.8, h - 0.18, -0.4, shopDyn);
    },
  });

  // 4B) Tata Motors (Nitol Motors Ltd.) · Launchpot · Game Zone (-894.0, -273.5) + NITOL-TATA BILLBOARD!
  buildSatrastaMultiBayBuilding(staticG, dynamicG, bank, addOBB, addWalkableSlab, {
    cx: -894.0, cz: -273.5, rotY: Math.PI - 0.02, w: 18.5, d: 11.4, floors: 4,
    wallMat: bank.creamWall, trimMat: bank.modernSlate, accentMat: bank.acpBlue, seed: 419,
    upperSign: {
      title: 'টাটা মোটরস (নিটল মোটরস লিঃ)  ·  খুলনা জোনাল অফিস',
      sub: 'TATA MOTORS COMMERCIAL VEHICLES & SPARE PARTS · KDA AVENUE',
      bg: '#1e3a8a', accent: '#fde047', emblem: 'tata',
    },
    rooftopBillboard: { w: 15.8, h: 6.8, legH: 1.35, variant: 4 },
    bays: [
      { title: 'টাটা মোটরস শোরুম', sub: 'নিটল-নিলয় গ্রুপ · খুলনা', bg: '#1e3a8a', accent: '#bae6fd', emblem: 'tata', kind: 'glass', interiorKind: 'elec', steps: 1, pierMat: bank.acpBlue },
      { title: 'লাঞ্চপট ক্যাফে · LAUNCHPOT', sub: 'বার্গার · পিজ্জা · কফি', bg: '#ea580c', accent: '#fef08a', kind: 'glass', interiorKind: 'kabab', steps: 1, pierMat: bank.acpOrange },
      { title: 'ভিআর গেম জোন খুলনা', sub: 'PS5 & VR GAMING LOUNGE', bg: '#0f172a', accent: '#38bdf8', kind: 'glass', interiorKind: 'elec', steps: 1, pierMat: bank.acpBlack },
      { title: 'টাটা জেনুইন পার্টস', sub: 'সার্ভিস ও লুব্রিকেন্ট', bg: '#1e293b', accent: '#fde047', kind: 'shutter', shutterMat: bank.shutterNavy },
    ],
  });

  // 4C) Soudia Paribahan & Skin Rejuvenation Clinic (-923.0, -273.6)
  buildSatrastaMultiBayBuilding(staticG, dynamicG, bank, addOBB, addWalkableSlab, {
    cx: -923.0, cz: -273.6, rotY: Math.PI - 0.01, w: 19.0, d: 11.4, floors: 4,
    wallMat: bank.whitewash, trimMat: bank.darkConcrete, accentMat: bank.acpRed, seed: 433,
    upperSign: {
      title: 'SKIN REJUVENATION & LASER CENTER (ডাঃ আরিফা বেগম)',
      sub: 'চর্ম, অ্যালার্জি ও লেজার বিশেষজ্ঞ চেম্বার · ২য় তলা, কেডিএ এভিনিউ খুলনা',
      bg: '#831843', accent: '#fde047',
    },
    bays: [
      { title: 'সৌদিয়া পরিবহন (এসি কাউন্টার)', sub: 'খুলনা ⇄ চট্টগ্রাম · কক্সবাজার · ঢাকা', bg: '#dc2626', accent: '#fef08a', emblem: 'coach', flex: true, kind: 'glass', interiorKind: 'bus', steps: 1, pierMat: bank.acpRed },
      { title: 'সৌদিয়া পার্সেল ও কার্গো', sub: 'দ্রুত বুকিং সার্ভিস', bg: '#991b1b', accent: '#fde047', kind: 'shutter', shutterMat: bank.shutterRed },
      { title: 'স্কিন রিজুভেনেশন রিসেপশন', sub: 'লেজার ও ডার্মাটোলজি ক্লিনিক', bg: '#0f172a', accent: '#f472b6', kind: 'glass', interiorKind: 'diagnostic', steps: 2, pierMat: bank.acpBlack },
      { title: 'ডার্মা কেয়ার ফার্মেসী', sub: 'স্কিন ও সার্জিক্যাল মেডিসিন', bg: '#065f46', accent: '#fef08a', emblem: 'medcross', kind: 'glass', interiorKind: 'pharm', steps: 1 },
    ],
  });

  // 4D) 3F Dark-Smoke Glass & Red-Brick + Draped Green Shade Tarp: হানিফ এন্টারপ্রাইজ & JEDDAH EXPRESS (-954.0, -273.7)
  {
    const hx = -954.0;
    const hz = -273.7;
    const hwB = 20.5;
    const hdB = 11.4;
    const gfH = 3.92;
    const hhB = 10.6;
    const hRot = Math.PI - 0.01;
    const frontZ = hdB * 0.5;
    addOBB(hx, hz, hwB, hdB, hRot, hhB + 1.5);
    const hg = new THREE.Group();
    hg.position.set(hx, 0, hz);
    hg.rotation.y = hRot;
    staticG.add(hg);
    const hdg = new THREE.Group();
    hdg.position.set(hx, 0, hz);
    hdg.rotation.y = hRot;
    dynamicG.add(hdg);

    box(hg, [hwB + 1.4, 0.162, hdB + 3.0], [0, 0.081, 1.2], bank.footpath, { castShadow: false, uvScale: 1.55 });
    addWalkableSlab(hx, hz, hwB + 1.4, hdB + 3.0, hRot, 0.162);

    box(hg, [hwB * 0.68, gfH, hdB - 1.58], [-hwB * 0.16, gfH * 0.5, -0.79], bank.modernSlate, { uvScale: 2.6 });
    box(hg, [hwB * 0.32, gfH, hdB - 1.58], [hwB * 0.34, gfH * 0.5, -0.79], bank.redBrickPillar, { uvScale: 1.2 });
    box(hg, [hwB, 1.18, 1.58], [0, gfH - 0.59, frontZ - 0.79], bank.modernSlate);
    box(hg, [hwB * 0.68, hhB - gfH, hdB], [-hwB * 0.16, gfH + (hhB - gfH) * 0.5, 0], bank.modernSlate, { uvScale: 2.6 });
    box(hg, [hwB * 0.32, hhB - gfH, hdB], [hwB * 0.34, gfH + (hhB - gfH) * 0.5, 0], bank.redBrickPillar, { uvScale: 1.2 });
    box(hg, [hwB + 0.28, 0.24, hdB + 0.28], [0, 7.15, 0], bank.darkConcrete);
    box(hg, [hwB + 0.30, 0.72, hdB + 0.30], [0, hhB + 0.36, 0], bank.darkConcrete);

    box(hg, [hwB * 0.64, 2.35, 0.10], [-hwB * 0.16, 5.45, frontZ + 0.04], bank.glassDarkSmoke);
    box(hg, [hwB * 0.64, 2.35, 0.10], [-hwB * 0.16, 8.65, frontZ + 0.04], bank.glassDarkSmoke);
    for (let mx = -hwB * 0.45; mx <= hwB * 0.14; mx += 2.1) {
      box(hg, [0.08, 6.2, 0.14], [mx, 7.05, frontZ + 0.06], bank.aluminum);
    }
    // Right brick wing windows + side elevation `mezzanine_window.webp`
    for (const fy of [5.45, 8.65]) {
      const bwm = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.52, 0.10), bank.mezWindow);
      bwm.position.set(hwB * 0.33, fy, frontZ + 0.03);
      hg.add(bwm);
      for (const sideSgn of [-1, 1]) {
        for (const bz of [-2.8, 2.8]) {
          const swm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.48, 2.0), bank.mezWindow);
          swm.position.set(sideSgn * (hwB * 0.5 + 0.02), fy, bz);
          hg.add(swm);
        }
      }
    }

    // Authentic May-2024 balcony slab + draped green sun-tarp!
    box(hg, [hwB + 0.2, 0.16, 1.15], [0, 3.88, frontZ + 0.55], bank.darkConcrete);
    rodBetween(hg, [-hwB * 0.48, 4.78, frontZ + 1.08], [hwB * 0.48, 4.78, frontZ + 1.08], 0.022, bank.aluminum, 6);
    const tarp = box(hg, [5.6, 1.95, 0.08], [hwB * 0.33, 5.25, frontZ + 0.98], bank.greenTarp);
    tarp.rotation.x = -0.12;
    tarp.rotation.z = 0.04;

    // 3 Real 3D Glazed AC Coach Ticket Counters (`interior_bus_counter.webp`) + Steel Passenger Benches!
    for (const [cxB, wB, pMat] of [[-6.7, 6.4, bank.acpRed], [0.0, 6.2, bank.acpBlue], [6.7, 6.4, bank.redBrickPillar]]) {
      box(hg, [0.34, gfH, 0.42], [cxB - wB * 0.5, gfH * 0.5, frontZ - 0.10], pMat);
      addReal3DStorefrontBay(hg, hdg, bank, {
        cx: cxB, frontZ: frontZ - 0.12, w: wB - 0.40, h: 2.62, kind: 'glass', interiorKind: 'bus', steps: 1,
      });
      box(hg, [2.1, 0.06, 0.38], [cxB, 0.52, frontZ + 0.86], bank.steelDark);
    }

    addSignBox(hdg, bank, {
      title: 'JEDDAH EXPRESS · জেদ্দা এক্সপ্রেস',
      subtitle: 'খুলনা ⇄ ঢাকা · বেনাপোল এসি/নন-এসি কাউন্টার',
      bg: '#dc2626', fg: '#ffffff', accent: '#fde047', emblem: 'coach', flex: true, width: 640, height: 152,
    }, [-6.7, 3.40, frontZ + 0.26], 0, 6.3, 0.98);
    addSignBox(hdg, bank, {
      title: 'সোহাগ ও টুঙ্গিপাড়া এক্সপ্রেস',
      subtitle: 'পদ্মা সেতু স্পেশাল সার্ভিস · সাতরাস্তা কাউন্টার',
      bg: '#1e3a8a', fg: '#ffffff', accent: '#bae6fd', emblem: 'coach', flex: true, width: 640, height: 152,
    }, [0.0, 3.40, frontZ + 0.26], 0, 6.1, 0.98);
    addSignBox(hdg, bank, {
      title: 'হানিফ এন্টারপ্রাইজ · HANIF',
      subtitle: 'সাতরাস্তা ভিআইপি কাউন্টার · খুলনা ⇄ ঢাকা',
      bg: '#991b1b', fg: '#ffffff', accent: '#fef08a', emblem: 'coach', flex: true, width: 640, height: 152,
    }, [6.7, 3.40, frontZ + 0.26], 0, 6.3, 0.98);
  }

  // 4E) FULL WALK-IN NEIGHBOR EAST OF SHAMIM HOTEL: ফুড ভিলেজ শর্মা হাউজ · সাতরাস্তা ডেন্টাল ও মেডিসিন · সাতরাস্তা ট্রাভেলস (-981.6, -273.8)
  createWalkInMultiShopArcade({
    cx: -981.6, cz: -273.8, rotY: Math.PI, w: 21.6, d: 11.4, floors: 4,
    wallMat: bank.garibSandWall, trimMat: bank.darkConcrete, accentMat: bank.acpOrange, seed: 457,
    shops: [
      {
        title: 'ফুড ভিলেজ ফাস্ট ফুড ও শর্মা হাউজ',
        sub: 'লাইভ চিকেন শর্মা · বার্গার · ক্রিস্পি ফ্রাই',
        zoneName: 'FOOD VILLAGE FAST FOOD & SHAWARMA',
        bg: '#ea580c', accent: '#fef08a', pierMat: bank.acpOrange, counterMat: bank.acpRed,
        kind: 'shawarma', npcRole: 'shawarma_chef', npcShirt: 0xdc2626, npcCap: true, npcLungi: false,
        serviceId: 'food_village',
        serviceItems: [
          { label: 'গরম চিকেন শর্মা রোল', price: 110, heal: 45, variant: 'shawarma_sweet', prompt: '🌯 [E] ফুড ভিলেজের গরম চিকেন শর্মা ও বার্গার খান (৳১১০)', toast: '🌯 ফুড ভিলেজের গরম চিকেন শর্মা — গার্লিক মেয়ো ও তাজা সালাদ!' },
        ],
      },
      {
        title: 'সাতরাস্তা ডেন্টাল ও মেডিসিন কর্নার',
        sub: '২৪ ঘণ্টা মডেল ফার্মেসী ও সার্জিক্যাল',
        zoneName: 'SATRASTA MEDICINE CORNER',
        bg: '#065f46', accent: '#fde047', emblem: 'medcross', pierMat: bank.acpEmerald, counterMat: bank.modernWhite,
        kind: 'pharmacy', npcRole: 'pharmacist', npcShirt: 0xf8fafc, npcApron: 0xe2e8f0, npcLungi: false,
        serviceId: 'satrasta_med',
        serviceItems: [
          { label: 'ঠান্ডা ওরস্যালাইন ও এনার্জি প্যাক', price: 30, heal: 100, variant: 'medicine_ors', prompt: '💊 [E] সাতরাস্তা মেডিসিন কর্নার থেকে এনার্জি প্যাক নিন (৳৩০ · +Full HP)', toast: '💊 সাতরাস্তা মেডিসিন কর্নার: পূর্ণ এনার্জি ও হেলথ রিকভারি সম্পন্ন!' },
        ],
      },
      {
        title: 'সাতরাস্তা ট্রাভেলস ও সুন্দরবন কুরিয়ার',
        sub: 'এয়ার টিকেট · ভিসা ও পার্সেল বুকিং',
        zoneName: 'SATRASTA TRAVELS & COURIER',
        bg: '#0f172a', accent: '#38bdf8', emblem: 'coach', pierMat: bank.acpBlack, counterMat: bank.modernSlate,
        kind: 'travels', npcRole: 'pharmacist', npcShirt: 0x1e3a8a, npcApron: null, npcLungi: false,
        serviceId: 'satrasta_travels',
        serviceItems: [
          { label: 'ট্রাভেল ডেস্কে খোঁজ নিন', price: 0, heal: 0, variant: null, prompt: '✈️ [E] ঢাকা-কলকাতা এয়ার ও এসি বাস শিডিউল দেখুন', toast: '✈️ সাতরাস্তা ট্রাভেলস: ঢাকা, কক্সবাজার ও কলকাতা রুটের টিকেট বুকিং চলছে!' },
        ],
      },
    ],
  });

  // 4F) 1:1 AUTHENTIC WALK-IN SE CORNER: শামীম হোটেল এন্ড রেস্টুরেন্ট · Trust Bank 24/7 Walk-In ATM (-1000.6, -273.8)
  createEnterableLandmark({
    name: 'শামীম হোটেল এন্ড রেস্টুরেন্ট (SHAMIM HOTEL)',
    zoneLabel: 'SATRASTA MORE · SHAMIM HOTEL & RESTAURANT',
    cx: -1000.6, cz: -273.8, rotY: Math.PI, w: 15.6, d: 11.6, h: 3.98, upperFloors: 3,
    wallMat: bank.crispWhite, accentMat: bank.acpEmerald, floorMat: tileFloorMat,
    gfFasciaMat: bank.acpMaroon, doorWidth: 6.4, hasGlassDoor: false,
    openRightSidePortal: true,
    signTitle: 'শামীম হোটেল এন্ড রেস্টুরেন্ট · SHAMIM HOTEL',
    signSub: 'গ্রিল চিকেন · মোঘলাই পরোটা · বিফ তেহারি · গরম ভাত-মাছ ও ১০ পদের ভর্তা',
    signBg: '#991b1b', signFg: '#fde047', signAccent: '#ffffff',
    leftWingBay: {
      title: 'Trust Bank 24/7 ATM',
      sub: 'ট্রাস্ট ব্যাংক সিআরএম / এটিএম বুথ',
      bg: '#15803d', fg: '#ffffff', accent: '#dcfce7', emblem: 'trustbank',
      kind: 'glass', interiorKind: 'atm', redBandGlass: false, steps: 2, pierMat: bank.acpEmerald, walkInAtm: true,
    },
    upperSign: {
      title: 'Trust Bank PLC  |  ট্রাস্ট ব্যাংক পিএলসি',
      subtitle: 'A Bank for Financial Inclusion · সাতরাস্তা শাখা, খুলনা',
      bg: '#15803d', fg: '#ffffff', accent: '#fef08a', border: '#86efac', emblem: 'trustbank', width: 1024, height: 220, align: 'left',
    },
    customExterior(sG, dG, { w, h, hw, hd }) {
      addSignBox(dG, bank, {
        title: 'ডিফেন্স ডেন্টাল কেয়ার · Defence Dental Care',
        subtitle: 'ডেন্টিস্ট: মোঃ রাসেল পারভেজ · ইসলামপুর রোড ও সাতরাস্তা মোড়, খুলনা',
        bg: '#14532d', fg: '#e2e8f0', accent: '#86efac', emblem: 'medcross', width: 768, height: 168, align: 'left',
      }, [0, h + 4.74, hd + 0.46], 0, w - 0.8, 1.04);
      // Roundabout-facing West sign for Shamim Hotel!
      addSignBox(dG, bank, {
        title: 'শামীম হোটেল · গরম গ্রিল চিকেন ও মোঘলাই পরোটা',
        subtitle: 'সাতরাস্তা মোড় কর্নার · খুলনা (ভেতরে ফ্যামিলি ডাইনিং)',
        bg: '#7f1d1d', fg: '#fde047', accent: '#ffffff', width: 640, height: 156, align: 'center',
      }, [hw + 0.22, 3.36, 1.6], Math.PI * 0.5, 6.8, 0.98);
      addSidewalkStandee(sG, dG, bank, {
        x: 2.8, z: hd + 1.15, yaw: -0.18, title: 'শামীম হোটেল', sub: 'গ্রিল চিকেন ও পরোটা ১৩০/-', photoRel: 'assets/satrasta_more/textures/shamim_grill_counter.webp',
      });
      cylinder(sG, 0.28, 0.28, 0.88, [4.6, 0.60, hd + 0.55], bank.blueDrum, 12);
      for (const lx of [5.35, 5.85]) {
        cylinder(sG, 0.19, 0.19, 0.72, [lx, 0.52, hd + 0.72], bank.lpgRed, 10);
        cylinder(sG, 0.09, 0.09, 0.14, [lx, 0.92, hd + 0.72], bank.lpgRed, 8);
      }
      box(sG, [0.22, 9.2, 0.14], [-hw + 1.1, h + 4.7, hd + 0.05], bank.acpEmerald);
    },
    buildInterior(intG, shopDyn, toWorld, { hw, hd, h }) {
      const shopRotY = Math.PI;
      // Back wall warm ceramic subway tiles + giant Shamim Hotel menu board!
      const backTile = new THREE.Mesh(new THREE.PlaneGeometry(14.6, h - 0.4), bank.creamSubwayTile);
      backTile.position.set(0, (h - 0.4) * 0.5, -hd + 0.30);
      intG.add(backTile);

      const shMenu = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.65), new THREE.MeshStandardMaterial({
        map: makeMenuBoardTexture('শামীম হোটেল এন্ড রেস্টুরেন্ট · স্পেশাল মেনু', [
          '১. কোয়ার্টার গ্রিল চিকেন + মোঘলাই পরোটা .... ১৩০ টাকা',
          '২. স্পেশাল বিফ তেহারি / খাসির রেজালা ........ ১৬০ টাকা',
          '৩. গরম ভাত + দেশী রুই মাছ + ১০ পদের ভর্তা ... ১২০ টাকা',
          '৪. তন্দুরি নান, ডাল মাখানি ও স্পেশাল দই ..... ৬০ টাকা',
        ], '#7f1d1d', '#fde047'),
      }));
      shMenu.position.set(-0.6, 2.68, -hd + 0.34);
      intG.add(shMenu);

      // Live Front Rotisserie Grill Chicken, Mughlai Paratha & Tehari Handi Showcase (`shamim_grill_counter.webp`)!
      const cntX = 2.1;
      const cntZ = hd - 1.85;
      box(intG, [5.4, 1.02, 1.05], [cntX, 0.51, cntZ], bank.stainlessChrome);
      const grillPhoto = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.38), bank.shamimGrillCounter);
      grillPhoto.position.set(cntX, 1.48, cntZ + 0.54);
      shopDyn.add(grillPhoto);
      const grillPhotoBack = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.38), bank.shamimGrillCounter);
      grillPhotoBack.position.set(cntX, 1.48, cntZ - 0.54);
      grillPhotoBack.rotation.y = Math.PI;
      shopDyn.add(grillPhotoBack);
      box(intG, [5.44, 0.08, 1.12], [cntX, 2.20, cntZ], bank.stainlessChrome);
      const cntWPos = toWorld(cntX, cntZ);
      addOBB(cntWPos.x, cntWPos.z, 5.4, 1.08, shopRotY, 2.2);

      // Animated 3D Rotating Horizontal Grill Chicken Skewers over glowing orange heating coils!
      box(intG, [1.55, 0.07, 0.48], [cntX + 1.5, 1.08, cntZ], bank.emberGlow, { castShadow: false });
      for (const gy of [1.46, 1.82]) {
        const spitG = new THREE.Group();
        const spW = toWorld(cntX + 1.5, cntZ);
        spitG.position.set(spW.x, gy, spW.z);
        spitG.rotation.y = shopRotY;
        const rod = cylinder(spitG, 0.015, 0.015, 1.48, [0, 0, 0], bank.stainlessChrome, 6);
        rod.rotation.z = Math.PI * 0.5;
        for (const gxOff of [-0.42, 0.0, 0.42]) {
          const ch = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), bank.goldenRoast);
          ch.scale.set(1.32, 0.82, 0.88);
          ch.position.set(gxOff, 0, 0);
          spitG.add(ch);
        }
        liveG.add(spitG);
        animatedRotisseries.push({ group: spitG, axis: 'x' });
      }

      // Steaming Brass Beef Tehari & Khichuri Degs + Bain-Marie Curry Counter!
      for (let i = 0; i < 3; i++) {
        const hxOff = cntX - 1.8 + i * 0.85;
        cylinder(intG, 0.34, 0.28, 0.42, [hxOff, 1.24, cntZ], bank.brass, 12);
        cylinder(intG, 0.36, 0.36, 0.06, [hxOff, 1.46, cntZ], bank.copper, 12);
      }
      const stSh = toWorld(cntX - 1.0, cntZ);
      spawnAnimatedSteam(stSh.x, 1.82, stSh.z, 3, 0.45);

      // Animated 3D Shamim Bhai / Master Chef NPC behind counter!
      const shamimNpcPos = toWorld(cntX + 0.4, cntZ - 0.92);
      const shamimNpc = buildSatrastaShopkeeperNPC(bank, {
        x: shamimNpcPos.x, y: 0.18, z: shamimNpcPos.z, rotY: 0,
        role: 'grill_chef', shirtColor: 0x991b1b, apronColor: 0xf8fafc, wearLungi: true, wearCap: true,
      });
      liveG.add(shamimNpc.group);
      animatedShopkeepers.push(shamimNpc);

      // Cash desk + bKash/Nagad QR + Washbasin & Mirror
      box(intG, [1.55, 1.04, 0.85], [-hw + 4.3, 0.52, -hd + 1.45], bank.darkWood);
      const shQr = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.03), bank.bkashNagadPlaque);
      shQr.position.set(-hw + 4.3, 1.18, -hd + 1.75);
      intG.add(shQr);
      box(intG, [0.64, 0.88, 1.65], [-hw + 0.62, 0.44, -1.5], bank.porcelain);
      box(intG, [0.05, 0.96, 1.45], [-hw + 0.34, 1.62, -1.5], bank.mirrorSurface);

      // 4 Spacious Family Dining Booths with 3D Grill-Paratha Platters!
      for (const tx of [-2.4, 2.8]) {
        for (const tz of [-3.1, -0.4]) {
          addDetailedDiningBooth(intG, tx, tz, bank.emeraldWall, toWorld, 0, 'শামীম হোটেল ডাইনিং টেবিল', 0.18, 'shamim_hotel', 'meal');
        }
      }

      const shServicePos = toWorld(cntX - 0.4, cntZ - 1.25);
      registerServiceStation({
        id: 'shamim_hotel',
        x: shServicePos.x,
        z: shServicePos.z,
        radius: 3.1,
        items: [
          { label: 'গরম গ্রিল চিকেন ও মোঘলাই পরোটা', price: 130, heal: 65, variant: 'grill_paratha', prompt: '🍗 [E] শামীম হোটেলের গরম গ্রিল চিকেন ও মোঘলাই পরোটা খান (৳১৩০) · [K] মেনু বদলান', toast: '🍗 আহ্! শামীম হোটেলের মচমচে মোঘলাই পরোটা ও গরম গ্রিল চিকেন — অসাধারণ স্বাদ!' },
          { label: 'স্পেশাল বিফ তেহারি', price: 160, heal: 75, variant: 'khichuri_tehari', prompt: '🍛 [E] শামীম হোটেলের গরম বিফ তেহারি খান (৳১৬০) · [K] মেনু বদলান', toast: '🍛 শামীম হোটেলের সরিষার তেলের খাঁটি বিফ তেহারি ও সালাদ!' },
          { label: 'গরম ভাত, দেশী মাছ ও ১০ পদের ভর্তা', price: 120, heal: 60, variant: 'khichuri_tehari', prompt: '🐟 [E] শামীম হোটেলের গরম ভাত, রুই মাছ ও ভর্তা খান (৳১২০) · [K] মেনু বদলান', toast: '🐟 দেশী রুই মাছ ভুনা, ঘন ডাল ও ১০ পদের ভর্তা দিয়ে পেটপুরে দুপুরের খাবার!' },
        ],
      });

      addSpinningFan(-2.2, h - 0.18, -1.2, shopDyn);
      addSpinningFan(2.4, h - 0.18, -1.2, shopDyn);
    },
  });

  // ============================================================================
  // 5) WEST / SW / NW SATRASTA MORE & ALL WALK-IN NEIGHBORING SHOPS (-1030 -> -1145)
  // ============================================================================

  // 5A) 1:1 AUTHENTIC SW CORNER: বিল্লাল ভাইয়ের ভাইরাল মাল্টা চা · ইউনুস টি স্টল · আল-মদিনা বেকারী কর্নার + ROBI 4.5G BILLBOARD!
  createEnterableLandmark({
    name: 'বিল্লাল ভাইয়ের ভাইরাল মাল্টা চা ও আল-মদিনা বেকারী কর্নার',
    zoneLabel: 'SATRASTA MORE · BILLAL BHAI & VIRAL MALTA TEA HOUSE',
    cx: CX - 32.5, cz: -274.2, rotY: Math.PI, w: 18.4, d: 12.4, h: 3.96, upperFloors: 1,
    wallMat: bank.alMadinaMintWall, accentMat: bank.acpBlue, floorMat: luxuryMarbleMat,
    gfFasciaMat: bank.acpBlue, doorWidth: 8.6, hasGlassDoor: false,
    openLeftSidePortal: true,
    signTitle: 'বিল্লাল ভাইয়ের ভাইরাল মাল্টা চা · আল-মদিনা বেকারী · pepsi',
    signSub: 'ইউনুস টি স্টল · ঘন মালাই চা · গরম বাটার বান · শাহী মিষ্টি পান · খোলা ২৪ ঘণ্টা',
    signBg: '#1d4ed8', signFg: '#ffffff', signAccent: '#fde047', signEmblem: 'pepsi',
    upperSign: {
      title: 'Knowledge Point  ·  PTE COMPUTER & IELTS KHULNA',
      subtitle: 'সাতরাস্তা মোড় · ইকবালনগর মেইন রোড কর্নার, খুলনা',
      bg: '#1e293b', fg: '#f8fafc', accent: '#facc15', width: 768, height: 190, align: 'center',
    },
    rooftopBillboard: { w: 15.8, h: 7.2, legH: 1.45, variant: 2, rotY: -0.18 },
    customExterior(sG, dG, { hw, hd, h, toWorld }) {
      box(sG, [17.0, 0.14, 0.92], [0, h + 0.08, hd + 0.44], bank.darkConcrete);
      rodBetween(sG, [-8.3, h + 0.92, hd + 0.86], [8.3, h + 0.92, hd + 0.86], 0.02, bank.steelDark, 6);
      for (let rx = -8.0; rx <= 8.1; rx += 1.0) {
        rodBetween(sG, [rx, h + 0.14, hd + 0.86], [rx, h + 0.92, hd + 0.86], 0.014, bank.steelDark, 4);
      }
      // Prominent Roundabout-Facing (East) Signboard above the wide-open corner tea veranda!
      addSignBox(dG, bank, {
        title: 'সাতরাস্তার ভাইরাল মাল্টা চা · বিল্লাল ভাই ও ইউনুস টি স্টল',
        subtitle: 'প্রতিষ্ঠা: ২০০৫ · মালাই চা · নগদ ও বিকাশ পয়েন্ট · শাহী মিষ্টি পান',
        bg: '#b91c1c', fg: '#fde047', accent: '#ffffff', floodlights: 3, width: 768, height: 168, align: 'center',
      }, [-hw - 0.22, 3.38, 1.8], -Math.PI * 0.5, 7.8, 1.04);

      addSidewalkStandee(sG, dG, bank, {
        x: -hw - 1.15, z: 4.6, yaw: -1.15, title: 'ভাইরাল মাল্টা চা', sub: 'বিল্লাল ভাইয়ের স্পেশাল ২০/-', photoRel: 'assets/satrasta_more/textures/billal_tea_alcove.webp',
      });

      // Outdoor Adda Benches & RFL Plastic Stools on BOTH KDA North Footpath AND Roundabout East Apron!
      box(sG, [2.10, 0.46, 0.48], [5.2, 0.39, hd + 1.08], bank.warmWood);
      const benchNorth = toWorld(5.2, hd + 1.08);
      seats.push({ seatX: benchNorth.x, seatZ: benchNorth.z, seatY: 0.64, yaw: 0, fy: 0.16, label: 'বিল্লাল ভাইয়ের ফুটপাত চায়ের বেঞ্চ', shopServiceId: 'billal_tea' });

      box(sG, [0.48, 0.46, 2.15], [-hw - 1.25, 0.39, 1.8], bank.warmWood);
      const benchEast = toWorld(-hw - 1.25, 1.8);
      seats.push({ seatX: benchEast.x, seatZ: benchEast.z, seatY: 0.64, yaw: Math.PI * 0.5, fy: 0.16, label: 'সাতরাস্তা মোড় কর্নার মাল্টা চা বেঞ্চ', shopServiceId: 'billal_tea' });

      for (const [sxOff, szOff, col] of [[-hw - 1.15, 3.5, bank.acpRed], [-hw - 1.15, 0.1, bank.acpBlue], [3.4, hd + 1.08, bank.acpRed]]) {
        cylinder(sG, 0.21, 0.17, 0.46, [sxOff, 0.39, szOff], col, 10);
        const stP = toWorld(sxOff, szOff);
        seats.push({ seatX: stP.x, seatZ: stP.z, seatY: 0.63, yaw: Math.PI, fy: 0.16, label: 'চায়ের আড্ডা প্লাস্টিক টুল', shopServiceId: 'billal_tea' });
      }
      // Authentic blue water drum & cup-rinsing bucket at stall corner
      cylinder(sG, 0.26, 0.26, 0.82, [-hw - 0.55, 0.57, -0.45], bank.blueDrum, 12);
    },
    buildInterior(intG, shopDyn, toWorld, { w, d, hw, hd, h }) {
      const shopRotY = Math.PI;
      const bananaMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.48 });
      const woodPanelMat = new THREE.MeshStandardMaterial({ color: 0x6b3f20, roughness: 0.56 });

      // Cream ceramic subway-tile interior walls + 1K `billal_tea_alcove.webp` & `billal_tea_wall_shelves.webp`!
      const backTileWall = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.6, h - 0.35), bank.creamSubwayTile);
      backTileWall.position.set(0, (h - 0.35) * 0.5, -hd + 0.30);
      intG.add(backTileWall);

      const alcoveBackdrop = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.25), bank.billalAlcove);
      alcoveBackdrop.position.set(-hw + 2.65, 1.72, -hd + 0.33);
      intG.add(alcoveBackdrop);

      const westShelfMural = new THREE.Mesh(new THREE.PlaneGeometry(d - 1.4, 3.15), bank.billalShelfWall);
      westShelfMural.position.set(hw - 0.31, 1.68, -0.2);
      westShelfMural.rotation.y = -Math.PI * 0.5;
      intG.add(westShelfMural);

      // Warm hanging tungsten Edison bulbs across both open verandas!
      for (let bx = -6.8; bx <= 6.8; bx += 1.55) {
        cylinder(intG, 0.008, 0.008, 0.32, [bx, 2.66, hd - 0.15], bank.steelDark, 5);
        const eBulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), bank.uplightGold);
        eBulb.position.set(bx, 2.48, hd - 0.15);
        shopDyn.add(eBulb);
      }
      for (let bz = 0.2; bz <= 4.8; bz += 1.50) {
        cylinder(intG, 0.008, 0.008, 0.32, [-hw + 0.25, 2.66, bz], bank.steelDark, 5);
        const sBulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), bank.uplightGold);
        sBulb.position.set(-hw + 0.25, 2.48, bz);
        shopDyn.add(sBulb);
      }

      // ======================================================================
      // 1) BILLAL BHAI'S LIVE MALTA & MALAI TEA COUNTER (Open Corner Focal!)
      // ======================================================================
      const teaX = -4.6;
      const teaZ = 2.45;
      box(intG, [3.85, 1.02, 1.16], [teaX, 0.51, teaZ], bank.emeraldWall);
      box(intG, [3.95, 0.08, 1.24], [teaX, 1.04, teaZ], bank.stainlessChrome);
      const teaCntW = toWorld(teaX, teaZ);
      addOBB(teaCntW.x, teaCntW.z, 3.95, 1.22, shopRotY, 1.45);

      // 3 Simmering Brass & Copper Tea Kettles (`কেতলি`) over Glowing Burners + Live Rising Steam!
      box(intG, [1.85, 0.14, 0.62], [teaX - 0.72, 1.14, teaZ], bank.steelDark);
      for (let ki = 0; ki < 3; ki++) {
        const kx = teaX - 1.32 + ki * 0.60;
        const kMat = ki === 1 ? bank.brass : bank.copper;
        cylinder(intG, 0.15, 0.17, 0.04, [kx, 1.23, teaZ], bank.emberGlow, 10);
        cylinder(intG, 0.16, 0.22, 0.36, [kx, 1.43, teaZ], kMat, 12);
        cylinder(intG, 0.10, 0.12, 0.06, [kx, 1.63, teaZ], bank.stainlessChrome, 10);
        // Spout
        const spout = cylinder(intG, 0.022, 0.032, 0.22, [kx + 0.19, 1.48, teaZ + 0.06], kMat, 8);
        spout.rotation.z = -0.65;
      }
      const kettleSteamW = toWorld(teaX - 0.72, teaZ);
      spawnAnimatedSteam(kettleSteamW.x, 1.88, kettleSteamW.z, 4, 0.42);

      // Pyramid of Danish Condensed Milk Cans (`কনডেন্সড মিল্কের কৌটা`) on counter!
      const canMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.32, metalness: 0.35 });
      for (let row = 0; row < 3; row++) {
        for (let c = 0; c < 3 - row; c++) {
          const cxCan = teaX + 0.46 + (c + row * 0.5) * 0.13;
          cylinder(intG, 0.055, 0.055, 0.12, [cxCan, 1.14 + row * 0.12, teaZ + 0.26], canMat, 10);
          cylinder(intG, 0.056, 0.056, 0.04, [cxCan, 1.14 + row * 0.12, teaZ + 0.26], bank.modernWhite, 10);
        }
      }

      // 2 Woven Baskets Piled High with 3D Bright Orange Maltas (`তাজা মাল্টা`) & Green Lemons (`কাগজি লেবু`)!
      for (const [bOff, fMat] of [[1.15, bank.maltaOrange], [1.62, bank.lemonGreen]]) {
        cylinder(intG, 0.23, 0.16, 0.14, [teaX + bOff, 1.15, teaZ + 0.22], bank.warmWood, 12);
        for (let fi = 0; fi < 7; fi++) {
          const fa = (fi / 6) * Math.PI * 2;
          const fr = fi === 6 ? 0 : 0.11;
          const fy = fi === 6 ? 1.29 : 1.23;
          const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 6), fMat);
          fruit.position.set(teaX + bOff + Math.cos(fa) * fr, fy, teaZ + 0.22 + Math.sin(fa) * fr);
          intG.add(fruit);
        }
      }

      // Stacked Terracotta Clay Cups (`মাটির ভাড়`) & Glass Jars (`বিস্কুট ও মশলার বয়াম`)!
      for (let st = 0; st < 3; st++) {
        cylinder(intG, 0.048, 0.036, 0.24, [teaX + 0.52 + st * 0.12, 1.20, teaZ - 0.28], bank.clayCupMat, 10);
      }
      for (let j = 0; j < 3; j++) {
        cylinder(intG, 0.085, 0.085, 0.24, [teaX + 1.05 + j * 0.22, 1.20, teaZ - 0.28], bank.glassClearTint, 10);
        cylinder(intG, 0.075, 0.075, 0.16, [teaX + 1.05 + j * 0.22, 1.16, teaZ - 0.28], bank.parathaGold, 8);
        cylinder(intG, 0.082, 0.082, 0.03, [teaX + 1.05 + j * 0.22, 1.33, teaZ - 0.28], bank.acpRed, 10);
      }

      // 3 Hanging Bunches of Ripe Yellow Sagar Bananas (`ঝুলন্ত পাকা কলা`) along front beam!
      for (const hangX of [teaX - 1.55, teaX + 0.15, teaX + 1.72]) {
        rodBetween(intG, [hangX, 2.74, teaZ + 0.52], [hangX, 2.12, teaZ + 0.52], 0.012, bank.steelDark, 5);
        for (let bi = 0; bi < 8; bi++) {
          const ba = (bi / 8) * Math.PI * 2;
          const ban = cylinder(intG, 0.028, 0.020, 0.23, [hangX + Math.cos(ba) * 0.085, 2.00, teaZ + 0.52 + Math.sin(ba) * 0.085], bananaMat, 6);
          ban.rotation.z = Math.cos(ba) * 0.44;
          intG.add(ban);
        }
      }

      // bKash / Nagad Payment Plaque right on Billal Bhai's counter!
      const billalQr = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.26, 0.025), bank.bkashNagadPlaque);
      billalQr.position.set(teaX - 1.72, 1.21, teaZ + 0.42);
      intG.add(billalQr);

      // ANIMATED 3D BILLAL BHAI NPC (`বিল্লাল ভাই`) Standing Clearly Between Kettles & Malta Baskets Pulling Golden Cha!
      box(intG, [0.95, 0.18, 0.72], [teaX + 0.38, 0.09, teaZ - 0.88], bank.warmWood);
      const billalPos = toWorld(teaX + 0.38, teaZ - 0.88);
      const billalNpc = buildSatrastaShopkeeperNPC(bank, {
        x: billalPos.x, y: 0.36, z: billalPos.z, rotY: Math.PI,
        role: 'tea_master', shirtColor: 0x15803d, apronColor: 0xfef08a, wearLungi: true, wearCap: false,
      });
      billalNpc.group.scale.setScalar(1.06);
      liveG.add(billalNpc.group);
      animatedShopkeepers.push(billalNpc);

      // Interactive Tea Drinking Station #1 (reachable from BOTH front & inside!)
      const teaOrderPos = toWorld(teaX - 0.15, teaZ + 1.15);
      registerServiceStation({
        id: 'billal_tea',
        x: teaOrderPos.x,
        z: teaOrderPos.z,
        radius: 3.35,
        items: [
          {
            label: 'বিল্লাল ভাইয়ের ভাইরাল মাল্টা চা',
            price: 20,
            heal: 40,
            variant: 'malta_tea',
            prompt: '☕ [E] বিল্লাল ভাইয়ের গরম ভাইরাল মাল্টা চা খান (৳২০) · [K] অন্য চা দেখুন',
            toast: '☕ আহ্! বিল্লাল ভাইয়ের গরম ভাইরাল মাল্টা চা — তাজা মাল্টার রস ও বিট লবণের জাদু!',
          },
          {
            label: 'বিল্লাল ভাইয়ের স্পেশাল মালাই চা (মাটির ভাড়ে)',
            price: 25,
            heal: 45,
            variant: 'malai_tea',
            prompt: '🏺 [E] মাটির ভাড়ে বিল্লাল ভাইয়ের ঘন মালাই চা খান (৳২৫) · [K] অন্য চা দেখুন',
            toast: '🏺 মাটির ভাড়ে গরম ঘন সর দেওয়া মালাই চা — সাতরাস্তার আসল স্বাদ!',
          },
          {
            label: 'আল-মদিনা গরম বাটার বান ও দুধ চা',
            price: 40,
            heal: 55,
            variant: 'butter_bun',
            prompt: '🥐 [E] গরম বাটার বান ও স্পেশাল দুধ চা খান (৳৪০) · [K] অন্য চা দেখুন',
            toast: '🥐 নরম গরম বাটার বান আর বিল্লাল ভাইয়ের কড়া দুধ চা — জমে ক্ষীর!',
          },
          {
            label: 'আদা-লবঙ্গ মশলা রং চা',
            price: 15,
            heal: 30,
            variant: 'malta_tea',
            prompt: '🍵 [E] আদা-এলাচ-লবঙ্গ মশলা রং চা খান (৳১৫) · [K] অন্য চা দেখুন',
            toast: '🍵 আদা, এলাচ ও লবঙ্গ দেওয়া কড়া গরম রং চা — এক চুমুকেই চাঙ্গা!',
          },
        ],
      });

      // ======================================================================
      // 2) AL-MADINA BAKERY SHOWCASE & PEPSI ICE-COLD VISICOOLER FRIDGE
      // ======================================================================
      const bakX = 3.6;
      const bakZ = 2.65;
      box(intG, [3.4, 0.56, 0.92], [bakX, 0.28, bakZ], bank.stainlessChrome);
      const bakFront = new THREE.Mesh(new THREE.PlaneGeometry(3.26, 0.74), bank.sweetShowcaseFront);
      bakFront.position.set(bakX, 0.94, bakZ + 0.47);
      shopDyn.add(bakFront);
      box(intG, [3.4, 0.78, 0.90], [bakX, 0.95, bakZ], bank.glassClearTint, { castShadow: false });
      box(intG, [3.48, 0.06, 0.96], [bakX, 1.36, bakZ], bank.stainlessChrome);
      const bakCntW = toWorld(bakX, bakZ);
      addOBB(bakCntW.x, bakCntW.z, 3.45, 0.95, shopRotY, 1.45);

      // Tall Pepsi ICE COLD Glass-Door Beverage Fridge right beside bakery counter!
      const frX = 6.2;
      const frZ = 2.55;
      box(intG, [1.05, 2.08, 0.88], [frX, 1.04, frZ], bank.acpBlue);
      const frDoor = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.98), bank.pepsiFridgeFront);
      frDoor.position.set(frX, 1.05, frZ + 0.45);
      shopDyn.add(frDoor);
      const frW = toWorld(frX, frZ);
      addOBB(frW.x, frW.z, 1.10, 0.92, shopRotY, 2.15);

      const bakOrderPos = toWorld(bakX, bakZ + 1.15);
      registerServiceStation({
        id: 'almadina_bakery',
        x: bakOrderPos.x,
        z: bakOrderPos.z,
        radius: 2.35,
        items: [
          {
            label: 'আল-মদিনা গরম বাটার বান ও পেটিস',
            price: 40,
            heal: 50,
            variant: 'butter_bun',
            prompt: '🥐 [E] আল-মদিনা বেকারীর গরম বাটার বান ও পেটিস নিন (৳৪০)',
            toast: '🥐 আল-মদিনা বেকারীর তাজা গরম বাটার বান ও মচমচে পেটিস!',
          },
        ],
      });

      // ======================================================================
      // 3) CORNER SHAHI MISTI PAAN STALL (Right at the Roundabout Corner!)
      // ======================================================================
      const panX = -hw + 1.35;
      const panZ = hd - 1.10;
      box(intG, [1.65, 0.98, 1.25], [panX, 0.49, panZ], woodPanelMat);
      box(intG, [1.72, 0.07, 1.32], [panX, 1.01, panZ], bank.stainlessChrome);
      box(intG, [1.56, 0.72, 0.92], [panX, 1.40, panZ + 0.10], bank.glassClearTint, { castShadow: false });
      for (let bx = -0.48; bx <= 0.50; bx += 0.32) {
        cylinder(intG, 0.115, 0.135, 0.22, [panX + bx, 1.14, panZ + 0.20], bank.panGreen, 8);
      }
      const panCntW = toWorld(panX, panZ);
      addOBB(panCntW.x, panCntW.z, 1.72, 1.32, shopRotY, 1.65);

      const panOrderPos = toWorld(panX - 0.85, panZ + 0.65);
      registerServiceStation({
        id: 'billal_paan',
        x: panOrderPos.x,
        z: panOrderPos.z,
        radius: 2.25,
        items: [
          {
            label: 'সাতরাস্তার শাহী মিষ্টি পান',
            price: 30,
            heal: 25,
            variant: 'shahi_paan',
            prompt: '🌿 [E] চায়ের পর সাতরাস্তার স্পেশাল শাহী মিষ্টি পান খান (৳৩০)',
            toast: '🌿 তবক ও মোরব্বা দেওয়া সাতরাস্তার স্পেশাল শাহী মিষ্টি পান!',
          },
        ],
      });

      // ======================================================================
      // 4) 6 RUSTIC WOODEN TEA-ADDA TABLES + LIVE CRICKET TV + MENU BOARD
      // ======================================================================
      for (const tz of [-1.2, -3.9]) {
        for (const tx of [-5.2, 0.0, 5.2]) {
          addRusticTeaAddaTable(intG, tx, tz, toWorld, shopRotY + Math.PI, 'বিল্লাল ভাইয়ের চায়ের আড্ডা বেঞ্চ', 0.18, 'billal_tea');
        }
      }

      box(intG, [2.16, 1.24, 0.09], [1.8, 2.74, -hd + 0.35], bank.steelDark);
      const tvPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.00, 1.10), bank.tvScreen);
      tvPlane.position.set(1.8, 2.74, -hd + 0.41);
      intG.add(tvPlane);

      const menu = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.52), new THREE.MeshStandardMaterial({
        map: makeMenuBoardTexture('বিল্লাল ভাইয়ের ভাইরাল মাল্টা ও মালাই চা মেনু', [
          '১. স্পেশাল ভাইরাল মাল্টা চা (তাজা মাল্টা) ... ২০ টাকা',
          '২. বিল্লাল ভাইয়ের ঘন মালাই চা (মাটির ভাড়) ... ২৫ টাকা',
          '৩. আল-মদিনা গরম বাটার বান ও দুধ চা ......... ৪০ টাকা',
          '৪. সাতরাস্তার শাহী মিষ্টি পান .................. ৩০ টাকা',
        ], '#064e3b', '#fde047'),
      }));
      menu.position.set(4.8, 2.66, -hd + 0.35);
      intG.add(menu);

      for (const fx of [-4.5, 0.5, 5.0]) addSpinningFan(fx, h - 0.18, -1.6, shopDyn);
    },
  });

  // 5B) NW CORNER: 100% WALK-IN মেসার্স শামীম ড্রাগ স্টোর & গরীব নেওয়াজ ক্লিনিক ডায়াগনস্টিক লিঃ (CX - 31.5, -310.0)
  {
    const gx = CX - 31.5;
    const gz = -310.0;
    const gw = 18.6;
    const gd = 11.8;
    const ghw = gw * 0.5;
    const ghd = gd * 0.5;
    const gfH = 3.92;
    const flH = 3.05;
    const floors = 6;
    const totalH = gfH + (floors - 1) * flH;
    const frontZ = ghd;
    const toWorld = (lx, lz) => ({ x: gx + lx, z: gz + lz });

    const gg = new THREE.Group();
    gg.position.set(gx, 0, gz);
    staticG.add(gg);
    const gdg = new THREE.Group();
    gdg.position.set(gx, 0, gz);
    dynamicG.add(gdg);
    const gInt = new THREE.Group();
    gInt.position.set(gx, 0.18, gz);

    // Walkable interior tile floor + exterior herringbone sidewalk!
    box(gg, [gw, 0.18, gd], [0, 0.09, 0], luxuryMarbleMat, { uvScale: 1.8 });
    box(gg, [gw + 2.4, 0.162, 3.6], [0.3, 0.081, frontZ + 1.6], bank.footpath, { castShadow: false, uvScale: 1.55 });
    box(gg, [3.2, 0.162, gd + 2.0], [ghw + 1.4, 0.081, 0.6], bank.footpath, { castShadow: false, uvScale: 1.55 });
    addWalkableSlab(gx + 0.8, gz + 0.9, gw + 3.8, gd + 4.0, 0, 0.18);

    // Solid outer shell walls (West, Back, East-back, plus center divider separating Clinic Lobby & Shamim Drug Store!)
    const addGWall = (lx, lz, sw, sd, sy = gfH, mat = bank.garibSandWall) => {
      box(gg, [sw, sy, sd], [lx, sy * 0.5, lz], mat, { uvScale: 2.6 });
      addOBB(gx + lx, gz + lz, sw, sd, 0, sy);
    };
    addGWall(-ghw + 0.15, 0, 0.30, gd);
    addGWall(0, -ghd + 0.15, gw, 0.30);
    // Open corner window/doorway on East Roundabout side (`z = 0.5 .. frontZ`), solid behind `z = 0.5`!
    addGWall(ghw - 0.15, (-ghd + 0.5) * 0.5, 0.30, ghd + 0.5);
    // Center partition wall between Garib Newaz Clinic (West: -9.3..0) and M/S Shamim Drug Store (East: 0..+9.3)
    addGWall(0.0, -0.3, 0.24, gd - 0.6, gfH, bank.crispWhite);

    // Front structural piers + wide walk-in portals (`6.6m` Clinic Portal on West, `6.8m` Shamim Drug Store Portal on East!)
    for (const [px, pMat] of [[-ghw + 0.22, bank.acpBlue], [0.0, bank.acpEmerald], [ghw - 0.22, bank.acpEmerald]]) {
      box(gg, [0.42, gfH, 0.46], [px, gfH * 0.5, frontZ - 0.10], pMat);
      addOBB(gx + px, gz + frontZ - 0.10, 0.44, 0.48, 0, gfH);
    }
    for (const [mx, mw] of [[-4.65, 6.8], [4.65, 6.8]]) {
      box(gg, [mw, 0.10, 0.52], [mx, 0.12, frontZ + 0.24], bank.marbleWhite);
      box(gg, [1.8, 0.024, 0.50], [mx, 0.175, frontZ + 0.52], bank.doormatGreen);
      const awn = box(gg, [8.8, 0.07, 1.35], [mx, 2.86, frontZ + 0.55], bank.corrugatedTin, { uvScale: 1.4 });
      awn.rotation.x = 0.15;
    }
    box(gg, [gw, gfH - 2.76, 0.32], [0, 2.76 + (gfH - 2.76) * 0.5, frontZ - 0.06], bank.acpBlue);
    box(gg, [gw - 0.5, 0.05, gd - 0.5], [0, gfH - 0.12, 0], bank.ceilingBright, { castShadow: false });
    box(gg, [gw + 0.24, 0.24, gd + 0.24], [0, gfH, 0], bank.darkConcrete);

    // Upper 5 Floors (`f = 1..5`) — collision starts ONLY at `minH = gfH` (`3.92m`) so ground floor is 100% walk-in!
    addOBB(gx, gz, gw, gd, 0, totalH + 3.0, gfH);
    box(gg, [gw, totalH - gfH, gd], [0, gfH + (totalH - gfH) * 0.5, 0], bank.garibSandWall, { uvScale: 3.2 });
    box(gg, [gw + 0.28, 0.85, gd + 0.28], [0, totalH + 0.42, 0], bank.garibSandWall);

    const gnDocMat = makeDoctorScheduleBoardMaterial('গরীব নেওয়াজ ক্লিনিক · কোলন-রেকটাম রিসার্চ', 509);
    const gnBoard = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.18, 0.05), gnDocMat);
    gnBoard.position.set(0.0, 1.52, frontZ + 0.16);
    gg.add(gnBoard);

    const rnd = seeded(8821);
    for (let f = 1; f < floors; f++) {
      const fy = gfH + (f - 1) * flH;
      box(gg, [gw + 0.18, 0.16, gd + 0.18], [0, fy + flH, 0], bank.darkConcrete);
      for (const bx of [-6.2, -2.1, 2.1, 6.2]) {
        box(gg, [3.05, 0.18, 1.18], [bx, fy + 0.10, frontZ + 0.56], bank.garibSandWall);
        box(gg, [3.05, 0.96, 0.18], [bx, fy + 0.62, frontZ + 1.06], bank.garibSandWall);
        box(gg, [0.16, 0.96, 1.12], [bx - 1.44, fy + 0.62, frontZ + 0.56], bank.garibSandWall);
        box(gg, [0.16, 0.96, 1.12], [bx + 1.44, fy + 0.62, frontZ + 0.56], bank.garibSandWall);
        const lit = rnd() > 0.68;
        const wm = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.54, 0.10), lit ? bank.mezWindowLit : bank.mezWindow);
        wm.position.set(bx, fy + 1.55, frontZ + 0.02);
        (lit ? gdg : gg).add(wm);
      }
      for (const bzOff of [-3.0, 2.8]) {
        box(gg, [1.15, 0.18, 3.1], [ghw + 0.54, fy + 0.10, bzOff], bank.garibSandWall);
        box(gg, [0.18, 0.96, 3.1], [ghw + 1.04, fy + 0.62, bzOff], bank.garibSandWall);
        const swm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.52, 2.05), bank.mezWindow);
        swm.position.set(ghw + 0.02, fy + 1.55, bzOff);
        gg.add(swm);
      }
    }
    cylinder(gg, 0.12, 0.24, 4.6, [6.2, totalH + 2.3, 3.2], bank.aluminum, 6);
    const dish = cylinder(gg, 0.62, 0.42, 0.22, [6.5, totalH + 3.1, 3.5], bank.modernWhite, 12);
    dish.rotation.z = Math.PI * 0.45;

    // Distinct Dual Fascia Signs: Garib Newaz Clinic (West) + M/S Shamim Drug Store (East + Roundabout Side!)
    addSignBox(gdg, bank, {
      title: 'গরীব নেওয়াজ ক্লিনিক ডায়াগনস্টিক লিঃ',
      subtitle: 'খুলনা কোলন-রেকটাম রিসার্চ সেন্টার · ২৪ ঘণ্টা জরুরি বিভাগ',
      bg: '#1e3a8a', fg: '#ffffff', accent: '#fde047', emblem: 'medcross', floodlights: 2, width: 640, height: 168, align: 'left',
    }, [-4.6, 3.46, frontZ + 0.26], 0, 8.8, 1.04);
    addSignBox(gdg, bank, {
      title: 'মেসার্স শামীম ড্রাগ স্টোর · SHAMIM DRUG STORE',
      subtitle: 'দেশী-বিদেশী ঔষধ, ইনসুলিন ও সার্জিক্যাল · সাতরাস্তা মোড়, খুলনা',
      bg: '#065f46', fg: '#fde047', accent: '#ffffff', emblem: 'medcross', floodlights: 2, width: 640, height: 168, align: 'left',
    }, [4.6, 3.46, frontZ + 0.26], 0, 8.8, 1.04);
    addSignBox(gdg, bank, {
      title: 'মেসার্স শামীম ড্রাগ স্টোর · ২৪/৭ ফার্মেসী', subtitle: 'গরীব নেওয়াজ ক্লিনিক কর্নার · সাতরাস্তা',
      bg: '#dc2626', fg: '#ffffff', accent: '#fef08a', frameless: true, width: 512, height: 152, align: 'center',
    }, [ghw + 0.22, 3.46, 2.0], Math.PI * 0.5, 6.2, 0.98);

    // --- EAST INTERIOR: মেসার্স শামীম ড্রাগ স্টোর (M/S SHAMIM DRUG STORE) ---
    const pharmBack = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 3.25), bank.shamimPharmShelves);
    pharmBack.position.set(4.65, 1.68, -ghd + 0.34);
    gInt.add(pharmBack);
    const pharmSide = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.20), bank.shamimPharmShelves);
    pharmSide.position.set(0.18, 1.65, -2.4);
    pharmSide.rotation.y = Math.PI * 0.5;
    gInt.add(pharmSide);

    // Glass-top Pharmacy Dispensing Counter + Shamim Drug Store Pharmacist NPC!
    const pCntX = 4.65;
    const pCntZ = -ghd + 2.35;
    box(gInt, [6.2, 0.96, 0.92], [pCntX, 0.48, pCntZ], bank.modernWhite);
    box(gInt, [6.26, 0.06, 0.98], [pCntX, 0.99, pCntZ], bank.acpEmerald);
    box(gInt, [2.4, 0.48, 0.52], [pCntX - 1.6, 1.26, pCntZ + 0.12], bank.glassClearTint, { castShadow: false });
    const shDrugQr = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.26, 0.025), bank.bkashNagadPlaque);
    shDrugQr.position.set(pCntX + 2.2, 1.15, pCntZ + 0.32);
    gInt.add(shDrugQr);
    addOBB(gx + pCntX, gz + pCntZ, 6.25, 0.96, 0, 1.4);

    const shPharmNpc = buildSatrastaShopkeeperNPC(bank, {
      x: gx + pCntX + 0.4, y: 0.18, z: gz + pCntZ - 0.85, rotY: 0,
      role: 'pharmacist', shirtColor: 0xf8fafc, apronColor: 0xe2e8f0, wearLungi: false,
    });
    liveG.add(shPharmNpc.group);
    animatedShopkeepers.push(shPharmNpc);

    for (const sx of [2.6, 4.65, 6.7]) {
      cylinder(gInt, 0.22, 0.18, 0.46, [sx, 0.23, pCntZ + 1.45], bank.acpEmerald, 10);
      const sw = toWorld(sx, pCntZ + 1.45);
      seats.push({ seatX: sw.x, seatZ: sw.z, seatY: 0.48, yaw: Math.PI, fy: 0.18, label: 'শামীম ড্রাগ স্টোর কাস্টমার টুল', shopServiceId: 'shamim_drug' });
    }
    registerServiceStation({
      id: 'shamim_drug',
      x: gx + pCntX,
      z: gz + pCntZ + 1.25,
      radius: 2.9,
      items: [
        {
          label: 'ফাস্ট-এইড কিট ও ঠান্ডা ওরস্যালাইন',
          price: 30,
          heal: 100,
          variant: 'medicine_ors',
          prompt: '💊 [E] মেসার্স শামীম ড্রাগ স্টোর থেকে ফাস্ট-এইড ও ওরস্যালাইন নিন (৳৩০ · +Full HP)',
          toast: '💊 মেসার্স শামীম ড্রাগ স্টোর: ফাস্ট-এইড ও টেস্টি ওরস্যালাইনে ১০০% হেলথ রিকভারি!',
        },
      ],
    });

    // --- WEST INTERIOR: গরীব নেওয়াজ ক্লিনিক ডায়াগনস্টিক লিঃ রিসেপশন ---
    const clinBack = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 3.25), bank.intDiagnostic);
    clinBack.position.set(-4.65, 1.68, -ghd + 0.34);
    gInt.add(clinBack);
    const cCntX = -4.65;
    const cCntZ = -ghd + 2.35;
    box(gInt, [5.4, 1.04, 0.92], [cCntX, 0.52, cCntZ], bank.marbleWhite);
    box(gInt, [5.48, 0.07, 0.98], [cCntX, 1.06, cCntZ], bank.hospitalBlue);
    box(gInt, [0.52, 0.36, 0.06], [cCntX, 1.28, cCntZ + 0.12], bank.steelDark);
    addOBB(gx + cCntX, gz + cCntZ, 5.45, 0.96, 0, 1.4);

    const clinNpc = buildSatrastaShopkeeperNPC(bank, {
      x: gx + cCntX, y: 0.18, z: gz + cCntZ - 0.85, rotY: 0,
      role: 'pharmacist', shirtColor: 0x0284c7, apronColor: 0xffffff, wearLungi: false,
    });
    liveG.add(clinNpc.group);
    animatedShopkeepers.push(clinNpc);

    for (const wzRow of [0.6, 2.8]) {
      box(gInt, [3.6, 0.08, 0.48], [-4.65, 0.42, wzRow], bank.hospitalBlue);
      box(gInt, [3.6, 0.48, 0.10], [-4.65, 0.68, wzRow + 0.20], bank.hospitalBlue);
      for (const wxOff of [-5.8, -4.65, -3.5]) {
        seats.push({ seatX: gx + wxOff, seatZ: gz + wzRow - 0.1, seatY: 0.48, yaw: Math.PI, fy: 0.18, label: 'গরীব নেওয়াজ ক্লিনিক ওয়েটিং চেয়ার' });
      }
    }
    registerServiceStation({
      id: 'garib_newaz',
      x: gx + cCntX,
      z: gz + cCntZ + 1.25,
      radius: 2.8,
      items: [
        {
          label: 'জরুরি হেলথ চেকআপ',
          price: 0,
          heal: 100,
          variant: null,
          prompt: '🩺 [E] গরীব নেওয়াজ ক্লিনিকে ফ্রি ব্লাড প্রেসার ও হেলথ চেকআপ করুন (+Full HP)',
          toast: '🩺 গরীব নেওয়াজ ক্লিনিক: আপনার ব্লাড প্রেসার ও পালস একদম স্বাভাবিক (100/100 HP)!',
        },
      ],
    });

    addSpinningFan(-4.65, gfH - 0.18, 0.8, gdg);
    addSpinningFan(4.65, gfH - 0.18, 0.8, gdg);
    mergeStaticMeshes(gInt);
    root.add(gInt);
    interiorGroups.push({ group: gInt, cx: gx, cz: gz, maxDistSq: 78 * 78 });
    shopZones.push({ cx: gx - 4.65, cz: gz, hx: 4.65, hz: ghd, cos: 1, sin: 0, minY: -1, maxY: gfH + 0.4, label: 'SATRASTA MORE · GARIB NEWAZ CLINIC LOBBY' });
    shopZones.push({ cx: gx + 4.65, cz: gz, hx: 4.65, hz: ghd, cos: 1, sin: 0, minY: -1, maxY: gfH + 0.4, label: 'SATRASTA MORE · M/S SHAMIM DRUG STORE' });
  }

  // 5C) WALKABLE 5-STORY SHIMLA PLAZA · KACCHI BHAI (CX - 53.5, -310.2)
  {
    const KCX = CX - 53.5;
    const KCZ = -310.2;
    const KW = 17.6;
    const KD = 13.0;
    const hw = KW * 0.5;
    const hd = KD * 0.5;
    const FL_H = 3.50;
    const Y0 = 0.18;
    const floorYs = [Y0, Y0 + FL_H, Y0 + FL_H * 2, Y0 + FL_H * 3, Y0 + FL_H * 4];
    const toWorld = (lx, lz) => ({ x: KCX + lx, z: KCZ + lz });

    const plazaStatic = new THREE.Group();
    plazaStatic.position.set(KCX, 0, KCZ);
    staticG.add(plazaStatic);
    const plazaDyn = new THREE.Group();
    plazaDyn.position.set(KCX, 0, KCZ);
    dynamicG.add(plazaDyn);

    box(plazaStatic, [KW + 1.4, 0.162, 3.4], [0, 0.081, hd + 1.5], bank.footpath, { castShadow: false, uvScale: 1.55 });
    addWalkableSlab(KCX, KCZ + hd + 1.5, KW + 1.4, 3.6, 0, 0.162);

    const STAIR_X0 = 5.45;
    for (let fl = 0; fl < 4; fl++) {
      const fy = floorYs[fl];
      const fTop = fy + FL_H;
      const isKacchiFloor = (fl === 2 || fl === 3);

      const mainW = STAIR_X0 - (-hw);
      const mainCx = (-hw + STAIR_X0) * 0.5;
      box(plazaStatic, [mainW, 0.24, KD], [mainCx, fy - 0.12, 0], isKacchiFloor ? luxuryMarbleMat : tileFloorMat);
      addWalkableSlab(KCX + mainCx, KCZ, mainW, KD, 0, fy);

      const stW = hw - STAIR_X0;
      const stCx = (STAIR_X0 + hw) * 0.5;
      box(plazaStatic, [stW, 0.24, 4.4], [stCx, fy - 0.12, hd - 2.2], tileFloorMat);
      addWalkableSlab(KCX + stCx, KCZ + hd - 2.2, stW, 4.4, 0, fy);
      box(plazaStatic, [stW, 0.24, 2.8], [stCx, fy - 0.12, -hd + 1.4], tileFloorMat);
      addWalkableSlab(KCX + stCx, KCZ - hd + 1.4, stW, 2.8, 0, fy);
      if (fl === 0) {
        box(plazaStatic, [stW, 0.24, KD], [stCx, fy - 0.12, 0], tileFloorMat);
        addWalkableSlab(KCX + stCx, KCZ, stW, KD, 0, fy);
      }

      const wallM = isKacchiFloor ? bank.crispWhite : bank.modernSlate;
      box(plazaStatic, [0.30, FL_H, KD], [-hw + 0.15, fy + FL_H * 0.5, 0], wallM);
      addOBB(KCX - hw + 0.15, KCZ, 0.30, KD, 0, fTop, fy - 0.2);
      box(plazaStatic, [0.30, FL_H, KD], [hw - 0.15, fy + FL_H * 0.5, 0], wallM);
      addOBB(KCX + hw - 0.15, KCZ, 0.30, KD, 0, fTop, fy - 0.2);
      box(plazaStatic, [KW, FL_H, 0.30], [0, fy + FL_H * 0.5, -hd + 0.15], wallM);
      addOBB(KCX, KCZ - hd + 0.15, KW, 0.30, 0, fTop, fy - 0.2);

      if (fl === 0) {
        // Upgraded Ground-Floor 3D Retail Bays on Left (-8.8 .. +4.8) + Open Stair Portal on Right (+5.45 .. +8.8)!
        box(plazaStatic, [13.4, FL_H, 0.28], [-2.1, fy + FL_H * 0.5, hd - 1.52], bank.modernSlate);
        addOBB(KCX - 2.1, KCZ + hd - 0.78, 13.4, 1.56, 0, fTop, fy - 0.2);

        for (const [bCx, bW, bKind, bRed, pMat] of [
          [-6.55, 4.3, 'kabab', false, bank.acpOrange],
          [-2.15, 4.3, 'pharm', false, bank.acpEmerald],
          [2.25, 4.3, 'atm', true, bank.acpBlue],
        ]) {
          box(plazaStatic, [0.30, FL_H, 0.40], [bCx - bW * 0.5, fy + FL_H * 0.5, hd - 0.12], pMat);
          addReal3DStorefrontBay(plazaStatic, plazaDyn, bank, {
            cx: bCx, frontZ: hd - 0.10, w: bW - 0.36, h: 2.58, baseY: 0.18,
            kind: 'glass', interiorKind: bKind, redBandGlass: bRed, steps: 1,
          });
        }
        box(plazaStatic, [13.5, 0.88, 0.32], [-2.05, fy + FL_H - 0.44, hd - 0.10], bank.acpBlack);

        box(plazaStatic, [3.4, 0.78, 0.32], [7.1, fy + FL_H - 0.39, hd - 0.12], bank.acpMaroon);
        addSignBox(plazaDyn, bank, {
          title: '↑ কাচ্চি ভাই · ৩য় ও ৪র্থ তলা',
          subtitle: 'সিঁড়ি দিয়ে উপরে উঠুন · SHIMLA PLAZA',
          bg: '#691b26', fg: '#fde047', accent: '#ffffff', width: 512, height: 168, align: 'center',
        }, [6.9, fy + 3.06, hd + 0.26], 0, 3.8, 0.92);
      } else {
        box(plazaStatic, [KW, 0.72, 0.24], [0, fy + 0.36, hd - 0.12], isKacchiFloor ? bank.acpMaroon : bank.modernSlate);
        box(plazaStatic, [KW - 0.4, FL_H - 0.92, 0.10], [0, fy + 0.72 + (FL_H - 0.92) * 0.5, hd - 0.12], isKacchiFloor ? bank.glassClearTint : bank.glassDarkSmoke, { castShadow: false });
        for (let mx = -hw + 2.2; mx <= hw - 2.0; mx += 2.6) {
          box(plazaStatic, [0.10, FL_H, 0.15], [mx, fy + FL_H * 0.5, hd - 0.10], isKacchiFloor ? bank.brass : bank.aluminum);
        }
        addOBB(KCX, KCZ + hd - 0.12, KW, 0.28, 0, fTop, fy - 0.2);
      }

      if (fl < 3) {
        const zStart = 2.0;
        const zEnd = -3.7;
        const steps = 14;
        const stepDepth = Math.abs(zStart - zEnd) / steps;
        const stepRise = FL_H / steps;
        for (let s = 0; s < steps; s++) {
          const sy = fy + (s + 0.5) * stepRise;
          const sz = zStart - (s + 0.5) * stepDepth;
          box(plazaStatic, [2.75, stepRise + 0.06, stepDepth + 0.04], [STAIR_X0 + 1.48, sy, sz], luxuryMarbleMat);
        }
        rodBetween(plazaStatic, [STAIR_X0 + 0.10, fy + 0.95, zStart], [STAIR_X0 + 0.10, fTop + 0.95, zEnd], 0.04, bank.brass, 6);
        stairRamps.push({
          xMin: KCX + STAIR_X0 - 0.1,
          xMax: KCX + hw - 0.15,
          zStart: KCZ + zStart,
          zEnd: KCZ + zEnd,
          yStart: fy,
          yEnd: fTop,
        });
      }

      if (isKacchiFloor) {
        box(plazaStatic, [0.22, FL_H, 8.4], [STAIR_X0, fy + FL_H * 0.5, -2.0], bank.maroonWall);
        addOBB(KCX + STAIR_X0, KCZ - 2.0, 0.22, 8.4, 0, fTop, fy - 0.2);
      }

      shopZones.push({
        cx: KCX, cz: KCZ, hx: hw, hz: hd, cos: 1, sin: 0,
        minY: fy - 0.3, maxY: fTop - 0.1,
        label: fl === 3 ? 'KACCHI BHAI · ৪র্থ তলা VIP ডাইনিং (SHIMLA PLAZA)'
          : fl === 2 ? 'KACCHI BHAI · ৩য় তলা মেইন ডাইনিং (SHIMLA PLAZA)'
            : fl === 1 ? 'SHIMLA PLAZA · ২য় তলা সিঁড়ি (↑ কাচ্চি ভাই)'
              : 'SHIMLA PLAZA · গ্রাউন্ড লবি (↑ ৩য়-৪র্থ তলায় কাচ্চি ভাই)',
      });
    }

    const roofY = floorYs[4];
    box(plazaStatic, [KW + 0.5, 0.32, KD + 0.5], [0, roofY, 0], bank.crispWhite);
    box(plazaStatic, [KW + 0.5, 1.05, 0.28], [0, roofY + 0.60, hd + 0.14], bank.acpMaroon);
    addSignBox(plazaDyn, bank, {
      title: 'কাচ্চি ভাই · KACCHI BHAI (৩য় ও ৪র্থ তলা)',
      subtitle: 'শিমলা প্লাজা · বাসমতি মাটন কাচ্চি · বোরহানি · ফিরনি · ১২ কেডিএ এভিনিউ',
      bg: '#691b26', fg: '#ffffff', accent: '#fde047', border: '#f59e0b', emblem: 'kacchi', floodlights: 4, width: 1024, height: 210, align: 'left',
    }, [0, floorYs[3] + 0.14, hd + 0.28], 0, 15.6, 1.52);
    addSignBox(plazaDyn, bank, {
      title: 'SHIMLA PLAZA · শিমলা প্লাজা (১২ কেডিএ এভিনিউ)',
      subtitle: 'শাওয়ার্মা হাউস এক্সপ্রেস  ·  আদ-দ্বীন ফার্মেসী  ·  ব্যাংক ২৪/৭ ATM',
      bg: '#0f172a', fg: '#ffffff', accent: '#38bdf8', width: 896, height: 176, align: 'center',
    }, [-2.05, floorYs[1] - 0.24, hd + 0.26], 0, 13.0, 0.98);
    addSidewalkStandee(plazaStatic, plazaDyn, bank, {
      x: 5.2, z: hd + 1.18, yaw: -0.15, title: 'কাচ্চি ভাই ↑', sub: '৩য় ও ৪র্থ তলায় স্বাগতম',
    });

    const kbIntG = new THREE.Group();
    kbIntG.position.set(KCX, 0, KCZ);
    for (const fl of [2, 3]) {
      const fy = floorYs[fl];
      const fGroup = new THREE.Group();
      fGroup.position.set(0, fy, 0);
      kbIntG.add(fGroup);
      box(fGroup, [7.6, 1.04, 0.98], [-2.2, 0.52, -hd + 1.65], bank.maroonWall);
      box(fGroup, [7.7, 0.08, 1.06], [-2.2, 1.06, -hd + 1.65], bank.brass);
      for (const dx of [-4.6, -3.0, -1.4, 0.2]) {
        cylinder(fGroup, 0.44, 0.36, 0.54, [dx, 1.35, -hd + 1.65], bank.redCloth, 12);
        cylinder(fGroup, 0.46, 0.46, 0.08, [dx, 1.64, -hd + 1.65], bank.copper, 12);
      }
      box(fGroup, [2.0, 1.06, 0.80], [3.2, 0.53, -hd + 1.65], bank.darkWood);
      const kbMenu = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.68), new THREE.MeshStandardMaterial({
        map: makeMenuBoardTexture(fl === 2 ? 'কাচ্চি ভাই · ৩য় তলা স্পেশাল মেনু' : 'কাচ্চি ভাই · ৪র্থ তলা VIP লাউঞ্জ', [
          'বাসমতি মাটন কাচ্চি (১:১) .......... ৪৬০ টাকা',
          'কাচ্চি + চিকেন রোস্ট + বোরহানি ... ৫৯০ টাকা',
          'জালি কাবাব / বিফ চুইঝাল ........... ২৪০ টাকা',
          'বাদাম শরবত / শাহী ফিরনি ........... ৯০ টাকা',
        ], '#450a0a', '#fde047'),
      }));
      kbMenu.position.set(-1.6, 2.38, -hd + 0.34);
      fGroup.add(kbMenu);
      for (const tx of [-5.8, -0.6]) {
        for (const tz of [-1.4, 1.4, 4.1]) {
          addDetailedDiningBooth(fGroup, tx, tz, bank.maroonWall, toWorld, Math.PI, `কাচ্চি ভাই (${fl + 1}য়/৪র্থ তলা) টেবিল`, fy, `kacchi_bhai_${fl}`, 'meal');
        }
      }
      registerServiceStation({
        id: `kacchi_bhai_${fl}`,
        x: KCX - 2.0,
        z: KCZ - hd + 3.0,
        y: fy,
        radius: 2.9,
        items: [
          { label: 'কাচ্চি ভাইয়ের বাসমতি মাটন কাচ্চি', price: 460, heal: 85, variant: 'khichuri_tehari', prompt: '🍛 [E] কাচ্চি ভাইয়ের স্পেশাল বাসমতি মাটন কাচ্চি খান (৳৪৬০)', toast: '🍛 কাচ্চি ভাই (শিমলা প্লাজা): গরম বাসমতি মাটন কাচ্চি, বোরহানি ও শাহী ফিরনি!' },
        ],
      });
      addChandelier(fGroup, -5.6, FL_H - 0.15, 1.2);
      addChandelier(fGroup, -0.6, FL_H - 0.15, 1.2);
      addIndoorSplitAC(fGroup, -hw + 0.30, FL_H - 0.65, 0.5, Math.PI * 0.5);
      addIndoorSplitAC(fGroup, -hw + 0.30, FL_H - 0.65, 3.8, Math.PI * 0.5);
      addSpinningFan(-5.6, fy + FL_H - 0.16, 3.8, plazaDyn);
      addSpinningFan(-0.6, fy + FL_H - 0.16, 3.8, plazaDyn);
    }
    mergeStaticMeshes(kbIntG);
    root.add(kbIntG);
    interiorGroups.push({ group: kbIntG, cx: KCX, cz: KCZ, maxDistSq: 72 * 72 });
  }

  // 5D-WALKIN) ALL NEIGHBORING SHOPS RIGHT BESIDE BILLAL BHAI & SHAMIM BHAI — 100% WALK-IN ARCADES!
  // 1) Directly West Next Door to Billal Bhai (-1084.2, -274.2): দুলাভাই হোটেল + সোনালী ATM + মনিহার দই ও মিষ্টি!
  createWalkInMultiShopArcade({
    cx: -1084.2, cz: -274.2, rotY: Math.PI, w: 23.6, d: 11.6, floors: 4,
    wallMat: bank.creamWall, trimMat: bank.darkConcrete, accentMat: bank.acpRed, seed: 533,
    shops: [
      {
        title: 'দুলাভাই হোটেল এন্ড রেস্টুরেন্ট',
        sub: 'গরম ভুনা খিচুড়ি · হাঁসের মাংস · দেশী ভর্তা',
        zoneName: 'DULABHAI HOTEL & RESTAURANT',
        bg: '#78350f', accent: '#fde047', pierMat: bank.acpOrange, counterMat: bank.emeraldWall,
        kind: 'khichuri', npcRole: 'khichuri_cook', npcShirt: 0xb45309, npcApron: 0xfef3c7, npcLungi: true,
        serviceId: 'dulabhai_hotel',
        serviceItems: [
          { label: 'হাঁসের মাংস ও গরম ভুনা খিচুড়ি', price: 150, heal: 70, variant: 'khichuri_tehari', prompt: '🍛 [E] দুলাভাই হোটেলের হাঁসের মাংস ও ভুনা খিচুড়ি খান (৳১৫০)', toast: '🍛 দুলাভাই হোটেলের ঝাল দেশী হাঁসের মাংস ভুনা ও গরম মুগ ডালের খিচুড়ি!' },
        ],
      },
      {
        title: 'সোনালী ব্যাংক পিএলসি ২৪/৭ ATM',
        sub: 'SONALI BANK SMART CASH BOOTH',
        zoneName: 'SONALI BANK 24/7 ATM',
        bg: '#1e3a8a', accent: '#fef08a', pierMat: bank.acpBlue,
        kind: 'atm',
        serviceId: 'sonali_atm',
        serviceItems: [
          { prompt: '🏧 [E] সোনালী ব্যাংক ২৪/৭ ATM থেকে ৳৫০০ টাকা তুলুন', atmCash: 500, toast: '🏧 সোনালী ব্যাংক পিএলসি: আপনার ওয়ালেটে +৳৫০০ যোগ হয়েছে!' },
        ],
      },
      {
        title: 'মনিহার দই-মিষ্টি ও বেকারী কর্নার',
        sub: 'বগুড়ার ক্ষীরসা দই · রসমালাই · মালাই চা',
        zoneName: 'MONIHAR SWEETS & DOI CORNER',
        bg: '#991b1b', accent: '#fde047', emblem: 'sweets', pierMat: bank.acpRed, counterMat: bank.maroonWall,
        kind: 'sweets', npcRole: 'sweet_seller', npcShirt: 0x991b1b, npcApron: 0xffffff, npcLungi: true,
        serviceId: 'monihar_sweets',
        serviceItems: [
          { label: 'ক্ষীরসা দই ও গরম রসমালাই', price: 60, heal: 45, variant: 'malai_tea', prompt: '🍮 [E] মনিহার স্পেশাল ক্ষীরসা দই ও রসমালাই খান (৳৬০)', toast: '🍮 মনিহার সুইটসের মাটির হাঁড়ির ঠান্ডা ক্ষীরসা দই ও রসমালাই!' },
        ],
      },
    ],
  });

  // 2) Directly Behind/Beside Billal Bhai on SW Iqbalnagar Corner (-1043.0, -252.5): ফ্রেশ মাল্টা ও ফলের জুস + সুপার শপ!
  createWalkInMultiShopArcade({
    cx: CX - 13.0, cz: -252.5, rotY: Math.PI * 0.5, w: 17.2, d: 10.8, floors: 4,
    wallMat: bank.garibSandWall, trimMat: bank.darkConcrete, accentMat: bank.acpBlue, seed: 619,
    shops: [
      {
        title: 'ইকবালনগর ফ্রেশ মাল্টা ও ফলের জুস বার',
        sub: 'তাজা মাল্টা · ডালিম · পেঁপে শরবত',
        zoneName: 'IQBALNAGAR FRESH FRUIT & MALTA JUICE',
        bg: '#ea580c', accent: '#fef08a', pierMat: bank.acpOrange, counterMat: bank.emeraldWall,
        kind: 'juice', npcRole: 'sweet_seller', npcShirt: 0xea580c, npcApron: 0xfef08a, npcLungi: true,
        serviceId: 'iqbalnagar_juice',
        serviceItems: [
          { label: 'তাজা ঠান্ডা মাল্টা ও লেবুর শরবত', price: 40, heal: 45, variant: 'malta_tea', prompt: '🍊 [E] ইকবালনগর জুস বারের তাজা ঠান্ডা মাল্টা শরবত পান করুন (৳৪০)', toast: '🍊 বরফ দেওয়া তাজা মাল্টা ও কাগজি লেবুর শরবত — দারুণ প্রশান্তি!' },
        ],
      },
      {
        title: 'ইকবালনগর ডিপার্টমেন্টাল ও ভ্যারাইটি শপ',
        sub: 'গ্রোসারি · বেকারী · কোল্ড ড্রিংকস',
        zoneName: 'IQBALNAGAR SUPER SHOP',
        bg: '#1e3a8a', accent: '#bae6fd', pierMat: bank.acpBlue, counterMat: bank.modernSlate,
        kind: 'dept_store', npcRole: 'pharmacist', npcShirt: 0x1d4ed8, npcApron: null, npcLungi: false,
        serviceId: 'iqbalnagar_dept',
        serviceItems: [
          { label: 'কোল্ড ড্রিংকস ও বিস্কুট প্যাক', price: 35, heal: 35, variant: 'butter_bun', prompt: '🛒 [E] ইকবালনগর সুপার শপ থেকে স্ন্যাকস ও ড্রিংকস নিন (৳৩৫)', toast: '🛒 ইকবালনগর সুপার শপ থেকে স্ন্যাকস ও ঠান্ডা পানীয় নেওয়া হয়েছে!' },
        ],
      },
    ],
  });

  // 3) Directly South Beside Shamim Hotel on Islampur Road (-1017.5, -252.0): আল-বারাকা রাইস হোটেল + ইসলামপুর স্যানিটারি!
  createWalkInMultiShopArcade({
    cx: CX + 12.5, cz: -252.0, rotY: -Math.PI * 0.5, w: 17.2, d: 10.8, floors: 4,
    wallMat: bank.creamWall, trimMat: bank.redBrickPillar, accentMat: bank.acpEmerald, seed: 607,
    shops: [
      {
        title: 'আল-বারাকা পরোটা ও ভাতের হোটেল',
        sub: 'গরম পরোটা · ডাল ভাজি · গরুর ভুনা',
        zoneName: 'AL-BARAKA RICE & PARATHA HOTEL',
        bg: '#7c2d12', accent: '#fef08a', pierMat: bank.acpOrange, counterMat: bank.emeraldWall,
        kind: 'khichuri', npcRole: 'khichuri_cook', npcShirt: 0x7c2d12, npcApron: 0xffffff, npcLungi: true,
        serviceId: 'albaraka_hotel',
        serviceItems: [
          { label: 'গরম পরোটা, ডাল ও ডিম ভাজি', price: 50, heal: 50, variant: 'grill_paratha', prompt: '🫓 [E] আল-বারাকা হোটেলের গরম পরোটা ও ডাল-ভাজি খান (৳৫০)', toast: '🫓 আল-বারাকা হোটেলের গরম তাজা পরোটা, মুগ ডাল ও ডিম ভাজি!' },
        ],
      },
      {
        title: 'ইসলামপুর ট্রেডিং ও স্যানিটারি শোরুম',
        sub: 'টাইলস · পাইপ ও বাথরুম ফিটিংস',
        zoneName: 'ISLAMPUR SANITARY SHOWROOM',
        bg: '#14532d', accent: '#fde047', pierMat: bank.acpEmerald, counterMat: bank.modernWhite,
        kind: 'dept_store', npcRole: 'pharmacist', npcShirt: 0x065f46, npcApron: null, npcLungi: false,
        serviceId: 'islampur_sanitary',
        serviceItems: [
          { label: 'টাইলস ও ফিটিংস ক্যাটালগ', price: 0, heal: 0, variant: null, prompt: '🏠 [E] ইসলামপুর স্যানিটারি ও টাইলস ক্যাটালগ দেখুন', toast: '🏠 ইসলামপুর ট্রেডিং: উন্নতমানের সিরামিক টাইলস ও বাথরুম ফিটিংস শোরুম!' },
        ],
      },
    ],
  });

  // 5E) REMAINING MULTI-BAY WEST KDA & RADIAL THROAT COMMERCIAL BUILDINGS
  const radialAndWestBuildings = [
    {
      cx: CX - 76.5, cz: -309.8, rotY: 0, w: 19.2, d: 11.6, floors: 4,
      wallMat: bank.crispWhite, trimMat: bank.redBrickPillar, accentMat: bank.acpEmerald, seed: 521,
      upperSign: { title: 'পূবালী ব্যাংক পিএলসি  ·  PUBALI BANK PLC', sub: 'কেডিএ এভিনিউ শাখা · সাতরাস্তা, খুলনা', bg: '#14532d', accent: '#fde047', emblem: 'pubalibank' },
      bays: [
        { title: 'পূবালী ব্যাংক ২৪/৭ ATM', sub: 'PUBALI FAST CASH', bg: '#14532d', accent: '#fde047', emblem: 'pubalibank', kind: 'glass', interiorKind: 'atm', redBandGlass: true, steps: 2, pierMat: bank.acpEmerald },
        { title: 'আদ-দ্বীন ফার্মাসিউটিক্যালস শপ', sub: 'মাতৃ ও শিশু স্বাস্থ্য সামগ্রী', bg: '#065f46', accent: '#bbf7d0', emblem: 'medcross', kind: 'glass', interiorKind: 'pharm', steps: 1 },
        { title: 'খুলনা কম্পিউটার ও আইটি', sub: 'ল্যাপটপ সার্ভিসিং ও এক্সেসরিজ', bg: '#1e293b', accent: '#38bdf8', kind: 'glass', interiorKind: 'elec', steps: 1 },
        { title: 'আল-আমিন বুক ডিপো', sub: 'স্টেশনারি ও ফটোকপি', bg: '#334155', accent: '#fde047', kind: 'shutter', shutterMat: bank.shutterTeal },
      ],
    },
    {
      cx: CX - 77.5, cz: -274.2, rotY: Math.PI, w: 21.6, d: 11.4, floors: 5,
      wallMat: bank.garibSandWall, trimMat: bank.darkConcrete, accentMat: bank.acpBlue, seed: 547,
      rooftopBillboard: { w: 16.0, h: 6.8, legH: 1.35, variant: 1 },
      bays: [
        { title: 'ময়লাপোতা লিংক সুপার শপ', sub: 'নিত্যপ্রয়োজনীয় পণ্যের সমাহার', bg: '#1e3a8a', accent: '#fde047', kind: 'glass', interiorKind: 'dept_store', steps: 1, pierMat: bank.acpBlue },
        { title: 'সিঙ্গার প্লাস শোরুম · SINGER', sub: 'হোম অ্যাপ্লায়েন্স ও সেলাই মেশিন', bg: '#dc2626', accent: '#ffffff', kind: 'glass', interiorKind: 'elec', steps: 1, pierMat: bank.acpRed },
        { title: 'সাতক্ষীরা মিষ্টান্ন ভাণ্ডার', sub: 'খাঁটি ছানার মিষ্টি ও দই', bg: '#7c2d12', accent: '#fef08a', emblem: 'sweets', kind: 'glass', interiorKind: 'sweets', steps: 1 },
        { title: 'আল-শেফা মেডিসিন কর্নার', sub: 'কেডিএ এভিনিউ পশ্চিম', bg: '#064e3b', accent: '#6ee7b7', kind: 'shutter', shutterMat: bank.shutter },
      ],
    },
    // NNE Tarer Pukur Radial East Side
    {
      cx: CX + 31.5, cz: -339.5, rotY: 0.56, w: 18.0, d: 11.2, floors: 4,
      wallMat: bank.creamWall, trimMat: bank.darkConcrete, accentMat: bank.acpBlue, seed: 561,
      bays: [
        { title: 'তারের পুকুর জেনারেল স্টোর', sub: 'মুদি ও ডিপার্টমেন্টাল শপ', bg: '#1e3a8a', accent: '#fde047', kind: 'glass', interiorKind: 'dept_store', steps: 1 },
        { title: 'শান্তিধাম লিংক ফার্মেসী', sub: '২৪ ঘণ্টা জরুরি ঔষধ', bg: '#15803d', accent: '#fef08a', emblem: 'medcross', kind: 'glass', interiorKind: 'pharm', steps: 1 },
        { title: 'খুলনা লন্ড্রি ও ড্রাই ক্লিনার্স', sub: 'তারের পুকুর রোড', bg: '#334155', accent: '#bae6fd', kind: 'shutter', shutterMat: bank.shutterTeal },
        { title: 'বিসমিল্লাহ হার্ডওয়্যার', sub: 'রং ও স্যানিটারি সামগ্রী', bg: '#7f1d1d', accent: '#fde047', kind: 'shutter', shutterMat: bank.shutterRed },
      ],
    },
    // NNE / NW Tarer Pukur North Wedge
    {
      cx: CX + 7.5, cz: -346.0, rotY: -1.02, w: 17.5, d: 11.0, floors: 5,
      wallMat: bank.whitewash, trimMat: bank.darkConcrete, accentMat: bank.bengalRoseWall, seed: 577,
      bays: [
        { title: 'সাতরাস্তা উত্তর সুইটমিট', sub: 'দই · রসগোল্লা · সন্দেশ', bg: '#991b1b', accent: '#fde047', emblem: 'sweets', kind: 'glass', interiorKind: 'sweets', steps: 1 },
        { title: 'ওয়ার্ড ২৪ নাগরিক সেবা কেন্দ্র', sub: 'অনলাইন জন্ম নিবন্ধন ও কম্পিউটার', bg: '#0f172a', accent: '#38bdf8', kind: 'glass', interiorKind: 'elec', steps: 1 },
        { title: 'নিউ মদিনা টেইলার্স ও ফেব্রিক্স', sub: 'তারের পুকুর লেন, খুলনা', bg: '#4c1d95', accent: '#f472b6', kind: 'shutter', shutterMat: bank.shutterNavy },
      ],
    },
    // NW Majid Sarani Radial Commercial Plaza (toward Shib Bari!)
    {
      cx: CX - 22.0, cz: -344.5, rotY: 0.68, w: 18.6, d: 11.4, floors: 5,
      wallMat: bank.crispWhite, trimMat: bank.acpMaroon, accentMat: bank.acpRed, seed: 593,
      rooftopBillboard: { w: 15.2, h: 6.6, legH: 1.30, variant: 4 },
      bays: [
        { title: 'মজিদ সরণি ব্যাংকিং বুথ', sub: '24/7 SMART ATM · শিববাড়ী লিংক', bg: '#0f172a', accent: '#38bdf8', kind: 'glass', interiorKind: 'atm', redBandGlass: true, steps: 2, pierMat: bank.acpBlack },
        { title: 'শিববাড়ী এক্সপ্রেস ফাস্ট ফুড', sub: 'গ্রিল চিকেন · শর্মা · কফি', bg: '#b91c1c', accent: '#fde047', kind: 'glass', interiorKind: 'kabab', steps: 1, pierMat: bank.acpRed },
        { title: 'মজিদ সরণি স্মার্টফোন গ্যালারি', sub: 'শাওমি · ভিভো · স্যামসাং', bg: '#ea580c', accent: '#ffffff', kind: 'glass', interiorKind: 'elec', steps: 1, pierMat: bank.acpOrange },
        { title: 'কর্পোরেট বীমা ও ট্রাভেলস', sub: 'মজিদ সরণি, খুলনা', bg: '#1e3a8a', accent: '#fde047', kind: 'shutter', shutterMat: bank.shutterDark },
      ],
    },
    // SE Dolkhola Link Radial Throat Plaza (completes all 7 radial throats cleanly!)
    {
      cx: CX + 38.0, cz: -246.5, rotY: -2.28, w: 16.4, d: 10.6, floors: 4,
      wallMat: bank.whitewash, trimMat: bank.darkConcrete, accentMat: bank.acpRed, seed: 631,
      bays: [
        { title: 'দোলখোলা লিংক বেকারী ও চা ঘর', sub: 'গরম পেটিস · মাল্টা চা · দই', bg: '#991b1b', accent: '#fde047', kind: 'glass', interiorKind: 'malta_tea', steps: 1 },
        { title: 'সাতরাস্তা-দোলখোলা ডায়াগনস্টিক', sub: 'ডিজিটাল ল্যাব ও ইসিজি', bg: '#0369a1', accent: '#ffffff', emblem: 'medcross', kind: 'glass', interiorKind: 'diagnostic', steps: 1 },
        { title: 'খুলনা অটো পার্টস ও লুব্রিকেন্ট', sub: 'দোলখোলা সংযোগ সড়ক', bg: '#1e293b', accent: '#facc15', kind: 'shutter', shutterMat: bank.shutter },
      ],
    },
    // --- CONTINUOUS KDA AVENUE INFILL ARCADE BLOCKS (ZERO BARE GREY LOT VOIDS!) ---
    {
      cx: -873.9, cz: -310.7, rotY: -0.04, w: 8.2, d: 11.4, floors: 3,
      wallMat: bank.concrete, trimMat: bank.darkConcrete, accentMat: bank.acpOrange, seed: 641,
      bays: [
        { title: 'রিয়েলমি ও ভিভো জোন', sub: 'কেডিএ মোবাইল মার্ট', bg: '#0284c7', accent: '#fde047', kind: 'glass', interiorKind: 'elec', steps: 1, pierMat: bank.acpBlue },
        { title: 'খুলনা বুক এন্ড স্টেশনারি', sub: 'কোচিং গাইড ও ফটোকপি', bg: '#1e293b', accent: '#facc15', kind: 'shutter', shutterMat: bank.shutterNavy },
      ],
    },
    {
      cx: -905.0, cz: -310.9, rotY: -0.02, w: 9.6, d: 11.4, floors: 3,
      wallMat: bank.whitewash, trimMat: bank.redBrickPillar, accentMat: bank.acpRed, seed: 653,
      bays: [
        { title: 'দেশী দই ও মিষ্টি ঘর', sub: 'সাতক্ষীরার খাঁটি গাওয়া ঘি', bg: '#7c2d12', accent: '#fef08a', emblem: 'sweets', kind: 'glass', interiorKind: 'sweets', steps: 1 },
        { title: 'আল-মদিনা কসমেটিকস', sub: 'কেডিএ এভিনিউ খুলনা', bg: '#831843', accent: '#fde047', kind: 'glass', interiorKind: 'dept_store', steps: 1 },
      ],
    },
    {
      cx: -934.6, cz: -310.8, rotY: -0.02, w: 10.8, d: 11.4, floors: 4,
      wallMat: bank.creamWall, trimMat: bank.darkConcrete, accentMat: bank.acpEmerald, seed: 661,
      bays: [
        { title: 'ইসলামী ব্যাংক এজেন্ট বুথ', sub: 'ISLAMI BANK 24/7 ATM', bg: '#065f46', accent: '#fde047', kind: 'glass', interiorKind: 'atm', redBandGlass: true, steps: 2, pierMat: bank.acpEmerald },
        { title: 'খুলনা হোমিও ও হারবাল সদন', sub: 'কেডিএ এভিনিউ, সাতরাস্তা', bg: '#1e293b', accent: '#bbf7d0', kind: 'shutter', shutterMat: bank.shutterTeal },
        { title: 'মডার্ন টেইলার্স এন্ড ফেব্রিক্স', sub: 'স্যুট ও পাঞ্জাবি কর্নার', bg: '#7f1d1d', accent: '#fde047', kind: 'shutter', shutterMat: bank.shutterRed },
      ],
    },
    {
      cx: -965.4, cz: -310.9, rotY: -0.01, w: 16.6, d: 11.6, floors: 5,
      wallMat: bank.concrete, trimMat: bank.travertine, accentMat: bank.acpBlue, seed: 673,
      bays: [
        { title: 'পপুলার ডায়াগনস্টিক কালেকশন', sub: 'ডিজিটাল ব্লাড ও ল্যাব পয়েন্ট', bg: '#15803d', accent: '#fef08a', emblem: 'medcross', kind: 'glass', interiorKind: 'diagnostic', steps: 1 },
        { title: 'লাজ ফার্মা · LAZZ PHARMA', sub: '২৪ ঘণ্টা মডেল ফার্মেসী', bg: '#991b1b', accent: '#ffffff', emblem: 'medcross', kind: 'glass', interiorKind: 'pharm', steps: 1, pierMat: bank.acpRed },
        { title: 'কেডিএ অপটিক্স এন্ড ওয়াচ', sub: 'চশমা ও ঘড়ির শোরুম', bg: '#0f172a', accent: '#38bdf8', kind: 'glass', interiorKind: 'elec', steps: 1 },
        { title: 'সাতরাস্তা ফটো ও প্রিন্টার্স', sub: 'ডিজিটাল সাইন ও ব্যানার', bg: '#334155', accent: '#fde047', kind: 'shutter', shutterMat: bank.shutter },
      ],
    },
    {
      cx: -1006.8, cz: -312.6, rotY: 0.04, w: 16.8, d: 11.2, floors: 4,
      wallMat: bank.garibSandWall, trimMat: bank.redBrickPillar, accentMat: bank.bengalRoseWall, seed: 683,
      bays: [
        { title: 'সাতরাস্তা পূর্ব মিষ্টান্ন ভাণ্ডার', sub: 'গরম জিলাপি · চমচম · দই', bg: '#991b1b', accent: '#fde047', emblem: 'sweets', kind: 'glass', interiorKind: 'sweets', steps: 1 },
        { title: 'খুলনা সার্জিক্যাল মার্ট', sub: 'হাসপাতাল ও ক্লিনিক সরঞ্জাম', bg: '#0369a1', accent: '#ffffff', emblem: 'medcross', kind: 'glass', interiorKind: 'pharm', steps: 1 },
        { title: 'রবি ও এয়ারটেল কাস্টমার পয়েন্ট', sub: 'সিম রিপ্লেসমেন্ট ও ৪.৫জি সেবা', bg: '#b91c1c', accent: '#fef08a', kind: 'glass', interiorKind: 'elec', steps: 1, pierMat: bank.acpRed },
        { title: 'জনতা স্টোরস খুলনা', sub: 'সাতরাস্তা মোড় পূর্ব', bg: '#1e293b', accent: '#fde047', kind: 'shutter', shutterMat: bank.shutterTerra },
      ],
    },
    // South KDA Avenue Continuous Infill Blocks (-879.4, -908.5, -938.2, -966.8)
    {
      cx: -879.4, cz: -273.4, rotY: Math.PI - 0.03, w: 10.4, d: 11.2, floors: 4,
      wallMat: bank.whitewash, trimMat: bank.darkConcrete, accentMat: bank.acpRed, seed: 691,
      bays: [
        { title: 'বিকাশ কাস্টমার কেয়ার পয়েন্ট', sub: 'ক্যাশ ইন · ক্যাশ আউট · পেমেন্ট', bg: '#9d174d', accent: '#fde047', kind: 'glass', interiorKind: 'elec', steps: 1, pierMat: bank.acpRed },
        { title: 'কেডিএ ফাস্ট ফুড ও জুস বার', sub: 'মাল্টা ও পেঁপে জুস কর্নার', bg: '#ea580c', accent: '#ffffff', kind: 'glass', interiorKind: 'malta_tea', steps: 1, pierMat: bank.acpOrange },
        { title: 'নিউ খুলনা মটরস পার্টস', sub: 'ইঞ্জিন অয়েল ও ফিল্টার', bg: '#1e293b', accent: '#38bdf8', kind: 'shutter', shutterMat: bank.shutterDark },
      ],
    },
    {
      cx: -908.5, cz: -273.5, rotY: Math.PI - 0.015, w: 10.2, d: 11.2, floors: 3,
      wallMat: bank.concrete, trimMat: bank.redBrickPillar, accentMat: bank.acpBlue, seed: 701,
      bays: [
        { title: 'এনা ও শ্যামলী পরিবহন কাউন্টার', sub: 'খুলনা ⇄ ঢাকা · কলকাতা সার্ভিস', bg: '#1e3a8a', accent: '#fde047', emblem: 'coach', flex: true, kind: 'glass', interiorKind: 'bus', steps: 1, pierMat: bank.acpBlue },
        { title: 'খুলনা কুরিয়ার এন্ড পার্সেল', sub: 'কেডিএ এভিনিউ শাখা', bg: '#0f172a', accent: '#facc15', kind: 'shutter', shutterMat: bank.shutterNavy },
      ],
    },
    {
      cx: -938.2, cz: -273.6, rotY: Math.PI - 0.01, w: 11.2, d: 11.2, floors: 4,
      wallMat: bank.creamWall, trimMat: bank.darkConcrete, accentMat: bank.acpEmerald, seed: 709,
      bays: [
        { title: 'ব্র্যাক ব্যাংক ২৪/৭ ATM', sub: 'BRAC BANK SMART BOOTH', bg: '#1d4ed8', accent: '#fde047', kind: 'glass', interiorKind: 'atm', redBandGlass: true, steps: 2, pierMat: bank.acpBlue },
        { title: 'সাতরাস্তা বেকারী এন্ড পেস্ট্রি', sub: 'কেক · পেটিস · বিস্কুট', bg: '#7c2d12', accent: '#fef08a', kind: 'glass', interiorKind: 'malta_tea', steps: 1 },
        { title: 'আল-ফালাহ স্টেশনারি', sub: 'অফিস সাপ্লাই ও প্রিন্টিং', bg: '#334155', accent: '#fde047', kind: 'shutter', shutterMat: bank.shutterTeal },
      ],
    },
    {
      cx: -966.8, cz: -273.7, rotY: Math.PI, w: 7.4, d: 11.0, floors: 3,
      wallMat: bank.whitewash, trimMat: bank.darkConcrete, accentMat: bank.acpRed, seed: 719,
      bays: [
        { title: 'দেশ ট্রাভেলস ও রয়েল কোচ', sub: 'খুলনা ⇄ রাজশাহী · চাঁপাইনবাবগঞ্জ', bg: '#991b1b', accent: '#fde047', emblem: 'coach', flex: true, kind: 'glass', interiorKind: 'bus', steps: 1, pierMat: bank.acpRed },
        { title: 'ভাই ভাই টি এন্ড পান স্টোর', sub: 'কেডিএ এভিনিউ দক্ষিণ', bg: '#14532d', accent: '#fef08a', kind: 'shutter', shutterMat: bank.shutter },
      ],
    },
  ];
  for (const b of radialAndWestBuildings) {
    buildSatrastaMultiBayBuilding(staticG, dynamicG, bank, addOBB, addWalkableSlab, b);
  }

  // Batch all static geometry + static dynamicG signboards/glazing into minimal draw calls (keeping fans & doors live!)
  mergeStaticMeshes(staticG);
  const satrastaDynSkip = new Set([
    ...animatedFans,
    ...interactiveDoors.map((d) => d.pivot),
  ]);
  mergeStaticMeshes(dynamicG, { skipPredicate: (o) => satrastaDynSkip.has(o) });
  tripoFoliage.setGroundResolver((x, z) => getGroundHeight({ x, y: 1.68, z }));
  tripoFoliage.build();

  // ============================================================================
  // 6) RUNTIME API (WIDE 420m VISIBILITY, QUALITY SCALING, STAIRS, DOORS, SEATS)
  // ============================================================================
  let maxDistSq = 420 * 420;

  function inBounds(pos) {
    if (!pos) return false;
    return pos.x >= -1180 && pos.x <= -820 && pos.z >= -410 && pos.z <= -190;
  }

  function getGroundHeight(pos) {
    if (!inBounds(pos)) return 0.0;
    const footY = (pos.y ?? 1.68) - 1.68;
    const maxStepUp = 0.68;
    let bestY = 0.0;

    for (let i = 0; i < walkableSlabs.length; i++) {
      const s = walkableSlabs[i];
      if (s.topY > footY + maxStepUp) continue;
      const dx = pos.x - s.cx;
      const dz = pos.z - s.cz;
      const lx = dx * s.cos - dz * s.sin;
      const lz = dx * s.sin + dz * s.cos;
      if (Math.abs(lx) <= s.hx + 0.02 && Math.abs(lz) <= s.hz + 0.02) {
        if (s.topY > bestY) bestY = s.topY;
      }
    }

    for (let i = 0; i < stairRamps.length; i++) {
      const r = stairRamps[i];
      if (pos.x >= r.xMin && pos.x <= r.xMax) {
        const zLo = Math.min(r.zStart, r.zEnd) - 0.15;
        const zHi = Math.max(r.zStart, r.zEnd) + 0.15;
        if (pos.z >= zLo && pos.z <= zHi) {
          const t = THREE.MathUtils.clamp((pos.z - r.zStart) / (r.zEnd - r.zStart), 0, 1);
          const rampY = r.yStart + t * (r.yEnd - r.yStart);
          if (rampY <= footY + maxStepUp && rampY > bestY) {
            bestY = rampY;
          }
        }
      }
    }
    return bestY;
  }

  function applyCollisions(pos, radius = 0.34, footY = 0) {
    if (!inBounds(pos)) return;
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      if (footY < c.minH || footY >= c.maxH) continue;
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const minD = c.r + radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        const d = Math.sqrt(Math.max(dSq, 1e-8));
        pos.x += (dx / d) * (minD - d);
        pos.z += (dz / d) * (minD - d);
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < obbs.length; i++) {
        const b = obbs[i];
        if (footY < b.minH || footY >= b.maxH) continue;
        const dx = pos.x - b.cx;
        const dz = pos.z - b.cz;
        const maxE = b.hx + b.hz + radius + 0.5;
        if (Math.abs(dx) > maxE || Math.abs(dz) > maxE) continue;
        let lx = dx * b.cos - dz * b.sin;
        let lz = dx * b.sin + dz * b.cos;
        const clx = THREE.MathUtils.clamp(lx, -b.hx, b.hx);
        const clz = THREE.MathUtils.clamp(lz, -b.hz, b.hz);
        const rx = lx - clx;
        const rz = lz - clz;
        const dSq = rx * rx + rz * rz;
        if (dSq < radius * radius) {
          if (dSq > 1e-8) {
            const d = Math.sqrt(dSq);
            lx += (rx / d) * (radius - d);
            lz += (rz / d) * (radius - d);
          } else {
            const px = b.hx - Math.abs(lx);
            const pz = b.hz - Math.abs(lz);
            if (px < pz) lx = lx >= 0 ? (b.hx + radius) : -(b.hx + radius);
            else lz = lz >= 0 ? (b.hz + radius) : -(b.hz + radius);
          }
          pos.x = b.cx + lx * b.cos + lz * b.sin;
          pos.z = b.cz - lx * b.sin + lz * b.cos;
        }
      }
    }
  }

  function findNearestDoor(pos) {
    if (!inBounds(pos)) return null;
    if ((pos.y - 1.68) > 2.2) return null;
    let best = null;
    let bestD = 3.2;
    for (const d of interactiveDoors) {
      const dist = Math.hypot(pos.x - d.x, pos.z - d.z);
      if (dist < bestD) { bestD = dist; best = d; }
    }
    return best;
  }

  function findNearestSeat(pos) {
    if (!inBounds(pos)) return null;
    const footY = pos.y - 1.68;
    let best = null;
    let bestD = 1.65;
    for (const s of seats) {
      if (Math.abs(footY - s.fy) > 1.35) continue;
      const d = Math.hypot(pos.x - s.seatX, pos.z - s.seatZ);
      if (d < bestD) { bestD = d; best = { ...s, dist: d }; }
    }
    return best;
  }

  function getZoneName(x, z, footY = 0) {
    if (x < -1165 || x > -832 || z < -395 || z > -200) return null;
    for (const sz of shopZones) {
      if (footY < sz.minY || footY > sz.maxY) continue;
      const dx = x - sz.cx;
      const dz = z - sz.cz;
      const lx = dx * sz.cos - dz * sz.sin;
      const lz = dx * sz.sin + dz * sz.cos;
      if (Math.abs(lx) <= sz.hx && Math.abs(lz) <= sz.hz) return sz.label;
    }
    return 'SATRASTA MORE · KDA AVENUE (KHULNA)';
  }

  function syncVisibility(playerPos) {
    if (!playerPos) return;
    const dx = playerPos.x - (-955.0);
    const dz = playerPos.z - CZ;
    const want = dx * dx + dz * dz <= maxDistSq;
    if (root.visible !== want) root.visible = want;
    if (want) {
      tripoFoliage.syncVisibility(playerPos);
      for (let i = 0; i < interiorGroups.length; i++) {
        const ig = interiorGroups[i];
        const idx = playerPos.x - ig.cx;
        const idz = playerPos.z - ig.cz;
        const showInt = (idx * idx + idz * idz) <= Math.min(ig.maxDistSq, 52 * 52);
        if (ig.group.visible !== showInt) ig.group.visible = showInt;
      }
    }
  }

  function setQualityMode(q = 'high', softwareFast = false) {
    currentQuality = q;
    currentSoftwareFast = Boolean(softwareFast);
    const d = q === 'low' ? 280 : (q === 'medium' ? 320 : 360);
    maxDistSq = d * d;
    const lowFast = q === 'low' || currentSoftwareFast;

    for (const mt of bank.pbrMats) {
      const wantN = lowFast ? null : (mt.userData._origNormalMap || null);
      const wantR = lowFast ? null : (mt.userData._origRoughnessMap || null);
      if (mt.normalMap !== wantN || mt.roughnessMap !== wantR) {
        mt.normalMap = wantN;
        mt.roughnessMap = wantR;
        mt.needsUpdate = true;
      }
    }
    for (const msh of banyanState.meshes) {
      msh.castShadow = !lowFast;
      msh.receiveShadow = !currentSoftwareFast;
    }
    for (const mt of banyanState.materials) {
      const wantN = lowFast ? null : (mt.userData._origNormalMap || null);
      const wantR = lowFast ? null : (mt.userData._origRoughnessMap || null);
      const wantE = q === 'low' ? null : currentEnvMap;
      const wantEI = lowFast ? 0 : 0.78;
      const dirty = mt.normalMap !== wantN || mt.roughnessMap !== wantR || mt.envMap !== wantE;
      mt.normalMap = wantN;
      mt.roughnessMap = wantR;
      mt.envMap = wantE;
      mt.envMapIntensity = wantEI;
      if (dirty) mt.needsUpdate = true;
    }
    tripoFoliage.setQualityMode(q, currentSoftwareFast);
  }

  function setEnvironmentMap(envTex = null) {
    currentEnvMap = envTex;
    tripoFoliage.setEnvironmentMap(envTex);
    for (const mt of [bank.brass, bank.copper, bank.stainlessChrome, bank.maltaTeaAmber, bank.glassClearTint]) {
      if (mt && mt.envMap !== envTex) {
        mt.envMap = envTex;
        mt.needsUpdate = true;
      }
    }
    if (currentQuality === 'low' || currentSoftwareFast) return;
    for (const mt of banyanState.materials) {
      if (mt.envMap !== envTex || mt.envMapIntensity !== 0.78) {
        mt.envMap = envTex;
        mt.envMapIntensity = 0.78;
        mt.needsUpdate = true;
      }
    }
  }

  function findNearestServiceStation(pos) {
    if (!inBounds(pos)) return null;
    const footY = (pos.y ?? 1.68) - 1.68;
    let best = null;
    let bestD = Infinity;
    for (const st of serviceStations) {
      if (Math.abs(footY - (st.y ?? 0.18)) > 1.55) continue;
      const dist = Math.hypot(pos.x - st.x, pos.z - st.z);
      if (dist <= st.radius && dist < bestD) {
        bestD = dist;
        best = { station: st, dist };
      }
    }
    return best;
  }

  function triggerConsumeVisual(item) {
    if (!item || !item.variant) return;
    handheldConsumable.setVariant(item.variant);
    consumeState.active = true;
    consumeState.timer = 0;
    consumeState.duration = 6.2;
    consumeState.variant = item.variant;
    consumeState.label = item.label || '';
    handheldConsumable.holder.visible = true;
  }

  const _camFwd = new THREE.Vector3();
  const _camRight = new THREE.Vector3();
  const _camUp = new THREE.Vector3();
  const _handPos = new THREE.Vector3();

  function updateHandheldConsumable(delta, camera = null, playerCharacter = null, firstPerson = true) {
    if (!consumeState.active) {
      if (handheldConsumable.holder.visible) handheldConsumable.holder.visible = false;
      return;
    }
    consumeState.timer += delta;
    if (consumeState.timer >= consumeState.duration) {
      consumeState.active = false;
      handheldConsumable.holder.visible = false;
      return;
    }

    const t = consumeState.timer;
    const sipWave = Math.max(0, Math.sin(t * 3.1));
    for (let i = 0; i < handheldConsumable.steamWisps.length; i++) {
      const sp = handheldConsumable.steamWisps[i];
      const cyc = (t * 0.9 + i * 0.33) % 1;
      sp.position.y = 0.11 + cyc * 0.14;
      sp.position.x = Math.sin(t * 3.6 + i) * 0.018;
      sp.scale.setScalar(0.75 + cyc * 0.65);
    }

    if (!firstPerson && playerCharacter?.getBoneWorldPosition) {
      const got = playerCharacter.getBoneWorldPosition('RightHand', _handPos);
      if (got) {
        handheldConsumable.holder.position.copy(_handPos);
        handheldConsumable.holder.position.y += 0.04;
        handheldConsumable.holder.rotation.set(sipWave * 0.35, 0, 0);
        handheldConsumable.holder.scale.setScalar(1.35);
        handheldConsumable.holder.visible = true;
        return;
      }
    }

    if (camera) {
      camera.getWorldDirection(_camFwd);
      _camRight.crossVectors(_camFwd, camera.up).normalize();
      _camUp.crossVectors(_camRight, _camFwd).normalize();

      const fwdDist = 0.54 - sipWave * 0.07;
      const rightOff = 0.23 - sipWave * 0.08;
      const upOff = -0.21 + sipWave * 0.08;

      handheldConsumable.holder.position.copy(camera.position)
        .addScaledVector(_camFwd, fwdDist)
        .addScaledVector(_camRight, rightOff)
        .addScaledVector(_camUp, upOff);
      handheldConsumable.holder.quaternion.copy(camera.quaternion);
      handheldConsumable.holder.rotateX(-0.18 + sipWave * 0.42);
      handheldConsumable.holder.scale.setScalar(0.76);
      handheldConsumable.holder.visible = true;
    }
  }

  return {
    root,
    getGroundHeight,
    applyCollisions,
    setQualityMode,
    setEnvironmentMap,
    hasPriorityService(pos) {
      return Boolean(findNearestServiceStation(pos));
    },
    getPrompt(pos) {
      const sv = findNearestServiceStation(pos);
      if (sv) {
        const cur = sv.station.items[sv.station.selectedIndex] || sv.station.items[0];
        return cur?.prompt || null;
      }
      const d = findNearestDoor(pos);
      if (!d) return null;
      return d.open ? `[E] ${d.label} দরজা বন্ধ করুন` : `[E] ${d.label} দরজা খুলুন`;
    },
    interact(pos) {
      const sv = findNearestServiceStation(pos);
      if (sv) {
        const cur = sv.station.items[sv.station.selectedIndex] || sv.station.items[0];
        if (!cur) return false;
        if (cur.variant) triggerConsumeVisual(cur);
        return {
          handled: true,
          kind: cur.atmCash ? 'atm' : 'service',
          price: cur.price || 0,
          atmCash: cur.atmCash || 0,
          heal: cur.heal || 0,
          variant: cur.variant || null,
          label: cur.label || '',
          message: cur.toast || cur.label || 'সার্ভিস সম্পন্ন হয়েছে!',
        };
      }
      const d = findNearestDoor(pos);
      if (!d) return false;
      d.open = !d.open;
      return {
        handled: true,
        kind: 'door',
        open: d.open,
        message: d.open ? `${d.label} দরজা খোলা হয়েছে` : `${d.label} দরজা বন্ধ করা হয়েছে`,
      };
    },
    cycleNearestMenu(pos) {
      const sv = findNearestServiceStation(pos);
      if (!sv || sv.station.items.length <= 1) return null;
      sv.station.selectedIndex = (sv.station.selectedIndex + 1) % sv.station.items.length;
      const cur = sv.station.items[sv.station.selectedIndex];
      return {
        stationId: sv.station.id,
        item: cur,
        message: `📋 মেনু নির্বাচন: ${cur.label} (৳${cur.price || 0}) — [E] চাপুন!`,
      };
    },
    orderFromSeat(seat) {
      if (!seat?.shopServiceId) return null;
      const st = serviceStations.find((s) => s.id === seat.shopServiceId);
      if (!st || !st.items.length) return null;
      const cur = st.items[st.selectedIndex] || st.items[0];
      st.selectedIndex = (st.selectedIndex + 1) % st.items.length;
      if (cur.variant) triggerConsumeVisual(cur);
      return {
        handled: true,
        kind: 'service',
        price: cur.price || 0,
        heal: cur.heal || 0,
        variant: cur.variant || null,
        label: cur.label || '',
        message: cur.toast || cur.label,
      };
    },
    updateHandheldConsumable,
    get consumeState() { return consumeState; },
    findNearestSeat,
    getZoneName,
    setNightFactor(nf = 0) {
      const n = THREE.MathUtils.clamp(nf, 0, 1);
      for (const item of bank.emissiveList) {
        item.mat.emissiveIntensity = item.day + (item.night - item.day) * n;
      }
    },
    syncVisibility,
    update(time = 0, playerPos = null, delta = 0.016) {
      if (playerPos) syncVisibility(playerPos);
      if (!root.visible) return;
      const step = Math.min(1, delta * 6.5);
      for (const d of interactiveDoors) {
        const tgt = d.open ? d.openAngle : 0;
        if (Math.abs(tgt - d.angle) > 0.001) {
          d.angle += (tgt - d.angle) * step;
          d.pivot.rotation.y = d.angle;
        }
      }
      if (playerPos) {
        const nearLive = ((playerPos.x - CX) ** 2 + (playerPos.z - CZ) ** 2) <= 135 * 135;
        if (liveG.visible !== nearLive) liveG.visible = nearLive;
        for (const ig of interiorGroups) {
          const dSq = (playerPos.x - ig.cx) ** 2 + (playerPos.z - ig.cz) ** 2;
          const want = dSq <= ig.maxDistSq;
          if (ig.group.visible !== want) ig.group.visible = want;
        }
      }
      const rotD = delta * 5.8;
      for (const fan of animatedFans) fan.rotation.y += rotD;

      if (liveG.visible) {
        const nowT = typeof time === 'number' && time > 0 ? time : performance.now() * 0.001;
        for (const r of animatedRotisseries) {
          if (r.axis === 'x') r.group.rotation.x += delta * 1.45;
          else r.group.rotation.y += delta * 1.35;
        }
        for (const sp of animatedSteamPuffs) {
          const cyc = (nowT * 0.55 + sp.phase) % 1;
          sp.mesh.position.y = sp.baseY + cyc * 0.46;
          sp.mesh.position.x = sp.baseX + Math.sin(nowT * 2.4 + sp.phase) * 0.05;
          sp.mesh.scale.setScalar(0.75 + cyc * 0.85);
        }
        for (const npc of animatedShopkeepers) {
          const w = nowT * 3.2 + npc.phase;
          npc.headPivot.rotation.y = Math.sin(w * 0.45) * 0.20;
          if (npc.role === 'tea_master') {
            // Billal Bhai's signature high-arc tea pulling ("চা টানা")!
            const pull = Math.sin(w * 1.25);
            npc.leftArm.rotation.x = -0.35 + pull * 0.36;
            npc.rightArm.rotation.x = -0.35 - pull * 0.36;
            if (npc.pourStream) {
              npc.pourStream.position.y = 1.02 + Math.abs(pull) * 0.08;
              npc.pourStream.rotation.z = pull * 0.42;
              npc.pourStream.scale.y = 0.78 + Math.abs(pull) * 0.48;
            }
          } else {
            npc.rightArm.rotation.x = -0.25 + Math.sin(w) * 0.22;
            npc.leftArm.rotation.x = -0.10 - Math.sin(w * 0.8) * 0.12;
          }
        }
      }
    },
  };
}
