import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const REPO_ROOT = '/Users/student/taltola-game';
const DATA_PATH = path.resolve(REPO_ROOT, 'src/data/khulna-world-data.json');

// Read original committed OSM dataset cleanly so re-running is 100% deterministic
const rawJson = execSync('git show HEAD:src/data/khulna-world-data.json', {
  cwd: REPO_ROOT,
  maxBuffer: 64 * 1024 * 1024,
}).toString('utf8');
const d = JSON.parse(rawJson);

const beforeRoads = d.roads.length;
const beforeChunks = Object.keys(d.chunks).length;
const beforeBldgs = Object.values(d.chunks).reduce((a, b) => a + b.length, 0);

const KEEP_T3_NAMES = new Set([
  'South Central Road',
  'Babu Khan Rd',
  'বাবু খান রোড',
  'Clay Road',
  'Shamsur Rahman Road',
  'Hazi Mohsin Rd',
  'Taltola Hospital Cross Rd',
  'Rupsha Ghat Road',
  'Tutpara Main Road',
  'Cemetry Road',
  'Ful Market Road',
  'Circuit House - Stadium Link Rd',
  'Boro Maath West Link (Fire Brigade Rd)',
  'Khulna Stadium North Ring Rd',
  'Khulna Stadium West Ring Rd',
  'Khulna Stadium SW Link Rd',
  'Shaheed Hadis Park North Rd',
  'Shaheed Hadis Park West Rd',
]);

const KEEP_HERO_T4_NAMES = new Set([
  'Altapole Lane',
  'Taltola Cross West Link',
  'Taltola Cross East Link',
  'Altapole East Side Lane',
  'Natun Bazar Launch Ghat Rd',
]);

function clipRoadSouth(road, maxZ = 766) {
  const clipped = [];
  for (let i = 0; i < road.p.length; i += 2) {
    const x = road.p[i];
    const z = Math.min(maxZ, road.p[i + 1]);
    // Skip consecutive duplicate endpoints created by clamping
    if (clipped.length >= 2) {
      const lx = clipped[clipped.length - 2];
      const lz = clipped[clipped.length - 1];
      if (Math.hypot(x - lx, z - lz) < 1.5 && i < road.p.length - 2) continue;
    }
    clipped.push(x, z);
  }
  return { ...road, p: clipped };
}

// 1) Strip 280+ narrow interior alleys & cut dangling southern roads past the Rupsha Express Highway
function trimWestOfClamp(road, minX = -765) {
  const out = [];
  for (let i = 0; i < road.p.length; i += 2) {
    if (road.p[i] < minX && road.p[i + 1] <= -980) continue;
    out.push(road.p[i], road.p[i + 1]);
  }
  return out.length >= 4 ? { ...road, p: out } : null;
}

const curatedRoads = [];
for (const r of d.roads) {
  if (!r.p || r.p.length < 4) continue;
  // Drop southern Khulna-Mongla road stub far outside the bridge/expressway ring
  if (r.n === 'Khulna - Mongla Road') continue;
  // Remove clamped OSM stubs inside Khulna New Market District where we build exact avenues
  if (r.n === 'Jessore Rd' && r.p[0] <= -790) continue;
  if (r.n === 'Khan Jahan Ali Road' && r.p[0] === -840) {
    const cleanKhan = r.p.filter((_, idx) => idx === 0 || idx === 1 ? false : true);
    curatedRoads.push({ ...r, p: [-840, -1012, ...r.p.slice(4)] });
    continue;
  }

  if (r.t <= 2) {
    if (r.n === 'Shipyard Road') {
      curatedRoads.push(clipRoadSouth(r, 764));
    } else if (r.n === 'Jessore Road' && r.p[r.p.length - 1] <= -990) {
      const trimmed = trimWestOfClamp(r, -770);
      if (trimmed) curatedRoads.push(clipRoadSouth(trimmed, 770));
    } else if (!r.n && r.t === 2 && r.p[0] === -840 && r.p[1] === -1000) {
      const trimmed = trimWestOfClamp(r, -730);
      if (trimmed) curatedRoads.push(clipRoadSouth(trimmed, 770));
    } else {
      curatedRoads.push(clipRoadSouth(r, 770));
    }
  } else if (r.t === 3 && KEEP_T3_NAMES.has(r.n)) {
    if (r.n === 'Tutpara Main Road') {
      // Stop Tutpara cleanly at the Rupsha Bridge Express Highway (never trail south to z=1260!)
      const minRoadZ = Math.min(...r.p.filter((_, i) => i % 2 === 1));
      if (minRoadZ > 750) continue;
      curatedRoads.push(clipRoadSouth(r, 768));
    } else {
      curatedRoads.push(clipRoadSouth(r, 768));
    }
  } else if (KEEP_HERO_T4_NAMES.has(r.n)) {
    curatedRoads.push(r);
  } else if (r.n === 'Mia Para Road' && r.p[1] < 80) {
    curatedRoads.push({ ...r, t: 3, p: r.p.slice(0, 6) });
  }
}

