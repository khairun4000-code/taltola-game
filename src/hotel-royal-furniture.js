import * as THREE from 'three';
import { box, cylinder } from './scene-utils.js';
import { attachDerivedPBRMaps } from './aaa-shaders.js';

let _phys = null;
export function setActiveHotelRoyalPhysics(p) {
  _phys = p || null;
}

/**
 * HOTEL ROYAL INTERNATIONAL, KHULNA — AAA PHOTOREALISTIC 3D INTERIOR & FURNITURE KIT (v4)
 *
 * Authored 1:1 from real interior photographs of Hotel Royal International Ltd.
 * (A-33 KDA Avenue, Royal Mor, Khulna · hotelroyalintl.com.bd):
 *  - True 3D sinusoidal wave grommet curtains, catenary drooping banquet canopy swags,
 *    and multi-frond arched Areca palm / Ficus indoor planters (zero primitive plank props!).
 *  - Sapphire Restaurant 2-layer tablecloths with overhanging 45°-rotated triangular corner
 *    flaps, porcelain dinnerware, silverware, crystal tumblers, and upright folded napkins.
 *  - Couple ("Modhumoti") & Twin ("Bhairab") beds with draped sheet skirts, stitched bolster
 *    (কোলবালিশ), warm sconce wall-wash halos, chrome-leg nightstand, and slate-blue floral rug.
 *  - Enclosed en-suite bathrooms with concave porcelain sink basin, striped marble vanity,
 *    mirrored cabinet door, soap dispenser, glass toiletry niche, bird-motif tiles & floor drain.
 *  - Supports seamless upgrade to real photographic `.webp` textures + derived PBR normal maps.
 */

function makeRoundedRectShape(w, d, r) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const rad = Math.min(r, hw * 0.45, hd * 0.45);
  const s = new THREE.Shape();
  s.moveTo(-hw + rad, -hd);
  s.lineTo(hw - rad, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + rad);
  s.lineTo(hw, hd - rad);
  s.quadraticCurveTo(hw, hd, hw - rad, hd);
  s.lineTo(-hw + rad, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - rad);
  s.lineTo(-hw, -hd + rad);
  s.quadraticCurveTo(-hw, -hd, -hw + rad, -hd);
  return s;
}

function createBeveledSlab(w, h, d, r, bevel, mat) {
  const innerH = Math.max(0.01, h - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(makeRoundedRectShape(w - bevel * 2, d - bevel * 2, r), {
    depth: innerH,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI * 0.5);
  geo.translate(0, -innerH * 0.5, 0);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createPlumpPillow(w, h, d, mat) {
  const geo = new THREE.SphereGeometry(0.5, 16, 12);
  geo.scale(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

let _cachedFurnTextures = null;
let _photoTexturesBound = false;

export function getFurnitureTextures() {
  if (_cachedFurnTextures) return _cachedFurnTextures;

  // 0) Soft Radial Contact Ambient Occlusion Blob + Linear Wall-Base AO Strip
  const aoc = document.createElement('canvas');
  aoc.width = 128;
  aoc.height = 128;
  const aoctx = aoc.getContext('2d');
  const aog = aoctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  aog.addColorStop(0.0, 'rgba(12, 10, 8, 0.46)');
  aog.addColorStop(0.58, 'rgba(12, 10, 8, 0.18)');
  aog.addColorStop(1.0, 'rgba(12, 10, 8, 0.0)');
  aoctx.fillStyle = aog;
  aoctx.fillRect(0, 0, 128, 128);
  const contactAoTex = new THREE.CanvasTexture(aoc);

  // Linear Vertical Wall-Ceiling & Wall-Floor Ambient Occlusion Strips (adds true ArchViz GI corner depth!)
  const makeVertAoTex = (fromTop) => {
    const vc = document.createElement('canvas');
    vc.width = 32; vc.height = 128;
    const vctx = vc.getContext('2d');
    const vg = vctx.createLinearGradient(0, fromTop ? 0 : 128, 0, fromTop ? 128 : 0);
    vg.addColorStop(0.0, 'rgba(14, 12, 10, 0.34)');
    vg.addColorStop(0.45, 'rgba(14, 12, 10, 0.11)');
    vg.addColorStop(1.0, 'rgba(14, 12, 10, 0.0)');
    vctx.fillStyle = vg;
    vctx.fillRect(0, 0, 32, 128);
    return new THREE.CanvasTexture(vc);
  };
  const wallTopAoTex = makeVertAoTex(true);
  const wallBotAoTex = makeVertAoTex(false);

  // Warm Sconce Wall-Wash Glow Halo Texture (1:1 step_39.png amber glow on dark headboard & wall!)
  const hlc = document.createElement('canvas');
  hlc.width = 128;
  hlc.height = 128;
  const hlctx = hlc.getContext('2d');
  const hlg = hlctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  hlg.addColorStop(0.0, 'rgba(255, 176, 64, 0.78)');
  hlg.addColorStop(0.45, 'rgba(255, 140, 36, 0.32)');
  hlg.addColorStop(1.0, 'rgba(255, 120, 20, 0.0)');
  hlctx.fillStyle = hlg;
  hlctx.fillRect(0, 0, 128, 128);
  const sconceHaloTex = new THREE.CanvasTexture(hlc);
  sconceHaloTex.colorSpace = THREE.SRGBColorSpace;

  // Realistic Indoor Mirror Reflection Map (reflects warm ceiling downlights & lobby tones instead of sky-blue!)
  const mrc = document.createElement('canvas');
  mrc.width = 256;
  mrc.height = 512;
  const mrctx = mrc.getContext('2d');
  const mrg = mrctx.createLinearGradient(0, 0, 256, 512);
  mrg.addColorStop(0.0, '#d8d5ca');
  mrg.addColorStop(0.28, '#f5efe0');
  mrg.addColorStop(0.52, '#5c646d');
  mrg.addColorStop(0.76, '#2b2623');
  mrg.addColorStop(1.0, '#afa696');
  mrctx.fillStyle = mrg;
  mrctx.fillRect(0, 0, 256, 512);
  // Diagonal specular glass sheen + reflected warm ceiling downlight orbs
  mrctx.fillStyle = 'rgba(255,255,255,0.28)';
  mrctx.beginPath();
  mrctx.moveTo(20, 0); mrctx.lineTo(95, 0); mrctx.lineTo(240, 512); mrctx.lineTo(165, 512);
  mrctx.closePath(); mrctx.fill();
  for (const [lx, ly, lr] of [[68, 74, 16], [188, 92, 14], [124, 168, 12]]) {
    const lg = mrctx.createRadialGradient(lx, ly, 2, lx, ly, lr);
    lg.addColorStop(0, 'rgba(255,250,224,0.92)');
    lg.addColorStop(1, 'rgba(255,250,224,0)');
    mrctx.fillStyle = lg;
    mrctx.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
  }
  mrctx.strokeStyle = 'rgba(30,34,40,0.55)';
  mrctx.lineWidth = 4;
  mrctx.strokeRect(2, 2, 252, 508);
  mrctx.beginPath();
  mrctx.moveTo(0, 170); mrctx.lineTo(256, 170);
  mrctx.moveTo(0, 340); mrctx.lineTo(256, 340);
  mrctx.stroke();
  const indoorMirrorTex = new THREE.CanvasTexture(mrc);
  indoorMirrorTex.colorSpace = THREE.SRGBColorSpace;

  // 1) Crisp Hotel Percale White Sheet & Duvet Texture (subtle warm cotton weave — never blinding #ffffff!)
  const qc = document.createElement('canvas');
  qc.width = 256;
  qc.height = 256;
  const qctx = qc.getContext('2d');
  qctx.fillStyle = '#f2efe9';
  qctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 22; i++) {
    const y = (i / 22) * 256;
    const g = qctx.createLinearGradient(0, y, 0, y + 12);
    g.addColorStop(0, 'rgba(175, 170, 160, 0.16)');
    g.addColorStop(0.5, 'rgba(255, 253, 249, 0.12)');
    g.addColorStop(1, 'rgba(175, 170, 160, 0.12)');
    qctx.fillStyle = g;
    qctx.fillRect(0, y, 256, 12);
  }
  const quiltTex = new THREE.CanvasTexture(qc);
  quiltTex.colorSpace = THREE.SRGBColorSpace;
  quiltTex.wrapS = quiltTex.wrapT = THREE.RepeatWrapping;
  quiltTex.repeat.set(2, 2);

  // 2) Slate-Blue Floral Bedside Rug Fallback (upgraded automatically by royal_int_floral_blue_rug.webp!)
  const frc = document.createElement('canvas');
  frc.width = 256;
  frc.height = 512;
  const frctx = frc.getContext('2d');
  frctx.fillStyle = '#687f91';
  frctx.fillRect(0, 0, 256, 512);
  frctx.strokeStyle = '#3e4c59';
  frctx.lineWidth = 10;
  frctx.strokeRect(8, 8, 240, 496);
  frctx.strokeStyle = '#e2d9c8';
  frctx.lineWidth = 3;
  frctx.strokeRect(18, 18, 220, 476);
  for (const [bx, by, br] of [[72, 86, 36], [186, 118, 30], [118, 206, 40], [68, 308, 32], [184, 342, 38], [116, 432, 34]]) {
    frctx.fillStyle = '#1e293b';
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3;
      frctx.beginPath();
      frctx.ellipse(bx + Math.cos(a) * (br * 0.85), by + Math.sin(a) * (br * 0.85), 12, 6, a, 0, Math.PI * 2);
      frctx.fill();
    }
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      frctx.fillStyle = p % 2 === 0 ? '#f5efe2' : '#d99b66';
      frctx.beginPath();
      frctx.ellipse(bx + Math.cos(a) * (br * 0.46), by + Math.sin(a) * (br * 0.46), br * 0.38, br * 0.18, a, 0, Math.PI * 2);
      frctx.fill();
    }
    frctx.fillStyle = '#b45309';
    frctx.beginPath(); frctx.arc(bx, by, br * 0.18, 0, Math.PI * 2); frctx.fill();
  }
  const floralBlueRugTex = new THREE.CanvasTexture(frc);
  floralBlueRugTex.colorSpace = THREE.SRGBColorSpace;

  // 3) Espresso & Golden-Amber Floral Suite Sofa Fabric (upgraded automatically by royal_int_suite_floral.webp!)
  const sfc = document.createElement('canvas');
  sfc.width = 256;
  sfc.height = 256;
  const sfctx = sfc.getContext('2d');
  sfctx.fillStyle = '#22120c';
  sfctx.fillRect(0, 0, 256, 256);
  for (let y = 24; y < 256; y += 52) {
    for (let x = 24; x < 256; x += 52) {
      const ox = x + ((y % 104 === 0) ? 14 : -8);
      sfctx.fillStyle = '#d97706';
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        sfctx.beginPath();
        sfctx.ellipse(ox + Math.cos(a) * 9, y + Math.sin(a) * 9, 7, 4, a, 0, Math.PI * 2);
        sfctx.fill();
      }
      sfctx.fillStyle = '#fef3c7';
      sfctx.beginPath(); sfctx.arc(ox, y, 3.5, 0, Math.PI * 2); sfctx.fill();
    }
  }
  const suiteFloralTex = new THREE.CanvasTexture(sfc);
  suiteFloralTex.colorSpace = THREE.SRGBColorSpace;
  suiteFloralTex.wrapS = suiteFloralTex.wrapT = THREE.RepeatWrapping;
  suiteFloralTex.repeat.set(3, 2);

  // 4) Plush Earth-Tone Organic Suite Lounge Carpet (1:1 step_87.png!)
  const sgc = document.createElement('canvas');
  sgc.width = 512;
  sgc.height = 512;
  const sgctx = sgc.getContext('2d');
  sgctx.fillStyle = '#2c1910';
  sgctx.fillRect(0, 0, 512, 512);
  for (const [col, x, y, rx, ry, rot] of [
    ['#cbb089', 140, 150, 110, 68, 0.35],
    ['#7c4722', 330, 140, 125, 76, -0.28],
    ['#d8c3a0', 250, 320, 140, 82, 0.22],
    ['#522d16', 120, 380, 115, 70, -0.4],
    ['#b38b59', 390, 370, 95, 68, 0.5],
  ]) {
    sgctx.fillStyle = col;
    sgctx.beginPath();
    sgctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    sgctx.fill();
  }
  sgctx.strokeStyle = '#4a2c18';
  sgctx.lineWidth = 14;
  sgctx.strokeRect(7, 7, 498, 498);
  const suiteRugTex = new THREE.CanvasTexture(sgc);
  suiteRugTex.colorSpace = THREE.SRGBColorSpace;

  // 5) Red-and-White Diamond Checkered Banquet Runner (1:1 step_76.png!)
  const brc = document.createElement('canvas');
  brc.width = 256;
  brc.height = 256;
  const brctx = brc.getContext('2d');
  brctx.fillStyle = '#f8f6f2';
  brctx.fillRect(0, 0, 256, 256);
  brctx.fillStyle = '#c81e1e';
  const step = 32;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      if (((x / step) + (y / step)) % 2 === 0) {
        brctx.beginPath();
        brctx.moveTo(x + step * 0.5, y);
        brctx.lineTo(x + step, y + step * 0.5);
        brctx.lineTo(x + step * 0.5, y + step);
        brctx.lineTo(x, y + step * 0.5);
        brctx.closePath();
        brctx.fill();
      }
    }
  }
  const checkeredRunnerTex = new THREE.CanvasTexture(brc);
  checkeredRunnerTex.colorSpace = THREE.SRGBColorSpace;
  checkeredRunnerTex.wrapS = checkeredRunnerTex.wrapT = THREE.RepeatWrapping;
  checkeredRunnerTex.repeat.set(5, 1.4);

  // 6) Golden-Tan Woven Drapery Curtain Fabric + Sheer Voile Curtain Fabric
  const gdc = document.createElement('canvas');
  gdc.width = 256;
  gdc.height = 256;
  const gdctx = gdc.getContext('2d');
  gdctx.fillStyle = '#bfa06a';
  gdctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    gdctx.fillStyle = y % 6 === 0 ? 'rgba(255,248,225,0.10)' : 'rgba(72,52,20,0.10)';
    gdctx.fillRect(0, y, 256, 1.5);
  }
  for (let x = 0; x < 256; x += 16) {
    const g = gdctx.createLinearGradient(x, 0, x + 16, 0);
    g.addColorStop(0, 'rgba(58,40,14,0.18)');
    g.addColorStop(0.5, 'rgba(255,250,235,0.12)');
    g.addColorStop(1, 'rgba(58,40,14,0.18)');
    gdctx.fillStyle = g;
    gdctx.fillRect(x, 0, 16, 256);
  }
  const goldDrapeTex = new THREE.CanvasTexture(gdc);
  goldDrapeTex.colorSpace = THREE.SRGBColorSpace;
  goldDrapeTex.wrapS = goldDrapeTex.wrapT = THREE.RepeatWrapping;
  goldDrapeTex.repeat.set(3, 2);

  // 7) Carved Mahogany Geometric Jali Panel (upgraded automatically by royal_int_jali_panel.webp!)
  const jlc = document.createElement('canvas');
  jlc.width = 256;
  jlc.height = 512;
  const jlctx = jlc.getContext('2d');
  jlctx.fillStyle = '#e8dfd1';
  jlctx.fillRect(0, 0, 256, 512);
  jlctx.fillStyle = '#4a1c14';
  jlctx.lineWidth = 14;
  jlctx.strokeStyle = '#4a1c14';
  jlctx.strokeRect(7, 7, 242, 498);
  for (let y = 40; y <= 472; y += 64) {
    for (let x = 44; x <= 212; x += 56) {
      jlctx.beginPath();
      jlctx.arc(x, y, 24, 0, Math.PI * 2);
      jlctx.lineWidth = 7;
      jlctx.stroke();
      jlctx.beginPath();
      jlctx.moveTo(x - 18, y - 18); jlctx.lineTo(x + 18, y + 18);
      jlctx.moveTo(x + 18, y - 18); jlctx.lineTo(x - 18, y + 18);
      jlctx.lineWidth = 5;
      jlctx.stroke();
    }
  }
  const jaliPanelTex = new THREE.CanvasTexture(jlc);
  jaliPanelTex.colorSpace = THREE.SRGBColorSpace;

  // 8) 4K Hotel Royal Smart TV Welcome Screen Texture
  const tc = document.createElement('canvas');
  tc.width = 512;
  tc.height = 288;
  const tctx = tc.getContext('2d');
  const bgGrad = tctx.createLinearGradient(0, 0, 512, 288);
  bgGrad.addColorStop(0, '#091526');
  bgGrad.addColorStop(0.55, '#162c4a');
  bgGrad.addColorStop(1, '#261c14');
  tctx.fillStyle = bgGrad;
  tctx.fillRect(0, 0, 512, 288);
  tctx.fillStyle = '#facc15';
  tctx.fillRect(28, 26, 136, 4);
  tctx.font = '900 26px "Manrope", sans-serif';
  tctx.fillText('HOTEL ROYAL INTERNATIONAL', 28, 64);
  tctx.fillStyle = '#cbd5e1';
  tctx.font = '600 13px "Manrope", sans-serif';
  tctx.fillText('A-33 KDA AVENUE · ROYAL MORE, KHULNA · EST. 1986', 28, 86);
  tctx.fillStyle = '#ffffff';
  tctx.font = 'bold 20px "Manrope", sans-serif';
  tctx.fillText('Welcome to Royal Hospitality', 28, 136);
  tctx.fillStyle = '#93c5fd';
  tctx.font = '600 13px "Manrope", sans-serif';
  tctx.fillText('Fibre Wi-Fi Connected · Complimentary Buffet Breakfast 7–11 AM', 28, 160);
  [
    ['SAPPHIRE DINING', '#047857'],
    ['ROOM SERVICE', '#b45309'],
    ['LIVE SATELLITE', '#1d4ed8'],
    ['ROYAL INFINITY', '#7c3aed'],
  ].forEach(([label, col], idx) => {
    const tx = 28 + idx * 116;
    tctx.fillStyle = col;
    tctx.fillRect(tx, 198, 106, 58);
    tctx.fillStyle = '#ffffff';
    tctx.font = 'bold 11px "Manrope", sans-serif';
    tctx.fillText(label, tx + 8, 232);
  });
  const tvTex = new THREE.CanvasTexture(tc);
  tvTex.colorSpace = THREE.SRGBColorSpace;

  // 9) Gilt-Framed River Rupsha Sailboat Oil Painting (upgraded automatically by royal_int_sailboat_art.webp!)
  const ac = document.createElement('canvas');
  ac.width = 512;
  ac.height = 340;
  const actx = ac.getContext('2d');
  const skyG = actx.createLinearGradient(0, 0, 0, 195);
  skyG.addColorStop(0, '#8ec5fc');
  skyG.addColorStop(0.6, '#fde68a');
  skyG.addColorStop(1, '#fed7aa');
  actx.fillStyle = skyG;
  actx.fillRect(0, 0, 512, 200);
  const rivG = actx.createLinearGradient(0, 195, 0, 340);
  rivG.addColorStop(0, '#60a5fa');
  rivG.addColorStop(1, '#1e3a8a');
  actx.fillStyle = rivG;
  actx.fillRect(0, 195, 512, 145);
  actx.fillStyle = '#166534';
  actx.beginPath(); actx.moveTo(0, 198); actx.quadraticCurveTo(130, 148, 290, 198); actx.closePath(); actx.fill();
  for (const [sx, sy, sc] of [[240, 218, 1.2], [375, 208, 0.85]]) {
    actx.fillStyle = '#fef3c7';
    actx.beginPath(); actx.moveTo(sx, sy - 76 * sc); actx.lineTo(sx + 36 * sc, sy - 10 * sc); actx.lineTo(sx - 12 * sc, sy - 10 * sc); actx.closePath(); actx.fill();
    actx.fillStyle = '#451a03';
    actx.beginPath(); actx.moveTo(sx - 28 * sc, sy - 6 * sc); actx.lineTo(sx + 44 * sc, sy - 6 * sc); actx.lineTo(sx + 28 * sc, sy + 9 * sc); actx.lineTo(sx - 18 * sc, sy + 9 * sc); actx.closePath(); actx.fill();
  }
  const artTex = new THREE.CanvasTexture(ac);
  artTex.colorSpace = THREE.SRGBColorSpace;

  // 10) Bathroom Cream Ceramic Tile with Bird & Landscape Accent (upgraded automatically by royal_int_bath_tile.webp!)
  const btc = document.createElement('canvas');
  btc.width = 512;
  btc.height = 512;
  const btctx = btc.getContext('2d');
  btctx.fillStyle = '#e7dfd0';
  btctx.fillRect(0, 0, 512, 512);
  btctx.strokeStyle = '#c5bcab';
  btctx.lineWidth = 2.5;
  for (let p = 0; p <= 512; p += 128) {
    btctx.beginPath(); btctx.moveTo(p, 0); btctx.lineTo(p, 512); btctx.stroke();
    btctx.beginPath(); btctx.moveTo(0, p); btctx.lineTo(512, p); btctx.stroke();
  }
  for (const [tx, ty] of [[128, 128], [384, 256]]) {
    btctx.fillStyle = '#fef3c7';
    btctx.fillRect(tx + 28, ty + 46, 72, 56);
    btctx.fillStyle = '#65a30d';
    btctx.fillRect(tx + 32, ty + 74, 64, 24);
    btctx.strokeStyle = '#1e3a8a';
    btctx.lineWidth = 4;
    btctx.strokeRect(tx + 28, ty + 46, 72, 56);
    btctx.fillStyle = '#15803d';
    btctx.beginPath();
    btctx.moveTo(tx + 52, ty + 28); btctx.lineTo(tx + 78, ty + 16); btctx.lineTo(tx + 66, ty + 36);
    btctx.closePath(); btctx.fill();
  }
  const bathTileTex = new THREE.CanvasTexture(btc);
  bathTileTex.colorSpace = THREE.SRGBColorSpace;
  bathTileTex.wrapS = bathTileTex.wrapT = THREE.RepeatWrapping;
  bathTileTex.repeat.set(2, 2);

  // Gridded Non-Slip Bathroom Floor Tile Texture (1:1 step_43_shot_1.png!)
  const bfc = document.createElement('canvas');
  bfc.width = 256;
  bfc.height = 256;
  const bfctx = bfc.getContext('2d');
  bfctx.fillStyle = '#b8b2a6';
  bfctx.fillRect(0, 0, 256, 256);
  bfctx.strokeStyle = '#8c8578';
  bfctx.lineWidth = 3;
  for (let p = 0; p <= 256; p += 64) {
    bfctx.beginPath(); bfctx.moveTo(p, 0); bfctx.lineTo(p, 256); bfctx.stroke();
    bfctx.beginPath(); bfctx.moveTo(0, p); bfctx.lineTo(256, p); bfctx.stroke();
  }
  const bathFloorTex = new THREE.CanvasTexture(bfc);
  bathFloorTex.colorSpace = THREE.SRGBColorSpace;
  bathFloorTex.wrapS = bathFloorTex.wrapT = THREE.RepeatWrapping;
  bathFloorTex.repeat.set(3, 3);

  // 11) Striped Grey-and-White Linear Marble Vanity Top Texture (1:1 step_43_shot_1.png!)
  const vmc = document.createElement('canvas');
  vmc.width = 256;
  vmc.height = 256;
  const vmctx = vmc.getContext('2d');
  vmctx.fillStyle = '#e5e7eb';
  vmctx.fillRect(0, 0, 256, 256);
  const bands = ['#6b7280', '#9ca3af', '#d1d5db', '#4b5563', '#f3f4f6'];
  for (let y = 0; y < 256; y += 14) {
    vmctx.fillStyle = bands[(y / 14) % bands.length];
    vmctx.fillRect(0, y, 256, 7);
  }
  const stripedMarbleTex = new THREE.CanvasTexture(vmc);
  stripedMarbleTex.colorSpace = THREE.SRGBColorSpace;

  // 12) 4-Way Ceiling Cassette AC Unit Texture (1:1 Conference Room step_69.png!)
  const cac = document.createElement('canvas');
  cac.width = 256;
  cac.height = 256;
  const cactx = cac.getContext('2d');
  cactx.fillStyle = '#e7e2d5';
  cactx.fillRect(0, 0, 256, 256);
  cactx.strokeStyle = '#b8b0a0';
  cactx.lineWidth = 6;
  cactx.strokeRect(6, 6, 244, 244);
  cactx.fillStyle = '#c8c1b2';
  cactx.fillRect(58, 58, 140, 140);
  cactx.strokeStyle = '#78716c';
  cactx.lineWidth = 2;
  for (let gy = 66; gy <= 190; gy += 8) {
    cactx.beginPath(); cactx.moveTo(64, gy); cactx.lineTo(192, gy); cactx.stroke();
  }
  cactx.fillStyle = '#292524';
  cactx.fillRect(48, 22, 160, 14);
  cactx.fillRect(48, 220, 160, 14);
  cactx.fillRect(22, 48, 14, 160);
  cactx.fillRect(220, 48, 14, 160);
  const cassetteAcTex = new THREE.CanvasTexture(cac);
  cassetteAcTex.colorSpace = THREE.SRGBColorSpace;

  // 13) Warm Artisanal Lime-Plaster & Linen Suite Wall Texture (upgraded seamlessly by royal_suite_plaster.webp!)
  const wpc = document.createElement('canvas');
  wpc.width = 512;
  wpc.height = 512;
  const wpctx = wpc.getContext('2d');
  wpctx.fillStyle = '#e8e0d1';
  wpctx.fillRect(0, 0, 512, 512);
  let wpSeed = 4421;
  const wpRnd = () => { wpSeed = (wpSeed * 1664525 + 1013904223) >>> 0; return wpSeed / 4294967296; };
  // Organic wide hand-troweled limewash clouds
  for (let i = 0; i < 110; i++) {
    const x = wpRnd() * 512;
    const y = wpRnd() * 512;
    const r = 24 + wpRnd() * 64;
    const g = wpctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, wpRnd() > 0.48 ? 'rgba(255,252,245,0.11)' : 'rgba(146,130,106,0.09)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    wpctx.fillStyle = g;
    wpctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Fine trowel sweeps & subtle mineral pores
  for (let i = 0; i < 5500; i++) {
    wpctx.fillStyle = wpRnd() > 0.5 ? 'rgba(255,253,248,0.06)' : 'rgba(118,104,84,0.055)';
    wpctx.fillRect(wpRnd() * 512, wpRnd() * 512, 1.5 + wpRnd() * 4, 1.2 + wpRnd() * 2.5);
  }
  const wallpaperTex = new THREE.CanvasTexture(wpc);
  wallpaperTex.colorSpace = THREE.SRGBColorSpace;
  wallpaperTex.wrapS = wallpaperTex.wrapT = THREE.RepeatWrapping;
  wallpaperTex.repeat.set(1, 1);
  wallpaperTex.anisotropy = 8;

  // 14) Fine Architectural Sand-Float Gypsum Ceiling Plaster Texture (upgraded by hotel_gypsum_ceiling.webp!)
  const gpc = document.createElement('canvas');
  gpc.width = 512;
  gpc.height = 512;
  const gpctx = gpc.getContext('2d');
  gpctx.fillStyle = '#ede8de';
  gpctx.fillRect(0, 0, 512, 512);
  let gpSeed = 7719;
  const gpRnd = () => { gpSeed = (gpSeed * 1664525 + 1013904223) >>> 0; return gpSeed / 4294967296; };
  for (let i = 0; i < 7200; i++) {
    gpctx.fillStyle = gpRnd() > 0.5 ? 'rgba(255,254,250,0.07)' : 'rgba(132,122,106,0.055)';
    gpctx.fillRect(gpRnd() * 512, gpRnd() * 512, 1.5 + gpRnd() * 2.2, 1.5 + gpRnd() * 2.2);
  }
  const gypsumCeilingTex = new THREE.CanvasTexture(gpc);
  gypsumCeilingTex.colorSpace = THREE.SRGBColorSpace;
  gypsumCeilingTex.wrapS = gypsumCeilingTex.wrapT = THREE.RepeatWrapping;
  gypsumCeilingTex.repeat.set(1, 1);
  gypsumCeilingTex.anisotropy = 8;

  const wallpaperMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: wallpaperTex,
    roughness: 0.78,
    metalness: 0.02,
    envMapIntensity: 0.34,
  });
  wallpaperMat.userData.uvScale = 2.05;
  attachDerivedPBRMaps(wallpaperMat, wallpaperTex, { size: 512, strength: 2.1, roughBase: 0.78, roughSpread: 0.16, normalScale: 0.58 });

  const warmCeilingMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: gypsumCeilingTex,
    emissive: 0xfff6e3,
    emissiveIntensity: 0.09,
    roughness: 0.85,
    metalness: 0.01,
    envMapIntensity: 0.24,
  });
  warmCeilingMat.userData.uvScale = 2.10;
  attachDerivedPBRMaps(warmCeilingMat, gypsumCeilingTex, { size: 512, strength: 1.7, roughBase: 0.85, roughSpread: 0.14, normalScale: 0.44 });

  _cachedFurnTextures = {
    contactAoMat: new THREE.MeshBasicMaterial({
      map: contactAoTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
    sconceHaloMat: new THREE.MeshBasicMaterial({
      map: sconceHaloTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    indoorMirrorMat: new THREE.MeshPhysicalMaterial({
      map: indoorMirrorTex,
      roughness: 0.06,
      metalness: 0.38,
      clearcoat: 1.0,
      envMapIntensity: 0.65,
    }),
    wallpaperMat,
    quiltMat: new THREE.MeshStandardMaterial({ map: quiltTex, roughness: 0.86, metalness: 0.01 }),
    floralBlueRugMat: new THREE.MeshStandardMaterial({ map: floralBlueRugTex, roughness: 0.92 }),
    suiteFloralMat: new THREE.MeshStandardMaterial({ map: suiteFloralTex, roughness: 0.88 }),
    suiteRugMat: new THREE.MeshStandardMaterial({ map: suiteRugTex, roughness: 0.94 }),
    checkeredRunnerMat: new THREE.MeshStandardMaterial({ map: checkeredRunnerTex, roughness: 0.80, side: THREE.DoubleSide }),
    jaliPanelMat: new THREE.MeshStandardMaterial({ map: jaliPanelTex, roughness: 0.48, metalness: 0.08 }),
    tvScreenMat: new THREE.MeshStandardMaterial({ map: tvTex, emissive: 0xffffff, emissiveMap: tvTex, emissiveIntensity: 0.48, roughness: 0.14, metalness: 0.1 }),
    artMat: new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.42, metalness: 0.12 }),
    mosqueArtMat: new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.40, metalness: 0.10 }),
    sundarbansArtMat: new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.38, metalness: 0.10 }),
    wallTopAoMat: new THREE.MeshBasicMaterial({
      map: wallTopAoTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
    wallBotAoMat: new THREE.MeshBasicMaterial({
      map: wallBotAoTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
    bathTileMat: new THREE.MeshStandardMaterial({ map: bathTileTex, roughness: 0.28, metalness: 0.04 }),
    bathFloorMat: new THREE.MeshStandardMaterial({ map: bathFloorTex, roughness: 0.72 }),
    stripedMarbleMat: new THREE.MeshPhysicalMaterial({ map: stripedMarbleTex, roughness: 0.16, clearcoat: 0.85 }),
    cassetteAcMat: new THREE.MeshStandardMaterial({ map: cassetteAcTex, roughness: 0.46 }),
    ebonyWoodMat: new THREE.MeshPhysicalMaterial({ color: 0x19100c, roughness: 0.26, clearcoat: 0.58 }),
    slateTableMat: new THREE.MeshPhysicalMaterial({ color: 0x2a2e35, roughness: 0.28, metalness: 0.08, clearcoat: 0.48 }),
    tanClothMat: new THREE.MeshStandardMaterial({ color: 0xc89b62, roughness: 0.86, side: THREE.DoubleSide }),
    blackClothMat: new THREE.MeshStandardMaterial({ color: 0x141619, roughness: 0.90, side: THREE.DoubleSide }),
    royalBlueMat: new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.62 }),
    banquetRedMat: new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.65 }),
    amberSconceMat: new THREE.MeshStandardMaterial({ color: 0xffcf7d, emissive: 0xff9424, emissiveIntensity: 1.05, roughness: 0.58, side: THREE.DoubleSide }),
    lampShadeMat: new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffcf75, emissiveIntensity: 0.65, roughness: 0.68, side: THREE.DoubleSide }),
    sheerCurtainMat: new THREE.MeshStandardMaterial({
      color: 0xfbfaf5,
      emissive: 0xfffbeb,
      emissiveIntensity: 0.28,
      roughness: 0.82,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
    porcelainMat: new THREE.MeshPhysicalMaterial({ color: 0xf6f5f0, roughness: 0.12, clearcoat: 0.9 }),
    mineralWaterMat: new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, roughness: 0.06, transparent: true, opacity: 0.72, clearcoat: 1.0 }),
    grommetCurtainGoldMat: new THREE.MeshStandardMaterial({ map: goldDrapeTex, roughness: 0.86, side: THREE.DoubleSide }),
    foliageDeepMat: new THREE.MeshStandardMaterial({ color: 0x1e4d26, roughness: 0.56, side: THREE.DoubleSide }),
    foliageBrightMat: new THREE.MeshStandardMaterial({ color: 0x2e6f34, roughness: 0.52, side: THREE.DoubleSide }),
    terracottaPotMat: new THREE.MeshStandardMaterial({ color: 0x7c2d1e, roughness: 0.66 }),
    soilMat: new THREE.MeshStandardMaterial({ color: 0x291d16, roughness: 0.95 }),
    pianoLacquerMat: new THREE.MeshPhysicalMaterial({
      color: 0x06080d,
      roughness: 0.05,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
    }),
    warmCeilingMat,
    emeraldFeltMat: new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.80 }),
    burgundyRunnerMat: new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.66 }),
  };
  return _cachedFurnTextures;
}

