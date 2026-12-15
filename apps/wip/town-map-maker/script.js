/* ==========================================================================
   1. STATE & PRELOADED ELT CLASSROOM DATA
   ========================================================================== */
const STORAGE_KEY = 'klasskit_town-map-maker_v1';
const QC_MODE_KEY = 'kk_town-map-maker_mode';

const DEFAULT_LANDMARKS = [
  { id: 'library', name: 'Library', icon: 'book-open', color: '#38bdf8', enabled: true },
  { id: 'bakery', name: 'Bakery', icon: 'croissant', color: '#ff9f43', enabled: true },
  { id: 'hospital', name: 'Hospital', icon: 'cross', color: '#ff6b6b', enabled: true },
  { id: 'cinema', name: 'Cinema', icon: 'clapperboard', color: '#a855f7', enabled: true },
  { id: 'station', name: 'Train Station', icon: 'train-front', color: '#f97316', enabled: true },
  { id: 'supermarket', name: 'Supermarket', icon: 'shopping-cart', color: '#2ed573', enabled: true },
  { id: 'post_office', name: 'Post Office', icon: 'mail', color: '#eab308', enabled: true },
  { id: 'police', name: 'Police Station', icon: 'shield', color: '#3b82f6', enabled: true },
  { id: 'museum', name: 'Museum', icon: 'landmark', color: '#ec4899', enabled: true },
  { id: 'fire_station', name: 'Fire Station', icon: 'flame', color: '#ef4444', enabled: true },
  { id: 'cafe', name: 'Sunny Cafe', icon: 'coffee', color: '#d97706', enabled: true },
  { id: 'bank', name: 'City Bank', icon: 'banknote', color: '#10b981', enabled: true },
  { id: 'school', name: 'High School', icon: 'graduation-cap', color: '#6366f1', enabled: true },
  { id: 'pharmacy', name: 'Pharmacy', icon: 'pill', color: '#14b8a6', enabled: true },
  { id: 'bookshop', name: 'Bookshop', icon: 'library', color: '#f43f5e', enabled: true },
  { id: 'hotel', name: 'Grand Hotel', icon: 'bed-double', color: '#8b5cf6', enabled: true }
];

const DEFAULT_STREETS_H = [
  'Oak Street',
  'Maple Avenue',
  'River Road',
  'Market Lane'
];

const DEFAULT_STREETS_V = [
  'Elm Street',
  'Pine Avenue',
  'King Street',
  'Park Road',
  'Harbor Way'
];

const SVG_ICONS = {
  'book-open': '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  'croissant': '<path d="m4.6 13.11 5.79-3.21c1.89-1.05 4.79 1.78 3.71 3.71l-3.22 5.81C8.8 23.16.79 15.23 4.6 13.11Z"/><path d="m10.5 9.5-1-2.29C9.2 6.48 8.8 6 8 6H4.5C2.79 6 2 6.5 2 8.5a7.71 7.71 0 0 0 2 4.83"/><path d="M8 6c0-1.55.24-4-2-4-2 0-2.5 2.17-2.5 4"/>',
  'cross': '<path d="M11 2a2 2 0 0 0-2 2v5H4a2 2 0 0 0-2 2v2c0 1.1.9 2 2 2h5v5c0 1.1.9 2 2 2h2a2 2 0 0 0 2-2v-5h5a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2h-5V4a2 2 0 0 0-2-2h-2z"/>',
  'clapperboard': '<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"/><path d="m6.2 5.3 3.1 3.9"/><path d="m12.4 3.4 3.1 4"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  'train-front': '<path d="M8 3.1V7a4 4 0 0 0 8 0V3.1"/><path d="m9 15-1-1"/><path d="m15 15 1-1"/><path d="M9 19c-2.8 0-5-2.2-5-5v-4a8 8 0 0 1 16 0v4c0 2.8-2.2 5-5 5Z"/><path d="m8 19-2 3"/><path d="m16 19 2 3"/>',
  'shopping-cart': '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
  'mail': '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  'shield': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  'landmark': '<line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/>',
  'flame': '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  'coffee': '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>',
  'banknote': '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
  'graduation-cap': '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
  'pill': '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>',
  'library': '<path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/>',
  'bed-double': '<path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M12 4v6"/><path d="M2 18h20"/>',
  'store': '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/>',
  'trees': '<path d="M10 10v.2A3 3 0 0 1 8.9 16H5a3 3 0 0 1-1-5.8V10a3 3 0 0 1 6 0Z"/><path d="M7 16v6"/><path d="M13 19v3"/><path d="M12 19h8.3a1 1 0 0 0 .7-1.7L18 14h.3a1 1 0 0 0 .7-1.7L16 9h.2a1 1 0 0 0 .8-1.7L13 3l-1.4 1.5"/>',
  'ship': '<path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 .6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M19.38 20A11.6 11.6 0 0 0 21 14l-9-4-9 4c0 2.9.94 5.34 2.81 7.76"/><path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/><path d="M12 10v4"/><path d="M12 2v3"/>',
  'gamepad-2': '<line x1="6" x2="10" y1="11" y2="11"/><line x1="8" x2="8" y1="9" y2="13"/><line x1="15" x2="15.01" y1="12" y2="12"/><line x1="18" x2="18.01" y1="10" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z"/>',
  'dumbbell': '<path d="M14.4 14.4 9.6 9.6"/><path d="M18.657 21.485a2 2 0 1 1-2.829-2.828l-1.767 1.768a2 2 0 1 1-2.829-2.829l6.364-6.364a2 2 0 1 1 2.829 2.829l-1.768 1.767a2 2 0 1 1 2.828 2.829z"/><path d="m21.5 21.5-1.4-1.4"/><path d="M3.9 3.9 2.5 2.5"/><path d="M6.404 12.768a2 2 0 1 1-2.829-2.829l1.768-1.767a2 2 0 1 1-2.828-2.829l2.828-2.828a2 2 0 1 1 2.829 2.828l1.767-1.768a2 2 0 1 1 2.829 2.829z"/>'
};

let state = {
  qcMode: 'quick', // 'quick' | 'custom'
  soundEnabled: true,
  appMode: 'normal', // 'normal' | 'asymmetric'
  gridPreset: 'standard', // 'starter' (3x2) | 'standard' (3x3) | 'challenge' (4x3)
  showCompass: true,
  includePark: true,
  showRoute: true,
  showAllLabelsNormal: true,
  normalActivityTab: 'builder', // 'builder' | 'quiz'
  quizRevealed: false,
  quizScore: 0,
  quizFeedback: null,
  asymmetricView: 'split', // 'split' | 'A' | 'B' | 'reveal'
  selectedStepIndex: -1,
  streetsH: [...DEFAULT_STREETS_H],
  streetsV: [...DEFAULT_STREETS_V],
  landmarksPool: JSON.parse(JSON.stringify(DEFAULT_LANDMARKS)),
  mapData: null,
  startNodeId: null,
  targetLotId: null,
  solvedA: [],
  solvedB: []
};

let pendingGuessContext = null;

function notify(msg, type = 'info') {
  if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
    window.KlassKitModalToast.toast(msg, type);
  }
}

/* ==========================================================================
   2. WEB AUDIO API SOUND EFFECTS
   ========================================================================== */
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function playTone(freq, type = 'sine', duration = 0.12, delay = 0) {
  if (!state.soundEnabled) return;
  try {
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime + delay);
    gain.gain.setValueAtTime(0.11, audioCtx.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + delay + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(audioCtx.currentTime + delay);
    osc.stop(audioCtx.currentTime + delay + duration);
  } catch (e) {
    // Ignore audio autoplay block
  }
}

function sfxClick() { playTone(520, 'triangle', 0.08); }
function sfxGenerate() {
  playTone(440, 'triangle', 0.09, 0);
  playTone(554, 'triangle', 0.09, 0.06);
  playTone(659, 'triangle', 0.14, 0.12);
}
function sfxSuccess() {
  playTone(523.25, 'sine', 0.11, 0);
  playTone(659.25, 'sine', 0.11, 0.08);
  playTone(783.99, 'sine', 0.18, 0.16);
}
function sfxOops() {
  playTone(260, 'sawtooth', 0.14, 0);
  playTone(210, 'sawtooth', 0.18, 0.1);
}

/* ==========================================================================
   3. PERSISTENCE (LOCALSTORAGE)
   ========================================================================== */
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    localStorage.setItem(QC_MODE_KEY, state.qcMode);
  } catch (e) {
    console.warn('Could not save state to localStorage', e);
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state = { ...state, ...parsed };
      if (!Array.isArray(state.landmarksPool) || state.landmarksPool.length < 6) {
        state.landmarksPool = JSON.parse(JSON.stringify(DEFAULT_LANDMARKS));
      }
      if (!Array.isArray(state.streetsH) || state.streetsH.length < 4) {
        state.streetsH = [...DEFAULT_STREETS_H];
      }
      if (!Array.isArray(state.streetsV) || state.streetsV.length < 5) {
        state.streetsV = [...DEFAULT_STREETS_V];
      }
    }
    const savedQc = localStorage.getItem(QC_MODE_KEY);
    if (savedQc === 'quick' || savedQc === 'custom') {
      state.qcMode = savedQc;
    } else {
      state.qcMode = 'quick';
    }
  } catch (e) {
    console.warn('Could not load saved state', e);
  }
}

