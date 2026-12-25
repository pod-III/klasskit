import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ============================================================================
// 1. CONSTANTS, EDITORIAL PALETTE & ARCHITECTURAL SINGLE SOURCE OF TRUTH
// ============================================================================
const STORAGE_KEY = 'klasskit_3d_preposition_house_v1';

// Core palette anchors (Friendly Japanese-Inspired Editorial Clip Art)
const PAL = {
  ink:        '#59463C', // Warm Cocoa Brown — outlines, eyes, deep warm strokes
  inkSoft:    '#7D685C', // Soft Cocoa — secondary creases & low-contrast edge shade
  inkFaint:   '#B8A79B', // Light Warm Taupe — subtle seams & delicate lines
  bg:         '#FFFFFF', // Pure White — isolated standalone cutout background
  blue:       '#8DA9BA', // Muted Dusty Blue — secondary / cool anchor
  blueLight:  '#AFC4D0', // Soft Dusty Blue
  bluePale:   '#D4E1E8', // Pale Sky Wash
  blueDeep:   '#6E8A9B', // Deeper Dusty Blue
  blush:      '#E8B2A2', // Soft Rose Blush — warm accent & cheek blush anchor
  blushLight: '#F3D2C7', // Pale Rose Blush
  blushDeep:  '#D69685', // Muted Terracotta Blush
  clay:       '#C88E7D', // Soft Warm Clay
  sage:       '#A3C29B', // Soft Sage Green — natural accent anchor
  sageLight:  '#C5D9BF', // Light Sage Wash
  sageDeep:   '#86A77F', // Muted Moss Sage
  cream:      '#FAF7F2', // Warm Paper Cream
  oat:        '#F3ECE1', // Oatmeal Plaster
  linen:      '#EAE0CF', // Warm Linen Trim
  woodLight:  '#E6D4BA', // Soft Birch Floor
  wood:       '#D7BFA0', // Warm Birch Wood
  woodDark:   '#BFA282', // Muted Honey Oak
  soil:       '#AC8E76', // Soft Garden Earth
  butter:     '#EED8A8', // Soft Matte Butter Cream (replaces bright yellow)
  butterDeep: '#DFC388', // Antique Matte Honey
  wisteria:   '#CBC0D6', // Soft Desaturated Lavender-Grey
  peach:      '#F4DCC9', // Soft Warm Skin Peach
  hair:       '#6B5347', // Warm Cocoa Chestnut Hair
  apple:      '#D88B80', // Soft Matte Coral-Apple
  cat:        '#E2BA95', // Soft Warm Ginger Cream
  bear:       '#BC9578', // Cozy Oat-Cocoa Plush
  snout:      '#F3E6D8', // Soft Cream Snout
  puff:       '#F0EAE4', // Subtle Warm Mist Puff (visible on pure #FFFFFF)
  lampGlow:   '#FAE3B0'  // Gentle Warm Cream Lamp Tint
};

const Y_GROUND = 0.0;
const Y_F1 = 0.2;
const F1_WALL_H = 4.4;
const Y_F2 = 4.9;
const F2_WALL_H = 4.2;
const Y_EAVES = 9.1;
const Y_PEAK = 12.2;
const WALL_T = 0.28;

// Spacious house bounds (single source of truth for walls, colliders, minimap & routing)
const HX = 11.8;       // exterior walls at x = -11.8 and +11.8 (total width 23.6)
const DX = 4.1;        // interior dividers at x = -4.1 and +4.1
const HZ_MIN = -6.4;   // rear exterior wall
const HZ_MAX = 6.4;    // front exterior wall (total depth 12.8)
const ARCH_Z_MIN = -0.7; // wide 3.4-unit interior archways
const ARCH_Z_MAX = 2.7;
const ARCH_H = 3.1;
const DOOR_HALF_W = 1.4; // wide 2.8-unit front doorway
const BALC_X_MAX = 14.8;
const BALC_Z_MIN = -2.2;
const BALC_Z_MAX = 2.2;
const BALC_DOOR_HALF = 1.3; // wide 2.6-unit balcony doorway
const YARD_X_LIM = 15.6;
const YARD_Z_MIN = -7.5;
const YARD_Z_MAX = 12.1;
const AV_R = 0.42;     // avatar collision radius

// Spacious staircase (left-to-right x: -2.4 -> +2.4, z: -5.9 -> -3.9)
const STAIR_X_START = -2.4;
const STAIR_X_END = 2.4;
const STAIR_Z_MIN = -5.9;
const STAIR_Z_MAX = -3.9;
const STAIR_Z_MID = (STAIR_Z_MIN + STAIR_Z_MAX) / 2;
const STAIR_STEPS = 12;

const ROOMS = [
  { id: 'kitchen',  name: 'Kitchen',     floor: 1, color: '#EFE5CE', xMin: -HX,  xMax: -DX,  zMin: HZ_MIN, zMax: HZ_MAX, cx: -7.95, cz: 6.2,  walkX: -6.4, walkZ: 1.0, labelY: 0.35 },
  { id: 'hallway',  name: 'Hallway',     floor: 1, color: '#F3D8CE', xMin: -DX,  xMax:  DX,  zMin: HZ_MIN, zMax: HZ_MAX, cx:  0.0,  cz: 6.2,  walkX:  0.0, walkZ: 2.2, labelY: 0.35 },
  { id: 'living',   name: 'Living Room', floor: 1, color: '#D6E4D1', xMin:  DX,  xMax:  HX,  zMin: HZ_MIN, zMax: HZ_MAX, cx:  7.95, cz: 6.2,  walkX:  7.2, walkZ: 1.6, labelY: 0.35 },
  { id: 'bathroom', name: 'Bathroom',    floor: 2, color: '#D4E1E8', xMin: -HX,  xMax: -DX,  zMin: HZ_MIN, zMax: HZ_MAX, cx: -7.95, cz: -0.6, walkX: -7.4, walkZ: 1.2, labelY: 8.85 },
  { id: 'study',    name: 'Study',       floor: 2, color: '#E3DCEB', xMin: -DX,  xMax:  DX,  zMin: HZ_MIN, zMax: HZ_MAX, cx:  0.0,  cz: 0.4,  walkX:  0.0, walkZ: 1.2, labelY: 9.35 },
  { id: 'bedroom',  name: 'Bedroom',     floor: 2, color: '#F3D3C9', xMin:  DX,  xMax:  HX,  zMin: HZ_MIN, zMax: HZ_MAX, cx:  7.95, cz: -0.6, walkX:  6.4, walkZ: 1.2, labelY: 8.85 },
  { id: 'balcony',  name: 'Balcony',     floor: 2, color: '#EFE9CF', xMin:  HX,  xMax: BALC_X_MAX, zMin: BALC_Z_MIN, zMax: BALC_Z_MAX, cx: 13.3, cz: 0.0, walkX: 13.0, walkZ: 0.4, labelY: 8.15 },
  { id: 'garden',   name: 'Garden',      floor: 0, color: '#CFE0CB', xMin: -17.8, xMax: 17.8, zMin: -9.0, zMax: 13.8, cx:  0.0, cz: 11.4, walkX: -1.4, walkZ: 8.8, labelY: 0.85 }
];

