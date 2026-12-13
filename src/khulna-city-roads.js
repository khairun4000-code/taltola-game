import * as THREE from 'three';
import {
  attachDerivedPBRMaps,
  createUnifiedDryAsphaltTexture,
  applyRainWetSurfaceShader,
  applyAsphaltMicroDetailShader,
} from './aaa-shaders.js';
import { TALTOLA_HOUSE_OFFSET } from './khulna-geo.js';
import { createConfiguredGLTFLoader } from './gltf-loader.js';

function seeded(seed = 6019) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function pointToSegDistSq(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const l2 = vx * vx + vz * vz;
  const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2)) : 0;
  const dx = px - (ax + vx * t);
  const dz = pz - (az + vz * t);
  return dx * dx + dz * dz;
}

/**
 * Generates 1024x1024 Circuit-House-Maidan-grade Dark Pitch Asphalt textures:
 *  - 'major': Double-yellow center lines + crisp white edge stripes + sandy Khulna curb dust + dual wheel-wear tracks
 *  - 'mid':   Dashed yellow-white center line + crisp white edge stripes + sandy curb dust + wheel-wear tracks
 *  - 'lane':  Rich dark pitch lane with wheel-path polish & dusty edges
 *  - 'apron': Clean unmarked dark pitch asphalt for smooth intersection hubs (zero clashing lines!)
 */
