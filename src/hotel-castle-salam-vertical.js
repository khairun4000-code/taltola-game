import * as THREE from 'three';
import { box, cylinder, rodBetween } from './scene-utils.js';

/**
 * HOTEL CASTLE SALAM — G-8 K.D.A. AVENUE, ROYAL MORE, KHULNA (EST. 1996)
 * V3 AAA HERITAGE-MODERN SMOKED-BRONZE ART-DECO ELEVATOR & EMPERADOR-MARBLE STAIRWELL
 *
 * 100% Distinct Architectural Identity from Hotel Royal International:
 *  1. Substance-Grade Seamless PBR Materials (1024px WebP Albedo + Normal + Roughness maps):
 *     - Dark Spanish Emperador breccia marble (portal surround, stair risers, sloped dado wainscoting)
 *     - Honed Crema-Marfil ivory marble (stair treads, baseboards, circular cabin/landing inlays)
 *     - Silky Italian Marmorino Venetian lime-plaster (stairwell upper walls w/ boiserie frame trim)
 *     - Plush woven Royal Sapphire-Navy & Antique-Gold Greek-key Art-Deco lobby carpet runner
 *     - Framed Art-Deco Rupsha golden sunburst wall artwork on stairwell mid-landings
 *  2. Sculptural Art-Deco Elevator Portal & Doors (GF -> RF):
 *     - Fluted cylindrical antique-gold corner half-columns w/ carved marble plinths & stepped Art-Deco crown cornice
 *     - Satin champagne-gold biparting doors w/ 3D bronze vertical stiles & Art-Deco chevron ribs (100% pocket-contained!)
 *     - Double-tiered fluted crystal-alabaster Art-Deco wall torches w/ soft warm 2700K radial wall-wash halos
 *     - Sculpted bronze & gold hall call console, diamond-framed arrival lantern, sapphire-white digital LCD, GF Areca palm planter
 *  3. Modern Smoked Bronze-Obsidian Art-Deco Cabin (ZERO wood inside, ZERO raw bathroom mirror!):
 *     - 5 Live `THREE.Reflector` warm smoked bronze-glass panels w/ jewel-like double-arch Art-Deco gold sunburst etching
 *     - 2-Tier Gleaming Champagne-Gold Circular Halo Ring & 8-Spoke Sunburst Dome Ceiling + perimeter cove + vent louver + CCTV
 *     - 8-Point Gold Compass Starburst Circular Emperador & Crema Floor Medallion + 3-wall wrap-around flat-bar gold handrails
 *       w/ curved bronze return elbows & 3-wall under-rail LED wash + frosted alabaster cylindrical corner light columns
 *     - LIVE Floor-Aware Wide Infotainment LCD + Vertical Portrait BNBC Certificate + VIP RFID Keycard COP w/ Braille + 24/7 Intercom
 *  4. 6-Flight Architectural Emperador & Crema Marble Stairwell + Terrace-9 Rooftop Stair:
 *     - Continuous sloped Dark Emperador marble dado wainscoting + sloped antique-gold chair-rails along ALL 12 stair runs!
 *     - Framed Venetian-plaster boiserie wall panels, double-tiered Art-Deco wall torches w/ warm wall-wash halos, round brass
 *       recessed step-lights, unobstructed `GF ➔ 2F` plaques, framed Art-Deco mid-landing heritage art w/ brass picture lights,
 *       clamped red dry-riser standpipe w/ pressure gauge & brass coupling, fire extinguishers & glass hose-reel cabinets,
 *       full-span RF penthouse transom header, and glass-balustrade outdoor Terrace-9 rooftop connecting stair!
 */

const FLOOR_SIGN_TITLES = [
  ['GROUND FLOOR', 'GRAND LOBBY · MÖVENPICK · BUSINESS'],
  ['2ND FLOOR', 'THE AVENUE · BISTRO-C · VIP DINING'],
  ['3RD FLOOR', 'GRAND BALLROOM · CONFERENCE HALLS'],
  ['4TH FLOOR', 'GUEST SUITES 401–408'],
  ['5TH FLOOR', 'EXECUTIVE · KING · PRESIDENTIAL'],
  ['TERRACE-9 · RF', 'ROOFTOP POOL · FITNESS · BBQ DECK'],
];

const STAIR_FLIGHT_LABELS = [
  ['GF ➔ 2F', 'TO 2ND FLOOR · DINING'],
  ['2F ➔ 3F', 'TO 3RD FLOOR · BALLROOM'],
  ['3F ➔ 4F', 'TO 4TH FLOOR · SUITES'],
  ['4F ➔ 5F', 'TO 5TH FLOOR · VIP SUITES'],
  ['5F ➔ MZ', 'TO ROOFTOP ACCESS'],
  ['MZ ➔ RF', 'TO TERRACE-9 POOL & GYM'],
];

/* ============================================================================
 * LIVE WARM SMOKED BRONZE-GLASS SHADER (`THREE.Reflector` w/ Art-Deco Arch Etch)
 * ========================================================================== */

let _csMirrorDepth = 0;
const _csAllMirrors = [];
const _csCamPos = new THREE.Vector3();
const _csObjPos = new THREE.Vector3();

const CS_SMOKED_BRONZE_SHADER = {
  name: 'CastleSalamSmokedBronzeArtDecoV3Shader',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    baseTint: { value: new THREE.Color(0x1f1915) },
    reflectMix: { value: 0.37 },
    brushedStrength: { value: 0.030 },
    etchStrength: { value: 0.0 },
    coveGlow: { value: 0.17 },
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

      float ndv = clamp( abs( dot( normalize( vViewPos ), normalize( vNormalView ) ) ), 0.0, 1.0 );
      float fresnel = pow( 1.0 - ndv, 2.2 ) * 0.24;
      float softSheen = 0.5 + 0.5 * sin( vLocalUv.x * 3.14159 + vLocalUv.y * 1.25 );
      float vertGrad = mix( 0.84, 1.18, vLocalUv.y );
      vec3 metalBase = baseTint * vertGrad + vec3( 1.0, 0.88, 0.72 ) * ( softSheen * brushedStrength * 0.42 );

      // Warm dark smoked bronze-obsidian glossy glass blend (subtle realistic live reflection inside!)
      float mixFactor = clamp( reflectMix + fresnel, 0.20, 0.78 );
      vec3 col = mix( metalBase, reflected, mixFactor );

      // Soft warm 2700K architectural perimeter & under-rail glow wash
      float topWash = pow( smoothstep( 0.66, 1.0, vLocalUv.y ), 2.0 ) * 0.68;
      float botWash = pow( smoothstep( 0.24, 0.0, vLocalUv.y ), 2.2 ) * 0.44;
      float railWash = exp( -abs( vLocalUv.y - 0.34 ) * 22.0 ) * 0.24;
      float sideEdge = min( vLocalUv.x, 1.0 - vLocalUv.x );
      float sideWash = pow( smoothstep( 0.14, 0.0, sideEdge ), 2.4 ) * 0.40;
      col += vec3( 1.0, 0.87, 0.64 ) * ( topWash + botWash + sideWash + railWash ) * coveGlow;

      // Chamfered dark glass edge + razor-fine champagne-gold double perimeter hairline
      float edgeX = min( vLocalUv.x, 1.0 - vLocalUv.x );
      float edgeY = min( vLocalUv.y, 1.0 - vLocalUv.y );
      float minEdge = min( edgeX, edgeY );
      float bevel = smoothstep( 0.0, 0.014, minEdge );
      float trimOuter = smoothstep( 0.022, 0.025, minEdge ) * ( 1.0 - smoothstep( 0.025, 0.028, minEdge ) );
      col *= ( 0.72 + 0.28 * bevel );
      col = mix( col, vec3( 0.84, 0.70, 0.44 ), trimOuter * 0.42 );

      // Bespoke Castle Salam Art-Deco Double-Arch Sunburst & Vertical Micro-Flute Gold Filigree Etching!
      if ( etchStrength > 0.001 ) {
        float innerBorder = smoothstep( 0.052, 0.055, minEdge ) * ( 1.0 - smoothstep( 0.055, 0.058, minEdge ) );
        float inFrame = smoothstep( 0.064, 0.082, minEdge );
        float flutes = ( 1.0 - smoothstep( 0.0, 0.070, abs( fract( vLocalUv.x * 11.0 ) - 0.5 ) ) ) * inFrame * 0.24;
        vec2 archP = vec2( ( vLocalUv.x - 0.5 ) * 1.65, ( vLocalUv.y - 0.70 ) * 2.15 );
        float archR = length( archP );
        float arch1 = ( 1.0 - smoothstep( 0.0, 0.014, abs( archR - 0.45 ) ) ) * step( 0.70, vLocalUv.y ) * inFrame * 0.68;
        float arch2 = ( 1.0 - smoothstep( 0.0, 0.012, abs( archR - 0.36 ) ) ) * step( 0.70, vLocalUv.y ) * inFrame * 0.48;
        float ang = atan( max( 0.0, archP.y ), archP.x );
        float rays = ( 1.0 - smoothstep( 0.0, 0.09, abs( fract( ang * 3.8197 ) - 0.5 ) ) )
          * smoothstep( 0.36, 0.38, archR ) * ( 1.0 - smoothstep( 0.44, 0.46, archR ) ) * step( 0.70, vLocalUv.y ) * inFrame * 0.46;
        float midBand = ( 1.0 - smoothstep( 0.0, 0.006, abs( vLocalUv.y - 0.70 ) ) ) * inFrame * 0.46;
        float etchAmt = clamp(
          ( innerBorder * 0.62 + flutes * ( 1.0 - step( 0.70, vLocalUv.y ) * 0.52 ) + arch1 + arch2 + rays + midBand ) * etchStrength,
          0.0,
          0.38
        );
        col = mix( col, vec3( 0.84, 0.71, 0.46 ), etchAmt );
      }

      gl_FragColor = vec4( col, 1.0 );
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

function createCastleSmokedMirror(
  width,
  height,
  {
    tint = 0xeae0d3,
    baseTint = 0x1f1915,
    reflectMix = 0.37,
    brushedStrength = 0.030,
    etchStrength = 0.0,
    coveGlow = 0.17,
  } = {},
) {
  const geo = new THREE.PlaneGeometry(width, height);
  // Physical Clearcoat HDR PMREM Smoked-Bronze Mirror Glass (MSAA-safe: ZERO mid-RenderPass recursive framebuffer unbinds!)
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(baseTint).lerp(new THREE.Color(tint), 0.14),
    roughness: 0.045,
    metalness: THREE.MathUtils.clamp(0.54 + reflectMix * 0.85, 0.72, 0.96),
    clearcoat: 1.0,
    clearcoatRoughness: 0.024,
    reflectivity: 1.0,
    envMapIntensity: 1.85 * (reflectMix / 0.36),
  });
  const uniforms = {
    uBaseTint: { value: new THREE.Color(baseTint) },
    uBrushedStrength: { value: brushedStrength },
    uEtchStrength: { value: etchStrength },
    uCoveGlow: { value: coveGlow },
  };
  mat.customProgramCacheKey = () => 'cs-smoked-bronze-phys-v5';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBaseTint = uniforms.uBaseTint;
    shader.uniforms.uBrushedStrength = uniforms.uBrushedStrength;
    shader.uniforms.uEtchStrength = uniforms.uEtchStrength;
    shader.uniforms.uCoveGlow = uniforms.uCoveGlow;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vCsLocalUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCsLocalUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uBaseTint;
        uniform float uBrushedStrength;
        uniform float uEtchStrength;
        uniform float uCoveGlow;
        varying vec2 vCsLocalUv;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          float softSheen = 0.5 + 0.5 * sin(vCsLocalUv.x * 3.14159 + vCsLocalUv.y * 1.25);
          float vertGrad = mix(0.86, 1.16, vCsLocalUv.y);
          vec3 metalBase = uBaseTint * vertGrad + vec3(1.0, 0.88, 0.72) * (softSheen * uBrushedStrength * 0.42);
          float edgeX = min(vCsLocalUv.x, 1.0 - vCsLocalUv.x);
          float edgeY = min(vCsLocalUv.y, 1.0 - vCsLocalUv.y);
          float minEdge = min(edgeX, edgeY);
          float bevel = smoothstep(0.0, 0.014, minEdge);
          float trimOuter = smoothstep(0.022, 0.025, minEdge) * (1.0 - smoothstep(0.025, 0.028, minEdge));
          diffuseColor.rgb = mix(diffuseColor.rgb, metalBase, 0.55) * (0.72 + 0.28 * bevel);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.70, 0.44), trimOuter * 0.55);

          float topWash = pow(smoothstep(0.66, 1.0, vCsLocalUv.y), 2.0) * 0.68;
          float botWash = pow(smoothstep(0.24, 0.0, vCsLocalUv.y), 2.2) * 0.44;
          float railWash = exp(-abs(vCsLocalUv.y - 0.34) * 22.0) * 0.24;
          float sideWash = pow(smoothstep(0.14, 0.0, edgeX), 2.4) * 0.40;
          totalEmissiveRadiance += vec3(1.0, 0.87, 0.64) * (topWash + botWash + sideWash + railWash) * uCoveGlow;
          totalEmissiveRadiance += vec3(0.84, 0.70, 0.44) * (trimOuter * 0.24);

          if (uEtchStrength > 0.001) {
            float innerBorder = smoothstep(0.052, 0.055, minEdge) * (1.0 - smoothstep(0.055, 0.058, minEdge));
            float inFrame = smoothstep(0.064, 0.082, minEdge);
            float flutes = (1.0 - smoothstep(0.0, 0.070, abs(fract(vCsLocalUv.x * 11.0) - 0.5))) * inFrame * 0.24;
            vec2 archP = vec2((vCsLocalUv.x - 0.5) * 1.65, (vCsLocalUv.y - 0.70) * 2.15);
            float archR = length(archP);
            float arch1 = (1.0 - smoothstep(0.0, 0.014, abs(archR - 0.45))) * step(0.70, vCsLocalUv.y) * inFrame * 0.68;
            float arch2 = (1.0 - smoothstep(0.0, 0.012, abs(archR - 0.36))) * step(0.70, vCsLocalUv.y) * inFrame * 0.48;
            float ang = atan(max(0.0, archP.y), archP.x);
            float rays = (1.0 - smoothstep(0.0, 0.09, abs(fract(ang * 3.8197) - 0.5)))
              * smoothstep(0.36, 0.38, archR) * (1.0 - smoothstep(0.44, 0.46, archR)) * step(0.70, vCsLocalUv.y) * inFrame * 0.46;
            float midBand = (1.0 - smoothstep(0.0, 0.006, abs(vCsLocalUv.y - 0.70))) * inFrame * 0.46;
            float etchAmt = clamp(
              (innerBorder * 0.62 + flutes * (1.0 - step(0.70, vCsLocalUv.y) * 0.52) + arch1 + arch2 + rays + midBand) * uEtchStrength,
              0.0,
              0.42
            );
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.72, 0.46), etchAmt);
            totalEmissiveRadiance += vec3(0.86, 0.72, 0.46) * (etchAmt * 0.42);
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
 * BESPOKE HOTEL CASTLE SALAM PBR + PROCEDURAL TEXTURES & LIVE DISPLAYS
 * ========================================================================== */

let _csVertMats = null;
const _csTexLoader = new THREE.TextureLoader();

function resolveAssetUrl(relPath) {
  const base = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL)
    ? import.meta.env.BASE_URL
    : './';
  return `${base.replace(/\/$/, '')}/${relPath.replace(/^\//, '')}`;
}

function loadSeamlessWebp(relPath, { srgb = true, repeat = true } = {}, onDone) {
  const url = resolveAssetUrl(relPath);
  _csTexLoader.load(
    url,
    (tex) => {
      if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
      if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
      tex.needsUpdate = true;
      onDone(tex);
    },
    undefined,
    () => { /* Keep instant procedural fallback if offline */ },
  );
}

function makeEmperadorFallbackTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0.0, '#2b1d15');
  g.addColorStop(0.5, '#3b281d');
  g.addColorStop(1.0, '#241811');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeCreamFallbackTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#efe5d2';
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeIvoryFallbackTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e5dac7';
  ctx.fillRect(0, 0, 512, 512);
  let s = 5531;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 120; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const r = 20 + rnd() * 62;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rnd() > 0.5 ? 'rgba(255,250,240,0.14)' : 'rgba(138,118,92,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 4500; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,252,246,0.08)' : 'rgba(120,102,78,0.075)';
    ctx.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 8, 1.5 + rnd() * 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeSconceWallWashTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 512);
  // Realistic vertical up/down architectural sconce light wash cone (2700K warm amber!)
  const gTop = ctx.createRadialGradient(128, 224, 6, 128, 120, 148);
  gTop.addColorStop(0.0, 'rgba(255, 226, 162, 0.78)');
  gTop.addColorStop(0.35, 'rgba(255, 204, 122, 0.34)');
  gTop.addColorStop(1.0, 'rgba(255, 190, 96, 0.0)');
  ctx.fillStyle = gTop;
  ctx.fillRect(0, 0, 256, 270);

  const gBot = ctx.createRadialGradient(128, 288, 6, 128, 392, 148);
  gBot.addColorStop(0.0, 'rgba(255, 226, 162, 0.72)');
  gBot.addColorStop(0.35, 'rgba(255, 204, 122, 0.30)');
  gBot.addColorStop(1.0, 'rgba(255, 190, 96, 0.0)');
  ctx.fillStyle = gBot;
  ctx.fillRect(0, 242, 256, 270);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeChampagneGoldDoorTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');
  // Rich high-contrast Satin Champagne-Gold & Dark-Bronze Art-Deco door finish (crisp even from 6m!)
  const g = ctx.createLinearGradient(0, 0, 512, 0);
  g.addColorStop(0.0, '#846b42');
  g.addColorStop(0.18, '#bfa16c');
  g.addColorStop(0.50, '#e8d4a4');
  g.addColorStop(0.82, '#b99b66');
  g.addColorStop(1.0, '#7d643d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 1024);

  let s = 4192;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 5600; i++) {
    const x = rnd() * 512;
    const y = rnd() * 1024;
    const h = 45 + rnd() * 230;
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,248,230,0.10)' : 'rgba(54,36,14,0.08)';
    ctx.fillRect(x, y, 1.1, h);
  }
  // Recessed dark-bronze outer border band for unmistakable Art-Deco panel depth!
  ctx.fillStyle = 'rgba(46,31,14,0.34)';
  ctx.fillRect(28, 38, 456, 898);
  const innerG = ctx.createLinearGradient(64, 0, 448, 0);
  innerG.addColorStop(0.0, '#a88c58');
  innerG.addColorStop(0.5, '#e5cf9c');
  innerG.addColorStop(1.0, '#9e824f');
  ctx.fillStyle = innerG;
  ctx.fillRect(58, 68, 396, 838);

  ctx.strokeStyle = 'rgba(255,245,212,0.58)';
  ctx.lineWidth = 3;
  ctx.strokeRect(56, 66, 400, 842);
  ctx.strokeStyle = 'rgba(48,32,14,0.62)';
  ctx.lineWidth = 4;
  ctx.strokeRect(86, 100, 340, 774);

  // Subtle vertical satin fluting bands inside recessed panel
  for (let fx = 104; fx < 410; fx += 24) {
    ctx.fillStyle = 'rgba(52,36,16,0.11)';
    ctx.fillRect(fx, 104, 6, 766);
    ctx.fillStyle = 'rgba(255,248,224,0.14)';
    ctx.fillRect(fx + 6, 104, 3, 766);
  }

  // Crisp Art-Deco geometric diamond-chevron ribs down center band
  for (let y = 138; y < 836; y += 64) {
    ctx.strokeStyle = 'rgba(48,32,14,0.52)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(96, y + 28);
    ctx.lineTo(256, y);
    ctx.lineTo(416, y + 28);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,246,216,0.38)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(96, y + 33);
    ctx.lineTo(256, y + 5);
    ctx.lineTo(416, y + 33);
    ctx.stroke();
  }
  // Embossed Dark-Bronze & Gold Art-Deco Center Diamond Medallion Cartouche
  ctx.beginPath();
  ctx.moveTo(256, 376);
  ctx.lineTo(334, 488);
  ctx.lineTo(256, 600);
  ctx.lineTo(178, 488);
  ctx.closePath();
  ctx.fillStyle = 'rgba(42,28,12,0.42)';
  ctx.fill();
  ctx.strokeStyle = '#f2da9a';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(256, 412);
  ctx.lineTo(308, 488);
  ctx.lineTo(256, 564);
  ctx.lineTo(204, 488);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(242,218,154,0.72)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Dark bronze bottom kickplate
  ctx.fillStyle = 'rgba(32,22,12,0.52)';
  ctx.fillRect(10, 944, 492, 74);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeBrushedRoughTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 512);
  let s = 7319;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 3200; i++) {
    const x = rnd() * 256;
    const y = rnd() * 512;
    const h = 36 + rnd() * 140;
    const v = Math.floor(98 + rnd() * 54);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 1.2, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

function makeBrushedNormTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgb(128,128,255)';
  ctx.fillRect(0, 0, 256, 256);
  let s = 5113;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 3000; i++) {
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

function makeGroovedSillTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c8af7a';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#19120c';
  ctx.fillRect(0, 14, 256, 9);
  ctx.fillRect(0, 40, 256, 9);
  ctx.fillStyle = '#8b7449';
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
  ctx.fillStyle = '#4e3924';
  ctx.fillRect(0, 0, 256, 64);
  for (let x = 12; x < 252; x += 18) {
    for (let y = 12; y < 58; y += 18) {
      ctx.beginPath();
      ctx.arc(x, y, 5.0, 0, Math.PI * 2);
      ctx.fillStyle = '#dab96e';
      ctx.fill();
      ctx.strokeStyle = '#332214';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeRoyalNavyCarpetFallbackTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#122645';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#d4af52';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 488, 232);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHeritageArtFallbackTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#132138';
  ctx.fillRect(0, 0, 256, 320);
  ctx.strokeStyle = '#d4af52';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 304);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCastlePortraitSafetyCertTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f2eadb';
  ctx.fillRect(0, 0, 256, 384);
  ctx.strokeStyle = '#92702f';
  ctx.lineWidth = 7;
  ctx.strokeRect(8, 8, 240, 368);
  ctx.strokeStyle = '#132744';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 220, 348);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#132744';
  ctx.font = '900 13px "Manrope", sans-serif';
  ctx.fillText('HOTEL CASTLE SALAM', 128, 48);
  ctx.fillStyle = '#7c2d12';
  ctx.font = '800 10.5px "Manrope", sans-serif';
  ctx.fillText('LIFT SAFETY CERTIFICATE', 128, 68);
  ctx.fillStyle = '#b48a38';
  ctx.fillRect(36, 80, 184, 2);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#1e293b';
  ctx.font = '800 10.5px "Manrope", sans-serif';
  ctx.fillText('• LOAD:  1000 KG (13 PAX)', 30, 110);
  ctx.fillText('• STOPS:  GF – 5F · RF POOL', 30, 136);
  ctx.fillText('• 24/7 RECEPTION INTERCOM', 30, 162);
  ctx.fillText('• NO SMOKING · CCTV ON', 30, 188);

  ctx.beginPath();
  ctx.arc(128, 256, 35, 0, Math.PI * 2);
  ctx.fillStyle = '#132744';
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#c8a14a';
  ctx.stroke();
  ctx.fillStyle = '#f5d478';
  ctx.textAlign = 'center';
  ctx.font = '900 10px "Manrope", sans-serif';
  ctx.fillText('CERTIFIED', 128, 252);
  ctx.font = '800 9px "Manrope", sans-serif';
  ctx.fillText('BNBC · 1996', 128, 266);

  ctx.fillStyle = '#991b1b';
  ctx.font = '900 9.5px "Manrope", sans-serif';
  ctx.fillText('IN CASE OF FIRE USE STAIRS', 128, 338);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * LIVE FLOOR-AWARE PANORAMIC HOTEL INFOTAINMENT LCD (Updates active floor & venue highlight!)
 */
function createCastleLiveInfotainmentLcd() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 340;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  let lastKey = '';

  const cards = [
    { code: 'RF', title: 'TERRACE-9 POOL & GYM', sub: 'SWIMMING · BBQ · CABANAS' },
    { code: '3F', title: 'GRAND BALLROOM', sub: 'CONFERENCE HALLS A · B · C' },
    { code: '2F', title: 'THE AVENUE & BISTRO-C', sub: 'MULTICUISINE & VIP DINING' },
    { code: 'GF', title: 'MÖVENPICK CAFÉ', sub: 'ARTISAN GELATO & ESPRESSO' },
  ];

  function redraw(activeCode = 'GF', dir = 0) {
    const key = `${activeCode}|${dir}`;
    if (key === lastKey) return;
    lastKey = key;

    const g = ctx.createLinearGradient(0, 0, 512, 340);
    g.addColorStop(0.0, '#0b172a');
    g.addColorStop(0.55, '#132744');
    g.addColorStop(1.0, '#0a1424');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 340);
    ctx.strokeStyle = '#d4af52';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 496, 324);

    // Top Heritage Banner
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f5d882';
    ctx.font = '900 20px "Manrope", sans-serif';
    ctx.fillText('HOTEL CASTLE SALAM', 24, 42);
    ctx.fillStyle = '#93c5fd';
    ctx.font = '700 10.5px "Manrope", sans-serif';
    const arrow = dir > 0 ? '▲ ASCENDING' : (dir < 0 ? '▼ DESCENDING' : '● LEVEL ARRIVED');
    ctx.fillText(`NOW AT ${activeCode}  ·  ${arrow}`, 24, 62);

    // Right-side Khulna Weather Pill
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(352, 20, 136, 52);
    ctx.strokeStyle = 'rgba(212,175,82,0.48)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(352, 20, 136, 52);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 22px "Manrope", sans-serif';
    ctx.fillText('29°C', 364, 50);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(454, 44, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 9px "Manrope", sans-serif';
    ctx.fillText('KHULNA · CLEAR', 364, 66);

    ctx.fillStyle = 'rgba(212,175,82,0.48)';
    ctx.fillRect(24, 82, 464, 2);

    // 2x2 Signature Venue Cards (current floor highlights in warm gold!)
    for (let i = 0; i < 4; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cx0 = 26 + col * 236;
      const cy0 = 100 + row * 94;
      const isHere = cards[i].code === activeCode;
      ctx.fillStyle = isHere ? 'rgba(212,175,82,0.18)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(cx0, cy0, 224, 82);
      ctx.strokeStyle = isHere ? '#f5d882' : 'rgba(212,175,82,0.30)';
      ctx.lineWidth = isHere ? 2.4 : 1.5;
      ctx.strokeRect(cx0, cy0, 224, 82);

      ctx.fillStyle = isHere ? '#38bdf8' : '#d4af52';
      ctx.fillRect(cx0 + 10, cy0 + 14, 38, 24);
      ctx.fillStyle = '#0b172a';
      ctx.font = '900 13px "Consolas", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(cards[i].code, cx0 + 29, cy0 + 30);

      ctx.textAlign = 'left';
      ctx.fillStyle = isHere ? '#fef3c7' : '#f8fafc';
      ctx.font = '800 12.5px "Manrope", sans-serif';
      ctx.fillText(cards[i].title, cx0 + 56, cy0 + 30);
      ctx.fillStyle = isHere ? '#bae6fd' : '#93c5fd';
      ctx.font = '600 10px "Manrope", sans-serif';
      ctx.fillText(cards[i].sub, cx0 + 12, cy0 + 62);
    }

    // Bottom Status & Wi-Fi Bar
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f5d882';
    ctx.font = '700 11.5px "Manrope", sans-serif';
    ctx.fillText('WI-FI: CASTLE_SALAM_GUEST   ·   ● VIP KEYCARD ACTIVE (5F / RF)', 256, 314);
    tex.needsUpdate = true;
  }

  redraw('GF', 0);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.58,
    roughness: 0.14,
    metalness: 0.12,
  });
  mat.userData.dynamicMat = true;
  return { mat, redraw };
}

function makeCastleDirectoryTex() {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f1f38';
  ctx.fillRect(0, 0, 384, 512);
  ctx.strokeStyle = '#d4af52';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 372, 500);
  ctx.strokeStyle = 'rgba(243,212,125,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 352, 480);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5d882';
  ctx.font = '900 22px "Manrope", sans-serif';
  ctx.fillText('HOTEL DIRECTORY', 192, 46);
  ctx.fillStyle = '#93c5fd';
  ctx.font = '700 12px "Manrope", sans-serif';
  ctx.fillText('HOTEL CASTLE SALAM · EST. 1996', 192, 68);
  ctx.fillStyle = '#d4af52';
  ctx.fillRect(28, 82, 328, 2);

  const rows = [
    ['RF', 'TERRACE-9 POOL & GYM', 'CABANAS · OPEN BBQ DECK'],
    ['5F', 'PRESIDENTIAL SUITE', 'EXEC 501 · KING 502 · 503'],
    ['4F', 'DELUXE GUEST SUITES', 'ROOMS 401 – 408'],
    ['3F', 'GRAND BALLROOM', 'CONFERENCE HALLS A · B · C'],
    ['2F', 'THE AVENUE & BISTRO-C', 'FINE DINING · VIP SALON'],
    ['GF', 'GRAND LOBBY & CAFÉ', 'MÖVENPICK · BUSINESS CTR'],
  ];
  ctx.textAlign = 'left';
  for (let i = 0; i < rows.length; i++) {
    const ry = 128 + i * 64;
    ctx.fillStyle = '#f5d882';
    ctx.font = '900 20px "Consolas", monospace';
    ctx.fillText(rows[i][0], 30, ry);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 16px "Manrope", sans-serif';
    ctx.fillText(rows[i][1], 82, ry - 4);
    ctx.fillStyle = '#93c5fd';
    ctx.font = '600 12px "Manrope", sans-serif';
    ctx.fillText(rows[i][2], 82, ry + 16);
    if (i < rows.length - 1) {
      ctx.fillStyle = 'rgba(212,175,82,0.22)';
      ctx.fillRect(28, ry + 28, 328, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCastleCopTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 680;
  const ctx = c.getContext('2d');
  // Sculpted Dark Espresso-Bronze, Antique-Gold & Sapphire VIP Keycard COP!
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#1b140f');
  g.addColorStop(0.5, '#30231a');
  g.addColorStop(1, '#18110c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 680);
  ctx.strokeStyle = '#d4af52';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 672);

  ctx.fillStyle = '#f5d882';
  ctx.font = '800 14.5px "Manrope", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOTEL CASTLE SALAM', 128, 30);
  ctx.fillStyle = '#d6c5ab';
  ctx.font = '700 9.5px "Manrope", sans-serif';
  ctx.fillText('1000 KG · 13 PERSONS · VIP LIFT', 128, 48);

  // Digital Indicator Housing
  ctx.fillStyle = '#091426';
  ctx.fillRect(28, 62, 200, 74);
  ctx.strokeStyle = '#d4af52';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 62, 200, 74);

  // VIP Suite RFID Contactless Keycard Scanner Pad!
  ctx.fillStyle = '#0c1c33';
  ctx.fillRect(36, 150, 184, 44);
  ctx.strokeStyle = 'rgba(56,189,248,0.65)';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(36, 150, 184, 44);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(62, 172, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(62, 172, 14, -0.7, 0.7);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '800 10.5px "Manrope", sans-serif';
  ctx.fillText('TAP SUITE KEYCARD', 84, 169);
  ctx.fillStyle = '#93c5fd';
  ctx.font = '700 8.5px "Manrope", sans-serif';
  ctx.fillText('5F SUITES · RF POOL', 84, 183);

  // 10 Floor/Action Tactile Buttons + Engraved Braille Dots beside each button!
  const labels = ['RF', '5F', '4F', '3F', '2F', 'GF', '◄|►', '►|◄', '🔔', '☎'];
  ctx.textAlign = 'center';
  for (let i = 0; i < labels.length; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const bx = col === 0 ? 78 : 178;
    const by = 242 + row * 72;
    const isAlarm = labels[i] === '🔔';
    ctx.beginPath();
    ctx.arc(bx, by, 23, 0, Math.PI * 2);
    ctx.fillStyle = isAlarm ? '#7f1d1d' : '#102038';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = isAlarm ? '#f87171' : '#e6c25b';
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 15.5px "Manrope", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels[i], bx, by + 1);
    // Subtle raised brass Braille tactile dots beside each button
    ctx.fillStyle = '#c8a85c';
    for (let br = 0; br < 3; br++) {
      ctx.beginPath();
      ctx.arc(bx - 33, by - 7 + br * 7, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#d6c5ab';
  ctx.font = '700 10px "Manrope", sans-serif';
  ctx.fillText('PRESS [E] TO SELECT FLOOR', 128, 636);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCastleAuxCopTex() {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b140f';
  ctx.fillRect(0, 0, 384, 128);
  ctx.strokeStyle = '#d4af52';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 376, 120);
  ctx.fillStyle = '#d6c5ab';
  ctx.font = '700 11px "Manrope", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ACCESSIBLE CONTROL · BRAILLE ENABLED', 18, 26);
  const btns = ['GF', '2F', '3F', '4F', '5F', 'RF', '◄|►', '🔔'];
  for (let i = 0; i < btns.length; i++) {
    const bx = 38 + i * 44;
    const by = 74;
    ctx.beginPath();
    ctx.arc(bx, by, 15, 0, Math.PI * 2);
    ctx.fillStyle = i === 7 ? '#7f1d1d' : '#102038';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = i === 0 ? '#38bdf8' : (i === 7 ? '#f87171' : '#d4af52');
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 11px "Manrope", sans-serif';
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
  ctx.fillStyle = '#1b140f';
  ctx.fillRect(0, 0, 320, 144);
  ctx.strokeStyle = '#d4af52';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 312, 136);
  // Slotted architectural bronze speaker grille
  for (let row = 0; row < 7; row++) {
    ctx.fillStyle = '#070504';
    ctx.fillRect(22, 22 + row * 15, 148, 7);
    ctx.fillStyle = 'rgba(212,175,82,0.28)';
    ctx.fillRect(22, 29 + row * 15, 148, 1.5);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f5d882';
  ctx.font = '800 13px "Manrope", sans-serif';
  ctx.fillText('24/7 INTERCOM', 186, 40);
  ctx.fillStyle = '#d6c5ab';
  ctx.font = '700 10px "Manrope", sans-serif';
  ctx.fillText('PRESS BELL FOR', 186, 62);
  ctx.fillText('RECEPTION DESK', 186, 78);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 10px "Manrope", sans-serif';
  ctx.fillText('● LINE ACTIVE', 186, 110);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCastleCrestTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 80;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f1f38';
  ctx.fillRect(0, 0, 512, 80);
  ctx.strokeStyle = '#d4af52';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 72);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5d882';
  ctx.font = '800 21px "Manrope", sans-serif';
  ctx.fillText('★  HOTEL CASTLE SALAM · EST. 1996  ★', 256, 41);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLiftBadgeTex(label = 'CASTLE LIFT') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f1f38';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#d4af52';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 250, 58);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5d882';
  ctx.font = '900 24px "Manrope", sans-serif';
  ctx.fillText(label, 128, 33);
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

function makeHeritageHallSignTex(title, sub) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f1f38';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#d4af52';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 120);
  ctx.strokeStyle = 'rgba(243,212,125,0.48)';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, 488, 104);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5d882';
  ctx.font = '900 34px "Manrope", sans-serif';
  ctx.fillText(title, 256, 54);
  ctx.fillStyle = '#dbeafe';
  ctx.font = '700 19px "Manrope", sans-serif';
  ctx.fillText(sub, 256, 94);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStairFlightPlaqueTex(floorLabel, subLabel) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f1f38';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#d4af52';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 180);
  ctx.fillStyle = '#b48a38';
  ctx.fillRect(22, 26, 96, 140);
  ctx.fillStyle = '#0f1f38';
  for (let s = 0; s < 4; s++) {
    ctx.fillRect(36 + s * 16, 132 - s * 22, 62 - s * 16, 14);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 50px "Manrope", sans-serif';
  ctx.fillText(floorLabel, 142, 86);
  ctx.fillStyle = '#f5d882';
  ctx.font = '700 22px "Manrope", sans-serif';
  ctx.fillText(subLabel, 142, 138);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSapphireDigitalLed(initialCode = 'GF') {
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
    const g = ctx.createLinearGradient(0, 0, 0, 96);
    g.addColorStop(0.0, '#071326');
    g.addColorStop(1.0, '#0c203e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = '#d4af52';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 250, 90);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '900 46px "Manrope", sans-serif';
    ctx.fillText(code, 98, 50);
    const arrow = dir > 0 ? '▲' : (dir < 0 ? '▼' : '◆');
    ctx.fillStyle = dir > 0 ? '#4ade80' : (dir < 0 ? '#fbbf24' : '#f5d882');
    ctx.shadowColor = ctx.fillStyle;
    ctx.font = '900 34px "Manrope", sans-serif';
    ctx.fillText(arrow, 196, 50);
    ctx.shadowBlur = 0;
    tex.needsUpdate = true;
  }

  redraw(initialCode, 0);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.98,
    roughness: 0.16,
    metalness: 0.1,
  });
  mat.userData.dynamicMat = true;
  return { mat, redraw };
}

