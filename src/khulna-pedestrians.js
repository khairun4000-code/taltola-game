import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { createConfiguredGLTFLoader } from './gltf-loader.js';
import worldData from './data/khulna-world-data.json';

/**
 * KHULNA CITY GTA V-STYLE PEDESTRIAN NPC SYSTEM
 * - Loads 2 high-detail 4K rigged Bangladeshi NPC GLBs once (shared GPU geometry/textures via SkeletonUtils.clone)
 * - Places pedestrians naturally across distinct Khulna districts (never clustering identical faces together)
 * - Walks strictly along real 3D sidewalks (footpaths) and occasionally looks both ways & crosses across the road
 * - Full vehicle & player collision physics: light bump stagger (HitToBody) & high-speed car impact knockdown/launch (HitToHead/HitToBody + tumble + stand-up)
 */

const NPC_MODELS = {
  man: {
    url: './assets/npc-bd-man.glb?v=v1',
    label: 'Khulna Local Man',
  },
  woman: {
    url: './assets/npc-bd-woman.glb?v=v1',
    label: 'Khulna Local Woman',
  },
};

// Curated district roster — strictly alternating man/woman & well-separated across Khulna City
// so the player never sees duplicate faces clustered on the same block.
const PEDESTRIAN_ROUTES = [
  { id: 'ped_haji_mohsin', model: 'man', roadMatch: 'Haji Mohsin Road', tStart: 0.22, side: 1, dir: 1, speed: 1.28, scale: 1.00 },
  { id: 'ped_pti_ahsan', model: 'woman', roadMatch: 'Ahsan Ahmed Rd', tStart: 0.36, side: -1, dir: 1, speed: 1.20, scale: 1.00 },
  { id: 'ped_royal_kja', model: 'man', roadMatch: 'Khan Jahan Ali Road', minLen: 1000, tStart: 0.72, side: 1, dir: -1, speed: 1.34, scale: 1.02 },
  { id: 'ped_kda_ave', model: 'woman', roadMatch: 'KDA Avenue (Royal More', tStart: 0.42, side: 1, dir: 1, speed: 1.24, scale: 0.99 },
  { id: 'ped_satrasta_sb', model: 'man', roadMatch: 'Sher-e-Bangla Road', tStart: 0.30, side: -1, dir: 1, speed: 1.30, scale: 0.98 },
  { id: 'ped_kd_ghosh', model: 'woman', roadMatch: 'কেডি ঘোষ রোড', minLen: 400, tStart: 0.48, side: 1, dir: 1, speed: 1.18, scale: 1.01 },
  { id: 'ped_boro_maath', model: 'man', roadMatch: 'Boro Maath South Rd', tStart: 0.50, side: -1, dir: -1, speed: 1.26, scale: 1.01 },
  { id: 'ped_new_market', model: 'woman', roadMatch: 'New Market Road South', tStart: 0.35, side: 1, dir: 1, speed: 1.22, scale: 0.98 },
  { id: 'ped_shib_bari', model: 'man', roadMatch: 'KDA Avenue (Shanti Dham', tStart: 0.45, side: -1, dir: 1, speed: 1.32, scale: 1.00 },
  { id: 'ped_hadis_park', model: 'woman', roadMatch: 'Upper Jessore Road (Shib Bari', tStart: 0.65, side: 1, dir: -1, speed: 1.21, scale: 1.00 },
  { id: 'ped_gollamari_ku', model: 'man', roadMatch: 'Zero Point – Varsity', tStart: 0.52, side: 1, dir: 1, speed: 1.35, scale: 0.99 },
  { id: 'ped_rupsha_strand', model: 'woman', roadMatch: 'Rupsha Strand Road', minLen: 500, tStart: 0.40, side: -1, dir: 1, speed: 1.19, scale: 1.01 },
];

const ACTIVE_DRAW_DIST = 148;
const ACTIVE_DRAW_DIST_SQ = ACTIVE_DRAW_DIST * ACTIVE_DRAW_DIST;

