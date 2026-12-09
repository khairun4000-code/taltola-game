import * as THREE from 'three';
import { box, cylinder, rodBetween, worldUV } from './scene-utils.js';
import { attachDerivedPBRMaps } from './aaa-shaders.js';
import { createHotelRoyalPhysicsEngine } from './hotel-royal-physics.js';
import {
  upgradeVerticalPhotoTextures,
  buildGrandPodiumStaircaseAndLift,
  buildTowerCoreStairsAndWorkingLifts,
} from './hotel-royal-vertical.js';
import {
  setActiveHotelRoyalPhysics,
  getFurnitureTextures,
  upgradeFurniturePhotoTextures,
  createLushPottedPalm,
  createPleatedWaveCurtain,
  createCatenaryBanquetSwag,
  createPedestalOscillatingFan,
  createTableLamp,
  createLuxuryHotelBed,
  createTwinRoomBedPair,
  createCarvedDiningChair,
  createLuxuryDiningTableSet,
  createSapphireBuffetCounter,
  createConferenceBoardroomSet,
  createBanquetTableCluster,
  createChesterfieldSofa,
  createSuiteFloralLoungeSet,
  createTorchiereFloorLamp,
  createSmartTVConsole,
  createExecutiveStudyDesk,
  createWardrobeAndMinibar,
  createModernBathroom,
  createBellhopLuggageCart,
  createVelvetRopeStanchions,
  createWorldClocksAndForexBoard,
  createCrystalLobbyChandelier,
  createBakeryCoffeeBar,
  createBanquetVIPStage,
  createHousekeepingTrolley,
  createCorridorSafetyKit,
  createHotelFitnessGymKit,
  createSkyLoungeBarAndStools,
  createFramedHeritageArtwork,
  createWainscotPanelFrame,
  createFramedHotelDoorway,
  createGrandPianoSet,
  createSaladAndDessertIsland,
  createCarvedJaliDividerScreen,
  createDutyFreeBoutiqueAndATM,
  createWindowReadingNook,
  createLobbyCenterpieceFloralTable,
  createInternationalConciergeDesk,
  createLiveShowCookingStation,
  createRoyalSpaAndSalonSuite,
  createExecutiveBusinessCenter,
  createHotelPrayerRoomKit,
  createVIPBilliardsAndClubLounge,
  createBalconyResortSeatingSet,
  createInteractiveLobbyDirectoryKiosk,
  getRoofRealMats,
  upgradeRoofRealPhotoTextures,
  addRoofDrainAndPatina,
  addRoofDampPatch,
  addIP65BulkheadLamp,
  createRealisticTerraceSkylight,
  createCommercialACCondenserBank,
  createCommercialHVACChillerBank,
  createRooftopWaterTankBank,
  createRealisticTelecomSite,
  createRealisticSolarPanelArray,
  createRealisticTerracePatioSet,
  createRealisticBBQCart,
  createRealisticTerraceShadeCanopy,
  createRealisticTerracottaPotPlant,
  createRealisticConcreteBench,
  createSteelOutdoorBin,
  createSteelRoofCatLadder,
} from './hotel-royal-furniture.js';

/**
 * HOTEL ROYAL INTERNATIONAL, KHULNA — PHOTOREALISTIC 2026 STANDALONE WALKABLE 3D MODEL
 * (A-33 KDA Avenue / Khan Jahan Ali Road, Royal Mor, Khulna · Est. 1986)
 *
 * Upgraded v3 Edition:
 *  - Dedicated modular high-detail 3D furniture library (`hotel-royal-furniture.js`):
 *    sculpted beveled luxury beds with quilted duvets, bed runners, plump pillows & lamps,
 *    zero-Z-fighting carved oval-back dining chairs, turned pedestal tables with tableware,
 *    4K Hotel Smart TV media consoles, tufted Chesterfield sofas, executive desks & glass-shower bathrooms.
 *  - Spacious 10-Story Rear Tower (22m × 18m footprint) laid out with 2–3 full-sized rentable
 *    hotel flats/suites per floor along a wide central corridor, seamlessly connected to the
 *    3-story curved podium via walkable archways on Floors 1–3.
 *  - ZERO unrealistic rooftop trees & full layered PBR textures with subtle tropical patina.
 */

function seeded(seed = 1986) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function addRotBox(parent, size, pos, mat, rotY = 0, opts = {}) {
  const mesh = box(parent, size, pos, mat, opts);
  if (rotY) mesh.rotation.y = rotY;
  return mesh;
}

// Front-half semicircular disc covering strictly z >= 0 (never extends backward across the rear stairwell atrium!)
function addFrontHalfDisc(parent, radius, height, y, mat, segs = 36, opts = {}) {
  const geo = new THREE.CylinderGeometry(radius, radius, height, segs, 1, false, -Math.PI * 0.5, Math.PI);
  if (opts.uvScale ?? mat?.userData?.uvScale) {
    worldUV(geo, opts.uvScale ?? mat.userData.uvScale);
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, y, 0);
  mesh.castShadow = opts.castShadow ?? false;
  mesh.receiveShadow = opts.receiveShadow ?? true;
  parent.add(mesh);
  return mesh;
}

/* ============================================================================
 * PHOTOREALISTIC PROCEDURAL PBR TEXTURES (WITH SUBTLE REALISTIC WEATHERING)
 * ========================================================================== */