// 2) Add the complete Compact Khulna Ring Roads:
//    - Rupsha Bridge Express Highway (Red Brick Center Median, 2+2 lanes) -> Zero Point (-1140, 774)
//    - Zero Point -> Khulna University (Varsity) -> Gollamari -> Sonadanga -> Shib Bari -> Khulna New Market
//    - Clean interior cross-links connecting Royal More, Taltola & Satrasta
const NEW_MAIN_ROADS = [
  {
    t: 0,
    w: 18.0,
    brickMedian: true,
    n: 'Rupsha Bridge – Zero Point Express Highway',
    p: [986.5, 759.5, 760, 764, 420, 766, 0, 768, -420, 770, -820, 772, -1140, 774],
  },
  {
    t: 0,
    w: 15.0,
    brickMedian: true,
    n: 'Zero Point – Varsity – Gollamari Highway',
    p: [-1140, 774, -1125, 620, -1115, 495, -1090, 355, -1065, 225],
  },
  {
    t: 0,
    w: 14.2,
    brickMedian: true,
    n: 'Gollamari – Sonadanga M.A. Bari Road',
    p: [-1065, 225, -1085, 40, -1100, -140, -1110, -350, -1120, -565],
  },
  {
    t: 0,
    w: 13.8,
    brickMedian: true,
    n: 'Sonadanga – Shib Bari Link Avenue',
    p: [-1120, -565, -990, -670, -855, -765],
  },
  {
    t: 0,
    w: 13.0,
    n: 'KDA Avenue (Shanti Dham – Shib Bari More)',
    p: [-836, -520, -846, -640, -855, -765],
  },
  {
    t: 0,
    w: 13.0,
    n: 'Jessore Road (Shib Bari More – New Market)',
    p: [-855, -765, -870, -890, -885, -1012],
  },
  {
    t: 0,
    w: 12.2,
    n: 'Majid Sarani (Satrasta – Shib Bari More)',
    p: [-920, -292, -942, -430, -935, -565, -895, -675, -855, -765],
  },
  {
    t: 0,
    w: 12.0,
    n: 'Upper Jessore Road (Shib Bari – Dakbangla – Hadis Park)',
    p: [-855, -765, -768, -875, -677, -967, -516, -933, -384, -967],
  },
  {
    t: 1,
    w: 11.4,
    n: 'Sonadanga – New Market Bypass',
    p: [-1120, -565, -1075, -810, -964, -900, -964, -1012],
  },
  {
    t: 0,
    w: 12.4,
    n: 'New Market Road South (Gate 1 – SW Mor – Baitun Noor)',
    p: [-964, -1012, -885, -1012, -840, -1012, -810, -1012],
  },
  {
    t: 0,
    w: 12.2,
    n: 'KDA Approach Road (Khulna New Market West)',
    p: [-964, -1012, -964, -1090, -964, -1168],
  },
  {
    t: 1,
    w: 10.6,
    n: 'New Market – Boyra Link Road (Kacha Bazar North)',
    p: [-964, -1168, -885, -1168, -810, -1168],
  },
  {
    t: 0,
    w: 11.8,
    n: 'Upper Jessore Road (New Market East – Baitun Noor)',
    p: [-810, -1168, -810, -1090, -810, -1012],
  },
  {
    t: 1,
    w: 11.2,
    n: 'Gollamari – Nirala – Royal More Link Rd',
    p: [-1065, 225, -915, 75, -810, -110, -717, -292],
  },
  {
    t: 1,
    w: 11.0,
    n: 'Sonadanga – Satrasta More Link',
    p: [-1120, -565, -1020, -425, -920, -292],
  },
  {
    t: 1,
    w: 10.6,
    n: 'New Market Ring Road East',
    p: [-810, -1012, -765, -955, -677, -967],
  },
  {
    t: 2,
    w: 9.6,
    n: 'Taltola – Expressway Connector Rd',
    p: [64, 245, 42, 480, 0, 768],
  },
  {
    t: 2,
    w: 9.6,
    n: 'Gollamari – Tutpara – Taltola Cross Rd',
    p: [-1065, 225, -710, 265, -320, 275, 64, 245],
  },
];