function wrapAngle(a) {
  let d = a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
  g.addColorStop(0.55, 'rgba(0, 0, 0, 0.24)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function buildPolylinePath(road) {
  const pts = road.p || [];
  const segs = [];
  let totalLen = 0;
  for (let i = 0; i < pts.length - 2; i += 2) {
    const x0 = pts[i];
    const z0 = pts[i + 1];
    const x1 = pts[i + 2];
    const z1 = pts[i + 3];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.8) continue;
    const dx = (x1 - x0) / len;
    const dz = (z1 - z0) / len;
    segs.push({
      x0, z0, x1, z1, dx, dz,
      len,
      startDist: totalLen,
      endDist: totalLen + len,
    });
    totalLen += len;
  }
  const roadHalfW = (road.w || 6.0) * 0.5;
  const fpWidth = road.t <= 1 ? 2.15 : (road.t === 2 ? 1.75 : 1.40);
  // Matches exact 3D footpath centerline in khulna-city-roads.js (roadHalfW + CURB_W + fpWidth * 0.48)
  const swOffset = roadHalfW + 0.24 + fpWidth * 0.48;
  return { segs, totalLen, roadHalfW, swOffset, name: road.n || 'Khulna Road' };
}

function samplePathAtDist(path, dist, sideOffset) {
  const clamped = Math.max(0, Math.min(path.totalLen, dist));
  let seg = path.segs[path.segs.length - 1];
  for (let i = 0; i < path.segs.length; i++) {
    if (clamped <= path.segs[i].endDist) {
      seg = path.segs[i];
      break;
    }
  }
  const localT = seg.len > 1e-4 ? (clamped - seg.startDist) / seg.len : 0;
  const cx = seg.x0 + seg.dx * (localT * seg.len);
  const cz = seg.z0 + seg.dz * (localT * seg.len);
  // Outward unit normal matching khulna-city-roads.js: outX = -dz * side, outZ = dx * side
  const outX = -seg.dz;
  const outZ = seg.dx;
  return {
    x: cx + outX * sideOffset,
    z: cz + outZ * sideOffset,
    cx,
    cz,
    dirX: seg.dx,
    dirZ: seg.dz,
    outX,
    outZ,
  };
}

function playImpactThud(audioCtxRef, strength = 1.0) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.ctx) audioCtxRef.ctx = new AudioCtx();
    const ctx = audioCtxRef.ctx;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115 + Math.min(60, strength * 22), now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    gain.gain.setValueAtTime(Math.min(0.32, 0.14 + strength * 0.08), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  } catch {
    // Audio optional
  }
}