/**
 * Binds real AI-generated photographic `.webp` textures + derived PBR normal/roughness maps
 * onto the shared furniture materials once loaded.
 */
export function upgradeFurniturePhotoTextures(loadRoyalTex, attachDerivedPBRMaps) {
  if (_photoTexturesBound || !loadRoyalTex) return;
  _photoTexturesBound = true;
  const ft = getFurnitureTextures();

  loadRoyalTex('assets/royal_more/textures/royal_int_floral_blue_rug.webp', null, (tex) => {
    ft.floralBlueRugMat.map = tex;
    if (attachDerivedPBRMaps) attachDerivedPBRMaps(ft.floralBlueRugMat, tex, { strength: 1.8, roughBase: 0.90, normalScale: 0.55 });
    ft.floralBlueRugMat.needsUpdate = true;
  });

  loadRoyalTex('assets/royal_more/textures/royal_int_suite_floral.webp', [3, 2], (tex) => {
    ft.suiteFloralMat.map = tex;
    if (attachDerivedPBRMaps) attachDerivedPBRMaps(ft.suiteFloralMat, tex, { strength: 1.9, roughBase: 0.86, normalScale: 0.60 });
    ft.suiteFloralMat.needsUpdate = true;
  });

  loadRoyalTex('assets/royal_more/textures/royal_int_sailboat_art.webp', null, (tex) => {
    ft.artMat.map = tex;
    ft.artMat.needsUpdate = true;
  });

  loadRoyalTex('assets/royal_more/textures/royal_int_jali_panel.webp', null, (tex) => {
    ft.jaliPanelMat.map = tex;
    if (attachDerivedPBRMaps) attachDerivedPBRMaps(ft.jaliPanelMat, tex, { strength: 2.4, roughBase: 0.45, normalScale: 0.85 });
    ft.jaliPanelMat.needsUpdate = true;
  });

  loadRoyalTex('assets/royal_more/textures/royal_int_bath_tile.webp', [2, 2], (tex) => {
    ft.bathTileMat.map = tex;
    if (attachDerivedPBRMaps) attachDerivedPBRMaps(ft.bathTileMat, tex, { strength: 1.5, roughBase: 0.26, normalScale: 0.42 });
    ft.bathTileMat.needsUpdate = true;
  });

  loadRoyalTex('assets/royal_more/textures/royal_int_mosque_art.webp', null, (tex) => {
    ft.mosqueArtMat.map = tex;
    ft.mosqueArtMat.needsUpdate = true;
  });

  loadRoyalTex('assets/royal_more/textures/royal_int_sundarbans_art.webp', null, (tex) => {
    ft.sundarbansArtMat.map = tex;
    ft.sundarbansArtMat.needsUpdate = true;
  });

  loadRoyalTex('assets/royal_more/textures/royal_suite_plaster.webp', [1, 1], (tex) => {
    ft.wallpaperMat.color.setHex(0xffffff);
    ft.wallpaperMat.map = tex;
    if (attachDerivedPBRMaps) {
      attachDerivedPBRMaps(ft.wallpaperMat, tex, { size: 512, strength: 2.45, roughBase: 0.78, roughSpread: 0.16, normalScale: 0.72 });
    }
    ft.wallpaperMat.needsUpdate = true;
  });

  loadRoyalTex('assets/royal_more/textures/hotel_gypsum_ceiling.webp', [1, 1], (tex) => {
    ft.warmCeilingMat.color.setHex(0xffffff);
    ft.warmCeilingMat.map = tex;
    if (attachDerivedPBRMaps) {
      attachDerivedPBRMaps(ft.warmCeilingMat, tex, { size: 512, strength: 2.0, roughBase: 0.85, roughSpread: 0.14, normalScale: 0.52 });
    }
    ft.warmCeilingMat.needsUpdate = true;
  });
}

function addContactAO(parent, w, d, x = 0, y = 0.005, z = 0) {
  const ft = getFurnitureTextures();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ft.contactAoMat);
  m.rotation.x = -Math.PI * 0.5;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/* ============================================================================
 * 0. LUSH 3D ARCHED ARECA PALM / FICUS PLANTER, WAVE CURTAINS & CATENARY SWAGS
 * ========================================================================== */

let _frondBladeGeo = null;
function getCurvedFrondGeo() {
  if (_frondBladeGeo) return _frondBladeGeo;
  // Multi-segment gracefully arching botanical palm/ficus frond ribbon with tapered tip!
  const segs = 6;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = t * 0.52;
    const y = Math.sin(t * Math.PI * 0.72) * 0.22 - t * t * 0.16;
    const halfW = Math.sin(Math.pow(t, 0.65) * Math.PI) * 0.095 + 0.006 * (1 - t);
    positions.push(-halfW, y, z, 0, y + 0.012, z, halfW, y, z);
    uvs.push(0, t, 0.5, t, 1, t);
  }
  for (let i = 0; i < segs; i++) {
    const r0 = i * 3;
    const r1 = (i + 1) * 3;
    indices.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1);
    indices.push(r0 + 1, r1 + 1, r0 + 2, r0 + 2, r1 + 1, r1 + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  _frondBladeGeo = geo;
  return geo;
}

export function createLushPottedPalm(mats, scale = 1.0, seedOffset = 0) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();

  // Sculpted rimmed terracotta pot (`LatheGeometry`) + dark organic soil disc + floor AO!
  addContactAO(g, 0.54 * scale, 0.54 * scale, 0, 0.004, 0);
  const potPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.12 * scale, 0.0),
    new THREE.Vector2(0.165 * scale, 0.28 * scale),
    new THREE.Vector2(0.185 * scale, 0.29 * scale),
    new THREE.Vector2(0.185 * scale, 0.335 * scale),
    new THREE.Vector2(0.155 * scale, 0.335 * scale),
    new THREE.Vector2(0.150 * scale, 0.29 * scale),
  ];
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potPts, 14), ft.terracottaPotMat);
  g.add(pot);
  cylinder(g, 0.152 * scale, 0.145 * scale, 0.025 * scale, [0, 0.295 * scale, 0], ft.soilMat, 12);

  // 3 Clustered natural woody stems + 15 multi-layered arching botanical fronds!
  for (const [sx, sz, hMul] of [[0, 0, 1.0], [-0.035, 0.025, 0.82], [0.035, -0.02, 0.74]]) {
    cylinder(
      g,
      0.012 * scale,
      0.020 * scale,
      0.56 * scale * hMul,
      [sx * scale, (0.28 + 0.28 * hMul) * scale, sz * scale],
      mats.warmWood,
      6,
    );
  }

  const bladeGeo = getCurvedFrondGeo();
  const frondCount = 15;
  for (let i = 0; i < frondCount; i++) {
    const tier = i % 3; // 0 = lower wide, 1 = mid, 2 = upper crown
    const yaw = (i / frondCount) * Math.PI * 2 + seedOffset * 1.37;
    const frond = new THREE.Mesh(bladeGeo, i % 2 === 0 ? ft.foliageDeepMat : ft.foliageBrightMat);
    const fScale = scale * (tier === 0 ? 1.08 : (tier === 1 ? 0.94 : 0.78));
    frond.scale.set(fScale, fScale, fScale);
    frond.position.set(
      Math.sin(yaw) * 0.03 * scale,
      (0.46 + tier * 0.16) * scale,
      Math.cos(yaw) * 0.03 * scale,
    );
    frond.rotation.order = 'YXZ';
    frond.rotation.y = yaw;
    frond.rotation.x = -(0.18 + (2 - tier) * 0.24);
    g.add(frond);
  }

  return g;
}

/**
 * Continuous Sinusoidal Pleated Wave Grommet Curtain (`BufferGeometry` along local X, height along Y).
 * Matches `step_39.png` & `step_87.png` with silver grommet rings, chrome rod & optional dark bottom hem!
 */
export function createPleatedWaveCurtain(mats, width = 2.8, height = 2.55, options = {}) {
  const ft = getFurnitureTextures();
  const {
    mat = ft.grommetCurtainGoldMat,
    withBottomHem = true,
    withRod = true,
    pleatDepth = 0.065,
  } = options;
  const g = new THREE.Group();

  const waves = Math.max(8, Math.round(width / 0.16));
  const segX = waves * 4;
  const segY = 3;
  const bodyH = withBottomHem ? height * 0.93 : height;
  const hemH = height - bodyH;

  const buildWaveStrip = (y0, y1, stripMat) => {
    const pos = [];
    const uvs = [];
    const idx = [];
    for (let iy = 0; iy <= segY; iy++) {
      const ty = iy / segY;
      const y = y0 + ty * (y1 - y0);
      const flare = 1.0 + (1.0 - (y / height)) * 0.16;
      for (let ix = 0; ix <= segX; ix++) {
        const tx = ix / segX;
        const x = (tx - 0.5) * width;
        const z = Math.sin(tx * waves * Math.PI * 2) * pleatDepth * flare;
        pos.push(x, y, z);
        uvs.push(tx * (width * 0.9), y * 0.6);
      }
    }
    const stride = segX + 1;
    for (let iy = 0; iy < segY; iy++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = iy * stride + ix;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, stripMat);
  };

  if (withBottomHem) {
    g.add(buildWaveStrip(0.02, hemH + 0.02, mats.mahogany));
    g.add(buildWaveStrip(hemH + 0.02, height + 0.02, mat));
  } else {
    g.add(buildWaveStrip(0.02, height + 0.02, mat));
  }

  if (withRod) {
    const rodMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, width + 0.24, 10), mats.chrome);
    rodMesh.rotation.z = Math.PI * 0.5;
    rodMesh.position.set(0, height - 0.05, 0);
    g.add(rodMesh);
    for (const sx of [-(width * 0.5 + 0.13), width * 0.5 + 0.13]) {
      const fin = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), mats.chrome);
      fin.position.set(sx, height - 0.05, 0);
      g.add(fin);
    }
    // Silver grommet eyelets along top wave peaks (1:1 step_39.png!)
    for (let w = 0; w <= waves; w++) {
      const gx = -width * 0.5 + (w / waves) * width;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 6, 12), mats.chrome);
      ring.position.set(gx, height - 0.05, 0.02);
      g.add(ring);
    }
  }

  return g;
}

/**
 * True 3D Catenary Drooping Banquet Ceiling Swag (`step_76.png` — zero flat ceiling planks!).
 */
export function createCatenaryBanquetSwag(spanX, lengthZ, sag = 0.44, mat) {
  const segU = 14;
  const segV = 12;
  const pos = [];
  const uvs = [];
  const idx = [];
  for (let iv = 0; iv <= segV; iv++) {
    const tv = iv / segV;
    const z = (tv - 0.5) * lengthZ;
    // Scalloped longitudinal gathering every ~4.3m so the canopy billows in multiple bays!
    const bayWave = 0.72 + 0.28 * Math.sin(tv * Math.PI * 4);
    for (let iu = 0; iu <= segU; iu++) {
      const tu = iu / segU;
      const uNorm = tu * 2 - 1; // -1 .. +1
      const x = uNorm * (spanX * 0.5);
      const catenary = -(1 - uNorm * uNorm) * sag * bayWave;
      const silkFold = Math.sin(tu * Math.PI * 7) * 0.018;
      pos.push(x, catenary + silkFold, z);
      uvs.push(tu, tv * 4);
    }
  }
  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

/**
 * Detailed 3D Pedestal Oscillating Stand Fan (`1:1 step_32_shot_1.png` Ground Lobby!).
 */
export function createPedestalOscillatingFan(mats) {
  const g = new THREE.Group();
  cylinder(g, 0.20, 0.23, 0.04, [0, 0.02, 0], mats.crispWhite, 16);
  cylinder(g, 0.022, 0.026, 0.65, [0, 0.36, 0], mats.crispWhite, 10);
  cylinder(g, 0.016, 0.016, 0.58, [0, 0.96, 0], mats.chrome, 10);
  // Oscillating Head Group (motor housing + wire safety cage + spinning 3-blade rotor!)
  const headY = 1.26;
  const headGroup = new THREE.Group();
  headGroup.position.set(0, headY, 0);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.14, 12), mats.crispWhite);
  motor.rotation.x = Math.PI * 0.5;
  motor.position.set(0, 0, -0.06);
  headGroup.add(motor);
  for (const r of [0.22, 0.15, 0.07]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.005, 6, 20), mats.chrome);
    ring.position.set(0, 0, 0.04);
    headGroup.add(ring);
  }
  const bladeGroup = new THREE.Group();
  bladeGroup.position.set(0, 0, 0.025);
  for (let b = 0; b < 3; b++) {
    const a = (b / 3) * Math.PI * 2 + 0.3;
    const bl = box(bladeGroup, [0.16, 0.048, 0.008], [Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0], mats.chrome);
    bl.rotation.z = a;
    bl.rotation.y = 0.28;
  }
  headGroup.add(bladeGroup);
  g.add(headGroup);
  _phys?.registerOscillatingFan(headGroup, bladeGroup);
  _phys?.registerProp(g, { kind: 'stanchion', radius: 0.25, mass: 0.85, toppleSpeed: 4.55, pivotOffset: 0.22 });
  return g;
}

/* ============================================================================
 * 1. SCULPTED 3D TABLE LAMP & SUITE TORCHIERE UPLIGHT FLOOR LAMP
 * ========================================================================== */

export function createTableLamp(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.085, 0.0),
    new THREE.Vector2(0.08, 0.025),
    new THREE.Vector2(0.035, 0.05),
    new THREE.Vector2(0.068, 0.14),
    new THREE.Vector2(0.055, 0.24),
    new THREE.Vector2(0.022, 0.29),
    new THREE.Vector2(0.022, 0.34),
  ];
  const base = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), mats.goldTrim);
  g.add(base);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.145, 0.19, 18, 1, true), ft.lampShadeMat);
  shade.position.y = 0.40;
  g.add(shade);
  return g;
}

export function createTorchiereFloorLamp(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  addContactAO(g, 0.48, 0.48, 0, 0.004, 0);
  cylinder(g, 0.16, 0.18, 0.035, [0, 0.018, 0], mats.goldTrim, 16);
  cylinder(g, 0.018, 0.022, 1.68, [0, 0.86, 0], mats.goldTrim, 10);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.05, 0.22, 18, 1, true), ft.lampShadeMat);
  cup.position.set(0, 1.76, 0);
  g.add(cup);
  box(g, [0.22, 0.016, 0.016], [-0.11, 1.18, 0], mats.goldTrim);
  const miniCup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.03, 0.11, 12, 1, true), ft.lampShadeMat);
  miniCup.position.set(-0.22, 1.16, 0);
  miniCup.rotation.z = 0.55;
  g.add(miniCup);
  return g;
}

/* ============================================================================
 * 2. AUTHENTIC HOTEL ROYAL COUPLE / DOUBLE BED (1:1 Dec-2025 photo step_39.png!)
 *    Oriented so headboard is at local -X and foot of bed faces +X.
 * ========================================================================== */

export function createLuxuryHotelBed(mats, options = {}) {
  const {
    width = 1.90,
    length = 2.16,
    withNightstands = true,
    withRug = true,
  } = options;
  const ft = getFurnitureTextures();
  const g = new THREE.Group();

  addContactAO(g, length + 0.55, width + 0.75, 0.05, 0.004, 0);

  // 1) Dark Espresso/Ebony Recessed Plinth & Platform Frame (1:1 step_39.png!)
  box(g, [length - 0.12, 0.12, width - 0.12], [0.02, 0.06, 0], ft.ebonyWoodMat);
  const frameBase = createBeveledSlab(length, 0.22, width + 0.06, 0.03, 0.012, ft.ebonyWoodMat);
  frameBase.position.set(0.02, 0.20, 0);
  g.add(frameBase);

  // 2) Wide Full-Wall Dark Espresso Paneled Headboard with Silver Chrome Stud Pairs!
  const hbSpan = withNightstands ? (width + 1.44) : (width + 0.24);
  const hbX = -length * 0.5 - 0.04;
  box(g, [0.09, 1.48, hbSpan], [hbX, 0.75, 0], ft.ebonyWoodMat);
  box(g, [0.015, 0.016, hbSpan - 0.08], [hbX + 0.048, 0.96, 0], mats.chrome);
  for (const sz of [-width * 0.34, width * 0.34]) {
    box(g, [0.014, 1.44, 0.016], [hbX + 0.047, 0.75, sz], mats.chrome);
    for (const sy of [0.88, 1.04]) {
      for (const dz of [-0.055, 0.055]) {
        const stud = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), mats.chrome);
        stud.position.set(hbX + 0.054, sy, sz + dz);
        g.add(stud);
      }
    }
  }

  // 3) Crisp White Hotel Sheet with Draped Side Overhang Skirts + 2 Plump Pillows + Bolster (কোলবালিশ!)
  const mattress = createBeveledSlab(length - 0.06, 0.26, width - 0.02, 0.07, 0.035, ft.quiltMat);
  mattress.position.set(0.02, 0.42, 0);
  g.add(mattress);

  const duvet = createBeveledSlab(length * 0.80, 0.075, width + 0.07, 0.06, 0.028, ft.quiltMat);
  duvet.position.set(length * 0.09, 0.56, 0);
  g.add(duvet);
  // Draped overhanging white sheet side skirts (exact step_39.png!)
  for (const sgn of [-1, 1]) {
    const skirt = box(g, [length * 0.78, 0.26, 0.024], [length * 0.09, 0.42, sgn * (width * 0.5 + 0.032)], ft.quiltMat);
    skirt.rotation.x = sgn * 0.05;
  }

  const pSpan = width >= 1.45 ? [-width * 0.24, width * 0.24] : [0];
  for (const pz of pSpan) {
    const mainP = createPlumpPillow(0.44, 0.18, 0.70, ft.quiltMat);
    mainP.position.set(-length * 0.5 + 0.32, 0.61, pz);
    mainP.rotation.z = -0.24;
    g.add(mainP);
  }

  // Iconic Bangladeshi Hotel White Cylindrical Bolster Cushion (কোলবালিশ) with gathered end caps!
  if (width >= 1.45) {
    const bLen = width * 0.56;
    const bolster = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, bLen, 18), ft.quiltMat);
    bolster.rotation.x = Math.PI * 0.5;
    bolster.position.set(-0.08, 0.68, 0);
    g.add(bolster);
    for (const ez of [-bLen * 0.5, bLen * 0.5]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), ft.quiltMat);
      cap.scale.set(1.0, 1.0, 0.35);
      cap.position.set(-0.08, 0.68, ez);
      g.add(cap);
    }
  }

  // 4) Floating Curved Espresso Nightstands on Single Chrome Leg + Warm Wall-Wash Sconces + Phone!
  if (withNightstands) {
    for (const side of [-1, 1]) {
      const nz = side * (width * 0.5 + 0.44);
      const nx = -length * 0.5 + 0.25;
      const shelf = createBeveledSlab(0.48, 0.055, 0.52, 0.09, 0.015, ft.ebonyWoodMat);
      shelf.position.set(nx, 0.50, nz);
      g.add(shelf);
      cylinder(g, 0.022, 0.022, 0.48, [nx + 0.08, 0.24, nz], mats.chrome, 12);
      cylinder(g, 0.058, 0.058, 0.012, [nx + 0.08, 0.008, nz], mats.chrome, 12);

      // White electrical gang switches + Wi-Fi QR card + Corded Hotel Telephone
      box(g, [0.018, 0.09, 0.23], [hbX + 0.052, 0.78, nz], mats.crispWhite);
      if (side === 1) {
        box(g, [0.016, 0.15, 0.105], [hbX + 0.052, 0.93, nz - 0.05], mats.crispWhite);
        box(g, [0.16, 0.055, 0.19], [nx + 0.04, 0.555, nz - 0.06], mats.blackGloss);
        box(g, [0.045, 0.038, 0.17], [nx + 0.01, 0.595, nz - 0.06], mats.blackGloss);
      }

      // Warm Tapered Amber/Cream Wall Sconce + Soft Golden Wall-Wash Glow Halo (1:1 step_39.png!)
      cylinder(g, 0.038, 0.038, 0.03, [hbX + 0.06, 1.08, nz], mats.goldTrim, 10);
      box(g, [0.08, 0.02, 0.02], [hbX + 0.09, 1.08, nz], mats.goldTrim);
      const sconce = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.108, 0.21, 16, 1, true),
        side === 1 ? ft.amberSconceMat : ft.lampShadeMat,
      );
      sconce.position.set(hbX + 0.135, 1.20, nz);
      g.add(sconce);

      const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68), ft.sconceHaloMat);
      halo.position.set(hbX + 0.055, 1.34, nz);
      halo.rotation.y = Math.PI * 0.5;
      g.add(halo);
    }
  }

  // 5) Slate-Blue Floral Patterned Bedside Rug + Neat White Hotel Slippers (`জোড়া স্লিপার`)!
  if (withRug && width >= 1.45) {
    const rugZ = width * 0.5 + 0.54;
    addContactAO(g, 1.62, 0.92, 0.18, 0.004, rugZ);
    const rug = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.014, 0.82), ft.floralBlueRugMat);
    rug.position.set(0.18, 0.009, rugZ);
    g.add(rug);
    for (const sz of [-0.08, 0.08]) {
      const slip = createBeveledSlab(0.25, 0.022, 0.10, 0.04, 0.006, ft.quiltMat);
      slip.position.set(-0.18, 0.024, rugZ - 0.12 + sz);
      g.add(slip);
    }
  }

  // 5b) Quilted Burgundy-Gold Satin Bed Runner + Welcome Tea/Orchid Tray + Tufted Foot-of-Bed Ottoman Bench!
  const runnerX = length * 0.28;
  const runnerTop = createBeveledSlab(0.46, 0.022, width + 0.09, 0.02, 0.008, ft.burgundyRunnerMat);
  runnerTop.position.set(runnerX, 0.605, 0);
  g.add(runnerTop);
  for (const sgn of [-1, 1]) {
    box(g, [0.44, 0.24, 0.026], [runnerX, 0.46, sgn * (width * 0.5 + 0.042)], ft.burgundyRunnerMat);
    box(g, [0.45, 0.022, 0.030], [runnerX, 0.35, sgn * (width * 0.5 + 0.044)], mats.goldTrim);
  }
  if (width >= 1.65) {
    box(g, [0.30, 0.022, 0.44], [runnerX - 0.02, 0.625, -0.18], mats.warmWood);
    cylinder(g, 0.045, 0.035, 0.07, [runnerX - 0.02, 0.67, -0.26], ft.porcelainMat, 10);
    cylinder(g, 0.025, 0.032, 0.12, [runnerX - 0.02, 0.69, -0.08], ft.porcelainMat, 10);
    const orchid = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), ft.banquetRedMat);
    orchid.position.set(runnerX - 0.02, 0.77, -0.08);
    g.add(orchid);

    // Tufted Leather & Mahogany Foot-of-Bed Bench (`Ottoman`)
    const benchX = length * 0.5 + 0.28;
    const bW = width * 0.72;
    addContactAO(g, 0.54, bW + 0.16, benchX, 0.004, 0);
    box(g, [0.42, 0.09, bW - 0.04], [benchX, 0.25, 0], ft.ebonyWoodMat);
    const cush = createBeveledSlab(0.44, 0.13, bW, 0.05, 0.02, mats.goldVelvet);
    cush.position.set(benchX, 0.36, 0);
    g.add(cush);
    for (const [lx, lz] of [[-0.16, -bW * 0.42], [0.16, -bW * 0.42], [-0.16, bW * 0.42], [0.16, bW * 0.42]]) {
      cylinder(g, 0.026, 0.018, 0.20, [benchX + lx, 0.10, lz], ft.ebonyWoodMat, 8);
    }
  }

  // 6) Dark-Framed Bengal River Sailboat Painting above Headboard
  box(g, [0.04, 0.72, 1.04], [hbX - 0.005, 1.98, 0], ft.ebonyWoodMat);
  box(g, [0.044, 0.64, 0.96], [hbX + 0.002, 1.98, 0], mats.goldTrim);
  const artPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.90, 0.58), ft.artMat);
  artPlane.position.set(hbX + 0.028, 1.98, 0);
  artPlane.rotation.y = Math.PI * 0.5;
  g.add(artPlane);

  return g;
}

/* ============================================================================
 * 2B. AUTHENTIC TWIN BEDROOM PAIR ("Signature / Imperial Twin · Bhairab" — step_93.png!)
 * ========================================================================== */