function createCircuitGradeAsphaltTex(mode = 'major', maxAniso = 8) {
  const W = mode === 'lane' || mode === 'apron' ? 512 : 1024;
  const H = mode === 'lane' || mode === 'apron' ? 512 : 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const data = img.data;

  // Deterministic 32-bit avalanche hash & strictly periodic tile noise
  const baseSeed = mode === 'major' ? 6011 : (mode === 'mid' ? 6029 : 6047);
  const hash2D = (ix, iy, s = baseSeed) => {
    let h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  const sampleTileNoise = (fx, fy, period, sOff = 0) => {
    const gx = ((fx * period) % period + period) % period;
    const gy = ((fy * period) % period + period) % period;
    const x0 = gx | 0;
    const y0 = gy | 0;
    const x1 = (x0 + 1) % period;
    const y1 = (y0 + 1) % period;
    const tx = gx - x0;
    const ty = gy - y0;
    const ux = tx * tx * (3 - 2 * tx);
    const uy = ty * ty * (3 - 2 * ty);
    const s = baseSeed + sOff * 7919;
    const a = hash2D(x0, y0, s);
    const b = hash2D(x1, y0, s);
    const cc = hash2D(x0, y1, s);
    const d = hash2D(x1, y1, s);
    return (a + (b - a) * ux) * (1 - uy) + (cc + (d - cc) * ux) * uy;
  };

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const nMacro = sampleTileNoise(u, v, 7, 1);
      const nMid = sampleTileNoise(u + 0.37, v + 0.19, 23, 2);
      const grain = hash2D(x, y, baseSeed + 991);

      // Rich dark Khulna pitch-asphalt base
      let base = 0.215 + (nMacro - 0.5) * 0.034 + (nMid - 0.5) * 0.030 + (grain - 0.5) * 0.044;

      if (mode === 'express4') {
        // Four darkened rubber tire wear tracks across wider 4 lanes (2 wide forward + narrow brick median + 2 wide backward)
        let wear = 0;
        for (const lu of [0.144, 0.360, 0.640, 0.856]) {
          const dl = (u - lu) / 0.064;
          wear += Math.exp(-dl * dl);
        }
        base -= wear * 0.036;
      } else if (mode !== 'apron') {
        // Dual darkened rubber tire wear tracks at u = 0.28 and u = 0.72
        const d1 = (u - 0.28) / 0.105;
        const d2 = (u - 0.72) / 0.105;
        const wear = Math.exp(-d1 * d1) + Math.exp(-d2 * d2);
        base -= wear * 0.038;
      }

      let r = base;
      let g = base + 0.002;
      let b = base + 0.012;

      if (mode !== 'apron') {
        // Authentic sandy Khulna road-shoulder dust along outer curb gutters
        const edgeD = Math.min(u, 1.0 - u);
        const dustWidth = mode === 'lane' ? 0.10 : (mode === 'express4' ? 0.052 : 0.115);
        if (edgeD < dustWidth) {
          const dust = Math.pow((dustWidth - edgeD) / dustWidth, 1.45) * (0.48 + nMacro * 0.34);
          r = r * (1.0 - dust) + 0.56 * dust;
          g = g * (1.0 - dust) + 0.52 * dust;
          b = b * (1.0 - dust) + 0.45 * dust;
        }

        // Crisp painted white edge stripes on Major, Express4 & Mid city streets
        if (mode === 'major' || mode === 'mid' || mode === 'express4') {
          const edgeU = mode === 'express4' ? 0.042 : 0.082;
          const onEdgeLine = Math.abs(u - edgeU) < 0.0085 || Math.abs(u - (1.0 - edgeU)) < 0.0085;
          if (onEdgeLine) {
            const pw = mode === 'express4' ? 0.92 : (0.78 + (nMid - 0.5) * 0.16);
            r = r * (1.0 - pw) + 0.94 * pw;
            g = g * (1.0 - pw) + 0.94 * pw;
            b = b * (1.0 - pw) + 0.92 * pw;
          }
        }

        // Center & 4-lane dashed markings
        if (mode === 'express4') {
          // Bold Google-Maps N709 Khulna Bypass 2+2 White Dashed Lane Dividers + Yellow Median Lines
          const inDash = (v % 0.5) > 0.09 && (v % 0.5) < 0.37;
          if (inDash && (Math.abs(u - 0.252) < 0.0082 || Math.abs(u - 0.748) < 0.0082)) {
            const pw = 0.92 + (nMid - 0.5) * 0.10;
            r = r * (1.0 - pw) + 0.96 * pw;
            g = g * (1.0 - pw) + 0.96 * pw;
            b = b * (1.0 - pw) + 0.94 * pw;
          }
          // Yellow median shoulder lines hugging the sleek narrow brick wall
          if (Math.abs(u - 0.464) < 0.0068 || Math.abs(u - 0.536) < 0.0068) {
            const py = 0.90 + (nMid - 0.5) * 0.10;
            r = r * (1.0 - py) + 0.95 * py;
            g = g * (1.0 - py) + 0.76 * py;
            b = b * (1.0 - py) + 0.14 * py;
          }
        } else if (mode === 'major') {
          // Continuous Double-Yellow Highway/Avenue Center Lines (exact Maidan match!)
          const onDoubleYellow = Math.abs(u - 0.486) < 0.0078 || Math.abs(u - 0.514) < 0.0078;
          if (onDoubleYellow) {
            const py = 0.85 + (nMid - 0.5) * 0.14;
            r = r * (1.0 - py) + 0.92 * py;
            g = g * (1.0 - py) + 0.72 * py;
            b = b * (1.0 - py) + 0.16 * py;
          }
        } else if (mode === 'mid') {
          // Crisp Dashed Yellow Center Line on secondary streets
          const inDash = (v % 0.5) > 0.08 && (v % 0.5) < 0.38;
          if (inDash && Math.abs(u - 0.50) < 0.0085) {
            const py = 0.80 + (nMid - 0.5) * 0.15;
            r = r * (1.0 - py) + 0.90 * py;
            g = g * (1.0 - py) + 0.74 * py;
            b = b * (1.0 - py) + 0.22 * py;
          }
        }
      }

      const idx = (y * W + x) * 4;
      data[idx] = Math.max(0, Math.min(255, (r * 255) | 0));
      data[idx + 1] = Math.max(0, Math.min(255, (g * 255) | 0));
      data[idx + 2] = Math.max(0, Math.min(255, (b * 255) | 0));
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Generates 1024x1024 Interlocking Diagonal Red / Cream / Grey Hexagonal Sidewalk Pavers
 * matching Khulna Circuit House & Circuit House Maidan (`gen_hex_pavers` in generate_textures.py)!
 */
export function createHexPaverSidewalkTex(maxAniso = 16) {
  const W = 1024;
  const H = 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const data = img.data;

  const cols = 12;
  const rows = 14;
  const cellW = W / cols;
  const cellH = H / rows;

  for (let y = 0; y < H; y++) {
    const gy = y / cellH;
    const baseR = Math.floor(gy);
    for (let x = 0; x < W; x++) {
      const gx = x / cellW;
      const baseC = Math.floor(gx);

      let bestD = 1e9;
      let secondD = 1e9;
      let bestCid = 0;
      let bestRid = 0;
      let bestDx = 0;
      let bestDy = 0;

      for (let dr = -1; dr <= 1; dr++) {
        const rr = baseR + dr;
        const odd = (rr & 1) * 0.5;
        for (let dc = -1; dc <= 1; dc++) {
          const cc = baseC + dc;
          const cx = cc + 0.5 + odd;
          const cy = rr + 0.5;
          const sdx = gx - cx;
          const sdy = (gy - cy) * 0.8660254;
          const dx = Math.abs(sdx);
          const dy = Math.abs(sdy);
          // True hexagonal norm
          const dHex = Math.max(dx, dx * 0.5 + dy);
          if (dHex < bestD) {
            secondD = bestD;
            bestD = dHex;
            bestCid = ((cc % cols) + cols) % cols;
            bestRid = ((rr % rows) + rows) % rows;
            bestDx = sdx;
            bestDy = sdy;
          } else if (dHex < secondD) {
            secondD = dHex;
          }
        }
      }

      const edge = secondD - bestD;
      const mortar = Math.max(0, Math.min(1, (0.064 - edge) / 0.040));
      // Crisp 3D chamfered concrete paver bevel highlight on sunlit inner rim
      const bevelBand = edge >= 0.040 && edge <= 0.115 ? ((0.115 - edge) / 0.075) : 0.0;
      const bevelLit = bevelBand * (-bestDx * 0.55 - bestDy * 0.55) * 0.12;

      // Diagonal chevron bands of Terracotta-Red, Warm Cream-Beige, and Slate-Grey!
      const diag = (bestCid + bestRid) % 6;
      const cellJit = (((bestCid * 73 + bestRid * 179) % 31) / 31.0 - 0.5) * 0.068;
      let fh = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
      fh = Math.imul(fh ^ (fh >>> 13), 1274126177);
      const fine = (((fh ^ (fh >>> 16)) >>> 0) / 4294967296 - 0.5) * 0.048;

      let r = (diag < 2 ? 0.69 : (diag < 4 ? 0.82 : 0.55)) + cellJit + fine + bevelLit;
      let g = (diag < 2 ? 0.35 : (diag < 4 ? 0.78 : 0.56)) + cellJit + fine + bevelLit;
      let b = (diag < 2 ? 0.31 : (diag < 4 ? 0.71 : 0.58)) + cellJit + fine + bevelLit;

      r = r * (1.0 - mortar) + 0.21 * mortar;
      g = g * (1.0 - mortar) + 0.20 * mortar;
      b = b * (1.0 - mortar) + 0.19 * mortar;

      const idx = (y * W + x) * 4;
      data[idx] = Math.max(0, Math.min(255, (r * 255) | 0));
      data[idx + 1] = Math.max(0, Math.min(255, (g * 255) | 0));
      data[idx + 2] = Math.max(0, Math.min(255, (b * 255) | 0));
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Generates Black-and-Yellow Striped Concrete Curb texture (repeats every 0.96m along road length:
 * 0.48m Matte Black #191b1f + 0.48m Highway Yellow #e5ad1c + concrete mortar seam).
 */
function createStripedCurbTex(maxAniso = 8) {
  const W = 128;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Top half: Highway Yellow block; Bottom half: Matte Black block
  ctx.fillStyle = '#e2a91b';
  ctx.fillRect(0, 0, W, 128);
  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 128, W, 128);

  // Concrete mortar joints between curb stones
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, W, 5);
  ctx.fillRect(0, 125, W, 6);

  // Subtle top-bevel highlight & lower gutter grime
  const rnd = seeded(9021);
  for (let i = 0; i < 900; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, y, 2 + rnd() * 3, 2 + rnd() * 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createDrainGrateTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3f464d';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#586069';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);
  ctx.fillStyle = '#0f1317';
  for (let y = 18; y <= 102; y += 16) {
    ctx.fillRect(16, y, 42, 9);
    ctx.fillRect(70, y, 42, 9);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * BSN V7.2 Red-and-White Striped Roadside Concrete Safety Bollard Texture
 */
function createBollardRedWhiteTex(maxAniso = 8) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  const bands = [
    ['#c81e1e', 0, 56],
    ['#f1f5f9', 56, 112],
    ['#c81e1e', 112, 168],
    ['#f1f5f9', 168, 220],
    ['#334155', 220, 256],
  ];
  for (const [col, y0, y1] of bands) {
    ctx.fillStyle = col;
    ctx.fillRect(0, y0, 64, y1 - y0);
  }
  // Subtle BSN highway dust & weathering near bottom
  const rnd = seeded(7411);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rnd() > 0.48 ? 'rgba(30,25,20,0.14)' : 'rgba(255,255,255,0.08)';
    ctx.fillRect(rnd() * 64, rnd() * 256, 2 + rnd() * 3, 2 + rnd() * 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Generates authentic Bangladeshi Red-Brick Highway Median Masonry texture (`ইটের সারির মিডিয়ান`)
 * with weathered terracotta-red bricks, mortar joints, and white lime top coping stripe.
 */
function createBrickMedianTexture(maxAniso = 8) {
  const W = 256;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(9913);

  ctx.fillStyle = '#c8bfb2';
  ctx.fillRect(0, 0, W, H);

  const rows = 8;
  const cols = 4;
  const rh = H / rows;
  const bw = W / cols;
  for (let r = 0; r < rows; r++) {
    const offX = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const bx = col * bw + offX + 2;
      const by = r * rh + 2;
      const shade = Math.floor((rnd() - 0.5) * 26);
      const red = Math.max(135, Math.min(205, 174 + shade));
      const grn = Math.max(58, Math.min(96, 74 + Math.floor(shade * 0.45)));
      const blu = Math.max(42, Math.min(76, 56 + Math.floor(shade * 0.35)));
      ctx.fillStyle = `rgb(${red},${grn},${blu})`;
      ctx.fillRect(bx, by, bw - 4, rh - 4);
    }
  }
  // Subtle white highway paint top border strip for median visibility
  ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
  ctx.fillRect(0, 0, W, 16);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Builds the unified Circuit-House-Maidan-Grade Road, Junction Apron, Zebra Crosswalk,
 * 3D Black-and-Yellow Striped Curb, 3D Raised Hex-Paver Sidewalk, and Storm-Drain System
 * across ALL 349 streets of Khulna City in only 8 merged static draw calls!
 */
export function buildCircuitGradeCityRoadSystem(parentGroup, worldData, renderer, skySystem, shaderUniforms, isInWaterFn) {
  const maxAniso = renderer ? Math.min(16, renderer.capabilities.getMaxAnisotropy()) : 8;
  const envTex = skySystem?.getEnvTexture?.() || null;

  // 1. Create Dry Circuit-House-Maidan & Rupsha Bridge Unified Asphalt, Curb, Hex-Paver & Crosswalk Materials
  const expressTex = createUnifiedDryAsphaltTexture('express4', maxAniso);
  const majorTex = createUnifiedDryAsphaltTexture('major', maxAniso);
  const midTex = createUnifiedDryAsphaltTexture('mid', maxAniso);
  const laneTex = createUnifiedDryAsphaltTexture('lane', maxAniso);
  const apronTex = createUnifiedDryAsphaltTexture('apron', maxAniso);
  const hexPaverTex = createHexPaverSidewalkTex(maxAniso);
  const curbStripedTex = createStripedCurbTex(maxAniso);
  const drainGrateTex = createDrainGrateTex();

  const makeAsphaltMat = (tex, polyFactor = 0) => {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      roughness: 0.86,
      metalness: 0.01,
      envMap: envTex,
      envMapIntensity: 0.26,
      polygonOffset: polyFactor !== 0,
      polygonOffsetFactor: polyFactor,
      polygonOffsetUnits: polyFactor,
    });
    attachDerivedPBRMaps(mat, tex, { size: 512, strength: 2.1, roughBase: 0.86, normalScale: 0.68 });
    applyAsphaltMicroDetailShader(mat, { mode: 'asphalt', bumpAmp: 0.14, cacheTag: 'asphalt' });
    applyRainWetSurfaceShader(mat, { darkScale: 0.52, puddleBias: 0.14, maxSpecularWet: 0.055, cacheTag: 'asphalt' });
    return mat;
  };

  const roadExpressMat = makeAsphaltMat(expressTex, -2);
  const roadMajorMat = makeAsphaltMat(majorTex, -1);
  const roadMidMat = makeAsphaltMat(midTex, 1);
  const roadLaneMat = makeAsphaltMat(laneTex, 3);
  const junctionApronMat = makeAsphaltMat(apronTex, -3);

  const zebraMat = new THREE.MeshStandardMaterial({
    color: 0xeae8e1,
    roughness: 0.72,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });

  const hexPaverMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: hexPaverTex,
    roughness: 0.80,
    metalness: 0.02,
    envMap: envTex,
    envMapIntensity: 0.45,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  attachDerivedPBRMaps(hexPaverMat, hexPaverTex, { size: 512, strength: 2.3, roughBase: 0.80, normalScale: 0.74 });
  applyAsphaltMicroDetailShader(hexPaverMat, { mode: 'paver', bumpAmp: 0.17, cacheTag: 'paver' });
  applyRainWetSurfaceShader(hexPaverMat, { darkScale: 0.62, puddleBias: 0.06, maxSpecularWet: 0.075, cacheTag: 'paver' });

  const curbStripedMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: curbStripedTex,
    roughness: 0.72,
    metalness: 0.04,
    envMap: envTex,
    envMapIntensity: 0.48,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  attachDerivedPBRMaps(curbStripedMat, curbStripedTex, { size: 512, strength: 1.8, roughBase: 0.72, normalScale: 0.52 });

  const brickMedianTex = createBrickMedianTexture(maxAniso);
  const brickMedianMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: brickMedianTex,
    roughness: 0.84,
    metalness: 0.02,
    envMap: envTex,
    envMapIntensity: 0.38,
  });
  attachDerivedPBRMaps(brickMedianMat, brickMedianTex, { strength: 2.0, roughBase: 0.84, normalScale: 0.58 });

  const drainGrateMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: drainGrateTex,
    roughness: 0.52,
    metalness: 0.68,
    envMap: envTex,
    envMapIntensity: 0.85,
  });

  const bollardTex = createBollardRedWhiteTex(maxAniso);
  const bollardMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: bollardTex,
    roughness: 0.74,
    metalness: 0.06,
    envMap: envTex,
    envMapIntensity: 0.42,
  });

  const medianSoilAndFoliageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.02,
    vertexColors: true,
  });

  const medianSteelPoleMat = new THREE.MeshStandardMaterial({
    color: 0xb8c2cc,
    roughness: 0.38,
    metalness: 0.78,
    envMap: envTex,
    envMapIntensity: 1.05,
  });

  const medianLampHeadMat = new THREE.MeshStandardMaterial({
    color: 0xfff8eb,
    emissive: 0xffe4ad,
    emissiveIntensity: 0.42,
    roughness: 0.18,
    metalness: 0.12,
  });

  // 2. Spatial Grid of ALL Road Carriageways (cell = 24m) for instant intersection & curb-cut detection!
  const cellSize = 24;
  const roadSegGrid = new Map();
  const nodeDegreeMap = new Map();

  const registerNode = (x, z, halfW, roadType, yaw) => {
    const qx = Math.round(x * 0.5) * 2;
    const qz = Math.round(z * 0.5) * 2;
    const key = `${qx},${qz}`;
    let entry = nodeDegreeMap.get(key);
    if (!entry) {
      entry = { x, z, count: 0, maxHalfW: halfW, minTier: roadType, yaws: [] };
      nodeDegreeMap.set(key, entry);
    }
    entry.count += 1;
    if (halfW > entry.maxHalfW) entry.maxHalfW = halfW;
    if (roadType < entry.minTier) entry.minTier = roadType;
    entry.yaws.push(yaw);
  };

  const getRoadTierBaseY = (r) => {
    if ((r.n || '').includes('Express Highway')) return 0.010;
    if (r.t <= 1) return 0.003;
    if (r.t === 2 || r.t === 3) return -0.003;
    return -0.009;
  };

  for (let rIdx = 0; rIdx < worldData.roads.length; rIdx++) {
    const r = worldData.roads[rIdx];
    const pts = r.p;
    if (!pts || pts.length < 4) continue;
    if (r.n === 'Alia Madrasah Approach Road') continue;
    const halfW = (r.w || 6.0) * 0.5;
    const roadSurfaceY = getRoadTierBaseY(r) + (rIdx % 5) * 0.0008;

    for (let i = 0; i < pts.length - 2; i += 2) {
      const ax = pts[i];
      const az = pts[i + 1];
      const bx = pts[i + 2];
      const bz = pts[i + 3];
      const segYaw = Math.atan2(bx - ax, bz - az);
      if (i === 0) registerNode(ax, az, halfW, r.t, segYaw);
      if (i === pts.length - 4) registerNode(bx, bz, halfW, r.t, segYaw);

      const pad = halfW + 4.0;
      const c0x = Math.floor((Math.min(ax, bx) - pad) / cellSize);
      const c1x = Math.floor((Math.max(ax, bx) + pad) / cellSize);
      const c0z = Math.floor((Math.min(az, bz) - pad) / cellSize);
      const c1z = Math.floor((Math.max(az, bz) + pad) / cellSize);
      const seg = { rIdx, segIdx: i >> 1, ax, az, bx, bz, halfW, tier: r.t, roadY: roadSurfaceY };
      for (let gx = c0x; gx <= c1x; gx++) {
        for (let gz = c0z; gz <= c1z; gz++) {
          const gk = `${gx},${gz}`;
          let list = roadSegGrid.get(gk);
          if (!list) {
            list = [];
            roadSegGrid.set(gk, list);
          }
          list.push(seg);
        }
      }
    }
  }

  // Zones that already have custom high-detail road ribbons at y > 0
  const isInsideCustomRoadZone = (x, z, roadName = '') => {
    if ((x + 716.8) ** 2 + (z + 291.8) ** 2 < 88 * 88) return true; // Royal More custom pitch road zone
    if ((x + 1030.0) ** 2 + (z + 292.0) ** 2 < 104 * 104) return true; // Satrasta More custom 7-road pitch zone
    if (roadName === 'KDA Avenue (Royal More – Satrasta More)' && x >= -1152) return true;
    if (x >= -1150 && x <= -710 && z >= -314 && z <= -268) return true; // Full 315m KDA Avenue Royal-to-Satrasta custom spline corridor
    if ((x + 180.3) ** 2 + (z + 388.5) ** 2 < 24 * 24) return true; // Char Rasta More custom plaza
    if (roadName === 'Khulna Stadium West Ring Rd' && z >= -685) return true; // Prevent V-fork duplicating Babu Khan Rd North (R37)!
    if (roadName === 'Boro Maath South Rd (Upper Jessore Rd)' && x >= -170 && x <= 112) return true; // Unified 8.4m dark-pitch double-yellow Upper Jessore Rd!
    if (x >= -248 && x <= 32 && z >= -548 && z <= -290 && (
      roadName === 'South Central Road'
      || roadName === 'Babu Khan Rd'
      || roadName === 'বাবু খান রোড'
      || roadName === 'Shamsur Rahman Road'
      || roadName === 'Hazi Mohsin Rd'
      || roadName === 'Haji Mohsin Road'
      || (x >= -176 && x <= -34 && z >= -508 && z <= -382)
    )) return true; // Commerce College, Pioneer College, Char Rasta More, Babu Khan & Upper Jessore Circuit House Link custom roads
    if (x >= -370 && x <= -256 && z >= -228 && z <= 12) return true; // PTI More
    if (roadName === 'Khan Jahan Ali Road' && x >= -652 && x <= 290 && z >= -262 && z <= 280) return true;
    if ((roadName === 'Haji Mohsin Road' || roadName === 'Hazi Mohsin Rd') && x >= -24 && x <= 14 && z >= 38 && z <= 118) return true; // Seamless 33 Haji Mohsin Rd -> Kaborkhana More
    if (roadName === 'Alia Madrasah Main Gate Rd' && x >= 176 && x <= 192 && z >= 195 && z <= 226) return true; // Seamless Alia Gate concrete-to-asphalt apron
    if (x >= -58 && x <= 18 && z >= 82 && z <= 128) return true; // Kaborkhana More 3-way T-junction
    if (x >= -202 && x <= -172 && z >= 76 && z <= 104) return true;
    if (
      x >= TALTOLA_HOUSE_OFFSET.x - 16 && x <= TALTOLA_HOUSE_OFFSET.x + 26
      && z >= TALTOLA_HOUSE_OFFSET.z - 56 && z <= TALTOLA_HOUSE_OFFSET.z + 62
    ) return true;
    if (roadName === 'Alia Madrasah Approach Road') return true;
    const stDx = (x - 78.0) / 84.0;
    const stDz = (z + 834.0) / 96.0;
    if (stDx * stDx + stDz * stDz <= 1.0) return true;
    // Rupsha Bridge West/East Climb Ramps & Approach Connector (prevents flat Shipyard Road cutting through the rising ramp!)
    if (x >= 984 && x <= 1820 && z >= 730 && z <= 788) return true;
    return false;
  };

  // Hero corridors & compounds that already have their own custom 3D sidewalks/curbs/gates
  const customSidewalkPolylines = [
    [0.0, -337.0, 58.7, -319.5, 16.0],
    [58.7, -319.5, 158.0, -296.0, 16.0],
    [0.0, -337.0, -180.3, -388.5, 18.0],
    [-180.3, -388.5, -246.0, -387.5, 16.0],
    [-187.0, -286.0, -162.0, -548.0, 18.0],
    [-166.0, -515.0, -165.0, -685.0, 14.0],
    [-165.0, -515.0, -94.0, -517.6, 16.0],
    [-165.0, -515.0, -229.0, -518.7, 14.0],
    [0.0, -337.0, -16.8, -517.5, 16.0],
    [-716.0, -292.0, -655.0, -254.0, 22.0],
    [-655.0, -254.0, -516.0, -168.0, 22.0],
    [-516.0, -168.0, -384.0, -90.0, 22.0],
    [-384.0, -90.0, -242.0, 30.0, 22.0],
    [-242.0, 30.0, -182.0, 93.0, 20.0],
    [-182.0, 93.0, -12.0, 107.0, 20.0],
    [-12.0, 107.0, 55.0, 145.0, 22.0],
    [55.0, 145.0, 290.0, 276.0, 24.0],
  ];

  const isInsideCustomSidewalkZone = (x, z) => {
    // 1. Circuit House Maidan GLB (already has exact Hex_Paver_Footpaths & Black_And_Yellow_Striped_Curbs!)
    if (x >= -94 && x <= 138 && z >= -734 && z <= -510) return true;
    // 2. Existing Circuit House & Judge Court compound & entrance aprons along K.D. Ghosh Rd
    if (x >= 82 && x <= 145 && z >= -716 && z <= -642) return true;
    if (x >= 145 && x <= 206 && z >= -728 && z <= -622) return true;
    // 2b. Khulna Zilla School 1:1 Campus & Back Road K.D. Ghos Rd (custom Herringbone Paver Footpaths & Striped Curbs!)
    if (x >= 318 && x <= 518 && z >= -678 && z <= -520) return true;
    // 2c. Town Jaam-E-Mosque north frontage along K.D. Ghosh Rd (custom red-terracotta sidewalk & storm drain; keep south Zilla School striped curb intact!)
    if (x >= 274 && x <= 340 && z >= -756 && z <= (-675.9 + (x - 284.0) * 0.2545 - 1.4)) return true;
    // 2d. District Police Lines Khulna, Police Line Road & Ispahani House 1:1 Frontage (custom striped curbs & zigzag pavers!)
    if (x >= 166 && x <= 390 && z >= -526.5 && z <= -248) return true;
    // 3. Khulna District Stadium
    if (((x - 78.0) / 88.0) ** 2 + ((z + 834.0) / 99.0) ** 2 <= 1.0) return true;
    // 4. Shaheed Hadis Park compound + its existing north-side brick footpath
    if (x >= -384 && x <= -264 && z >= -964 && z <= -831) return true;
    // 5. Taltola House & Haji Mohsin Road (North, Central & South)
    if (
      x >= TALTOLA_HOUSE_OFFSET.x - 20 && x <= TALTOLA_HOUSE_OFFSET.x + 28
      && z >= TALTOLA_HOUSE_OFFSET.z - 58 && z <= TALTOLA_HOUSE_OFFSET.z + 64
    ) return true;
    if (x >= -26 && x <= 30 && z >= -346 && z <= 138) return true;
    // 5b. Char Rasta More, Govt. Pioneer Women's College & Azam Khan Govt. Commerce College Compound (+ 1:1 West/North/South/Altapole Horizons)
    if (x >= -248 && x <= 34 && z >= -532 && z <= -296) return true;
    if (x >= 28 && x <= 196 && z >= -344 && z <= -280) return true;
    if ((x + 180.3) ** 2 + (z + 388.5) ** 2 < 28 * 28) return true;
    // 6. Alia Madrasah, Model Mosque & Altapole Lane
    if (x >= 132 && x <= 258 && z >= 52 && z <= 240) return true;
    if (x >= 145 && x <= 222 && z >= -526 && z <= -286) return true;
    // 7. PTI More, Royal More, Satrasta More & Rupsha Waterfront
    if (x >= -372 && x <= -254 && z >= -230 && z <= 14) return true;
    if ((x + 716.8) ** 2 + (z + 291.8) ** 2 < 92 * 92) return true;
    if ((x + 1030.0) ** 2 + (z + 292.0) ** 2 < 106 * 106) return true;
    if (x >= -1150 && x <= -710 && z >= -318 && z <= -264) return true; // Full 315m KDA Avenue custom footpaths
    if ((x + 855.0) ** 2 + (z + 765.0) ** 2 < 22 * 22) return true; // Shib Bari More Roundabout
    if ((x + 904.8) ** 2 + (z + 686.4) ** 2 < 15.2 * 15.2) return true; // Hotel City Inn Ltd. Forecourt Lay-By on Majid Sarani
    if ((x + 885.8) ** 2 + (z + 673.73) ** 2 < 25 * 25) return true; // Hotel City Inn Ltd. 1:1 Footprint & Side Lane
    if (x >= -1018 && x <= -746 && z >= -1208 && z <= -966) return true; // Khulna New Market 1:1 District (custom hex sidewalks & curbs!)
    if (x >= -812 && x <= -772 && z >= -504 && z <= -466) return true; // Khulna City Medical College Hospital
    if ((x + 1077.5) ** 2 + (z - 290.0) ** 2 < 26 * 26) return true; // Gollamari Twin Steel Arch Bridge over Mayur Canal
    if ((x + 978) ** 2 + (z + 565) ** 2 < 14 * 14) return true; // BSN Petrol Pump West
    if ((x - 982) ** 2 + (z - 598) ** 2 < 14 * 14) return true; // BSN Petrol Pump East
    if ((x - 360) ** 2 + (z - 732) ** 2 < 16 * 16) return true; // BSN Petrol Pump Expressway
    if ((x + 1140) ** 2 + (z - 774) ** 2 < 24 * 24) return true; // Zero Point Roundabout
    if (x >= -1570 && x <= -1112 && z >= 350 && z <= 710) return true; // Full Real-Scale Khulna University Campus & Gate Plazas
    if ((x + 1174) ** 2 + (z + 565) ** 2 < 28 * 28) return true; // Sonadanga Bus Terminal
    if (x > 968 && Math.abs(z - 758) < 16) return true; // Rupsha Bridge West Climb Apron
    if (x > 1065) return true;

    for (let i = 0; i < customSidewalkPolylines.length; i++) {
      const [ax, az, bx, bz, rad] = customSidewalkPolylines[i];
      if (pointToSegDistSq(x, z, ax, az, bx, bz) < rad * rad) return true;
    }
    if (isInWaterFn && isInWaterFn(x, z)) return true;
    return false;
  };

  // Returns true if (px, pz) encroaches on ANY OTHER road's asphalt carriageway (used for clean intersection curb cuts!)
  const isPointInOtherRoadCarriageway = (px, pz, selfRoadIdx, margin = 0.65, selfSegIdx = -999) => {
    const gx = Math.floor(px / cellSize);
    const gz = Math.floor(pz / cellSize);
    const list = roadSegGrid.get(`${gx},${gz}`);
    if (!list) return false;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (s.rIdx === selfRoadIdx && (selfSegIdx < 0 || Math.abs(s.segIdx - selfSegIdx) <= 1)) continue;
      const req = s.halfW + margin;
      if (pointToSegDistSq(px, pz, s.ax, s.az, s.bx, s.bz) < req * req) return true;
    }
    return false;
  };

  // 3. Build Ribbon-Mapped Road Carriageway Geometries (u=[0..1] across road width, v along road length!)
  function buildRibbonRoadGeo(tierPred, yBase, vRepeatMeters) {
    const pos = [];
    const norm = [];
    const uv = [];
    const idx = [];
    let vCount = 0;

    const addDiscCap = (cx, cz, radius, capY, segs = 10) => {
      const cIdx = vCount;
      pos.push(cx, capY, cz);
      norm.push(0, 1, 0);
      uv.push(0.28, 0.5); // Sample clean dark asphalt lane area (avoids center stripe pinwheel on end caps!)
      vCount++;
      for (let s = 0; s <= segs; s++) {
        const a = (s / segs) * Math.PI * 2;
        pos.push(cx + Math.cos(a) * radius, capY, cz + Math.sin(a) * radius);
        norm.push(0, 1, 0);
        uv.push(0.22 + 0.12 * Math.cos(a), 0.5 + 0.12 * Math.sin(a));
        vCount++;
      }
      for (let s = 0; s < segs; s++) {
        idx.push(cIdx, cIdx + 1 + s + 1, cIdx + 1 + s);
      }
    };

    for (let rIdx = 0; rIdx < worldData.roads.length; rIdx++) {
      const r = worldData.roads[rIdx];
      if (!tierPred(r)) continue;
      const pts = r.p;
      if (!pts || pts.length < 4) continue;
      const halfW = (r.w || 6.0) * 0.5;
      const roadY = yBase + (rIdx % 5) * 0.0008;
      let runV = 0;

      for (let i = 0; i < pts.length - 2; i += 2) {
        const x0 = pts[i];
        const z0 = pts[i + 1];
        const x1 = pts[i + 2];
        const z1 = pts[i + 3];
        if (isInsideCustomRoadZone(x0, z0, r.n) && isInsideCustomRoadZone(x1, z1, r.n)) continue;
        const dx = x1 - x0;
        const dz = z1 - z0;
        const len = Math.hypot(dx, dz);
        if (len < 0.25) continue;

        const nx = (-dz / len) * halfW;
        const nz = (dx / len) * halfW;
        const v0 = runV / vRepeatMeters;
        const v1 = (runV + len) / vRepeatMeters;
        runV += len;

        pos.push(
          x0 - nx, roadY, z0 - nz,
          x0 + nx, roadY, z0 + nz,
          x1 + nx, roadY, z1 + nz,
          x1 - nx, roadY, z1 - nz
        );
        for (let k = 0; k < 4; k++) norm.push(0, 1, 0);
        uv.push(0, v0, 1, v0, 1, v1, 0, v1);
        idx.push(vCount, vCount + 1, vCount + 2, vCount, vCount + 2, vCount + 3);
        vCount += 4;

        if (i > 0) addDiscCap(x0, z0, halfW * 0.98, roadY - 0.0008, 10);
      }
      if (!isInsideCustomRoadZone(pts[0], pts[1], r.n)) {
        addDiscCap(pts[0], pts[1], halfW * 0.98, roadY - 0.0008, 10);
      }
      const lx = pts[pts.length - 2];
      const lz = pts[pts.length - 1];
      if (!isInsideCustomRoadZone(lx, lz, r.n)) {
        addDiscCap(lx, lz, halfW * 0.98, roadY - 0.0008, 10);
      }
    }

    if (!idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }

  // 4. Build Clean Intersection Pitch Aprons + Zebra Pedestrian Crosswalks at Major Junctions!
  function buildIntersectionsAndCrosswalks() {
    const apronPos = [];
    const apronNorm = [];
    const apronUv = [];
    const apronIdx = [];
    let aBase = 0;

    const zebraPos = [];
    const zebraNorm = [];
    const zebraUv = [];
    const zebraIdx = [];
    let zBase = 0;

    const zebraZones = [];
    const junctionDiscs = [];

    const pushFlatQuad = (pArr, nArr, uArr, iArr, base, cx, cz, y, w, d, yaw) => {
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const hw = w * 0.5;
      const hd = d * 0.5;
      const corners = [
        [-hw, -hd],
        [hw, -hd],
        [hw, hd],
        [-hw, hd],
      ];
      for (let k = 0; k < 4; k++) {
        const lx = corners[k][0];
        const lz = corners[k][1];
        pArr.push(cx + lx * c + lz * s, y, cz - lx * s + lz * c);
        nArr.push(0, 1, 0);
      }
      uArr.push(0, 0, 1, 0, 1, 1, 0, 1);
      iArr.push(base, base + 1, base + 2, base, base + 2, base + 3);
      return base + 4;
    };

    for (const node of nodeDegreeMap.values()) {
      if (node.count < 2) continue;
      if (isInsideCustomRoadZone(node.x, node.z, '')) continue;
      if (isInsideCustomSidewalkZone(node.x, node.z)) continue;

      // Smooth circular pitch-asphalt junction apron so crossing centerlines blend cleanly like real Khulna more/junctions!
      const rad = node.maxHalfW * 1.12;
      junctionDiscs.push({ x: node.x, z: node.z, r: rad + 0.85 });
      const ay = 0.018;
      const segs = 14;
      const centerIdx = aBase;
      apronPos.push(node.x, ay, node.z);
      apronNorm.push(0, 1, 0);
      apronUv.push(0.5, 0.5);
      aBase++;
      for (let s = 0; s <= segs; s++) {
        const ang = (s / segs) * Math.PI * 2;
        const vx = node.x + Math.cos(ang) * rad;
        const vz = node.z + Math.sin(ang) * rad;
        apronPos.push(vx, ay, vz);
        apronNorm.push(0, 1, 0);
        apronUv.push(0.5 + Math.cos(ang) * 0.45, 0.5 + Math.sin(ang) * 0.45);
        aBase++;
      }
      for (let s = 0; s < segs; s++) {
        apronIdx.push(centerIdx, centerIdx + 1 + s + 1, centerIdx + 1 + s);
      }

      // Add crisp white Zebra Pedestrian Crosswalk + Stop Bar on major junctions (exact Maidan style!)
      if (node.minTier <= 2 && node.count >= 3 && node.yaws.length > 0) {
        const yaw = node.yaws[0];
        const dirX = Math.sin(yaw);
        const dirZ = Math.cos(yaw);
        const crossDist = rad + 2.4;
        const zx = node.x + dirX * crossDist;
        const zz = node.z + dirZ * crossDist;
        if (!isInsideCustomSidewalkZone(zx, zz)) {
          const roadW = node.maxHalfW * 1.72;
          const stripeCount = Math.max(4, Math.floor(roadW / 0.95));
          const perpX = Math.cos(yaw);
          const perpZ = -Math.sin(yaw);
          for (let k = 0; k < stripeCount; k++) {
            const off = (k - (stripeCount - 1) * 0.5) * 0.92;
            zBase = pushFlatQuad(
              zebraPos, zebraNorm, zebraUv, zebraIdx, zBase,
              zx + perpX * off, zz + perpZ * off, 0.021,
              0.46, 2.35, yaw
            );
          }
          // White stop bar 2.1m before zebra crosswalk
          zBase = pushFlatQuad(
            zebraPos, zebraNorm, zebraUv, zebraIdx, zBase,
            zx - dirX * 2.1, zz - dirZ * 2.1, 0.021,
            roadW * 0.46, 0.34, yaw
          );
          zebraZones.push({
            cx: zx,
            cz: zz,
            halfW: roadW * 0.5 + 1.0,
            halfL: 1.95,
            cos: perpX,
            sin: -perpZ,
          });
        }
      }
    }

    const buildBuf = (p, n, u, i) => {
      if (!i.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      g.setIndex(i);
      return g;
    };

    return {
      apronGeo: buildBuf(apronPos, apronNorm, apronUv, apronIdx),
      zebraGeo: buildBuf(zebraPos, zebraNorm, zebraUv, zebraIdx),
      zebraZones,
      junctionDiscs,
    };
  }

  // 5. Build 3D Raised Black-and-Yellow Striped Curbs + 3D Interlocking Hex-Paver Footpaths + Driveway Ramps + Storm Drains!
  // Slightly raised realistic Bangladeshi KCC footpath height (0.27m) + crisp 0.29m curb!
  const FOOTPATH_TOP_Y = 0.27;
  const CURB_TOP_Y = 0.29;
  const CURB_W = 0.20;

  const sidewalkRampZones = [];
  const curbColSegments = [];
  const curbColGrid = new Map();
  const curbColCellSize = 24;
  function registerCurbZone(entry) {
    if (entry.isRamp) sidewalkRampZones.push(entry);
    else curbColSegments.push(entry);
    const gk = `${Math.floor(entry.cx / curbColCellSize)},${Math.floor(entry.cz / curbColCellSize)}`;
    let arr = curbColGrid.get(gk);
    if (!arr) {
      arr = [];
      curbColGrid.set(gk, arr);
    }
    arr.push(entry);
  }

  function isPointInJunctionOrZebra(px, pz, zebraZones, junctionDiscs) {
    for (let i = 0; i < junctionDiscs.length; i++) {
      const jd = junctionDiscs[i];
      const dx = px - jd.x;
      const dz = pz - jd.z;
      if (dx * dx + dz * dz < jd.r * jd.r) return true;
    }
    for (let i = 0; i < zebraZones.length; i++) {
      const zb = zebraZones[i];
      const dx = px - zb.cx;
      const dz = pz - zb.cz;
      if (Math.abs(dx) > zb.halfW + zb.halfL + 1.0 || Math.abs(dz) > zb.halfW + zb.halfL + 1.0) continue;
      const lx = dx * zb.cos - dz * zb.sin;
      const lz = dx * zb.sin + dz * zb.cos;
      if (Math.abs(lx) <= zb.halfW && Math.abs(lz) <= zb.halfL) return true;
    }
    return false;
  }

  // Exact O(1) spatial registry for ONLY actually-emitted 3D sidewalks & curbs (prevents floating over gaps/Expressway shoulders!)
  const builtSidewalkGrid = new Map();
  const builtSwCell = 16;
  function registerBuiltSidewalkBox(cx, cz, width, length, dirX, dirZ, outX, outZ, topY) {
    const hw = width * 0.5;
    const hl = length * 0.5;
    const pad = Math.hypot(hw, hl) + 0.5;
    const x0 = Math.floor((cx - pad) / builtSwCell);
    const x1 = Math.floor((cx + pad) / builtSwCell);
    const z0 = Math.floor((cz - pad) / builtSwCell);
    const z1 = Math.floor((cz + pad) / builtSwCell);
    const rec = { cx, cz, hw, hl, outX, outZ, dirX, dirZ, topY };
    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        const gk = `${gx},${gz}`;
        let arr = builtSidewalkGrid.get(gk);
        if (!arr) {
          arr = [];
          builtSidewalkGrid.set(gk, arr);
        }
        arr.push(rec);
      }
    }
  }

  function build3DSidewalksAndCurbs(zebraZones, junctionDiscs) {
    const fpPos = [];
    const fpNorm = [];
    const fpUv = [];
    const fpIdx = [];
    let fpBase = 0;

    const cbPos = [];
    const cbNorm = [];
    const cbUv = [];
    const cbIdx = [];
    let cbBase = 0;

    const drPos = [];
    const drNorm = [];
    const drUv = [];
    const drIdx = [];
    let drBase = 0;

    const rmPos = [];
    const rmNorm = [];
    const rmUv = [];
    const rmIdx = [];
    let rmBase = 0;

    const pushQuad3D = (pArr, nArr, uArr, iArr, base, p0, p1, p2, p3, nx, ny, nz, u0, v0, u1, v1) => {
      pArr.push(
        p0[0], p0[1], p0[2],
        p1[0], p1[1], p1[2],
        p2[0], p2[1], p2[2],
        p3[0], p3[1], p3[2]
      );
      for (let k = 0; k < 4; k++) nArr.push(nx, ny, nz);
      uArr.push(u0, v0, u1, v0, u1, v1, u0, v1);
      iArr.push(base, base + 1, base + 2, base, base + 2, base + 3);
      return base + 4;
    };

    let drainCounter = 0;
    const placedSidewalkGrid = new Map();
    const swCell = 2.0;
    const canPlaceSidewalkAt = (sx, sz, selfKey) => {
      const gx = Math.floor(sx / swCell);
      const gz = Math.floor(sz / swCell);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const bucket = placedSidewalkGrid.get(`${gx + ox},${gz + oz}`);
          if (!bucket) continue;
          for (let bi = 0; bi < bucket.length; bi++) {
            const ent = bucket[bi];
            if (ent.k === selfKey) continue;
            const dx = sx - ent.x;
            const dz = sz - ent.z;
            if (dx * dx + dz * dz < 1.35 * 1.35) return false;
          }
        }
      }
      return true;
    };
    const markPlacedSidewalkAt = (sx, sz, selfKey) => {
      const key = `${Math.floor(sx / swCell)},${Math.floor(sz / swCell)}`;
      let bucket = placedSidewalkGrid.get(key);
      if (!bucket) {
        bucket = [];
        placedSidewalkGrid.set(key, bucket);
      }
      bucket.push({ x: sx, z: sz, k: selfKey });
    };

    for (let rIdx = 0; rIdx < worldData.roads.length; rIdx++) {
      const r = worldData.roads[rIdx];
      if (r.t > 3) continue; // Major, secondary & tertiary city avenues/streets get full 3D curbs + hex-paver footpaths!
      const pts = r.p;
      if (!pts || pts.length < 4) continue;
      if (r.n === 'Alia Madrasah Approach Road') continue;
      if ((r.n || '').includes('Express Highway')) continue;

      const roadHalfW = (r.w || 6.0) * 0.5;
      const fpWidth = r.t <= 1 ? 2.15 : (r.t === 2 ? 1.75 : 1.40);

      for (const side of [-1, 1]) {
        const selfSwKey = rIdx * 2 + (side > 0 ? 1 : 0);
        const yStagger = ((rIdx * 7 + (side > 0 ? 3 : 0)) % 9) * 0.0014;
        const fpTopY = FOOTPATH_TOP_Y + yStagger;
        const curbTopY = FOOTPATH_TOP_Y + yStagger + 0.012;
        let runDist = 0;
        for (let i = 0; i < pts.length - 2; i += 2) {
          const x0 = pts[i];
          const z0 = pts[i + 1];
          const x1 = pts[i + 2];
          const z1 = pts[i + 3];
          const dx = x1 - x0;
          const dz = z1 - z0;
          const segLen = Math.hypot(dx, dz);
          if (segLen < 1.2) continue;

          const dirX = dx / segLen;
          const dirZ = dz / segLen;
          // Outward unit normal pointing away from road center on `side`
          const outX = (-dirZ) * side;
          const outZ = dirX * side;

          const selfSegIdx = i >> 1;
          // Fine 1.5m step subdivision so curbs & footpaths cut cleanly right at EVERY road junction & zebra crossing!
          const steps = Math.max(1, Math.ceil(segLen / 1.5));
          const stepLen = segLen / steps;

          for (let s = 0; s < steps; s++) {
            const t0 = s / steps;
            const t1 = (s + 1) / steps;
            const tm = (s + 0.5) / steps;

            const mx = x0 + dx * tm;
            const mz = z0 + dz * tm;
            const swMidX = mx + outX * (roadHalfW + CURB_W + fpWidth * 0.48);
            const swMidZ = mz + outZ * (roadHalfW + CURB_W + fpWidth * 0.48);
            let stepBlocked = !canPlaceSidewalkAt(swMidX, swMidZ, selfSwKey);
            if (!stepBlocked) {
              for (const tc of [t0, tm, t1]) {
                const cx = x0 + dx * tc;
                const cz = z0 + dz * tc;
                for (const offD of [roadHalfW + CURB_W * 0.5, roadHalfW + CURB_W + fpWidth * 0.45, roadHalfW + CURB_W + fpWidth * 0.88]) {
                  const tx = cx + outX * offD;
                  const tz = cz + outZ * offD;
                  if (
                    isInsideCustomSidewalkZone(tx, tz)
                    || isPointInOtherRoadCarriageway(tx, tz, rIdx, 0.98, selfSegIdx)
                    || isPointInJunctionOrZebra(tx, tz, zebraZones, junctionDiscs)
                  ) {
                    stepBlocked = true;
                    break;
                  }
                }
                if (stepBlocked) break;
              }
            }
            if (stepBlocked) {
              runDist += stepLen;
              continue;
            }
            markPlacedSidewalkAt(swMidX, swMidZ, selfSwKey);

            const sx0 = x0 + dx * t0;
            const sz0 = z0 + dz * t0;
            const sx1 = x0 + dx * t1;
            const sz1 = z0 + dz * t1;

            // Curb inner (road-facing) & outer edges
            const ci0x = sx0 + outX * roadHalfW;
            const ci0z = sz0 + outZ * roadHalfW;
            const ci1x = sx1 + outX * roadHalfW;
            const ci1z = sz1 + outZ * roadHalfW;

            const co0x = sx0 + outX * (roadHalfW + CURB_W);
            const co0z = sz0 + outZ * (roadHalfW + CURB_W);
            const co1x = sx1 + outX * (roadHalfW + CURB_W);
            const co1z = sz1 + outZ * (roadHalfW + CURB_W);

            // Footpath outer edge
            const fo0x = sx0 + outX * (roadHalfW + CURB_W + fpWidth);
            const fo0z = sz0 + outZ * (roadHalfW + CURB_W + fpWidth);
            const fo1x = sx1 + outX * (roadHalfW + CURB_W + fpWidth);
            const fo1z = sz1 + outZ * (roadHalfW + CURB_W + fpWidth);

            const cv0 = runDist / 0.96;
            const cv1 = (runDist + stepLen) / 0.96;

            // Place sloped shop/house entrance driveway ramps periodically along major & secondary avenues (clear of ends)
            const isDrivewayRamp = r.t <= 2 && stepLen >= 1.1 && (s % 24 >= 10 && s % 24 <= 12);
            if (isDrivewayRamp) {
              const rampDepth = Math.min(fpWidth * 0.72, 1.08);
              const ri0x = sx0 + outX * (roadHalfW + rampDepth);
              const ri0z = sz0 + outZ * (roadHalfW + rampDepth);
              const ri1x = sx1 + outX * (roadHalfW + rampDepth);
              const ri1z = sz1 + outZ * (roadHalfW + rampDepth);
              if (side === 1) {
                rmBase = pushQuad3D(
                  rmPos, rmNorm, rmUv, rmIdx, rmBase,
                  [ci0x, 0.004, ci0z], [ri0x, fpTopY, ri0z],
                  [ri1x, fpTopY, ri1z], [ci1x, 0.004, ci1z],
                  -outX * 0.2, 0.98, -outZ * 0.2, 0, 0, 1, stepLen * 0.5
                );
                fpBase = pushQuad3D(
                  fpPos, fpNorm, fpUv, fpIdx, fpBase,
                  [ri0x, fpTopY, ri0z], [fo0x, fpTopY, fo0z],
                  [fo1x, fpTopY, fo1z], [ri1x, fpTopY, ri1z],
                  0, 1, 0, 0, runDist * 0.42, (fpWidth - rampDepth + CURB_W) * 0.42, (runDist + stepLen) * 0.42
                );
                fpBase = pushQuad3D(
                  fpPos, fpNorm, fpUv, fpIdx, fpBase,
                  [fo0x, fpTopY, fo0z], [fo0x, -0.08, fo0z],
                  [fo1x, -0.08, fo1z], [fo1x, fpTopY, fo1z],
                  outX, 0, outZ, 0, runDist * 0.42, 0.12, (runDist + stepLen) * 0.42
                );
              } else {
                rmBase = pushQuad3D(
                  rmPos, rmNorm, rmUv, rmIdx, rmBase,
                  [ri0x, fpTopY, ri0z], [ci0x, 0.004, ci0z],
                  [ci1x, 0.004, ci1z], [ri1x, fpTopY, ri1z],
                  -outX * 0.2, 0.98, -outZ * 0.2, 0, 0, 1, stepLen * 0.5
                );
                fpBase = pushQuad3D(
                  fpPos, fpNorm, fpUv, fpIdx, fpBase,
                  [fo0x, fpTopY, fo0z], [ri0x, fpTopY, ri0z],
                  [ri1x, fpTopY, ri1z], [fo1x, fpTopY, fo1z],
                  0, 1, 0, 0, runDist * 0.42, (fpWidth - rampDepth + CURB_W) * 0.42, (runDist + stepLen) * 0.42
                );
                fpBase = pushQuad3D(
                  fpPos, fpNorm, fpUv, fpIdx, fpBase,
                  [fo1x, fpTopY, fo1z], [fo1x, -0.08, fo1z],
                  [fo0x, -0.08, fo0z], [fo0x, fpTopY, fo0z],
                  outX, 0, outZ, 0, (runDist + stepLen) * 0.42, 0.12, runDist * 0.42
                );
              }
              registerBuiltSidewalkBox(
                mx + outX * (roadHalfW + rampDepth + (fpWidth + CURB_W - rampDepth) * 0.5),
                mz + outZ * (roadHalfW + rampDepth + (fpWidth + CURB_W - rampDepth) * 0.5),
                Math.max(0.1, fpWidth + CURB_W - rampDepth),
                stepLen + 0.08,
                dirX, dirZ, outX, outZ,
                fpTopY
              );
              registerCurbZone({
                isRamp: true,
                cx: mx + outX * (roadHalfW + rampDepth * 0.5),
                cz: mz + outZ * (roadHalfW + rampDepth * 0.5),
                roadEdgeX: mx + outX * roadHalfW,
                roadEdgeZ: mz + outZ * roadHalfW,
                dirX,
                dirZ,
                outX,
                outZ,
                halfL: stepLen * 0.5 + 0.08,
                rampDepth,
                topY: fpTopY,
              });
            } else {
              // Ensure outward CCW winding regardless of side = -1 or +1
              if (side === 1) {
                // 1) Curb Top Face
                cbBase = pushQuad3D(
                  cbPos, cbNorm, cbUv, cbIdx, cbBase,
                  [ci0x, curbTopY, ci0z], [co0x, curbTopY, co0z],
                  [co1x, curbTopY, co1z], [ci1x, curbTopY, ci1z],
                  0, 1, 0, 0, cv0, 1, cv1
                );
                // 2) Curb Road-Facing Vertical Riser
                cbBase = pushQuad3D(
                  cbPos, cbNorm, cbUv, cbIdx, cbBase,
                  [ci0x, -0.02, ci0z], [ci0x, curbTopY, ci0z],
                  [ci1x, curbTopY, ci1z], [ci1x, -0.02, ci1z],
                  -outX, 0, -outZ, 0, cv0, 1, cv1
                );
                // 3) Hex-Paver Sidewalk Top Face
                fpBase = pushQuad3D(
                  fpPos, fpNorm, fpUv, fpIdx, fpBase,
                  [co0x, fpTopY, co0z], [fo0x, fpTopY, fo0z],
                  [fo1x, fpTopY, fo1z], [co1x, fpTopY, co1z],
                  0, 1, 0, 0, runDist * 0.42, fpWidth * 0.42, (runDist + stepLen) * 0.42
                );
                // 4) Hex-Paver Outer Skirt (prevents floating gap on outer terrain!)
                fpBase = pushQuad3D(
                  fpPos, fpNorm, fpUv, fpIdx, fpBase,
                  [fo0x, fpTopY, fo0z], [fo0x, -0.08, fo0z],
                  [fo1x, -0.08, fo1z], [fo1x, fpTopY, fo1z],
                  outX, 0, outZ, 0, runDist * 0.42, 0.12, (runDist + stepLen) * 0.42
                );
              } else {
                // Reversed vertex order for side === -1 so face normals stay +Y / outward!
                cbBase = pushQuad3D(
                  cbPos, cbNorm, cbUv, cbIdx, cbBase,
                  [co0x, curbTopY, co0z], [ci0x, curbTopY, ci0z],
                  [ci1x, curbTopY, ci1z], [co1x, curbTopY, co1z],
                  0, 1, 0, 0, cv0, 1, cv1
                );
                cbBase = pushQuad3D(
                  cbPos, cbNorm, cbUv, cbIdx, cbBase,
                  [ci1x, -0.02, ci1z], [ci1x, curbTopY, ci1z],
                  [ci0x, curbTopY, ci0z], [ci0x, -0.02, ci0z],
                  -outX, 0, -outZ, 0, cv1, 1, cv0
                );
                fpBase = pushQuad3D(
                  fpPos, fpNorm, fpUv, fpIdx, fpBase,
                  [fo0x, fpTopY, fo0z], [co0x, fpTopY, co0z],
                  [co1x, fpTopY, co1z], [fo1x, fpTopY, fo1z],
                  0, 1, 0, 0, runDist * 0.42, fpWidth * 0.42, (runDist + stepLen) * 0.42
                );
                fpBase = pushQuad3D(
                  fpPos, fpNorm, fpUv, fpIdx, fpBase,
                  [fo1x, fpTopY, fo1z], [fo1x, -0.08, fo1z],
                  [fo0x, -0.08, fo0z], [fo0x, fpTopY, fo0z],
                  outX, 0, outZ, 0, (runDist + stepLen) * 0.42, 0.12, runDist * 0.42
                );
              }
              registerBuiltSidewalkBox(
                mx + outX * (roadHalfW + CURB_W * 0.5),
                mz + outZ * (roadHalfW + CURB_W * 0.5),
                CURB_W + 0.02,
                stepLen + 0.06,
                dirX, dirZ, outX, outZ,
                curbTopY
              );
              registerBuiltSidewalkBox(
                mx + outX * (roadHalfW + CURB_W + fpWidth * 0.5),
                mz + outZ * (roadHalfW + CURB_W + fpWidth * 0.5),
                fpWidth,
                stepLen + 0.08,
                dirX, dirZ, outX, outZ,
                fpTopY
              );
              registerCurbZone({
                isRamp: false,
                cx: mx + outX * (roadHalfW + CURB_W * 0.5),
                cz: mz + outZ * (roadHalfW + CURB_W * 0.5),
                dirX,
                dirZ,
                outX,
                outZ,
                halfL: stepLen * 0.5 + 0.04,
                halfW: CURB_W * 0.5 + 0.04,
              });
            }

            // Embedded Cast-Iron Storm-Drain Grate every ~16m on major avenues (r.t <= 2)
            drainCounter++;
            if (r.t <= 2 && fpWidth >= 1.7 && (drainCounter % 12 === 0)) {
              const gx = mx + outX * (roadHalfW + CURB_W + 0.52);
              const gz = mz + outZ * (roadHalfW + CURB_W + 0.52);
              const hw = 0.32;
              const hd = 0.34;
              const pA = [gx - dirX * hd - outX * hw, FOOTPATH_TOP_Y + 0.004, gz - dirZ * hd - outZ * hw];
              const pB = [gx - dirX * hd + outX * hw, FOOTPATH_TOP_Y + 0.004, gz - dirZ * hd + outZ * hw];
              const pC = [gx + dirX * hd + outX * hw, FOOTPATH_TOP_Y + 0.004, gz + dirZ * hd + outZ * hw];
              const pD = [gx + dirX * hd - outX * hw, FOOTPATH_TOP_Y + 0.004, gz + dirZ * hd - outZ * hw];
              if (side === 1) {
                drBase = pushQuad3D(drPos, drNorm, drUv, drIdx, drBase, pA, pB, pC, pD, 0, 1, 0, 0, 0, 1, 1);
              } else {
                drBase = pushQuad3D(drPos, drNorm, drUv, drIdx, drBase, pB, pA, pD, pC, 0, 1, 0, 0, 0, 1, 1);
              }
            }

            runDist += stepLen;
          }
        }
      }
    }

    const buildBuf = (p, n, u, i) => {
      if (!i.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      g.setIndex(i);
      return g;
    };

    return {
      footpathGeo: buildBuf(fpPos, fpNorm, fpUv, fpIdx),
      curbGeo: buildBuf(cbPos, cbNorm, cbUv, cbIdx),
      drainGeo: buildBuf(drPos, drNorm, drUv, drIdx),
      rampGeo: buildBuf(rmPos, rmNorm, rmUv, rmIdx),
    };
  }

  // 6. Build Authentic Google Khulna 3D Boulevard Central Medians (Yellow-Black Curbs + Median Shrubs + Dual-Arm Streetlights)
  //    & BSN V7.2 Red-and-White Concrete Roadside Safety Bollards!
  function buildKhulnaMediansAndBollards() {
    const medCurbPos = [];
    const medCurbNorm = [];
    const medCurbUv = [];
    const medCurbIdx = [];
    let mcBase = 0;

    const brickMedPos = [];
    const brickMedNorm = [];
    const brickMedUv = [];
    const brickMedIdx = [];
    let bmBase = 0;

    const greenPos = [];
    const greenNorm = [];
    const greenCol = [];
    const greenIdx = [];
    let grBase = 0;

    const polePos = [];
    const poleNorm = [];
    const poleIdx = [];
    let plBase = 0;

    const lampPos = [];
    const lampNorm = [];
    const lampIdx = [];
    let lmBase = 0;

    const bolPos = [];
    const bolNorm = [];
    const bolUv = [];
    const bolIdx = [];
    let blBase = 0;

    const pushBoxSimple = (pArr, nArr, iArr, cArr, base, cx, cy, cz, sx, sy, sz, yaw, rgb = null) => {
      const g = new THREE.BoxGeometry(sx, sy, sz);
      if (yaw) g.rotateY(yaw);
      g.translate(cx, cy, cz);
      const gp = g.attributes.position;
      const gn = g.attributes.normal;
      const gi = g.index;
      for (let i = 0; i < gp.count; i++) {
        pArr.push(gp.getX(i), gp.getY(i), gp.getZ(i));
        nArr.push(gn.getX(i), gn.getY(i), gn.getZ(i));
        if (cArr && rgb) cArr.push(rgb[0], rgb[1], rgb[2]);
      }
      for (let i = 0; i < gi.count; i++) iArr.push(base + gi.getX(i));
      const next = base + gp.count;
      g.dispose();
      return next;
    };

    const pushCylSimple = (pArr, nArr, uArr, iArr, cArr, base, cx, cy, cz, rTop, rBot, h, segs, rgb = null) => {
      const g = new THREE.CylinderGeometry(rTop, rBot, h, segs);
      g.translate(cx, cy, cz);
      const gp = g.attributes.position;
      const gn = g.attributes.normal;
      const gu = g.attributes.uv;
      const gi = g.index;
      for (let i = 0; i < gp.count; i++) {
        pArr.push(gp.getX(i), gp.getY(i), gp.getZ(i));
        nArr.push(gn.getX(i), gn.getY(i), gn.getZ(i));
        if (uArr) uArr.push(gu.getX(i), gu.getY(i));
        if (cArr && rgb) cArr.push(rgb[0], rgb[1], rgb[2]);
      }
      for (let i = 0; i < gi.count; i++) iArr.push(base + gi.getX(i));
      const next = base + gp.count;
      g.dispose();
      return next;
    };

    const pushCurbQuad = (p0, p1, p2, p3, nx, ny, nz, u0, v0, u1, v1) => {
      medCurbPos.push(
        p0[0], p0[1], p0[2],
        p1[0], p1[1], p1[2],
        p2[0], p2[1], p2[2],
        p3[0], p3[1], p3[2]
      );
      for (let k = 0; k < 4; k++) medCurbNorm.push(nx, ny, nz);
      medCurbUv.push(u0, v0, u1, v0, u1, v1, u0, v1);
      medCurbIdx.push(mcBase, mcBase + 1, mcBase + 2, mcBase, mcBase + 2, mcBase + 3);
      mcBase += 4;
    };

    const pushBrickQuad = (p0, p1, p2, p3, nx, ny, nz, u0, v0, u1, v1) => {
      brickMedPos.push(
        p0[0], p0[1], p0[2],
        p1[0], p1[1], p1[2],
        p2[0], p2[1], p2[2],
        p3[0], p3[1], p3[2]
      );
      for (let k = 0; k < 4; k++) brickMedNorm.push(nx, ny, nz);
      brickMedUv.push(u0, v0, u1, v0, u1, v1, u0, v1);
      brickMedIdx.push(bmBase, bmBase + 1, bmBase + 2, bmBase, bmBase + 2, bmBase + 3);
      bmBase += 4;
    };

    const isNearCrossStreetOrJunction = (px, pz, selfYaw) => {
      if (px > 955) return true; // Keep Rupsha Ferry & Rupsha Bridge climb approach open!
      if ((px + 855) ** 2 + (pz + 765) ** 2 < 22 * 22) return true; // Shib Bari More Roundabout
      if ((px + 885) ** 2 + (pz + 1012) ** 2 < 22 * 22) return true; // Khulna New Market Gate 1 front
      if ((px + 964) ** 2 + (pz + 1012) ** 2 < 24 * 24) return true; // Khulna New Market SW Roundabout
      if ((px + 810) ** 2 + (pz + 1012) ** 2 < 20 * 20) return true; // Khulna New Market SE Baitun Noor Junction
      if ((px + 835) ** 2 + (pz + 485) ** 2 < 16 * 16) return true; // Khulna City Hospital ambulance entry
      if ((px + 938) ** 2 + (pz + 565) ** 2 < 16 * 16) return true; // BSN Petrol Pump West entry
      if ((px + 1140) ** 2 + (pz - 774) ** 2 < 24 * 24) return true; // Zero Point Roundabout
      if ((px + 1065) ** 2 + (pz - 225) ** 2 < 20 * 20) return true; // Gollamari More Roundabout
      if ((px + 1120) ** 2 + (pz + 565) ** 2 < 22 * 22) return true; // Sonadanga Terminal entry
      if ((px - 360) ** 2 + (pz - 766) ** 2 < 18 * 18) return true; // Expressway Petrol Pump opening
      if (Math.abs(px + 680) < 12 && pz > 745 && pz < 790) return true; // Expressway Mid-West U-Turn opening
      const gx = Math.floor(px / cellSize);
      const gz = Math.floor(pz / cellSize);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const list = roadSegGrid.get(`${gx + dx},${gz + dz}`);
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const s = list[i];
            const sYaw = Math.atan2(s.bx - s.ax, s.bz - s.az);
            const cosDiff = Math.abs(Math.cos(selfYaw - sYaw));
            if (cosDiff < 0.78) {
              const clearR = s.halfW + 3.8;
              if (pointToSegDistSq(px, pz, s.ax, s.az, s.bx, s.bz) < clearR * clearR) return true;
            }
          }
        }
      }
      for (const node of nodeDegreeMap.values()) {
        if (node.count >= 3) {
          const d2 = (px - node.x) * (px - node.x) + (pz - node.z) * (pz - node.z);
          if (d2 < 14.5 * 14.5) return true;
        }
      }
      return false;
    };

    // Find parallel twin arterial segment (if dual carriageway in OSM) so median sits cleanly BETWEEN the two carriageways!
    const findParallelTwinMidpoint = (px, pz, selfRIdx, selfYaw) => {
      const gx = Math.floor(px / cellSize);
      const gz = Math.floor(pz / cellSize);
      let bestTwin = null;
      let bestDistSq = 14.0 * 14.0;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const list = roadSegGrid.get(`${gx + dx},${gz + dz}`);
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const s = list[i];
            if (s.rIdx === selfRIdx || s.tier > 0) continue;
            const sYaw = Math.atan2(s.bx - s.ax, s.bz - s.az);
            if (Math.abs(Math.cos(selfYaw - sYaw)) < 0.90) continue;
            const vx = s.bx - s.ax;
            const vz = s.bz - s.az;
            const l2 = vx * vx + vz * vz;
            if (l2 < 1e-4) continue;
            const t = Math.max(0, Math.min(1, ((px - s.ax) * vx + (pz - s.az) * vz) / l2));
            const cx = s.ax + vx * t;
            const cz = s.az + vz * t;
            const d2 = (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
            if (d2 >= 1.8 * 1.8 && d2 < bestDistSq) {
              bestDistSq = d2;
              bestTwin = { rIdx: s.rIdx, mx: (px + cx) * 0.5, mz: (pz + cz) * 0.5 };
            }
          }
        }
      }
      return bestTwin;
    };

    const rnd = seeded(88421);
    let lampAccum = 0;
    let shrubAccum = 0;
    const expressMedianTransforms = [];
    const expressOuterGrassTransforms = [];
    const expressMedianBoxes = [];
    const medianColGrid = new Map();
    const medianCellSize = 32;

    const expWhitePos = [];
    const expWhiteNorm = [];
    const expWhiteIdx = [];
    let ewBase = 0;

    const expYellowPos = [];
    const expYellowNorm = [];
    const expYellowIdx = [];
    let eyBase = 0;

    const expStudPos = [];
    const expStudNorm = [];
    const expStudIdx = [];
    let esBase = 0;

    const pushFlatStripQuad = (pArr, nArr, iArr, base, cx, cz, y, wX, lenZ, yaw) => {
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const hw = wX * 0.5;
      const hl = lenZ * 0.5;
      for (const [lx, lz] of [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]]) {
        pArr.push(cx + lx * c + lz * s, y, cz - lx * s + lz * c);
        nArr.push(0, 1, 0);
      }
      iArr.push(base, base + 1, base + 2, base, base + 2, base + 3);
      return base + 4;
    };

    const pushHighwayArrow = (cx, cz, yaw, dirSign = 1) => {
      const dX = Math.sin(yaw) * dirSign;
      const dZ = Math.cos(yaw) * dirSign;
      const pX = Math.cos(yaw) * dirSign;
      const pZ = -Math.sin(yaw) * dirSign;
      const y = 0.009;
      // Arrow shaft
      ewBase = pushFlatStripQuad(expWhitePos, expWhiteNorm, expWhiteIdx, ewBase, cx - dX * 0.45, cz - dZ * 0.45, y, 0.24, 2.2, yaw);
      // Arrow head triangle pointing along travel direction
      const tipX = cx + dX * 1.45;
      const tipZ = cz + dZ * 1.45;
      const bX = cx + dX * 0.45;
      const bZ = cz + dZ * 0.45;
      expWhitePos.push(
        bX - pX * 0.44, y, bZ - pZ * 0.44,
        bX + pX * 0.44, y, bZ + pZ * 0.44,
        tipX, y, tipZ,
      );
      for (let k = 0; k < 3; k++) expWhiteNorm.push(0, 1, 0);
      expWhiteIdx.push(ewBase, ewBase + 1, ewBase + 2);
      ewBase += 3;
    };

    for (let rIdx = 0; rIdx < worldData.roads.length; rIdx++) {
      const r = worldData.roads[rIdx];
      const isBrickMedian = Boolean(r.brickMedian);
      const isCandidateBoulevard = isBrickMedian || (r.t === 0 && (r.w || 0) >= 10.5) || (r.t === 1 && (r.w || 0) >= 10.8);
      if (!isCandidateBoulevard) continue;
      const pts = r.p;
      if (!pts || pts.length < 4) continue;
      const medH = isBrickMedian ? 0.34 : 0.22;
      const medHalfW = isBrickMedian ? 0.68 : 0.44;
      const isExpressway = (r.n || '').includes('Express Highway');

      let runDist = 0;
      for (let i = 0; i < pts.length - 2; i += 2) {
        const x0 = pts[i];
        const z0 = pts[i + 1];
        const x1 = pts[i + 2];
        const z1 = pts[i + 3];
        const dx = x1 - x0;
        const dz = z1 - z0;
        const segLen = Math.hypot(dx, dz);
        if (segLen < 4.0) continue;

        const yaw = Math.atan2(dx, dz);
        const steps = isExpressway ? Math.max(1, Math.round(segLen / 8.0)) : Math.max(1, Math.ceil(segLen / 6.4));
        const stepLen = segLen / steps;

        for (let s = 0; s < steps; s++) {
          const t0 = s / steps;
          const t1 = (s + 1) / steps;
          const tm = (s + 0.5) / steps;
          let mx = x0 + dx * tm;
          let mz = z0 + dz * tm;

          const twin = isBrickMedian ? null : findParallelTwinMidpoint(mx, mz, rIdx, yaw);
          if (twin && twin.rIdx < rIdx) {
            // Only build once per twin dual-carriageway pair
            runDist += stepLen;
            continue;
          }

          let ax = x0 + dx * t0;
          let az = z0 + dz * t0;
          let bx = x0 + dx * t1;
          let bz = z0 + dz * t1;

          if (twin) {
            const shiftX = twin.mx - mx;
            const shiftZ = twin.mz - mz;
            mx = twin.mx;
            mz = twin.mz;
            ax += shiftX;
            az += shiftZ;
            bx += shiftX;
            bz += shiftZ;
          } else if (!isBrickMedian && (r.w || 0) < 10.8) {
            runDist += stepLen;
            continue;
          }

          const dirX = dx / segLen;
          const dirZ = dz / segLen;
          const perpX = -dirZ;
          const perpZ = dirX;

          if (isExpressway) {
            // Authentic Google Street View N709 Khulna City Bypass White Markings:
            // Center dashed white divider + solid white median-side edge + solid white outer shoulder edge (no yellow/arrows/glowing studs)
            const hwHalf = (r.w || 26.0) * 0.5;
            const dashLaneOff = 6.45;
            const edgeOff = hwHalf - 0.95;
            const medEdgeOff = 1.05;
            const clearAll = !isInsideCustomRoadZone(mx, mz, r.n) && !isInsideCustomSidewalkZone(mx, mz);
            const clearPerp = clearAll && !isPointInOtherRoadCarriageway(mx, mz, rIdx, 3.0);
            if (clearPerp && mx > -1105 && mx < 972) {
              for (const side of [-1, 1]) {
                // Clean 3.05m white dashed centerline down middle of BOTH 2-lane carriageways
                const dCx = mx + perpX * (dashLaneOff * side);
                const dCz = mz + perpZ * (dashLaneOff * side);
                ewBase = pushFlatStripQuad(expWhitePos, expWhiteNorm, expWhiteIdx, ewBase, dCx, dCz, 0.0085, 0.15, 3.05, yaw);

                // Continuous solid white outer shoulder edge line
                const eCx = mx + perpX * (edgeOff * side);
                const eCz = mz + perpZ * (edgeOff * side);
                ewBase = pushFlatStripQuad(expWhitePos, expWhiteNorm, expWhiteIdx, ewBase, eCx, eCz, 0.0082, 0.16, stepLen + 0.06, yaw);

                // Continuous solid white inner edge line hugging the brick median (matches Street View N709)
                if (!isNearCrossStreetOrJunction(mx, mz, yaw)) {
                  const mCx = mx + perpX * (medEdgeOff * side);
                  const mCz = mz + perpZ * (medEdgeOff * side);
                  ewBase = pushFlatStripQuad(expWhitePos, expWhiteNorm, expWhiteIdx, ewBase, mCx, mCz, 0.0082, 0.15, stepLen + 0.06, yaw);
                }
              }
            }
          }

          if (
            isInsideCustomRoadZone(mx, mz, r.n)
            || isInsideCustomSidewalkZone(mx, mz)
            || isNearCrossStreetOrJunction(mx, mz, yaw)
          ) {
            runDist += stepLen;
            continue;
          }

          const uvSpan = isBrickMedian ? 1.8 : 0.96;
          const cv0 = runDist / uvSpan;
          const cv1 = (runDist + stepLen) / uvSpan;

          const l0 = [ax - perpX * medHalfW, medH, az - perpZ * medHalfW];
          const r0 = [ax + perpX * medHalfW, medH, az + perpZ * medHalfW];
          const r1 = [bx + perpX * medHalfW, medH, bz + perpZ * medHalfW];
          const l1 = [bx - perpX * medHalfW, medH, bz - perpZ * medHalfW];

          if (isExpressway) {
            // Sleek narrow brick divider (scaleX=0.72 -> ~1.16m wide) with raised wall height (scaleY=1.32 -> ~0.84m tall)
            expressMedianTransforms.push({ x: mx, z: mz, yaw, scaleX: 0.72, scaleY: 1.32, scaleZ: stepLen / 8.0 });
            const box = {
              cx: mx,
              cz: mz,
              dirX,
              dirZ,
              perpX,
              perpZ,
              halfL: stepLen * 0.5 + 0.06,
              halfW: 0.60,
              topY: 0.84,
            };
            expressMedianBoxes.push(box);
            const gKey = `${Math.floor(mx / medianCellSize)},${Math.floor(mz / medianCellSize)}`;
            let gArr = medianColGrid.get(gKey);
            if (!gArr) {
              gArr = [];
              medianColGrid.set(gKey, gArr);
            }
            gArr.push(box);

            // Outer highway shoulder grass/bush mesh cleanly outside widened 26m carriageway
            const edgeOut = (r.w || 26.0) * 0.5 + 0.82;
            for (const side of [-1, 1]) {
              const bxS = mx + perpX * (edgeOut * side);
              const bzS = mz + perpZ * (edgeOut * side);
              const inPetrolEntry = bxS > 328 && bxS < 392 && bzS < mz;
              if (
                !inPetrolEntry
                && !isNearCrossStreetOrJunction(bxS, bzS, yaw)
                && !isPointInOtherRoadCarriageway(bxS, bzS, rIdx, 2.2)
              ) {
                expressOuterGrassTransforms.push({
                  x: bxS,
                  y: -0.44,
                  z: bzS,
                  yaw: side < 0 ? yaw + Math.PI : yaw,
                  scaleX: 1.42,
                  scaleY: 1.22,
                  scaleZ: stepLen / 8.0,
                });
              }
            }
          } else if (isBrickMedian) {
            // Proud Bangladeshi Red-Brick Median Wall + Brick Planter Strip!
            pushBrickQuad(l0, r0, r1, l1, 0, 1, 0, 0.15, cv0, 0.85, cv1);
            pushBrickQuad(
              [l1[0], -0.02, l1[2]], [l1[0], medH, l1[2]], [l0[0], medH, l0[2]], [l0[0], -0.02, l0[2]],
              -perpX, 0, -perpZ, cv1, 1, cv0, 0
            );
            pushBrickQuad(
              [r0[0], -0.02, r0[2]], [r0[0], medH, r0[2]], [r1[0], medH, r1[2]], [r1[0], -0.02, r1[2]],
              perpX, 0, perpZ, cv0, 0, cv1, 1
            );
            grBase = pushBoxSimple(
              greenPos, greenNorm, greenIdx, greenCol, grBase,
              mx, medH + 0.018, mz, medHalfW * 1.24, 0.036, stepLen * 0.96, yaw,
              [0.24, 0.19, 0.14]
            );
          } else {
            // Standard Yellow-Black Striped Urban Curb Median
            pushCurbQuad(l0, r0, r1, l1, 0, 1, 0, 0, cv0, 1, cv1);
            pushCurbQuad(
              [l1[0], -0.02, l1[2]], [l1[0], medH, l1[2]], [l0[0], medH, l0[2]], [l0[0], -0.02, l0[2]],
              -perpX, 0, -perpZ, cv1, 1, cv0, 0
            );
            pushCurbQuad(
              [r0[0], -0.02, r0[2]], [r0[0], medH, r0[2]], [r1[0], medH, r1[2]], [r1[0], -0.02, r1[2]],
              perpX, 0, perpZ, cv0, 0, cv1, 1
            );
            grBase = pushBoxSimple(
              greenPos, greenNorm, greenIdx, greenCol, grBase,
              mx, medH + 0.018, mz, medHalfW * 1.24, 0.036, stepLen * 0.96, yaw,
              [0.24, 0.19, 0.14]
            );
          }

          // Trimmed tropical Khulna boulevard median shrubs on non-expressway boulevards
          if (!isExpressway) {
            shrubAccum += stepLen;
            if (shrubAccum >= 3.2) {
              shrubAccum = 0;
              const shH = 0.58 + rnd() * 0.34;
              const shR = (isBrickMedian ? 0.34 : 0.28) + rnd() * 0.09;
              const isFlowering = rnd() > 0.72;
              const leafRgb = isFlowering ? [0.80, 0.22, 0.16] : [0.18 + rnd() * 0.07, 0.46 + rnd() * 0.12, 0.16 + rnd() * 0.05];
              grBase = pushCylSimple(
                greenPos, greenNorm, null, greenIdx, greenCol, grBase,
                mx, medH + shH * 0.52, mz, shR * 0.78, shR, shH, 7, leafRgb
              );
            }
          }

          // Galvanized Dual-Arm Khulna Highway Streetlights along urban medians (~every 26m);
          // Rupsha Bridge <-> Zero Point Express Highway keeps a clean brick + plant median with no median lampposts.
          if (!isExpressway) {
            lampAccum += stepLen;
            if (lampAccum >= (isBrickMedian ? 25.0 : 28.0)) {
              lampAccum = 0;
              const poleH = isBrickMedian ? 9.2 : 8.4;
              plBase = pushCylSimple(
                polePos, poleNorm, null, poleIdx, null, plBase,
                mx, medH + poleH * 0.5, mz, 0.08, 0.14, poleH, 8
              );
              plBase = pushBoxSimple(
                polePos, poleNorm, poleIdx, null, plBase,
                mx, medH + poleH - 0.12, mz, 3.40, 0.09, 0.09, yaw
              );
              for (const sgn of [-1, 1]) {
                const lx = mx + perpX * (1.62 * sgn);
                const lz = mz + perpZ * (1.62 * sgn);
                plBase = pushBoxSimple(
                  polePos, poleNorm, poleIdx, null, plBase,
                  lx, medH + poleH - 0.08, lz, 0.54, 0.09, 0.28, yaw
                );
                lmBase = pushBoxSimple(
                  lampPos, lampNorm, lampIdx, null, lmBase,
                  lx, medH + poleH - 0.14, lz, 0.44, 0.04, 0.20, yaw
                );
              }
            }
          }

          runDist += stepLen;
        }
      }
    }

    // BSN V7.2 Red-and-White Concrete Roadside Safety Bollards along major avenue junction corners
    for (const node of nodeDegreeMap.values()) {
      if (node.minTier > 1 || node.count < 3 || node.yaws.length === 0) continue;
      if (isInsideCustomRoadZone(node.x, node.z, '') || isInsideCustomSidewalkZone(node.x, node.z)) continue;
      const yaw = node.yaws[0];
      const dirX = Math.sin(yaw);
      const dirZ = Math.cos(yaw);
      const perpX = Math.cos(yaw);
      const perpZ = -Math.sin(yaw);
      const outerOff = node.maxHalfW + CURB_W + 0.22;
      for (const side of [-1, 1]) {
        for (let b = 0; b < 4; b++) {
          const distAlong = node.maxHalfW + 3.6 + b * 1.85;
          const bx = node.x + dirX * distAlong + perpX * (outerOff * side);
          const bz = node.z + dirZ * distAlong + perpZ * (outerOff * side);
          if (isInsideCustomSidewalkZone(bx, bz) || isPointInOtherRoadCarriageway(bx, bz, -1, 0.5)) continue;
          blBase = pushCylSimple(
            bolPos, bolNorm, bolUv, bolIdx, null, blBase,
            bx, FOOTPATH_TOP_Y + 0.39, bz, 0.105, 0.118, 0.78, 8
          );
        }
      }
    }

    const makeGeo = (p, n, u, c, idx) => {
      if (!idx.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      if (u) g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      if (c) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      g.setIndex(idx);
      return g;
    };

    return {
      medCurbGeo: makeGeo(medCurbPos, medCurbNorm, medCurbUv, null, medCurbIdx),
      brickMedGeo: makeGeo(brickMedPos, brickMedNorm, brickMedUv, null, brickMedIdx),
      medGreenGeo: makeGeo(greenPos, greenNorm, null, greenCol, greenIdx),
      medPoleGeo: makeGeo(polePos, poleNorm, null, null, poleIdx),
      medLampGeo: makeGeo(lampPos, lampNorm, null, null, lampIdx),
      bollardGeo: makeGeo(bolPos, bolNorm, bolUv, null, bolIdx),
      expWhiteGeo: makeGeo(expWhitePos, expWhiteNorm, null, null, expWhiteIdx),
      expYellowGeo: makeGeo(expYellowPos, expYellowNorm, null, null, expYellowIdx),
      expStudGeo: makeGeo(expStudPos, expStudNorm, null, null, expStudIdx),
      expressMedianTransforms,
      expressOuterGrassTransforms,
      expressMedianBoxes,
      medianColGrid,
      medianCellSize,
    };
  }

  const expressGeo = buildRibbonRoadGeo((r) => (r.n || '').includes('Express Highway'), 0.010, 14.0);
  const majorGeo = buildRibbonRoadGeo((r) => r.t <= 1 && !(r.n || '').includes('Express Highway'), 0.003, 12.5);
  const midGeo = buildRibbonRoadGeo((r) => r.t === 2 || r.t === 3, -0.003, 11.0);
  const laneGeo = buildRibbonRoadGeo((r) => r.t >= 4, -0.009, 9.0);
  const { apronGeo, zebraGeo, zebraZones, junctionDiscs } = buildIntersectionsAndCrosswalks();
  const { footpathGeo, curbGeo, drainGeo, rampGeo } = build3DSidewalksAndCurbs(zebraZones, junctionDiscs);
  const rampApronMat = new THREE.MeshStandardMaterial({
    color: 0x9aa0a6,
    roughness: 0.86,
    metalness: 0.04,
    envMap: envTex,
    envMapIntensity: 0.35,
  });
  const {
    medCurbGeo, brickMedGeo, medGreenGeo, medPoleGeo, medLampGeo, bollardGeo,
    expWhiteGeo, expYellowGeo, expStudGeo,
    expressMedianTransforms, expressOuterGrassTransforms, expressMedianBoxes, medianColGrid, medianCellSize,
  } = buildKhulnaMediansAndBollards();

  const highwayWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xd9dde3,
    roughness: 0.78,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const highwayYellowMat = new THREE.MeshStandardMaterial({
    color: 0xe6be28,
    roughness: 0.74,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const highwayStudMat = new THREE.MeshStandardMaterial({
    color: 0xd8dce0,
    emissive: 0x000000,
    emissiveIntensity: 0.0,
    roughness: 0.55,
    metalness: 0.1,
  });

  // Instance ultra-realistic 3D Blender Brick Median (taller/wider, no steel borders) + Outer Shoulder Grass Strips (no steel guardrails!)
  const bypassModularMats = [];
  const bypassBrickShadowChunks = [];
  if (expressMedianTransforms.length > 0 || expressOuterGrassTransforms.length > 0) {
    const bypassLoader = createConfiguredGLTFLoader();
    const mountModularInstanced = (url, transforms, namePrefix, allowShadowCast) => {
      if (!transforms.length) return;
      const byChunk = new Map();
      for (let i = 0; i < transforms.length; i++) {
        const tr = transforms[i];
        const ck = Math.floor(tr.x / 500);
        let arr = byChunk.get(ck);
        if (!arr) {
          arr = [];
          byChunk.set(ck, arr);
        }
        arr.push(tr);
      }
      bypassLoader.load(url, (gltf) => {
        gltf.scene.updateMatrixWorld(true);
        const dummy = new THREE.Object3D();
        let partIdx = 0;
        gltf.scene.traverse((child) => {
          if (!child.isMesh || !child.geometry || !child.material) return;
          const mName = (child.name || child.material?.name || '').toLowerCase();
          // Strip steel borders/posts and bollards from the expressway brick median so only brick, soil & light wild grass remain
          if (
            namePrefix === 'KhulnaBypass3DMedian'
            && (mName.includes('wbeam') || mName.includes('steel') || mName.includes('bollard'))
          ) {
            return;
          }
          // For outer highway shoulder borders, keep ONLY the lush grass cards mesh (no brick/steel)
          if (namePrefix === 'KhulnaBypassOuterGrass' && !mName.includes('grass')) {
            return;
          }
          const baseGeo = child.geometry.clone();
          baseGeo.applyMatrix4(child.matrixWorld);
          // GLB was exported in Blender Z-up with -Z pointing +Y in glTF: rotate +90deg around X so +Y is UP and +Z runs along the road!
          baseGeo.rotateX(Math.PI / 2);
          const mat = child.material;
          if (mat.alphaTest > 0 || mName.includes('grass')) {
            mat.alphaTest = 0.42;
            mat.transparent = false;
            mat.side = THREE.DoubleSide;
          }
          if (!bypassModularMats.includes(mat)) {
            bypassModularMats.push(mat);
            if (renderer && typeof renderer.initTexture === 'function') {
              for (const t of [mat.map, mat.normalMap, mat.roughnessMap]) {
                if (t) { try { renderer.initTexture(t); } catch {} }
              }
            }
          }
          const curPart = partIdx++;
          const isBrickCaster = allowShadowCast && mName.includes('brick');
          for (const [ck, chunkList] of byChunk.entries()) {
            const inst = new THREE.InstancedMesh(baseGeo, mat, chunkList.length);
            inst.name = `${namePrefix}_${curPart}_c${ck}`;
            for (let i = 0; i < chunkList.length; i++) {
              const tr = chunkList[i];
              dummy.position.set(tr.x, tr.y || 0, tr.z);
              dummy.rotation.set(0, tr.yaw, 0);
              dummy.scale.set(tr.scaleX || 1, tr.scaleY || 1, tr.scaleZ || 1);
              dummy.updateMatrix();
              inst.setMatrixAt(i, dummy.matrix);
            }
            inst.instanceMatrix.needsUpdate = true;
            inst.computeBoundingSphere();
            inst.receiveShadow = true;
            inst.castShadow = false;
            if (isBrickCaster) {
              bypassBrickShadowChunks.push({ mesh: inst, cx: (ck + 0.5) * 500 });
            }
            inst.matrixAutoUpdate = false;
            inst.updateMatrix();
            parentGroup.add(inst);
          }
        });
      });
    };
    mountModularInstanced('./assets/khulna_bypass_median.glb', expressMedianTransforms, 'KhulnaBypass3DMedian', false);
    mountModularInstanced('./assets/khulna_bypass_median.glb', expressOuterGrassTransforms, 'KhulnaBypassOuterGrass', false);
  }

  for (const [geo, mat, casts] of [
    [expressGeo, roadExpressMat, false],
    [majorGeo, roadMajorMat, false],
    [midGeo, roadMidMat, false],
    [laneGeo, roadLaneMat, false],
    [apronGeo, junctionApronMat, false],
    [zebraGeo, zebraMat, false],
    [footpathGeo, hexPaverMat, false],
    [curbGeo, curbStripedMat, false],
    [rampGeo, rampApronMat, false],
    [drainGeo, drainGrateMat, false],
    [medCurbGeo, curbStripedMat, false],
    [brickMedGeo, brickMedianMat, false],
    [medGreenGeo, medianSoilAndFoliageMat, false],
    [medPoleGeo, medianSteelPoleMat, false],
    [medLampGeo, medianLampHeadMat, false],
    [bollardGeo, bollardMat, false],
    [expWhiteGeo, highwayWhiteMat, false],
    [expYellowGeo, highwayYellowMat, false],
    [expStudGeo, highwayStudMat, false],
  ]) {
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = Boolean(casts);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    parentGroup.add(mesh);
  }

  // Solid OBB collision against the raised Rupsha Expressway Brick Median:
  // - Cars & bikes (isVehicle = true) are ALWAYS blocked until an open U-turn gap!
  // - Walking humans (footY < 0.64) are blocked, while jumping humans (footY >= 0.64) clear cleanly over it!
  function applyMedianCollisions(pos, radius, footY = 0, isVehicle = false) {
    if (!pos || expressMedianBoxes.length === 0) return false;
    if (!isVehicle && footY >= 0.64) return false;
    const gx = Math.floor(pos.x / medianCellSize);
    const gz = Math.floor(pos.z / medianCellSize);
    let hit = false;
    for (let dxC = -1; dxC <= 1; dxC++) {
      for (let dzC = -1; dzC <= 1; dzC++) {
        const list = medianColGrid.get(`${gx + dxC},${gz + dzC}`);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          const dx = pos.x - b.cx;
          const dz = pos.z - b.cz;
          const localFwd = dx * b.dirX + dz * b.dirZ;
          const localSide = dx * b.perpX + dz * b.perpZ;
          const ovL = b.halfL + radius - Math.abs(localFwd);
          const ovW = b.halfW + radius - Math.abs(localSide);
          if (ovL > 0 && ovW > 0) {
            if (ovW <= ovL) {
              const s = localSide >= 0 ? 1 : -1;
              pos.x += b.perpX * (s * ovW);
              pos.z += b.perpZ * (s * ovW);
            } else {
              const s = localFwd >= 0 ? 1 : -1;
              pos.x += b.dirX * (s * ovL);
              pos.z += b.dirZ * (s * ovL);
            }
            hit = true;
          }
        }
      }
    }
    return hit;
  }

  // Footpaths & roadside curbs are freely mountable (GTA V style):
  // Vehicles roll smoothly up onto 27cm footpaths with per-wheel suspension travel instead of hitting a wall.
  function applyCurbCollisions(_pos, _radius, _footY = 0, _isVehicle = false, _isTwoWheeler = false) {
    return false;
  }

  function isOnExpressMedian(px, pz) {
    if (expressMedianBoxes.length === 0) return false;
    const gxM = Math.floor(px / medianCellSize);
    const gzM = Math.floor(pz / medianCellSize);
    for (let dxC = -1; dxC <= 1; dxC++) {
      for (let dzC = -1; dzC <= 1; dzC++) {
        const listM = medianColGrid.get(`${gxM + dxC},${gzM + dzC}`);
        if (!listM) continue;
        for (let i = 0; i < listM.length; i++) {
          const b = listM[i];
          const dx = px - b.cx;
          const dz = pz - b.cz;
          if (Math.abs(dx * b.dirX + dz * b.dirZ) <= b.halfL && Math.abs(dx * b.perpX + dz * b.perpZ) <= b.halfW) {
            return true;
          }
        }
      }
    }
    return false;
  }

  // Fast O(1) spatial footpath & carriageway ground height query (matches ONLY actually-built 3D sidewalks, ramps & road Ys!)
  function getGroundHeight(pos, returnNullWhenOffRoad = false) {
    if (!pos) return returnNullWhenOffRoad ? null : 0;
    const px = pos.x;
    const pz = pos.z;
    // Allow jumping players (footY >= 0.56) to land/vault across top of the 0.84m brick median,
    // while cars & bikes (probe footY ~ 0.0) always treat carriageway as ground level!
    if ((pos.y - 1.68) >= 0.56 && expressMedianBoxes.length > 0) {
      const gxM = Math.floor(px / medianCellSize);
      const gzM = Math.floor(pz / medianCellSize);
      for (let dxC = -1; dxC <= 1; dxC++) {
        for (let dzC = -1; dzC <= 1; dzC++) {
          const listM = medianColGrid.get(`${gxM + dxC},${gzM + dzC}`);
          if (!listM) continue;
          for (let i = 0; i < listM.length; i++) {
            const b = listM[i];
            const dx = px - b.cx;
            const dz = pz - b.cz;
            if (Math.abs(dx * b.dirX + dz * b.dirZ) <= b.halfL && Math.abs(dx * b.perpX + dz * b.perpZ) <= b.halfW) {
              return b.topY;
            }
          }
        }
      }
    }

    // 1. Check asphalt carriageways FIRST so standing on ANY road stays 100% flush with that road's exact Y!
    const gx = Math.floor(px / cellSize);
    const gz = Math.floor(pz / cellSize);
    const list = roadSegGrid.get(`${gx},${gz}`);
    let onRoad = false;
    let bestRoadY = -999;
    if (list) {
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (pointToSegDistSq(px, pz, s.ax, s.az, s.bx, s.bz) <= s.halfW * s.halfW) {
          onRoad = true;
          if ((s.roadY ?? 0) > bestRoadY) bestRoadY = (s.roadY ?? 0);
        }
      }
    }
    if (onRoad) {
      return isPointInJunctionOrZebra(px, pz, zebraZones, junctionDiscs) ? Math.max(bestRoadY, 0.018) : bestRoadY;
    }

    if (isInsideCustomSidewalkZone(px, pz) || isPointInJunctionOrZebra(px, pz, zebraZones, junctionDiscs)) {
      return returnNullWhenOffRoad ? null : 0;
    }

    // 2. Smoothly interpolate sloped driveway/shop entrance ramps so feet & wheels never float or snap
    if (sidewalkRampZones.length > 0) {
      const gxR = Math.floor(px / curbColCellSize);
      const gzR = Math.floor(pz / curbColCellSize);
      for (let dxC = -1; dxC <= 1; dxC++) {
        for (let dzC = -1; dzC <= 1; dzC++) {
          const listR = curbColGrid.get(`${gxR + dxC},${gzR + dzC}`);
          if (!listR) continue;
          for (let i = 0; i < listR.length; i++) {
            const r = listR[i];
            if (!r.isRamp) continue;
            const dx = px - r.roadEdgeX;
            const dz = pz - r.roadEdgeZ;
            const along = dx * r.dirX + dz * r.dirZ;
            if (Math.abs(along) > r.halfL) continue;
            const dIn = dx * r.outX + dz * r.outZ;
            if (dIn >= 0 && dIn <= r.rampDepth) {
              return (dIn / r.rampDepth) * (r.topY ?? FOOTPATH_TOP_Y);
            }
          }
        }
      }
    }

    // 3. Query ONLY actually-emitted 3D sidewalks & curbs in builtSidewalkGrid (exact visual topY!)
    const sgx = Math.floor(px / builtSwCell);
    const sgz = Math.floor(pz / builtSwCell);
    const swList = builtSidewalkGrid.get(`${sgx},${sgz}`);
    let bestSwY = null;
    if (swList) {
      for (let i = 0; i < swList.length; i++) {
        const sw = swList[i];
        const dx = px - sw.cx;
        const dz = pz - sw.cz;
        const wLocal = dx * sw.outX + dz * sw.outZ;
        const lLocal = dx * sw.dirX + dz * sw.dirZ;
        if (Math.abs(wLocal) <= sw.hw && Math.abs(lLocal) <= sw.hl) {
          if (bestSwY === null || sw.topY > bestSwY) bestSwY = sw.topY;
        }
      }
    }
    if (bestSwY !== null) return bestSwY;

    return returnNullWhenOffRoad ? null : 0;
  }

    let lastShadowX = null;
    let lastShadowAllow = true;
    function syncShadowFocus(playerX = 0, allowShadows = true) {
      lastShadowX = playerX;
      lastShadowAllow = allowShadows;
      for (let i = 0; i < bypassBrickShadowChunks.length; i++) {
        const entry = bypassBrickShadowChunks[i];
        const want = allowShadows && Math.abs(playerX - entry.cx) < 285;
        if (entry.mesh.castShadow !== want) entry.mesh.castShadow = want;
      }
    }

    function setQualityMode(qualityMode = 'high', softwareFast = false) {
    const isLow = qualityMode === 'low';
    const nextEnv = isLow ? null : (skySystem?.getEnvTexture?.() || null);
    for (const m of [roadExpressMat, roadMajorMat, roadMidMat, roadLaneMat, junctionApronMat, hexPaverMat, curbStripedMat, rampApronMat, brickMedianMat, drainGrateMat, bollardMat, medianSteelPoleMat, ...bypassModularMats]) {
      if (m.envMap !== nextEnv) {
        m.envMap = nextEnv;
        m.needsUpdate = true;
      }
    }
    syncShadowFocus(lastShadowX ?? 0, !isLow && !softwareFast);
    const nextAniso = softwareFast ? 1 : (isLow ? 2 : (qualityMode === 'medium' ? Math.min(8, maxAniso) : maxAniso));
    for (const t of [expressTex, majorTex, midTex, laneTex, apronTex, hexPaverTex, curbStripedTex, brickMedianTex, bollardTex]) {
      if (t.anisotropy !== nextAniso) {
        t.anisotropy = nextAniso;
        t.needsUpdate = true;
      }
    }
  }

  function setNightFactor(nightFactor = 0) {
    const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);
    medianLampHeadMat.emissiveIntensity = 0.12 + nf * 1.40;
    highwayStudMat.emissiveIntensity = 0.0;
  }

  function setEnvironmentMap(envTex = null) {
    const nextEnv = envTex || null;
    for (const m of [roadExpressMat, roadMajorMat, roadMidMat, roadLaneMat, junctionApronMat, hexPaverMat, curbStripedMat, rampApronMat, brickMedianMat, drainGrateMat, bollardMat, medianSteelPoleMat, ...bypassModularMats]) {
      if (m.envMap !== nextEnv) {
        m.envMap = nextEnv;
        m.needsUpdate = true;
      }
    }
  }

  let curRoadWetness = 0.0;
  function setWetness(wetness = 0.0) {
    const w = THREE.MathUtils.clamp(wetness || 0, 0, 1);
    if (Math.abs(w - curRoadWetness) < 0.008 && ((w > 0 && curRoadWetness > 0) || w === curRoadWetness)) return;
    curRoadWetness = w;
    for (const mat of [roadExpressMat, roadMajorMat, roadMidMat, roadLaneMat, junctionApronMat]) {
      mat.roughness = 0.86 - w * 0.70;
      mat.envMapIntensity = 0.24 + w * 1.25;
    }
    hexPaverMat.roughness = 0.80 - w * 0.50;
    hexPaverMat.envMapIntensity = 0.45 + w * 0.85;
    brickMedianMat.roughness = 0.84 - w * 0.42;
    brickMedianMat.envMapIntensity = 0.38 + w * 0.65;
  }

  return {
    getGroundHeight,
    isOnExpressMedian,
    applyMedianCollisions,
    applyCurbCollisions,
    setQualityMode,
    setEnvironmentMap,
    setNightFactor,
    setWetness,
    syncShadowFocus,
  };
}
