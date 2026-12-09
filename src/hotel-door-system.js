import * as THREE from 'three';
import { box, cylinder } from './scene-utils.js';

/**
 * SHARED AAA REALISTIC HOTEL DOOR & FOLEY AUDIO SYSTEM
 * Used by BOTH Hotel Royal International & Hotel Castle Salam:
 *  - True jamb-hinged single & balanced double French hardwood/glass/steel doors
 *  - Visible lever-handle depression animation & RFID keycard green/amber status LED
 *  - Smooth hydraulic closer swing motion (0° <-> 94°) with zero snap/teleport
 *  - 5-Star automatic sliding glass sensor doors for main hotel lobby entrances
 *  - Dynamic floor-aware solid collision (airtight when closed, seamless when open)
 *  - Realistic synthesized Web Audio foley (latch click, RFID chirp, swoosh, latch thud)
 */

let _sharedAudioCtx = null;

function getDoorAudioCtx() {
  if (typeof window === 'undefined') return null;
  if (!_sharedAudioCtx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (Ctor) {
      try {
        _sharedAudioCtx = new Ctor();
      } catch {
        return null;
      }
    }
  }
  if (_sharedAudioCtx && _sharedAudioCtx.state === 'suspended') {
    _sharedAudioCtx.resume().catch(() => {});
  }
  return _sharedAudioCtx;
}

export function playDoorFoley(kind = 'open', opts = {}) {
  const ctx = getDoorAudioCtx();
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  const isGlass = Boolean(opts.isGlass);
  const hasRfid = Boolean(opts.hasRfid);

  try {
    if (kind === 'slide_open' || kind === 'slide_close') {
      // Soft pneumatic 5-star automatic glass door glide
      const dur = 0.34;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const t = i / data.length;
        const env = Math.sin(Math.PI * t) * 0.45;
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(kind === 'slide_open' ? 760 : 580, now);
      bp.frequency.exponentialRampToValueAtTime(kind === 'slide_open' ? 1180 : 380, now + dur);
      bp.Q.value = 2.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(now);
      return;
    }

    if (kind === 'open') {
      // 1) Optional subtle hotel RFID keycard double-chirp
      if (hasRfid) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2150, now);
        osc.frequency.setValueAtTime(2680, now + 0.055);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.022, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.13);
      }

      // 2) Crisp metallic lever-handle latch click
      const clickOsc = ctx.createOscillator();
      const clickG = ctx.createGain();
      clickOsc.type = 'triangle';
      clickOsc.frequency.setValueAtTime(1480, now + 0.03);
      clickOsc.frequency.exponentialRampToValueAtTime(340, now + 0.095);
      clickG.gain.setValueAtTime(0.0001, now + 0.03);
      clickG.gain.linearRampToValueAtTime(0.075, now + 0.038);
      clickG.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      clickOsc.connect(clickG);
      clickG.connect(ctx.destination);
      clickOsc.start(now + 0.03);
      clickOsc.stop(now + 0.12);

      // 3) Soft wood/hinge air swoosh
      const dur = 0.28;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * (i / d.length));
      }
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = buf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(isGlass ? 920 : 460, now + 0.06);
      lp.Q.value = 1.9;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.032, now + 0.06);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.06 + dur);
      nSrc.connect(lp);
      lp.connect(ng);
      ng.connect(ctx.destination);
      nSrc.start(now + 0.06);
    } else if (kind === 'close_start') {
      // Soft hydraulic closer swoosh as door swings shut
      const dur = 0.26;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * (i / d.length));
      }
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = buf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(520, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.028, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
      nSrc.connect(lp);
      lp.connect(ng);
      ng.connect(ctx.destination);
      nSrc.start(now);
    } else if (kind === 'latch_thud') {
      // Cushioned solid hardwood door jamb latch thud + metallic striker click
      const thud = ctx.createOscillator();
      const tg = ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(142, now);
      thud.frequency.exponentialRampToValueAtTime(54, now + 0.11);
      tg.gain.setValueAtTime(0.11, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      thud.connect(tg);
      tg.connect(ctx.destination);
      thud.start(now);
      thud.stop(now + 0.14);

      const snick = ctx.createOscillator();
      const sg = ctx.createGain();
      snick.type = 'triangle';
      snick.frequency.setValueAtTime(1920, now + 0.015);
      snick.frequency.exponentialRampToValueAtTime(620, now + 0.06);
      sg.gain.setValueAtTime(0.048, now + 0.015);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      snick.connect(sg);
      sg.connect(ctx.destination);
      snick.start(now + 0.015);
      snick.stop(now + 0.07);
    }
  } catch {
    // Audio playback safely ignored if browser audio is blocked
  }
}