export function createTwinRoomBedPair(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  const bedW = 1.08;
  const bedL = 2.08;
  const zOff = 0.98;
  const hbX = -bedL * 0.5 - 0.04;

  addContactAO(g, bedL + 0.5, 3.55, 0.04, 0.004, 0);

  box(g, [0.08, 1.34, 3.40], [hbX, 0.68, 0], mats.mahogany);
  for (const sz of [-1.56, -0.52, 0.52, 1.56]) {
    box(g, [0.016, 1.30, 0.022], [hbX + 0.045, 0.68, sz], mats.chrome);
  }

  for (const side of [-1, 1]) {
    const bz = side * zOff;
    const frame = createBeveledSlab(bedL, 0.22, bedW + 0.04, 0.03, 0.012, mats.mahogany);
    frame.position.set(0.02, 0.16, bz);
    g.add(frame);
    const mat = createBeveledSlab(bedL - 0.06, 0.22, bedW - 0.02, 0.06, 0.03, ft.quiltMat);
    mat.position.set(0.02, 0.36, bz);
    g.add(mat);
    const sheet = createBeveledSlab(bedL * 0.78, 0.055, bedW + 0.05, 0.05, 0.02, ft.quiltMat);
    sheet.position.set(bedL * 0.10, 0.48, bz);
    g.add(sheet);
    for (const sgn of [-1, 1]) {
      box(g, [bedL * 0.76, 0.20, 0.02], [bedL * 0.10, 0.37, bz + sgn * (bedW * 0.5 + 0.024)], ft.quiltMat);
    }
    const pil = createPlumpPillow(0.38, 0.16, 0.64, ft.quiltMat);
    pil.position.set(-bedL * 0.5 + 0.30, 0.53, bz);
    pil.rotation.z = -0.22;
    g.add(pil);
    // Quilted Royal-Blue Satin Bed Runner on each Twin Bed!
    const tRun = createBeveledSlab(0.42, 0.020, bedW + 0.07, 0.02, 0.006, ft.royalBlueMat);
    tRun.position.set(bedL * 0.27, 0.515, bz);
    g.add(tRun);
    for (const sgn of [-1, 1]) {
      box(g, [0.40, 0.18, 0.022], [bedL * 0.27, 0.41, bz + sgn * (bedW * 0.5 + 0.032)], ft.royalBlueMat);
    }
  }

  // Center & Outer Woven Floral Bedside Rugs + Shared Nightstand Lamp!
  const midRug = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.014, 0.72), ft.floralBlueRugMat);
  midRug.position.set(0.22, 0.009, 0);
  g.add(midRug);
  const outRug = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.014, 0.76), ft.floralBlueRugMat);
  outRug.position.set(0.22, 0.009, zOff + bedW * 0.5 + 0.48);
  g.add(outRug);

  box(g, [0.46, 0.46, 0.58], [-bedL * 0.5 + 0.24, 0.23, 0], mats.mahogany);
  const nLamp = createTableLamp(mats);
  nLamp.scale.setScalar(0.74);
  nLamp.position.set(-bedL * 0.5 + 0.22, 0.46, -0.12);
  g.add(nLamp);
  box(g, [0.16, 0.055, 0.18], [-bedL * 0.5 + 0.26, 0.49, 0.06], mats.blackGloss);
  box(g, [0.018, 0.09, 0.22], [hbX + 0.048, 0.74, 0], mats.crispWhite);
  box(g, [0.038, 0.56, 0.78], [hbX - 0.005, 1.84, 0], mats.mahogany);
  const art = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.46), ft.artMat);
  art.position.set(hbX + 0.024, 1.84, 0);
  art.rotation.y = Math.PI * 0.5;
  g.add(art);

  return g;
}

/* ============================================================================
 * 3. CARVED MAHOGANY OVAL-BACK DINING CHAIR (1:1 Sapphire step_89.png!)
 * ========================================================================== */

export function createCarvedDiningChair(mats) {
  const g = new THREE.Group();

  for (const [lx, lz, tiltX, tiltZ] of [
    [-0.19, -0.19, -0.05, -0.05], [0.19, -0.19, 0.05, -0.05],
    [-0.19, 0.19, -0.04, 0.04], [0.19, 0.19, 0.04, 0.04],
  ]) {
    const leg = cylinder(g, 0.025, 0.015, 0.44, [lx, 0.22, lz], mats.mahogany, 8);
    leg.rotation.z = tiltX;
    leg.rotation.x = tiltZ;
  }
  box(g, [0.45, 0.048, 0.45], [0, 0.425, 0], mats.mahogany);

  const seat = createBeveledSlab(0.46, 0.072, 0.46, 0.07, 0.022, mats.goldVelvet);
  seat.position.set(0, 0.48, 0.008);
  g.add(seat);

  for (const sx of [-0.195, 0.195]) {
    cylinder(g, 0.022, 0.025, 0.52, [sx, 0.70, -0.205], mats.mahogany, 8);
  }
  const topRail = createBeveledSlab(0.44, 0.058, 0.046, 0.02, 0.01, mats.mahogany);
  topRail.position.set(0, 0.99, -0.205);
  g.add(topRail);

  const backWood = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.026, 20), mats.mahogany);
  backWood.rotation.x = Math.PI * 0.5;
  backWood.scale.set(1.0, 1.0, 1.26);
  backWood.position.set(0, 0.77, -0.218);
  g.add(backWood);

  const backPad = new THREE.Mesh(new THREE.SphereGeometry(0.172, 16, 12), mats.goldVelvet);
  backPad.scale.set(0.95, 1.22, 0.22);
  backPad.position.set(0, 0.77, -0.184);
  g.add(backPad);

  _phys?.registerProp(g, { kind: 'chair', radius: 0.29, mass: 0.90, toppleSpeed: 4.75, pivotOffset: 0.20 });
  return g;
}

/* ============================================================================
 * 4. SAPPHIRE RESTAURANT 2-LAYER CLOTH DINING TABLE SET (1:1 step_89.png!)
 *    Includes overhanging Black Base Skirt + 45°-Rotated Tan Cloth with 4 Draped
 *    Triangular Corner Flaps, Plates, Silverware, Glasses & Upright White Napkins!
 * ========================================================================== */

let _drapeCornerGeo = null;
function getTableCornerFlapGeo() {
  if (_drapeCornerGeo) return _drapeCornerGeo;
  const geo = new THREE.BufferGeometry();
  // Triangle hanging from table edge (-0.24..+0.24 at y=0, z=0) down to pointed tip (0, -0.22, 0.025)
  const verts = new Float32Array([
    -0.24, 0.0, 0.0,
     0.0, -0.21, 0.022,
     0.24, 0.0, 0.0,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  _drapeCornerGeo = geo;
  return geo;
}

export function createLuxuryDiningTableSet(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();

  addContactAO(g, 2.25, 2.25, 0, 0.004, 0);

  cylinder(g, 0.28, 0.32, 0.04, [0, 0.02, 0], mats.chrome, 16);
  cylinder(g, 0.055, 0.065, 0.70, [0, 0.37, 0], mats.chrome, 12);

  // 1) Square Tabletop (`1.18m`) + Deep Draped Jet-Black Base Tablecloth Skirt (`32cm` drop!)
  const blackBase = createBeveledSlab(1.18, 0.036, 1.18, 0.035, 0.01, ft.blackClothMat);
  blackBase.position.set(0, 0.752, 0);
  g.add(blackBase);
  for (const [sx, sz, w, d] of [
    [0, 0.588, 1.18, 0.016], [0, -0.588, 1.18, 0.016],
    [0.588, 0, 0.016, 1.18], [-0.588, 0, 0.016, 1.18],
  ]) {
    box(g, [w, 0.30, d], [sx, 0.605, sz], ft.blackClothMat);
  }

  // 2) 45°-Rotated Warm Camel-Tan Overlay Cloth + 4 Pointed Triangular Corner Flaps draping over the edges (1:1 step_89.png!)
  const tanTop = createBeveledSlab(0.86, 0.014, 0.86, 0.02, 0.004, ft.tanClothMat);
  tanTop.position.set(0, 0.776, 0);
  tanTop.rotation.y = Math.PI * 0.25;
  g.add(tanTop);

  const flapGeo = getTableCornerFlapGeo();
  for (const [fx, fz, ry] of [
    [0, 0.598, 0],
    [0, -0.598, Math.PI],
    [0.598, 0, Math.PI * 0.5],
    [-0.598, 0, -Math.PI * 0.5],
  ]) {
    const flap = new THREE.Mesh(flapGeo, ft.tanClothMat);
    flap.position.set(fx, 0.772, fz);
    flap.rotation.y = ry;
    g.add(flap);
  }

  // 3) Center White Tissue/Napkin Caddy + Orchid Vase + Cordless Glowing Brass Fine-Dining Lamp + 4 Place Settings!
  box(g, [0.13, 0.11, 0.09], [-0.08, 0.835, 0], ft.porcelainMat);
  cylinder(g, 0.025, 0.035, 0.16, [0.04, 0.86, -0.05], ft.porcelainMat, 10);
  cylinder(g, 0.012, 0.006, 0.14, [0.04, 0.98, -0.05], ft.foliageBrightMat, 6);
  // Cordless Warm Brass Fine-Dining Mushroom Lamp!
  cylinder(g, 0.042, 0.048, 0.014, [0.06, 0.79, 0.07], mats.goldTrim, 12);
  cylinder(g, 0.010, 0.010, 0.14, [0.06, 0.86, 0.07], mats.goldTrim, 8);
  const tShade = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.075, 14, 1, true), ft.amberSconceMat);
  tShade.position.set(0.06, 0.95, 0.07);
  g.add(tShade);

  for (const [px, pz, ry] of [
    [-0.39, 0, Math.PI * 0.5],
    [0.39, 0, -Math.PI * 0.5],
    [0, -0.39, 0],
    [0, 0.39, Math.PI],
  ]) {
    const setG = new THREE.Group();
    setG.position.set(px, 0.785, pz);
    setG.rotation.y = ry;
    cylinder(setG, 0.115, 0.085, 0.014, [0, 0.008, 0], ft.porcelainMat, 16);
    // Silver fork & knife flanking plate
    box(setG, [0.012, 0.004, 0.16], [-0.15, 0.004, 0], mats.chrome);
    box(setG, [0.012, 0.004, 0.16], [0.15, 0.004, 0], mats.chrome);
    // Upright folded white cloth napkin + crystal water tumbler
    const napkin = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.175, 6), ft.quiltMat);
    napkin.position.set(0, 0.098, 0);
    napkin.rotation.y = 0.35;
    setG.add(napkin);
    cylinder(setG, 0.028, 0.023, 0.095, [0.14, 0.05, -0.11], mats.clearGlass, 10);
    g.add(setG);
  }

  for (const [cx, cz, ry] of [
    [-0.82, 0, Math.PI * 0.5],
    [0.82, 0, -Math.PI * 0.5],
    [0, -0.82, 0],
    [0, 0.82, Math.PI],
  ]) {
    const ch = createCarvedDiningChair(mats);
    ch.position.set(cx, 0, cz);
    ch.rotation.y = ry;
    g.add(ch);
  }

  return g;
}

/* ============================================================================
 * 4B. SAPPHIRE BREAKFAST & DINNER BUFFET COUNTER (Domed Stainless Chafing Dishes!)
 * ========================================================================== */

export function createSapphireBuffetCounter(mats, length = 5.4) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();

  addContactAO(g, length + 0.5, 1.35, 0, 0.004, 0);
  box(g, [length, 0.90, 0.92], [0, 0.45, 0], mats.mahogany);
  for (let sx = -length * 0.46; sx <= length * 0.46; sx += 0.22) {
    box(g, [0.065, 0.82, 0.025], [sx, 0.45, 0.47], mats.warmWood);
  }
  box(g, [length - 0.1, 0.03, 0.02], [0, 0.86, 0.48], mats.ledWarm);
  const top = createBeveledSlab(length + 0.12, 0.06, 1.04, 0.04, 0.015, mats.blackGranite);
  top.position.set(0, 0.93, 0);
  g.add(top);

  const dishXs = [-length * 0.34, -length * 0.14, length * 0.06, length * 0.26];
  for (const dx of dishXs) {
    box(g, [0.58, 0.12, 0.42], [dx, 1.04, 0], mats.chrome);
    cylinder(g, 0.04, 0.04, 0.05, [dx, 0.98, 0], mats.ledWarm, 8);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.chrome);
    dome.scale.set(1.08, 0.68, 0.80);
    dome.position.set(dx, 1.10, 0);
    g.add(dome);
    box(g, [0.14, 0.02, 0.03], [dx, 1.28, 0.12], mats.goldTrim);
  }
  // International Hotel Brass & Tempered-Glass Buffet Sneeze-Guard Canopy!
  for (const px of [-length * 0.42, 0, length * 0.36]) {
    cylinder(g, 0.014, 0.014, 0.54, [px, 1.22, 0.36], mats.goldTrim, 8);
    cylinder(g, 0.014, 0.014, 0.54, [px, 1.22, -0.36], mats.goldTrim, 8);
  }
  box(g, [length * 0.84, 0.018, 0.78], [-length * 0.03, 1.49, 0], mats.clearGlass);

  const jx = length * 0.41;
  for (const [jz, col] of [[-0.18, 0xf59e0b], [0.18, 0xea580c]]) {
    cylinder(g, 0.09, 0.10, 0.08, [jx, 1.00, jz], mats.chrome, 12);
    cylinder(g, 0.085, 0.085, 0.26, [jx, 1.17, jz], new THREE.MeshStandardMaterial({ color: col, roughness: 0.25 }), 12);
    cylinder(g, 0.09, 0.09, 0.03, [jx, 1.31, jz], mats.chrome, 12);
  }
  for (let p = 0; p < 6; p++) {
    cylinder(g, 0.12, 0.11, 0.015, [-length * 0.44, 0.97 + p * 0.018, 0], ft.porcelainMat, 14);
  }

  return g;
}

/* ============================================================================
 * 4C. EXECUTIVE CONFERENCE BOARDROOM TABLE & TUFTED SWIVEL CHAIRS (1:1 step_69.png!)
 * ========================================================================== */

export function createExecutiveBoardroomChair(mats) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = box(g, [0.26, 0.024, 0.032], [Math.cos(a) * 0.13, 0.05, Math.sin(a) * 0.13], mats.chrome);
    leg.rotation.y = -a;
  }
  cylinder(g, 0.026, 0.03, 0.36, [0, 0.23, 0], mats.chrome, 10);
  const seat = createBeveledSlab(0.50, 0.085, 0.48, 0.06, 0.022, mats.darkLeather);
  seat.position.set(0, 0.45, 0);
  g.add(seat);
  // Plush 3-channel horizontal tufted leather backrest (1:1 step_69.png!)
  for (const [by, bh] of [[0.60, 0.21], [0.80, 0.21], [1.00, 0.20]]) {
    const seg = createBeveledSlab(0.48, bh, 0.09, 0.05, 0.022, mats.darkLeather);
    seg.position.set(0, by, -0.21 - (by - 0.60) * 0.06);
    seg.rotation.x = -0.08;
    g.add(seg);
  }
  for (const sx of [-0.26, 0.26]) {
    box(g, [0.028, 0.20, 0.028], [sx, 0.55, 0.10], mats.chrome);
    box(g, [0.038, 0.028, 0.34], [sx, 0.65, -0.05], mats.chrome);
    box(g, [0.052, 0.022, 0.24], [sx, 0.67, -0.04], mats.darkLeather);
  }
  _phys?.registerProp(g, { kind: 'chair', radius: 0.30, mass: 1.02, toppleSpeed: 4.90, pivotOffset: 0.21 });
  return g;
}

export function createConferenceBoardroomSet(mats, length = 9.4) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();

  addContactAO(g, length + 0.8, 3.1, 0, 0.004, 0);
  const legs = Math.max(2, Math.round(length / 2.6));
  for (let i = 0; i < legs; i++) {
    const lx = -length * 0.38 + (i / Math.max(1, legs - 1)) * (length * 0.76);
    box(g, [0.46, 0.70, 0.95], [lx, 0.35, 0], ft.ebonyWoodMat);
  }
  // Smooth satin matte dark-slate modular conference tabletop (NO pebble bump!) + panel leaf seams
  const top = createBeveledSlab(length, 0.055, 1.68, 0.04, 0.012, ft.slateTableMat);
  top.position.set(0, 0.73, 0);
  g.add(top);
  for (const sx of [-length * 0.25, 0, length * 0.25]) {
    box(g, [0.012, 0.004, 1.64], [sx, 0.76, 0], mats.blackGloss);
    box(g, [0.26, 0.006, 0.11], [sx + 0.6, 0.761, 0], mats.chrome);
  }

  const seatsPerSide = Math.floor((length - 0.8) / 0.92);
  for (let s = 0; s < seatsPerSide; s++) {
    const sx = -((seatsPerSide - 1) * 0.92) * 0.5 + s * 0.92;
    for (const [sz, ry, wz] of [[-1.12, 0, -0.52], [1.12, Math.PI, 0.52]]) {
      const ch = createExecutiveBoardroomChair(mats);
      ch.position.set(sx, 0, sz);
      ch.rotation.y = ry;
      g.add(ch);
      // Leather Executive Blotter Pad + White Notepad + Gooseneck Delegate Microphone + Mineral Water!
      box(g, [0.42, 0.008, 0.28], [sx, 0.762, wz * 1.12], mats.darkLeather);
      box(g, [0.18, 0.010, 0.22], [sx - 0.04, 0.768, wz * 1.12], mats.crispWhite);
      box(g, [0.09, 0.024, 0.11], [sx, 0.77, wz * 0.78], mats.blackGloss);
      const micStem = cylinder(g, 0.005, 0.006, 0.24, [sx, 0.88, wz * 0.82], mats.chrome, 6);
      micStem.rotation.x = wz < 0 ? -0.28 : 0.28;
      cylinder(g, 0.010, 0.009, 0.03, [sx, 0.99, wz * 0.88], mats.beaconRed, 8);
      cylinder(g, 0.032, 0.032, 0.19, [sx + 0.22, 0.855, wz], ft.mineralWaterMat, 10);
      cylinder(g, 0.033, 0.033, 0.048, [sx + 0.22, 0.85, wz], ft.royalBlueMat, 10);
      cylinder(g, 0.014, 0.014, 0.022, [sx + 0.22, 0.96, wz], mats.blackGloss, 8);
      if (s % 2 === 0) {
        cylinder(g, 0.04, 0.035, 0.06, [sx - 0.22, 0.79, wz * 0.55], mats.clearGlass, 10);
        const nap = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.15, 5), ft.quiltMat);
        nap.position.set(sx - 0.22, 0.85, wz * 0.55);
        g.add(nap);
      }
    }
  }
  // Head-of-Table VIP Chairman Executive Throne Chair + Open Aluminum Laptop!
  const chairHead = createExecutiveBoardroomChair(mats);
  chairHead.scale.set(1.12, 1.15, 1.12);
  chairHead.position.set(length * 0.5 + 0.42, 0, 0);
  chairHead.rotation.y = -Math.PI * 0.5;
  g.add(chairHead);
  box(g, [0.24, 0.010, 0.34], [length * 0.5 - 0.36, 0.768, 0], mats.chrome);
  const lapScr = box(g, [0.010, 0.22, 0.34], [length * 0.5 - 0.48, 0.87, 0], ft.pianoLacquerMat);
  lapScr.rotation.z = 0.24;
  return g;
}

/* ============================================================================
 * 4D. CHROME-FRAMED BANQUET CHAIR & CHECKERED VIP BANQUET TABLE (1:1 step_76.png!)
 * ========================================================================== */

export function createChromeBanquetChair(mats, isBlue = false) {
  const ft = getFurnitureTextures();
  const cMat = isBlue ? ft.royalBlueMat : ft.banquetRedMat;
  const g = new THREE.Group();
  for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
    cylinder(g, 0.015, 0.015, 0.44, [lx, 0.22, lz], mats.chrome, 8);
  }
  for (const sx of [-0.18, 0.18]) {
    cylinder(g, 0.015, 0.015, 0.50, [sx, 0.69, -0.18], mats.chrome, 8);
  }
  box(g, [0.38, 0.022, 0.022], [0, 0.93, -0.18], mats.chrome);
  box(g, [0.36, 0.018, 0.018], [0, 0.74, -0.18], mats.chrome);
  box(g, [0.36, 0.018, 0.018], [0, 0.60, -0.18], mats.chrome);
  const seat = createBeveledSlab(0.41, 0.058, 0.41, 0.04, 0.015, cMat);
  seat.position.set(0, 0.46, 0);
  g.add(seat);
  _phys?.registerProp(g, { kind: 'chair', radius: 0.27, mass: 0.78, toppleSpeed: 4.60, pivotOffset: 0.19 });
  return g;
}

export function createBanquetTableCluster(mats, isLongVip = false) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  if (isLongVip) {
    addContactAO(g, 5.2, 2.3, 0, 0.004, 0);
    // Pleated white banquet table skirt + top + wide red-and-white checkered runner (1:1 step_76.png!)
    const top = createBeveledSlab(4.8, 0.04, 1.12, 0.04, 0.01, ft.quiltMat);
    top.position.set(0, 0.73, 0);
    g.add(top);
    box(g, [4.76, 0.70, 1.08], [0, 0.36, 0], ft.quiltMat);
    box(g, [4.82, 0.014, 0.64], [0, 0.756, 0], ft.checkeredRunnerMat);
    box(g, [0.014, 0.26, 0.64], [-2.41, 0.62, 0], ft.checkeredRunnerMat);
    box(g, [0.014, 0.26, 0.64], [2.41, 0.62, 0], ft.checkeredRunnerMat);
    for (let x = -2.0; x <= 2.05; x += 0.68) {
      for (const [cz, ry, pz] of [[-0.82, 0, -0.36], [0.82, Math.PI, 0.36]]) {
        const ch = createChromeBanquetChair(mats, false);
        ch.position.set(x, 0, cz);
        ch.rotation.y = ry;
        g.add(ch);
        cylinder(g, 0.105, 0.08, 0.014, [x, 0.768, pz], ft.porcelainMat, 14);
        const nap = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.16, 5), ft.quiltMat);
        nap.position.set(x, 0.85, pz);
        g.add(nap);
      }
    }
    for (const cx of [-1.35, 0, 1.35]) {
      cylinder(g, 0.06, 0.08, 0.02, [cx, 0.77, 0], mats.goldTrim, 10);
      cylinder(g, 0.016, 0.022, 0.26, [cx, 0.90, 0], mats.goldTrim, 8);
      const rose = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), ft.banquetRedMat);
      rose.position.set(cx, 1.05, 0);
      g.add(rose);
    }
  } else {
    addContactAO(g, 2.1, 2.1, 0, 0.004, 0);
    cylinder(g, 0.06, 0.24, 0.72, [0, 0.36, 0], mats.chrome, 12);
    const cloth = createBeveledSlab(1.18, 0.04, 1.18, 0.04, 0.01, ft.quiltMat);
    cloth.position.set(0, 0.74, 0);
    g.add(cloth);
    // Golden Candelabra & Crimson Rose Floral Centerpiece on every Banquet Table!
    cylinder(g, 0.065, 0.085, 0.02, [0, 0.78, 0], mats.goldTrim, 12);
    cylinder(g, 0.016, 0.024, 0.24, [0, 0.90, 0], mats.goldTrim, 8);
    const bRose = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), ft.banquetRedMat);
    bRose.position.set(0, 1.03, 0);
    g.add(bRose);
    cylinder(g, 0.012, 0.012, 0.10, [0, 1.14, 0], mats.ledWarm, 6);
    for (const [sx, sz, w, d] of [
      [0, 0.585, 1.16, 0.016], [0, -0.585, 1.16, 0.016],
      [0.585, 0, 0.016, 1.16], [-0.585, 0, 0.016, 1.16],
    ]) {
      box(g, [w, 0.24, d], [sx, 0.62, sz], ft.quiltMat);
    }
    const run = createBeveledSlab(0.84, 0.014, 0.84, 0.02, 0.004, ft.checkeredRunnerMat);
    run.position.set(0, 0.768, 0);
    run.rotation.y = Math.PI * 0.25;
    g.add(run);
    const flapGeo = getTableCornerFlapGeo();
    for (const [fx, fz, ry] of [[0, 0.59, 0], [0, -0.59, Math.PI], [0.59, 0, Math.PI * 0.5], [-0.59, 0, -Math.PI * 0.5]]) {
      const fl = new THREE.Mesh(flapGeo, ft.checkeredRunnerMat);
      fl.position.set(fx, 0.765, fz);
      fl.rotation.y = ry;
      g.add(fl);
    }
    for (const [px, pz] of [[-0.36, 0], [0.36, 0], [0, -0.36], [0, 0.36]]) {
      cylinder(g, 0.10, 0.08, 0.014, [px, 0.78, pz], ft.porcelainMat, 12);
      const nap = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.14, 5), ft.quiltMat);
      nap.position.set(px, 0.85, pz);
      g.add(nap);
    }
    for (const [cx, cz, ry] of [[-0.82, 0, Math.PI * 0.5], [0.82, 0, -Math.PI * 0.5], [0, -0.82, 0], [0, 0.82, Math.PI]]) {
      const ch = createChromeBanquetChair(mats, true);
      ch.position.set(cx, 0, cz);
      ch.rotation.y = ry;
      g.add(ch);
    }
  }
  return g;
}

/* ============================================================================
 * 5. CHESTERFIELD TUFTED SOFA & SUITE FLORAL LIVING LOUNGE SET (step_87.png!)
 * ========================================================================== */

export function createChesterfieldSofa(mats, length = 3.2, useDarkLeather = false) {
  const uphMat = useDarkLeather ? mats.darkLeather : mats.goldVelvet;
  const g = new THREE.Group();

  addContactAO(g, length + 0.35, 1.15, 0, 0.004, 0);
  for (const [lx, lz] of [
    [-length * 0.5 + 0.14, -0.32], [length * 0.5 - 0.14, -0.32],
    [-length * 0.5 + 0.14, 0.32], [length * 0.5 - 0.14, 0.32],
  ]) {
    cylinder(g, 0.036, 0.022, 0.12, [lx, 0.06, lz], mats.mahogany, 8);
  }

  const base = createBeveledSlab(length - 0.04, 0.10, 0.86, 0.04, 0.012, mats.mahogany);
  base.position.set(0, 0.17, 0);
  g.add(base);

  const innerW = length - 0.44;
  const numCushions = Math.max(1, Math.round(innerW / 0.82));
  const cW = innerW / numCushions - 0.025;
  for (let i = 0; i < numCushions; i++) {
    const cx = -innerW * 0.5 + (i + 0.5) * (innerW / numCushions);
    const cush = createBeveledSlab(cW, 0.22, 0.76, 0.07, 0.035, uphMat);
    cush.position.set(cx, 0.33, 0.05);
    g.add(cush);
  }

  const back = createBeveledSlab(length - 0.10, 0.86, 0.20, 0.06, 0.035, uphMat);
  back.position.set(0, 0.66, -0.34);
  g.add(back);

  for (const side of [-1, 1]) {
    const ax = side * (length * 0.5 - 0.13);
    const armBody = createBeveledSlab(0.22, 0.44, 0.84, 0.04, 0.02, uphMat);
    armBody.position.set(ax, 0.44, 0.0);
    g.add(armBody);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.84, 14), uphMat);
    roll.rotation.x = Math.PI * 0.5;
    roll.position.set(ax, 0.66, 0.0);
    g.add(roll);
  }
  return g;
}

export function createSuiteFloralLoungeSet(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();

  const buildFloralSofaPiece = (len) => {
    const sg = new THREE.Group();
    const base = createBeveledSlab(len, 0.22, 0.86, 0.06, 0.022, ft.suiteFloralMat);
    base.position.set(0, 0.14, 0);
    sg.add(base);
    const numC = len > 1.4 ? 3 : 1;
    const inner = len - 0.38;
    for (let i = 0; i < numC; i++) {
      const cx = -inner * 0.5 + (i + 0.5) * (inner / numC);
      const seat = createBeveledSlab(inner / numC - 0.02, 0.18, 0.68, 0.06, 0.025, ft.suiteFloralMat);
      seat.position.set(cx, 0.34, 0.06);
      sg.add(seat);
    }
    const back = createBeveledSlab(len - 0.12, 0.60, 0.24, 0.07, 0.03, ft.suiteFloralMat);
    back.position.set(0, 0.63, -0.30);
    sg.add(back);
    for (const side of [-1, 1]) {
      const arm = createBeveledSlab(0.21, 0.50, 0.84, 0.06, 0.025, ft.suiteFloralMat);
      arm.position.set(side * (len * 0.5 - 0.105), 0.47, 0);
      sg.add(arm);
    }
    return sg;
  };

  addContactAO(g, 3.6, 2.8, 0, 0.004, 0.25);
  box(g, [2.85, 0.016, 2.15], [0, 0.009, 0.45], ft.suiteRugMat);
  for (const [lx, lz] of [[-0.58, 0.22], [0.58, 0.22], [-0.58, 0.78], [0.58, 0.78]]) {
    box(g, [0.09, 0.40, 0.09], [lx, 0.20, lz], ft.ebonyWoodMat);
  }
  const cTop = createBeveledSlab(1.38, 0.05, 0.72, 0.03, 0.01, ft.ebonyWoodMat);
  cTop.position.set(0, 0.42, 0.50);
  g.add(cTop);
  box(g, [0.24, 0.08, 0.14], [-0.15, 0.48, 0.50], ft.ebonyWoodMat);
  box(g, [0.08, 0.05, 0.06], [-0.15, 0.54, 0.50], mats.crispWhite);

  const mainSofa = buildFloralSofaPiece(2.15);
  mainSofa.position.set(0, 0, -0.58);
  g.add(mainSofa);

  const leftChair = buildFloralSofaPiece(0.96);
  leftChair.position.set(-1.55, 0, 0.52);
  leftChair.rotation.y = Math.PI * 0.5;
  g.add(leftChair);

  const rightChair = buildFloralSofaPiece(0.96);
  rightChair.position.set(1.55, 0, 0.52);
  rightChair.rotation.y = -Math.PI * 0.5;
  g.add(rightChair);

  return g;
}

/* ============================================================================
 * 6. 4K SMART TV MEDIA WALL, STUDY DESK & WARDROBE / MINIBAR
 * ========================================================================== */

