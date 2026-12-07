import * as THREE from 'three';
import { mergeStaticMeshes } from './scene-utils.js';

const _upAxis = new THREE.Vector3(0, 1, 0);
const _tmpAxis = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _baseQuat = new THREE.Quaternion();
const _worldPos = new THREE.Vector3();

/**
 * Merges static child meshes inside a single movable prop group (e.g. turning a
 * 12-mesh carved chair into 2 meshes) and marks `group.userData.noMerge = true`
 * so building-level static batching preserves this prop's live transform.
 */
export function prepareInteractivePropGroup(group) {
  try {
    mergeStaticMeshes(group, {
      skipPredicate: (o) => Boolean(o.userData?.noMerge),
    });
  } catch {}
  group.userData.noMerge = true;
  group.matrixAutoUpdate = true;
  group.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = false;
    }
  });
  return group;
}

/**
 * HOTEL ROYAL INTERNATIONAL — REAL-TIME INTERACTIVE PROP & FURNITURE PHYSICS ENGINE
 *
 * Simulates realistic physical behavior in Hotel Royal's local coordinate space:
 *  - Chairs, Barstools & Stanchions: slide & spin naturally on gentle walk contact;
 *    tip over, accelerate under gravity, bounce on marble tiles & skid when bumped hard / sprinted into!
 *  - Bellhop & Housekeeping Trolleys: roll smoothly along their wheel axis with steering yaw!
 *  - Swiss Gym Exercise Balls: 3D rolling quaternion, vertical hop & wall rebounds!
 *  - 9F Championship Billiards Balls: full 11-ball elastic break/scatter physics on felt rails!
 *  - Hinged Room Doors: spring-damped hinge swing when walked through!
 *  - Pedestal Oscillating Stand Fans: live oscillating head sweep + high-speed blade spin + topple!
 */