const existingNames = new Set(curatedRoads.map((r) => r.n));
for (const nr of NEW_MAIN_ROADS) {
  if (!existingNames.has(nr.n)) {
    curatedRoads.push(nr);
  }
}
d.roads = curatedRoads;

// 3) Tight compact bounds: Stops at New Market (North), Zero Point (SW), and Bridge/East Rupsha (East)
d.meta.bounds = [-1220, 2060, -1210, 860];

// Helper segment distance
const roadSegs = [];
for (const r of d.roads) {
  for (let i = 0; i < r.p.length - 2; i += 2) {
    roadSegs.push([r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3], r.w || 8]);
  }
}

function pointToSegDistSq(x, z, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const l2 = vx * vx + vz * vz;
  const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / l2)) : 0;
  const dx = x - (ax + vx * t);
  const dz = z - (az + vz * t);
  return dx * dx + dz * dz;
}

function minRoadMargin(x, z) {
  let bestDist = Infinity;
  let bestMargin = Infinity;
  for (let i = 0; i < roadSegs.length; i++) {
    const [ax, az, bx, bz, w] = roadSegs[i];
    const d = Math.sqrt(pointToSegDistSq(x, z, ax, az, bx, bz));
    if (d < bestDist) bestDist = d;
    const m = d - w * 0.5;
    if (m < bestMargin) bestMargin = m;
  }
  return { bestDist, bestMargin };
}

// 4) Remove any small ponds that collide with the new Express Highway, Zero Point, Varsity, Gollamari or Sonadanga
const HIGHWAY_PROTECT_SEGS = [
  [-1160, 774, 1800, 758, 30], // Express Highway + Rupsha Bridge corridor
  [-1140, 774, -1065, 225, 28], // Zero Point -> Varsity -> Gollamari
  [-1065, 225, -1120, -565, 28], // Gollamari -> Sonadanga
  [-1120, -565, -855, -765, 28], // Sonadanga -> Shib Bari
  [-1120, -565, -885, -1015, 28], // Sonadanga -> New Market
  [64, 245, 0, 768, 22], // Taltola -> Expressway
  [-1065, 225, 64, 245, 22], // Gollamari -> Taltola
];

d.waters = d.waters.filter((w) => {
  if (w.k === 'river') return true;
  let cx = 0;
  let cz = 0;
  const n = w.p.length / 2;
  for (let i = 0; i < w.p.length; i += 2) {
    cx += w.p[i];
    cz += w.p[i + 1];
  }
  cx /= n;
  cz /= n;
  if (cz > 830 || cx < -1180) return false;
  for (const [ax, az, bx, bz, rad] of HIGHWAY_PROTECT_SEGS) {
    if (pointToSegDistSq(cx, cz, ax, az, bx, bz) < rad * rad) return false;
  }
  return true;
});