export function getCastleVerticalMats() {
  if (_csVertMats) return _csVertMats;
  const empFallback = makeEmperadorFallbackTex();
  const creamFallback = makeCreamFallbackTex();
  const stuccoFallback = makeIvoryFallbackTex();
  const carpetFallback = makeRoyalNavyCarpetFallbackTex();
  const artFallback = makeHeritageArtFallbackTex();
  const wallWashTex = makeSconceWallWashTex();
  const doorTex = makeChampagneGoldDoorTex();
  const doorRoughTex = makeBrushedRoughTex();
  const doorNormTex = makeBrushedNormTex();
  const sillTex = makeGroovedSillTex();
  const tactileTex = makeTactileStripTex();
  const certTex = makeCastlePortraitSafetyCertTex();
  const dirTex = makeCastleDirectoryTex();
  const copTex = makeCastleCopTex();
  const auxCopTex = makeCastleAuxCopTex();
  const intercomTex = makeIntercomGrilleTex();
  const crestTex = makeCastleCrestTex();
  const liftBadgeTex = makeLiftBadgeTex('CASTLE LIFT');
  const exitTex = makeFireExitArrowTex('EXIT ↓ GROUND');
  const fhLabelTex = makeFireHoseLabelTex();

  _csVertMats = {
    emperadorMarble: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: empFallback,
      roughness: 0.30,
      metalness: 0.05,
      clearcoat: 0.54,
      clearcoatRoughness: 0.16,
      normalScale: new THREE.Vector2(0.42, 0.42),
    }),
    creamMarbleTread: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: creamFallback,
      roughness: 0.26,
      metalness: 0.04,
      clearcoat: 0.44,
      clearcoatRoughness: 0.18,
      normalScale: new THREE.Vector2(0.28, 0.28),
    }),
    ivoryStucco: new THREE.MeshStandardMaterial({
      color: 0xfbf4e8,
      map: stuccoFallback,
      emissive: 0x3b2f1f,
      emissiveIntensity: 0.08,
      roughness: 0.80,
      metalness: 0.01,
      normalScale: new THREE.Vector2(0.46, 0.46),
    }),
    carpetRunner: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: carpetFallback,
      roughness: 0.92,
      metalness: 0.02,
      normalScale: new THREE.Vector2(0.55, 0.55),
    }),
    stairRunner: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: carpetFallback,
      roughness: 0.90,
      metalness: 0.02,
      normalScale: new THREE.Vector2(0.58, 0.58),
    }),
    runnerTrimNavy: new THREE.MeshStandardMaterial({
      color: 0x102442,
      roughness: 0.92,
      metalness: 0.02,
    }),
    floorMedallion: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: empFallback,
      roughness: 0.16,
      metalness: 0.12,
      clearcoat: 0.80,
      clearcoatRoughness: 0.10,
      normalScale: new THREE.Vector2(0.32, 0.32),
    }),
    jambStatusOpen: new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.55,
      roughness: 0.18,
    }),
    jambStatusIdle: new THREE.MeshStandardMaterial({
      color: 0xffe4ad,
      emissive: 0xd99b38,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    }),
    boiserieCream: new THREE.MeshStandardMaterial({
      color: 0xe6d8bc,
      roughness: 0.52,
      metalness: 0.08,
    }),
    heritageArt: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: artFallback,
      emissive: 0xffecc0,
      emissiveMap: artFallback,
      emissiveIntensity: 0.26,
      roughness: 0.34,
      metalness: 0.12,
    }),
    sconceWallWash: new THREE.MeshBasicMaterial({
      map: wallWashTex,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    champagneDoor: new THREE.MeshStandardMaterial({
      color: 0xf2e7d2,
      map: doorTex,
      roughnessMap: doorRoughTex,
      normalMap: doorNormTex,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughness: 0.48,
      metalness: 0.24,
      envMapIntensity: 0.32,
    }),
    darkBronzeFrame: new THREE.MeshStandardMaterial({
      color: 0x3b2c20,
      normalMap: doorNormTex,
      normalScale: new THREE.Vector2(0.14, 0.14),
      roughness: 0.42,
      metalness: 0.38,
      envMapIntensity: 0.38,
    }),
    darkEspressoShell: new THREE.MeshStandardMaterial({
      color: 0x1e1813,
      map: doorTex,
      normalMap: doorNormTex,
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughness: 0.54,
      metalness: 0.32,
      envMapIntensity: 0.40,
    }),
    smokedGlassFrame: new THREE.MeshPhysicalMaterial({
      color: 0x1b1510,
      roughness: 0.24,
      metalness: 0.44,
      clearcoat: 0.28,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.78,
    }),
    antiqueGold: new THREE.MeshPhysicalMaterial({
      color: 0xd8b45e,
      roughness: 0.26,
      metalness: 0.78,
      clearcoat: 0.24,
    }),
    // Dedicated warm-lit champagne-gold for ceiling halo ring & spokes so undersides gleam instead of turning dark!
    ceilGoldFrame: new THREE.MeshStandardMaterial({
      color: 0xead086,
      emissive: 0x6b4f1d,
      emissiveIntensity: 0.44,
      roughness: 0.28,
      metalness: 0.62,
    }),
    palmLeaf: new THREE.MeshStandardMaterial({
      color: 0x1f5c34,
      roughness: 0.52,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
    soilDark: new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.95 }),
    stairGlass: new THREE.MeshPhysicalMaterial({
      color: 0xe6dfd2,
      roughness: 0.06,
      metalness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    }),
    sillMat: new THREE.MeshStandardMaterial({ map: sillTex, roughness: 0.34, metalness: 0.64 }),
    tactileStrip: new THREE.MeshStandardMaterial({ map: tactileTex, roughness: 0.52, metalness: 0.35 }),
    rubberAstragal: new THREE.MeshStandardMaterial({ color: 0x18130f, roughness: 0.88 }),
    irSensorStrip: new THREE.MeshStandardMaterial({ color: 0x0e0a07, roughness: 0.24, metalness: 0.34 }),
    shadowGap: new THREE.MeshStandardMaterial({ color: 0x17110c, roughness: 0.92 }),
    shaftDark: new THREE.MeshStandardMaterial({ color: 0x191410, roughness: 0.92, metalness: 0.05 }),
    galvSteel: new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.42, metalness: 0.68 }),
    cableSteel: new THREE.MeshStandardMaterial({ color: 0x525b66, roughness: 0.38, metalness: 0.74 }),
    stepCoveLed: new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: 0xffcc78,
      emissiveIntensity: 1.02,
      roughness: 0.24,
    }),
    alabasterGlow: new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: 0xffe0a4,
      emissiveIntensity: 1.18,
      roughness: 0.20,
    }),
    cabinCeilGlow: new THREE.MeshStandardMaterial({
      color: 0xfff9ea,
      emissive: 0xffe8b8,
      emissiveIntensity: 1.44,
      roughness: 0.18,
    }),
    amberSconce: new THREE.MeshStandardMaterial({
      color: 0xfff2d2,
      emissive: 0xffca70,
      emissiveIntensity: 1.38,
      roughness: 0.22,
    }),
    safetyCert: new THREE.MeshStandardMaterial({ map: certTex, roughness: 0.64, metalness: 0.02 }),
    floorDirectory: new THREE.MeshStandardMaterial({
      map: dirTex,
      emissive: 0xffffff,
      emissiveMap: dirTex,
      emissiveIntensity: 0.28,
      roughness: 0.28,
      metalness: 0.14,
    }),
    copMat: new THREE.MeshStandardMaterial({
      map: copTex,
      emissive: 0xffffff,
      emissiveMap: copTex,
      emissiveIntensity: 0.38,
      roughness: 0.28,
      metalness: 0.48,
    }),
    auxCopMat: new THREE.MeshStandardMaterial({
      map: auxCopTex,
      emissive: 0xffffff,
      emissiveMap: auxCopTex,
      emissiveIntensity: 0.46,
      roughness: 0.22,
      metalness: 0.35,
    }),
    intercomMat: new THREE.MeshStandardMaterial({
      map: intercomTex,
      emissive: 0xffffff,
      emissiveMap: intercomTex,
      emissiveIntensity: 0.34,
      roughness: 0.32,
      metalness: 0.40,
    }),
    cabinCrest: new THREE.MeshStandardMaterial({
      map: crestTex,
      emissive: 0xffffff,
      emissiveMap: crestTex,
      emissiveIntensity: 0.38,
      roughness: 0.22,
      metalness: 0.35,
    }),
    liftBadge: new THREE.MeshStandardMaterial({
      map: liftBadgeTex,
      emissive: 0xffffff,
      emissiveMap: liftBadgeTex,
      emissiveIntensity: 0.42,
      roughness: 0.25,
    }),
    fireExitArrow: new THREE.MeshStandardMaterial({
      map: exitTex,
      emissive: 0x10b981,
      emissiveMap: exitTex,
      emissiveIntensity: 0.46,
      roughness: 0.35,
    }),
    fireHoseLabel: new THREE.MeshStandardMaterial({ map: fhLabelTex, roughness: 0.38 }),
    fireRed: new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.34, metalness: 0.28 }),
    crispWhite: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 }),
    cctvRedDot: new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.2 }),
    lanternIdle: new THREE.MeshStandardMaterial({ color: 0x2b3648, roughness: 0.35, metalness: 0.35 }),
    lanternUp: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.05, roughness: 0.20 }),
    lanternDown: new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 2.05, roughness: 0.20 }),
    copBtnMetal: new THREE.MeshStandardMaterial({ color: 0xead082, roughness: 0.26, metalness: 0.72 }),
    copBtnRingActive: new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.6,
      roughness: 0.16,
    }),
  };

  _csVertMats.ivoryStucco.userData.uvScale = 2.05;
  _csVertMats.lanternIdle.userData.dynamicMat = true;
  _csVertMats.lanternUp.userData.dynamicMat = true;
  _csVertMats.lanternDown.userData.dynamicMat = true;
  _csVertMats.copBtnRingActive.userData.dynamicMat = true;
  _csVertMats.jambStatusOpen.userData.dynamicMat = true;
  _csVertMats.jambStatusIdle.userData.dynamicMat = true;

  // Stream seamless 1024px V4 photographic WebP PBR maps (Albedo + Normal + Roughness) into materials!
  loadSeamlessWebp('assets/royal_more/textures/castle_emperador_marble.webp', { srgb: true, repeat: true }, (t) => {
    _csVertMats.emperadorMarble.map = t;
    _csVertMats.emperadorMarble.needsUpdate = true;
  });
  loadSeamlessWebp('assets/royal_more/textures/castle_emperador_marble_nrm.webp', { srgb: false, repeat: true }, (t) => {
    _csVertMats.emperadorMarble.normalMap = t;
    _csVertMats.emperadorMarble.userData._origNormalMap = t;
    _csVertMats.emperadorMarble.needsUpdate = true;
  });
  loadSeamlessWebp('assets/royal_more/textures/castle_emperador_marble_rgh.webp', { srgb: false, repeat: true }, (t) => {
    _csVertMats.emperadorMarble.roughnessMap = t;
    _csVertMats.emperadorMarble.userData._origRoughnessMap = t;
    _csVertMats.emperadorMarble.needsUpdate = true;
  });
  loadSeamlessWebp('assets/royal_more/textures/castle_crema_marble.webp', { srgb: true, repeat: true }, (t) => {
    _csVertMats.creamMarbleTread.map = t;
    _csVertMats.creamMarbleTread.needsUpdate = true;
  });
  loadSeamlessWebp('assets/royal_more/textures/castle_crema_marble_nrm.webp', { srgb: false, repeat: true }, (t) => {
    _csVertMats.creamMarbleTread.normalMap = t;
    _csVertMats.creamMarbleTread.userData._origNormalMap = t;
    _csVertMats.creamMarbleTread.needsUpdate = true;
  });
  loadSeamlessWebp('assets/royal_more/textures/castle_venetian_plaster.webp', { srgb: true, repeat: true }, (t) => {
    _csVertMats.ivoryStucco.map = t;
    _csVertMats.ivoryStucco.needsUpdate = true;
  });
  loadSeamlessWebp('assets/royal_more/textures/castle_venetian_plaster_nrm.webp', { srgb: false, repeat: true }, (t) => {
    _csVertMats.ivoryStucco.normalMap = t;
    _csVertMats.ivoryStucco.userData._origNormalMap = t;
    _csVertMats.ivoryStucco.needsUpdate = true;
  });
  loadSeamlessWebp('assets/royal_more/textures/castle_venetian_plaster_rgh.webp', { srgb: false, repeat: true }, (t) => {
    _csVertMats.ivoryStucco.roughnessMap = t;
    _csVertMats.ivoryStucco.userData._origRoughnessMap = t;
    _csVertMats.ivoryStucco.needsUpdate = true;
  });
  loadSeamlessWebp('assets/royal_more/textures/castle_navy_gold_carpet.webp', { srgb: true, repeat: false }, (t) => {
    _csVertMats.carpetRunner.map = t;
    _csVertMats.carpetRunner.needsUpdate = true;
  });
  loadSeamlessWebp('assets/royal_more/textures/castle_navy_gold_carpet_nrm.webp', { srgb: false, repeat: false }, (t) => {
    _csVertMats.carpetRunner.normalMap = t;
    _csVertMats.carpetRunner.needsUpdate = true;
  });
  loadSeamlessWebp('assets/royal_more/textures/castle_stair_runner.webp', { srgb: true, repeat: false }, (t) => {
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.RepeatWrapping;
    _csVertMats.stairRunner.map = t;
    _csVertMats.stairRunner.needsUpdate = true;
  });
  loadSeamlessWebp('assets/royal_more/textures/castle_stair_runner_nrm.webp', { srgb: false, repeat: false }, (t) => {
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.RepeatWrapping;
    _csVertMats.stairRunner.normalMap = t;
    _csVertMats.stairRunner.needsUpdate = true;
  });
  loadSeamlessWebp('assets/royal_more/textures/castle_floor_medallion.webp', { srgb: true, repeat: false }, (t) => {
    _csVertMats.floorMedallion.map = t;
    _csVertMats.floorMedallion.needsUpdate = true;
  });
  loadSeamlessWebp('assets/royal_more/textures/castle_floor_medallion_nrm.webp', { srgb: false, repeat: false }, (t) => {
    _csVertMats.floorMedallion.normalMap = t;
    _csVertMats.floorMedallion.needsUpdate = true;
  });
  loadSeamlessWebp('assets/royal_more/textures/castle_ceil_dome_diffuser.webp', { srgb: true, repeat: false }, (t) => {
    _csVertMats.cabinCeilGlow.map = t;
    _csVertMats.cabinCeilGlow.emissiveMap = t;
    _csVertMats.cabinCeilGlow.emissive.setHex(0xffffff);
    _csVertMats.cabinCeilGlow.emissiveIntensity = 1.32;
    _csVertMats.cabinCeilGlow.needsUpdate = true;
  });
  loadSeamlessWebp('assets/royal_more/textures/castle_heritage_art.webp', { srgb: true, repeat: false }, (t) => {
    _csVertMats.heritageArt.map = t;
    _csVertMats.heritageArt.emissiveMap = t;
    _csVertMats.heritageArt.needsUpdate = true;
  });

  return _csVertMats;
}

/* ============================================================================
 * SHARED PROCEDURAL ELEVATOR AUDIO ENGINE (Distinct 3-Note Warm Chime + Glide)
 * ========================================================================== */

export function createCastleElevatorAudio() {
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
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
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
      osc.frequency.setValueAtTime(1480, now);
      osc.frequency.exponentialRampToValueAtTime(1120, now + 0.055);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.042, now + 0.008);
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
      const dur = 0.58;
      const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.42;
      const src = ac.createBufferSource();
      src.buffer = buf;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(opening ? 440 : 540, now);
      filter.frequency.linearRampToValueAtTime(opening ? 600 : 320, now + dur);
      filter.Q.value = 2.6;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.024, now + 0.14);
      g.gain.linearRampToValueAtTime(0.016, now + dur - 0.14);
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
        { freq: 783.99, t0: 0.00, dur: 0.55 },
        { freq: 659.25, t0: 0.18, dur: 0.65 },
        { freq: 523.25, t0: 0.36, dur: 0.90 },
      ];
      for (const n of notes) {
        const osc = ac.createOscillator();
        const over = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'sine';
        over.type = 'triangle';
        osc.frequency.setValueAtTime(n.freq, now + n.t0);
        over.frequency.setValueAtTime(n.freq * 2.0, now + n.t0);
        const og = ac.createGain();
        og.gain.value = 0.12;
        g.gain.setValueAtTime(0.0001, now + n.t0);
        g.gain.exponentialRampToValueAtTime(0.068, now + n.t0 + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, now + n.t0 + n.dur);
        osc.connect(g);
        over.connect(og);
        og.connect(g);
        g.connect(ac.destination);
        osc.start(now + n.t0);
        over.start(now + n.t0);
        osc.stop(now + n.t0 + n.dur + 0.04);
        over.stop(now + n.t0 + n.dur + 0.04);
      }
    } catch {}
  }

  function setMotorMoving(moving) {
    if (moving === motorActive) return;
    motorActive = moving;
    const ac = ensureCtx();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      if (moving) {
        if (!motorGain) {
          motorOsc1 = ac.createOscillator();
          motorOsc2 = ac.createOscillator();
          motorGain = ac.createGain();
          motorOsc1.type = 'sine';
          motorOsc2.type = 'triangle';
          motorOsc1.frequency.value = 68;
          motorOsc2.frequency.value = 136;
          motorGain.gain.value = 0.0001;
          motorOsc1.connect(motorGain);
          motorOsc2.connect(motorGain);
          motorGain.connect(ac.destination);
          motorOsc1.start();
          motorOsc2.start();
        }
        motorGain.gain.cancelScheduledValues(now);
        motorGain.gain.setTargetAtTime(0.015, now, 0.14);
      } else if (motorGain) {
        motorGain.gain.cancelScheduledValues(now);
        motorGain.gain.setTargetAtTime(0.0001, now, 0.12);
      }
    } catch {}
  }

  return { playButtonBeep, playDoorGlide, playArrivalChime, setMotorMoving };
}

/* ============================================================================
 * ARCHITECTURAL GEOMETRY HELPERS (SCULPTED ART-DECO SCONCES, PALM, MOULDINGS)
 * ========================================================================== */

function addSlopedWaistSlab(parent, xCenter, width, z0, y0, z1, y1, thickness, mat, uvScale = 1.8, extraLen = 0.16) {
  const dz = z1 - z0;
  const dy = y1 - y0;
  const len = Math.hypot(dz, dy);
  const angle = Math.atan2(dy, dz);
  const geo = new THREE.BoxGeometry(width, thickness, len + extraLen);
  // Tile UVs proportionally on tall sloped dado wainscoting so marble never stretches!
  if (uvScale && uvScale > 0) {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * (len / uvScale), uv.getY(i) * (thickness / uvScale));
    }
  }
  const m = new THREE.Mesh(geo, mat);
  m.position.set(xCenter, (y0 + y1) * 0.5 - thickness * 0.52, (z0 + z1) * 0.5);
  m.rotation.x = -angle;
  parent.add(m);
  return m;
}

/**
 * Clean 4-sided classical beveled Boiserie wall panel frame w/ antique-gold trim & corner rosettes!
 * Zero floating single sticks! rotY = 0 faces +Z, Math.PI/2 faces +X, -Math.PI/2 faces -X.
 */
export function addBoiserieFrame(parent, w, h, x, y, z, rotY, vm) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const t = 0.022;
  const d = 0.014;
  // Outer plaster shadow molding + thin inlaid antique-gold inner fillet
  box(g, [w, t, d], [0, h * 0.5, d * 0.5], vm.antiqueGold, { castShadow: false });
  box(g, [w, t, d], [0, -h * 0.5, d * 0.5], vm.antiqueGold, { castShadow: false });
  box(g, [t, h, d], [-w * 0.5, 0, d * 0.5], vm.antiqueGold, { castShadow: false });
  box(g, [t, h, d], [w * 0.5, 0, d * 0.5], vm.antiqueGold, { castShadow: false });
  // Subtle corner square architectural rosettes
  for (const [cx, cy] of [[-w * 0.5, h * 0.5], [w * 0.5, h * 0.5], [-w * 0.5, -h * 0.5], [w * 0.5, -h * 0.5]]) {
    box(g, [0.038, 0.038, 0.018], [cx, cy, 0.008], vm.darkBronzeFrame, { castShadow: false });
  }
  parent.add(g);
}

/**
 * Plush Royal Sapphire-Navy & Antique-Gold Stair Carpet Runner Wrap + Gleaming 3D Brass Stair Rod w/ Acorn Finials!
 * dirZ = +1 for Half-Flight A (risers face +Z), dirZ = -1 for Half-Flight B (risers face -Z).
 */
function addStepCarpetAndBrassRod(parent, laneX, dirZ, topY, sz, stepD, stepH, stepIdx, vm) {
  const rW = 0.98;
  const v0 = stepIdx * 0.125;
  const v1 = v0 + 0.125;

  // 1) Tread woven wool carpet strip (centered golden sunburst rosette on every step!)
  const tGeo = new THREE.PlaneGeometry(rW, stepD + 0.014);
  const tuv = tGeo.attributes.uv;
  tuv.setXY(0, 0, v1);
  tuv.setXY(1, 1, v1);
  tuv.setXY(2, 0, v0);
  tuv.setXY(3, 1, v0);
  const tMesh = new THREE.Mesh(tGeo, vm.stairRunner);
  tMesh.rotation.x = -Math.PI * 0.5;
  tMesh.position.set(laneX, topY + 0.0068, sz + dirZ * 0.010);
  parent.add(tMesh);

  // 2) Rounded plush bullnose carpet lip hugging step front edge
  const nose = cylinder(parent, 0.010, 0.010, rW, [laneX, topY - 0.0005, sz + dirZ * (stepD * 0.5 + 0.018)], vm.runnerTrimNavy, 8);
  nose.rotation.z = Math.PI * 0.5;

  // 3) Vertical riser carpet wrap (leaves glossy Dark Spanish Emperador marble gleaming on both outer 31cm sides!)
  const rH = Math.max(0.06, stepH - 0.036);
  const rGeo = new THREE.PlaneGeometry(rW, rH);
  const ruv = rGeo.attributes.uv;
  ruv.setXY(0, 0, v0 + 0.09);
  ruv.setXY(1, 1, v0 + 0.09);
  ruv.setXY(2, 0, v0 + 0.02);
  ruv.setXY(3, 1, v0 + 0.02);
  const rMesh = new THREE.Mesh(rGeo, vm.stairRunner);
  rMesh.position.set(laneX, topY - stepH * 0.5 - 0.016, sz + dirZ * (stepD * 0.47 + 0.008));
  if (dirZ < 0) rMesh.rotation.y = Math.PI;
  parent.add(rMesh);

  // 4) Gleaming 3D Brushed Antique-Gold Stair Rod anchored at riser-tread crease w/ dark-bronze eye brackets & spherical finials!
  const rodY = topY - stepH + 0.0125;
  const rodZ = sz + dirZ * (stepD * 0.47 + 0.016);
  const rod = cylinder(parent, 0.0085, 0.0085, rW + 0.09, [laneX, rodY, rodZ], vm.antiqueGold, 8);
  rod.rotation.z = Math.PI * 0.5;
  for (const side of [-1, 1]) {
    box(parent, [0.018, 0.020, 0.022], [laneX + side * (rW * 0.5 + 0.012), rodY, rodZ - dirZ * 0.004], vm.darkBronzeFrame, { castShadow: false });
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 8, 6), vm.antiqueGold);
    fin.position.set(laneX + side * (rW * 0.5 + 0.056), rodY, rodZ);
    parent.add(fin);
  }
}