// 34 exact teleport anchor spots mapped cleanly to the spacious rooms & furniture
const ANCHORS = [
  // Kitchen (F1)
  { id: 'k_fridge',       room: 'kitchen',  floor: 1, prep: 'in',          targetName: 'the Fridge',        label: 'in the Fridge',              x: -10.25, y: Y_F1 + 1.08,     z: -1.9,  insideFridge: true },
  { id: 'k_table',        room: 'kitchen',  floor: 1, prep: 'on',          targetName: 'the Dining Table',  label: 'on the Dining Table',        x: -7.4,   y: Y_F1 + 1.25,     z:  2.3 },
  { id: 'k_under_table',  room: 'kitchen',  floor: 1, prep: 'under',       targetName: 'the Dining Table',  label: 'under the Dining Table',     x: -7.4,   y: Y_F1,            z:  3.15 },
  { id: 'k_counter',      room: 'kitchen',  floor: 1, prep: 'on',          targetName: 'the Counter',       label: 'on the Counter',             x: -9.2,   y: Y_F1 + 1.32,     z: -5.55 },
  { id: 'k_floor',        room: 'kitchen',  floor: 1, prep: 'next to',     targetName: 'the Fridge',        label: 'next to the Fridge',         x: -8.7,   y: Y_F1,            z: -1.9 },
  // Hallway (F1)
  { id: 'h_rug',          room: 'hallway',  floor: 1, prep: 'on',          targetName: 'the Hall Rug',      label: 'on the Hall Rug',            x:  0.0,   y: Y_F1 + 0.03,     z:  1.8 },
  { id: 'h_under_stairs', room: 'hallway',  floor: 1, prep: 'under',       targetName: 'the Stairs',        label: 'under the Stairs',           x:  1.5,   y: Y_F1,            z: -4.4 },
  { id: 'h_bench',        room: 'hallway',  floor: 1, prep: 'on',          targetName: 'the Shoe Bench',    label: 'on the Shoe Bench',          x: -2.75,  y: Y_F1 + 0.65,     z:  4.1 },
  { id: 'h_door',         room: 'hallway',  floor: 1, prep: 'in front of', targetName: 'the Front Door',    label: 'in front of the Front Door', x:  0.0,   y: Y_F1 + 0.03,     z:  5.0 },
  // Living Room (F1)
  { id: 'l_sofa',         room: 'living',   floor: 1, prep: 'on',          targetName: 'the Sofa',          label: 'on the Sofa',                x:  7.8,   y: Y_F1 + 0.75,     z: -4.45 },
  { id: 'l_coffee',       room: 'living',   floor: 1, prep: 'on',          targetName: 'the Coffee Table',  label: 'on the Coffee Table',        x:  7.8,   y: Y_F1 + 0.60,     z: -1.3 },
  { id: 'l_under_coffee', room: 'living',   floor: 1, prep: 'under',       targetName: 'the Coffee Table',  label: 'under the Coffee Table',     x:  7.8,   y: Y_F1 + 0.03,     z: -0.7 },
  { id: 'l_armchair',     room: 'living',   floor: 1, prep: 'on',          targetName: 'the Armchair',      label: 'on the Armchair',            x:  5.5,   y: Y_F1 + 0.68,     z:  1.9 },
  { id: 'l_rug',          room: 'living',   floor: 1, prep: 'in front of', targetName: 'the Sofa',          label: 'in front of the Sofa',       x:  7.8,   y: Y_F1 + 0.03,     z:  0.7 },
  { id: 'l_tv_stand',     room: 'living',   floor: 1, prep: 'next to',     targetName: 'the TV',            label: 'next to the TV',             x: 10.9,   y: Y_F1 + 0.76,     z:  1.65 },
  // Bathroom (F2)
  { id: 'ba_tub',         room: 'bathroom', floor: 2, prep: 'in',          targetName: 'the Bathtub',       label: 'in the Bathtub',             x: -8.9,   y: Y_F2 + 0.72,     z: -4.8 },
  { id: 'ba_sink',        room: 'bathroom', floor: 2, prep: 'on',          targetName: 'the Sink Counter',  label: 'on the Sink Counter',        x: -10.8,  y: Y_F2 + 1.35,     z: -0.6 },
  { id: 'ba_mat',         room: 'bathroom', floor: 2, prep: 'on',          targetName: 'the Bath Mat',      label: 'on the Bath Mat',            x: -8.9,   y: Y_F2 + 0.03,     z: -2.5 },
  { id: 'ba_next_toilet', room: 'bathroom', floor: 2, prep: 'next to',     targetName: 'the Toilet',        label: 'next to the Toilet',         x: -5.4,   y: Y_F2,            z: -3.2 },
  // Study (F2)
  { id: 's_desk',         room: 'study',    floor: 2, prep: 'on',          targetName: 'the Study Desk',    label: 'on the Study Desk',          x: -1.6,   y: Y_F2 + 1.35,     z: -2.1 },
  { id: 's_under_desk',   room: 'study',    floor: 2, prep: 'under',       targetName: 'the Study Desk',    label: 'under the Study Desk',       x: -1.6,   y: Y_F2,            z: -1.4 },
  { id: 's_beanbag',      room: 'study',    floor: 2, prep: 'on',          targetName: 'the Beanbag',       label: 'on the Beanbag',             x:  2.0,   y: Y_F2 + 0.55,     z:  3.5 },
  { id: 's_rug',          room: 'study',    floor: 2, prep: 'on',          targetName: 'the Play Rug',      label: 'on the Play Rug',            x:  0.0,   y: Y_F2 + 0.03,     z:  1.5 },
  { id: 's_landing',      room: 'study',    floor: 2, prep: 'at',          targetName: 'the Top of Stairs', label: 'at the Top of Stairs',       x:  3.15,  y: Y_F2,            z: -4.85 },
  // Bedroom (F2)
  { id: 'be_bed',         room: 'bedroom',  floor: 2, prep: 'on',          targetName: 'the Bed',           label: 'on the Bed',                 x:  8.95,  y: Y_F2 + 1.02,     z: -3.8 },
  { id: 'be_under_bed',   room: 'bedroom',  floor: 2, prep: 'under',       targetName: 'the Bed',           label: 'under the Bed',              x:  8.95,  y: Y_F2,            z: -2.25 },
  { id: 'be_nightstand',  room: 'bedroom',  floor: 2, prep: 'on',          targetName: 'the Nightstand',    label: 'on the Nightstand',          x:  6.65,  y: Y_F2 + 1.00,     z: -5.25 },
  { id: 'be_toybox',      room: 'bedroom',  floor: 2, prep: 'on',          targetName: 'the Toy Box',       label: 'on the Toy Box',             x:  7.9,   y: Y_F2 + 0.85,     z:  3.6 },
  { id: 'be_rug',         room: 'bedroom',  floor: 2, prep: 'next to',     targetName: 'the Bed',           label: 'next to the Bed',            x:  6.6,   y: Y_F2 + 0.03,     z: -1.6 },
  // Balcony (F2)
  { id: 'bl_floor',       room: 'balcony',  floor: 2, prep: 'on',          targetName: 'the Balcony',       label: 'on the Balcony',             x: 13.1,   y: Y_F2,            z:  0.5 },
  // Garden (F0)
  { id: 'g_grass',        room: 'garden',   floor: 0, prep: 'in front of', targetName: 'the House',         label: 'in front of the House',      x:  1.6,   y: Y_GROUND,        z:  9.2 },
  { id: 'g_tree',         room: 'garden',   floor: 0, prep: 'under',       targetName: 'the Apple Tree',    label: 'under the Apple Tree',       x: -13.1,  y: Y_GROUND,        z:  3.8 },
  { id: 'g_bench',        room: 'garden',   floor: 0, prep: 'on',          targetName: 'the Garden Bench',  label: 'on the Garden Bench',        x: -8.8,   y: Y_GROUND + 0.62, z:  9.5 },
  { id: 'g_mailbox',      room: 'garden',   floor: 0, prep: 'next to',     targetName: 'the Mailbox',       label: 'next to the Mailbox',        x:  4.4,   y: Y_GROUND,        z: 10.2 }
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

const ROOM_MAP = new Map(ROOMS.map(r => [r.id, r]));
const ANCHOR_MAP = new Map(ANCHORS.map(a => [a.id, a]));
const ITEM_MAP = new Map();

const getRoomById = id => ROOM_MAP.get(id) || ROOMS[1];
const getAnchorById = id => ANCHOR_MAP.get(id) || ANCHORS[0];
const getItemById = id => ITEM_MAP.get(id) || null;

function getRoomAt(x, y, z) {
  if (y < 2.4) {
    if (z > HZ_MAX || x < -HX || x > HX || z < HZ_MIN) return 'garden';
    if (x < -DX) return 'kitchen';
    if (x > DX) return 'living';
    return 'hallway';
  }
  if (x > HX) return 'balcony';
  if (x < -DX) return 'bathroom';
  if (x > DX) return 'bedroom';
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
  nearbyPill: document.getElementById('nearby-pill'),
  quizStreak: document.getElementById('quiz-streak'),
  btnQuiz: document.getElementById('btn-quiz'),
  quizIcon: document.getElementById('quiz-icon'),
  quizBtnText: document.getElementById('quiz-btn-text'),
  quizChoices: document.getElementById('quiz-choices'),
  tpBannerText: document.getElementById('tp-banner-text'),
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
  else if (el === dom.quizIcon) dom.quizIcon = next;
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

function playTone(freq, endFreq, dur, type = 'sine', vol = 0.10) {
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

const sfxClick = () => playTone(460, 340, 0.09, 'triangle', 0.07);
const sfxTeleport = () => {
  playTone(320, 720, 0.18, 'triangle', 0.10);
  setTimeout(() => playTone(520, 920, 0.16, 'sine', 0.08), 90);
};
const sfxReset = () => {
  playTone(523, 523, 0.1, 'sine', 0.08);
  setTimeout(() => playTone(659, 659, 0.1, 'sine', 0.08), 80);
  setTimeout(() => playTone(784, 784, 0.18, 'sine', 0.09), 160);
};
const sfxSuccess = () => {
  playTone(523, 523, 0.09, 'triangle', 0.09);
  setTimeout(() => playTone(659, 659, 0.09, 'triangle', 0.09), 75);
  setTimeout(() => playTone(784, 784, 0.11, 'triangle', 0.09), 150);
  setTimeout(() => playTone(1046, 1046, 0.22, 'sine', 0.10), 230);
};
const sfxTryAgain = () => {
  playTone(290, 235, 0.16, 'triangle', 0.08);
};
const sfxPickup = () => playTone(380, 560, 0.09, 'sine', 0.08);
const sfxDrop = () => playTone(520, 360, 0.09, 'triangle', 0.08);

// ============================================================================
// 4. THREE.JS BOOT & EDITORIAL WATERCOLOR / ORGANIC OUTLINE SHADER SYSTEM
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
// No harsh realistic cast drop shadows — editorial clip art uses soft tucked shading
renderer.shadowMap.enabled = false;
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
dom.wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(PAL.bg);

const camera = new THREE.PerspectiveCamera(33, window.innerWidth / window.innerHeight, 0.2, 220);
// Framed cleanly on pure white (#FFFFFF) with generous margin around the expanded house
const DEFAULT_CAM_POS = new THREE.Vector3(-5.0, 23.8, 54.0);
const DEFAULT_CAM_TGT = new THREE.Vector3(-1.0, 5.2, 1.4);
camera.position.copy(DEFAULT_CAM_POS);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(DEFAULT_CAM_TGT);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.maxPolarAngle = Math.PI * 0.48;
controls.minDistance = 8.0;
controls.maxDistance = 84.0;
controls.update();

// Deterministic pseudo-random helper for organic hand-drawn procedural art
function makeRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvasTex(w, h, drawFn, rx = 1, ry = 1, isData = false) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = isData ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return t;
}

// Helper for slightly organic hand-drawn Canvas2D strokes with round caps
function drawWobblyLine(ctx, x1, y1, x2, y2, rng, amp = 1.4, steps = 6) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const bx = x1 + (x2 - x1) * t;
    const by = y1 + (y2 - y1) * t;
    const nx = -(y2 - y1);
    const ny = x2 - x1;
    const len = Math.hypot(nx, ny) || 1;
    const fade = i === steps ? 0 : Math.sin(t * Math.PI);
    const off = (rng() - 0.5) * 2 * amp * fade;
    ctx.lineTo(bx + (nx / len) * off, by + (ny / len) * off);
  }
  ctx.stroke();
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

// Seamless mottled watercolor wash mask (linear data texture)
const texWatercolorWash = makeCanvasTex(512, 512, (ctx, w, h) => {
  const rng = makeRng(4201);
  ctx.fillStyle = '#efefef';
  ctx.fillRect(0, 0, w, h);
  // Tileable soft radial pigment blooms
  for (let i = 0; i < 64; i++) {
    const cx = rng() * w;
    const cy = rng() * h;
    const rad = 42 + rng() * 96;
    const bright = rng() > 0.46;
    const val = bright ? 255 : 210 + Math.floor(rng() * 18);
    const alpha = 0.08 + rng() * 0.11;
    for (let ox = -w; ox <= w; ox += w) {
      for (let oy = -h; oy <= h; oy += h) {
        const g = ctx.createRadialGradient(cx + ox, cy + oy, rad * 0.08, cx + ox, cy + oy, rad);
        g.addColorStop(0, `rgba(${val},${val},${val},${alpha})`);
        g.addColorStop(0.72, `rgba(${bright ? 245 : 198},${bright ? 245 : 198},${bright ? 245 : 198},${alpha * 0.55})`);
        g.addColorStop(1, `rgba(${val},${val},${val},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}, 1, 1, true);

// Seamless colored-pencil & matte cold-press paper grain mask (linear data texture)
const texPencilGrain = makeCanvasTex(256, 256, (ctx, w, h) => {
  const rng = makeRng(7719);
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(0, 0, w, h);
  // Fine cold-press paper tooth specks
  for (let i = 0; i < 2400; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 0.7 + rng() * 1.4;
    const v = rng() > 0.5 ? 255 : 216 + Math.floor(rng() * 16);
    ctx.fillStyle = `rgba(${v},${v},${v},${0.16 + rng() * 0.14})`;
    ctx.fillRect(x, y, r, r);
  }
  // Light diagonal colored-pencil strokes (tileable wrap)
  ctx.lineCap = 'round';
  for (let i = 0; i < 260; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const len = 10 + rng() * 22;
    const ang = -0.62 + (rng() - 0.5) * 0.18;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    const v = rng() > 0.35 ? 210 : 252;
    ctx.strokeStyle = `rgba(${v},${v},${v},${0.13 + rng() * 0.12})`;
    ctx.lineWidth = 0.9 + rng() * 0.9;
    for (let ox = -w; ox <= w; ox += w) {
      for (let oy = -h; oy <= h; oy += h) {
        ctx.beginPath();
        ctx.moveTo(x + ox, y + oy);
        ctx.lineTo(x + ox + dx, y + oy + dy);
        ctx.stroke();
      }
    }
  }
}, 1, 1, true);

// Ultra-soft feather-edged radial contact shadow texture (Warm Cocoa wash, no harsh drop shadows)
const texSoftContact = makeCanvasTex(128, 128, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
  g.addColorStop(0.0, 'rgba(89, 70, 60, 0.22)');
  g.addColorStop(0.55, 'rgba(89, 70, 60, 0.10)');
  g.addColorStop(1.0, 'rgba(89, 70, 60, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}, 1, 1, false);
texSoftContact.wrapS = texSoftContact.wrapT = THREE.ClampToEdgeWrapping;

// Shared mood uniforms updated in O(1) when switching Sunny / Golden / Cozy
const sharedUniforms = {
  uLightDir:   { value: new THREE.Vector3(0.45, 0.85, 0.65).normalize() },
  uLightColor: { value: new THREE.Color('#FFFFFF') },
  uShadeColor: { value: new THREE.Color('#8E786C') },
  uAmbient:    { value: 0.90 },
  uLampTint:   { value: new THREE.Color('#FAE3B0') },
  uLampAmount: { value: 0.0 },
  uWashTex:    { value: texWatercolorWash },
  uGrainTex:   { value: texPencilGrain }
};

const EDITORIAL_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 wp = vec4(position, 1.0);
    vec3 wn = normal;
    #ifdef USE_INSTANCING
      wp = instanceMatrix * wp;
      wn = mat3(instanceMatrix) * wn;
    #endif
    wp = modelMatrix * wp;
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * wn);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const EDITORIAL_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uLightDir;
  uniform vec3 uLightColor;
  uniform vec3 uShadeColor;
  uniform float uAmbient;
  uniform vec3 uLampTint;
  uniform float uLampAmount;
  uniform float uOpacity;
  uniform float uUseMap;
  uniform float uWashStrength;
  uniform float uGrainStrength;
  uniform float uGlowStrength;
  uniform sampler2D uMap;
  uniform sampler2D uWashTex;
  uniform sampler2D uGrainTex;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(cameraPosition - vWorldPos);

    vec3 base = uColor;
    float alpha = uOpacity;
    if (uUseMap > 0.5) {
      vec4 texel = texture2D(uMap, vUv);
      base *= texel.rgb;
      alpha *= texel.a;
    }
    if (alpha < 0.02) discard;

    // Triplanar world-space watercolor mottling & colored-pencil paper tooth
    vec3 bw = pow(abs(N), vec3(4.0));
    bw /= (bw.x + bw.y + bw.z + 0.0001);
    float wash = texture2D(uWashTex, vWorldPos.zy * 0.13).r * bw.x
               + texture2D(uWashTex, vWorldPos.xz * 0.13).r * bw.y
               + texture2D(uWashTex, vWorldPos.xy * 0.13).r * bw.z;
    float grain = texture2D(uGrainTex, vWorldPos.zy * 0.36).r * bw.x
                + texture2D(uGrainTex, vWorldPos.xz * 0.36).r * bw.y
                + texture2D(uGrainTex, vWorldPos.xy * 0.36).r * bw.z;

    // Low-contrast soft matte wrapped illumination (no hard cel-shading or gloss)
    float ndl = dot(N, normalize(uLightDir)) * 0.5 + 0.5;
    float lit = mix(uAmbient, 1.03, smoothstep(0.10, 0.90, ndl));

    // Gentle shading tucked along lower faces & subtle dried watercolor edge pooling
    float downShade = smoothstep(0.20, -0.82, N.y) * 0.13;
    float rimPool = pow(1.0 - max(dot(N, V), 0.0), 2.6) * 0.09;
    float shadeMix = clamp(downShade + rimPool, 0.0, 0.24);

    vec3 col = base * mix(vec3(1.0), uLightColor, 0.85) * lit;
    col = mix(col, base * uShadeColor * 1.12, shadeMix);

    // Subtle organic watercolor mottling and paper grain
    float texMod = mix(1.0, 0.86 + wash * 0.24, uWashStrength)
                 * mix(1.0, 0.90 + grain * 0.16, uGrainStrength);
    col *= texMod;

    // Optional cozy warm glow for lamp shades & evening windows
    if (uGlowStrength > 0.001) {
      col = mix(col, uLampTint, clamp(uGlowStrength * (0.28 + uLampAmount * 0.62), 0.0, 0.85));
    }

    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

// Organic hand-drawn Warm Cocoa (#59463C) inverted-hull silhouette outline shader
const outlineUniforms = {
  uInkColor:  { value: new THREE.Color(PAL.ink) },
  uThickness: { value: 0.0019 }, // crisp medium-thin hand-drawn stroke
  uMinThick:  { value: 0.016 },
  uMaxThick:  { value: 0.082 },
  uOpacity:   { value: 0.94 }
};

const OUTLINE_VERT = /* glsl */ `
  uniform float uThickness;
  uniform float uMinThick;
  uniform float uMaxThick;
  attribute float aThickScale;
  void main() {
    vec3 pos = position;
    vec3 nrm = normalize(normal);
    vec4 wp = vec4(pos, 1.0);
    vec3 wn = nrm;
    float objScale = length(modelMatrix[0].xyz);
    #ifdef USE_INSTANCING
      wp = instanceMatrix * wp;
      wn = normalize(mat3(instanceMatrix) * wn);
      objScale *= length(instanceMatrix[0].xyz);
    #endif
    wp = modelMatrix * wp;
    wn = normalize(mat3(modelMatrix) * wn);

    float dist = distance(cameraPosition, wp.xyz);
    // Medium-thin line weight kept visually consistent across zoom levels
    float worldThick = clamp(dist * uThickness, uMinThick, uMaxThick);

    // Subtle organic brush-pen wobble along object coordinates
    float w1 = sin(pos.x * 8.7 + pos.y * 6.3 + pos.z * 5.1);
    float w2 = cos(pos.x * 4.9 - pos.y * 10.1 + pos.z * 7.7);
    float wobble = 0.84 + 0.24 * (0.55 * w1 + 0.45 * w2);

    // Scale compensation keeps outlines uniform even on squished cushions/rugs
    float invAvgScale = 1.0 / max(objScale, 0.2);
    vec3 scaledN = normalize(normal);
    vec3 localOff = scaledN * (worldThick * wobble * invAvgScale * max(aThickScale, 0.0));
    vec4 outPos = vec4(pos + localOff, 1.0);
    #ifdef USE_INSTANCING
      outPos = instanceMatrix * outPos;
    #endif
    outPos = modelMatrix * outPos;
    gl_Position = projectionMatrix * viewMatrix * outPos;
  }
`;

const OUTLINE_FRAG = /* glsl */ `
  uniform vec3 uInkColor;
  uniform float uOpacity;
  void main() {
    gl_FragColor = vec4(uInkColor, uOpacity);
    #include <colorspace_fragment>
  }
`;

const outlineMat = new THREE.ShaderMaterial({
  uniforms: outlineUniforms,
  vertexShader: OUTLINE_VERT,
  fragmentShader: OUTLINE_FRAG,
  side: THREE.BackSide,
  depthWrite: true,
  transparent: false
});

const outlineMatSoft = new THREE.ShaderMaterial({
  uniforms: {
    uInkColor: { value: new THREE.Color(PAL.inkSoft) },
    uThickness: outlineUniforms.uThickness,
    uMinThick: outlineUniforms.uMinThick,
    uMaxThick: outlineUniforms.uMaxThick,
    uOpacity: { value: 0.65 }
  },
  vertexShader: OUTLINE_VERT,
  fragmentShader: OUTLINE_FRAG,
  side: THREE.BackSide,
  transparent: true,
  depthWrite: false
});

const matCache = new Map();
function editorialMat(color, opts = null) {
  if (!opts) {
    let cached = matCache.get(color);
    if (!cached) {
      cached = createEditorialMat(color, {});
      matCache.set(color, cached);
    }
    return cached;
  }
  return createEditorialMat(color, opts);
}

function createEditorialMat(color, opts) {
  const hasMap = Boolean(opts.map);
  const transparent = Boolean(opts.transparent) || (opts.opacity !== undefined && opts.opacity < 1);
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor:         { value: new THREE.Color(color) },
      uLightDir:      sharedUniforms.uLightDir,
      uLightColor:    sharedUniforms.uLightColor,
      uShadeColor:    sharedUniforms.uShadeColor,
      uAmbient:       sharedUniforms.uAmbient,
      uLampTint:      sharedUniforms.uLampTint,
      uLampAmount:    sharedUniforms.uLampAmount,
      uOpacity:       { value: opts.opacity !== undefined ? opts.opacity : 1.0 },
      uUseMap:        { value: hasMap ? 1.0 : 0.0 },
      uMap:           { value: opts.map || texWatercolorWash },
      uWashStrength:  { value: opts.washStrength !== undefined ? opts.washStrength : 0.78 },
      uGrainStrength: { value: opts.grainStrength !== undefined ? opts.grainStrength : 0.65 },
      uGlowStrength:  { value: opts.glowStrength !== undefined ? opts.glowStrength : 0.0 },
      uWashTex:       sharedUniforms.uWashTex,
      uGrainTex:      sharedUniforms.uGrainTex
    },
    vertexShader: EDITORIAL_VERT,
    fragmentShader: EDITORIAL_FRAG,
    transparent,
    depthWrite: opts.depthWrite !== undefined ? opts.depthWrite : !transparent,
    side: opts.side !== undefined ? opts.side : THREE.FrontSide
  });
}

// Smooth averaged-normal geometry builder for crack-free inverted-hull outlines
const outlineGeoCache = new WeakMap();
function buildOutlineGeo(srcGeo, thickScale = 1.0) {
  const key = srcGeo;
  const cached = outlineGeoCache.get(key);
  if (cached && Math.abs(cached._thickScale - thickScale) < 0.001) return cached;

  const posAttr = srcGeo.attributes.position;
  const nrmAttr = srcGeo.attributes.normal;
  const count = posAttr.count;

  // Average normals for vertices sharing the same 3D corner position
  const accum = new Map();
  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const k = `${Math.round(x * 500)},${Math.round(y * 500)},${Math.round(z * 500)}`;
    let entry = accum.get(k);
    if (!entry) {
      entry = [0, 0, 0];
      accum.set(k, entry);
    }
    entry[0] += nrmAttr.getX(i);
    entry[1] += nrmAttr.getY(i);
    entry[2] += nrmAttr.getZ(i);
  }

  const smoothNormals = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const k = `${Math.round(posAttr.getX(i) * 500)},${Math.round(posAttr.getY(i) * 500)},${Math.round(posAttr.getZ(i) * 500)}`;
    const e = accum.get(k);
    const len = Math.hypot(e[0], e[1], e[2]) || 1;
    smoothNormals[i * 3]     = e[0] / len;
    smoothNormals[i * 3 + 1] = e[1] / len;
    smoothNormals[i * 3 + 2] = e[2] / len;
    scales[i] = thickScale;
  }

  const outGeo = new THREE.BufferGeometry();
  outGeo.setAttribute('position', posAttr);
  outGeo.setAttribute('normal', new THREE.BufferAttribute(smoothNormals, 3));
  outGeo.setAttribute('aThickScale', new THREE.BufferAttribute(scales, 1));
  if (srcGeo.index) outGeo.setIndex(srcGeo.index);
  outGeo._thickScale = thickScale;
  if (thickScale === 1.0) outlineGeoCache.set(key, outGeo);
  return outGeo;
}

function addOutline(mesh, scaleOrSoft = 1.0, soft = false) {
  const scale = typeof scaleOrSoft === 'number' ? scaleOrSoft : 1.0;
  const oGeo = buildOutlineGeo(mesh.geometry, scale);
  const hull = new THREE.Mesh(oGeo, soft ? outlineMatSoft : outlineMat);
  hull.raycast = () => {};
  hull.name = 'outline';
  mesh.add(hull);
  return hull;
}

function addSoftContactShadow(x, y, z, rx, rz, parent, opacity = 0.72) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(rx * 2, rz * 2),
    new THREE.MeshBasicMaterial({
      map: texSoftContact,
      transparent: true,
      opacity,
      depthWrite: false
    })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y + 0.015, z);
  m.raycast = () => {};
  if (parent) parent.add(m);
  return m;
}

// Softened rounded box builder (every everyday object has rounded cozy corners!)
function makeBox(w, h, d, color, x, y, z, parent, outline = true, matOpts = null, radius = null, segs = 1) {
  const minDim = Math.min(w, h, d);
  const r = radius !== null ? Math.min(radius, minDim * 0.45) : Math.min(0.08, minDim * 0.24);
  const geo = new RoundedBoxGeometry(w, h, d, segs, r);
  const mesh = new THREE.Mesh(geo, editorialMat(color, matOpts));
  mesh.position.set(x, y, z);
  if (outline) addOutline(mesh, typeof outline === 'number' ? outline : 0.92);
  if (parent) parent.add(mesh);
  return mesh;
}

// ============================================================================
// 5. HAND-DRAWN EDITORIAL PROCEDURAL TEXTURES (ALL IN WARM COCOA #59463C)
// ============================================================================
const texKitchenTile = makeCanvasTex(256, 256, (ctx, w, h) => {
  const rng = makeRng(101);
  ctx.fillStyle = PAL.cream;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = (i + j) % 2 === 0 ? '#FAF6EE' : '#C6DABF';
      drawRoundedRectPath(ctx, i * 64 + 2, j * 64 + 2, 60, 60, 8);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(89, 70, 60, 0.22)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = 0; i <= 4; i++) {
    drawWobblyLine(ctx, i * 64, 0, i * 64, h, rng, 0.8, 8);
    drawWobblyLine(ctx, 0, i * 64, w, i * 64, rng, 0.8, 8);
  }
}, 2, 3);

const texBathTile = makeCanvasTex(256, 256, (ctx, w, h) => {
  const rng = makeRng(202);
  ctx.fillStyle = PAL.cream;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = (i + j) % 2 === 0 ? '#FAF8F5' : '#CFDEE6';
      drawRoundedRectPath(ctx, i * 64 + 2, j * 64 + 2, 60, 60, 9);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(89, 70, 60, 0.20)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let i = 0; i <= 4; i++) {
    drawWobblyLine(ctx, i * 64, 0, i * 64, h, rng, 0.7, 8);
    drawWobblyLine(ctx, 0, i * 64, w, i * 64, rng, 0.7, 8);
  }
}, 2, 3);

const texWood = makeCanvasTex(256, 256, (ctx, w, h) => {
  const rng = makeRng(303);
  ctx.fillStyle = '#E8D8C2';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#EADBC6' : '#E0CCA8';
    ctx.fillRect(0, i * 32, w, 32);
    // Gentle organic wood grain wisps
    ctx.strokeStyle = 'rgba(89, 70, 60, 0.08)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    drawWobblyLine(ctx, 4, i * 32 + 12 + rng() * 8, w - 4, i * 32 + 12 + rng() * 8, rng, 1.8, 6);
    // Soft hand-drawn plank divider
    ctx.strokeStyle = 'rgba(89, 70, 60, 0.22)';
    ctx.lineWidth = 2.0;
    drawWobblyLine(ctx, 0, i * 32, w, i * 32, rng, 0.7, 8);
  }
}, 2, 2);

const texShingles = makeCanvasTex(512, 512, (ctx, w, h) => {
  const rng = makeRng(404);
  ctx.fillStyle = '#DDA695';
  ctx.fillRect(0, 0, w, h);
  const cols = 6;
  const rows = 10;
  const cw = w / cols;
  const rh = h / rows;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let r = -1; r < rows + 1; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c < cols + 1; c++) {
      const cx = c * cw + off;
      const cy = r * rh;
      const shade = rng();
      ctx.fillStyle = shade < 0.33 ? '#E6B4A4' : (shade < 0.66 ? '#DFA493' : '#D59886');
      ctx.beginPath();
      ctx.moveTo(cx, cy - 2);
      ctx.lineTo(cx, cy + rh * 0.48);
      ctx.quadraticCurveTo(cx + cw * 0.5, cy + rh * 1.18, cx + cw, cy + rh * 0.48);
      ctx.lineTo(cx + cw, cy - 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(89, 70, 60, 0.72)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx + 1, cy + rh * 0.46);
      ctx.quadraticCurveTo(cx + cw * 0.5 + (rng() - 0.5) * 3, cy + rh * 1.15, cx + cw - 1, cy + rh * 0.46);
      ctx.stroke();
    }
  }
}, 3.6, 1.8);

const texLawn = makeCanvasTex(512, 512, (ctx, w, h) => {
  const rng = makeRng(505);
  ctx.fillStyle = '#AAC7A2';
  ctx.fillRect(0, 0, w, h);
  // Soft botanical watercolor tufts
  for (let i = 0; i < 65; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const rad = 18 + rng() * 34;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(197, 217, 191, 0.36)' : 'rgba(134, 167, 127, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x, y, rad, rad * 0.72, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tiny delicate upward-curving botanical grass tufts in soft moss sage
  ctx.strokeStyle = 'rgba(116, 146, 108, 0.42)';
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  for (let i = 0; i < 44; i++) {
    const x = 20 + rng() * (w - 40);
    const y = 20 + rng() * (h - 40);
    ctx.beginPath();
    ctx.moveTo(x - 4, y);
    ctx.quadraticCurveTo(x - 5, y - 5, x - 3, y - 9);
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 1, y - 7, x + 2, y - 12);
    ctx.moveTo(x + 4, y);
    ctx.quadraticCurveTo(x + 6, y - 5, x + 5, y - 8);
    ctx.stroke();
  }
}, 2, 1.4);

const texFootball = makeCanvasTex(256, 128, (ctx, w, h) => {
  ctx.fillStyle = PAL.cream;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = PAL.ink;
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  [[42, 36], [128, 32], [214, 36], [85, 92], [171, 92], [128, 64]].forEach(([px, py]) => {
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k * 2 * Math.PI / 5) - Math.PI / 2;
      const xx = px + Math.cos(a) * 16;
      const yy = py + Math.sin(a) * 16;
      if (k === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });
});

const texPainting = makeCanvasTex(256, 192, (ctx, w, h) => {
  ctx.fillStyle = PAL.cream;
  ctx.fillRect(0, 0, w, h);
  // Inner pastel spot illustration inside a cream mat border
  ctx.save();
  drawRoundedRectPath(ctx, 18, 18, w - 36, h - 36, 12);
  ctx.clip();
  ctx.fillStyle = PAL.bluePale;
  ctx.fillRect(18, 18, w - 36, h - 36);
  ctx.fillStyle = PAL.butter;
  ctx.beginPath(); ctx.arc(182, 60, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PAL.sageLight;
  ctx.beginPath(); ctx.arc(82, 184, 96, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PAL.sage;
  ctx.beginPath(); ctx.arc(196, 192, 86, 0, Math.PI * 2); ctx.fill();
  // Soft cocoa hand-drawn contour on hills
  ctx.strokeStyle = 'rgba(89, 70, 60, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(82, 184, 96, Math.PI * 1.15, Math.PI * 1.9); ctx.stroke();
  ctx.beginPath(); ctx.arc(196, 192, 86, Math.PI * 1.1, Math.PI * 1.75); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 4;
  drawRoundedRectPath(ctx, 18, 18, w - 36, h - 36, 12);
  ctx.stroke();
});

const texTV = makeCanvasTex(256, 160, (ctx, w, h) => {
  ctx.fillStyle = PAL.bluePale;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = PAL.butter;
  ctx.beginPath(); ctx.arc(194, 42, 20, 0, Math.PI * 2); ctx.fill();
  // Fluffy soft cream cloud
  ctx.fillStyle = PAL.cream;
  [[66, 48, 18], [84, 42, 22], [104, 48, 16]].forEach(([x, y, r]) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = PAL.sage;
  ctx.beginPath(); ctx.arc(64, 168, 92, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PAL.blue;
  ctx.beginPath(); ctx.ellipse(166, 134, 46, 15, 0, 0, Math.PI * 2); ctx.fill();
});

const texPoster = makeCanvasTex(256, 192, (ctx, w, h) => {
  ctx.fillStyle = PAL.cream;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  drawRoundedRectPath(ctx, 12, 12, w - 24, h - 24, 16);
  ctx.stroke();
  ctx.font = '700 44px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = PAL.blushDeep;
  ctx.fillText('A B C', w / 2, 82);
  ctx.font = '700 34px Fredoka, Nunito, sans-serif';
  ctx.fillStyle = PAL.blue;
  ctx.fillText('1  2  3', w / 2, 136);
  // Tiny sage dot accents
  ctx.fillStyle = PAL.sage;
  ctx.beginPath(); ctx.arc(46, 46, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(w - 46, h - 46, 6, 0, Math.PI * 2); ctx.fill();
});

const texClockFace = makeCanvasTex(128, 128, (ctx, w, h) => {
  ctx.fillStyle = PAL.cream;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = PAL.ink;
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r1 = i % 3 === 0 ? 40 : 45;
    const r2 = 50;
    ctx.lineWidth = i % 3 === 0 ? 4.5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * r1, 64 + Math.sin(a) * r1);
    ctx.lineTo(64 + Math.cos(a) * r2, 64 + Math.sin(a) * r2);
    ctx.stroke();
  }
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(64, 34); ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(86, 68); ctx.stroke();
  ctx.fillStyle = PAL.blushDeep;
  ctx.beginPath(); ctx.arc(64, 64, 5.5, 0, Math.PI * 2); ctx.fill();
});

const texWindow = makeCanvasTex(192, 128, (ctx, w, h) => {
  ctx.fillStyle = '#CFE0E8';
  ctx.fillRect(0, 0, w, h);
  // Subtle cream diagonal editorial window hatch (matte, NOT glossy reflection)
  ctx.strokeStyle = 'rgba(250, 247, 242, 0.80)';
  ctx.lineCap = 'round';
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(30, 88); ctx.lineTo(68, 36); ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(56, 94); ctx.lineTo(86, 52); ctx.stroke();
  // Soft rounded cream muntins & cocoa inner frame
  ctx.strokeStyle = PAL.cream;
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 6;
  drawRoundedRectPath(ctx, 3, 3, w - 6, h - 6, 8);
  ctx.stroke();
});

const texHallRug = makeCanvasTex(192, 384, (ctx, w, h) => {
  ctx.fillStyle = PAL.blush;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = PAL.cream;
  ctx.lineWidth = 6;
  ctx.setLineDash([12, 10]);
  ctx.lineCap = 'round';
  drawRoundedRectPath(ctx, 18, 22, w - 36, h - 44, 16);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(89, 70, 60, 0.25)';
  ctx.lineWidth = 3;
  drawRoundedRectPath(ctx, 6, 6, w - 12, h - 12, 18);
  ctx.stroke();
});

const texLivingRug = makeCanvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = PAL.bluePale;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = PAL.cream;
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(w / 2, h / 2, 96, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(89, 70, 60, 0.24)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.arc(w / 2, h / 2, 114, 0, Math.PI * 2); ctx.stroke();
});

const texStudyRug = makeCanvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = PAL.butter;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = PAL.cream;
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.arc(w / 2, h / 2, 86, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(89, 70, 60, 0.20)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(w / 2, h / 2, 48, 0, Math.PI * 2); ctx.stroke();
});

// Minimalist chibi face texture (dot eyes, tiny gentle smile, soft rose cheek blush)
function makeFaceTex({ smile = true, eyeSize = 9.5, blushR = 16, eyeSpread = 34, eyeY = 62, smileY = 82 } = {}) {
  return makeCanvasTex(160, 140, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    // Soft circular peach-pink cheek blush (#E8B2A2)
    [-eyeSpread - 16, eyeSpread + 16].forEach(ox => {
      const g = ctx.createRadialGradient(cx + ox, eyeY + 18, 2, cx + ox, eyeY + 18, blushR);
      g.addColorStop(0, 'rgba(232, 178, 162, 0.92)');
      g.addColorStop(0.65, 'rgba(232, 178, 162, 0.58)');
      g.addColorStop(1, 'rgba(232, 178, 162, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx + ox, eyeY + 18, blushR, 0, Math.PI * 2);
      ctx.fill();
    });
    // Small dark-brown Warm Cocoa dot eyes (#59463C)
    ctx.fillStyle = PAL.ink;
    [-eyeSpread, eyeSpread].forEach(ox => {
      ctx.beginPath();
      ctx.ellipse(cx + ox, eyeY, eyeSize * 0.88, eyeSize, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    // Tiny gentle curved smile with round line caps
    if (smile) {
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 10, smileY);
      ctx.quadraticCurveTo(cx, smileY + 9, cx + 10, smileY);
      ctx.stroke();
    }
  }, 1, 1, false);
}

const texAvatarFace = makeFaceTex({ eyeSize: 8.8, blushR: 18, eyeSpread: 30, eyeY: 58, smileY: 74 });
const texBearFace   = makeFaceTex({ eyeSize: 9.0, blushR: 15, eyeSpread: 32, eyeY: 54, smileY: 74 });
const texCatFace    = makeFaceTex({ eyeSize: 8.0, blushR: 15, eyeSpread: 30, eyeY: 58, smileY: 74 });
const texRobotFace  = makeFaceTex({ eyeSize: 9.5, blushR: 14, eyeSpread: 30, eyeY: 62, smileY: 84 });

const texPadRing = makeCanvasTex(128, 128, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 8.5;
  ctx.lineCap = 'round';
  ctx.setLineDash([15, 11]);
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 50, 0, Math.PI * 2);
  ctx.stroke();
}, 1, 1, false);
texPadRing.wrapS = texPadRing.wrapT = THREE.ClampToEdgeWrapping;

// Subtle warm ambient tint lights kept purely as gentle accent tracking
const nightGlowMats = [];

// ============================================================================
// 6. SCENE GROUPS & STANDALONE CUTOUT WORLD GEOMETRY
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
  m.userData.walkFloor = floorNum;
  parent.add(m);
  return m;
}

// Rounded interior divider walls with wide, comfy 3.4-unit archways (ARCH_Z_MIN..ARCH_Z_MAX)
function makeArchDivider(x, color, yBase, h, parent) {
  const backLen = ARCH_Z_MIN - HZ_MIN;
  const frontLen = HZ_MAX - ARCH_Z_MAX;
  const archSpan = ARCH_Z_MAX - ARCH_Z_MIN;
  const archMid = (ARCH_Z_MIN + ARCH_Z_MAX) / 2;
  makeBox(WALL_T, h, backLen, color, x, yBase + h / 2, HZ_MIN + backLen / 2, parent, 0.72);
  makeBox(WALL_T, h, frontLen, color, x, yBase + h / 2, ARCH_Z_MAX + frontLen / 2, parent, 0.72);
  makeBox(WALL_T, h - ARCH_H, archSpan, color, x, yBase + ARCH_H + (h - ARCH_H) / 2, archMid, parent, 0.72);
}

// ---- ROUNDED STANDALONE CUTOUT GARDEN ISLAND (SPACIOUS 35.6 × 22.8) ----
function makeRoundedIslandShape(w, d, r) {
  const sh = new THREE.Shape();
  const hw = w / 2, hd = d / 2;
  sh.moveTo(-hw + r, -hd);
  sh.lineTo(hw - r, -hd);
  sh.quadraticCurveTo(hw, -hd, hw, -hd + r);
  sh.lineTo(hw, hd - r);
  sh.quadraticCurveTo(hw, hd, hw - r, hd);
  sh.lineTo(-hw + r, hd);
  sh.quadraticCurveTo(-hw, hd, -hw, hd - r);
  sh.lineTo(-hw, -hd + r);
  sh.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  return sh;
}

const lawnShape = makeRoundedIslandShape(35.6, 22.8, 2.8);
const lawnTopGeo = new THREE.ExtrudeGeometry(lawnShape, {
  depth: 0.36,
  bevelEnabled: true,
  bevelThickness: 0.14,
  bevelSize: 0.14,
  bevelSegments: 2
});
lawnTopGeo.rotateX(Math.PI / 2);
{
  const pos = lawnTopGeo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2]     = (pos.getX(i) + 17.8) / 35.6;
    uv[i * 2 + 1] = (pos.getZ(i) + 11.4) / 22.8;
  }
  lawnTopGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
const lawn = new THREE.Mesh(lawnTopGeo, editorialMat('#FFFFFF', { map: texLawn, washStrength: 0.6, grainStrength: 0.6 }));
lawn.position.set(0, -0.14, 2.4);
lawn.userData.walkFloor = 0;
addOutline(lawn, 0.95);
grpYard.add(lawn);

// Soft warm linen soil-cutout under-rim
const rimGeo = new THREE.ExtrudeGeometry(makeRoundedIslandShape(35.2, 22.4, 2.6), {
  depth: 0.34,
  bevelEnabled: true,
  bevelThickness: 0.10,
  bevelSize: 0.10,
  bevelSegments: 1
});
rimGeo.rotateX(Math.PI / 2);
const islandRim = new THREE.Mesh(rimGeo, editorialMat(PAL.linen));
islandRim.position.set(0, -0.52, 2.4);
addOutline(islandRim, 0.85, true);
grpYard.add(islandRim);

// Soft pebble stepping stones leading from porch to front gate
for (let i = 0; i < 4; i++) {
  const stone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.66, 0.70, 0.08, 16),
    editorialMat(i % 2 === 0 ? PAL.cream : PAL.oat)
  );
  stone.scale.set(1.14, 1, 0.85);
  stone.position.set(i % 2 === 0 ? -0.18 : 0.18, 0.04, 7.8 + i * 1.25);
  addOutline(stone, 0.72);
  stone.userData.walkFloor = 0;
  grpYard.add(stone);
}

// Petite rounded garden fence framing the spacious island (InstancedMesh)
const fenceRuns = [
  [-16.2, 12.6, -2.2, 12.6, 11],
  [  2.2, 12.6, 16.2, 12.6, 11],
  [-16.2, -8.0, -16.2, 12.6, 15],
  [ 16.2, -8.0,  16.2, 12.6, 15]
];
const totalPickets = fenceRuns.reduce((sum, r) => sum + r[4] + 1, 0);
const picketGeo = new RoundedBoxGeometry(0.26, 1.05, 0.18, 1, 0.08);
const picketMesh = new THREE.InstancedMesh(picketGeo, editorialMat(PAL.cream), totalPickets);
const picketOutline = new THREE.InstancedMesh(buildOutlineGeo(picketGeo, 0.75), outlineMat, totalPickets);
picketOutline.raycast = () => {};
const picketDummy = new THREE.Object3D();
let picketIdx = 0;

fenceRuns.forEach(([x1, z1, x2, z2, count]) => {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const ang = Math.atan2(x2 - x1, z2 - z1);
  const mx = (x1 + x2) / 2;
  const mz = (z1 + z2) / 2;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    picketDummy.position.set(x1 + (x2 - x1) * t, 0.525, z1 + (z2 - z1) * t);
    picketDummy.rotation.set(0, ang, 0);
    picketDummy.updateMatrix();
    picketMesh.setMatrixAt(picketIdx, picketDummy.matrix);
    picketOutline.setMatrixAt(picketIdx, picketDummy.matrix);
    picketIdx++;
  }
  const r1 = makeBox(0.11, 0.11, len, PAL.oat, mx, 0.36, mz, grpYard, 0.65, null, 0.05, 1);
  r1.rotation.y = ang;
  const r2 = makeBox(0.11, 0.11, len, PAL.oat, mx, 0.78, mz, grpYard, 0.65, null, 0.05, 1);
  r2.rotation.y = ang;
});
picketMesh.instanceMatrix.needsUpdate = true;
picketOutline.instanceMatrix.needsUpdate = true;
grpYard.add(picketMesh, picketOutline);

// Cozy rounded mailbox
addSoftContactShadow(3.3, 0, 10.2, 0.68, 0.58, grpYard);
const mbPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.24, 12), editorialMat(PAL.woodDark));
mbPost.position.set(3.3, 0.62, 10.2);
addOutline(mbPost, 0.8);
grpYard.add(mbPost);
makeBox(0.60, 0.52, 0.86, PAL.blushDeep, 3.3, 1.36, 10.2, grpYard, 0.9, null, 0.18, 2);
makeBox(0.08, 0.32, 0.13, PAL.butter, 3.65, 1.48, 10.15, grpYard, 0.65, null, 0.04, 1);

// Rounded botanical Apple Tree (Soft Sage Green cloud canopy)
const tree1 = new THREE.Group();
addSoftContactShadow(0, 0, 0, 2.4, 1.9, tree1, 0.8);
const trunk1 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.60, 3.1, 14), editorialMat(PAL.woodDark));
trunk1.position.y = 1.55;
addOutline(trunk1, 0.95);
tree1.add(trunk1);
[
  [0, 3.95, 0, 1.95, PAL.sage],
  [-1.15, 3.5, 0.5, 1.25, PAL.sageLight],
  [1.15, 3.4, -0.35, 1.28, PAL.sageDeep],
  [0.15, 5.05, 0.15, 1.32, PAL.sageLight]
].forEach(([px, py, pz, r, col]) => {
  const f = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), editorialMat(col));
  f.position.set(px, py, pz);
  f.scale.set(1.06, 0.92, 0.98);
  addOutline(f, 0.95);
  tree1.add(f);
});
[[-1.02, 3.52, 1.4], [0.85, 4.1, 1.35], [-0.06, 4.82, 1.22]].forEach(([ax, ay, az]) => {
  const ap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), editorialMat(PAL.apple));
  ap.position.set(ax, ay, az);
  addOutline(ap, 0.72);
  tree1.add(ap);
});
tree1.position.set(-14.0, 0, 2.5);
grpYard.add(tree1);

// Second botanical sage tree
const tree2 = new THREE.Group();
addSoftContactShadow(0, 0, 0, 2.0, 1.65, tree2, 0.8);
const trunk2 = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.52, 2.8, 14), editorialMat(PAL.woodDark));
trunk2.position.y = 1.4;
addOutline(trunk2, 0.95);
tree2.add(trunk2);
[
  [0, 3.7, 0, 1.72, PAL.sage],
  [0.95, 3.25, 0.35, 1.12, PAL.sageLight],
  [-0.85, 3.45, -0.3, 1.15, PAL.sageDeep]
].forEach(([px, py, pz, r, col]) => {
  const f = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 14), editorialMat(col));
  f.position.set(px, py, pz);
  f.scale.set(1.05, 0.93, 0.98);
  addOutline(f, 0.92);
  tree2.add(f);
});
tree2.position.set(14.0, 0, -4.0);
grpYard.add(tree2);

// Soft rounded garden bench
addSoftContactShadow(-8.8, 0, 9.5, 1.45, 0.70, grpYard);
makeBox(2.4, 0.16, 0.90, PAL.wood, -8.8, 0.55, 9.5, grpYard, 0.85, null, 0.07, 1);
makeBox(2.4, 0.64, 0.16, PAL.wood, -8.8, 0.96, 9.90, grpYard, 0.85, null, 0.07, 1);
makeBox(0.18, 0.52, 0.72, PAL.woodDark, -9.72, 0.26, 9.5, grpYard, 0.8, null, 0.06, 1);
makeBox(0.18, 0.52, 0.72, PAL.woodDark, -7.88, 0.26, 9.5, grpYard, 0.8, null, 0.06, 1);

// Rounded planter box & soft pastel tulip bed with cute leaves
makeBox(3.8, 0.26, 1.32, PAL.woodDark, 8.6, 0.13, 9.5, grpYard, 0.85, null, 0.10, 1);
makeBox(3.5, 0.10, 1.04, PAL.soil, 8.6, 0.24, 9.5, grpYard, false, null, 0.04, 1);
const tulipColors = [PAL.blush, PAL.butter, PAL.wisteria, PAL.blue, PAL.blushDeep, PAL.peach];
for (let i = 0; i < 6; i++) {
  const tx = 7.15 + i * 0.58;
  const tz = 9.45 + (i % 2) * 0.20;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.46, 8), editorialMat(PAL.sageDeep));
  stem.position.set(tx, 0.47, tz);
  addOutline(stem, 0.55);
  grpYard.add(stem);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), editorialMat(PAL.sage));
  leaf.scale.set(0.55, 1.35, 0.35);
  leaf.position.set(tx + (i % 2 === 0 ? 0.09 : -0.09), 0.39, tz + 0.04);
  leaf.rotation.z = i % 2 === 0 ? -0.52 : 0.52;
  addOutline(leaf, 0.48);
  grpYard.add(leaf);
  const bud = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), editorialMat(tulipColors[i % tulipColors.length]));
  bud.scale.set(1.02, 1.18, 0.95);
  bud.position.set(tx, 0.74, tz);
  addOutline(bud, 0.72);
  grpYard.add(bud);
}

// Cozy rounded porch step
makeBox(3.4, 0.22, 1.25, PAL.wood, 0, 0.11, HZ_MAX + 0.62, grpYard, 0.85, null, 0.08, 1);

// Subtle soft contact shadow tucked around the expanded house footprint on the lawn
addSoftContactShadow(0, 0, 0, 13.0, 7.6, grpYard, 0.56);

// ---- FLOOR 1 (23.6 × 12.8) ----
const f1Slab = makeBox(HX * 2 + 0.2, 0.22, HZ_MAX * 2 + 0.2, PAL.linen, 0, 0.10, 0, grpF1, 0.85, null, 0.08, 1);
f1Slab.userData.walkFloor = 1;

addFloorFinish(HX - DX, HZ_MAX * 2, -(HX + DX) / 2, 0, editorialMat('#FFFFFF', { map: texKitchenTile, washStrength: 0.45, grainStrength: 0.5 }), grpF1, 1);
addFloorFinish(DX * 2,  HZ_MAX * 2,  0.0,            0, editorialMat('#FFFFFF', { map: texWood, washStrength: 0.45, grainStrength: 0.5 }), grpF1, 1);
addFloorFinish(HX - DX, HZ_MAX * 2,  (HX + DX) / 2,  0, editorialMat('#F7ECE0', { map: texWood, washStrength: 0.45, grainStrength: 0.5 }), grpF1, 1);

// Walls in soft oatmeal & pale sage plaster
makeBox(HX * 2 + 0.2, F1_WALL_H, WALL_T, PAL.oat, 0, Y_F1 + F1_WALL_H / 2, HZ_MIN, grpF1, 0.82);
const kwWin = makeBox(2.6, 1.7, 0.10, '#FFFFFF', -7.6, Y_F1 + 2.7, HZ_MIN + 0.17, grpF1, 0.65, { map: texWindow, washStrength: 0.25, grainStrength: 0.35, glowStrength: 0.45 }, 0.04, 1);
nightGlowMats.push(kwWin.material);
makeBox(WALL_T, F1_WALL_H, HZ_MAX * 2 + 0.2, PAL.oat, -HX, Y_F1 + F1_WALL_H / 2, 0, grpF1, 0.82);
makeBox(WALL_T, F1_WALL_H, HZ_MAX * 2 + 0.2, PAL.sageLight, HX, Y_F1 + F1_WALL_H / 2, 0, grpF1, 0.82);

makeArchDivider(-DX, PAL.oat, Y_F1, F1_WALL_H, grpF1);
makeArchDivider( DX, PAL.sageLight, Y_F1, F1_WALL_H, grpF1);

// Dollhouse low trim (with neat doorway gap marker!)
const f1TrimSegW = HX - DOOR_HALF_W;
makeBox(f1TrimSegW, 0.18, WALL_T, PAL.linen, -DOOR_HALF_W - f1TrimSegW / 2, Y_F1 + 0.09, HZ_MAX, grpF1Trim, 0.72, null, 0.06, 1);
makeBox(f1TrimSegW, 0.18, WALL_T, PAL.linen,  DOOR_HALF_W + f1TrimSegW / 2, Y_F1 + 0.09, HZ_MAX, grpF1Trim, 0.72, null, 0.06, 1);

// Full House front wall (wide 2.8-unit front door opening!)
makeBox(f1TrimSegW, F1_WALL_H, WALL_T, PAL.oat, -DOOR_HALF_W - f1TrimSegW / 2, Y_F1 + F1_WALL_H / 2, HZ_MAX, grpF1FrontWall, 0.82);
makeBox(f1TrimSegW, F1_WALL_H, WALL_T, PAL.sageLight, DOOR_HALF_W + f1TrimSegW / 2, Y_F1 + F1_WALL_H / 2, HZ_MAX, grpF1FrontWall, 0.82);
makeBox(DOOR_HALF_W * 2, F1_WALL_H - 3.0, WALL_T, PAL.oat, 0, Y_F1 + 3.0 + (F1_WALL_H - 3.0) / 2, HZ_MAX, grpF1FrontWall, 0.78);
[-7.8, 7.8].forEach(wx => {
  const win = makeBox(2.8, 1.85, 0.12, '#FFFFFF', wx, Y_F1 + 2.25, HZ_MAX + 0.1, grpF1FrontWall, 0.65, { map: texWindow, washStrength: 0.2, grainStrength: 0.3, glowStrength: 0.55 }, 0.04, 1);
  nightGlowMats.push(win.material);
  makeBox(0.46, 1.88, 0.14, PAL.blush, wx - 1.62, Y_F1 + 2.25, HZ_MAX + 0.12, grpF1FrontWall, 0.72, null, 0.08, 1);
  makeBox(0.46, 1.88, 0.14, PAL.blush, wx + 1.62, Y_F1 + 2.25, HZ_MAX + 0.12, grpF1FrontWall, 0.72, null, 0.08, 1);
});
makeBox(4.0, 0.22, 1.55, PAL.blushDeep, 0, Y_F1 + 3.25, HZ_MAX + 0.72, grpF1FrontWall, 0.85, null, 0.08, 1).rotation.x = 0.22;

// Openable Front Door (wide 2.8-unit)
const frontDoorPivot = new THREE.Group();
frontDoorPivot.position.set(-DOOR_HALF_W, Y_F1, HZ_MAX);
const fDoorMesh = makeBox(DOOR_HALF_W * 2, 2.98, 0.16, PAL.blush, DOOR_HALF_W, 1.49, 0, frontDoorPivot, 0.85, null, 0.08, 1);
const fDoorWin = new THREE.Mesh(new THREE.CircleGeometry(0.36, 20), editorialMat('#FFFFFF', { map: texWindow, washStrength: 0.2, grainStrength: 0.25, glowStrength: 0.5 }));
fDoorWin.position.set(DOOR_HALF_W, 2.12, 0.09);
frontDoorPivot.add(fDoorWin);
nightGlowMats.push(fDoorWin.material);
const fKnob = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), editorialMat(PAL.butter));
fKnob.position.set(DOOR_HALF_W * 2 - 0.35, 1.32, 0.13);
addOutline(fKnob, 0.68);
frontDoorPivot.add(fKnob);
fDoorMesh.userData.toggleDoor = 'front';
grpF1FrontWall.add(frontDoorPivot);
let frontDoorOpen = false;

// 12-Step Cozy Birch Staircase
const stepW = (STAIR_X_END - STAIR_X_START) / STAIR_STEPS;
const stepH = (Y_F2 - Y_F1) / STAIR_STEPS;
for (let i = 0; i < STAIR_STEPS; i++) {
  const h = (i + 1) * stepH;
  const sx = STAIR_X_START + (i + 0.5) * stepW;
  makeBox(stepW + 0.05, stepH, STAIR_Z_MAX - STAIR_Z_MIN, PAL.wood, sx, Y_F1 + h - stepH / 2, STAIR_Z_MID, grpF1, 0.55, null, 0.05, 1);
  makeBox(0.05, stepH * 0.65, STAIR_Z_MAX - STAIR_Z_MIN + 0.02, PAL.cream, sx - stepW / 2, Y_F1 + h - stepH / 2, STAIR_Z_MID, grpF1, false, null, 0.02, 1);
}
const railLen = Math.hypot(STAIR_X_END - STAIR_X_START, Y_F2 - Y_F1);
makeBox(railLen, 0.14, 0.14, PAL.clay, 0, (Y_F1 + Y_F2) / 2 + 0.92, STAIR_Z_MAX + 0.06, grpF1, 0.72, null, 0.06, 1).rotation.z =
  Math.atan2(Y_F2 - Y_F1, STAIR_X_END - STAIR_X_START);

// Kitchen Furniture (generous open walking floor!)
makeBox(5.1, 1.30, 1.2, PAL.sage, -8.75, Y_F1 + 0.65, -5.55, grpF1, 0.8, null, 0.08, 1);
makeBox(5.2, 0.12, 1.28, PAL.cream, -8.75, Y_F1 + 1.32, -5.55, grpF1, 0.78, null, 0.05, 1);
makeBox(1.0, 0.06, 0.66, PAL.bluePale, -7.6, Y_F1 + 1.37, -5.55, grpF1, 0.55, null, 0.03, 1);
const kfaucet = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.038, 10, 18, Math.PI), editorialMat(PAL.blue));
kfaucet.position.set(-7.6, Y_F1 + 1.54, -5.88); kfaucet.rotation.y = Math.PI / 2;
addOutline(kfaucet, 0.6); grpF1.add(kfaucet);
makeBox(1.22, 1.28, 1.2, PAL.blushDeep, -5.65, Y_F1 + 0.64, -5.55, grpF1, 0.8, null, 0.09, 1);
for (let i = 0; i < 4; i++) {
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 14), editorialMat(PAL.ink));
  b.position.set(-5.95 + (i % 2) * 0.58, Y_F1 + 1.34, -5.82 + Math.floor(i / 2) * 0.48);
  grpF1.add(b);
}
const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.10, 24), editorialMat(PAL.butter));
clock.rotation.x = Math.PI / 2; clock.position.set(-9.8, Y_F1 + 3.1, -6.22);
addOutline(clock, 0.8); grpF1.add(clock);
const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.38, 22), editorialMat('#FFFFFF', { map: texClockFace, washStrength: 0.25, grainStrength: 0.35 }));
clockFace.position.set(-9.8, Y_F1 + 3.1, -6.16); grpF1.add(clockFace);

// Retro Rounded Dusty-Blue Fridge
const fridgeGroup = new THREE.Group();
fridgeGroup.position.set(-10.25, Y_F1, -1.9);
addSoftContactShadow(0, 0, 0, 0.88, 0.88, fridgeGroup, 0.65);
makeBox(0.20, 2.55, 1.28, PAL.blueLight, -0.52, 1.275, 0, fridgeGroup, 0.85, null, 0.10, 1);
makeBox(1.20, 2.55, 0.14, PAL.blueLight, 0, 1.275, -0.57, fridgeGroup, 0.85, null, 0.08, 1);
makeBox(1.20, 2.55, 0.14, PAL.blueLight, 0, 1.275,  0.57, fridgeGroup, 0.85, null, 0.08, 1);
makeBox(1.22, 0.16, 1.30, PAL.blueLight, 0, 2.47, 0, fridgeGroup, 0.85, null, 0.10, 1);
makeBox(1.22, 0.16, 1.30, PAL.blueLight, 0, 0.08, 0, fridgeGroup, 0.85, null, 0.08, 1);
makeBox(0.96, 0.07, 1.06, PAL.cream, -0.05, 1.05, 0, fridgeGroup, 0.55, null, 0.03, 1);
const fridgeDoorPivot = new THREE.Group();
fridgeDoorPivot.position.set(0.58, 0, 0.56);
const frDoor = makeBox(0.16, 2.42, 1.18, PAL.blue, 0, 1.275, -0.56, fridgeDoorPivot, 0.85, null, 0.10, 1);
makeBox(0.11, 0.52, 0.09, PAL.butter, 0.12, 1.48, -0.95, fridgeDoorPivot, 0.65, null, 0.04, 1);
frDoor.userData.toggleDoor = 'fridge';
fridgeDoorPivot.rotation.y = -Math.PI * 0.58;
fridgeGroup.add(fridgeDoorPivot);
grpF1.add(fridgeGroup);
let fridgeOpen = true;

// Round Cozy Dining Table & Chairs
addSoftContactShadow(-7.4, Y_F1, 2.3, 1.45, 1.45, grpF1, 0.62);
const dTop = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 0.14, 24), editorialMat(PAL.wood));
dTop.position.set(-7.4, Y_F1 + 1.18, 2.3); addOutline(dTop, 0.85); grpF1.add(dTop);
const dLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 1.12, 14), editorialMat(PAL.woodDark));
dLeg.position.set(-7.4, Y_F1 + 0.56, 2.3); addOutline(dLeg, 0.8); grpF1.add(dLeg);
[-9.0, -5.8].forEach((cx, idx) => {
  makeBox(0.78, 0.14, 0.78, PAL.blush, cx, Y_F1 + 0.65, 2.3, grpF1, 0.78, null, 0.07, 1);
  makeBox(0.14, 0.74, 0.78, PAL.blush, cx + (idx === 0 ? -0.33 : 0.33), Y_F1 + 1.04, 2.3, grpF1, 0.78, null, 0.07, 1);
  makeBox(0.11, 0.60, 0.11, PAL.woodDark, cx - 0.28, Y_F1 + 0.30, 2.0, grpF1, 0.65, null, 0.05, 1);
  makeBox(0.11, 0.60, 0.11, PAL.woodDark, cx + 0.28, Y_F1 + 0.30, 2.6, grpF1, 0.65, null, 0.05, 1);
});

// Hallway Furniture
const hRug = makeBox(2.6, 0.04, 8.2, '#FFFFFF', 0, Y_F1 + 0.02, 1.8, grpF1, false, { map: texHallRug, washStrength: 0.4, grainStrength: 0.5 }, 0.02, 1);
hRug.userData.walkFloor = 1;
makeBox(1.6, 0.65, 0.85, PAL.wood, -2.75, Y_F1 + 0.325, 4.1, grpF1, 0.82, null, 0.10, 1);
makeBox(2.6, 1.62, 0.09, '#FFFFFF', 0.2, Y_F1 + 2.6, HZ_MIN + 0.18, grpF1, 0.75, { map: texPainting, washStrength: 0.25, grainStrength: 0.35 }, 0.03, 1);

// Living Room Furniture (roomy seating & big central walking space!)
const lRug = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.45, 0.04, 28), editorialMat('#FFFFFF', { map: texLivingRug, washStrength: 0.4, grainStrength: 0.45 }));
lRug.scale.set(1.0, 1.0, 0.76); lRug.position.set(7.8, Y_F1 + 0.02, -0.5); lRug.userData.walkFloor = 1; grpF1.add(lRug);
addSoftContactShadow(7.8, Y_F1, -4.7, 1.95, 0.90, grpF1, 0.60);
makeBox(3.4, 0.75, 1.32, PAL.blush, 7.8, Y_F1 + 0.375, -4.7, grpF1, 0.85, null, 0.20, 2);
makeBox(3.4, 0.96, 0.40, PAL.blushDeep, 7.8, Y_F1 + 1.06, -5.2, grpF1, 0.85, null, 0.18, 2);
makeBox(0.38, 0.66, 1.32, PAL.blushDeep, 6.22, Y_F1 + 0.84, -4.7, grpF1, 0.85, null, 0.15, 2);
makeBox(0.38, 0.66, 1.32, PAL.blushDeep, 9.38, Y_F1 + 0.84, -4.7, grpF1, 0.85, null, 0.15, 2);
makeBox(0.52, 0.44, 0.19, PAL.cream, 6.75, Y_F1 + 0.94, -4.92, grpF1, 0.65, null, 0.09, 1).rotation.z = 0.16;
makeBox(0.50, 0.42, 0.19, PAL.blueLight, 8.85, Y_F1 + 0.92, -4.92, grpF1, 0.65, null, 0.09, 1).rotation.z = -0.14;

makeBox(2.0, 0.15, 1.08, PAL.wood, 7.8, Y_F1 + 0.53, -1.3, grpF1, 0.82, null, 0.07, 1);
[[6.95, -1.70], [8.65, -1.70], [6.95, -0.90], [8.65, -0.90]].forEach(([lx, lz]) => {
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.48, 10), editorialMat(PAL.woodDark));
  leg.position.set(lx, Y_F1 + 0.24, lz); addOutline(leg, 0.65); grpF1.add(leg);
});
const armChair = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.70, 0.68, 20), editorialMat(PAL.butter));
armChair.position.set(5.5, Y_F1 + 0.34, 1.9); addOutline(armChair, 0.85); grpF1.add(armChair);
const armBack = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.64, 20, 1, false, Math.PI * 0.75, Math.PI * 1.1), editorialMat(PAL.butterDeep, { side: THREE.DoubleSide }));
armBack.position.set(5.5, Y_F1 + 0.84, 1.9); addOutline(armBack, 0.78); grpF1.add(armBack);
makeBox(0.98, 0.76, 3.0, PAL.wood, 10.9, Y_F1 + 0.38, 0.6, grpF1, 0.82, null, 0.09, 1);
makeBox(0.14, 1.5, 2.35, PAL.ink, 11.24, Y_F1 + 1.58, 0.3, grpF1, 0.75, null, 0.06, 1);
const tvScr = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 1.28), editorialMat('#FFFFFF', { map: texTV, washStrength: 0.2, grainStrength: 0.3, glowStrength: 0.35 }));
tvScr.rotation.y = -Math.PI / 2; tvScr.position.set(11.15, Y_F1 + 1.58, 0.3); grpF1.add(tvScr);
nightGlowMats.push(tvScr.material);

const flStem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.3, 10), editorialMat(PAL.ink));
flStem.position.set(5.1, Y_F1 + 1.15, -5.2); grpF1.add(flStem);
const flShade = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.50, 0.58, 18), editorialMat(PAL.butter, { glowStrength: 0.95 }));
flShade.position.set(5.1, Y_F1 + 2.45, -5.2); addOutline(flShade, 0.8); grpF1.add(flShade);
nightGlowMats.push(flShade.material);

// ---- FLOOR 2 (23.6 × 12.8 with clean stairwell opening x:-2.4..2.4, z:-5.9..-3.9) ----
const sLeftW = HX + STAIR_X_START; // 9.4
const sRightW = HX - STAIR_X_END;  // 9.4
const sFrontD = HZ_MAX - STAIR_Z_MAX; // 10.3
const sBackD = STAIR_Z_MIN - HZ_MIN;  // 0.5
const sLeft = makeBox(sLeftW, 0.30, HZ_MAX * 2, PAL.linen, -HX + sLeftW / 2, Y_F2 - 0.15, 0, grpF2, 0.82, null, 0.08, 1);
const sRight = makeBox(sRightW, 0.30, HZ_MAX * 2, PAL.linen, STAIR_X_END + sRightW / 2, Y_F2 - 0.15, 0, grpF2, 0.82, null, 0.08, 1);
const sFront = makeBox(STAIR_X_END - STAIR_X_START, 0.30, sFrontD, PAL.linen, 0, Y_F2 - 0.15, STAIR_Z_MAX + sFrontD / 2, grpF2, 0.82, null, 0.08, 1);
makeBox(STAIR_X_END - STAIR_X_START, 0.30, sBackD, PAL.linen, 0, Y_F2 - 0.15, HZ_MIN + sBackD / 2, grpF2, 0.72, null, 0.06, 1);
sLeft.userData.walkFloor = 2;
sRight.userData.walkFloor = 2;
sFront.userData.walkFloor = 2;

addFloorFinish(HX - DX, HZ_MAX * 2, -(HX + DX) / 2, 0, editorialMat('#FFFFFF', { map: texBathTile, washStrength: 0.45, grainStrength: 0.5 }), grpF2, 2);
addFloorFinish(DX + STAIR_X_START, HZ_MAX * 2, (-DX + STAIR_X_START) / 2, 0, editorialMat('#EDE5F0', { map: texWood, washStrength: 0.45, grainStrength: 0.5 }), grpF2, 2);
addFloorFinish(STAIR_X_END - STAIR_X_START, sFrontD, 0, STAIR_Z_MAX + sFrontD / 2, editorialMat('#EDE5F0', { map: texWood, washStrength: 0.45, grainStrength: 0.5 }), grpF2, 2);
addFloorFinish(DX - STAIR_X_END, HZ_MAX * 2, (STAIR_X_END + DX) / 2, 0, editorialMat('#EDE5F0', { map: texWood, washStrength: 0.45, grainStrength: 0.5 }), grpF2, 2);
addFloorFinish(HX - DX, HZ_MAX * 2, (HX + DX) / 2, 0, editorialMat('#F7E2D9', { map: texWood, washStrength: 0.45, grainStrength: 0.5 }), grpF2, 2);

// Banister safety railing around stairwell opening
makeBox(STAIR_X_END - STAIR_X_START + 0.12, 0.12, 0.14, PAL.woodDark, 0, Y_F2 + 0.92, STAIR_Z_MAX + 0.08, grpF2, 0.72, null, 0.05, 1);
for (let i = 0; i <= 6; i++) makeBox(0.10, 0.92, 0.10, PAL.cream, STAIR_X_START + i * ((STAIR_X_END - STAIR_X_START) / 6), Y_F2 + 0.46, STAIR_Z_MAX + 0.08, grpF2, 0.62, null, 0.04, 1);
makeBox(0.14, 0.12, STAIR_Z_MAX - STAIR_Z_MIN + 0.18, PAL.woodDark, STAIR_X_START - 0.05, Y_F2 + 0.92, STAIR_Z_MID, grpF2, 0.72, null, 0.05, 1);

// Subtle ghost footprint in Floor 2 view
const ghostPlane = new THREE.Mesh(
  new RoundedBoxGeometry(HX * 2 + 0.2, 0.14, HZ_MAX * 2 + 0.2, 1, 0.07),
  new THREE.MeshBasicMaterial({ color: PAL.bluePale, transparent: true, opacity: 0.36, depthWrite: false })
);
ghostPlane.position.set(0, 0.1, 0);
grpF2Ghost.add(ghostPlane);

// Floor 2 Walls (wide 2.6m balcony doorway!)
makeBox(HX * 2 + 0.2, F2_WALL_H, WALL_T, PAL.bluePale, 0, Y_F2 + F2_WALL_H / 2, HZ_MIN, grpF2, 0.82);
makeBox(WALL_T, F2_WALL_H, HZ_MAX * 2 + 0.2, PAL.bluePale, -HX, Y_F2 + F2_WALL_H / 2, 0, grpF2, 0.82);
const bWallSeg = HZ_MAX - BALC_DOOR_HALF;
makeBox(WALL_T, F2_WALL_H, bWallSeg, PAL.blushLight, HX, Y_F2 + F2_WALL_H / 2, -BALC_DOOR_HALF - bWallSeg / 2, grpF2, 0.82);
makeBox(WALL_T, F2_WALL_H, bWallSeg, PAL.blushLight, HX, Y_F2 + F2_WALL_H / 2,  BALC_DOOR_HALF + bWallSeg / 2, grpF2, 0.82);
makeBox(WALL_T, F2_WALL_H - 2.9, BALC_DOOR_HALF * 2, PAL.blushLight, HX, Y_F2 + 2.9 + (F2_WALL_H - 2.9) / 2, 0, grpF2, 0.78);

makeArchDivider(-DX, PAL.bluePale, Y_F2, F2_WALL_H, grpF2);
makeArchDivider( DX, PAL.wisteria, Y_F2, F2_WALL_H, grpF2);

makeBox(HX * 2 + 0.2, 0.18, WALL_T, PAL.linen, 0, Y_F2 + 0.09, HZ_MAX, grpF2Trim, 0.72, null, 0.06, 1);
makeBox(HX * 2 + 0.2, F2_WALL_H, WALL_T, PAL.oat, 0, Y_F2 + F2_WALL_H / 2, HZ_MAX, grpF2FrontWall, 0.82);
[-7.8, 0.0, 7.8].forEach(wx => {
  const win = makeBox(2.6, 1.75, 0.12, '#FFFFFF', wx, Y_F2 + 2.15, HZ_MAX + 0.1, grpF2FrontWall, 0.65, { map: texWindow, washStrength: 0.2, grainStrength: 0.3, glowStrength: 0.55 }, 0.04, 1);
  nightGlowMats.push(win.material);
  makeBox(0.42, 1.78, 0.14, PAL.blue, wx - 1.52, Y_F2 + 2.15, HZ_MAX + 0.12, grpF2FrontWall, 0.72, null, 0.08, 1);
  makeBox(0.42, 1.78, 0.14, PAL.blue, wx + 1.52, Y_F2 + 2.15, HZ_MAX + 0.12, grpF2FrontWall, 0.72, null, 0.08, 1);
});

// Spacious Cozy Balcony (3.0 × 4.4)
const balcW = BALC_X_MAX - HX;
const balcD = BALC_Z_MAX - BALC_Z_MIN;
const balcFloor = makeBox(balcW, 0.30, balcD, PAL.cream, HX + balcW / 2, Y_F2 - 0.15, 0, grpBalcony, 0.82, null, 0.08, 1);
balcFloor.userData.walkFloor = 2;
makeBox(balcW, 0.12, 0.14, PAL.cream, HX + balcW / 2, Y_F2 + 0.95, BALC_Z_MIN + 0.08, grpBalcony, 0.7, null, 0.05, 1);
makeBox(balcW, 0.12, 0.14, PAL.cream, HX + balcW / 2, Y_F2 + 0.95, BALC_Z_MAX - 0.08, grpBalcony, 0.7, null, 0.05, 1);
makeBox(0.14, 0.12, balcD, PAL.cream, BALC_X_MAX - 0.08, Y_F2 + 0.95, 0, grpBalcony, 0.7, null, 0.05, 1);
for (let i = 0; i < 5; i++) makeBox(0.10, 0.95, 0.10, PAL.cream, BALC_X_MAX - 0.08, Y_F2 + 0.475, -1.8 + i * 0.9, grpBalcony, 0.62, null, 0.04, 1);
const sPot = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.22, 0.44, 14), editorialMat(PAL.clay));
sPot.position.set(13.8, Y_F2 + 0.22, -1.3); addOutline(sPot, 0.78); grpBalcony.add(sPot);
const sStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.86, 8), editorialMat(PAL.sageDeep));
sStem.position.set(13.8, Y_F2 + 0.74, -1.3); addOutline(sStem, 0.55); grpBalcony.add(sStem);
const sHead = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.10, 16), editorialMat(PAL.butter));
sHead.rotation.x = Math.PI / 2; sHead.position.set(13.8, Y_F2 + 1.18, -1.3); addOutline(sHead, 0.75); grpBalcony.add(sHead);

// Bathroom Furniture (wide open floor space!)
makeBox(2.6, 0.82, 1.4, PAL.cream, -8.9, Y_F2 + 0.41, -4.8, grpF2, 0.85, null, 0.20, 2);
makeBox(2.26, 0.07, 1.06, PAL.blueLight, -8.9, Y_F2 + 0.72, -4.8, grpF2, false, { washStrength: 0.45, grainStrength: 0.25 }, 0.03, 1);
makeBox(0.80, 0.66, 0.95, PAL.cream, -5.4, Y_F2 + 0.33, -4.9, grpF2, 0.82, null, 0.16, 2);
makeBox(0.80, 0.76, 0.34, PAL.oat, -5.4, Y_F2 + 0.94, -5.3, grpF2, 0.8, null, 0.10, 1);
makeBox(1.15, 1.35, 1.65, PAL.cream, -10.85, Y_F2 + 0.675, -0.6, grpF2, 0.82, null, 0.12, 1);
const bMirror = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.60, 0.08, 22), editorialMat(PAL.bluePale));
bMirror.rotation.z = Math.PI / 2; bMirror.position.set(-11.55, Y_F2 + 2.2, -0.6); addOutline(bMirror, 0.78); grpF2.add(bMirror);
const bMat = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.04, 22), editorialMat(PAL.butter));
bMat.scale.set(1.22, 1, 0.72); bMat.position.set(-8.9, Y_F2 + 0.02, -2.5); bMat.userData.walkFloor = 2; addOutline(bMat, 0.52); grpF2.add(bMat);

// Study Furniture
makeBox(2.2, 0.14, 1.05, PAL.wood, -1.6, Y_F2 + 1.28, -2.1, grpF2, 0.82, null, 0.06, 1);
makeBox(0.14, 1.22, 0.90, PAL.woodDark, -2.55, Y_F2 + 0.61, -2.1, grpF2, 0.76, null, 0.06, 1);
makeBox(0.14, 1.22, 0.90, PAL.woodDark, -0.65, Y_F2 + 0.61, -2.1, grpF2, 0.76, null, 0.06, 1);
makeBox(0.90, 2.5, 2.0, PAL.wood, -3.2, Y_F2 + 1.25, 3.8, grpF2, 0.82, null, 0.10, 1);
const bean = new THREE.Mesh(new THREE.SphereGeometry(0.88, 20, 16), editorialMat(PAL.wisteria));
bean.scale.set(1.1, 0.62, 1.1); bean.position.set(2.0, Y_F2 + 0.34, 3.5); addOutline(bean, 0.88); grpF2.add(bean);
const sRug = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 0.04, 26), editorialMat('#FFFFFF', { map: texStudyRug, washStrength: 0.4, grainStrength: 0.45 }));
sRug.position.set(0, Y_F2 + 0.02, 1.5); sRug.userData.walkFloor = 2; grpF2.add(sRug);
makeBox(2.2, 1.52, 0.07, '#FFFFFF', 0.2, Y_F2 + 2.55, HZ_MIN + 0.18, grpF2, 0.72, { map: texPoster, washStrength: 0.2, grainStrength: 0.3 }, 0.03, 1);

// Bedroom Furniture
addSoftContactShadow(8.95, Y_F2, -4.0, 1.78, 1.78, grpF2, 0.56);
makeBox(2.95, 0.24, 3.1, PAL.wood, 8.95, Y_F2 + 0.52, -4.0, grpF2, 0.82, null, 0.09, 1);
[[7.7, -5.35], [10.2, -5.35], [7.7, -2.65], [10.2, -2.65]].forEach(([lx, lz]) => {
  makeBox(0.22, 0.45, 0.22, PAL.woodDark, lx, Y_F2 + 0.225, lz, grpF2, 0.72, null, 0.07, 1);
});
makeBox(2.85, 0.40, 3.0, PAL.blush, 8.95, Y_F2 + 0.82, -4.0, grpF2, 0.85, null, 0.16, 2);
makeBox(2.88, 0.12, 0.68, PAL.cream, 8.95, Y_F2 + 1.00, -4.55, grpF2, 0.62, null, 0.06, 1);
makeBox(3.05, 1.55, 0.24, PAL.woodDark, 8.95, Y_F2 + 1.02, -5.6, grpF2, 0.82, null, 0.10, 1);
makeBox(1.0, 0.26, 0.68, PAL.cream, 8.28, Y_F2 + 1.10, -5.05, grpF2, 0.72, null, 0.11, 2);
makeBox(1.0, 0.26, 0.68, PAL.cream, 9.62, Y_F2 + 1.10, -5.05, grpF2, 0.72, null, 0.11, 2);
makeBox(1.45, 2.8, 1.0, PAL.wood, 5.2, Y_F2 + 1.4, -5.3, grpF2, 0.82, null, 0.10, 1);
makeBox(0.84, 1.0, 0.76, PAL.butter, 6.65, Y_F2 + 0.5, -5.25, grpF2, 0.8, null, 0.09, 1);
const mStem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.32, 12), editorialMat(PAL.cream));
mStem.position.set(6.65, Y_F2 + 1.16, -5.25); addOutline(mStem, 0.65); grpF2.add(mStem);
const mCap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), editorialMat(PAL.blushDeep, { glowStrength: 0.95 }));
mCap.position.set(6.65, Y_F2 + 1.24, -5.25); addOutline(mCap, 0.72); grpF2.add(mCap);
nightGlowMats.push(mCap.material);
makeBox(1.85, 0.85, 1.1, PAL.blue, 7.9, Y_F2 + 0.425, 3.6, grpF2, 0.82, null, 0.10, 1);
makeBox(1.94, 0.15, 1.18, PAL.butter, 7.9, Y_F2 + 0.82, 3.6, grpF2, 0.78, null, 0.06, 1);

// ---- ROOF & CHIMNEY (matched to expanded 23.6 × 12.8 footprint) ----
const roofHalfD = HZ_MAX + 0.65;
const slopeLen = Math.hypot(roofHalfD, Y_PEAK - Y_EAVES);
const slopeAng = Math.atan2(Y_PEAK - Y_EAVES, roofHalfD);
makeBox(HX * 2 + 1.8, 0.32, slopeLen, '#FFFFFF', 0, (Y_EAVES + Y_PEAK) / 2, -roofHalfD / 2, grpRoofBack, 0.92, { map: texShingles, washStrength: 0.45, grainStrength: 0.55 }, 0.10, 1).rotation.x = -slopeAng;
makeBox(HX * 2 + 1.8, 0.32, slopeLen, '#FFFFFF', 0, (Y_EAVES + Y_PEAK) / 2,  roofHalfD / 2, grpRoofFront, 0.92, { map: texShingles, washStrength: 0.45, grainStrength: 0.55 }, 0.10, 1).rotation.x = slopeAng;
makeBox(1.4, 2.3, 1.4, PAL.clay, -8.8, Y_PEAK - 0.15, -3.2, grpRoofBack, 0.88, null, 0.10, 1);
makeBox(1.66, 0.24, 1.66, PAL.oat, -8.8, Y_PEAK + 1.05, -3.2, grpRoofBack, 0.85, null, 0.08, 1);

function makeGable(x) {
  const sh = new THREE.Shape();
  sh.moveTo(-HZ_MAX - 0.05, 0); sh.lineTo(HZ_MAX + 0.05, 0); sh.lineTo(0, Y_PEAK - Y_EAVES); sh.closePath();
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.28, bevelEnabled: false }), editorialMat(PAL.oat));
  m.rotation.y = Math.PI / 2;
  m.position.set(x - 0.14, Y_EAVES, 0);
  addOutline(m, 0.85);
  return m;
}
grpRoofBack.add(makeGable(-HX), makeGable(HX));

// Cozy soft warm-cream lamp glow halos
const texLampHalo = makeCanvasTex(128, 128, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
  g.addColorStop(0.0, 'rgba(252, 226, 166, 0.58)');
  g.addColorStop(0.5, 'rgba(252, 226, 166, 0.22)');
  g.addColorStop(1.0, 'rgba(252, 226, 166, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}, 1, 1, false);
texLampHalo.wrapS = texLampHalo.wrapT = THREE.ClampToEdgeWrapping;
const lampHalos = [
  [5.1, Y_F1 + 2.48, -5.22, 1.9, grpF1],
  [6.65, Y_F2 + 1.28, -5.28, 1.4, grpF2]
].map(([hx, hy, hz, sc, parent]) => {
  const mat = new THREE.SpriteMaterial({ map: texLampHalo, transparent: true, opacity: 0.0, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.position.set(hx, hy, hz);
  sp.scale.set(sc, sc, 1);
  sp.raycast = () => {};
  parent.add(sp);
  return mat;
});

// Cozy opaque cotton chimney puffs (no see-through BackSide artifact!)
const puffGeo = new THREE.SphereGeometry(0.32, 14, 12);
const puffs = Array.from({ length: 3 }, (_, i) => {
  const m = new THREE.Mesh(puffGeo, editorialMat('#F6F2ED', { washStrength: 0.35, grainStrength: 0.45 }));
  addOutline(m, 0.62);
  grpRoofBack.add(m);
  return { m, t: i / 3 };
});

// ============================================================================
// 7. TRACKABLE 3D ITEMS (CHIBI-COZY ROUNDED SILHOUETTES), FIND ARROW & PADS
// ============================================================================
const itemMeshes = new Map();
const itemState = [];
const undoStack = [];
let selectedItemId = 'bear';
let carryItemId = null;

function addFacePatch(radius, tex, parent, y = 0, z = 0, phiLen = Math.PI * 0.44, thetaStart = Math.PI * 0.34, thetaLen = Math.PI * 0.32) {
  const geo = new THREE.SphereGeometry(radius, 18, 12, Math.PI * 0.5 - phiLen / 2, phiLen, thetaStart, thetaLen);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(0, y, z);
  m.raycast = () => {};
  parent.add(m);
  return m;
}

function buildItemModel(id) {
  const g = new THREE.Group();
  const add = (geo, col, x, y, z, rx = 0, ry = 0, rz = 0, opts = null, outScale = 0.72) => {
    const m = new THREE.Mesh(geo, editorialMat(col, opts));
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    if (outScale > 0) addOutline(m, outScale);
    g.add(m);
    return m;
  };
  switch (id) {
    case 'apple':
      add(new THREE.SphereGeometry(0.28, 16, 14), PAL.apple, 0, 0.26, 0).scale.set(1.06, 0.94, 1.0);
      add(new THREE.CylinderGeometry(0.03, 0.04, 0.16, 8), PAL.ink, 0, 0.54, 0, 0, 0, 0.12, null, 0);
      add(new THREE.SphereGeometry(0.10, 10, 8), PAL.sage, 0.10, 0.55, 0, 0, 0, -0.5, null, 0.55).scale.set(1.2, 0.45, 0.6);
      break;
    case 'banana':
      add(new THREE.TorusGeometry(0.25, 0.085, 10, 18, Math.PI * 0.85), PAL.butter, 0, 0.16, 0, Math.PI / 2, 0, -0.4);
      break;
    case 'mug':
      add(new THREE.CylinderGeometry(0.20, 0.18, 0.38, 16), PAL.blue, 0, 0.19, 0);
      add(new THREE.TorusGeometry(0.11, 0.038, 8, 14, Math.PI), PAL.blue, 0.20, 0.20, 0, 0, 0, -Math.PI / 2);
      add(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 14), PAL.cream, 0, 0.37, 0, 0, 0, 0, null, 0);
      break;
    case 'backpack':
      add(new RoundedBoxGeometry(0.46, 0.54, 0.28, 2, 0.11), PAL.blush, 0, 0.27, 0);
      add(new RoundedBoxGeometry(0.32, 0.24, 0.12, 1, 0.05), PAL.cream, 0, 0.18, 0.16);
      break;
    case 'cap':
      add(new THREE.SphereGeometry(0.27, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), PAL.blush, 0, 0.05, 0);
      add(new RoundedBoxGeometry(0.36, 0.06, 0.28, 1, 0.03), PAL.blushDeep, 0, 0.04, 0.22);
      add(new THREE.SphereGeometry(0.05, 10, 8), PAL.cream, 0, 0.32, 0, 0, 0, 0, null, 0.45);
      break;
    case 'remote':
      add(new RoundedBoxGeometry(0.20, 0.09, 0.46, 1, 0.04), PAL.inkSoft, 0, 0.045, 0);
      add(new THREE.SphereGeometry(0.045, 10, 8), PAL.blushDeep, 0, 0.095, -0.10, 0, 0, 0, null, 0);
      add(new THREE.SphereGeometry(0.032, 8, 8), PAL.cream, -0.04, 0.09, 0.04, 0, 0, 0, null, 0);
      add(new THREE.SphereGeometry(0.032, 8, 8), PAL.cream,  0.04, 0.09, 0.04, 0, 0, 0, null, 0);
      break;
    case 'console':
      add(new RoundedBoxGeometry(0.58, 0.09, 0.28, 1, 0.04), PAL.inkSoft, 0, 0.045, 0);
      add(new RoundedBoxGeometry(0.15, 0.10, 0.28, 1, 0.04), PAL.blue, -0.34, 0.05, 0);
      add(new RoundedBoxGeometry(0.15, 0.10, 0.28, 1, 0.04), PAL.blush, 0.34, 0.05, 0);
      break;
    case 'cat': {
      add(new THREE.SphereGeometry(0.30, 16, 14), PAL.cat, 0, 0.21, 0).scale.set(1.16, 0.72, 0.94);
      const head = add(new THREE.SphereGeometry(0.23, 16, 14), PAL.cat, 0.24, 0.35, 0);
      head.rotation.y = Math.PI * 0.2;
      addFacePatch(0.236, texCatFace, head, 0, 0, Math.PI * 0.56, Math.PI * 0.34, Math.PI * 0.34);
      add(new THREE.ConeGeometry(0.08, 0.15, 8), PAL.cat, 0.18, 0.54, -0.11);
      add(new THREE.ConeGeometry(0.08, 0.15, 8), PAL.cat, 0.18, 0.54,  0.11);
      add(new THREE.TorusGeometry(0.18, 0.052, 8, 14, Math.PI), PAL.cat, -0.33, 0.24, 0, Math.PI / 2, 0, 0.5);
      break;
    }
    case 'duck':
      add(new THREE.SphereGeometry(0.24, 16, 14), PAL.butter, 0, 0.18, 0).scale.set(1.2, 0.85, 0.96);
      add(new THREE.SphereGeometry(0.18, 16, 14), PAL.butter, 0.16, 0.38, 0);
      add(new THREE.ConeGeometry(0.075, 0.14, 10), PAL.blushDeep, 0.32, 0.36, 0, 0, 0, -Math.PI / 2, null, 0.55);
      // Cute cocoa dot eyes on duck
      [-0.08, 0.08].forEach(ez => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), new THREE.MeshBasicMaterial({ color: PAL.ink }));
        eye.position.set(0.29, 0.42, ez);
        g.add(eye);
      });
      break;
    case 'toothbrush':
      add(new THREE.CylinderGeometry(0.14, 0.12, 0.28, 14), PAL.bluePale, 0, 0.14, 0);
      add(new THREE.CylinderGeometry(0.036, 0.036, 0.44, 10), PAL.blush, 0.02, 0.34, 0, 0, 0, -0.25);
      add(new RoundedBoxGeometry(0.13, 0.08, 0.07, 1, 0.03), PAL.cream, 0.11, 0.52, 0, 0, 0, 0, null, 0.55);
      break;
    case 'book':
      add(new RoundedBoxGeometry(0.46, 0.14, 0.36, 1, 0.04), PAL.wisteria, 0, 0.07, 0);
      add(new RoundedBoxGeometry(0.42, 0.09, 0.32, 1, 0.03), PAL.cream, 0.02, 0.07, 0, 0, 0, 0, null, 0.4);
      break;
    case 'key':
      add(new THREE.TorusGeometry(0.18, 0.056, 10, 18), PAL.butterDeep, -0.2, 0.10, 0, Math.PI / 2, 0, 0);
      add(new RoundedBoxGeometry(0.42, 0.065, 0.09, 1, 0.03), PAL.butterDeep, 0.14, 0.07, 0);
      add(new RoundedBoxGeometry(0.07, 0.065, 0.14, 1, 0.03), PAL.butterDeep, 0.28, 0.07, 0.09);
      break;
    case 'bear': {
      add(new THREE.SphereGeometry(0.26, 16, 14), PAL.bear, 0, 0.24, 0).scale.set(1.06, 0.96, 0.95);
      const head = add(new THREE.SphereGeometry(0.24, 18, 16), PAL.bear, 0, 0.56, 0);
      addFacePatch(0.246, texBearFace, head, 0, 0, Math.PI * 0.56, Math.PI * 0.34, Math.PI * 0.34);
      add(new THREE.SphereGeometry(0.088, 12, 10), PAL.bear, -0.17, 0.74, 0);
      add(new THREE.SphereGeometry(0.088, 12, 10), PAL.bear,  0.17, 0.74, 0);
      add(new THREE.SphereGeometry(0.075, 10, 8), PAL.snout, 0, 0.51, 0.20, 0, 0, 0, null, 0);
      break;
    }
    case 'robot': {
      add(new RoundedBoxGeometry(0.32, 0.32, 0.24, 2, 0.08), PAL.blue, 0, 0.26, 0);
      const head = add(new RoundedBoxGeometry(0.30, 0.26, 0.24, 2, 0.08), PAL.blueLight, 0, 0.56, 0);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.18), new THREE.MeshBasicMaterial({ map: texRobotFace, transparent: true }));
      scr.position.set(0, 0, 0.125);
      head.add(scr);
      add(new THREE.SphereGeometry(0.055, 10, 8), PAL.butter, 0, 0.74, 0, 0, 0, 0, null, 0.5);
      break;
    }
    case 'can':
      add(new THREE.CylinderGeometry(0.20, 0.24, 0.38, 14), PAL.sage, 0, 0.19, 0);
      add(new THREE.CylinderGeometry(0.04, 0.068, 0.34, 10), PAL.sageDeep, 0.26, 0.25, 0, 0, 0, -0.8);
      add(new THREE.TorusGeometry(0.14, 0.032, 8, 14, Math.PI), PAL.sageDeep, -0.18, 0.24, 0, 0, 0, Math.PI / 2);
      break;
    case 'football': {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 16), editorialMat('#FFFFFF', { map: texFootball, washStrength: 0.3, grainStrength: 0.4 }));
      ball.position.y = 0.28; addOutline(ball, 0.76); g.add(ball);
      break;
    }
    default:
      break;
  }
  g.traverse(c => { if (c.isMesh && c.name !== 'outline') c.userData.itemId = id; });
  return g;
}

// Bouncing rounded editorial find pointer arrow
const findArrow = new THREE.Group();
let findArrowBaseY = 2.0;
const arrCone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.50, 14), editorialMat(PAL.blushDeep));
arrCone.rotation.x = Math.PI; arrCone.position.y = 0.26; addOutline(arrCone, 0.78); findArrow.add(arrCone);
const arrStem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.44, 12), editorialMat(PAL.blushDeep));
arrStem.position.y = 0.64; addOutline(arrStem, 0.78); findArrow.add(arrStem);
findArrow.visible = false;
scene.add(findArrow);

// Soft watercolor teleport FX
const fxBeamGeo = new THREE.CylinderGeometry(0.32, 0.46, 3.4, 18, 1, true);
const fxRingGeo = new THREE.RingGeometry(0.24, 0.42, 24);
const fxBubbleGeo = new THREE.SphereGeometry(0.22, 10, 8);
const activeEffects = [];

function spawnTeleportEffect(x, y, z, color = PAL.sage) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);

  const beam = new THREE.Mesh(
    fxBeamGeo,
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.position.y = 1.7;
  grp.add(beam);

  const ring = new THREE.Mesh(
    fxRingGeo,
    new THREE.MeshBasicMaterial({ color: PAL.cream, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  grp.add(ring);

  const bubbles = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const b = new THREE.Mesh(
      fxBubbleGeo,
      new THREE.MeshBasicMaterial({ color: PAL.blushLight, transparent: true, opacity: 0.85 })
    );
    b.position.set(0, 0.25, 0);
    grp.add(b);
    bubbles.push({ m: b, vx: Math.cos(ang) * 1.4, vy: 0.8 + Math.random() * 0.8, vz: Math.sin(ang) * 1.4 });
  }
  grpEffects.add(grp);
  activeEffects.push({ grp, beam, ring, bubbles, age: 0, dur: 0.72 });
}

// 34 soft dashed-cocoa editorial landing pads
const padDiscGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.05, 22);
const padRingGeo = new THREE.PlaneGeometry(1.22, 1.22);
const padRingMat = new THREE.MeshBasicMaterial({ map: texPadRing, transparent: true, depthWrite: false });
const padMeshes = ANCHORS.map(a => {
  const pad = new THREE.Group();
  pad.position.set(a.x, a.y + 0.06, a.z);
  const disc = new THREE.Mesh(padDiscGeo, new THREE.MeshBasicMaterial({ color: PAL.sage, transparent: true, opacity: 0.92 }));
  const ring = new THREE.Mesh(padRingGeo, padRingMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  ring.raycast = () => {};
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
    if (it.id !== selectedItemId && it.id !== carryItemId && it.id !== dragItemId) occupiedAnchors.add(it.anchorId);
  }
  for (let i = 0; i < padMeshes.length; i++) {
    const pad = padMeshes[i];
    const a = pad.userData.anchor;
    const isSpotMatch = spotlightPrep && a.prep === spotlightPrep;
    const isTarget = (dragSnapAnchorId === a.id) || (quizMode && quizTask?.type === 'move' && quizTask.targetAnchorId === a.id && !spotlightPrep);
    const isVisibleFloor = currentView === 'floor1' ? a.floor <= 1 : (currentView === 'floor2' ? a.floor === 2 : true);
    pad.visible = isVisibleFloor && (!spotlightPrep || isSpotMatch || dragItemId !== null);
    let col = occupiedAnchors.has(a.id) ? PAL.blushDeep : (a.floor === 2 ? PAL.wisteria : (a.floor === 0 ? PAL.sage : PAL.blueLight));
    if (isSpotMatch) col = PAL.butter;
    if (isTarget) col = PAL.sage;
    pad.userData.disc.material.color.set(col);
    pad.userData.disc.material.opacity = isTarget ? 0.98 : (isSpotMatch ? 0.95 : (spotlightPrep ? 0.25 : 0.86));
  }
}

// Soft floating proximity ring around nearest reachable item (or drop spot when carrying)
const proxRing = new THREE.Mesh(
  new THREE.RingGeometry(0.42, 0.56, 28),
  new THREE.MeshBasicMaterial({ color: PAL.blue, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
);
proxRing.rotation.x = -Math.PI / 2;
proxRing.visible = false;
proxRing.raycast = () => {};
scene.add(proxRing);

// Soft drag hover shadow shown under dragged item
const dragShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(0.95, 0.95),
  new THREE.MeshBasicMaterial({ map: texSoftContact, transparent: true, opacity: 0.85, depthWrite: false })
);
dragShadow.rotation.x = -Math.PI / 2;
dragShadow.visible = false;
dragShadow.raycast = () => {};
scene.add(dragShadow);

// ============================================================================
// 8. CHIBI-ADJACENT FRIENDLY AVATAR & NAVIGATION
// ============================================================================
function createAvatar() {
  const root = new THREE.Group();
  // Ultra-soft radial watercolor contact shading tucked under avatar
  addSoftContactShadow(0, 0, 0, 0.56, 0.48, root, 0.88);

  const body = new THREE.Group();
  root.add(body);

  // Cozy rounded sweater torso (Muted Dusty Blue #8DA9BA)
  const torso = new THREE.Mesh(new RoundedBoxGeometry(0.60, 0.64, 0.44, 2, 0.18), editorialMat(PAL.blue));
  torso.position.y = 0.94;
  addOutline(torso, 0.88);
  body.add(torso);

  // Tiny soft cream collar rim
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.055, 8, 18), editorialMat(PAL.cream));
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.25, 0.01);
  addOutline(collar, 0.55);
  body.add(collar);

  // Cute rounded backpack (Soft Rose Blush #E8B2A2)
  const pack = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.46, 0.24, 2, 0.11), editorialMat(PAL.blush));
  pack.position.set(0, 0.98, -0.28);
  addOutline(pack, 0.82);
  body.add(pack);
  const packPocket = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.16, 0.08, 1, 0.04), editorialMat(PAL.cream));
  packPocket.position.set(0, 0.89, -0.40);
  addOutline(packPocket, 0.55);
  body.add(packPocket);

  // Chibi-adjacent larger rounded head (warm peach + cocoa hair + minimalist dot eyes, tiny smile, blush)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.44, 24, 20), editorialMat(PAL.peach));
  head.scale.set(1.06, 0.95, 0.98);
  addOutline(head, 0.92);
  headGroup.add(head);

  // Minimalist curved face decal (dot eyes #59463C, gentle smile, blush #E8B2A2)
  const faceShell = addFacePatch(0.448, texAvatarFace, headGroup, -0.02, 0, Math.PI * 0.44, Math.PI * 0.34, Math.PI * 0.34);
  faceShell.scale.set(1.06, 0.95, 0.98);

  // Cozy rounded cocoa bob hair cap + soft side puffs
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.465, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
    editorialMat(PAL.hair)
  );
  hair.scale.set(1.07, 0.98, 1.02);
  hair.position.set(0, 0.05, -0.03);
  hair.rotation.x = -0.22;
  addOutline(hair, 0.88);
  headGroup.add(hair);

  // Rounded hair tuft/ahoge for wholesome editorial silhouette
  const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), editorialMat(PAL.hair));
  tuft.scale.set(0.85, 1.25, 0.85);
  tuft.position.set(0.06, 0.48, -0.02);
  tuft.rotation.z = -0.3;
  addOutline(tuft, 0.65);
  headGroup.add(tuft);
  body.add(headGroup);

  // Rounded capsule arms + soft peach mitten hands
  const armL = new THREE.Group(); armL.position.set(-0.37, 1.16, 0);
  const aLMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.28, 6, 12), editorialMat(PAL.blue));
  aLMesh.position.y = -0.18; addOutline(aLMesh, 0.78); armL.add(aLMesh);
  const hL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), editorialMat(PAL.peach));
  hL.position.y = -0.38; addOutline(hL, 0.65); armL.add(hL);
  body.add(armL);

  const armR = new THREE.Group(); armR.position.set(0.37, 1.16, 0);
  const aRMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.28, 6, 12), editorialMat(PAL.blue));
  aRMesh.position.y = -0.18; addOutline(aRMesh, 0.78); armR.add(aRMesh);
  const hR = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), editorialMat(PAL.peach));
  hR.position.y = -0.38; addOutline(hR, 0.65); armR.add(hR);
  const carrySlot = new THREE.Group();
  carrySlot.position.set(0, -0.34, 0.42);
  armR.add(carrySlot);
  body.add(armR);

  // Short rounded chibi legs + soft cocoa slip-on shoes
  const legL = new THREE.Group(); legL.position.set(-0.15, 0.62, 0);
  const lLMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.28, 6, 12), editorialMat(PAL.inkSoft));
  lLMesh.position.y = -0.22; addOutline(lLMesh, 0.78); legL.add(lLMesh);
  const sL = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.16, 0.34, 2, 0.07), editorialMat(PAL.blushDeep));
  sL.position.set(0, -0.52, 0.06); addOutline(sL, 0.72); legL.add(sL);
  body.add(legL);

  const legR = new THREE.Group(); legR.position.set(0.15, 0.62, 0);
  const lRMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.28, 6, 12), editorialMat(PAL.inkSoft));
  lRMesh.position.y = -0.22; addOutline(lRMesh, 0.78); legR.add(lRMesh);
  const sR = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.16, 0.34, 2, 0.07), editorialMat(PAL.blushDeep));
  sR.position.set(0, -0.52, 0.06); addOutline(sR, 0.72); legR.add(sR);
  body.add(legR);

  root.position.set(0, Y_F1, 2.2);
  scene.add(root);
  return { root, body, armL, armR, legL, legR, carrySlot, yaw: 0, phase: 0, waypoints: [], speed: 5.2 };
}

const avatar = createAvatar();

// ============================================================================
// 8b. WALL, DOORWAY, FENCE, STAIRWELL & FURNITURE COLLISION SYSTEM
// ============================================================================
const aabb = (xMin, xMax, zMin, zMax, cond = null) => ({ type: 'box', xMin, xMax, zMin, zMax, cond });
const circ = (x, z, r, cond = null) => ({ type: 'circle', x, z, r, cond });
const halfW = WALL_T / 2;

const COLLIDERS_F1 = [
  // Exterior rear, left, right walls (always solid on Floor 1 inside house)
  aabb(-HX - halfW, HX + halfW, HZ_MIN - halfW, HZ_MIN + halfW),
  aabb(-HX - halfW, -HX + halfW, HZ_MIN - halfW, HZ_MAX + halfW),
  aabb(HX - halfW, HX + halfW, HZ_MIN - halfW, HZ_MAX + halfW),
  // Front wall left & right of wide 2.8-unit front doorway (-1.4 .. +1.4)
  aabb(-HX - halfW, -DOOR_HALF_W, HZ_MAX - halfW, HZ_MAX + halfW),
  aabb(DOOR_HALF_W, HX + halfW, HZ_MAX - halfW, HZ_MAX + halfW),
  // Front door blocks only when Full House view shows it closed
  aabb(-DOOR_HALF_W, DOOR_HALF_W, HZ_MAX - halfW, HZ_MAX + halfW, () => currentView === 'full' && !frontDoorOpen),

  // Interior divider walls x = ±DX with wide 3.4-unit open archways (ARCH_Z_MIN .. ARCH_Z_MAX)
  aabb(-DX - halfW, -DX + halfW, HZ_MIN, ARCH_Z_MIN),
  aabb(-DX - halfW, -DX + halfW, ARCH_Z_MAX, HZ_MAX),
  aabb(DX - halfW, DX + halfW, HZ_MIN, ARCH_Z_MIN),
  aabb(DX - halfW, DX + halfW, ARCH_Z_MAX, HZ_MAX),

  // Kitchen furniture
  aabb(-11.35, -5.04, -6.2, -4.92), // counter + stove
  aabb(-10.88, -9.62, -2.55, -1.25), // retro fridge
  circ(-7.4, 2.3, 1.24),             // round dining table
  aabb(-9.4, -8.6, 1.9, 2.7),        // left chair
  aabb(-6.2, -5.4, 1.9, 2.7),        // right chair

  // Hallway furniture & stairs under-side guard (only guards tall upper-right side so bottom entry x = STAIR_X_START stays 100% open!)
  aabb(-3.55, -1.95, 3.66, 4.54),    // shoe bench
  aabb(STAIR_X_START + 1.0, STAIR_X_END + 0.12, STAIR_Z_MIN - 0.12, STAIR_Z_MAX + 0.12, () => !(avatar.root.position.z >= STAIR_Z_MIN && avatar.root.position.z <= STAIR_Z_MAX && avatar.root.position.x <= STAIR_X_END + 0.25 && avatar.root.position.y >= Y_F1 + 0.05)),

  // Living Room furniture
  aabb(6.08, 9.52, -5.38, -4.02),    // sofa
  aabb(6.8, 8.8, -1.86, -0.74),      // coffee table
  circ(5.5, 1.9, 0.78),              // armchair
  aabb(10.4, 11.42, -0.92, 2.12),    // TV stand
  circ(5.1, -5.2, 0.36),             // floor lamp

  // Garden trees, bench, mailbox & planter
  circ(-14.0, 2.5, 0.65),            // apple tree trunk
  circ(14.0, -4.0, 0.56),            // second tree trunk
  aabb(-10.02, -7.58, 9.02, 9.98),   // garden bench
  circ(3.3, 10.2, 0.35),             // mailbox post
  aabb(6.7, 10.5, 8.84, 10.16)       // tulip planter box
];

const COLLIDERS_F2 = [
  // Exterior Floor 2 walls (keep avatar safely inside rooms)
  aabb(-HX - halfW, HX + halfW, HZ_MIN - halfW, HZ_MIN + halfW),
  aabb(-HX - halfW, -HX + halfW, HZ_MIN - halfW, HZ_MAX + halfW),
  aabb(-HX - halfW, HX + halfW, HZ_MAX - halfW, HZ_MAX + halfW),
  // Right wall with wide 2.6-unit Balcony doorway (-1.3 .. +1.3)
  aabb(HX - halfW, HX + halfW, HZ_MIN, -BALC_DOOR_HALF),
  aabb(HX - halfW, HX + halfW, BALC_DOOR_HALF, HZ_MAX),
  // Balcony perimeter railings
  aabb(HX, BALC_X_MAX, BALC_Z_MIN - 0.15, BALC_Z_MIN + 0.18),
  aabb(HX, BALC_X_MAX, BALC_Z_MAX - 0.18, BALC_Z_MAX + 0.15),
  aabb(BALC_X_MAX - 0.22, BALC_X_MAX + 0.15, BALC_Z_MIN, BALC_Z_MAX),
  circ(13.8, -1.3, 0.34), // balcony flower pot

  // Interior divider walls x = ±DX with wide open archways
  aabb(-DX - halfW, -DX + halfW, HZ_MIN, ARCH_Z_MIN),
  aabb(-DX - halfW, -DX + halfW, ARCH_Z_MAX, HZ_MAX),
  aabb(DX - halfW, DX + halfW, HZ_MIN, ARCH_Z_MIN),
  aabb(DX - halfW, DX + halfW, ARCH_Z_MAX, HZ_MAX),

  // Stairwell safety banister (prevents walking off the floor opening; descend via x = STAIR_X_END)
  aabb(STAIR_X_START - 0.15, STAIR_X_END + 0.08, STAIR_Z_MAX - 0.06, STAIR_Z_MAX + 0.20),
  aabb(STAIR_X_START - 0.18, STAIR_X_START + 0.06, STAIR_Z_MIN - 0.1, STAIR_Z_MAX + 0.2),

  // Bathroom furniture
  aabb(-10.22, -7.58, -5.52, -4.08), // bathtub
  aabb(-5.82, -4.98, -5.48, -4.42),  // toilet
  aabb(-11.45, -10.25, -1.44, 0.24), // sink vanity

  // Study furniture
  aabb(-2.72, -0.48, -2.65, -1.55),  // study desk
  aabb(-3.66, -2.74, 2.78, 4.82),    // bookshelf
  circ(2.0, 3.5, 0.88),              // beanbag

  // Bedroom furniture
  aabb(7.46, 10.44, -5.58, -2.44),   // bed
  aabb(4.46, 5.94, -5.82, -4.78),    // wardrobe
  aabb(6.22, 7.08, -5.65, -4.85),    // nightstand
  aabb(6.95, 8.85, 3.04, 4.16)       // toy box
];

function pushOutCircleAABB(pos, c, r) {
  const cx = Math.max(c.xMin, Math.min(pos.x, c.xMax));
  const cz = Math.max(c.zMin, Math.min(pos.z, c.zMax));
  const dx = pos.x - cx;
  const dz = pos.z - cz;
  const distSq = dx * dx + dz * dz;
  if (distSq >= r * r) return;
  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const push = r - dist;
    pos.x += (dx / dist) * push;
    pos.z += (dz / dist) * push;
  } else {
    // Center is inside box — push out nearest side cleanly
    const penL = pos.x - c.xMin;
    const penR = c.xMax - pos.x;
    const penT = pos.z - c.zMin;
    const penB = c.zMax - pos.z;
    const m = Math.min(penL, penR, penT, penB);
    if (m === penL) pos.x = c.xMin - r;
    else if (m === penR) pos.x = c.xMax + r;
    else if (m === penT) pos.z = c.zMin - r;
    else pos.z = c.zMax + r;
  }
}

function pushOutCircleCircle(pos, c, r) {
  const dx = pos.x - c.x;
  const dz = pos.z - c.z;
  const minDist = r + c.r;
  const distSq = dx * dx + dz * dz;
  if (distSq >= minDist * minDist) return;
  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const push = minDist - dist;
    pos.x += (dx / dist) * push;
    pos.z += (dz / dist) * push;
  } else {
    pos.z += minDist;
  }
}

function resolveCollisions(x, y, z, allowStairs = false) {
  const pos = { x, z };
  const onStairCorridor =
    allowStairs &&
    x >= STAIR_X_START - 0.65 &&
    x <= STAIR_X_END + 0.65 &&
    z >= STAIR_Z_MIN - 0.1 &&
    z <= STAIR_Z_MAX + 0.1;

  if (onStairCorridor) {
    // Keep avatar comfortably centered inside the stair lane while ascending/descending
    pos.z = Math.max(STAIR_Z_MIN + AV_R * 0.72, Math.min(STAIR_Z_MAX - AV_R * 0.72, pos.z));
    return pos;
  }

  const isF2 = y > 2.4;
  const list = isF2 ? COLLIDERS_F2 : COLLIDERS_F1;
  for (let pass = 0; pass < 2; pass++) {
    // Outer island fence boundary (Floor 1 & Yard)
    if (!isF2) {
      pos.x = Math.max(-YARD_X_LIM + AV_R, Math.min(YARD_X_LIM - AV_R, pos.x));
      pos.z = Math.max(YARD_Z_MIN + AV_R, Math.min(YARD_Z_MAX - AV_R, pos.z));
    } else {
      const maxX = (pos.z > BALC_Z_MIN && pos.z < BALC_Z_MAX) ? BALC_X_MAX - AV_R : HX - AV_R;
      pos.x = Math.max(-HX + AV_R, Math.min(maxX, pos.x));
      pos.z = Math.max(HZ_MIN + AV_R, Math.min(HZ_MAX - AV_R, pos.z));
    }
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.cond && !c.cond()) continue;
      if (c.type === 'box') pushOutCircleAABB(pos, c, AV_R);
      else pushOutCircleCircle(pos, c, AV_R);
    }
  }
  return pos;
}

const walkMarker = new THREE.Mesh(
  new THREE.RingGeometry(0.32, 0.46, 24),
  new THREE.MeshBasicMaterial({ color: PAL.blushDeep, side: THREE.DoubleSide })
);
walkMarker.rotation.x = -Math.PI / 2;
walkMarker.visible = false;
scene.add(walkMarker);

// Route cleanly through interior archways (x = ±DX), front door (x = 0, z = HZ_MAX) and balcony door (x = HX, z = 0)
function appendHorizontalRoute(pts, sx, sz, dx, dz, y) {
  const archZ = 1.0;
  const isF1 = y < 2.4;

  const pushRoomSteps = (ax, az, bx, bz) => {
    const insideA = az <= HZ_MAX && ax >= -HX && ax <= HX && az >= HZ_MIN;
    const insideB = bz <= HZ_MAX && bx >= -HX && bx <= HX && bz >= HZ_MIN;

    if (isF1 && !insideA && insideB) {
      pts.push({ x: 0, y: Y_GROUND, z: HZ_MAX + 1.0 });
      pts.push({ x: 0, y: Y_F1, z: HZ_MAX - 0.8 });
      if (Math.abs(bx) > DX) pts.push({ x: bx < 0 ? -DX : DX, y: Y_F1, z: archZ });
      return;
    }
    if (isF1 && insideA && !insideB) {
      if (Math.abs(ax) > DX) pts.push({ x: ax < 0 ? -DX : DX, y: Y_F1, z: archZ });
      pts.push({ x: 0, y: Y_F1, z: HZ_MAX - 0.8 });
      pts.push({ x: 0, y: Y_GROUND, z: HZ_MAX + 1.0 });
      return;
    }
    if (!isF1 && ax <= HX && bx > HX) {
      if (ax < DX) pts.push({ x: DX, y: Y_F2, z: archZ });
      pts.push({ x: HX - 0.7, y: Y_F2, z: 0.0 });
      pts.push({ x: HX + 0.7, y: Y_F2, z: 0.0 });
      return;
    }
    if (!isF1 && ax > HX && bx <= HX) {
      pts.push({ x: HX + 0.7, y: Y_F2, z: 0.0 });
      pts.push({ x: HX - 0.7, y: Y_F2, z: 0.0 });
      if (bx < DX) pts.push({ x: DX, y: Y_F2, z: archZ });
      return;
    }
    if (insideA && insideB) {
      const rmA = ax < -DX ? -1 : (ax > DX ? 1 : 0);
      const rmB = bx < -DX ? -1 : (bx > DX ? 1 : 0);
      if (rmA !== rmB) {
        if ((rmA === -1 && rmB === 1) || (rmA === 1 && rmB === -1)) {
          pts.push({ x: rmA < 0 ? -DX : DX, y, z: archZ });
          pts.push({ x: rmB < 0 ? -DX : DX, y, z: archZ });
        } else {
          const crossX = (rmA === -1 || rmB === -1) ? -DX : DX;
          pts.push({ x: crossX, y, z: archZ });
        }
      }
    }
  };
  pushRoomSteps(sx, sz, dx, dz);
}

function walkAvatarTo(tx, ty, tz) {
  const currFloor = avatar.root.position.y > 2.4 ? 2 : 1;
  const destIsBalc = ty > 2.4 && tx > HX;
  const destFloor = ty > 2.4 ? 2 : (tz > HZ_MAX || tx < -HX || tx > HX || tz < HZ_MIN ? 0 : 1);
  const destY = destFloor === 2 ? Y_F2 : (destFloor === 0 ? Y_GROUND : Y_F1);

  // Nudge click destination outside solid colliders so avatar never gets stuck pushing a wall/table
  const cleanDest = resolveCollisions(tx, destY, tz, false);
  const fx = cleanDest.x;
  const fz = cleanDest.z;
  const pts = [];

  if (currFloor === 1 && destFloor === 2) {
    // Route into Hallway bottom of stairs, up the stairs, step cleanly south of the banister, then into destination room
    appendHorizontalRoute(pts, avatar.root.position.x, avatar.root.position.z, -3.0, STAIR_Z_MID, Y_F1);
    pts.push({ x: -3.0, y: Y_F1, z: STAIR_Z_MID });
    pts.push({ x: STAIR_X_START, y: Y_F1, z: STAIR_Z_MID });
    pts.push({ x: STAIR_X_END, y: Y_F2, z: STAIR_Z_MID });
    pts.push({ x: 3.1, y: Y_F2, z: STAIR_Z_MID });
    if (fx < 2.6 || fz > -3.0) {
      pts.push({ x: 3.1, y: Y_F2, z: -2.5 });
      appendHorizontalRoute(pts, 3.1, -2.5, fx, fz, Y_F2);
    } else {
      appendHorizontalRoute(pts, 3.1, STAIR_Z_MID, fx, fz, Y_F2);
    }
  } else if (currFloor === 2 && (destFloor === 1 || destFloor === 0)) {
    const startX = avatar.root.position.x;
    const startZ = avatar.root.position.z;
    if (startX < 2.6 || startZ > -3.0) {
      appendHorizontalRoute(pts, startX, startZ, 3.1, -2.5, Y_F2);
      pts.push({ x: 3.1, y: Y_F2, z: -2.5 });
    } else {
      appendHorizontalRoute(pts, startX, startZ, 3.1, STAIR_Z_MID, Y_F2);
    }
    pts.push({ x: 3.1, y: Y_F2, z: STAIR_Z_MID });
    pts.push({ x: STAIR_X_END, y: Y_F2, z: STAIR_Z_MID });
    pts.push({ x: STAIR_X_START, y: Y_F1, z: STAIR_Z_MID });
    pts.push({ x: -3.0, y: Y_F1, z: STAIR_Z_MID });
    if (fx > -2.5 && fz < -3.0) {
      pts.push({ x: -3.0, y: Y_F1, z: -2.5 });
      appendHorizontalRoute(pts, -3.0, -2.5, fx, fz, destY);
    } else {
      appendHorizontalRoute(pts, -3.0, STAIR_Z_MID, fx, fz, destY);
    }
  } else {
    appendHorizontalRoute(pts, avatar.root.position.x, avatar.root.position.z, fx, fz, destY);
  }

  // If heading into closed front door in Full House view, gently open it for convenience
  if (currentView === 'full' && !frontDoorOpen && destFloor === 0 && avatar.root.position.z <= HZ_MAX) {
    frontDoorOpen = true;
    showToast('Opened the Front Door!');
  }

  if (!destIsBalc && destFloor === 2) {
    pts.push({ x: Math.min(HX - AV_R, fx), y: Y_F2, z: fz });
  } else {
    pts.push({ x: fx, y: destY, z: fz });
  }

  avatar.waypoints = pts;
  const last = pts[pts.length - 1];
  walkMarker.position.set(last.x, last.y + 0.05, last.z);
  walkMarker.visible = true;
  sfxClick();
}

// ============================================================================
// 9. STATE, SMART PROXIMITY PICKUP/DROP, QUIZ MODE, SPOTLIGHT & PERSISTENCE
// ============================================================================
const ALL_PREPS = ['in', 'on', 'under', 'next to', 'in front of', 'at'];
let currentView = 'dollhouse';
let currentMood = 'day';
let labelMode = 'rooms';
let sentenceVisible = true;
let activeFilter = 'all';
let mmFloor = 1;
let teleportMode = false;
let spotlightPrep = null;
let lastRoomId = '';
let saveTimer = null;
const bounceAnims = new Map();

// Smart pickup / drop tracking (prevents re-grabbing the item just dropped!)
let lastDroppedItemId = null;
let lastDroppedX = 0;
let lastDroppedZ = 0;
let nearbyItemId = null;
let dropPreviewAnchorId = null;

// Direct 3D drag-and-drop state
let dragCandidate = null;
let dragItemId = null;
let dragSnapAnchorId = null;
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const dragHitPt = new THREE.Vector3();

// Smooth camera gliding (yields immediately to user orbit/zoom)
let camGoalPos = null;
let camGoalTgt = null;
controls.addEventListener('start', () => {
  camGoalPos = null;
  camGoalTgt = null;
});

function glideCamera(pos, tgt) {
  camGoalPos = pos.clone();
  camGoalTgt = tgt.clone();
}

// Interactive Preposition Quiz Challenge Mode
let quizMode = false;
let quizStreak = 0;
let quizTask = null;
let quizAdvanceTimer = null;
let quizFeedback = '';

function clearQuizTimer() {
  if (quizAdvanceTimer) {
    clearTimeout(quizAdvanceTimer);
    quizAdvanceTimer = null;
  }
}

function getFloorOfY(y) {
  return y > 2.2 ? 2 : 1;
}

function isItemVisibleInView(a) {
  return currentView === 'floor1' ? a.floor <= 1 : (currentView === 'floor2' ? a.floor === 2 : true);
}

function syncPadVisibility() {
  grpPads.visible = teleportMode || dragItemId !== null || Boolean(spotlightPrep) || (quizMode && quizTask?.type === 'move');
  refreshPadColors();
}

function getNearestPickupCandidate(allowLastDropped = false) {
  const ax = avatar.root.position.x;
  const ay = avatar.root.position.y;
  const az = avatar.root.position.z;
  const avFloor = getFloorOfY(ay);
  const candidates = [];

  for (let i = 0; i < itemState.length; i++) {
    const it = itemState[i];
    if (it.id === carryItemId) continue;
    const a = getAnchorById(it.anchorId);
    if (!isItemVisibleInView(a)) continue;
    const itemFloor = a.floor === 2 ? 2 : 1;
    const sameFloor = itemFloor === avFloor;
    const distXZ = Math.hypot(a.x - ax, a.z - az);
    const weightedDist = distXZ + (sameFloor ? 0 : 12.0);
    candidates.push({ id: it.id, anchor: a, distXZ, sameFloor, weightedDist });
  }
  candidates.sort((u, v) => u.weightedDist - v.weightedDist);
  if (candidates.length === 0) return null;

  // If the user just dropped an item and another item is reachable nearby, grab the OTHER nearest item!
  if (!allowLastDropped && lastDroppedItemId && candidates[0].id === lastDroppedItemId) {
    const alt = candidates.find(c => c.id !== lastDroppedItemId && c.sameFloor && c.distXZ <= 4.8);
    if (alt) return alt;
  }
  return candidates[0];
}

function getStandSpotNearAnchor(a) {
  let sx = a.x;
  let sz = a.z;
  // Clean, collision-free stand spots right next to each piece of furniture
  if (a.insideFridge) { sx = -8.6; sz = -1.9; }
  else if (a.id === 'k_counter') { sz = -4.0; }
  else if (a.id === 'k_table' || a.id === 'k_under_table') { sz = 4.2; }
  else if (a.id === 'h_bench') { sx = -1.15; }
  else if (a.id === 'h_under_stairs') { sx = 2.9; sz = -3.1; }
  else if (a.id === 'l_sofa') { sz = -3.2; }
  else if (a.id === 'l_coffee' || a.id === 'l_under_coffee') { sz = 0.05; }
  else if (a.id === 'l_armchair') { sx = 6.9; }
  else if (a.id === 'l_tv_stand') { sx = 9.5; }
  else if (a.id === 'ba_tub') { sz = -3.1; }
  else if (a.id === 'ba_sink') { sx = -9.2; }
  else if (a.id === 's_desk' || a.id === 's_under_desk') { sz = -0.65; }
  else if (a.id === 's_beanbag') { sx = 0.5; }
  else if (a.id === 'be_bed' || a.id === 'be_under_bed') { sx = 6.5; sz = -1.6; }
  else if (a.id === 'be_nightstand') { sz = -3.8; }
  else if (a.id === 'be_toybox') { sz = 2.0; }
  else if (a.id === 'g_bench') { sz = 8.1; }
  else if (a.id === 'g_tree') { sx = -12.6; sz = 3.6; }
  else if (a.id === 'g_mailbox') { sx = 4.6; sz = 10.2; }
  const y = a.floor === 2 ? Y_F2 : (a.floor === 0 ? Y_GROUND : Y_F1);
  const safe = resolveCollisions(sx, y, sz, false);
  return { x: safe.x, y, z: safe.z };
}

function findNearestAnchor(x, y, z, preferVisible = false) {
  let best = ANCHORS[0];
  let bestDist = Infinity;
  for (let i = 0; i < ANCHORS.length; i++) {
    const a = ANCHORS[i];
    if (preferVisible && !isItemVisibleInView(a)) continue;
    const dy = (a.y - y) * 2.4;
    const d = (a.x - x) ** 2 + dy * dy + (a.z - z) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return best;
}

function getSmartDropAnchor() {
  const fwdX = Math.sin(avatar.yaw) * 0.75;
  const fwdZ = Math.cos(avatar.yaw) * 0.75;
  return findNearestAnchor(
    avatar.root.position.x + fwdX,
    avatar.root.position.y,
    avatar.root.position.z + fwdZ,
    true
  );
}

function updateNearbyUI() {
  const prevNearby = nearbyItemId;
  const prevDrop = dropPreviewAnchorId;

  if (quizMode && quizTask?.type === 'mcq') {
    dom.nearbyPill.hidden = true;
    nearbyItemId = null;
    dropPreviewAnchorId = null;
  } else if (spotlightPrep) {
    const count = ANCHORS.filter(a => a.prep === spotlightPrep && isItemVisibleInView(a)).length;
    dom.nearbyPill.hidden = false;
    dom.nearbyPill.className = 'kk-surface-sm spotlight-mode';
    dom.nearbyPill.textContent = `Showing ${count} ${spotlightPrep.toUpperCase()} spots · Click to clear`;
    nearbyItemId = null;
    dropPreviewAnchorId = null;
  } else if (carryItemId !== null) {
    const it = getItemById(carryItemId);
    const target = getSmartDropAnchor();
    dropPreviewAnchorId = target.id;
    nearbyItemId = null;
    const occ = itemState.find(o => o.anchorId === target.id && o.id !== carryItemId);
    dom.nearbyPill.hidden = false;
    dom.nearbyPill.className = occ ? 'kk-surface-sm swap-mode' : 'kk-surface-sm drop-mode';
    dom.nearbyPill.textContent = occ
      ? `Drop ${it.name} → Swap with ${occ.name} (${target.prep.toUpperCase()} ${target.targetName})`
      : `Drop ${it.name} → ${target.prep.toUpperCase()} ${target.targetName} (E / Drop Here)`;
  } else if (dragItemId !== null) {
    dom.nearbyPill.hidden = true;
    nearbyItemId = null;
    dropPreviewAnchorId = dragSnapAnchorId;
  } else {
    dropPreviewAnchorId = null;
    const cand = getNearestPickupCandidate(false);
    if (cand && cand.sameFloor && cand.distXZ <= 4.4) {
      nearbyItemId = cand.id;
      const it = getItemById(cand.id);
      const isAlt = lastDroppedItemId && cand.id !== lastDroppedItemId;
      dom.nearbyPill.hidden = false;
      dom.nearbyPill.className = 'kk-surface-sm';
      dom.nearbyPill.textContent = `${isAlt ? 'Next' : 'Near'}: ${it.emoji} ${it.name} · Press E to pick up`;
    } else {
      nearbyItemId = null;
      dom.nearbyPill.hidden = true;
    }
  }

  // Update soft world-space proximity ring
  if (dragItemId !== null) {
    proxRing.visible = false;
  } else if (carryItemId !== null && dropPreviewAnchorId) {
    const a = getAnchorById(dropPreviewAnchorId);
    const occ = itemState.find(o => o.anchorId === a.id && o.id !== carryItemId);
    proxRing.position.set(a.x, a.y + 0.05, a.z);
    proxRing.material.color.set(occ ? PAL.blushDeep : PAL.sage);
    proxRing.visible = true;
  } else if (nearbyItemId) {
    const it = getItemById(nearbyItemId);
    const a = getAnchorById(it.anchorId);
    proxRing.position.set(a.x, a.y + 0.05, a.z);
    proxRing.material.color.set(PAL.blue);
    proxRing.visible = true;
  } else {
    proxRing.visible = false;
  }

  if (prevNearby !== nearbyItemId || prevDrop !== dropPreviewAnchorId) {
    if (prevNearby !== nearbyItemId && !document.hidden) renderItemsList();
  }
}

function setSpotlightPrep(prep) {
  spotlightPrep = spotlightPrep === prep ? null : prep;
  syncPadVisibility();
  updateSentenceBanner();
  updateNearbyUI();
  sfxClick();
}

function startNextQuizTask() {
  clearQuizTimer();
  quizFeedback = '';
  const type = Math.random() < 0.55 ? 'move' : 'mcq';
  const item = itemState[Math.floor(Math.random() * itemState.length)];
  const currentAnchor = getAnchorById(item.anchorId);

  if (type === 'move') {
    const choices = ANCHORS.filter(a => a.id !== item.anchorId && (currentView === 'full' || isItemVisibleInView(a)));
    const targetAnchor = choices[Math.floor(Math.random() * choices.length)] || ANCHORS.find(a => a.id !== item.anchorId);
    quizTask = { type: 'move', itemId: item.id, targetAnchorId: targetAnchor.id, solved: false };
    selectedItemId = item.id;
    findArrow.visible = false;
    syncPadVisibility();
    // Gently frame the room area
    if (targetAnchor.insideFridge && !fridgeOpen) fridgeOpen = true;
  } else {
    const correctPrep = currentAnchor.prep;
    const distractors = ALL_PREPS.filter(p => p !== correctPrep).sort(() => Math.random() - 0.5).slice(0, 3);
    const options = [correctPrep, ...distractors].sort(() => Math.random() - 0.5);
    quizTask = { type: 'mcq', itemId: item.id, correctPrep, options, answered: false, wrongPicked: [] };
    findItem(item.id, false);
    syncPadVisibility();
  }
  updateSentenceBanner();
  renderItemsList();
}

function setQuizMode(on) {
  quizMode = on;
  dom.btnQuiz.classList.toggle('active', on);
  dom.btnQuiz.setAttribute('aria-pressed', String(on));
  dom.quizBtnText.textContent = on ? 'Explore' : 'Quiz';
  dom.quizStreak.hidden = !on;
  dom.quizStreak.textContent = `★ ${quizStreak}`;
  dom.btnToggleSentence.hidden = on;
  if (on) {
    spotlightPrep = null;
    startNextQuizTask();
  } else {
    clearQuizTimer();
    quizTask = null;
    quizFeedback = '';
    dom.quizChoices.hidden = true;
    syncPadVisibility();
    updateSentenceBanner();
  }
  sfxClick();
}

function checkQuizMove(itemId, anchorId) {
  if (!quizMode || !quizTask || quizTask.type !== 'move' || quizTask.solved) return;
  const it = getItemById(itemId);
  const a = getAnchorById(anchorId);
  const targetA = getAnchorById(quizTask.targetAnchorId);
  if (itemId === quizTask.itemId && anchorId === quizTask.targetAnchorId) {
    quizTask.solved = true;
    quizStreak += 1;
    dom.quizStreak.textContent = `★ ${quizStreak}`;
    quizFeedback = `Yay! ${it.emoji} ${it.name} is ${a.prep.toUpperCase()} ${a.targetName}!`;
    spawnTeleportEffect(a.x, a.y, a.z, PAL.butter);
    sfxSuccess();
    updateSentenceBanner();
    quizAdvanceTimer = setTimeout(() => { if (quizMode) startNextQuizTask(); }, 1800);
  } else if (itemId === quizTask.itemId) {
    quizFeedback = `Almost! That's ${a.prep.toUpperCase()} ${a.targetName} — try ${targetA.prep.toUpperCase()} ${targetA.targetName}.`;
    sfxTryAgain();
    updateSentenceBanner();
  }
}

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
            const safeAv = resolveCollisions(p.avatar.x, p.avatar.y, p.avatar.z, false);
            avatar.root.position.set(safeAv.x, p.avatar.y > 2.4 ? Y_F2 : (p.avatar.z > HZ_MAX ? Y_GROUND : Y_F1), safeAv.z);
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
    } else if (dragItemId === it.id) {
      if (m.parent !== grpItems) grpItems.add(m);
      m.visible = true;
    } else {
      if (m.parent !== grpItems) grpItems.add(m);
      const a = getAnchorById(it.anchorId);
      m.position.set(a.x, a.y, a.z);
      m.visible = isItemVisibleInView(a);
    }
  }
  refreshPadColors();
  syncCarryButton();
  updateNearbyUI();
}

function syncCarryButton() {
  if (!dom.btnCarry) return;
  const carrying = carryItemId !== null;
  dom.carryText.textContent = carrying ? 'Drop Here' : 'Pick Up';
  dom.btnCarry.classList.toggle('active', carrying);
}

function updateSentenceBanner() {
  if (quizMode && quizTask) {
    if (quizTask.type === 'move') {
      const it = getItemById(quizTask.itemId);
      const ta = getAnchorById(quizTask.targetAnchorId);
      const tr = getRoomById(ta.room);
      if (quizTask.solved) {
        dom.sentenceText.innerHTML = `${escapeHtml(quizFeedback)}`;
      } else {
        const hint = quizFeedback ? ` <em style="opacity:.8">(${escapeHtml(quizFeedback)})</em>` : '';
        dom.sentenceText.innerHTML = `Drag ${it.emoji} <strong>${escapeHtml(it.name)}</strong> <span class="prep-pill">${escapeHtml(ta.prep)}</span> ${escapeHtml(ta.targetName)} (${escapeHtml(tr.name)})${hint}`;
      }
      dom.quizChoices.hidden = true;
      return;
    } else {
      const it = getItemById(quizTask.itemId);
      const a = getAnchorById(it.anchorId);
      const blank = quizTask.answered
        ? `<span class="prep-pill">${escapeHtml(a.prep)}</span>`
        : `<span class="prep-pill">?</span>`;
      dom.sentenceText.innerHTML = quizTask.answered
        ? `Yay! ${it.emoji} <strong>${escapeHtml(it.name)}</strong> is ${blank} ${escapeHtml(a.targetName)}!`
        : `Where is ${it.emoji} <strong>${escapeHtml(it.name)}</strong>? It is ${blank} ${escapeHtml(a.targetName)}.`;
      dom.quizChoices.hidden = false;
      dom.quizChoices.innerHTML = quizTask.options.map(opt => {
        const isCorrect = quizTask.answered && opt === quizTask.correctPrep;
        const isWrong = quizTask.wrongPicked.includes(opt);
        const cls = isCorrect ? 'kk-btn sm correct' : (isWrong ? 'kk-btn sm wrong' : 'kk-btn sm');
        return `<button type="button" class="${cls}" data-quiz-prep="${escapeHtml(opt)}"${quizTask.answered ? ' disabled' : ''}>${escapeHtml(opt.toUpperCase())}</button>`;
      }).join('') + (quizTask.answered ? `<button type="button" class="kk-btn sm sky" data-quiz-next="1">Next &rarr;</button>` : '');
      return;
    }
  }

  dom.quizChoices.hidden = true;
  if (!sentenceVisible) {
    dom.sentenceText.innerHTML = '<em>Sentence hidden &mdash; guess where it is!</em>';
    return;
  }
  const it = getItemById(selectedItemId);
  if (!it) return;
  if (carryItemId === it.id) {
    dom.sentenceText.innerHTML = `${it.emoji} The <strong>${escapeHtml(it.name)}</strong> is <span class="prep-pill" data-prep="in">in</span> the avatar's hand!`;
    return;
  }
  const a = getAnchorById(it.anchorId);
  const r = getRoomById(a.room);
  const fTxt = a.floor === 0 ? 'Yard' : `Floor ${a.floor}`;
  const spCls = spotlightPrep === a.prep ? 'prep-pill spotlighted' : 'prep-pill';
  dom.sentenceText.innerHTML = `${it.emoji} The <strong>${escapeHtml(it.name)}</strong> is <button type="button" class="${spCls}" data-prep="${escapeHtml(a.prep)}" title="Click to highlight all ${escapeHtml(a.prep.toUpperCase())} spots">${escapeHtml(a.prep)}</button> ${escapeHtml(a.targetName)} &bull; ${escapeHtml(r.name)} (${fTxt})`;
}

function toggleCarrySelected() {
  if (carryItemId !== null) {
    const targetAnchor = getSmartDropAnchor();
    const id = carryItemId;
    carryItemId = null;
    lastDroppedItemId = id;
    lastDroppedX = avatar.root.position.x;
    lastDroppedZ = avatar.root.position.z;
    sfxDrop();
    if (getItemById(id)?.anchorId === targetAnchor.id) {
      bounceAnims.set(id, 0);
      syncItemPositions();
      updateSentenceBanner();
      checkQuizMove(id, targetAnchor.id);
      showToast(`Dropped ${getItemById(id).name} ${targetAnchor.label}`);
      return;
    }
    teleportItem(id, targetAnchor.id, true);
    return;
  }

  // Smart pickup: grab the nearest reachable item (skipping the one just dropped if another is nearby!)
  const cand = getNearestPickupCandidate(false);
  const it = cand ? getItemById(cand.id) : getItemById(selectedItemId);
  if (!it) return;
  carryItemId = it.id;
  selectedItemId = it.id;
  lastDroppedItemId = null;
  findArrow.visible = false;
  sfxPickup();
  syncItemPositions();
  updateSentenceBanner();
  renderItemsList();
  showToast(`Picked up ${it.name}! Walk and press E or Drop Here.`);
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

  spawnTeleportEffect(oldAnchor.x, oldAnchor.y, oldAnchor.z, PAL.blueLight);
  spawnTeleportEffect(targetAnchor.x, targetAnchor.y, targetAnchor.z, PAL.sage);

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
  checkQuizMove(it.id, targetAnchorId);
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

function findItem(id, focusCam = true) {
  selectedItemId = id;
  const it = getItemById(id);
  if (!it) return;
  const a = getAnchorById(it.anchorId);
  if (a.insideFridge && !fridgeOpen) fridgeOpen = true;
  if (currentView === 'floor1' && a.floor === 2) applyViewMode('dollhouse');
  if (currentView === 'floor2' && a.floor <= 1) applyViewMode('dollhouse');
  setMinimapFloor(a.floor === 2 ? 2 : 1);
  findArrowBaseY = a.y + 0.95;
  findArrow.position.set(a.x, findArrowBaseY, a.z);
  findArrow.visible = true;
  if (focusCam) {
    const tgt = new THREE.Vector3(a.x, a.y + 0.4, a.z);
    const offset = camera.position.clone().sub(controls.target);
    glideCamera(tgt.clone().add(offset), tgt);
  }
  updateSentenceBanner();
  renderItemsList();
  refreshPadColors();
  sfxClick();
}

// ============================================================================
// 10. VIEW MODES, SOFT EDITORIAL MOODS, FULLSCREEN & CLEAN UI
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
    glideCamera(new THREE.Vector3(-3.0, 22.8, 33.0), new THREE.Vector3(-0.7, 1.8, 1.2));
    setMinimapFloor(1);
  } else if (mode === 'floor2') {
    glideCamera(new THREE.Vector3(-3.0, 24.5, 33.5), new THREE.Vector3(-0.5, 5.8, 0.8));
    setMinimapFloor(2);
  } else {
    glideCamera(DEFAULT_CAM_POS, DEFAULT_CAM_TGT);
  }
  syncPadVisibility();
  syncItemPositions();
  scheduleSave();
}

function applyMood(mood) {
  currentMood = mood;
  for (const btn of dom.moodGroup.querySelectorAll('.kk-btn')) {
    btn.classList.toggle('active', btn.dataset.mood === mood);
  }
  // Keep background pure solid white (#FFFFFF) in every mood so cutout stays isolated
  scene.background.set(PAL.bg);
  if (mood === 'day') {
    sharedUniforms.uLightDir.value.set(0.45, 0.85, 0.65).normalize();
    sharedUniforms.uLightColor.value.set('#FFFFFF');
    sharedUniforms.uShadeColor.value.set('#8E786C');
    sharedUniforms.uAmbient.value = 0.90;
    sharedUniforms.uLampTint.value.set(PAL.lampGlow);
    sharedUniforms.uLampAmount.value = 0.0;
    for (let i = 0; i < lampHalos.length; i++) lampHalos[i].opacity = 0.0;
  } else if (mood === 'golden') {
    sharedUniforms.uLightDir.value.set(0.65, 0.55, 0.55).normalize();
    sharedUniforms.uLightColor.value.set('#FFEAD4');
    sharedUniforms.uShadeColor.value.set('#9F7A68');
    sharedUniforms.uAmbient.value = 0.85;
    sharedUniforms.uLampTint.value.set('#FBE0A8');
    sharedUniforms.uLampAmount.value = 0.42;
    for (let i = 0; i < lampHalos.length; i++) lampHalos[i].opacity = 0.28;
  } else {
    // Cozy twilight wash on the house itself — light, gentle, editorial (no dark dramatic scene)
    sharedUniforms.uLightDir.value.set(-0.35, 0.82, 0.50).normalize();
    sharedUniforms.uLightColor.value.set('#BACBDA');
    sharedUniforms.uShadeColor.value.set('#626B7A');
    sharedUniforms.uAmbient.value = 0.72;
    sharedUniforms.uLampTint.value.set('#FCE2A6');
    sharedUniforms.uLampAmount.value = 1.0;
    for (let i = 0; i < lampHalos.length; i++) lampHalos[i].opacity = 0.62;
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
  dom.tpBanner.classList.toggle('open', on);
  const it = getItemById(selectedItemId);
  dom.tpItemName.textContent = it ? `${it.emoji} ${it.name}` : 'Item';
  dom.btnTpMode.classList.toggle('active', on);
  if (on) {
    if (currentView === 'full') applyViewMode('dollhouse');
    spotlightPrep = null;
  } else {
    dom.padTooltip.style.display = 'none';
    renderer.domElement.style.cursor = 'default';
  }
  syncPadVisibility();
  sfxClick();
}

// ============================================================================
// 11. UI RENDERING (BATCHED FRAGMENTS, POOLED LABELS & EDITORIAL MINIMAP)
// ============================================================================
function renderItemsList() {
  dom.tabItems.textContent = `Items (${itemState.length})`;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < itemState.length; i++) {
    const it = itemState[i];
    const a = getAnchorById(it.anchorId);
    if (activeFilter !== 'all' && String(a.floor) !== activeFilter) continue;
    const isSel = it.id === selectedItemId;
    const isNear = it.id === nearbyItemId;
    const fClass = a.floor === 2 ? 'f2' : (a.floor === 0 ? 'f0' : '');
    const fTxt = a.floor === 0 ? 'YD' : `F${a.floor}`;
    const card = document.createElement('div');
    card.className = `item-card${isSel ? ' selected' : ''}${isNear ? ' nearby' : ''}`;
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

// Pooled floating 3D-projected labels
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
      place(r.name, r.cx, r.labelY, r.cz, 'room');
    }

    if (labelMode === 'selected' || labelMode === 'all') {
      for (let i = 0; i < itemState.length; i++) {
        const it = itemState[i];
        if (labelMode === 'selected' && it.id !== selectedItemId) continue;
        if (carryItemId === it.id) continue;
        const a = getAnchorById(it.anchorId);
        if (currentView === 'floor1' && a.floor === 2) continue;
        if (currentView === 'floor2' && a.floor <= 1) continue;
        place(`${it.emoji} ${it.name}`, a.x, a.y + 0.90, a.z, it.id === selectedItemId ? 'selected' : '');
      }
    }
  }

  for (let i = used; i < labelPool.length; i++) {
    if (labelPool[i].style.display !== 'none') labelPool[i].style.display = 'none';
  }
}

