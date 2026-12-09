import * as THREE from 'three';
import { box, cylinder, rodBetween } from './scene-utils.js';
import { attachDerivedPBRMaps } from './aaa-shaders.js';

/**
 * HOTEL CASTLE SALAM — V3 GTA VI / UNREAL ENGINE 5 PHOTOREALISTIC INTERIOR ASSET LIBRARY
 *
 * Major AAA Visual Architecture Upgrade:
 *  1. `createHotelWarmPMREM(renderer)`: Custom baked Warm Golden Luxury Hotel Interior Cubemap
 *     (golden chandelier softboxes, warm ceiling cove strips, espresso marble bounce — ZERO blue sky!)
 *     giving marble floors, brass, chrome, crystal, leather, and mirrors genuine UE5 Lumen specular!
 *  2. 1024px Baked-GI Architectural Wall & Ceiling Textures (`makeBakedGIWallTex`, `makeBakedCoveCeilingTex`):
 *     Every wall has baked floor contact AO, dark skirting baseboard, warm golden ceiling cove wash,
 *     periodic warm downlight wall-wash scallops, and micro-plaster normal/roughness maps — ZERO flat boxes!
 *  3. Grounded Soft Radial Contact-Shadow Decals (`createContactShadowDecal`) placed underneath every
 *     sofa, chair, table, bed, desk, crystal column, and gym machine for instant UE5 contact grounding!
 *  4. Framed Gold-Foil Hotel Art (`createFramedHotelArt`) & Layered Pleated Window Drapes (`createWindowDrapes`).
 */

function seeded(seed = 2026) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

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

export function createBeveledSlab(w, h, d, r, bevel, mat) {
  const innerH = Math.max(0.008, h - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(
    makeRoundedRectShape(Math.max(0.02, w - bevel * 2), Math.max(0.02, d - bevel * 2), r),
    {
      depth: innerH,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 6,
    },
  );
  geo.rotateX(-Math.PI * 0.5);
  geo.translate(0, -innerH * 0.5, 0);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}

export function createPlumpPillow(w, h, d, mat) {
  const geo = new THREE.SphereGeometry(0.5, 12, 9);
  geo.scale(w, h, d);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}

/**
 * Bakes a dedicated Warm Golden 5-Star Hotel Interior PMREM Environment Map (ZERO blue outdoor sky!)
 * so polished marble floors, crystal columns, leather, brass, chrome & mirrors glow like Unreal Engine 5!
 */
let _cachedWarmPMREM = null;
export function createHotelWarmPMREM(renderer) {
  if (_cachedWarmPMREM) return _cachedWarmPMREM;
  if (!renderer) return null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x2a1e15);

    // Enclosing warm hotel room box
    const roomGeo = new THREE.BoxGeometry(16, 8, 16);
    const roomMat = new THREE.MeshStandardMaterial({
      color: 0x8f7458,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.BackSide,
      emissive: 0x453120,
      emissiveIntensity: 0.65,
    });
    envScene.add(new THREE.Mesh(roomGeo, roomMat));

    // Dark rich marble floor bounce at bottom
    const floorM = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshBasicMaterial({ color: 0x382417 }),
    );
    floorM.rotation.x = -Math.PI * 0.5;
    floorM.position.y = -3.95;
    envScene.add(floorM);

    // Warm golden stepped cove light strips on ceiling
    const coveMat = new THREE.MeshBasicMaterial({ color: 0xffe0a3 });
    for (const [x, z, w, d] of [[0, -6.2, 12, 0.7], [0, 6.2, 12, 0.7], [-6.2, 0, 0.7, 12], [6.2, 0, 0.7, 12]]) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, d), coveMat);
      strip.rotation.x = Math.PI * 0.5;
      strip.position.set(x, 3.9, z);
      envScene.add(strip);
    }

    // Glowing Edison chandelier orbs & warm sconce highlights on walls
    const orbMat = new THREE.MeshBasicMaterial({ color: 0xffd17a });
    for (const [ox, oy, oz, r] of [
      [0, 2.5, 0, 1.3],
      [-4.2, 2.6, -3.2, 0.75],
      [4.2, 2.6, 3.2, 0.75],
      [-4.2, 2.6, 3.2, 0.75],
      [4.2, 2.6, -3.2, 0.75],
      [0, 0.8, -7.8, 0.9],
      [0, 0.8, 7.8, 0.9],
      [-7.8, 0.8, 0, 0.9],
      [7.8, 0.8, 0, 0.9],
    ]) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), orbMat);
      orb.position.set(ox, oy, oz);
      envScene.add(orb);
    }

    const rt = pmrem.fromScene(envScene, 0.04);
    _cachedWarmPMREM = rt.texture;
    pmrem.dispose();
    roomGeo.dispose();
    roomMat.dispose();
    return _cachedWarmPMREM;
  } catch {
    return null;
  }
}

const _photoTexLoader = new THREE.TextureLoader();

/**
 * Loads a genuine 1024x1024 photographic seamless WebP PBR texture from `public/assets/castle_salam/textures/`,
 * attaches it cleanly to `mat.map`, derives Sobel normal + roughness maps straight from the real photograph,
 * and keeps `_origNormalMap` / `_origRoughnessMap` synced for dynamic quality toggling!
 */
