import * as THREE from 'three';
import { box, cylinder, rodBetween } from './scene-utils.js';
import {
  addContactShadow,
  createFramedHotelArt,
  createRoomNumberPlaque,
  createLushArecaPalm,
  createHourglassCrystalColumn,
  createEdisonRingChandelier,
  createTuftedSofa,
  createWingbackChair,
  createCircularLatticeScreen,
  createLobbySculptureConsole,
  createAvenueDiningChair,
  createAvenueDiningSet,
  createBuffetStation,
  createBallroomBanquetSet,
  createSwivelOfficeChair,
  createConferenceWaveArt,
  createCastleSalamBed,
  createArchingFloorLamp,
  createCastleWorkDesk,
  createCastleTVAndMinibar,
  createWardrobe,
  createSplitACUnit,
  createCastleBathroom,
  createPoolSunLounger,
  createTerraceRattanDiningSet,
  createGymTreadmill,
  createGymSpinBike,
  createGymDumbbellRack,
  createGymMultiStation,
  createGymBenchPress,
  createBeveledSlab,
} from './hotel-castle-salam-furniture.js';

/**
 * HOTEL CASTLE SALAM — EXPANSIVE 26.4m × 30.0m (8,525 SQ FT / FLOOR) COMPLETE INTERIOR BUILDER
 *
 * Local coordinates:
 *   X ∈ [-13.2, +13.2] (W = 26.4m; -X = East/Left Wing, +X = West/Right Wing)
 *   Z ∈ [-22.4, +7.6]  (D = 30.0m; +7.6 = KDA Avenue Front Facade, -22.4 = Rear South Wing)
 *
 * Central Core Cutouts (NEVER blocked by any floor or ceiling slab!):
 *   - Elevator Shaft: [-1.24, +1.24, -7.35, -4.82] (doors open +Z into central foyer z ∈ [-4.8, -1.8])
 *   - U-Shaped Switchback Stairwell: [+1.80, +5.40, -9.60, -4.80]
 */

export const CORE_HOLES = [
  [-1.26, 1.26, -7.38, -4.78], // Elevator shaft cutout
  [1.76, 5.44, -9.64, -4.78],  // Enclosed switchback stairwell cutout
];

export function pushCol(cols, minX, maxX, minZ, maxZ) {
  if (!cols) return;
  const x0 = Math.min(minX, maxX);
  const x1 = Math.max(minX, maxX);
  const z0 = Math.min(minZ, maxZ);
  const z1 = Math.max(minZ, maxZ);
  if (x1 - x0 < 0.02 || z1 - z0 < 0.02) return;
  cols.push([x0, x1, z0, z1]);
}

export function solidBox(grp, cols, size, pos, mat, opts = {}) {
  const m = box(grp, size, pos, mat, opts);
  pushCol(cols, pos[0] - size[0] * 0.5, pos[0] + size[0] * 0.5, pos[2] - size[2] * 0.5, pos[2] + size[2] * 0.5);
  return m;
}

/**
 * Splits a floor or ceiling slab cleanly around rectangular cutouts (Elevator Shaft & Stairwell)
 * using exact recursive 2D rectangle subtraction so NO slab EVER cuts across vertical shafts!
 */
export function addSlabWithCutouts(grp, y, thick, mat, x0, x1, z0, z1, holes = CORE_HOLES) {
  let rects = [[x0, x1, z0, z1]];
  for (const [hx0, hx1, hz0, hz1] of holes) {
    const next = [];
    for (const [rx0, rx1, rz0, rz1] of rects) {
      if (rx1 <= hx0 || rx0 >= hx1 || rz1 <= hz0 || rz0 >= hz1) {
        next.push([rx0, rx1, rz0, rz1]);
        continue;
      }
      const ix0 = Math.max(rx0, hx0);
      const ix1 = Math.min(rx1, hx1);
      const iz0 = Math.max(rz0, hz0);
      const iz1 = Math.min(rz1, hz1);
      if (rz0 < iz0 - 0.01) next.push([rx0, rx1, rz0, iz0]);
      if (rz1 > iz1 + 0.01) next.push([rx0, rx1, iz1, rz1]);
      if (rx0 < ix0 - 0.01) next.push([rx0, ix0, iz0, iz1]);
      if (rx1 > ix1 + 0.01) next.push([ix1, rx1, iz0, iz1]);
    }
    rects = next;
  }
  for (const [rx0, rx1, rz0, rz1] of rects) {
    const rw = rx1 - rx0;
    const rd = rz1 - rz0;
    if (rw < 0.04 || rd < 0.04) continue;
    box(grp, [rw, thick, rd], [(rx0 + rx1) * 0.5, y, (rz0 + rz1) * 0.5], mat, { castShadow: false });
  }
}

export function addPartitionWall(grp, cols, {
  axis = 'z',
  pos = 0,
  start = -5,
  end = 5,
  y0 = 0,
  height = 3.5,
  thick = 0.16,
  mat,
  doorCenter = null,
  doorWidth = 1.48,
  doorHeight = 2.28,
  frameMat = null,
  glassWindow = null,
}) {
  const pushSeg = (a, b) => {
    const len = b - a;
    if (len < 0.05) return;
    const mid = (a + b) * 0.5;
    if (axis === 'x') {
      box(grp, [len, height, thick], [mid, y0 + height * 0.5, pos], mat, { castShadow: false });
      pushCol(cols, a, b, pos - thick * 0.5, pos + thick * 0.5);
    } else {
      box(grp, [thick, height, len], [pos, y0 + height * 0.5, mid], mat, { castShadow: false });
      pushCol(cols, pos - thick * 0.5, pos + thick * 0.5, a, b);
    }
  };

  if (doorCenter !== null) {
    const d0 = doorCenter - doorWidth * 0.5;
    const d1 = doorCenter + doorWidth * 0.5;
    pushSeg(start, d0);
    pushSeg(d1, end);
    const topH = Math.max(0.15, height - doorHeight);
    if (axis === 'x') {
      box(grp, [doorWidth + 0.06, topH, thick], [doorCenter, y0 + doorHeight + topH * 0.5, pos], mat, { castShadow: false });
      if (frameMat) {
        box(grp, [0.08, doorHeight, thick + 0.04], [d0, y0 + doorHeight * 0.5, pos], frameMat, { castShadow: false });
        box(grp, [0.08, doorHeight, thick + 0.04], [d1, y0 + doorHeight * 0.5, pos], frameMat, { castShadow: false });
        box(grp, [doorWidth + 0.12, 0.08, thick + 0.04], [doorCenter, y0 + doorHeight, pos], frameMat, { castShadow: false });
      }
    } else {
      box(grp, [thick, topH, doorWidth + 0.06], [pos, y0 + doorHeight + topH * 0.5, doorCenter], mat, { castShadow: false });
      if (frameMat) {
        box(grp, [thick + 0.04, doorHeight, 0.08], [pos, y0 + doorHeight * 0.5, d0], frameMat, { castShadow: false });
        box(grp, [thick + 0.04, doorHeight, 0.08], [pos, y0 + doorHeight * 0.5, d1], frameMat, { castShadow: false });
        box(grp, [thick + 0.04, 0.08, doorWidth + 0.12], [pos, y0 + doorHeight, doorCenter], frameMat, { castShadow: false });
      }
    }
  } else if (glassWindow) {
    const g0 = glassWindow.center - glassWindow.width * 0.5;
    const g1 = glassWindow.center + glassWindow.width * 0.5;
    pushSeg(start, g0);
    pushSeg(g1, end);
    const sillH = glassWindow.sillY;
    const winH = glassWindow.topY - glassWindow.sillY;
    const topH = Math.max(0.12, height - glassWindow.topY);
    if (axis === 'x') {
      box(grp, [glassWindow.width, sillH, thick], [glassWindow.center, y0 + sillH * 0.5, pos], mat, { castShadow: false });
      box(grp, [glassWindow.width, topH, thick], [glassWindow.center, y0 + glassWindow.topY + topH * 0.5, pos], mat, { castShadow: false });
      box(grp, [glassWindow.width, winH, 0.04], [glassWindow.center, y0 + sillH + winH * 0.5, pos], glassWindow.glassMat, { castShadow: false });
      pushCol(cols, g0, g1, pos - thick * 0.5, pos + thick * 0.5);
    } else {
      box(grp, [thick, sillH, glassWindow.width], [pos, y0 + sillH * 0.5, glassWindow.center], mat, { castShadow: false });
      box(grp, [thick, topH, glassWindow.width], [pos, y0 + glassWindow.topY + topH * 0.5, glassWindow.center], mat, { castShadow: false });
      box(grp, [0.04, winH, glassWindow.width], [pos, y0 + sillH + winH * 0.5, glassWindow.center], glassWindow.glassMat, { castShadow: false });
      pushCol(cols, pos - thick * 0.5, pos + thick * 0.5, g0, g1);
    }
  } else {
    pushSeg(start, end);
  }
}

/**
 * Places a 100% FLUSH-TO-WALL, LASER-STRAIGHT Luxury Hotel Bed + Headboard + Symmetrical Nightstands + Solid Collider!
 * Eliminates ANY floating headboard gap or crooked alignment!
 *
 * `facing`: '+x' (headboard on -X wall), '-x' (headboard on +X wall), '+z' (headboard on -Z wall), '-z' (headboard on +Z wall)
 */
export function placeAlignedHotelBed(floorG, heroG, cols, A, tripoMgr, {
  facing = '+x',
  wallCoord = 0,     // Exact interior wall surface coordinate where the back of the headboard touches!
  centerAlong = 0,   // Center coordinate along the wall
  floorY = 0,
  width = 2.02,
  length = 2.10,
  style = 'oakChannel',
  withNightstands = true,
  withFootBench = false,
  useTripo = true,
}) {
  const halfL = length * 0.5 + 0.16; // Headboard thickness (~0.14) + half bed length -> sits flush against wallCoord!
  let bx = 0;
  let bz = 0;
  let rotY = 0;
  if (facing === '+x') {
    bx = wallCoord + halfL;
    bz = centerAlong;
    rotY = Math.PI * 0.5;
  } else if (facing === '-x') {
    bx = wallCoord - halfL;
    bz = centerAlong;
    rotY = -Math.PI * 0.5;
  } else if (facing === '+z') {
    bx = centerAlong;
    bz = wallCoord + halfL;
    rotY = 0;
  } else {
    bx = centerAlong;
    bz = wallCoord - halfL;
    rotY = Math.PI;
  }

  const hb = createCastleSalamBed(A, {
    width,
    length,
    style,
    withNightstands,
    withFootBench,
    skipBedBody: useTripo,
  });
  hb.position.set(bx, floorY, bz);
  hb.rotation.y = rotY;
  floorG.add(hb);

  if (useTripo && tripoMgr) {
    const fbBed = createCastleSalamBed(A, {
      width,
      length,
      style,
      withNightstands: false,
      withFootBench: false,
      skipBedBody: false,
    });
    fbBed.position.set(bx, floorY, bz);
    fbBed.rotation.y = rotY;
    heroG.add(fbBed);

    // Exact centered, laser-straight Tripo King Bed sitting cleanly between the two nightstands!
    tripoMgr.queuePlacement(heroG, 'assets/castle_salam/castle_luxury_bed_king.glb', {
      pos: [bx, floorY, bz],
      rotY: rotY - Math.PI * 0.5,
      targetWidth: length * 1.00,
      targetHeight: 0.90,
      targetDepth: width * 1.00,
      shadowW: width + 0.45,
      shadowD: length + 0.40,
      fallbackGroup: fbBed,
    });
  }

  // Exact solid collision box covering bed + nightstands + optional foot bench!
  const spanW = width * 0.5 + (withNightstands ? 0.58 : 0.08);
  const footExtra = withFootBench ? 0.56 : 0.05;
  if (facing === '+x') {
    pushCol(cols, wallCoord, bx + length * 0.5 + footExtra, bz - spanW, bz + spanW);
  } else if (facing === '-x') {
    pushCol(cols, bx - length * 0.5 - footExtra, wallCoord, bz - spanW, bz + spanW);
  } else if (facing === '+z') {
    pushCol(cols, bx - spanW, bx + spanW, wallCoord, bz + length * 0.5 + footExtra);
  } else {
    pushCol(cols, bx - spanW, bx + spanW, bz - length * 0.5 - footExtra, wallCoord);
  }
}

/**
 * Builds a complete, realistic 5-star hotel public restroom suite (Travertine marble, illuminated mirrors,
 * twin porcelain vessel sinks, walnut vanity, and 2 private WC cubicles with solid colliders).
 */
export function addPublicRestroomBlock(g, cols, A, { x0, x1, z0, z1, y0, H, title = 'GUEST RESTROOMS' }) {
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  const rw = x1 - x0;
  const rd = z1 - z0;
  box(g, [rw - 0.16, 0.03, rd - 0.16], [cx, y0 + 0.015, cz], A.travertineTile, { castShadow: false });
  box(g, [rw - 0.16, H, 0.08], [cx, y0 + H * 0.5, z0 + 0.10], A.travertineTile, { castShadow: false });
  box(g, [0.08, H, rd - 0.16], [x1 - 0.10, y0 + H * 0.5, cz], A.travertineTile, { castShadow: false });

  // Double-basin marble vanity counter along rear wall (z0 + 0.52)
  const vanW = Math.min(3.2, rw - 1.2);
  solidBox(g, cols, [vanW, 0.82, 0.62], [cx, y0 + 0.41, z0 + 0.46], A.darkWalnut);
  box(g, [vanW + 0.06, 0.05, 0.68], [cx, y0 + 0.84, z0 + 0.46], A.creamMarbleFloor);
  for (const dx of [-vanW * 0.25, vanW * 0.25]) {
    cylinder(g, 0.22, 0.14, 0.12, [cx + dx, y0 + 0.92, z0 + 0.46], A.porcelain, 14);
    cylinder(g, 0.016, 0.018, 0.24, [cx + dx, y0 + 0.98, z0 + 0.24], A.chrome, 8);
  }
  // Illuminated frameless mirror above vanity
  box(g, [vanW - 0.10, 1.15, 0.04], [cx, y0 + 1.62, z0 + 0.16], A.mirror);
  box(g, [vanW - 0.06, 0.05, 0.05], [cx, y0 + 2.24, z0 + 0.18], A.warmCove, { castShadow: false });

  // 2 Private WC Cubicles along the right side wall (x1 - 0.95)
  for (let i = 0; i < 2; i++) {
    const czCub = z1 - 1.15 - i * 1.45;
    if (czCub < z0 + 1.4) continue;
    solidBox(g, cols, [1.55, 2.15, 0.08], [x1 - 0.88, y0 + 1.12, czCub - 0.68], A.darkWalnut);
    solidBox(g, cols, [0.08, 2.15, 1.32], [x1 - 1.65, y0 + 1.12, czCub], A.darkWalnut);
    cylinder(g, 0.18, 0.14, 0.42, [x1 - 0.48, y0 + 0.21, czCub], A.porcelain, 10);
    box(g, [0.16, 0.36, 0.36], [x1 - 0.28, y0 + 0.56, czCub], A.porcelain);
  }
  const pl = createRoomNumberPlaque('WC', title, A);
  pl.position.set(cx - 1.1, y0 + 1.75, z1 + 0.12);
  g.add(pl);
}