function addWallHandrailWithBrackets(parent, wallX, wallNormalX, z0, y0, z1, y1, radius, mat, vm) {
  const railX = wallX + wallNormalX * 0.088;
  rodBetween(parent, [railX, y0, z0], [railX, y1, z1], radius, mat, 10);
  rodBetween(parent, [wallX, y0, z0], [railX, y0, z0], radius * 0.85, mat, 8);
  rodBetween(parent, [wallX, y1, z1], [railX, y1, z1], radius * 0.85, mat, 8);
  for (const t of [0.06, 0.36, 0.66, 0.94]) {
    const bz = THREE.MathUtils.lerp(z0, z1, t);
    const by = THREE.MathUtils.lerp(y0, y1, t);
    rodBetween(parent, [wallX, by - 0.042, bz], [railX, by - 0.042, bz], 0.011, vm.darkBronzeFrame, 8);
    rodBetween(parent, [railX, by - 0.042, bz], [railX, by, bz], 0.010, vm.darkBronzeFrame, 8);
    const ros = cylinder(parent, 0.030, 0.030, 0.013, [wallX + wallNormalX * 0.008, by - 0.042, bz], vm.darkBronzeFrame, 10);
    ros.rotation.z = Math.PI * 0.5;
  }
}

/**
 * Sculpted Double-Tiered Art-Deco Crystal-Alabaster Wall Torch w/ Soft Warm 2700K Wall-Wash Halo!
 * rotY = 0 faces +Z, Math.PI/2 faces +X, -Math.PI/2 faces -X.
 */
export function addArtDecoWallTorch(parent, x, y, z, vm, rotY = 0, washScale = 1.0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  // Tapered stepped dark-bronze architectural backplate
  box(g, [0.068, 0.36, 0.022], [0, 0, -0.024], vm.darkBronzeFrame, { castShadow: false });
  box(g, [0.080, 0.030, 0.028], [0, 0.165, -0.020], vm.antiqueGold, { castShadow: false });
  box(g, [0.080, 0.030, 0.028], [0, -0.165, -0.020], vm.antiqueGold, { castShadow: false });
  // Glowing fluted alabaster glass cylinder w/ 3 stepped antique-gold Art-Deco ring collars + finials!
  cylinder(g, 0.038, 0.038, 0.28, [0, 0, 0.014], vm.amberSconce, 12);
  for (const ry of [-0.14, 0.0, 0.14]) {
    cylinder(g, 0.048, 0.048, 0.022, [0, ry, 0.014], vm.antiqueGold, 12);
  }
  cylinder(g, 0.012, 0.034, 0.045, [0, 0.175, 0.014], vm.antiqueGold, 10);
  cylinder(g, 0.034, 0.012, 0.045, [0, -0.175, 0.014], vm.antiqueGold, 10);
  // Soft warm 2700K additive light wash plane hugging the wall behind the sconce!
  if (washScale > 0) {
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.54 * washScale, 1.08 * washScale), vm.sconceWallWash);
    halo.position.set(0, 0, -0.032);
    halo.userData.noMerge = true;
    g.add(halo);
  }
  parent.add(g);
}

/**
 * Sculpted 5-Star Dark Emperador Marble & Backlit Frosted-Alabaster Architectural Pedestal Lantern Urn
 * (Low 0.96m height keeps the `"Hotel Castle Salam"` reception wall lettering 100% crisp & unobstructed!)
 */
export function addSculptedAlabasterPedestalUrn(parent, x, y, z, vm) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  // Stepped Crema-Marfil marble plinth + fluted Dark Emperador pedestal w/ brushed-gold bands
  box(g, [0.48, 0.065, 0.48], [0, 0.0325, 0], vm.creamMarbleTread);
  box(g, [0.42, 0.030, 0.42], [0, 0.080, 0], vm.antiqueGold);
  box(g, [0.36, 0.50, 0.36], [0, 0.345, 0], vm.emperadorMarble, { uvScale: 1.0 });
  for (const [cx, cz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
    cylinder(g, 0.016, 0.016, 0.50, [cx, 0.345, cz], vm.antiqueGold, 8);
  }
  box(g, [0.42, 0.032, 0.42], [0, 0.61, 0], vm.antiqueGold);
  box(g, [0.34, 0.036, 0.34], [0, 0.644, 0], vm.darkBronzeFrame);

  // Glowing translucent frosted-alabaster Art-Deco lantern urn w/ vertical brass cage ribs & finial cap!
  cylinder(g, 0.115, 0.145, 0.032, [0, 0.676, 0], vm.antiqueGold, 16);
  cylinder(g, 0.125, 0.112, 0.25, [0, 0.815, 0], vm.amberSconce, 20);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    cylinder(g, 0.007, 0.007, 0.255, [Math.cos(a) * 0.128, 0.815, Math.sin(a) * 0.128], vm.antiqueGold, 6);
  }
  cylinder(g, 0.142, 0.132, 0.028, [0, 0.945, 0], vm.antiqueGold, 16);
  cylinder(g, 0.014, 0.068, 0.055, [0, 0.985, 0], vm.antiqueGold, 12);
  parent.add(g);
}

function addWallFireExtinguisher(parent, x, y, z, vm) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  box(g, [0.10, 0.36, 0.025], [0, 1.05, 0.015], vm.darkBronzeFrame);
  cylinder(g, 0.072, 0.072, 0.44, [0, 1.02, 0.095], vm.fireRed, 12);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), vm.fireRed);
  dome.position.set(0, 1.24, 0.095);
  g.add(dome);
  cylinder(g, 0.020, 0.024, 0.06, [0, 1.32, 0.095], vm.antiqueGold, 8);
  box(g, [0.09, 0.018, 0.018], [0.03, 1.35, 0.095], vm.rubberAstragal);
  cylinder(g, 0.010, 0.012, 0.34, [0.078, 1.12, 0.095], vm.rubberAstragal, 6);
  cylinder(g, 0.074, 0.074, 0.14, [0, 1.04, 0.095], vm.crispWhite, 12);
  parent.add(g);
}

function addFireHoseReelCabinet(parent, x, y, z, rotY, vm) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  box(g, [0.54, 0.66, 0.14], [0, 1.20, 0.07], vm.fireRed);
  // Recessed dark backplate cleanly behind the coiled red hose drum (zero z-fighting!)
  box(g, [0.44, 0.54, 0.036], [0, 1.20, 0.086], vm.shaftDark);
  cylinder(g, 0.16, 0.16, 0.034, [0, 1.20, 0.122], vm.fireRed, 16).rotation.x = Math.PI * 0.5;
  cylinder(g, 0.062, 0.062, 0.042, [0, 1.20, 0.126], vm.antiqueGold, 12).rotation.x = Math.PI * 0.5;
  cylinder(g, 0.014, 0.020, 0.15, [0.15, 1.06, 0.124], vm.antiqueGold, 8);
  box(g, [0.40, 0.42, 0.010], [0, 1.22, 0.146], vm.stairGlass, { castShadow: false });
  box(g, [0.022, 0.10, 0.026], [0.23, 1.20, 0.152], vm.antiqueGold);
  const fhHeader = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.072), vm.fireHoseLabel);
  fhHeader.position.set(0, 1.465, 0.152);
  g.add(fhHeader);
  parent.add(g);
}

function addCircularWallStepLight(parent, x, y, z, normalX, vm) {
  const ring = cylinder(parent, 0.050, 0.054, 0.022, [x, y, z], vm.antiqueGold, 12);
  ring.rotation.z = Math.PI * 0.5;
  const lens = cylinder(parent, 0.033, 0.033, 0.026, [x + normalX * 0.004, y, z], vm.stepCoveLed, 10);
  lens.rotation.z = Math.PI * 0.5;
}

/* ============================================================================
 * 1. HOTEL CASTLE SALAM SMOKED-BRONZE ART-DECO ELEVATOR SYSTEM (GF -> RF)
 * ========================================================================== */

