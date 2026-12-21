import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ============================================================================
// 1. CONSTANTS & ARCHITECTURAL SINGLE SOURCE OF TRUTH
// ============================================================================
const STORAGE_KEY = 'klasskit_3d_preposition_house_v1';
const INK_HEX = 0x232946;
const Y_GROUND = 0.0;
const Y_F1 = 0.2;
const F1_WALL_H = 4.0;
const Y_F2 = 4.5;
const F2_WALL_H = 3.8;
const Y_EAVES = 8.3;
const Y_PEAK = 11.4;
const WALL_T = 0.24;

// Staircase exact coordinates (left-to-right x: -2.00 -> +2.00, z: -4.60 -> -2.85)
const STAIR_X_START = -2.0;
const STAIR_X_END = 2.0;
const STAIR_Z_MIN = -4.6;
const STAIR_Z_MAX = -2.85;
const STAIR_Z_MID = (STAIR_Z_MIN + STAIR_Z_MAX) / 2;
const STAIR_STEPS = 12;

const ROOMS = [
  { id: 'kitchen',  name: 'Kitchen',     floor: 1, color: '#ffe599', xMin: -9.0,  xMax: -3.2, zMin: -5.0, zMax: 5.0,  cx: -6.1, cz: 0.4, walkX: -4.6, walkZ: 1.5 },
  { id: 'hallway',  name: 'Hallway',     floor: 1, color: '#ffbe88', xMin: -3.2,  xMax:  3.2, zMin: -5.0, zMax: 5.0,  cx:  0.0, cz: 0.8, walkX:  0.0, walkZ: 2.0 },
  { id: 'living',   name: 'Living Room', floor: 1, color: '#a7f3d0', xMin:  3.2,  xMax:  9.0, zMin: -5.0, zMax: 5.0,  cx:  6.1, cz: 0.4, walkX:  5.6, walkZ: 1.6 },
  { id: 'bathroom', name: 'Bathroom',    floor: 2, color: '#bae6fd', xMin: -9.0,  xMax: -3.2, zMin: -5.0, zMax: 5.0,  cx: -6.1, cz: 0.4, walkX: -5.5, walkZ: 1.2 },
  { id: 'study',    name: 'Study',       floor: 2, color: '#e9d5ff', xMin: -3.2,  xMax:  3.2, zMin: -5.0, zMax: 5.0,  cx:  0.0, cz: 0.8, walkX: -0.2, walkZ: 1.0 },
  { id: 'bedroom',  name: 'Bedroom',     floor: 2, color: '#fecdd3', xMin:  3.2,  xMax:  9.0, zMin: -5.0, zMax: 5.0,  cx:  6.1, cz: 0.4, walkX:  5.2, walkZ: 1.0 },
  { id: 'balcony',  name: 'Balcony',     floor: 2, color: '#fef08a', xMin:  9.0,  xMax: 11.4, zMin: -1.8, zMax: 1.8,  cx: 10.2, cz: 0.0, walkX: 10.0, walkZ: 0.2 },
  { id: 'garden',   name: 'Garden',      floor: 0, color: '#bbf7d0', xMin: -14.5, xMax: 14.5, zMin: -9.0, zMax: 12.5, cx:  0.0, cz: 8.6, walkX: -1.2, walkZ: 7.4 }
];

// 34 exact teleport anchor spots
const ANCHORS = [
  // Kitchen (F1)
  { id: 'k_fridge',       room: 'kitchen',  floor: 1, prep: 'in',          targetName: 'the Fridge',        label: 'in the Fridge',              x: -7.9,  y: Y_F1 + 1.08,     z: -1.7,  insideFridge: true },
  { id: 'k_table',        room: 'kitchen',  floor: 1, prep: 'on',          targetName: 'the Dining Table',  label: 'on the Dining Table',        x: -5.7,  y: Y_F1 + 1.25,     z:  1.7 },
  { id: 'k_under_table',  room: 'kitchen',  floor: 1, prep: 'under',       targetName: 'the Dining Table',  label: 'under the Dining Table',     x: -5.7,  y: Y_F1,            z:  2.35 },
  { id: 'k_counter',      room: 'kitchen',  floor: 1, prep: 'on',          targetName: 'the Counter',       label: 'on the Counter',             x: -7.4,  y: Y_F1 + 1.30,     z: -4.0 },
  { id: 'k_floor',        room: 'kitchen',  floor: 1, prep: 'next to',     targetName: 'the Fridge',        label: 'next to the Fridge',         x: -6.5,  y: Y_F1,            z: -1.7 },
  // Hallway (F1)
  { id: 'h_rug',          room: 'hallway',  floor: 1, prep: 'on',          targetName: 'the Hall Rug',      label: 'on the Hall Rug',            x:  0.0,  y: Y_F1 + 0.03,     z:  1.8 },
  { id: 'h_under_stairs', room: 'hallway',  floor: 1, prep: 'under',       targetName: 'the Stairs',        label: 'under the Stairs',           x:  1.2,  y: Y_F1,            z: -3.5 },
  { id: 'h_bench',        room: 'hallway',  floor: 1, prep: 'on',          targetName: 'the Shoe Bench',    label: 'on the Shoe Bench',          x: -2.2,  y: Y_F1 + 0.65,     z:  3.2 },
  { id: 'h_door',         room: 'hallway',  floor: 1, prep: 'in front of', targetName: 'the Front Door',    label: 'in front of the Front Door', x:  0.0,  y: Y_F1 + 0.03,     z:  3.9 },
  // Living Room (F1)
  { id: 'l_sofa',         room: 'living',   floor: 1, prep: 'on',          targetName: 'the Sofa',          label: 'on the Sofa',                x:  6.1,  y: Y_F1 + 0.75,     z: -3.4 },
  { id: 'l_coffee',       room: 'living',   floor: 1, prep: 'on',          targetName: 'the Coffee Table',  label: 'on the Coffee Table',        x:  6.1,  y: Y_F1 + 0.60,     z: -1.0 },
  { id: 'l_under_coffee', room: 'living',   floor: 1, prep: 'under',       targetName: 'the Coffee Table',  label: 'under the Coffee Table',     x:  6.1,  y: Y_F1 + 0.03,     z: -0.45 },
  { id: 'l_armchair',     room: 'living',   floor: 1, prep: 'on',          targetName: 'the Armchair',      label: 'on the Armchair',            x:  4.3,  y: Y_F1 + 0.68,     z:  1.1 },
  { id: 'l_rug',          room: 'living',   floor: 1, prep: 'in front of', targetName: 'the Sofa',          label: 'in front of the Sofa',       x:  6.1,  y: Y_F1 + 0.03,     z:  0.6 },
  { id: 'l_tv_stand',     room: 'living',   floor: 1, prep: 'next to',     targetName: 'the TV',            label: 'next to the TV',             x:  8.2,  y: Y_F1 + 0.76,     z:  1.5 },
  // Bathroom (F2)
  { id: 'ba_tub',         room: 'bathroom', floor: 2, prep: 'in',          targetName: 'the Bathtub',       label: 'in the Bathtub',             x: -6.8,  y: Y_F2 + 0.72,     z: -3.6 },
  { id: 'ba_sink',        room: 'bathroom', floor: 2, prep: 'on',          targetName: 'the Sink Counter',  label: 'on the Sink Counter',        x: -8.15, y: Y_F2 + 1.35,     z: -0.4 },
  { id: 'ba_mat',         room: 'bathroom', floor: 2, prep: 'on',          targetName: 'the Bath Mat',      label: 'on the Bath Mat',            x: -6.8,  y: Y_F2 + 0.03,     z: -1.7 },
  { id: 'ba_next_toilet', room: 'bathroom', floor: 2, prep: 'next to',     targetName: 'the Toilet',        label: 'next to the Toilet',         x: -4.2,  y: Y_F2,            z: -2.4 },
  // Study (F2)
  { id: 's_desk',         room: 'study',    floor: 2, prep: 'on',          targetName: 'the Study Desk',    label: 'on the Study Desk',          x: -1.2,  y: Y_F2 + 1.35,     z: -1.7 },
  { id: 's_under_desk',   room: 'study',    floor: 2, prep: 'under',       targetName: 'the Study Desk',    label: 'under the Study Desk',       x: -1.2,  y: Y_F2,            z: -1.1 },
  { id: 's_beanbag',      room: 'study',    floor: 2, prep: 'on',          targetName: 'the Beanbag',       label: 'on the Beanbag',             x:  1.35, y: Y_F2 + 0.55,     z:  2.7 },
  { id: 's_rug',          room: 'study',    floor: 2, prep: 'on',          targetName: 'the Play Rug',      label: 'on the Play Rug',            x:  0.0,  y: Y_F2 + 0.03,     z:  1.3 },
  { id: 's_landing',      room: 'study',    floor: 2, prep: 'at',          targetName: 'the Top of Stairs', label: 'at the Top of Stairs',       x:  2.5,  y: Y_F2,            z: -3.65 },
  // Bedroom (F2)
  { id: 'be_bed',         room: 'bedroom',  floor: 2, prep: 'on',          targetName: 'the Bed',           label: 'on the Bed',                 x:  6.9,  y: Y_F2 + 1.02,     z: -2.9 },
  { id: 'be_under_bed',   room: 'bedroom',  floor: 2, prep: 'under',       targetName: 'the Bed',           label: 'under the Bed',              x:  6.9,  y: Y_F2,            z: -1.55 },
  { id: 'be_nightstand',  room: 'bedroom',  floor: 2, prep: 'on',          targetName: 'the Nightstand',    label: 'on the Nightstand',          x:  5.2,  y: Y_F2 + 1.00,     z: -4.1 },
  { id: 'be_toybox',      room: 'bedroom',  floor: 2, prep: 'on',          targetName: 'the Toy Box',       label: 'on the Toy Box',             x:  6.0,  y: Y_F2 + 0.85,     z:  2.6 },
  { id: 'be_rug',         room: 'bedroom',  floor: 2, prep: 'next to',     targetName: 'the Bed',           label: 'next to the Bed',            x:  5.0,  y: Y_F2 + 0.03,     z: -1.2 },
  // Balcony (F2)
  { id: 'bl_floor',       room: 'balcony',  floor: 2, prep: 'on',          targetName: 'the Balcony',       label: 'on the Balcony',             x: 10.1,  y: Y_F2,            z:  0.4 },
  // Garden (F0)
  { id: 'g_grass',        room: 'garden',   floor: 0, prep: 'in front of', targetName: 'the House',         label: 'in front of the House',      x:  1.4,  y: Y_GROUND,        z:  7.3 },
  { id: 'g_tree',         room: 'garden',   floor: 0, prep: 'under',       targetName: 'the Apple Tree',    label: 'under the Apple Tree',       x: -10.6, y: Y_GROUND,        z:  3.0 },
  { id: 'g_bench',        room: 'garden',   floor: 0, prep: 'on',          targetName: 'the Garden Bench',  label: 'on the Garden Bench',        x: -6.8,  y: Y_GROUND + 0.62, z:  7.5 },
  { id: 'g_mailbox',      room: 'garden',   floor: 0, prep: 'next to',     targetName: 'the Mailbox',       label: 'next to the Mailbox',        x:  3.5,  y: Y_GROUND,        z:  8.2 }
];

const DEFAULT_ITEMS = [
  { id: 'apple',      name: 'Red Apple',    emoji: '🍎', anchorId: 'k_fridge' },
  { id: 'banana',     name: 'Banana',       emoji: '🍌', anchorId: 'k_counter' },
  { id: 'mug',        name: 'Blue Mug',     emoji: '☕', anchorId: 'k_table' },
  { id: 'backpack',   name: 'Backpack',     emoji: '🎒', anchorId: 'h_bench' },
  { id: 'cap',        name: 'Pink Cap',     emoji: '🧢', anchorId: 'h_rug' },
  { id: 'remote',     name: 'TV Remote',    emoji: '📺', anchorId: 'l_sofa' },
  { id: 'console',    name: 'Game Console', emoji: '🎮', anchorId: 'l_coffee' },
  { id: 'cat',        name: 'Sleepy Cat',   emoji: '🐱', anchorId: 'l_armchair' },
  { id: 'duck',       name: 'Rubber Duck',  emoji: '🦆', anchorId: 'ba_tub' },
  { id: 'toothbrush', name: 'Toothbrush',   emoji: '🪥', anchorId: 'ba_sink' },
  { id: 'book',       name: 'Story Book',   emoji: '📖', anchorId: 's_desk' },
  { id: 'key',        name: 'Golden Key',   emoji: '🔑', anchorId: 's_landing' },
  { id: 'bear',       name: 'Teddy Bear',   emoji: '🧸', anchorId: 'be_bed' },
  { id: 'robot',      name: 'Toy Robot',    emoji: '🤖', anchorId: 'be_under_bed' },
  { id: 'can',        name: 'Watering Can', emoji: '💧', anchorId: 'g_tree' },
  { id: 'football',   name: 'Football',     emoji: '⚽', anchorId: 'g_grass' }
];

const FLOOR_GROUPS = [
  [1, 'Floor 1 (Downstairs)'],
  [2, 'Floor 2 (Upstairs)'],
  [0, 'Garden / Yard']
];

const LABEL_MODES = ['rooms', 'selected', 'all', 'off'];

// O(1) lookup maps
const ROOM_MAP = new Map(ROOMS.map(r => [r.id, r]));
const ANCHOR_MAP = new Map(ANCHORS.map(a => [a.id, a]));
const ITEM_MAP = new Map();

const getRoomById = id => ROOM_MAP.get(id) || ROOMS[1];
const getAnchorById = id => ANCHOR_MAP.get(id) || ANCHORS[0];
const getItemById = id => ITEM_MAP.get(id) || null;

function getRoomAt(x, y, z) {
  if (y < 2.2) {
    if (z > 5.0 || x < -9.0 || x > 9.0 || z < -5.0) return 'garden';
    if (x < -3.2) return 'kitchen';
    if (x > 3.2) return 'living';
    return 'hallway';
  }
  if (x > 9.0) return 'balcony';
  if (x < -3.2) return 'bathroom';
  if (x > 3.2) return 'bedroom';
  return 'study';
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, ch => (
    ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : '&#39;'
  ));
}