// 5) Clear Rupsha Bridge + West Climb + All Hero Landmarks from procedural buildings!
const BRIDGE_CLEAR_SEGS = [
  [930, 758, 1810, 758, 52],   // Full Khan Jahan Ali Bridge & West/East climb corridor (eliminates house in bridge!)
  [1045, 742, 1175, 733.6, 38], // Bridge ferry-side ramp connector
  [935, 621, 988, 760, 32],     // Shipyard - Bridge connector apron
];

const EXCLUDE_ZONES = [
  [-855, -765, 54],    // Shib Bari More
  [-885, -1082, 138],  // Khulna New Market 1:1 District + Baitun Noor Mosque + Eden Plaza + Kacha Bazar + Towers
  [-792, -485, 42],    // Khulna City Medical College Hospital
  [-978, -565, 34],    // BSN Petrol Pump Majid Sarani
  [982, 598, 34],      // BSN Petrol Pump Rupsha Approach
  [360, 732, 36],      // BSN Petrol Pump Rupsha Expressway
  [-1140, 774, 58],    // Zero Point Roundabout & Monument
  [-1162, 495, 76],    // Khulna University (Varsity) Gate & Adamya Bangla Campus
  [-1077.5, 290, 48],  // Gollamari Twin Steel Arch Bridge over Mayur Canal
  [-1065, 225, 54],    // Gollamari More
  [-1174, -565, 76],   // Sonadanga Bus Terminal
];

const [bMinX, bMaxX, bMinZ, bMaxZ] = d.meta.bounds;
const maxRoadEdgeDist = 34;
const nextChunks = {};

function addBuildingToChunk(mapObj, b) {
  const cx = Math.floor(b[0] / 180);
  const cz = Math.floor(b[1] / 180);
  const ck = `${cx},${cz}`;
  if (!mapObj[ck]) mapObj[ck] = [];
  mapObj[ck].push(b);
}

function expresswayCenterZ(bx) {
  return 768.0 - 0.0052 * bx;
}

function isPlacementValid(bx, bz, halfExtent = 8, allowExpresswaySetback = false) {
  if (bx < bMinX + 18 || bx > bMaxX - 18 || bz < bMinZ + 18 || bz > bMaxZ - 18) return false;
  if (bx > 1035 && bz > 520) return false; // Protect Rupsha Riverfront & East Bank Bridge
  const inExpresswayBelt = bx >= -1045 && bx <= 975 && Math.abs(bz - expresswayCenterZ(bx)) < 95;
  if (inExpresswayBelt) {
    const distFromExpr = Math.abs(bz - expresswayCenterZ(bx));
    if (distFromExpr < 52.0) return false; // Keep embankments, trees & lower fields open along Rupsha <-> Zero Point
  }
  for (const [ax, az, bx2, bz2, rad] of BRIDGE_CLEAR_SEGS) {
    if (pointToSegDistSq(bx, bz, ax, az, bx2, bz2) < (rad + halfExtent) ** 2) return false;
  }
  for (const [ex, ez, er] of EXCLUDE_ZONES) {
    if ((bx - ex) ** 2 + (bz - ez) ** 2 < (er + halfExtent) ** 2) return false;
  }
  const { bestMargin } = minRoadMargin(bx, bz);
  const maxDist = allowExpresswaySetback ? 82 : maxRoadEdgeDist;
  if (bestMargin < 6.0 || bestMargin > maxDist) return false;
  return true;
}

for (const list of Object.values(d.chunks)) {
  for (const item of list) {
    const [bx, bz, bw, bd] = item;
    if (!isPlacementValid(bx, bz, Math.max(bw, bd) * 0.45)) continue;
    if (bx >= -1045 && bx <= 975 && Math.abs(bz - expresswayCenterZ(bx)) < 95) {
      // Keep only very sparse countryside homesteads deep inside the highway basin
      if (((Math.abs(Math.round(bx * 0.17 + bz * 0.11)) % 4) !== 0)) continue;
    }
    addBuildingToChunk(nextChunks, item);
  }
}