/* ==========================================================================
   4. PROCEDURAL TOWN MAP & ASYMMETRIC INFO-GAP GENERATOR
   ========================================================================== */
function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateNewMap(silent = false) {
  const presetConfig = {
    starter: { cols: 3, rows: 2, allowPark: false },
    standard: { cols: 3, rows: 3, allowPark: true },
    challenge: { cols: 4, rows: 3, allowPark: true }
  }[state.gridPreset] || { cols: 3, rows: 3, allowPark: true };

  const { cols, rows, allowPark } = presetConfig;
  const svgW = 920;
  const svgH = 620;
  const margin = 14;
  const roadW = 46;

  const totalBlockW = svgW - margin * 2 - (cols + 1) * roadW;
  const totalBlockH = svgH - margin * 2 - (rows + 1) * roadW;
  const blockW = totalBlockW / cols;
  const blockH = totalBlockH / rows;

  const vRoads = [];
  for (let c = 0; c <= cols; c++) {
    const x = margin + roadW / 2 + c * (blockW + roadW);
    vRoads.push({
      index: c,
      x,
      name: state.streetsV[c % state.streetsV.length] || DEFAULT_STREETS_V[c % DEFAULT_STREETS_V.length]
    });
  }

  const hRoads = [];
  for (let r = 0; r <= rows; r++) {
    const y = margin + roadW / 2 + r * (blockH + roadW);
    hRoads.push({
      index: r,
      y,
      name: state.streetsH[r % state.streetsH.length] || DEFAULT_STREETS_H[r % DEFAULT_STREETS_H.length]
    });
  }

  const nodes = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      nodes.push({
        id: `n_${r}_${c}`,
        r,
        c,
        x: vRoads[c].x,
        y: hRoads[r].y,
        hStreet: hRoads[r].name,
        vStreet: vRoads[c].name
      });
    }
  }

  let parkBlockKey = null;
  if (allowPark && state.includePark) {
    const pr = Math.floor(rows / 2);
    const pc = Math.floor(cols / 2);
    parkBlockKey = `${pr}_${pc}`;
  }

  const lots = [];
  const parks = [];
  const pad = 8;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const bx = margin + roadW + c * (blockW + roadW);
      const by = margin + roadW + r * (blockH + roadW);

      if (`${r}_${c}` === parkBlockKey) {
        parks.push({
          id: `park_${r}_${c}`,
          name: 'Central Park',
          x: bx + pad,
          y: by + pad,
          w: blockW - pad * 2,
          h: blockH - pad * 2
        });
        continue;
      }

      const halfGap = 8;
      const lotW = (blockW - pad * 2 - halfGap) / 2;
      const lotH = blockH - pad * 2;
      const leftFacesTop = (r + c) % 2 === 0;
      const rightFacesTop = (r + c) % 2 !== 0;

      lots.push({
        id: `lot_${r}_${c}_L`,
        r,
        c,
        side: 'L',
        x: bx + pad,
        y: by + pad,
        w: lotW,
        h: lotH,
        doorSide: leftFacesTop ? 'top' : 'bottom',
        streetName: leftFacesTop ? hRoads[r].name : hRoads[r + 1].name,
        crossStreetName: vRoads[c].name,
        roadRow: leftFacesTop ? r : r + 1,
        leftNodeId: `n_${leftFacesTop ? r : r + 1}_${c}`,
        rightNodeId: `n_${leftFacesTop ? r : r + 1}_${c + 1}`,
        doorX: bx + pad + lotW / 2,
        doorY: leftFacesTop ? hRoads[r].y : hRoads[r + 1].y
      });

      lots.push({
        id: `lot_${r}_${c}_R`,
        r,
        c,
        side: 'R',
        x: bx + pad + lotW + halfGap,
        y: by + pad,
        w: lotW,
        h: lotH,
        doorSide: rightFacesTop ? 'top' : 'bottom',
        streetName: rightFacesTop ? hRoads[r].name : hRoads[r + 1].name,
        crossStreetName: vRoads[c + 1].name,
        roadRow: rightFacesTop ? r : r + 1,
        leftNodeId: `n_${rightFacesTop ? r : r + 1}_${c}`,
        rightNodeId: `n_${rightFacesTop ? r : r + 1}_${c + 1}`,
        doorX: bx + pad + lotW + halfGap + lotW / 2,
        doorY: rightFacesTop ? hRoads[r].y : hRoads[r + 1].y
      });
    }
  }

  let activePool = state.landmarksPool.filter(l => l.enabled);
  if (activePool.length < lots.length) {
    activePool = [...DEFAULT_LANDMARKS];
  }
  const chosenLandmarks = shuffleArray(activePool).slice(0, lots.length);

  lots.forEach((lot, idx) => {
    const lm = chosenLandmarks[idx % chosenLandmarks.length];
    lot.landmarkId = lm.id;
    lot.name = lm.name;
    lot.icon = lm.icon;
    lot.color = lm.color;
    lot.asymmetricRole = 'shared';
    lot.mysteryNumA = null;
    lot.mysteryNumB = null;
  });

  const indices = shuffleArray(lots.map((_, i) => i));
  const anchorCount = Math.min(3, Math.floor(lots.length / 4));
  const remaining = indices.slice(anchorCount);
  const half = Math.ceil(remaining.length / 2);
  const aOnlyIndices = remaining.slice(0, half);
  const bOnlyIndices = remaining.slice(half);

  let countBNum = 1;
  aOnlyIndices.forEach(idx => {
    lots[idx].asymmetricRole = 'A_only';
    lots[idx].mysteryNumB = countBNum++;
  });

  let countANum = 1;
  bOnlyIndices.forEach(idx => {
    lots[idx].asymmetricRole = 'B_only';
    lots[idx].mysteryNumA = countANum++;
  });

  const defaultStartCol = Math.floor(cols / 2);
  const startNode = nodes.find(n => n.r === rows && n.c === defaultStartCol) || nodes[0];

  const sortedByDist = [...lots].sort((a, b) => {
    const da = Math.hypot(a.doorX - startNode.x, a.doorY - startNode.y);
    const db = Math.hypot(b.doorX - startNode.x, b.doorY - startNode.y);
    return db - da;
  });
  const targetLot = sortedByDist[Math.floor(Math.random() * Math.min(4, sortedByDist.length))] || lots[0];

  state.mapData = {
    svgW,
    svgH,
    margin,
    roadW,
    cols,
    rows,
    blockW,
    blockH,
    vRoads,
    hRoads,
    nodes,
    lots,
    parks
  };
  state.startNodeId = startNode.id;
  state.targetLotId = targetLot ? targetLot.id : null;
  state.selectedStepIndex = -1;
  state.quizRevealed = false;
  state.quizFeedback = null;
  state.solvedA = [];
  state.solvedB = [];

  if (!silent) sfxGenerate();
  saveState();
  renderAll();
}

/* ==========================================================================
   5. SHORTEST-PATH ROUTING & NATURAL ESL DIRECTION ENGINE
   ========================================================================== */
