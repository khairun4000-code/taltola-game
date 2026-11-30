import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TALTOLA_HOUSE_OFFSET } from './khulna-geo.js';
import { attachDerivedPBRMaps } from './aaa-shaders.js';

export const GARAGE_WORLD_POS = {
  x: TALTOLA_HOUSE_OFFSET.x - 13.5, // 50.5 (west side of Taltola Hospital Cross Rd at x = 64.0)
  y: 0.0,
  z: TALTOLA_HOUSE_OFFSET.z + 16.0, // 238.0 (across & slightly south of Taltola House gate)
};
export const GARAGE_FACING_YAW = Math.PI * 0.5; // Local +Z = street-facing front (+X in world)

function seededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createCorrugatedTinTexture(aniso = 8) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#43627e';
  ctx.fillRect(0, 0, 512, 512);

  // Sinusoidal zinc flute ribs (16px pitch)
  for (let x = 0; x < 512; x += 16) {
    const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0.0, '#223344');
    grad.addColorStop(0.28, '#587fa1');
    grad.addColorStop(0.50, '#81a5c4');
    grad.addColorStop(0.75, '#4c6d8c');
    grad.addColorStop(1.0, '#1e2c3a');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 16, 512);
  }
  const rnd = seededRng(91823);
  // Horizontal sheet overlap seams + galvanized roofing screw heads + monsoon rust drips
  for (let y = 128; y < 512; y += 128) {
    ctx.fillStyle = 'rgba(14, 18, 24, 0.55)';
    ctx.fillRect(0, y - 2, 512, 4);
    ctx.fillStyle = 'rgba(134, 62, 26, 0.38)';
    ctx.fillRect(0, y + 2, 512, 10);
    for (let x = 8; x < 512; x += 32) {
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(x, y - 7, 2.2, 0, Math.PI * 2);
      ctx.fill();
      if (rnd() > 0.35) {
        const rustH = 14 + rnd() * 44;
        const g = ctx.createLinearGradient(x, y - 4, x, y + rustH);
        g.addColorStop(0, 'rgba(138, 58, 22, 0.48)');
        g.addColorStop(1, 'rgba(138, 58, 22, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 3, y - 4, 6, rustH);
      }
    }
  }
  // White zinc oxidation & dusty humidity patches
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = rnd() > 0.42
      ? `rgba(128, 60, 26, ${0.06 + rnd() * 0.14})`
      : `rgba(218, 232, 245, ${0.05 + rnd() * 0.10})`;
    ctx.fillRect(rnd() * 512, rnd() * 512, 6 + rnd() * 20, 14 + rnd() * 58);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.5, 2.5);
  tex.anisotropy = aniso;
  return tex;
}