function makePanelizedConcreteTex(baseHex = '#ddd2bc', seedVal = 301) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 65; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const r = 24 + rnd() * 64;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const light = rnd() > 0.48;
    g.addColorStop(0, light ? 'rgba(255,252,244,0.065)' : 'rgba(72,62,48,0.055)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 8500; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(54,46,36,0.048)';
    ctx.fillRect(rnd() * 512, rnd() * 512, 1.5 + rnd() * 2.0, 1.5 + rnd() * 2.0);
  }
  const topWash = ctx.createLinearGradient(0, 0, 0, 48);
  topWash.addColorStop(0, 'rgba(52,46,38,0.10)');
  topWash.addColorStop(1, 'rgba(52,46,38,0)');
  ctx.fillStyle = topWash;
  ctx.fillRect(0, 0, 512, 48);

  const botWash = ctx.createLinearGradient(0, 464, 0, 512);
  botWash.addColorStop(0, 'rgba(52,46,38,0)');
  botWash.addColorStop(1, 'rgba(52,46,38,0.09)');
  ctx.fillStyle = botWash;
  ctx.fillRect(0, 464, 512, 48);

  // Subtle architectural ACP/plaster joint lines (NO heavy dark vertical bars!)
  for (let x = 0; x < 512; x += 170) {
    ctx.fillStyle = 'rgba(68,58,46,0.12)';
    ctx.fillRect(x, 0, 1.5, 512);
  }
  for (let y = 0; y < 512; y += 170) {
    ctx.fillStyle = 'rgba(68,58,46,0.14)';
    ctx.fillRect(0, y, 512, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeCorridorWallpaperTex(baseHex = '#e6decb', seedVal = 707) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  // Subtle luxury 5-star woven silk-linen alternating tonal vertical bands
  for (let x = 0; x < 512; x += 128) {
    ctx.fillStyle = 'rgba(136,120,96,0.08)';
    ctx.fillRect(x, 0, 64, 512);
    ctx.fillStyle = 'rgba(255,252,244,0.06)';
    ctx.fillRect(x + 64, 0, 64, 512);
  }
  // Fine cross-woven raw silk slub fibers (horizontal & vertical)
  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,252,245,0.075)' : 'rgba(128,112,88,0.065)';
    ctx.fillRect(0, y, 512, 1.4);
  }
  for (let x = 0; x < 512; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,252,245,0.055)' : 'rgba(122,108,86,0.05)';
    ctx.fillRect(x, 0, 1.5, 512);
  }
  for (let i = 0; i < 4800; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,253,248,0.07)' : 'rgba(116,102,82,0.06)';
    ctx.fillRect(rnd() * 512, rnd() * 512, 1.5 + rnd() * 8, 1.2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeGypsumPlasterTex(baseHex = '#eee9df', seedVal = 719) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 80; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const r = 20 + rnd() * 54;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rnd() > 0.5 ? 'rgba(255,254,250,0.08)' : 'rgba(136,126,110,0.07)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 7200; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,254,250,0.07)' : 'rgba(128,118,104,0.055)';
    ctx.fillRect(rnd() * 512, rnd() * 512, 1.4 + rnd() * 2.2, 1.4 + rnd() * 2.2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function addCorridorWallSegment(parent, mats, x0, x1, y, h, z, thick = 0.20, chairH = 1.05) {
  const w = x1 - x0;
  if (w < 0.05) return;
  const cx = (x0 + x1) * 0.5;
  // Main textured woven silk-linen hotel corridor wall
  box(parent, [w, h, thick], [cx, y + h * 0.5, z], mats.whiteWall);
  // Continuous mahogany baseboard skirting + slim satin-gold inlay bead
  box(parent, [w, 0.13, thick + 0.036], [cx, y + 0.065, z], mats.mahogany);
  box(parent, [w, 0.015, thick + 0.042], [cx, y + 0.136, z], mats.goldTrim);
  // Sculpted mahogany waist chair rail framed by top & bottom satin-gold accent beads
  box(parent, [w, 0.13, thick + 0.042], [cx, y + chairH, z], mats.mahogany);
  box(parent, [w, 0.014, thick + 0.048], [cx, y + chairH + 0.072, z], mats.goldTrim);
  box(parent, [w, 0.014, thick + 0.048], [cx, y + chairH - 0.072, z], mats.goldTrim);
  // Continuous stepped plaster crown cornice + slim mahogany frieze lip at ceiling line
  box(parent, [w, 0.095, thick + 0.052], [cx, y + h - 0.048, z], mats.crispWhite);
  box(parent, [w, 0.024, thick + 0.036], [cx, y + h - 0.106, z], mats.mahogany);
}

function makeTowerPlasterTex(baseHex = '#c5b7a2', seedVal = 409) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 80; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const r = 20 + rnd() * 58;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, rnd() > 0.5 ? 'rgba(255,252,246,0.06)' : 'rgba(52,46,38,0.055)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 8500; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(32,28,22,0.05)';
    ctx.fillRect(rnd() * 512, rnd() * 512, 1.5 + rnd() * 2, 1.5 + rnd() * 2);
  }
  for (let y = 0; y < 512; y += 128) {
    ctx.fillStyle = 'rgba(42,36,30,0.22)';
    ctx.fillRect(0, y, 512, 2);
    const wg = ctx.createLinearGradient(0, y + 2, 0, y + 24);
    wg.addColorStop(0, 'rgba(48,44,38,0.09)');
    wg.addColorStop(1, 'rgba(48,44,38,0)');
    ctx.fillStyle = wg;
    ctx.fillRect(0, y + 2, 512, 22);
  }
  for (let x = 0; x < 512; x += 128) {
    ctx.fillStyle = 'rgba(42,36,30,0.12)';
    ctx.fillRect(x, 0, 1.5, 512);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeWoodGrainTex(baseHex = '#864a24', darkHex = '#4e2610', seedVal = 515) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 160; i++) {
    const y0 = rnd() * 512;
    ctx.strokeStyle = rnd() > 0.35 ? darkHex : 'rgba(235,188,132,0.16)';
    ctx.globalAlpha = 0.08 + rnd() * 0.16;
    ctx.lineWidth = 1 + rnd() * 2.5;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(170, y0 + (rnd() - 0.5) * 26, 340, y0 + (rnd() - 0.5) * 26, 512, y0 + (rnd() - 0.5) * 14);
    ctx.stroke();
  }
  ctx.globalAlpha = 1.0;
  ctx.fillStyle = 'rgba(20,10,4,0.22)';
  for (let y = 0; y < 512; y += 128) {
    ctx.fillRect(0, y, 512, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeGraniteTex(baseHex = '#191c22', seedVal = 612) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const v = rnd();
    ctx.fillStyle = v > 0.82
      ? 'rgba(195,205,220,0.22)'
      : (v > 0.45 ? 'rgba(95,105,118,0.24)' : 'rgba(8,10,14,0.38)');
    ctx.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2.2, 1 + rnd() * 2.2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = 8;
  return tex;
}

function makeFabricTex(baseHex = '#d4b270', mode = 'velvet', seedVal = 711) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  if (mode === 'velvet') {
    const step = 32;
    ctx.strokeStyle = 'rgba(72,48,16,0.22)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 256; y += step) {
      for (let x = 0; x < 256; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x + step, y + step);
        ctx.moveTo(x + step, y); ctx.lineTo(x, y + step);
        ctx.stroke();
        ctx.fillStyle = 'rgba(54,34,10,0.32)';
        ctx.beginPath(); ctx.arc(x + step * 0.5, y + step * 0.5, 2.2, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (mode === 'curtain') {
    for (let x = 0; x < 256; x += 24) {
      const g = ctx.createLinearGradient(x, 0, x + 24, 0);
      g.addColorStop(0, 'rgba(0,0,0,0.22)');
      g.addColorStop(0.5, 'rgba(255,245,235,0.08)');
      g.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 24, 256);
    }
  } else {
    for (let i = 0; i < 5000; i++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(rnd() * 256, rnd() * 256, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function makeBlackACPPanelTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0d1017';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 128) {
    for (let x = 0; x < 512; x += 128) {
      const g = ctx.createLinearGradient(x, y, x + 128, y + 128);
      g.addColorStop(0, 'rgba(255,255,255,0.035)');
      g.addColorStop(1, 'rgba(0,0,0,0.08)');
      ctx.fillStyle = g;
      ctx.fillRect(x + 2, y + 2, 124, 124);
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1, y + 1, 126, 126);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeRoofTileTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(8842);
  ctx.fillStyle = '#9ca0a4';
  ctx.fillRect(0, 0, 512, 512);
  const step = 64;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const tone = 160 + Math.floor((rnd() - 0.5) * 18);
      ctx.fillStyle = `rgb(${tone}, ${tone - 1}, ${tone - 4})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }
  for (let i = 0; i < 5500; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(42,38,34,0.06)';
    ctx.fillRect(rnd() * 512, rnd() * 512, 2, 2);
  }
  ctx.strokeStyle = 'rgba(68,64,58,0.42)';
  ctx.lineWidth = 2.5;
  for (let p = 0; p < 512; p += step) {
    ctx.beginPath();
    ctx.moveTo(p, 0); ctx.lineTo(p, 512);
    ctx.moveTo(0, p); ctx.lineTo(512, p);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = 8;
  return tex;
}

function makeMarbleTileTex(baseHex = '#f5f1e8', groutHex = '#cfc7b8', seedVal = 402) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 128) {
    for (let x = 0; x < 512; x += 128) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(175,160,136,0.05)';
      ctx.fillRect(x, y, 128, 128);
    }
  }
  for (let i = 0; i < 36; i++) {
    ctx.strokeStyle = rnd() > 0.4 ? 'rgba(178, 162, 138, 0.22)' : 'rgba(208, 192, 162, 0.18)';
    ctx.lineWidth = 0.8 + rnd() * 2.2;
    ctx.beginPath();
    const x0 = rnd() * 512;
    const y0 = rnd() * 512;
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 + 80, y0 + (rnd() - 0.5) * 95, x0 + 160, y0 + (rnd() - 0.5) * 95, x0 + 250, y0 + (rnd() - 0.5) * 65);
    ctx.stroke();
  }
  ctx.strokeStyle = groutHex;
  ctx.lineWidth = 2;
  for (let p = 0; p < 512; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 0); ctx.lineTo(p, 512);
    ctx.moveTo(0, p); ctx.lineTo(512, p);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function make3DGeometricReliefTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f2efe9';
  ctx.fillRect(0, 0, 256, 256);
  const step = 32;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const cx = x + step * 0.5;
      const cy = y + step * 0.5;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx, y); ctx.lineTo(x + step, cy); ctx.lineTo(cx, cy); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#dad3c7';
      ctx.beginPath();
      ctx.moveTo(x + step, cy); ctx.lineTo(cx, y + step); ctx.lineTo(cx, cy); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e8e3da';
      ctx.beginPath();
      ctx.moveTo(x, cy); ctx.lineTo(cx, y); ctx.lineTo(cx, cy); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#cbc3b6';
      ctx.beginPath();
      ctx.moveTo(x, cy); ctx.lineTo(cx, y + step); ctx.lineTo(cx, cy); ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2.5);
  tex.anisotropy = 8;
  return tex;
}

function makeStoneWallTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(9912);
  ctx.fillStyle = '#3d4248';
  ctx.fillRect(0, 0, 512, 512);
  const rows = 16;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rnd() * 40;
    while (x < 512) {
      const w = 48 + rnd() * 72;
      const v = 98 + Math.floor(rnd() * 74);
      const warm = Math.floor(rnd() * 10);
      ctx.fillStyle = `rgb(${v + warm},${v + 2},${v + 4})`;
      ctx.fillRect(x + 2, r * rh + 2, w - 4, rh - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + 2, r * rh + 2, w - 4, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(x + 2, (r + 1) * rh - 4, w - 4, 2);
      x += w;
    }
  }
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(rnd() * 512, rnd() * 512, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeBlueMosaicTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(3301);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 256);
  const cols = ['#0284c7', '#0369a1', '#38bdf8', '#0ea5e9', '#1d4ed8', '#7dd3fc'];
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = cols[Math.floor(rnd() * cols.length)];
      ctx.fillRect(x + 1.5, y + 1.5, 13, 13);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function makePaverDrivewayTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(5101);
  ctx.fillStyle = '#57534e';
  ctx.fillRect(0, 0, 512, 512);
  const step = 32;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const isRed = ((x / step) + (y / step)) % 2 === 0;
      if (isRed) {
        const R = 162 + Math.floor(rnd() * 24);
        ctx.fillStyle = `rgb(${R}, 74, 62)`;
      } else {
        const g = 142 + Math.floor(rnd() * 24);
        ctx.fillStyle = `rgb(${g}, ${g - 1}, ${g - 2})`;
      }
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + 2, y + 2, step - 4, 2);
    }
  }
  for (let i = 0; i < 6000; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(214,204,188,0.08)' : 'rgba(32,28,24,0.07)';
    ctx.fillRect(rnd() * 512, rnd() * 512, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeHammeredGoldTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(7979);
  ctx.fillStyle = '#c49635';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const r = 6 + rnd() * 14;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, rnd() > 0.4 ? '#fce07a' : '#8a6214');
    g.addColorStop(1, 'rgba(196,150,53,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function makeTigerJaaliTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8f4ec';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 18;
  ctx.strokeRect(10, 10, 492, 492);
  ctx.lineWidth = 10;
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(ang) * 140, 256 + Math.sin(ang) * 140);
    ctx.lineTo(256 + Math.cos(ang) * 260, 256 + Math.sin(ang) * 260);
    ctx.stroke();
  }
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(256, 256, 155, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath(); ctx.arc(146, 138, 42, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(366, 138, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f8f4ec';
  ctx.beginPath(); ctx.ellipse(256, 305, 62, 46, 0, 0, Math.PI * 2); ctx.fill();
  for (const [sx, sy, rw, rh, rot] of [
    [176, 210, 36, 12, 0.3], [336, 210, 36, 12, -0.3],
    [164, 258, 42, 12, 0.1], [348, 258, 42, 12, -0.1],
    [256, 152, 16, 48, 0], [220, 162, 14, 38, -0.25], [292, 162, 14, 38, 0.25],
  ]) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);
    ctx.fillRect(-rw * 0.5, -rh * 0.5, rw, rh);
    ctx.restore();
  }
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.moveTo(234, 286); ctx.lineTo(278, 286); ctx.lineTo(256, 314); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath(); ctx.ellipse(205, 232, 18, 10, 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(307, 232, 18, 10, -0.18, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeElevatorDoorTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#9ca3af');
  g.addColorStop(0.5, '#e5e7eb');
  g.addColorStop(1, '#9ca3af');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = '#374151';
  ctx.fillRect(126, 0, 4, 512);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    ctx.moveTo(128, 512);
    ctx.quadraticCurveTo(40 + i * 16, 260 - i * 12, (i % 2 === 0 ? 10 : 246), 60 + i * 24);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBlackCanopyHotelRoyalTex() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#090b10';
  ctx.fillRect(0, 0, 1024, 192);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 1016, 184);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 94px "Manrope", "Arial Black", sans-serif';
  ctx.shadowColor = '#ef4444';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ef4444';
  ctx.fillText('HOTEL ROYAL', 512, 98);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeText('HOTEL ROYAL', 512, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeCurvedRimBannerTex() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 1024, 96);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 42px "Manrope", "Segoe UI", sans-serif';
  ctx.fillStyle = '#292524';
  ctx.fillText('HOTEL ROYAL INTERNATIONAL LIMITED', 515, 52);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('HOTEL ROYAL INTERNATIONAL LIMITED', 512, 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeVerticalGoldHotelRoyalTex() {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 896;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#eae5da';
  ctx.fillRect(0, 0, 192, 896);
  ctx.strokeStyle = 'rgba(92,82,68,0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 184, 888);
  const letters = ['H', 'O', 'T', 'E', 'L', ' ', 'R', 'O', 'Y', 'A', 'L'];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 68px "Manrope", "Segoe UI", sans-serif';
  const step = 800 / letters.length;
  for (let i = 0; i < letters.length; i++) {
    if (letters[i] === ' ') continue;
    const y = 52 + (i + 0.5) * step;
    ctx.fillStyle = '#6b1d14';
    ctx.fillText(letters[i], 100, y + 4);
    ctx.fillStyle = '#f5b82e';
    ctx.fillText(letters[i], 96, y);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeSignPlateTex(text, sub = '', bg = '#1e293b', fg = '#facc15') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 144;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 144);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 132);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 42px "Manrope", "Noto Sans Bengali", sans-serif';
  ctx.fillText(text, 256, sub ? 54 : 72, 470);
  if (sub) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 22px "Manrope", sans-serif';
    ctx.fillText(sub, 256, 106, 470);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ============================================================================
 * REUSABLE ROOM & ARCHITECTURE HELPERS (POWERED BY MODULAR 3D FURNITURE)
 * ========================================================================== */

let _sharedFanRotorGeo = null;
let _activeSpinFans = null;
let _activeDoorSystem = null;
let _activeColliders = null;

function pushRoyalCol(y, x0, x1, z0, z1) {
  if (!_activeColliders) return;
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minZ = Math.min(z0, z1);
  const maxZ = Math.max(z0, z1);
  if (maxX - minX < 0.02 || maxZ - minZ < 0.02) return;
  _activeColliders.push([y, minX, maxX, minZ, maxZ]);
}

function pushModernBathroomCols(y, bx, bz) {
  // Rear wall, East wall, West wall, and Front piers leaving open bathroom doorway at `[bx - 0.36, bx + 0.48]`
  pushRoyalCol(y, bx - 1.14, bx + 1.14, bz - 0.98, bz - 0.84);
  pushRoyalCol(y, bx + 1.04, bx + 1.16, bz - 0.96, bz + 0.96);
  pushRoyalCol(y, bx - 1.16, bx - 1.04, bz - 0.96, bz + 0.96);
  pushRoyalCol(y, bx - 1.14, bx - 0.38, bz + 0.84, bz + 0.96);
  pushRoyalCol(y, bx + 0.50, bx + 1.14, bz + 0.84, bz + 0.96);
}

function getSharedFanRotorGeo() {
  if (_sharedFanRotorGeo) return _sharedFanRotorGeo;
  const g = new THREE.Group();
  cylinder(g, 0.14, 0.14, 0.08, [0, 0, 0], new THREE.MeshBasicMaterial(), 12);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    addRotBox(g, [0.56, 0.016, 0.11], [Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38], new THREE.MeshBasicMaterial(), -a);
  }
  g.updateMatrixWorld(true);
  const pos = [];
  const nrm = [];
  const uvs = [];
  g.traverse((m) => {
    if (!m.isMesh) return;
    const geom = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    geom.applyMatrix4(m.matrixWorld);
    const p = geom.attributes.position;
    const n = geom.attributes.normal;
    const u = geom.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nrm.push(n ? n.getX(i) : 0, n ? n.getY(i) : 1, n ? n.getZ(i) : 0);
      uvs.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
    }
  });
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  _sharedFanRotorGeo = merged;
  return _sharedFanRotorGeo;
}

function addCeilingFan(parent, mats, x, y, z) {
  cylinder(parent, 0.06, 0.08, 0.08, [x, y - 0.04, z], mats.whiteWall, 10);
  cylinder(parent, 0.02, 0.02, 0.34, [x, y - 0.21, z], mats.chrome, 8);
  const rotor = new THREE.Mesh(getSharedFanRotorGeo(), mats.crispWhite);
  rotor.position.set(x, y - 0.40, z);
  rotor.userData.noMerge = true;
  parent.add(rotor);
  if (_activeSpinFans) _activeSpinFans.push(rotor);
}

function placeSofa(parent, mats, x, y, z, length = 3.2, rotY = 0, useDarkLeather = false) {
  const s = createChesterfieldSofa(mats, length, useDarkLeather);
  s.position.set(x, y, z);
  s.rotation.y = rotY;
  parent.add(s);
}

function addIndoorPottedPlant(parent, mats, x, y, z, scale = 1.0, seedOffset = 0) {
  const palm = createLushPottedPalm(mats, scale, seedOffset);
  palm.position.set(x, y, z);
  parent.add(palm);
}

function makeLobbyReceptionWallTex() {
  // Exact 1:1 Canary-Yellow, Crisp-White Mountain-Peak, Lavender & Crimson Geometric Feature Wall behind Reception (step_32_shot_1.png!)
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  // Mint-cream outer wall background
  ctx.fillStyle = '#dde6d5';
  ctx.fillRect(0, 0, 1024, 512);
  // Central canary-yellow upper panel (`x = 240..690`)
  ctx.fillStyle = '#facc15';
  ctx.fillRect(240, 0, 450, 360);
  // Crisp white triangular mountain-peak panel rising into the yellow field!
  ctx.fillStyle = '#f4f4f0';
  ctx.beginPath();
  ctx.moveTo(240, 512);
  ctx.lineTo(240, 295);
  ctx.lineTo(505, 118);
  ctx.lineTo(690, 255);
  ctx.lineTo(690, 512);
  ctx.closePath();
  ctx.fill();
  // Subtle silver architectural panel seam lines on the white & yellow wall
  ctx.strokeStyle = 'rgba(71,85,105,0.35)';
  ctx.lineWidth = 3;
  for (const sx of [365, 505, 625]) {
    ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, 512); ctx.stroke();
  }
  // Right-side crimson office doorway accent + diagonal lavender-lilac lower wall (`step_32_shot_1.png`!)
  ctx.fillStyle = '#be123c';
  ctx.fillRect(760, 140, 86, 210);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(816, 168, 18, 42);
  ctx.fillStyle = '#c4b5fd';
  ctx.beginPath();
  ctx.moveTo(745, 512);
  ctx.lineTo(745, 255);
  ctx.lineTo(1024, 395);
  ctx.lineTo(1024, 512);
  ctx.closePath();
  ctx.fill();
  // Framed portrait plaque + HOTEL ROYAL INTERNATIONAL brass crest on left
  ctx.fillStyle = '#451a03';
  ctx.fillRect(706, 148, 42, 58);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(712, 154, 30, 46);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 32px "Manrope", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOTEL ROYAL', 475, 66);
  ctx.font = '700 17px "Manrope", sans-serif';
  ctx.fillText('INTERNATIONAL LTD. · EST. 1986', 475, 96);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function placeDiningSet(parent, mats, x, y, z, rotY = 0) {
  const d = createLuxuryDiningTableSet(mats);
  d.position.set(x, y, z);
  d.rotation.y = rotY;
  parent.add(d);
}

/**
 * Spacious Luxury Hotel Flat / Guest Suite built with modular high-detail 3D furniture!
 */
function addSpaciousHotelFlat(parent, mats, x0, y, z0, roomW, roomD, roomNum = '303', options = {}) {
  const {
    subtitle = 'SIGNATURE COUPLE · MODHUMOTI',
    mode = 'couple', // 'couple' | 'twin' | 'family'
    doorFaceZ = -1,
    includeSecondSingleBed = false,
    includeLoungeSofa = false,
    ceilingH = 3.30,
    doorX = null,
    doorWallZ = null,
  } = options;
  const ft = getFurnitureTextures();
  const cx = x0 + roomW * 0.5;
  const cz = z0 + roomD * 0.5;
  const eastX = x0 + roomW - 0.16;
  const winZ = z0 + roomD - 0.22;
  const dSign = doorFaceZ < 0 ? 1 : -1;
  const actualDoorX = doorX ?? cx;
  const actualDoorZ = doorWallZ ?? (doorFaceZ < 0 ? (z0 - 0.15) : (z0 + roomD + 0.15));

  // Warm Satin Wallpaper Lining on Left, East & Corridor-Facing Room Walls + Mahogany Skirting + ArchViz Wall AO!
  box(parent, [0.03, ceilingH - 0.08, roomD - 0.12], [x0 + 0.02, y + ceilingH * 0.5, cz], ft.wallpaperMat);
  box(parent, [0.03, ceilingH - 0.08, roomD - 0.12], [x0 + roomW - 0.02, y + ceilingH * 0.5, cz], ft.wallpaperMat);
  box(parent, [0.045, 0.11, roomD - 0.10], [x0 + 0.03, y + 0.055, cz], mats.mahogany);
  box(parent, [0.045, 0.11, roomD - 0.10], [x0 + roomW - 0.03, y + 0.055, cz], mats.mahogany);

  // Subtle Top & Bottom Corner Ambient Occlusion Gradients along Side Walls
  for (const [wxAo, ryAo] of [[x0 + 0.038, Math.PI * 0.5], [x0 + roomW - 0.038, -Math.PI * 0.5]]) {
    const topAo = new THREE.Mesh(new THREE.PlaneGeometry(roomD - 0.16, 0.34), ft.wallTopAoMat);
    topAo.position.set(wxAo, y + ceilingH - 0.22, cz);
    topAo.rotation.y = ryAo;
    parent.add(topAo);
    const botAo = new THREE.Mesh(new THREE.PlaneGeometry(roomD - 0.16, 0.26), ft.wallBotAoMat);
    botAo.position.set(wxAo, y + 0.24, cz);
    botAo.rotation.y = ryAo;
    parent.add(botAo);
  }

  // Inside Satin Wallpaper & Skirting on the Corridor-Side Room Wall + Solid Doorway Transom Header (`y = 2.28..ceilingH`)!
  const inWallZ = actualDoorZ + dSign * 0.115;
  const leftSpan = (actualDoorX - 0.90) - (x0 + 0.04);
  if (leftSpan > 0.12) {
    const lxMid = (x0 + 0.04 + actualDoorX - 0.90) * 0.5;
    box(parent, [leftSpan, ceilingH - 0.08, 0.025], [lxMid, y + ceilingH * 0.5, inWallZ], ft.wallpaperMat);
    box(parent, [leftSpan, 0.11, 0.04], [lxMid, y + 0.055, inWallZ + dSign * 0.01], mats.mahogany);
  }
  const rightSpan = (x0 + roomW - 0.04) - (actualDoorX + 0.90);
  if (rightSpan > 0.12) {
    const rxMid = (actualDoorX + 0.90 + x0 + roomW - 0.04) * 0.5;
    box(parent, [rightSpan, ceilingH - 0.08, 0.025], [rxMid, y + ceilingH * 0.5, inWallZ], ft.wallpaperMat);
    box(parent, [rightSpan, 0.11, 0.04], [rxMid, y + 0.055, inWallZ + dSign * 0.01], mats.mahogany);
  }
  const transomH = Math.max(0.18, ceilingH - 2.28);
  const wallThick = Math.abs(actualDoorZ) < 1.0 ? 0.22 : 0.20;
  const transomW = (Math.abs(actualDoorZ) < 1.0 || Math.abs(actualDoorZ + 18.2) < 0.05) ? 2.00 : 1.80;
  box(parent, [transomW, transomH, wallThick], [actualDoorX, y + 2.28 + transomH * 0.5, actualDoorZ], mats.whiteWall);
  box(parent, [transomW, 0.095, wallThick + 0.052], [actualDoorX, y + ceilingH - 0.048, actualDoorZ], mats.crispWhite);
  box(parent, [transomW, 0.024, wallThick + 0.036], [actualDoorX, y + ceilingH - 0.106, actualDoorZ], mats.mahogany);
  box(parent, [transomW - 0.04, transomH - 0.04, 0.03], [actualDoorX, y + 2.28 + transomH * 0.5, inWallZ], ft.wallpaperMat);

  // Authentic Recessed Grey Spotlight Cove + Architectural Tray Ceiling Frame + Warm Cove Glow!
  box(parent, [roomW - 0.4, 0.11, 0.52], [cx, y + ceilingH - 0.10, z0 + 0.56], mats.concrete);
  for (const sx of [-roomW * 0.28, 0, roomW * 0.28]) {
    box(parent, [0.18, 0.03, 0.18], [cx + sx, y + ceilingH - 0.16, z0 + 0.56], mats.ledWarm);
  }
  box(parent, [roomW - 0.2, 0.09, 0.84], [cx, y + ceilingH - 0.08, winZ - 0.38], mats.mahogany);
  box(parent, [0.36, 0.09, roomD - 1.2], [x0 + 0.22, y + ceilingH - 0.08, cz], mats.crispWhite);
  box(parent, [0.03, 0.03, roomD - 1.8], [x0 + 0.42, y + ceilingH - 0.11, cz], mats.ledWarm);

  // 1) Bed Configuration: Twin ("Bhairab" step_93.png) vs Couple ("Modhumoti" step_39.png w/ Bolster & Floral Blue Rug!)
  if (mode === 'twin' && roomD >= 6.0) {
    const twinBeds = createTwinRoomBedPair(mats);
    twinBeds.position.set(x0 + 1.18, y, z0 + 2.45);
    parent.add(twinBeds);
  } else {
    const mainBed = createLuxuryHotelBed(mats, {
      width: includeSecondSingleBed ? 1.76 : 1.92,
      length: 2.14,
      withNightstands: true,
      withRug: true,
    });
    mainBed.position.set(x0 + 1.22, y, z0 + (includeSecondSingleBed ? 1.85 : 2.25));
    parent.add(mainBed);

    if ((includeSecondSingleBed || mode === 'family') && roomD >= 6.4) {
      const singleBed = createLuxuryHotelBed(mats, {
        width: 1.10,
        length: 2.08,
        withNightstands: false,
        withRug: false,
      });
      singleBed.position.set(x0 + 1.20, y, z0 + 4.45);
      parent.add(singleBed);
    }
  }

  // French Wainscoting Panel + Gallery-Lit Khulna Heritage Painting (`Sixty Dome Mosque` / `Sundarbans`) on Side Wall!
  if (!includeSecondSingleBed && mode !== 'family' && roomD >= 6.8) {
    const wf = createWainscotPanelFrame(mats, 1.56, 1.76);
    wf.position.set(x0 + 0.042, y + 1.74, z0 + 4.55);
    wf.rotation.y = Math.PI * 0.5;
    parent.add(wf);
    const hArt = createFramedHeritageArtwork(mats, 1.22, 0.80, mode === 'twin' ? 'sundarbans' : 'mosque', true);
    hArt.position.set(x0 + 0.055, y + 1.78, z0 + 4.55);
    hArt.rotation.y = Math.PI * 0.5;
    parent.add(hArt);
  }

  // 2) Ribbed Walnut 4K Smart TV Media Console on Opposite East Wall
  const tvWall = createSmartTVConsole(mats, 2.25, 1.42);
  tvWall.position.set(eastX - 0.04, y, z0 + 2.35);
  tvWall.rotation.y = -Math.PI * 0.5;
  parent.add(tvWall);

  // 3) Mahogany Wardrobe + Executive Vanity/Study Desk with Tall Dark-Framed Mirror, Kettle & Water Bottle
  const wb = createWardrobeAndMinibar(mats);
  wb.position.set(x0 + 1.15, y, winZ - 0.42);
  wb.rotation.y = Math.PI;
  parent.add(wb);

  const desk = createExecutiveStudyDesk(mats);
  desk.position.set(x0 + 3.15, y, winZ - 0.44);
  desk.rotation.y = Math.PI;
  parent.add(desk);

  // 4) Optional Suite Floral Sitting Lounge (1:1 step_87.png!) OR Cozy Champagne-Velvet Window Reading Nook!
  if (includeLoungeSofa && roomW >= 8.5) {
    const lounge = createSuiteFloralLoungeSet(mats);
    lounge.position.set(eastX - 2.35, y, winZ - 2.15);
    lounge.rotation.y = Math.PI;
    parent.add(lounge);
    const fLamp = createTorchiereFloorLamp(mats);
    fLamp.position.set(eastX - 0.55, y, winZ - 0.65);
    parent.add(fLamp);
  } else if (roomW >= 7.2 && roomD >= 7.2) {
    const nook = createWindowReadingNook(mats);
    nook.position.set(eastX - 1.25, y, winZ - 1.25);
    nook.rotation.y = -Math.PI * 0.78;
    parent.add(nook);
  }

  // Continuous Sinusoidal Wave Grommet Pleated Curtains on Chrome Rod + Split AC Unit (1:1 step_39.png & step_93.png!)
  const curtainSpan = Math.min(3.3, roomW * 0.46);
  const curtX = eastX - curtainSpan * 0.5 - 0.22;
  const waveCurtain = createPleatedWaveCurtain(mats, curtainSpan, 2.58, {
    mat: mode === 'twin' ? mats.brownCurtain : ft.grommetCurtainGoldMat,
    withBottomHem: mode !== 'twin',
    withRod: true,
  });
  waveCurtain.position.set(curtX, y + 0.04, winZ - 0.10);
  parent.add(waveCurtain);
  box(parent, [1.14, 0.28, 0.24], [curtX, y + ceilingH - 0.44, winZ - 0.14], mats.acUnit);
  addCeilingFan(parent, mats, cx, y + ceilingH - 0.06, cz - 0.2);

  // 5) Authentic Bird-Tile & Striped-Marble-Vanity Attached Bathroom + Full-Height Architectural Crown Bulkhead!
  const bathZ = roomD >= 7.2 ? (z0 + 1.05) : (z0 + roomD - 1.15);
  const bathX = eastX - 1.25;
  const bath = createModernBathroom(mats, { omitDoor: Boolean(_activeDoorSystem) });
  bath.position.set(bathX, y, bathZ);
  parent.add(bath);
  const bulkH = Math.max(0.08, ceilingH - 2.46);
  box(parent, [2.25, bulkH, 1.85], [bathX, y + 2.45 + bulkH * 0.5, bathZ], ft.wallpaperMat);
  box(parent, [2.29, 0.05, 1.89], [bathX, y + 2.46, bathZ], mats.crispWhite);
  pushModernBathroomCols(y, bathX, bathZ);
  // Main bed + wardrobe solid furniture colliders so players cannot walk through suite furniture
  pushRoyalCol(y, x0 + 0.14, x0 + 2.28, z0 + 1.18, z0 + 3.45);
  pushRoyalCol(y, x0 + 0.45, x0 + 1.85, winZ - 0.78, winZ - 0.08);
  if (_activeDoorSystem) {
    _activeDoorSystem.addHingedDoor({
      parent,
      x: bathX + 0.06,
      y,
      z: bathZ + 0.90,
      width: 0.88,
      height: 2.08,
      axis: 'x',
      swingDir: -1,
      label: `Room ${roomNum} Bathroom`,
      style: 'mahogany',
      isDouble: false,
      hasRfid: false,
      startOpen: false,
    });
  }

  // 6) 3D Mahogany Framed Doorway + Interactive Balanced Double Doors w/ Turning Brass Levers & RFID Lock!
  const doorway = createFramedHotelDoorway(mats, dSign, { frameOnly: Boolean(_activeDoorSystem) });
  doorway.position.set(actualDoorX, y, actualDoorZ);
  parent.add(doorway);
  if (_activeDoorSystem) {
    _activeDoorSystem.addHingedDoor({
      parent,
      x: actualDoorX,
      y,
      z: actualDoorZ,
      width: 1.76,
      height: 2.24,
      axis: 'x',
      swingDir: dSign,
      label: `Suite ${roomNum} · ${subtitle.split('·')[0].trim()}`,
      style: 'mahogany',
      isDouble: true,
      hasRfid: true,
      startOpen: false,
    });
  }

  const ctrlX = (actualDoorX + 1.44 <= x0 + roomW - 0.20) ? (actualDoorX + 1.32) : (actualDoorX - 1.32);
  box(parent, [0.10, 0.13, 0.02], [ctrlX, y + 1.36, inWallZ + dSign * 0.015], mats.crispWhite);
  box(parent, [0.06, 0.08, 0.025], [ctrlX, y + 1.38, inWallZ + dSign * 0.02], mats.ledWarm);
  box(parent, [0.11, 0.11, 0.02], [ctrlX + 0.17, y + 1.36, inWallZ + dSign * 0.015], mats.blackGloss);
  const plateTex = makeSignPlateTex(roomNum, subtitle, '#1e293b', '#facc15');
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.24),
    new THREE.MeshBasicMaterial({ map: plateTex, side: THREE.DoubleSide }),
  );
  plate.position.set(ctrlX, y + 1.82, actualDoorZ - dSign * 0.125);
  if (doorFaceZ < 0) plate.rotation.y = Math.PI;
  parent.add(plate);
}

function addArchitecturalWindowBay(parent, mats, pos, width, height, rotY = 0, withAC = false) {
  const wg = new THREE.Group();
  wg.position.set(...pos);
  wg.rotation.y = rotY;
  box(wg, [width + 0.16, 0.10, 0.34], [0, -height * 0.5 - 0.04, 0.05], mats.blackGranite);
  box(wg, [width + 0.12, 0.08, 0.28], [0, height * 0.5 + 0.02, 0.02], mats.chrome);
  box(wg, [0.08, height, 0.26], [-width * 0.5, 0, 0], mats.chrome);
  box(wg, [0.08, height, 0.26], [width * 0.5, 0, 0], mats.chrome);
  box(wg, [width - 0.08, height - 0.08, 0.06], [0, 0, -0.04], mats.greenGlass, { castShadow: false });
  const cols = width >= 2.4 ? 2 : 1;
  for (let c = 1; c <= cols; c++) {
    const mx = -width * 0.5 + (c / (cols + 1)) * width;
    box(wg, [0.055, height - 0.08, 0.12], [mx, 0, -0.01], mats.chrome);
  }
  box(wg, [width - 0.08, 0.05, 0.12], [0, height * 0.18, -0.01], mats.chrome);
  if (withAC) {
    box(wg, [0.74, 0.48, 0.30], [width * 0.25, -height * 0.5 - 0.34, 0.18], mats.acUnit);
    cylinder(wg, 0.17, 0.17, 0.04, [width * 0.25 - 0.14, -height * 0.5 - 0.34, 0.34], mats.blackGloss, 10);
  }
  parent.add(wg);
}

/* ============================================================================
 * MAIN STANDALONE BUILDER: buildHotelRoyalStandalone3D()
 * ========================================================================== */

export function buildHotelRoyalStandalone3D({ inWorld = false, doorSystem = null } = {}) {
  const spinFans = [];
  const interiorColliders = [];
  _activeSpinFans = spinFans;
  _activeDoorSystem = doorSystem;
  _activeColliders = interiorColliders;
  const physics = createHotelRoyalPhysicsEngine();
  setActiveHotelRoyalPhysics(physics);
  const root = new THREE.Group();
  root.name = 'HotelRoyalInternational_Khulna_2026_Photorealistic';

  const exteriorG = new THREE.Group();
  exteriorG.name = 'ExteriorShell';
  const interiorG = new THREE.Group();
  interiorG.name = 'WalkableInterior';
  const towerShellG = new THREE.Group();
  towerShellG.name = 'TowerExteriorShell';
  const towerIntG = new THREE.Group();
  towerIntG.name = 'TowerWalkableInterior';
  root.add(exteriorG, interiorG, towerShellG, towerIntG);

  // --- Photorealistic Layered PBR Textures & Materials ---
  const concreteTex = makePanelizedConcreteTex('#ddd2bc', 301);
  const towerWhiteTex = makeTowerPlasterTex('#eee9de', 405);
  const towerTaupeTex = makeTowerPlasterTex('#c8baa4', 409);
  const corridorWallTex = makeCorridorWallpaperTex('#e6decb', 707);
  const gypsumPlasterTex = makeGypsumPlasterTex('#eee9df', 719);
  const marbleTex = makeMarbleTileTex('#f5f1e8', '#cfc7b8', 402);
  const reliefTex = make3DGeometricReliefTex();
  const stoneTex = makeStoneWallTex();
  const mosaicTex = makeBlueMosaicTex();
  const paverTex = makePaverDrivewayTex();
  const goldHammerTex = makeHammeredGoldTex();
  const tigerTex = makeTigerJaaliTex();
  const elevTex = makeElevatorDoorTex();
  const warmWoodTex = makeWoodGrainTex('#8b4c24', '#4e240c', 515);
  const mahoganyTex = makeWoodGrainTex('#5e211b', '#2c0c09', 525);
  const graniteTex = makeGraniteTex('#181b21', 612);
  const velvetTex = makeFabricTex('#d4b270', 'velvet', 711);
  const curtainTex = makeFabricTex('#452b20', 'curtain', 722);
  const carpetTex = makeFabricTex('#991b1b', 'carpet', 733);
  const leatherTex = makeFabricTex('#2b1d18', 'leather', 744);
  const acpTex = makeBlackACPPanelTex();
  const roofTileTex = makeRoofTileTex();
  const skyWinC = document.createElement('canvas');
  skyWinC.width = 256; skyWinC.height = 256;
  const skyWinCtx = skyWinC.getContext('2d');
  const swG = skyWinCtx.createLinearGradient(0, 0, 256, 256);
  swG.addColorStop(0.0, '#3a6678');
  swG.addColorStop(0.38, '#17363c');
  swG.addColorStop(0.75, '#0e2428');
  swG.addColorStop(1.0, '#1e3a34');
  skyWinCtx.fillStyle = swG; skyWinCtx.fillRect(0, 0, 256, 256);
  skyWinCtx.fillStyle = 'rgba(220,242,255,0.22)';
  skyWinCtx.beginPath(); skyWinCtx.moveTo(42, 0); skyWinCtx.lineTo(96, 0); skyWinCtx.lineTo(28, 256); skyWinCtx.lineTo(-18, 256); skyWinCtx.closePath(); skyWinCtx.fill();
  skyWinCtx.fillStyle = 'rgba(255,244,214,0.10)';
  skyWinCtx.fillRect(148, 120, 88, 110);
  const skyWinTex = new THREE.CanvasTexture(skyWinC);
  skyWinTex.colorSpace = THREE.SRGBColorSpace;

  const podiumConcMat = new THREE.MeshStandardMaterial({
    map: concreteTex,
    emissive: 0x000000,
    emissiveIntensity: 0.0,
    roughness: 0.68,
    metalness: 0.04,
  });
  attachDerivedPBRMaps(podiumConcMat, concreteTex, { strength: 1.5, roughBase: 0.68, roughSpread: 0.14, normalScale: 0.45 });

  const towerWhiteMat = new THREE.MeshStandardMaterial({ map: towerWhiteTex, roughness: 0.70, metalness: 0.03 });
  attachDerivedPBRMaps(towerWhiteMat, towerWhiteTex, { strength: 1.8, roughBase: 0.70, roughSpread: 0.16, normalScale: 0.58 });

  const towerTaupeMat = new THREE.MeshStandardMaterial({ map: towerTaupeTex, roughness: 0.76, metalness: 0.03 });
  attachDerivedPBRMaps(towerTaupeMat, towerTaupeTex, { strength: 2.0, roughBase: 0.76, roughSpread: 0.18, normalScale: 0.65 });

  const marbleFloorMat = new THREE.MeshPhysicalMaterial({ map: marbleTex, roughness: 0.15, metalness: 0.04, clearcoat: 0.85, envMapIntensity: 1.15 });
  attachDerivedPBRMaps(marbleFloorMat, marbleTex, { strength: 0.85, roughBase: 0.16, roughSpread: 0.10, normalScale: 0.28 });

  const reliefWallMat = new THREE.MeshStandardMaterial({ map: reliefTex, roughness: 0.45, metalness: 0.04 });
  attachDerivedPBRMaps(reliefWallMat, reliefTex, { strength: 2.6, roughBase: 0.45, normalScale: 0.90 });

  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.84, metalness: 0.05 });
  attachDerivedPBRMaps(stoneMat, stoneTex, { strength: 2.6, roughBase: 0.84, normalScale: 0.88 });

  const paverMat = new THREE.MeshStandardMaterial({ map: paverTex, roughness: 0.80, metalness: 0.04 });
  attachDerivedPBRMaps(paverMat, paverTex, { strength: 2.2, roughBase: 0.80, normalScale: 0.72 });

  const roofTileMat = new THREE.MeshStandardMaterial({ map: roofTileTex, roughness: 0.82, metalness: 0.04 });
  attachDerivedPBRMaps(roofTileMat, roofTileTex, { strength: 1.9, roughBase: 0.82, normalScale: 0.62 });

  const warmWoodMat = new THREE.MeshPhysicalMaterial({ map: warmWoodTex, roughness: 0.38, clearcoat: 0.42, envMapIntensity: 0.95 });
  attachDerivedPBRMaps(warmWoodMat, warmWoodTex, { strength: 1.6, roughBase: 0.38, normalScale: 0.52 });

  const mahoganyMat = new THREE.MeshPhysicalMaterial({ map: mahoganyTex, roughness: 0.32, clearcoat: 0.52, envMapIntensity: 1.05 });
  attachDerivedPBRMaps(mahoganyMat, mahoganyTex, { strength: 1.6, roughBase: 0.32, normalScale: 0.52 });

  const blackGraniteMat = new THREE.MeshPhysicalMaterial({ map: graniteTex, roughness: 0.18, metalness: 0.14, clearcoat: 0.85, envMapIntensity: 1.2 });
  attachDerivedPBRMaps(blackGraniteMat, graniteTex, { strength: 1.2, roughBase: 0.18, normalScale: 0.35 });

  const blackGlossMat = new THREE.MeshPhysicalMaterial({ map: acpTex, roughness: 0.18, metalness: 0.35, clearcoat: 0.92, envMapIntensity: 1.35 });
  attachDerivedPBRMaps(blackGlossMat, acpTex, { strength: 1.5, roughBase: 0.18, normalScale: 0.42 });

  const goldVelvetMat = new THREE.MeshStandardMaterial({ map: velvetTex, roughness: 0.86, metalness: 0.05 });
  attachDerivedPBRMaps(goldVelvetMat, velvetTex, { strength: 1.8, roughBase: 0.86, normalScale: 0.65 });

  const brownCurtainMat = new THREE.MeshStandardMaterial({ map: curtainTex, roughness: 0.92 });
  attachDerivedPBRMaps(brownCurtainMat, curtainTex, { strength: 2.0, roughBase: 0.92, normalScale: 0.72 });

  const redCarpetMat = new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.94 });
  const darkLeatherMat = new THREE.MeshStandardMaterial({ map: leatherTex, roughness: 0.48, metalness: 0.05 });
  const mosaicMat = new THREE.MeshPhysicalMaterial({ map: mosaicTex, roughness: 0.20, clearcoat: 0.80, envMapIntensity: 1.1 });
  const hammeredGoldMat = new THREE.MeshPhysicalMaterial({ map: goldHammerTex, roughness: 0.24, metalness: 0.90, clearcoat: 0.60, envMapIntensity: 1.35 });
  attachDerivedPBRMaps(hammeredGoldMat, goldHammerTex, { strength: 2.4, roughBase: 0.24, normalScale: 0.80 });

  const whiteWallMat = new THREE.MeshStandardMaterial({
    color: 0xfdf9f2,
    map: corridorWallTex,
    roughness: 0.80,
    metalness: 0.01,
    envMapIntensity: 0.28,
  });
  whiteWallMat.userData.uvScale = 1.65;
  attachDerivedPBRMaps(whiteWallMat, corridorWallTex, { size: 512, strength: 1.10, roughBase: 0.80, roughSpread: 0.10, normalScale: 0.26 });

  const crispWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: gypsumPlasterTex,
    roughness: 0.82,
    metalness: 0.01,
    envMapIntensity: 0.24,
  });
  crispWhiteMat.userData.uvScale = 1.90;
  attachDerivedPBRMaps(crispWhiteMat, gypsumPlasterTex, { size: 512, strength: 1.85, roughBase: 0.82, roughSpread: 0.14, normalScale: 0.46 });

  const mats = {
    podiumConc: podiumConcMat,
    towerWhite: towerWhiteMat,
    towerTaupe: towerTaupeMat,
    roofTile: roofTileMat,
    marbleFloor: marbleFloorMat,
    whiteWall: whiteWallMat,
    crispWhite: crispWhiteMat,
    espressoCeiling: new THREE.MeshStandardMaterial({ color: 0x221712, roughness: 0.68 }),
    warmWood: warmWoodMat,
    mahogany: mahoganyMat,
    goldVelvet: goldVelvetMat,
    goldTrim: new THREE.MeshPhysicalMaterial({ color: 0xf5b82e, roughness: 0.20, metalness: 0.92, envMapIntensity: 1.4 }),
    blackGloss: blackGlossMat,
    blackGranite: blackGraniteMat,
    slateWall: new THREE.MeshStandardMaterial({ color: 0x2d343c, roughness: 0.78 }),
    darkLeather: darkLeatherMat,
    brownCurtain: brownCurtainMat,
    herlanRed: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 }),
    redCarpet: redCarpetMat,
    cyanKettle: new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.22, clearcoat: 0.75 }),
    acUnit: new THREE.MeshStandardMaterial({ color: 0xeff3f7, roughness: 0.38 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xdce3ec, roughness: 0.16, metalness: 0.92, envMapIntensity: 1.3 }),
    mirror: new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, roughness: 0.04, metalness: 0.94, clearcoat: 1.0, envMapIntensity: 1.5 }),
    greenGlass: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: skyWinTex,
      roughness: 0.08,
      metalness: 0.16,
      clearcoat: 0.85,
      reflectivity: 0.80,
      envMapIntensity: 1.12,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    }),
    clearGlass: new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.04,
      metalness: 0.12,
      clearcoat: 1.0,
      envMapIntensity: 1.35,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
    }),
    waterBlue: new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      roughness: 0.06,
      metalness: 0.10,
      clearcoat: 1.0,
      envMapIntensity: 1.4,
      transparent: true,
      opacity: 0.84,
    }),
    ledWarm: new THREE.MeshStandardMaterial({ color: 0xfff7dc, emissive: 0xffd782, emissiveIntensity: 1.18, roughness: 0.2 }),
    ledWhite: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf8fafc, emissiveIntensity: 1.02, roughness: 0.2 }),
    beaconRed: new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff2a1f, emissiveIntensity: 1.45, roughness: 0.2 }),
    reliefWall: reliefWallMat,
    stoneWall: stoneMat,
    mosaic: mosaicMat,
    paver: paverMat,
    hammeredGold: hammeredGoldMat,
    tigerJaali: new THREE.MeshStandardMaterial({ map: tigerTex, emissive: 0xffffff, emissiveMap: tigerTex, emissiveIntensity: 0.35 }),
    elevDoor: new THREE.MeshStandardMaterial({ map: elevTex, roughness: 0.22, metalness: 0.85, envMapIntensity: 1.25 }),
  };

  /* ==========================================================================
   * 1. EXTERIOR FORECOURT, 1:1 FRONT BORDER WALL, RED-BRICK GATE & HERLAN SHOWROOM
   * ======================================================================== */
  const royalTexLoader = new THREE.TextureLoader();
  const baseAssetUrl = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL)
    ? import.meta.env.BASE_URL.replace(/\/$/, '')
    : '';
  const loadRoyalTex = (relPath, repeat = null, onReady = null) => {
    if (typeof window !== 'undefined') {
      window.__ROYAL_MORE_PHOTOS_PENDING = (window.__ROYAL_MORE_PHOTOS_PENDING || 0) + 1;
    }
    const dec = () => {
      if (typeof window !== 'undefined') {
        window.__ROYAL_MORE_PHOTOS_PENDING = Math.max(0, (window.__ROYAL_MORE_PHOTOS_PENDING || 1) - 1);
      }
    };
    const t = royalTexLoader.load(
      `${baseAssetUrl}/${relPath.replace(/^\//, '')}`,
      (loaded) => {
        try {
          loaded.colorSpace = THREE.SRGBColorSpace;
          if (repeat) {
            loaded.wrapS = loaded.wrapT = THREE.RepeatWrapping;
            loaded.repeat.set(repeat[0], repeat[1]);
          }
          loaded.anisotropy = 8;
          loaded.needsUpdate = true;
          if (onReady) onReady(loaded);
        } finally {
          dec();
        }
      },
      undefined,
      () => { dec(); },
    );
    t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeat[0], repeat[1]);
    }
    return t;
  };

  // Upgrade forecourt paver + interior cream porcelain tile + all 5 bespoke interior photo textures!
  loadRoyalTex('assets/royal_more/textures/khulna_pavers.webp', [1, 1], (loaded) => {
    mats.paver.map = loaded;
    attachDerivedPBRMaps(mats.paver, loaded, { strength: 2.2, roughBase: 0.80, normalScale: 0.65 });
    mats.paver.needsUpdate = true;
  });
  loadRoyalTex('assets/royal_more/textures/royal_int_cream_tile.webp', [1, 1], (loaded) => {
    mats.marbleFloor.color.setHex(0xf3eee4);
    mats.marbleFloor.map = loaded;
    attachDerivedPBRMaps(mats.marbleFloor, loaded, { strength: 1.05, roughBase: 0.17, roughSpread: 0.08, normalScale: 0.28 });
    mats.marbleFloor.needsUpdate = true;
  });
  loadRoyalTex('assets/royal_more/textures/royal_roof_patent_tiles.webp', [1, 1], (loaded) => {
    mats.roofTile.color.setHex(0xeae4da);
    mats.roofTile.map = loaded;
    mats.roofTile.roughness = 0.89;
    mats.roofTile.metalness = 0.02;
    attachDerivedPBRMaps(mats.roofTile, loaded, { strength: 2.35, roughBase: 0.88, roughSpread: 0.08, normalScale: 0.72 });
    mats.roofTile.needsUpdate = true;
  });
  loadRoyalTex('assets/royal_more/textures/royal_corridor_wallpaper.webp', [1, 1], (loaded) => {
    mats.whiteWall.color.setHex(0xfdf9f2);
    mats.whiteWall.map = loaded;
    attachDerivedPBRMaps(mats.whiteWall, loaded, { size: 512, strength: 1.15, roughBase: 0.80, roughSpread: 0.10, normalScale: 0.28 });
    mats.whiteWall.needsUpdate = true;
  });
  loadRoyalTex('assets/royal_more/textures/hotel_gypsum_ceiling.webp', [1, 1], (loaded) => {
    mats.crispWhite.color.setHex(0xffffff);
    mats.crispWhite.map = loaded;
    attachDerivedPBRMaps(mats.crispWhite, loaded, { size: 512, strength: 1.95, roughBase: 0.82, roughSpread: 0.14, normalScale: 0.52 });
    mats.crispWhite.needsUpdate = true;
  });
  upgradeFurniturePhotoTextures(loadRoyalTex, attachDerivedPBRMaps);
  upgradeRoofRealPhotoTextures(loadRoyalTex, attachDerivedPBRMaps);
  upgradeVerticalPhotoTextures(loadRoyalTex, attachDerivedPBRMaps);

  if (inWorld) {
    // Checkered red-and-grey brick forecourt paver deck tucked cleanly behind Royal More sidewalk curb (zero overlap!)
    box(exteriorG, [29.4, 0.16, 24.6], [-1.6, 0.082, 2.2], mats.paver, { uvScale: 2.8, castShadow: false });
    box(exteriorG, [23.2, 0.16, 18.8], [-5.2, 0.082, -18.8], mats.paver, { uvScale: 2.8, castShadow: false });
  } else {
    box(exteriorG, [54.0, 0.16, 60.0], [-2.0, -0.08, -5.0], mats.paver, { uvScale: 3.2, castShadow: false });
  }

  const makeRoyalAcGrilleMat = () => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 172;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e5e7eb'; ctx.fillRect(0, 0, 256, 172);
    ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, 252, 168);
    const fx = 88, fy = 86, fr = 62;
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#374151';
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI * 2 + 0.4;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.arc(fx, fy, fr * 0.85, a, a + 0.8); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(209,213,219,0.55)'; ctx.lineWidth = 1.5;
    for (let rr = 16; rr <= fr; rr += 12) {
      ctx.beginPath(); ctx.arc(fx, fy, rr, 0, Math.PI * 2); ctx.stroke();
    }
    for (let y = 40; y <= 148; y += 9) {
      ctx.fillStyle = '#6b7280'; ctx.fillRect(168, y, 72, 3);
    }
    ctx.fillStyle = '#1e3a8a'; ctx.fillRect(182, 16, 46, 14);
    ctx.fillStyle = '#ffffff'; ctx.font = '800 10px "Manrope", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('GREE', 205, 27);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.44, metalness: 0.20 });
    attachDerivedPBRMaps(m, t, { strength: 1.8, roughBase: 0.44, normalScale: 0.45 });
    return m;
  };
  const royalAcFrontMat = makeRoyalAcGrilleMat();

  const placeRoyalSplitAC = (parent, [x, y, z], rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    box(g, [0.78, 0.52, 0.30], [0, 0, 0], mats.acUnit);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.50), royalAcFrontMat);
    face.position.set(0, 0, 0.156);
    g.add(face);
    for (const bx of [-0.26, 0.26]) {
      box(g, [0.035, 0.035, 0.34], [bx, -0.28, -0.02], mats.slateWall);
    }
    cylinder(g, 0.022, 0.022, 0.44, [0.43, -0.04, -0.05], mats.blackGloss, 6);
    parent.add(g);
  };
  // Soft vertical AO shadow gradient texture (grounds walls, coping overhangs & shop fascias!)
  const makeSoftAOTex = (fromTop = true) => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, fromTop ? 0 : 128, 0, fromTop ? 128 : 0);
    g.addColorStop(0.0, 'rgba(10, 12, 16, 0.56)');
    g.addColorStop(0.45, 'rgba(10, 12, 16, 0.20)');
    g.addColorStop(1.0, 'rgba(10, 12, 16, 0.0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 128);
    return new THREE.CanvasTexture(c);
  };
  const aoTopMat = new THREE.MeshBasicMaterial({
    map: makeSoftAOTex(true),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });

  // --- AUTHENTIC STREET VIEW FRONT BORDER / BOUNDARY WALL ("হোটেল রয়েলের সামনে বর্ডার") ---
  {
    const redBrickMat = new THREE.MeshStandardMaterial({ color: 0xb85242, roughness: 0.80, metalness: 0.02 });
    redBrickMat.userData.uvScale = 1.15;
    loadRoyalTex('assets/royal_more/textures/red_brick_pillar.webp', [1, 1], (loaded) => {
      redBrickMat.color.setHex(0xffffff);
      redBrickMat.map = loaded;
      attachDerivedPBRMaps(redBrickMat, loaded, { strength: 2.6, roughBase: 0.80, normalScale: 0.78 });
      redBrickMat.needsUpdate = true;
    });

    const gateStoneMat = new THREE.MeshStandardMaterial({ color: 0xcab69c, roughness: 0.82, metalness: 0.02 });
    gateStoneMat.userData.uvScale = 1.65;
    loadRoyalTex('assets/royal_more/textures/stone_travertine.webp', [1, 1], (loaded) => {
      gateStoneMat.color.setHex(0xffffff);
      gateStoneMat.map = loaded;
      attachDerivedPBRMaps(gateStoneMat, loaded, { strength: 2.9, roughBase: 0.82, normalScale: 0.86 });
      gateStoneMat.needsUpdate = true;
    });

    // Organic photographic weathered off-white limewashed concrete border wall (ZERO uniform vertical pinstripes!)
    const borderWallMat = new THREE.MeshStandardMaterial({
      color: 0xe6e4dd,
      emissive: 0x000000,
      emissiveIntensity: 0.0,
      roughness: 0.78,
      metalness: 0.02,
    });
    borderWallMat.userData.uvScale = 2.2;
    loadRoyalTex('assets/royal_more/textures/weathered_whitewash.webp', [1, 1], (loaded) => {
      borderWallMat.color.setHex(0xffffff);
      borderWallMat.map = loaded;
      attachDerivedPBRMaps(borderWallMat, loaded, { strength: 2.1, roughBase: 0.78, normalScale: 0.56 });
      borderWallMat.needsUpdate = true;
    });
    const borderCopingMat = new THREE.MeshStandardMaterial({
      color: 0xf4f3ee,
      emissive: 0x000000,
      emissiveIntensity: 0.0,
      roughness: 0.62,
    });
    const rampConcMat = new THREE.MeshStandardMaterial({ color: 0xb4b2aa, roughness: 0.86, metalness: 0.02 });
    rampConcMat.userData.uvScale = 2.0;
    loadRoyalTex('assets/royal_more/textures/khulna_concrete.webp', [1, 1], (loaded) => {
      rampConcMat.color.setHex(0xd4d0c8);
      rampConcMat.map = loaded;
      attachDerivedPBRMaps(rampConcMat, loaded, { strength: 2.2, roughBase: 0.84, normalScale: 0.60 });
      rampConcMat.needsUpdate = true;
    });
    const brickCapMat = new THREE.MeshStandardMaterial({ color: 0xa63f32, roughness: 0.72 });
    const ironBlackMat = new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.36, metalness: 0.78 });

    // A) Warm Beige/Terracotta Split-Face Travertine Stone Wall behind Gate on Left Podium Corner + Stepped Red-Brick Wing (1:1 step_104_shot_1!)
    box(exteriorG, [4.8, 3.65, 0.44], [-8.35, 1.88, 11.45], gateStoneMat, { uvScale: 1.65 });
    box(exteriorG, [0.44, 3.65, 2.95], [-10.55, 1.88, 12.85], gateStoneMat, { uvScale: 1.65 });
    box(exteriorG, [0.36, 2.25, 1.45], [-10.35, 1.15, 13.78], redBrickMat, { uvScale: 0.95 });
    // Weathered grey Khulna concrete roadside curb + concrete flagstone pedestrian sidewalk in front of border wall (1:1 step_104_shot_1 & step_78_shot_3!)
    addRotBox(exteriorG, [4.85, 0.20, 0.26], [-12.85, 0.09, 14.38], rampConcMat, -0.22, { uvScale: 1.4, castShadow: false });
    box(exteriorG, [13.5, 0.20, 0.26], [1.15, 0.09, 15.85], rampConcMat, { uvScale: 1.4, castShadow: false });
    box(exteriorG, [13.5, 0.165, 1.48], [1.15, 0.082, 15.08], rampConcMat, { uvScale: 1.8, castShadow: false });
    const gateRamp = box(exteriorG, [4.35, 0.14, 1.85], [-8.05, 0.06, 15.10], rampConcMat, { castShadow: false });
    gateRamp.rotation.x = 0.065;

    // B) Twin Exposed Red-Brick Gate Pillars + Stepped Terracotta Brick Caps + Black Lantern Lamps (1:1 step_127_shot_1!)
    for (const px of [-10.25, -5.85]) {
      box(exteriorG, [0.60, 1.68, 0.60], [px, 0.91, 14.35], redBrickMat, { uvScale: 0.95 });
      box(exteriorG, [0.70, 0.09, 0.70], [px, 1.78, 14.35], brickCapMat);
      box(exteriorG, [0.54, 0.08, 0.54], [px, 1.86, 14.35], brickCapMat);
      cylinder(exteriorG, 0.04, 0.06, 0.12, [px, 1.96, 14.35], ironBlackMat, 6);
      cylinder(exteriorG, 0.14, 0.10, 0.26, [px, 2.13, 14.35], mats.ledWarm, 6);
      cylinder(exteriorG, 0.02, 0.17, 0.12, [px, 2.32, 14.35], ironBlackMat, 6);
    }

    // C) Black Spearhead Wrought-Iron Gate (Left leaf closed, Right leaf swung inward so driveway stays walkable!)
    const buildIronGateLeaf = (gx, gz, gw, rotY = 0) => {
      const gg = new THREE.Group();
      gg.position.set(gx, 0.18, gz);
      gg.rotation.y = rotY;
      box(gg, [gw, 0.04, 0.04], [gw * 0.5, 1.38, 0], ironBlackMat);
      box(gg, [gw, 0.04, 0.04], [gw * 0.5, 0.72, 0], ironBlackMat);
      box(gg, [gw, 0.04, 0.04], [gw * 0.5, 0.12, 0], ironBlackMat);
      const bars = Math.max(4, Math.floor(gw / 0.16));
      for (let b = 0; b <= bars; b++) {
        const bx = (b / bars) * gw;
        cylinder(gg, 0.013, 0.013, 1.44, [bx, 0.76, 0], ironBlackMat, 5);
        cylinder(gg, 0.002, 0.026, 0.09, [bx, 1.52, 0], ironBlackMat, 4);
      }
      exteriorG.add(gg);
    };
    buildIronGateLeaf(-9.94, 14.35, 1.88, 0);
    buildIronGateLeaf(-6.16, 14.35, 1.75, -Math.PI * 0.52);

    // D) True 3D Trapezoidal Sloped Concrete Border Wall Panels (`ExtrudeGeometry`!) + Coping Drip AO + TO-LET Bill (1:1 step_109_shot_2 & step_127_shot_1!)
    const wallH = 1.56;
    const wallZ = 14.65;
    const addWallPoly = (pts2D, zCenter = wallZ, thickness = 0.24) => {
      const sh = new THREE.Shape();
      sh.moveTo(pts2D[0][0], pts2D[0][1]);
      for (let i = 1; i < pts2D.length; i++) sh.lineTo(pts2D[i][0], pts2D[i][1]);
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: thickness, bevelEnabled: false });
      geo.translate(0, 0, zCenter - thickness * 0.5);
      const pos = geo.attributes.position;
      const nrm = geo.attributes.normal;
      const uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        if (Math.abs(nrm.getZ(i)) >= 0.5) uv.setXY(i, pos.getX(i) / 2.2, pos.getY(i) / 2.2);
        else uv.setXY(i, pos.getZ(i) / 2.2, pos.getY(i) / 2.2);
      }
      uv.needsUpdate = true;
      const mesh = new THREE.Mesh(geo, borderWallMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      exteriorG.add(mesh);
    };

    const yB = 0.16;
    const yT = 0.16 + wallH;
    // 1. Left trapezoid panel beside gate pillar (`x = -5.55` to wide sloped `/` cutout: bottom `-4.15`, top `-3.12`)
    addWallPoly([[-5.55, yB], [-4.15, yB], [-3.12, yT], [-5.55, yT]]);
    // 2. Wide open parallelogram cutout (`1.18m` wide!) + low base sill + 4 gleaming stainless diagonal bars + concrete steps behind!
    addWallPoly([[-4.18, yB], [-2.94, yB], [-2.94, yB + 0.24], [-4.18, yB + 0.24]]);
    addWallPoly([[-2.98, yB], [1.86, yB], [1.86, yT], [-1.95, yT]]);
    for (let r = 0; r < 4; r++) {
      const xOff = r * 0.27;
      rodBetween(exteriorG, [-3.98 + xOff, yB + 0.22, wallZ], [-2.95 + xOff, yT, wallZ], 0.019, mats.chrome, 6);
    }
    for (let st = 0; st < 4; st++) {
      box(exteriorG, [1.28, 0.16, 0.34], [-3.45 + st * 0.24, yB + 0.10 + st * 0.18, wallZ - 0.52], rampConcMat);
    }

    // 3. Vertical 4-bar stainless grille window (`x = 1.86 .. 2.92`, `1.06m` wide!) + low sill + stepped concrete pier behind (1:1 step_109_shot_2!)
    addWallPoly([[1.86, yB], [2.92, yB], [2.92, yB + 0.26], [1.86, yB + 0.26]]);
    for (let b = 0; b < 4; b++) {
      const bx = 2.04 + b * 0.23;
      cylinder(exteriorG, 0.017, 0.017, wallH, [bx, yB + wallH * 0.5, wallZ], mats.chrome, 6);
    }
    box(exteriorG, [0.86, 1.16, 0.36], [2.39, yB + 0.58, wallZ - 0.44], borderWallMat, { uvScale: 2.0 });

    // 4. Pier w/ TO-LET bill (`x = 2.92` to wide sloped `\` cutout: top `4.32` -> bottom `5.65`) + wide `1.42m` diagonal stair opening + right end pier (`\` top `5.74` -> bottom `7.08` to `7.78`)
    addWallPoly([[2.92, yB], [5.65, yB], [4.32, yT], [2.92, yT]]);
    addWallPoly([[5.60, yB], [7.12, yB], [7.12, yB + 0.24], [5.60, yB + 0.24]]);
    addWallPoly([[7.08, yB], [7.78, yB], [7.78, yT], [5.74, yT]]);
    for (let r = 0; r < 4; r++) {
      const xOff = r * 0.31;
      rodBetween(exteriorG, [4.54 + xOff, yT, wallZ], [5.86 + xOff, yB + 0.22, wallZ], 0.019, mats.chrome, 6);
    }
    for (let st = 0; st < 4; st++) {
      box(exteriorG, [1.45, 0.16, 0.36], [6.18 - st * 0.26, yB + 0.10 + st * 0.18, wallZ - 0.54], rampConcMat);
    }
    // Authentic crimson-red diagonal stair stringer visible behind the `\` stainless bars (1:1 step_78_shot_3 & step_109_shot_2!)
    rodBetween(exteriorG, [4.62, yT - 0.06, wallZ - 0.30], [6.08, yB + 0.22, wallZ - 0.30], 0.085, mats.herlanRed, 6);

    // Continuous overhanging concrete coping cap + soft monsoon drip shadow strip underneath!
    box(exteriorG, [13.44, 0.12, 0.36], [1.12, yT + 0.05, wallZ], borderCopingMat);
    const copingAO = new THREE.Mesh(new THREE.PlaneGeometry(13.32, 0.28), aoTopMat);
    copingAO.position.set(1.12, yT - 0.14, wallZ + 0.13);
    exteriorG.add(copingAO);

    // Small pasted white "TO-LET" paper bill on the wall pier right of the vertical grille (exact step_109_shot_2!)
    const tlC = document.createElement('canvas');
    tlC.width = 128; tlC.height = 96;
    const tlCtx = tlC.getContext('2d');
    tlCtx.fillStyle = '#f1efe8'; tlCtx.fillRect(0, 0, 128, 96);
    tlCtx.fillStyle = '#1e293b'; tlCtx.font = '800 22px "Manrope", sans-serif'; tlCtx.textAlign = 'center';
    tlCtx.fillText('TO-LET', 64, 38);
    tlCtx.font = '600 13px "Manrope", sans-serif';
    tlCtx.fillText('FLAT / OFFICE', 64, 62);
    tlCtx.fillText('01711-389214', 64, 80);
    const tlTex = new THREE.CanvasTexture(tlC); tlTex.colorSpace = THREE.SRGBColorSpace;
    const tlMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.24), new THREE.MeshStandardMaterial({ map: tlTex, roughness: 0.85 }));
    tlMesh.position.set(3.58, yT - 0.34, wallZ + 0.125);
    exteriorG.add(tlMesh);

    const rYaw = -0.58;
    addRotBox(exteriorG, [1.65, wallH, 0.24], [7.65, 0.16 + wallH * 0.5, 14.15], borderWallMat, rYaw);
    addRotBox(exteriorG, [2.85, wallH, 0.24], [11.65, 0.16 + wallH * 0.5, 11.45], borderWallMat, rYaw);
    addRotBox(exteriorG, [7.65, 0.11, 0.36], [10.10, 0.16 + wallH + 0.04, 12.50], borderCopingMat, rYaw);
    for (let r = 0; r < 4; r++) {
      const ryOff = r * 0.22;
      rodBetween(exteriorG, [8.35, 0.92 + ryOff, 13.68], [10.35, 0.26 + ryOff, 12.33], 0.018, mats.chrome, 6);
    }
    rodBetween(exteriorG, [9.85, 0.16 + wallH + 0.32, 12.66], [12.75, 0.16 + wallH + 0.32, 10.70], 0.018, mats.chrome, 6);
    for (const t of [0, 0.5, 1]) {
      cylinder(
        exteriorG,
        0.015,
        0.015,
        0.28,
        [THREE.MathUtils.lerp(9.85, 12.75, t), 0.16 + wallH + 0.18, THREE.MathUtils.lerp(12.66, 10.70, t)],
        mats.chrome,
        5,
      );
    }
  }

  // --- AUTHENTIC STREET VIEW PHOTOREALISTIC "HERLAN NEW YORK" RED SHOWROOM (lx = -13.6, lz = 11.2) ---
  {
    const hG = new THREE.Group();
    hG.position.set(-13.6, 0, 11.2);
    exteriorG.add(hG);

    // 1) Textured Crimson ACP Cassette Cladding with Normal/Roughness Maps!
    const acpC = document.createElement('canvas');
    acpC.width = 512; acpC.height = 512;
    const acpCtx = acpC.getContext('2d');
    acpCtx.fillStyle = '#cf1e24'; acpCtx.fillRect(0, 0, 512, 512);
    const acpG = acpCtx.createLinearGradient(0, 0, 512, 512);
    acpG.addColorStop(0, 'rgba(255,255,255,0.10)');
    acpG.addColorStop(0.5, 'rgba(255,255,255,0)');
    acpG.addColorStop(1, 'rgba(0,0,0,0.14)');
    acpCtx.fillStyle = acpG; acpCtx.fillRect(0, 0, 512, 512);
    acpCtx.fillStyle = '#52070a';
    acpCtx.fillRect(0, 0, 5, 512); acpCtx.fillRect(253, 0, 5, 512);
    acpCtx.fillRect(0, 0, 512, 5); acpCtx.fillRect(0, 253, 512, 5);
    acpCtx.fillStyle = 'rgba(255,255,255,0.18)';
    acpCtx.fillRect(5, 0, 2, 512); acpCtx.fillRect(258, 0, 2, 512);
    const acpTex = new THREE.CanvasTexture(acpC);
    acpTex.colorSpace = THREE.SRGBColorSpace;
    acpTex.wrapS = acpTex.wrapT = THREE.RepeatWrapping;
    const acpCrimson = new THREE.MeshStandardMaterial({ map: acpTex, roughness: 0.26, metalness: 0.20, envMapIntensity: 1.15 });
    acpCrimson.userData.uvScale = 1.15;
    attachDerivedPBRMaps(acpCrimson, acpTex, { strength: 2.2, roughBase: 0.26, normalScale: 0.65 });

    const darkMullion = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.32, metalness: 0.76 });
    const warmWood = new THREE.MeshStandardMaterial({ color: 0x5c3a24, roughness: 0.56 });
    const yellowRackMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.34, metalness: 0.28 });

    // 2) Real Photographic Backlit Cosmetics Showroom Interior (`interior_herlan.webp`) + 3D Foreground Displays!
    const showroomWallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 0.55,
      roughness: 0.45,
    });
    loadRoyalTex('assets/royal_more/textures/interior_herlan.webp', null, (loaded) => {
      showroomWallMat.map = loaded;
      showroomWallMat.emissiveMap = loaded;
      showroomWallMat.needsUpdate = true;
    });

    box(hG, [5.8, 3.88, 0.20], [0, 1.94, 0.34], mats.slateWall);
    const backShowroom = new THREE.Mesh(new THREE.PlaneGeometry(5.32, 2.56), showroomWallMat);
    backShowroom.position.set(0, 1.44, 0.52);
    hG.add(backShowroom);
    // Cleanly enclosed interior side walls + exterior crimson ACP side cladding (zero brown/black side poke-through!)
    box(hG, [0.16, 2.58, 1.48], [-2.68, 1.44, 1.18], warmWood);
    box(hG, [0.16, 2.58, 1.48], [2.68, 1.44, 1.18], warmWood);
    box(hG, [0.14, 3.90, 2.34], [-2.88, 1.95, 1.46], acpCrimson);
    box(hG, [0.14, 3.90, 2.34], [2.88, 1.95, 1.46], acpCrimson);
    box(hG, [5.4, 0.16, 1.65], [0, 0.14, 1.18], mats.marbleFloor, { uvScale: 2.0 });
    box(hG, [5.4, 0.14, 1.65], [0, 2.72, 1.18], warmWood);
    for (const lx of [-1.45, 0, 1.45]) {
      box(hG, [0.24, 0.04, 1.25], [lx, 2.64, 1.22], mats.ledWarm, { castShadow: false });
    }
    // Center luxury island cosmetics tester counter + glowing testers + right-side 5-tier yellow rack (exact Street View!)
    box(hG, [1.95, 0.84, 0.54], [-0.25, 0.58, 1.26], acpCrimson);
    box(hG, [2.04, 0.07, 0.60], [-0.25, 1.04, 1.26], mats.marbleFloor);
    for (let bx = -0.95; bx <= 0.45; bx += 0.35) {
      box(hG, [0.14, 0.17, 0.12], [bx, 1.15, 1.26], mats.ledWarm, { castShadow: false });
    }
    for (const ry of [0.45, 0.85, 1.25, 1.65, 2.05]) {
      box(hG, [0.62, 0.035, 0.38], [1.92, ry, 1.46], yellowRackMat);
    }
    for (const [rx, rz] of [[1.63, 1.29], [2.21, 1.29], [1.63, 1.63], [2.21, 1.63]]) {
      cylinder(hG, 0.016, 0.016, 1.95, [rx, 1.15, rz], yellowRackMat, 5);
    }
    box(hG, [4.8, 0.025, 0.58], [0, 0.17, 2.15], new THREE.MeshStandardMaterial({ color: 0x1e6b43, roughness: 0.92 }));

    // 3) Architectural Glass Storefront with Stainless Patch Fittings, Sky Reflection & Soft Fascia Overhang AO!
    const glC = document.createElement('canvas');
    glC.width = 512; glC.height = 384;
    const glCtx = glC.getContext('2d');
    const glG = glCtx.createLinearGradient(0, 0, 512, 384);
    glG.addColorStop(0, 'rgba(186,220,248,0.20)');
    glG.addColorStop(0.5, 'rgba(255,255,255,0.22)');
    glG.addColorStop(1, 'rgba(15,28,42,0.14)');
    glCtx.fillStyle = glG; glCtx.fillRect(0, 0, 512, 384);
    glCtx.fillStyle = 'rgba(255,255,255,0.15)';
    glCtx.beginPath(); glCtx.moveTo(90, 0); glCtx.lineTo(165, 0); glCtx.lineTo(55, 384); glCtx.lineTo(-20, 384); glCtx.closePath(); glCtx.fill();
    glCtx.fillStyle = 'rgba(203,213,225,0.95)';
    for (const px of [174, 312]) {
      glCtx.fillRect(px, 68, 26, 10);
      glCtx.fillRect(px, 366, 26, 12);
    }
    glCtx.fillStyle = 'rgba(220,38,38,0.90)';
    glCtx.fillRect(236, 188, 18, 32);
    const glTex = new THREE.CanvasTexture(glC); glTex.colorSpace = THREE.SRGBColorSpace;
    const herlanGlassMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: glTex, roughness: 0.05, metalness: 0.12, clearcoat: 1.0, transparent: true, opacity: 1.0, depthWrite: false, envMapIntensity: 1.45 });
    const glassPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.86, 2.50), herlanGlassMat);
    glassPlane.position.set(0, 1.42, 1.92);
    hG.add(glassPlane);

    const aoUnderFascia = new THREE.Mesh(new THREE.PlaneGeometry(5.88, 0.44), aoTopMat);
    aoUnderFascia.position.set(0, 2.44, 1.96);
    hG.add(aoUnderFascia);

    for (const mx of [-2.42, -0.86, 0.0, 0.86, 2.42]) {
      box(hG, [0.065, 2.56, 0.12], [mx, 1.42, 1.94], darkMullion);
    }
    box(hG, [4.92, 0.07, 0.12], [0, 2.66, 1.94], darkMullion);
    box(hG, [4.92, 0.07, 0.12], [0, 2.18, 1.94], darkMullion);
    box(hG, [4.92, 0.07, 0.12], [0, 0.20, 1.94], darkMullion);
    cylinder(hG, 0.016, 0.016, 0.54, [-0.12, 1.25, 2.00], mats.chrome, 6);
    cylinder(hG, 0.016, 0.016, 0.54, [0.12, 1.25, 2.00], mats.chrome, 6);

    // 4) Projecting Textured Crimson ACP Portal Box + White Vertical HERLAN Blade Sign (1:1 step_166_shot_1!)
    box(hG, [5.92, 1.28, 0.84], [0, 3.30, 2.24], acpCrimson);
    box(hG, [5.98, 0.045, 0.90], [0, 3.96, 2.25], mats.chrome);
    box(hG, [0.50, 2.72, 0.62], [-2.71, 1.36, 2.26], acpCrimson);
    box(hG, [0.50, 2.72, 0.62], [2.71, 1.36, 2.26], acpCrimson);
    box(hG, [0.52, 0.09, 0.64], [-2.71, 0.20, 2.26], darkMullion);
    box(hG, [0.52, 0.09, 0.64], [2.71, 0.20, 2.26], darkMullion);
    // White vertical projecting HERLAN blade lightbox on left edge of red fascia (1:1 non-worldUV PlaneGeometry!)
    const bldC = document.createElement('canvas');
    bldC.width = 128; bldC.height = 256;
    const bldCtx = bldC.getContext('2d');
    bldCtx.fillStyle = '#f8fafc'; bldCtx.fillRect(0, 0, 128, 256);
    bldCtx.strokeStyle = '#cbd5e1'; bldCtx.lineWidth = 6; bldCtx.strokeRect(3, 3, 122, 250);
    bldCtx.save();
    bldCtx.translate(64, 128); bldCtx.rotate(-Math.PI * 0.5);
    bldCtx.fillStyle = '#dc2626'; bldCtx.textAlign = 'center'; bldCtx.textBaseline = 'middle';
    bldCtx.font = '900 38px "Manrope", sans-serif';
    bldCtx.fillText('HERLAN', 0, 0);
    bldCtx.restore();
    const bldTex = new THREE.CanvasTexture(bldC); bldTex.colorSpace = THREE.SRGBColorSpace;
    const herlanBladeMat = new THREE.MeshStandardMaterial({ map: bldTex, emissive: 0xffffff, emissiveMap: bldTex, emissiveIntensity: 0.24, roughness: 0.35, side: THREE.FrontSide });
    box(hG, [0.06, 0.82, 0.36], [-2.99, 3.30, 2.50], darkMullion);
    for (const sgn of [-1, 1]) {
      const bp = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.78), herlanBladeMat);
      bp.position.set(-2.99 + sgn * 0.036, 3.30, 2.50);
      bp.rotation.y = sgn * Math.PI * 0.5;
      hG.add(bp);
    }

    const hc = document.createElement('canvas');
    hc.width = 1024; hc.height = 256;
    const hctx = hc.getContext('2d');
    const hg = hctx.createLinearGradient(0, 0, 0, 256);
    hg.addColorStop(0, '#d82228'); hg.addColorStop(1, '#b6191f');
    hctx.fillStyle = hg; hctx.fillRect(0, 0, 1024, 256);
    for (const sx of [170, 340, 512, 682, 852]) {
      hctx.fillStyle = 'rgba(72,8,12,0.40)'; hctx.fillRect(sx, 0, 3.5, 256);
      hctx.fillStyle = 'rgba(255,255,255,0.12)'; hctx.fillRect(sx + 3.5, 0, 1.5, 256);
    }
    const ec = document.createElement('canvas');
    ec.width = 1024; ec.height = 256;
    const ectx = ec.getContext('2d');
    ectx.fillStyle = '#000000'; ectx.fillRect(0, 0, 1024, 256);

    for (const [t, isEm] of [[hctx, false], [ectx, true]]) {
      if (!isEm) {
        t.fillStyle = 'rgba(40,4,8,0.48)';
        t.textAlign = 'center'; t.textBaseline = 'middle';
        t.font = '800 124px "Manrope", "Segoe UI", sans-serif';
        t.fillText('HERLΛN', 506 + 5, 100 + 6);
      }
      t.fillStyle = '#ffffff';
      t.textAlign = 'center';
      t.textBaseline = 'middle';
      t.font = '800 124px "Manrope", "Segoe UI", sans-serif';
      t.fillText('HERLΛN', 506, 100);
      t.fillStyle = isEm ? '#ffe4e6' : '#f8fafc';
      t.font = '500 40px "Manrope", "Segoe UI", sans-serif';
      t.fillText('N E W   Y O R K', 506, 194);
      t.font = '700 28px "Noto Sans Bengali", sans-serif';
      t.fillText('হারল্যান', 908, 212);
    }
    const hMap = new THREE.CanvasTexture(hc); hMap.colorSpace = THREE.SRGBColorSpace; hMap.anisotropy = 8;
    const hEm = new THREE.CanvasTexture(ec);
    const herlanMat = new THREE.MeshStandardMaterial({ map: hMap, emissive: 0xffffff, emissiveMap: hEm, emissiveIntensity: 0.65, roughness: 0.26, metalness: 0.16 });
    attachDerivedPBRMaps(herlanMat, hMap, { strength: 1.8, roughBase: 0.26, normalScale: 0.50 });
    const herlanSign = new THREE.Mesh(new THREE.PlaneGeometry(5.84, 1.22), herlanMat);
    herlanSign.position.set(0, 3.30, 2.67);
    hG.add(herlanSign);

    // 5) Right-Corner Tall Crimson Vertical "HERLAN" Lightbox above Gate Pillar (1:1 step_104_shot_1!) + Textured Feather Flag on Sidewalk!
    const rbC = document.createElement('canvas');
    rbC.width = 128; rbC.height = 320;
    const rbCtx = rbC.getContext('2d');
    rbCtx.fillStyle = '#cf1e24'; rbCtx.fillRect(0, 0, 128, 320);
    rbCtx.strokeStyle = '#ffffff'; rbCtx.lineWidth = 7; rbCtx.strokeRect(6, 6, 116, 308);
    rbCtx.save();
    rbCtx.translate(64, 160); rbCtx.rotate(-Math.PI * 0.5);
    rbCtx.fillStyle = '#ffffff'; rbCtx.textAlign = 'center'; rbCtx.textBaseline = 'middle';
    rbCtx.font = '900 50px "Manrope", sans-serif';
    rbCtx.fillText('HERLAN', 0, 0);
    rbCtx.restore();
    const rbTex = new THREE.CanvasTexture(rbC); rbTex.colorSpace = THREE.SRGBColorSpace;
    const rbMat = new THREE.MeshStandardMaterial({ map: rbTex, emissive: 0xffffff, emissiveMap: rbTex, emissiveIntensity: 0.24, roughness: 0.32 });
    box(hG, [0.10, 1.34, 0.54], [2.98, 2.96, 2.58], acpCrimson);
    for (const sgn of [-1, 1]) {
      const rp = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 1.28), rbMat);
      rp.position.set(2.98 + sgn * 0.056, 2.96, 2.58);
      rp.rotation.y = sgn * Math.PI * 0.5;
      hG.add(rp);
    }
    const fc = document.createElement('canvas');
    fc.width = 128; fc.height = 384;
    const fctx = fc.getContext('2d');
    fctx.fillStyle = '#dc2626'; fctx.fillRect(0, 0, 128, 384);
    fctx.fillStyle = '#18181b'; fctx.fillRect(0, 0, 14, 384);
    fctx.fillStyle = '#ffffff';
    for (const [cx0, cy0, r0] of [[42, 305, 16], [96, 285, 14], [64, 348, 18], [104, 355, 11]]) {
      fctx.beginPath(); fctx.arc(cx0, cy0, r0, 0, Math.PI * 2); fctx.fill();
    }
    fctx.save();
    fctx.translate(72, 148);
    fctx.rotate(-Math.PI * 0.5);
    fctx.textAlign = 'center'; fctx.textBaseline = 'middle';
    fctx.font = '900 44px "Manrope", sans-serif';
    fctx.fillText('HERLAN', 0, 0);
    fctx.restore();
    const flagTex = new THREE.CanvasTexture(fc); flagTex.colorSpace = THREE.SRGBColorSpace;
    const flagMat = new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.62, side: THREE.DoubleSide });

    cylinder(hG, 0.25, 0.27, 0.06, [0.45, 0.19, 2.95], darkMullion, 12);
    cylinder(hG, 0.016, 0.016, 2.30, [0.45, 1.32, 2.95], darkMullion, 6);
    const flagMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 1.90), flagMat);
    flagMesh.position.set(0.68, 1.40, 2.86);
    flagMesh.rotation.y = -0.44;
    flagMesh.rotation.z = -0.05;
    hG.add(flagMesh);
  }

  /* ==========================================================================
   * 2. HOLLOW 3-STORY CURVED BEIGE PODIUM SHELL (EXTERIOR + WALKABLE FLOORS)
   * ======================================================================== */
  const R_OUT = 13.2;
  const R_COL = 12.6;
  const R_GLASS = 11.85;
  const ARC_START = -Math.PI * 0.56;
  const ARC_END = Math.PI * 0.56;
  const SEGS = 20;
  const stepAng = (ARC_END - ARC_START) / SEGS;
  const floorYs = [0.25, 4.05, 7.85, 11.65];

  // Ground Floor Full Marble Slab (rectangular rear half z <= 0 + circular front cylinder -> ZERO jutting square corners outside curved glass!)
  box(interiorG, [24.0, 0.26, 10.0], [0, 0.12, -5.0], mats.marbleFloor, { uvScale: 6.0 });
  cylinder(interiorG, R_OUT - 0.1, R_OUT - 0.1, 0.25, [0, 0.115, 0], mats.marbleFloor, 36);

  for (const fy of [4.05, 7.85]) {
    box(interiorG, [24.0, 0.24, 6.6], [0, fy - 0.12, -0.3], mats.marbleFloor, { uvScale: 5.0 });
    box(interiorG, [7.95, 0.24, 6.2], [-8.10, fy - 0.12, -6.5], mats.marbleFloor, { uvScale: 2.5 });
    box(interiorG, [12.4, 0.24, 6.2], [5.8, fy - 0.12, -6.5], mats.marbleFloor, { uvScale: 3.0 });
    addFrontHalfDisc(interiorG, R_GLASS + 0.05, 0.21, fy - 0.125, mats.marbleFloor, 36, { uvScale: 5.0 });
    // Crisp white hotel drywall ceilings — leave stairwell atrium (`x = -4.1..-0.4, z = -9.6..-3.6`) open on 2F (`fy === 4.05`)!
    if (fy < 6.0) {
      box(interiorG, [23.6, 0.12, 3.6], [0, fy + 3.52, -1.8], mats.whiteWall);
      box(interiorG, [7.9, 0.12, 6.0], [-8.05, fy + 3.52, -6.6], mats.whiteWall);
      box(interiorG, [12.2, 0.12, 6.0], [5.70, fy + 3.52, -6.6], mats.whiteWall);
    } else {
      box(interiorG, [23.6, 0.12, 9.6], [0, fy + 3.52, -4.9], mats.whiteWall);
    }
    addFrontHalfDisc(interiorG, R_GLASS - 0.10, 0.12, fy + 3.52, mats.whiteWall, 36);
  }

  // Clean Architectural Podium Roof Slab (rear rectangle z <= 0 + circular front cylinder -> ZERO jutting triangular roof wings!)
  box(exteriorG, [24.2, 0.28, 10.0], [0, 11.49, -5.0], mats.podiumConc, { uvScale: 3.6 });
  cylinder(exteriorG, R_OUT - 0.15, R_OUT - 0.15, 0.26, [0, 11.48, 0], mats.podiumConc, 40);
  {
    const rfShape = new THREE.Shape();
    rfShape.moveTo(-12.1, -9.9);
    rfShape.lineTo(12.1, -9.9);
    rfShape.lineTo(12.1, 0);
    rfShape.absarc(0, 0, R_OUT - 0.16, 0, Math.PI, false);
    rfShape.lineTo(-12.1, -9.9);
    const rfGeo = new THREE.ShapeGeometry(rfShape, 40);
    rfGeo.rotateX(Math.PI * 0.5);
    const idxA = rfGeo.getIndex();
    if (idxA) {
      for (let i = 0; i < idxA.count; i += 3) {
        const b = idxA.getX(i + 1);
        idxA.setX(i + 1, idxA.getX(i + 2));
        idxA.setX(i + 2, b);
      }
      idxA.needsUpdate = true;
    }
    const posA = rfGeo.attributes.position;
    const uvArr = new Float32Array(posA.count * 2);
    for (let i = 0; i < posA.count; i++) {
      uvArr[i * 2] = posA.getX(i) / 3.4;
      uvArr[i * 2 + 1] = posA.getZ(i) / 3.4;
    }
    rfGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    rfGeo.computeVertexNormals();
    const rfMesh = new THREE.Mesh(rfGeo, mats.roofTile);
    rfMesh.position.y = 11.648;
    rfMesh.receiveShadow = true;
    exteriorG.add(rfMesh);
  }

  // Back Wall of Podium with Walkable Archway into 10-Story Tower (x = -11.0..-8.2)
  box(exteriorG, [1.2, 11.6, 0.38], [-11.6, 5.8, -9.8], mats.podiumConc);
  box(exteriorG, [20.4, 11.6, 0.38], [2.0, 5.8, -9.8], mats.podiumConc);
  for (const fy of [0.25, 4.05, 7.85]) {
    box(interiorG, [2.8, 0.72, 0.42], [-9.6, fy + 3.44, -9.8], mats.podiumConc);
    box(interiorG, [0.16, 3.12, 0.48], [-11.0, fy + 1.56, -9.8], mats.warmWood);
    box(interiorG, [0.16, 3.12, 0.48], [-8.2, fy + 1.56, -9.8], mats.warmWood);
    box(interiorG, [2.96, 0.16, 0.48], [-9.6, fy + 3.08, -9.8], mats.goldTrim);
  }
  const towerPortalTex = makeSignPlateTex('TOWER WING & FLATS', 'BANQUET · ELEVATORS · FLOORS 1–10', '#1e293b', '#facc15');
  for (const fy of [0.25, 4.05, 7.85]) {
    const signM = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 0.56),
      new THREE.MeshStandardMaterial({ map: towerPortalTex, emissive: 0xffffff, emissiveMap: towerPortalTex, emissiveIntensity: 0.45 }),
    );
    signM.position.set(-9.6, fy + 3.36, -9.56);
    interiorG.add(signM);
  }

  // Side walls run strictly in the rear straight section (z = -9.8 .. -2.2) so they never poke outside the curved glass cylinder!
  box(exteriorG, [0.38, 11.6, 7.8], [-12.2, 5.8, -6.0], mats.podiumConc);
  box(exteriorG, [0.38, 11.6, 7.8], [12.2, 5.8, -6.0], mats.podiumConc);

  // West Curved Cream-Sandstone Spandrel & Dark-Reflective Glass Wing rising cleanly BEHIND HERLAN & UCB (1:1 step_166_shot_1 & step_88_shot_1!)
  {
    const wingPts = [
      [-11.8, 5.1, -0.52],
      [-14.8, 6.1, -0.42],
      [-17.8, 6.8, -0.34],
    ];
    for (const [wx, wz, wyaw] of wingPts) {
      addRotBox(exteriorG, [3.70, 7.65, 1.45], [wx, 7.85, wz - 0.12], mats.slateWall, wyaw);
      for (const [fy, sh] of [[4.05, 0.74], [7.85, 0.74], [11.65, 0.86]]) {
        addRotBox(exteriorG, [3.78, sh, 1.95], [wx, fy, wz], mats.podiumConc, wyaw, { uvScale: 1.5 });
        addRotBox(exteriorG, [3.82, 0.10, 0.20], [wx, fy + sh * 0.44, wz + 0.96], mats.towerWhite, wyaw);
      }
      for (const gy of [5.95, 9.75]) {
        addRotBox(exteriorG, [3.70, 3.10, 0.10], [wx, gy, wz + 0.82], mats.greenGlass, wyaw, { castShadow: false });
        for (const mOff of [-1.15, 0, 1.15]) {
          addRotBox(exteriorG, [0.06, 3.14, 0.15], [wx + Math.cos(wyaw) * mOff, gy, wz - Math.sin(wyaw) * mOff + 0.84], mats.chrome, wyaw);
        }
      }
      addRotBox(exteriorG, [0.38, 7.8, 0.42], [wx - 1.76, 7.9, wz + 0.76], mats.podiumConc, wyaw);
      placeRoyalSplitAC(exteriorG, [wx + 0.95, 8.58, wz + 1.04], wyaw);
      placeRoyalSplitAC(exteriorG, [wx + 0.95, 4.78, wz + 1.04], wyaw);
    }
  }

  // Curved Facade Slabs, Glass, Columns & Exterior AC Units
  for (let i = 0; i < SEGS; i++) {
    const a0 = ARC_START + i * stepAng;
    const am = a0 + stepAng * 0.5;
    const sinA = Math.sin(am);
    const cosA = Math.cos(am);

    for (let fl = 0; fl < floorYs.length; fl++) {
      const fy = floorYs[fl];
      const slabH = fl === 0 ? 0.32 : (fl === 3 ? 0.88 : 0.72);
      const slabD = 2.4;
      const rMid = R_OUT - slabD * 0.5;
      const segW = rMid * stepAng + 0.16;
      addRotBox(exteriorG, [segW, slabH, slabD], [sinA * rMid, fy, cosA * rMid], mats.podiumConc, am, { uvScale: 1.5 });
      addRotBox(exteriorG, [segW + 0.04, 0.10, 0.22], [sinA * (R_OUT + 0.04), fy + slabH * 0.44, cosA * (R_OUT + 0.04)], mats.towerWhite, am);
    }

    const glassW = R_GLASS * stepAng + 0.06;
    for (let fl = 0; fl < 3; fl++) {
      if (fl === 0 && Math.abs(am) < 0.28) continue;
      if (fl === 1 && am >= -0.46 && am <= 0.10) continue; // Open into 2F Sapphire Glazed Bay!
      const yBot = floorYs[fl] + 0.26;
      const yTop = floorYs[fl + 1] - 0.34;
      const gh = yTop - yBot;
      const gy = (yBot + yTop) * 0.5;
      addRotBox(exteriorG, [glassW, gh, 0.10], [sinA * R_GLASS, gy, cosA * R_GLASS], mats.greenGlass, am, { castShadow: false });
      for (const mOff of [-0.25, 0.25]) {
        const ma = am + mOff * stepAng;
        addRotBox(exteriorG, [0.06, gh, 0.16], [Math.sin(ma) * (R_GLASS + 0.03), gy, Math.cos(ma) * (R_GLASS + 0.03)], mats.chrome, ma);
      }
    }

    if (i % 2 === 0 || i === SEGS - 1) {
      const colA = i === SEGS - 1 ? a0 + stepAng : a0;
      addRotBox(exteriorG, [0.38, 11.6, 0.42], [Math.sin(colA) * R_COL, 5.8, Math.cos(colA) * R_COL], mats.podiumConc, colA);
    }

    if (i >= 1 && i <= SEGS - 2 && i % 2 === 1) {
      // Skip 2nd-floor AC where the projecting entrance bay sits (`i = 7, 9`), and stack realistic double condensers like step_88_shot_1!
      for (const acY of [4.76, 8.56]) {
        if (acY < 6.0 && (i === 7 || i === 9)) continue;
        placeRoyalSplitAC(exteriorG, [sinA * (R_COL + 0.04), acY, cosA * (R_COL + 0.04)], am);
        if (i === 3 || i === 5 || i === 13) {
          placeRoyalSplitAC(exteriorG, [sinA * (R_COL + 0.04), acY + 0.56, cosA * (R_COL + 0.04)], am);
        }
      }
    }
  }

  const rimTex = makeCurvedRimBannerTex();
  const rimMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(R_OUT + 0.12, R_OUT + 0.12, 0.82, 28, 1, true, -0.92, 1.84),
    new THREE.MeshStandardMaterial({ map: rimTex, transparent: true, emissive: 0xffffff, emissiveMap: rimTex, emissiveIntensity: 0.25 }),
  );
  rimMesh.position.y = 11.68;
  exteriorG.add(rimMesh);

  // Authentic Street View Projecting 2nd-Floor Frameless Glazed Entrance Bay (1:1 step_104_shot_1: semi-transparent sky-reflective glass + 6 glowing circular ceiling rings + warm sandstone fascia!)
  const bayGlC = document.createElement('canvas');
  bayGlC.width = 512; bayGlC.height = 256;
  const bayGlCtx = bayGlC.getContext('2d');
  const bayGlG = bayGlCtx.createLinearGradient(0, 0, 512, 256);
  bayGlG.addColorStop(0, 'rgba(148,184,212,0.52)');
  bayGlG.addColorStop(0.45, 'rgba(38,62,74,0.44)');
  bayGlG.addColorStop(1, 'rgba(20,34,38,0.56)');
  bayGlCtx.fillStyle = bayGlG; bayGlCtx.fillRect(0, 0, 512, 256);
  bayGlCtx.fillStyle = 'rgba(255,255,255,0.20)';
  bayGlCtx.beginPath(); bayGlCtx.moveTo(110, 0); bayGlCtx.lineTo(195, 0); bayGlCtx.lineTo(95, 256); bayGlCtx.lineTo(15, 256); bayGlCtx.closePath(); bayGlCtx.fill();
  bayGlCtx.beginPath(); bayGlCtx.moveTo(340, 0); bayGlCtx.lineTo(395, 0); bayGlCtx.lineTo(300, 256); bayGlCtx.lineTo(245, 256); bayGlCtx.closePath(); bayGlCtx.fill();
  const bayGlTex = new THREE.CanvasTexture(bayGlC); bayGlTex.colorSpace = THREE.SRGBColorSpace;
  const bayGlassMat = new THREE.MeshPhysicalMaterial({
    map: bayGlTex,
    roughness: 0.08,
    metalness: 0.14,
    clearcoat: 0.65,
    envMapIntensity: 0.55,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const darkBronzeTrim = new THREE.MeshStandardMaterial({ color: 0x262420, roughness: 0.30, metalness: 0.78 });
  const bayRoofBrick = new THREE.MeshStandardMaterial({ color: 0x9b3e30, roughness: 0.76 });
  box(exteriorG, [8.4, 0.62, 3.45], [-2.2, 3.88, 12.82], mats.podiumConc, { uvScale: 1.4 });
  box(exteriorG, [8.4, 0.22, 3.45], [-2.2, 7.54, 12.82], mats.podiumConc, { uvScale: 1.4 });
  box(exteriorG, [8.14, 0.10, 3.24], [-2.2, 7.41, 12.82], mats.crispWhite);
  // Side sandstone piers + upper header leaving a wide 5.6m walkable portal from Sapphire Restaurant into the 2F Glazed Bay!
  box(exteriorG, [1.20, 3.28, 0.22], [-5.60, 5.75, 11.20], mats.reliefWall);
  box(exteriorG, [1.20, 3.28, 0.22], [1.20, 5.75, 11.20], mats.reliefWall);
  box(exteriorG, [8.00, 0.46, 0.22], [-2.20, 7.16, 11.20], mats.reliefWall);
  box(exteriorG, [8.46, 0.08, 3.50], [-2.2, 7.68, 12.82], bayRoofBrick);
  const bayFrontGlass = new THREE.Mesh(new THREE.PlaneGeometry(8.16, 3.24), bayGlassMat);
  bayFrontGlass.position.set(-2.2, 5.78, 14.45);
  exteriorG.add(bayFrontGlass);
  for (const sgn of [-1, 1]) {
    const baySideGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 3.24), bayGlassMat);
    baySideGlass.position.set(-2.2 + sgn * 4.08, 5.78, 13.28);
    baySideGlass.rotation.y = sgn * Math.PI * 0.5;
    exteriorG.add(baySideGlass);
  }
  for (const mx of [-6.28, -3.56, -0.84, 1.88]) {
    box(exteriorG, [0.055, 3.30, 0.12], [mx, 5.78, 14.46], darkBronzeTrim);
  }
  box(exteriorG, [8.22, 0.06, 0.12], [-2.2, 7.42, 14.46], darkBronzeTrim);
  box(exteriorG, [8.22, 0.06, 0.12], [-2.2, 4.18, 14.46], darkBronzeTrim);
  // 2x3 Grid of Glowing Circular Ceiling Chandeliers clearly visible inside the 2nd-floor glazed bay (exact step_104_shot_1!)
  for (const rz of [12.35, 13.55]) {
    for (const rx of [-4.7, -2.2, 0.3]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 8, 24), mats.ledWhite);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(rx, 7.34, rz);
      exteriorG.add(ring);
    }
  }
  for (const cx of [-5.2, -2.2, 0.8]) {
    box(exteriorG, [0.46, 3.65, 0.46], [cx, 1.84, 12.5], mats.podiumConc, { uvScale: 1.4 });
  }
  // Warm golden lobby portal + festive red/gold floral welcome garland visible under the bay (exact step_104_shot_1!)
  box(exteriorG, [3.6, 0.24, 0.24], [-2.2, 2.76, 11.75], mats.herlanRed);
  box(exteriorG, [3.4, 0.10, 0.28], [-2.2, 2.68, 11.78], mats.goldTrim);
  for (const lx of [-4.2, -2.2, -0.2]) {
    cylinder(exteriorG, 0.15, 0.15, 0.05, [lx, 3.55, 13.2], mats.ledWarm, 10);
  }
  box(interiorG, [2.6, 0.025, 1.8], [0, 0.27, 11.6], mats.redCarpet);
  box(interiorG, [1.35, 2.75, 0.06], [-2.15, 1.65, 11.6], mats.clearGlass);
  box(interiorG, [1.35, 2.75, 0.06], [2.15, 1.65, 11.6], mats.clearGlass);
  if (_activeDoorSystem) {
    _activeDoorSystem.addSlidingGlassDoor({
      parent: interiorG,
      x: 0,
      y: 0.25,
      z: 11.62,
      width: 2.86,
      height: 2.66,
      axis: 'x',
      label: 'Hotel Royal Main Entrance',
      autoOpen: true,
      triggerDist: 3.25,
      frameMat: mats.chrome,
      glassMat: mats.clearGlass,
      trimMat: mats.goldTrim,
    });
  }

  /* ==========================================================================
   * 3. GROUND FLOOR PODIUM (y = 0.25m): 1:1 AUTHENTIC HOTEL ROYAL MAIN LOBBY
   *    Modeled directly from real photo `step_32_shot_1.png`:
   *    - Smooth matte-white drywall ceiling with round recessed chrome downlights
   *      + curved reflective mirrored soffit band above Reception & columns!
   *    - Curved black-granite entrance border, cream tile concourse with dark square
   *      inlays, pale-blue corridor stripe & center geometric tile medallion!
   *    - Two full-height mirror-clad square columns wrapped in sloped red-brick
   *      planter bases with 4 terracotta potted indoor plants each!
   *    - Glossy black reception desk on glowing white backlit kickplate + Canary-Yellow,
   *      White Mountain-Peak, Lavender & Crimson geometric backdrop wall!
   *    - Raised dark-granite Waiting Lounge on East side with dark leather sofas!
   * ======================================================================== */
  const y0 = 0.25;
  const ftLobby = getFurnitureTextures();
  const mintSageWallMat = new THREE.MeshStandardMaterial({
    color: 0xd0dbc4,
    map: gypsumPlasterTex,
    roughness: 0.78,
    metalness: 0.02,
    envMapIntensity: 0.30,
  });
  mintSageWallMat.userData.uvScale = 2.05;
  attachDerivedPBRMaps(mintSageWallMat, gypsumPlasterTex, { size: 512, strength: 2.0, roughBase: 0.78, roughSpread: 0.15, normalScale: 0.52 });
  loadRoyalTex('assets/royal_more/textures/royal_suite_plaster.webp', [1, 1], (loaded) => {
    mintSageWallMat.color.setHex(0xcdd9c1);
    mintSageWallMat.map = loaded;
    attachDerivedPBRMaps(mintSageWallMat, loaded, { size: 512, strength: 2.35, roughBase: 0.78, roughSpread: 0.16, normalScale: 0.68 });
    mintSageWallMat.needsUpdate = true;
  });
  const lobbyBrickMat = new THREE.MeshStandardMaterial({ color: 0xa84638, roughness: 0.78 });
  loadRoyalTex('assets/royal_more/textures/red_brick_pillar.webp', [2, 1], (loaded) => {
    lobbyBrickMat.color.setHex(0xd8b4ac);
    lobbyBrickMat.map = loaded;
    attachDerivedPBRMaps(lobbyBrickMat, loaded, { strength: 2.2, roughBase: 0.78, normalScale: 0.65 });
    lobbyBrickMat.needsUpdate = true;
  });
  const paleBlueTileMat = new THREE.MeshPhysicalMaterial({ color: 0x7da2c4, roughness: 0.18, clearcoat: 0.75 });
  const lobbyBlackTileMat = new THREE.MeshPhysicalMaterial({ color: 0x22252a, roughness: 0.14, metalness: 0.08, clearcoat: 0.88 });

  // Interior Satin-Ivory & Mint-Sage Wall Linings + Mahogany Skirting on Podium Rear & Side Walls (ZERO raw exterior concrete inside!)
  for (const [fyL, hL] of [[0.25, 3.50], [4.05, 3.48], [7.85, 3.48]]) {
    const wMat = fyL < 1.0 ? mintSageWallMat : ftLobby.wallpaperMat;
    box(interiorG, [0.04, hL, 7.6], [-11.98, fyL + hL * 0.5, -5.9], wMat);
    box(interiorG, [0.04, hL, 7.6], [11.98, fyL + hL * 0.5, -5.9], wMat);
    box(interiorG, [15.8, hL, 0.04], [4.0, fyL + hL * 0.5, -9.58], wMat);
    box(interiorG, [0.06, 0.12, 7.6], [-11.96, fyL + 0.06, -5.9], mats.mahogany);
    box(interiorG, [0.06, 0.12, 7.6], [11.96, fyL + 0.06, -5.9], mats.mahogany);
    if (fyL < 1.0) {
      box(interiorG, [15.8, 0.12, 0.06], [4.0, fyL + 0.06, -9.56], mats.mahogany);
    } else {
      // Keep rear baseboard clear of open stairwell void (`x = -4.12..-0.45`) on 2F & 3F!
      box(interiorG, [12.3, 0.12, 0.06], [5.75, fyL + 0.06, -9.56], mats.mahogany);
    }
  }

  // 1) Smooth Warm Indirect-GI Drywall Main Ceiling (with true open stairwell atrium cutout `x = -4.1..-0.4, z = -9.6..-3.6`!) + Mirror Soffit Band!
  box(interiorG, [23.6, 0.14, 3.6], [0, 3.82, -1.8], ftLobby.warmCeilingMat);
  box(interiorG, [7.9, 0.14, 6.0], [-8.05, 3.82, -6.6], ftLobby.warmCeilingMat);
  box(interiorG, [12.2, 0.14, 6.0], [5.70, 3.82, -6.6], ftLobby.warmCeilingMat);
  addFrontHalfDisc(interiorG, R_GLASS - 0.08, 0.12, 3.81, ftLobby.warmCeilingMat, 36);
  // Curved reflective mirror soffit band over reception & central column bay (`step_32_shot_1.png`, clear of stairwell!)
  box(interiorG, [15.8, 0.08, 5.0], [-3.8, 3.73, -0.8], mats.slateWall);
  box(interiorG, [15.4, 0.06, 4.6], [-3.8, 3.71, -0.8], ftLobby.indoorMirrorMat);
  for (const dz of [-6.5, -2.5, 1.5, 5.5, 8.5]) {
    for (const dx of [-7.5, -3.5, 0.5, 4.5, 8.2]) {
      if (dz > 0 && Math.hypot(dx, dz) > 10.6) continue;
      if (dz <= -3.5 && dx > -4.2 && dx < -0.2) continue;
      cylinder(interiorG, 0.14, 0.16, 0.03, [dx, 3.70, dz], mats.chrome, 12);
      cylinder(interiorG, 0.10, 0.10, 0.035, [dx, 3.695, dz], mats.ledWarm, 10);
    }
  }

  // 2) Lobby Floor Pattern: Smooth Polished Curved Dark-Granite Perimeter Ribbon (aligned to +Z curved front glass!) + Geometric Medallion + Blue Stripe + Square Inlays!
  const entryArc = new THREE.Mesh(
    new THREE.RingGeometry(9.85, 11.82, 44, 1, Math.PI - 0.06, Math.PI + 0.12),
    lobbyBlackTileMat,
  );
  entryArc.rotation.x = -Math.PI * 0.5;
  entryArc.position.set(0, y0 + 0.012, 0);
  interiorG.add(entryArc);
  box(interiorG, [2.65, 0.014, 2.65], [0.2, y0 + 0.008, -0.8], lobbyBlackTileMat);
  box(interiorG, [1.35, 0.016, 1.35], [0.2, y0 + 0.009, -0.8], mats.marbleFloor);
  box(interiorG, [0.55, 0.018, 0.55], [0.2, y0 + 0.010, -0.8], lobbyBlackTileMat);
  box(interiorG, [14.8, 0.012, 0.22], [-1.8, y0 + 0.007, -3.4], paleBlueTileMat);
  for (const [ix, iz] of [[-4.8, 4.6], [-0.4, 5.2], [3.6, 4.6], [-5.2, -1.2], [4.2, -1.2]]) {
    box(interiorG, [0.48, 0.013, 0.48], [ix, y0 + 0.0075, iz], lobbyBlackTileMat);
  }

  // 3) Two Iconic Full-Height Beveled Mirror Columns with Asymmetric Diagonal Red-Brick Planter Skirts & Lush Areca Palms!
  const brickSlopeSh = new THREE.Shape();
  brickSlopeSh.moveTo(-0.46, 0);
  brickSlopeSh.lineTo(0.46, 0);
  brickSlopeSh.lineTo(0.46, 1.38);
  brickSlopeSh.lineTo(-0.46, 0.58);
  brickSlopeSh.closePath();
  const brickSlopeGeo = new THREE.ExtrudeGeometry(brickSlopeSh, { depth: 0.92, bevelEnabled: false });
  brickSlopeGeo.translate(0, 0, -0.46);

  for (const [colIdx, [colX, colZ]] of [[-2.8, 2.6], [2.8, 2.6]].entries()) {
    box(interiorG, [0.70, 3.50, 0.70], [colX, y0 + 1.75, colZ], ftLobby.indoorMirrorMat);
    for (const [cxOff, czOff] of [[-0.355, -0.355], [0.355, -0.355], [-0.355, 0.355], [0.355, 0.355]]) {
      box(interiorG, [0.025, 3.50, 0.025], [colX + cxOff, y0 + 1.75, colZ + czOff], mats.chrome);
    }
    const planterM = new THREE.Mesh(brickSlopeGeo, lobbyBrickMat);
    planterM.position.set(colX, y0, colZ);
    planterM.rotation.y = Math.PI * 0.5;
    interiorG.add(planterM);
    for (const [pIdx, [px, pz]] of [[-0.58, 0.52], [0.58, 0.52], [-0.58, -0.52], [0.58, -0.52]].entries()) {
      addIndoorPottedPlant(interiorG, mats, colX + px, y0, colZ + pz, 1.12, colIdx * 4 + pIdx);
    }
  }

  // 4) Glossy Jet-Black Front Desk Reception Counter + Glowing White Kickplate + Yellow/White/Lavender Feature Wall!
  const recWallTex = makeLobbyReceptionWallTex();
  const recWallMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(8.8, 3.48),
    new THREE.MeshStandardMaterial({ map: recWallTex, roughness: 0.55 }),
  );
  recWallMesh.position.set(-11.92, y0 + 1.74, -1.5);
  recWallMesh.rotation.y = Math.PI * 0.5;
  interiorG.add(recWallMesh);
  // 3D Silver-Framed Frosted Office Doorway + CCTV Dome on Reception Feature Wall (`step_32_shot_1.png`!)
  box(interiorG, [0.06, 2.15, 0.92], [-11.90, y0 + 1.08, -3.55], mats.chrome);
  box(interiorG, [0.07, 2.02, 0.80], [-11.89, y0 + 1.05, -3.55], ftLobby.indoorMirrorMat);
  const cctv = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mats.blackGloss);
  cctv.position.set(-11.85, y0 + 2.55, -0.8);
  interiorG.add(cctv);

  // Segmented Glossy Black Reception Counter (`x = -9.0, z = -4.8..+2.0`) with bright white backlit lower recess!
  box(interiorG, [0.92, 0.78, 6.6], [-9.05, y0 + 0.39, -1.4], mats.crispWhite);
  box(interiorG, [0.06, 0.68, 6.4], [-8.58, y0 + 0.38, -1.4], mats.ledWhite);
  for (const cz of [-3.6, -1.4, 0.8]) {
    box(interiorG, [1.08, 0.38, 2.08], [-8.98, y0 + 0.94, cz], mats.blackGloss);
  }
  box(interiorG, [1.14, 0.05, 6.72], [-8.98, y0 + 1.15, -1.4], lobbyBlackTileMat);
  for (const mz of [-3.2, -0.4]) {
    box(interiorG, [0.12, 0.36, 0.54], [-9.18, y0 + 1.36, mz], mats.blackGloss);
  }
  const deskLamp = createTableLamp(mats);
  deskLamp.position.set(-8.92, y0 + 1.17, 1.15);
  deskLamp.scale.setScalar(0.82);
  interiorG.add(deskLamp);
  // Brass Reception Bell, Guest Check-In Register, Credit-Card/bKash POS Terminal!
  cylinder(interiorG, 0.045, 0.055, 0.04, [-8.72, y0 + 1.19, -0.85], mats.goldTrim, 12);
  box(interiorG, [0.34, 0.02, 0.44], [-8.78, y0 + 1.18, -1.45], mats.darkLeather);
  box(interiorG, [0.11, 0.06, 0.16], [-8.72, y0 + 1.20, -2.15], mats.blackGloss);
  // 4 International World Clocks (`KHULNA · LONDON · NEW YORK · DUBAI`), Foreign Exchange Board & Brass Key-Card Rack!
  const worldForex = createWorldClocksAndForexBoard(mats);
  worldForex.position.set(-11.88, y0 + 2.52, -2.25);
  interiorG.add(worldForex);
  // VIP Brass Queue Stanchions w/ Velvet Rope + Brass Birdcage Bellhop Luggage Cart!
  const recRope = createVelvetRopeStanchions(mats, 3, 1.55);
  recRope.position.set(-7.35, y0, -1.4);
  interiorG.add(recRope);
  const bellCart = createBellhopLuggageCart(mats);
  bellCart.position.set(-6.6, y0, 4.2);
  bellCart.rotation.y = 0.42;
  interiorG.add(bellCart);
  // Grand 3-Tier Crystal & Gold Chandelier + Two-Tier Marble & Golden Urn Floral Centerpiece Table beneath!
  const lobbyChand = createCrystalLobbyChandelier(mats, 1.22);
  lobbyChand.position.set(0.2, 3.72, -0.8);
  interiorG.add(lobbyChand);
  const lobbyFloral = createLobbyCenterpieceFloralTable(mats);
  lobbyFloral.position.set(0.2, y0, -0.8);
  interiorG.add(lobbyFloral);
  // Walk-Through Airport-Grade Hotel Security Archway inside Front Doors (`1.44m` wide walkable clear opening!)
  box(interiorG, [0.10, 2.22, 0.42], [-0.78, y0 + 1.11, 10.55], mats.concrete);
  box(interiorG, [0.10, 2.22, 0.42], [0.78, y0 + 1.11, 10.55], mats.concrete);
  box(interiorG, [1.66, 0.18, 0.44], [0, y0 + 2.24, 10.55], mats.slateWall);
  box(interiorG, [0.36, 0.05, 0.46], [0, y0 + 2.24, 10.55], mats.ledWarm);
  // Dedicated International Concierge & Sundarbans Travel Desk (with 5 Courtesy Flags & Chairs!) + Lobby Café!
  const concDesk = createInternationalConciergeDesk(mats);
  concDesk.position.set(-5.8, y0, 8.2);
  interiorG.add(concDesk);
  const concTex = makeSignPlateTex('CONCIERGE & TRAVEL DESK', 'SUNDARBANS SAFARI · AIRPORT TRANSFER · RENT-A-CAR', '#0f172a', '#facc15');
  const concSign = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.36), new THREE.MeshStandardMaterial({ map: concTex, emissive: 0xffffff, emissiveMap: concTex, emissiveIntensity: 0.4 }));
  concSign.position.set(-5.8, y0 + 0.62, 7.80);
  concSign.rotation.y = Math.PI;
  interiorG.add(concSign);
  const lobbyCafe = createBakeryCoffeeBar(mats, 3.1);
  lobbyCafe.position.set(4.8, y0, 8.4);
  lobbyCafe.rotation.y = -2.65;
  interiorG.add(lobbyCafe);

  addIndoorPottedPlant(interiorG, mats, -8.85, y0, 2.55, 1.08, 9);
  const fxTex = makeSignPlateTex('RECEPTION · FRONT DESK', '24H CHECK-IN · CONCIERGE · FOREIGN EXCHANGE', '#0f172a', '#facc15');
  const fxPlate = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.44), new THREE.MeshStandardMaterial({ map: fxTex, emissive: 0xffffff, emissiveMap: fxTex, emissiveIntensity: 0.35 }));
  fxPlate.position.set(-8.42, y0 + 0.95, -1.4);
  fxPlate.rotation.y = Math.PI * 0.5;
  interiorG.add(fxPlate);

  // 5) Raised Dark-Granite Waiting Lounge Platform on East Side (`x = 6.2..11.4, z = -1.6..+7.0` — exact step_32_shot_1.png!)
  const loungeY = y0 + 0.16;
  box(interiorG, [5.2, 0.16, 8.6], [8.8, y0 + 0.08, 2.7], lobbyBlackTileMat);
  box(interiorG, [0.05, 0.03, 8.62], [6.20, y0 + 0.16, 2.7], mats.chrome);
  placeSofa(interiorG, mats, 9.9, loungeY, 4.4, 3.2, -Math.PI * 0.5, true);
  placeSofa(interiorG, mats, 9.9, loungeY, 0.4, 3.0, -Math.PI * 0.5, true);
  placeSofa(interiorG, mats, 7.8, loungeY, 6.2, 2.2, Math.PI, true);
  for (const tz of [4.4, 0.4]) {
    box(interiorG, [1.55, 0.014, 2.25], [8.2, loungeY + 0.008, tz], ftLobby.suiteRugMat);
    box(interiorG, [0.72, 0.42, 1.25], [8.1, loungeY + 0.21, tz], mats.warmWood);
    box(interiorG, [0.76, 0.03, 1.29], [8.1, loungeY + 0.43, tz], mats.clearGlass);
    box(interiorG, [0.28, 0.02, 0.38], [8.1, loungeY + 0.455, tz - 0.18], mats.mahogany);
    cylinder(interiorG, 0.045, 0.035, 0.07, [8.1, loungeY + 0.50, tz - 0.24], ftLobby.porcelainMat, 10);
    cylinder(interiorG, 0.06, 0.075, 0.14, [8.1, loungeY + 0.52, tz + 0.22], mats.goldTrim, 10);
  }
  const lobbyKiosk = createInteractiveLobbyDirectoryKiosk(mats);
  lobbyKiosk.position.set(-8.35, y0, -7.85);
  lobbyKiosk.rotation.y = 0.46;
  interiorG.add(lobbyKiosk);
  // Wall-mounted red fire extinguisher w/ black hose, 4-tier stainless magazine rack & 3D oscillating stand fan (`step_32_shot_1.png`!)
  cylinder(interiorG, 0.085, 0.085, 0.48, [4.8, y0 + 1.35, -9.46], mats.herlanRed, 12);
  cylinder(interiorG, 0.03, 0.03, 0.08, [4.8, y0 + 1.62, -9.46], mats.chrome, 8);
  box(interiorG, [0.56, 1.05, 0.28], [5.55, y0 + 0.52, -9.36], mats.chrome);
  const standFan = createPedestalOscillatingFan(mats);
  standFan.position.set(6.45, loungeY, -0.75);
  standFan.rotation.y = -0.65;
  interiorG.add(standFan);
  addIndoorPottedPlant(interiorG, mats, 6.45, loungeY, -1.35, 0.95, 11);

  // Backlit Sundarbans Royal Bengal Tiger Wood-Framed Wall Relief + Duty-Free Boutique, 24/7 ATM & Heritage Art!
  box(interiorG, [3.4, 2.55, 0.12], [7.2, y0 + 1.62, -9.52], mats.warmWood);
  const tigerMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 2.35), mats.tigerJaali);
  tigerMesh.position.set(7.2, y0 + 1.62, -9.44);
  interiorG.add(tigerMesh);

  const boutiqueAtm = createDutyFreeBoutiqueAndATM(mats);
  boutiqueAtm.position.set(2.05, y0, -9.05);
  interiorG.add(boutiqueAtm);
  const boutTex = makeSignPlateTex('ROYAL BOUTIQUE & SOUVENIRS', 'PERFUME · KHULNA HANDICRAFTS · 24/7 ATM', '#0f172a', '#facc15');
  const boutSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 0.38),
    new THREE.MeshStandardMaterial({ map: boutTex, emissive: 0xffffff, emissiveMap: boutTex, emissiveIntensity: 0.45 }),
  );
  boutSign.position.set(1.55, y0 + 2.48, -9.52);
  interiorG.add(boutSign);

  const eastMosqueArt = createFramedHeritageArtwork(mats, 1.68, 1.08, 'mosque', true);
  eastMosqueArt.position.set(11.90, y0 + 2.02, -5.2);
  eastMosqueArt.rotation.y = -Math.PI * 0.5;
  interiorG.add(eastMosqueArt);

  // Upgraded Grand Podium 3D Reception Elevator (sliding stainless doors + LED indicator) & Architectural U-Staircase (GF -> 2F -> 3F)!
  const podiumLift = buildGrandPodiumStaircaseAndLift(interiorG, mats, ftLobby);

  /* ==========================================================================
   * 4. 2ND FLOOR PODIUM (y = 4.05m): "SAPPHIRE" MULTI-CUISINE RESTAURANT
   *    Modeled 1:1 from real photo `step_89.png` + `hotelroyalintl.com.bd`:
   *    - White rectangular coffered grid ceiling + warm golden perimeter cove
   *    - Horizontal warm teak/walnut wood-slat frieze above windows & wrapping pillars!
   *    - Square 2-layer Black + Tan diamond tablecloth dining sets with upright
   *      folded white cloth napkins (including inside the projecting 2F glass bay!)
   *    - Stainless-steel domed Breakfast & Dinner Buffet Counter (`7–11 AM` / `12–10 PM`)!
   * ======================================================================== */
  const y1 = 4.05;
  const sapphireCoveGoldMat = new THREE.MeshStandardMaterial({ color: 0xc99c46, emissive: 0xb88628, emissiveIntensity: 0.22, roughness: 0.62 });
  // Split 2F ceiling cleanly around the open Podium Stairwell Atrium (`x = -4.1..-0.4, z = -9.6..-3.6`)!
  box(interiorG, [23.6, 0.14, 3.6], [0, y1 + 3.60, -1.8], ftLobby.warmCeilingMat);
  box(interiorG, [7.9, 0.14, 6.0], [-8.05, y1 + 3.60, -6.6], ftLobby.warmCeilingMat);
  box(interiorG, [12.2, 0.14, 6.0], [5.70, y1 + 3.60, -6.6], ftLobby.warmCeilingMat);
  addFrontHalfDisc(interiorG, R_GLASS - 0.10, 0.10, y1 + 3.56, ftLobby.warmCeilingMat, 36);
  // Dense 1.8m × 1.8m White Coffered Grid Ceiling + Recessed Warm Downlights (trimmed cleanly clear of stairwell atrium!)
  for (let cx = -9.0; cx <= 9.1; cx += 1.8) {
    const maxZ = Math.sqrt(Math.max(4, 11.2 * 11.2 - cx * cx)) - 0.2;
    const minZ = (cx > -4.25 && cx < -0.35) ? -3.58 : -9.4;
    const beamLen = maxZ - minZ;
    const beamMidZ = (minZ + maxZ) * 0.5;
    box(interiorG, [0.18, 0.18, beamLen], [cx, y1 + 3.44, beamMidZ], mats.crispWhite);
  }
  for (let cz = -7.2; cz <= 9.2; cz += 1.8) {
    const halfW = cz <= 0 ? 11.2 : (Math.sqrt(Math.max(4, 11.2 * 11.2 - cz * cz)) - 0.2);
    if (cz < -3.55) {
      // Split beam into West (-11.2..-4.15) & East (-0.42..+11.2) around stairwell opening!
      box(interiorG, [7.05, 0.18, 0.18], [-7.675, y1 + 3.44, cz], mats.crispWhite);
      box(interiorG, [11.62, 0.18, 0.18], [5.39, y1 + 3.44, cz], mats.crispWhite);
    } else {
      box(interiorG, [halfW * 2, 0.18, 0.18], [0, y1 + 3.44, cz], mats.crispWhite);
    }
  }
  // Recessed Warm Chrome Downlights flush-visible inside every Coffered Grid Bay (`step_89.png`, skip stairwell void!)
  for (let dx = -8.1; dx <= 8.2; dx += 1.8) {
    for (let dz = -6.3; dz <= 8.2; dz += 1.8) {
      if (dz > 0 && Math.hypot(dx, dz) > 10.4) continue;
      if (dz < -3.5 && dx > -4.3 && dx < -0.3) continue;
      cylinder(interiorG, 0.14, 0.16, 0.03, [dx, y1 + 3.40, dz], mats.chrome, 12);
      cylinder(interiorG, 0.105, 0.105, 0.036, [dx, y1 + 3.382, dz], mats.ledWarm, 10);
    }
  }

  // Warm Golden-Ochre Perimeter Soffit + Horizontal Walnut Wood-Slat Window Frieze + Split AC Cassettes (`step_89.png`!)
  for (let i = 1; i < SEGS - 1; i++) {
    const am = ARC_START + (i + 0.5) * stepAng;
    if (am >= -0.46 && am <= 0.10) continue;
    const wSeg = (R_GLASS - 0.16) * stepAng + 0.04;
    addRotBox(interiorG, [wSeg + 0.04, 0.16, 0.56], [Math.sin(am) * (R_GLASS - 0.36), y1 + 3.38, Math.cos(am) * (R_GLASS - 0.36)], sapphireCoveGoldMat, am);
    for (let sy = 2.82; sy <= 3.32; sy += 0.075) {
      addRotBox(interiorG, [wSeg, 0.042, 0.06], [Math.sin(am) * (R_GLASS - 0.15), y1 + sy, Math.cos(am) * (R_GLASS - 0.15)], mats.warmWood, am);
    }
    if (i % 4 === 2) {
      addRotBox(interiorG, [1.55, 0.26, 0.36], [Math.sin(am) * (R_GLASS - 0.42), y1 + 3.24, Math.cos(am) * (R_GLASS - 0.42)], mats.acUnit, am);
    }
  }

  // Horizontal Wood-Slat Wrapped Structural Restaurant Columns (`step_89.png`!)
  for (const [px, pz] of [[-5.5, 4.5], [3.5, 4.5], [-5.5, -1.5], [3.5, -1.5]]) {
    box(interiorG, [0.68, 3.52, 0.68], [px, y1 + 1.76, pz], mats.mahogany);
    for (let sy = 0.14; sy <= 3.40; sy += 0.09) {
      box(interiorG, [0.73, 0.048, 0.73], [px, y1 + sy, pz], mats.warmWood);
    }
  }

  // Sapphire Breakfast & Multi-Cuisine Buffet Counter + Illuminated Bakery/Pastry & Espresso Bar + Hostess Podium!
  const buffet = createSapphireBuffetCounter(mats, 5.8);
  buffet.position.set(9.4, y1, 0.8);
  buffet.rotation.y = -Math.PI * 0.5;
  interiorG.add(buffet);

  const sapphBakery = createBakeryCoffeeBar(mats, 3.6);
  sapphBakery.position.set(6.2, y1, -7.8);
  interiorG.add(sapphBakery);

  // Octagonal Marble & Brass Cold-Salad Island + Live Chef Teppanyaki Station + Carved Mahogany Jali Screens!
  const saladIsland = createSaladAndDessertIsland(mats);
  saladIsland.position.set(1.15, y1, -0.55);
  interiorG.add(saladIsland);

  const liveChef = createLiveShowCookingStation(mats);
  liveChef.position.set(5.4, y1, -4.5);
  liveChef.rotation.y = -0.45;
  interiorG.add(liveChef);

  const jaliWest = createCarvedJaliDividerScreen(mats, 2.25, 2.12);
  jaliWest.position.set(-6.4, y1, -0.2);
  jaliWest.rotation.y = 0.38;
  interiorG.add(jaliWest);

  const jaliEast = createCarvedJaliDividerScreen(mats, 2.25, 2.12);
  jaliEast.position.set(4.1, y1, 3.3);
  jaliEast.rotation.y = Math.PI * 0.5;
  interiorG.add(jaliEast);

  const sapphArt = createFramedHeritageArtwork(mats, 1.58, 1.02, 'sundarbans', true);
  sapphArt.position.set(1.8, y1 + 2.02, -9.50);
  interiorG.add(sapphArt);

  // Maitre D' / Hostess Welcome Menu Podium + 2 Crystal Pendant Chandeliers!
  box(interiorG, [0.54, 1.08, 0.46], [-4.8, y1 + 0.54, -4.4], mats.mahogany);
  box(interiorG, [0.58, 0.04, 0.50], [-4.8, y1 + 1.09, -4.4], mats.goldTrim);
  for (const [chX, chZ] of [[-1.0, 5.6], [-1.0, 0.2]]) {
    const sc = createCrystalLobbyChandelier(mats, 0.82);
    sc.position.set(chX, y1 + 3.44, chZ);
    interiorG.add(sc);
  }

  const restSignTex = makeSignPlateTex('SAPPHIRE · RESTAURANT', 'BUFFET BREAKFAST · BANGLADESHI · CHINESE · EUROPEAN', '#1e293b', '#facc15');
  const restSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 1.05),
    new THREE.MeshStandardMaterial({ map: restSignTex, emissive: 0xffffff, emissiveMap: restSignTex, emissiveIntensity: 0.42 }),
  );
  restSign.position.set(11.6, y1 + 2.48, 0.8);
  restSign.rotation.y = -Math.PI * 0.5;
  interiorG.add(restSign);

  // Walkable Projecting 2F Glazed Bay Floor (`z = 11.4..14.3, x = -6.1..+1.7`) + 13 Cozy Fine-Dining Sets (`step_89.png`!)
  box(interiorG, [7.9, 0.20, 3.1], [-2.2, y1 - 0.10, 12.85], mats.marbleFloor, { uvScale: 2.5 });
  addIndoorPottedPlant(interiorG, mats, -4.75, y1, 10.85, 1.0, 21);
  addIndoorPottedPlant(interiorG, mats, 0.35, y1, 10.85, 1.0, 22);
  for (const [tx, tz] of [
    [-4.3, 12.8], [-0.5, 12.8],
    [-8.2, 6.4], [-3.8, 8.2], [-0.4, 8.2], [3.8, 8.0], [6.8, 5.6],
    [-8.2, 2.0], [-2.6, 4.6], [0.8, 4.8],
    [-8.0, -2.4], [-1.8, 0.8], [4.6, 1.2], [1.4, -3.6],
  ]) {
    placeDiningSet(interiorG, mats, tx, y1, tz);
  }

  /* ==========================================================================
   * 5. 3RD FLOOR PODIUM (y = 7.85m): SIGNATURE ROOMS (MODHUMOTI, BHAIRAB, RUPSHA)
   * ======================================================================== */
  const y2 = 7.85;
  box(interiorG, [23.6, 0.08, 9.6], [0, y2 + 3.55, -4.9], ftLobby.warmCeilingMat);
  addFrontHalfDisc(interiorG, R_GLASS - 0.10, 0.08, y2 + 3.55, ftLobby.warmCeilingMat, 36);
  box(interiorG, [18.0, 0.02, 1.4], [0, y2 + 0.012, -1.8], mats.redCarpet);
  for (const [x0, x1] of [[-12.0, -9.2], [-7.2, -1.0], [1.0, 7.2], [9.2, 12.0]]) {
    addCorridorWallSegment(interiorG, mats, x0, x1, y2, 3.55, 0.0, 0.22, 1.08);
  }
  box(interiorG, [0.22, 3.55, 9.2], [-4.0, y2 + 1.78, 4.6], mats.whiteWall);
  box(interiorG, [0.22, 3.55, 9.2], [4.0, y2 + 1.78, 4.6], mats.whiteWall);
  for (const lx of [-8.0, 0.0, 8.0]) {
    box(interiorG, [0.65, 0.06, 0.65], [lx, y2 + 3.48, -1.8], mats.ledWhite);
  }

  addSpaciousHotelFlat(interiorG, mats, -9.8, y2, 0.15, 5.6, 6.2, '301', {
    subtitle: 'SIGNATURE COUPLE · MODHUMOTI',
    mode: 'couple',
    ceilingH: 3.55,
    doorX: -8.2,
    doorWallZ: 0.0,
  });
  addSpaciousHotelFlat(interiorG, mats, -3.8, y2, 0.15, 7.6, 8.8, '303', {
    subtitle: 'SIGNATURE TWIN · BHAIRAB',
    mode: 'twin',
    ceilingH: 3.55,
    doorX: 0.0,
    doorWallZ: 0.0,
  });
  addSpaciousHotelFlat(interiorG, mats, 4.2, y2, 0.15, 5.6, 6.2, '302', {
    subtitle: 'SIGNATURE SINGLE · RUPSHA',
    mode: 'couple',
    ceilingH: 3.55,
    doorX: 8.2,
    doorWallZ: 0.0,
  });

  /* ==========================================================================
   * 6. AUTHENTIC 4TH-FLOOR CURVED PODIUM ROOF TERRACE (y = 11.65m)
   *    Real-world Hotel Royal International Khulna (NO invented pool/Jacuzzi!):
   *    weathered patent-stone tiles, waterproofing fillets, cast-iron drains,
   *    aluminum-and-glass skylight, VRF/AC condenser bank, terracotta potted
   *    plants & understated powder-coated steel patio seating.
   * ======================================================================== */
  const roofY = 11.65;
  const rmRoof = getRoofRealMats();

  // Complete Weathered Concrete Curved Front Parapet + Cement Coping + Discreet Tubular Steel Safety Rail
  for (let i = 0; i < SEGS; i++) {
    const am = ARC_START + (i + 0.5) * stepAng;
    const segW = R_OUT * stepAng + 0.12;
    const rx = Math.sin(am) * (R_OUT - 0.12);
    const rz = Math.cos(am) * (R_OUT - 0.12);
    addRotBox(exteriorG, [segW, 0.92, 0.24], [rx, roofY + 0.46, rz], mats.podiumConc, am);
    addRotBox(exteriorG, [segW + 0.03, 0.075, 0.31], [rx, roofY + 0.94, rz], rmRoof.copingConc, am);
    // Waterproofing concrete base fillet (ghola/flashing chamfer) along inner parapet floor seam
    addRotBox(exteriorG, [segW, 0.11, 0.10], [Math.sin(am) * (R_OUT - 0.26), roofY + 0.055, Math.cos(am) * (R_OUT - 0.26)], rmRoof.weatheredConc, am);
    // Discreet double-bar painted tubular safety handrail (+0.28m above coping)
    addRotBox(exteriorG, [segW + 0.02, 0.028, 0.028], [rx, roofY + 1.24, rz], rmRoof.rawStainless, am);
    addRotBox(exteriorG, [segW + 0.02, 0.018, 0.018], [rx, roofY + 1.10, rz], rmRoof.rawStainless, am);
    if (i % 2 === 0) {
      addRotBox(exteriorG, [0.028, 0.28, 0.028], [rx, roofY + 1.11, rz], rmRoof.rawStainless, am);
    }
    if (i % 5 === 2) {
      addIP65BulkheadLamp(exteriorG, Math.sin(am) * (R_OUT - 0.27), roofY + 0.62, Math.cos(am) * (R_OUT - 0.27), am + Math.PI);
    }
  }
  // Complete West, East & Rear-East Straight Parapets + Base Waterproofing Fillets + Handrails
  for (const sx of [-12.08, 12.08]) {
    box(exteriorG, [0.24, 0.92, 7.8], [sx, roofY + 0.46, -5.9], mats.podiumConc);
    box(exteriorG, [0.31, 0.075, 7.9], [sx, roofY + 0.94, -5.9], rmRoof.copingConc);
    box(exteriorG, [0.10, 0.11, 7.7], [sx + (sx < 0 ? 0.14 : -0.14), roofY + 0.055, -5.9], rmRoof.weatheredConc);
    box(exteriorG, [0.028, 0.028, 7.8], [sx, roofY + 1.24, -5.9], rmRoof.rawStainless);
    box(exteriorG, [0.018, 0.018, 7.8], [sx, roofY + 1.10, -5.9], rmRoof.rawStainless);
    for (let pz = -9.4; pz <= -2.4; pz += 2.3) {
      box(exteriorG, [0.028, 0.28, 0.028], [sx, roofY + 1.11, pz], rmRoof.rawStainless);
    }
  }
  box(exteriorG, [6.4, 0.92, 0.24], [9.0, roofY + 0.46, -9.80], mats.podiumConc);
  box(exteriorG, [6.5, 0.075, 0.31], [9.0, roofY + 0.94, -9.80], rmRoof.copingConc);
  box(exteriorG, [6.3, 0.11, 0.10], [9.0, roofY + 0.055, -9.66], rmRoof.weatheredConc);
  box(exteriorG, [6.4, 0.028, 0.028], [9.0, roofY + 1.24, -9.80], rmRoof.rawStainless);
  box(exteriorG, [6.4, 0.018, 0.018], [9.0, roofY + 1.10, -9.80], rmRoof.rawStainless);
  // Rear tower base waterproofing flashing fillet (stopping cleanly around 4F door x = 1.7..3.9)
  box(exteriorG, [13.5, 0.12, 0.10], [-5.15, roofY + 0.06, -9.62], rmRoof.weatheredConc);
  box(exteriorG, [1.85, 0.12, 0.10], [4.90, roofY + 0.06, -9.62], rmRoof.weatheredConc);

  // Subtle Realistic Bitumen/Cement Expansion Joints across the 4F Roof Slab
  for (const jz of [-5.2, 0.0, 5.2]) {
    const jw = jz <= 0 ? 23.6 : Math.sqrt(Math.max(4, 12.6 * 12.6 - jz * jz)) * 2;
    box(exteriorG, [jw, 0.006, 0.028], [0, roofY + 0.003, jz], rmRoof.expansionJoint);
  }
  for (const jx of [-6.0, 0.0, 6.0]) {
    const maxZ = Math.sqrt(Math.max(4, 12.6 * 12.6 - jx * jx));
    box(exteriorG, [0.028, 0.006, maxZ + 9.4], [jx, roofY + 0.003, (-9.4 + maxZ) * 0.5], rmRoof.expansionJoint);
  }

  // Recessed Cast-Iron Grated Rainwater Floor Drains & Subtle Monsoon Damp-Patina Staining
  for (const [dx, dz, ps] of [
    [-11.2, -8.8, 2.2], [-10.8, 3.6, 2.0], [11.2, -8.8, 2.2],
    [10.8, 3.8, 1.9], [-4.8, 10.6, 1.9], [4.8, 10.6, 1.9],
  ]) {
    addRoofDrainAndPatina(exteriorG, dx, roofY, dz, ps);
  }
  addRoofDampPatch(exteriorG, -7.2, roofY, -8.4, 3.8, 1.8, 0.12);
  addRoofDampPatch(exteriorG, -1.8, roofY, -7.9, 3.2, 1.6, -0.08);
  addRoofDampPatch(exteriorG, 8.2, roofY, -8.5, 3.6, 1.9, 0.05);
  addRoofDampPatch(exteriorG, -5.6, roofY, 6.8, 3.4, 2.6, 0.4);

  // Authentic Low-Profile Dark Anodized-Aluminum & Smoked-Glass Commercial Atrium Skylight
  const skylight4F = createRealisticTerraceSkylight(5.6, 3.1);
  skylight4F.position.set(2.4, roofY, 2.2);
  exteriorG.add(skylight4F);

  // Commercial Split/VRF AC Outdoor Condenser Bank tucked cleanly along West straight parapet (live spinning fans!)
  const acBank4F = createCommercialACCondenserBank(4);
  acBank4F.position.set(-11.25, roofY, -5.8);
  acBank4F.rotation.y = Math.PI * 0.5;
  interiorG.add(acBank4F);

  // Galvanized Steel Rainwater Downspouts running neatly down rear tower corners
  for (const rx of [-9.55, 5.58]) {
    cylinder(exteriorG, 0.052, 0.052, 23.6, [rx, roofY + 11.8, -9.62], rmRoof.upvcPipe, 10);
    for (let cy = 1.2; cy < 22.0; cy += 3.4) {
      box(exteriorG, [0.14, 0.04, 0.14], [rx, roofY + cy, -9.64], rmRoof.galvDark);
    }
  }

  // Authentic Restrained 4F Terrace Access Doorway (plain RCC rain hood, IP65 bulkheads, subtle steel plaque, fire box!)
  box(exteriorG, [0.11, 2.38, 0.18], [1.66, roofY + 1.19, -9.63], rmRoof.darkAlum);
  box(exteriorG, [0.11, 2.38, 0.18], [3.94, roofY + 1.19, -9.63], rmRoof.darkAlum);
  box(exteriorG, [2.74, 0.13, 0.78], [2.80, roofY + 2.44, -9.32], rmRoof.weatheredConc);
  box(exteriorG, [2.78, 0.035, 0.82], [2.80, roofY + 2.51, -9.32], rmRoof.galvSteel);
  addIP65BulkheadLamp(exteriorG, 1.40, roofY + 1.88, -9.58, 0);
  addIP65BulkheadLamp(exteriorG, 4.20, roofY + 1.88, -9.58, 0);
  box(exteriorG, [1.35, 0.016, 0.65], [2.80, roofY + 0.008, -9.12], rmRoof.coirMat);
  // Small understated brushed-aluminum/dark-slate directional plaque
  const t4Tex = makeSignPlateTex('OPEN TERRACE · 4F', 'HOTEL ROYAL INTERNATIONAL', '#22262b', '#e5e7eb');
  const t4Sign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 0.24),
    new THREE.MeshStandardMaterial({ map: t4Tex, roughness: 0.45, metalness: 0.2 }),
  );
  t4Sign.position.set(2.80, roofY + 2.66, -9.58);
  exteriorG.add(t4Sign);
  // Wall-mounted weatherproof red fire-extinguisher cabinet beside doorway
  box(exteriorG, [0.42, 0.62, 0.18], [4.58, roofY + 1.18, -9.58], rmRoof.valveRed);
  box(exteriorG, [0.28, 0.42, 0.02], [4.58, roofY + 1.18, -9.48], mats.clearGlass);

  // Modest, Authentic Quiet Hotel Terrace Patio Seating (Interactive Physics!) & Weathered Concrete Benches
  for (const [px, pz, cnt] of [[-5.8, 2.6, 4], [-2.6, 6.8, 4], [7.9, -3.6, 4]]) {
    const pSet = createRealisticTerracePatioSet(cnt);
    pSet.position.set(px, roofY, pz);
    interiorG.add(pSet);
  }
  for (const [bx, bz, bry] of [[8.0, 3.8, -0.58], [-8.0, -1.4, 0.42], [1.6, 9.6, Math.PI]]) {
    const bench = createRealisticConcreteBench(1.62);
    bench.position.set(bx, roofY, bz);
    bench.rotation.y = bry;
    exteriorG.add(bench);
  }
  // 2 Interactive Brushed-Stainless Outdoor Waste Bins
  for (const [bx, bz] of [[4.85, -8.95], [-9.2, 4.4]]) {
    const bin = createSteelOutdoorBin();
    bin.position.set(bx, roofY, bz);
    interiorG.add(bin);
  }
  // Natural Clustered Bangladeshi Weathered Terracotta Clay Flower Pots (curved botanical fronds — ZERO egg blobs!)
  for (const [px, pz, sc, sd] of [
    [1.15, -9.05, 0.96, 1], [4.45, -8.85, 0.84, 2],
    [-9.8, 5.2, 1.14, 3], [-9.1, 6.0, 0.82, 4],
    [-5.4, 10.2, 1.05, 5], [5.8, 9.8, 0.98, 6],
    [10.8, 1.6, 1.10, 7], [10.6, -7.8, 0.92, 8],
    [-8.2, -8.85, 1.02, 9], [-0.4, -8.95, 0.88, 10],
  ]) {
    const pot = createRealisticTerracottaPotPlant(sc, sd);
    pot.position.set(px, roofY, pz);
    exteriorG.add(pot);
  }

  /* ==========================================================================
   * 7. SPACIOUS, HIGH-REALISTIC & FULLY WALKABLE 10-STORY MAIN TOWER
   *    Generous Real-Hotel Footprint (2–3 Spacious Rentable Flats per Floor!):
   *      X: -16.2 .. +5.8 (width = 22.0m, center = -5.2)
   *      Z: -27.8 .. -9.8 (depth = 18.0m, center = -18.8)
   *    10 Real Walkable Floors:
   *      F1=0.25, F2=4.05, F3=7.85 (match Podium), F4=11.65 .. F10=32.05 (3.4m each), Roof=35.45
   * ======================================================================== */
  const twX0 = -16.2;
  const twX1 = 5.8;
  const twCX = (twX0 + twX1) * 0.5; // -5.2
  const twW = twX1 - twX0;          // 22.0
  const twZ0 = -27.8;
  const twZ1 = -9.8;
  const twCZ = (twZ0 + twZ1) * 0.5; // -18.8
  const twD = twZ1 - twZ0;          // 18.0

  const towerFloorYs = [0.25, 4.05, 7.85, 11.65, 15.05, 18.45, 21.85, 25.25, 28.65, 32.05];
  const towerRoofY = 35.45;

  // --- A) Hollow Floor Slabs (with BOTH Stairwell Cutout `x = -16.0..-12.2` AND True Hollow Dual Elevator Shaft `x = -11.4..-7.0, z = -27.7..-25.25`!) ---
  for (let f = 0; f < towerFloorYs.length; f++) {
    const fy = towerFloorYs[f];
    if (f === 0) {
      box(towerIntG, [twW - 0.2, 0.26, twD - 0.2], [twCX, fy - 0.13, twCZ], mats.marbleFloor, { uvScale: 6.5 });
    } else {
      // Front main slab (`z = -22.35 .. -9.8`, flush with Tower Staircase top step `zFront = -22.35` -> ZERO floor gap!)
      box(towerIntG, [twW - 0.2, 0.22, 12.55], [twCX, fy - 0.11, -16.075], mats.marbleFloor, { uvScale: 5.5 });
      // Rear-East slab east of dual elevator shaft (`x = -7.0 .. +5.7, z = -27.7 .. -22.35`)
      box(towerIntG, [12.7, 0.22, 5.35], [-0.65, fy - 0.11, -25.025], mats.marbleFloor, { uvScale: 4.0 });
      // Elevator lobby floor slab directly in front of shaft (`x = -12.2 .. -7.0, z = -25.25 .. -22.35`)
      box(towerIntG, [5.2, 0.22, 2.90], [-9.60, fy - 0.11, -23.80], mats.marbleFloor, { uvScale: 3.0 });
      // Structural bridge between stairwell and shaft (`x = -12.2 .. -11.4, z = -27.7 .. -25.25`)
      box(towerIntG, [0.8, 0.22, 2.45], [-11.80, fy - 0.11, -26.475], mats.marbleFloor, { uvScale: 2.0 });
    }
    const nextY = f < towerFloorYs.length - 1 ? towerFloorYs[f + 1] : towerRoofY;
    const ceilY = f === towerFloorYs.length - 1 ? (nextY - 0.36) : (nextY - 0.24);
    box(towerIntG, [twW - 0.1, 0.08, 12.55], [twCX, ceilY, -16.075], ftLobby.warmCeilingMat);
    box(towerIntG, [12.8, 0.08, 5.45], [-0.60, ceilY, -25.025], ftLobby.warmCeilingMat);
    box(towerIntG, [5.2, 0.08, 2.95], [-9.60, ceilY, -23.80], ftLobby.warmCeilingMat);
    box(towerIntG, [0.8, 0.08, 2.50], [-11.80, ceilY, -26.50], ftLobby.warmCeilingMat);
  }
  // Rooftop Slab with TRUE Hollow Dual Elevator Shaft Cutout & Walkable Penthouse Vestibule Marble Floor!
  box(towerShellG, [twW + 0.2, 0.30, 12.65], [twCX, towerRoofY - 0.15, -16.025], mats.roofTile, { uvScale: 3.4 });
  box(towerShellG, [12.9, 0.30, 5.55], [-0.55, towerRoofY - 0.15, -25.025], mats.roofTile, { uvScale: 3.4 });
  box(towerIntG, [5.2, 0.30, 3.05], [-9.60, towerRoofY - 0.15, -23.75], mats.marbleFloor, { uvScale: 3.0 });
  box(towerIntG, [0.8, 0.30, 2.55], [-11.80, towerRoofY - 0.15, -26.525], mats.marbleFloor, { uvScale: 2.0 });

  // --- B) Signature Off-White Front-Left Architectural Spine + Vertical Gold "HOTEL ROYAL" Signage ---
  box(towerShellG, [6.6, towerRoofY - 11.4, 0.44], [-12.9, (towerRoofY + 11.4) * 0.5, twZ1 + 0.12], mats.towerWhite, { uvScale: 2.5 });
  box(towerShellG, [0.16, towerRoofY - 11.4, 0.50], [-16.0, (towerRoofY + 11.4) * 0.5, twZ1 + 0.14], mats.towerTaupe);
  box(towerShellG, [0.16, towerRoofY - 11.4, 0.50], [-9.7, (towerRoofY + 11.4) * 0.5, twZ1 + 0.14], mats.towerTaupe);
  const vGoldTex = makeVerticalGoldHotelRoyalTex();
  const vGoldMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 18.2),
    new THREE.MeshStandardMaterial({ map: vGoldTex, emissive: 0xffe066, emissiveMap: vGoldTex, emissiveIntensity: 0.36 }),
  );
  vGoldMesh.position.set(-12.9, towerRoofY - 10.6, twZ1 + 0.38);
  towerShellG.add(vGoldMesh);

  // --- C) Hollow High-Realistic 4-Sided Facade with Real Window Openings, Cornices & KDA Ave Balconies ---
  for (let f = 0; f < towerFloorYs.length; f++) {
    const fy = towerFloorYs[f];
    const nextY = f < towerFloorYs.length - 1 ? towerFloorYs[f + 1] : towerRoofY;
    const flH = nextY - fy;
    const winH = Math.min(2.15, flH - 1.15);
    const sillH = 0.85;
    const winCY = fy + sillH + winH * 0.5;
    const headH = flH - sillH - winH;

    if (f >= 3) {
      box(towerShellG, [twW + 0.36, 0.24, 0.28], [twCX, fy, twZ1 + 0.08], mats.towerWhite);
      box(towerShellG, [twW + 0.36, 0.24, 0.28], [twCX, fy, twZ0 - 0.08], mats.towerWhite);
      box(towerShellG, [0.28, 0.24, twD + 0.36], [twX1 + 0.08, fy, twCZ], mats.towerWhite);
    }

    // 1) FRONT (+Z) WALL (x = -9.6..+5.8, width 15.4m above Podium) with 4 Real Recessed Windows (+ Walkable 4F Terrace Door at x = +1.7..+3.9!)
    if (f >= 3) {
      if (f === 3) {
        // Leave x = +1.7..+3.9 open down to floor slab (y = 11.65m) so player can walk out onto Podium Roof Terrace!
        box(towerShellG, [11.3, sillH, 0.34], [-3.95, fy + sillH * 0.5, twZ1], mats.towerTaupe);
        box(towerShellG, [1.9, sillH, 0.34], [4.85, fy + sillH * 0.5, twZ1], mats.towerTaupe);
        box(towerShellG, [0.14, winH + sillH, 0.38], [1.7, fy + (winH + sillH) * 0.5, twZ1], mats.warmWood);
        box(towerShellG, [0.14, winH + sillH, 0.38], [3.9, fy + (winH + sillH) * 0.5, twZ1], mats.warmWood);
      } else {
        box(towerShellG, [15.4, sillH, 0.34], [-1.9, fy + sillH * 0.5, twZ1], mats.towerTaupe);
      }
      box(towerShellG, [15.4, headH, 0.34], [-1.9, nextY - headH * 0.5, twZ1], mats.towerTaupe);
      for (const [px0, px1] of [[-9.6, -8.5], [-5.9, -4.7], [-2.1, -0.9], [1.7, 2.9], [5.1, 5.8]]) {
        if (f === 3 && px0 === 1.7) continue;
        box(towerShellG, [px1 - px0, winH, 0.34], [(px0 + px1) * 0.5, winCY, twZ1], mats.towerTaupe);
      }
      addArchitecturalWindowBay(towerShellG, mats, [-7.2, winCY, twZ1], 2.6, winH, 0, f % 2 === 1);
      addArchitecturalWindowBay(towerShellG, mats, [-3.4, winCY, twZ1], 2.6, winH, 0, false);
      addArchitecturalWindowBay(towerShellG, mats, [0.4, winCY, twZ1], 2.6, winH, 0, f % 2 === 0);
      if (f !== 3) {
        addArchitecturalWindowBay(towerShellG, mats, [4.0, winCY, twZ1], 2.2, winH, 0, false);
      }
    }

    // 2) LEFT (-X, KDA AVENUE) WALL — Walkable Cantilevered Balconies on Floors 4–10
    if (f >= 3) {
      box(towerShellG, [1.85, 0.22, twD - 0.8], [twX0 - 0.90, fy - 0.11, twCZ], mats.towerWhite);
      box(towerShellG, [0.16, 0.58, twD - 0.8], [twX0 - 1.76, fy + 0.29, twCZ], mats.towerWhite);
      box(towerShellG, [0.06, 0.44, twD - 0.9], [twX0 - 1.76, fy + 0.80, twCZ], mats.clearGlass);
      box(towerShellG, [0.08, 0.06, twD - 0.8], [twX0 - 1.76, fy + 1.04, twCZ], mats.chrome);

      box(towerShellG, [0.34, headH, twD], [twX0, nextY - headH * 0.5, twCZ], mats.towerTaupe);
      box(towerShellG, [0.34, flH, 6.2], [twX0, fy + flH * 0.5, -24.7], mats.towerTaupe);
      box(towerShellG, [0.34, flH, 1.4], [twX0, fy + flH * 0.5, -16.0], mats.towerTaupe);
      box(towerShellG, [0.34, flH, 1.0], [twX0, fy + flH * 0.5, -10.3], mats.towerTaupe);

      const isWalkableBalcony = (f === 3 || f === 5 || f === 9);
      if (!isWalkableBalcony) {
        addArchitecturalWindowBay(towerShellG, mats, [twX0, fy + (flH - headH) * 0.5, -19.2], 4.8, flH - headH, -Math.PI * 0.5, false);
        addArchitecturalWindowBay(towerShellG, mats, [twX0, fy + (flH - headH) * 0.5, -13.0], 4.4, flH - headH, -Math.PI * 0.5, false);
      } else {
        box(towerShellG, [0.08, flH - headH, 1.6], [twX0, fy + (flH - headH) * 0.5, -20.8], mats.clearGlass);
        box(towerShellG, [0.08, flH - headH, 1.4], [twX0, fy + (flH - headH) * 0.5, -11.5], mats.clearGlass);
        // Resort Rattan Balcony Armchairs + Glass Tea Table on Walkable 4F, 6F (`Padma Suite`) & 10F (`Sky Lounge`) Balconies!
        const balSet = createBalconyResortSeatingSet(mats);
        balSet.position.set(twX0 - 0.92, fy, -14.2);
        towerIntG.add(balSet);
        addIndoorPottedPlant(towerIntG, mats, twX0 - 1.15, fy, -22.2, 0.85, f * 7 + 3);
      }
    } else {
      // Lower Floors (1–3) Left Wall + Left-Front closure (x = -16.2..-12.2 at z = -9.8)
      box(towerShellG, [4.2, flH, 0.36], [-14.1, fy + flH * 0.5, twZ1], mats.podiumConc);
      box(towerShellG, [0.34, sillH, twD], [twX0, fy + sillH * 0.5, twCZ], mats.towerTaupe);
      box(towerShellG, [0.34, headH, twD], [twX0, nextY - headH * 0.5, twCZ], mats.towerTaupe);
      for (const [pz0, pz1] of [[-27.8, -22.0], [-18.2, -16.6], [-12.6, -9.8]]) {
        box(towerShellG, [0.34, winH, pz1 - pz0], [twX0, winCY, (pz0 + pz1) * 0.5], mats.towerTaupe);
      }
      addArchitecturalWindowBay(towerShellG, mats, [twX0, winCY, -20.1], 3.8, winH, -Math.PI * 0.5, false);
      addArchitecturalWindowBay(towerShellG, mats, [twX0, winCY, -14.6], 4.0, winH, -Math.PI * 0.5, false);
    }

    // 3) RIGHT (+X) WALL with 3 Recessed Windows per floor
    box(towerShellG, [0.34, sillH, twD], [twX1, fy + sillH * 0.5, twCZ], mats.towerTaupe);
    box(towerShellG, [0.34, headH, twD], [twX1, nextY - headH * 0.5, twCZ], mats.towerTaupe);
    for (const [pz0, pz1] of [[-27.8, -26.0], [-22.4, -20.8], [-17.2, -15.6], [-12.0, -9.8]]) {
      box(towerShellG, [0.34, winH, pz1 - pz0], [twX1, winCY, (pz0 + pz1) * 0.5], mats.towerTaupe);
    }
    addArchitecturalWindowBay(towerShellG, mats, [twX1, winCY, -24.2], 3.6, winH, Math.PI * 0.5, false);
    addArchitecturalWindowBay(towerShellG, mats, [twX1, winCY, -19.0], 3.6, winH, Math.PI * 0.5, f >= 3 && f % 2 === 0);
    addArchitecturalWindowBay(towerShellG, mats, [twX1, winCY, -13.8], 3.6, winH, Math.PI * 0.5, false);

    // 4) REAR (-Z) WALL with 4 Recessed Windows per floor
    box(towerShellG, [twW, sillH, 0.34], [twCX, fy + sillH * 0.5, twZ0], mats.towerTaupe);
    box(towerShellG, [twW, headH, 0.34], [twCX, nextY - headH * 0.5, twZ0], mats.towerTaupe);
    for (const [px0, px1] of [[-16.2, -11.4], [-8.0, -6.6], [-3.2, -1.8], [1.6, 3.0], [5.2, 5.8]]) {
      box(towerShellG, [px1 - px0, winH, 0.34], [(px0 + px1) * 0.5, winCY, twZ0], mats.towerTaupe);
    }
    addArchitecturalWindowBay(towerShellG, mats, [-9.7, winCY, twZ0], 3.4, winH, Math.PI, false);
    addArchitecturalWindowBay(towerShellG, mats, [-4.9, winCY, twZ0], 3.4, winH, Math.PI, f >= 3 && f % 2 === 1);
    addArchitecturalWindowBay(towerShellG, mats, [-0.1, winCY, twZ0], 3.4, winH, Math.PI, false);
    addArchitecturalWindowBay(towerShellG, mats, [4.1, winCY, twZ0], 2.2, winH, Math.PI, false);

    // 5) INTERIOR SATIN WALLPAPER LININGS & MAHOGANY SKIRTING ON ALL 4 TOWER PERIMETER WALLS (eliminates raw concrete blocks inside!)
    const zInFront = twZ1 - 0.185;
    const zInRear = twZ0 + 0.185;
    const xInRight = twX1 - 0.185;
    const xInLeft = twX0 + 0.185;
    const wp = ftLobby.wallpaperMat;

    // Rear (-Z) interior lining + baseboard (preserving window cutouts!)
    box(towerIntG, [twW - 0.4, sillH, 0.03], [twCX, fy + sillH * 0.5, zInRear], wp);
    box(towerIntG, [twW - 0.4, headH, 0.03], [twCX, nextY - headH * 0.5, zInRear], wp);
    for (const [px0, px1] of [[-16.0, -11.4], [-8.0, -6.6], [-3.2, -1.8], [1.6, 3.0], [5.2, 5.6]]) {
      box(towerIntG, [px1 - px0, winH, 0.03], [(px0 + px1) * 0.5, winCY, zInRear], wp);
    }
    box(towerIntG, [17.4, 0.11, 0.05], [-3.1, fy + 0.055, zInRear + 0.02], mats.mahogany);

    // Right (+X) interior lining + baseboard
    box(towerIntG, [0.03, sillH, twD - 0.4], [xInRight, fy + sillH * 0.5, twCZ], wp);
    box(towerIntG, [0.03, headH, twD - 0.4], [xInRight, nextY - headH * 0.5, twCZ], wp);
    for (const [pz0, pz1] of [[-27.6, -26.0], [-22.4, -20.8], [-17.2, -15.6], [-12.0, -10.0]]) {
      box(towerIntG, [0.03, winH, pz1 - pz0], [xInRight, winCY, (pz0 + pz1) * 0.5], wp);
    }
    box(towerIntG, [0.05, 0.11, twD - 0.4], [xInRight - 0.02, fy + 0.055, twCZ], mats.mahogany);

    // Left (-X) interior lining + baseboard
    box(towerIntG, [0.03, headH, twD - 0.4], [xInLeft, nextY - headH * 0.5, twCZ], wp);
    if (f >= 3) {
      box(towerIntG, [0.03, flH - 0.1, 6.0], [xInLeft, fy + flH * 0.5, -24.7], wp);
      box(towerIntG, [0.03, flH - 0.1, 1.4], [xInLeft, fy + flH * 0.5, -16.0], wp);
      box(towerIntG, [0.03, flH - 0.1, 0.9], [xInLeft, fy + flH * 0.5, -10.3], wp);
    } else {
      box(towerIntG, [0.03, sillH, twD - 0.4], [xInLeft, fy + sillH * 0.5, twCZ], wp);
      for (const [pz0, pz1] of [[-27.6, -22.0], [-18.2, -16.6], [-12.6, -10.0]]) {
        box(towerIntG, [0.03, winH, pz1 - pz0], [xInLeft, winCY, (pz0 + pz1) * 0.5], wp);
      }
    }

    // Front (+Z) interior lining + baseboard
    if (f >= 3) {
      if (f === 3) {
        box(towerIntG, [11.2, sillH, 0.03], [-3.95, fy + sillH * 0.5, zInFront], wp);
        box(towerIntG, [1.7, sillH, 0.03], [4.75, fy + sillH * 0.5, zInFront], wp);
      } else {
        box(towerIntG, [15.2, sillH, 0.03], [-2.0, fy + sillH * 0.5, zInFront], wp);
      }
      box(towerIntG, [6.4, flH - 0.1, 0.03], [-12.8, fy + flH * 0.5, zInFront], wp);
      box(towerIntG, [15.2, headH, 0.03], [-2.0, nextY - headH * 0.5, zInFront], wp);
      for (const [px0, px1] of [[-9.6, -8.5], [-5.9, -4.7], [-2.1, -0.9], [1.7, 2.9], [5.1, 5.6]]) {
        if (f === 3 && px0 === 1.7) continue;
        box(towerIntG, [px1 - px0, winH, 0.03], [(px0 + px1) * 0.5, winCY, zInFront], wp);
      }
    } else {
      box(towerIntG, [4.0, flH - 0.1, 0.03], [-14.0, fy + flH * 0.5, zInFront], wp);
      box(towerIntG, [13.6, flH - 0.1, 0.03], [-1.3, fy + flH * 0.5, zInFront], wp);
      box(towerIntG, [13.6, 0.11, 0.05], [-1.3, fy + 0.055, zInFront - 0.02], mats.mahogany);
    }
  }

  // --- D) TOWER VERTICAL CORE: 10-STORY ARCHITECTURAL STAIRWELL + WORKING 3D 11-STOP DOUBLE ELEVATORS ---
  const towerLift = buildTowerCoreStairsAndWorkingLifts(
    towerIntG,
    towerShellG,
    mats,
    ftLobby,
    towerFloorYs,
    towerRoofY,
    twZ0,
  );

  // --- E) SPACIOUS FLOOR-BY-FLOOR WALKABLE TOWER INTERIORS (2–3 FLATS PER FLOOR!) ---

  // 1) GROUND FLOOR TOWER (y = 0.25m): 1:1 EXECUTIVE CONFERENCE BOARDROOM (`step_69.png`!)
  //    - Central matte charcoal ceiling band with 4-way ceiling cassette ACs & twin rows of round LED downlights
  //    - Flanking white ribbed/slatted soffit coves
  //    - Continuous matte dark-slate boardroom table with bottled mineral water & folded white napkins
  //    - 20 High-back tufted black leather executive swivel chairs + Jali lattice pilasters & sheer curtains!
  {
    const fy = towerFloorYs[0];
    // Two-tone ceiling: central charcoal band (`z = -21.2..-14.8`) + white ribbed side coves!
    box(towerIntG, [16.6, 0.10, 6.4], [-2.8, fy + 3.48, -18.0], mats.slateWall);
    for (const sz of [-22.6, -13.4]) {
      for (let r = -0.9; r <= 0.9; r += 0.22) {
        box(towerIntG, [16.4, 0.06, 0.10], [-2.8, fy + 3.42, sz + r], mats.crispWhite);
      }
    }
    // 3 Square 4-Way Ceiling Cassette AC Units + Central Brushed Silver T-Bar Spine + Twin Downlight Rows (`step_69.png`!)
    box(towerIntG, [15.8, 0.03, 0.10], [-2.8, fy + 3.43, -18.0], mats.chrome);
    for (const ax of [-8.2, -2.8, 2.4]) {
      const cas = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 1.18), ftLobby.cassetteAcMat);
      cas.position.set(ax, fy + 3.41, -18.0);
      towerIntG.add(cas);
    }
    for (let lx = -10.2; lx <= 4.2; lx += 1.44) {
      for (const lz of [-20.4, -15.6]) {
        cylinder(towerIntG, 0.11, 0.11, 0.03, [lx, fy + 3.43, lz], mats.ledWhite, 10);
      }
    }

    // Continuous Undulating Sheer White Window Curtains + Mahogany Pilasters with Real Carved Geometric Jali Panels (`step_69.png`!)
    for (const wz of [-10.22, -27.28]) {
      for (let cx = -7.2; cx <= 4.8; cx += 4.0) {
        box(towerIntG, [0.80, 3.35, 0.16], [cx, fy + 1.68, wz], mats.mahogany);
        const jali = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 2.15), ftLobby.jaliPanelMat);
        jali.position.set(cx, fy + 1.72, wz + (wz < -18 ? 0.095 : -0.095));
        if (wz > -18) jali.rotation.y = Math.PI;
        towerIntG.add(jali);
      }
      for (const segX of [-5.2, -1.2, 2.8]) {
        const sheer = createPleatedWaveCurtain(mats, 3.12, 3.15, {
          mat: ftLobby.sheerCurtainMat,
          withBottomHem: false,
          withRod: false,
          pleatDepth: 0.055,
        });
        sheer.position.set(segX, fy + 0.04, wz + (wz < -18 ? 0.14 : -0.14));
        towerIntG.add(sheer);
      }
    }
    addIndoorPottedPlant(towerIntG, mats, 3.65, fy, -11.2, 1.05, 31);
    addIndoorPottedPlant(towerIntG, mats, 3.65, fy, -24.8, 1.05, 32);

    // Presentation Stage, Ceiling Laser Projector, PA Columns, Refreshment Bar & Podium!
    cylinder(towerIntG, 0.025, 0.025, 0.34, [0.6, fy + 3.26, -16.4], mats.chrome, 8);
    box(towerIntG, [0.46, 0.16, 0.38], [0.6, fy + 3.05, -16.4], mats.crispWhite);
    for (const pz of [-14.2, -21.6]) {
      box(towerIntG, [0.24, 0.92, 0.24], [5.18, fy + 2.15, pz], mats.blackGloss);
    }
    const confCoffee = createBakeryCoffeeBar(mats, 2.8);
    confCoffee.position.set(-12.8, fy, -11.4);
    confCoffee.rotation.y = Math.PI;
    towerIntG.add(confCoffee);
    box(towerIntG, [1.8, 0.24, 6.6], [4.5, fy + 0.12, -18.0], mats.mahogany);
    // Ceremonial Standing Brass Flagpoles (`Bangladesh` & `Hotel Royal Gold Crest`) flanking the Boardroom Stage!
    for (const [fz, fCol] of [[-14.8, 0x006a4e], [-21.2, 0xb45309]]) {
      cylinder(towerIntG, 0.16, 0.18, 0.04, [4.65, fy + 0.26, fz], mats.goldTrim, 12);
      cylinder(towerIntG, 0.015, 0.015, 2.25, [4.65, fy + 1.38, fz], mats.goldTrim, 8);
      const flg = box(towerIntG, [0.02, 0.52, 0.78], [4.65, fy + 2.12, fz + 0.36], new THREE.MeshStandardMaterial({ color: fCol, roughness: 0.6 }));
      flg.rotation.y = 0.22;
    }
    box(towerIntG, [0.16, 3.25, 6.8], [5.4, fy + 1.72, -18.0], ftLobby.royalBlueMat);
    box(towerIntG, [0.06, 1.85, 3.1], [5.28, fy + 2.02, -16.4], mats.ledWhite);
    const confTex = makeSignPlateTex('ROYAL CONFERENCE HALL', 'CORPORATE SEMINARS & EXECUTIVE MEETINGS · KHULNA', '#0f172a', '#facc15');
    const confSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.92),
      new THREE.MeshStandardMaterial({ map: confTex, emissive: 0xffffff, emissiveMap: confTex, emissiveIntensity: 0.45 }),
    );
    confSign.position.set(5.26, fy + 2.22, -20.0);
    confSign.rotation.y = -Math.PI * 0.5;
    towerIntG.add(confSign);
    box(towerIntG, [0.52, 1.12, 0.62], [3.85, fy + 0.80, -19.6], mats.mahogany);

    // 9.4m Matte Charcoal Conference Table + 20 Tufted Swivel Chairs + Mineral Water Bottles (`step_69.png`!)
    const boardSet = createConferenceBoardroomSet(mats, 9.4);
    boardSet.position.set(-2.6, fy, -18.0);
    towerIntG.add(boardSet);

    const confArt1 = createFramedHeritageArtwork(mats, 1.56, 1.02, 'mosque', true);
    confArt1.position.set(-15.92, fy + 1.92, -15.0);
    confArt1.rotation.y = Math.PI * 0.5;
    towerIntG.add(confArt1);
    const confArt2 = createFramedHeritageArtwork(mats, 1.56, 1.02, 'sundarbans', true);
    confArt2.position.set(-15.92, fy + 1.92, -19.8);
    confArt2.rotation.y = Math.PI * 0.5;
    towerIntG.add(confArt2);
  }

  // 2) 2ND FLOOR TOWER (y = 4.05m): 1:1 FESTIVE GRAND BANQUET HALL (`step_76.png`!)
  //    - Draped Red, Peach & Cream sheer ceiling canopy swags + glowing hanging spherical lanterns!
  //    - Royal-blue accent pillars + triangular mahogany low dividers!
  //    - Long VIP Banquet Table with red-and-white checkered runner & red chrome chairs + 6 blue-chair banquet clusters!
  {
    const fy = towerFloorYs[1];
    const peachSwagMat = new THREE.MeshStandardMaterial({ color: 0xfba99a, emissive: 0xf97360, emissiveIntensity: 0.26, roughness: 0.68, side: THREE.DoubleSide });
    const redSwagMat = new THREE.MeshStandardMaterial({ color: 0xd92323, emissive: 0x991b1b, emissiveIntensity: 0.24, roughness: 0.66, side: THREE.DoubleSide });
    const creamSwagMat = new THREE.MeshStandardMaterial({ color: 0xfef0c7, emissive: 0xfde084, emissiveIntensity: 0.30, roughness: 0.68, side: THREE.DoubleSide });

    // True 3D Drooping Catenary Scalloped Banquet Silk Swags & Hanging Spherical Lanterns (`1:1 step_76.png` — keep Tower Stairwell `x < -12.2, z < -22.2` 100% clear!)
    const swagCols = [creamSwagMat, peachSwagMat, redSwagMat];
    for (let s = 0; s < 8; s++) {
      const sx = -12.6 + s * 2.48;
      const sMat = swagCols[s % 3];
      const nearStair = s === 0;
      const swagLen = nearStair ? 12.0 : 17.2;
      const swagZ = nearStair ? -16.1 : -18.7;
      const swagMesh = createCatenaryBanquetSwag(2.58, swagLen, 0.44, sMat);
      swagMesh.position.set(sx, fy + 3.48, swagZ);
      towerIntG.add(swagMesh);
      const lanternZs = nearStair ? [-18.6, -14.2] : [-23.0, -18.6, -14.2];
      for (const lz of lanternZs) {
        cylinder(towerIntG, 0.008, 0.008, 0.38, [sx, fy + 3.24, lz], mats.goldTrim, 6);
        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), s % 2 === 0 ? mats.ledWarm : peachSwagMat);
        lantern.position.set(sx, fy + 2.98, lz);
        towerIntG.add(lantern);
      }
    }

    // Paneled Royal-Blue Structural Columns + Mahogany Base Trim + Triangular Dividers (`step_76.png`!)
    for (const [px, pz] of [[-7.2, -14.0], [0.2, -14.0], [-7.2, -21.8], [0.2, -21.8]]) {
      box(towerIntG, [0.68, 3.45, 0.68], [px, fy + 1.72, pz], ftLobby.royalBlueMat);
      box(towerIntG, [0.74, 0.16, 0.74], [px, fy + 0.08, pz], mats.mahogany);
      box(towerIntG, [0.74, 0.12, 0.74], [px, fy + 3.42, pz], mats.goldTrim);
      const triSh = new THREE.Shape();
      triSh.moveTo(0, 0); triSh.lineTo(1.38, 0); triSh.lineTo(0, 1.48); triSh.closePath();
      const triGeo = new THREE.ExtrudeGeometry(triSh, { depth: 0.09, bevelEnabled: false });
      const triMesh = new THREE.Mesh(triGeo, mats.mahogany);
      triMesh.position.set(px + 0.34, fy, pz - 0.045);
      towerIntG.add(triMesh);
    }
    addIndoorPottedPlant(towerIntG, mats, -13.6, fy, -11.4, 1.15, 41);
    addIndoorPottedPlant(towerIntG, mats, 4.4, fy, -11.4, 1.15, 42);

    // Long VIP Checkered-Runner Banquet Table (`z = -17.8`) + 6 4-Seat Blue-Chair Banquet Tables + Buffet Bar!
    const vipTable = createBanquetTableCluster(mats, true);
    vipTable.position.set(-10.8, fy, -16.8);
    vipTable.rotation.y = Math.PI * 0.5;
    towerIntG.add(vipTable);

    for (const [tx, tz] of [
      [-4.2, -12.6], [2.2, -12.6],
      [-4.2, -17.8], [2.2, -17.8],
      [-4.2, -23.2], [2.2, -23.2],
    ]) {
      const cl = createBanquetTableCluster(mats, false);
      cl.position.set(tx, fy, tz);
      towerIntG.add(cl);
    }

    const banqBuffet = createSapphireBuffetCounter(mats, 4.8);
    banqBuffet.position.set(-1.0, fy, -26.5);
    towerIntG.add(banqBuffet);

    // Elevated Red-Carpeted Royal VIP Gala & Bridal Stage on East Banquet Wall + Right-Wall Warm Sconces!
    const banqStage = createBanquetVIPStage(mats);
    banqStage.position.set(4.1, fy, -18.0);
    banqStage.rotation.y = -Math.PI * 0.5;
    towerIntG.add(banqStage);
    for (const sz of [-12.2, -15.2, -21.2, -24.8]) {
      cylinder(towerIntG, 0.06, 0.09, 0.18, [5.52, fy + 2.08, sz], ftLobby.amberSconceMat, 10);
    }
  }

  // 3) 3RD & 4TH FLOORS TOWER (y = 7.85m & 11.65m): IMPERIAL & SIGNATURE SUITES!
  for (const [fIdx, specs] of [
    [2, [
      ['304', 'SIGNATURE COUPLE · MODHUMOTI', 'couple', false],
      ['305', 'IMPERIAL FAMILY · JAMUNA SUITE', 'family', true],
      ['306', 'SIGNATURE TWIN · BHAIRAB', 'twin', false],
    ]],
    [3, [
      ['401', 'IMPERIAL COUPLE SUITE', 'couple', true],
      ['402', 'IMPERIAL FAMILY SUITE', 'family', true],
      ['403', 'IMPERIAL TWIN SUITE', 'twin', false],
    ]],
  ]) {
    const fy = towerFloorYs[fIdx];
    const flH = fIdx === 2 ? 3.55 : 3.16;
    box(towerIntG, [19.6, 0.02, 1.3], [-5.2, fy + 0.012, -19.2], mats.redCarpet);
    box(towerIntG, [19.7, 0.016, 1.44], [-5.2, fy + 0.009, -19.2], mats.goldTrim);
    if (fIdx === 4 || fIdx === 7) {
      const hk = createHousekeepingTrolley(mats);
      hk.position.set(-6.8, fy, -18.52);
      towerIntG.add(hk);
    }
    for (const sx of [-11.5, -4.5, 1.2]) {
      cylinder(towerIntG, 0.06, 0.09, 0.16, [sx, fy + 2.05, -18.15], ftLobby.amberSconceMat, 10);
    }
    for (const [wx0, wx1] of [[-16.0, -10.8], [-9.0, 0.0], [1.8, 5.6]]) {
      addCorridorWallSegment(towerIntG, mats, wx0, wx1, fy, flH, -18.0, 0.20, 1.05);
    }
    box(towerIntG, [0.20, flH, 8.0], [-5.3, fy + flH * 0.5, -14.0], mats.whiteWall);

    for (const [wx0, wx1] of [[-5.3, -1.6], [0.2, 5.6]]) {
      addCorridorWallSegment(towerIntG, mats, wx0, wx1, fy, flH, -20.4, 0.20, 1.05);
    }
    box(towerIntG, [0.20, flH, 7.2], [-5.3, fy + flH * 0.5, -24.0], mats.whiteWall);

    addSpaciousHotelFlat(towerIntG, mats, -15.8, fy, -17.8, 10.2, 7.6, specs[0][0], {
      subtitle: specs[0][1],
      mode: specs[0][2],
      includeLoungeSofa: specs[0][3],
      ceilingH: flH,
      doorX: -9.9,
      doorWallZ: -18.0,
    });
    addSpaciousHotelFlat(towerIntG, mats, -5.0, fy, -17.8, 10.4, 7.6, specs[1][0], {
      subtitle: specs[1][1],
      mode: specs[1][2],
      includeSecondSingleBed: specs[1][2] === 'family',
      includeLoungeSofa: specs[1][3],
      ceilingH: flH,
      doorX: 0.9,
      doorWallZ: -18.0,
    });
    const corrArt = createFramedHeritageArtwork(mats, 1.38, 0.90, fIdx % 2 === 0 ? 'mosque' : 'sundarbans', true);
    corrArt.position.set(-4.5, fy + 1.84, -18.14);
    corrArt.rotation.y = Math.PI;
    towerIntG.add(corrArt);

    if (fIdx === 2) {
      addSpaciousHotelFlat(towerIntG, mats, -5.0, fy, -27.4, 10.4, 6.8, specs[2][0], {
        subtitle: specs[2][1],
        mode: specs[2][2],
        doorFaceZ: 1,
        includeLoungeSofa: specs[2][3],
        ceilingH: flH,
        doorX: -0.7,
        doorWallZ: -20.4,
      });
      const hk3 = createHousekeepingTrolley(mats);
      hk3.position.set(-6.8, fy, -18.52);
      towerIntG.add(hk3);
    } else {
      // 4TH FLOOR (`403` @ y = 11.65m): FULL INTERNATIONAL HOTEL FITNESS GYM & HEALTH CLUB!
      const gym = createHotelFitnessGymKit(mats);
      gym.position.set(0.2, fy, -24.0);
      towerIntG.add(gym);

      // 3D Framed Gym Doorway + Interactive Double Glass-Paneled Gym Doors + Flush Transom Header!
      box(towerIntG, [1.80, flH - 2.28, 0.20], [-0.7, fy + 2.28 + (flH - 2.28) * 0.5, -20.4], mats.whiteWall);
      box(towerIntG, [1.80, 0.095, 0.252], [-0.7, fy + flH - 0.048, -20.4], mats.crispWhite);
      box(towerIntG, [1.80, 0.024, 0.236], [-0.7, fy + flH - 0.106, -20.4], mats.mahogany);
      const gymDoor = createFramedHotelDoorway(mats, -1, { frameOnly: Boolean(_activeDoorSystem) });
      gymDoor.position.set(-0.7, fy, -20.4);
      towerIntG.add(gymDoor);
      if (_activeDoorSystem) {
        _activeDoorSystem.addHingedDoor({
          parent: towerIntG,
          x: -0.7,
          y: fy,
          z: -20.4,
          width: 1.72,
          height: 2.24,
          axis: 'x',
          swingDir: -1,
          label: '403 · Royal Fitness Gym',
          style: 'mahogany',
          isDouble: true,
          hasGlassWindow: true,
          hasRfid: true,
          startOpen: false,
        });
      }
      box(towerIntG, [0.05, 0.11, 7.0], [-5.18, fy + 0.055, -24.0], mats.mahogany);
      for (const [gz, variant] of [[-25.4, 'mosque'], [-22.3, 'sundarbans']]) {
        const gWf = createWainscotPanelFrame(mats, 1.65, 1.82);
        gWf.position.set(-5.18, fy + 1.72, gz);
        gWf.rotation.y = Math.PI * 0.5;
        towerIntG.add(gWf);
        const gArt = createFramedHeritageArtwork(mats, 1.32, 0.86, variant, true);
        gArt.position.set(-5.16, fy + 1.76, gz);
        gArt.rotation.y = Math.PI * 0.5;
        towerIntG.add(gArt);
      }

      // Full-Wall Beveled Workout Mirror (`4.6m × 1.85m`) + Gym Sign Plate + Ceiling Fans!
      box(towerIntG, [4.72, 1.92, 0.04], [0.2, fy + 1.52, -27.52], mats.chrome);
      box(towerIntG, [4.60, 1.80, 0.05], [0.2, fy + 1.52, -27.50], ftLobby.indoorMirrorMat);
      addCeilingFan(towerIntG, mats, -1.6, fy + flH - 0.06, -24.0);
      addCeilingFan(towerIntG, mats, 2.2, fy + flH - 0.06, -24.0);
      const gymTex = makeSignPlateTex('ROYAL FITNESS & HEALTH CLUB', 'CARDIO · POWER RACK · FREE WEIGHTS (6 AM – 10 PM)', '#0f172a', '#facc15');
      const gymSign = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 0.58),
        new THREE.MeshStandardMaterial({ map: gymTex, emissive: 0xffffff, emissiveMap: gymTex, emissiveIntensity: 0.5 }),
      );
      gymSign.position.set(2.4, fy + 2.28, -20.28);
      towerIntG.add(gymSign);
    }
  }

  // 4) 6TH FLOOR TOWER (y = 18.45m): 601 GRAND EXECUTIVE PADMA SUITE & 602 IMPERIAL MEGHNA SUITE (`step_87.png` + `step_39.png`!)
  {
    const fy = towerFloorYs[5];
    const flH = 3.16;
    box(towerIntG, [19.6, 0.02, 1.3], [-5.2, fy + 0.012, -19.2], mats.redCarpet);
    box(towerIntG, [19.7, 0.016, 1.44], [-5.2, fy + 0.009, -19.2], mats.goldTrim);
    for (const sx of [-11.5, -4.5, 1.2]) {
      cylinder(towerIntG, 0.06, 0.09, 0.16, [sx, fy + 2.05, -18.15], ftLobby.amberSconceMat, 10);
    }
    for (const [wx0, wx1] of [[-16.0, -11.0], [-9.0, -0.4], [1.6, 5.6]]) {
      addCorridorWallSegment(towerIntG, mats, wx0, wx1, fy, flH, -18.2, 0.20, 1.05);
    }
    box(towerIntG, [0.22, flH, 8.2], [-5.0, fy + flH * 0.5, -14.0], mats.whiteWall);

    // --- 601 · GRAND EXECUTIVE PADMA SUITE (1:1 `step_87.png` Recessed Tray Ceiling + Floral Lounge + Sailboat Oil Painting + Wave Curtains!) ---
    for (let lz = -17.4; lz <= -12.6; lz += 0.56) {
      box(towerIntG, [0.14, flH - 0.05, 0.14], [-10.2, fy + flH * 0.5, lz], mats.warmWood);
    }
    // Recessed Architectural Tray Ceiling Molding + Warm Cove Glow (`1:1 step_87.png`!)
    for (const [tx, tz, tw, td] of [
      [-13.0, -10.5, 5.4, 0.55], [-13.0, -17.7, 5.4, 0.55],
      [-15.6, -14.1, 0.55, 6.8], [-10.5, -14.1, 0.55, 6.8],
    ]) {
      box(towerIntG, [tw, 0.14, td], [tx, fy + flH - 0.12, tz], mats.crispWhite);
    }
    box(towerIntG, [4.4, 0.03, 0.04], [-13.0, fy + flH - 0.18, -10.8], mats.ledWarm);
    box(towerIntG, [4.4, 0.03, 0.04], [-13.0, fy + flH - 0.18, -17.4], mats.ledWarm);

    const padmaLounge = createSuiteFloralLoungeSet(mats);
    padmaLounge.position.set(-13.2, fy, -14.4);
    padmaLounge.rotation.y = Math.PI * 0.5;
    towerIntG.add(padmaLounge);
    // Side end-table + brass table lamp + torchiere floor lamp (`step_87.png`!)
    box(towerIntG, [0.52, 0.54, 0.52], [-14.2, fy + 0.27, -16.8], ftLobby.ebonyWoodMat);
    const sideLamp = createTableLamp(mats);
    sideLamp.position.set(-14.2, fy + 0.54, -16.8);
    towerIntG.add(sideLamp);
    const padmaLamp = createTorchiereFloorLamp(mats);
    padmaLamp.position.set(-15.35, fy, -11.2);
    towerIntG.add(padmaLamp);
    // Large Gilt-Framed Rupsha Sailboat Oil Painting (`royal_int_sailboat_art.webp` — 1:1 step_87.png!)
    box(towerIntG, [1.68, 1.12, 0.05], [-13.2, fy + 2.05, -17.98], ftLobby.ebonyWoodMat);
    box(towerIntG, [1.56, 1.00, 0.055], [-13.2, fy + 2.05, -17.97], mats.goldTrim);
    const boatArt = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 0.92), ftLobby.artMat);
    boatArt.position.set(-13.2, fy + 2.05, -17.93);
    towerIntG.add(boatArt);
    // Continuous Golden-Tan Grommet Pleated Wave Curtain w/ Dark Bottom Hem + Split AC (`1:1 step_87.png`!)
    const padmaCurtain = createPleatedWaveCurtain(mats, 3.65, 2.62, {
      mat: ftLobby.grommetCurtainGoldMat,
      withBottomHem: true,
      withRod: true,
    });
    padmaCurtain.position.set(-15.82, fy + 0.04, -13.8);
    padmaCurtain.rotation.y = Math.PI * 0.5;
    towerIntG.add(padmaCurtain);
    box(towerIntG, [0.26, 0.28, 1.18], [-15.84, fy + flH - 0.36, -13.8], mats.acUnit);
    const presTV = createSmartTVConsole(mats, 2.5, 1.55);
    presTV.position.set(-12.8, fy, -10.12);
    presTV.rotation.y = Math.PI;
    towerIntG.add(presTV);

    // Master King Bedroom inside 601 Padma Suite (with Bolster & Floral Rug!)
    const king601 = createLuxuryHotelBed(mats, { width: 2.02, length: 2.18, withNightstands: true, withRug: true });
    king601.position.set(-6.45, fy, -13.4);
    king601.rotation.y = Math.PI;
    towerIntG.add(king601);
    const desk601 = createExecutiveStudyDesk(mats);
    desk601.position.set(-7.6, fy, -10.5);
    desk601.rotation.y = Math.PI;
    towerIntG.add(desk601);
    const bath601 = createModernBathroom(mats, { omitDoor: Boolean(_activeDoorSystem) });
    bath601.position.set(-6.4, fy, -16.8);
    towerIntG.add(bath601);
    pushModernBathroomCols(fy, -6.4, -16.8);
    pushRoyalCol(fy, -7.55, -5.35, -14.55, -12.25);
    if (_activeDoorSystem) {
      _activeDoorSystem.addHingedDoor({
        parent: towerIntG,
        x: -6.34,
        y: fy,
        z: -15.90,
        width: 0.88,
        height: 2.08,
        axis: 'x',
        swingDir: -1,
        label: '601 Padma Bathroom',
        style: 'mahogany',
        isDouble: false,
        hasRfid: false,
        startOpen: false,
      });
    }
    box(towerIntG, [2.25, flH - 2.46, 1.85], [-6.4, fy + 2.45 + (flH - 2.46) * 0.5, -16.8], ftLobby.wallpaperMat);
    box(towerIntG, [2.29, 0.05, 1.89], [-6.4, fy + 2.46, -16.8], mats.crispWhite);
    addCeilingFan(towerIntG, mats, -13.0, fy + flH - 0.06, -14.2);
    addCeilingFan(towerIntG, mats, -7.6, fy + flH - 0.06, -13.4);

    const presTex = makeSignPlateTex('601 · GRAND EXECUTIVE PADMA SUITE', 'DRAWING LOUNGE & KDA BALCONY', '#3b1f14', '#facc15');
    const presSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.25, 0.34),
      new THREE.MeshStandardMaterial({ map: presTex, emissive: 0xffffff, emissiveMap: presTex, emissiveIntensity: 0.45 }),
    );
    presSign.position.set(-7.8, fy + 2.35, -18.36);
    presSign.rotation.y = Math.PI;
    towerIntG.add(presSign);
    box(towerIntG, [2.00, flH - 2.28, 0.20], [-10.0, fy + 2.28 + (flH - 2.28) * 0.5, -18.2], mats.whiteWall);
    box(towerIntG, [2.00, 0.095, 0.252], [-10.0, fy + flH - 0.048, -18.2], mats.crispWhite);
    box(towerIntG, [2.00, 0.024, 0.236], [-10.0, fy + flH - 0.106, -18.2], mats.mahogany);
    const padmaDoor = createFramedHotelDoorway(mats, 1, { frameOnly: Boolean(_activeDoorSystem) });
    padmaDoor.position.set(-10.0, fy, -18.2);
    towerIntG.add(padmaDoor);
    if (_activeDoorSystem) {
      _activeDoorSystem.addHingedDoor({
        parent: towerIntG,
        x: -10.0,
        y: fy,
        z: -18.2,
        width: 1.72,
        height: 2.24,
        axis: 'x',
        swingDir: 1,
        label: '601 · Grand Executive Padma Suite',
        style: 'mahogany',
        isDouble: true,
        hasRfid: true,
        startOpen: false,
      });
    }

    const corrArt6 = createFramedHeritageArtwork(mats, 1.42, 0.92, 'mosque', true);
    corrArt6.position.set(-4.5, fy + 1.84, -18.34);
    corrArt6.rotation.y = Math.PI;
    towerIntG.add(corrArt6);

    // --- 602 · IMPERIAL MEGHNA SUITE (East Executive Suite + Private Dining Nook!) ---
    addSpaciousHotelFlat(towerIntG, mats, -4.8, fy, -17.9, 10.4, 7.8, '602', {
      subtitle: 'IMPERIAL MEGHNA SUITE',
      mode: 'couple',
      includeLoungeSofa: true,
      ceilingH: flH,
      doorX: 0.6,
      doorWallZ: -18.2,
    });
    placeDiningSet(towerIntG, mats, 1.2, fy, -23.6);
    placeSofa(towerIntG, mats, -3.2, fy, -25.8, 3.2, 0, true);
  }

  // 5) 5TH, 7TH, 8TH, 9TH FLOORS: FULLY FURNISHED SIGNATURE COUPLE, TWIN & TRIPLE SUITES (with Bathrooms, Desks & TVs!)
  for (const fIdx of [4, 6, 7, 8]) {
    const fy = towerFloorYs[fIdx];
    const fNum = fIdx + 1;
    const flH = 3.16;
    box(towerIntG, [19.6, 0.02, 1.3], [-5.2, fy + 0.012, -19.2], mats.redCarpet);
    box(towerIntG, [19.7, 0.016, 1.44], [-5.2, fy + 0.009, -19.2], mats.goldTrim);
    if (fIdx === 4 || fIdx === 7) {
      const hk = createHousekeepingTrolley(mats);
      hk.position.set(-6.8, fy, -18.52);
      towerIntG.add(hk);
    }
    for (const sx of [-11.5, -4.5, 1.2]) {
      cylinder(towerIntG, 0.06, 0.09, 0.16, [sx, fy + 2.05, -18.15], ftLobby.amberSconceMat, 10);
    }
    for (const [wx0, wx1] of [[-16.0, -10.8], [-9.0, 0.0], [1.8, 5.6]]) {
      addCorridorWallSegment(towerIntG, mats, wx0, wx1, fy, flH, -18.0, 0.20, 1.05);
    }
    box(towerIntG, [0.20, flH, 8.0], [-5.3, fy + flH * 0.5, -14.0], mats.whiteWall);

    addSpaciousHotelFlat(towerIntG, mats, -15.8, fy, -17.8, 10.2, 7.6, `${fNum}01`, {
      subtitle: fIdx % 2 === 0 ? 'SIGNATURE COUPLE · MODHUMOTI' : 'IMPERIAL COUPLE SUITE',
      mode: 'couple',
      includeLoungeSofa: fIdx === 4,
      ceilingH: flH,
      doorX: -9.9,
      doorWallZ: -18.0,
    });
    addSpaciousHotelFlat(towerIntG, mats, -5.0, fy, -17.8, 10.4, 7.6, `${fNum}02`, {
      subtitle: fIdx % 2 === 0 ? 'SIGNATURE TWIN · BHAIRAB' : 'SIGNATURE TRIPLE SUITE',
      mode: fIdx % 2 === 0 ? 'twin' : 'family',
      includeSecondSingleBed: fIdx % 2 === 1,
      includeLoungeSofa: false,
      ceilingH: flH,
      doorX: 0.9,
      doorWallZ: -18.0,
    });
    const corrArtF = createFramedHeritageArtwork(mats, 1.38, 0.90, fIdx % 2 === 0 ? 'sundarbans' : 'mosque', true);
    corrArtF.position.set(-4.5, fy + 1.84, -18.14);
    corrArtF.rotation.y = Math.PI;
    towerIntG.add(corrArtF);

    // --- REAR-EAST WING (`x = -5.3..+5.6, z = -27.6..-20.4`): 4 DEDICATED 5-STAR INTERNATIONAL FACILITIES! ---
    for (const [wx0, wx1] of [[-5.3, -1.6], [0.2, 5.6]]) {
      addCorridorWallSegment(towerIntG, mats, wx0, wx1, fy, flH, -20.4, 0.20, 1.05);
    }
    box(towerIntG, [0.20, flH, 7.2], [-5.3, fy + flH * 0.5, -24.0], mats.whiteWall);
    box(towerIntG, [0.05, 0.11, 7.0], [-5.18, fy + 0.055, -24.0], mats.mahogany);
    box(towerIntG, [1.80, flH - 2.28, 0.20], [-0.7, fy + 2.28 + (flH - 2.28) * 0.5, -20.4], mats.whiteWall);
    box(towerIntG, [1.80, 0.095, 0.252], [-0.7, fy + flH - 0.048, -20.4], mats.crispWhite);
    box(towerIntG, [1.80, 0.024, 0.236], [-0.7, fy + flH - 0.106, -20.4], mats.mahogany);
    const wingDoor = createFramedHotelDoorway(mats, -1, { frameOnly: Boolean(_activeDoorSystem) });
    wingDoor.position.set(-0.7, fy, -20.4);
    towerIntG.add(wingDoor);
    if (_activeDoorSystem) {
      const wingLbl = fIdx === 4 ? '503 · Royal Spa & Wellness'
        : fIdx === 6 ? '703 · Business Center'
          : fIdx === 7 ? '803 · Prayer Hall (নামাজ কক্ষ)'
            : '903 · Billiards & VIP Club';
      _activeDoorSystem.addHingedDoor({
        parent: towerIntG,
        x: -0.7,
        y: fy,
        z: -20.4,
        width: 1.72,
        height: 2.24,
        axis: 'x',
        swingDir: -1,
        label: wingLbl,
        style: 'mahogany',
        isDouble: true,
        hasGlassWindow: fIdx !== 7,
        hasRfid: true,
        startOpen: false,
      });
    }
    addCeilingFan(towerIntG, mats, -1.6, fy + flH - 0.06, -24.0);
    addCeilingFan(towerIntG, mats, 2.2, fy + flH - 0.06, -24.0);

    let wingTitle = '';
    let wingSub = '';
    if (fIdx === 4) {
      wingTitle = '503 · ROYAL SPA, SALON & WELLNESS';
      wingSub = 'THAI & AROMATHERAPY MASSAGE · BEAUTY SALON';
      const spa = createRoyalSpaAndSalonSuite(mats);
      spa.position.set(0.35, fy, -24.0);
      towerIntG.add(spa);
      const spaArt = createFramedHeritageArtwork(mats, 1.36, 0.88, 'sundarbans', true);
      spaArt.position.set(-5.16, fy + 1.80, -24.0);
      spaArt.rotation.y = Math.PI * 0.5;
      towerIntG.add(spaArt);
    } else if (fIdx === 6) {
      wingTitle = '703 · EXECUTIVE BUSINESS CENTER';
      wingSub = 'WORKSTATIONS · HIGH-SPEED PRINT · VIP MEETING POD';
      const biz = createExecutiveBusinessCenter(mats);
      biz.position.set(0.35, fy, -24.0);
      towerIntG.add(biz);
      const bizArt = createFramedHeritageArtwork(mats, 1.36, 0.88, 'mosque', true);
      bizArt.position.set(-5.16, fy + 1.80, -24.0);
      bizArt.rotation.y = Math.PI * 0.5;
      towerIntG.add(bizArt);
    } else if (fIdx === 7) {
      wingTitle = '803 · PRAYER HALL · নামাজ কক্ষ';
      wingSub = 'QIBLA MIHRAB · SEPARATE MALE & LADIES SECTIONS';
      const prayer = createHotelPrayerRoomKit(mats);
      prayer.position.set(-1.80, fy, -24.0);
      towerIntG.add(prayer);
      // East-wall Mahogany Shoe Cubby Rack & Marble Wudu Bench
      box(towerIntG, [0.46, 0.92, 2.2], [5.15, fy + 0.46, -24.8], mats.mahogany);
      box(towerIntG, [0.50, 0.05, 2.26], [5.15, fy + 0.94, -24.8], ftLobby.stripedMarbleMat);
      box(towerIntG, [0.52, 0.46, 1.8], [5.12, fy + 0.23, -22.1], ftLobby.stripedMarbleMat);
    } else if (fIdx === 8) {
      wingTitle = '903 · PRESIDENTIAL BILLIARDS & VIP CLUB';
      wingSub = 'CHAMPIONSHIP POOL · MEMBERS LOUNGE · KHULNA';
      const billiards = createVIPBilliardsAndClubLounge(mats);
      billiards.position.set(0.35, fy, -24.0);
      towerIntG.add(billiards);
      const clubArt = createFramedHeritageArtwork(mats, 1.36, 0.88, 'mosque', true);
      clubArt.position.set(-5.16, fy + 1.80, -24.0);
      clubArt.rotation.y = Math.PI * 0.5;
      towerIntG.add(clubArt);
    }
    if (wingTitle) {
      const wTex = makeSignPlateTex(wingTitle, wingSub, '#0f172a', '#facc15');
      const wSign = new THREE.Mesh(
        new THREE.PlaneGeometry(2.5, 0.54),
        new THREE.MeshStandardMaterial({ map: wTex, emissive: 0xffffff, emissiveMap: wTex, emissiveIntensity: 0.5 }),
      );
      wSign.position.set(2.4, fy + 2.28, -20.28);
      towerIntG.add(wSign);
    }
  }

  // 6) 10TH FLOOR TOWER (y = 32.05m): "ROYAL INFINITY" SKY LOUNGE, GRAND PIANO & PANORAMIC OBSERVATION DECK
  {
    const fy = towerFloorYs[9];
    for (let sx = -14.5; sx <= 4.5; sx += 1.6) {
      // Stop ceiling wood beams cleanly clear of the open 10F->RF Tower Stairwell (`x < -12.1, z < -22.1`)!
      const clearStair = sx < -12.0;
      box(towerIntG, [0.22, 0.14, clearStair ? 12.0 : 15.0], [sx, fy + 2.96, clearStair ? -16.1 : -17.6], mats.warmWood);
    }
    for (const lx of [-10.5, -4.0, 2.0]) {
      box(towerIntG, [0.18, 0.05, 13.5], [lx, fy + 2.90, -17.6], mats.ledWarm);
    }
    const skyBuffet = createSapphireBuffetCounter(mats, 6.2);
    skyBuffet.position.set(-0.5, fy, -24.8);
    towerIntG.add(skyBuffet);
    const skyTex = makeSignPlateTex('ROYAL INFINITY · SKY LOUNGE', '10TH FLOOR PANORAMIC DINING & LOUNGE · KHULNA', '#0f172a', '#facc15');
    const skySign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 1.15),
      new THREE.MeshStandardMaterial({ map: skyTex, emissive: 0xffffff, emissiveMap: skyTex, emissiveIntensity: 0.60 }),
    );
    skySign.position.set(-0.5, fy + 2.35, -27.4);
    towerIntG.add(skySign);
    const skyLounge = createSuiteFloralLoungeSet(mats);
    skyLounge.position.set(-10.8, fy, -13.2);
    skyLounge.rotation.y = Math.PI;
    towerIntG.add(skyLounge);

    // Centerpiece Glossy Jet-Black Baby-Grand Concert Piano on Crimson-and-Gold Medallion Rug!
    const grandPiano = createGrandPianoSet(mats);
    grandPiano.position.set(-4.5, fy, -13.6);
    grandPiano.rotation.y = 0.58;
    towerIntG.add(grandPiano);

    const skyJali = createCarvedJaliDividerScreen(mats, 2.35, 2.14);
    skyJali.position.set(-7.6, fy, -14.4);
    skyJali.rotation.y = Math.PI * 0.5;
    towerIntG.add(skyJali);

    const skyArt = createFramedHeritageArtwork(mats, 1.56, 1.02, 'sundarbans', true);
    skyArt.position.set(-12.8, fy + 1.84, -10.04);
    skyArt.rotation.y = Math.PI;
    towerIntG.add(skyArt);

    // Backlit 3-Tier Marble & Walnut "Royal Infinity" Sky Bar + 5 Chrome Swivel Barstools + Crystal Chandeliers!
    const skyBar = createSkyLoungeBarAndStools(mats, 4.6);
    skyBar.position.set(4.5, fy, -14.8);
    skyBar.rotation.y = -Math.PI * 0.5;
    towerIntG.add(skyBar);
    for (const cx of [-8.8, -1.8]) {
      const skyCh = createCrystalLobbyChandelier(mats, 0.92);
      skyCh.position.set(cx, fy + 2.92, -16.8);
      towerIntG.add(skyCh);
    }
    addIndoorPottedPlant(towerIntG, mats, -14.8, fy, -11.2, 1.12, 61);
    addIndoorPottedPlant(towerIntG, mats, 4.6, fy, -24.2, 1.12, 62);
    placeSofa(towerIntG, mats, -1.2, fy, -11.6, 3.2, Math.PI, true);
    for (const [tx, tz] of [[-10.8, -17.8], [-5.8, -17.8], [-1.2, -17.4], [2.8, -18.8]]) {
      placeDiningSet(towerIntG, mats, tx, fy, tz);
    }
  }

  // --- F) AUTHENTIC 10-STORY MAIN TOWER ROOFTOP (y = 35.45m, KHULNA'S FIRST 10F LANDMARK) ---
  // Weathered RCC Parapet Walls + Concrete Drip-Edge Coping + Waterproofing Base Fillets + Steel Safety Top Rail
  box(towerShellG, [twW + 0.4, 1.15, 0.30], [twCX, towerRoofY + 0.58, twZ1], mats.towerTaupe);
  box(towerShellG, [twW + 0.4, 1.15, 0.30], [twCX, towerRoofY + 0.58, twZ0], mats.towerTaupe);
  box(towerShellG, [0.30, 1.15, twD + 0.4], [twX0, towerRoofY + 0.58, twCZ], mats.towerTaupe);
  box(towerShellG, [0.30, 1.15, twD + 0.4], [twX1, towerRoofY + 0.58, twCZ], mats.towerTaupe);
  box(towerShellG, [twW + 0.52, 0.085, 0.38], [twCX, towerRoofY + 1.18, twZ1], rmRoof.copingConc);
  box(towerShellG, [twW + 0.52, 0.085, 0.38], [twCX, towerRoofY + 1.18, twZ0], rmRoof.copingConc);
  box(towerShellG, [0.38, 0.085, twD + 0.52], [twX0, towerRoofY + 1.18, twCZ], rmRoof.copingConc);
  box(towerShellG, [0.38, 0.085, twD + 0.52], [twX1, towerRoofY + 1.18, twCZ], rmRoof.copingConc);
  // Sloped waterproofing mortar base fillet (ghola/flashing) around full interior perimeter
  box(towerShellG, [twW - 0.1, 0.12, 0.11], [twCX, towerRoofY + 0.06, twZ1 - 0.18], rmRoof.weatheredConc);
  box(towerShellG, [twW - 0.1, 0.12, 0.11], [twCX, towerRoofY + 0.06, twZ0 + 0.18], rmRoof.weatheredConc);
  box(towerShellG, [0.11, 0.12, twD - 0.1], [twX0 + 0.18, towerRoofY + 0.06, twCZ], rmRoof.weatheredConc);
  box(towerShellG, [0.11, 0.12, twD - 0.1], [twX1 - 0.18, towerRoofY + 0.06, twCZ], rmRoof.weatheredConc);
  // Subtle Galvanized/Copper Lightning-Protection Earthing Tape & Discreet Single Steel Top Safety Rail
  box(towerShellG, [twW + 0.1, 0.012, 0.025], [twCX, towerRoofY + 1.23, twZ1 + 0.10], rmRoof.copperRod);
  box(towerShellG, [twW + 0.2, 0.028, 0.028], [twCX, towerRoofY + 1.44, twZ1], rmRoof.galvSteel);
  box(towerShellG, [twW + 0.2, 0.028, 0.028], [twCX, towerRoofY + 1.44, twZ0], rmRoof.galvSteel);
  box(towerShellG, [0.028, 0.028, twD + 0.2], [twX0, towerRoofY + 1.44, twCZ], rmRoof.galvSteel);
  box(towerShellG, [0.028, 0.028, twD + 0.2], [twX1, towerRoofY + 1.44, twCZ], rmRoof.galvSteel);
  for (let px = twX0; px <= twX1 + 0.1; px += 2.75) {
    box(towerShellG, [0.026, 0.23, 0.026], [px, towerRoofY + 1.33, twZ1], rmRoof.galvSteel);
    box(towerShellG, [0.026, 0.23, 0.026], [px, towerRoofY + 1.33, twZ0], rmRoof.galvSteel);
  }
  for (let pz = twZ0; pz <= twZ1 + 0.1; pz += 3.0) {
    box(towerShellG, [0.026, 0.23, 0.026], [twX0, towerRoofY + 1.33, pz], rmRoof.galvSteel);
    box(towerShellG, [0.026, 0.23, 0.026], [twX1, towerRoofY + 1.33, pz], rmRoof.galvSteel);
  }
  // Authentic IP65 Caged Exterior Bulkhead Lights mounted on inner parapet faces (3000K quiet security/terrace light!)
  for (const lx of [-12.5, -5.2, 2.2]) {
    addIP65BulkheadLamp(towerShellG, lx, towerRoofY + 0.78, twZ1 - 0.17, Math.PI);
  }
  addIP65BulkheadLamp(towerShellG, twX0 + 0.17, towerRoofY + 0.78, -15.6, Math.PI * 0.5);
  addIP65BulkheadLamp(towerShellG, twX1 - 0.17, towerRoofY + 0.78, -15.6, -Math.PI * 0.5);
  addIP65BulkheadLamp(towerShellG, twX1 - 0.17, towerRoofY + 0.78, -22.2, -Math.PI * 0.5);

  // Subtle Realistic Expansion Joints, Grated Cast-Iron Roof Drains & Monsoon Damp-Patina Staining
  for (const jz of [-21.6, -15.8]) {
    box(towerIntG, [twW - 0.4, 0.006, 0.028], [twCX, towerRoofY + 0.003, jz], rmRoof.expansionJoint);
  }
  for (const jx of [-10.6, -5.2, 0.2]) {
    box(towerIntG, [0.028, 0.006, twD - 0.4], [jx, towerRoofY + 0.003, twCZ], rmRoof.expansionJoint);
  }
  for (const [dx, dz, ps] of [
    [-15.3, -10.7, 2.4], [-5.2, -10.7, 2.1], [4.9, -10.7, 2.3],
    [-15.3, -20.4, 2.2], [4.9, -20.6, 2.2], [4.9, -26.8, 2.4],
  ]) {
    addRoofDrainAndPatina(towerIntG, dx, towerRoofY, dz, ps);
  }
  addRoofDampPatch(towerIntG, -12.8, towerRoofY, -18.5, 4.2, 2.4, 0.25);
  addRoofDampPatch(towerIntG, -6.2, towerRoofY, -22.8, 3.6, 2.6, -0.15);
  addRoofDampPatch(towerIntG, 1.8, towerRoofY, -13.2, 3.8, 2.2, 0.18);

  // Authentic HOLLOW Walkable RCC Lift Machine Room & Stairhead Penthouse Vestibule ([-11.4, towerRoofY, -24.4], 9.2m × 6.4m)
  // Built as 4 hollow exterior walls + white interior lining + open walkable double doorway (`x = -12.75..-10.75, z = -21.2`)
  // so riding Car 1 to `RF` or climbing all 10 stories of stairs delivers players directly into the vestibule and onto the roof!
  box(towerShellG, [9.20, 3.40, 0.24], [-11.40, towerRoofY + 1.70, -27.48], mats.towerTaupe, { uvScale: 2.2 }); // North wall
  box(towerShellG, [0.24, 3.40, 6.40], [-15.88, towerRoofY + 1.70, -24.40], mats.towerTaupe, { uvScale: 2.2 }); // West wall
  box(towerShellG, [0.24, 3.40, 6.40], [-6.92, towerRoofY + 1.70, -24.40], mats.towerTaupe, { uvScale: 2.2 });  // East wall
  // South front wall split around open rooftop double doorway (`x = -12.75 .. -10.75, y = 0 .. 2.24`)
  box(towerShellG, [3.25, 3.40, 0.24], [-14.375, towerRoofY + 1.70, -21.32], mats.towerTaupe, { uvScale: 2.2 });
  box(towerShellG, [3.95, 3.40, 0.24], [-8.775, towerRoofY + 1.70, -21.32], mats.towerTaupe, { uvScale: 2.2 });
  box(towerShellG, [2.04, 1.16, 0.24], [-11.75, towerRoofY + 2.82, -21.32], mats.towerTaupe, { uvScale: 2.2 });
  // Interior white plastered vestibule walls & ceiling soffit (all 4 sides!)
  box(towerIntG, [8.80, 0.14, 6.00], [-11.40, towerRoofY + 3.30, -24.40], ftLobby.warmCeilingMat);
  box(towerIntG, [8.80, 3.24, 0.05], [-11.40, towerRoofY + 1.62, -27.34], mats.whiteWall);
  box(towerIntG, [0.05, 3.24, 6.00], [-15.72, towerRoofY + 1.62, -24.40], mats.whiteWall);
  box(towerIntG, [0.05, 3.24, 6.00], [-7.08, towerRoofY + 1.62, -24.40], mats.whiteWall);
  box(towerIntG, [3.05, 3.24, 0.05], [-14.27, towerRoofY + 1.62, -21.48], mats.whiteWall);
  box(towerIntG, [3.75, 3.24, 0.05], [-8.87, towerRoofY + 1.62, -21.48], mats.whiteWall);
  box(towerIntG, [8.80, 0.02, 1.05], [-11.40, towerRoofY + 0.01, -21.88], mats.marbleFloor, { uvScale: 3.0 });
  // Exterior plinth base trim (split cleanly across doorway!) + RCC drip-edge chhajja roof slab & parapet
  box(towerShellG, [9.36, 0.22, 0.26], [-11.40, towerRoofY + 0.11, -27.55], rmRoof.weatheredConc);
  box(towerShellG, [0.26, 0.22, 6.56], [-15.95, towerRoofY + 0.11, -24.40], rmRoof.weatheredConc);
  box(towerShellG, [0.26, 0.22, 6.56], [-6.85, towerRoofY + 0.11, -24.40], rmRoof.weatheredConc);
  box(towerShellG, [3.33, 0.22, 0.26], [-14.42, towerRoofY + 0.11, -21.25], rmRoof.weatheredConc);
  box(towerShellG, [4.03, 0.22, 0.26], [-8.73, towerRoofY + 0.11, -21.25], rmRoof.weatheredConc);
  box(towerShellG, [9.72, 0.22, 6.92], [-11.4, towerRoofY + 3.46, -24.4], rmRoof.copingConc); // Drip-edge RCC chhajja cornice!
  box(towerShellG, [9.32, 0.26, 0.22], [-11.4, towerRoofY + 3.68, -21.2], rmRoof.copingConc);
  box(towerShellG, [9.32, 0.26, 0.22], [-11.4, towerRoofY + 3.68, -27.6], rmRoof.copingConc);
  // Recessed Galvanized Steel Lift-Machine-Room Cooling Louver Grilles (South & East walls)
  box(towerShellG, [1.88, 0.92, 0.08], [-8.45, towerRoofY + 2.25, -21.18], rmRoof.darkAlum);
  const sLouver = new THREE.Mesh(new THREE.PlaneGeometry(1.76, 0.80), rmRoof.condenserCoil);
  sLouver.position.set(-8.45, towerRoofY + 2.25, -21.135);
  towerShellG.add(sLouver);
  box(towerShellG, [2.04, 0.09, 0.36], [-8.45, towerRoofY + 2.75, -21.02], rmRoof.weatheredConc); // Rain sunshade over louver
  box(towerShellG, [0.08, 0.92, 1.82], [-6.78, towerRoofY + 2.25, -25.4], rmRoof.darkAlum);
  const eLouver = new THREE.Mesh(new THREE.PlaneGeometry(1.70, 0.80), rmRoof.condenserCoil);
  eLouver.position.set(-6.735, towerRoofY + 2.25, -25.4);
  eLouver.rotation.y = Math.PI * 0.5;
  towerShellG.add(eLouver);
  // Open Walkable Painted-Steel Rooftop Fire-Exit Double Access Doorway (`x = -12.75..-10.75`, interactive [E] double doors!)
  box(towerShellG, [0.12, 2.26, 0.28], [-12.75, towerRoofY + 1.13, -21.30], rmRoof.darkAlum);
  box(towerShellG, [0.12, 2.26, 0.28], [-10.75, towerRoofY + 1.13, -21.30], rmRoof.darkAlum);
  box(towerShellG, [2.12, 0.12, 0.28], [-11.75, towerRoofY + 2.26, -21.30], rmRoof.darkAlum);
  if (_activeDoorSystem) {
    _activeDoorSystem.addHingedDoor({
      parent: towerShellG,
      x: -11.75,
      y: towerRoofY,
      z: -21.22,
      width: 1.92,
      height: 2.20,
      axis: 'x',
      swingDir: 1,
      label: 'Rooftop Fire-Exit Door',
      style: 'steel',
      isDouble: true,
      hasGlassWindow: true,
      hasRfid: false,
      startOpen: true,
      maxOpenRad: 1.56,
    });
    // Also add sleek interactive glass doorway on 4F Open Terrace (`x = 2.80, y = 11.65, z = -9.80`, starts OPEN!)
    _activeDoorSystem.addHingedDoor({
      parent: towerShellG,
      x: 2.80,
      y: 11.65,
      z: -9.76,
      width: 2.08,
      height: 2.34,
      axis: 'x',
      swingDir: 1,
      label: '4F Open Terrace Door',
      style: 'glass',
      isDouble: true,
      hasRfid: false,
      startOpen: true,
      maxOpenRad: 1.56,
    });
  } else {
    for (const [hingeX, dir] of [[-12.69, 1], [-10.81, -1]]) {
      const dLeaf = new THREE.Group();
      dLeaf.position.set(hingeX, towerRoofY, -21.22);
      dLeaf.rotation.y = dir * 1.42;
      box(dLeaf, [0.88, 2.16, 0.06], [dir * 0.44, 1.09, 0], rmRoof.galvDark);
      box(dLeaf, [0.34, 0.68, 0.08], [dir * 0.44, 1.54, 0], rmRoof.skylightGlass);
      box(dLeaf, [0.025, 0.24, 0.08], [dir * 0.78, 1.06, 0.04], rmRoof.rawStainless);
      towerShellG.add(dLeaf);
    }
  }
  box(towerShellG, [2.62, 0.14, 0.82], [-11.75, towerRoofY + 2.40, -20.80], rmRoof.weatheredConc); // RCC rain hood!
  box(towerShellG, [2.66, 0.035, 0.86], [-11.75, towerRoofY + 2.48, -20.80], rmRoof.galvSteel);
  box(towerIntG, [1.55, 0.016, 0.72], [-11.75, towerRoofY + 0.008, -20.52], rmRoof.coirMat);
  addIP65BulkheadLamp(towerShellG, -10.35, towerRoofY + 1.92, -21.14, 0);
  addIP65BulkheadLamp(towerShellG, -13.15, towerRoofY + 1.92, -21.14, 0);
  const rfPlaqueTex = makeSignPlateTex('ROOF ACCESS · STAIRS & LIFT ROOM', 'AUTHORIZED MECHANICAL AREA AT REAR', '#22262b', '#e5e7eb');
  const rfPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(1.48, 0.26),
    new THREE.MeshStandardMaterial({ map: rfPlaqueTex, roughness: 0.48, metalness: 0.18 }),
  );
  rfPlaque.position.set(-11.75, towerRoofY + 2.66, -21.14);
  towerShellG.add(rfPlaque);
  // Surface PVC Electrical Conduits, Weatherproof Distribution Breaker Box & Fire Box on Penthouse Wall
  box(towerShellG, [0.46, 0.58, 0.16], [-9.35, towerRoofY + 1.24, -21.12], rmRoof.paintSteel);
  cylinder(towerShellG, 0.016, 0.016, 2.25, [-9.46, towerRoofY + 2.38, -21.15], rmRoof.upvcPipe, 6);
  cylinder(towerShellG, 0.016, 0.016, 2.25, [-9.24, towerRoofY + 2.38, -21.15], rmRoof.upvcPipe, 6);
  box(towerShellG, [0.42, 0.62, 0.18], [-13.68, towerRoofY + 1.18, -21.12], rmRoof.valveRed);
  // Galvanized Steel Caged Vertical Maintenance Cat-Ladder climbing up the East penthouse wall (x = -6.78)
  const catLadder = createSteelRoofCatLadder(3.48);
  catLadder.position.set(-6.78, towerRoofY, -23.1);
  catLadder.rotation.y = Math.PI * 0.5;
  towerShellG.add(catLadder);

  // Authentic Penthouse-Roof Telecom BTS Lattice Mast Site ([-13.4, 39.01, -24.4])
  const telecomSite = createRealisticTelecomSite();
  telecomSite.position.set(-13.2, towerRoofY + 3.56, -24.4);
  towerShellG.add(telecomSite);

  // Authentic Dark 72-Cell Monocrystalline Solar Photovoltaic Array on Penthouse Roof (royal_solar_mono_panel.webp!)
  const solarArray = createRealisticSolarPanelArray(3);
  solarArray.position.set(-8.85, towerRoofY + 3.56, -24.0);
  towerShellG.add(solarArray);

  // Authentic Commercial HVAC / VRF Air-Cooled Rooftop Chiller Bank (live spinning axial fans, insulated pipes & valves!)
  const chillers = createCommercialHVACChillerBank();
  chillers.position.set(-2.55, towerRoofY, -25.1);
  towerShellG.add(chillers);

  // Authentic Elevated Overhead Water Tank Bank (2× 5000L black ribbed HDPE tanks + uPVC header manifold!)
  const waterTanks = createRooftopWaterTankBank();
  waterTanks.position.set(3.25, towerRoofY, -25.6);
  towerShellG.add(waterTanks);

  // Restrained, Architectural Dark-Steel & Frosted-Polycarbonate Terrace Shade Shelter (Front Panoramic Half!)
  const shadeCanopy = createRealisticTerraceShadeCanopy();
  shadeCanopy.position.set(-2.4, towerRoofY, -16.4);
  towerIntG.add(shadeCanopy);

  // Understated Matte-Steel & Honed-Stone Outdoor Patio Tables + 16 Interactive Chairs!
  for (const [px, pz, pyOff, cnt] of [
    [-3.75, -16.35, 0.042, 4],
    [-1.05, -16.35, 0.042, 4],
    [-11.8, -15.4, 0.0, 4],
    [3.05, -14.8, 0.0, 4],
  ]) {
    const pSet = createRealisticTerracePatioSet(cnt);
    pSet.position.set(px, towerRoofY + pyOff, pz);
    towerIntG.add(pSet);
  }

  // Authentic Commercial Brushed-Stainless Charcoal BBQ Catering Trolley (rolls on 4 caster wheels!)
  const bbqCart = createRealisticBBQCart();
  bbqCart.position.set(1.55, towerRoofY, -17.4);
  bbqCart.rotation.y = -0.35;
  towerIntG.add(bbqCart);

  // 3 Poured-Concrete & Muted-Teak Panoramic Overlook Benches along the South KDA Avenue Parapet
  for (const bx of [-12.0, -5.2, 1.4]) {
    const bench = createRealisticConcreteBench(1.75);
    bench.position.set(bx, towerRoofY, -10.85);
    bench.rotation.y = Math.PI;
    towerIntG.add(bench);
  }
  // 2 Interactive Brushed-Stainless Outdoor Waste Bins
  for (const [bx, bz] of [[-10.2, -20.4], [2.45, -18.3]]) {
    const bin = createSteelOutdoorBin();
    bin.position.set(bx, towerRoofY, bz);
    towerIntG.add(bin);
  }
  // Authentic Weathered Terracotta Clay Flower Pots (organic arched fronds — zero geometric egg bushes!)
  for (const [px, pz, sc, sd] of [
    [-14.8, -11.0, 1.15, 11], [-14.0, -11.2, 0.84, 12],
    [-8.6, -10.9, 0.96, 13], [-1.8, -10.9, 0.98, 14],
    [4.6, -11.0, 1.12, 15], [4.7, -19.2, 0.94, 16],
    [-5.8, -18.5, 1.04, 17], [-5.8, -14.2, 0.88, 18],
    [-13.9, -20.3, 0.95, 19], [-7.5, -20.4, 0.90, 20],
  ]) {
    const pot = createRealisticTerracottaPotPlant(sc, sd);
    pot.position.set(px, towerRoofY, pz);
    towerIntG.add(pot);
  }

  const elevatorSystem = {
    car1Cabin: towerLift.car1Cabin,
    car2Cabin: towerLift.car2Cabin,
    floorDoors: towerLift.floorDoors,
    car2FloorDoors: towerLift.car2FloorDoors,
    copHitTargets: towerLift.copHitTargets || [],
    podiumDoorPairs: podiumLift.podiumDoorPairs,
    sync(liftY, doorOpen, floorIndex, direction, time, podiumOpen = 0, podiumFloorY = 0.25, car2Override = null) {
      towerLift.sync(
        liftY,
        doorOpen,
        floorIndex,
        direction,
        time,
        {
          podiumDoorPairs: podiumLift.podiumDoorPairs,
          podiumLed: podiumLift.podiumLed,
          open: podiumOpen,
          floorY: podiumFloorY,
        },
        car2Override,
      );
    },
  };
  // Initialize lift car on GF with sliding doors open so interior cabin is immediately inspectable
  elevatorSystem.sync(0.25, 1.0, 0, 0, 0, 0, 0.25);

  _activeSpinFans = null;
  _activeDoorSystem = null;
  _activeColliders = null;
  setActiveHotelRoyalPhysics(null);
  return {
    root,
    exteriorG,
    interiorG,
    towerShellG,
    towerIntG,
    spinFans,
    interiorColliders,
    physics,
    elevatorSystem,
    mats,
    setCutaway(enabled) {
      exteriorG.visible = !enabled;
      towerShellG.visible = !enabled;
    },
  };
}