export function applyCastlePhotoPBR(mat, relPath, {
  repeat = [1, 1],
  strength = 1.6,
  roughBase = 0.5,
  normalScale = 0.45,
  size = 512,
} = {}) {
  if (!mat) return null;
  const base = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL)
    ? import.meta.env.BASE_URL
    : '/';
  const url = `${base.replace(/\/$/, '')}/${relPath.replace(/^\//, '')}`;
  const tex = _photoTexLoader.load(url, (loaded) => {
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.wrapS = THREE.RepeatWrapping;
    loaded.wrapT = THREE.RepeatWrapping;
    loaded.repeat.set(repeat[0], repeat[1]);
    loaded.anisotropy = 8;
    loaded.needsUpdate = true;
    mat.map = loaded;
    attachDerivedPBRMaps(mat, loaded, { size, strength, roughBase, normalScale });
    mat.userData._origNormalMap = mat.normalMap || null;
    mat.userData._origRoughnessMap = mat.roughnessMap || null;
    mat.userData._photoLoaded = true;
    mat.needsUpdate = true;
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  return tex;
}

/* ============================================================================
 * 1. PHOTOREALISTIC BAKED-GI & MICRO-PBR PROCEDURAL TEXTURES (1024px)
 * ========================================================================== */

let _cachedCSAssets = null;

export function getCastleSalamInteriorAssets(warmEnv = null) {
  if (_cachedCSAssets) {
    if (warmEnv && !_cachedCSAssets._envApplied) {
      applyWarmEnvToAssets(_cachedCSAssets, warmEnv);
    }
    return _cachedCSAssets;
  }

  // Soft Radial Grounding Contact Shadow Decal Texture (Instant UE5 Lumen AO under furniture!)
  const makeContactShadowTex = () => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(12, 8, 5, 0.56)');
    g.addColorStop(0.55, 'rgba(16, 10, 6, 0.30)');
    g.addColorStop(0.82, 'rgba(18, 12, 8, 0.10)');
    g.addColorStop(1.0, 'rgba(18, 12, 8, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    return tex;
  };

  // Helper to composite the crisp baked vertical GI pass (wainscot panels, top cove wash, downlight scallops, floor AO, baseboard)
  const drawBakedGIPass = (ctx, S, {
    wainscot = false,
    sconceWash = true,
    topGlowColor = 'rgba(255, 224, 158, 0.42)',
    baseboardHex = '#3a2417',
  } = {}) => {
    const k = S / 512;
    // Classical Wainscot Moldings (for Lobby / Ballroom / Luxury Suites!)
    if (wainscot) {
      for (let col = 0; col < 2; col++) {
        const x0 = (col * 256 + 22) * k;
        ctx.strokeStyle = 'rgba(98, 80, 58, 0.56)';
        ctx.lineWidth = 6 * k;
        ctx.strokeRect(x0, 52 * k, 212 * k, 265 * k);
        ctx.strokeStyle = 'rgba(255, 248, 234, 0.62)';
        ctx.lineWidth = 3 * k;
        ctx.strokeRect(x0 + 5 * k, 57 * k, 202 * k, 255 * k);
        ctx.strokeStyle = 'rgba(98, 80, 58, 0.50)';
        ctx.lineWidth = 6 * k;
        ctx.strokeRect(x0, 355 * k, 212 * k, 118 * k);
      }
      ctx.fillStyle = 'rgba(132, 112, 88, 0.48)';
      ctx.fillRect(0, 332 * k, S, 12 * k);
      ctx.fillStyle = 'rgba(255, 248, 232, 0.34)';
      ctx.fillRect(0, 330 * k, S, 2.5 * k);
    }

    // Top ceiling crown cornice shadow + warm golden recessed cove-light wash!
    const topGrad = ctx.createLinearGradient(0, 0, 0, 128 * k);
    topGrad.addColorStop(0.0, 'rgba(34, 22, 12, 0.36)');
    topGrad.addColorStop(0.10, topGlowColor);
    topGrad.addColorStop(0.55, 'rgba(255, 220, 152, 0.13)');
    topGrad.addColorStop(1.0, 'rgba(255, 220, 152, 0.0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, S, 128 * k);

    // Warm Architectural Downlight / Wall-Wash Scallop Cones
    if (sconceWash) {
      for (const sx of [128 * k, 384 * k]) {
        const cg = ctx.createRadialGradient(sx, 78 * k, 8 * k, sx, 165 * k, 175 * k);
        cg.addColorStop(0.0, 'rgba(255, 232, 176, 0.36)');
        cg.addColorStop(0.45, 'rgba(255, 214, 140, 0.14)');
        cg.addColorStop(1.0, 'rgba(255, 214, 140, 0.0)');
        ctx.fillStyle = cg;
        ctx.fillRect(sx - 180 * k, 14 * k, 360 * k, 340 * k);
      }
    }

    // Deep Floor Contact Ambient Occlusion Gradient + Dark Wooden Skirting Baseboard!
    const botAO = ctx.createLinearGradient(0, 415 * k, 0, 492 * k);
    botAO.addColorStop(0, 'rgba(18, 11, 6, 0.0)');
    botAO.addColorStop(1, 'rgba(18, 11, 6, 0.40)');
    ctx.fillStyle = botAO;
    ctx.fillRect(0, 415 * k, S, 77 * k);
    ctx.fillStyle = baseboardHex;
    ctx.fillRect(0, 488 * k, S, 24 * k);
    ctx.fillStyle = 'rgba(255, 238, 208, 0.22)';
    ctx.fillRect(0, 488 * k, S, 2.5 * k);
  };

  // Photorealistic 1024px Architectural Wall Texture WITH Baked Vertical GI + Photo Marmorino/Silk-Linen Upgrade!
  const makeBakedGIWallTex = (baseHex, opts = {}) => {
    const {
      seedVal = 301,
      wainscot = false,
      sconceWash = true,
      topGlowColor = 'rgba(255, 224, 158, 0.42)',
      baseboardHex = '#3a2417',
      woven = false,
    } = opts;
    const S = 1024;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d');
    const rnd = seeded(seedVal);

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, S, S);

    // Rich frame-0 procedural plaster/linen base (before seamless photographic WebP finishes streaming)
    if (woven) {
      for (let x = 0; x < S; x += 128) {
        ctx.fillStyle = 'rgba(42,30,18,0.05)';
        ctx.fillRect(x, 0, 64, S);
      }
      for (let y = 0; y < S; y += 4) {
        ctx.fillStyle = y % 8 === 0 ? 'rgba(255,248,236,0.06)' : 'rgba(38,26,16,0.055)';
        ctx.fillRect(0, y, S, 1.8);
      }
      for (let x = 0; x < S; x += 5) {
        ctx.fillStyle = x % 10 === 0 ? 'rgba(255,248,236,0.045)' : 'rgba(38,26,16,0.045)';
        ctx.fillRect(x, 0, 1.8, S);
      }
    } else {
      for (let i = 0; i < 160; i++) {
        const x = rnd() * S;
        const y = rnd() * S;
        const r = 36 + rnd() * 96;
        const g = ctx.createRadialGradient(x, y, 2, x, y, r);
        g.addColorStop(0, rnd() > 0.5 ? 'rgba(255,250,240,0.09)' : 'rgba(64,48,32,0.075)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (let i = 0; i < 14000; i++) {
        ctx.fillStyle = rnd() > 0.5
          ? `rgba(255,248,236,${0.022 + rnd() * 0.035})`
          : `rgba(38,26,18,${0.022 + rnd() * 0.036})`;
        ctx.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 6, 1.5 + rnd() * 4);
      }
    }

    drawBakedGIPass(ctx, S, { wainscot, sconceWash, topGlowColor, baseboardHex });

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    // worldUV maps a 3.5m centered wall box to v ∈ [-0.49, +0.49] when uvScale = 3.55 -> offset.y = 0.5 maps cleanly to [0.01, 0.99]!
    tex.repeat.set(1, 1);
    tex.offset.set(0, 0.5);
    tex.anisotropy = 8;
    tex.userData = { canvas: c, ctx, giOpts: { wainscot, sconceWash, topGlowColor, baseboardHex } };
    return tex;
  };

  // Composites a real 1024px seamless photographic Marmorino plaster or silk-linen wallpaper WebP
  // directly beneath the baked GI pass (wainscot, cove glow, sconce wash, floor AO & baseboard) and derives 512px PBR maps!
  const upgradeBakedGIWallWithPhoto = (mat, relPath, {
    tiles = 2,
    tintMultiply = null,
    glazeOverlay = null,
    strength = 2.35,
    roughBase = 0.74,
    normalScale = 0.64,
  } = {}) => {
    const tex = mat?.map;
    const ud = tex?.userData;
    if (!ud?.canvas || !ud?.ctx) return;
    const base = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL)
      ? import.meta.env.BASE_URL
      : '/';
    const url = `${base.replace(/\/$/, '')}/${relPath.replace(/^\//, '')}`;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const { canvas, ctx, giOpts } = ud;
      const S = canvas.width;
      const step = S / tiles;
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      for (let ty = 0; ty < tiles; ty++) {
        for (let tx = 0; tx < tiles; tx++) {
          ctx.drawImage(img, tx * step, ty * step, step, step);
        }
      }
      if (tintMultiply) {
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = tintMultiply;
        ctx.fillRect(0, 0, S, S);
      }
      if (glazeOverlay) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = glazeOverlay;
        ctx.fillRect(0, 0, S, S);
      }
      ctx.restore();
      drawBakedGIPass(ctx, S, giOpts);
      tex.needsUpdate = true;
      attachDerivedPBRMaps(mat, tex, { size: 512, strength, roughBase, roughSpread: 0.18, normalScale });
      mat.userData._photoLoaded = true;
      mat.needsUpdate = true;
    };
    img.src = url;
  };

  // Photorealistic Smooth Luxury Alabaster Plaster Ceiling Texture (ZERO polka-dot grid!)
  const makeBakedCoveCeilingTex = () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const rnd = seeded(884);
    ctx.fillStyle = '#ece3d3';
    ctx.fillRect(0, 0, 512, 512);
    // Ultra-subtle organic Venetian plaster mottling
    for (let i = 0; i < 6500; i++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,252,245,0.028)' : 'rgba(92,74,52,0.022)';
      ctx.fillRect(rnd() * 512, rnd() * 512, 3 + rnd() * 6, 3 + rnd() * 6);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    return tex;
  };

  // A) Lobby Signature Diagonal Chocolate-Marble w/ Cream Inlay Grid (High-contrast glossy veins!)
  const makeLobbyDiamondMarble = () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const rnd = seeded(411);
    ctx.fillStyle = '#4f3422';
    ctx.fillRect(0, 0, 512, 512);
    // Rich organic dark & warm-gold marble clouding
    for (let i = 0; i < 45; i++) {
      const gx = rnd() * 512;
      const gy = rnd() * 512;
      const g = ctx.createRadialGradient(gx, gy, 4, gx, gy, 38 + rnd() * 68);
      g.addColorStop(0, rnd() > 0.45 ? 'rgba(155,112,74,0.22)' : 'rgba(26,15,9,0.28)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);
    }
    for (let i = 0; i < 85; i++) {
      ctx.strokeStyle = rnd() > 0.40 ? 'rgba(232,198,150,0.22)' : 'rgba(24,14,8,0.28)';
      ctx.lineWidth = 1 + rnd() * 3.0;
      ctx.beginPath();
      let x = rnd() * 512;
      let y = rnd() * 512;
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (rnd() - 0.35) * 90;
        y += (rnd() - 0.35) * 90;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = '#e5d4b5';
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, 494, 494);
    ctx.strokeStyle = '#26170d';
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, 472, 472);
    ctx.strokeStyle = '#ebdab9';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(256, 24); ctx.lineTo(488, 256); ctx.lineTo(256, 488); ctx.lineTo(24, 256);
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(22,13,8,0.34)';
    ctx.lineWidth = 2;
    for (let p = 128; p < 512; p += 128) {
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 3);
    return tex;
  };

  // B) Warm Cream Veined Luxury Marble Tile
  const makeCreamMarble = (repX = 5, repY = 3) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const rnd = seeded(419);
    ctx.fillStyle = '#d9cab4';
    ctx.fillRect(0, 0, 512, 512);
    for (let ty = 0; ty < 4; ty++) {
      for (let tx = 0; tx < 4; tx++) {
        const d = Math.floor((rnd() - 0.5) * 18);
        ctx.fillStyle = `rgb(${216 + d}, ${200 + d}, ${178 + d})`;
        ctx.fillRect(tx * 128 + 1, ty * 128 + 1, 126, 126);
      }
    }
    for (let i = 0; i < 85; i++) {
      ctx.strokeStyle = rnd() > 0.32 ? 'rgba(136,108,78,0.28)' : 'rgba(255,248,236,0.34)';
      ctx.lineWidth = 1.2 + rnd() * 2.8;
      ctx.beginPath();
      let x = rnd() * 512;
      let y = rnd() * 512;
      ctx.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += (rnd() - 0.32) * 85;
        y += (rnd() - 0.32) * 85;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(105,86,66,0.38)';
    ctx.lineWidth = 2;
    for (let p = 0; p < 512; p += 128) {
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    return tex;
  };

  // C) Sparkling Multi-Tier Faceted Crystal Bead Texture (Slider 2, Lobby 5)
  const makeCrystalBeadTex = () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const rnd = seeded(909);
    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#a87834');
    bg.addColorStop(0.5, '#f8e3b2');
    bg.addColorStop(1, '#a4722e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 28; row++) {
      const y = row * (512 / 28);
      ctx.fillStyle = 'rgba(62,38,14,0.62)';
      ctx.fillRect(0, y, 512, 2);
      for (let col = 0; col < 36; col++) {
        const x = col * (512 / 36) + (row % 2) * 7;
        const bright = rnd();
        const g = ctx.createRadialGradient(x + 6, y + 8, 1, x + 6, y + 9, 8);
        if (bright > 0.62) {
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.42, '#ffeaad');
          g.addColorStop(1, '#7a5224');
        } else {
          g.addColorStop(0, '#fff2cf');
          g.addColorStop(0.55, '#bd8e4f');
          g.addColorStop(1, '#4a2f14');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x + 7, y + 2);
        ctx.lineTo(x + 12, y + 9);
        ctx.lineTo(x + 7, y + 17);
        ctx.lineTo(x + 1, y + 9);
        ctx.closePath();
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    return tex;
  };

  // D) Botanical Pinnate Areca Palm Frond Alpha-Tested Texture
  const makePalmFrondTex = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 512);
    ctx.strokeStyle = '#38762c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(128, 505);
    ctx.quadraticCurveTo(128, 260, 128, 18);
    ctx.stroke();
    for (let i = 0; i < 19; i++) {
      const t = i / 18;
      const y = 475 - t * 440;
      const span = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92) * 116 + 18;
      const droop = 26 + (1 - t) * 28;
      for (const side of [-1, 1]) {
        const g = ctx.createLinearGradient(128, y, 128 + side * span, y - droop);
        g.addColorStop(0, '#1e5b24');
        g.addColorStop(0.6, i % 2 === 0 ? '#2f7c31' : '#3a8c38');
        g.addColorStop(1, '#56a642');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(128, y + 4);
        ctx.quadraticCurveTo(128 + side * span * 0.55, y - droop * 0.85 - 10, 128 + side * span, y - droop);
        ctx.quadraticCurveTo(128 + side * span * 0.52, y - droop * 0.45 + 7, 128, y - 4);
        ctx.closePath();
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  // E) Stacked Beige Architectural Stone Wall w/ Baked GI & Downlight Wash (Presidential Dining Hall — Pres Ste 5!)
  const makeStackedStoneWall = () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const rnd = seeded(615);
    ctx.fillStyle = '#b9a382';
    ctx.fillRect(0, 0, 512, 512);
    const rowH = 28;
    for (let y = 0; y < 512; y += rowH) {
      let x = -Math.floor(rnd() * 60);
      while (x < 512) {
        const w = 54 + Math.floor(rnd() * 84);
        const shade = Math.floor((rnd() - 0.5) * 44);
        ctx.fillStyle = `rgb(${188 + shade}, ${165 + Math.floor(shade * 0.9)}, ${132 + Math.floor(shade * 0.8)})`;
        ctx.fillRect(x + 1, y + 1, w - 2, rowH - 2);
        ctx.fillStyle = 'rgba(58,42,26,0.34)';
        ctx.fillRect(x, y + rowH - 2, w, 2);
        ctx.fillRect(x + w - 2, y, 2, rowH);
        x += w;
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    // True seamless floor-to-ceiling ledger travertine stone (ZERO clamped stretch!)
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    return tex;
  };

  const makeIndoorMirrorTex = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, '#c2b39f');
    g.addColorStop(0.32, '#eee4d4');
    g.addColorStop(0.50, '#9e8c76');
    g.addColorStop(0.75, '#ddd0be');
    g.addColorStop(1, '#7a6956');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(255,250,240,0.30)';
    ctx.beginPath();
    ctx.moveTo(35, 0); ctx.lineTo(105, 0); ctx.lineTo(25, 256); ctx.lineTo(-15, 256);
    ctx.closePath();
    ctx.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  // Rich Deep Diamond-Quilted Caramel Leather Wall (The Avenue — Avenue Top, Avenue 2!)
  const makeQuiltedLeatherWall = () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#b4823b';
    ctx.fillRect(0, 0, 512, 512);
    const step = 96;
    for (let y = -step; y <= 512 + step; y += step) {
      for (let x = -step; x <= 512 + step; x += step) {
        const g = ctx.createRadialGradient(x, y - 6, 4, x, y, step * 0.62);
        g.addColorStop(0, 'rgba(255,228,168,0.52)');
        g.addColorStop(0.70, 'rgba(158,108,42,0.12)');
        g.addColorStop(1, 'rgba(48,26,8,0.58)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x, y - step * 0.5);
        ctx.lineTo(x + step * 0.5, y);
        ctx.lineTo(x, y + step * 0.5);
        ctx.lineTo(x - step * 0.5, y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(42,22,8,0.75)';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#3d210b';
        ctx.beginPath();
        ctx.arc(x, y - step * 0.5, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    return tex;
  };

  const makeTheAvenueSign = () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(256, 128, 20, 256, 128, 250);
    g.addColorStop(0, '#fff9eb');
    g.addColorStop(0.7, '#efe2c8');
    g.addColorStop(1, '#cfbd9b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#6b4d2e';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 240);
    ctx.fillStyle = '#3a2414';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic bold 76px "Brush Script MT", "Georgia", serif';
    ctx.fillText('The Avenue', 256, 114);
    ctx.font = '600 22px "Manrope", "Segoe UI", sans-serif';
    ctx.fillStyle = '#6b4226';
    ctx.fillText('MULTI-CUISINE RESTAURANT · HOTEL CASTLE SALAM', 256, 192, 460);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const makeReceptionLogo = () => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 384;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 1024, 384);
    g.addColorStop(0, '#24140d');
    g.addColorStop(0.5, '#3b2115');
    g.addColorStop(1, '#1e100a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 384);
    ctx.strokeStyle = 'rgba(195,146,72,0.28)';
    ctx.lineWidth = 3;
    for (let x = 0; x <= 1024; x += 96) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 384); ctx.stroke(); }
    for (let y = 0; y <= 384; y += 96) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke(); }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8c857';
    ctx.font = 'bold 34px "Georgia", serif';
    ctx.fillText('★   ★   ★', 512, 86);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px "Manrope", "Segoe UI", sans-serif';
    ctx.fillText('H O T E L', 512, 134);
    ctx.fillStyle = '#f5b841';
    ctx.font = 'italic bold 88px "Brush Script MT", "Georgia", serif';
    ctx.fillText('Castle Salam Ltd.', 512, 224);
    ctx.fillStyle = '#e2d5c0';
    ctx.font = '600 22px "Manrope", "Segoe UI", sans-serif';
    ctx.fillText('G-8 K.D.A. AVENUE · KHULNA · EST. 1996', 512, 314);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const makeBallroomJali = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#ffe384');
    g.addColorStop(0.5, '#f5b832');
    g.addColorStop(1, '#d98c18');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = '#4a2b0d';
    ctx.lineWidth = 6;
    for (let y = 0; y <= 512; y += 64) {
      for (let x = 0; x <= 256; x += 64) {
        ctx.strokeRect(x + 4, y + 4, 56, 56);
        ctx.beginPath();
        ctx.moveTo(x + 32, y + 4); ctx.lineTo(x + 60, y + 32);
        ctx.lineTo(x + 32, y + 60); ctx.lineTo(x + 4, y + 32);
        ctx.closePath();
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const makeWalnutPlanks = () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const rnd = seeded(522);
    ctx.fillStyle = '#583924';
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 12; row++) {
      const y = row * (512 / 12);
      const h = 512 / 12;
      const tone = Math.floor((rnd() - 0.5) * 32);
      ctx.fillStyle = `rgb(${88 + tone}, ${57 + Math.floor(tone * 0.7)}, ${36 + Math.floor(tone * 0.5)})`;
      ctx.fillRect(0, y, 512, h - 2);
      ctx.fillStyle = 'rgba(20,11,6,0.50)';
      ctx.fillRect(0, y + h - 2, 512, 2);
      for (let s = 0; s < 16; s++) {
        ctx.fillStyle = rnd() > 0.5 ? 'rgba(155,108,68,0.16)' : 'rgba(22,12,6,0.18)';
        ctx.fillRect(0, y + rnd() * (h - 3), 512, 1.5);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    return tex;
  };

  const makeGymCarpet = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const rnd = seeded(606);
    ctx.fillStyle = '#473b32';
    ctx.fillRect(0, 0, 256, 256);
    const cols = ['#2e2520', '#5e4e42', '#7c6a5a', '#3d332c', '#52443a', '#8c7a69'];
    for (let x = 0; x < 256; x += 6) {
      ctx.fillStyle = cols[Math.floor(rnd() * cols.length)];
      ctx.fillRect(x, 0, 4 + rnd() * 3, 256);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 5);
    return tex;
  };

  const makeWavyRug = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d9cdb9';
    ctx.fillRect(0, 0, 256, 256);
    const bands = ['#231d19', '#6b5340', '#e6dcc8', '#332820', '#967c63'];
    for (let i = 0; i < 10; i++) {
      ctx.strokeStyle = bands[i % bands.length];
      ctx.lineWidth = 22;
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 16) {
        const y = i * 28 + Math.sin(x * 0.045 + i) * 16;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.offset.set(0.5, 0.5);
    return tex;
  };

  const makePersianRug = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 384;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6d131a';
    ctx.fillRect(0, 0, 256, 384);
    ctx.strokeStyle = '#d4aa52';
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, 232, 360);
    ctx.strokeStyle = '#1d2738';
    ctx.lineWidth = 14;
    ctx.strokeRect(26, 26, 204, 332);
    ctx.strokeStyle = '#e7c879';
    ctx.lineWidth = 4;
    ctx.strokeRect(38, 38, 180, 308);
    ctx.fillStyle = '#1b263b';
    ctx.beginPath();
    ctx.moveTo(128, 92); ctx.lineTo(192, 192); ctx.lineTo(128, 292); ctx.lineTo(64, 192);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f0cc75';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.arc(128, 192, 26, 0, Math.PI * 2);
    ctx.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.offset.set(0.5, 0.5);
    return tex;
  };

  const makeCastleTVScreen = () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 288;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 512, 288);
    g.addColorStop(0, '#14110f');
    g.addColorStop(0.55, '#2b1e16');
    g.addColorStop(1, '#1a2736');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 288);
    ctx.fillStyle = '#f5b841';
    ctx.fillRect(28, 26, 130, 4);
    ctx.font = 'italic bold 30px "Georgia", serif';
    ctx.fillText('Hotel Castle Salam', 28, 66);
    ctx.fillStyle = '#e5d5b8';
    ctx.font = '600 13px "Manrope", sans-serif';
    ctx.fillText('G-8 K.D.A. AVENUE · KHULNA · EST. 1996', 28, 88);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px "Manrope", sans-serif';
    ctx.fillText('Welcome, Distinguished Guest', 28, 138);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px "Manrope", sans-serif';
    ctx.fillText('Khulna 28°C · Terrace-9 Pool Open · High-Speed Wi-Fi', 28, 162);
    const tiles = [['THE AVENUE', '#92400e'], ['TERRACE-9', '#0369a1'], ['FITNESS', '#065f46'], ['IN-ROOM', '#6b21a8']];
    tiles.forEach(([lbl, col], i) => {
      const tx = 28 + i * 116;
      ctx.fillStyle = col;
      ctx.fillRect(tx, 198, 106, 58);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px "Manrope", sans-serif';
      ctx.fillText(lbl, tx + 10, 232);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const makeBathTravertine = () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const rnd = seeded(777);
    ctx.fillStyle = '#d4be9b';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) {
      const d = Math.floor((rnd() - 0.5) * 20);
      ctx.fillStyle = `rgb(${210 + d}, ${189 + d}, ${156 + d})`;
      ctx.fillRect(0, y, 512, 62);
      for (let s = 0; s < 18; s++) {
        ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,248,236,0.18)' : 'rgba(128,100,70,0.16)';
        ctx.fillRect(0, y + rnd() * 60, 512, 2 + rnd() * 3);
      }
      ctx.fillStyle = 'rgba(102,84,62,0.38)';
      ctx.fillRect(0, y + 62, 512, 2);
    }
    for (let x = 0; x < 512; x += 128) {
      ctx.fillStyle = 'rgba(102,84,62,0.26)';
      ctx.fillRect(x, 0, 2, 512);
    }
    const tg = ctx.createLinearGradient(0, 0, 0, 96);
    tg.addColorStop(0, 'rgba(255,228,170,0.28)');
    tg.addColorStop(1, 'rgba(255,228,170,0)');
    ctx.fillStyle = tg;
    ctx.fillRect(0, 0, 512, 96);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  };

  const makeCorridorCarpet = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#47251e';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#c49b4a';
    ctx.fillRect(0, 12, 256, 8);
    ctx.fillRect(0, 236, 256, 8);
    ctx.strokeStyle = 'rgba(218,176,94,0.24)';
    ctx.lineWidth = 2;
    for (let y = 32; y < 224; y += 32) {
      for (let x = 0; x < 256; x += 32) ctx.strokeRect(x + 4, y + 4, 24, 24);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 1);
    return tex;
  };

  const makeQuiltTex = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f6f2eb';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(178,168,154,0.34)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x < 256; x += 22) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  };

  const makeTurfTex = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const rnd = seeded(915);
    ctx.fillStyle = '#2d7a36';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4500; i++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(92,184,74,0.35)' : 'rgba(22,74,28,0.38)';
      ctx.fillRect(rnd() * 256, rnd() * 256, 2, 4);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 3);
    return tex;
  };

  const makeStripedFabric = () => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    for (let x = 0; x < 128; x += 16) {
      ctx.fillStyle = (x / 16) % 2 === 0 ? '#5b534c' : '#c6bcb0';
      ctx.fillRect(x, 0, 16, 128);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  };

  const makeFramedArtTex = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 320;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#241b16';
    ctx.fillRect(0, 0, 256, 320);
    ctx.strokeStyle = '#d8a642';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 228, 292);
    const g = ctx.createRadialGradient(128, 150, 12, 128, 150, 108);
    g.addColorStop(0, 'rgba(248, 206, 102, 0.85)');
    g.addColorStop(0.5, 'rgba(182, 124, 42, 0.38)');
    g.addColorStop(1, 'rgba(36, 27, 22, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(16, 16, 224, 288);
    ctx.strokeStyle = '#f6d379';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(128, 276);
      ctx.quadraticCurveTo(54 + i * 30, 175, 42 + i * 34, 62 + (i % 2) * 32);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const makePampasPlumeTex = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d');
    const rnd = seeded(993);
    ctx.clearRect(0, 0, 256, 512);
    // Warm stem + lush feathery cream-ivory pampas grass wisps (EXACT Slider 0!)
    ctx.strokeStyle = '#d9cbb2';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(128, 508);
    ctx.lineTo(128, 36);
    ctx.stroke();
    for (let i = 0; i < 420; i++) {
      const t = rnd();
      const y = 440 - t * 405;
      const maxSpan = Math.sin(Math.pow(t, 0.72) * Math.PI) * 86 + 10;
      const side = rnd() > 0.5 ? 1 : -1;
      const span = (0.35 + rnd() * 0.65) * maxSpan;
      const lift = 18 + rnd() * 34;
      const alpha = 0.24 + rnd() * 0.48;
      ctx.strokeStyle = rnd() > 0.35
        ? `rgba(248, 240, 224, ${alpha})`
        : `rgba(218, 198, 165, ${alpha * 0.9})`;
      ctx.lineWidth = 1.2 + rnd() * 2.2;
      ctx.beginPath();
      ctx.moveTo(128, y);
      ctx.quadraticCurveTo(128 + side * span * 0.55, y - lift * 0.6, 128 + side * span, y - lift);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const makeWovenRattanTex = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2a1b12';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) {
      for (let x = 0; x < 256; x += 32) {
        const off = ((y / 16) % 2) * 16;
        const g = ctx.createLinearGradient(x + off, y, x + off + 30, y);
        g.addColorStop(0, '#22140d');
        g.addColorStop(0.5, '#593b27');
        g.addColorStop(1, '#22140d');
        ctx.fillStyle = g;
        ctx.fillRect((x + off) % 256, y + 1, 28, 12);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  };

  const contactShadowTex = makeContactShadowTex();
  const lobbyWainscotTex = makeBakedGIWallTex('#d8cab3', { seedVal: 301, wainscot: true, sconceWash: true });
  const wallTaupeGITex = makeBakedGIWallTex('#bba68a', { seedVal: 305, wainscot: false, sconceWash: true, woven: true });
  const wallCreamGITex = makeBakedGIWallTex('#e2d6c2', { seedVal: 309, wainscot: true, sconceWash: true });
  const wallConfGITex = makeBakedGIWallTex('#d6d2ca', { seedVal: 313, wainscot: false, sconceWash: true, topGlowColor: 'rgba(255,248,232,0.34)', baseboardHex: '#2f333a' });
  const ceilingCoveTex = makeBakedCoveCeilingTex();

  const lobbyMarbleTex = makeLobbyDiamondMarble();
  const creamMarbleTex = makeCreamMarble(5, 3);
  const crystalBeadTex = makeCrystalBeadTex();
  const palmFrondTex = makePalmFrondTex();
  const pampasPlumeTex = makePampasPlumeTex();
  const wovenRattanTex = makeWovenRattanTex();
  const stackedStoneTex = makeStackedStoneWall();
  const indoorMirrorTex = makeIndoorMirrorTex();
  const quiltedWallTex = makeQuiltedLeatherWall();
  const avenueSignTex = makeTheAvenueSign();
  const receptionLogoTex = makeReceptionLogo();
  const ballroomJaliTex = makeBallroomJali();
  const walnutPlankTex = makeWalnutPlanks();
  const gymCarpetTex = makeGymCarpet();
  const wavyRugTex = makeWavyRug();
  const persianRugTex = makePersianRug();
  const tvScreenTex = makeCastleTVScreen();
  const travertineTex = makeBathTravertine();
  const corrCarpetTex = makeCorridorCarpet();
  const quiltTex = makeQuiltTex();
  const turfTex = makeTurfTex();
  const stripedTex = makeStripedFabric();
  const artTex = makeFramedArtTex();

  // Calibrated UE5 / GTA VI Photorealistic Interior PBR Materials (ZERO fake emissive on non-lights; real 1024px WebP photo maps!)
  const lobbyDiamondMarble = new THREE.MeshPhysicalMaterial({
    map: lobbyMarbleTex, roughness: 0.11, metalness: 0.05, clearcoat: 0.96, clearcoatRoughness: 0.08,
    envMapIntensity: 1.55,
  });
  lobbyDiamondMarble.userData.uvScale = 2.65;
  attachDerivedPBRMaps(lobbyDiamondMarble, lobbyMarbleTex, { strength: 1.0, roughBase: 0.11, normalScale: 0.20 });
  applyCastlePhotoPBR(lobbyDiamondMarble, 'assets/castle_salam/textures/emperador_lobby_marble.webp', {
    repeat: [1, 1], strength: 1.15, roughBase: 0.11, normalScale: 0.24,
  });

  const creamMarbleFloor = new THREE.MeshPhysicalMaterial({
    map: creamMarbleTex, roughness: 0.12, metalness: 0.04, clearcoat: 0.92, clearcoatRoughness: 0.10,
    envMapIntensity: 1.40,
  });
  creamMarbleFloor.userData.uvScale = 2.50;
  attachDerivedPBRMaps(creamMarbleFloor, creamMarbleTex, { strength: 0.9, roughBase: 0.12, normalScale: 0.18 });
  applyCastlePhotoPBR(creamMarbleFloor, 'assets/castle_salam/textures/cream_porcelain_marble.webp', {
    repeat: [1, 1], strength: 0.95, roughBase: 0.12, normalScale: 0.20,
  });

  const walnutFloor = new THREE.MeshPhysicalMaterial({
    map: walnutPlankTex, roughness: 0.28, metalness: 0.04, clearcoat: 0.42, clearcoatRoughness: 0.26,
    envMapIntensity: 0.95,
  });
  walnutFloor.userData.uvScale = 2.25;
  attachDerivedPBRMaps(walnutFloor, walnutPlankTex, { strength: 1.4, roughBase: 0.28, normalScale: 0.28 });
  applyCastlePhotoPBR(walnutFloor, 'assets/castle_salam/textures/walnut_hardwood_planks.webp', {
    repeat: [1, 1], strength: 1.65, roughBase: 0.28, normalScale: 0.36,
  });

  const stackedStoneWall = new THREE.MeshStandardMaterial({
    map: stackedStoneTex, roughness: 0.84, metalness: 0.02, envMapIntensity: 0.26,
  });
  stackedStoneWall.userData.uvScale = 1.95;
  attachDerivedPBRMaps(stackedStoneWall, stackedStoneTex, { strength: 1.9, roughBase: 0.84, normalScale: 0.44 });
  applyCastlePhotoPBR(stackedStoneWall, 'assets/castle_salam/textures/travertine_ledger_stone.webp', {
    repeat: [1, 1], strength: 2.35, roughBase: 0.84, normalScale: 0.72,
  });

  const travertineTile = new THREE.MeshStandardMaterial({
    map: travertineTex, roughness: 0.24, metalness: 0.04, envMapIntensity: 0.78,
  });
  travertineTile.userData.uvScale = 2.4;
  attachDerivedPBRMaps(travertineTile, travertineTex, { strength: 1.2, roughBase: 0.24, normalScale: 0.26 });

  const quiltedCaramelWall = new THREE.MeshPhysicalMaterial({
    map: quiltedWallTex, roughness: 0.34, metalness: 0.06, clearcoat: 0.26, clearcoatRoughness: 0.35,
    envMapIntensity: 0.85,
  });
  quiltedCaramelWall.userData.uvScale = 1.65;
  attachDerivedPBRMaps(quiltedCaramelWall, quiltedWallTex, { strength: 2.2, roughBase: 0.34, normalScale: 0.55 });
  applyCastlePhotoPBR(quiltedCaramelWall, 'assets/castle_salam/textures/caramel_quilted_leather.webp', {
    repeat: [1, 1], strength: 2.8, roughBase: 0.34, normalScale: 0.92,
  });

  const wainscotWall = new THREE.MeshStandardMaterial({
    map: lobbyWainscotTex, roughness: 0.72, metalness: 0.02, envMapIntensity: 0.36,
  });
  wainscotWall.userData.uvScale = 3.60;
  attachDerivedPBRMaps(wainscotWall, lobbyWainscotTex, { size: 512, strength: 1.9, roughBase: 0.72, normalScale: 0.50 });
  upgradeBakedGIWallWithPhoto(wainscotWall, 'assets/royal_more/textures/castle_venetian_plaster.webp', {
    tiles: 2, glazeOverlay: 'rgba(232,218,194,0.12)', strength: 2.45, roughBase: 0.72, normalScale: 0.68,
  });

  const wallTaupeWarm = new THREE.MeshStandardMaterial({
    map: wallTaupeGITex, roughness: 0.80, metalness: 0.01, envMapIntensity: 0.26,
  });
  wallTaupeWarm.userData.uvScale = 3.60;
  attachDerivedPBRMaps(wallTaupeWarm, wallTaupeGITex, { size: 512, strength: 1.25, roughBase: 0.80, normalScale: 0.30 });
  upgradeBakedGIWallWithPhoto(wallTaupeWarm, 'assets/royal_more/textures/royal_corridor_wallpaper.webp', {
    tiles: 2, tintMultiply: '#d5c2a6', strength: 1.35, roughBase: 0.80, normalScale: 0.34,
  });

  const wallCreamLight = new THREE.MeshStandardMaterial({
    map: wallCreamGITex, roughness: 0.74, metalness: 0.02, envMapIntensity: 0.34,
  });
  wallCreamLight.userData.uvScale = 3.60;
  attachDerivedPBRMaps(wallCreamLight, wallCreamGITex, { size: 512, strength: 1.9, roughBase: 0.74, normalScale: 0.52 });
  upgradeBakedGIWallWithPhoto(wallCreamLight, 'assets/royal_more/textures/castle_venetian_plaster.webp', {
    tiles: 2, glazeOverlay: 'rgba(255,250,242,0.16)', strength: 2.45, roughBase: 0.74, normalScale: 0.68,
  });

  const wallConfGrey = new THREE.MeshStandardMaterial({
    map: wallConfGITex, roughness: 0.78, metalness: 0.02, envMapIntensity: 0.28,
  });
  wallConfGrey.userData.uvScale = 3.60;
  attachDerivedPBRMaps(wallConfGrey, wallConfGITex, { size: 512, strength: 1.8, roughBase: 0.78, normalScale: 0.48 });
  upgradeBakedGIWallWithPhoto(wallConfGrey, 'assets/royal_more/textures/castle_venetian_plaster.webp', {
    tiles: 2, glazeOverlay: 'rgba(210,214,218,0.40)', strength: 2.35, roughBase: 0.78, normalScale: 0.62,
  });

  const ceilingWhite = new THREE.MeshStandardMaterial({
    map: ceilingCoveTex, roughness: 0.84, metalness: 0.01, envMapIntensity: 0.24,
  });
  ceilingWhite.userData.uvScale = 2.15;
  attachDerivedPBRMaps(ceilingWhite, ceilingCoveTex, { size: 512, strength: 1.65, roughBase: 0.84, normalScale: 0.40 });
  applyCastlePhotoPBR(ceilingWhite, 'assets/royal_more/textures/hotel_gypsum_ceiling.webp', {
    repeat: [1, 1], strength: 1.95, roughBase: 0.84, normalScale: 0.50, size: 512,
  });

  const teakRattan = new THREE.MeshStandardMaterial({
    map: wovenRattanTex, roughness: 0.74, metalness: 0.04, envMapIntensity: 0.32,
  });
  attachDerivedPBRMaps(teakRattan, wovenRattanTex, { strength: 2.0, roughBase: 0.74, normalScale: 0.55 });

  const facetedGoldUrnMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6bb5a, roughness: 0.14, metalness: 0.94, clearcoat: 0.90, clearcoatRoughness: 0.12,
    envMapIntensity: 1.85, flatShading: true,
  });
  const pampasPlumeMat = new THREE.MeshStandardMaterial({
    map: pampasPlumeTex, alphaTest: 0.22, transparent: true, side: THREE.DoubleSide,
    roughness: 0.90, metalness: 0.0, envMapIntensity: 0.20,
  });

  const wavyRugMat = new THREE.MeshStandardMaterial({ map: wavyRugTex, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.10 });
  wavyRugMat.userData.uvScale = 2.05;
  const persianRugMat = new THREE.MeshStandardMaterial({ map: persianRugTex, roughness: 0.93, metalness: 0.0, envMapIntensity: 0.12 });
  persianRugMat.userData.uvScale = 2.25;

  _cachedCSAssets = {
    _envApplied: false,
    contactShadowMat: new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    lobbyDiamondMarble,
    creamMarbleFloor,
    walnutFloor,
    stackedStoneWall,
    travertineTile,
    quiltedCaramelWall,
    wainscotWall,
    wallTaupeWarm,
    wallCreamLight,
    wallConfGrey,
    ceilingWhite,
    facetedGoldUrnMat,
    pampasPlumeMat,
    framedArtMat: new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.42, metalness: 0.22, envMapIntensity: 0.65 }),
    gymCarpet: new THREE.MeshStandardMaterial({ map: gymCarpetTex, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.14 }),
    corridorCarpet: new THREE.MeshStandardMaterial({ map: corrCarpetTex, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.14 }),
    crystalBeadMat: new THREE.MeshPhysicalMaterial({
      map: crystalBeadTex, emissive: 0xffd584, emissiveMap: crystalBeadTex, emissiveIntensity: 1.65,
      roughness: 0.10, metalness: 0.45, clearcoat: 1.0, envMapIntensity: 1.65,
    }),
    palmFrondMat: new THREE.MeshStandardMaterial({
      map: palmFrondTex, alphaTest: 0.38, side: THREE.DoubleSide, roughness: 0.72, metalness: 0.02, envMapIntensity: 0.22,
    }),
    avenueSignMat: new THREE.MeshStandardMaterial({ map: avenueSignTex, emissive: 0xfff3d8, emissiveMap: avenueSignTex, emissiveIntensity: 1.05, roughness: 0.26 }),
    receptionLogoMat: new THREE.MeshStandardMaterial({ map: receptionLogoTex, emissive: 0xffd27a, emissiveMap: receptionLogoTex, emissiveIntensity: 1.10, roughness: 0.30 }),
    ballroomJaliMat: new THREE.MeshStandardMaterial({ map: ballroomJaliTex, emissive: 0xffc440, emissiveMap: ballroomJaliTex, emissiveIntensity: 1.45, roughness: 0.28 }),
    wavyRugMat,
    persianRugMat,
    tvScreenMat: new THREE.MeshStandardMaterial({ map: tvScreenTex, emissive: 0xffffff, emissiveMap: tvScreenTex, emissiveIntensity: 0.85, roughness: 0.14, metalness: 0.10 }),
    turfMat: new THREE.MeshStandardMaterial({ map: turfTex, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.12 }),
    stripedFabric: new THREE.MeshStandardMaterial({ map: stripedTex, roughness: 0.88, metalness: 0.0 }),
    burgundyMarble: new THREE.MeshPhysicalMaterial({ color: 0x5c141e, roughness: 0.12, metalness: 0.08, clearcoat: 0.94, envMapIntensity: 1.35 }),
    blackGranite: new THREE.MeshPhysicalMaterial({ color: 0x1a1a1d, roughness: 0.14, metalness: 0.14, clearcoat: 0.90, envMapIntensity: 1.25 }),
    darkWalnut: new THREE.MeshStandardMaterial({ color: 0x3b2012, roughness: 0.36, metalness: 0.06, envMapIntensity: 0.72 }),
    warmOak: new THREE.MeshStandardMaterial({ color: 0xba8b52, roughness: 0.44, metalness: 0.04, envMapIntensity: 0.58 }),
    teakRattan,
    espressoLeather: new THREE.MeshPhysicalMaterial({ color: 0x452416, roughness: 0.34, metalness: 0.06, clearcoat: 0.35, envMapIntensity: 0.88 }),
    caramelLeather: new THREE.MeshPhysicalMaterial({ color: 0x9e6a38, roughness: 0.38, metalness: 0.05, clearcoat: 0.30, envMapIntensity: 0.78 }),
    ivoryLeather: new THREE.MeshStandardMaterial({ color: 0xeae1d0, roughness: 0.44, metalness: 0.03, envMapIntensity: 0.52 }),
    blackLeather: new THREE.MeshPhysicalMaterial({ color: 0x202328, roughness: 0.34, metalness: 0.08, clearcoat: 0.32, envMapIntensity: 0.78 }),
    beigeVelvet: new THREE.MeshPhysicalMaterial({ color: 0xd0bc98, roughness: 0.82, metalness: 0.02, sheen: 0.85, sheenRoughness: 0.52, envMapIntensity: 0.30 }),
    royalBlueVelvet: new THREE.MeshPhysicalMaterial({ color: 0x19369c, roughness: 0.76, metalness: 0.05, sheen: 0.90, sheenRoughness: 0.48, envMapIntensity: 0.42 }),
    crimsonVelvet: new THREE.MeshPhysicalMaterial({ color: 0x8f1723, roughness: 0.78, metalness: 0.04, sheen: 0.88, sheenRoughness: 0.48, envMapIntensity: 0.36 }),
    plumCloth: new THREE.MeshPhysicalMaterial({ color: 0x4a245e, roughness: 0.62, metalness: 0.04, sheen: 0.95, sheenRoughness: 0.40, envMapIntensity: 0.35 }),
    tealNapkin: new THREE.MeshStandardMaterial({ color: 0x146172, roughness: 0.82, metalness: 0.02 }),
    taupeRunner: new THREE.MeshStandardMaterial({ color: 0x8a6f59, roughness: 0.62, metalness: 0.06, envMapIntensity: 0.45 }),
    pinkBedspread: new THREE.MeshStandardMaterial({ color: 0xd98693, roughness: 0.80, metalness: 0.04 }),
    blueTowel: new THREE.MeshStandardMaterial({ color: 0x47688a, roughness: 0.90, metalness: 0.0 }),
    quiltLinen: new THREE.MeshStandardMaterial({ map: quiltTex, roughness: 0.84, metalness: 0.01 }),
    drapeBrown: new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.86, metalness: 0.02 }),
    drapeCream: new THREE.MeshStandardMaterial({ color: 0xe2d5be, roughness: 0.86, metalness: 0.02 }),
    porcelain: new THREE.MeshPhysicalMaterial({ color: 0xf7f5f0, roughness: 0.10, metalness: 0.02, clearcoat: 0.96, envMapIntensity: 1.05 }),
    chrome: new THREE.MeshPhysicalMaterial({ color: 0xdce4ee, roughness: 0.12, metalness: 0.95, clearcoat: 0.80, envMapIntensity: 1.55 }),
    brassGold: new THREE.MeshPhysicalMaterial({ color: 0xe4b242, roughness: 0.18, metalness: 0.92, clearcoat: 0.72, envMapIntensity: 1.55 }),
    bronzeMetal: new THREE.MeshStandardMaterial({ color: 0x3a2c22, roughness: 0.32, metalness: 0.84, envMapIntensity: 1.05 }),
    blackMetal: new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.34, metalness: 0.78, envMapIntensity: 0.78 }),
    gymGreenPlate: new THREE.MeshStandardMaterial({ color: 0x2e8b47, roughness: 0.38, metalness: 0.30, envMapIntensity: 0.65 }),
    mirror: new THREE.MeshPhysicalMaterial({
      map: indoorMirrorTex, roughness: 0.06, metalness: 0.78, clearcoat: 1.0, envMapIntensity: 1.45,
    }),
    clearGlass: new THREE.MeshPhysicalMaterial({ color: 0xe6f2ff, roughness: 0.05, metalness: 0.08, transparent: true, opacity: 0.28, clearcoat: 0.96, envMapIntensity: 1.20 }),
    darkGlass: new THREE.MeshPhysicalMaterial({ color: 0x161b22, roughness: 0.06, metalness: 0.22, clearcoat: 0.96, envMapIntensity: 1.35 }),
    spaWater: new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.65, roughness: 0.05, transparent: true, opacity: 0.80, clearcoat: 1.0 }),
    crystalGlow: new THREE.MeshPhysicalMaterial({ color: 0xfff8e8, emissive: 0xffd788, emissiveIntensity: 2.10, roughness: 0.10, metalness: 0.25, clearcoat: 1.0 }),
    warmCove: new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xffd27a, emissiveIntensity: 1.95, roughness: 0.22 }),
    amberBarGlow: new THREE.MeshStandardMaterial({ color: 0xffd078, emissive: 0xf59e0b, emissiveIntensity: 1.80, roughness: 0.28 }),
    edisonBulb: new THREE.MeshStandardMaterial({ color: 0xfffbe8, emissive: 0xffca62, emissiveIntensity: 2.80, roughness: 0.10 }),
    mocktailRed: new THREE.MeshPhysicalMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.32, roughness: 0.08, transparent: true, opacity: 0.90 }),
    mocktailLime: new THREE.MeshPhysicalMaterial({ color: 0xa3e635, emissive: 0x4d7c0f, emissiveIntensity: 0.32, roughness: 0.08, transparent: true, opacity: 0.90 }),
    foliageDeep: new THREE.MeshStandardMaterial({ color: 0x226330, roughness: 0.82, metalness: 0.02 }),
    foliageBright: new THREE.MeshStandardMaterial({ color: 0x35823f, roughness: 0.80, metalness: 0.02 }),
    acUnitWhite: new THREE.MeshStandardMaterial({ color: 0xf0ede6, roughness: 0.44, metalness: 0.08, emissive: 0x22201c, emissiveIntensity: 0.18 }),
  };

  if (warmEnv) {
    applyWarmEnvToAssets(_cachedCSAssets, warmEnv);
  }
  return _cachedCSAssets;
}