// ============================================================================
// 2. CACHED DOM REFERENCES & HELPERS
// ============================================================================
const dom = {
  loading: document.getElementById('loading'),
  errorBanner: document.getElementById('error-banner'),
  errorMessage: document.getElementById('error-message'),
  wrap: document.getElementById('canvas-wrap'),
  labelsLayer: document.getElementById('labels-layer'),
  padTooltip: document.getElementById('pad-tooltip'),
  roomBadge: document.getElementById('room-badge'),
  viewGroup: document.getElementById('view-group'),
  moodGroup: document.getElementById('mood-group'),
  btnLabels: document.getElementById('btn-labels'),
  labelsText: document.getElementById('labels-text'),
  btnSfx: document.getElementById('btn-sfx'),
  sfxIcon: document.getElementById('sfx-icon'),
  sfxText: document.getElementById('sfx-text'),
  btnClean: document.getElementById('btn-clean'),
  cleanIcon: document.getElementById('clean-icon'),
  cleanText: document.getElementById('clean-text'),
  btnFullscreen: document.getElementById('btn-fullscreen'),
  fullscreenIcon: document.getElementById('fullscreen-icon'),
  tpBanner: document.getElementById('teleport-banner'),
  tpItemName: document.getElementById('tp-item-name'),
  btnCancelTp: document.getElementById('btn-cancel-tp'),
  tabItems: document.getElementById('tab-items'),
  tabRooms: document.getElementById('tab-rooms'),
  panelItems: document.getElementById('panel-items'),
  panelRooms: document.getElementById('panel-rooms'),
  floorFilters: document.getElementById('floor-filters'),
  itemsList: document.getElementById('items-list'),
  roomsList: document.getElementById('rooms-list'),
  sentenceText: document.getElementById('sentence-text'),
  btnToggleSentence: document.getElementById('btn-toggle-sentence'),
  sentenceIcon: document.getElementById('sentence-icon'),
  sentenceBtnText: document.getElementById('sentence-btn-text'),
  btnTpMode: document.getElementById('btn-tp-mode'),
  btnPickSpot: document.getElementById('btn-pick-spot'),
  btnSurprise: document.getElementById('btn-surprise'),
  btnSwapModal: document.getElementById('btn-swap-modal'),
  btnCarry: document.getElementById('btn-carry'),
  carryText: document.getElementById('carry-text'),
  btnUndo: document.getElementById('btn-undo'),
  btnReset: document.getElementById('btn-reset'),
  minimapBox: document.getElementById('minimap-box'),
  minimapCanvas: document.getElementById('minimap-canvas'),
  mmF1: document.getElementById('mm-f1'),
  mmF2: document.getElementById('mm-f2'),
  modalPick: document.getElementById('modal-pick'),
  closePick: document.getElementById('close-pick'),
  pickItemSelect: document.getElementById('pick-item-select'),
  pickSpotsContainer: document.getElementById('pick-spots-container'),
  modalSwap: document.getElementById('modal-swap'),
  closeSwap: document.getElementById('close-swap'),
  swapA: document.getElementById('swap-a'),
  swapB: document.getElementById('swap-b'),
  confirmSwap: document.getElementById('confirm-swap')
};

function setIcon(el, name) {
  if (!el) return;
  const host = el.parentElement;
  if (!host) return;
  const next = document.createElement('i');
  next.id = el.id;
  next.setAttribute('data-lucide', name);
  el.replaceWith(next);
  if (el === dom.sfxIcon) dom.sfxIcon = next;
  else if (el === dom.cleanIcon) dom.cleanIcon = next;
  else if (el === dom.fullscreenIcon) dom.fullscreenIcon = next;
  else if (el === dom.sentenceIcon) dom.sentenceIcon = next;
  if (window.lucide?.createIcons) {
    window.lucide.createIcons({ nodes: [next] });
  }
}

function showToast(msg, type = 'info') {
  if (window.KlassKitModalToast?.toast) {
    window.KlassKitModalToast.toast(msg, type, { duration: 2400 });
  }
}

// ============================================================================
// 3. LAZY WEB AUDIO SYNTHESIZER
// ============================================================================
let sfxEnabled = true;
let audioCtx = null;

function ensureAudio() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
}

function playTone(freq, endFreq, dur, type = 'sine', vol = 0.11) {
  if (!sfxEnabled) return;
  ensureAudio();
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(vol, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

const sfxClick = () => playTone(460, 340, 0.09, 'triangle', 0.08);
const sfxTeleport = () => {
  playTone(320, 760, 0.18, 'triangle', 0.12);
  setTimeout(() => playTone(520, 980, 0.16, 'sine', 0.1), 90);
};
const sfxReset = () => {
  playTone(523, 523, 0.1, 'sine', 0.09);
  setTimeout(() => playTone(659, 659, 0.1, 'sine', 0.09), 80);
  setTimeout(() => playTone(784, 784, 0.18, 'sine', 0.11), 160);
};

// ============================================================================
// 4. THREE.JS BOOT, TOON GRADIENT, MATERIAL CACHE & GEOMETRY HELPERS
// ============================================================================
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  dom.loading.classList.add('done');
  dom.errorBanner.hidden = false;
  dom.errorMessage.textContent = err?.message || 'WebGL context could not be created.';
  throw err;
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
dom.wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#cdeeff');

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.2, 160);
const DEFAULT_CAM_POS = new THREE.Vector3(-4.2, 14.5, 29.0);
const DEFAULT_CAM_TGT = new THREE.Vector3(-1.4, 3.6, 0.6);
camera.position.copy(DEFAULT_CAM_POS);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(DEFAULT_CAM_TGT);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.maxPolarAngle = Math.PI * 0.48;
controls.minDistance = 8.0;
controls.maxDistance = 52.0;
controls.update();

// 4-band crisp toon gradient ramp
const toonGrad = new THREE.DataTexture(
  new Uint8Array([118, 118, 118, 255, 168, 168, 168, 255, 216, 216, 216, 255, 255, 255, 255, 255]),
  4, 1, THREE.RGBAFormat
);
toonGrad.minFilter = THREE.NearestFilter;
toonGrad.magFilter = THREE.NearestFilter;
toonGrad.generateMipmaps = false;
toonGrad.needsUpdate = true;

const lineMat = new THREE.LineBasicMaterial({ color: INK_HEX, transparent: true, opacity: 0.9 });
const toonMatCache = new Map();

function toonMat(color, opts = null) {
  if (!opts) {
    let cached = toonMatCache.get(color);
    if (!cached) {
      cached = new THREE.MeshToonMaterial({ color, gradientMap: toonGrad });
      toonMatCache.set(color, cached);
    }
    return cached;
  }
  return new THREE.MeshToonMaterial({ color, gradientMap: toonGrad, ...opts });
}

function addOutline(mesh, threshold = 24) {
  const line = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, threshold), lineMat);
  mesh.add(line);
  return line;
}

function makeBox(w, h, d, color, x, y, z, parent, outline = true, matOpts = null) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toonMat(color, matOpts));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (outline) addOutline(mesh, 22);
  if (parent) parent.add(mesh);
  return mesh;
}

function makeCanvasTex(w, h, drawFn, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  return t;
}

// Procedural textures
const texKitchenTile = makeCanvasTex(256, 256, (ctx, w, h) => {
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = (i + j) % 2 === 0 ? '#fff9e6' : '#c8f2dc';
      ctx.fillRect(i * 64, j * 64, 64, 64);
    }
  }
  ctx.strokeStyle = 'rgba(35,41,70,0.12)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath(); ctx.moveTo(i * 64, 0); ctx.lineTo(i * 64, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * 64); ctx.lineTo(w, i * 64); ctx.stroke();
  }
}, 2, 3);

const texBathTile = makeCanvasTex(256, 256, (ctx) => {
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = (i + j) % 2 === 0 ? '#f0faff' : '#a8e0ff';
      ctx.fillRect(i * 64, j * 64, 64, 64);
    }
  }
}, 2, 3);

const texWood = makeCanvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#e5b887';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e8bd8d' : '#dfb07c';
    ctx.fillRect(0, i * 32, w, 32);
    ctx.fillStyle = 'rgba(110,70,35,0.2)';
    ctx.fillRect(0, i * 32, w, 2);
  }
}, 2, 2);

const texShingles = makeCanvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#e86f51';
  ctx.fillRect(0, 0, w, h);
  for (let row = 0; row < 10; row++) {
    const y = row * 28;
    const off = (row % 2) * 32;
    for (let col = -1; col < 6; col++) {
      const cx = col * 64 + off;
      ctx.fillStyle = row % 2 === 0 ? '#f07b60' : '#e46a4d';
      ctx.beginPath(); ctx.arc(cx + 32, y, 32, 0, Math.PI, false); ctx.fill();
      ctx.strokeStyle = '#232946'; ctx.lineWidth = 3; ctx.stroke();
    }
  }
}, 4, 2);

const texFootball = makeCanvasTex(256, 128, (ctx, w, h) => {
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#232946';
  [[40, 35], [128, 32], [216, 35], [84, 92], [172, 92], [128, 64]].forEach(([px, py]) => {
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k * 2 * Math.PI / 5) - Math.PI / 2;
      const xx = px + Math.cos(a) * 18;
      const yy = py + Math.sin(a) * 18;
      if (k === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.closePath();
    ctx.fill();
  });
});

const texPainting = makeCanvasTex(256, 192, (ctx, w, h) => {
  ctx.fillStyle = '#bae6fd'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(195, 48, 28, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6ee7b7'; ctx.beginPath(); ctx.arc(70, 195, 110, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.arc(200, 200, 95, 0, Math.PI * 2); ctx.fill();
});

const texTV = makeCanvasTex(256, 160, (ctx, w, h) => {
  ctx.fillStyle = '#93c5fd'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(200, 42, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(64, 168, 95, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.ellipse(165, 138, 48, 16, 0, 0, Math.PI * 2); ctx.fill();
});

const texPoster = makeCanvasTex(256, 192, (ctx, w, h) => {
  ctx.fillStyle = '#fff9e6'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#232946'; ctx.lineWidth = 6; ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.fillStyle = '#ff7f6e'; ctx.font = 'bold 46px Fredoka, sans-serif'; ctx.fillText('A B C', 56, 78);
  ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 34px Fredoka, sans-serif'; ctx.fillText('1  2  3', 70, 136);
});

// ============================================================================
// 5. LIGHTING & SKY
// ============================================================================
const hemiLight = new THREE.HemisphereLight('#ffffff', '#94b88a', 1.15);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight('#fff8e7', 1.35);
sunLight.position.set(14, 24, 18);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 65;
sunLight.shadow.camera.left = -18;
sunLight.shadow.camera.right = 18;
sunLight.shadow.camera.top = 18;
sunLight.shadow.camera.bottom = -16;
sunLight.shadow.bias = -0.0008;
scene.add(sunLight);

const frontFill = new THREE.DirectionalLight('#e8f6ff', 0.68);
frontFill.position.set(-10, 12, 26);
scene.add(frontFill);

const nightLights = [
  [-3.8, 3.6,  0.4, '#ffe5a3', 1.6],
  [ 5.4, 2.6, -2.5, '#ffd166', 1.7],
  [-3.6, 7.6,  0.4, '#e0f2fe', 1.6],
  [ 6.4, 6.4, -2.6, '#ffc98b', 1.8]
].map(([x, y, z, color, base]) => {
  const light = new THREE.PointLight(color, base, 12, 1.4);
  light.position.set(x, y, z);
  scene.add(light);
  return { light, base };
});

const sunDisc = new THREE.Mesh(
  new THREE.CircleGeometry(2.6, 28),
  new THREE.MeshBasicMaterial({ color: '#ffe066' })
);
sunDisc.position.set(-16, 17, -22);
scene.add(sunDisc);

const cloudMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const cloudGeo = new THREE.SphereGeometry(1, 12, 10);
const clouds = [
  [-13, 14.5, -15, 1.4],
  [  2, 15.8, -17, 1.6],
  [ 16, 13.8, -13, 1.3]
].map(([x, y, z, s]) => {
  const g = new THREE.Group();
  [[-0.9, 0, 0, 0.85], [0, 0.35, 0, 1.1], [0.95, 0.05, 0, 0.8], [0.2, -0.1, 0.3, 0.7]].forEach(([px, py, pz, r]) => {
    const sp = new THREE.Mesh(cloudGeo, cloudMat);
    sp.position.set(px, py, pz);
    sp.scale.setScalar(r);
    g.add(sp);
  });
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  scene.add(g);
  return { g, speed: 0.28 + Math.random() * 0.25 };
});

// ============================================================================
// 6. SCENE GROUPS & WORLD GEOMETRY
// ============================================================================
const grpYard = new THREE.Group();
const grpF1 = new THREE.Group();
const grpF1FrontWall = new THREE.Group();
const grpF1Trim = new THREE.Group();
const grpF2 = new THREE.Group();
const grpF2FrontWall = new THREE.Group();
const grpF2Trim = new THREE.Group();
const grpF2Ghost = new THREE.Group();
const grpRoofFront = new THREE.Group();
const grpRoofBack = new THREE.Group();
const grpBalcony = new THREE.Group();
const grpItems = new THREE.Group();
const grpPads = new THREE.Group();
const grpEffects = new THREE.Group();

scene.add(
  grpYard, grpF1, grpF1FrontWall, grpF1Trim,
  grpF2, grpF2FrontWall, grpF2Trim, grpF2Ghost,
  grpRoofFront, grpRoofBack, grpBalcony,
  grpItems, grpPads, grpEffects
);

// Helper for room floor planes
function addFloorFinish(w, d, x, z, mat, parent, floorNum) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, floorNum === 1 ? Y_F1 + 0.01 : Y_F2 + 0.01, z);
  m.receiveShadow = true;
  m.userData.walkFloor = floorNum;
  parent.add(m);
  return m;
}

// Helper for interior divider walls with archways (FIXED arg order for makeBox!)
function makeArchDivider(x, color, yBase, h, parent) {
  makeBox(WALL_T, h, 4.8, color, x, yBase + h / 2, -2.6, parent);
  makeBox(WALL_T, h, 2.8, color, x, yBase + h / 2,  3.6, parent);
  makeBox(WALL_T, h - 2.8, 2.4, color, x, yBase + 2.8 + (h - 2.8) / 2, 1.0, parent);
}

// ---- YARD / GARDEN ----
const lawn = makeBox(29.0, 0.4, 21.5, '#7ed957', 0, -0.2, 1.75, grpYard, true);
lawn.castShadow = false;
lawn.userData.walkFloor = 0;

for (let i = 0; i < 4; i++) {
  const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 0.08, 12), toonMat('#e2e8f0'));
  stone.position.set(i % 2 === 0 ? -0.15 : 0.15, 0.04, 6.2 + i * 1.15);
  stone.receiveShadow = true;
  addOutline(stone, 28);
  stone.userData.walkFloor = 0;
  grpYard.add(stone);
}

