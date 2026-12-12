import * as THREE from 'three';

/**
 * Cinema-Grade Physically-Based Woven Cotton Cloth Flag System (`src/cloth-flag.js` v3)
 *
 * Features:
 *  - True two-grommet hoist attachment physics: top & bottom eyelets pin tight to brass snap-clips,
 *    while the hoist mid-section bows gently in the breeze with radial tension wrinkles
 *  - True catenary gravity drape + exact per-row inextensible arc-length conservation (`dx = sqrt(ds^2 - dy^2 - dz^2)`)
 *    plus soft organic hem-edge curl & multi-scale travelling breeze gusts
 *  - High-density 44×28 cloth mesh for hero flagpoles (buttery-smooth curved folds & zero polygon faceting)
 *  - Full 1024×640 PBR fabric map set:
 *      * Albedo: sunlit bottle-green/crimson cotton weave, organic yarn slub, applique stitch, embroidered KU crest
 *      * Tangent-Space Normal Map (Sobel): fine warp/weft twill, stitched hem puckering, radial grommet creases & embroidery relief
 *      * Roughness Map: matte woven cotton (0.93) vs lustrous gold embroidery (0.38) & brass grommets (0.32)
 *  - Custom `onBeforeCompile` v3 Photoreal Cloth Shader:
 *      * Real double-layer thickness translucency mask: single-layer cloth glows luminously with backlit sun,
 *        while the folded double-stitched border hem & reinforced canvas hoist tape stay realistically more opaque!
 *      * Velvet cotton micro-fiber Fresnel fuzz sheen & sunlit fold-crest vs velvety shadowed crease contrast
 *  - Locked brass snap-clips parented to the flag pivot + double braided halyard rope, pulley truck & waist cleat
 */

const _cachedFlagMapSets = new Map();

/**
 * Generates a paired 1024×640 PBR cotton fabric set: `{ map, normalMap, roughnessMap }`.
 */