function applyWarmEnvToAssets(assets, warmEnv) {
  assets._envApplied = true;
  const skip = new Set(['contactShadowMat', 'palmFrondMat', 'turfMat', 'foliageDeep', 'foliageBright']);
  for (const [k, m] of Object.entries(assets)) {
    if (skip.has(k) || !m || !m.isMaterial) continue;
    if ('envMap' in m) {
      m.envMap = warmEnv;
      m.userData._lockedWarmEnv = true;
      m.needsUpdate = true;
    }
  }
}

export function addContactShadow(parent, w, d, x, y, z, A, rotY = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), A.contactShadowMat);
  m.rotation.x = -Math.PI * 0.5;
  m.rotation.z = -rotY;
  m.position.set(x, y + 0.008, z);
  parent.add(m);
  return m;
}

export function createFramedHotelArt(A, w = 0.86, h = 1.08) {
  const g = new THREE.Group();
  box(g, [w + 0.08, h + 0.08, 0.04], [0, 0, 0], A.darkWalnut);
  box(g, [w + 0.03, h + 0.03, 0.044], [0, 0, 0.004], A.brassGold);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, h - 0.02), A.framedArtMat);
  p.position.z = 0.028;
  g.add(p);
  return g;
}

export function createRoomNumberPlaque(roomNum, subtitle, A) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 112;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#241710';
  ctx.fillRect(0, 0, 256, 112);
  ctx.strokeStyle = '#d8a332';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 246, 102);
  ctx.fillStyle = '#f5c961';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 46px "Georgia", serif';
  ctx.fillText(roomNum, 128, 44);
  ctx.fillStyle = '#ede3cf';
  ctx.font = '600 16px "Manrope", sans-serif';
  ctx.fillText(subtitle, 128, 86, 232);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffd27a, emissiveMap: tex, emissiveIntensity: 0.36, roughness: 0.35, metalness: 0.45 });
  const g = new THREE.Group();
  box(g, [0.34, 0.16, 0.02], [0, 0, 0], A.brassGold);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.135), mat);
  face.position.z = 0.012;
  g.add(face);
  return g;
}