// Batch all fence pickets into a single InstancedMesh draw call (saves 140+ draw calls/frame)
const fenceRuns = [
  [-13.8, 10.6, -1.6, 10.6, 14],
  [  1.6, 10.6, 13.8, 10.6, 14],
  [-13.8, -7.8, -13.8, 10.6, 20],
  [ 13.8, -7.8,  13.8, 10.6, 20]
];
const totalPickets = fenceRuns.reduce((sum, r) => sum + r[4] + 1, 0);
const picketMesh = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.22, 1.15, 0.16),
  toonMat('#fffdf7'),
  totalPickets
);
picketMesh.castShadow = true;
picketMesh.receiveShadow = true;
const picketDummy = new THREE.Object3D();
let picketIdx = 0;

fenceRuns.forEach(([x1, z1, x2, z2, count]) => {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const ang = Math.atan2(x2 - x1, z2 - z1);
  const mx = (x1 + x2) / 2;
  const mz = (z1 + z2) / 2;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    picketDummy.position.set(x1 + (x2 - x1) * t, 0.575, z1 + (z2 - z1) * t);
    picketDummy.rotation.set(0, ang, 0);
    picketDummy.updateMatrix();
    picketMesh.setMatrixAt(picketIdx++, picketDummy.matrix);
  }
  makeBox(0.12, 0.12, len, '#fffdf7', mx, 0.42, mz, grpYard, false).rotation.y = ang;
  makeBox(0.12, 0.12, len, '#fffdf7', mx, 0.85, mz, grpYard, false).rotation.y = ang;
});
picketMesh.instanceMatrix.needsUpdate = true;
grpYard.add(picketMesh);

// Mailbox
makeBox(0.18, 1.25, 0.18, '#8d5b4c', 2.5, 0.625, 8.2, grpYard);
makeBox(0.56, 0.48, 0.82, '#ff595e', 2.5, 1.38, 8.2, grpYard);
makeBox(0.08, 0.34, 0.12, '#ffd166', 2.82, 1.48, 8.15, grpYard);

// Apple Tree
const tree1 = new THREE.Group();
const trunk1 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 2.8, 10), toonMat('#8d5b4c'));
trunk1.position.y = 1.4; trunk1.castShadow = true; addOutline(trunk1, 30); tree1.add(trunk1);
[[0, 3.6, 0, 1.85], [-1.0, 3.2, 0.5, 1.15], [1.0, 3.1, -0.3, 1.2], [0.2, 4.7, 0.2, 1.25]].forEach(([px, py, pz, r], idx) => {
  const f = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), toonMat(idx % 2 === 0 ? '#38b000' : '#58cc68'));
  f.position.set(px, py, pz); f.castShadow = true; tree1.add(f);
});
[[-1.1, 3.2, 1.3], [0.8, 3.8, 1.25], [0.0, 4.5, 1.15]].forEach(([ax, ay, az]) => {
  const ap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), toonMat('#ff4d4d'));
  ap.position.set(ax, ay, az); addOutline(ap, 35); tree1.add(ap);
});
tree1.position.set(-11.2, 0, 2.0);
grpYard.add(tree1);

// Second Tree
const tree2 = new THREE.Group();
const trunk2 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.52, 2.5, 10), toonMat('#8d5b4c'));
trunk2.position.y = 1.25; trunk2.castShadow = true; addOutline(trunk2, 30); tree2.add(trunk2);
[[0, 3.4, 0, 1.65], [0.9, 3.0, 0.4, 1.05], [-0.8, 3.2, -0.3, 1.1]].forEach(([px, py, pz, r]) => {
  const f = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), toonMat('#52b788'));
  f.position.set(px, py, pz); f.castShadow = true; tree2.add(f);
});
tree2.position.set(11.3, 0, -3.2);
grpYard.add(tree2);

// Garden Bench
makeBox(2.2, 0.14, 0.85, '#c68b59', -6.8, 0.55, 7.5, grpYard);
makeBox(2.2, 0.65, 0.14, '#c68b59', -6.8, 0.95, 7.88, grpYard);
makeBox(0.16, 0.52, 0.68, '#7f4f24', -7.65, 0.26, 7.5, grpYard);
makeBox(0.16, 0.52, 0.68, '#7f4f24', -5.95, 0.26, 7.5, grpYard);

// Tulip Flowerbed
makeBox(3.4, 0.22, 1.25, '#8d5b4c', 6.5, 0.11, 7.5, grpYard);
const tulipColors = ['#ff595e', '#ffd166', '#c084fc', '#ff99c8', '#ff7f6e'];
for (let i = 0; i < 6; i++) {
  const tx = 5.2 + i * 0.52;
  const tz = 7.45 + (i % 2) * 0.18;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 6), toonMat('#38b000'));
  stem.position.set(tx, 0.42, tz);
  grpYard.add(stem);
  const bud = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), toonMat(tulipColors[i % tulipColors.length]));
  bud.scale.y = 1.25;
  bud.position.set(tx, 0.68, tz);
  grpYard.add(bud);
}

// Porch step
makeBox(3.0, 0.2, 1.1, '#d4a373', 0, 0.1, 5.55, grpYard);

// ---- FLOOR 1 ----
const f1Slab = makeBox(18.2, 0.2, 10.2, '#e2e8f0', 0, 0.1, 0, grpF1);
f1Slab.userData.walkFloor = 1;

addFloorFinish(5.8, 10.0, -6.1, 0, toonMat('#ffffff', { map: texKitchenTile }), grpF1, 1);
addFloorFinish(6.4, 10.0,  0.0, 0, toonMat('#ffffff', { map: texWood }), grpF1, 1);
addFloorFinish(5.8, 10.0,  6.1, 0, toonMat('#ffe5c2', { map: texWood }), grpF1, 1);

makeBox(18.2, F1_WALL_H, WALL_T, '#fff4cc', 0, Y_F1 + F1_WALL_H / 2, -5.0, grpF1);
makeBox(2.2, 1.5, 0.08, '#93c5fd', -5.6, Y_F1 + 2.5, -4.86, grpF1);
makeBox(WALL_T, F1_WALL_H, 10.2, '#fff4cc', -9.0, Y_F1 + F1_WALL_H / 2, 0, grpF1);
makeBox(WALL_T, F1_WALL_H, 10.2, '#d8f3dc',  9.0, Y_F1 + F1_WALL_H / 2, 0, grpF1);

makeArchDivider(-3.2, '#ffe8b8', Y_F1, F1_WALL_H, grpF1);
makeArchDivider( 3.2, '#d8f3dc', Y_F1, F1_WALL_H, grpF1);

// Dollhouse low trim
makeBox(18.2, 0.18, WALL_T, '#fff4cc', 0, Y_F1 + 0.09, 5.0, grpF1Trim);

// Full House front wall (FIXED arg order for makeBox!)
makeBox(7.9, F1_WALL_H, WALL_T, '#fff4cc', -5.05, Y_F1 + F1_WALL_H / 2, 5.0, grpF1FrontWall);
makeBox(7.9, F1_WALL_H, WALL_T, '#d8f3dc',  5.05, Y_F1 + F1_WALL_H / 2, 5.0, grpF1FrontWall);
makeBox(2.2, F1_WALL_H - 2.8, WALL_T, '#ffdfc2', 0, Y_F1 + 2.8 + (F1_WALL_H - 2.8) / 2, 5.0, grpF1FrontWall);
[-6.0, 6.0].forEach(wx => {
  makeBox(2.4, 1.7, 0.12, '#93c5fd', wx, Y_F1 + 2.1, 5.1, grpF1FrontWall);
  makeBox(0.45, 1.7, 0.14, '#ff7f6e', wx - 1.4, Y_F1 + 2.1, 5.12, grpF1FrontWall);
  makeBox(0.45, 1.7, 0.14, '#ff7f6e', wx + 1.4, Y_F1 + 2.1, 5.12, grpF1FrontWall);
});
makeBox(3.4, 0.18, 1.4, '#ff7f6e', 0, Y_F1 + 3.0, 5.7, grpF1FrontWall).rotation.x = 0.25;

// Openable Front Door
const frontDoorPivot = new THREE.Group();
frontDoorPivot.position.set(-1.1, Y_F1, 5.0);
const fDoorMesh = makeBox(2.2, 2.78, 0.14, '#ff7f6e', 1.1, 1.39, 0, frontDoorPivot);
const fKnob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), toonMat('#ffd166'));
fKnob.position.set(1.9, 1.25, 0.12);
addOutline(fKnob, 35);
frontDoorPivot.add(fKnob);
fDoorMesh.userData.toggleDoor = 'front';
grpF1FrontWall.add(frontDoorPivot);
let frontDoorOpen = false;

// 12-Step Staircase
const stepW = (STAIR_X_END - STAIR_X_START) / STAIR_STEPS;
const stepH = (Y_F2 - Y_F1) / STAIR_STEPS;
for (let i = 0; i < STAIR_STEPS; i++) {
  const h = (i + 1) * stepH;
  const sx = STAIR_X_START + (i + 0.5) * stepW;
  makeBox(stepW + 0.04, stepH, STAIR_Z_MAX - STAIR_Z_MIN, '#e0a96d', sx, Y_F1 + h - stepH / 2, STAIR_Z_MID, grpF1);
  makeBox(0.05, stepH * 0.65, STAIR_Z_MAX - STAIR_Z_MIN + 0.02, '#ffd166', sx - stepW / 2, Y_F1 + h - stepH / 2, STAIR_Z_MID, grpF1, false);
}
const railLen = Math.hypot(STAIR_X_END - STAIR_X_START, Y_F2 - Y_F1);
makeBox(railLen, 0.12, 0.12, '#ff7f6e', 0, (Y_F1 + Y_F2) / 2 + 0.9, STAIR_Z_MAX + 0.06, grpF1).rotation.z =
  Math.atan2(Y_F2 - Y_F1, STAIR_X_END - STAIR_X_START);

// Kitchen Furniture
makeBox(5.1, 1.30, 1.1, '#98e2c6', -6.1, Y_F1 + 0.65, -4.25, grpF1);
makeBox(5.2, 0.1, 1.2, '#fffdf7', -6.1, Y_F1 + 1.3, -4.25, grpF1);
makeBox(0.95, 0.06, 0.62, '#cbd5e1', -5.6, Y_F1 + 1.34, -4.25, grpF1);
const kfaucet = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 16, Math.PI), toonMat('#94a3b8'));
kfaucet.position.set(-5.6, Y_F1 + 1.5, -4.55); kfaucet.rotation.y = Math.PI / 2; grpF1.add(kfaucet);
makeBox(1.15, 1.28, 1.1, '#ff595e', -4.2, Y_F1 + 0.64, -4.2, grpF1);
for (let i = 0; i < 4; i++) {
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 12), toonMat('#232946'));
  b.position.set(-4.48 + (i % 2) * 0.56, Y_F1 + 1.32, -4.45 + Math.floor(i / 2) * 0.45);
  grpF1.add(b);
}
const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 20), toonMat('#ffd166'));
clock.rotation.x = Math.PI / 2; clock.position.set(-7.5, Y_F1 + 2.9, -4.82); addOutline(clock, 25); grpF1.add(clock);

// Openable Retro Fridge
const fridgeGroup = new THREE.Group();
fridgeGroup.position.set(-7.9, Y_F1, -1.7);
makeBox(0.18, 2.5, 1.25, '#72c8ff', -0.52, 1.25, 0, fridgeGroup);
makeBox(1.18, 2.5, 0.12, '#72c8ff', 0, 1.25, -0.57, fridgeGroup);
makeBox(1.18, 2.5, 0.12, '#72c8ff', 0, 1.25,  0.57, fridgeGroup);
makeBox(1.18, 0.14, 1.25, '#72c8ff', 0, 2.43, 0, fridgeGroup);
makeBox(1.18, 0.16, 1.25, '#72c8ff', 0, 0.08, 0, fridgeGroup);
makeBox(0.95, 0.06, 1.05, '#ffffff', -0.05, 1.05, 0, fridgeGroup);
const fridgeDoorPivot = new THREE.Group();
fridgeDoorPivot.position.set(0.58, 0, 0.56);
const frDoor = makeBox(0.14, 2.38, 1.16, '#8cd3ff', 0, 1.25, -0.56, fridgeDoorPivot);
makeBox(0.12, 0.55, 0.08, '#ffd166', 0.12, 1.45, -0.95, fridgeDoorPivot);
frDoor.userData.toggleDoor = 'fridge';
fridgeDoorPivot.rotation.y = -Math.PI * 0.58;
fridgeGroup.add(fridgeDoorPivot);
grpF1.add(fridgeGroup);
let fridgeOpen = true;

