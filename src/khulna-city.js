import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import worldData from './data/khulna-world-data.json';
import {
  clampToKhulnaBounds,
  worldXZToLatLon,
  TALTOLA_HOUSE_OFFSET,
  EXPRESSWAY_BASIN,
  getExpresswayTerrainY,
} from './khulna-geo.js';
import { createKhulnaStreetPropsSystem } from './khulna-street-props.js';
import { createKhulnaCityBuildingsSystem } from './khulna-city-buildings.js';
import { buildCircuitGradeCityRoadSystem } from './khulna-city-roads.js';
import {
  generateNormalAndRoughnessMaps,
  attachDerivedPBRMaps,
  createRupshaRiverShader,
  upgradeWetAsphaltMaterial,
  applyRainWetSurfaceShader,
  createPhotorealEarthTexture,
  applyRealisticTerrainShader,
} from './aaa-shaders.js';
import { subdivideWaterPolygonGeometry } from './hyper-water.js';

const FLOOR_HEIGHT = 3.05;
const COLLISION_CELL = 32.0;

function seeded(seed) {
  let s = (seed | 0) + 131071;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates shared procedural architectural window/balcony facade textures once.
 * Returns { highRiseTex, lowRiseTex, roadTex, waterTex, pitchTex }.
 */
function createCityTextures(renderer) {
  const maxAniso = Math.min(16, renderer?.capabilities?.getMaxAnisotropy?.() || 8);

  function buildFacadeTexPair(cols, rows, isLowRise) {
    const S = 512;
    const canvas = document.createElement('canvas');
    canvas.width = S;
    canvas.height = S;
    const ctx = canvas.getContext('2d');

    const eCanvas = document.createElement('canvas');
    eCanvas.width = S;
    eCanvas.height = S;
    const eCtx = eCanvas.getContext('2d');
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, S, S);

    const rnd = seeded(isLowRise ? 4109 : 8821);
    ctx.fillStyle = '#ebe6dc';
    ctx.fillRect(0, 0, S, S);

    for (let i = 0; i < 65; i++) {
      const y = rnd() * S;
      ctx.fillStyle = `rgba(48, 54, 46, ${0.025 + rnd() * 0.055})`;
      ctx.fillRect(0, y, S, 4 + rnd() * 16);
    }
    for (let i = 0; i < 42; i++) {
      const x = rnd() * S;
      const h = 26 + rnd() * 110;
      ctx.fillStyle = `rgba(38, 42, 34, ${0.03 + rnd() * 0.06})`;
      ctx.fillRect(x, rnd() * (S - h), 3 + rnd() * 7, h);
    }

    const cw = S / cols;
    const rh = S / rows;
    for (let r = 0; r < rows; r++) {
      const isGround = r === rows - 1;
      ctx.fillStyle = 'rgba(28, 32, 36, 0.24)';
      ctx.fillRect(0, r * rh, S, Math.max(5, rh * 0.11));
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.fillRect(0, r * rh + Math.max(5, rh * 0.11), S, 4);
      for (let c = 0; c <= cols; c++) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.fillRect(c * cw - 6, r * rh, 12, rh);
      }

      for (let c = 0; c < cols; c++) {
        const wx = c * cw + cw * 0.16;
        const wy = r * rh + rh * 0.22;
        const ww = cw * 0.68;
        const wh = rh * 0.60;

        if (isGround && !isLowRise && c % 2 === 0) {
          ctx.fillStyle = '#334155';
          ctx.fillRect(wx - 4, wy - 6, ww + 8, wh + 14);
          for (let sy = wy; sy < wy + wh + 6; sy += 8) {
            ctx.fillStyle = sy % 16 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.22)';
            ctx.fillRect(wx - 2, sy, ww + 4, 4);
          }
          ctx.fillStyle = (c % 4 === 0) ? '#065f46' : '#991b1b';
          ctx.fillRect(wx - 6, wy - 18, ww + 12, 16);
          eCtx.fillStyle = '#fde68a';
          eCtx.fillRect(wx - 4, wy - 16, ww + 8, 12);
          continue;
        }

        ctx.fillStyle = 'rgba(18, 24, 30, 0.34)';
        ctx.fillRect(wx - 5, wy - 6, ww + 10, 8);
        ctx.fillStyle = '#d6d3cb';
        ctx.fillRect(wx - 4, wy - 3, ww + 8, wh + 8);

        const lit = rnd() > 0.34;
        const warmLight = rnd() > 0.30;
        const grad = ctx.createLinearGradient(wx, wy, wx + ww * 0.45, wy + wh);
        if (lit) {
          grad.addColorStop(0, warmLight ? '#9e8e74' : '#6c92ad');
          grad.addColorStop(0.45, warmLight ? '#645c4c' : '#4a6b84');
          grad.addColorStop(1, '#2b3b49');
        } else {
          grad.addColorStop(0, '#5a809c');
          grad.addColorStop(0.5, '#3b576e');
          grad.addColorStop(1, '#243544');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(wx, wy, ww, wh);
        // Subtle sky reflection streak across pane
        ctx.fillStyle = 'rgba(220, 238, 252, 0.16)';
        ctx.beginPath();
        ctx.moveTo(wx + 2, wy + 2);
        ctx.lineTo(wx + ww * 0.56, wy + 2);
        ctx.lineTo(wx + ww * 0.22, wy + wh - 2);
        ctx.lineTo(wx + 2, wy + wh - 2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = warmLight ? 'rgba(196, 152, 112, 0.32)' : 'rgba(120, 158, 182, 0.28)';
        ctx.fillRect(wx + 2, wy + 2, ww * 0.16, wh - 4);
        ctx.fillRect(wx + ww * 0.82, wy + 2, ww * 0.16, wh - 4);

        if (lit) {
          const eGrad = eCtx.createLinearGradient(wx, wy, wx, wy + wh);
          if (warmLight) {
            eGrad.addColorStop(0, '#ffdf8c');
            eGrad.addColorStop(0.65, '#f59e0b');
            eGrad.addColorStop(1, '#92400e');
          } else {
            eGrad.addColorStop(0, '#e0f2fe');
            eGrad.addColorStop(0.65, '#7dd3fc');
            eGrad.addColorStop(1, '#1e3a8a');
          }
          eCtx.fillStyle = eGrad;
          eCtx.fillRect(wx + 4, wy + 4, ww - 8, wh - 8);
          eCtx.fillStyle = '#090d14';
          eCtx.fillRect(wx + 2, wy + 2, ww * 0.14, wh - 4);
          eCtx.fillRect(wx + ww * 0.84, wy + 2, ww * 0.14, wh - 4);
          eCtx.fillRect(wx + ww * 0.48, wy, 4, wh);
          eCtx.fillRect(wx, wy + wh * 0.50, ww, 4);
        }

        ctx.fillStyle = 'rgba(22, 28, 34, 0.65)';
        for (let gx = 0.25; gx < 0.9; gx += 0.25) { ctx.fillRect(wx + ww * gx, wy, 2, wh); }
        for (let gy = 0.33; gy < 0.9; gy += 0.33) { ctx.fillRect(wx, wy + wh * gy, ww, 2); }
        ctx.fillStyle = 'rgba(232, 238, 244, 0.55)';
        ctx.fillRect(wx + ww * 0.48, wy, 4, wh);
        ctx.fillRect(wx, wy + wh * 0.50, ww, 3);
      }
    }

    const mapTex = new THREE.CanvasTexture(canvas);
    mapTex.colorSpace = THREE.SRGBColorSpace;
    mapTex.wrapS = mapTex.wrapT = THREE.RepeatWrapping;
    mapTex.anisotropy = maxAniso;

    const emissiveTex = new THREE.CanvasTexture(eCanvas);
    emissiveTex.colorSpace = THREE.SRGBColorSpace;
    emissiveTex.wrapS = emissiveTex.wrapT = THREE.RepeatWrapping;
    emissiveTex.anisotropy = maxAniso;
    return { mapTex, emissiveTex };
  }

  const aniso = renderer ? Math.min(16, renderer.capabilities.getMaxAnisotropy()) : 8;

  function buildRoadTexture({
    baseHex,
    grainBase,
    grainSpan,
    shoulderHex,
    edgeStripeHex,
    centerStripeHex,
    dashStart = 18,
    dashEnd = 118,
    centerWidth = 8,
  }) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const rnd = seeded(9931);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    if (shoulderHex) {
      ctx.fillStyle = shoulderHex;
      ctx.fillRect(0, 0, 14, 256);
      ctx.fillRect(242, 0, 14, 256);
    }

    for (let i = 0; i < 1100; i++) {
      const v = grainBase + Math.floor((rnd() - 0.5) * grainSpan);
      ctx.fillStyle = `rgba(${v},${v},${v + 2},0.32)`;
      ctx.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 3, 2 + rnd() * 3);
    }

    if (edgeStripeHex) {
      ctx.fillStyle = edgeStripeHex;
      ctx.fillRect(16, 0, 4, 256);
      ctx.fillRect(236, 0, 4, 256);
    }

    if (centerStripeHex) {
      ctx.fillStyle = centerStripeHex;
      const cx = Math.floor(128 - centerWidth * 0.5);
      ctx.fillRect(cx, dashStart, centerWidth, dashEnd - dashStart);
      ctx.fillRect(cx, dashStart + 128, centerWidth, dashEnd - dashStart);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = aniso;
    tex.repeat.set(1, 1);
    return tex;
  }

  function buildSidewalkTex() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const rnd = seeded(7717);
    ctx.fillStyle = '#a89683';
    ctx.fillRect(0, 0, 256, 256);
    const tile = 32;
    for (let y = 0; y < 256; y += tile) {
      const shift = ((y / tile) % 2) * 16;
      for (let x = -tile; x < 256 + tile; x += tile) {
        const tone = 152 + Math.floor(rnd() * 24);
        ctx.fillStyle = `rgb(${tone + 14},${tone},${tone - 14})`;
        ctx.fillRect(x + shift + 2, y + 2, tile - 3, tile - 3);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = aniso;
    return tex;
  }

  function buildLandTex() {
    const tex = createPhotorealEarthTexture('land_soil', aniso);
    tex.repeat.set(0.085, 0.085);
    return tex;
  }

  function buildGrassTex() {
    return createPhotorealEarthTexture('durba_turf', aniso);
  }

  function buildWaterTex() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const rnd = seeded(5512);
    ctx.fillStyle = '#2e7288';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 160; i++) {
      const y = rnd() * 256;
      const x = rnd() * 256;
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(145, 210, 224, 0.18)' : 'rgba(18, 56, 70, 0.18)';
      ctx.fillRect(x, y, 14 + rnd() * 36, 2 + rnd() * 3);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    return tex;
  }

  function buildPitchTex() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const rnd = seeded(8841);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#518b42' : '#447937';
      ctx.fillRect(0, i * 64, 512, 64);
    }
    for (let i = 0; i < 2800; i++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(122, 166, 86, 0.22)' : 'rgba(48, 86, 38, 0.22)';
      ctx.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 2.5, 2 + rnd() * 3.5);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    tex.anisotropy = aniso;
    return tex;
  }

  const highPair = buildFacadeTexPair(3, 5, false);
  const lowPair = buildFacadeTexPair(3, 2, true);
  const highRiseTex = highPair.mapTex;
  const lowRiseTex = lowPair.mapTex;
  const highEmissiveTex = highPair.emissiveTex;
  const lowEmissiveTex = lowPair.emissiveTex;
  highRiseTex.anisotropy = aniso;
  lowRiseTex.anisotropy = aniso;

  return {
    highRiseTex,
    lowRiseTex,
    highEmissiveTex,
    lowEmissiveTex,
    roadMajorTex: buildRoadTexture({
      baseHex: '#555c64',
      grainBase: 92,
      grainSpan: 34,
      shoulderHex: '#464c53',
      edgeStripeHex: 'rgba(232, 238, 245, 0.72)',
      centerStripeHex: 'rgba(245, 247, 250, 0.88)',
      dashStart: 16,
      dashEnd: 112,
      centerWidth: 9,
    }),
    roadMidTex: buildRoadTexture({
      baseHex: '#636970',
      grainBase: 104,
      grainSpan: 34,
      shoulderHex: '#54595f',
      edgeStripeHex: null,
      centerStripeHex: 'rgba(220, 226, 232, 0.60)',
      dashStart: 22,
      dashEnd: 102,
      centerWidth: 6,
    }),
    roadLaneTex: buildRoadTexture({
      baseHex: '#7c7972',
      grainBase: 124,
      grainSpan: 34,
      shoulderHex: '#68645c',
      edgeStripeHex: null,
      centerStripeHex: null,
    }),
    sidewalkTex: buildSidewalkTex(),
    landTex: buildLandTex(),
    grassTex: buildGrassTex(),
    waterTex: buildWaterTex(),
    pitchTex: buildPitchTex(),
  };
}

