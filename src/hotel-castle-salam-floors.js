import * as THREE from 'three';
import { box, cylinder, rodBetween } from './scene-utils.js';
import {
  buildCastleRooftopConnectingStair,
  getCastleVerticalMats,
  addBoiserieFrame,
  addArtDecoWallTorch,
  addSculptedAlabasterPedestalUrn,
} from './hotel-castle-salam-vertical.js';
import {
  addContactShadow,
  createFramedHotelArt,
  createRoomNumberPlaque,
  createLushArecaPalm,
  createHourglassCrystalColumn,
  createEdisonRingChandelier,
  createGrandBallroomChandelier,
  createLuxuryDrumPendant,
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

let _castleDoorSystem = null;
export function setActiveCastleDoorSystem(ds = null) {
  _castleDoorSystem = ds;
}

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

/* ============================================================================
 * SHARED 5-STAR ARCHITECTURAL DETAIL HELPERS (ZERO FLOATING SINGLE BEAMS!)
 * ========================================================================== */
const _bannerMatCache = new Map();
const _curatedArtCache = new Map();
let _glowEmberMat = null;
let _poolTurqLedMat = null;
let _navyVelvetMat = null;
let _bottleMats = null;
let _ringCoralMat = null;
let _ringWhiteMat = null;
let _hedgeLushMat = null;
let _umbrellaCanopyMat = null;
let _stageBeamMat = null;
let _worldClockMat = null;

/**
 * Curated 5-Star Khulna & Castle Salam Museum Painting Collection (eliminates cloned single artwork!).
 * Variants: 'sunburst' (v4 WebP), 'sundarbans', 'shatGombuj', 'abstractGold', 'botanical'
 */
function getCuratedArtMat(variant, vm) {
  if (!variant || variant === 'sunburst') return vm.heritageArt;
  if (_curatedArtCache.has(variant)) return _curatedArtCache.get(variant);
  const Wc = 512, Hc = 640;
  const c = document.createElement('canvas');
  c.width = Wc; c.height = Hc;
  const ctx = c.getContext('2d');

  if (variant === 'sundarbans') {
    // Misty Golden-Hour Sundarbans Mangroves & Liquid Amber River Reflection
    const sky = ctx.createLinearGradient(0, 0, 0, Hc * 0.60);
    sky.addColorStop(0.0, '#182438');
    sky.addColorStop(0.45, '#59423a');
    sky.addColorStop(0.82, '#c88c48');
    sky.addColorStop(1.0, '#f5d284');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, Wc, Hc * 0.60);
    // Low golden sun disc + misty halo
    const sun = ctx.createRadialGradient(Wc * 0.56, Hc * 0.44, 10, Wc * 0.56, Hc * 0.44, 155);
    sun.addColorStop(0.0, 'rgba(255,248,214,0.98)');
    sun.addColorStop(0.28, 'rgba(255,212,126,0.58)');
    sun.addColorStop(1.0, 'rgba(255,180,82,0.0)');
    ctx.fillStyle = sun; ctx.fillRect(0, 0, Wc, Hc * 0.62);
    ctx.beginPath(); ctx.arc(Wc * 0.56, Hc * 0.44, 38, 0, Math.PI * 2);
    ctx.fillStyle = '#fff5d4'; ctx.fill();
    // Distant misty treeline
    ctx.fillStyle = 'rgba(32, 34, 42, 0.55)';
    ctx.beginPath(); ctx.moveTo(0, Hc * 0.58);
    for (let x = 0; x <= Wc; x += 18) {
      ctx.lineTo(x, Hc * 0.50 - Math.sin(x * 0.04) * 18 - Math.cos(x * 0.11) * 12);
    }
    ctx.lineTo(Wc, Hc * 0.60); ctx.closePath(); ctx.fill();
    // Shimmering river reflection
    const riv = ctx.createLinearGradient(0, Hc * 0.58, 0, Hc);
    riv.addColorStop(0.0, '#d89b4e');
    riv.addColorStop(0.35, '#473634');
    riv.addColorStop(1.0, '#0f1928');
    ctx.fillStyle = riv; ctx.fillRect(0, Hc * 0.58, Wc, Hc * 0.42);
    for (let y = Hc * 0.60; y < Hc - 12; y += 7) {
      const t = (y - Hc * 0.60) / (Hc * 0.40);
      const rw = 26 + (1 - t) * 110 + Math.sin(y * 0.6) * 20;
      ctx.fillStyle = `rgba(255, 224, 142, ${(1 - t) * 0.55})`;
      ctx.fillRect(Wc * 0.56 - rw * 0.5, y, rw, 2.5);
    }
    // Foreground dark mangrove bank & curved Sundari tree branches + tiny wooden sampan boat silhouette!
    ctx.fillStyle = '#0d151c';
    ctx.beginPath(); ctx.moveTo(0, Hc * 0.66); ctx.quadraticCurveTo(140, Hc * 0.56, 210, Hc * 0.64); ctx.lineTo(0, Hc * 0.72); ctx.fill();
    ctx.strokeStyle = '#0d151c'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(52, Hc * 0.63); ctx.quadraticCurveTo(95, Hc * 0.36, 175, Hc * 0.25); ctx.stroke();
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(92, Hc * 0.46); ctx.quadraticCurveTo(40, Hc * 0.30, 12, Hc * 0.22); ctx.stroke();
    for (const [cx, cy, r] of [[155, 165, 58], [105, 195, 52], [45, 165, 62], [210, 190, 42], [445, 235, 64], [485, 275, 52]]) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(12, 22, 26, 0.90)'; ctx.fill();
    }
    // Small traditional boat silhouette drifting in gold river
    ctx.beginPath(); ctx.moveTo(310, Hc * 0.71); ctx.quadraticCurveTo(355, Hc * 0.745, 405, Hc * 0.705); ctx.lineTo(392, Hc * 0.725); ctx.lineTo(322, Hc * 0.725); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(356, Hc * 0.71, 14, Math.PI, 0); ctx.fill();
  } else if (variant === 'shatGombuj') {
    // Khulna / Bagerhat Heritage Terracotta Domes & Pointed Arches in Twilight Sapphire & Gold Leaf
    const bg = ctx.createLinearGradient(0, 0, 0, Hc);
    bg.addColorStop(0.0, '#0e1d36');
    bg.addColorStop(0.55, '#1f365c');
    bg.addColorStop(0.85, '#8c5234');
    bg.addColorStop(1.0, '#2a1812');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, Wc, Hc);
    // Gold-leaf full moon halo behind domes
    const m = ctx.createRadialGradient(Wc * 0.5, Hc * 0.28, 12, Wc * 0.5, Hc * 0.28, 190);
    m.addColorStop(0, 'rgba(248,218,136,0.92)');
    m.addColorStop(0.42, 'rgba(214,168,82,0.34)');
    m.addColorStop(1, 'rgba(214,168,82,0.0)');
    ctx.fillStyle = m; ctx.fillRect(0, 0, Wc, Hc);
    // Fine gold-leaf Art-Deco geometric halo arc
    ctx.strokeStyle = 'rgba(240,204,116,0.65)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(Wc * 0.5, Hc * 0.42, 175, Math.PI, 0); ctx.stroke();
    // Terracotta dome skyline
    ctx.fillStyle = '#5c2c1d';
    for (const [dx, r] of [[116, 44], [202, 52], [256, 62], [310, 52], [396, 44]]) {
      ctx.beginPath(); ctx.arc(dx, Hc * 0.50, r, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#e5be6a'; ctx.fillRect(dx - 2, Hc * 0.50 - r - 18, 4, 18); ctx.fillStyle = '#5c2c1d';
    }
    ctx.fillStyle = '#472116'; ctx.fillRect(54, Hc * 0.49, Wc - 108, Hc * 0.36);
    // Corner heritage turret towers
    ctx.fillStyle = '#3a1a11';
    ctx.fillRect(36, Hc * 0.38, 42, Hc * 0.48); ctx.fillRect(Wc - 78, Hc * 0.38, 42, Hc * 0.48);
    // Warm amber illuminated pointed terracotta arches
    for (let i = 0; i < 5; i++) {
      const ax = 104 + i * 76;
      const aw = i === 2 ? 54 : 42;
      const ah = i === 2 ? 145 : 118;
      const ay = Hc * 0.85;
      const ag = ctx.createLinearGradient(0, ay - ah, 0, ay);
      ag.addColorStop(0, '#f5c768'); ag.addColorStop(1, '#9c521c');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.moveTo(ax - aw * 0.5, ay);
      ctx.lineTo(ax - aw * 0.5, ay - ah * 0.62);
      ctx.quadraticCurveTo(ax - aw * 0.4, ay - ah, ax, ay - ah);
      ctx.quadraticCurveTo(ax + aw * 0.4, ay - ah, ax + aw * 0.5, ay - ah * 0.62);
      ctx.lineTo(ax + aw * 0.5, ay); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e6c270'; ctx.lineWidth = 2; ctx.stroke();
    }
    // Reflecting foreground courtyard pool
    ctx.fillStyle = '#121d2e'; ctx.fillRect(0, Hc * 0.85, Wc, Hc * 0.15);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = 'rgba(242,196,102,0.34)';
      ctx.fillRect(92 + i * 76, Hc * 0.87, 24, Hc * 0.11);
    }
  } else if (variant === 'abstractGold') {
    // 5-Star Modern Navy, Espresso & Metallic Gold-Leaf Impasto Geometric Canvas
    ctx.fillStyle = '#141f33'; ctx.fillRect(0, 0, Wc, Hc);
    // Warm diagonal alabaster & charcoal color blocks
    ctx.fillStyle = '#efe5d2';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Wc * 0.62, 0); ctx.lineTo(Wc * 0.28, Hc); ctx.lineTo(0, Hc); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2d2018';
    ctx.beginPath(); ctx.moveTo(Wc * 0.48, Hc * 0.34); ctx.lineTo(Wc, Hc * 0.16); ctx.lineTo(Wc, Hc); ctx.lineTo(Wc * 0.32, Hc); ctx.closePath(); ctx.fill();
    // Large overlapping metallic gold-leaf arc & brushed ribbon strokes
    const gl = ctx.createLinearGradient(40, 80, Wc - 40, Hc - 80);
    gl.addColorStop(0.0, '#c89b3c'); gl.addColorStop(0.45, '#fce59d'); gl.addColorStop(0.75, '#b88628'); gl.addColorStop(1.0, '#edd07c');
    ctx.fillStyle = gl;
    ctx.beginPath(); ctx.arc(Wc * 0.54, Hc * 0.46, 138, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#141f33';
    ctx.beginPath(); ctx.arc(Wc * 0.46, Hc * 0.50, 96, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = gl; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(32, Hc * 0.78); ctx.lineTo(Wc - 32, Hc * 0.18); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeRect(42, 42, Wc - 84, Hc - 84);
    for (let i = 0; i < 48; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,232,158,0.38)' : 'rgba(20,30,48,0.22)';
      ctx.fillRect((i * 73) % (Wc - 60) + 24, (i * 119) % (Hc - 80) + 32, 34 + (i % 5) * 18, 6);
    }
  } else {
    // 'botanical' — Luxury Ivory, Deep Emerald & Antique-Gold Tropical Palm Leaf Etching
    const bg = ctx.createLinearGradient(0, 0, Wc, Hc);
    bg.addColorStop(0, '#f5eee0'); bg.addColorStop(1, '#e4d6bc');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, Wc, Hc);
    ctx.strokeStyle = '#c49b46'; ctx.lineWidth = 3; ctx.strokeRect(26, 26, Wc - 52, Hc - 52);
    // Soft sage organic arch backing
    ctx.fillStyle = '#1a4236';
    ctx.beginPath();
    ctx.moveTo(96, Hc - 64); ctx.lineTo(96, 220);
    ctx.arc(Wc * 0.5, 220, Wc * 0.5 - 96, Math.PI, 0);
    ctx.lineTo(Wc - 96, Hc - 64); ctx.closePath(); ctx.fill();
    // Twin sweeping metallic-gold tropical palm fronds
    const drawFrond = (bx, by, tx, ty, col, leaflets) => {
      ctx.strokeStyle = col; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo((bx + tx) * 0.5 - 30, (by + ty) * 0.5, tx, ty); ctx.stroke();
      for (let i = 1; i <= leaflets; i++) {
        const t = i / (leaflets + 1);
        const sx = (1 - t) * (1 - t) * bx + 2 * (1 - t) * t * ((bx + tx) * 0.5 - 30) + t * t * tx;
        const sy = (1 - t) * (1 - t) * by + 2 * (1 - t) * t * ((by + ty) * 0.5) + t * t * ty;
        const len = Math.sin(t * Math.PI) * 112;
        ctx.fillStyle = col;
        for (const sgn of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(sx + sgn * len * 0.55, sy - len * 0.32, sx + sgn * len, sy - len * 0.14);
          ctx.quadraticCurveTo(sx + sgn * len * 0.45, sy + 12, sx, sy);
          ctx.fill();
        }
      }
    };
    drawFrond(220, Hc - 64, 305, 118, '#e8c876', 11);
    drawFrond(300, Hc - 64, 170, 210, '#f7e5ad', 8);
  }

  // Subtle linen-canvas grain border vignette
  ctx.strokeStyle = 'rgba(218, 180, 102, 0.55)'; ctx.lineWidth = 4; ctx.strokeRect(4, 4, Wc - 8, Hc - 8);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: tex, emissive: 0xffecc0, emissiveMap: tex, emissiveIntensity: 0.24,
    roughness: 0.38, metalness: 0.12,
  });
  _curatedArtCache.set(variant, mat);
  return mat;
}

function getWorldClockTrioMat() {
  if (_worldClockMat) return _worldClockMat;
  const Wc = 768, Hc = 224;
  const c = document.createElement('canvas'); c.width = Wc; c.height = Hc;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b120d'; ctx.fillRect(0, 0, Wc, Hc);
  ctx.strokeStyle = '#d8b464'; ctx.lineWidth = 4; ctx.strokeRect(8, 8, Wc - 16, Hc - 16);
  const clocks = [
    ['KHULNA', 10, 10, 148],
    ['DUBAI', 8, 10, 384],
    ['LONDON', 4, 10, 620],
  ];
  for (const [city, hr, mn, cx] of clocks) {
    const cy = 92, r = 60;
    ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, Math.PI * 2); ctx.fillStyle = '#d8b464'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = '#0f1c32'; ctx.fill();
    for (let t = 0; t < 12; t++) {
      const a = (t / 12) * Math.PI * 2 - Math.PI * 0.5;
      ctx.strokeStyle = '#f2d384'; ctx.lineWidth = t % 3 === 0 ? 3.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 11), cy + Math.sin(a) * (r - 11));
      ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
      ctx.stroke();
    }
    const ha = ((hr % 12) + mn / 60) * (Math.PI / 6) - Math.PI * 0.5;
    const ma = (mn / 60) * Math.PI * 2 - Math.PI * 0.5;
    ctx.strokeStyle = '#fff4d4'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ha) * 32, cy + Math.sin(ha) * 32); ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ma) * 44, cy + Math.sin(ma) * 44); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fillStyle = '#f2d384'; ctx.fill();
    ctx.fillStyle = '#f2d384'; ctx.textAlign = 'center'; ctx.font = '700 22px "Segoe UI", Arial, sans-serif';
    ctx.fillText(city, cx, 186);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  _worldClockMat = new THREE.MeshStandardMaterial({
    map: tex, emissive: 0xffecc0, emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.28, metalness: 0.25,
  });
  return _worldClockMat;
}

function getSharedBannerMat(title, subtitle, {
  bg = '#132036',
  bgBottom = '#0b1424',
  border = '#d8b468',
  text = '#fff6dc',
  sub = '#e5c678',
  w = 1024,
  h = 224,
  emissiveIntensity = 0.78,
} = {}) {
  const key = `${title}|${subtitle}|${bg}|${w}x${h}`;
  if (_bannerMatCache.has(key)) return _bannerMatCache.get(key);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle satin warm center glow behind lettering
  const rad = ctx.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.48, w * 0.46);
  rad.addColorStop(0, 'rgba(216, 180, 104, 0.22)');
  rad.addColorStop(1, 'rgba(216, 180, 104, 0.0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, w, h);

  // Double Art-Deco hairline antique-gold frame + corner diamonds
  ctx.strokeStyle = border;
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, w - 24, h - 24);
  ctx.lineWidth = 1.6;
  ctx.strokeRect(22, 22, w - 44, h - 44);
  ctx.fillStyle = border;
  for (const [dx, dy] of [[22, 22], [w - 22, 22], [22, h - 22], [w - 22, h - 22]]) {
    ctx.beginPath();
    ctx.moveTo(dx, dy - 6);
    ctx.lineTo(dx + 6, dy);
    ctx.lineTo(dx, dy + 6);
    ctx.lineTo(dx - 6, dy);
    ctx.closePath();
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = text;
  ctx.font = `700 ${Math.round(h * 0.34)}px Georgia, "Times New Roman", serif`;
  ctx.fillText(title, w * 0.5, subtitle ? h * 0.41 : h * 0.51);

  if (subtitle) {
    ctx.fillStyle = sub;
    ctx.font = `600 ${Math.round(h * 0.13)}px "Segoe UI", Arial, sans-serif`;
    const tracked = subtitle.split('').join('\u2009');
    ctx.fillText(tracked, w * 0.5, h * 0.72);
    // Flanking hairline accent ticks
    ctx.fillRect(w * 0.16, h * 0.72 - 1, w * 0.06, 2);
    ctx.fillRect(w * 0.78, h * 0.72 - 1, w * 0.06, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex,
    emissive: 0xfff3d4,
    emissiveMap: tex,
    emissiveIntensity,
    roughness: 0.28,
    metalness: 0.15,
  });
  _bannerMatCache.set(key, mat);
  return mat;
}

function getExtraLuxuryMats() {
  if (!_navyVelvetMat) {
    _navyVelvetMat = new THREE.MeshStandardMaterial({ color: 0x162540, roughness: 0.84, metalness: 0.06 });
    _glowEmberMat = new THREE.MeshStandardMaterial({
      color: 0x3b1208,
      emissive: 0xff4500,
      emissiveIntensity: 1.95,
      roughness: 0.90,
    });
    _poolTurqLedMat = new THREE.MeshStandardMaterial({
      color: 0xa5f3fc,
      emissive: 0x22d3ee,
      emissiveIntensity: 2.05,
      roughness: 0.16,
    });
    _bottleMats = [
      new THREE.MeshPhysicalMaterial({ color: 0x0f766e, roughness: 0.14, clearcoat: 0.7, transparent: true, opacity: 0.88 }),
      new THREE.MeshPhysicalMaterial({ color: 0xb45309, roughness: 0.14, clearcoat: 0.7, transparent: true, opacity: 0.88 }),
      new THREE.MeshPhysicalMaterial({ color: 0x9f1239, roughness: 0.14, clearcoat: 0.7, transparent: true, opacity: 0.88 }),
      new THREE.MeshPhysicalMaterial({ color: 0x1d4ed8, roughness: 0.14, clearcoat: 0.7, transparent: true, opacity: 0.88 }),
      new THREE.MeshPhysicalMaterial({ color: 0xd9f99d, roughness: 0.16, clearcoat: 0.65, transparent: true, opacity: 0.82 }),
    ];
    _ringCoralMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.34, metalness: 0.04 });
    _ringWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.30, metalness: 0.04 });
    _hedgeLushMat = new THREE.MeshStandardMaterial({ color: 0x1d5b2d, roughness: 0.86, metalness: 0.02 });
    _umbrellaCanopyMat = new THREE.MeshStandardMaterial({ color: 0xf6efe2, roughness: 0.68, metalness: 0.02, side: THREE.DoubleSide });
    const bc = document.createElement('canvas'); bc.width = 128; bc.height = 256;
    const bctx = bc.getContext('2d');
    const bg = bctx.createRadialGradient(64, 240, 4, 64, 155, 118);
    bg.addColorStop(0.0, 'rgba(255, 212, 128, 0.86)');
    bg.addColorStop(0.4, 'rgba(255, 188, 92, 0.34)');
    bg.addColorStop(1.0, 'rgba(255, 170, 68, 0.0)');
    bctx.fillStyle = bg; bctx.fillRect(0, 0, 128, 256);
    const bTex = new THREE.CanvasTexture(bc); bTex.colorSpace = THREE.SRGBColorSpace;
    _stageBeamMat = new THREE.MeshBasicMaterial({
      map: bTex, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
  }
  return {
    navyVelvet: _navyVelvetMat,
    glowEmber: _glowEmberMat,
    poolTurqLed: _poolTurqLedMat,
    bottles: _bottleMats,
    ringCoral: _ringCoralMat,
    ringWhite: _ringWhiteMat,
    hedgeLush: _hedgeLushMat,
    umbrellaCanopy: _umbrellaCanopyMat,
    stageBeam: _stageBeamMat,
  };
}

/**
 * Closed 4-sided architectural recessed ceiling coffer tray w/ optional antique-gold step bead & 4-sided warm LED cove!
 */
function addClosedCeilingCoffer(grp, cx, cz, cw, cd, ceilY, A, vm, {
  drop = 0.15,
  rim = 0.22,
  goldTrim = true,
  cove = true,
} = {}) {
  const beamY = ceilY - drop * 0.5;
  const innerD = Math.max(0.12, cd - rim * 2);
  const innerW = Math.max(0.12, cw - rim * 2);
  // North (-Z), South (+Z) full width; West (-X), East (+X) exact inner span (zero z-fighting!)
  box(grp, [cw, drop, rim], [cx, beamY, cz - cd * 0.5 + rim * 0.5], A.ceilingWhite, { castShadow: false });
  box(grp, [cw, drop, rim], [cx, beamY, cz + cd * 0.5 - rim * 0.5], A.ceilingWhite, { castShadow: false });
  box(grp, [rim, drop, innerD], [cx - cw * 0.5 + rim * 0.5, beamY, cz], A.ceilingWhite, { castShadow: false });
  box(grp, [rim, drop, innerD], [cx + cw * 0.5 - rim * 0.5, beamY, cz], A.ceilingWhite, { castShadow: false });

  if (goldTrim) {
    const gy = ceilY - drop - 0.012;
    const gt = 0.032;
    box(grp, [innerW + gt * 2, 0.024, gt], [cx, gy, cz - innerD * 0.5 - gt * 0.5], vm.antiqueGold, { castShadow: false });
    box(grp, [innerW + gt * 2, 0.024, gt], [cx, gy, cz + innerD * 0.5 + gt * 0.5], vm.antiqueGold, { castShadow: false });
    box(grp, [gt, 0.024, innerD], [cx - innerW * 0.5 - gt * 0.5, gy, cz], vm.antiqueGold, { castShadow: false });
    box(grp, [gt, 0.024, innerD], [cx + innerW * 0.5 + gt * 0.5, gy, cz], vm.antiqueGold, { castShadow: false });
  }
  if (cove) {
    const cy = ceilY - Math.min(0.055, drop * 0.42);
    const ct = 0.055;
    box(grp, [innerW - 0.04, 0.042, ct], [cx, cy, cz - innerD * 0.5 + ct * 0.5], A.warmCove, { castShadow: false });
    box(grp, [innerW - 0.04, 0.042, ct], [cx, cy, cz + innerD * 0.5 - ct * 0.5], A.warmCove, { castShadow: false });
    box(grp, [ct, 0.042, innerD - ct * 2], [cx - innerW * 0.5 + ct * 0.5, cy, cz], A.warmCove, { castShadow: false });
    box(grp, [ct, 0.042, innerD - ct * 2], [cx + innerW * 0.5 - ct * 0.5, cy, cz], A.warmCove, { castShadow: false });
  }
}

/**
 * Framed Curated Castle Salam Painting w/ stepped dark-bronze + antique-gold bezel & warm brass picture light!
 * rotY = 0 faces +Z, Math.PI/2 faces +X, -Math.PI/2 faces -X, Math.PI faces -Z.
 */
