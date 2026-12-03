import * as THREE from 'three';
import { mergeStaticMeshes } from './scene-utils.js';
import { createConfiguredGLTFLoader } from './gltf-loader.js';
import { attachDerivedPBRMaps, createUnifiedDryAsphaltTexture } from './aaa-shaders.js';

function resolveCircleOBB(pos, radius, cx, cz, hw, hd, cosY, sinY) {
  const dx = pos.x - cx;
  const dz = pos.z - cz;
  if (Math.abs(dx) > hw + radius + 2 || Math.abs(dz) > hd + radius + 2) return;
  const lx = dx * cosY - dz * sinY;
  const lz = dx * sinY + dz * cosY;
  const clx = THREE.MathUtils.clamp(lx, -hw, hw);
  const clz = THREE.MathUtils.clamp(lz, -hd, hd);
  const ox = lx - clx;
  const oz = lz - clz;
  const d2 = ox * ox + oz * oz;
  if (d2 >= radius * radius) return;
  let px = 0;
  let pz = 0;
  if (d2 > 1e-8) {
    const dist = Math.sqrt(d2);
    const push = radius - dist;
    px = (ox / dist) * push;
    pz = (oz / dist) * push;
  } else {
    const penX = hw - Math.abs(lx);
    const penZ = hd - Math.abs(lz);
    if (penX < penZ) px = (lx >= 0 ? 1 : -1) * (penX + radius);
    else pz = (lz >= 0 ? 1 : -1) * (penZ + radius);
  }
  pos.x += px * cosY + pz * sinY;
  pos.z += -px * sinY + pz * cosY;
}

function resolveCircleDisk(pos, radius, cx, cz, diskR) {
  const dx = pos.x - cx;
  const dz = pos.z - cz;
  const req = diskR + radius;
  const d2 = dx * dx + dz * dz;
  if (d2 >= req * req) return;
  const d = Math.sqrt(Math.max(d2, 1e-6));
  pos.x = cx + (dx / d) * req;
  pos.z = cz + (dz / d) * req;
}

/**
 * KHULNA NEW MARKET, SHIB BARI MORE, KHULNA CITY HOSPITAL & BSN PETROL PUMPS
 * Loads the custom Blender 5.3 Draco+WebP GLB landmarks with lazy distance culling,
 * walkable plazas, solid building/island colliders, and locked 60+ FPS performance.
 */