// Hand-drawn Warm Cocoa editorial 2D Minimap (scaled to expanded house + doorways!)
const mctx = dom.minimapCanvas.getContext('2d');
const MM_SX = dom.minimapCanvas.width / 29.0;
const MM_SZ = dom.minimapCanvas.height / 16.4;
const mmToX = x => (x + 13.0) * MM_SX;
const mmToZ = z => (z + 7.6) * MM_SZ;

function drawMinimap() {
  if (document.body.classList.contains('ui-hidden')) return;
  mctx.clearRect(0, 0, dom.minimapCanvas.width, dom.minimapCanvas.height);
  mctx.fillStyle = PAL.cream;
  mctx.fillRect(0, 0, dom.minimapCanvas.width, dom.minimapCanvas.height);

  mctx.lineCap = 'round';
  mctx.lineJoin = 'round';
  for (let i = 0; i < ROOMS.length; i++) {
    const r = ROOMS[i];
    if (r.floor !== mmFloor) continue;
    const rx = mmToX(r.xMin);
    const rz = mmToZ(r.zMin);
    const rw = (r.xMax - r.xMin) * MM_SX;
    const rd = (r.zMax - r.zMin) * MM_SZ;
    mctx.fillStyle = r.color;
    drawRoundedRectPath(mctx, rx + 0.5, rz + 0.5, rw - 1, rd - 1, 4);
    mctx.fill();
    mctx.strokeStyle = PAL.ink;
    mctx.lineWidth = 1.5;
    drawRoundedRectPath(mctx, rx + 0.5, rz + 0.5, rw - 1, rd - 1, 4);
    mctx.stroke();
  }

  // Draw crisp archway & doorway gaps so layout matches real collision openings
  mctx.strokeStyle = PAL.cream;
  mctx.lineWidth = 3.2;
  [-DX, DX].forEach(dx => {
    mctx.beginPath();
    mctx.moveTo(mmToX(dx), mmToZ(ARCH_Z_MIN + 0.1));
    mctx.lineTo(mmToX(dx), mmToZ(ARCH_Z_MAX - 0.1));
    mctx.stroke();
  });
  if (mmFloor === 1) {
    mctx.beginPath();
    mctx.moveTo(mmToX(-DOOR_HALF_W), mmToZ(HZ_MAX));
    mctx.lineTo(mmToX(DOOR_HALF_W), mmToZ(HZ_MAX));
    mctx.stroke();
  } else {
    mctx.beginPath();
    mctx.moveTo(mmToX(HX), mmToZ(-BALC_DOOR_HALF));
    mctx.lineTo(mmToX(HX), mmToZ(BALC_DOOR_HALF));
    mctx.stroke();
  }

  // Stairs with gentle tread strokes
  const sx = mmToX(STAIR_X_START);
  const sz = mmToZ(STAIR_Z_MIN);
  const sw = (STAIR_X_END - STAIR_X_START) * MM_SX;
  const sd = (STAIR_Z_MAX - STAIR_Z_MIN) * MM_SZ;
  mctx.fillStyle = PAL.butter;
  drawRoundedRectPath(mctx, sx, sz, sw, sd, 3);
  mctx.fill();
  mctx.strokeStyle = PAL.ink;
  mctx.lineWidth = 1.1;
  for (let i = 1; i < 6; i++) {
    const tx = sx + (sw * i) / 6;
    mctx.beginPath(); mctx.moveTo(tx, sz + 1.5); mctx.lineTo(tx, sz + sd - 1.5); mctx.stroke();
  }

  // Items
  for (let i = 0; i < itemState.length; i++) {
    const it = itemState[i];
    if (carryItemId === it.id) continue;
    const a = getAnchorById(it.anchorId);
    if (a.floor !== mmFloor) continue;
    mctx.fillStyle = it.id === selectedItemId ? PAL.blushDeep : PAL.ink;
    mctx.beginPath();
    mctx.arc(mmToX(a.x), mmToZ(a.z), it.id === selectedItemId ? 4.4 : 2.6, 0, Math.PI * 2);
    mctx.fill();
    if (it.id === selectedItemId) {
      mctx.strokeStyle = PAL.ink;
      mctx.lineWidth = 1.3;
      mctx.stroke();
    }
  }

  // Avatar with facing direction chevron
  const avF = avatar.root.position.y > 2.2 ? 2 : 1;
  if (avF === mmFloor) {
    const ax = mmToX(avatar.root.position.x);
    const az = mmToZ(avatar.root.position.z);
    mctx.save();
    mctx.translate(ax, az);
    mctx.rotate(avatar.yaw);
    mctx.fillStyle = PAL.ink;
    mctx.beginPath();
    mctx.moveTo(0, 7.6);
    mctx.lineTo(-3.2, 2.2);
    mctx.lineTo(3.2, 2.2);
    mctx.closePath();
    mctx.fill();
    mctx.restore();
    mctx.fillStyle = PAL.blue;
    mctx.strokeStyle = PAL.ink;
    mctx.lineWidth = 1.5;
    mctx.beginPath();
    mctx.arc(ax, az, 4.4, 0, Math.PI * 2);
    mctx.fill();
    mctx.stroke();
  }
}