/**
 * Helper to build a full enclosed private guest suite bathroom (walls + door + fixtures + colliders!)
 */
function addEnclosedBathroom(g, cols, A, { x0, x1, z0, z1, y0, H, doorAxis = 'x', doorCoord = 0, mode = 'shower', glassWall = null }) {
  const bw = x1 - x0;
  const bd = z1 - z0;
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  // Build only the interior partition boundaries specified by caller; fixtures centered at (cx, cz)
  const bath = createCastleBathroom(A, { mode, width: bw - 0.24, depth: bd - 0.24 });
  bath.position.set(cx, y0, cz);
  g.add(bath);
  // Subtle vanity/tub interior solid collider so player doesn't walk into tub/jacuzzi
  if (mode === 'jacuzzi') {
    pushCol(cols, x0 + 0.1, x0 + 1.65, z0 + 0.1, z0 + 1.65);
  } else if (mode === 'bathtub') {
    pushCol(cols, x0 + 0.1, x0 + 1.05, z0 + 0.1, z0 + 1.65);
  }
  if (glassWall) {
    addPartitionWall(g, cols, { ...glassWall, y0, height: H, mat: A.wallTaupeWarm });
  }
  void doorAxis;
  void doorCoord;
}

/* ============================================================================
 * FLOOR 0 — GF (0.50m): GRAND LOBBY, RECEPTION, MÖVENPICK, BUSINESS CENTER,
 *                       LUGGAGE ROOM, PUBLIC RESTROOMS & DEEP VALET GARAGE
 * ========================================================================== */
export function buildGFInterior(g, hero, cols, A, tripoMgr, mats, { Y, CEIL, Z_BACK, Z_FRONT, W, movenpickMat }) {
  const H = CEIL - Y;

  // Glossy Italian Emperador Diamond Marble Floor (everywhere except the Left Drive-In Valet Garage lx ∈ [-12.8, -7.8], lz ∈ [-10.4, +7.6]!)
  // Rear full-width slab (lz ∈ [-22.2, -10.4])
  box(g, [W - 0.8, 0.10, 11.9], [0, Y - 0.05, -16.35], A.lobbyDiamondMarble, { castShadow: false });
  // Mid/Front Grand Lobby slab (lx ∈ [-7.75, +12.85], lz ∈ [-10.4, +4.55])
  box(g, [20.6, 0.10, 15.0], [2.55, Y - 0.05, -2.92], A.lobbyDiamondMarble, { castShadow: false });
  // Front-Right Wing behind monument & blue curtain glass (lx ∈ [-2.05, +12.85], lz ∈ [+4.45, +7.25])
  box(g, [14.9, 0.10, 2.9], [5.40, Y - 0.05, 5.85], A.lobbyDiamondMarble, { castShadow: false });

  // Ceiling slab with exact Elevator + Stairwell cutouts!
  addSlabWithCutouts(g, CEIL - 0.08, 0.16, A.ceilingWhite, -W * 0.5 + 0.38, W * 0.5 - 0.38, Z_BACK + 0.38, Z_FRONT - 0.38);
  // Stepped White Cove Ceiling Trays & Glowing Golden Recessed Perimeter LED Strips (Slider 0 & Slider 1!)
  for (const [cx, cz, cw, cd] of [[-4.7, 2.2, 4.4, 4.4], [0.2, 0.8, 5.4, 7.6], [7.8, 0.8, 8.8, 10.6], [-2.5, -15.5, 16.0, 9.0]]) {
    box(g, [cw, 0.16, 0.22], [cx, CEIL - 0.24, cz - cd * 0.5], A.ceilingWhite, { castShadow: false });
    box(g, [cw, 0.16, 0.22], [cx, CEIL - 0.24, cz + cd * 0.5], A.ceilingWhite, { castShadow: false });
    box(g, [cw - 0.2, 0.05, 0.09], [cx, CEIL - 0.18, cz - cd * 0.5 + 0.14], A.warmCove, { castShadow: false });
    box(g, [cw - 0.2, 0.05, 0.09], [cx, CEIL - 0.18, cz + cd * 0.5 - 0.14], A.warmCove, { castShadow: false });
  }
  // 4 Wrought-Bronze Edison Ring Chandeliers
  for (const [cx, cz] of [[-4.7, 1.8], [0.0, -1.8], [6.5, 2.1], [-2.2, -14.8]]) {
    const ch = createEdisonRingChandelier(A, 0.90, 0.62);
    ch.position.set(cx, CEIL - 0.14, cz);
    g.add(ch);
  }

  // Classical Molded Cream Wainscoted Perimeter Walls (all backed by outer colliders)
  box(g, [W - 0.8, H, 0.10], [0, Y + H * 0.5, Z_BACK + 0.42], A.wainscotWall, { castShadow: false });
  box(g, [0.10, H, 12.0], [-W * 0.5 + 0.42, Y + H * 0.5, -16.4], A.wainscotWall, { castShadow: false });
  box(g, [0.10, H, 29.2], [W * 0.5 - 0.42, Y + H * 0.5, -7.4], A.wainscotWall, { castShadow: false });
  box(g, [14.9, H, 0.12], [5.40, Y + H * 0.5, 7.22], A.wainscotWall, { castShadow: false });
  pushCol(cols, -2.05, 13.0, 7.12, 7.65);

  // Garage-to-Lobby Dividing Wall (lx = -7.65, lz ∈ [-10.4, +4.55]) WITH Walk-In Valet Glass Door at lz = -4.2!
  addPartitionWall(g, cols, {
    axis: 'z', pos: -7.65, start: -10.4, end: 4.55, y0: Y, height: H,
    mat: A.wainscotWall, doorCenter: -4.2, doorWidth: 1.65, frameMat: A.brassGold,
  });
  // Rear Garage Dividing Wall (lz = -10.4, lx ∈ [-12.8, -7.65])
  addPartitionWall(g, cols, {
    axis: 'x', pos: -10.4, start: -12.85, end: -7.65, y0: Y, height: H, mat: A.wainscotWall,
  });

  // Wall Crystal Sconces & Framed Gold Art
  for (const wz of [-14.0, -8.5, -3.5, 1.2, 4.8]) {
    box(g, [0.09, 0.34, 0.14], [W * 0.5 - 0.52, Y + 2.05, wz], A.crystalGlow, { castShadow: false });
  }
  const lobbyArt = createFramedHotelArt(A, 1.0, 1.32);
  lobbyArt.position.set(-7.52, Y + 1.92, 1.4);
  lobbyArt.rotation.y = Math.PI * 0.5;
  g.add(lobbyArt);

  // Exact Slider 0 Tall Faceted Metallic-Gold Amphora Floor Vases w/ Feathery Pampas Plumes flanking Entrance Doors!
  for (const vx of [-6.55, -2.92]) {
    const vase = createLushArecaPalm(A, { goldVase: true, scale: 0.98 });
    vase.position.set(vx, Y, 3.65);
    g.add(vase);
    pushCol(cols, vx - 0.32, vx + 0.32, 3.33, 3.97);
  }

  // ICONIC SPARKLING HOURGLASS CRYSTAL LIGHT COLUMN + Brass & Red Velvet Stanchions!
  const crystalCol = createHourglassCrystalColumn(A, H - 0.12);
  crystalCol.position.set(-1.5, Y, 1.55);
  g.add(crystalCol);
  pushCol(cols, -2.72, -0.28, 0.33, 2.77);

  // Lobby Elevator Foyer Console Table w/ Two Circular Gold Sculptures (Lobby 3!)
  const sculptConsole = createLobbySculptureConsole(A);
  sculptConsole.position.set(-2.45, Y, -4.45);
  g.add(sculptConsole);
  pushCol(cols, -3.15, -1.75, -4.75, -4.15);

  // GRAND RECEPTION & CONCIERGE FRONT DESK + Backlit "HOTEL Castle Salam Ltd. ★★★" Logo Wall!
  const recX = -4.95;
  const recZ = -6.85;
  addContactShadow(g, 5.8, 1.55, recX, Y, recZ, A);
  solidBox(g, cols, [5.1, 1.10, 0.96], [recX, Y + 0.55, recZ], A.darkWalnut);
  box(g, [5.25, 0.08, 1.08], [recX, Y + 1.14, recZ], A.creamMarbleFloor);
  box(g, [4.90, 0.06, 0.05], [recX, Y + 0.96, recZ + 0.49], A.warmCove);
  for (const mx of [-1.25, 1.25]) box(g, [0.46, 0.30, 0.05], [recX + mx, Y + 1.34, recZ - 0.12], A.blackMetal);
  // Reception Back Feature Wall behind desk (at lz = -9.60, leaving clean passage lx ∈ [-2.4, -1.26] to Rear Wing!)
  addPartitionWall(g, cols, { axis: 'x', pos: -9.60, start: -7.65, end: -2.40, y0: Y, height: H, mat: A.darkWalnut });
  const logoWall = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 2.25), A.receptionLogoMat);
  logoWall.position.set(-5.02, Y + 2.05, -9.48);
  g.add(logoWall);

  // MAIN CHESTERFIELD LOUNGE CLUSTER — REAL PHOTOREALISTIC TRIPO 3D BUTTON-TUFTED LEATHER SOFA & ARMCHAIRS!
  const fbSofa3 = createTuftedSofa(A, { length: 2.35, leatherMat: A.espressoLeather });
  fbSofa3.position.set(5.4, Y, 0.5);
  hero.add(fbSofa3);
  tripoMgr.queuePlacement(hero, 'assets/castle_salam/castle_chesterfield_sofa.glb', {
    pos: [5.4, Y, 0.5], rotY: -Math.PI * 0.5, targetWidth: 0.96, targetHeight: 0.86, targetDepth: 2.32,
    shadowW: 2.6, shadowD: 1.25, fallbackGroup: fbSofa3,
  });
  pushCol(cols, 4.2, 6.6, 0.02, 0.98);

  const fbArmL = createTuftedSofa(A, { length: 1.08, leatherMat: A.espressoLeather });
  fbArmL.position.set(3.4, Y, 2.25); fbArmL.rotation.y = Math.PI * 0.5; hero.add(fbArmL);
  tripoMgr.queuePlacement(hero, 'assets/castle_salam/castle_chesterfield_sofa.glb', {
    pos: [3.4, Y, 2.25], rotY: 0.0, targetWidth: 0.92, targetHeight: 0.84, targetDepth: 1.15,
    shadowW: 1.25, shadowD: 1.35, fallbackGroup: fbArmL,
  });
  pushCol(cols, 2.92, 3.88, 1.68, 2.82);

  const fbArmR = createTuftedSofa(A, { length: 1.08, leatherMat: A.espressoLeather });
  fbArmR.position.set(7.4, Y, 2.25); fbArmR.rotation.y = -Math.PI * 0.5; hero.add(fbArmR);
  tripoMgr.queuePlacement(hero, 'assets/castle_salam/castle_chesterfield_sofa.glb', {
    pos: [7.4, Y, 2.25], rotY: Math.PI, targetWidth: 0.92, targetHeight: 0.84, targetDepth: 1.15,
    shadowW: 1.25, shadowD: 1.35, fallbackGroup: fbArmR,
  });
  pushCol(cols, 6.92, 7.88, 1.68, 2.82);

  addContactShadow(g, 1.65, 1.12, 5.4, Y, 2.25, A);
  const lct = createBeveledSlab(1.38, 0.06, 0.84, 0.04, 0.012, A.warmOak);
  lct.position.set(5.4, Y + 0.44, 2.25);
  g.add(lct);
  solidBox(g, cols, [0.95, 0.40, 0.55], [5.4, Y + 0.20, 2.25], A.darkWalnut);

  // CIRCULAR LASER-CUT PRIVACY SCREEN + TRIPO 3D ROYAL-BLUE FLORAL WINGBACK CHAIRS!
  const screen = createCircularLatticeScreen(A, 3.2, H - 0.25);
  screen.position.set(8.85, Y, 2.3);
  screen.rotation.y = Math.PI * 0.5;
  g.add(screen);
  pushCol(cols, 8.72, 8.98, 0.7, 3.9);
  for (const [wx, wz, ry] of [[10.6, 1.15, -Math.PI * 0.5 + 0.22], [10.6, 3.65, Math.PI * 0.5 - 0.22]]) {
    const fbWb = createWingbackChair(A, A.royalBlueVelvet);
    fbWb.position.set(wx, Y, wz); fbWb.rotation.y = ry + Math.PI * 0.5; hero.add(fbWb);
    tripoMgr.queuePlacement(hero, 'assets/castle_salam/castle_wingback_chair.glb', {
      pos: [wx, Y, wz], rotY: ry, targetHeight: 1.12, shadowW: 1.05, shadowD: 1.05, fallbackGroup: fbWb,
    });
    pushCol(cols, wx - 0.45, wx + 0.45, wz - 0.45, wz + 0.45);
  }
  addContactShadow(g, 0.96, 0.96, 10.55, Y, 2.4, A);
  solidBox(g, cols, [0.76, 0.48, 0.76], [10.55, Y + 0.24, 2.4], A.darkGlass);

  // MÖVENPICK ICE-CREAM & HIGH-TEA CAFÉ BAR + CAFÉ SEATING (East-Mid Right Wing!)
  const mpX = 9.4, mpZ = -6.2;
  addContactShadow(g, 5.0, 1.35, mpX, Y, mpZ, A);
  solidBox(g, cols, [4.6, 1.04, 0.92], [mpX, Y + 0.52, mpZ], A.darkWalnut);
  box(g, [4.72, 0.06, 1.00], [mpX, Y + 1.07, mpZ], A.creamMarbleFloor);
  box(g, [2.1, 0.52, 0.76], [mpX - 0.8, Y + 1.34, mpZ + 0.06], A.clearGlass);
  const scoopCols = [0xfff8dc, 0xf9a8d4, 0x86efac, 0x78350f, 0xfde047];
  for (let s = 0; s < 5; s++) {
    box(g, [0.32, 0.16, 0.42], [mpX - 1.56 + s * 0.38, Y + 1.18, mpZ + 0.06], new THREE.MeshStandardMaterial({ color: scoopCols[s], roughness: 0.52 }));
  }
  const mpSign = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.92), movenpickMat);
  mpSign.position.set(mpX, Y + 2.35, -9.45);
  g.add(mpSign);
  addPartitionWall(g, cols, { axis: 'x', pos: -9.60, start: 5.5, end: 12.8, y0: Y, height: H, mat: A.wainscotWall, doorCenter: 6.8, doorWidth: 1.8, frameMat: A.darkWalnut });
  // 2 Cozy High-Tea Café Tables in front of Mövenpick
  for (const [tx, tz] of [[8.0, -3.2], [10.8, -3.2]]) {
    const cs = createAvenueDiningSet(A);
    cs.position.set(tx, Y, tz);
    g.add(cs);
    pushCol(cols, tx - 0.72, tx + 0.72, tz - 0.72, tz + 0.72);
  }

  // --- REAR PUBLIC HOTEL WING (lz ∈ [-22.2, -9.6]: BUSINESS CENTER, LUGGAGE ROOM & PUBLIC RESTROOMS!) ---
  // Connecting corridor opening along lx ∈ [-1.2, +5.4] around rear of shaft/stairs -> wide corridor at lz ∈ [-12.2, -9.6]
  // 1) EXECUTIVE BUSINESS CENTER & TRAVEL DESK (lx ∈ [-12.8, -3.2], lz ∈ [-22.0, -12.4])
  addPartitionWall(g, cols, { axis: 'x', pos: -12.4, start: -12.8, end: -3.2, y0: Y, height: H, mat: A.wainscotWall, doorCenter: -6.2, doorWidth: 2.0, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'z', pos: -3.2, start: -22.0, end: -12.4, y0: Y, height: H, mat: A.wainscotWall });
  const bcPlaque = createRoomNumberPlaque('BUSINESS', 'EXECUTIVE CENTER & TRAVEL', A);
  bcPlaque.position.set(-4.5, Y + 1.85, -12.28);
  g.add(bcPlaque);
  for (const [dx, dz] of [[-11.2, -16.2], [-11.2, -19.2], [-7.2, -20.4]]) {
    const dk = createCastleWorkDesk(A, { darkWood: true, tanChair: true });
    dk.position.set(dx, Y, dz);
    dk.rotation.y = dx < -9 ? Math.PI * 0.5 : 0;
    g.add(dk);
    pushCol(cols, dx - 0.85, dx + 0.85, dz - 0.55, dz + 0.55);
  }
  const bcSofa = createTuftedSofa(A, { length: 2.4, leatherMat: A.espressoLeather });
  bcSofa.position.set(-4.6, Y, -17.4); bcSofa.rotation.y = -Math.PI * 0.5; g.add(bcSofa);
  pushCol(cols, -5.1, -4.1, -18.7, -16.1);
  // Rich Business Center finishes: area rug, coffee table, framed art, ceiling downlights & potted Areca palm!
  box(g, [3.2, 0.02, 4.2], [-6.6, Y + 0.015, -17.4], A.wavyRugMat, { castShadow: false });
  solidBox(g, cols, [0.95, 0.42, 1.35], [-6.2, Y + 0.21, -17.4], A.darkWalnut);
  const bcPalm = createLushArecaPalm(A, { potHeight: 0.46, scale: 0.92 });
  bcPalm.position.set(-11.8, Y, -21.0); g.add(bcPalm);
  for (const [ax, az, ry] of [[-12.68, -17.6, Math.PI * 0.5], [-8.0, -21.92, 0]]) {
    const art = createFramedHotelArt(A, 1.15, 1.40); art.position.set(ax, Y + 2.05, az); art.rotation.y = ry; g.add(art);
  }
  for (const bx of [-10.5, -7.2, -4.8]) {
    for (const bz of [-15.2, -19.2]) cylinder(g, 0.09, 0.09, 0.02, [bx, CEIL - 0.18, bz], A.warmCove, 8);
  }

  // 2) LUGGAGE & CONCIERGE STORAGE ROOM (lx ∈ [-3.2, +3.6], lz ∈ [-22.0, -13.5])
  addPartitionWall(g, cols, { axis: 'x', pos: -13.5, start: -3.2, end: 3.6, y0: Y, height: H, mat: A.wainscotWall, doorCenter: 0.2, doorWidth: 1.8, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'z', pos: 3.6, start: -22.0, end: -13.5, y0: Y, height: H, mat: A.wainscotWall });
  const lugPl = createRoomNumberPlaque('CONCIERGE', 'LUGGAGE & BELL STORAGE', A);
  lugPl.position.set(1.8, Y + 1.85, -13.38);
  g.add(lugPl);
  // Luggage storage racks + brass bellman cart
  for (const rx of [-2.2, 2.6]) {
    solidBox(g, cols, [0.72, 2.1, 4.4], [rx, Y + 1.05, -18.5], A.darkWalnut);
  }
  solidBox(g, cols, [1.25, 0.22, 0.72], [0.2, Y + 0.20, -17.5], A.crimsonVelvet);
  rodBetween(g, [-0.55, Y + 0.22, -17.5], [-0.55, Y + 1.85, -17.5], 0.025, A.brassGold, 6);
  rodBetween(g, [0.95, Y + 0.22, -17.5], [0.95, Y + 1.85, -17.5], 0.025, A.brassGold, 6);
  rodBetween(g, [-0.55, Y + 1.85, -17.5], [0.95, Y + 1.85, -17.5], 0.025, A.brassGold, 6);

  // 3) GRAND PUBLIC GUEST RESTROOMS — GENTS & LADIES (lx ∈ [+5.6, +12.8], lz ∈ [-22.0, -12.4])
  addPartitionWall(g, cols, { axis: 'x', pos: -12.4, start: 5.6, end: 12.8, y0: Y, height: H, mat: A.wainscotWall, doorCenter: 7.4, doorWidth: 1.55, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'z', pos: 5.6, start: -22.0, end: -12.4, y0: Y, height: H, mat: A.wainscotWall });
  addPublicRestroomBlock(g, cols, A, { x0: 5.7, x1: 12.7, z0: -21.9, z1: -12.5, y0: Y, H, title: 'LOBBY RESTROOMS' });
}