/* ============================================================================
 * 2. BOTANICAL CURVED-FROND ARECA PALM & GOLD ENTRANCE VASE (ZERO CONE SPIKES!)
 * ========================================================================== */

function createCurvedPalmFrondGeo(width = 0.56, length = 1.25) {
  const geo = new THREE.PlaneGeometry(width, length, 2, 7);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = (y + length * 0.5) / length;
    const archZ = Math.pow(t, 1.55) * (length * 0.58);
    const archY = Math.sin(t * Math.PI * 0.74) * (length * 0.92);
    const vFold = -Math.abs(x) * 0.18;
    pos.setXYZ(i, x, archY, archZ + vFold);
  }
  geo.computeVertexNormals();
  return geo;
}

let _sharedFrondGeo = null;
let _sharedPampasGeo = null;

function createDiamondFacetedAmphoraGeo() {
  // Exact Slider 0 sculpted geometric faceted metallic-gold ceramic amphora urn!
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.19, 0.06),
    new THREE.Vector2(0.14, 0.14),
    new THREE.Vector2(0.22, 0.36),
    new THREE.Vector2(0.28, 0.62),
    new THREE.Vector2(0.32, 0.86),
    new THREE.Vector2(0.26, 1.06),
    new THREE.Vector2(0.15, 1.16),
    new THREE.Vector2(0.19, 1.28),
    new THREE.Vector2(0.15, 1.28),
    new THREE.Vector2(0.12, 1.14),
  ];
  const geo = new THREE.LatheGeometry(pts, 10);
  // Subtle diamond facet relief on alternating vertical rings so metallic champagne gold catches specular facets!
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y > 0.25 && y < 1.08) {
      const ang = Math.atan2(z, x);
      const ringIdx = Math.round(y * 8);
      const bump = 1.0 + 0.055 * Math.sin(ang * 5 + ringIdx * Math.PI * 0.5);
      pos.setXYZ(i, x * bump, y, z * bump);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export function createLushArecaPalm(A, { potHeight = 0.56, scale = 1.0, goldVase = false } = {}) {
  const g = new THREE.Group();
  if (goldVase) {
    // Sleek smooth high-segment turned champagne-gold architectural amphora urn + marble plinth
    const amphPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.22, 0.0),
      new THREE.Vector2(0.20, 0.08),
      new THREE.Vector2(0.14, 0.22),
      new THREE.Vector2(0.30, 0.62),
      new THREE.Vector2(0.32, 0.82),
      new THREE.Vector2(0.17, 1.04),
      new THREE.Vector2(0.22, 1.18),
      new THREE.Vector2(0.19, 1.20),
    ];
    g.add(new THREE.Mesh(new THREE.LatheGeometry(amphPts, 28), A.facetedGoldUrnMat || A.brassGold));
    cylinder(g, 0.26, 0.28, 0.05, [0, 0.025, 0], A.creamMarbleFloor, 24);
    for (const [ry, rr] of [[0.62, 0.304], [1.04, 0.175], [1.18, 0.224]]) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.011, 8, 28), A.brassGold);
      collar.rotation.x = Math.PI * 0.5;
      collar.position.y = ry;
      g.add(collar);
    }
    if (!_sharedFrondGeo) _sharedFrondGeo = createCurvedPalmFrondGeo(0.58, 1.25);
    if (!_sharedPampasGeo) _sharedPampasGeo = createCurvedPalmFrondGeo(0.42, 1.15);
    // Lush dark green palm & tropical foliage collar spilling over amphora rim (exact Slider 0!)
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const blade = new THREE.Mesh(_sharedFrondGeo, A.palmFrondMat);
      blade.scale.set(0.62, 0.68 + (i % 2) * 0.16, 0.62);
      blade.position.set(0, 1.18, 0);
      blade.rotation.y = a;
      blade.rotation.x = 0.24 + (i % 2) * 0.14;
      g.add(blade);
    }
    // Tall dramatic feathery cream-white pampas grass plumes arching gracefully upward (exact Slider 0!)
    for (let p = 0; p < 12; p++) {
      const a = (p / 12) * Math.PI * 2 + 0.18;
      const plume = new THREE.Mesh(_sharedPampasGeo, A.pampasPlumeMat || A.palmFrondMat);
      const tall = 0.84 + (p % 3) * 0.18;
      plume.scale.set(0.78, tall, 0.78);
      plume.position.set(Math.cos(a) * 0.04, 1.20, Math.sin(a) * 0.04);
      plume.rotation.y = a;
      plume.rotation.x = -0.14 + (p % 3) * 0.12;
      g.add(plume);
    }
  } else {
    const potPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.26, 0.0),
      new THREE.Vector2(0.34, potHeight * 0.65),
      new THREE.Vector2(0.36, potHeight),
      new THREE.Vector2(0.32, potHeight),
    ];
    g.add(new THREE.Mesh(new THREE.LatheGeometry(potPts, 14), A.wallTaupeWarm));
    cylinder(g, 0.31, 0.31, 0.04, [0, potHeight - 0.03, 0], A.darkWalnut, 12);
    if (!_sharedFrondGeo) _sharedFrondGeo = createCurvedPalmFrondGeo(0.58, 1.25);
    for (let f = 0; f < 10; f++) {
      const a = (f / 10) * Math.PI * 2 + (f % 2) * 0.28;
      const tier = f % 3;
      const frond = new THREE.Mesh(_sharedFrondGeo, A.palmFrondMat);
      const s = 0.78 + tier * 0.18;
      frond.scale.set(s, s * 1.10, s);
      frond.position.set(Math.cos(a) * 0.05, potHeight - 0.02, Math.sin(a) * 0.05);
      frond.rotation.y = a;
      frond.rotation.x = 0.05 + tier * 0.12;
      g.add(frond);
    }
  }
  addContactShadow(g, 1.1, 1.1, 0, 0, 0, A);
  g.scale.setScalar(scale);
  return g;
}