function addFramedHeritageArt(grp, w, h, x, y, z, rotY, vm, variant = 'sunburst') {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const f = 0.055;
  box(g, [w + f * 2 + 0.04, h + f * 2 + 0.04, 0.028], [0, 0, 0.014], vm.darkBronzeFrame, { castShadow: false });
  box(g, [w + f * 2, f, 0.022], [0, (h + f) * 0.5, 0.030], vm.antiqueGold, { castShadow: false });
  box(g, [w + f * 2, f, 0.022], [0, -(h + f) * 0.5, 0.030], vm.antiqueGold, { castShadow: false });
  box(g, [f, h, 0.022], [-(w + f) * 0.5, 0, 0.030], vm.antiqueGold, { castShadow: false });
  box(g, [f, h, 0.022], [(w + f) * 0.5, 0, 0.030], vm.antiqueGold, { castShadow: false });
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(w, h), getCuratedArtMat(variant, vm));
  canvas.position.set(0, 0, 0.032);
  g.add(canvas);
  // Subtle antique-gold gallery picture light bar above frame
  const barW = Math.min(w * 0.55, 0.62);
  rodBetween(g, [0, h * 0.5 + f + 0.06, 0.02], [0, h * 0.5 + f + 0.09, 0.14], 0.010, vm.antiqueGold, 6);
  box(g, [barW, 0.026, 0.034], [0, h * 0.5 + f + 0.09, 0.145], vm.antiqueGold, { castShadow: false });
  box(g, [barW - 0.04, 0.012, 0.020], [0, h * 0.5 + f + 0.075, 0.145], vm.amberSconce, { castShadow: false });
  grp.add(g);
}

/**
 * 5-Star Luxury Cantilevered Cream Canvas & Brushed Antique-Gold Patio Umbrella w/ Under-Rib Warm Solar LED!
 */
function addResortPatioUmbrella(grp, x, y, z, vm, { radius = 1.48, height = 2.48 } = {}) {
  const { umbrellaCanopy } = getExtraLuxuryMats();
  box(grp, [0.58, 0.08, 0.58], [x, y + 0.04, z], vm.emperadorMarble);
  box(grp, [0.62, 0.026, 0.62], [x, y + 0.085, z], vm.antiqueGold);
  cylinder(grp, 0.034, 0.038, height, [x, y + height * 0.5, z], vm.darkBronzeFrame, 10);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, 0.44, 8, 1, true), umbrellaCanopy);
  cone.position.set(x, y + height - 0.06, z);
  grp.add(cone);
  // Subtle scalloped gold rim & crown brass finial
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.02, 0.016, 6, 8), vm.antiqueGold);
  rim.rotation.x = Math.PI * 0.5;
  rim.rotation.z = Math.PI / 8;
  rim.position.set(x, y + height - 0.28, z);
  grp.add(rim);
  cylinder(grp, 0.025, 0.045, 0.11, [x, y + height + 0.21, z], vm.antiqueGold, 10);
  // Warm subtle recessed solar glow ring hugging central pole under canopy
  cylinder(grp, 0.14, 0.14, 0.025, [x, y + height - 0.30, z], vm.amberSconce, 12);
}

/**
 * Sculpted Dark Emperador & Antique-Gold Rooftop Fire-Pit Bowl w/ Glowing Red-Orange Lava Embers & Warm Flame Halo!
 */
function addRooftopFirePit(grp, cols, x, y, z, vm) {
  const { glowEmber, stageBeam } = getExtraLuxuryMats();
  cylinder(grp, 0.68, 0.72, 0.06, [x, y + 0.03, z], vm.creamMarbleTread, 24);
  cylinder(grp, 0.60, 0.64, 0.38, [x, y + 0.25, z], vm.emperadorMarble, 24);
  cylinder(grp, 0.62, 0.62, 0.028, [x, y + 0.445, z], vm.antiqueGold, 24);
  // Glowing charcoal ember bed + decorative glowing fire-rock clusters
  cylinder(grp, 0.46, 0.44, 0.06, [x, y + 0.44, z], glowEmber, 18);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const r = i === 0 ? 0 : 0.18 + (i % 2) * 0.08;
    const ember = new THREE.Mesh(new THREE.DodecahedronGeometry(0.068 - (i % 3) * 0.01, 0), glowEmber);
    ember.position.set(x + Math.cos(a) * r, y + 0.49, z + Math.sin(a) * r);
    grp.add(ember);
  }
  // Tempered glass wind-guard collar + soft crossed additive warm flame glow planes
  for (const ry of [0, Math.PI * 0.5]) {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.92), stageBeam);
    fl.position.set(x, y + 0.88, z);
    fl.rotation.y = ry;
    fl.userData.noMerge = true;
    grp.add(fl);
  }
  if (cols) pushCol(cols, x - 0.68, x + 0.68, z - 0.68, z + 0.68);
}

/**
 * Ornate 5-Star Antique-Gold Birdcage Bellman Luggage Trolley loaded w/ Vintage Stitched Leather Suitcases!
 */
function addBellmanLuggageCart(grp, cols, x, y, z, rotY, A, vm) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  addContactShadow(g, 1.38, 0.86, 0, 0, 0, A);
  // 4 black-rubber & brass caster wheels
  for (const [wx, wz] of [[-0.46, -0.24], [0.46, -0.24], [-0.46, 0.24], [0.46, 0.24]]) {
    const wh = cylinder(g, 0.065, 0.065, 0.036, [wx, 0.065, wz], A.blackMetal, 12);
    wh.rotation.x = Math.PI * 0.5;
  }
  // Crimson velvet cushioned base deck w/ brushed antique-gold wraparound bumper
  box(g, [1.14, 0.09, 0.66], [0, 0.175, 0], A.crimsonVelvet);
  box(g, [1.19, 0.036, 0.71], [0, 0.14, 0], vm.antiqueGold);
  // Twin arched antique-gold birdcage frame bars + center ball finial + hanging garment rail
  for (const side of [-1, 1]) {
    const sx = side * 0.50;
    cylinder(g, 0.018, 0.018, 1.24, [sx, 0.82, -0.22], vm.antiqueGold, 8);
    cylinder(g, 0.018, 0.018, 1.24, [sx, 0.82, 0.22], vm.antiqueGold, 8);
    rodBetween(g, [sx, 1.44, -0.22], [sx * 0.62, 1.72, 0], 0.018, vm.antiqueGold, 8);
    rodBetween(g, [sx, 1.44, 0.22], [sx * 0.62, 1.72, 0], 0.018, vm.antiqueGold, 8);
  }
  rodBetween(g, [-0.31, 1.72, 0], [0.31, 1.72, 0], 0.020, vm.antiqueGold, 8);
  const fin = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), vm.antiqueGold);
  fin.position.set(0, 1.78, 0);
  g.add(fin);
  // 2 Vintage stitched caramel & espresso leather guest suitcases w/ brass corner clasps
  box(g, [0.58, 0.36, 0.26], [-0.14, 0.40, 0.04], A.espressoLeather);
  box(g, [0.60, 0.024, 0.28], [-0.14, 0.40, 0.04], vm.antiqueGold);
  box(g, [0.46, 0.26, 0.22], [-0.10, 0.71, 0.02], A.caramelLeather);
  box(g, [0.48, 0.02, 0.24], [-0.10, 0.71, 0.02], vm.antiqueGold);
  box(g, [0.22, 0.52, 0.34], [0.30, 0.48, 0.0], A.royalBlueVelvet);
  grp.add(g);
  if (cols) pushCol(cols, x - 0.55, x + 0.55, z - 0.65, z + 0.65);
}

/**
 * Plush bordered Royal Sapphire-Navy & Antique-Gold woven area rug (reuses v4 1024px WebP normal-mapped carpet!).
 */
function addNavyGoldAreaRug(grp, w, d, x, y, z, vm) {
  const { navyVelvet } = getExtraLuxuryMats();
  box(grp, [w + 0.06, 0.012, d + 0.06], [x, y + 0.008, z], navyVelvet, { castShadow: false });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w, d), vm.carpetRunner);
  top.rotation.x = -Math.PI * 0.5;
  top.position.set(x, y + 0.016, z);
  top.receiveShadow = true;
  grp.add(top);
}

/**
 * Sleek suspended brushed-gold & warm frosted-alabaster globe pendant fixture.
 */
function addHangingBrassPendant(grp, x, ceilY, z, drop, vm, radius = 0.105) {
  cylinder(grp, 0.055, 0.055, 0.024, [x, ceilY - 0.012, z], vm.antiqueGold, 10);
  const rodLen = Math.max(0.14, drop - radius * 1.4);
  cylinder(grp, 0.009, 0.009, rodLen, [x, ceilY - 0.024 - rodLen * 0.5, z], vm.darkBronzeFrame, 6);
  const gy = ceilY - drop;
  cylinder(grp, radius * 0.42, radius * 0.28, 0.045, [x, gy + radius * 0.92, z], vm.antiqueGold, 10);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 10), vm.amberSconce);
  globe.position.set(x, gy, z);
  grp.add(globe);
}

/**
 * Tiny glowing cordless brushed-brass tabletop hospitality lamp.
 */
function addBrassTableLamp(grp, x, topY, z, vm, scale = 1.0) {
  cylinder(grp, 0.052 * scale, 0.062 * scale, 0.020 * scale, [x, topY + 0.010 * scale, z], vm.antiqueGold, 12);
  cylinder(grp, 0.011 * scale, 0.013 * scale, 0.175 * scale, [x, topY + 0.105 * scale, z], vm.antiqueGold, 8);
  cylinder(grp, 0.062 * scale, 0.088 * scale, 0.085 * scale, [x, topY + 0.215 * scale, z], vm.amberSconce, 12);
  cylinder(grp, 0.058 * scale, 0.064 * scale, 0.016 * scale, [x, topY + 0.262 * scale, z], vm.antiqueGold, 12);
}

/**
 * Commercial 2-group chrome & brass barista espresso machine for Mövenpick Café & Bistro-C.
 */
function addEspressoMachine(grp, x, topY, z, rotY, A, vm) {
  const g = new THREE.Group();
  g.position.set(x, topY, z);
  g.rotation.y = rotY;
  box(g, [0.74, 0.44, 0.46], [0, 0.22, 0], A.chrome);
  box(g, [0.78, 0.04, 0.50], [0, 0.02, 0.02], vm.darkBronzeFrame);
  box(g, [0.74, 0.035, 0.46], [0, 0.455, 0], vm.antiqueGold);
  // Drip tray & twin brew heads + portafilter handles
  box(g, [0.68, 0.05, 0.18], [0, 0.06, 0.24], A.chrome);
  for (const gx of [-0.19, 0.19]) {
    cylinder(g, 0.055, 0.055, 0.08, [gx, 0.27, 0.25], A.chrome, 10);
    rodBetween(g, [gx, 0.23, 0.27], [gx, 0.20, 0.41], 0.014, vm.darkBronzeFrame, 6);
    cylinder(g, 0.028, 0.024, 0.055, [gx, 0.115, 0.25], A.porcelain, 8);
  }
  // Stacked porcelain demitasse cups on top cup-warmer rail
  for (const cx of [-0.24, -0.10, 0.04, 0.18]) {
    cylinder(g, 0.032, 0.026, 0.055, [cx, 0.495, -0.05], A.porcelain, 8);
    cylinder(g, 0.030, 0.024, 0.050, [cx, 0.545, -0.05], A.porcelain, 8);
  }
  // Warm pressure-gauge glow dots
  box(g, [0.10, 0.045, 0.015], [0, 0.36, 0.235], vm.amberSconce, { castShadow: false });
  grp.add(g);
}

/**
 * Draped catenary 2200K Edison festoon string light between two 3D points.
 */
function addEdisonFestoonString(grp, p0, p1, sag, bulbCount, vm, bulbRadius = 0.056) {
  const segs = bulbCount + 1;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = p0[0] + (p1[0] - p0[0]) * t;
    const z = p0[2] + (p1[2] - p0[2]) * t;
    const y = p0[1] + (p1[1] - p0[1]) * t - 4 * sag * t * (1 - t);
    pts.push([x, y, z]);
  }
  const bulbGeo = new THREE.SphereGeometry(bulbRadius, 8, 6);
  for (let i = 0; i < segs; i++) {
    rodBetween(grp, pts[i], pts[i + 1], 0.011, vm.darkBronzeFrame, 4);
    if (i > 0) {
      const [bx, by, bz] = pts[i];
      cylinder(grp, 0.016, 0.018, 0.045, [bx, by - 0.026, bz], vm.darkBronzeFrame, 6);
      const b = new THREE.Mesh(bulbGeo, vm.amberSconce);
      b.position.set(bx, by - 0.082, bz);
      grp.add(b);
    }
  }
}

/**
 * Realistic sculpted luxury syrup/mocktail bottle w/ tapered shoulder, slender neck, cream label & gold foil cap!
 */
function addLuxuryBottle(grp, x, baseY, z, bodyH, bodyMat, vm) {
  const bH = bodyH * 0.62;
  const shH = bodyH * 0.16;
  const nkH = bodyH * 0.22;
  cylinder(grp, 0.036, 0.038, bH, [x, baseY + bH * 0.5, z], bodyMat, 10);
  cylinder(grp, 0.037, 0.037, bH * 0.42, [x, baseY + bH * 0.48, z], vm.creamMarbleTread, 10);
  cylinder(grp, 0.014, 0.036, shH, [x, baseY + bH + shH * 0.5, z], bodyMat, 10);
  cylinder(grp, 0.013, 0.014, nkH, [x, baseY + bH + shH + nkH * 0.5, z], bodyMat, 8);
  cylinder(grp, 0.015, 0.015, 0.024, [x, baseY + bodyH + 0.008, z], vm.antiqueGold, 8);
}

/**
 * Warm architectural dark-bronze & gold rooftop lantern bollard (0.78m height).
 */
function addRooftopLanternBollard(grp, x, y, z, vm) {
  box(grp, [0.22, 0.04, 0.22], [x, y + 0.02, z], vm.darkBronzeFrame);
  box(grp, [0.16, 0.44, 0.16], [x, y + 0.26, z], vm.darkBronzeFrame);
  box(grp, [0.18, 0.025, 0.18], [x, y + 0.49, z], vm.antiqueGold);
  box(grp, [0.125, 0.21, 0.125], [x, y + 0.605, z], vm.amberSconce, { castShadow: false });
  for (const [cx, cz] of [[-0.072, -0.072], [0.072, -0.072], [-0.072, 0.072], [0.072, 0.072]]) {
    cylinder(grp, 0.008, 0.008, 0.22, [x + cx, y + 0.605, z + cz], vm.antiqueGold, 5);
  }
  box(grp, [0.21, 0.045, 0.21], [x, y + 0.735, z], vm.darkBronzeFrame);
}

/**
 * Subtle gold-framed marble & ceramic luxury coffee table styling (stacked books, gold tray, cups, candle).
 */
function addCoffeeTableDecor(grp, x, topY, z, A, vm) {
  const { navyVelvet } = getExtraLuxuryMats();
  // Two stacked hardcover coffee-table art books
  box(grp, [0.30, 0.032, 0.22], [x - 0.30, topY + 0.016, z + 0.06], navyVelvet);
  box(grp, [0.25, 0.026, 0.18], [x - 0.29, topY + 0.045, z + 0.05], A.ivoryLeather);
  box(grp, [0.26, 0.006, 0.02], [x - 0.29, topY + 0.059, z + 0.05], vm.antiqueGold);
  // Brushed antique-gold round hospitality tray w/ porcelain espresso cups
  cylinder(grp, 0.18, 0.17, 0.016, [x + 0.24, topY + 0.008, z - 0.04], vm.antiqueGold, 16);
  for (const [dx, dz] of [[-0.06, -0.04], [0.06, 0.04]]) {
    cylinder(grp, 0.042, 0.036, 0.008, [x + 0.24 + dx, topY + 0.020, z - 0.04 + dz], A.porcelain, 10);
    cylinder(grp, 0.026, 0.020, 0.045, [x + 0.24 + dx, topY + 0.046, z - 0.04 + dz], A.porcelain, 10);
  }
  // Low warm glowing brass candle lantern centered
  cylinder(grp, 0.046, 0.052, 0.020, [x - 0.01, topY + 0.010, z - 0.12], vm.antiqueGold, 12);
  cylinder(grp, 0.036, 0.036, 0.095, [x - 0.01, topY + 0.066, z - 0.12], vm.amberSconce, 12);
  cylinder(grp, 0.042, 0.042, 0.012, [x - 0.01, topY + 0.118, z - 0.12], vm.antiqueGold, 12);
}

/**
 * Framed backlit signage panel mounted facing local +Z (rotate via rotY).
 */