export function createSmartTVConsole(mats, panelW = 2.4, tvW = 1.48) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();

  addContactAO(g, panelW + 0.3, 0.85, 0, 0.004, 0.24);
  box(g, [panelW, 3.05, 0.06], [0, 1.525, 0], mats.mahogany);
  const slatCount = Math.floor(panelW / 0.18);
  for (let i = 0; i <= slatCount; i++) {
    const sx = -panelW * 0.5 + 0.08 + i * ((panelW - 0.16) / Math.max(1, slatCount));
    box(g, [0.055, 3.02, 0.035], [sx, 1.52, 0.045], mats.warmWood);
  }
  box(g, [0.03, 2.95, 0.02], [-panelW * 0.5 - 0.02, 1.52, 0.02], mats.ledWarm);
  box(g, [0.03, 2.95, 0.02], [panelW * 0.5 + 0.02, 1.52, 0.02], mats.ledWarm);

  const tvH = tvW * 0.5625;
  const tvY = 1.68;
  box(g, [tvW + 0.06, tvH + 0.06, 0.045], [0, tvY, 0.095], mats.blackGloss);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(tvW, tvH), ft.tvScreenMat);
  screen.position.set(0, tvY, 0.122);
  g.add(screen);

  const sb = createBeveledSlab(tvW * 0.72, 0.075, 0.09, 0.02, 0.01, mats.blackGloss);
  sb.position.set(0, tvY - tvH * 0.5 - 0.14, 0.11);
  g.add(sb);

  const cW = Math.max(panelW * 0.88, tvW + 0.45);
  box(g, [cW, 0.36, 0.44], [0, 0.54, 0.26], mats.mahogany);
  const cTop = createBeveledSlab(cW + 0.04, 0.036, 0.48, 0.02, 0.008, ft.stripedMarbleMat);
  cTop.position.set(0, 0.74, 0.26);
  g.add(cTop);
  for (const dx of [-cW * 0.31, 0, cW * 0.31]) {
    box(g, [cW * 0.28, 0.24, 0.022], [dx, 0.54, 0.49], mats.warmWood);
    box(g, [0.16, 0.018, 0.024], [dx, 0.56, 0.51], mats.goldTrim);
  }
  return g;
}

export function createExecutiveStudyDesk(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();

  addContactAO(g, 1.75, 1.15, 0.05, 0.004, 0.22);
  box(g, [0.44, 0.72, 0.58], [-0.52, 0.36, 0], mats.mahogany);
  for (const dy of [0.20, 0.42, 0.62]) {
    box(g, [0.36, 0.16, 0.02], [-0.52, dy, 0.30], mats.warmWood);
    box(g, [0.12, 0.016, 0.022], [-0.52, dy, 0.32], mats.goldTrim);
  }
  for (const lz of [-0.24, 0.24]) {
    cylinder(g, 0.025, 0.020, 0.72, [0.68, 0.36, lz], mats.mahogany, 8);
  }
  const top = createBeveledSlab(1.52, 0.048, 0.64, 0.03, 0.01, mats.mahogany);
  top.position.set(0.02, 0.744, 0);
  g.add(top);

  box(g, [0.58, 0.010, 0.36], [0.22, 0.775, 0.04], mats.darkLeather);
  // Gold-embossed Hotel Directory Folder + Brass Desk Reading Lamp + Welcome Fruit Bowl!
  box(g, [0.24, 0.022, 0.30], [0.52, 0.782, 0.02], ft.ebonyWoodMat);
  box(g, [0.18, 0.025, 0.24], [0.52, 0.784, 0.02], mats.goldTrim);
  const dLamp = createTableLamp(mats);
  dLamp.scale.setScalar(0.76);
  dLamp.position.set(-0.08, 0.77, -0.14);
  g.add(dLamp);
  cylinder(g, 0.11, 0.06, 0.04, [0.52, 0.79, -0.18], ft.porcelainMat, 12);
  for (const [ox, oz, col] of [[0.49, -0.17, 0xf97316], [0.55, -0.17, 0xdc2626], [0.52, -0.21, 0x65a30d]]) {
    const fr = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 }));
    fr.position.set(ox, 0.825, oz);
    g.add(fr);
  }
  box(g, [0.42, 0.022, 0.28], [-0.46, 0.78, -0.06], ft.ebonyWoodMat);
  cylinder(g, 0.072, 0.086, 0.20, [-0.54, 0.89, -0.06], ft.porcelainMat, 14);
  cylinder(g, 0.036, 0.036, 0.22, [-0.36, 0.90, -0.10], ft.mineralWaterMat, 10);
  for (const cz of [-0.02, 0.10]) {
    cylinder(g, 0.036, 0.028, 0.07, [-0.36, 0.825, cz], ft.porcelainMat, 12);
  }

  box(g, [0.96, 1.24, 0.04], [0.05, 1.54, -0.27], mats.mahogany);
  box(g, [0.86, 1.14, 0.045], [0.05, 1.54, -0.245], ft.indoorMirrorMat);

  const cg = new THREE.Group();
  cg.position.set(0.22, 0, 0.64);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const arm = box(cg, [0.24, 0.024, 0.03], [Math.cos(a) * 0.12, 0.05, Math.sin(a) * 0.12], mats.chrome);
    arm.rotation.y = -a;
  }
  cylinder(cg, 0.025, 0.028, 0.38, [0, 0.24, 0], mats.chrome, 10);
  const cSeat = createBeveledSlab(0.46, 0.07, 0.44, 0.06, 0.02, mats.darkLeather);
  cSeat.position.set(0, 0.46, 0);
  cg.add(cSeat);
  const cBack = createBeveledSlab(0.44, 0.44, 0.07, 0.06, 0.02, mats.darkLeather);
  cBack.position.set(0, 0.72, 0.20);
  cg.add(cBack);
  g.add(cg);
  _phys?.registerProp(cg, { kind: 'chair', radius: 0.28, mass: 0.95, toppleSpeed: 4.85, pivotOffset: 0.20 });

  return g;
}

export function createWardrobeAndMinibar(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  addContactAO(g, 2.55, 0.90, 0.22, 0.004, 0);
  box(g, [1.10, 2.28, 0.60], [-0.45, 1.14, 0], mats.mahogany);
  for (const dx of [-0.72, -0.18]) {
    box(g, [0.48, 2.12, 0.024], [dx, 1.14, 0.315], mats.warmWood);
    cylinder(g, 0.012, 0.012, 0.42, [dx + (dx < -0.45 ? 0.18 : -0.18), 1.15, 0.345], mats.chrome, 8);
  }
  // Minibar Cabinet + Open International Hospitality Cubby w/ Electronic Digital Safe & Folded Bathrobes!
  box(g, [0.76, 1.68, 0.60], [0.52, 0.84, 0], mats.mahogany);
  const fridgeDoor = createBeveledSlab(0.68, 0.80, 0.06, 0.04, 0.018, mats.blackGloss);
  fridgeDoor.position.set(0.52, 0.47, 0.32);
  g.add(fridgeDoor);
  cylinder(g, 0.012, 0.012, 0.26, [0.26, 0.54, 0.37], mats.chrome, 8);
  // Electronic In-Room Digital Safe Box + Keypad + Folded White Plush Bathrobes
  box(g, [0.42, 0.24, 0.36], [0.48, 1.12, 0.12], mats.slateWall);
  box(g, [0.10, 0.08, 0.015], [0.56, 1.13, 0.305], mats.crispWhite);
  box(g, [0.03, 0.02, 0.018], [0.42, 1.16, 0.305], mats.ledWarm);
  box(g, [0.46, 0.14, 0.36], [0.50, 1.44, 0.12], ft.quiltMat);

  // Folding Chrome Luggage Rack (`Suitcase Stand`) + Wheeled Hard-Shell Travel Suitcase!
  for (const sx of [1.02, 1.54]) {
    const l1 = cylinder(g, 0.012, 0.012, 0.54, [sx, 0.25, 0.12], mats.chrome, 8);
    l1.rotation.x = 0.36;
    const l2 = cylinder(g, 0.012, 0.012, 0.54, [sx, 0.25, -0.02], mats.chrome, 8);
    l2.rotation.x = -0.36;
  }
  for (const sz of [-0.14, 0.05, 0.24]) {
    box(g, [0.56, 0.012, 0.045], [1.28, 0.48, sz], mats.blackGloss);
  }
  const suitcase = createBeveledSlab(0.52, 0.22, 0.38, 0.05, 0.02, ft.royalBlueMat);
  suitcase.position.set(1.28, 0.60, 0.05);
  g.add(suitcase);
  box(g, [0.53, 0.02, 0.39], [1.28, 0.60, 0.05], mats.chrome);
  return g;
}

/* ============================================================================
 * 7. AUTHENTIC HOTEL ROYAL ATTACHED BATHROOM (1:1 Agoda/Google photo step_43_shot_1.png!)
 * ========================================================================== */

export function createModernBathroom(mats, { omitDoor = false } = {}) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();

  // Gridded non-slip floor slab + stainless floor drain + bird-motif tiled walls + ceiling downlight!
  box(g, [2.25, 0.04, 1.85], [0, 0.02, 0], ft.bathFloorMat);
  box(g, [0.11, 0.008, 0.11], [0.02, 0.044, -0.32], mats.blackGloss);
  box(g, [2.28, 0.06, 1.88], [0, 2.44, 0], mats.crispWhite);
  cylinder(g, 0.10, 0.10, 0.03, [0.10, 2.40, 0.05], mats.ledWarm, 10);
  box(g, [2.25, 2.42, 0.08], [0, 1.23, -0.92], ft.bathTileMat);
  box(g, [0.08, 2.42, 1.85], [1.10, 1.23, 0], ft.bathTileMat);
  box(g, [0.08, 2.42, 1.85], [-1.10, 1.23, 0], ft.bathTileMat);
  // Front bathroom wall piers + lintel (+ static swung leaf only in standalone/non-doorSystem mode)
  box(g, [0.72, 2.42, 0.08], [-0.76, 1.23, 0.90], ft.wallpaperMat);
  box(g, [0.60, 2.42, 0.08], [0.82, 1.23, 0.90], ft.wallpaperMat);
  box(g, [0.94, 0.34, 0.08], [0.06, 2.27, 0.90], ft.wallpaperMat);
  if (!omitDoor) {
    const bDoor = box(g, [0.76, 2.08, 0.04], [-0.30, 1.05, 0.56], mats.mahogany);
    bDoor.rotation.y = 1.26;
  }

  // Left Walk-In Glass Shower Zone + Chrome Rain Shower
  box(g, [0.86, 0.05, 0.88], [-0.66, 0.05, -0.42], ft.porcelainMat);
  box(g, [0.035, 2.15, 0.88], [-0.22, 1.12, -0.42], mats.clearGlass);
  cylinder(g, 0.016, 0.016, 1.45, [-0.66, 1.45, -0.82], mats.chrome, 8);
  cylinder(g, 0.11, 0.09, 0.03, [-0.66, 2.16, -0.66], mats.chrome, 12);

  // Center-Right Cream Vanity Cabinet + Chrome-Framed Mirrored Lower Door + Striped Marble Top + Concave Oval Sink!
  box(g, [0.84, 0.78, 0.50], [0.46, 0.41, -0.62], ft.porcelainMat);
  box(g, [0.46, 0.62, 0.02], [0.54, 0.39, -0.365], mats.chrome);
  box(g, [0.40, 0.56, 0.025], [0.54, 0.39, -0.36], ft.indoorMirrorMat);
  box(g, [0.90, 0.055, 0.54], [0.46, 0.82, -0.61], ft.stripedMarbleMat);

  // Concave Ceramic Sink Bowl + Rim + Chrome Faucet + Pink Liquid Soap Dispenser (`step_43_shot_1.png`!)
  const sinkBowl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), ft.porcelainMat);
  sinkBowl.scale.set(1.25, 0.55, 0.90);
  sinkBowl.position.set(0.46, 0.86, -0.58);
  g.add(sinkBowl);
  const sinkRim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.024, 8, 20), ft.porcelainMat);
  sinkRim.rotation.x = Math.PI * 0.5;
  sinkRim.scale.set(1.25, 0.90, 1.0);
  sinkRim.position.set(0.46, 0.86, -0.58);
  g.add(sinkRim);
  cylinder(g, 0.015, 0.018, 0.15, [0.46, 0.92, -0.76], mats.chrome, 8);
  box(g, [0.02, 0.02, 0.10], [0.46, 0.98, -0.72], mats.chrome);
  cylinder(g, 0.028, 0.032, 0.09, [0.68, 0.89, -0.72], new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.3 }), 10);

  // Silver-Framed Wall Mirror + Recessed Glass-Shelved Toiletry Niche w/ Bottles + Towel Ring & White Towel!
  box(g, [0.76, 0.94, 0.03], [0.36, 1.48, -0.87], mats.chrome);
  box(g, [0.70, 0.88, 0.035], [0.36, 1.48, -0.85], ft.indoorMirrorMat);
  for (const sy of [1.12, 1.42, 1.72]) {
    box(g, [0.28, 0.018, 0.14], [0.90, sy, -0.82], mats.clearGlass);
    cylinder(g, 0.016, 0.016, 0.075, [0.88, sy + 0.048, -0.82], ft.porcelainMat, 8);
    cylinder(g, 0.014, 0.014, 0.065, [0.95, sy + 0.042, -0.82], mats.goldTrim, 8);
  }
  const tRing = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.011, 6, 14), mats.chrome);
  tRing.rotation.y = Math.PI * 0.5;
  tRing.position.set(1.04, 1.56, -0.32);
  g.add(tRing);
  box(g, [0.04, 0.40, 0.22], [1.03, 1.33, -0.32], ft.quiltMat);
  box(g, [0.54, 0.02, 0.04], [-0.14, 1.66, -0.86], mats.chrome);

  // Sculpted Western Porcelain Toilet w/ Raised Seat Lid + Bidet Spray + Toilet Roll + Hairdryer + Bath Mat!
  cylinder(g, 0.17, 0.13, 0.36, [0.72, 0.22, 0.36], ft.porcelainMat, 14);
  const seatRing = createBeveledSlab(0.38, 0.048, 0.46, 0.15, 0.018, ft.porcelainMat);
  seatRing.position.set(0.72, 0.41, 0.34);
  g.add(seatRing);
  const raisedLid = createBeveledSlab(0.36, 0.42, 0.032, 0.14, 0.01, ft.porcelainMat);
  raisedLid.position.set(0.72, 0.64, 0.52);
  raisedLid.rotation.x = -0.12;
  g.add(raisedLid);
  const tank = createBeveledSlab(0.38, 0.40, 0.17, 0.04, 0.02, ft.porcelainMat);
  tank.position.set(0.72, 0.64, 0.63);
  g.add(tank);
  // Toilet paper roll + Bidet push-shower + Wall-mounted Hotel Hairdryer + Folded Overhead Towels + Terry Bath Mat!
  cylinder(g, 0.055, 0.055, 0.11, [1.02, 0.68, 0.22], ft.quiltMat, 12);
  cylinder(g, 0.018, 0.018, 0.12, [1.02, 0.52, 0.48], mats.chrome, 8);
  box(g, [0.09, 0.18, 0.11], [-0.08, 1.38, -0.84], mats.crispWhite);
  cylinder(g, 0.032, 0.028, 0.15, [-0.08, 1.38, -0.78], mats.blackGloss, 10);
  box(g, [0.46, 0.12, 0.22], [-0.14, 1.74, -0.78], ft.quiltMat);
  box(g, [0.58, 0.016, 0.38], [0.12, 0.048, -0.22], ft.quiltMat);
  cylinder(g, 0.125, 0.095, 0.27, [0.34, 0.155, 0.56], ft.royalBlueMat, 14);

  return g;
}

/* ============================================================================
 * 8. INTERNATIONAL HOTEL HOSPITALITY, CORRIDOR, GYM, BAKERY & SKY BAR KIT
 * ========================================================================== */

export function createBellhopLuggageCart(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  addContactAO(g, 1.35, 0.85, 0, 0.004, 0);
  // Red velvet carpeted deck with brass bumper rim & 4 caster wheels
  const deck = createBeveledSlab(1.12, 0.07, 0.64, 0.08, 0.015, mats.goldTrim);
  deck.position.set(0, 0.16, 0);
  g.add(deck);
  box(g, [1.04, 0.02, 0.56], [0, 0.20, 0], mats.redCarpet);
  for (const [wx, wz] of [[-0.42, -0.22], [0.42, -0.22], [-0.42, 0.22], [0.42, 0.22]]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.035, 12), mats.blackGloss);
    wh.rotation.x = Math.PI * 0.5;
    wh.position.set(wx, 0.065, wz);
    g.add(wh);
  }
  // Classic Curved Brass Birdcage Arch + Top Finial Ball!
  for (const sx of [-0.48, 0.48]) {
    for (const sz of [-0.24, 0.24]) {
      cylinder(g, 0.018, 0.018, 1.18, [sx, 0.78, sz], mats.goldTrim, 10);
    }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 8, 16, Math.PI), mats.goldTrim);
    arch.rotation.y = Math.PI * 0.5;
    arch.position.set(sx, 1.37, 0);
    g.add(arch);
  }
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.98, 10), mats.goldTrim);
  topBar.rotation.z = Math.PI * 0.5;
  topBar.position.set(0, 1.61, 0);
  g.add(topBar);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), mats.goldTrim);
  finial.position.set(0, 1.69, 0);
  g.add(finial);

  // 3 Stacked International Guest Suitcases on the Trolley!
  const s1 = createBeveledSlab(0.54, 0.24, 0.40, 0.04, 0.015, mats.darkLeather);
  s1.position.set(-0.18, 0.33, 0);
  g.add(s1);
  const s2 = createBeveledSlab(0.46, 0.20, 0.34, 0.04, 0.015, ft.ebonyWoodMat);
  s2.position.set(-0.16, 0.55, 0);
  g.add(s2);
  const s3 = createBeveledSlab(0.32, 0.48, 0.26, 0.04, 0.015, ft.banquetRedMat);
  s3.position.set(0.28, 0.45, 0);
  g.add(s3);
  _phys?.registerProp(g, { kind: 'trolley', radius: 0.48, mass: 1.95, canTopple: false });
  return g;
}

export function createVelvetRopeStanchions(mats, count = 3, spacing = 1.45) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  const total = (count - 1) * spacing;
  for (let i = 0; i < count; i++) {
    const z = -total * 0.5 + i * spacing;
    cylinder(g, 0.15, 0.17, 0.03, [0, 0.015, z], mats.goldTrim, 14);
    cylinder(g, 0.022, 0.022, 0.88, [0, 0.46, z], mats.goldTrim, 10);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), mats.goldTrim);
    ball.position.set(0, 0.92, z);
    g.add(ball);
    if (i < count - 1) {
      const segs = 10;
      const curvePts = [];
      for (let k = 0; k <= segs; k++) {
        const t = k / segs;
        curvePts.push(new THREE.Vector3(0, 0.84 - Math.sin(t * Math.PI) * 0.18, z + t * spacing));
      }
      const ropeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), 12, 0.018, 8, false);
      g.add(new THREE.Mesh(ropeGeo, ft.banquetRedMat));
    }
  }
  _phys?.registerProp(g, { kind: 'stanchion', radius: 0.40, mass: 1.10, toppleSpeed: 4.85, pivotOffset: 0.17 });
  return g;
}

export function createWorldClocksAndForexBoard(mats) {
  const g = new THREE.Group();
  // 4 Gold-Bezel International World Time-Zone Clocks (`KHULNA`, `LONDON`, `NEW YORK`, `DUBAI`) tightly spaced on Reception Wall!
  const zones = [
    ['KHULNA', 10, 10],
    ['LONDON', 4, 10],
    ['NEW YORK', 11, 10],
    ['DUBAI', 8, 10],
  ];
  zones.forEach(([city, hr, mn], idx) => {
    const cz = -1.08 + idx * 0.72;
    const cc = document.createElement('canvas');
    cc.width = 192; cc.height = 192;
    const ctx = cc.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(96, 96, 90, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 8; ctx.stroke();
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * Math.PI * 2;
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = h % 3 === 0 ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(96 + Math.sin(a) * 68, 96 - Math.cos(a) * 68);
      ctx.lineTo(96 + Math.sin(a) * 78, 96 - Math.cos(a) * 78);
      ctx.stroke();
    }
    const ha = ((hr % 12) / 12) * Math.PI * 2;
    const ma = (mn / 60) * Math.PI * 2;
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(96, 96); ctx.lineTo(96 + Math.sin(ha) * 44, 96 - Math.cos(ha) * 44); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(96, 96); ctx.lineTo(96 + Math.sin(ma) * 62, 96 - Math.cos(ma) * 62); ctx.stroke();
    const cTex = new THREE.CanvasTexture(cc); cTex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.21, 20), new THREE.MeshBasicMaterial({ map: cTex }));
    face.position.set(0.03, 0.34, cz);
    face.rotation.y = Math.PI * 0.5;
    g.add(face);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.018, 8, 22), mats.goldTrim);
    rim.position.set(0.02, 0.34, cz);
    rim.rotation.y = Math.PI * 0.5;
    g.add(rim);

    const lc = document.createElement('canvas');
    lc.width = 192; lc.height = 48;
    const lctx = lc.getContext('2d');
    lctx.fillStyle = '#1e293b'; lctx.fillRect(0, 0, 192, 48);
    lctx.strokeStyle = '#facc15'; lctx.lineWidth = 3; lctx.strokeRect(2, 2, 188, 44);
    lctx.fillStyle = '#facc15'; lctx.font = '800 24px "Manrope", sans-serif'; lctx.textAlign = 'center';
    lctx.fillText(city, 96, 33);
    const lTex = new THREE.CanvasTexture(lc); lTex.colorSpace = THREE.SRGBColorSpace;
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.09), new THREE.MeshBasicMaterial({ map: lTex }));
    lbl.position.set(0.03, 0.02, cz);
    lbl.rotation.y = Math.PI * 0.5;
    g.add(lbl);
  });

  // Authorized Digital Foreign Currency Exchange Board + Brass Key-Card Pigeonhole Rack!
  const fc = document.createElement('canvas');
  fc.width = 384; fc.height = 448;
  const fctx = fc.getContext('2d');
  fctx.fillStyle = '#090d16'; fctx.fillRect(0, 0, 384, 448);
  fctx.strokeStyle = '#d4af37'; fctx.lineWidth = 8; fctx.strokeRect(4, 4, 376, 440);
  fctx.fillStyle = '#facc15'; fctx.font = '900 24px "Manrope", sans-serif'; fctx.textAlign = 'center';
  fctx.fillText('FOREIGN EXCHANGE', 192, 42);
  fctx.fillStyle = '#94a3b8'; fctx.font = '700 14px "Manrope", sans-serif';
  fctx.fillText('CURRENCY       BUY (BDT)    SELL', 192, 76);
  [
    ['USD  $', '119.50', '120.80'],
    ['EUR  €', '129.20', '131.00'],
    ['GBP  £', '151.40', '153.20'],
    ['SAR  ﷼', '31.80', '32.40'],
    ['SGD S$', '89.10', '90.40'],
    ['INR  ₹', '1.41', '1.45'],
  ].forEach(([cur, buy, sell], idx) => {
    const ry = 122 + idx * 52;
    fctx.fillStyle = '#111827'; fctx.fillRect(20, ry - 28, 344, 40);
    fctx.fillStyle = '#f8fafc'; fctx.font = '800 21px "Manrope", monospace'; fctx.textAlign = 'left';
    fctx.fillText(cur, 34, ry);
    fctx.fillStyle = '#4ade80'; fctx.fillText(buy, 168, ry);
    fctx.fillStyle = '#f87171'; fctx.fillText(sell, 286, ry);
  });
  const fTex = new THREE.CanvasTexture(fc); fTex.colorSpace = THREE.SRGBColorSpace;
  box(g, [0.05, 1.16, 0.96], [0.02, -0.78, -2.55], mats.goldTrim);
  const fxBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(0.90, 1.10),
    new THREE.MeshStandardMaterial({ map: fTex, emissive: 0xffffff, emissiveMap: fTex, emissiveIntensity: 0.55 }),
  );
  fxBoard.position.set(0.05, -0.78, -2.55);
  fxBoard.rotation.y = Math.PI * 0.5;
  g.add(fxBoard);

  // Brass & Mahogany Room Key-Card Pigeonhole Cabinet (`5x4` slots behind Receptionist!)
  box(g, [0.10, 0.78, 1.12], [0.04, -0.82, 0.55], mats.mahogany);
  box(g, [0.11, 0.82, 1.16], [0.02, -0.82, 0.55], mats.goldTrim);
  for (let r = -0.28; r <= 0.29; r += 0.19) {
    box(g, [0.12, 0.015, 1.08], [0.05, -0.82 + r, 0.55], mats.goldTrim);
  }
  return g;
}

export function createCrystalLobbyChandelier(mats, radius = 1.15) {
  const g = new THREE.Group();
  cylinder(g, 0.18, 0.22, 0.06, [0, 0, 0], mats.goldTrim, 16);
  for (const [tierIdx, [rMul, yDrop]] of [[1.0, -0.26], [0.68, -0.50], [0.38, -0.72]].entries()) {
    const r = radius * rMul;
    const brassRing = new THREE.Mesh(new THREE.TorusGeometry(r, 0.026, 8, 28), mats.goldTrim);
    brassRing.rotation.x = Math.PI * 0.5;
    brassRing.position.y = yDrop;
    g.add(brassRing);
    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(r * 0.96, 0.032, 8, 28), mats.ledWarm);
    glowRing.rotation.x = Math.PI * 0.5;
    glowRing.position.y = yDrop - 0.04;
    g.add(glowRing);
    const drops = 14 - tierIdx * 3;
    for (let d = 0; d < drops; d++) {
      const a = (d / drops) * Math.PI * 2;
      cylinder(g, 0.016, 0.006, 0.16, [Math.cos(a) * r, yDrop - 0.12, Math.sin(a) * r], mats.ledWarm, 6);
    }
  }
  return g;
}

export function createBakeryCoffeeBar(mats, length = 3.4) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  addContactAO(g, length + 0.4, 1.2, 0, 0.004, 0);
  // Lower Walnut Counter + Illuminated Glass Pastry/Cake Vitrine + Commercial Espresso Machine!
  box(g, [length, 0.88, 0.84], [0, 0.44, 0], mats.mahogany);
  box(g, [length + 0.08, 0.05, 0.90], [0, 0.90, 0], ft.stripedMarbleMat);
  // Glass Pastry Showcase on Left Half (`1.65m`)
  box(g, [1.65, 0.52, 0.68], [-0.72, 1.18, 0.04], mats.clearGlass);
  box(g, [1.67, 0.03, 0.70], [-0.72, 1.44, 0.04], mats.chrome);
  box(g, [1.55, 0.02, 0.04], [-0.72, 1.41, 0.24], mats.ledWarm);
  for (const sy of [1.06, 1.24]) {
    box(g, [1.58, 0.015, 0.56], [-0.72, sy, 0.04], mats.clearGlass);
  }
  // Colorful 3D Artisanal Cakes, Cheesecakes & Pastries inside the chilled glass vitrine!
  for (const [cx, cy, col] of [
    [-1.25, 1.12, 0x7c2d12], [-0.85, 1.12, 0xfef08a], [-0.45, 1.12, 0xfda4af], [-0.10, 1.12, 0xd97706],
    [-1.15, 1.30, 0xfca5a5], [-0.72, 1.30, 0xfde047], [-0.28, 1.30, 0x92400e],
  ]) {
    cylinder(g, 0.11, 0.11, 0.09, [cx, cy, 0.04], new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }), 12);
    cylinder(g, 0.12, 0.12, 0.012, [cx, cy - 0.05, 0.04], ft.porcelainMat, 12);
  }
  // Dual-Group Italian Chrome Commercial Espresso Machine + Grinder on Right Half!
  box(g, [0.68, 0.46, 0.48], [0.78, 1.15, -0.04], mats.chrome);
  box(g, [0.64, 0.08, 0.12], [0.78, 1.34, 0.18], mats.goldTrim);
  cylinder(g, 0.09, 0.07, 0.42, [1.32, 1.13, -0.04], mats.blackGloss, 10);
  return g;
}

export function createBanquetVIPStage(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  // Elevated Red-Carpeted VIP Gala / Bridal Stage (`5.2m × 2.2m`) with Gold Trim!
  box(g, [5.2, 0.28, 2.2], [0, 0.14, 0], mats.mahogany);
  box(g, [5.16, 0.025, 2.16], [0, 0.29, 0], mats.redCarpet);
  box(g, [5.24, 0.04, 2.24], [0, 0.27, 0], mats.goldTrim);
  // Backdrop Quilted Gold-and-Ivory Panel + Carved Jali Side Wings + Royal VIP Sofa!
  box(g, [4.8, 2.85, 0.12], [0, 1.70, -0.96], mats.goldVelvet);
  for (const sx of [-1.85, 1.85]) {
    box(g, [0.85, 2.88, 0.15], [sx, 1.71, -0.92], mats.mahogany);
    const jl = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 2.10), ft.jaliPanelMat);
    jl.position.set(sx, 1.72, -0.83);
    g.add(jl);
    // Twin PA Concert Speaker Stacks + Floral Pedestals!
    box(g, [0.46, 1.15, 0.42], [sx * 1.26, 0.86, 0.35], mats.blackGloss);
    cylinder(g, 0.14, 0.18, 0.72, [sx * 0.78, 0.64, 0.42], mats.goldTrim, 12);
    const bouquet = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), ft.banquetRedMat);
    bouquet.position.set(sx * 0.78, 1.12, 0.42);
    g.add(bouquet);
  }
  const vipSofa = createChesterfieldSofa(mats, 2.35, false);
  vipSofa.position.set(0, 0.29, -0.22);
  g.add(vipSofa);
  return g;
}