/* ============================================================================
 * FLOOR 1 — 2F (4.50m): THE AVENUE MULTI-CUISINE RESTAURANT, BISTRO-C CAFÉ,
 *                       PRIVATE VIP DINING, CHEF'S OPEN KITCHEN & WASHROOMS
 * ========================================================================== */
export function build2FInterior(g, cols, A, { Y, CEIL, Z_BACK, Z_FRONT, W }) {
  const H = CEIL - Y;
  addSlabWithCutouts(g, Y - 0.11, 0.22, A.creamMarbleFloor, -W * 0.5 + 0.35, W * 0.5 - 0.35, Z_BACK + 0.35, Z_FRONT - 0.35);
  addSlabWithCutouts(g, CEIL + 0.09, 0.18, A.ceilingWhite, -W * 0.5 + 0.38, W * 0.5 - 0.38, Z_BACK + 0.38, Z_FRONT - 0.38);
  box(g, [W - 0.8, H, 0.10], [0, Y + H * 0.5, Z_BACK + 0.42], A.wallTaupeWarm, { castShadow: false });
  box(g, [0.10, H, 29.2], [W * 0.5 - 0.42, Y + H * 0.5, -7.4], A.wallTaupeWarm, { castShadow: false });

  // Suspended Black Track-Lighting Frames w/ Warm Spotlights across entire dining floor
  for (const [fx, fz] of [[-9.2, 2.2], [-5.2, 2.2], [-7.2, -3.5], [-7.2, -9.8], [8.8, 1.8], [8.8, -3.2], [9.2, -16.5]]) {
    const fy = CEIL - 0.55;
    rodBetween(g, [fx - 1.2, fy, fz - 1.2], [fx + 1.2, fy, fz - 1.2], 0.025, A.blackMetal, 4);
    rodBetween(g, [fx - 1.2, fy, fz + 1.2], [fx + 1.2, fy, fz + 1.2], 0.025, A.blackMetal, 4);
    rodBetween(g, [fx - 1.2, fy, fz - 1.2], [fx - 1.2, fy, fz + 1.2], 0.025, A.blackMetal, 4);
    rodBetween(g, [fx + 1.2, fy, fz - 1.2], [fx + 1.2, fy, fz + 1.2], 0.025, A.blackMetal, 4);
    for (const [sx, sz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
      cylinder(g, 0.012, 0.012, 0.55, [fx + sx, fy + 0.275, fz + sz], A.blackMetal, 4);
      cylinder(g, 0.06, 0.075, 0.12, [fx + sx, fy - 0.08, fz + sz], A.edisonBulb, 6);
    }
  }

  // "The Avenue" Entrance Screen & Burgundy Marble Columns (Avenue 1!)
  const px = -2.2;
  solidBox(g, cols, [0.58, H, 0.58], [px, Y + H * 0.5, 4.6], A.burgundyMarble);
  solidBox(g, cols, [0.58, H, 0.58], [px, Y + H * 0.5, 0.6], A.burgundyMarble);
  solidBox(g, cols, [0.58, H, 0.58], [px, Y + H * 0.5, -3.6], A.burgundyMarble);
  for (let z = 1.0; z <= 4.25; z += 0.42) box(g, [0.08, H - 0.2, 0.05], [px, Y + H * 0.5, z], A.bronzeMetal);
  for (let hy = Y + 0.4; hy <= CEIL - 0.3; hy += 0.45) box(g, [0.08, 0.05, 3.45], [px, hy, 2.6], A.bronzeMetal);
  pushCol(cols, px - 0.35, px + 0.35, 0.35, 4.9);
  const avSign = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 0.96), A.avenueSignMat);
  avSign.rotation.y = Math.PI * 0.5;
  avSign.position.set(px + 0.12, Y + 2.35, 2.6);
  g.add(avSign);

  // EXPANSIVE 19m CARAMEL DIAMOND-QUILTED LEATHER BANQUETTE WALL + OVERHEAD MATCHING TUFTED CEILING SOFFIT (Avenue 2!)
  box(g, [0.18, H - 0.2, 19.2], [-12.68, Y + H * 0.5, -3.2], A.quiltedCaramelWall, { castShadow: false });
  box(g, [2.35, 0.22, 19.2], [-11.55, CEIL - 0.18, -3.2], A.quiltedCaramelWall, { castShadow: false });
  box(g, [0.08, 0.06, 19.0], [-12.50, CEIL - 0.34, -3.2], A.warmCove, { castShadow: false });
  box(g, [0.08, 0.06, 19.0], [-10.42, CEIL - 0.30, -3.2], A.warmCove, { castShadow: false });
  const banqSeat = createBeveledSlab(0.68, 0.22, 18.4, 0.04, 0.02, A.caramelLeather);
  banqSeat.position.set(-12.22, Y + 0.42, -3.2); g.add(banqSeat);
  box(g, [0.64, 0.32, 18.3], [-12.22, Y + 0.16, -3.2], A.darkWalnut);
  const banqBack = createBeveledSlab(0.18, 0.95, 18.4, 0.04, 0.02, A.quiltedCaramelWall);
  banqBack.position.set(-12.50, Y + 0.96, -3.2); g.add(banqBack);
  pushCol(cols, -12.85, -11.75, -12.5, 6.2);

  for (const tz of [-11.0, -8.4, -5.8, -3.2, -0.6, 2.0, 4.6]) {
    addContactShadow(g, 1.3, 2.0, -11.15, Y, tz, A);
    const tbTop = createBeveledSlab(0.95, 0.05, 1.75, 0.03, 0.01, A.creamMarbleFloor);
    tbTop.position.set(-11.15, Y + 0.75, tz); g.add(tbTop);
    cylinder(g, 0.06, 0.09, 0.72, [-11.15, Y + 0.36, tz], A.blackMetal, 8);
    pushCol(cols, -11.65, -10.65, tz - 0.88, tz + 0.88);
    for (const dz of [-0.45, 0.45]) {
      const ch = createAvenueDiningChair(A);
      ch.position.set(-10.35, Y, tz + dz); ch.rotation.y = -Math.PI * 0.5; g.add(ch);
      const nap = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.13, 4), A.tealNapkin);
      nap.position.set(-11.35, Y + 0.85, tz + dz); g.add(nap);
    }
  }

  for (let i = 0; i < 10; i++) box(g, [0.06, H - 0.1, 0.12], [-7.4, Y + H * 0.5, -1.5 + i * 0.28], A.warmOak);
  pushCol(cols, -7.52, -7.28, -1.6, 1.2);
  solidBox(g, cols, [0.55, H, 0.55], [-6.2, Y + H * 0.5, 4.4], A.burgundyMarble);

  // Main Floor Dining Sets across The Avenue
  for (const [tx, tz] of [[-8.0, 4.4], [-4.5, 4.4], [-4.8, 0.8], [-8.0, -3.2], [-4.6, -3.2], [-8.0, -7.8], [-4.6, -7.8]]) {
    const set = createAvenueDiningSet(A); set.position.set(tx, Y, tz); g.add(set);
    pushCol(cols, tx - 0.72, tx + 0.72, tz - 0.72, tz + 0.72);
  }

  // Long Live Hot-Buffet & Salad Counter dividing Main Dining from Chef's Kitchen Pass!
  const buffet = createBuffetStation(A, 7.6);
  buffet.position.set(-7.6, Y, -12.6);
  g.add(buffet);
  pushCol(cols, -11.5, -3.7, -13.15, -12.05);

  // BISTRO-C SPECIALTY CAFÉ & PATISSERIE (Front-Right Wing, lx ∈ [+4.2, +12.8], lz ∈ [-4.2, +7.2])
  for (let i = 0; i < 12; i++) box(g, [0.08, H - 0.1, 0.14], [4.3, Y + H * 0.5, 1.0 + i * 0.45], A.warmOak);
  pushCol(cols, 4.15, 4.45, 0.85, 6.2);
  solidBox(g, cols, [4.6, 1.04, 0.90], [9.4, Y + 0.52, -4.4], A.burgundyMarble);
  box(g, [4.72, 0.06, 0.98], [9.4, Y + 1.07, -4.4], A.creamMarbleFloor);
  box(g, [1.8, 0.48, 0.65], [8.2, Y + 1.32, -4.4], A.clearGlass);
  const bcPlaque = createRoomNumberPlaque('BISTRO-C', 'SPECIALTY DINING & CAFÉ', A);
  bcPlaque.position.set(4.3, Y + 2.35, 0.55); bcPlaque.rotation.y = -Math.PI * 0.5; g.add(bcPlaque);
  for (const [tx, tz] of [[6.8, 4.0], [10.6, 4.0], [6.8, 0.2], [10.6, 0.2]]) {
    const set = createAvenueDiningSet(A); set.position.set(tx, Y, tz); g.add(set);
    pushCol(cols, tx - 0.72, tx + 0.72, tz - 0.72, tz + 0.72);
  }

  // --- REAR 2F SPACES: CHEF'S OPEN KITCHEN PASS, PRIVATE VIP FAMILY DINING & 2F WASHROOMS! ---
  // 1) Chef's Open Kitchen & Live Grill (lx ∈ [-12.8, -2.6], lz ∈ [-22.0, -14.8])
  addPartitionWall(g, cols, { axis: 'x', pos: -14.8, start: -12.8, end: -2.6, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -4.2, doorWidth: 1.8, frameMat: A.chrome });
  addPartitionWall(g, cols, { axis: 'z', pos: -2.6, start: -22.0, end: -14.8, y0: Y, height: H, mat: A.wallTaupeWarm });
  solidBox(g, cols, [6.4, 0.92, 1.05], [-8.5, Y + 0.46, -18.5], A.chrome);
  box(g, [6.6, 0.55, 1.25], [-8.5, CEIL - 0.85, -18.5], A.chrome);
  solidBox(g, cols, [8.2, 0.92, 0.85], [-8.0, Y + 0.46, -21.4], A.chrome);
  const kPl = createRoomNumberPlaque('KITCHEN', 'THE AVENUE CULINARY PASS', A);
  kPl.position.set(-5.6, Y + 1.85, -14.68); g.add(kPl);

  // 2) 2F Guest Restrooms (lx ∈ [-2.6, +4.8], lz ∈ [-22.0, -14.8])
  addPartitionWall(g, cols, { axis: 'x', pos: -14.8, start: -2.6, end: 4.8, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: 1.0, doorWidth: 1.5, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'z', pos: 4.8, start: -22.0, end: -14.8, y0: Y, height: H, mat: A.wallTaupeWarm });
  addPublicRestroomBlock(g, cols, A, { x0: -2.5, x1: 4.7, z0: -21.9, z1: -14.9, y0: Y, H, title: '2F DINING RESTROOMS' });

  // 3) Private VIP Family Dining Room (lx ∈ [+5.6, +12.8], lz ∈ [-22.0, -10.5])
  addPartitionWall(g, cols, { axis: 'z', pos: 5.6, start: -22.0, end: -10.5, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: -12.4, doorWidth: 2.0, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'x', pos: -10.5, start: 5.6, end: 12.8, y0: Y, height: H, mat: A.wallCreamLight });
  const vipPl = createRoomNumberPlaque('VIP DINING', 'PRIVATE FAMILY SALON · 12 PAX', A);
  vipPl.position.set(5.48, Y + 1.85, -13.6); vipPl.rotation.y = -Math.PI * 0.5; g.add(vipPl);
  solidBox(g, cols, [1.55, 0.74, 4.8], [9.4, Y + 0.37, -16.4], A.darkWalnut);
  for (let i = 0; i < 4; i++) {
    const cz = -18.2 + i * 1.20;
    const cL = createAvenueDiningChair(A, A.crimsonVelvet, A.darkWalnut); cL.position.set(8.25, Y, cz); cL.rotation.y = Math.PI * 0.5; g.add(cL);
    const cR = createAvenueDiningChair(A, A.crimsonVelvet, A.darkWalnut); cR.position.set(10.55, Y, cz); cR.rotation.y = -Math.PI * 0.5; g.add(cR);
  }
}