export function buildCastleSalamElevatorSystem({
  exteriorShellG,
  floorGroups,
  liftAnimG,
  mats,
  stops,
  LIFT_LX,
  LIFT_LZ,
  LIFT_DOOR_Z,
  RIGHT_ROOF_Y,
}) {
  const vm = getCastleVerticalMats();
  const shaftTop = RIGHT_ROOF_Y + 3.05;

  // 1) 3-Sided Full-Height Hollow Elevator Shaft + Terracotta Rooftop Penthouse + Steel T-Guide Rails!
  box(exteriorShellG, [0.22, shaftTop, 2.65], [-1.22, shaftTop * 0.5, LIFT_LZ], mats.taupeShade);
  box(exteriorShellG, [0.22, shaftTop, 2.65], [1.22, shaftTop * 0.5, LIFT_LZ], mats.taupeShade);
  box(exteriorShellG, [2.66, shaftTop, 0.24], [0, shaftTop * 0.5, -7.32], mats.taupeShade);
  box(exteriorShellG, [0.04, shaftTop - 0.3, 2.40], [-1.10, shaftTop * 0.5, LIFT_LZ], vm.shaftDark);
  box(exteriorShellG, [0.04, shaftTop - 0.3, 2.40], [1.10, shaftTop * 0.5, LIFT_LZ], vm.shaftDark);
  box(exteriorShellG, [2.24, shaftTop - 0.3, 0.04], [0, shaftTop * 0.5, -7.20], vm.shaftDark);
  for (const gx of [-1.07, 1.07]) {
    box(exteriorShellG, [0.045, shaftTop - 0.4, 0.065], [gx, shaftTop * 0.5, LIFT_LZ], vm.galvSteel);
  }
  box(exteriorShellG, [3.0, 3.05, 0.24], [0, RIGHT_ROOF_Y + 1.525, -7.40], mats.terracottaPavilion);
  box(exteriorShellG, [0.24, 3.05, 2.85], [-1.42, RIGHT_ROOF_Y + 1.525, -6.02], mats.terracottaPavilion);
  box(exteriorShellG, [0.24, 3.05, 2.85], [1.42, RIGHT_ROOF_Y + 1.525, -6.02], mats.terracottaPavilion);
  box(exteriorShellG, [3.25, 0.28, 3.15], [0, RIGHT_ROOF_Y + 3.10, -6.02], mats.taupeTrim);
  cylinder(exteriorShellG, 0.02, 0.03, 3.0, [-1.25, RIGHT_ROOF_Y + 4.6, -6.5], vm.irSensorStrip, 6);

  // Dynamic Steel Traction Hoist Cables strictly ABOVE cabin roof!
  const hoistCablesG = new THREE.Group();
  hoistCablesG.position.set(LIFT_LX, stops[0].y + 2.48, LIFT_LZ - 0.08);
  hoistCablesG.userData.noMerge = true;
  for (const cxOff of [-0.14, -0.05, 0.05, 0.14]) {
    cylinder(hoistCablesG, 0.009, 0.009, 1.0, [cxOff, 0.5, 0], vm.cableSteel, 6);
  }
  liftAnimG.add(hoistCablesG);

  const ledDisplay = createSapphireDigitalLed('GF');
  const liveInfoLcd = createCastleLiveInfotainmentLcd();
  const landingDoors = [];
  const lanterns = [];
  const jambStatusBars = [];

  // 2) 6 BESPOKE SCULPTURAL EMPERADOR MARBLE & ANTIQUE-GOLD ART-DECO ELEVATOR PORTALS!
  const doorW = 1.40;
  const doorH = 2.26;
  const leafW = doorW * 0.5 - 0.005;

  for (let i = 0; i < stops.length; i++) {
    const sy = stops[i].y;
    const fg = floorGroups[i];
    const isRoof = i === stops.length - 1;
    const wallH = isRoof ? 3.02 : (i === 1 ? 4.40 : 3.78);
    const transH = Math.max(0.45, wallH - doorH);

    // Seamless Dark Spanish Emperador Marble Portal Surround
    box(fg, [0.58, wallH, 0.22], [LIFT_LX - 0.99, sy + wallH * 0.5, LIFT_DOOR_Z], vm.emperadorMarble, { uvScale: 2.0, castShadow: false });
    box(fg, [0.58, wallH, 0.22], [LIFT_LX + 0.99, sy + wallH * 0.5, LIFT_DOOR_Z], vm.emperadorMarble, { uvScale: 2.0, castShadow: false });
    box(fg, [1.44, transH, 0.22], [LIFT_LX, sy + doorH + transH * 0.5, LIFT_DOOR_Z], vm.emperadorMarble, { uvScale: 2.0, castShadow: false });

    // Honed Crema-Marfil Marble Baseboards + Sculpted Fluted Antique-Gold Half-Columns w/ Plinths & Capitals!
    box(fg, [0.58, 0.15, 0.245], [LIFT_LX - 0.99, sy + 0.075, LIFT_DOOR_Z + 0.012], vm.creamMarbleTread, { uvScale: 1.5, castShadow: false });
    box(fg, [0.58, 0.15, 0.245], [LIFT_LX + 0.99, sy + 0.075, LIFT_DOOR_Z + 0.012], vm.creamMarbleTread, { uvScale: 1.5, castShadow: false });
    for (const gx of [-1.28, 1.28]) {
      // Sculpted Art-Deco fluted cylindrical corner half-column
      box(fg, [0.092, wallH, 0.25], [LIFT_LX + gx, sy + wallH * 0.5, LIFT_DOOR_Z + 0.012], vm.darkBronzeFrame, { castShadow: false });
      cylinder(fg, 0.044, 0.044, wallH - 0.40, [LIFT_LX + gx, sy + wallH * 0.5, LIFT_DOOR_Z + 0.125], vm.antiqueGold, 14);
      // Stepped Plinth Base + Carved Capital Ring
      box(fg, [0.13, 0.18, 0.28], [LIFT_LX + gx, sy + 0.09, LIFT_DOOR_Z + 0.024], vm.creamMarbleTread, { castShadow: false });
      box(fg, [0.12, 0.042, 0.29], [LIFT_LX + gx, sy + 0.20, LIFT_DOOR_Z + 0.026], vm.antiqueGold, { castShadow: false });
      box(fg, [0.13, 0.055, 0.295], [LIFT_LX + gx, sy + wallH - 0.16, LIFT_DOOR_Z + 0.026], vm.antiqueGold, { castShadow: false });
      box(fg, [0.15, 0.060, 0.31], [LIFT_LX + gx, sy + wallH - 0.10, LIFT_DOOR_Z + 0.032], vm.darkBronzeFrame, { castShadow: false });
    }
    // 3-Step Sculpted Art-Deco Crown Cornice + Recessed Warm Cove Uplight!
    if (!isRoof) {
      box(fg, [2.72, 0.068, 0.30], [LIFT_LX, sy + wallH - 0.09, LIFT_DOOR_Z + 0.03], vm.darkBronzeFrame, { castShadow: false });
      box(fg, [2.78, 0.044, 0.33], [LIFT_LX, sy + wallH - 0.035, LIFT_DOOR_Z + 0.042], vm.antiqueGold, { castShadow: false });
      box(fg, [2.56, 0.018, 0.028], [LIFT_LX, sy + wallH - 0.135, LIFT_DOOR_Z + 0.155], vm.stepCoveLed, { castShadow: false });
    }

    // Stepped Dark-Bronze & Antique-Gold Heritage Portal Architrave + `CASTLE LIFT` Navy-Gold Plaque!
    box(fg, [0.11, doorH + 0.12, 0.25], [LIFT_LX - doorW * 0.5 - 0.055, sy + (doorH + 0.12) * 0.5, LIFT_DOOR_Z + 0.01], vm.darkBronzeFrame, { castShadow: false });
    box(fg, [0.11, doorH + 0.12, 0.25], [LIFT_LX + doorW * 0.5 + 0.055, sy + (doorH + 0.12) * 0.5, LIFT_DOOR_Z + 0.01], vm.darkBronzeFrame, { castShadow: false });
    box(fg, [doorW + 0.22, 0.12, 0.25], [LIFT_LX, sy + doorH + 0.06, LIFT_DOOR_Z + 0.01], vm.darkBronzeFrame, { castShadow: false });
    box(fg, [0.038, doorH + 0.16, 0.265], [LIFT_LX - doorW * 0.5 - 0.126, sy + (doorH + 0.16) * 0.5, LIFT_DOOR_Z + 0.012], vm.antiqueGold, { castShadow: false });
    box(fg, [0.038, doorH + 0.16, 0.265], [LIFT_LX + doorW * 0.5 + 0.126, sy + (doorH + 0.16) * 0.5, LIFT_DOOR_Z + 0.012], vm.antiqueGold, { castShadow: false });
    box(fg, [doorW + 0.295, 0.038, 0.265], [LIFT_LX, sy + doorH + 0.135, LIFT_DOOR_Z + 0.012], vm.antiqueGold, { castShadow: false });
    box(fg, [0.018, doorH + 0.02, 0.255], [LIFT_LX - doorW * 0.5 - 0.008, sy + doorH * 0.5, LIFT_DOOR_Z + 0.008], vm.antiqueGold, { castShadow: false });
    box(fg, [0.018, doorH + 0.02, 0.255], [LIFT_LX + doorW * 0.5 + 0.008, sy + doorH * 0.5, LIFT_DOOR_Z + 0.008], vm.antiqueGold, { castShadow: false });
    // Modern luxury vertical backlit door-edge status LED strips (switches warm amber ↔ soft sapphire when open!)
    const jBarL = new THREE.Mesh(new THREE.BoxGeometry(0.009, doorH - 0.08, 0.014), vm.jambStatusIdle);
    jBarL.position.set(LIFT_LX - doorW * 0.5 + 0.002, sy + doorH * 0.5, LIFT_DOOR_Z + 0.124);
    jBarL.userData.noMerge = true;
    liftAnimG.add(jBarL);
    const jBarR = new THREE.Mesh(new THREE.BoxGeometry(0.009, doorH - 0.08, 0.014), vm.jambStatusIdle);
    jBarR.position.set(LIFT_LX + doorW * 0.5 - 0.002, sy + doorH * 0.5, LIFT_DOOR_Z + 0.124);
    jBarR.userData.noMerge = true;
    liftAnimG.add(jBarR);
    jambStatusBars.push({ y: sy, left: jBarL, right: jBarR });
    const badgeMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.082), vm.liftBadge);
    badgeMesh.position.set(LIFT_LX, sy + doorH + 0.06, LIFT_DOOR_Z + 0.138);
    fg.add(badgeMesh);

    // IR Safety Curtain + Warm Brass Grooved Door Sill Track
    box(fg, [0.016, doorH - 0.05, 0.022], [LIFT_LX - doorW * 0.5 + 0.01, sy + doorH * 0.5, LIFT_DOOR_Z - 0.06], vm.irSensorStrip, { castShadow: false });
    box(fg, [0.016, doorH - 0.05, 0.022], [LIFT_LX + doorW * 0.5 - 0.01, sy + doorH * 0.5, LIFT_DOOR_Z - 0.06], vm.irSensorStrip, { castShadow: false });
    box(fg, [doorW + 0.04, 0.04, 0.08], [LIFT_LX, sy + doorH - 0.02, LIFT_DOOR_Z - 0.06], vm.irSensorStrip, { castShadow: false });
    const sill = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.08, 0.020, 0.26), vm.sillMat);
    sill.position.set(LIFT_LX, sy + 0.010, LIFT_DOOR_Z + 0.01);
    fg.add(sill);

    // Live Sapphire-White Modern Digital LCD Floor Indicator directly above portal!
    const ledY = isRoof ? (sy + 2.52) : (sy + 2.54);
    box(fg, [0.58, 0.205, 0.046], [LIFT_LX, ledY, LIFT_DOOR_Z + 0.125], vm.darkBronzeFrame, { castShadow: false });
    box(fg, [0.60, 0.022, 0.050], [LIFT_LX, ledY + 0.108, LIFT_DOOR_Z + 0.125], vm.antiqueGold, { castShadow: false });
    box(fg, [0.60, 0.018, 0.050], [LIFT_LX, ledY - 0.106, LIFT_DOOR_Z + 0.125], vm.antiqueGold, { castShadow: false });
    const indMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.168), ledDisplay.mat);
    indMesh.position.set(LIFT_LX, ledY, LIFT_DOOR_Z + 0.151);
    indMesh.userData.noMerge = true;
    fg.add(indMesh);

    // Royal-Navy & Double Antique-Gold Heritage Floor Signboard + Bronze Picture-Light Bar!
    const [fTitle, fSub] = FLOOR_SIGN_TITLES[i] || [`FLOOR ${i + 1}`, 'HOTEL CASTLE SALAM'];
    const signTex = makeHeritageHallSignTex(fTitle, fSub);
    const signY = isRoof ? (sy + 2.82) : (sy + 2.98);
    const signH = isRoof ? 0.28 : 0.36;
    box(fg, [1.58, signH, 0.042], [LIFT_LX, signY, LIFT_DOOR_Z + 0.12], vm.antiqueGold, { castShadow: false });
    const signPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(1.50, signH - 0.06),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.38 }),
    );
    signPlate.position.set(LIFT_LX, signY, LIFT_DOOR_Z + 0.145);
    fg.add(signPlate);
    if (!isRoof) {
      box(fg, [1.14, 0.022, 0.032], [LIFT_LX, signY + 0.24, LIFT_DOOR_Z + 0.195], vm.antiqueGold, { castShadow: false });
      box(fg, [1.06, 0.011, 0.016], [LIFT_LX, signY + 0.228, LIFT_DOOR_Z + 0.195], vm.stepCoveLed, { castShadow: false });
      for (const bx of [-0.38, 0.38]) {
        box(fg, [0.018, 0.018, 0.095], [LIFT_LX + bx, signY + 0.24, LIFT_DOOR_Z + 0.142], vm.antiqueGold, { castShadow: false });
      }
    }

    // Sculpted Antique-Gold & Dark-Bronze Hall Call Console (`x = +1.00`) w/ Tactile Bezel & VIP Badge Icon!
    box(fg, [0.18, 0.45, 0.036], [LIFT_LX + 1.00, sy + 1.22, LIFT_DOOR_Z + 0.12], vm.antiqueGold, { castShadow: false });
    box(fg, [0.14, 0.40, 0.042], [LIFT_LX + 1.00, sy + 1.22, LIFT_DOOR_Z + 0.126], vm.darkBronzeFrame, { castShadow: false });
    if (i < stops.length - 1) {
      const upR = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0046, 8, 16), vm.copBtnMetal);
      upR.position.set(LIFT_LX + 1.00, sy + 1.31, LIFT_DOOR_Z + 0.150);
      fg.add(upR);
      cylinder(fg, 0.018, 0.018, 0.014, [LIFT_LX + 1.00, sy + 1.31, LIFT_DOOR_Z + 0.148], vm.stepCoveLed, 12).rotation.x = Math.PI * 0.5;
    }
    if (i > 0) {
      const dnR = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0046, 8, 16), vm.copBtnMetal);
      dnR.position.set(LIFT_LX + 1.00, sy + 1.18, LIFT_DOOR_Z + 0.150);
      fg.add(dnR);
      cylinder(fg, 0.018, 0.018, 0.014, [LIFT_LX + 1.00, sy + 1.18, LIFT_DOOR_Z + 0.148], vm.stepCoveLed, 12).rotation.x = Math.PI * 0.5;
    }
    cylinder(fg, 0.013, 0.013, 0.016, [LIFT_LX + 1.00, sy + 1.06, LIFT_DOOR_Z + 0.148], vm.antiqueGold, 10).rotation.x = Math.PI * 0.5;

    // Illuminated Art-Deco Arrival Hall Lantern (Sapphire Up `▲` / Amber Down `▼`) on Left Pier!
    box(fg, [0.125, 0.28, 0.036], [LIFT_LX - 1.00, sy + 2.08, LIFT_DOOR_Z + 0.12], vm.antiqueGold, { castShadow: false });
    box(fg, [0.098, 0.24, 0.040], [LIFT_LX - 1.00, sy + 2.08, LIFT_DOOR_Z + 0.124], vm.darkBronzeFrame, { castShadow: false });
    const upLamp = new THREE.Mesh(new THREE.ConeGeometry(0.031, 0.064, 3), vm.lanternIdle);
    upLamp.position.set(LIFT_LX - 1.00, sy + 2.138, LIFT_DOOR_Z + 0.148);
    upLamp.userData.noMerge = true;
    liftAnimG.add(upLamp);
    const dnLamp = new THREE.Mesh(new THREE.ConeGeometry(0.031, 0.064, 3), vm.lanternIdle);
    dnLamp.position.set(LIFT_LX - 1.00, sy + 2.022, LIFT_DOOR_Z + 0.148);
    dnLamp.rotation.z = Math.PI;
    dnLamp.userData.noMerge = true;
    liftAnimG.add(dnLamp);
    lanterns.push({ y: sy, upLamp, dnLamp });

    // Sculpted Double-Tiered Art-Deco Alabaster Wall Torches + Plush Royal-Navy Greek-Key Carpet + Wall-Mounted Directory!
    if (!isRoof) {
      for (const sx of [-1.05, 1.05]) {
        addArtDecoWallTorch(fg, LIFT_LX + sx, sy + 1.66, LIFT_DOOR_Z + 0.148, vm, 0, 1.0);
      }
      box(fg, [2.48, 0.014, 1.24], [LIFT_LX, sy + 0.008, LIFT_DOOR_Z + 0.78], vm.antiqueGold, { castShadow: false });
      const rug = new THREE.Mesh(new THREE.BoxGeometry(2.40, 0.020, 1.16), vm.carpetRunner);
      rug.position.set(LIFT_LX, sy + 0.011, LIFT_DOOR_Z + 0.78);
      rug.receiveShadow = true;
      fg.add(rug);

      if (i === 0) {
        // GF Hotel Directory cleanly centered between Art-Deco sconces on Stairwell Closure Wall!
        box(fg, [0.58, 0.74, 0.034], [4.53, sy + 1.88, LIFT_DOOR_Z + 0.125], vm.antiqueGold, { castShadow: false });
        const dirPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.68), vm.floorDirectory);
        dirPlane.position.set(4.53, sy + 1.88, LIFT_DOOR_Z + 0.145);
        fg.add(dirPlane);
        // Sculpted low-profile Emperador & Backlit-Alabaster Pedestal Lantern Urn (keeps `"Castle Salam"` sign 100% clear!)
        addSculptedAlabasterPedestalUrn(fg, -1.64, sy, LIFT_DOOR_Z + 0.34, vm);
      } else {
        box(fg, [0.030, 0.68, 0.52], [-1.345, sy + 1.58, LIFT_DOOR_Z - 0.85], vm.antiqueGold, { castShadow: false });
        const dirPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.62), vm.floorDirectory);
        dirPlane.position.set(-1.364, sy + 1.58, LIFT_DOOR_Z - 0.85);
        dirPlane.rotation.y = -Math.PI * 0.5;
        fg.add(dirPlane);
      }
    }

    // REAL 3D BIPARTING SLIDING SATIN CHAMPAGNE-GOLD ART-DECO CHEVRON DOORS w/ 3D BRONZE MOLDING STILES (100% POCKET-CONTAINED!)
    const doorL = new THREE.Group();
    doorL.position.set(LIFT_LX - leafW * 0.5 - 0.002, sy + doorH * 0.5, LIFT_DOOR_Z - 0.03);
    doorL.userData.noMerge = true;
    box(doorL, [leafW, doorH - 0.02, 0.042], [0, 0, 0], vm.champagneDoor);
    // 3D recessed dark-bronze vertical Art-Deco accent trim rails + gold centerline fillet!
    box(doorL, [0.016, doorH - 0.04, 0.047], [leafW * 0.5 - 0.024, 0, 0.002], vm.darkBronzeFrame);
    box(doorL, [0.012, doorH - 0.24, 0.046], [-leafW * 0.32, 0, 0.003], vm.darkBronzeFrame);
    box(doorL, [0.012, doorH - 0.24, 0.046], [leafW * 0.28, 0, 0.003], vm.darkBronzeFrame);
    box(doorL, [leafW - 0.06, 0.14, 0.046], [0, -(doorH * 0.5) + 0.08, 0.002], vm.darkBronzeFrame);
    box(doorL, [0.018, doorH - 0.02, 0.049], [leafW * 0.5 - 0.005, 0, 0], vm.rubberAstragal);
    liftAnimG.add(doorL);

    const doorR = new THREE.Group();
    doorR.position.set(LIFT_LX + leafW * 0.5 + 0.002, sy + doorH * 0.5, LIFT_DOOR_Z - 0.03);
    doorR.userData.noMerge = true;
    box(doorR, [leafW, doorH - 0.02, 0.042], [0, 0, 0], vm.champagneDoor);
    box(doorR, [0.016, doorH - 0.04, 0.047], [-leafW * 0.5 + 0.024, 0, 0.002], vm.darkBronzeFrame);
    box(doorR, [0.012, doorH - 0.24, 0.046], [leafW * 0.32, 0, 0.003], vm.darkBronzeFrame);
    box(doorR, [0.012, doorH - 0.24, 0.046], [-leafW * 0.28, 0, 0.003], vm.darkBronzeFrame);
    box(doorR, [leafW - 0.06, 0.14, 0.046], [0, -(doorH * 0.5) + 0.08, 0.002], vm.darkBronzeFrame);
    box(doorR, [0.018, doorH - 0.02, 0.049], [-leafW * 0.5 + 0.005, 0, 0], vm.rubberAstragal);
    liftAnimG.add(doorR);

    landingDoors.push({
      y: sy,
      left: doorL,
      right: doorR,
      leftClosedX: LIFT_LX - leafW * 0.5 - 0.002,
      rightClosedX: LIFT_LX + leafW * 0.5 + 0.002,
      slideDist: leafW * 0.78,
    });
  }

  // 3) WALKABLE SMOKED BRONZE-GLASS ART-DECO ELEVATOR CABIN (ZERO WOOD, 2-TIER CHAMPAGNE HALO CEILING & STARBURST FLOOR!)
  const cabinG = new THREE.Group();
  cabinG.name = 'CastleSalamSmokedBronzeArtDecoCabin';
  cabinG.position.set(LIFT_LX, stops[0].y, LIFT_LZ);
  cabinG.userData.noMerge = true;

  const cw = 2.08;
  const cd = 2.18;
  const ch = 2.40;

  // Cabin illumination is driven by Castle Salam's pooled scene-root key lights + ceiling cove emissives (ZERO child-group PointLight shader recompiles!)
  const cabinLight = null;

  // a) Waterjet-Cut 16-Point Art-Deco Compass Starburst Marble & Brushed-Gold Floor Medallion!
  box(cabinG, [cw, 0.08, cd], [0, -0.04, 0], vm.emperadorMarble, { uvScale: 1.4 });
  box(cabinG, [cw - 0.22, 0.012, cd - 0.22], [0, 0.006, 0], vm.antiqueGold);
  box(cabinG, [cw - 0.28, 0.014, cd - 0.28], [0, 0.008, 0], vm.creamMarbleTread, { uvScale: 1.5 });
  const medDisc = new THREE.Mesh(new THREE.CircleGeometry(0.71, 48), vm.floorMedallion);
  medDisc.rotation.x = -Math.PI * 0.5;
  medDisc.position.set(0, 0.0165, 0);
  medDisc.receiveShadow = true;
  cabinG.add(medDisc);
  const medRing = new THREE.Mesh(new THREE.TorusGeometry(0.705, 0.011, 10, 48), vm.antiqueGold);
  medRing.rotation.x = Math.PI * 0.5;
  medRing.position.set(0, 0.0155, 0);
  cabinG.add(medRing);

  const cabSill = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.018, 0.14), vm.sillMat);
  cabSill.position.set(0, 0.009, cd * 0.5 - 0.04);
  cabinG.add(cabSill);
  box(cabinG, [1.44, 0.012, 0.024], [0, 0.008, cd * 0.5 - 0.125], vm.antiqueGold);
  box(cabinG, [1.34, 0.009, 0.010], [0, 0.009, cd * 0.5 - 0.112], vm.stepCoveLed, { castShadow: false });

  // b) Matte-Satin Dark Espresso-Bronze Structural Shell (zero glare orbs in reflections!)
  box(cabinG, [0.06, ch, cd], [-cw * 0.5 + 0.03, ch * 0.5, 0], vm.darkEspressoShell);
  box(cabinG, [0.06, ch, cd], [cw * 0.5 - 0.03, ch * 0.5, 0], vm.darkEspressoShell);
  box(cabinG, [cw, ch, 0.06], [0, ch * 0.5, -cd * 0.5 + 0.03], vm.darkEspressoShell);
  for (const sx of [-cw * 0.5 + 0.066, cw * 0.5 - 0.066]) {
    box(cabinG, [0.018, 0.18, cd - 0.12], [sx, 0.10, 0], vm.darkBronzeFrame);
    box(cabinG, [0.012, 0.012, cd - 0.22], [sx + (sx < 0 ? 0.010 : -0.010), 0.018, 0], vm.stepCoveLed, { castShadow: false });
  }
  box(cabinG, [cw - 0.12, 0.18, 0.018], [0, 0.10, -cd * 0.5 + 0.066], vm.darkBronzeFrame);
  box(cabinG, [cw - 0.22, 0.012, 0.012], [0, 0.018, -cd * 0.5 + 0.076], vm.stepCoveLed, { castShadow: false });

  // c) 5 LIVE WARM SMOKED BRONZE-GLASS MIRROR PANELS w/ DOUBLE-ARCH ART-DECO SUNBURST GOLD ETCHING!
  const wallMirrorH = ch - 0.30;
  const wallMirrorY = 0.20 + wallMirrorH * 0.5;
  const rearLowerSmoked = createCastleSmokedMirror(cw - 0.26, 0.68, {
    res: 384, tint: 0xe6d9c7, baseTint: 0x1a1410, reflectMix: 0.29, brushedStrength: 0.036, etchStrength: 0.24, coveGlow: 0.16, maxDist: 11.5,
  });
  rearLowerSmoked.position.set(0, 0.56, -cd * 0.5 + 0.070);
  cabinG.add(rearLowerSmoked);

  const rearUpperMirror = createCastleSmokedMirror(cw - 0.28, 1.24, {
    res: 768, tint: 0xf0e4d2, baseTint: 0x221b15, reflectMix: 0.52, brushedStrength: 0.014, etchStrength: 0.0, coveGlow: 0.14, maxDist: 11.5,
  });
  rearUpperMirror.position.set(0, 1.58, -cd * 0.5 + 0.074);
  cabinG.add(rearUpperMirror);
  box(cabinG, [cw - 0.20, 0.026, 0.028], [0, 0.94, -cd * 0.5 + 0.076], vm.antiqueGold);
  // Royal-Navy & Antique-Gold `★ HOTEL CASTLE SALAM · EST. 1996 ★` Crest Plaque!
  box(cabinG, [0.78, 0.11, 0.018], [0, 2.265, -cd * 0.5 + 0.076], vm.antiqueGold);
  const crestMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.088), vm.cabinCrest);
  crestMesh.position.set(0, 2.265, -cd * 0.5 + 0.087);
  cabinG.add(crestMesh);

  // Sculpted Frosted Alabaster Glass Cylindrical Corner Light Columns w/ Tiered Antique-Gold Collar Rings!
  for (const mx of [-cw * 0.5 + 0.11, cw * 0.5 - 0.11]) {
    cylinder(cabinG, 0.025, 0.025, wallMirrorH - 0.06, [mx, wallMirrorY, -cd * 0.5 + 0.092], vm.alabasterGlow, 14);
    for (const ry of [wallMirrorY + wallMirrorH * 0.5 - 0.03, 1.72, 0.94, wallMirrorY - wallMirrorH * 0.5 + 0.03]) {
      cylinder(cabinG, 0.033, 0.033, 0.030, [mx, ry, -cd * 0.5 + 0.092], vm.antiqueGold, 14);
    }
  }
  // Paired Sculptural Ribbed-Bronze & Gold Inner Rear-Mirror Framing Pilasters (St. Regis bespoke look!)
  for (const px of [-0.74, 0.74]) {
    box(cabinG, [0.022, 1.24, 0.016], [px, 1.58, -cd * 0.5 + 0.078], vm.antiqueGold);
    box(cabinG, [0.008, 1.20, 0.020], [px, 1.58, -cd * 0.5 + 0.081], vm.darkBronzeFrame);
  }

  const leftSmoked = createCastleSmokedMirror(cd - 0.24, wallMirrorH, {
    res: 768, tint: 0xe8dcc9, baseTint: 0x1e1813, reflectMix: 0.37, brushedStrength: 0.030, etchStrength: 0.30, coveGlow: 0.18, maxDist: 11.5,
  });
  leftSmoked.position.set(-cw * 0.5 + 0.072, wallMirrorY, -0.01);
  leftSmoked.rotation.y = Math.PI * 0.5;
  cabinG.add(leftSmoked);

  const rightSmoked = createCastleSmokedMirror(cd - 0.24, wallMirrorH, {
    res: 768, tint: 0xe8dcc9, baseTint: 0x1e1813, reflectMix: 0.37, brushedStrength: 0.030, etchStrength: 0.30, coveGlow: 0.18, maxDist: 11.5,
  });
  rightSmoked.position.set(cw * 0.5 - 0.072, wallMirrorY, -0.01);
  rightSmoked.rotation.y = -Math.PI * 0.5;
  cabinG.add(rightSmoked);

  for (const sx of [-cw * 0.5 + 0.076, cw * 0.5 - 0.076]) {
    const seamZs = sx < 0 ? [-0.04] : [-0.36, 0.28];
    for (const mz of seamZs) {
      box(cabinG, [0.012, wallMirrorH, 0.026], [sx, wallMirrorY, mz], vm.antiqueGold);
    }
    cylinder(cabinG, 0.021, 0.021, wallMirrorH - 0.06, [sx + (sx < 0 ? 0.014 : -0.014), wallMirrorY, cd * 0.5 - 0.14], vm.alabasterGlow, 12);
    for (const ry of [wallMirrorY + wallMirrorH * 0.5 - 0.03, 0.94, wallMirrorY - wallMirrorH * 0.5 + 0.03]) {
      cylinder(cabinG, 0.028, 0.028, 0.026, [sx + (sx < 0 ? 0.014 : -0.014), ry, cd * 0.5 - 0.14], vm.antiqueGold, 10);
    }
  }

  // d) Wrap-Around Flat-Bar Brushed Antique-Gold Handrails w/ Curved Return Elbows + 3-WALL UNDER-RAIL WARM LED!
  const railX = cw * 0.5 - 0.14;
  const railBackZ = -cd * 0.5 + 0.14;
  box(cabinG, [railX * 2, 0.054, 0.024], [0, 0.90, railBackZ], vm.antiqueGold);
  box(cabinG, [railX * 1.98, 0.010, 0.027], [0, 0.90, railBackZ], vm.darkBronzeFrame);
  box(cabinG, [railX * 1.88, 0.008, 0.009], [0, 0.868, railBackZ], vm.stepCoveLed, { castShadow: false });
  for (const hx of [-0.56, 0.56]) {
    box(cabinG, [0.024, 0.024, 0.072], [hx, 0.90, -cd * 0.5 + 0.10], vm.darkBronzeFrame);
    cylinder(cabinG, 0.034, 0.034, 0.014, [hx, 0.90, -cd * 0.5 + 0.072], vm.darkBronzeFrame, 12).rotation.x = Math.PI * 0.5;
  }
  for (const signX of [-1, 1]) {
    const sx = signX * railX;
    const wallMountX = signX * (cw * 0.5 - 0.074);
    const sideFrontZ = cd * 0.5 - 0.18;
    const sideLen = sideFrontZ - railBackZ;
    const sideMidZ = (railBackZ + sideFrontZ) * 0.5;
    box(cabinG, [0.024, 0.054, sideLen], [sx, 0.90, sideMidZ], vm.antiqueGold);
    box(cabinG, [0.027, 0.010, sideLen - 0.02], [sx, 0.90, sideMidZ], vm.darkBronzeFrame);
    // Warm under-rail LED strip along BOTH left & right side walls too!
    box(cabinG, [0.009, 0.008, sideLen - 0.10], [sx, 0.868, sideMidZ], vm.stepCoveLed, { castShadow: false });
    // Sculpted bronze return elbow cleanly wrapping handrail end into side wall!
    box(cabinG, [0.074, 0.052, 0.024], [signX * (cw * 0.5 - 0.108), 0.90, sideFrontZ], vm.antiqueGold);
    cylinder(cabinG, 0.034, 0.034, 0.014, [wallMountX, 0.90, sideFrontZ], vm.darkBronzeFrame, 12).rotation.z = Math.PI * 0.5;
    for (const hz of [-0.54, 0.40]) {
      box(cabinG, [0.072, 0.024, 0.024], [signX * (cw * 0.5 - 0.10), 0.90, hz], vm.darkBronzeFrame);
      cylinder(cabinG, 0.034, 0.034, 0.014, [wallMountX, 0.90, hz], vm.darkBronzeFrame, 12).rotation.z = Math.PI * 0.5;
    }
  }

  // e) 2-TIER GLEAMING CHAMPAGNE-GOLD CIRCULAR HALO & 8-SPOKE SUNBURST COFFER CEILING (NO DARK RINGS!)
  box(cabinG, [cw, 0.10, cd], [0, ch + 0.05, 0], vm.darkEspressoShell);
  box(cabinG, [cw - 0.06, 0.04, cd - 0.06], [0, ch - 0.025, 0], vm.smokedGlassFrame);
  const ceilSmoked = createCastleSmokedMirror(cw - 0.18, cd - 0.20, {
    res: 512, tint: 0xe8dcc9, baseTint: 0x1b1510, reflectMix: 0.34, brushedStrength: 0.028, etchStrength: 0.0, coveGlow: 0.15, maxDist: 11.5,
  });
  ceilSmoked.position.set(0, ch - 0.050, 0);
  ceilSmoked.rotation.x = Math.PI * 0.5;
  cabinG.add(ceilSmoked);

  // Continuous 4-Edge Warm Indirect Perimeter Ceiling Cove LED Slot!
  const coveY = ch - 0.056;
  box(cabinG, [cw - 0.22, 0.010, 0.016], [0, coveY, -cd * 0.5 + 0.115], vm.alabasterGlow, { castShadow: false });
  box(cabinG, [cw - 0.22, 0.010, 0.016], [0, coveY, cd * 0.5 - 0.115], vm.alabasterGlow, { castShadow: false });
  box(cabinG, [0.016, 0.010, cd - 0.22], [-cw * 0.5 + 0.115, coveY, 0], vm.alabasterGlow, { castShadow: false });
  box(cabinG, [0.016, 0.010, cd - 0.22], [cw * 0.5 - 0.115, coveY, 0], vm.alabasterGlow, { castShadow: false });

  // 2-Tier Sculpted Warm Champagne-Gold Circular Halo Coffer + Backlit Translucent Alabaster Dome + 24 Crystal Studs!
  const ledY = ch - 0.059;
  cylinder(cabinG, 0.57, 0.62, 0.022, [0, ch - 0.058, 0], vm.ceilGoldFrame, 48);
  const domeDisc = new THREE.Mesh(new THREE.CircleGeometry(0.54, 48), vm.cabinCeilGlow);
  domeDisc.rotation.x = Math.PI * 0.5;
  domeDisc.position.set(0, ch - 0.072, 0);
  cabinG.add(domeDisc);
  // Concentric inner & outer champagne-gold sculptural rings (48-seg ultra-smooth!)
  const innerBezel = new THREE.Mesh(new THREE.TorusGeometry(0.545, 0.015, 12, 48), vm.ceilGoldFrame);
  innerBezel.rotation.x = Math.PI * 0.5;
  innerBezel.position.set(0, ch - 0.074, 0);
  cabinG.add(innerBezel);
  // 24 delicate luminous crystal-alabaster Art-Deco perimeter jewel studs around the dome collar!
  for (let b = 0; b < 24; b++) {
    const ba = (b / 24) * Math.PI * 2;
    const stud = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), vm.alabasterGlow);
    stud.position.set(Math.cos(ba) * 0.59, ch - 0.070, Math.sin(ba) * 0.59);
    cabinG.add(stud);
  }
  const midRing = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.0085, 8, 40), vm.ceilGoldFrame);
  midRing.rotation.x = Math.PI * 0.5;
  midRing.position.set(0, ch - 0.075, 0);
  cabinG.add(midRing);
  const outerHalo = new THREE.Mesh(new THREE.TorusGeometry(0.765, 0.021, 12, 48), vm.ceilGoldFrame);
  outerHalo.rotation.x = Math.PI * 0.5;
  outerHalo.position.set(0, ch - 0.058, 0);
  cabinG.add(outerHalo);
  const haloLight = new THREE.Mesh(new THREE.TorusGeometry(0.735, 0.013, 10, 48), vm.alabasterGlow);
  haloLight.rotation.x = Math.PI * 0.5;
  haloLight.position.set(0, ch - 0.066, 0);
  cabinG.add(haloLight);
  for (let a = 0; a < 4; a++) {
    const spoke = box(cabinG, [1.07, 0.015, 0.013], [0, ch - 0.074, 0], vm.ceilGoldFrame);
    spoke.rotation.y = (a * Math.PI) / 4;
  }
  // Stepped Center Champagne-Gold & Glowing Crystal Rosette Hub
  cylinder(cabinG, 0.135, 0.145, 0.024, [0, ch - 0.072, 0], vm.ceilGoldFrame, 28);
  cylinder(cabinG, 0.074, 0.080, 0.032, [0, ch - 0.077, 0], vm.alabasterGlow, 24);

  // 4 Corner Dual-Ring Brass Pin-Spot Downlights + Recessed Rear Air-Vent Grille + Corner CCTV Dome
  for (const [lx, lz] of [[-0.72, -0.78], [0.72, -0.78], [-0.72, 0.78], [0.72, 0.78]]) {
    cylinder(cabinG, 0.056, 0.064, 0.018, [lx, ledY + 0.002, lz], vm.ceilGoldFrame, 14);
    cylinder(cabinG, 0.038, 0.038, 0.022, [lx, ledY - 0.003, lz], vm.alabasterGlow, 12);
  }
  // Recessed Ceiling Ventilation Louver Slots along rear edge
  for (let v = 0; v < 4; v++) {
    box(cabinG, [0.56, 0.008, 0.012], [0, ch - 0.054, -cd * 0.5 + 0.17 + v * 0.022], vm.shadowGap, { castShadow: false });
  }
  cylinder(cabinG, 0.052, 0.058, 0.022, [-cw * 0.5 + 0.22, ch - 0.065, -cd * 0.5 + 0.22], vm.darkBronzeFrame, 12);
  const cctvDome = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), vm.irSensorStrip);
  cctvDome.position.set(-cw * 0.5 + 0.22, ch - 0.078, -cd * 0.5 + 0.22);
  cabinG.add(cctvDome);
  const cctvLed = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), vm.cctvRedDot);
  cctvLed.position.set(-cw * 0.5 + 0.252, ch - 0.082, -cd * 0.5 + 0.252);
  cabinG.add(cctvLed);

  // f) Left Smoked Wall: LIVE FLOOR-AWARE WIDE INFOTAINMENT LCD (`z = -0.50`) + Portrait BNBC Cert (`z = +0.26`) + Aux COP!
  box(cabinG, [0.022, 0.405, 0.585], [-cw * 0.5 + 0.082, 1.54, -0.50], vm.antiqueGold);
  box(cabinG, [0.016, 0.372, 0.552], [-cw * 0.5 + 0.088, 1.54, -0.50], vm.smokedGlassFrame);
  const infoLcd = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.345), liveInfoLcd.mat);
  infoLcd.position.set(-cw * 0.5 + 0.098, 1.54, -0.50);
  infoLcd.rotation.y = Math.PI * 0.5;
  infoLcd.userData.noMerge = true;
  cabinG.add(infoLcd);

  box(cabinG, [0.018, 0.48, 0.33], [-cw * 0.5 + 0.082, 1.52, 0.26], vm.antiqueGold);
  const certMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.44), vm.safetyCert);
  certMesh.position.set(-cw * 0.5 + 0.094, 1.52, 0.26);
  certMesh.rotation.y = Math.PI * 0.5;
  cabinG.add(certMesh);

  box(cabinG, [0.020, 0.14, 0.38], [-cw * 0.5 + 0.082, 1.07, 0.62], vm.antiqueGold);
  const auxCop = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.115), vm.auxCopMat);
  auxCop.position.set(-cw * 0.5 + 0.094, 1.07, 0.62);
  auxCop.rotation.y = Math.PI * 0.5;
  cabinG.add(auxCop);

  // g) Right Smoked Wall: Sculpted Espresso-Bronze & Sapphire-White VIP RFID 3D COP + 24/7 Emergency Intercom below!
  const copX = cw * 0.5 - 0.078;
  const copZ = 0.60;
  const copY = 1.41;
  box(cabinG, [0.030, 0.90, 0.365], [copX - 0.008, copY, copZ], vm.antiqueGold);
  box(cabinG, [0.022, 0.865, 0.34], [copX - 0.016, copY, copZ], vm.smokedGlassFrame);
  // Subtle protruding warm overhead mini-grazing eyebrow bar on top of the COP console!
  box(cabinG, [0.046, 0.016, 0.34], [copX - 0.024, copY + 0.448, copZ], vm.antiqueGold);
  box(cabinG, [0.014, 0.008, 0.28], [copX - 0.036, copY + 0.438, copZ], vm.stepCoveLed, { castShadow: false });
  // Open 4-sided raised 3D Sapphire RFID Scanner Bezel Frame (keeps `TAP SUITE KEYCARD` icon & text 100% readable!)
  box(cabinG, [0.010, 0.006, 0.236], [copX - 0.032, copY + 0.239, copZ], vm.jambStatusOpen, { castShadow: false });
  box(cabinG, [0.010, 0.006, 0.236], [copX - 0.032, copY + 0.181, copZ], vm.antiqueGold, { castShadow: false });
  box(cabinG, [0.010, 0.062, 0.006], [copX - 0.032, copY + 0.210, copZ - 0.116], vm.antiqueGold, { castShadow: false });
  box(cabinG, [0.010, 0.062, 0.006], [copX - 0.032, copY + 0.210, copZ + 0.116], vm.antiqueGold, { castShadow: false });
  cylinder(cabinG, 0.013, 0.013, 0.016, [copX - 0.032, copY - 0.365, copZ + 0.105], vm.antiqueGold, 10).rotation.z = Math.PI * 0.5;
  const copPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.85), vm.copMat);
  copPlane.position.set(copX - 0.029, copY, copZ);
  copPlane.rotation.y = -Math.PI * 0.5;
  cabinG.add(copPlane);
  const copLed = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.088), ledDisplay.mat);
  copLed.position.set(copX - 0.032, copY + 0.30, copZ);
  copLed.rotation.y = -Math.PI * 0.5;
  cabinG.add(copLed);

  const stopOrder = [5, 4, 3, 2, 1, 0, -1, -2, -3, -4];
  const copBtnCoords = [];
  for (let i = 0; i < 10; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const px = col === 0 ? 78 : 178;
    const py = 242 + row * 72;
    const bz = copZ + (px - 128) * 0.00125;
    const by = copY + (340 - py) * 0.00125;
    const bRing = new THREE.Mesh(new THREE.TorusGeometry(0.0265, 0.0044, 8, 16), vm.copBtnMetal);
    bRing.position.set(copX - 0.032, by, bz);
    bRing.rotation.y = Math.PI * 0.5;
    cabinG.add(bRing);
    const sIdx = stopOrder[i];
    if (sIdx >= 0) copBtnCoords[sIdx] = { y: by, z: bz };
  }
  const activeBtnRing = new THREE.Mesh(new THREE.TorusGeometry(0.0285, 0.0056, 8, 18), vm.copBtnRingActive);
  activeBtnRing.position.set(copX - 0.034, copBtnCoords[0].y, copBtnCoords[0].z);
  activeBtnRing.rotation.y = Math.PI * 0.5;
  activeBtnRing.userData.noMerge = true;
  cabinG.add(activeBtnRing);

  box(cabinG, [0.022, 0.165, 0.35], [copX - 0.008, 0.72, copZ], vm.antiqueGold);
  const interPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.325, 0.142), vm.intercomMat);
  interPlane.position.set(copX - 0.022, 0.72, copZ);
  interPlane.rotation.y = -Math.PI * 0.5;
  cabinG.add(interPlane);

  // h) Dark Espresso-Bronze Front Return Pillars w/ Antique-Gold Reveal Trims + Sapphire Overhead Transom LED!
  box(cabinG, [0.34, ch, 0.08], [-cw * 0.5 + 0.17, ch * 0.5, cd * 0.5 - 0.04], vm.darkEspressoShell);
  box(cabinG, [0.34, ch, 0.08], [cw * 0.5 - 0.17, ch * 0.5, cd * 0.5 - 0.04], vm.darkEspressoShell);
  for (const fx of [-cw * 0.5 + 0.332, cw * 0.5 - 0.332]) {
    box(cabinG, [0.018, ch - 0.18, 0.086], [fx, (ch - 0.18) * 0.5, cd * 0.5 - 0.04], vm.antiqueGold);
    box(cabinG, [0.022, ch - 0.24, 0.010], [fx + (fx < 0 ? -0.14 : 0.14), (ch - 0.18) * 0.5, cd * 0.5 - 0.082], vm.antiqueGold);
  }
  box(cabinG, [cw, 0.18, 0.08], [0, ch - 0.09, cd * 0.5 - 0.04], vm.darkEspressoShell);
  box(cabinG, [cw - 0.12, 0.016, 0.086], [0, ch - 0.182, cd * 0.5 - 0.04], vm.antiqueGold);
  box(cabinG, [0.44, 0.15, 0.026], [0, ch - 0.09, cd * 0.5 - 0.085], vm.antiqueGold);
  box(cabinG, [0.41, 0.135, 0.028], [0, ch - 0.09, cd * 0.5 - 0.088], vm.smokedGlassFrame);
  const innerTopLed = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.115), ledDisplay.mat);
  innerTopLed.position.set(0, ch - 0.09, cd * 0.5 - 0.104);
  innerTopLed.rotation.y = Math.PI;
  cabinG.add(innerTopLed);

  // i) Synchronized Champagne-Gold & Dark-Bronze Inner Car Doors (STRICTLY POCKET-CONTAINED!)
  const carLeafW = 0.60;
  const carSlideMax = 0.43;
  const cabinDoorL = new THREE.Group();
  cabinDoorL.position.set(-carLeafW * 0.5 - 0.002, 1.12, cd * 0.5 - 0.06);
  cabinDoorL.userData.noMerge = true;
  box(cabinDoorL, [carLeafW, 2.22, 0.038], [0, 0, 0], vm.darkEspressoShell);
  box(cabinDoorL, [0.016, 2.14, 0.042], [carLeafW * 0.5 - 0.032, 0, -0.002], vm.antiqueGold);
  box(cabinDoorL, [0.016, 2.22, 0.044], [carLeafW * 0.5 - 0.004, 0, 0], vm.rubberAstragal);
  cabinG.add(cabinDoorL);

  const cabinDoorR = new THREE.Group();
  cabinDoorR.position.set(carLeafW * 0.5 + 0.002, 1.12, cd * 0.5 - 0.06);
  cabinDoorR.userData.noMerge = true;
  box(cabinDoorR, [carLeafW, 2.22, 0.038], [0, 0, 0], vm.darkEspressoShell);
  box(cabinDoorR, [0.016, 2.14, 0.042], [-carLeafW * 0.5 + 0.032, 0, -0.002], vm.antiqueGold);
  box(cabinDoorR, [0.016, 2.22, 0.044], [-carLeafW * 0.5 + 0.004, 0, 0], vm.rubberAstragal);
  cabinG.add(cabinDoorR);

  liftAnimG.add(cabinG);

  function syncVisuals(liftY, doorOpen, floorIdx, direction) {
    const clampedOpen = THREE.MathUtils.clamp(doorOpen, 0, 1);
    const ease = clampedOpen * clampedOpen * (3 - 2 * clampedOpen);
    cabinG.position.y = liftY;

    const roofTop = liftY + ch + 0.08;
    hoistCablesG.position.y = roofTop;
    hoistCablesG.scale.y = Math.max(0.05, shaftTop - roofTop);

    const cSlide = ease * carSlideMax;
    cabinDoorL.position.x = -carLeafW * 0.5 - 0.002 - cSlide;
    cabinDoorR.position.x = carLeafW * 0.5 + 0.002 + cSlide;

    for (let i = 0; i < landingDoors.length; i++) {
      const ld = landingDoors[i];
      const atHere = Math.abs(ld.y - liftY) <= 0.38;
      const d = atHere ? ease * ld.slideDist : 0;
      ld.left.position.x = ld.leftClosedX - d;
      ld.right.position.x = ld.rightClosedX + d;

      const lan = lanterns[i];
      if (lan) {
        if (atHere && (ease > 0.08 || direction !== 0)) {
          lan.upLamp.material = direction >= 0 ? vm.lanternUp : vm.lanternIdle;
          lan.dnLamp.material = direction < 0 ? vm.lanternDown : vm.lanternIdle;
        } else {
          lan.upLamp.material = vm.lanternIdle;
          lan.dnLamp.material = vm.lanternIdle;
        }
      }
      const jb = jambStatusBars[i];
      if (jb) {
        const matToUse = (atHere && ease > 0.12) ? vm.jambStatusOpen : vm.jambStatusIdle;
        jb.left.material = matToUse;
        jb.right.material = matToUse;
      }
    }

    const cIdx = THREE.MathUtils.clamp(floorIdx | 0, 0, stops.length - 1);
    if (copBtnCoords[cIdx]) {
      activeBtnRing.position.y = copBtnCoords[cIdx].y;
      activeBtnRing.position.z = copBtnCoords[cIdx].z;
    }
    const code = stops[cIdx]?.code || 'GF';
    ledDisplay.redraw(code, direction);
    liveInfoLcd.redraw(code, direction);
  }

  return { cabinG, cabinLight, syncVisuals };
}