// Dining Table & Chairs
const dTop = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.14, 20), toonMat('#d4a373'));
dTop.position.set(-5.7, Y_F1 + 1.18, 1.7); dTop.castShadow = true; dTop.receiveShadow = true; addOutline(dTop, 25); grpF1.add(dTop);
const dLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.12, 12), toonMat('#a47148'));
dLeg.position.set(-5.7, Y_F1 + 0.56, 1.7); dLeg.castShadow = true; addOutline(dLeg, 25); grpF1.add(dLeg);
[-7.15, -4.25].forEach((cx, idx) => {
  makeBox(0.75, 0.12, 0.75, '#ff7f6e', cx, Y_F1 + 0.65, 1.7, grpF1);
  makeBox(0.12, 0.75, 0.75, '#ff7f6e', cx + (idx === 0 ? -0.32 : 0.32), Y_F1 + 1.05, 1.7, grpF1);
  makeBox(0.1, 0.6, 0.1, '#8d5b4c', cx - 0.28, Y_F1 + 0.3, 1.4, grpF1);
  makeBox(0.1, 0.6, 0.1, '#8d5b4c', cx + 0.28, Y_F1 + 0.3, 2.0, grpF1);
});

// Hallway Furniture
makeBox(2.2, 0.04, 6.2, '#ff998a', 0, Y_F1 + 0.02, 1.6, grpF1, false);
makeBox(1.5, 0.65, 0.8, '#c68b59', -2.2, Y_F1 + 0.325, 3.2, grpF1);
makeBox(2.2, 1.4, 0.08, '#ffffff', 0.2, Y_F1 + 2.4, -4.82, grpF1, true, { map: texPainting });

// Living Room Furniture
const lRug = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.04, 24), toonMat('#bae6fd'));
lRug.scale.set(1.0, 1.0, 0.75); lRug.position.set(6.1, Y_F1 + 0.02, -0.5); grpF1.add(lRug);
makeBox(3.1, 0.75, 1.25, '#ff7f6e', 6.1, Y_F1 + 0.375, -3.6, grpF1);
makeBox(3.1, 0.95, 0.35, '#ff6854', 6.1, Y_F1 + 1.05, -4.1, grpF1);
makeBox(0.32, 0.65, 1.25, '#ff6854', 4.65, Y_F1 + 0.82, -3.6, grpF1);
makeBox(0.32, 0.65, 1.25, '#ff6854', 7.55, Y_F1 + 0.82, -3.6, grpF1);
makeBox(1.8, 0.14, 1.0, '#ffd166', 6.1, Y_F1 + 0.53, -1.0, grpF1);
[[5.35, -1.35], [6.85, -1.35], [5.35, -0.65], [6.85, -0.65]].forEach(([lx, lz]) => {
  makeBox(0.12, 0.48, 0.12, '#8d5b4c', lx, Y_F1 + 0.24, lz, grpF1);
});
const armChair = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.7, 0.68, 16), toonMat('#ffd166'));
armChair.position.set(4.3, Y_F1 + 0.34, 1.1); armChair.castShadow = true; addOutline(armChair, 25); grpF1.add(armChair);
const armBack = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.65, 16, 1, false, Math.PI * 0.75, Math.PI * 1.1), toonMat('#ffc43d'));
armBack.position.set(4.3, Y_F1 + 0.85, 1.1); grpF1.add(armBack);
makeBox(0.95, 0.76, 2.8, '#d4a373', 8.2, Y_F1 + 0.38, 0.6, grpF1);
makeBox(0.12, 1.4, 2.2, '#232946', 8.52, Y_F1 + 1.55, 0.3, grpF1);
const tvScr = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.2), new THREE.MeshBasicMaterial({ map: texTV }));
tvScr.rotation.y = -Math.PI / 2; tvScr.position.set(8.44, Y_F1 + 1.55, 0.3); grpF1.add(tvScr);
const flStem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 8), toonMat('#232946'));
flStem.position.set(4.0, Y_F1 + 1.1, -4.0); grpF1.add(flStem);
const flShade = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 0.55, 14), toonMat('#ffe066', { emissive: '#ffd166', emissiveIntensity: 0.35 }));
flShade.position.set(4.0, Y_F1 + 2.35, -4.0); addOutline(flShade, 25); grpF1.add(flShade);

// ---- FLOOR 2 ----
const sLeft = makeBox(6.95, 0.3, 10.0, '#e2e8f0', -5.525, Y_F2 - 0.15, 0, grpF2);
const sRight = makeBox(7.0, 0.3, 10.0, '#e2e8f0', 5.5, Y_F2 - 0.15, 0, grpF2);
const sFront = makeBox(4.05, 0.3, 7.75, '#e2e8f0', -0.025, Y_F2 - 0.15, 1.125, grpF2);
sLeft.userData.walkFloor = 2;
sRight.userData.walkFloor = 2;
sFront.userData.walkFloor = 2;

addFloorFinish(5.8, 10.0, -6.1, 0, toonMat('#ffffff', { map: texBathTile }), grpF2, 2);
addFloorFinish(1.15, 10.0, -2.625, 0, toonMat('#f0d8ff', { map: texWood }), grpF2, 2);
addFloorFinish(4.05, 7.75, -0.025, 1.125, toonMat('#f0d8ff', { map: texWood }), grpF2, 2);
addFloorFinish(1.2, 10.0, 2.6, 0, toonMat('#f0d8ff', { map: texWood }), grpF2, 2);
addFloorFinish(5.8, 10.0, 6.1, 0, toonMat('#ffd7c2', { map: texWood }), grpF2, 2);

// Banister
makeBox(4.05, 0.12, 0.14, '#c68b59', -0.025, Y_F2 + 0.9, -2.75, grpF2);
for (let i = 0; i <= 5; i++) makeBox(0.1, 0.9, 0.1, '#ffd166', -2.0 + i * 0.8, Y_F2 + 0.45, -2.75, grpF2);
makeBox(0.14, 0.12, 2.05, '#c68b59', -2.05, Y_F2 + 0.9, -3.775, grpF2);

// Ghost footprint in Floor 2 view
const ghostPlane = new THREE.Mesh(
  new THREE.BoxGeometry(18.2, 0.15, 10.2),
  new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.32 })
);
ghostPlane.position.set(0, 0.1, 0);
grpF2Ghost.add(ghostPlane);

// Floor 2 Walls
makeBox(18.2, F2_WALL_H, WALL_T, '#e0f7fa', 0, Y_F2 + F2_WALL_H / 2, -5.0, grpF2);
makeBox(WALL_T, F2_WALL_H, 10.2, '#d8f3ff', -9.0, Y_F2 + F2_WALL_H / 2, 0, grpF2);
makeBox(WALL_T, F2_WALL_H, 4.2, '#dbeafe', 9.0, Y_F2 + F2_WALL_H / 2, -2.9, grpF2);
makeBox(WALL_T, F2_WALL_H, 4.2, '#dbeafe', 9.0, Y_F2 + F2_WALL_H / 2,  2.9, grpF2);
makeBox(WALL_T, F2_WALL_H - 2.6, 1.6, '#dbeafe', 9.0, Y_F2 + 2.6 + (F2_WALL_H - 2.6) / 2, 0, grpF2);

makeArchDivider(-3.2, '#d8f3ff', Y_F2, F2_WALL_H, grpF2);
makeArchDivider( 3.2, '#e9d5ff', Y_F2, F2_WALL_H, grpF2);

makeBox(18.2, 0.18, WALL_T, '#e0f2fe', 0, Y_F2 + 0.09, 5.0, grpF2Trim);
makeBox(18.2, F2_WALL_H, WALL_T, '#e0f2fe', 0, Y_F2 + F2_WALL_H / 2, 5.0, grpF2FrontWall);
[-6.0, 0.0, 6.0].forEach(wx => {
  makeBox(2.2, 1.6, 0.12, '#93c5fd', wx, Y_F2 + 2.0, 5.1, grpF2FrontWall);
  makeBox(0.4, 1.6, 0.14, '#72c8ff', wx - 1.3, Y_F2 + 2.0, 5.12, grpF2FrontWall);
  makeBox(0.4, 1.6, 0.14, '#72c8ff', wx + 1.3, Y_F2 + 2.0, 5.12, grpF2FrontWall);
});

// Balcony
const balcFloor = makeBox(2.4, 0.3, 3.6, '#f8fafc', 10.2, Y_F2 - 0.15, 0, grpBalcony);
balcFloor.userData.walkFloor = 2;
makeBox(2.4, 0.12, 0.14, '#ffffff', 10.2, Y_F2 + 0.95, -1.72, grpBalcony);
makeBox(2.4, 0.12, 0.14, '#ffffff', 10.2, Y_F2 + 0.95,  1.72, grpBalcony);
makeBox(0.14, 0.12, 3.6, '#ffffff', 11.32, Y_F2 + 0.95, 0, grpBalcony);
for (let i = 0; i < 4; i++) makeBox(0.1, 0.95, 0.1, '#ffffff', 11.32, Y_F2 + 0.475, -1.5 + i * 1.0, grpBalcony);
const sPot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.42, 12), toonMat('#e76f51'));
sPot.position.set(10.6, Y_F2 + 0.21, -1.0); addOutline(sPot, 25); grpBalcony.add(sPot);
const sStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 8), toonMat('#38b000'));
sStem.position.set(10.6, Y_F2 + 0.72, -1.0); grpBalcony.add(sStem);
const sHead = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12), toonMat('#ffd166'));
sHead.rotation.x = Math.PI / 2; sHead.position.set(10.6, Y_F2 + 1.15, -1.0); addOutline(sHead, 25); grpBalcony.add(sHead);

// Bathroom Furniture
makeBox(2.4, 0.82, 1.3, '#ffffff', -6.8, Y_F2 + 0.41, -3.6, grpF2);
makeBox(2.1, 0.06, 1.0, '#72c8ff', -6.8, Y_F2 + 0.72, -3.6, grpF2, false);
makeBox(0.75, 0.65, 0.9, '#ffffff', -4.2, Y_F2 + 0.325, -3.8, grpF2);
makeBox(0.75, 0.75, 0.32, '#f8fafc', -4.2, Y_F2 + 0.92, -4.18, grpF2);
makeBox(1.1, 1.35, 1.5, '#ffffff', -8.2, Y_F2 + 0.675, -0.4, grpF2);
const bMirror = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 20), toonMat('#bae6fd'));
bMirror.rotation.z = Math.PI / 2; bMirror.position.set(-8.82, Y_F2 + 2.15, -0.4); addOutline(bMirror, 25); grpF2.add(bMirror);
const bMat = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.04, 18), toonMat('#ffd166'));
bMat.scale.set(1.2, 1, 0.7); bMat.position.set(-6.8, Y_F2 + 0.02, -1.7); grpF2.add(bMat);

// Study Furniture
makeBox(2.0, 0.14, 1.0, '#ffd166', -1.2, Y_F2 + 1.28, -1.7, grpF2);
makeBox(0.14, 1.22, 0.85, '#c68b59', -2.05, Y_F2 + 0.61, -1.7, grpF2);
makeBox(0.14, 1.22, 0.85, '#c68b59', -0.35, Y_F2 + 0.61, -1.7, grpF2);
makeBox(0.85, 2.4, 1.8, '#d4a373', -2.55, Y_F2 + 1.2, 3.0, grpF2);
const bean = new THREE.Mesh(new THREE.SphereGeometry(0.88, 16, 14), toonMat('#c084fc'));
bean.scale.set(1.1, 0.62, 1.1); bean.position.set(1.35, Y_F2 + 0.34, 2.7); bean.castShadow = true; addOutline(bean, 28); grpF2.add(bean);
const sRug = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.04, 22), toonMat('#fde68a'));
sRug.position.set(0, Y_F2 + 0.02, 1.3); grpF2.add(sRug);
makeBox(1.9, 1.35, 0.06, '#ffffff', 0.2, Y_F2 + 2.3, -4.82, grpF2, true, { map: texPoster });

// Bedroom Furniture
makeBox(2.8, 0.22, 3.0, '#c68b59', 6.9, Y_F2 + 0.52, -3.1, grpF2);
[[5.7, -4.4], [8.1, -4.4], [5.7, -1.8], [8.1, -1.8]].forEach(([lx, lz]) => {
  makeBox(0.22, 0.45, 0.22, '#8d5b4c', lx, Y_F2 + 0.225, lz, grpF2);
});
makeBox(2.7, 0.38, 2.9, '#ff99aa', 6.9, Y_F2 + 0.82, -3.1, grpF2);
makeBox(2.9, 1.5, 0.22, '#8d5b4c', 6.9, Y_F2 + 1.0, -4.65, grpF2);
makeBox(0.95, 0.25, 0.65, '#ffffff', 6.25, Y_F2 + 1.08, -4.15, grpF2);
makeBox(0.95, 0.25, 0.65, '#ffffff', 7.55, Y_F2 + 1.08, -4.15, grpF2);
makeBox(1.4, 2.7, 0.95, '#d4a373', 4.1, Y_F2 + 1.35, -4.2, grpF2);
makeBox(0.78, 1.0, 0.72, '#ffd166', 5.2, Y_F2 + 0.5, -4.1, grpF2);
const mStem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.32, 10), toonMat('#fffdf7'));
mStem.position.set(5.2, Y_F2 + 1.16, -4.1); grpF2.add(mStem);
const mCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), toonMat('#ff7f6e', { emissive: '#ff7f6e', emissiveIntensity: 0.3 }));
mCap.position.set(5.2, Y_F2 + 1.25, -4.1); grpF2.add(mCap);
makeBox(1.7, 0.85, 1.05, '#48cae4', 6.0, Y_F2 + 0.425, 2.6, grpF2);
makeBox(1.78, 0.14, 1.12, '#ffd166', 6.0, Y_F2 + 0.82, 2.6, grpF2);

// ---- ROOF & CHIMNEY ----
const slopeLen = Math.hypot(5.6, Y_PEAK - Y_EAVES);
const slopeAng = Math.atan2(Y_PEAK - Y_EAVES, 5.6);
makeBox(19.6, 0.28, slopeLen, '#ffffff', 0, (Y_EAVES + Y_PEAK) / 2, -2.75, grpRoofBack, true, { map: texShingles }).rotation.x = -slopeAng;
makeBox(19.6, 0.28, slopeLen, '#ffffff', 0, (Y_EAVES + Y_PEAK) / 2,  2.75, grpRoofFront, true, { map: texShingles }).rotation.x = slopeAng;
makeBox(1.3, 2.6, 1.3, '#e07a5f', -6.8, Y_PEAK - 0.6, -2.4, grpRoofBack);
makeBox(1.5, 0.22, 1.5, '#cbd5e1', -6.8, Y_PEAK + 0.72, -2.4, grpRoofBack);