/* ============================================================================
 * FLOOR 2 — 3F (9.20m): GRAND BALLROOM (DUAL VENUE) + 3 CORPORATE CONFERENCE HALLS
 *                       (100 PAX, 80 PAX, 30 PAX — EXACT OFFICIAL SPECS!)
 * ========================================================================== */
export function build3FInterior(g, cols, A, { Y, CEIL, Z_BACK, Z_FRONT, W, confScreenMat }) {
  const H = CEIL - Y;
  addSlabWithCutouts(g, Y - 0.11, 0.22, A.creamMarbleFloor, -W * 0.5 + 0.35, W * 0.5 - 0.35, Z_BACK + 0.35, Z_FRONT - 0.35);
  addSlabWithCutouts(g, CEIL + 0.09, 0.18, A.ceilingWhite, -W * 0.5 + 0.38, W * 0.5 - 0.38, Z_BACK + 0.38, Z_FRONT - 0.38);
  box(g, [W - 0.8, H, 0.10], [0, Y + H * 0.5, Z_BACK + 0.42], A.wallCreamLight, { castShadow: false });
  box(g, [0.10, H, 29.2], [-W * 0.5 + 0.42, Y + H * 0.5, -7.4], A.wallCreamLight, { castShadow: false });
  box(g, [0.10, H, 29.2], [W * 0.5 - 0.42, Y + H * 0.5, -7.4], A.wallConfGrey, { castShadow: false });

  // Ballroom Crystal Ceiling Flush-Mounts & Recessed Golden Cove Strips
  for (const [cx, cz] of [[-8.2, 2.0], [-3.8, 2.0], [-7.5, -5.5], [-7.5, -13.8], [8.8, 1.5], [9.2, -9.0], [9.2, -18.0]]) {
    cylinder(g, 0.62, 0.62, 0.12, [cx, CEIL - 0.06, cz], A.crystalGlow, 14);
    box(g, [3.4, 0.04, 0.08], [cx, CEIL - 0.03, cz + 1.5], A.warmCove, { castShadow: false });
    box(g, [3.4, 0.04, 0.08], [cx, CEIL - 0.03, cz - 1.5], A.warmCove, { castShadow: false });
  }

  // GRAND BALLROOM & BANQUET HALL (Entire Left Wing + Rear Left, lx ∈ [-12.8, +3.6], lz ∈ [-22.0, +7.2]!)
  // Raised VIP Wedding & Seminar Stage along East Wall (lx = -11.4, lz ∈ [-3.2, +4.2])
  solidBox(g, cols, [2.45, 0.24, 7.2], [-11.35, Y + 0.12, 0.5], A.crimsonVelvet);
  for (const jz of [-2.05, 3.05]) {
    const jali = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 3.10), A.ballroomJaliMat);
    jali.rotation.y = Math.PI * 0.5;
    jali.position.set(-12.52, Y + 1.75, jz);
    g.add(jali);
  }
  box(g, [0.12, 3.10, 2.6], [-12.55, Y + 1.75, 0.5], A.warmOak);
  box(g, [0.14, 0.07, 2.66], [-12.50, Y + 3.30, 0.5], A.warmCove);
  box(g, [0.88, 0.78, 3.4], [-11.15, Y + 0.63, 0.5], A.ivoryLeather);
  box(g, [0.04, 0.55, 2.6], [-10.69, Y + 0.58, 0.5], A.plumCloth);
  for (const cz of [-1.0, -0.35, 0.35, 1.0]) {
    const ch = createAvenueDiningChair(A, A.crimsonVelvet, A.brassGold);
    ch.position.set(-11.95, Y + 0.24, 0.5 + cz); ch.rotation.y = Math.PI * 0.5; g.add(ch);
  }
  solidBox(g, cols, [0.58, 1.15, 0.68], [-10.55, Y + 0.82, 2.85], A.darkWalnut);

  // 10 Draped Pleated Royal-Plum Satin Banquet Tables spanning the huge Grand Ballroom!
  for (const [bx, bz] of [
    [-7.2, 4.4], [-3.4, 4.4], [0.6, 4.2],
    [-7.2, 0.4], [-3.4, 0.4],
    [-7.4, -4.6], [-3.6, -4.6],
    [-9.2, -12.6], [-5.0, -12.6], [-7.2, -17.8],
  ]) {
    const bq = createBallroomBanquetSet(A); bq.position.set(bx, Y, bz); g.add(bq);
    pushCol(cols, bx - 0.96, bx + 0.96, bz - 0.96, bz + 0.96);
  }
  // Event Banquet Buffet & Pre-Function Registration Counter along rear left wall
  const bqBuf = createBuffetStation(A, 6.2);
  bqBuf.position.set(-7.4, Y, -21.2); g.add(bqBuf);
  pushCol(cols, -10.6, -4.2, -21.8, -20.6);

  // --- RIGHT WING: ALL 3 CORPORATE CONFERENCE & MEETING ROOMS (100 PAX, 80 PAX, 30 PAX!) ---
  // 1) GRAND CONFERENCE HALL A — 100 PAX (lx ∈ [+5.6, +12.8], lz ∈ [-4.2, +7.2] — leaves wide open stairwell foyer!)
  addPartitionWall(g, cols, {
    axis: 'z', pos: 5.6, start: -4.2, end: 7.2, y0: Y, height: H,
    mat: A.wallConfGrey, doorCenter: -0.8, doorWidth: 2.1, frameMat: A.darkWalnut,
  });
  addPartitionWall(g, cols, { axis: 'x', pos: -4.2, start: 5.6, end: 12.95, y0: Y, height: H, mat: A.wallConfGrey });
  const confPlaque = createRoomNumberPlaque('HALL A', 'CONFERENCE HALL · 100 PAX', A);
  confPlaque.position.set(5.48, Y + 2.35, -0.8); confPlaque.rotation.y = -Math.PI * 0.5; g.add(confPlaque);
  const confWave = createConferenceWaveArt(A, 10.6); confWave.position.set(12.56, Y + 1.85, 1.5); g.add(confWave);
  const projScr = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.35), confScreenMat);
  projScr.position.set(9.2, Y + 2.05, -4.08); g.add(projScr);
  solidBox(g, cols, [0.88, 0.74, 7.0], [7.35, Y + 0.37, 1.4], A.warmOak);
  solidBox(g, cols, [0.88, 0.74, 7.0], [11.05, Y + 0.37, 1.4], A.warmOak);
  solidBox(g, cols, [4.58, 0.74, 0.88], [9.20, Y + 0.37, 4.9], A.warmOak);
  for (let i = 0; i < 5; i++) {
    const cz = -1.4 + i * 1.40;
    const chL = createSwivelOfficeChair(A, A.blackLeather); chL.position.set(6.55, Y, cz); chL.rotation.y = -Math.PI * 0.5; g.add(chL);
    const chR = createSwivelOfficeChair(A, A.blackLeather); chR.position.set(11.85, Y, cz); chR.rotation.y = Math.PI * 0.5; g.add(chR);
  }
  for (const cx of [8.1, 9.2, 10.3]) {
    const chB = createSwivelOfficeChair(A, A.blackLeather); chB.position.set(cx, Y, 5.75); g.add(chB);
  }

  // 2) SEMINAR HALL B — 80 PAX (lx ∈ [+5.6, +12.8], lz ∈ [-14.2, -4.2], classroom setup!)
  addPartitionWall(g, cols, {
    axis: 'z', pos: 5.6, start: -14.2, end: -9.6, y0: Y, height: H,
    mat: A.wallConfGrey, doorCenter: -11.6, doorWidth: 1.9, frameMat: A.darkWalnut,
  });
  addPartitionWall(g, cols, { axis: 'x', pos: -14.2, start: 5.6, end: 12.95, y0: Y, height: H, mat: A.wallConfGrey });
  const semPl = createRoomNumberPlaque('HALL B', 'SEMINAR HALL · 80 PAX', A);
  semPl.position.set(5.48, Y + 2.15, -13.0); semPl.rotation.y = -Math.PI * 0.5; g.add(semPl);
  const scrB = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.1), confScreenMat);
  scrB.position.set(9.2, Y + 2.05, -4.34); scrB.rotation.y = Math.PI; g.add(scrB);
  for (const rz of [-7.4, -10.0, -12.6]) {
    solidBox(g, cols, [5.2, 0.74, 0.72], [9.4, Y + 0.37, rz], A.warmOak);
    box(g, [5.26, 0.04, 0.76], [9.4, Y + 0.75, rz], A.darkWalnut);
    for (const cx of [7.6, 8.8, 10.0, 11.2]) {
      const ch = createSwivelOfficeChair(A, A.blackLeather); ch.position.set(cx, Y, rz - 0.65); g.add(ch);
      box(g, [0.24, 0.015, 0.32], [cx, Y + 0.78, rz - 0.06], A.porcelain);
      cylinder(g, 0.025, 0.025, 0.14, [cx + 0.22, Y + 0.84, rz + 0.12], A.clearGlass, 6);
    }
  }

  // 3) EXECUTIVE BOARDROOM C — 30 PAX (lx ∈ [+5.6, +12.8], lz ∈ [-22.0, -14.2])
  addPartitionWall(g, cols, {
    axis: 'z', pos: 5.6, start: -22.0, end: -14.2, y0: Y, height: H,
    mat: A.wallConfGrey, doorCenter: -17.5, doorWidth: 1.8, frameMat: A.darkWalnut,
  });
  const brPl = createRoomNumberPlaque('BOARDROOM', 'EXECUTIVE SUITE · 30 PAX', A);
  brPl.position.set(5.48, Y + 2.15, -19.0); brPl.rotation.y = -Math.PI * 0.5; g.add(brPl);
  solidBox(g, cols, [1.65, 0.75, 4.6], [9.4, Y + 0.375, -18.2], A.darkWalnut);
  for (let i = 0; i < 4; i++) {
    const cz = -19.8 + i * 1.08;
    const cL = createSwivelOfficeChair(A, A.caramelLeather); cL.position.set(8.2, Y, cz); cL.rotation.y = Math.PI * 0.5; g.add(cL);
    const cR = createSwivelOfficeChair(A, A.caramelLeather); cR.position.set(10.6, Y, cz); cR.rotation.y = -Math.PI * 0.5; g.add(cR);
  }

  // 4) 3F Event Washrooms behind Elevator/Stairwell (lx ∈ [-2.0, +4.8], lz ∈ [-22.0, -14.5])
  addPartitionWall(g, cols, { axis: 'x', pos: -14.5, start: -2.0, end: 4.8, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: 1.2, doorWidth: 1.5, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'z', pos: -2.0, start: -22.0, end: -14.5, y0: Y, height: H, mat: A.wallCreamLight });
  addPartitionWall(g, cols, { axis: 'z', pos: 4.8, start: -22.0, end: -14.5, y0: Y, height: H, mat: A.wallCreamLight });
  addPublicRestroomBlock(g, cols, A, { x0: -1.9, x1: 4.7, z0: -21.9, z1: -14.6, y0: Y, H, title: '3F EVENT RESTROOMS' });
}

/* ============================================================================
 * FLOOR 3 — 4F (13.40m): 8 COMPLETE LUXURY GUEST ROOMS & SUITES (401–408)
 *                        + GRAND CARPETED T-SHAPED HOTEL CORRIDOR & HOUSEKEEPING
 * ========================================================================== */