function buildFlagPBRSet(kind = 'bangladesh') {
  if (_cachedFlagMapSets.has(kind)) return _cachedFlagMapSets.get(kind);
  const w = 1024, h = 640;

  // 1) ALBEDO CANVAS
  const cAlb = document.createElement('canvas');
  cAlb.width = w; cAlb.height = h;
  const ctx = cAlb.getContext('2d');

  // 2) HEIGHT CANVAS (converted via Sobel filter into a crisp tangent-space RGB normalMap!)
  const cH = document.createElement('canvas');
  cH.width = w; cH.height = h;
  const hCtx = cH.getContext('2d');
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, w, h);

  // 3) ROUGHNESS CANVAS (high = matte cotton 238, low = lustrous embroidery/brass 90)
  const cR = document.createElement('canvas');
  cR.width = w; cR.height = h;
  const rCtx = cR.getContext('2d');
  rCtx.fillStyle = 'rgb(236,236,236)';
  rCtx.fillRect(0, 0, w, h);

  if (kind === 'bangladesh') {
    // Rich sunlit bottle-green woven cotton
    const gBg = ctx.createLinearGradient(0, 0, w, h);
    gBg.addColorStop(0, '#007253');
    gBg.addColorStop(0.5, '#00694c');
    gBg.addColorStop(1, '#005f44');
    ctx.fillStyle = gBg;
    ctx.fillRect(0, 0, w, h);

    // Subtle organic woven cotton dye mottling
    for (let i = 0; i < 48; i++) {
      const rx = ((i * 197 + 41) % w);
      const ry = ((i * 131 + 29) % h);
      const rad = 54 + (i % 5) * 34;
      const rg = ctx.createRadialGradient(rx, ry, 4, rx, ry, rad);
      rg.addColorStop(0, i % 2 === 0 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.032)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(rx - rad, ry - rad, rad * 2, rad * 2);
    }

    // Official 10:6 Bangladesh crimson sun disc (center at 45.5% width, radius ~30.8% height)
    const cx = w * 0.455, cy = h * 0.5, sr = h * 0.308;
    const sunGrad = ctx.createRadialGradient(cx - 24, cy - 22, 16, cx, cy, sr);
    sunGrad.addColorStop(0, '#f22e3d');
    sunGrad.addColorStop(0.76, '#e22232');
    sunGrad.addColorStop(1, '#c91b29');
    ctx.beginPath();
    ctx.arc(cx, cy, sr, 0, Math.PI * 2);
    ctx.fillStyle = sunGrad;
    ctx.fill();

    // Raised sewn cotton applique seam around the red disc (visible on BOTH albedo & normal map!)
    ctx.beginPath();
    ctx.arc(cx, cy, sr - 2.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(62, 0, 8, 0.30)';
    ctx.setLineDash([7, 5]);
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.setLineDash([]);

    hCtx.beginPath();
    hCtx.arc(cx, cy, sr, 0, Math.PI * 2);
    hCtx.strokeStyle = '#9c9c9c';
    hCtx.lineWidth = 4;
    hCtx.stroke();
    hCtx.beginPath();
    hCtx.arc(cx, cy, sr - 3, 0, Math.PI * 2);
    hCtx.strokeStyle = '#626262';
    hCtx.setLineDash([6, 5]);
    hCtx.lineWidth = 2;
    hCtx.stroke();
    hCtx.setLineDash([]);
  } else if (kind === 'ku') {
    // Khulna University Ceremonial Deep Emerald Cotton + Raised Embroidered Gold Crest
    const gKu = ctx.createLinearGradient(0, 0, w, h);
    gKu.addColorStop(0, '#10553f');
    gKu.addColorStop(0.5, '#0b4735');
    gKu.addColorStop(1, '#09392a');
    ctx.fillStyle = gKu;
    ctx.fillRect(0, 0, w, h);

    // Embroidered satin-stitch golden double border (raised height + lower silk-thread roughness!)
    ctx.strokeStyle = '#e7c258';
    ctx.lineWidth = 18;
    ctx.strokeRect(58, 44, w - 102, h - 88);
    ctx.strokeStyle = 'rgba(246, 218, 128, 0.68)';
    ctx.lineWidth = 5;
    ctx.strokeRect(84, 70, w - 154, h - 140);

    hCtx.strokeStyle = '#b4b4b4';
    hCtx.lineWidth = 16;
    hCtx.strokeRect(58, 44, w - 102, h - 88);
    rCtx.strokeStyle = 'rgb(112,112,112)';
    rCtx.lineWidth = 18;
    rCtx.strokeRect(58, 44, w - 102, h - 88);

    const cx = w * 0.525, cy = h * 0.45;
    ctx.beginPath();
    ctx.arc(cx, cy, 136, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(232, 196, 88, 0.16)';
    ctx.fill();
    ctx.strokeStyle = '#f2cf68';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 118, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(244, 210, 110, 0.58)';
    ctx.lineWidth = 3;
    ctx.stroke();

    hCtx.beginPath();
    hCtx.arc(cx, cy, 136, 0, Math.PI * 2);
    hCtx.strokeStyle = '#b8b8b8';
    hCtx.lineWidth = 10;
    hCtx.stroke();
    rCtx.beginPath();
    rCtx.arc(cx, cy, 136, 0, Math.PI * 2);
    rCtx.strokeStyle = 'rgb(108,108,108)';
    rCtx.lineWidth = 12;
    rCtx.stroke();

    ctx.fillStyle = '#fde694';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 94px "Nirmala UI", "Segoe UI", sans-serif';
    ctx.fillText('KU', cx, cy - 6);
    ctx.font = '700 28px "Nirmala UI", "Segoe UI", sans-serif';
    ctx.fillStyle = '#f6da80';
    ctx.fillText('ESTD. 1991', cx, cy + 68);
    ctx.font = '700 46px "Nirmala UI", "Segoe UI", sans-serif';
    ctx.fillStyle = '#fee99e';
    ctx.fillText('খুলনা বিশ্ববিদ্যালয়', cx, h * 0.805);

    // Subtle raised satin embroidery normal relief under text
    hCtx.fillStyle = '#b6b6b6';
    hCtx.textAlign = 'center';
    hCtx.textBaseline = 'middle';
    hCtx.font = '700 94px "Nirmala UI", "Segoe UI", sans-serif';
    hCtx.fillText('KU', cx, cy - 6);
    hCtx.font = '700 46px "Nirmala UI", "Segoe UI", sans-serif';
    hCtx.fillText('খুলনা বিশ্ববিদ্যালয়', cx, h * 0.805);
  } else {
    ctx.fillStyle = '#dc2632';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f4c552';
    ctx.fillRect(0, h * 0.42, w, h * 0.16);
  }

  // Fine woven cotton twill warp & weft texture across BOTH albedo & height map!
  ctx.fillStyle = 'rgba(255, 255, 255, 0.042)';
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.052)';
  for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h);

  // Heightmap: criss-cross woven cotton thread grain + organic yarn slub
  for (let y = 0; y < h; y += 3) {
    const slub = Math.sin(y * 0.43) * 11 + Math.cos(y * 1.37) * 6;
    const v = Math.max(88, Math.min(176, Math.round(138 + slub)));
    hCtx.fillStyle = `rgba(${v},${v},${v},0.65)`;
    hCtx.fillRect(0, y, w, 1.5);
  }
  for (let x = 0; x < w; x += 3) {
    const slub = Math.cos(x * 0.31) * 10 + Math.sin(x * 1.09) * 6;
    const v = Math.max(84, Math.min(172, Math.round(118 + slub)));
    hCtx.fillStyle = `rgba(${v},${v},${v},0.52)`;
    hCtx.fillRect(x, 0, 1.5, h);
  }

  // Radial tension micro-creases fanning gently outward from TOP & BOTTOM brass grommets!
  for (const [gx, gy, signY] of [[18, 44, 1], [18, h - 44, -1]]) {
    for (let r = 0; r < 6; r++) {
      const ang = signY * (0.12 + r * 0.17);
      const len = 175 + (r % 3) * 68;
      const ex = gx + Math.cos(ang) * len;
      const ey = gy + Math.sin(ang) * len;
      const gr = hCtx.createLinearGradient(gx, gy, ex, ey);
      gr.addColorStop(0, r % 2 === 0 ? 'rgba(215,215,215,0.48)' : 'rgba(42,42,42,0.42)');
      gr.addColorStop(0.65, r % 2 === 0 ? 'rgba(180,180,180,0.16)' : 'rgba(72,72,72,0.16)');
      gr.addColorStop(1, 'rgba(128,128,128,0)');
      hCtx.strokeStyle = gr;
      hCtx.lineWidth = 7 + (r % 3) * 4;
      hCtx.beginPath();
      hCtx.moveTo(gx + 10, gy);
      hCtx.quadraticCurveTo(gx + len * 0.48, gy + signY * (16 + r * 14), ex, ey);
      hCtx.stroke();
    }
  }

  // Authentic hem-stitch puckering ripples along top, bottom, and fly borders!
  for (let px = 36; px < w - 18; px += 22) {
    for (const [py, dir] of [[14, 1], [h - 14, -1]]) {
      const gPuck = hCtx.createRadialGradient(px, py, 1, px, py + dir * 10, 14);
      gPuck.addColorStop(0, (px / 22) % 2 === 0 ? 'rgba(192,192,192,0.34)' : 'rgba(66,66,66,0.34)');
      gPuck.addColorStop(1, 'rgba(128,128,128,0)');
      hCtx.fillStyle = gPuck;
      hCtx.fillRect(px - 14, py - 14, 28, 28);
    }
  }

  // Subtle darker double-folded border hem tint (real folded cloth hem!)
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.lineWidth = 22;
  ctx.strokeRect(39, 11, w - 50, h - 22);

  // Double-stitched cloth border hem needle line on BOTH albedo & height map
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.setLineDash([7, 5]);
  ctx.lineWidth = 2.6;
  ctx.strokeRect(32, 16, w - 46, h - 32);
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(36, 20, w - 54, h - 40);
  ctx.setLineDash([]);

  hCtx.strokeStyle = '#bcbcbc';
  hCtx.lineWidth = 6;
  hCtx.strokeRect(32, 14, w - 46, h - 28);
  hCtx.strokeStyle = '#4e4e4e';
  hCtx.setLineDash([7, 5]);
  hCtx.lineWidth = 2.5;
  hCtx.strokeRect(34, 17, w - 50, h - 34);
  hCtx.setLineDash([]);

  // Soft hoist gathering shadow beside heavy canvas tape
  const hoistGrad = ctx.createLinearGradient(28, 0, 86, 0);
  hoistGrad.addColorStop(0, 'rgba(0,0,0,0.20)');
  hoistGrad.addColorStop(0.45, 'rgba(0,0,0,0.06)');
  hoistGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hoistGrad;
  ctx.fillRect(28, 0, 58, h);

  // Reinforced heavy duck-cotton canvas hoist header strip (x = 0..28) + box-X corner stitching
  ctx.fillStyle = '#ece7dc';
  ctx.fillRect(0, 0, 28, h);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(26, 0, 3, h);
  ctx.strokeStyle = 'rgba(110,98,82,0.45)';
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(22, 0); ctx.lineTo(22, h);
  ctx.stroke();
  ctx.setLineDash([]);

  hCtx.fillStyle = '#c2c2c2';
  hCtx.fillRect(0, 0, 27, h);
  hCtx.fillStyle = '#464646';
  hCtx.fillRect(27, 0, 3, h);
  rCtx.fillStyle = 'rgb(220,220,220)';
  rCtx.fillRect(0, 0, 28, h);

  // Top & bottom solid brass grommet eyelets with metallic roughness & punched centers
  for (const gy of [42, h - 42]) {
    ctx.beginPath();
    ctx.arc(14, gy, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#cfa138';
    ctx.fill();
    ctx.strokeStyle = '#735310';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(14, gy, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#251f19';
    ctx.fill();

    hCtx.beginPath();
    hCtx.arc(14, gy, 11, 0, Math.PI * 2);
    hCtx.fillStyle = '#e8e8e8';
    hCtx.fill();
    hCtx.beginPath();
    hCtx.arc(14, gy, 5, 0, Math.PI * 2);
    hCtx.fillStyle = '#242424';
    hCtx.fill();

    rCtx.beginPath();
    rCtx.arc(14, gy, 12, 0, Math.PI * 2);
    rCtx.fillStyle = 'rgb(80,80,80)';
    rCtx.fill();
  }

  // Convert height canvas (`cH`) into a crisp tangent-space RGB Normal Map via Sobel operator!
  const cN = document.createElement('canvas');
  cN.width = w; cN.height = h;
  const nCtx = cN.getContext('2d');
  const hData = hCtx.getImageData(0, 0, w, h).data;
  const nImg = nCtx.createImageData(w, h);
  const nd = nImg.data;
  const strength = 2.35;
  const sampleH = (x, y) => {
    const cx0 = x < 0 ? 0 : (x >= w ? w - 1 : x);
    const cy0 = y < 0 ? 0 : (y >= h ? h - 1 : y);
    return hData[(cy0 * w + cx0) * 4] / 255.0;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sampleH(x - 1, y - 1), tc = sampleH(x, y - 1), tr = sampleH(x + 1, y - 1);
      const ml = sampleH(x - 1, y),                             mr = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1), bc = sampleH(x, y + 1), br = sampleH(x + 1, y + 1);
      const gx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
      const gy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);
      let nx = -gx * strength;
      let ny = gy * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen; ny *= invLen; nz *= invLen;
      const idx = (y * w + x) * 4;
      nd[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      nd[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nd[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nd[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const map = new THREE.CanvasTexture(cAlb);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const normalMap = new THREE.CanvasTexture(cN);
  normalMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(cR);
  roughnessMap.anisotropy = 4;

  const set = { map, normalMap, roughnessMap };
  _cachedFlagMapSets.set(kind, set);
  return set;
}

export function makePhotorealClothFlagTex(kind = 'bangladesh') {
  return buildFlagPBRSet(kind).map;
}

/**
 * Photoreal Cinema-Grade Woven Cotton Cloth Shader v3 (`onBeforeCompile`):
 *  1. Double-Layer Thickness Mask: single-layer interior cloth glows richly with backlit sunlight
 *     translucency, while the folded double-stitched border hem & reinforced canvas hoist tape
 *     block more light — the #1 visual signature of real photographed cotton flags!
 *  2. Soft Velvet Cotton Micro-Fiber Sheen (Charlie-like grazing rim fuzz) along curved fold crests.
 *  3. Crisp Sunlit Fold-Ridge vs Velvety Shadowed Crease Valley Contrast driven by live 3D normals.
 */
export function applyPhotorealClothShader(material) {
  if (!material || material.userData?._kuClothPatchedV3) return material;
  material.userData._kuClothPatchedV3 = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}photoreal-cotton-cloth-v3`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vClothUv;\nvarying vec3 vClothWorldNormal;\nvarying vec3 vClothWorldPos;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vClothUv = uv;
         vClothWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
         vClothWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vClothUv;\nvarying vec3 vClothWorldNormal;\nvarying vec3 vClothWorldPos;')
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         vec3 cN = normalize(vClothWorldNormal) * (gl_FrontFacing ? 1.0 : -1.0);
         vec3 cV = normalize(cameraPosition - vClothWorldPos);

         // Double-layer cotton thickness mask: single-layer interior transmits 1.0x sunlight;
         // folded 3% border hem transmits ~0.48x; thick canvas hoist header transmits ~0.18x!
         float hoistThin = smoothstep(0.025, 0.042, vClothUv.x);
         float edgeHemX = 1.0 - smoothstep(0.968, 0.985, vClothUv.x);
         float edgeHemY = smoothstep(0.022, 0.044, vClothUv.y) * (1.0 - smoothstep(0.956, 0.978, vClothUv.y));
         float thinCloth = mix(0.18, mix(0.46, 1.0, edgeHemX * edgeHemY), hoistThin);

         // Scale effect by actual scene lighting so night/sunset/daylight stay 100% physically faithful!
         vec3 incomingLum = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
         float sceneBright = clamp(dot(incomingLum, vec3(0.333)) * 1.48, 0.04, 1.38);

         // Sunlit fold-ridge vs shadowed crease-valley normal modulation
         vec3 approxSunDir = normalize(vec3(0.40, 0.66, 0.46));
         float sunFace = dot(cN, approxSunDir);
         float backLit = pow(clamp(dot(-approxSunDir, cV) * 0.5 + 0.5, 0.0, 1.0), 1.65);
         float foldShade = clamp(0.75 + sunFace * 0.46, 0.44, 1.28);

         // Translucent sunlit glow through woven cotton fibers (stronger in thin single-layer body!)
         vec3 clothTrans = diffuseColor.rgb * (0.26 + 0.34 * backLit) * thinCloth * (0.72 + 0.36 * foldShade) * sceneBright;
         reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * (0.64 + 0.42 * foldShade) + clothTrans;

         // Velvety cotton micro-fiber Fresnel fuzz sheen catching sunlight on curved fold crests!
         float ndv = clamp(abs(dot(cN, cV)), 0.0, 1.0);
         float cottonSheen = pow(1.0 - ndv, 2.55) * (0.20 + 0.14 * clamp(sunFace * 0.5 + 0.5, 0.0, 1.0)) * sceneBright;
         reflectedLight.indirectSpecular += mix(diffuseColor.rgb, vec3(1.0, 0.985, 0.94), 0.62) * cottonSheen;

         // Crisp fold self-shadowing contrast across direct sun diffuse
         reflectedLight.directDiffuse *= clamp(0.64 + 0.56 * foldShade, 0.44, 1.32);`
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * Creates a full 4-channel PBR woven cotton flag material (`albedo + Sobel normalMap + roughnessMap + v3 cloth shader`).
 */
export function createClothFlagMaterial(kindOrTex = 'bangladesh') {
  if (typeof kindOrTex === 'string') {
    const pbr = buildFlagPBRSet(kindOrTex);
    const mat = new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: pbr.roughnessMap,
      roughness: 0.94,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    return applyPhotorealClothShader(mat);
  }
  const pbr = buildFlagPBRSet('bangladesh');
  const mat = new THREE.MeshStandardMaterial({
    map: kindOrTex,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  return applyPhotorealClothShader(mat);
}

/**
 * Builds a high-density 3D cloth flag (`44 × 28` default for hero flags) inside a pivot group
 * that ALSO carries the two solid brass snap-hook rings locked directly onto the flag's grommets!
 * Pre-deforms immediately on frame 0 so even paused/static views show natural cloth folds.
 */
export function createClothFlagMesh({
  width = 2.28,
  height = 1.36,
  segX = 44,
  segY = 28,
  kind = 'bangladesh',
  material = null,
  phase = 0.0,
  baseRotY = -0.52,
  windStrength = 1.0,
  castShadow = true,
  hoistOffset = 0.068,
  withGrommetClips = true,
} = {}) {
  const mat = material || createClothFlagMaterial(kind);
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  // Shift hoist edge cleanly to x = hoistOffset (right beside flagpole mast)
  geo.translate(width * 0.5 + hoistOffset, 0, 0);

  const posAttr = geo.attributes.position;
  const basePos = new Float32Array(posAttr.array);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.rotation.y = baseRotY;

  // Lock twin solid brass snap-hook rings directly onto the flag mesh pivot so they stay
  // 100% attached to the top & bottom canvas eyelets as the flag sways in the breeze!
  if (withGrommetClips && width >= 1.1) {
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xcfa13a, roughness: 0.30, metalness: 0.88 });
    const halfH = height * 0.5;
    for (const gy of [halfH - height * 0.065, -halfH + height * 0.065]) {
      const clip = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0055, 6, 12), brassMat);
      clip.position.set(hoistOffset + 0.006, gy, 0);
      clip.rotation.y = Math.PI * 0.5;
      mesh.add(clip);
    }
  }

  const flag = {
    mesh,
    geo,
    basePos,
    width,
    height,
    segX,
    segY,
    phase,
    baseRotY,
    windStrength,
    hoistOffset,
    _cols: segX + 1,
    _rows: segY + 1,
    _rawY: new Float32Array(segX + 1),
    _rawZ: new Float32Array(segX + 1),
  };

  // Pre-pose immediately so even frame 0 shows lush organic cloth drape!
  updateClothFlag(flag, 1.8 + phase);
  return flag;
}

/**
 * Adds double braided white halyard ropes (one taut + one gently bowed), top chrome pulley truck
 * collar, and waist-height tie-off cleat onto a flagpole mast.
 */
export function addFlagpoleHalyardHardware(parent, x, z, baseY, topY, flagCenterY, flagHeight, poleRadius = 0.055, dirAngle = -0.52) {
  const dirX = Math.cos(-dirAngle);
  const dirZ = Math.sin(-dirAngle);
  const ropeOff = poleRadius + 0.018;
  const rx = x + dirX * ropeOff;
  const rz = z + dirZ * ropeOff;

  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xede9df, roughness: 0.94, metalness: 0.0 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbe0e8, roughness: 0.24, metalness: 0.88 });

  const cleatY = baseY + 1.45;
  const topPulleyY = topY - 0.10;
  const ropeH = Math.max(0.5, topPulleyY - cleatY);

  // Main vertical braided halyard line carrying the flag grommets
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, ropeH, 6), ropeMat);
  rope.position.set(rx, cleatY + ropeH * 0.5, rz);
  parent.add(rope);

  // Gently bowed secondary return halyard cord (subtle natural wind curve between pulley & cleat!)
  const returnCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(rx + dirX * 0.012, topPulleyY, rz + dirZ * 0.012),
    new THREE.Vector3(rx + dirX * 0.042, cleatY + ropeH * 0.62, rz + dirZ * 0.042),
    new THREE.Vector3(rx + dirX * 0.030, cleatY + ropeH * 0.28, rz + dirZ * 0.030),
    new THREE.Vector3(rx + dirX * 0.008, cleatY, rz + dirZ * 0.008),
  ]);
  const rope2 = new THREE.Mesh(new THREE.TubeGeometry(returnCurve, 12, 0.0062, 5, false), ropeMat);
  parent.add(rope2);

  // Top flagpole pulley truck collar + small pulley wheel housing
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(poleRadius * 1.48, poleRadius * 1.48, 0.075, 12), chromeMat);
  collar.position.set(x, topPulleyY, z);
  parent.add(collar);

  // Waist-height halyard tie-off horn cleat + wound rope coil
  const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.17, 0.044), chromeMat);
  cleat.position.set(x + dirX * (poleRadius + 0.020), cleatY, z + dirZ * (poleRadius + 0.020));
  cleat.rotation.y = dirAngle;
  parent.add(cleat);
  const ropeCoil = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.007, 6, 10), ropeMat);
  ropeCoil.position.set(x + dirX * (poleRadius + 0.024), cleatY, z + dirZ * (poleRadius + 0.024));
  ropeCoil.rotation.y = dirAngle + Math.PI * 0.5;
  parent.add(ropeCoil);
}