function makeGable(x) {
  const sh = new THREE.Shape();
  sh.moveTo(-5.1, 0); sh.lineTo(5.1, 0); sh.lineTo(0, Y_PEAK - Y_EAVES); sh.closePath();
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.24, bevelEnabled: false }), toonMat('#fff4cc'));
  m.rotation.y = Math.PI / 2;
  m.position.set(x - 0.12, Y_EAVES, 0);
  addOutline(m, 22);
  return m;
}
grpRoofBack.add(makeGable(-9.0), makeGable(9.0));

const puffGeo = new THREE.SphereGeometry(0.32, 10, 8);
const puffs = Array.from({ length: 4 }, (_, i) => {
  const m = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }));
  grpRoofBack.add(m);
  return { m, t: i * 0.25 };
});

// ============================================================================
// 7. TRACKABLE 3D ITEMS, FIND ARROW, TELEPORT FX & PADS
// ============================================================================
const itemMeshes = new Map();
const itemState = [];
const undoStack = [];
let selectedItemId = 'bear';
let carryItemId = null;

function buildItemModel(id) {
  const g = new THREE.Group();
  const add = (geo, col, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, toonMat(col));
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    addOutline(m, 28);
    g.add(m);
    return m;
  };
  switch (id) {
    case 'apple':
      add(new THREE.SphereGeometry(0.28, 14, 12), '#ff4d4d', 0, 0.26, 0);
      add(new THREE.CylinderGeometry(0.03, 0.04, 0.18, 6), '#6b4423', 0, 0.56, 0);
      break;
    case 'banana':
      add(new THREE.TorusGeometry(0.26, 0.08, 8, 16, Math.PI * 0.85), '#ffe066', 0, 0.16, 0, Math.PI / 2, 0, -0.4);
      break;
    case 'mug':
      add(new THREE.CylinderGeometry(0.2, 0.18, 0.38, 14), '#38bdf8', 0, 0.19, 0);
      add(new THREE.TorusGeometry(0.11, 0.035, 6, 12, Math.PI), '#38bdf8', 0.2, 0.2, 0, 0, 0, -Math.PI / 2);
      break;
    case 'backpack':
      add(new THREE.BoxGeometry(0.46, 0.54, 0.26), '#ff7f6e', 0, 0.27, 0);
      add(new THREE.BoxGeometry(0.32, 0.24, 0.1), '#ffd166', 0, 0.18, 0.16);
      break;
    case 'cap':
      add(new THREE.SphereGeometry(0.26, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), '#ff75a0', 0, 0.05, 0);
      add(new THREE.BoxGeometry(0.36, 0.06, 0.28), '#ff75a0', 0, 0.04, 0.22);
      break;
    case 'remote':
      add(new THREE.BoxGeometry(0.18, 0.08, 0.44), '#232946', 0, 0.04, 0);
      add(new THREE.SphereGeometry(0.04, 8, 8), '#ff595e', 0, 0.09, -0.1);
      break;
    case 'console':
      add(new THREE.BoxGeometry(0.56, 0.08, 0.28), '#232946', 0, 0.04, 0);
      add(new THREE.BoxGeometry(0.14, 0.09, 0.28), '#38bdf8', -0.34, 0.045, 0);
      add(new THREE.BoxGeometry(0.14, 0.09, 0.28), '#ff595e',  0.34, 0.045, 0);
      break;
    case 'cat':
      add(new THREE.SphereGeometry(0.3, 14, 12), '#ff9f43', 0, 0.22, 0).scale.set(1.15, 0.72, 0.9);
      add(new THREE.SphereGeometry(0.21, 14, 12), '#ff9f43', 0.28, 0.34, 0);
      add(new THREE.ConeGeometry(0.08, 0.16, 4), '#ff9f43', 0.22, 0.52, -0.1);
      add(new THREE.ConeGeometry(0.08, 0.16, 4), '#ff9f43', 0.22, 0.52,  0.1);
      add(new THREE.TorusGeometry(0.18, 0.05, 6, 12, Math.PI), '#ff9f43', -0.34, 0.24, 0, Math.PI / 2, 0, 0.5);
      break;
    case 'duck':
      add(new THREE.SphereGeometry(0.24, 14, 12), '#ffd166', 0, 0.18, 0).scale.set(1.2, 0.85, 0.95);
      add(new THREE.SphereGeometry(0.17, 14, 12), '#ffd166', 0.16, 0.38, 0);
      add(new THREE.ConeGeometry(0.08, 0.16, 8), '#ff7f6e', 0.32, 0.36, 0, 0, 0, -Math.PI / 2);
      break;
    case 'toothbrush':
      add(new THREE.CylinderGeometry(0.14, 0.12, 0.28, 12), '#a8e0ff', 0, 0.14, 0);
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.44, 8), '#ff7f6e', 0.02, 0.34, 0, 0, 0, -0.25);
      add(new THREE.BoxGeometry(0.12, 0.08, 0.06), '#ffffff', 0.11, 0.52, 0);
      break;
    case 'book':
      add(new THREE.BoxGeometry(0.46, 0.14, 0.36), '#c084fc', 0, 0.07, 0);
      add(new THREE.BoxGeometry(0.42, 0.1, 0.32), '#fffdf7', 0.02, 0.07, 0);
      break;
    case 'key':
      add(new THREE.TorusGeometry(0.18, 0.055, 8, 14), '#ffd166', -0.2, 0.1, 0, Math.PI / 2, 0, 0);
      add(new THREE.BoxGeometry(0.42, 0.06, 0.08), '#ffd166', 0.14, 0.06, 0);
      add(new THREE.BoxGeometry(0.06, 0.06, 0.14), '#ffd166', 0.28, 0.06, 0.09);
      break;
    case 'bear':
      add(new THREE.SphereGeometry(0.26, 14, 12), '#b07d62', 0, 0.25, 0);
      add(new THREE.SphereGeometry(0.21, 14, 12), '#b07d62', 0, 0.56, 0);
      add(new THREE.SphereGeometry(0.08, 10, 8), '#b07d62', -0.16, 0.72, 0);
      add(new THREE.SphereGeometry(0.08, 10, 8), '#b07d62',  0.16, 0.72, 0);
      add(new THREE.SphereGeometry(0.08, 10, 8), '#f3d5b5', 0, 0.52, 0.18);
      break;
    case 'robot':
      add(new THREE.BoxGeometry(0.32, 0.32, 0.22), '#48cae4', 0, 0.28, 0);
      add(new THREE.BoxGeometry(0.26, 0.22, 0.2), '#72c8ff', 0, 0.58, 0);
      add(new THREE.SphereGeometry(0.05, 8, 8), '#ffd166', -0.07, 0.6, 0.11);
      add(new THREE.SphereGeometry(0.05, 8, 8), '#ffd166',  0.07, 0.6, 0.11);
      break;
    case 'can':
      add(new THREE.CylinderGeometry(0.2, 0.24, 0.38, 12), '#38b000', 0, 0.19, 0);
      add(new THREE.CylinderGeometry(0.04, 0.07, 0.36, 8), '#38b000', 0.26, 0.26, 0, 0, 0, -0.8);
      break;
    case 'football': {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), toonMat('#ffffff', { map: texFootball }));
      ball.position.y = 0.28; ball.castShadow = true; addOutline(ball, 32); g.add(ball);
      break;
    }
    default:
      break;
  }
  g.traverse(c => { if (c.isMesh) c.userData.itemId = id; });
  return g;
}

// Bouncing find pointer arrow (uses baseY to prevent frame-rate drift!)
const findArrow = new THREE.Group();
let findArrowBaseY = 2.0;
const arrCone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.52, 12), toonMat('#ff595e'));
arrCone.rotation.x = Math.PI; arrCone.position.y = 0.26; addOutline(arrCone, 26); findArrow.add(arrCone);
const arrStem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.45, 10), toonMat('#ff595e'));
arrStem.position.y = 0.65; addOutline(arrStem, 26); findArrow.add(arrStem);
findArrow.visible = false;
scene.add(findArrow);

// Shared teleport FX geometries
const fxBeamGeo = new THREE.CylinderGeometry(0.32, 0.48, 3.6, 18, 1, true);
const fxRingGeo = new THREE.RingGeometry(0.25, 0.42, 24);
const fxBubbleGeo = new THREE.SphereGeometry(0.24, 10, 8);
const activeEffects = [];

function spawnTeleportEffect(x, y, z, color = '#7ae582') {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);

  const beam = new THREE.Mesh(
    fxBeamGeo,
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.position.y = 1.8;
  grp.add(beam);

  const ring = new THREE.Mesh(
    fxRingGeo,
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  grp.add(ring);

  const bubbles = [];
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2;
    const b = new THREE.Mesh(
      fxBubbleGeo,
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92 })
    );
    b.position.set(0, 0.25, 0);
    grp.add(b);
    bubbles.push({ m: b, vx: Math.cos(ang) * 1.6, vy: 0.9 + Math.random() * 0.9, vz: Math.sin(ang) * 1.6 });
  }
  grpEffects.add(grp);
  activeEffects.push({ grp, beam, ring, bubbles, age: 0, dur: 0.72 });
}

// 34 Teleport landing pads with shared geometries
const padDiscGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.05, 22);
const padRingGeo = new THREE.RingGeometry(0.48, 0.64, 24);
const padRingMat = new THREE.MeshBasicMaterial({ color: '#232946', side: THREE.DoubleSide });
const padMeshes = ANCHORS.map(a => {
  const pad = new THREE.Group();
  pad.position.set(a.x, a.y + 0.06, a.z);
  const disc = new THREE.Mesh(padDiscGeo, new THREE.MeshBasicMaterial({ color: '#7ae582', transparent: true, opacity: 0.85 }));
  const ring = new THREE.Mesh(padRingGeo, padRingMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  disc.userData.anchorId = a.id;
  pad.add(disc, ring);
  pad.userData.anchor = a;
  pad.userData.disc = disc;
  grpPads.add(pad);
  return pad;
});
const padDiscs = padMeshes.map(p => p.userData.disc);
grpPads.visible = false;

function refreshPadColors() {
  const occupiedAnchors = new Set();
  for (let i = 0; i < itemState.length; i++) {
    const it = itemState[i];
    if (it.id !== selectedItemId && it.id !== carryItemId) occupiedAnchors.add(it.anchorId);
  }
  for (let i = 0; i < padMeshes.length; i++) {
    const pad = padMeshes[i];
    const a = pad.userData.anchor;
    pad.userData.disc.material.color.set(
      occupiedAnchors.has(a.id) ? '#ff9f43' : (a.floor === 2 ? '#c084fc' : (a.floor === 0 ? '#7ae582' : '#72c8ff'))
    );
  }
}

// ============================================================================
// 8. ARTICULATED AVATAR & NAVIGATION
// ============================================================================
function createAvatar() {
  const root = new THREE.Group();
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 18),
    new THREE.MeshBasicMaterial({ color: 0x232946, transparent: true, opacity: 0.22, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const body = new THREE.Group();
  root.add(body);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.38), toonMat('#38bdf8'));
  torso.position.y = 1.04; torso.castShadow = true; addOutline(torso, 24); body.add(torso);

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.22), toonMat('#ff7f6e'));
  pack.position.set(0, 1.04, -0.28); pack.castShadow = true; addOutline(pack, 24); body.add(pack);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 16), toonMat('#fbd3b0'));
  head.position.y = 1.68; head.castShadow = true; addOutline(head, 28); body.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), toonMat('#5c3d2e'));
  hair.position.y = 1.72; hair.rotation.x = -0.18; body.add(hair);

  [-0.12, 0.12].forEach(ex => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), new THREE.MeshBasicMaterial({ color: 0x232946 }));
    eye.position.set(ex, 1.68, 0.31);
    body.add(eye);
    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.06, 10), new THREE.MeshBasicMaterial({ color: '#ff99aa' }));
    cheek.position.set(ex * 1.65, 1.56, 0.31);
    body.add(cheek);
  });

  const armL = new THREE.Group(); armL.position.set(-0.36, 1.28, 0);
  makeBox(0.18, 0.52, 0.18, '#38bdf8', 0, -0.24, 0, armL);
  body.add(armL);

  const armR = new THREE.Group(); armR.position.set(0.36, 1.28, 0);
  makeBox(0.18, 0.52, 0.18, '#38bdf8', 0, -0.24, 0, armR);
  const carrySlot = new THREE.Group();
  carrySlot.position.set(0, -0.35, 0.42);
  armR.add(carrySlot);
  body.add(armR);

  const legL = new THREE.Group(); legL.position.set(-0.16, 0.72, 0);
  makeBox(0.22, 0.62, 0.22, '#232946', 0, -0.3, 0, legL);
  makeBox(0.24, 0.14, 0.34, '#ff7f6e', 0, -0.65, 0.05, legL);
  body.add(legL);

  const legR = new THREE.Group(); legR.position.set(0.16, 0.72, 0);
  makeBox(0.22, 0.62, 0.22, '#232946', 0, -0.3, 0, legR);
  makeBox(0.24, 0.14, 0.34, '#ff7f6e', 0, -0.65, 0.05, legR);
  body.add(legR);

  root.position.set(0, Y_F1, 2.0);
  scene.add(root);
  return { root, body, armL, armR, legL, legR, carrySlot, yaw: 0, phase: 0, waypoints: [], speed: 4.4 };
}

const avatar = createAvatar();

const walkMarker = new THREE.Mesh(
  new THREE.RingGeometry(0.32, 0.48, 22),
  new THREE.MeshBasicMaterial({ color: '#ffd166', side: THREE.DoubleSide })
);
walkMarker.rotation.x = -Math.PI / 2;
walkMarker.visible = false;
scene.add(walkMarker);