export function buildKhulnaNewMarketAndHubs(parent, renderer = null) {
  const root = new THREE.Group();
  root.name = 'Khulna_NewMarket_ShibBari_Hospital_Pumps';
  parent.add(root);

  const loader = createConfiguredGLTFLoader();
  const hubs = [];
  const emissiveMats = [];

  // Shib Bari More Roundabout Asphalt Ring (-855, -765)
  const shibGroup = new THREE.Group();
  shibGroup.position.set(-855, 0, -765);
  shibGroup.visible = false;
  root.add(shibGroup);

  const maxAniso = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
  const apronTex = createUnifiedDryAsphaltTexture('apron', maxAniso);
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: apronTex,
    roughness: 0.86,
    metalness: 0.01,
    envMapIntensity: 0.24,
  });
  attachDerivedPBRMaps(apronMat, apronTex, { strength: 1.8, roughBase: 0.86, normalScale: 0.55 });
  const roundaboutDisc = new THREE.Mesh(new THREE.CylinderGeometry(21.5, 21.5, 0.03, 36), apronMat);
  roundaboutDisc.position.y = 0.008;
  roundaboutDisc.receiveShadow = true;
  shibGroup.add(roundaboutDisc);

  const whiteRing = new THREE.Mesh(
    new THREE.RingGeometry(13.2, 13.7, 36),
    new THREE.MeshStandardMaterial({ color: 0xeae8e1, roughness: 0.75 })
  );
  whiteRing.rotation.x = -Math.PI / 2;
  whiteRing.position.y = 0.028;
  shibGroup.add(whiteRing);

  function registerGLBHub({ name, url, x, z, rotY, visDist = 360, colRange = 48, colliders = [], disks = [], groundBoxes = [] }) {
    const grp = new THREE.Group();
    grp.name = name;
    grp.position.set(x, 0, z);
    grp.rotation.y = rotY;
    grp.visible = false;
    root.add(grp);

    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const worldCols = colliders.map((c) => ({
      cx: x + c.lx * cosY + c.lz * sinY,
      cz: z - c.lx * sinY + c.lz * cosY,
      hw: c.hw,
      hd: c.hd,
      cosY,
      sinY,
      minY: c.minY ?? -1.0,
      topY: c.topY ?? 24.0,
    }));

    const hub = {
      name,
      x,
      z,
      visDistSq: visDist * visDist,
      colRange,
      group: grp,
      loaded: false,
      loading: false,
      url,
      colliders: worldCols,
      disks,
      groundBoxes,
    };
    hubs.push(hub);
    return hub;
  }

  function loadHub(hub) {
    if (hub.loaded || hub.loading) return;
    hub.loading = true;
    loader.load(
      hub.url,
      (gltf) => {
        hub.loaded = true;
        hub.loading = false;
        const model = gltf.scene;
        model.traverse((obj) => {
          if (!obj.isMesh) return;
          const n = obj.name || '';
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          let isEmissiveOrGlass = false;
          for (const m of mats) {
            if (!m) continue;
            if ((m.name || '').includes('Glass') || (m.emissive && m.emissiveIntensity > 0.4)) {
              isEmissiveOrGlass = true;
            }
            if (m.emissive && m.emissiveIntensity > 0) {
              m.userData._baseEmissive = m.emissiveIntensity;
              emissiveMats.push(m);
            }
          }
          const isFlatGroundOrSmallProp = (
            n.includes('Forecourt_And_Plazas')
            || n.includes('Sidewalks_Curbs')
            || n.includes('Utility_Poles')
          );
          obj.castShadow = !isEmissiveOrGlass && !isFlatGroundOrSmallProp;
          obj.receiveShadow = true;
        });
        hub.group.add(model);
        try {
          model.updateMatrixWorld(true);
          mergeStaticMeshes(model);
        } catch (err) {
          console.warn(`[KhulnaNewMarket] Static batching fallback for ${hub.name}:`, err);
        }
      },
      undefined,
      (err) => {
        hub.loading = false;
        console.warn(`Failed to load ${hub.url}`, err);
      }
    );
  }

  // 1. Khulna New Market 1:1 District (-885, -1082, rotY = 0 exact match to curated world roads!)
  // Includes KDA New Market w/ 3D zig-zag folded roof, 4 open gates, inner blocks & courtyard,
  // Baitun Noor Jame Masjid + minaret, Eden Plaza (Aarong), Kacha Bazar & all surrounding blocks.
  registerGLBHub({
    name: 'KhulnaNewMarket_3D',
    url: './assets/khulna_new_market.glb',
    x: -885,
    z: -1082,
    rotY: 0,
    visDist: 490,
    colRange: 155,
    colliders: [
      // Outer Market Perimeter (Gate portals -4.4..+4.4 stay OPEN on 1F; inner 2F shop wall starts at +-36.4 / +-42.4!)
      { lx: -26.95, lz: 40.0, hw: 22.55, hd: 3.6, topY: 9.0 },   // South Wing West (Gate 1 open)
      { lx: 26.95, lz: 40.0, hw: 22.55, hd: 3.6, topY: 9.0 },    // South Wing East
      { lx: -26.95, lz: -40.0, hw: 22.55, hd: 3.6, topY: 9.0 },  // North Wing West (Gate 3 open)
      { lx: 26.95, lz: -40.0, hw: 22.55, hd: 3.6, topY: 9.0 },   // North Wing East
      { lx: -46.0, lz: -22.0, hw: 3.6, hd: 17.6, topY: 9.0 },    // West Wing North (Gate 2 open)
      { lx: -46.0, lz: 22.0, hw: 3.6, hd: 17.6, topY: 9.0 },     // West Wing South
      { lx: 46.0, lz: -22.0, hw: 3.6, hd: 17.6, topY: 9.0 },     // East Wing North (Gate 4 open)
      { lx: 46.0, lz: 22.0, hw: 3.6, hd: 17.6, topY: 9.0 },      // East Wing South
      // 2F Gate Overhead Breeze-Block Bridges (open underneath on 1F 0..3.5m; solid wall behind 2F gallery at 3.5..9.0m!)
      { lx: 0.0, lz: 40.0, hw: 4.5, hd: 3.6, minY: 3.4, topY: 9.0 },
      { lx: 0.0, lz: -40.0, hw: 4.5, hd: 3.6, minY: 3.4, topY: 9.0 },
      { lx: -46.0, lz: 0.0, hw: 3.6, hd: 4.5, minY: 3.4, topY: 9.0 },
      { lx: 46.0, lz: 0.0, hw: 3.6, hd: 4.5, minY: 3.4, topY: 9.0 },
      // 2F Inner Balcony Railings (keeps player from walking off 2nd floor, leaving stair landings +-18.8..22.8 OPEN!)
      { lx: 0.0, lz: 32.65, hw: 18.4, hd: 0.18, minY: 3.2, topY: 5.0 },
      { lx: -28.6, lz: 32.65, hw: 5.8, hd: 0.18, minY: 3.2, topY: 5.0 },
      { lx: 28.6, lz: 32.65, hw: 5.8, hd: 0.18, minY: 3.2, topY: 5.0 },
      { lx: 0.0, lz: -32.65, hw: 18.4, hd: 0.18, minY: 3.2, topY: 5.0 },
      { lx: -28.6, lz: -32.65, hw: 5.8, hd: 0.18, minY: 3.2, topY: 5.0 },
      { lx: 28.6, lz: -32.65, hw: 5.8, hd: 0.18, minY: 3.2, topY: 5.0 },
      { lx: -38.65, lz: 0.0, hw: 0.18, hd: 28.0, minY: 3.2, topY: 5.0 },
      { lx: 38.65, lz: 0.0, hw: 0.18, hd: 28.0, minY: 3.2, topY: 5.0 },
      // Staircase high-end under-clearance on 1F (above 1.8m stairs only blocks ground floor, letting 2F climbers pass!)
      { lx: 18.2, lz: 31.8, hw: 2.2, hd: 1.4, minY: -0.5, topY: 1.85 },
      { lx: -18.2, lz: 31.8, hw: 2.2, hd: 1.4, minY: -0.5, topY: 1.85 },
      { lx: 18.2, lz: -31.8, hw: 2.2, hd: 1.4, minY: -0.5, topY: 1.85 },
      { lx: -18.2, lz: -31.8, hw: 2.2, hd: 1.4, minY: -0.5, topY: 1.85 },
      // 4 Inner 1-Story Quadrant Market Blocks (walkable cross-aisles & ring corridor remain OPEN!)
      { lx: -15.5, lz: -12.5, hw: 7.9, hd: 5.4, topY: 4.6 },
      { lx: 15.5, lz: -12.5, hw: 7.9, hd: 5.4, topY: 4.6 },
      { lx: -15.5, lz: 12.5, hw: 7.9, hd: 5.4, topY: 4.6 },
      { lx: 15.5, lz: 12.5, hw: 7.9, hd: 5.4, topY: 4.6 },
      // Central Courtyard Botanical Garden Bed & Corner Planters
      { lx: 0.0, lz: 0.0, hw: 3.85, hd: 3.45, topY: 1.6 },
      { lx: 0.0, lz: 4.6, hw: 2.4, hd: 0.25, topY: 2.2 },
      // Baitun Noor Jame Masjid Complex & Octagonal Minaret
      { lx: 111.5, lz: 30.0, hw: 13.6, hd: 14.5, topY: 24.0 },
      { lx: 98.5, lz: 13.5, hw: 2.5, hd: 2.5, topY: 32.0 },
      // West Across KDA Approach Rd (Eden Plaza Aarong Khulna, Safe 'N' Save, Mixed-Use Plazas)
      { lx: -105.0, lz: 10.0, hw: 9.1, hd: 13.1, topY: 20.0 },
      { lx: -105.0, lz: 42.0, hw: 8.8, hd: 11.1, topY: 18.0 },
      { lx: -105.0, lz: -24.0, hw: 8.6, hd: 10.1, topY: 15.0 },
      { lx: -105.0, lz: -56.0, hw: 8.3, hd: 9.1, topY: 11.5 },
      // South Plazas Across New Market Rd South (4Cheez, SW Block, SE Sapphire Plaza)
      { lx: -31.0, lz: 100.0, hw: 10.6, hd: 8.1, topY: 18.0 },
      { lx: -57.0, lz: 100.0, hw: 9.1, hd: 7.8, topY: 15.0 },
      { lx: -121.0, lz: 108.0, hw: 10.1, hd: 7.8, topY: 12.0 },
      { lx: 23.0, lz: 100.0, hw: 10.1, hd: 7.8, topY: 22.0 },
      // East Upper Jessore Rd Skyline Towers, Sundarban Courier & Teletalk
      { lx: 117.0, lz: -14.0, hw: 9.6, hd: 10.1, topY: 32.0 },
      { lx: 121.0, lz: -50.0, hw: 9.1, hd: 10.1, topY: 28.0 },
      { lx: 115.0, lz: -84.0, hw: 8.1, hd: 10.1, topY: 12.0 },
      { lx: 117.0, lz: 70.0, hw: 7.6, hd: 9.1, topY: 15.0 },
      // North Kacha Bazar & Boyra Road Commercial Row
      { lx: 0.0, lz: -63.0, hw: 46.5, hd: 10.5, topY: 4.5 },
      { lx: -51.0, lz: -108.0, hw: 11.1, hd: 7.6, topY: 8.0 },
      { lx: 0.0, lz: -108.0, hw: 13.1, hd: 7.8, topY: 15.0 },
      { lx: 51.0, lz: -108.0, hw: 11.1, hd: 7.8, topY: 18.0 },
    ],
    disks: [
      { cx: -964.0, cz: -1012.0, r: 5.55 }, // New Market SW Roundabout Island
    ],
    groundBoxes: [
      { minX: -956, maxX: -817, minZ: -1132, maxZ: -1019, y: 0.14 }, // Forecourt + New Market Courtyard
      { minX: -803, maxX: -757, minZ: -1072, maxZ: -1026, y: 0.16 }, // Baitun Noor Hex-Paver Plaza
    ],
  });

  // 2. Shib Bari More Monument (-855, -765)
  const shibHub = registerGLBHub({
    name: 'ShibBariMoreMonument_3D',
    url: './assets/shib_bari_monument.glb',
    x: -855,
    z: -765,
    rotY: 0,
    visDist: 390,
    disks: [{ cx: -855, cz: -765, r: 8.55 }],
  });

  // 3. Khulna City Medical College Hospital (-792, -485, front -Z rotated +PI/2 -> faces -X toward KDA Ave)
  registerGLBHub({
    name: 'KhulnaCityHospital_3D',
    url: './assets/khulna_city_hospital.glb',
    x: -792,
    z: -485,
    rotY: Math.PI * 0.5,
    visDist: 420,
    colliders: [
      { lx: -2.5, lz: 2.5, hw: 8.9, hd: 7.4, topY: 33.0 },     // 10-story Corner Tower
      { lx: 10.8, lz: 3.2, hw: 5.4, hd: 6.4, topY: 23.0 },     // 7-story Side Wing
      { lx: -8.2, lz: -9.2, hw: 0.38, hd: 0.38, topY: 5.0 },   // Portico Column Left
      { lx: 5.2, lz: -9.2, hw: 0.38, hd: 0.38, topY: 5.0 },    // Portico Column Right
    ],
    groundBoxes: [
      { minX: -808, maxX: -774, minZ: -504, maxZ: -466, y: 0.14 },
    ],
  });

  // 4. BSN V7.2 Petrol Pump West (Majid Sarani at -978, -565, front -Z rotated -PI/2 -> faces +X toward Majid Sarani)
  registerGLBHub({
    name: 'BSNPetrolPump_MajidSarani',
    url: './assets/khulna_bsn_petrol_pump.glb',
    x: -978,
    z: -565,
    rotY: -Math.PI * 0.5,
    visDist: 360,
    colliders: [
      { lx: -4.4, lz: -1.8, hw: 0.72, hd: 3.1, topY: 5.5 }, // Island 1 (canopy drive-through stays OPEN!)
      { lx: 4.4, lz: -1.8, hw: 0.72, hd: 3.1, topY: 5.5 },  // Island 2
      { lx: 0, lz: 5.5, hw: 6.8, hd: 2.1, topY: 4.2 },      // Station office
      { lx: 9.4, lz: -6.8, hw: 1.25, hd: 0.28, topY: 6.8 }, // Totem sign
    ],
    groundBoxes: [
      { minX: -987, maxX: -969, minZ: -577, maxZ: -553, y: 0.08 },
    ],
  });

  // 5. BSN V7.2 Petrol Pump East (Rupsha Approach Rd at 982, 598, front -Z rotated PI -> faces +Z toward road)
  registerGLBHub({
    name: 'BSNPetrolPump_RupshaApproach',
    url: './assets/khulna_bsn_petrol_pump.glb',
    x: 982,
    z: 598,
    rotY: Math.PI,
    visDist: 360,
    colliders: [
      { lx: -4.4, lz: -1.8, hw: 0.72, hd: 3.1, topY: 5.5 },
      { lx: 4.4, lz: -1.8, hw: 0.72, hd: 3.1, topY: 5.5 },
      { lx: 0, lz: 5.5, hw: 6.8, hd: 2.1, topY: 4.2 },
      { lx: 9.4, lz: -6.8, hw: 1.25, hd: 0.28, topY: 6.8 },
    ],
    groundBoxes: [
      { minX: 970, maxX: 994, minZ: 589, maxZ: 607, y: 0.08 },
    ],
  });

  // 6. BSN V7.2 Petrol Pump Rupsha Expressway (360, 732, front -Z rotated PI -> faces +Z toward 4-lane Expressway at z=766)
  registerGLBHub({
    name: 'BSNPetrolPump_RupshaExpressway',
    url: './assets/khulna_bsn_petrol_pump.glb',
    x: 360,
    z: 732,
    rotY: Math.PI,
    visDist: 360,
    colliders: [
      { lx: -4.4, lz: -1.8, hw: 0.72, hd: 3.1, topY: 5.5 },
      { lx: 4.4, lz: -1.8, hw: 0.72, hd: 3.1, topY: 5.5 },
      { lx: 0, lz: 5.5, hw: 6.8, hd: 2.1, topY: 4.2 },
      { lx: 9.4, lz: -6.8, hw: 1.25, hd: 0.28, topY: 6.8 },
    ],
    groundBoxes: [
      { minX: 348, maxX: 372, minZ: 722, maxZ: 742, y: 0.08 },
    ],
  });

  // 7. Khulna Zero Point Monument & Roundabout (-1140, 774)
  const zpGroup = new THREE.Group();
  zpGroup.position.set(-1140, 0, 774);
  zpGroup.visible = false;
  root.add(zpGroup);
  const zpDisc = new THREE.Mesh(new THREE.CylinderGeometry(24.0, 24.0, 0.03, 36), apronMat);
  zpDisc.position.y = 0.008;
  zpDisc.receiveShadow = true;
  zpGroup.add(zpDisc);
  const zpRing = new THREE.Mesh(
    new THREE.RingGeometry(14.2, 14.7, 36),
    new THREE.MeshStandardMaterial({ color: 0xeae8e1, roughness: 0.75 })
  );
  zpRing.rotation.x = -Math.PI / 2;
  zpRing.position.y = 0.028;
  zpGroup.add(zpRing);
  const zeroPointHub = registerGLBHub({
    name: 'KhulnaZeroPointMonument_3D',
    url: './assets/khulna_zero_point.glb',
    x: -1140,
    z: 774,
    rotY: 0,
    visDist: 420,
    disks: [{ cx: -1140, cz: 774, r: 9.15 }],
  });

  // 8. Khulna University (ভার্সিটি) Shaheed Mir Mugdho Toron + Adamya Bangla + Campus (-1162, 495, faces +X)
  registerGLBHub({
    name: 'KhulnaUniversityGate_3D',
    url: './assets/khulna_university_gate.glb',
    x: -1162,
    z: 495,
    rotY: -Math.PI * 0.5,
    visDist: 440,
    colliders: [
      { lx: -9.2, lz: -16.5, hw: 3.3, hd: 1.2, topY: 7.5 },   // South wing wall
      { lx: 9.8, lz: -16.5, hw: 3.8, hd: 1.2, topY: 12.0 },   // Tall North slanted wing wall
      { lx: -4.5, lz: -16.5, hw: 0.48, hd: 0.48, topY: 5.5 }, // Gate inner column left
      { lx: 4.5, lz: -16.5, hw: 0.48, hd: 0.48, topY: 5.5 },  // Gate inner column right
      { lx: 0.0, lz: -4.5, hw: 2.9, hd: 2.9, topY: 6.5 },     // Adamya Bangla Pedestal
      { lx: 0.0, lz: 14.5, hw: 17.2, hd: 7.2, topY: 11.5 },   // 3-Story Academic Building
    ],
    groundBoxes: [
      { minX: -1188, maxX: -1136, minZ: 472, maxZ: 518, y: 0.16 },
    ],
  });

  // 8b. Gollamari Twin Parabolic Steel Arch Bridge over Mayur Canal (-1077.5, 290, aligned with Zero Point-Gollamari Hwy!)
  registerGLBHub({
    name: 'GollamariTwinArchBridge_3D',
    url: './assets/gollamari_bridge.glb',
    x: -1077.5,
    z: 290.0,
    rotY: Math.atan2(-25.0, 130.0),
    visDist: 440,
    colliders: [
      { lx: -8.45, lz: 0.0, hw: 0.35, hd: 21.0, topY: 3.0 }, // West parapet
      { lx: 8.45, lz: 0.0, hw: 0.35, hd: 21.0, topY: 3.0 },  // East parapet
      { lx: 0.0, lz: 0.0, hw: 1.05, hd: 21.0, topY: 2.0 },   // Center median barrier between twin arches
    ],
    groundBoxes: [
      { minX: -1092, maxX: -1063, minZ: 268, maxZ: 312, y: 0.06 },
    ],
  });

  // 9. Sonadanga Inter-District Bus Terminal (-1174, -565, faces +X toward M.A. Bari Rd)
  registerGLBHub({
    name: 'SonadangaBusTerminal_3D',
    url: './assets/sonadanga_bus_terminal.glb',
    x: -1174,
    z: -565,
    rotY: -Math.PI * 0.5,
    visDist: 440,
    colliders: [
      { lx: -6.0, lz: 8.0, hw: 13.1, hd: 5.6, topY: 11.0 },  // Main off-white terminal hall
      { lx: 13.8, lz: 5.5, hw: 6.1, hd: 8.1, topY: 8.0 },    // Red-brick ticket counter wing
    ],
    groundBoxes: [
      { minX: -1198, maxX: -1150, minZ: -590, maxZ: -540, y: 0.12 },
    ],
  });

  // 10. Two Illuminated Overhead Express Highway Gantries (Rupsha Expressway -> Zero Point)
  const gantryTexCanvas = document.createElement('canvas');
  gantryTexCanvas.width = 1024;
  gantryTexCanvas.height = 256;
  const gCtx = gantryTexCanvas.getContext('2d');
  gCtx.fillStyle = '#065f46';
  gCtx.fillRect(0, 0, 1024, 256);
  gCtx.strokeStyle = '#ffffff';
  gCtx.lineWidth = 10;
  gCtx.strokeRect(8, 8, 1008, 240);
  gCtx.fillStyle = '#fde047';
  gCtx.fillRect(16, 16, 10, 224);
  gCtx.fillRect(998, 16, 10, 224);
  gCtx.fillStyle = '#ffffff';
  gCtx.textAlign = 'center';
  gCtx.font = 'bold 44px "Noto Sans Bengali", sans-serif';
  gCtx.fillText('◄ জিরো পয়েন্ট · ভার্সিটি    |    রূপসা সেতু · মোংলা ►', 512, 114);
  gCtx.fillStyle = '#fde047';
  gCtx.font = 'bold 26px "Manrope", sans-serif';
  gCtx.fillText('KHULNA CITY BYPASS · 4-LANE BRICK-MEDIAN EXPRESSWAY', 512, 185);
  const gantryTex = new THREE.CanvasTexture(gantryTexCanvas);
  gantryTex.colorSpace = THREE.SRGBColorSpace;
  const gantrySignMat = new THREE.MeshStandardMaterial({
    map: gantryTex,
    emissive: 0xffffff,
    emissiveMap: gantryTex,
    emissiveIntensity: 0.42,
    roughness: 0.34,
  });
  emissiveMats.push(gantrySignMat);
  gantrySignMat.userData._baseEmissive = 0.42;
  const gantrySteelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.38, metalness: 0.78 });
  const gantryNodes = [];
  for (const [gx, gz] of [[640, 765], [-460, 770]]) {
    const gg = new THREE.Group();
    gg.position.set(gx, 0, gz);
    const colGeo = new THREE.CylinderGeometry(0.24, 0.30, 6.8, 10);
    for (const sideZ of [-10.0, 10.0]) {
      const colMesh = new THREE.Mesh(colGeo, gantrySteelMat);
      colMesh.position.set(0, 3.4, sideZ);
      gg.add(colMesh);
    }
    const truss = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 21.0), gantrySteelMat);
    truss.position.set(0, 6.65, 0);
    gg.add(truss);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.25, 13.5), gantrySignMat);
    board.position.set(0, 5.75, 0);
    gg.add(board);
    root.add(gg);
    gantryNodes.push({ gg, gx, gz });
  }

  function syncVisibility(playerPos) {
    if (!playerPos) return;
    for (let i = 0; i < hubs.length; i++) {
      const h = hubs[i];
      const dx = playerPos.x - h.x;
      const dz = playerPos.z - h.z;
      const vis = dx * dx + dz * dz <= h.visDistSq;
      if (h.group.visible !== vis) h.group.visible = vis;
      if (h === shibHub && shibGroup.visible !== vis) shibGroup.visible = vis;
      if (h === zeroPointHub && zpGroup.visible !== vis) zpGroup.visible = vis;
      if (vis && !h.loaded && !h.loading) {
        loadHub(h);
      }
    }
    for (let i = 0; i < gantryNodes.length; i++) {
      const g = gantryNodes[i];
      const dSq = (playerPos.x - g.gx) ** 2 + (playerPos.z - g.gz) ** 2;
      g.gg.visible = dSq <= 420 * 420;
    }
  }

  function applyCollisions(pos, radius, footY = 0) {
    if (!pos) return;
    for (let i = 0; i < hubs.length; i++) {
      const h = hubs[i];
      if (!h.group.visible) continue;
      const rng = h.colRange || 48;
      if (Math.abs(pos.x - h.x) > rng || Math.abs(pos.z - h.z) > rng) continue;
      for (let j = 0; j < h.colliders.length; j++) {
        const c = h.colliders[j];
        if (footY >= c.minY && footY < c.topY) {
          resolveCircleOBB(pos, radius, c.cx, c.cz, c.hw, c.hd, c.cosY, c.sinY);
        }
      }
      for (let j = 0; j < h.disks.length; j++) {
        const d = h.disks[j];
        if (footY < 4.0) resolveCircleDisk(pos, radius, d.cx, d.cz, d.r);
      }
      // Keep 2F corner balcony walkers cleanly inside curved 4-corner railings & away from inner 2F shop curve!
      if (h.name === 'KhulnaNewMarket_3D' && footY > 3.1 && footY < 4.9) {
        const lx = pos.x - h.x;
        const lz = pos.z - h.z;
        const ax = Math.abs(lx);
        const az = Math.abs(lz);
        if (ax > 34.0 && az > 28.0) {
          const dx = ax - 34.0;
          const dz = az - 28.0;
          const d = Math.hypot(dx, dz);
          const minR = 5.05 + radius;
          const maxR = 7.45 - radius;
          if (d > 1e-4 && d < minR) {
            const nx = (lx >= 0 ? 1 : -1) * (dx / d);
            const nz = (lz >= 0 ? 1 : -1) * (dz / d);
            pos.x = (lx >= 0 ? h.x + 34.0 : h.x - 34.0) + nx * minR;
            pos.z = (lz >= 0 ? h.z + 28.0 : h.z - 28.0) + nz * minR;
          } else if (d > maxR && d < 12.0) {
            const nx = (lx >= 0 ? 1 : -1) * (dx / d);
            const nz = (lz >= 0 ? 1 : -1) * (dz / d);
            pos.x = (lx >= 0 ? h.x + 34.0 : h.x - 34.0) + nx * maxR;
            pos.z = (lz >= 0 ? h.z + 28.0 : h.z - 28.0) + nz * maxR;
          }
        }
      }
    }
  }

  function getGroundHeight(pos) {
    if (!pos) return 0;
    const footY = typeof pos.y === 'number' ? pos.y - 1.68 : 0.0;
    const maxStep = 0.72;
    let bestY = 0;

    // Khulna New Market Walkable 4 Staircases + Continuous 2nd-Floor Gallery Ring + Baitun Noor Steps!
    const nmLx = pos.x - (-885.0);
    const nmLz = pos.z - (-1082.0);
    if (Math.abs(nmLx) <= 135 && Math.abs(nmLz) <= 125) {
      const tryNM = (yVal) => {
        if (yVal <= footY + maxStep && yVal > bestY) bestY = yVal;
      };
      // 1) 4 Wide Tiled Staircases (|lx| in [10..20], |lz| in [30.3..33.3]) rising 0.14m -> 3.70m!
      if (Math.abs(nmLx) >= 9.6 && Math.abs(nmLx) <= 20.4 && Math.abs(nmLz) >= 30.25 && Math.abs(nmLz) <= 33.35) {
        const t = THREE.MathUtils.clamp((Math.abs(nmLx) - 10.0) / 10.0, 0, 1);
        tryNM(0.14 + t * 3.56);
      }
      // 2) Staircase Top Landing Bridges (|lx| in [19.8..23.0], |lz| in [30.2..35.8])
      if (Math.abs(nmLx) >= 19.6 && Math.abs(nmLx) <= 23.2 && Math.abs(nmLz) >= 30.25 && Math.abs(nmLz) <= 35.8) {
        tryNM(3.70);
      }
      // 3) Continuous Walkable 2nd-Floor Ring Gallery Deck (y = 3.70m around all 4 straight wings + 4 rounded corners!)
      const onSNGallery = Math.abs(nmLx) <= 34.4 && Math.abs(nmLz) >= 32.55 && Math.abs(nmLz) <= 37.2;
      const onWEGallery = Math.abs(nmLz) <= 28.4 && Math.abs(nmLx) >= 38.55 && Math.abs(nmLx) <= 43.2;
      let onCornerGallery = false;
      if (Math.abs(nmLx) > 34.0 && Math.abs(nmLz) > 28.0) {
        const rC = Math.hypot(Math.abs(nmLx) - 34.0, Math.abs(nmLz) - 28.0);
        if (rC >= 4.55 && rC <= 8.95) onCornerGallery = true;
      }
      if (onSNGallery || onWEGallery || onCornerGallery) {
        tryNM(3.70);
      }
      // 4) Baitun Noor Mosque Monumental West Entrance Staircase (lx in [91..98.2], lz in [21.5..39.5])
      if (nmLx >= 91.0 && nmLx <= 98.4 && nmLz >= 21.5 && nmLz <= 39.5) {
        const st = THREE.MathUtils.clamp((nmLx - 91.2) / 6.6, 0, 1);
        tryNM(0.16 + st * 2.54);
      }
    }

    for (let i = 0; i < hubs.length; i++) {
      const h = hubs[i];
      if (!h.group.visible) continue;
      for (let j = 0; j < h.groundBoxes.length; j++) {
        const b = h.groundBoxes[j];
        if (pos.x >= b.minX && pos.x <= b.maxX && pos.z >= b.minZ && pos.z <= b.maxZ) {
          if (b.y > bestY) bestY = b.y;
        }
      }
    }
    return bestY;
  }

  function setNightFactor(nf = 0) {
    const boost = 1.0 + THREE.MathUtils.clamp(nf, 0, 1) * 1.45;
    for (let i = 0; i < emissiveMats.length; i++) {
      const m = emissiveMats[i];
      if (m.userData._baseEmissive !== undefined) {
        m.emissiveIntensity = m.userData._baseEmissive * boost;
      }
    }
  }

  return {
    root,
    syncVisibility,
    applyCollisions,
    getGroundHeight,
    setNightFactor,
    update(_t, playerPos) {
      if (playerPos) syncVisibility(playerPos);
    },
  };
}
