import * as THREE from 'three';
import { box, cylinder, rodBetween, mergeStaticMeshes } from './scene-utils.js';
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
  addSlabWithCutouts,
  buildGFInterior,
  build2FInterior,
  build3FInterior,
  build4FInterior,
  build5FInterior,
  buildRFRooftop,
} from './hotel-castle-salam-floors.js';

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
    { pos: [0.0, 26.00, 5.2], color: 0xffb84d, intensity: 7.0, dist: 12 },
    { pos: [-7.8, 23.40, -18.5], color: 0xffb84d, intensity: 7.5, dist: 14 },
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
  const g = ctx.createLinearGradient(0, 0, Wc * 0.35, Hc);
  if (tint === 'blue') {
    g.addColorStop(0, '#2c84be'); g.addColorStop(0.45, '#13568e'); g.addColorStop(1, '#0b2d4f');
  } else {
    g.addColorStop(0, '#32bf7d'); g.addColorStop(0.5, '#188855'); g.addColorStop(1, '#0b472b');
  }
  ctx.fillStyle = g; ctx.fillRect(0, 0, Wc, Hc);

  const cw = Wc / cols, rh = Hc / rows;
  for (let r = 0; r < rows; r++) {
    for (let cl = 0; cl < cols; cl++) {
      const px = cl * cw, py = r * rh;
      const v = (rnd() - 0.5) * 0.14;
      ctx.fillStyle = v > 0 ? `rgba(220,248,255,${v})` : `rgba(8,20,32,${-v})`;
      ctx.fillRect(px + 3, py + 3, cw - 6, rh - 6);
      ctx.fillStyle = 'rgba(240,235,220,0.11)';
      ctx.fillRect(px + 4, py + 4, (cw - 8) * 0.22, rh - 8);
      if (rnd() > 0.68 && r > 0 && r < rows - 1) {
        const warm = rnd() > 0.25;
        ectx.fillStyle = warm ? 'rgba(255,214,145,0.85)' : 'rgba(186,230,253,0.70)';
        ectx.fillRect(px + 6, py + 6, cw - 12, rh - 12);
        ectx.fillStyle = 'rgba(20,16,14,0.65)';
        ectx.fillRect(px + 6, py + 6, (cw - 12) * 0.24, rh - 12);
      }
    }
  }
  ctx.fillStyle = tint === 'blue' ? '#0f1f30' : '#0d291c';
  for (let cl = 0; cl <= cols; cl++) ctx.fillRect(Math.round(cl * cw) - 3, 0, 6, Hc);
  for (let r = 0; r <= rows; r++) ctx.fillRect(0, Math.round(r * rh) - 2, Wc, 5);

  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(ec);
  return { map, emissiveMap };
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
  const c = document.createElement('canvas'); c.width = 192; c.height = 768;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8f5ef'; ctx.fillRect(0, 0, 192, 768);
  ctx.strokeStyle = '#b45309'; ctx.lineWidth = 6; ctx.strokeRect(8, 8, 176, 752);
  ctx.fillStyle = '#78350f'; ctx.textAlign = 'center';
  ctx.font = 'bold 28px "Georgia", serif'; ctx.fillText('CS', 96, 88);
  ctx.font = '600 20px "Noto Sans Bengali", sans-serif'; ctx.fillText('হোটেল ক্যাসেল সালাম', 96, 155, 164);
  ctx.fillStyle = '#991b1b'; ctx.font = 'bold 34px "Noto Sans Bengali", sans-serif'; ctx.fillText('দ্য অ্যাভিনিউ', 96, 285, 164);
  ctx.fillStyle = '#1e293b'; ctx.font = 'bold 32px "Noto Sans Bengali", sans-serif'; ctx.fillText('সেট মেন্যু', 96, 395, 164);
  ctx.fillStyle = '#b91c1c'; ctx.fillText('রুফটপ বুফে', 96, 505, 164);
  ctx.fillStyle = '#475569'; ctx.font = '600 18px "Manrope", sans-serif';
  ctx.fillText('TERRACE-9', 96, 620); ctx.fillText('G-8 KDA AVE', 96, 660);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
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

  // 4 Pooled Real-Time Warm Architectural Interior PointLights (strictly OFF until player approaches inside!)
  const indoorKeyLights = [0, 1, 2, 3].map((idx) => {
    const pl = new THREE.PointLight(0xffd690, 0, 20.0, 1.45);
    pl.visible = false;
    pl.castShadow = false;
    if (idx === 0) {
      pl.shadow.mapSize.set(1024, 1024);
      pl.shadow.camera.near = 0.25;
      pl.shadow.camera.far = 21.0;
      pl.shadow.bias = -0.0022;
      pl.shadow.normalBias = 0.038;
      pl.shadow.radius = 3.0;
    }
    root.add(pl);
    return pl;
  });

  const floorColliders = CASTLE_LIFT_STOPS.map(() => []);

  // Warm Golden 5-Star Hotel Interior PMREM Environment Map + 1024px Photographic PBR Assets
  const hotelWarmEnv = createHotelWarmPMREM(renderer);
  const A = getCastleSalamInteriorAssets(hotelWarmEnv);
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
    repeat: [1, 1], strength: 2.1, roughBase: 0.86, normalScale: 0.56,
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
    repeat: [1, 1], strength: 2.3, roughBase: 0.86, normalScale: 0.65,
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

  const blueCurtain = makeMullionedCurtainGlassTex('blue', 6, 10);
  const blueCurtainMat = new THREE.MeshPhysicalMaterial({
    map: blueCurtain.map, emissive: 0xffffff, emissiveMap: blueCurtain.emissiveMap, emissiveIntensity: 0.10,
    roughness: 0.06, metalness: 0.26, clearcoat: 0.96, envMapIntensity: 1.80,
  });

  const greenCurtain = makeMullionedCurtainGlassTex('green', 6, 5);
  const greenCurtainMat = new THREE.MeshPhysicalMaterial({
    map: greenCurtain.map, emissive: 0xffffff, emissiveMap: greenCurtain.emissiveMap, emissiveIntensity: 0.12,
    roughness: 0.07, metalness: 0.22, clearcoat: 0.94, envMapIntensity: 1.72,
  });

  const recessedGreenWin = makeMullionedCurtainGlassTex('green', 2, 2);
  const recessedGreenWinMat = new THREE.MeshPhysicalMaterial({
    map: recessedGreenWin.map, emissive: 0xffffff, emissiveMap: recessedGreenWin.emissiveMap, emissiveIntensity: 0.10,
    roughness: 0.09, metalness: 0.20, clearcoat: 0.88, envMapIntensity: 1.50,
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

  const vBannerMat = new THREE.MeshStandardMaterial({ map: makeVerticalHotelBannerTex(), roughness: 0.72, side: THREE.DoubleSide });
  const gateMat = new THREE.MeshStandardMaterial({ map: makeCollapsibleGateTex(), roughness: 0.40, metalness: 0.72 });
  const movenpickMat = new THREE.MeshStandardMaterial({ map: makeMovenpickSignTex(), emissive: 0xffd27a, emissiveIntensity: 0.32, roughness: 0.36 });
  const confScreenMat = new THREE.MeshStandardMaterial({ map: makeConferenceScreenTex(), emissive: 0xffffff, emissiveIntensity: 0.38, roughness: 0.32 });
  const cornerShopMat = new THREE.MeshStandardMaterial({ map: makeCornerShopSignTex(), roughness: 0.46, metalness: 0.08 });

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
    terracottaPavilion: new THREE.MeshStandardMaterial({ color: 0x8d523a, roughness: 0.82, metalness: 0.03, envMapIntensity: 0.26 }),
    poolWaterfallGlow: new THREE.MeshPhysicalMaterial({
      color: 0xbff6ff, emissive: 0x06b6d4, emissiveIntensity: 0.65, roughness: 0.08, transparent: true, opacity: 0.62, clearcoat: 0.96,
    }),
    poolLedBlue: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.40, roughness: 0.20 }),
  };

  const emissiveEntries = [
    { mat: blueCurtainMat, day: 0.06, night: 1.35 },
    { mat: greenCurtainMat, day: 0.08, night: 1.40 },
    { mat: recessedGreenWinMat, day: 0.06, night: 1.25 },
    { mat: canopyFasciaMat, day: 0.35, night: 1.85 },
    { mat: soffitMat, day: 0.18, night: 1.35 },
    { mat: monumentMat, day: 0.30, night: 1.75 },
    { mat: roofScriptMat, day: 0.18, night: 1.95 },
    { mat: A.warmCove, day: 0.88, night: 1.60 },
    { mat: A.crystalGlow, day: 0.92, night: 1.65 },
    { mat: A.edisonBulb, day: 1.35, night: 2.25 },
    { mat: A.amberBarGlow, day: 0.85, night: 1.75 },
    { mat: mats.poolWaterfallGlow, day: 0.55, night: 1.60 },
    { mat: mats.poolLedBlue, day: 0.65, night: 2.05 },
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
  // Warm backlit wooden security / bell-captain podium beside center pier
  box(exteriorShellG, [0.76, 1.05, 1.15], [-8.32, 0.70, 5.55], A.warmOak);
  box(exteriorShellG, [0.84, 0.06, 1.22], [-8.32, 1.25, 5.55], A.darkWalnut);
  box(exteriorShellG, [0.08, 1.95, 1.35], [-7.90, 2.25, 5.55], A.darkWalnut);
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
  box(exteriorShellG, [0.22, 0.62, 2.15], [-7.20, 0.47, 5.98], darkGreenMarbleMat);
  box(exteriorShellG, [0.26, 0.05, 2.20], [-7.20, 0.80, 5.98], lightGraniteStepMat);
  rodBetween(exteriorShellG, [-7.20, 1.02, 6.95], [-7.20, 1.32, 4.95], 0.024, A.chrome, 8);
  rodBetween(exteriorShellG, [-2.35, 0.96, 6.95], [-2.35, 1.32, 4.95], 0.024, A.chrome, 8);
  cylinder(exteriorShellG, 0.020, 0.020, 0.26, [-7.20, 0.92, 6.95], A.chrome, 6);
  cylinder(exteriorShellG, 0.020, 0.020, 0.52, [-7.20, 1.06, 4.95], A.chrome, 6);
  cylinder(exteriorShellG, 0.022, 0.022, 0.80, [-2.35, 0.56, 6.95], A.chrome, 6);
  box(exteriorShellG, [2.15, 0.02, 0.92], [-4.72, 0.512, 4.98], welcomeMatRed, { castShadow: false });
  // Right recessed portico architectural wing wall (backed by solid collider!)
  box(exteriorShellG, [0.24, 3.85, 3.35], [-2.05, 2.08, 5.98], mats.taupe);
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
  // Open propped glass door leaves swung inward
  box(exteriorShellG, [0.06, 2.45, 1.12], [-6.12, 1.72, 3.92], A.clearGlass, { castShadow: false });
  box(exteriorShellG, [0.08, 0.08, 1.14], [-6.12, 0.56, 3.92], A.brassGold);
  box(exteriorShellG, [0.08, 0.08, 1.14], [-6.12, 2.92, 3.92], A.brassGold);
  cylinder(exteriorShellG, 0.018, 0.018, 1.05, [-6.02, 1.56, 3.55], A.chrome, 8);
  box(exteriorShellG, [0.06, 2.45, 1.12], [-3.34, 1.72, 3.92], A.clearGlass, { castShadow: false });
  box(exteriorShellG, [0.08, 0.08, 1.14], [-3.34, 0.56, 3.92], A.brassGold);
  box(exteriorShellG, [0.08, 0.08, 1.14], [-3.34, 2.92, 3.92], A.brassGold);
  cylinder(exteriorShellG, 0.018, 0.018, 1.05, [-3.44, 1.56, 3.55], A.chrome, 8);

  // Iconic B08 Projecting Dark Mahogany Entrance Canopy
  const canW = 11.2, canD = 2.45, canZ = Z_FRONT + 1.12;
  box(exteriorShellG, [canW, 0.56, canD], [leftCX, 3.84, canZ], mats.mahoganyCanopy);
  const canFront = new THREE.Mesh(new THREE.PlaneGeometry(canW, 0.54), canopyFasciaMat);
  canFront.position.set(leftCX, 3.84, canZ + canD * 0.5 + 0.02);
  exteriorShellG.add(canFront);
  const canSoffit = new THREE.Mesh(new THREE.PlaneGeometry(canW - 0.2, canD - 0.15), soffitMat);
  canSoffit.rotation.x = Math.PI * 0.5;
  canSoffit.position.set(leftCX, 3.55, canZ);
  exteriorShellG.add(canSoffit);

  // 2F Double-Height Bright Emerald-Green Curtain Glass Bay (aligned to 2F 4.50..9.20!)
  box(exteriorShellG, [leftW, 0.42, 0.85], [leftCX, 4.25, Z_FRONT - 0.18], mats.taupe);
  box(exteriorShellG, [0.68, 4.75, 0.85], [-12.86, 6.80, Z_FRONT - 0.18], mats.taupe);
  box(exteriorShellG, [0.68, 4.75, 0.85], [-2.14, 6.80, Z_FRONT - 0.18], mats.taupe);
  box(exteriorShellG, [leftW - 1.2, 4.65, 0.16], [leftCX, 6.82, Z_FRONT - 0.42], greenCurtainMat);

  // 3F–6F: 4×4 Deeply Recessed Square Concrete Box-Grid Windows + Split ACs (y = 9.15 .. 21.80!)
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
      box(exteriorShellG, [2.10, 2.08, 0.12], [wx, wy + 1.56, Z_FRONT - 0.62], recessedGreenWinMat);
      if (cIdx >= 2 || (cIdx === 0 && r % 2 === 0)) {
        box(exteriorShellG, [0.68, 0.46, 0.28], [wx - 0.58, wy + 0.26, Z_FRONT - 0.26], A.acUnitWhite);
        cylinder(exteriorShellG, 0.16, 0.16, 0.04, [wx - 0.66, wy + 0.26, Z_FRONT - 0.11], A.blackMetal, 8);
      }
    }
  }
  const vBanner = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 7.6), vBannerMat);
  vBanner.position.set(-10.20, 14.2, Z_FRONT + 0.32);
  exteriorShellG.add(vBanner);

  // Left Wing Lower Roof Safety Railing (21.80m — wraps full 30m depth!)
  rodBetween(exteriorShellG, [-13.0, LEFT_ROOF_Y + 0.92, Z_FRONT + 0.08], [-1.9, LEFT_ROOF_Y + 0.92, Z_FRONT + 0.08], 0.025, A.blackMetal, 5);
  rodBetween(exteriorShellG, [-13.0, LEFT_ROOF_Y + 0.48, Z_FRONT + 0.08], [-1.9, LEFT_ROOF_Y + 0.48, Z_FRONT + 0.08], 0.02, A.blackMetal, 5);
  rodBetween(exteriorShellG, [-13.0, LEFT_ROOF_Y + 0.92, Z_BACK + 0.12], [-13.0, LEFT_ROOF_Y + 0.92, Z_FRONT + 0.08], 0.025, A.blackMetal, 5);
  rodBetween(exteriorShellG, [-13.0, LEFT_ROOF_Y + 0.92, Z_BACK + 0.12], [-1.9, LEFT_ROOF_Y + 0.92, Z_BACK + 0.12], 0.025, A.blackMetal, 5);
  for (let rx = -12.8; rx <= -2.0; rx += 2.6) {
    cylinder(exteriorShellG, 0.025, 0.025, 0.94, [rx, LEFT_ROOF_Y + 0.47, Z_FRONT + 0.08], A.blackMetal, 5);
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

  // Rounded front center nose (exact original landmark silhouette!)
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(1.82, 1.82, RIGHT_ROOF_Y, 18, 1, false, -Math.PI * 0.5, Math.PI), mats.taupe);
  nose.position.set(0, RIGHT_ROOF_Y * 0.5, Z_FRONT - 0.95);
  exteriorShellG.add(nose);
  box(exteriorShellG, [3.64, RIGHT_ROOF_Y, 0.35], [0, RIGHT_ROOF_Y * 0.5, Z_FRONT - 0.95], mats.taupe);

  // Exterior Side & Rear Hotel Windows along the newly expanded 30.0m East, West & Rear Facades!
  for (const wy of [6.6, 11.2, 15.4, 19.6]) {
    // East & West side windows
    for (const wz of [-19.4, -15.4, -11.4, -7.4, -3.4, 1.4]) {
      box(exteriorShellG, [0.08, 1.85, 2.35], [-13.20, wy, wz], recessedGreenWinMat, { castShadow: false });
      box(exteriorShellG, [0.16, 0.14, 2.55], [-13.22, wy - 0.96, wz], mats.taupeShade, { castShadow: false });
      box(exteriorShellG, [0.08, 1.85, 2.35], [13.20, wy, wz], blueCurtainMat, { castShadow: false });
      box(exteriorShellG, [0.16, 0.14, 2.55], [13.22, wy - 0.96, wz], mats.taupeShade, { castShadow: false });
    }
    // Rear South windows
    for (const wx of [-10.0, -5.8, -1.6, 2.6, 6.8, 10.6]) {
      box(exteriorShellG, [2.35, 1.85, 0.08], [wx, wy, Z_BACK - 0.02], recessedGreenWinMat, { castShadow: false });
      box(exteriorShellG, [2.55, 0.14, 0.16], [wx, wy - 0.96, Z_BACK - 0.04], mats.taupeShade, { castShadow: false });
    }
  }

  // GROUND-LEVEL MONUMENT SIGN ON TERRACOTTA PLANTER BASE + FLAGPOLES + 4M TRIPO ARECA PALMS!
  box(exteriorShellG, [6.2, 1.02, 0.72], [1.0, 0.67, Z_FRONT + 0.92], mats.terraBase);
  box(exteriorShellG, [6.36, 0.07, 0.84], [1.0, 1.19, Z_FRONT + 0.92], A.blackGranite);
  box(exteriorShellG, [5.85, 2.12, 0.44], [1.0, 2.24, Z_FRONT + 0.90], A.blackGranite);
  const monFace = new THREE.Mesh(new THREE.PlaneGeometry(5.60, 1.98), monumentMat);
  monFace.position.set(1.0, 2.24, Z_FRONT + 1.14);
  exteriorShellG.add(monFace);
  for (let fi = 0; fi < 3; fi++) {
    const fx = -1.65 + fi * 0.62;
    const fBase = [fx, 0.16, Z_FRONT + 0.48];
    const fTop = [fx, 6.25 + (fi === 1 ? 0.55 : 0), Z_FRONT + 0.72];
    rodBetween(exteriorShellG, fBase, fTop, 0.028, curbWhiteMat, 8);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), A.brassGold);
    finial.position.set(fTop[0], fTop[1] + 0.04, fTop[2]);
    exteriorShellG.add(finial);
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

  // Right Wing Front Curtain-Glass Atrium & Corner Shop (exact S13!)
  box(exteriorShellG, [0.76, RIGHT_ROOF_Y, 1.35], [2.15, RIGHT_ROOF_Y * 0.5, Z_FRONT + 0.12], mats.taupe);
  box(exteriorShellG, [rightW + 0.35, 1.48, 1.85], [rightCX, RIGHT_ROOF_Y - 0.74, Z_FRONT + 0.35], mats.taupe);
  box(exteriorShellG, [7.2, 22.8, 0.20], [6.05, 11.55, Z_FRONT - 0.28], blueCurtainMat);
  box(exteriorShellG, [0.20, 12.8, 3.2], [12.88, 16.8, Z_FRONT - 1.4], blueCurtainMat);
  box(exteriorShellG, [3.6, 5.8, 0.20], [11.2, 14.1, Z_FRONT - 0.28], blueCurtainMat);
  box(exteriorShellG, [3.6, 3.6, 0.20], [11.2, 21.8, Z_FRONT - 0.28], blueCurtainMat);
  // Leave 5F corner balcony patio doorway (lx ∈ [9.6, 11.4], y ∈ [17.6, 20.1]) open with brass frame!
  box(exteriorShellG, [1.5, 2.7, 0.16], [12.2, 18.95, Z_FRONT - 0.28], blueCurtainMat);
  box(exteriorShellG, [1.85, 0.10, 0.16], [10.5, 20.15, Z_FRONT - 0.26], A.brassGold);

  // Far-Right Corner Lower 3-Story Projecting Concrete Block + Crimson Retail Bay
  box(exteriorShellG, [4.25, 7.65, 2.35], [11.08, 7.38, Z_FRONT + 0.12], mats.taupe);
  box(exteriorShellG, [0.55, 3.60, 2.35], [9.22, 1.80, Z_FRONT + 0.12], mats.taupe);
  box(exteriorShellG, [0.55, 3.60, 2.35], [12.92, 1.80, Z_FRONT + 0.12], mats.taupe);
  box(exteriorShellG, [0.46, 2.60, 0.18], [9.46, 1.46, Z_FRONT + 1.24], crimsonShopMat);
  box(exteriorShellG, [0.46, 2.60, 0.18], [12.70, 1.46, Z_FRONT + 1.24], crimsonShopMat);
  box(exteriorShellG, [3.68, 0.24, 0.22], [11.08, 2.64, Z_FRONT + 1.24], crimsonShopMat);
  box(exteriorShellG, [3.20, 2.45, 0.18], [11.08, 1.38, Z_FRONT + 0.72], A.darkGlass);
  const shopSign = new THREE.Mesh(new THREE.PlaneGeometry(3.75, 0.96), cornerShopMat);
  shopSign.position.set(11.08, 3.16, Z_FRONT + 1.32);
  exteriorShellG.add(shopSign);
  box(exteriorShellG, [4.38, 0.24, 2.48], [11.08, 11.25, Z_FRONT + 0.12], mats.taupeTrim);
  for (const wy of [5.35, 8.75]) {
    box(exteriorShellG, [1.55, 1.55, 0.16], [11.08, wy, Z_FRONT + 1.24], blueCurtainMat);
    box(exteriorShellG, [1.75, 0.16, 0.32], [11.08, wy - 0.82, Z_FRONT + 1.28], mats.taupeShade);
  }

  // Upper 3 Cantilevered Corner Balconies (5F walkable flush at 17.60m!)
  cylinder(exteriorShellG, 0.18, 0.18, 12.2, [12.75, 17.30, Z_FRONT + 1.02], mats.taupeTrim, 10);
  for (const by of [13.20, 17.38, 21.15]) {
    box(exteriorShellG, [4.35, 0.44, 2.35], [11.05, by, Z_FRONT + 0.15], mats.taupe);
    for (const ry of [0.48, 0.78, 1.08]) {
      rodBetween(exteriorShellG, [8.92, by + ry, Z_FRONT + 1.26], [13.15, by + ry, Z_FRONT + 1.26], 0.022, A.chrome, 5);
      rodBetween(exteriorShellG, [13.15, by + ry, Z_FRONT + 1.26], [13.15, by + ry, Z_FRONT - 0.95], 0.022, A.chrome, 5);
    }
    for (const postX of [9.0, 11.05, 13.12]) {
      cylinder(exteriorShellG, 0.024, 0.024, 0.88, [postX, by + 0.66, Z_FRONT + 1.26], A.chrome, 5);
    }
  }

  // Freestanding Open-Work Cursive Rooftop Skyline Sign
  const roofSignPlane = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 1.95), roofScriptMat);
  roofSignPlane.position.set(8.2, RIGHT_ROOF_Y + 0.98, Z_FRONT + 0.95);
  exteriorShellG.add(roofSignPlane);
  for (const sx of [4.6, 8.2, 11.8]) {
    rodBetween(exteriorShellG, [sx, RIGHT_ROOF_Y + 1.55, Z_FRONT + 0.92], [sx, RIGHT_ROOF_Y + 0.05, Z_FRONT - 0.45], 0.035, A.blackMetal, 5);
  }

  // =========================================================================
  // 2. CRYSTAL-CLEAR ELEVATOR SHAFT, WORKING SLIDING DOORS & ROOF PENTHOUSE
  // =========================================================================
  // 3-sided full-height solid shaft enclosure (Left, Right, Rear — NEVER blocking the +Z front doorway!)
  const shaftTop = RIGHT_ROOF_Y + 3.05;
  box(exteriorShellG, [0.22, shaftTop, 2.65], [-1.22, shaftTop * 0.5, LIFT_LZ], mats.taupeShade);
  box(exteriorShellG, [0.22, shaftTop, 2.65], [1.22, shaftTop * 0.5, LIFT_LZ], mats.taupeShade);
  box(exteriorShellG, [2.66, shaftTop, 0.24], [0, shaftTop * 0.5, -7.32], mats.taupeShade);
  // Rooftop Terracotta Elevator Penthouse over the shaft (open front doorway at lz = LIFT_DOOR_Z!)
  box(exteriorShellG, [3.0, 3.05, 0.24], [0, RIGHT_ROOF_Y + 1.525, -7.40], mats.terracottaPavilion);
  box(exteriorShellG, [0.24, 3.05, 2.85], [-1.42, RIGHT_ROOF_Y + 1.525, -6.02], mats.terracottaPavilion);
  box(exteriorShellG, [0.24, 3.05, 2.85], [1.42, RIGHT_ROOF_Y + 1.525, -6.02], mats.terracottaPavilion);
  box(exteriorShellG, [3.25, 0.28, 3.15], [0, RIGHT_ROOF_Y + 3.10, -6.02], mats.taupeTrim);
  cylinder(exteriorShellG, 0.02, 0.03, 3.0, [-1.25, RIGHT_ROOF_Y + 4.6, -6.5], A.blackMetal, 5);

  // Per-floor Open-Frame Granite Elevator Landings & Animated Chrome Double Doors (ZERO solid marble blocker!)
  const landingDoors = [];
  for (let i = 0; i < CASTLE_LIFT_STOPS.length; i++) {
    const sy = CASTLE_LIFT_STOPS[i].y;
    const fg = floorGroups[i];
    const headerH = i === 5 ? 0.68 : 1.55;
    // ONLY Left Jamb, Right Jamb & Top Header Lintel — center lx ∈ [-0.76, +0.76], y ∈ [sy, sy + 2.34] is 100% OPEN!
    box(fg, [0.48, 2.36 + headerH, 0.24], [LIFT_LX - 1.00, sy + (2.36 + headerH) * 0.5, LIFT_DOOR_Z], A.blackGranite, { castShadow: false });
    box(fg, [0.48, 2.36 + headerH, 0.24], [LIFT_LX + 1.00, sy + (2.36 + headerH) * 0.5, LIFT_DOOR_Z], A.blackGranite, { castShadow: false });
    box(fg, [1.54, headerH, 0.24], [LIFT_LX, sy + 2.34 + headerH * 0.5, LIFT_DOOR_Z], A.blackGranite, { castShadow: false });
    // Brushed-brass door sill threshold plate
    box(fg, [1.56, 0.02, 0.30], [LIFT_LX, sy + 0.01, LIFT_DOOR_Z], A.brassGold, { castShadow: false });
    // Illuminated brass call-button panel on right granite jamb
    box(fg, [0.16, 0.32, 0.04], [LIFT_LX + 0.96, sy + 1.24, LIFT_DOOR_Z + 0.13], A.brassGold, { castShadow: false });
    cylinder(fg, 0.026, 0.026, 0.02, [LIFT_LX + 0.96, sy + 1.29, LIFT_DOOR_Z + 0.16], A.warmCove, 8);
    cylinder(fg, 0.026, 0.026, 0.02, [LIFT_LX + 0.96, sy + 1.19, LIFT_DOOR_Z + 0.16], A.warmCove, 8);
    // Floor indicator plaque cleanly mounted on top lintel
    const plaque = createRoomNumberPlaque(CASTLE_LIFT_STOPS[i].code, 'ELEVATOR', A);
    plaque.position.set(LIFT_LX, sy + 2.62, LIFT_DOOR_Z + 0.14);
    fg.add(plaque);

    const doorL = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.32, 0.06), A.chrome);
    doorL.position.set(LIFT_LX - 0.38, sy + 1.16, LIFT_DOOR_Z + 0.03);
    const doorR = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.32, 0.06), A.chrome);
    doorR.position.set(LIFT_LX + 0.38, sy + 1.16, LIFT_DOOR_Z + 0.03);
    liftAnimG.add(doorL, doorR);
    landingDoors.push({ y: sy, left: doorL, right: doorR });
  }

  // Animated Mirror-and-Walnut Illuminated Elevator Cabin
  const cabinG = new THREE.Group();
  cabinG.position.set(LIFT_LX, CASTLE_LIFT_STOPS[0].y, LIFT_LZ);
  box(cabinG, [2.12, 0.14, 2.20], [0, -0.07, 0], A.lobbyDiamondMarble);
  box(cabinG, [2.12, 2.52, 0.10], [0, 1.26, -1.06], A.darkWalnut);
  box(cabinG, [1.45, 1.50, 0.03], [0, 1.46, -1.00], A.mirror);
  rodBetween(cabinG, [-0.88, 0.96, -0.94], [0.88, 0.96, -0.94], 0.022, A.brassGold, 6);
  box(cabinG, [0.10, 2.52, 2.20], [-1.01, 1.26, 0], A.darkWalnut);
  box(cabinG, [0.10, 2.52, 2.20], [1.01, 1.26, 0], A.darkWalnut);
  box(cabinG, [2.12, 0.12, 2.20], [0, 2.52, 0], A.ceilingWhite);
  box(cabinG, [1.56, 0.04, 1.52], [0, 2.45, 0], A.warmCove);
  box(cabinG, [0.20, 0.72, 0.04], [0.84, 1.25, 0.96], A.brassGold);
  const cabinDoorL = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.30, 0.05), A.chrome);
  cabinDoorL.position.set(-0.38, 1.15, 1.07);
  const cabinDoorR = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.30, 0.05), A.chrome);
  cabinDoorR.position.set(0.38, 1.15, 1.07);
  cabinG.add(cabinDoorL, cabinDoorR);
  liftAnimG.add(cabinG);

  // =========================================================================
  // 3. ENCLOSED U-SHAPED SWITCHBACK CONCRETE & MARBLE STAIRWELL (GF -> RF!)
  // =========================================================================
  const stairTopY = RIGHT_ROOF_Y + 3.05;
  // 3 Full-Height Solid Outer Enclosure Walls (East, West, South/Rear) + Central Divider Spine
  box(stairwellG, [0.22, stairTopY, 4.95], [STAIR_X0, stairTopY * 0.5, -7.20], A.wallCreamLight, { castShadow: false });
  box(stairwellG, [0.22, stairTopY, 4.95], [STAIR_X1, stairTopY * 0.5, -7.20], A.wallCreamLight, { castShadow: false });
  box(stairwellG, [3.82, stairTopY, 0.22], [STAIR_MID_X, stairTopY * 0.5, STAIR_REAR_Z], A.wallCreamLight, { castShadow: false });
  // Central divider spine wall along the sloped run ONLY (lz ∈ [-8.42, -5.58], leaves both turnarounds wide open!)
  box(stairwellG, [0.16, RIGHT_ROOF_Y + 0.95, 2.84], [STAIR_MID_X, (RIGHT_ROOF_Y + 0.95) * 0.5, -7.00], A.wallCreamLight, { castShadow: false });

  // GF Right-Lane Underside Architectural Closure Wall (flush to spine & right wall — ZERO visible step gap on GF!)
  box(stairwellG, [1.96, 4.00, 0.22], [4.50, LOBBY_Y + 2.00, STAIR_OPEN_Z], A.wainscotWall, { castShadow: false });
  box(stairwellG, [0.16, 4.00, 0.88], [STAIR_MID_X, LOBBY_Y + 2.00, -5.20], A.wallCreamLight, { castShadow: false });
  // Warm glowing architectural stairwell entry ceiling cove bar above Left Lane on every main floor
  for (let i = 0; i < 5; i++) {
    const sy = CASTLE_LIFT_STOPS[i].y;
    box(stairwellG, [1.20, 0.06, 0.14], [2.70, sy + 3.45, -5.25], A.warmCove, { castShadow: false });
  }

  // Enclosed Mezzanine Front Turnaround Landing (y = 21.00m) + Solid Guard Wall across front (y = 20.6..24.4)
  box(stairwellG, [3.56, 0.22, 1.05], [STAIR_MID_X, 21.00 - 0.11, -5.06], A.creamMarbleFloor, { castShadow: false });
  box(stairwellG, [3.82, 3.80, 0.20], [STAIR_MID_X, 22.50, -4.56], A.wallCreamLight, { castShadow: false });

  // Rooftop Terracotta Stairwell Penthouse (y = 24.40..27.45) with Open Walk-Out Doorway onto Terrace-9!
  box(exteriorShellG, [3.95, 3.05, 0.24], [STAIR_MID_X, RIGHT_ROOF_Y + 1.525, STAIR_REAR_Z - 0.08], mats.terracottaPavilion);
  box(exteriorShellG, [0.24, 3.05, 5.15], [STAIR_X0 - 0.08, RIGHT_ROOF_Y + 1.525, -7.20], mats.terracottaPavilion);
  box(exteriorShellG, [0.24, 3.05, 5.15], [STAIR_X1 + 0.08, RIGHT_ROOF_Y + 1.525, -7.20], mats.terracottaPavilion);
  box(exteriorShellG, [4.25, 0.28, 5.45], [STAIR_MID_X, RIGHT_ROOF_Y + 3.12, -7.20], mats.taupeTrim);
  // RF Penthouse front threshold slab + chrome safety guardrail across Left Lane shaft drop-off
  box(stairwellG, [3.56, 0.22, 0.96], [STAIR_MID_X, RIGHT_ROOF_Y - 0.11, -5.07], A.creamMarbleFloor, { castShadow: false });
  rodBetween(stairwellG, [STAIR_X0 + 0.10, RIGHT_ROOF_Y + 0.96, STAIR_FRONT_RUN_Z], [STAIR_MID_X - 0.06, RIGHT_ROOF_Y + 0.96, STAIR_FRONT_RUN_Z], 0.028, A.chrome, 6);
  rodBetween(stairwellG, [STAIR_X0 + 0.10, RIGHT_ROOF_Y + 0.50, STAIR_FRONT_RUN_Z], [STAIR_MID_X - 0.06, RIGHT_ROOF_Y + 0.50, STAIR_FRONT_RUN_Z], 0.022, A.chrome, 6);
  cylinder(stairwellG, 0.024, 0.024, 0.96, [2.70, RIGHT_ROOF_Y + 0.48, STAIR_FRONT_RUN_Z], A.chrome, 6);
  // Front stairwell signage on every floor
  for (let i = 0; i < CASTLE_LIFT_STOPS.length; i++) {
    const sy = CASTLE_LIFT_STOPS[i].y;
    const stPlaque = createRoomNumberPlaque('STAIRS', `${CASTLE_LIFT_STOPS[i].code} · FIRE & GUEST STAIRWELL`, A);
    stPlaque.position.set(STAIR_MID_X, sy + 2.55, STAIR_OPEN_Z + 0.14);
    stairwellG.add(stPlaque);
  }

  // Build All 6 Smooth U-Shaped Switchback Marble Flights (10 steps per half-flight -> <= 20cm risers!)
  for (let f = 0; f < STAIR_FLIGHTS.length; f++) {
    const [y0, y1] = STAIR_FLIGHTS[f];
    const yMid = (y0 + y1) * 0.5;
    const stepsPerLane = 10;
    const runLen = STAIR_FRONT_RUN_Z - STAIR_LAND_Z; // 2.90m
    const stepD = runLen / stepsPerLane;             // 0.29m deep comfortable tread!
    const stepH = (yMid - y0) / stepsPerLane;

    // Flat floor threshold connecting foyer to stair run at y0 (on main floors)
    if (f < 5) {
      box(stairwellG, [3.54, 0.18, 0.80], [STAIR_MID_X, y0 - 0.09, -5.15], A.creamMarbleFloor, { castShadow: false });
    }

    // Half-Flight A (Left Lane lx = 2.70, climbing -Z from STAIR_FRONT_RUN_Z -> STAIR_LAND_Z, y0 -> yMid)
    for (let s = 0; s < stepsPerLane; s++) {
      const topY = y0 + (s + 1) * stepH;
      const sz = STAIR_FRONT_RUN_Z - (s + 0.5) * stepD;
      box(stairwellG, [1.62, stepH + 0.16, stepD + 0.04], [2.70, topY - (stepH + 0.16) * 0.5, sz], A.creamMarbleFloor, { castShadow: false });
      box(stairwellG, [1.62, 0.016, 0.04], [2.70, topY + 0.004, sz + stepD * 0.46], A.brassGold, { castShadow: false });
    }
    // Handrail Left Lane
    rodBetween(stairwellG, [1.98, y0 + 0.92, STAIR_FRONT_RUN_Z], [1.98, yMid + 0.92, STAIR_LAND_Z], 0.025, A.brassGold, 6);
    rodBetween(stairwellG, [3.46, y0 + 0.92, STAIR_FRONT_RUN_Z], [3.46, yMid + 0.92, STAIR_LAND_Z], 0.025, A.brassGold, 6);

    // Solid Rear Mid-Landing Slab at yMid (lx ∈ [1.84, 5.36], lz ∈ [-9.55, -8.45]) + warm stairwell wall sconce!
    box(stairwellG, [3.54, 0.22, 1.15], [STAIR_MID_X, yMid - 0.11, -9.02], A.creamMarbleFloor, { castShadow: false });
    box(stairwellG, [1.20, 0.08, 0.08], [STAIR_MID_X, yMid + 2.25, STAIR_REAR_Z + 0.16], A.warmCove, { castShadow: false });

    // Half-Flight B (Right Lane lx = 4.50, climbing +Z from STAIR_LAND_Z -> STAIR_FRONT_RUN_Z, yMid -> y1)
    for (let s = 0; s < stepsPerLane; s++) {
      const topY = yMid + (s + 1) * stepH;
      const sz = STAIR_LAND_Z + (s + 0.5) * stepD;
      box(stairwellG, [1.62, stepH + 0.16, stepD + 0.04], [4.50, topY - (stepH + 0.16) * 0.5, sz], A.creamMarbleFloor, { castShadow: false });
      box(stairwellG, [1.62, 0.016, 0.04], [4.50, topY + 0.004, sz - stepD * 0.46], A.brassGold, { castShadow: false });
    }
    // Handrail Right Lane
    rodBetween(stairwellG, [3.74, yMid + 0.92, STAIR_LAND_Z], [3.74, y1 + 0.92, STAIR_FRONT_RUN_Z], 0.025, A.brassGold, 6);
    rodBetween(stairwellG, [5.22, yMid + 0.92, STAIR_LAND_Z], [5.22, y1 + 0.92, STAIR_FRONT_RUN_Z], 0.025, A.brassGold, 6);
  }

  // =========================================================================
  // 4. BUILD ALL 6 EXPANSIVE 26.4m × 30.0m INTERIOR FLOORS + ROOFTOP TERRACE-9
  // =========================================================================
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

  // Start async loading of all untouched Tripo 3D hero GLBs (Luxury King Beds, Chesterfield Sofas, Wingbacks & 4m Areca Palms!)
  tripoMgr.startLoading();

  // Crystal-Clear Shimmering Turquoise Rooftop Pool Water Surface (unmerged so transparency + clearcoat shimmer!)
  const poolWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5c6,
    emissive: 0x064e63,
    emissiveIntensity: 0.16,
    roughness: 0.04,
    metalness: 0.06,
    transparent: true,
    opacity: 0.44,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.95,
  });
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
      if (!obj.isMesh || !obj.material) return;
      const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of matList) {
        if (!mat || seenMats.has(mat)) continue;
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
      const canCastInt = !isShell
        && !obj.material?.transparent
        && obj.material !== A.contactShadowMat
        && obj.material !== A.ceilingWhite
        && obj.material !== A.lobbyDiamondMarble
        && obj.material !== A.creamMarbleFloor
        && obj.material !== A.walnutFloor
        && obj.material !== A.warmCove;
      obj.castShadow = isShell ? !obj.material?.transparent : canCastInt;
      obj.receiveShadow = obj.material !== A.contactShadowMat;
    });
  };
  outdoorReflectiveMats.push(poolWaterMat);

  tagBucket(exteriorShellG, true);
  tagBucket(stairwellG, false);
  tagBucket(roofDetailG, false);
  tagBucket(liftAnimG, false);
  for (const fg of floorGroups) tagBucket(fg, false);

  try { mergeStaticMeshes(exteriorShellG); } catch {}
  try { mergeStaticMeshes(stairwellG); } catch {}
  try { mergeStaticMeshes(roofDetailG); } catch {}
  for (const fg of floorGroups) {
    try { mergeStaticMeshes(fg); } catch {}
  }

  for (const grp of [exteriorShellG, stairwellG, roofDetailG, ...floorGroups]) {
    grp.traverse((obj) => {
      if (obj.isMesh) {
        obj.matrixAutoUpdate = false;
        obj.updateMatrix();
        if (grp === exteriorShellG) {
          obj.userData._canCastShadow = obj.castShadow;
          obj.userData._canReceiveShadow = obj.receiveShadow;
          shellMeshes.push(obj);
        }
      }
    });
  }

  if (renderer && typeof renderer.initTexture === 'function') {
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
      const end = Math.min(idx + 4, texList.length);
      for (; idx < end; idx++) { try { renderer.initTexture(texList[idx]); } catch {} }
      if (idx < texList.length) requestAnimationFrame(warm);
    };
    setTimeout(() => requestAnimationFrame(warm), 240);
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
    const slide = state.liftDoorOpen * 0.76;
    cabinDoorL.position.x = -0.38 - slide;
    cabinDoorR.position.x = 0.38 + slide;
    for (let i = 0; i < landingDoors.length; i++) {
      const ld = landingDoors[i];
      const openHere = Math.abs(ld.y - state.liftY) <= 0.38 ? slide : 0;
      ld.left.position.x = LIFT_LX - 0.38 - openHere;
      ld.right.position.x = LIFT_LX + 0.38 + openHere;
    }
  }
  syncElevatorDoors();

  function goToFloor(targetIdx) {
    const idx = THREE.MathUtils.clamp(targetIdx | 0, 0, CASTLE_LIFT_STOPS.length - 1);
    state.liftTargetIndex = idx;
    cabinG.position.y = state.liftY;
    const targetY = CASTLE_LIFT_STOPS[idx].y;
    if (Math.abs(targetY - state.liftY) < 0.05) {
      state.liftFloorIndex = idx;
      state.liftPhase = 'opening';
      state.liftDirection = 0;
      return;
    }
    state.liftDirection = targetY > state.liftY ? 1 : -1;
    state.liftPhase = state.liftDoorOpen > 0.08 ? 'closing' : 'moving';
  }

  function openDoors() {
    if (state.liftPhase === 'idle' || state.liftPhase === 'closing') state.liftPhase = 'opening';
  }

  function closeDoors() {
    if (state.liftPhase === 'idle' || state.liftPhase === 'opening') state.liftPhase = 'closing';
  }

  function getPrompt(playerPos) {
    if (!playerPos || !isNearLiftLobby(playerPos)) return null;
    const cur = CASTLE_LIFT_STOPS[state.liftFloorIndex] || CASTLE_LIFT_STOPS[0];
    if (isInsideLift(playerPos)) {
      return `[E] Hotel Castle Salam Lift (${cur.code}) · ফ্লোর সিলেক্ট করুন (GF – RF Terrace-9)`;
    }
    return `[E] Hotel Castle Salam Lift (${cur.code}) · কল / ফ্লোর সিলেক্ট করুন`;
  }

  function interact(playerPos) {
    if (!playerPos || (!isNearLiftLobby(playerPos) && !isInsideLift(playerPos))) return null;
    const footY = playerPos.y - 1.68;
    const nearIdx = nearestFloorIndex(footY);
    if (!isInsideLift(playerPos) && Math.abs(state.liftY - CASTLE_LIFT_STOPS[nearIdx].y) > 0.45) {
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
    if (lx >= STAIR_X0 - 0.04 && lx <= STAIR_X1 + 0.04 && lz >= STAIR_REAR_Z - 0.05 && lz <= STAIR_OPEN_Z + 0.12) {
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
      if (lx >= 3.8 && lx <= 12.8 && lz >= -21.8 && lz <= -11.2) return RIGHT_ROOF_Y + 3.22;
      if (lx >= -1.6 && lx <= 3.4 && lz >= -21.8 && lz <= -14.2) return RIGHT_ROOF_Y + 3.05;
      return null;
    }
    if (Math.abs(lx) > W * 0.5 || lz < Z_BACK || lz > Z_FRONT) return null;
    if (inCoreHole(lx, lz, 0.08)) return null;
    if (groundY >= 0.16 && groundY < 4.0) return 4.22;
    if (groundY >= 4.1 && groundY < 8.7) return 8.88;
    if (groundY >= 8.9 && groundY < 13.0) return 13.08;
    if (groundY >= 13.1 && groundY < 17.2) return 17.28;
    if (groundY >= 17.3 && groundY < 21.4) return 21.48;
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

      if (footY < 4.15) {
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
        // GF Stairwell Right-Lane Underside Wall (prevents ducking beneath ascending flight!)
        block(STAIR_MID_X, STAIR_X1 + 0.08, -5.65, STAIR_OPEN_Z + 0.08);
      } else if (footY < 28.5) {
        // Upper Floors & Rooftop Perimeter Shell
        block(-W * 0.5 - 0.30, W * 0.5 + 0.30, Z_BACK - 0.30, Z_BACK + 0.38);
        block(-W * 0.5 - 0.30, -W * 0.5 + 0.38, Z_BACK, Z_FRONT + 0.25);
        block(W * 0.5 - 0.38, W * 0.5 + 0.30, Z_BACK, Z_FRONT + 1.35);

        const on5F = footY >= 16.8 && footY < 20.6;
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

        // Active Floor Interior Walls & Furniture (skipped inside enclosed stairwell core so mid-flight is 100% clean!)
        const insideStairCore = pt.lx >= STAIR_X0 + 0.08 && pt.lx <= STAIR_X1 - 0.08 && pt.lz >= STAIR_REAR_Z + 0.08 && pt.lz <= STAIR_OPEN_Z - 0.05;
        if (!insideStairCore) {
          const fIdx = nearestFloorIndex(footY);
          const list = floorColliders[fIdx];
          if (list) {
            for (let i = 0; i < list.length; i++) block(list[i][0], list[i][1], list[i][2], list[i][3]);
          }
        }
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
    const isUltra = q === 'ultra';
    state.intDistSq = isLow ? (58 * 58) : (isMed ? (84 * 84) : (isUltra ? (165 * 165) : (118 * 118)));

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
  }

  function syncInteriorVisibility(playerPos) {
    if (!playerPos || !root.visible) return;
    const dx = playerPos.x - CX;
    const dz = playerPos.z - CZ;
    const distSq = dx * dx + dz * dz;
    const nearBuilding = distSq <= state.intDistSq;
    const footY = (playerPos.y ?? 1.68) - 1.68;
    const inside = isInsideBuilding(playerPos) || isInTowerFootprint(playerPos, 4.0);

    const wantRoof = distSq <= state.intDistSq * 1.40;
    if (roofDetailG.visible !== wantRoof) roofDetailG.visible = wantRoof;

    if (!nearBuilding) {
      for (let i = 0; i < floorGroups.length; i++) {
        if (floorGroups[i].visible) floorGroups[i].visible = false;
        if (floorHeroGroups[i].visible) floorHeroGroups[i].visible = false;
      }
      if (liftAnimG.visible) liftAnimG.visible = false;
      if (stairwellG.visible) stairwellG.visible = false;
      if (state.activeLightFloor !== -1) {
        state.activeLightFloor = -1;
        for (let k = 0; k < indoorKeyLights.length; k++) {
          indoorKeyLights[k].intensity = 0;
          indoorKeyLights[k].visible = false;
          indoorKeyLights[k].castShadow = false;
        }
      }
      return;
    }

    if (!liftAnimG.visible) liftAnimG.visible = true;
    if (!stairwellG.visible) stairwellG.visible = true;
    const activeIdx = nearestFloorIndex(footY);

    for (let i = 0; i < floorGroups.length; i++) {
      const show = inside
        ? (Math.abs(i - activeIdx) <= 1 || i === 5)
        : (i === 0 || i === 1 || i === 5);
      // Keep structural floor illumination & architecture visible across 165m, while batch-culling tiny dense Tripo room props beyond 76m outdoors!
      const showHero = inside
        ? show
        : (((i === 0 || i === 1) && distSq <= 76 * 76) || (i === 5 && footY > 10.0));
      if (floorGroups[i].visible !== show) floorGroups[i].visible = show;
      if (floorHeroGroups[i].visible !== showHero) floorHeroGroups[i].visible = showHero;
    }

    const wantLightFloor = (inside && state.qualityMode !== 'low') ? activeIdx : (distSq < 24 * 24 ? 0 : -1);
    if (state.activeLightFloor !== wantLightFloor) {
      state.activeLightFloor = wantLightFloor;
      if (wantLightFloor < 0) {
        for (let k = 0; k < indoorKeyLights.length; k++) {
          indoorKeyLights[k].intensity = 0;
          indoorKeyLights[k].visible = false;
          indoorKeyLights[k].castShadow = false;
        }
      } else {
        const rig = FLOOR_LIGHT_RIGS[wantLightFloor] || FLOOR_LIGHT_RIGS[0];
        for (let k = 0; k < indoorKeyLights.length; k++) {
          const spec = rig[k];
          const pl = indoorKeyLights[k];
          if (spec) {
            pl.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
            pl.color.setHex(spec.color);
            pl.distance = spec.dist;
            pl.intensity = spec.intensity;
            pl.visible = true;
            // Only cast expensive 6-face PointLight cubemap shadows when the player is ACTUALLY inside Castle Salam!
            if (k === 0) pl.castShadow = Boolean(inside && spec.castShadow && state.qualityMode !== 'low' && !state.softwareFast);
          } else {
            pl.intensity = 0;
            pl.visible = false;
            pl.castShadow = false;
          }
        }
      }
      if (renderer?.shadowMap?.enabled) renderer.shadowMap.needsUpdate = true;
    }
  }

  function update(time, playerPos = null) {
    const dt = state.lastTime > 0 ? Math.min(0.05, Math.max(0.001, time - state.lastTime)) : 0.016;
    state.lastTime = time;
    if (playerPos) syncInteriorVisibility(playerPos);

    // Always keep visual cabin synced with logical state.liftY (even if snapped by selectLiftFloor!)
    if (Math.abs(cabinG.position.y - state.liftY) > 0.002) {
      cabinG.position.y = state.liftY;
    }

    if (state.liftPhase === 'closing') {
      state.liftDoorOpen = Math.max(0, state.liftDoorOpen - dt * 2.4);
      syncElevatorDoors();
      if (state.liftDoorOpen <= 0.01) {
        state.liftDoorOpen = 0;
        syncElevatorDoors();
        const tgtY = CASTLE_LIFT_STOPS[state.liftTargetIndex].y;
        state.liftPhase = Math.abs(tgtY - state.liftY) > 0.03 ? 'moving' : 'idle';
      }
    } else if (state.liftPhase === 'moving') {
      const tgtY = CASTLE_LIFT_STOPS[state.liftTargetIndex].y;
      const diff = tgtY - state.liftY;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), dt * 6.0);
      const prevY = state.liftY;
      state.liftY += step;
      cabinG.position.y = state.liftY;
      if (playerPos) {
        const { lx, lz } = castleSalamWorldToLocalXZ(playerPos.x, playerPos.z);
        if (Math.abs(lx - LIFT_LX) <= 1.22 && lz >= LIFT_LZ - 1.25 && lz <= LIFT_DOOR_Z + 0.10 && Math.abs((playerPos.y - 1.68) - prevY) <= 1.8) {
          playerPos.y += step;
        }
      }
      if (Math.abs(tgtY - state.liftY) <= 0.02) {
        state.liftY = tgtY;
        cabinG.position.y = tgtY;
        state.liftFloorIndex = state.liftTargetIndex;
        state.liftDirection = 0;
        state.liftPhase = 'opening';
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
    liftController,
    setQualityMode,
    setEnvironmentMap,
    setNightFactor,
    syncInteriorVisibility,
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