// ============================================================================
// 12. EVENT WIRING (DIRECT 3D DRAG-AND-DROP, RAYCASTING & QUIZ)
// ============================================================================
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const downPt = { x: 0, y: 0 };
const doorTargets = [frDoor, fDoorMesh];
const floorTargets = [grpF1, grpF2, grpBalcony, grpYard];

function setPointerFromEvent(e) {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
}

function findDragSnapAnchor(e) {
  // 1. Direct pad ray hit
  const padHits = raycaster.intersectObjects(padDiscs, false);
  for (let i = 0; i < padHits.length; i++) {
    const a = getAnchorById(padHits[i].object.userData.anchorId);
    if (isItemVisibleInView(a)) return a;
  }
  // 2. Magnetic snap to nearest visible anchor within 2.3 world units of floor hit
  const fHits = raycaster.intersectObjects(floorTargets, true);
  for (let i = 0; i < fHits.length; i++) {
    const wf = fHits[i].object.userData.walkFloor;
    if (wf !== undefined) {
      const p = fHits[i].point;
      let best = null;
      let bestD = 2.35;
      for (let j = 0; j < ANCHORS.length; j++) {
        const a = ANCHORS[j];
        if (!isItemVisibleInView(a)) continue;
        const floorMatch = Math.abs(a.y - p.y) < 1.85;
        if (!floorMatch) continue;
        const d = Math.hypot(a.x - p.x, a.z - p.z);
        if (d < bestD) { bestD = d; best = a; }
      }
      return best;
    }
  }
  return null;
}

