import * as THREE from 'three';
import { box, cylinder, rodBetween, mergeStaticMeshes, dedupeStaticMaterials, getSharedArchPointLights } from './scene-utils.js';
import { attachDerivedPBRMaps } from './aaa-shaders.js';
import {
  createHotelWarmPMREM,
  applyCastlePhotoPBR,
  getCastleSalamInteriorAssets,
  createRoomNumberPlaque,
  createLushArecaPalm,
} from './hotel-castle-salam-furniture.js';
import { createCastleSalamTripoManager } from './castle-salam-tripo-assets.js';
import {
  CORE_HOLES,
  setActiveCastleDoorSystem,
  addSlabWithCutouts,
  buildGFInterior,
  build2FInterior,
  build3FInterior,
  build4FInterior,
  build5FInterior,
  buildRFRooftop,
} from './hotel-castle-salam-floors.js';
import {
  buildCastleSalamElevatorSystem,
  buildCastleSalamStairwell,
  createCastleElevatorAudio,
  getCastleVerticalMats,
} from './hotel-castle-salam-vertical.js';
import { createHotelDoorSystem } from './hotel-door-system.js';

/**
 * HOTEL CASTLE SALAM — G-8 K.D.A. AVENUE, ROYAL MORE, KHULNA (EST. 1996)
 * V7 GRAND ARCHITECTURAL & PHYSICS REBUILD (26.4m × 30.0m = 8,525 SQ FT / FLOOR)
 *
 * Complete fixes for every real-world geometry, navigation, and scale defect:
 *  1. WORKING ANIMATED ELEVATOR: Zero bricked-up doorway wall, real floor/ceiling cutouts
 *     around the shaft, smooth brushed-chrome sliding doors, illuminated mirror-and-walnut
 *     cabin, solid safety door collider when moving/closed, and verified live ride GF -> RF.
 *  2. WALKABLE ENCLOSED U-SHAPED SWITCHBACK STAIRWELL (GF -> RF): Dedicated 3.6m × 4.8m
 *     concrete & marble stairwell core with solid outer & spine walls, real slab cutouts on
 *     every floor, gentle walkable <= 20cm steps across 6 switchback flights up to Terrace-9.
 *  3. 2-PASS AIRTIGHT COLLISIONS: Every exterior wall, portico wing, garage wall, room
 *     partition, bathroom wall, stairwell wall, lift shaft, and hero furniture has colliders.
 *  4. LASER-STRAIGHT FLUSH-TO-WALL BEDS: Every guestroom bed sits flush against its wall,
 *     centered symmetrically between matching nightstands with automatic collision boxes.
 *  5. FULL EXPANSIVE 5-STAR HOTEL FOOTPRINT (DOUBLED DEPTH TO 30.0m, REAR-EXPANDED!):
 *     KDA Avenue front facade stays 1:1 locked at Z_FRONT = +7.60 while extending rearward
 *     to Z_BACK = -22.40 with Business Center, Luggage/Concierge Room, Guest Restrooms,
 *     Chef's Open Kitchen, VIP Dining, Dual-Venue Ballroom + 3 Conference Halls (100/80/30),
 *     8 complete 4F Suites (401–408), Executive 501 + King 502 + true 2,500 sqft 4-Bedroom
 *     Presidential Apartment (503A–503D), and Terrace-9 Pool + Cabanas + Fitness + BBQ Deck.
 */

export const HOTEL_CASTLE_SALAM_ANCHOR = {
  x: -704.8,
  z: -255.8,
  rotY: Math.PI - 0.16, // +Z faces NNW toward Chingri Chattar; lx < 0 East (Left), lx > 0 West (Right)
};

const { x: CX, z: CZ, rotY: ROT_Y } = HOTEL_CASTLE_SALAM_ANCHOR;
const COS_R = Math.cos(ROT_Y);
const SIN_R = Math.sin(ROT_Y);

const W = 26.4;
const Z_FRONT = 7.60;   // Locked 1:1 to KDA Avenue front building line
const Z_BACK = -22.40;  // Rearward expansion into 100% verified clear plot
const D = Z_FRONT - Z_BACK; // 30.0m depth -> 792 m² (8,525 sq ft) per floor!
const Z_MID = (Z_FRONT + Z_BACK) * 0.5; // -7.40

const LOBBY_Y = 0.50;
const LEFT_ROOF_Y = 21.80;
const RIGHT_ROOF_Y = 24.40;

const CASTLE_LIFT_STOPS = [
  { code: 'GF', label: 'GF · Grand Lobby, Mövenpick & Business Center', y: LOBBY_Y },
  { code: '2F', label: '2F · The Avenue, Bistro-C & VIP Dining', y: 4.50 },
  { code: '3F', label: '3F · Grand Ballroom & 3 Conference Halls', y: 9.20 },
  { code: '4F', label: '4F · Guest Suites 401–408 (Standard to Deluxe)', y: 13.40 },
  { code: '5F', label: '5F · Executive 501, King 502 & Presidential 503', y: 17.60 },
  { code: 'RF', label: 'RF · Terrace-9 Pool, Gym & Lower BBQ Deck', y: RIGHT_ROOF_Y },
];

// Central Elevator Shaft & Cutout Coordinates (aligned 100% with CORE_HOLES[0]!)
const LIFT_LX = 0.0;
const LIFT_LZ = -6.02;
const LIFT_DOOR_Z = -4.80;

// Enclosed U-Shaped Switchback Stairwell Core (aligned 100% with CORE_HOLES[1]!)
const STAIR_X0 = 1.80;
const STAIR_MID_X = 3.60;
const STAIR_X1 = 5.40;
const STAIR_REAR_Z = -9.60;
const STAIR_LAND_Z = -8.45;
const STAIR_FRONT_RUN_Z = -5.55;
const STAIR_OPEN_Z = -4.80;
const STAIR_FLIGHTS = [
  [0.50, 4.50],   // GF -> 2F (mid-landing 2.50)
  [4.50, 9.20],   // 2F -> 3F (mid-landing 6.85)
  [9.20, 13.40],  // 3F -> 4F (mid-landing 11.30)
  [13.40, 17.60], // 4F -> 5F (mid-landing 15.50)
  [17.60, 21.00], // 5F -> Enclosed Mezzanine Turnaround (mid-landing 19.30)
  [21.00, 24.40], // Mezzanine -> RF Terrace-9 Penthouse Doorway (mid-landing 22.70)
];

// Rooftop Terrace-9 Pool Dimensions
const poolCX = 7.8;
const poolCZ = 2.4;
const poolW = 9.6;
const poolD = 5.2;

// 4 Real-Time Warm Architectural Key Lights per floor (index 0 = real PCF shadow-casting hero key light!)
const FLOOR_LIGHT_RIGS = [
  // GF: Chesterfield Lounge, Hourglass Crystal Column, Grand Reception & Elevator Foyer, Rear Business Wing
  [
    { pos: [4.8, 3.65, 1.8], color: 0xffd288, intensity: 15.0, dist: 21, castShadow: true },
    { pos: [-1.8, 3.45, 1.4], color: 0xffcc70, intensity: 13.0, dist: 19 },
    { pos: [-4.6, 3.50, -5.2], color: 0xffe0a8, intensity: 12.5, dist: 18 },
    { pos: [1.0, 3.50, -15.5], color: 0xffdfa0, intensity: 12.0, dist: 19 },
  ],
  // 2F: The Avenue Main Dining, Quilted Banquette Wash, Bistro-C, Rear Kitchen/VIP Dining
  [
    { pos: [-7.4, 8.20, 1.0], color: 0xffcc76, intensity: 16.0, dist: 22, castShadow: true },
    { pos: [-9.8, 8.05, -6.5], color: 0xffc468, intensity: 13.0, dist: 19 },
    { pos: [8.6, 8.10, 1.2], color: 0xffd488, intensity: 12.5, dist: 18 },
    { pos: [4.5, 8.10, -16.5], color: 0xffe0a6, intensity: 12.5, dist: 19 },
  ],
  // 3F: Grand Ballroom Front, Ballroom Rear & Stage, Conference Hall A, Conference Halls B/C
  [
    { pos: [-5.6, 12.45, 1.4], color: 0xffd68c, intensity: 16.5, dist: 22, castShadow: true },
    { pos: [-7.4, 12.35, -13.0], color: 0xffc864, intensity: 14.0, dist: 20 },
    { pos: [9.2, 12.45, 1.0], color: 0xfff0d4, intensity: 14.5, dist: 19 },
    { pos: [9.2, 12.40, -14.2], color: 0xfff0d4, intensity: 13.5, dist: 19 },
  ],
  // 4F: Room 403 Superior Double, Rooms 401-402, Room 404/406, Rear Suites 407-408
  [
    { pos: [3.2, 16.65, 2.4], color: 0xffd896, intensity: 15.0, dist: 19, castShadow: true },
    { pos: [-6.4, 16.55, 2.4], color: 0xffd89c, intensity: 13.5, dist: 18 },
    { pos: [9.2, 16.55, -2.5], color: 0xffd89c, intensity: 13.0, dist: 18 },
    { pos: [0.0, 16.55, -16.5], color: 0xffe2b4, intensity: 14.0, dist: 20 },
  ],
  // 5F: Presidential 12-Seat Dining Salon, Presidential Master 503A, Executive 501 / King 502, Rear Suites 503B-D
  [
    { pos: [9.2, 20.85, -6.5], color: 0xffd48c, intensity: 16.5, dist: 20, castShadow: true },
    { pos: [7.6, 20.75, 2.6], color: 0xffdca2, intensity: 14.5, dist: 18 },
    { pos: [-5.4, 20.75, 2.0], color: 0xffd694, intensity: 14.5, dist: 19 },
    { pos: [0.0, 20.75, -16.5], color: 0xffd898, intensity: 14.5, dist: 20 },
  ],
  // RF: Fitness Centre, Rear Gym/Cabanas, Terrace-9 Sunset Bar, Lower BBQ Grill
  [
    { pos: [8.4, 27.10, -16.2], color: 0xffe2b4, intensity: 14.5, dist: 18, castShadow: true },
    { pos: [0.9, 26.85, -17.5], color: 0xffe2b4, intensity: 10.5, dist: 14 },
    { pos: [0.8, 26.35, 4.8], color: 0xffc060, intensity: 14.5, dist: 20 },
    { pos: [-7.8, 23.85, -13.5], color: 0xffb852, intensity: 15.0, dist: 24 },
  ],
];

export function castleSalamLocalToWorld(lx, ly, lz, out = new THREE.Vector3()) {
  out.set(
    CX + lx * COS_R + lz * SIN_R,
    ly,
    CZ - lx * SIN_R + lz * COS_R,
  );
  return out;
}

export function castleSalamWorldToLocalXZ(wx, wz) {
  const dx = wx - CX;
  const dz = wz - CZ;
  return {
    lx: dx * COS_R - dz * SIN_R,
    lz: dx * SIN_R + dz * COS_R,
  };
}

function inCoreHole(lx, lz, pad = 0.0) {
  for (let i = 0; i < CORE_HOLES.length; i++) {
    const h = CORE_HOLES[i];
    if (lx >= h[0] - pad && lx <= h[1] + pad && lz >= h[2] - pad && lz <= h[3] + pad) return true;
  }
  return false;
}