function computeRouteAndDirections() {
  const map = state.mapData;
  if (!map || !state.startNodeId || !state.targetLotId) return null;

  const startNode = map.nodes.find(n => n.id === state.startNodeId);
  const targetLot = map.lots.find(l => l.id === state.targetLotId);
  if (!startNode || !targetLot) return null;

  const leftNode = map.nodes.find(n => n.id === targetLot.leftNodeId);
  const rightNode = map.nodes.find(n => n.id === targetLot.rightNodeId);
  if (!leftNode || !rightNode) return null;

  function buildGridPath(fromNode, toNode) {
    const pts = [{ x: fromNode.x, y: fromNode.y, node: fromNode }];
    let curR = fromNode.r;
    let curC = fromNode.c;

    const stepR = toNode.r > curR ? 1 : -1;
    while (curR !== toNode.r) {
      curR += stepR;
      const n = map.nodes.find(item => item.r === curR && item.c === curC);
      pts.push({ x: n.x, y: n.y, node: n });
    }

    const stepC = toNode.c > curC ? 1 : -1;
    while (curC !== toNode.c) {
      curC += stepC;
      const n = map.nodes.find(item => item.r === curR && item.c === curC);
      pts.push({ x: n.x, y: n.y, node: n });
    }
    return pts;
  }

  const pathViaLeft = buildGridPath(startNode, leftNode);
  const pathViaRight = buildGridPath(startNode, rightNode);

  const distLeft = pathViaLeft.length + Math.abs(targetLot.doorX - leftNode.x) / map.blockW;
  const distRight = pathViaRight.length + Math.abs(targetLot.doorX - rightNode.x) / map.blockW;

  const chosenPts = distLeft <= distRight ? pathViaLeft : pathViaRight;
  const finalApproachPt = { x: targetLot.doorX, y: targetLot.doorY, isDoor: true };
  const fullPoints = [...chosenPts, finalApproachPt];

  const legs = [];
  for (let i = 0; i < fullPoints.length - 1; i++) {
    const p1 = fullPoints[i];
    const p2 = fullPoints[i + 1];
    const dx = Math.sign(Math.round(p2.x - p1.x));
    const dy = Math.sign(Math.round(p2.y - p1.y));
    if (dx === 0 && dy === 0) continue;

    const streetName = dx !== 0
      ? (map.hRoads.find(h => Math.abs(h.y - p1.y) < 2)?.name || 'Main Street')
      : (map.vRoads.find(v => Math.abs(v.x - p1.x) < 2)?.name || 'Central Avenue');

    const prevLeg = legs[legs.length - 1];
    if (prevLeg && prevLeg.dx === dx && prevLeg.dy === dy) {
      prevLeg.to = p2;
      prevLeg.blocks += p2.isDoor ? 0.5 : 1;
    } else {
      legs.push({
        from: p1,
        to: p2,
        dx,
        dy,
        streetName,
        blocks: p2.isDoor ? 0.5 : 1
      });
    }
  }

  const steps = [];
  legs.forEach((leg, idx) => {
    const blockCount = Math.max(1, Math.round(leg.blocks));
    const blockPhrase = blockCount === 1 ? 'for 1 block' : `for ${blockCount} blocks`;

    if (idx === 0) {
      const compassDir = leg.dy < 0 ? 'north (up)' : leg.dy > 0 ? 'south (down)' : leg.dx > 0 ? 'east (right)' : 'west (left)';
      steps.push({
        icon: 'arrow-up',
        title: `Start on ${leg.streetName}`,
        text: `Go straight ${compassDir} along ${leg.streetName} ${idx === legs.length - 1 ? 'toward the middle of the block' : blockPhrase}.`,
        highlightPt: leg.to
      });
    } else {
      const prev = legs[idx - 1];
      const cross = prev.dx * leg.dy - prev.dy * leg.dx;
      const turnWord = cross < 0 ? 'Turn left' : 'Turn right';
      const turnIcon = cross < 0 ? 'corner-up-left' : 'corner-up-right';
      steps.push({
        icon: turnIcon,
        title: `${turnWord} onto ${leg.streetName}`,
        text: `${turnWord} at ${leg.streetName} and go straight ${idx === legs.length - 1 ? 'along the block' : blockPhrase}.`,
        highlightPt: leg.from
      });
    }
  });

  const lastLeg = legs[legs.length - 1] || { dx: 1, dy: 0 };
  const lotCenterY = targetLot.y + targetLot.h / 2;
  const vecToBuildingY = lotCenterY - targetLot.doorY;
  const sideCross = lastLeg.dx * vecToBuildingY;
  const sidePhrase = sideCross < 0 ? 'on your left' : 'on your right';

  const sameBlockSibling = map.lots.find(
    l => l.id !== targetLot.id && l.r === targetLot.r && l.c === targetLot.c && l.doorSide === targetLot.doorSide
  );
  const oppositeLot = map.lots.find(
    l => l.id !== targetLot.id && l.roadRow === targetLot.roadRow && l.doorSide !== targetLot.doorSide && Math.abs(l.doorX - targetLot.doorX) < map.blockW * 0.7
  );

  let relationClause = `It's ${sidePhrase} on ${targetLot.streetName}`;
  if (oppositeLot && oppositeLot.asymmetricRole !== 'hidden') {
    relationClause += `, opposite the ${oppositeLot.name}`;
  } else if (sameBlockSibling) {
    relationClause += `, next to the ${sameBlockSibling.name}`;
  }
  relationClause += '.';

  steps.push({
    icon: 'map-pin',
    title: `Arrive at the ${targetLot.name}`,
    text: relationClause,
    highlightPt: finalApproachPt
  });

  return {
    startNode,
    targetLot,
    fullPoints,
    steps,
    sidePhrase,
    oppositeLot,
    sameBlockSibling
  };
}

/* ==========================================================================
   6. SVG MAP RENDERER (SHARED BY INTERACTIVE VIEW & A4 PRINT WORKSHEETS)
   ========================================================================== */
