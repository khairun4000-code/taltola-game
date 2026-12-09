import * as THREE from 'three';
import { box, cylinder, rodBetween } from './scene-utils.js';
import {
  createCorridorSafetyKit,
  createWainscotPanelFrame,
  createCrystalLobbyChandelier,
  createLushPottedPalm,
  addIP65BulkheadLamp,
  getRoofRealMats,
} from './hotel-royal-furniture.js';

/**
 * HOTEL ROYAL INTERNATIONAL, KHULNA — PHOTOREALISTIC AAA STAIRS & TWIN WORKING 3D ELEVATORS (v12)
 *
 * Architectural Highlights:
 *  1. Real Photographic PBR Stone & Timber Finishes:
 *     - Crema-Marfil Travertine & Champagne-Bronze reveal cladding (`royal_elev_travertine_wall.webp`)
 *     - Polished Black Galaxy Granite stair treads & medallions (`royal_stair_black_galaxy.webp`)
 *     - Honed warm Venetian-plaster concrete waist-slabs & risers + recessed bullnose shadow-gap reveals
 *     - Book-matched warm Burmese teak elevator cabin paneling + satin hairline brushed-stainless doors
 *  2. Grand Podium Architectural U-Staircase (GF <-> 2F Sapphire <-> 3F Suites):
 *     - Solid sloped concrete waist-slabs & closed mid-landing soffit (ZERO floating steps!)
 *     - Black Galaxy granite treads, recessed shadow-gap + understated 2700K step-edge LED glow, brass anti-slip nosings
 *     - Travertine + vertical fluted teak architectural feature divider wall replacing noisy brown block
 *     - Anchored stainless newel posts w/ machined glass spider-clamps, tempered glass panels, mid-landing U-turn elbow
 *     - Code-compliant wall-mounted brass handrail w/ cylindrical standoff brackets, escutcheon rosettes & wall returns
 *     - Tactile warning landing strips, 2F/3F atrium glass guardrails & crystal stairwell pendant chandelier
 *  3. 10-Story Fire-Rated Commercial Tower Stairwell (GF <-> 2F..10F <-> Hollow Rooftop Penthouse):
 *     - Solid plastered waist-slabs & mid-landing soffits, Black Galaxy treads, stainless anti-slip nosings, sloped skirting
 *     - Anchored 3-rail stainless balustrade w/ smooth U-turn elbows + wall assist rail w/ standoff rosettes & returns
 *     - Illuminated green photoluminescent EXIT signs, F01->RF plaques, IP65 sconces, soffit dome lamps & fire extinguishers
 *  4. Twin Working 3D 11-Stop Tower Elevators (`Car 1` Walkable Player Lift + `Car 2` Autonomous Hotel Traffic!) + 3D Podium Lift:
 *     - True hollow 38m dual concrete shafts w/ steel T-guide rails & dynamic roof-mounted traction hoist cables
 *     - Satin hairline brushed-stainless 3D biparting sliding doors on ALL 11 stops for BOTH Car 1 & Car 2!
 *     - Illuminated directional arrival Hall Lanterns (`▲` green / `▼` amber) + grooved aluminum sills + IR safety curtains
 *     - Walkable 5-star Car 1 cabin: Burmese teak & backlit mirror walls, granite compass floor medallion, luminous coffered
 *       ceiling w/ central vent grille & dome CCTV camera, framed Bangladesh Lift Safety Certificate, 3D sculpted COP housing
 *       w/ protruding tactile push-buttons + active floor highlight ring, AND interior overhead transom LED indicator!
 */

const STOP_CODES = ['GF', '02', '03', '04', '05', '06', '07', '08', '09', '10', 'RF'];
const FLOOR_TITLES = [
  ['GROUND FLOOR', 'MAIN LOBBY · CONFERENCE HALL'],
  ['2ND FLOOR', 'ROYAL BANQUET · SAPPHIRE'],
  ['3RD FLOOR', 'GUEST SUITES 301–303'],
  ['4TH FLOOR', 'FITNESS GYM · OPEN TERRACE'],
  ['5TH FLOOR', 'ROYAL SPA · SALON · SUITES'],
  ['6TH FLOOR', 'EXECUTIVE PADMA & MEGHNA'],
  ['7TH FLOOR', 'BUSINESS CENTER · SUITES'],
  ['8TH FLOOR', 'PRAYER HALL · GUEST SUITES'],
  ['9TH FLOOR', 'BILLIARDS CLUB · SUITES'],
  ['10TH FLOOR', 'ROYAL INFINITY SKY LOUNGE'],
  ['ROOFTOP · RF', 'PENTHOUSE VESTIBULE · ROOF'],
];

/* ============================================================================
 * REAL-TIME LIVE PLANAR MIRROR HELPER (`THREE.Reflector` w/ Anti-Recursion & Distance Gate)
 * ========================================================================== */

let _liveMirrorDepth = 0;
const _allLiveMirrors = [];
const _mirrorCamPos = new THREE.Vector3();
const _mirrorObjPos = new THREE.Vector3();