export function build4FInterior(g, hero, cols, A, tripoMgr, { Y, CEIL, Z_BACK, Z_FRONT, W }) {
  const H = CEIL - Y;
  addSlabWithCutouts(g, Y - 0.11, 0.22, A.creamMarbleFloor, -W * 0.5 + 0.35, W * 0.5 - 0.35, Z_BACK + 0.35, Z_FRONT - 0.35);
  addSlabWithCutouts(g, CEIL + 0.09, 0.18, A.ceilingWhite, -W * 0.5 + 0.38, W * 0.5 - 0.38, Z_BACK + 0.38, Z_FRONT - 0.38);
  box(g, [W - 0.8, H, 0.10], [0, Y + H * 0.5, Z_BACK + 0.42], A.wallTaupeWarm, { castShadow: false });
  box(g, [0.10, H, 29.2], [-W * 0.5 + 0.42, Y + H * 0.5, -7.4], A.wallTaupeWarm, { castShadow: false });
  box(g, [0.10, H, 29.2], [W * 0.5 - 0.42, Y + H * 0.5, -7.4], A.wallTaupeWarm, { castShadow: false });

  // Grand T-Shaped Carpeted Guestroom Corridor:
  //   East-West Front Spine: lz ∈ [-4.6, -2.0], lx ∈ [-12.6, +12.6]
  //   North-South Rear Wing Spine: lx ∈ [-1.6, +1.6], lz ∈ [-22.0, -9.8] + connecting cross-hall lz ∈ [-12.2, -9.8]
  box(g, [W - 1.2, 0.02, 2.3], [0, Y + 0.012, -3.2], A.corridorCarpet, { castShadow: false });
  box(g, [2.6, 0.02, 12.2], [0.0, Y + 0.012, -15.8], A.corridorCarpet, { castShadow: false });
  box(g, [10.4, 0.02, 2.2], [-4.2, Y + 0.012, -11.0], A.corridorCarpet, { castShadow: false });
  for (let cx = -11.0; cx <= 11.0; cx += 3.6) cylinder(g, 0.08, 0.08, 0.02, [cx, CEIL - 0.01, -3.2], A.warmCove, 8);
  for (let cz = -12.0; cz >= -21.0; cz -= 3.0) cylinder(g, 0.08, 0.08, 0.02, [0.0, CEIL - 0.01, cz], A.warmCove, 8);

  // --- FRONT WING: 4 SPACIOUS GUEST SUITES (401–404, lz ∈ [-2.0, +7.2], 9.2m DEEP EACH!) ---
  const frontRooms = [
    { num: '401', sub: 'STANDARD SINGLE', x0: -12.8, x1: -6.4, doorX: -9.6 },
    { num: '402', sub: 'SUPERIOR SINGLE', x0: -6.4, x1: 0.0, doorX: -3.2 },
    { num: '403', sub: 'SUPERIOR DOUBLE', x0: 0.0, x1: 6.4, doorX: 3.2 },
    { num: '404', sub: 'JUNIOR SUITE', x0: 6.4, x1: 12.8, doorX: 9.6 },
  ];
  for (const rm of frontRooms) {
    addPartitionWall(g, cols, { axis: 'x', pos: -2.0, start: rm.x0, end: rm.x1, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: rm.doorX, doorWidth: 1.48, frameMat: A.darkWalnut });
    const pl = createRoomNumberPlaque(rm.num, rm.sub, A); pl.position.set(rm.doorX + 1.05, Y + 1.78, -2.10); pl.rotation.y = Math.PI; g.add(pl);
  }
  for (const dx of [-6.4, 0.0, 6.4]) addPartitionWall(g, cols, { axis: 'z', pos: dx, start: -2.0, end: 7.2, y0: Y, height: H, mat: A.wallTaupeWarm });

  // 401 Standard Single (Bed FLUSH against East wall -12.70!)
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+x', wallCoord: -12.70, centerAlong: 1.8, floorY: Y, width: 1.55, length: 2.05, style: 'slat' });
  const desk401 = createCastleWorkDesk(A); desk401.position.set(-7.6, Y, 5.2); desk401.rotation.y = -Math.PI * 0.5; g.add(desk401);
  pushCol(cols, -8.1, -7.1, 4.4, 6.0);
  const tv401 = createCastleTVAndMinibar(A); tv401.position.set(-6.62, Y, 1.8); tv401.rotation.y = -Math.PI * 0.5; g.add(tv401);
  const ward401 = createWardrobe(A, false); ward401.position.set(-7.4, Y, -1.52); g.add(ward401); pushCol(cols, -8.3, -6.5, -1.9, -1.1);
  addPartitionWall(g, cols, { axis: 'x', pos: 4.5, start: -12.75, end: -10.0, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -11.3, doorWidth: 1.05, frameMat: A.warmOak });
  addPartitionWall(g, cols, { axis: 'z', pos: -10.0, start: 4.5, end: 7.2, y0: Y, height: H, mat: A.wallTaupeWarm });
  addEnclosedBathroom(g, cols, A, { x0: -12.7, x1: -10.0, z0: 4.5, z1: 7.1, y0: Y, H, mode: 'shower' });

  // 402 Superior Single (Bed FLUSH against wall -6.32 + Glass-Walled Bathtub En-Suite!)
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+x', wallCoord: -6.30, centerAlong: 1.9, floorY: Y, width: 1.72, length: 2.08, style: 'oakChannel' });
  const desk402 = createCastleWorkDesk(A); desk402.position.set(-1.3, Y, 5.4); desk402.rotation.y = -Math.PI * 0.5; g.add(desk402);
  pushCol(cols, -1.8, -0.8, 4.6, 6.2);
  const tv402 = createCastleTVAndMinibar(A); tv402.position.set(-0.24, Y, 1.9); tv402.rotation.y = -Math.PI * 0.5; g.add(tv402);
  const ward402 = createWardrobe(A, false); ward402.position.set(-1.2, Y, -1.52); g.add(ward402); pushCol(cols, -2.1, -0.3, -1.9, -1.1);
  addPartitionWall(g, cols, { axis: 'x', pos: 4.4, start: -6.3, end: -3.5, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -4.9, doorWidth: 1.05, frameMat: A.warmOak });
  addEnclosedBathroom(g, cols, A, {
    x0: -6.3, x1: -3.5, z0: 4.4, z1: 7.1, y0: Y, H, mode: 'bathtub',
    glassWall: { axis: 'z', pos: -3.5, start: 4.4, end: 7.2, glassWindow: { center: 5.8, width: 1.85, sillY: 0.78, topY: 2.25, glassMat: A.clearGlass } },
  });

  // 403 Superior Double (1:1 Sup Dbl 0..6 — Bed FLUSH against wall +0.10 + Arching Lamp + Wavy Rug + Glass Shower!)
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+x', wallCoord: 0.10, centerAlong: 2.0, floorY: Y, width: 2.15, length: 2.10, style: 'oakChannel' });
  const archLamp = createArchingFloorLamp(A); archLamp.position.set(0.55, Y, 3.65); archLamp.rotation.y = -0.35; g.add(archLamp);
  box(g, [2.15, 0.02, 1.65], [3.5, Y + 0.015, 2.2], A.wavyRugMat, { castShadow: false });
  const desk403 = createCastleWorkDesk(A); desk403.position.set(5.65, Y, 5.55); desk403.rotation.y = -Math.PI * 0.5; g.add(desk403);
  pushCol(cols, 5.15, 6.15, 4.75, 6.35);
  for (const [ax, az, ry] of [[3.55, 5.75, Math.PI], [5.45, 3.25, -Math.PI * 0.5]]) {
    const ac = createTuftedSofa(A, { length: 0.92, leatherMat: A.caramelLeather }); ac.position.set(ax, Y, az); ac.rotation.y = ry; g.add(ac);
    pushCol(cols, ax - 0.45, ax + 0.45, az - 0.45, az + 0.45);
  }
  cylinder(g, 0.36, 0.36, 0.04, [4.25, Y + 0.46, 4.15], A.darkGlass, 12);
  cylinder(g, 0.04, 0.16, 0.44, [4.25, Y + 0.22, 4.15], A.chrome, 8);
  box(g, [4.8, 0.04, 0.10], [3.2, CEIL - 0.04, 2.4], A.warmCove, { castShadow: false });
  const ac403 = createSplitACUnit(A); ac403.position.set(4.5, Y + 2.85, 6.92); ac403.rotation.y = Math.PI; g.add(ac403);
  const art403 = createFramedHotelArt(A, 0.72, 0.92); art403.position.set(0.16, Y + 1.92, 0.25); art403.rotation.y = Math.PI * 0.5; g.add(art403);
  const tv403 = createCastleTVAndMinibar(A); tv403.position.set(6.16, Y, 1.45); tv403.rotation.y = -Math.PI * 0.5; g.add(tv403);
  const ward403 = createWardrobe(A, false); ward403.position.set(5.2, Y, -1.52); g.add(ward403); pushCol(cols, 4.3, 6.1, -1.9, -1.1);
  addPartitionWall(g, cols, { axis: 'x', pos: 4.5, start: 0.1, end: 2.85, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: 1.45, doorWidth: 1.05, frameMat: A.warmOak });
  addEnclosedBathroom(g, cols, A, {
    x0: 0.1, x1: 2.85, z0: 4.5, z1: 7.1, y0: Y, H, mode: 'shower',
    glassWall: { axis: 'z', pos: 2.85, start: 4.5, end: 7.2, glassWindow: { center: 5.8, width: 1.80, sillY: 0.78, topY: 2.25, glassMat: A.clearGlass } },
  });
  box(g, [0.42, 2.85, 0.14], [3.3, Y + 1.52, 7.02], A.drapeBrown);
  box(g, [0.42, 2.85, 0.14], [6.0, Y + 1.52, 7.02], A.drapeBrown);

  // 404 Junior Suite (Heritage Mahogany + Tripo Luxury Bed FLUSH against wall +6.50 + Striped Salon!)
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+x', wallCoord: 6.50, centerAlong: 1.8, floorY: Y, width: 1.88, length: 2.08, style: 'heritage', useTripo: true });
  for (const [ax, az, ry] of [[10.8, 3.6, -Math.PI * 0.5], [9.6, 5.4, Math.PI]]) {
    const ch = createTuftedSofa(A, { length: 0.96, leatherMat: A.stripedFabric }); ch.position.set(ax, Y, az); ch.rotation.y = ry; g.add(ch);
    pushCol(cols, ax - 0.48, ax + 0.48, az - 0.48, az + 0.48);
  }
  solidBox(g, cols, [0.85, 0.42, 0.52], [9.6, Y + 0.21, 3.9], A.darkWalnut);
  const tv404 = createCastleTVAndMinibar(A); tv404.position.set(12.42, Y, 1.8); tv404.rotation.y = -Math.PI * 0.5; g.add(tv404);
  const ward404 = createWardrobe(A, true); ward404.position.set(11.4, Y, -1.52); g.add(ward404); pushCol(cols, 10.5, 12.3, -1.9, -1.1);
  box(g, [3.2, 2.75, 0.10], [10.8, Y + 1.50, 7.02], A.drapeCream);
  box(g, [3.3, 0.36, 0.18], [10.8, Y + 2.88, 6.96], A.crimsonVelvet);
  addPartitionWall(g, cols, { axis: 'x', pos: 4.5, start: 6.5, end: 9.1, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: 7.75, doorWidth: 1.05, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'z', pos: 9.1, start: 4.5, end: 7.2, y0: Y, height: H, mat: A.wallTaupeWarm });
  addEnclosedBathroom(g, cols, A, { x0: 6.5, x1: 9.1, z0: 4.5, z1: 7.1, y0: Y, H, mode: 'shower' });

  // --- REAR WING: 4 MORE COMPLETE SPACIOUS GUEST SUITES (405–408, lz ∈ [-22.0, -9.8]!) ---
  // Wide 2.1m carpeted gallery passage at lx ∈ [-3.4, -1.26] beside Elevator Shaft connecting Front & Rear Corridors!
  addPartitionWall(g, cols, { axis: 'x', pos: -4.6, start: -12.8, end: -3.4, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -9.0, doorWidth: 1.5, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'x', pos: -4.6, start: 5.6, end: 12.8, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: 9.0, doorWidth: 1.5, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'z', pos: -3.4, start: -9.8, end: -4.6, y0: Y, height: H, mat: A.wallTaupeWarm });
  addPartitionWall(g, cols, { axis: 'x', pos: -9.8, start: -12.8, end: -3.4, y0: Y, height: H, mat: A.wallTaupeWarm });
  box(g, [2.0, 0.02, 7.6], [-2.35, Y + 0.012, -8.2], A.corridorCarpet, { castShadow: false });
  // 405 Executive Guest Lounge & Study (lx ∈ [-12.8, -3.4], lz ∈ [-9.8, -4.6])
  const pl405 = createRoomNumberPlaque('405', 'GUEST LOUNGE & STUDY', A); pl405.position.set(-7.6, Y + 1.78, -4.48); g.add(pl405);
  const lngSofa = createTuftedSofa(A, { length: 2.6, leatherMat: A.caramelLeather }); lngSofa.position.set(-7.6, Y, -8.5); g.add(lngSofa); pushCol(cols, -9.0, -6.2, -9.0, -8.0);
  const lngDesk = createCastleWorkDesk(A, { darkWood: true, tanChair: true }); lngDesk.position.set(-11.2, Y, -7.2); lngDesk.rotation.y = Math.PI * 0.5; g.add(lngDesk);

  // 406 Superior Twin (lx ∈ [+5.6, +12.8], lz ∈ [-12.2, -4.6] — TWO separate aligned beds + en-suite bathroom!)
  addPartitionWall(g, cols, { axis: 'x', pos: -12.2, start: 5.6, end: 12.8, y0: Y, height: H, mat: A.wallTaupeWarm });
  addPartitionWall(g, cols, { axis: 'z', pos: 5.6, start: -12.2, end: -9.6, y0: Y, height: H, mat: A.wallTaupeWarm });
  const pl406 = createRoomNumberPlaque('406', 'SUPERIOR TWIN', A); pl406.position.set(10.3, Y + 1.78, -4.48); g.add(pl406);
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '-x', wallCoord: 12.70, centerAlong: -7.2, floorY: Y, width: 1.38, length: 2.02, style: 'oakChannel', withNightstands: false, useTripo: true });
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '-x', wallCoord: 12.70, centerAlong: -9.8, floorY: Y, width: 1.38, length: 2.02, style: 'oakChannel', withNightstands: false, useTripo: true });
  const tv406 = createCastleTVAndMinibar(A); tv406.position.set(5.78, Y, -8.5); tv406.rotation.y = Math.PI * 0.5; g.add(tv406);
  addPartitionWall(g, cols, { axis: 'z', pos: 8.6, start: -12.2, end: -10.2, y0: Y, height: H, mat: A.wallTaupeWarm });
  addPartitionWall(g, cols, { axis: 'x', pos: -10.2, start: 5.6, end: 8.6, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: 7.0, doorWidth: 1.0, frameMat: A.warmOak });
  addEnclosedBathroom(g, cols, A, { x0: 5.6, x1: 8.6, z0: -12.1, z1: -10.2, y0: Y, H, mode: 'shower' });

  // Rear Wing Rooms 407 (lx ∈ [-12.8, -1.6], lz ∈ [-22.0, -12.2]) & 408 (lx ∈ [+1.6, +12.8], lz ∈ [-22.0, -12.2])
  addPartitionWall(g, cols, { axis: 'x', pos: -12.2, start: -12.8, end: -1.6, y0: Y, height: H, mat: A.wallTaupeWarm });
  addPartitionWall(g, cols, { axis: 'z', pos: -1.6, start: -22.0, end: -12.2, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -14.8, doorWidth: 1.48, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'z', pos: 1.6, start: -22.0, end: -12.2, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -14.8, doorWidth: 1.48, frameMat: A.darkWalnut });
  // 407 Deluxe Couple Suite (Bed FLUSH against rear wall -21.90 + Lounge Corner + Rug + Art + Bathtub En-Suite!)
  const pl407 = createRoomNumberPlaque('407', 'DELUXE COUPLE SUITE', A); pl407.position.set(-1.48, Y + 1.78, -16.1); pl407.rotation.y = Math.PI * 0.5; g.add(pl407);
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+z', wallCoord: -21.90, centerAlong: -7.6, floorY: Y, width: 2.05, length: 2.10, style: 'oakChannel', withFootBench: true });
  box(g, [3.2, 0.02, 2.2], [-7.6, Y + 0.015, -18.2], A.wavyRugMat, { castShadow: false });
  const sf407 = createTuftedSofa(A, { length: 1.95, leatherMat: A.caramelLeather }); sf407.position.set(-11.7, Y, -18.6); sf407.rotation.y = Math.PI * 0.5; g.add(sf407);
  pushCol(cols, -12.2, -11.2, -19.7, -17.5);
  solidBox(g, cols, [0.65, 0.42, 1.05], [-10.6, Y + 0.21, -18.6], A.darkGlass);
  const art407 = createFramedHotelArt(A, 0.95, 1.20); art407.position.set(-12.68, Y + 2.00, -18.6); art407.rotation.y = Math.PI * 0.5; g.add(art407);
  const palm407 = createLushArecaPalm(A, { potHeight: 0.40, scale: 0.78 }); palm407.position.set(-11.8, Y, -21.1); g.add(palm407);
  for (const [lx, lz] of [[-9.6, -18.5], [-5.2, -18.5], [-7.6, -15.0]]) cylinder(g, 0.08, 0.08, 0.02, [lx, CEIL - 0.02, lz], A.warmCove, 8);
  const tv407 = createCastleTVAndMinibar(A); tv407.position.set(-7.6, Y, -12.48); g.add(tv407);
  const dk407 = createCastleWorkDesk(A); dk407.position.set(-3.2, Y, -19.8); dk407.rotation.y = -Math.PI * 0.5; g.add(dk407);
  const wd407 = createWardrobe(A, true); wd407.position.set(-3.0, Y, -12.68); g.add(wd407); pushCol(cols, -3.9, -2.1, -13.1, -12.25);
  addPartitionWall(g, cols, { axis: 'z', pos: -9.8, start: -15.6, end: -12.2, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -14.0, doorWidth: 1.05, frameMat: A.warmOak });
  addPartitionWall(g, cols, { axis: 'x', pos: -15.6, start: -12.8, end: -9.8, y0: Y, height: H, mat: A.wallTaupeWarm });
  addEnclosedBathroom(g, cols, A, { x0: -12.7, x1: -9.8, z0: -15.5, z1: -12.3, y0: Y, H, mode: 'bathtub' });

  // 408 Deluxe Family Suite (Bed FLUSH against rear wall -21.90 + Lounge + Bathtub En-Suite!)
  const pl408 = createRoomNumberPlaque('408', 'DELUXE FAMILY SUITE', A); pl408.position.set(1.48, Y + 1.78, -16.1); pl408.rotation.y = -Math.PI * 0.5; g.add(pl408);
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+z', wallCoord: -21.90, centerAlong: 7.4, floorY: Y, width: 2.15, length: 2.10, style: 'ivoryGrid', withFootBench: true });
  const tv408 = createCastleTVAndMinibar(A); tv408.position.set(7.4, Y, -12.48); g.add(tv408);
  const sf408 = createTuftedSofa(A, { length: 2.1, leatherMat: A.caramelLeather }); sf408.position.set(11.6, Y, -16.8); sf408.rotation.y = -Math.PI * 0.5; g.add(sf408); pushCol(cols, 11.1, 12.1, -18.0, -15.6);
  const wd408 = createWardrobe(A, true); wd408.position.set(3.2, Y, -12.68); g.add(wd408); pushCol(cols, 2.3, 4.1, -13.1, -12.25);
  addPartitionWall(g, cols, { axis: 'z', pos: 9.8, start: -15.6, end: -12.2, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -14.0, doorWidth: 1.05, frameMat: A.warmOak });
  addPartitionWall(g, cols, { axis: 'x', pos: -15.6, start: 9.8, end: 12.8, y0: Y, height: H, mat: A.wallTaupeWarm });
  addEnclosedBathroom(g, cols, A, { x0: 9.8, x1: 12.7, z0: -15.5, z1: -12.3, y0: Y, H, mode: 'bathtub' });
}