/**
 * Updates a cloth flag's 3D vertex positions and smooth normals at time `t` (`v3` physics):
 *  - Two-grommet hoist physics: top (`downFrac=0`) & bottom (`downFrac=1`) eyelets stay locked
 *    tight to the brass snap-clips, while the mid-hoist canvas bows softly (`hoistBow`) in the wind!
 *  - Natural asymmetric gravity catenary drape (soft curved upper arc, heavier lower belly & fly drop)
 *  - Travelling phase-modulated wind gusts + diagonal tension pleats radiating from the top grommet
 *  - Soft unstiffened border hem curl along top & bottom free edges + brisk trailing-edge flutter
 *  - Exact per-row inextensible arc-length conservation (`dx = sqrt(ds^2 - dy^2 - dz^2)`)
 */
export function updateClothFlag(flag, t) {
  const { geo, basePos, width, height, segX, segY, phase, baseRotY, windStrength, hoistOffset, _cols, _rows, _rawY, _rawZ } = flag;
  const pos = geo.attributes.position;
  const ds = width / segX;

  // Multi-harmonic organic tropical breeze gusts (slow rolling swells + crisp micro-puffs!)
  const gustRaw = 0.64
    + 0.21 * Math.sin(t * 0.74 + phase)
    + 0.10 * Math.sin(t * 1.67 + phase * 1.9)
    + 0.05 * Math.cos(t * 2.89 + phase * 0.7);
  const gust = THREE.MathUtils.clamp(gustRaw * windStrength, 0.34, 1.18);

  // Smooth wind-direction yaw sway of the entire cloth streaming off the flagpole
  flag.mesh.rotation.y = baseRotY
    + Math.sin(t * 0.64 + phase) * 0.13
    + Math.cos(t * 1.38 + phase * 1.25) * 0.052;

  // Gravity drape increases as breeze softens, lifts gracefully on gusts!
  const gravityFactor = THREE.MathUtils.clamp(1.26 - gust * 0.50, 0.50, 1.10);
  const topSagAmp = height * 0.29 * gravityFactor;      // graceful curved upper catenary
  const botExtraSagAmp = height * 0.28 * gravityFactor; // lower fly corner hangs softer & deeper
  const waveAmp = width * (0.140 + 0.055 * gust);       // lush silky billowing S-waves
  const pleatAmp = width * 0.068 * (0.80 + 0.32 * gravityFactor); // diagonal tension pleats
  const flutterAmp = width * 0.028 * gust;              // lively trailing-edge snap ripples!

  // Smooth travelling wave phase (smoothly accelerates with breeze strength!)
  const travel = t * 3.85 + Math.sin(t * 0.74 + phase) * 0.85;

  for (let iy = 0; iy < _rows; iy++) {
    const downFrac = iy / segY;          // 0 at top hem, 1 at bottom hem
    const vNorm = 1.0 - downFrac * 2.0;  // +1 at top hem, -1 at bottom hem
    // Two-grommet pin mask: 0 at top & bottom grommets, 1 smoothly in mid-hoist belly!
    const midHoistFree = Math.sin(downFrac * Math.PI);
    const slack = 0.44 + 0.56 * downFrac;
    const baseY = basePos[(iy * _cols) * 3 + 1];

    // Subtle unstiffened edge-hem curl factor (peaks at top & bottom free hems)
    const hemProximity = Math.pow(Math.abs(vNorm), 2.4);

    // Pass 1: evaluate target (y, z) along this horizontal cotton yarn row
    for (let ix = 0; ix < _cols; ix++) {
      const u = ix / segX; // 0 at hoist edge, 1 at fly tip
      const uPin = Math.pow(u, 1.12);
      const uPleat = Math.pow(u, 0.96);
      const uFly = u * u;

      // Smooth diagonal travelling waves sloping naturally from top grommet toward lower fly edge
      // Wavelength slightly gentler across emblem zone (u=0.25..0.6) so crests stay elegant & readable!
      const diagPhase = u * 5.2 + downFrac * 2.25 - travel + phase;
      const pleatPhase = u * 9.8 + downFrac * 4.35 - travel * 1.44 + phase * 1.5;
      const flutterPhase = u * 18.8 - downFrac * 3.6 - travel * 2.32 + phase * 2.2;

      // Gravity catenary sag + soft billowing lift + subtle vertical pleat gathering
      const sag = -(topSagAmp * (0.36 * u + 0.64 * uFly) + botExtraSagAmp * Math.pow(u, 1.38) * downFrac);
      const billowY = (Math.cos(diagPhase) * 0.098 * uPin + Math.sin(pleatPhase) * 0.032 * uFly) * height * (0.55 + 0.45 * gust);
      const gatherY = -vNorm * (0.044 * height * uPin * Math.abs(Math.sin(pleatPhase * 0.5)));

      _rawY[ix] = baseY + sag + billowY + gatherY;

      // Deep silky billowing folds + diagonal tension pleats + lively fly-tip flutter + soft hem edge curl
      const zPrimary = Math.sin(diagPhase) * waveAmp * uPin;
      const zPleats = Math.sin(pleatPhase) * pleatAmp * uPleat * slack;
      const zFlutter = Math.sin(flutterPhase) * flutterAmp * (uFly * u);
      const zBow = Math.sin(u * Math.PI * 0.88) * width * 0.044 * (0.62 + 0.38 * Math.sin(t * 1.05 + phase));
      const zHemCurl = Math.sin(u * 13.5 - travel * 1.85 + phase + vNorm * 1.1) * width * 0.015 * uFly * hemProximity;

      // Two-grommet hoist softness: mid-hoist (u=0, midHoistFree=1) gently flexes in z by ~1.8cm instead of rigid stick!
      const hoistZ = midHoistFree * (0.018 * Math.sin(travel * 0.85 + phase)) * (1.0 - u) * (1.0 - u);

      _rawZ[ix] = (zPrimary + zPleats + zFlutter + zBow + zHemCurl) * (ix === 0 ? 0.0 : 1.0) + hoistZ;
    }

    // Pass 2: Exact inextensible arc-length integration along X (cloth pulls naturally inward!)
    // Mid-hoist canvas between the two brass grommets bows gently outward by ~3.2cm in the breeze!
    let curX = hoistOffset + midHoistFree * width * (0.013 + 0.006 * gust);
    const rowOff = iy * _cols;
    pos.setXYZ(rowOff, curX, _rawY[0], _rawZ[0]);

    for (let ix = 1; ix < _cols; ix++) {
      const dy = _rawY[ix] - _rawY[ix - 1];
      const dz = _rawZ[ix] - _rawZ[ix - 1];
      const rem = ds * ds - dy * dy - dz * dz;
      const dx = rem > 0.00008 ? Math.sqrt(rem) : ds * 0.18;
      curX += dx;
      pos.setXYZ(rowOff + ix, curX, _rawY[ix], _rawZ[ix]);
    }
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
}