function createGarageFloorTexture(aniso = 8) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#60666d';
  ctx.fillRect(0, 0, 1024, 1024);

  const rnd = seededRng(44217);
  // Natural cement trowel clouds & fine sand aggregate mottling
  for (let i = 0; i < 1400; i++) {
    const shade = 74 + Math.floor(rnd() * 48);
    ctx.fillStyle = `rgba(${shade}, ${shade + 1}, ${shade + 3}, ${0.07 + rnd() * 0.14})`;
    ctx.fillRect(rnd() * 1024, rnd() * 1024, 6 + rnd() * 42, 6 + rnd() * 42);
  }
  // Fine aggregate grit speckles
  for (let i = 0; i < 3200; i++) {
    const shade = rnd() > 0.5 ? 42 : 138;
    ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, ${0.08 + rnd() * 0.10})`;
    ctx.fillRect(rnd() * 1024, rnd() * 1024, 2, 2);
  }

  // Saw-cut concrete expansion joints (256px grid) + corner hairline cracks
  for (let k = 256; k < 1024; k += 256) {
    ctx.strokeStyle = 'rgba(22, 25, 30, 0.72)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k, 1024); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, k); ctx.lineTo(1024, k); ctx.stroke();
    ctx.strokeStyle = 'rgba(180, 186, 194, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(k + 3, 0); ctx.lineTo(k + 3, 1024); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, k + 3); ctx.lineTo(1024, k + 3); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(20, 22, 26, 0.45)';
  ctx.lineWidth = 1.6;
  for (let cIdx = 0; cIdx < 16; cIdx++) {
    let px = 80 + rnd() * 860;
    let py = 80 + rnd() * 860;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let seg = 0; seg < 6; seg++) {
      px += (rnd() - 0.5) * 46;
      py += (rnd() - 0.5) * 46;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Subtle weathered tire scuff tracks driving in from entrance (bottom +Z -> center)
  for (const tx of [380, 644]) {
    const trk = ctx.createLinearGradient(0, 980, 0, 290);
    trk.addColorStop(0, 'rgba(22, 24, 28, 0.34)');
    trk.addColorStop(0.55, 'rgba(22, 24, 28, 0.22)');
    trk.addColorStop(1, 'rgba(22, 24, 28, 0)');
    ctx.fillStyle = trk;
    ctx.fillRect(tx - 26, 290, 52, 690);
  }
  // Single dark rubber scooter track down center aisle
  const centerTrack = ctx.createLinearGradient(0, 1000, 0, 320);
  centerTrack.addColorStop(0, 'rgba(18, 20, 24, 0.36)');
  centerTrack.addColorStop(1, 'rgba(18, 20, 24, 0)');
  ctx.fillStyle = centerTrack;
  ctx.fillRect(496, 320, 32, 680);

  // Realistic used engine-oil stains & grease drips near bay center (slightly glossy via invertRough!)
  for (let i = 0; i < 24; i++) {
    const ox = 290 + rnd() * 444;
    const oy = 250 + rnd() * 520;
    const r = 14 + rnd() * 46;
    const g = ctx.createRadialGradient(ox, oy, 2, ox, oy, r);
    g.addColorStop(0, `rgba(11, 13, 16, ${0.42 + rnd() * 0.26})`);
    g.addColorStop(0.55, 'rgba(26, 22, 16, 0.22)');
    g.addColorStop(1, 'rgba(18, 20, 24, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(ox, oy, r, 0, Math.PI * 2); ctx.fill();
  }

  // Worn faded yellow-amber painted service bay corner brackets (realistic industrial stencil, not neon!)
  ctx.strokeStyle = 'rgba(202, 138, 4, 0.78)';
  ctx.lineWidth = 10;
  const x0 = 216, x1 = 808, y0 = 190, y1 = 860, arm = 92;
  const corners = [
    [[x0, y0 + arm], [x0, y0], [x0 + arm, y0]],
    [[x1 - arm, y0], [x1, y0], [x1, y0 + arm]],
    [[x0, y1 - arm], [x0, y1], [x0 + arm, y1]],
    [[x1 - arm, y1], [x1, y1], [x1, y1 - arm]],
  ];
  for (const pts of corners) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.stroke();
  }
  // Scuff chips over painted bay brackets
  for (let i = 0; i < 95; i++) {
    ctx.fillStyle = 'rgba(92, 97, 104, 0.65)';
    ctx.fillRect(x0 - 8 + rnd() * (x1 - x0 + 16), y0 - 8 + rnd() * (y1 - y0 + 16), 3 + rnd() * 9, 3 + rnd() * 9);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createApronConcreteTexture(aniso = 8) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6c7178';
  ctx.fillRect(0, 0, 512, 512);
  const rnd = seededRng(71299);
  for (let i = 0; i < 750; i++) {
    const shade = 82 + Math.floor(rnd() * 52);
    ctx.fillStyle = `rgba(${shade}, ${shade + 1}, ${shade}, ${0.08 + rnd() * 0.14})`;
    ctx.fillRect(rnd() * 512, rnd() * 512, 5 + rnd() * 26, 4 + rnd() * 20);
  }
  // Broom drag lines + dusty tire marks
  ctx.fillStyle = 'rgba(40, 38, 34, 0.12)';
  for (let y = 0; y < 512; y += 6) {
    ctx.fillRect(0, y, 512, 1.5);
  }
  ctx.fillStyle = 'rgba(138, 122, 98, 0.18)';
  ctx.fillRect(0, 0, 512, 42);
  ctx.fillRect(0, 466, 512, 46);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = aniso;
  return tex;
}

function createExteriorBrickTexture(aniso = 8) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  // Mortar bed
  ctx.fillStyle = '#8b8378';
  ctx.fillRect(0, 0, 512, 512);

  const rnd = seededRng(55213);
  const rows = 20;
  const cols = 8;
  const bh = 512 / rows;
  const bw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const bx = col * bw + offset;
      const by = r * bh;
      const tone = rnd();
      const cr = Math.floor((tone > 0.72 ? 122 : 148) + (rnd() - 0.5) * 26);
      const cg = Math.floor((tone > 0.72 ? 56 : 68) + (rnd() - 0.5) * 18);
      const cb = Math.floor((tone > 0.72 ? 42 : 50) + (rnd() - 0.5) * 14);
      ctx.fillStyle = `rgb(${cr}, ${cg}, ${cb})`;
      ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
      // Brick face pitting
      for (let p = 0; p < 8; p++) {
        ctx.fillStyle = rnd() > 0.5 ? 'rgba(24,16,12,0.16)' : 'rgba(225,180,150,0.10)';
        ctx.fillRect(bx + 4 + rnd() * (bw - 10), by + 4 + rnd() * (bh - 10), 2 + rnd() * 5, 2 + rnd() * 3);
      }
    }
  }
  // Monsoon damp & moss rising patina near plinth
  const damp = ctx.createLinearGradient(0, 512, 0, 355);
  damp.addColorStop(0, 'rgba(26, 36, 24, 0.62)');
  damp.addColorStop(0.55, 'rgba(34, 42, 30, 0.28)');
  damp.addColorStop(1, 'rgba(34, 42, 30, 0)');
  ctx.fillStyle = damp;
  ctx.fillRect(0, 355, 512, 157);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.8);
  tex.anisotropy = aniso;
  return tex;
}

function createInteriorWallTexture(aniso = 8) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  // Upper aged lime plaster
  ctx.fillStyle = '#d3ccc0';
  ctx.fillRect(0, 0, 1024, 512);

  const rnd = seededRng(77319);
  // Subtle plaster trowel texture & damp streaks
  for (let i = 0; i < 650; i++) {
    const lum = 186 + Math.floor(rnd() * 38);
    ctx.fillStyle = `rgba(${lum}, ${lum - 4}, ${lum - 10}, ${0.06 + rnd() * 0.12})`;
    ctx.fillRect(rnd() * 1024, rnd() * 320, 8 + rnd() * 56, 8 + rnd() * 36);
  }
  // Rainwater seepage stains dripping from ceiling eaves
  for (let x = 24; x < 1024; x += 64) {
    if (rnd() > 0.38) {
      const h = 45 + rnd() * 140;
      const w = 18 + rnd() * 44;
      const g = ctx.createLinearGradient(x, 0, x, h);
      g.addColorStop(0, 'rgba(62, 58, 48, 0.34)');
      g.addColorStop(1, 'rgba(62, 58, 48, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, w, h);
    }
  }
  // Organic irregular chipped-plaster patches revealing old kiln bricks & crumbling mortar (clear of posters & racks)
  const patches = [
    [122, 134, 62, 40, 11],
    [640, 122, 68, 42, 23],
  ];
  for (const [cx, cy, rx, ry, seedShift] of patches) {
    const pRng = seededRng(9100 + seedShift);
    const traceJagged = (grow = 0) => {
      ctx.beginPath();
      const steps = 18;
      for (let i = 0; i < steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        const rad = 0.68 + pRng() * 0.42;
        const px = cx + Math.cos(ang) * (rx * 0.52 * rad + grow);
        const py = cy + Math.sin(ang) * (ry * 0.52 * rad + grow);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };
    // Soft damp plaster halo + raised plaster tear lip
    ctx.save();
    traceJagged(7);
    ctx.fillStyle = 'rgba(72, 66, 58, 0.24)';
    ctx.fill();
    traceJagged(2);
    ctx.fillStyle = '#928a7d';
    ctx.fill();
    traceJagged(0);
    ctx.clip();
    // Exposed grey lime-cement mortar + weathered red clay bricks inside torn boundary
    ctx.fillStyle = '#756d61';
    ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
    const bRows = 5;
    const bH = (ry * 1.4) / bRows;
    const bW = 28;
    for (let r = 0; r < bRows; r++) {
      const off = (r % 2) * (bW * 0.5);
      for (let bx = cx - rx - bW; bx < cx + rx; bx += bW) {
        const cr = 124 + Math.floor(pRng() * 28);
        const cg = 50 + Math.floor(pRng() * 18);
        const cb = 36 + Math.floor(pRng() * 14);
        ctx.fillStyle = `rgb(${cr}, ${cg}, ${cb})`;
        ctx.fillRect(bx + off + 2, cy - ry * 0.7 + r * bH + 2, bW - 4, bH - 3.5);
      }
    }
    ctx.restore();
  }

  // Classic Bangladeshi oil-proof dark bottle-teal dado paint (lower 1.45m)
  ctx.fillStyle = '#1f3936';
  ctx.fillRect(0, 316, 1024, 196);
  // Crimson divider stripe & slight paint drips
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(0, 306, 1024, 12);
  ctx.fillStyle = 'rgba(24, 24, 22, 0.25)';
  ctx.fillRect(0, 318, 1024, 4);

  // Scuffed grease smears, black palm/tool marks & floor splash grit along dado
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = `rgba(12, 16, 18, ${0.06 + rnd() * 0.14})`;
    ctx.fillRect(rnd() * 1024, 316 + rnd() * 194, 4 + rnd() * 28, 4 + rnd() * 24);
  }
  const bottomDirt = ctx.createLinearGradient(0, 512, 0, 445);
  bottomDirt.addColorStop(0, 'rgba(18, 18, 16, 0.62)');
  bottomDirt.addColorStop(1, 'rgba(18, 18, 16, 0)');
  ctx.fillStyle = bottomDirt;
  ctx.fillRect(0, 445, 1024, 67);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = aniso;
  return tex;
}

function createPierPlasterTexture(aniso = 8) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c8c1b5';
  ctx.fillRect(0, 0, 512, 512);
  const rnd = seededRng(22341);
  for (let i = 0; i < 420; i++) {
    const shade = 155 + Math.floor(rnd() * 52);
    ctx.fillStyle = `rgba(${shade}, ${shade - 4}, ${shade - 9}, 0.14)`;
    ctx.fillRect(rnd() * 512, rnd() * 512, 5 + rnd() * 24, 5 + rnd() * 24);
  }
  // Diagonal yellow/black bumper hazard chevrons near lower half (gate pier safety mark)
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 320, 512, 130);
  ctx.clip();
  ctx.fillStyle = '#ca8a04';
  ctx.fillRect(0, 320, 512, 130);
  ctx.fillStyle = '#18181b';
  for (let sx = -180; sx < 680; sx += 72) {
    ctx.beginPath();
    ctx.moveTo(sx, 450);
    ctx.lineTo(sx + 36, 450);
    ctx.lineTo(sx + 106, 320);
    ctx.lineTo(sx + 70, 320);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Scratches & concrete plinth soot at base
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = 'rgba(130, 126, 118, 0.35)';
    ctx.fillRect(rnd() * 512, 320 + rnd() * 130, 4 + rnd() * 16, 4 + rnd() * 12);
  }
  ctx.fillStyle = 'rgba(32, 34, 30, 0.55)';
  ctx.fillRect(0, 450, 512, 62);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createRollingShutterTexture(aniso = 8) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#535e6b';
  ctx.fillRect(0, 0, 512, 512);
  const rnd = seededRng(61239);
  for (let y = 0; y < 512; y += 24) {
    const grad = ctx.createLinearGradient(0, y, 0, y + 24);
    grad.addColorStop(0.0, '#2a3038');
    grad.addColorStop(0.25, '#687584');
    grad.addColorStop(0.55, '#8190a1');
    grad.addColorStop(0.85, '#47505b');
    grad.addColorStop(1.0, '#1e242b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, 512, 24);
  }
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(120, 58, 24, 0.14)' : 'rgba(28, 32, 36, 0.15)';
    ctx.fillRect(rnd() * 512, rnd() * 512, 12 + rnd() * 48, 3 + rnd() * 10);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.5, 1.2);
  tex.anisotropy = aniso;
  return tex;
}

function createGarageSignboardTexture(aniso = 8) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 1024, 256);
  bg.addColorStop(0, '#06261f');
  bg.addColorStop(0.5, '#0b3a2e');
  bg.addColorStop(1, '#052019');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle canvas/flex banner weave & sun weathering gradient
  const rnd = seededRng(88411);
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = `rgba(255, 255, 255, ${0.015 + rnd() * 0.025})`;
    ctx.fillRect(rnd() * 1024, rnd() * 256, 20 + rnd() * 70, 2 + rnd() * 5);
  }

  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 1004, 236);

  // Top crimson ribbon
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(22, 18, 980, 42);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ সকাল ৮টা - রাত ১১টা · প্রোঃ মোঃ করিম মিস্ত্রী · টুটপাড়া, খুলনা · মোবাঃ ০১৭১১-XXXXXX ★', 512, 46);

  // Main Bengali Workshop Name
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('ভাই ভাই অটোমোবাইলস অ্যান্ড বাইক কেয়ার', 512, 114);

  // Services bar
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('BHAI BHAI GARAGE  •  ইঞ্জিন ওভারহল  •  ডেন্টিং পেইন্টিং  •  টিউবলেস ও মডিফিকেশন', 512, 160);

  // Car & Bike Only Policy Strip
  ctx.fillStyle = '#064e3b';
  ctx.fillRect(46, 184, 932, 44);
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 2;
  ctx.strokeRect(46, 184, 932, 44);
  ctx.fillStyle = '#ecfdf5';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText('এখানে শুধুমাত্র প্রাইভেট কার ও মোটরসাইকেল মেরামত ও মডিফাই করা হয় (NO BUS / TRUCK / RICKSHAW)', 512, 213);

  // Corner metal grommet rings
  ctx.fillStyle = '#94a3b8';
  for (let gx = 28; gx <= 996; gx += 193) {
    for (const gy of [22, 234]) {
      ctx.beginPath(); ctx.arc(gx, gy, 4, 0, Math.PI * 2); ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createWallChartTexture(variant = 'rates', aniso = 8) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d');
  if (variant === 'rates') {
    ctx.fillStyle = '#f8f5ec';
    ctx.fillRect(0, 0, 512, 384);
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 368);
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(16, 16, 480, 62);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('সার্ভিসিং ও মডিফিকেশন তালিকা', 256, 56);
    ctx.textAlign = 'left';
    const items = [
      ['১. ফুল ইঞ্জিন টিউনিং ও ওভারহল', '৳ ১,৫০০ - ৪,৫০০'],
      ['২. অরিজিনাল মবিল ও ফিল্টার চেঞ্জ', '৳ ৭৫০ - ১,৮০০'],
      ['৩. ডেন্টিং ও গ্লসি/ম্যাট পেইন্ট', '৳ ৩,৫০০ - ১৮,০০০'],
      ['৪. অ্যালয় রিম কালার ও ব্যালেন্সিং', '৳ ৮০০ - ২,৪০০'],
      ['৫. টিউবলেস পাংচার ও চেইন সেট', '৳ ১৫০ - ৬০০'],
      ['৬. এসি গ্যাস চার্জ ও ওয়্যারিং চেক', '৳ ১,২০০ - ২,৮০০'],
    ];
    items.forEach(([label, price], idx) => {
      const y = 118 + idx * 42;
      ctx.fillStyle = idx % 2 === 0 ? '#eef2ff' : '#ffffff';
      ctx.fillRect(24, y - 26, 464, 34);
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(label, 34, y - 3);
      ctx.fillStyle = '#b91c1c';
      ctx.fillText(price, 342, y - 3);
    });
  } else {
    // Classic Castrol / Lubricant & Genuine Parts wall sign
    ctx.fillStyle = '#14532d';
    ctx.fillRect(0, 0, 512, 384);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(16, 16, 480, 352);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(16, 16, 480, 96);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText('SYNTHETIC 20W-40', 256, 76);
    ctx.fillStyle = '#14532d';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('জেনুইন লুব্রিকেন্টস ও পার্টস', 256, 168);
    ctx.fillStyle = '#1f2937';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('PULSAR • HONDA • SUZUKI • TOYOTA • BMW', 256, 224);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(56, 260, 400, 74);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('ফ্রি ইঞ্জিন ডায়াগনস্টিক চেকআপ!', 256, 306);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createSidewalkStandeeTexture(aniso = 8) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 384);
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 12;
  ctx.strokeRect(8, 8, 240, 368);
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(16, 18, 224, 68);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('ভাই ভাই গ্যারেজ', 128, 62);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('টায়ার হাওয়া', 128, 134);
  ctx.fillText('টিউবলেস ও মবিল', 128, 174);
  ctx.fillStyle = '#1d4ed8';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('CAR & BIKE', 128, 232);
  ctx.fillText('MOD SHOP', 128, 266);
  ctx.fillStyle = '#166534';
  ctx.fillRect(28, 298, 200, 56);
  ctx.fillStyle = '#ecfdf5';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('ভিতরে আসুন →', 128, 333);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createOilDrumTexture(baseHex, bandHex, aniso = 8) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = bandHex;
  ctx.fillRect(0, 92, 512, 72);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MOTOR OIL · SAE 20W-40', 256, 136);
  // Subtle oil drips & seam grime
  const rnd = seededRng(baseHex.length * 1007);
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle = `rgba(12, 14, 16, ${0.12 + rnd() * 0.25})`;
    ctx.fillRect(rnd() * 512, rnd() * 256, 3 + rnd() * 8, 12 + rnd() * 48);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createPegboardTexture(aniso = 8) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2b323b';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#0f1318';
  for (let y = 12; y < 256; y += 16) {
    for (let x = 12; x < 512; x += 16) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 506, 250);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createDrainGrateTexture(aniso = 8) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3b424c';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#0c0f13';
  for (let x = 12; x < 246; x += 22) {
    ctx.fillRect(x, 14, 12, 106);
    ctx.fillRect(x, 136, 12, 106);
  }
  ctx.strokeStyle = '#525b68';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 246);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = aniso;
  return tex;
}

function createBayPadTexture(aniso = 8) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3a4149';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle industrial diamond tread pattern
  ctx.strokeStyle = '#525b66';
  ctx.lineWidth = 3;
  for (let y = 16; y < 512; y += 32) {
    for (let x = 16; x < 512; x += 32) {
      const rot = ((x + y) / 32) % 2 === 0 ? 0.65 : -0.65;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = '#59636e';
      ctx.fillRect(-7, -2, 14, 4);
      ctx.restore();
    }
  }
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 498, 498);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

/** Ensures geometry is ready for batched merging (non-indexed + pos/normal/uv attributes) */
function prepForBatch(geom, matrix) {
  const g = geom.index ? geom.toNonIndexed() : geom.clone();
  g.applyMatrix4(matrix);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const attr of Object.keys(g.attributes)) {
    if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
      g.deleteAttribute(attr);
    }
  }
  return g;
}

export function buildBangladeshiGarage(parent, options = {}) {
  const { renderer = null } = options;
  const aniso = renderer?.capabilities?.getMaxAnisotropy?.() || 8;

  const group = new THREE.Group();
  group.name = 'BangladeshiAutoBikeGarage';
  group.position.set(GARAGE_WORLD_POS.x, GARAGE_WORLD_POS.y, GARAGE_WORLD_POS.z);
  group.rotation.y = GARAGE_FACING_YAW; // Local +Z = street-facing front (+X world)
  parent.add(group);

  // Textures & derived PBR normal/roughness maps
  const tinTex = createCorrugatedTinTexture(aniso);
  const floorTex = createGarageFloorTexture(aniso);
  const apronTex = createApronConcreteTexture(aniso);
  const brickTex = createExteriorBrickTexture(aniso);
  const wallIntTex = createInteriorWallTexture(aniso);
  const pierTex = createPierPlasterTexture(aniso);
  const shutterTex = createRollingShutterTexture(aniso);
  const signTex = createGarageSignboardTexture(aniso);
  const rateChartTex = createWallChartTexture('rates', aniso);
  const partsChartTex = createWallChartTexture('parts', aniso);
  const standeeTex = createSidewalkStandeeTexture(aniso);
  const drumBlueTex = createOilDrumTexture('#1d4ed8', '#eab308', aniso);
  const drumRedTex = createOilDrumTexture('#991b1b', '#f8fafc', aniso);
  const pegboardTex = createPegboardTexture(aniso);
  const grateTex = createDrainGrateTexture(aniso);
  const bayPadTex = createBayPadTexture(aniso);

  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.86, metalness: 0.05, envMapIntensity: 0.72 });
  attachDerivedPBRMaps(floorMat, floorTex, { size: 512, strength: 2.0, roughBase: 0.86, roughSpread: 0.34, invertRough: true, normalScale: 0.68 });

  const apronMat = new THREE.MeshStandardMaterial({ map: apronTex, roughness: 0.90, metalness: 0.03, envMapIntensity: 0.45 });
  attachDerivedPBRMaps(apronMat, apronTex, { size: 256, strength: 2.1, roughBase: 0.90, roughSpread: 0.16, normalScale: 0.72 });

  const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.90, metalness: 0.02, envMapIntensity: 0.48 });
  attachDerivedPBRMaps(brickMat, brickTex, { size: 512, strength: 3.1, roughBase: 0.90, roughSpread: 0.18, normalScale: 0.95 });

  const wallIntMat = new THREE.MeshStandardMaterial({ map: wallIntTex, roughness: 0.85, metalness: 0.04, envMapIntensity: 0.65 });
  attachDerivedPBRMaps(wallIntMat, wallIntTex, { size: 512, strength: 2.2, roughBase: 0.84, roughSpread: 0.24, normalScale: 0.82 });

  const pierMat = new THREE.MeshStandardMaterial({ map: pierTex, roughness: 0.84, metalness: 0.04, envMapIntensity: 0.62 });
  attachDerivedPBRMaps(pierMat, pierTex, { size: 256, strength: 2.0, roughBase: 0.84, roughSpread: 0.20, normalScale: 0.72 });

  const tinMat = new THREE.MeshStandardMaterial({ map: tinTex, roughness: 0.56, metalness: 0.36, envMapIntensity: 0.72, side: THREE.DoubleSide });
  attachDerivedPBRMaps(tinMat, tinTex, { size: 512, strength: 3.2, roughBase: 0.56, roughSpread: 0.24, normalScale: 0.95 });

  // Solid underside galvanized sheet liner prevents any bright-sky reflection stripes from showing underneath the tin roof
  const roofUnderMat = new THREE.MeshStandardMaterial({ color: 0x2f3842, roughness: 0.72, metalness: 0.32, envMapIntensity: 0.35 });

  // Opaque milky-white backlit polycarbonate skylight panel (zero alpha-sorting sky cracks!)
  const skylightMat = new THREE.MeshStandardMaterial({
    color: 0xe6f2f8,
    emissive: 0xcbe4f2,
    emissiveIntensity: 0.42,
    roughness: 0.36,
    metalness: 0.04,
  });

  const shutterMat = new THREE.MeshStandardMaterial({ map: shutterTex, roughness: 0.42, metalness: 0.64, envMapIntensity: 1.0 });
  attachDerivedPBRMaps(shutterMat, shutterTex, { size: 256, strength: 3.1, roughBase: 0.42, roughSpread: 0.24, normalScale: 1.08 });

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.44, metalness: 0.76, envMapIntensity: 0.95 });
  const galvMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.82, envMapIntensity: 1.15 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.14, metalness: 0.94, envMapIntensity: 1.45 });
  const liftRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.34, metalness: 0.48, envMapIntensity: 0.9 });
  const safetyYellowMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55, metalness: 0.12 });
  const pvcMat = new THREE.MeshStandardMaterial({ color: 0xc2c8c4, roughness: 0.42, metalness: 0.05 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.88, metalness: 0.03 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.86, envMapIntensity: 1.25 });
  const woodBenchMat = new THREE.MeshStandardMaterial({ color: 0x5c3d22, roughness: 0.82, metalness: 0.02 });
  const oxyGreenMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.38, metalness: 0.55, envMapIntensity: 0.85 });
  const acetMaroonMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.38, metalness: 0.55, envMapIntensity: 0.85 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a024, roughness: 0.26, metalness: 0.88, envMapIntensity: 1.25 });
  const hoseOrangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.56, metalness: 0.06 });
  const hoseGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.58, metalness: 0.04 });
  const bucketBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.05 });
  const whitePaintMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72, metalness: 0.04 });
  const concretePlinthMat = new THREE.MeshStandardMaterial({ color: 0x3b3d38, roughness: 0.92, metalness: 0.02 });
  const louverGlassMat = new THREE.MeshPhysicalMaterial({ color: 0x334155, roughness: 0.16, metalness: 0.15, clearcoat: 0.85, envMapIntensity: 1.2 });

  const drumBlueMat = new THREE.MeshStandardMaterial({ map: drumBlueTex, roughness: 0.44, metalness: 0.46, envMapIntensity: 0.85 });
  const drumRedMat = new THREE.MeshStandardMaterial({ map: drumRedTex, roughness: 0.44, metalness: 0.46, envMapIntensity: 0.85 });
  const pegboardMat = new THREE.MeshStandardMaterial({ map: pegboardTex, roughness: 0.58, metalness: 0.55 });
  const grateMat = new THREE.MeshStandardMaterial({ map: grateTex, roughness: 0.52, metalness: 0.72, envMapIntensity: 0.9 });
  attachDerivedPBRMaps(grateMat, grateTex, { size: 256, strength: 3.4, roughBase: 0.52, normalScale: 1.1 });

  const bayPadMat = new THREE.MeshStandardMaterial({
    map: bayPadTex,
    roughness: 0.56,
    metalness: 0.54,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  attachDerivedPBRMaps(bayPadMat, bayPadTex, { size: 256, strength: 2.2, roughBase: 0.56, normalScale: 0.8 });

  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissive: 0xffffff,
    emissiveMap: signTex,
    emissiveIntensity: 0.18,
    roughness: 0.42,
    metalness: 0.06,
  });
  const rateChartMat = new THREE.MeshStandardMaterial({ map: rateChartTex, roughness: 0.48, metalness: 0.04 });
  const partsChartMat = new THREE.MeshStandardMaterial({ map: partsChartTex, roughness: 0.48, metalness: 0.04 });
  const standeeMat = new THREE.MeshStandardMaterial({ map: standeeTex, roughness: 0.46, metalness: 0.08 });
  const tubeBulbMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe0f2fe, emissiveIntensity: 1.55, roughness: 0.15 });
  const floodBulbMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfde68a, emissiveIntensity: 1.65, roughness: 0.15 });

  // Batch buckets (static geometry merged per material -> ~20 draw calls instead of 180!)
  const batches = new Map();
  const shadowCasters = new Set([brickMat, pierMat, tinMat, steelMat, liftRedMat, shutterMat, drumBlueMat, drumRedMat, oxyGreenMat, acetMaroonMat, whitePaintMat, rubberMat]);
  const shadowReceivers = new Set([floorMat, apronMat, brickMat, wallIntMat, pierMat, tinMat, shutterMat, grateMat, bayPadMat, woodBenchMat]);

  const tmpObj = new THREE.Object3D();
  function addPart(geom, mat, pos, rot = null, scale = null) {
    tmpObj.position.set(pos[0], pos[1], pos[2]);
    if (rot) tmpObj.rotation.set(rot[0], rot[1], rot[2]);
    else tmpObj.rotation.set(0, 0, 0);
    if (scale) tmpObj.scale.set(scale[0], scale[1], scale[2]);
    else tmpObj.scale.set(1, 1, 1);
    tmpObj.updateMatrix();
    const baked = prepForBatch(geom, tmpObj.matrix);
    geom.dispose();
    let list = batches.get(mat);
    if (!list) {
      list = [];
      batches.set(mat, list);
    }
    list.push(baked);
  }
  const addBox = (size, mat, pos, rot = null) => addPart(new THREE.BoxGeometry(size[0], size[1], size[2]), mat, pos, rot);
  const addCyl = (rt, rb, h, seg, mat, pos, rot = null) => addPart(new THREE.CylinderGeometry(rt, rb, h, seg), mat, pos, rot);

  // Dimensions (Local coords: +Z front street entrance, X width [-5.3..+5.3], Z depth [-4.4..+4.4])
  const W = 10.6;
  const D = 8.8;
  const wallH = 3.9;

  // 1. Concrete workshop slab (top at y = +0.003 flush with street ground!) + exterior concrete driveway apron
  addBox([W, 0.14, D], floorMat, [0, -0.067, 0]);
  addBox([9.8, 0.10, 4.9], apronMat, [0, -0.048, D * 0.5 + 2.45]);

  // Roadside Concrete Culvert Bridge over Khulna West Drain & Brick Footpath (local lz = 9.3..11.8 -> world x = 59.8..62.3)
  addBox([8.4, 0.08, 2.2], apronMat, [0, 0.022, 10.4]);
  // Sloped concrete entry ramp (apron lz=8.4..9.3) & street ramp (lz=11.5..12.1)
  addBox([8.4, 0.06, 0.95], apronMat, [0, -0.002, 8.95], [-0.065, 0, 0]);
  addBox([8.4, 0.06, 0.72], apronMat, [0, -0.006, 11.78], [0.085, 0, 0]);
  // Galvanized Slotted Storm Drain Grate embedded across driveway culvert threshold
  addBox([7.6, 0.02, 0.42], grateMat, [0, 0.056, 11.15]);

  // Flush diamond-plate steel inspection pad at center service zone (y = +0.005)
  addBox([2.35, 0.006, 3.65], bayPadMat, [0, 0.002, 1.05]);

  // 2. Two-layer Realistic Walls: Exterior Kiln Brick + Damp Plinth + Interior Oil-Dado Plaster
  // Back wall (lz = -D*0.5 = -4.4)
  addBox([W + 0.36, wallH, 0.18], brickMat, [0, wallH * 0.5, -D * 0.5 - 0.09]);
  addBox([W - 0.12, wallH - 0.04, 0.12], wallIntMat, [0, wallH * 0.5, -D * 0.5 + 0.06]);
  addBox([W + 0.48, 0.44, 0.36], concretePlinthMat, [0, 0.22, -D * 0.5]);

  // Left & Right side walls + masonry exterior buttress pilasters + louvered cross-ventilation windows
  for (const sx of [-1, 1]) {
    addBox([0.18, wallH, D + 0.12], brickMat, [sx * (W * 0.5 + 0.09), wallH * 0.5, 0]);
    addBox([0.12, wallH - 0.04, D - 0.14], wallIntMat, [sx * (W * 0.5 - 0.06), wallH * 0.5, 0]);
    addBox([0.36, 0.44, D + 0.22], concretePlinthMat, [sx * (W * 0.5), 0.22, 0]);
    for (const pz of [-D * 0.49, 0, D * 0.49]) {
      addBox([0.36, wallH + 0.06, 0.40], brickMat, [sx * (W * 0.5 + 0.08), wallH * 0.5, pz]);
      addBox([0.42, 0.14, 0.46], concretePlinthMat, [sx * (W * 0.5 + 0.08), wallH + 0.05, pz]);
    }
    // High ventilated steel-barred industrial windows
    for (const wz of [-1.85, 1.85]) {
      addBox([0.32, 0.68, 1.48], louverGlassMat, [sx * W * 0.5, 2.75, wz]);
      addBox([0.36, 0.06, 1.56], concretePlinthMat, [sx * W * 0.5, 3.12, wz]);
      addBox([0.36, 0.06, 1.56], concretePlinthMat, [sx * W * 0.5, 2.38, wz]);
      for (const bx of [-0.52, -0.18, 0.18, 0.52]) {
        addBox([0.35, 0.68, 0.03], steelMat, [sx * W * 0.5, 2.75, wz + bx]);
      }
    }

    // Front concrete piers flanking wide 7.5m drive bay
    const px = sx * (W * 0.5 - 0.78);
    addBox([1.58, wallH, 0.44], pierMat, [px, wallH * 0.5, D * 0.5]);
    addBox([1.68, 0.14, 0.54], concretePlinthMat, [px, 0.07, D * 0.5]);
    addBox([1.68, 0.16, 0.52], concretePlinthMat, [px, wallH - 0.06, D * 0.5]);

    // Vertical galvanized rolling shutter side U-tracks bolted onto inner pier edges
    addBox([0.08, wallH - 0.55, 0.12], galvMat, [sx * 3.74, (wallH - 0.55) * 0.5, D * 0.5 - 0.05]);
  }

  // Front top RCC lintel beam + rolled steel shutter housing hood & retracted corrugated slats
  addBox([W + 0.24, 0.28, 0.46], concretePlinthMat, [0, wallH - 0.12, D * 0.5]);
  addBox([7.55, 0.54, 0.44], steelMat, [0, wallH - 0.42, D * 0.5 + 0.04]);
  addBox([7.46, 0.42, 0.10], shutterMat, [0, wallH - 0.58, D * 0.5 + 0.22]);
  // Exposed bottom lock bar of open rolling shutter + hanging pull handles
  addBox([7.48, 0.06, 0.12], steelMat, [0, wallH - 0.80, D * 0.5 + 0.22]);
  for (const hx of [-2.4, 2.4]) {
    addBox([0.14, 0.08, 0.06], galvMat, [hx, wallH - 0.84, D * 0.5 + 0.28]);
  }

  // 3. Pitched Corrugated Tin Roof (ঢেউটিন) + Seamless Underside Liner + Daylight Skylight + Steel Trusses
  const roofTilt = -0.078; // +Z high over entrance awning (~4.52m), -Z slopes cleanly to rear rain gutter (~3.62m)
  // Left & Right Tin Roof Wings + continuous side fascia beams sealing any side wall sky gap
  addBox([4.15, 0.045, D + 2.45], tinMat, [-3.82, wallH + 0.18, 0.72], [roofTilt, 0, 0]);
  addBox([4.15, 0.045, D + 2.45], tinMat, [3.82, wallH + 0.18, 0.72], [roofTilt, 0, 0]);
  addBox([4.12, 0.026, D + 2.40], roofUnderMat, [-3.82, wallH + 0.145, 0.72], [roofTilt, 0, 0]);
  addBox([4.12, 0.026, D + 2.40], roofUnderMat, [3.82, wallH + 0.145, 0.72], [roofTilt, 0, 0]);
  for (const sx of [-1, 1]) {
    // Seals triangular gap between flat side brick walls (3.9m) and rising front roof eaves (4.35m)
    addBox([0.32, 0.48, D + 0.18], concretePlinthMat, [sx * (W * 0.5), wallH - 0.06, 0], [roofTilt, 0, 0]);
  }
  // Center Tin Roof front & rear strips (continuous flush front edge z = +6.34) + Opaque Satin Polycarbonate Skylight
  addBox([3.52, 0.045, 3.68], tinMat, [0, wallH + 0.49, 4.50], [roofTilt, 0, 0]);
  addBox([3.50, 0.026, 3.64], roofUnderMat, [0, wallH + 0.455, 4.50], [roofTilt, 0, 0]);
  addBox([3.52, 0.045, 4.22], tinMat, [0, wallH - 0.11, -2.79], [roofTilt, 0, 0]);
  addBox([3.50, 0.026, 4.18], roofUnderMat, [0, wallH - 0.145, -2.79], [roofTilt, 0, 0]);
  addBox([3.48, 0.042, 3.82], skylightMat, [0, wallH + 0.185, 0.76], [roofTilt, 0, 0]);
  // Front & side galvanized eave drip flashing
  addBox([W + 1.35, 0.10, 0.07], galvMat, [0, wallH + 0.61, D * 0.5 + 1.94], [roofTilt, 0, 0]);

  // Exposed Welded MS Steel Trusses & Purlins (visible looking upward in 3/4 & side showroom!)
  for (const tz of [-3.6, -0.45, 2.75]) {
    const trussRoofY = wallH + 0.12 - (tz - 0.72) * roofTilt;
    // Bottom horizontal truss chord + top pitched chord + vertical/diagonal V-struts
    addBox([W - 0.15, 0.08, 0.08], steelMat, [0, wallH - 0.30, tz]);
    addBox([W - 0.15, 0.08, 0.08], steelMat, [0, trussRoofY - 0.06, tz]);
    for (let tx = -4.5; tx <= 4.5; tx += 1.5) {
      const spanH = Math.max(0.24, (trussRoofY - 0.06) - (wallH - 0.30));
      addBox([0.05, spanH, 0.05], steelMat, [tx, wallH - 0.30 + spanH * 0.5, tz]);
      if (tx < 4.4) {
        addBox([0.04, Math.hypot(1.5, spanH), 0.04], steelMat, [tx + 0.75, wallH - 0.30 + spanH * 0.5, tz], [0, 0, Math.atan2(1.5, spanH)]);
      }
    }
  }
  // Longitudinal Z-Purlins running front-to-back beneath the CI tin sheets
  for (const px of [-4.6, -2.4, -1.7, 1.7, 2.4, 4.6]) {
    addBox([0.06, 0.08, D + 2.25], steelMat, [px, wallH + 0.11, 0.70], [roofTilt, 0, 0]);
  }
  // Diagonal cantilever verandah awning brackets anchored to front piers
  for (const sx of [-4.15, -1.9, 1.9, 4.15]) {
    addBox([0.08, 0.08, 1.88], steelMat, [sx, wallH + 0.44, D * 0.5 + 0.92], [roofTilt, 0, 0]);
    if (Math.abs(sx) > 3.5) {
      addBox([0.06, 0.06, 1.48], steelMat, [sx, wallH - 0.02, D * 0.5 + 0.62], [-0.62, 0, 0]);
    }
  }
  // Rear rainwater PVC eaves gutter & vertical downpipe strapped cleanly to left rear corner
  addBox([W + 1.1, 0.12, 0.14], pvcMat, [0, wallH - 0.28, -D * 0.5 - 0.54]);
  addCyl(0.055, 0.055, wallH - 0.25, 10, pvcMat, [-W * 0.5 - 0.22, (wallH - 0.25) * 0.5, -D * 0.5 - 0.24]);
  // North-East corner electric weatherhead riser conduit (anchors Khulna utility drop wire cleanly!)
  addCyl(0.036, 0.036, wallH + 0.65, 8, galvMat, [4.60, (wallH + 0.65) * 0.5, D * 0.5 - 0.05]);
  addCyl(0.06, 0.04, 0.10, 8, steelMat, [4.60, wallH + 0.65, D * 0.5 - 0.05]);

  // 4. Illuminated Steel-Truss Roadside Signboard elevated cleanly clear above front awning + 4 Sign Floods
  const signY = wallH + 1.56; // Bottom at 4.61m -> clears 4.52m tin eaves completely!
  const signZ = D * 0.5 + 1.62;
  addBox([7.85, 1.70, 0.10], steelMat, [0, signY, signZ]);
  addBox([7.58, 1.48, 0.04], signMat, [0, signY, signZ + 0.05]);
  for (const sx of [-3.3, -1.1, 1.1, 3.3]) {
    addBox([0.06, 0.92, 0.06], steelMat, [sx, signY - 0.85, signZ]);
    addBox([0.05, 0.05, 1.15], steelMat, [sx, signY + 0.52, signZ - 0.45], [-0.46, 0, 0]);
    // Gooseneck flood lamp hood aiming down at banner
    addBox([0.04, 0.04, 0.42], steelMat, [sx, signY + 0.92, signZ + 0.22], [0.25, 0, 0]);
    addBox([0.18, 0.08, 0.14], steelMat, [sx, signY + 0.86, signZ + 0.42], [0.45, 0, 0]);
    addBox([0.14, 0.03, 0.10], floodBulbMat, [sx, signY + 0.83, signZ + 0.41], [0.45, 0, 0]);
  }

  // Suspended Industrial Workshop LED Tube Battens inside Showroom
  for (const [lx, lz] of [[-2.35, 1.0], [0, 1.2], [2.35, 1.0], [0.3, -2.5]]) {
    const hangY = 3.55;
    addCyl(0.012, 0.012, 0.42, 6, steelMat, [lx - 0.55, hangY + 0.21, lz]);
    addCyl(0.012, 0.012, 0.42, 6, steelMat, [lx + 0.55, hangY + 0.21, lz]);
    addBox([1.56, 0.06, 0.16], galvMat, [lx, hangY + 0.02, lz]);
    addBox([1.48, 0.04, 0.11], tubeBulbMat, [lx, hangY - 0.02, lz]);
  }

  // 5. Realistic Clear-Floor 2-Post Hydraulic Car/Bike Lift (lx = ±2.35, 4.45m clear span, flat clean floor!)
  const liftZ = -0.50;
  for (const sx of [-1, 1]) {
    const px = sx * 2.35;
    // Heavy base plate + anchor bolts + safety yellow protective column sleeve
    addBox([0.48, 0.035, 0.48], steelMat, [px, 0.0175, liftZ]);
    addBox([0.26, 3.66, 0.28], liftRedMat, [px, 1.84, liftZ]);
    addBox([0.28, 0.72, 0.30], safetyYellowMat, [px, 0.92, liftZ]);
    // Inner hydraulic chrome piston & steel lift carriage (tucked low)
    addCyl(0.045, 0.045, 1.8, 10, chromeMat, [px - sx * 0.06, 1.35, liftZ]);
    addBox([0.30, 0.54, 0.34], steelMat, [px - sx * 0.04, 0.48, liftZ]);
    // Hinged swing arms & rubber pads folded cleanly outward along walls (never blocking cars/bikes!)
    for (const az of [-0.55, 0.55]) {
      addBox([0.10, 0.07, 0.68], liftRedMat, [px + sx * 0.06, 0.14, liftZ + az], [0, sx * (az < 0 ? -0.18 : 0.18), 0]);
      addCyl(0.065, 0.065, 0.05, 10, rubberMat, [px + sx * 0.10, 0.19, liftZ + az * 1.45]);
    }
  }
  // High overhead equalizer crossbar (y = 3.68m -> completely clear above vehicles & showroom camera cy<=3.30!)
  addBox([4.96, 0.14, 0.22], liftRedMat, [0, 3.68, liftZ]);
  // Hydraulic power-pack motor + white fluid tank + control panel on left lift column
  addCyl(0.11, 0.11, 0.32, 10, steelMat, [-2.52, 1.62, liftZ + 0.12]);
  addCyl(0.10, 0.10, 0.36, 10, whitePaintMat, [-2.52, 1.26, liftZ + 0.12]);
  addBox([0.16, 0.24, 0.16], safetyYellowMat, [-2.22, 1.38, liftZ + 0.18]);

  // 6. Mechanic's Detailed Workbench + Pegboard + Tools + Wall Charts (lx = 0.55, lz = -3.92)
  const benchX = 0.55;
  const benchZ = -3.92;
  // Angle-iron frame & lower storage shelf + scarred wood/steel tabletop
  for (const lx of [-1.28, 1.28]) {
    for (const lz of [-0.32, 0.32]) {
      addBox([0.05, 0.84, 0.05], steelMat, [benchX + lx, 0.42, benchZ + lz]);
    }
  }
  addBox([2.64, 0.04, 0.68], steelMat, [benchX, 0.22, benchZ]);
  addBox([2.72, 0.06, 0.76], woodBenchMat, [benchX, 0.86, benchZ]);
  addBox([2.74, 0.065, 0.03], galvMat, [benchX, 0.86, benchZ + 0.38]);
  // Spare car battery + brake discs on lower bench shelf
  addBox([0.30, 0.22, 0.19], rubberMat, [benchX - 0.72, 0.35, benchZ]);
  addCyl(0.015, 0.015, 0.04, 8, liftRedMat, [benchX - 0.80, 0.47, benchZ + 0.04]);
  addCyl(0.15, 0.15, 0.03, 14, galvMat, [benchX + 0.55, 0.26, benchZ]);
  addCyl(0.14, 0.14, 0.03, 14, galvMat, [benchX + 0.55, 0.29, benchZ]);
  // Heavy Cast-Iron Bench Vise + Bench Grinder + Open Red Toolbox + Rag + Teacup on Benchtop
  addBox([0.18, 0.14, 0.24], steelMat, [benchX - 1.02, 0.96, benchZ + 0.20]);
  addCyl(0.014, 0.014, 0.22, 8, chromeMat, [benchX - 1.02, 0.95, benchZ + 0.35], [0, 0, 1.25]);
  addCyl(0.08, 0.08, 0.22, 10, liftRedMat, [benchX + 0.96, 1.01, benchZ - 0.05], [0, 0, Math.PI * 0.5]);
  addCyl(0.09, 0.09, 0.03, 12, whitePaintMat, [benchX + 0.80, 1.01, benchZ - 0.05], [0, 0, Math.PI * 0.5]);
  addCyl(0.09, 0.09, 0.03, 12, whitePaintMat, [benchX + 1.12, 1.01, benchZ - 0.05], [0, 0, Math.PI * 0.5]);
  addBox([0.44, 0.18, 0.22], liftRedMat, [benchX - 0.12, 0.98, benchZ - 0.08]);
  addCyl(0.04, 0.034, 0.09, 10, whitePaintMat, [benchX + 0.34, 0.935, benchZ + 0.14]); // Mechanic teacup!

  // Galvanized Pegboard & Hanging 3D Chrome Wrenches / Screwdrivers / Mallet (lz = -4.27)
  addBox([2.55, 1.02, 0.03], pegboardMat, [benchX, 1.64, -4.27]);
  for (let sIdx = 0; sIdx < 5; sIdx++) {
    const spLen = 0.18 + sIdx * 0.045;
    const spX = benchX - 0.95 + sIdx * 0.14;
    addBox([0.025, spLen, 0.015], chromeMat, [spX, 1.88 - spLen * 0.5, -4.24]);
    addCyl(0.024, 0.024, 0.015, 8, chromeMat, [spX, 1.90, -4.24], [Math.PI * 0.5, 0, 0]);
  }
  for (let dIdx = 0; dIdx < 3; dIdx++) {
    const dx = benchX + 0.15 + dIdx * 0.12;
    addCyl(0.018, 0.014, 0.10, 8, dIdx % 2 === 0 ? liftRedMat : safetyYellowMat, [dx, 1.86, -4.24]);
    addCyl(0.005, 0.005, 0.16, 6, chromeMat, [dx, 1.73, -4.24]);
  }
  // Rubber mallet + T-wrench
  addBox([0.11, 0.07, 0.07], rubberMat, [benchX + 0.78, 1.88, -4.23]);
  addCyl(0.014, 0.014, 0.30, 8, woodBenchMat, [benchX + 0.78, 1.70, -4.23]);

  // Laminated Bangladeshi Service Rate Chart & Synthetic Oil Wall Posters on Back Wall
  addBox([1.36, 0.96, 0.03], rateChartMat, [3.15, 1.95, -4.27]);
  addBox([1.28, 0.90, 0.03], partsChartMat, [-2.55, 2.02, -4.27]);

  // 7. 6-Drawer Rolling Mechanic Tool Chest (lx = -1.75, lz = -3.86)
  const chestX = -1.75;
  const chestZ = -3.86;
  addBox([1.06, 0.96, 0.56], liftRedMat, [chestX, 0.58, chestZ]);
  for (let r = 0; r < 5; r++) {
    addBox([0.96, 0.03, 0.03], chromeMat, [chestX, 0.25 + r * 0.16, chestZ + 0.29]);
  }
  for (const cx of [-0.42, 0.42]) {
    for (const cz of [-0.20, 0.20]) {
      addCyl(0.05, 0.05, 0.05, 10, rubberMat, [chestX + cx, 0.05, chestZ + cz], [0, 0, Math.PI * 0.5]);
    }
  }
  // Spray lubricant cans on top of chest
  for (const [sx, sm] of [[-0.25, safetyYellowMat], [-0.12, drumBlueMat], [0.18, drumRedMat]]) {
    addCyl(0.035, 0.035, 0.18, 10, sm, [chestX + sx, 1.15, chestZ + 0.05]);
  }

  // 8. Wall Main Electric Breaker Box + Conduit Pipes
  addBox([0.42, 0.56, 0.14], galvMat, [-3.65, 1.85, -4.23]);
  addCyl(0.014, 0.014, 1.8, 6, steelMat, [-3.65, 2.95, -4.26]);

  // 9. Ribbed 200L Lubricant Drums + Hand Rotary Pump + Drain Pan (Left Back Corner)
  const drumSpecs = [
    [-4.45, -3.55, drumBlueMat, true],
    [-3.72, -3.62, drumRedMat, false],
    [-4.50, -2.75, drumBlueMat, false],
  ];
  for (const [dx, dz, dMat, hasPump] of drumSpecs) {
    addCyl(0.29, 0.29, 0.90, 18, dMat, [dx, 0.45, dz]);
    for (const ry of [0.30, 0.60, 0.89]) {
      addCyl(0.305, 0.305, 0.03, 18, steelMat, [dx, ry, dz]);
    }
    if (hasPump) {
      addCyl(0.02, 0.02, 0.55, 8, galvMat, [dx + 0.08, 1.16, dz]);
      addBox([0.24, 0.03, 0.03], galvMat, [dx + 0.18, 1.38, dz], [0, 0, -0.35]);
    }
  }
  // Black oil drain catch pan beside lift
  addBox([0.56, 0.08, 0.44], rubberMat, [-3.10, 0.04, -2.25]);

  // 10. Oxy-Acetylene Welding Gas Cylinder Trolley (Left Wall lz = -1.35)
  const wX = -4.55;
  const wZ = -1.35;
  addBox([0.52, 0.04, 0.62], liftRedMat, [wX, 0.10, wZ]);
  addBox([0.05, 1.05, 0.05], steelMat, [wX - 0.16, 0.62, wZ - 0.26]);
  addCyl(0.11, 0.11, 1.28, 14, oxyGreenMat, [wX + 0.06, 0.76, wZ - 0.12]);
  addCyl(0.13, 0.13, 1.06, 14, acetMaroonMat, [wX + 0.06, 0.65, wZ + 0.14]);
  addCyl(0.05, 0.04, 0.12, 10, brassMat, [wX + 0.06, 1.44, wZ - 0.12]);
  addCyl(0.05, 0.04, 0.12, 10, brassMat, [wX + 0.06, 1.22, wZ + 0.14]);
  addCyl(0.11, 0.11, 0.06, 12, rubberMat, [wX - 0.24, 0.11, wZ - 0.28], [0, 0, Math.PI * 0.5]);
  addCyl(0.11, 0.11, 0.06, 12, rubberMat, [wX - 0.24, 0.11, wZ + 0.28], [0, 0, Math.PI * 0.5]);

  // 11. Horizontal V-Twin Belt-Driven Air Compressor + Orange Coiled Hose (Right Back Corner)
  const cX = 4.18;
  const cZ = -3.35;
  addCyl(0.22, 0.22, 0.88, 16, liftRedMat, [cX, 0.34, cZ], [Math.PI * 0.5, 0, 0]);
  addPart(new THREE.SphereGeometry(0.22, 12, 10), liftRedMat, [cX, 0.34, cZ - 0.44]);
  addPart(new THREE.SphereGeometry(0.22, 12, 10), liftRedMat, [cX, 0.34, cZ + 0.44]);
  addBox([0.36, 0.14, 0.64], steelMat, [cX, 0.10, cZ]);
  addBox([0.30, 0.24, 0.34], steelMat, [cX, 0.64, cZ]);
  addCyl(0.16, 0.16, 0.05, 14, galvMat, [cX - 0.18, 0.64, cZ], [0, 0, Math.PI * 0.5]);
  // Orange coiled pneumatic air hose hung on right wall
  for (let h = 0; h < 4; h++) {
    addPart(new THREE.TorusGeometry(0.22, 0.022, 8, 18), hoseOrangeMat, [5.10, 1.38, -2.55 + h * 0.05], [0, Math.PI * 0.5, 0]);
  }

  // 12. Wall Tire Rack + Multi-Spoke Alloy Rim Wheels (Right Wall) + Low-Profile Hydraulic Floor Jack
  addBox([0.52, 0.05, 2.35], liftRedMat, [4.88, 1.48, 0.45]);
  addBox([0.52, 0.05, 2.35], liftRedMat, [4.88, 2.15, 0.45]);
  for (let i = 0; i < 4; i++) {
    const ty = i < 2 ? 1.80 : 2.47;
    const tz = i % 2 === 0 ? -0.10 : 0.95;
    addPart(new THREE.TorusGeometry(0.26, 0.11, 10, 20), rubberMat, [4.82, ty, tz], [0, Math.PI * 0.5, 0]);
    // Open-spoke alloy wheel rim: dark recessed barrel + outer lip ring + 5 radial spokes + center hub cap
    addCyl(0.155, 0.155, 0.08, 14, steelMat, [4.82, ty, tz], [0, 0, Math.PI * 0.5]);
    addPart(new THREE.TorusGeometry(0.155, 0.018, 8, 18), rimMat, [4.75, ty, tz], [0, Math.PI * 0.5, 0]);
    for (let sp = 0; sp < 5; sp++) {
      const ang = (sp * Math.PI * 2) / 5;
      addBox([0.024, 0.30, 0.028], rimMat, [4.76, ty, tz], [ang, 0, 0]);
    }
    addCyl(0.045, 0.045, 0.16, 10, chromeMat, [4.80, ty, tz], [0, 0, Math.PI * 0.5]);
  }
  // Low-profile red hydraulic floor jack near right wall
  addBox([0.28, 0.09, 0.68], liftRedMat, [3.65, 0.055, -1.65]);
  addCyl(0.016, 0.016, 0.92, 8, chromeMat, [3.65, 0.48, -1.96], [-0.45, 0, 0]);

  // Red fire extinguisher mounted on inner left gate pier
  addCyl(0.08, 0.08, 0.52, 12, liftRedMat, [-3.64, 1.32, 4.18]);
  addCyl(0.02, 0.02, 0.08, 8, brassMat, [-3.64, 1.62, 4.18]);

  // 13. Authentic Exterior Forecourt Details (placed cleanly on sides of entrance apron clear of 7.5m drive bay!)
  // Left Pier Front: Stacked used painted rubber tyres + Metal A-frame roadside sign board
  addPart(new THREE.TorusGeometry(0.32, 0.12, 10, 20), rubberMat, [-4.72, 0.12, 5.15], [Math.PI * 0.5, 0, 0]);
  addPart(new THREE.TorusGeometry(0.30, 0.11, 10, 20), whitePaintMat, [-4.72, 0.34, 5.12], [Math.PI * 0.5, 0, 0]);
  addPart(new THREE.TorusGeometry(0.28, 0.10, 10, 20), liftRedMat, [-4.68, 0.54, 5.18], [Math.PI * 0.5, 0, 0]);
  // Yellow-Red Double-Sided Sidewalk A-Frame Standee ("টায়ার হাওয়া · CAR & BIKE MOD SHOP")
  addBox([0.66, 0.98, 0.04], steelMat, [-4.65, 0.49, 6.25], [0.16, 0.35, 0]);
  addBox([0.66, 0.98, 0.04], steelMat, [-4.53, 0.49, 6.52], [-0.16, 0.35, 0]);
  addBox([0.58, 0.86, 0.05], standeeMat, [-4.52, 0.51, 6.54], [-0.16, 0.35, 0]);

  // Right Pier Front: Plastic wash bucket, low mechanic stool, coiled green water hose & yellow bollards
  addCyl(0.19, 0.14, 0.34, 12, bucketBlueMat, [4.62, 0.17, 5.15]);
  addCyl(0.18, 0.18, 0.04, 12, galvMat, [4.45, 0.32, 5.85]); // Low workshop stool
  for (const sx of [-0.10, 0.10]) {
    for (const sz of [-0.10, 0.10]) {
      addCyl(0.015, 0.015, 0.32, 6, steelMat, [4.45 + sx, 0.16, 5.85 + sz]);
    }
  }
  for (let cIdx = 0; cIdx < 3; cIdx++) {
    addPart(new THREE.TorusGeometry(0.18, 0.02, 8, 16), hoseGreenMat, [4.65, 0.85, 4.65 + cIdx * 0.04], [0, 0, 0]);
  }
  // Yellow/Black Steel Pipe Corner Bollards flanking the culvert driveway edges
  for (const bx of [-4.22, 4.22]) {
    addCyl(0.065, 0.075, 0.82, 10, safetyYellowMat, [bx, 0.41, 8.95]);
    addCyl(0.072, 0.072, 0.14, 10, rubberMat, [bx, 0.68, 8.95]);
  }

  // Merge all static batches into single draw-call meshes per material!
  const envReflectiveMats = [];
  for (const [mat, geos] of batches.entries()) {
    if (!geos.length) continue;
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = shadowCasters.has(mat);
    mesh.receiveShadow = shadowReceivers.has(mat);
    group.add(mesh);
    if (mat.isMeshStandardMaterial && (mat.envMapIntensity || 0) > 0) {
      envReflectiveMats.push(mat);
    }
  }

  // Rotating Industrial Ceiling Fan hanging cleanly at y = 3.55 above rear workbench (clear of vehicles & camera!)
  const ceilingFan = new THREE.Group();
  ceilingFan.position.set(0.35, 3.55, -2.55);
  const fanRod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.35, 8), steelMat);
  fanRod.position.y = 0.18;
  const fanMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.09, 14), whitePaintMat);
  ceilingFan.add(fanRod, fanMotor);
  for (let b = 0; b < 3; b++) {
    const bladeWrap = new THREE.Group();
    bladeWrap.rotation.y = (b * Math.PI * 2) / 3;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.015, 0.13), whitePaintMat);
    blade.position.x = 0.34;
    blade.rotation.x = 0.16;
    bladeWrap.add(blade);
    ceilingFan.add(bladeWrap);
  }
  group.add(ceilingFan);

  // Subtle recessed Corner Bay LED Beacons (replaces flat arcade triangle ring!)
  const bayLedMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (const [bx, bz] of [[-1.12, -0.72], [1.12, -0.72], [-1.12, 2.82], [1.12, 2.82]]) {
    const pad = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.12, 16), bayLedMat);
    pad.rotation.x = -Math.PI * 0.5;
    pad.position.set(bx, 0.008, bz);
    group.add(pad);
  }
  const bayGuideMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const bayGuideRing = new THREE.Mesh(new THREE.RingGeometry(1.42, 1.48, 48), bayGuideMat);
  bayGuideRing.rotation.x = -Math.PI * 0.5;
  bayGuideRing.position.set(0, 0.007, 1.05);
  group.add(bayGuideRing);

  // Distance-Culled Real Interior Showroom PointLights (zero GPU cost anywhere else in Khulna!)
  const bayKeyLight = new THREE.PointLight(0xfff8f2, 0, 18.0, 1.55);
  bayKeyLight.position.set(0, 3.24, 1.85);
  group.add(bayKeyLight);

  const benchLight = new THREE.PointLight(0xdbeafe, 0, 12.5, 1.8);
  benchLight.position.set(0.3, 2.95, -2.55);
  group.add(benchLight);

  const bayWorldCenter = new THREE.Vector3(GARAGE_WORLD_POS.x, 0, GARAGE_WORLD_POS.z);

  // World-space solid wall & major equipment collision AABBs [minX, maxX, minZ, maxZ, maxY]
  const colliders = [];
  function addLocalBoxCollider(lxMin, lxMax, lzMin, lzMax, maxY = wallH) {
    const corners = [
      [lxMin, lzMin], [lxMax, lzMin], [lxMax, lzMax], [lxMin, lzMax],
    ].map(([lx, lz]) => [
      GARAGE_WORLD_POS.x + lz,
      GARAGE_WORLD_POS.z - lx,
    ]);
    const xs = corners.map((c) => c[0]);
    const zs = corners.map((c) => c[1]);
    colliders.push([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), maxY]);
  }
  addLocalBoxCollider(-W * 0.5 - 0.24, W * 0.5 + 0.24, -D * 0.5 - 0.24, -D * 0.5 + 0.24); // Back wall
  addLocalBoxCollider(-W * 0.5 - 0.24, -W * 0.5 + 0.24, -D * 0.5, D * 0.5); // Left wall
  addLocalBoxCollider(W * 0.5 - 0.24, W * 0.5 + 0.24, -D * 0.5, D * 0.5);   // Right wall
  addLocalBoxCollider(-W * 0.5, -W * 0.5 + 1.56, D * 0.5 - 0.26, D * 0.5 + 0.26); // Left front pier
  addLocalBoxCollider(W * 0.5 - 1.56, W * 0.5, D * 0.5 - 0.26, D * 0.5 + 0.26);   // Right front pier
  addLocalBoxCollider(-2.35, 1.98, -4.35, -3.45, 1.4); // Rear workbench & tool chest
  addLocalBoxCollider(-5.20, -3.45, -4.25, -0.95, 1.6); // Left corner oil drums & welding cart
  addLocalBoxCollider(3.60, 5.15, -4.25, -2.75, 1.4);   // Right corner air compressor

  function applyCollisions(pos, radius = 0.45, footY = 0) {
    if (footY > wallH + 0.5) return false;
    let hit = false;
    for (let i = 0; i < colliders.length; i++) {
      const [minX, maxX, minZ, maxZ] = colliders[i];
      if (pos.x + radius > minX && pos.x - radius < maxX && pos.z + radius > minZ && pos.z - radius < maxZ) {
        const dL = (pos.x + radius) - minX;
        const dR = maxX - (pos.x - radius);
        const dT = (pos.z + radius) - minZ;
        const dB = maxZ - (pos.z - radius);
        const m = Math.min(dL, dR, dT, dB);
        if (m === dL) pos.x = minX - radius;
        else if (m === dR) pos.x = maxX + radius;
        else if (m === dT) pos.z = minZ - radius;
        else pos.z = maxZ + radius;
        hit = true;
      }
    }
    return hit;
  }

  function isNearBay(pos, maxDist = 5.4) {
    if (!pos) return false;
    const dx = pos.x - bayWorldCenter.x;
    const dz = pos.z - bayWorldCenter.z;
    return (dx * dx + dz * dz) <= maxDist * maxDist;
  }

  let curNightFactor = 0.0;
  function setNightFactor(nf = 0.0) {
    curNightFactor = THREE.MathUtils.clamp(nf, 0, 1);
    signMat.emissiveIntensity = 0.16 + curNightFactor * 0.85;
    tubeBulbMat.emissiveIntensity = 1.25 + curNightFactor * 1.45;
    floodBulbMat.emissiveIntensity = 0.85 + curNightFactor * 1.85;
  }

  function setEnvironmentMap(envTex) {
    for (const mat of envReflectiveMats) {
      if (mat.envMap !== envTex) {
        mat.envMap = envTex;
        mat.needsUpdate = true;
      }
    }
  }

  function update(timeSec = 0, allowed = true, cameraPos = null, inShowroom = false) {
    let distSq = 0;
    if (cameraPos) {
      const dx = cameraPos.x - bayWorldCenter.x;
      const dz = cameraPos.z - bayWorldCenter.z;
      distSq = dx * dx + dz * dz;
    }
    const wantVis = !cameraPos || inShowroom || distSq <= 240 * 240;
    if (group.visible !== wantVis) group.visible = wantVis;
    if (!wantVis) {
      if (bayKeyLight.visible) bayKeyLight.visible = false;
      if (benchLight.visible) benchLight.visible = false;
      return;
    }

    ceilingFan.rotation.y = timeSec * 4.2;
    const pulse = 0.45 + 0.35 * Math.sin(timeSec * 3.4);
    bayLedMat.color.setHex(allowed ? 0x22c55e : 0xef4444);
    bayLedMat.opacity = inShowroom ? 0.0 : (0.48 + pulse * 0.38);
    bayGuideRing.visible = !inShowroom;
    bayGuideMat.color.setHex(allowed ? 0x22c55e : 0xef4444);
    bayGuideMat.opacity = 0.24 + pulse * 0.20;

    if (!cameraPos || distSq < 46 * 46 || inShowroom) {
      if (!bayKeyLight.visible) bayKeyLight.visible = true;
      if (!benchLight.visible) benchLight.visible = true;
      const atten = cameraPos ? THREE.MathUtils.clamp(1.0 - (Math.sqrt(distSq) - 18) / 28, 0.25, 1.0) : 1.0;
      const boost = inShowroom ? 1.28 : (0.92 + curNightFactor * 0.48);
      bayKeyLight.intensity = 10.5 * boost * atten;
      benchLight.intensity = 7.2 * boost * atten;
    } else {
      bayKeyLight.intensity = 0;
      benchLight.intensity = 0;
      if (bayKeyLight.visible) bayKeyLight.visible = false;
      if (benchLight.visible) benchLight.visible = false;
    }
  }

  // Synthesized Bangladeshi Mechanic SFX (impact wrench, paint mist, upgrade chime)
  let sfxCtx = null;
  function ensureSfxCtx() {
    if (sfxCtx) return sfxCtx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    sfxCtx = new AC();
    if (sfxCtx.state === 'suspended') sfxCtx.resume().catch(() => {});
    return sfxCtx;
  }

  function playRepairSfx() {
    try {
      const ctx = ensureSfxCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      for (let i = 0; i < 4; i++) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(190 + (i % 2) * 35, now + i * 0.08);
        g.gain.setValueAtTime(0.08, now + i * 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.065);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + i * 0.08);
        osc.stop(now + i * 0.08 + 0.07);
      }
    } catch {}
  }

  function playPaintSfx() {
    try {
      const ctx = ensureSfxCtx();
      if (!ctx) return;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.28), ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 3400;
      const g = ctx.createGain();
      g.gain.value = 0.14;
      src.connect(filt).connect(g).connect(ctx.destination);
      src.start();
    } catch {}
  }

  function playUpgradeSfx() {
    try {
      const ctx = ensureSfxCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.055);
        g.gain.setValueAtTime(0.09, now + i * 0.055);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.18);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.19);
      });
    } catch {}
  }

  return {
    group,
    bayWorldCenter,
    bayHeading: GARAGE_FACING_YAW,
    isNearBay,
    applyCollisions,
    setEnvironmentMap,
    setNightFactor,
    update,
    playRepairSfx,
    playPaintSfx,
    playUpgradeSfx,
  };
}