/* ============================================================================
 * 2. HOTEL CASTLE SALAM EMPERADOR & CREMA MARBLE 6-FLIGHT STAIRWELL (GF -> RF)
 * ========================================================================== */

export function buildCastleSalamStairwell({
  stairwellG,
  exteriorShellG,
  mats,
  stops,
  STAIR_X0,
  STAIR_MID_X,
  STAIR_X1,
  STAIR_REAR_Z,
  STAIR_LAND_Z,
  STAIR_FRONT_RUN_Z,
  STAIR_OPEN_Z,
  STAIR_FLIGHTS,
  LOBBY_Y,
  RIGHT_ROOF_Y,
}) {
  const vm = getCastleVerticalMats();
  const stairTopY = RIGHT_ROOF_Y + 3.05;

  // 1) Solid 3-Sided Outer Enclosure Walls + Central Spine Divider (Silky Venetian Lime-Plaster!)
  box(stairwellG, [0.22, stairTopY, 4.95], [STAIR_X0, stairTopY * 0.5, -7.20], vm.ivoryStucco, { uvScale: 2.6, castShadow: false });
  box(stairwellG, [0.22, stairTopY, 4.95], [STAIR_X1, stairTopY * 0.5, -7.20], vm.ivoryStucco, { uvScale: 2.6, castShadow: false });
  box(stairwellG, [3.82, stairTopY, 0.22], [STAIR_MID_X, stairTopY * 0.5, STAIR_REAR_Z], vm.ivoryStucco, { uvScale: 2.6, castShadow: false });
  box(stairwellG, [0.16, RIGHT_ROOF_Y + 0.95, 2.84], [STAIR_MID_X, (RIGHT_ROOF_Y + 0.95) * 0.5, -7.00], vm.ivoryStucco, { uvScale: 2.4, castShadow: false });

  // GF Right-Lane Closure Wall upgraded w/ Photographic Emperador Marble Wainscot + Complete 4-Sided Boiserie Frame + Crown Cornice!
  // Starts cleanly at x = 3.605 (zero overlap/z-fighting with Left-Lane Emperador transom beam spanning x = 1.80..3.60!)
  box(stairwellG, [1.88, 4.00, 0.22], [4.545, LOBBY_Y + 2.00, STAIR_OPEN_Z], vm.ivoryStucco, { uvScale: 2.2, castShadow: false });
  box(stairwellG, [1.84, 1.20, 0.032], [4.545, LOBBY_Y + 0.60, STAIR_OPEN_Z + 0.12], vm.emperadorMarble, { uvScale: 2.0, castShadow: false });
  box(stairwellG, [1.84, 0.14, 0.042], [4.545, LOBBY_Y + 0.07, STAIR_OPEN_Z + 0.125], vm.creamMarbleTread, { uvScale: 1.4, castShadow: false });
  box(stairwellG, [1.86, 0.044, 0.050], [4.545, LOBBY_Y + 1.22, STAIR_OPEN_Z + 0.125], vm.antiqueGold, { castShadow: false });
  // Complete 4-sided classical Boiserie picture-frame molding symmetrically enclosing Hotel Directory & BOTH Art-Deco wall torches!
  addBoiserieFrame(stairwellG, 1.62, 1.06, 4.535, LOBBY_Y + 1.88, STAIR_OPEN_Z + 0.112, 0, vm);
  for (const sx of [3.98, 5.08]) {
    addArtDecoWallTorch(stairwellG, sx, LOBBY_Y + 1.88, STAIR_OPEN_Z + 0.148, vm, 0, 0.95);
  }
  // Unified Twin-Pavilion Facade: Fluted Antique-Gold Corner Half-Column on raw stairwell left return + Crown Cornice across stairwell!
  const gfWallH = 3.78;
  box(stairwellG, [0.16, gfWallH, 0.24], [STAIR_X0 - 0.04, LOBBY_Y + gfWallH * 0.5, STAIR_OPEN_Z + 0.01], vm.emperadorMarble, { uvScale: 2.0, castShadow: false });
  box(stairwellG, [0.092, gfWallH, 0.25], [STAIR_X0 - 0.08, LOBBY_Y + gfWallH * 0.5, STAIR_OPEN_Z + 0.012], vm.darkBronzeFrame, { castShadow: false });
  cylinder(stairwellG, 0.044, 0.044, gfWallH - 0.40, [STAIR_X0 - 0.08, LOBBY_Y + gfWallH * 0.5, STAIR_OPEN_Z + 0.125], vm.antiqueGold, 14);
  box(stairwellG, [0.13, 0.18, 0.28], [STAIR_X0 - 0.08, LOBBY_Y + 0.09, STAIR_OPEN_Z + 0.024], vm.creamMarbleTread, { castShadow: false });
  box(stairwellG, [0.12, 0.042, 0.29], [STAIR_X0 - 0.08, LOBBY_Y + 0.20, STAIR_OPEN_Z + 0.026], vm.antiqueGold, { castShadow: false });
  box(stairwellG, [0.13, 0.055, 0.295], [STAIR_X0 - 0.08, LOBBY_Y + gfWallH - 0.16, STAIR_OPEN_Z + 0.026], vm.antiqueGold, { castShadow: false });
  box(stairwellG, [3.86, 0.068, 0.30], [3.59, LOBBY_Y + gfWallH - 0.09, STAIR_OPEN_Z + 0.03], vm.darkBronzeFrame, { castShadow: false });
  box(stairwellG, [3.90, 0.044, 0.33], [3.59, LOBBY_Y + gfWallH - 0.035, STAIR_OPEN_Z + 0.042], vm.antiqueGold, { castShadow: false });
  box(stairwellG, [3.68, 0.018, 0.028], [3.59, LOBBY_Y + gfWallH - 0.135, STAIR_OPEN_Z + 0.155], vm.stepCoveLed, { castShadow: false });

  box(stairwellG, [0.16, 4.00, 0.88], [STAIR_MID_X, LOBBY_Y + 2.00, -5.20], vm.ivoryStucco, { uvScale: 2.2, castShadow: false });

  // Continuous 6-Story Red Dry-Riser Fire Standpipe w/ Metallic Wall Pipe-Clamps (`x = 2.04, z = -9.36`)!
  cylinder(stairwellG, 0.046, 0.046, RIGHT_ROOF_Y - LOBBY_Y, [STAIR_X0 + 0.24, (RIGHT_ROOF_Y + LOBBY_Y) * 0.5, STAIR_REAR_Z + 0.24], vm.fireRed, 10);
  for (let cy = LOBBY_Y + 1.2; cy < RIGHT_ROOF_Y; cy += 1.95) {
    cylinder(stairwellG, 0.056, 0.056, 0.036, [STAIR_X0 + 0.24, cy, STAIR_REAR_Z + 0.24], vm.darkBronzeFrame, 10);
    box(stairwellG, [0.04, 0.032, 0.14], [STAIR_X0 + 0.24, cy, STAIR_REAR_Z + 0.17], vm.darkBronzeFrame);
  }

  // Enclosed Mezzanine Front Turnaround Landing (y = 21.00m) + Solid Guard Wall + Framed Directional Plaque & Wall Torch!
  box(stairwellG, [3.56, 0.22, 1.05], [STAIR_MID_X, 21.00 - 0.11, -5.06], vm.emperadorMarble, { uvScale: 1.4, castShadow: false });
  box(stairwellG, [3.08, 0.016, 0.72], [STAIR_MID_X, 21.00 + 0.008, -5.06], vm.creamMarbleTread, { uvScale: 1.8, castShadow: false });
  box(stairwellG, [3.82, 3.80, 0.20], [STAIR_MID_X, 22.50, -4.56], vm.ivoryStucco, { uvScale: 2.2, castShadow: false });
  box(stairwellG, [3.46, 1.12, 0.028], [STAIR_MID_X, 21.56, -4.675], vm.emperadorMarble, { uvScale: 1.8, castShadow: false });
  box(stairwellG, [3.46, 0.042, 0.040], [STAIR_MID_X, 22.14, -4.678], vm.antiqueGold, { castShadow: false });
  addArtDecoWallTorch(stairwellG, 2.70, 22.78, -4.69, vm, Math.PI, 0.90);
  addArtDecoWallTorch(stairwellG, 4.50, 22.78, -4.69, vm, Math.PI, 0.90);
  const mezzTex = makeStairFlightPlaqueTex('5F ➔ RF', 'CONTINUE LEFT TO TERRACE-9');
  box(stairwellG, [1.06, 0.40, 0.030], [STAIR_MID_X, 22.72, -4.675], vm.antiqueGold, { castShadow: false });
  const mezzSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.98, 0.34),
    new THREE.MeshStandardMaterial({ map: mezzTex, emissive: 0xffffff, emissiveMap: mezzTex, emissiveIntensity: 0.36, roughness: 0.34 }),
  );
  mezzSign.position.set(STAIR_MID_X, 22.72, -4.695);
  mezzSign.rotation.y = Math.PI;
  stairwellG.add(mezzSign);

  // Rooftop Terracotta Stairwell Penthouse (y = 24.40..27.45) + Tempered Safety Glass Drop-Off Guardrail!
  box(exteriorShellG, [3.95, 3.05, 0.24], [STAIR_MID_X, RIGHT_ROOF_Y + 1.525, STAIR_REAR_Z - 0.08], mats.terracottaPavilion);
  box(exteriorShellG, [0.24, 3.05, 5.15], [STAIR_X0 - 0.08, RIGHT_ROOF_Y + 1.525, -7.20], mats.terracottaPavilion);
  box(exteriorShellG, [0.24, 3.05, 5.15], [STAIR_X1 + 0.08, RIGHT_ROOF_Y + 1.525, -7.20], mats.terracottaPavilion);
  box(exteriorShellG, [4.25, 0.28, 5.45], [STAIR_MID_X, RIGHT_ROOF_Y + 3.12, -7.20], mats.taupeTrim);
  box(stairwellG, [3.56, 0.22, 0.96], [STAIR_MID_X, RIGHT_ROOF_Y - 0.11, -5.07], vm.emperadorMarble, { uvScale: 1.4, castShadow: false });
  box(stairwellG, [3.06, 0.016, 0.64], [STAIR_MID_X, RIGHT_ROOF_Y + 0.008, -5.07], vm.creamMarbleTread, { uvScale: 1.8, castShadow: false });
  // Upgraded RF Left-Lane Safety Guardrail: Antique-Gold Base Shoe + Tempered Safety Glass + Gold Handrail!
  box(stairwellG, [1.72, 0.052, 0.048], [2.70, RIGHT_ROOF_Y + 0.026, STAIR_FRONT_RUN_Z], vm.antiqueGold);
  box(stairwellG, [1.66, 0.82, 0.018], [2.70, RIGHT_ROOF_Y + 0.48, STAIR_FRONT_RUN_Z], vm.stairGlass, { castShadow: false });
  rodBetween(stairwellG, [STAIR_X0 + 0.10, RIGHT_ROOF_Y + 0.96, STAIR_FRONT_RUN_Z], [STAIR_MID_X - 0.06, RIGHT_ROOF_Y + 0.96, STAIR_FRONT_RUN_Z], 0.028, vm.antiqueGold, 10);
  for (const px of [STAIR_X0 + 0.16, 2.70, STAIR_MID_X - 0.12]) {
    cylinder(stairwellG, 0.022, 0.024, 0.96, [px, RIGHT_ROOF_Y + 0.48, STAIR_FRONT_RUN_Z], vm.darkBronzeFrame, 8);
    cylinder(stairwellG, 0.042, 0.046, 0.024, [px, RIGHT_ROOF_Y + 0.012, STAIR_FRONT_RUN_Z], vm.antiqueGold, 8);
  }

  // Per-Floor Solid Architectural Stairwell Entry Header Transom Beam + Dark-Bronze Architrave + Royal-Navy/Gold Signboard!
  for (let i = 0; i < stops.length; i++) {
    const sy = stops[i].y;
    const isRoof = i === stops.length - 1;
    const portalTopY = isRoof ? (sy + 3.02) : (sy + (i === 1 ? 4.40 : 3.78));
    const doorClearH = 2.40;
    const transH = Math.max(0.58, portalTopY - (sy + doorClearH));

    // On RF Terrace-9, span the solid Emperador transom cleanly across BOTH lanes (x = 1.80..5.40) for an architectural facade!
    const transW = isRoof ? 3.60 : 1.80;
    const transX = isRoof ? STAIR_MID_X : 2.70;
    box(stairwellG, [transW, transH, 0.22], [transX, sy + doorClearH + transH * 0.5, STAIR_OPEN_Z], vm.emperadorMarble, { uvScale: 1.8, castShadow: false });
    box(stairwellG, [transW + 0.02, 0.042, 0.26], [transX, sy + doorClearH, STAIR_OPEN_Z + 0.010], vm.antiqueGold, { castShadow: false });
    if (isRoof) {
      box(stairwellG, [transW - 0.16, 0.014, 0.022], [transX, sy + doorClearH - 0.028, STAIR_OPEN_Z + 0.08], vm.stepCoveLed, { castShadow: false });
    }
    // Stepped Dark-Bronze & Antique-Gold Door Jamb Architraves!
    for (const px of [STAIR_X0 + 0.09, STAIR_MID_X - 0.04, STAIR_X1 - 0.09]) {
      box(stairwellG, [0.072, doorClearH, 0.24], [px, sy + doorClearH * 0.5, STAIR_OPEN_Z + 0.006], vm.darkBronzeFrame, { castShadow: false });
      box(stairwellG, [0.030, doorClearH, 0.258], [px, sy + doorClearH * 0.5, STAIR_OPEN_Z + 0.012], vm.antiqueGold, { castShadow: false });
    }
    const headerY = isRoof ? (sy + 2.71) : (sy + 2.74);
    const stSignTex = makeHeritageHallSignTex(`STAIRWELL · ${stops[i].code}`, 'GUEST & FIRE STAIRS · GF – RF');
    box(stairwellG, [1.46, 0.34, 0.038], [transX, headerY, STAIR_OPEN_Z + 0.12], vm.antiqueGold, { castShadow: false });
    const stSignPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 0.28),
      new THREE.MeshStandardMaterial({ map: stSignTex, emissive: 0xffffff, emissiveMap: stSignTex, emissiveIntensity: 0.36 }),
    );
    stSignPlate.position.set(transX, headerY, STAIR_OPEN_Z + 0.143);
    stairwellG.add(stSignPlate);
    if (!isRoof) {
      // Recessed warm bronze-framed architectural soffit bar light tucked FLUSH under the solid Emperador header transom (`z = STAIR_OPEN_Z`) + matching marble vestibule dado!
      box(stairwellG, [1.46, 0.026, 0.12], [2.70, sy + doorClearH - 0.012, STAIR_OPEN_Z], vm.darkBronzeFrame, { castShadow: false });
      box(stairwellG, [1.34, 0.016, 0.052], [2.70, sy + doorClearH - 0.022, STAIR_OPEN_Z], vm.alabasterGlow, { castShadow: false });
      for (const [vx, dirX] of [[STAIR_X0 + 0.122, 1], [STAIR_MID_X - 0.092, -1]]) {
        box(stairwellG, [0.026, 1.06, 0.72], [vx, sy + 0.53, -5.20], vm.emperadorMarble, { uvScale: 1.8, castShadow: false });
        box(stairwellG, [0.036, 0.13, 0.72], [vx + dirX * 0.005, sy + 0.065, -5.20], vm.creamMarbleTread, { uvScale: 1.4, castShadow: false });
        box(stairwellG, [0.042, 0.046, 0.74], [vx + dirX * 0.006, sy + 1.08, -5.20], vm.antiqueGold, { castShadow: false });
      }
    } else {
      // Clean horizontal Dark Emperador marble dado on flat RF Terrace-9 exit landing vestibule walls!
      for (const [vx, dirX] of [[STAIR_X0 + 0.122, 1], [STAIR_X1 - 0.122, -1]]) {
        box(stairwellG, [0.026, 1.06, 0.72], [vx, sy + 0.53, -5.20], vm.emperadorMarble, { uvScale: 1.8, castShadow: false });
        box(stairwellG, [0.036, 0.13, 0.72], [vx + dirX * 0.005, sy + 0.065, -5.20], vm.creamMarbleTread, { uvScale: 1.4, castShadow: false });
        box(stairwellG, [0.042, 0.046, 0.74], [vx + dirX * 0.006, sy + 1.08, -5.20], vm.antiqueGold, { castShadow: false });
      }
    }
    // Extend unified fluted antique-gold corner column + Emperador reveal on stairwell left edge to 2F..5F too!
    if (!isRoof && i > 0) {
      const flWallH = i === 1 ? 4.40 : 3.78;
      box(stairwellG, [0.16, flWallH, 0.24], [STAIR_X0 - 0.04, sy + flWallH * 0.5, STAIR_OPEN_Z + 0.01], vm.emperadorMarble, { uvScale: 2.0, castShadow: false });
      box(stairwellG, [0.092, flWallH, 0.25], [STAIR_X0 - 0.08, sy + flWallH * 0.5, STAIR_OPEN_Z + 0.012], vm.darkBronzeFrame, { castShadow: false });
      cylinder(stairwellG, 0.044, 0.044, flWallH - 0.40, [STAIR_X0 - 0.08, sy + flWallH * 0.5, STAIR_OPEN_Z + 0.125], vm.antiqueGold, 14);
      box(stairwellG, [0.13, 0.18, 0.28], [STAIR_X0 - 0.08, sy + 0.09, STAIR_OPEN_Z + 0.024], vm.creamMarbleTread, { castShadow: false });
      box(stairwellG, [0.12, 0.042, 0.29], [STAIR_X0 - 0.08, sy + 0.20, STAIR_OPEN_Z + 0.026], vm.antiqueGold, { castShadow: false });
      box(stairwellG, [0.13, 0.055, 0.295], [STAIR_X0 - 0.08, sy + flWallH - 0.16, STAIR_OPEN_Z + 0.026], vm.antiqueGold, { castShadow: false });
    }
    // Clad the exposed Right Outer Wall of the Stairwell Core (`x = STAIR_X1 + 0.115`) on ALL interior floors GF–5F!
    if (i <= 4) {
      const flWallH = i === 1 ? 4.40 : (i === 4 ? 3.82 : 3.78);
      const sideX = STAIR_X1 + 0.115;
      box(stairwellG, [0.032, 1.20, 4.76], [sideX, sy + 0.60, -7.20], vm.emperadorMarble, { uvScale: 2.0, castShadow: false });
      box(stairwellG, [0.042, 0.14, 4.76], [sideX + 0.005, sy + 0.07, -7.20], vm.creamMarbleTread, { uvScale: 1.4, castShadow: false });
      box(stairwellG, [0.048, 0.046, 4.80], [sideX + 0.006, sy + 1.22, -7.20], vm.antiqueGold, { castShadow: false });
      box(stairwellG, [0.055, 0.055, 4.84], [sideX + 0.008, sy + flWallH - 0.09, -7.20], vm.darkBronzeFrame, { castShadow: false });
      box(stairwellG, [0.068, 0.036, 4.86], [sideX + 0.012, sy + flWallH - 0.04, -7.20], vm.antiqueGold, { castShadow: false });
      // Classical Boiserie panel + framed Art-Deco heritage art & alabaster wall torches on GF, 2F & 5F Presidential Salon!
      if (i <= 1 || i === 4) {
        addBoiserieFrame(stairwellG, 3.60, 1.12, sideX + 0.002, sy + 1.92, -7.20, Math.PI * 0.5, vm);
        box(stairwellG, [0.032, 0.88, 0.72], [sideX + 0.016, sy + 1.92, -7.20], vm.antiqueGold, { castShadow: false });
        const sArt = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.80), vm.heritageArt);
        sArt.position.set(sideX + 0.035, sy + 1.92, -7.20);
        sArt.rotation.y = Math.PI * 0.5;
        stairwellG.add(sArt);
        for (const sz of [-8.35, -6.05]) {
          addArtDecoWallTorch(stairwellG, sideX + 0.034, sy + 1.92, sz, vm, Math.PI * 0.5, 0.90);
        }
      }
    }
    box(stairwellG, [1.52, 0.009, 0.24], [2.70, sy + 0.008, STAIR_OPEN_Z + 0.08], vm.tactileStrip, { castShadow: false });
    if (i > 0) {
      box(stairwellG, [1.52, 0.009, 0.24], [4.50, sy + 0.008, STAIR_OPEN_Z + 0.08], vm.tactileStrip, { castShadow: false });
    }
  }

  // 2) ALL 6 SOLID CREMA-MARFIL TREAD + DARK EMPERADOR RISER & WAINSCOTED U-SWITCHBACK FLIGHTS!
  for (let f = 0; f < STAIR_FLIGHTS.length; f++) {
    const [y0, y1] = STAIR_FLIGHTS[f];
    const yMid = (y0 + y1) * 0.5;
    const stepsPerLane = 10;
    const runLen = STAIR_FRONT_RUN_Z - STAIR_LAND_Z;
    const stepD = runLen / stepsPerLane;
    const stepH = (yMid - y0) / stepsPerLane;

    if (f < 5) {
      box(stairwellG, [3.54, 0.18, 0.80], [STAIR_MID_X, y0 - 0.09, -5.15], vm.emperadorMarble, { uvScale: 1.4, castShadow: false });
      box(stairwellG, [3.16, 0.014, 0.56], [STAIR_MID_X, y0 + 0.006, -5.15], vm.creamMarbleTread, { uvScale: 1.8, castShadow: false });
    }

    // SOLID SLOPED CONCRETE WAIST-SLAB SOFFITS + SMOOTH PLASTERED MID-LANDING SOFFIT & DOME LIGHT!
    addSlopedWaistSlab(stairwellG, 2.70, 1.62, STAIR_FRONT_RUN_Z, y0, STAIR_LAND_Z, yMid, 0.20, vm.ivoryStucco, 2.2);
    addSlopedWaistSlab(stairwellG, 4.50, 1.62, STAIR_LAND_Z, yMid, STAIR_FRONT_RUN_Z, y1, 0.20, vm.ivoryStucco, 2.2);
    box(stairwellG, [3.54, 0.22, 1.15], [STAIR_MID_X, yMid - 0.11, -9.02], vm.ivoryStucco, { uvScale: 2.0, castShadow: false });
    box(stairwellG, [3.56, 0.024, 1.17], [STAIR_MID_X, yMid - 0.215, -9.02], vm.antiqueGold, { castShadow: false });
    box(stairwellG, [3.40, 0.012, 0.016], [STAIR_MID_X, yMid - 0.23, -8.45], vm.stepCoveLed, { castShadow: false });
    cylinder(stairwellG, 0.12, 0.14, 0.03, [STAIR_MID_X, yMid - 0.23, -9.02], vm.ceilGoldFrame, 12);
    cylinder(stairwellG, 0.09, 0.09, 0.036, [STAIR_MID_X, yMid - 0.236, -9.02], vm.alabasterGlow, 12);

    // Half-Flight A (Left Lane lx = 2.70): Dark Emperador Risers + Crema-Marfil Treads + Royal-Navy Carpet Runner + 3D Brass Stair Rods!
    for (let s = 0; s < stepsPerLane; s++) {
      const topY = y0 + (s + 1) * stepH;
      const sz = STAIR_FRONT_RUN_Z - (s + 0.5) * stepD;
      box(stairwellG, [1.58, stepH, stepD * 0.94], [2.70, topY - stepH * 0.5 - 0.020, sz], vm.emperadorMarble, { uvScale: 1.6, castShadow: false });
      box(stairwellG, [1.60, 0.016, 0.024], [2.70, topY - 0.044, sz + stepD * 0.47], vm.shadowGap, { castShadow: false });
      box(stairwellG, [1.50, 0.007, 0.010], [2.70, topY - 0.039, sz + stepD * 0.486], vm.stepCoveLed, { castShadow: false });
      box(stairwellG, [1.62, 0.040, stepD + 0.034], [2.70, topY - 0.020, sz + 0.014], vm.creamMarbleTread, { uvScale: 1.4, castShadow: false });
      box(stairwellG, [1.56, 0.009, 0.022], [2.70, topY + 0.002, sz + stepD * 0.5 + 0.014], vm.antiqueGold, { castShadow: false });
      box(stairwellG, [1.56, 0.007, 0.012], [2.70, topY + 0.002, sz + stepD * 0.5 - 0.012], vm.darkBronzeFrame, { castShadow: false });
      // Signature 5-star Royal-Navy & Gold woven carpet runner + gleaming 3D brass stair rod w/ acorn finials!
      addStepCarpetAndBrassRod(stairwellG, 2.70, 1, topY, sz, stepD, stepH, s, vm);
      if (s === 1 || s === 4 || s === 7) {
        addCircularWallStepLight(stairwellG, STAIR_X0 + 0.132, topY + 0.20, sz, 1, vm);
      }
    }
    // CONTINUOUS SLOPED DARK EMPERADOR MARBLE LOWER DADO WAINSCOT + SLOPED GOLD CHAIR-RAIL + FRAMED BOISERIE SCONCE BAYS!
    addSlopedWaistSlab(stairwellG, STAIR_X0 + 0.122, 0.026, STAIR_FRONT_RUN_Z, y0 + 1.06, STAIR_LAND_Z, yMid + 1.06, 1.04, vm.emperadorMarble, 1.8, 0.0);
    addSlopedWaistSlab(stairwellG, STAIR_MID_X - 0.092, 0.026, STAIR_FRONT_RUN_Z, y0 + 1.06, STAIR_LAND_Z, yMid + 1.06, 1.04, vm.emperadorMarble, 1.8, 0.0);
    addSlopedWaistSlab(stairwellG, STAIR_X0 + 0.130, 0.042, STAIR_FRONT_RUN_Z, y0 + 1.08, STAIR_LAND_Z, yMid + 1.08, 0.048, vm.antiqueGold, 1.0, 0.0);
    addSlopedWaistSlab(stairwellG, STAIR_MID_X - 0.100, 0.042, STAIR_FRONT_RUN_Z, y0 + 1.08, STAIR_LAND_Z, yMid + 1.08, 0.048, vm.antiqueGold, 1.0, 0.0);
    // Double-Tiered Art-Deco Alabaster Wall Torches framed inside complete 4-sided classical Boiserie molding bays (ZERO floating sticks!)
    const midRunZ = (STAIR_FRONT_RUN_Z + STAIR_LAND_Z) * 0.5;
    const midRunYA = (y0 + yMid) * 0.5 + 1.66;
    addBoiserieFrame(stairwellG, 0.72, 0.86, STAIR_X0 + 0.114, midRunYA, midRunZ, Math.PI * 0.5, vm);
    addBoiserieFrame(stairwellG, 0.72, 0.86, STAIR_MID_X - 0.084, midRunYA, midRunZ, -Math.PI * 0.5, vm);
    addArtDecoWallTorch(stairwellG, STAIR_X0 + 0.148, midRunYA, midRunZ, vm, Math.PI * 0.5, 0.90);
    addArtDecoWallTorch(stairwellG, STAIR_MID_X - 0.118, midRunYA, midRunZ, vm, -Math.PI * 0.5, 0.90);

    addWallHandrailWithBrackets(stairwellG, STAIR_X0 + 0.126, 1, STAIR_FRONT_RUN_Z, y0 + 0.92, STAIR_LAND_Z, yMid + 0.92, 0.020, vm.antiqueGold, vm);
    addWallHandrailWithBrackets(stairwellG, STAIR_MID_X - 0.096, -1, STAIR_FRONT_RUN_Z, y0 + 0.92, STAIR_LAND_Z, yMid + 0.92, 0.020, vm.antiqueGold, vm);

    // Mid-Landing (`yMid`): Waterjet-Cut Circular Compass Medallion + Plush Navy Landing Mat + Emperador Wainscot + Framed Boiserie!
    box(stairwellG, [3.54, 0.04, 1.15], [STAIR_MID_X, yMid - 0.015, -9.02], vm.emperadorMarble, { uvScale: 1.4, castShadow: false });
    box(stairwellG, [3.12, 0.014, 0.86], [STAIR_MID_X, yMid + 0.008, -9.02], vm.creamMarbleTread, { uvScale: 1.6, castShadow: false });
    box(stairwellG, [3.18, 0.010, 0.92], [STAIR_MID_X, yMid + 0.005, -9.02], vm.antiqueGold, { castShadow: false });
    const landMed = new THREE.Mesh(new THREE.CircleGeometry(0.39, 36), vm.floorMedallion);
    landMed.rotation.x = -Math.PI * 0.5;
    landMed.position.set(STAIR_MID_X, yMid + 0.017, -9.02);
    stairwellG.add(landMed);

    // Rich Photographic Dark Emperador Lower Wainscot + Crema Baseboard + Antique-Gold Chair-Rail across Rear Mid-Landing Wall!
    box(stairwellG, [3.40, 1.16, 0.032], [STAIR_MID_X, yMid + 0.58, STAIR_REAR_Z + 0.125], vm.emperadorMarble, { uvScale: 1.8, castShadow: false });
    box(stairwellG, [3.40, 0.13, 0.042], [STAIR_MID_X, yMid + 0.065, STAIR_REAR_Z + 0.132], vm.creamMarbleTread, { uvScale: 1.4, castShadow: false });
    box(stairwellG, [3.40, 0.046, 0.050], [STAIR_MID_X, yMid + 1.18, STAIR_REAR_Z + 0.132], vm.antiqueGold, { castShadow: false });

    // Complete 4-sided classical Boiserie molding bay framing Left-Lane `GF ➔ 2F` plaque + Art-Deco Wall Torch!
    addBoiserieFrame(stairwellG, 1.24, 1.18, 2.86, yMid + 1.90, STAIR_REAR_Z + 0.114, 0, vm);
    addArtDecoWallTorch(stairwellG, 2.86, yMid + 2.22, STAIR_REAR_Z + 0.148, vm, 0, 1.05);
    const [flCode, flSub] = STAIR_FLIGHT_LABELS[f] || [`F${f + 1}`, 'STAIRWELL'];
    const plTex = makeStairFlightPlaqueTex(flCode, flSub);
    box(stairwellG, [0.98, 0.41, 0.034], [2.86, yMid + 1.62, STAIR_REAR_Z + 0.13], vm.antiqueGold, { castShadow: false });
    const plMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.90, 0.34),
      new THREE.MeshStandardMaterial({ map: plTex, emissive: 0xffffff, emissiveMap: plTex, emissiveIntensity: 0.36, roughness: 0.34 }),
    );
    plMesh.position.set(2.86, yMid + 1.62, STAIR_REAR_Z + 0.151);
    stairwellG.add(plMesh);
    // Miniature brass gallery picture-light bar above `GF ➔ 2F` plaque
    box(stairwellG, [0.56, 0.016, 0.026], [2.86, yMid + 1.87, STAIR_REAR_Z + 0.18], vm.antiqueGold, { castShadow: false });
    box(stairwellG, [0.50, 0.009, 0.012], [2.86, yMid + 1.858, STAIR_REAR_Z + 0.18], vm.stepCoveLed, { castShadow: false });

    // Complete 4-sided Boiserie bay framing 5-Star Art-Deco Golden Sunburst Heritage Wall Artwork + Brass Picture Light (`x = 4.46`)!
    addBoiserieFrame(stairwellG, 1.10, 1.22, 4.46, yMid + 1.90, STAIR_REAR_Z + 0.114, 0, vm);
    box(stairwellG, [0.80, 0.98, 0.036], [4.46, yMid + 1.84, STAIR_REAR_Z + 0.13], vm.antiqueGold, { castShadow: false });
    box(stairwellG, [0.74, 0.92, 0.040], [4.46, yMid + 1.84, STAIR_REAR_Z + 0.134], vm.darkBronzeFrame, { castShadow: false });
    const artPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.85), vm.heritageArt);
    artPlane.position.set(4.46, yMid + 1.84, STAIR_REAR_Z + 0.156);
    stairwellG.add(artPlane);
    box(stairwellG, [0.48, 0.018, 0.028], [4.46, yMid + 2.38, STAIR_REAR_Z + 0.185], vm.antiqueGold, { castShadow: false });
    box(stairwellG, [0.42, 0.010, 0.014], [4.46, yMid + 2.368, STAIR_REAR_Z + 0.185], vm.stepCoveLed, { castShadow: false });

    const exitM = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.19), vm.fireExitArrow);
    exitM.position.set(STAIR_X1 - 0.125, yMid + 1.90, -9.02);
    exitM.rotation.y = -Math.PI * 0.5;
    stairwellG.add(exitM);

    // Upgraded Dry-Riser Landing Valve + Brass Coupling Cap + Pressure Gauge Dial!
    cylinder(stairwellG, 0.044, 0.044, 0.065, [STAIR_X0 + 0.24, yMid + 1.00, STAIR_REAR_Z + 0.24], vm.antiqueGold, 10);
    const valveWheel = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.011, 8, 14), vm.fireRed);
    valveWheel.position.set(STAIR_X0 + 0.24, yMid + 1.00, STAIR_REAR_Z + 0.33);
    stairwellG.add(valveWheel);
    cylinder(stairwellG, 0.036, 0.036, 0.022, [STAIR_X0 + 0.24, yMid + 1.15, STAIR_REAR_Z + 0.27], vm.antiqueGold, 12).rotation.x = Math.PI * 0.5;
    cylinder(stairwellG, 0.028, 0.028, 0.025, [STAIR_X0 + 0.24, yMid + 1.15, STAIR_REAR_Z + 0.273], vm.crispWhite, 12).rotation.x = Math.PI * 0.5;

    if (f === 0 || f === 2 || f === 4) {
      addWallFireExtinguisher(stairwellG, STAIR_X0 + 0.52, yMid - 0.16, STAIR_REAR_Z + 0.14, vm);
      addFireHoseReelCabinet(stairwellG, STAIR_X1 - 0.12, yMid - 0.16, -8.98, -Math.PI * 0.5, vm);
    }

    // Half-Flight B (Right Lane lx = 4.50): Dark Emperador Risers + Crema-Marfil Treads + Royal-Navy Carpet Runner + 3D Brass Stair Rods!
    for (let s = 0; s < stepsPerLane; s++) {
      const topY = yMid + (s + 1) * stepH;
      const sz = STAIR_LAND_Z + (s + 0.5) * stepD;
      box(stairwellG, [1.58, stepH, stepD * 0.94], [4.50, topY - stepH * 0.5 - 0.020, sz], vm.emperadorMarble, { uvScale: 1.6, castShadow: false });
      box(stairwellG, [1.60, 0.016, 0.024], [4.50, topY - 0.044, sz - stepD * 0.47], vm.shadowGap, { castShadow: false });
      box(stairwellG, [1.50, 0.007, 0.010], [4.50, topY - 0.039, sz - stepD * 0.486], vm.stepCoveLed, { castShadow: false });
      box(stairwellG, [1.62, 0.040, stepD + 0.034], [4.50, topY - 0.020, sz - 0.014], vm.creamMarbleTread, { uvScale: 1.4, castShadow: false });
      box(stairwellG, [1.56, 0.009, 0.022], [4.50, topY + 0.002, sz - stepD * 0.5 - 0.014], vm.antiqueGold, { castShadow: false });
      box(stairwellG, [1.56, 0.007, 0.012], [4.50, topY + 0.002, sz - stepD * 0.5 + 0.012], vm.darkBronzeFrame, { castShadow: false });
      addStepCarpetAndBrassRod(stairwellG, 4.50, -1, topY, sz, stepD, stepH, s, vm);
      if (s === 1 || s === 4 || s === 7) {
        addCircularWallStepLight(stairwellG, STAIR_X1 - 0.132, topY + 0.20, sz, -1, vm);
      }
    }
    addSlopedWaistSlab(stairwellG, STAIR_MID_X + 0.092, 0.026, STAIR_LAND_Z, yMid + 1.06, STAIR_FRONT_RUN_Z, y1 + 1.06, 1.04, vm.emperadorMarble, 1.8, 0.0);
    addSlopedWaistSlab(stairwellG, STAIR_X1 - 0.122, 0.026, STAIR_LAND_Z, yMid + 1.06, STAIR_FRONT_RUN_Z, y1 + 1.06, 1.04, vm.emperadorMarble, 1.8, 0.0);
    addSlopedWaistSlab(stairwellG, STAIR_MID_X + 0.100, 0.042, STAIR_LAND_Z, yMid + 1.08, STAIR_FRONT_RUN_Z, y1 + 1.08, 0.048, vm.antiqueGold, 1.0, 0.0);
    addSlopedWaistSlab(stairwellG, STAIR_X1 - 0.130, 0.042, STAIR_LAND_Z, yMid + 1.08, STAIR_FRONT_RUN_Z, y1 + 1.08, 0.048, vm.antiqueGold, 1.0, 0.0);
    const midRunYB = (yMid + y1) * 0.5 + 1.66;
    addBoiserieFrame(stairwellG, 0.72, 0.86, STAIR_MID_X + 0.084, midRunYB, midRunZ, Math.PI * 0.5, vm);
    addBoiserieFrame(stairwellG, 0.72, 0.86, STAIR_X1 - 0.114, midRunYB, midRunZ, -Math.PI * 0.5, vm);
    addArtDecoWallTorch(stairwellG, STAIR_MID_X + 0.118, midRunYB, midRunZ, vm, Math.PI * 0.5, 0.90);
    addArtDecoWallTorch(stairwellG, STAIR_X1 - 0.148, midRunYB, midRunZ, vm, -Math.PI * 0.5, 0.90);

    addWallHandrailWithBrackets(stairwellG, STAIR_MID_X + 0.096, 1, STAIR_LAND_Z, yMid + 0.92, STAIR_FRONT_RUN_Z, y1 + 0.92, 0.020, vm.antiqueGold, vm);
    addWallHandrailWithBrackets(stairwellG, STAIR_X1 - 0.126, -1, STAIR_LAND_Z, yMid + 0.92, STAIR_FRONT_RUN_Z, y1 + 0.92, 0.020, vm.antiqueGold, vm);
  }
}

