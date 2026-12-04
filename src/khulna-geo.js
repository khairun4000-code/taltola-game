export const KHULNA_ORIGIN_LAT = 22.807619;
export const KHULNA_ORIGIN_LON = 89.5692802;
export const METERS_PER_LAT = 110740.0;
export const METERS_PER_LON = 111320.0 * Math.cos((KHULNA_ORIGIN_LAT * Math.PI) / 180);

// Hero Building World Anchors:
// 1) 35 Haji Mohsin Rd (SK Arshan Alif Tower + Fakir Bari Lane) sits directly at world origin (0, 0..28)
export const HAJI_MOHSIN_OFFSET = { x: 0.0, y: 0.0, z: 0.0 };

// 2) 5-Story Taltola House (তালতলার বাসা) — compact Khulna layout right near Haji Mohsin Rd, Kaborkhana & Alia Madrasah!
export const TALTOLA_HOUSE_OFFSET = { x: 64.0, y: 0.0, z: 222.0 };

export function latLonToWorldXZ(lat, lon) {
  return {
    x: (lon - KHULNA_ORIGIN_LON) * METERS_PER_LON,
    z: (KHULNA_ORIGIN_LAT - lat) * METERS_PER_LAT,
  };
}

export function worldXZToLatLon(x, z) {
  return {
    lat: KHULNA_ORIGIN_LAT - z / METERS_PER_LAT,
    lon: KHULNA_ORIGIN_LON + x / METERS_PER_LON,
  };
}

export function clampToKhulnaBounds(pos, bounds) {
  const [minX, maxX, minZ, maxZ] = bounds;
  if (pos.x < minX + 4) pos.x = minX + 4;
  if (pos.x > maxX - 4) pos.x = maxX - 4;
  if (pos.z < minZ + 4) pos.z = minZ + 4;
  if (pos.z > maxZ - 4) pos.z = maxZ - 4;
}

// Depressed Khulna City Bypass (Rupsha Bridge <-> Zero Point) Lowland Farmland Basin ("জমিগুলো একটু নিচে")
export const EXPRESSWAY_BASIN = { minX: -1020, maxX: 970, minZ: 540, maxZ: 1060 };

const BASIN_PROTECT_SEGS = [
  // Express Highway (26m wide + outer curb/shoulder -> 14.8m flat crest, 26.5m toe)
  [-1140, 770, -820, 770, 14.8, 26.5],
  [-820, 770, 0, 768, 14.8, 26.5],
  [0, 768, 986.5, 759.5, 14.8, 26.5],
  // Taltola – Expressway Connector Rd
  [64, 245, 42, 480, 7.2, 16.0],
  [42, 480, 0, 768, 7.2, 16.0],
  // Tutpara Main Road branches crossing the basin
  [-298, 690, -309, 758, 5.2, 13.5],
  [-309, 758, -323, 768, 5.2, 13.5],
  [18, 535, 38, 691, 5.2, 13.5],
  [38, 691, 60, 768, 5.2, 13.5],
  [799, 768, 843, 714, 5.2, 13.5],
  [843, 714, 938.6, 677.4, 5.2, 13.5],
  // Shipyard / Rupsha West Approach corridor on far east of basin
  [938.6, 677.4, 986.5, 759.5, 8.0, 18.0],
  [860, 580, 990, 645, 9.5, 20.0],
];

function _segDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const l2 = vx * vx + vz * vz;
  const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2)) : 0;
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

function _smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Returns deterministic terrain elevation offset (0.0m along raised highways/city, smoothly sloping
 * down concrete/grassy highway embankments to -1.65m across low roadside agricultural fields/jomi).
 */
export function getExpresswayTerrainY(x, z) {
  const B = EXPRESSWAY_BASIN;
  if (x <= B.minX || x >= B.maxX || z <= B.minZ || z >= B.maxZ) return 0.0;

  // Seamless perimeter ramp so basin stitches cleanly into 0.0 city landmass
  const edgeX = Math.min(_smoothstep(B.minX, B.minX + 46, x), _smoothstep(B.maxX, B.maxX - 46, x));
  const edgeZ = Math.min(_smoothstep(B.minZ, B.minZ + 48, z), _smoothstep(B.maxZ, B.maxZ - 48, z));
  let factor = Math.min(edgeX, edgeZ);
  if (factor <= 0.001) return 0.0;

  // Keep BSN Petrol Pump Expressway apron (360, 732) flush & raised with highway
  const dPump = Math.hypot(x - 360, z - 732);
  if (dPump < 38) {
    factor *= _smoothstep(26, 38, dPump);
  }

  for (let i = 0; i < BASIN_PROTECT_SEGS.length; i++) {
    const [ax, az, bx, bz, flatR, toeR] = BASIN_PROTECT_SEGS[i];
    const d = _segDist(x, z, ax, az, bx, bz);
    if (d <= flatR) return 0.0;
    if (d < toeR) {
      factor *= _smoothstep(flatR, toeR, d);
    }
  }

  // Subtle natural Bengal agricultural field micro-undulation (-1.65m ± 0.10m)
  const undul = 0.08 * Math.sin(x * 0.025 + z * 0.017) + 0.05 * Math.cos(x * 0.052 - z * 0.041);
  return factor * (-1.65 + undul);
}