function cancelActiveDrag() {
  if (!dragCandidate && !dragItemId) return;
  if (dragItemId) {
    const m = itemMeshes.get(dragItemId);
    const it = getItemById(dragItemId);
    if (m && it) {
      const a = getAnchorById(it.anchorId);
      m.position.set(a.x, a.y, a.z);
      bounceAnims.set(it.id, 0);
    }
  }
  dragCandidate = null;
  dragItemId = null;
  dragSnapAnchorId = null;
  dragShadow.visible = false;
  controls.enabled = true;
  dom.padTooltip.style.display = 'none';
  renderer.domElement.style.cursor = 'default';
  syncPadVisibility();
  updateNearbyUI();
}

renderer.domElement.addEventListener('pointerdown', e => {
  downPt.x = e.clientX;
  downPt.y = e.clientY;
  setPointerFromEvent(e);

  if (teleportMode || spotlightPrep) return;

  // Check if user grabbed a 3D item directly for drag & drop!
  const iHits = raycaster.intersectObjects(grpItems.children, true);
  if (iHits.length > 0) {
    const id = iHits[0].object.userData.itemId;
    const it = id ? getItemById(id) : null;
    if (it) {
      const a = getAnchorById(it.anchorId);
      dragCandidate = {
        itemId: id,
        startX: e.clientX,
        startY: e.clientY,
        startAnchorId: it.anchorId,
        dragY: a.y + 0.85,
        active: false
      };
      // Temporarily pause camera orbit so dragging an item feels effortless
      controls.enabled = false;
    }
  }
});