const SMOKED_TITANIUM_MIRROR_SHADER = {
  name: 'HotelRoyalSmokedTitaniumMirrorShader',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    baseTint: { value: new THREE.Color(0x19202c) },
    reflectMix: { value: 0.36 },
    brushedStrength: { value: 0.032 },
    etchStrength: { value: 0.0 },
    coveGlow: { value: 0.16 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec2 vLocalUv;
    varying vec3 vViewPos;
    varying vec3 vNormalView;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      vLocalUv = uv;
      vUv = textureMatrix * vec4( position, 1.0 );
      vec4 mvPos = modelViewMatrix * vec4( position, 1.0 );
      vViewPos = -mvPos.xyz;
      vNormalView = normalize( normalMatrix * normal );
      gl_Position = projectionMatrix * mvPos;
      #include <logdepthbuf_vertex>
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform vec3 baseTint;
    uniform float reflectMix;
    uniform float brushedStrength;
    uniform float etchStrength;
    uniform float coveGlow;
    varying vec4 vUv;
    varying vec2 vLocalUv;
    varying vec3 vViewPos;
    varying vec3 vNormalView;
    #include <logdepthbuf_pars_fragment>
    void main() {
      #include <logdepthbuf_fragment>
      vec4 base = texture2DProj( tDiffuse, vUv );
      vec3 reflected = base.rgb * color;

      // Silky-smooth smoked black-titanium glass sheen + physical Fresnel angle boost (ZERO corduroy stripes!)
      float ndv = clamp( abs( dot( normalize( vViewPos ), normalize( vNormalView ) ) ), 0.0, 1.0 );
      float fresnel = pow( 1.0 - ndv, 2.2 ) * 0.24;
      float softSheen = 0.5 + 0.5 * sin( vLocalUv.x * 3.14159 + vLocalUv.y * 1.4 );
      float vertGrad = mix( 0.86, 1.16, vLocalUv.y );
      vec3 metalBase = baseTint * vertGrad + vec3( softSheen * brushedStrength * 0.42 );

      // Authentic smoked black-titanium glossy glass blend: refined dark gunmetal-obsidian glass w/ clear subtle live reflection!
      float mixFactor = clamp( reflectMix + fresnel, 0.20, 0.78 );
      vec3 col = mix( metalBase, reflected, mixFactor );

      // Soft physical 2900K warm architectural cove-light wash from ceiling & skirting LED coves across the dark smoked glass!
      float topWash = pow( smoothstep( 0.62, 1.0, vLocalUv.y ), 2.0 ) * 0.65;
      float botWash = pow( smoothstep( 0.26, 0.0, vLocalUv.y ), 2.2 ) * 0.42;
      float sideEdge = min( vLocalUv.x, 1.0 - vLocalUv.x );
      float sideWash = pow( smoothstep( 0.14, 0.0, sideEdge ), 2.4 ) * 0.36;
      col += vec3( 1.0, 0.87, 0.66 ) * ( topWash + botWash + sideWash ) * coveGlow;

      // Delicate dark chamfered edge + fine satin-bronze micro-inlay perimeter line
      float edgeX = min( vLocalUv.x, 1.0 - vLocalUv.x );
      float edgeY = min( vLocalUv.y, 1.0 - vLocalUv.y );
      float minEdge = min( edgeX, edgeY );
      float bevel = smoothstep( 0.0, 0.015, minEdge );
      float trimLine = smoothstep( 0.024, 0.028, minEdge ) * ( 1.0 - smoothstep( 0.028, 0.032, minEdge ) );
      col *= ( 0.72 + 0.28 * bevel );
      col = mix( col, vec3( 0.66, 0.57, 0.42 ), trimLine * 0.34 );

      // Bespoke 5-star hotel laser-etched smoked titanium hairline geometric motif (smooth anti-aliased — zero distant sparkle!)
      if ( etchStrength > 0.001 ) {
        float innerBorder = smoothstep( 0.056, 0.060, minEdge ) * ( 1.0 - smoothstep( 0.060, 0.064, minEdge ) );
        float inFrame = smoothstep( 0.064, 0.085, minEdge );
        // Smooth fine diamond trellis micro-etching visible as delicate brushed-champagne sheen inside the inner border
        vec2 gUv = vec2( vLocalUv.x * 8.0, vLocalUv.y * 10.0 );
        float d1 = abs( fract( gUv.x + gUv.y ) - 0.5 );
        float d2 = abs( fract( gUv.x - gUv.y ) - 0.5 );
        float lattice = ( 1.0 - smoothstep( 0.0, 0.062, min( d1, d2 ) ) ) * inFrame * 0.22;
        // Crisp Art-Deco geometric corner accent squares
        float cornerMask = ( 1.0 - smoothstep( 0.095, 0.105, edgeX ) ) * ( 1.0 - smoothstep( 0.095, 0.105, edgeY ) );
        float cornerBox = smoothstep( 0.032, 0.036, minEdge ) * cornerMask * 0.36;
        float etchAmt = clamp( ( innerBorder * 0.62 + lattice + cornerBox ) * etchStrength, 0.0, 0.34 );
        col = mix( col, vec3( 0.64, 0.56, 0.43 ), etchAmt );
      }

      gl_FragColor = vec4( col, 1.0 );
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

/**
 * Creates a modern smoked black-titanium glossy mirror-glass surface (`THREE.Reflector`) with:
 *  - Authentic dark-smoked glass/titanium tint (`reflectMix` 0.28..0.54) so it reads like a REAL luxury elevator panel,
 *    NOT a 100% raw bright bathroom mirror!
 *  - Soft physical warm cove light wash & optional laser-etched architectural titanium border motif
 *  - Sibling-hiding anti-recursion guard (ZERO warped corner streaks!)
 *  - Distance culling (0 GPU cost when outside the elevator lobby!)
 */
function createLiveMirrorGlass(
  width,
  height,
  {
    tint = 0xdbe3ee,
    baseTint = 0x19202c,
    reflectMix = 0.36,
    brushedStrength = 0.032,
    etchStrength = 0.0,
    coveGlow = 0.16,
  } = {},
) {
  const geo = new THREE.PlaneGeometry(width, height);
  // Physical Clearcoat HDR PMREM Smoked Black-Titanium Mirror Glass (MSAA-safe: ZERO recursive scene render passes!)
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(baseTint).lerp(new THREE.Color(tint), 0.15),
    roughness: 0.042,
    metalness: THREE.MathUtils.clamp(0.56 + reflectMix * 0.85, 0.74, 0.96),
    clearcoat: 1.0,
    clearcoatRoughness: 0.022,
    reflectivity: 1.0,
    envMapIntensity: 1.90 * (reflectMix / 0.36),
  });
  const uniforms = {
    uBaseTint: { value: new THREE.Color(baseTint) },
    uBrushedStrength: { value: brushedStrength },
    uEtchStrength: { value: etchStrength },
    uCoveGlow: { value: coveGlow },
  };
  mat.customProgramCacheKey = () => 'hr-smoked-titanium-phys-v5';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBaseTint = uniforms.uBaseTint;
    shader.uniforms.uBrushedStrength = uniforms.uBrushedStrength;
    shader.uniforms.uEtchStrength = uniforms.uEtchStrength;
    shader.uniforms.uCoveGlow = uniforms.uCoveGlow;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vHrLocalUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHrLocalUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uBaseTint;
        uniform float uBrushedStrength;
        uniform float uEtchStrength;
        uniform float uCoveGlow;
        varying vec2 vHrLocalUv;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          float softSheen = 0.5 + 0.5 * sin(vHrLocalUv.x * 3.14159 + vHrLocalUv.y * 1.4);
          float vertGrad = mix(0.86, 1.16, vHrLocalUv.y);
          vec3 metalBase = uBaseTint * vertGrad + vec3(softSheen * uBrushedStrength * 0.42);
          float edgeX = min(vHrLocalUv.x, 1.0 - vHrLocalUv.x);
          float edgeY = min(vHrLocalUv.y, 1.0 - vHrLocalUv.y);
          float minEdge = min(edgeX, edgeY);
          float bevel = smoothstep(0.0, 0.015, minEdge);
          float trimLine = smoothstep(0.024, 0.028, minEdge) * (1.0 - smoothstep(0.028, 0.032, minEdge));
          diffuseColor.rgb = mix(diffuseColor.rgb, metalBase, 0.55) * (0.72 + 0.28 * bevel);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.57, 0.42), trimLine * 0.48);

          float topWash = pow(smoothstep(0.62, 1.0, vHrLocalUv.y), 2.0) * 0.65;
          float botWash = pow(smoothstep(0.26, 0.0, vHrLocalUv.y), 2.2) * 0.42;
          float sideWash = pow(smoothstep(0.14, 0.0, edgeX), 2.4) * 0.36;
          totalEmissiveRadiance += vec3(1.0, 0.87, 0.66) * (topWash + botWash + sideWash) * uCoveGlow;
          totalEmissiveRadiance += vec3(0.66, 0.57, 0.42) * (trimLine * 0.22);

          if (uEtchStrength > 0.001) {
            float innerBorder = smoothstep(0.056, 0.060, minEdge) * (1.0 - smoothstep(0.060, 0.064, minEdge));
            float inFrame = smoothstep(0.064, 0.085, minEdge);
            vec2 gUv = vec2(vHrLocalUv.x * 8.0, vHrLocalUv.y * 10.0);
            float d1 = abs(fract(gUv.x + gUv.y) - 0.5);
            float d2 = abs(fract(gUv.x - gUv.y) - 0.5);
            float lattice = (1.0 - smoothstep(0.0, 0.062, min(d1, d2))) * inFrame * 0.22;
            float cornerMask = (1.0 - smoothstep(0.095, 0.105, edgeX)) * (1.0 - smoothstep(0.095, 0.105, edgeY));
            float cornerBox = smoothstep(0.032, 0.036, minEdge) * cornerMask * 0.36;
            float etchAmt = clamp((innerBorder * 0.62 + lattice + cornerBox) * uEtchStrength, 0.0, 0.36);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.58, 0.44), etchAmt);
            totalEmissiveRadiance += vec3(0.66, 0.58, 0.44) * (etchAmt * 0.36);
          }
        }`,
      );
  };
  const mirror = new THREE.Mesh(geo, mat);
  mirror.castShadow = false;
  mirror.receiveShadow = false;
  mirror.userData.noMerge = true;
  return mirror;
}

/* ============================================================================
 * SHARED PROCEDURAL + PHOTOGRAPHIC PBR MATERIAL REGISTRY
 * ========================================================================== */

let _vertMats = null;

function makeTravertineFallbackTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ddd2c1';
  ctx.fillRect(0, 0, 512, 512);
  let s = 8821;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 1200; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const w = 30 + rnd() * 140;
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,250,242,0.14)' : 'rgba(135,116,92,0.11)';
    ctx.fillRect(x, y, w, 1.5 + rnd() * 2.5);
  }
  for (let y = 0; y < 512; y += 85) {
    ctx.fillStyle = '#5c4b34';
    ctx.fillRect(0, y, 512, 4);
    ctx.fillStyle = '#c4a678';
    ctx.fillRect(0, y + 4, 512, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeBlackGalaxyFallbackTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b1d21';
  ctx.fillRect(0, 0, 512, 512);
  let s = 3371;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 3800; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const r = 0.5 + rnd() * 1.4;
    const p = rnd();
    ctx.fillStyle = p > 0.94 ? 'rgba(215,192,148,0.52)' : (p > 0.65 ? 'rgba(95,102,114,0.22)' : 'rgba(12,14,17,0.38)');
    ctx.fillRect(x, y, r, r);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeVenetianPlasterTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e7dfd1';
  ctx.fillRect(0, 0, 512, 512);
  let s = 7713;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 110; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const r = 22 + rnd() * 58;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rnd() > 0.5 ? 'rgba(255,252,246,0.12)' : 'rgba(138,124,102,0.10)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 4200; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const r = 2 + rnd() * 14;
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,253,248,0.08)' : 'rgba(146,132,110,0.075)';
    ctx.fillRect(x, y, r, r * 0.45);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeBurmeseTeakTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 512, 0);
  g.addColorStop(0.0, '#6a391f');
  g.addColorStop(0.26, '#844b2a');
  g.addColorStop(0.50, '#723e22');
  g.addColorStop(0.76, '#8b512e');
  g.addColorStop(1.0, '#65361d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  let s = 9187;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  // Book-matched vertical fine timber grain fibers
  for (let x = 0; x < 512; x += 2) {
    const wave = Math.sin(x * 0.08) * 0.5 + 0.5;
    ctx.fillStyle = rnd() > 0.45
      ? `rgba(42,18,7,${0.08 + wave * 0.12})`
      : `rgba(196,132,78,${0.06 + wave * 0.08})`;
    ctx.fillRect(x, 0, 1.5, 512);
  }
  for (let i = 0; i < 420; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    ctx.fillStyle = 'rgba(34,14,5,0.16)';
    ctx.fillRect(x, y, 1.4, 30 + rnd() * 90);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeBrushedStainlessDoorTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');
  // Luminous satin hairline brushed stainless steel (KONE / Mitsubishi / Otis 5-star hotel finish)
  const g = ctx.createLinearGradient(0, 0, 512, 0);
  g.addColorStop(0.0, '#c2cad3');
  g.addColorStop(0.20, '#dfe5ec');
  g.addColorStop(0.48, '#f3f6fa');
  g.addColorStop(0.76, '#d8dfe7');
  g.addColorStop(1.0, '#bac3cd');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 1024);

  let s = 4192;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * 512;
    const y = rnd() * 1024;
    const h = 45 + rnd() * 240;
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(55,65,78,0.048)';
    ctx.fillRect(x, y, 1.1, h);
  }
  // Subtle double champagne-bronze etched architectural vertical accent hairlines + clean folded panel bevel
  ctx.fillStyle = 'rgba(186,154,98,0.26)';
  ctx.fillRect(38, 42, 3, 892);
  ctx.fillRect(46, 42, 1.5, 892);
  ctx.fillRect(471, 42, 3, 892);
  ctx.fillRect(464, 42, 1.5, 892);
  ctx.strokeStyle = 'rgba(71,85,105,0.38)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 1016);
  ctx.strokeStyle = 'rgba(255,255,255,0.56)';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, 488, 1000);
  // Subtle lower brushed stainless kickplate only (smooth unbroken vertical satin steel!)
  ctx.fillStyle = 'rgba(65,75,88,0.16)';
  ctx.fillRect(16, 944, 480, 68);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeBrushedDoorRoughnessTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  // Mid-high satin roughness base (~0.46) with fine vertical hairline brushed micro-variation (eliminates flat horizon split!)
  ctx.fillStyle = '#7c7c7c';
  ctx.fillRect(0, 0, 256, 512);
  let s = 7319;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 3600; i++) {
    const x = rnd() * 256;
    const y = rnd() * 512;
    const h = 36 + rnd() * 140;
    const v = Math.floor(96 + rnd() * 56);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 1.2, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

function makeBrushedMetalNormalTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgb(128,128,255)';
  ctx.fillRect(0, 0, 256, 256);
  let s = 5113;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  // Fine vertical satin hairline micro-grooves that softly diffuse studio envMap reflections (eliminates flat horizon split!)
  for (let i = 0; i < 3200; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const h = 24 + rnd() * 96;
    const nx = Math.floor(114 + rnd() * 28);
    const ny = Math.floor(118 + rnd() * 20);
    ctx.fillStyle = `rgb(${nx},${ny},255)`;
    ctx.fillRect(x, y, 1.3, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeCabinCrestPlaqueTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 80;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0e131b';
  ctx.fillRect(0, 0, 512, 80);
  ctx.strokeStyle = '#c8a96e';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 72);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2cf71';
  ctx.font = '800 22px "Manrope", sans-serif';
  ctx.fillText('★  HOTEL ROYAL INTERNATIONAL  ★', 256, 41);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFireHoseLabelTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 48;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 48);
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 44);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#991b1b';
  ctx.font = '900 22px "Manrope", sans-serif';
  ctx.fillText('FIRE HOSE REEL', 128, 25);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLiftNumberBadgeTex(label) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#121822';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 250, 58);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5d478';
  ctx.font = '900 28px "Manrope", sans-serif';
  ctx.fillText(label, 128, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeAuxCopTex() {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#10151e';
  ctx.fillRect(0, 0, 384, 128);
  ctx.strokeStyle = '#c8a96e';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 376, 120);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 11px "Manrope", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ACCESSIBLE CONTROL · BRAILLE ENABLED', 18, 26);
  const btns = ['GF', '02', '04', '06', '08', '10', 'RF', '◄|►', '🔔'];
  for (let i = 0; i < btns.length; i++) {
    const bx = 34 + i * 39;
    const by = 74;
    ctx.beginPath();
    ctx.arc(bx, by, 14, 0, Math.PI * 2);
    ctx.fillStyle = i === 8 ? '#7f1d1d' : '#1b2433';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = i === 0 ? '#facc15' : (i === 8 ? '#f87171' : '#c8a96e');
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 10px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(btns[i], bx, by + 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeIntercomGrilleTex() {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 144;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#141a24';
  ctx.fillRect(0, 0, 320, 144);
  ctx.strokeStyle = '#c8a96e';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 312, 136);
  // Perforated micro-speaker grille dots on left half
  ctx.fillStyle = '#06080c';
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 14; col++) {
      ctx.beginPath();
      ctx.arc(24 + col * 11, 28 + row * 14, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Right half 24/7 Emergency Intercom status & instructions
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f2cf71';
  ctx.font = '800 13px "Manrope", sans-serif';
  ctx.fillText('24/7 INTERCOM', 190, 42);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 10px "Manrope", sans-serif';
  ctx.fillText('PRESS BELL FOR', 190, 64);
  ctx.fillText('FRONT DESK HELP', 190, 80);
  ctx.fillStyle = '#34d399';
  ctx.font = '800 10px "Manrope", sans-serif';
  ctx.fillText('● LINE ACTIVE', 190, 110);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGroovedSillTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#bcc3ca';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#15191f';
  ctx.fillRect(0, 14, 256, 9);
  ctx.fillRect(0, 40, 256, 9);
  ctx.fillStyle = '#858d96';
  for (let y = 2; y < 64; y += 4) {
    if ((y >= 13 && y <= 24) || (y >= 39 && y <= 50)) continue;
    ctx.fillRect(0, y, 256, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTactileStripTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b9a374';
  ctx.fillRect(0, 0, 256, 64);
  for (let x = 12; x < 252; x += 18) {
    for (let y = 12; y < 58; y += 18) {
      ctx.beginPath();
      ctx.arc(x, y, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = '#dec999';
      ctx.fill();
      ctx.strokeStyle = '#6f5c37';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeSafetyCertificateTex() {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 256;
  const ctx = c.getContext('2d');
  // Warm antique ivory parchment tone with crisp architectural margins & official inspection crest seal
  ctx.fillStyle = '#e7dfd0';
  ctx.fillRect(0, 0, 384, 256);
  ctx.strokeStyle = '#8b6d33';
  ctx.lineWidth = 7;
  ctx.strokeRect(8, 8, 368, 240);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 348, 220);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 14px "Manrope", sans-serif';
  ctx.fillText('HOTEL ROYAL INTERNATIONAL · KHULNA', 192, 46);
  ctx.fillStyle = '#7c2d12';
  ctx.font = '800 12px "Manrope", sans-serif';
  ctx.fillText('PASSENGER LIFT SAFETY CERTIFICATE', 192, 66);

  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(36, 78, 312, 2);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#1e293b';
  ctx.font = '800 11px "Manrope", sans-serif';
  ctx.fillText('• RATED LOAD:  1000 KG (13 PERSONS)', 34, 106);
  ctx.fillText('• FLOORS:  GF · 02–10 · ROOF (RF)', 34, 130);
  ctx.fillText('• 24/7 INTERCOM & ALARM ACTIVE', 34, 154);
  ctx.fillText('• NO SMOKING · CCTV MONITORING', 34, 178);

  // Embossed blue & antique-gold official inspection seal at lower right
  ctx.beginPath();
  ctx.arc(320, 148, 26, 0, Math.PI * 2);
  ctx.fillStyle = '#1e3a5f';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#b48a38';
  ctx.stroke();
  ctx.fillStyle = '#f5d478';
  ctx.textAlign = 'center';
  ctx.font = '900 9px "Manrope", sans-serif';
  ctx.fillText('CERTIFIED', 320, 145);
  ctx.font = '800 8px "Manrope", sans-serif';
  ctx.fillText('BNBC OK', 320, 157);

  ctx.fillStyle = '#991b1b';
  ctx.font = '900 10px "Manrope", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('IN CASE OF FIRE DO NOT USE ELEVATOR — USE STAIRS', 192, 218);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRoyalCarpetRunnerTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  // Rich deep burgundy-crimson woven wool hotel carpet pile
  const g = ctx.createLinearGradient(0, 0, 512, 256);
  g.addColorStop(0.0, '#6e141c');
  g.addColorStop(0.5, '#861922');
  g.addColorStop(1.0, '#67121a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle wool pile weave micro-grain
  let s = 5431;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 6500; i++) {
    const x = rnd() * 512;
    const y = rnd() * 256;
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,215,180,0.045)' : 'rgba(25,4,8,0.08)';
    ctx.fillRect(x, y, 2, 1.5);
  }
  // Subtle damask center diamond lattice motif
  ctx.strokeStyle = 'rgba(218, 178, 96, 0.14)';
  ctx.lineWidth = 2;
  for (let x = 48; x < 464; x += 44) {
    for (let y = 44; y < 212; y += 44) {
      ctx.beginPath();
      ctx.moveTo(x, y - 14);
      ctx.lineTo(x + 14, y);
      ctx.lineTo(x, y + 14);
      ctx.lineTo(x - 14, y);
      ctx.closePath();
      ctx.stroke();
    }
  }
  // Double antique-gold woven perimeter hotel carpet border + dark velvet edge binding
  ctx.strokeStyle = '#3b0a0e';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 246);
  ctx.strokeStyle = '#d4af57';
  ctx.lineWidth = 5;
  ctx.strokeRect(18, 18, 476, 220);
  ctx.strokeStyle = 'rgba(235, 200, 120, 0.72)';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, 456, 200);
  // Corner gold rosette accents
  for (const [cx, cy] of [[23, 23], [489, 23], [23, 233], [489, 233]]) {
    ctx.fillStyle = '#e5c16a';
    ctx.fillRect(cx - 5, cy - 5, 10, 10);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeLuxuryEtchedMirrorTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  // Soft warm silver-champagne reflective interior sheen (never looks like a pitch-black TV!)
  const g = ctx.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0.0, '#c8d1dc');
  g.addColorStop(0.28, '#e3e8ee');
  g.addColorStop(0.54, '#bac4d0');
  g.addColorStop(0.78, '#d4cbc0');
  g.addColorStop(1.0, '#9fa8b4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Diagonal architectural light reflection band across mirror glass
  ctx.fillStyle = 'rgba(255, 250, 240, 0.24)';
  ctx.beginPath();
  ctx.moveTo(95, 0);
  ctx.lineTo(205, 0);
  ctx.lineTo(55, 512);
  ctx.lineTo(-40, 512);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 246, 224, 0.14)';
  ctx.beginPath();
  ctx.moveTo(250, 0);
  ctx.lineTo(295, 0);
  ctx.lineTo(145, 512);
  ctx.lineTo(100, 512);
  ctx.closePath();
  ctx.fill();

  // Frosted sandblasted decorative vertical border bands & champagne-etched trim (5-star hotel lift mirror!)
  ctx.fillStyle = 'rgba(255, 252, 246, 0.42)';
  ctx.fillRect(14, 14, 18, 484);
  ctx.fillRect(480, 14, 18, 484);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 496, 496);
  ctx.strokeStyle = 'rgba(195, 165, 108, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(38, 20, 436, 472);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFloorDirectoryTex() {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#141922';
  ctx.fillRect(0, 0, 384, 512);
  ctx.strokeStyle = '#c8a96e';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 372, 500);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2cf71';
  ctx.font = '900 22px "Manrope", sans-serif';
  ctx.fillText('FLOOR DIRECTORY', 192, 44);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 12px "Manrope", sans-serif';
  ctx.fillText('HOTEL ROYAL INTERNATIONAL · KHULNA', 192, 64);
  ctx.fillStyle = '#c8a96e';
  ctx.fillRect(28, 76, 328, 2);

  const rows = [
    ['RF', 'ROOFTOP TERRACE & VIEW'],
    ['10F', 'ROYAL INFINITY SKY LOUNGE'],
    ['09F', 'BILLIARDS CLUB & SUITES'],
    ['08F', 'PRAYER HALL & GUEST SUITES'],
    ['07F', 'EXECUTIVE BUSINESS CENTER'],
    ['06F', 'PADMA & MEGHNA SUITES'],
    ['05F', 'ROYAL SPA, SAUNA & SALON'],
    ['04F', 'FITNESS GYM & OPEN TERRACE'],
    ['03F', 'SIGNATURE SUITES 301–303'],
    ['02F', 'SAPPHIRE & ROYAL BANQUET'],
    ['GF', 'MAIN LOBBY · CONFERENCE'],
  ];
  ctx.textAlign = 'left';
  for (let i = 0; i < rows.length; i++) {
    const ry = 108 + i * 36;
    ctx.fillStyle = '#f2cf71';
    ctx.font = '900 16px "Consolas", monospace';
    ctx.fillText(rows[i][0], 30, ry);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 15px "Manrope", sans-serif';
    ctx.fillText(rows[i][1], 80, ry);
    if (i < rows.length - 1) {
      ctx.fillStyle = 'rgba(148,163,184,0.18)';
      ctx.fillRect(28, ry + 11, 328, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCabinInfotainmentLcdTex() {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 512;
  const ctx = c.getContext('2d');
  // Sleek dark obsidian hotel multimedia glass UI
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#0c121c');
  g.addColorStop(0.55, '#111a28');
  g.addColorStop(1.0, '#0a0f18');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 384, 512);
  ctx.strokeStyle = '#c8a96e';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 368, 496);

  // Header brand crest
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2cf71';
  ctx.font = '800 18px "Manrope", sans-serif';
  ctx.fillText('HOTEL ROYAL INTERNATIONAL', 192, 44);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 12px "Manrope", sans-serif';
  ctx.fillText('A-33 KHAN JAHAN ALI ROAD · KHULNA', 192, 66);
  ctx.fillStyle = 'rgba(200,169,110,0.45)';
  ctx.fillRect(28, 80, 328, 2);

  // Live Khulna Weather & Local Time Card
  ctx.fillStyle = 'rgba(30,41,59,0.72)';
  ctx.fillRect(26, 96, 332, 92);
  ctx.strokeStyle = 'rgba(200,169,110,0.32)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(26, 96, 332, 92);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 40px "Manrope", sans-serif';
  ctx.fillText('29°C', 44, 152);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(164, 134, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 15px "Manrope", sans-serif';
  ctx.fillText('KHULNA · CLEAR SKY', 192, 134);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 12px "Manrope", sans-serif';
  ctx.fillText('HUMIDITY 64% · WELCOME', 192, 158);

  // Featured Hotel Amenities Quick Guide
  ctx.fillStyle = '#f2cf71';
  ctx.font = '800 13px "Manrope", sans-serif';
  ctx.fillText('GUEST AMENITIES & DINING', 30, 222);

  const items = [
    ['10F', 'ROYAL INFINITY SKY LOUNGE', 'OPEN UNTIL 11:30 PM'],
    ['05F', 'ROYAL SPA, SAUNA & SALON', 'BOOKING EXT. 501'],
    ['04F', 'FITNESS GYM & TERRACE', '06:00 AM – 10:00 PM'],
    ['02F', 'SAPPHIRE ROYAL BANQUET', 'CONFERENCE & DINING'],
  ];
  for (let i = 0; i < items.length; i++) {
    const iy = 248 + i * 50;
    ctx.fillStyle = 'rgba(200,169,110,0.16)';
    ctx.fillRect(28, iy - 16, 46, 26);
    ctx.fillStyle = '#f2cf71';
    ctx.font = '900 14px "Consolas", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(items[i][0], 51, iy + 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '700 14px "Manrope", sans-serif';
    ctx.fillText(items[i][1], 86, iy - 2);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 11px "Manrope", sans-serif';
    ctx.fillText(items[i][2], 86, iy + 15);
  }

  // Bottom Wi-Fi & Status Bar
  ctx.fillStyle = 'rgba(200,169,110,0.32)';
  ctx.fillRect(28, 444, 328, 1.5);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 12px "Manrope", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('COMPLIMENTARY WI-FI:  ROYAL_GUEST', 192, 468);
  ctx.fillStyle = '#34d399';
  ctx.font = '700 11px "Manrope", sans-serif';
  ctx.fillText('● CAR 1 & CAR 2 IN NORMAL SERVICE · CCTV ACTIVE', 192, 490);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFireExitArrowTex(label = 'EXIT ↓ GROUND') {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#065f46';
  ctx.fillRect(0, 0, 384, 128);
  ctx.strokeStyle = '#d1fae5';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 372, 116);
  // Crisp running-person / stair-exit glyph
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(24, 24, 52, 80);
  ctx.fillStyle = '#065f46';
  ctx.beginPath();
  ctx.arc(50, 42, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(46, 52, 8, 22);
  ctx.fillRect(36, 74, 12, 20);
  ctx.fillRect(52, 74, 12, 20);
  ctx.fillStyle = '#ecfdf5';
  ctx.textAlign = 'left';
  ctx.font = '900 34px "Manrope", sans-serif';
  ctx.fillText(label, 96, 76);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCopPanelTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 640;
  const ctx = c.getContext('2d');
  // Hairline satin dark-titanium Car Operating Panel (COP) faceplate
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#2c323b');
  g.addColorStop(0.5, '#434b56');
  g.addColorStop(1, '#262c34');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 640);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 632);

  // Top Engraved Spec Header
  ctx.fillStyle = '#e6c25b';
  ctx.font = '800 15px "Manrope", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText("HOTEL ROYAL INT'L", 128, 34);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 10px "Manrope", sans-serif';
  ctx.fillText('CAPACITY 1000 KG · 13 PERSONS', 128, 52);

  // Dark recess window for live floor indicator
  ctx.fillStyle = '#070a0f';
  ctx.fillRect(28, 68, 200, 72);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 68, 200, 72);

  // 2-Column Backlit Circular Floor Push-Buttons (RF..GF)
  const labels = ['RF', '10', '09', '08', '07', '06', '05', '04', '03', '02', 'GF', '◄|►', '►|◄', '🔔'];
  for (let i = 0; i < labels.length; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const bx = col === 0 ? 78 : 178;
    const by = 186 + row * 56;
    const isAlarm = labels[i] === '🔔';
    ctx.beginPath();
    ctx.arc(bx, by, 21, 0, Math.PI * 2);
    ctx.fillStyle = isAlarm ? '#7f1d1d' : '#18212f';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = isAlarm ? '#f87171' : '#e6c25b';
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 15px "Manrope", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels[i], bx, by + 1);
  }
  // Intercom speaker grill slits at bottom
  ctx.fillStyle = '#0f172a';
  for (let y = 574; y <= 610; y += 8) {
    ctx.fillRect(56, y, 144, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStairFloorPlaqueTex(floorLabel, subLabel) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#18202c';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 180);
  ctx.fillStyle = '#047857';
  ctx.fillRect(22, 26, 98, 140);
  ctx.fillStyle = '#ffffff';
  for (let s = 0; s < 4; s++) {
    ctx.fillRect(36 + s * 16, 132 - s * 22, 64 - s * 16, 14);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 50px "Manrope", sans-serif';
  ctx.fillText(floorLabel, 142, 86);
  ctx.fillStyle = '#e2b84a';
  ctx.font = '700 22px "Manrope", sans-serif';
  ctx.fillText(subLabel, 142, 138);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHallSignTex(title, sub) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#141a24';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 120);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5d061';
  ctx.font = '900 36px "Manrope", sans-serif';
  ctx.fillText(title, 256, 54);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 21px "Manrope", sans-serif';
  ctx.fillText(sub, 256, 96);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDynamicLedDisplay(initialCode = 'GF') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  let lastKey = '';

  function redraw(code, dir = 0) {
    const key = `${code}|${dir}`;
    if (key === lastKey) return;
    lastKey = key;
    ctx.fillStyle = '#070a0f';
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 250, 90);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.09)';
    for (let x = 16; x < 244; x += 12) {
      for (let y = 16; y < 84; y += 12) {
        ctx.fillRect(x, y, 4, 4);
      }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ff5252';
    ctx.font = '900 46px "Consolas", "Courier New", monospace';
    ctx.fillText(code, 98, 50);
    const arrow = dir > 0 ? '▲' : (dir < 0 ? '▼' : '●');
    ctx.fillStyle = dir > 0 ? '#4ade80' : (dir < 0 ? '#fbbf24' : '#ff5252');
    ctx.shadowColor = ctx.fillStyle;
    ctx.font = '900 38px "Manrope", sans-serif';
    ctx.fillText(arrow, 198, 50);
    ctx.shadowBlur = 0;
    tex.needsUpdate = true;
  }

  redraw(initialCode, 0);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.94,
    roughness: 0.16,
    metalness: 0.1,
  });
  mat.userData.dynamicMat = true;
  return { mat, redraw };
}

export function getVerticalRealMats() {
  if (_vertMats) return _vertMats;
  const travTex = makeTravertineFallbackTex();
  const granTex = makeBlackGalaxyFallbackTex();
  const plastTex = makeVenetianPlasterTex();
  const teakTex = makeBurmeseTeakTex();
  const brushedTex = makeBrushedStainlessDoorTex();
  const brushedRoughTex = makeBrushedDoorRoughnessTex();
  const brushedNormTex = makeBrushedMetalNormalTex();
  const cabinCrestTex = makeCabinCrestPlaqueTex();
  const fireHoseLblTex = makeFireHoseLabelTex();
  const lift1BadgeTex = makeLiftNumberBadgeTex('LIFT 01');
  const lift2BadgeTex = makeLiftNumberBadgeTex('LIFT 02');
  const auxCopTex = makeAuxCopTex();
  const intercomTex = makeIntercomGrilleTex();
  const sillTex = makeGroovedSillTex();
  const tactileTex = makeTactileStripTex();
  const certTex = makeSafetyCertificateTex();
  const exitTex = makeFireExitArrowTex('EXIT ↓ GROUND');
  const copTex = makeCopPanelTex();
  const carpetTex = makeRoyalCarpetRunnerTex();
  const mirrorTex = makeLuxuryEtchedMirrorTex();
  const dirTex = makeFloorDirectoryTex();
  const infoLcdTex = makeCabinInfotainmentLcdTex();

  _vertMats = {
    elevMarbleWall: new THREE.MeshStandardMaterial({
      color: 0xf4efe7,
      map: travTex,
      roughness: 0.62,
      metalness: 0.04,
    }),
    royalCarpetRunner: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: carpetTex,
      roughness: 0.90,
      metalness: 0.02,
    }),
    cabinMirror: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: mirrorTex,
      roughness: 0.08,
      metalness: 0.44,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.38,
    }),
    floorDirectory: new THREE.MeshStandardMaterial({
      map: dirTex,
      emissive: 0xffffff,
      emissiveMap: dirTex,
      emissiveIntensity: 0.22,
      roughness: 0.28,
      metalness: 0.14,
    }),
    cabinInfoLcd: new THREE.MeshStandardMaterial({
      map: infoLcdTex,
      emissive: 0xffffff,
      emissiveMap: infoLcdTex,
      emissiveIntensity: 0.56,
      roughness: 0.14,
      metalness: 0.12,
    }),
    blackGalaxy: new THREE.MeshPhysicalMaterial({
      color: 0xe6e6e8,
      map: granTex,
      roughness: 0.22,
      metalness: 0.12,
      clearcoat: 0.52,
      clearcoatRoughness: 0.18,
    }),
    venetianPlaster: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: plastTex,
      roughness: 0.78,
      metalness: 0.02,
      envMapIntensity: 0.32,
    }),
    cabinTeak: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: teakTex,
      roughness: 0.36,
      metalness: 0.06,
      clearcoat: 0.28,
      clearcoatRoughness: 0.24,
    }),
    brushedDoor: new THREE.MeshStandardMaterial({
      color: 0xece7de,
      map: brushedTex,
      roughnessMap: brushedRoughTex,
      normalMap: brushedNormTex,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughness: 0.52,
      metalness: 0.20,
      envMapIntensity: 0.28,
    }),
    cabinCrest: new THREE.MeshStandardMaterial({
      map: cabinCrestTex,
      emissive: 0xffffff,
      emissiveMap: cabinCrestTex,
      emissiveIntensity: 0.32,
      roughness: 0.22,
      metalness: 0.35,
    }),
    fireHoseLabel: new THREE.MeshStandardMaterial({
      map: fireHoseLblTex,
      roughness: 0.38,
    }),
    lift1Badge: new THREE.MeshStandardMaterial({
      map: lift1BadgeTex,
      emissive: 0xffffff,
      emissiveMap: lift1BadgeTex,
      emissiveIntensity: 0.38,
      roughness: 0.25,
    }),
    lift2Badge: new THREE.MeshStandardMaterial({
      map: lift2BadgeTex,
      emissive: 0xffffff,
      emissiveMap: lift2BadgeTex,
      emissiveIntensity: 0.38,
      roughness: 0.25,
    }),
    auxCopMat: new THREE.MeshStandardMaterial({
      map: auxCopTex,
      emissive: 0xffffff,
      emissiveMap: auxCopTex,
      emissiveIntensity: 0.44,
      roughness: 0.22,
      metalness: 0.35,
    }),
    intercomMat: new THREE.MeshStandardMaterial({
      map: intercomTex,
      emissive: 0xffffff,
      emissiveMap: intercomTex,
      emissiveIntensity: 0.30,
      roughness: 0.32,
      metalness: 0.40,
    }),
    liftFrame: new THREE.MeshStandardMaterial({
      color: 0xe2ddd4,
      normalMap: brushedNormTex,
      normalScale: new THREE.Vector2(0.14, 0.14),
      roughness: 0.48,
      metalness: 0.22,
      envMapIntensity: 0.32,
    }),
    superMirrorChrome: new THREE.MeshPhysicalMaterial({
      color: 0xe6ecf2,
      roughness: 0.06,
      metalness: 0.88,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.65,
    }),
    blackMirrorGlass: new THREE.MeshPhysicalMaterial({
      color: 0x161b24,
      roughness: 0.22,
      metalness: 0.46,
      clearcoat: 0.32,
      clearcoatRoughness: 0.26,
      envMapIntensity: 0.85,
    }),
    darkTitaniumHairline: new THREE.MeshStandardMaterial({
      color: 0x1f2530,
      map: brushedTex,
      normalMap: brushedNormTex,
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughness: 0.52,
      metalness: 0.34,
      envMapIntensity: 0.44,
    }),
    modernLedBlade: new THREE.MeshStandardMaterial({
      color: 0xfff8ec,
      emissive: 0xffe4b5,
      emissiveIntensity: 1.04,
      roughness: 0.24,
    }),
    whiteCarrara: new THREE.MeshPhysicalMaterial({
      color: 0xf1f3f6,
      map: plastTex,
      roughness: 0.16,
      metalness: 0.05,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    }),
    champagneBronze: new THREE.MeshPhysicalMaterial({
      color: 0xc8a96e,
      roughness: 0.30,
      metalness: 0.76,
      clearcoat: 0.20,
    }),
    sillMat: new THREE.MeshStandardMaterial({ map: sillTex, roughness: 0.32, metalness: 0.68 }),
    tactileStrip: new THREE.MeshStandardMaterial({ map: tactileTex, roughness: 0.52, metalness: 0.35 }),
    rubberAstragal: new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.88 }),
    irSensorStrip: new THREE.MeshStandardMaterial({ color: 0x0b0e13, roughness: 0.22, metalness: 0.35 }),
    shadowGap: new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.92 }),
    stepCoveLed: new THREE.MeshStandardMaterial({
      color: 0xfff3d8,
      emissive: 0xffd28a,
      emissiveIntensity: 0.92,
      roughness: 0.25,
    }),
    cabinCeilGlow: new THREE.MeshStandardMaterial({
      color: 0xfff9ea,
      emissive: 0xffebbf,
      emissiveIntensity: 1.38,
      roughness: 0.20,
    }),
    stairGlass: new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.05,
      metalness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
    }),
    shaftDark: new THREE.MeshStandardMaterial({ color: 0x171b21, roughness: 0.92, metalness: 0.05 }),
    stairDado: new THREE.MeshStandardMaterial({ color: 0x564e46, roughness: 0.78 }),
    safetyCert: new THREE.MeshStandardMaterial({ map: certTex, roughness: 0.66, metalness: 0.02 }),
    fireExitArrow: new THREE.MeshStandardMaterial({
      map: exitTex,
      emissive: 0x10b981,
      emissiveMap: exitTex,
      emissiveIntensity: 0.42,
      roughness: 0.35,
    }),
    copMat: new THREE.MeshStandardMaterial({
      map: copTex,
      emissive: 0xffffff,
      emissiveMap: copTex,
      emissiveIntensity: 0.34,
      roughness: 0.28,
      metalness: 0.52,
    }),
    fireRed: new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.34, metalness: 0.28 }),
    cctvRedDot: new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.2 }),
    lanternIdle: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.35 }),
    lanternUp: new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 1.85, roughness: 0.20 }),
    lanternDown: new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 1.85, roughness: 0.20 }),
    copBtnMetal: new THREE.MeshStandardMaterial({ color: 0xd4dae2, roughness: 0.28, metalness: 0.72 }),
    copBtnRingActive: new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.4,
      roughness: 0.16,
    }),
  };
  _vertMats.venetianPlaster.userData.uvScale = 2.05;
  _vertMats.elevMarbleWall.userData.uvScale = 2.2;
  _vertMats.blackGalaxy.userData.uvScale = 1.6;
  _vertMats.lanternIdle.userData.dynamicMat = true;
  _vertMats.lanternUp.userData.dynamicMat = true;
  _vertMats.lanternDown.userData.dynamicMat = true;
  _vertMats.copBtnRingActive.userData.dynamicMat = true;
  return _vertMats;
}

export function upgradeVerticalPhotoTextures(loadRoyalTex, attachDerivedPBRMaps) {
  const vm = getVerticalRealMats();
  loadRoyalTex('assets/royal_more/textures/royal_elev_travertine_wall.webp', [1, 1], (loaded) => {
    vm.elevMarbleWall.color.setHex(0xf5f0e8);
    vm.elevMarbleWall.map = loaded;
    vm.elevMarbleWall.roughness = 0.62;
    attachDerivedPBRMaps(vm.elevMarbleWall, loaded, { size: 512, strength: 1.05, roughBase: 0.62, roughSpread: 0.12, normalScale: 0.28 });
    vm.elevMarbleWall.needsUpdate = true;
  });
  loadRoyalTex('assets/royal_more/textures/royal_stair_black_galaxy.webp', [1, 1], (loaded) => {
    vm.blackGalaxy.color.setHex(0xf0f0f2);
    vm.blackGalaxy.map = loaded;
    attachDerivedPBRMaps(vm.blackGalaxy, loaded, { size: 512, strength: 1.15, roughBase: 0.20, roughSpread: 0.08, normalScale: 0.28 });
    vm.blackGalaxy.needsUpdate = true;
  });
  loadRoyalTex('assets/royal_more/textures/royal_suite_plaster.webp', [1, 1], (loaded) => {
    vm.venetianPlaster.color.setHex(0xffffff);
    vm.venetianPlaster.map = loaded;
    attachDerivedPBRMaps(vm.venetianPlaster, loaded, { size: 512, strength: 2.35, roughBase: 0.78, roughSpread: 0.16, normalScale: 0.68 });
    vm.venetianPlaster.needsUpdate = true;
  });
}

/* ============================================================================
 * SHARED PROCEDURAL HOTEL ELEVATOR AUDIO ENGINE (Chime + Door Glide + Motor Hum)
 * ========================================================================== */

export function createElevatorAudioSynth() {
  let ctx = null;
  let motorOsc1 = null;
  let motorOsc2 = null;
  let motorGain = null;
  let motorActive = false;

  function ensureCtx() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) ctx = new AC();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx.state === 'running' ? ctx : null;
    } catch {
      return null;
    }
  }

  function playButtonBeep() {
    const ac = ensureCtx();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1680, now);
      osc.frequency.exponentialRampToValueAtTime(1240, now + 0.055);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.045, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.075);
    } catch {}
  }

  function playDoorGlide(opening = true) {
    const ac = ensureCtx();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const dur = 0.62;
      const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.45;
      const src = ac.createBufferSource();
      src.buffer = buf;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(opening ? 460 : 580, now);
      filter.frequency.linearRampToValueAtTime(opening ? 640 : 340, now + dur);
      filter.Q.value = 2.6;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.026, now + 0.14);
      g.gain.linearRampToValueAtTime(0.018, now + dur - 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(ac.destination);
      src.start(now);
      src.stop(now + dur + 0.02);
    } catch {}
  }

  function playArrivalChime() {
    const ac = ensureCtx();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const notes = [
        { freq: 659.25, start: 0.0, dur: 0.58, vol: 0.085 }, // E5 ("Ding")
        { freq: 523.25, start: 0.26, dur: 0.82, vol: 0.095 }, // C5 ("Dong")
      ];
      for (const n of notes) {
        const osc = ac.createOscillator();
        const overtone = ac.createOscillator();
        const gain = ac.createGain();
        const og = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, now + n.start);
        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(n.freq * 2.0, now + n.start);
        og.gain.setValueAtTime(0.16, now + n.start);
        gain.gain.setValueAtTime(0.0001, now + n.start);
        gain.gain.exponentialRampToValueAtTime(n.vol, now + n.start + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
        osc.connect(gain);
        overtone.connect(og);
        og.connect(gain);
        gain.connect(ac.destination);
        osc.start(now + n.start);
        overtone.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.05);
        overtone.stop(now + n.start + n.dur + 0.05);
      }
    } catch {}
  }

  function setMotorHum(active) {
    if (active === motorActive) return;
    motorActive = active;
    const ac = ensureCtx();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      if (active) {
        if (!motorOsc1) {
          motorOsc1 = ac.createOscillator();
          motorOsc2 = ac.createOscillator();
          motorGain = ac.createGain();
          motorOsc1.type = 'sine';
          motorOsc2.type = 'triangle';
          motorOsc1.frequency.setValueAtTime(92, now);
          motorOsc2.frequency.setValueAtTime(138, now);
          motorGain.gain.setValueAtTime(0.0001, now);
          motorOsc1.connect(motorGain);
          motorOsc2.connect(motorGain);
          motorGain.connect(ac.destination);
          motorOsc1.start(now);
          motorOsc2.start(now);
        }
        motorGain.gain.cancelScheduledValues(now);
        motorGain.gain.setTargetAtTime(0.018, now, 0.16);
      } else if (motorGain) {
        motorGain.gain.cancelScheduledValues(now);
        motorGain.gain.setTargetAtTime(0.0001, now, 0.14);
      }
    } catch {}
  }

  return { playButtonBeep, playDoorGlide, playArrivalChime, setMotorHum };
}

/* ============================================================================
 * ARCHITECTURAL STAIRCASE HARDWARE HELPERS
 * ========================================================================== */

function addSlopedWaistSlab(parent, xCenter, width, zStart, yStart, zEnd, yEnd, thickness, mat) {
  const dz = zEnd - zStart;
  const dy = yEnd - yStart;
  const len = Math.hypot(dz, dy);
  const ang = Math.atan2(dy, dz);
  const g = new THREE.Group();
  g.position.set(xCenter, (yStart + yEnd) * 0.5 - thickness * 0.62, (zStart + zEnd) * 0.5);
  g.rotation.x = -ang;
  box(g, [width, thickness, len + 0.22], [0, 0, 0], mat, { uvScale: 2.0 });
  parent.add(g);
}

function addSlopedGlassPanel(parent, xCenter, zStart, yStart, zEnd, yEnd, panelH, mat) {
  const dz = zEnd - zStart;
  const dy = yEnd - yStart;
  const dzAbs = Math.abs(dz);
  const dirZ = dz >= 0 ? 1 : -1;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(dzAbs, dy);
  shape.lineTo(dzAbs, dy + panelH);
  shape.lineTo(0, panelH);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(xCenter - 0.009, yStart, zStart);
  mesh.rotation.y = dirZ > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
  mesh.castShadow = false;
  parent.add(mesh);
}

/**
 * Code-compliant wall-mounted handrail with cylindrical standoff brackets,
 * circular wall escutcheon rosettes, and 90° return-to-wall end caps!
 */
function addWallHandrailWithBrackets(parent, xWall, wallNormalX, zStart, yStart, zEnd, yEnd, radius, mat) {
  const offset = 0.088;
  const xRail = xWall + wallNormalX * offset;
  rodBetween(parent, [xRail, yStart, zStart], [xRail, yEnd, zEnd], radius, mat, 8);
  // 90° return-to-wall ends (top & bottom)
  rodBetween(parent, [xWall + wallNormalX * 0.01, yStart, zStart], [xRail, yStart, zStart], radius * 0.92, mat, 8);
  rodBetween(parent, [xWall + wallNormalX * 0.01, yEnd, zEnd], [xRail, yEnd, zEnd], radius * 0.92, mat, 8);
  // Standoff brackets & wall rosettes along flight
  const brackets = 4;
  for (let b = 0; b <= brackets; b++) {
    const t = b / brackets;
    const bz = THREE.MathUtils.lerp(zStart, zEnd, t);
    const by = THREE.MathUtils.lerp(yStart, yEnd, t);
    const rosette = cylinder(parent, 0.036, 0.038, 0.014, [xWall + wallNormalX * 0.007, by - 0.045, bz], mat, 10);
    rosette.rotation.z = Math.PI * 0.5;
    if (b > 0 && b < brackets) {
      rodBetween(parent, [xWall + wallNormalX * 0.01, by - 0.045, bz], [xRail, by - 0.045, bz], 0.011, mat, 6);
      rodBetween(parent, [xRail, by - 0.045, bz], [xRail, by, bz], 0.011, mat, 6);
    }
  }
}

/**
 * Machined chrome spider-clamps holding frameless glass balustrade panels to a vertical post!
 */
function addGlassClampBrackets(parent, xCenter, postBotY, zPos, mat) {
  for (const hOff of [0.28, 0.72]) {
    box(parent, [0.046, 0.048, 0.068], [xCenter, postBotY + hOff, zPos], mat);
  }
}

/**
 * Compact realistic red commercial fire extinguisher mounted in stairwell landing corner!
 */
function addWallFireExtinguisher(parent, x, y, z, vm, mats) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  // Wall mounting bracket
  box(g, [0.10, 0.36, 0.025], [0, 1.05, 0.015], mats.chrome);
  // Pressurized red steel cylinder body + rounded dome shoulder + pressure gauge & black discharge hose
  cylinder(g, 0.072, 0.072, 0.44, [0, 1.02, 0.095], vm.fireRed, 12);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), vm.fireRed);
  dome.position.set(0, 1.24, 0.095);
  g.add(dome);
  cylinder(g, 0.020, 0.024, 0.06, [0, 1.32, 0.095], mats.chrome, 8);
  box(g, [0.09, 0.018, 0.018], [0.03, 1.35, 0.095], vm.rubberAstragal);
  cylinder(g, 0.010, 0.012, 0.34, [0.078, 1.12, 0.095], vm.rubberAstragal, 6);
  // White instruction label band
  cylinder(g, 0.074, 0.074, 0.14, [0, 1.04, 0.095], mats.crispWhite, 12);
  parent.add(g);
}

/**
 * Adds a real 3D glass-fronted commercial red Fire-Hose Reel Cabinet (standard in Bangladeshi 10-story hotels!).
 */
function addFireHoseReelCabinet(parent, x, y, z, rotY, vm, mats) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  // Red powder-coated steel cabinet box + recessed inner bay + visible red hose reel drum + glass inspection door
  box(g, [0.56, 0.68, 0.14], [0, 1.38, 0.07], vm.fireRed);
  box(g, [0.46, 0.56, 0.08], [0, 1.38, 0.105], vm.shaftDark);
  // Coiled fire hose reel drum + brass nozzle inside the cabinet
  cylinder(g, 0.17, 0.17, 0.06, [0, 1.38, 0.115], vm.fireRed, 14).rotation.x = Math.PI * 0.5;
  cylinder(g, 0.065, 0.065, 0.072, [0, 1.38, 0.118], vm.champagneBronze, 10).rotation.x = Math.PI * 0.5;
  cylinder(g, 0.015, 0.022, 0.16, [0.16, 1.24, 0.12], vm.champagneBronze, 8);
  // Clear glass viewing window + chrome door handle
  box(g, [0.42, 0.44, 0.012], [0, 1.40, 0.145], vm.stairGlass, { castShadow: false });
  box(g, [0.022, 0.10, 0.026], [0.24, 1.38, 0.152], mats.chrome);
  // Crisp readable `FIRE HOSE REEL` printed door header plate
  const fhHeader = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.075), vm.fireHoseLabel);
  fhHeader.position.set(0, 1.655, 0.152);
  g.add(fhHeader);
  parent.add(g);
}

/* ============================================================================
 * 1. GRAND PODIUM ARCHITECTURAL U-STAIRCASE + 3D RECESSED RECEPTION ELEVATOR
 * ========================================================================== */

export function buildGrandPodiumStaircaseAndLift(interiorG, mats, ftLobby) {
  const vm = getVerticalRealMats();

  // --- A) PODIUM RECEPTION ELEVATOR (GF 0.25, 2F 4.05, 3F 7.85 at x = -6.4 with Travertine Cladding & Recessed Pockets!) ---
  const podiumDoorPairs = [];
  const podiumLed = createDynamicLedDisplay('GF');

  for (const [eIdx, fy] of [0.25, 4.05, 7.85].entries()) {
    const doorW = 1.44;
    const doorH = 2.24;
    const cx = -6.4;
    const wallFrontZ = -9.20;

    // Photorealistic Crema-Marfil Travertine & Champagne-Bronze Lobby Wall Piers (true recessed door pocket!)
    box(interiorG, [1.12, 3.48, 0.10], [-7.68, fy + 1.74, wallFrontZ], vm.elevMarbleWall, { uvScale: 2.2 });
    box(interiorG, [1.42, 3.48, 0.10], [-4.97, fy + 1.74, wallFrontZ], vm.elevMarbleWall, { uvScale: 2.2 });
    box(interiorG, [1.48, 1.24, 0.10], [cx, fy + doorH + 0.62, wallFrontZ], vm.elevMarbleWall, { uvScale: 2.2 });
    box(interiorG, [0.06, 3.48, 0.42], [-8.21, fy + 1.74, wallFrontZ - 0.21], vm.elevMarbleWall, { uvScale: 2.2 });
    box(interiorG, [0.06, 3.48, 0.42], [-4.29, fy + 1.74, wallFrontZ - 0.21], vm.elevMarbleWall, { uvScale: 2.2 });
    // Polished Black Galaxy Granite Baseboard Skirting
    box(interiorG, [1.10, 0.13, 0.12], [-7.68, fy + 0.065, wallFrontZ + 0.01], vm.blackGalaxy, { uvScale: 1.5 });
    box(interiorG, [1.40, 0.13, 0.12], [-4.97, fy + 0.065, wallFrontZ + 0.01], vm.blackGalaxy, { uvScale: 1.5 });
    for (const gx of [-8.18, -4.30]) {
      box(interiorG, [0.08, 3.48, 0.13], [gx, fy + 1.74, wallFrontZ + 0.02], vm.champagneBronze);
    }

    // Modern Smoked Black-Titanium Glossy Mirror-Steel Cabin Alcove (sleek dark smoked sheen w/ subtle reflection!)
    box(interiorG, [doorW + 0.24, doorH + 0.06, 0.04], [cx, fy + doorH * 0.5, -9.56], vm.darkTitaniumHairline);
    box(interiorG, [0.04, doorH + 0.06, 0.30], [cx - doorW * 0.5 - 0.10, fy + doorH * 0.5, -9.42], vm.darkTitaniumHairline);
    box(interiorG, [0.04, doorH + 0.06, 0.30], [cx + doorW * 0.5 + 0.10, fy + doorH * 0.5, -9.42], vm.darkTitaniumHairline);
    // Warm understated vertical frosted LED light coves recessed neatly in bronze channels flanking the smoked mirror!
    for (const mx of [cx - 0.62, cx + 0.62]) {
      box(interiorG, [0.026, 1.32, 0.018], [mx, fy + 1.52, -9.528], vm.champagneBronze);
      box(interiorG, [0.012, 1.28, 0.020], [mx, fy + 1.52, -9.520], vm.stepCoveLed, { castShadow: false });
    }
    // Lower live Smoked Black-Titanium dado panel below handrail + upper smoked-tint mirror glass above handrail!
    const podLowerSmoked = createLiveMirrorGlass(doorW - 0.24, 0.68, {
      res: 256,
      tint: 0xc8d2de,
      baseTint: 0x171d28,
      reflectMix: 0.28,
      brushedStrength: 0.036,
      etchStrength: 0.16,
      coveGlow: 0.16,
      maxDist: 8.5,
    });
    podLowerSmoked.position.set(cx, fy + 0.54, -9.518);
    interiorG.add(podLowerSmoked);
    box(interiorG, [doorW - 0.18, 0.020, 0.022], [cx, fy + 0.92, -9.514], vm.champagneBronze);
    const podLiveMir = createLiveMirrorGlass(doorW - 0.24, 1.24, {
      res: 384,
      tint: 0xd8e1ec,
      baseTint: 0x1d2431,
      reflectMix: 0.48,
      brushedStrength: 0.024,
      etchStrength: 0.0,
      coveGlow: 0.18,
      maxDist: 8.5,
    });
    podLiveMir.position.set(cx, fy + 1.56, -9.515);
    interiorG.add(podLiveMir);
    box(interiorG, [doorW + 0.06, 0.16, 0.022], [cx, fy + 0.09, -9.52], vm.liftFrame);
    box(interiorG, [doorW - 0.16, 0.012, 0.014], [cx, fy + 0.018, -9.50], vm.stepCoveLed, { castShadow: false });
    cylinder(interiorG, 0.019, 0.019, doorW - 0.18, [cx, fy + 0.90, -9.46], vm.liftFrame, 12).rotation.z = Math.PI * 0.5;
    for (const hx of [cx - 0.46, cx + 0.46]) {
      rodBetween(interiorG, [hx, fy + 0.90, -9.54], [hx, fy + 0.90, -9.46], 0.011, vm.liftFrame, 8);
      cylinder(interiorG, 0.028, 0.028, 0.012, [hx, fy + 0.90, -9.532], vm.champagneBronze, 10).rotation.x = Math.PI * 0.5;
    }
    // Dark Smoked Titanium Ceiling w/ Champagne-Bronze Framed 2-Pane Warm Frosted LED Diffuser + Carrara Floor Inlay!
    box(interiorG, [doorW + 0.10, 0.04, 0.28], [cx, fy + doorH - 0.02, -9.43], vm.darkTitaniumHairline);
    box(interiorG, [doorW - 0.14, 0.018, 0.15], [cx, fy + doorH - 0.036, -9.43], vm.champagneBronze);
    box(interiorG, [doorW - 0.22, 0.022, 0.11], [cx, fy + doorH - 0.040, -9.43], vm.cabinCeilGlow, { castShadow: false });
    box(interiorG, [0.022, 0.024, 0.14], [cx, fy + doorH - 0.041, -9.43], vm.champagneBronze);
    box(interiorG, [doorW + 0.14, 0.02, 0.30], [cx, fy + 0.01, -9.42], vm.blackGalaxy, { uvScale: 1.4 });
    box(interiorG, [doorW - 0.26, 0.022, 0.16], [cx, fy + 0.012, -9.41], vm.whiteCarrara, { uvScale: 1.4 });
    // Warm recessed ceiling architectural wall-washing LED cove slot at top of travertine lift wall!
    box(interiorG, [3.86, 0.016, 0.032], [-6.24, fy + 3.44, wallFrontZ + 0.08], vm.champagneBronze);
    box(interiorG, [3.76, 0.014, 0.018], [-6.24, fy + 3.432, wallFrontZ + 0.08], vm.stepCoveLed, { castShadow: false });

    // Deep Satin Brushed-Stainless Portal Jambs + Champagne-Bronze Trim + IR Door Safety Strips
    box(interiorG, [0.15, doorH + 0.16, 0.18], [cx - doorW * 0.5 - 0.075, fy + (doorH + 0.16) * 0.5, wallFrontZ + 0.02], vm.liftFrame);
    box(interiorG, [0.15, doorH + 0.16, 0.18], [cx + doorW * 0.5 + 0.075, fy + (doorH + 0.16) * 0.5, wallFrontZ + 0.02], vm.liftFrame);
    box(interiorG, [doorW + 0.30, 0.16, 0.18], [cx, fy + doorH + 0.08, wallFrontZ + 0.02], vm.liftFrame);
    box(interiorG, [0.042, doorH + 0.22, 0.20], [cx - doorW * 0.5 - 0.162, fy + (doorH + 0.22) * 0.5, wallFrontZ + 0.02], vm.champagneBronze);
    box(interiorG, [0.042, doorH + 0.22, 0.20], [cx + doorW * 0.5 + 0.162, fy + (doorH + 0.22) * 0.5, wallFrontZ + 0.02], vm.champagneBronze);
    box(interiorG, [doorW + 0.36, 0.048, 0.20], [cx, fy + doorH + 0.185, wallFrontZ + 0.02], vm.champagneBronze);
    // Infrared safety light-curtain bars along inner door jambs + top hanger track
    box(interiorG, [0.018, doorH - 0.06, 0.025], [cx - doorW * 0.5 + 0.01, fy + doorH * 0.5, wallFrontZ - 0.03], vm.irSensorStrip);
    box(interiorG, [0.018, doorH - 0.06, 0.025], [cx + doorW * 0.5 - 0.01, fy + doorH * 0.5, wallFrontZ - 0.03], vm.irSensorStrip);
    box(interiorG, [doorW + 0.04, 0.045, 0.08], [cx, fy + doorH - 0.02, wallFrontZ - 0.05], vm.irSensorStrip);
    // Grooved extruded aluminum floor door-sill track
    const sill = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.08, 0.020, 0.18), vm.sillMat);
    sill.position.set(cx, fy + 0.012, wallFrontZ + 0.02);
    interiorG.add(sill);

    // Real 3D Biparting Brushed-Stainless Sliding Door Leaves (`noMerge = true`)
    const leafW = doorW * 0.5 - 0.006;
    const leftLeaf = new THREE.Group();
    leftLeaf.position.set(cx - leafW * 0.5 - 0.003, fy + doorH * 0.5, wallFrontZ - 0.085);
    leftLeaf.userData.noMerge = true;
    box(leftLeaf, [leafW, doorH - 0.02, 0.040], [0, 0, 0], vm.brushedDoor);
    box(leftLeaf, [0.018, doorH - 0.02, 0.046], [leafW * 0.5 - 0.005, 0, 0], vm.rubberAstragal);
    interiorG.add(leftLeaf);

    const rightLeaf = new THREE.Group();
    rightLeaf.position.set(cx + leafW * 0.5 + 0.003, fy + doorH * 0.5, wallFrontZ - 0.085);
    rightLeaf.userData.noMerge = true;
    box(rightLeaf, [leafW, doorH - 0.02, 0.040], [0, 0, 0], vm.brushedDoor);
    box(rightLeaf, [0.018, doorH - 0.02, 0.046], [-leafW * 0.5 + 0.005, 0, 0], vm.rubberAstragal);
    interiorG.add(rightLeaf);

    podiumDoorPairs.push({
      floorY: fy,
      leftLeaf,
      rightLeaf,
      leftClosedX: cx - leafW * 0.5 - 0.003,
      rightClosedX: cx + leafW * 0.5 + 0.003,
      slideDist: leafW * 0.88,
    });

    // 3D Beveled Shadow-Box Header Signboard + Live Red Dot-Matrix LED Floor Indicator + Arrival Hall Lantern!
    const podSignTex = makeHallSignTex('PODIUM ELEVATOR', 'GF LOBBY · 2F BANQUET · 3F SUITES');
    box(interiorG, [1.56, 0.34, 0.042], [cx, fy + 3.12, wallFrontZ + 0.06], vm.champagneBronze);
    const podSignPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(1.48, 0.28),
      new THREE.MeshStandardMaterial({ map: podSignTex, emissive: 0xffffff, emissiveMap: podSignTex, emissiveIntensity: 0.34 }),
    );
    podSignPlate.position.set(cx, fy + 3.12, wallFrontZ + 0.085);
    interiorG.add(podSignPlate);

    box(interiorG, [0.64, 0.25, 0.048], [cx, fy + 2.70, wallFrontZ + 0.06], vm.shaftDark);
    box(interiorG, [0.66, 0.024, 0.054], [cx, fy + 2.825, wallFrontZ + 0.06], vm.champagneBronze);
    const indMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.21), podiumLed.mat);
    indMesh.position.set(cx, fy + 2.70, wallFrontZ + 0.088);
    interiorG.add(indMesh);

    // Illuminated Directional Arrival Hall Lantern (`▲ / ▼`) beside the Podium Lift Portal!
    box(interiorG, [0.11, 0.26, 0.036], [-7.36, fy + 2.12, wallFrontZ + 0.06], vm.champagneBronze);
    const podUpLamp = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.064, 3), eIdx === 0 ? vm.lanternUp : vm.lanternIdle);
    podUpLamp.position.set(-7.36, fy + 2.175, wallFrontZ + 0.084);
    interiorG.add(podUpLamp);
    const podDnLamp = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.064, 3), vm.lanternIdle);
    podDnLamp.position.set(-7.36, fy + 2.065, wallFrontZ + 0.084);
    podDnLamp.rotation.z = Math.PI;
    interiorG.add(podDnLamp);

    // Sculpted Brushed-Bronze Hall Call Console w/ Tactile Metallic Push-Button Rings & Fireman/VIP Key Cylinder!
    box(interiorG, [0.16, 0.40, 0.032], [-5.22, fy + 1.20, wallFrontZ + 0.06], vm.champagneBronze);
    box(interiorG, [0.125, 0.35, 0.038], [-5.22, fy + 1.20, wallFrontZ + 0.065], vm.shaftDark);
    if (eIdx < 2) {
      const pUpR = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.0042, 8, 16), vm.copBtnMetal);
      pUpR.position.set(-5.22, fy + 1.28, wallFrontZ + 0.087);
      interiorG.add(pUpR);
      cylinder(interiorG, 0.017, 0.017, 0.014, [-5.22, fy + 1.28, wallFrontZ + 0.085], mats.ledWarm, 12).rotation.x = Math.PI * 0.5;
    }
    if (eIdx > 0) {
      const pDnR = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.0042, 8, 16), vm.copBtnMetal);
      pDnR.position.set(-5.22, fy + 1.16, wallFrontZ + 0.087);
      interiorG.add(pDnR);
      cylinder(interiorG, 0.017, 0.017, 0.014, [-5.22, fy + 1.16, wallFrontZ + 0.085], mats.ledWarm, 12).rotation.x = Math.PI * 0.5;
    }
    cylinder(interiorG, 0.012, 0.012, 0.016, [-5.22, fy + 1.06, wallFrontZ + 0.085], vm.champagneBronze, 10).rotation.x = Math.PI * 0.5;

    // Flanking Warm Champagne-Bronze Architectural Wall Sconces on the Travertine Lobby Piers!
    for (const sx of [-7.82, -4.86]) {
      box(interiorG, [0.08, 0.28, 0.06], [sx, fy + 1.98, wallFrontZ + 0.065], vm.champagneBronze);
      cylinder(interiorG, 0.048, 0.056, 0.22, [sx, fy + 2.02, wallFrontZ + 0.11], ftLobby.amberSconceMat, 10);
    }

    // Overhead Recessed Lobby Waiting Downlight & Woven Antique-Gold Bordered Hotel Carpet Runner!
    cylinder(interiorG, 0.11, 0.13, 0.03, [cx, fy + 3.44, -8.45], vm.liftFrame, 12);
    cylinder(interiorG, 0.08, 0.08, 0.034, [cx, fy + 3.432, -8.45], mats.ledWarm, 10);
    const podRug = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.022, 1.24), vm.royalCarpetRunner);
    podRug.position.set(cx, fy + 0.023, -8.48);
    podRug.receiveShadow = true;
    interiorG.add(podRug);
  }

  // --- B) ARCHITECTURAL TRAVERTINE + VERTICAL FLUTED TEAK STAIRWELL FEATURE DIVIDER WALL (`x = -4.2`) ---
  // Replaces noisy brown hammered-gold slab with refined luxury hotel travertine & warm fluted Burmese teak!
  box(interiorG, [0.16, 11.2, 6.4], [-4.2, 5.8, -6.5], vm.elevMarbleWall, { uvScale: 2.4 });
  box(interiorG, [0.18, 11.2, 0.08], [-4.2, 5.8, -3.30], vm.champagneBronze);
  // Warm vertical fluted teak louver bay inlaid along the West lobby-facing side + 3 crisp warm architectural LED light channels!
  box(interiorG, [0.02, 10.6, 5.6], [-4.29, 5.75, -6.5], vm.shaftDark);
  const teakLedZs = [-8.19, -6.43, -4.67];
  for (let sz = -9.15; sz <= -3.85; sz += 0.16) {
    if (teakLedZs.some((lz) => Math.abs(sz - lz) < 0.09)) continue;
    box(interiorG, [0.045, 10.5, 0.075], [-4.30, 5.75, sz], vm.cabinTeak, { uvScale: 1.8 });
  }
  for (const lz of teakLedZs) {
    box(interiorG, [0.040, 10.45, 0.068], [-4.30, 5.75, lz], vm.champagneBronze);
    box(interiorG, [0.048, 10.35, 0.024], [-4.308, 5.75, lz], vm.stepCoveLed, { castShadow: false });
  }
  // Subtle champagne-bronze horizontal floor-belt reveals on the stair-facing East side (`x = -4.115`)
  for (const by of [0.25, 4.05, 7.85]) {
    box(interiorG, [0.025, 0.10, 6.32], [-4.115, by + 0.05, -6.5], vm.blackGalaxy, { uvScale: 1.5 });
  }

  // --- C) GRAND PODIUM ARCHITECTURAL U-STAIRCASE (GF 0.25 -> 2F 4.05 -> 3F 7.85) ---
  const buildPodiumStairFlight = (yBot, yTop, flIdx) => {
    const yMid = (yBot + yTop) * 0.5;
    const steps = 12;
    const zFront = -3.6;
    const zTurn = -8.2;
    const stepD = Math.abs(zTurn - zFront) / steps;
    const stepH = (yMid - yBot) / steps;

    // 1) Solid Structural Sloped Venetian-Plaster Concrete Waist-Slab Soffits + Closed Outer Stringer Beam + Flush Mid-Landing Fascia!
    addSlopedWaistSlab(interiorG, -3.22, 1.78, zFront, yBot, zTurn, yMid, 0.22, vm.venetianPlaster);
    addSlopedWaistSlab(interiorG, -1.38, 1.78, zTurn, yMid, zFront, yTop, 0.22, vm.venetianPlaster);
    // Closed architectural sloped side stringer fascia along the open East edge (`x = -0.49`) — eliminates any jagged step sawtooth!
    addSlopedWaistSlab(interiorG, -0.49, 0.08, zTurn, yMid + 0.14, zFront, yTop + 0.14, 0.34, vm.venetianPlaster);
    // Seamless plastered mid-landing carriage fascia cleanly wrapping the landing edge (`yMid - 0.24 .. yMid + 0.01`)
    box(interiorG, [3.74, 0.24, 1.52], [-2.30, yMid - 0.13, -8.92], vm.venetianPlaster, { uvScale: 2.0 });
    box(interiorG, [3.76, 0.024, 1.54], [-2.30, yMid - 0.24, -8.92], vm.champagneBronze);

    // Sculpted Heavy Architectural Starting Newel Post w/ Base Escutcheon & Bronze Dome Finial at Foot of Staircase!
    cylinder(interiorG, 0.036, 0.042, 0.98, [-2.30, yBot + 0.49, zFront + 0.04], vm.liftFrame, 14);
    cylinder(interiorG, 0.068, 0.076, 0.036, [-2.30, yBot + 0.018, zFront + 0.04], vm.champagneBronze, 14);
    const startCap = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), vm.champagneBronze);
    startCap.position.set(-2.30, yBot + 0.99, zFront + 0.04);
    interiorG.add(startCap);

    // Tactile brushed-brass warning strip at bottom approach (`z = -3.38`) & top landing exit (`z = -3.38, yTop`)!
    box(interiorG, [1.72, 0.010, 0.28], [-3.22, yBot + 0.008, -3.38], vm.tactileStrip);
    box(interiorG, [1.72, 0.010, 0.28], [-1.38, yTop + 0.008, -3.38], vm.tactileStrip);

    // 2) Lower Flight (West side x = -3.22: zFront -> zTurn, yBot -> yMid)
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const sz = THREE.MathUtils.lerp(zFront, zTurn, (i + 0.5) / steps);
      const syTop = yBot + (i + 1) * stepH;
      // Honed warm cream riser + dark bullnose shadow-gap + understated 2700K step LED cove + Black Galaxy granite tread + dual brass/rubber nosing!
      box(interiorG, [1.74, stepH, stepD * 0.94], [-3.22, syTop - stepH * 0.5 - 0.022, sz], vm.venetianPlaster, { uvScale: 1.8 });
      box(interiorG, [1.75, 0.018, 0.028], [-3.22, syTop - 0.048, sz + stepD * 0.48], vm.shadowGap);
      box(interiorG, [1.66, 0.008, 0.012], [-3.22, syTop - 0.042, sz + stepD * 0.495], vm.stepCoveLed, { castShadow: false });
      box(interiorG, [1.78, 0.040, stepD + 0.036], [-3.22, syTop - 0.020, sz + 0.016], vm.blackGalaxy, { uvScale: 1.2 });
      box(interiorG, [1.72, 0.009, 0.022], [-3.22, syTop + 0.002, sz + stepD * 0.5 + 0.015], vm.champagneBronze);
      box(interiorG, [1.72, 0.008, 0.012], [-3.22, syTop + 0.002, sz + stepD * 0.5 - 0.012], vm.rubberAstragal);
      // Subtle recessed architectural step wall-wash lamp every 3rd step along West feature wall
      if (i % 3 === 1) {
        box(interiorG, [0.028, 0.072, 0.16], [-4.10, syTop + 0.18, sz], vm.liftFrame);
        box(interiorG, [0.032, 0.042, 0.12], [-4.095, syTop + 0.18, sz], vm.stepCoveLed, { castShadow: false });
      }
      // Anchored vertical stainless baluster post + gold base collar + machined chrome glass clamps!
      if (i === 0 || i === 4 || i === 8 || i === steps - 1) {
        const postY = yBot + t0 * (yMid - yBot);
        const pz = sz + stepD * 0.3;
        cylinder(interiorG, 0.022, 0.026, 0.94, [-2.30, postY + 0.47, pz], vm.liftFrame, 10);
        cylinder(interiorG, 0.045, 0.050, 0.026, [-2.30, postY + 0.013, pz], vm.champagneBronze, 10);
        addGlassClampBrackets(interiorG, -2.30, postY, pz, vm.liftFrame);
      }
    }

    // 3) Sculpted Mid-Landing Platform (`z = -9.62 .. -8.20`, y = yMid) w/ Compass Medallion, Travertine Wainscot, Sconces & Framed Plaque!
    box(interiorG, [3.66, 0.14, 1.46], [-2.30, yMid - 0.07, -8.92], vm.blackGalaxy, { uvScale: 1.4 });
    box(interiorG, [3.12, 0.018, 1.04], [-2.30, yMid + 0.008, -8.92], vm.elevMarbleWall, { uvScale: 2.0 });
    box(interiorG, [3.20, 0.014, 1.12], [-2.30, yMid + 0.005, -8.92], vm.champagneBronze);
    // Polished Black-Galaxy & Champagne-Bronze Geometric Diamond Compass Centerpiece inlaid on Mid-Landing!
    const mlDiaOut = box(interiorG, [0.54, 0.021, 0.54], [-2.30, yMid + 0.010, -8.92], vm.champagneBronze);
    mlDiaOut.rotation.y = Math.PI * 0.25;
    const mlDiaIn = box(interiorG, [0.42, 0.023, 0.42], [-2.30, yMid + 0.011, -8.92], vm.blackGalaxy, { uvScale: 1.2 });
    mlDiaIn.rotation.y = Math.PI * 0.25;
    // Crema-Marfil Travertine Lower Wainscot + Black-Galaxy Baseboard + Champagne-Bronze Chair-Rail on Mid-Landing Wall!
    box(interiorG, [3.68, 1.16, 0.034], [-2.30, yMid + 0.58, -9.575], vm.elevMarbleWall, { uvScale: 2.2 });
    box(interiorG, [3.68, 0.042, 0.048], [-2.30, yMid + 1.18, -9.568], vm.champagneBronze);
    box(interiorG, [3.66, 0.14, 0.045], [-2.30, yMid + 0.07, -9.565], vm.blackGalaxy, { uvScale: 1.4 });
    const wf = createWainscotPanelFrame(mats, 2.2, 0.96);
    wf.position.set(-2.30, yMid + 1.72, -9.55);
    interiorG.add(wf);
    // Matching Recessed Fluted Burmese Teak Architectural Feature Niche w/ Flanking Warm Vertical LED Coves behind the Mid-Landing Plaque!
    box(interiorG, [1.84, 0.90, 0.018], [-2.30, yMid + 1.72, -9.565], vm.shaftDark);
    for (let tx = -3.14; tx <= -1.46; tx += 0.12) {
      box(interiorG, [0.055, 0.88, 0.032], [tx, yMid + 1.72, -9.558], vm.cabinTeak, { uvScale: 1.6 });
    }
    for (const cxLed of [-3.24, -1.36]) {
      box(interiorG, [0.028, 0.92, 0.034], [cxLed, yMid + 1.72, -9.552], vm.champagneBronze);
      box(interiorG, [0.014, 0.88, 0.038], [cxLed, yMid + 1.72, -9.546], vm.stepCoveLed, { castShadow: false });
    }
    // Subtle warm linear LED diffuser tucked under the mid-landing soffit edge (`z = -8.20`)
    box(interiorG, [3.56, 0.014, 0.018], [-2.30, yMid - 0.244, -8.20], vm.stepCoveLed, { castShadow: false });
    for (const sx of [-3.45, -1.15]) {
      box(interiorG, [0.09, 0.24, 0.08], [sx, yMid + 1.88, -9.53], vm.champagneBronze);
      cylinder(interiorG, 0.055, 0.072, 0.18, [sx, yMid + 1.98, -9.49], ftLobby.amberSconceMat, 10);
    }
    const midLabel = flIdx === 0 ? '2F · SAPPHIRE' : '3F · SUITES';
    const mpTex = makeStairFloorPlaqueTex(midLabel, flIdx === 0 ? 'RESTAURANT & BANQUET' : 'MODHUMOTI · BHAIRAB');
    box(interiorG, [1.00, 0.40, 0.036], [-2.30, yMid + 1.72, -9.532], vm.champagneBronze);
    const mp = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.34),
      new THREE.MeshStandardMaterial({ map: mpTex, emissive: 0xffffff, emissiveMap: mpTex, emissiveIntensity: 0.28, roughness: 0.32 }),
    );
    mp.position.set(-2.30, yMid + 1.72, -9.510);
    interiorG.add(mp);

    // 4) Upper Flight (East side x = -1.38: zTurn -> zFront, yMid -> yTop)
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const sz = THREE.MathUtils.lerp(zTurn, zFront, (i + 0.5) / steps);
      const syTop = yMid + (i + 1) * stepH;
      box(interiorG, [1.74, stepH, stepD * 0.94], [-1.38, syTop - stepH * 0.5 - 0.022, sz], vm.venetianPlaster, { uvScale: 1.8 });
      box(interiorG, [1.75, 0.018, 0.028], [-1.38, syTop - 0.048, sz - stepD * 0.48], vm.shadowGap);
      box(interiorG, [1.66, 0.008, 0.012], [-1.38, syTop - 0.042, sz - stepD * 0.495], vm.stepCoveLed, { castShadow: false });
      box(interiorG, [1.78, 0.040, stepD + 0.036], [-1.38, syTop - 0.020, sz - 0.016], vm.blackGalaxy, { uvScale: 1.2 });
      box(interiorG, [1.72, 0.009, 0.022], [-1.38, syTop + 0.002, sz - stepD * 0.5 - 0.015], vm.champagneBronze);
      box(interiorG, [1.72, 0.008, 0.012], [-1.38, syTop + 0.002, sz - stepD * 0.5 + 0.012], vm.rubberAstragal);
      if (i === 0 || i === 4 || i === 8 || i === steps - 1) {
        const postY = yMid + t0 * (yTop - yMid);
        const pz = sz - stepD * 0.3;
        cylinder(interiorG, 0.022, 0.026, 0.94, [-2.30, postY + 0.47, pz], vm.liftFrame, 10);
        cylinder(interiorG, 0.045, 0.050, 0.026, [-2.30, postY + 0.013, pz], vm.champagneBronze, 10);
        addGlassClampBrackets(interiorG, -2.30, postY, pz, vm.liftFrame);
      }
    }

    // 5) Closed Center Stringer Carriage + Continuous Brushed-Bronze Glass Base Shoes + Illuminated Champagne-Bronze Handrails!
    addSlopedWaistSlab(interiorG, -2.30, 0.085, zFront, yBot + 0.12, zTurn, yMid + 0.12, 0.32, vm.venetianPlaster);
    addSlopedWaistSlab(interiorG, -2.30, 0.085, zTurn, yMid + 0.12, zFront, yTop + 0.12, 0.32, vm.venetianPlaster);
    // Continuous structural champagne-bronze glass base shoe clamping the tempered glass panels cleanly!
    addSlopedWaistSlab(interiorG, -2.30, 0.044, zFront, yBot + 0.17, zTurn, yMid + 0.17, 0.052, vm.champagneBronze);
    addSlopedWaistSlab(interiorG, -2.30, 0.044, zTurn, yMid + 0.17, zFront, yTop + 0.17, 0.052, vm.champagneBronze);
    addSlopedGlassPanel(interiorG, -2.30, zFront, yBot + 0.18, zTurn, yMid + 0.18, 0.72, vm.stairGlass);
    addSlopedGlassPanel(interiorG, -2.30, zTurn, yMid + 0.18, zFront, yTop + 0.18, 0.72, vm.stairGlass);
    // Sculpted Black-Galaxy & Champagne-Bronze Architectural Base Pedestal framing the starting newel post!
    box(interiorG, [0.18, 0.08, 0.22], [-2.30, yBot + 0.04, zFront + 0.04], vm.blackGalaxy, { uvScale: 1.2 });
    box(interiorG, [0.195, 0.018, 0.235], [-2.30, yBot + 0.082, zFront + 0.04], vm.champagneBronze);
    // Warm Brushed Champagne-Bronze Handrails w/ Integrated Recessed Underside 2700K LED Light Ribbon!
    rodBetween(interiorG, [-2.30, yBot + 0.94, zFront], [-2.30, yMid + 0.94, zTurn], 0.028, vm.champagneBronze, 10);
    rodBetween(interiorG, [-2.30, yBot + 0.912, zFront], [-2.30, yMid + 0.912, zTurn], 0.008, vm.stepCoveLed, 6);
    rodBetween(interiorG, [-2.30, yMid + 0.94, zTurn], [-2.30, yTop + 0.94, zFront], 0.028, vm.champagneBronze, 10);
    rodBetween(interiorG, [-2.30, yMid + 0.912, zTurn], [-2.30, yTop + 0.912, zFront], 0.008, vm.stepCoveLed, 6);
    // Mid-landing newel post w/ spherical brushed-brass finial cap!
    cylinder(interiorG, 0.028, 0.030, 0.96, [-2.30, yMid + 0.48, zTurn], vm.liftFrame, 12);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), vm.champagneBronze);
    finial.position.set(-2.30, yMid + 0.96, zTurn);
    interiorG.add(finial);
    // Wall-mounted brushed-bronze handrail w/ standoff rosettes & 90° wall returns along West wall (`x = -4.12`)!
    addWallHandrailWithBrackets(interiorG, -4.12, 1, zFront, yBot + 0.92, zTurn, yMid + 0.92, 0.022, vm.champagneBronze);
    // Sloped Black Galaxy granite side skirting stringer along West wall
    addSlopedWaistSlab(interiorG, -4.09, 0.055, zFront, yBot + 0.18, zTurn, yMid + 0.18, 0.24, vm.blackGalaxy);

    // 6) Upper-Floor Atrium Tempered-Glass, Bronze Base Shoe & Illuminated Champagne-Bronze Safety Guardrail (`yTop` = 2F & 3F)
    box(interiorG, [0.052, 0.056, 6.02], [-0.50, yTop + 0.028, -6.58], vm.champagneBronze);
    box(interiorG, [0.02, 0.88, 5.95], [-0.50, yTop + 0.48, -6.58], vm.stairGlass, { castShadow: false });
    box(interiorG, [0.058, 0.036, 6.04], [-0.50, yTop + 0.94, -6.58], vm.champagneBronze);
    box(interiorG, [0.016, 0.010, 5.94], [-0.50, yTop + 0.916, -6.58], vm.stepCoveLed, { castShadow: false });
    for (let pz = -9.50; pz <= -3.55; pz += 1.48) {
      cylinder(interiorG, 0.022, 0.026, 0.94, [-0.50, yTop + 0.47, pz], vm.liftFrame, 10);
      cylinder(interiorG, 0.044, 0.048, 0.026, [-0.50, yTop + 0.013, pz], vm.champagneBronze, 10);
      addGlassClampBrackets(interiorG, -0.50, yTop, pz, vm.liftFrame);
    }
    // Front drop-off guardrail across lower-flight void ONLY on top 3F landing (`flIdx === 1`); keep 2F (`flIdx === 0`) open for climbing to 3F!
    if (flIdx === 1) {
      box(interiorG, [1.82, 0.056, 0.052], [-3.19, yTop + 0.028, -3.60], vm.champagneBronze);
      box(interiorG, [1.78, 0.88, 0.02], [-3.19, yTop + 0.48, -3.60], vm.stairGlass, { castShadow: false });
      box(interiorG, [1.84, 0.036, 0.058], [-3.19, yTop + 0.94, -3.60], vm.champagneBronze);
      box(interiorG, [1.76, 0.010, 0.016], [-3.19, yTop + 0.916, -3.60], vm.stepCoveLed, { castShadow: false });
      for (const px of [-4.08, -3.19, -2.30]) {
        cylinder(interiorG, 0.022, 0.026, 0.94, [px, yTop + 0.47, -3.60], vm.liftFrame, 10);
        cylinder(interiorG, 0.044, 0.048, 0.026, [px, yTop + 0.013, -3.60], vm.champagneBronze, 10);
      }
    }
  };

  buildPodiumStairFlight(0.25, 4.05, 0);
  buildPodiumStairFlight(4.05, 7.85, 1);

  // Graceful Multi-Tier Crystal & Brass Stairwell Pendant Chandelier hanging cleanly from 3F ceiling (`y = 11.40`)!
  const stairChandelier = createCrystalLobbyChandelier(mats, 0.65);
  stairChandelier.position.set(-2.30, 11.15, -6.15);
  interiorG.add(stairChandelier);
  cylinder(interiorG, 0.014, 0.014, 0.30, [-2.30, 11.28, -6.15], vm.champagneBronze, 6);

  return { podiumDoorPairs, podiumLed };
}

/* ============================================================================
 * 2. 10-STORY TOWER ARCHITECTURAL STAIRWELL + TWIN WORKING 3D 11-STOP ELEVATORS
 * ========================================================================== */

function buildLuxuryElevatorCabin(name, carX, carZ, vm, mats, ftLobby, ledDisplay, include3DCop = true) {
  const cabin = new THREE.Group();
  cabin.name = name;
  cabin.position.set(carX, 0.25, carZ);
  cabin.userData.noMerge = true;

  const cw = 1.88;
  const cd = 2.02;
  const ch = 2.38;

  // 1) Mirror-Polished Black Galaxy Granite + Champagne-Bronze & White Carrara Marble Compass Floor Medallion!
  box(cabin, [cw, 0.06, cd], [0, -0.025, 0], vm.blackGalaxy, { uvScale: 1.4 });
  box(cabin, [cw - 0.22, 0.013, cd - 0.22], [0, 0.007, 0], vm.champagneBronze);
  box(cabin, [cw - 0.28, 0.015, cd - 0.28], [0, 0.009, 0], vm.superMirrorChrome);
  box(cabin, [cw - 0.34, 0.017, cd - 0.34], [0, 0.011, 0], vm.whiteCarrara, { uvScale: 1.6 });
  box(cabin, [cw - 0.62, 0.019, cd - 0.62], [0, 0.0125, 0], vm.blackGalaxy, { uvScale: 1.2 });
  const dia = box(cabin, [0.44, 0.021, 0.44], [0, 0.0135, 0], vm.champagneBronze);
  dia.rotation.y = Math.PI * 0.25;
  const diaIn = box(cabin, [0.33, 0.023, 0.33], [0, 0.0145, 0], vm.whiteCarrara, { uvScale: 1.0 });
  diaIn.rotation.y = Math.PI * 0.25;
  const cabSill = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.018, 0.14), vm.sillMat);
  cabSill.position.set(0, 0.009, cd * 0.5 - 0.05);
  cabin.add(cabSill);
  // Crisp brushed-bronze threshold accent strip & subtle warm threshold safety glow
  box(cabin, [1.44, 0.012, 0.024], [0, 0.008, cd * 0.5 - 0.132], vm.champagneBronze);
  box(cabin, [1.34, 0.009, 0.010], [0, 0.009, cd * 0.5 - 0.118], vm.stepCoveLed, { castShadow: false });

  // 2) MODERN SMOKED BLACK-TITANIUM HAIRLINE STAINLESS STRUCTURAL SHELL (ZERO wood, rich dark metallic sheen!)
  box(cabin, [0.06, ch, cd], [-cw * 0.5 + 0.03, ch * 0.5, 0], vm.darkTitaniumHairline);
  box(cabin, [0.06, ch, cd], [cw * 0.5 - 0.03, ch * 0.5, 0], vm.darkTitaniumHairline);
  box(cabin, [cw, ch, 0.06], [0, ch * 0.5, -cd * 0.5 + 0.03], vm.darkTitaniumHairline);
  // Satin brushed-stainless kickplates & warm understated floor-edge LED skirting glow on all 3 sides!
  for (const sx of [-cw * 0.5 + 0.066, cw * 0.5 - 0.066]) {
    box(cabin, [0.018, 0.18, cd - 0.12], [sx, 0.10, 0], vm.liftFrame);
    box(cabin, [0.012, 0.012, cd - 0.22], [sx + (sx < 0 ? 0.010 : -0.010), 0.018, 0], vm.stepCoveLed, { castShadow: false });
  }
  box(cabin, [cw - 0.12, 0.18, 0.018], [0, 0.10, -cd * 0.5 + 0.066], vm.liftFrame);
  box(cabin, [cw - 0.22, 0.012, 0.012], [0, 0.018, -cd * 0.5 + 0.076], vm.stepCoveLed, { castShadow: false });

  // 3) AUTHENTIC MODERN SMOKED BLACK-TITANIUM GLOSSY MIRROR PANELS (HD 768px on Car 1 w/ subtle etched border & warm cove wash!)
  const wallMirrorH = ch - 0.30; // `y = 0.20 .. 2.28`
  const wallMirrorY = 0.20 + wallMirrorH * 0.5;
  const wallRes = include3DCop ? 768 : 384;
  const maxD = include3DCop ? 12.0 : 8.5;

  // Rear Wall (`-Z`): Etched Dark Smoked-Titanium lower dado (`y = 0.18..0.90`) + Upper Smoked Tinted Elevator Mirror (`y = 0.96..2.22`)!
  const rearLowerSmoked = createLiveMirrorGlass(cw - 0.24, 0.68, {
    res: include3DCop ? 384 : 256,
    tint: 0xc8d2de,
    baseTint: 0x151a24,
    reflectMix: 0.28,
    brushedStrength: 0.040,
    etchStrength: 0.16,
    coveGlow: 0.14,
    maxDist: maxD,
  });
  rearLowerSmoked.position.set(0, 0.56, -cd * 0.5 + 0.070);
  cabin.add(rearLowerSmoked);
  // Rear Upper Smoked Glass Mirror (`~52%` clean HD smoked reflection over dark gunmetal glass — realistic modern hotel lift!)
  const rearUpperMirror = createLiveMirrorGlass(cw - 0.26, 1.24, {
    res: wallRes,
    tint: 0xdbe5f0,
    baseTint: 0x1f2634,
    reflectMix: 0.52,
    brushedStrength: 0.014,
    etchStrength: 0.0,
    coveGlow: 0.12,
    maxDist: maxD,
  });
  rearUpperMirror.position.set(0, 1.58, -cd * 0.5 + 0.074);
  cabin.add(rearUpperMirror);
  // Subtle champagne-bronze horizontal divider & slim recessed vertical corner LED light channels (ZERO bare white sticks!)
  box(cabin, [cw - 0.20, 0.022, 0.024], [0, 0.94, -cd * 0.5 + 0.076], vm.champagneBronze);
  for (const mx of [-cw * 0.5 + 0.10, cw * 0.5 - 0.10]) {
    box(cabin, [0.028, wallMirrorH, 0.020], [mx, wallMirrorY, -cd * 0.5 + 0.074], vm.champagneBronze);
    box(cabin, [0.011, wallMirrorH - 0.04, 0.023], [mx, wallMirrorY, -cd * 0.5 + 0.078], vm.stepCoveLed, { castShadow: false });
  }

  // Left & Right Walls: Sleek Laser-Etched Dark Smoked Black-Titanium Glossy Mirror-Steel Panels (`reflectMix = 0.36`, HD 768px!)
  if (include3DCop) {
    const leftSmoked = createLiveMirrorGlass(cd - 0.24, wallMirrorH, {
      res: wallRes,
      tint: 0xd0dae6,
      baseTint: 0x19202c,
      reflectMix: 0.36,
      brushedStrength: 0.032,
      etchStrength: 0.24,
      coveGlow: 0.18,
      maxDist: maxD,
    });
    leftSmoked.position.set(-cw * 0.5 + 0.072, wallMirrorY, -0.01);
    leftSmoked.rotation.y = Math.PI * 0.5;
    cabin.add(leftSmoked);

    const rightSmoked = createLiveMirrorGlass(cd - 0.24, wallMirrorH, {
      res: wallRes,
      tint: 0xd0dae6,
      baseTint: 0x19202c,
      reflectMix: 0.36,
      brushedStrength: 0.032,
      etchStrength: 0.24,
      coveGlow: 0.18,
      maxDist: maxD,
    });
    rightSmoked.position.set(cw * 0.5 - 0.072, wallMirrorY, -0.01);
    rightSmoked.rotation.y = -Math.PI * 0.5;
    cabin.add(rightSmoked);
  } else {
    // Companion Car 2 uses glossy dark black-titanium hairline steel side walls + smoked Reflectors on rear & ceiling!
    const lPanel = new THREE.Mesh(new THREE.PlaneGeometry(cd - 0.24, wallMirrorH), vm.blackMirrorGlass);
    lPanel.position.set(-cw * 0.5 + 0.072, wallMirrorY, -0.01);
    lPanel.rotation.y = Math.PI * 0.5;
    cabin.add(lPanel);
    const rPanel = new THREE.Mesh(new THREE.PlaneGeometry(cd - 0.24, wallMirrorH), vm.blackMirrorGlass);
    rPanel.position.set(cw * 0.5 - 0.072, wallMirrorY, -0.01);
    rPanel.rotation.y = -Math.PI * 0.5;
    cabin.add(rPanel);
  }
  // Refined champagne-bronze architectural panel seam dividers cleanly framing the LCD, Certificate & COP (zero frame overlap!)
  for (const sx of [-cw * 0.5 + 0.076, cw * 0.5 - 0.076]) {
    const seamZs = sx < 0 ? [-0.14] : [-0.34, 0.28];
    for (const mz of seamZs) {
      box(cabin, [0.010, wallMirrorH, 0.026], [sx, wallMirrorY, mz], vm.champagneBronze);
    }
    box(cabin, [0.016, wallMirrorH, 0.026], [sx, wallMirrorY, cd * 0.5 - 0.14], vm.champagneBronze);
    box(cabin, [0.020, wallMirrorH - 0.04, 0.011], [sx + (sx < 0 ? 0.002 : -0.002), wallMirrorY, cd * 0.5 - 0.14], vm.stepCoveLed, { castShadow: false });
  }

  // Continuous Dual-Tone Brushed-Stainless & Champagne-Bronze Wrap-Around Handrails w/ Rear Underside LED Accent!
  const railR = 0.020;
  const bendR = 0.085;
  const railX = cw * 0.5 - 0.14;
  const railBackZ = -cd * 0.5 + 0.14;
  cylinder(cabin, railR, railR, (railX - bendR) * 2, [0, 0.90, railBackZ], vm.liftFrame, 12).rotation.z = Math.PI * 0.5;
  box(cabin, [(railX - bendR) * 1.85, 0.008, 0.008], [0, 0.878, railBackZ], vm.stepCoveLed, { castShadow: false });
  for (const hx of [-0.52, 0.52]) {
    rodBetween(cabin, [hx, 0.90, -cd * 0.5 + 0.06], [hx, 0.90, railBackZ], 0.012, vm.champagneBronze, 8);
    cylinder(cabin, 0.030, 0.030, 0.014, [hx, 0.90, -cd * 0.5 + 0.072], vm.champagneBronze, 12).rotation.x = Math.PI * 0.5;
  }
  for (const signX of [-1, 1]) {
    const sx = signX * railX;
    const wallMountX = signX * (cw * 0.5 - 0.074);
    const sideLen = (cd * 0.5 - 0.18) - (railBackZ + bendR);
    const sideMidZ = (railBackZ + bendR + (cd * 0.5 - 0.18)) * 0.5;
    cylinder(cabin, railR, railR, sideLen, [sx, 0.90, sideMidZ], vm.liftFrame, 12).rotation.x = Math.PI * 0.5;
    const elbow = new THREE.Mesh(new THREE.TorusGeometry(bendR, railR * 1.04, 8, 14, Math.PI * 0.5), vm.champagneBronze);
    elbow.rotation.x = Math.PI * 0.5;
    elbow.rotation.z = signX < 0 ? Math.PI : -Math.PI * 0.5;
    elbow.position.set(signX * (railX - bendR), 0.90, railBackZ + bendR);
    cabin.add(elbow);
    rodBetween(cabin, [signX * (cw * 0.5 - 0.06), 0.90, cd * 0.5 - 0.18], [sx, 0.90, cd * 0.5 - 0.18], 0.015, vm.champagneBronze, 8);
    cylinder(cabin, 0.030, 0.030, 0.014, [wallMountX, 0.90, cd * 0.5 - 0.18], vm.champagneBronze, 12).rotation.z = Math.PI * 0.5;
    for (const hz of [-0.52, 0.42]) {
      rodBetween(cabin, [signX * (cw * 0.5 - 0.06), 0.90, hz], [sx, 0.90, hz], 0.012, vm.champagneBronze, 8);
      cylinder(cabin, 0.030, 0.030, 0.014, [wallMountX, 0.90, hz], vm.champagneBronze, 12).rotation.z = Math.PI * 0.5;
    }
  }
  // Engraved Brass & Obsidian "HOTEL ROYAL INTERNATIONAL" Crest Plaque centered cleanly above Rear Smoked Mirror!
  box(cabin, [0.70, 0.11, 0.018], [0, 2.255, -cd * 0.5 + 0.076], vm.champagneBronze);
  const crestMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.088), vm.cabinCrest);
  crestMesh.position.set(0, 2.255, -cd * 0.5 + 0.087);
  cabin.add(crestMesh);

  // 4) DARK SMOKED BLACK-TITANIUM GLOSSY MIRROR CEILING (`reflectMix = 0.32`) + RECESSED WARM LED DIFFUSER + SPOTLIGHTS!
  box(cabin, [cw, 0.10, cd], [0, ch + 0.05, 0], vm.darkTitaniumHairline);
  box(cabin, [cw - 0.06, 0.04, cd - 0.06], [0, ch - 0.025, 0], vm.blackMirrorGlass);
  // Smoked Black-Titanium Glossy Ceiling — subtle dark mirror reflection of cabin lights, floor & passenger overhead!
  const ceilSmoked = createLiveMirrorGlass(cw - 0.18, cd - 0.20, {
    res: wallRes,
    tint: 0xcad4e0,
    baseTint: 0x161c26,
    reflectMix: 0.32,
    brushedStrength: 0.030,
    etchStrength: 0.0,
    coveGlow: 0.14,
    maxDist: maxD,
  });
  ceilSmoked.position.set(0, ch - 0.050, 0);
  ceilSmoked.rotation.x = Math.PI * 0.5;
  cabin.add(ceilSmoked);

  // Refined Modern Recessed Architectural Warm-White Ceiling Cove Channels (bronze housing + inset warm diffuser!) + 4 Warm Downlights!
  const ledY = ch - 0.059;
  box(cabin, [cw - 0.32, 0.010, 0.034], [0, ledY + 0.002, -cd * 0.5 + 0.22], vm.champagneBronze);
  box(cabin, [cw - 0.34, 0.012, 0.016], [0, ledY - 0.001, -cd * 0.5 + 0.22], vm.modernLedBlade, { castShadow: false });
  box(cabin, [cw - 0.32, 0.010, 0.034], [0, ledY + 0.002, cd * 0.5 - 0.22], vm.champagneBronze);
  box(cabin, [cw - 0.34, 0.012, 0.016], [0, ledY - 0.001, cd * 0.5 - 0.22], vm.modernLedBlade, { castShadow: false });
  box(cabin, [0.034, 0.010, cd - 0.42], [-cw * 0.5 + 0.20, ledY + 0.002, 0], vm.champagneBronze);
  box(cabin, [0.016, 0.012, cd - 0.44], [-cw * 0.5 + 0.20, ledY - 0.001, 0], vm.modernLedBlade, { castShadow: false });
  box(cabin, [0.034, 0.010, cd - 0.42], [cw * 0.5 - 0.20, ledY + 0.002, 0], vm.champagneBronze);
  box(cabin, [0.016, 0.012, cd - 0.44], [cw * 0.5 - 0.20, ledY - 0.001, 0], vm.modernLedBlade, { castShadow: false });
  // Sleek central brushed champagne-bronze stepped light coffer (authentic Fairmont / InterContinental 5-star cabin ceiling!)
  box(cabin, [0.80, 0.018, 0.88], [0, ch - 0.058, 0], vm.champagneBronze);
  box(cabin, [0.70, 0.022, 0.78], [0, ch - 0.061, 0], vm.cabinCeilGlow, { castShadow: false });
  // Refined brushed champagne-bronze cross mullions (warm sculptural grid instead of stark black bars!)
  box(cabin, [0.72, 0.025, 0.024], [0, ch - 0.063, 0], vm.champagneBronze);
  box(cabin, [0.024, 0.025, 0.80], [0, ch - 0.063, 0], vm.champagneBronze);
  // Subtle linear dark ceiling HVAC ventilation return slots flanking the central coffer
  for (const vx of [-0.52, 0.52]) {
    box(cabin, [0.026, 0.012, 0.64], [vx, ch - 0.056, 0], vm.irSensorStrip);
  }
  for (const [lx, lz] of [[-0.64, -0.70], [0.64, -0.70], [-0.64, 0.70], [0.64, 0.70]]) {
    cylinder(cabin, 0.052, 0.060, 0.018, [lx, ledY + 0.002, lz], vm.champagneBronze, 10);
    cylinder(cabin, 0.036, 0.036, 0.022, [lx, ledY - 0.002, lz], vm.modernLedBlade, 8);
  }
  // Authentic Corner Dome Security CCTV Camera + Tiny Glowing Red Status LED!
  cylinder(cabin, 0.052, 0.058, 0.022, [-cw * 0.5 + 0.22, ch - 0.065, -cd * 0.5 + 0.22], vm.darkTitaniumHairline, 12);
  const cctvDome = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), vm.irSensorStrip);
  cctvDome.position.set(-cw * 0.5 + 0.22, ch - 0.078, -cd * 0.5 + 0.22);
  cabin.add(cctvDome);
  const cctvLed = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), vm.cctvRedDot);
  cctvLed.position.set(-cw * 0.5 + 0.252, ch - 0.082, -cd * 0.5 + 0.252);
  cabin.add(cctvLed);

  // 5) Sleek Vertical Hotel Multimedia LCD Display + Framed Safety Certificate + Accessible Horizontal Mini-COP on Left Wall!
  if (include3DCop) {
    box(cabin, [0.020, 0.54, 0.40], [-cw * 0.5 + 0.082, 1.54, -0.50], vm.champagneBronze);
    box(cabin, [0.016, 0.51, 0.37], [-cw * 0.5 + 0.087, 1.54, -0.50], vm.blackMirrorGlass);
    const infoLcd = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.48), vm.cabinInfoLcd);
    infoLcd.position.set(-cw * 0.5 + 0.097, 1.54, -0.50);
    infoLcd.rotation.y = Math.PI * 0.5;
    cabin.add(infoLcd);

    // ADA/BNBC Horizontal Accessibility Auxiliary Mini-COP cleanly positioned above the front left handrail!
    box(cabin, [0.020, 0.14, 0.38], [-cw * 0.5 + 0.082, 1.07, 0.56], vm.champagneBronze);
    const auxCop = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.115), vm.auxCopMat);
    auxCop.position.set(-cw * 0.5 + 0.094, 1.07, 0.56);
    auxCop.rotation.y = Math.PI * 0.5;
    cabin.add(auxCop);
  }
  const certZ = include3DCop ? 0.20 : -0.02;
  box(cabin, [0.018, 0.33, 0.47], [-cw * 0.5 + 0.082, 1.50, certZ], vm.champagneBronze);
  const certMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.29), vm.safetyCert);
  certMesh.position.set(-cw * 0.5 + 0.094, 1.50, certZ);
  certMesh.rotation.y = Math.PI * 0.5;
  cabin.add(certMesh);

  // 6) Dark Brushed-Titanium Front Cabin Return Pillars w/ Champagne-Bronze Reveal Trims + Interior Overhead Transom Live LED!
  box(cabin, [0.26, ch, 0.08], [-cw * 0.5 + 0.13, ch * 0.5, cd * 0.5 - 0.04], vm.darkTitaniumHairline);
  box(cabin, [0.26, ch, 0.08], [cw * 0.5 - 0.13, ch * 0.5, cd * 0.5 - 0.04], vm.darkTitaniumHairline);
  for (const fx of [-cw * 0.5 + 0.252, cw * 0.5 - 0.252]) {
    box(cabin, [0.018, ch - 0.18, 0.086], [fx, (ch - 0.18) * 0.5, cd * 0.5 - 0.04], vm.champagneBronze);
    box(cabin, [0.022, ch - 0.24, 0.010], [fx + (fx < 0 ? -0.10 : 0.10), (ch - 0.18) * 0.5, cd * 0.5 - 0.082], vm.champagneBronze);
  }
  box(cabin, [cw, 0.18, 0.08], [0, ch - 0.09, cd * 0.5 - 0.04], vm.darkTitaniumHairline);
  box(cabin, [cw - 0.12, 0.016, 0.086], [0, ch - 0.182, cd * 0.5 - 0.04], vm.champagneBronze);
  box(cabin, [0.44, 0.15, 0.026], [0, ch - 0.09, cd * 0.5 - 0.085], vm.champagneBronze);
  box(cabin, [0.41, 0.135, 0.028], [0, ch - 0.09, cd * 0.5 - 0.088], vm.blackMirrorGlass);
  const innerTopLed = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.115), ledDisplay.mat);
  innerTopLed.position.set(0, ch - 0.09, cd * 0.5 - 0.104);
  innerTopLed.rotation.y = Math.PI;
  cabin.add(innerTopLed);

  // 7) Sleek Glossy Black-Glass & Brushed-Bronze 3D Sculpted Clickable COP (cleanly above handrail!) + 24/7 Intercom Grille below!
  let activeBtnRing = null;
  const copBtnCoords = [];
  if (include3DCop) {
    const copX = cw * 0.5 - 0.078;
    const copZ = 0.58;
    const copY = 1.38;
    box(cabin, [0.028, 0.85, 0.36], [copX - 0.008, copY, copZ], vm.champagneBronze);
    box(cabin, [0.020, 0.82, 0.335], [copX - 0.015, copY, copZ], vm.blackMirrorGlass);
    const copPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.80), vm.copMat);
    copPlane.position.set(copX - 0.027, copY, copZ);
    copPlane.rotation.y = -Math.PI * 0.5;
    cabin.add(copPlane);
    const copLed = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.085), ledDisplay.mat);
    copLed.position.set(copX - 0.030, copY + 0.265, copZ);
    copLed.rotation.y = -Math.PI * 0.5;
    cabin.add(copLed);

    // 24/7 Emergency Intercom & Perforated Acoustic Speaker Grille Module mounted neatly below the right handrail!
    box(cabin, [0.022, 0.165, 0.35], [copX - 0.008, 0.72, copZ], vm.champagneBronze);
    const interPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.325, 0.142), vm.intercomMat);
    interPlane.position.set(copX - 0.022, 0.72, copZ);
    interPlane.rotation.y = -Math.PI * 0.5;
    cabin.add(interPlane);

    const stopOrder = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, -1, -2, -3];
    const copHitTargets = [];
    for (let i = 0; i < 14; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const px = col === 0 ? 78 : 178;
      const py = 186 + row * 56;
      const bz = copZ + (px - 128) * 0.00125;
      const by = copY + (320 - py) * 0.00125;
      const bRing = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.004, 8, 16), vm.copBtnMetal);
      bRing.position.set(copX - 0.030, by, bz);
      bRing.rotation.y = Math.PI * 0.5;
      cabin.add(bRing);
      const sIdx = stopOrder[i];
      if (sIdx >= 0) {
        copBtnCoords[sIdx] = { y: by, z: bz };
        const hitDisc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.028, 0.028, 0.012, 10),
          new THREE.MeshBasicMaterial({ visible: false }),
        );
        hitDisc.position.set(copX - 0.031, by, bz);
        hitDisc.rotation.z = Math.PI * 0.5;
        hitDisc.userData.copStopIdx = sIdx;
        hitDisc.userData.noMerge = true;
        cabin.add(hitDisc);
        copHitTargets.push(hitDisc);
      }
    }
    cabin.userData.copHitTargets = copHitTargets;
    const keyCyl = cylinder(cabin, 0.010, 0.010, 0.012, [copX - 0.031, copY - 0.365, copZ + 0.09], vm.champagneBronze, 10);
    keyCyl.rotation.z = Math.PI * 0.5;
    activeBtnRing = new THREE.Mesh(new THREE.TorusGeometry(0.0255, 0.0055, 8, 18), vm.copBtnRingActive);
    activeBtnRing.position.set(copX - 0.032, copBtnCoords[0].y, copBtnCoords[0].z);
    activeBtnRing.rotation.y = Math.PI * 0.5;
    activeBtnRing.userData.noMerge = true;
    cabin.add(activeBtnRing);
  }

  // 8) Synchronized Inner 3D Dark-Titanium Hairline Biparting Car Doors w/ Champagne-Bronze Vertical Accent Inlays (`noMerge = true`)!
  const carLeafW = 1.38 * 0.5 - 0.005;
  const carLeftDoor = new THREE.Group();
  carLeftDoor.position.set(-carLeafW * 0.5 - 0.002, 1.11, cd * 0.5 - 0.07);
  carLeftDoor.userData.noMerge = true;
  box(carLeftDoor, [carLeafW, 2.20, 0.038], [0, 0, 0], vm.darkTitaniumHairline);
  box(carLeftDoor, [0.016, 2.12, 0.042], [carLeafW * 0.5 - 0.032, 0, -0.002], vm.champagneBronze);
  box(carLeftDoor, [0.016, 2.20, 0.044], [carLeafW * 0.5 - 0.004, 0, 0], vm.rubberAstragal);
  cabin.add(carLeftDoor);

  const carRightDoor = new THREE.Group();
  carRightDoor.position.set(carLeafW * 0.5 + 0.002, 1.11, cd * 0.5 - 0.07);
  carRightDoor.userData.noMerge = true;
  box(carRightDoor, [carLeafW, 2.20, 0.038], [0, 0, 0], vm.darkTitaniumHairline);
  box(carRightDoor, [0.016, 2.12, 0.042], [-carLeafW * 0.5 + 0.032, 0, -0.002], vm.champagneBronze);
  box(carRightDoor, [0.016, 2.20, 0.044], [-carLeafW * 0.5 + 0.004, 0, 0], vm.rubberAstragal);
  cabin.add(carRightDoor);

  return { cabin, carLeftDoor, carRightDoor, carLeafW, ch, activeBtnRing, copBtnCoords };
}

export function buildTowerCoreStairsAndWorkingLifts(
  towerIntG,
  towerShellG,
  mats,
  ftLobby,
  towerFloorYs,
  towerRoofY,
  twZ0,
) {
  const vm = getVerticalRealMats();
  const rmRoof = getRoofRealMats();

  const callBtnIdleMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0xfacc15,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });
  const callBtnActiveMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.1,
    roughness: 0.18,
  });

  // --- A) 10-STORY COMMERCIAL FIRE-RATED BLACK-GALAXY GRANITE STAIRWELL (GF -> 2F..10F -> Roof Penthouse!) ---
  const buildTowerStairFlight = (yBot, yTop, flIdx) => {
    const yMid = (yBot + yTop) * 0.5;
    const steps = 10;
    const zFront = -22.35;
    const zTurn = -26.25;
    const stepD = Math.abs(zTurn - zFront) / steps;
    const stepH = (yMid - yBot) / steps;

    // 1) Solid Sloped Venetian-Plaster Concrete Waist-Slabs + Closed Stringer Fascia w/ Bronze Accent & Warm Soffit LED!
    addSlopedWaistSlab(towerIntG, -15.08, 1.68, zFront, yBot, zTurn, yMid, 0.20, vm.venetianPlaster);
    addSlopedWaistSlab(towerIntG, -13.22, 1.68, zTurn, yMid, zFront, yTop, 0.20, vm.venetianPlaster);
    addSlopedWaistSlab(towerIntG, -12.37, 0.07, zTurn, yMid + 0.13, zFront, yTop + 0.13, 0.30, vm.venetianPlaster);
    addSlopedWaistSlab(towerIntG, -12.33, 0.022, zTurn, yMid - 0.02, zFront, yTop - 0.02, 0.032, vm.champagneBronze);
    // Warm recessed architectural LED strip tucked under the sloped stair soffit fascia!
    rodBetween(towerIntG, [-12.40, yMid - 0.045, zTurn], [-12.40, yTop - 0.045, zFront], 0.008, vm.stepCoveLed, 6);
    box(towerIntG, [3.62, 0.22, 1.38], [-14.15, yMid - 0.13, -26.92], vm.venetianPlaster, { uvScale: 2.0 });
    box(towerIntG, [3.64, 0.024, 1.40], [-14.15, yMid - 0.23, -26.92], vm.champagneBronze);
    box(towerIntG, [3.50, 0.012, 0.016], [-14.15, yMid - 0.244, -26.25], vm.stepCoveLed, { castShadow: false });

    // Sculpted Heavy Starting Newel Post w/ Champagne-Bronze Escutcheon & Finial Cap at Bottom of Each Tower Flight!
    cylinder(towerIntG, 0.028, 0.032, 0.94, [-14.15, yBot + 0.47, zFront + 0.03], vm.liftFrame, 10);
    cylinder(towerIntG, 0.056, 0.062, 0.030, [-14.15, yBot + 0.015, zFront + 0.03], vm.champagneBronze, 10);
    const tCap = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), vm.champagneBronze);
    tCap.position.set(-14.15, yBot + 0.95, zFront + 0.03);
    towerIntG.add(tCap);

    // Flush warm stairwell soffit ceiling dome light under the mid-landing!
    cylinder(towerIntG, 0.12, 0.14, 0.03, [-14.15, yMid - 0.25, -26.92], vm.champagneBronze, 10);
    cylinder(towerIntG, 0.09, 0.09, 0.036, [-14.15, yMid - 0.255, -26.92], vm.stepCoveLed, 10);

    // Commercial tactile warning strips at bottom & top stair thresholds
    box(towerIntG, [1.62, 0.008, 0.24], [-15.08, yBot + 0.006, -22.14], vm.tactileStrip);
    box(towerIntG, [1.62, 0.008, 0.24], [-13.22, yTop + 0.006, -22.14], vm.tactileStrip);

    // 2) Lower Half-Flight (West wall side x = -15.08: zFront -> zTurn)
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const sz = THREE.MathUtils.lerp(zFront, zTurn, (i + 0.5) / steps);
      const syTop = yBot + (i + 1) * stepH;
      box(towerIntG, [1.62, stepH, stepD * 0.94], [-15.08, syTop - stepH * 0.5 - 0.020, sz], vm.venetianPlaster, { uvScale: 1.8 });
      box(towerIntG, [1.64, 0.016, 0.024], [-15.08, syTop - 0.044, sz + stepD * 0.47], vm.shadowGap);
      box(towerIntG, [1.56, 0.007, 0.010], [-15.08, syTop - 0.039, sz + stepD * 0.486], vm.stepCoveLed, { castShadow: false });
      box(towerIntG, [1.68, 0.038, stepD + 0.032], [-15.08, syTop - 0.019, sz + 0.014], vm.blackGalaxy, { uvScale: 1.2 });
      // Slim Champagne-Bronze & Brushed-Stainless Anti-Slip Grooved Nosing + Rubber Grip Strip!
      box(towerIntG, [1.62, 0.008, 0.020], [-15.08, syTop + 0.002, sz + stepD * 0.5 + 0.014], vm.champagneBronze);
      box(towerIntG, [1.62, 0.007, 0.011], [-15.08, syTop + 0.002, sz + stepD * 0.5 - 0.010], vm.rubberAstragal);
      // Warm recessed architectural brushed-steel louver wall step-lights every 3rd step along West stairwell wall!
      if (i === 1 || i === 4 || i === 7) {
        box(towerIntG, [0.026, 0.072, 0.16], [-15.93, syTop + 0.19, sz], vm.liftFrame);
        box(towerIntG, [0.030, 0.040, 0.12], [-15.925, syTop + 0.19, sz], vm.stepCoveLed, { castShadow: false });
      }
      if (i === 0 || i === 4 || i === 8) {
        const postY = yBot + t0 * (yMid - yBot);
        cylinder(towerIntG, 0.018, 0.020, 0.92, [-14.15, postY + 0.46, sz + stepD * 0.25], vm.liftFrame, 8);
        cylinder(towerIntG, 0.042, 0.046, 0.024, [-14.15, postY + 0.012, sz + stepD * 0.25], vm.champagneBronze, 8);
      }
    }

    // 3) Mid-Landing Slab (`z = -27.58 .. -26.25`, y = yMid) + Crema-Marfil Travertine Wainscot + Fire Hose Cabinet + Framed Floor Plaque!
    box(towerIntG, [3.58, 0.12, 1.36], [-14.15, yMid - 0.06, -26.92], vm.blackGalaxy, { uvScale: 1.4 });
    box(towerIntG, [3.10, 0.016, 0.96], [-14.15, yMid + 0.007, -26.92], vm.elevMarbleWall, { uvScale: 1.8 });
    box(towerIntG, [3.16, 0.012, 1.02], [-14.15, yMid + 0.005, -26.92], vm.champagneBronze);
    // Warm Crema-Marfil Travertine Stone Wainscot + Black-Galaxy Baseboard + Champagne-Bronze Chair-Rail (replaces flat brown dado!)
    box(towerIntG, [3.56, 1.16, 0.036], [-14.15, yMid + 0.58, -27.56], vm.elevMarbleWall, { uvScale: 2.2 });
    box(towerIntG, [3.56, 0.13, 0.046], [-14.15, yMid + 0.065, -27.55], vm.blackGalaxy, { uvScale: 1.4 });
    box(towerIntG, [3.56, 0.042, 0.052], [-14.15, yMid + 1.18, -27.55], vm.champagneBronze);
    // Bright Architectural IP65 Bulkhead Sconce + 3D Bronze-Framed Commercial Floor-Number Plaque centered over ascending flight!
    addIP65BulkheadLamp(towerIntG, -14.98, yMid + 2.18, -27.54, 0);
    const nextLbl = flIdx === towerFloorYs.length - 1 ? 'ROOF (RF)' : `FLOOR ${String(flIdx + 2).padStart(2, '0')}`;
    const plTex = makeStairFloorPlaqueTex(
      `F${String(flIdx + 1).padStart(2, '0')} ➔ ${flIdx === towerFloorYs.length - 1 ? 'RF' : 'F' + String(flIdx + 2).padStart(2, '0')}`,
      `STAIRS TO ${nextLbl}`,
    );
    box(towerIntG, [1.04, 0.42, 0.032], [-14.98, yMid + 1.56, -27.545], vm.champagneBronze);
    const plMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.36),
      new THREE.MeshStandardMaterial({ map: plTex, emissive: 0xffffff, emissiveMap: plTex, emissiveIntensity: 0.28, roughness: 0.36 }),
    );
    plMesh.position.set(-14.98, yMid + 1.56, -27.525);
    towerIntG.add(plMesh);
    // Illuminated Green Emergency Exit Arrow Plaque on West wall of mid-landing (`x = -15.93`)
    const exitM = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.19), vm.fireExitArrow);
    exitM.position.set(-15.92, yMid + 1.88, -26.90);
    exitM.rotation.y = Math.PI * 0.5;
    towerIntG.add(exitM);
    // Authentic Commercial Dry-Riser Fire Hydrant Brass Landing Valve (on red standpipe in rear-west corner!)
    cylinder(towerIntG, 0.045, 0.045, 0.06, [-15.72, yMid + 1.02, -27.32], vm.champagneBronze, 10);
    const valveWheel = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.011, 8, 14), vm.fireRed);
    valveWheel.position.set(-15.72, yMid + 1.02, -27.22);
    towerIntG.add(valveWheel);
    // Wall-mounted red Fire Extinguisher (neatly clear below F01->F02 plaque!) & Glass-Fronted Fire-Hose Reel Cabinet!
    if (flIdx === 0 || flIdx === 3 || flIdx === 6 || flIdx === 9) {
      addWallFireExtinguisher(towerIntG, -15.46, yMid - 0.18, -27.54, vm, mats);
      addFireHoseReelCabinet(towerIntG, -15.94, yMid - 0.18, -26.62, Math.PI * 0.5, vm, mats);
    }

    // 4) Upper Half-Flight (East side x = -13.22: zTurn -> zFront)
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const sz = THREE.MathUtils.lerp(zTurn, zFront, (i + 0.5) / steps);
      const syTop = yMid + (i + 1) * stepH;
      box(towerIntG, [1.62, stepH, stepD * 0.94], [-13.22, syTop - stepH * 0.5 - 0.020, sz], vm.venetianPlaster, { uvScale: 1.8 });
      box(towerIntG, [1.64, 0.016, 0.024], [-13.22, syTop - 0.044, sz - stepD * 0.47], vm.shadowGap);
      box(towerIntG, [1.56, 0.007, 0.010], [-13.22, syTop - 0.039, sz - stepD * 0.486], vm.stepCoveLed, { castShadow: false });
      box(towerIntG, [1.68, 0.038, stepD + 0.032], [-13.22, syTop - 0.019, sz - 0.014], vm.blackGalaxy, { uvScale: 1.2 });
      box(towerIntG, [1.62, 0.008, 0.020], [-13.22, syTop + 0.002, sz - stepD * 0.5 - 0.014], vm.champagneBronze);
      box(towerIntG, [1.62, 0.007, 0.011], [-13.22, syTop + 0.002, sz - stepD * 0.5 + 0.010], vm.rubberAstragal);
      if (i === 0 || i === 4 || i === 8) {
        const postY = yMid + t0 * (yTop - yMid);
        cylinder(towerIntG, 0.018, 0.020, 0.92, [-14.15, postY + 0.46, sz - stepD * 0.25], vm.liftFrame, 8);
        cylinder(towerIntG, 0.042, 0.046, 0.024, [-14.15, postY + 0.012, sz - stepD * 0.25], vm.champagneBronze, 8);
      }
    }

    // 5) Upgraded Architectural Tempered-Glass, Bronze Base Shoe & Champagne-Bronze Top-Rail Balustrade + Wall Assist Rail!
    addSlopedWaistSlab(towerIntG, -14.15, 0.042, zFront, yBot + 0.15, zTurn, yMid + 0.15, 0.048, vm.champagneBronze);
    addSlopedWaistSlab(towerIntG, -14.15, 0.042, zTurn, yMid + 0.15, zFront, yTop + 0.15, 0.048, vm.champagneBronze);
    addSlopedGlassPanel(towerIntG, -14.15, zFront, yBot + 0.16, zTurn, yMid + 0.16, 0.68, vm.stairGlass);
    addSlopedGlassPanel(towerIntG, -14.15, zTurn, yMid + 0.16, zFront, yTop + 0.16, 0.68, vm.stairGlass);
    cylinder(towerIntG, 0.024, 0.026, 0.94, [-14.15, yMid + 0.47, zTurn], vm.liftFrame, 10);
    cylinder(towerIntG, 0.046, 0.050, 0.026, [-14.15, yMid + 0.013, zTurn], vm.champagneBronze, 10);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), vm.champagneBronze);
    cap.position.set(-14.15, yMid + 0.94, zTurn);
    towerIntG.add(cap);
    for (const hOff of [0.92, 0.62, 0.34]) {
      const isTop = hOff > 0.8;
      const rad = isTop ? 0.026 : 0.012;
      const railMat = isTop ? vm.champagneBronze : vm.liftFrame;
      rodBetween(towerIntG, [-14.15, yBot + hOff, zFront], [-14.15, yMid + hOff, zTurn], rad, railMat);
      rodBetween(towerIntG, [-14.15, yMid + hOff, zTurn], [-14.15, yTop + hOff, zFront], rad, railMat);
    }
    // Code-compliant West wall assist handrail w/ cylindrical standoff brackets, rosettes & 90° wall returns!
    addWallHandrailWithBrackets(towerIntG, -15.96, 1, zFront, yBot + 0.90, zTurn, yMid + 0.90, 0.019, vm.champagneBronze);
    addSlopedWaistSlab(towerIntG, -15.94, 0.05, zFront, yBot + 0.16, zTurn, yMid + 0.16, 0.22, vm.blackGalaxy);

    // 6) Upper-Floor Landing Tempered-Glass, Bronze Base Shoe & Brushed-Bronze Safety Guardrail (`2F..10F..RF`)
    // East stairwell edge guardrail on all upper landings; Front lower-flight drop-off guardrail ONLY at terminal RF Penthouse (`isTopFlight`)!
    const isTopFlight = flIdx === towerFloorYs.length - 1;
    box(towerIntG, [0.046, 0.052, 5.14], [-12.34, yTop + 0.026, -24.92], vm.champagneBronze);
    box(towerIntG, [0.018, 0.72, 5.10], [-12.34, yTop + 0.50, -24.92], vm.stairGlass, { castShadow: false });
    if (isTopFlight) {
      box(towerIntG, [1.80, 0.052, 0.046], [-15.04, yTop + 0.026, -22.35], vm.champagneBronze);
      box(towerIntG, [1.76, 0.72, 0.018], [-15.04, yTop + 0.50, -22.35], vm.stairGlass, { castShadow: false });
    }
    for (const hOff of [0.94, 0.64, 0.34]) {
      const isTop = hOff > 0.8;
      const rad = isTop ? 0.026 : 0.012;
      const railMat = isTop ? vm.champagneBronze : vm.liftFrame;
      rodBetween(towerIntG, [-12.34, yTop + hOff, -27.50], [-12.34, yTop + hOff, -22.35], rad, railMat);
      if (isTopFlight) {
        rodBetween(towerIntG, [-15.92, yTop + hOff, -22.35], [-14.15, yTop + hOff, -22.35], rad, railMat);
      }
    }
    for (let pz = -27.50; pz <= -22.30; pz += 1.72) {
      cylinder(towerIntG, 0.020, 0.022, 0.96, [-12.34, yTop + 0.48, pz], vm.liftFrame, 8);
      cylinder(towerIntG, 0.042, 0.046, 0.024, [-12.34, yTop + 0.012, pz], vm.champagneBronze, 8);
    }
    if (isTopFlight) {
      for (const px of [-15.92, -15.04, -14.15]) {
        cylinder(towerIntG, 0.020, 0.022, 0.96, [px, yTop + 0.48, -22.35], vm.liftFrame, 8);
        cylinder(towerIntG, 0.042, 0.046, 0.024, [px, yTop + 0.012, -22.35], vm.champagneBronze, 8);
      }
    }
  };

  for (let f = 0; f < towerFloorYs.length; f++) {
    const fy = towerFloorYs[f];
    const nextY = f < towerFloorYs.length - 1 ? towerFloorYs[f + 1] : towerRoofY;
    buildTowerStairFlight(fy, nextY, f);
  }
  // Authentic Continuous 10-Story Vertical Red Fire-Hydrant Dry-Riser Standpipe running up the rear-west stairwell corner!
  cylinder(towerIntG, 0.048, 0.048, towerRoofY - 0.25, [-15.72, (towerRoofY + 0.25) * 0.5, -27.32], vm.fireRed, 10);

  // --- B) TRUE 3D 11-STOP HOLLOW DUAL ELEVATOR SHAFT (BOTH CAR 1 & CAR 2 LIVE!) ---
  const shaftBotY = 0.25;
  const shaftTopY = towerRoofY + 3.35;
  const shaftH = shaftTopY - shaftBotY;
  const shaftCY = (shaftBotY + shaftTopY) * 0.5;
  const shaftFrontZ = -25.26;
  const shaftBackZ = -27.58;
  const car1X = -10.2;
  const car2X = -8.2;
  const carZ = -26.40;

  box(towerIntG, [0.14, shaftH, 2.40], [-11.38, shaftCY, carZ], vm.shaftDark);
  // Crisp Venetian-plaster stairwell-facing outer cladding on the West face of the shaft (`x = -11.50` — ZERO door poke-through!)
  box(towerIntG, [0.06, shaftH, 2.44], [-11.50, shaftCY, carZ], vm.venetianPlaster, { uvScale: 2.2 });
  box(towerIntG, [0.12, shaftH, 2.40], [-9.20, shaftCY, carZ], vm.shaftDark);
  box(towerIntG, [0.14, shaftH, 2.40], [-7.02, shaftCY, carZ], vm.shaftDark);
  box(towerIntG, [4.50, shaftH, 0.14], [-9.20, shaftCY, shaftBackZ], vm.shaftDark);

  // Vertical Brushed-Steel T-Guide Rails in BOTH Car 1 & Car 2 shafts!
  for (const cx of [car1X, car2X]) {
    for (const gx of [cx - 0.99, cx + 0.99]) {
      box(towerIntG, [0.05, shaftH - 0.4, 0.07], [gx, shaftCY, carZ], rmRoof.galvSteel);
    }
  }
  // Dynamic Steel Traction Hoist Cables strictly ABOVE BOTH Car 1 & Car 2 cabin roofs (ZERO cabin pass-through!)
  const makeHoistCables = (cx) => {
    const g = new THREE.Group();
    g.position.set(cx, 0.25 + 2.48, carZ - 0.10);
    g.userData.noMerge = true;
    for (const cxOff of [-0.14, -0.05, 0.05, 0.14]) {
      cylinder(g, 0.009, 0.009, 1.0, [cxOff, 0.5, 0], rmRoof.galvDark, 6);
    }
    towerIntG.add(g);
    return g;
  };
  const hoistCables1 = makeHoistCables(car1X);
  const hoistCables2 = makeHoistCables(car2X);

  // --- C) 11 ELEVATOR LANDING PORTALS (GF..10F + RF PENTHOUSE) WITH LIVE DOORS & HALL LANTERNS ON BOTH CARS! ---
  const allStops = [...towerFloorYs, towerRoofY];
  const car1Led = createDynamicLedDisplay('GF');
  const car2Led = createDynamicLedDisplay('04');
  const floorDoors = [];
  const car2FloorDoors = [];
  const car1Lanterns = [];
  const car2Lanterns = [];

  for (let sIdx = 0; sIdx < allStops.length; sIdx++) {
    const fy = allStops[sIdx];
    const nextY = sIdx < towerFloorYs.length - 1 ? towerFloorYs[sIdx + 1] : (sIdx === towerFloorYs.length - 1 ? towerRoofY : towerRoofY + 3.40);
    const elevH = nextY - fy - 0.12;
    const doorW = 1.38;
    const doorH = 2.22;

    // Photorealistic Crema-Marfil Travertine & Champagne-Bronze Lobby Front Wall with real cutouts for BOTH lifts!
    box(towerIntG, [0.56, elevH, 0.14], [-11.17, fy + elevH * 0.5, shaftFrontZ], vm.elevMarbleWall, { uvScale: 2.2 });
    box(towerIntG, [0.62, elevH, 0.14], [-9.20, fy + elevH * 0.5, shaftFrontZ], vm.elevMarbleWall, { uvScale: 2.2 });
    box(towerIntG, [0.56, elevH, 0.14], [-7.23, fy + elevH * 0.5, shaftFrontZ], vm.elevMarbleWall, { uvScale: 2.2 });
    const transH = Math.max(0.45, elevH - doorH);
    box(towerIntG, [4.50, transH, 0.14], [-9.20, fy + doorH + transH * 0.5, shaftFrontZ], vm.elevMarbleWall, { uvScale: 2.2 });
    // Polished Black Galaxy Granite Baseboards + Champagne-Bronze Corner Pilasters
    box(towerIntG, [0.55, 0.12, 0.16], [-11.17, fy + 0.06, shaftFrontZ + 0.01], vm.blackGalaxy, { uvScale: 1.5 });
    box(towerIntG, [0.61, 0.12, 0.16], [-9.20, fy + 0.06, shaftFrontZ + 0.01], vm.blackGalaxy, { uvScale: 1.5 });
    box(towerIntG, [0.55, 0.12, 0.16], [-7.23, fy + 0.06, shaftFrontZ + 0.01], vm.blackGalaxy, { uvScale: 1.5 });
    for (const gx of [-11.44, -6.96]) {
      box(towerIntG, [0.085, elevH, 0.18], [gx, fy + elevH * 0.5, shaftFrontZ + 0.02], vm.champagneBronze);
    }

    // Beveled Satin Brushed-Stainless Portal Jambs + Champagne-Bronze Outer Trim + IR Safety Curtains + Grooved Sills + Hall Lanterns!
    const leafW = doorW * 0.5 - 0.005;
    for (const [cIdx, ex] of [car1X, car2X].entries()) {
      box(towerIntG, [0.12, doorH + 0.12, 0.20], [ex - doorW * 0.5 - 0.06, fy + (doorH + 0.12) * 0.5, shaftFrontZ + 0.01], vm.liftFrame);
      box(towerIntG, [0.12, doorH + 0.12, 0.20], [ex + doorW * 0.5 + 0.06, fy + (doorH + 0.12) * 0.5, shaftFrontZ + 0.01], vm.liftFrame);
      box(towerIntG, [doorW + 0.24, 0.12, 0.20], [ex, fy + doorH + 0.06, shaftFrontZ + 0.01], vm.liftFrame);
      // Stepped champagne-bronze dual portal architrave surround + illuminated `LIFT 01` / `LIFT 02` lintel badge!
      box(towerIntG, [0.036, doorH + 0.16, 0.22], [ex - doorW * 0.5 - 0.132, fy + (doorH + 0.16) * 0.5, shaftFrontZ + 0.01], vm.champagneBronze);
      box(towerIntG, [0.036, doorH + 0.16, 0.22], [ex + doorW * 0.5 + 0.132, fy + (doorH + 0.16) * 0.5, shaftFrontZ + 0.01], vm.champagneBronze);
      box(towerIntG, [doorW + 0.31, 0.036, 0.22], [ex, fy + doorH + 0.136, shaftFrontZ + 0.01], vm.champagneBronze);
      // Inner bronze portal reveal trim framing the opening cleanly
      box(towerIntG, [0.018, doorH + 0.02, 0.215], [ex - doorW * 0.5 - 0.008, fy + doorH * 0.5, shaftFrontZ + 0.008], vm.champagneBronze);
      box(towerIntG, [0.018, doorH + 0.02, 0.215], [ex + doorW * 0.5 + 0.008, fy + doorH * 0.5, shaftFrontZ + 0.008], vm.champagneBronze);
      // Illuminated `LIFT 01` / `LIFT 02` engraved transom header plaque centered on the stainless portal lintel!
      const carBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.078), cIdx === 0 ? vm.lift1Badge : vm.lift2Badge);
      carBadge.position.set(ex, fy + doorH + 0.06, shaftFrontZ + 0.114);
      towerIntG.add(carBadge);
      // Inner infrared safety light-curtain bars + top hanger track
      box(towerIntG, [0.016, doorH - 0.05, 0.022], [ex - doorW * 0.5 + 0.01, fy + doorH * 0.5, shaftFrontZ - 0.05], vm.irSensorStrip);
      box(towerIntG, [0.016, doorH - 0.05, 0.022], [ex + doorW * 0.5 - 0.01, fy + doorH * 0.5, shaftFrontZ - 0.05], vm.irSensorStrip);
      box(towerIntG, [doorW + 0.04, 0.04, 0.08], [ex, fy + doorH - 0.02, shaftFrontZ - 0.05], vm.irSensorStrip);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.06, 0.018, 0.22), vm.sillMat);
      sill.position.set(ex, fy + 0.009, shaftFrontZ - 0.01);
      towerIntG.add(sill);

      // Live Red Dot-Matrix LED Hall Position Indicator directly above each lift portal!
      box(towerIntG, [0.54, 0.20, 0.042], [ex, fy + 2.50, shaftFrontZ + 0.08], vm.shaftDark);
      box(towerIntG, [0.56, 0.018, 0.046], [ex, fy + 2.605, shaftFrontZ + 0.08], vm.champagneBronze);
      const indM = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.165), cIdx === 0 ? car1Led.mat : car2Led.mat);
      indM.position.set(ex, fy + 2.50, shaftFrontZ + 0.106);
      towerIntG.add(indM);

      // Illuminated Directional Arrival Hall Lantern (`▲ / ▼`) mounted beside the top transom!
      const lx = cIdx === 0 ? (ex - 0.88) : (ex + 0.88);
      box(towerIntG, [0.11, 0.26, 0.036], [lx, fy + 2.12, shaftFrontZ + 0.08], vm.champagneBronze);
      const upLamp = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.065, 3), vm.lanternIdle);
      upLamp.position.set(lx, fy + 2.175, shaftFrontZ + 0.104);
      upLamp.userData.noMerge = true;
      towerIntG.add(upLamp);
      const dnLamp = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.065, 3), vm.lanternIdle);
      dnLamp.position.set(lx, fy + 2.065, shaftFrontZ + 0.104);
      dnLamp.rotation.z = Math.PI;
      dnLamp.userData.noMerge = true;
      towerIntG.add(dnLamp);
      (cIdx === 0 ? car1Lanterns : car2Lanterns).push({ floorY: fy, upLamp, dnLamp });

      // REAL 3D BIPARTING SLIDING SATIN HAIRLINE-STAINLESS & BESPOKE BRONZE-INLAID LANDING DOORS (`noMerge = true`)!
      const lDoor = new THREE.Group();
      lDoor.position.set(ex - leafW * 0.5 - 0.002, fy + doorH * 0.5, shaftFrontZ - 0.02);
      lDoor.userData.noMerge = true;
      box(lDoor, [leafW, doorH - 0.02, 0.044], [0, 0, 0], vm.brushedDoor);
      // Bespoke 5-star hotel bronze vertical stile panel frame inlaid on the door leaf face!
      box(lDoor, [0.014, doorH - 0.26, 0.047], [-leafW * 0.30, 0.03, 0.002], vm.champagneBronze);
      box(lDoor, [0.014, doorH - 0.26, 0.047], [leafW * 0.30, 0.03, 0.002], vm.champagneBronze);
      box(lDoor, [leafW * 0.62, 0.014, 0.047], [0, doorH * 0.5 - 0.10, 0.002], vm.champagneBronze);
      box(lDoor, [leafW * 0.62, 0.014, 0.047], [0, -doorH * 0.5 + 0.16, 0.002], vm.champagneBronze);
      box(lDoor, [0.016, doorH - 0.04, 0.048], [leafW * 0.5 - 0.024, 0, 0.002], vm.champagneBronze);
      box(lDoor, [0.018, doorH - 0.02, 0.050], [leafW * 0.5 - 0.005, 0, 0], vm.rubberAstragal);
      towerIntG.add(lDoor);

      const rDoor = new THREE.Group();
      rDoor.position.set(ex + leafW * 0.5 + 0.002, fy + doorH * 0.5, shaftFrontZ - 0.02);
      rDoor.userData.noMerge = true;
      box(rDoor, [leafW, doorH - 0.02, 0.044], [0, 0, 0], vm.brushedDoor);
      box(rDoor, [0.014, doorH - 0.26, 0.047], [-leafW * 0.30, 0.03, 0.002], vm.champagneBronze);
      box(rDoor, [0.014, doorH - 0.26, 0.047], [leafW * 0.30, 0.03, 0.002], vm.champagneBronze);
      box(rDoor, [leafW * 0.62, 0.014, 0.047], [0, doorH * 0.5 - 0.10, 0.002], vm.champagneBronze);
      box(rDoor, [leafW * 0.62, 0.014, 0.047], [0, -doorH * 0.5 + 0.16, 0.002], vm.champagneBronze);
      box(rDoor, [0.016, doorH - 0.04, 0.048], [-leafW * 0.5 + 0.024, 0, 0.002], vm.champagneBronze);
      box(rDoor, [0.018, doorH - 0.02, 0.050], [-leafW * 0.5 + 0.005, 0, 0], vm.rubberAstragal);
      towerIntG.add(rDoor);

      const targetArr = cIdx === 0 ? floorDoors : car2FloorDoors;
      targetArr.push({
        stopIdx: sIdx,
        floorY: fy,
        lDoor,
        rDoor,
        lClosedX: ex - leafW * 0.5 - 0.002,
        rClosedX: ex + leafW * 0.5 + 0.002,
        slideDist: leafW * 0.80, // Stays 100% cleanly inside the hollow shaft pocket (zero poke-through into stairwell!)
      });
    }

    // Upgraded Sculpted 3D Brushed-Bronze & Titanium Hall Call Console (`x = -9.2, z = -25.17`) w/ Tactile Rings & Fireman Key Switch!
    box(towerIntG, [0.18, 0.44, 0.032], [-9.20, fy + 1.22, shaftFrontZ + 0.08], vm.champagneBronze);
    box(towerIntG, [0.14, 0.39, 0.038], [-9.20, fy + 1.22, shaftFrontZ + 0.084], vm.shaftDark);
    if (sIdx < allStops.length - 1) {
      const upR = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0045, 8, 16), vm.copBtnMetal);
      upR.position.set(-9.20, fy + 1.31, shaftFrontZ + 0.105);
      towerIntG.add(upR);
      cylinder(towerIntG, 0.018, 0.018, 0.014, [-9.20, fy + 1.31, shaftFrontZ + 0.104], callBtnIdleMat, 12).rotation.x = Math.PI * 0.5;
    }
    if (sIdx > 0) {
      const dnR = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0045, 8, 16), vm.copBtnMetal);
      dnR.position.set(-9.20, fy + 1.19, shaftFrontZ + 0.105);
      towerIntG.add(dnR);
      cylinder(towerIntG, 0.018, 0.018, 0.014, [-9.20, fy + 1.19, shaftFrontZ + 0.104], callBtnIdleMat, 12).rotation.x = Math.PI * 0.5;
    }
    // Realistic brass Fireman/VIP Override Key Cylinder at bottom of call console
    cylinder(towerIntG, 0.013, 0.013, 0.018, [-9.20, fy + 1.07, shaftFrontZ + 0.104], vm.champagneBronze, 10).rotation.x = Math.PI * 0.5;

    // 3D Beveled Shadow-Box Floor Signboard Frame (`fy + 2.78`) w/ Brushed Champagne-Bronze Architectural Picture Light Bar!
    const [ftTitle, ftSub] = FLOOR_TITLES[sIdx] || [`FLOOR ${sIdx + 1}`, 'ELEVATORS'];
    const hTex = makeHallSignTex(ftTitle, ftSub);
    box(towerIntG, [1.62, 0.40, 0.042], [-9.20, fy + 2.78, shaftFrontZ + 0.08], vm.champagneBronze);
    const hPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(1.54, 0.34),
      new THREE.MeshStandardMaterial({ map: hTex, emissive: 0xffffff, emissiveMap: hTex, emissiveIntensity: 0.36 }),
    );
    hPlate.position.set(-9.20, fy + 2.78, shaftFrontZ + 0.105);
    towerIntG.add(hPlate);
    // Slim museum-style bronze picture-light bar above the lobby floor signboard
    box(towerIntG, [1.12, 0.022, 0.032], [-9.20, fy + 3.04, shaftFrontZ + 0.16], vm.champagneBronze);
    box(towerIntG, [1.04, 0.010, 0.016], [-9.20, fy + 3.026, shaftFrontZ + 0.16], vm.stepCoveLed, { castShadow: false });
    for (const bx of [-9.58, -8.82]) {
      box(towerIntG, [0.020, 0.020, 0.11], [bx, fy + 3.04, shaftFrontZ + 0.11], vm.champagneBronze);
    }

    // Woven Antique-Gold Bordered Burgundy Hotel Waiting Carpet Runner framed cleanly in Brushed-Bronze Floor Inlay!
    box(towerIntG, [4.32, 0.014, 1.48], [-9.20, fy + 0.008, shaftFrontZ + 0.86], vm.champagneBronze);
    const lobbyRug = new THREE.Mesh(new THREE.BoxGeometry(4.24, 0.020, 1.40), vm.royalCarpetRunner);
    lobbyRug.position.set(-9.20, fy + 0.011, shaftFrontZ + 0.86);
    lobbyRug.receiveShadow = true;
    towerIntG.add(lobbyRug);

    // Recessed Coffered Elevator Lobby Ceiling Soffit Band w/ Twin Recessed Downlights + Travertine Wall-Grazing LED Cove!
    const ceilDownY = sIdx === towerFloorYs.length ? (towerRoofY + 3.24) : (nextY - 0.32);
    box(towerIntG, [4.38, 0.06, 1.56], [-9.20, ceilDownY + 0.02, shaftFrontZ + 0.86], vm.champagneBronze);
    box(towerIntG, [4.20, 0.07, 1.40], [-9.20, ceilDownY + 0.025, shaftFrontZ + 0.86], vm.venetianPlaster);
    box(towerIntG, [4.30, 0.014, 0.022], [-9.20, ceilDownY - 0.015, shaftFrontZ + 0.14], vm.stepCoveLed, { castShadow: false });
    for (const dx of [-10.2, -8.2]) {
      cylinder(towerIntG, 0.11, 0.13, 0.03, [dx, ceilDownY - 0.01, shaftFrontZ + 0.90], vm.liftFrame, 10);
      cylinder(towerIntG, 0.08, 0.08, 0.034, [dx, ceilDownY - 0.018, shaftFrontZ + 0.90], mats.ledWarm, 8);
    }

    if (sIdx < towerFloorYs.length) {
      // Warm Crema-Marfil Travertine Lower Wainscot + Black-Galaxy Baseboard + Champagne-Bronze Chair-Rail + Flanking Wall Sconces on Stairwell Shaft Wall!
      box(towerIntG, [0.024, 1.20, 2.40], [-11.54, fy + 0.60, carZ], vm.elevMarbleWall, { uvScale: 2.2 });
      box(towerIntG, [0.030, 0.13, 2.42], [-11.545, fy + 0.065, carZ], vm.blackGalaxy, { uvScale: 1.4 });
      box(towerIntG, [0.036, 0.040, 2.42], [-11.548, fy + 1.22, carZ], vm.champagneBronze);
      for (const sz of [-25.32, -26.42]) {
        box(towerIntG, [0.046, 0.22, 0.064], [-11.555, fy + 1.88, sz], vm.champagneBronze);
        cylinder(towerIntG, 0.036, 0.044, 0.16, [-11.59, fy + 1.91, sz], ftLobby.amberSconceMat, 10);
      }
      // Flanking Champagne-Bronze Architectural Lobby Wall Sconces (`x = -11.30, -7.10`)
      for (const sx of [-11.30, -7.10]) {
        box(towerIntG, [0.065, 0.24, 0.05], [sx, fy + 1.58, shaftFrontZ + 0.085], vm.champagneBronze);
        cylinder(towerIntG, 0.040, 0.048, 0.18, [sx, fy + 1.62, shaftFrontZ + 0.12], ftLobby.amberSconceMat, 10);
      }
      if (sIdx === 0) {
        // Ground Floor: Lush Tall Indoor Hotel Parlor Palm emerging cleanly from a Bronze-Trimmed Backlit Black-Galaxy Planter (`x = -11.88`)!
        box(towerIntG, [0.46, 0.46, 0.46], [-11.88, fy + 0.23, shaftFrontZ + 0.48], vm.blackGalaxy, { uvScale: 1.4 });
        box(towerIntG, [0.48, 0.032, 0.48], [-11.88, fy + 0.465, shaftFrontZ + 0.48], vm.champagneBronze);
        box(towerIntG, [0.40, 0.020, 0.40], [-11.88, fy + 0.472, shaftFrontZ + 0.48], vm.shaftDark);
        box(towerIntG, [0.48, 0.028, 0.48], [-11.88, fy + 0.016, shaftFrontZ + 0.48], vm.champagneBronze);
        box(towerIntG, [0.47, 0.010, 0.47], [-11.88, fy + 0.034, shaftFrontZ + 0.48], vm.stepCoveLed, { castShadow: false });
        for (const [cxOff, czOff] of [[-0.228, -0.228], [0.228, -0.228], [-0.228, 0.228], [0.228, 0.228]]) {
          box(towerIntG, [0.020, 0.44, 0.020], [-11.88 + cxOff, fy + 0.23, shaftFrontZ + 0.48 + czOff], vm.champagneBronze);
        }
        const lobbyPalm = createLushPottedPalm(mats, 1.02, 7);
        lobbyPalm.position.set(-11.88, fy + 0.11, shaftFrontZ + 0.48);
        towerIntG.add(lobbyPalm);
      } else {
        // Upper Floors: Sculpted Black-Galaxy Granite & Champagne-Bronze Sand-Urn Pedestal (`x = -11.60`)
        cylinder(towerIntG, 0.135, 0.115, 0.62, [-11.60, fy + 0.31, shaftFrontZ + 0.45], vm.blackGalaxy, 12);
        cylinder(towerIntG, 0.142, 0.142, 0.035, [-11.60, fy + 0.63, shaftFrontZ + 0.45], vm.champagneBronze, 12);
        cylinder(towerIntG, 0.145, 0.145, 0.025, [-11.60, fy + 0.015, shaftFrontZ + 0.45], vm.champagneBronze, 12);
      }
      // Crisp Bronze-Framed Stairwell Wayfinding Level Plaque on Outer Shaft West Wall (`x = -11.535`, facing into stairwell!)
      const stLvlCode = sIdx === 0 ? 'LEVEL GF' : `LEVEL ${String(sIdx + 1).padStart(2, '0')}`;
      const stBadgeTex = makeHallSignTex(stLvlCode, 'STAIRWELL · EXIT');
      box(towerIntG, [0.026, 0.24, 0.62], [-11.54, fy + 1.88, -25.85], vm.champagneBronze);
      const stBadgeMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.56, 0.19),
        new THREE.MeshStandardMaterial({ map: stBadgeTex, emissive: 0xffffff, emissiveMap: stBadgeTex, emissiveIntensity: 0.30 }),
      );
      stBadgeMesh.position.set(-11.556, fy + 1.88, -25.85);
      stBadgeMesh.rotation.y = -Math.PI * 0.5;
      towerIntG.add(stBadgeMesh);

      // 3D Beveled Bronze Hotel Floor Directory Board beside Car 2 (`x = -6.58`, facing lobby!)
      box(towerIntG, [0.56, 0.74, 0.032], [-6.58, fy + 1.58, shaftFrontZ + 0.08], vm.champagneBronze);
      const dirPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.68), vm.floorDirectory);
      dirPlane.position.set(-6.58, fy + 1.58, shaftFrontZ + 0.10);
      towerIntG.add(dirPlane);

      const safetyKit = createCorridorSafetyKit(mats);
      safetyKit.position.set(-5.78, fy, shaftFrontZ + 0.06);
      towerIntG.add(safetyKit);
      for (const lx of [-11.0, -5.2, 0.8]) {
        const lCeilY = sIdx === towerFloorYs.length - 1 ? (nextY - 0.42) : (nextY - 0.30);
        box(towerIntG, [0.58, 0.05, 0.58], [lx, lCeilY, -19.2], mats.ledWhite);
      }
    }
  }

  // --- D) TWIN WALKABLE LUXURY 3D MOVING ELEVATOR CABINS (`car1Cabin` + autonomous `car2Cabin`!) ---
  const car1 = buildLuxuryElevatorCabin('HotelRoyal_WorkingLiftCar1', car1X, carZ, vm, mats, ftLobby, car1Led, true);
  towerIntG.add(car1.cabin);

  const car2 = buildLuxuryElevatorCabin('HotelRoyal_AmbientLiftCar2', car2X, carZ, vm, mats, ftLobby, car2Led, false);
  towerIntG.add(car2.cabin);

  // Autonomous hotel guest traffic schedule for Companion Car 2 (`0 -> 5 -> 9 -> 1 -> 6 -> 0`)
  const car2Route = [0, 5, 9, 1, 6];

  function updateCarKinematics(carObj, doorsArr, lanternsArr, hoistG, ledDisp, liftY, doorOpen, floorIdx, dir) {
    const clampedOpen = THREE.MathUtils.clamp(doorOpen, 0, 1);
    const ease = clampedOpen * clampedOpen * (3 - 2 * clampedOpen);
    carObj.cabin.position.y = liftY;

    // Dynamically contract/extend traction hoist cables strictly ABOVE cabin roof!
    const roofTop = liftY + carObj.ch + 0.10;
    hoistG.position.y = roofTop;
    hoistG.scale.y = Math.max(0.05, shaftTopY - roofTop);

    // Inner car biparting sliding doors
    const carSlide = ease * (carObj.carLeafW * 0.88);
    carObj.carLeftDoor.position.x = -carObj.carLeafW * 0.5 - 0.002 - carSlide;
    carObj.carRightDoor.position.x = carObj.carLeafW * 0.5 + 0.002 + carSlide;

    // Outer landing doors + illuminated arrival Hall Lanterns!
    for (let i = 0; i < doorsArr.length; i++) {
      const fd = doorsArr[i];
      const atThisFloor = Math.abs(liftY - fd.floorY) < 0.35;
      const d = atThisFloor ? ease * fd.slideDist : 0;
      fd.lDoor.position.x = fd.lClosedX - d;
      fd.rDoor.position.x = fd.rClosedX + d;

      const lan = lanternsArr[i];
      if (lan) {
        if (atThisFloor && (ease > 0.08 || dir !== 0)) {
          lan.upLamp.material = dir >= 0 ? vm.lanternUp : vm.lanternIdle;
          lan.dnLamp.material = dir < 0 ? vm.lanternDown : vm.lanternIdle;
        } else {
          lan.upLamp.material = vm.lanternIdle;
          lan.dnLamp.material = vm.lanternIdle;
        }
      }
    }

    // Move active glowing button ring inside Car 1's 3D COP!
    const clampedIdx = THREE.MathUtils.clamp(floorIdx, 0, STOP_CODES.length - 1);
    if (carObj.activeBtnRing && carObj.copBtnCoords[clampedIdx]) {
      carObj.activeBtnRing.position.y = carObj.copBtnCoords[clampedIdx].y;
      carObj.activeBtnRing.position.z = carObj.copBtnCoords[clampedIdx].z;
    }

    const code = STOP_CODES[clampedIdx] || 'GF';
    ledDisp.redraw(code, dir);
  }

  // --- E) REAL-TIME SYNC CONTROLLER FOR BOTH ELEVATORS, DOORS, HOIST CABLES, LANTERNS & LEDS ---
  function sync(liftY, doorOpen, floorIndex, direction, time, podiumState = null, car2Override = null) {
    updateCarKinematics(
      car1, floorDoors, car1Lanterns, hoistCables1, car1Led,
      liftY, doorOpen, floorIndex, direction,
    );

    // Autonomous companion Car 2 hotel traffic cycle (10s per leg: 3.5s door dwell -> 1.2s close -> 4.1s ride -> 1.2s open)
    let c2Y = allStops[0];
    let c2Open = 0;
    let c2Idx = 0;
    let c2Dir = 0;
    if (car2Override) {
      c2Y = car2Override.liftY;
      c2Open = car2Override.doorOpen;
      c2Idx = car2Override.floorIndex;
      c2Dir = car2Override.direction;
    } else {
      const legDur = 11.0;
      const totalDur = legDur * car2Route.length;
      const tMod = ((time || 0) % totalDur + totalDur) % totalDur;
      const legIdx = Math.floor(tMod / legDur);
      const localT = tMod - legIdx * legDur;
      const fromIdx = car2Route[legIdx];
      const toIdx = car2Route[(legIdx + 1) % car2Route.length];
      const yFrom = allStops[fromIdx];
      const yTo = allStops[toIdx];
      if (localT < 3.6) {
        c2Y = yFrom; c2Open = Math.min(1, localT / 0.9); c2Idx = fromIdx; c2Dir = 0;
      } else if (localT < 4.7) {
        c2Y = yFrom; c2Open = Math.max(0, 1 - (localT - 3.6) / 1.1); c2Idx = fromIdx; c2Dir = Math.sign(yTo - yFrom);
      } else if (localT < 9.4) {
        const u = (localT - 4.7) / 4.7;
        const sm = u * u * (3 - 2 * u);
        c2Y = yFrom + (yTo - yFrom) * sm;
        c2Open = 0;
        c2Dir = Math.sign(yTo - yFrom);
        // Find nearest stop index
        let best = fromIdx;
        let bestD = Infinity;
        for (let i = 0; i < allStops.length; i++) {
          const dd = Math.abs(allStops[i] - c2Y);
          if (dd < bestD) { bestD = dd; best = i; }
        }
        c2Idx = best;
      } else {
        c2Y = yTo; c2Open = Math.min(1, (localT - 9.4) / 1.1); c2Idx = toIdx; c2Dir = 0;
      }
    }
    updateCarKinematics(
      car2, car2FloorDoors, car2Lanterns, hoistCables2, car2Led,
      c2Y, c2Open, c2Idx, c2Dir,
    );

    // Optional live animation for Podium Reception Lift (`GF..3F`)
    if (podiumState && podiumState.podiumDoorPairs) {
      const pEase = podiumState.open * podiumState.open * (3 - 2 * podiumState.open);
      for (let i = 0; i < podiumState.podiumDoorPairs.length; i++) {
        const pd = podiumState.podiumDoorPairs[i];
        const active = Math.abs(podiumState.floorY - pd.floorY) < 0.8;
        const d = active ? pEase * pd.slideDist : 0;
        pd.leftLeaf.position.x = pd.leftClosedX - d;
        pd.rightLeaf.position.x = pd.rightClosedX + d;
      }
      if (podiumState.podiumLed) {
        const pCode = podiumState.floorY > 6.0 ? '03' : (podiumState.floorY > 2.2 ? '02' : 'GF');
        podiumState.podiumLed.redraw(pCode, podiumState.open > 0.05 ? 0 : 1);
      }
    }
  }

  return {
    car1Cabin: car1.cabin,
    car2Cabin: car2.cabin,
    floorDoors,
    car2FloorDoors,
    copHitTargets: car1.cabin.userData.copHitTargets || [],
    callBtnIdleMat,
    callBtnActiveMat,
    sync,
  };
}