function walkAvatarTo(tx, ty, tz) {
  const currFloor = avatar.root.position.y > 2.2 ? 2 : 1;
  const destFloor = ty > 2.2 ? 2 : (tz > 5.1 ? 0 : 1);
  const pts = [];

  if (currFloor === 1 && destFloor === 2) {
    pts.push({ x: -2.45, y: Y_F1, z: STAIR_Z_MID });
    pts.push({ x: STAIR_X_START, y: Y_F1, z: STAIR_Z_MID });
    pts.push({ x: STAIR_X_END, y: Y_F2, z: STAIR_Z_MID });
    pts.push({ x: 2.55, y: Y_F2, z: STAIR_Z_MID });
  } else if (currFloor === 2 && (destFloor === 1 || destFloor === 0)) {
    pts.push({ x: 2.55, y: Y_F2, z: STAIR_Z_MID });
    pts.push({ x: STAIR_X_END, y: Y_F2, z: STAIR_Z_MID });
    pts.push({ x: STAIR_X_START, y: Y_F1, z: STAIR_Z_MID });
    pts.push({ x: -2.45, y: Y_F1, z: STAIR_Z_MID });
  }
  if (destFloor === 0) {
    pts.push({ x: 0.0, y: Y_F1, z: 4.5 });
    pts.push({ x: 0.0, y: Y_GROUND, z: 6.2 });
  }
  pts.push({
    x: Math.max(-13.2, Math.min(13.2, tx)),
    y: destFloor === 2 ? Y_F2 : (destFloor === 0 ? Y_GROUND : Y_F1),
    z: Math.max(-4.4, Math.min(9.8, tz))
  });
  avatar.waypoints = pts;
  const last = pts[pts.length - 1];
  walkMarker.position.set(last.x, last.y + 0.05, last.z);
  walkMarker.visible = true;
  sfxClick();
}

// ============================================================================
// 9. STATE, DEBOUNCED PERSISTENCE & ACTIONS
// ============================================================================
let currentView = 'dollhouse';
let currentMood = 'day';
let labelMode = 'rooms';
let sentenceVisible = true;
let activeFilter = 'all';
let mmFloor = 1;
let teleportMode = false;
let lastRoomId = '';
let saveTimer = null;
const bounceAnims = new Map();

function flushSave() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      items: itemState,
      fridgeOpen,
      frontDoorOpen,
      currentView,
      currentMood,
      avatar: {
        x: Number(avatar.root.position.x.toFixed(2)),
        y: Number(avatar.root.position.y.toFixed(2)),
        z: Number(avatar.root.position.z.toFixed(2))
      }
    }));
  } catch { /* ignore quota errors */ }
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 250);
}

function setItems(list) {
  itemState.length = 0;
  ITEM_MAP.clear();
  for (let i = 0; i < list.length; i++) {
    const it = { ...list[i] };
    itemState.push(it);
    ITEM_MAP.set(it.id, it);
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (Array.isArray(p.items) && p.items.length === DEFAULT_ITEMS.length) {
        const validIds = new Set(DEFAULT_ITEMS.map(d => d.id));
        if (p.items.every(it => validIds.has(it.id) && ANCHOR_MAP.has(it.anchorId))) {
          setItems(p.items);
          if (typeof p.fridgeOpen === 'boolean') fridgeOpen = p.fridgeOpen;
          if (typeof p.frontDoorOpen === 'boolean') frontDoorOpen = p.frontDoorOpen;
          if (['dollhouse', 'floor1', 'floor2', 'full'].includes(p.currentView)) currentView = p.currentView;
          if (['day', 'golden', 'night'].includes(p.currentMood)) currentMood = p.currentMood;
          if (p.avatar && Number.isFinite(p.avatar.x) && Number.isFinite(p.avatar.y) && Number.isFinite(p.avatar.z)) {
            avatar.root.position.set(p.avatar.x, p.avatar.y, p.avatar.z);
          }
          return;
        }
      }
    }
  } catch { /* fall back to defaults */ }
  setItems(DEFAULT_ITEMS);
}

function syncItemPositions() {
  for (let i = 0; i < itemState.length; i++) {
    const it = itemState[i];
    let m = itemMeshes.get(it.id);
    if (!m) {
      m = buildItemModel(it.id);
      itemMeshes.set(it.id, m);
    }
    if (carryItemId === it.id) {
      if (m.parent !== avatar.carrySlot) avatar.carrySlot.add(m);
      m.position.set(0, 0, 0);
      m.visible = true;
    } else {
      if (m.parent !== grpItems) grpItems.add(m);
      const a = getAnchorById(it.anchorId);
      m.position.set(a.x, a.y, a.z);
      m.visible = currentView === 'floor1' ? a.floor <= 1 : (currentView === 'floor2' ? a.floor === 2 : true);
    }
  }
  refreshPadColors();
  syncCarryButton();
  renderer.shadowMap.needsUpdate = true;
}

function syncCarryButton() {
  if (!dom.btnCarry) return;
  const carrying = carryItemId !== null;
  dom.carryText.textContent = carrying ? 'Drop Here' : 'Pick Up';
  dom.btnCarry.classList.toggle('active', carrying);
}

function updateSentenceBanner() {
  if (!sentenceVisible) {
    dom.sentenceText.innerHTML = '<em>Sentence hidden &mdash; guess where it is!</em>';
    return;
  }
  const it = getItemById(selectedItemId);
  if (!it) return;
  if (carryItemId === it.id) {
    dom.sentenceText.innerHTML = `${it.emoji} The <strong>${escapeHtml(it.name)}</strong> is <span class="prep-pill">in</span> the avatar's hand!`;
    return;
  }
  const a = getAnchorById(it.anchorId);
  const r = getRoomById(a.room);
  const fTxt = a.floor === 0 ? 'Yard' : `Floor ${a.floor}`;
  dom.sentenceText.innerHTML = `${it.emoji} The <strong>${escapeHtml(it.name)}</strong> is <span class="prep-pill">${escapeHtml(a.prep)}</span> ${escapeHtml(a.targetName)} &bull; ${escapeHtml(r.name)} (${fTxt})`;
}

function findNearestAnchor(x, y, z) {
  let best = ANCHORS[0];
  let bestDist = Infinity;
  for (let i = 0; i < ANCHORS.length; i++) {
    const a = ANCHORS[i];
    const dy = (a.y - y) * 2.0; // bias strongly to same floor
    const d = (a.x - x) ** 2 + dy * dy + (a.z - z) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return best;
}

function toggleCarrySelected() {
  if (carryItemId !== null) {
    const targetAnchor = findNearestAnchor(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
    const id = carryItemId;
    carryItemId = null;
    if (getItemById(id)?.anchorId === targetAnchor.id) {
      syncItemPositions();
      updateSentenceBanner();
      showToast(`Dropped ${getItemById(id).name} ${targetAnchor.label}`);
      return;
    }
    teleportItem(id, targetAnchor.id, true);
    return;
  }
  const it = getItemById(selectedItemId);
  if (!it) return;
  carryItemId = it.id;
  findArrow.visible = false;
  syncItemPositions();
  updateSentenceBanner();
  renderItemsList();
  sfxClick();
  showToast(`Picked up ${it.name}! Walk and click Drop Here.`);
}

function teleportItem(itemId, targetAnchorId, pushUndo = true) {
  const it = getItemById(itemId);
  const targetAnchor = getAnchorById(targetAnchorId);
  if (!it || !targetAnchor) return;
  if (it.anchorId === targetAnchorId && carryItemId !== itemId) return;

  if (carryItemId === itemId) carryItemId = null;
  const oldAnchorId = it.anchorId;
  const oldAnchor = getAnchorById(oldAnchorId);
  const occupant = itemState.find(other => other.anchorId === targetAnchorId && other.id !== itemId);

  if (pushUndo) {
    undoStack.push({
      aId: it.id,
      aOld: oldAnchorId,
      aNew: targetAnchorId,
      bId: occupant ? occupant.id : null
    });
    dom.btnUndo.disabled = false;
  }

  spawnTeleportEffect(oldAnchor.x, oldAnchor.y, oldAnchor.z, '#72c8ff');
  spawnTeleportEffect(targetAnchor.x, targetAnchor.y, targetAnchor.z, '#7ae582');

  it.anchorId = targetAnchorId;
  bounceAnims.set(it.id, 0);
  if (occupant) {
    occupant.anchorId = oldAnchorId;
    bounceAnims.set(occupant.id, 0);
    showToast(`Swapped: ${it.name} ↔ ${occupant.name}`);
  } else {
    showToast(`Moved ${it.name} ${targetAnchor.label}!`);
  }
  if (targetAnchor.insideFridge && !fridgeOpen) fridgeOpen = true;
  selectedItemId = it.id;
  sfxTeleport();
  syncItemPositions();
  renderItemsList();
  updateSentenceBanner();
  scheduleSave();
}

function undoLastMove() {
  if (undoStack.length === 0) return;
  const last = undoStack.pop();
  const itA = getItemById(last.aId);
  if (itA) {
    itA.anchorId = last.aOld;
    bounceAnims.set(itA.id, 0);
  }
  if (last.bId) {
    const itB = getItemById(last.bId);
    if (itB) {
      itB.anchorId = last.aNew;
      bounceAnims.set(itB.id, 0);
    }
  }
  dom.btnUndo.disabled = undoStack.length === 0;
  sfxClick();
  syncItemPositions();
  renderItemsList();
  updateSentenceBanner();
  showToast('Undid last move!');
  scheduleSave();
}

function surpriseMove() {
  const it = itemState[Math.floor(Math.random() * itemState.length)];
  const choices = ANCHORS.filter(a => a.id !== it.anchorId);
  const dest = choices[Math.floor(Math.random() * choices.length)];
  teleportItem(it.id, dest.id, true);
}

function findItem(id) {
  selectedItemId = id;
  const it = getItemById(id);
  if (!it) return;
  const a = getAnchorById(it.anchorId);
  if (a.insideFridge && !fridgeOpen) fridgeOpen = true;
  if (currentView === 'floor1' && a.floor === 2) applyViewMode('dollhouse');
  if (currentView === 'floor2' && a.floor <= 1) applyViewMode('dollhouse');
  setMinimapFloor(a.floor === 2 ? 2 : 1);
  findArrowBaseY = a.y + 0.9;
  findArrow.position.set(a.x, findArrowBaseY, a.z);
  findArrow.visible = true;
  controls.target.set(a.x, a.y + 0.4, a.z);
  updateSentenceBanner();
  renderItemsList();
  refreshPadColors();
  sfxClick();
}

// ============================================================================
// 10. VIEW MODES, MOODS, FULLSCREEN & CLEAN UI
// ============================================================================
function applyViewMode(mode) {
  currentView = mode;
  for (const btn of dom.viewGroup.querySelectorAll('.kk-btn')) {
    btn.classList.toggle('active', btn.dataset.view === mode);
  }

  grpF1.visible = mode !== 'floor2';
  grpF1Trim.visible = mode === 'dollhouse' || mode === 'floor1';
  grpF1FrontWall.visible = mode === 'full';
  grpF2.visible = mode !== 'floor1';
  grpBalcony.visible = mode !== 'floor1';
  grpF2Trim.visible = mode === 'dollhouse' || mode === 'floor2';
  grpF2FrontWall.visible = mode === 'full';
  grpF2Ghost.visible = mode === 'floor2';
  grpRoofBack.visible = mode === 'dollhouse' || mode === 'full';
  grpRoofFront.visible = mode === 'full';

  if (mode === 'floor1') {
    controls.target.set(-0.6, 1.5, 0.8);
    camera.position.set(-2.0, 14.5, 21.0);
    setMinimapFloor(1);
  } else if (mode === 'floor2') {
    controls.target.set(-0.4, 5.2, 0.4);
    camera.position.set(-2.0, 16.0, 21.5);
    setMinimapFloor(2);
  } else {
    controls.target.copy(DEFAULT_CAM_TGT);
    camera.position.copy(DEFAULT_CAM_POS);
  }
  syncItemPositions();
  scheduleSave();
}

function applyMood(mood) {
  currentMood = mood;
  for (const btn of dom.moodGroup.querySelectorAll('.kk-btn')) {
    btn.classList.toggle('active', btn.dataset.mood === mood);
  }
  if (mood === 'day') {
    scene.background.set('#cdeeff');
    sunLight.color.set('#fff8e7'); sunLight.intensity = 1.35;
    hemiLight.intensity = 1.15; frontFill.intensity = 0.68;
    sunDisc.material.color.set('#ffe066');
    for (let i = 0; i < nightLights.length; i++) nightLights[i].light.intensity = 0.25;
  } else if (mood === 'golden') {
    scene.background.set('#ffd6a5');
    sunLight.color.set('#ffad60'); sunLight.intensity = 1.5;
    hemiLight.intensity = 0.95; frontFill.intensity = 0.55;
    sunDisc.material.color.set('#ff8f5c');
    for (let i = 0; i < nightLights.length; i++) nightLights[i].light.intensity = 0.75;
  } else {
    scene.background.set('#36497a');
    sunLight.color.set('#93c5fd'); sunLight.intensity = 0.55;
    hemiLight.intensity = 0.65; frontFill.intensity = 0.45;
    sunDisc.material.color.set('#fff3b0');
    for (let i = 0; i < nightLights.length; i++) nightLights[i].light.intensity = nightLights[i].base * 1.6;
  }
  scheduleSave();
}

function setMinimapFloor(fl) {
  mmFloor = fl;
  dom.mmF1.classList.toggle('active', fl === 1);
  dom.mmF2.classList.toggle('active', fl === 2);
}

function toggleCleanUI() {
  const hidden = document.body.classList.toggle('ui-hidden');
  dom.btnClean.classList.toggle('active', hidden);
  dom.btnClean.setAttribute('aria-pressed', String(hidden));
  dom.cleanText.textContent = hidden ? 'Show UI' : 'Hide UI';
  setIcon(dom.cleanIcon, hidden ? 'eye' : 'eye-off');
}

function getFullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function syncFullscreenUI() {
  const active = Boolean(getFullscreenElement());
  dom.btnFullscreen.classList.toggle('active', active);
  dom.btnFullscreen.setAttribute('aria-pressed', String(active));
  dom.btnFullscreen.title = active ? 'Exit fullscreen (F)' : 'Toggle fullscreen (F)';
  setIcon(dom.fullscreenIcon, active ? 'minimize' : 'maximize');
}

async function toggleFullscreen() {
  try {
    if (getFullscreenElement()) {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
    } else {
      const el = document.documentElement;
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      else showToast('Fullscreen is not supported in this browser.', 'warning');
    }
  } catch {
    showToast('Unable to toggle fullscreen mode.', 'warning');
  }
  syncFullscreenUI();
}

function setTeleportMode(on) {
  teleportMode = on;
  grpPads.visible = on;
  dom.tpBanner.classList.toggle('open', on);
  const it = getItemById(selectedItemId);
  dom.tpItemName.textContent = it ? `${it.emoji} ${it.name}` : 'Item';
  dom.btnTpMode.classList.toggle('active', on);
  if (on) {
    if (currentView === 'full') applyViewMode('dollhouse');
    refreshPadColors();
  } else {
    dom.padTooltip.style.display = 'none';
    renderer.domElement.style.cursor = 'default';
  }
  sfxClick();
}

// ============================================================================
// 11. UI RENDERING (BATCHED FRAGMENTS, POOLED LABELS & MINIMAP)
// ============================================================================
function renderItemsList() {
  dom.tabItems.textContent = `Items (${itemState.length})`;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < itemState.length; i++) {
    const it = itemState[i];
    const a = getAnchorById(it.anchorId);
    if (activeFilter !== 'all' && String(a.floor) !== activeFilter) continue;
    const isSel = it.id === selectedItemId;
    const fClass = a.floor === 2 ? 'f2' : (a.floor === 0 ? 'f0' : '');
    const fTxt = a.floor === 0 ? 'YD' : `F${a.floor}`;
    const card = document.createElement('div');
    card.className = isSel ? 'item-card selected' : 'item-card';
    card.dataset.itemId = it.id;
    card.innerHTML =
      `<div class="item-head">` +
      `<div class="item-emoji">${it.emoji}</div>` +
      `<div class="item-info"><div class="item-name">${escapeHtml(it.name)}</div><div class="item-loc">${escapeHtml(a.label)}</div></div>` +
      `<span class="floor-badge ${fClass}">${fTxt}</span></div>` +
      (isSel
        ? `<div class="item-actions">` +
          `<button type="button" class="kk-btn sm sky" data-act="find">Find</button>` +
          `<button type="button" class="kk-btn sm mint" data-act="tp">Teleport</button>` +
          `<button type="button" class="kk-btn sm" data-act="walk">Walk</button>` +
          `</div>`
        : '');
    frag.appendChild(card);
  }
  dom.itemsList.replaceChildren(frag);
}

function renderRoomsList() {
  const counts = new Map();
  for (let i = 0; i < itemState.length; i++) {
    const rmId = getAnchorById(itemState[i].anchorId).room;
    counts.set(rmId, (counts.get(rmId) || 0) + 1);
  }
  dom.tabRooms.textContent = `Rooms (${ROOMS.length})`;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < ROOMS.length; i++) {
    const r = ROOMS[i];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `kk-btn room-btn f${r.floor}`;
    btn.dataset.roomId = r.id;
    btn.innerHTML =
      `<div><div>${escapeHtml(r.name)}</div><div class="room-sub">${r.floor === 0 ? 'Outdoor Yard' : `Floor ${r.floor}`}</div></div>` +
      `<span class="mono room-count">${counts.get(r.id) || 0}</span>`;
    frag.appendChild(btn);
  }
  dom.roomsList.replaceChildren(frag);
}