// 6) Populate realistic high-detail avenue plots along Rupsha Express Highway, Zero Point,
//    Khulna University, Gollamari, Sonadanga, and New Market Boulevards where OSM had gaps!
let synthSeed = 424242;
function rnd() {
  synthSeed = (synthSeed * 1664525 + 1013904223) >>> 0;
  return synthSeed / 4294967296;
}

const SYNTH_CORRIDORS = [
  // Rupsha Express Highway: very sparse rural homesteads far back off the raised expressway (58-72m setback, ~145m apart!)
  [-990, 773, 885, 761, 145, 60.0, true],
  // Zero Point -> Varsity -> Gollamari -> Sonadanga -> New Market
  [-1136, 720, -1068, 265, 25, 20.5, false],
  [-1068, 175, -1118, -510, 24, 19.5, false],
  [-1115, -620, -900, -1000, 26, 19.5, false],
  [-1075, -595, -890, -740, 26, 19.0, false],
  // Gollamari -> Royal More
  [-1025, 190, -760, -245, 26, 17.5, false],
];

for (const [ax, az, bx, bz, stepM, offsetM, isExpresswayRural] of SYNTH_CORRIDORS) {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  const ux = dx / len;
  const uz = dz / len;
  const nx = -uz;
  const nz = ux;
  const count = Math.floor(len / stepM);
  for (let i = 1; i < count; i++) {
    const px = ax + ux * (i * stepM);
    const pz = az + uz * (i * stepM);
    for (const side of [-1, 1]) {
      if (rnd() < (isExpresswayRural ? 0.34 : 0.16)) continue; // very sparse rural cottages along expressway
      const extraOff = isExpresswayRural ? rnd() * 10.0 : rnd() * 3.5;
      const sx = px + nx * side * (offsetM + extraOff);
      const sz = pz + nz * side * (offsetM + extraOff);
      if (!isPlacementValid(sx, sz, 7.5, isExpresswayRural)) continue;
      // Avoid ponds/river
      let inWater = false;
      for (const w of d.waters) {
        let inside = false;
        for (let k = 0, j = w.p.length - 2; k < w.p.length; j = k, k += 2) {
          const xi = w.p[k], zi = w.p[k + 1], xj = w.p[j], zj = w.p[j + 1];
          if (((zi > sz) !== (zj > sz)) && (sx < ((xj - xi) * (sz - zi)) / (zj - zi + 1e-9) + xi)) inside = !inside;
        }
        if (inside) { inWater = true; break; }
      }
      if (inWater) continue;
      const bw = isExpresswayRural ? (8.5 + rnd() * 4.5) : (11.5 + rnd() * 6.5);
      const bd = isExpresswayRural ? (7.5 + rnd() * 3.5) : (9.5 + rnd() * 4.5);
      const rot = Math.atan2(dx, dz) + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      const floors = isExpresswayRural ? (1 + Math.floor(rnd() * 2)) : (2 + Math.floor(rnd() * 5));
      const style = Math.floor(rnd() * 5);
      addBuildingToChunk(nextChunks, [
        Math.round(sx * 10) / 10,
        Math.round(sz * 10) / 10,
        Math.round(bw * 10) / 10,
        Math.round(bd * 10) / 10,
        Math.round(rot * 1000) / 1000,
        floors,
        style,
      ]);
    }
  }
}

d.chunks = nextChunks;