/**
 * Builds one merged non-indexed/indexed BufferGeometry for all road polylines
 * matching `tierPredicate`, adding circular junction caps to eliminate seam gaps.
 */
function buildMergedRoadGeometry(roadList, tierPredicate, yHeight, extraWidth = 0, worldUvScale = 0) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vBase = 0;

  const addCap = (cx, cz, radius, segs = 8) => {
    const capY = yHeight - 0.0008; // Slightly below road quad so joint caps never Z-fight!
    const centerIdx = vBase;
    positions.push(cx, capY, cz);
    normals.push(0, 1, 0);
    if (worldUvScale > 0) uvs.push(cx / worldUvScale, cz / worldUvScale);
    else uvs.push(0.5, 0.5);
    vBase += 1;
    for (let s = 0; s <= segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const vx = cx + Math.cos(ang) * radius;
      const vz = cz + Math.sin(ang) * radius;
      positions.push(vx, capY, vz);
      normals.push(0, 1, 0);
      if (worldUvScale > 0) uvs.push(vx / worldUvScale, vz / worldUvScale);
      else uvs.push(0.5 + 0.5 * Math.cos(ang), 0.5 + 0.5 * Math.sin(ang));
      vBase += 1;
    }
    for (let s = 0; s < segs; s++) {
      indices.push(centerIdx, centerIdx + 1 + s + 1, centerIdx + 1 + s);
    }
  };

  const isInsideCustomPitchZone = (x, z, roadName = '') => {
    // 1) PTI More & Ahsan Ahmed Rd pitch-asphalt zone
    if (x >= -370 && x <= -256 && z >= -228 && z <= 12) return true;
    // 2) Connected Royal More <-> PTI More <-> Kaborkhana More Khan Jahan Ali Road corridor (ZERO Z-fighting!)
    if (roadName === 'Khan Jahan Ali Road' && x >= -652 && x <= 52 && z >= -262 && z <= 150) return true;
    // 3) Kaborkhana More 3-way T-junction & Haji Mohsin / Tutpara / Babu Khan immediate mouths
    if (x >= -58 && x <= 18 && z >= 82 && z <= 128) return true;
    if (x >= -202 && x <= -172 && z >= 76 && z <= 104) return true;
    // 4) Taltola Hospital Cross Rd outside Taltola House (zero Z-fighting with compacted Taltola street)
    if (
      x >= TALTOLA_HOUSE_OFFSET.x - 16 && x <= TALTOLA_HOUSE_OFFSET.x + 26
      && z >= TALTOLA_HOUSE_OFFSET.z - 56 && z <= TALTOLA_HOUSE_OFFSET.z + 62
    ) return true;
    // 5) Alia Madrasah Campus interior: skip old diagonal OSM Approach Road so it never cuts across Etimkhana/Ponds/Playground
    if (roadName === 'Alia Madrasah Approach Road') return true;
    // 6) Relocated Khulna District Stadium footprint (sx=78, sz=-834): skip old OSM roads so none cut across the pitch/stands!
    const stDx = (x - 78.0) / 84.0;
    const stDz = (z + 834.0) / 96.0;
    if (stDx * stDx + stDz * stDz <= 1.0) return true;
    // 7) Rupsha Bridge Climb/Descent Ramps & Approach Connector (skip flat OSM Shipyard Rd along z=764!)
    if (x >= 984 && x <= 1820 && z >= 730 && z <= 788) return true;
    return false;
  };

  for (let rIdx = 0; rIdx < roadList.length; rIdx++) {
    const r = roadList[rIdx];
    if (!tierPredicate(r)) continue;
    const pts = r.p;
    const halfW = (r.w + extraWidth) * 0.5;
    // Micro-stagger overlapping same-tier roads (e.g. dual-carriageway Khan Jahan Ali Rd) to prevent coplanar Z-fighting!
    const roadY = yHeight + (rIdx % 5) * 0.0003;

    const addRoadQuad = (ax, az, bx, bz, cx, cz, dx, dz, uLen) => {
      positions.push(
        ax, roadY, az,
        bx, roadY, bz,
        cx, roadY, cz,
        dx, roadY, dz
      );
      for (let k = 0; k < 4; k++) normals.push(0, 1, 0);
      if (worldUvScale > 0) {
        uvs.push(ax / worldUvScale, az / worldUvScale, bx / worldUvScale, bz / worldUvScale, cx / worldUvScale, cz / worldUvScale, dx / worldUvScale, dz / worldUvScale);
      } else {
        uvs.push(0, 0, 1, 0, 1, uLen, 0, uLen);
      }
      indices.push(vBase, vBase + 1, vBase + 2, vBase, vBase + 2, vBase + 3);
      vBase += 4;
    };

    for (let i = 0; i < pts.length - 2; i += 2) {
      const x0 = pts[i];
      const z0 = pts[i + 1];
      const x1 = pts[i + 2];
      const z1 = pts[i + 3];
      // Only skip a segment when BOTH endpoints are strictly inside a custom pitch-asphalt zone,
      // so boundary segments tuck seamlessly beneath custom corridors (y=-0.001..-0.005 vs y=+0.002) with ZERO gaps!
      if (
        isInsideCustomPitchZone(x0, z0, r.n)
        && isInsideCustomPitchZone(x1, z1, r.n)
      ) continue;
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < 0.25) continue;
      const nx = (-dz / len) * halfW;
      const nz = (dx / len) * halfW;
      addRoadQuad(
        x0 - nx, z0 - nz,
        x0 + nx, z0 + nz,
        x1 + nx, z1 + nz,
        x1 - nx, z1 - nz,
        len * 0.1
      );
      if (i > 0) addCap(x0, z0, halfW * 0.99, 8);
    }
    if (pts.length >= 4) {
      if (!isInsideCustomPitchZone(pts[0], pts[1], r.n)) addCap(pts[0], pts[1], halfW * 0.99, 8);
      if (!isInsideCustomPitchZone(pts[pts.length - 2], pts[pts.length - 1], r.n)) addCap(pts[pts.length - 2], pts[pts.length - 1], halfW * 0.99, 8);
    }
  }

  if (indices.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function buildFlatPolygonShape(flatCoords) {
  if (!flatCoords || flatCoords.length < 6) return null;
  const pts = [];
  for (let i = 0; i < flatCoords.length; i += 2) {
    pts.push(new THREE.Vector2(flatCoords[i], -flatCoords[i + 1]));
  }
  const shape = new THREE.Shape(pts);
  return shape;
}

function resolveCircleOBB(pos, radius, cx, cz, hw, hd, cosY, sinY) {
  const dx = pos.x - cx;
  const dz = pos.z - cz;
  // Project into building local frame (note Three rotation.y = -yaw around Y maps X->(cos, -sin))
  const lx = dx * cosY + dz * sinY;
  const lz = -dx * sinY + dz * cosY;

  const clx = THREE.MathUtils.clamp(lx, -hw, hw);
  const clz = THREE.MathUtils.clamp(lz, -hd, hd);
  const ox = lx - clx;
  const oz = lz - clz;
  const distSq = ox * ox + oz * oz;

  if (distSq >= radius * radius) return;

  let pushLx = 0;
  let pushLz = 0;
  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    pushLx = (ox / dist) * push;
    pushLz = (oz / dist) * push;
  } else {
    const px = hw - Math.abs(lx);
    const pz = hd - Math.abs(lz);
    if (px < pz) pushLx = (lx >= 0 ? 1 : -1) * (px + radius);
    else pushLz = (lz >= 0 ? 1 : -1) * (pz + radius);
  }

  const nlx = lx + pushLx;
  const nlz = lz + pushLz;
  pos.x = cx + nlx * cosY - nlz * sinY;
  pos.z = cz + nlx * sinY + nlz * cosY;
}