export function createHousekeepingTrolley(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  addContactAO(g, 1.35, 0.72, 0, 0.004, 0);
  box(g, [1.18, 0.06, 0.56], [0, 0.14, 0], mats.slateWall);
  for (const [wx, wz] of [[-0.48, -0.22], [0.48, -0.22], [-0.48, 0.22], [0.48, 0.22]]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10), mats.blackGloss);
    wh.rotation.x = Math.PI * 0.5;
    wh.position.set(wx, 0.06, wz);
    g.add(wh);
  }
  box(g, [0.74, 0.92, 0.52], [-0.04, 0.62, 0], mats.mahogany);
  // Fresh stacked crisp white bath towels & bedsheets on shelves + brown canvas laundry bag!
  for (const sy of [0.36, 0.66, 0.92]) {
    box(g, [0.66, 0.16, 0.46], [-0.04, sy, 0], ft.quiltMat);
  }
  box(g, [0.26, 0.78, 0.44], [0.46, 0.58, 0], mats.brownCurtain);
  box(g, [0.70, 0.08, 0.48], [-0.04, 1.12, 0], mats.warmWood);
  for (let bx = -0.26; bx <= 0.18; bx += 0.11) {
    cylinder(g, 0.022, 0.022, 0.11, [bx, 1.20, 0], ft.porcelainMat, 8);
  }
  _phys?.registerProp(g, { kind: 'trolley', radius: 0.45, mass: 1.80, canTopple: false });
  return g;
}

export function createCorridorSafetyKit(mats) {
  const g = new THREE.Group();
  // Recessed Red Fire Hose & Extinguisher Safety Cabinet!
  box(g, [0.68, 0.88, 0.14], [0, 1.38, 0], mats.herlanRed);
  box(g, [0.56, 0.74, 0.02], [0, 1.38, 0.075], mats.clearGlass);
  const hose = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 18), mats.crispWhite);
  hose.position.set(-0.08, 1.42, 0.03);
  g.add(hose);
  cylinder(g, 0.06, 0.06, 0.38, [0.16, 1.30, 0.03], mats.herlanRed, 10);

  // Illuminated Green International "EXIT / জরুরি নির্গমন" Sign!
  const ec = document.createElement('canvas');
  ec.width = 256; ec.height = 96;
  const ectx = ec.getContext('2d');
  ectx.fillStyle = '#059669'; ectx.fillRect(0, 0, 256, 96);
  ectx.strokeStyle = '#ffffff'; ectx.lineWidth = 6; ectx.strokeRect(4, 4, 248, 88);
  ectx.fillStyle = '#ffffff'; ectx.font = '900 40px "Manrope", sans-serif'; ectx.textAlign = 'center';
  ectx.fillText('EXIT ➔', 128, 52);
  ectx.font = '700 18px "Noto Sans Bengali", sans-serif';
  ectx.fillText('জরুরি নির্গমন', 128, 80);
  const eTex = new THREE.CanvasTexture(ec); eTex.colorSpace = THREE.SRGBColorSpace;
  const exitBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.22, 0.05),
    new THREE.MeshStandardMaterial({ map: eTex, emissive: 0x34d399, emissiveMap: eTex, emissiveIntensity: 0.85 }),
  );
  exitBox.position.set(0, 2.52, 0.03);
  g.add(exitBox);
  return g;
}

export function createHotelFitnessGymKit(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();

  // Dark shock-absorbing rubber gym flooring mat (`7.2m × 5.4m`) with brushed aluminum transition edging!
  box(g, [7.2, 0.022, 5.4], [-0.2, 0.011, 0], mats.slateWall);
  box(g, [7.26, 0.014, 5.46], [-0.2, 0.007, 0], mats.chrome);

  // 1) Commercial Multi-Station Cable Lat-Pulldown & Olympic Barbell Power Cage (`x = -2.95, z = -0.35`)!
  {
    const cg = new THREE.Group();
    cg.position.set(-2.95, 0.02, -0.35);
    for (const [ux, uz] of [[-0.58, -0.52], [0.58, -0.52], [-0.58, 0.52], [0.58, 0.52]]) {
      box(cg, [0.065, 2.22, 0.065], [ux, 1.11, uz], mats.blackGloss);
    }
    box(cg, [1.24, 0.065, 0.065], [0, 2.20, -0.52], mats.blackGloss);
    box(cg, [1.24, 0.065, 0.065], [0, 2.20, 0.52], mats.blackGloss);
    box(cg, [0.065, 0.065, 1.10], [-0.58, 2.20, 0], mats.blackGloss);
    box(cg, [0.065, 0.065, 1.10], [0.58, 2.20, 0], mats.blackGloss);
    // Chrome pull-up bar + Lat pulldown cable & wide curved lat bar + Stacked iron weight plates!
    const pullBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.16, 10), mats.chrome);
    pullBar.rotation.z = Math.PI * 0.5;
    pullBar.position.set(0, 2.12, 0.52);
    cg.add(pullBar);
    for (const gx of [-0.14, 0.14]) {
      cylinder(cg, 0.012, 0.012, 2.05, [gx, 1.08, -0.48], mats.chrome, 8);
    }
    for (let wp = 0; wp < 10; wp++) {
      box(cg, [0.42, 0.038, 0.18], [0, 0.22 + wp * 0.052, -0.48], mats.blackGloss);
    }
    // Olympic 2.1m Chrome Barbell racked at chest height with 20kg & 15kg Bumper Plates!
    const barbell = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 2.08, 12), mats.chrome);
    barbell.rotation.z = Math.PI * 0.5;
    barbell.position.set(0, 1.32, 0.56);
    cg.add(barbell);
    for (const sgn of [-1, 1]) {
      for (const [off, rP, col] of [[0.72, 0.22, ft.royalBlueMat], [0.78, 0.18, mats.blackGloss], [0.83, 0.14, ft.banquetRedMat]]) {
        const pl = new THREE.Mesh(new THREE.CylinderGeometry(rP, rP, 0.038, 18), col);
        pl.rotation.z = Math.PI * 0.5;
        pl.position.set(sgn * off, 1.32, 0.56);
        cg.add(pl);
      }
    }
    g.add(cg);
  }

  // 2) 3 Commercial Motorized Treadmills with Inclined HD Touch Consoles facing the Mirror!
  for (const tx of [-1.35, -0.15, 1.05]) {
    const tg = new THREE.Group();
    tg.position.set(tx, 0.02, -1.15);
    box(tg, [0.82, 0.14, 1.88], [0, 0.08, 0], mats.blackGloss);
    box(tg, [0.60, 0.022, 1.66], [0, 0.155, 0.04], mats.slateWall);
    box(tg, [0.80, 0.18, 0.34], [0, 0.14, -0.76], mats.slateWall);
    for (const sx of [-0.35, 0.35]) {
      const post = cylinder(tg, 0.028, 0.034, 1.18, [sx, 0.64, -0.78], mats.chrome, 8);
      post.rotation.x = 0.15;
      box(tg, [0.05, 0.04, 0.58], [sx, 1.12, -0.52], mats.blackGloss);
    }
    const consoleHead = box(tg, [0.76, 0.34, 0.22], [0, 1.26, -0.70], mats.blackGloss);
    consoleHead.rotation.x = -0.45;
    const screen = box(tg, [0.46, 0.20, 0.02], [0, 1.28, -0.59], ft.tvScreenMat);
    screen.rotation.x = -0.45;
    g.add(tg);
  }

  // 3) 2 Sculpted Ergonomic Commercial Spin Bikes (Triangular Frame, Chrome Flywheel, Brake Caliper & Bullhorn Bars!)
  for (const bx of [2.15, 2.95]) {
    const bg = new THREE.Group();
    bg.position.set(bx, 0.02, -0.95);
    box(bg, [0.50, 0.035, 0.08], [0, 0.02, -0.46], mats.blackGloss);
    box(bg, [0.50, 0.035, 0.08], [0, 0.02, 0.46], mats.blackGloss);
    box(bg, [0.06, 0.04, 0.96], [0, 0.03, 0], mats.chrome);
    // Heavy Chrome Perimeter-Weighted Flywheel + Red Tension Knob
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.045, 20), mats.chrome);
    wheel.rotation.z = Math.PI * 0.5;
    wheel.position.set(0, 0.30, -0.34);
    bg.add(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12), mats.blackGloss);
    hub.rotation.z = Math.PI * 0.5;
    hub.position.set(0, 0.30, -0.34);
    bg.add(hub);
    // Diagonal Frame Tubes + Crank Housing + Pedals + Saddle + Curved Bullhorn Triathlon Handlebars + Console!
    const downTube = box(bg, [0.048, 0.68, 0.055], [0, 0.44, -0.10], ft.banquetRedMat);
    downTube.rotation.x = 0.65;
    const seatPost = box(bg, [0.045, 0.72, 0.05], [0, 0.48, 0.22], mats.blackGloss);
    seatPost.rotation.x = -0.22;
    const saddle = createBeveledSlab(0.18, 0.06, 0.28, 0.05, 0.015, mats.darkLeather);
    saddle.position.set(0, 0.84, 0.30);
    bg.add(saddle);
    const headPost = box(bg, [0.045, 0.86, 0.05], [0, 0.54, -0.32], mats.chrome);
    headPost.rotation.x = -0.14;
    const barCross = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.44, 10), mats.blackGloss);
    barCross.rotation.z = Math.PI * 0.5;
    barCross.position.set(0, 0.96, -0.30);
    bg.add(barCross);
    for (const hx of [-0.20, 0.20]) {
      const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 8), mats.blackGloss);
      horn.rotation.x = Math.PI * 0.42;
      horn.position.set(hx, 0.99, -0.40);
      bg.add(horn);
      box(bg, [0.09, 0.018, 0.12], [hx * 0.65, 0.22, 0.02 + (hx < 0 ? -0.08 : 0.08)], mats.blackGloss);
    }
    const bikeScreen = box(bg, [0.14, 0.10, 0.02], [0, 1.03, -0.34], ft.tvScreenMat);
    bikeScreen.rotation.x = -0.52;
    cylinder(bg, 0.035, 0.035, 0.08, [0, 0.68, -0.14], ft.banquetRedMat, 8);
    g.add(bg);
  }

  // 4) 2-Tier Chrome Hex-Dumbbell Free-Weight Rack + Adjustable Inclined Leather Bench + Stability Balls!
  for (const sx of [-2.4, -0.6]) {
    box(g, [0.08, 0.78, 0.48], [sx, 0.40, 1.78], mats.blackGloss);
  }
  for (const sy of [0.38, 0.72]) {
    box(g, [1.92, 0.04, 0.36], [-1.5, sy, 1.78], mats.chrome);
    for (let wx = -2.25; wx <= -0.75; wx += 0.30) {
      cylinder(g, 0.065, 0.065, 0.24, [wx, sy + 0.08, 1.78], mats.blackGloss, 6);
    }
  }
  // Open-Frame Adjustable Inclined Leather Workout Bench (NO solid box underneath!)
  box(g, [0.42, 0.04, 0.06], [0.75, 0.04, 0.95], mats.blackGloss);
  box(g, [0.42, 0.04, 0.06], [0.75, 0.04, 1.85], mats.blackGloss);
  box(g, [0.06, 0.05, 0.96], [0.75, 0.06, 1.40], mats.blackGloss);
  cylinder(g, 0.028, 0.028, 0.38, [0.75, 0.24, 1.08], mats.chrome, 8);
  cylinder(g, 0.028, 0.028, 0.38, [0.75, 0.24, 1.68], mats.chrome, 8);
  const benchSeat = createBeveledSlab(0.34, 0.065, 0.38, 0.04, 0.015, mats.darkLeather);
  benchSeat.position.set(0.75, 0.44, 1.12);
  g.add(benchSeat);
  const benchBack = createBeveledSlab(0.34, 0.065, 0.78, 0.04, 0.015, mats.darkLeather);
  benchBack.position.set(0.75, 0.62, 1.64);
  benchBack.rotation.x = 0.48;
  g.add(benchBack);

  // Swiss Stability Exercise Balls (`65cm` interactive rolling spheres!) + East-Side Chilled Water Cooler & Open Towel Rack!
  for (const [sx, sz, bMat] of [[-3.05, 1.65, ft.royalBlueMat], [-2.55, 1.15, ft.banquetRedMat]]) {
    const ballG = new THREE.Group();
    ballG.position.set(sx, 0.30, sz);
    ballG.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), bMat));
    const eqBand = new THREE.Mesh(new THREE.TorusGeometry(0.278, 0.013, 6, 20), mats.crispWhite);
    eqBand.rotation.x = Math.PI * 0.5;
    ballG.add(eqBand);
    const merBand = new THREE.Mesh(new THREE.TorusGeometry(0.278, 0.010, 6, 20), mats.crispWhite);
    ballG.add(merBand);
    g.add(ballG);
    _phys?.registerProp(ballG, {
      kind: 'ball',
      radius: 0.28,
      mass: 0.42,
      canTopple: false,
      bounds: { minX: -4.9, maxX: 5.1, minZ: -27.1, maxZ: -20.9 },
    });
  }
  box(g, [0.34, 0.96, 0.34], [3.25, 0.49, 0.35], mats.crispWhite);
  box(g, [0.04, 0.20, 0.22], [3.07, 0.68, 0.35], mats.blackGloss);
  cylinder(g, 0.13, 0.13, 0.38, [3.25, 1.16, 0.35], ft.mineralWaterMat, 14);
  box(g, [0.36, 0.92, 0.54], [3.25, 0.47, 1.02], mats.mahogany);
  for (const ty of [0.32, 0.58, 0.84]) {
    box(g, [0.28, 0.12, 0.44], [3.22, ty, 1.02], ft.quiltMat);
  }

  return g;
}

export function createSkyLoungeBarAndStools(mats, length = 4.6) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  addContactAO(g, length + 0.6, 2.2, 0, 0.004, 0.3);

  // Backlit 3-Tier Amber Bottle & Glassware Display Back-Bar Wall!
  box(g, [length, 2.35, 0.36], [0, 1.18, -0.68], mats.mahogany);
  box(g, [length - 0.24, 1.38, 0.04], [0, 1.56, -0.52], mats.ledWarm);
  for (const sy of [1.05, 1.48, 1.90]) {
    box(g, [length - 0.20, 0.025, 0.28], [0, sy, -0.58], mats.clearGlass);
    for (let bx = -length * 0.40; bx <= length * 0.40; bx += 0.26) {
      const bCol = Math.abs(Math.round(bx * 10)) % 3 === 0 ? 0x15803d : (Math.abs(Math.round(bx * 10)) % 2 === 0 ? 0xd97706 : 0x1d4ed8);
      cylinder(g, 0.032, 0.035, 0.24, [bx, sy + 0.13, -0.58], new THREE.MeshPhysicalMaterial({ color: bCol, roughness: 0.12, clearcoat: 1.0 }), 8);
    }
  }

  // Front Ribbed-Walnut & Striped-Marble Sky Bar Counter + Glowing Amber Footrail!
  box(g, [length, 1.04, 0.68], [0, 0.52, 0.24], mats.mahogany);
  for (let sx = -length * 0.47; sx <= length * 0.47; sx += 0.20) {
    box(g, [0.06, 0.96, 0.03], [sx, 0.52, 0.59], mats.warmWood);
  }
  box(g, [length - 0.1, 0.035, 0.03], [0, 0.98, 0.60], mats.ledWarm);
  const barTop = createBeveledSlab(length + 0.16, 0.06, 0.82, 0.04, 0.015, ft.stripedMarbleMat);
  barTop.position.set(0, 1.07, 0.24);
  g.add(barTop);
  const footRail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, length - 0.1, 10), mats.goldTrim);
  footRail.rotation.z = Math.PI * 0.5;
  footRail.position.set(0, 0.18, 0.72);
  g.add(footRail);

  // 5 Polished Chrome & Tufted Leather High Swivel Barstools (individually interactive!)
  for (let sx = -length * 0.36; sx <= length * 0.37; sx += (length * 0.72) / 4) {
    const st = new THREE.Group();
    st.position.set(sx, 0, 1.06);
    cylinder(st, 0.19, 0.21, 0.025, [0, 0.015, 0], mats.chrome, 14);
    cylinder(st, 0.028, 0.028, 0.70, [0, 0.37, 0], mats.chrome, 10);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.012, 6, 16), mats.chrome);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.set(0, 0.28, 0);
    st.add(ring);
    cylinder(st, 0.19, 0.18, 0.08, [0, 0.74, 0], mats.darkLeather, 16);
    const lowBack = createBeveledSlab(0.34, 0.22, 0.06, 0.04, 0.015, mats.darkLeather);
    lowBack.position.set(0, 0.88, 0.16);
    st.add(lowBack);
    g.add(st);
    _phys?.registerProp(st, { kind: 'chair', radius: 0.25, mass: 0.85, toppleSpeed: 4.55, pivotOffset: 0.20 });
  }

  return g;
}

/* ============================================================================
 * 9. ARCHVIZ v5 MASTERPIECES: GRAND PIANO, SALAD ISLAND, BOUTIQUE/ATM, DOORFRAME & ART
 * ========================================================================== */

export function createFramedHeritageArtwork(mats, width = 1.42, height = 0.95, variant = 'mosque', withLight = true) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  const artM = variant === 'mosque' ? ft.mosqueArtMat : (variant === 'sundarbans' ? ft.sundarbansArtMat : ft.artMat);

  box(g, [width + 0.12, height + 0.12, 0.04], [0, 0, 0], ft.ebonyWoodMat);
  box(g, [width + 0.05, height + 0.05, 0.046], [0, 0, 0.004], mats.goldTrim);
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(width, height), artM);
  canvas.position.set(0, 0, 0.03);
  g.add(canvas);

  if (withLight) {
    box(g, [0.14, 0.04, 0.04], [0, height * 0.5 + 0.12, 0.02], mats.goldTrim);
    box(g, [0.03, 0.025, 0.14], [0, height * 0.5 + 0.12, 0.09], mats.goldTrim);
    cylinder(g, 0.018, 0.018, width * 0.56, [0, height * 0.5 + 0.11, 0.16], mats.goldTrim, 10).rotation.z = Math.PI * 0.5;
    box(g, [width * 0.52, 0.015, 0.02], [0, height * 0.5 + 0.095, 0.16], mats.ledWarm);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.95, height * 0.85), ft.sconceHaloMat);
    halo.position.set(0, 0.05, 0.035);
    g.add(halo);
  }
  return g;
}

export function createWainscotPanelFrame(mats, width = 1.55, height = 1.85) {
  const g = new THREE.Group();
  const t = 0.036;
  const d = 0.022;
  box(g, [width, t, d], [0, height * 0.5, 0], mats.crispWhite);
  box(g, [width, t, d], [0, -height * 0.5, 0], mats.crispWhite);
  box(g, [t, height, d], [-width * 0.5, 0, 0], mats.crispWhite);
  box(g, [t, height, d], [width * 0.5, 0, 0], mats.crispWhite);
  // Delicate inner brushed-gold architectural molding filet
  const iw = width - 0.09;
  const ih = height - 0.09;
  box(g, [iw, 0.012, d + 0.004], [0, ih * 0.5, 0.002], mats.goldTrim);
  box(g, [iw, 0.012, d + 0.004], [0, -ih * 0.5, 0.002], mats.goldTrim);
  box(g, [0.012, ih, d + 0.004], [-iw * 0.5, 0, 0.002], mats.goldTrim);
  box(g, [0.012, ih, d + 0.004], [iw * 0.5, 0, 0.002], mats.goldTrim);
  return g;
}

export function createFramedHotelDoorway(mats, openSign = 1, { frameOnly = false } = {}) {
  const g = new THREE.Group();
  // 3D Mahogany Doorframe Jambs + Top Header Lintel (spans 1.84m doorway opening cleanly!)
  box(g, [0.09, 2.28, 0.26], [-0.90, 1.14, 0], mats.mahogany);
  box(g, [0.09, 2.28, 0.26], [0.90, 1.14, 0], mats.mahogany);
  box(g, [1.92, 0.10, 0.28], [0, 2.26, 0], mats.mahogany);

  if (frameOnly) return g;

  // Pivoted Recessed-Panel Mahogany Door Leaf + Parented Slim Brass RFID Lock & Curved Lever Handles!
  const pivot = new THREE.Group();
  pivot.position.set(-0.85, 0, openSign * 0.06);
  pivot.rotation.y = -openSign * 1.22; // Swung cleanly 70° inward into the room!

  box(pivot, [0.88, 2.20, 0.048], [0.44, 1.10, 0], mats.mahogany);
  box(pivot, [0.64, 0.88, 0.058], [0.44, 1.54, 0], mats.warmWood);
  box(pivot, [0.64, 0.68, 0.058], [0.44, 0.58, 0], mats.warmWood);
  // Slim Brushed-Brass RFID Keycard Escutcheon + Curved Lever Handles on BOTH sides of leaf!
  for (const s of [-1, 1]) {
    box(pivot, [0.048, 0.18, 0.012], [0.78, 1.06, s * 0.03], mats.goldTrim);
    box(pivot, [0.022, 0.012, 0.014], [0.78, 1.12, s * 0.032], mats.ledWarm);
    cylinder(pivot, 0.010, 0.010, 0.035, [0.78, 1.03, s * 0.045], mats.goldTrim, 8).rotation.x = Math.PI * 0.5;
    box(pivot, [0.11, 0.016, 0.016], [0.735, 1.03, s * 0.062], mats.goldTrim);
  }
  g.add(pivot);
  _phys?.registerDoorPivot(pivot, -openSign * 1.22, openSign);
  return g;
}

export function createGrandPianoSet(mats) {
  const ft = getFurnitureTextures();
  const lacq = ft.pianoLacquerMat;
  const g = new THREE.Group();
  // Circular Crimson-and-Gold Medallion Carpet Platform
  addContactAO(g, 2.75, 2.75, 0, 0.004, 0);
  cylinder(g, 1.28, 1.28, 0.016, [0, 0.008, 0], mats.goldTrim, 32);
  cylinder(g, 1.22, 1.22, 0.020, [0, 0.011, 0], mats.redCarpet, 32);

  // S-Curved Baby-Grand Concert Piano Rim (`ExtrudeGeometry` in pure seamless Steinway lacquer!)
  const sh = new THREE.Shape();
  sh.moveTo(-0.74, 0.68);
  sh.lineTo(0.74, 0.68);
  sh.lineTo(0.74, 0.15);
  sh.bezierCurveTo(0.74, -0.35, 0.25, -0.45, 0.22, -0.82);
  sh.quadraticCurveTo(0.18, -1.08, -0.24, -1.08);
  sh.quadraticCurveTo(-0.74, -1.08, -0.74, -0.42);
  sh.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.30, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
  bodyGeo.rotateX(Math.PI * 0.5);
  const body = new THREE.Mesh(bodyGeo, lacq);
  body.position.y = 0.98;
  g.add(body);

  // Golden Cast-Iron Harp Soundboard & Copper Bass Strings inside + Propped-Open Mirror-Black Lid!
  const harpGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false });
  harpGeo.rotateX(Math.PI * 0.5);
  harpGeo.scale(0.92, 1, 0.92);
  const harp = new THREE.Mesh(harpGeo, mats.goldTrim);
  harp.position.y = 0.96;
  g.add(harp);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(-0.73, 0.99, -0.18);
  lidPivot.rotation.z = 0.56;
  const lidGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.024, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008 });
  lidGeo.rotateX(Math.PI * 0.5);
  lidGeo.translate(0.73, 0, 0.18);
  lidPivot.add(new THREE.Mesh(lidGeo, lacq));
  g.add(lidPivot);
  const propStick = cylinder(g, 0.010, 0.010, 0.76, [0.46, 1.30, 0.05], mats.goldTrim, 8);
  propStick.rotation.z = -0.36;

  // 88-Key White & Black Keyboard Bed + Music Sheet Stand + 3 Turned Legs + Brass 3-Pedal Lyre!
  box(g, [1.44, 0.10, 0.28], [0, 0.74, 0.78], lacq);
  box(g, [1.32, 0.03, 0.18], [0, 0.80, 0.80], ft.porcelainMat);
  for (let kx = -0.60; kx <= 0.60; kx += 0.055) {
    box(g, [0.022, 0.022, 0.10], [kx, 0.818, 0.76], lacq);
  }
  box(g, [0.58, 0.22, 0.02], [0, 1.08, 0.58], lacq);
  box(g, [0.42, 0.18, 0.024], [0, 1.08, 0.59], mats.crispWhite);
  for (const [lx, lz] of [[-0.62, 0.54], [0.62, 0.54], [-0.22, -0.92]]) {
    cylinder(g, 0.048, 0.028, 0.68, [lx, 0.35, lz], lacq, 10);
    cylinder(g, 0.032, 0.032, 0.04, [lx, 0.02, lz], mats.goldTrim, 8);
  }
  box(g, [0.22, 0.62, 0.04], [0, 0.35, 0.42], lacq);
  box(g, [0.26, 0.03, 0.14], [0, 0.05, 0.48], mats.goldTrim);

  // Tufted Leather Concert Pianist Bench + Brass Boom Microphone Stand!
  const bench = createBeveledSlab(0.76, 0.08, 0.36, 0.04, 0.015, mats.darkLeather);
  bench.position.set(0, 0.48, 1.24);
  g.add(bench);
  for (const [bx, bz] of [[-0.32, 1.11], [0.32, 1.11], [-0.32, 1.37], [0.32, 1.37]]) {
    cylinder(g, 0.024, 0.018, 0.44, [bx, 0.22, bz], lacq, 8);
  }
  cylinder(g, 0.14, 0.16, 0.022, [0.92, 0.02, 0.92], mats.goldTrim, 12);
  cylinder(g, 0.012, 0.012, 1.38, [0.92, 0.71, 0.92], mats.goldTrim, 8);
  const boom = cylinder(g, 0.008, 0.008, 0.56, [0.74, 1.44, 0.84], mats.chrome, 8);
  boom.rotation.z = 0.85;
  return g;
}

export function createSaladAndDessertIsland(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  addContactAO(g, 2.4, 2.4, 0, 0.004, 0);
  cylinder(g, 0.92, 0.88, 0.88, [0, 0.44, 0], mats.mahogany, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    box(g, [0.05, 0.82, 0.05], [Math.cos(a) * 0.88, 0.44, Math.sin(a) * 0.88], mats.goldTrim).rotation.y = -a;
  }
  cylinder(g, 1.04, 1.02, 0.06, [0, 0.91, 0], ft.stripedMarbleMat, 16);
  // Central 3-Tier Brass Dessert & Fruit Tower + 6 Chilled Porcelain Salad Bowls + Glass Sneeze Canopy!
  cylinder(g, 0.025, 0.035, 0.56, [0, 1.22, 0], mats.goldTrim, 10);
  for (const [rT, yT] of [[0.28, 1.06], [0.21, 1.26], [0.14, 1.44]]) {
    cylinder(g, rT, rT * 0.9, 0.018, [0, yT, 0], mats.goldTrim, 16);
  }
  const saladCols = [0x16a34a, 0xdc2626, 0xf59e0b, 0x65a30d, 0xf97316, 0xfef08a];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bx = Math.cos(a) * 0.62;
    const bz = Math.sin(a) * 0.62;
    cylinder(g, 0.16, 0.10, 0.07, [bx, 0.98, bz], ft.porcelainMat, 14);
    cylinder(g, 0.14, 0.12, 0.03, [bx, 1.01, bz], new THREE.MeshStandardMaterial({ color: saladCols[i], roughness: 0.45 }), 12);
  }
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.98, 0.34, 16, 1, true), mats.clearGlass);
  dome.position.y = 1.48;
  g.add(dome);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    cylinder(g, 0.014, 0.014, 0.42, [Math.cos(a) * 0.82, 1.15, Math.sin(a) * 0.82], mats.goldTrim, 8);
  }
  return g;
}

export function createCarvedJaliDividerScreen(mats, width = 2.4, height = 2.18) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  const bays = 3;
  const bw = width / bays;
  for (let i = 0; i < bays; i++) {
    const bx = -width * 0.5 + (i + 0.5) * bw;
    box(g, [bw - 0.04, height, 0.06], [bx, height * 0.5, 0], mats.mahogany);
    box(g, [bw - 0.02, 0.05, 0.08], [bx, height, 0], mats.goldTrim);
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.16, height - 0.36), ft.jaliPanelMat);
      p.position.set(bx, height * 0.5 + 0.04, s * 0.035);
      if (s < 0) p.rotation.y = Math.PI;
      g.add(p);
    }
  }
  for (const fx of [-width * 0.46, 0, width * 0.46]) {
    box(g, [0.14, 0.04, 0.36], [fx, 0.02, 0], mats.goldTrim);
  }
  return g;
}

export function createDutyFreeBoutiqueAndATM(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  addContactAO(g, 3.2, 1.1, 0, 0.004, 0);
  // 1) Illuminated Glass & Gold "ROYAL BOUTIQUE · PERFUME & HANDICRAFTS" Showcase (`2.0m` wide)
  box(g, [2.0, 0.55, 0.64], [-0.52, 0.28, 0], mats.mahogany);
  box(g, [2.02, 1.42, 0.62], [-0.52, 1.26, 0], mats.clearGlass);
  for (const [px, pz] of [[-1.52, -0.30], [0.48, -0.30], [-1.52, 0.30], [0.48, 0.30]]) {
    box(g, [0.045, 1.98, 0.045], [px, 0.99, pz], mats.goldTrim);
  }
  box(g, [2.06, 0.22, 0.68], [-0.52, 2.04, 0], mats.blackGloss);
  box(g, [1.88, 0.03, 0.48], [-0.52, 1.92, 0], mats.ledWarm);
  for (const sy of [0.92, 1.38]) {
    box(g, [1.90, 0.018, 0.52], [-0.52, sy, 0], mats.clearGlass);
    for (let ix = -1.28; ix <= 0.28; ix += 0.31) {
      cylinder(g, 0.045, 0.055, 0.16, [ix, sy + 0.09, 0], Math.abs(Math.round(ix * 10)) % 2 === 0 ? mats.goldTrim : ft.royalBlueMat, 10);
    }
  }

  // 2) 24/7 International Multi-Currency ATM Machine (`VISA · MasterCard · Cirrus · Plus`)!
  box(g, [0.82, 1.96, 0.68], [1.08, 0.98, 0], mats.slateWall);
  box(g, [0.84, 0.30, 0.72], [1.08, 1.84, 0.02], ft.royalBlueMat);
  const ac = document.createElement('canvas');
  ac.width = 256; ac.height = 96;
  const actx = ac.getContext('2d');
  actx.fillStyle = '#1e3a8a'; actx.fillRect(0, 0, 256, 96);
  actx.fillStyle = '#facc15'; actx.font = '900 34px "Manrope", sans-serif'; actx.textAlign = 'center';
  actx.fillText('24/7 ATM', 128, 46);
  actx.fillStyle = '#ffffff'; actx.font = '700 16px "Manrope", sans-serif';
  actx.fillText('VISA · MASTERCARD · BDT', 128, 76);
  const aTex = new THREE.CanvasTexture(ac); aTex.colorSpace = THREE.SRGBColorSpace;
  const atmHdr = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.24),
    new THREE.MeshStandardMaterial({ map: aTex, emissive: 0xffffff, emissiveMap: aTex, emissiveIntensity: 0.65 }),
  );
  atmHdr.position.set(1.08, 1.84, 0.39);
  g.add(atmHdr);
  const atmScr = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.32), ft.tvScreenMat);
  atmScr.position.set(1.08, 1.32, 0.35);
  g.add(atmScr);
  box(g, [0.54, 0.04, 0.22], [1.08, 1.02, 0.38], mats.chrome);
  return g;
}