function addBacklitGoldBanner(grp, w, h, x, y, z, rotY, title, subtitle, vm, opts = {}) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const f = 0.042;
  box(g, [w + f * 2, h + f * 2, 0.045], [0, 0, -0.010], vm.darkBronzeFrame, { castShadow: false });
  box(g, [w + f * 2, f, 0.028], [0, (h + f) * 0.5, 0.018], vm.antiqueGold, { castShadow: false });
  box(g, [w + f * 2, f, 0.028], [0, -(h + f) * 0.5, 0.018], vm.antiqueGold, { castShadow: false });
  box(g, [f, h, 0.028], [-(w + f) * 0.5, 0, 0.018], vm.antiqueGold, { castShadow: false });
  box(g, [f, h, 0.028], [(w + f) * 0.5, 0, 0.018], vm.antiqueGold, { castShadow: false });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), getSharedBannerMat(title, subtitle, opts));
  face.position.set(0, 0, 0.020);
  g.add(face);
  grp.add(g);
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
  doorLabel = null,
  doorStyle = null,
  doorSwing = 1,
  doorRfid = false,
  doorGlass = false,
  doorDouble = null,
  doorStartOpen = false,
  noDoor = false,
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
    if (_castleDoorSystem && !noDoor) {
      const dx = axis === 'x' ? doorCenter : pos;
      const dz = axis === 'x' ? pos : doorCenter;
      const styleResolved = doorStyle || (doorWidth <= 1.20 ? 'oak' : 'walnut');
      _castleDoorSystem.addHingedDoor({
        parent: grp,
        x: dx,
        y: y0,
        z: dz,
        width: doorWidth - 0.02,
        height: doorHeight - 0.02,
        axis,
        swingDir: doorSwing,
        label: doorLabel || 'Castle Salam Room',
        style: styleResolved,
        isDouble: doorDouble !== null ? doorDouble : (doorWidth >= 1.62),
        hasGlassWindow: doorGlass,
        hasRfid: doorRfid,
        startOpen: doorStartOpen,
      });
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
  const vm = getCastleVerticalMats();
  const { bottles } = getExtraLuxuryMats();

  // Glossy Italian Emperador Diamond Marble Floor (everywhere except the Left Drive-In Valet Garage lx ∈ [-12.8, -7.8], lz ∈ [-10.4, +7.6]!)
  // Rear full-width slab (lz ∈ [-22.2, -10.4])
  box(g, [W - 0.8, 0.10, 11.9], [0, Y - 0.05, -16.35], A.lobbyDiamondMarble, { castShadow: false });
  // Mid/Front Grand Lobby slab (lx ∈ [-7.75, +12.85], lz ∈ [-10.4, +4.55])
  box(g, [20.6, 0.10, 15.0], [2.55, Y - 0.05, -2.92], A.lobbyDiamondMarble, { castShadow: false });
  // Front-Right Wing behind monument & blue curtain glass (lx ∈ [-2.05, +12.85], lz ∈ [+4.45, +7.25])
  box(g, [14.9, 0.10, 2.9], [5.40, Y - 0.05, 5.85], A.lobbyDiamondMarble, { castShadow: false });

  // Ceiling slab with exact Elevator + Stairwell cutouts!
  addSlabWithCutouts(g, CEIL - 0.08, 0.16, A.ceilingWhite, -W * 0.5 + 0.38, W * 0.5 - 0.38, Z_BACK + 0.38, Z_FRONT - 0.38);
  // Closed 4-Sided Stepped White Cove Ceiling Trays w/ Antique-Gold Trim & 4-Sided Warm 2700K LED Strips!
  for (const [cx, cz, cw, cd] of [
    [-4.7, 2.2, 4.4, 4.4],
    [0.2, 0.8, 5.4, 7.6],
    [7.8, 0.8, 8.8, 10.6],
    [-5.0, -6.5, 4.6, 5.0],
    [-2.5, -15.5, 16.0, 9.0],
  ]) {
    addClosedCeilingCoffer(g, cx, cz, cw, cd, CEIL - 0.16, A, vm, { drop: 0.16, rim: 0.22, goldTrim: true, cove: true });
  }
  // 4 Two-Tier Wrought-Bronze & Antique-Gold Ring Chandeliers
  for (const [cx, cz] of [[-4.7, 1.8], [0.0, -1.8], [6.5, 2.1], [-2.2, -14.8]]) {
    const ch = createEdisonRingChandelier(A, 0.90, 0.62);
    ch.position.set(cx, CEIL - 0.14, cz);
    g.add(ch);
  }

  // Classical Molded Cream Wainscoted Perimeter Walls + Dark Emperador Baseboard & Gold Chair-Rail
  box(g, [W - 0.8, H, 0.10], [0, Y + H * 0.5, Z_BACK + 0.42], A.wainscotWall, { castShadow: false });
  box(g, [0.10, H, 12.0], [-W * 0.5 + 0.42, Y + H * 0.5, -16.4], A.wainscotWall, { castShadow: false });
  box(g, [0.10, H, 29.2], [W * 0.5 - 0.42, Y + H * 0.5, -7.4], A.wainscotWall, { castShadow: false });
  box(g, [14.9, H, 0.12], [5.40, Y + H * 0.5, 7.22], A.wainscotWall, { castShadow: false });
  // Emperador dado skirting & brushed-gold molding along lobby right & front-right perimeter
  box(g, [0.04, 0.16, 16.8], [W * 0.5 - 0.48, Y + 0.08, -1.2], vm.emperadorMarble, { castShadow: false, uvScale: 1.0 });
  box(g, [0.03, 0.035, 16.8], [W * 0.5 - 0.48, Y + 1.02, -1.2], vm.antiqueGold, { castShadow: false });
  box(g, [14.7, 0.16, 0.04], [5.40, Y + 0.08, 7.15], vm.emperadorMarble, { castShadow: false, uvScale: 1.0 });
  box(g, [14.7, 0.035, 0.03], [5.40, Y + 1.02, 7.15], vm.antiqueGold, { castShadow: false });
  pushCol(cols, -2.05, 13.0, 7.12, 7.65);

  // Garage-to-Lobby Dividing Wall (lx = -7.65, lz ∈ [-10.4, +4.55]) WITH Interactive Valet Glass Door at lz = -4.2!
  addPartitionWall(g, cols, {
    axis: 'z', pos: -7.65, start: -10.4, end: 4.55, y0: Y, height: H,
    mat: A.wainscotWall, doorCenter: -4.2, doorWidth: 1.65, frameMat: A.brassGold,
    doorLabel: 'Valet Garage Entrance', doorStyle: 'glass', doorSwing: 1, doorStartOpen: false,
  });
  // Rear Garage Dividing Wall (lz = -10.4, lx ∈ [-12.8, -7.65])
  addPartitionWall(g, cols, {
    axis: 'x', pos: -10.4, start: -12.85, end: -7.65, y0: Y, height: H, mat: A.wainscotWall,
  });

  // Sculpted Art-Deco Alabaster Wall Torches, Classical Boiserie & Curated Non-Repeating Museum Paintings!
  for (const wz of [-14.0, -8.4, -3.5, 1.0, 4.8]) {
    addArtDecoWallTorch(g, W * 0.5 - 0.50, Y + 2.12, wz, vm, -Math.PI * 0.5, 1.05);
  }
  for (const [az, artVar] of [[-6.0, 'botanical'], [2.9, 'abstractGold']]) {
    addBoiserieFrame(g, 1.85, 1.95, W * 0.5 - 0.48, Y + 2.08, az, -Math.PI * 0.5, vm);
    addFramedHeritageArt(g, 1.08, 1.32, W * 0.5 - 0.49, Y + 2.08, az, -Math.PI * 0.5, vm, artVar);
  }
  // Bespoke Architectural Wainscot & Dark Emperador Gallery Pier sealing adjacent building concrete bleed beside Mövenpick!
  box(g, [0.46, H, 5.45], [12.51, Y + H * 0.5, -2.25], A.wainscotWall, { castShadow: false });
  box(g, [0.04, 1.04, 5.46], [12.26, Y + 0.52, -2.25], vm.emperadorMarble, { castShadow: false, uvScale: 1.5 });
  box(g, [0.05, 0.045, 5.48], [12.25, Y + 1.05, -2.25], vm.antiqueGold, { castShadow: false });
  for (const pz of [-4.96, 0.46]) {
    box(g, [0.48, H, 0.06], [12.50, Y + H * 0.5, pz], vm.antiqueGold, { castShadow: false });
  }
  addBoiserieFrame(g, 2.2, 1.85, 12.26, Y + 2.12, -2.25, -Math.PI * 0.5, vm);
  addFramedHeritageArt(g, 1.32, 1.18, 12.25, Y + 2.12, -2.25, -Math.PI * 0.5, vm, 'sundarbans');
  addArtDecoWallTorch(g, 12.24, Y + 2.12, -3.72, vm, -Math.PI * 0.5, 0.95);
  addArtDecoWallTorch(g, 12.24, Y + 2.12, -0.78, vm, -Math.PI * 0.5, 0.95);

  addBoiserieFrame(g, 1.82, 1.92, -7.56, Y + 2.02, 1.4, Math.PI * 0.5, vm);
  addFramedHeritageArt(g, 1.05, 1.34, -7.57, Y + 2.02, 1.4, Math.PI * 0.5, vm, 'shatGombuj');
  addArtDecoWallTorch(g, -7.54, Y + 2.06, 0.15, vm, Math.PI * 0.5, 0.95);
  addArtDecoWallTorch(g, -7.54, Y + 2.06, 2.65, vm, Math.PI * 0.5, 0.95);
  // Storytelling 5-Star Brass Birdcage Bellman Luggage Trolley parked neatly beside valet lobby wall!
  addBellmanLuggageCart(g, cols, -6.92, Y, -1.65, Math.PI * 0.5, A, vm);
  // Subtle indoor Areca palm beside Mövenpick café lounge entrance
  const cafePalm = createLushArecaPalm(A, { potHeight: 0.50, scale: 0.92 });
  cafePalm.position.set(11.82, Y, -0.05);
  g.add(cafePalm);
  // Subtle accent pedestal lanterns along front-right marble gallery wall (100% clear of walking paths)
  addSculptedAlabasterPedestalUrn(g, 2.1, Y, 6.62, vm);
  addSculptedAlabasterPedestalUrn(g, 8.4, Y, 6.62, vm);

  // Exact Slider 0 Tall Sculpted Metallic-Gold Amphora Floor Vases w/ Feathery Pampas Plumes flanking Entrance Doors!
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

  // GRAND RECEPTION & CONCIERGE FRONT DESK — Dark Emperador Marble, Fluted Gold Slats & Backlit Logo Wall!
  const recX = -4.95;
  const recZ = -6.85;
  addContactShadow(g, 5.9, 1.65, recX, Y, recZ, A);
  solidBox(g, cols, [5.1, 1.08, 0.96], [recX, Y + 0.54, recZ], vm.emperadorMarble, { uvScale: 1.0 });
  // Fluted vertical antique-gold architectural slats across reception fascia
  for (let i = -6; i <= 6; i++) {
    box(g, [0.038, 0.78, 0.028], [recX + i * 0.37, Y + 0.54, recZ + 0.49], vm.antiqueGold, { castShadow: false });
  }
  box(g, [5.14, 0.032, 0.04], [recX, Y + 0.14, recZ + 0.49], vm.antiqueGold, { castShadow: false });
  box(g, [4.94, 0.055, 0.04], [recX, Y + 0.045, recZ + 0.49], A.warmCove, { castShadow: false });
  box(g, [5.28, 0.08, 1.10], [recX, Y + 1.12, recZ], vm.creamMarbleTread, { uvScale: 1.0 });
  box(g, [5.32, 0.024, 1.12], [recX, Y + 1.075, recZ], vm.antiqueGold, { castShadow: false });
  box(g, [4.96, 0.05, 0.045], [recX, Y + 0.98, recZ + 0.49], A.warmCove, { castShadow: false });
  // Raised marble transaction ledge, concierge desk lamps, monitors, brass bell & floral orchid accent
  box(g, [2.15, 0.11, 0.34], [recX, Y + 1.21, recZ + 0.32], vm.emperadorMarble, { uvScale: 1.0 });
  box(g, [2.20, 0.03, 0.38], [recX, Y + 1.275, recZ + 0.32], vm.creamMarbleTread);
  for (const mx of [-1.25, 1.25]) {
    box(g, [0.46, 0.30, 0.04], [recX + mx, Y + 1.35, recZ - 0.12], A.blackMetal);
    box(g, [0.44, 0.012, 0.28], [recX + mx, Y + 1.168, recZ + 0.18], A.espressoLeather);
  }
  addBrassTableLamp(g, recX - 2.18, Y + 1.16, recZ + 0.10, vm, 1.35);
  addBrassTableLamp(g, recX + 2.18, Y + 1.16, recZ + 0.10, vm, 1.35);
  // Tiny brass concierge service bell & orchid ceramic bowl
  cylinder(g, 0.045, 0.062, 0.042, [recX + 0.62, Y + 1.31, recZ + 0.32], vm.antiqueGold, 12);
  cylinder(g, 0.095, 0.068, 0.14, [recX - 0.56, Y + 1.36, recZ + 0.32], A.porcelain, 12);
  for (const [fx, fy, fz] of [[-0.04, 0.14, 0.0], [0.04, 0.18, 0.02], [0.0, 0.22, -0.02]]) {
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), A.ivoryLeather);
    fl.position.set(recX - 0.56 + fx, Y + 1.36 + fy, recZ + 0.32 + fz);
    g.add(fl);
  }
  // 3 suspended warm brass globe pendants directly above the reception desk
  for (const dx of [-1.65, 0.0, 1.65]) {
    addHangingBrassPendant(g, recX + dx, CEIL - 0.16, recZ + 0.12, 0.86, vm, 0.105);
  }
  // Reception Back Feature Wall behind desk (at lz = -9.60, leaving clean passage lx ∈ [-2.4, -1.26] to Rear Wing!)
  addPartitionWall(g, cols, { axis: 'x', pos: -9.60, start: -7.65, end: -2.40, y0: Y, height: H, mat: vm.emperadorMarble });
  const logoWall = new THREE.Mesh(new THREE.PlaneGeometry(4.65, 2.05), A.receptionLogoMat);
  logoWall.position.set(-5.02, Y + 2.08, -9.48);
  g.add(logoWall);
  // Stepped antique-gold bezel, crown/base halo LED bars & twin Art-Deco wall torches flanking Logo Wall
  box(g, [4.79, 0.055, 0.036], [-5.02, Y + 3.13, -9.48], vm.antiqueGold, { castShadow: false });
  box(g, [4.79, 0.055, 0.036], [-5.02, Y + 1.03, -9.48], vm.antiqueGold, { castShadow: false });
  box(g, [0.055, 2.05, 0.036], [-7.38, Y + 2.08, -9.48], vm.antiqueGold, { castShadow: false });
  box(g, [0.055, 2.05, 0.036], [-2.66, Y + 2.08, -9.48], vm.antiqueGold, { castShadow: false });
  box(g, [4.72, 0.04, 0.03], [-5.02, Y + 3.20, -9.49], A.warmCove, { castShadow: false });
  box(g, [4.72, 0.04, 0.03], [-5.02, Y + 0.96, -9.49], A.warmCove, { castShadow: false });
  addArtDecoWallTorch(g, -7.49, Y + 2.12, -9.46, vm, 0, 0.85);
  addArtDecoWallTorch(g, -2.54, Y + 2.12, -9.46, vm, 0, 0.85);
  // 5-Star Reception World-Clock Trio (KHULNA · DUBAI · LONDON) centered above Logo Wall!
  const wcPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 0.52), getWorldClockTrioMat());
  wcPanel.position.set(-5.02, Y + 3.48, -9.46);
  g.add(wcPanel);

  // MAIN CHESTERFIELD LOUNGE CLUSTER — PLUSH NAVY-GOLD AREA RUG + REAL TRIPO 3D LEATHER SOFA & ARMCHAIRS!
  addNavyGoldAreaRug(g, 5.4, 4.1, 5.4, Y, 2.05, vm);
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

  // Double-Tier Crema-Marfil & Dark Emperador Marble Coffee Table on Fluted Antique-Gold Legs + Hospitality Styling!
  addContactShadow(g, 1.72, 1.18, 5.4, Y + 0.017, 2.25, A);
  const lct = createBeveledSlab(1.46, 0.06, 0.88, 0.05, 0.014, vm.creamMarbleTread);
  lct.position.set(5.4, Y + 0.44, 2.25);
  g.add(lct);
  box(g, [1.50, 0.022, 0.92], [5.4, Y + 0.405, 2.25], vm.antiqueGold);
  box(g, [1.22, 0.04, 0.68], [5.4, Y + 0.16, 2.25], vm.emperadorMarble, { uvScale: 1.0 });
  for (const [lx, lz] of [[-0.60, -0.34], [0.60, -0.34], [-0.60, 0.34], [0.60, 0.34]]) {
    cylinder(g, 0.024, 0.018, 0.40, [5.4 + lx, Y + 0.20, 2.25 + lz], vm.antiqueGold, 10);
    cylinder(g, 0.026, 0.026, 0.04, [5.4 + lx, Y + 0.02, 2.25 + lz], vm.darkBronzeFrame, 10);
  }
  pushCol(cols, 4.66, 6.14, 1.80, 2.70);
  addCoffeeTableDecor(g, 5.4, Y + 0.47, 2.25, A, vm);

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
  // Sculpted Round Crema-Marfil & Gold Pedestal Side Table w/ Warm Cordless Brass Lamp
  addContactShadow(g, 0.96, 0.96, 10.55, Y, 2.4, A);
  cylinder(g, 0.42, 0.42, 0.048, [10.55, Y + 0.50, 2.4], vm.creamMarbleTread, 24);
  cylinder(g, 0.435, 0.435, 0.022, [10.55, Y + 0.47, 2.4], vm.antiqueGold, 24);
  cylinder(g, 0.14, 0.20, 0.44, [10.55, Y + 0.23, 2.4], vm.emperadorMarble, 18);
  cylinder(g, 0.24, 0.25, 0.032, [10.55, Y + 0.016, 2.4], vm.antiqueGold, 18);
  pushCol(cols, 10.12, 10.98, 1.97, 2.83);
  addBrassTableLamp(g, 10.55, Y + 0.525, 2.4, vm, 1.05);

  // MÖVENPICK ICE-CREAM & HIGH-TEA CAFÉ BAR + BACKLIT SHELVING + ESPRESSO BAR (East-Mid Right Wing!)
  const mpX = 9.4, mpZ = -6.2;
  addContactShadow(g, 5.2, 1.45, mpX, Y, mpZ, A);
  solidBox(g, cols, [4.6, 1.04, 0.92], [mpX, Y + 0.52, mpZ], vm.emperadorMarble, { uvScale: 1.0 });
  for (let i = -5; i <= 5; i++) {
    box(g, [0.036, 0.74, 0.028], [mpX + i * 0.39, Y + 0.52, mpZ + 0.47], vm.antiqueGold, { castShadow: false });
  }
  box(g, [4.46, 0.048, 0.04], [mpX, Y + 0.045, mpZ + 0.47], A.warmCove, { castShadow: false });
  box(g, [4.46, 0.048, 0.04], [mpX, Y + 0.95, mpZ + 0.47], A.warmCove, { castShadow: false });
  box(g, [4.76, 0.065, 1.04], [mpX, Y + 1.07, mpZ], vm.creamMarbleTread, { uvScale: 1.0 });
  box(g, [4.80, 0.022, 1.06], [mpX, Y + 1.03, mpZ], vm.antiqueGold, { castShadow: false });
  // Gold-framed illuminated gelato display showcase
  box(g, [2.15, 0.54, 0.76], [mpX - 0.85, Y + 1.36, mpZ + 0.06], A.clearGlass);
  box(g, [2.18, 0.028, 0.78], [mpX - 0.85, Y + 1.63, mpZ + 0.06], vm.antiqueGold, { castShadow: false });
  box(g, [2.04, 0.032, 0.05], [mpX - 0.85, Y + 1.60, mpZ + 0.32], A.warmCove, { castShadow: false });
  for (const sx of [-1.92, -0.85, 0.22]) {
    box(g, [0.024, 0.54, 0.024], [mpX + sx, Y + 1.36, mpZ + 0.43], vm.antiqueGold, { castShadow: false });
  }
  const scoopCols = [0xfff8dc, 0xf9a8d4, 0x86efac, 0x78350f, 0xfde047];
  for (let s = 0; s < 5; s++) {
    const sx = mpX - 1.62 + s * 0.38;
    const gelMat = new THREE.MeshStandardMaterial({ color: scoopCols[s], roughness: 0.42 });
    // Brushed stainless gelato pan + sculpted wavy artisan ice-cream mounds + tilted flavor tag!
    box(g, [0.33, 0.11, 0.45], [sx, Y + 1.155, mpZ + 0.06], A.chrome);
    for (const [dz, r] of [[-0.12, 0.105], [0.0, 0.125], [0.12, 0.105]]) {
      const mnd = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), gelMat);
      mnd.scale.set(1.15, 0.68, 0.95);
      mnd.position.set(sx, Y + 1.225, mpZ + 0.06 + dz);
      g.add(mnd);
    }
    const tag = box(g, [0.16, 0.065, 0.012], [sx, Y + 1.26, mpZ + 0.27], vm.darkBronzeFrame);
    tag.rotation.x = -0.35;
    rodBetween(g, [sx + 0.05, Y + 1.24, mpZ - 0.06], [sx + 0.11, Y + 1.34, mpZ - 0.16], 0.008, A.chrome, 5);
  }
  // 2-Group Barista Espresso Machine & Glass Pastry Dome filled w/ Golden Croissants & Macarons!
  addEspressoMachine(g, mpX + 1.48, Y + 1.10, mpZ - 0.04, 0, A, vm);
  cylinder(g, 0.21, 0.21, 0.022, [mpX + 0.68, Y + 1.11, mpZ + 0.14], vm.antiqueGold, 16);
  for (const [dx, dz, col] of [[-0.07, -0.04, A.caramelLeather], [0.06, -0.04, A.caramelLeather], [0.0, 0.06, A.warmOak]]) {
    const cr = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), col);
    cr.scale.set(1.3, 0.68, 0.85);
    cr.position.set(mpX + 0.68 + dx, Y + 1.15, mpZ + 0.14 + dz);
    g.add(cr);
  }
  const cloche = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), A.clearGlass);
  cloche.position.set(mpX + 0.68, Y + 1.12, mpZ + 0.14);
  g.add(cloche);
  cylinder(g, 0.022, 0.022, 0.028, [mpX + 0.68, Y + 1.31, mpZ + 0.14], vm.antiqueGold, 8);
  // 3 hanging warm brass globe pendants above Mövenpick bar
  for (const dx of [-1.45, 0.0, 1.45]) {
    addHangingBrassPendant(g, mpX + dx, CEIL - 0.16, mpZ + 0.08, 0.88, vm, 0.105);
  }
  // Rear Café Wall (partition door is x ∈ [5.9, 7.7], so center backlit sign & shelving cleanly at x = 10.18!)
  const mpBackX = 10.18;
  const mpSign = new THREE.Mesh(new THREE.PlaneGeometry(3.75, 0.90), movenpickMat);
  mpSign.position.set(mpBackX, Y + 2.52, -9.45);
  g.add(mpSign);
  box(g, [3.87, 0.045, 0.03], [mpBackX, Y + 2.99, -9.45], vm.antiqueGold, { castShadow: false });
  box(g, [3.87, 0.045, 0.03], [mpBackX, Y + 2.05, -9.45], vm.antiqueGold, { castShadow: false });
  box(g, [0.045, 0.90, 0.03], [mpBackX - 1.91, Y + 2.52, -9.45], vm.antiqueGold, { castShadow: false });
  box(g, [0.045, 0.90, 0.03], [mpBackX + 1.91, Y + 2.52, -9.45], vm.antiqueGold, { castShadow: false });
  addArtDecoWallTorch(g, mpBackX - 2.12, Y + 2.48, -9.44, vm, 0, 0.85);
  addArtDecoWallTorch(g, mpBackX + 2.12, Y + 2.48, -9.44, vm, 0, 0.85);
  // Backlit rear café credenza & floating syrup/tea display shelves (100% clear of door at x ∈ [5.9, 7.7]!)
  solidBox(g, cols, [4.1, 0.86, 0.50], [mpBackX, Y + 0.43, -9.26], vm.emperadorMarble, { uvScale: 1.0 });
  box(g, [4.18, 0.05, 0.56], [mpBackX, Y + 0.885, -9.26], vm.creamMarbleTread);
  for (const sy of [1.28, 1.66]) {
    box(g, [3.9, 0.04, 0.28], [mpBackX, Y + sy, -9.36], A.darkWalnut);
    box(g, [3.92, 0.016, 0.02], [mpBackX, Y + sy, -9.21], vm.antiqueGold, { castShadow: false });
    box(g, [3.78, 0.025, 0.04], [mpBackX, Y + sy - 0.03, -9.38], A.warmCove, { castShadow: false });
    for (let b = 0; b < 9; b++) {
      const bx = mpBackX - 1.6 + b * 0.40;
      const bh = 0.22 + (b % 3) * 0.045;
      addLuxuryBottle(g, bx, Y + sy + 0.02, -9.34, bh, bottles[(b + (sy > 1.4 ? 2 : 0)) % bottles.length], vm);
    }
  }
  addPartitionWall(g, cols, { axis: 'x', pos: -9.60, start: 5.5, end: 12.8, y0: Y, height: H, mat: A.wainscotWall, doorCenter: 6.8, doorWidth: 1.8, frameMat: A.darkWalnut, doorLabel: 'GF Rear Corridor', doorSwing: -1, doorStartOpen: true });
  // Plush area rug & 2 Cozy High-Tea Café Tables in front of Mövenpick
  addNavyGoldAreaRug(g, 4.9, 2.7, 9.4, Y, -3.2, vm);
  for (const [tx, tz] of [[8.0, -3.2], [10.8, -3.2]]) {
    const cs = createAvenueDiningSet(A);
    cs.position.set(tx, Y, tz);
    g.add(cs);
    pushCol(cols, tx - 0.72, tx + 0.72, tz - 0.72, tz + 0.72);
  }

  // --- REAR PUBLIC HOTEL WING (lz ∈ [-22.2, -9.6]: BUSINESS CENTER, LUGGAGE ROOM & PUBLIC RESTROOMS!) ---
  // Connecting corridor opening along lx ∈ [-1.2, +5.4] around rear of shaft/stairs -> wide corridor at lz ∈ [-12.2, -9.6]
  // 1) EXECUTIVE BUSINESS CENTER & TRAVEL DESK (lx ∈ [-12.8, -3.2], lz ∈ [-22.0, -12.4])
  addPartitionWall(g, cols, { axis: 'x', pos: -12.4, start: -12.8, end: -3.2, y0: Y, height: H, mat: A.wainscotWall, doorCenter: -6.2, doorWidth: 2.0, frameMat: A.darkWalnut, doorLabel: 'Business Center & Travel', doorGlass: true, doorSwing: -1 });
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
  addPartitionWall(g, cols, { axis: 'x', pos: -13.5, start: -3.2, end: 3.6, y0: Y, height: H, mat: A.wainscotWall, doorCenter: 0.2, doorWidth: 1.8, frameMat: A.darkWalnut, doorLabel: 'Concierge Luggage Room', doorSwing: -1 });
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
  addPartitionWall(g, cols, { axis: 'x', pos: -12.4, start: 5.6, end: 12.8, y0: Y, height: H, mat: A.wainscotWall, doorCenter: 7.4, doorWidth: 1.55, frameMat: A.darkWalnut, doorLabel: 'Lobby Guest Restrooms', doorSwing: -1 });
  addPartitionWall(g, cols, { axis: 'z', pos: 5.6, start: -22.0, end: -12.4, y0: Y, height: H, mat: A.wainscotWall });
  addPublicRestroomBlock(g, cols, A, { x0: 5.7, x1: 12.7, z0: -21.9, z1: -12.5, y0: Y, H, title: 'LOBBY RESTROOMS' });
}

/* ============================================================================
 * FLOOR 1 — 2F (4.50m): THE AVENUE MULTI-CUISINE RESTAURANT, BISTRO-C CAFÉ,
 *                       PRIVATE VIP DINING, CHEF'S OPEN KITCHEN & WASHROOMS
 * ========================================================================== */