function pointInFlatPoly(x, z, flat) {
  let inside = false;
  const n = flat.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const xi = flat[i], zi = flat[i + 1];
    const xj = flat[j], zj = flat[j + 1];
    if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

export function buildKhulnaCity(parent, renderer, skySystem = null, shaderUniforms = null, taltolaRoadMat = null, waterHub = null) {
  const group = new THREE.Group();
  group.name = 'KhulnaCityWorld';
  parent.add(group);

  const tex = createCityTextures(renderer);
  const [minX, maxX, minZ, maxZ] = worldData.meta.bounds;

  // 1. Sub-surface Riverbed + Khulna City Landmass (punched cleanly along major River channel!)
  const subFloorMat = new THREE.MeshStandardMaterial({
    color: 0x162b35,
    roughness: 0.94,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: 6,
    polygonOffsetUnits: 6,
  });
  const subFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(maxX - minX + 600, maxZ - minZ + 600),
    subFloorMat
  );
  subFloor.rotation.x = -Math.PI / 2;
  subFloor.position.set((minX + maxX) * 0.5, -2.35, (minZ + maxZ) * 0.5);
  group.add(subFloor);

  const landShape = new THREE.Shape([
    new THREE.Vector2(minX - 250, -(minZ - 250)),
    new THREE.Vector2(maxX + 250, -(minZ - 250)),
    new THREE.Vector2(maxX + 250, -(maxZ + 250)),
    new THREE.Vector2(minX - 250, -(maxZ + 250)),
  ]);
  const basinHole = new THREE.Path();
  basinHole.moveTo(EXPRESSWAY_BASIN.minX, -EXPRESSWAY_BASIN.minZ);
  basinHole.lineTo(EXPRESSWAY_BASIN.maxX, -EXPRESSWAY_BASIN.minZ);
  basinHole.lineTo(EXPRESSWAY_BASIN.maxX, -EXPRESSWAY_BASIN.maxZ);
  basinHole.lineTo(EXPRESSWAY_BASIN.minX, -EXPRESSWAY_BASIN.maxZ);
  basinHole.closePath();
  landShape.holes.push(basinHole);

  function computeFlatPolyBounds(flat) {
    let bMinX = Infinity, bMaxX = -Infinity, bMinZ = Infinity, bMaxZ = -Infinity;
    for (let i = 0; i < flat.length; i += 2) {
      const px = flat[i], pz = flat[i + 1];
      if (px < bMinX) bMinX = px;
      if (px > bMaxX) bMaxX = px;
      if (pz < bMinZ) bMinZ = pz;
      if (pz > bMaxZ) bMaxZ = pz;
    }
    return { flat, minX: bMinX, maxX: bMaxX, minZ: bMinZ, maxZ: bMaxZ };
  }

  const riverPolys = [];
  const waterMeshes = [];
  const waterLowMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    map: tex.waterTex,
    polygonOffset: true,
    polygonOffsetFactor: 3,
    polygonOffsetUnits: 3,
  });
  const waterShaderMat = skySystem?.sharedUniforms
    ? createRupshaRiverShader(skySystem.sharedUniforms)
    : null;
  const riverWaterMat = waterHub
    ? waterHub.createWaterMaterial('river', { polygonOffset: false })
    : (waterShaderMat || waterLowMat);
  const pondWaterMat = waterHub
    ? waterHub.createWaterMaterial('pond', { polygonOffsetFactor: 2, polygonOffsetUnits: 2 })
    : (waterShaderMat || waterLowMat);

  // Sort waters largest-first; punch only giant river channels safely into landShape.holes
  const riverWaters = worldData.waters.filter((w) => w.k === 'river');
  const pondWaters = worldData.waters.filter((w) => w.k !== 'river');

  for (const w of riverWaters) {
    riverPolys.push(computeFlatPolyBounds(w.p));
    const hole = new THREE.Path();
    for (let i = 0; i < w.p.length; i += 2) {
      const vx = w.p[i];
      const vy = -w.p[i + 1];
      if (i === 0) hole.moveTo(vx, vy);
      else hole.lineTo(vx, vy);
    }
    hole.closePath();
    landShape.holes.push(hole);

    const wShape = buildFlatPolygonShape(w.p);
    if (wShape) {
      const baseGeo = new THREE.ShapeGeometry(wShape);
      baseGeo.rotateX(-Math.PI / 2);
      const wGeo = subdivideWaterPolygonGeometry(baseGeo, w.p, 11.0, 5);
      baseGeo.dispose();
      const wm = new THREE.Mesh(wGeo, riverWaterMat);
      wm.position.y = -0.34;
      wm.receiveShadow = true;
      wm.userData.waterMat = riverWaterMat;
      waterMeshes.push(wm);
      group.add(wm);
    }
  }

  // Punch Mayur Canal opening under Gollamari Twin Arch Bridge (-1077.5, 290) so landMesh never buries the canal water!
  {
    const gmx = -1077.5;
    const gmz = 290.0;
    const gmRot = Math.atan2(-25.0, 130.0);
    const gmCos = Math.cos(gmRot);
    const gmSin = Math.sin(gmRot);
    const gmHx = 46.2;
    const gmHz = 12.1;
    const gmLocalCorners = [
      [-gmHx, -gmHz],
      [gmHx, -gmHz],
      [gmHx, gmHz],
      [-gmHx, gmHz],
    ];
    const canalFlat = [];
    const canalHole = new THREE.Path();
    for (let i = 0; i < gmLocalCorners.length; i++) {
      const [lx, lz] = gmLocalCorners[i];
      const wx = gmx + lx * gmCos + lz * gmSin;
      const wz = gmz - lx * gmSin + lz * gmCos;
      canalFlat.push(wx, wz);
      if (i === 0) canalHole.moveTo(wx, -wz);
      else canalHole.lineTo(wx, -wz);
    }
    canalHole.closePath();
    landShape.holes.push(canalHole);

    const cShape = buildFlatPolygonShape(canalFlat);
    if (cShape) {
      const cBase = new THREE.ShapeGeometry(cShape);
      cBase.rotateX(-Math.PI / 2);
      const cGeo = subdivideWaterPolygonGeometry(cBase, canalFlat, 4.0, 4);
      cBase.dispose();
      const cm = new THREE.Mesh(cGeo, riverWaterMat);
      cm.position.y = -1.48;
      cm.receiveShadow = true;
      cm.userData.waterMat = riverWaterMat;
      waterMeshes.push(cm);
      group.add(cm);
    }
  }

  const landGeo = new THREE.ShapeGeometry(landShape);
  landGeo.rotateX(-Math.PI / 2);
  const landMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.landTex,
    roughness: 0.90,
    metalness: 0.01,
    envMapIntensity: 0.28,
    polygonOffset: true,
    polygonOffsetFactor: 4,
    polygonOffsetUnits: 4,
  });
  attachDerivedPBRMaps(landMat, tex.landTex, { strength: 2.5, roughBase: 0.90, roughSpread: 0.24, normalScale: 0.86, size: 512 });
  const landMesh = new THREE.Mesh(landGeo, landMat);
  landMesh.position.y = -0.09;
  landMesh.receiveShadow = true;
  group.add(landMesh);

  let basinMat = null;
  // Tessellated lower agricultural terrain (jomi) + grassy highway embankments along Zero Point <-> Rupsha Bridge
  {
    const bw = EXPRESSWAY_BASIN.maxX - EXPRESSWAY_BASIN.minX;
    const bd = EXPRESSWAY_BASIN.maxZ - EXPRESSWAY_BASIN.minZ;
    const cx = (EXPRESSWAY_BASIN.minX + EXPRESSWAY_BASIN.maxX) * 0.5;
    const cz = (EXPRESSWAY_BASIN.minZ + EXPRESSWAY_BASIN.maxZ) * 0.5;
    const segsX = Math.round(bw / 8);
    const segsZ = Math.round(bd / 8);
    const basinGeo = new THREE.PlaneGeometry(bw, bd, segsX, segsZ);
    basinGeo.rotateX(-Math.PI / 2);
    const pos = basinGeo.attributes.position;
    const uv = basinGeo.attributes.uv;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const wx = cx + pos.getX(i);
      const wz = cz + pos.getZ(i);
      const terrY = getExpresswayTerrainY(wx, wz);
      pos.setXYZ(i, wx, -0.09 + terrY, wz);
      uv.setXY(i, wx, -wz);
      const depthT = Math.min(1, Math.max(0, -terrY / 1.35));
      const slopeT = terrY < -0.12 && terrY > -1.40 ? 1.0 - Math.abs(terrY + 0.75) / 0.75 : 0.0;
      const patch = 0.5 + 0.5 * Math.sin(wx * 0.031 + Math.cos(wz * 0.047) * 1.4);
      const lowR = 0.54 + patch * 0.16;
      const lowG = 0.72 + patch * 0.14;
      const lowB = 0.42 + patch * 0.08;
      const embR = 0.62, embG = 0.74, embB = 0.48;
      const baseR = 1.0 + (lowR - 1.0) * depthT;
      const baseG = 1.0 + (lowG - 1.0) * depthT;
      const baseB = 1.0 + (lowB - 1.0) * depthT;
      const blendS = Math.max(0, slopeT * 0.42);
      colors[i * 3] = baseR + (embR - baseR) * blendS;
      colors[i * 3 + 1] = baseG + (embG - baseG) * blendS;
      colors[i * 3 + 2] = baseB + (embB - baseB) * blendS;
    }
    basinGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    basinGeo.computeVertexNormals();
    basinMat = landMat.clone();
    basinMat.vertexColors = true;
    // Material.clone() JSON-serializes userData, turning Texture refs into plain objects; restore real Texture refs
    if (landMat.userData?.pbrNormalMap?.isTexture) {
      basinMat.userData.pbrNormalMap = landMat.userData.pbrNormalMap;
    }
    if (landMat.userData?.pbrRoughnessMap?.isTexture) {
      basinMat.userData.pbrRoughnessMap = landMat.userData.pbrRoughnessMap;
    }
    applyRealisticTerrainShader(landMat, { mode: 'land', bumpAmp: 0.32, macroStrength: 0.28, cacheTag: 'city_land' });
    applyRealisticTerrainShader(basinMat, { mode: 'land', bumpAmp: 0.32, macroStrength: 0.22, cacheTag: 'city_basin' });
    applyRainWetSurfaceShader(landMat, { darkScale: 0.54, puddleBias: 0.10, maxSpecularWet: 0.055, cacheTag: 'soil' });
    applyRainWetSurfaceShader(basinMat, { darkScale: 0.52, puddleBias: 0.12, maxSpecularWet: 0.055, cacheTag: 'basin' });
    const basinMesh = new THREE.Mesh(basinGeo, basinMat);
    basinMesh.receiveShadow = true;
    group.add(basinMesh);
  }

  // Merge Ponds into 1 draw call + store polygons for real-time swimming & splash detection
  const pondGeos = [];
  const pondPolys = [];
  for (const pw of pondWaters) {
    const pName = (pw.n || '').toLowerCase();
    // Alia ponds are built inside Alia Campus; Ghosh Pukur behind Town Jaam-E-Mosque no longer exists in 2026!
    // Police Line Pond (`x=232..278, z=-422..-371`) is custom-built with masonry embankments inside khulna-police-lines.js
    // so skip the wider OSM polygon that otherwise bleeds across the internal avenue toward the Barracks!
    if (pName.includes('alia') || pName.includes('ghosh pukur')) continue;
    const pb = computeFlatPolyBounds(pw.p);
    if (pb.minX >= 228 && pb.maxX <= 284 && pb.minZ >= -430 && pb.maxZ <= -352) continue;
    pondPolys.push(pb);
    const s = buildFlatPolygonShape(pw.p);
    if (s) {
      const basePondGeo = new THREE.ShapeGeometry(s);
      basePondGeo.rotateX(-Math.PI / 2);
      basePondGeo.translate(0, -0.012, 0);
      const subPondGeo = subdivideWaterPolygonGeometry(basePondGeo, pw.p, 3.6, 5);
      basePondGeo.dispose();
      const nonIdxPond = subPondGeo.toNonIndexed();
      subPondGeo.dispose();
      const pPos = nonIdxPond.attributes.position;
      for (let i = 0; i < pPos.count; i++) {
        const vx = pPos.getX(i);
        const vz = pPos.getZ(i);
        const terrY = getExpresswayTerrainY(vx, vz);
        if (terrY !== 0) pPos.setY(i, pPos.getY(i) + terrY);
      }
      pondGeos.push(nonIdxPond);
    }
  }
  if (pondGeos.length > 0) {
    const mergedPonds = mergeGeometries(pondGeos, false);
    for (const g of pondGeos) g.dispose();
    if (mergedPonds) {
      const m = new THREE.Mesh(mergedPonds, pondWaterMat);
      m.receiveShadow = true;
      m.userData.waterMat = pondWaterMat;
      waterMeshes.push(m);
      group.add(m);
    }
  }

  // 2. City Parks, Circuit House Ground (Boro Maath), Khulna Stadium Pitch & Madrasah Playgrounds (2 draw calls)
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.grassTex,
    roughness: 0.88,
    metalness: 0.01,
    envMapIntensity: 0.26,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  });
  attachDerivedPBRMaps(grassMat, tex.grassTex, { strength: 2.3, roughBase: 0.88, roughSpread: 0.24, normalScale: 0.72, size: 512 });
  applyRealisticTerrainShader(grassMat, { mode: 'grass', bumpAmp: 0.26, cacheTag: 'city_grass' });
  applyRainWetSurfaceShader(grassMat, { darkScale: 0.62, puddleBias: 0.06, maxSpecularWet: 0.07, cacheTag: 'grass' });
  const pitchMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.pitchTex,
    roughness: 0.90,
    metalness: 0.01,
    envMapIntensity: 0.22,
  });
  attachDerivedPBRMaps(pitchMat, tex.pitchTex, { strength: 1.8, roughBase: 0.90, normalScale: 0.45, size: 512 });
  applyRainWetSurfaceShader(pitchMat, { darkScale: 0.62, puddleBias: 0.05, maxSpecularWet: 0.08, cacheTag: 'pitch' });
  const grassGeos = [];
  const pitchGeos = [];
  for (const gr of worldData.greens) {
    if (gr.n === 'Zilla school play ground') continue;
    const gs = buildFlatPolygonShape(gr.p);
    if (!gs) continue;
    const gGeo = new THREE.ShapeGeometry(gs).toNonIndexed();
    gGeo.rotateX(-Math.PI / 2);
    const uv = gGeo.attributes.uv;
    const pos = gGeo.attributes.position;
    if (gr.k === 'pitch') {
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, pos.getX(i) * 0.04, pos.getZ(i) * 0.04);
      }
      pitchGeos.push(gGeo);
    } else {
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        const terrY = getExpresswayTerrainY(vx, vz);
        if (terrY !== 0) pos.setY(i, pos.getY(i) + terrY);
        uv.setXY(i, vx * 0.11, vz * 0.11);
      }
      grassGeos.push(gGeo);
    }
  }
  if (grassGeos.length > 0) {
    const mergedGrass = mergeGeometries(grassGeos, false);
    if (mergedGrass) {
      const gm = new THREE.Mesh(mergedGrass, grassMat);
      gm.position.y = -0.05;
      gm.receiveShadow = true;
      group.add(gm);
    }
  }
  if (pitchGeos.length > 0) {
    const mergedPitch = mergeGeometries(pitchGeos, false);
    if (mergedPitch) {
      const pm = new THREE.Mesh(mergedPitch, pitchMat);
      pm.position.y = -0.03;
      pm.receiveShadow = true;
      group.add(pm);
    }
  }

  function getWaterInfo(x, z) {
    if (x >= 199.8 && x <= 235.8 && z >= 141.8 && z <= 169.2) {
      return { inWater: true, surfaceY: 0.02, kind: 'pond' };
    }
    if (x >= 203.2 && x <= 237.8 && z >= 178.2 && z <= 198.3) {
      return { inWater: true, surfaceY: 0.024, kind: 'algae' };
    }
    if (x >= 238.5 && x <= 262.6 && z >= -410.0 && z <= -360.0) {
      return { inWater: true, surfaceY: 0.02, kind: 'pond' };
    }
    for (let i = 0; i < pondPolys.length; i++) {
      const p = pondPolys[i];
      if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) continue;
      if (pointInFlatPoly(x, z, p.flat)) {
        return { inWater: true, surfaceY: -0.012 + getExpresswayTerrainY(x, z), kind: 'pond' };
      }
    }
    for (let i = 0; i < riverPolys.length; i++) {
      const r = riverPolys[i];
      if (x < r.minX || x > r.maxX || z < r.minZ || z > r.maxZ) continue;
      if (pointInFlatPoly(x, z, r.flat)) {
        return { inWater: true, surfaceY: -0.34, kind: 'river' };
      }
    }
    return { inWater: false, surfaceY: 0.0, kind: null };
  }

  function isInWater(x, z) {
    return getWaterInfo(x, z).inWater;
  }

  // 3. Circuit-House-Maidan-Grade Citywide Pitch-Asphalt Roads, Double-Yellow/Dashed Markings,
  //    Zebra Crosswalks, 3D Black-and-Yellow Striped Curbs, 3D Interlocking Hex-Paver Sidewalks & Storm Drains!
  const cityRoads = buildCircuitGradeCityRoadSystem(group, worldData, renderer, skySystem, shaderUniforms, isInWater);

  // 4. Khulna Citywide Utility Poles, Tangled Overhead Wires, Posters & Election Banners!
  const streetProps = createKhulnaStreetPropsSystem(group, worldData, shaderUniforms);

  // 5. Khulna Citywide Reflective Buildings (Thai-Glass Towers, Balcony Apartments, Bengali Shops & Roadside Trees)
  const cityBuildings = createKhulnaCityBuildingsSystem(group, worldData, skySystem, shaderUniforms, isInWater);

  function refreshActiveChunks(playerX, playerZ, qualityMode = 'high') {
    streetProps.refreshActiveChunks(playerX, playerZ, qualityMode);
    cityBuildings.refreshActiveChunks(playerX, playerZ, qualityMode);
    cityRoads.syncShadowFocus?.(playerX, qualityMode !== 'low');
  }

  // Initialize around Taltola House cleanly on frame 0
  refreshActiveChunks(TALTOLA_HOUSE_OFFSET.x, TALTOLA_HOUSE_OFFSET.z, 'high');

  function applyCityCollisions(pos, radius, footY = 0, isVehicle = false, isTwoWheeler = false) {
    clampToKhulnaBounds(pos, worldData.meta.bounds);
    cityBuildings.applyBuildingCollisions(pos, radius, footY);
    cityRoads.applyMedianCollisions?.(pos, radius, footY, isVehicle);
    cityRoads.applyCurbCollisions?.(pos, radius, footY, isVehicle, isTwoWheeler);
  }

  let cachedRoadCellKey = '';
  let cachedRoadResult = null;
  function findNearestRoadAndDistrict(x, z) {
    const cellKey = `${Math.round(x * 0.25)},${Math.round(z * 0.25)}`;
    if (cellKey === cachedRoadCellKey && cachedRoadResult) {
      return cachedRoadResult;
    }
    let bestRoad = null;
    let bestD2 = 2400; // within ~49m
    for (const r of worldData.roads) {
      if (!r.n) continue;
      const pts = r.p;
      for (let i = 0; i < pts.length - 2; i += 2) {
        const mx = 0.5 * (pts[i] + pts[i + 2]);
        const mz = 0.5 * (pts[i + 1] + pts[i + 3]);
        const d2 = (x - mx) * (x - mx) + (z - mz) * (z - mz);
        if (d2 < bestD2) {
          bestD2 = d2;
          bestRoad = r.n;
        }
      }
    }
    let bestPoi = null;
    let bestPoiD2 = 11000;
    for (const p of worldData.pois) {
      const d2 = (x - p.x) * (x - p.x) + (z - p.z) * (z - p.z);
      if (d2 < bestPoiD2) {
        bestPoiD2 = d2;
        bestPoi = p;
      }
    }
    let district = 'KHULNA CITY';
    if (x > 1045 && z > 720 && z < 820) district = 'KHAN JAHAN ALI (RUPSHA) BRIDGE';
    else if (x < -1108 && z >= 350 && z <= 710) district = 'KHULNA UNIVERSITY · VARSITY CAMPUS';
    else if (x < -1040 && z > 710) district = 'ZERO POINT · KHULNA BYPASS';
    else if (z > 680 && x >= -1040 && x <= 1045) district = 'RUPSHA BRICK-MEDIAN EXPRESSWAY';
    else if (x < -940 && z >= 90 && z < 340) district = 'GOLLAMARI MORE · SHER-E-BANGLA RD';
    else if (x < -1000 && z < -420 && z >= -700) district = 'SONADANGA BUS TERMINAL · M.A. BARI RD';
    else if (x > 920) district = 'RUPSHA GHAT & STRAND RD';
    else if (x < -740 && z < -930) district = 'KHULNA NEW MARKET · JESSORE RD';
    else if (x < -720 && z < -620) district = 'SHIB BARI MORE · KDA AVE';
    else if (x < -680 && z < -420) district = 'CITY HOSPITAL · KDA AVENUE';
    else if (x >= 316 && x <= 526 && z >= -685 && z <= -520) district = 'KHULNA ZILLA SCHOOL · K.D. GHOS RD';
    else if (x >= 230 && x <= 390 && z >= -526 && z <= -248) district = 'DISTRICT POLICE LINES · POLICE LINE RD';
    else if (x >= 167 && x <= 228 && z >= -520 && z <= -465) district = 'ISPAHANI HOUSE · 28 LOWER JASHORE RD';
    else if (x >= 172 && x <= 229 && z >= -346 && z <= -266) district = 'KHULNA MOHILA ALIA MADRASAH · 20 SOUTH CENTRAL RD';
    else if (z < -420) district = x < -200 ? 'HADIS PARK · JESSORE RD' : 'CIRCUIT HOUSE & BORO MAATH';
    else if (x < -210) district = z < -210 ? 'ROYAL MORE · TALTOLA LN' : 'PTI MORE · BABU KHAN RD';
    else if (x > 90 && z > 20 && z < 450) district = 'ALIA MADRASAH · KABORKHANA';
    else district = 'HAJI MOHSIN RD · TOOTPARA';

    const { lat, lon } = worldXZToLatLon(x, z);
    cachedRoadCellKey = cellKey;
    cachedRoadResult = {
      district,
      road: bestRoad,
      poi: bestPoi?.bn || bestPoi?.n || null,
      lat,
      lon,
    };
    return cachedRoadResult;
  }

  function animateWater(time) {
    if (!waterShaderMat) {
      tex.waterTex.offset.x = (time * 0.015) % 1;
      tex.waterTex.offset.y = (time * 0.008) % 1;
    }
  }

  function setNightFactor(nightFactor = 0) {
    const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);
    streetProps.setNightFactor(nf);
    cityBuildings.setNightFactor(nf);
    cityRoads.setNightFactor(nf);
  }

  function setQualityMode(qualityMode, softwareFast = false) {
    const isLow = qualityMode === 'low';
    cityBuildings.setQualityMode(qualityMode, softwareFast);
    cityRoads.setQualityMode(qualityMode, softwareFast);
    for (const wm of waterMeshes) {
      const targetMat = wm.userData.waterMat || (isLow ? waterLowMat : (waterShaderMat || waterLowMat));
      if (wm.material !== targetMat) wm.material = targetMat;
    }
    const maxA = renderer?.capabilities?.getMaxAnisotropy?.() || 16;
    const nextAniso = isLow ? 1 : (qualityMode === 'medium' ? Math.min(8, maxA) : Math.min(16, maxA));
    for (const mat of [landMat, basinMat, grassMat, pitchMat]) {
      if (!mat || !mat.userData?.pbrNormalMap?.isTexture) continue;
      const wantNorm = isLow ? null : mat.userData.pbrNormalMap;
      const wantRough = (isLow || qualityMode === 'medium' || !mat.userData.pbrRoughnessMap?.isTexture) ? null : mat.userData.pbrRoughnessMap;
      if (mat.normalMap !== wantNorm || mat.roughnessMap !== wantRough) {
        mat.normalMap = wantNorm;
        mat.roughnessMap = wantRough;
        mat.needsUpdate = true;
      }
    }
    for (const t of [tex.roadMajorTex, tex.roadMidTex, tex.roadLaneTex, tex.sidewalkTex, tex.grassTex, tex.pitchTex, tex.landTex]) {
      if (t && t.anisotropy !== nextAniso) {
        t.anisotropy = nextAniso;
        t.needsUpdate = true;
      }
    }
  }

  let curCityWetness = 0.0;
  function setWetness(wetness = 0.0) {
    const w = Math.max(0, Math.min(1, wetness || 0));
    if (Math.abs(w - curCityWetness) < 0.008 && (w > 0 && curCityWetness > 0 || w === curCityWetness)) return;
    curCityWetness = w;
    landMat.roughness = 0.98 - w * 0.72;
    landMat.envMapIntensity = 0.16 + w * 1.05;
    if (basinMat) {
      basinMat.roughness = 0.98 - w * 0.74;
      basinMat.envMapIntensity = 0.16 + w * 1.08;
    }
    grassMat.roughness = 0.96 - w * 0.62;
    grassMat.envMapIntensity = 0.16 + w * 0.88;
    pitchMat.roughness = 0.94 - w * 0.60;
    pitchMat.envMapIntensity = 0.16 + w * 0.88;
    cityRoads.setWetness?.(w);
  }

  for (const child of group.children) {
    child.matrixAutoUpdate = false;
    child.updateMatrix();
  }

  function setFogBounds(near, far) {
    if (waterShaderMat?.uniforms) {
      waterShaderMat.uniforms.uFogNear.value = near;
      waterShaderMat.uniforms.uFogFar.value = far;
    }
  }

  return {
    group,
    data: worldData,
    bounds: worldData.meta?.bounds || [-985, 2240, -980, 1080],
    refreshActiveChunks,
    getGroundHeight: (pos) => {
      const roadY = cityRoads.getGroundHeight(pos, true);
      if (roadY !== null) return roadY;
      return getExpresswayTerrainY(pos.x, pos.z);
    },
    isOnExpressMedian: (x, z) => cityRoads.isOnExpressMedian?.(x, z) ?? false,
    applyCityCollisions,
    applyPoleCollisions: (pos, radius, opts) => streetProps.applyPoleCollisions(pos, radius, opts),
    updatePoles: (dt) => streetProps.updatePoles(dt),
    isInWater,
    getWaterInfo,
    findNearestRoadAndDistrict,
    animateWater,
    setNightFactor,
    setWetness,
    setEnvironmentMap(envTex) {
      for (const tm of [landMat, basinMat, grassMat, pitchMat]) {
        if (tm && tm.envMap !== (envTex || null)) {
          tm.envMap = envTex || null;
          tm.needsUpdate = true;
        }
      }
      cityBuildings.setEnvironmentMap?.(envTex);
      cityRoads.setEnvironmentMap?.(envTex);
    },
    setQualityMode,
    setFogBounds,
    setVisible(visible) {
      group.visible = visible;
      streetProps.setVisible(visible);
      cityBuildings.setVisible(visible);
    },
  };
}