let _sharedDoorMats = null;
function getSharedDoorMats() {
  if (_sharedDoorMats) return _sharedDoorMats;
  _sharedDoorMats = {
    mahogany: new THREE.MeshStandardMaterial({ color: 0x4b2416, roughness: 0.44, metalness: 0.06 }),
    mahoganyPanel: new THREE.MeshStandardMaterial({ color: 0x62311e, roughness: 0.40, metalness: 0.06 }),
    walnut: new THREE.MeshStandardMaterial({ color: 0x3b2619, roughness: 0.42, metalness: 0.07 }),
    walnutPanel: new THREE.MeshStandardMaterial({ color: 0x523624, roughness: 0.38, metalness: 0.07 }),
    oak: new THREE.MeshStandardMaterial({ color: 0x8b623c, roughness: 0.48, metalness: 0.04 }),
    oakPanel: new THREE.MeshStandardMaterial({ color: 0xa2774c, roughness: 0.44, metalness: 0.04 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.46, metalness: 0.52 }),
    steelPanel: new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.42, metalness: 0.56 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd9b15f, roughness: 0.24, metalness: 0.88 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.32, metalness: 0.72 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.18, metalness: 0.90 }),
    darkLock: new THREE.MeshStandardMaterial({ color: 0x161a22, roughness: 0.28, metalness: 0.42 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.88, metalness: 0.04 }),
    frostedGlass: new THREE.MeshPhysicalMaterial({
      color: 0xdff1fa,
      roughness: 0.16,
      metalness: 0.06,
      transparent: true,
      opacity: 0.48,
      clearcoat: 0.85,
      depthWrite: false,
    }),
    clearGlass: new THREE.MeshPhysicalMaterial({
      color: 0xd4ecfa,
      roughness: 0.06,
      metalness: 0.12,
      transparent: true,
      opacity: 0.34,
      clearcoat: 1.0,
      depthWrite: false,
    }),
    ledAmber: new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.35, roughness: 0.25 }),
    ledGreen: new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.85, roughness: 0.20 }),
  };
  return _sharedDoorMats;
}

/**
 * Builds one realistic beveled architectural door leaf pivoted at local X = 0 (hinge edge)
 * extending along `+dirX * leafW` (`dirX = +1` for left-hinged, `-1` for right-hinged).
 */