/* ============================================================================
 * FLOOR 4 — 5F (17.60m): EXECUTIVE SUITE 501 (700 SQFT), KING SUITE 502 (800 SQFT),
 *                        & TRUE 2,500 SQFT 4-BEDROOM PRESIDENTIAL APARTMENT (503A–503D!)
 * ========================================================================== */
export function build5FInterior(g, hero, cols, A, tripoMgr, { Y, CEIL, Z_BACK, Z_FRONT, W }) {
  const H = CEIL - Y;
  addSlabWithCutouts(g, Y - 0.11, 0.22, A.creamMarbleFloor, -W * 0.5 + 0.35, W * 0.5 - 0.35, Z_BACK + 0.35, Z_FRONT - 0.35);
  addSlabWithCutouts(g, CEIL + 0.09, 0.18, A.ceilingWhite, -W * 0.5 + 0.38, W * 0.5 - 0.38, Z_BACK + 0.38, Z_FRONT - 0.38);

  box(g, [W - 0.8, H, 0.10], [0, Y + H * 0.5, Z_BACK + 0.42], A.wallCreamLight, { castShadow: false });
  box(g, [0.10, H, 29.2], [-W * 0.5 + 0.42, Y + H * 0.5, -7.4], A.wallCreamLight, { castShadow: false });
  // Stacked 3D Travertine Stone accent walls in Presidential 12-Seat Dining Salon (lx = +12.76, lz ∈ [-12.2, -2.0])!
  box(g, [0.12, H, 10.4], [W * 0.5 - 0.42, Y + H * 0.5, -7.1], A.stackedStoneWall, { castShadow: false });
  box(g, [0.10, H, 9.4], [W * 0.5 - 0.42, Y + H * 0.5, 2.6], A.wallCreamLight, { castShadow: false });
  box(g, [0.10, H, 10.0], [W * 0.5 - 0.42, Y + H * 0.5, -17.3], A.wallCreamLight, { castShadow: false });

  // Grand 5F VIP Corridor carpet (lz ∈ [-4.6, -2.0], lx ∈ [-12.6, +5.6]) + wide gallery to Rear Wing (lx ∈ [-3.4, -1.26])
  box(g, [18.2, 0.02, 2.3], [-3.5, Y + 0.012, -3.2], A.corridorCarpet, { castShadow: false });
  box(g, [2.0, 0.02, 7.6], [-2.35, Y + 0.012, -8.2], A.corridorCarpet, { castShadow: false });
  for (let cx = -11.0; cx <= 4.5; cx += 3.5) cylinder(g, 0.09, 0.09, 0.02, [cx, CEIL - 0.01, -3.2], A.warmCove, 8);

  // --- ROOM 501: EXECUTIVE SUITE (700 SQFT — Front-Left lx ∈ [-12.8, -3.4], lz ∈ [-2.0, +7.2]!) ---
  // Entry door centered at -10.2 into Living Salon so the bedroom wall behind 501's bed ([-8.0, -3.4]) is 100% SOLID!
  addPartitionWall(g, cols, { axis: 'x', pos: -2.0, start: -12.8, end: -3.4, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -10.2, doorWidth: 1.56, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'z', pos: -3.4, start: -2.0, end: 7.2, y0: Y, height: H, mat: A.wallTaupeWarm });
  addPartitionWall(g, cols, { axis: 'z', pos: -8.0, start: -2.0, end: 7.2, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: 2.2, doorWidth: 1.85, frameMat: A.darkWalnut });
  const pl501 = createRoomNumberPlaque('501', 'EXECUTIVE SUITE · 700 SQFT', A); pl501.position.set(-8.8, Y + 1.80, -2.10); pl501.rotation.y = Math.PI; g.add(pl501);
  // 501 Separate Living Salon (lx ∈ [-12.8, -8.0])
  const fbExSofa = createTuftedSofa(A, { length: 2.25, leatherMat: A.caramelLeather }); fbExSofa.position.set(-11.6, Y, 2.6); fbExSofa.rotation.y = Math.PI * 0.5; hero.add(fbExSofa);
  tripoMgr.queuePlacement(hero, 'assets/castle_salam/castle_chesterfield_sofa.glb', {
    pos: [-11.6, Y, 2.6], rotY: 0.0, targetWidth: 0.94, targetHeight: 0.84, targetDepth: 2.20, tintHex: 0x9c6b3b, shadowW: 1.3, shadowD: 2.5, fallbackGroup: fbExSofa,
  });
  pushCol(cols, -12.1, -11.1, 1.4, 3.8);
  const exArm = createTuftedSofa(A, { length: 1.05, leatherMat: A.caramelLeather }); exArm.position.set(-10.0, Y, 5.2); exArm.rotation.y = Math.PI; g.add(exArm);
  solidBox(g, cols, [1.05, 0.42, 0.62], [-9.9, Y + 0.21, 2.6], A.darkGlass);
  box(g, [2.2, 0.02, 1.8], [-10.0, Y + 0.015, 2.8], A.wavyRugMat, { castShadow: false });
  const exDesk = createCastleWorkDesk(A, { darkWood: true, tanChair: true }); exDesk.position.set(-10.4, Y, -0.8); g.add(exDesk);
  const exTV = createCastleTVAndMinibar(A); exTV.position.set(-8.24, Y, 4.9); exTV.rotation.y = -Math.PI * 0.5; g.add(exTV);
  // 501 Master Bedroom (Bed FLUSH against corridor wall -1.90 + Enclosed Bathtub En-Suite!)
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+z', wallCoord: -1.90, centerAlong: -5.7, floorY: Y, width: 2.08, length: 2.12, style: 'ivoryGrid', withFootBench: true });
  const exWard = createWardrobe(A, true); exWard.position.set(-3.78, Y, 2.2); exWard.rotation.y = -Math.PI * 0.5; g.add(exWard); pushCol(cols, -4.15, -3.4, 1.3, 3.1);
  addPartitionWall(g, cols, { axis: 'x', pos: 4.5, start: -8.0, end: -3.4, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -4.8, doorWidth: 1.08, frameMat: A.darkWalnut });
  addEnclosedBathroom(g, cols, A, { x0: -7.9, x1: -3.5, z0: 4.5, z1: 7.1, y0: Y, H, mode: 'bathtub' });

  // --- ROOM 502: KING SUITE (800 SQFT — Front-Center lx ∈ [-3.4, +4.2], lz ∈ [-2.0, +7.2]!) ---
  addPartitionWall(g, cols, { axis: 'x', pos: -2.0, start: -3.4, end: 4.2, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: 0.6, doorWidth: 1.56, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'z', pos: 4.2, start: -2.0, end: 7.2, y0: Y, height: H, mat: A.wallTaupeWarm });
  // Presidential Apartment Entry Partition Wall at lx = 5.6 (100% clear of stairwell exit at lx ∈ [1.80, 5.40]!)
  addPartitionWall(g, cols, { axis: 'z', pos: 5.6, start: -4.6, end: -2.0, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: -3.2, doorWidth: 1.85, frameMat: A.darkWalnut });
  const pl502 = createRoomNumberPlaque('502', 'KING SUITE · 800 SQFT', A); pl502.position.set(1.8, Y + 1.80, -2.10); pl502.rotation.y = Math.PI; g.add(pl502);
  // 502 King Bed FLUSH against wall -3.30!
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+x', wallCoord: -3.30, centerAlong: 1.6, floorY: Y, width: 2.20, length: 2.14, style: 'ivoryGrid', withFootBench: true });
  const fbKgSofa = createTuftedSofa(A, { length: 2.15, leatherMat: A.caramelLeather }); fbKgSofa.position.set(3.2, Y, 2.0); fbKgSofa.rotation.y = -Math.PI * 0.5; hero.add(fbKgSofa);
  tripoMgr.queuePlacement(hero, 'assets/castle_salam/castle_chesterfield_sofa.glb', {
    pos: [3.2, Y, 2.0], rotY: Math.PI, targetWidth: 0.94, targetHeight: 0.84, targetDepth: 2.12, tintHex: 0x9c6b3b, shadowW: 1.3, shadowD: 2.4, fallbackGroup: fbKgSofa,
  });
  pushCol(cols, 2.7, 3.7, 0.85, 3.15);
  solidBox(g, cols, [0.95, 0.74, 0.85], [2.2, Y + 0.37, 5.4], A.darkGlass);
  for (const [cx, ry] of [[1.35, Math.PI * 0.5], [3.05, -Math.PI * 0.5]]) { const ch = createAvenueDiningChair(A, A.beigeVelvet, A.darkWalnut); ch.position.set(cx, Y, 5.4); ch.rotation.y = ry; g.add(ch); }
  const kgTV = createCastleTVAndMinibar(A); kgTV.position.set(2.2, Y, -1.72); g.add(kgTV);
  addPartitionWall(g, cols, { axis: 'x', pos: 4.5, start: -3.4, end: 0.4, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -1.4, doorWidth: 1.08, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'z', pos: 0.4, start: 4.5, end: 7.2, y0: Y, height: H, mat: A.wallTaupeWarm });
  addEnclosedBathroom(g, cols, A, { x0: -3.3, x1: 0.4, z0: 4.5, z1: 7.1, y0: Y, H, mode: 'bathtub' });

  // --- ROOM 503: TRUE 2,500+ SQ FT PRESIDENTIAL APARTMENT (COMMON 12-SEAT DINING + LIVING + KITCHENETTE + 4 PRIVATE SUITES 503A–503D!) ---
  const pl503 = createRoomNumberPlaque('503', 'PRESIDENTIAL APARTMENT · 2500 SQFT', A); pl503.position.set(5.48, Y + 1.85, -2.1); pl503.rotation.y = -Math.PI * 0.5; g.add(pl503);

  // 1) COMMON 12-PERSON STACKED-STONE DINING & CONFERENCE SALON + KITCHENETTE + LOUNGE (lx ∈ [+5.6, +12.8], lz ∈ [-12.2, -2.0] — 100% clear of stairwell!)
  box(g, [7.0, 0.03, 10.2], [9.2, Y + 0.018, -7.1], A.walnutFloor, { castShadow: false });
  box(g, [5.0, 0.18, 5.0], [9.2, CEIL - 0.14, -6.5], A.ceilingWhite, { castShadow: false });
  box(g, [4.2, 0.06, 0.16], [9.2, CEIL - 0.24, -8.6], A.warmCove, { castShadow: false });
  box(g, [4.2, 0.06, 0.16], [9.2, CEIL - 0.24, -4.4], A.warmCove, { castShadow: false });
  box(g, [0.16, 0.06, 4.2], [7.1, CEIL - 0.24, -6.5], A.warmCove, { castShadow: false });
  box(g, [0.16, 0.06, 4.2], [11.3, CEIL - 0.24, -6.5], A.warmCove, { castShadow: false });
  for (const [sx, sz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4], [0, 0]]) cylinder(g, 0.09, 0.09, 0.03, [9.2 + sx, CEIL - 0.24, -6.5 + sz], A.edisonBulb, 8);
  // Stacked-Stone Feature Partition Wall along rear of Dining Salon (lz = -12.2, door into Suite 503B!)
  addPartitionWall(g, cols, { axis: 'x', pos: -12.2, start: 4.2, end: 12.8, y0: Y, height: H, mat: A.stackedStoneWall, doorCenter: 6.4, doorWidth: 1.65, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'z', pos: 5.6, start: -12.2, end: -9.6, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: -10.9, doorWidth: 1.75, frameMat: A.darkWalnut });

  const dtX = 9.2, dtZ = -6.5;
  addContactShadow(g, 3.4, 3.4, dtX, Y + 0.02, dtZ, A);
  const dtTop = createBeveledSlab(2.45, 0.07, 2.45, 0.04, 0.015, A.darkWalnut); dtTop.position.set(dtX, Y + 0.76, dtZ); g.add(dtTop);
  solidBox(g, cols, [1.2, 0.72, 1.2], [dtX, Y + 0.36, dtZ], A.darkWalnut);
  pushCol(cols, dtX - 1.25, dtX + 1.25, dtZ - 1.25, dtZ + 1.25);
  cylinder(g, 0.20, 0.12, 0.10, [dtX, Y + 0.85, dtZ], A.porcelain, 12);
  for (let i = -1; i <= 1; i++) {
    const off = i * 0.72;
    const c1 = createAvenueDiningChair(A, A.ivoryLeather, A.darkWalnut); c1.position.set(dtX + off, Y, dtZ - 1.56); g.add(c1);
    const c2 = createAvenueDiningChair(A, A.ivoryLeather, A.darkWalnut); c2.position.set(dtX + off, Y, dtZ + 1.56); c2.rotation.y = Math.PI; g.add(c2);
    const c3 = createAvenueDiningChair(A, A.ivoryLeather, A.darkWalnut); c3.position.set(dtX - 1.56, Y, dtZ + off); c3.rotation.y = Math.PI * 0.5; g.add(c3);
    const c4 = createAvenueDiningChair(A, A.ivoryLeather, A.darkWalnut); c4.position.set(dtX + 1.56, Y, dtZ + off); c4.rotation.y = -Math.PI * 0.5; g.add(c4);
  }
  // Full Presidential Kitchenette along stacked-stone rear wall (lz = -11.75)
  solidBox(g, cols, [4.2, 0.88, 0.72], [10.4, Y + 0.44, -11.72], A.darkWalnut);
  box(g, [4.28, 0.05, 0.78], [10.4, Y + 0.90, -11.72], A.blackGranite);
  box(g, [4.2, 0.78, 0.42], [10.4, Y + 2.25, -11.88], A.darkWalnut);
  box(g, [0.56, 0.32, 0.40], [9.5, Y + 1.08, -11.68], A.blackMetal);

  // Presidential Common Living Room Lounge (Left Living Salon lx ∈ [-12.8, -3.4], lz ∈ [-12.2, -4.6], wide gallery lx ∈ [-3.4, -1.26]!)
  addPartitionWall(g, cols, { axis: 'x', pos: -4.6, start: -12.8, end: -3.4, y0: Y, height: H, mat: A.wallCreamLight });
  addPartitionWall(g, cols, { axis: 'z', pos: -3.4, start: -9.8, end: -4.6, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: -7.2, doorWidth: 1.85, frameMat: A.darkWalnut });
  box(g, [9.2, 0.03, 7.4], [-8.1, Y + 0.018, -8.4], A.walnutFloor, { castShadow: false });
  const fbPresSofa = createTuftedSofa(A, { length: 2.4, leatherMat: A.ivoryLeather });
  fbPresSofa.position.set(-11.4, Y, -8.4); fbPresSofa.rotation.y = Math.PI * 0.5; hero.add(fbPresSofa);
  tripoMgr.queuePlacement(hero, 'assets/castle_salam/castle_chesterfield_sofa.glb', {
    pos: [-11.4, Y, -8.4], rotY: 0.0, targetWidth: 0.96, targetHeight: 0.86, targetDepth: 2.40,
    tintHex: 0xf4ece0, shadowW: 1.35, shadowD: 2.65, fallbackGroup: fbPresSofa,
  });
  pushCol(cols, -11.9, -10.9, -9.7, -7.1);
  const prCt = createBeveledSlab(1.25, 0.06, 0.85, 0.04, 0.012, A.darkWalnut); prCt.position.set(-9.4, Y + 0.42, -8.4); g.add(prCt);
  solidBox(g, cols, [0.95, 0.36, 0.58], [-9.4, Y + 0.20, -8.4], A.darkWalnut);
  const prLoungeTV = createCastleTVAndMinibar(A); prLoungeTV.position.set(-3.68, Y, -8.4); prLoungeTV.rotation.y = -Math.PI * 0.5; g.add(prLoungeTV);

  // 2) SUITE 503A — PRESIDENTIAL MASTER SUITE + COUPLE JACUZZI + CORNER BALCONY (lx ∈ [+4.2, +12.8], lz ∈ [-2.0, +7.2])
  addPartitionWall(g, cols, { axis: 'x', pos: -2.0, start: 4.2, end: 12.8, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: 6.8, doorWidth: 1.80, frameMat: A.darkWalnut });
  const pl503A = createRoomNumberPlaque('503A', 'PRESIDENTIAL MASTER SUITE', A); pl503A.position.set(7.8, Y + 1.85, -2.10); pl503A.rotation.y = Math.PI; g.add(pl503A);
  // Master Bed FLUSH against wall +4.30!
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+x', wallCoord: 4.30, centerAlong: 2.6, floorY: Y, width: 2.25, length: 2.14, style: 'presidential' });
  box(g, [1.75, 0.02, 2.45], [7.85, Y + 0.015, 2.6], A.persianRugMat, { castShadow: false });
  solidBox(g, cols, [0.92, 0.74, 0.86], [7.9, Y + 0.37, 5.8], A.darkWalnut);
  for (const [dx, ry] of [[7.1, Math.PI * 0.5], [8.7, -Math.PI * 0.5]]) { const dc = createAvenueDiningChair(A, A.caramelLeather, A.darkWalnut); dc.position.set(dx, Y, 5.8); dc.rotation.y = ry; g.add(dc); }
  const prTV = createCastleTVAndMinibar(A); prTV.position.set(9.18, Y, 1.4); prTV.rotation.y = -Math.PI * 0.5; g.add(prTV);
  addPartitionWall(g, cols, { axis: 'z', pos: 9.4, start: -2.0, end: 4.8, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: 3.4, doorWidth: 1.18, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'x', pos: 4.8, start: 9.4, end: 12.8, y0: Y, height: H, mat: A.wallCreamLight });
  addEnclosedBathroom(g, cols, A, { x0: 9.45, x1: 12.7, z0: -1.9, z1: 4.7, y0: Y, H, mode: 'jacuzzi' });
  const balcPalm = createLushArecaPalm(A, { potHeight: 0.45, scale: 0.85 }); balcPalm.position.set(12.2, Y, 8.2); g.add(balcPalm);

  // 3) SUITE 503B — PRESIDENTIAL VIP SUITE II (lx ∈ [+4.2, +12.8], lz ∈ [-22.0, -12.2])
  addPartitionWall(g, cols, { axis: 'z', pos: 4.2, start: -22.0, end: -12.2, y0: Y, height: H, mat: A.wallCreamLight });
  const pl503B = createRoomNumberPlaque('503B', 'PRESIDENTIAL SUITE II', A); pl503B.position.set(7.8, Y + 1.85, -12.08); g.add(pl503B);
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+z', wallCoord: -21.90, centerAlong: 8.6, floorY: Y, width: 2.10, length: 2.12, style: 'presidential', withFootBench: true });
  box(g, [2.45, 0.02, 1.85], [8.6, Y + 0.015, -17.6], A.persianRugMat, { castShadow: false });
  const dk503B = createCastleWorkDesk(A, { darkWood: true, tanChair: true }); dk503B.position.set(11.6, Y, -16.8); dk503B.rotation.y = -Math.PI * 0.5; g.add(dk503B);
  const sf503B = createTuftedSofa(A, { length: 1.90, leatherMat: A.ivoryLeather }); sf503B.position.set(5.3, Y, -18.6); sf503B.rotation.y = Math.PI * 0.5; g.add(sf503B);
  pushCol(cols, 4.8, 5.8, -19.6, -17.6);
  const art503B = createFramedHotelArt(A, 0.95, 1.25); art503B.position.set(12.68, Y + 2.05, -19.6); art503B.rotation.y = -Math.PI * 0.5; g.add(art503B);
  const palm503B = createLushArecaPalm(A, { potHeight: 0.42, scale: 0.80 }); palm503B.position.set(11.8, Y, -21.0); g.add(palm503B);
  for (const [lx, lz] of [[6.8, -18.0], [10.4, -18.0], [8.6, -14.8]]) cylinder(g, 0.08, 0.08, 0.02, [lx, CEIL - 0.02, lz], A.warmCove, 8);
  addPartitionWall(g, cols, { axis: 'z', pos: 7.2, start: -15.4, end: -12.2, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: -13.8, doorWidth: 1.05, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'x', pos: -15.4, start: 4.2, end: 7.2, y0: Y, height: H, mat: A.wallCreamLight });
  addEnclosedBathroom(g, cols, A, { x0: 4.3, x1: 7.1, z0: -15.3, z1: -12.3, y0: Y, H, mode: 'bathtub' });

  // 4) SUITE 503C — PRESIDENTIAL DIPLOMAT SUITE III (lx ∈ [-4.4, +4.2], lz ∈ [-22.0, -12.2])
  addPartitionWall(g, cols, { axis: 'x', pos: -12.2, start: -4.4, end: 4.2, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: 0.0, doorWidth: 1.6, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'z', pos: -4.4, start: -22.0, end: -12.2, y0: Y, height: H, mat: A.wallCreamLight });
  const pl503C = createRoomNumberPlaque('503C', 'PRESIDENTIAL SUITE III', A); pl503C.position.set(1.4, Y + 1.85, -12.08); g.add(pl503C);
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+z', wallCoord: -21.90, centerAlong: -0.2, floorY: Y, width: 2.05, length: 2.10, style: 'ivoryGrid' });
  const tv503C = createCastleTVAndMinibar(A); tv503C.position.set(-0.2, Y, -12.48); g.add(tv503C);
  addPartitionWall(g, cols, { axis: 'z', pos: -1.6, start: -15.4, end: -12.2, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: -13.8, doorWidth: 1.05, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'x', pos: -15.4, start: -4.4, end: -1.6, y0: Y, height: H, mat: A.wallCreamLight });
  addEnclosedBathroom(g, cols, A, { x0: -4.3, x1: -1.7, z0: -15.3, z1: -12.3, y0: Y, H, mode: 'shower' });

  // 5) SUITE 503D — PRESIDENTIAL FAMILY SUITE IV (lx ∈ [-12.8, -4.4], lz ∈ [-22.0, -12.2])
  addPartitionWall(g, cols, { axis: 'x', pos: -12.2, start: -12.8, end: -4.4, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: -8.4, doorWidth: 1.6, frameMat: A.darkWalnut });
  const pl503D = createRoomNumberPlaque('503D', 'PRESIDENTIAL SUITE IV', A); pl503D.position.set(-7.0, Y + 1.85, -12.08); g.add(pl503D);
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+z', wallCoord: -21.90, centerAlong: -8.6, floorY: Y, width: 2.08, length: 2.10, style: 'presidential' });
  const dk503D = createCastleWorkDesk(A, { darkWood: true, tanChair: true }); dk503D.position.set(-5.4, Y, -16.8); dk503D.rotation.y = -Math.PI * 0.5; g.add(dk503D);
  addPartitionWall(g, cols, { axis: 'z', pos: -9.8, start: -15.4, end: -12.2, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: -13.8, doorWidth: 1.05, frameMat: A.darkWalnut });
  addPartitionWall(g, cols, { axis: 'x', pos: -15.4, start: -12.8, end: -9.8, y0: Y, height: H, mat: A.wallCreamLight });
  addEnclosedBathroom(g, cols, A, { x0: -12.7, x1: -9.9, z0: -15.3, z1: -12.3, y0: Y, H, mode: 'bathtub' });
}