/* ============================================================================
 * 3. LOBBY SIGNATURE HERO PIECES (Sparkling Crystal Column, Edison Chandelier,
 *    Chesterfield, Wingback Nook, Circular Lattice Screen, Console Sculpture)
 * ========================================================================== */

export function createHourglassCrystalColumn(A, height = 3.62) {
  const g = new THREE.Group();
  addContactShadow(g, 2.5, 2.5, 0, 0, 0, A);
  cylinder(g, 0.74, 0.78, 0.12, [0, 0.06, 0], A.creamMarbleFloor, 20);
  cylinder(g, 0.64, 0.66, 0.06, [0, 0.15, 0], A.brassGold, 20);
  const pts = [];
  const segs = 18;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = 0.18 + t * (height - 0.30);
    const r = 0.28 + 0.31 * Math.pow(Math.abs(t - 0.54) * 2.0, 1.55);
    pts.push(new THREE.Vector2(r, y));
  }
  g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 36), A.crystalBeadMat));
  // Soft warm golden ring uplight at floor plinth & ceiling crown
  const baseGlow = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.014, 8, 32), A.warmCove);
  baseGlow.rotation.x = Math.PI * 0.5;
  baseGlow.position.y = 0.185;
  g.add(baseGlow);
  const topGlow = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.014, 8, 32), A.warmCove);
  topGlow.rotation.x = Math.PI * 0.5;
  topGlow.position.y = height - 0.105;
  g.add(topGlow);
  for (const t of [0.06, 0.32, 0.54, 0.76, 0.94]) {
    const y = 0.18 + t * (height - 0.30);
    const r = 0.286 + 0.31 * Math.pow(Math.abs(t - 0.54) * 2.0, 1.55);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.013, 8, 32), A.brassGold);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = y;
    g.add(ring);
  }
  cylinder(g, 0.62, 0.58, 0.10, [0, height - 0.05, 0], A.brassGold, 20);

  const R = 1.28;
  const posts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    const px = Math.cos(a) * R;
    const pz = Math.sin(a) * R;
    posts.push([px, pz]);
    cylinder(g, 0.14, 0.15, 0.04, [px, 0.02, pz], A.brassGold, 10);
    cylinder(g, 0.022, 0.024, 0.84, [px, 0.44, pz], A.brassGold, 8);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), A.brassGold);
    finial.position.set(px, 0.88, pz);
    g.add(finial);
  }
  for (let i = 0; i < 6; i++) {
    const [x0, z0] = posts[i];
    const [x1, z1] = posts[(i + 1) % 6];
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    rodBetween(g, [x0, 0.78, z0], [mx, 0.60, mz], 0.022, A.crimsonVelvet, 6);
    rodBetween(g, [mx, 0.60, mz], [x1, 0.78, z1], 0.022, A.crimsonVelvet, 6);
  }
  return g;
}

export function createEdisonRingChandelier(A, radius = 0.85, drop = 0.68) {
  const g = new THREE.Group();
  // Stepped brushed antique-gold & dark-bronze architectural ceiling medallion canopy
  cylinder(g, 0.18, 0.15, 0.04, [0, -0.02, 0], A.brassGold, 20);
  cylinder(g, 0.11, 0.09, 0.05, [0, -0.05, 0], A.bronzeMetal, 16);
  cylinder(g, 0.016, 0.016, drop + 0.14, [0, -(drop + 0.14) * 0.5, 0], A.brassGold, 10);
  // Outer 2-band wrought-bronze & gleaming brass main ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.026, 10, 36), A.bronzeMetal);
  ring.rotation.x = Math.PI * 0.5;
  ring.position.y = -drop;
  g.add(ring);
  const ringGold = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.025, 0.011, 8, 36), A.brassGold);
  ringGold.rotation.x = Math.PI * 0.5;
  ringGold.position.y = -drop + 0.018;
  g.add(ringGold);
  // Subtle lower concentric inner antique-gold halo tier (5-star 2-tier chandelier silhouette!)
  const rIn = radius * 0.54;
  const ringIn = new THREE.Mesh(new THREE.TorusGeometry(rIn, 0.017, 8, 28), A.brassGold);
  ringIn.rotation.x = Math.PI * 0.5;
  ringIn.position.y = -drop - 0.16;
  g.add(ringIn);
  const glowIn = new THREE.Mesh(new THREE.TorusGeometry(rIn - 0.012, 0.008, 6, 28), A.warmCove);
  glowIn.rotation.x = Math.PI * 0.5;
  glowIn.position.y = -drop - 0.175;
  g.add(glowIn);
  // Center finial pendant
  cylinder(g, 0.045, 0.022, 0.09, [0, -drop - 0.19, 0], A.brassGold, 12);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    rodBetween(g, [0, -0.07, 0], [Math.cos(a) * radius, -drop, Math.sin(a) * radius], 0.007, A.brassGold, 5);
    rodBetween(g, [Math.cos(a) * rIn, -drop - 0.16, Math.sin(a) * rIn], [0, -drop - 0.16, 0], 0.007, A.brassGold, 5);
  }
  // 12 warm glowing alabaster candle-globes (8 outer + 4 inner tier)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bx = Math.cos(a) * radius;
    const bz = Math.sin(a) * radius;
    cylinder(g, 0.026, 0.020, 0.09, [bx, -drop + 0.055, bz], A.brassGold, 8);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 8), A.edisonBulb);
    bulb.position.set(bx, -drop + 0.14, bz);
    g.add(bulb);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const bx = Math.cos(a) * rIn;
    const bz = Math.sin(a) * rIn;
    cylinder(g, 0.020, 0.016, 0.07, [bx, -drop - 0.11, bz], A.brassGold, 8);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), A.edisonBulb);
    bulb.position.set(bx, -drop - 0.04, bz);
    g.add(bulb);
  }
  return g;
}

/**
 * 3-Tier Cascading Crystal & Brushed Antique-Gold Grand Ballroom / Presidential Chandelier!
 */
export function createGrandBallroomChandelier(A, radius = 1.05, drop = 0.56) {
  const g = new THREE.Group();
  // Recessed bronze & brass ceiling canopy plate
  cylinder(g, radius * 0.96, radius * 1.02, 0.05, [0, -0.025, 0], A.brassGold, 32);
  cylinder(g, radius * 0.90, radius * 0.90, 0.06, [0, -0.032, 0], A.warmCove, 32);
  // 3 concentric cascading stepped antique-gold crown rings + sparkling crystal curtain drums!
  const tiers = [
    { r: radius * 0.94, y: -drop * 0.34, h: 0.16, bulbs: 12 },
    { r: radius * 0.64, y: -drop * 0.68, h: 0.15, bulbs: 8 },
    { r: radius * 0.34, y: -drop * 0.96, h: 0.12, bulbs: 0 },
  ];
  for (const t of tiers) {
    const rimTop = new THREE.Mesh(new THREE.TorusGeometry(t.r, 0.018, 8, 32), A.brassGold);
    rimTop.rotation.x = Math.PI * 0.5;
    rimTop.position.y = t.y + t.h * 0.5;
    g.add(rimTop);
    const rimBot = new THREE.Mesh(new THREE.TorusGeometry(t.r, 0.014, 8, 32), A.brassGold);
    rimBot.rotation.x = Math.PI * 0.5;
    rimBot.position.y = t.y - t.h * 0.5;
    g.add(rimBot);
    // Faceted luminous crystal prism drum
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(t.r - 0.01, t.r - 0.015, t.h, 28, 1, true), A.crystalBeadMat || A.crystalGlow);
    drum.position.y = t.y;
    g.add(drum);
    for (let i = 0; i < t.bulbs; i++) {
      const a = (i / t.bulbs) * Math.PI * 2;
      const dropRod = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), A.edisonBulb);
      dropRod.scale.set(0.65, 1.85, 0.65);
      dropRod.position.set(Math.cos(a) * t.r, t.y - t.h * 0.5 - 0.045, Math.sin(a) * t.r);
      g.add(dropRod);
    }
  }
  // Center luminous alabaster & crystal drop finial
  const fin = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 1), A.crystalGlow);
  fin.scale.set(0.85, 1.45, 0.85);
  fin.position.y = -drop - 0.10;
  g.add(fin);
  return g;
}

/**
 * Boutique 5-Star Guest Suite Brushed-Gold & Warm Alabaster Drum Ceiling Light
 */
export function createLuxuryDrumPendant(A, radius = 0.40) {
  const g = new THREE.Group();
  cylinder(g, 0.10, 0.09, 0.04, [0, -0.02, 0], A.brassGold, 16);
  cylinder(g, 0.014, 0.014, 0.16, [0, -0.09, 0], A.brassGold, 8);
  cylinder(g, radius, radius, 0.14, [0, -0.20, 0], A.warmCove, 24);
  for (const ry of [-0.13, -0.27]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.006, 0.012, 8, 24), A.brassGold);
    rim.rotation.x = Math.PI * 0.5;
    rim.position.y = ry;
    g.add(rim);
  }
  cylinder(g, 0.045, 0.045, 0.02, [0, -0.278, 0], A.brassGold, 12);
  return g;
}

export function createTuftedSofa(A, { length = 2.15, leatherMat = null } = {}) {
  const mat = leatherMat || A.espressoLeather;
  const g = new THREE.Group();
  addContactShadow(g, length + 0.34, 1.18, 0, 0, 0, A);
  for (const [lx, lz] of [
    [-length * 0.5 + 0.12, -0.32], [length * 0.5 - 0.12, -0.32],
    [-length * 0.5 + 0.12, 0.32], [length * 0.5 - 0.12, 0.32],
  ]) {
    cylinder(g, 0.032, 0.020, 0.10, [lx, 0.05, lz], A.darkWalnut, 10);
    cylinder(g, 0.023, 0.021, 0.032, [lx, 0.016, lz], A.brassGold, 10);
  }
  const base = createBeveledSlab(length - 0.06, 0.14, 0.84, 0.05, 0.018, mat);
  base.position.set(0, 0.17, 0);
  g.add(base);
  // Subtle recessed antique-gold plinth accent molding along lower apron
  box(g, [length - 0.10, 0.018, 0.855], [0, 0.105, 0], A.brassGold, { castShadow: false });

  const innerW = Math.max(0.54, length - 0.42);
  const cushions = Math.max(1, Math.round(innerW / 0.72));
  const cW = innerW / cushions - 0.025;
  for (let i = 0; i < cushions; i++) {
    const cx = -innerW * 0.5 + (i + 0.5) * (innerW / cushions);
    const seat = createBeveledSlab(cW, 0.20, 0.73, 0.075, 0.038, mat);
    seat.position.set(cx, 0.34, 0.05);
    g.add(seat);
  }
  const back = createBeveledSlab(length - 0.08, 0.74, 0.23, 0.08, 0.042, mat);
  back.position.set(0, 0.61, -0.31);
  g.add(back);
  // Smooth rounded top backrest bolster roll + brass tuft buttons across inner backrest
  const topRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, length - 0.16, 18), mat);
  topRoll.rotation.z = Math.PI * 0.5;
  topRoll.position.set(0, 0.94, -0.31);
  g.add(topRoll);
  const btnCount = Math.max(2, Math.round(innerW / 0.28));
  for (let b = 0; b < btnCount; b++) {
    const bx = -innerW * 0.40 + (btnCount === 1 ? 0 : (b / (btnCount - 1)) * innerW * 0.80);
    for (const by of [0.58, 0.76]) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.015, 7, 6), A.brassGold);
      btn.position.set(bx, by, -0.195);
      g.add(btn);
    }
  }
  // Plush accent bolster throw pillow on sofa / armchair corner
  const pillow = createPlumpPillow(0.32, 0.26, 0.11, A.ivoryLeather);
  pillow.position.set(-innerW * 0.32, 0.54, -0.11);
  pillow.rotation.set(-0.22, 0.35, 0.08);
  g.add(pillow);

  for (const side of [-1, 1]) {
    const ax = side * (length * 0.5 - 0.12);
    const arm = createBeveledSlab(0.22, 0.42, 0.82, 0.055, 0.025, mat);
    arm.position.set(ax, 0.42, 0);
    g.add(arm);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.84, 20), mat);
    roll.rotation.x = Math.PI * 0.5;
    roll.position.set(ax, 0.63, 0);
    g.add(roll);
    // Decorative brass nailhead trim medallion at front of each scroll arm
    const cap = cylinder(g, 0.068, 0.068, 0.012, [ax, 0.63, 0.422], A.brassGold, 16);
    cap.rotation.x = Math.PI * 0.5;
  }
  return g;
}

export function createWingbackChair(A, mat = null) {
  const upholstery = mat || A.royalBlueVelvet;
  const g = new THREE.Group();
  addContactShadow(g, 0.98, 0.96, 0, 0, 0, A);
  for (const [lx, lz] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]]) {
    cylinder(g, 0.026, 0.016, 0.24, [lx, 0.12, lz], A.darkWalnut, 6);
  }
  const seat = createBeveledSlab(0.68, 0.18, 0.66, 0.05, 0.025, upholstery);
  seat.position.set(0, 0.34, 0.02);
  g.add(seat);
  const back = createBeveledSlab(0.68, 0.92, 0.15, 0.06, 0.028, upholstery);
  back.position.set(0, 0.82, -0.27);
  g.add(back);
  for (const side of [-1, 1]) {
    box(g, [0.10, 0.34, 0.62], [side * 0.33, 0.50, 0.0], upholstery);
    box(g, [0.09, 0.52, 0.24], [side * 0.32, 0.96, -0.18], upholstery);
  }
  return g;
}