function openPickModal() {
  const occByAnchor = new Map();
  for (let i = 0; i < itemState.length; i++) occByAnchor.set(itemState[i].anchorId, itemState[i]);

  dom.pickItemSelect.innerHTML = itemState
    .map(it => `<option value="${it.id}"${it.id === selectedItemId ? ' selected' : ''}>${it.emoji} ${escapeHtml(it.name)}</option>`)
    .join('');

  const frag = document.createDocumentFragment();
  for (let g = 0; g < FLOOR_GROUPS.length; g++) {
    const [fl, title] = FLOOR_GROUPS[g];
    const h = document.createElement('div');
    h.className = 'spot-section-title';
    h.textContent = title;
    frag.appendChild(h);

    const grid = document.createElement('div');
    grid.className = 'spot-grid';
    for (let i = 0; i < ANCHORS.length; i++) {
      const a = ANCHORS[i];
      if (a.floor !== fl) continue;
      const occ = occByAnchor.get(a.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = occ ? 'kk-btn spot-btn occupied' : 'kk-btn spot-btn';
      b.dataset.anchorId = a.id;
      b.innerHTML =
        `<strong>${escapeHtml(getRoomById(a.room).name)}</strong>` +
        `<span>${escapeHtml(a.label)}</span>` +
        (occ ? `<small>Has ${occ.emoji} ${escapeHtml(occ.name)}</small>` : '');
      grid.appendChild(b);
    }
    frag.appendChild(grid);
  }
  dom.pickSpotsContainer.replaceChildren(frag);
  dom.modalPick.classList.add('open');
}

function openSwapModal() {
  const opts = itemState.map(it => `<option value="${it.id}">${it.emoji} ${escapeHtml(it.name)}</option>`).join('');
  dom.swapA.innerHTML = opts;
  dom.swapB.innerHTML = opts;
  dom.swapA.value = selectedItemId;
  const alt = itemState.find(i => i.id !== selectedItemId);
  if (alt) dom.swapB.value = alt.id;
  dom.modalSwap.classList.add('open');
}

// Pooled floating 3D-projected labels (zero innerHTML thrashing!)
const labelPool = [];
const projVec = new THREE.Vector3();

function acquireLabel(idx) {
  let el = labelPool[idx];
  if (!el) {
    el = document.createElement('div');
    el.className = 'float-label';
    dom.labelsLayer.appendChild(el);
    labelPool.push(el);
  }
  return el;
}

function updateFloatingLabels() {
  let used = 0;
  if (labelMode !== 'off') {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const place = (txt, x, y, z, cls) => {
      projVec.set(x, y, z).project(camera);
      if (projVec.z > 1) return;
      const sx = (projVec.x * 0.5 + 0.5) * w;
      const sy = (-projVec.y * 0.5 + 0.5) * h;
      const el = acquireLabel(used++);
      const nextCls = cls ? `float-label ${cls}` : 'float-label';
      if (el.className !== nextCls) el.className = nextCls;
      if (el.textContent !== txt) el.textContent = txt;
      el.style.display = 'block';
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    };

    for (let i = 0; i < ROOMS.length; i++) {
      const r = ROOMS[i];
      if (currentView === 'floor1' && r.floor === 2) continue;
      if (currentView === 'floor2' && r.floor <= 1) continue;
      const ry = r.floor === 2 ? Y_F2 + 3.4 : (r.floor === 0 ? 1.8 : Y_F1 + 3.4);
      place(r.name, r.cx, ry, r.cz, 'room');
    }

    if (labelMode === 'selected' || labelMode === 'all') {
      for (let i = 0; i < itemState.length; i++) {
        const it = itemState[i];
        if (labelMode === 'selected' && it.id !== selectedItemId) continue;
        if (carryItemId === it.id) continue;
        const a = getAnchorById(it.anchorId);
        if (currentView === 'floor1' && a.floor === 2) continue;
        if (currentView === 'floor2' && a.floor <= 1) continue;
        place(`${it.emoji} ${it.name}`, a.x, a.y + 0.85, a.z, it.id === selectedItemId ? 'selected' : '');
      }
    }
  }

  for (let i = used; i < labelPool.length; i++) {
    if (labelPool[i].style.display !== 'none') labelPool[i].style.display = 'none';
  }
}

// 2D Minimap
const mctx = dom.minimapCanvas.getContext('2d');
const MM_SX = dom.minimapCanvas.width / 22.0;
const MM_SZ = dom.minimapCanvas.height / 14.0;
const mmToX = x => (x + 10.5) * MM_SX;
const mmToZ = z => (z + 6.0) * MM_SZ;

function drawMinimap() {
  if (document.body.classList.contains('ui-hidden')) return;
  mctx.clearRect(0, 0, dom.minimapCanvas.width, dom.minimapCanvas.height);
  mctx.fillStyle = '#dff5d8';
  mctx.fillRect(0, 0, dom.minimapCanvas.width, dom.minimapCanvas.height);

  for (let i = 0; i < ROOMS.length; i++) {
    const r = ROOMS[i];
    if (r.floor !== mmFloor) continue;
    mctx.fillStyle = r.color;
    mctx.fillRect(mmToX(r.xMin), mmToZ(r.zMin), (r.xMax - r.xMin) * MM_SX, (r.zMax - r.zMin) * MM_SZ);
    mctx.strokeStyle = '#232946';
    mctx.lineWidth = 1.5;
    mctx.strokeRect(mmToX(r.xMin), mmToZ(r.zMin), (r.xMax - r.xMin) * MM_SX, (r.zMax - r.zMin) * MM_SZ);
  }

  mctx.fillStyle = '#ffd166';
  mctx.fillRect(mmToX(STAIR_X_START), mmToZ(STAIR_Z_MIN), (STAIR_X_END - STAIR_X_START) * MM_SX, (STAIR_Z_MAX - STAIR_Z_MIN) * MM_SZ);

  for (let i = 0; i < itemState.length; i++) {
    const it = itemState[i];
    if (carryItemId === it.id) continue;
    const a = getAnchorById(it.anchorId);
    if (a.floor !== mmFloor) continue;
    mctx.fillStyle = it.id === selectedItemId ? '#ff595e' : '#232946';
    mctx.beginPath();
    mctx.arc(mmToX(a.x), mmToZ(a.z), it.id === selectedItemId ? 4.5 : 2.6, 0, Math.PI * 2);
    mctx.fill();
  }

  const avF = avatar.root.position.y > 2.2 ? 2 : 1;
  if (avF === mmFloor) {
    mctx.fillStyle = '#38bdf8';
    mctx.strokeStyle = '#232946';
    mctx.lineWidth = 1.5;
    mctx.beginPath();
    mctx.arc(mmToX(avatar.root.position.x), mmToZ(avatar.root.position.z), 4.5, 0, Math.PI * 2);
    mctx.fill();
    mctx.stroke();
  }
}

// ============================================================================
// 12. EVENT WIRING (DELEGATED) & RAYCASTING
// ============================================================================
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const downPt = { x: 0, y: 0 };
const doorTargets = [frDoor, fDoorMesh];
const floorTargets = [grpF1, grpF2, grpBalcony, grpYard];

renderer.domElement.addEventListener('pointerdown', e => {
  downPt.x = e.clientX;
  downPt.y = e.clientY;
});

renderer.domElement.addEventListener('pointermove', e => {
  if (!teleportMode) return;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(padDiscs, false);
  if (hits.length > 0) {
    const a = getAnchorById(hits[0].object.userData.anchorId);
    const it = getItemById(selectedItemId);
    dom.padTooltip.textContent = `Teleport ${it ? it.name : 'item'} → ${a.prep.toUpperCase()} ${a.targetName} (${getRoomById(a.room).name})`;
    dom.padTooltip.style.left = `${e.clientX}px`;
    dom.padTooltip.style.top = `${e.clientY}px`;
    dom.padTooltip.style.display = 'block';
    renderer.domElement.style.cursor = 'pointer';
  } else {
    dom.padTooltip.style.display = 'none';
    renderer.domElement.style.cursor = 'default';
  }
});

renderer.domElement.addEventListener('pointerup', e => {
  if (Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 7) return;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  if (teleportMode) {
    const hits = raycaster.intersectObjects(padDiscs, false);
    if (hits.length > 0) {
      teleportItem(selectedItemId, hits[0].object.userData.anchorId, true);
      setTeleportMode(false);
    }
    return;
  }

  const doorHits = raycaster.intersectObjects(doorTargets, false);
  if (doorHits.length > 0) {
    if (doorHits[0].object.userData.toggleDoor === 'fridge') fridgeOpen = !fridgeOpen;
    else frontDoorOpen = !frontDoorOpen;
    sfxClick();
    scheduleSave();
    return;
  }

  const iHits = raycaster.intersectObjects(grpItems.children, true);
  if (iHits.length > 0) {
    const id = iHits[0].object.userData.itemId;
    if (id) {
      findItem(id);
      return;
    }
  }

  const fHits = raycaster.intersectObjects(floorTargets, true);
  for (let i = 0; i < fHits.length; i++) {
    const wf = fHits[i].object.userData.walkFloor;
    if (wf !== undefined) {
      const p = fHits[i].point;
      walkAvatarTo(p.x, wf === 2 ? Y_F2 : (wf === 0 ? Y_GROUND : Y_F1), p.z);
      break;
    }
  }
});

// Delegated toolbar & panel listeners
dom.viewGroup.addEventListener('click', e => {
  const btn = e.target.closest('[data-view]');
  if (btn) applyViewMode(btn.dataset.view);
});

dom.moodGroup.addEventListener('click', e => {
  const btn = e.target.closest('[data-mood]');
  if (btn) applyMood(btn.dataset.mood);
});

dom.floorFilters.addEventListener('click', e => {
  const btn = e.target.closest('[data-filter]');
  if (!btn) return;
  for (const x of dom.floorFilters.querySelectorAll('.kk-btn')) x.classList.remove('active');
  btn.classList.add('active');
  activeFilter = btn.dataset.filter;
  renderItemsList();
});

dom.itemsList.addEventListener('click', e => {
  const card = e.target.closest('[data-item-id]');
  if (!card) return;
  const id = card.dataset.itemId;
  const actBtn = e.target.closest('[data-act]');
  if (actBtn) {
    const act = actBtn.dataset.act;
    if (act === 'find') findItem(id);
    else if (act === 'tp') { selectedItemId = id; setTeleportMode(true); }
    else if (act === 'walk') {
      const a = getAnchorById(getItemById(id).anchorId);
      walkAvatarTo(a.x, a.y, a.z);
    }
    return;
  }
  selectedItemId = id;
  findArrow.visible = false;
  updateSentenceBanner();
  renderItemsList();
  refreshPadColors();
  sfxClick();
});

dom.roomsList.addEventListener('click', e => {
  const btn = e.target.closest('[data-room-id]');
  if (!btn) return;
  const r = getRoomById(btn.dataset.roomId);
  walkAvatarTo(r.walkX, r.floor === 2 ? Y_F2 : (r.floor === 0 ? Y_GROUND : Y_F1), r.walkZ);
});

dom.pickSpotsContainer.addEventListener('click', e => {
  const btn = e.target.closest('[data-anchor-id]');
  if (!btn) return;
  teleportItem(dom.pickItemSelect.value, btn.dataset.anchorId, true);
  dom.modalPick.classList.remove('open');
});

dom.minimapCanvas.addEventListener('click', e => {
  const rect = dom.minimapCanvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) * (dom.minimapCanvas.width / rect.width);
  const pz = (e.clientY - rect.top) * (dom.minimapCanvas.height / rect.height);
  const wx = px / MM_SX - 10.5;
  const wz = pz / MM_SZ - 6.0;
  walkAvatarTo(wx, mmFloor === 2 ? Y_F2 : (wz > 5.1 ? Y_GROUND : Y_F1), wz);
});