// 7) Add ALL key Khulna Ring Landmarks (Zero Point, Khulna University, Gollamari, Sonadanga, Shib Bari, Hospital, New Market)
const EXTRA_LANDMARKS = [
  {
    id: 'khulna_new_market',
    n: '🛍️ Khulna New Market · খুলনা নিউ মার্কেট',
    bn: 'খুলনা নিউ মার্কেট, বায়তুন নূর মসজিদ ও আড়ং কমপ্লেক্স',
    c: 'hero',
    x: -885,
    z: -1082,
    spawnX: -885,
    spawnZ: -1011,
    lookX: -885,
    lookZ: -1082,
  },
  {
    id: 'shib_bari_more',
    n: '🏛️ Shib Bari More · শিববাড়ী মোড়',
    bn: 'শিববাড়ী মোড় চত্বর · কেডিএ এভিনিউ × যশোর রোড',
    c: 'hero',
    x: -855,
    z: -765,
    spawnX: -855,
    spawnZ: -718,
    lookX: -855,
    lookZ: -765,
  },
  {
    id: 'khulna_city_hospital',
    n: '🏥 Khulna City Hospital · খুলনা সিটি হাসপাতাল',
    bn: 'খুলনা সিটি মেডিকেল ও হাসপাতাল (কেডিএ এভিনিউ)',
    c: 'hero',
    x: -792,
    z: -485,
    spawnX: -832,
    spawnZ: -485,
    lookX: -792,
    lookZ: -485,
  },
  {
    id: 'sonadanga_terminal',
    n: '🚌 Sonadanga Bus Terminal · সোনাডাঙ্গা',
    bn: 'সোনাডাঙ্গা বাস টার্মিনাল ও মোড় (এম.এ. বারী রোড)',
    c: 'hero',
    x: -1165,
    z: -565,
    spawnX: -1115,
    spawnZ: -565,
    lookX: -1172,
    lookZ: -565,
  },
  {
    id: 'gollamari_more',
    n: '🌉 Gollamari More & Twin Arch Bridge · গল্লামারী মোড় ও ব্রিজ',
    bn: 'গল্লামারী মোড় ও ময়ূর নদের টুইন স্টিল আর্চ ব্রিজ',
    c: 'hero',
    x: -1077.5,
    z: 290,
    spawnX: -1065,
    spawnZ: 242,
    lookX: -1077.5,
    lookZ: 290,
  },
  {
    id: 'khulna_university',
    n: '🎓 Khulna University · খুলনা বিশ্ববিদ্যালয়',
    bn: 'খুলনা বিশ্ববিদ্যালয় (ভার্সিটি মেইন গেট · গল্লামারী–জিরো পয়েন্ট)',
    c: 'hero',
    x: -1162,
    z: 495,
    spawnX: -1112,
    spawnZ: 495,
    lookX: -1168,
    lookZ: 495,
  },
  {
    id: 'khulna_zero_point',
    n: '⭕ Khulna Zero Point · খুলনা জিরো পয়েন্ট',
    bn: 'জিরো পয়েন্ট চত্বর · রূপসা এক্সপ্রেসওয়ে সমাপ্তি',
    c: 'hero',
    x: -1140,
    z: 774,
    spawnX: -1088,
    spawnZ: 764,
    lookX: -1140,
    lookZ: 774,
  },
  {
    id: 'rupsha_expressway',
    n: '🛣️ Rupsha Brick-Median Expressway · রূপসা হাইওয়ে',
    bn: 'রূপসা সেতু → জিরো পয়েন্ট ৪-লেন ইটের মিডিয়ান এক্সপ্রেসওয়ে',
    c: 'hero',
    x: 360,
    z: 766,
    spawnX: 345,
    spawnZ: 772,
    lookX: 600,
    lookZ: 765,
  },
];

const existingLmIds = new Set(d.landmarks.map((l) => l.id));
for (const lm of EXTRA_LANDMARKS) {
  if (!existingLmIds.has(lm.id)) {
    d.landmarks.push(lm);
  } else {
    const idx = d.landmarks.findIndex((x) => x.id === lm.id);
    if (idx >= 0) d.landmarks[idx] = lm;
  }
}

fs.writeFileSync(DATA_PATH, JSON.stringify(d));

const afterRoads = d.roads.length;
const afterChunks = Object.keys(d.chunks).length;
const afterBldgs = Object.values(d.chunks).reduce((a, b) => a + b.length, 0);
console.log(JSON.stringify({
  before: { roads: beforeRoads, chunks: beforeChunks, buildings: beforeBldgs },
  after: {
    roads: afterRoads,
    chunks: afterChunks,
    buildings: afterBldgs,
    waters: d.waters.length,
    bounds: d.meta.bounds,
    landmarks: d.landmarks.length,
  },
}, null, 2));