/* ============================================================================
 * 3. ROOFTOP TERRACE-9 TO LOWER BBQ DECK ARCHITECTURAL GLASS-BALUSTRADE STAIR
 * ========================================================================== */

export function buildCastleRooftopConnectingStair(exteriorShellG, mats, LEFT_ROOF_Y, RY) {
  const vm = getCastleVerticalMats();
  const steps = 14;
  const z0 = 2.0;
  const z1 = -2.6;
  const stepD = Math.abs(z1 - z0) / steps;
  const stepH = (RY - LEFT_ROOF_Y) / steps;

  addSlopedWaistSlab(exteriorShellG, -2.75, 1.92, z0, LEFT_ROOF_Y, z1, RY, 0.24, vm.ivoryStucco, 2.0);
  addSlopedWaistSlab(exteriorShellG, -3.72, 0.10, z0, LEFT_ROOF_Y + 0.16, z1, RY + 0.16, 0.36, vm.emperadorMarble, 1.6);
  addSlopedWaistSlab(exteriorShellG, -1.78, 0.10, z0, LEFT_ROOF_Y + 0.16, z1, RY + 0.16, 0.36, vm.emperadorMarble, 1.6);

  for (let s = 0; s < steps; s++) {
    const syTop = LEFT_ROOF_Y + (s + 1) * stepH;
    const sz = THREE.MathUtils.lerp(z0, z1, (s + 0.5) / steps);
    box(exteriorShellG, [1.88, stepH, stepD * 0.92], [-2.75, syTop - stepH * 0.5 - 0.02, sz], vm.emperadorMarble, { uvScale: 1.4 });
    // Crisp glowing warm amber under-nosing step cove LED bar (visible across Terrace-9 -> BBQ stair at night!)
    box(exteriorShellG, [1.84, 0.024, 0.028], [-2.75, syTop - 0.044, sz + stepD * 0.495], vm.amberSconce, { castShadow: false });
    box(exteriorShellG, [1.92, 0.042, stepD + 0.03], [-2.75, syTop - 0.021, sz + 0.014], vm.creamMarbleTread, { uvScale: 1.4 });
    box(exteriorShellG, [1.86, 0.012, 0.024], [-2.75, syTop + 0.002, sz + stepD * 0.5 + 0.014], vm.antiqueGold);
    if (s === 2 || s === 6 || s === 10) {
      addCircularWallStepLight(exteriorShellG, -1.84, syTop + 0.14, sz, -1, vm);
      addCircularWallStepLight(exteriorShellG, -3.66, syTop + 0.14, sz, 1, vm);
    }
  }
  for (const bx of [-3.68, -1.82]) {
    // Antique-gold base shoe + continuous sloped Tempered Safety Glass balustrade + Gold Handrail + Spider Clamps!
    addSlopedWaistSlab(exteriorShellG, bx, 0.048, z0, LEFT_ROOF_Y + 0.17, z1, RY + 0.17, 0.052, vm.antiqueGold, 1.0, 0.0);
    addSlopedWaistSlab(exteriorShellG, bx, 0.018, z0, LEFT_ROOF_Y + 0.90, z1, RY + 0.90, 0.72, vm.stairGlass, 1.0, 0.0);
    rodBetween(exteriorShellG, [bx, LEFT_ROOF_Y + 0.96, z0], [bx, RY + 0.96, z1], 0.028, vm.antiqueGold, 10);
    for (const t of [0.02, 0.34, 0.67, 0.98]) {
      const py = THREE.MathUtils.lerp(LEFT_ROOF_Y, RY, t);
      const pz = THREE.MathUtils.lerp(z0, z1, t);
      cylinder(exteriorShellG, 0.024, 0.026, 0.96, [bx, py + 0.48, pz], vm.darkBronzeFrame, 10);
      cylinder(exteriorShellG, 0.046, 0.050, 0.028, [bx, py + 0.014, pz], vm.antiqueGold, 10);
      for (const cyOff of [0.30, 0.72]) {
        const clamp = cylinder(exteriorShellG, 0.020, 0.020, 0.048, [bx, py + cyOff, pz], vm.antiqueGold, 10);
        clamp.rotation.z = Math.PI * 0.5;
      }
    }
  }
}