function buildDoorLeafGroup({
  leafW,
  leafH,
  dirX = 1,
  style = 'walnut',
  hasGlassWindow = false,
  hasRfid = false,
  mats = {},
}) {
  const sm = getSharedDoorMats();
  const baseMat = mats.leafMat || (
    style === 'mahogany' ? sm.mahogany
      : style === 'oak' ? sm.oak
        : style === 'steel' ? sm.steel
          : style === 'glass' ? sm.bronze
            : sm.walnut
  );
  const panelMat = mats.panelMat || (
    style === 'mahogany' ? sm.mahoganyPanel
      : style === 'oak' ? sm.oakPanel
        : style === 'steel' ? sm.steelPanel
          : sm.walnutPanel
  );
  const hwMat = mats.hardwareMat || (style === 'steel' ? sm.chrome : sm.brass);
  const glassMat = mats.glassMat || (style === 'glass' ? sm.clearGlass : sm.frostedGlass);

  const pivot = new THREE.Group();
  pivot.userData.noMerge = true;
  pivot.matrixAutoUpdate = true;

  const midX = dirX * leafW * 0.5;
  const thick = 0.052;

  if (style === 'glass') {
    // Sleek Architectural Anodized-Frame Tempered Glass Door Leaf
    const st = 0.068;
    box(pivot, [st, leafH, thick], [dirX * st * 0.5, leafH * 0.5, 0], baseMat, { castShadow: false });
    box(pivot, [st, leafH, thick], [dirX * (leafW - st * 0.5), leafH * 0.5, 0], baseMat, { castShadow: false });
    box(pivot, [leafW, 0.12, thick], [midX, 0.06, 0], baseMat, { castShadow: false });
    box(pivot, [leafW, 0.09, thick], [midX, leafH - 0.045, 0], baseMat, { castShadow: false });
    box(pivot, [leafW - st * 1.9, leafH - 0.20, 0.018], [midX, leafH * 0.5 + 0.015, 0], glassMat, { castShadow: false });
  } else {
    // Solid Architectural Hardwood / Fire-Steel Door Leaf + Brass Kickplate + Raised Beveled Panels
    box(pivot, [leafW, leafH, thick], [midX, leafH * 0.5, 0], baseMat, { castShadow: false });
    // Bottom brushed-brass/steel kickplate
    box(pivot, [leafW - 0.04, 0.14, thick + 0.008], [midX, 0.08, 0], hwMat, { castShadow: false });

    const insetW = Math.max(0.24, leafW - 0.22);
    // Lower molded recessed panel + antique-gold hairline inlay
    box(pivot, [insetW, leafH * 0.30, thick + 0.012], [midX, leafH * 0.28, 0], panelMat, { castShadow: false });
    if (style === 'walnut' || style === 'mahogany') {
      box(pivot, [insetW + 0.025, leafH * 0.30 + 0.025, thick + 0.006], [midX, leafH * 0.28, 0], hwMat, { castShadow: false });
    }
    // Upper panel or frosted glass vision lite
    if (hasGlassWindow) {
      box(pivot, [insetW, leafH * 0.36, thick + 0.016], [midX, leafH * 0.69, 0], hwMat, { castShadow: false });
      box(pivot, [insetW - 0.05, leafH * 0.36 - 0.05, thick + 0.022], [midX, leafH * 0.69, 0], glassMat, { castShadow: false });
    } else {
      box(pivot, [insetW, leafH * 0.36, thick + 0.012], [midX, leafH * 0.69, 0], panelMat, { castShadow: false });
      if (style === 'walnut' || style === 'mahogany') {
        box(pivot, [insetW + 0.025, leafH * 0.36 + 0.025, thick + 0.006], [midX, leafH * 0.69, 0], hwMat, { castShadow: false });
      }
    }
  }

  // 3 Realistic 3D Cylindrical Barrel Hinges along Hinge Jamb (x = 0)
  for (const hy of [0.34, leafH * 0.5, leafH - 0.32]) {
    cylinder(pivot, 0.014, 0.014, 0.095, [dirX * 0.008, hy, 0], hwMat, 8);
  }

  // Meeting-edge brass astragal / weatherstrip seal
  box(pivot, [0.012, leafH - 0.02, thick + 0.006], [dirX * (leafW - 0.004), leafH * 0.5, 0], sm.rubber, { castShadow: false });

  // Pivoting Curved Lever Handles + RFID Keycard Escutcheon on BOTH faces!
  const handleX = dirX * Math.max(0.18, leafW - 0.115);
  const handleY = 1.03;
  const handlePivots = [];
  const rfidLeds = [];

  for (const side of [-1, 1]) {
    // Escutcheon & RFID reader plate
    if (hasRfid) {
      box(pivot, [0.056, 0.21, 0.016], [handleX, handleY + 0.045, side * (thick * 0.5 + 0.007)], sm.darkLock, { castShadow: false });
      box(pivot, [0.062, 0.218, 0.010], [handleX, handleY + 0.045, side * (thick * 0.5 + 0.004)], hwMat, { castShadow: false });
      const ledM = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.010, 0.006), sm.ledAmber);
      ledM.position.set(handleX, handleY + 0.128, side * (thick * 0.5 + 0.016));
      ledM.userData.noMerge = true;
      pivot.add(ledM);
      rfidLeds.push(ledM);
    } else {
      cylinder(pivot, 0.028, 0.028, 0.012, [handleX, handleY, side * (thick * 0.5 + 0.006)], hwMat, 10).rotation.x = Math.PI * 0.5;
    }

    // Animated rotating lever handle group (depresses cleanly when opening!)
    const hp = new THREE.Group();
    hp.position.set(handleX, handleY, side * (thick * 0.5 + 0.012));
    hp.userData.noMerge = true;
    hp.matrixAutoUpdate = true;
    cylinder(hp, 0.010, 0.010, 0.036, [0, 0, side * 0.016], hwMat, 8).rotation.x = Math.PI * 0.5;
    // Lever bar points back toward hinge (-dirX)
    box(hp, [0.118, 0.018, 0.016], [-dirX * 0.052, 0, side * 0.036], hwMat, { castShadow: false });
    pivot.add(hp);
    handlePivots.push({ group: hp, dirX });
  }

  return { pivot, handlePivots, rfidLeds };
}