export function createWindowReadingNook(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  // Upholstered Champagne-Gold Velvet Accent Armchair (interactive!) + Round Marble Coffee Side Table!
  const ach = new THREE.Group();
  ach.position.set(-0.28, 0, 0);
  for (const [lx, lz] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]]) {
    cylinder(ach, 0.022, 0.014, 0.24, [lx, 0.12, lz], mats.mahogany, 8);
  }
  const seat = createBeveledSlab(0.64, 0.16, 0.62, 0.08, 0.03, mats.goldVelvet);
  seat.position.set(0, 0.32, 0);
  ach.add(seat);
  const back = createBeveledSlab(0.62, 0.52, 0.16, 0.08, 0.03, mats.goldVelvet);
  back.position.set(0, 0.62, -0.24);
  back.rotation.x = -0.14;
  ach.add(back);
  for (const sx of [-0.27, 0.27]) {
    const arm = createBeveledSlab(0.12, 0.32, 0.58, 0.04, 0.02, mats.goldVelvet);
    arm.position.set(sx, 0.44, 0);
    ach.add(arm);
  }
  g.add(ach);
  _phys?.registerProp(ach, { kind: 'chair', radius: 0.34, mass: 1.22, toppleSpeed: 5.10, pivotOffset: 0.24 });
  // Round Marble-Top Bistro Table + Porcelain Teacup
  cylinder(g, 0.18, 0.20, 0.025, [0.42, 0.015, 0.08], mats.goldTrim, 14);
  cylinder(g, 0.022, 0.022, 0.52, [0.42, 0.28, 0.08], mats.goldTrim, 10);
  cylinder(g, 0.28, 0.28, 0.03, [0.42, 0.55, 0.08], ft.stripedMarbleMat, 18);
  cylinder(g, 0.045, 0.035, 0.06, [0.42, 0.59, 0.08], ft.porcelainMat, 10);
  return g;
}

/* ============================================================================
 * 10. ARCHVIZ v6 SIGNATURE 5-STAR INTERNATIONAL FACILITIES & LOBBY CENTERPIECES
 * ========================================================================== */

export function createLobbyCenterpieceFloralTable(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  addContactAO(g, 1.75, 1.75, 0, 0.004, 0);
  // Two-Tier Octagonal Gold & Striped-Marble Centerpiece Pedestal Table
  cylinder(g, 0.56, 0.62, 0.08, [0, 0.04, 0], mats.goldTrim, 16);
  cylinder(g, 0.28, 0.34, 0.70, [0, 0.42, 0], mats.mahogany, 12);
  cylinder(g, 0.34, 0.34, 0.05, [0, 0.42, 0], mats.goldTrim, 16);
  cylinder(g, 0.72, 0.70, 0.065, [0, 0.80, 0], ft.stripedMarbleMat, 24);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.71, 0.018, 8, 28), mats.goldTrim);
  rim.rotation.x = Math.PI * 0.5;
  rim.position.y = 0.80;
  g.add(rim);

  // Sculpted Golden Urn + Lush Cascading Tropical Fronds, Crimson Roses & White Orchids!
  const urnPts = [
    new THREE.Vector2(0, 0.83),
    new THREE.Vector2(0.14, 0.83),
    new THREE.Vector2(0.08, 0.92),
    new THREE.Vector2(0.20, 1.12),
    new THREE.Vector2(0.16, 1.28),
    new THREE.Vector2(0.22, 1.34),
  ];
  g.add(new THREE.Mesh(new THREE.LatheGeometry(urnPts, 16), mats.goldTrim));
  const bladeGeo = getCurvedFrondGeo();
  for (let i = 0; i < 12; i++) {
    const yaw = (i / 12) * Math.PI * 2;
    const fr = new THREE.Mesh(bladeGeo, i % 2 === 0 ? ft.foliageDeepMat : ft.foliageBrightMat);
    fr.scale.setScalar(0.78);
    fr.position.set(0, 1.32, 0);
    fr.rotation.order = 'YXZ';
    fr.rotation.y = yaw;
    fr.rotation.x = -0.32;
    g.add(fr);
  }
  for (const [fx, fy, fz, rB, mB] of [
    [0, 1.54, 0, 0.16, ft.banquetRedMat],
    [-0.14, 1.44, 0.10, 0.11, ft.porcelainMat],
    [0.14, 1.44, -0.10, 0.11, ft.porcelainMat],
    [0.11, 1.43, 0.13, 0.11, ft.banquetRedMat],
    [-0.11, 1.43, -0.13, 0.11, ft.banquetRedMat],
    [0, 1.46, 0.17, 0.09, mats.goldTrim],
  ]) {
    const bl = new THREE.Mesh(new THREE.SphereGeometry(rB, 10, 10), mB);
    bl.position.set(fx, fy, fz);
    g.add(bl);
  }
  return g;
}

export function createInternationalConciergeDesk(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  addContactAO(g, 2.35, 1.55, 0, 0.004, 0);
  box(g, [2.05, 0.96, 0.74], [0, 0.48, 0], mats.mahogany);
  for (let sx = -0.92; sx <= 0.93; sx += 0.23) {
    box(g, [0.055, 0.86, 0.025], [sx, 0.48, -0.38], mats.warmWood);
  }
  box(g, [1.96, 0.03, 0.025], [0, 0.91, -0.385], mats.ledWarm);
  const top = createBeveledSlab(2.16, 0.055, 0.84, 0.04, 0.015, mats.blackGranite);
  top.position.set(0, 0.985, 0);
  g.add(top);

  // 5 Miniature Golden International Courtesy Desk Flags (`BD · UK · USA · KSA · JP`)!
  const flagCols = [0x006a4e, 0x1d4ed8, 0xb91c1c, 0x15803d, 0xf8fafc];
  for (let i = 0; i < 5; i++) {
    const fx = -0.78 + i * 0.13;
    cylinder(g, 0.026, 0.032, 0.016, [fx, 1.02, -0.22], mats.goldTrim, 8);
    cylinder(g, 0.004, 0.004, 0.24, [fx, 1.14, -0.22], mats.goldTrim, 6);
    const fl = box(g, [0.085, 0.052, 0.006], [fx + 0.042, 1.22, -0.22], new THREE.MeshStandardMaterial({ color: flagCols[i], roughness: 0.5 }));
    fl.rotation.y = 0.25;
  }
  // Dual Curved Concierge Monitors + Brass Banker's Lamp + Tourist Brochure Rack!
  box(g, [0.46, 0.28, 0.03], [0.18, 1.18, 0.06], ft.pianoLacquerMat);
  const cLamp = createTableLamp(mats);
  cLamp.scale.setScalar(0.72);
  cLamp.position.set(0.76, 1.01, -0.14);
  g.add(cLamp);
  box(g, [0.26, 0.24, 0.14], [-0.82, 1.13, 0.12], mats.goldTrim);

  // 2 Guest Consultation Armchairs facing the Concierge Desk (`-Z` side)
  for (const cx of [-0.52, 0.52]) {
    const ch = createCarvedDiningChair(mats);
    ch.position.set(cx, 0, -0.86);
    g.add(ch);
  }
  return g;
}

export function createLiveShowCookingStation(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  addContactAO(g, 3.0, 1.35, 0, 0.004, 0);
  box(g, [2.75, 0.90, 0.92], [0, 0.45, 0], mats.mahogany);
  for (let sx = -1.25; sx <= 1.26; sx += 0.25) {
    box(g, [0.06, 0.82, 0.025], [sx, 0.45, 0.47], mats.warmWood);
  }
  const top = createBeveledSlab(2.86, 0.055, 1.04, 0.03, 0.012, ft.stripedMarbleMat);
  top.position.set(0, 0.93, 0);
  g.add(top);
  // Chrome Teppanyaki Griddle + 2 Copper Sauté Skillets + Glass Sneeze Shield + 3 Hanging Brass Heat Lamps!
  box(g, [1.42, 0.04, 0.56], [-0.32, 0.97, -0.05], mats.chrome);
  for (const px of [-0.66, 0.04]) {
    cylinder(g, 0.16, 0.14, 0.045, [px, 1.01, -0.05], mats.goldTrim, 14);
    box(g, [0.18, 0.015, 0.022], [px - 0.22, 1.03, -0.05], ft.pianoLacquerMat);
  }
  for (let bx = 0.56; bx <= 1.18; bx += 0.20) {
    cylinder(g, 0.065, 0.05, 0.05, [bx, 0.98, 0.06], ft.porcelainMat, 10);
  }
  box(g, [2.68, 0.36, 0.018], [0, 1.14, 0.44], mats.clearGlass);
  for (const gx of [-1.28, 0, 1.28]) {
    cylinder(g, 0.016, 0.016, 0.82, [gx, 1.36, -0.28], mats.goldTrim, 8);
  }
  box(g, [2.64, 0.05, 0.32], [0, 1.76, -0.12], mats.mahogany);
  for (const lx of [-0.78, 0, 0.78]) {
    cylinder(g, 0.01, 0.01, 0.18, [lx, 1.66, -0.08], mats.goldTrim, 6);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.14, 14, 1, true), mats.goldTrim);
    shade.position.set(lx, 1.54, -0.08);
    g.add(shade);
    cylinder(g, 0.045, 0.045, 0.03, [lx, 1.49, -0.08], mats.ledWarm, 8);
  }
  return g;
}

export function createRoyalSpaAndSalonSuite(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  // Warm Bamboo/Teak Spa Platform Rug + 2 Cushioned Massage Treatment Beds w/ Face Cradles & Rolled Lotus Towels!
  box(g, [6.6, 0.02, 4.8], [0, 0.01, 0], ft.suiteRugMat);
  for (const tx of [-0.95, 1.05]) {
    const mg = new THREE.Group();
    mg.position.set(tx, 0.02, 0.15);
    for (const [lx, lz] of [[-0.32, -0.78], [0.32, -0.78], [-0.32, 0.78], [0.32, 0.78]]) {
      box(mg, [0.07, 0.62, 0.07], [lx, 0.31, lz], mats.warmWood);
    }
    box(mg, [0.68, 0.04, 1.52], [0, 0.24, 0], mats.warmWood);
    const pad = createBeveledSlab(0.78, 0.14, 1.92, 0.05, 0.025, ft.quiltMat);
    pad.position.set(0, 0.68, 0);
    mg.add(pad);
    // U-shaped Spa Face Cradle + Burgundy Runner + Rolled White Spa Towels & Orchid!
    const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.042, 8, 16), ft.quiltMat);
    cradle.rotation.x = Math.PI * 0.5;
    cradle.position.set(0, 0.70, -1.10);
    mg.add(cradle);
    box(mg, [0.80, 0.022, 0.46], [0, 0.76, 0.42], ft.burgundyRunnerMat);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.42, 12), ft.quiltMat);
    roll.rotation.z = Math.PI * 0.5;
    roll.position.set(0, 0.82, 0.42);
    mg.add(roll);
    g.add(mg);
  }
  // Backlit Warm Cedarwood Dry-Sauna / Steam Cabin Enclosure (`x = -2.65, z = -1.35`)!
  box(g, [1.75, 2.28, 0.08], [-2.65, 1.14, -2.18], mats.warmWood);
  box(g, [0.08, 2.28, 1.65], [-3.50, 1.14, -1.38], mats.warmWood);
  box(g, [0.08, 2.28, 1.65], [-1.80, 1.14, -1.38], mats.warmWood);
  box(g, [1.78, 0.10, 1.68], [-2.65, 2.26, -1.38], mats.mahogany);
  box(g, [1.56, 0.42, 0.48], [-2.65, 0.44, -1.85], mats.warmWood);
  cylinder(g, 0.18, 0.18, 0.56, [-2.08, 0.30, -1.02], mats.slateWall, 10);
  cylinder(g, 0.15, 0.15, 0.08, [-2.08, 0.60, -1.02], mats.ledWarm, 10);
  box(g, [1.62, 2.16, 0.03], [-2.65, 1.10, -0.58], mats.clearGlass);
  cylinder(g, 0.012, 0.012, 0.42, [-2.18, 1.12, -0.54], mats.goldTrim, 8);

  // Aromatherapy Essential-Oil Trolley + Lush Spa Palm!
  box(g, [0.48, 0.72, 0.48], [0.05, 0.38, -0.75], mats.mahogany);
  for (const ox of [-0.06, 0.05, 0.16]) {
    cylinder(g, 0.025, 0.028, 0.11, [ox, 0.80, -0.75], ft.amberSconceMat, 8);
  }
  const spaPalm = createLushPottedPalm(mats, 0.96, 17);
  spaPalm.position.set(-2.75, 0.02, 1.65);
  g.add(spaPalm);

  // East-Side Illuminated Beauty & Grooming Salon Mirrors + Interactive Hydraulic Styling Chairs!
  for (const sz of [-1.15, 0.75]) {
    box(g, [0.44, 0.78, 1.15], [2.95, 0.40, sz], mats.mahogany);
    box(g, [0.48, 0.04, 1.20], [2.95, 0.81, sz], ft.stripedMarbleMat);
    box(g, [0.05, 1.18, 0.96], [3.16, 1.48, sz], mats.goldTrim);
    box(g, [0.06, 1.08, 0.86], [3.15, 1.48, sz], ft.indoorMirrorMat);
    const sch = new THREE.Group();
    sch.position.set(2.25, 0, sz);
    cylinder(sch, 0.22, 0.24, 0.025, [0, 0.02, 0], mats.chrome, 14);
    cylinder(sch, 0.035, 0.035, 0.42, [0, 0.24, 0], mats.chrome, 10);
    const sSeat = createBeveledSlab(0.52, 0.09, 0.52, 0.05, 0.02, mats.darkLeather);
    sSeat.position.set(0, 0.48, 0);
    sch.add(sSeat);
    const sBack = createBeveledSlab(0.09, 0.46, 0.50, 0.05, 0.02, mats.darkLeather);
    sBack.position.set(-0.23, 0.72, 0);
    sch.add(sBack);
    g.add(sch);
    _phys?.registerProp(sch, { kind: 'chair', radius: 0.28, mass: 1.02, toppleSpeed: 4.90, pivotOffset: 0.21 });
  }
  return g;
}

export function createExecutiveBusinessCenter(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  box(g, [6.8, 0.018, 4.8], [0, 0.009, 0], ft.floralBlueRugMat);
  // 4-Workstation Executive Cyber & Financial Terminal Desk along Rear Wall (`z = -1.65`)
  box(g, [4.6, 0.74, 0.68], [-0.6, 0.37, -1.65], mats.mahogany);
  const dTop = createBeveledSlab(4.72, 0.05, 0.76, 0.03, 0.01, ft.stripedMarbleMat);
  dTop.position.set(-0.6, 0.765, -1.65);
  g.add(dTop);
  for (const wx of [-2.25, -1.15, -0.05, 1.05]) {
    cylinder(g, 0.03, 0.08, 0.14, [wx, 0.86, -1.78], mats.chrome, 8);
    box(g, [0.58, 0.34, 0.03], [wx, 1.08, -1.74], ft.pianoLacquerMat);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.53, 0.29), ft.tvScreenMat);
    scr.position.set(wx, 1.08, -1.72);
    g.add(scr);
    box(g, [0.34, 0.014, 0.12], [wx, 0.80, -1.48], ft.pianoLacquerMat);
    const ch = createExecutiveBoardroomChair(mats);
    ch.position.set(wx, 0, -1.02);
    ch.rotation.y = Math.PI;
    g.add(ch);
  }
  // Commercial Multifunction Office Copier/Printer/Scanner Hub (`x = 2.55, z = -1.55`)
  box(g, [0.82, 0.96, 0.68], [2.55, 0.48, -1.55], mats.crispWhite);
  box(g, [0.84, 0.14, 0.70], [2.55, 1.04, -1.55], mats.slateWall);
  box(g, [0.32, 0.04, 0.38], [2.02, 0.78, -1.55], mats.crispWhite);

  // Executive Reference Library Bookshelf + VIP Espresso Credenza + Potted Palm!
  box(g, [0.38, 2.05, 1.65], [-3.05, 1.03, 0.75], mats.mahogany);
  for (const sy of [0.55, 1.02, 1.48, 1.92]) {
    box(g, [0.34, 0.03, 1.55], [-3.04, sy, 0.75], mats.goldTrim);
    for (let bz = 0.08; bz <= 1.42; bz += 0.15) {
      box(g, [0.22, 0.28, 0.09], [-3.02, sy + 0.16, bz], Math.round(bz * 10) % 2 === 0 ? ft.royalBlueMat : ft.burgundyRunnerMat);
    }
  }
  box(g, [0.52, 0.86, 1.42], [2.85, 0.43, 0.85], mats.mahogany);
  box(g, [0.56, 0.045, 1.48], [2.85, 0.88, 0.85], ft.stripedMarbleMat);
  box(g, [0.36, 0.34, 0.32], [2.82, 1.07, 0.65], mats.chrome);
  const bizPalm = createLushPottedPalm(mats, 0.92, 23);
  bizPalm.position.set(2.75, 0.02, 1.92);
  g.add(bizPalm);

  // 4-Seat Glass-Top VIP Breakout Meeting Table in Foreground (`z = 0.85`)
  cylinder(g, 0.34, 0.38, 0.03, [-0.4, 0.02, 0.85], mats.chrome, 16);
  cylinder(g, 0.06, 0.06, 0.70, [-0.4, 0.37, 0.85], mats.chrome, 12);
  cylinder(g, 0.78, 0.78, 0.028, [-0.4, 0.74, 0.85], mats.clearGlass, 24);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const ch = createExecutiveBoardroomChair(mats);
    ch.position.set(-0.4 + Math.sin(a) * 1.12, 0, 0.85 + Math.cos(a) * 1.12);
    ch.rotation.y = a + Math.PI;
    g.add(ch);
  }
  return g;
}

export function createHotelPrayerRoomKit(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  // Plush Emerald Wall-to-Wall Prayer Hall Carpet w/ Gold Saf Alignment Lines!
  box(g, [6.8, 0.022, 5.2], [0, 0.011, 0], ft.emeraldFeltMat);
  for (const rx of [-1.65, 0.15, 1.95]) {
    box(g, [0.04, 0.026, 4.8], [rx, 0.013, 0], mats.goldTrim);
  }
  // Individual Burgundy-and-Gold Velvet Janamaz (`জায়নামাজ`) Prayer Mats facing West (`-X` Qibla!)
  for (const rx of [-1.05, 0.75]) {
    for (const rz of [-1.65, -0.55, 0.55, 1.65]) {
      box(g, [1.18, 0.012, 0.72], [rx, 0.026, rz], ft.burgundyRunnerMat);
      box(g, [1.06, 0.014, 0.62], [rx, 0.027, rz], mats.goldTrim);
      box(g, [0.98, 0.016, 0.54], [rx, 0.028, rz], ft.burgundyRunnerMat);
    }
  }
  // Illuminated Mahogany, Gold & Jali Qibla Mihrab (`মিহরাব`) + Pointed Islamic Arch Crest & Digital 5-Waqt Salah Board!
  box(g, [0.14, 2.58, 2.25], [-3.35, 1.29, 0], mats.mahogany);
  box(g, [0.16, 2.42, 1.96], [-3.33, 1.24, 0], mats.goldTrim);
  box(g, [0.17, 2.26, 1.76], [-3.31, 1.18, 0], ft.emeraldFeltMat);
  const archSh = new THREE.Shape();
  archSh.moveTo(-0.98, 0);
  archSh.quadraticCurveTo(-0.85, 0.36, 0, 0.52);
  archSh.quadraticCurveTo(0.85, 0.36, 0.98, 0);
  archSh.closePath();
  const archGeo = new THREE.ExtrudeGeometry(archSh, { depth: 0.14, bevelEnabled: false });
  archGeo.rotateY(Math.PI * 0.5);
  const archCrest = new THREE.Mesh(archGeo, mats.goldTrim);
  archCrest.position.set(-3.36, 2.44, 0);
  g.add(archCrest);
  const mihrabJali = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 1.88), ft.jaliPanelMat);
  mihrabJali.position.set(-3.21, 1.22, 0);
  mihrabJali.rotation.y = Math.PI * 0.5;
  g.add(mihrabJali);
  box(g, [0.05, 2.24, 0.04], [-3.22, 1.18, -0.86], mats.ledWarm);
  box(g, [0.05, 2.24, 0.04], [-3.22, 1.18, 0.86], mats.ledWarm);

  // Digital 5-Waqt Salah Prayer Time Display (`FAJR · DHUHR · ASR · MAGHRIB · ISHA · JUMMAH`) on West Wall!
  const sc = document.createElement('canvas');
  sc.width = 256; sc.height = 320;
  const sctx = sc.getContext('2d');
  sctx.fillStyle = '#071318'; sctx.fillRect(0, 0, 256, 320);
  sctx.strokeStyle = '#d4af37'; sctx.lineWidth = 6; sctx.strokeRect(4, 4, 248, 312);
  sctx.fillStyle = '#facc15'; sctx.font = '900 22px "Manrope", sans-serif'; sctx.textAlign = 'center';
  sctx.fillText('SALAH TIMES', 128, 36);
  [['FAJR', '05:15'], ['DHUHR', '13:15'], ['ASR', '16:30'], ['MAGHRIB', '17:45'], ['ISHA', '19:30'], ['JUMMAH', '13:30']].forEach(([nm, tm], i) => {
    const ry = 78 + i * 40;
    sctx.fillStyle = '#f8fafc'; sctx.font = '800 18px "Manrope", sans-serif'; sctx.textAlign = 'left';
    sctx.fillText(nm, 26, ry);
    sctx.fillStyle = '#34d399'; sctx.textAlign = 'right';
    sctx.fillText(tm, 230, ry);
  });
  const sTex = new THREE.CanvasTexture(sc); sTex.colorSpace = THREE.SRGBColorSpace;
  const salahBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.86),
    new THREE.MeshStandardMaterial({ map: sTex, emissive: 0xffffff, emissiveMap: sTex, emissiveIntensity: 0.65 }),
  );
  salahBoard.position.set(-3.22, 1.68, 1.72);
  salahBoard.rotation.y = Math.PI * 0.5;
  g.add(salahBoard);

  // Hanging Brass Mosque Fanous Lanterns (`ফানুস`)!
  for (const lz of [-1.15, 1.15]) {
    cylinder(g, 0.008, 0.008, 0.55, [-0.45, 2.65, lz], mats.goldTrim, 6);
    cylinder(g, 0.14, 0.08, 0.26, [-0.45, 2.28, lz], ft.amberSconceMat, 8);
    cylinder(g, 0.04, 0.15, 0.10, [-0.45, 2.45, lz], mats.goldTrim, 8);
  }

  // Carved Mahogany Quran & Rehal (`কুরআন শরীফ ও রেহাল`) Bookshelf flush against Rear Wall facing +Z!
  box(g, [1.85, 1.72, 0.36], [0.45, 0.86, -2.95], mats.mahogany);
  for (const sy of [0.48, 0.92, 1.36]) {
    box(g, [1.75, 0.03, 0.34], [0.45, sy, -2.92], mats.goldTrim);
    for (let bx = -0.32; bx <= 1.22; bx += 0.14) {
      box(g, [0.09, 0.25, 0.22], [bx, sy + 0.14, -2.86], Math.round(bx * 10) % 2 === 0 ? ft.emeraldFeltMat : ft.burgundyRunnerMat);
    }
  }
  const ladiesDiv = createCarvedJaliDividerScreen(mats, 2.4, 2.05);
  ladiesDiv.position.set(2.15, 0, 1.15);
  g.add(ladiesDiv);
  return g;
}

export function createVIPBilliardsAndClubLounge(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  addContactAO(g, 3.6, 2.3, -0.45, 0.004, -0.25);
  box(g, [4.2, 0.018, 2.8], [-0.45, 0.009, -0.25], ft.suiteRugMat);

  // Championship Carved-Mahogany & Emerald-Felt 9-Foot Pool / Billiards Table (`2.74m × 1.52m`)!
  const bx = -0.45;
  const bz = -0.25;
  for (const [lx, lz] of [[-1.12, -0.56], [0, -0.56], [1.12, -0.56], [-1.12, 0.56], [0, 0.56], [1.12, 0.56]]) {
    cylinder(g, 0.095, 0.065, 0.68, [bx + lx, 0.35, bz + lz], mats.mahogany, 12);
    cylinder(g, 0.072, 0.072, 0.04, [bx + lx, 0.03, bz + lz], mats.goldTrim, 10);
  }
  box(g, [2.68, 0.18, 1.46], [bx, 0.74, bz], mats.mahogany);
  // Emerald tournament felt slate bed + 4 Mahogany Cushion Rails + 6 Brass/Black Leather Pockets!
  box(g, [2.52, 0.04, 1.30], [bx, 0.835, bz], ft.emeraldFeltMat);
  box(g, [2.76, 0.065, 0.12], [bx, 0.865, bz - 0.71], mats.mahogany);
  box(g, [2.76, 0.065, 0.12], [bx, 0.865, bz + 0.71], mats.mahogany);
  box(g, [0.12, 0.065, 1.54], [bx - 1.32, 0.865, bz], mats.mahogany);
  box(g, [0.12, 0.065, 1.54], [bx + 1.32, 0.865, bz], mats.mahogany);
  for (const [px, pz] of [[-1.30, -0.69], [0, -0.70], [1.30, -0.69], [-1.30, 0.69], [0, 0.70], [1.30, 0.69]]) {
    cylinder(g, 0.075, 0.075, 0.072, [bx + px, 0.868, bz + pz], mats.goldTrim, 12);
    cylinder(g, 0.058, 0.058, 0.076, [bx + px, 0.870, bz + pz], ft.pianoLacquerMat, 12);
  }
  // White Cue Ball + Racked Colorful Billiard Balls (live 11-ball elastic physics!) + Resting Cue Stick!
  const bCols = [0xfacc15, 0x1d4ed8, 0xdc2626, 0x7e22ce, 0xf97316, 0x15803d, 0x881337, 0x090d16];
  const billiardBalls = [];
  const cueBall = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), ft.porcelainMat);
  const cueX = bx - 0.68;
  cueBall.position.set(cueX, 0.883, bz);
  g.add(cueBall);
  billiardBalls.push({ mesh: cueBall, lx: cueX, lz: bz, homeX: cueX, homeZ: bz, vx: 0, vz: 0 });
  let bIdx = 0;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col <= row; col++) {
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.028, 10, 10),
        new THREE.MeshPhysicalMaterial({ color: bCols[bIdx++ % bCols.length], roughness: 0.08, clearcoat: 1.0 }),
      );
      const rx = bx + 0.52 + row * 0.050;
      const rz = bz + (col - row * 0.5) * 0.058;
      ball.position.set(rx, 0.883, rz);
      g.add(ball);
      billiardBalls.push({ mesh: ball, lx: rx, lz: rz, homeX: rx, homeZ: rz, vx: 0, vz: 0 });
    }
  }
  _phys?.registerBilliardsTable(g, billiardBalls, { x: bx, z: bz });
  const cue1 = cylinder(g, 0.007, 0.013, 1.42, [bx - 0.15, 0.875, bz + 0.42], mats.warmWood, 8);
  cue1.rotation.z = Math.PI * 0.5;
  cue1.rotation.y = 0.16;

  // Classic 3-Shade Brass & Emerald-Glass Overhead Billiard Pendant Fixture!
  for (const rx of [-0.72, 0.72]) {
    cylinder(g, 0.010, 0.010, 0.92, [bx + rx, 2.38, bz], mats.goldTrim, 6);
  }
  const barRod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.88, 10), mats.goldTrim);
  barRod.rotation.z = Math.PI * 0.5;
  barRod.position.set(bx, 1.92, bz);
  g.add(barRod);
  for (const sx of [-0.72, 0, 0.72]) {
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 16, 1, true), ft.emeraldFeltMat);
    shade.position.set(bx + sx, 1.80, bz);
    g.add(shade);
    cylinder(g, 0.07, 0.07, 0.03, [bx + sx, 1.73, bz], mats.ledWarm, 10);
  }

  // Wall-Mounted Mahogany Cue Stick & Chalk Scoreboard Rack on solid West Dividing Wall (ZERO window overlap!)
  const cueRack = new THREE.Group();
  cueRack.position.set(-5.46, 1.48, 1.45);
  cueRack.rotation.y = Math.PI * 0.5;
  box(cueRack, [1.08, 1.42, 0.06], [0, 0, 0], mats.mahogany);
  box(cueRack, [1.02, 0.06, 0.09], [0, -0.64, 0.03], mats.goldTrim);
  for (let cx = -0.39; cx <= 0.395; cx += 0.155) {
    cylinder(cueRack, 0.006, 0.012, 1.32, [cx, 0.02, 0.055], mats.warmWood, 6);
  }
  g.add(cueRack);
  // Carved Chess / Carrom Club Table + 2 Armchairs (`x = -2.65, z = 1.45`)
  cylinder(g, 0.24, 0.28, 0.03, [-2.65, 0.02, 1.45], mats.goldTrim, 14);
  cylinder(g, 0.045, 0.055, 0.68, [-2.65, 0.36, 1.45], mats.mahogany, 10);
  box(g, [0.76, 0.045, 0.76], [-2.65, 0.72, 1.45], mats.mahogany);
  box(g, [0.52, 0.012, 0.52], [-2.65, 0.748, 1.45], ft.checkeredRunnerMat);
  for (const [cx, ry] of [[-3.32, Math.PI * 0.5], [-1.98, -Math.PI * 0.5]]) {
    const ch = createCarvedDiningChair(mats);
    ch.position.set(cx, 0, 1.45);
    ch.rotation.y = ry;
    g.add(ch);
  }

  // Tufted Dark-Leather VIP Club Sofa overlooking the Billiards Table
  const clubSofa = createChesterfieldSofa(mats, 2.65, true);
  clubSofa.position.set(2.55, 0, -0.25);
  clubSofa.rotation.y = -Math.PI * 0.5;
  g.add(clubSofa);
  const clubPalm = createLushPottedPalm(mats, 0.96, 29);
  clubPalm.position.set(2.85, 0.02, 1.75);
  g.add(clubPalm);
  return g;
}