export function createCircularLatticeScreen(A, width = 2.6, height = 3.2) {
  const g = new THREE.Group();
  box(g, [width, 0.10, 0.10], [0, height - 0.05, 0], A.darkWalnut);
  box(g, [width, 0.10, 0.10], [0, 0.05, 0], A.darkWalnut);
  box(g, [0.10, height, 0.10], [-width * 0.5 + 0.05, height * 0.5, 0], A.darkWalnut);
  box(g, [0.10, height, 0.10], [width * 0.5 - 0.05, height * 0.5, 0], A.darkWalnut);
  const cols = Math.max(3, Math.round(width / 0.46));
  const rows = Math.max(5, Math.round(height / 0.46));
  const cw = (width - 0.24) / cols;
  const rh = (height - 0.24) / rows;
  const r = Math.min(cw, rh) * 0.44;
  for (let ry = 0; ry < rows; ry++) {
    for (let cx = 0; cx < cols; cx++) {
      const px = -width * 0.5 + 0.12 + (cx + 0.5) * cw;
      const py = 0.12 + (ry + 0.5) * rh;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.024, 5, 11), A.bronzeMetal);
      ring.position.set(px, py, 0);
      g.add(ring);
    }
  }
  return g;
}

export function createLobbySculptureConsole(A) {
  const g = new THREE.Group();
  addContactShadow(g, 1.5, 0.72, 0, 0, 0, A);
  for (const [lx, lz] of [[-0.58, -0.22], [0.58, -0.22], [-0.58, 0.22], [0.58, 0.22]]) {
    cylinder(g, 0.02, 0.02, 0.82, [lx, 0.41, lz], A.chrome, 6);
  }
  box(g, [1.28, 0.045, 0.52], [0, 0.83, 0], A.darkGlass);
  for (const [ox, sc, ry] of [[-0.22, 0.26, 0.35], [0.22, 0.21, -0.30]]) {
    box(g, [0.20, 0.04, 0.14], [ox, 0.87, 0], A.blackGranite);
    const orb = new THREE.Mesh(new THREE.TorusGeometry(sc, 0.052, 7, 16), A.brassGold);
    orb.scale.set(0.75, 1.15, 0.85);
    orb.position.set(ox, 0.89 + sc * 1.15, 0);
    orb.rotation.y = ry;
    g.add(orb);
  }
  return g;
}

/* ============================================================================
 * 4. THE AVENUE RESTAURANT, BISTRO-C & GRAND BALLROOM FURNITURE
 * ========================================================================== */

let _curvedChairBackGeo = null;
function getCurvedDiningBackGeo() {
  if (_curvedChairBackGeo) return _curvedChairBackGeo;
  // Smoothly curved, slightly tapered open-ended ergonomic upholstered hotel chair backrest (ZERO flat rectangle!)
  const geo = new THREE.CylinderGeometry(0.245, 0.275, 0.50, 16, 4, true, Math.PI * 0.62, Math.PI * 0.76);
  geo.scale(1.06, 1.0, 0.82);
  _curvedChairBackGeo = geo;
  return geo;
}

export function createAvenueDiningChair(A, fabricMat = null, legMat = null) {
  const fab = fabricMat || A.beigeVelvet;
  if (fab && fab.side !== THREE.DoubleSide) fab.side = THREE.DoubleSide;
  const leg = legMat || A.darkWalnut;
  const g = new THREE.Group();
  // 4 Gracefully splayed, tapered luxury wooden legs with brass foot tips!
  for (const [lx, lz, rx, rz] of [
    [-0.18, -0.18, 0.07, -0.06],
    [0.18, -0.18, 0.07, 0.06],
    [-0.18, 0.18, -0.06, -0.06],
    [0.18, 0.18, -0.06, 0.06],
  ]) {
    const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.013, 0.44, 8), leg);
    lg.position.set(lx, 0.22, lz);
    lg.rotation.set(rx, 0, rz);
    g.add(lg);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.013, 0.04, 8), A.brassGold);
    tip.position.set(lx * 1.06, 0.02, lz * 1.06);
    g.add(tip);
  }
  // Plush rounded beveled upholstered seat cushion
  const seat = createBeveledSlab(0.48, 0.105, 0.48, 0.09, 0.028, fab);
  seat.position.set(0, 0.465, 0.01);
  g.add(seat);
  // Sculpted curved ergonomic wraparound backrest shell (double-sided outer + inner upholstered curve!)
  const backOuter = new THREE.Mesh(getCurvedDiningBackGeo(), fab);
  backOuter.position.set(0, 0.73, 0.01);
  backOuter.rotation.x = -0.09;
  g.add(backOuter);
  const backInner = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.235, 0.48, 14, 2, true, Math.PI * 0.64, Math.PI * 0.72), fab);
  backInner.scale.set(1.06, 1.0, 0.82);
  backInner.position.set(0, 0.73, 0.025);
  backInner.rotation.x = -0.09;
  g.add(backInner);
  // Soft rounded top crest bolster hugging the exact -Z backrest top curve!
  const crest = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.028, 8, 16, Math.PI * 0.72), fab);
  crest.rotation.x = Math.PI * 0.5;
  crest.rotation.z = Math.PI * 1.14;
  crest.scale.set(1.06, 0.82, 1.0);
  crest.position.set(0, 0.965, 0.01);
  g.add(crest);
  return g;
}

export function createAvenueDiningSet(A) {
  const g = new THREE.Group();
  addContactShadow(g, 2.25, 2.25, 0, 0, 0, A);
  box(g, [0.58, 0.03, 0.58], [0, 0.015, 0], A.brassGold);
  box(g, [0.52, 0.04, 0.52], [0, 0.042, 0], A.blackMetal);
  cylinder(g, 0.068, 0.088, 0.68, [0, 0.38, 0], A.blackMetal, 12);
  box(g, [1.29, 0.022, 1.29], [0, 0.742, 0], A.brassGold);
  const top = createBeveledSlab(1.26, 0.05, 1.26, 0.04, 0.012, A.creamMarbleFloor);
  top.position.set(0, 0.75, 0);
  g.add(top);

  for (const [px, pz, ry] of [[-0.38, 0, Math.PI * 0.5], [0.38, 0, -Math.PI * 0.5], [0, -0.38, 0], [0, 0.38, Math.PI]]) {
    cylinder(g, 0.125, 0.10, 0.010, [px, 0.779, pz], A.brassGold, 12);
    cylinder(g, 0.105, 0.08, 0.015, [px, 0.788, pz], A.porcelain, 12);
    const nap = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.14, 4), A.tealNapkin);
    nap.position.set(px, 0.86, pz);
    nap.rotation.y = ry;
    g.add(nap);
    cylinder(g, 0.026, 0.016, 0.11, [px * 0.72 + (pz === 0 ? 0 : 0.13), 0.835, pz * 0.72 + (px === 0 ? 0 : 0.13)], A.clearGlass, 8);
  }
  // Signature warm glowing cordless brushed-brass fine-dining table lamp!
  cylinder(g, 0.045, 0.052, 0.018, [0, 0.784, 0], A.brassGold, 12);
  cylinder(g, 0.010, 0.012, 0.14, [0, 0.86, 0], A.brassGold, 8);
  cylinder(g, 0.056, 0.072, 0.068, [0, 0.945, 0], A.brassGold, 14);
  cylinder(g, 0.044, 0.048, 0.036, [0, 0.915, 0], A.edisonBulb, 12);

  for (const [cx, cz, ry] of [
    [-0.78, 0, Math.PI * 0.5],
    [0.78, 0, -Math.PI * 0.5],
    [0, -0.78, 0],
    [0, 0.78, Math.PI],
  ]) {
    const ch = createAvenueDiningChair(A);
    ch.position.set(cx, 0, cz);
    ch.rotation.y = ry;
    g.add(ch);
  }
  return g;
}

export function createBuffetStation(A, length = 4.6) {
  const g = new THREE.Group();
  addContactShadow(g, length + 0.5, 1.45, 0, 0, 0, A);
  box(g, [length, 0.88, 0.92], [0, 0.44, 0], A.darkWalnut);
  box(g, [length + 0.08, 0.06, 0.98], [0, 0.91, 0], A.blackGranite);
  const count = Math.max(3, Math.floor(length / 1.05));
  for (let i = 0; i < count; i++) {
    const cx = -length * 0.5 + 0.55 + i * ((length - 1.1) / Math.max(1, count - 1));
    box(g, [0.56, 0.14, 0.42], [cx, 1.01, -0.06], A.chrome);
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.52, 10, 1, false, 0, Math.PI), A.chrome);
    dome.rotation.z = Math.PI * 0.5;
    dome.position.set(cx, 1.08, -0.06);
    g.add(dome);
    cylinder(g, 0.14, 0.08, 0.07, [cx, 0.975, 0.28], A.porcelain, 10);
  }
  for (const sx of [-length * 0.46, length * 0.46]) {
    cylinder(g, 0.02, 0.02, 0.65, [sx, 1.24, 0], A.chrome, 6);
  }
  box(g, [length - 0.1, 0.05, 0.22], [0, 1.56, 0], A.brassGold);
  box(g, [length - 0.2, 0.02, 0.12], [0, 1.525, 0], A.warmCove);
  return g;
}

let _pleatedBanquetClothGeo = null;
let _wineGobletGeo = null;

function getPleatedBanquetClothGeo() {
  if (_pleatedBanquetClothGeo) return _pleatedBanquetClothGeo;
  // 64-segment custom vertex-sculpted draped royal-plum satin tablecloth with soft flaring hem folds!
  const geo = new THREE.CylinderGeometry(0.88, 0.98, 0.76, 64, 10, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.35 && y < 0.35) {
      const ang = Math.atan2(z, x);
      const drop = Math.max(0, (0.36 - y) / 0.74); // 0 at table edge, 1 at floor hem
      const pleat = (Math.sin(ang * 18) * 0.036 + Math.sin(ang * 7 + 0.8) * 0.018) * Math.pow(drop, 1.35);
      const scaleR = (r + pleat) / r;
      pos.setXYZ(i, x * scaleR, y, z * scaleR);
    }
  }
  geo.computeVertexNormals();
  _pleatedBanquetClothGeo = geo;
  return geo;
}

function getCrystalGobletGeo() {
  if (_wineGobletGeo) return _wineGobletGeo;
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.026, 0.0),
    new THREE.Vector2(0.004, 0.012),
    new THREE.Vector2(0.004, 0.072),
    new THREE.Vector2(0.024, 0.094),
    new THREE.Vector2(0.028, 0.132),
    new THREE.Vector2(0.022, 0.148),
  ];
  _wineGobletGeo = new THREE.LatheGeometry(pts, 10);
  return _wineGobletGeo;
}

export function createBallroomBanquetSet(A) {
  const g = new THREE.Group();
  addContactShadow(g, 2.95, 2.95, 0, 0, 0, A);
  const cloth = new THREE.Mesh(getPleatedBanquetClothGeo(), A.plumCloth);
  cloth.position.set(0, 0.38, 0);
  g.add(cloth);
  // Slender sculpted white porcelain gladiolus vase + lush tiered white blossom stems (exact Ballroom 1!)
  const vasePts = [
    new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.048, 0.0),
    new THREE.Vector2(0.056, 0.09), new THREE.Vector2(0.032, 0.22), new THREE.Vector2(0.042, 0.28),
  ];
  const vase = new THREE.Mesh(new THREE.LatheGeometry(vasePts, 12), A.porcelain);
  vase.position.set(0, 0.76, 0);
  g.add(vase);
  for (let f = 0; f < 5; f++) {
    const a = (f / 5) * Math.PI * 2;
    const h = 1.18 + (f % 2) * 0.14;
    const tx = Math.cos(a) * 0.10;
    const tz = Math.sin(a) * 0.10;
    rodBetween(g, [0, 1.00, 0], [tx, h, tz], 0.005, A.foliageBright, 5);
    for (let b = 0; b < 3; b++) {
      const bt = 0.45 + b * 0.26;
      const petal = new THREE.Mesh(new THREE.ConeGeometry(0.034 - b * 0.006, 0.055, 7), A.porcelain);
      petal.position.set(tx * bt, 1.00 + (h - 1.00) * bt, tz * bt);
      petal.rotation.set(0.45 * Math.sin(a), a, -0.45 * Math.cos(a));
      g.add(petal);
    }
  }

  // Gold rim base under vase + 2 glowing warm brass votive tea-light candle lanterns flanking floral centerpiece!
  cylinder(g, 0.17, 0.18, 0.012, [0, 0.762, 0], A.brassGold, 18);
  for (const ca of [-1, 1]) {
    cylinder(g, 0.032, 0.036, 0.014, [ca * 0.14, 0.770, 0.02], A.brassGold, 10);
    cylinder(g, 0.026, 0.026, 0.064, [ca * 0.14, 0.808, 0.02], A.edisonBulb, 10);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    // Scalloped antique-gold charger plate + porcelain dinner plate + folded ivory-gold satin napkin + crystal goblets!
    cylinder(g, 0.148, 0.140, 0.008, [ca * 0.62, 0.764, sa * 0.62], A.brassGold, 16);
    cylinder(g, 0.110, 0.085, 0.013, [ca * 0.62, 0.774, sa * 0.62], A.porcelain, 14);
    const nap = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.095, 4), A.ivoryLeather);
    nap.position.set(ca * 0.62, 0.826, sa * 0.62);
    g.add(nap);
    const gob = new THREE.Mesh(getCrystalGobletGeo(), A.clearGlass);
    gob.position.set(ca * 0.56 - sa * 0.15, 0.765, sa * 0.56 + ca * 0.15);
    g.add(gob);
    const gob2 = new THREE.Mesh(getCrystalGobletGeo(), A.clearGlass);
    gob2.scale.setScalar(0.84);
    gob2.position.set(ca * 0.52 - sa * 0.22, 0.765, sa * 0.52 + ca * 0.22);
    g.add(gob2);

    const ch = createAvenueDiningChair(A, A.crimsonVelvet, A.brassGold);
    ch.position.set(ca * 1.18, 0, sa * 1.18);
    ch.rotation.y = Math.atan2(-ca, -sa);
    // Sleek tailored antique-gold gala buckle & ribbon clasp flush on outer rear backrest (zero front clipping!)
    box(ch, [0.24, 0.048, 0.018], [0, 0.72, -0.255], A.brassGold, { castShadow: false });
    cylinder(ch, 0.032, 0.032, 0.022, [0, 0.72, -0.264], A.brassGold, 10).rotation.x = Math.PI * 0.5;
    g.add(ch);
  }
  return g;
}

export function createSwivelOfficeChair(A, leatherMat = null) {
  const mat = leatherMat || A.blackLeather;
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = box(g, [0.26, 0.025, 0.03], [Math.cos(a) * 0.13, 0.05, Math.sin(a) * 0.13], A.chrome);
    leg.rotation.y = -a;
  }
  cylinder(g, 0.024, 0.028, 0.38, [0, 0.24, 0], A.chrome, 8);
  const seat = createBeveledSlab(0.48, 0.08, 0.48, 0.06, 0.02, mat);
  seat.position.set(0, 0.46, 0);
  g.add(seat);
  const back = createBeveledSlab(0.46, 0.64, 0.08, 0.06, 0.02, mat);
  back.position.set(0, 0.80, -0.21);
  back.rotation.x = -0.10;
  g.add(back);
  for (const side of [-1, 1]) box(g, [0.04, 0.20, 0.32], [side * 0.25, 0.58, -0.04], A.chrome);
  return g;
}