export function createHotelDoorSystem({ worldToLocalXZ }) {
  const doors = [];
  const sm = getSharedDoorMats();

  /**
   * Registers and builds a realistic hinged single or double architectural hotel door.
   *
   * `axis`:
   *   - `'x'`: wall runs along X (door opening spans `[x - width/2, x + width/2]` at fixed `z`).
   *   - `'z'`: wall runs along Z (door opening spans `[z - width/2, z + width/2]` at fixed `x`).
   * `swingDir`: `+1` or `-1` along the wall normal (`+Z`/`-Z` for axis `'x'`, `+X`/`-X` for axis `'z'`).
   */
  function addHingedDoor({
    parent,
    x,
    y,
    z,
    width = 1.48,
    height = 2.24,
    axis = 'x',
    swingDir = 1,
    label = 'Hotel Suite',
    style = 'walnut',
    isDouble = null,
    hasGlassWindow = false,
    hasRfid = false,
    startOpen = false,
    maxOpenRad = 1.64,
    mats = {},
  }) {
    if (!parent) return null;
    const clearW = Math.max(0.76, width - 0.02);
    const useDouble = isDouble !== null ? Boolean(isDouble) : clearW >= 1.50;

    // Container oriented so local +X runs along the doorway span and local +Z is the wall normal
    const doorRoot = new THREE.Group();
    doorRoot.position.set(x, y, z);
    doorRoot.rotation.y = axis === 'z' ? -Math.PI * 0.5 : 0;
    doorRoot.userData.noMerge = true;
    doorRoot.matrixAutoUpdate = true;
    parent.add(doorRoot);

    const leaves = [];
    const allHandles = [];
    const allLeds = [];

    // Note on rotation.y in local doorRoot coords:
    // For axis === 'x' (rotY = 0): local +Z = world +Z, local +X = world +X.
    //   Rotating a +X leaf by angle `theta`: newX = cos(theta)*L, newZ = -sin(theta)*L.
    //   So to swing toward local +Z (`localSwing > 0`), a +X leaf needs NEGATIVE rotation.y (`-maxOpenRad`)!
    //   And a -X leaf (hinged at right jamb) needs POSITIVE rotation.y (`+maxOpenRad`)!
    // For axis === 'z' (rotY = -PI/2): local +X = world +Z, local +Z = world -X!
    //   So world +X normal corresponds to local -Z (`localSwing = -swingDir`)!
    const localSwing = axis === 'z' ? -swingDir : swingDir;

    if (useDouble) {
      const leafW = clearW * 0.5 - 0.004;
      const left = buildDoorLeafGroup({ leafW, leafH: height - 0.03, dirX: 1, style, hasGlassWindow, hasRfid, mats });
      left.pivot.position.set(-clearW * 0.5, 0.012, 0);
      doorRoot.add(left.pivot);
      leaves.push({ pivot: left.pivot, openSign: -localSwing });
      allHandles.push(...left.handlePivots);
      allLeds.push(...left.rfidLeds);

      const right = buildDoorLeafGroup({ leafW, leafH: height - 0.03, dirX: -1, style, hasGlassWindow, hasRfid, mats });
      right.pivot.position.set(clearW * 0.5, 0.012, 0);
      doorRoot.add(right.pivot);
      leaves.push({ pivot: right.pivot, openSign: localSwing });
      allHandles.push(...right.handlePivots);
      allLeds.push(...right.rfidLeds);
    } else {
      const leafW = clearW - 0.008;
      const single = buildDoorLeafGroup({ leafW, leafH: height - 0.03, dirX: 1, style, hasGlassWindow, hasRfid, mats });
      single.pivot.position.set(-clearW * 0.5, 0.012, 0);
      doorRoot.add(single.pivot);
      leaves.push({ pivot: single.pivot, openSign: -localSwing });
      allHandles.push(...single.handlePivots);
      allLeds.push(...single.rfidLeds);
    }

    const initialP = startOpen ? 1.0 : 0.0;
    for (let i = 0; i < leaves.length; i++) {
      leaves[i].pivot.rotation.y = leaves[i].openSign * maxOpenRad * initialP;
    }

    const halfSpan = width * 0.5 + 0.04;
    const halfThick = 0.11;
    const colBox = axis === 'x'
      ? [x - halfSpan, x + halfSpan, z - halfThick, z + halfThick]
      : [x - halfThick, x + halfThick, z - halfSpan, z + halfSpan];

    const rec = {
      kind: 'hinged',
      doorRoot,
      x,
      y,
      z,
      width,
      height,
      axis,
      swingDir,
      label,
      isGlass: style === 'glass',
      hasRfid,
      autoOpen: false,
      isOpen: Boolean(startOpen),
      openProgress: initialP,
      openVel: 0,
      maxOpenRad,
      leaves,
      handlePivots: allHandles,
      rfidLeds: allLeds,
      handleTimer: 0,
      ledGreenTimer: 0,
      latchSoundArmed: Boolean(startOpen),
      colBox,
    };
    doors.push(rec);
    return rec;
  }

  /**
   * Registers & builds a 5-Star Automatic (or [E]-Interactive) Biparting Sliding Glass Sensor Door!
   */
  function addSlidingGlassDoor({
    parent,
    x,
    y,
    z,
    width = 2.86,
    height = 2.48,
    axis = 'x',
    label = 'Main Glass Entrance',
    autoOpen = true,
    triggerDist = 2.95,
    startOpen = false,
    frameMat = null,
    glassMat = null,
    trimMat = null,
  }) {
    if (!parent) return null;
    const smLocal = getSharedDoorMats();
    const fMat = frameMat || smLocal.bronze;
    const gMat = glassMat || smLocal.clearGlass;
    const tMat = trimMat || smLocal.brass;

    const doorRoot = new THREE.Group();
    doorRoot.position.set(x, y, z);
    doorRoot.rotation.y = axis === 'z' ? -Math.PI * 0.5 : 0;
    doorRoot.userData.noMerge = true;
    doorRoot.matrixAutoUpdate = true;
    parent.add(doorRoot);

    // Overhead dark-anodized motion sensor housing + active LED indicator
    box(doorRoot, [0.34, 0.068, 0.095], [0, height + 0.055, 0.085], smLocal.darkLock, { castShadow: false });
    box(doorRoot, [0.34, 0.068, 0.095], [0, height + 0.055, -0.085], smLocal.darkLock, { castShadow: false });
    const sensorLedF = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, 0.012), smLocal.ledAmber);
    sensorLedF.position.set(0, height + 0.045, 0.135);
    sensorLedF.userData.noMerge = true;
    doorRoot.add(sensorLedF);
    const sensorLedB = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, 0.012), smLocal.ledAmber);
    sensorLedB.position.set(0, height + 0.045, -0.135);
    sensorLedB.userData.noMerge = true;
    doorRoot.add(sensorLedB);

    const leafW = width * 0.5 - 0.006;
    const buildGlassLeaf = (sign) => {
      const lf = new THREE.Group();
      lf.userData.noMerge = true;
      lf.matrixAutoUpdate = true;
      lf.position.set(sign * (leafW * 0.5 + 0.003), 0, 0);
      // Tempered glass pane
      box(lf, [leafW - 0.06, height - 0.12, 0.022], [0, height * 0.5, 0], gMat, { castShadow: false });
      // Top/bottom/side architectural stiles
      box(lf, [leafW, 0.075, 0.042], [0, 0.038, 0], fMat, { castShadow: false });
      box(lf, [leafW, 0.070, 0.042], [0, height - 0.035, 0], fMat, { castShadow: false });
      box(lf, [0.052, height, 0.042], [-sign * (leafW * 0.5 - 0.026), height * 0.5, 0], fMat, { castShadow: false });
      box(lf, [0.052, height, 0.042], [sign * (leafW * 0.5 - 0.026), height * 0.5, 0], fMat, { castShadow: false });
      // Rubber meeting astragal at center seam
      box(lf, [0.016, height - 0.02, 0.048], [-sign * (leafW * 0.5 - 0.005), height * 0.5, 0], smLocal.rubber, { castShadow: false });
      // Brushed brass/chrome vertical pull bars on BOTH faces
      for (const s of [-1, 1]) {
        cylinder(lf, 0.013, 0.013, 0.78, [-sign * (leafW * 0.5 - 0.14), 1.18, s * 0.052], tMat, 8);
      }
      doorRoot.add(lf);
      return lf;
    };

    const leftLeaf = buildGlassLeaf(-1);
    const rightLeaf = buildGlassLeaf(1);
    const slideDist = leafW * 0.88;
    const initialP = startOpen ? 1.0 : 0.0;
    leftLeaf.position.x = -(leafW * 0.5 + 0.003) - slideDist * initialP;
    rightLeaf.position.x = (leafW * 0.5 + 0.003) + slideDist * initialP;

    const halfSpan = width * 0.5 + 0.04;
    const halfThick = 0.11;
    const colBox = axis === 'x'
      ? [x - halfSpan, x + halfSpan, z - halfThick, z + halfThick]
      : [x - halfThick, x + halfThick, z - halfSpan, z + halfSpan];

    const rec = {
      kind: 'sliding',
      doorRoot,
      x,
      y,
      z,
      width,
      height,
      axis,
      label,
      isGlass: true,
      hasRfid: false,
      autoOpen: Boolean(autoOpen),
      triggerDist,
      isOpen: Boolean(startOpen),
      openProgress: initialP,
      openVel: 0,
      holdOpenTimer: 0,
      leftLeaf,
      rightLeaf,
      leftClosedX: -(leafW * 0.5 + 0.003),
      rightClosedX: leafW * 0.5 + 0.003,
      slideDist,
      rfidLeds: [sensorLedF, sensorLedB],
      colBox,
    };
    doors.push(rec);
    return rec;
  }

  function findNearestInteractiveDoor(playerPos, maxDist = 2.15) {
    if (!playerPos || doors.length === 0) return null;
    const { lx, lz } = worldToLocalXZ(playerPos.x, playerPos.z);
    const footY = (playerPos.y ?? 1.68) - 1.68;
    let best = null;
    let bestD = maxDist;
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      if (d.autoOpen) continue;
      if (Math.abs(footY - d.y) > 1.35) continue;
      const dist = Math.hypot(lx - d.x, lz - d.z);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }
    return best ? { door: best, dist: bestD } : null;
  }

  function toggleDoor(d) {
    if (!d) return null;
    d.isOpen = !d.isOpen;
    if (d.kind === 'hinged') {
      if (d.isOpen) {
        d.handleTimer = 0.34;
        d.ledGreenTimer = 1.65;
        d.latchSoundArmed = true;
        playDoorFoley('open', { isGlass: d.isGlass, hasRfid: d.hasRfid });
      } else {
        d.handleTimer = 0.22;
        d.latchSoundArmed = true;
        playDoorFoley('close_start', { isGlass: d.isGlass });
      }
    } else {
      playDoorFoley(d.isOpen ? 'slide_open' : 'slide_close', { isGlass: true });
    }
    return {
      action: 'toggle_door',
      opened: d.isOpen,
      label: d.label,
      message: d.isOpen ? `🚪 ${d.label} খোলা হয়েছে` : `🚪 ${d.label} বন্ধ করা হয়েছে`,
    };
  }

  function getPrompt(playerPos) {
    const found = findNearestInteractiveDoor(playerPos);
    if (!found) return null;
    const d = found.door;
    return d.isOpen
      ? `[E] দরজা বন্ধ করুন · ${d.label}`
      : `[E] দরজা খুলুন · ${d.label}`;
  }

  function interact(playerPos) {
    const found = findNearestInteractiveDoor(playerPos);
    if (!found) return null;
    return toggleDoor(found.door);
  }

  function applyDoorCollisions(pt, radius, footY, blockFn) {
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      // Floor-level elevation filter (airtight across full doorway height!)
      if (footY < d.y - 0.55 || footY >= d.y + d.height + 0.55) continue;
      // Solid barrier whenever closed or less than 56% open!
      if (d.openProgress < 0.56) {
        const c = d.colBox;
        blockFn(c[0], c[1], c[2], c[3]);
      }
    }
  }

  function update(dt, playerPos = null) {
    if (doors.length === 0) return;
    const stepDt = Math.min(Math.max(dt || 0.016, 0.001), 0.05);
    let hasPlayer = false;
    let px = 0;
    let pz = 0;
    let footY = 0;
    if (playerPos) {
      const loc = worldToLocalXZ(playerPos.x, playerPos.z);
      px = loc.lx;
      pz = loc.lz;
      footY = (playerPos.y ?? 1.68) - 1.68;
      hasPlayer = true;
    }

    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];

      // Automatic 5-star sliding glass sensor detection
      if (d.kind === 'sliding' && d.autoOpen) {
        const near = hasPlayer && Math.abs(footY - d.y) < 1.85 && Math.hypot(px - d.x, pz - d.z) <= d.triggerDist;
        if (near) {
          d.holdOpenTimer = 1.15;
          if (!d.isOpen) {
            d.isOpen = true;
            playDoorFoley('slide_open', { isGlass: true });
          }
        } else if (d.holdOpenTimer > 0) {
          d.holdOpenTimer -= stepDt;
        } else if (d.isOpen) {
          d.isOpen = false;
          playDoorFoley('slide_close', { isGlass: true });
        }
      }

      const target = d.isOpen ? 1.0 : 0.0;
      const diff = target - d.openProgress;
      const moving = Math.abs(diff) > 0.001 || Math.abs(d.openVel) > 0.001;

      if (moving) {
        // Smooth critically damped hydraulic door closer dynamics
        const stiffness = d.kind === 'sliding' ? 34.0 : 26.0;
        const damping = d.kind === 'sliding' ? 11.2 : 9.4;
        d.openVel += (diff * stiffness - d.openVel * damping) * stepDt;
        d.openProgress = THREE.MathUtils.clamp(d.openProgress + d.openVel * stepDt, 0, 1);
        if (Math.abs(target - d.openProgress) < 0.003 && Math.abs(d.openVel) < 0.012) {
          d.openProgress = target;
          d.openVel = 0;
        }

        if (d.kind === 'hinged') {
          for (let li = 0; li < d.leaves.length; li++) {
            const lf = d.leaves[li];
            lf.pivot.rotation.y = lf.openSign * d.maxOpenRad * d.openProgress;
          }
          // Play crisp hardwood latch thud precisely as the door meets the jamb!
          if (!d.isOpen && d.latchSoundArmed && d.openProgress <= 0.035) {
            d.latchSoundArmed = false;
            playDoorFoley('latch_thud', { isGlass: d.isGlass });
          }
        } else {
          d.leftLeaf.position.x = d.leftClosedX - d.slideDist * d.openProgress;
          d.rightLeaf.position.x = d.rightClosedX + d.slideDist * d.openProgress;
        }
      }

      // Lever handle press-and-release animation
      if (d.kind === 'hinged' && d.handleTimer > 0) {
        d.handleTimer = Math.max(0, d.handleTimer - stepDt);
        const phase = Math.sin(Math.PI * Math.min(1, d.handleTimer / 0.34));
        for (let hi = 0; hi < d.handlePivots.length; hi++) {
          const hp = d.handlePivots[hi];
          // Depress lever downward around local Z!
          hp.group.rotation.z = hp.dirX * 0.44 * phase;
        }
      }

      // RFID / Sensor LED visual feedback
      if (d.rfidLeds && d.rfidLeds.length > 0) {
        let wantGreen = false;
        if (d.kind === 'sliding') {
          wantGreen = d.isOpen || d.openProgress > 0.15;
        } else if (d.ledGreenTimer > 0) {
          d.ledGreenTimer = Math.max(0, d.ledGreenTimer - stepDt);
          wantGreen = d.ledGreenTimer > 0;
        }
        const wantMat = wantGreen ? sm.ledGreen : sm.ledAmber;
        for (let li = 0; li < d.rfidLeds.length; li++) {
          if (d.rfidLeds[li].material !== wantMat) d.rfidLeds[li].material = wantMat;
        }
      }
    }
  }

  return {
    doors,
    addHingedDoor,
    addSlidingGlassDoor,
    findNearestInteractiveDoor,
    toggleDoor,
    getPrompt,
    interact,
    applyDoorCollisions,
    update,
  };
}