/* ============================================================================
 * 11. BALCONY SEATING, LOBBY DIRECTORY KIOSK & AUTHENTIC REAL-WORLD ROOFTOP KIT
 *     (Grounded 1:1 in real Hotel Royal International Khulna — A-33 KDA Avenue:
 *      NO invented pool/Jacuzzi/beach-bar/neon photo-arch/cartoon stripes!)
 * ========================================================================== */

export function createBalconyResortSeatingSet(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  for (const [cz, ry] of [[-0.82, 0.22], [0.82, Math.PI - 0.22]]) {
    const cg = new THREE.Group();
    cg.position.set(0, 0, cz);
    cg.rotation.y = ry;
    box(cg, [0.58, 0.34, 0.58], [0, 0.17, 0], ft.ebonyWoodMat);
    box(cg, [0.52, 0.08, 0.52], [0, 0.38, 0], ft.quiltMat);
    box(cg, [0.56, 0.42, 0.10], [0, 0.54, -0.24], ft.ebonyWoodMat);
    for (const sx of [-0.26, 0.26]) {
      box(cg, [0.08, 0.26, 0.54], [sx, 0.44, 0], ft.ebonyWoodMat);
    }
    g.add(cg);
    _phys?.registerProp(cg, { kind: 'chair', radius: 0.31, mass: 1.12, toppleSpeed: 4.95, pivotOffset: 0.24 });
  }
  cylinder(g, 0.18, 0.20, 0.02, [0.04, 0.015, 0], mats.chrome, 12);
  cylinder(g, 0.022, 0.022, 0.46, [0.04, 0.24, 0], mats.chrome, 8);
  cylinder(g, 0.28, 0.28, 0.025, [0.04, 0.48, 0], mats.clearGlass, 16);
  cylinder(g, 0.04, 0.032, 0.06, [0.04, 0.52, 0], ft.porcelainMat, 8);
  return g;
}

export function createInteractiveLobbyDirectoryKiosk(mats) {
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  addContactAO(g, 0.85, 0.65, 0, 0.004, 0);
  box(g, [0.64, 0.06, 0.46], [0, 0.03, 0], mats.goldTrim);
  box(g, [0.52, 1.18, 0.24], [0, 0.62, 0], ft.pianoLacquerMat);
  const head = new THREE.Group();
  head.position.set(0, 1.34, 0.04);
  head.rotation.x = -0.34;
  box(head, [0.62, 0.78, 0.06], [0, 0, 0], mats.goldTrim);
  box(head, [0.58, 0.74, 0.07], [0, 0, 0.005], ft.pianoLacquerMat);
  const kc = document.createElement('canvas');
  kc.width = 256; kc.height = 320;
  const kctx = kc.getContext('2d');
  kctx.fillStyle = '#0f172a'; kctx.fillRect(0, 0, 256, 320);
  kctx.fillStyle = '#facc15'; kctx.font = '900 20px "Manrope", sans-serif'; kctx.textAlign = 'center';
  kctx.fillText('HOTEL DIRECTORY', 128, 34);
  [
    '10F · SKY LOUNGE & PIANO',
    '9F  · BILLIARDS CLUB',
    '8F  · PRAYER HALL (নামাজ)',
    '7F  · BUSINESS CENTER',
    '6F  · PADMA & MEGHNA',
    '5F  · ROYAL SPA & SALON',
    '4F  · GYM & OPEN TERRACE',
    '2F  · SAPPHIRE & BANQUET',
    'GF  · LOBBY, ATM & HALL',
  ].forEach((ln, i) => {
    kctx.fillStyle = i % 2 === 0 ? '#1e293b' : '#111827';
    kctx.fillRect(14, 52 + i * 28, 228, 24);
    kctx.fillStyle = '#f8fafc'; kctx.font = '700 13px "Manrope", sans-serif'; kctx.textAlign = 'left';
    kctx.fillText(ln, 22, 69 + i * 28);
  });
  const kTex = new THREE.CanvasTexture(kc); kTex.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(
    new THREE.PlaneGeometry(0.50, 0.64),
    new THREE.MeshStandardMaterial({ map: kTex, emissive: 0xffffff, emissiveMap: kTex, emissiveIntensity: 0.65 }),
  );
  scr.position.set(0, 0, 0.045);
  head.add(scr);
  g.add(head);
  return g;
}

/* ============================================================================
 * 12. PHOTOREALISTIC COMMERCIAL ROOFTOP MATERIAL KIT (MUTED, WEATHERED PBR)
 * ========================================================================== */

let _roofRealMats = null;

function makeCondenserCoilTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3f454c';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? '#788088' : '#2a2f35';
    ctx.fillRect(0, y, 256, 1.5);
  }
  // Subtle vertical collector tubes & monsoon dust wash
  for (let x = 24; x < 256; x += 36) {
    ctx.fillStyle = 'rgba(28,32,36,0.34)';
    ctx.fillRect(x, 0, 3, 256);
  }
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(30,28,24,0.22)');
  g.addColorStop(0.5, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(42,38,32,0.35)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeWireFanGrilleTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  ctx.strokeStyle = '#1f242a';
  ctx.lineWidth = 4;
  for (let r = 18; r <= 122; r += 15) {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineWidth = 5;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + Math.cos(a) * 124, 128 + Math.sin(a) * 124);
    ctx.stroke();
  }
  ctx.fillStyle = '#252b32';
  ctx.beginPath();
  ctx.arc(128, 128, 22, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDampPatinaTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
  g.addColorStop(0.0, 'rgba(42, 41, 36, 0.34)');
  g.addColorStop(0.45, 'rgba(54, 52, 44, 0.19)');
  g.addColorStop(0.80, 'rgba(60, 58, 50, 0.06)');
  g.addColorStop(1.0, 'rgba(60, 58, 50, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSolarFallbackTex() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e2e5e8';
  ctx.fillRect(0, 0, 512, 512);
  const cols = 6;
  const rows = 6;
  const cw = 512 / cols;
  const ch = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cw + 3;
      const y = r * ch + 3;
      const w = cw - 6;
      const h = ch - 6;
      ctx.fillStyle = '#141b29';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(180,195,215,0.12)';
      for (let fy = y + 4; fy < y + h; fy += 4) ctx.fillRect(x, fy, w, 1);
      ctx.fillStyle = 'rgba(215,222,230,0.65)';
      ctx.fillRect(x + w * 0.25, y, 2, h);
      ctx.fillRect(x + w * 0.75, y, 2, h);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

function makeDrainGrateTex() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5c6268';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#393e44';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 120);
  ctx.fillStyle = '#181a1d';
  for (let y = 18; y <= 102; y += 16) {
    ctx.fillRect(16, y, 42, 8);
    ctx.fillRect(70, y, 42, 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function getRoofRealMats() {
  if (_roofRealMats) return _roofRealMats;
  const coilTex = makeCondenserCoilTex();
  const grilleTex = makeWireFanGrilleTex();
  const dampTex = makeDampPatinaTex();
  const solarTex = makeSolarFallbackTex();
  const drainTex = makeDrainGrateTex();

  _roofRealMats = {
    galvSteel: new THREE.MeshStandardMaterial({ color: 0x9aa2a8, roughness: 0.44, metalness: 0.72 }),
    galvDark: new THREE.MeshStandardMaterial({ color: 0x676f76, roughness: 0.56, metalness: 0.54 }),
    darkAlum: new THREE.MeshStandardMaterial({ color: 0x2b3036, roughness: 0.42, metalness: 0.56 }),
    paintSteel: new THREE.MeshStandardMaterial({ color: 0xd0d3d6, roughness: 0.58, metalness: 0.14 }),
    paintBeige: new THREE.MeshStandardMaterial({ color: 0xc2b9ab, roughness: 0.74, metalness: 0.08 }),
    pipeWrap: new THREE.MeshStandardMaterial({ color: 0xc6c0b5, roughness: 0.88, metalness: 0.02 }),
    upvcPipe: new THREE.MeshStandardMaterial({ color: 0xd7dbe0, roughness: 0.44, metalness: 0.02 }),
    hdpeBlack: new THREE.MeshPhysicalMaterial({ color: 0x1a1d22, roughness: 0.38, metalness: 0.04, clearcoat: 0.24 }),
    rawStainless: new THREE.MeshStandardMaterial({ color: 0xbac2c8, roughness: 0.28, metalness: 0.84 }),
    weatheredConc: new THREE.MeshStandardMaterial({ color: 0xaca498, roughness: 0.88, metalness: 0.02 }),
    copingConc: new THREE.MeshStandardMaterial({ color: 0x948d83, roughness: 0.84, metalness: 0.03 }),
    mutedTeak: new THREE.MeshStandardMaterial({ color: 0x624c3b, roughness: 0.76, metalness: 0.02 }),
    stoneTable: new THREE.MeshStandardMaterial({ color: 0x89847c, roughness: 0.62, metalness: 0.03 }),
    terracotta: new THREE.MeshStandardMaterial({ color: 0x8c4f3b, roughness: 0.84, metalness: 0.01 }),
    rubberPad: new THREE.MeshStandardMaterial({ color: 0x1f2124, roughness: 0.92, metalness: 0.02 }),
    valveRed: new THREE.MeshStandardMaterial({ color: 0x992b2b, roughness: 0.52, metalness: 0.22 }),
    copperRod: new THREE.MeshStandardMaterial({ color: 0x9e6340, roughness: 0.38, metalness: 0.82 }),
    fiberglass: new THREE.MeshStandardMaterial({ color: 0xe2e5e8, roughness: 0.48, metalness: 0.04 }),
    charcoal: new THREE.MeshStandardMaterial({ color: 0x201e1d, roughness: 0.96, metalness: 0.02 }),
    subtleCoal: new THREE.MeshStandardMaterial({ color: 0x451a12, emissive: 0xb43c14, emissiveIntensity: 0.48, roughness: 0.85 }),
    louverVoid: new THREE.MeshStandardMaterial({ color: 0x171a1e, roughness: 0.92, metalness: 0.05 }),
    polycarb: new THREE.MeshPhysicalMaterial({
      color: 0xdbe2e7, roughness: 0.28, metalness: 0.04, clearcoat: 0.45,
      transparent: true, opacity: 0.44, side: THREE.DoubleSide,
    }),
    skylightGlass: new THREE.MeshPhysicalMaterial({
      color: 0x2f434a, roughness: 0.14, metalness: 0.18, clearcoat: 0.82,
      transparent: true, opacity: 0.72, side: THREE.DoubleSide,
    }),
    skylightWarmDiff: new THREE.MeshStandardMaterial({
      color: 0xd8cbb4, emissive: 0xd9a862, emissiveIntensity: 0.24, roughness: 0.75,
    }),
    bulkheadLamp: new THREE.MeshStandardMaterial({
      color: 0xf6eedf, emissive: 0xffd185, emissiveIntensity: 0.88, roughness: 0.35,
    }),
    beaconPulse: new THREE.MeshStandardMaterial({
      color: 0xaa1d1d, emissive: 0xff281e, emissiveIntensity: 2.0, roughness: 0.22,
    }),
    condenserCoil: new THREE.MeshStandardMaterial({ map: coilTex, roughness: 0.54, metalness: 0.48 }),
    fanGrille: new THREE.MeshStandardMaterial({ map: grilleTex, transparent: true, alphaTest: 0.2, roughness: 0.48, metalness: 0.55, side: THREE.DoubleSide }),
    dampPatch: new THREE.MeshBasicMaterial({ map: dampTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
    drainGrate: new THREE.MeshStandardMaterial({ map: drainTex, roughness: 0.65, metalness: 0.52 }),
    solarPanel: new THREE.MeshPhysicalMaterial({
      map: solarTex, color: 0xffffff, roughness: 0.14, metalness: 0.24, clearcoat: 0.92, envMapIntensity: 1.25,
    }),
    leafDeep: new THREE.MeshStandardMaterial({ color: 0x29492d, roughness: 0.66, side: THREE.DoubleSide }),
    leafMid: new THREE.MeshStandardMaterial({ color: 0x3b6138, roughness: 0.62, side: THREE.DoubleSide }),
    expansionJoint: new THREE.MeshStandardMaterial({ color: 0x5c574f, roughness: 0.92 }),
    coirMat: new THREE.MeshStandardMaterial({ color: 0x4b4238, roughness: 0.96 }),
  };
  return _roofRealMats;
}

export function upgradeRoofRealPhotoTextures(loadTexFn, attachPBRFn) {
  const rm = getRoofRealMats();
  loadTexFn('assets/royal_more/textures/royal_solar_mono_panel.webp', [1, 2], (loaded) => {
    rm.solarPanel.map = loaded;
    attachPBRFn(rm.solarPanel, loaded, { strength: 0.65, roughBase: 0.14, roughSpread: 0.08, normalScale: 0.20 });
    rm.solarPanel.needsUpdate = true;
  });
  loadTexFn('assets/royal_more/textures/weathered_whitewash.webp', [2, 2], (loaded) => {
    rm.weatheredConc.color.setHex(0xb8b5ae);
    rm.weatheredConc.map = loaded;
    attachPBRFn(rm.weatheredConc, loaded, { strength: 1.9, roughBase: 0.88, roughSpread: 0.10, normalScale: 0.56 });
    rm.weatheredConc.needsUpdate = true;
    rm.copingConc.color.setHex(0xa3a09a);
    rm.copingConc.map = loaded;
    attachPBRFn(rm.copingConc, loaded, { strength: 1.8, roughBase: 0.85, roughSpread: 0.10, normalScale: 0.50 });
    rm.copingConc.needsUpdate = true;
  });
}

export function addRoofDrainAndPatina(parent, x, y, z, patinaScale = 1.6) {
  const rm = getRoofRealMats();
  const stain = new THREE.Mesh(new THREE.PlaneGeometry(patinaScale, patinaScale), rm.dampPatch);
  stain.rotation.x = -Math.PI * 0.5;
  stain.position.set(x, y + 0.005, z);
  parent.add(stain);
  box(parent, [0.34, 0.014, 0.34], [x, y + 0.007, z], rm.copingConc);
  const grate = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), rm.drainGrate);
  grate.rotation.x = -Math.PI * 0.5;
  grate.position.set(x, y + 0.016, z);
  parent.add(grate);
}

export function addRoofDampPatch(parent, x, y, z, sx = 2.6, sz = 1.8, rotY = 0) {
  const rm = getRoofRealMats();
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), rm.dampPatch);
  patch.rotation.x = -Math.PI * 0.5;
  patch.rotation.z = rotY;
  patch.position.set(x, y + 0.004, z);
  parent.add(patch);
}

export function addIP65BulkheadLamp(parent, x, y, z, rotY = 0) {
  const rm = getRoofRealMats();
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  box(g, [0.14, 0.24, 0.045], [0, 0, 0], rm.darkAlum);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.17, 10), rm.bulkheadLamp);
  glass.scale.set(1.0, 1.0, 0.65);
  glass.position.set(0, 0, 0.032);
  g.add(glass);
  // Protective exterior steel cage ribs
  for (const ry of [-0.045, 0, 0.045]) {
    box(g, [0.12, 0.010, 0.068], [0, ry, 0.036], rm.darkAlum);
  }
  box(g, [0.012, 0.20, 0.070], [0, 0, 0.036], rm.darkAlum);
  parent.add(g);
}

/**
 * Low-profile authentic commercial anodized-aluminum & tinted-glass skylight (4F Podium Terrace).
 */
export function createRealisticTerraceSkylight(width = 5.6, depth = 3.1) {
  const rm = getRoofRealMats();
  const g = new THREE.Group();
  // Damp runoff shadow around curb base + waterproofed RCC concrete plinth curb + sloped metal flashing!
  addRoofDampPatch(g, 0, 0, 0, width + 1.4, depth + 1.4, 0);
  box(g, [width + 0.16, 0.08, depth + 0.16], [0, 0.04, 0], rm.copingConc);
  box(g, [width, 0.34, depth], [0, 0.19, 0], rm.weatheredConc);
  box(g, [width + 0.12, 0.045, depth + 0.12], [0, 0.375, 0], rm.galvSteel); // Galvanized flashing drip edge!
  // Recessed interior atrium lightwell cavity & subtle diffused glass beneath
  box(g, [width - 0.36, 0.03, depth - 0.36], [0, 0.365, 0], rm.skylightWarmDiff);
  // Low-pitch dark anodized-aluminum double-glazed skylight structure
  const innerW = width - 0.20;
  const innerD = depth - 0.20;
  const rise = 0.42;
  const halfD = innerD * 0.5;
  const slopeLen = Math.hypot(halfD, rise);
  const slopeAng = Math.atan2(rise, halfD);
  // Perimeter curb sill framing
  box(g, [innerW + 0.06, 0.10, 0.06], [0, 0.43, -halfD], rm.darkAlum);
  box(g, [innerW + 0.06, 0.10, 0.06], [0, 0.43, halfD], rm.darkAlum);
  box(g, [0.06, 0.10, innerD + 0.06], [-innerW * 0.5, 0.43, 0], rm.darkAlum);
  box(g, [0.06, 0.10, innerD + 0.06], [innerW * 0.5, 0.43, 0], rm.darkAlum);
  // Dual-slope smoked reflective skylight glazing & structural rafters
  const bays = 5;
  for (const sgn of [-1, 1]) {
    const pane = box(g, [innerW, 0.025, slopeLen], [0, 0.47 + rise * 0.5, sgn * halfD * 0.5], rm.skylightGlass, { castShadow: false });
    pane.rotation.x = sgn * slopeAng;
    for (let i = 0; i <= bays; i++) {
      const rx = -innerW * 0.5 + (i / bays) * innerW;
      const raf = box(g, [0.055, 0.062, slopeLen + 0.04], [rx, 0.48 + rise * 0.5, sgn * halfD * 0.5], rm.darkAlum);
      raf.rotation.x = sgn * slopeAng;
    }
    // Mid horizontal silicone transom bar
    const trans = box(g, [innerW, 0.038, 0.042], [0, 0.48 + rise * 0.5, sgn * halfD * 0.5], rm.darkAlum);
    trans.rotation.x = sgn * slopeAng;
  }
  // Extruded dark-aluminum ridge beam cap + sealed glass gable triangles
  box(g, [innerW + 0.08, 0.075, 0.095], [0, 0.48 + rise, 0], rm.darkAlum);
  const gShape = new THREE.Shape();
  gShape.moveTo(-halfD, 0);
  gShape.lineTo(halfD, 0);
  gShape.lineTo(0, rise);
  gShape.closePath();
  const gGeo = new THREE.ShapeGeometry(gShape);
  for (const gx of [-innerW * 0.5, innerW * 0.5]) {
    const tri = new THREE.Mesh(gGeo, rm.skylightGlass);
    tri.rotation.y = Math.PI * 0.5;
    tri.position.set(gx, 0.47, 0);
    g.add(tri);
    box(g, [0.05, rise, 0.05], [gx, 0.47 + rise * 0.5, 0], rm.darkAlum);
  }
  return g;
}

/**
 * Authentic Commercial Split/VRF AC Condenser Bank on galvanized steel angle-iron rack (4F Terrace).
 */
export function createCommercialACCondenserBank(units = 4) {
  const rm = getRoofRealMats();
  const g = new THREE.Group();
  const spacing = 1.04;
  const totalW = units * spacing + 0.25;
  addRoofDampPatch(g, 0, 0, 0.1, totalW + 0.5, 1.35, 0);
  // Concrete housekeeping pad + rubber vibration feet + painted steel angle-iron rails
  box(g, [totalW, 0.07, 0.64], [0, 0.035, 0], rm.weatheredConc);
  for (const rz of [-0.22, 0.22]) {
    box(g, [totalW - 0.12, 0.04, 0.045], [0, 0.14, rz], rm.galvSteel);
  }
  for (let i = 0; i <= units; i++) {
    const lx = -totalW * 0.5 + 0.10 + (i / units) * (totalW - 0.20);
    for (const rz of [-0.22, 0.22]) {
      box(g, [0.04, 0.08, 0.04], [lx, 0.10, rz], rm.galvDark);
      box(g, [0.06, 0.02, 0.06], [lx, 0.075, rz], rm.rubberPad);
    }
  }
  const fans = [];
  for (let u = 0; u < units; u++) {
    const ux = -((units - 1) * spacing) * 0.5 + u * spacing;
    const uh = u % 2 === 0 ? 0.92 : 0.84;
    // Weathered painted-steel unit cabinet + top lid seam
    box(g, [0.84, uh, 0.40], [ux, 0.16 + uh * 0.5, 0], rm.paintSteel);
    box(g, [0.86, 0.03, 0.42], [ux, 0.16 + uh + 0.015, 0], rm.galvSteel);
    // Rear & side aluminum cooling-fin coil
    const coil = new THREE.Mesh(new THREE.PlaneGeometry(0.76, uh - 0.10), rm.condenserCoil);
    coil.position.set(ux, 0.16 + uh * 0.5, -0.204);
    coil.rotation.y = Math.PI;
    g.add(coil);
    // Front recessed dark fan cavity + spinning 3-blade rotor + circular concentric wire guard!
    const fy = 0.16 + uh * 0.52;
    const fx = ux - 0.11;
    const cav = new THREE.Mesh(new THREE.CircleGeometry(0.24, 18), rm.louverVoid);
    cav.position.set(fx, fy, 0.202);
    g.add(cav);
    const rotor = new THREE.Group();
    rotor.position.set(fx, fy, 0.206);
    rotor.userData.noMerge = true;
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI * 2 + u * 0.9;
      const bl = box(rotor, [0.19, 0.065, 0.008], [Math.cos(a) * 0.10, Math.sin(a) * 0.10, 0], rm.darkAlum);
      bl.rotation.z = a;
    }
    g.add(rotor);
    fans.push({ rotor, speed: 9.5 + (u % 3) * 2.1 });
    const guard = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.50), rm.fanGrille);
    guard.position.set(fx, fy, 0.214);
    g.add(guard);
    // Service valve cover & subtle brand stripe on right panel
    box(g, [0.20, 0.18, 0.03], [ux + 0.26, 0.36, 0.205], rm.galvDark);
    box(g, [0.18, 0.025, 0.01], [ux + 0.26, 0.16 + uh - 0.14, 0.205], rm.darkAlum);
    // Insulated white copper refrigerant pipes curving neatly behind into trunking duct!
    cylinder(g, 0.018, 0.018, 0.42, [ux + 0.43, 0.38, -0.14], rm.pipeWrap, 8);
    cylinder(g, 0.013, 0.013, 0.42, [ux + 0.46, 0.38, -0.10], rm.pipeWrap, 8);
    // Rotary weatherproof grey electrical isolator switch box
    box(g, [0.10, 0.13, 0.06], [ux + 0.34, 0.16 + uh + 0.14, -0.18], rm.paintSteel);
    box(g, [0.03, 0.03, 0.02], [ux + 0.34, 0.16 + uh + 0.14, -0.145], rm.valveRed);
  }
  // Horizontal PVC insulated refrigerant pipe trunking & condensate drain line along rear!
  box(g, [totalW + 0.35, 0.11, 0.11], [0.12, 0.58, -0.26], rm.upvcPipe);
  const drainPipe = cylinder(g, 0.018, 0.018, totalW + 0.5, [0.18, 0.16, -0.28], rm.upvcPipe, 8);
  drainPipe.rotation.z = Math.PI * 0.5;

  _phys?.registerAmbient((t) => {
    for (let i = 0; i < fans.length; i++) {
      fans[i].rotor.rotation.z = -t * fans[i].speed;
    }
  });
  return g;
}

/**
 * Heavy-Duty Commercial VRF / Air-Cooled Rooftop HVAC Chiller Bank (10F Tower Roof).
 */
export function createCommercialHVACChillerBank() {
  const rm = getRoofRealMats();
  const g = new THREE.Group();
  const topFans = [];
  addRoofDampPatch(g, 0, 0, 0, 7.2, 4.4, 0);

  for (let u = 0; u < 2; u++) {
    const ux = u === 0 ? -1.78 : 1.78;
    // Poured RCC inertia concrete curb + neoprene vibration isolators
    box(g, [2.75, 0.14, 2.35], [ux, 0.07, 0], rm.weatheredConc);
    for (const [rx, rz] of [[-1.15, -0.95], [1.15, -0.95], [-1.15, 0.95], [1.15, 0.95]]) {
      box(g, [0.18, 0.06, 0.18], [ux + rx, 0.17, rz], rm.rubberPad);
    }
    // Galvanized base skid channel rails
    box(g, [2.56, 0.10, 2.12], [ux, 0.25, 0], rm.galvDark);
    // Corner heavy structural steel posts & top deck shroud
    for (const [px, pz] of [[-1.22, -1.00], [1.22, -1.00], [-1.22, 1.00], [1.22, 1.00]]) {
      box(g, [0.10, 1.38, 0.10], [ux + px, 0.96, pz], rm.paintSteel);
    }
    box(g, [2.54, 0.24, 2.10], [ux, 1.56, 0], rm.paintSteel);
    // Lower compressor compartment panel
    box(g, [2.44, 0.56, 1.98], [ux, 0.56, 0], rm.galvSteel);
    // Upper exposed micro-channel aluminum condenser fin coils on front, back & sides!
    for (const [cz, ry] of [[1.01, 0], [-1.01, Math.PI]]) {
      const cf = new THREE.Mesh(new THREE.PlaneGeometry(2.34, 0.68), rm.condenserCoil);
      cf.position.set(ux, 1.14, cz);
      cf.rotation.y = ry;
      g.add(cf);
    }
    for (const [cx, ry] of [[-1.23, -Math.PI * 0.5], [1.23, Math.PI * 0.5]]) {
      const cs = new THREE.Mesh(new THREE.PlaneGeometry(1.90, 0.68), rm.condenserCoil);
      cs.position.set(ux + cx, 1.14, 0);
      cs.rotation.y = ry;
      g.add(cs);
    }
    // 2 Top-Mounted Axial Discharge Fan Cowls + Live Spinning Fan Blades + Wire Guards!
    for (const fx of [-0.58, 0.58]) {
      cylinder(g, 0.45, 0.48, 0.16, [ux + fx, 1.74, 0], rm.darkAlum, 18);
      const cav = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18), rm.louverVoid);
      cav.rotation.x = -Math.PI * 0.5;
      cav.position.set(ux + fx, 1.72, 0);
      g.add(cav);
      const rotor = new THREE.Group();
      rotor.position.set(ux + fx, 1.76, 0);
      rotor.userData.noMerge = true;
      for (let b = 0; b < 4; b++) {
        const a = (b / 4) * Math.PI * 2 + u * 0.5;
        const bl = box(rotor, [0.35, 0.012, 0.095], [Math.cos(a) * 0.18, 0, Math.sin(a) * 0.18], rm.galvSteel);
        bl.rotation.y = -a;
        bl.rotation.x = 0.25;
      }
      g.add(rotor);
      topFans.push({ rotor, speed: 6.2 + u * 1.4 + (fx > 0 ? 0.8 : 0) });
      const gr = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.88), rm.fanGrille);
      gr.rotation.x = -Math.PI * 0.5;
      gr.position.set(ux + fx, 1.825, 0);
      g.add(gr);
    }
    // Front Electrical Control Cabinet w/ Dual Latches & Rotary Isolator
    box(g, [0.64, 0.78, 0.14], [ux - 0.72, 0.68, 1.06], rm.paintSteel);
    box(g, [0.05, 0.05, 0.03], [ux - 0.52, 0.86, 1.14], rm.valveRed);
    box(g, [0.22, 0.08, 0.01], [ux - 0.72, 0.94, 1.135], rm.darkAlum);
  }
  // Overhead Insulated Chilled-Water Header Pipes connecting both chillers + Red Gate Valves!
  for (const [py, pz] of [[0.62, 1.38], [0.88, 1.38]]) {
    const hdr = cylinder(g, 0.068, 0.068, 4.8, [0, py, pz], rm.rawStainless, 12);
    hdr.rotation.z = Math.PI * 0.5;
    for (const bx of [-1.45, 1.45]) {
      const stub = cylinder(g, 0.055, 0.055, 0.42, [bx, py, pz - 0.21], rm.rawStainless, 10);
      stub.rotation.x = Math.PI * 0.5;
      // Red manual gate valve handwheel
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 6, 12), rm.valveRed);
      wheel.rotation.x = Math.PI * 0.5;
      wheel.position.set(bx, py + 0.11, pz - 0.12);
      g.add(wheel);
      cylinder(g, 0.012, 0.012, 0.10, [bx, py + 0.06, pz - 0.12], rm.galvDark, 6);
    }
  }
  for (const sx of [-2.2, 0.0, 2.2]) {
    box(g, [0.05, 0.96, 0.05], [sx, 0.48, 1.38], rm.galvSteel);
    box(g, [0.16, 0.03, 0.16], [sx, 0.015, 1.38], rm.galvDark);
  }
  // Vertical riser pipes dropping into roof slab through concrete waterproofing collar
  box(g, [0.56, 0.14, 0.36], [-2.45, 0.07, 1.38], rm.weatheredConc);
  cylinder(g, 0.068, 0.068, 0.88, [-2.35, 0.44, 1.38], rm.rawStainless, 10);
  cylinder(g, 0.068, 0.068, 0.62, [-2.55, 0.31, 1.38], rm.rawStainless, 10);

  _phys?.registerAmbient((t) => {
    for (let i = 0; i < topFans.length; i++) {
      topFans[i].rotor.rotation.y = t * topFans[i].speed;
    }
  });
  return g;
}