dom.btnLabels.addEventListener('click', () => {
  labelMode = LABEL_MODES[(LABEL_MODES.indexOf(labelMode) + 1) % LABEL_MODES.length];
  dom.labelsText.textContent = `Labels: ${labelMode.charAt(0).toUpperCase()}${labelMode.slice(1)}`;
  updateFloatingLabels();
});

dom.btnSfx.addEventListener('click', () => {
  sfxEnabled = !sfxEnabled;
  dom.btnSfx.setAttribute('aria-pressed', String(sfxEnabled));
  dom.sfxText.textContent = sfxEnabled ? 'SFX' : 'Muted';
  setIcon(dom.sfxIcon, sfxEnabled ? 'volume-2' : 'volume-x');
});

dom.btnClean.addEventListener('click', toggleCleanUI);
dom.btnFullscreen.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', syncFullscreenUI);
document.addEventListener('webkitfullscreenchange', syncFullscreenUI);

dom.tabItems.addEventListener('click', () => {
  dom.panelItems.hidden = false;
  dom.panelRooms.hidden = true;
  dom.tabItems.classList.add('active');
  dom.tabItems.setAttribute('aria-selected', 'true');
  dom.tabRooms.classList.remove('active');
  dom.tabRooms.setAttribute('aria-selected', 'false');
});

dom.tabRooms.addEventListener('click', () => {
  dom.panelRooms.hidden = false;
  dom.panelItems.hidden = true;
  dom.tabRooms.classList.add('active');
  dom.tabRooms.setAttribute('aria-selected', 'true');
  dom.tabItems.classList.remove('active');
  dom.tabItems.setAttribute('aria-selected', 'false');
  renderRoomsList();
});

dom.btnTpMode.addEventListener('click', () => setTeleportMode(!teleportMode));
dom.btnCancelTp.addEventListener('click', () => setTeleportMode(false));
dom.btnPickSpot.addEventListener('click', openPickModal);
dom.closePick.addEventListener('click', () => dom.modalPick.classList.remove('open'));
dom.modalPick.addEventListener('click', e => { if (e.target === dom.modalPick) dom.modalPick.classList.remove('open'); });
dom.btnSwapModal.addEventListener('click', openSwapModal);
dom.closeSwap.addEventListener('click', () => dom.modalSwap.classList.remove('open'));
dom.modalSwap.addEventListener('click', e => { if (e.target === dom.modalSwap) dom.modalSwap.classList.remove('open'); });

dom.confirmSwap.addEventListener('click', () => {
  const aId = dom.swapA.value;
  const bId = dom.swapB.value;
  const bItem = getItemById(bId);
  if (aId && bItem && aId !== bId) teleportItem(aId, bItem.anchorId, true);
  dom.modalSwap.classList.remove('open');
});

dom.btnCarry.addEventListener('click', toggleCarrySelected);
dom.btnSurprise.addEventListener('click', surpriseMove);
dom.btnUndo.addEventListener('click', undoLastMove);

dom.btnToggleSentence.addEventListener('click', () => {
  sentenceVisible = !sentenceVisible;
  dom.btnToggleSentence.setAttribute('aria-pressed', String(sentenceVisible));
  dom.sentenceBtnText.textContent = sentenceVisible ? 'Hide' : 'Show';
  setIcon(dom.sentenceIcon, sentenceVisible ? 'eye' : 'eye-off');
  updateSentenceBanner();
});

dom.btnReset.addEventListener('click', () => {
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  carryItemId = null;
  setItems(DEFAULT_ITEMS);
  undoStack.length = 0;
  dom.btnUndo.disabled = true;
  fridgeOpen = true;
  frontDoorOpen = false;
  avatar.root.position.set(0, Y_F1, 2.0);
  avatar.waypoints = [];
  walkMarker.visible = false;
  findArrow.visible = false;
  applyViewMode('dollhouse');
  applyMood('day');
  syncItemPositions();
  renderItemsList();
  renderRoomsList();
  updateSentenceBanner();
  sfxReset();
  showToast('House reset to defaults!', 'success');
});

dom.mmF1.addEventListener('click', () => setMinimapFloor(1));
dom.mmF2.addEventListener('click', () => setMinimapFloor(2));

// Keyboard shortcuts
const keys = Object.create(null);
window.addEventListener('keydown', e => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  keys[e.code] = true;
  if (e.code === 'KeyT') setTeleportMode(!teleportMode);
  else if (e.code === 'Digit1') applyViewMode('dollhouse');
  else if (e.code === 'Digit2') applyViewMode('floor1');
  else if (e.code === 'Digit3') applyViewMode('floor2');
  else if (e.code === 'Digit4') applyViewMode('full');
  else if (e.code === 'KeyR') { camera.position.copy(DEFAULT_CAM_POS); controls.target.copy(DEFAULT_CAM_TGT); }
  else if (e.code === 'KeyH') toggleCleanUI();
  else if (e.code === 'KeyF') toggleFullscreen();
  else if (e.code === 'KeyE') toggleCarrySelected();
  else if (e.code === 'Escape') {
    setTeleportMode(false);
    dom.modalPick.classList.remove('open');
    dom.modalSwap.classList.remove('open');
  }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

// ============================================================================
// 13. ANIMATION LOOP, VISIBILITY PAUSE & CLEAN TEARDOWN
// ============================================================================
let rafId = 0;
let lastT = performance.now();
let hudTick = 0;

function animate() {
  if (document.hidden) {
    rafId = 0;
    return;
  }
  rafId = requestAnimationFrame(animate);
  const now = performance.now();
  const dt = Math.min((now - lastT) / 1000, 0.05);
  lastT = now;
  const t = now * 0.001;

  // Doors
  let shadowsDirty = false;
  const targetFr = fridgeOpen ? -Math.PI * 0.58 : 0;
  const frDelta = targetFr - fridgeDoorPivot.rotation.y;
  if (Math.abs(frDelta) > 0.002) {
    fridgeDoorPivot.rotation.y += frDelta * Math.min(1, dt * 8);
    shadowsDirty = true;
  }
  const targetFd = frontDoorOpen ? Math.PI * 0.55 : 0;
  const fdDelta = targetFd - frontDoorPivot.rotation.y;
  if (Math.abs(fdDelta) > 0.002) {
    frontDoorPivot.rotation.y += fdDelta * Math.min(1, dt * 8);
    shadowsDirty = true;
  }

  // Clouds
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    c.g.position.x += c.speed * dt;
    if (c.g.position.x > 26) c.g.position.x = -26;
  }

  // Chimney puffs
  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    p.t = (p.t + dt * 0.35) % 1;
    p.m.position.set(-6.8 + Math.sin(p.t * 4) * 0.3, Y_PEAK + 0.9 + p.t * 2.8, -2.4);
    p.m.scale.setScalar(0.5 + p.t * 1.1);
    p.m.material.opacity = (1 - p.t) * 0.85;
  }

  // Elastic bounce-pop for teleported items
  for (const [id, age] of bounceAnims.entries()) {
    shadowsDirty = true;
    const na = age + dt * 2.4;
    const m = itemMeshes.get(id);
    if (na >= 1) {
      if (m) m.scale.setScalar(1);
      bounceAnims.delete(id);
    } else {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      const sc = 1 + c3 * Math.pow(na - 1, 3) + c1 * Math.pow(na - 1, 2);
      if (m) m.scale.setScalar(Math.max(0.05, sc));
      bounceAnims.set(id, na);
    }
  }

  // Teleport effects
  for (let i = activeEffects.length - 1; i >= 0; i--) {
    const ef = activeEffects[i];
    ef.age += dt;
    const p = ef.age / ef.dur;
    if (p >= 1) {
      grpEffects.remove(ef.grp);
      ef.beam.material.dispose();
      ef.ring.material.dispose();
      for (let j = 0; j < ef.bubbles.length; j++) ef.bubbles[j].m.material.dispose();
      activeEffects.splice(i, 1);
      continue;
    }
    ef.beam.material.opacity = (1 - p) * 0.72;
    ef.beam.scale.set(1 + p * 0.4, 1, 1 + p * 0.4);
    ef.ring.scale.setScalar(1 + p * 2.8);
    ef.ring.material.opacity = (1 - p) * 0.9;
    const sc = Math.max(0.01, 1 - p);
    for (let j = 0; j < ef.bubbles.length; j++) {
      const b = ef.bubbles[j];
      b.m.position.x += b.vx * dt;
      b.m.position.y += b.vy * dt;
      b.m.position.z += b.vz * dt;
      b.m.scale.setScalar(sc);
    }
  }

  if (grpPads.visible) {
    for (let i = 0; i < padMeshes.length; i++) {
      const p = padMeshes[i];
      p.position.y = p.userData.anchor.y + 0.08 + Math.sin(t * 4.5 + i) * 0.06;
    }
  }

  if (findArrow.visible) {
    findArrow.position.y = findArrowBaseY + Math.sin(t * 6) * 0.14;
  }

  // Avatar movement
  let mx = 0;
  let mz = 0;
  if (keys.KeyW || keys.ArrowUp) mz -= 1;
  if (keys.KeyS || keys.ArrowDown) mz += 1;
  if (keys.KeyA || keys.ArrowLeft) mx -= 1;
  if (keys.KeyD || keys.ArrowRight) mx += 1;
  let moving = false;

  if (mx !== 0 || mz !== 0) {
    const len = Math.hypot(mx, mz);
    mx /= len;
    mz /= len;
    avatar.waypoints = [];
    walkMarker.visible = false;
    avatar.root.position.x = Math.max(-13.2, Math.min(13.2, avatar.root.position.x + mx * avatar.speed * dt));
    avatar.root.position.z = Math.max(-4.5, Math.min(10.0, avatar.root.position.z + mz * avatar.speed * dt));
    avatar.yaw = Math.atan2(mx, mz);
    moving = true;
  } else if (avatar.waypoints.length > 0) {
    const wp = avatar.waypoints[0];
    const dx = wp.x - avatar.root.position.x;
    const dy = wp.y - avatar.root.position.y;
    const dz = wp.z - avatar.root.position.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.16) {
      avatar.root.position.set(wp.x, wp.y, wp.z);
      avatar.waypoints.shift();
      if (avatar.waypoints.length === 0) walkMarker.visible = false;
    } else {
      const step = Math.min(dist, avatar.speed * dt);
      avatar.root.position.x += (dx / dist) * step;
      avatar.root.position.y += (dy / dist) * step;
      avatar.root.position.z += (dz / dist) * step;
      avatar.yaw = Math.atan2(dx, dz);
      moving = true;
    }
  }

  avatar.root.rotation.y = avatar.yaw;
  if (moving) {
    shadowsDirty = true;
    avatar.phase += dt * 11;
    avatar.legL.rotation.x = Math.sin(avatar.phase) * 0.6;
    avatar.legR.rotation.x = -Math.sin(avatar.phase) * 0.6;
    avatar.armL.rotation.x = -Math.sin(avatar.phase) * 0.5;
    avatar.armR.rotation.x = carryItemId ? -0.9 : Math.sin(avatar.phase) * 0.5;
    avatar.body.position.y = Math.abs(Math.sin(avatar.phase * 2)) * 0.08;
  } else {
    avatar.legL.rotation.x *= 0.85;
    avatar.legR.rotation.x *= 0.85;
    avatar.armL.rotation.x *= 0.85;
    avatar.armR.rotation.x = carryItemId ? -0.9 : avatar.armR.rotation.x * 0.85;
    avatar.body.position.y = Math.sin(t * 2.5) * 0.025;
  }

  if (shadowsDirty) renderer.shadowMap.needsUpdate = true;
  controls.update();
  renderer.render(scene, camera);

  hudTick += dt;
  if (hudTick > 0.05) {
    hudTick = 0;
    const rmId = getRoomAt(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
    if (rmId !== lastRoomId) {
      lastRoomId = rmId;
      dom.roomBadge.textContent = getRoomById(rmId).name;
    }
    updateFloatingLabels();
    drawMinimap();
  }
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !rafId) {
    lastT = performance.now();
    animate();
  }
});

const ro = new ResizeObserver(() => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
ro.observe(dom.wrap);

window.addEventListener('pagehide', () => {
  flushSave();
  ro.disconnect();
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
});

// ============================================================================
// 14. BOOT
// ============================================================================
loadState();
applyViewMode(currentView);
applyMood(currentMood);
syncItemPositions();
renderItemsList();
renderRoomsList();
updateSentenceBanner();
setTimeout(() => {
  dom.loading.classList.add('done');
  dom.loading.setAttribute('aria-hidden', 'true');
  setTimeout(() => { dom.loading.hidden = true; }, 380);
}, 220);
animate();