renderer.domElement.addEventListener('pointermove', e => {
  setPointerFromEvent(e);

  // Active drag-and-drop update
  if (dragCandidate) {
    const moved = Math.hypot(e.clientX - dragCandidate.startX, e.clientY - dragCandidate.startY);
    if (!dragCandidate.active && moved > 6) {
      dragCandidate.active = true;
      dragItemId = dragCandidate.itemId;
      selectedItemId = dragItemId;
      findArrow.visible = false;
      if (currentView === 'full') applyViewMode('dollhouse');
      sfxPickup();
      syncPadVisibility();
      updateSentenceBanner();
      renderItemsList();
    }
    if (dragCandidate.active) {
      const m = itemMeshes.get(dragItemId);
      const snap = findDragSnapAnchor(e);
      dragSnapAnchorId = snap ? snap.id : null;
      refreshPadColors();

      if (snap && m) {
        m.position.set(snap.x, snap.y + 0.55, snap.z);
        dragShadow.position.set(snap.x, snap.y + 0.03, snap.z);
        dragShadow.visible = true;
        const it = getItemById(dragItemId);
        const occ = itemState.find(o => o.anchorId === snap.id && o.id !== dragItemId);
        dom.padTooltip.textContent = occ
          ? `Swap ${it.name} ↔ ${occ.name} (${snap.prep.toUpperCase()} ${snap.targetName})`
          : `Drop ${it.name} → ${snap.prep.toUpperCase()} ${snap.targetName} (${getRoomById(snap.room).name})`;
        dom.padTooltip.style.left = `${e.clientX}px`;
        dom.padTooltip.style.top = `${e.clientY}px`;
        dom.padTooltip.style.display = 'block';
      } else if (m) {
        dragPlane.constant = -dragCandidate.dragY;
        if (raycaster.ray.intersectPlane(dragPlane, dragHitPt)) {
          m.position.set(
            Math.max(-YARD_X_LIM, Math.min(YARD_X_LIM, dragHitPt.x)),
            dragCandidate.dragY,
            Math.max(HZ_MIN, Math.min(YARD_Z_MAX, dragHitPt.z))
          );
          dragShadow.position.set(m.position.x, Math.max(Y_GROUND, m.position.y - 0.8), m.position.z);
          dragShadow.visible = true;
        }
        dom.padTooltip.style.display = 'none';
      }
      renderer.domElement.style.cursor = 'grabbing';
      return;
    }
  }

  // Hover tooltip in teleport or spotlight mode
  if (teleportMode || spotlightPrep) {
    const hits = raycaster.intersectObjects(padDiscs, false).filter(h => {
      const a = getAnchorById(h.object.userData.anchorId);
      if (!isItemVisibleInView(a)) return false;
      return !spotlightPrep || a.prep === spotlightPrep;
    });
    if (hits.length > 0) {
      const a = getAnchorById(hits[0].object.userData.anchorId);
      const it = getItemById(selectedItemId);
      dom.padTooltip.textContent = `Move ${it ? it.name : 'item'} → ${a.prep.toUpperCase()} ${a.targetName} (${getRoomById(a.room).name})`;
      dom.padTooltip.style.left = `${e.clientX}px`;
      dom.padTooltip.style.top = `${e.clientY}px`;
      dom.padTooltip.style.display = 'block';
      renderer.domElement.style.cursor = 'pointer';
    } else {
      dom.padTooltip.style.display = 'none';
      renderer.domElement.style.cursor = 'default';
    }
    return;
  }

  // Discoverable grab/pointer hover affordance on items & doors
  const itemHover = raycaster.intersectObjects(grpItems.children, true);
  if (itemHover.length > 0 && itemHover[0].object.userData.itemId) {
    const it = getItemById(itemHover[0].object.userData.itemId);
    const a = getAnchorById(it.anchorId);
    dom.padTooltip.textContent = `${it.emoji} ${it.name} · Drag to move (${a.prep.toUpperCase()} ${a.targetName})`;
    dom.padTooltip.style.left = `${e.clientX}px`;
    dom.padTooltip.style.top = `${e.clientY}px`;
    dom.padTooltip.style.display = 'block';
    renderer.domElement.style.cursor = 'grab';
    return;
  }
  const doorHover = raycaster.intersectObjects(doorTargets, false);
  if (doorHover.length > 0) {
    const isFridge = doorHover[0].object.userData.toggleDoor === 'fridge';
    dom.padTooltip.textContent = isFridge
      ? (fridgeOpen ? 'Click to close Fridge' : 'Click to open Fridge')
      : (frontDoorOpen ? 'Click to close Door' : 'Click to open Door');
    dom.padTooltip.style.left = `${e.clientX}px`;
    dom.padTooltip.style.top = `${e.clientY}px`;
    dom.padTooltip.style.display = 'block';
    renderer.domElement.style.cursor = 'pointer';
    return;
  }
  dom.padTooltip.style.display = 'none';
  renderer.domElement.style.cursor = 'default';
});