/**
 * Authentic Bangladeshi High-Rise Overhead Water Tank Bank (2× 5000L Black Ribbed HDPE Tanks + uPVC Manifold!).
 */
export function createRooftopWaterTankBank() {
  const rm = getRoofRealMats();
  const g = new THREE.Group();
  addRoofDampPatch(g, 0, 0, 0, 4.6, 2.8, 0);

  // Elevated RCC Concrete Plinth Pillars & Cross Beams (`height = 0.56m`)
  for (const px of [-1.75, -0.58, 0.58, 1.75]) {
    for (const pz of [-0.72, 0.72]) {
      box(g, [0.24, 0.46, 0.24], [px, 0.23, pz], rm.weatheredConc);
    }
    box(g, [0.22, 0.14, 1.72], [px, 0.49, 0], rm.copingConc);
  }
  box(g, [4.05, 0.10, 1.88], [0, 0.56, 0], rm.weatheredConc);

  // 2× Commercial 5000L Black Ribbed HDPE Vertical Water Storage Tanks (`Gazi / RFL style`)
  for (const tx of [-0.98, 0.98]) {
    cylinder(g, 0.84, 0.86, 1.62, [tx, 0.61 + 0.81, 0], rm.hdpeBlack, 24);
    // Horizontal molded structural reinforcement hoop ribs!
    for (const ry of [0.84, 1.08, 1.34, 1.60, 1.86, 2.08]) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.848, 0.024, 6, 24), rm.hdpeBlack);
      rib.rotation.x = Math.PI * 0.5;
      rib.position.set(tx, ry, 0);
      g.add(rib);
    }
    // Molded sloped top shoulder + threaded manhole hatch lid!
    cylinder(g, 0.58, 0.84, 0.18, [tx, 2.31, 0], rm.hdpeBlack, 24);
    cylinder(g, 0.25, 0.25, 0.09, [tx, 2.43, 0], rm.hdpeBlack, 16);
    cylinder(g, 0.27, 0.27, 0.035, [tx, 2.48, 0], rm.darkAlum, 16);
    // Top breather vent pipe (white uPVC)
    cylinder(g, 0.018, 0.018, 0.24, [tx + 0.42, 2.46, 0.16], rm.upvcPipe, 8);
    // Base outlet flange + red gate valve
    const out = cylinder(g, 0.036, 0.036, 0.36, [tx, 0.78, 0.98], rm.upvcPipe, 10);
    out.rotation.x = Math.PI * 0.5;
    box(g, [0.09, 0.025, 0.025], [tx, 0.84, 1.02], rm.valveRed);
    // Top inlet riser feeding the tank
    cylinder(g, 0.028, 0.028, 1.68, [tx - 0.45, 1.48, 1.12], rm.galvSteel, 8);
    const inArm = cylinder(g, 0.028, 0.028, 0.54, [tx - 0.45, 2.30, 0.86], rm.galvSteel, 8);
    inArm.rotation.x = Math.PI * 0.5;
  }
  // White uPVC horizontal distribution header manifold linking both tanks + roof slab riser drop!
  const manifold = cylinder(g, 0.044, 0.044, 2.85, [0.18, 0.78, 1.15], rm.upvcPipe, 10);
  manifold.rotation.z = Math.PI * 0.5;
  const feedHdr = cylinder(g, 0.032, 0.032, 2.45, [-0.32, 0.64, 1.12], rm.galvSteel, 8);
  feedHdr.rotation.z = Math.PI * 0.5;
  cylinder(g, 0.044, 0.044, 0.78, [1.56, 0.39, 1.15], rm.upvcPipe, 10);
  box(g, [0.28, 0.12, 0.28], [1.56, 0.06, 1.15], rm.weatheredConc);

  // Galvanized steel maintenance ladder on left side
  for (const lz of [-0.18, 0.18]) {
    cylinder(g, 0.015, 0.015, 2.38, [-1.96, 1.19, lz], rm.galvSteel, 6);
  }
  for (let ry = 0.32; ry <= 2.24; ry += 0.30) {
    const rung = cylinder(g, 0.010, 0.010, 0.36, [-1.96, ry, 0], rm.galvSteel, 6);
    rung.rotation.x = Math.PI * 0.5;
  }
  return g;
}

/**
 * Authentic Commercial Rooftop Telecom BTS Lattice Mast, Sector Panel Antennas, Microwave Drums & BTS Cabinet!
 */
export function createRealisticTelecomSite() {
  const rm = getRoofRealMats();
  const g = new THREE.Group();

  // Primary Triangular Galvanized Steel Lattice Mast (`height = 6.6m` at x = -1.6, z = 0)
  const mx = -1.6;
  const mh = 6.6;
  const rBase = 0.42;
  const rTop = 0.28;
  box(g, [1.18, 0.16, 1.18], [mx, 0.08, 0], rm.weatheredConc);
  const legPts = (hFrac) => {
    const r = THREE.MathUtils.lerp(rBase, rTop, hFrac);
    return [0, 1, 2].map((i) => {
      const a = (i / 3) * Math.PI * 2 + Math.PI * 0.16;
      return new THREE.Vector3(mx + Math.cos(a) * r, 0.16 + hFrac * mh, Math.sin(a) * r);
    });
  };
  const addStrut = (p0, p1, rad, mat) => {
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len, 6), mat);
    m.position.copy(p0).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    g.add(m);
  };
  const segs = 7;
  for (let s = 0; s < segs; s++) {
    const bPts = legPts(s / segs);
    const tPts = legPts((s + 1) / segs);
    for (let i = 0; i < 3; i++) {
      const nxt = (i + 1) % 3;
      addStrut(bPts[i], tPts[i], 0.032, rm.galvSteel);
      addStrut(tPts[i], tPts[nxt], 0.015, rm.galvSteel);
      addStrut(bPts[i], tPts[nxt], 0.012, rm.galvDark);
    }
  }
  // 3 White Fiberglass 4G/5G Cellular Sector Panel Antennas on Downtilt Brackets (`y = 5.45m`)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.35;
    const ax = mx + Math.cos(a) * 0.62;
    const az = Math.sin(a) * 0.62;
    for (const by of [4.88, 5.98]) {
      const arm = box(g, [0.44, 0.03, 0.03], [mx + Math.cos(a) * 0.42, by, Math.sin(a) * 0.42], rm.galvSteel);
      arm.rotation.y = -a;
    }
    const panel = box(g, [0.11, 1.48, 0.28], [ax, 5.44, az], rm.fiberglass);
    panel.rotation.y = -a;
    // Slight realistic urban cellular downtilt
    panel.rotation.z = -0.05;
  }
  // 2 Shrouded White Microwave Backhaul Drum Dishes (`y = 4.15m` & `y = 3.55m`)
  for (const [dy, ang, dr] of [[4.15, 0.45, 0.38], [3.55, 2.35, 0.28]]) {
    const dx = mx + Math.cos(ang) * 0.54;
    const dz = Math.sin(ang) * 0.54;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(dr, dr, 0.22, 18), rm.fiberglass);
    drum.rotation.z = Math.PI * 0.5;
    drum.rotation.y = -ang;
    drum.position.set(dx, dy, dz);
    g.add(drum);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(dr * 1.03, dr * 1.03, 0.04, 18), rm.galvDark);
    rim.rotation.z = Math.PI * 0.5;
    rim.rotation.y = -ang;
    rim.position.set(mx + Math.cos(ang) * 0.45, dy, Math.sin(ang) * 0.45);
    g.add(rim);
  }
  // Copper Lightning Arrester Rod (`বজ্রনিরোধক`) + Slowly Pulsing Red Aviation Beacon Lamp!
  cylinder(g, 0.010, 0.022, 1.05, [mx, 0.16 + mh + 0.52, 0], rm.copperRod, 8);
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.16, 10), rm.beaconPulse);
  beacon.position.set(mx + 0.22, 0.16 + mh + 0.18, 0);
  g.add(beacon);

  // Secondary Tubular Steel Relay Pole (`x = +1.9, z = -0.8`)
  box(g, [0.56, 0.12, 0.56], [1.9, 0.06, -0.8], rm.weatheredConc);
  cylinder(g, 0.048, 0.072, 4.4, [1.9, 2.28, -0.8], rm.galvSteel, 10);
  const secDish = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.16, 16), rm.fiberglass);
  secDish.rotation.x = Math.PI * 0.5;
  secDish.position.set(1.9, 3.85, -0.58);
  g.add(secDish);

  // Galvanized Horizontal Cable Ladder Tray + Black Coaxial Feeder Bundle -> Weathered BTS Equipment Cabinet!
  box(g, [2.45, 0.04, 0.28], [-0.35, 0.62, 0.42], rm.galvSteel);
  box(g, [2.35, 0.055, 0.11], [-0.35, 0.66, 0.42], rm.rubberPad); // Black coax feeder cables!
  box(g, [0.95, 0.12, 0.72], [1.15, 0.06, 0.45], rm.weatheredConc);
  box(g, [0.84, 1.38, 0.60], [1.15, 0.81, 0.45], rm.paintSteel);
  box(g, [0.88, 0.05, 0.66], [1.15, 1.52, 0.45], rm.galvDark); // Sloped rain hood
  box(g, [0.56, 0.28, 0.04], [1.15, 0.52, 0.76], rm.condenserCoil); // Cooling louver

  _phys?.registerAmbient((t) => {
    rm.beaconPulse.emissiveIntensity = 0.55 + Math.max(0, Math.sin(t * 3.1)) * 2.4;
  });
  return g;
}

/**
 * Authentic Commercial 72-Cell Dark Monocrystalline Solar Photovoltaic Array on Galvanized C-Channel Tilt Racks!
 */
export function createRealisticSolarPanelArray(count = 4) {
  const rm = getRoofRealMats();
  const g = new THREE.Group();
  const panelW = 1.06;
  const panelL = 2.08;
  const gap = 0.08;
  const totalW = count * panelW + (count - 1) * gap;
  const tilt = 0.26; // ~15° south tilt optimal for Khulna (22.8°N)!

  // Concrete ballast shoes + galvanized C-channel tilt struts
  for (let i = 0; i <= count; i++) {
    const sx = -totalW * 0.5 + (i / count) * totalW;
    box(g, [0.22, 0.10, 0.28], [sx, 0.05, -0.78], rm.weatheredConc);
    box(g, [0.22, 0.10, 0.28], [sx, 0.05, 0.78], rm.weatheredConc);
    box(g, [0.04, 0.66, 0.04], [sx, 0.42, -0.78], rm.galvSteel);
    box(g, [0.04, 0.24, 0.04], [sx, 0.21, 0.78], rm.galvSteel);
    const diag = box(g, [0.036, 0.042, panelL * 0.88], [sx, 0.52, 0], rm.galvSteel);
    diag.rotation.x = tilt;
  }
  for (const [rz, ry] of [[-0.58, 0.68], [0.58, 0.37]]) {
    box(g, [totalW + 0.12, 0.04, 0.04], [0, ry, rz], rm.galvSteel);
  }
  // Individual Framed Monocrystalline Glass Panels (`royal_solar_mono_panel.webp`!)
  for (let p = 0; p < count; p++) {
    const px = -totalW * 0.5 + panelW * 0.5 + p * (panelW + gap);
    const pg = new THREE.Group();
    pg.position.set(px, 0.56, 0);
    pg.rotation.x = tilt;
    // Mitered anodized aluminum frame + white Tedlar backsheet
    box(pg, [panelW, 0.038, panelL], [0, 0, 0], rm.rawStainless);
    box(pg, [panelW - 0.06, 0.02, panelL - 0.06], [0, -0.012, 0], rm.fiberglass);
    const cellFace = new THREE.Mesh(new THREE.PlaneGeometry(panelW - 0.055, panelL - 0.055), rm.solarPanel);
    cellFace.rotation.x = -Math.PI * 0.5;
    cellFace.position.y = 0.021;
    pg.add(cellFace);
    g.add(pg);
  }
  // DC Combiner / Junction Box on West strut
  box(g, [0.22, 0.28, 0.12], [-totalW * 0.5 - 0.14, 0.46, -0.78], rm.paintSteel);
  return g;
}

/**
 * Understated Realistic Outdoor Hotel Patio Chair & Stone-Top Table Set (Interactive Physics!).
 */
export function createRealisticPatioChair() {
  const rm = getRoofRealMats();
  const cg = new THREE.Group();
  // Slender matte powder-coated charcoal steel tube legs
  for (const [lx, lz, tx, tz] of [
    [-0.20, -0.20, -0.04, -0.04], [0.20, -0.20, 0.04, -0.04],
    [-0.20, 0.20, -0.03, 0.03], [0.20, 0.20, 0.03, 0.03],
  ]) {
    const leg = cylinder(cg, 0.013, 0.011, 0.45, [lx, 0.225, lz], rm.darkAlum, 8);
    leg.rotation.z = tx;
    leg.rotation.x = tz;
  }
  // Seat perimeter steel frame + 4 aged muted-teak outdoor slats
  box(cg, [0.43, 0.024, 0.43], [0, 0.44, 0], rm.darkAlum);
  for (let sz = -0.15; sz <= 0.16; sz += 0.10) {
    box(cg, [0.40, 0.022, 0.078], [0, 0.462, sz], rm.mutedTeak);
  }
  // Angled backrest steel uprights + 3 horizontal muted-teak back slats
  for (const sx of [-0.20, 0.20]) {
    const up = cylinder(cg, 0.012, 0.013, 0.44, [sx, 0.65, -0.22], rm.darkAlum, 8);
    up.rotation.x = -0.11;
  }
  for (const [by, bz] of [[0.60, -0.215], [0.71, -0.228], [0.82, -0.240]]) {
    const slat = box(cg, [0.41, 0.072, 0.020], [0, by, bz], rm.mutedTeak);
    slat.rotation.x = -0.11;
  }
  // Minimal side armrests
  for (const sx of [-0.215, 0.215]) {
    box(cg, [0.024, 0.018, 0.36], [sx, 0.62, -0.03], rm.darkAlum);
    cylinder(cg, 0.010, 0.010, 0.18, [sx, 0.53, 0.14], rm.darkAlum, 6);
  }
  _phys?.registerProp(cg, { kind: 'chair', radius: 0.28, mass: 0.88, toppleSpeed: 4.70, pivotOffset: 0.20 });
  return cg;
}

export function createRealisticTerracePatioSet(chairCount = 4) {
  const rm = getRoofRealMats();
  const g = new THREE.Group();
  // Cross-braced dark powder-coated steel pedestal base + honed grey stone-top round patio table (`Ø 0.94m`)
  for (const ry of [0, Math.PI * 0.5]) {
    const foot = box(g, [0.68, 0.032, 0.052], [0, 0.02, 0], rm.darkAlum);
    foot.rotation.y = ry;
  }
  cylinder(g, 0.036, 0.040, 0.70, [0, 0.37, 0], rm.darkAlum, 12);
  cylinder(g, 0.49, 0.49, 0.036, [0, 0.735, 0], rm.darkAlum, 24);
  cylinder(g, 0.465, 0.465, 0.040, [0, 0.742, 0], rm.stoneTable, 24);
  // Subtle ceramic ashtray / glass tumbler detail
  cylinder(g, 0.048, 0.042, 0.024, [0.12, 0.774, -0.08], rm.paintSteel, 12);

  for (let i = 0; i < chairCount; i++) {
    const a = (i / chairCount) * Math.PI * 2 + 0.35;
    const ch = createRealisticPatioChair();
    ch.position.set(Math.sin(a) * 0.78, 0, Math.cos(a) * 0.78);
    ch.rotation.y = a + Math.PI;
    g.add(ch);
  }
  return g;
}

/**
 * Authentic Hotel Royal Commercial Catering Brushed-Stainless Charcoal BBQ Grill Cart (Interactive Rolling Trolley!).
 */
export function createRealisticBBQCart() {
  const rm = getRoofRealMats();
  const g = new THREE.Group();
  // 4 Swivel Rubberized Caster Wheels + Tubular Stainless Frame + Lower Storage Shelf
  for (const [wx, wz] of [[-0.56, -0.25], [0.56, -0.25], [-0.56, 0.25], [0.56, 0.25]]) {
    const wh = cylinder(g, 0.055, 0.055, 0.028, [wx, 0.055, wz], rm.rubberPad, 12);
    wh.rotation.x = Math.PI * 0.5;
    box(g, [0.038, 0.72, 0.038], [wx, 0.46, wz], rm.rawStainless);
  }
  box(g, [1.14, 0.028, 0.52], [0, 0.28, 0], rm.rawStainless);
  // Charcoal steel pan & tray on lower shelf
  box(g, [0.46, 0.14, 0.34], [-0.22, 0.36, 0], rm.galvDark);
  // Main Brushed-Stainless Charcoal Firebox (`1.18m × 0.56m`) + Folding Side Prep Shelf + Push Handle!
  box(g, [1.18, 0.24, 0.56], [0, 0.80, 0], rm.rawStainless);
  box(g, [1.06, 0.04, 0.46], [0, 0.89, 0], rm.charcoal);
  // Realistic uneven lump charcoal pieces + faint subtle warm ember core (NOT cartoon bright red!)
  for (let i = 0; i < 18; i++) {
    const cx = -0.44 + (i % 6) * 0.175 + ((i * 7) % 3 - 1) * 0.02;
    const cz = -0.14 + Math.floor(i / 6) * 0.14 + ((i * 5) % 3 - 1) * 0.02;
    const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.038, 0), i % 5 === 0 ? rm.subtleCoal : rm.charcoal);
    lump.scale.set(1.2, 0.55, 0.9);
    lump.position.set(cx, 0.915, cz);
    g.add(lump);
  }
  // Chrome Wire Grill Grate Bars
  for (let gx = -0.50; gx <= 0.51; gx += 0.065) {
    box(g, [0.009, 0.009, 0.46], [gx, 0.945, 0], rm.galvSteel);
  }
  for (const gz of [-0.18, 0, 0.18]) {
    box(g, [1.06, 0.011, 0.011], [0, 0.94, gz], rm.galvSteel);
  }
  // Hinged Stainless Lid propped open at 65° + Smoke Vent Damper + Side Prep Shelf + Handle
  const lid = new THREE.Group();
  lid.position.set(0, 0.93, -0.27);
  lid.rotation.x = -1.12;
  box(lid, [1.18, 0.16, 0.54], [0, 0.08, 0.27], rm.rawStainless);
  const handle = cylinder(lid, 0.012, 0.012, 0.52, [0, 0.16, 0.57], rm.darkAlum, 8);
  handle.rotation.z = Math.PI * 0.5;
  cylinder(lid, 0.035, 0.038, 0.16, [0.42, 0.22, 0.22], rm.galvDark, 10);
  g.add(lid);
  box(g, [0.38, 0.028, 0.50], [0.78, 0.88, 0], rm.rawStainless);
  const pushBar = cylinder(g, 0.014, 0.014, 0.48, [-0.68, 0.88, 0], rm.darkAlum, 8);
  pushBar.rotation.x = Math.PI * 0.5;

  _phys?.registerProp(g, { kind: 'trolley', radius: 0.52, mass: 1.85, canTopple: false });
  return g;
}

/**
 * Restrained, Architectural Dark-Steel & Frosted-Polycarbonate Hotel Rooftop Shade Shelter (10F Open Terrace).
 * Zero bright neon signs, zero cartoon orange-and-black stripes!
 */
export function createRealisticTerraceShadeCanopy() {
  const rm = getRoofRealMats();
  const g = new THREE.Group();
  const w = 5.8;
  const d = 3.9;
  const h = 2.74;

  // Low weathered concrete/stone paver terrace pad (`3.5cm` step, zero neon rim!)
  box(g, [w + 0.7, 0.035, d + 0.7], [0, 0.0175, 0], rm.weatheredConc);
  box(g, [w + 0.45, 0.042, d + 0.45], [0, 0.021, 0], rm.copingConc);

  // 4 Matte-Charcoal RHS Structural Steel Columns w/ Bolted Flanged Baseplates & Anchor Bolts
  for (const cx of [-w * 0.5 + 0.16, w * 0.5 - 0.16]) {
    for (const cz of [-d * 0.5 + 0.16, d * 0.5 - 0.16]) {
      box(g, [0.26, 0.025, 0.26], [cx, 0.052, cz], rm.galvDark);
      for (const [bx, bz] of [[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]]) {
        cylinder(g, 0.011, 0.011, 0.04, [cx + bx, 0.068, cz + bz], rm.rawStainless, 6);
      }
      const ch = cz < 0 ? h - 0.12 : h; // Authentic 3° rainwater drainage slope toward North gutter!
      box(g, [0.11, ch, 0.11], [cx, 0.05 + ch * 0.5, cz], rm.darkAlum);
    }
  }
  // Slightly sloped roof steel perimeter frame + slender cross purlins + muted timber slats + frosted polycarbonate sheet!
  const roofG = new THREE.Group();
  roofG.position.set(0, h, 0);
  roofG.rotation.x = -0.032; // Slopes backward cleanly to gutter!
  box(roofG, [w, 0.12, 0.09], [0, 0, d * 0.5 - 0.16], rm.darkAlum);
  box(roofG, [w, 0.12, 0.09], [0, 0, -d * 0.5 + 0.16], rm.darkAlum);
  for (const cx of [-w * 0.5 + 0.16, 0, w * 0.5 - 0.16]) {
    box(roofG, [0.08, 0.11, d], [cx, 0, 0], rm.darkAlum);
  }
  for (let rx = -w * 0.45; rx <= w * 0.46; rx += 0.34) {
    box(roofG, [0.038, 0.065, d - 0.16], [rx, 0.02, 0], rm.mutedTeak);
  }
  // Translucent Frosted Polycarbonate Rain Canopy Sheet resting on top of slats
  const sheet = box(roofG, [w + 0.18, 0.016, d + 0.22], [0, 0.072, 0], rm.polycarb, { castShadow: false });
  sheet.receiveShadow = false;
  // Galvanized rear rain gutter
  box(roofG, [w + 0.20, 0.07, 0.09], [0, -0.02, -d * 0.5 - 0.04], rm.galvSteel);
  g.add(roofG);
  // Corner galvanized rainwater downspout pipe running cleanly down NW steel column
  cylinder(g, 0.026, 0.026, h - 0.10, [-w * 0.5 + 0.04, (h - 0.10) * 0.5, -d * 0.5 + 0.06], rm.galvSteel, 8);

  // Subtle Discreet Steel-Wire Warm Glass Bulb Strings (`2` delicate strands for quiet Khulna evening lighting)
  const smallBulbGeo = new THREE.SphereGeometry(0.024, 6, 6);
  for (const gz of [-0.95, 0.95]) {
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      pts.push(new THREE.Vector3(THREE.MathUtils.lerp(-w * 0.46, w * 0.46, t), h - 0.14 - Math.sin(t * Math.PI) * 0.14, gz));
    }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.004, 4, false), rm.darkAlum));
    for (let b = 1; b <= 5; b++) {
      const t = b / 6;
      const bulb = new THREE.Mesh(smallBulbGeo, rm.bulkheadLamp);
      bulb.position.set(THREE.MathUtils.lerp(-w * 0.46, w * 0.46, t), h - 0.165 - Math.sin(t * Math.PI) * 0.14, gz);
      g.add(bulb);
    }
  }
  return g;
}

/**
 * Realistic Weathered Bangladeshi Terracotta Clay Flower Pot w/ Layered Organic Curved Botanical Fronds.
 */
export function createRealisticTerracottaPotPlant(scale = 1.0, seedVal = 1) {
  const rm = getRoofRealMats();
  const ft = getFurnitureTextures();
  const g = new THREE.Group();
  // Clay drainage saucer + lathe-turned matte terracotta pot w/ thick rolled rim + dark soil
  cylinder(g, 0.21, 0.18, 0.032, [0, 0.016, 0], rm.terracotta, 16);
  const pts = [
    new THREE.Vector2(0.0, 0.03),
    new THREE.Vector2(0.15, 0.03),
    new THREE.Vector2(0.19, 0.22),
    new THREE.Vector2(0.24, 0.40),
    new THREE.Vector2(0.265, 0.42),
    new THREE.Vector2(0.265, 0.465),
    new THREE.Vector2(0.22, 0.465),
    new THREE.Vector2(0.21, 0.42),
  ];
  g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 18), rm.terracotta));
  cylinder(g, 0.215, 0.215, 0.03, [0, 0.415, 0], ft.soilMat, 14);

  // Delicate, natural arched botanical stems & narrow tapered leaf blades (muted realistic green — ZERO cartoon blobs!)
  const fronds = 7 + (seedVal % 3);
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + seedVal * 0.73;
    const hStem = 0.56 + ((f * 19 + seedVal * 11) % 7) * 0.05;
    const spread = 0.34 + ((f * 13 + seedVal * 7) % 5) * 0.05;
    const fGroup = new THREE.Group();
    fGroup.position.set(Math.cos(a) * 0.04, 0.42, Math.sin(a) * 0.04);
    fGroup.rotation.y = -a;
    const stemPts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(spread * 0.38, hStem * 0.68, 0),
      new THREE.Vector3(spread * 0.85, hStem * 0.96, 0),
      new THREE.Vector3(spread * 1.18, hStem * 0.72, 0),
    ];
    const curve = new THREE.CatmullRomCurve3(stemPts);
    fGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.008, 4, false), rm.leafDeep));
    const leafMat = f % 2 === 0 ? rm.leafDeep : rm.leafMid;
    for (let k = 2; k <= 7; k++) {
      const t = k / 8;
      const p = curve.getPoint(t);
      const len = (1 - Math.abs(t - 0.55) * 1.1) * 0.22;
      for (const side of [-1, 1]) {
        const blade = box(fGroup, [0.024, 0.004, Math.max(0.06, len)], [p.x, p.y, side * len * 0.46], leafMat);
        blade.rotation.y = side * 0.42;
        blade.rotation.x = side * 0.28;
      }
    }
    g.add(fGroup);
  }
  g.scale.setScalar(scale);
  return g;
}

export function createRealisticConcreteBench(length = 1.65) {
  const rm = getRoofRealMats();
  const g = new THREE.Group();
  for (const sx of [-length * 0.36, length * 0.36]) {
    box(g, [0.16, 0.42, 0.46], [sx, 0.21, 0], rm.weatheredConc);
  }
  box(g, [length, 0.055, 0.48], [0, 0.43, 0], rm.copingConc);
  for (const sz of [-0.15, 0, 0.15]) {
    box(g, [length - 0.06, 0.032, 0.11], [0, 0.475, sz], rm.mutedTeak);
  }
  return g;
}

export function createSteelOutdoorBin() {
  const rm = getRoofRealMats();
  const g = new THREE.Group();
  cylinder(g, 0.165, 0.155, 0.62, [0, 0.31, 0], rm.rawStainless, 16);
  cylinder(g, 0.172, 0.172, 0.04, [0, 0.02, 0], rm.rubberPad, 16);
  cylinder(g, 0.172, 0.172, 0.06, [0, 0.63, 0], rm.darkAlum, 16);
  cylinder(g, 0.12, 0.12, 0.02, [0, 0.655, 0], rm.louverVoid, 14);
  _phys?.registerProp(g, { kind: 'stanchion', radius: 0.20, mass: 0.72, toppleSpeed: 4.50, pivotOffset: 0.17 });
  return g;
}

export function createSteelRoofCatLadder(height = 3.45) {
  const rm = getRoofRealMats();
  const g = new THREE.Group();
  for (const sx of [-0.21, 0.21]) {
    cylinder(g, 0.018, 0.018, height + 0.75, [sx, (height + 0.75) * 0.5, 0.18], rm.galvSteel, 8);
    // Wall standoff mounting brackets
    for (let by = 0.55; by <= height - 0.2; by += 1.15) {
      box(g, [0.04, 0.04, 0.18], [sx, by, 0.09], rm.galvDark);
    }
  }
  for (let ry = 0.30; ry <= height + 0.10; ry += 0.30) {
    const rung = cylinder(g, 0.011, 0.011, 0.42, [0, ry, 0.18], rm.galvSteel, 6);
    rung.rotation.z = Math.PI * 0.5;
  }
  // Safety cage hoop rings above 2.1m (authentic commercial high-rise cat-ladder!)
  for (let cy = 2.15; cy <= height + 0.55; cy += 0.68) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.012, 6, 16, Math.PI * 1.15), rm.galvSteel);
    hoop.rotation.x = Math.PI * 0.5;
    hoop.rotation.z = -Math.PI * 0.075;
    hoop.position.set(0, cy, 0.38);
    g.add(hoop);
  }
  return g;
}