export function createKhulnaPedestrianSystem({ scene, computeGroundHeight }) {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'KhulnaPedestrianNPCSystem';
  scene.add(rootGroup);

  const shadowGeo = new THREE.PlaneGeometry(0.72, 0.72);
  shadowGeo.rotateX(-Math.PI * 0.5);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  const validRoads = (worldData.roads || []).filter(
    (r) => r.t <= 3 && r.p && r.p.length >= 4 && !(r.n || '').includes('Express Highway') && r.n !== 'Alia Madrasah Approach Road',
  );

  function findRoadForRoute(spec) {
    let best = null;
    let bestLen = 0;
    for (const r of validRoads) {
      if (!(r.n || '').includes(spec.roadMatch)) continue;
      let len = 0;
      for (let i = 0; i < r.p.length - 2; i += 2) {
        len += Math.hypot(r.p[i + 2] - r.p[i], r.p[i + 3] - r.p[i + 1]);
      }
      if (spec.minLen && len < spec.minLen) continue;
      if (len > bestLen) {
        best = r;
        bestLen = len;
      }
    }
    return best ? buildPolylinePath(best) : null;
  }

  const loadedAssets = { man: null, woman: null };
  const pedestrians = [];
  const audioCtxRef = { ctx: null };
  const _probeVec = new THREE.Vector3();

  // Build logical pedestrian records immediately; meshes attach as soon as each shared 4K GLB finishes loading
  for (let i = 0; i < PEDESTRIAN_ROUTES.length; i++) {
    const spec = PEDESTRIAN_ROUTES[i];
    const path = findRoadForRoute(spec);
    if (!path || path.totalLen < 25) continue;

    const startDist = Math.max(8, Math.min(path.totalLen - 8, path.totalLen * spec.tStart));
    const initPt = samplePathAtDist(path, startDist, spec.side * path.swOffset);
    const initGy = computeGroundHeight ? (computeGroundHeight(_probeVec.set(initPt.x, 2.0, initPt.z), true, 0) || 0) : 0;

    const holder = new THREE.Group();
    holder.name = `Pedestrian_${spec.id}`;
    holder.position.set(initPt.x, initGy, initPt.z);
    holder.visible = false;
    rootGroup.add(holder);

    const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
    shadowDisc.position.y = 0.018;
    holder.add(shadowDisc);

    pedestrians.push({
      id: spec.id,
      modelKey: spec.model,
      path,
      scale: spec.scale || 1.0,
      walkSpeed: spec.speed || 1.25,
      dist: startDist,
      dir: spec.dir || 1,
      side: spec.side || 1, // +1 or -1 footpath side
      curSideOffset: (spec.side || 1) * path.swOffset,
      targetSideOffset: (spec.side || 1) * path.swOffset,
      x: initPt.x,
      y: initGy,
      z: initPt.z,
      yaw: Math.atan2(initPt.dirX * (spec.dir || 1), initPt.dirZ * (spec.dir || 1)),
      state: 'walk', // 'walk' | 'idle_pause' | 'look_cross' | 'crossing' | 'stagger' | 'knockdown' | 'getup'
      stateTimer: 0,
      crossCooldown: 12 + (i * 5.3) % 18,
      idleCooldown: 18 + (i * 7.1) % 22,
      hitCooldown: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      fallPitch: 0,
      fallRoll: 0,
      targetFallPitch: 0,
      targetFallRoll: 0,
      holder,
      shadowDisc,
      meshRoot: null,
      mixer: null,
      actions: {},
      activeAction: null,
      activeActionName: '',
      ambientClip: 'IdleLook',
    });
  }

  function playPedAction(ped, name, fadeDur = 0.22, loopOnce = false, timeScale = 1.0) {
    if (!ped.mixer) return;
    const action = ped.actions[name] || ped.actions.Idle;
    if (!action) return;
    if (ped.activeActionName === name && !loopOnce) {
      action.timeScale = timeScale;
      return;
    }
    action.reset();
    action.setLoop(loopOnce ? THREE.LoopOnce : THREE.LoopRepeat, loopOnce ? 1 : Infinity);
    action.clampWhenFinished = loopOnce;
    action.timeScale = timeScale;
    action.enabled = true;
    action.setEffectiveWeight(1);
    if (ped.activeAction && ped.activeAction !== action) {
      ped.activeAction.crossFadeTo(action, fadeDur, false);
    }
    action.play();
    ped.activeAction = action;
    ped.activeActionName = name;
  }

  function attachModelToPedestrian(ped, asset) {
    if (ped.meshRoot || !asset) return;
    const clone = SkeletonUtils.clone(asset.scene);
    clone.scale.setScalar(ped.scale);
    clone.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = false;
      obj.receiveShadow = true;
      obj.frustumCulled = true;
    });

    const tiltGroup = new THREE.Group();
    tiltGroup.name = `${ped.id}_TiltRig`;
    tiltGroup.add(clone);
    ped.holder.add(tiltGroup);
    ped.meshRoot = tiltGroup;

    const mixer = new THREE.AnimationMixer(clone);
    ped.mixer = mixer;
    for (const clip of asset.animations) {
      ped.actions[clip.name] = mixer.clipAction(clip);
    }
    playPedAction(ped, 'Walk', 0.05, false, ped.walkSpeed / 1.25);
  }

  // Load both shared 4K GLBs asynchronously (off the startup LoadingManager)
  const loader = createConfiguredGLTFLoader(undefined);
  for (const [key, info] of Object.entries(NPC_MODELS)) {
    loader.load(
      info.url,
      (gltf) => {
        gltf.scene.traverse((obj) => {
          if (!obj.isMesh) return;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!m) continue;
            if ('metalness' in m) m.metalness = 0.0;
            if ('roughness' in m) m.roughness = 0.90;
            if ('envMapIntensity' in m) m.envMapIntensity = 0.45;
            if (m.map) {
              m.map.anisotropy = 16;
              m.map.minFilter = THREE.LinearMipmapLinearFilter;
              m.map.magFilter = THREE.LinearFilter;
              m.map.needsUpdate = true;
            }
            m.needsUpdate = true;
          }
        });
        loadedAssets[key] = gltf;
        for (const ped of pedestrians) {
          if (ped.modelKey === key) attachModelToPedestrian(ped, gltf);
        }
      },
      undefined,
      (err) => {
        console.warn(`Pedestrian GLB load warning (${key}):`, err);
      },
    );
  }

  function triggerVehicleOrBumpHit(ped, impactDirX, impactDirZ, impactSpeed, isCarHit) {
    ped.hitCooldown = isCarHit ? 1.35 : 1.0;
    const len = Math.hypot(impactDirX, impactDirZ) || 1;
    const nx = impactDirX / len;
    const nz = impactDirZ / len;
    // Face toward the impact source so the HitToBody / HitToHead recoil looks authentic
    ped.yaw = Math.atan2(-nx, -nz);

    if (isCarHit && impactSpeed >= 5.2) {
      // High-speed car impact: knockdown + arc launch + realistic tumble
      ped.state = 'knockdown';
      ped.stateTimer = 0;
      const pushSpd = Math.min(11.5, Math.max(4.5, impactSpeed * 0.72));
      ped.vx = nx * pushSpd;
      ped.vz = nz * pushSpd;
      ped.vy = Math.min(4.6, 1.85 + impactSpeed * 0.16);
      ped.targetFallPitch = -Math.PI * 0.46; // fall backwards onto pavement
      ped.targetFallRoll = (Math.random() - 0.5) * 0.45;
      const clip = impactSpeed >= 9.0 ? 'HitToHead' : 'HitToBody';
      playPedAction(ped, clip, 0.08, true, 1.15);
      playImpactThud(audioCtxRef, Math.min(2.5, impactSpeed * 0.18));
    } else {
      // Light car bump or player sprint shove: stagger reaction animation
      ped.state = 'stagger';
      ped.stateTimer = 0;
      const pushSpd = isCarHit ? Math.min(4.8, Math.max(2.0, impactSpeed * 0.65)) : 2.1;
      ped.vx = nx * pushSpd;
      ped.vz = nz * pushSpd;
      ped.vy = 0;
      ped.targetFallPitch = 0;
      ped.targetFallRoll = 0;
      const clip = isCarHit && Math.random() < 0.35 ? 'HitToHead' : 'HitToBody';
      playPedAction(ped, clip, 0.08, true, 1.05);
      playImpactThud(audioCtxRef, isCarHit ? 0.9 : 0.45);
    }
  }

  function hasFastCarApproaching(ped, cars) {
    if (!Array.isArray(cars)) return false;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      if (!c?.state?.pos) continue;
      const spd = Math.abs(c.state.speed || 0);
      if (spd < 3.0) continue;
      const dx = ped.x - c.state.pos.x;
      const dz = ped.z - c.state.pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > 26 * 26) continue;
      const fwdX = Math.sin(c.state.heading || 0) * Math.sign(c.state.speed || 1);
      const fwdZ = Math.cos(c.state.heading || 0) * Math.sign(c.state.speed || 1);
      if (dx * fwdX + dz * fwdZ > 0) return true;
    }
    return false;
  }

  function checkCollisions(ped, cars, playerPos, playerSpeed, playerDriving) {
    if (ped.hitCooldown > 0 || ped.state === 'knockdown') return;

    // 1. Check all active vehicles (player car + police Fortuner, etc.)
    if (Array.isArray(cars)) {
      for (let i = 0; i < cars.length; i++) {
        const car = cars[i];
        const st = car?.state;
        if (!st?.pos) continue;
        const dx = ped.x - st.pos.x;
        const dz = ped.z - st.pos.z;
        const halfL = st.halfLength || 2.35;
        const halfW = st.halfWidth || 1.02;
        const boundR = halfL + 1.0;
        if (dx * dx + dz * dz > boundR * boundR) continue;

        const h = st.heading || 0;
        const sinH = Math.sin(h);
        const cosH = Math.cos(h);
        // Project into vehicle local coordinates (localZ = forward, localX = right)
        const localZ = dx * sinH + dz * cosH;
        const localX = dx * cosH - dz * sinH;
        const padW = halfW + 0.34;
        const padL = halfL + 0.36;

        if (Math.abs(localX) <= padW && Math.abs(localZ) <= padL) {
          const carSpd = st.speed || 0;
          const absSpd = Math.abs(carSpd);
          if (absSpd >= 1.15) {
            const moveSign = carSpd >= 0 ? 1 : -1;
            // Combine vehicle forward velocity with outward bumper normal so ped clears the hood cleanly
            const sideSign = localX >= 0 ? 1 : -1;
            const impX = sinH * moveSign * 0.82 + cosH * sideSign * 0.45;
            const impZ = cosH * moveSign * 0.82 - sinH * sideSign * 0.45;
            triggerVehicleOrBumpHit(ped, impX, impZ, absSpd, true);
            return;
          }
          // Stationary car: gently sidestep around bumper
          const pushSign = localX >= 0 ? 1 : -1;
          ped.x += cosH * pushSign * 0.08;
          ped.z -= sinH * pushSign * 0.08;
        }
      }
    }

    // 2. Check on-foot player bumping / sprinting into pedestrian
    if (!playerDriving && playerPos && playerSpeed > 1.55) {
      const dx = ped.x - playerPos.x;
      const dz = ped.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.72 && dist > 0.01) {
        triggerVehicleOrBumpHit(ped, dx, dz, playerSpeed, false);
      }
    }
  }

  function update(dt, ctx = {}) {
    const safeDt = Math.min(0.05, Math.max(0.0001, dt || 0.016));
    const { inStudio = false, playerPos = null, playerSpeed = 0, playerCar = null, cars = [] } = ctx;

    if (inStudio || !playerPos) {
      rootGroup.visible = false;
      return;
    }
    rootGroup.visible = true;

    const px = playerPos.x;
    const pz = playerPos.z;
    const playerDriving = Boolean(playerCar);

    for (let i = 0; i < pedestrians.length; i++) {
      const ped = pedestrians[i];
      const dxP = ped.x - px;
      const dzP = ped.z - pz;
      const distSq = dxP * dxP + dzP * dzP;

      if (distSq > ACTIVE_DRAW_DIST_SQ) {
        if (ped.holder.visible) ped.holder.visible = false;
        continue;
      }

      if (!ped.holder.visible) ped.holder.visible = true;
      if (ped.hitCooldown > 0) ped.hitCooldown = Math.max(0, ped.hitCooldown - safeDt);

      // Run collision checks against nearby cars & sprinting player
      checkCollisions(ped, cars, playerPos, playerSpeed, playerDriving);

      const { path } = ped;
      let groundY = ped.y;
      if (computeGroundHeight) {
        groundY = computeGroundHeight(_probeVec.set(ped.x, ped.y + 1.8, ped.z), true, 0) || 0;
      }

      if (ped.state === 'knockdown') {
        ped.stateTimer += safeDt;
        // Horizontal drag + vertical arc gravity
        const drag = Math.exp(-safeDt * 3.4);
        ped.vx *= drag;
        ped.vz *= drag;
        ped.x += ped.vx * safeDt;
        ped.z += ped.vz * safeDt;

        ped.vy -= 18.0 * safeDt;
        ped.y += ped.vy * safeDt;
        const gNow = computeGroundHeight ? (computeGroundHeight(_probeVec.set(ped.x, ped.y + 2.0, ped.z), true, 0) || 0) : 0;
        if (ped.y <= gNow) {
          ped.y = gNow;
          if (ped.vy < -1.8) {
            ped.vy = -ped.vy * 0.22; // slight impact bounce
          } else {
            ped.vy = 0;
          }
        }
        groundY = gNow;

        // Smooth tumble tilt onto the pavement
        const tiltRate = Math.min(1, safeDt * 7.5);
        ped.fallPitch += (ped.targetFallPitch - ped.fallPitch) * tiltRate;
        ped.fallRoll += (ped.targetFallRoll - ped.fallRoll) * tiltRate;

        if (ped.stateTimer >= 3.1) {
          ped.state = 'getup';
          ped.stateTimer = 0;
          ped.vx = 0;
          ped.vz = 0;
          ped.vy = 0;
          playPedAction(ped, 'JumpDown', 0.25, true, 0.9);
        }
      } else if (ped.state === 'getup') {
        ped.stateTimer += safeDt;
        ped.y = groundY;
        const riseRate = Math.min(1, safeDt * 5.2);
        ped.fallPitch += (0 - ped.fallPitch) * riseRate;
        ped.fallRoll += (0 - ped.fallRoll) * riseRate;
        if (ped.stateTimer >= 1.15) {
          ped.fallPitch = 0;
          ped.fallRoll = 0;
          ped.state = 'walk';
          ped.stateTimer = 0;
          // Re-anchor smoothly to nearest footpath side
          ped.curSideOffset = ped.side * path.swOffset;
          playPedAction(ped, 'Walk', 0.25, false, ped.walkSpeed / 1.25);
        }
      } else if (ped.state === 'stagger') {
        ped.stateTimer += safeDt;
        const drag = Math.exp(-safeDt * 5.5);
        ped.vx *= drag;
        ped.vz *= drag;
        ped.x += ped.vx * safeDt;
        ped.z += ped.vz * safeDt;
        ped.y = computeGroundHeight ? (computeGroundHeight(_probeVec.set(ped.x, ped.y + 1.8, ped.z), true, 0) || 0) : 0;
        ped.fallPitch *= Math.max(0, 1 - safeDt * 8);
        ped.fallRoll *= Math.max(0, 1 - safeDt * 8);

        if (ped.stateTimer >= 1.65) {
          ped.vx = 0;
          ped.vz = 0;
          ped.state = 'walk';
          ped.stateTimer = 0;
          playPedAction(ped, 'Walk', 0.28, false, ped.walkSpeed / 1.25);
        }
      } else if (ped.state === 'idle_pause') {
        ped.stateTimer -= safeDt;
        ped.y = groundY;
        if (ped.stateTimer <= 0) {
          ped.state = 'walk';
          ped.idleCooldown = 22 + Math.random() * 24;
          playPedAction(ped, 'Walk', 0.25, false, ped.walkSpeed / 1.25);
        }
      } else if (ped.state === 'look_cross') {
        ped.stateTimer -= safeDt;
        ped.y = groundY;
        const sample = samplePathAtDist(path, ped.dist, ped.curSideOffset);
        // Face across the road toward the opposite footpath
        const acrossYaw = Math.atan2(-sample.outX * ped.side, -sample.outZ * ped.side);
        ped.yaw += wrapAngle(acrossYaw - ped.yaw) * Math.min(1, safeDt * 6.0);

        if (ped.stateTimer <= 0) {
          if (hasFastCarApproaching(ped, cars)) {
            // Wait a moment if a speeding car is right there
            ped.stateTimer = 0.7;
          } else {
            ped.state = 'crossing';
            ped.targetSideOffset = -ped.side * path.swOffset;
            playPedAction(ped, 'Walk', 0.20, false, (ped.walkSpeed * 1.15) / 1.25);
          }
        }
      } else if (ped.state === 'crossing') {
        const carNear = hasFastCarApproaching(ped, cars);
        const crossSpd = carNear ? 3.2 : (ped.walkSpeed * 1.15);
        playPedAction(ped, carNear ? 'Run' : 'Walk', 0.18, false, carNear ? 1.05 : (crossSpd / 1.25));

        const diff = ped.targetSideOffset - ped.curSideOffset;
        const step = Math.min(Math.abs(diff), crossSpd * safeDt);
        ped.curSideOffset += Math.sign(diff) * step;

        const pt = samplePathAtDist(path, ped.dist, ped.curSideOffset);
        const moveDx = pt.x - ped.x;
        const moveDz = pt.z - ped.z;
        if (Math.hypot(moveDx, moveDz) > 0.002) {
          const targetYaw = Math.atan2(moveDx, moveDz);
          ped.yaw += wrapAngle(targetYaw - ped.yaw) * Math.min(1, safeDt * 9.0);
        }
        ped.x = pt.x;
        ped.z = pt.z;
        ped.y = computeGroundHeight ? (computeGroundHeight(_probeVec.set(ped.x, ped.y + 1.8, ped.z), true, 0) || 0) : 0;

        if (Math.abs(ped.targetSideOffset - ped.curSideOffset) <= 0.05) {
          ped.side = -ped.side;
          ped.curSideOffset = ped.side * path.swOffset;
          ped.state = 'walk';
          ped.crossCooldown = 20 + Math.random() * 20;
          playPedAction(ped, 'Walk', 0.22, false, ped.walkSpeed / 1.25);
        }
      } else {
        // Normal sidewalk walking ('walk')
        ped.dist += ped.dir * ped.walkSpeed * safeDt;
        if (ped.dist >= path.totalLen - 6) {
          ped.dist = path.totalLen - 6;
          ped.dir = -1;
        } else if (ped.dist <= 6) {
          ped.dist = 6;
          ped.dir = 1;
        }

        // Gently pull back onto footpath centerline after any stagger/pushback
        const desiredOffset = ped.side * path.swOffset;
        ped.curSideOffset += (desiredOffset - ped.curSideOffset) * Math.min(1, safeDt * 3.0);

        const targetPt = samplePathAtDist(path, ped.dist, ped.curSideOffset);
        const dx = targetPt.x - ped.x;
        const dz = targetPt.z - ped.z;
        const dMove = Math.hypot(dx, dz);
        if (dMove > 0.004) {
          const maxStep = Math.max(ped.walkSpeed * 1.45, 2.2) * safeDt;
          const step = Math.min(dMove, maxStep);
          ped.x += (dx / dMove) * step;
          ped.z += (dz / dMove) * step;
          const targetYaw = Math.atan2(dx, dz);
          ped.yaw += wrapAngle(targetYaw - ped.yaw) * Math.min(1, safeDt * 6.5);
        }
        ped.y = computeGroundHeight ? (computeGroundHeight(_probeVec.set(ped.x, ped.y + 1.8, ped.z), true, 0) || 0) : 0;
        playPedAction(ped, 'Walk', 0.22, false, ped.walkSpeed / 1.25);

        // Occasional road crossing trigger
        ped.crossCooldown -= safeDt;
        if (ped.crossCooldown <= 0 && ped.dist > 14 && ped.dist < path.totalLen - 14) {
          ped.state = 'look_cross';
          ped.stateTimer = 0.85;
          playPedAction(ped, 'IdleLook', 0.22, false, 1.0);
        } else {
          // Occasional natural sidewalk idle (phone call / texting / looking around)
          ped.idleCooldown -= safeDt;
          if (ped.idleCooldown <= 0) {
            ped.state = 'idle_pause';
            ped.stateTimer = 2.4 + Math.random() * 2.8;
            const ambientChoices = ['IdleLook', 'PhoneCall', 'MobileGame', 'Pocket'];
            ped.ambientClip = ambientChoices[Math.floor(Math.random() * ambientChoices.length)];
            playPedAction(ped, ped.ambientClip, 0.25, false, 1.0);
          }
        }
      }

      // Sync 3D transform + animation mixer
      ped.holder.position.set(ped.x, ped.y, ped.z);
      ped.holder.rotation.y = ped.yaw;
      if (ped.meshRoot) {
        ped.meshRoot.rotation.x = ped.fallPitch;
        ped.meshRoot.rotation.z = ped.fallRoll;
        // Raise slightly along Y when lying flat on ground so back doesn't sink under asphalt
        const lieLift = Math.abs(Math.sin(ped.fallPitch)) * 0.14;
        ped.meshRoot.position.y = lieLift;
      }
      if (ped.shadowDisc) {
        ped.shadowDisc.position.y = Math.max(0.015, groundY - ped.y + 0.018);
      }
      if (ped.mixer) {
        ped.mixer.update(safeDt);
      }
    }
  }

  return {
    rootGroup,
    pedestrians,
    update,
  };
}
