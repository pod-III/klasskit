/* ==========================================================================
   KLASSKIT TOWN MAP GENERATOR — PROCEDURAL ENGINE & UI CONTROLLER
   Refactored for KlassKit 10-theme system, Quick/Custom dual mode,
   O(1) lookups, event delegation, and idle-free animation.
   ========================================================================== */
(function () {
  'use strict';

  /* =========================================
     1. CONSTANTS & CATALOG
     ========================================= */
  const STORAGE_KEY = 'klasskit_town-map-maker_v2';
  const QC_MODE_KEY = 'kk_town-map-maker_mode';

  const MAP_SIZES = {
    small:  { w: 880,  h: 580,  cols: 3, rows: 2, margin: 56 },
    medium: { w: 1080, h: 720,  cols: 4, rows: 3, margin: 60 },
    large:  { w: 1280, h: 840,  cols: 5, rows: 3, margin: 64 },
    city:   { w: 1680, h: 1120, cols: 6, rows: 4, margin: 68 }
  };

  const RIVER_ORDER = ['off', 'straight', 'winding'];
  const RIVER_LABELS = { off: 'No River', straight: 'Canal', winding: 'Winding' };
  const RIVER_NAMES = ['Silver River', 'Willow Brook', 'Maple River', 'Bluebell Creek', 'Emerald River', 'Harbor River'];

  const STREET_POOL = [
    'Oak Street', 'Maple Ave', 'River Lane', 'Station Road', 'Pine Close',
    'Market Street', 'Park Blvd', 'Mill Way', 'Cedar Road', 'Willow Lane',
    'Elm Street', 'Harbor Ave', 'Sunburst Road', 'Bridge Street', 'Meadow Way',
    'Hilltop Lane', 'Garden Close', 'Cherry Street', 'Brook Ave', 'King Street',
    'Queen Street', 'North Ave', 'Broadway', 'Grand Blvd', 'Victoria Road',
    'Sunset Ave', 'Canal Street', 'Orchard Way', 'Beacon Road', 'Union Street',
    'Liberty Ave', 'High Street', 'Westgate Road', 'Crescent Way', 'Church Street', 'Plaza Blvd'
  ];

  const CAR_COLORS = ['#ef4444', '#3b82f6', '#facc15', '#22c55e', '#f97316', '#f8fafc', '#ec4899'];
  const DOWNTOWN_TYPES = new Set(['townhall', 'bank', 'library', 'cinema', 'cafe', 'bakery', 'pharmacy', 'bookshop', 'icecream', 'restaurant', 'hotel', 'supermarket', 'postoffice', 'police', 'museum', 'fountain']);
  const OUTSKIRTS_TYPES = new Set(['farm', 'windmill', 'pond', 'zoo', 'stadium', 'ferris', 'gasstation', 'park']);

  const HOUSE_COLORS = ['#ff6b6b', '#4ecdc4', '#ffe66d', '#a29bfe', '#ff9f43', '#74b9ff'];

  const CATALOG = [
    // Civic & Services
    { id: 'school',      name: 'School',         cat: 'Civic', color: '#f59e0b', roof: '#d97706', icon: '🏫', w: 58, h: 42, priority: 10 },
    { id: 'hospital',    name: 'Hospital',       cat: 'Civic', color: '#f8fafc', roof: '#ef4444', icon: '🏥', w: 60, h: 44, priority: 10 },
    { id: 'police',      name: 'Police Station', cat: 'Civic', color: '#60a5fa', roof: '#1d4ed8', icon: '👮', w: 52, h: 40, priority: 8 },
    { id: 'fire',        name: 'Fire Station',   cat: 'Civic', color: '#f87171', roof: '#b91c1c', icon: '🚒', w: 56, h: 40, priority: 8 },
    { id: 'library',     name: 'Library',        cat: 'Civic', color: '#a78bfa', roof: '#6d28d9', icon: '📚', w: 52, h: 40, priority: 7 },
    { id: 'townhall',    name: 'Town Hall',      cat: 'Civic', color: '#fde68a', roof: '#b45309', icon: '🏛️', w: 62, h: 44, priority: 9 },
    { id: 'postoffice',  name: 'Post Office',    cat: 'Civic', color: '#38bdf8', roof: '#0369a1', icon: '📮', w: 48, h: 36, priority: 7 },
    { id: 'busstop',     name: 'Bus Stop',       cat: 'Civic', color: '#fde047', roof: '#ca8a04', icon: '🚌', w: 34, h: 24, priority: 4 },

    // Shops & Food
    { id: 'supermarket', name: 'Supermarket',    cat: 'Shops', color: '#4ade80', roof: '#15803d', icon: '🛒', w: 60, h: 42, priority: 8 },
    { id: 'bakery',      name: 'Bakery',         cat: 'Shops', color: '#fdba74', roof: '#c2410c', icon: '🥐', w: 46, h: 36, priority: 7 },
    { id: 'cafe',        name: 'Café',           cat: 'Shops', color: '#d6d3d1', roof: '#78350f', icon: '☕', w: 46, h: 34, priority: 7 },
    { id: 'restaurant',  name: 'Restaurant',     cat: 'Shops', color: '#fda4af', roof: '#be123c', icon: '🍽️', w: 52, h: 38, priority: 6 },
    { id: 'pharmacy',    name: 'Pharmacy',       cat: 'Shops', color: '#99f6e4', roof: '#0f766e', icon: '💊', w: 46, h: 34, priority: 6 },
    { id: 'bookshop',    name: 'Bookshop',       cat: 'Shops', color: '#c4b5fd', roof: '#5b21b6', icon: '📖', w: 44, h: 34, priority: 5 },
    { id: 'toyshop',     name: 'Toy Shop',       cat: 'Shops', color: '#f9a8d4', roof: '#db2777', icon: '🧸', w: 46, h: 36, priority: 5 },
    { id: 'bank',        name: 'Bank',           cat: 'Shops', color: '#e2e8f0', roof: '#334155', icon: '🏦', w: 54, h: 40, priority: 7 },
    { id: 'gasstation',  name: 'Gas Station',    cat: 'Shops', color: '#fef08a', roof: '#dc2626', icon: '⛽', w: 52, h: 34, priority: 4 },
    { id: 'market',      name: 'Market Square',  cat: 'Shops', color: '#fed7aa', roof: '#ea580c', icon: '🧺', w: 56, h: 42, priority: 5 },
    { id: 'icecream',    name: 'Ice Cream Shop', cat: 'Shops', color: '#fbcfe8', roof: '#ec4899', icon: '🍦', w: 44, h: 34, priority: 6 },

    // Fun & Culture
    { id: 'park',        name: 'Park',           cat: 'Fun',   color: '#86efac', roof: '#16a34a', icon: '🌳', w: 66, h: 48, priority: 9 },
    { id: 'cinema',      name: 'Cinema',         cat: 'Fun',   color: '#93c5fd', roof: '#1e3a8a', icon: '🎬', w: 56, h: 40, priority: 6 },
    { id: 'museum',      name: 'Museum',         cat: 'Fun',   color: '#e7e5e4', roof: '#57534e', icon: '🏺', w: 58, h: 42, priority: 6 },
    { id: 'pool',        name: 'Swimming Pool',  cat: 'Fun',   color: '#7dd3fc', roof: '#0284c7', icon: '🏊', w: 58, h: 42, priority: 5 },
    { id: 'stadium',     name: 'Soccer Field',   cat: 'Fun',   color: '#4ade80', roof: '#14532d', icon: '⚽', w: 68, h: 46, priority: 5 },
    { id: 'hotel',       name: 'Hotel',          cat: 'Fun',   color: '#fca5a5', roof: '#991b1b', icon: '🏨', w: 52, h: 42, priority: 6 },
    { id: 'zoo',         name: 'Zoo Corner',     cat: 'Fun',   color: '#bef264', roof: '#4d7c0f', icon: '🦁', w: 58, h: 42, priority: 4 },
    { id: 'fountain',    name: 'Fountain Plaza', cat: 'Fun',   color: '#bae6fd', roof: '#0284c7', icon: '⛲', w: 46, h: 46, priority: 5 },
    { id: 'ferris',      name: 'Ferris Wheel',   cat: 'Fun',   color: '#fde68a', roof: '#e11d48', icon: '🎡', w: 52, h: 52, priority: 4 },

    // Homes & Nature
    { id: 'house',       name: 'House',          cat: 'Homes', color: '#fef3c7', roof: '#ef4444', icon: '🏠', w: 36, h: 30, priority: 2 },
    { id: 'apartment',   name: 'Apartment',      cat: 'Homes', color: '#cbd5e1', roof: '#475569', icon: '🏢', w: 48, h: 40, priority: 3 },
    { id: 'farm',        name: 'Farm',           cat: 'Homes', color: '#fca5a5', roof: '#b91c1c', icon: '🚜', w: 56, h: 42, priority: 3 },
    { id: 'windmill',    name: 'Windmill',       cat: 'Homes', color: '#fde68a', roof: '#92400e', icon: '🌬️', w: 38, h: 38, priority: 3 },
    { id: 'pond',        name: 'Duck Pond',      cat: 'Homes', color: '#7dd3fc', roof: '#0369a1', icon: '🦆', w: 52, h: 38, priority: 3 },
    { id: 'forest',      name: 'Forest Grove',   cat: 'Homes', color: '#4ade80', roof: '#15803d', icon: '🌲', w: 54, h: 40, priority: 2 },
    { id: 'garden',      name: 'Flower Garden',  cat: 'Homes', color: '#f9a8d4', roof: '#16a34a', icon: '🌷', w: 46, h: 34, priority: 2 },
    { id: 'parking',     name: 'Parking Lot',    cat: 'Homes', color: '#94a3b8', roof: '#334155', icon: '🅿️', w: 50, h: 34, priority: 2 }
  ];

  const CATALOG_MAP = new Map(CATALOG.map(c => [c.id, c]));
  const CATALOG_CATS = ['Civic', 'Shops', 'Fun', 'Homes'];
  const CATALOG_BY_CAT = new Map(
    CATALOG_CATS.map(cat => [cat, CATALOG.filter(c => c.cat === cat)])
  );

  const PRESET_MIXES = {
    village:  ['school', 'postoffice', 'bakery', 'cafe', 'park', 'pond', 'farm', 'windmill', 'house', 'forest', 'garden', 'busstop'],
    balanced: ['school', 'hospital', 'police', 'fire', 'library', 'townhall', 'postoffice', 'busstop', 'supermarket', 'bakery', 'cafe', 'restaurant', 'pharmacy', 'bookshop', 'bank', 'icecream', 'park', 'cinema', 'museum', 'fountain', 'house', 'apartment', 'pond', 'forest', 'garden'],
    city:     CATALOG.map(c => c.id),
    a1:       ['school', 'hospital', 'police', 'supermarket', 'park', 'bakery', 'cafe', 'bank', 'house', 'busstop']
  };

  const OVERLAY_DEFS = [
    { key: 'streetNames',    label: 'Street Names',       geom: false },
    { key: 'buildingLabels', label: 'Building Labels',    geom: false },
    { key: 'roundabout',     label: 'Central Roundabout', geom: true },
    { key: 'crosswalks',     label: 'Crosswalks & Signals', geom: false },
    { key: 'gridCoords',     label: 'Grid Letters & Numbers', geom: false },
    { key: 'compass',        label: 'Compass Rose',         geom: false },
    { key: 'legend',         label: 'Map Key',              geom: false },
    { key: 'trees',          label: 'Trees & Bushes',       geom: true },
    { key: 'carsAnimate',    label: 'Animate Cars',         geom: false },
    { key: 'banner',         label: 'Town Title Banner',    geom: false }
  ];

  const GEOM_OVERLAYS = new Set(OVERLAY_DEFS.filter(o => o.geom).map(o => o.key));

  /* =========================================
     2. STATE & PERSISTENCE
     ========================================= */
  function getDefaultState() {
    return {
      sfx: true,
      townName: 'MAPLEBROOK',
      seed: 'TOWN-4821',
      seedLocked: false,
      size: 'medium',
      layout: 'tidy',
      density: 'balanced',
      river: 'winding',
      train: true,
      trainPlaying: true,
      activePreset: 'balanced',
      overlays: {
        streetNames: true,
        buildingLabels: true,
        roundabout: true,
        crosswalks: true,
        gridCoords: true,
        compass: true,
        legend: true,
        trees: true,
        carsAnimate: true,
        banner: true
      },
      enabledTypes: [...PRESET_MIXES.balanced],
      streetNamesOverride: {},
      customBuildings: null
    };
  }

  let state = getDefaultState();
  let enabledTypeSet = new Set(state.enabledTypes);
  let qcMode = 'quick'; // 'quick' | 'custom'
  let sidebarCollapsed = false;
  let currentMap = null;
  let activeMode = 'inspect'; // inspect | stamp | erase | directions
  let activeStampType = 'house';
  let activeStampCat = 'All';
  let selectedBuildingId = null;
  let lastStampedId = null;

  // Pan & Zoom state
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let activePointerId = null;

  // Directions Game state
  let dirStartId = null;
  let dirEndId = null;
  let dirRoute = null;
  let dirSteps = [];
  let dirRevealedCount = 0;

  // Animation & debouncing
  let trainAnimFrame = null;
  let trainProgress = 0.15;
  let saveTimer = null;
  let resizeObserver = null;
  let audioCtx = null;
  let dom = {};

  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function escapeText(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ESC_MAP[ch]);
  }

  function readQcMode() {
    try {
      return localStorage.getItem(QC_MODE_KEY) === 'custom' ? 'custom' : 'quick';
    } catch {
      return 'quick';
    }
  }

  function writeQcMode(mode) {
    try {
      localStorage.setItem(QC_MODE_KEY, mode);
    } catch {}
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const defaults = getDefaultState();
        state = {
          ...defaults,
          ...parsed,
          overlays: { ...defaults.overlays, ...(parsed.overlays || {}) },
          streetNamesOverride: { ...(parsed.streetNamesOverride || {}) }
        };
        if (!MAP_SIZES[state.size]) state.size = defaults.size;
        if (!RIVER_ORDER.includes(state.river)) state.river = defaults.river;
        if (!Array.isArray(state.enabledTypes)) state.enabledTypes = defaults.enabledTypes;
      }
    } catch {
      state = getDefaultState();
    }
    enabledTypeSet = new Set(state.enabledTypes);
  }

  function flushSave() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    try {
      state.enabledTypes = Array.from(enabledTypeSet);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }

  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 200);
  }

  /* =========================================
     3. UI FEEDBACK, ICONS & WEB AUDIO
     ========================================= */
  function refreshIcons(root) {
    if (!window.lucide) return;
    if (root) {
      window.lucide.createIcons({ root });
    } else {
      window.lucide.createIcons();
    }
  }

  function setButtonIcon(btn, iconName, iconClass, labelText) {
    if (!btn) return;
    const labelHtml = labelText !== undefined ? ` <span>${escapeText(labelText)}</span>` : '';
    btn.innerHTML = `<i data-lucide="${iconName}" class="${iconClass}"></i>${labelHtml}`;
    refreshIcons(btn);
  }

  function showToast(msg, type = 'info') {
    if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
      window.KlassKitModalToast.toast(msg, type, { duration: 2200 });
    }
  }

  function getAudioCtx() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playSfx(type) {
    if (!state.sfx) return;
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'click') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.05);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.start(now);
        osc.stop(now + 0.06);
      } else if (type === 'pop') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.09);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.13);
      } else if (type === 'chime') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.setValueAtTime(554.37, now + 0.08);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.36);
      } else if (type === 'ding') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(784, now);
        osc.frequency.exponentialRampToValueAtTime(1046, now + 0.18);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.36);
      }
    } catch {}
  }

  /* =========================================
     4. PRNG & GEOMETRY HELPERS
     ========================================= */
  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(a) {
    return function () {
      let t = (a += 0x6D2B79F5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randomSeedCode() {
    return `TOWN-${Math.floor(1000 + Math.random() * 9000)}`;
  }

  function dist(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  }

  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 === 0) return dist(px, py, x1, y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
    return dist(px, py, x1 + t * dx, y1 + t * dy);
  }

  function distToPolyline(px, py, pts) {
    let min = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = distToSegment(px, py, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
      if (d < min) min = d;
    }
    return min;
  }

  function segIntersect(a, b, c, d) {
    const denom = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
    if (Math.abs(denom) < 1e-6) return null;
    const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / denom;
    const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / denom;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
      return {
        x: a.x + t * (b.x - a.x),
        y: a.y + t * (b.y - a.y),
        angle: Math.atan2(b.y - a.y, b.x - a.x) * (180 / Math.PI)
      };
    }
    return null;
  }

  function straightPathD(pts) {
    if (pts.length < 2) return '';
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      d += ` L ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`;
    }
    return d;
  }

  function roadNormalHalfExtent(rd, w, h, bAngleDeg) {
    const p0 = rd.pts[0];
    const p1 = rd.pts[rd.pts.length - 1];
    const rAng = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    const rel = (bAngleDeg * Math.PI) / 180 - rAng;
    return (Math.abs(Math.sin(rel)) * w + Math.abs(Math.cos(rel)) * h) * 0.5;
  }

  function roadHalfWidth(rd) {
    return rd && rd.isMain ? 18 : 14;
  }

  function nearestPointOnPolyline(px, py, pts) {
    let bestD = Infinity;
    let bestPt = pts[0] || { x: px, y: py };
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const l2 = dx * dx + dy * dy;
      const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l2));
      const cx = a.x + t * dx;
      const cy = a.y + t * dy;
      const d = Math.hypot(px - cx, py - cy);
      if (d < bestD) {
        bestD = d;
        bestPt = { x: cx, y: cy };
      }
    }
    return { pt: bestPt, d: bestD };
  }

  function markMainShortestPath(startId, endId, nodes, graphAdj) {
    const distMap = new Map();
    const prev = new Map();
    const unvisited = new Set();
    for (const n of nodes) {
      distMap.set(n.id, Infinity);
      unvisited.add(n.id);
    }
    distMap.set(startId, 0);
    while (unvisited.size) {
      let cur = null;
      let curD = Infinity;
      for (const id of unvisited) {
        const d = distMap.get(id);
        if (d < curD) {
          curD = d;
          cur = id;
        }
      }
      if (!cur || cur === endId) break;
      unvisited.delete(cur);
      for (const edge of graphAdj.get(cur) || []) {
        const alt = curD + edge.w;
        if (alt < distMap.get(edge.to)) {
          distMap.set(edge.to, alt);
          prev.set(edge.to, { id: cur, road: edge.road });
        }
      }
    }
    let curId = endId;
    while (curId && prev.has(curId)) {
      const step = prev.get(curId);
      step.road.isMain = true;
      curId = step.id;
    }
  }

  function sampleQuadratic(p0, cp, p2, segments = 6) {
    const pts = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const mt = 1 - t;
      pts.push({
        x: mt * mt * p0.x + 2 * mt * t * cp.x + t * t * p2.x,
        y: mt * mt * p0.y + 2 * mt * t * cp.y + t * t * p2.y
      });
    }
    return pts;
  }

  function roadCurvePathD(rd) {
    if (rd.cp) {
      const p0 = rd.pts[0];
      const p2 = rd.pts[rd.pts.length - 1];
      return `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} Q ${rd.cp.x.toFixed(1)} ${rd.cp.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    return smoothPathD(rd.pts);
  }

  function getRoadMidpoint(rd) {
    if (rd.cp) {
      const p0 = rd.pts[0];
      const p2 = rd.pts[rd.pts.length - 1];
      return {
        x: 0.25 * p0.x + 0.5 * rd.cp.x + 0.25 * p2.x,
        y: 0.25 * p0.y + 0.5 * rd.cp.y + 0.25 * p2.y
      };
    }
    if (rd.pts.length >= 3) {
      return rd.pts[Math.floor(rd.pts.length / 2)];
    }
    const p0 = rd.pts[0];
    const p1 = rd.pts[rd.pts.length - 1];
    return { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 };
  }

  function getRoadMidTangentDeg(rd) {
    let dx;
    let dy;
    if (rd.cp) {
      const p0 = rd.pts[0];
      const p2 = rd.pts[rd.pts.length - 1];
      // Derivative of quadratic Bézier at t=0.5 is (p2 - p0)
      dx = p2.x - p0.x;
      dy = p2.y - p0.y;
    } else {
      const p0 = rd.pts[0];
      const p1 = rd.pts[rd.pts.length - 1];
      dx = p1.x - p0.x;
      dy = p1.y - p0.y;
    }
    let deg = Math.atan2(dy, dx) * (180 / Math.PI);
    if (deg > 85) deg -= 180;
    if (deg < -95) deg += 180;
    return deg;
  }

  function polylineCrosses(ptsA, ptsB) {
    for (let i = 0; i < ptsA.length - 1; i++) {
      for (let j = 0; j < ptsB.length - 1; j++) {
        if (segIntersect(ptsA[i], ptsA[i + 1], ptsB[j], ptsB[j + 1])) return true;
      }
    }
    return false;
  }

  function buildOrganicNetwork({ W, H, M, rand, size, shuffledStreets, riverPts, riverWidth }) {
    const innerW = W - M * 2;
    const innerH = H - M * 2;
    const minX = M + 40;
    const maxX = W - M - 40;
    const minY = M + 66;
    const maxY = H - M - 42;
    const minNodeDist = size === 'small' ? 84 : 88;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

    const nodes = [];
    const nodeById = new Map();
    const graphAdj = new Map();
    const roads = [];
    const edgeSet = new Set();
    let nCounter = 0;

    function createNode(x, y, kind = 'j') {
      const cx = clamp(x, minX, maxX);
      const cy = clamp(y, minY, maxY);
      const node = { id: `o_${nCounter++}`, x: cx, y: cy, kind };
      nodes.push(node);
      nodeById.set(node.id, node);
      graphAdj.set(node.id, []);
      return node;
    }

    function canPlaceNode(x, y, minDist = minNodeDist) {
      if (x < minX || x > maxX || y < minY || y > maxY) return false;
      if (riverPts.length > 1 && distToPolyline(x, y, riverPts) < riverWidth * 0.72 + 12) return false;
      for (const n of nodes) {
        if (dist(x, y, n.x, n.y) < minDist) return false;
      }
      return true;
    }

    function edgeKey(a, b) {
      return a < b ? `${a}|${b}` : `${b}|${a}`;
    }

    function makeCurvedSegment(n1, n2, bow) {
      const mx = (n1.x + n2.x) * 0.5;
      const my = (n1.y + n2.y) * 0.5;
      const dx = n2.x - n1.x;
      const dy = n2.y - n1.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const cp = {
        x: clamp(mx + nx * bow, minX - 8, maxX + 8),
        y: clamp(my + ny * bow, minY - 8, maxY + 8)
      };
      return { cp, pts: sampleQuadratic(n1, cp, n2, 6), len };
    }

    function hasSharpAngle(node, otherNode) {
      const dx = otherNode.x - node.x;
      const dy = otherNode.y - node.y;
      const len = Math.hypot(dx, dy) || 1;
      for (const adj of graphAdj.get(node.id) || []) {
        const nbr = nodeById.get(adj.to);
        if (!nbr) continue;
        const ndx = nbr.x - node.x;
        const ndy = nbr.y - node.y;
        const nlen = Math.hypot(ndx, ndy) || 1;
        const dot = (dx * ndx + dy * ndy) / (len * nlen);
        if (dot > 0.78) return true; // ~38° minimum angle prevents sharp V-pinches
      }
      return false;
    }

    function tryAddEdge(n1, n2, bow = 0, allowCross = false) {
      if (!n1 || !n2 || n1.id === n2.id) return false;
      const ek = edgeKey(n1.id, n2.id);
      if (edgeSet.has(ek)) return false;
      if (!allowCross && (hasSharpAngle(n1, n2) || hasSharpAngle(n2, n1))) return false;
      const seg = makeCurvedSegment(n1, n2, bow);
      if (!allowCross) {
        for (const existing of roads) {
          if (existing.a === n1.id || existing.a === n2.id || existing.b === n1.id || existing.b === n2.id) {
            continue;
          }
          if (polylineCrosses(seg.pts, existing.pts)) return false;
        }
        // Keep new edge from hugging unrelated nodes too closely
        for (const n of nodes) {
          if (n.id === n1.id || n.id === n2.id) continue;
          if (distToPolyline(n.x, n.y, seg.pts) < 38) return false;
        }
      }
      const road = { id: `${n1.id}-${n2.id}`, a: n1.id, b: n2.id, pts: seg.pts, cp: seg.cp, name: '', key: '', len: seg.len };
      roads.push(road);
      edgeSet.add(ek);
      graphAdj.get(n1.id).push({ to: n2.id, w: seg.len, road });
      graphAdj.get(n2.id).push({ to: n1.id, w: seg.len, road });
      return true;
    }

    // 1. Central Town Square Hub (nudged naturally off-center & away from river)
    let hx = W * (0.41 + rand() * 0.14);
    let hy = H * (0.44 + rand() * 0.10);
    if (riverPts.length > 1 && distToPolyline(hx, hy, riverPts) < 92) {
      const westX = W * 0.36;
      const eastX = W * 0.72;
      hx = distToPolyline(westX, hy, riverPts) >= distToPolyline(eastX, hy, riverPts) ? westX : eastX;
    }
    const hub = createNode(hx, hy, 'hub');

    // 2. Irregular Organic Ring Road (5-8 vertices, varied angles & elliptical radii)
    const ringCount = size === 'small' ? 5 : size === 'medium' ? 6 : size === 'city' ? 8 : 7;
    const baseRot = rand() * Math.PI * 2;
    const ringNodes = [];
    for (let i = 0; i < ringCount; i++) {
      const angle = baseRot + (i / ringCount) * Math.PI * 2 + (rand() - 0.5) * 0.38;
      const rx = innerW * (0.21 + rand() * 0.09);
      const ry = innerH * (0.21 + rand() * 0.10);
      let nx = hub.x + Math.cos(angle) * rx;
      let ny = hub.y + Math.sin(angle) * ry;
      // Nudge vertex out of river channel if needed
      if (riverPts.length > 1 && distToPolyline(nx, ny, riverPts) < riverWidth * 0.75 + 16) {
        const pushDir = nx < W * 0.58 ? -54 : 54;
        nx = clamp(nx + pushDir, minX + 12, maxX - 12);
      }
      if (canPlaceNode(nx, ny, 76)) {
        ringNodes.push({ node: createNode(nx, ny, 'ring'), angle });
      }
    }

    // Connect ring loop with gentle outward bows so it sweeps like a real boulevard
    for (let i = 0; i < ringNodes.length; i++) {
      const cur = ringNodes[i].node;
      const nxt = ringNodes[(i + 1) % ringNodes.length].node;
      const bowDir = rand() > 0.25 ? 1 : -1;
      // Choose outward orientation relative to hub
      const mx = (cur.x + nxt.x) * 0.5;
      const my = (cur.y + nxt.y) * 0.5;
      const dx = nxt.x - cur.x;
      const dy = nxt.y - cur.y;
      const cross = dx * (my - hub.y) - dy * (mx - hub.x);
      const sign = cross > 0 ? -1 : 1;
      tryAddEdge(cur, nxt, sign * bowDir * (14 + rand() * 18));
    }

    // 3. Asymmetric Primary Spokes from Hub -> Ring (NOT every node, avoiding spiderweb)
    const spokeTargetCount = size === 'small' ? 3 : 4;
    const step = Math.max(1, Math.floor(ringNodes.length / spokeTargetCount));
    const spokeSet = new Set();
    for (let i = 0; i < ringNodes.length && spokeSet.size < spokeTargetCount; i += step) {
      spokeSet.add(i);
    }
    if (spokeSet.size < 3 && ringNodes.length >= 3) {
      for (let i = 0; i < ringNodes.length && spokeSet.size < 3; i++) spokeSet.add(i);
    }
    for (const idx of spokeSet) {
      tryAddEdge(hub, ringNodes[idx].node, (rand() - 0.5) * 24);
    }

    // 4. Outer Organic Branches & Neighborhood Loops
    const outerNodes = [];
    for (let i = 0; i < ringNodes.length; i++) {
      if (size !== 'small' && rand() < 0.14) continue;
      const { node: rn, angle } = ringNodes[i];
      const outAngle = angle + (rand() - 0.5) * 0.52;
      const branchLen = Math.min(innerW, innerH) * (0.24 + rand() * 0.14);
      const ox = rn.x + Math.cos(outAngle) * branchLen * 1.18;
      const oy = rn.y + Math.sin(outAngle) * branchLen * 0.92;
      if (canPlaceNode(ox, oy, 78)) {
        const on = createNode(ox, oy, 'outer');
        if (tryAddEdge(rn, on, (rand() - 0.5) * 26)) {
          outerNodes.push({ node: on, angle: outAngle, parent: rn });
        } else {
          // Remove orphan if edge blocked
          nodes.pop();
          nodeById.delete(on.id);
          graphAdj.delete(on.id);
        }
      }
    }

    // Add outer corner extension nodes where wide margins leave countryside room
    const cornerSeeds = [
      { x: minX + innerW * 0.08, y: minY + innerH * 0.12 },
      { x: maxX - innerW * 0.08, y: minY + innerH * 0.14 },
      { x: minX + innerW * 0.09, y: maxY - innerH * 0.10 },
      { x: maxX - innerW * 0.09, y: maxY - innerH * 0.10 }
    ];
    for (const cs of cornerSeeds) {
      if (size === 'small' && rand() < 0.45) continue;
      const cx = cs.x + (rand() - 0.5) * 52;
      const cy = cs.y + (rand() - 0.5) * 44;
      if (!canPlaceNode(cx, cy, 88)) continue;
      let nearest = null;
      let nearestD = Infinity;
      for (const n of nodes) {
        if (n.id === hub.id) continue;
        const d = dist(cx, cy, n.x, n.y);
        if (d < nearestD) {
          nearestD = d;
          nearest = n;
        }
      }
      if (nearest && nearestD < 245) {
        const cn = createNode(cx, cy, 'outer');
        if (tryAddEdge(nearest, cn, (rand() - 0.5) * 24)) {
          outerNodes.push({ node: cn, angle: Math.atan2(cy - hub.y, cx - hub.x), parent: nearest });
        } else {
          nodes.pop();
          nodeById.delete(cn.id);
          graphAdj.delete(cn.id);
        }
      }
    }

    // Connect a few neighboring outer nodes into organic crescents (forming wedge blocks, NOT rectangles!)
    outerNodes.sort((a, b) => a.angle - b.angle);
    for (let i = 0; i < outerNodes.length; i++) {
      if (rand() < 0.34) continue; // leave natural gaps / countryside inlets!
      const a = outerNodes[i].node;
      const b = outerNodes[(i + 1) % outerNodes.length].node;
      if (dist(a.x, a.y, b.x, b.y) < (size === 'large' ? 320 : 275)) {
        tryAddEdge(a, b, (rand() - 0.5) * 32);
      }
    }

    // 5. Add 1-3 Charming Cul-de-sac Lanes inside open quadrants
    const culTarget = size === 'small' ? 1 : size === 'city' ? 3 : 2;
    let culAdded = 0;
    const baseCandidates = [...ringNodes.map(r => r.node), ...outerNodes.map(o => o.node)];
    for (let attempt = 0; attempt < 24 && culAdded < culTarget; attempt++) {
      const parent = baseCandidates[Math.floor(rand() * baseCandidates.length)];
      if (!parent || (graphAdj.get(parent.id) || []).length >= 4) continue;
      const ang = rand() * Math.PI * 2;
      const len = 84 + rand() * 34;
      const tx = parent.x + Math.cos(ang) * len;
      const ty = parent.y + Math.sin(ang) * len;
      if (!canPlaceNode(tx, ty, 78)) continue;
      const tip = createNode(tx, ty, 'cul');
      if (tryAddEdge(parent, tip, (rand() - 0.5) * 18)) {
        culAdded++;
      } else {
        nodes.pop();
        nodeById.delete(tip.id);
        graphAdj.delete(tip.id);
      }
    }

    // 6. Connect Map-Edge Portals so Main Roads span edge-to-edge (no isolated town!)
    const coreNodes = [...nodes];
    function pickExtremeNode(scoreFn) {
      let best = null;
      let bestVal = -Infinity;
      for (const n of coreNodes) {
        const val = scoreFn(n);
        if (val > bestVal) {
          bestVal = val;
          best = n;
        }
      }
      return best;
    }

    const portalSpec = [
      { anchor: pickExtremeNode(n => -n.x), target: n => ({ x: 0, y: clamp(n.y + (rand() - 0.5) * 32, M + 72, H - M - 52) }) },
      { anchor: pickExtremeNode(n => n.x),  target: n => ({ x: W, y: clamp(n.y + (rand() - 0.5) * 32, M + 72, H - M - 52) }) },
      { anchor: pickExtremeNode(n => -n.y), target: n => ({ x: clamp(n.x + (rand() - 0.5) * 28, M + 90, W - M - 90), y: 0 }) },
      { anchor: pickExtremeNode(n => n.y),  target: n => ({ x: clamp(n.x + (rand() - 0.5) * 28, M + 90, W - M - 90), y: H }) }
    ];

    const portalNodes = [];
    for (const ps of portalSpec) {
      if (!ps.anchor) continue;
      const pt = ps.target(ps.anchor);
      const pn = { id: `o_${nCounter++}`, x: pt.x, y: pt.y, kind: 'portal' };
      nodes.push(pn);
      nodeById.set(pn.id, pn);
      graphAdj.set(pn.id, []);
      const seg = makeCurvedSegment(ps.anchor, pn, (rand() - 0.5) * 16);
      const road = { id: `${ps.anchor.id}-${pn.id}`, a: ps.anchor.id, b: pn.id, pts: seg.pts, cp: seg.cp, name: '', key: '', len: seg.len, isMain: true, isPortal: true };
      roads.push(road);
      edgeSet.add(edgeKey(ps.anchor.id, pn.id));
      graphAdj.get(ps.anchor.id).push({ to: pn.id, w: seg.len, road });
      graphAdj.get(pn.id).push({ to: ps.anchor.id, w: seg.len, road });
      portalNodes.push(pn);
    }

    // 7. Guarantee Connectivity via BFS from hub
    const visited = new Set([hub.id]);
    const queue = [hub.id];
    while (queue.length) {
      const cur = queue.shift();
      for (const e of graphAdj.get(cur) || []) {
        if (!visited.has(e.to)) {
          visited.add(e.to);
          queue.push(e.to);
        }
      }
    }
    for (const n of nodes) {
      if (visited.has(n.id)) continue;
      let best = null;
      let bestD = Infinity;
      for (const vid of visited) {
        const vn = nodeById.get(vid);
        const d = dist(n.x, n.y, vn.x, vn.y);
        if (d < bestD) {
          bestD = d;
          best = vn;
        }
      }
      if (best && tryAddEdge(n, best, 0, true)) visited.add(n.id);
    }

    // Highlight continuous cross-town Main Road arteries (West<->East and North<->South)
    if (portalNodes.length === 4) {
      markMainShortestPath(portalNodes[0].id, portalNodes[1].id, nodes, graphAdj);
      markMainShortestPath(portalNodes[2].id, portalNodes[3].id, nodes, graphAdj);
    }

    // 8. Continuous Flow-Based Street Naming (chains smooth segments!)
    const unassigned = new Set(roads);
    const streetEntries = [];
    let stIdx = 0;

    function extendChain(chain, startNodeId, prevRoad, reverse) {
      let curNodeId = startNodeId;
      let curRoad = prevRoad;
      for (let stepIdx = 0; stepIdx < 3; stepIdx++) {
        const curNode = nodeById.get(curNodeId);
        const otherId = curRoad.a === curNodeId ? curRoad.b : curRoad.a;
        const otherNode = nodeById.get(otherId);
        const inDx = curNode.x - otherNode.x;
        const inDy = curNode.y - otherNode.y;
        const inLen = Math.hypot(inDx, inDy) || 1;

        let bestEdge = null;
        let bestDot = 0.42; // ~65° max bend for continuing street name
        for (const adj of graphAdj.get(curNodeId) || []) {
          if (!unassigned.has(adj.road)) continue;
          const nxtNode = nodeById.get(adj.to);
          const outDx = nxtNode.x - curNode.x;
          const outDy = nxtNode.y - curNode.y;
          const outLen = Math.hypot(outDx, outDy) || 1;
          const dot = (inDx * outDx + inDy * outDy) / (inLen * outLen);
          if (dot > bestDot) {
            bestDot = dot;
            bestEdge = adj;
          }
        }
        if (!bestEdge) break;
        unassigned.delete(bestEdge.road);
        if (reverse) chain.unshift(bestEdge.road);
        else chain.push(bestEdge.road);
        curRoad = bestEdge.road;
        curNodeId = bestEdge.to;
      }
    }

    while (unassigned.size > 0) {
      const seedRoad = unassigned.values().next().value;
      unassigned.delete(seedRoad);
      const chain = [seedRoad];
      extendChain(chain, seedRoad.b, seedRoad, false);
      extendChain(chain, seedRoad.a, seedRoad, true);
      const key = `S_${stIdx}`;
      const name = state.streetNamesOverride[key] || shuffledStreets[stIdx % shuffledStreets.length];
      streetEntries.push({ key, name });
      for (const rd of chain) {
        rd.key = key;
        rd.name = name;
      }
      stIdx++;
    }

    // 9. Identify Cul-de-sac Turning Circles (degree-1 non-portal endpoints)
    const culDeSacs = [];
    for (const n of nodes) {
      if (n.kind === 'portal') continue;
      if ((graphAdj.get(n.id) || []).length === 1) {
        if (riverPts.length === 0 || distToPolyline(n.x, n.y, riverPts) > riverWidth * 0.72) {
          culDeSacs.push({ x: n.x, y: n.y, id: n.id });
        }
      }
    }

    return {
      nodes, nodeById, roads, graphAdj, streetEntries, culDeSacs,
      roundaboutNode: state.overlays.roundabout ? hub : null
    };
  }

  function smoothPathD(pts) {
    if (pts.length < 2) return '';
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    if (pts.length === 2) return `${d} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2;
      const my = (pts[i].y + pts[i + 1].y) / 2;
      d += ` Q ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
    }
    const last = pts[pts.length - 1];
    return `${d} L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  }

  /* =========================================
     5. PROCEDURAL MAP GENERATOR
     ========================================= */
  function generateTownData() {
    const rand = mulberry32(hashSeed(state.seed));
    const cfg = MAP_SIZES[state.size];
    const W = cfg.w;
    const H = cfg.h;
    const M = cfg.margin;
    const innerW = W - M * 2;
    const innerH = H - M * 2;
    const isUneven = state.layout === 'uneven';

    // 1. River Polyline (generated first so organic hub stays clear of river)
    const riverPts = [];
    const riverWidth = 42;
    if (state.river === 'straight') {
      const rx = W * (0.62 + (rand() - 0.5) * 0.14);
      riverPts.push({ x: rx, y: 0 }, { x: rx, y: H * 0.33 }, { x: rx, y: H * 0.66 }, { x: rx, y: H });
    } else if (state.river === 'winding') {
      const baseX = W * (0.58 + (rand() - 0.5) * 0.18);
      const amp = 62 + rand() * 34;
      const steps = 10;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = Math.max(M + 48, Math.min(W - M - 48, baseX + Math.sin(t * Math.PI * 2 + rand() * 0.25) * amp));
        riverPts.push({ x, y: t * H });
      }
    }

    // 2. Road Network: Grid ('tidy') | Town ('mixed') | Organic ('uneven')
    const { cols, rows } = cfg;
    const isMixed = state.layout === 'mixed';
    const isCurvedLayout = isUneven;
    const shuffledStreets = [...STREET_POOL].sort(() => rand() - 0.5);
    let nodes = [];
    let nodeById = new Map();
    let roads = [];
    let graphAdj = new Map();
    let streetEntries = [];
    let culDeSacs = [];
    let roundaboutNode = null;
    let hNames = [];
    let vNames = [];
    const nodeGrid = [];

    if (isUneven) {
      const org = buildOrganicNetwork({ W, H, M, rand, size: state.size, shuffledStreets, riverPts, riverWidth });
      nodes = org.nodes;
      nodeById = org.nodeById;
      roads = org.roads;
      graphAdj = org.graphAdj;
      streetEntries = org.streetEntries;
      culDeSacs = org.culDeSacs;
      roundaboutNode = org.roundaboutNode;
    } else {
      for (let r = 0; r <= rows; r++) {
        const rowArr = [];
        for (let c = 0; c <= cols; c++) {
          let x = M + 26 + (innerW - 52) * (c / cols);
          let y = M + 48 + (innerH - 72) * (r / rows);
          const node = { id: `n_${r}_${c}`, r, c, x, y };
          nodes.push(node);
          nodeById.set(node.id, node);
          rowArr.push(node);
        }
        nodeGrid.push(rowArr);
      }

      const midR = Math.floor(rows / 2);
      const midC = Math.floor(cols / 2);

      let sIdx = 0;
      for (let r = 0; r <= rows; r++) {
        const key = `H_${r}`;
        const name = state.streetNamesOverride[key] || shuffledStreets[sIdx++ % shuffledStreets.length];
        hNames.push(name);
        streetEntries.push({ key, name });
      }
      for (let c = 0; c <= cols; c++) {
        const key = `V_${c}`;
        const name = state.streetNamesOverride[key] || shuffledStreets[sIdx++ % shuffledStreets.length];
        vNames.push(name);
        streetEntries.push({ key, name });
      }

      for (const n of nodes) graphAdj.set(n.id, []);
      const addRoad = (n1, n2, name, key, isMain = false, isPortal = false) => {
        const cp = null;
        const pts = [{ x: n1.x, y: n1.y }, { x: n2.x, y: n2.y }];
        const len = dist(n1.x, n1.y, n2.x, n2.y);
        const road = { id: `${n1.id}-${n2.id}`, a: n1.id, b: n2.id, pts, cp, name, key, len, isMain, isPortal };
        roads.push(road);
        graphAdj.get(n1.id).push({ to: n2.id, w: len, road });
        graphAdj.get(n2.id).push({ to: n1.id, w: len, road });
      };

      // In 'mixed' (Town) mode, drop 1-2 non-main interior edges to form L-shaped blocks & T-junctions
      const skipSet = new Set();
      if (isMixed) {
        const dropCandidates = [];
        for (let r = 0; r <= rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (r !== midR && r > 0 && r < rows) dropCandidates.push(`H_${r}_${c}`);
          }
        }
        for (let c = 0; c <= cols; c++) {
          for (let r = 0; r < rows; r++) {
            if (c !== midC && c > 0 && c < cols) dropCandidates.push(`V_${c}_${r}`);
          }
        }
        const dropTarget = state.size === 'city' ? 7 : state.size === 'large' ? 5 : state.size === 'medium' ? 3 : 2;
        for (let i = 0; i < dropTarget && dropCandidates.length > 0; i++) {
          const pick = Math.floor(rand() * dropCandidates.length);
          skipSet.add(dropCandidates.splice(pick, 1)[0]);
        }
      }

      for (let r = 0; r <= rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (skipSet.has(`H_${r}_${c}`)) continue;
          addRoad(nodeGrid[r][c], nodeGrid[r][c + 1], hNames[r], `H_${r}`, r === midR, false);
        }
      }
      for (let c = 0; c <= cols; c++) {
        for (let r = 0; r < rows; r++) {
          if (skipSet.has(`V_${c}_${r}`)) continue;
          addRoad(nodeGrid[r][c], nodeGrid[r + 1][c], vNames[c], `V_${c}`, c === midC, false);
        }
      }

      // Connect Main E-W & N-S Arterials edge-to-edge so the town is NEVER isolated
      const makePortal = (id, x, y) => {
        const n = { id, x, y, kind: 'portal' };
        nodes.push(n);
        nodeById.set(n.id, n);
        graphAdj.set(n.id, []);
        return n;
      };
      const wPortal = makePortal('p_w', 0, nodeGrid[midR][0].y);
      const ePortal = makePortal('p_e', W, nodeGrid[midR][cols].y);
      const nPortal = makePortal('p_n', nodeGrid[0][midC].x, 0);
      const sPortal = makePortal('p_s', nodeGrid[rows][midC].x, H);
      addRoad(wPortal, nodeGrid[midR][0], hNames[midR], `H_${midR}`, true, true);
      addRoad(nodeGrid[midR][cols], ePortal, hNames[midR], `H_${midR}`, true, true);
      addRoad(nPortal, nodeGrid[0][midC], vNames[midC], `V_${midC}`, true, true);
      addRoad(nodeGrid[rows][midC], sPortal, vNames[midC], `V_${midC}`, true, true);

      // Verify connectivity (safety fallback for dropped edges in 'mixed')
      const hub = nodeGrid[midR][midC];
      const visited = new Set([hub.id]);
      const queue = [hub.id];
      while (queue.length) {
        const cur = queue.shift();
        for (const e of graphAdj.get(cur) || []) {
          if (!visited.has(e.to)) {
            visited.add(e.to);
            queue.push(e.to);
          }
        }
      }
      for (const n of nodes) {
        if (visited.has(n.id)) continue;
        let best = null;
        let bestD = Infinity;
        for (const vid of visited) {
          const vn = nodeById.get(vid);
          const d = dist(n.x, n.y, vn.x, vn.y);
          if (d < bestD) { bestD = d; best = vn; }
        }
        if (best) {
          addRoad(n, best, hNames[midR], `H_${midR}`, false, false);
          visited.add(n.id);
        }
      }

      roundaboutNode = state.overlays.roundabout ? hub : null;
    }

    // 3. Train Line & Station (gentle sweep on organic maps, picks clearest track spot)
    const trainPts = [];
    let trainStationPos = null;
    if (state.train) {
      const tyStart = H * (isUneven ? (0.68 + rand() * 0.14) : (0.76 - (rand() - 0.5) * 0.08));
      const tyEnd = H * (isUneven ? (0.66 + rand() * 0.16) : tyStart / H);
      const steps = 8;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const baseLine = tyStart + (tyEnd - tyStart) * t;
        trainPts.push({
          x: t * W,
          y: baseLine + Math.sin(t * Math.PI * 1.4) * (isUneven ? 24 : 10)
        });
      }
      let bestIdx = Math.floor(steps * 0.35);
      let bestScore = -1;
      for (let i = 2; i <= steps - 2; i++) {
        const p = trainPts[i];
        const riverDist = riverPts.length > 1 ? distToPolyline(p.x, p.y - 34, riverPts) : 200;
        const roadDist = Math.min(...roads.map(rd => distToPolyline(p.x, p.y - 34, rd.pts)));
        const culDist = culDeSacs.length ? Math.min(...culDeSacs.map(cd => dist(p.x, p.y - 34, cd.x, cd.y))) : 120;
        const score = Math.min(riverDist, 120) + Math.min(roadDist, 60) + Math.min(culDist, 50);
        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      const pPrev = trainPts[Math.max(0, bestIdx - 1)];
      const pNext = trainPts[Math.min(steps, bestIdx + 1)];
      trainStationPos = {
        x: trainPts[bestIdx].x,
        y: trainPts[bestIdx].y - 34,
        angle: Math.atan2(pNext.y - pPrev.y, pNext.x - pPrev.x) * (180 / Math.PI)
      };
    }

    // 6. Intersections: Road Bridges, Rail Bridges, Level Crossings
    const roadBridges = [];
    const railBridges = [];
    const levelCrossings = [];

    if (riverPts.length > 1) {
      for (const rd of roads) {
        for (let i = 0; i < rd.pts.length - 1; i++) {
          for (let j = 0; j < riverPts.length - 1; j++) {
            const hit = segIntersect(rd.pts[i], rd.pts[i + 1], riverPts[j], riverPts[j + 1]);
            if (hit) roadBridges.push(hit);
          }
        }
      }
      if (trainPts.length > 1) {
        for (let i = 0; i < trainPts.length - 1; i++) {
          for (let j = 0; j < riverPts.length - 1; j++) {
            const hit = segIntersect(trainPts[i], trainPts[i + 1], riverPts[j], riverPts[j + 1]);
            if (hit) railBridges.push(hit);
          }
        }
      }
    }

    if (trainPts.length > 1) {
      for (const rd of roads) {
        for (let i = 0; i < rd.pts.length - 1; i++) {
          for (let j = 0; j < trainPts.length - 1; j++) {
            const hit = segIntersect(rd.pts[i], rd.pts[i + 1], trainPts[j], trainPts[j + 1]);
            if (hit) levelCrossings.push(hit);
          }
        }
      }
    }

    // 7. Building Placement
    let buildings = [];
    if (Array.isArray(state.customBuildings)) {
      buildings = state.customBuildings;
    } else {
      const densityFactor = state.density === 'sparse' ? 0.48 : state.density === 'busy' ? 0.86 : 0.68;
      const enabledDefs = CATALOG
        .filter(c => enabledTypeSet.has(c.id))
        .sort((a, b) => b.priority - a.priority);

      if (trainStationPos) {
        let nearestRoadName = 'Station Way';
        let nearestRoadDist = Infinity;
        let anchorPt = null;
        for (const rd of roads) {
          const hit = nearestPointOnPolyline(trainStationPos.x, trainStationPos.y, rd.pts);
          if (hit.d < nearestRoadDist) {
            nearestRoadDist = hit.d;
            nearestRoadName = rd.name;
            anchorPt = hit.pt;
          }
        }
        buildings.push({
          id: 'b_station',
          type: 'station',
          name: 'Train Station',
          cat: 'Civic',
          color: '#fef08a',
          roof: '#0284c7',
          icon: '🚉',
          x: trainStationPos.x,
          y: trainStationPos.y,
          w: 72,
          h: 34,
          angle: trainStationPos.angle,
          street: nearestRoadDist < 120 ? nearestRoadName : 'Station Way',
          anchorX: anchorPt && nearestRoadDist < 140 ? anchorPt.x : null,
          anchorY: anchorPt && nearestRoadDist < 140 ? anchorPt.y : null
        });
      }

      const isPacked = state.density === 'packed';
      const padX = isPacked ? 4 : 9;
      const padY = isPacked ? 12 : 17;
      const curbPad = isPacked ? 3 : 5;
      const isClear = (x, y, w, h, angleDeg = 0) => {
        const hw = w * 0.5;
        const hh = h * 0.5;
        if (x - hw < M + 10 || x + hw > W - M - 10 || y - hh < M + 24 || y + hh + 12 > H - M - 10) return false;
        if (roundaboutNode && dist(x, y, roundaboutNode.x, roundaboutNode.y) < 34 + Math.max(hw, hh) + (isPacked ? 6 : 10)) return false;
        for (const cd of culDeSacs) {
          if (dist(x, y, cd.x, cd.y) < 28 + Math.max(hw, hh) + (isPacked ? 3 : 6)) return false;
        }
        if (riverPts.length > 1 && distToPolyline(x, y, riverPts) < riverWidth * 0.62 + Math.min(hw, hh) + (isPacked ? 3 : 6)) return false;
        if (trainPts.length > 1 && distToPolyline(x, y, trainPts) < 16 + hh + (isPacked ? 4 : 8)) return false;
        for (const rd of roads) {
          const clearance = roadHalfWidth(rd) + roadNormalHalfExtent(rd, w, h, angleDeg) + (isPacked ? 1.5 : 3);
          if (distToPolyline(x, y, rd.pts) < clearance) return false;
        }
        for (const b of buildings) {
          const minDx = (w + b.w) * 0.5 + padX;
          const minDy = (h + b.h) * 0.5 + padY; // extra vertical gap for label pill
          if (Math.abs(x - b.x) < minDx && Math.abs(y - b.y) < minDy) return false;
          if (dist(x, y, b.x, b.y) < Math.min(w, h) * 0.45 + Math.min(b.w, b.h) * 0.45 + (isPacked ? 3 : 6)) return false;
        }
        // Keep away from Map Key corner (bottom-left)
        if (state.overlays.legend && x - hw < 204 && y + hh > H - 86) return false;
        // Keep away from Compass corner (top-right)
        if (state.overlays.compass && x + hw > W - 82 && y - hh < 82) return false;
        return true;
      };

      // Every building MUST attach directly to a road segment (never floating in empty grass!)
      const lotStep = isPacked ? 50 : 72;
      const lots = [];
      for (const rd of roads) {
        if (rd.isPortal) continue; // Keep edge entrance highways scenic & unobstructed
        const pts = rd.pts;
        if (pts.length < 2) continue;
        if (isCurvedLayout && pts.length > 2) {
          const steps = Math.max(1, Math.floor(rd.len / lotStep));
          for (let i = 1; i <= steps; i++) {
            const idx = Math.min(pts.length - 2, Math.max(1, Math.round((i / (steps + 1)) * (pts.length - 1))));
            const prevP = pts[idx - 1];
            const nextP = pts[idx + 1];
            const dx = nextP.x - prevP.x;
            const dy = nextP.y - prevP.y;
            const segLen = Math.hypot(dx, dy) || 1;
            const nx = -dy / segLen;
            const ny = dx / segLen;
            let angle = Math.atan2(dy, dx) * (180 / Math.PI);
            if (angle > 90) angle -= 180;
            if (angle < -90) angle += 180;
            angle = Math.max(-36, Math.min(36, angle));
            lots.push({ bx: pts[idx].x, by: pts[idx].y, nx, ny, rd, angle, street: rd.name, side: 1 });
            lots.push({ bx: pts[idx].x, by: pts[idx].y, nx, ny, rd, angle, street: rd.name, side: -1 });
          }
        } else {
          const p0 = pts[0];
          const p1 = pts[pts.length - 1];
          const dx = p1.x - p0.x;
          const dy = p1.y - p0.y;
          const len = Math.hypot(dx, dy);
          if (len < (isPacked ? 60 : 78)) continue;
          const nx = -dy / len;
          const ny = dx / len;
          const steps = Math.max(2, Math.floor(len / lotStep));
          for (let i = 1; i <= steps; i++) {
            const t = i / (steps + 1);
            const bx = p0.x + dx * t;
            const by = p0.y + dy * t;
            lots.push({ bx, by, nx, ny, rd, angle: 0, street: rd.name, side: 1 });
            lots.push({ bx, by, nx, ny, rd, angle: 0, street: rd.name, side: -1 });
          }
        }
      }

      // Deterministic seeded Fisher-Yates shuffle
      for (let i = lots.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        const tmp = lots[i];
        lots[i] = lots[j];
        lots[j] = tmp;
      }

      const targetCount = state.density === 'packed'
        ? Math.max(6, Math.round(lots.length * 0.80))
        : state.density === 'busy'
          ? Math.max(6, Math.round(lots.length * 0.65))
          : state.density === 'sparse'
            ? Math.max(4, Math.round(lots.length * 0.20))
            : Math.max(6, Math.round(lots.length * 0.40));
      let bCounter = 1;

      // District-aware lot scoring (downtown hub for Civic/Shops, outskirts for Farm/Parks, side streets for Homes)
      const hubRef = roundaboutNode || { x: W * 0.5, y: H * 0.5 };
      const maxHubDist = Math.hypot(innerW * 0.5, innerH * 0.5) || 1;
      for (const lot of lots) {
        lot.hubDist = dist(lot.bx, lot.by, hubRef.x, hubRef.y) / maxHubDist;
        lot.jitter = rand() * 0.35;
      }

      const sortLotsForDef = (def) => {
        if (DOWNTOWN_TYPES.has(def.id)) {
          return [...lots].sort((a, b) => (a.hubDist - (a.rd.isMain ? 0.24 : 0) + a.jitter) - (b.hubDist - (b.rd.isMain ? 0.24 : 0) + b.jitter));
        }
        if (OUTSKIRTS_TYPES.has(def.id)) {
          return [...lots].sort((a, b) => (b.hubDist + a.jitter) - (a.hubDist + b.jitter));
        }
        return lots;
      };

      const tryPlaceDef = (def, pool = lots) => {
        for (const lot of pool) {
          const curbGap = roadHalfWidth(lot.rd) + roadNormalHalfExtent(lot.rd, def.w, def.h, lot.angle) + curbPad;
          const x = lot.bx + lot.nx * curbGap * lot.side;
          const y = lot.by + lot.ny * curbGap * lot.side;
          if (isClear(x, y, def.w, def.h, lot.angle)) {
            buildings.push({
              id: `b_${bCounter++}`,
              type: def.id,
              name: def.name,
              cat: def.cat,
              color: def.color,
              roof: def.roof,
              icon: def.icon,
              x,
              y,
              w: def.w,
              h: def.h,
              angle: lot.angle,
              street: lot.street,
              anchorX: lot.bx,
              anchorY: lot.by
            });
            return true;
          }
        }
        return false;
      };

      for (const def of enabledDefs) {
        if (buildings.length >= targetCount) break;
        if (def.id === 'house' || def.id === 'forest' || def.id === 'garden') continue;
        tryPlaceDef(def, sortLotsForDef(def));
      }

      // Repeat realistic urban infill in City or Packed mode
      if (state.size === 'city' || isPacked) {
        const repeatPlan = state.size === 'city' && isPacked
          ? [['apartment', 10], ['cafe', 4], ['bakery', 3], ['pharmacy', 2], ['busstop', 5], ['parking', 4], ['supermarket', 2], ['park', 2], ['garden', 2]]
          : state.size === 'city'
            ? [['apartment', 5], ['cafe', 2], ['busstop', 3], ['parking', 2], ['supermarket', 1], ['bakery', 1], ['pharmacy', 1], ['park', 1], ['garden', 1]]
            : [['apartment', 3], ['cafe', 2], ['bakery', 1], ['busstop', 2], ['parking', 1]];
        for (const [tid, extraCount] of repeatPlan) {
          if (!enabledTypeSet.has(tid)) continue;
          const def = CATALOG_MAP.get(tid);
          if (!def) continue;
          const pool = sortLotsForDef(def);
          for (let k = 0; k < extraCount && buildings.length < targetCount; k++) {
            tryPlaceDef(def, pool);
          }
        }
      }

      if (enabledTypeSet.has('house')) {
        const houseDef = CATALOG_MAP.get('house');
        const houseLots = [...lots].sort((a, b) => ((a.rd.isMain ? 0.35 : 0) + a.jitter) - ((b.rd.isMain ? 0.35 : 0) + b.jitter));
        for (const lot of houseLots) {
          if (buildings.length >= targetCount) break;
          const curbGap = roadHalfWidth(lot.rd) + roadNormalHalfExtent(lot.rd, houseDef.w, houseDef.h, lot.angle) + curbPad;
          const x = lot.bx + lot.nx * curbGap * lot.side;
          const y = lot.by + lot.ny * curbGap * lot.side;
          if (isClear(x, y, houseDef.w, houseDef.h, lot.angle)) {
            buildings.push({
              id: `b_${bCounter++}`,
              type: 'house',
              name: 'House',
              cat: 'Homes',
              color: '#fef3c7',
              roof: HOUSE_COLORS[Math.floor(rand() * HOUSE_COLORS.length)],
              icon: '🏠',
              x,
              y,
              w: houseDef.w,
              h: houseDef.h,
              angle: lot.angle,
              street: lot.street,
              anchorX: lot.bx,
              anchorY: lot.by
            });
          }
        }
      }
    }

    const buildingById = new Map(buildings.map(b => [b.id, b]));

    // 8. Trees, Boulevard Street Trees, Ambient Road Cars & Riverboat
    const trees = [];
    if (state.overlays.trees) {
      const treeAttempts = state.size === 'city' ? 210 : state.size === 'large' ? 120 : state.size === 'medium' ? 88 : 55;
      for (let i = 0; i < treeAttempts; i++) {
        const tx = M + 18 + rand() * (innerW - 36);
        const ty = M + 42 + rand() * (innerH - 58);
        if (riverPts.length > 1 && distToPolyline(tx, ty, riverPts) < riverWidth * 0.72 + 10) continue;
        if (trainPts.length > 1 && distToPolyline(tx, ty, trainPts) < 26) continue;
        if (roundaboutNode && dist(tx, ty, roundaboutNode.x, roundaboutNode.y) < 42) continue;
        let blocked = false;
        for (const rd of roads) {
          if (distToPolyline(tx, ty, rd.pts) < roadHalfWidth(rd) + 8) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;
        for (const b of buildings) {
          if (dist(tx, ty, b.x, b.y) < Math.max(b.w, b.h) * 0.58 + 10) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          trees.push({ x: tx, y: ty, s: 0.75 + rand() * 0.52, kind: rand() > 0.35 ? 'round' : 'pine' });
        }
      }

      // Boulevard trees neatly flanking open stretches of Main Roads
      for (const rd of roads) {
        if (!rd.isMain || rd.len < 120 || rd.pts.length < 2) continue;
        const midIdx = Math.floor(rd.pts.length / 2);
        const pPrev = rd.pts[Math.max(0, midIdx - 1)];
        const pNext = rd.pts[Math.min(rd.pts.length - 1, midIdx + 1)];
        const dx = pNext.x - pPrev.x;
        const dy = pNext.y - pPrev.y;
        const sl = Math.hypot(dx, dy) || 1;
        const nx = -dy / sl;
        const ny = dx / sl;
        const base = getRoadMidpoint(rd);
        for (const side of [-1, 1]) {
          const tx = base.x + nx * 27 * side;
          const ty = base.y + ny * 27 * side;
          if (tx < M || tx > W - M || ty < M + 32 || ty > H - M) continue;
          if (riverPts.length > 1 && distToPolyline(tx, ty, riverPts) < riverWidth * 0.8 + 8) continue;
          if (trainPts.length > 1 && distToPolyline(tx, ty, trainPts) < 26) continue;
          if (roundaboutNode && dist(tx, ty, roundaboutNode.x, roundaboutNode.y) < 46) continue;
          if (buildings.some(b => dist(tx, ty, b.x, b.y) < Math.max(b.w, b.h) * 0.62 + 8)) continue;
          trees.push({ x: tx, y: ty, s: 0.62, kind: 'round' });
        }
      }
    }

    // Ambient lane-aligned miniature cars (static, crisp in print/SVG/PNG, zero rAF cost)
    const cars = [];
    const baseCars = state.size === 'city' ? 14 : state.size === 'large' ? 8 : state.size === 'medium' ? 6 : 3;
    const carTarget = state.density === 'packed' ? baseCars + (state.size === 'city' ? 8 : 4) : state.density === 'busy' ? baseCars + 2 : baseCars;
    const carRoads = roads.filter(rd => rd.len > 100);
    for (let i = 0; i < carRoads.length && cars.length < carTarget; i++) {
      const rd = carRoads[Math.floor((i * 7 + rand() * carRoads.length) % carRoads.length)];
      const p0 = rd.pts[0];
      const p1 = rd.pts[rd.pts.length - 1];
      const mid = getRoadMidpoint(rd);
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const sl = Math.hypot(dx, dy) || 1;
      const laneSign = rand() > 0.5 ? 1 : -1;
      const laneOffset = rd.isMain ? 5.5 : 4;
      const cx = mid.x + (-dy / sl) * laneOffset * laneSign;
      const cy = mid.y + (dx / sl) * laneOffset * laneSign;
      if (roundaboutNode && dist(cx, cy, roundaboutNode.x, roundaboutNode.y) < 44) continue;
      if (riverPts.length > 1 && distToPolyline(cx, cy, riverPts) < riverWidth * 0.72) continue;
      if (trainPts.length > 1 && distToPolyline(cx, cy, trainPts) < 28) continue;
      if (cars.some(c => dist(cx, cy, c.x, c.y) < 48)) continue;
      let ang = Math.atan2(dy, dx) * (180 / Math.PI);
      if (laneSign < 0) ang += 180;
      const speed = 0.08 + rand() * 0.09; // normalized segment fraction per second
      const t0 = 0.15 + rand() * 0.7;
      cars.push({
        x: cx, y: cy, ang, color: CAR_COLORS[Math.floor(rand() * CAR_COLORS.length)],
        ax: p0.x, ay: p0.y, bx: p1.x, by: p1.y, nx: -dy / sl, ny: dx / sl,
        laneOffset, laneSign, t: t0, speed
      });
    }

    // River name & boat position (picks clearest stretch away from bridges)
    const riverName = RIVER_NAMES[Math.floor(rand() * RIVER_NAMES.length)];
    let riverBoat = null;
    if (riverPts.length > 3) {
      let bestBoat = null;
      let bestD = -1;
      for (let i = 1; i < riverPts.length - 1; i++) {
        const pt = riverPts[i];
        if (pt.y < M + 36 || pt.y > H - M - 36) continue;
        const bDist = [...roadBridges, ...railBridges].reduce((m, br) => Math.min(m, dist(pt.x, pt.y, br.x, br.y)), 999);
        if (bDist > bestD) {
          bestD = bDist;
          bestBoat = { x: pt.x, y: pt.y, ang: Math.atan2(riverPts[i + 1].y - riverPts[i - 1].y, riverPts[i + 1].x - riverPts[i - 1].x) * (180 / Math.PI) };
        }
      }
      if (bestD > 42) riverBoat = bestBoat;
    }

    return {
      W, H, M, cols, rows, nodes, nodeById, roads, graphAdj, hNames, vNames,
      streetEntries, culDeSacs, roundaboutNode, riverPts, riverWidth, riverName, riverBoat,
      trainPts, roadBridges, railBridges, levelCrossings, buildings, buildingById, trees, cars
    };
  }

  /* =========================================
     6. SVG RENDERER & IDLE-FREE TRAIN LOOP
     ========================================= */
  function buildBannerSvg(w, name) {
    const label = (name || 'TOWN').toUpperCase();
    const bw = Math.max(180, label.length * 14 + 44);
    return `<g id="layer-banner" transform="translate(${w / 2}, 28)">
      <rect id="banner-rect" x="${-bw / 2}" y="-18" width="${bw}" height="34" rx="14" fill="#ff9f43" stroke="#1e293b" stroke-width="3"/>
      <text id="banner-text" x="0" y="5" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="18" fill="#1e293b" letter-spacing="1.2">${escapeText(label)}</text>
    </g>`;
  }

  function updateBannerInPlace() {
    const label = (state.townName || 'TOWN').toUpperCase();
    if (dom.printTownTitle) dom.printTownTitle.textContent = label;
    const textEl = document.getElementById('banner-text');
    const rectEl = document.getElementById('banner-rect');
    if (textEl && rectEl) {
      const bw = Math.max(180, label.length * 14 + 44);
      rectEl.setAttribute('x', String(-bw / 2));
      rectEl.setAttribute('width', String(bw));
      textEl.textContent = label;
    }
  }

  function renderMapSVG() {
    const svg = dom.townSvg;
    const d = currentMap;
    if (!svg || !d) return;

    svg.setAttribute('viewBox', `0 0 ${d.W} ${d.H}`);
    svg.setAttribute('width', String(d.W));
    svg.setAttribute('height', String(d.H));

    const parts = [
      `<defs>
        <pattern id="grassTex" width="60" height="60" patternUnits="userSpaceOnUse">
          <rect width="60" height="60" fill="#c7e8a9"/>
          <circle cx="10" cy="12" r="2.2" fill="#b7de94" opacity="0.65"/>
          <circle cx="42" cy="36" r="2.8" fill="#b1da8c" opacity="0.55"/>
          <circle cx="24" cy="48" r="1.8" fill="#d5f1bc" opacity="0.7"/>
          <path d="M 18 18 l 1 -3 m 2 3 l -0.5 -2.5 M 48 14 l 1 -3 m 2 3 l -0.5 -2.5 M 8 44 l 1 -3 m 2 3 l -0.5 -2.5" stroke="#8ebc6a" stroke-width="0.9" stroke-linecap="round" opacity="0.5"/>
          <circle cx="34" cy="20" r="0.8" fill="#fef08a" opacity="0.7"/>
          <circle cx="52" cy="50" r="0.7" fill="#fbcfe8" opacity="0.65"/>
        </pattern>
        <pattern id="kkAsphalt" width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill="transparent"/>
          <circle cx="3" cy="4" r="0.7" fill="#f8fafc" opacity="0.14"/>
          <circle cx="11" cy="2" r="0.6" fill="#0f172a" opacity="0.22"/>
          <circle cx="7" cy="10" r="0.8" fill="#0f172a" opacity="0.18"/>
          <circle cx="14" cy="12" r="0.6" fill="#f8fafc" opacity="0.12"/>
          <circle cx="2" cy="14" r="0.5" fill="#f8fafc" opacity="0.1"/>
        </pattern>
        <pattern id="kkRoofCorr" width="6" height="10" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="0" y2="10" stroke="#0f172a" stroke-width="1.2" opacity="0.28"/>
          <line x1="3" y1="0" x2="3" y2="10" stroke="#ffffff" stroke-width="0.7" opacity="0.18"/>
        </pattern>
        <linearGradient id="kkGlass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#e0f2fe"/>
          <stop offset="45%" stop-color="#38bdf8"/>
          <stop offset="100%" stop-color="#0284c7"/>
        </linearGradient>
        <linearGradient id="kkWaterSheen" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#0284c7"/>
          <stop offset="50%" stop-color="#38bdf8"/>
          <stop offset="100%" stop-color="#0369a1"/>
        </linearGradient>
      </defs>`,
      `<rect x="0" y="0" width="${d.W}" height="${d.H}" fill="url(#grassTex)"/>`,
      `<rect x="${d.M - 8}" y="${d.M - 8}" width="${d.W - (d.M - 8) * 2}" height="${d.H - (d.M - 8) * 2}" rx="18" fill="none" stroke="#1e293b" stroke-width="2" stroke-opacity="0.14"/>`
    ];

    // Grid Coordinates (expands to A-H x 1-6 for City!)
    if (state.overlays.gridCoords) {
      const letters = 'ABCDEFGHIJ';
      const gCols = state.size === 'city' ? 8 : 6;
      const gRows = state.size === 'city' ? 6 : 4;
      const cw = (d.W - d.M * 2) / gCols;
      const ch = (d.H - d.M * 2) / gRows;
      parts.push('<g opacity="0.55" font-family="JetBrains Mono, monospace" font-weight="700" font-size="11" fill="#334155">');
      for (let c = 0; c <= gCols; c++) {
        const x = d.M + c * cw;
        parts.push(`<line x1="${x}" y1="${d.M}" x2="${x}" y2="${d.H - d.M}" stroke="#1e293b" stroke-width="1" stroke-dasharray="4 6" opacity="0.22"/>`);
        if (c < gCols) parts.push(`<text x="${x + cw / 2}" y="${d.M - 16}" text-anchor="middle">${letters[c]}</text>`);
      }
      for (let r = 0; r <= gRows; r++) {
        const y = d.M + r * ch;
        parts.push(`<line x1="${d.M}" y1="${y}" x2="${d.W - d.M}" y2="${y}" stroke="#1e293b" stroke-width="1" stroke-dasharray="4 6" opacity="0.22"/>`);
        if (r < gRows) parts.push(`<text x="${d.M - 20}" y="${y + ch / 2 + 4}" text-anchor="middle">${r + 1}</text>`);
      }
      parts.push('</g>');
    }

    // Subtle District Ground Underlays (Downtown plaza, riverside meadow, residential lawns)
    parts.push('<g id="layer-zones" pointer-events="none">');
    if (d.riverPts.length > 1) {
      parts.push(`<path d="${smoothPathD(d.riverPts)}" fill="none" stroke="#b6df8f" stroke-width="${d.riverWidth + 56}" stroke-linecap="round" opacity="0.65"/>`);
    }
    const zoneCenter = d.roundaboutNode || { x: d.W * 0.5, y: d.H * 0.5 };
    parts.push(`<ellipse cx="${zoneCenter.x.toFixed(1)}" cy="${zoneCenter.y.toFixed(1)}" rx="${(d.W * 0.22).toFixed(1)}" ry="${(d.H * 0.20).toFixed(1)}" fill="#e5dfd0" opacity="0.38"/>`);
    for (const b of d.buildings) {
      if (b.type === 'park' || b.type === 'forest' || b.type === 'pond' || b.type === 'farm' || b.type === 'stadium') continue;
      if (b.cat === 'Civic' || b.cat === 'Shops') {
        parts.push(`<rect x="${(b.x - b.w * 0.62).toFixed(1)}" y="${(b.y - b.h * 0.62).toFixed(1)}" width="${(b.w * 1.24).toFixed(1)}" height="${(b.h * 1.24).toFixed(1)}" rx="10" transform="rotate(${(b.angle || 0).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)})" fill="#e2ddd1" opacity="0.58"/>`);
      } else if (b.type === 'house' || b.type === 'apartment') {
        parts.push(`<rect x="${(b.x - b.w * 0.72).toFixed(1)}" y="${(b.y - b.h * 0.72).toFixed(1)}" width="${(b.w * 1.44).toFixed(1)}" height="${(b.h * 1.44).toFixed(1)}" rx="10" transform="rotate(${(b.angle || 0).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)})" fill="#add987" stroke="#8ab867" stroke-width="1" opacity="0.72"/>`);
      }
    }
    parts.push('</g>');

    // River (layered depths + grassy/sandy banks + foam ripples + label + detailed sailboat)
    if (d.riverPts.length > 1) {
      const rd = smoothPathD(d.riverPts);
      parts.push(`<g id="layer-river">
        <path d="${rd}" fill="none" stroke="#9ec979" stroke-width="${d.riverWidth + 28}" stroke-linecap="round" opacity="0.6"/>
        <path d="${rd}" fill="none" stroke="#d4bc82" stroke-width="${d.riverWidth + 18}" stroke-linecap="round"/>
        <path d="${rd}" fill="none" stroke="#f3e5ab" stroke-width="${d.riverWidth + 12}" stroke-linecap="round"/>
        <path d="${rd}" fill="none" stroke="#7dd3fc" stroke-width="${d.riverWidth + 2}" stroke-linecap="round"/>
        <path d="${rd}" fill="none" stroke="#0369a1" stroke-width="${d.riverWidth - 4}" stroke-linecap="round"/>
        <path d="${rd}" fill="none" stroke="url(#kkWaterSheen)" stroke-width="${d.riverWidth - 12}" stroke-linecap="round"/>
        <path d="${rd}" fill="none" stroke="#7dd3fc" stroke-width="${Math.max(6, d.riverWidth - 26)}" stroke-linecap="round" opacity="0.45"/>
        <path class="water-ripple" d="${rd}" fill="none" stroke="#e0f2fe" stroke-width="2.4" stroke-dasharray="12 24" stroke-linecap="round" opacity="0.85"/>
        <path class="water-ripple" d="${rd}" fill="none" stroke="#bae6fd" stroke-width="1.4" stroke-dasharray="6 18" stroke-dashoffset="10" stroke-linecap="round" opacity="0.7"/>
      </g>`);
      if (d.riverBoat) {
        parts.push(`<g pointer-events="none" transform="translate(${d.riverBoat.x.toFixed(1)},${d.riverBoat.y.toFixed(1)}) rotate(${d.riverBoat.ang.toFixed(1)})">
          <path d="M -8 -2 L -20 -6 M -8 2 L -20 6" stroke="#e0f2fe" stroke-width="1.4" stroke-linecap="round" opacity="0.8"/>
          <ellipse cx="1.2" cy="2.6" rx="11.5" ry="5" fill="rgba(12,74,110,0.42)"/>
          <path d="M -11 -2.8 Q -1 -5.8 11.5 0 Q -1 5.8 -11 2.8 Z" fill="#b45309" stroke="#1e293b" stroke-width="1.2" stroke-linejoin="round"/>
          <path d="M -9.2 -2 Q -1 -4 9.2 0 Q -1 4 -9.2 2 Z" fill="#fde68a"/>
          <rect x="-5.5" y="-1.6" width="5" height="3.2" rx="1" fill="#78350f"/>
          <circle cx="1.5" cy="0" r="1.2" fill="#1e293b"/>
          <path d="M 1.5 -0.8 Q 5 -1.5 7 0 Q 2.5 1.8 -3.8 6.8 Q 0.4 2.2 1.5 -0.8 Z" fill="#ffffff" stroke="#1e293b" stroke-width="0.9" stroke-linejoin="round"/>
        </g>`);
      }
      if (state.overlays.streetNames && d.riverPts.length > 4) {
        const rp = d.riverPts[Math.min(d.riverPts.length - 2, Math.floor(d.riverPts.length * 0.25))];
        const rp2 = d.riverPts[Math.min(d.riverPts.length - 1, Math.floor(d.riverPts.length * 0.25) + 1)];
        let rAng = Math.atan2(rp2.y - rp.y, rp2.x - rp.x) * (180 / Math.PI);
        if (rAng > 85) rAng -= 180;
        if (rAng < -95) rAng += 180;
        parts.push(`<text pointer-events="none" transform="translate(${rp.x.toFixed(1)},${rp.y.toFixed(1)}) rotate(${rAng.toFixed(1)})" y="3" text-anchor="middle" font-family="Nunito, sans-serif" font-style="italic" font-weight="800" font-size="9.5" fill="#e0f2fe" stroke="#0369a1" stroke-width="2.4" paint-order="stroke">${escapeText(d.riverName)}</text>`);
      }
    }

    // Roads & Cul-de-sacs (visual hierarchy: wider golden-dashed Main Roads vs local Streets)
    const mainPaths = d.roads.filter(rd => rd.isMain).map(rd => roadCurvePathD(rd));
    const localPaths = d.roads.filter(rd => !rd.isMain).map(rd => roadCurvePathD(rd));
    parts.push('<g id="layer-roads">');
    // Outer soft contact shadow
    for (const pd of localPaths) parts.push(`<path d="${pd}" fill="none" stroke="rgba(15,23,42,0.18)" stroke-width="31" stroke-linecap="round"/>`);
    for (const pd of mainPaths) parts.push(`<path d="${pd}" fill="none" stroke="rgba(15,23,42,0.2)" stroke-width="38" stroke-linecap="round"/>`);
    // Curb / Ink outlines
    for (const pd of localPaths) parts.push(`<path d="${pd}" fill="none" stroke="#1e293b" stroke-width="28" stroke-linecap="round"/>`);
    for (const pd of mainPaths) parts.push(`<path d="${pd}" fill="none" stroke="#1e293b" stroke-width="35" stroke-linecap="round"/>`);
    for (const cd of d.culDeSacs) parts.push(`<circle cx="${cd.x.toFixed(1)}" cy="${cd.y.toFixed(1)}" r="25" fill="#1e293b"/>`);
    // Sidewalks
    for (const pd of localPaths) parts.push(`<path d="${pd}" fill="none" stroke="#e2e8f0" stroke-width="24" stroke-linecap="round"/>`);
    for (const pd of mainPaths) parts.push(`<path d="${pd}" fill="none" stroke="#e2e8f0" stroke-width="30" stroke-linecap="round"/>`);
    for (const cd of d.culDeSacs) parts.push(`<circle cx="${cd.x.toFixed(1)}" cy="${cd.y.toFixed(1)}" r="22.5" fill="#e2e8f0"/>`);
    // Paved driveway/entry links connecting every building straight to its street curb
    for (const b of d.buildings) {
      if (b.anchorX == null || b.anchorY == null) continue;
      parts.push(`<line x1="${b.x.toFixed(1)}" y1="${b.y.toFixed(1)}" x2="${b.anchorX.toFixed(1)}" y2="${b.anchorY.toFixed(1)}" stroke="#1e293b" stroke-width="11" stroke-linecap="round" opacity="0.45"/>`);
      parts.push(`<line x1="${b.x.toFixed(1)}" y1="${b.y.toFixed(1)}" x2="${b.anchorX.toFixed(1)}" y2="${b.anchorY.toFixed(1)}" stroke="#e2e8f0" stroke-width="7.5" stroke-linecap="round"/>`);
      parts.push(`<line x1="${b.x.toFixed(1)}" y1="${b.y.toFixed(1)}" x2="${b.anchorX.toFixed(1)}" y2="${b.anchorY.toFixed(1)}" stroke="#cbd5e1" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 3" opacity="0.6"/>`);
    }
    // Asphalt surfaces + subtle mineral texture
    for (const pd of localPaths) parts.push(`<path d="${pd}" fill="none" stroke="#475569" stroke-width="17" stroke-linecap="round"/>`);
    for (const pd of mainPaths) parts.push(`<path d="${pd}" fill="none" stroke="#334155" stroke-width="22" stroke-linecap="round"/>`);
    for (const cd of d.culDeSacs) parts.push(`<circle cx="${cd.x.toFixed(1)}" cy="${cd.y.toFixed(1)}" r="19" fill="#475569"/>`);
    for (const pd of localPaths) parts.push(`<path d="${pd}" fill="none" stroke="url(#kkAsphalt)" stroke-width="16.5" stroke-linecap="round"/>`);
    for (const pd of mainPaths) parts.push(`<path d="${pd}" fill="none" stroke="url(#kkAsphalt)" stroke-width="21.5" stroke-linecap="round"/>`);
    // Subtle shoulder edge lines on Main Roads
    for (const pd of mainPaths) parts.push(`<path d="${pd}" fill="none" stroke="#f8fafc" stroke-width="19" stroke-linecap="round" opacity="0.08"/>`);
    // Center dashes (warm gold for Main Roads, white for local streets)
    for (const pd of localPaths) parts.push(`<path d="${pd}" fill="none" stroke="#f8fafc" stroke-width="1.5" stroke-dasharray="6 8" opacity="0.72"/>`);
    for (const pd of mainPaths) parts.push(`<path d="${pd}" fill="none" stroke="#fde047" stroke-width="2.1" stroke-dasharray="8 7" opacity="0.92"/>`);
    for (const cd of d.culDeSacs) {
      parts.push(`<circle cx="${cd.x.toFixed(1)}" cy="${cd.y.toFixed(1)}" r="8.2" fill="#4ade80" stroke="#e2e8f0" stroke-width="2.2"/>`);
      parts.push(`<circle cx="${(cd.x - 1.5).toFixed(1)}" cy="${(cd.y - 1.5).toFixed(1)}" r="3.2" fill="#16a34a" stroke="#1e293b" stroke-width="0.9"/>`);
      parts.push(`<circle cx="${(cd.x + 2.5).toFixed(1)}" cy="${(cd.y + 2).toFixed(1)}" r="2" fill="#ec4899"/>`);
    }
    parts.push('</g>');

    // Crosswalks (zebra stripes + stop bars) & Traffic Signals
    if (state.overlays.crosswalks) {
      parts.push('<g id="layer-crosswalks" pointer-events="none">');
      for (const n of d.nodes) {
        if (n.kind === 'portal' || (d.roundaboutNode && n.id === d.roundaboutNode.id)) continue;
        const adj = d.graphAdj.get(n.id) || [];
        if (adj.length >= 3) {
          for (const edge of adj) {
            const other = d.nodeById.get(edge.to);
            if (!other) continue;
            const dx = other.x - n.x;
            const dy = other.y - n.y;
            const len = Math.hypot(dx, dy) || 1;
            const distFromNode = edge.road.isMain ? 18 : 15;
            const cx = n.x + (dx / len) * distFromNode;
            const cy = n.y + (dy / len) * distFromNode;
            const ang = Math.atan2(dy, dx) * (180 / Math.PI);
            const hw = edge.road.isMain ? 8.5 : 6.5;
            parts.push(`<g transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(${ang.toFixed(1)})">
              <line x1="-2.5" y1="${-hw}" x2="-2.5" y2="${hw}" stroke="#f8fafc" stroke-width="2.2" stroke-dasharray="2.4 2.4" opacity="0.92"/>
              <line x1="2.5" y1="${-hw}" x2="2.5" y2="${hw}" stroke="#f8fafc" stroke-width="2.2" stroke-dasharray="2.4 2.4" opacity="0.92"/>
              <line x1="5.8" y1="${-hw}" x2="5.8" y2="${hw}" stroke="#f8fafc" stroke-width="1.3" opacity="0.8"/>
            </g>`);
          }
          // Compact 3-light signal lamp housing on NE corner
          parts.push(`<rect x="${(n.x + 11.8).toFixed(1)}" y="${(n.y - 17.2).toFixed(1)}" width="5.4" height="12.2" rx="2.2" fill="rgba(15,23,42,0.3)"/>`);
          parts.push(`<rect x="${(n.x + 11).toFixed(1)}" y="${(n.y - 18).toFixed(1)}" width="5.4" height="12.2" rx="2.2" fill="#0f172a" stroke="#475569" stroke-width="0.7"/>`);
          parts.push(`<circle cx="${(n.x + 13.7).toFixed(1)}" cy="${(n.y - 15.2).toFixed(1)}" r="1.4" fill="#ef4444"/>`);
          parts.push(`<circle cx="${(n.x + 13.7).toFixed(1)}" cy="${(n.y - 11.9).toFixed(1)}" r="1.4" fill="#facc15"/>`);
          parts.push(`<circle cx="${(n.x + 13.7).toFixed(1)}" cy="${(n.y - 8.6).toFixed(1)}" r="1.4" fill="#22c55e"/>`);
        }
      }
      parts.push('</g>');
    }

    // Central Roundabout (curb + textured ring + hedges + flowers + tiered fountain)
    if (d.roundaboutNode) {
      const rn = d.roundaboutNode;
      parts.push(`<g id="layer-roundabout" transform="translate(${rn.x},${rn.y})">
        <circle cx="1.5" cy="2.5" r="34" fill="rgba(15,23,42,0.22)"/>
        <circle r="33.5" fill="#334155" stroke="#1e293b" stroke-width="2.8"/>
        <circle r="33" fill="url(#kkAsphalt)" opacity="0.6"/>
        <circle r="27" fill="none" stroke="#fde047" stroke-width="1.8" stroke-dasharray="6 5" opacity="0.85"/>
        <circle r="19.5" fill="#4ade80" stroke="#e2e8f0" stroke-width="3.2"/>
        <circle r="16.5" fill="none" stroke="#15803d" stroke-width="1.4" stroke-dasharray="4 2.5" opacity="0.6"/>
        <circle cx="-11" cy="-6" r="2.2" fill="#ec4899" stroke="#9d174d" stroke-width="0.4"/>
        <circle cx="11" cy="-5" r="2.2" fill="#facc15" stroke="#a16207" stroke-width="0.4"/>
        <circle cx="-8" cy="10" r="2.2" fill="#f97316" stroke="#9a3412" stroke-width="0.4"/>
        <circle cx="9" cy="10" r="2.2" fill="#ec4899" stroke="#9d174d" stroke-width="0.4"/>
        <circle cx="0" cy="-12.5" r="1.9" fill="#a855f7"/>
        <circle r="9" fill="#94a3b8" stroke="#1e293b" stroke-width="1.4"/>
        <circle r="7.4" fill="#0284c7"/>
        <circle r="5.2" fill="#38bdf8" stroke="#e0f2fe" stroke-width="0.9" stroke-dasharray="3 2"/>
        <circle r="2.6" fill="#f8fafc" stroke="#1e293b" stroke-width="0.8"/>
        <circle cx="-0.5" cy="-0.5" r="1" fill="#bae6fd"/>
      </g>`);
    }

    // Road Bridges (water shadow + stone wing walls + asphalt deck + guardrails)
    for (const br of d.roadBridges) {
      parts.push(`<g transform="translate(${br.x.toFixed(1)},${br.y.toFixed(1)}) rotate(${br.angle.toFixed(1)})">
        <rect x="-29" y="-11" width="58" height="31" rx="3" fill="rgba(12,74,110,0.36)"/>
        <rect x="-30" y="-17" width="60" height="34" rx="2.5" fill="#94a3b8" stroke="#1e293b" stroke-width="1.8"/>
        <rect x="-29" y="-13" width="58" height="26" fill="#334155"/>
        <rect x="-29" y="-13" width="58" height="26" fill="url(#kkAsphalt)" opacity="0.55"/>
        <line x1="-27" y1="-10.5" x2="27" y2="-10.5" stroke="#f8fafc" stroke-width="0.9" opacity="0.5"/>
        <line x1="-27" y1="10.5" x2="27" y2="10.5" stroke="#f8fafc" stroke-width="0.9" opacity="0.5"/>
        <line x1="-26" y1="0" x2="26" y2="0" stroke="#fde047" stroke-width="1.9" stroke-dasharray="5 4"/>
        <rect x="-30" y="-17.8" width="60" height="4.8" rx="1.2" fill="#cbd5e1" stroke="#1e293b" stroke-width="1.4"/>
        <rect x="-30" y="13" width="60" height="4.8" rx="1.2" fill="#cbd5e1" stroke="#1e293b" stroke-width="1.4"/>
        <line x1="-20" y1="-17.8" x2="-20" y2="-13" stroke="#64748b" stroke-width="1"/>
        <line x1="-10" y1="-17.8" x2="-10" y2="-13" stroke="#64748b" stroke-width="1"/>
        <line x1="0" y1="-17.8" x2="0" y2="-13" stroke="#64748b" stroke-width="1"/>
        <line x1="10" y1="-17.8" x2="10" y2="-13" stroke="#64748b" stroke-width="1"/>
        <line x1="20" y1="-17.8" x2="20" y2="-13" stroke="#64748b" stroke-width="1"/>
        <line x1="-20" y1="13" x2="-20" y2="17.8" stroke="#64748b" stroke-width="1"/>
        <line x1="-10" y1="13" x2="-10" y2="17.8" stroke="#64748b" stroke-width="1"/>
        <line x1="0" y1="13" x2="0" y2="17.8" stroke="#64748b" stroke-width="1"/>
        <line x1="10" y1="13" x2="10" y2="17.8" stroke="#64748b" stroke-width="1"/>
        <line x1="20" y1="13" x2="20" y2="17.8" stroke="#64748b" stroke-width="1"/>
      </g>`);
    }

    // Train Line, Steel Truss Bridges & Boom-Gate Level Crossings
    if (d.trainPts.length > 1) {
      const td = smoothPathD(d.trainPts);
      parts.push(`<g id="layer-train">
        <path d="${td}" fill="none" stroke="rgba(15,23,42,0.16)" stroke-width="20" stroke-linecap="round"/>
        <path id="train-track-path" d="${td}" fill="none" stroke="#94a3b8" stroke-width="16" stroke-linecap="round"/>
        <path d="${td}" fill="none" stroke="#cbd5e1" stroke-width="12.5" stroke-linecap="round" stroke-dasharray="1.5 2.5" opacity="0.65"/>
        <path d="${td}" fill="none" stroke="#78350f" stroke-width="12" stroke-dasharray="2.8 6.5"/>
        <path d="${td}" fill="none" stroke="#1e293b" stroke-width="7"/>
        <path d="${td}" fill="none" stroke="#cbd5e1" stroke-width="4.2"/>
        <path d="${td}" fill="none" stroke="#475569" stroke-width="2.1"/>
      </g>`);

      for (const br of d.railBridges) {
        parts.push(`<g transform="translate(${br.x.toFixed(1)},${br.y.toFixed(1)}) rotate(${br.angle.toFixed(1)})">
          <rect x="-31" y="-7.5" width="62" height="23" rx="2" fill="rgba(12,74,110,0.36)"/>
          <rect x="-31" y="-11.5" width="62" height="23" rx="2" fill="#64748b" stroke="#1e293b" stroke-width="1.9"/>
          <rect x="-29" y="-9" width="58" height="18" fill="#94a3b8"/>
          <path d="M -28 -11 L -14 11 L 0 -11 L 14 11 L 28 -11 M -28 11 L -14 -11 L 0 11 L 14 -11 L 28 11" fill="none" stroke="#334155" stroke-width="1.3" opacity="0.72"/>
          <rect x="-31" y="-13.5" width="62" height="3.2" rx="0.8" fill="#475569" stroke="#1e293b" stroke-width="1.1"/>
          <rect x="-31" y="10.3" width="62" height="3.2" rx="0.8" fill="#475569" stroke="#1e293b" stroke-width="1.1"/>
        </g>`);
      }

      for (const lc of d.levelCrossings) {
        parts.push(`<g transform="translate(${lc.x.toFixed(1)},${lc.y.toFixed(1)})">
          <rect x="-12" y="-11" width="24" height="22" rx="2" fill="#78350f" stroke="#1e293b" stroke-width="1.5"/>
          <line x1="-11" y1="-5.5" x2="11" y2="-5.5" stroke="#b45309" stroke-width="1.3"/>
          <line x1="-11" y1="0" x2="11" y2="0" stroke="#451a03" stroke-width="1"/>
          <line x1="-11" y1="5.5" x2="11" y2="5.5" stroke="#b45309" stroke-width="1.3"/>
          <rect x="-15" y="-13" width="3" height="12" rx="0.8" fill="#facc15" stroke="#1e293b" stroke-width="0.7"/>
          <line x1="-15" y1="-10" x2="-12" y2="-10" stroke="#1e293b" stroke-width="1.6"/>
          <line x1="-15" y1="-5" x2="-12" y2="-5" stroke="#1e293b" stroke-width="1.6"/>
          <g transform="translate(14.5,-13.5)">
            <circle r="6.2" fill="#fef08a" stroke="#1e293b" stroke-width="1.4"/>
            <path d="M -3.5 -3.5 L 3.5 3.5 M 3.5 -3.5 L -3.5 3.5" stroke="#dc2626" stroke-width="1.9" stroke-linecap="round"/>
            <circle cx="-2.2" cy="3.6" r="1.1" fill="#dc2626"/>
            <circle cx="2.2" cy="3.6" r="1.1" fill="#dc2626"/>
          </g>
        </g>`);
      }
    }

    // Ambient Realistic Miniature Cars on Lanes
    if (d.cars && d.cars.length) {
      parts.push('<g id="layer-cars" pointer-events="none">');
      for (let ci = 0; ci < d.cars.length; ci++) {
        const c = d.cars[ci];
        parts.push(`<g data-car-idx="${ci}" transform="translate(${c.x.toFixed(1)},${c.y.toFixed(1)}) rotate(${c.ang.toFixed(1)})">
          <rect x="-7.2" y="-3.4" width="14.4" height="7.6" rx="2.6" fill="rgba(15,23,42,0.3)" transform="translate(0.9,1.2)"/>
          <rect x="-5.2" y="-4.1" width="3" height="1.2" rx="0.4" fill="#0f172a"/>
          <rect x="2.2" y="-4.1" width="3" height="1.2" rx="0.4" fill="#0f172a"/>
          <rect x="-5.2" y="2.9" width="3" height="1.2" rx="0.4" fill="#0f172a"/>
          <rect x="2.2" y="2.9" width="3" height="1.2" rx="0.4" fill="#0f172a"/>
          <rect x="-7.2" y="-3.6" width="14.4" height="7.2" rx="2.5" fill="${c.color}" stroke="#1e293b" stroke-width="1.1"/>
          <rect x="-4.5" y="-2.6" width="2.4" height="5.2" rx="0.7" fill="#1e293b"/>
          <rect x="1.8" y="-2.7" width="2.9" height="5.4" rx="0.8" fill="#0f172a"/>
          <rect x="-2.1" y="-2.5" width="4" height="5" rx="0.9" fill="rgba(255,255,255,0.28)"/>
          <rect x="1.8" y="-4.2" width="1.1" height="0.9" rx="0.3" fill="${c.color}" stroke="#1e293b" stroke-width="0.4"/>
          <rect x="1.8" y="3.3" width="1.1" height="0.9" rx="0.3" fill="${c.color}" stroke="#1e293b" stroke-width="0.4"/>
          <circle cx="6.7" cy="-2" r="0.85" fill="#fef08a"/>
          <circle cx="6.7" cy="2" r="0.85" fill="#fef08a"/>
          <rect x="-7.1" y="-2.7" width="0.8" height="1.5" rx="0.3" fill="#ef4444"/>
          <rect x="-7.1" y="1.2" width="0.8" height="1.5" rx="0.3" fill="#ef4444"/>
        </g>`);
      }
      parts.push('</g>');
    }

    // Trees (multi-lobed deciduous canopies & star-shaped layered pines)
    parts.push('<g id="layer-trees">');
    for (const t of d.trees) {
      if (t.kind === 'round') {
        parts.push(`<g transform="translate(${t.x.toFixed(1)},${t.y.toFixed(1)}) scale(${t.s.toFixed(2)})">
          <ellipse cx="2.6" cy="3.6" rx="11" ry="9.5" fill="rgba(15,23,42,0.18)"/>
          <circle cx="2.4" cy="2" r="7.2" fill="#15803d" stroke="#1e293b" stroke-width="1.3"/>
          <circle cx="-2.4" cy="1.6" r="6.8" fill="#16a34a" stroke="#1e293b" stroke-width="1.3"/>
          <circle cx="0.6" cy="-2.6" r="7" fill="#22c55e" stroke="#1e293b" stroke-width="1.3"/>
          <circle cx="0" cy="0" r="6.6" fill="#22c55e"/>
          <circle cx="-2.4" cy="-2.8" r="3.8" fill="#86efac" fill-opacity="0.85"/>
        </g>`);
      } else {
        parts.push(`<g transform="translate(${t.x.toFixed(1)},${t.y.toFixed(1)}) scale(${t.s.toFixed(2)})">
          <circle cx="2.4" cy="3.2" r="9.2" fill="rgba(15,23,42,0.18)"/>
          <polygon points="0,-11.5 2.7,-5.2 9.4,-6.2 5.2,-0.8 9.8,4.6 3.4,4.8 0,11 -3.4,4.8 -9.8,4.6 -5.2,-0.8 -9.4,-6.2 -2.7,-5.2" fill="#14532d" stroke="#1e293b" stroke-width="1.3" stroke-linejoin="round"/>
          <polygon points="0,-7.5 2,-3.2 6.6,-3.8 3.6,-0.2 6.4,3.2 2.2,3.1 0,7 -2.2,3.1 -6.4,3.2 -3.6,-0.2 -6.6,-3.8 -2,-3.2" fill="#16a34a"/>
          <circle cx="-1.2" cy="-1.2" r="2.2" fill="#4ade80"/>
        </g>`);
      }
    }
    parts.push('</g>');

    // Directions Route Line (follows road segments accurately)
    if (dirRoute && dom.chkDirLine.checked) {
      parts.push(`<path class="route-dash-anim" d="${straightPathD(dirRoute)}" fill="none" stroke="#ec4899" stroke-width="6.5" stroke-linejoin="round" stroke-linecap="round"/>`);
    }

    // Buildings
    parts.push('<g id="layer-buildings">');
    const showLabels = state.overlays.buildingLabels && !dom.chkDirQuiz.checked;
    for (const b of d.buildings) {
      const isStart = b.id === dirStartId;
      const isEnd = b.id === dirEndId;
      const isSel = b.id === selectedBuildingId;
      const popClass = b.id === lastStampedId ? ' stamp-pop' : '';
      const hw = b.w / 2;
      const hh = b.h / 2;
      const shapeMarkup = window.TownMapShapes
        ? window.TownMapShapes.renderBuilding(b, isSel)
        : `<rect x="${-hw}" y="${-hh}" width="${b.w}" height="${b.h}" rx="8" fill="${b.color}" stroke="${isSel ? '#3b82f6' : '#1e293b'}" stroke-width="2.5"/>`;
      parts.push(`<g class="building-node${popClass}" data-bid="${escapeText(b.id)}" transform="translate(${b.x.toFixed(1)},${b.y.toFixed(1)}) rotate(${(b.angle || 0).toFixed(1)})">
        ${shapeMarkup}
      </g>`);
      if (isStart || isEnd) {
        const px = b.x + hw - 2;
        const py = b.y - hh + 2;
        if (isStart) {
          parts.push(`<g pointer-events="none" transform="translate(${px.toFixed(1)},${py.toFixed(1)})"><circle r="10.5" fill="#22c55e" stroke="#1e293b" stroke-width="2"/><text y="0.5" dominant-baseline="central" text-anchor="middle" font-size="10.5" font-weight="800" fill="#fff">S</text></g>`);
        }
        if (isEnd) {
          parts.push(`<g pointer-events="none" transform="translate(${px.toFixed(1)},${py.toFixed(1)})"><circle r="10.5" fill="#ec4899" stroke="#1e293b" stroke-width="2"/><text y="0.5" dominant-baseline="central" text-anchor="middle" font-size="11" fill="#fff">★</text></g>`);
        }
      }
      if (showLabels && b.type !== 'house') {
        const rad = ((b.angle || 0) * Math.PI) / 180;
        const hhRot = (Math.abs(Math.sin(rad)) * b.w + Math.abs(Math.cos(rad)) * b.h) * 0.5;
        const pillW = Math.max(46, b.name.length * 6.4 + 12);
        parts.push(`<g pointer-events="none" data-label-for="${escapeText(b.id)}" transform="translate(${b.x.toFixed(1)},${(b.y + hhRot + 11).toFixed(1)})">
          <rect x="${-pillW / 2}" y="-9" width="${pillW}" height="16" rx="8" fill="#ffffff" stroke="#1e293b" stroke-width="1.8"/>
          <text x="0" y="2.5" text-anchor="middle" font-family="Nunito, sans-serif" font-size="9.5" font-weight="800" fill="#1e293b">${escapeText(b.name)}</text>
        </g>`);
      }
    }
    parts.push('</g>');
    lastStampedId = null;

    // Detailed Articulated Train Sprite (headlight cone, locomotive, cab, coaches)
    if (d.trainPts.length > 1) {
      parts.push(`<g id="train-sprite">
        <polygon points="-4,-5 22,-13 22,13 -4,5" fill="#fef08a" opacity="0.22"/>
        <rect x="-27" y="-8.5" width="24" height="17" rx="4" fill="rgba(15,23,42,0.3)" transform="translate(1.2,1.6)"/>
        <rect x="-54" y="-7.5" width="22" height="15" rx="3" fill="rgba(15,23,42,0.28)" transform="translate(1.2,1.6)"/>
        <rect x="-79" y="-7.5" width="22" height="15" rx="3" fill="rgba(15,23,42,0.28)" transform="translate(1.2,1.6)"/>
        <rect x="-32" y="-3" width="6" height="6" fill="#1e293b"/>
        <rect x="-57" y="-3" width="5" height="6" fill="#1e293b"/>
        <rect x="-27" y="-8.2" width="24" height="16.4" rx="4" fill="#dc2626" stroke="#1e293b" stroke-width="1.8"/>
        <rect x="-24" y="-5.6" width="9" height="11.2" rx="1.6" fill="#0f172a"/>
        <rect x="-23" y="-4.6" width="7" height="9.2" rx="1.2" fill="#fde047"/>
        <rect x="-13" y="-6.2" width="8" height="12.4" rx="1.8" fill="#b91c1c" stroke="#1e293b" stroke-width="0.9"/>
        <circle cx="-8.5" cy="0" r="2.8" fill="#334155" stroke="#1e293b" stroke-width="0.9"/>
        <circle cx="-8.5" cy="0" r="1.2" fill="#0f172a"/>
        <circle cx="-3.6" cy="-4.2" r="1.3" fill="#fef08a"/>
        <circle cx="-3.6" cy="4.2" r="1.3" fill="#fef08a"/>
        <rect x="-54" y="-7.2" width="22" height="14.4" rx="3" fill="#2563eb" stroke="#1e293b" stroke-width="1.8"/>
        <rect x="-51" y="-4.6" width="16" height="9.2" rx="1.6" fill="#60a5fa"/>
        <line x1="-51" y1="0" x2="-35" y2="0" stroke="#eff6ff" stroke-width="1.1" opacity="0.7"/>
        <rect x="-79" y="-7.2" width="22" height="14.4" rx="3" fill="#16a34a" stroke="#1e293b" stroke-width="1.8"/>
        <rect x="-76" y="-4.6" width="16" height="9.2" rx="1.6" fill="#4ade80"/>
        <line x1="-76" y1="0" x2="-60" y2="0" stroke="#ecfdf5" stroke-width="1.1" opacity="0.7"/>
      </g>`);
    }

    // Street Names (centered on true segment midpoint along the road!)
    if (state.overlays.streetNames) {
      parts.push('<g id="layer-street-names" pointer-events="none" font-family="Fredoka, sans-serif" font-weight="700" font-size="9.5" fill="#fff">');
      const byKey = new Map();
      for (const rd of d.roads) {
        if (!byKey.has(rd.key)) byKey.set(rd.key, []);
        byKey.get(rd.key).push(rd);
      }
      for (const segs of byKey.values()) {
        // Prefer inner non-portal segments farthest from roundabout, river & edges
        let best = segs[0];
        let bestScore = -1;
        for (const rd of segs) {
          const mid = getRoadMidpoint(rd);
          const rbDist = d.roundaboutNode ? dist(mid.x, mid.y, d.roundaboutNode.x, d.roundaboutNode.y) : 160;
          const rvDist = d.riverPts.length > 1 ? distToPolyline(mid.x, mid.y, d.riverPts) : 160;
          const portalBonus = rd.isPortal ? -120 : 60;
          const legendPenalty = state.overlays.legend && mid.x < 220 && mid.y > d.H - 96 ? -220 : 0;
          const bannerPenalty = state.overlays.banner && mid.y < 58 ? -160 : 0;
          const score = portalBonus + legendPenalty + bannerPenalty + Math.min(rbDist, 120) + Math.min(rvDist, 90);
          if (score > bestScore) {
            bestScore = score;
            best = rd;
          }
        }
        const mid = getRoadMidpoint(best);
        const rot = getRoadMidTangentDeg(best);
        parts.push(`<text transform="translate(${mid.x.toFixed(1)},${mid.y.toFixed(1)}) rotate(${rot.toFixed(1)})" y="3.5" text-anchor="middle" stroke="#1e293b" stroke-width="3.2" stroke-linejoin="round" paint-order="stroke">${escapeText(best.name)}</text>`);
      }
      parts.push('</g>');
    }

    // Town Name Banner
    if (state.overlays.banner) {
      parts.push(buildBannerSvg(d.W, state.townName));
    }

    // Classic 8-Point Cartographic Compass Rose
    if (state.overlays.compass) {
      parts.push(`<g transform="translate(${d.W - 50}, 52)">
        <circle cx="1.5" cy="2.5" r="24" fill="rgba(15,23,42,0.2)"/>
        <circle r="24" fill="#fffdf8" stroke="#1e293b" stroke-width="2.4"/>
        <circle r="20" fill="none" stroke="#94a3b8" stroke-width="1" stroke-dasharray="1.5 3"/>
        <polygon points="0,-12 9,-9 0,0" fill="#cbd5e1" stroke="#1e293b" stroke-width="0.6"/>
        <polygon points="9,-9 12,0 0,0" fill="#64748b" stroke="#1e293b" stroke-width="0.6"/>
        <polygon points="12,0 9,9 0,0" fill="#cbd5e1" stroke="#1e293b" stroke-width="0.6"/>
        <polygon points="9,9 0,12 0,0" fill="#64748b" stroke="#1e293b" stroke-width="0.6"/>
        <polygon points="0,12 -9,9 0,0" fill="#cbd5e1" stroke="#1e293b" stroke-width="0.6"/>
        <polygon points="-9,9 -12,0 0,0" fill="#64748b" stroke="#1e293b" stroke-width="0.6"/>
        <polygon points="-12,0 -9,-9 0,0" fill="#cbd5e1" stroke="#1e293b" stroke-width="0.6"/>
        <polygon points="-9,-9 0,-12 0,0" fill="#64748b" stroke="#1e293b" stroke-width="0.6"/>
        <polygon points="0,-18 4.2,0 0,-3.5" fill="#dc2626" stroke="#1e293b" stroke-width="0.8"/>
        <polygon points="0,-18 -4.2,0 0,-3.5" fill="#fca5a5" stroke="#1e293b" stroke-width="0.8"/>
        <polygon points="0,18 4.2,0 0,3.5" fill="#1e293b" stroke="#1e293b" stroke-width="0.8"/>
        <polygon points="0,18 -4.2,0 0,3.5" fill="#475569" stroke="#1e293b" stroke-width="0.8"/>
        <circle r="2.6" fill="#fef08a" stroke="#1e293b" stroke-width="1"/>
        <text x="0" y="-26.5" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="11" fill="#1e293b">N</text>
        <text x="29" y="3.5" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="7.5" fill="#475569">E</text>
        <text x="0" y="33" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="7.5" fill="#475569">S</text>
        <text x="-29" y="3.5" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="7.5" fill="#475569">W</text>
      </g>`);
    }

    // Map Legend + Alternating Cartographic Scale Bar
    if (state.overlays.legend) {
      const scaleLabel = state.size === 'city' ? '500m' : state.size === 'large' ? '300m' : '200m';
      parts.push(`<g transform="translate(18, ${d.H - 76})">
        <rect x="2" y="3" width="186" height="60" rx="12" fill="rgba(15,23,42,0.18)"/>
        <rect width="186" height="60" rx="12" fill="#fffdf8" fill-opacity="0.96" stroke="#1e293b" stroke-width="2.4"/>
        <text x="12" y="18" font-family="Fredoka, sans-serif" font-weight="700" font-size="10.5" fill="#1e293b">MAP KEY</text>
        <rect x="12" y="25" width="20" height="8.5" rx="2" fill="#334155" stroke="#1e293b" stroke-width="0.9"/>
        <line x1="14" y1="29.2" x2="30" y2="29.2" stroke="#fde047" stroke-width="1.5" stroke-dasharray="3 2.5"/>
        <text x="38" y="32.5" font-family="Nunito, sans-serif" font-weight="700" font-size="9.5" fill="#1e293b">Main Rd</text>
        <rect x="12" y="40" width="20" height="6.5" rx="2" fill="#475569" stroke="#1e293b" stroke-width="0.8"/>
        <line x1="14" y1="43.2" x2="30" y2="43.2" stroke="#f8fafc" stroke-width="1" stroke-dasharray="2.5 2.5"/>
        <text x="38" y="46.5" font-family="Nunito, sans-serif" font-weight="700" font-size="9.5" fill="#1e293b">Street</text>
        <rect x="104" y="25.5" width="20" height="7.5" rx="2" fill="#0284c7" stroke="#d4bc82" stroke-width="1.2"/>
        <line x1="106" y1="29.2" x2="122" y2="29.2" stroke="#bae6fd" stroke-width="1.2" stroke-dasharray="4 3"/>
        <text x="130" y="32.5" font-family="Nunito, sans-serif" font-weight="700" font-size="9.5" fill="#1e293b">River</text>
        <rect x="104" y="40.5" width="20" height="6" rx="1" fill="#94a3b8"/>
        <line x1="105" y1="43.5" x2="123" y2="43.5" stroke="#78350f" stroke-width="4.5" stroke-dasharray="1.8 3"/>
        <line x1="104" y1="43.5" x2="124" y2="43.5" stroke="#1e293b" stroke-width="1.6"/>
        <text x="130" y="46.5" font-family="Nunito, sans-serif" font-weight="700" font-size="9.5" fill="#1e293b">Rail</text>
        <g transform="translate(198, 35)">
          <rect x="1.5" y="2" width="76" height="25" rx="8" fill="rgba(15,23,42,0.16)"/>
          <rect x="0" y="0" width="76" height="25" rx="8" fill="#fffdf8" fill-opacity="0.96" stroke="#1e293b" stroke-width="2"/>
          <rect x="10" y="13" width="28" height="4.5" fill="#1e293b" stroke="#1e293b" stroke-width="0.9"/>
          <rect x="38" y="13" width="28" height="4.5" fill="#ffffff" stroke="#1e293b" stroke-width="0.9"/>
          <text x="10" y="10" font-family="JetBrains Mono, monospace" font-weight="700" font-size="7.5" fill="#1e293b">0</text>
          <text x="66" y="10" text-anchor="end" font-family="JetBrains Mono, monospace" font-weight="700" font-size="7.5" fill="#1e293b">${scaleLabel}</text>
        </g>
      </g>`);
    }

    svg.innerHTML = parts.join('');
    updateStats();
    syncTrainLoop();
    syncCarLoop();
  }

  function positionTrain(pathEl, spriteEl, totalLen) {
    const pt = pathEl.getPointAtLength(trainProgress * totalLen);
    const pt2 = pathEl.getPointAtLength(Math.min(totalLen, trainProgress * totalLen + 2));
    const ang = Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * (180 / Math.PI);
    spriteEl.setAttribute('transform', `translate(${pt.x.toFixed(1)},${pt.y.toFixed(1)}) rotate(${ang.toFixed(1)})`);
  }

  function stopTrainLoop() {
    if (trainAnimFrame !== null) {
      cancelAnimationFrame(trainAnimFrame);
      trainAnimFrame = null;
    }
  }

  let carRafId = null;
  let carLastTs = 0;

  function stopCarLoop() {
    if (carRafId != null) {
      cancelAnimationFrame(carRafId);
      carRafId = null;
    }
    carLastTs = 0;
  }

  function stepCars(ts) {
    if (!state.overlays.carsAnimate || !currentMap || !currentMap.cars || !currentMap.cars.length) {
      stopCarLoop();
      return;
    }
    if (!carLastTs) carLastTs = ts;
    const dt = Math.min(0.05, (ts - carLastTs) / 1000);
    carLastTs = ts;
    const layer = dom.townSvg && dom.townSvg.querySelector('#layer-cars');
    if (layer) {
      const cars = currentMap.cars;
      for (let i = 0; i < cars.length; i++) {
        const c = cars[i];
        c.t += c.speed * dt * (c.laneSign >= 0 ? 1 : -1);
        if (c.t > 0.92) c.t = 0.08;
        if (c.t < 0.08) c.t = 0.92;
        const x = c.ax + (c.bx - c.ax) * c.t + c.nx * c.laneOffset * c.laneSign;
        const y = c.ay + (c.by - c.ay) * c.t + c.ny * c.laneOffset * c.laneSign;
        const el = layer.querySelector(`g[data-car-idx="${i}"]`);
        if (el) el.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${c.ang.toFixed(1)})`);
      }
    }
    carRafId = requestAnimationFrame(stepCars);
  }

  function syncCarLoop() {
    const shouldRun = Boolean(state.overlays.carsAnimate && currentMap && currentMap.cars && currentMap.cars.length);
    if (shouldRun && carRafId == null) {
      carLastTs = 0;
      carRafId = requestAnimationFrame(stepCars);
    } else if (!shouldRun) {
      stopCarLoop();
    }
  }

  function syncTrainLoop() {
    stopTrainLoop();
    const pathEl = document.getElementById('train-track-path');
    const spriteEl = document.getElementById('train-sprite');
    if (!pathEl || !spriteEl) return;
    const totalLen = pathEl.getTotalLength();
    positionTrain(pathEl, spriteEl, totalLen);

    if (!state.train || !state.trainPlaying || document.hidden) return;

    const tick = () => {
      if (!state.train || !state.trainPlaying || document.hidden) {
        trainAnimFrame = null;
        return;
      }
      trainProgress = (trainProgress + 0.0014) % 1;
      positionTrain(pathEl, spriteEl, totalLen);
      trainAnimFrame = requestAnimationFrame(tick);
    };
    trainAnimFrame = requestAnimationFrame(tick);
  }

  /* =========================================
     7. INSPECT, STAMP, ERASE & DIRECTIONS
     ========================================= */
  function buildPrepositionFacts(b) {
    const nearby = currentMap.buildings
      .filter(o => o.id !== b.id)
      .map(o => ({ o, d: dist(b.x, b.y, o.x, o.y) }))
      .sort((a, z) => a.d - z.d)
      .slice(0, 2);

    const facts = nearby.map(n => `• Next to the <b>${escapeText(n.o.name)}</b>`);
    if (currentMap.riverPts.length > 1 && distToPolyline(b.x, b.y, currentMap.riverPts) < 95) {
      facts.push('• Near the <b>River</b>');
    }
    return facts.length ? facts.join('<br/>') : '• On the edge of town';
  }

  function openInspectCard(b) {
    dom.inspectPopover.classList.remove('hidden');
    dom.inspectNameInput.value = b.name;
    dom.inspectCatBadge.textContent = b.cat;
    dom.inspectStreet.textContent = `on ${b.street || 'Town Road'}`;
    dom.inspectPrepositions.innerHTML = buildPrepositionFacts(b);
  }

  function updateBuildingLabelInPlace(b) {
    const grp = dom.townSvg.querySelector(`g[data-label-for="${CSS.escape(b.id)}"]`);
    if (!grp) return;
    const textEl = grp.querySelector('text');
    const rectEl = grp.querySelector('rect');
    if (textEl && rectEl) {
      const pillW = Math.max(46, b.name.length * 6.4 + 12);
      rectEl.setAttribute('x', String(-pillW / 2));
      rectEl.setAttribute('width', String(pillW));
      textEl.textContent = b.name;
    }
  }

  function findNearestNode(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const n of currentMap.nodes) {
      const d = dist(x, y, n.x, n.y);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  function computeRoute(startB, endB) {
    const sNode = findNearestNode(startB.x, startB.y);
    const eNode = findNearestNode(endB.x, endB.y);
    if (!sNode || !eNode) return;

    // Dijkstra shortest path over road graph
    const distMap = new Map();
    const prev = new Map();
    const unvisited = new Set();
    for (const n of currentMap.nodes) {
      distMap.set(n.id, Infinity);
      unvisited.add(n.id);
    }
    distMap.set(sNode.id, 0);

    while (unvisited.size > 0) {
      let cur = null;
      let curD = Infinity;
      for (const id of unvisited) {
        const d = distMap.get(id);
        if (d < curD) {
          curD = d;
          cur = id;
        }
      }
      if (!cur || cur === eNode.id) break;
      unvisited.delete(cur);

      const edges = currentMap.graphAdj.get(cur) || [];
      for (const edge of edges) {
        const alt = curD + edge.w;
        if (alt < distMap.get(edge.to)) {
          distMap.set(edge.to, alt);
          prev.set(edge.to, { id: cur, road: edge.road });
        }
      }
    }

    // Reconstruct ordered nodes & curved road polyline points
    const pathNodes = [];
    const pathEdges = [];
    let curId = eNode.id;
    while (curId) {
      const node = currentMap.nodeById.get(curId);
      if (node) pathNodes.unshift(node);
      const step = prev.get(curId);
      if (step) {
        pathEdges.unshift({ fromId: step.id, toId: curId, road: step.road });
        curId = step.id;
      } else {
        curId = null;
      }
    }

    const routePts = [{ x: startB.x, y: startB.y }];
    for (const edge of pathEdges) {
      const pts = edge.road.a === edge.fromId ? edge.road.pts : [...edge.road.pts].reverse();
      for (const p of pts) {
        const last = routePts[routePts.length - 1];
        if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.5) routePts.push(p);
      }
    }
    routePts.push({ x: endB.x, y: endB.y });
    dirRoute = routePts;

    // Build ESL turn-by-turn directions with left/right vectors
    const steps = [`Start at the ${startB.name} on ${startB.street}.`];
    let prevVec = null;
    let lastStreet = startB.street;

    for (const edge of pathEdges) {
      const fromNode = currentMap.nodeById.get(edge.fromId);
      const toNode = currentMap.nodeById.get(edge.toId);
      const vx = toNode.x - fromNode.x;
      const vy = toNode.y - fromNode.y;
      if (edge.road.name !== lastStreet) {
        let turnWord = 'Turn onto';
        if (prevVec) {
          const cross = prevVec.x * vy - prevVec.y * vx;
          const mag = Math.hypot(prevVec.x, prevVec.y) * Math.hypot(vx, vy) || 1;
          if (Math.abs(cross) / mag > 0.28) {
            turnWord = cross > 0 ? 'Turn right onto' : 'Turn left onto';
          } else {
            turnWord = 'Continue onto';
          }
        }
        steps.push(`${turnWord} ${edge.road.name} and go straight.`);
        lastStreet = edge.road.name;
      }
      prevVec = { x: vx, y: vy };
    }

    if (currentMap.riverPts.length > 1) {
      const crossesRiver = pathEdges.some(edge => {
        const a = currentMap.nodeById.get(edge.fromId);
        const b = currentMap.nodeById.get(edge.toId);
        return currentMap.roadBridges.some(br => distToSegment(br.x, br.y, a.x, a.y, b.x, b.y) < 30);
      });
      if (crossesRiver) steps.push('Cross the river bridge.');
    }

    steps.push(`Stop at the ${endB.name}. It is on ${endB.street}!`);

    dirSteps = steps;
    dirRevealedCount = 1;
    renderDirSteps();
    playSfx('ding');
    renderMapSVG();
  }

  function renderDirSteps() {
    if (!dirSteps.length) {
      dom.dirStepsWrap.classList.add('hidden');
      dom.printTaskBox.textContent = 'Task: Look at the map. Practice asking and giving directions between two places!';
      return;
    }
    dom.dirStepsWrap.classList.remove('hidden');
    dom.dirStepsList.innerHTML = dirSteps
      .slice(0, dirRevealedCount)
      .map((s, idx) => `<li class="p-1.5 rounded-lg border-2 border-line bg-card">${idx + 1}. ${escapeText(s)}</li>`)
      .join('');
    dom.printTaskBox.textContent = `Directions Task: ${dirSteps.join(' ')}`;
  }

  function clearDirections(shouldRender = true) {
    dirStartId = null;
    dirEndId = null;
    dirRoute = null;
    dirSteps = [];
    dirRevealedCount = 0;
    dom.dirStartName.textContent = 'Not selected';
    dom.dirEndName.textContent = 'Not selected';
    renderDirSteps();
    if (shouldRender) renderMapSVG();
  }

  function handleDirectionsClick(b) {
    if (!dirStartId) {
      dirStartId = b.id;
      dom.dirStartName.textContent = b.name;
      playSfx('pop');
      renderMapSVG();
    } else if (!dirEndId && b.id !== dirStartId) {
      dirEndId = b.id;
      dom.dirEndName.textContent = b.name;
      const startB = currentMap.buildingById.get(dirStartId);
      if (startB) computeRoute(startB, b);
    } else {
      dirStartId = b.id;
      dirEndId = null;
      dirRoute = null;
      dirSteps = [];
      dom.dirStartName.textContent = b.name;
      dom.dirEndName.textContent = 'Not selected';
      renderDirSteps();
      playSfx('click');
      renderMapSVG();
    }
  }

  /* =========================================
     8. UI RENDERERS & MODE SYNC
     ========================================= */
  function renderOverlaysUI() {
    dom.overlaysList.innerHTML = OVERLAY_DEFS.map(o => `
      <div class="flex items-center justify-between">
        <span>${o.label}</span>
        <label class="kk-toggle"><input type="checkbox" data-overlay="${o.key}" ${state.overlays[o.key] ? 'checked' : ''} /><span class="kk-toggle-slider"></span></label>
      </div>
    `).join('');
  }

  function renderCatalogUI() {
    dom.catalogCategories.innerHTML = CATALOG_CATS.map(cat => {
      const items = CATALOG_BY_CAT.get(cat);
      const onCount = items.reduce((acc, it) => acc + (enabledTypeSet.has(it.id) ? 1 : 0), 0);
      return `<div class="p-2.5 rounded-2xl border-2 border-line bg-card space-y-2">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="font-display font-bold text-xs uppercase tracking-wide text-ink">${cat}</span>
            <span class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md border border-line bg-surface-muted text-ink-muted">${onCount}/${items.length}</span>
          </div>
          <div class="flex gap-1 shrink-0">
            <button type="button" data-cat-all="${cat}" class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-surface-muted border border-line text-ink hover:bg-blue hover:text-on-blue transition-colors">All</button>
            <button type="button" data-cat-none="${cat}" class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-surface-muted border border-line text-ink hover:bg-pink hover:text-on-pink transition-colors">None</button>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-1.5">
          ${items.map(it => {
            const on = enabledTypeSet.has(it.id);
            return `<button type="button" data-toggle-type="${it.id}" aria-pressed="${on ? 'true' : 'false'}" class="flex items-center gap-1.5 px-2 py-1.5 rounded-xl border-2 text-left text-[11px] font-bold transition-all ${on ? 'bg-green text-on-green border-line shadow-hard-sm' : 'bg-surface-muted text-ink-muted border-line-muted opacity-75'}">
              <span class="text-sm leading-none shrink-0">${it.icon}</span>
              <span class="truncate">${it.name}</span>
            </button>`;
          }).join('')}
        </div>
      </div>`;
    }).join('');
  }

  function renderStampTray() {
    const cats = ['All', ...Array.from(new Set(CATALOG.map(c => c.cat)))];
    if (!cats.includes(activeStampCat)) activeStampCat = 'All';
    const selectedDef = CATALOG_MAP.get(activeStampType) || CATALOG[0];
    const items = activeStampCat === 'All' ? CATALOG : CATALOG.filter(c => c.cat === activeStampCat);

    const catTabs = cats.map(cat => {
      const isAct = cat === activeStampCat;
      return `<button type="button" data-stamp-cat="${cat}" class="shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-display font-bold border-2 border-line transition-colors ${isAct ? 'bg-blue text-on-blue' : 'bg-surface-muted text-ink'}">${cat}</button>`;
    }).join('');

    const tiles = items.map(c => {
      const active = activeStampType === c.id;
      return `<button type="button" data-stamp="${c.id}" title="${c.name}" class="btn-chunky flex flex-col items-center justify-center gap-0.5 px-1.5 py-1.5 rounded-xl border-2 border-line text-center min-w-0 ${active ? 'bg-pink text-on-pink' : 'bg-card text-ink'}">
        <span class="text-base leading-none">${c.icon}</span>
        <span class="text-[10px] font-bold leading-tight truncate w-full">${c.name}</span>
      </button>`;
    }).join('');

    dom.stampTray.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-1 overflow-x-auto kk-scroll pb-0.5">${catTabs}</div>
        <div class="hidden sm:flex items-center gap-1.5 shrink-0 px-2 py-0.5 rounded-lg border-2 border-line bg-surface-muted text-[11px] font-bold text-ink">
          <span>${selectedDef.icon}</span>
          <span class="truncate max-w-[110px]">${selectedDef.name}</span>
        </div>
      </div>
      <div class="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-7 gap-1.5 max-h-[140px] overflow-y-auto kk-scroll pr-0.5">${tiles}</div>
    `;
  }

  function renderStreetNamesEditor() {
    if (!currentMap) return;
    const items = currentMap.streetEntries || [];
    dom.streetNamesEditor.innerHTML = items.map(it => `
      <div class="flex items-center gap-1.5">
        <span class="font-mono text-[10px] w-7 text-ink-muted shrink-0">${it.key}</span>
        <input data-stkey="${it.key}" type="text" value="${escapeText(it.name)}" class="flex-1 min-w-0 px-2 py-1 text-xs font-bold rounded-lg border-2 border-line bg-surface-muted text-ink outline-none focus:ring-2 focus:ring-blue select-text" />
      </div>
    `).join('');
  }

  function updateStats() {
    if (!currentMap) return;
    dom.statBuildings.textContent = String(currentMap.buildings.length);
    dom.statRoads.textContent = String(currentMap.roads.length);
    dom.statBridges.textContent = String(currentMap.roadBridges.length + currentMap.railBridges.length);
    dom.printTownTitle.textContent = (state.townName || 'TOWN').toUpperCase();
  }

  function syncSegmentedGroup(container, value) {
    if (!container) return;
    container.querySelectorAll('.seg-btn').forEach(btn => {
      const isActive = btn.getAttribute('data-val') === value;
      btn.classList.toggle('bg-blue', isActive);
      btn.classList.toggle('text-on-blue', isActive);
      btn.classList.toggle('bg-surface-muted', !isActive);
      btn.classList.toggle('text-ink', !isActive);
    });
  }

  function syncControlUI() {
    dom.railSeedInput.value = state.seed;
    dom.inputTownName.value = state.townName;
    dom.inputQuickTownName.value = state.townName;
    dom.chkTrain.checked = state.train;
    dom.quickRiverLabel.textContent = RIVER_LABELS[state.river] || 'Winding';

    syncSegmentedGroup(dom.groupSize, state.size);
    syncSegmentedGroup(dom.groupLayout, state.layout);
    syncSegmentedGroup(dom.groupDensity, state.density);
    syncSegmentedGroup(dom.groupRiver, state.river);

    dom.quickGroupSize.querySelectorAll('.qseg-btn').forEach(btn => {
      btn.classList.toggle('is-active', btn.getAttribute('data-val') === state.size);
    });

    dom.presetButtons.querySelectorAll('.preset-btn').forEach(btn => {
      const isActive = btn.getAttribute('data-preset') === state.activePreset;
      btn.classList.toggle('bg-orange', isActive);
      btn.classList.toggle('text-on-orange', isActive);
      btn.classList.toggle('bg-card', !isActive);
      btn.classList.toggle('text-ink', !isActive);
    });

    setButtonIcon(dom.btnLockSeed, state.seedLocked ? 'lock' : 'unlock', 'w-3.5 h-3.5');
    setButtonIcon(dom.btnSfx, state.sfx ? 'volume-2' : 'volume-x', 'w-4 h-4');
    setButtonIcon(
      dom.btnTrainPlay,
      state.trainPlaying ? 'pause' : 'play',
      'w-3 h-3',
      state.trainPlaying ? 'Pause' : 'Play'
    );
    syncDarkModeIcon();
  }

  function syncDarkModeIcon() {
    const isDark = document.documentElement.classList.contains('dark');
    setButtonIcon(dom.btnDarkMode, isDark ? 'sun' : 'moon', 'w-4 h-4');
  }

  function setQcMode(mode, shouldFit = true) {
    qcMode = mode === 'custom' ? 'custom' : 'quick';
    writeQcMode(qcMode);
    const isCustom = qcMode === 'custom';

    dom.btnQcQuick.classList.toggle('is-active', !isCustom);
    dom.btnQcQuick.setAttribute('aria-selected', String(!isCustom));
    dom.btnQcCustom.classList.toggle('is-active', isCustom);
    dom.btnQcCustom.setAttribute('aria-selected', String(isCustom));

    dom.btnToggleSidebar.classList.toggle('hidden', !isCustom);
    dom.controlRail.classList.toggle('hidden', !isCustom || sidebarCollapsed);
    dom.quickDock.classList.toggle('hidden', isCustom);

    // State handoff: ensure both inputs reflect current town name
    dom.inputTownName.value = state.townName;
    dom.inputQuickTownName.value = state.townName;

    if (shouldFit) requestAnimationFrame(fitMapToStage);
  }

  function setActiveMode(mode) {
    activeMode = mode;
    dom.floatingModeBar.querySelectorAll('.mode-btn').forEach(btn => {
      const isActive = btn.getAttribute('data-mode') === mode;
      btn.classList.toggle('bg-blue', isActive);
      btn.classList.toggle('text-on-blue', isActive);
      btn.classList.toggle('bg-surface-muted', !isActive);
      btn.classList.toggle('text-ink', !isActive);
    });
    dom.mapStage.classList.toggle('mode-stamp', mode === 'stamp');
    dom.mapStage.classList.toggle('mode-erase', mode === 'erase');
    dom.stampTray.classList.toggle('hidden', mode !== 'stamp');
    dom.directionsPanel.classList.toggle('hidden', mode !== 'directions');
    if (mode !== 'inspect') {
      dom.inspectPopover.classList.add('hidden');
      if (selectedBuildingId) {
        selectedBuildingId = null;
        renderMapSVG();
      }
    }
    requestAnimationFrame(fitMapToStage);
  }

  function regenerate(newSeed = false, fitAfter = false) {
    if (newSeed && !state.seedLocked) {
      state.seed = randomSeedCode();
      dom.railSeedInput.value = state.seed;
    }
    state.customBuildings = null;
    selectedBuildingId = null;
    dom.inspectPopover.classList.add('hidden');
    clearDirections(false);
    scheduleSave();
    currentMap = generateTownData();
    renderStreetNamesEditor();
    renderMapSVG();
    if (fitAfter) requestAnimationFrame(fitMapToStage);
    playSfx('chime');
  }

  /* =========================================
     9. PAN, ZOOM & AUTO-FIT
     ========================================= */
  function updateTransform() {
    dom.mapTransformWrap.style.transform = `translate(${panX.toFixed(1)}px, ${panY.toFixed(1)}px) scale(${zoom.toFixed(3)})`;
    dom.zoomReadout.textContent = `${Math.round(zoom * 100)}%`;
  }

  function fitMapToStage() {
    if (!currentMap || !dom.mapStage) return;
    const rect = dom.mapStage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const padX = 32;
    const extraTop = activeMode === 'stamp' ? 54 : 0;
    const padY = (qcMode === 'quick' ? 144 : 132) + extraTop;
    const scaleX = (rect.width - padX) / currentMap.W;
    const scaleY = (rect.height - padY) / currentMap.H;
    zoom = Math.max(0.35, Math.min(1.4, Math.min(scaleX, scaleY)));
    panX = 0;
    panY = (qcMode === 'quick' ? 4 : 10) + extraTop * 0.4;
    updateTransform();
  }

  /* =========================================
     10. EXPORT (SVG / PNG)
     ========================================= */
  function getSafeFilename(ext) {
    const base = (state.townName || 'town').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'town';
    return `${base}-map.${ext}`;
  }

  function triggerDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function exportSVG() {
    const xml = new XMLSerializer().serializeToString(dom.townSvg);
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, getSafeFilename('svg'));
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Image (.svg) downloaded!', 'success');
  }

  function exportPNG() {
    const xml = new XMLSerializer().serializeToString(dom.townSvg);
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = currentMap.W * 2;
      canvas.height = currentMap.H * 2;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob(pngBlob => {
        if (!pngBlob) return;
        const pngUrl = URL.createObjectURL(pngBlob);
        triggerDownload(pngUrl, getSafeFilename('png'));
        setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
        showToast('Image (.png) downloaded!', 'success');
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      showToast('Could not download image.', 'error');
    };
    img.src = url;
  }

  /* =========================================
     11. INIT & EVENT DELEGATION
     ========================================= */
  function cacheDom() {
    const id = s => document.getElementById(s);
    dom = {
      btnToggleSidebar: id('btn-toggle-sidebar'),
      controlRail: id('control-rail'),
      btnQcQuick: id('btn-qc-quick'),
      btnQcCustom: id('btn-qc-custom'),
      quickDock: id('quick-dock'),
      inputQuickTownName: id('input-quick-town-name'),
      quickGroupSize: id('quick-group-size'),
      btnQuickRiver: id('btn-quick-river'),
      quickRiverLabel: id('quick-river-label'),
      btnQuickGenerate: id('btn-quick-generate'),
      btnDarkMode: id('btn-dark-mode'),
      btnSfx: id('btn-sfx'),
      btnExportMenu: id('btn-export-menu'),
      exportDropdown: id('export-dropdown'),
      btnExportSvg: id('btn-export-svg'),
      btnExportPng: id('btn-export-png'),
      btnPrintWorksheet: id('btn-print-worksheet'),
      btnPrintFull: id('btn-print-full'),
      inputTownName: id('input-town-name'),
      railSeedInput: id('rail-seed-input'),
      btnLockSeed: id('btn-lock-seed'),
      btnRandomizeSeed: id('btn-randomize-seed'),
      groupSize: id('group-size'),
      groupLayout: id('group-layout'),
      groupDensity: id('group-density'),
      groupRiver: id('group-river'),
      chkTrain: id('chk-train'),
      btnTrainPlay: id('btn-train-play'),
      overlaysList: id('overlays-list'),
      btnRailGenerate: id('btn-rail-generate'),
      btnResetDefault: id('btn-reset-default'),
      presetButtons: id('preset-buttons'),
      catalogCategories: id('catalog-categories'),
      statBuildings: id('stat-buildings'),
      statRoads: id('stat-roads'),
      statBridges: id('stat-bridges'),
      streetNamesEditor: id('street-names-editor'),
      mapStage: id('map-stage'),
      mapTransformWrap: id('map-transform-wrap'),
      townSvg: id('town-svg'),
      floatingModeBar: id('floating-mode-bar'),
      stampTray: id('stamp-tray'),
      directionsPanel: id('directions-panel'),
      btnDirClose: id('btn-dir-close'),
      dirStartName: id('dir-start-name'),
      dirEndName: id('dir-end-name'),
      btnDirRandom: id('btn-dir-random'),
      btnDirClear: id('btn-dir-clear'),
      chkDirLine: id('chk-dir-line'),
      chkDirQuiz: id('chk-dir-quiz'),
      dirStepsWrap: id('dir-steps-wrap'),
      btnDirRevealNext: id('btn-dir-reveal-next'),
      dirStepsList: id('dir-steps-list'),
      btnDirPrepPrompt: id('btn-dir-prep-prompt'),
      dirPrepBox: id('dir-prep-box'),
      inspectPopover: id('inspect-popover'),
      inspectNameInput: id('inspect-name-input'),
      btnInspectClose: id('btn-inspect-close'),
      inspectCatBadge: id('inspect-cat-badge'),
      inspectStreet: id('inspect-street'),
      inspectPrepositions: id('inspect-prepositions'),
      btnInspectRotate: id('btn-inspect-rotate'),
      btnInspectDelete: id('btn-inspect-delete'),
      btnZoomOut: id('btn-zoom-out'),
      btnZoomIn: id('btn-zoom-in'),
      btnZoomFit: id('btn-zoom-fit'),
      zoomReadout: id('zoom-readout'),
      btnFullscreen: id('btn-fullscreen'),
      printTownTitle: id('print-town-title'),
      printTaskBox: id('print-task-box')
    };
  }

  function bindEvents() {
    // Quick / Custom pill
    dom.btnQcQuick.addEventListener('click', () => {
      playSfx('click');
      setQcMode('quick');
    });
    dom.btnQcCustom.addEventListener('click', () => {
      playSfx('click');
      setQcMode('custom');
    });

    // Sidebar toggle (Custom presenter mode)
    dom.btnToggleSidebar.addEventListener('click', () => {
      sidebarCollapsed = !sidebarCollapsed;
      dom.controlRail.classList.toggle('hidden', sidebarCollapsed);
      setButtonIcon(dom.btnToggleSidebar, sidebarCollapsed ? 'panel-left-open' : 'panel-left-close', 'w-4 h-4');
      playSfx('click');
      requestAnimationFrame(fitMapToStage);
    });

    // Dark Mode & Theme Sync
    dom.btnDarkMode.addEventListener('click', () => {
      const nextDark = !document.documentElement.classList.contains('dark');
      if (window.KlassKitTheme && typeof window.KlassKitTheme.setDark === 'function') {
        window.KlassKitTheme.setDark(nextDark);
      } else {
        document.documentElement.classList.toggle('dark', nextDark);
      }
      syncDarkModeIcon();
      playSfx('click');
    });
    window.addEventListener('klasskit:theme-change', syncDarkModeIcon);

    // Sound effects toggle
    dom.btnSfx.addEventListener('click', () => {
      state.sfx = !state.sfx;
      scheduleSave();
      setButtonIcon(dom.btnSfx, state.sfx ? 'volume-2' : 'volume-x', 'w-4 h-4');
      if (state.sfx) playSfx('pop');
    });

    // Export dropdown
    dom.btnExportMenu.addEventListener('click', e => {
      e.stopPropagation();
      const willOpen = dom.exportDropdown.classList.contains('hidden');
      dom.exportDropdown.classList.toggle('hidden', !willOpen);
      dom.btnExportMenu.setAttribute('aria-expanded', String(willOpen));
    });
    window.addEventListener('click', () => {
      dom.exportDropdown.classList.add('hidden');
      dom.btnExportMenu.setAttribute('aria-expanded', 'false');
    });
    dom.btnExportSvg.addEventListener('click', exportSVG);
    dom.btnExportPng.addEventListener('click', exportPNG);
    dom.btnPrintWorksheet.addEventListener('click', () => {
      dom.exportDropdown.classList.add('hidden');
      document.body.classList.remove('print-full-paper');
      window.print();
    });
    if (dom.btnPrintFull) {
      dom.btnPrintFull.addEventListener('click', () => {
        dom.exportDropdown.classList.add('hidden');
        document.body.classList.add('print-full-paper');
        window.print();
      });
    }
    window.addEventListener('afterprint', () => {
      document.body.classList.remove('print-full-paper');
    });

    // Town name inputs (synced in place — zero full SVG rebuild!)
    const handleTownName = value => {
      state.townName = value;
      if (dom.inputTownName.value !== value) dom.inputTownName.value = value;
      if (dom.inputQuickTownName.value !== value) dom.inputQuickTownName.value = value;
      updateBannerInPlace();
      scheduleSave();
    };
    dom.inputTownName.addEventListener('input', e => handleTownName(e.target.value));
    dom.inputQuickTownName.addEventListener('input', e => handleTownName(e.target.value));

    // Quick dock controls
    dom.quickGroupSize.addEventListener('click', e => {
      const btn = e.target.closest('.qseg-btn');
      if (!btn) return;
      state.size = btn.getAttribute('data-val');
      syncControlUI();
      regenerate(false, true);
    });
    dom.btnQuickRiver.addEventListener('click', () => {
      const nextIdx = (RIVER_ORDER.indexOf(state.river) + 1) % RIVER_ORDER.length;
      state.river = RIVER_ORDER[nextIdx];
      syncControlUI();
      regenerate(false, false);
    });
    dom.btnQuickGenerate.addEventListener('click', () => regenerate(true, false));

    // Seed controls
    dom.railSeedInput.addEventListener('change', e => {
      state.seed = e.target.value.trim().toUpperCase() || randomSeedCode();
      dom.railSeedInput.value = state.seed;
      regenerate(false, false);
    });
    dom.btnLockSeed.addEventListener('click', () => {
      state.seedLocked = !state.seedLocked;
      setButtonIcon(dom.btnLockSeed, state.seedLocked ? 'lock' : 'unlock', 'w-3.5 h-3.5');
      scheduleSave();
    });
    dom.btnRandomizeSeed.addEventListener('click', () => {
      state.seed = randomSeedCode();
      dom.railSeedInput.value = state.seed;
      regenerate(false, false);
    });
    dom.btnRailGenerate.addEventListener('click', () => regenerate(true, false));
    dom.btnResetDefault.addEventListener('click', () => {
      state = getDefaultState();
      enabledTypeSet = new Set(state.enabledTypes);
      syncControlUI();
      renderOverlaysUI();
      renderCatalogUI();
      regenerate(false, true);
      showToast('Started fresh with Maplebrook!', 'info');
    });

    // Segmented setup groups (delegated)
    const bindSegGroup = (container, key, shouldFit) => {
      container.addEventListener('click', e => {
        const btn = e.target.closest('.seg-btn');
        if (!btn) return;
        state[key] = btn.getAttribute('data-val');
        syncControlUI();
        regenerate(false, shouldFit);
      });
    };
    bindSegGroup(dom.groupSize, 'size', true);
    bindSegGroup(dom.groupLayout, 'layout', false);
    bindSegGroup(dom.groupDensity, 'density', false);
    bindSegGroup(dom.groupRiver, 'river', false);

    // Train controls
    dom.chkTrain.addEventListener('change', e => {
      state.train = e.target.checked;
      regenerate(false, false);
    });
    dom.btnTrainPlay.addEventListener('click', () => {
      state.trainPlaying = !state.trainPlaying;
      scheduleSave();
      setButtonIcon(
        dom.btnTrainPlay,
        state.trainPlaying ? 'pause' : 'play',
        'w-3 h-3',
        state.trainPlaying ? 'Pause' : 'Play'
      );
      syncTrainLoop();
    syncCarLoop();
    });

    // Overlays (delegated — only regenerate geometry when needed!)
    dom.overlaysList.addEventListener('change', e => {
      const inp = e.target.closest('input[data-overlay]');
      if (!inp) return;
      const key = inp.getAttribute('data-overlay');
      state.overlays[key] = inp.checked;
      scheduleSave();
      playSfx('click');
      if (GEOM_OVERLAYS.has(key)) {
        currentMap = generateTownData();
      }
      renderMapSVG();
    });

    // Tabs (delegated)
    dom.controlRail.querySelector('[role="tablist"]').addEventListener('click', e => {
      const btn = e.target.closest('.tab-btn');
      if (!btn) return;
      const target = btn.getAttribute('data-tab');
      dom.controlRail.querySelectorAll('.tab-btn').forEach(b => {
        const active = b === btn;
        b.setAttribute('aria-selected', String(active));
        b.classList.toggle('bg-pink', active);
        b.classList.toggle('text-on-pink', active);
        b.classList.toggle('bg-card', !active);
        b.classList.toggle('text-ink', !active);
      });
      document.getElementById('tab-setup').classList.toggle('hidden', target !== 'setup');
      document.getElementById('tab-buildings').classList.toggle('hidden', target !== 'buildings');
      document.getElementById('tab-customize').classList.toggle('hidden', target !== 'customize');
      playSfx('click');
    });

    // Presets (delegated)
    dom.presetButtons.addEventListener('click', e => {
      const btn = e.target.closest('.preset-btn');
      if (!btn) return;
      const presetKey = btn.getAttribute('data-preset');
      state.activePreset = presetKey;
      enabledTypeSet = new Set(PRESET_MIXES[presetKey]);
      syncControlUI();
      renderCatalogUI();
      regenerate(false, false);
      showToast(`Loaded ${btn.textContent.trim()} starter set!`, 'info');
    });

    // Building catalog toggle chips & All/None (delegated)
    dom.catalogCategories.addEventListener('click', e => {
      const chip = e.target.closest('button[data-toggle-type]');
      if (chip) {
        const tid = chip.getAttribute('data-toggle-type');
        if (enabledTypeSet.has(tid)) enabledTypeSet.delete(tid);
        else enabledTypeSet.add(tid);
        state.activePreset = '';
        playSfx('click');
        syncControlUI();
        renderCatalogUI();
        regenerate(false, false);
        return;
      }
      const allBtn = e.target.closest('button[data-cat-all]');
      const noneBtn = e.target.closest('button[data-cat-none]');
      if (!allBtn && !noneBtn) return;
      const cat = (allBtn || noneBtn).getAttribute(allBtn ? 'data-cat-all' : 'data-cat-none');
      for (const item of CATALOG_BY_CAT.get(cat)) {
        if (allBtn) enabledTypeSet.add(item.id);
        else enabledTypeSet.delete(item.id);
      }
      state.activePreset = '';
      playSfx('click');
      syncControlUI();
      renderCatalogUI();
      regenerate(false, false);
    });

    // Street name overrides (delegated)
    dom.streetNamesEditor.addEventListener('change', e => {
      const inp = e.target.closest('input[data-stkey]');
      if (!inp) return;
      const key = inp.getAttribute('data-stkey');
      const val = inp.value.trim();
      if (val) state.streetNamesOverride[key] = val;
      else delete state.streetNamesOverride[key];
      scheduleSave();
      const prevCustom = state.customBuildings;
      currentMap = generateTownData();
      if (prevCustom) {
        currentMap.buildings = prevCustom;
        currentMap.buildingById = new Map(prevCustom.map(b => [b.id, b]));
      }
      renderMapSVG();
    });

    // Mode bar (delegated)
    dom.floatingModeBar.addEventListener('click', e => {
      const btn = e.target.closest('.mode-btn');
      if (!btn) return;
      setActiveMode(btn.getAttribute('data-mode'));
      playSfx('click');
    });

    // Stamp tray (delegated)
    dom.stampTray.addEventListener('click', e => {
      const catBtn = e.target.closest('button[data-stamp-cat]');
      if (catBtn) {
        activeStampCat = catBtn.getAttribute('data-stamp-cat');
        playSfx('click');
        renderStampTray();
        return;
      }
      const btn = e.target.closest('button[data-stamp]');
      if (!btn) return;
      activeStampType = btn.getAttribute('data-stamp');
      playSfx('click');
      renderStampTray();
    });

    // Delegated SVG click handler (buildings + stamp placement)
    dom.townSvg.addEventListener('click', e => {
      const nodeEl = e.target.closest('.building-node');
      if (nodeEl && activeMode !== 'stamp') {
        const bid = nodeEl.getAttribute('data-bid');
        const b = currentMap.buildingById.get(bid);
        if (!b) return;

        if (activeMode === 'erase') {
          currentMap.buildings = currentMap.buildings.filter(item => item.id !== bid);
          currentMap.buildingById.delete(bid);
          if (dirStartId === bid || dirEndId === bid) clearDirections(false);
          state.customBuildings = currentMap.buildings;
          scheduleSave();
          playSfx('click');
          renderMapSVG();
          showToast(`Removed ${b.name}`, 'info');
          return;
        }

        if (activeMode === 'directions') {
          handleDirectionsClick(b);
          return;
        }

        if (activeMode === 'inspect') {
          selectedBuildingId = bid;
          openInspectCard(b);
          playSfx('click');
          renderMapSVG();
        }
        return;
      }

      if (activeMode === 'stamp') {
        const rect = dom.townSvg.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * currentMap.W;
        const y = ((e.clientY - rect.top) / rect.height) * currentMap.H;
        const def = CATALOG_MAP.get(activeStampType);
        if (!def) return;
        const newB = {
          id: `stamp_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          type: def.id,
          name: def.name,
          cat: def.cat,
          color: def.color,
          roof: def.roof,
          icon: def.icon,
          x, y,
          w: def.w,
          h: def.h,
          angle: 0,
          street: 'Custom Spot'
        };
        currentMap.buildings.push(newB);
        currentMap.buildingById.set(newB.id, newB);
        lastStampedId = newB.id;
        state.customBuildings = currentMap.buildings;
        scheduleSave();
        playSfx('pop');
        renderMapSVG();
      }
    });

    // Inspect popover actions
    dom.btnInspectClose.addEventListener('click', () => {
      selectedBuildingId = null;
      dom.inspectPopover.classList.add('hidden');
      renderMapSVG();
    });
    dom.inspectNameInput.addEventListener('input', e => {
      const b = currentMap.buildingById.get(selectedBuildingId);
      if (!b) return;
      b.name = e.target.value;
      state.customBuildings = currentMap.buildings;
      updateBuildingLabelInPlace(b);
      if (dirStartId === b.id) dom.dirStartName.textContent = b.name;
      if (dirEndId === b.id) dom.dirEndName.textContent = b.name;
      scheduleSave();
    });
    dom.btnInspectRotate.addEventListener('click', () => {
      const b = currentMap.buildingById.get(selectedBuildingId);
      if (!b) return;
      b.angle = ((b.angle || 0) + 15) % 360;
      state.customBuildings = currentMap.buildings;
      scheduleSave();
      renderMapSVG();
    });
    dom.btnInspectDelete.addEventListener('click', () => {
      if (!selectedBuildingId) return;
      currentMap.buildings = currentMap.buildings.filter(x => x.id !== selectedBuildingId);
      currentMap.buildingById.delete(selectedBuildingId);
      if (dirStartId === selectedBuildingId || dirEndId === selectedBuildingId) clearDirections(false);
      selectedBuildingId = null;
      state.customBuildings = currentMap.buildings;
      dom.inspectPopover.classList.add('hidden');
      scheduleSave();
      playSfx('click');
      renderMapSVG();
    });

    // Directions Game actions
    dom.btnDirClose.addEventListener('click', () => setActiveMode('inspect'));
    dom.btnDirClear.addEventListener('click', () => clearDirections(true));
    dom.btnDirRandom.addEventListener('click', () => {
      const list = currentMap.buildings.filter(b => b.type !== 'house');
      if (list.length < 2) {
        showToast('Add at least 2 places first.', 'info');
        return;
      }
      const a = list[Math.floor(Math.random() * list.length)];
      let b = list[Math.floor(Math.random() * list.length)];
      while (b.id === a.id) b = list[Math.floor(Math.random() * list.length)];
      dirStartId = a.id;
      dirEndId = b.id;
      dom.dirStartName.textContent = a.name;
      dom.dirEndName.textContent = b.name;
      computeRoute(a, b);
    });
    dom.btnDirRevealNext.addEventListener('click', () => {
      if (dirRevealedCount < dirSteps.length) {
        dirRevealedCount++;
        renderDirSteps();
        playSfx('click');
      }
    });
    dom.chkDirLine.addEventListener('change', renderMapSVG);
    dom.chkDirQuiz.addEventListener('change', renderMapSVG);
    dom.btnDirPrepPrompt.addEventListener('click', () => {
      const list = currentMap.buildings.filter(b => b.type !== 'house');
      if (!list.length) return;
      const target = list[Math.floor(Math.random() * list.length)];
      dom.dirPrepBox.classList.remove('hidden');
      dom.dirPrepBox.innerHTML = `Ask the class: <b>"Where is the ${escapeText(target.name)}?"</b>`;
      playSfx('pop');
    });

    // Zoom, Pan (Pointer Events for mouse + smartboard touch), Wheel & Fullscreen
    dom.btnZoomIn.addEventListener('click', () => {
      zoom = Math.min(3.0, zoom + 0.15);
      updateTransform();
    });
    dom.btnZoomOut.addEventListener('click', () => {
      zoom = Math.max(0.35, zoom - 0.15);
      updateTransform();
    });
    dom.btnZoomFit.addEventListener('click', fitMapToStage);
    dom.btnFullscreen.addEventListener('click', () => {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {
          if (qcMode === 'custom') dom.btnToggleSidebar.click();
        });
      } else if (qcMode === 'custom') {
        dom.btnToggleSidebar.click();
      }
      playSfx('click');
    });
    document.addEventListener('fullscreenchange', () => {
      const isFs = Boolean(document.fullscreenElement);
      setButtonIcon(dom.btnFullscreen, isFs ? 'minimize-2' : 'maximize-2', 'w-3.5 h-3.5');
      requestAnimationFrame(fitMapToStage);
    });

    dom.mapStage.addEventListener('wheel', e => {
      if (e.target.closest('#directions-panel, #inspect-popover, #stamp-tray')) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      zoom = Math.max(0.35, Math.min(3.0, zoom + delta));
      updateTransform();
    }, { passive: false });

    let dragPending = false;
    let dragOriginX = 0;
    let dragOriginY = 0;
    dom.mapStage.addEventListener('pointerdown', e => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (e.target.closest('button, input, #directions-panel, #inspect-popover, #stamp-tray, #floating-mode-bar, #floating-zoom-bar, #quick-dock')) return;
      if (activeMode === 'stamp') return;
      dragPending = true;
      isDragging = false;
      activePointerId = e.pointerId;
      dragOriginX = e.clientX;
      dragOriginY = e.clientY;
      dragStartX = e.clientX - panX;
      dragStartY = e.clientY - panY;
    });
    dom.mapStage.addEventListener('pointermove', e => {
      if (e.pointerId !== activePointerId) return;
      if (dragPending && !isDragging) {
        if (Math.hypot(e.clientX - dragOriginX, e.clientY - dragOriginY) < 4) return;
        isDragging = true;
        dom.mapStage.classList.add('dragging');
        dom.mapStage.setPointerCapture?.(e.pointerId);
      }
      if (!isDragging) return;
      panX = e.clientX - dragStartX;
      panY = e.clientY - dragStartY;
      updateTransform();
    });
    const endDrag = e => {
      if (e && e.pointerId !== activePointerId) return;
      dragPending = false;
      isDragging = false;
      activePointerId = null;
      dom.mapStage.classList.remove('dragging');
    };
    dom.mapStage.addEventListener('pointerup', endDrag);
    dom.mapStage.addEventListener('pointercancel', endDrag);

    // Keyboard shortcuts
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        dom.exportDropdown.classList.add('hidden');
        if (selectedBuildingId) {
          selectedBuildingId = null;
          dom.inspectPopover.classList.add('hidden');
          renderMapSVG();
        } else if (activeMode !== 'inspect') {
          setActiveMode('inspect');
        }
      }
    });

    // Visibility-aware animation & persistence flush
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopTrainLoop();
        flushSave();
      } else {
        syncTrainLoop();
    syncCarLoop();
      }
    });
    window.addEventListener('pagehide', () => {
      stopTrainLoop();
      flushSave();
    });

    if (typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(() => {
        if (!isDragging) fitMapToStage();
      });
      resizeObserver.observe(dom.mapStage);
    } else {
      window.addEventListener('resize', fitMapToStage);
    }
  }

  function init() {
    cacheDom();
    loadState();
    qcMode = readQcMode();

    renderOverlaysUI();
    renderCatalogUI();
    renderStampTray();

    currentMap = generateTownData();
    renderStreetNamesEditor();
    syncControlUI();
    setQcMode(qcMode, false);
    setActiveMode('inspect');
    renderMapSVG();
    bindEvents();
    requestAnimationFrame(fitMapToStage);
    refreshIcons();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