export function build2FInterior(g, cols, A, { Y, CEIL, Z_BACK, Z_FRONT, W }) {
  const H = CEIL - Y;
  const vm = getCastleVerticalMats();
  const { bottles } = getExtraLuxuryMats();
  addSlabWithCutouts(g, Y - 0.11, 0.22, A.creamMarbleFloor, -W * 0.5 + 0.35, W * 0.5 - 0.35, Z_BACK + 0.35, Z_FRONT - 0.35);
  addSlabWithCutouts(g, CEIL + 0.09, 0.18, A.ceilingWhite, -W * 0.5 + 0.38, W * 0.5 - 0.38, Z_BACK + 0.38, Z_FRONT - 0.38);
  box(g, [W - 0.8, H, 0.10], [0, Y + H * 0.5, Z_BACK + 0.42], A.wallTaupeWarm, { castShadow: false });
  box(g, [0.10, H, 29.2], [W * 0.5 - 0.42, Y + H * 0.5, -7.4], A.wallTaupeWarm, { castShadow: false });
  // Closed 4-sided recessed architectural ceiling coffers w/ antique-gold moldings & warm 2700K LED coves
  for (const [cx, cz, cw, cd] of [
    [-6.4, 1.5, 6.2, 8.2],
    [-6.4, -7.8, 6.2, 7.6],
    [8.6, 1.4, 6.8, 8.6],
    [9.2, -16.4, 5.8, 8.2],
  ]) {
    addClosedCeilingCoffer(g, cx, cz, cw, cd, CEIL, A, vm, { drop: 0.14, rim: 0.20, goldTrim: true, cove: true });
  }
  // Helper to enrich burgundy marble columns w/ Crema-Marfil stepped plinths, antique-gold capitals & corner fillets
  const addLuxuryBurgundyColumn = (cx, cz, sz = 0.58) => {
    solidBox(g, cols, [sz, H, sz], [cx, Y + H * 0.5, cz], A.burgundyMarble);
    box(g, [sz + 0.14, 0.14, sz + 0.14], [cx, Y + 0.07, cz], vm.creamMarbleTread);
    box(g, [sz + 0.08, 0.05, sz + 0.08], [cx, Y + 0.165, cz], vm.antiqueGold, { castShadow: false });
    box(g, [sz + 0.10, 0.055, sz + 0.10], [cx, CEIL - 0.14, cz], vm.antiqueGold, { castShadow: false });
    box(g, [sz + 0.16, 0.11, sz + 0.16], [cx, CEIL - 0.055, cz], vm.creamMarbleTread, { castShadow: false });
    const off = sz * 0.5 + 0.005;
    for (const [dx, dz] of [[-off, -off], [off, -off], [-off, off], [off, off]]) {
      box(g, [0.026, H - 0.34, 0.026], [cx + dx, Y + H * 0.5, cz + dz], vm.antiqueGold, { castShadow: false });
    }
  };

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

  // "The Avenue" Entrance Screen & Gold-Trimmed Burgundy Marble Columns (Avenue 1!)
  const px = -2.2;
  addLuxuryBurgundyColumn(px, 4.6, 0.58);
  addLuxuryBurgundyColumn(px, 0.6, 0.58);
  addLuxuryBurgundyColumn(px, -3.6, 0.58);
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
    box(g, [0.97, 0.018, 1.77], [-11.15, Y + 0.722, tz], vm.antiqueGold, { castShadow: false });
    cylinder(g, 0.06, 0.09, 0.72, [-11.15, Y + 0.36, tz], A.blackMetal, 10);
    cylinder(g, 0.22, 0.24, 0.024, [-11.15, Y + 0.012, tz], vm.antiqueGold, 12);
    addBrassTableLamp(g, -11.15, Y + 0.775, tz, vm, 0.92);
    pushCol(cols, -11.65, -10.65, tz - 0.88, tz + 0.88);
    for (const dz of [-0.45, 0.45]) {
      const ch = createAvenueDiningChair(A);
      ch.position.set(-10.35, Y, tz + dz); ch.rotation.y = -Math.PI * 0.5; g.add(ch);
      for (const pxOff of [-0.24, 0.24]) {
        cylinder(g, 0.135, 0.135, 0.008, [-11.15 + pxOff, Y + 0.780, tz + dz], vm.antiqueGold, 14);
        cylinder(g, 0.105, 0.100, 0.012, [-11.15 + pxOff, Y + 0.788, tz + dz], A.porcelain, 14);
      }
      const nap = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.13, 4), A.tealNapkin);
      nap.position.set(-11.39, Y + 0.855, tz + dz); g.add(nap);
    }
  }

  // Architectural Oak Slat Screen framed inside Dark Emperador Marble Planter Trough + Lush Greenery & Top Track!
  const { hedgeLush } = getExtraLuxuryMats();
  box(g, [0.42, 0.54, 3.02], [-7.4, Y + 0.27, -0.24], vm.emperadorMarble, { uvScale: 1.2 });
  box(g, [0.46, 0.036, 3.06], [-7.4, Y + 0.55, -0.24], vm.antiqueGold, { castShadow: false });
  box(g, [0.28, 0.22, 2.84], [-7.4, Y + 0.66, -0.24], hedgeLush, { castShadow: false });
  box(g, [0.16, 0.08, 3.02], [-7.4, CEIL - 0.05, -0.24], vm.darkBronzeFrame, { castShadow: false });
  box(g, [0.18, 0.024, 3.04], [-7.4, CEIL - 0.10, -0.24], vm.antiqueGold, { castShadow: false });
  for (let i = 0; i < 10; i++) box(g, [0.06, H - 0.64, 0.12], [-7.4, Y + 0.55 + (H - 0.64) * 0.5, -1.5 + i * 0.28], A.warmOak);
  pushCol(cols, -7.62, -7.18, -1.75, 1.27);
  addLuxuryBurgundyColumn(-6.2, 4.4, 0.55);

  // Plush Bordered Royal-Navy & Gold Area Rugs warming up The Avenue marble dining clusters!
  addNavyGoldAreaRug(g, 5.4, 2.8, -6.25, Y, 4.4, vm);
  addNavyGoldAreaRug(g, 5.4, 6.8, -6.30, Y, -5.5, vm);

  // Main Floor Dining Sets across The Avenue
  for (const [tx, tz] of [[-8.0, 4.4], [-4.5, 4.4], [-4.8, 0.8], [-8.0, -3.2], [-4.6, -3.2], [-8.0, -7.8], [-4.6, -7.8]]) {
    const set = createAvenueDiningSet(A); set.position.set(tx, Y, tz); g.add(set);
    pushCol(cols, tx - 0.72, tx + 0.72, tz - 0.72, tz + 0.72);
  }

  // Long Live Hot-Buffet & Salad Counter + Dramatic Backlit Dark Emperador Culinary Feature Wall (z = -14.70)!
  const buffet = createBuffetStation(A, 7.6);
  buffet.position.set(-7.6, Y, -12.6);
  g.add(buffet);
  pushCol(cols, -11.5, -3.7, -13.15, -12.05);
  box(g, [7.4, 0.04, 0.04], [-7.6, Y + 0.92, -12.06], A.warmCove, { castShadow: false });
  for (let p = 0; p < 5; p++) {
    addHangingBrassPendant(g, -10.6 + p * 1.5, CEIL, -12.6, 0.94, vm, 0.115);
  }
  // Stacked porcelain dinner plates at both ends of hot buffet
  for (const sx of [-11.05, -4.15]) {
    cylinder(g, 0.14, 0.14, 0.16, [sx, Y + 0.98, -12.55], A.porcelain, 14);
  }
  // Backlit Dark Emperador & Fluted Gold Culinary Backdrop behind buffet (x ∈ [-12.6, -5.2], clear of kitchen door [-5.1, -3.3]!)
  box(g, [7.3, H, 0.06], [-8.95, Y + H * 0.5, -14.68], vm.emperadorMarble, { castShadow: false, uvScale: 1.8 });
  for (let s = 0; s < 14; s++) {
    box(g, [0.032, H - 0.45, 0.025], [-12.2 + s * 0.50, Y + H * 0.5, -14.64], vm.antiqueGold, { castShadow: false });
  }
  box(g, [7.3, 0.055, 0.04], [-8.95, CEIL - 0.18, -14.63], A.warmCove, { castShadow: false });
  addBacklitGoldBanner(g, 4.1, 0.72, -8.95, Y + 2.75, -14.61, 0, 'THE AVENUE', 'LIVE BUFFET & MULTI-CUISINE GRILL', vm, { emissiveIntensity: 0.90 });
  addFramedHeritageArt(g, 0.96, 1.24, -11.75, Y + 2.15, -14.62, 0, vm, 'botanical');
  addFramedHeritageArt(g, 0.96, 1.24, -6.15, Y + 2.15, -14.62, 0, vm, 'sundarbans');
  for (const tx of [-12.45, -11.0, -6.9, -5.45]) {
    addArtDecoWallTorch(g, tx, Y + 2.18, -14.61, vm, 0, 0.90);
  }

  // BISTRO-C SPECIALTY CAFÉ & PATISSERIE (Front-Right Wing, lx ∈ [+4.2, +12.8], lz ∈ [-4.2, +7.2])
  for (let i = 0; i < 12; i++) box(g, [0.08, H - 0.1, 0.14], [4.3, Y + H * 0.5, 1.0 + i * 0.45], A.warmOak);
  pushCol(cols, 4.15, 4.45, 0.85, 6.2);
  solidBox(g, cols, [4.6, 1.04, 0.90], [9.4, Y + 0.52, -4.4], A.burgundyMarble);
  for (let i = -5; i <= 5; i++) {
    box(g, [0.032, 0.74, 0.025], [9.4 + i * 0.39, Y + 0.52, -3.94], vm.antiqueGold, { castShadow: false });
  }
  box(g, [4.46, 0.045, 0.035], [9.4, Y + 0.045, -3.94], A.warmCove, { castShadow: false });
  box(g, [4.46, 0.045, 0.035], [9.4, Y + 0.96, -3.94], A.warmCove, { castShadow: false });
  box(g, [4.74, 0.065, 1.02], [9.4, Y + 1.07, -4.4], vm.creamMarbleTread, { uvScale: 1.0 });
  box(g, [4.78, 0.022, 1.04], [9.4, Y + 1.03, -4.4], vm.antiqueGold, { castShadow: false });
  box(g, [1.8, 0.50, 0.65], [8.2, Y + 1.33, -4.4], A.clearGlass);
  box(g, [1.84, 0.025, 0.68], [8.2, Y + 1.59, -4.4], vm.antiqueGold, { castShadow: false });
  box(g, [1.68, 0.028, 0.04], [8.2, Y + 1.56, -4.18], A.warmCove, { castShadow: false });
  addEspressoMachine(g, 10.65, Y + 1.10, -4.42, 0, A, vm);
  for (const dx of [-1.4, 0.0, 1.4]) addHangingBrassPendant(g, 9.4 + dx, CEIL, -4.4, 0.90, vm, 0.11);
  // Backlit Bistro-C rear menu/bottle wall (solid VIP divider at z = -10.5!)
  addBacklitGoldBanner(g, 3.8, 0.72, 9.2, Y + 2.55, -10.38, 0, 'BISTRO-C', 'ARTISAN COFFEE & PATISSERIE', vm);
  addArtDecoWallTorch(g, 7.05, Y + 2.48, -10.36, vm, 0, 0.85);
  addArtDecoWallTorch(g, 11.35, Y + 2.48, -10.36, vm, 0, 0.85);
  for (const sy of [1.28, 1.68]) {
    box(g, [4.2, 0.04, 0.28], [9.2, Y + sy, -10.26], A.darkWalnut);
    box(g, [4.1, 0.024, 0.035], [9.2, Y + sy - 0.03, -10.30], A.warmCove, { castShadow: false });
    for (let b = 0; b < 9; b++) {
      const bh = 0.22 + (b % 3) * 0.045;
      addLuxuryBottle(g, 7.4 + b * 0.45, Y + sy + 0.02, -10.24, bh, bottles[b % bottles.length], vm);
    }
  }
  for (const wz of [-2.2, 2.0, 5.2]) addArtDecoWallTorch(g, W * 0.5 - 0.50, Y + 2.12, wz, vm, -Math.PI * 0.5, 0.95);
  addFramedHeritageArt(g, 1.15, 1.38, W * 0.5 - 0.49, Y + 2.08, 0.0, -Math.PI * 0.5, vm, 'abstractGold');
  addFramedHeritageArt(g, 1.15, 1.38, W * 0.5 - 0.49, Y + 2.08, 3.6, -Math.PI * 0.5, vm, 'botanical');
  const bcPlaque = createRoomNumberPlaque('BISTRO-C', 'SPECIALTY DINING & CAFÉ', A);
  bcPlaque.position.set(4.3, Y + 2.35, 0.55); bcPlaque.rotation.y = -Math.PI * 0.5; g.add(bcPlaque);
  for (const [tx, tz] of [[6.8, 4.0], [10.6, 4.0], [6.8, 0.2], [10.6, 0.2]]) {
    const set = createAvenueDiningSet(A); set.position.set(tx, Y, tz); g.add(set);
    pushCol(cols, tx - 0.72, tx + 0.72, tz - 0.72, tz + 0.72);
  }

  // --- REAR 2F SPACES: CHEF'S OPEN KITCHEN PASS, PRIVATE VIP FAMILY DINING & 2F WASHROOMS! ---
  // 1) Chef's Open Kitchen & Live Grill (lx ∈ [-12.8, -2.6], lz ∈ [-22.0, -14.8])
  addPartitionWall(g, cols, { axis: 'x', pos: -14.8, start: -12.8, end: -2.6, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -4.2, doorWidth: 1.8, frameMat: A.chrome, doorLabel: "Chef's Culinary Kitchen", doorGlass: true, doorSwing: -1 });
  addPartitionWall(g, cols, { axis: 'z', pos: -2.6, start: -22.0, end: -14.8, y0: Y, height: H, mat: A.wallTaupeWarm });
  solidBox(g, cols, [6.4, 0.92, 1.05], [-8.5, Y + 0.46, -18.5], A.chrome);
  box(g, [6.6, 0.55, 1.25], [-8.5, CEIL - 0.85, -18.5], A.chrome);
  solidBox(g, cols, [8.2, 0.92, 0.85], [-8.0, Y + 0.46, -21.4], A.chrome);
  const kPl = createRoomNumberPlaque('KITCHEN', 'THE AVENUE CULINARY PASS', A);
  kPl.position.set(-5.6, Y + 1.85, -14.68); g.add(kPl);

  // 2) 2F Guest Restrooms (lx ∈ [-2.6, +4.8], lz ∈ [-22.0, -14.8])
  addPartitionWall(g, cols, { axis: 'x', pos: -14.8, start: -2.6, end: 4.8, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: 1.0, doorWidth: 1.5, frameMat: A.darkWalnut, doorLabel: '2F Dining Restrooms', doorSwing: -1 });
  addPartitionWall(g, cols, { axis: 'z', pos: 4.8, start: -22.0, end: -14.8, y0: Y, height: H, mat: A.wallTaupeWarm });
  addPublicRestroomBlock(g, cols, A, { x0: -2.5, x1: 4.7, z0: -21.9, z1: -14.9, y0: Y, H, title: '2F DINING RESTROOMS' });

  // 3) Private VIP Family Dining Room (lx ∈ [+5.6, +12.8], lz ∈ [-22.0, -10.5])
  addPartitionWall(g, cols, { axis: 'z', pos: 5.6, start: -22.0, end: -10.5, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: -12.4, doorWidth: 2.0, frameMat: A.darkWalnut, doorLabel: 'Private VIP Dining Salon', doorGlass: true, doorSwing: 1 });
  addPartitionWall(g, cols, { axis: 'x', pos: -10.5, start: 5.6, end: 12.8, y0: Y, height: H, mat: A.wallCreamLight });
  const vipPl = createRoomNumberPlaque('VIP DINING', 'PRIVATE FAMILY SALON · 12 PAX', A);
  vipPl.position.set(5.48, Y + 1.85, -13.6); vipPl.rotation.y = -Math.PI * 0.5; g.add(vipPl);
  addNavyGoldAreaRug(g, 4.5, 6.8, 9.4, Y, -16.4, vm);
  const vipChand = createEdisonRingChandelier(A, 0.90, 0.56);
  vipChand.position.set(9.4, CEIL, -16.4);
  g.add(vipChand);
  solidBox(g, cols, [1.55, 0.74, 4.8], [9.4, Y + 0.37, -16.4], A.darkWalnut);
  box(g, [1.60, 0.025, 4.86], [9.4, Y + 0.745, -16.4], vm.antiqueGold, { castShadow: false });
  box(g, [0.46, 0.02, 4.1], [9.4, Y + 0.76, -16.4], vm.creamMarbleTread);
  for (const lz of [-17.5, -15.3]) addBrassTableLamp(g, 9.4, Y + 0.77, lz, vm, 1.05);
  for (let i = 0; i < 4; i++) {
    const cz = -18.2 + i * 1.20;
    const cL = createAvenueDiningChair(A, A.crimsonVelvet, A.darkWalnut); cL.position.set(8.25, Y, cz); cL.rotation.y = Math.PI * 0.5; g.add(cL);
    const cR = createAvenueDiningChair(A, A.crimsonVelvet, A.darkWalnut); cR.position.set(10.55, Y, cz); cR.rotation.y = -Math.PI * 0.5; g.add(cR);
    for (const pxOff of [-0.46, 0.46]) {
      cylinder(g, 0.14, 0.14, 0.008, [9.4 + pxOff, Y + 0.762, cz], vm.antiqueGold, 14);
      cylinder(g, 0.11, 0.10, 0.012, [9.4 + pxOff, Y + 0.770, cz], A.porcelain, 14);
    }
  }
  addFramedHeritageArt(g, 1.55, 1.25, 9.4, Y + 2.08, Z_BACK + 0.50, 0, vm);
  addArtDecoWallTorch(g, 7.9, Y + 2.08, Z_BACK + 0.52, vm, 0, 0.90);
  addArtDecoWallTorch(g, 10.9, Y + 2.08, Z_BACK + 0.52, vm, 0, 0.90);
  addFramedHeritageArt(g, 1.65, 1.25, W * 0.5 - 0.49, Y + 2.08, -16.4, -Math.PI * 0.5, vm);
}

/* ============================================================================
 * FLOOR 2 — 3F (9.20m): GRAND BALLROOM (DUAL VENUE) + 3 CORPORATE CONFERENCE HALLS
 *                       (100 PAX, 80 PAX, 30 PAX — EXACT OFFICIAL SPECS!)
 * ========================================================================== */