export function createHotelRoyalPhysicsEngine() {
  const props = [];
  const doors = [];
  const oscillatingFans = [];
  const billiardTables = [];
  const ambientHooks = [];
  let initialized = false;

  function registerProp(mesh, opts = {}) {
    if (!mesh) return mesh;
    prepareInteractivePropGroup(mesh);
    props.push({
      mesh,
      kind: opts.kind || 'chair', // 'chair' | 'trolley' | 'ball' | 'stanchion' | 'plant'
      radius: opts.radius ?? 0.31,
      height: opts.height ?? 0.95,
      mass: opts.mass ?? 1.0,
      canTopple: opts.canTopple ?? (opts.kind !== 'trolley' && opts.kind !== 'ball'),
      toppleSpeed: opts.toppleSpeed ?? 4.85,
      pivotOffset: opts.pivotOffset ?? 0.21,
      bounds: opts.bounds || null, // optional { minX, maxX, minZ, maxZ } in hotel-root local coords
      // Initialized lazily after full scene assembly so parent offsets are baked in:
      parentInvRotY: 0,
      floorY: 0,
      homeLocalPos: new THREE.Vector3(),
      homeRotY: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      yawVel: 0,
      tilt: 0,
      tiltVel: 0,
      tiltDirX: 1,
      tiltDirZ: 0,
      fallen: false,
      rollQuat: new THREE.Quaternion(),
    });
    return mesh;
  }

  function registerDoorPivot(pivotGroup, baseAngle = -1.22, openSign = 1) {
    if (!pivotGroup) return;
    prepareInteractivePropGroup(pivotGroup);
    doors.push({
      pivot: pivotGroup,
      openSign,
      baseAngle,
      angle: baseAngle,
      angVel: 0,
      hingeRootX: 0,
      hingeRootY: 0,
      hingeRootZ: 0,
      parentRotY: 0,
    });
  }

  function registerOscillatingFan(headGroup, bladeGroup) {
    if (headGroup) {
      headGroup.userData.noMerge = true;
      headGroup.matrixAutoUpdate = true;
    }
    if (bladeGroup) {
      prepareInteractivePropGroup(bladeGroup);
    }
    oscillatingFans.push({ headGroup, bladeGroup, phase: Math.random() * Math.PI * 2 });
  }

  function registerBilliardsTable(tableGroup, balls, tableLocalCenter) {
    for (const b of balls) {
      b.mesh.userData.noMerge = true;
      b.mesh.matrixAutoUpdate = true;
    }
    billiardTables.push({
      tableGroup,
      balls,
      localCenter: tableLocalCenter, // { x, z } inside tableGroup
      rootX: 0,
      rootY: 0,
      rootZ: 0,
      cooldown: 0,
    });
  }

  function registerAmbient(fn) {
    if (typeof fn === 'function') ambientHooks.push(fn);
  }

  function ensureInitialized(hotelRoot) {
    if (initialized || !hotelRoot) return;
    initialized = true;
    hotelRoot.updateWorldMatrix(true, true);
    const invHotel = hotelRoot.matrixWorld.clone().invert();

    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      p.homeLocalPos.copy(p.mesh.position);
      p.homeRotY = p.mesh.rotation.y;
      p.yaw = p.mesh.rotation.y;

      // Measure floorY & parent rotation relative to hotelRoot
      _worldPos.setFromMatrixPosition(p.mesh.matrixWorld).applyMatrix4(invHotel);
      p.floorY = _worldPos.y - (p.kind === 'ball' ? p.radius : 0);
      p.rootX = _worldPos.x;
      p.rootZ = _worldPos.z;
      p.homeRootX = _worldPos.x;
      p.homeRootZ = _worldPos.z;

      let cur = p.mesh.parent;
      let pRot = 0;
      while (cur && cur !== hotelRoot) {
        pRot += cur.rotation.y || 0;
        cur = cur.parent;
      }
      p.parentRotY = pRot;
    }

    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      _worldPos.setFromMatrixPosition(d.pivot.matrixWorld).applyMatrix4(invHotel);
      d.hingeRootX = _worldPos.x;
      d.hingeRootY = _worldPos.y;
      d.hingeRootZ = _worldPos.z;
      let cur = d.pivot.parent;
      let pRot = 0;
      while (cur && cur !== hotelRoot) {
        pRot += cur.rotation.y || 0;
        cur = cur.parent;
      }
      d.parentRotY = pRot;
    }

    for (let i = 0; i < billiardTables.length; i++) {
      const bt = billiardTables[i];
      _worldPos.set(bt.localCenter.x, 0.883, bt.localCenter.z);
      bt.tableGroup.updateWorldMatrix(true, false);
      _worldPos.applyMatrix4(bt.tableGroup.matrixWorld).applyMatrix4(invHotel);
      bt.rootX = _worldPos.x;
      bt.rootY = _worldPos.y - 0.883;
      bt.rootZ = _worldPos.z;
    }
  }

  function syncPropMeshFromRootXZ(p) {
    const dxRoot = p.rootX - p.homeRootX;
    const dzRoot = p.rootZ - p.homeRootZ;
    const c = Math.cos(-p.parentRotY);
    const s = Math.sin(-p.parentRotY);
    const lx = dxRoot * c - dzRoot * s;
    const lz = dxRoot * s + dzRoot * c;

    if (p.kind === 'ball') {
      p.mesh.position.set(p.homeLocalPos.x + lx, p.homeLocalPos.y + Math.max(0, p.vy_h || 0), p.homeLocalPos.z + lz);
      p.mesh.quaternion.copy(p.rollQuat);
      return;
    }

    // When a chair/stanchion tilts by `p.tilt`, shift horizontally & lift center slightly so bottom leg edge pivots on floor!
    const liftY = Math.sin(p.tilt) * p.pivotOffset * 0.85;
    const tipShift = (1 - Math.cos(p.tilt)) * p.pivotOffset;
    const sxRoot = p.tiltDirX * tipShift;
    const szRoot = p.tiltDirZ * tipShift;
    const slx = sxRoot * c - szRoot * s;
    const slz = sxRoot * s + szRoot * c;

    p.mesh.position.set(p.homeLocalPos.x + lx + slx, p.homeLocalPos.y + liftY, p.homeLocalPos.z + lz + slz);

    _baseQuat.setFromAxisAngle(_upAxis, p.yaw);
    if (p.tilt > 0.001) {
      // Axis in parent-local XZ perpendicular to tiltDir
      const dirLocalX = p.tiltDirX * c - p.tiltDirZ * s;
      const dirLocalZ = p.tiltDirX * s + p.tiltDirZ * c;
      _tmpAxis.set(dirLocalZ, 0, -dirLocalX);
      if (_tmpAxis.lengthSq() > 1e-6) {
        _tmpAxis.normalize();
        _tmpQuat.setFromAxisAngle(_tmpAxis, -p.tilt);
        p.mesh.quaternion.copy(_tmpQuat).multiply(_baseQuat);
      } else {
        p.mesh.quaternion.copy(_baseQuat);
      }
    } else {
      p.mesh.quaternion.copy(_baseQuat);
    }
  }

  function clampToRoomBounds(p) {
    if (p.bounds) {
      if (p.rootX < p.bounds.minX) { p.rootX = p.bounds.minX; p.vx = Math.abs(p.vx) * 0.55; }
      if (p.rootX > p.bounds.maxX) { p.rootX = p.bounds.maxX; p.vx = -Math.abs(p.vx) * 0.55; }
      if (p.rootZ < p.bounds.minZ) { p.rootZ = p.bounds.minZ; p.vz = Math.abs(p.vz) * 0.55; }
      if (p.rootZ > p.bounds.maxZ) { p.rootZ = p.bounds.maxZ; p.vz = -Math.abs(p.vz) * 0.55; }
      return;
    }
    // Keep Podium vs Tower props safely inside exterior walls / glass
    if (p.floorY < 11.9 && p.homeRootZ > -9.7) {
      if (p.rootZ < -9.35) { p.rootZ = -9.35; p.vz = Math.abs(p.vz) * 0.4; }
      if (p.rootZ > 0) {
        const r = Math.hypot(p.rootX, p.rootZ);
        const maxR = (p.floorY > 3.5 && p.floorY < 6.5 && p.rootX > -6.0 && p.rootX < 1.6) ? 14.05 : 11.35;
        if (r > maxR) {
          const k = maxR / r;
          p.rootX *= k;
          p.rootZ *= k;
          p.vx *= -0.35;
          p.vz *= -0.35;
        }
      } else {
        p.rootX = THREE.MathUtils.clamp(p.rootX, -11.55, 11.55);
      }
    } else if (p.homeRootZ <= -9.7) {
      if (p.homeRootX < -16.15) {
        p.rootX = THREE.MathUtils.clamp(p.rootX, -17.45, -16.35);
      } else {
        p.rootX = THREE.MathUtils.clamp(p.rootX, -15.75, 5.35);
      }
      p.rootZ = THREE.MathUtils.clamp(p.rootZ, -27.35, -10.15);
    }
  }

  function applyImpulseToProp(p, impX, impZ, hitOffsetX = 0, hitOffsetZ = 0, impactSpeed = 2.5) {
    const invM = 1.0 / Math.max(0.35, p.mass);
    const mag = Math.hypot(impX, impZ);
    if (mag < 1e-5) return;
    const nx = impX / mag;
    const nz = impZ / mag;

    if (p.kind === 'trolley') {
      // Wheeled carts roll predominantly along their forward axis with smooth caster steering!
      const worldYaw = p.parentRotY + p.yaw;
      const fx = Math.sin(worldYaw);
      const fz = Math.cos(worldYaw);
      const targetSpeed = Math.min(3.8, mag * invM * 0.95);
      const curAlong = p.vx * nx + p.vz * nz;
      const addSpeed = Math.max(0, targetSpeed - curAlong);
      const fwdDot = nx * fx + nz * fz;
      p.vx += (fx * fwdDot * 0.80 + nx * 0.25) * addSpeed;
      p.vz += (fz * fwdDot * 0.80 + nz * 0.25) * addSpeed;
      const torque = hitOffsetX * nz - hitOffsetZ * nx;
      p.yawVel = THREE.MathUtils.clamp(p.yawVel + torque * addSpeed * 1.8, -3.5, 3.5);
      return;
    }

    const maxPropSpeed = p.kind === 'ball' ? 5.6 : 4.4;
    const targetSpeed = Math.min(maxPropSpeed, mag * invM);
    const curAlong = p.vx * nx + p.vz * nz;
    const addSpeed = Math.max(0, targetSpeed - curAlong);
    p.vx += nx * addSpeed;
    p.vz += nz * addSpeed;

    if (p.kind === 'ball') {
      if (addSpeed > 0.35) {
        p.vy = Math.min(2.4, Math.max(p.vy || 0, Math.min(1.4, impactSpeed * 0.26)));
      }
      return;
    }

    if (addSpeed > 0.15) {
      const torque = hitOffsetX * (nz * addSpeed) - hitOffsetZ * (nx * addSpeed);
      p.yawVel = THREE.MathUtils.clamp(
        p.yawVel + (torque * 4.6 + (Math.random() - 0.5) * 0.45) * invM,
        -5.2,
        5.2,
      );
    }

    if (p.canTopple) {
      if (!p.fallen && impactSpeed >= p.toppleSpeed) {
        p.tiltDirX = nx;
        p.tiltDirZ = nz;
        p.tilt = Math.max(p.tilt, 0.38);
        p.tiltVel = Math.max(p.tiltVel, 3.0 + Math.min(impactSpeed, 8.0) * 0.42);
      } else if (!p.fallen && impactSpeed >= 1.5 && addSpeed > 0.25) {
        // Subtle realistic rock/wobble when brushed at normal walking speed (settles back upright!)
        p.tiltDirX = nx;
        p.tiltDirZ = nz;
        p.tilt = Math.min(0.20, Math.max(p.tilt, 0.06));
        p.tiltVel = Math.min(1.20, Math.max(p.tiltVel, 0.85));
      }
    }
  }

  function triggerBilliardsBreak(bt, dirX = 1, dirZ = 0.08) {
    if (!bt || bt.balls.length === 0) return;
    const cue = bt.balls[0];
    // If cue ball was pocketed or far out of position, re-spot on head string
    if (!cue.mesh.visible) {
      cue.mesh.visible = true;
      cue.lx = bt.localCenter.x - 0.68;
      cue.lz = bt.localCenter.z;
    }
    // Aim from cue ball toward center of racked balls (or push direction)
    let tx = (bt.localCenter.x + 0.58) - cue.lx;
    let tz = bt.localCenter.z - cue.lz;
    const d = Math.hypot(tx, tz);
    if (d > 0.25) {
      tx /= d;
      tz /= d;
    } else {
      const dl = Math.max(1e-4, Math.hypot(dirX, dirZ));
      tx = dirX / dl;
      tz = dirZ / dl;
    }
    cue.vx = tx * 4.8 + (Math.random() - 0.5) * 0.22;
    cue.vz = tz * 4.8 + (Math.random() - 0.5) * 0.22;
    bt.cooldown = 2.2;
  }

  function resetAllProps() {
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      p.rootX = p.homeRootX;
      p.rootZ = p.homeRootZ;
      p.vx = p.vy = p.vz = 0;
      p.vy_h = 0;
      p.yaw = p.homeRotY;
      p.yawVel = 0;
      p.tilt = 0;
      p.tiltVel = 0;
      p.fallen = false;
      p.rollQuat.identity();
      p.mesh.position.copy(p.homeLocalPos);
      p.mesh.rotation.set(0, p.homeRotY, 0);
    }
    for (let i = 0; i < billiardTables.length; i++) {
      const bt = billiardTables[i];
      for (const b of bt.balls) {
        b.lx = b.homeX;
        b.lz = b.homeZ;
        b.vx = b.vz = 0;
        b.mesh.visible = true;
        b.mesh.position.set(b.lx, 0.883, b.lz);
      }
    }
  }

  function raycastInteract(raycaster, hotelRoot, sprintBoost = true) {
    ensureInitialized(hotelRoot);
    // Check billiards tables first
    for (const bt of billiardTables) {
      const hits = raycaster.intersectObject(bt.tableGroup, true);
      if (hits.length > 0) {
        triggerBilliardsBreak(bt, raycaster.ray.direction.x, raycaster.ray.direction.z);
        return 'billiards';
      }
    }
    let bestProp = null;
    let bestDist = Infinity;
    let hitPoint = null;
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      const hits = raycaster.intersectObject(p.mesh, true);
      if (hits.length > 0 && hits[0].distance < bestDist) {
        bestDist = hits[0].distance;
        bestProp = p;
        hitPoint = hits[0].point;
      }
    }
    if (bestProp) {
      const invHotel = hotelRoot.matrixWorld.clone().invert();
      const rd = raycaster.ray.direction.clone().transformDirection(invHotel);
      const len = Math.max(1e-4, Math.hypot(rd.x, rd.z));
      const nx = rd.x / len;
      const nz = rd.z / len;
      const hp = hitPoint ? hitPoint.clone().applyMatrix4(invHotel) : null;
      const highBackHit = Boolean(hp && bestProp.canTopple && (hp.y - bestProp.floorY) > 0.66);
      const speed = (sprintBoost || highBackHit) ? 5.6 : 3.05;
      const ox = hp ? (hp.x - bestProp.rootX) : 0.12;
      const oz = hp ? (hp.z - bestProp.rootZ) : 0.08;
      applyImpulseToProp(bestProp, nx * (speed * 0.86), nz * (speed * 0.86), ox, oz, speed);
      return bestProp.kind;
    }
    return null;
  }

  function update(dt, time, hotelRoot, playerLocal) {
    if (!hotelRoot) return;
    ensureInitialized(hotelRoot);
    const stepDt = Math.min(Math.max(dt, 0.001), 0.045);

    // 1) Oscillating Pedestal Stand Fans (smooth ±40° sweep + spinning blades when upright!)
    for (let i = 0; i < oscillatingFans.length; i++) {
      const f = oscillatingFans[i];
      if (f.headGroup) {
        f.headGroup.rotation.y = Math.sin(time * 1.35 + f.phase) * 0.68;
      }
      if (f.bladeGroup) {
        f.bladeGroup.rotation.z = time * 22.0;
      }
    }

    // 1B) Lightweight Live Ambient Animations (4F pool water ripples, bobbing float ring, 10F fire-pit flames!)
    for (let i = 0; i < ambientHooks.length; i++) {
      ambientHooks[i](time, stepDt);
    }

    const hasPlayer = Boolean(playerLocal && Number.isFinite(playerLocal.lx));
    const px = hasPlayer ? playerLocal.lx : 9999;
    const pz = hasPlayer ? playerLocal.lz : 9999;
    const footY = hasPlayer ? playerLocal.footY : -999;
    const pvx = hasPlayer ? (playerLocal.vx || 0) : 0;
    const pvz = hasPlayer ? (playerLocal.vz || 0) : 0;
    const pSpeed = Math.hypot(pvx, pvz);
    const pRadius = playerLocal?.radius ?? 0.38;

    // 2) Active Floor Prop Collisions & Rigid-Body Topple/Slide/Roll Integration
    const activeProps = [];
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      const nearFloor = hasPlayer && Math.abs(p.floorY - footY) < 2.25;
      const isMoving = (
        Math.abs(p.vx) > 0.008 ||
        Math.abs(p.vz) > 0.008 ||
        Math.abs(p.yawVel) > 0.008 ||
        Math.abs(p.tiltVel) > 0.008 ||
        (p.tilt > 0.005 && !p.fallen) ||
        (p.vy_h || 0) > 0.004
      );
      if (!nearFloor && !isMoving) continue;
      activeProps.push(p);

      // Player-to-Prop Contact!
      if (nearFloor) {
        const dx = p.rootX - px;
        const dz = p.rootZ - pz;
        const dist = Math.hypot(dx, dz);
        const effR = p.fallen ? p.radius * 1.25 : p.radius;
        const minDist = pRadius + effR;
        if (dist < minDist && dist > 1e-5) {
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = minDist - dist;
          // Push prop smoothly out of player capsule
          p.rootX += nx * overlap * 0.92;
          p.rootZ += nz * overlap * 0.92;

          const approach = Math.max(0, pvx * nx + pvz * nz);
          const desiredSpeed = p.kind === 'ball'
            ? Math.max(overlap * 4.5, approach * 1.22)
            : Math.max(Math.min(1.8, overlap * 4.2), approach * (pSpeed >= p.toppleSpeed ? 0.62 : 0.88));
          const hitOffX = -nx * p.radius + (pvz * 0.025);
          const hitOffZ = -nz * p.radius - (pvx * 0.025);
          applyImpulseToProp(p, nx * desiredSpeed * p.mass, nz * desiredSpeed * p.mass, hitOffX, hitOffZ, pSpeed);
        }
      }
    }

    // Prop-to-Prop Domino Collisions on Active Floor!
    for (let i = 0; i < activeProps.length; i++) {
      const a = activeProps[i];
      for (let j = i + 1; j < activeProps.length; j++) {
        const b = activeProps[j];
        if (Math.abs(a.floorY - b.floorY) > 0.9) continue;
        const dx = b.rootX - a.rootX;
        const dz = b.rootZ - a.rootZ;
        const minD = a.radius + b.radius;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD && dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const nx = dx / d;
          const nz = dz / d;
          const pen = (minD - d) * 0.5;
          a.rootX -= nx * pen;
          a.rootZ -= nz * pen;
          b.rootX += nx * pen;
          b.rootZ += nz * pen;

          const rvx = a.vx - b.vx;
          const rvz = a.vz - b.vz;
          const sepVel = rvx * nx + rvz * nz;
          if (sepVel > 0) {
            const imp = sepVel * 0.72;
            a.vx -= nx * imp * 0.5;
            a.vz -= nz * imp * 0.5;
            applyImpulseToProp(b, nx * imp * 0.85, nz * imp * 0.85, -nx * 0.15, -nz * 0.15, sepVel * 0.95);
          }
        }
      }
    }

    // Integrate Velocities, Floor Friction, Ball Rolling & Chair Gravity Topple!
    for (let i = 0; i < activeProps.length; i++) {
      const p = activeProps[i];
      const prevX = p.rootX;
      const prevZ = p.rootZ;
      p.rootX += p.vx * stepDt;
      p.rootZ += p.vz * stepDt;
      clampToRoomBounds(p);

      const drag = p.kind === 'ball' ? 1.65 : (p.kind === 'trolley' ? 2.9 : (p.fallen ? 7.6 : 6.8));
      const damp = Math.exp(-drag * stepDt);
      p.vx *= damp;
      p.vz *= damp;
      if (Math.hypot(p.vx, p.vz) < 0.01) { p.vx = 0; p.vz = 0; }

      if (p.kind === 'ball') {
        const moveX = p.rootX - prevX;
        const moveZ = p.rootZ - prevZ;
        const dist = Math.hypot(moveX, moveZ);
        if (dist > 1e-5) {
          const c = Math.cos(-p.parentRotY);
          const s = Math.sin(-p.parentRotY);
          const lx = moveX * c - moveZ * s;
          const lz = moveX * s + moveZ * c;
          _tmpAxis.set(lz, 0, -lx).normalize();
          _tmpQuat.setFromAxisAngle(_tmpAxis, dist / p.radius);
          p.rollQuat.premultiply(_tmpQuat).normalize();
        }
        if ((p.vy || 0) !== 0 || (p.vy_h || 0) > 0) {
          p.vy = (p.vy || 0) - 9.8 * stepDt;
          p.vy_h = (p.vy_h || 0) + p.vy * stepDt;
          if (p.vy_h <= 0) {
            p.vy_h = 0;
            p.vy = Math.abs(p.vy) > 0.45 ? -p.vy * 0.56 : 0;
          }
        }
      } else {
        p.yaw += p.yawVel * stepDt;
        p.yawVel *= Math.exp(-6.2 * stepDt);
        if (Math.abs(p.yawVel) < 0.01) p.yawVel = 0;

        if (p.canTopple && (p.tilt > 0.001 || Math.abs(p.tiltVel) > 0.001)) {
          // Below 0.34 rad (~19°) chair rocks & rights itself; past 0.34 rad gravity tips it all the way to the floor (1.49 rad)!
          const tipPoint = 0.34;
          if (p.tilt < tipPoint && !p.fallen) {
            p.tiltVel -= 14.0 * Math.sin(p.tilt) * stepDt;
            p.tiltVel *= Math.exp(-3.5 * stepDt);
          } else {
            p.tiltVel += 16.5 * Math.sin(Math.max(0.22, p.tilt)) * stepDt;
          }
          p.tilt += p.tiltVel * stepDt;
          if (p.tilt <= 0) {
            p.tilt = 0;
            p.tiltVel = Math.abs(p.tiltVel) > 0.5 ? -p.tiltVel * 0.22 : 0;
          } else if (p.tilt >= 1.49) {
            p.tilt = 1.49;
            p.fallen = true;
            if (p.tiltVel > 0.55) {
              p.tiltVel = -p.tiltVel * 0.26; // Realistic clatter bounce on tile floor!
            } else {
              p.tiltVel = 0;
            }
          }
        }
      }

      syncPropMeshFromRootXZ(p);
    }

    // 3) Hinged Hotel Doors (swing dynamically when walked into, settle gently!)
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      const nearDoor = hasPlayer && Math.abs(footY - d.hingeRootY) < 2.2 && Math.hypot(px - d.hingeRootX, pz - d.hingeRootZ) < 1.55;
      if (nearDoor && pSpeed > 0.25) {
        const worldLeafYaw = d.parentRotY + d.angle;
        // Door leaf extends +0.88 along local +X of pivot
        const midX = d.hingeRootX + Math.cos(worldLeafYaw) * 0.48;
        const midZ = d.hingeRootZ - Math.sin(worldLeafYaw) * 0.48;
        const dist = Math.hypot(px - midX, pz - midZ);
        if (dist < pRadius + 0.34) {
          const cross = (midX - d.hingeRootX) * pvz - (midZ - d.hingeRootZ) * pvx;
          d.angVel -= cross * 2.8 * stepDt * 18.0;
        }
      }
      if (Math.abs(d.angVel) > 0.002 || Math.abs(d.angle - d.baseAngle) > 0.004) {
        // Gentle spring toward natural open rest angle
        d.angVel += (d.baseAngle - d.angle) * 2.2 * stepDt;
        d.angVel *= Math.exp(-4.5 * stepDt);
        d.angle = THREE.MathUtils.clamp(d.angle + d.angVel * stepDt, -2.05, 2.05);
        d.pivot.rotation.y = d.angle;
      }
    }

    // 4) 9th-Floor Championship Billiards Table Elastic 11-Ball Simulation!
    for (let t = 0; t < billiardTables.length; t++) {
      const bt = billiardTables[t];
      if (bt.cooldown > 0) bt.cooldown = Math.max(0, bt.cooldown - stepDt);
      if (hasPlayer && Math.abs(footY - bt.rootY) < 2.2 && bt.cooldown <= 0) {
        const dTable = Math.hypot(px - bt.rootX, pz - bt.rootZ);
        if (dTable < 1.85 && pSpeed > 1.2) {
          triggerBilliardsBreak(bt, pvx, pvz);
        }
      }

      let anyBallMoving = false;
      const minBX = bt.localCenter.x - 1.20;
      const maxBX = bt.localCenter.x + 1.20;
      const minBZ = bt.localCenter.z - 0.59;
      const maxBZ = bt.localCenter.z + 0.59;
      const rBall = 0.028;

      for (let i = 0; i < bt.balls.length; i++) {
        const b = bt.balls[i];
        if (!b.mesh.visible) continue;
        if (Math.abs(b.vx) > 0.004 || Math.abs(b.vz) > 0.004) {
          anyBallMoving = true;
          b.lx += b.vx * stepDt;
          b.lz += b.vz * stepDt;
          const dampB = Math.exp(-0.92 * stepDt);
          b.vx *= dampB;
          b.vz *= dampB;

          // Check 6 Pockets!
          for (const [pkX, pkZ] of [
            [minBX - 0.03, minBZ - 0.03], [bt.localCenter.x, minBZ - 0.04], [maxBX + 0.03, minBZ - 0.03],
            [minBX - 0.03, maxBZ + 0.03], [bt.localCenter.x, maxBZ + 0.04], [maxBX + 0.03, maxBZ + 0.03],
          ]) {
            if (Math.hypot(b.lx - pkX, b.lz - pkZ) < 0.072) {
              b.vx = b.vz = 0;
              if (i === 0) {
                b.lx = bt.localCenter.x - 0.68;
                b.lz = bt.localCenter.z;
              } else {
                b.mesh.visible = false;
              }
              break;
            }
          }

          if (b.lx < minBX) { b.lx = minBX; b.vx = Math.abs(b.vx) * 0.86; }
          if (b.lx > maxBX) { b.lx = maxBX; b.vx = -Math.abs(b.vx) * 0.86; }
          if (b.lz < minBZ) { b.lz = minBZ; b.vz = Math.abs(b.vz) * 0.86; }
          if (b.lz > maxBZ) { b.lz = maxBZ; b.vz = -Math.abs(b.vz) * 0.86; }
          if (Math.hypot(b.vx, b.vz) < 0.012) { b.vx = 0; b.vz = 0; }
          b.mesh.position.set(b.lx, 0.883, b.lz);
        }
      }

      if (anyBallMoving) {
        for (let i = 0; i < bt.balls.length; i++) {
          const a = bt.balls[i];
          if (!a.mesh.visible) continue;
          for (let j = i + 1; j < bt.balls.length; j++) {
            const b = bt.balls[j];
            if (!b.mesh.visible) continue;
            const dx = b.lx - a.lx;
            const dz = b.lz - a.lz;
            const d = Math.hypot(dx, dz);
            if (d < rBall * 2 && d > 1e-5) {
              const nx = dx / d;
              const nz = dz / d;
              const pen = (rBall * 2 - d) * 0.52;
              a.lx -= nx * pen; a.lz -= nz * pen;
              b.lx += nx * pen; b.lz += nz * pen;
              const dv = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
              if (dv > 0) {
                const imp = dv * 0.94;
                a.vx -= nx * imp; a.vz -= nz * imp;
                b.vx += nx * imp; b.vz += nz * imp;
              }
              a.mesh.position.set(a.lx, 0.883, a.lz);
              b.mesh.position.set(b.lx, 0.883, b.lz);
            }
          }
        }
      }
    }
  }

  return {
    props,
    doors,
    oscillatingFans,
    billiardTables,
    registerProp,
    registerDoorPivot,
    registerOscillatingFan,
    registerBilliardsTable,
    registerAmbient,
    raycastInteract,
    resetAllProps,
    update,
  };
}