export function createConferenceWaveArt(A, length = 10.8) {
  const g = new THREE.Group();
  for (let ribbon = 0; ribbon < 2; ribbon++) {
    const pts = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const z = (t - 0.5) * length;
      const y = (ribbon === 0 ? 0.35 : -0.28) + Math.sin(t * Math.PI * 3.0 + ribbon * 1.6) * 0.38;
      pts.push(new THREE.Vector3(0, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.085, 8, false), A.porcelain);
    tube.scale.set(0.45, 1.45, 1.0);
    g.add(tube);
  }
  return g;
}

/* ============================================================================
 * 5. GUEST ROOM & SUITE BESPOKE ASSEMBLIES (Headboards + Tripo-ready Bed Base!)
 * ========================================================================== */

/**
 * Builds the bespoke architectural Headboard, Nightstands, Sconces, Foot Bench
 * AND optionally the procedural bed platform (when `bedOnlyHeadboard: false`, or kept as
 * fallback while Tripo 3D `castle_luxury_bed_king.glb` loads!).
 */
export function createCastleSalamBed(A, {
  width = 1.90,
  length = 2.10,
  style = 'oakChannel',
  withNightstands = true,
  withFootBench = false,
  skipBedBody = false,
} = {}) {
  const g = new THREE.Group();
  const isHeritage = style === 'heritage';
  const isPres = style === 'presidential';
  const isGrid = style === 'ivoryGrid';
  const frameMat = (isPres || isGrid || isHeritage) ? A.darkWalnut : A.warmOak;

  addContactShadow(g, width + 0.55, length + 0.55, 0, 0, 0, A);

  if (!skipBedBody) {
    const bedBody = new THREE.Group();
    bedBody.name = 'proceduralBedFallback';
    const frameBase = createBeveledSlab(width + 0.12, 0.24, length + 0.08, 0.03, 0.012, frameMat);
    frameBase.position.set(0, 0.16, 0);
    bedBody.add(frameBase);

    const mattress = createBeveledSlab(width, 0.24, length - 0.06, 0.06, 0.03, A.quiltLinen);
    mattress.position.set(0, 0.38, 0.02);
    bedBody.add(mattress);

    const duvetMat = isHeritage ? A.pinkBedspread : A.quiltLinen;
    const duvet = createBeveledSlab(width + 0.06, 0.075, length * 0.74, 0.05, 0.025, duvetMat);
    duvet.position.set(0, 0.52, length * 0.13);
    bedBody.add(duvet);

    if (!isHeritage && !isPres) {
      const runner = createBeveledSlab(width + 0.09, 0.022, 0.50, 0.02, 0.006, A.taupeRunner);
      runner.position.set(0, 0.562, length * 0.32);
      bedBody.add(runner);
      box(bedBody, [0.022, 0.24, 0.48], [width * 0.5 + 0.04, 0.44, length * 0.32], A.taupeRunner);
      box(bedBody, [0.022, 0.24, 0.48], [-width * 0.5 - 0.04, 0.44, length * 0.32], A.taupeRunner);
    }

    const pCount = width >= 1.55 ? 2 : 1;
    const pXs = pCount === 2 ? [-width * 0.24, width * 0.24] : [0];
    for (const px of pXs) {
      const p1 = createPlumpPillow(0.66, 0.16, 0.40, A.quiltLinen);
      p1.position.set(px, 0.57, -length * 0.5 + 0.34);
      p1.rotation.x = 0.24;
      bedBody.add(p1);
      if (isGrid || isPres) {
        const p2 = createPlumpPillow(0.56, 0.13, 0.32, A.ivoryLeather);
        p2.position.set(px, 0.55, -length * 0.5 + 0.54);
        p2.rotation.x = 0.40;
        bedBody.add(p2);
      }
    }
    g.add(bedBody);
  }

  const hbZ = -length * 0.5 - 0.06;
  const hbW = width + (withNightstands ? 0.95 : 0.22);
  if (style === 'slat') {
    box(g, [width + 0.16, 1.15, 0.09], [0, 0.62, hbZ], A.espressoLeather);
    for (let s = 0; s < 5; s++) box(g, [width + 0.12, 0.14, 0.03], [0, 0.42 + s * 0.17, hbZ + 0.055], A.taupeRunner);
    const oval = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.016, 6, 14), A.warmCove);
    oval.scale.set(0.65, 1.35, 1.0);
    oval.position.set(width * 0.5 + 0.34, 1.24, hbZ + 0.04);
    g.add(oval);
  } else if (style === 'oakChannel') {
    box(g, [hbW, 1.38, 0.10], [0, 0.72, hbZ], A.warmOak);
    box(g, [hbW - 0.12, 0.04, 0.04], [0, 1.43, hbZ + 0.02], A.warmCove);
    const cols = Math.max(4, Math.round(width / 0.32));
    const cw = (width + 0.08) / cols;
    for (let c = 0; c < cols; c++) {
      const cx = -(width + 0.08) * 0.5 + (c + 0.5) * cw;
      const pad = createBeveledSlab(cw - 0.025, 0.86, 0.06, 0.02, 0.012, A.espressoLeather);
      pad.position.set(cx, 0.88, hbZ + 0.065);
      g.add(pad);
    }
  } else if (isGrid || isPres) {
    const padMat = isPres ? A.caramelLeather : A.ivoryLeather;
    const totalH = isPres ? 2.45 : 2.25;
    const frameW = Math.max(hbW + 0.35, width + 1.25);
    box(g, [frameW, totalH, 0.14], [0, totalH * 0.5, hbZ - 0.02], A.darkWalnut);
    box(g, [frameW, 0.10, 0.28], [0, totalH - 0.05, hbZ + 0.08], A.darkWalnut);
    for (const lx of [-width * 0.35, 0, width * 0.35]) {
      cylinder(g, 0.05, 0.05, 0.02, [lx, totalH - 0.105, hbZ + 0.14], A.edisonBulb, 8);
    }
    const cols = isPres ? 4 : 3;
    const rows = 3;
    const gw = (width + 0.18) / cols;
    const gh = (totalH - 0.80) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = -(width + 0.18) * 0.5 + (c + 0.5) * gw;
        const py = 0.62 + (r + 0.5) * gh;
        const tile = createBeveledSlab(gw - 0.035, gh - 0.035, 0.065, 0.025, 0.015, padMat);
        tile.position.set(px, py, hbZ + 0.075);
        g.add(tile);
      }
    }
    for (const side of [-1, 1]) {
      const sx = side * (width * 0.5 + 0.38);
      box(g, [0.09, 0.34, 0.06], [sx, 1.38, hbZ + 0.07], A.crystalGlow);
      box(g, [0.11, 0.04, 0.07], [sx, 1.20, hbZ + 0.07], A.chrome);
    }
  } else {
    box(g, [width + 0.24, 1.18, 0.10], [0, 0.62, hbZ], A.darkWalnut);
  }

  if (withNightstands) {
    for (const side of [-1, 1]) {
      const nx = side * (width * 0.5 + 0.36);
      const nz = -length * 0.5 + 0.24;
      box(g, [0.46, 0.46, 0.44], [nx, 0.23, nz], frameMat);
      box(g, [0.40, 0.15, 0.02], [nx, 0.34, nz + 0.225], A.brassGold);
      if (side === 1) box(g, [0.16, 0.05, 0.18], [nx, 0.49, nz], A.ivoryLeather);
      else box(g, [0.18, 0.07, 0.11], [nx, 0.495, nz], A.beigeVelvet);
    }
  }

  if (withFootBench) {
    const fz = length * 0.5 + 0.38;
    for (const bx of [-width * 0.34, width * 0.34]) box(g, [0.06, 0.36, 0.36], [bx, 0.18, fz], A.darkWalnut);
    const pad = createBeveledSlab(width * 0.78, 0.14, 0.44, 0.04, 0.02, A.ivoryLeather);
    pad.position.set(0, 0.42, fz);
    g.add(pad);
  }
  return g;
}

export function createArchingFloorLamp(A) {
  const g = new THREE.Group();
  cylinder(g, 0.20, 0.22, 0.05, [0, 0.025, 0], A.chrome, 14);
  const lowerPts = [];
  const upperPts = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const x = Math.pow(t, 1.35) * 1.32;
    const y = 0.05 + Math.sin(t * Math.PI * 0.72) * 2.22;
    const v = new THREE.Vector3(x, y, 0);
    if (i <= 9) lowerPts.push(v);
    if (i >= 9) upperPts.push(v);
  }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lowerPts), 14, 0.015, 8, false), A.chrome));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(upperPts), 16, 0.019, 8, false), A.warmCove));
  return g;
}

export function createCastleWorkDesk(A, { darkWood = false, tanChair = false } = {}) {
  const g = new THREE.Group();
  addContactShadow(g, 1.75, 1.25, 0, 0, 0.18, A);
  const topMat = darkWood ? A.darkWalnut : A.warmOak;
  const top = createBeveledSlab(1.48, 0.05, 0.68, 0.24, 0.012, topMat);
  top.position.set(0, 0.74, 0);
  g.add(top);
  for (const [lx, lz] of [[-0.56, -0.22], [0.56, -0.22], [-0.56, 0.22], [0.56, 0.22]]) {
    cylinder(g, 0.022, 0.020, 0.72, [lx, 0.36, lz], A.chrome, 8);
  }
  cylinder(g, 0.06, 0.07, 0.025, [0.46, 0.78, -0.16], A.chrome, 8);
  rodBetween(g, [0.46, 0.79, -0.16], [0.52, 1.08, -0.14], 0.012, A.chrome, 5);
  rodBetween(g, [0.52, 1.08, -0.14], [0.36, 1.16, -0.06], 0.016, A.warmCove, 5);
  box(g, [0.32, 0.014, 0.22], [0.02, 0.775, 0.04], A.ivoryLeather);
  box(g, [0.18, 0.08, 0.11], [-0.42, 0.80, -0.12], A.beigeVelvet);

  const ch = createSwivelOfficeChair(A, tanChair ? A.caramelLeather : A.blackLeather);
  ch.position.set(0.0, 0, 0.62);
  ch.rotation.y = Math.PI;
  g.add(ch);
  return g;
}

export function createCastleTVAndMinibar(A, { withTeaStation = true } = {}) {
  const g = new THREE.Group();
  box(g, [1.24, 0.72, 0.045], [0, 1.56, 0.03], A.blackMetal);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.65), A.tvScreenMat);
  scr.position.set(0, 1.56, 0.056);
  g.add(scr);

  box(g, [1.55, 0.74, 0.48], [0, 0.37, 0.26], A.darkWalnut);
  box(g, [1.59, 0.04, 0.52], [0, 0.76, 0.26], A.warmOak);
  box(g, [0.52, 0.66, 0.46], [0.46, 0.35, 0.28], A.blackMetal);
  box(g, [0.38, 0.24, 0.32], [-0.44, 0.50, 0.28], A.blackMetal);
  box(g, [0.12, 0.08, 0.02], [-0.36, 0.50, 0.45], A.chrome);

  if (withTeaStation) {
    box(g, [0.54, 0.02, 0.32], [-0.34, 0.79, 0.24], A.blackMetal);
    cylinder(g, 0.068, 0.082, 0.21, [-0.46, 0.90, 0.20], A.chrome, 10);
    cylinder(g, 0.036, 0.028, 0.07, [-0.22, 0.835, 0.28], A.porcelain, 8);
    cylinder(g, 0.036, 0.028, 0.07, [-0.12, 0.835, 0.28], A.porcelain, 8);
    cylinder(g, 0.032, 0.032, 0.20, [0.22, 0.88, 0.20], A.clearGlass, 8);
    cylinder(g, 0.032, 0.032, 0.20, [0.32, 0.88, 0.20], A.clearGlass, 8);
  }
  return g;
}

export function createWardrobe(A, darkWood = false) {
  const mat = darkWood ? A.darkWalnut : A.warmOak;
  const trim = darkWood ? A.brassGold : A.darkWalnut;
  const g = new THREE.Group();
  // Dark toe-kick plinth + stepped architectural crown cornice + subtle warm top reveal
  box(g, [1.14, 0.10, 0.54], [0, 0.05, -0.01], A.bronzeMetal);
  box(g, [1.20, 2.08, 0.58], [0, 1.14, 0], mat);
  box(g, [1.26, 0.075, 0.62], [0, 2.215, 0.01], trim);
  box(g, [1.24, 0.022, 0.60], [0, 2.26, 0.01], A.brassGold);
  // Twin framed inset shaker-panel doors w/ brushed antique-gold long architectural bar pulls!
  for (const dx of [-0.295, 0.295]) {
    box(g, [0.545, 2.00, 0.022], [dx, 1.14, 0.295], mat);
    // Raised shaker perimeter frame moldings around each door panel
    box(g, [0.46, 0.024, 0.016], [dx, 2.05, 0.308], A.brassGold);
    box(g, [0.46, 0.024, 0.016], [dx, 0.23, 0.308], A.brassGold);
    box(g, [0.024, 1.84, 0.016], [dx - 0.22, 1.14, 0.308], A.brassGold);
    box(g, [0.024, 1.84, 0.016], [dx + 0.22, 1.14, 0.308], A.brassGold);
    const hx = dx + (dx < 0 ? 0.18 : -0.18);
    cylinder(g, 0.011, 0.011, 0.52, [hx, 1.16, 0.338], A.brassGold, 8);
    box(g, [0.016, 0.016, 0.036], [hx, 1.38, 0.318], A.brassGold);
    box(g, [0.016, 0.016, 0.036], [hx, 0.94, 0.318], A.brassGold);
  }
  return g;
}

export function createSplitACUnit(A) {
  const g = new THREE.Group();
  const body = createBeveledSlab(1.06, 0.30, 0.24, 0.04, 0.015, A.acUnitWhite);
  g.add(body);
  box(g, [0.92, 0.045, 0.02], [0, -0.09, 0.122], A.blackMetal);
  return g;
}