export function build3FInterior(g, cols, A, { Y, CEIL, Z_BACK, Z_FRONT, W, confScreenMat }) {
  const H = CEIL - Y;
  const vm = getCastleVerticalMats();
  const { navyVelvet } = getExtraLuxuryMats();
  addSlabWithCutouts(g, Y - 0.11, 0.22, A.creamMarbleFloor, -W * 0.5 + 0.35, W * 0.5 - 0.35, Z_BACK + 0.35, Z_FRONT - 0.35);
  addSlabWithCutouts(g, CEIL + 0.09, 0.18, A.ceilingWhite, -W * 0.5 + 0.38, W * 0.5 - 0.38, Z_BACK + 0.38, Z_FRONT - 0.38);
  box(g, [W - 0.8, H, 0.10], [0, Y + H * 0.5, Z_BACK + 0.42], A.wallCreamLight, { castShadow: false });
  box(g, [0.10, H, 29.2], [-W * 0.5 + 0.42, Y + H * 0.5, -7.4], A.wallCreamLight, { castShadow: false });
  box(g, [0.10, H, 29.2], [W * 0.5 - 0.42, Y + H * 0.5, -7.4], A.wallConfGrey, { castShadow: false });

  // Closed 4-Sided Coffered Ceiling Trays + 3-Tier Cascading Crystal Grand Ballroom Chandeliers!
  for (const [cx, cz] of [[-7.8, 2.2], [-3.2, 2.2], [-7.4, -5.5], [-7.4, -14.2]]) {
    addClosedCeilingCoffer(g, cx, cz, 4.1, 4.1, CEIL, A, vm, { drop: 0.14, rim: 0.20, goldTrim: true, cove: true });
    const gch = createGrandBallroomChandelier(A, 0.98, 0.54);
    gch.position.set(cx, CEIL - 0.02, cz);
    g.add(gch);
  }
  // Conference Halls A, B & Executive Boardroom C closed architectural ceiling coffers + luxury drum pendants
  for (const [cx, cz, cw, cd, r] of [[9.1, 1.5, 4.8, 7.2, 0.52], [9.2, -9.2, 4.8, 6.4, 0.48], [9.2, -18.0, 4.6, 5.2, 0.50]]) {
    addClosedCeilingCoffer(g, cx, cz, cw, cd, CEIL, A, vm, { drop: 0.12, rim: 0.18, goldTrim: true, cove: true });
    const dp = createLuxuryDrumPendant(A, r);
    dp.position.set(cx, CEIL - 0.04, cz);
    g.add(dp);
  }

  // Plush Royal Sapphire-Navy & Antique-Gold Woven Ballroom Carpet Inlays leaving gleaming marble aisles!
  addNavyGoldAreaRug(g, 9.8, 7.6, -5.2, Y, 2.4, vm);
  addNavyGoldAreaRug(g, 7.8, 5.0, -5.5, Y, -4.8, vm);
  addNavyGoldAreaRug(g, 8.8, 8.6, -7.2, Y, -15.2, vm);

  // GRAND BALLROOM & BANQUET HALL (Entire Left Wing + Rear Left, lx ∈ [-12.8, +3.6], lz ∈ [-22.0, +7.2]!)
  // Raised VIP Wedding & Seminar Stage along East Wall (lx = -11.4, lz ∈ [-3.2, +4.2])
  solidBox(g, cols, [2.45, 0.24, 7.2], [-11.35, Y + 0.12, 0.5], A.crimsonVelvet);
  // Gold stage nosing trim + warm golden stage footlight LED bar along front riser
  box(g, [0.05, 0.036, 7.24], [-10.12, Y + 0.23, 0.5], vm.antiqueGold, { castShadow: false });
  box(g, [0.035, 0.045, 7.05], [-10.11, Y + 0.12, 0.5], A.warmCove, { castShadow: false });
  for (const jz of [-2.05, 3.05]) {
    const jali = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 3.10), A.ballroomJaliMat);
    jali.rotation.y = Math.PI * 0.5;
    jali.position.set(-12.52, Y + 1.75, jz);
    g.add(jali);
    addBoiserieFrame(g, 1.62, 3.16, -12.54, Y + 1.75, jz, Math.PI * 0.5, vm);
  }
  // Regal Draped Royal-Navy Velvet, Dark Emperador & Antique-Gold Arch Stage Backdrop!
  box(g, [0.14, 3.24, 3.16], [-12.56, Y + 1.82, 0.5], vm.emperadorMarble, { uvScale: 1.0 });
  box(g, [0.08, 2.96, 2.68], [-12.48, Y + 1.76, 0.5], navyVelvet, { castShadow: false });
  // Vertical pleated antique-gold curtain drape ribs behind VIP table
  for (let i = -4; i <= 4; i++) {
    cylinder(g, 0.022, 0.022, 2.18, [-12.44, Y + 1.38, 0.5 + i * 0.28], vm.antiqueGold, 8);
  }
  // Twin fluted antique-gold classical pilasters flanking the backdrop + stepped canopy cornice
  for (const pz of [-0.94, 1.94]) {
    box(g, [0.18, 3.24, 0.22], [-12.47, Y + 1.82, pz], vm.antiqueGold, { castShadow: false });
    box(g, [0.24, 0.14, 0.30], [-12.44, Y + 3.40, pz], vm.creamMarbleTread, { castShadow: false });
  }
  box(g, [0.24, 0.14, 3.32], [-12.44, Y + 3.44, 0.5], vm.antiqueGold, { castShadow: false });
  box(g, [0.14, 0.06, 3.18], [-12.40, Y + 3.32, 0.5], A.warmCove, { castShadow: false });
  addBacklitGoldBanner(g, 2.48, 0.58, -12.41, Y + 2.84, 0.5, Math.PI * 0.5, 'GRAND BALLROOM', 'HOTEL CASTLE SALAM · KHULNA', vm, { emissiveIntensity: 0.85 });
  // Lush Gala Rose & Emerald Foliage Floral Garland draping across stage arch crown + Soft Golden Uplight Beams!
  const { hedgeLush: brHedge, stageBeam: brBeam } = getExtraLuxuryMats();
  for (let gIdx = 0; gIdx < 13; gIdx++) {
    const gz = -1.0 + gIdx * 0.25;
    const archDip = Math.cos((gIdx - 6) * 0.24) * 0.08;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.095, 7, 5), brHedge);
    leaf.position.set(-12.34, Y + 3.42 + archDip, gz);
    g.add(leaf);
    const roseMat = gIdx % 3 === 0 ? A.crimsonVelvet : (gIdx % 3 === 1 ? A.ivoryLeather : vm.antiqueGold);
    const rose = new THREE.Mesh(new THREE.SphereGeometry(0.068, 7, 5), roseMat);
    rose.position.set(-12.29, Y + 3.41 + archDip, gz + 0.04);
    g.add(rose);
  }
  for (const bz of [-2.05, -0.92, 1.92, 3.05]) {
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.85), brBeam);
    beam.rotation.y = Math.PI * 0.5;
    beam.position.set(-12.38, Y + 1.65, bz);
    beam.userData.noMerge = true;
    g.add(beam);
  }
  // Twin sculpted alabaster pedestal lantern urns flanking front corners of stage
  addSculptedAlabasterPedestalUrn(g, -10.55, Y + 0.24, -2.72, vm);
  addSculptedAlabasterPedestalUrn(g, -10.55, Y + 0.24, 3.72, vm);

  // VIP Head Table w/ Silk Centerpiece & Mini Brass Lamps
  box(g, [0.88, 0.78, 3.4], [-11.15, Y + 0.63, 0.5], A.ivoryLeather);
  box(g, [0.04, 0.55, 2.6], [-10.69, Y + 0.58, 0.5], A.plumCloth);
  box(g, [0.03, 0.03, 2.66], [-10.68, Y + 0.86, 0.5], vm.antiqueGold, { castShadow: false });
  addBrassTableLamp(g, -11.02, Y + 1.02, -0.75, vm, 0.85);
  addBrassTableLamp(g, -11.02, Y + 1.02, 1.75, vm, 0.85);
  cylinder(g, 0.14, 0.10, 0.10, [-11.02, Y + 1.07, 0.5], vm.antiqueGold, 12);
  for (const [dz, dy, col] of [[-0.08, 0.16, A.ivoryLeather], [0.08, 0.16, A.ivoryLeather], [0.0, 0.22, A.crimsonVelvet]]) {
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), col);
    fl.position.set(-11.02, Y + 1.02 + dy, 0.5 + dz);
    g.add(fl);
  }
  for (const cz of [-1.0, -0.35, 0.35, 1.0]) {
    const ch = createAvenueDiningChair(A, A.crimsonVelvet, A.brassGold);
    ch.position.set(-11.95, Y + 0.24, 0.5 + cz); ch.rotation.y = Math.PI * 0.5; g.add(ch);
  }
  // Upgraded VIP Lectern Podium w/ Antique-Gold Crest Strip & Dual Gooseneck Brass Mics
  solidBox(g, cols, [0.58, 1.15, 0.68], [-10.55, Y + 0.82, 2.85], A.darkWalnut);
  box(g, [0.03, 0.72, 0.42], [-10.25, Y + 0.86, 2.85], vm.antiqueGold, { castShadow: false });
  box(g, [0.64, 0.04, 0.74], [-10.55, Y + 1.41, 2.85], vm.antiqueGold, { castShadow: false });
  for (const mz of [2.72, 2.98]) {
    rodBetween(g, [-10.65, Y + 1.43, mz], [-10.78, Y + 1.66, mz], 0.008, vm.antiqueGold, 6);
    cylinder(g, 0.018, 0.014, 0.04, [-10.80, Y + 1.68, mz], A.blackMetal, 6);
  }

  // 22m Ballroom Perimeter Dark Emperador Dado Wainscot, Gold Chair-Rail, Wall Torches & Curated Unique Gallery Paintings!
  box(g, [0.04, 0.96, 18.6], [-W * 0.5 + 0.48, Y + 0.48, -12.5], vm.emperadorMarble, { castShadow: false, uvScale: 1.8 });
  box(g, [0.05, 0.042, 18.6], [-W * 0.5 + 0.49, Y + 0.98, -12.5], vm.antiqueGold, { castShadow: false });
  box(g, [10.6, 0.96, 0.04], [-7.4, Y + 0.48, Z_BACK + 0.49], vm.emperadorMarble, { castShadow: false, uvScale: 1.8 });
  box(g, [10.6, 0.042, 0.05], [-7.4, Y + 0.98, Z_BACK + 0.50], vm.antiqueGold, { castShadow: false });
  addBacklitGoldBanner(g, 3.85, 0.58, -7.4, Y + 2.75, Z_BACK + 0.52, 0, 'ROYAL BANQUET', 'CULINARY BUFFET PAVILION', vm, { emissiveIntensity: 0.85 });
  for (const wz of [-19.5, -16.0, -12.5, -9.0, -5.5, 5.2]) {
    addArtDecoWallTorch(g, -W * 0.5 + 0.51, Y + 2.12, wz, vm, Math.PI * 0.5, 1.05);
  }
  for (const [az, artVar] of [[-17.75, 'abstractGold'], [-10.75, 'shatGombuj'], [-7.25, 'sundarbans']]) {
    addBoiserieFrame(g, 2.1, 2.0, -W * 0.5 + 0.48, Y + 2.10, az, Math.PI * 0.5, vm);
    addFramedHeritageArt(g, 1.25, 1.42, -W * 0.5 + 0.49, Y + 2.10, az, Math.PI * 0.5, vm, artVar);
  }
  for (const wx of [-10.6, -7.4, -4.2]) {
    addArtDecoWallTorch(g, wx, Y + 2.12, Z_BACK + 0.52, vm, 0, 0.95);
    addHangingBrassPendant(g, wx, CEIL, -21.2, 0.92, vm, 0.11);
  }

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
    doorLabel: 'Conference Hall A (100 PAX)', doorGlass: true, doorSwing: 1,
  });
  addPartitionWall(g, cols, { axis: 'x', pos: -4.2, start: 5.6, end: 12.95, y0: Y, height: H, mat: A.wallConfGrey });
  const confPlaque = createRoomNumberPlaque('HALL A', 'CONFERENCE HALL · 100 PAX', A);
  confPlaque.position.set(5.48, Y + 2.35, -0.8); confPlaque.rotation.y = -Math.PI * 0.5; g.add(confPlaque);
  const confWave = createConferenceWaveArt(A, 10.6); confWave.position.set(12.56, Y + 1.85, 1.5); g.add(confWave);
  const projScr = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.35), confScreenMat);
  projScr.position.set(9.2, Y + 2.05, -4.08); g.add(projScr);
  addBoiserieFrame(g, 4.30, 2.45, 9.2, Y + 2.05, -4.10, 0, vm);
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
    doorLabel: 'Seminar Hall B (80 PAX)', doorGlass: true, doorSwing: 1,
  });
  addPartitionWall(g, cols, { axis: 'x', pos: -14.2, start: 5.6, end: 12.95, y0: Y, height: H, mat: A.wallConfGrey });
  const semPl = createRoomNumberPlaque('HALL B', 'SEMINAR HALL · 80 PAX', A);
  semPl.position.set(5.48, Y + 2.15, -13.0); semPl.rotation.y = -Math.PI * 0.5; g.add(semPl);
  const scrB = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.1), confScreenMat);
  scrB.position.set(9.2, Y + 2.05, -4.34); scrB.rotation.y = Math.PI; g.add(scrB);
  addBoiserieFrame(g, 3.90, 2.20, 9.2, Y + 2.05, -4.32, Math.PI, vm);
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
    doorLabel: 'Executive Boardroom C', doorGlass: true, doorSwing: 1,
  });
  const brPl = createRoomNumberPlaque('BOARDROOM', 'EXECUTIVE SUITE · 30 PAX', A);
  brPl.position.set(5.48, Y + 2.15, -19.0); brPl.rotation.y = -Math.PI * 0.5; g.add(brPl);
  solidBox(g, cols, [1.65, 0.75, 4.6], [9.4, Y + 0.375, -18.2], A.darkWalnut);
  box(g, [1.69, 0.024, 4.64], [9.4, Y + 0.755, -18.2], vm.antiqueGold, { castShadow: false });
  addNavyGoldAreaRug(g, 4.4, 6.2, 9.4, Y, -18.2, vm);
  addFramedHeritageArt(g, 1.50, 1.20, 9.4, Y + 2.08, Z_BACK + 0.50, 0, vm);
  addArtDecoWallTorch(g, 8.0, Y + 2.08, Z_BACK + 0.52, vm, 0, 0.85);
  addArtDecoWallTorch(g, 10.8, Y + 2.08, Z_BACK + 0.52, vm, 0, 0.85);
  addBrassTableLamp(g, 9.4, Y + 0.77, -18.2, vm, 0.95);
  for (let i = 0; i < 4; i++) {
    const cz = -19.8 + i * 1.08;
    const cL = createSwivelOfficeChair(A, A.caramelLeather); cL.position.set(8.2, Y, cz); cL.rotation.y = Math.PI * 0.5; g.add(cL);
    const cR = createSwivelOfficeChair(A, A.caramelLeather); cR.position.set(10.6, Y, cz); cR.rotation.y = -Math.PI * 0.5; g.add(cR);
  }

  // 4) 3F Event Washrooms behind Elevator/Stairwell (lx ∈ [-2.0, +4.8], lz ∈ [-22.0, -14.5])
  addPartitionWall(g, cols, { axis: 'x', pos: -14.5, start: -2.0, end: 4.8, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: 1.2, doorWidth: 1.5, frameMat: A.darkWalnut, doorLabel: '3F Event Restrooms', doorSwing: -1 });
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
  const vm = getCastleVerticalMats();
  addSlabWithCutouts(g, Y - 0.11, 0.22, A.creamMarbleFloor, -W * 0.5 + 0.35, W * 0.5 - 0.35, Z_BACK + 0.35, Z_FRONT - 0.35);
  addSlabWithCutouts(g, CEIL + 0.09, 0.18, A.ceilingWhite, -W * 0.5 + 0.38, W * 0.5 - 0.38, Z_BACK + 0.38, Z_FRONT - 0.38);
  box(g, [W - 0.8, H, 0.10], [0, Y + H * 0.5, Z_BACK + 0.42], A.wallTaupeWarm, { castShadow: false });
  box(g, [0.10, H, 29.2], [-W * 0.5 + 0.42, Y + H * 0.5, -7.4], A.wallTaupeWarm, { castShadow: false });
  box(g, [0.10, H, 29.2], [W * 0.5 - 0.42, Y + H * 0.5, -7.4], A.wallTaupeWarm, { castShadow: false });

  // Grand T-Shaped Carpeted Guestroom Corridor w/ Brass Downlight Collars & Art-Deco Wall Torches:
  box(g, [W - 1.2, 0.02, 2.3], [0, Y + 0.012, -3.2], A.corridorCarpet, { castShadow: false });
  box(g, [2.6, 0.02, 12.2], [0.0, Y + 0.012, -15.8], A.corridorCarpet, { castShadow: false });
  box(g, [10.4, 0.02, 2.2], [-4.2, Y + 0.012, -11.0], A.corridorCarpet, { castShadow: false });
  for (let cx = -11.0; cx <= 11.0; cx += 3.6) {
    cylinder(g, 0.115, 0.115, 0.014, [cx, CEIL - 0.006, -3.2], vm.antiqueGold, 12);
    cylinder(g, 0.08, 0.08, 0.02, [cx, CEIL - 0.01, -3.2], A.warmCove, 10);
  }
  for (let cz = -12.0; cz >= -21.0; cz -= 3.0) {
    cylinder(g, 0.115, 0.115, 0.014, [0.0, CEIL - 0.006, cz], vm.antiqueGold, 12);
    cylinder(g, 0.08, 0.08, 0.02, [0.0, CEIL - 0.01, cz], A.warmCove, 10);
  }
  for (const tx of [-11.5, -6.4, 0.0, 6.4, 11.5]) {
    addArtDecoWallTorch(g, tx, Y + 2.02, -2.09, vm, Math.PI, 0.85);
  }
  for (const tx of [-11.2, -5.8, 7.2, 11.4]) {
    addArtDecoWallTorch(g, tx, Y + 2.02, -4.51, vm, 0, 0.85);
  }
  addFramedHeritageArt(g, 1.15, 1.38, 0.0, Y + 2.00, Z_BACK + 0.50, 0, vm);

  // Closed 4-sided boutique ceiling coffers & alabaster drum pendants across all primary guest suites!
  for (const [cx, cz, cw, cd] of [
    [-9.6, 1.8, 4.2, 4.4],
    [-3.2, 1.9, 4.2, 4.4],
    [3.2, 2.0, 4.4, 4.6],
    [9.6, 1.8, 4.2, 4.4],
    [9.4, -8.4, 4.6, 4.6],
    [-7.6, -17.6, 4.8, 4.8],
    [7.4, -17.6, 4.8, 4.8],
  ]) {
    addClosedCeilingCoffer(g, cx, cz, cw, cd, CEIL, A, vm, { drop: 0.10, rim: 0.16, goldTrim: true, cove: true });
    const dp = createLuxuryDrumPendant(A, 0.40);
    dp.position.set(cx, CEIL - 0.03, cz);
    g.add(dp);
  }
  // Unique Curated Paintings & Hanging Warm Bedside Brass Pendant Globes above headboards across 401–408!
  for (const [wx, bz, wBed, artVar] of [
    [-12.69, 1.8, 1.55, 'botanical'],
    [-6.29, 1.9, 1.72, 'shatGombuj'],
    [0.11, 2.0, 2.15, 'sundarbans'],
    [6.51, 1.8, 1.88, 'abstractGold'],
  ]) {
    addFramedHeritageArt(g, 1.06, 0.78, wx + 0.02, Y + 2.08, bz, Math.PI * 0.5, vm, artVar);
    const nsOff = wBed * 0.5 + 0.30;
    addHangingBrassPendant(g, wx + 0.38, CEIL, bz - nsOff, H - 1.56, vm, 0.072);
    addHangingBrassPendant(g, wx + 0.38, CEIL, bz + nsOff, H - 1.56, vm, 0.072);
  }
  for (const [bx, wBed, artVar] of [[-7.6, 2.05, 'botanical'], [7.4, 2.15, 'shatGombuj']]) {
    addFramedHeritageArt(g, 1.08, 0.78, bx, Y + 2.05, -21.88, 0, vm, artVar);
    const nsOff = wBed * 0.5 + 0.32;
    addHangingBrassPendant(g, bx - nsOff, CEIL, -21.52, H - 1.56, vm, 0.072);
    addHangingBrassPendant(g, bx + nsOff, CEIL, -21.52, H - 1.56, vm, 0.072);
  }

  // --- FRONT WING: 4 SPACIOUS GUEST SUITES (401–404, lz ∈ [-2.0, +7.2], 9.2m DEEP EACH!) ---
  const frontRooms = [
    { num: '401', sub: 'STANDARD SINGLE', x0: -12.8, x1: -6.4, doorX: -9.6 },
    { num: '402', sub: 'SUPERIOR SINGLE', x0: -6.4, x1: 0.0, doorX: -3.2 },
    { num: '403', sub: 'SUPERIOR DOUBLE', x0: 0.0, x1: 6.4, doorX: 3.2 },
    { num: '404', sub: 'JUNIOR SUITE', x0: 6.4, x1: 12.8, doorX: 9.6 },
  ];
  for (const rm of frontRooms) {
    addPartitionWall(g, cols, { axis: 'x', pos: -2.0, start: rm.x0, end: rm.x1, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: rm.doorX, doorWidth: 1.48, frameMat: A.darkWalnut, doorLabel: `Suite ${rm.num} · ${rm.sub}`, doorRfid: true, doorSwing: 1 });
    const pl = createRoomNumberPlaque(rm.num, rm.sub, A); pl.position.set(rm.doorX + 1.05, Y + 1.78, -2.10); pl.rotation.y = Math.PI; g.add(pl);
  }
  for (const dx of [-6.4, 0.0, 6.4]) addPartitionWall(g, cols, { axis: 'z', pos: dx, start: -2.0, end: 7.2, y0: Y, height: H, mat: A.wallTaupeWarm });

  // 401 Standard Single (Bed FLUSH against East wall -12.70!)
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+x', wallCoord: -12.70, centerAlong: 1.8, floorY: Y, width: 1.55, length: 2.05, style: 'slat' });
  const desk401 = createCastleWorkDesk(A); desk401.position.set(-7.6, Y, 5.2); desk401.rotation.y = -Math.PI * 0.5; g.add(desk401);
  pushCol(cols, -8.1, -7.1, 4.4, 6.0);
  const tv401 = createCastleTVAndMinibar(A); tv401.position.set(-6.62, Y, 1.8); tv401.rotation.y = -Math.PI * 0.5; g.add(tv401);
  const ward401 = createWardrobe(A, false); ward401.position.set(-7.4, Y, -1.52); g.add(ward401); pushCol(cols, -8.3, -6.5, -1.9, -1.1);
  addPartitionWall(g, cols, { axis: 'x', pos: 4.5, start: -12.75, end: -10.0, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -11.3, doorWidth: 1.05, frameMat: A.warmOak, doorLabel: 'Room 401 Bathroom', doorSwing: 1 });
  addPartitionWall(g, cols, { axis: 'z', pos: -10.0, start: 4.5, end: 7.2, y0: Y, height: H, mat: A.wallTaupeWarm });
  addEnclosedBathroom(g, cols, A, { x0: -12.7, x1: -10.0, z0: 4.5, z1: 7.1, y0: Y, H, mode: 'shower' });

  // 402 Superior Single (Bed FLUSH against wall -6.32 + Glass-Walled Bathtub En-Suite!)
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+x', wallCoord: -6.30, centerAlong: 1.9, floorY: Y, width: 1.72, length: 2.08, style: 'oakChannel' });
  const desk402 = createCastleWorkDesk(A); desk402.position.set(-1.3, Y, 5.4); desk402.rotation.y = -Math.PI * 0.5; g.add(desk402);
  pushCol(cols, -1.8, -0.8, 4.6, 6.2);
  const tv402 = createCastleTVAndMinibar(A); tv402.position.set(-0.24, Y, 1.9); tv402.rotation.y = -Math.PI * 0.5; g.add(tv402);
  const ward402 = createWardrobe(A, false); ward402.position.set(-1.2, Y, -1.52); g.add(ward402); pushCol(cols, -2.1, -0.3, -1.9, -1.1);
  addPartitionWall(g, cols, { axis: 'x', pos: 4.4, start: -6.3, end: -3.5, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -4.9, doorWidth: 1.05, frameMat: A.warmOak, doorLabel: 'Room 402 Bathroom', doorSwing: 1 });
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
  // Sculpted Crema-Marfil Marble & Brushed Antique-Gold Round Coffee Table + Porcelain Tea Set!
  addContactShadow(g, 0.96, 0.96, 4.25, Y, 4.15, A);
  cylinder(g, 0.42, 0.42, 0.044, [4.25, Y + 0.46, 4.15], vm.creamMarbleTread, 24);
  cylinder(g, 0.435, 0.435, 0.020, [4.25, Y + 0.432, 4.15], vm.antiqueGold, 24);
  cylinder(g, 0.045, 0.068, 0.41, [4.25, Y + 0.22, 4.15], vm.antiqueGold, 14);
  cylinder(g, 0.22, 0.24, 0.028, [4.25, Y + 0.014, 4.15], vm.antiqueGold, 18);
  cylinder(g, 0.16, 0.15, 0.014, [4.25, Y + 0.489, 4.15], vm.antiqueGold, 16);
  cylinder(g, 0.055, 0.044, 0.085, [4.20, Y + 0.538, 4.12], A.porcelain, 12);
  cylinder(g, 0.028, 0.022, 0.046, [4.32, Y + 0.519, 4.19], A.porcelain, 10);
  cylinder(g, 0.028, 0.022, 0.046, [4.31, Y + 0.519, 4.08], A.porcelain, 10);
  // Fluted antique-gold accent fillets flanking 403 headboard
  for (const fz of [0.85, 3.15]) box(g, [0.026, 2.25, 0.032], [0.13, Y + 1.25, fz], vm.antiqueGold, { castShadow: false });
  const ac403 = createSplitACUnit(A); ac403.position.set(4.5, Y + 2.85, 6.92); ac403.rotation.y = Math.PI; g.add(ac403);
  addBoiserieFrame(g, 2.60, 1.32, 0.12, Y + 2.06, 2.0, Math.PI * 0.5, vm);
  // Suite 403 Boutique Corridor Wall: Full-Length Gold Dressing Mirror, Wall Torch, Potted Areca Palm & End-of-Bed Ottoman!
  box(g, [0.88, 1.98, 0.036], [1.28, Y + 1.34, -1.90], vm.antiqueGold, { castShadow: false });
  box(g, [0.78, 1.88, 0.042], [1.28, Y + 1.34, -1.89], A.mirror, { castShadow: false });
  box(g, [0.74, 0.032, 0.045], [1.28, Y + 2.38, -1.88], A.warmCove, { castShadow: false });
  addArtDecoWallTorch(g, 2.06, Y + 1.98, -1.88, vm, 0, 0.90);
  addBoiserieFrame(g, 2.15, 2.32, 1.28, Y + 1.48, -1.91, 0, vm);
  const palm403 = createLushArecaPalm(A, { potHeight: 0.44, scale: 0.84 });
  palm403.position.set(0.66, Y, -1.24);
  g.add(palm403);
  // Tufted Caramel Leather & Gold End-of-Bed Ottoman Bench + Brass Alarm Clock
  const otto403 = createBeveledSlab(0.42, 0.14, 1.48, 0.05, 0.025, A.caramelLeather);
  otto403.position.set(2.58, Y + 0.40, 2.0);
  g.add(otto403);
  box(g, [0.40, 0.026, 1.44], [2.58, Y + 0.32, 2.0], vm.antiqueGold);
  for (const [dx, dz] of [[-0.16, -0.62], [0.16, -0.62], [-0.16, 0.62], [0.16, 0.62]]) {
    cylinder(g, 0.018, 0.014, 0.31, [2.58 + dx, Y + 0.155, 2.0 + dz], vm.antiqueGold, 8);
  }
  pushCol(cols, 2.35, 2.82, 1.24, 2.76);
  const tv403 = createCastleTVAndMinibar(A); tv403.position.set(6.16, Y, 1.45); tv403.rotation.y = -Math.PI * 0.5; g.add(tv403);
  const ward403 = createWardrobe(A, false); ward403.position.set(5.2, Y, -1.52); g.add(ward403); pushCol(cols, 4.3, 6.1, -1.9, -1.1);
  addPartitionWall(g, cols, { axis: 'x', pos: 4.5, start: 0.1, end: 2.85, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: 1.45, doorWidth: 1.05, frameMat: A.warmOak, doorLabel: 'Room 403 Bathroom', doorSwing: 1 });
  addEnclosedBathroom(g, cols, A, {
    x0: 0.1, x1: 2.85, z0: 4.5, z1: 7.1, y0: Y, H, mode: 'shower',
    glassWall: { axis: 'z', pos: 2.85, start: 4.5, end: 7.2, glassWindow: { center: 5.8, width: 1.80, sillY: 0.78, topY: 2.25, glassMat: A.clearGlass } },
  });
  box(g, [0.42, 2.85, 0.14], [3.3, Y + 1.52, 7.02], A.drapeBrown);
  box(g, [0.42, 2.85, 0.14], [6.0, Y + 1.52, 7.02], A.drapeBrown);

  // 404 Junior Suite (Heritage Mahogany + Tripo Luxury Bed FLUSH against wall +6.50 + Striped Salon!)
  addNavyGoldAreaRug(g, 2.6, 2.8, 9.6, Y, 2.2, vm);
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
  addPartitionWall(g, cols, { axis: 'x', pos: 4.5, start: 6.5, end: 9.1, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: 7.75, doorWidth: 1.05, frameMat: A.darkWalnut, doorLabel: 'Suite 404 Bathroom', doorSwing: 1 });
  addPartitionWall(g, cols, { axis: 'z', pos: 9.1, start: 4.5, end: 7.2, y0: Y, height: H, mat: A.wallTaupeWarm });
  addEnclosedBathroom(g, cols, A, { x0: 6.5, x1: 9.1, z0: 4.5, z1: 7.1, y0: Y, H, mode: 'shower' });

  // --- REAR WING: 4 MORE COMPLETE SPACIOUS GUEST SUITES (405–408, lz ∈ [-22.0, -9.8]!) ---
  // Wide 2.1m carpeted gallery passage at lx ∈ [-3.4, -1.26] beside Elevator Shaft connecting Front & Rear Corridors!
  addPartitionWall(g, cols, { axis: 'x', pos: -4.6, start: -12.8, end: -3.4, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -9.0, doorWidth: 1.5, frameMat: A.darkWalnut, doorLabel: '405 · Guest Lounge & Study', doorRfid: true, doorSwing: -1 });
  addPartitionWall(g, cols, { axis: 'x', pos: -4.6, start: 5.6, end: 12.8, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: 9.0, doorWidth: 1.5, frameMat: A.darkWalnut, doorLabel: 'Suite 406 · Superior Twin', doorRfid: true, doorSwing: -1 });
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
  addPartitionWall(g, cols, { axis: 'x', pos: -10.2, start: 5.6, end: 8.6, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: 7.0, doorWidth: 1.0, frameMat: A.warmOak, doorLabel: 'Suite 406 Bathroom', doorSwing: -1 });
  addEnclosedBathroom(g, cols, A, { x0: 5.6, x1: 8.6, z0: -12.1, z1: -10.2, y0: Y, H, mode: 'shower' });

  // Rear Wing Rooms 407 (lx ∈ [-12.8, -1.6], lz ∈ [-22.0, -12.2]) & 408 (lx ∈ [+1.6, +12.8], lz ∈ [-22.0, -12.2])
  addPartitionWall(g, cols, { axis: 'x', pos: -12.2, start: -12.8, end: -1.6, y0: Y, height: H, mat: A.wallTaupeWarm });
  addPartitionWall(g, cols, { axis: 'z', pos: -1.6, start: -22.0, end: -12.2, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -14.8, doorWidth: 1.48, frameMat: A.darkWalnut, doorLabel: 'Suite 407 · Deluxe Couple', doorRfid: true, doorSwing: -1 });
  addPartitionWall(g, cols, { axis: 'z', pos: 1.6, start: -22.0, end: -12.2, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -14.8, doorWidth: 1.48, frameMat: A.darkWalnut, doorLabel: 'Suite 408 · Deluxe Family', doorRfid: true, doorSwing: 1 });
  // 407 Deluxe Couple Suite (Bed FLUSH against rear wall -21.90 + Lounge Corner + Rug + Art + Bathtub En-Suite!)
  const pl407 = createRoomNumberPlaque('407', 'DELUXE COUPLE SUITE', A); pl407.position.set(-1.48, Y + 1.78, -16.1); pl407.rotation.y = Math.PI * 0.5; g.add(pl407);
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+z', wallCoord: -21.90, centerAlong: -7.6, floorY: Y, width: 2.05, length: 2.10, style: 'oakChannel', withFootBench: true });
  box(g, [3.2, 0.02, 2.2], [-7.6, Y + 0.015, -18.2], A.wavyRugMat, { castShadow: false });
  const sf407 = createTuftedSofa(A, { length: 1.95, leatherMat: A.caramelLeather }); sf407.position.set(-11.7, Y, -18.6); sf407.rotation.y = Math.PI * 0.5; g.add(sf407);
  pushCol(cols, -12.2, -11.2, -19.7, -17.5);
  solidBox(g, cols, [0.65, 0.05, 1.05], [-10.6, Y + 0.42, -18.6], vm.creamMarbleTread);
  box(g, [0.67, 0.02, 1.07], [-10.6, Y + 0.39, -18.6], vm.antiqueGold, { castShadow: false });
  for (const [dx, dz] of [[-0.25, -0.44], [0.25, -0.44], [-0.25, 0.44], [0.25, 0.44]]) {
    cylinder(g, 0.018, 0.014, 0.39, [-10.6 + dx, Y + 0.195, -18.6 + dz], vm.antiqueGold, 8);
  }
  const art407 = createFramedHotelArt(A, 0.95, 1.20); art407.position.set(-12.68, Y + 2.00, -18.6); art407.rotation.y = Math.PI * 0.5; g.add(art407);
  const palm407 = createLushArecaPalm(A, { potHeight: 0.40, scale: 0.78 }); palm407.position.set(-11.8, Y, -21.1); g.add(palm407);
  for (const [lx, lz] of [[-9.6, -18.5], [-5.2, -18.5], [-7.6, -15.0]]) cylinder(g, 0.08, 0.08, 0.02, [lx, CEIL - 0.02, lz], A.warmCove, 8);
  const tv407 = createCastleTVAndMinibar(A); tv407.position.set(-7.6, Y, -12.48); g.add(tv407);
  const dk407 = createCastleWorkDesk(A); dk407.position.set(-3.2, Y, -19.8); dk407.rotation.y = -Math.PI * 0.5; g.add(dk407);
  const wd407 = createWardrobe(A, true); wd407.position.set(-3.0, Y, -12.68); g.add(wd407); pushCol(cols, -3.9, -2.1, -13.1, -12.25);
  addPartitionWall(g, cols, { axis: 'z', pos: -9.8, start: -15.6, end: -12.2, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -14.0, doorWidth: 1.05, frameMat: A.warmOak, doorLabel: 'Suite 407 Bathroom', doorSwing: -1 });
  addPartitionWall(g, cols, { axis: 'x', pos: -15.6, start: -12.8, end: -9.8, y0: Y, height: H, mat: A.wallTaupeWarm });
  addEnclosedBathroom(g, cols, A, { x0: -12.7, x1: -9.8, z0: -15.5, z1: -12.3, y0: Y, H, mode: 'bathtub' });

  // 408 Deluxe Family Suite (Bed FLUSH against rear wall -21.90 + Lounge + Bathtub En-Suite!)
  const pl408 = createRoomNumberPlaque('408', 'DELUXE FAMILY SUITE', A); pl408.position.set(1.48, Y + 1.78, -16.1); pl408.rotation.y = -Math.PI * 0.5; g.add(pl408);
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+z', wallCoord: -21.90, centerAlong: 7.4, floorY: Y, width: 2.15, length: 2.10, style: 'ivoryGrid', withFootBench: true });
  const tv408 = createCastleTVAndMinibar(A); tv408.position.set(7.4, Y, -12.48); g.add(tv408);
  const sf408 = createTuftedSofa(A, { length: 2.1, leatherMat: A.caramelLeather }); sf408.position.set(11.6, Y, -16.8); sf408.rotation.y = -Math.PI * 0.5; g.add(sf408); pushCol(cols, 11.1, 12.1, -18.0, -15.6);
  const wd408 = createWardrobe(A, true); wd408.position.set(3.2, Y, -12.68); g.add(wd408); pushCol(cols, 2.3, 4.1, -13.1, -12.25);
  addPartitionWall(g, cols, { axis: 'z', pos: 9.8, start: -15.6, end: -12.2, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -14.0, doorWidth: 1.05, frameMat: A.warmOak, doorLabel: 'Suite 408 Bathroom', doorSwing: 1 });
  addPartitionWall(g, cols, { axis: 'x', pos: -15.6, start: 9.8, end: 12.8, y0: Y, height: H, mat: A.wallTaupeWarm });
  addEnclosedBathroom(g, cols, A, { x0: 9.8, x1: 12.7, z0: -15.5, z1: -12.3, y0: Y, H, mode: 'bathtub' });
}

