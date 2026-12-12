import worldData from './data/khulna-world-data.json';
import { worldXZToLatLon } from './khulna-geo.js';

export function createKhulnaMapUI({ onWarpToLandmark, onOpenChange, onSyncSettings, onResumeGame }) {
  const miniCanvas = document.querySelector('#khulna-minimap');
  const fullCanvas = document.querySelector('#city-map-canvas');
  const mapModal = document.querySelector('#city-map-modal');
  const mapList = document.querySelector('#city-landmark-list');
  const mapCloseBtn = document.querySelector('#close-city-map');
  const resumeGameBtn = document.querySelector('#pause-resume-game-btn');
  const myLocBtn = document.querySelector('#map-my-location-btn');
  const clearGpsBtn = document.querySelector('#map-clear-gps-btn');
  const pauseMenuTitle = document.querySelector('#pause-menu-title');
  const tabButtons = Array.from(document.querySelectorAll('[data-pause-tab]'));
  const tabPanels = Array.from(document.querySelectorAll('[data-pause-panel]'));
  const gpsReadout = document.querySelector('#gps-readout');

  const TAB_TITLES = {
    map: 'CITY MAP & GPS NAVIGATION',
    graphics: 'GRAPHICS & DISPLAY SETTINGS',
    settings: 'GAMEPLAY & CAMERA SETTINGS',
    game: 'QUICK ACTIONS, STUDIO & EMOTES',
    controls: 'KEYBOARD & MOUSE CONTROLS',
  };
  let activeTab = 'map';
  let partnerInfo = null;

  function setPartnerInfo(info) {
    partnerInfo = info || null;
  }

  function setActiveTab(nextTab = 'map') {
    activeTab = TAB_TITLES[nextTab] ? nextTab : 'map';
    for (const btn of tabButtons) {
      const match = btn.dataset.pauseTab === activeTab;
      btn.classList.toggle('active', match);
      btn.setAttribute('aria-selected', match ? 'true' : 'false');
    }
    for (const panel of tabPanels) {
      panel.classList.toggle('hidden', panel.dataset.pausePanel !== activeTab);
    }
    if (pauseMenuTitle) {
      pauseMenuTitle.textContent = TAB_TITLES[activeTab];
    }
    if (myLocBtn) {
      myLocBtn.classList.toggle('hidden', activeTab !== 'map');
    }
    if (activeTab === 'map' && isOpen) {
      renderFullMap(lastPlayerPos, lastPlayerYaw);
    } else if (isOpen) {
      onSyncSettings?.();
    }
  }

  for (const btn of tabButtons) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      setActiveTab(btn.dataset.pauseTab);
    });
  }

  const miniCtx = miniCanvas ? miniCanvas.getContext('2d') : null;
  const fullCtx = fullCanvas ? fullCanvas.getContext('2d') : null;
  const [minX, maxX, minZ, maxZ] = worldData.meta.bounds;

  const visibleLandmarks = [
    {
      id: 'rupsha_bridge',
      n: '🌉 Khan Jahan Ali (Rupsha) Bridge · রূপসা সেতু',
      bn: 'খান জাহান আলী (রূপসা) সেতু · টোল প্লাজা ও নদী ভিউ',
      c: 'hero',
      x: 1320.0,
      z: 758.0,
      spawnX: 1110.0,
      spawnZ: 758.0,
      lookX: 1395.0,
      lookZ: 758.0,
    },
    {
      id: 'east_rupsha_village',
      n: '🌾 East Rupsha Village · পূর্ব রূপসা টিনের পাড়া',
      bn: 'নদীর ওপারে গ্রামাঞ্চল · টিনের ঘর, চায়ের দোকান ও মেঠো পথ',
      c: 'hero',
      x: 1920.0,
      z: 758.0,
      spawnX: 1835.0,
      spawnZ: 758.0,
      lookX: 1960.0,
      lookZ: 758.0,
    },
    {
      id: 'khulna_judge_court',
      n: '⚖️ Khulna Judge Court · জজ কোর্ট',
      bn: 'খুলনা জেলা ও দায়রা জজ আদালত (কে.ডি. ঘোষ রোড)',
      c: 'hero',
      isJudgeCourt: true,
      x: 188.0,
      z: -676.0,
      spawnX: 144.5,
      spawnZ: -676.0,
      lookX: 188.0,
      lookZ: -676.0,
    },
    ...worldData.landmarks
      .filter((lm) => lm.id !== 'taltola_ward23')
      .map((lm) => {
        if (lm.id === 'pti_more') {
          return { ...lm, c: 'hero', isPti: true, n: 'PTI More · Ahsan Ahmed Rd', bn: 'PTI More · Ahsan Ahmed Rd' };
        }
        if (lm.id === 'satrasta_more') {
          return {
            ...lm,
            c: 'hero',
            n: '🌳 Satrasta More (7 Rasta More) · সাতরাস্তা মোড়',
            bn: 'সাতরাস্তা মোড় · কালো বটগাছ ভাস্কর্য ও কেডিএ এভিনিউ',
            x: -920.0,
            z: -292.0,
            spawnX: -898.0,
            spawnZ: -292.0,
            lookX: -920.0,
            lookZ: -292.0,
          };
        }
        if (lm.id === 'khulna_university') {
          return {
            ...lm,
            c: 'hero',
            isKu: true,
            n: '🎓 Khulna University · খুলনা বিশ্ববিদ্যালয়',
            bn: 'খুলনা বিশ্ববিদ্যালয় · শহীদ মীর মুগ্ধ তোরণ, অদম্য বাংলা ও একাডেমিক ভবন',
          };
        }
        if (lm.id === 'circuit_house') {
          return {
            ...lm,
            c: 'hero',
            n: '🏛️ Khulna Circuit House · সার্কিট হাউজ',
            bn: 'খুলনা সার্কিট হাউজ (কে.ডি. ঘোষ রোড · মেইন গেট)',
            x: 115.5,
            z: -677.5,
            spawnX: 144.2,
            spawnZ: -684.0,
            lookX: 133.5,
            lookZ: -684.5,
          };
        }
        return lm;
      }),
    {
      id: 'circuit_house_maidan',
      n: '🏟️ Circuit House Maidan · সার্কিট হাউজ ময়দান',
      bn: 'খুলনা সার্কিট হাউজ ময়দান (৩৬ আপার যশোর রোড · মেইন গেট)',
      c: 'hero',
      x: 40.0,
      z: -595.0,
      spawnX: 40.0,
      spawnZ: -520.2,
      lookX: 40.0,
      lookZ: -548.0,
    },
    {
      id: 'zilla_school_back_road',
      n: '🛣️ K.D. Ghos Rd (Zilla School Back Road) · জিলা স্কুলের পিছনের রাস্তা',
      bn: 'কে.ডি. ঘোষ রোড · লাল ভবনের পিছনের রাস্তা, ডিসি বাংলো ও লেক',
      c: 'hero',
      x: 416.0,
      z: -656.0,
      spawnX: 382.0,
      spawnZ: -659.6,
      lookX: 440.0,
      lookZ: -654.8,
    },
    {
      id: 'town_mosque',
      n: '🕌 Town Jaam-E-Mosque · টাউন জামে মসজিদ',
      bn: 'খুলনা টাউন জামে মসজিদ · কে.ডি. ঘোষ রোড (মিনার, ওযুখানা ও ২-তলা নামাজ ঘর)',
      c: 'mosque',
      x: 306.5,
      z: -711.0,
      spawnX: 283.76,
      spawnZ: -674.87,
      lookX: 293.47,
      lookZ: -697.72,
    },
    {
      id: 'police_line_road',
      n: '🚔 Police Line Road · পুলিশ লাইন রোড ও জেলা পুলিশ লাইনস্',
      bn: 'পুলিশ লাইন রোড (আপার যশোর রোড × পুলিশ লাইন রোড · খুলনা জেলা পুলিশ লাইনস্)',
      c: 'hero',
      x: 353.0,
      z: -480.0,
      spawnX: 353.6,
      spawnZ: -522.4,
      lookX: 352.4,
      lookZ: -468.0,
    },
    {
      id: 'police_lines_gate',
      n: '🚔 District Police Lines Gate · খুলনা জেলা পুলিশ লাইনস্ মেইন গেট',
      bn: 'পুলিশ লাইনস্ মেইন গেট, প্যারেড গ্রাউন্ড, মসজিদ, হাসপাতাল ও পুকুর',
      c: 'hero',
      x: 280.0,
      z: -460.0,
      spawnX: 268.0,
      spawnZ: -521.4,
      lookX: 268.0,
      lookZ: -488.0,
    },
    {
      id: 'ispahani_house',
      n: '🏛️ Ispahani House & Sales Center · ইস্পাহানি হাউস',
      bn: 'ইস্পাহানি হাউস (২৮ লোয়ার যশোর রোড · ওয়ারকেবল ইন্টেরিয়র, গেট ও ইস্পাহানি বিক্রয় কেন্দ্র)',
      c: 'hero',
      x: 192.0,
      z: -495.0,
      spawnX: 186.5,
      spawnZ: -518.6,
      lookX: 189.0,
      lookZ: -498.0,
    },
    {
      id: 'city_inn',
      n: '🏨 Hotel City Inn Ltd. · হোটেল সিটি ইন (Shib Bari)',
      bn: 'হোটেল সিটি ইন লিমিটেড (বি-১ মজিদ সরণি · ১০-তলা লবি, রেস্টুরেন্ট, রুম, লিফট ও ৮ম তলা রুফটপ সুইমিং পুল)',
      c: 'hero',
      x: -885.8,
      z: -673.73,
      spawnX: -908.96,
      spawnZ: -692.17,
      lookX: -891.63,
      lookZ: -679.42,
    },
    {
      id: 'mohila_alia_madrasah',
      n: '🕌 Khulna Mohila Alia Madrasah · সবুরুন নেসা মহিলা ফাজিল মাদ্রাসা',
      bn: 'খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা / সবুরুন নেসা মহিলা ফাজিল মাদ্রাসা (স্থাপিত ১৯৮৬ · ২০ সাউথ সেন্ট্রাল রোড)',
      c: 'hero',
      x: 196.0,
      z: -314.0,
      spawnX: 192.9,
      spawnZ: -286.6,
      lookX: 194.2,
      lookZ: -312.0,
    },
    {
      id: 'khulna_model_mosque',
      n: 'Khulna District Model Mosque',
      bn: 'খুলনা জেলা মডেল মসজিদ (আলিয়া মাদ্রাসা ক্যাম্পাস)',
      c: 'mosque',
      x: 154.0,
      z: 156.0,
      spawnX: 195.5,
      spawnZ: 166.0,
      lookX: 171.0,
      lookZ: 166.0,
    },
    {
      id: 'commerce_college',
      n: '🏛️ Azam Khan Govt. Commerce College · কমার্স কলেজ',
      bn: 'আযম খান সরকারি কমার্স কলেজ (স্থাপিত ১৯৫৩ · ৩ বাবু খান রোড)',
      c: 'hero',
      x: -120.0,
      z: -456.5,
      spawnX: -169.5,
      spawnZ: -456.5,
      lookX: -96.0,
      lookZ: -456.5,
    },
    {
      id: 'char_rasta_more',
      n: '🚦 Char Rasta More · চার রাস্তার মোড়',
      bn: 'চার রাস্তার মোড় (সাউথ সেন্ট্রাল রোড × বাবু খান রোড)',
      c: 'hero',
      x: -180.3,
      z: -388.5,
      spawnX: -165.0,
      spawnZ: -384.5,
      lookX: -180.3,
      lookZ: -388.5,
    },
    {
      id: 'pioneer_college',
      n: '🏫 Govt. Pioneer Women\'s College · পাইওনিয়ার কলেজ',
      bn: 'সরকারী পাইওনিয়ার মহিলা কলেজ, খুলনা (সাউথ সেন্ট্রাল রোড)',
      c: 'hero',
      x: -140.0,
      z: -362.0,
      spawnX: -136.8,
      spawnZ: -379.8,
      lookX: -139.0,
      lookZ: -368.0,
    },
    {
      id: 'bangla_garage',
      n: '🔧 Bhai Bhai Auto & Bike Garage · গ্যারেজ',
      bn: 'ভাই ভাই অটোমোবাইলস অ্যান্ড বাইক কেয়ার (মেরামত ও মডিফাই — শুধু কার/বাইক)',
      c: 'hero',
      isGarage: true,
      x: 50.5,
      z: 238.0,
      spawnX: 60.5,
      spawnZ: 238.0,
      lookX: 50.5,
      lookZ: 238.0,
    },
  ];
  const ptiIdx = visibleLandmarks.findIndex((lm) => lm.id === 'pti_more');
  if (ptiIdx > 1) {
    const [ptiLm] = visibleLandmarks.splice(ptiIdx, 1);
    visibleLandmarks.splice(1, 0, ptiLm);
  }

  let isOpen = false;
  let lastMiniDraw = 0;
  let pingUntil = 0;
  let lastPlayerPos = { x: 0, z: 0 };
  let lastPlayerYaw = 0;

  // GTA V-Style Yellow GPS Waypoint & Real Khulna Road Graph Shortest-Path Router
  let gpsWaypoint = null; // { x, z, label }
  let gpsRoutePts = [];   // [[x,z], ...]
  let gpsRouteDistM = 0;
  let lastRouteRecomputePos = { x: 1e9, z: 1e9 };

  const roadNodes = [];
  const roadAdj = [];
  const nodeGrid = new Map();
  const SNAP_CELL = 14;

  function getOrAddNode(x, z) {
    const gx = Math.round(x / SNAP_CELL);
    const gz = Math.round(z / SNAP_CELL);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = nodeGrid.get(`${gx + dx},${gz + dz}`);
        if (!list) continue;
        for (const id of list) {
          if (Math.hypot(roadNodes[id][0] - x, roadNodes[id][1] - z) < 12) return id;
        }
      }
    }
    const id = roadNodes.length;
    roadNodes.push([x, z]);
    roadAdj.push([]);
    const key = `${gx},${gz}`;
    if (!nodeGrid.has(key)) nodeGrid.set(key, []);
    nodeGrid.get(key).push(id);
    return id;
  }

  for (const r of [
    ...worldData.roads,
    { n: 'Haji Mohsin Road North', t: 1, p: [0, -337, -1.2, -396, -2.8, -458, -4, -517.5] },
    { n: 'Commerce College Campus Drive', t: 2, p: [-171, -456.5, -118, -456.5, -118, -515] },
  ]) {
    const pts = r.p;
    if (!pts || pts.length < 4) continue;
    let prev = getOrAddNode(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) {
      const x0 = pts[i - 2];
      const z0 = pts[i - 1];
      const x1 = pts[i];
      const z1 = pts[i + 1];
      const segLen = Math.hypot(x1 - x0, z1 - z0);
      // Subdivide long segments every ~22m so T-junctions & crossing roads always snap into the GPS graph!
      const steps = Math.max(1, Math.ceil(segLen / 22));
      for (let s = 1; s <= steps; s++) {
        const f = s / steps;
        const cur = getOrAddNode(x0 + (x1 - x0) * f, z0 + (z1 - z0) * f);
        if (cur !== prev) {
          const d = Math.hypot(roadNodes[cur][0] - roadNodes[prev][0], roadNodes[cur][1] - roadNodes[prev][1]);
          roadAdj[prev].push([cur, d]);
          roadAdj[cur].push([prev, d]);
          prev = cur;
        }
      }
    }
  }

  function findNearestRoadNode(x, z) {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < roadNodes.length; i++) {
      const d = (roadNodes[i][0] - x) ** 2 + (roadNodes[i][1] - z) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function computeGpsRoute(fromX, fromZ, toX, toZ) {
    const s = findNearestRoadNode(fromX, fromZ);
    const t = findNearestRoadNode(toX, toZ);
    if (s < 0 || t < 0) return [[fromX, fromZ], [toX, toZ]];
    const n = roadNodes.length;
    const dist = new Float64Array(n).fill(Infinity);
    const prev = new Int32Array(n).fill(-1);
    const visited = new Uint8Array(n);
    dist[s] = 0;
    const heap = [[0, s]];
    while (heap.length) {
      let bestIdx = 0;
      for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[bestIdx][0]) bestIdx = i;
      const [d, u] = heap[bestIdx];
      heap[bestIdx] = heap[heap.length - 1];
      heap.pop();
      if (visited[u]) continue;
      visited[u] = 1;
      if (u === t) break;
      for (const [v, w] of roadAdj[u]) {
        const nd = d + w;
        if (nd < dist[v]) {
          dist[v] = nd;
          prev[v] = u;
          heap.push([nd, v]);
        }
      }
    }
    const path = [[toX, toZ]];
    if (prev[t] !== -1 || s === t) {
      let cur = t;
      while (cur !== -1) {
        path.push(roadNodes[cur]);
        cur = prev[cur];
      }
    }
    path.push([fromX, fromZ]);
    path.reverse();
    return path;
  }

  function syncClearGpsButton() {
    if (!clearGpsBtn) return;
    clearGpsBtn.classList.toggle('hidden', !gpsWaypoint);
  }

  function updateGpsRouteIfNeeded(px, pz, force = false) {
    if (!gpsWaypoint) {
      syncClearGpsButton();
      return;
    }
    const directDist = Math.hypot(gpsWaypoint.x - px, gpsWaypoint.z - pz);
    if (directDist < 18) {
      gpsWaypoint = null;
      gpsRoutePts = [];
      gpsRouteDistM = 0;
      syncClearGpsButton();
      return;
    }
    if (!force && Math.hypot(px - lastRouteRecomputePos.x, pz - lastRouteRecomputePos.z) < 16) {
      gpsRouteDistM = Math.round(directDist);
      return;
    }
    lastRouteRecomputePos = { x: px, z: pz };
    gpsRoutePts = computeGpsRoute(px, pz, gpsWaypoint.x, gpsWaypoint.z);
    let total = 0;
    for (let i = 1; i < gpsRoutePts.length; i++) {
      total += Math.hypot(gpsRoutePts[i][0] - gpsRoutePts[i - 1][0], gpsRoutePts[i][1] - gpsRoutePts[i - 1][1]);
    }
    gpsRouteDistM = Math.round(total || directDist);
    syncClearGpsButton();
  }

  function setGpsWaypoint(x, z, label = 'GPS Waypoint') {
    gpsWaypoint = { x, z, label };
    updateGpsRouteIfNeeded(lastPlayerPos.x, lastPlayerPos.z, true);
    syncClearGpsButton();
    if (isOpen) renderFullMap(lastPlayerPos, lastPlayerYaw);
  }

  function clearGpsWaypoint() {
    gpsWaypoint = null;
    gpsRoutePts = [];
    gpsRouteDistM = 0;
    syncClearGpsButton();
    if (isOpen) renderFullMap(lastPlayerPos, lastPlayerYaw);
  }

  // Pre-render static vector base layer of full Khulna map offscreen for instant 120 FPS blitting!
  const baseW = 960;
  const baseH = 606;
  const baseLayer = document.createElement('canvas');
  baseLayer.width = baseW;
  baseLayer.height = baseH;
  const bCtx = baseLayer.getContext('2d');

  function worldToBasePx(x, z) {
    return [
      ((x - minX) / (maxX - minX)) * baseW,
      ((z - minZ) / (maxZ - minZ)) * baseH,
    ];
  }

  function basePxToWorld(px, py) {
    return {
      x: minX + (px / baseW) * (maxX - minX),
      z: minZ + (py / baseH) * (maxZ - minZ),
    };
  }

  function paintBaseLayer() {
    bCtx.fillStyle = '#18231e';
    bCtx.fillRect(0, 0, baseW, baseH);

    for (const g of worldData.greens) {
      bCtx.fillStyle = g.k === 'pitch' ? '#2c5a37' : '#22452b';
      bCtx.beginPath();
      for (let i = 0; i < g.p.length; i += 2) {
        const [px, py] = worldToBasePx(g.p[i], g.p[i + 1]);
        if (i === 0) bCtx.moveTo(px, py);
        else bCtx.lineTo(px, py);
      }
      bCtx.closePath();
      bCtx.fill();
    }

    for (const w of worldData.waters) {
      bCtx.fillStyle = w.k === 'river' ? '#1c4d63' : '#235e78';
      bCtx.beginPath();
      for (let i = 0; i < w.p.length; i += 2) {
        const [px, py] = worldToBasePx(w.p[i], w.p[i + 1]);
        if (i === 0) bCtx.moveTo(px, py);
        else bCtx.lineTo(px, py);
      }
      bCtx.closePath();
      bCtx.fill();
    }

    for (const r of [
    ...worldData.roads,
    { n: 'Haji Mohsin Road North', t: 1, p: [0, -337, -1.2, -396, -2.8, -458, -4, -517.5] },
    { n: 'Commerce College Campus Drive', t: 2, p: [-171, -456.5, -118, -456.5, -118, -515] },
  ]) {
      const isGreenRoad = r.n === 'Altapole Lane' || r.n === 'Ahsan Ahmed Rd' || r.n === 'Mia Para Road';
      const isBrickExpress = Boolean(r.brickMedian);
      bCtx.strokeStyle = isGreenRoad
        ? '#4ade80'
        : (isBrickExpress ? '#f97316' : (r.t <= 1 ? '#e8b054' : (r.t === 2 ? '#c2ccbe' : (r.t === 3 ? '#7c8f85' : 'rgba(130, 148, 138, 0.55)'))));
      bCtx.lineWidth = isGreenRoad ? 2.8 : (isBrickExpress ? 3.2 : (r.t <= 1 ? 2.4 : (r.t === 2 ? 1.6 : (r.t === 3 ? 1.15 : 0.7))));
      bCtx.beginPath();
      for (let i = 0; i < r.p.length; i += 2) {
        const [px, py] = worldToBasePx(r.p[i], r.p[i + 1]);
        if (i === 0) bCtx.moveTo(px, py);
        else bCtx.lineTo(px, py);
      }
      bCtx.stroke();
    }

    // Highlight PTI More & Ahsan Ahmed Rd junction zone in bright green
    const [ptx, ptz] = worldToBasePx(-304.3, -56.7);
    bCtx.save();
    bCtx.beginPath();
    bCtx.arc(ptx, ptz, 18, 0, Math.PI * 2);
    bCtx.fillStyle = 'rgba(74, 222, 128, 0.24)';
    bCtx.fill();
    bCtx.lineWidth = 2;
    bCtx.strokeStyle = '#4ade80';
    bCtx.stroke();
    bCtx.restore();

    // Draw Relocated Khan Jahan Ali (Rupsha) Bridge + West Connector + East-Bank Rural Village Roads
    const extraRoads = [
      { col: '#f59e0b', w: 3.4, pts: [[986.5, 759.5], [1048, 758], [1670, 758], [1785, 758], [2205, 758]] },
      { col: '#e8b054', w: 2.2, pts: [[1170, 733.6], [1110, 735], [1052, 742], [1046, 758]] },
      { col: '#d97706', w: 1.8, pts: [[1890, 758], [1890, 645], [1935, 560], [2070, 548]] },
      { col: '#d97706', w: 1.8, pts: [[1890, 758], [1892, 875], [1985, 955], [2130, 965]] },
      { col: '#b49263', w: 1.3, pts: [[2055, 758], [2055, 640], [2155, 625]] },
      { col: '#b49263', w: 1.3, pts: [[2055, 758], [2065, 880], [2165, 895]] },
      { col: '#4ade80', w: 2.8, pts: [[0, -337], [-0.8, -415], [-7.5, -462], [-16.8, -516.5]] },
      { col: '#4ade80', w: 2.8, pts: [[0, -337], [-61.7, -355.4], [-123.7, -375.9], [-180.3, -388.5], [-244, -387.5]] },
      { col: '#4ade80', w: 2.8, pts: [[-188, -286], [-180.3, -388.5], [-174.8, -441.8], [-165, -515], [-161.6, -549.8], [-145.1, -631]] },
      // Seamless Upper Jessore Rd Link: Commerce College (Babu Khan Rd) -> Khulna Circuit House Maidan (বড় মাঠ) & Circuit House Rd!
      { col: '#4ade80', w: 3.1, pts: [[-229.3, -518.7], [-165, -515], [-110, -518], [-38, -516], [40, -522], [109, -521]] },
      // Full Real-Scale Khulna University Internal Campus Roads (Main Ave, Hall Road, Academic Loop, Central Field!)
      { col: '#f87171', w: 2.3, pts: [[-1116, 495], [-1288, 495], [-1386, 495]] },
      { col: '#fca5a5', w: 1.4, pts: [[-1122, 562], [-1206, 562], [-1206, 495]] },
      { col: '#fca5a5', w: 1.5, pts: [[-1300, 390], [-1300, 678], [-1536, 678], [-1536, 390], [-1300, 390]] },
      { col: '#fca5a5', w: 1.4, pts: [[-1246, 390], [-1536, 390]] },
      { col: '#fca5a5', w: 1.4, pts: [[-1300, 466], [-1505, 466]] },
      { col: '#fca5a5', w: 1.4, pts: [[-1374, 466], [-1374, 678]] },
    ];
    for (const er of extraRoads) {
      bCtx.strokeStyle = er.col;
      bCtx.lineWidth = er.w;
      bCtx.beginPath();
      for (let i = 0; i < er.pts.length; i++) {
        const [px, py] = worldToBasePx(er.pts[i][0], er.pts[i][1]);
        if (i === 0) bCtx.moveTo(px, py);
        else bCtx.lineTo(px, py);
      }
      bCtx.stroke();
    }

    // Visual campus & market compound footprints so New Market & Khulna University read clearly inside the Map!
    {
      const [kuX0, kuZ0] = worldToBasePx(-1555, 355);
      const [kuX1, kuZ1] = worldToBasePx(-1115, 700);
      bCtx.fillStyle = 'rgba(22, 163, 74, 0.22)';
      bCtx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
      bCtx.lineWidth = 1.6;
      bCtx.fillRect(kuX0, kuZ0, kuX1 - kuX0, kuZ1 - kuZ0);
      bCtx.strokeRect(kuX0, kuZ0, kuX1 - kuX0, kuZ1 - kuZ0);

      // KU Lake canal + Central Playground visual accents on map!
      const [lkX0, lkZ0] = worldToBasePx(-1265, 368);
      const [lkX1, lkZ1] = worldToBasePx(-1251, 672);
      bCtx.fillStyle = 'rgba(56, 189, 248, 0.42)';
      bCtx.fillRect(lkX0, lkZ0, lkX1 - lkX0, lkZ1 - lkZ0);
      const [cfX0, cfZ0] = worldToBasePx(-1498, 398);
      const [cfX1, cfZ1] = worldToBasePx(-1392, 460);
      bCtx.fillStyle = 'rgba(34, 197, 94, 0.40)';
      bCtx.fillRect(cfX0, cfZ0, cfX1 - cfX0, cfZ1 - cfZ0);

      const [nmX0, nmZ0] = worldToBasePx(-942, -1140);
      const [nmX1, nmZ1] = worldToBasePx(-828, -1024);
      bCtx.fillStyle = 'rgba(245, 158, 11, 0.22)';
      bCtx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      bCtx.lineWidth = 1.6;
      bCtx.fillRect(nmX0, nmZ0, nmX1 - nmX0, nmZ1 - nmZ0);
      bCtx.strokeRect(nmX0, nmZ0, nmX1 - nmX0, nmZ1 - nmZ0);
    }

    bCtx.font = 'bold 11px "Manrope", sans-serif';
    bCtx.fillStyle = 'rgba(125, 211, 252, 0.72)';
    const [rx, rz] = worldToBasePx(1235, 320);
    bCtx.fillText('RUPSHA RIVER', rx - 35, rz);

    bCtx.font = 'bold 10px "Manrope", sans-serif';
    bCtx.fillStyle = 'rgba(253, 224, 71, 0.90)';
    const [nmx, nmz] = worldToBasePx(-885, -1082);
    bCtx.fillText('NEW MARKET', nmx - 34, nmz - 18);
    const [sbx, sbz] = worldToBasePx(-855, -745);
    bCtx.fillText('SHIB BARI', sbx - 24, sbz);
    const [sdx, sdz] = worldToBasePx(-1160, -565);
    bCtx.fillText('SONADANGA', sdx - 12, sdz - 10);
    const [glx, glz] = worldToBasePx(-1065, 225);
    bCtx.fillText('GOLLAMARI', glx - 10, glz - 8);
    const [kux, kuz] = worldToBasePx(-1238, 495);
    bCtx.fillText('KHULNA UNIV.', kux - 34, kuz - 24);
    const [zpx, zpz] = worldToBasePx(-1140, 774);
    bCtx.fillText('ZERO POINT', zpx - 10, zpz + 18);
    bCtx.fillStyle = 'rgba(251, 146, 60, 0.92)';
    const [exx, exz] = worldToBasePx(160, 766);
    bCtx.fillText('RUPSHA BRICK-MEDIAN EXPRESSWAY', exx - 85, exz - 10);
  }
  paintBaseLayer();

  function populateLandmarkButtons(playerX = 420, playerZ = 975) {
    if (!mapList) return;
    mapList.innerHTML = '';
    for (const lm of visibleLandmarks) {
      const distM = Math.round(Math.hypot(lm.x - playerX, lm.z - playerZ));
      const { lat, lon } = worldXZToLatLon(lm.x, lm.z);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `city-lm-btn ${lm.c === 'hero' ? 'is-hero' : ''}`;
      if (lm.isJudgeCourt) {
        btn.style.borderColor = '#fbbf24';
        btn.style.background = 'rgba(245, 158, 11, 0.24)';
        btn.style.boxShadow = '0 0 12px rgba(251, 191, 36, 0.32)';
      } else if (lm.isPti) {
        btn.style.borderColor = '#4ade80';
        btn.style.background = 'rgba(34, 197, 94, 0.24)';
        btn.style.boxShadow = '0 0 12px rgba(74, 222, 128, 0.30)';
      } else if (lm.isKu) {
        btn.style.borderColor = '#f87171';
        btn.style.background = 'rgba(185, 28, 28, 0.26)';
        btn.style.boxShadow = '0 0 12px rgba(248, 113, 113, 0.32)';
      }
      const nameColor = lm.isJudgeCourt ? ' style="color:#fde68a"' : (lm.isPti ? ' style="color:#86efac"' : (lm.isKu ? ' style="color:#fecaca"' : ''));
      btn.innerHTML = `
        <span class="lm-name"${nameColor}>${lm.n}</span>
        <small class="lm-meta">${lat.toFixed(4)}°N, ${lon.toFixed(4)}°E · ${distM}m away</small>
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeMap();
        onWarpToLandmark?.(lm);
      });
      btn.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        setGpsWaypoint(lm.x, lm.z, lm.n);
      });
      mapList.appendChild(btn);
    }
  }

  function renderFullMap(playerPos, yaw) {
    if (!fullCtx || !fullCanvas) return;
    fullCtx.clearRect(0, 0, fullCanvas.width, fullCanvas.height);
    fullCtx.drawImage(baseLayer, 0, 0, fullCanvas.width, fullCanvas.height);

    // Draw GTA V Bright Electric Blue GPS Route Line & Waypoint Pin on Full Map
    if (gpsWaypoint) {
      updateGpsRouteIfNeeded(playerPos.x, playerPos.z, false);
      if (gpsRoutePts.length >= 2) {
        fullCtx.save();
        fullCtx.beginPath();
        for (let i = 0; i < gpsRoutePts.length; i++) {
          const [bx, bz] = worldToBasePx(gpsRoutePts[i][0], gpsRoutePts[i][1]);
          const px = (bx / baseW) * fullCanvas.width;
          const py = (bz / baseH) * fullCanvas.height;
          if (i === 0) fullCtx.moveTo(px, py);
          else fullCtx.lineTo(px, py);
        }
        fullCtx.lineJoin = 'round';
        fullCtx.lineCap = 'round';
        // Crisp dark navy outline for maximum contrast over all map roads
        fullCtx.strokeStyle = 'rgba(2, 12, 36, 0.92)';
        fullCtx.lineWidth = 11.0;
        fullCtx.stroke();
        // Vibrant GTA V electric royal blue glowing route
        fullCtx.strokeStyle = '#007bff';
        fullCtx.lineWidth = 6.8;
        fullCtx.shadowColor = '#00b4ff';
        fullCtx.shadowBlur = 18;
        fullCtx.stroke();
        // Bright glowing blue-white core
        fullCtx.shadowBlur = 0;
        fullCtx.strokeStyle = '#60d5ff';
        fullCtx.lineWidth = 2.6;
        fullCtx.stroke();
        fullCtx.restore();
      }
      const [wbx, wbz] = worldToBasePx(gpsWaypoint.x, gpsWaypoint.z);
      const wpx = (wbx / baseW) * fullCanvas.width;
      const wpy = (wbz / baseH) * fullCanvas.height;
      fullCtx.save();
      fullCtx.beginPath();
      fullCtx.arc(wpx, wpy, 10, 0, Math.PI * 2);
      fullCtx.fillStyle = '#0088ff';
      fullCtx.shadowColor = '#00c8ff';
      fullCtx.shadowBlur = 16;
      fullCtx.fill();
      fullCtx.lineWidth = 2.8;
      fullCtx.strokeStyle = '#ffffff';
      fullCtx.stroke();
      fullCtx.shadowBlur = 0;
      fullCtx.font = '800 12.5px "Manrope", sans-serif';
      fullCtx.fillStyle = '#020c24';
      fullCtx.fillText(`🔵 GPS (${gpsRouteDistM}m)`, wpx + 13, wpy + 5);
      fullCtx.fillStyle = '#60d5ff';
      fullCtx.fillText(`🔵 GPS (${gpsRouteDistM}m)`, wpx + 12, wpy + 4);
      fullCtx.restore();
    }

    for (const lm of visibleLandmarks) {
      const [bx, bz] = worldToBasePx(lm.x, lm.z);
      const px = (bx / baseW) * fullCanvas.width;
      const py = (bz / baseH) * fullCanvas.height;
      fullCtx.beginPath();
      fullCtx.arc(px, py, lm.isPti ? 8.5 : (lm.c === 'hero' ? 7 : 5), 0, Math.PI * 2);
      fullCtx.fillStyle = lm.isPti ? '#4ade80' : (lm.c === 'hero' ? '#fbbf24' : '#d9ed9c');
      fullCtx.fill();
      fullCtx.lineWidth = 2.2;
      fullCtx.strokeStyle = '#0f1714';
      fullCtx.stroke();

      const alignRight = px > fullCanvas.width - 175;
      const lx = alignRight ? px - 11 : px + 11;
      const ly = Math.max(18, Math.min(fullCanvas.height - 12, py + 3));
      fullCtx.textAlign = alignRight ? 'right' : 'left';
      fullCtx.font = (lm.isPti || lm.c === 'hero') ? '700 12px "Manrope", sans-serif' : '600 10.5px "Manrope", sans-serif';
      fullCtx.fillStyle = '#0c1512';
      fullCtx.fillText(lm.n, lx + 1, ly + 1);
      fullCtx.fillStyle = lm.isPti ? '#86efac' : (lm.c === 'hero' ? '#fef08a' : '#f1f5f9');
      fullCtx.fillText(lm.n, lx, ly);
      fullCtx.textAlign = 'left';
    }

    lastPlayerPos = { x: playerPos.x, z: playerPos.z };
    lastPlayerYaw = yaw;
    const now = performance.now();
    const blinkPhase = (now * 0.0055) % (Math.PI * 2);
    const pulseT = (now * 0.0014) % 1.0;
    const isPinging = now < pingUntil;
    const [pbx, pbz] = worldToBasePx(playerPos.x, playerPos.z);
    const px = (pbx / baseW) * fullCanvas.width;
    const py = (pbz / baseH) * fullCanvas.height;

    fullCtx.save();
    const maxR = isPinging ? 44 : 24;
    fullCtx.beginPath();
    fullCtx.arc(px, py, 6 + pulseT * maxR, 0, Math.PI * 2);
    fullCtx.strokeStyle = isPinging
      ? `rgba(0, 210, 255, ${(1 - pulseT) * 0.98})`
      : `rgba(56, 189, 248, ${(1 - pulseT) * 0.85})`;
    fullCtx.lineWidth = isPinging ? 3.2 : 2.2;
    fullCtx.stroke();

    const blinkAlpha = 0.58 + 0.42 * (0.5 + 0.5 * Math.sin(blinkPhase * 1.4));
    fullCtx.translate(px, py);
    fullCtx.rotate(-yaw);
    fullCtx.globalAlpha = blinkAlpha;
    fullCtx.shadowColor = isPinging ? '#00d2ff' : '#38bdf8';
    fullCtx.shadowBlur = isPinging ? 18 : 10;
    fullCtx.fillStyle = isPinging ? '#00c8ff' : '#38bdf8';
    fullCtx.strokeStyle = '#ffffff';
    fullCtx.lineWidth = 2.2;
    fullCtx.beginPath();
    fullCtx.moveTo(0, -12);
    fullCtx.lineTo(8, 9);
    fullCtx.lineTo(0, 4.5);
    fullCtx.lineTo(-8, 9);
    fullCtx.closePath();
    fullCtx.fill();
    fullCtx.stroke();
    fullCtx.restore();

    if (partnerInfo) {
      const [abx, abz] = worldToBasePx(partnerInfo.x, partnerInfo.z);
      const ax = (abx / baseW) * fullCanvas.width;
      const ay = (abz / baseH) * fullCanvas.height;
      const labelText = `${partnerInfo.name}${partnerInfo.inCar ? ' · Car' : ''}`;
      fullCtx.save();
      fullCtx.beginPath();
      fullCtx.arc(ax, ay, 8.5, 0, Math.PI * 2);
      fullCtx.fillStyle = '#f59e0b';
      fullCtx.fill();
      fullCtx.strokeStyle = '#ffffff';
      fullCtx.lineWidth = 2.0;
      fullCtx.stroke();
      fullCtx.font = '700 11px "Manrope", sans-serif';
      fullCtx.fillStyle = '#0c1512';
      fullCtx.fillText(labelText, ax + 12, ay + 4);
      fullCtx.fillStyle = '#fcd34d';
      fullCtx.fillText(labelText, ax + 11, ay + 3);
      fullCtx.restore();
    }
  }

  function renderMinimap(playerPos, yaw, districtInfo) {
    if (!miniCtx || !miniCanvas) return;
    const now = performance.now();
    if (now - lastMiniDraw < 65) return;
    lastMiniDraw = now;

    lastPlayerPos = { x: playerPos.x, z: playerPos.z };
    lastPlayerYaw = yaw;

    const w = miniCanvas.width;
    const h = miniCanvas.height;
    const spanMeters = 520;
    const srcW = (spanMeters / (maxX - minX)) * baseW;
    const srcH = (spanMeters / (maxZ - minZ)) * baseH;
    const [cbx, cbz] = worldToBasePx(playerPos.x, playerPos.z);

    miniCtx.fillStyle = '#14201b';
    miniCtx.fillRect(0, 0, w, h);
    miniCtx.drawImage(
      baseLayer,
      cbx - srcW * 0.5,
      cbz - srcH * 0.5,
      srcW,
      srcH,
      0,
      0,
      w,
      h
    );

    // Draw live GTA V Bright Electric Blue GPS Route Line on the corner Minimap Radar!
    if (gpsWaypoint) {
      updateGpsRouteIfNeeded(playerPos.x, playerPos.z, false);
      if (gpsRoutePts.length >= 2) {
        miniCtx.save();
        miniCtx.beginPath();
        for (let i = 0; i < gpsRoutePts.length; i++) {
          const mx = w * 0.5 + ((gpsRoutePts[i][0] - playerPos.x) / spanMeters) * w;
          const my = h * 0.5 + ((gpsRoutePts[i][1] - playerPos.z) / spanMeters) * h;
          if (i === 0) miniCtx.moveTo(mx, my);
          else miniCtx.lineTo(mx, my);
        }
        miniCtx.lineJoin = 'round';
        miniCtx.lineCap = 'round';
        miniCtx.strokeStyle = 'rgba(2, 12, 36, 0.92)';
        miniCtx.lineWidth = 7.6;
        miniCtx.stroke();
        miniCtx.strokeStyle = '#007bff';
        miniCtx.lineWidth = 4.6;
        miniCtx.shadowColor = '#00b4ff';
        miniCtx.shadowBlur = 12;
        miniCtx.stroke();
        miniCtx.shadowBlur = 0;
        miniCtx.strokeStyle = '#7dd3fc';
        miniCtx.lineWidth = 1.8;
        miniCtx.stroke();
        miniCtx.restore();
      }
      const wdx = gpsWaypoint.x - playerPos.x;
      const wdz = gpsWaypoint.z - playerPos.z;
      const wmx = Math.max(6, Math.min(w - 6, w * 0.5 + (wdx / spanMeters) * w));
      const wmy = Math.max(6, Math.min(h - 6, h * 0.5 + (wdz / spanMeters) * h));
      miniCtx.save();
      miniCtx.beginPath();
      miniCtx.arc(wmx, wmy, 5.6, 0, Math.PI * 2);
      miniCtx.fillStyle = '#0088ff';
      miniCtx.shadowColor = '#00c8ff';
      miniCtx.shadowBlur = 8;
      miniCtx.fill();
      miniCtx.strokeStyle = '#ffffff';
      miniCtx.lineWidth = 1.6;
      miniCtx.stroke();
      miniCtx.restore();
    }

    for (const lm of visibleLandmarks) {
      const dx = lm.x - playerPos.x;
      const dz = lm.z - playerPos.z;
      if (Math.abs(dx) > spanMeters * 0.48 || Math.abs(dz) > spanMeters * 0.48) continue;
      const mx = w * 0.5 + (dx / spanMeters) * w;
      const my = h * 0.5 + (dz / spanMeters) * h;
      miniCtx.beginPath();
      miniCtx.arc(mx, my, lm.isGarage ? 5.2 : (lm.isPti ? 5.0 : (lm.c === 'hero' ? 4.2 : 3.2)), 0, Math.PI * 2);
      miniCtx.fillStyle = lm.isGarage ? '#10b981' : (lm.isPti ? '#4ade80' : (lm.c === 'hero' ? '#fbbf24' : '#d9ed9c'));
      miniCtx.fill();
      miniCtx.strokeStyle = lm.isGarage ? '#fde047' : '#0f1714';
      miniCtx.lineWidth = lm.isGarage ? 1.8 : 1.2;
      miniCtx.stroke();
    }

    const pulseM = (now * 0.0014) % 1.0;
    const blinkM = 0.65 + 0.35 * (0.5 + 0.5 * Math.sin(now * 0.008));
    miniCtx.save();
    miniCtx.beginPath();
    miniCtx.arc(w * 0.5, h * 0.5, 4 + pulseM * 14, 0, Math.PI * 2);
    miniCtx.strokeStyle = `rgba(56, 189, 248, ${(1 - pulseM) * 0.78})`;
    miniCtx.lineWidth = 1.6;
    miniCtx.stroke();

    miniCtx.translate(w * 0.5, h * 0.5);
    miniCtx.rotate(-yaw);
    miniCtx.globalAlpha = blinkM;
    miniCtx.fillStyle = '#38bdf8';
    miniCtx.strokeStyle = '#ffffff';
    miniCtx.lineWidth = 1.6;
    miniCtx.beginPath();
    miniCtx.moveTo(0, -8);
    miniCtx.lineTo(5.5, 6.5);
    miniCtx.lineTo(0, 3);
    miniCtx.lineTo(-5.5, 6.5);
    miniCtx.closePath();
    miniCtx.fill();
    miniCtx.stroke();
    miniCtx.restore();

    if (partnerInfo) {
      const adx = partnerInfo.x - playerPos.x;
      const adz = partnerInfo.z - playerPos.z;
      if (Math.abs(adx) <= spanMeters * 0.48 && Math.abs(adz) <= spanMeters * 0.48) {
        const amx = w * 0.5 + (adx / spanMeters) * w;
        const amy = h * 0.5 + (adz / spanMeters) * h;
        miniCtx.beginPath();
        miniCtx.arc(amx, amy, 5.2, 0, Math.PI * 2);
        miniCtx.fillStyle = '#f59e0b';
        miniCtx.fill();
        miniCtx.strokeStyle = '#0f1714';
        miniCtx.lineWidth = 1.6;
        miniCtx.stroke();
      }
    }

    if (gpsReadout && districtInfo) {
      const text = gpsWaypoint
        ? `🔵 GPS: ${gpsRouteDistM}m`
        : `${districtInfo.lat.toFixed(4)}°N · ${districtInfo.lon.toFixed(4)}°E`;
      if (gpsReadout.textContent !== text) gpsReadout.textContent = text;
    }
  }

  function openMap(playerPos, yaw, initialTab = 'map') {
    if (!mapModal) return;
    isOpen = true;
    lastPlayerPos = { x: playerPos.x, z: playerPos.z };
    lastPlayerYaw = yaw;
    populateLandmarkButtons(playerPos.x, playerPos.z);
    setActiveTab(initialTab);
    onSyncSettings?.();
    renderFullMap(playerPos, yaw);
    mapModal.classList.remove('hidden');
    onOpenChange?.(true);
  }

  function closeMap() {
    if (!mapModal) return;
    isOpen = false;
    mapModal.classList.add('hidden');
    onOpenChange?.(false);
  }

  function toggleMap(playerPos, yaw, initialTab = 'map') {
    if (isOpen) closeMap();
    else openMap(playerPos, yaw, initialTab);
  }

  // Clicking (or double-clicking) anywhere on the map sets (or clears) a GTA V-style Yellow GPS Road Route!
  // NEVER teleports from the map canvas — only the right-side landmark list buttons teleport.
  let lastWaypointSetAt = 0;
  function handleMapCanvasWaypoint(e) {
    e.preventDefault();
    e.stopPropagation();
    const rect = fullCanvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * baseW;
    const py = ((e.clientY - rect.top) / rect.height) * baseH;
    const clickW = basePxToWorld(px, py);
    const now = performance.now();
    if (gpsWaypoint && (now - lastWaypointSetAt) > 380 && Math.hypot(gpsWaypoint.x - clickW.x, gpsWaypoint.z - clickW.z) < 55) {
      clearGpsWaypoint();
    } else {
      lastWaypointSetAt = now;
      setGpsWaypoint(clickW.x, clickW.z, 'GPS Waypoint');
    }
  }
  fullCanvas?.addEventListener('click', handleMapCanvasWaypoint);
  fullCanvas?.addEventListener('dblclick', (e) => {
    e.preventDefault();
    e.stopPropagation();
  });

  mapCloseBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeMap();
    onResumeGame?.();
  });

  resumeGameBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeMap();
    onResumeGame?.();
  });

  myLocBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    pingUntil = performance.now() + 2600;
    populateLandmarkButtons(lastPlayerPos.x, lastPlayerPos.z);
    renderFullMap(lastPlayerPos, lastPlayerYaw);
  });

  clearGpsBtn?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    clearGpsWaypoint();
  });

  return {
    get isOpen() {
      return isOpen;
    },
    get activeTab() {
      return activeTab;
    },
    landmarks: visibleLandmarks,
    setActiveTab,
    setPartnerInfo,
    openMap,
    closeMap,
    toggleMap,
    setGpsWaypoint,
    clearGpsWaypoint,
    renderMinimap,
    renderFullMap,
  };
}