renderer.domElement.addEventListener('pointerup', e => {
  // Finish direct 3D drag-and-drop
  if (dragCandidate) {
    const wasActive = dragCandidate.active;
    const id = dragCandidate.itemId;
    const startAnchorId = dragCandidate.startAnchorId;
    const dropAnchorId = dragSnapAnchorId;
    dragCandidate = null;
    dragItemId = null;
    dragSnapAnchorId = null;
    dragShadow.visible = false;
    controls.enabled = true;
    dom.padTooltip.style.display = 'none';
    renderer.domElement.style.cursor = 'default';

    if (wasActive) {
      if (dropAnchorId && dropAnchorId !== startAnchorId) {
        teleportItem(id, dropAnchorId, true);
      } else {
        const m = itemMeshes.get(id);
        const a = getAnchorById(startAnchorId);
        if (m) m.position.set(a.x, a.y, a.z);
        bounceAnims.set(id, 0);
        sfxDrop();
      }
      syncPadVisibility();
      updateNearbyUI();
      return;
    }
    // Short click on item -> select & glide smoothly
    findItem(id);
    return;
  }

  if (Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 7) return;
  setPointerFromEvent(e);

  if (teleportMode || spotlightPrep) {
    const hits = raycaster.intersectObjects(padDiscs, false).filter(h => {
      const a = getAnchorById(h.object.userData.anchorId);
      if (!isItemVisibleInView(a)) return false;
      return !spotlightPrep || a.prep === spotlightPrep;
    });
    if (hits.length > 0) {
      teleportItem(selectedItemId, hits[0].object.userData.anchorId, true);
      if (teleportMode) setTeleportMode(false);
    }
    return;
  }

  const doorHits = raycaster.intersectObjects(doorTargets, false);
  if (doorHits.length > 0) {
    if (doorHits[0].object.userData.toggleDoor === 'fridge') {
      fridgeOpen = !fridgeOpen;
      showToast(fridgeOpen ? 'Opened the Fridge!' : 'Closed the Fridge!');
    } else {
      frontDoorOpen = !frontDoorOpen;
      showToast(frontDoorOpen ? 'Opened the Front Door!' : 'Closed the Front Door!');
    }
    sfxClick();
    scheduleSave();
    return;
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

renderer.domElement.addEventListener('pointercancel', cancelActiveDrag);
renderer.domElement.addEventListener('dblclick', e => {
  setPointerFromEvent(e);
  if (raycaster.intersectObjects(grpItems.children, true).length === 0) {
    glideCamera(DEFAULT_CAM_POS, DEFAULT_CAM_TGT);
    sfxClick();
  }
});

// Interactive sentence banner (clickable preposition spotlight & quiz choice pills)
dom.sentenceText.addEventListener('click', e => {
  const prepBtn = e.target.closest('[data-prep]');
  if (prepBtn && !quizMode) setSpotlightPrep(prepBtn.dataset.prep);
});

dom.quizChoices.addEventListener('click', e => {
  const nextBtn = e.target.closest('[data-quiz-next]');
  if (nextBtn) { startNextQuizTask(); return; }
  const btn = e.target.closest('[data-quiz-prep]');
  if (!btn || !quizTask || quizTask.type !== 'mcq' || quizTask.answered) return;
  const pick = btn.dataset.quizPrep;
  if (pick === quizTask.correctPrep) {
    quizTask.answered = true;
    quizStreak += 1;
    dom.quizStreak.textContent = `★ ${quizStreak}`;
    const it = getItemById(quizTask.itemId);
    const a = getAnchorById(it.anchorId);
    spawnTeleportEffect(a.x, a.y, a.z, PAL.butter);
    sfxSuccess();
  } else {
    if (!quizTask.wrongPicked.includes(pick)) quizTask.wrongPicked.push(pick);
    sfxTryAgain();
  }
  updateSentenceBanner();
});

dom.nearbyPill.addEventListener('click', () => {
  if (spotlightPrep) { setSpotlightPrep(spotlightPrep); return; }
  toggleCarrySelected();
});

dom.btnQuiz.addEventListener('click', () => setQuizMode(!quizMode));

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
      const stand = getStandSpotNearAnchor(getAnchorById(getItemById(id).anchorId));
      walkAvatarTo(stand.x, stand.y, stand.z);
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
  const wx = px / MM_SX - 13.0;
  const wz = pz / MM_SZ - 7.6;
  walkAvatarTo(wx, mmFloor === 2 ? Y_F2 : (wz > HZ_MAX ? Y_GROUND : Y_F1), wz);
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
  lastDroppedItemId = null;
  spotlightPrep = null;
  cancelActiveDrag();
  if (quizMode) setQuizMode(false);
  setItems(DEFAULT_ITEMS);
  selectedItemId = 'bear';
  undoStack.length = 0;
  dom.btnUndo.disabled = true;
  fridgeOpen = true;
  frontDoorOpen = false;
  avatar.root.position.set(0, Y_F1, 2.2);
  avatar.waypoints = [];
  walkMarker.visible = false;
  findArrow.visible = false;
  applyViewMode('dollhouse');
  applyMood('day');
  syncItemPositions();
  renderItemsList();
  renderRoomsList();
  updateSentenceBanner();
  updateNearbyUI();
  sfxReset();
  showToast('House reset to defaults!', 'success');
});

dom.mmF1.addEventListener('click', () => setMinimapFloor(1));
dom.mmF2.addEventListener('click', () => setMinimapFloor(2));

// Minimap hover tooltip showing nearest item
dom.minimapCanvas.addEventListener('mousemove', e => {
  const rect = dom.minimapCanvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) * (dom.minimapCanvas.width / rect.width);
  const pz = (e.clientY - rect.top) * (dom.minimapCanvas.height / rect.height);
  let hit = null;
  let best = 9;
  for (let i = 0; i < itemState.length; i++) {
    const it = itemState[i];
    if (carryItemId === it.id) continue;
    const a = getAnchorById(it.anchorId);
    if (a.floor !== mmFloor) continue;
    const d = Math.hypot(mmToX(a.x) - px, mmToZ(a.z) - pz);
    if (d < best) { best = d; hit = { it, a }; }
  }
  if (hit) {
    dom.padTooltip.textContent = `${hit.it.emoji} ${hit.it.name} (${hit.a.label})`;
    dom.padTooltip.style.left = `${e.clientX}px`;
    dom.padTooltip.style.top = `${e.clientY}px`;
    dom.padTooltip.style.display = 'block';
  } else {
    dom.padTooltip.style.display = 'none';
  }
});
dom.minimapCanvas.addEventListener('mouseleave', () => {
  dom.padTooltip.style.display = 'none';
});