function resolveCircleAABB(pt, r, minX, maxX, minZ, maxZ) {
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

function seeded(seed = 1996) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeTaupeConcreteTex(hex, seedVal = 311, { streak = 0.095, panelGrid = false } = {}) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7200; i++) {
    ctx.fillStyle = rnd() > 0.5
      ? `rgba(255,248,244,${0.024 + rnd() * 0.038})`
      : `rgba(38,26,24,${0.024 + rnd() * 0.045})`;
    ctx.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 4, 2 + rnd() * 4);
  }
  for (let i = 0; i < 42; i++) {
    const x = rnd() * 512;
    const h = 42 + rnd() * 145;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `rgba(32,20,18,${streak})`);
    g.addColorStop(1, 'rgba(32,20,18,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 3 + rnd() * 6, h);
  }
  if (panelGrid) {
    ctx.strokeStyle = 'rgba(55,38,36,0.14)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 512; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke(); }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeTerracottaBaseStoneTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(842);
  ctx.fillStyle = '#9a684e';
  ctx.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 512; x += 128) {
      const d = Math.floor((rnd() - 0.5) * 26);
      ctx.fillStyle = `rgb(${156 + d}, ${106 + Math.floor(d * 0.7)}, ${79 + Math.floor(d * 0.6)})`;
      ctx.fillRect(x + 2, y + 2, 124, 60);
      for (let s = 0; s < 35; s++) {
        ctx.fillStyle = rnd() > 0.5 ? 'rgba(245,212,185,0.14)' : 'rgba(54,28,16,0.16)';
        ctx.fillRect(x + 2 + rnd() * 120, y + 2 + rnd() * 56, 4 + rnd() * 12, 2 + rnd() * 4);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeForecourtPaverTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(663);
  ctx.fillStyle = '#9c8a7e';
  ctx.fillRect(0, 0, 512, 512);
  const bw = 64, bh = 32;
  for (let row = 0; row < 512 / bh; row++) {
    const offX = (row % 2) * (bw * 0.5);
    for (let col = -1; col <= 512 / bw; col++) {
      const x = col * bw + offX;
      const y = row * bh;
      const warmBrick = ((row + col) % 3 === 0);
      const d = Math.floor((rnd() - 0.5) * 18);
      ctx.fillStyle = warmBrick
        ? `rgb(${156 + d}, ${118 + Math.floor(d * 0.7)}, ${104 + Math.floor(d * 0.6)})`
        : `rgb(${162 + d}, ${150 + d}, ${140 + d})`;
      ctx.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
    }
  }
  for (let i = 0; i < 5200; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,248,242,0.035)' : 'rgba(35,28,24,0.045)';
    ctx.fillRect(rnd() * 512, rnd() * 512, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 3.5);
  return tex;
}

function makeLightGraniteStepTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(771);
  ctx.fillStyle = '#d3cdc6';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const v = rnd();
    ctx.fillStyle = v > 0.65 ? 'rgba(255,252,248,0.34)' : (v > 0.30 ? 'rgba(110,104,98,0.22)' : 'rgba(42,38,36,0.26)');
    ctx.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2.5, 1 + rnd() * 2.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function makeDrivewayHazardStripeTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#eab308';
  for (let x = -256; x < 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 256); ctx.lineTo(x + 64, 256); ctx.lineTo(x + 320, 0); ctx.lineTo(x + 256, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  return tex;
}

function makeMullionedCurtainGlassTex(tint = 'blue', cols = 6, rows = 10) {
  const Wc = 512, Hc = 512;
  const c = document.createElement('canvas'); c.width = Wc; c.height = Hc;
  const ctx = c.getContext('2d');
  const ec = document.createElement('canvas'); ec.width = Wc; ec.height = Hc;
  const ectx = ec.getContext('2d');
  ectx.fillStyle = '#000000'; ectx.fillRect(0, 0, Wc, Hc);

  const rnd = seeded(tint === 'blue' ? 701 : 709);
  const g = ctx.createLinearGradient(0, 0, Wc * 0.45, Hc);
  if (tint === 'blue') {
    g.addColorStop(0, '#3a94cc'); g.addColorStop(0.38, '#175e96'); g.addColorStop(0.72, '#0d3b66'); g.addColorStop(1, '#09233d');
  } else {
    g.addColorStop(0, '#35ba82'); g.addColorStop(0.45, '#198055'); g.addColorStop(1, '#0b3e28');
  }
  ctx.fillStyle = g; ctx.fillRect(0, 0, Wc, Hc);

  // Diagonal architectural sky-cloud specular reflection sheen across facade glass
  const skyG = ctx.createLinearGradient(0, 0, Wc, Hc);
  skyG.addColorStop(0.0, 'rgba(224,244,255,0.22)');
  skyG.addColorStop(0.30, 'rgba(224,244,255,0.04)');
  skyG.addColorStop(0.55, 'rgba(255,244,218,0.16)');
  skyG.addColorStop(1.0, 'rgba(10,24,40,0.12)');
  ctx.fillStyle = skyG; ctx.fillRect(0, 0, Wc, Hc);

  const cw = Wc / cols, rh = Hc / rows;
  for (let r = 0; r < rows; r++) {
    const isSpandrel = rows >= 6 && (r % 2 === 1) && false;
    for (let cl = 0; cl < cols; cl++) {
      const px = cl * cw, py = r * rh;
      const v = (rnd() - 0.5) * 0.16;
      ctx.fillStyle = v > 0 ? `rgba(220,248,255,${v})` : `rgba(8,20,32,${-v})`;
      ctx.fillRect(px + 3, py + 3, cw - 6, rh - 6);
      // Darker opaque horizontal spandrel header band at top 22% of each floor bay
      ctx.fillStyle = tint === 'blue' ? 'rgba(6,22,38,0.44)' : 'rgba(6,28,18,0.44)';
      ctx.fillRect(px + 3, py + 3, cw - 6, (rh - 6) * 0.22);
      // Realistic multi-temperature warm-lit luxury hotel suites at night (~60% occupancy, NEVER chalky flat white!)
      if (!isSpandrel && rnd() > 0.40) {
        const tone = rnd();
        let topCol, midCol, botCol, lampCol;
        if (tone > 0.62) {
          // 2400K rich amber suite lamp glow
          topCol = 'rgba(218, 128, 44, 0.88)';
          midCol = 'rgba(248, 166, 68, 0.92)';
          botCol = 'rgba(72, 34, 12, 0.72)';
          lampCol = 'rgba(255, 224, 148, 0.95)';
        } else if (tone > 0.30) {
          // 2800K warm champagne gold
          topCol = 'rgba(232, 168, 84, 0.84)';
          midCol = 'rgba(252, 200, 118, 0.88)';
          botCol = 'rgba(64, 38, 16, 0.68)';
          lampCol = 'rgba(255, 238, 186, 0.92)';
        } else if (tone > 0.14) {
          // 2150K dim intimate bedside evening lamp
          topCol = 'rgba(130, 68, 22, 0.65)';
          midCol = 'rgba(196, 112, 38, 0.72)';
          botCol = 'rgba(42, 18, 8, 0.60)';
          lampCol = 'rgba(255, 198, 108, 0.88)';
        } else {
          // 4200K cool executive desk lounge contrast
          topCol = 'rgba(124, 174, 212, 0.56)';
          midCol = 'rgba(168, 208, 236, 0.60)';
          botCol = 'rgba(28, 46, 66, 0.58)';
          lampCol = 'rgba(220, 240, 255, 0.78)';
        }
        const wy = py + 4 + (rh - 6) * 0.22;
        const wh = (rh - 8) * 0.76;
        const ww = cw - 10;
        // Soft ceiling-to-floor interior room glow gradient
        const rg = ectx.createLinearGradient(0, wy, 0, wy + wh);
        rg.addColorStop(0.0, topCol);
        rg.addColorStop(0.45, midCol);
        rg.addColorStop(1.0, botCol);
        ectx.fillStyle = rg;
        ectx.fillRect(px + 5, wy, ww, wh);
        // Warm overhead chandelier / bedside lamp radial hotspot inside room
        const lx = px + 5 + ww * (0.30 + rnd() * 0.40);
        const ly = wy + wh * (0.28 + rnd() * 0.30);
        const lrad = ectx.createRadialGradient(lx, ly, 1, lx, ly, Math.max(ww, wh) * 0.42);
        lrad.addColorStop(0, lampCol);
        lrad.addColorStop(1, 'rgba(0,0,0,0)');
        ectx.fillStyle = lrad;
        ectx.fillRect(px + 5, wy, ww, wh);
        // Horizontal sheer blind / Venetian louver depth lines on ~45% of rooms
        if (rnd() > 0.55) {
          ectx.fillStyle = 'rgba(22, 14, 8, 0.22)';
          const blindEnd = wy + wh * (0.35 + rnd() * 0.40);
          for (let by = wy + 3; by < blindEnd; by += 4) ectx.fillRect(px + 5, by, ww, 1.5);
        }
        // Subtle interior ceiling drop beam & low silhouette furniture at bottom sill
        ectx.fillStyle = 'rgba(14, 9, 6, 0.58)';
        ectx.fillRect(px + 5, wy, ww, wh * 0.08);
        if (rnd() > 0.35) {
          const fw = ww * (0.28 + rnd() * 0.26);
          const fh = wh * (0.16 + rnd() * 0.14);
          ectx.fillRect(px + 5 + ww * (0.18 + rnd() * 0.32), wy + wh - fh, fw, fh);
        }
        // Subtle hint of warm interior depth by day too
        ctx.fillStyle = 'rgba(255,212,148,0.11)';
        ctx.fillRect(px + 5, wy, ww, wh);
        // Draped left & right blackout curtains silhouetting each hotel room window
        const drapeW = ww * (0.14 + rnd() * 0.16);
        ectx.fillStyle = 'rgba(12, 9, 8, 0.78)';
        ectx.fillRect(px + 5, wy, drapeW, wh);
        if (rnd() > 0.32) ectx.fillRect(px + cw - 5 - drapeW, wy, drapeW, wh);
      }
      // Subtle angled glass pane specular highlight
      ctx.fillStyle = 'rgba(240,248,255,0.13)';
      ctx.fillRect(px + 5, py + 4, (cw - 10) * 0.18, rh - 8);
    }
  }
  // Crisp dark anodized bronze-slate aluminum curtain-wall mullion frame grid
  ctx.fillStyle = tint === 'blue' ? '#0c1a2a' : '#0b2218';
  for (let cl = 0; cl <= cols; cl++) ctx.fillRect(Math.round(cl * cw) - 3, 0, 6, Hc);
  for (let r = 0; r <= rows; r++) ctx.fillRect(0, Math.round(r * rh) - 3, Wc, 6);
  // Subtle metallic highlight line along mullions
  ctx.fillStyle = 'rgba(180,210,235,0.22)';
  for (let cl = 0; cl < cols; cl++) ctx.fillRect(Math.round(cl * cw) + 3, 0, 1.5, Hc);

  // CRITICAL: Enable RepeatWrapping so world-UV merged curtain-wall boxes tile cleanly without edge clamping!
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  const emissiveMap = new THREE.CanvasTexture(ec);
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.anisotropy = 8;
  return { map, emissiveMap };
}

function makePoolCausticsTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const d = img.data;
  // Seamless periodic interlocking cellular water-caustic web (zero seams across UV scroll!)
  for (let y = 0; y < S; y++) {
    const v = (y / S) * Math.PI * 2;
    for (let x = 0; x < S; x++) {
      const u = (x / S) * Math.PI * 2;
      const w1 = Math.abs(Math.sin(u * 3 + Math.cos(v * 2) * 1.1) + Math.cos(v * 3 - Math.sin(u * 2) * 1.1));
      const w2 = Math.abs(Math.sin((u - v) * 2 + Math.sin(u * 3) * 0.7) + Math.cos((u + v) * 2));
      const ridge = Math.pow(Math.max(0, 1.0 - Math.min(w1, w2) * 0.62), 3.4);
      const idx = (y * S + x) * 4;
      d[idx] = Math.round(135 * ridge);
      d[idx + 1] = Math.round(244 * ridge);
      d[idx + 2] = Math.round(255 * ridge);
      d[idx + 3] = Math.round(220 * ridge);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.2, 2.2);
  return tex;
}

function makeFacadeUplightBeamTex() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 256);
  // Upward grazing warm 2600K architectural facade pillar wash cone
  const g = ctx.createRadialGradient(64, 240, 4, 64, 150, 122);
  g.addColorStop(0.0, 'rgba(255, 206, 122, 0.92)');
  g.addColorStop(0.28, 'rgba(255, 184, 88, 0.48)');
  g.addColorStop(0.65, 'rgba(240, 152, 62, 0.14)');
  g.addColorStop(1.0, 'rgba(240, 140, 48, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePoolRippleNormalTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const d = img.data;
  for (let y = 0; y < S; y++) {
    const v = (y / S) * Math.PI * 2;
    for (let x = 0; x < S; x++) {
      const u = (x / S) * Math.PI * 2;
      // Seamless periodic multi-wave water ripple gradient
      const dx = Math.cos(u * 3 + v * 2) * 0.36 + Math.cos(u * 5 - v * 4) * 0.24 + Math.cos(u * 8 + v * 3) * 0.14;
      const dy = Math.sin(u * 2 + v * 4) * 0.36 + Math.sin(u * 4 - v * 6) * 0.24 + Math.cos(u * 3 - v * 7) * 0.14;
      const idx = (y * S + x) * 4;
      d[idx] = Math.max(0, Math.min(255, Math.round(128 + dx * 56)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + dy * 56)));
      d[idx + 2] = 248;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.5, 2.0);
  return tex;
}

function makeFlagTex(kind = 'bd') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 160;
  const ctx = c.getContext('2d');
  if (kind === 'bd') {
    ctx.fillStyle = '#006a4e';
    ctx.fillRect(0, 0, 256, 160);
    ctx.beginPath();
    ctx.arc(114, 80, 44, 0, Math.PI * 2);
    ctx.fillStyle = '#f42a41';
    ctx.fill();
  } else {
    ctx.fillStyle = '#0f213d';
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = '#d8b45e';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 144);
    ctx.beginPath();
    ctx.arc(128, 76, 34, 0, Math.PI * 2);
    ctx.strokeStyle = '#f5d882';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#f5d882';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CS', 128, 76);
    ctx.font = 'bold 11px "Manrope", sans-serif';
    ctx.fillText('★ CASTLE SALAM ★', 128, 128);
  }
  // Subtle cloth ripple shading folds
  for (let x = 0; x < 256; x += 2) {
    const fold = Math.sin((x / 256) * Math.PI * 5) * 0.11;
    ctx.fillStyle = fold > 0 ? `rgba(255,255,255,${fold})` : `rgba(0,0,0,${-fold * 1.4})`;
    ctx.fillRect(x, 0, 2, 160);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeValetSignTex() {
  const c = document.createElement('canvas');
  c.width = 768; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f1f38';
  ctx.fillRect(0, 0, 768, 96);
  ctx.strokeStyle = '#d8b45e';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 760, 88);
  ctx.fillStyle = '#f5d882';
  ctx.font = '800 29px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('▼  VALET PARKING  ·  MAX HEIGHT 3.0M', 384, 49, 712);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeCrestStarsTex() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f1f38';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#d8b45e';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 120);
  ctx.fillStyle = '#f5d882';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★  ★  ★  ★', 256, 50);
  ctx.font = '800 20px "Manrope", sans-serif';
  ctx.fillStyle = '#e0f2fe';
  ctx.fillText('EST. 1996  ·  KHULNA', 256, 94);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCanopyCursiveTex() {
  const Wc = 1024, Hc = 160;
  const c = document.createElement('canvas'); c.width = Wc; c.height = Hc;
  const ctx = c.getContext('2d');
  const ec = document.createElement('canvas'); ec.width = Wc; ec.height = Hc;
  const ectx = ec.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, Hc);
  g.addColorStop(0, '#622820'); g.addColorStop(0.5, '#461a16'); g.addColorStop(1, '#2d0f0d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, Wc, Hc);
  ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, Wc - 8, Hc - 8);
  ectx.fillStyle = '#000000'; ectx.fillRect(0, 0, Wc, Hc);
  ectx.strokeStyle = 'rgba(255,255,255,0.45)'; ectx.lineWidth = 6; ectx.strokeRect(4, 4, Wc - 8, Hc - 8);
  for (const target of [ctx, ectx]) {
    target.fillStyle = '#ffffff';
    target.textAlign = 'center';
    target.textBaseline = 'middle';
    target.font = 'italic bold 82px "Brush Script MT", "Segoe Script", "Georgia", serif';
    target.fillText('Hotel Castle Salam', Wc * 0.54, Hc * 0.52, Wc - 120);
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(ec);
  return { map, emissiveMap };
}

function makeCanopySoffitGridTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#dfe5ec'; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#334155'; ctx.lineWidth = 6;
  for (let p = 0; p <= 256; p += 64) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(256, p); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 2);
  return tex;
}

function makeGraniteMonumentTex() {
  const Wc = 768, Hc = 384;
  const c = document.createElement('canvas'); c.width = Wc; c.height = Hc;
  const ctx = c.getContext('2d');
  const ec = document.createElement('canvas'); ec.width = Wc; ec.height = Hc;
  const ectx = ec.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, Wc, Hc);
  g.addColorStop(0, '#221e1b'); g.addColorStop(0.5, '#13110f'); g.addColorStop(1, '#26211d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, Wc, Hc);
  const rnd = seeded(914);
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,244,226,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(rnd() * Wc, rnd() * Hc, 2, 2);
  }
  ectx.fillStyle = '#000000'; ectx.fillRect(0, 0, Wc, Hc);
  for (const t of [ctx, ectx]) {
    t.fillStyle = '#f5c451'; t.textAlign = 'center'; t.textBaseline = 'middle';
    t.font = 'bold 34px "Georgia", serif'; t.fillText('★  ★  ★', Wc * 0.5, 92);
    t.font = 'italic bold 74px "Brush Script MT", "Segoe Script", "Georgia", serif';
    t.fillText('Hotel Castle Salam', Wc * 0.5, 198, Wc - 64);
    t.fillStyle = '#e5e7eb'; t.font = '600 32px "Noto Sans Bengali", "Segoe UI", sans-serif';
    t.fillText('হোটেল ক্যাসেল সালাম', Wc * 0.5, 282);
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(ec);
  return { map, emissiveMap };
}

function makeOpenworkRooftopScriptTex() {
  const Wc = 1024, Hc = 256;
  const c = document.createElement('canvas'); c.width = Wc; c.height = Hc;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, Wc, Hc);
  ctx.fillStyle = '#334155';
  ctx.fillRect(40, Hc - 26, Wc - 80, 10);
  for (let x = 90; x <= Wc - 90; x += 140) ctx.fillRect(x, 85, 7, Hc - 105);
  ctx.lineJoin = 'round'; ctx.strokeStyle = '#3f2e2b'; ctx.lineWidth = 10;
  ctx.font = 'italic bold 118px "Brush Script MT", "Segoe Script", "Georgia", serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeText('Hotel Castle Salam', Wc * 0.5, Hc * 0.52, Wc - 64);
  ctx.fillStyle = '#fff8eb';
  ctx.fillText('Hotel Castle Salam', Wc * 0.5, Hc * 0.52, Wc - 64);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeVerticalHotelBannerTex() {
  const Wc = 320, Hc = 1024;
  const c = document.createElement('canvas'); c.width = Wc; c.height = Hc;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, Hc);
  grad.addColorStop(0.0, '#0f1f3a');
  grad.addColorStop(0.5, '#172b4d');
  grad.addColorStop(1.0, '#0b162a');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, Wc, Hc);
  // Subtle warm vertical center sheen
  const rad = ctx.createRadialGradient(Wc * 0.5, Hc * 0.45, 20, Wc * 0.5, Hc * 0.45, 420);
  rad.addColorStop(0, 'rgba(218, 180, 96, 0.22)');
  rad.addColorStop(1, 'rgba(218, 180, 96, 0.0)');
  ctx.fillStyle = rad; ctx.fillRect(0, 0, Wc, Hc);
  // Double antique-gold hairline border & corner diamonds
  ctx.strokeStyle = '#e0be70'; ctx.lineWidth = 8; ctx.strokeRect(12, 12, Wc - 24, Hc - 24);
  ctx.lineWidth = 2.5; ctx.strokeRect(24, 24, Wc - 48, Hc - 48);
  // Circular CS Heritage Crest Medallion at top
  ctx.beginPath(); ctx.arc(Wc * 0.5, 118, 56, 0, Math.PI * 2);
  ctx.fillStyle = '#0d192e'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#f2d382'; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5d88a'; ctx.font = 'bold 42px Georgia, serif'; ctx.fillText('CS', Wc * 0.5, 120);
  ctx.font = 'bold 20px Georgia, serif'; ctx.fillText('★  ★  ★  ★', Wc * 0.5, 206);
  ctx.fillStyle = '#fff8e6'; ctx.font = 'italic bold 34px Georgia, serif';
  ctx.fillText('Hotel', Wc * 0.5, 272);
  ctx.fillText('Castle Salam', Wc * 0.5, 316, Wc - 64);
  ctx.fillStyle = '#e6c470'; ctx.fillRect(68, 356, Wc - 136, 2.5);
  // Crisp gold highlight items
  const items = [
    ['THE AVENUE', 'FINE DINING', 432],
    ['TERRACE-9', 'ROOFTOP POOL', 562],
    ['GRAND', 'BALLROOM', 692],
    ['LUXURY', 'SUITES & SPA', 816],
  ];
  for (const [t1, t2, yy] of items) {
    ctx.fillStyle = '#fff5d8'; ctx.font = 'bold 28px Georgia, serif'; ctx.fillText(t1, Wc * 0.5, yy);
    ctx.fillStyle = '#e8c46c'; ctx.font = '600 18px "Segoe UI", Arial, sans-serif'; ctx.fillText(t2, Wc * 0.5, yy + 32);
    ctx.fillStyle = 'rgba(232,196,108,0.45)'; ctx.fillRect(102, yy + 62, Wc - 204, 1.5);
  }
  ctx.fillStyle = '#cbd5e1'; ctx.font = '600 18px "Segoe UI", Arial, sans-serif';
  ctx.fillText('G-8 KDA AVENUE', Wc * 0.5, 926);
  ctx.fillStyle = '#f2d382'; ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
  ctx.fillText('KHULNA · EST. 1996', Wc * 0.5, 960);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeCollapsibleGateTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#141619'; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 5;
  for (let x = 8; x < 256; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); }
  ctx.lineWidth = 3;
  for (let y = 0; y < 256; y += 48) {
    for (let x = 8; x < 232; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 24, y + 48); ctx.moveTo(x + 24, y); ctx.lineTo(x, y + 48); ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePoolMosaicTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(991);
  ctx.fillStyle = '#0e5263'; ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = `rgb(${14 + Math.floor(rnd() * 22)}, ${132 + Math.floor(rnd() * 44)}, ${158 + Math.floor(rnd() * 48)})`;
      ctx.fillRect(x + 1, y + 1, 14, 14);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3);
  return tex;
}

function makeMovenpickSignTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#24140e'; ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#d8a332'; ctx.lineWidth = 4; ctx.strokeRect(4, 4, 504, 120);
  ctx.fillStyle = '#f8f2e4'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px "Georgia", serif'; ctx.fillText('MÖVENPICK', 256, 48);
  ctx.fillStyle = '#f5c451'; ctx.font = '600 18px "Manrope", sans-serif';
  ctx.fillText('SWISS ICE CREAM & LOBBY LOUNGE · HIGH TEA', 256, 92, 470);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeConferenceScreenTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 288;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, 512, 288);
  ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 0, 512, 58);
  ctx.fillStyle = '#f5b841'; ctx.font = 'italic bold 26px "Georgia", serif';
  ctx.fillText('Hotel Castle Salam · Corporate Conference', 24, 38);
  ctx.fillStyle = '#334155'; ctx.font = 'bold 20px "Manrope", sans-serif';
  ctx.fillText('Khulna Executive Summit 2026', 24, 108);
  [120, 165, 145, 205, 190].forEach((h, i) => {
    ctx.fillStyle = i === 3 ? '#b45309' : '#0f4c81';
    ctx.fillRect(46 + i * 86, 255 - h * 0.55, 52, h * 0.55);
  });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCornerShopSignTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#991b1b'; ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#fef2f2'; ctx.fillRect(0, 0, 512, 54);
  ctx.fillStyle = '#b91c1c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px "Noto Sans Bengali", "Segoe UI", sans-serif';
  ctx.fillText('বলেশ্বর পরিবহন (প্রাঃ) লিঃ', 256, 29, 480);
  ctx.fillStyle = '#fde68a'; ctx.font = '600 22px "Manrope", sans-serif';
  ctx.fillText('G-8 K.D.A. AVENUE · ROYAL MORE COUNTER', 256, 92, 480);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildHotelCastleSalamWorld(parent, waterHub = null, renderer = null) {
  const root = new THREE.Group();
  root.name = 'HotelCastleSalam_G8_KDA_V7_Grand';
  root.position.set(CX, 0, CZ);
  root.rotation.y = ROT_Y;
  root.updateMatrix();
  root.matrixAutoUpdate = false;
  parent.add(root);

  const exteriorShellG = new THREE.Group();
  const roofDetailG = new THREE.Group();
  const liftAnimG = new THREE.Group();
  const stairwellG = new THREE.Group();
  stairwellG.name = 'CastleSalamStairwellCore';

  const floorGroups = CASTLE_LIFT_STOPS.map((s) => {
    const g = new THREE.Group();
    g.name = `CastleSalamFloor_${s.code}`;
    return g;
  });
  const floorHeroGroups = CASTLE_LIFT_STOPS.map((s) => {
    const g = new THREE.Group();
    g.name = `CastleSalamHero_${s.code}`;
    return g;
  });
  const exteriorHeroG = new THREE.Group();
  exteriorHeroG.name = 'CastleSalamExteriorHero';
  root.add(exteriorShellG, exteriorHeroG, stairwellG, roofDetailG, liftAnimG, ...floorGroups, ...floorHeroGroups);

  // Shared Scene-Root Architectural PointLight Pool (permanently visible=true on Scene -> ZERO mid-drive shader recompiles!)
  const archLightPool = getSharedArchPointLights(parent);
  const _tmpLightWorld0 = new THREE.Vector3();
  const _tmpLightWorld1 = new THREE.Vector3();

  const floorColliders = CASTLE_LIFT_STOPS.map(() => []);
  const doorSystem = createHotelDoorSystem({ worldToLocalXZ: castleSalamWorldToLocalXZ });

  // Warm Golden 5-Star Hotel Interior PMREM Environment Map + 1024px Photographic PBR Assets
  const hotelWarmEnv = createHotelWarmPMREM(renderer);
  const A = getCastleSalamInteriorAssets(hotelWarmEnv);
  const vm = getCastleVerticalMats();
  const tripoMgr = createCastleSalamTripoManager(hotelWarmEnv, A.contactShadowMat, renderer);

  // --- Authentic Muted Dusty Mauve-Taupe Concrete Exterior PBR Materials (1024px Photographic WebP!) ---
  const taupeTex = makeTaupeConcreteTex('#b39892', 211, { streak: 0.095, panelGrid: true });
  const taupeShadeTex = makeTaupeConcreteTex('#8b726d', 212, { streak: 0.12 });
  const taupeTrimTex = makeTaupeConcreteTex('#c7b2ac', 215, { streak: 0.055 });
  const terraBaseTex = makeTerracottaBaseStoneTex();
  const forecourtTex = makeForecourtPaverTex();
  const poolTileTex = makePoolMosaicTex();

  const taupeMat = new THREE.MeshStandardMaterial({ map: taupeTex, roughness: 0.86, metalness: 0.02, envMapIntensity: 0.28 });
  taupeMat.userData.uvScale = 3.4;
  attachDerivedPBRMaps(taupeMat, taupeTex, { strength: 1.6, roughBase: 0.86, normalScale: 0.36 });
  applyCastlePhotoPBR(taupeMat, 'assets/castle_salam/textures/mauve_khulna_stucco.webp', {
    repeat: [1, 1], strength: 1.75, roughBase: 0.86, normalScale: 0.42,
  });

  const taupeShadeMat = new THREE.MeshStandardMaterial({ map: taupeShadeTex, roughness: 0.88, metalness: 0.02, envMapIntensity: 0.24 });
  attachDerivedPBRMaps(taupeShadeMat, taupeShadeTex, { strength: 1.7, roughBase: 0.88, normalScale: 0.36 });

  const taupeTrimMat = new THREE.MeshStandardMaterial({ map: taupeTrimTex, roughness: 0.80, metalness: 0.03, envMapIntensity: 0.34 });
  attachDerivedPBRMaps(taupeTrimMat, taupeTrimTex, { strength: 1.3, roughBase: 0.80, normalScale: 0.28 });

  const terraBaseMat = new THREE.MeshStandardMaterial({ map: terraBaseTex, roughness: 0.72, metalness: 0.04, envMapIntensity: 0.42 });
  attachDerivedPBRMaps(terraBaseMat, terraBaseTex, { strength: 1.8, roughBase: 0.72, normalScale: 0.42 });

  const forecourtMat = new THREE.MeshStandardMaterial({ map: forecourtTex, roughness: 0.86, metalness: 0.02, envMapIntensity: 0.24 });
  forecourtMat.userData.uvScale = 2.4;
  attachDerivedPBRMaps(forecourtMat, forecourtTex, { strength: 1.6, roughBase: 0.86, normalScale: 0.36 });
  applyCastlePhotoPBR(forecourtMat, 'assets/castle_salam/textures/khulna_forecourt_pavers.webp', {
    repeat: [1, 1], strength: 1.85, roughBase: 0.86, normalScale: 0.44,
  });

  const lightGraniteStepTex = makeLightGraniteStepTex();
  const lightGraniteStepMat = new THREE.MeshPhysicalMaterial({
    map: lightGraniteStepTex, roughness: 0.24, metalness: 0.06, clearcoat: 0.72, envMapIntensity: 0.78,
  });
  attachDerivedPBRMaps(lightGraniteStepMat, lightGraniteStepTex, { strength: 1.2, roughBase: 0.24, normalScale: 0.22 });

  const hazardStripeTex = makeDrivewayHazardStripeTex();
  const hazardStripeMat = new THREE.MeshStandardMaterial({ map: hazardStripeTex, roughness: 0.74, metalness: 0.04 });
  hazardStripeMat.userData.uvScale = 0.72;
  const darkGreenMarbleMat = new THREE.MeshPhysicalMaterial({
    color: 0x16382b, roughness: 0.18, metalness: 0.08, clearcoat: 0.86, envMapIntensity: 0.90,
  });
  const curbWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe6e4df, roughness: 0.88, metalness: 0.02 });
  const curbBlackMat = new THREE.MeshStandardMaterial({ color: 0x222326, roughness: 0.90, metalness: 0.02 });
  const safetyRedMat = new THREE.MeshStandardMaterial({ color: 0xc8231c, roughness: 0.38, metalness: 0.14 });
  const coneOrangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.44, metalness: 0.04 });
  const welcomeMatRed = new THREE.MeshStandardMaterial({ color: 0x8f1d1d, roughness: 0.94, metalness: 0.01 });
  const crimsonShopMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.10 });
  const garageConcreteMat = new THREE.MeshStandardMaterial({ color: 0x2c2b2a, roughness: 0.90, metalness: 0.02, envMapIntensity: 0.15 });
  const garageTubeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe2f2ff, emissiveIntensity: 1.85, roughness: 0.15 });

  const poolMosaicMat = new THREE.MeshPhysicalMaterial({
    map: poolTileTex, roughness: 0.16, metalness: 0.06, clearcoat: 0.92, clearcoatRoughness: 0.12, envMapIntensity: 1.15,
  });
  poolMosaicMat.userData.uvScale = 1.65;
  attachDerivedPBRMaps(poolMosaicMat, poolTileTex, { strength: 1.4, roughBase: 0.16, normalScale: 0.32 });
  applyCastlePhotoPBR(poolMosaicMat, 'assets/castle_salam/textures/teal_pool_mosaic.webp', {
    repeat: [1, 1], strength: 2.0, roughBase: 0.16, normalScale: 0.48,
  });

  const blueCurtain = makeMullionedCurtainGlassTex('blue', 4, 6);
  const blueCurtainMat = new THREE.MeshPhysicalMaterial({
    map: blueCurtain.map, emissive: 0xffffff, emissiveMap: blueCurtain.emissiveMap, emissiveIntensity: 0.14,
    roughness: 0.06, metalness: 0.26, clearcoat: 0.96, envMapIntensity: 1.75,
  });
  blueCurtainMat.userData.uvScale = 7.4;

  const greenCurtain = makeMullionedCurtainGlassTex('green', 6, 3);
  const greenCurtainMat = new THREE.MeshPhysicalMaterial({
    map: greenCurtain.map, emissive: 0xffffff, emissiveMap: greenCurtain.emissiveMap, emissiveIntensity: 0.16,
    roughness: 0.07, metalness: 0.22, clearcoat: 0.94, envMapIntensity: 1.68,
  });
  greenCurtainMat.userData.uvScale = 5.4;

  const recessedGreenWin = makeMullionedCurtainGlassTex('green', 2, 2);
  const recessedGreenWinMat = new THREE.MeshPhysicalMaterial({
    map: recessedGreenWin.map, emissive: 0xffffff, emissiveMap: recessedGreenWin.emissiveMap, emissiveIntensity: 0.14,
    roughness: 0.09, metalness: 0.20, clearcoat: 0.88, envMapIntensity: 1.48,
  });
  recessedGreenWinMat.userData.uvScale = 2.15;

  // Architectural exterior warm-gold night facade illumination strips & shop window glow!
  const facadeGoldLedMat = new THREE.MeshStandardMaterial({
    color: 0xffe8b0, emissive: 0xffc660, emissiveIntensity: 0.45, roughness: 0.22, metalness: 0.15,
  });
  const shopDisplayGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b8, emissive: 0xffc978, emissiveIntensity: 0.35, roughness: 0.28, metalness: 0.12,
  });
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x1e5628, roughness: 0.88, metalness: 0.02 });
  const anodizedMullionMat = new THREE.MeshStandardMaterial({ color: 0x241d17, roughness: 0.34, metalness: 0.68 });
  const flagBdMat = new THREE.MeshStandardMaterial({ map: makeFlagTex('bd'), roughness: 0.72, side: THREE.DoubleSide });
  const flagCsMat = new THREE.MeshStandardMaterial({ map: makeFlagTex('castle'), roughness: 0.68, side: THREE.DoubleSide });
  const valetSignTex = makeValetSignTex();
  const valetSignMat = new THREE.MeshStandardMaterial({
    map: valetSignTex, emissive: 0xffffff, emissiveMap: valetSignTex, emissiveIntensity: 0.55, roughness: 0.28,
  });
  const crestStarsTex = makeCrestStarsTex();
  const crestStarsMat = new THREE.MeshStandardMaterial({
    map: crestStarsTex, emissive: 0xffffff, emissiveMap: crestStarsTex, emissiveIntensity: 0.55, roughness: 0.24,
  });

  const canopySign = makeCanopyCursiveTex();
  const canopyFasciaMat = new THREE.MeshStandardMaterial({
    map: canopySign.map, emissive: 0xffffff, emissiveMap: canopySign.emissiveMap, emissiveIntensity: 0.55,
    roughness: 0.22, metalness: 0.18,
  });

  const soffitTex = makeCanopySoffitGridTex();
  const soffitMat = new THREE.MeshStandardMaterial({
    map: soffitTex, emissive: 0xfff5e0, emissiveMap: soffitTex, emissiveIntensity: 0.26, roughness: 0.56,
  });

  const monumentSign = makeGraniteMonumentTex();
  const monumentMat = new THREE.MeshPhysicalMaterial({
    map: monumentSign.map, emissive: 0xffe49e, emissiveMap: monumentSign.emissiveMap, emissiveIntensity: 0.52,
    roughness: 0.14, metalness: 0.20, clearcoat: 0.90,
  });

  const roofScriptTex = makeOpenworkRooftopScriptTex();
  const roofScriptMat = new THREE.MeshStandardMaterial({
    map: roofScriptTex, emissive: 0xfff3d1, emissiveMap: roofScriptTex, emissiveIntensity: 0.45,
    transparent: true, alphaTest: 0.18, side: THREE.DoubleSide, roughness: 0.30,
  });

  const vBannerTex = makeVerticalHotelBannerTex();
  const vBannerMat = new THREE.MeshStandardMaterial({
    map: vBannerTex, emissive: 0xffe8b4, emissiveMap: vBannerTex, emissiveIntensity: 0.14,
    roughness: 0.48, metalness: 0.12, side: THREE.DoubleSide,
  });
  const facadeWashMat = new THREE.MeshBasicMaterial({
    map: makeFacadeUplightBeamTex(),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const gateMat = new THREE.MeshStandardMaterial({ map: makeCollapsibleGateTex(), roughness: 0.40, metalness: 0.72 });
  const movenpickMat = new THREE.MeshStandardMaterial({ map: makeMovenpickSignTex(), emissive: 0xffd27a, emissiveIntensity: 0.32, roughness: 0.36 });
  const confScreenMat = new THREE.MeshStandardMaterial({ map: makeConferenceScreenTex(), emissive: 0xffffff, emissiveIntensity: 0.38, roughness: 0.32 });
  const cornerShopMat = new THREE.MeshStandardMaterial({ map: makeCornerShopSignTex(), roughness: 0.46, metalness: 0.08 });

  const terraPavTex = makeTaupeConcreteTex('#8e533b', 421, { streak: 0.075, panelGrid: true });
  const terraPavMat = new THREE.MeshStandardMaterial({ map: terraPavTex, roughness: 0.80, metalness: 0.04, envMapIntensity: 0.30 });
  attachDerivedPBRMaps(terraPavMat, terraPavTex, { strength: 1.8, roughBase: 0.82, normalScale: 0.42 });

  const mats = {
    taupe: taupeMat,
    taupeShade: taupeShadeMat,
    taupeTrim: taupeTrimMat,
    terraBase: terraBaseMat,
    forecourt: forecourtMat,
    garageConcrete: garageConcreteMat,
    garageTube: garageTubeMat,
    poolMosaic: poolMosaicMat,
    mahoganyCanopy: new THREE.MeshStandardMaterial({ color: 0x421814, roughness: 0.26, metalness: 0.20 }),
    terracottaPavilion: terraPavMat,
    poolWaterfallGlow: new THREE.MeshPhysicalMaterial({
      color: 0xbff6ff, emissive: 0x06b6d4, emissiveIntensity: 0.65, roughness: 0.08, transparent: true, opacity: 0.62, clearcoat: 0.96,
    }),
    poolLedBlue: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.40, roughness: 0.20 }),
  };

  const emissiveEntries = [
    { mat: blueCurtainMat, day: 0.05, night: 0.94 },
    { mat: greenCurtainMat, day: 0.06, night: 0.98 },
    { mat: recessedGreenWinMat, day: 0.05, night: 0.90 },
    { mat: vBannerMat, day: 0.08, night: 0.72 },
    { mat: canopyFasciaMat, day: 0.35, night: 1.85 },
    { mat: soffitMat, day: 0.18, night: 1.35 },
    { mat: monumentMat, day: 0.30, night: 1.75 },
    { mat: roofScriptMat, day: 0.18, night: 1.95 },
    { mat: A.warmCove, day: 0.88, night: 1.60 },
    { mat: A.crystalGlow, day: 0.92, night: 1.65 },
    { mat: A.edisonBulb, day: 1.35, night: 2.25 },
    { mat: A.amberBarGlow, day: 0.85, night: 1.75 },
    { mat: mats.poolWaterfallGlow, day: 0.55, night: 1.75 },
    { mat: mats.poolLedBlue, day: 0.72, night: 2.35 },
    { mat: facadeGoldLedMat, day: 0.28, night: 2.15 },
    { mat: shopDisplayGlowMat, day: 0.18, night: 1.15 },
    { mat: valetSignMat, day: 0.35, night: 1.15 },
    { mat: crestStarsMat, day: 0.35, night: 1.55 },
  ];

  // =========================================================================
  // 1. EXACT 1:1 KDA AVENUE ROAD-TO-DOOR FRONT FACADE + EXPANDED 30.0m SHELL
  // =========================================================================
  // Seamless weathered interlocking-brick & concrete forecourt apron spanning entire expanded plot!
  box(exteriorShellG, [W + 3.0, 0.16, D + 3.2], [0, 0.08, Z_MID + 0.9], mats.forecourt, { castShadow: false });
  const rampGeo = new THREE.BoxGeometry(W + 2.6, 0.14, 2.8);
  const rampMesh = new THREE.Mesh(rampGeo, mats.forecourt);
  rampMesh.position.set(0, 0.02, Z_FRONT + 2.75);
  rampMesh.rotation.x = 0.052;
  rampMesh.castShadow = false;
  rampMesh.receiveShadow = true;
  exteriorShellG.add(rampMesh);

  // Iconic Alternating Black-and-White Painted Road Curb along KDA Avenue edge
  for (let i = 0; i < 16; i++) {
    const cxCurb = -1.6 + i * 0.98;
    box(exteriorShellG, [0.96, 0.16, 0.24], [cxCurb, 0.08, Z_FRONT + 3.85], i % 2 === 0 ? curbBlackMat : curbWhiteMat, { castShadow: false });
  }
  // Orange-red traffic safety cone with reflective collar on far-left driveway edge
  const coneBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.34), curbBlackMat);
  coneBase.position.set(-12.65, 0.18, Z_FRONT + 1.95);
  exteriorShellG.add(coneBase);
  const coneBody = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.56, 12), coneOrangeMat);
  coneBody.position.set(-12.65, 0.48, Z_FRONT + 1.95);
  exteriorShellG.add(coneBody);
  cylinder(exteriorShellG, 0.075, 0.105, 0.10, [-12.65, 0.54, Z_FRONT + 1.95], curbWhiteMat, 12);

  // LEFT WING OUTER SHELL (EAST, lx ∈ [-13.2, -1.8], 30.0m DEEP, H = 21.80m)
  const leftW = 11.4;
  const leftCX = -7.5;
  box(exteriorShellG, [leftW, LEFT_ROOF_Y, 0.36], [leftCX, LEFT_ROOF_Y * 0.5, Z_BACK + 0.18], mats.taupe, { uvScale: 3.0 });
  box(exteriorShellG, [0.36, LEFT_ROOF_Y, D], [-13.02, LEFT_ROOF_Y * 0.5, Z_MID], mats.taupe, { uvScale: 2.8 });
  box(exteriorShellG, [leftW, 0.32, D], [leftCX, LEFT_ROOF_Y - 0.16, Z_MID], mats.taupeTrim);

  // --- GROUND FLOOR UNDER LEFT WING CANOPY (EXACT B08, S13 & B05!) ---
  box(exteriorShellG, [0.56, 4.15, 0.72], [-12.92, 2.08, Z_FRONT - 0.06], mats.taupe);
  box(exteriorShellG, [0.64, 4.15, 0.76], [-7.65, 2.08, Z_FRONT - 0.04], mats.taupe);
  box(exteriorShellG, [0.68, 0.56, 0.80], [-7.65, 0.48, Z_FRONT - 0.04], hazardStripeMat);
  box(exteriorShellG, [0.42, 0.62, 0.52], [-7.65, 4.30, Z_FRONT + 0.45], mats.taupe);
  box(exteriorShellG, [0.58, 4.15, 0.72], [-2.05, 2.08, Z_FRONT - 0.06], mats.taupe);

  // LEFT BAY (lx ∈ [-12.7, -7.98]): EXPANSIVE 18m DEEP DRIVE-IN VALET PARKING UNDERCROFT TUNNEL!
  box(exteriorShellG, [0.18, 3.25, 0.18], [-12.56, 1.80, Z_FRONT - 0.22], gateMat);
  box(exteriorShellG, [0.18, 3.25, 0.18], [-8.08, 1.80, Z_FRONT - 0.22], gateMat);
  box(exteriorShellG, [4.85, 0.34, 0.42], [-10.32, 3.34, 6.25], mats.taupeShade);
  // Illuminated `VALET PARKING · MAX HEIGHT 3.0M` clearance bar suspended at garage entrance!
  box(exteriorShellG, [3.68, 0.42, 0.10], [-10.32, 3.24, Z_FRONT - 0.12], vm.antiqueGold, { castShadow: false });
  const valetBarFace = new THREE.Mesh(new THREE.PlaneGeometry(3.56, 0.35), valetSignMat);
  valetBarFace.position.set(-10.32, 3.24, Z_FRONT - 0.06);
  exteriorShellG.add(valetBarFace);
  // 18.0m deep concrete valet parking floor & ceiling (lz ∈ [-10.4, +7.6])
  box(exteriorShellG, [5.15, 0.05, 18.0], [-10.3, 0.17, -1.4], mats.garageConcrete, { castShadow: false });
  box(exteriorShellG, [5.15, 0.24, 18.0], [-10.3, 3.92, -1.4], mats.garageConcrete, { castShadow: false });
  // Painted white parking bay stripes on the valet tunnel floor
  for (const bz of [-8.8, -5.6, -2.4, 0.8]) {
    box(exteriorShellG, [3.2, 0.012, 0.10], [-10.4, 0.20, bz], curbWhiteMat, { castShadow: false });
  }
  // Yellow-and-white safety bumper stripes along both tunnel walls (leaving valet doorway lz ∈ [-5.1, -3.3] clear!)
  box(exteriorShellG, [0.05, 0.52, 17.6], [-12.82, 0.48, -1.4], hazardStripeMat, { castShadow: false });
  box(exteriorShellG, [0.05, 0.52, 10.6], [-7.76, 0.48, 2.0], hazardStripeMat, { castShadow: false });
  box(exteriorShellG, [0.05, 0.52, 5.2], [-7.76, 0.48, -7.8], hazardStripeMat, { castShadow: false });
  // Two smooth light-granite transition steps at valet lobby doorway (lx = -7.65, lz = -4.2)
  box(exteriorShellG, [0.36, 0.16, 1.60], [-7.85, 0.26, -4.2], lightGraniteStepMat, { castShadow: false });
  box(exteriorShellG, [0.36, 0.32, 1.60], [-7.62, 0.34, -4.2], lightGraniteStepMat, { castShadow: false });
  // Recessed brushed-steel & glass fire-safety cabinet on left driveway wall
  box(exteriorShellG, [0.10, 0.78, 0.56], [-12.78, 1.55, 5.45], safetyRedMat);
  box(exteriorShellG, [0.12, 0.68, 0.46], [-12.76, 1.55, 5.45], A.darkGlass);
  // 8 Receding glowing white fluorescent ceiling tube lights spanning entire 18m garage tunnel
  for (const gz of [6.0, 3.8, 1.6, -0.6, -2.8, -5.0, -7.2, -9.2]) {
    box(exteriorShellG, [1.25, 0.05, 0.12], [-10.3, 3.74, gz], mats.garageTube, { castShadow: false });
  }
  // 5-Star Dark Emperador Marble & Fluted Antique-Gold Valet Concierge Kiosk + Brass Banker Lamp!
  box(exteriorShellG, [0.80, 1.06, 1.20], [-8.32, 0.70, 5.55], vm.emperadorMarble, { uvScale: 1.2 });
  for (const kz of [5.15, 5.42, 5.68, 5.95]) {
    box(exteriorShellG, [0.028, 0.78, 0.032], [-8.73, 0.70, kz], vm.antiqueGold, { castShadow: false });
  }
  for (const kx of [-8.56, -8.32, -8.08]) {
    box(exteriorShellG, [0.032, 0.78, 0.028], [kx, 0.70, 6.16], vm.antiqueGold, { castShadow: false });
  }
  box(exteriorShellG, [0.88, 0.06, 1.28], [-8.32, 1.25, 5.55], vm.creamMarbleTread);
  box(exteriorShellG, [0.90, 0.024, 1.30], [-8.32, 1.21, 5.55], vm.antiqueGold, { castShadow: false });
  box(exteriorShellG, [0.76, 0.032, 0.03], [-8.32, 1.14, 6.16], A.warmCove, { castShadow: false });
  cylinder(exteriorShellG, 0.055, 0.065, 0.02, [-8.28, 1.29, 5.82], vm.antiqueGold, 10);
  cylinder(exteriorShellG, 0.015, 0.018, 0.22, [-8.28, 1.41, 5.82], vm.antiqueGold, 8);
  cylinder(exteriorShellG, 0.075, 0.105, 0.09, [-8.28, 1.54, 5.82], A.edisonBulb, 12);
  box(exteriorShellG, [0.08, 1.95, 1.35], [-7.90, 2.25, 5.55], vm.emperadorMarble);
  box(exteriorShellG, [0.03, 0.65, 0.85], [-7.95, 2.15, 5.55], vm.antiqueGold, { castShadow: false });
  box(exteriorShellG, [0.65, 0.06, 0.14], [-8.32, 3.05, 5.55], A.warmCove, { castShadow: false });

  // RIGHT BAY UNDER CANOPY (lx ∈ [-7.35, -2.10]): EXACT SLIDER 0 COFFERED PORTICO + 3 LIGHT-GRANITE STEPS + RED MAT + GLASS DOORS!
  box(exteriorShellG, [5.4, 0.18, 3.4], [-4.72, 3.74, 5.95], A.ceilingWhite, { castShadow: false });
  box(exteriorShellG, [5.35, 0.20, 0.34], [-4.72, 3.58, 7.45], A.ceilingWhite, { castShadow: false });
  box(exteriorShellG, [5.35, 0.20, 0.34], [-4.72, 3.58, 4.55], A.ceilingWhite, { castShadow: false });
  box(exteriorShellG, [0.36, 0.20, 3.1], [-7.20, 3.58, 6.00], A.ceilingWhite, { castShadow: false });
  box(exteriorShellG, [0.36, 0.20, 3.1], [-2.24, 3.58, 6.00], A.ceilingWhite, { castShadow: false });
  box(exteriorShellG, [4.65, 0.05, 0.08], [-4.72, 3.66, 7.26], A.warmCove, { castShadow: false });
  box(exteriorShellG, [4.65, 0.05, 0.08], [-4.72, 3.66, 4.74], A.warmCove, { castShadow: false });
  box(exteriorShellG, [0.08, 0.05, 2.55], [-6.98, 3.66, 6.00], A.warmCove, { castShadow: false });
  box(exteriorShellG, [0.08, 0.05, 2.55], [-2.46, 3.66, 6.00], A.warmCove, { castShadow: false });
  for (const px of [-6.0, -4.72, -3.45]) {
    for (const pz of [5.35, 6.65]) {
      cylinder(exteriorShellG, 0.045, 0.045, 0.02, [px, 3.65, pz], A.edisonBulb, 8);
    }
  }
  // Portico CCTV dome & PA speaker
  cylinder(exteriorShellG, 0.09, 0.09, 0.06, [-7.05, 3.48, 6.95], curbWhiteMat, 12);
  const cctvDome = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), A.blackMetal);
  cctvDome.position.set(-7.05, 3.45, 6.95);
  exteriorShellG.add(cctvDome);
  box(exteriorShellG, [0.18, 0.24, 0.14], [-2.55, 3.36, 6.95], A.blackMetal);
  // 3 Wide Light-Gray Polished Granite Entry Steps (0.16m -> 0.50m)
  box(exteriorShellG, [5.1, 0.12, 1.95], [-4.72, 0.22, 6.08], lightGraniteStepMat, { castShadow: false });
  box(exteriorShellG, [5.1, 0.12, 1.50], [-4.72, 0.34, 5.65], lightGraniteStepMat, { castShadow: false });
  box(exteriorShellG, [5.1, 0.12, 1.20], [-4.72, 0.44, 5.15], lightGraniteStepMat, { castShadow: false });
  box(exteriorShellG, [5.1, 0.015, 0.06], [-4.72, 0.285, 7.02], A.blackGranite, { castShadow: false });
  box(exteriorShellG, [5.1, 0.015, 0.06], [-4.72, 0.405, 6.37], A.blackGranite, { castShadow: false });
  box(exteriorShellG, [5.1, 0.015, 0.06], [-4.72, 0.505, 5.72], A.blackGranite, { castShadow: false });
  // Subtle warm architectural LED under-step riser glow strips on all 3 grand entrance steps!
  box(exteriorShellG, [4.85, 0.014, 0.016], [-4.72, 0.255, 7.06], facadeGoldLedMat, { castShadow: false });
  box(exteriorShellG, [4.85, 0.014, 0.016], [-4.72, 0.375, 6.41], facadeGoldLedMat, { castShadow: false });
  box(exteriorShellG, [4.85, 0.014, 0.016], [-4.72, 0.475, 5.76], facadeGoldLedMat, { castShadow: false });
  box(exteriorShellG, [0.22, 0.62, 2.15], [-7.20, 0.47, 5.98], darkGreenMarbleMat);
  box(exteriorShellG, [0.26, 0.05, 2.20], [-7.20, 0.80, 5.98], lightGraniteStepMat);
  rodBetween(exteriorShellG, [-7.20, 1.02, 6.95], [-7.20, 1.32, 4.95], 0.026, vm.antiqueGold, 10);
  rodBetween(exteriorShellG, [-2.35, 0.96, 6.95], [-2.35, 1.32, 4.95], 0.026, vm.antiqueGold, 10);
  cylinder(exteriorShellG, 0.020, 0.020, 0.26, [-7.20, 0.92, 6.95], vm.darkBronzeFrame, 8);
  cylinder(exteriorShellG, 0.020, 0.020, 0.52, [-7.20, 1.06, 4.95], vm.darkBronzeFrame, 8);
  cylinder(exteriorShellG, 0.022, 0.022, 0.80, [-2.35, 0.56, 6.95], vm.darkBronzeFrame, 8);
  // Continuous VIP Royal Sapphire-Navy & Antique-Gold Arrival Carpet Runner descending all 3 granite entry steps!
  box(exteriorShellG, [2.46, 0.016, 1.18], [-4.72, 0.508, 5.14], vm.antiqueGold, { castShadow: false });
  box(exteriorShellG, [2.36, 0.022, 1.12], [-4.72, 0.512, 5.14], vm.carpetRunner, { castShadow: false });
  // Step 2 & Step 1 descending runner treads + brass stair rods
  box(exteriorShellG, [2.36, 0.018, 0.64], [-4.72, 0.409, 6.06], vm.carpetRunner, { castShadow: false });
  box(exteriorShellG, [2.36, 0.018, 0.64], [-4.72, 0.289, 6.72], vm.carpetRunner, { castShadow: false });
  for (const [ry, rz] of [[0.422, 5.75], [0.302, 6.40]]) {
    rodBetween(exteriorShellG, [-5.94, ry, rz], [-3.50, ry, rz], 0.014, vm.antiqueGold, 8);
  }
  // Twin outdoor architectural antique-gold portico lanterns flanking entrance doors
  for (const lx of [-6.95, -2.48]) {
    box(exteriorShellG, [0.18, 0.42, 0.18], [lx, 2.38, 4.68], vm.darkBronzeFrame);
    box(exteriorShellG, [0.13, 0.28, 0.13], [lx, 2.38, 4.68], facadeGoldLedMat, { castShadow: false });
    box(exteriorShellG, [0.22, 0.04, 0.22], [lx, 2.60, 4.68], vm.antiqueGold);
    box(exteriorShellG, [0.22, 0.04, 0.22], [lx, 2.16, 4.68], vm.antiqueGold);
  }
  // Right recessed portico architectural wing wall (exterior taupe + interior Dark Emperador & Wainscot lobby cladding!)
  box(exteriorShellG, [0.24, 3.85, 3.35], [-2.05, 2.08, 5.98], mats.taupe);
  box(exteriorShellG, [0.04, 1.15, 2.95], [-1.91, 1.07, 5.82], vm.emperadorMarble, { castShadow: false, uvScale: 1.4 });
  box(exteriorShellG, [0.04, 2.65, 2.95], [-1.91, 2.95, 5.82], A.wainscotWall, { castShadow: false });
  box(exteriorShellG, [0.05, 0.045, 2.98], [-1.90, 1.65, 5.82], vm.antiqueGold, { castShadow: false });
  box(exteriorShellG, [0.05, 3.65, 0.05], [-1.90, 2.32, 4.35], vm.antiqueGold, { castShadow: false });
  // 4-panel bronze-framed glass entrance wall at lz = +4.45 (OPEN walk-in center lx ∈ [-6.15, -3.30]!)
  box(exteriorShellG, [1.15, 3.02, 0.10], [-6.78, 2.02, 4.45], A.clearGlass, { castShadow: false });
  box(exteriorShellG, [1.15, 3.02, 0.10], [-2.68, 2.02, 4.45], A.clearGlass, { castShadow: false });
  box(exteriorShellG, [2.95, 0.56, 0.10], [-4.72, 3.28, 4.45], A.clearGlass, { castShadow: false });
  box(exteriorShellG, [5.32, 0.09, 0.14], [-4.72, 3.56, 4.45], A.brassGold);
  box(exteriorShellG, [5.32, 0.09, 0.14], [-4.72, 2.98, 4.45], A.brassGold);
  box(exteriorShellG, [0.09, 3.08, 0.14], [-7.35, 2.04, 4.45], A.brassGold);
  box(exteriorShellG, [0.09, 3.08, 0.14], [-2.12, 2.04, 4.45], A.brassGold);
  box(exteriorShellG, [0.09, 3.08, 0.14], [-6.18, 2.04, 4.45], A.brassGold);
  box(exteriorShellG, [0.09, 3.08, 0.14], [-3.28, 2.04, 4.45], A.brassGold);
  box(exteriorShellG, [2.35, 0.22, 0.24], [-4.72, 3.06, 4.24], A.acUnitWhite);
  box(exteriorShellG, [2.20, 0.04, 0.08], [-4.72, 2.94, 4.24], A.blackMetal);
  // 5-Star Automatic Sliding Bronze-Framed Glass Sensor Entrance Doors (`lx ∈ [-6.15, -3.30], lz = 4.45`)!
  doorSystem.addSlidingGlassDoor({
    parent: liftAnimG,
    x: -4.73,
    y: LOBBY_Y,
    z: 4.45,
    width: 2.86,
    height: 2.46,
    axis: 'x',
    label: 'Hotel Castle Salam Entrance',
    autoOpen: true,
    triggerDist: 3.15,
    frameMat: vm.darkBronzeFrame,
    glassMat: A.clearGlass,
    trimMat: vm.antiqueGold,
  });

  // Iconic B08 Projecting Dark Mahogany Entrance Canopy w/ Double Brushed Antique-Gold Perimeter Fascia Trim & Downlights!
  const canW = 11.2, canD = 2.45, canZ = Z_FRONT + 1.12;
  box(exteriorShellG, [canW, 0.56, canD], [leftCX, 3.84, canZ], mats.mahoganyCanopy);
  box(exteriorShellG, [canW + 0.08, 0.048, canD + 0.08], [leftCX, 4.13, canZ], vm.antiqueGold);
  box(exteriorShellG, [canW + 0.08, 0.044, canD + 0.08], [leftCX, 3.56, canZ], vm.antiqueGold);
  box(exteriorShellG, [canW - 0.16, 0.022, 0.026], [leftCX, 3.535, canZ + canD * 0.5 + 0.01], facadeGoldLedMat, { castShadow: false });
  const canFront = new THREE.Mesh(new THREE.PlaneGeometry(canW, 0.50), canopyFasciaMat);
  canFront.position.set(leftCX, 3.84, canZ + canD * 0.5 + 0.025);
  exteriorShellG.add(canFront);
  const canSoffit = new THREE.Mesh(new THREE.PlaneGeometry(canW - 0.2, canD - 0.15), soffitMat);
  canSoffit.rotation.x = Math.PI * 0.5;
  canSoffit.position.set(leftCX, 3.545, canZ);
  exteriorShellG.add(canSoffit);
  for (let dlx = -12.0; dlx <= -3.0; dlx += 2.25) {
    cylinder(exteriorShellG, 0.09, 0.10, 0.022, [dlx, 3.535, canZ + 0.45], vm.antiqueGold, 10);
    cylinder(exteriorShellG, 0.065, 0.065, 0.028, [dlx, 3.528, canZ + 0.45], facadeGoldLedMat, 10);
  }

  // 2F Double-Height Bright Emerald-Green Curtain Glass Bay + REAL 3D ANODIZED-BRONZE MULLION GRID!
  box(exteriorShellG, [leftW, 0.42, 0.85], [leftCX, 4.25, Z_FRONT - 0.18], mats.taupe);
  box(exteriorShellG, [0.68, 4.75, 0.85], [-12.86, 6.80, Z_FRONT - 0.18], mats.taupe);
  box(exteriorShellG, [0.68, 4.75, 0.85], [-2.14, 6.80, Z_FRONT - 0.18], mats.taupe);
  box(exteriorShellG, [leftW - 1.2, 4.65, 0.16], [leftCX, 6.82, Z_FRONT - 0.42], greenCurtainMat, { uvScale: 5.4 });
  for (let mx = -11.4; mx <= -3.6; mx += 1.56) {
    box(exteriorShellG, [0.065, 4.66, 0.12], [mx, 6.82, Z_FRONT - 0.34], anodizedMullionMat, { castShadow: false });
  }
  for (const my of [5.55, 6.82, 8.10]) {
    box(exteriorShellG, [leftW - 1.16, 0.075, 0.12], [leftCX, my, Z_FRONT - 0.34], anodizedMullionMat, { castShadow: false });
  }
  box(exteriorShellG, [leftW - 0.8, 0.04, 0.06], [leftCX, 9.02, Z_FRONT + 0.24], facadeGoldLedMat, { castShadow: false });

  // 3F–6F: 4×4 Deeply Recessed Square Concrete Box-Grid Windows + Bronze Frames + Architectural Louvered AC Shrouds!
  const gridStartY = 9.15;
  const gridFlH = 3.12;
  for (const px of [-12.90, -10.20, -7.50, -4.80, -2.10]) {
    box(exteriorShellG, [0.60, LEFT_ROOF_Y - gridStartY, 0.86], [px, (LEFT_ROOF_Y + gridStartY) * 0.5, Z_FRONT - 0.16], mats.taupe);
  }
  for (let r = 0; r <= 4; r++) {
    box(exteriorShellG, [leftW, 0.46, 0.88], [leftCX, gridStartY + r * gridFlH, Z_FRONT - 0.16], mats.taupe);
  }
  for (let r = 0; r < 4; r++) {
    const wy = gridStartY + r * gridFlH + 0.23;
    for (let cIdx = 0; cIdx < 4; cIdx++) {
      const wx = -11.55 + cIdx * 2.70;
      box(exteriorShellG, [2.16, 0.56, 0.22], [wx, wy + 0.28, Z_FRONT - 0.58], mats.taupeShade);
      box(exteriorShellG, [2.10, 2.08, 0.12], [wx, wy + 1.56, Z_FRONT - 0.62], recessedGreenWinMat, { uvScale: 2.12 });
      // Crisp 3D bronze window frame & vertical center transom mullion inside every concrete box!
      box(exteriorShellG, [2.12, 0.06, 0.10], [wx, wy + 0.56, Z_FRONT - 0.56], anodizedMullionMat, { castShadow: false });
      box(exteriorShellG, [2.12, 0.06, 0.10], [wx, wy + 2.58, Z_FRONT - 0.56], anodizedMullionMat, { castShadow: false });
      box(exteriorShellG, [0.055, 2.08, 0.10], [wx, wy + 1.56, Z_FRONT - 0.56], anodizedMullionMat, { castShadow: false });
      if (cIdx >= 2 || (cIdx === 0 && r % 2 === 0)) {
        // Sleek louvered architectural AC condenser shroud concealing raw white box!
        box(exteriorShellG, [0.74, 0.50, 0.30], [wx - 0.56, wy + 0.27, Z_FRONT - 0.26], anodizedMullionMat, { castShadow: false });
        for (let lv = 0; lv < 4; lv++) {
          box(exteriorShellG, [0.68, 0.032, 0.04], [wx - 0.56, wy + 0.11 + lv * 0.105, Z_FRONT - 0.10], mats.taupeTrim, { castShadow: false });
        }
      }
    }
  }
  // Regal Royal Sapphire-Navy & Antique-Gold Vertical Hotel Banner mounted on brushed-gold brackets!
  const vBanner = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 7.6), vBannerMat);
  vBanner.position.set(-10.20, 14.2, Z_FRONT + 0.34);
  exteriorShellG.add(vBanner);
  for (const by of [10.36, 18.04]) {
    rodBetween(exteriorShellG, [-10.98, by, Z_FRONT + 0.34], [-9.42, by, Z_FRONT + 0.34], 0.036, vm.antiqueGold, 8);
    rodBetween(exteriorShellG, [-10.20, by, Z_FRONT + 0.05], [-10.20, by, Z_FRONT + 0.34], 0.026, anodizedMullionMat, 6);
  }
  // Night-only architectural warm 2600K grazing wall-washer uplight cones on all 5 left concrete pilasters (hidden during daylight!)
  const facadeWashG = new THREE.Group();
  facadeWashG.visible = false;
  root.add(facadeWashG);
  for (const px of [-12.90, -10.20, -7.50, -4.80, -2.10]) {
    for (const wy of [11.6, 17.8]) {
      const wash = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 4.6), facadeWashMat);
      wash.position.set(px, wy, Z_FRONT + 0.30);
      wash.castShadow = false;
      wash.receiveShadow = false;
      facadeWashG.add(wash);
    }
  }

  // Left Wing Stepped Crown Cornice + Glowing Night Parapet LED + Tempered Glass Infinity Railing (21.80m)!
  box(exteriorShellG, [leftW + 0.28, 0.20, 1.05], [leftCX, LEFT_ROOF_Y - 0.04, Z_FRONT - 0.05], mats.taupeTrim);
  box(exteriorShellG, [leftW + 0.16, 0.055, 0.07], [leftCX, LEFT_ROOF_Y - 0.16, Z_FRONT + 0.34], facadeGoldLedMat, { castShadow: false });
  box(exteriorShellG, [11.1, 0.94, 0.06], [-7.45, LEFT_ROOF_Y + 0.47, Z_FRONT + 0.08], A.clearGlass, { castShadow: false });
  rodBetween(exteriorShellG, [-13.0, LEFT_ROOF_Y + 0.96, Z_FRONT + 0.08], [-1.9, LEFT_ROOF_Y + 0.96, Z_FRONT + 0.08], 0.028, vm.antiqueGold, 8);
  rodBetween(exteriorShellG, [-13.0, LEFT_ROOF_Y + 0.92, Z_BACK + 0.12], [-13.0, LEFT_ROOF_Y + 0.92, Z_FRONT + 0.08], 0.026, vm.antiqueGold, 6);
  rodBetween(exteriorShellG, [-13.0, LEFT_ROOF_Y + 0.92, Z_BACK + 0.12], [-1.9, LEFT_ROOF_Y + 0.92, Z_BACK + 0.12], 0.026, vm.antiqueGold, 6);
  for (let rx = -12.8; rx <= -2.0; rx += 2.16) {
    cylinder(exteriorShellG, 0.024, 0.024, 0.96, [rx, LEFT_ROOF_Y + 0.48, Z_FRONT + 0.08], anodizedMullionMat, 8);
  }

  // CENTER ROUNDED FRONT FACADE CORE + RIGHT WING OUTER SHELL (30.0m DEEP, H = 24.40m)
  const rightW = 11.4;
  const rightCX = 7.5;
  // Rear full center+right outer wall
  box(exteriorShellG, [15.0, RIGHT_ROOF_Y, 0.36], [5.7, RIGHT_ROOF_Y * 0.5, Z_BACK + 0.18], mats.taupe, { uvScale: 3.0 });
  // West side outer wall (full 30.0m depth!)
  box(exteriorShellG, [0.36, RIGHT_ROOF_Y, D - 2.6], [13.02, RIGHT_ROOF_Y * 0.5, Z_MID - 1.3], mats.taupe, { uvScale: 3.0 });
  // Right + Center Roof Slab (24.40m) WITH EXACT CUTOUTS FOR ELEVATOR & STAIRWELL SHAFTS!
  addSlabWithCutouts(exteriorShellG, RIGHT_ROOF_Y - 0.17, 0.34, mats.taupeTrim, -1.80, 13.40, Z_BACK - 0.10, Z_FRONT + 0.25, CORE_HOLES);

  // Step wall between Left Roof (21.80m) & Right Roof (24.40m) along lx = -1.80 (leaving connecting stair lz ∈ [-2.6, +2.0] open!)
  box(exteriorShellG, [0.28, RIGHT_ROOF_Y - LEFT_ROOF_Y, 5.6], [-1.80, (LEFT_ROOF_Y + RIGHT_ROOF_Y) * 0.5, 4.8], mats.taupe);
  box(exteriorShellG, [0.28, RIGHT_ROOF_Y - LEFT_ROOF_Y, 19.8], [-1.80, (LEFT_ROOF_Y + RIGHT_ROOF_Y) * 0.5, -12.5], mats.taupe);

  // Rounded front center nose (inset -0.05m under rooftop slab so top cap NEVER z-fights on Terrace-9!)
  const noseH = RIGHT_ROOF_Y - 0.05;
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(1.82, 1.82, noseH, 28, 1, false, -Math.PI * 0.5, Math.PI), mats.taupe);
  nose.position.set(0, noseH * 0.5, Z_FRONT - 0.95);
  exteriorShellG.add(nose);
  box(exteriorShellG, [3.64, noseH, 0.35], [0, noseH * 0.5, Z_FRONT - 0.95], mats.taupe);
  for (const ry of [4.35, 9.05, 13.25, 17.45, 21.65, RIGHT_ROOF_Y - 0.25]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.89, 1.89, 0.18, 28, 1, false, -Math.PI * 0.5, Math.PI), mats.taupeTrim);
    band.position.set(0, ry, Z_FRONT - 0.95);
    exteriorShellG.add(band);
    const goldFil = new THREE.Mesh(new THREE.CylinderGeometry(1.91, 1.91, 0.055, 28, 1, false, -Math.PI * 0.5, Math.PI), vm.antiqueGold);
    goldFil.position.set(0, ry + 0.09, Z_FRONT - 0.95);
    exteriorShellG.add(goldFil);
  }
  // 3 Vertical Warm-Gold Architectural Night Facade Light Strips curving up the iconic rounded nose!
  for (const ang of [-0.52, 0.0, 0.52]) {
    const nx = Math.sin(ang) * 1.87;
    const nz = (Z_FRONT - 0.95) + Math.cos(ang) * 1.87;
    const fin = box(exteriorShellG, [0.06, 17.8, 0.07], [nx, 14.0, nz], anodizedMullionMat, { castShadow: false });
    fin.rotation.y = ang;
    const led = box(exteriorShellG, [0.038, 17.4, 0.03], [Math.sin(ang) * 1.905, 14.0, (Z_FRONT - 0.95) + Math.cos(ang) * 1.905], facadeGoldLedMat, { castShadow: false });
    led.rotation.y = ang;
  }
  // Night-only soft golden architectural uplight cones grazing up the iconic rounded center nose (hidden during daylight!)
  for (const ry of [6.9, 15.6, 21.1]) {
    const noseWash = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 4.8), facadeWashMat);
    noseWash.position.set(0, ry, Z_FRONT + 0.94);
    noseWash.castShadow = false;
    noseWash.receiveShadow = false;
    facadeWashG.add(noseWash);
  }
  // Elevated backlit 4-star heritage crest medallion near top of rounded nose
  box(exteriorShellG, [2.15, 0.58, 0.14], [0, 22.9, Z_FRONT + 0.92], vm.antiqueGold, { castShadow: false });
  const crestFace = new THREE.Mesh(new THREE.PlaneGeometry(2.02, 0.48), crestStarsMat);
  crestFace.position.set(0, 22.9, Z_FRONT + 1.00);
  exteriorShellG.add(crestFace);

  // Exterior Side & Rear Hotel Windows along the newly expanded 30.0m East, West & Rear Facades!
  for (const wy of [6.6, 11.2, 15.4, 19.6]) {
    for (const wz of [-19.4, -15.4, -11.4, -7.4, -3.4, 1.4]) {
      box(exteriorShellG, [0.08, 1.85, 2.35], [-13.20, wy, wz], recessedGreenWinMat, { uvScale: 2.2, castShadow: false });
      box(exteriorShellG, [0.16, 0.14, 2.55], [-13.22, wy - 0.96, wz], mats.taupeShade, { castShadow: false });
      box(exteriorShellG, [0.08, 1.85, 2.35], [13.20, wy, wz], blueCurtainMat, { uvScale: 4.2, castShadow: false });
      box(exteriorShellG, [0.16, 0.14, 2.55], [13.22, wy - 0.96, wz], mats.taupeShade, { castShadow: false });
    }
    for (const wx of [-10.0, -5.8, -1.6, 2.6, 6.8, 10.6]) {
      box(exteriorShellG, [2.35, 1.85, 0.08], [wx, wy, Z_BACK - 0.02], recessedGreenWinMat, { uvScale: 2.2, castShadow: false });
      box(exteriorShellG, [2.55, 0.14, 0.16], [wx, wy - 0.96, Z_BACK - 0.04], mats.taupeShade, { castShadow: false });
    }
  }

  // GROUND-LEVEL MONUMENT SIGN (BRUSHED GOLD FRAME + BOXWOOD HEDGE + UPLIGHTS) + WAVING 3D FLAGS + 4M TRIPO PALMS!
  box(exteriorShellG, [6.2, 1.02, 0.72], [1.0, 0.67, Z_FRONT + 0.92], mats.terraBase);
  box(exteriorShellG, [6.36, 0.07, 0.84], [1.0, 1.19, Z_FRONT + 0.92], A.blackGranite);
  box(exteriorShellG, [6.40, 0.03, 0.88], [1.0, 1.24, Z_FRONT + 0.92], vm.antiqueGold);
  // Trimmed ornamental boxwood border hedge & 3 warm ground uplight fixtures flanking monument base
  box(exteriorShellG, [5.95, 0.30, 0.24], [1.0, 1.38, Z_FRONT + 1.20], hedgeMat, { castShadow: false });
  for (const ux of [-1.2, 1.0, 3.2]) {
    cylinder(exteriorShellG, 0.06, 0.07, 0.10, [ux, 1.28, Z_FRONT + 1.28], anodizedMullionMat, 8);
    cylinder(exteriorShellG, 0.045, 0.045, 0.02, [ux, 1.335, Z_FRONT + 1.28], facadeGoldLedMat, 8);
  }
  box(exteriorShellG, [5.96, 2.22, 0.42], [1.0, 2.26, Z_FRONT + 0.89], vm.antiqueGold);
  box(exteriorShellG, [5.85, 2.12, 0.44], [1.0, 2.26, Z_FRONT + 0.90], A.blackGranite);
  const monFace = new THREE.Mesh(new THREE.PlaneGeometry(5.60, 1.98), monumentMat);
  monFace.position.set(1.0, 2.26, Z_FRONT + 1.14);
  exteriorShellG.add(monFace);

  // 3 Flagpoles w/ Waving 3D Bangladesh National Flag (center tallest) & Twin Hotel Castle Salam Heritage Flags!
  // Positioned cleanly in front of the rounded nose (max z = Z_FRONT + 0.87) rising proudly above the monument plinth!
  for (let fi = 0; fi < 3; fi++) {
    const fx = -0.78 + fi * 0.86;
    const topY = 6.35 + (fi === 1 ? 0.68 : 0);
    const fBase = [fx, 3.32, Z_FRONT + 0.96];
    const fTop = [fx, topY, Z_FRONT + 1.24];
    rodBetween(exteriorShellG, fBase, fTop, 0.032, curbWhiteMat, 10);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), vm.antiqueGold);
    finial.position.set(fTop[0], fTop[1] + 0.055, fTop[2]);
    exteriorShellG.add(finial);
    const flagGeo = new THREE.PlaneGeometry(0.98, 0.60, 10, 4);
    const fPos = flagGeo.attributes.position;
    for (let vi = 0; vi < fPos.count; vi++) {
      const lx = fPos.getX(vi) + 0.49; // 0 at pole .. 0.98 at tail
      const wave = Math.sin(lx * 6.5 + fi * 1.4) * (0.085 * lx);
      fPos.setZ(vi, wave);
      fPos.setY(vi, fPos.getY(vi) - lx * lx * 0.08);
    }
    flagGeo.computeVertexNormals();
    const flagMesh = new THREE.Mesh(flagGeo, fi === 1 ? flagBdMat : flagCsMat);
    flagMesh.position.set(fTop[0] + 0.50, fTop[1] - 0.35, fTop[2] + 0.02);
    flagMesh.rotation.y = 0.24;
    exteriorShellG.add(flagMesh);
  }
  for (const [px, pz, h] of [[-2.05, Z_FRONT + 0.95, 4.15], [4.35, Z_FRONT + 0.95, 3.65]]) {
    const fb = createLushArecaPalm(A, { potHeight: 0.58, scale: 1.45 });
    fb.position.set(px, 0.16, pz);
    exteriorHeroG.add(fb);
    tripoMgr.queuePlacement(exteriorHeroG, 'assets/castle_salam/castle_areca_palm_pot.glb', {
      pos: [px, 0.16, pz], rotY: px < 0 ? 0.3 : -0.8, targetHeight: h, isBotanical: true,
      shadowW: 2.2, shadowD: 2.2, fallbackGroup: fb,
    });
  }

  // Right Wing Front Curtain-Glass Atrium + REAL 3D ANODIZED-BRONZE MULLION GRID + CROWN NIGHT LED!
  box(exteriorShellG, [0.76, RIGHT_ROOF_Y, 1.35], [2.15, RIGHT_ROOF_Y * 0.5, Z_FRONT + 0.12], mats.taupe);
  // Vertical warm architectural graze LED strip along inner edge of the tall atrium pier
  box(exteriorShellG, [0.05, RIGHT_ROOF_Y - 1.6, 0.05], [2.52, (RIGHT_ROOF_Y - 0.8) * 0.5, Z_FRONT + 0.68], facadeGoldLedMat, { castShadow: false });
  box(exteriorShellG, [rightW + 0.35, 1.48, 1.85], [rightCX, RIGHT_ROOF_Y - 0.74, Z_FRONT + 0.35], mats.taupe);
  box(exteriorShellG, [rightW + 0.58, 0.22, 2.02], [rightCX, RIGHT_ROOF_Y - 0.02, Z_FRONT + 0.38], mats.taupeTrim);
  box(exteriorShellG, [rightW + 0.28, 0.075, 0.08], [rightCX, RIGHT_ROOF_Y - 1.42, Z_FRONT + 1.26], facadeGoldLedMat, { castShadow: false });
  box(exteriorShellG, [rightW + 0.36, 0.055, 0.08], [rightCX, RIGHT_ROOF_Y - 0.16, Z_FRONT + 1.32], vm.antiqueGold, { castShadow: false });

  box(exteriorShellG, [7.2, 22.8, 0.20], [6.05, 11.55, Z_FRONT - 0.28], blueCurtainMat, { uvScale: 7.4 });
  // Real 3D projecting vertical & horizontal dark-bronze curtain-wall mullions across the giant 22.8m blue glass atrium!
  for (let amx = 2.65; amx <= 9.55; amx += 1.36) {
    box(exteriorShellG, [0.075, 22.8, 0.16], [amx, 11.55, Z_FRONT - 0.16], anodizedMullionMat, { castShadow: false });
  }
  for (const amy of [4.35, 9.05, 13.25, 17.45, 21.45]) {
    box(exteriorShellG, [7.2, 0.28, 0.20], [6.05, amy, Z_FRONT - 0.15], anodizedMullionMat, { castShadow: false });
    box(exteriorShellG, [7.1, 0.045, 0.22], [6.05, amy + 0.14, Z_FRONT - 0.14], vm.antiqueGold, { castShadow: false });
  }
  for (const amy of [2.2, 6.7, 11.1, 15.3, 19.4]) {
    box(exteriorShellG, [7.2, 0.065, 0.14], [6.05, amy, Z_FRONT - 0.17], anodizedMullionMat, { castShadow: false });
  }

  box(exteriorShellG, [0.20, 12.8, 3.2], [12.88, 16.8, Z_FRONT - 1.4], blueCurtainMat, { uvScale: 6.4 });
  box(exteriorShellG, [3.6, 5.8, 0.20], [11.2, 14.1, Z_FRONT - 0.28], blueCurtainMat, { uvScale: 6.0 });
  box(exteriorShellG, [3.6, 3.6, 0.20], [11.2, 21.8, Z_FRONT - 0.28], blueCurtainMat, { uvScale: 6.0 });
  box(exteriorShellG, [1.5, 2.7, 0.16], [12.2, 18.95, Z_FRONT - 0.28], blueCurtainMat, { uvScale: 4.5 });
  // Sleek dark-bronze sliding glass door jambs + half-open tinted glass leaf for 5F walkable Presidential balcony!
  box(exteriorShellG, [1.96, 0.10, 0.18], [10.48, 20.15, Z_FRONT - 0.26], vm.antiqueGold);
  box(exteriorShellG, [0.09, 2.65, 0.18], [9.52, 18.88, Z_FRONT - 0.26], anodizedMullionMat);
  box(exteriorShellG, [0.09, 2.65, 0.18], [11.44, 18.88, Z_FRONT - 0.26], anodizedMullionMat);
  box(exteriorShellG, [0.96, 2.55, 0.05], [10.94, 18.85, Z_FRONT - 0.28], A.clearGlass, { castShadow: false });
  box(exteriorShellG, [0.04, 2.55, 0.08], [10.48, 18.85, Z_FRONT - 0.26], anodizedMullionMat);

  // Far-Right Corner Lower 3-Story Projecting Concrete Block + Illuminated Crimson Retail Bay!
  box(exteriorShellG, [4.25, 7.65, 2.35], [11.08, 7.38, Z_FRONT + 0.12], mats.taupe);
  box(exteriorShellG, [0.55, 3.60, 2.35], [9.22, 1.80, Z_FRONT + 0.12], mats.taupe);
  box(exteriorShellG, [0.55, 3.60, 2.35], [12.92, 1.80, Z_FRONT + 0.12], mats.taupe);
  box(exteriorShellG, [0.46, 2.60, 0.18], [9.46, 1.46, Z_FRONT + 1.24], crimsonShopMat);
  box(exteriorShellG, [0.46, 2.60, 0.18], [12.70, 1.46, Z_FRONT + 1.24], crimsonShopMat);
  box(exteriorShellG, [3.68, 0.24, 0.22], [11.08, 2.64, Z_FRONT + 1.24], crimsonShopMat);
  // Subtle warm illuminated storefront glass + anodized bronze vertical mullions
  box(exteriorShellG, [3.16, 2.40, 0.08], [11.08, 1.38, Z_FRONT + 0.62], shopDisplayGlowMat, { castShadow: false });
  box(exteriorShellG, [3.20, 2.45, 0.10], [11.08, 1.38, Z_FRONT + 0.80], A.clearGlass, { castShadow: false });
  for (const smx of [9.95, 11.08, 12.20]) {
    box(exteriorShellG, [0.055, 2.46, 0.12], [smx, 1.38, Z_FRONT + 0.82], anodizedMullionMat, { castShadow: false });
  }
  const shopSign = new THREE.Mesh(new THREE.PlaneGeometry(3.75, 0.96), cornerShopMat);
  shopSign.position.set(11.08, 3.16, Z_FRONT + 1.32);
  exteriorShellG.add(shopSign);
  box(exteriorShellG, [4.38, 0.24, 2.48], [11.08, 11.25, Z_FRONT + 0.12], mats.taupeTrim);
  box(exteriorShellG, [4.42, 0.05, 2.52], [11.08, 11.38, Z_FRONT + 0.12], vm.antiqueGold);
  for (const wy of [5.35, 8.75]) {
    box(exteriorShellG, [1.55, 1.55, 0.16], [11.08, wy, Z_FRONT + 1.24], blueCurtainMat, { uvScale: 3.1 });
    box(exteriorShellG, [1.62, 0.06, 0.20], [11.08, wy + 0.78, Z_FRONT + 1.26], anodizedMullionMat, { castShadow: false });
    box(exteriorShellG, [1.75, 0.16, 0.32], [11.08, wy - 0.82, Z_FRONT + 1.28], mats.taupeShade);
  }

  // Upper 3 Cantilevered Corner Balconies: Tinted Glass Balustrades + Brushed Antique-Gold Handrails + Soffit LEDs!
  cylinder(exteriorShellG, 0.19, 0.19, 12.2, [12.75, 17.30, Z_FRONT + 1.02], mats.taupeTrim, 14);
  for (const by of [13.20, 17.38, 21.15]) {
    box(exteriorShellG, [4.35, 0.44, 2.35], [11.05, by, Z_FRONT + 0.15], mats.taupe);
    box(exteriorShellG, [4.40, 0.05, 2.40], [11.05, by + 0.22, Z_FRONT + 0.15], vm.antiqueGold);
    // Warm recessed under-balcony night soffit accent strip
    box(exteriorShellG, [3.85, 0.03, 0.05], [11.05, by - 0.23, Z_FRONT + 1.16], facadeGoldLedMat, { castShadow: false });
    // Tempered architectural glass balustrade panels + brushed gold top rail
    box(exteriorShellG, [4.22, 0.86, 0.05], [11.04, by + 0.65, Z_FRONT + 1.26], A.clearGlass, { castShadow: false });
    box(exteriorShellG, [0.05, 0.86, 2.20], [13.15, by + 0.65, Z_FRONT + 0.16], A.clearGlass, { castShadow: false });
    rodBetween(exteriorShellG, [8.92, by + 1.10, Z_FRONT + 1.26], [13.15, by + 1.10, Z_FRONT + 1.26], 0.028, vm.antiqueGold, 8);
    rodBetween(exteriorShellG, [13.15, by + 1.10, Z_FRONT + 1.26], [13.15, by + 1.10, Z_FRONT - 0.95], 0.028, vm.antiqueGold, 8);
    for (const postX of [9.0, 11.05, 13.12]) {
      cylinder(exteriorShellG, 0.026, 0.026, 0.88, [postX, by + 0.66, Z_FRONT + 1.26], anodizedMullionMat, 8);
    }
    // Warm architectural outdoor balcony lantern & lush ornamental planter on every cantilevered corner balcony!
    box(exteriorShellG, [0.14, 0.30, 0.12], [9.42, by + 1.85, Z_FRONT - 0.12], anodizedMullionMat, { castShadow: false });
    box(exteriorShellG, [0.09, 0.22, 0.08], [9.42, by + 1.85, Z_FRONT - 0.09], facadeGoldLedMat, { castShadow: false });
    box(exteriorShellG, [0.46, 0.44, 0.46], [9.38, by + 0.46, Z_FRONT + 0.82], vm.emperadorMarble);
    box(exteriorShellG, [0.50, 0.04, 0.50], [9.38, by + 0.69, Z_FRONT + 0.82], vm.antiqueGold);
    const shrub = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), hedgeMat);
    shrub.scale.set(1.0, 1.35, 1.0);
    shrub.position.set(9.38, by + 1.06, Z_FRONT + 0.82);
    exteriorShellG.add(shrub);
  }

  // Freestanding Open-Work Cursive Rooftop Skyline Sign w/ Brushed-Gold Base Plinth & Uplight Strip!
  box(exteriorShellG, [8.95, 0.10, 0.22], [8.2, RIGHT_ROOF_Y + 0.05, Z_FRONT + 0.95], vm.antiqueGold);
  box(exteriorShellG, [8.60, 0.04, 0.06], [8.2, RIGHT_ROOF_Y + 0.12, Z_FRONT + 1.04], facadeGoldLedMat, { castShadow: false });
  const roofSignPlane = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 1.95), roofScriptMat);
  roofSignPlane.position.set(8.2, RIGHT_ROOF_Y + 1.04, Z_FRONT + 0.95);
  exteriorShellG.add(roofSignPlane);
  for (const sx of [4.6, 8.2, 11.8]) {
    rodBetween(exteriorShellG, [sx, RIGHT_ROOF_Y + 1.60, Z_FRONT + 0.92], [sx, RIGHT_ROOF_Y + 0.05, Z_FRONT - 0.45], 0.035, anodizedMullionMat, 6);
  }

  // =========================================================================
  // 2. MODERN SMOKED BLACK-TITANIUM ELEVATOR, POCKET DOORS & ROOF PENTHOUSE
  // =========================================================================
  const liftVisuals = buildCastleSalamElevatorSystem({
    exteriorShellG,
    floorGroups,
    liftAnimG,
    mats,
    stops: CASTLE_LIFT_STOPS,
    LIFT_LX,
    LIFT_LZ,
    LIFT_DOOR_Z,
    RIGHT_ROOF_Y,
  });
  const cabinG = liftVisuals.cabinG;
  const elevAudio = createCastleElevatorAudio();

  // =========================================================================
  // 3. ARCHITECTURAL 6-FLIGHT SWITCHBACK CONCRETE & BLACK-GALAXY STAIRWELL
  // =========================================================================
  buildCastleSalamStairwell({
    stairwellG,
    exteriorShellG,
    A,
    mats,
    stops: CASTLE_LIFT_STOPS,
    STAIR_X0,
    STAIR_MID_X,
    STAIR_X1,
    STAIR_REAR_Z,
    STAIR_LAND_Z,
    STAIR_FRONT_RUN_Z,
    STAIR_OPEN_Z,
    STAIR_FLIGHTS,
    LOBBY_Y,
    RIGHT_ROOF_Y,
  });

  // =========================================================================
  // 4. BUILD ALL 6 EXPANSIVE 26.4m × 30.0m INTERIOR FLOORS + ROOFTOP TERRACE-9
  // =========================================================================
  setActiveCastleDoorSystem(doorSystem);
  buildGFInterior(floorGroups[0], floorHeroGroups[0], floorColliders[0], A, tripoMgr, mats, {
    Y: LOBBY_Y, CEIL: 4.30, Z_BACK, Z_FRONT, W, movenpickMat,
  });
  build2FInterior(floorGroups[1], floorColliders[1], A, {
    Y: 4.50, CEIL: 8.95, Z_BACK, Z_FRONT, W,
  });
  build3FInterior(floorGroups[2], floorColliders[2], A, {
    Y: 9.20, CEIL: 13.15, Z_BACK, Z_FRONT, W, confScreenMat,
  });
  build4FInterior(floorGroups[3], floorHeroGroups[3], floorColliders[3], A, tripoMgr, {
    Y: 13.40, CEIL: 17.35, Z_BACK, Z_FRONT, W,
  });
  build5FInterior(floorGroups[4], floorHeroGroups[4], floorColliders[4], A, tripoMgr, {
    Y: 17.60, CEIL: 21.55, Z_BACK, Z_FRONT, W,
  });
  buildRFRooftop(exteriorShellG, roofDetailG, floorGroups[5], floorHeroGroups[5], floorColliders[5], A, tripoMgr, mats, {
    RY: RIGHT_ROOF_Y, LEFT_ROOF_Y, Z_BACK, Z_FRONT, W, poolCX, poolCZ, poolW, poolD,
  });
  setActiveCastleDoorSystem(null);

  // Start async loading of all untouched Tripo 3D hero GLBs (Luxury King Beds, Chesterfield Sofas, Wingbacks & 4m Areca Palms!)
  tripoMgr.startLoading();

  // Animated Shimmering Turquoise Rooftop Pool Water Surface + Submerged Scrolling Light-Caustics Layer!
  const poolRippleNrm = makePoolRippleNormalTex();
  const poolCausticsTex = makePoolCausticsTex();
  const poolCausticsMat = new THREE.MeshBasicMaterial({
    map: poolCausticsTex,
    color: 0x7ef9ff,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const poolCaustics = new THREE.Mesh(new THREE.PlaneGeometry(poolW - 0.12, poolD - 0.12), poolCausticsMat);
  poolCaustics.rotation.x = -Math.PI * 0.5;
  poolCaustics.position.set(poolCX, RIGHT_ROOF_Y + 0.145, poolCZ);
  root.add(poolCaustics);

  const poolWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x10b8d8,
    emissive: 0x0a7f9e,
    emissiveIntensity: 0.30,
    normalMap: poolRippleNrm,
    normalScale: new THREE.Vector2(0.36, 0.36),
    roughness: 0.05,
    metalness: 0.06,
    transparent: true,
    opacity: 0.48,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.15,
  });
  emissiveEntries.push({ mat: poolWaterMat, day: 0.24, night: 0.78 });
  const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(poolW - 0.06, poolD - 0.06), poolWaterMat);
  poolWater.rotation.x = -Math.PI * 0.5;
  poolWater.position.set(poolCX, RIGHT_ROOF_Y + 0.365, poolCZ);
  root.add(poolWater);
  void waterHub;

  // =========================================================================
  // 5. STATIC MESH MERGING, SHADOW TAGGING & MATERIAL REGISTRY
  // =========================================================================
  const allMats = [];
  const outdoorReflectiveMats = [];
  const seenMats = new Set();
  const shellMeshes = [];

  root.updateMatrixWorld(true);
  const tagBucket = (grp, isShell) => {
    grp.traverse((obj) => {
      if (obj.isReflector) return;
      if (!obj.isMesh || !obj.material) return;
      const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of matList) {
        if (!mat || mat.isShaderMaterial || seenMats.has(mat)) continue;
        seenMats.add(mat);
        mat.userData._origNormalMap = mat.normalMap || null;
        mat.userData._origRoughnessMap = mat.roughnessMap || null;
        mat.userData._origClearcoat = mat.isMeshPhysicalMaterial ? (mat.clearcoat || 0) : 0;
        mat.userData._origEnvInt = typeof mat.envMapIntensity === 'number' ? mat.envMapIntensity : 0.65;
        allMats.push(mat);
        if (!mat.userData._lockedWarmEnv && (mat.isMeshPhysicalMaterial || (mat.metalness && mat.metalness > 0.15) || mat.roughness < 0.42)) {
          outdoorReflectiveMats.push(mat);
        }
      }
      // Only exterior structural shell casts outdoor sun shadows (prevents hundreds of thousands of enclosed indoor furniture/stair triangles from bloating the 2048 sun shadow pass at Royal More!)
      obj.castShadow = isShell ? !obj.material?.transparent : false;
      obj.receiveShadow = obj.material !== A.contactShadowMat;
    });
  };
  outdoorReflectiveMats.push(poolWaterMat);

  tagBucket(exteriorShellG, true);
  tagBucket(stairwellG, false);
  tagBucket(roofDetailG, false);
  tagBucket(liftAnimG, false);
  for (const fg of floorGroups) tagBucket(fg, false);

  const csSkipMats = new Set(emissiveEntries.map((e) => e?.mat).filter(Boolean));
  const keepLive = { skipPredicate: (o) => Boolean(o.userData?.noMerge) };
  try { dedupeStaticMaterials(exteriorShellG, csSkipMats); } catch {}
  try { dedupeStaticMaterials(stairwellG, csSkipMats); } catch {}
  try { dedupeStaticMaterials(roofDetailG, csSkipMats); } catch {}
  try { mergeStaticMeshes(exteriorShellG, keepLive); } catch {}
  try { mergeStaticMeshes(facadeWashG, keepLive); } catch {}
  try { mergeStaticMeshes(stairwellG, keepLive); } catch {}
  try { mergeStaticMeshes(roofDetailG, keepLive); } catch {}
  for (const fg of floorGroups) {
    try { dedupeStaticMaterials(fg, csSkipMats); } catch {}
    try { mergeStaticMeshes(fg, keepLive); } catch {}
  }

  for (const grp of [exteriorShellG, stairwellG, roofDetailG, ...floorGroups]) {
    grp.traverse((obj) => {
      if (obj.isMesh) {
        let isDyn = false;
        let cur = obj;
        while (cur && cur !== grp) {
          if (cur.userData?.noMerge) { isDyn = true; break; }
          cur = cur.parent;
        }
        if (!isDyn) {
          obj.matrixAutoUpdate = false;
          obj.updateMatrix();
        }
        if (grp === exteriorShellG) {
          obj.userData._canCastShadow = obj.castShadow;
          obj.userData._canReceiveShadow = obj.receiveShadow;
          shellMeshes.push(obj);
        }
      }
    });
  }

  // Proximity-triggered micro-sliced texture warm-up (avoids startup VRAM spike at Taltola AND avoids single-frame upload freeze when driving into Royal More!)
  let _castleTexWarmStarted = false;
  function warmTextures() {
    if (_castleTexWarmStarted || !renderer || typeof renderer.initTexture !== 'function') return;
    _castleTexWarmStarted = true;
    const texList = [];
    const seenTex = new Set();
    for (let i = 0; i < allMats.length; i++) {
      const mat = allMats[i];
      for (const t of [mat.map, mat.normalMap, mat.roughnessMap, mat.emissiveMap]) {
        if (t && !seenTex.has(t)) { seenTex.add(t); texList.push(t); }
      }
    }
    let idx = 0;
    const warm = () => {
      if (document.hidden || renderer.getContext?.()?.isContextLost?.()) {
        setTimeout(warm, 250);
        return;
      }
      const end = Math.min(idx + 2, texList.length);
      for (; idx < end; idx++) { try { renderer.initTexture(texList[idx]); } catch {} }
      if (idx < texList.length) requestAnimationFrame(warm);
    };
    requestAnimationFrame(warm);
  }

  // =========================================================================
  // 6. ELEVATOR CONTROLLER, GROUND HEIGHT, CEILING & 2-PASS AIRTIGHT PHYSICS
  // =========================================================================
  const liftCabinWorld = castleSalamLocalToWorld(LIFT_LX, 0, LIFT_LZ);
  const liftExitWorld = castleSalamLocalToWorld(LIFT_LX, 0, LIFT_DOOR_Z + 1.45);

  const state = {
    qualityMode: 'high',
    softwareFast: false,
    intDistSq: 78 * 78,
    liftFloorIndex: 0,
    liftTargetIndex: 0,
    liftY: CASTLE_LIFT_STOPS[0].y,
    liftPhase: 'idle',
    liftDirection: 0,
    liftDoorOpen: 1,
    activeLightFloor: -1,
    lastTime: 0,
  };

  function nearestFloorIndex(y = 0) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < CASTLE_LIFT_STOPS.length; i++) {
      const d = Math.abs(y - CASTLE_LIFT_STOPS[i].y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function isInTowerFootprint(pos, pad = 2.5) {
    if (!pos) return false;
    const { lx, lz } = castleSalamWorldToLocalXZ(pos.x, pos.z);
    return Math.abs(lx) <= W * 0.5 + pad && lz >= Z_BACK - pad && lz <= Z_FRONT + pad;
  }

  function isInsideBuilding(pos) {
    if (!pos) return false;
    const { lx, lz } = castleSalamWorldToLocalXZ(pos.x, pos.z);
    const footY = pos.y - 1.68;
    // Rooftop Fitness Centre & Changing Cabanas
    if (footY >= RIGHT_ROOF_Y - 0.8) {
      if (lx >= 3.8 && lx <= 12.8 && lz >= -21.8 && lz <= -11.2) return true;
      if (lx >= -1.6 && lx <= 3.4 && lz >= -21.8 && lz <= -14.2) return true;
      return false;
    }
    // Enclosed Stairwell & Elevator Core all the way up
    if (lx >= 1.72 && lx <= 5.48 && lz >= -9.68 && lz <= -4.55 && footY >= 0.2) return true;
    if (Math.abs(lx - LIFT_LX) <= 1.25 && lz >= -7.38 && lz <= -4.75 && footY >= 0.2) return true;
    return footY < LEFT_ROOF_Y - 0.15 && Math.abs(lx) <= W * 0.5 - 0.15 && lz >= Z_BACK + 0.12 && lz <= Z_FRONT - 0.10;
  }

  function isInsideLift(pos) {
    if (!pos) return false;
    const footY = pos.y - 1.68;
    if (Math.abs(footY - state.liftY) > 2.35) return false;
    const { lx, lz } = castleSalamWorldToLocalXZ(pos.x, pos.z);
    return Math.abs(lx - LIFT_LX) <= 1.18 && lz >= LIFT_LZ - 1.18 && lz <= LIFT_DOOR_Z + 0.04;
  }

  function isNearLiftLobby(pos) {
    if (!pos) return false;
    const { lx, lz } = castleSalamWorldToLocalXZ(pos.x, pos.z);
    return Math.abs(lx - LIFT_LX) <= 2.35 && lz >= LIFT_LZ - 1.25 && lz <= LIFT_DOOR_Z + 2.45;
  }

  function isLiftOpenAtY(y = 0) {
    return state.liftDoorOpen >= 0.58 && Math.abs(state.liftY - y) <= 0.78 && state.liftPhase !== 'moving';
  }

  function syncElevatorDoors() {
    liftVisuals.syncVisuals(state.liftY, state.liftDoorOpen, state.liftFloorIndex, state.liftDirection);
  }
  syncElevatorDoors();

  function goToFloor(targetIdx) {
    const idx = THREE.MathUtils.clamp(targetIdx | 0, 0, CASTLE_LIFT_STOPS.length - 1);
    state.liftTargetIndex = idx;
    elevAudio.playButtonBeep();
    const targetY = CASTLE_LIFT_STOPS[idx].y;
    if (Math.abs(targetY - state.liftY) < 0.05) {
      state.liftFloorIndex = idx;
      state.liftPhase = 'opening';
      state.liftDirection = 0;
      elevAudio.playDoorGlide(true);
      syncElevatorDoors();
      return;
    }
    state.liftDirection = targetY > state.liftY ? 1 : -1;
    if (state.liftDoorOpen > 0.08) {
      state.liftPhase = 'closing';
      elevAudio.playDoorGlide(false);
    } else {
      state.liftPhase = 'moving';
      elevAudio.setMotorMoving(true);
    }
    syncElevatorDoors();
  }

  function openDoors() {
    if (state.liftPhase === 'idle' || state.liftPhase === 'closing') {
      state.liftPhase = 'opening';
      elevAudio.playDoorGlide(true);
    }
  }

  function closeDoors() {
    if (state.liftPhase === 'idle' || state.liftPhase === 'opening') {
      state.liftPhase = 'closing';
      elevAudio.playDoorGlide(false);
    }
  }

  function activeFloorIndexForFootY(footY = 0) {
    if (footY < 4.30) return 0;   // GF (0.50 .. ceiling 4.30)
    if (footY < 9.00) return 1;   // 2F (4.50 .. ceiling 8.95)
    if (footY < 13.20) return 2;  // 3F (9.20 .. ceiling 13.15)
    if (footY < 17.40) return 3;  // 4F (13.40 .. ceiling 17.35)
    if (footY < 21.60) return 4;  // 5F (17.60 .. ceiling 21.55)
    return 5;                     // RF Terrace-9 & Lower BBQ Deck
  }

  function getPrompt(playerPos) {
    if (!playerPos) return null;
    if (isInsideLift(playerPos)) {
      const cur = CASTLE_LIFT_STOPS[state.liftFloorIndex] || CASTLE_LIFT_STOPS[0];
      return `[E] Hotel Castle Salam Lift (${cur.code}) · ফ্লোর সিলেক্ট করুন (GF – RF Terrace-9)`;
    }
    const doorPrompt = doorSystem.getPrompt(playerPos);
    if (doorPrompt) return doorPrompt;
    if (isNearLiftLobby(playerPos)) {
      const cur = CASTLE_LIFT_STOPS[state.liftFloorIndex] || CASTLE_LIFT_STOPS[0];
      return `[E] Hotel Castle Salam Lift (${cur.code}) · কল / ফ্লোর সিলেক্ট করুন`;
    }
    return null;
  }

  function interact(playerPos) {
    if (!playerPos) return null;
    if (isInsideLift(playerPos)) {
      openDoors();
      return 'open_lift_keypad';
    }
    const doorRes = doorSystem.interact(playerPos);
    if (doorRes) return doorRes;
    if (!isNearLiftLobby(playerPos)) return null;
    const footY = playerPos.y - 1.68;
    const nearIdx = nearestFloorIndex(footY);
    if (Math.abs(state.liftY - CASTLE_LIFT_STOPS[nearIdx].y) > 0.45) {
      goToFloor(nearIdx);
    } else {
      openDoors();
    }
    return 'open_lift_keypad';
  }

  function getGroundHeight(pos, isGrounded = true, velY = 0) {
    if (!pos) return 0;
    const { lx, lz } = castleSalamWorldToLocalXZ(pos.x, pos.z);
    if (Math.abs(lx) > W * 0.5 + 2.5 || lz < Z_BACK - 1.6 || lz > Z_FRONT + 4.8) return 0;

    const footY = pos.y - 1.68;
    const maxStepUp = isGrounded ? 0.68 : (velY > 0.1 ? 0.15 : 0.48);

    // 1. Inside Animated Elevator Cabin (including brushed-brass doorway sill!)
    if (Math.abs(lx - LIFT_LX) <= 1.22 && lz >= LIFT_LZ - 1.25 && lz <= LIFT_DOOR_Z + 0.16 && Math.abs(footY - state.liftY) <= 2.35) {
      return state.liftY;
    }

    // 2. Enclosed U-Shaped Switchback Stairwell (GF -> 2F -> 3F -> 4F -> 5F -> 21.00m Mezzanine -> 24.40m RF!)
    const stairFrontLimitZ = (footY >= 20.0 && footY <= 23.6) ? -4.54 : (STAIR_OPEN_Z + 0.14);
    if (lx >= STAIR_X0 - 0.04 && lx <= STAIR_X1 + 0.04 && lz >= STAIR_REAR_Z - 0.05 && lz <= stairFrontLimitZ) {
      let bestStairY = -1;
      const runSpan = STAIR_FRONT_RUN_Z - STAIR_LAND_Z; // 2.90m
      for (let f = 0; f < STAIR_FLIGHTS.length; f++) {
        const [y0, y1] = STAIR_FLIGHTS[f];
        const yMid = (y0 + y1) * 0.5;
        let cand = -1;
        if (lz <= STAIR_LAND_Z) {
          cand = yMid;
        } else if (lx < STAIR_MID_X) {
          if (lz >= STAIR_FRONT_RUN_Z) cand = y0;
          else {
            const t = THREE.MathUtils.clamp((STAIR_FRONT_RUN_Z - lz) / runSpan, 0, 1);
            cand = THREE.MathUtils.lerp(y0, yMid, t);
          }
        } else {
          if (lz >= STAIR_FRONT_RUN_Z) cand = y1;
          else {
            const t = THREE.MathUtils.clamp((lz - STAIR_LAND_Z) / runSpan, 0, 1);
            cand = THREE.MathUtils.lerp(yMid, y1, t);
          }
        }
        if (cand <= footY + maxStepUp && cand >= footY - 1.95) {
          if (cand > bestStairY) bestStairY = cand;
        }
      }
      if (bestStairY >= 0) return bestStairY;
    }

    // 3. Rooftop Connecting Stair between Lower Left BBQ Deck (21.80m) & Terrace-9 Pool Deck (24.40m)
    if (lx >= -3.75 && lx <= -1.75 && lz >= -2.75 && lz <= 2.15 && footY >= 20.6) {
      const t = THREE.MathUtils.clamp((2.0 - lz) / 4.6, 0, 1);
      return THREE.MathUtils.lerp(LEFT_ROOF_Y, RIGHT_ROOF_Y, t);
    }

    // 4. Rooftop Terrace-9 Pool, Changing Cabanas, Fitness Centre & Lower BBQ Deck (skip core holes!)
    if (Math.abs(lx) <= W * 0.5 + 0.3 && lz >= Z_BACK - 0.3 && lz <= Z_FRONT + 0.3 && footY >= 20.6) {
      if (lx >= -1.85) {
        if (!inCoreHole(lx, lz, -0.05)) {
          if (Math.abs(lx - poolCX) <= poolW * 0.5 - 0.22 && Math.abs(lz - poolCZ) <= poolD * 0.5 - 0.22) return RIGHT_ROOF_Y + 0.16;
          if (Math.abs(lx - poolCX) <= poolW * 0.5 + 0.45 && Math.abs(lz - poolCZ) <= poolD * 0.5 + 0.45) return RIGHT_ROOF_Y + 0.44;
          return RIGHT_ROOF_Y;
        }
      } else {
        return LEFT_ROOF_Y;
      }
    }

    // 5. 5F Walkable Corner Balcony (flush with 5F floor at 17.60m!)
    if (lx >= 8.85 && lx <= 13.2 && lz >= Z_FRONT - 0.6 && lz <= Z_FRONT + 1.35 && footY >= 16.4 && footY <= 20.6) {
      return 17.60;
    }

    // 6. Upper Interior Floor Slabs (5F, 4F, 3F, 2F) — NEVER snap across Elevator or Stairwell cutouts!
    if (!inCoreHole(lx, lz, -0.04) && Math.abs(lx) <= W * 0.5 && lz >= Z_BACK - 0.2 && lz <= Z_FRONT + 0.2) {
      let bestY = 0;
      for (const fy of [17.60, 13.40, 9.20, 4.50]) {
        if (fy <= footY + maxStepUp) bestY = Math.max(bestY, fy);
      }
      if (bestY > 0) return bestY;
    }

    // 7. Ground Floor: Valet Garage (0.19m) -> Valet Door Ramp -> 3 Granite Entry Steps -> Grand Lobby (0.50m) -> Forecourt (0.16m)
    if (lx >= -7.98 && lx <= -7.35 && lz >= -5.1 && lz <= -3.3) {
      const t = THREE.MathUtils.clamp((lx - -7.98) / 0.63, 0, 1);
      return THREE.MathUtils.lerp(0.19, LOBBY_Y, t);
    }
    if (lx >= -12.85 && lx <= -7.72 && lz >= -10.4 && lz <= Z_FRONT) return 0.19;
    if (lx >= -7.35 && lx <= -2.05 && lz >= 4.5 && lz <= 7.0) {
      const t = THREE.MathUtils.clamp((7.0 - lz) / 2.2, 0, 1);
      return THREE.MathUtils.lerp(0.16, LOBBY_Y, t);
    }
    if (Math.abs(lx) <= W * 0.5 - 0.1 && lz >= Z_BACK + 0.1 && lz <= 4.55) return LOBBY_Y;
    if (lx >= -2.05 && lx <= W * 0.5 - 0.1 && lz >= 4.5 && lz <= Z_FRONT - 0.25) return LOBBY_Y;
    if (Math.abs(lx) <= W * 0.5 + 1.5 && lz > Z_FRONT + 1.4 && lz <= Z_FRONT + 4.3) {
      const t = THREE.MathUtils.clamp((Z_FRONT + 4.3 - lz) / 2.9, 0, 1);
      return t * 0.16;
    }
    if (Math.abs(lx) <= W * 0.5 + 1.5 && lz >= Z_BACK - 0.6 && lz <= Z_FRONT + 1.4) return 0.16;
    return 0;
  }

  function getCeilingHeight(pos, groundY = 0) {
    if (!pos || isInsideLift(pos)) return null;
    const { lx, lz } = castleSalamWorldToLocalXZ(pos.x, pos.z);
    if (groundY >= 23.6) {
      if (lx >= 3.8 && lx <= 12.8 && lz >= -21.8 && lz <= -11.2) return RIGHT_ROOF_Y + 2.90;
      if (lx >= -1.6 && lx <= 3.4 && lz >= -21.8 && lz <= -14.2) return RIGHT_ROOF_Y + 2.72;
      return null;
    }
    if (Math.abs(lx) > W * 0.5 || lz < Z_BACK || lz > Z_FRONT) return null;
    if (inCoreHole(lx, lz, 0.08)) return null;
    if (groundY >= 0.16 && groundY < 4.30) return 3.92;
    if (groundY >= 4.30 && groundY < 9.00) return 8.57;
    if (groundY >= 9.00 && groundY < 13.20) return 12.77;
    if (groundY >= 13.20 && groundY < 17.40) return 16.97;
    if (groundY >= 17.40 && groundY < 21.60) return 21.17;
    return null;
  }

  function applyCollisions(pos, radius = 0.34, footY = 0, isVehicle = false) {
    const pt = castleSalamWorldToLocalXZ(pos.x, pos.z);
    if (Math.abs(pt.lx) > W * 0.5 + 3.8 || pt.lz < Z_BACK - 3.8 || pt.lz > Z_FRONT + 4.8) return;

    let hit = false;
    const block = (x0, x1, z0, z1) => {
      if (resolveCircleAABB(pt, radius, x0, x1, z0, z1)) hit = true;
    };

    // 2-Pass Solid Resolution eliminates ALL corner tunneling & seam leaks!
    const passes = isVehicle ? 1 : 2;
    for (let pass = 0; pass < passes; pass++) {
      if (isVehicle) {
        block(-W * 0.5, W * 0.5, Z_BACK, Z_FRONT + 1.2);
        continue;
      }

      if (footY < 4.30) {
        // GF Exterior Perimeter Shell
        block(-W * 0.5 - 0.25, W * 0.5 + 0.25, Z_BACK - 0.25, Z_BACK + 0.42);
        block(-W * 0.5 - 0.25, -W * 0.5 + 0.42, Z_BACK, Z_FRONT + 0.2);
        block(W * 0.5 - 0.42, W * 0.5 + 0.25, Z_BACK, Z_FRONT + 1.25);
        // Canopy Piers, Right Portico Wing Wall & Recessed Glass Entrance Wall (wide open door lx ∈ [-6.16, -3.30]!)
        block(-8.00, -7.30, Z_FRONT - 0.44, Z_FRONT + 0.38);
        block(-2.22, -1.90, 4.40, Z_FRONT + 0.12);
        block(-7.40, -6.16, 4.32, 4.60);
        block(-3.30, -1.92, 4.32, 4.60);
        block(-2.10, W * 0.5, Z_FRONT - 0.42, Z_FRONT + 0.20);
        // Exterior Granite Monument Sign & Far-Right Corner Shop Bay
        block(-2.15, 4.15, Z_FRONT + 0.52, Z_FRONT + 1.32);
        block(8.98, W * 0.5 + 0.1, Z_FRONT - 0.10, Z_FRONT + 1.34);
        // GF Stairwell Right-Lane Underside Wall (prevents ducking beneath ascending flight while standing on GF, never blocks climbing off 2F!)
        if (footY < 1.85) {
          block(STAIR_MID_X, STAIR_X1 + 0.08, -5.65, STAIR_OPEN_Z + 0.08);
        }
      } else if (footY < 28.5) {
        // Upper Floors & Rooftop Perimeter Shell
        block(-W * 0.5 - 0.30, W * 0.5 + 0.30, Z_BACK - 0.30, Z_BACK + 0.38);
        block(-W * 0.5 - 0.30, -W * 0.5 + 0.38, Z_BACK, Z_FRONT + 0.25);
        block(W * 0.5 - 0.38, W * 0.5 + 0.30, Z_BACK, Z_FRONT + 1.35);

        const on5F = footY >= 17.2 && footY < 21.6;
        if (on5F) {
          block(-W * 0.5, 9.60, Z_FRONT - 0.30, Z_FRONT + 0.18);
          block(11.40, W * 0.5, Z_FRONT - 0.30, Z_FRONT + 0.18);
          block(8.80, 13.25, Z_FRONT + 1.15, Z_FRONT + 1.48);
          block(8.72, 9.04, Z_FRONT, Z_FRONT + 1.45);
        } else {
          block(-W * 0.5, W * 0.5, Z_FRONT - 0.30, Z_FRONT + 0.20);
        }

        // Enclosed Stairwell Mezzanine Front Guard Wall (y ∈ [20.4, 23.6])
        if (footY >= 20.4 && footY < 23.7) {
          block(STAIR_X0 - 0.12, STAIR_X1 + 0.12, -4.68, -4.44);
        }
        // Rooftop Safety Guardrails (Left-Lane Stairwell Drop-Off + Lower/Upper Roof Step Edge)
        if (footY >= 23.4) {
          block(STAIR_X0, STAIR_MID_X, STAIR_FRONT_RUN_Z - 0.10, STAIR_FRONT_RUN_Z + 0.12);
          block(-1.95, -1.65, 2.05, Z_FRONT);
          block(-1.95, -1.65, Z_BACK, -2.65);
        }
      }

      if (footY < 28.5) {
        // Elevator Shaft Enclosure & Safety Door Blocker
        block(-1.36, -1.08, -7.46, LIFT_DOOR_Z + 0.10);
        block(1.08, 1.36, -7.46, LIFT_DOOR_Z + 0.10);
        block(-1.36, 1.36, -7.46, -7.12);
        block(-1.28, -0.76, LIFT_DOOR_Z - 0.14, LIFT_DOOR_Z + 0.14);
        block(0.76, 1.28, LIFT_DOOR_Z - 0.14, LIFT_DOOR_Z + 0.14);
        if (!isLiftOpenAtY(footY)) {
          block(-0.82, 0.82, LIFT_DOOR_Z - 0.14, LIFT_DOOR_Z + 0.14);
        }

        // Enclosed Switchback Stairwell Core Walls & Central Spine Divider
        block(STAIR_X0 - 0.12, STAIR_X0 + 0.12, STAIR_REAR_Z - 0.12, STAIR_OPEN_Z + 0.04);
        block(STAIR_X1 - 0.12, STAIR_X1 + 0.12, STAIR_REAR_Z - 0.12, STAIR_OPEN_Z + 0.04);
        block(STAIR_X0 - 0.12, STAIR_X1 + 0.12, STAIR_REAR_Z - 0.12, STAIR_REAR_Z + 0.12);
        block(STAIR_MID_X - 0.09, STAIR_MID_X + 0.09, STAIR_LAND_Z + 0.02, STAIR_FRONT_RUN_Z - 0.02);

        // Active Floor Interior Walls & Furniture (uses TRUE floor slab bands so jumping NEVER drops wall colliders!)
        const insideStairCore = pt.lx >= STAIR_X0 + 0.08 && pt.lx <= STAIR_X1 - 0.08 && pt.lz >= STAIR_REAR_Z + 0.08 && pt.lz <= STAIR_OPEN_Z - 0.05;
        if (!insideStairCore) {
          const fIdx = activeFloorIndexForFootY(footY);
          const list = floorColliders[fIdx];
          if (list) {
            for (let i = 0; i < list.length; i++) block(list[i][0], list[i][1], list[i][2], list[i][3]);
          }
        }
        // Dynamic Interactive & Automatic Door Colliders (SOLID when closed, smoothly passable when opened!)
        doorSystem.applyDoorCollisions(pt, radius, footY, block);
      }
    }

    if (hit) {
      pos.x = CX + pt.lx * COS_R + pt.lz * SIN_R;
      pos.z = CZ - pt.lx * SIN_R + pt.lz * COS_R;
    }
  }

  function setQualityMode(q = 'high', softwareFast = false) {
    state.qualityMode = q;
    state.softwareFast = Boolean(softwareFast);
    const isLow = q === 'low';
    const isMed = q === 'medium';
    const isUltra = q === 'ultra' || q === 'extreme';
    state.intDistSq = isLow ? (56 * 56) : (isMed ? (86 * 86) : (isUltra ? (165 * 165) : (120 * 120)));

    const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() || 16;
    const targetAniso = softwareFast
      ? 1
      : (isLow ? Math.min(2, maxAniso) : (isMed ? Math.min(4, maxAniso) : (isUltra ? maxAniso : Math.min(8, maxAniso))));

    for (let i = 0; i < allMats.length; i++) {
      const mat = allMats[i];
      const wantNorm = (isLow || softwareFast) ? null : (mat.userData._origNormalMap || null);
      const wantRough = (isLow || isMed || softwareFast) ? null : (mat.userData._origRoughnessMap || null);
      let dirty = false;
      if (mat.normalMap !== wantNorm) { mat.normalMap = wantNorm; dirty = true; }
      if (mat.roughnessMap !== wantRough) { mat.roughnessMap = wantRough; dirty = true; }
      if (mat.isMeshPhysicalMaterial) {
        const wantCC = (isLow || softwareFast) ? 0 : (mat.userData._origClearcoat || 0);
        if (mat.clearcoat !== wantCC) { mat.clearcoat = wantCC; dirty = true; }
      }
      if (typeof mat.envMapIntensity === 'number') {
        const envMult = (isLow || softwareFast) ? 0.0 : (isUltra ? 1.18 : 1.0);
        mat.envMapIntensity = (mat.userData._origEnvInt ?? 0.65) * envMult;
      }
      for (const t of [mat.map, mat.normalMap, mat.roughnessMap]) {
        if (t && t.anisotropy !== targetAniso) { t.anisotropy = targetAniso; t.needsUpdate = true; }
      }
      if (dirty) mat.needsUpdate = true;
    }

    tripoMgr.setQualityMode(q, softwareFast);
    if (liftVisuals.cabinLight) {
      liftVisuals.cabinLight.intensity = isLow ? 0 : (softwareFast ? 1.8 : 2.4);
    }

    const castShad = !isLow && !softwareFast;
    for (let i = 0; i < shellMeshes.length; i++) {
      const m = shellMeshes[i];
      m.castShadow = castShad && Boolean(m.userData._canCastShadow);
      m.receiveShadow = !softwareFast && Boolean(m.userData._canReceiveShadow);
    }
  }

  function setEnvironmentMap(envTex = null) {
    const nextEnv = state.qualityMode === 'low' ? null : (envTex || null);
    for (let i = 0; i < outdoorReflectiveMats.length; i++) {
      const m = outdoorReflectiveMats[i];
      if (m.envMap !== nextEnv) { m.envMap = nextEnv; m.needsUpdate = true; }
    }
    tripoMgr.setOutdoorEnvMap(nextEnv);
  }

  function setNightFactor(nf = 0) {
    const clamped = THREE.MathUtils.clamp(nf, 0, 1);
    for (let i = 0; i < emissiveEntries.length; i++) {
      const e = emissiveEntries[i];
      e.mat.emissiveIntensity = e.day + (e.night - e.day) * clamped;
    }
    facadeWashMat.opacity = clamped * 0.44;
    facadeWashG.visible = clamped > 0.02;
    poolCausticsMat.opacity = 0.44 + clamped * 0.38;
  }

  function syncInteriorVisibility(playerPos) {
    if (!playerPos || !root.visible) return;
    const dx = playerPos.x - CX;
    const dz = playerPos.z - CZ;
    const distSq = dx * dx + dz * dz;
    const nearBuilding = distSq <= state.intDistSq;
    const footY = (playerPos.y ?? 1.68) - 1.68;
    const inside = isInsideBuilding(playerPos) || isInTowerFootprint(playerPos, 4.0);

    const wantRoof = distSq <= Math.min(state.intDistSq * 1.1, 102 * 102);
    if (roofDetailG.visible !== wantRoof) roofDetailG.visible = wantRoof;
    const wantExtHero = distSq <= ((state.qualityMode === 'ultra' || state.qualityMode === 'extreme') ? (82 * 82) : (66 * 66));
    if (exteriorHeroG.visible !== wantExtHero) exteriorHeroG.visible = wantExtHero;

    if (!nearBuilding) {
      for (let i = 0; i < floorGroups.length; i++) {
        if (floorGroups[i].visible) floorGroups[i].visible = false;
        if (floorHeroGroups[i].visible) floorHeroGroups[i].visible = false;
      }
      if (liftAnimG.visible) liftAnimG.visible = false;
      if (stairwellG.visible) stairwellG.visible = false;
      if (state.activeLightFloor !== -1) {
        state.activeLightFloor = -1;
        archLightPool?.release('castle_salam');
      }
      return;
    }

    // Enclosed interior stairwell & elevator shaft only need to render when inside or approaching the glass entrance (<34m)
    const wantVerticalCore = inside || distSq <= (34 * 34);
    if (liftAnimG.visible !== wantVerticalCore) liftAnimG.visible = wantVerticalCore;
    if (stairwellG.visible !== wantVerticalCore) stairwellG.visible = wantVerticalCore;
    const activeIdx = nearestFloorIndex(footY);

    for (let i = 0; i < floorGroups.length; i++) {
      const show = inside
        ? (Math.abs(i - activeIdx) <= 1 || i === 5)
        : ((i === 0 && distSq <= 58 * 58) || (i === 1 && distSq <= 42 * 42) || (i === 5 && distSq <= 88 * 88));
      // Keep exterior lobby/terrace architecture crisp across Royal Chattar, while culling dense 12k-tri interior furniture beyond 36m outdoors!
      const showHero = inside
        ? show
        : (((i === 0 || i === 1) && distSq <= 36 * 36) || (i === 5 && footY > 10.0));
      if (floorGroups[i].visible !== show) floorGroups[i].visible = show;
      if (floorHeroGroups[i].visible !== showHero) floorHeroGroups[i].visible = showHero;
    }

    const wantLightFloor = (inside && state.qualityMode !== 'low') ? activeIdx : (distSq < 26 * 26 && state.qualityMode !== 'low' ? 0 : -1);
    if (state.activeLightFloor !== wantLightFloor) {
      state.activeLightFloor = wantLightFloor;
      if (wantLightFloor < 0) {
        archLightPool?.release('castle_salam');
      } else {
        const rig = FLOOR_LIGHT_RIGS[wantLightFloor] || FLOOR_LIGHT_RIGS[0];
        const s0 = rig[0];
        const s1 = rig[1] || rig[2];
        const specs = [];
        if (s0) {
          castleSalamLocalToWorld(s0.pos[0], s0.pos[1], s0.pos[2], _tmpLightWorld0);
          specs.push({ x: _tmpLightWorld0.x, y: _tmpLightWorld0.y, z: _tmpLightWorld0.z, color: s0.color, intensity: s0.intensity * 1.12, distance: s0.dist + 3, decay: 1.45 });
        }
        if (s1) {
          castleSalamLocalToWorld(s1.pos[0], s1.pos[1], s1.pos[2], _tmpLightWorld1);
          specs.push({ x: _tmpLightWorld1.x, y: _tmpLightWorld1.y, z: _tmpLightWorld1.z, color: s1.color, intensity: s1.intensity * 1.08, distance: s1.dist + 3, decay: 1.45 });
        }
        archLightPool?.claim('castle_salam', specs);
      }
    }
  }

  function update(time, playerPos = null) {
    const dt = state.lastTime > 0 ? Math.min(0.05, Math.max(0.001, time - state.lastTime)) : 0.016;
    state.lastTime = time;
    // Gentle animated ripple & underwater caustic shimmer across Terrace-9 rooftop pool!
    if (poolRippleNrm && roofDetailG.visible) {
      poolRippleNrm.offset.x = (time * 0.045) % 1;
      poolRippleNrm.offset.y = (time * 0.032) % 1;
      poolCausticsTex.offset.x = (-time * 0.030) % 1;
      poolCausticsTex.offset.y = (time * 0.024) % 1;
    }
    if (playerPos) syncInteriorVisibility(playerPos);
    doorSystem.update(dt, playerPos);

    // Always keep visual cabin, hoist cables, LED display & doors synced with logical state.liftY!
    if (Math.abs(cabinG.position.y - state.liftY) > 0.002) {
      syncElevatorDoors();
    }

    if (state.liftPhase === 'closing') {
      state.liftDoorOpen = Math.max(0, state.liftDoorOpen - dt * 2.4);
      syncElevatorDoors();
      if (state.liftDoorOpen <= 0.01) {
        state.liftDoorOpen = 0;
        const tgtY = CASTLE_LIFT_STOPS[state.liftTargetIndex].y;
        const shouldMove = Math.abs(tgtY - state.liftY) > 0.03;
        state.liftPhase = shouldMove ? 'moving' : 'idle';
        elevAudio.setMotorMoving(shouldMove);
        syncElevatorDoors();
      }
    } else if (state.liftPhase === 'moving') {
      const tgtY = CASTLE_LIFT_STOPS[state.liftTargetIndex].y;
      const diff = tgtY - state.liftY;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), dt * 6.0);
      const prevY = state.liftY;
      state.liftY += step;
      state.liftFloorIndex = nearestFloorIndex(state.liftY);
      syncElevatorDoors();
      if (playerPos) {
        const { lx, lz } = castleSalamWorldToLocalXZ(playerPos.x, playerPos.z);
        if (Math.abs(lx - LIFT_LX) <= 1.22 && lz >= LIFT_LZ - 1.25 && lz <= LIFT_DOOR_Z + 0.10 && Math.abs((playerPos.y - 1.68) - prevY) <= 1.8) {
          playerPos.y += step;
        }
      }
      if (Math.abs(tgtY - state.liftY) <= 0.02) {
        state.liftY = tgtY;
        state.liftFloorIndex = state.liftTargetIndex;
        state.liftDirection = 0;
        state.liftPhase = 'opening';
        elevAudio.setMotorMoving(false);
        elevAudio.playArrivalChime();
        elevAudio.playDoorGlide(true);
        syncElevatorDoors();
      }
    } else if (state.liftPhase === 'opening') {
      state.liftDoorOpen = Math.min(1, state.liftDoorOpen + dt * 2.4);
      syncElevatorDoors();
      if (state.liftDoorOpen >= 0.99) {
        state.liftDoorOpen = 1;
        syncElevatorDoors();
        state.liftPhase = 'idle';
      }
    }
  }

  const liftController = {
    eyebrowTitle: 'HOTEL CASTLE SALAM · G-8 K.D.A. AVENUE',
    state,
    stops: CASTLE_LIFT_STOPS,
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

  return {
    root,
    doorSystem,
    liftController,
    liftVisuals,
    setQualityMode,
    setEnvironmentMap,
    setNightFactor,
    syncInteriorVisibility,
    warmTextures,
    releaseLights() {
      state.activeLightFloor = -1;
      archLightPool?.release('castle_salam');
    },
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
