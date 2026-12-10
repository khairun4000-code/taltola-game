import * as THREE from 'three';
import { mergeStaticMeshes, dedupeStaticMaterials } from './scene-utils.js';
import { buildHotelRoyalStandalone3D } from './hotel-royal-standalone.js';
import { createElevatorAudioSynth } from './hotel-royal-vertical.js';
import { createHotelDoorSystem } from './hotel-door-system.js';

/**
 * HOTEL ROYAL INTERNATIONAL KHULNA — IN-WORLD OPTIMIZED & WALKABLE INTEGRATION
 *
 * Replaces the legacy placeholder hotel at Royal More with the authentic
 * photorealistic 2026 Hotel Royal International (`hotel-royal-standalone.js` + `hotel-royal-furniture.js`):
 *  - 3-Story Curved Beige Podium (Reception Lobby, Sapphire Restaurant, Suites 301–303, Curved Roof Terrace)
 *  - Glossy Black ACP "HOTEL ROYAL" Entrance Canopy, Cascading Stone Fountain & HERLAN Showroom
 *  - Full Walkable 10-Story Rear Tower (Royal Grand Banquet, VIP Dining, Rentable Flats,
 *    6th Floor Presidential Suites 601/602, 10th Floor Royal Sky Lounge & Panoramic Rooftop)
 *  - Zero-Lag Performance Architecture:
 *      * Static geometry merged by material into 3 separate draw-call buckets (~18 exterior calls)
 *      * Automatic interior distance culling (10 stories of indoor furniture cost 0 draw calls from afar)
 *      * Zero global PointLights (uses emissive night boost + player indoorLight)
 *      * Quality-aware PBR maps (crisp 1.0x fast shaders on Low Smooth; full 16x aniso + clearcoat + PBR on Ultra 4K)
 */

export const HOTEL_ROYAL_ANCHOR = {
  x: -754.0,
  z: -310.8,
  rotY: 0.56, // Aligned 1:1 with B06/S03/S07 so curved podium & HERLAN (A-33) front KDA Avenue North & Royal Circle!
};

const { x: CX, z: CZ, rotY: ROT_Y } = HOTEL_ROYAL_ANCHOR;
const COS_R = Math.cos(ROT_Y);
const SIN_R = Math.sin(ROT_Y);

const TOWER_FLOORS = [0.25, 4.05, 7.85, 11.65, 15.05, 18.45, 21.85, 25.25, 28.65, 32.05, 35.45];

const LIFT_STOPS = [
  { code: 'GF', label: 'GF · Main Lobby, Boutique, ATM & Boardroom', y: 0.25 },
  { code: '2F', label: '2F · Sapphire Restaurant, Live Kitchen & Banquet', y: 4.05 },
  { code: '3F', label: '3F · Signature Rooms (Modhumoti · Bhairab)', y: 7.85 },
  { code: '4F', label: '4F · Fitness Gym & Open Terrace', y: 11.65 },
  { code: '5F', label: '5F · Royal Spa, Sauna, Salon & Suites', y: 15.05 },
  { code: '6F', label: '6F · Grand Executive Padma & Meghna', y: 18.45 },
  { code: '7F', label: '7F · Executive Business Center & Suites', y: 21.85 },
  { code: '8F', label: '8F · Prayer Hall (নামাজ কক্ষ) & Suites', y: 25.25 },
  { code: '9F', label: '9F · Presidential Billiards Club & Suites', y: 28.65 },
  { code: '10F', label: '10F · Royal Infinity Sky Lounge, Piano & Bar', y: 32.05 },
  { code: 'RF', label: 'RF · Rooftop Terrace, Utilities & View', y: 35.45 },
];

// Local elevator cabin & lobby coordinates (Car 1 centered at x = -10.2, z = -26.40 inside the 11-stop hollow shaft!)
const LIFT_LOCAL_X = -10.2;
const LIFT_LOCAL_Z = -26.40;
const PODIUM_LIFT_LOCAL_X = -6.4;
const PODIUM_LIFT_LOCAL_Z = -8.7;

export function hotelRoyalLocalToWorld(lx, ly, lz, out = new THREE.Vector3()) {
  out.set(
    CX + lx * COS_R + lz * SIN_R,
    ly,
    CZ - lx * SIN_R + lz * COS_R,
  );
  return out;
}

export function hotelRoyalWorldToLocalXZ(wx, wz) {
  const dx = wx - CX;
  const dz = wz - CZ;
  return {
    lx: dx * COS_R - dz * SIN_R,
    lz: dx * SIN_R + dz * COS_R,
  };
}

function resolveCircleAABBLocal(pt, r, minX, maxX, minZ, maxZ) {
  const cx = THREE.MathUtils.clamp(pt.lx, minX, maxX);
  const cz = THREE.MathUtils.clamp(pt.lz, minZ, maxZ);
  const dx = pt.lx - cx;
  const dz = pt.lz - cz;
  const dSq = dx * dx + dz * dz;
  if (dSq < r * r) {
    if (dSq < 1e-8) {
      const dL = Math.abs(pt.lx - minX);
      const dR = Math.abs(maxX - pt.lx);
      const dN = Math.abs(pt.lz - minZ);
      const dS = Math.abs(maxZ - pt.lz);
      const m = Math.min(dL, dR, dN, dS);
      if (m === dL) pt.lx = minX - r;
      else if (m === dR) pt.lx = maxX + r;
      else if (m === dN) pt.lz = minZ - r;
      else pt.lz = maxZ + r;
    } else {
      const d = Math.sqrt(dSq);
      pt.lx += (dx / d) * (r - d);
      pt.lz += (dz / d) * (r - d);
    }
    return true;
  }
  return false;
}