function buildMapSVG(options = {}) {
  const {
    viewPerspective = 'normal',
    showRoute = true,
    showAllLabels = true,
    interactive = true,
    printMonochrome = false,
    routeData = null,
    selectedStepIdx = -1
  } = options;

  const map = state.mapData;
  if (!map) return '';

  const { svgW, svgH, roadW, vRoads, hRoads, nodes, lots, parks } = map;

  const roadFill = printMonochrome ? '#e5e7eb' : 'var(--road-fill)';
  const roadStroke = printMonochrome ? '#111827' : 'var(--road-stroke)';
  const parkFill = printMonochrome ? '#f3f4f6' : 'var(--park-fill)';
  const cardBg = printMonochrome ? '#ffffff' : 'var(--card)';
  const inkColor = printMonochrome ? '#111827' : 'var(--ink)';
  const mutedInk = printMonochrome ? '#4b5563' : 'var(--ink-muted)';

  let svg = `<svg viewBox="0 0 ${svgW} ${svgH}" class="w-full h-full max-h-[540px] select-none" xmlns="http://www.w3.org/2000/svg">`;

  // 1. Road Base Layer
  hRoads.forEach(hr => {
    svg += `<rect x="8" y="${hr.y - roadW / 2 - 2.5}" width="${svgW - 16}" height="${roadW + 5}" rx="10" fill="${roadStroke}" />`;
  });
  vRoads.forEach(vr => {
    svg += `<rect x="${vr.x - roadW / 2 - 2.5}" y="8" width="${roadW + 5}" height="${svgH - 16}" rx="10" fill="${roadStroke}" />`;
  });

  hRoads.forEach(hr => {
    svg += `<rect x="10.5" y="${hr.y - roadW / 2}" width="${svgW - 21}" height="${roadW}" rx="8" fill="${roadFill}" />`;
  });
  vRoads.forEach(vr => {
    svg += `<rect x="${vr.x - roadW / 2}" y="10.5" width="${roadW}" height="${svgH - 21}" rx="8" fill="${roadFill}" />`;
  });

  // 2. Dashed Centerlines
  hRoads.forEach(hr => {
    svg += `<line x1="24" y1="${hr.y}" x2="${svgW - 24}" y2="${hr.y}" stroke="${roadStroke}" stroke-opacity="0.22" stroke-width="2" stroke-dasharray="10 10" />`;
  });
  vRoads.forEach(vr => {
    svg += `<line x1="${vr.x}" y1="24" x2="${vr.x}" y2="${svgH - 24}" stroke="${roadStroke}" stroke-opacity="0.22" stroke-width="2" stroke-dasharray="10 10" />`;
  });

  nodes.forEach(n => {
    svg += `<rect x="${n.x - roadW / 2 + 2}" y="${n.y - roadW / 2 + 2}" width="${roadW - 4}" height="${roadW - 4}" fill="${roadFill}" />`;
  });

  // 3. Street Name Pill Labels
  hRoads.forEach(hr => {
    for (let c = 0; c < vRoads.length - 1; c++) {
      if (c % 2 === 0 || vRoads.length <= 4) {
        const midX = (vRoads[c].x + vRoads[c + 1].x) / 2;
        const pillW = Math.min(116, hr.name.length * 7.2 + 18);
        svg += `
          <g transform="translate(${midX}, ${hr.y})">
            <rect x="${-pillW / 2}" y="-10" width="${pillW}" height="20" rx="10" fill="${cardBg}" stroke="${roadStroke}" stroke-width="1.6" />
            <text x="0" y="3.5" text-anchor="middle" font-family="Nunito, sans-serif" font-size="10.5" font-weight="800" fill="${inkColor}">${escapeXml(hr.name)}</text>
          </g>
        `;
      }
    }
  });

  vRoads.forEach(vr => {
    for (let r = 0; r < hRoads.length - 1; r++) {
      if (r % 2 === 0 || hRoads.length <= 3) {
        const midY = (hRoads[r].y + hRoads[r + 1].y) / 2;
        const pillW = Math.min(104, vr.name.length * 7 + 16);
        svg += `
          <g transform="translate(${vr.x}, ${midY}) rotate(-90)">
            <rect x="${-pillW / 2}" y="-9.5" width="${pillW}" height="19" rx="9.5" fill="${cardBg}" stroke="${roadStroke}" stroke-width="1.6" />
            <text x="0" y="3.5" text-anchor="middle" font-family="Nunito, sans-serif" font-size="10" font-weight="800" fill="${inkColor}">${escapeXml(vr.name)}</text>
          </g>
        `;
      }
    }
  });

  // 4. Park Blocks
  parks.forEach(pk => {
    svg += `
      <g>
        <rect x="${pk.x + 3}" y="${pk.y + 3}" width="${pk.w}" height="${pk.h}" rx="14" fill="${roadStroke}" />
        <rect x="${pk.x}" y="${pk.y}" width="${pk.w}" height="${pk.h}" rx="14" fill="${parkFill}" stroke="${roadStroke}" stroke-width="2.5" />
        <circle cx="${pk.x + 26}" cy="${pk.y + 28}" r="12" fill="#2ed573" stroke="${roadStroke}" stroke-width="2" />
        <circle cx="${pk.x + pk.w - 28}" cy="${pk.y + pk.h - 28}" r="14" fill="#2ed573" stroke="${roadStroke}" stroke-width="2" />
        <rect x="${pk.x + pk.w / 2 - 54}" y="${pk.y + pk.h / 2 - 14}" width="108" height="28" rx="14" fill="${cardBg}" stroke="${roadStroke}" stroke-width="2" />
        <text x="${pk.x + pk.w / 2}" y="${pk.y + pk.h / 2 + 4.5}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="12.5" font-weight="700" fill="${inkColor}">${escapeXml(pk.name)}</text>
      </g>
    `;
  });

  // 5. Building Lots
  lots.forEach(lot => {
    const isTarget = viewPerspective === 'normal' && lot.id === state.targetLotId;
    const hideNormalLabel = viewPerspective === 'normal' && !showAllLabels && isTarget;

    let isMysterySpot = false;
    let mysteryNumber = null;
    let isSolvedByStudent = false;

    if (viewPerspective === 'A' && lot.asymmetricRole === 'B_only') {
      isMysterySpot = true;
      mysteryNumber = lot.mysteryNumA;
      isSolvedByStudent = state.solvedA.includes(lot.id);
    } else if (viewPerspective === 'B' && lot.asymmetricRole === 'A_only') {
      isMysterySpot = true;
      mysteryNumber = lot.mysteryNumB;
      isSolvedByStudent = state.solvedB.includes(lot.id);
    }

    const showMysteryCover = (isMysterySpot && !isSolvedByStudent) || hideNormalLabel;
    const headerFill = printMonochrome
      ? (showMysteryCover ? '#d1d5db' : '#e5e7eb')
      : (showMysteryCover ? '#94a3b8' : lot.color);

    const clickHandler = interactive
      ? (isMysterySpot && !isSolvedByStudent
          ? `onclick="openGuessModal('${viewPerspective}', '${lot.id}', ${mysteryNumber})"`
          : `onclick="handleLotClick('${lot.id}')"`)
      : '';

    const roleBadge = viewPerspective === 'reveal'
      ? (lot.asymmetricRole === 'A_only' ? 'A' : lot.asymmetricRole === 'B_only' ? 'B' : 'AB')
      : null;

    const doorW = 18;
    const doorH = 7;
    const doorRectX = lot.x + lot.w / 2 - doorW / 2;
    const doorRectY = lot.doorSide === 'top' ? lot.y - 3.5 : lot.y + lot.h - 3.5;

    const displayTitle = showMysteryCover
      ? (mysteryNumber ? `Mystery #${mysteryNumber}` : 'Mystery Place')
      : lot.name;
    const words = displayTitle.split(' ');
    let line1 = displayTitle;
    let line2 = '';
    if (words.length >= 2 && displayTitle.length > 11) {
      const mid = Math.ceil(words.length / 2);
      line1 = words.slice(0, mid).join(' ');
      line2 = words.slice(mid).join(' ');
    }

    svg += `<g class="${interactive ? 'map-building-group' : ''}" ${clickHandler}>`;
    svg += `<rect x="${lot.x + 3.5}" y="${lot.y + 3.5}" width="${lot.w}" height="${lot.h}" rx="12" fill="${roadStroke}" />`;

    if (isTarget && showRoute) {
      svg += `<rect x="${lot.x - 4}" y="${lot.y - 4}" width="${lot.w + 8}" height="${lot.h + 8}" rx="15" fill="none" stroke="var(--pink)" stroke-width="3.5" stroke-dasharray="6 4" />`;
    }

    svg += `<rect x="${lot.x}" y="${lot.y}" width="${lot.w}" height="${lot.h}" rx="12" fill="${cardBg}" stroke="${roadStroke}" stroke-width="2.5" />`;
    svg += `<path d="M ${lot.x + 12} ${lot.y} H ${lot.x + lot.w - 12} A 12 12 0 0 1 ${lot.x + lot.w} ${lot.y + 12} V ${lot.y + 22} H ${lot.x} V ${lot.y + 12} A 12 12 0 0 1 ${lot.x + 12} ${lot.y} Z" fill="${headerFill}" stroke="${roadStroke}" stroke-width="2" />`;
    svg += `<rect x="${doorRectX}" y="${doorRectY}" width="${doorW}" height="${doorH}" rx="3" fill="#ff9f43" stroke="${roadStroke}" stroke-width="1.8" />`;

    if (roleBadge) {
      const badgeBg = roleBadge === 'A' ? '#ff6b9d' : roleBadge === 'B' ? '#38bdf8' : '#2ed573';
      svg += `
        <rect x="${lot.x + lot.w - 28}" y="${lot.y + 4}" width="24" height="15" rx="7" fill="${badgeBg}" stroke="${roadStroke}" stroke-width="1.5" />
        <text x="${lot.x + lot.w - 16}" y="${lot.y + 14.5}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700" fill="#1e2230">${roleBadge}</text>
      `;
    } else if (isSolvedByStudent) {
      svg += `
        <rect x="${lot.x + lot.w - 24}" y="${lot.y + 4}" width="20" height="15" rx="7" fill="#2ed573" stroke="${roadStroke}" stroke-width="1.5" />
        <text x="${lot.x + lot.w - 14}" y="${lot.y + 14.5}" text-anchor="middle" font-family="Nunito, sans-serif" font-size="10" font-weight="900" fill="#1e2230">✓</text>
      `;
    }

    const cx = lot.x + lot.w / 2;
    const iconY = lot.y + 30;
    if (showMysteryCover) {
      svg += `<text x="${cx}" y="${iconY + 22}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="26" font-weight="700" fill="${mutedInk}">?</text>`;
    } else {
      const iconPath = SVG_ICONS[lot.icon] || SVG_ICONS['landmark'];
      svg += `
        <g transform="translate(${cx - 12}, ${iconY}) scale(1)" fill="none" stroke="${inkColor}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          ${iconPath}
        </g>
      `;
    }

    const labelY = lot.y + lot.h - (line2 ? 32 : 24);
    svg += `<rect x="${lot.x + 6}" y="${labelY}" width="${lot.w - 12}" height="${line2 ? 26 : 19}" rx="7" fill="${showMysteryCover ? 'transparent' : cardBg}" stroke="${showMysteryCover ? 'none' : roadStroke}" stroke-width="1.4" />`;

    if (line2) {
      svg += `
        <text x="${cx}" y="${labelY + 11}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="10.5" font-weight="600" fill="${inkColor}">${escapeXml(line1)}</text>
        <text x="${cx}" y="${labelY + 22}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="10.5" font-weight="600" fill="${inkColor}">${escapeXml(line2)}</text>
      `;
    } else {
      svg += `
        <text x="${cx}" y="${labelY + 13.5}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="11" font-weight="600" fill="${inkColor}">${escapeXml(line1)}</text>
      `;
    }

    svg += `</g>`;
  });

  // 6. Active Route Line (Normal Mode)
  if (viewPerspective === 'normal' && showRoute && routeData && routeData.fullPoints.length >= 2) {
    const ptsAttr = routeData.fullPoints.map(p => `${p.x},${p.y}`).join(' ');
    svg += `<polyline points="${ptsAttr}" fill="none" stroke="${roadStroke}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" />`;
    svg += `<polyline points="${ptsAttr}" fill="none" stroke="var(--pink)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="10 6" class="route-animated" />`;

    if (selectedStepIdx >= 0 && routeData.steps[selectedStepIdx]) {
      const hp = routeData.steps[selectedStepIdx].highlightPt;
      if (hp) {
        svg += `<circle cx="${hp.x}" cy="${hp.y}" r="13" fill="#ffd166" stroke="${roadStroke}" stroke-width="3" />`;
        svg += `<text x="${hp.x}" y="${hp.y + 4.5}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="12" font-weight="700" fill="#1e2230">${selectedStepIdx + 1}</text>`;
      }
    }
  }

  // 7. Clickable Intersection Nodes
  if (interactive) {
    nodes.forEach(n => {
      if (n.id === state.startNodeId) return;
      svg += `
        <circle
          cx="${n.x}"
          cy="${n.y}"
          r="5.5"
          fill="#38bdf8"
          stroke="${roadStroke}"
          stroke-width="1.8"
          opacity="0.45"
          class="map-node-dot"
          onclick="setStartNode('${n.id}')"
        >
          <title>Click to move YOU ARE HERE to ${escapeXml(n.hStreet)} &amp; ${escapeXml(n.vStreet)}</title>
        </circle>
      `;
    });
  }

  // 8. "YOU ARE HERE" Start Pin
  const startNode = nodes.find(n => n.id === state.startNodeId);
  if (startNode) {
    svg += `
      <g transform="translate(${startNode.x}, ${startNode.y})" class="${interactive ? 'pin-pulse' : ''}">
        <circle cx="0" cy="0" r="12" fill="#ff6b9d" stroke="${roadStroke}" stroke-width="2.5" />
        <circle cx="0" cy="0" r="4.5" fill="#ffffff" />
        <g transform="translate(0, -24)">
          <rect x="-42" y="-11" width="84" height="20" rx="10" fill="#ff6b9d" stroke="${roadStroke}" stroke-width="2" />
          <text x="0" y="2.5" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="9.5" font-weight="700" fill="#1e2230">YOU ARE HERE</text>
        </g>
      </g>
    `;
  }

  // 9. Optional Compass Rose
  if (state.showCompass) {
    svg += `
      <g transform="translate(${svgW - 38}, 38)">
        <circle cx="0" cy="0" r="22" fill="${cardBg}" stroke="${roadStroke}" stroke-width="2.2" />
        <polygon points="0,-16 4,-3 0,-6 -4,-3" fill="#ff6b9d" stroke="${roadStroke}" stroke-width="1.2" />
        <polygon points="0,16 4,3 0,6 -4,3" fill="${mutedInk}" />
        <text x="0" y="-17.5" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="9" font-weight="700" fill="${inkColor}">N</text>
        <text x="15" y="3" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="8" font-weight="700" fill="${mutedInk}">E</text>
        <text x="-15" y="3" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="8" font-weight="700" fill="${mutedInk}">W</text>
      </g>
    `;
  }

  svg += `</svg>`;
  return svg;
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ==========================================================================
   7. INTERACTIVE HANDLERS & QUICK/CUSTOM MODE
   ========================================================================== */
function setQcMode(mode) {
  state.qcMode = mode === 'custom' ? 'custom' : 'quick';
  if (state.qcMode === 'quick') {
    state.appMode = 'normal';
    state.normalActivityTab = 'builder';
    state.showAllLabelsNormal = true;
  }
  sfxClick();
  saveState();
  renderAll();
}

function setAppMode(mode) {
  state.appMode = mode;
  sfxClick();
  saveState();
  renderAll();
}

function setGridPreset(preset) {
  state.gridPreset = preset;
  generateNewMap();
}

function setStartNode(nodeId) {
  state.startNodeId = nodeId;
  state.selectedStepIndex = -1;
  sfxClick();
  saveState();
  renderAll();
}

function handleLotClick(lotId) {
  if (state.appMode === 'normal') {
    if (state.normalActivityTab === 'quiz' && !state.quizRevealed) {
      sfxClick();
      if (lotId === state.targetLotId) {
        state.quizRevealed = true;
        state.quizScore += 1;
        state.quizFeedback = { type: 'win', text: 'Bullseye! You followed the directions accurately!' };
        sfxSuccess();
        notify('Correct destination!', 'success');
      } else {
        const clickedLot = state.mapData.lots.find(l => l.id === lotId);
        state.quizFeedback = {
          type: 'retry',
          text: `Not the ${clickedLot ? clickedLot.name : 'one'} — check the turns and left/right clues again!`
        };
        sfxOops();
      }
      saveState();
      renderAll();
      return;
    }

    state.targetLotId = lotId;
    state.selectedStepIndex = -1;
    sfxClick();
    saveState();
    renderAll();
  }
}

function pickRandomTarget() {
  if (!state.mapData || !state.mapData.lots.length) return;
  const others = state.mapData.lots.filter(l => l.id !== state.targetLotId);
  const chosen = others[Math.floor(Math.random() * others.length)] || state.mapData.lots[0];
  state.targetLotId = chosen.id;
  state.selectedStepIndex = -1;
  state.quizRevealed = false;
  state.quizFeedback = null;
  sfxClick();
  saveState();
  renderAll();
}

function toggleShowRoute() {
  state.showRoute = !state.showRoute;
  sfxClick();
  saveState();
  renderAll();
}

function toggleShowAllLabelsNormal() {
  state.showAllLabelsNormal = !state.showAllLabelsNormal;
  sfxClick();
  saveState();
  renderAll();
}

function setNormalActivityTab(tab) {
  state.normalActivityTab = tab;
  state.quizRevealed = false;
  state.quizFeedback = null;
  if (tab === 'quiz') {
    state.showRoute = false;
    state.showAllLabelsNormal = false;
  } else {
    state.showRoute = true;
    state.showAllLabelsNormal = true;
  }
  sfxClick();
  saveState();
  renderAll();
}

function selectStep(idx) {
  state.selectedStepIndex = state.selectedStepIndex === idx ? -1 : idx;
  sfxClick();
  saveState();
  renderAll();
}

function setAsymmetricView(view) {
  state.asymmetricView = view;
  sfxClick();
  saveState();
  renderAll();
}

function copyDirectionsToClipboard() {
  const routeData = computeRouteAndDirections();
  if (!routeData) return;
  const lines = [
    `Directions to the ${routeData.targetLot.name} (from ${routeData.startNode.hStreet} & ${routeData.startNode.vStreet}):`,
    ...routeData.steps.map((s, i) => `${i + 1}. ${s.text}`)
  ];
  navigator.clipboard.writeText(lines.join('\n')).then(() => {
    sfxSuccess();
    notify('Directions copied to clipboard!', 'success');
  }).catch(() => {
    notify('Could not copy automatically.', 'warning');
  });
}

/* ==========================================================================
   8. ASYMMETRIC MYSTERY BUILDING GUESS FLOW
   ========================================================================== */
function openGuessModal(viewer, lotId, mysteryNum) {
  pendingGuessContext = { viewer, lotId, mysteryNum };
  const titleEl = document.getElementById('guess-modal-title');
  const listEl = document.getElementById('guess-options-list');

  titleEl.textContent = `Student ${viewer} — Identify Mystery #${mysteryNum}`;

  const missingLots = state.mapData.lots.filter(l =>
    viewer === 'A' ? l.asymmetricRole === 'B_only' : l.asymmetricRole === 'A_only'
  );
  const solvedList = viewer === 'A' ? state.solvedA : state.solvedB;

  listEl.innerHTML = missingLots.map(item => {
    const alreadyFound = solvedList.includes(item.id);
    return `
      <button
        type="button"
        onclick="submitMysteryGuess('${item.id}')"
        ${alreadyFound ? 'disabled' : ''}
        class="btn-chunky w-full justify-between px-3.5 py-2.5 text-sm bg-card text-ink"
      >
        <span class="flex items-center gap-2">
          <span class="w-3 h-3 rounded-full border border-line" style="background:${item.color}"></span>
          <span>${escapeXml(item.name)}</span>
        </span>
        <span class="text-xs font-mono-code uppercase ${alreadyFound ? 'text-[var(--color-green)]' : 'text-ink-muted'}">
          ${alreadyFound ? 'Found ✓' : 'Select'}
        </span>
      </button>
    `;
  }).join('');

  const modal = document.getElementById('guess-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  sfxClick();
}

function closeGuessModal() {
  const modal = document.getElementById('guess-modal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  pendingGuessContext = null;
}

function submitMysteryGuess(guessedLotId) {
  if (!pendingGuessContext) return;
  const { viewer, lotId } = pendingGuessContext;
  if (guessedLotId === lotId) {
    if (viewer === 'A' && !state.solvedA.includes(lotId)) state.solvedA.push(lotId);
    if (viewer === 'B' && !state.solvedB.includes(lotId)) state.solvedB.push(lotId);
    sfxSuccess();
    notify(`Student ${viewer} found a landmark!`, 'success');
    closeGuessModal();
    saveState();
    renderAll();
  } else {
    sfxOops();
    const modalTitle = document.getElementById('guess-modal-title');
    modalTitle.textContent = 'Not quite! Ask partner for directions again';
  }
}

function resetAsymmetricProgress() {
  state.solvedA = [];
  state.solvedB = [];
  sfxClick();
  saveState();
  renderAll();
}

/* ==========================================================================
   9. CUSTOMIZE MODAL HANDLERS (LANDMARKS & STREET NAMES)
   ========================================================================== */
function openEditorModal() {
  document.getElementById('opt-compass').checked = state.showCompass;
  document.getElementById('opt-park').checked = state.includePark;
  renderStreetEditors();
  renderLandmarkPoolEditor();
  const modal = document.getElementById('editor-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  sfxClick();
}

function closeEditorModal() {
  const modal = document.getElementById('editor-modal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function toggleOption(key, val) {
  state[key] = val;
  saveState();
  renderAll();
}

function renderStreetEditors() {
  const hEl = document.getElementById('street-h-list');
  const vEl = document.getElementById('street-v-list');
  if (hEl) {
    hEl.innerHTML = state.streetsH.map((name, idx) => `
      <input
        type="text"
        value="${escapeXml(name)}"
        maxlength="20"
        onchange="renameStreet('H', ${idx}, this.value)"
        class="w-full px-2.5 py-1.5 rounded-lg border-2 border-line bg-card text-ink text-xs font-bold outline-none"
      />
    `).join('');
  }
  if (vEl) {
    vEl.innerHTML = state.streetsV.map((name, idx) => `
      <input
        type="text"
        value="${escapeXml(name)}"
        maxlength="20"
        onchange="renameStreet('V', ${idx}, this.value)"
        class="w-full px-2.5 py-1.5 rounded-lg border-2 border-line bg-card text-ink text-xs font-bold outline-none"
      />
    `).join('');
  }
}

function renameStreet(axis, idx, val) {
  const trimmed = val.trim();
  if (!trimmed) return;
  if (axis === 'H' && state.streetsH[idx] !== undefined) state.streetsH[idx] = trimmed;
  if (axis === 'V' && state.streetsV[idx] !== undefined) state.streetsV[idx] = trimmed;
  saveState();
}

function resetStreetNames() {
  state.streetsH = [...DEFAULT_STREETS_H];
  state.streetsV = [...DEFAULT_STREETS_V];
  sfxClick();
  saveState();
  renderStreetEditors();
  notify('Default street names restored.', 'info');
}

function renderLandmarkPoolEditor() {
  const listEl = document.getElementById('landmark-pool-list');
  listEl.innerHTML = state.landmarksPool.map((lm, idx) => `
    <div class="flex items-center gap-2 p-2 rounded-xl border-2 border-line bg-card">
      <input
        type="checkbox"
        ${lm.enabled ? 'checked' : ''}
        onchange="toggleLandmarkEnabled(${idx}, this.checked)"
        class="w-4 h-4 accent-[var(--color-green)] cursor-pointer"
      />
      <span class="w-3.5 h-3.5 rounded-full border border-line shrink-0" style="background:${lm.color}"></span>
      <input
        type="text"
        value="${escapeXml(lm.name)}"
        maxlength="22"
        onchange="renameLandmarkInPool(${idx}, this.value)"
        class="flex-1 bg-transparent text-xs font-extrabold text-ink outline-none min-w-0"
      />
    </div>
  `).join('');
}

function toggleLandmarkEnabled(idx, enabled) {
  if (state.landmarksPool[idx]) {
    state.landmarksPool[idx].enabled = enabled;
    saveState();
  }
}

function renameLandmarkInPool(idx, newName) {
  const trimmed = newName.trim();
  if (trimmed && state.landmarksPool[idx]) {
    state.landmarksPool[idx].name = trimmed;
    saveState();
  }
}

function addCustomLandmark() {
  const nameInput = document.getElementById('new-landmark-name');
  const iconSelect = document.getElementById('new-landmark-icon');
  const name = nameInput.value.trim();
  if (!name) return;

  const paletteColors = ['#ff6b9d', '#ff9f43', '#2ed573', '#38bdf8', '#a855f7', '#eab308'];
  const color = paletteColors[state.landmarksPool.length % paletteColors.length];

  state.landmarksPool.unshift({
    id: 'custom_' + Date.now(),
    name,
    icon: iconSelect.value || 'store',
    color,
    enabled: true
  });
  nameInput.value = '';
  sfxSuccess();
  notify(`Added "${name}" to landmark pool!`, 'success');
  saveState();
  renderLandmarkPoolEditor();
}

function resetLandmarkPool() {
  state.landmarksPool = JSON.parse(JSON.stringify(DEFAULT_LANDMARKS));
  sfxClick();
  saveState();
  renderLandmarkPoolEditor();
  notify('Default ESL places restored.', 'info');
}

/* ==========================================================================
   10. DARK MODE, AUDIO & A4 PRINT WORKSHEETS
   ========================================================================== */
function toggleDarkMode() {
  const html = document.documentElement;
  const nextDark = !html.classList.contains('dark');
  html.classList.toggle('dark', nextDark);
  try {
    localStorage.setItem('theme_hub', nextDark ? 'dark' : 'light');
  } catch (e) {}
  sfxClick();
  renderHeaderIcons();
}

function toggleSound() {
  state.soundEnabled = !state.soundEnabled;
  if (state.soundEnabled) sfxClick();
  saveState();
  renderHeaderIcons();
}

function renderHeaderIcons() {
  const soundIcon = document.getElementById('icon-sound');
  const darkIcon = document.getElementById('icon-dark-mode');
  const isDark = document.documentElement.classList.contains('dark');
  if (soundIcon) soundIcon.setAttribute('data-lucide', state.soundEnabled ? 'volume-2' : 'volume-x');
  if (darkIcon) darkIcon.setAttribute('data-lucide', isDark ? 'sun' : 'moon');
  if (window.lucide) lucide.createIcons();
}

function printWorksheets() {
  const container = document.getElementById('print-sheet-container');
  const phraseBox = `
    <div style="border: 2px solid #111827; border-radius: 10px; padding: 8px 10px; background: #f9fafb; font-size: 11px;">
      <div style="font-family: Fredoka, sans-serif; font-weight: 700; text-transform: uppercase; margin-bottom: 4px;">Useful Direction Phrases</div>
      <ul style="margin: 0; padding-left: 16px; line-height: 1.45;">
        <li><strong>Ask:</strong> "Excuse me, how do I get to the ___?" / "Where is the ___?"</li>
        <li><strong>Move:</strong> "Go straight ahead on ___." / "Turn left / right at ___."</li>
        <li><strong>Locate:</strong> "It's on your left / right, opposite / next to the ___."</li>
      </ul>
    </div>
  `;

  if (state.appMode === 'asymmetric') {
    const missingForA = state.mapData.lots.filter(l => l.asymmetricRole === 'B_only');
    const missingForB = state.mapData.lots.filter(l => l.asymmetricRole === 'A_only');

    const makeSheet = (studentLabel, partnerLabel, perspective, missingList) => `
      <div class="print-page">
        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #111827; padding-bottom:6px;">
          <div>
            <span style="font-family:Fredoka,sans-serif; font-size:18px; font-weight:700; text-transform:uppercase;">Town Directions — Student ${studentLabel} Map</span>
            <span style="margin-left:10px; font-size:11px; font-weight:700; padding:2px 8px; border:1.5px solid #111827; border-radius:99px;">Pair Information Gap</span>
          </div>
          <div style="font-size:12px; font-weight:700;">Name: _______________________ &nbsp; Date: ___________</div>
        </div>

        <div style="display:grid; grid-template-columns: 2.15fr 1fr; gap: 14px; align-items:center; flex:1; padding: 6px 0;">
          <div style="height: 142mm; display:flex; align-items:center; justify-content:center;">
            ${buildMapSVG({ viewPerspective: perspective, interactive: false, printMonochrome: true })}
          </div>
          <div style="display:flex; flex-direction:column; gap:10px; justify-content:space-between; height:100%;">
            <div style="border:2px solid #111827; border-radius:10px; padding:10px;">
              <div style="font-family:Fredoka,sans-serif; font-size:13px; font-weight:700; text-transform:uppercase; margin-bottom:6px;">
                Your Mission: Find These Places
              </div>
              <p style="font-size:11px; margin:0 0 8px 0; color:#374151;">
                Ask <strong>Student ${partnerLabel}</strong> for directions from <em>YOU ARE HERE</em>, then write the Mystery # next to each place:
              </p>
              <div style="display:flex; flex-direction:column; gap:7px;">
                ${missingList.map(item => `
                  <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1.5px dashed #9ca3af; padding-bottom:4px; font-size:12px; font-weight:800;">
                    <span>☐ ${escapeXml(item.name)}</span>
                    <span style="font-family:JetBrains Mono,monospace; font-size:11px;">Spot #____</span>
                  </div>
                `).join('')}
              </div>
            </div>
            ${phraseBox}
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; font-size:10px; font-weight:700; color:#4b5563; border-top:1.5px solid #d1d5db; padding-top:4px;">
          <span>Start at YOU ARE HERE for every question. Do not show your map to your partner!</span>
          <span>Made with KlassKit</span>
        </div>
      </div>
    `;

    container.innerHTML =
      makeSheet('A', 'B', 'A', missingForA) +
      makeSheet('B', 'A', 'B', missingForB);
  } else {
    const sampleTargets = shuffleArray(state.mapData.lots).slice(0, 3);
    container.innerHTML = `
      <div class="print-page">
        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #111827; padding-bottom:6px;">
          <div>
            <span style="font-family:Fredoka,sans-serif; font-size:18px; font-weight:700; text-transform:uppercase;">Giving Directions — Town Map Activity</span>
          </div>
          <div style="font-size:12px; font-weight:700;">Name: _______________________ &nbsp; Date: ___________</div>
        </div>

        <div style="display:grid; grid-template-columns: 2.15fr 1fr; gap: 14px; align-items:center; flex:1; padding: 6px 0;">
          <div style="height: 142mm; display:flex; align-items:center; justify-content:center;">
            ${buildMapSVG({ viewPerspective: 'normal', showRoute: false, showAllLabels: true, interactive: false, printMonochrome: true })}
          </div>
          <div style="display:flex; flex-direction:column; gap:10px; justify-content:space-between; height:100%;">
            <div style="border:2px solid #111827; border-radius:10px; padding:10px;">
              <div style="font-family:Fredoka,sans-serif; font-size:13px; font-weight:700; text-transform:uppercase; margin-bottom:6px;">
                Speaking &amp; Writing Practice
              </div>
              <p style="font-size:11px; margin:0 0 8px 0; color:#374151;">
                Start at <strong>YOU ARE HERE</strong>. Give directions to your partner for each destination:
              </p>
              <div style="display:flex; flex-direction:column; gap:10px; font-size:12px; font-weight:800;">
                ${sampleTargets.map((t, i) => `
                  <div>
                    <div>${i + 1}. How do I get to the <strong>${escapeXml(t.name)}</strong>?</div>
                    <div style="border-bottom:1.5px solid #9ca3af; height:18px;"></div>
                    <div style="border-bottom:1.5px solid #9ca3af; height:18px;"></div>
                  </div>
                `).join('')}
              </div>
            </div>
            ${phraseBox}
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; font-size:10px; font-weight:700; color:#4b5563; border-top:1.5px solid #d1d5db; padding-top:4px;">
          <span>Tip: Use street names and prepositions (opposite, next to, on the corner of).</span>
          <span>Made with KlassKit</span>
        </div>
      </div>
    `;
  }

  window.print();
}

/* ==========================================================================
   11. MASTER UI RENDERER
   ========================================================================== */
function renderAll() {
  const isCustom = state.qcMode === 'custom';

  // Sync Quick | Custom top-center pill
  const btnQuick = document.getElementById('btn-qc-quick');
  const btnCustom = document.getElementById('btn-qc-custom');
  if (btnQuick && btnCustom) {
    if (!isCustom) {
      btnQuick.className = 'px-3.5 py-1 rounded-xl font-display text-xs md:text-sm font-bold uppercase transition-all flex items-center gap-1.5 bg-[var(--color-orange)] text-[var(--on-orange)] border-2 border-line shadow-hard-sm';
      btnCustom.className = 'px-3.5 py-1 rounded-xl font-display text-xs md:text-sm font-bold uppercase transition-all flex items-center gap-1.5 text-ink-muted hover:text-ink';
    } else {
      btnCustom.className = 'px-3.5 py-1 rounded-xl font-display text-xs md:text-sm font-bold uppercase transition-all flex items-center gap-1.5 bg-[var(--color-pink)] text-[var(--on-pink)] border-2 border-line shadow-hard-sm';
      btnQuick.className = 'px-3.5 py-1 rounded-xl font-display text-xs md:text-sm font-bold uppercase transition-all flex items-center gap-1.5 text-ink-muted hover:text-ink';
    }
  }

  // Toggle Custom-only header controls
  const btnCustomize = document.getElementById('btn-open-customize');
  const customModeBar = document.getElementById('custom-mode-bar');
  if (btnCustomize) btnCustomize.classList.toggle('hidden', !isCustom);
  if (customModeBar) {
    customModeBar.classList.toggle('hidden', !isCustom);
    customModeBar.classList.toggle('flex', isCustom);
  }

  // Sync header activity format toggle styles
  const btnNormal = document.getElementById('btn-mode-normal');
  const btnAsym = document.getElementById('btn-mode-asymmetric');
  if (btnNormal && btnAsym) {
    if (state.appMode === 'normal') {
      btnNormal.className = 'px-3 py-1 rounded-lg font-display text-xs font-bold uppercase transition-all flex items-center gap-1.5 bg-[var(--color-orange)] text-[var(--on-orange)] border-2 border-line shadow-hard-sm';
      btnAsym.className = 'px-3 py-1 rounded-lg font-display text-xs font-bold uppercase transition-all flex items-center gap-1.5 text-ink-muted hover:text-ink';
    } else {
      btnAsym.className = 'px-3 py-1 rounded-lg font-display text-xs font-bold uppercase transition-all flex items-center gap-1.5 bg-[var(--color-pink)] text-[var(--on-pink)] border-2 border-line shadow-hard-sm';
      btnNormal.className = 'px-3 py-1 rounded-lg font-display text-xs font-bold uppercase transition-all flex items-center gap-1.5 text-ink-muted hover:text-ink';
    }
  }

  // Sync Town Size pills
  ['starter', 'standard', 'challenge'].forEach(p => {
    const el = document.getElementById(`preset-${p}`);
    if (!el) return;
    if (state.gridPreset === p) {
      el.className = 'px-2.5 py-1 rounded-lg border-2 border-line text-xs font-extrabold uppercase bg-[var(--color-orange)] text-[var(--on-orange)] shadow-hard-sm';
    } else {
      el.className = 'px-2.5 py-1 rounded-lg border-2 border-line-muted text-xs font-extrabold uppercase bg-card text-ink-muted hover:border-line';
    }
  });

  const routeData = computeRouteAndDirections();
  const subcontrolsEl = document.getElementById('map-subcontrols');
  const viewportEl = document.getElementById('map-viewport');
  const footerEl = document.getElementById('map-footer-bar');
  const sidePanelEl = document.getElementById('side-panel-content');

  if (state.appMode === 'normal') {
    subcontrolsEl.innerHTML = `
      <button
        type="button"
        onclick="toggleShowRoute()"
        class="px-2.5 py-1 rounded-lg border-2 border-line text-xs font-extrabold uppercase flex items-center gap-1 ${state.showRoute ? 'bg-[var(--color-pink)] text-[var(--on-pink)]' : 'bg-card text-ink'}"
      >
        <i data-lucide="${state.showRoute ? 'eye' : 'eye-off'}" class="w-3.5 h-3.5"></i>
        <span>${state.showRoute ? 'Route Shown' : 'Route Hidden'}</span>
      </button>
      ${isCustom ? `
        <button
          type="button"
          onclick="toggleShowAllLabelsNormal()"
          class="px-2.5 py-1 rounded-lg border-2 border-line text-xs font-extrabold uppercase flex items-center gap-1 ${state.showAllLabelsNormal ? 'bg-card text-ink' : 'bg-[var(--color-blue)] text-[var(--on-blue)]'}"
        >
          <i data-lucide="tag" class="w-3.5 h-3.5"></i>
          <span>${state.showAllLabelsNormal ? 'Labels On' : 'Target Masked'}</span>
        </button>
      ` : ''}
    `;

    viewportEl.innerHTML = buildMapSVG({
      viewPerspective: 'normal',
      showRoute: state.showRoute,
      showAllLabels: state.showAllLabelsNormal,
      interactive: true,
      routeData,
      selectedStepIdx: state.selectedStepIndex
    });

    footerEl.innerHTML = `
      <span class="flex items-center gap-1.5">
        <i data-lucide="mouse-pointer-click" class="w-4 h-4 text-[var(--color-pink)]"></i>
        <span>Click any <strong>building</strong> to set destination, or click a <strong>blue intersection dot</strong> to move <em>YOU ARE HERE</em>.</span>
      </span>
      <span class="font-mono-code text-[11px] uppercase px-2 py-0.5 rounded-md bg-surface-muted border border-line-muted">
        ${state.mapData.lots.length} Landmarks
      </span>
    `;

    const targetLot = routeData ? routeData.targetLot : null;
    const startNode = routeData ? routeData.startNode : null;
    const isQuiz = isCustom && state.normalActivityTab === 'quiz';

    sidePanelEl.innerHTML = `
      ${isCustom ? `
        <div class="grid grid-cols-2 gap-1.5 p-1 rounded-xl border-2 border-line bg-surface-muted">
          <button
            type="button"
            onclick="setNormalActivityTab('builder')"
            class="py-1.5 px-2 rounded-lg font-display text-xs font-bold uppercase transition-all ${!isQuiz ? 'bg-card text-ink border-2 border-line shadow-hard-sm' : 'text-ink-muted'}"
          >
            Direction Builder
          </button>
          <button
            type="button"
            onclick="setNormalActivityTab('quiz')"
            class="py-1.5 px-2 rounded-lg font-display text-xs font-bold uppercase transition-all ${isQuiz ? 'bg-card text-ink border-2 border-line shadow-hard-sm' : 'text-ink-muted'}"
          >
            Listen &amp; Find (${state.quizScore})
          </button>
        </div>
      ` : ''}

      <div class="kk-surface-muted p-3 space-y-2">
        <div class="flex items-center justify-between text-xs font-bold">
          <span class="text-ink-muted uppercase">Start Point:</span>
          <span class="font-extrabold text-ink">${startNode ? `${escapeXml(startNode.hStreet)} &amp; ${escapeXml(startNode.vStreet)}` : 'Intersection'}</span>
        </div>
        <div class="flex items-center justify-between gap-2">
          <div>
            <div class="text-[11px] font-extrabold uppercase text-ink-muted">
              ${isQuiz && !state.quizRevealed ? 'Secret Destination:' : 'Destination Landmark:'}
            </div>
            <div class="font-display text-lg font-bold text-ink flex items-center gap-2">
              ${isQuiz && !state.quizRevealed
                ? '<span class="px-2.5 py-0.5 rounded-lg bg-[var(--color-pink)] text-[var(--on-pink)] border-2 border-line text-sm">??? Follow Clues</span>'
                : `<span>${targetLot ? escapeXml(targetLot.name) : 'Select a building'}</span>`
              }
            </div>
          </div>
          <button type="button" onclick="pickRandomTarget()" class="btn-chunky px-3 py-2 text-xs uppercase bg-[var(--color-orange)] text-[var(--on-orange)] shrink-0">
            <i data-lucide="shuffle" class="w-3.5 h-3.5"></i>
            <span>New Target</span>
          </button>
        </div>
      </div>

      ${isQuiz ? `
        <div class="p-3 rounded-xl border-2 border-line bg-[var(--color-blue)] text-[var(--on-blue)] text-xs font-bold space-y-1">
          <div class="font-display uppercase text-sm">Classroom Listening Challenge</div>
          <p>Read the clues below aloud. Have students trace from <strong>YOU ARE HERE</strong> and click the destination building on the map!</p>
        </div>
      ` : ''}

      ${state.quizFeedback ? `
        <div class="p-2.5 rounded-xl border-2 border-line text-xs font-extrabold ${state.quizFeedback.type === 'win' ? 'bg-[var(--color-green)] text-[var(--on-green)]' : 'bg-[var(--color-orange)] text-[var(--on-orange)]'}">
          ${escapeXml(state.quizFeedback.text)}
        </div>
      ` : ''}

      <div class="space-y-2 flex-1">
        <div class="flex items-center justify-between gap-2">
          <span class="font-display text-xs font-bold uppercase text-ink-muted">Step-by-Step Directions</span>
          <button
            type="button"
            onclick="copyDirectionsToClipboard()"
            class="px-2 py-0.5 rounded-md border border-line bg-card text-ink text-[11px] font-extrabold hover:bg-surface-muted flex items-center gap-1"
            title="Copy directions to clipboard"
          >
            <i data-lucide="copy" class="w-3 h-3"></i>
            <span>Copy</span>
          </button>
        </div>
        ${routeData ? routeData.steps.map((st, idx) => {
          const isSelected = state.selectedStepIndex === idx;
          const isLast = idx === routeData.steps.length - 1;
          const displayStepText = (isQuiz && !state.quizRevealed && isLast)
            ? st.text.replace(targetLot.name, 'mystery destination')
            : st.text;
          const displayStepTitle = (isQuiz && !state.quizRevealed && isLast)
            ? 'Arrive at your destination'
            : st.title;

          return `
            <button
              type="button"
              onclick="selectStep(${idx})"
              class="w-full text-left p-2.5 rounded-xl border-2 border-line transition-all flex items-start gap-2.5 ${isSelected ? 'bg-[var(--color-orange)] text-[var(--on-orange)] shadow-hard-sm' : 'bg-card text-ink hover:bg-surface-muted'}"
            >
              <div class="w-7 h-7 rounded-lg border-2 border-line bg-surface-muted text-ink flex items-center justify-center shrink-0 font-display text-xs font-bold mt-0.5">
                ${idx + 1}
              </div>
              <div class="flex-1 min-w-0">
                <div class="font-display text-xs font-bold uppercase flex items-center gap-1">
                  <i data-lucide="${st.icon}" class="w-3.5 h-3.5 shrink-0"></i>
                  <span class="truncate">${escapeXml(displayStepTitle)}</span>
                </div>
                <p class="text-xs font-bold mt-0.5 leading-snug opacity-90">${escapeXml(displayStepText)}</p>
              </div>
            </button>
          `;
        }).join('') : ''}
      </div>

      <div class="kk-surface-muted p-2.5">
        <div class="font-display text-[11px] font-bold uppercase text-ink-muted mb-1.5">Target Language Bank</div>
        <div class="flex flex-wrap gap-1.5 text-[11px] font-extrabold">
          <span class="px-2 py-0.5 rounded-md border border-line bg-card">Go straight ahead</span>
          <span class="px-2 py-0.5 rounded-md border border-line bg-card">Turn left / right</span>
          <span class="px-2 py-0.5 rounded-md border border-line bg-card">Opposite</span>
          <span class="px-2 py-0.5 rounded-md border border-line bg-card">Next to</span>
          <span class="px-2 py-0.5 rounded-md border border-line bg-card">On the corner of</span>
        </div>
      </div>
    `;
  } else {
    // --- ASYMMETRIC INFO-GAP MODE ---
    const missingForA = state.mapData.lots.filter(l => l.asymmetricRole === 'B_only');
    const missingForB = state.mapData.lots.filter(l => l.asymmetricRole === 'A_only');

    subcontrolsEl.innerHTML = `
      <div class="flex items-center gap-1">
        ${[
          { id: 'split', label: 'Split A | B' },
          { id: 'A', label: 'Map A' },
          { id: 'B', label: 'Map B' },
          { id: 'reveal', label: 'Reveal All' }
        ].map(v => `
          <button
            type="button"
            onclick="setAsymmetricView('${v.id}')"
            class="px-2.5 py-1 rounded-lg border-2 border-line text-xs font-extrabold uppercase transition-all ${state.asymmetricView === v.id ? 'bg-[var(--color-pink)] text-[var(--on-pink)] shadow-hard-sm' : 'bg-card text-ink'}"
          >
            ${v.label}
          </button>
        `).join('')}
      </div>
    `;

    if (state.asymmetricView === 'split') {
      viewportEl.innerHTML = `
        <div class="w-full h-full grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <div class="flex flex-col rounded-xl border-2 border-line bg-card p-2">
            <div class="flex items-center justify-between mb-1 px-1">
              <span class="font-display text-xs font-bold uppercase px-2 py-0.5 rounded-md bg-[var(--color-pink)] text-[var(--on-pink)] border border-line">Student A Map</span>
              <button type="button" onclick="setAsymmetricView('A')" class="text-[11px] font-extrabold underline text-ink-muted hover:text-ink">Focus A</button>
            </div>
            <div class="flex-1 flex items-center justify-center">
              ${buildMapSVG({ viewPerspective: 'A', interactive: true })}
            </div>
          </div>
          <div class="flex flex-col rounded-xl border-2 border-line bg-card p-2">
            <div class="flex items-center justify-between mb-1 px-1">
              <span class="font-display text-xs font-bold uppercase px-2 py-0.5 rounded-md bg-[var(--color-blue)] text-[var(--on-blue)] border border-line">Student B Map</span>
              <button type="button" onclick="setAsymmetricView('B')" class="text-[11px] font-extrabold underline text-ink-muted hover:text-ink">Focus B</button>
            </div>
            <div class="flex-1 flex items-center justify-center">
              ${buildMapSVG({ viewPerspective: 'B', interactive: true })}
            </div>
          </div>
        </div>
      `;
    } else {
      viewportEl.innerHTML = buildMapSVG({
        viewPerspective: state.asymmetricView,
        interactive: true
      });
    }

    footerEl.innerHTML = `
      <span class="flex items-center gap-1.5">
        <i data-lucide="help-circle" class="w-4 h-4 text-[var(--color-blue)]"></i>
        <span>Click any <strong>Mystery #?</strong> building on Map A or Map B to check your partner's directions!</span>
      </span>
      <span class="font-mono-code text-[11px] uppercase px-2 py-0.5 rounded-md bg-surface-muted border border-line-muted">
        Found: A (${state.solvedA.length}/${missingForA.length}) &bull; B (${state.solvedB.length}/${missingForB.length})
      </span>
    `;

    sidePanelEl.innerHTML = `
      <div class="p-3 rounded-xl border-2 border-line bg-[var(--color-pink)] text-[var(--on-pink)] space-y-1">
        <div class="font-display text-sm font-bold uppercase flex items-center gap-1.5">
          <i data-lucide="users" class="w-4 h-4"></i>
          <span>Asymmetric Information-Gap Activity</span>
        </div>
        <p class="text-xs font-bold leading-snug">
          Student A and Student B see the same streets and 3 shared landmarks, but each partner is missing different buildings. Ask <em>"Where is the...?"</em> and guide each other!
        </p>
      </div>

      <div class="kk-surface-muted p-3 space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-display text-xs font-bold uppercase px-2 py-0.5 rounded-md bg-[var(--color-pink)] text-[var(--on-pink)] border border-line">
            Student A's Target List
          </span>
          <span class="font-mono-code text-xs font-bold">${state.solvedA.length}/${missingForA.length} Found</span>
        </div>
        <p class="text-[11px] font-bold text-ink-muted">Hidden on Map A (Visible on Map B):</p>
        <div class="grid grid-cols-2 gap-1.5">
          ${missingForA.map(item => {
            const done = state.solvedA.includes(item.id);
            return `
              <div class="px-2.5 py-1.5 rounded-lg border-2 border-line text-xs font-extrabold flex items-center justify-between ${done ? 'bg-[var(--color-green)] text-[var(--on-green)]' : 'bg-card text-ink'}">
                <span class="truncate">${escapeXml(item.name)}</span>
                <span class="font-mono-code text-[10px] ml-1">${done ? '✓' : '?'}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="kk-surface-muted p-3 space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-display text-xs font-bold uppercase px-2 py-0.5 rounded-md bg-[var(--color-blue)] text-[var(--on-blue)] border border-line">
            Student B's Target List
          </span>
          <span class="font-mono-code text-xs font-bold">${state.solvedB.length}/${missingForB.length} Found</span>
        </div>
        <p class="text-[11px] font-bold text-ink-muted">Hidden on Map B (Visible on Map A):</p>
        <div class="grid grid-cols-2 gap-1.5">
          ${missingForB.map(item => {
            const done = state.solvedB.includes(item.id);
            return `
              <div class="px-2.5 py-1.5 rounded-lg border-2 border-line text-xs font-extrabold flex items-center justify-between ${done ? 'bg-[var(--color-green)] text-[var(--on-green)]' : 'bg-card text-ink'}">
                <span class="truncate">${escapeXml(item.name)}</span>
                <span class="font-mono-code text-[10px] ml-1">${done ? '✓' : '?'}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="grid grid-cols-2 gap-2 pt-1">
        <button type="button" onclick="resetAsymmetricProgress()" class="btn-chunky py-2 px-3 text-xs uppercase bg-card text-ink">
          <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
          <span>Reset Marks</span>
        </button>
        <button type="button" onclick="printWorksheets()" class="btn-chunky py-2 px-3 text-xs uppercase bg-[var(--color-blue)] text-[var(--on-blue)]">
          <i data-lucide="printer" class="w-3.5 h-3.5"></i>
          <span>Print A &amp; B</span>
        </button>
      </div>
    `;
  }

  if (window.lucide) lucide.createIcons();
}

/* ==========================================================================
   12. KEYBOARD SHORTCUTS & BOOTSTRAP ON LOAD
   ========================================================================== */
document.addEventListener('keydown', (e) => {
  const tag = (e.target && e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

  if (e.key === 'Escape') {
    closeEditorModal();
    closeGuessModal();
  } else if (e.key === 'g' || e.key === 'G') {
    generateNewMap();
  } else if (e.key === 't' || e.key === 'T') {
    if (state.appMode === 'normal') pickRandomTarget();
  }
});

(function init() {
  loadState();
  renderHeaderIcons();

  if (!state.mapData || !state.mapData.lots || !state.mapData.lots.length) {
    generateNewMap(true);
  } else {
    renderAll();
  }
})();