export function createCastleBathroom(A, { mode = 'shower', width = 2.6, depth = 2.3 } = {}) {
  const g = new THREE.Group();
  box(g, [width, 0.04, depth], [0, 0.02, 0], A.creamMarbleFloor);
  box(g, [width - 0.02, 2.95, 0.06], [0, 1.48, -depth * 0.5 + 0.04], A.travertineTile);
  box(g, [0.06, 2.95, depth - 0.02], [width * 0.5 - 0.04, 1.48, 0], A.travertineTile);
  if (mode === 'jacuzzi') {
    box(g, [0.06, 2.95, depth * 0.58], [-width * 0.5 + 0.04, 1.48, -depth * 0.21], A.travertineTile);
  }

  const vx = width * 0.5 - 0.58;
  const vz = -depth * 0.5 + 0.38;
  box(g, [0.96, 0.74, 0.52], [vx, 0.39, vz], A.darkWalnut);
  box(g, [1.02, 0.05, 0.56], [vx, 0.785, vz], A.creamMarbleFloor);
  const basinPts = [
    new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.14, 0.0),
    new THREE.Vector2(0.22, 0.09), new THREE.Vector2(0.23, 0.15),
    new THREE.Vector2(0.20, 0.15), new THREE.Vector2(0.16, 0.04), new THREE.Vector2(0.0, 0.03),
  ];
  const basin = new THREE.Mesh(new THREE.LatheGeometry(basinPts, 14), A.porcelain);
  basin.position.set(vx, 0.81, vz + 0.02);
  g.add(basin);
  cylinder(g, 0.014, 0.016, 0.22, [vx, 0.92, vz - 0.16], A.chrome, 6);
  box(g, [0.96, 0.90, 0.03], [vx, 1.56, -depth * 0.5 + 0.09], A.blackMetal);
  box(g, [0.90, 0.84, 0.04], [vx, 1.56, -depth * 0.5 + 0.11], A.mirror);
  box(g, [0.68, 0.05, 0.06], [vx, 2.08, -depth * 0.5 + 0.11], A.warmCove);
  rodBetween(g, [vx - 0.58, 1.38, -depth * 0.5 + 0.14], [vx - 0.14, 1.38, -depth * 0.5 + 0.14], 0.012, A.chrome, 6);
  box(g, [0.18, 0.42, 0.04], [vx - 0.38, 1.18, -depth * 0.5 + 0.15], A.quiltLinen);

  const tx = mode === 'jacuzzi' ? -width * 0.5 + 1.05 : -width * 0.5 + 0.44;
  const tz = depth * 0.5 - 0.56;
  cylinder(g, 0.17, 0.13, 0.36, [tx, 0.20, tz], A.porcelain, 10);
  const ring = createBeveledSlab(0.38, 0.06, 0.46, 0.14, 0.018, A.porcelain);
  ring.position.set(tx, 0.40, tz - 0.02);
  g.add(ring);
  const tank = createBeveledSlab(0.38, 0.40, 0.18, 0.03, 0.015, A.porcelain);
  tank.position.set(tx, 0.62, tz + 0.22);
  g.add(tank);

  if (mode === 'jacuzzi') {
    const cx = -width * 0.5 + 0.12;
    const cz = -depth * 0.5 + 0.12;
    const R = 1.42;
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.96, 0.62, 22, 1, false, 0, Math.PI * 0.5), A.porcelain);
    shell.position.set(cx, 0.33, cz);
    g.add(shell);
    const water = new THREE.Mesh(new THREE.CircleGeometry(R - 0.14, 20, -Math.PI * 0.5, Math.PI * 0.5), A.spaWater);
    water.rotation.x = -Math.PI * 0.5;
    water.position.set(cx + 0.04, 0.648, cz + 0.04);
    g.add(water);
    box(g, [0.36, 0.10, 0.14], [cx + 0.58, 0.68, cz + 0.12], A.blackLeather);
    box(g, [0.14, 0.10, 0.36], [cx + 0.12, 0.68, cz + 0.58], A.blackLeather);
    cylinder(g, 0.028, 0.032, 0.20, [cx + 0.22, 0.72, cz + 0.22], A.chrome, 8);
    for (let j = 1; j <= 4; j++) {
      const a = (j / 5) * Math.PI * 0.5;
      cylinder(g, 0.03, 0.03, 0.02, [cx + Math.sin(a) * (R - 0.08), 0.65, cz + Math.cos(a) * (R - 0.08)], A.chrome, 6);
    }
    box(g, [0.72, 0.015, 0.48], [cx + 1.18, 0.05, cz + 1.25], A.quiltLinen);
    box(g, [0.04, 2.20, 1.05], [-width * 0.5 + 0.85, 1.12, depth * 0.5 - 0.55], A.clearGlass);
    cylinder(g, 0.12, 0.10, 0.03, [-width * 0.5 + 0.42, 2.18, depth * 0.5 - 0.55], A.chrome, 10);
  } else if (mode === 'bathtub') {
    const bx = -width * 0.5 + 0.56;
    const bz = -depth * 0.5 + 0.78;
    const tub = createBeveledSlab(0.86, 0.52, 1.48, 0.14, 0.04, A.porcelain);
    tub.position.set(bx, 0.28, bz);
    g.add(tub);
    box(g, [0.04, 1.65, 0.85], [bx + 0.44, 1.34, bz - 0.28], A.clearGlass);
    cylinder(g, 0.10, 0.08, 0.03, [bx, 2.10, bz - 0.54], A.chrome, 10);
  } else {
    const sx = -width * 0.5 + 0.55;
    const sz = -depth * 0.5 + 0.55;
    box(g, [0.96, 0.05, 0.96], [sx, 0.06, sz], A.creamMarbleFloor);
    box(g, [0.04, 2.12, 0.98], [sx + 0.48, 1.09, sz], A.clearGlass);
    cylinder(g, 0.016, 0.016, 1.45, [sx, 1.42, sz - 0.42], A.chrome, 6);
    cylinder(g, 0.12, 0.10, 0.03, [sx, 2.14, sz - 0.22], A.chrome, 10);
  }
  return g;
}

/* ============================================================================
 * 6. TERRACE-9 ROOFTOP POOL & CASTLE FITNESS CENTRE EQUIPMENT
 * ========================================================================== */

export function createPoolSunLounger(A) {
  const g = new THREE.Group();
  addContactShadow(g, 1.15, 2.15, 0, 0, 0, A);
  for (const [lx, lz] of [[-0.36, -0.78], [0.36, -0.78], [-0.36, 0.78], [0.36, 0.78]]) {
    cylinder(g, 0.022, 0.018, 0.28, [lx, 0.14, lz], A.blackMetal, 6);
  }
  const base = createBeveledSlab(0.78, 0.08, 1.42, 0.06, 0.015, A.teakRattan);
  base.position.set(0, 0.28, 0.16);
  g.add(base);
  const cush = createBeveledSlab(0.72, 0.08, 1.34, 0.05, 0.02, A.blackLeather);
  cush.position.set(0, 0.36, 0.16);
  g.add(cush);
  const back = createBeveledSlab(0.74, 0.09, 0.68, 0.05, 0.02, A.blackLeather);
  back.position.set(0, 0.56, -0.74);
  back.rotation.x = 0.52;
  g.add(back);
  const towel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.44, 10), A.blueTowel);
  towel.rotation.z = Math.PI * 0.5;
  towel.position.set(0, 0.74, -0.84);
  g.add(towel);
  return g;
}

export function createTerraceRattanDiningSet(A) {
  const g = new THREE.Group();
  addContactShadow(g, 2.25, 2.25, 0, 0, 0, A);
  cylinder(g, 0.52, 0.52, 0.035, [0, 0.74, 0], A.clearGlass, 16);
  cylinder(g, 0.54, 0.54, 0.045, [0, 0.71, 0], A.teakRattan, 16);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    rodBetween(g, [Math.cos(a) * 0.42, 0.70, Math.sin(a) * 0.42], [Math.cos(a) * 0.26, 0.0, Math.sin(a) * 0.26], 0.022, A.teakRattan, 6);
  }
  for (const [mx, mz, mat] of [[-0.12, 0.04, A.mocktailRed], [0.12, -0.04, A.mocktailLime]]) {
    cylinder(g, 0.035, 0.035, 0.008, [mx, 0.762, mz], A.clearGlass, 8);
    cylinder(g, 0.006, 0.006, 0.11, [mx, 0.82, mz], A.clearGlass, 6);
    const bowl = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.075, 10), mat);
    bowl.rotation.x = Math.PI;
    bowl.position.set(mx, 0.90, mz);
    g.add(bowl);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const ch = new THREE.Group();
    // Exact Terrace-9 1 curved dark-espresso woven rattan barrel bistro armchair w/ cream cushion!
    for (const [lx, lz, rx, rz] of [[-0.21, -0.20, 0.10, -0.08], [0.21, -0.20, 0.10, 0.08], [-0.21, 0.20, -0.08, -0.08], [0.21, 0.20, -0.08, 0.08]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.013, 0.45, 7), A.teakRattan);
      leg.position.set(lx, 0.22, lz);
      leg.rotation.set(rx, 0, rz);
      ch.add(leg);
    }
    const baseSeat = createBeveledSlab(0.48, 0.06, 0.46, 0.14, 0.015, A.teakRattan);
    baseSeat.position.set(0, 0.44, 0);
    ch.add(baseSeat);
    const cush = createBeveledSlab(0.42, 0.07, 0.42, 0.12, 0.022, A.ivoryLeather);
    cush.position.set(0, 0.495, 0.02);
    ch.add(cush);
    // Curved wraparound woven wicker tub back & arms
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.24, 0.42, 16, 2, true, Math.PI * 0.42, Math.PI * 1.16), A.teakRattan);
    shell.material = A.teakRattan.clone();
    shell.material.side = THREE.DoubleSide;
    shell.position.set(0, 0.65, 0.0);
    ch.add(shell);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.022, 8, 18, Math.PI * 1.16), A.teakRattan);
    rim.rotation.x = Math.PI * 0.5;
    rim.rotation.z = -Math.PI * 0.08;
    rim.position.set(0, 0.86, 0.0);
    ch.add(rim);
    ch.position.set(Math.cos(a) * 0.94, 0, Math.sin(a) * 0.94);
    ch.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
    g.add(ch);
  }
  return g;
}

export function createGymTreadmill(A) {
  const g = new THREE.Group();
  addContactShadow(g, 1.05, 1.95, 0, 0, 0, A);
  box(g, [0.78, 0.14, 1.72], [0, 0.07, 0], A.blackMetal);
  box(g, [0.58, 0.02, 1.50], [0, 0.15, 0.04], A.blackLeather);
  const hood = createBeveledSlab(0.76, 0.22, 0.42, 0.06, 0.02, A.blackMetal);
  hood.position.set(0, 0.22, -0.68);
  g.add(hood);
  for (const sx of [-0.34, 0.34]) {
    rodBetween(g, [sx, 0.18, -0.64], [sx, 1.24, -0.50], 0.032, A.blackMetal, 6);
    rodBetween(g, [sx, 1.02, -0.52], [sx, 0.96, -0.05], 0.024, A.chrome, 6);
  }
  const consoleBox = createBeveledSlab(0.76, 0.14, 0.36, 0.04, 0.015, A.blackMetal);
  consoleBox.position.set(0, 1.26, -0.48);
  consoleBox.rotation.x = 0.45;
  g.add(consoleBox);
  box(g, [0.34, 0.14, 0.02], [0, 1.30, -0.44], A.tvScreenMat);
  return g;
}

export function createGymSpinBike(A) {
  const g = new THREE.Group();
  addContactShadow(g, 0.85, 1.25, 0, 0, 0, A);
  box(g, [0.52, 0.05, 0.08], [0, 0.025, -0.45], A.blackMetal);
  box(g, [0.52, 0.05, 0.08], [0, 0.025, 0.45], A.blackMetal);
  box(g, [0.10, 0.06, 0.94], [0, 0.06, 0], A.blackMetal);
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 14), A.chrome);
  wheel.rotation.z = Math.PI * 0.5;
  wheel.position.set(0, 0.44, -0.34);
  g.add(wheel);
  rodBetween(g, [0, 0.10, 0.32], [0, 0.86, 0.22], 0.032, A.blackMetal, 6);
  rodBetween(g, [0, 0.10, -0.32], [0, 0.98, -0.34], 0.032, A.blackMetal, 6);
  rodBetween(g, [0, 0.38, 0.24], [0, 0.52, -0.30], 0.036, A.brassGold, 6);
  const seat = createBeveledSlab(0.18, 0.07, 0.26, 0.06, 0.018, A.blackLeather);
  seat.position.set(0, 0.90, 0.22);
  g.add(seat);
  box(g, [0.44, 0.04, 0.04], [0, 1.00, -0.34], A.blackLeather);
  return g;
}

export function createGymDumbbellRack(A) {
  const g = new THREE.Group();
  addContactShadow(g, 2.55, 0.85, 0, 0, 0, A);
  for (const sx of [-1.05, 0, 1.05]) box(g, [0.06, 0.82, 0.50], [sx, 0.41, 0], A.blackMetal);
  box(g, [2.22, 0.05, 0.34], [0, 0.34, 0.06], A.blackMetal);
  box(g, [2.22, 0.05, 0.34], [0, 0.76, -0.04], A.blackMetal);
  for (let tier = 0; tier < 2; tier++) {
    const ty = tier === 0 ? 0.44 : 0.86;
    const tz = tier === 0 ? 0.06 : -0.04;
    for (let i = 0; i < 7; i++) {
      const dx = -0.92 + i * 0.305;
      const rad = 0.065 + (6 - i) * 0.007 + (tier === 0 ? 0.015 : 0);
      cylinder(g, 0.016, 0.016, 0.26, [dx, ty, tz], A.chrome, 6);
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 0.05, 10), i % 2 === 0 ? A.gymGreenPlate : A.blackMetal);
      p1.rotation.x = Math.PI * 0.5;
      p1.position.set(dx, ty, tz - 0.11);
      g.add(p1);
      const p2 = p1.clone();
      p2.position.set(dx, ty, tz + 0.11);
      g.add(p2);
    }
  }
  return g;
}

export function createGymMultiStation(A) {
  const g = new THREE.Group();
  addContactShadow(g, 1.85, 1.75, 0, 0, 0, A);
  box(g, [1.55, 0.08, 1.45], [0, 0.04, 0], A.blackMetal);
  for (const [px, pz] of [[-0.68, -0.60], [0.68, -0.60], [-0.68, 0.55], [0.68, 0.55]]) {
    box(g, [0.08, 2.18, 0.08], [px, 1.12, pz], A.blackMetal);
  }
  box(g, [1.48, 0.10, 1.24], [0, 2.18, -0.02], A.blackMetal);
  for (let i = 0; i < 10; i++) {
    box(g, [0.38, 0.055, 0.18], [0, 0.24 + i * 0.075, -0.46], i % 2 === 0 ? A.blackMetal : A.brassGold);
  }
  const seat = createBeveledSlab(0.36, 0.08, 0.42, 0.04, 0.015, A.blackLeather);
  seat.position.set(0, 0.48, 0.18);
  g.add(seat);
  const back = createBeveledSlab(0.34, 0.68, 0.08, 0.04, 0.015, A.blackLeather);
  back.position.set(0, 0.84, -0.06);
  g.add(back);
  cylinder(g, 0.014, 0.014, 0.96, [0, 1.88, 0.22], A.chrome, 6);
  return g;
}

export function createGymBenchPress(A) {
  const g = new THREE.Group();
  addContactShadow(g, 1.65, 1.65, 0, 0, 0, A);
  box(g, [0.10, 0.42, 0.10], [0, 0.21, -0.45], A.blackMetal);
  box(g, [0.10, 0.42, 0.10], [0, 0.21, 0.48], A.blackMetal);
  const pad = createBeveledSlab(0.34, 0.08, 1.24, 0.04, 0.018, A.blackLeather);
  pad.position.set(0, 0.45, 0.04);
  g.add(pad);
  for (const sx of [-0.54, 0.54]) box(g, [0.06, 1.24, 0.06], [sx, 0.62, -0.46], A.blackMetal);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.92, 8), A.chrome);
  bar.rotation.z = Math.PI * 0.5;
  bar.position.set(0, 1.18, -0.46);
  g.add(bar);
  for (const side of [-1, 1]) {
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 14), A.brassGold);
    p1.rotation.z = Math.PI * 0.5;
    p1.position.set(side * 0.74, 1.18, -0.46);
    g.add(p1);
    const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.035, 14), A.gymGreenPlate);
    p2.rotation.z = Math.PI * 0.5;
    p2.position.set(side * 0.80, 1.18, -0.46);
    g.add(p2);
  }
  return g;
}