export function buildHotelRoyalWorld(parent, renderer = null) {
  const doorSystem = createHotelDoorSystem({ worldToLocalXZ: hotelRoyalWorldToLocalXZ });
  const hotel = buildHotelRoyalStandalone3D({ inWorld: true, doorSystem });
  const { root, exteriorG, interiorG, towerShellG, towerIntG, spinFans = [], interiorColliders = [], physics = null, elevatorSystem = null } = hotel;

  root.position.set(CX, 0, CZ);
  root.rotation.y = ROT_Y;
  root.updateMatrix();
  root.matrixAutoUpdate = false;
  parent.add(root);

  const allMats = [];
  const emissiveEntries = [];
  const reflectiveMats = [];
  const seenMats = new Set();
  const tmpBox = new THREE.Box3();
  const tmpSize = new THREE.Vector3();

  // Tag materials and shadow casters BEFORE static geometry merging
  root.updateMatrixWorld(true);
  const tagGroup = (grp, isExteriorShell) => {
    grp.traverse((obj) => {
      if (!obj.isMesh || !obj.material || obj.isReflector) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat || mat.isShaderMaterial || seenMats.has(mat)) continue;
        seenMats.add(mat);
        mat.userData._origNormalMap = mat.normalMap || null;
        mat.userData._origRoughnessMap = mat.roughnessMap || null;
        mat.userData._origClearcoat = mat.isMeshPhysicalMaterial ? (mat.clearcoat || 0) : 0;
        mat.userData._origEnvInt = typeof mat.envMapIntensity === 'number' ? mat.envMapIntensity : 0.85;
        allMats.push(mat);

        if (mat.isMeshPhysicalMaterial || (mat.metalness && mat.metalness > 0.15) || mat.roughness < 0.42) {
          reflectiveMats.push(mat);
        }

        if (mat.emissive && (mat.emissiveIntensity > 0.05 || mat.emissiveMap)) {
          const base = mat.emissiveIntensity || 0.35;
          const isSign = Boolean(mat.emissiveMap);
          // Subtle architectural concrete/wall emissives (base < 0.25 without emissiveMap) must never become bright HDR bloom walls at night
          const isSubtleWall = !isSign && base < 0.25;
          emissiveEntries.push({
            mat,
            day: isSign ? Math.min(base, 0.34) : (isSubtleWall ? Math.min(base, 0.03) : Math.min(base, 0.55)),
            night: isSign
              ? Math.min(1.14, Math.max(base * 1.45, 0.92))
              : (isSubtleWall ? Math.min(0.06, base * 0.75) : Math.min(1.12, Math.max(base * 0.72, 0.96))),
          });
        }
      }

      if (isExteriorShell && obj.geometry && !obj.material?.transparent) {
        if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
        let big = false;
        if (obj.geometry.boundingBox) {
          tmpBox.copy(obj.geometry.boundingBox);
          tmpBox.getSize(tmpSize);
          big = Math.max(tmpSize.x * obj.scale.x, tmpSize.y * obj.scale.y, tmpSize.z * obj.scale.z) >= 1.65;
        }
        obj.castShadow = big;
        obj.receiveShadow = true;
      } else {
        // Interior furniture, glass & tiny trim never bloat the sun shadow map pass
        obj.castShadow = false;
        obj.receiveShadow = isExteriorShell;
      }
    });
  };

  tagGroup(exteriorG, true);
  tagGroup(towerShellG, true);
  tagGroup(interiorG, false);
  tagGroup(towerIntG, false);

  // Deduplicate identical static materials first (protecting night-animated emissive materials!) then merge into culled buckets
  const hrSkipMats = new Set();
  for (const e of emissiveEntries) if (e?.mat) hrSkipMats.add(e.mat);
  for (const grp of [exteriorG, towerShellG, interiorG, towerIntG]) {
    try { dedupeStaticMaterials(grp, hrSkipMats); } catch {}
  }
  const keepLive = { skipPredicate: (o) => Boolean(o.userData?.noMerge) };
  try { mergeStaticMeshes(exteriorG, keepLive); } catch {}
  try { mergeStaticMeshes(towerShellG, keepLive); } catch {}
  try { mergeStaticMeshes(interiorG, keepLive); } catch {}
  try { mergeStaticMeshes(towerIntG, keepLive); } catch {}

  const shellMeshes = [];
  for (const grp of [exteriorG, towerShellG, interiorG, towerIntG]) {
    grp.matrixAutoUpdate = false;
    grp.updateMatrix();
    grp.traverse((obj) => {
      if (obj.isMesh) {
        let isDynamic = false;
        for (let cur = obj; cur && cur !== grp; cur = cur.parent) {
          if (cur.userData?.noMerge) { isDynamic = true; break; }
        }
        if (!isDynamic) {
          obj.matrixAutoUpdate = false;
          obj.updateMatrix();
        }
        if (grp === exteriorG || grp === towerShellG) {
          obj.userData._canCastShadow = obj.castShadow;
          obj.userData._canReceiveShadow = obj.receiveShadow;
          shellMeshes.push(obj);
        }
      }
    });
  }

  // Proximity-triggered texture warm-up (2 textures/frame) so initial boot stays fast and approaching Royal More has zero GPU upload spike
  let _texWarmList = null;
  let _texWarmIdx = 0;
  let _texWarmStarted = false;
  function warmTextures() {
    if (_texWarmStarted || !renderer || typeof renderer.initTexture !== 'function') return;
    _texWarmStarted = true;
    const texList = [];
    const seenTex = new Set();
    for (let i = 0; i < allMats.length; i++) {
      const mat = allMats[i];
      for (const t of [mat.map, mat.normalMap, mat.roughnessMap, mat.emissiveMap]) {
        if (t && !seenTex.has(t)) {
          seenTex.add(t);
          texList.push(t);
        }
      }
    }
    _texWarmList = texList;
    const warmSlice = () => {
      if (!_texWarmList) return;
      const end = Math.min(_texWarmIdx + 2, _texWarmList.length);
      for (; _texWarmIdx < end; _texWarmIdx++) {
        try { renderer.initTexture(_texWarmList[_texWarmIdx]); } catch {}
      }
      if (_texWarmIdx < _texWarmList.length) requestAnimationFrame(warmSlice);
      else _texWarmList = null;
    };
    requestAnimationFrame(warmSlice);
  }

  const liftCabinWorld = hotelRoyalLocalToWorld(LIFT_LOCAL_X, 0, LIFT_LOCAL_Z);
  const liftExitWorld = hotelRoyalLocalToWorld(LIFT_LOCAL_X, 0, -24.15);

  // Full realistic procedural elevator audio suite (tactile button beep, sliding door glide, quiet motor hum & E5->C5 arrival chime!)
  const liftAudio = createElevatorAudioSynth();

  const state = {
    qualityMode: 'high',
    softwareFast: false,
    podiumIntDistSq: 84 * 84,
    towerIntDistSq: 58 * 58,
    liftFloorIndex: 0,
    liftTargetIndex: 0,
    liftY: LIFT_STOPS[0].y,
    liftPhase: 'idle',
    liftDirection: 0,
    liftDoorOpen: 1,
    podiumDoorOpen: 0,
    podiumFloorY: 0.25,
    lastTime: 0,
    prevLX: null,
    prevLZ: null,
    smoothVX: 0,
    smoothVZ: 0,
  };

  function setQualityMode(q = 'high', softwareFast = false) {
    state.qualityMode = q;
    state.softwareFast = Boolean(softwareFast);
    const isLow = q === 'low';
    const isMed = q === 'medium';
    const isUltra = q === 'ultra' || q === 'extreme';

    state.podiumIntDistSq = isLow ? (34 * 34) : (isMed ? (40 * 40) : (isUltra ? (48 * 48) : (44 * 44)));
    state.towerIntDistSq = isLow ? (30 * 30) : (isMed ? (38 * 38) : (isUltra ? (48 * 48) : (42 * 42)));

    const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() || 16;
    const targetAniso = softwareFast
      ? 1
      : (isLow ? Math.min(2, maxAniso) : (isMed ? Math.min(4, maxAniso) : (isUltra ? maxAniso : Math.min(8, maxAniso))));

    for (let i = 0; i < allMats.length; i++) {
      const mat = allMats[i];
      const wantNorm = (isLow || softwareFast) ? null : (mat.userData._origNormalMap || null);
      const wantRough = (isLow || isMed || softwareFast) ? null : (mat.userData._origRoughnessMap || null);
      let dirty = false;
      if (mat.normalMap !== wantNorm) {
        mat.normalMap = wantNorm;
        dirty = true;
      }
      if (mat.roughnessMap !== wantRough) {
        mat.roughnessMap = wantRough;
        dirty = true;
      }
      if (mat.isMeshPhysicalMaterial) {
        const wantCC = isUltra ? (mat.userData._origClearcoat || 0) : 0;
        if (mat.clearcoat !== wantCC) {
          mat.clearcoat = wantCC;
          dirty = true;
        }
      }
      if (typeof mat.envMapIntensity === 'number') {
        const envMult = (isLow || softwareFast) ? 0.0 : (isUltra ? 1.25 : (isMed ? 0.85 : 1.05));
        mat.envMapIntensity = (mat.userData._origEnvInt ?? 0.85) * envMult;
      }
      for (const t of [mat.map, mat.normalMap, mat.roughnessMap]) {
        if (t && t.anisotropy !== targetAniso) {
          t.anisotropy = targetAniso;
          t.needsUpdate = true;
        }
      }
      if (dirty) mat.needsUpdate = true;
    }

    const castShadows = !(isLow && softwareFast) && !isLow;
    for (let i = 0; i < shellMeshes.length; i++) {
      const m = shellMeshes[i];
      m.castShadow = castShadows && Boolean(m.userData._canCastShadow);
      m.receiveShadow = !softwareFast && Boolean(m.userData._canReceiveShadow);
    }
  }

  function setEnvironmentMap(envTex = null) {
    const nextEnv = state.qualityMode === 'low' ? null : (envTex || null);
    for (let i = 0; i < reflectiveMats.length; i++) {
      const m = reflectiveMats[i];
      if (m.envMap !== nextEnv) {
        m.envMap = nextEnv;
        m.needsUpdate = true;
      }
    }
  }

  function setNightFactor(nf = 0) {
    const clamped = THREE.MathUtils.clamp(nf, 0, 1);
    for (let i = 0; i < emissiveEntries.length; i++) {
      const e = emissiveEntries[i];
      e.mat.emissiveIntensity = e.day + (e.night - e.day) * clamped;
    }
  }

  function syncInteriorVisibility(playerPos) {
    if (!playerPos || !root.visible) return;
    const dx = playerPos.x - CX;
    const dz = playerPos.z - CZ;
    const distSq = dx * dx + dz * dz;
    const footY = (playerPos.y ?? 1.68) - 1.68;
    const showPodiumInt = distSq <= state.podiumIntDistSq;
    // Upper tower rooms sit inside opaque 22m×18m walls — skip rendering hidden upper-floor beds/desks when outdoors at street level!
    const showTowerInt = distSq <= state.towerIntDistSq && (footY > 4.0 || isInsideBuilding(playerPos) || isInTowerFootprint(playerPos, 5.0));
    if (interiorG.visible !== showPodiumInt) interiorG.visible = showPodiumInt;
    if (towerIntG.visible !== showTowerInt) towerIntG.visible = showTowerInt;
  }

  function nearestFloorIndex(y = 0) {
    let bestIdx = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < LIFT_STOPS.length; i++) {
      const d = Math.abs(y - LIFT_STOPS[i].y);
      if (d < bestDiff) {
        bestDiff = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function isInTowerFootprint(pos, pad = 2.0) {
    if (!pos) return false;
    const { lx, lz } = hotelRoyalWorldToLocalXZ(pos.x, pos.z);
    return lx >= -18.2 - pad && lx <= 13.6 + pad && lz >= -28.4 - pad && lz <= 16.2 + pad;
  }

  function isInsideBuilding(pos) {
    if (!pos) return false;
    const { lx, lz } = hotelRoyalWorldToLocalXZ(pos.x, pos.z);
    // Inside 10-Story Rear Tower (including balconies)
    if (lx >= -18.0 && lx <= 5.9 && lz >= -27.9 && lz <= -9.7) return true;
    // Inside 3-Story Curved Podium + 2F Projecting Sapphire Glazed Bay
    if (lz >= -9.8 && lz <= 12.0 && Math.abs(lx) <= 12.3 && (lx * lx + Math.max(0, lz) ** 2) <= 12.1 * 12.1) {
      return true;
    }
    if (lx >= -6.3 && lx <= 1.9 && lz >= 11.0 && lz <= 14.5 && (pos.y ?? 0) >= 3.8 && (pos.y ?? 0) <= 8.8) {
      return true;
    }
    return false;
  }

  function isInsideLift(pos) {
    if (!pos) return false;
    const footY = pos.y - 1.68;
    if (Math.abs(footY - state.liftY) > 2.35) return false;
    const { lx, lz } = hotelRoyalWorldToLocalXZ(pos.x, pos.z);
    return Math.abs(lx - LIFT_LOCAL_X) <= 0.96 && lz >= -27.45 && lz <= -25.30;
  }

  function isNearLiftLobby(pos) {
    if (!pos) return false;
    const footY = pos.y - 1.68;
    const { lx, lz } = hotelRoyalWorldToLocalXZ(pos.x, pos.z);
    // Near Tower Double Elevators (all 11 floors including RF Penthouse Vestibule!)
    if (lx >= -11.9 && lx <= -6.8 && lz >= -26.8 && lz <= -22.2) return true;
    // Near Podium Reception Elevator (Floors 1–3)
    if (footY <= 9.2 && Math.hypot(lx - PODIUM_LIFT_LOCAL_X, lz - PODIUM_LIFT_LOCAL_Z) <= 2.6) return true;
    return false;
  }

  function isLiftOpenAtY(footY) {
    return state.liftDoorOpen > 0.65 && Math.abs(footY - state.liftY) < 1.2;
  }

  function goToFloor(targetIdx) {
    const idx = THREE.MathUtils.clamp(Math.round(targetIdx), 0, LIFT_STOPS.length - 1);
    state.liftTargetIndex = idx;
    liftAudio.playButtonBeep();
    if (idx === state.liftFloorIndex && Math.abs(state.liftY - LIFT_STOPS[idx].y) < 0.05) {
      state.liftPhase = 'opening';
      state.liftDirection = 0;
      liftAudio.playDoorGlide(true);
      return;
    }
    state.liftDirection = idx > state.liftFloorIndex ? 1 : -1;
    if (state.liftDoorOpen > 0.05) {
      state.liftPhase = 'closing';
      liftAudio.playDoorGlide(false);
    } else {
      state.liftPhase = 'moving';
    }
  }

  function openDoors() {
    if (state.liftPhase !== 'moving') state.liftPhase = 'opening';
  }

  function closeDoors() {
    if (state.liftPhase === 'idle' || state.liftPhase === 'opening') state.liftPhase = 'closing';
  }

  function getPrompt(pos) {
    if (isInsideLift(pos)) return null;
    const doorPrompt = doorSystem.getPrompt(pos);
    if (doorPrompt) return doorPrompt;
    if (isNearLiftLobby(pos)) {
      return '[E] Hotel Royal Elevator · ফ্লোর সিলেক্ট করুন (GF – 10F Sky Lounge / Roof)';
    }
    return null;
  }

  function interact(pos) {
    if (isInsideLift(pos)) return 'open_lift_keypad';
    const doorRes = doorSystem.interact(pos);
    if (doorRes) return doorRes;
    if (isNearLiftLobby(pos)) {
      return 'open_lift_keypad';
    }
    return null;
  }

  function computeUStairRampY(lx, lz, footY, maxStepUp, xLeft, xMid, xRight, zFront, zTurn, zBack, yBot, yTop, zApron = 0.16) {
    if (lx < xLeft || lx > xRight || lz < zBack || lz > zFront + zApron) return -1;
    const yMid = (yBot + yTop) * 0.5;
    let candidate = -1;
    if (lz <= zTurn) {
      // Mid-landing turn platform
      if (yMid <= footY + maxStepUp) candidate = yMid;
    } else if (lx <= xMid) {
      // Lower flight (zFront -> zTurn : yBot -> yMid)
      const t = THREE.MathUtils.clamp((zFront - lz) / (zFront - zTurn), 0, 1);
      const ry = yBot + t * (yMid - yBot);
      if (ry <= footY + maxStepUp) candidate = ry;
    } else {
      // Upper flight (zTurn -> zFront : yMid -> yTop)
      const t = THREE.MathUtils.clamp((lz - zTurn) / (zFront - zTurn), 0, 1);
      const ry = yMid + t * (yTop - yMid);
      if (ry <= footY + maxStepUp) candidate = ry;
    }
    return candidate;
  }

  function getGroundHeight(pos, isGrounded = true, velY = 0) {
    if (!pos) return 0;
    const { lx, lz } = hotelRoyalWorldToLocalXZ(pos.x, pos.z);
    if (lx < -18.5 || lx > 14.0 || lz < -28.6 || lz > 17.0) return 0;

    const footY = pos.y - 1.68;
    const maxStepUp = isGrounded ? 0.58 : (velY > 0 ? 0.08 : 0.40);

    // 1) Inside Hotel Royal Elevator
    if (isInsideLift(pos)) {
      return state.liftY;
    }

    let bestY = 0.0;

    // 2) Smooth Entrance Driveway Ramp (z = 15.8..16.8 -> 0.16m..0.0m) & Paved Forecourt Apron (0.16m)
    if (lz > 15.8 && lz <= 16.8 && Math.abs(lx) <= 5.4) {
      const t = THREE.MathUtils.clamp((16.8 - lz) / 1.0, 0, 1);
      bestY = Math.max(bestY, t * 0.16);
    } else if (lx >= -16.7 && lx <= 13.5 && lz >= -28.2 && lz <= 15.8) {
      bestY = Math.max(bestY, 0.16);
    }

    // 3) 3-Story Curved Podium Floors (0.25, 4.05, 7.85, 11.65) + Walkable Podium U-Staircase + 2F Glazed Bay
    const inPodiumRect = Math.abs(lx) <= 12.15 && lz >= -9.85 && lz <= 0.2;
    const inPodiumArc = lz >= -0.2 && (lx * lx + lz * lz) <= 13.05 * 13.05;
    const in2FGlazedBay = lx >= -6.20 && lx <= 1.80 && lz >= 11.15 && lz <= 14.42;
    if (inPodiumRect || inPodiumArc || in2FGlazedBay) {
      const inPodStairHole = lx > -4.02 && lx < -0.52 && lz > -9.58 && lz < -3.62;
      if (inPodiumRect || inPodiumArc) {
        for (const [yA, yB] of [[0.25, 4.05], [4.05, 7.85]]) {
          const sy = computeUStairRampY(lx, lz, footY, maxStepUp, -4.12, -2.30, -0.45, -3.55, -8.20, -9.68, yA, yB);
          if (sy > bestY) bestY = sy;
        }
      }

      const podLevels = in2FGlazedBay && !(inPodiumRect || inPodiumArc) ? [4.05] : [0.25, 4.05, 7.85, 11.65];
      for (let i = 0; i < podLevels.length; i++) {
        const fy = podLevels[i];
        if (fy > footY + maxStepUp) continue;
        if ((fy === 4.05 || fy === 7.85) && inPodStairHole) continue;
        bestY = Math.max(bestY, fy);
      }

      // Ground Floor East Raised Dark-Granite Waiting Lounge (`y = 0.41m`)
      if (
        0.41 <= footY + maxStepUp &&
        footY < 1.35 &&
        lx >= 6.20 && lx <= 11.45 &&
        lz >= -1.60 && lz <= 7.00 &&
        (lx * lx + Math.max(0, lz) ** 2) <= 11.80 * 11.80
      ) {
        bestY = Math.max(bestY, 0.41);
      }

      // 4F Podium Terrace sits flush on continuous weathered patent-stone roof deck (`11.65m`)
    }

    // 4) 10-Story Walkable Rear Tower (Floors 1..10 + Rooftop 35.45m + KDA Cantilevered Balconies)
    const inTowerCore = lx >= -16.25 && lx <= 5.85 && lz >= -27.85 && lz <= -9.75;
    const inTowerBalcony = lx >= -17.85 && lx <= -16.20 && lz >= -27.25 && lz <= -10.35;
    if (inTowerCore || inTowerBalcony) {
      const inTwStairHole = lx > -15.95 && lx < -12.38 && lz > -27.60 && lz < -22.34;
      if (inTowerCore) {
        for (let f = 0; f < TOWER_FLOORS.length - 1; f++) {
          const sy = computeUStairRampY(
            lx, lz, footY, maxStepUp,
            -16.05, -14.15, -12.30,
            -22.35, -26.20, -27.68,
            TOWER_FLOORS[f], TOWER_FLOORS[f + 1],
            0.18,
          );
          if (sy > bestY) bestY = sy;
        }
      }

      for (let f = 0; f < TOWER_FLOORS.length; f++) {
        const fy = TOWER_FLOORS[f];
        if (fy > footY + maxStepUp) continue;
        if (inTowerBalcony && (f < 3 || f === TOWER_FLOORS.length - 1)) continue;
        if (f >= 1 && inTwStairHole) continue;
        bestY = Math.max(bestY, fy);
      }

      // 10F Rooftop low concrete stone-paver pad beneath steel shade canopy (`35.49m`)
      if (inTowerCore && footY >= 34.8 && !inTwStairHole) {
        if (lx >= -5.65 && lx <= 0.85 && lz >= -18.70 && lz <= -14.10) {
          bestY = Math.max(bestY, 35.49);
        }
      }
    }

    return bestY;
  }

  function applyCollisions(pos, radius = 0.34, footY = 0, isVehicle = false) {
    if (!pos) return;
    const pt = hotelRoyalWorldToLocalXZ(pos.x, pos.z);
    if (pt.lx < -19.5 || pt.lx > 15.0 || pt.lz < -29.5 || pt.lz > 17.5) return;

    let moved = false;
    const block = (x0, x1, z0, z1) => {
      if (resolveCircleAABBLocal(pt, radius, x0, x1, z0, z1)) moved = true;
    };
    const blockCircle = (cx, cz, cr) => {
      const dx = pt.lx - cx;
      const dz = pt.lz - cz;
      const d = Math.hypot(dx, dz);
      const minD = cr + radius;
      if (d < minD && d > 1e-4) {
        pt.lx = cx + (dx / d) * minD;
        pt.lz = cz + (dz / d) * minD;
        moved = true;
      }
    };

    // Exterior Front Border Wall, Red-Brick Gate Pillars (open gate at lx = -8.0..-6.1!) & Red HERLAN Showroom
    if (footY < 4.2) {
      block(-10.55, -8.05, 14.05, 14.65); // Left red-brick pillar & closed wrought-iron gate leaf
      block(-6.15, -1.45, 14.35, 14.95);  // Right red-brick pillar & left masonry border wall
      block(1.45, 7.15, 14.35, 14.95);    // Right masonry border wall & stainless bar grille
      block(-16.5, -10.7, 8.6, 13.85);    // Red HERLAN New York corner showroom
    }

    // Vehicles cannot drive inside the hotel lobby or tower
    if (isVehicle) {
      if (footY < 12.5) {
        const distPod = Math.hypot(pt.lx, Math.max(0, pt.lz));
        if (pt.lz >= -9.9 && pt.lz <= 13.2 && Math.abs(pt.lx) <= 13.2 && distPod < 13.2 + radius) {
          if (distPod > 1e-4 && pt.lz > 0) {
            const push = (13.2 + radius) / distPod;
            pt.lx *= push;
            pt.lz *= push;
            moved = true;
          } else {
            block(-12.4, 12.4, -9.9, 12.2);
          }
        }
      }
      block(-17.9, 5.95, -28.0, -9.7);
      if (moved) {
        pos.x = CX + pt.lx * COS_R + pt.lz * SIN_R;
        pos.z = CZ - pt.lx * SIN_R + pt.lz * COS_R;
      }
      return;
    }

    // --- ON-FOOT ARCHITECTURAL WALL, SUITE PARTITION, BATHROOM, DOOR, FURNITURE & PARAPET COLLISIONS (2-PASS AIRTIGHT!) ---
    for (let pass = 0; pass < 2; pass++) {
    // 1) 3-Story Podium + 2F Glazed Bay (y < 12.65m)
    if (footY < 12.65 && pt.lz >= -10.1 && pt.lz <= 14.85 && Math.abs(pt.lx) <= 13.6) {
      const onPodiumRoof = footY >= 11.40;
      if (onPodiumRoof) {
        // Curved rooftop terrace parapet (keep player safely inside R = 12.85m, open into 4F Tower doorway x = 1.7..3.9 at z = -9.8!)
        if (pt.lz >= 0) {
          const rDist = Math.hypot(pt.lx, pt.lz);
          const maxR = 12.75 - radius;
          if (rDist > maxR && rDist < 13.7) {
            if (pt.lz > 11.5 || rDist < 13.2) {
              const s = maxR / Math.max(rDist, 1e-4);
              pt.lx *= s;
              pt.lz *= s;
              moved = true;
            }
          }
        } else {
          if (pt.lx < -12.0 + radius && pt.lx > -12.7) { pt.lx = -12.0 + radius; moved = true; }
          if (pt.lx > 12.0 - radius && pt.lx < 12.7) { pt.lx = 12.0 - radius; moved = true; }
        }
        // Rear-East parapet (past tower wall x = 5.8..12.2), commercial Atrium Skylight & West AC Condenser Bank
        block(5.80, 12.25, -10.05, -9.60);
        block(-0.48, 5.28, 0.58, 3.82);
        block(-11.72, -10.75, -8.10, -3.50);
      } else {
        // Podium Left & Right Side Walls (z = -9.8..+2.0)
        block(-12.42, -11.98, -9.85, 2.2);
        block(11.98, 12.42, -9.85, 2.2);

        const onPodiumGF = footY < 3.90;
        const on2FSapphire = footY >= 3.90 && footY < 7.70;
        const on3FPodiumSuites = footY >= 7.70 && footY < 11.40;

        // Curved Glass Curtain Wall (R_GLASS = 11.85m; Ground Floor opens at |lx| <= 1.48, 2F opens into Sapphire Glazed Bay at lx = -4.95..+0.55!)
        if (pt.lz > -0.5) {
          const rDist = Math.hypot(pt.lx, pt.lz);
          const inGroundFrontDoor = onPodiumGF && Math.abs(pt.lx) <= 1.48 && pt.lz > 10.2;
          const in2FBayPortal = on2FSapphire && pt.lx >= -4.95 && pt.lx <= 0.55 && pt.lz > 10.2;
          if (!inGroundFrontDoor && !in2FBayPortal && Math.abs(rDist - 11.85) < radius + 0.14) {
            const sign = rDist >= 11.85 ? 1 : -1;
            const targetR = 11.85 + sign * (radius + 0.14);
            const s = targetR / Math.max(rDist, 1e-4);
            pt.lx *= s;
            pt.lz *= s;
            moved = true;
          }
        }

        // 2F Projecting Sapphire Glazed Bay Outer Glass & Portal Side Piers
        if (on2FSapphire && pt.lz > 10.8) {
          block(-6.35, 1.95, 14.36, 14.68);   // Front KDA Avenue window glass
          block(-6.42, -6.14, 11.15, 14.65);  // West bay side glass
          block(1.74, 2.02, 11.15, 14.65);    // East bay side glass
          block(-6.22, -4.98, 11.08, 11.32);  // Left portal pier
          block(0.58, 1.82, 11.08, 11.32);    // Right portal pier
        }

        // Back Wall separating Podium & Tower at z = -9.8 (open archway at x = -11.0..-8.2 on Floors 1–3!)
        block(-12.3, -11.02, -10.02, -9.58);
        block(-8.18, 12.3, -10.02, -9.58);

        // Podium Reception Elevator Alcove Fascia (`x = -8.22..-4.28, z = -9.62..-9.16`, solid on GF/2F/3F!)
        block(-8.22, -4.28, -9.62, -9.16);

        // Podium Stairwell West Feature Wall (`x = -4.2`) & Center Glass Balustrade Spine (`x = -2.30`)
        block(-4.28, -4.12, -9.65, -3.32);
        block(-2.34, -2.26, -8.14, -3.62);

        // Ground Lobby Mirrored Brick-Planter Columns, Centerpiece Floral Table, Reception, Concierge, Café & Boutique
        if (onPodiumGF) {
          block(-3.32, -2.28, 2.08, 3.12);    // Left mirrored column & brick planter
          block(2.28, 3.32, 2.08, 3.12);      // Right mirrored column & brick planter
          block(-9.62, -8.38, -4.80, 2.00);   // Glossy black reception desk
          blockCircle(0.20, -0.80, 0.72);     // Central two-tier marble floral centerpiece table
          block(-7.05, -4.55, 7.20, 8.20);    // Concierge & travel desk
          block(3.35, 6.25, 7.65, 9.15);      // Lobby bakery & coffee bar
          block(0.45, 3.65, -9.60, -8.45);    // Duty-free boutique & ATM counter
          block(-8.80, -7.90, -8.30, -7.40);  // Interactive lobby directory kiosk
          block(9.30, 10.60, 2.75, 6.05);     // Raised lounge east sofa 1
          block(9.30, 10.60, -1.15, 1.95);    // Raised lounge east sofa 2
          block(6.65, 8.95, 5.65, 6.75);      // Raised lounge front sofa
        } else {
          // 2F & 3F Podium Stairwell Atrium East Glass Safety Guardrail (front drop-off rail ONLY on top 3F `footY >= 7.2`!)
          block(-0.58, -0.42, -9.58, -3.58);
          if (footY >= 7.2) {
            block(-4.12, -2.30, -3.68, -3.52);
          }
        }

        // 2F Sapphire Restaurant Structural Columns, Buffet, Bakery, Live Kitchen, Salad Island & Jali Screens
        if (on2FSapphire) {
          for (const [px, pz] of [[-5.5, 4.5], [3.5, 4.5], [-5.5, -1.5], [3.5, -1.5]]) {
            block(px - 0.38, px + 0.38, pz - 0.38, pz + 0.38);
          }
          block(8.75, 10.15, -2.15, 3.75);    // Sapphire main buffet counter
          block(4.35, 8.05, -8.45, -7.15);    // Sapphire bakery & espresso bar
          blockCircle(1.15, -0.55, 1.05);     // Octagonal salad & dessert island
          block(4.25, 6.55, -5.20, -3.80);    // Live chef show-cooking station
          block(-5.15, -4.45, -4.75, -4.05);  // Maitre D' hostess podium
        }

        // 3F Podium Signature Suites 301 (Modhumoti), 303 (Bhairab) & 302 (Rupsha) Solid Corridor & Divider Walls!
        if (on3FPodiumSuites) {
          // Corridor wall along z = 0.0 (open ONLY at framed doors: -8.2, 0.0, +8.2!)
          block(-12.10, -9.12, -0.14, 0.14);
          block(-7.28, -0.92, -0.14, 0.14);
          block(0.92, 7.28, -0.14, 0.14);
          block(9.12, 12.10, -0.14, 0.14);
          // Solid Suite-to-Suite Divider Walls (x = -4.0 and x = +4.0, z = 0.0 .. curved glass!)
          block(-4.13, -3.87, -0.10, 11.85);
          block(3.87, 4.13, -0.10, 11.85);
        }
      }
    }

    // 2) 10-Story Rear Tower (x = -16.2..+5.8, z = -27.8..-9.8, y up to 38.6m including Hollow Penthouse!)
    if (footY < 38.6 && pt.lx >= -18.3 && pt.lx <= 6.4 && pt.lz >= -28.4 && pt.lz <= -9.3) {
      // Rear (-Z = -27.8) & Right (+X = +5.8) Exterior Walls + Rooftop Parapets
      block(-16.4, 6.0, -28.02, -27.58);
      block(5.60, 6.02, -28.0, -9.6);

      // Front (+Z = -9.8) Tower Wall above Podium (f >= 3, footY >= 11.40)
      if (footY >= 11.40) {
        const on4FTerraceLevel = footY >= 11.40 && footY < 14.90;
        if (on4FTerraceLevel) {
          // Leave walkable 4F Terrace Door open at x = +1.7..+3.9!
          block(-16.4, 1.68, -10.02, -9.58);
          block(3.92, 6.0, -10.02, -9.58);
        } else {
          block(-16.4, 6.0, -10.02, -9.58);
        }
      } else {
        // Floors 1–3 Left-Front closure (x = -16.2..-12.2 at z = -9.8)
        block(-16.4, -12.1, -10.02, -9.58);
      }

      // West (-X) KDA Avenue Wall & Walkable Cantilevered Balconies (Floors 4, 6, 10 -> true floor bands!)
      const onWalkableBalconyFloor = (
        (footY >= 11.40 && footY < 14.90) ||
        (footY >= 18.20 && footY < 21.70) ||
        (footY >= 31.80 && footY < 35.30)
      );
      if (onWalkableBalconyFloor) {
        // Outer glass balcony railing at x = -17.76 + balcony end rails
        block(-17.95, -17.58, -27.5, -10.2);
        block(-17.95, -16.1, -27.5, -27.1);
        block(-17.95, -16.1, -10.6, -10.2);
        // Solid wall piers along x = -16.2 (leaving wide balcony doorways open at z = -20.0..-16.7 and z = -15.3..-12.2!)
        block(-16.38, -16.02, -27.8, -21.6);
        block(-16.38, -16.02, -16.7, -15.3);
        block(-16.38, -16.02, -10.8, -9.8);
      } else {
        block(-16.42, -16.00, -28.0, -9.7);
      }

      // Working 3D Elevator Shaft & Walk-In Luxury Cabin Collisions (All 11 Stops GF..10F..RF Penthouse!)
      const inCar1 = (
        Math.abs(pt.lx - LIFT_LOCAL_X) <= 0.96 &&
        pt.lz >= -27.45 && pt.lz <= -25.30 &&
        Math.abs(footY - state.liftY) <= 2.35
      );
      if (inCar1) {
        const minX = -11.12 + radius;
        const maxX = -9.28 - radius;
        const minZ = -27.36 + radius;
        if (pt.lx < minX) { pt.lx = minX; moved = true; }
        if (pt.lx > maxX) { pt.lx = maxX; moved = true; }
        if (pt.lz < minZ) { pt.lz = minZ; moved = true; }
        if (!isLiftOpenAtY(footY)) {
          const maxZ = -25.44 - radius;
          if (pt.lz > maxZ) { pt.lz = maxZ; moved = true; }
        }
      } else {
        // Static companion Car 2 shaft + Car 1 shaft rear/side walls
        block(-9.24, -6.95, -27.72, -25.20);
        block(-11.45, -11.12, -27.72, -25.20);
        block(-11.45, -9.16, -27.72, -27.36);
        if (isLiftOpenAtY(footY)) {
          // Open Car 1 doorway (`x = -10.88 .. -9.52`) -> walk right into the 3D cabin!
          block(-11.45, -10.88, -25.42, -25.20);
          block(-9.52, -9.16, -25.42, -25.20);
        } else {
          // Closed brushed-stainless landing doors protect the shaft
          block(-11.45, -9.16, -25.42, -25.20);
        }
      }

      // Tower Stairwell Center Glass Spine & Upper-Floor Safety Guardrails (`2F..10F..RF Penthouse`, keeps upward stair entrance open on 2F..10F!)
      if (footY < 35.1) {
        block(-14.19, -14.11, -26.14, -22.38);
      }
      if (footY >= 3.6) {
        block(-12.42, -12.26, -27.55, -22.35);
      }
      if (footY >= 34.4) {
        block(-15.96, -14.15, -22.42, -22.28);
      }

      // --- TOWER FLOOR-BY-FLOOR INTERIOR WALLS, SUITE DIVIDERS & MAJOR FURNITURE ---
      if (footY < 3.90) {
        // Tower GF: Executive Conference Boardroom
        block(-7.40, 2.20, -19.25, -16.75);  // 9.4m Boardroom table
        block(3.55, 5.55, -21.40, -14.60);   // Presentation stage
        block(-14.30, -11.30, -12.05, -10.75); // Refreshment coffee bar
      } else if (footY < 7.70) {
        // Tower 2F: Grand Banquet Hall
        for (const [px, pz] of [[-7.2, -14.0], [0.2, -14.0], [-7.2, -21.8], [0.2, -21.8]]) {
          block(px - 0.38, px + 0.38, pz - 0.38, pz + 0.38);
        }
        block(-3.55, 1.55, -27.25, -25.75);  // Banquet buffet counter
        block(3.05, 5.55, -21.60, -14.40);   // VIP Gala & Bridal stage
      } else if (footY >= 18.20 && footY < 21.70) {
        // Tower 6F: Grand Executive Padma 601 & Imperial Meghna 602
        block(-16.05, -10.92, -18.32, -18.08);
        block(-9.08, -0.32, -18.32, -18.08);
        block(1.52, 5.65, -18.32, -18.08);
        block(-5.13, -4.87, -18.25, -9.85);  // Solid suite divider between 601 & 602
      } else if (footY >= 7.70 && footY < 31.80) {
        // Tower 3F, 4F, 5F, 7F, 8F, 9F: Standard 3-Flat/Facility Layout (Front 2 Suites + Rear-East Wing!)
        // Front corridor wall (`z = -18.0`, open ONLY at doors `-9.9` and `+0.9`!)
        block(-16.05, -10.82, -18.12, -17.88);
        block(-8.98, -0.02, -18.12, -17.88);
        block(1.82, 5.65, -18.12, -17.88);
        // Front suite divider (`x = -5.3`, z = -18.0 .. -9.8)
        block(-5.42, -5.18, -18.05, -9.85);
        // Rear corridor wall (`z = -20.4`, open ONLY at door `-0.7`!)
        block(-5.40, -1.62, -20.52, -20.28);
        block(0.22, 5.65, -20.52, -20.28);
        // Rear wing west divider wall (`x = -5.3`, z = -27.7 .. -20.4)
        block(-5.42, -5.18, -27.70, -20.35);
      } else if (footY >= 31.80 && footY < 35.30) {
        // Tower 10F: Royal Infinity Sky Lounge
        block(-3.75, 2.75, -25.60, -24.00);  // Sky buffet
        block(3.85, 5.35, -17.25, -12.35);   // Sky bar counter
        blockCircle(-4.5, -13.6, 1.15);      // Baby-grand concert piano
      }

      // 10F Rooftop Mechanical Structures (hollow Penthouse Vestibule open at doorway `x = -12.75..-10.75`!)
      if (footY >= 35.10) {
        block(-16.10, -12.75, -21.44, -21.14);
        block(-10.75, -6.70, -21.44, -21.14);
        block(-7.04, -6.72, -27.70, -21.14);
        block(-5.78, 0.68, -26.35, -23.58); // Commercial HVAC/VRF chiller bank & piping
        block(1.18, 5.32, -26.62, -24.38);  // Elevated 5000L black ribbed HDPE water tank bank
      }
    }

    // 3) Auto-Aligned Suite Bathroom Walls, Beds & Wardrobes for the Player's Current Floor
    for (let i = 0; i < interiorColliders.length; i++) {
      const c = interiorColliders[i];
      if (footY >= c[0] - 0.55 && footY < c[0] + 3.25) {
        block(c[1], c[2], c[3], c[4]);
      }
    }

    // 4) Dynamic Interactive & Automatic Door Colliders (SOLID when closed, smoothly clear when opened!)
    doorSystem.applyDoorCollisions(pt, radius, footY, block);
    }

    if (moved) {
      pos.x = CX + pt.lx * COS_R + pt.lz * SIN_R;
      pos.z = CZ - pt.lx * SIN_R + pt.lz * COS_R;
    }
  }

  function update(time, playerPos = null) {
    const dt = state.lastTime > 0 ? Math.min(Math.max(time - state.lastTime, 0.001), 0.05) : 0.016;
    state.lastTime = time;

    if (playerPos) syncInteriorVisibility(playerPos);
    doorSystem.update(dt, playerPos);

    if ((interiorG.visible || towerIntG.visible) && physics) {
      let playerLocal = null;
      if (playerPos) {
        const pt = hotelRoyalWorldToLocalXZ(playerPos.x, playerPos.z);
        const footY = (playerPos.y ?? 1.68) - 1.68;
        let rawVX = 0;
        let rawVZ = 0;
        if (state.prevLX !== null && state.prevLZ !== null) {
          const dlx = pt.lx - state.prevLX;
          const dlz = pt.lz - state.prevLZ;
          if (Math.hypot(dlx, dlz) < 2.2) {
            rawVX = dlx / dt;
            rawVZ = dlz / dt;
          }
        }
        state.prevLX = pt.lx;
        state.prevLZ = pt.lz;
        state.smoothVX = state.smoothVX * 0.30 + rawVX * 0.70;
        state.smoothVZ = state.smoothVZ * 0.30 + rawVZ * 0.70;
        playerLocal = {
          lx: pt.lx,
          lz: pt.lz,
          footY,
          vx: state.smoothVX,
          vz: state.smoothVZ,
          radius: 0.40,
        };
      }
      physics.update(dt, time, root, playerLocal);
    } else if (playerPos) {
      const pt = hotelRoyalWorldToLocalXZ(playerPos.x, playerPos.z);
      state.prevLX = pt.lx;
      state.prevLZ = pt.lz;
      state.smoothVX = 0;
      state.smoothVZ = 0;
    }

    if ((interiorG.visible || towerIntG.visible) && spinFans.length > 0 && state.qualityMode !== 'low') {
      const fanAngle = time * 4.4;
      for (let i = 0; i < spinFans.length; i++) {
        spinFans[i].rotation.y = fanAngle + i * 0.7;
      }
    }

    // Animate 11-Stop Hotel Royal Elevator state machine
    const doorSpeed = 1.8;
    if (state.liftPhase === 'closing') {
      state.liftDoorOpen = Math.max(0, state.liftDoorOpen - doorSpeed * dt);
      if (state.liftDoorOpen <= 0.01) {
        state.liftDoorOpen = 0;
        state.liftPhase = state.liftTargetIndex !== state.liftFloorIndex ? 'moving' : 'idle';
      }
    } else if (state.liftPhase === 'moving') {
      const targetY = LIFT_STOPS[state.liftTargetIndex].y;
      const diff = targetY - state.liftY;
      const liftSpeed = 5.6;
      if (Math.abs(diff) <= liftSpeed * dt) {
        state.liftY = targetY;
        state.liftFloorIndex = state.liftTargetIndex;
        state.liftDirection = 0;
        state.liftPhase = 'opening';
        liftAudio.setMotorHum(false);
        if (playerPos && (isNearLiftLobby(playerPos) || isInsideLift(playerPos))) {
          liftAudio.playArrivalChime();
          liftAudio.playDoorGlide(true);
        }
      } else {
        liftAudio.setMotorHum(Boolean(playerPos && (isInsideLift(playerPos) || isNearLiftLobby(playerPos))));
        state.liftY += Math.sign(diff) * liftSpeed * dt;
        state.liftFloorIndex = nearestFloorIndex(state.liftY);
      }
    } else if (state.liftPhase === 'opening') {
      state.liftDoorOpen = Math.min(1, state.liftDoorOpen + doorSpeed * dt);
      if (state.liftDoorOpen >= 0.99) {
        state.liftDoorOpen = 1;
        state.liftPhase = 'idle';
      }
    }

    // Smooth auto-opening doors on Podium Reception Lift (`GF..3F`) when player walks near!
    let wantPodiumOpen = 0;
    if (playerPos) {
      const pFootY = (playerPos.y ?? 1.68) - 1.68;
      if (pFootY <= 9.2) {
        const pt = hotelRoyalWorldToLocalXZ(playerPos.x, playerPos.z);
        if (Math.hypot(pt.lx - PODIUM_LIFT_LOCAL_X, pt.lz - PODIUM_LIFT_LOCAL_Z) <= 2.35) {
          wantPodiumOpen = 1;
          state.podiumFloorY = pFootY > 6.0 ? 7.85 : (pFootY > 2.2 ? 4.05 : 0.25);
        }
      }
    }
    const pDiff = wantPodiumOpen - state.podiumDoorOpen;
    if (Math.abs(pDiff) > 0.002) {
      state.podiumDoorOpen = THREE.MathUtils.clamp(state.podiumDoorOpen + Math.sign(pDiff) * 1.65 * dt, 0, 1);
    }

    // Sync real 3D moving elevator cabin, biparting sliding stainless doors & dynamic red LED floor indicators!
    if (elevatorSystem && (interiorG.visible || towerIntG.visible)) {
      elevatorSystem.sync(
        state.liftY,
        state.liftDoorOpen,
        state.liftFloorIndex,
        state.liftDirection,
        time,
        state.podiumDoorOpen,
        state.podiumFloorY,
      );
    }
  }

  // Lift controller object matching main.js `getActiveLiftTower()` contract
  const liftController = {
    eyebrowTitle: 'HOTEL ROYAL INTERNATIONAL · KHULNA',
    state,
    stops: LIFT_STOPS,
    liftCabinCenter: { x: liftCabinWorld.x, z: liftCabinWorld.z },
    liftExitPos: { x: liftExitWorld.x, z: liftExitWorld.z },
    isInTowerFootprint,
    isInsideLift,
    isNearLiftLobby,
    isLiftOpenAtY,
    nearestFloorIndex,
    goToFloor,
    openDoors,
    closeDoors,
  };

  function getCeilingHeight(pos, groundY = 0) {
    if (!pos || isInsideLift(pos)) return null;
    const { lx, lz } = hotelRoyalWorldToLocalXZ(pos.x, pos.z);
    // Inside 3-Story Podium (below roof terrace y = 11.65) + 2F Glazed Bay
    if (lx >= -6.2 && lx <= 1.8 && lz >= 11.2 && lz <= 14.4 && groundY >= 3.8 && groundY < 5.0) {
      return 7.35;
    }
    const inPodium = (Math.abs(lx) <= 12.1 && lz >= -9.8 && lz <= 0.2) || (lz >= -0.2 && (lx * lx + lz * lz) <= 12.0 * 12.0);
    if (inPodium && groundY >= 0.20 && groundY < 11.0) {
      const inPodStair = lx >= -4.12 && lx <= -0.45 && lz >= -9.68 && lz <= -3.55;
      if (inPodStair) return null;
      const podCeils = [4.05, 7.85, 11.65];
      for (const cy of podCeils) {
        if (cy > groundY + 1.5) return cy - 0.44;
      }
    }
    // Inside 10-Story Rear Tower (below rooftop y = 35.45)
    if (lx >= -16.2 && lx <= 5.8 && lz >= -27.8 && lz <= -9.8 && groundY >= 0.20 && groundY < 34.8) {
      const inTwStair = lx >= -16.05 && lx <= -12.30 && lz >= -27.68 && lz <= -22.25;
      if (inTwStair) return null;
      for (let i = 1; i < TOWER_FLOORS.length; i++) {
        if (TOWER_FLOORS[i] > groundY + 1.5) return TOWER_FLOORS[i] - 0.44;
      }
    }
    // Inside Hollow Rooftop Penthouse Vestibule (y = 35.45 .. 38.65m)
    if (groundY >= 34.8 && lx >= -16.0 && lx <= -6.8 && lz >= -27.6 && lz <= -21.2) {
      return 38.52;
    }
    return null;
  }

  return {
    root,
    physics,
    doorSystem,
    elevatorSystem,
    liftController,
    setQualityMode,
    setEnvironmentMap,
    setNightFactor,
    syncInteriorVisibility,
    warmTextures,
    isInTowerFootprint,
    isInsideBuilding,
    getPrompt,
    interact,
    getGroundHeight,
    getCeilingHeight,
    applyCollisions,
    update,
  };
}