/* ============================================================================
 * FLOOR 5 — RF (24.40m Right Main / 21.80m Left Lower BBQ):
 *           EXPANSIVE TERRACE-9 INFINITY POOL, POOLSIDE CHANGING CABANAS,
 *           SUNSET MOCKTAIL BAR, GLASS CASTLE FITNESS CENTRE & LOWER BBQ DECK!
 * ========================================================================== */
export function buildRFRooftop(exteriorShellG, roofDetailG, rfG, rfHero, rfCols, A, tripoMgr, mats, {
  RY, LEFT_ROOF_Y, Z_BACK, Z_FRONT, W, poolCX, poolCZ, poolW, poolD,
}) {
  // Glass Infinity Balustrade around Right Main Pool Deck (24.40m)
  box(exteriorShellG, [15.0, 1.12, 0.07], [5.7, RY + 0.56, Z_FRONT - 0.14], A.clearGlass, { castShadow: false });
  rodBetween(exteriorShellG, [-1.8, RY + 1.12, Z_FRONT - 0.14], [13.1, RY + 1.12, Z_FRONT - 0.14], 0.03, A.chrome, 6);
  box(exteriorShellG, [0.07, 1.12, 29.6], [13.05, RY + 0.56, -7.4], A.clearGlass, { castShadow: false });
  rodBetween(exteriorShellG, [13.05, RY + 1.12, Z_BACK + 0.2], [13.05, RY + 1.12, Z_FRONT - 0.14], 0.03, A.chrome, 6);
  box(exteriorShellG, [15.0, 1.12, 0.07], [5.7, RY + 0.56, Z_BACK + 0.14], A.clearGlass, { castShadow: false });
  rodBetween(exteriorShellG, [-1.8, RY + 1.12, Z_BACK + 0.14], [13.1, RY + 1.12, Z_BACK + 0.14], 0.03, A.chrome, 6);

  // Recessed Dark-Teal Glass Mosaic Basin + Submerged Corner Steps + 4 Raised Coping Perimeter Walls!
  box(exteriorShellG, [poolW + 0.8, 0.12, poolD + 0.8], [poolCX, RY + 0.06, poolCZ], mats.poolMosaic);
  box(exteriorShellG, [1.85, 0.12, 1.35], [poolCX - poolW * 0.5 + 0.96, RY + 0.18, poolCZ + poolD * 0.5 - 0.70], mats.poolMosaic);
  box(exteriorShellG, [1.20, 0.24, 0.88], [poolCX - poolW * 0.5 + 0.64, RY + 0.24, poolCZ + poolD * 0.5 - 0.46], mats.poolMosaic);
  box(exteriorShellG, [poolW + 0.8, 0.44, 0.44], [poolCX, RY + 0.22, poolCZ - poolD * 0.5 - 0.18], mats.poolMosaic);
  box(exteriorShellG, [poolW + 0.8, 0.44, 0.44], [poolCX, RY + 0.22, poolCZ + poolD * 0.5 + 0.18], mats.poolMosaic);
  box(exteriorShellG, [0.44, 0.44, poolD + 0.04], [poolCX - poolW * 0.5 - 0.18, RY + 0.22, poolCZ], mats.poolMosaic);
  box(exteriorShellG, [0.44, 0.44, poolD + 0.04], [poolCX + poolW * 0.5 + 0.18, RY + 0.22, poolCZ], mats.poolMosaic);

  // Turf & Marble Pool Deck Surrounds
  box(roofDetailG, [10.4, 0.03, 2.2], [7.8, RY + 0.02, -1.6], A.turfMat, { castShadow: false });
  box(roofDetailG, [1.8, 0.03, 6.2], [2.2, RY + 0.02, 2.4], A.turfMat, { castShadow: false });
  box(roofDetailG, [5.4, 0.03, 12.2], [-0.2, RY + 0.015, 0.6], A.creamMarbleFloor, { castShadow: false });

  // 3-Spout Dark-Teal Mosaic Waterfall Wall w/ Foaming Curtains & Splash Rings!
  const wfX = poolCX + poolW * 0.5 + 0.18;
  solidBox(exteriorShellG, rfCols, [0.46, 2.40, 4.8], [wfX, RY + 1.20, poolCZ], mats.poolMosaic);
  const foamRingMat = new THREE.MeshStandardMaterial({
    color: 0xf0fdff, emissive: 0x7dd3fc, emissiveIntensity: 0.45, transparent: true, opacity: 0.72, roughness: 0.25,
  });
  for (const dz of [-1.35, 0.0, 1.35]) {
    box(roofDetailG, [0.26, 0.10, 0.56], [wfX - 0.28, RY + 1.78, poolCZ + dz], A.blackMetal);
    box(roofDetailG, [0.05, 1.42, 0.46], [wfX - 0.42, RY + 1.07, poolCZ + dz], mats.poolWaterfallGlow, { castShadow: false });
    box(roofDetailG, [0.02, 1.38, 0.32], [wfX - 0.45, RY + 1.07, poolCZ + dz], foamRingMat, { castShadow: false });
    const splash = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.36, 14), foamRingMat);
    splash.rotation.x = -Math.PI * 0.5;
    splash.position.set(wfX - 0.48, RY + 0.375, poolCZ + dz);
    roofDetailG.add(splash);
    cylinder(roofDetailG, 0.11, 0.13, 0.04, [wfX - 0.52, RY + 0.15, poolCZ + dz], mats.poolLedBlue, 8);
  }

  for (const lz of [poolCZ + poolD * 0.5 - 0.55, poolCZ + poolD * 0.5 - 0.05]) {
    cylinder(roofDetailG, 0.022, 0.022, 0.92, [poolCX - 2.0, RY + 0.72, lz], A.chrome, 6);
    rodBetween(roofDetailG, [poolCX - 2.0, RY + 1.16, lz], [poolCX - 2.45, RY + 1.16, lz], 0.022, A.chrome, 6);
    cylinder(roofDetailG, 0.022, 0.022, 0.76, [poolCX - 2.45, RY + 0.78, lz], A.chrome, 6);
  }

  // Open Dark-Bronze Pergola + 4 Sun Loungers w/ Rolled Blue Towels
  for (const px of [3.8, 7.6, 11.8]) box(roofDetailG, [0.16, 2.75, 0.16], [px, RY + 1.375, -2.5], A.bronzeMetal);
  box(roofDetailG, [8.4, 0.16, 0.16], [7.8, RY + 2.75, -2.5], A.bronzeMetal);
  for (let b = 0; b < 10; b++) box(roofDetailG, [0.08, 0.12, 1.65], [3.9 + b * 0.88, RY + 2.82, -1.95], A.bronzeMetal);
  for (let i = 0; i < 4; i++) {
    const lounger = createPoolSunLounger(A);
    lounger.position.set(4.5 + i * 2.35, RY, -1.55);
    roofDetailG.add(lounger);
    pushCol(rfCols, 4.1 + i * 2.35, 4.9 + i * 2.35, -2.4, -0.7);
  }

  // Backlit Amber Sunset Mocktail Bar + Woven Rattan Bistro Cafe Sets + Tripo 3D Areca Palms
  solidBox(roofDetailG, rfCols, [3.6, 1.08, 0.80], [0.0, RY + 0.54, 6.2], A.darkWalnut);
  box(roofDetailG, [3.68, 0.06, 0.88], [0.0, RY + 1.11, 6.2], A.blackGranite);
  for (let s = 0; s < 5; s++) box(roofDetailG, [3.4, 0.06, 0.04], [0.0, RY + 0.22 + s * 0.18, 5.78], A.amberBarGlow);

  for (const [tx, tz] of [[0.4, 2.6], [0.2, -0.8], [0.6, -11.5]]) {
    const ds = createTerraceRattanDiningSet(A);
    ds.position.set(tx, RY, tz);
    roofDetailG.add(ds);
    pushCol(rfCols, tx - 0.65, tx + 0.65, tz - 0.65, tz + 0.65);
  }
  for (const [px, pz] of [[-1.3, 4.6], [2.4, 6.2], [12.3, 6.2], [3.2, -11.4]]) {
    const fb = createLushArecaPalm(A, { potHeight: 0.48, scale: 0.88 });
    fb.position.set(px, RY, pz);
    rfHero.add(fb);
    tripoMgr.queuePlacement(rfHero, 'assets/castle_salam/castle_areca_palm_pot.glb', {
      pos: [px, RY, pz], rotY: px * 0.8, targetHeight: 1.90, isBotanical: true, shadowW: 1.2, shadowD: 1.2, fallbackGroup: fb,
    });
  }

  // --- EXPANSIVE GLASS-WALLED "CASTLE FITNESS CENTRE" PAVILION (lx ∈ [+3.8, +12.8], lz ∈ [-21.8, -11.2], 10.6m DEEP!) ---
  const gymX0 = 3.8, gymX1 = 12.8, gymZ0 = -21.8, gymZ1 = -11.2;
  const gymCX = (gymX0 + gymX1) * 0.5, gymCZ = (gymZ0 + gymZ1) * 0.5;
  const gymW = gymX1 - gymX0, gymD = gymZ1 - gymZ0, gymH = 3.30;
  box(exteriorShellG, [gymW + 0.5, 0.34, gymD + 0.55], [gymCX, RY + gymH + 0.17, gymCZ], mats.terracottaPavilion);
  solidBox(exteriorShellG, rfCols, [gymW, gymH, 0.22], [gymCX, RY + gymH * 0.5, gymZ0 + 0.11], mats.terracottaPavilion);
  solidBox(exteriorShellG, rfCols, [0.22, gymH, gymD], [gymX1 - 0.11, RY + gymH * 0.5, gymCZ], mats.terracottaPavilion);
  solidBox(exteriorShellG, rfCols, [0.22, gymH, gymD], [gymX0 + 0.11, RY + gymH * 0.5, gymCZ], mats.terracottaPavilion);
  // Front panoramic glass wall facing Terrace-9 Pool (wide open entry at lx ∈ [4.6, 6.6]!)
  solidBox(exteriorShellG, rfCols, [0.8, gymH, 0.08], [4.2, RY + gymH * 0.5, gymZ1], A.clearGlass, { castShadow: false });
  solidBox(exteriorShellG, rfCols, [6.2, gymH, 0.08], [9.7, RY + gymH * 0.5, gymZ1], A.clearGlass, { castShadow: false });
  box(exteriorShellG, [2.2, 0.65, 0.10], [5.6, RY + gymH - 0.32, gymZ1], A.clearGlass, { castShadow: false });

  box(rfG, [gymW - 0.4, 0.04, 7.6], [gymCX, RY + 0.02, -17.6], A.gymCarpet, { castShadow: false });
  box(rfG, [gymW - 0.4, 0.04, 2.6], [gymCX, RY + 0.02, -12.6], A.walnutFloor, { castShadow: false });
  box(rfG, [0.08, gymH, gymD - 0.4], [gymX1 - 0.26, RY + gymH * 0.5, gymCZ], A.wallTaupeWarm, { castShadow: false });
  box(rfG, [gymW - 0.4, gymH, 0.08], [gymCX, RY + gymH * 0.5, gymZ0 + 0.24], A.wallTaupeWarm, { castShadow: false });
  box(rfG, [gymW - 0.4, 0.08, gymD - 0.4], [gymCX, RY + gymH - 0.04, gymCZ], A.ceilingWhite, { castShadow: false });
  for (let gx = 4.8; gx <= 11.8; gx += 2.3) {
    for (const gz of [-19.5, -16.0, -12.8]) cylinder(rfG, 0.09, 0.09, 0.03, [gx, RY + gymH - 0.08, gz], A.warmCove, 8);
  }
  const gymAC = createSplitACUnit(A); gymAC.position.set(11.2, RY + 2.80, gymZ0 + 0.36); rfG.add(gymAC);
  box(rfG, [7.2, 2.35, 0.04], [8.3, RY + 1.40, gymZ0 + 0.30], A.mirror);
  box(rfG, [7.28, 0.06, 0.06], [8.3, RY + 2.58, gymZ0 + 0.31], A.blackMetal);
  const dbRack = createGymDumbbellRack(A); dbRack.position.set(7.4, RY + 0.04, gymZ0 + 0.85); rfG.add(dbRack); pushCol(rfCols, 6.2, 8.6, gymZ0 + 0.45, gymZ0 + 1.25);
  const multi = createGymMultiStation(A); multi.position.set(11.1, RY + 0.04, gymZ0 + 1.45); rfG.add(multi); pushCol(rfCols, 10.3, 11.9, gymZ0 + 0.7, gymZ0 + 2.2);
  const bench = createGymBenchPress(A); bench.position.set(9.4, RY + 0.04, -17.8); bench.rotation.y = Math.PI * 0.5; rfG.add(bench); pushCol(rfCols, 8.7, 10.1, -18.5, -17.1);
  for (const tx of [4.8, 6.1, 7.4]) { const tm = createGymTreadmill(A); tm.position.set(tx, RY + 0.04, -13.6); tm.rotation.y = Math.PI; rfG.add(tm); pushCol(rfCols, tx - 0.4, tx + 0.4, -14.5, -12.7); }
  for (const bx of [9.4, 10.8]) { const bk = createGymSpinBike(A); bk.position.set(bx, RY + 0.04, -13.4); bk.rotation.y = Math.PI; rfG.add(bk); pushCol(rfCols, bx - 0.35, bx + 0.35, -14.0, -12.8); }

  // --- POOLSIDE CHANGING CABANAS & SHOWER ROOMS (lx ∈ [-1.6, +3.4], lz ∈ [-21.8, -14.2]) ---
  addPartitionWall(rfG, rfCols, { axis: 'x', pos: -14.2, start: -1.6, end: 3.4, y0: RY, height: 3.1, mat: mats.terracottaPavilion, doorCenter: 0.9, doorWidth: 1.5, frameMat: A.darkWalnut });
  addPartitionWall(rfG, rfCols, { axis: 'z', pos: -1.6, start: -21.8, end: -14.2, y0: RY, height: 3.1, mat: mats.terracottaPavilion });
  addPartitionWall(rfG, rfCols, { axis: 'z', pos: 3.4, start: -21.8, end: -14.2, y0: RY, height: 3.1, mat: mats.terracottaPavilion });
  addPartitionWall(rfG, rfCols, { axis: 'x', pos: -21.8, start: -1.6, end: 3.4, y0: RY, height: 3.1, mat: mats.terracottaPavilion });
  box(exteriorShellG, [5.3, 0.28, 7.9], [0.9, RY + 3.24, -18.0], mats.terracottaPavilion);
  addPublicRestroomBlock(rfG, rfCols, A, { x0: -1.5, x1: 3.3, z0: -21.7, z1: -14.3, y0: RY, H: 3.1, title: 'POOL CHANGING & SHOWERS' });

  // --- STEP-DOWN WIDE STAIR TO LOWER LEFT OPEN-AIR ROOFTOP BBQ & EVENT DECK (21.80m!) ---
  for (let s = 0; s < 14; s++) {
    const t = (s + 0.5) / 14;
    box(exteriorShellG, [1.90, 0.20, 0.34], [-2.75, THREE.MathUtils.lerp(LEFT_ROOF_Y, RY, t), THREE.MathUtils.lerp(2.0, -2.6, t)], mats.taupeTrim);
  }
  rodBetween(exteriorShellG, [-3.68, LEFT_ROOF_Y + 0.95, 2.0], [-3.68, RY + 0.95, -2.6], 0.025, A.chrome, 6);
  rodBetween(exteriorShellG, [-1.82, LEFT_ROOF_Y + 0.95, 2.0], [-1.82, RY + 0.95, -2.6], 0.025, A.chrome, 6);

  // Lower Left Rooftop BBQ & Event Terrace (21.80m, lx ∈ [-12.8, -2.0], lz ∈ [-22.0, +7.2])
  box(roofDetailG, [9.8, 0.03, 27.6], [-7.8, LEFT_ROOF_Y + 0.02, -7.4], A.turfMat, { castShadow: false });
  box(roofDetailG, [7.6, 0.04, 24.4], [-7.8, LEFT_ROOF_Y + 0.03, -7.4], A.creamMarbleFloor, { castShadow: false });
  // Live Rooftop BBQ Grill Counter at rear
  solidBox(roofDetailG, rfCols, [4.6, 1.05, 0.95], [-7.8, LEFT_ROOF_Y + 0.525, -20.2], A.blackGranite);
  box(roofDetailG, [4.4, 0.08, 0.12], [-7.8, LEFT_ROOF_Y + 0.92, -19.72], A.amberBarGlow);
  for (const [tx, tz] of [[-9.8, 3.6], [-6.0, 3.6], [-9.8, -2.4], [-6.0, -2.4], [-9.8, -9.6], [-6.0, -9.6], [-7.8, -15.6]]) {
    const ds = createTerraceRattanDiningSet(A);
    ds.position.set(tx, LEFT_ROOF_Y + 0.04, tz);
    roofDetailG.add(ds);
  }
}