// Keyboard shortcuts
const keys = Object.create(null);
window.addEventListener('keydown', e => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  keys[e.code] = true;
  if (e.code === 'KeyT') setTeleportMode(!teleportMode);
  else if (e.code === 'KeyQ') setQuizMode(!quizMode);
  else if (e.code === 'KeyZ') undoLastMove();
  else if (e.code === 'Digit1') applyViewMode('dollhouse');
  else if (e.code === 'Digit2') applyViewMode('floor1');
  else if (e.code === 'Digit3') applyViewMode('floor2');
  else if (e.code === 'Digit4') applyViewMode('full');
  else if (e.code === 'KeyR') glideCamera(DEFAULT_CAM_POS, DEFAULT_CAM_TGT);
  else if (e.code === 'KeyH') toggleCleanUI();
  else if (e.code === 'KeyF') toggleFullscreen();
  else if (e.code === 'KeyE' || e.code === 'Space') {
    if (e.code === 'Space') e.preventDefault();
    toggleCarrySelected();
  } else if (e.code === 'Escape') {
    cancelActiveDrag();
    setTeleportMode(false);
    if (spotlightPrep) setSpotlightPrep(spotlightPrep);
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
  const targetFr = fridgeOpen ? -Math.PI * 0.58 : 0;
  const frDelta = targetFr - fridgeDoorPivot.rotation.y;
  if (Math.abs(frDelta) > 0.002) fridgeDoorPivot.rotation.y += frDelta * Math.min(1, dt * 8);

  const targetFd = frontDoorOpen ? Math.PI * 0.55 : 0;
  const fdDelta = targetFd - frontDoorPivot.rotation.y;
  if (Math.abs(fdDelta) > 0.002) frontDoorPivot.rotation.y += fdDelta * Math.min(1, dt * 8);

  // Subtle opaque cotton chimney puffs drifting gently up-right within the white margin
  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    p.t = (p.t + dt * 0.28) % 1;
    p.m.position.set(-8.8 + p.t * 1.25 + Math.sin(p.t * 5) * 0.14, Y_PEAK + 1.35 + p.t * 1.45, -3.2);
    const sc = Math.sin(p.t * Math.PI) * 1.22;
    p.m.scale.set(Math.max(0.02, sc * 1.12), Math.max(0.02, sc * 0.88), Math.max(0.02, sc));
  }

  // Elastic bounce-pop for teleported items
  for (const [id, age] of bounceAnims.entries()) {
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
    ef.beam.material.opacity = (1 - p) * 0.48;
    ef.beam.scale.set(1 + p * 0.35, 1, 1 + p * 0.35);
    ef.ring.scale.setScalar(1 + p * 2.4);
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
      if (!p.visible) continue;
      const isSnap = dragSnapAnchorId === p.userData.anchor.id;
      const isQuizTgt = quizMode && quizTask?.type === 'move' && quizTask.targetAnchorId === p.userData.anchor.id;
      const sc = isSnap ? 1.32 : (isQuizTgt ? 1.15 + Math.sin(t * 6.0) * 0.10 : 1.0);
      p.scale.setScalar(sc);
      p.position.y = p.userData.anchor.y + 0.08 + Math.sin(t * 4.0 + i) * 0.05;
    }
  }

  if (proxRing.visible) {
    const pulse = 1.0 + Math.sin(t * 5.0) * 0.10;
    proxRing.scale.setScalar(pulse);
  }

  if (findArrow.visible) {
    findArrow.position.y = findArrowBaseY + Math.sin(t * 5.2) * 0.12;
  }

  // Smooth camera glide (cancels automatically when close or user drags)
  if (camGoalPos && camGoalTgt) {
    const lerp = Math.min(1, dt * 6.5);
    camera.position.lerp(camGoalPos, lerp);
    controls.target.lerp(camGoalTgt, lerp);
    if (camera.position.distanceTo(camGoalPos) < 0.08 && controls.target.distanceTo(camGoalTgt) < 0.08) {
      camera.position.copy(camGoalPos);
      controls.target.copy(camGoalTgt);
      camGoalPos = null;
      camGoalTgt = null;
    }
  }

  // Avatar movement (with automatic stair climbing when walking across the staircase!)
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
    const rawX = avatar.root.position.x + mx * avatar.speed * dt;
    const rawZ = avatar.root.position.z + mz * avatar.speed * dt;
    const inStairZ = rawZ >= STAIR_Z_MIN && rawZ <= STAIR_Z_MAX;
    const alreadyOnRamp = avatar.root.position.y > Y_F1 + 0.05 && avatar.root.position.y < Y_F2 - 0.05;
    const enteringBottom = avatar.root.position.y <= Y_F1 + 0.05 && avatar.root.position.x <= STAIR_X_START + 0.35 && rawX >= STAIR_X_START - 0.55;
    const enteringTop = avatar.root.position.y >= Y_F2 - 0.05 && avatar.root.position.x >= STAIR_X_END - 0.35 && rawX <= STAIR_X_END + 0.55;
    const onStairs = inStairZ && (alreadyOnRamp || enteringBottom || enteringTop);
    const resolved = resolveCollisions(rawX, avatar.root.position.y, rawZ, onStairs);
    avatar.root.position.x = resolved.x;
    avatar.root.position.z = resolved.z;
    if (onStairs) {
      const frac = Math.max(0, Math.min(1, (resolved.x - STAIR_X_START) / (STAIR_X_END - STAIR_X_START)));
      avatar.root.position.y = Y_F1 + frac * (Y_F2 - Y_F1);
    } else if (avatar.root.position.y < 2.4) {
      avatar.root.position.y = resolved.z > HZ_MAX ? Y_GROUND : Y_F1;
    } else {
      avatar.root.position.y = Y_F2;
    }
    avatar.yaw = Math.atan2(mx, mz);
    moving = true;
  } else if (avatar.waypoints.length > 0) {
    const wp = avatar.waypoints[0];
    const dx = wp.x - avatar.root.position.x;
    const dy = wp.y - avatar.root.position.y;
    const dz = wp.z - avatar.root.position.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.18) {
      avatar.root.position.set(wp.x, wp.y, wp.z);
      avatar.waypoints.shift();
      if (avatar.waypoints.length === 0) walkMarker.visible = false;
    } else {
      const step = Math.min(dist, avatar.speed * dt);
      const nextX = avatar.root.position.x + (dx / dist) * step;
      const nextY = avatar.root.position.y + (dy / dist) * step;
      const nextZ = avatar.root.position.z + (dz / dist) * step;
      const climbingStairs =
        nextZ >= STAIR_Z_MIN - 0.1 && nextZ <= STAIR_Z_MAX + 0.1 &&
        nextX >= STAIR_X_START - 0.65 && nextX <= STAIR_X_END + 0.65 &&
        (Math.abs(dy) > 0.05 || (nextY > Y_F1 + 0.04 && nextY < Y_F2 - 0.04));
      const resolved = resolveCollisions(nextX, nextY, nextZ, climbingStairs);
      avatar.root.position.set(resolved.x, nextY, resolved.z);
      avatar.yaw = Math.atan2(dx, dz);
      moving = true;
    }
  }

  // Clear lastDroppedItemId once avatar walks away from the drop spot
  if (lastDroppedItemId && Math.hypot(avatar.root.position.x - lastDroppedX, avatar.root.position.z - lastDroppedZ) > 1.35) {
    lastDroppedItemId = null;
  }

  avatar.root.rotation.y = avatar.yaw;
  if (moving) {
    avatar.phase += dt * 11;
    avatar.legL.rotation.x = Math.sin(avatar.phase) * 0.55;
    avatar.legR.rotation.x = -Math.sin(avatar.phase) * 0.55;
    avatar.armL.rotation.x = -Math.sin(avatar.phase) * 0.45;
    avatar.armR.rotation.x = carryItemId ? -0.9 : Math.sin(avatar.phase) * 0.45;
    avatar.body.position.y = Math.abs(Math.sin(avatar.phase * 2)) * 0.07;
  } else {
    avatar.legL.rotation.x *= 0.85;
    avatar.legR.rotation.x *= 0.85;
    avatar.armL.rotation.x *= 0.85;
    avatar.armR.rotation.x = carryItemId ? -0.9 : avatar.armR.rotation.x * 0.85;
    avatar.body.position.y = Math.sin(t * 2.4) * 0.02;
  }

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
    updateNearbyUI();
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
  clearQuizTimer();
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