/* ============================================================================
 * FLOOR 4 — 5F (17.60m): EXECUTIVE SUITE 501 (700 SQFT), KING SUITE 502 (800 SQFT),
 *                        & TRUE 2,500 SQFT 4-BEDROOM PRESIDENTIAL APARTMENT (503A–503D!)
 * ========================================================================== */
export function build5FInterior(g, hero, cols, A, tripoMgr, { Y, CEIL, Z_BACK, Z_FRONT, W }) {
  const H = CEIL - Y;
  const vm = getCastleVerticalMats();
  addSlabWithCutouts(g, Y - 0.11, 0.22, A.creamMarbleFloor, -W * 0.5 + 0.35, W * 0.5 - 0.35, Z_BACK + 0.35, Z_FRONT - 0.35);
  addSlabWithCutouts(g, CEIL + 0.09, 0.18, A.ceilingWhite, -W * 0.5 + 0.38, W * 0.5 - 0.38, Z_BACK + 0.38, Z_FRONT - 0.38);

  box(g, [W - 0.8, H, 0.10], [0, Y + H * 0.5, Z_BACK + 0.42], A.wallCreamLight, { castShadow: false });
  box(g, [0.10, H, 29.2], [-W * 0.5 + 0.42, Y + H * 0.5, -7.4], A.wallCreamLight, { castShadow: false });
  // Stacked 3D Travertine Stone accent walls in Presidential 12-Seat Dining Salon (lx = +12.76, lz ∈ [-12.2, -2.0])!
  box(g, [0.12, H, 10.4], [W * 0.5 - 0.42, Y + H * 0.5, -7.1], A.stackedStoneWall, { castShadow: false });
  box(g, [0.10, H, 9.4], [W * 0.5 - 0.42, Y + H * 0.5, 2.6], A.wallCreamLight, { castShadow: false });
  box(g, [0.10, H, 10.0], [W * 0.5 - 0.42, Y + H * 0.5, -17.3], A.wallCreamLight, { castShadow: false });

  // Grand 5F VIP Corridor carpet + brass downlight collars + Art-Deco wall torches!
  box(g, [18.2, 0.02, 2.3], [-3.5, Y + 0.012, -3.2], A.corridorCarpet, { castShadow: false });
  box(g, [2.0, 0.02, 7.6], [-2.35, Y + 0.012, -8.2], A.corridorCarpet, { castShadow: false });
  for (let cx = -11.0; cx <= 4.5; cx += 3.5) {
    cylinder(g, 0.12, 0.12, 0.014, [cx, CEIL - 0.006, -3.2], vm.antiqueGold, 12);
    cylinder(g, 0.09, 0.09, 0.02, [cx, CEIL - 0.01, -3.2], A.warmCove, 10);
  }
  for (const tx of [-12.0, -6.2, -2.0, 3.6]) {
    addArtDecoWallTorch(g, tx, Y + 2.02, -2.09, vm, Math.PI, 0.88);
  }
  // Closed 4-sided ceiling coffers & alabaster drum pendants across 5F Executive, King & Presidential Suites
  for (const [cx, cz, cw, cd] of [
    [-10.4, 2.6, 3.6, 4.8],
    [-5.7, 1.4, 3.4, 4.4],
    [0.4, 2.0, 4.6, 4.6],
    [-8.1, -8.4, 5.2, 4.8],
    [6.8, 2.6, 3.8, 4.8],
    [8.6, -17.8, 4.8, 4.8],
    [-0.2, -17.8, 4.8, 4.8],
    [-8.6, -17.8, 4.8, 4.8],
  ]) {
    addClosedCeilingCoffer(g, cx, cz, cw, cd, CEIL, A, vm, { drop: 0.11, rim: 0.17, goldTrim: true, cove: true });
    const dp = createLuxuryDrumPendant(A, 0.42);
    dp.position.set(cx, CEIL - 0.03, cz);
    g.add(dp);
  }
  // Framed heritage paintings & hanging warm bedside brass pendant globes above 5F suite beds
  addFramedHeritageArt(g, 1.10, 0.78, -5.7, Y + 2.08, -1.88, 0, vm);
  addHangingBrassPendant(g, -7.05, CEIL, -1.52, H - 1.38, vm, 0.075);
  addHangingBrassPendant(g, -4.35, CEIL, -1.52, H - 1.38, vm, 0.075);
  for (const [wx, bz, wBed] of [[-3.29, 1.6, 2.20], [4.31, 2.6, 2.25]]) {
    addFramedHeritageArt(g, 1.12, 0.78, wx + 0.02, Y + 2.08, bz, Math.PI * 0.5, vm);
    const nsOff = wBed * 0.5 + 0.32;
    addHangingBrassPendant(g, wx + 0.38, CEIL, bz - nsOff, H - 1.38, vm, 0.075);
    addHangingBrassPendant(g, wx + 0.38, CEIL, bz + nsOff, H - 1.38, vm, 0.075);
  }
  for (const bx of [8.6, -0.2, -8.6]) {
    addFramedHeritageArt(g, 1.12, 0.78, bx, Y + 2.08, -21.88, 0, vm);
    addHangingBrassPendant(g, bx - 1.38, CEIL, -21.52, H - 1.38, vm, 0.075);
    addHangingBrassPendant(g, bx + 1.38, CEIL, -21.52, H - 1.38, vm, 0.075);
  }

  // --- ROOM 501: EXECUTIVE SUITE (700 SQFT — Front-Left lx ∈ [-12.8, -3.4], lz ∈ [-2.0, +7.2]!) ---
  // Entry door centered at -10.2 into Living Salon so the bedroom wall behind 501's bed ([-8.0, -3.4]) is 100% SOLID!
  addPartitionWall(g, cols, { axis: 'x', pos: -2.0, start: -12.8, end: -3.4, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -10.2, doorWidth: 1.56, frameMat: A.darkWalnut, doorLabel: 'Suite 501 · Executive Suite', doorRfid: true, doorSwing: 1 });
  addPartitionWall(g, cols, { axis: 'z', pos: -3.4, start: -2.0, end: 7.2, y0: Y, height: H, mat: A.wallTaupeWarm });
  addPartitionWall(g, cols, { axis: 'z', pos: -8.0, start: -2.0, end: 7.2, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: 2.2, doorWidth: 1.85, frameMat: A.darkWalnut, doorLabel: 'Suite 501 Master Bedroom', doorSwing: 1 });
  const pl501 = createRoomNumberPlaque('501', 'EXECUTIVE SUITE · 700 SQFT', A); pl501.position.set(-8.8, Y + 1.80, -2.10); pl501.rotation.y = Math.PI; g.add(pl501);
  // 501 Separate Living Salon (lx ∈ [-12.8, -8.0])
  const fbExSofa = createTuftedSofa(A, { length: 2.25, leatherMat: A.caramelLeather }); fbExSofa.position.set(-11.6, Y, 2.6); fbExSofa.rotation.y = Math.PI * 0.5; hero.add(fbExSofa);
  tripoMgr.queuePlacement(hero, 'assets/castle_salam/castle_chesterfield_sofa.glb', {
    pos: [-11.6, Y, 2.6], rotY: 0.0, targetWidth: 0.94, targetHeight: 0.84, targetDepth: 2.20, tintHex: 0x9c6b3b, shadowW: 1.3, shadowD: 2.5, fallbackGroup: fbExSofa,
  });
  pushCol(cols, -12.1, -11.1, 1.4, 3.8);
  const exArm = createTuftedSofa(A, { length: 1.05, leatherMat: A.caramelLeather }); exArm.position.set(-10.0, Y, 5.2); exArm.rotation.y = Math.PI; g.add(exArm);
  solidBox(g, cols, [1.05, 0.05, 0.62], [-9.9, Y + 0.42, 2.6], vm.creamMarbleTread);
  box(g, [1.08, 0.02, 0.65], [-9.9, Y + 0.39, 2.6], vm.antiqueGold, { castShadow: false });
  for (const [dx, dz] of [[-0.44, -0.24], [0.44, -0.24], [-0.44, 0.24], [0.44, 0.24]]) {
    cylinder(g, 0.018, 0.014, 0.39, [-9.9 + dx, Y + 0.195, 2.6 + dz], vm.antiqueGold, 8);
  }
  addCoffeeTableDecor(g, -9.9, Y + 0.445, 2.6, A, vm);
  box(g, [2.2, 0.02, 1.8], [-10.0, Y + 0.015, 2.8], A.wavyRugMat, { castShadow: false });
  const exDesk = createCastleWorkDesk(A, { darkWood: true, tanChair: true }); exDesk.position.set(-10.4, Y, -0.8); g.add(exDesk);
  const exTV = createCastleTVAndMinibar(A); exTV.position.set(-8.24, Y, 4.9); exTV.rotation.y = -Math.PI * 0.5; g.add(exTV);
  // 501 Master Bedroom (Bed FLUSH against corridor wall -1.90 + Enclosed Bathtub En-Suite!)
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+z', wallCoord: -1.90, centerAlong: -5.7, floorY: Y, width: 2.08, length: 2.12, style: 'ivoryGrid', withFootBench: true });
  const exWard = createWardrobe(A, true); exWard.position.set(-3.78, Y, 2.2); exWard.rotation.y = -Math.PI * 0.5; g.add(exWard); pushCol(cols, -4.15, -3.4, 1.3, 3.1);
  addPartitionWall(g, cols, { axis: 'x', pos: 4.5, start: -8.0, end: -3.4, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -4.8, doorWidth: 1.08, frameMat: A.darkWalnut, doorLabel: 'Suite 501 Bathroom', doorSwing: 1 });
  addEnclosedBathroom(g, cols, A, { x0: -7.9, x1: -3.5, z0: 4.5, z1: 7.1, y0: Y, H, mode: 'bathtub' });

  // --- ROOM 502: KING SUITE (800 SQFT — Front-Center lx ∈ [-3.4, +4.2], lz ∈ [-2.0, +7.2]!) ---
  addPartitionWall(g, cols, { axis: 'x', pos: -2.0, start: -3.4, end: 4.2, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: 0.6, doorWidth: 1.56, frameMat: A.darkWalnut, doorLabel: 'Suite 502 · King Suite', doorRfid: true, doorSwing: 1 });
  addPartitionWall(g, cols, { axis: 'z', pos: 4.2, start: -2.0, end: 7.2, y0: Y, height: H, mat: A.wallTaupeWarm });
  // Presidential Apartment Entry Partition Wall at lx = 5.6 (100% clear of stairwell exit at lx ∈ [1.80, 5.40]!)
  addPartitionWall(g, cols, { axis: 'z', pos: 5.6, start: -4.6, end: -2.0, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: -3.2, doorWidth: 1.85, frameMat: A.darkWalnut, doorLabel: '503 · Presidential Apartment', doorRfid: true, doorSwing: 1 });
  const pl502 = createRoomNumberPlaque('502', 'KING SUITE · 800 SQFT', A); pl502.position.set(1.8, Y + 1.80, -2.10); pl502.rotation.y = Math.PI; g.add(pl502);
  // 502 King Bed FLUSH against wall -3.30!
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+x', wallCoord: -3.30, centerAlong: 1.6, floorY: Y, width: 2.20, length: 2.14, style: 'ivoryGrid', withFootBench: true });
  const fbKgSofa = createTuftedSofa(A, { length: 2.15, leatherMat: A.caramelLeather }); fbKgSofa.position.set(3.2, Y, 2.0); fbKgSofa.rotation.y = -Math.PI * 0.5; hero.add(fbKgSofa);
  tripoMgr.queuePlacement(hero, 'assets/castle_salam/castle_chesterfield_sofa.glb', {
    pos: [3.2, Y, 2.0], rotY: Math.PI, targetWidth: 0.94, targetHeight: 0.84, targetDepth: 2.12, tintHex: 0x9c6b3b, shadowW: 1.3, shadowD: 2.4, fallbackGroup: fbKgSofa,
  });
  pushCol(cols, 2.7, 3.7, 0.85, 3.15);
  solidBox(g, cols, [0.95, 0.05, 0.85], [2.2, Y + 0.74, 5.4], vm.creamMarbleTread);
  box(g, [0.98, 0.02, 0.88], [2.2, Y + 0.71, 5.4], vm.antiqueGold, { castShadow: false });
  cylinder(g, 0.06, 0.12, 0.71, [2.2, Y + 0.355, 5.4], vm.antiqueGold, 12);
  addBrassTableLamp(g, 2.2, Y + 0.765, 5.4, vm, 0.90);
  for (const [cx, ry] of [[1.35, Math.PI * 0.5], [3.05, -Math.PI * 0.5]]) { const ch = createAvenueDiningChair(A, A.beigeVelvet, A.darkWalnut); ch.position.set(cx, Y, 5.4); ch.rotation.y = ry; g.add(ch); }
  const kgTV = createCastleTVAndMinibar(A); kgTV.position.set(2.2, Y, -1.72); g.add(kgTV);
  addPartitionWall(g, cols, { axis: 'x', pos: 4.5, start: -3.4, end: 0.4, y0: Y, height: H, mat: A.wallTaupeWarm, doorCenter: -1.4, doorWidth: 1.08, frameMat: A.darkWalnut, doorLabel: 'Suite 502 Bathroom', doorSwing: 1 });
  addPartitionWall(g, cols, { axis: 'z', pos: 0.4, start: 4.5, end: 7.2, y0: Y, height: H, mat: A.wallTaupeWarm });
  addEnclosedBathroom(g, cols, A, { x0: -3.3, x1: 0.4, z0: 4.5, z1: 7.1, y0: Y, H, mode: 'bathtub' });

  // --- ROOM 503: TRUE 2,500+ SQ FT PRESIDENTIAL APARTMENT (COMMON 12-SEAT DINING + LIVING + KITCHENETTE + 4 PRIVATE SUITES 503A–503D!) ---
  const pl503 = createRoomNumberPlaque('503', 'PRESIDENTIAL APARTMENT · 2500 SQFT', A); pl503.position.set(5.48, Y + 1.85, -2.1); pl503.rotation.y = -Math.PI * 0.5; g.add(pl503);

  // 1) COMMON 12-PERSON STACKED-STONE DINING & CONFERENCE SALON + KITCHENETTE + LOUNGE (lx ∈ [+5.6, +12.8], lz ∈ [-12.2, -2.0] — 100% clear of stairwell!)
  box(g, [7.0, 0.03, 10.2], [9.2, Y + 0.018, -7.1], A.walnutFloor, { castShadow: false });
  addClosedCeilingCoffer(g, 9.2, -6.5, 5.2, 5.2, CEIL, A, vm, { drop: 0.18, rim: 0.24, goldTrim: true, cove: true });
  const presChand = createGrandBallroomChandelier(A, 0.86, 0.46);
  presChand.position.set(9.2, CEIL - 0.02, -6.5);
  g.add(presChand);
  for (const [sx, sz] of [[-1.65, -1.65], [1.65, -1.65], [-1.65, 1.65], [1.65, 1.65]]) {
    cylinder(g, 0.11, 0.11, 0.016, [9.2 + sx, CEIL - 0.01, -6.5 + sz], vm.antiqueGold, 10);
    cylinder(g, 0.08, 0.08, 0.026, [9.2 + sx, CEIL - 0.015, -6.5 + sz], A.edisonBulb, 10);
  }
  // Stacked-Stone Feature Partition Wall along rear of Dining Salon (lz = -12.2, door into Suite 503B!)
  addPartitionWall(g, cols, { axis: 'x', pos: -12.2, start: 4.2, end: 12.8, y0: Y, height: H, mat: A.stackedStoneWall, doorCenter: 6.4, doorWidth: 1.65, frameMat: A.darkWalnut, doorLabel: 'Suite 503B · Presidential II', doorRfid: true, doorSwing: -1 });
  addPartitionWall(g, cols, { axis: 'z', pos: 5.6, start: -12.2, end: -9.6, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: -10.9, doorWidth: 1.75, frameMat: A.darkWalnut, doorLabel: 'Presidential Rear Salon', doorSwing: 1, doorStartOpen: true });

  // Panoramic Golden-Hour Sundarbans Oil Painting & Twin Art-Deco Sconces on Stacked-Stone Feature Wall!
  addFramedHeritageArt(g, 2.08, 1.40, W * 0.5 - 0.50, Y + 2.04, -6.5, -Math.PI * 0.5, vm, 'sundarbans');
  addArtDecoWallTorch(g, W * 0.5 - 0.51, Y + 2.04, -8.32, vm, -Math.PI * 0.5, 1.05);
  addArtDecoWallTorch(g, W * 0.5 - 0.51, Y + 2.04, -4.68, vm, -Math.PI * 0.5, 1.05);
  // Subtle antique-gold crown cornice framing the stacked-stone dining walls + 2 Lush Corner Indoor Palms!
  box(g, [0.06, 0.055, 10.2], [W * 0.5 - 0.50, CEIL - 0.03, -7.1], vm.antiqueGold, { castShadow: false });
  box(g, [7.2, 0.055, 0.06], [9.2, CEIL - 0.03, -12.10], vm.antiqueGold, { castShadow: false });
  for (const pz of [-10.65, -2.85]) {
    const p5 = createLushArecaPalm(A, { potHeight: 0.46, scale: 0.88 });
    p5.position.set(12.14, Y, pz);
    g.add(p5);
  }

  const dtX = 9.2, dtZ = -6.5;
  addNavyGoldAreaRug(g, 4.7, 4.7, dtX, Y + 0.026, dtZ, vm);
  addContactShadow(g, 3.4, 3.4, dtX, Y + 0.044, dtZ, A);
  const dtTop = createBeveledSlab(2.48, 0.07, 2.48, 0.05, 0.015, A.darkWalnut); dtTop.position.set(dtX, Y + 0.76, dtZ); g.add(dtTop);
  box(g, [2.52, 0.024, 2.52], [dtX, Y + 0.728, dtZ], vm.antiqueGold, { castShadow: false });
  // Beveled Crema-Marfil marble lazy-susan centerpiece + 3-branch golden floral candelabra!
  cylinder(g, 0.46, 0.46, 0.024, [dtX, Y + 0.808, dtZ], vm.creamMarbleTread, 24);
  cylinder(g, 0.475, 0.475, 0.014, [dtX, Y + 0.798, dtZ], vm.antiqueGold, 24);
  cylinder(g, 0.14, 0.11, 0.14, [dtX, Y + 0.89, dtZ], vm.antiqueGold, 16);
  for (const ang of [0, 2.094, 4.188]) {
    const cx = dtX + Math.cos(ang) * 0.16;
    const cz = dtZ + Math.sin(ang) * 0.16;
    rodBetween(g, [dtX, Y + 0.92, dtZ], [cx, Y + 1.04, cz], 0.010, vm.antiqueGold, 6);
    cylinder(g, 0.032, 0.026, 0.02, [cx, Y + 1.045, cz], vm.antiqueGold, 8);
    cylinder(g, 0.018, 0.018, 0.11, [cx, Y + 1.11, cz], vm.amberSconce, 8);
  }
  for (const [fx, fy, fz] of [[0, 0.21, 0], [-0.09, 0.16, 0.06], [0.09, 0.16, -0.06], [0.05, 0.17, 0.09]]) {
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 6), A.ivoryLeather);
    fl.position.set(dtX + fx, Y + 0.82 + fy, dtZ + fz);
    g.add(fl);
  }
  solidBox(g, cols, [1.2, 0.72, 1.2], [dtX, Y + 0.36, dtZ], vm.emperadorMarble, { uvScale: 1.0 });
  box(g, [1.28, 0.04, 1.28], [dtX, Y + 0.06, dtZ], vm.antiqueGold, { castShadow: false });
  pushCol(cols, dtX - 1.25, dtX + 1.25, dtZ - 1.25, dtZ + 1.25);
  for (let i = -1; i <= 1; i++) {
    const off = i * 0.72;
    const c1 = createAvenueDiningChair(A, A.ivoryLeather, A.darkWalnut); c1.position.set(dtX + off, Y, dtZ - 1.56); g.add(c1);
    const c2 = createAvenueDiningChair(A, A.ivoryLeather, A.darkWalnut); c2.position.set(dtX + off, Y, dtZ + 1.56); c2.rotation.y = Math.PI; g.add(c2);
    const c3 = createAvenueDiningChair(A, A.ivoryLeather, A.darkWalnut); c3.position.set(dtX - 1.56, Y, dtZ + off); c3.rotation.y = Math.PI * 0.5; g.add(c3);
    const c4 = createAvenueDiningChair(A, A.ivoryLeather, A.darkWalnut); c4.position.set(dtX + 1.56, Y, dtZ + off); c4.rotation.y = -Math.PI * 0.5; g.add(c4);
    // 12 Full Royal Place Settings (antique-gold charger, porcelain plate, teal napkin & stemmed crystal goblet!)
    for (const [px, pz, gx, gz] of [
      [dtX + off, dtZ - 0.96, 0.16, 0.08],
      [dtX + off, dtZ + 0.96, -0.16, -0.08],
      [dtX - 0.96, dtZ + off, 0.08, -0.16],
      [dtX + 0.96, dtZ + off, -0.08, 0.16],
    ]) {
      cylinder(g, 0.145, 0.140, 0.008, [px, Y + 0.799, pz], vm.antiqueGold, 14);
      cylinder(g, 0.105, 0.098, 0.012, [px, Y + 0.807, pz], A.porcelain, 14);
      const np = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.095, 4), A.tealNapkin);
      np.position.set(px, Y + 0.858, pz);
      g.add(np);
      cylinder(g, 0.022, 0.024, 0.006, [px + gx, Y + 0.798, pz + gz], A.clearGlass, 8);
      cylinder(g, 0.005, 0.005, 0.075, [px + gx, Y + 0.838, pz + gz], A.clearGlass, 6);
      cylinder(g, 0.028, 0.016, 0.068, [px + gx, Y + 0.905, pz + gz], A.clearGlass, 8);
    }
  }
  // Full Presidential Kitchenette w/ Backlit Crema-Marfil Marble Backsplash, Citrus Bowl & Under-Cabinet 2700K LED!
  box(g, [4.22, 0.94, 0.035], [10.4, Y + 1.39, -12.06], vm.creamMarbleTread, { castShadow: false, uvScale: 1.4 });
  box(g, [4.26, 0.024, 0.04], [10.4, Y + 1.86, -12.05], vm.antiqueGold, { castShadow: false });
  solidBox(g, cols, [4.2, 0.88, 0.72], [10.4, Y + 0.44, -11.72], A.darkWalnut);
  for (let d = 0; d < 6; d++) {
    box(g, [0.022, 0.24, 0.024], [8.65 + d * 0.70, Y + 0.66, -11.35], vm.antiqueGold, { castShadow: false });
    box(g, [0.022, 0.22, 0.024], [8.65 + d * 0.70, Y + 2.08, -11.66], vm.antiqueGold, { castShadow: false });
  }
  box(g, [4.28, 0.055, 0.78], [10.4, Y + 0.90, -11.72], vm.creamMarbleTread);
  box(g, [4.2, 0.78, 0.42], [10.4, Y + 2.25, -11.88], A.darkWalnut);
  box(g, [4.08, 0.036, 0.05], [10.4, Y + 1.84, -11.76], A.warmCove, { castShadow: false });
  box(g, [4.08, 0.036, 0.035], [10.4, Y + 0.05, -11.35], A.warmCove, { castShadow: false });
  // Sleek stainless-framed built-in microwave w/ glowing amber display + porcelain bowl of fresh citrus fruit
  box(g, [0.60, 0.34, 0.40], [9.2, Y + 1.09, -11.68], A.chrome);
  box(g, [0.42, 0.25, 0.02], [9.14, Y + 1.09, -11.47], A.darkGlass);
  box(g, [0.08, 0.035, 0.015], [9.42, Y + 1.16, -11.47], vm.amberSconce, { castShadow: false });
  cylinder(g, 0.14, 0.08, 0.075, [9.95, Y + 0.965, -11.62], A.porcelain, 14);
  for (const [dx, dz] of [[-0.04, 0.02], [0.04, 0.02], [0.0, -0.04]]) {
    const fr = new THREE.Mesh(new THREE.SphereGeometry(0.038, 7, 6), A.amberBarGlow);
    fr.position.set(9.95 + dx, Y + 1.015, -11.62 + dz);
    g.add(fr);
  }
  addEspressoMachine(g, 11.45, Y + 0.93, -11.68, 0, A, vm);
  cylinder(g, 0.016, 0.018, 0.28, [10.35, Y + 1.07, -11.88], A.chrome, 8);

  // Presidential Common Living Room Lounge (Left Living Salon lx ∈ [-12.8, -3.4], lz ∈ [-12.2, -4.6], wide gallery lx ∈ [-3.4, -1.26]!)
  addPartitionWall(g, cols, { axis: 'x', pos: -4.6, start: -12.8, end: -3.4, y0: Y, height: H, mat: A.wallCreamLight });
  addPartitionWall(g, cols, { axis: 'z', pos: -3.4, start: -9.8, end: -4.6, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: -7.2, doorWidth: 1.85, frameMat: A.darkWalnut, doorLabel: 'Presidential Living Salon', doorSwing: -1 });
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
  addPartitionWall(g, cols, { axis: 'x', pos: -2.0, start: 4.2, end: 12.8, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: 6.8, doorWidth: 1.80, frameMat: A.darkWalnut, doorLabel: 'Suite 503A · Presidential Master', doorRfid: true, doorSwing: 1 });
  const pl503A = createRoomNumberPlaque('503A', 'PRESIDENTIAL MASTER SUITE', A); pl503A.position.set(7.8, Y + 1.85, -2.10); pl503A.rotation.y = Math.PI; g.add(pl503A);
  // Master Bed FLUSH against wall +4.30!
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+x', wallCoord: 4.30, centerAlong: 2.6, floorY: Y, width: 2.25, length: 2.14, style: 'presidential' });
  box(g, [1.75, 0.02, 2.45], [7.85, Y + 0.015, 2.6], A.persianRugMat, { castShadow: false });
  solidBox(g, cols, [0.92, 0.74, 0.86], [7.9, Y + 0.37, 5.8], A.darkWalnut);
  for (const [dx, ry] of [[7.1, Math.PI * 0.5], [8.7, -Math.PI * 0.5]]) { const dc = createAvenueDiningChair(A, A.caramelLeather, A.darkWalnut); dc.position.set(dx, Y, 5.8); dc.rotation.y = ry; g.add(dc); }
  const prTV = createCastleTVAndMinibar(A); prTV.position.set(9.18, Y, 1.4); prTV.rotation.y = -Math.PI * 0.5; g.add(prTV);
  addPartitionWall(g, cols, { axis: 'z', pos: 9.4, start: -2.0, end: 4.8, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: 3.4, doorWidth: 1.18, frameMat: A.darkWalnut, doorLabel: '503A Jacuzzi Bathroom', doorSwing: 1 });
  addPartitionWall(g, cols, { axis: 'x', pos: 4.8, start: 9.4, end: 12.8, y0: Y, height: H, mat: A.wallCreamLight });
  addEnclosedBathroom(g, cols, A, { x0: 9.45, x1: 12.7, z0: -1.9, z1: 4.7, y0: Y, H, mode: 'jacuzzi' });
  if (_castleDoorSystem) {
    _castleDoorSystem.addSlidingGlassDoor({
      parent: g,
      x: 10.50,
      y: Y,
      z: 7.42,
      width: 1.76,
      height: 2.38,
      axis: 'x',
      label: '5F Corner Balcony Door',
      autoOpen: false,
      startOpen: true,
      frameMat: vm.darkBronzeFrame,
      glassMat: A.clearGlass,
      trimMat: vm.antiqueGold,
    });
  }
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
  addPartitionWall(g, cols, { axis: 'z', pos: 7.2, start: -15.4, end: -12.2, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: -13.8, doorWidth: 1.05, frameMat: A.darkWalnut, doorLabel: '503B Bathroom', doorSwing: -1 });
  addPartitionWall(g, cols, { axis: 'x', pos: -15.4, start: 4.2, end: 7.2, y0: Y, height: H, mat: A.wallCreamLight });
  addEnclosedBathroom(g, cols, A, { x0: 4.3, x1: 7.1, z0: -15.3, z1: -12.3, y0: Y, H, mode: 'bathtub' });

  // 4) SUITE 503C — PRESIDENTIAL DIPLOMAT SUITE III (lx ∈ [-4.4, +4.2], lz ∈ [-22.0, -12.2])
  addPartitionWall(g, cols, { axis: 'x', pos: -12.2, start: -4.4, end: 4.2, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: 0.0, doorWidth: 1.6, frameMat: A.darkWalnut, doorLabel: 'Suite 503C · Presidential III', doorRfid: true, doorSwing: -1 });
  addPartitionWall(g, cols, { axis: 'z', pos: -4.4, start: -22.0, end: -12.2, y0: Y, height: H, mat: A.wallCreamLight });
  const pl503C = createRoomNumberPlaque('503C', 'PRESIDENTIAL SUITE III', A); pl503C.position.set(1.4, Y + 1.85, -12.08); g.add(pl503C);
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+z', wallCoord: -21.90, centerAlong: -0.2, floorY: Y, width: 2.05, length: 2.10, style: 'ivoryGrid' });
  const tv503C = createCastleTVAndMinibar(A); tv503C.position.set(-0.2, Y, -12.48); g.add(tv503C);
  addPartitionWall(g, cols, { axis: 'z', pos: -1.6, start: -15.4, end: -12.2, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: -13.8, doorWidth: 1.05, frameMat: A.darkWalnut, doorLabel: '503C Bathroom', doorSwing: -1 });
  addPartitionWall(g, cols, { axis: 'x', pos: -15.4, start: -4.4, end: -1.6, y0: Y, height: H, mat: A.wallCreamLight });
  addEnclosedBathroom(g, cols, A, { x0: -4.3, x1: -1.7, z0: -15.3, z1: -12.3, y0: Y, H, mode: 'shower' });

  // 5) SUITE 503D — PRESIDENTIAL FAMILY SUITE IV (lx ∈ [-12.8, -4.4], lz ∈ [-22.0, -12.2])
  addPartitionWall(g, cols, { axis: 'x', pos: -12.2, start: -12.8, end: -4.4, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: -8.4, doorWidth: 1.6, frameMat: A.darkWalnut, doorLabel: 'Suite 503D · Presidential IV', doorRfid: true, doorSwing: -1 });
  const pl503D = createRoomNumberPlaque('503D', 'PRESIDENTIAL SUITE IV', A); pl503D.position.set(-7.0, Y + 1.85, -12.08); g.add(pl503D);
  placeAlignedHotelBed(g, hero, cols, A, tripoMgr, { facing: '+z', wallCoord: -21.90, centerAlong: -8.6, floorY: Y, width: 2.08, length: 2.10, style: 'presidential' });
  const dk503D = createCastleWorkDesk(A, { darkWood: true, tanChair: true }); dk503D.position.set(-5.4, Y, -16.8); dk503D.rotation.y = -Math.PI * 0.5; g.add(dk503D);
  addPartitionWall(g, cols, { axis: 'z', pos: -9.8, start: -15.4, end: -12.2, y0: Y, height: H, mat: A.wallCreamLight, doorCenter: -13.8, doorWidth: 1.05, frameMat: A.darkWalnut, doorLabel: '503D Bathroom', doorSwing: -1 });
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
  const vm = getCastleVerticalMats();
  const { poolTurqLed, glowEmber, bottles, ringCoral, ringWhite } = getExtraLuxuryMats();

  // Glass Infinity Balustrade around Right Main Pool Deck (24.40m) w/ Brushed-Gold Posts & Warm Under-Rail LED!
  box(exteriorShellG, [15.0, 1.12, 0.07], [5.7, RY + 0.56, Z_FRONT - 0.14], A.clearGlass, { castShadow: false });
  rodBetween(exteriorShellG, [-1.8, RY + 1.12, Z_FRONT - 0.14], [13.1, RY + 1.12, Z_FRONT - 0.14], 0.032, vm.antiqueGold, 8);
  box(roofDetailG, [14.7, 0.022, 0.024], [5.65, RY + 1.07, Z_FRONT - 0.18], A.warmCove, { castShadow: false });
  for (let bx = -1.7; bx <= 13.05; bx += 2.95) box(exteriorShellG, [0.05, 1.12, 0.09], [bx, RY + 0.56, Z_FRONT - 0.14], vm.darkBronzeFrame);
  box(exteriorShellG, [0.07, 1.12, 29.6], [13.05, RY + 0.56, -7.4], A.clearGlass, { castShadow: false });
  rodBetween(exteriorShellG, [13.05, RY + 1.12, Z_BACK + 0.2], [13.05, RY + 1.12, Z_FRONT - 0.14], 0.032, vm.antiqueGold, 8);
  box(roofDetailG, [0.024, 0.022, 29.0], [13.00, RY + 1.07, -7.4], A.warmCove, { castShadow: false });
  for (let bz = Z_BACK + 0.4; bz <= Z_FRONT - 0.2; bz += 3.6) box(exteriorShellG, [0.09, 1.12, 0.05], [13.05, RY + 0.56, bz], vm.darkBronzeFrame);
  box(exteriorShellG, [15.0, 1.12, 0.07], [5.7, RY + 0.56, Z_BACK + 0.14], A.clearGlass, { castShadow: false });
  rodBetween(exteriorShellG, [-1.8, RY + 1.12, Z_BACK + 0.14], [13.1, RY + 1.12, Z_BACK + 0.14], 0.032, vm.antiqueGold, 8);
  // Architectural Gold Cornice & Illuminated Tropical Hedge Planter dressing up the Elevator/Stair Penthouse flank!
  const { hedgeLush: rfHedge } = getExtraLuxuryMats();
  box(roofDetailG, [7.2, 0.06, 0.12], [1.95, RY + 3.28, -4.68], vm.antiqueGold, { castShadow: false });
  box(roofDetailG, [7.0, 0.036, 0.04], [1.95, RY + 3.20, -4.70], A.warmCove, { castShadow: false });
  box(roofDetailG, [0.58, 0.44, 4.2], [-1.52, RY + 0.22, -7.2], vm.emperadorMarble);
  box(roofDetailG, [0.62, 0.035, 4.24], [-1.52, RY + 0.45, -7.2], vm.antiqueGold);
  box(roofDetailG, [0.42, 0.46, 3.95], [-1.52, RY + 0.68, -7.2], rfHedge, { castShadow: false });

  // Recessed Dark-Teal Glass Mosaic Basin + Submerged Corner Steps + 4 Raised Coping Walls + Gold Trim & Underwater Turquoise LED!
  box(exteriorShellG, [poolW + 0.8, 0.12, poolD + 0.8], [poolCX, RY + 0.06, poolCZ], mats.poolMosaic);
  box(exteriorShellG, [1.85, 0.12, 1.35], [poolCX - poolW * 0.5 + 0.96, RY + 0.18, poolCZ + poolD * 0.5 - 0.70], mats.poolMosaic);
  box(exteriorShellG, [1.20, 0.24, 0.88], [poolCX - poolW * 0.5 + 0.64, RY + 0.24, poolCZ + poolD * 0.5 - 0.46], mats.poolMosaic);
  box(exteriorShellG, [poolW + 0.8, 0.44, 0.44], [poolCX, RY + 0.22, poolCZ - poolD * 0.5 - 0.18], mats.poolMosaic);
  box(exteriorShellG, [poolW + 0.8, 0.44, 0.44], [poolCX, RY + 0.22, poolCZ + poolD * 0.5 + 0.18], mats.poolMosaic);
  box(exteriorShellG, [0.44, 0.44, poolD + 0.04], [poolCX - poolW * 0.5 - 0.18, RY + 0.22, poolCZ], mats.poolMosaic);
  box(exteriorShellG, [0.44, 0.44, poolD + 0.04], [poolCX + poolW * 0.5 + 0.18, RY + 0.22, poolCZ], mats.poolMosaic);
  // Crema-Marfil coping slabs w/ antique-gold edge lip around pool rim
  box(roofDetailG, [poolW + 0.88, 0.04, 0.48], [poolCX, RY + 0.455, poolCZ - poolD * 0.5 - 0.18], vm.creamMarbleTread);
  box(roofDetailG, [poolW + 0.88, 0.04, 0.48], [poolCX, RY + 0.455, poolCZ + poolD * 0.5 + 0.18], vm.creamMarbleTread);
  box(roofDetailG, [0.48, 0.04, poolD - 0.04], [poolCX - poolW * 0.5 - 0.18, RY + 0.455, poolCZ], vm.creamMarbleTread);
  box(roofDetailG, [0.48, 0.04, poolD - 0.04], [poolCX + poolW * 0.5 + 0.18, RY + 0.455, poolCZ], vm.creamMarbleTread);
  // Continuous underwater glowing turquoise perimeter LED strip along all 4 inner walls!
  box(roofDetailG, [poolW - 0.06, 0.055, 0.045], [poolCX, RY + 0.30, poolCZ - poolD * 0.5 + 0.06], poolTurqLed, { castShadow: false });
  box(roofDetailG, [poolW - 0.06, 0.055, 0.045], [poolCX, RY + 0.30, poolCZ + poolD * 0.5 - 0.06], poolTurqLed, { castShadow: false });
  box(roofDetailG, [0.045, 0.055, poolD - 0.08], [poolCX - poolW * 0.5 + 0.06, RY + 0.30, poolCZ], poolTurqLed, { castShadow: false });
  box(roofDetailG, [0.045, 0.055, poolD - 0.08], [poolCX + poolW * 0.5 - 0.06, RY + 0.30, poolCZ], poolTurqLed, { castShadow: false });
  // 2 Tasteful Resort Floating Pool Rings + Floating Woven Resort Breakfast Tray!
  for (const [rx, rz, rMat] of [[poolCX - 1.15, poolCZ - 0.65, ringCoral], [poolCX + 1.05, poolCZ + 1.15, ringWhite]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.105, 10, 22), rMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.set(rx, RY + 0.38, rz);
    roofDetailG.add(ring);
  }
  cylinder(roofDetailG, 0.30, 0.26, 0.045, [poolCX - 0.08, RY + 0.375, poolCZ + 0.35], A.darkWalnut, 16);
  cylinder(roofDetailG, 0.27, 0.27, 0.012, [poolCX - 0.08, RY + 0.402, poolCZ + 0.35], vm.antiqueGold, 16);
  cylinder(roofDetailG, 0.045, 0.038, 0.055, [poolCX - 0.16, RY + 0.432, poolCZ + 0.32], A.porcelain, 10);
  cylinder(roofDetailG, 0.032, 0.026, 0.095, [poolCX - 0.01, RY + 0.452, poolCZ + 0.41], A.amberBarGlow, 8);
  const fltFlower = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), ringCoral);
  fltFlower.position.set(poolCX + 0.06, RY + 0.432, poolCZ + 0.27);
  roofDetailG.add(fltFlower);

  // Turf & Marble Pool Deck Surrounds + Warm Architectural Lantern Bollards + Towel Cabana Stand!
  box(roofDetailG, [10.4, 0.03, 2.2], [7.8, RY + 0.02, -1.6], A.turfMat, { castShadow: false });
  box(roofDetailG, [1.8, 0.03, 6.2], [2.2, RY + 0.02, 2.4], A.turfMat, { castShadow: false });
  box(roofDetailG, [5.4, 0.03, 12.2], [-0.2, RY + 0.015, 0.6], A.creamMarbleFloor, { castShadow: false });
  for (const [bx, bz] of [[-1.35, 1.8], [-1.35, -3.4], [2.15, -0.45], [2.15, 5.15], [12.35, -1.75], [12.35, 4.95]]) {
    addRooftopLanternBollard(roofDetailG, bx, RY + 0.02, bz, vm);
  }
  // Open-sided Teak & Antique-Gold Poolside Towel Stand tucked beside pergola edge (keeps Sunset Bar -> Pool sightline 100% open!)
  const twX = 2.65, twZ = -1.78;
  for (const [dx, dz] of [[-0.26, -0.40], [0.26, -0.40], [-0.26, 0.40], [0.26, 0.40]]) {
    box(roofDetailG, [0.055, 1.18, 0.055], [twX + dx, RY + 0.59, twZ + dz], vm.darkBronzeFrame);
  }
  pushCol(rfCols, twX - 0.32, twX + 0.32, twZ - 0.46, twZ + 0.46);
  box(roofDetailG, [0.60, 0.04, 0.90], [twX, RY + 1.20, twZ], vm.antiqueGold);
  for (const sy of [0.30, 0.64, 0.96]) {
    box(roofDetailG, [0.54, 0.03, 0.84], [twX, RY + sy - 0.08, twZ], A.darkWalnut);
    for (let t = 0; t < 3; t++) {
      const tw = cylinder(roofDetailG, 0.075, 0.075, 0.44, [twX, RY + sy, twZ - 0.24 + t * 0.24], t === 1 ? A.royalBlueVelvet : A.porcelain, 10);
      tw.rotation.z = Math.PI * 0.5;
    }
  }

  // 3-Spout Dark-Teal Mosaic Waterfall Wall w/ Foaming Curtains, Gold Crown & Backlit TERRACE-9 Sign!
  const wfX = poolCX + poolW * 0.5 + 0.18;
  solidBox(exteriorShellG, rfCols, [0.46, 2.44, 4.8], [wfX, RY + 1.22, poolCZ], mats.poolMosaic);
  box(roofDetailG, [0.58, 0.10, 4.94], [wfX, RY + 2.49, poolCZ], vm.emperadorMarble, { uvScale: 1.0 });
  box(roofDetailG, [0.62, 0.036, 4.98], [wfX, RY + 2.55, poolCZ], vm.antiqueGold, { castShadow: false });
  box(roofDetailG, [0.04, 0.04, 4.66], [wfX - 0.25, RY + 2.42, poolCZ], A.warmCove, { castShadow: false });
  addBacklitGoldBanner(roofDetailG, 3.65, 0.48, wfX - 0.24, RY + 2.13, poolCZ, -Math.PI * 0.5, 'TERRACE-9', 'ROOFTOP POOL & SKY LOUNGE', vm, { emissiveIntensity: 0.92 });
  addArtDecoWallTorch(roofDetailG, wfX - 0.24, RY + 1.38, poolCZ - 2.08, vm, -Math.PI * 0.5, 0.95);
  addArtDecoWallTorch(roofDetailG, wfX - 0.24, RY + 1.38, poolCZ + 2.08, vm, -Math.PI * 0.5, 0.95);
  const foamRingMat = new THREE.MeshStandardMaterial({
    color: 0xf0fdff, emissive: 0x7dd3fc, emissiveIntensity: 0.55, transparent: true, opacity: 0.76, roughness: 0.22,
  });
  for (const dz of [-1.35, 0.0, 1.35]) {
    box(roofDetailG, [0.26, 0.10, 0.56], [wfX - 0.28, RY + 1.72, poolCZ + dz], A.blackMetal);
    box(roofDetailG, [0.05, 1.36, 0.46], [wfX - 0.42, RY + 1.04, poolCZ + dz], mats.poolWaterfallGlow, { castShadow: false });
    box(roofDetailG, [0.02, 1.32, 0.32], [wfX - 0.45, RY + 1.04, poolCZ + dz], foamRingMat, { castShadow: false });
    const splash = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.38, 16), foamRingMat);
    splash.rotation.x = -Math.PI * 0.5;
    splash.position.set(wfX - 0.48, RY + 0.375, poolCZ + dz);
    roofDetailG.add(splash);
    cylinder(roofDetailG, 0.11, 0.13, 0.04, [wfX - 0.52, RY + 0.15, poolCZ + dz], poolTurqLed, 10);
  }

  for (const lz of [poolCZ + poolD * 0.5 - 0.55, poolCZ + poolD * 0.5 - 0.05]) {
    cylinder(roofDetailG, 0.022, 0.022, 0.92, [poolCX - 2.0, RY + 0.72, lz], A.chrome, 8);
    rodBetween(roofDetailG, [poolCX - 2.0, RY + 1.16, lz], [poolCX - 2.45, RY + 1.16, lz], 0.022, A.chrome, 8);
    cylinder(roofDetailG, 0.022, 0.022, 0.76, [poolCX - 2.45, RY + 0.78, lz], A.chrome, 8);
  }

  // Open Dark-Bronze & Gold Pergola + 4 Sun Loungers w/ Rolled Blue Towels + Catenary Edison Lights!
  for (const px of [3.8, 7.6, 11.8]) {
    box(roofDetailG, [0.16, 2.75, 0.16], [px, RY + 1.375, -2.5], A.bronzeMetal);
    box(roofDetailG, [0.22, 0.08, 0.22], [px, RY + 0.04, -2.5], vm.antiqueGold);
  }
  box(roofDetailG, [8.4, 0.16, 0.16], [7.8, RY + 2.75, -2.5], A.bronzeMetal);
  box(roofDetailG, [8.1, 0.036, 0.04], [7.8, RY + 2.66, -2.41], A.warmCove, { castShadow: false });
  for (let b = 0; b < 10; b++) box(roofDetailG, [0.08, 0.12, 1.65], [3.9 + b * 0.88, RY + 2.82, -1.95], A.bronzeMetal);
  for (let i = 0; i < 4; i++) {
    const lounger = createPoolSunLounger(A);
    lounger.position.set(4.5 + i * 2.35, RY, -1.55);
    roofDetailG.add(lounger);
    pushCol(rfCols, 4.1 + i * 2.35, 4.9 + i * 2.35, -2.4, -0.7);
  }
  // 2 Luxury Cream & Antique-Gold Resort Patio Umbrellas + Teak Cocktail Side Tables between loungers!
  for (const ux of [5.68, 10.38]) {
    addResortPatioUmbrella(roofDetailG, ux, RY + 0.02, -1.85, vm, { radius: 1.38, height: 2.38 });
    cylinder(roofDetailG, 0.24, 0.24, 0.036, [ux, RY + 0.44, -1.18], A.darkWalnut, 14);
    cylinder(roofDetailG, 0.03, 0.06, 0.42, [ux, RY + 0.22, -1.18], vm.antiqueGold, 8);
    cylinder(roofDetailG, 0.028, 0.020, 0.10, [ux - 0.06, RY + 0.51, -1.18], ringCoral, 8);
    cylinder(roofDetailG, 0.028, 0.020, 0.10, [ux + 0.06, RY + 0.51, -1.16], poolTurqLed, 8);
  }

  // 360° BACKLIT AMBER-ONYX & DARK EMPERADOR "SUNSET PAVILION BAR" + OVERHEAD PERGOLA + 4 BARSTOOLS!
  const barX = 0.0, barZ = 6.15, barW = 3.80, barD = 0.92;
  solidBox(roofDetailG, rfCols, [barW, 1.08, barD], [barX, RY + 0.54, barZ], vm.emperadorMarble, { uvScale: 1.0 });
  // Backlit amber-onyx horizontal glowing strips on ALL FOUR SIDES (zero dark unlit back/sides!)
  for (let s = 0; s < 4; s++) {
    const sy = RY + 0.24 + s * 0.21;
    box(roofDetailG, [barW - 0.18, 0.068, 0.036], [barX, sy, barZ - barD * 0.5 - 0.01], A.amberBarGlow, { castShadow: false });
    box(roofDetailG, [barW - 0.18, 0.068, 0.036], [barX, sy, barZ + barD * 0.5 + 0.01], A.amberBarGlow, { castShadow: false });
    box(roofDetailG, [0.036, 0.068, barD - 0.14], [barX - barW * 0.5 - 0.01, sy, barZ], A.amberBarGlow, { castShadow: false });
    box(roofDetailG, [0.036, 0.068, barD - 0.14], [barX + barW * 0.5 + 0.01, sy, barZ], A.amberBarGlow, { castShadow: false });
  }
  // Antique-gold corner pilasters + overhanging Crema-Marfil marble bar counter + wraparound brass footrest rail
  for (const [dx, dz] of [[-barW * 0.5, -barD * 0.5], [barW * 0.5, -barD * 0.5], [-barW * 0.5, barD * 0.5], [barW * 0.5, barD * 0.5]]) {
    box(roofDetailG, [0.08, 1.08, 0.08], [barX + dx, RY + 0.54, barZ + dz], vm.antiqueGold);
  }
  box(roofDetailG, [barW + 0.24, 0.07, barD + 0.24], [barX, RY + 1.115, barZ], vm.creamMarbleTread, { uvScale: 1.0 });
  box(roofDetailG, [barW + 0.28, 0.025, barD + 0.28], [barX, RY + 1.072, barZ], vm.antiqueGold, { castShadow: false });
  rodBetween(roofDetailG, [barX - barW * 0.48, RY + 0.18, barZ - barD * 0.5 - 0.16], [barX + barW * 0.48, RY + 0.18, barZ - barD * 0.5 - 0.16], 0.018, vm.antiqueGold, 8);
  // Tiered backlit mocktail bottle riser, sparkling glassware & 2 cordless brass bar lamps
  box(roofDetailG, [2.1, 0.14, 0.22], [barX, RY + 1.22, barZ + 0.22], vm.darkBronzeFrame);
  box(roofDetailG, [2.02, 0.024, 0.18], [barX, RY + 1.30, barZ + 0.22], A.amberBarGlow, { castShadow: false });
  for (let b = 0; b < 8; b++) {
    const bh = 0.24 + (b % 3) * 0.048;
    addLuxuryBottle(roofDetailG, barX - 0.88 + b * 0.25, RY + 1.31, barZ + 0.22, bh, bottles[b % bottles.length], vm);
  }
  for (const gx of [-0.95, -0.35, 0.45, 1.05]) {
    cylinder(roofDetailG, 0.036, 0.026, 0.11, [barX + gx, RY + 1.205, barZ - 0.22], A.clearGlass, 8);
  }
  addBrassTableLamp(roofDetailG, barX - 1.55, RY + 1.15, barZ - 0.12, vm, 1.05);
  addBrassTableLamp(roofDetailG, barX + 1.55, RY + 1.15, barZ - 0.12, vm, 1.05);
  // 4 Cushioned Bronze & Antique-Gold Barstools facing the bar
  for (const sx of [-1.20, -0.40, 0.40, 1.20]) {
    const sz = barZ - barD * 0.5 - 0.44;
    cylinder(roofDetailG, 0.18, 0.19, 0.024, [barX + sx, RY + 0.012, sz], vm.antiqueGold, 12);
    cylinder(roofDetailG, 0.026, 0.032, 0.72, [barX + sx, RY + 0.37, sz], vm.darkBronzeFrame, 10);
    cylinder(roofDetailG, 0.19, 0.18, 0.08, [barX + sx, RY + 0.76, sz], A.caramelLeather, 14);
    box(roofDetailG, [0.32, 0.14, 0.045], [barX + sx, RY + 0.88, sz - 0.15], A.caramelLeather);
  }
  // Overhead Dark-Bronze Louvered Canopy Pergola + Post LED Grooves + Stemware Rack + SUNSET BAR Fascia!
  const barH = 2.74;
  for (const [px, pz] of [[-1.96, barZ - 0.52], [1.96, barZ - 0.52], [-1.96, barZ + 0.52], [1.96, barZ + 0.52]]) {
    box(roofDetailG, [0.11, barH, 0.11], [barX + px, RY + barH * 0.5, pz], vm.darkBronzeFrame);
    box(roofDetailG, [0.024, barH - 0.25, 0.024], [barX + px * 0.96, RY + barH * 0.5, pz + (pz > barZ ? -0.05 : 0.05)], A.amberBarGlow, { castShadow: false });
    box(roofDetailG, [0.15, 0.06, 0.15], [barX + px, RY + 0.03, pz], vm.antiqueGold);
  }
  box(roofDetailG, [4.28, 0.18, 1.40], [barX, RY + barH + 0.05, barZ], vm.darkBronzeFrame);
  // 11 Architectural timber-bronze louver rafters cleanly crowning the roof behind the SUNSET BAR fascia!
  for (let rf = 0; rf < 11; rf++) {
    box(roofDetailG, [0.08, 0.08, 1.32], [barX - 2.0 + rf * 0.40, RY + barH + 0.21, barZ], A.bronzeMetal);
  }
  box(roofDetailG, [4.32, 0.036, 1.44], [barX, RY + barH + 0.15, barZ], vm.antiqueGold, { castShadow: false });
  // Suspended overhead brushed-gold stemware rack under canopy
  box(roofDetailG, [2.2, 0.022, 0.36], [barX, RY + barH - 0.28, barZ], vm.antiqueGold, { castShadow: false });
  for (const rx of [-1.02, 1.02]) cylinder(roofDetailG, 0.010, 0.010, 0.26, [barX + rx, RY + barH - 0.15, barZ], vm.darkBronzeFrame, 6);
  for (let sg = 0; sg < 6; sg++) {
    cylinder(roofDetailG, 0.028, 0.012, 0.09, [barX - 0.80 + sg * 0.32, RY + barH - 0.34, barZ], A.clearGlass, 8);
  }
  box(roofDetailG, [3.92, 0.036, 0.04], [barX, RY + barH - 0.04, barZ - 0.56], A.warmCove, { castShadow: false });
  box(roofDetailG, [3.92, 0.036, 0.04], [barX, RY + barH - 0.04, barZ + 0.56], A.warmCove, { castShadow: false });
  addBacklitGoldBanner(roofDetailG, 3.05, 0.40, barX, RY + barH + 0.04, barZ - 0.75, Math.PI, 'SUNSET BAR', 'CRAFT MOCKTAILS & LOUNGE', vm, { emissiveIntensity: 0.90 });
  addBacklitGoldBanner(roofDetailG, 3.05, 0.40, barX, RY + barH + 0.04, barZ + 0.75, 0, 'SUNSET BAR', 'TERRACE-9 SKY LOUNGE', vm, { emissiveIntensity: 0.90 });
  for (const dx of [-1.15, 0.0, 1.15]) addHangingBrassPendant(roofDetailG, barX + dx, RY + barH - 0.03, barZ, 0.62, vm, 0.095);

  // Draped Catenary 2200K Edison Festoon String Lights spanning Pool Pergola, Sunset Bar & Waterfall!
  addEdisonFestoonString(roofDetailG, [3.8, RY + 2.66, -2.5], [11.8, RY + 2.66, -2.5], 0.28, 9, vm);
  addEdisonFestoonString(roofDetailG, [3.8, RY + 2.66, -2.5], [1.96, RY + barH, barZ - 0.52], 0.46, 9, vm);
  addEdisonFestoonString(roofDetailG, [3.8, RY + 2.66, -2.5], [-1.96, RY + barH, barZ - 0.52], 0.52, 10, vm);
  addEdisonFestoonString(roofDetailG, [7.6, RY + 2.66, -2.5], [1.96, RY + barH, barZ - 0.52], 0.54, 10, vm);
  addEdisonFestoonString(roofDetailG, [11.8, RY + 2.66, -2.5], [wfX - 0.1, RY + 2.52, poolCZ + 2.1], 0.40, 8, vm);

  for (const [tx, tz] of [[0.4, 2.6], [0.2, -0.8], [0.6, -11.5]]) {
    const ds = createTerraceRattanDiningSet(A);
    ds.position.set(tx, RY, tz);
    roofDetailG.add(ds);
    addBrassTableLamp(roofDetailG, tx, RY + 0.76, tz, vm, 0.85);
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
  box(exteriorShellG, [gymW + 0.56, 0.04, gymD + 0.60], [gymCX, RY + gymH + 0.35, gymCZ], vm.antiqueGold, { castShadow: false });
  box(roofDetailG, [gymW + 0.2, 0.04, 0.04], [gymCX, RY + gymH - 0.01, gymZ1 + 0.24], A.warmCove, { castShadow: false });
  addBacklitGoldBanner(roofDetailG, 4.4, 0.42, gymCX + 0.5, RY + gymH + 0.18, gymZ1 + 0.29, 0, 'CASTLE FITNESS', 'PANORAMIC GYM · OPEN 24/7', vm, { emissiveIntensity: 0.88 });
  solidBox(exteriorShellG, rfCols, [gymW, gymH, 0.22], [gymCX, RY + gymH * 0.5, gymZ0 + 0.11], mats.terracottaPavilion);
  solidBox(exteriorShellG, rfCols, [0.22, gymH, gymD], [gymX1 - 0.11, RY + gymH * 0.5, gymCZ], mats.terracottaPavilion);
  solidBox(exteriorShellG, rfCols, [0.22, gymH, gymD], [gymX0 + 0.11, RY + gymH * 0.5, gymCZ], mats.terracottaPavilion);
  // Front panoramic glass wall facing Terrace-9 Pool w/ architectural dark-bronze mullions & gold entry trim (wide open entry at lx ∈ [4.6, 6.6]!)
  solidBox(exteriorShellG, rfCols, [0.8, gymH, 0.08], [4.2, RY + gymH * 0.5, gymZ1], A.clearGlass, { castShadow: false });
  solidBox(exteriorShellG, rfCols, [6.2, gymH, 0.08], [9.7, RY + gymH * 0.5, gymZ1], A.clearGlass, { castShadow: false });
  box(exteriorShellG, [2.2, 0.65, 0.10], [5.6, RY + gymH - 0.32, gymZ1], A.clearGlass, { castShadow: false });
  for (const mx of [3.85, 4.60, 6.60, 8.20, 9.80, 11.30, 12.74]) {
    box(roofDetailG, [0.065, gymH, 0.12], [mx, RY + gymH * 0.5, gymZ1], vm.darkBronzeFrame);
  }
  box(roofDetailG, [2.12, 0.06, 0.14], [5.6, RY + gymH - 0.65, gymZ1], vm.antiqueGold);
  box(roofDetailG, [6.2, 0.05, 0.11], [9.7, RY + gymH - 0.65, gymZ1], vm.darkBronzeFrame);
  if (_castleDoorSystem) {
    _castleDoorSystem.addSlidingGlassDoor({
      parent: rfG,
      x: 5.60,
      y: RY,
      z: gymZ1,
      width: 1.94,
      height: gymH - 0.68,
      axis: 'x',
      label: 'Castle Fitness Centre',
      autoOpen: true,
      triggerDist: 2.75,
      frameMat: vm.darkBronzeFrame,
      glassMat: A.clearGlass,
      trimMat: vm.antiqueGold,
    });
  }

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
  addPartitionWall(rfG, rfCols, { axis: 'x', pos: -14.2, start: -1.6, end: 3.4, y0: RY, height: 3.1, mat: mats.terracottaPavilion, doorCenter: 0.9, doorWidth: 1.5, frameMat: A.darkWalnut, doorLabel: 'Pool Changing & Showers', doorSwing: -1 });
  addPartitionWall(rfG, rfCols, { axis: 'z', pos: -1.6, start: -21.8, end: -14.2, y0: RY, height: 3.1, mat: mats.terracottaPavilion });
  addPartitionWall(rfG, rfCols, { axis: 'z', pos: 3.4, start: -21.8, end: -14.2, y0: RY, height: 3.1, mat: mats.terracottaPavilion });
  addPartitionWall(rfG, rfCols, { axis: 'x', pos: -21.8, start: -1.6, end: 3.4, y0: RY, height: 3.1, mat: mats.terracottaPavilion });
  box(exteriorShellG, [5.3, 0.28, 7.9], [0.9, RY + 3.24, -18.0], mats.terracottaPavilion);
  addPublicRestroomBlock(rfG, rfCols, A, { x0: -1.5, x1: 3.3, z0: -21.7, z1: -14.3, y0: RY, H: 3.1, title: 'POOL CHANGING & SHOWERS' });

  // --- STEP-DOWN WIDE ARCHITECTURAL CONCRETE & BLACK-GALAXY STAIR TO LOWER LEFT ROOFTOP BBQ DECK (21.80m!) ---
  buildCastleRooftopConnectingStair(exteriorShellG, mats, LEFT_ROOF_Y, RY);

  // Lower Left Rooftop BBQ & Event Terrace (21.80m, lx ∈ [-12.8, -2.0], lz ∈ [-22.0, +7.2])
  box(roofDetailG, [9.8, 0.03, 27.6], [-7.8, LEFT_ROOF_Y + 0.02, -7.4], A.turfMat, { castShadow: false });
  box(roofDetailG, [7.6, 0.04, 24.4], [-7.8, LEFT_ROOF_Y + 0.03, -7.4], A.creamMarbleFloor, { castShadow: false });
  // Canopied 360° Backlit Live Charcoal BBQ Grill Pavilion at rear!
  const bbqX = -7.8, bbqZ = -20.2, bbqH = 2.86;
  solidBox(roofDetailG, rfCols, [4.8, 1.06, 1.04], [bbqX, LEFT_ROOF_Y + 0.53, bbqZ], vm.emperadorMarble, { uvScale: 1.0 });
  for (let s = 0; s < 3; s++) {
    const sy = LEFT_ROOF_Y + 0.28 + s * 0.25;
    box(roofDetailG, [4.56, 0.065, 0.036], [bbqX, sy, bbqZ + 0.53], A.amberBarGlow, { castShadow: false });
    box(roofDetailG, [0.036, 0.065, 0.90], [bbqX - 2.41, sy, bbqZ], A.amberBarGlow, { castShadow: false });
    box(roofDetailG, [0.036, 0.065, 0.90], [bbqX + 2.41, sy, bbqZ], A.amberBarGlow, { castShadow: false });
  }
  box(roofDetailG, [5.0, 0.065, 1.18], [bbqX, LEFT_ROOF_Y + 1.09, bbqZ], A.blackGranite);
  box(roofDetailG, [5.04, 0.024, 1.22], [bbqX, LEFT_ROOF_Y + 1.05, bbqZ], vm.antiqueGold, { castShadow: false });
  // Glowing live red-orange charcoal ember bed + cast-iron grill grates + brushed stainless exhaust hood
  box(roofDetailG, [2.35, 0.07, 0.64], [bbqX, LEFT_ROOF_Y + 1.135, bbqZ], glowEmber, { castShadow: false });
  for (let r = 0; r < 15; r++) {
    box(roofDetailG, [0.024, 0.025, 0.66], [bbqX - 1.12 + r * 0.16, LEFT_ROOF_Y + 1.18, bbqZ], A.blackMetal);
  }
  for (const [px, pz] of [[-2.52, bbqZ - 0.72], [2.52, bbqZ - 0.72], [-2.52, bbqZ + 0.72], [2.52, bbqZ + 0.72]]) {
    box(roofDetailG, [0.12, bbqH, 0.12], [bbqX + px, LEFT_ROOF_Y + bbqH * 0.5, pz], vm.darkBronzeFrame);
    box(roofDetailG, [0.16, 0.06, 0.16], [bbqX + px, LEFT_ROOF_Y + 0.03, pz], vm.antiqueGold);
  }
  box(roofDetailG, [5.38, 0.20, 1.78], [bbqX, LEFT_ROOF_Y + bbqH + 0.08, bbqZ], vm.darkBronzeFrame);
  box(roofDetailG, [5.42, 0.036, 1.82], [bbqX, LEFT_ROOF_Y + bbqH + 0.19, bbqZ], vm.antiqueGold, { castShadow: false });
  box(roofDetailG, [2.65, 0.42, 0.88], [bbqX, LEFT_ROOF_Y + bbqH - 0.28, bbqZ], A.chrome);
  box(roofDetailG, [2.45, 0.04, 0.06], [bbqX, LEFT_ROOF_Y + bbqH - 0.48, bbqZ + 0.30], A.warmCove, { castShadow: false });
  addBacklitGoldBanner(roofDetailG, 4.1, 0.44, bbqX, LEFT_ROOF_Y + bbqH + 0.08, bbqZ + 0.90, 0, 'LIVE CHARCOAL BBQ', 'TERRACE-9 GRILL STATION', vm, { emissiveIntensity: 0.92 });
  // Zigzag Draped Catenary 2200K Edison Festoon String Lights + Lantern Bollards across entire Lower BBQ Deck!
  const poleY = LEFT_ROOF_Y + 2.85;
  for (const px of [-12.0, -3.6]) {
    for (const pz of [4.8, -5.4, -15.4]) {
      cylinder(roofDetailG, 0.042, 0.052, 2.85, [px, LEFT_ROOF_Y + 1.425, pz], vm.darkBronzeFrame, 8);
      cylinder(roofDetailG, 0.08, 0.09, 0.06, [px, LEFT_ROOF_Y + 0.03, pz], vm.antiqueGold, 8);
      addRooftopLanternBollard(roofDetailG, px + (px < -7 ? 0.55 : -0.55), LEFT_ROOF_Y + 0.04, pz, vm);
    }
  }
  addEdisonFestoonString(roofDetailG, [-12.0, poleY, 4.8], [-3.6, poleY, 4.8], 0.38, 8, vm);
  addEdisonFestoonString(roofDetailG, [-12.0, poleY, 4.8], [-3.6, poleY, -5.4], 0.48, 10, vm);
  addEdisonFestoonString(roofDetailG, [-3.6, poleY, -5.4], [-12.0, poleY, -5.4], 0.38, 8, vm);
  addEdisonFestoonString(roofDetailG, [-12.0, poleY, -5.4], [-3.6, poleY, -15.4], 0.48, 10, vm);
  addEdisonFestoonString(roofDetailG, [-3.6, poleY, -15.4], [-12.0, poleY, -15.4], 0.38, 8, vm);
  // 2 Intimate Glowing Rooftop Fire-Pit Lounge Bowls down the center spine of the Lower BBQ Terrace!
  addRooftopFirePit(roofDetailG, rfCols, -7.8, LEFT_ROOF_Y + 0.04, 0.6, vm);
  addRooftopFirePit(roofDetailG, rfCols, -7.8, LEFT_ROOF_Y + 0.04, -6.0, vm);
  // Illuminated Lush Tropical Perimeter Hedge Planters framing outer left sky terrace edge!
  for (const hz of [3.2, -2.4, -8.0, -13.6]) {
    box(roofDetailG, [0.56, 0.42, 4.4], [-12.50, LEFT_ROOF_Y + 0.22, hz], vm.emperadorMarble);
    box(roofDetailG, [0.60, 0.032, 4.44], [-12.50, LEFT_ROOF_Y + 0.44, hz], vm.antiqueGold, { castShadow: false });
    box(roofDetailG, [0.03, 0.028, 4.2], [-12.21, LEFT_ROOF_Y + 0.36, hz], A.amberBarGlow, { castShadow: false });
    box(roofDetailG, [0.40, 0.46, 4.18], [-12.50, LEFT_ROOF_Y + 0.68, hz], rfHedge, { castShadow: false });
  }
  for (const [tx, tz] of [[-9.8, 3.6], [-6.0, 3.6], [-9.8, -2.4], [-6.0, -2.4], [-9.8, -9.6], [-6.0, -9.6], [-7.8, -15.6]]) {
    const ds = createTerraceRattanDiningSet(A);
    ds.position.set(tx, LEFT_ROOF_Y + 0.04, tz);
    roofDetailG.add(ds);
    addBrassTableLamp(roofDetailG, tx, LEFT_ROOF_Y + 0.80, tz, vm, 0.85);
  }
}
