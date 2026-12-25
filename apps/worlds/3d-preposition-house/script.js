import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ============================================================================
// 1. CONSTANTS, @PLAYFUL_ISOMETRIC_VECTOR PALETTE & ARCHITECTURAL SOURCE
// ============================================================================
const STORAGE_KEY = 'klasskit_3d_preposition_house_v2';

// Crisp flat solid color palette inspired by the user's playful isometric vector reference
const PAL = {
  // Primary / Secondary / Accent / Shadow / Background
  teal:          '#2EC2B8', // Crisp Bright Teal
  tealLight:     '#6FD1C4', // Mint-Teal Room Wall
  tealPale:      '#CBECE8', // Soft Mint Tile
  tealDeep:      '#20A49B',
  sky:           '#54BDF4', // Crisp Sky Blue (Stairs, Fridge, Glass)
  skyLight:      '#8ED6FA',
  skyPale:       '#CBE9F9',
  skyDeep:       '#3AA1DA',
  pink:          '#F46197', // Vibrant Candy Pink (Wall, Roof, Treads)
  pinkLight:     '#FF7BAE', // Sofa Cushions
  pinkPale:      '#FFD4E5',
  pinkDeep:      '#D6417A',
  shadow:        '#5A6B9C', // Slate Shadow Blue (Cutaway Edges, Outlines, Shadows)
  indigo:        '#4B5D93', // Deep Slate Indigo Edge
  periwinkle:    '#9AAAE0', // Soft Bathroom Wall
  ink:           '#3D4C7A', // Crisp Slate-Navy Linework & Eyes
  inkSoft:       '#5A6B9C',
  cream:         '#FAFBFD', // Clean Crisp Studio Off-White Background
  butterWall:    '#FCF0C8', // Soft Study / Hallway Cream Wall
  white:         '#FFFFFF',

  // Rich warm flat vector accents (Kitchen, Bookshelf, Bedroom, Plants)
  yellow:        '#F7D154', // Sunny Mustard Yellow (Kitchen, Dining, Lamps)
  yellowLight:   '#FFE270',
  yellowDeep:    '#E0AE2D',
  orange:        '#E3835B', // Warm Terracotta (Pots & Accents)
  orangeLight:   '#F4A582',
  orangePale:    '#FFE3D6',
  lavender:      '#9B86DC', // Soft Accent Violet
  lavenderLight: '#C5B6F2',
  lavenderPale:  '#E8E4FA',
  mint:          '#8FD6C8', // Flat Mint Lawn / Accents
  mintLight:     '#A8DFCE',
  mintPale:      '#E1F5F0',
  mintDeep:      '#5DA898',
  olive:         '#9BC150', // Bedroom Bedding Olive Green
  oliveLight:    '#C2DF78', // Soft Lime Sheet
  leaf:          '#6DA84F', // Fresh Plant Leaf Green
  leafDeep:      '#4D8A3A',
  peach:         '#FFE1C8',
  woodLight:     '#E8BC90',
  wood:          '#D8A16C', // Warm Honey Oak (Cabinets, Bookshelf)
  woodDark:      '#8F644C', // Rich Walnut (Bed Frame, Nightstands)
  soil:          '#6D5852',
  hair:          '#4F5F96',
  lampGlow:      '#FFF0A6'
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
  { id: 'kitchen',  name: 'Kitchen',     floor: 1, color: '#FFF3CC', xMin: -HX,  xMax: -DX,  zMin: HZ_MIN, zMax: HZ_MAX, cx: -7.95, cz: 6.2,  walkX: -6.4, walkZ: 1.0, labelY: 0.35 },
  { id: 'hallway',  name: 'Hallway',     floor: 1, color: '#FFE1EC', xMin: -DX,  xMax:  DX,  zMin: HZ_MIN, zMax: HZ_MAX, cx:  0.0,  cz: 6.2,  walkX:  0.0, walkZ: 2.2, labelY: 0.35 },
  { id: 'living',   name: 'Living Room', floor: 1, color: '#D8F8EC', xMin:  DX,  xMax:  HX,  zMin: HZ_MIN, zMax: HZ_MAX, cx:  7.95, cz: 6.2,  walkX:  7.2, walkZ: 1.6, labelY: 0.35 },
  { id: 'bathroom', name: 'Bathroom',    floor: 2, color: '#DCF4FF', xMin: -HX,  xMax: -DX,  zMin: HZ_MIN, zMax: HZ_MAX, cx: -7.95, cz: -0.6, walkX: -7.4, walkZ: 1.2, labelY: 8.85 },
  { id: 'study',    name: 'Study',       floor: 2, color: '#EFE8FF', xMin: -DX,  xMax:  DX,  zMin: HZ_MIN, zMax: HZ_MAX, cx:  0.0,  cz: 0.4,  walkX:  0.0, walkZ: 1.2, labelY: 9.35 },
  { id: 'bedroom',  name: 'Bedroom',     floor: 2, color: '#FFE2EC', xMin:  DX,  xMax:  HX,  zMin: HZ_MIN, zMax: HZ_MAX, cx:  7.95, cz: -0.6, walkX:  6.4, walkZ: 1.2, labelY: 8.85 },
  { id: 'balcony',  name: 'Balcony',     floor: 2, color: '#CEF4F5', xMin:  HX,  xMax: BALC_X_MAX, zMin: BALC_Z_MIN, zMax: BALC_Z_MAX, cx: 13.3, cz: 0.0, walkX: 12.95, walkZ: -0.15, labelY: 8.15 },
  { id: 'garden',   name: 'Garden',      floor: 0, color: '#D4F5E9', xMin: -17.8, xMax: 17.8, zMin: -9.0, zMax: 13.8, cx:  0.0, cz: 12.1, walkX: -1.4, walkZ: 8.8, labelY: 0.72 }
];

// 47 exact teleport anchor spots mapped cleanly to every room, balcony & garden prop
const ANCHORS = [
  // Kitchen (F1) — 7 spots
  { id: 'k_fridge',       room: 'kitchen',  floor: 1, prep: 'in',          targetName: 'the Fridge',        label: 'in the Fridge',              x: -11.00, y: Y_F1 + 1.08,     z: -1.9,  insideFridge: true },
  { id: 'k_table',        room: 'kitchen',  floor: 1, prep: 'on',          targetName: 'the Dining Table',  label: 'on the Dining Table',        x: -7.4,   y: Y_F1 + 1.25,     z:  2.3 },
  { id: 'k_under_table',  room: 'kitchen',  floor: 1, prep: 'under',       targetName: 'the Dining Table',  label: 'under the Dining Table',     x: -7.4,   y: Y_F1,            z:  3.15 },
  { id: 'k_chair',        room: 'kitchen',  floor: 1, prep: 'on',          targetName: 'the Dining Chair',  label: 'on the Dining Chair',        x: -9.0,   y: Y_F1 + 0.72,     z:  2.3 },
  { id: 'k_counter',      room: 'kitchen',  floor: 1, prep: 'on',          targetName: 'the Counter',       label: 'on the Counter',             x: -9.2,   y: Y_F1 + 1.38,     z: -5.55 },
  { id: 'k_stove',        room: 'kitchen',  floor: 1, prep: 'on',          targetName: 'the Stove',         label: 'on the Stove',               x: -5.65,  y: Y_F1 + 1.36,     z: -5.55 },
  { id: 'k_floor',        room: 'kitchen',  floor: 1, prep: 'next to',     targetName: 'the Fridge',        label: 'next to the Fridge',         x: -9.45,  y: Y_F1,            z: -1.9 },
  // Hallway (F1) — 5 spots
  { id: 'h_rug',          room: 'hallway',  floor: 1, prep: 'on',          targetName: 'the Hall Rug',      label: 'on the Hall Rug',            x:  0.0,   y: Y_F1 + 0.03,     z:  1.8 },
  { id: 'h_under_stairs', room: 'hallway',  floor: 1, prep: 'under',       targetName: 'the Stairs',        label: 'under the Stairs',           x:  1.5,   y: Y_F1,            z: -4.4 },
  { id: 'h_bench',        room: 'hallway',  floor: 1, prep: 'on',          targetName: 'the Shoe Bench',    label: 'on the Shoe Bench',          x: -2.75,  y: Y_F1 + 0.65,     z:  4.1 },
  { id: 'h_coat',         room: 'hallway',  floor: 1, prep: 'next to',     targetName: 'the Coat Rack',     label: 'next to the Coat Rack',      x:  2.65,  y: Y_F1,            z:  3.9 },
  { id: 'h_door',         room: 'hallway',  floor: 1, prep: 'in front of', targetName: 'the Front Door',    label: 'in front of the Front Door', x:  0.0,   y: Y_F1 + 0.03,     z:  5.0 },
  // Living Room (F1) — 8 spots
  { id: 'l_sofa',         room: 'living',   floor: 1, prep: 'on',          targetName: 'the Sofa',          label: 'on the Sofa',                x:  7.8,   y: Y_F1 + 0.75,     z: -4.45 },
  { id: 'l_coffee',       room: 'living',   floor: 1, prep: 'on',          targetName: 'the Coffee Table',  label: 'on the Coffee Table',        x:  7.8,   y: Y_F1 + 0.60,     z: -1.3 },
  { id: 'l_under_coffee', room: 'living',   floor: 1, prep: 'under',       targetName: 'the Coffee Table',  label: 'under the Coffee Table',     x:  7.8,   y: Y_F1 + 0.03,     z: -0.7 },
  { id: 'l_armchair',     room: 'living',   floor: 1, prep: 'on',          targetName: 'the Armchair',      label: 'on the Armchair',            x:  5.5,   y: Y_F1 + 0.68,     z:  1.9 },
  { id: 'l_side_table',   room: 'living',   floor: 1, prep: 'on',          targetName: 'the Side Table',    label: 'on the Side Table',          x:  5.5,   y: Y_F1 + 0.62,     z:  3.9 },
  { id: 'l_rug',          room: 'living',   floor: 1, prep: 'in front of', targetName: 'the Sofa',          label: 'in front of the Sofa',       x:  7.8,   y: Y_F1 + 0.03,     z:  0.7 },
  { id: 'l_tv_stand',     room: 'living',   floor: 1, prep: 'next to',     targetName: 'the TV',            label: 'next to the TV',             x: 10.9,   y: Y_F1 + 0.76,     z:  1.65 },
  { id: 'l_by_plant',     room: 'living',   floor: 1, prep: 'next to',     targetName: 'the Big Plant',     label: 'next to the Big Plant',      x: 10.55,  y: Y_F1,            z: -3.4 },
  // Bathroom (F2) — 6 spots
  { id: 'ba_tub',         room: 'bathroom', floor: 2, prep: 'in',          targetName: 'the Bathtub',       label: 'in the Bathtub',             x: -8.9,   y: Y_F2 + 0.74,     z: -4.8 },
  { id: 'ba_shelf',       room: 'bathroom', floor: 2, prep: 'on',          targetName: 'the Towel Shelf',   label: 'on the Towel Shelf',         x: -10.95, y: Y_F2 + 1.06,     z: -4.8 },
  { id: 'ba_by_tub',      room: 'bathroom', floor: 2, prep: 'next to',     targetName: 'the Bathtub',       label: 'next to the Bathtub',        x: -6.85,  y: Y_F2,            z: -4.6 },
  { id: 'ba_sink',        room: 'bathroom', floor: 2, prep: 'on',          targetName: 'the Sink Counter',  label: 'on the Sink Counter',        x: -10.8,  y: Y_F2 + 1.35,     z: -0.6 },
  { id: 'ba_mat',         room: 'bathroom', floor: 2, prep: 'on',          targetName: 'the Bath Mat',      label: 'on the Bath Mat',            x: -8.9,   y: Y_F2 + 0.04,     z: -2.5 },
  { id: 'ba_next_toilet', room: 'bathroom', floor: 2, prep: 'next to',     targetName: 'the Toilet',        label: 'next to the Toilet',         x: -5.4,   y: Y_F2,            z: -3.2 },
  // Study (F2) — 7 spots
  { id: 's_desk',         room: 'study',    floor: 2, prep: 'on',          targetName: 'the Study Desk',    label: 'on the Study Desk',          x: -1.1,   y: Y_F2 + 1.35,     z: -2.1 },
  { id: 's_under_desk',   room: 'study',    floor: 2, prep: 'under',       targetName: 'the Study Desk',    label: 'under the Study Desk',       x: -2.05,  y: Y_F2,            z: -1.45 },
  { id: 's_chair',        room: 'study',    floor: 2, prep: 'on',          targetName: 'the Desk Chair',    label: 'on the Desk Chair',          x: -1.1,   y: Y_F2 + 0.56,     z: -0.6 },
  { id: 's_bookshelf',    room: 'study',    floor: 2, prep: 'on',          targetName: 'the Bookshelf',     label: 'on the Bookshelf',           x: -3.2,   y: Y_F2 + 2.52,     z:  3.8 },
  { id: 's_beanbag',      room: 'study',    floor: 2, prep: 'on',          targetName: 'the Beanbag',       label: 'on the Beanbag',             x:  2.0,   y: Y_F2 + 0.55,     z:  3.5 },
  { id: 's_rug',          room: 'study',    floor: 2, prep: 'on',          targetName: 'the Play Rug',      label: 'on the Play Rug',            x:  0.0,   y: Y_F2 + 0.04,     z:  1.5 },
  { id: 's_landing',      room: 'study',    floor: 2, prep: 'at',          targetName: 'the Top of Stairs', label: 'at the Top of Stairs',       x:  3.15,  y: Y_F2,            z: -4.85 },
  // Bedroom (F2) — 6 spots
  { id: 'be_bed',         room: 'bedroom',  floor: 2, prep: 'on',          targetName: 'the Bed',           label: 'on the Bed',                 x:  8.95,  y: Y_F2 + 1.02,     z: -3.8 },
  { id: 'be_under_bed',   room: 'bedroom',  floor: 2, prep: 'under',       targetName: 'the Bed',           label: 'under the Bed',              x:  8.95,  y: Y_F2,            z: -2.25 },
  { id: 'be_nightstand',  room: 'bedroom',  floor: 2, prep: 'on',          targetName: 'the Nightstand',    label: 'on the Nightstand',          x:  6.78,  y: Y_F2 + 1.00,     z: -5.04 },
  { id: 'be_wardrobe',    room: 'bedroom',  floor: 2, prep: 'in front of', targetName: 'the Wardrobe',      label: 'in front of the Wardrobe',   x:  5.2,   y: Y_F2,            z: -3.9 },
  { id: 'be_toybox',      room: 'bedroom',  floor: 2, prep: 'on',          targetName: 'the Toy Box',       label: 'on the Toy Box',             x:  7.9,   y: Y_F2 + 0.89,     z:  3.6 },
  { id: 'be_rug',         room: 'bedroom',  floor: 2, prep: 'next to',     targetName: 'the Bed',           label: 'next to the Bed',            x:  6.6,   y: Y_F2 + 0.04,     z: -1.6 },
  // Balcony (F2) — 2 spots
  { id: 'bl_floor',       room: 'balcony',  floor: 2, prep: 'on',          targetName: 'the Balcony',       label: 'on the Balcony',             x: 12.95,  y: Y_F2,            z: -0.2 },
  { id: 'bl_table',       room: 'balcony',  floor: 2, prep: 'on',          targetName: 'the Bistro Table',  label: 'on the Bistro Table',        x: 13.75,  y: Y_F2 + 0.79,     z:  1.15 },
  // Garden (F0) — 6 spots
  { id: 'g_grass',        room: 'garden',   floor: 0, prep: 'in front of', targetName: 'the House',         label: 'in front of the House',      x:  1.6,   y: Y_GROUND,        z:  9.2 },
  { id: 'g_tree',         room: 'garden',   floor: 0, prep: 'under',       targetName: 'the Apple Tree',    label: 'under the Apple Tree',       x: -13.1,  y: Y_GROUND,        z:  3.8 },
  { id: 'g_bench',        room: 'garden',   floor: 0, prep: 'on',          targetName: 'the Garden Bench',  label: 'on the Garden Bench',        x: -8.8,   y: Y_GROUND + 0.62, z:  9.5 },
  { id: 'g_mailbox',      room: 'garden',   floor: 0, prep: 'next to',     targetName: 'the Mailbox',       label: 'next to the Mailbox',        x:  4.4,   y: Y_GROUND,        z: 10.2 },
  { id: 'g_blanket',      room: 'garden',   floor: 0, prep: 'on',          targetName: 'the Picnic Blanket',label: 'on the Picnic Blanket',      x: 12.8,   y: Y_GROUND + 0.05, z:  8.6 },
  { id: 'g_birdbath',     room: 'garden',   floor: 0, prep: 'next to',     targetName: 'the Birdbath',      label: 'next to the Birdbath',       x: -11.7,  y: Y_GROUND,        z:  8.6 }
];

// 24 playful trackable items (3 per major zone!)
const DEFAULT_ITEMS = [
  // Kitchen
  { id: 'apple',      name: 'Red Apple',    emoji: '🍎', anchorId: 'k_fridge' },
  { id: 'banana',     name: 'Banana',       emoji: '🍌', anchorId: 'k_counter' },
  { id: 'mug',        name: 'Blue Mug',     emoji: '☕', anchorId: 'k_table' },
  { id: 'teapot',     name: 'Teapot',       emoji: '🫖', anchorId: 'k_stove' },
  // Hallway
  { id: 'backpack',   name: 'Backpack',     emoji: '🎒', anchorId: 'h_bench' },
  { id: 'cap',        name: 'Pink Cap',     emoji: '🧢', anchorId: 'h_rug' },
  { id: 'umbrella',   name: 'Umbrella',     emoji: '☂️', anchorId: 'h_coat' },
  // Living Room
  { id: 'remote',     name: 'TV Remote',    emoji: '📺', anchorId: 'l_sofa' },
  { id: 'console',    name: 'Game Console', emoji: '🎮', anchorId: 'l_coffee' },
  { id: 'cat',        name: 'Sleepy Cat',   emoji: '🐱', anchorId: 'l_armchair' },
  { id: 'guitar',     name: 'Toy Guitar',   emoji: '🎸', anchorId: 'l_side_table' },
  // Bathroom
  { id: 'duck',       name: 'Rubber Duck',  emoji: '🦆', anchorId: 'ba_tub' },
  { id: 'toothbrush', name: 'Toothbrush',   emoji: '🪥', anchorId: 'ba_sink' },
  { id: 'soap',       name: 'Bubble Soap',  emoji: '🧼', anchorId: 'ba_shelf' },
  // Study
  { id: 'book',       name: 'Story Book',   emoji: '📖', anchorId: 's_desk' },
  { id: 'key',        name: 'Golden Key',   emoji: '🔑', anchorId: 's_landing' },
  { id: 'globe',      name: 'Mini Globe',   emoji: '🌍', anchorId: 's_bookshelf' },
  // Bedroom
  { id: 'bear',       name: 'Teddy Bear',   emoji: '🧸', anchorId: 'be_bed' },
  { id: 'robot',      name: 'Toy Robot',    emoji: '🤖', anchorId: 'be_under_bed' },
  { id: 'camera',     name: 'Camera',       emoji: '📷', anchorId: 'be_nightstand' },
  // Balcony
  { id: 'binoculars', name: 'Binoculars',   emoji: '🔭', anchorId: 'bl_table' },
  // Garden
  { id: 'can',        name: 'Watering Can', emoji: '💧', anchorId: 'g_tree' },
  { id: 'football',   name: 'Football',     emoji: '⚽', anchorId: 'g_grass' },
  { id: 'frog',       name: 'Plush Frog',   emoji: '🐸', anchorId: 'g_birdbath' }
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
const sfxTryAgain = () => playTone(290, 235, 0.16, 'triangle', 0.08);
const sfxPickup = () => playTone(380, 560, 0.09, 'sine', 0.08);
const sfxDrop = () => playTone(520, 360, 0.09, 'triangle', 0.08);

// ============================================================================
// 4. THREE.JS BOOT & LINELESS @PLAYFUL_ISOMETRIC_VECTOR GRADIENT SHADER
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
renderer.shadowMap.enabled = false;
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
dom.wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(PAL.cream);

const camera = new THREE.PerspectiveCamera(31, window.innerWidth / window.innerHeight, 0.2, 240);
const DEFAULT_CAM_POS = new THREE.Vector3(-1.5, 25.4, 59.5);
const DEFAULT_CAM_TGT = new THREE.Vector3(-0.3, 4.9, 1.8);
camera.position.copy(DEFAULT_CAM_POS);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(DEFAULT_CAM_TGT);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.maxPolarAngle = Math.PI * 0.48;
controls.minDistance = 8.0;
controls.maxDistance = 88.0;
controls.update();

function makeCanvasTex(w, h, drawFn, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return t;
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

// Soft Slate Shadow Blue (#5A6B9C) radial contact shadow texture
const texSoftShadow = makeCanvasTex(128, 128, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2);
  g.addColorStop(0.0, 'rgba(90, 107, 156, 0.30)');
  g.addColorStop(0.55, 'rgba(90, 107, 156, 0.14)');
  g.addColorStop(1.0, 'rgba(90, 107, 156, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
});
texSoftShadow.wrapS = texSoftShadow.wrapT = THREE.ClampToEdgeWrapping;

// Subtle diagonal gloss sheen texture for smooth floor reflections
const texFloorSheen = makeCanvasTex(256, 256, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0.0, 'rgba(255,255,255,0)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.22)');
  g.addColorStop(0.42, 'rgba(255,255,255,0.0)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.76, 'rgba(255,255,255,0)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
});
texFloorSheen.wrapS = texFloorSheen.wrapT = THREE.ClampToEdgeWrapping;

// Shared mood uniforms updated in O(1) when switching Sunny / Golden / Cozy
const sharedUniforms = {
  uLightDir:   { value: new THREE.Vector3(0.46, 0.86, 0.50).normalize() },
  uLightColor: { value: new THREE.Color('#FFFFFF') },
  uShadowTint: { value: new THREE.Color('#6F82BA') },
  uBright:     { value: 0.91 },
  uShadeMix:   { value: 0.24 },
  uLampTint:   { value: new THREE.Color(PAL.lampGlow) },
  uLampAmount: { value: 0.0 }
};

// Clean flat-vector isometric shader — solid color fills + crisp 3-plane shading (no fuzzy gradients!)
const VECTOR_VERT = /* glsl */ `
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

const VECTOR_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uColorB;
  uniform vec3 uGradMin;
  uniform vec3 uGradMax;
  uniform float uGradAxis;
  uniform vec3 uLightDir;
  uniform vec3 uLightColor;
  uniform vec3 uShadowTint;
  uniform float uBright;
  uniform float uShadeMix;
  uniform vec3 uLampTint;
  uniform float uLampAmount;
  uniform float uOpacity;
  uniform float uUseMap;
  uniform float uSheen;
  uniform float uGlowStrength;
  uniform sampler2D uMap;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;

    // Pure solid flat color fill (zero muddy/rainbow gradient wash!)
    vec3 base = uColor;
    float alpha = uOpacity;
    if (uUseMap > 0.5) {
      vec4 texel = texture2D(uMap, vUv);
      base *= texel.rgb;
      alpha *= texel.a;
    }
    if (alpha < 0.02) discard;

    // Crisp flat 3-plane isometric lighting: bright top, mid front, cool slate-blue shaded side
    float ndl = dot(N, normalize(uLightDir));
    float isTop = step(0.62, N.y);
    float isBot = step(N.y, -0.55);
    float isLit = step(0.22, ndl);

    vec3 col = base * mix(vec3(1.0), uLightColor, 0.45) * uBright;
    if (isTop > 0.5) {
      col *= 1.05;
    } else if (isBot > 0.5) {
      col = mix(col, base * vec3(0.70, 0.76, 0.92), 0.55);
    } else if (isLit < 0.5) {
      col = mix(col, base * vec3(0.76, 0.81, 0.95), uShadeMix * 1.45);
    } else {
      col *= 0.96;
    }

    // Soft cheerful warm glow for lamp shades & evening windows
    if (uGlowStrength > 0.001) {
      col = mix(col, uLampTint, clamp(uGlowStrength * (0.18 + uLampAmount * 0.62), 0.0, 0.86));
    }

    col = clamp(col, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

// Crisp subtle flat-vector crease linework (Slate Shadow Blue #4A5A8E)
const edgeLineMat = new THREE.LineBasicMaterial({ color: '#4B5B8F', transparent: true, opacity: 0.42 });
const edgeLineSoftMat = new THREE.LineBasicMaterial({ color: '#5A6B9C', transparent: true, opacity: 0.28 });
const edgeGeoCache = new WeakMap();

function addEdgeLines(mesh, strong = false) {
  if (!mesh?.geometry) return;
  let eGeo = edgeGeoCache.get(mesh.geometry);
  if (!eGeo) {
    eGeo = new THREE.EdgesGeometry(mesh.geometry, 34);
    edgeGeoCache.set(mesh.geometry, eGeo);
  }
  const lines = new THREE.LineSegments(eGeo, strong ? edgeLineMat : edgeLineSoftMat);
  lines.raycast = () => {};
  lines.name = 'edge';
  mesh.add(lines);
}

// Thin subtle Slate-Blue silhouette contour for rounded items, avatar & smooth spheres
const thinOutlineMat = new THREE.MeshBasicMaterial({
  color: '#4B5B8F',
  side: THREE.BackSide,
  transparent: true,
  opacity: 0.48,
  depthWrite: false
});
function addThinContour(mesh, scale = 1.055) {
  const hull = new THREE.Mesh(mesh.geometry, thinOutlineMat);
  hull.scale.setScalar(scale);
  hull.raycast = () => {};
  hull.name = 'contour';
  mesh.add(hull);
}

// Helper to lighten a hex color subtly for smooth automatic gradient pairing
function autoGradientEnd(hex, amt = 0.16) {
  const c = new THREE.Color(hex);
  c.lerp(new THREE.Color('#FFFFFF'), amt);
  return c;
}

const matCache = new Map();
function vectorMat(color, opts = null) {
  if (!opts) {
    let cached = matCache.get(color);
    if (!cached) {
      cached = createVectorMat(color, {});
      matCache.set(color, cached);
    }
    return cached;
  }
  return createVectorMat(color, opts);
}

function createVectorMat(color, opts) {
  const hasMap = Boolean(opts.map);
  const transparent = Boolean(opts.transparent) || (opts.opacity !== undefined && opts.opacity < 1);
  const colorA = new THREE.Color(color);
  const colorB = opts.colorB
    ? new THREE.Color(opts.colorB)
    : (hasMap ? colorA.clone() : autoGradientEnd(color, opts.gradAmt !== undefined ? opts.gradAmt : 0.15));
  const axis = opts.gradAxis === 'x' ? 1.0 : (opts.gradAxis === 'diag' ? 2.0 : (opts.gradAxis === 'z' ? 3.0 : 0.0));
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor:        { value: colorA },
      uColorB:       { value: colorB },
      uGradMin:      { value: new THREE.Vector3(-0.5, -0.5, -0.5) },
      uGradMax:      { value: new THREE.Vector3( 0.5,  0.5,  0.5) },
      uGradAxis:     { value: axis },
      uLightDir:     sharedUniforms.uLightDir,
      uLightColor:   sharedUniforms.uLightColor,
      uShadowTint:   sharedUniforms.uShadowTint,
      uBright:       sharedUniforms.uBright,
      uShadeMix:     sharedUniforms.uShadeMix,
      uLampTint:     sharedUniforms.uLampTint,
      uLampAmount:   sharedUniforms.uLampAmount,
      uOpacity:      { value: opts.opacity !== undefined ? opts.opacity : 1.0 },
      uUseMap:       { value: hasMap ? 1.0 : 0.0 },
      uMap:          { value: opts.map || texSoftShadow },
      uSheen:        { value: opts.sheen !== undefined ? opts.sheen : 0.0 },
      uGlowStrength: { value: opts.glowStrength !== undefined ? opts.glowStrength : 0.0 }
    },
    vertexShader: VECTOR_VERT,
    fragmentShader: VECTOR_FRAG,
    transparent,
    depthWrite: opts.depthWrite !== undefined ? opts.depthWrite : !transparent,
    side: opts.side !== undefined ? opts.side : THREE.FrontSide
  });
}

// Bind a material's gradient bounds accurately to its geometry's bounding box
function bindGradBounds(mesh) {
  const mat = mesh.material;
  if (!mat?.uniforms?.uGradMin || !mesh.geometry) return mesh;
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const bb = mesh.geometry.boundingBox;
  mat.uniforms.uGradMin.value.copy(bb.min);
  mat.uniforms.uGradMax.value.copy(bb.max);
  return mesh;
}

function addVectorMesh(geo, color, x, y, z, parent, opts = null) {
  const m = new THREE.Mesh(geo, vectorMat(color, opts));
  m.position.set(x, y, z);
  const isSphere = geo.type === 'SphereGeometry';
  if (isSphere) {
    if (!opts?.noEdge && !opts?.transparent) addThinContour(m, opts?.contourScale || 1.045);
  } else if (!opts?.noEdge && !opts?.transparent && geo.type !== 'PlaneGeometry' && geo.type !== 'RingGeometry' && geo.type !== 'CircleGeometry') {
    addEdgeLines(m, Boolean(opts?.strongEdge));
  }
  if (parent) parent.add(m);
  return m;
}

// Clean Slate Shadow Blue (#5A6B9C) soft contact shadow
function addSoftContactShadow(x, y, z, rx, rz, parent, opacity = 0.65) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(rx * 2, rz * 2),
    new THREE.MeshBasicMaterial({
      map: texSoftShadow,
      transparent: true,
      opacity,
      depthWrite: false
    })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y + 0.014, z);
  m.raycast = () => {};
  if (parent) parent.add(m);
  return m;
}

// Clean flat rounded box builder with subtle crisp Slate-Blue crease outlines
function makeBox(w, h, d, color, x, y, z, parent, matOpts = null, radius = null, segs = 1) {
  const minDim = Math.min(w, h, d);
  const r = radius !== null ? Math.min(radius, minDim * 0.45) : Math.min(0.05, minDim * 0.16);
  const geo = r > 0.025 ? new RoundedBoxGeometry(w, h, d, segs, r) : new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, vectorMat(color, matOpts));
  mesh.position.set(x, y, z);
  if (!matOpts?.noEdge && !matOpts?.transparent) addEdgeLines(mesh, matOpts?.strongEdge !== false && Math.min(w, h, d) >= 0.08);
  if (parent) parent.add(mesh);
  return mesh;
}

// Framed @playful_isometric_vector wall sign / art frame: thick white border + solid slate-blue offset shadow!
function makeFramedArt(w, h, tex, x, y, z, parent, rotY = 0, border = 0.14) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  // Solid muted slate-blue offset drop shadow
  makeBox(w + border * 2, h + border * 2, 0.05, PAL.shadow, 0.09, -0.09, -0.02, g, { gradAmt: 0.05 }, 0.10, 1);
  // Thick crisp white rounded frame
  makeBox(w + border * 2, h + border * 2, 0.07, PAL.white, 0, 0, 0.02, g, { gradAmt: 0.02 }, 0.10, 1);
  // Vibrant gradient artwork plane
  const art = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    vectorMat('#FFFFFF', { map: tex })
  );
  art.position.set(0, 0, 0.062);
  g.add(art);
  if (parent) parent.add(g);
  return g;
}

// Subtle translucent floor reflection sheen patch
function addFloorSheen(w, d, x, y, z, parent, opacity = 0.28) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: texFloorSheen, transparent: true, opacity, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y + 0.018, z);
  m.raycast = () => {};
  if (parent) parent.add(m);
  return m;
}

// Procedural sculpted geometry helpers for crisp realistic multi-part silhouettes
function makeLathe(pts, segs, color, x, y, z, parent, opts = null) {
  const vecs = pts.map(([r, yVal]) => new THREE.Vector2(Math.max(0.002, r), yVal));
  const geo = new THREE.LatheGeometry(vecs, segs);
  return addVectorMesh(geo, color, x, y, z, parent, opts);
}

function makeTube(pts, radius, tubularSegs, radialSegs, color, parent, opts = null) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const geo = new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, false);
  const m = new THREE.Mesh(geo, vectorMat(color, opts));
  if (!opts?.noEdge && !opts?.transparent) addEdgeLines(m, Boolean(opts?.strongEdge));
  if (parent) parent.add(m);
  return m;
}

function makeExtrude(shape, depth, bevel, color, x, y, z, parent, opts = null) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: bevel > 0 ? 1 : 0,
    curveSegments: 14
  });
  geo.center();
  return addVectorMesh(geo, color, x, y, z, parent, opts);
}

// Reusable flat pointed leaf shape for lush plants, flowers & apple stem
const leafBladeShape = new THREE.Shape();
leafBladeShape.moveTo(0, 0);
leafBladeShape.quadraticCurveTo(0.16, 0.14, 0.14, 0.36);
leafBladeShape.quadraticCurveTo(0.08, 0.50, 0, 0.58);
leafBladeShape.quadraticCurveTo(-0.08, 0.50, -0.14, 0.36);
leafBladeShape.quadraticCurveTo(-0.16, 0.14, 0, 0);

const leafBladeGeo = new THREE.ExtrudeGeometry(leafBladeShape, {
  depth: 0.025,
  bevelEnabled: false,
  curveSegments: 10
});

// Clean vector potted plant builder — sculpted terracotta pot, dark soil & layered curved leaf clusters!
function makePottedPlant(x, y, z, scale, potColA, _potColB, _leafColA, _leafColB, parent, tall = false) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  addSoftContactShadow(0, 0, 0, 0.56, 0.56, g, 0.52);

  // Turned terracotta pot with flared lip & saucer dish
  makeLathe([
    [0.01, 0.0], [0.34, 0.0], [0.37, 0.05], [0.31, 0.06], [0.27, 0.06],
    [0.37, 0.50], [0.42, 0.52], [0.42, 0.62], [0.36, 0.62], [0.34, 0.54]
  ], 16, potColA, 0, 0, 0, g, { strongEdge: true });
  // Soil mound inside pot
  const soil = addVectorMesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 16), PAL.soil, 0, 0.53, 0, g, { noEdge: true });
  soil.raycast = () => {};

  const leafCols = [PAL.leaf, PAL.olive, PAL.leafDeep, PAL.oliveLight];
  if (tall) {
    // Fiddle-leaf fig style woody curved stem + branching leaf canopy
    makeTube([[0, 0.54, 0], [0.04, 1.02, 0.02], [-0.03, 1.48, -0.02], [0.02, 1.88, 0.03]], 0.042, 10, 8, PAL.woodDark, g, { noEdge: true });
    const leaves = [
      [0.02, 1.06, 0.02, -0.78, 0.2, 0.0, 1.08],
      [-0.02, 1.18, 0.0, -0.68, 2.3, 0.1, 1.12],
      [0.0, 1.32, 0.0, -0.62, 4.1, -0.1, 1.16],
      [-0.03, 1.50, -0.02, -0.58, 1.0, 0.05, 1.24],
      [0.02, 1.62, 0.0, -0.55, 3.2, -0.05, 1.20],
      [0.0, 1.76, 0.02, -0.45, 5.2, 0.05, 1.12],
      [0.02, 1.88, 0.03, -0.25, 0.8, 0.0, 1.0]
    ];
    leaves.forEach(([lx, ly, lz, tilt, yaw, roll, sc], idx) => {
      const holder = new THREE.Group();
      holder.position.set(lx, ly, lz);
      holder.rotation.set(0, yaw, roll);
      const blade = new THREE.Mesh(leafBladeGeo, vectorMat(leafCols[idx % leafCols.length]));
      blade.rotation.x = tilt;
      blade.scale.set(sc * 1.18, sc * 1.05, 1);
      addEdgeLines(blade, false);
      holder.add(blade);
      g.add(holder);
    });
  } else {
    // Lush tabletop/corner rosette plant with fanned upright leaves
    const count = 7;
    for (let i = 0; i < count; i++) {
      const yaw = (i / count) * Math.PI * 2 + 0.25;
      const tilt = i % 2 === 0 ? -0.46 : -0.78;
      const sc = i % 2 === 0 ? 0.96 : 0.82;
      const holder = new THREE.Group();
      holder.position.set(Math.sin(yaw) * 0.08, 0.54, Math.cos(yaw) * 0.08);
      holder.rotation.y = yaw;
      const blade = new THREE.Mesh(leafBladeGeo, vectorMat(leafCols[i % leafCols.length]));
      blade.rotation.x = tilt;
      blade.scale.set(sc, sc * 1.05, 1);
      addEdgeLines(blade, false);
      holder.add(blade);
      g.add(holder);
    }
  }
  if (parent) parent.add(g);
  return g;
}

// Clean static geometric bunting pennant string
function makeBunting(x1, z1, x2, z2, y, parent) {
  const g = new THREE.Group();
  const colors = [PAL.pink, PAL.yellow, PAL.teal, PAL.sky, PAL.lavender, PAL.orange];
  const count = 7;
  const len = Math.hypot(x2 - x1, z2 - z1);
  const ang = Math.atan2(x2 - x1, z2 - z1);
  const cord = addVectorMesh(new THREE.CylinderGeometry(0.025, 0.025, len, 8), PAL.white, (x1 + x2) / 2, y, (z1 + z2) / 2, g);
  cord.rotation.z = Math.PI / 2;
  cord.rotation.y = -ang + Math.PI / 2;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const fx = x1 + (x2 - x1) * t;
    const fz = z1 + (z2 - z1) * t;
    const sag = Math.sin(t * Math.PI) * 0.26;
    const flag = addVectorMesh(new THREE.ConeGeometry(0.22, 0.42, 3), colors[i % colors.length], fx, y - 0.18 - sag, fz, g, { gradAmt: 0.2 });
    flag.rotation.x = Math.PI;
    flag.rotation.y = ang;
    flag.scale.set(1, 1, 0.25);
  }
  if (parent) parent.add(g);
  return g;
}

// ============================================================================
// 5. CLEAN LINELESS @PLAYFUL_ISOMETRIC_VECTOR PROCEDURAL TEXTURES
// ============================================================================
// Clean flat solid textures matching the reference illustration
const texKitchenTile = makeCanvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#F3F9FB';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = (i + j) % 2 === 0 ? '#FFFFFF' : '#CBECE8';
      ctx.fillRect(i * 64 + 1, j * 64 + 1, 62, 62);
    }
  }
  ctx.strokeStyle = 'rgba(90, 107, 156, 0.20)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath(); ctx.moveTo(i * 64, 0); ctx.lineTo(i * 64, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * 64); ctx.lineTo(w, i * 64); ctx.stroke();
  }
}, 2, 3);

const texBathTile = makeCanvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#F4F8FC';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = (i + j) % 2 === 0 ? '#FFFFFF' : '#C7E6F9';
      ctx.fillRect(i * 64 + 1, j * 64 + 1, 62, 62);
    }
  }
  ctx.strokeStyle = 'rgba(90, 107, 156, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath(); ctx.moveTo(i * 64, 0); ctx.lineTo(i * 64, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * 64); ctx.lineTo(w, i * 64); ctx.stroke();
  }
}, 2, 3);

const texWood = makeCanvasTex(256, 256, (ctx, w, h) => {
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#F4F8FC' : '#EAF2F8';
    ctx.fillRect(0, i * 32, w, 32);
    ctx.fillStyle = 'rgba(90, 107, 156, 0.14)';
    ctx.fillRect(0, i * 32, w, 1.5);
  }
}, 2, 2);

const texShingles = makeCanvasTex(512, 512, (ctx, w, h) => {
  ctx.fillStyle = '#F46197';
  ctx.fillRect(0, 0, w, h);
  const cols = 6;
  const rows = 9;
  const cw = w / cols;
  const rh = h / rows;
  const tones = ['#F46197', '#FF78AA', '#EE588E'];
  for (let r = -1; r < rows + 1; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c < cols + 1; c++) {
      const cx = c * cw + off;
      const cy = r * rh;
      ctx.fillStyle = tones[(r + c + 12) % tones.length];
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy + rh * 0.45);
      ctx.quadraticCurveTo(cx + cw * 0.5, cy + rh * 1.15, cx + cw, cy + rh * 0.45);
      ctx.lineTo(cx + cw, cy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(75, 93, 147, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy + rh * 0.45);
      ctx.quadraticCurveTo(cx + cw * 0.5, cy + rh * 1.15, cx + cw, cy + rh * 0.45);
      ctx.stroke();
    }
  }
}, 3.6, 1.8);

const texLawn = makeCanvasTex(512, 512, (ctx, w, h) => {
  ctx.fillStyle = '#B8E4D5';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#A8DAC9';
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(i * 64, 0, 32, h);
  }
}, 2, 1.4);

const texFootball = makeCanvasTex(256, 128, (ctx, w, h) => {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  // Crisp soccer seam mesh connecting pentagon panels
  const pts = [[42, 36], [128, 32], [214, 36], [85, 92], [171, 92], [128, 64]];
  ctx.strokeStyle = 'rgba(75, 93, 147, 0.55)';
  ctx.lineWidth = 2.5;
  [[0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [0, 3], [1, 0], [1, 2], [2, 4], [3, 4]].forEach(([a, b]) => {
    ctx.beginPath(); ctx.moveTo(pts[a][0], pts[a][1]); ctx.lineTo(pts[b][0], pts[b][1]); ctx.stroke();
  });
  ctx.fillStyle = PAL.indigo;
  pts.forEach(([px, py]) => {
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k * 2 * Math.PI / 5) - Math.PI / 2;
      const xx = px + Math.cos(a) * 16;
      const yy = py + Math.sin(a) * 16;
      if (k === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.closePath();
    ctx.fill();
  });
});

// Crisp flat-vector world globe texture (clean continents + latitude lines)
const texGlobe = makeCanvasTex(256, 128, (ctx, w, h) => {
  ctx.fillStyle = PAL.sky;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  for (let y = 26; y < h; y += 26) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  for (let x = 32; x < w; x += 42) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  ctx.fillStyle = PAL.olive;
  // Stylized Americas, Eurasia/Africa, Australia blobs
  [[52, 42, 22, 16], [68, 76, 14, 22], [148, 42, 34, 18], [144, 72, 18, 22], [208, 86, 16, 12]].forEach(([x, y, rx, ry]) => {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0.2, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = PAL.white;
  ctx.fillRect(0, 0, w, 9);
  ctx.fillRect(0, h - 9, w, 9);
});

// Crisp retro handheld console screen decal
const texConsoleScr = makeCanvasTex(160, 96, (ctx, w, h) => {
  ctx.fillStyle = '#2B3A67';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#4FC3F7';
  ctx.fillRect(8, 8, w - 16, h - 24);
  ctx.fillStyle = '#9BC150';
  ctx.fillRect(8, h - 24, w - 16, 16);
  ctx.fillStyle = '#F7D154';
  ctx.beginPath(); ctx.arc(124, 26, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#F46197';
  ctx.fillRect(42, h - 38, 18, 14);
});

// Candy-bright pink-to-yellow gradient vector painting
const texPainting = makeCanvasTex(256, 192, (ctx, w, h) => {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#F46197');
  sky.addColorStop(0.58, '#FFD94A');
  sky.addColorStop(1, '#FFEC8F');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath(); ctx.arc(182, 54, 24, 0, Math.PI * 2); ctx.fill();
  const h1 = ctx.createLinearGradient(0, 90, 0, h);
  h1.addColorStop(0, '#4FC3F7'); h1.addColorStop(1, '#1EB2B8');
  ctx.fillStyle = h1;
  ctx.beginPath(); ctx.arc(76, 196, 108, 0, Math.PI * 2); ctx.fill();
  const h2 = ctx.createLinearGradient(0, 100, 0, h);
  h2.addColorStop(0, '#9B72F2'); h2.addColorStop(1, '#4FC3F7');
  ctx.fillStyle = h2;
  ctx.beginPath(); ctx.arc(198, 200, 94, 0, Math.PI * 2); ctx.fill();
});

// Second vibrant cyan-to-purple abstract geometric canvas
const texGeoArt = makeCanvasTex(256, 192, (ctx, w, h) => {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#4FC3F7');
  bg.addColorStop(1, '#9B72F2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#FFD94A';
  ctx.beginPath(); ctx.arc(74, 72, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#F46197';
  drawRoundedRectPath(ctx, 118, 80, 98, 72, 22); ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath(); ctx.arc(184, 54, 20, 0, Math.PI * 2); ctx.fill();
});

// Rainbow-arc bedroom canvas
const texRainbowArt = makeCanvasTex(256, 160, (ctx, w, h) => {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#FFE2EC');
  bg.addColorStop(1, '#FFF6CC');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  [[96, '#F46197'], [76, '#FF8A5B'], [56, '#FFD94A'], [36, '#4AD9A8'], [18, '#4FC3F7']].forEach(([r, c]) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(w / 2, h - 18, r, Math.PI, 0); ctx.stroke();
  });
});

// Vibrant cyan-to-purple TV screen
const texTV = makeCanvasTex(256, 160, (ctx, w, h) => {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#4FC3F7');
  bg.addColorStop(1, '#9B72F2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#FFD94A';
  ctx.beginPath(); ctx.arc(192, 42, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  [[62, 48, 18], [82, 40, 23], [104, 48, 16]].forEach(([x, y, r]) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#4AD9A8';
  ctx.beginPath(); ctx.arc(64, 172, 92, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#F46197';
  ctx.beginPath(); ctx.arc(190, 178, 86, 0, Math.PI * 2); ctx.fill();
});

const texMonitor = makeCanvasTex(256, 160, (ctx, w, h) => {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#1EB2B8');
  bg.addColorStop(1, '#4FC3F7');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRectPath(ctx, 20, 20, 92, 120, 14); ctx.fill();
  drawRoundedRectPath(ctx, 128, 20, 108, 54, 14); ctx.fill();
  drawRoundedRectPath(ctx, 128, 86, 108, 54, 14); ctx.fill();
  ctx.fillStyle = '#F46197';
  drawRoundedRectPath(ctx, 34, 42, 64, 16, 8); ctx.fill();
  ctx.fillStyle = '#FFD94A';
  drawRoundedRectPath(ctx, 34, 70, 50, 16, 8); ctx.fill();
  ctx.fillStyle = '#9B72F2';
  drawRoundedRectPath(ctx, 34, 98, 60, 16, 8); ctx.fill();
  ctx.fillStyle = '#4AD9A8';
  ctx.beginPath(); ctx.arc(182, 47, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FF8A5B';
  drawRoundedRectPath(ctx, 146, 104, 72, 18, 9); ctx.fill();
});

const texPoster = makeCanvasTex(256, 192, (ctx, w, h) => {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#FFFFFF');
  bg.addColorStop(1, '#EFE8FF');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.font = '700 46px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = PAL.pink;
  ctx.fillText('A B C', w / 2, 82);
  ctx.font = '700 36px Fredoka, Nunito, sans-serif';
  ctx.fillStyle = PAL.teal;
  ctx.fillText('1  2  3', w / 2, 138);
  ctx.fillStyle = PAL.yellow;
  ctx.beginPath(); ctx.arc(38, 38, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PAL.sky;
  ctx.beginPath(); ctx.arc(w - 38, h - 38, 12, 0, Math.PI * 2); ctx.fill();
});

const texPinboard = makeCanvasTex(256, 160, (ctx, w, h) => {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#F5C994');
  bg.addColorStop(1, '#FFDFB6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  [[24, 24, '#FFD94A'], [98, 28, '#F46197'], [172, 22, '#4FC3F7'], [62, 86, '#4AD9A8'], [148, 90, '#9B72F2']].forEach(([x, y, c]) => {
    ctx.fillStyle = c;
    drawRoundedRectPath(ctx, x, y, 56, 48, 10); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(x + 28, y + 10, 5, 0, Math.PI * 2); ctx.fill();
  });
});

const texClockFace = makeCanvasTex(128, 128, (ctx, w, h) => {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = PAL.shadow;
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r1 = i % 3 === 0 ? 40 : 45;
    ctx.lineWidth = i % 3 === 0 ? 5.5 : 3;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * r1, 64 + Math.sin(a) * r1);
    ctx.lineTo(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52);
    ctx.stroke();
  }
  ctx.strokeStyle = PAL.teal;
  ctx.lineWidth = 6.5;
  ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(64, 34); ctx.stroke();
  ctx.strokeStyle = PAL.pink;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(86, 68); ctx.stroke();
  ctx.fillStyle = PAL.yellow;
  ctx.beginPath(); ctx.arc(64, 64, 7.5, 0, Math.PI * 2); ctx.fill();
});

const texWindow = makeCanvasTex(192, 128, (ctx, w, h) => {
  ctx.fillStyle = '#CBE9F9';
  ctx.fillRect(0, 0, w, h);
  // Crisp flat white diagonal reflection stripes (no blurry gradient)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(24, 108); ctx.lineTo(80, 20); ctx.stroke();
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(64, 112); ctx.lineTo(104, 42); ctx.stroke();
  // Crisp thick white mullions & outer slate-blue trim
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
  ctx.strokeStyle = '#5A6B9C';
  ctx.lineWidth = 5;
  ctx.strokeRect(2.5, 2.5, w - 5, h - 5);
});

// Flat geometric hallway runner rug (inspired by reference diamond rug!)
const texHallRug = makeCanvasTex(192, 384, (ctx, w, h) => {
  ctx.fillStyle = '#F7C2D5';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#BFEBE4';
  ctx.fillRect(22, 22, w - 44, h - 44);
  ctx.fillStyle = '#F46197';
  for (let i = 0; i < 3; i++) {
    const cy = 96 + i * 96;
    ctx.beginPath();
    ctx.moveTo(w / 2, cy - 36);
    ctx.lineTo(w / 2 + 44, cy);
    ctx.lineTo(w / 2, cy + 36);
    ctx.lineTo(w / 2 - 44, cy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, w - 28, h - 28);
});

// Flat geometric living room rug (pink diamonds + teal + cream!)
const texLivingRug = makeCanvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#FDF6EE';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#F7B5CD';
  ctx.lineWidth = 22;
  ctx.beginPath(); ctx.arc(w / 2, h / 2, 92, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#8ED8CE';
  ctx.beginPath(); ctx.arc(w / 2, h / 2, 54, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5A6B9C';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(w / 2, h / 2, 114, 0, Math.PI * 2); ctx.stroke();
});

const texStudyRug = makeCanvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#2EC2B8';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(w / 2, h / 2, 86, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#F7D154';
  ctx.beginPath(); ctx.arc(w / 2, h / 2, 42, 0, Math.PI * 2); ctx.fill();
});

const texBedroomRug = makeCanvasTex(256, 192, (ctx, w, h) => {
  ctx.fillStyle = '#F7D154';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, w - 28, h - 28);
});

const texPicnicBlanket = makeCanvasTex(256, 192, (ctx, w, h) => {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = 'rgba(244, 97, 151, 0.42)';
    ctx.fillRect(i * 32, 0, 16, h);
  }
  for (let j = 0; j < 6; j++) {
    ctx.fillStyle = 'rgba(255, 217, 74, 0.36)';
    ctx.fillRect(0, j * 32, w, 16);
  }
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 10;
  drawRoundedRectPath(ctx, 4, 4, w - 8, h - 8, 12);
  ctx.stroke();
});

// Minimalist cheerful vector faces (Slate-navy eyes, Candy-pink cheek blush, happy smile)
function makeFaceTex({ smile = true, eyeSize = 9.5, blushR = 16, eyeSpread = 34, eyeY = 62, smileY = 82 } = {}) {
  return makeCanvasTex(160, 140, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    [-eyeSpread - 16, eyeSpread + 16].forEach(ox => {
      const g = ctx.createRadialGradient(cx + ox, eyeY + 18, 2, cx + ox, eyeY + 18, blushR);
      g.addColorStop(0, 'rgba(244, 97, 151, 0.65)');
      g.addColorStop(1, 'rgba(244, 97, 151, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx + ox, eyeY + 18, blushR, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = PAL.ink;
    [-eyeSpread, eyeSpread].forEach(ox => {
      ctx.beginPath(); ctx.ellipse(cx + ox, eyeY, eyeSize * 0.88, eyeSize, 0, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = '#FFFFFF';
    [-eyeSpread + 2.6, eyeSpread + 2.6].forEach(ox => {
      ctx.beginPath(); ctx.arc(cx + ox, eyeY - 3, eyeSize * 0.30, 0, Math.PI * 2); ctx.fill();
    });
    if (smile) {
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 4.8;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 10, smileY); ctx.quadraticCurveTo(cx, smileY + 9, cx + 10, smileY); ctx.stroke();
    }
  });
}

const texAvatarFace = makeFaceTex({ eyeSize: 9.0, blushR: 19, eyeSpread: 30, eyeY: 58, smileY: 75 });
const texBearFace   = makeFaceTex({ eyeSize: 9.0, blushR: 15, eyeSpread: 32, eyeY: 54, smileY: 74 });
const texCatFace    = makeFaceTex({ eyeSize: 8.2, blushR: 16, eyeSpread: 30, eyeY: 58, smileY: 74 });
const texRobotFace  = makeFaceTex({ eyeSize: 9.6, blushR: 14, eyeSpread: 30, eyeY: 62, smileY: 84 });
const texFrogFace   = makeFaceTex({ eyeSize: 8.5, blushR: 17, eyeSpread: 36, eyeY: 52, smileY: 76 });

const texPadRing = makeCanvasTex(128, 128, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  // Crisp white border ring with Slate Shadow Blue outer tick contrast
  ctx.strokeStyle = PAL.white;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.setLineDash([16, 12]);
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 48, 0, Math.PI * 2);
  ctx.stroke();
});
texPadRing.wrapS = texPadRing.wrapT = THREE.ClampToEdgeWrapping;

// Subtle warm ambient tint lights kept for Cozy/Golden mood switches
const nightGlowMats = [];

// ============================================================================
// 6. SCENE GROUPS, ISOMETRIC DIORAMA BASE & LIVELY VECTOR ROOMS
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

function addFloorFinish(w, d, x, z, mat, parent, floorNum) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, floorNum === 1 ? Y_F1 + 0.01 : Y_F2 + 0.01, z);
  m.userData.walkFloor = floorNum;
  parent.add(m);
  return m;
}

// Interior divider walls with wide 3.4-unit archways & crisp white top border trim
function makeArchDivider(x, colorA, colorB, yBase, h, parent, trimParent) {
  const backLen = ARCH_Z_MIN - HZ_MIN;
  const frontLen = HZ_MAX - ARCH_Z_MAX;
  const archSpan = ARCH_Z_MAX - ARCH_Z_MIN;
  const archMid = (ARCH_Z_MIN + ARCH_Z_MAX) / 2;
  makeBox(WALL_T, h, backLen, colorA, x, yBase + h / 2, HZ_MIN + backLen / 2, parent, null, 0.04, 1);
  makeBox(WALL_T, h, frontLen, colorA, x, yBase + h / 2, ARCH_Z_MAX + frontLen / 2, parent, null, 0.04, 1);
  makeBox(WALL_T, h - ARCH_H, archSpan, colorA, x, yBase + ARCH_H + (h - ARCH_H) / 2, archMid, parent, null, 0.04, 1);
  // Crisp white arch trim bar
  makeBox(WALL_T + 0.10, 0.14, archSpan + 0.12, PAL.white, x, yBase + ARCH_H, archMid, parent, null, 0.05, 1);
  // Crisp teal cutaway wall top caps (matching reference!)
  if (trimParent) {
    makeBox(WALL_T + 0.08, 0.14, backLen, PAL.teal, x, yBase + h + 0.05, HZ_MIN + backLen / 2, trimParent, null, 0.03, 1);
    makeBox(WALL_T + 0.08, 0.14, frontLen, PAL.teal, x, yBase + h + 0.05, ARCH_Z_MAX + frontLen / 2, trimParent, null, 0.03, 1);
    makeBox(WALL_T + 0.08, 0.14, archSpan, PAL.teal, x, yBase + h + 0.05, archMid, trimParent, null, 0.03, 1);
  }
}

// ---- ROUNDED VECTOR GARDEN ISLAND (35.6 × 22.8) WITH WHITE FRAME & SLATE SHADOW ----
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

const lawnShape = makeRoundedIslandShape(35.6, 22.8, 3.0);
const lawnTopGeo = new THREE.ExtrudeGeometry(lawnShape, {
  depth: 0.36, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.14, bevelSegments: 2
});
lawnTopGeo.rotateX(Math.PI / 2);
{
  const pos = lawnTopGeo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) + 17.8) / 35.6;
    uv[i * 2 + 1] = (pos.getZ(i) + 11.4) / 22.8;
  }
  lawnTopGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
const lawn = new THREE.Mesh(lawnTopGeo, vectorMat('#FFFFFF', { map: texLawn, sheen: 0.15 }));
lawn.position.set(0, -0.14, 2.4);
lawn.userData.walkFloor = 0;
grpYard.add(lawn);

// Crisp sky-blue cutaway rim around garden island
const whiteRimGeo = new THREE.ExtrudeGeometry(makeRoundedIslandShape(36.1, 23.3, 3.1), {
  depth: 0.44, bevelEnabled: false
});
whiteRimGeo.rotateX(Math.PI / 2);
const whiteRim = new THREE.Mesh(whiteRimGeo, vectorMat(PAL.sky));
whiteRim.position.set(0, -0.44, 2.4);
addEdgeLines(whiteRim, true);
grpYard.add(whiteRim);

// Solid Slate Shadow Blue (#5A6B9C) offset shadow base slab
const shadowSlabGeo = new THREE.ExtrudeGeometry(makeRoundedIslandShape(36.2, 23.4, 3.2), {
  depth: 0.38, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 1
});
shadowSlabGeo.rotateX(Math.PI / 2);
const shadowSlab = new THREE.Mesh(shadowSlabGeo, new THREE.MeshBasicMaterial({ color: PAL.shadow, transparent: true, opacity: 0.38 }));
shadowSlab.position.set(0.55, -0.82, 2.95);
grpYard.add(shadowSlab);

// Soft rounded stepping stone path from porch to gate
for (let i = 0; i < 4; i++) {
  const stone = addVectorMesh(new THREE.CylinderGeometry(0.66, 0.72, 0.10, 18), PAL.white, i % 2 === 0 ? -0.18 : 0.18, 0.04, 7.8 + i * 1.25, grpYard, { colorB: PAL.skyPale, sheen: 0.25 });
  stone.scale.set(1.18, 1, 0.85);
  stone.userData.walkFloor = 0;
}

// Static solar path light bollards flanking front walkway
[-1.55, 1.55].forEach(bx => {
  addVectorMesh(new THREE.CylinderGeometry(0.10, 0.12, 0.56, 12), PAL.white, bx, 0.28, 9.6, grpYard);
  const lamp = addVectorMesh(new THREE.SphereGeometry(0.14, 12, 10), PAL.yellowLight, bx, 0.62, 9.6, grpYard, { glowStrength: 0.65 });
  nightGlowMats.push(lamp.material);
});

// Clean white rounded picket fence (InstancedMesh — lineless!)
const fenceRuns = [
  [-16.2, 12.6, -2.2, 12.6, 11],
  [  2.2, 12.6, 16.2, 12.6, 11],
  [-16.2, -8.0, -16.2, 12.6, 15],
  [ 16.2, -8.0,  16.2, 12.6, 15]
];
const totalPickets = fenceRuns.reduce((sum, r) => sum + r[4] + 1, 0);
const picketGeo = new RoundedBoxGeometry(0.28, 1.06, 0.20, 2, 0.09);
const picketMesh = new THREE.InstancedMesh(picketGeo, vectorMat(PAL.white, { colorB: PAL.skyPale }), totalPickets);
const picketDummy = new THREE.Object3D();
let picketIdx = 0;

fenceRuns.forEach(([x1, z1, x2, z2, count]) => {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const ang = Math.atan2(x2 - x1, z2 - z1);
  const mx = (x1 + x2) / 2;
  const mz = (z1 + z2) / 2;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    picketDummy.position.set(x1 + (x2 - x1) * t, 0.53, z1 + (z2 - z1) * t);
    picketDummy.rotation.set(0, ang, 0);
    picketDummy.updateMatrix();
    picketMesh.setMatrixAt(picketIdx++, picketDummy.matrix);
  }
  const r1 = makeBox(0.12, 0.12, len, PAL.tealPale, mx, 0.36, mz, grpYard, null, 0.05, 1);
  r1.rotation.y = ang;
  const r2 = makeBox(0.12, 0.12, len, PAL.white, mx, 0.78, mz, grpYard, null, 0.05, 1);
  r2.rotation.y = ang;
});
picketMesh.instanceMatrix.needsUpdate = true;
grpYard.add(picketMesh);

// Classic arched-top extruded mailbox with door seam, handle & flag
addSoftContactShadow(3.3, 0, 10.2, 0.68, 0.58, grpYard);
addVectorMesh(new THREE.CylinderGeometry(0.11, 0.14, 1.24, 14), PAL.white, 3.3, 0.62, 10.2, grpYard);
makeBox(0.32, 0.08, 0.86, PAL.wood, 3.3, 1.18, 10.2, grpYard, null, 0.02, 1);
const mbShape = new THREE.Shape();
mbShape.moveTo(-0.30, -0.26); mbShape.lineTo(0.30, -0.26); mbShape.lineTo(0.30, 0.04);
mbShape.absarc(0, 0.04, 0.30, 0, Math.PI, false); mbShape.closePath();
makeExtrude(mbShape, 0.82, 0.03, PAL.pink, 3.3, 1.48, 10.2, grpYard, { strongEdge: true });
// Front curved door latch + pivoted red/yellow mail flag
makeBox(0.50, 0.38, 0.05, PAL.pinkLight, 3.3, 1.44, 10.63, grpYard, null, 0.03, 1);
makeBox(0.14, 0.06, 0.06, PAL.white, 3.3, 1.56, 10.67, grpYard, null, 0.02, 1);
makeBox(0.05, 0.38, 0.08, PAL.yellow, 3.63, 1.52, 10.12, grpYard, null, 0.015, 1);
makeBox(0.06, 0.14, 0.22, PAL.yellow, 3.63, 1.66, 10.24, grpYard, null, 0.015, 1);

// Realistic stylized Apple Tree with flared roots, curved branches & layered canopy
const tree1 = new THREE.Group();
addSoftContactShadow(0, 0, 0, 2.6, 2.1, tree1, 0.65);
makeLathe([
  [0.01, 0.0], [0.76, 0.0], [0.60, 0.36], [0.46, 1.4], [0.38, 2.6], [0.30, 3.25], [0.01, 3.25]
], 14, PAL.woodDark, 0, 0, 0, tree1, { strongEdge: true });
// Spreading branches reaching into canopy
makeTube([[0.15, 2.35, 0.05], [-0.55, 2.95, 0.30], [-1.05, 3.35, 0.45]], 0.14, 8, 8, PAL.woodDark, tree1, { noEdge: true });
makeTube([[-0.10, 2.25, -0.05], [0.58, 2.85, -0.22], [1.08, 3.25, -0.32]], 0.13, 8, 8, PAL.woodDark, tree1, { noEdge: true });
[
  [0, 4.02, 0, 1.88, PAL.leaf],
  [-1.20, 3.50, 0.48, 1.24, PAL.olive],
  [1.18, 3.42, -0.34, 1.26, PAL.leafDeep],
  [0.14, 5.10, 0.12, 1.26, PAL.oliveLight],
  [-0.55, 4.55, -0.68, 1.02, PAL.leaf],
  [0.65, 4.48, 0.62, 0.96, PAL.olive]
].forEach(([px, py, pz, r, ca]) => {
  const f = addVectorMesh(new THREE.SphereGeometry(r, 18, 14), ca, px, py, pz, tree1, { contourScale: 1.032 });
  f.scale.set(1.06, 0.90, 0.98);
});
[[-1.02, 3.52, 1.44], [0.85, 4.10, 1.38], [-0.06, 4.82, 1.22], [0.92, 3.35, 0.94]].forEach(([ax, ay, az]) => {
  addVectorMesh(new THREE.SphereGeometry(0.22, 12, 10), PAL.pink, ax, ay, az, tree1);
});
tree1.position.set(-14.0, 0, 2.5);
grpYard.add(tree1);

// Second realistic branched tree (olive & fresh green)
const tree2 = new THREE.Group();
addSoftContactShadow(0, 0, 0, 2.1, 1.75, tree2, 0.65);
makeLathe([
  [0.01, 0.0], [0.64, 0.0], [0.50, 0.32], [0.38, 1.4], [0.30, 2.6], [0.24, 3.0], [0.01, 3.0]
], 14, PAL.woodDark, 0, 0, 0, tree2, { strongEdge: true });
makeTube([[0.0, 2.2, 0.0], [0.62, 2.8, 0.28], [0.95, 3.15, 0.32]], 0.12, 8, 8, PAL.woodDark, tree2, { noEdge: true });
makeTube([[0.0, 2.1, 0.0], [-0.55, 2.75, -0.22], [-0.88, 3.25, -0.28]], 0.11, 8, 8, PAL.woodDark, tree2, { noEdge: true });
[
  [0, 3.76, 0, 1.66, PAL.leaf],
  [0.98, 3.28, 0.34, 1.10, PAL.olive],
  [-0.86, 3.45, -0.30, 1.12, PAL.leafDeep],
  [0.10, 4.68, -0.10, 1.02, PAL.oliveLight]
].forEach(([px, py, pz, r, ca]) => {
  const f = addVectorMesh(new THREE.SphereGeometry(r, 16, 14), ca, px, py, pz, tree2, { contourScale: 1.032 });
  f.scale.set(1.05, 0.92, 0.98);
});
tree2.position.set(14.0, 0, -4.0);
grpYard.add(tree2);

// Slatted garden bench with armrests & curved frame legs
addSoftContactShadow(-8.8, 0, 9.5, 1.48, 0.72, grpYard);
[-0.28, 0.0, 0.28].forEach(oz => {
  makeBox(2.44, 0.08, 0.22, PAL.teal, -8.8, 0.56, 9.5 + oz, grpYard, null, 0.02, 1);
});
[0.82, 1.04, 1.26].forEach(oy => {
  makeBox(2.44, 0.16, 0.09, PAL.teal, -8.8, oy, 9.90, grpYard, null, 0.02, 1);
});
[-9.78, -7.82].forEach(lx => {
  makeBox(0.12, 0.56, 0.12, PAL.indigo, lx, 0.28, 9.18, grpYard, null, 0.02, 1);
  makeBox(0.12, 1.28, 0.12, PAL.indigo, lx, 0.64, 9.84, grpYard, null, 0.02, 1);
  // Armrest bar
  makeBox(0.14, 0.08, 0.74, PAL.white, lx, 0.80, 9.51, grpYard, null, 0.02, 1);
  makeBox(0.12, 0.24, 0.10, PAL.indigo, lx, 0.68, 9.20, grpYard, null, 0.02, 1);
});

// Front-right & front-left rounded tulip flowerbeds
function makeFlowerBed(cx, cz, w, d, count) {
  addSoftContactShadow(cx, 0, cz, w * 0.55, d * 0.65, grpYard, 0.45);
  makeBox(w, 0.30, d, PAL.white, cx, 0.15, cz, grpYard, { colorB: PAL.skyPale }, 0.12, 2);
  makeBox(w - 0.30, 0.12, d - 0.28, PAL.lavender, cx, 0.28, cz, grpYard, { colorB: PAL.shadow }, 0.05, 1);
  const fCols = [PAL.pink, PAL.yellow, PAL.lavender, PAL.sky, PAL.orange, PAL.pinkLight];
  for (let i = 0; i < count; i++) {
    const tx = cx - (w - 1.0) / 2 + (i * (w - 1.0)) / Math.max(1, count - 1);
    const tz = cz + (i % 2 === 0 ? -0.14 : 0.14);
    addVectorMesh(new THREE.CylinderGeometry(0.045, 0.045, 0.46, 8), PAL.mintDeep, tx, 0.52, tz, grpYard);
    const leaf = addVectorMesh(new THREE.SphereGeometry(0.13, 10, 8), PAL.mint, tx + (i % 2 === 0 ? 0.10 : -0.10), 0.42, tz + 0.04, grpYard);
    leaf.scale.set(0.55, 1.35, 0.35);
    leaf.rotation.z = i % 2 === 0 ? -0.52 : 0.52;
    const bud = addVectorMesh(new THREE.SphereGeometry(0.21, 14, 12), fCols[i % fCols.length], tx, 0.80, tz, grpYard, { colorB: PAL.white, gradAmt: 0.28 });
    bud.scale.set(1.04, 1.18, 0.96);
  }
}
makeFlowerBed(8.6, 9.5, 3.8, 1.32, 6);
makeFlowerBed(-7.0, 7.2, 3.4, 1.05, 5);
makeFlowerBed(7.0, 7.2, 3.4, 1.05, 5);

// Sculpted LatheGeometry pedestal Birdbath with rolled rim & basin water
const bbGrp = new THREE.Group();
bbGrp.position.set(-12.8, 0, 8.6);
addSoftContactShadow(0, 0, 0, 0.74, 0.74, bbGrp, 0.55);
makeLathe([
  [0.01, 0.0], [0.46, 0.0], [0.44, 0.09], [0.30, 0.18], [0.16, 0.34],
  [0.14, 0.72], [0.22, 0.88], [0.18, 0.98], [0.58, 1.12], [0.66, 1.24],
  [0.64, 1.30], [0.55, 1.30], [0.48, 1.20], [0.01, 1.16]
], 20, PAL.white, 0, 0, 0, bbGrp, { strongEdge: true });
addVectorMesh(new THREE.CylinderGeometry(0.50, 0.50, 0.04, 22), PAL.sky, 0, 1.23, 0, bbGrp, { noEdge: true });
grpYard.add(bbGrp);

// Playful Picnic Blanket on right-front lawn (anchor: g_blanket)
const picnic = makeBox(3.0, 0.05, 2.2, '#FFFFFF', 12.8, 0.025, 8.6, grpYard, { map: texPicnicBlanket }, 0.04, 1);
picnic.userData.walkFloor = 0;

// Decorative leafy green rounded garden bushes along house sides
[
  [-13.0, -3.5, 1.15, PAL.leaf],
  [-12.8,  6.2, 0.95, PAL.olive],
  [ 13.0,  2.5, 1.05, PAL.leaf],
  [ 12.8, -6.2, 0.92, PAL.leafDeep]
].forEach(([bx, bz, r, ca]) => {
  addSoftContactShadow(bx, 0, bz, r * 1.1, r * 0.95, grpYard, 0.48);
  const b = addVectorMesh(new THREE.SphereGeometry(r, 18, 14), ca, bx, r * 0.62, bz, grpYard, { contourScale: 1.04 });
  b.scale.set(1.22, 0.78, 1.05);
  [[0.4, 0.25, 0.72, PAL.pink], [-0.45, 0.18, 0.65, PAL.yellow], [0.0, 0.45, 0.58, PAL.white]].forEach(([dx, dy, dz, col]) => {
    addVectorMesh(new THREE.SphereGeometry(0.11, 10, 8), col, bx + dx * r, r * 0.62 + dy * r, bz + dz * r, grpYard);
  });
});

// Cozy rounded porch step & welcome mat
makeBox(3.6, 0.22, 1.32, PAL.white, 0, 0.11, HZ_MAX + 0.66, grpYard, { colorB: PAL.skyPale }, 0.10, 2);
makeBox(2.0, 0.05, 0.86, PAL.pink, 0, 0.24, HZ_MAX + 0.72, grpYard, { colorB: PAL.orange, gradAxis: 'x' }, 0.03, 1);

// Subtle Slate Shadow Blue contact glow beneath the expanded house
addSoftContactShadow(0, 0, 0, 13.2, 7.8, grpYard, 0.62);

// ---- FLOOR 1 (23.6 × 12.8) — solid reference color blocking! ----
const f1Slab = makeBox(HX * 2 + 0.3, 0.28, HZ_MAX * 2 + 0.3, PAL.sky, 0, 0.06, 0, grpF1, null, 0.04, 1);
f1Slab.userData.walkFloor = 1;

addFloorFinish(HX - DX, HZ_MAX * 2, -(HX + DX) / 2, 0, vectorMat('#FFFFFF', { map: texKitchenTile }), grpF1, 1);
addFloorFinish(DX * 2,  HZ_MAX * 2,  0.0,            0, vectorMat('#FFFFFF', { map: texWood }), grpF1, 1);
addFloorFinish(HX - DX, HZ_MAX * 2,  (HX + DX) / 2,  0, vectorMat('#FFFFFF', { map: texWood }), grpF1, 1);

// Solid crisp room walls: Sunny Yellow Kitchen, Butter Cream Hallway, Mint-Teal Living Room!
makeBox(HX - DX, F1_WALL_H, WALL_T, PAL.yellow,     -(HX + DX) / 2, Y_F1 + F1_WALL_H / 2, HZ_MIN, grpF1, null, 0.03, 1);
makeBox(DX * 2,  F1_WALL_H, WALL_T, PAL.butterWall,  0,             Y_F1 + F1_WALL_H / 2, HZ_MIN, grpF1, null, 0.03, 1);
makeBox(HX - DX, F1_WALL_H, WALL_T, PAL.tealLight,  (HX + DX) / 2,  Y_F1 + F1_WALL_H / 2, HZ_MIN, grpF1, null, 0.03, 1);

const kwWin = makeBox(2.6, 1.72, 0.12, '#FFFFFF', -7.6, Y_F1 + 2.75, HZ_MIN + 0.18, grpF1, { map: texWindow, glowStrength: 0.35 }, 0.04, 1);
nightGlowMats.push(kwWin.material);
makeBox(WALL_T, F1_WALL_H, HZ_MAX * 2 + 0.2, PAL.yellow,    -HX, Y_F1 + F1_WALL_H / 2, 0, grpF1, null, 0.03, 1);
makeBox(WALL_T, F1_WALL_H, HZ_MAX * 2 + 0.2, PAL.tealLight,  HX, Y_F1 + F1_WALL_H / 2, 0, grpF1, null, 0.03, 1);

makeArchDivider(-DX, PAL.yellow, PAL.yellow, Y_F1, F1_WALL_H, grpF1, grpF1Trim);
makeArchDivider( DX, PAL.tealLight, PAL.tealLight, Y_F1, F1_WALL_H, grpF1, grpF1Trim);

// Crisp teal cutaway top trim along rear wall
makeBox(HX * 2 + 0.3, 0.14, WALL_T + 0.10, PAL.teal, 0, Y_F1 + F1_WALL_H + 0.05, HZ_MIN, grpF1Trim, null, 0.03, 1);

// Dollhouse low front cutaway edge bar (sky-blue!)
const f1TrimSegW = HX - DOOR_HALF_W;
makeBox(f1TrimSegW, 0.22, WALL_T, PAL.teal, -DOOR_HALF_W - f1TrimSegW / 2, Y_F1 + 0.11, HZ_MAX, grpF1Trim, null, 0.04, 1);
makeBox(f1TrimSegW, 0.22, WALL_T, PAL.teal,  DOOR_HALF_W + f1TrimSegW / 2, Y_F1 + 0.11, HZ_MAX, grpF1Trim, null, 0.04, 1);

// Crisp solid exterior front wall in Full House mode (teal & soft cream!)
makeBox(f1TrimSegW, F1_WALL_H, WALL_T, PAL.tealLight, -DOOR_HALF_W - f1TrimSegW / 2, Y_F1 + F1_WALL_H / 2, HZ_MAX, grpF1FrontWall, null, 0.04, 1);
makeBox(f1TrimSegW, F1_WALL_H, WALL_T, PAL.tealLight,  DOOR_HALF_W + f1TrimSegW / 2, Y_F1 + F1_WALL_H / 2, HZ_MAX, grpF1FrontWall, null, 0.04, 1);
makeBox(DOOR_HALF_W * 2, F1_WALL_H - 3.0, WALL_T, PAL.tealLight, 0, Y_F1 + 3.0 + (F1_WALL_H - 3.0) / 2, HZ_MAX, grpF1FrontWall, null, 0.04, 1);
makeBox(HX * 2 + 0.55, 0.24, 0.42, PAL.indigo, 0, Y_F2 - 0.12, HZ_MAX + 0.06, grpF1FrontWall, null, 0.05, 1);
[-7.8, 7.8].forEach(wx => {
  const win = makeBox(2.8, 1.85, 0.14, '#FFFFFF', wx, Y_F1 + 2.25, HZ_MAX + 0.12, grpF1FrontWall, { map: texWindow, glowStrength: 0.55 }, 0.06, 1);
  nightGlowMats.push(win.material);
  makeBox(0.46, 1.88, 0.16, PAL.teal, wx - 1.66, Y_F1 + 2.25, HZ_MAX + 0.12, grpF1FrontWall, { colorB: PAL.sky }, 0.09, 1);
  makeBox(0.46, 1.88, 0.16, PAL.teal, wx + 1.66, Y_F1 + 2.25, HZ_MAX + 0.12, grpF1FrontWall, { colorB: PAL.sky }, 0.09, 1);
});
// Striped candy awning above front door
makeBox(4.2, 0.24, 1.65, PAL.pink, 0, Y_F1 + 3.25, HZ_MAX + 0.78, grpF1FrontWall, { colorB: PAL.yellow, gradAxis: 'x' }, 0.10, 2).rotation.x = 0.22;

// Openable Front Door (wide 2.8-unit candy-pink to coral gradient + crisp white frame)
const frontDoorPivot = new THREE.Group();
frontDoorPivot.position.set(-DOOR_HALF_W, Y_F1, HZ_MAX);
const fDoorMesh = makeBox(DOOR_HALF_W * 2, 2.98, 0.18, PAL.pink, DOOR_HALF_W, 1.49, 0, frontDoorPivot, { colorB: PAL.orange, gradAxis: 'diag' }, 0.10, 2);
const fDoorWin = new THREE.Mesh(new THREE.CircleGeometry(0.40, 24), vectorMat('#FFFFFF', { map: texWindow, glowStrength: 0.5 }));
fDoorWin.position.set(DOOR_HALF_W, 2.12, 0.10);
frontDoorPivot.add(fDoorWin);
nightGlowMats.push(fDoorWin.material);
addVectorMesh(new THREE.SphereGeometry(0.14, 14, 12), PAL.yellow, DOOR_HALF_W * 2 - 0.36, 1.32, 0.14, frontDoorPivot);
fDoorMesh.userData.toggleDoor = 'front';
grpF1FrontWall.add(frontDoorPivot);
let frontDoorOpen = false;

// 12-Step Iconic Sky-Blue & Candy-Pink Staircase (matching the reference!)
const stepW = (STAIR_X_END - STAIR_X_START) / STAIR_STEPS;
const stepH = (Y_F2 - Y_F1) / STAIR_STEPS;
for (let i = 0; i < STAIR_STEPS; i++) {
  const h = (i + 1) * stepH;
  const sx = STAIR_X_START + (i + 0.5) * stepW;
  // Solid Sky-Blue stair riser block
  makeBox(stepW + 0.04, stepH, STAIR_Z_MAX - STAIR_Z_MIN, PAL.sky, sx, Y_F1 + h - stepH / 2, STAIR_Z_MID, grpF1, null, 0.02, 1);
  // Crisp Candy-Pink flat stair tread cap
  makeBox(stepW + 0.06, 0.07, STAIR_Z_MAX - STAIR_Z_MIN + 0.04, PAL.pink, sx, Y_F1 + h - 0.02, STAIR_Z_MID, grpF1, null, 0.02, 1);
}
const railLen = Math.hypot(STAIR_X_END - STAIR_X_START, Y_F2 - Y_F1);
const stairAng = Math.atan2(Y_F2 - Y_F1, STAIR_X_END - STAIR_X_START);
makeBox(railLen + 0.1, 0.28, 0.18, PAL.sky, 0, (Y_F1 + Y_F2) / 2 - 0.10, STAIR_Z_MAX + 0.02, grpF1, null, 0.04, 1).rotation.z = stairAng;
makeBox(railLen, 0.15, 0.15, PAL.indigo, 0, (Y_F1 + Y_F2) / 2 + 0.94, STAIR_Z_MAX + 0.08, grpF1, null, 0.05, 1).rotation.z = stairAng;
makeBox(0.11, 0.96, 0.11, PAL.indigo, STAIR_X_START, Y_F1 + 0.48, STAIR_Z_MAX + 0.08, grpF1, null, 0.03, 1);
makeBox(0.11, 0.96 + (Y_F2 - Y_F1) * 0.5, 0.11, PAL.indigo, 0, Y_F1 + (0.96 + (Y_F2 - Y_F1) * 0.5) / 2, STAIR_Z_MAX + 0.08, grpF1, null, 0.03, 1);
// Vertical balusters along the open stair stringer
for (let i = 1; i < STAIR_STEPS; i++) {
  if (i === 6) continue;
  const frac = i / STAIR_STEPS;
  const bx = STAIR_X_START + frac * (STAIR_X_END - STAIR_X_START);
  const by = Y_F1 + frac * (Y_F2 - Y_F1);
  makeBox(0.05, 0.94, 0.05, PAL.white, bx, by + 0.47, STAIR_Z_MAX + 0.08, grpF1, { strongEdge: false }, 0.015, 1);
}
addVectorMesh(new THREE.SphereGeometry(0.14, 14, 12), PAL.pink, STAIR_X_START, Y_F1 + 1.02, STAIR_Z_MAX + 0.08, grpF1);

// ---- KITCHEN (F1) — shaker cabinets, oven door, gooseneck faucet & realistic dining set ----
makeBox(5.1, 0.12, 1.08, PAL.woodDark, -8.75, Y_F1 + 0.06, -5.62, grpF1, null, 0.02, 1); // recessed toe-kick
makeBox(5.1, 1.18, 1.22, PAL.wood, -8.75, Y_F1 + 0.71, -5.55, grpF1, null, 0.05, 1);
// Recessed shaker cabinet doors, top drawers & brass pulls
[-10.42, -9.14, -7.86, -6.58].forEach(dx => {
  makeBox(1.12, 0.24, 0.06, PAL.woodLight, dx, Y_F1 + 1.10, -4.92, grpF1, null, 0.02, 1);
  makeBox(0.24, 0.04, 0.06, PAL.yellow, dx, Y_F1 + 1.10, -4.87, grpF1, { noEdge: true }, 0.015, 1);
  makeBox(1.12, 0.72, 0.06, PAL.woodLight, dx, Y_F1 + 0.54, -4.92, grpF1, null, 0.02, 1);
  addVectorMesh(new THREE.SphereGeometry(0.045, 8, 8), PAL.yellow, dx + 0.36, Y_F1 + 0.72, -4.86, grpF1, { noEdge: true });
});
makeBox(5.24, 0.14, 1.32, PAL.white, -8.75, Y_F1 + 1.35, -5.55, grpF1, null, 0.03, 1);
makeBox(6.3, 0.72, 0.08, PAL.white, -8.15, Y_F1 + 1.72, -6.22, grpF1, null, 0.02, 1);
// Upper wall cabinets with dual doors & handles
makeBox(2.2, 0.96, 0.78, PAL.wood, -10.35, Y_F1 + 3.15, -5.88, grpF1, null, 0.05, 1);
[-10.88, -9.82].forEach((dx, i) => {
  makeBox(0.96, 0.80, 0.06, PAL.woodLight, dx, Y_F1 + 3.15, -5.47, grpF1, null, 0.02, 1);
  addVectorMesh(new THREE.SphereGeometry(0.05, 8, 8), PAL.yellow, dx + (i === 0 ? 0.34 : -0.34), Y_F1 + 2.90, -5.41, grpF1, { noEdge: true });
});
// Tapered range hood
makeBox(1.38, 0.24, 0.96, PAL.wood, -5.65, Y_F1 + 2.86, -5.74, grpF1, null, 0.04, 1);
makeBox(0.66, 0.86, 0.56, PAL.woodLight, -5.65, Y_F1 + 3.40, -5.94, grpF1, null, 0.04, 1);
// Recessed sink basin + gooseneck faucet + twin handles
makeBox(1.06, 0.08, 0.70, PAL.skyPale, -7.6, Y_F1 + 1.40, -5.55, grpF1, null, 0.02, 1);
addVectorMesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10), PAL.shadow, -7.6, Y_F1 + 1.44, -5.55, grpF1, { noEdge: true });
makeTube([[-7.6, Y_F1 + 1.44, -5.88], [-7.6, Y_F1 + 1.78, -5.88], [-7.6, Y_F1 + 1.84, -5.68], [-7.6, Y_F1 + 1.72, -5.58]], 0.032, 12, 8, PAL.shadow, grpF1, { noEdge: true });
[-7.80, -7.40].forEach(hx => {
  addVectorMesh(new THREE.CylinderGeometry(0.032, 0.04, 0.10, 8), PAL.shadow, hx, Y_F1 + 1.47, -5.86, grpF1, { noEdge: true });
});
// Detailed Stove & Oven (window, door handle, 4 burners, 4 control knobs)
makeBox(1.24, 1.30, 1.22, PAL.wood, -5.65, Y_F1 + 0.65, -5.55, grpF1, null, 0.05, 1);
makeBox(1.26, 0.06, 1.24, PAL.white, -5.65, Y_F1 + 1.32, -5.55, grpF1, null, 0.02, 1);
makeBox(1.10, 0.66, 0.06, PAL.white, -5.65, Y_F1 + 0.58, -4.93, grpF1, null, 0.03, 1);
makeBox(0.82, 0.40, 0.04, PAL.shadow, -5.65, Y_F1 + 0.52, -4.89, grpF1, null, 0.02, 1);
makeBox(0.86, 0.06, 0.08, PAL.indigo, -5.65, Y_F1 + 0.84, -4.85, grpF1, { noEdge: true }, 0.02, 1);
[-6.05, -5.78, -5.52, -5.25].forEach(kx => {
  addVectorMesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 10), PAL.indigo, kx, Y_F1 + 1.12, -4.90, grpF1, { noEdge: true }).rotation.x = Math.PI / 2;
});
for (let i = 0; i < 4; i++) {
  addVectorMesh(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 14), PAL.shadow, -5.95 + (i % 2) * 0.58, Y_F1 + 1.36, -5.82 + Math.floor(i / 2) * 0.48, grpF1, { noEdge: true });
  addVectorMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 12), PAL.indigo, -5.95 + (i % 2) * 0.58, Y_F1 + 1.365, -5.82 + Math.floor(i / 2) * 0.48, grpF1, { noEdge: true });
}
// Detailed counter espresso maker & canisters
makeBox(0.42, 0.50, 0.36, PAL.pink, -10.65, Y_F1 + 1.66, -5.58, grpF1, null, 0.05, 1);
makeBox(0.30, 0.14, 0.12, PAL.white, -10.65, Y_F1 + 1.82, -5.36, grpF1, null, 0.02, 1);
makeBox(0.28, 0.06, 0.24, PAL.shadow, -10.65, Y_F1 + 1.44, -5.36, grpF1, null, 0.015, 1);
addVectorMesh(new THREE.CylinderGeometry(0.11, 0.09, 0.18, 12), PAL.white, -10.65, Y_F1 + 1.56, -5.36, grpF1, { noEdge: true });
addVectorMesh(new THREE.CylinderGeometry(0.14, 0.13, 0.28, 14), PAL.teal, -6.7, Y_F1 + 1.54, -5.75, grpF1);
addVectorMesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 14), PAL.woodDark, -6.7, Y_F1 + 1.70, -5.75, grpF1, { noEdge: true });
addVectorMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 14), PAL.orange, -6.4, Y_F1 + 1.51, -5.72, grpF1);
addVectorMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 14), PAL.white, -6.4, Y_F1 + 1.64, -5.72, grpF1, { noEdge: true });
addVectorMesh(new THREE.CylinderGeometry(0.50, 0.50, 0.10, 26), PAL.shadow, -9.74, Y_F1 + 3.04, -6.26, grpF1).rotation.x = Math.PI / 2;
addVectorMesh(new THREE.CylinderGeometry(0.48, 0.48, 0.12, 26), PAL.white, -9.8, Y_F1 + 3.1, -6.20, grpF1).rotation.x = Math.PI / 2;
const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.39, 24), vectorMat('#FFFFFF', { map: texClockFace }));
clockFace.position.set(-9.8, Y_F1 + 3.1, -6.12); grpF1.add(clockFace);
makePottedPlant(-11.0, Y_F1, 4.9, 0.85, PAL.orange, PAL.orange, PAL.leaf, PAL.olive, grpF1, false);

// Retro Sky-Blue Fridge with crisper drawer, shelves, gasket, hinges & vertical handle
const fridgeGroup = new THREE.Group();
fridgeGroup.position.set(-11.00, Y_F1, -1.9);
addSoftContactShadow(0, 0, 0, 0.88, 0.88, fridgeGroup, 0.58);
makeBox(0.20, 2.56, 1.28, PAL.sky, -0.52, 1.28, 0, fridgeGroup, null, 0.08, 1);
makeBox(1.20, 2.56, 0.14, PAL.sky, 0, 1.28, -0.57, fridgeGroup, null, 0.06, 1);
makeBox(1.20, 2.56, 0.14, PAL.sky, 0, 1.28,  0.57, fridgeGroup, null, 0.06, 1);
makeBox(1.22, 0.18, 1.30, PAL.white, 0, 2.48, 0, fridgeGroup, null, 0.08, 1);
makeBox(1.22, 0.16, 1.30, PAL.skyDeep, 0, 0.08, 0, fridgeGroup, null, 0.06, 1);
// Interior liner, main shelf, upper shelf & crisper drawer box
makeBox(0.96, 0.07, 1.04, PAL.white, -0.05, 1.04, 0, fridgeGroup, null, 0.02, 1);
makeBox(0.92, 0.06, 1.02, PAL.skyPale, -0.06, 1.72, 0, fridgeGroup, null, 0.02, 1);
makeBox(0.84, 0.44, 0.96, PAL.white, -0.06, 0.38, 0, fridgeGroup, null, 0.03, 1);
makeBox(0.06, 0.08, 0.36, PAL.skyLight, 0.37, 0.52, 0, fridgeGroup, { noEdge: true }, 0.02, 1);
const fridgeDoorPivot = new THREE.Group();
fridgeDoorPivot.position.set(0.58, 0, 0.56);
const frDoor = makeBox(0.18, 2.42, 1.18, PAL.sky, 0, 1.28, -0.56, fridgeDoorPivot, null, 0.08, 2);
// Interior gasket rim & curved vertical door handle
makeBox(0.04, 2.24, 1.02, PAL.white, -0.09, 1.28, -0.56, fridgeDoorPivot, { noEdge: true }, 0.02, 1);
makeTube([[0.12, 1.18, -0.96], [0.22, 1.26, -0.96], [0.22, 1.72, -0.96], [0.12, 1.80, -0.96]], 0.035, 12, 8, PAL.white, fridgeDoorPivot, { noEdge: true });
// Top & bottom door hinges
makeBox(0.10, 0.12, 0.08, PAL.white, 0.0, 2.34, 0.04, fridgeDoorPivot, { noEdge: true }, 0.02, 1);
makeBox(0.10, 0.12, 0.08, PAL.white, 0.0, 0.24, 0.04, fridgeDoorPivot, { noEdge: true }, 0.02, 1);
// Cute fridge magnets on outside door
[[0.10, 2.02, -0.35, PAL.pink], [0.10, 1.84, -0.52, PAL.yellow], [0.10, 2.06, -0.68, PAL.mint]].forEach(([mx, my, mz, mc]) => {
  makeBox(0.05, 0.14, 0.14, mc, mx, my, mz, fridgeDoorPivot, null, 0.04, 1);
});
frDoor.userData.toggleDoor = 'fridge';
fridgeDoorPivot.rotation.y = -Math.PI * 0.58;
fridgeGroup.add(fridgeDoorPivot);
grpF1.add(fridgeGroup);
let fridgeOpen = true;

// Round Pedestal Dining Table & Slatted Chairs (Sunny Mustard Yellow!)
addSoftContactShadow(-7.4, Y_F1, 2.3, 1.5, 1.5, grpF1, 0.55);
makeLathe([
  [0.01, 0.0], [0.76, 0.0], [0.72, 0.08], [0.30, 0.18], [0.16, 0.36],
  [0.14, 0.92], [0.24, 1.08], [0.24, 1.12], [0.01, 1.12]
], 20, PAL.yellowDeep, -7.4, Y_F1, 2.3, grpF1, { strongEdge: true });
addVectorMesh(new THREE.CylinderGeometry(1.24, 1.22, 0.14, 28), PAL.yellow, -7.4, Y_F1 + 1.18, 2.3, grpF1, { strongEdge: true });
addVectorMesh(new THREE.CylinderGeometry(0.30, 0.30, 0.03, 20), PAL.tealPale, -7.4, Y_F1 + 1.26, 1.65, grpF1, { noEdge: true });
addVectorMesh(new THREE.CylinderGeometry(0.30, 0.30, 0.03, 20), PAL.white, -7.4, Y_F1 + 1.26, 2.95, grpF1, { noEdge: true });
[-9.0, -5.8].forEach((cx, idx) => {
  const sgn = idx === 0 ? -1 : 1;
  makeBox(0.80, 0.11, 0.80, PAL.yellow, cx, Y_F1 + 0.65, 2.3, grpF1, null, 0.04, 1);
  // Slatted backrest with twin side stiles
  makeBox(0.09, 0.78, 0.09, PAL.yellowDeep, cx + sgn * 0.34, Y_F1 + 1.06, 1.96, grpF1, null, 0.02, 1);
  makeBox(0.09, 0.78, 0.09, PAL.yellowDeep, cx + sgn * 0.34, Y_F1 + 1.06, 2.64, grpF1, null, 0.02, 1);
  makeBox(0.09, 0.18, 0.76, PAL.yellow, cx + sgn * 0.34, Y_F1 + 1.38, 2.3, grpF1, null, 0.03, 1);
  makeBox(0.06, 0.12, 0.62, PAL.yellow, cx + sgn * 0.34, Y_F1 + 1.04, 2.3, grpF1, null, 0.02, 1);
  // 4 tapered legs + cross stretcher
  [[-0.30, -0.30], [0.30, -0.30], [-0.30, 0.30], [0.30, 0.30]].forEach(([ox, oz]) => {
    addVectorMesh(new THREE.CylinderGeometry(0.048, 0.034, 0.62, 10), PAL.woodDark, cx + ox, Y_F1 + 0.31, 2.3 + oz, grpF1, { noEdge: true });
  });
  makeBox(0.58, 0.05, 0.05, PAL.woodDark, cx, Y_F1 + 0.24, 2.0, grpF1, { noEdge: true }, 0.01, 1);
  makeBox(0.58, 0.05, 0.05, PAL.woodDark, cx, Y_F1 + 0.24, 2.6, grpF1, { noEdge: true }, 0.01, 1);
});

// ---- HALLWAY (F1) — slatted shoe bench, branching coat rack & sneakers ----
const hRug = makeBox(2.65, 0.05, 8.2, '#FFFFFF', 0, Y_F1 + 0.025, 1.8, grpF1, { map: texHallRug }, 0.02, 1);
hRug.userData.walkFloor = 1;
// Shoe bench with lower slatted rack & tapered legs
makeBox(1.66, 0.10, 0.88, PAL.wood, -2.75, Y_F1 + 0.56, 4.1, grpF1, null, 0.03, 1);
makeBox(1.56, 0.11, 0.78, PAL.yellow, -2.75, Y_F1 + 0.66, 4.1, grpF1, null, 0.04, 1);
makeBox(1.48, 0.05, 0.68, PAL.woodLight, -2.75, Y_F1 + 0.22, 4.1, grpF1, null, 0.015, 1);
[[-0.72, -0.34], [0.72, -0.34], [-0.72, 0.34], [0.72, 0.34]].forEach(([ox, oz]) => {
  makeBox(0.10, 0.54, 0.10, PAL.woodDark, -2.75 + ox, Y_F1 + 0.27, 4.1 + oz, grpF1, null, 0.02, 1);
});
// Stitched sneakers with white soles & toe caps
[-2.92, -2.56].forEach(sx => {
  makeBox(0.22, 0.06, 0.44, PAL.white, sx, Y_F1 + 0.03, 4.82, grpF1, null, 0.02, 1);
  makeBox(0.20, 0.10, 0.34, PAL.pink, sx, Y_F1 + 0.10, 4.78, grpF1, null, 0.04, 1);
  makeBox(0.19, 0.07, 0.12, PAL.white, sx, Y_F1 + 0.09, 4.98, grpF1, { noEdge: true }, 0.03, 1);
});
// Curved branching coat rack stand
addSoftContactShadow(2.75, Y_F1, 5.05, 0.50, 0.50, grpF1, 0.45);
makeLathe([[0.01, 0], [0.42, 0], [0.40, 0.06], [0.16, 0.16], [0.09, 0.26], [0.01, 0.26]], 16, PAL.white, 2.75, Y_F1, 5.05, grpF1, { strongEdge: true });
addVectorMesh(new THREE.CylinderGeometry(0.065, 0.08, 2.38, 12), PAL.indigo, 2.75, Y_F1 + 1.32, 5.05, grpF1);
addVectorMesh(new THREE.SphereGeometry(0.09, 10, 8), PAL.yellow, 2.75, Y_F1 + 2.54, 5.05, grpF1);
[
  [0, Math.PI * 0.0, PAL.pink],
  [1, Math.PI * 0.66, PAL.yellow],
  [2, Math.PI * 1.33, PAL.teal]
].forEach(([_i, ang, col]) => {
  const dx = Math.sin(ang);
  const dz = Math.cos(ang);
  makeTube([[2.75, Y_F1 + 2.02, 5.05], [2.75 + dx * 0.24, Y_F1 + 2.12, 5.05 + dz * 0.24], [2.75 + dx * 0.34, Y_F1 + 2.30, 5.05 + dz * 0.34]], 0.03, 8, 6, PAL.indigo, grpF1, { noEdge: true });
  addVectorMesh(new THREE.SphereGeometry(0.07, 10, 8), col, 2.75 + dx * 0.35, Y_F1 + 2.32, 5.05 + dz * 0.35, grpF1, { noEdge: true });
});
makeFramedArt(2.35, 1.48, texPainting, 0.2, Y_F1 + 2.55, HZ_MIN + 0.20, grpF1, 0, 0.14);
makePottedPlant(3.25, Y_F1, -2.55, 0.92, PAL.orange, PAL.orange, PAL.leaf, PAL.olive, grpF1, true);

// ---- LIVING ROOM (F1) — 3-cushion sofa, barrel armchair, shelf coffee table & TV media unit ----
const lRug = addVectorMesh(new THREE.CylinderGeometry(2.48, 2.48, 0.05, 32), '#FFFFFF', 7.8, Y_F1 + 0.025, -0.5, grpF1, { map: texLivingRug });
lRug.scale.set(1.0, 1.0, 0.78);
lRug.userData.walkFloor = 1;

// Multi-cushion Candy-Pink Sofa with Teal frame, tapered walnut legs & rolled armrests
addSoftContactShadow(7.8, Y_F1, -4.7, 2.05, 0.98, grpF1, 0.52);
// 4 splayed tapered wooden legs
[[6.32, -5.18], [9.28, -5.18], [6.32, -4.22], [9.28, -4.22]].forEach(([lx, lz]) => {
  addVectorMesh(new THREE.CylinderGeometry(0.075, 0.048, 0.26, 10), PAL.woodDark, lx, Y_F1 + 0.13, lz, grpF1, { noEdge: true });
});
// Recessed teal base apron
makeBox(3.46, 0.28, 1.32, PAL.teal, 7.8, Y_F1 + 0.36, -4.7, grpF1, null, 0.06, 1);
// Back frame
makeBox(3.46, 1.08, 0.24, PAL.teal, 7.8, Y_F1 + 0.96, -5.26, grpF1, null, 0.06, 1);
// 3 individual plush seat cushions + 3 back cushions
[-1.00, 0.0, 1.00].forEach(ox => {
  makeBox(0.96, 0.24, 1.02, PAL.pinkLight, 7.8 + ox, Y_F1 + 0.62, -4.60, grpF1, null, 0.09, 2);
  makeBox(0.94, 0.66, 0.24, PAL.pinkLight, 7.8 + ox, Y_F1 + 1.06, -5.02, grpF1, null, 0.10, 2);
});
// Sculpted rolled armrests
[6.18, 9.42].forEach(ax => {
  makeBox(0.36, 0.58, 1.34, PAL.teal, ax, Y_F1 + 0.72, -4.7, grpF1, null, 0.08, 1);
  addVectorMesh(new THREE.CylinderGeometry(0.20, 0.20, 1.34, 14), PAL.teal, ax, Y_F1 + 1.00, -4.7, grpF1, { noEdge: true }).rotation.x = Math.PI / 2;
});
// Throw pillows & draped yellow blanket
makeBox(0.54, 0.46, 0.20, PAL.tealPale, 6.68, Y_F1 + 0.96, -4.84, grpF1, null, 0.08, 1).rotation.z = 0.18;
makeBox(0.52, 0.44, 0.20, PAL.yellow,   8.90, Y_F1 + 0.95, -4.84, grpF1, null, 0.08, 1).rotation.z = -0.14;
makeBox(0.68, 0.09, 1.04, PAL.yellow,   9.04, Y_F1 + 0.77, -4.55, grpF1, null, 0.03, 1);
makeBox(0.68, 0.34, 0.08, PAL.yellow,   9.04, Y_F1 + 0.58, -4.06, grpF1, null, 0.03, 1);

makeFramedArt(2.4, 1.32, texGeoArt, 7.8, Y_F1 + 2.85, HZ_MIN + 0.20, grpF1, 0, 0.14);

// Coffee table with beveled top, lower slatted shelf & splayed walnut legs
makeBox(2.04, 0.12, 1.10, PAL.white, 7.8, Y_F1 + 0.55, -1.3, grpF1, null, 0.04, 1);
makeBox(1.76, 0.06, 0.80, PAL.woodLight, 7.8, Y_F1 + 0.22, -1.3, grpF1, null, 0.02, 1);
[[6.95, -1.70], [8.65, -1.70], [6.95, -0.90], [8.65, -0.90]].forEach(([lx, lz]) => {
  addVectorMesh(new THREE.CylinderGeometry(0.062, 0.042, 0.52, 10), PAL.woodDark, lx, Y_F1 + 0.26, lz, grpF1, { noEdge: true });
});

// Sculpted Barrel Armchair with plush seat cushion & 4 tapered wooden legs
addVectorMesh(new THREE.CylinderGeometry(0.76, 0.70, 0.18, 22), PAL.wood, 5.5, Y_F1 + 0.32, 1.9, grpF1);
addVectorMesh(new THREE.CylinderGeometry(0.74, 0.72, 0.24, 22), PAL.peach, 5.5, Y_F1 + 0.52, 1.9, grpF1);
addVectorMesh(new THREE.CylinderGeometry(0.78, 0.76, 0.64, 22, 1, false, Math.PI * 0.72, Math.PI * 1.16), PAL.orangeLight, 5.5, Y_F1 + 0.82, 1.9, grpF1, { side: THREE.DoubleSide });
[[5.04, 1.44], [5.96, 1.44], [5.04, 2.36], [5.96, 2.36]].forEach(([lx, lz]) => {
  addVectorMesh(new THREE.CylinderGeometry(0.055, 0.036, 0.28, 10), PAL.woodDark, lx, Y_F1 + 0.14, lz, grpF1, { noEdge: true });
});
// Walnut side table with raised tray rim & splayed legs
addSoftContactShadow(5.5, Y_F1, 3.9, 0.55, 0.55, grpF1, 0.42);
makeLathe([[0.01, 0.52], [0.45, 0.52], [0.48, 0.58], [0.48, 0.62], [0.43, 0.62], [0.43, 0.59], [0.01, 0.59]], 20, PAL.wood, 5.5, Y_F1, 3.9, grpF1, { strongEdge: true });
[[5.24, 3.64], [5.76, 3.64], [5.24, 4.16], [5.76, 4.16]].forEach(([lx, lz]) => {
  addVectorMesh(new THREE.CylinderGeometry(0.045, 0.032, 0.54, 8), PAL.woodDark, lx, Y_F1 + 0.27, lz, grpF1, { noEdge: true });
});

// Media TV Stand with sliding doors, open shelf niche, soundbar & pedestal TV
makeBox(1.0, 0.12, 2.86, PAL.woodDark, 10.9, Y_F1 + 0.10, 0.6, grpF1, null, 0.03, 1);
makeBox(1.0, 0.58, 3.04, PAL.wood, 10.9, Y_F1 + 0.46, 0.6, grpF1, null, 0.05, 1);
makeBox(0.06, 0.44, 0.90, PAL.woodLight, 10.38, Y_F1 + 0.46, -0.32, grpF1, null, 0.02, 1);
makeBox(0.06, 0.44, 0.90, PAL.woodLight, 10.38, Y_F1 + 0.46, 1.52, grpF1, null, 0.02, 1);
makeBox(0.18, 0.40, 0.80, PAL.indigo, 10.44, Y_F1 + 0.46, 0.60, grpF1, null, 0.02, 1); // recessed media cubby
makeBox(0.16, 0.12, 1.32, PAL.shadow, 10.82, Y_F1 + 0.82, 0.3, grpF1, null, 0.03, 1); // soundbar
makeBox(0.36, 0.08, 0.72, PAL.shadow, 11.16, Y_F1 + 0.80, 0.3, grpF1, null, 0.02, 1); // TV stand foot
makeBox(0.14, 0.24, 0.20, PAL.shadow, 11.20, Y_F1 + 0.92, 0.3, grpF1, { noEdge: true }, 0.02, 1);
makeBox(0.14, 1.54, 2.40, PAL.white, 11.24, Y_F1 + 1.66, 0.3, grpF1, null, 0.04, 1);
const tvScr = new THREE.Mesh(new THREE.PlaneGeometry(2.16, 1.30), vectorMat('#FFFFFF', { map: texTV, glowStrength: 0.28 }));
tvScr.rotation.y = -Math.PI / 2; tvScr.position.set(11.15, Y_F1 + 1.66, 0.3); grpF1.add(tvScr);
nightGlowMats.push(tvScr.material);

// Floor lamp with weighted base, finial & flared LatheGeometry shade
makeLathe([[0.01, 0], [0.38, 0], [0.36, 0.06], [0.14, 0.14], [0.06, 0.16], [0.01, 0.16]], 16, PAL.shadow, 5.1, Y_F1, -5.2, grpF1, { strongEdge: true });
addVectorMesh(new THREE.CylinderGeometry(0.055, 0.068, 2.34, 12), PAL.shadow, 5.1, Y_F1 + 1.24, -5.2, grpF1, { noEdge: true });
const flShade = makeLathe([[0.56, 0.0], [0.46, 0.28], [0.34, 0.62], [0.01, 0.62]], 20, PAL.yellow, 5.1, Y_F1 + 2.18, -5.2, grpF1, { glowStrength: 0.72, strongEdge: true });
nightGlowMats.push(flShade.material);
makePottedPlant(10.7, Y_F1, -4.8, 1.08, PAL.orange, PAL.orange, PAL.leaf, PAL.olive, grpF1, true);

// ---- FLOOR 2 (solid crisp indigo/slate cutaway slabs matching reference!) ----
const sLeftW = HX + STAIR_X_START;
const sRightW = HX - STAIR_X_END;
const sFrontD = HZ_MAX - STAIR_Z_MAX;
const sBackD = STAIR_Z_MIN - HZ_MIN;
const sLeft = makeBox(sLeftW, 0.32, HZ_MAX * 2, PAL.indigo, -HX + sLeftW / 2, Y_F2 - 0.16, 0, grpF2, null, 0.03, 1);
const sRight = makeBox(sRightW, 0.32, HZ_MAX * 2, PAL.indigo, STAIR_X_END + sRightW / 2, Y_F2 - 0.16, 0, grpF2, null, 0.03, 1);
const sFront = makeBox(STAIR_X_END - STAIR_X_START, 0.32, sFrontD, PAL.indigo, 0, Y_F2 - 0.16, STAIR_Z_MAX + sFrontD / 2, grpF2, null, 0.03, 1);
makeBox(STAIR_X_END - STAIR_X_START, 0.32, sBackD, PAL.indigo, 0, Y_F2 - 0.16, HZ_MIN + sBackD / 2, grpF2, null, 0.03, 1);
sLeft.userData.walkFloor = 2;
sRight.userData.walkFloor = 2;
sFront.userData.walkFloor = 2;

addFloorFinish(HX - DX, HZ_MAX * 2, -(HX + DX) / 2, 0, vectorMat('#FFFFFF', { map: texBathTile }), grpF2, 2);
addFloorFinish(DX + STAIR_X_START, HZ_MAX * 2, (-DX + STAIR_X_START) / 2, 0, vectorMat('#FFF8F0', { map: texWood }), grpF2, 2);
addFloorFinish(STAIR_X_END - STAIR_X_START, sFrontD, 0, STAIR_Z_MAX + sFrontD / 2, vectorMat('#FFF8F0', { map: texWood }), grpF2, 2);
addFloorFinish(DX - STAIR_X_END, HZ_MAX * 2, (STAIR_X_END + DX) / 2, 0, vectorMat('#FFF8F0', { map: texWood }), grpF2, 2);
addFloorFinish(HX - DX, HZ_MAX * 2, (HX + DX) / 2, 0, vectorMat('#FAF4EE', { map: texWood }), grpF2, 2);

// Banister safety railing around stairwell opening (crisp slate-indigo & white!)
makeBox(STAIR_X_END - STAIR_X_START + 0.14, 0.14, 0.16, PAL.indigo, 0, Y_F2 + 0.94, STAIR_Z_MAX + 0.08, grpF2, null, 0.04, 1);
for (let i = 0; i <= 6; i++) {
  makeBox(0.11, 0.92, 0.11, PAL.white, STAIR_X_START + i * ((STAIR_X_END - STAIR_X_START) / 6), Y_F2 + 0.46, STAIR_Z_MAX + 0.08, grpF2, null, 0.03, 1);
}
makeBox(0.16, 0.14, STAIR_Z_MAX - STAIR_Z_MIN + 0.18, PAL.indigo, STAIR_X_START - 0.05, Y_F2 + 0.94, STAIR_Z_MID, grpF2, null, 0.04, 1);
addVectorMesh(new THREE.SphereGeometry(0.13, 12, 10), PAL.pink, STAIR_X_END, Y_F2 + 1.0, STAIR_Z_MAX + 0.08, grpF2);

// Soft translucent ghost footprint in Floor 2 view
const ghostPlane = new THREE.Mesh(
  new RoundedBoxGeometry(HX * 2 + 0.2, 0.14, HZ_MAX * 2 + 0.2, 1, 0.05),
  new THREE.MeshBasicMaterial({ color: PAL.skyPale, transparent: true, opacity: 0.34, depthWrite: false })
);
ghostPlane.position.set(0, 0.1, 0);
grpF2Ghost.add(ghostPlane);

// Solid crisp Floor 2 walls: Periwinkle Bathroom, Butter Cream Study, Vibrant Candy-Pink Bedroom!
makeBox(HX - DX, F2_WALL_H, WALL_T, PAL.periwinkle, -(HX + DX) / 2, Y_F2 + F2_WALL_H / 2, HZ_MIN, grpF2, null, 0.03, 1);
makeBox(DX * 2,  F2_WALL_H, WALL_T, PAL.butterWall,  0,             Y_F2 + F2_WALL_H / 2, HZ_MIN, grpF2, null, 0.03, 1);
makeBox(HX - DX, F2_WALL_H, WALL_T, PAL.pink,       (HX + DX) / 2,  Y_F2 + F2_WALL_H / 2, HZ_MIN, grpF2, null, 0.03, 1);
makeBox(WALL_T, F2_WALL_H, HZ_MAX * 2 + 0.2, PAL.periwinkle, -HX, Y_F2 + F2_WALL_H / 2, 0, grpF2, null, 0.03, 1);

const bWallSeg = HZ_MAX - BALC_DOOR_HALF;
makeBox(WALL_T, F2_WALL_H, bWallSeg, PAL.pink, HX, Y_F2 + F2_WALL_H / 2, -BALC_DOOR_HALF - bWallSeg / 2, grpF2, null, 0.03, 1);
makeBox(WALL_T, F2_WALL_H, bWallSeg, PAL.pink, HX, Y_F2 + F2_WALL_H / 2,  BALC_DOOR_HALF + bWallSeg / 2, grpF2, null, 0.03, 1);
makeBox(WALL_T, F2_WALL_H - 2.9, BALC_DOOR_HALF * 2, PAL.pink, HX, Y_F2 + 2.9 + (F2_WALL_H - 2.9) / 2, 0, grpF2, null, 0.03, 1);
makeBox(WALL_T + 0.08, 0.14, BALC_DOOR_HALF * 2 + 0.12, PAL.white, HX, Y_F2 + 2.92, 0, grpF2, null, 0.04, 1);

makeArchDivider(-DX, PAL.periwinkle, PAL.periwinkle, Y_F2, F2_WALL_H, grpF2, grpF2Trim);
makeArchDivider( DX, PAL.tealLight, PAL.tealLight, Y_F2, F2_WALL_H, grpF2, grpF2Trim);
makeBox(HX * 2 + 0.3, 0.14, WALL_T + 0.10, PAL.teal, 0, Y_F2 + F2_WALL_H + 0.05, HZ_MIN, grpF2Trim, null, 0.03, 1);
makeBox(HX * 2 + 0.2, 0.22, WALL_T, PAL.teal, 0, Y_F2 + 0.11, HZ_MAX, grpF2Trim, null, 0.04, 1);

makeBox(HX * 2 + 0.2, F2_WALL_H, WALL_T, PAL.butterWall, 0, Y_F2 + F2_WALL_H / 2, HZ_MAX, grpF2FrontWall, null, 0.04, 1);
[-7.8, 0.0, 7.8].forEach(wx => {
  const win = makeBox(2.6, 1.75, 0.14, '#FFFFFF', wx, Y_F2 + 2.15, HZ_MAX + 0.12, grpF2FrontWall, { map: texWindow, glowStrength: 0.55 }, 0.06, 1);
  nightGlowMats.push(win.material);
  makeBox(0.42, 1.78, 0.16, PAL.pink, wx - 1.54, Y_F2 + 2.15, HZ_MAX + 0.12, grpF2FrontWall, { colorB: PAL.yellow }, 0.08, 1);
  makeBox(0.42, 1.78, 0.16, PAL.pink, wx + 1.54, Y_F2 + 2.15, HZ_MAX + 0.12, grpF2FrontWall, { colorB: PAL.yellow }, 0.08, 1);
});

// ---- BALCONY (F2) — solid indigo slab, slate-blue rails & leafy plants ----
const balcW = BALC_X_MAX - HX;
const balcD = BALC_Z_MAX - BALC_Z_MIN;
const balcFloor = makeBox(balcW, 0.32, balcD, PAL.indigo, HX + balcW / 2, Y_F2 - 0.16, 0, grpBalcony, null, 0.04, 1);
balcFloor.userData.walkFloor = 2;
makeBox(balcW, 0.14, 0.16, PAL.indigo, HX + balcW / 2, Y_F2 + 0.96, BALC_Z_MIN + 0.08, grpBalcony, null, 0.04, 1);
makeBox(balcW, 0.14, 0.16, PAL.indigo, HX + balcW / 2, Y_F2 + 0.96, BALC_Z_MAX - 0.08, grpBalcony, null, 0.04, 1);
makeBox(0.16, 0.14, balcD, PAL.indigo, BALC_X_MAX - 0.08, Y_F2 + 0.96, 0, grpBalcony, null, 0.04, 1);
for (let i = 0; i < 5; i++) makeBox(0.11, 0.95, 0.11, PAL.shadow, BALC_X_MAX - 0.08, Y_F2 + 0.475, -1.8 + i * 0.9, grpBalcony, null, 0.03, 1);
makePottedPlant(13.8, Y_F2, -1.35, 0.72, PAL.orange, PAL.orange, PAL.leaf, PAL.olive, grpBalcony, false);
// Balcony bistro table (pedestal Lathe) & 3-legged stool
makeLathe([[0.01, 0], [0.30, 0], [0.28, 0.06], [0.09, 0.14], [0.07, 0.68], [0.16, 0.71], [0.01, 0.71]], 16, PAL.shadow, 13.75, Y_F2, 1.15, grpBalcony, { strongEdge: true });
addVectorMesh(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 22), PAL.white, 13.75, Y_F2 + 0.74, 1.15, grpBalcony, { strongEdge: true });
addVectorMesh(new THREE.CylinderGeometry(0.26, 0.25, 0.08, 18), PAL.yellow, 12.82, Y_F2 + 0.42, 1.48, grpBalcony);
[0, 2.09, 4.18].forEach(ang => {
  addVectorMesh(new THREE.CylinderGeometry(0.032, 0.024, 0.42, 8), PAL.woodDark, 12.82 + Math.cos(ang) * 0.16, Y_F2 + 0.21, 1.48 + Math.sin(ang) * 0.16, grpBalcony, { noEdge: true });
});
// Static festive balcony bulbs along top rail (no blinking/animation!)
for (let i = 0; i < 4; i++) {
  const b = addVectorMesh(new THREE.SphereGeometry(0.09, 10, 8), PAL.yellowLight, BALC_X_MAX - 0.08, Y_F2 + 1.10, -1.4 + i * 0.92, grpBalcony, { glowStrength: 0.7 });
  nightGlowMats.push(b.material);
}

  // Bathroom — hollowed bathtub shell, shower riser, sculpted toilet & shaker vanity!
// Hollowed Bathtub (4 rim walls + recessed floor + water plane + chrome-slate faucet + riser showerhead)
makeBox(2.6, 0.18, 1.42, PAL.white, -8.9, Y_F2 + 0.09, -4.8, grpF2, null, 0.05, 1);
makeBox(2.6, 0.72, 0.16, PAL.white, -8.9, Y_F2 + 0.48, -5.43, grpF2, null, 0.05, 1);
makeBox(2.6, 0.72, 0.16, PAL.white, -8.9, Y_F2 + 0.48, -4.17, grpF2, null, 0.05, 1);
makeBox(0.18, 0.72, 1.14, PAL.white, -10.11, Y_F2 + 0.48, -4.8, grpF2, null, 0.05, 1);
makeBox(0.18, 0.72, 1.14, PAL.white, -7.69, Y_F2 + 0.48, -4.8, grpF2, null, 0.05, 1);
makeBox(2.26, 0.08, 1.08, PAL.sky, -8.9, Y_F2 + 0.70, -4.8, grpF2, { noEdge: true }, 0.02, 1);
// Deck faucet & tall curved shower riser pipe + angled showerhead
makeTube([[-7.78, Y_F2 + 0.84, -4.8], [-7.78, Y_F2 + 1.04, -4.8], [-7.94, Y_F2 + 1.04, -4.8]], 0.03, 8, 8, PAL.shadow, grpF2, { noEdge: true });
makeTube([[-7.66, Y_F2 + 0.84, -5.25], [-7.66, Y_F2 + 2.38, -5.25], [-8.06, Y_F2 + 2.48, -5.18], [-8.22, Y_F2 + 2.34, -5.12]], 0.028, 12, 8, PAL.shadow, grpF2, { noEdge: true });
addVectorMesh(new THREE.CylinderGeometry(0.06, 0.16, 0.10, 14), PAL.white, -8.24, Y_F2 + 2.30, -5.10, grpF2, { noEdge: true }).rotation.z = -0.35;
// Translucent sky-blue glass shower screen with crisp metal edge rail
const glassScreen = makeBox(0.06, 1.85, 1.32, PAL.skyLight, -7.62, Y_F2 + 1.56, -4.8, grpF2, { opacity: 0.42, transparent: true }, 0.02, 1);
glassScreen.raycast = () => {};
makeBox(0.08, 0.06, 1.36, PAL.shadow, -7.62, Y_F2 + 2.49, -4.8, grpF2, { noEdge: true }, 0.015, 1);
// Open-front towel shelf left of bathtub (anchor: ba_shelf) with 2 open shelves & rolled towels visible!
makeBox(1.06, 0.98, 0.08, PAL.woodDark, -10.95, Y_F2 + 0.49, -5.19, grpF2, null, 0.02, 1); // back panel
makeBox(0.08, 0.98, 0.84, PAL.wood, -11.44, Y_F2 + 0.49, -4.8, grpF2, null, 0.02, 1); // left side
makeBox(0.08, 0.98, 0.84, PAL.wood, -10.46, Y_F2 + 0.49, -4.8, grpF2, null, 0.02, 1); // right side
makeBox(1.06, 0.07, 0.84, PAL.wood, -10.95, Y_F2 + 0.08, -4.8, grpF2, null, 0.02, 1); // bottom shelf
makeBox(1.06, 0.07, 0.84, PAL.wood, -10.95, Y_F2 + 0.52, -4.8, grpF2, null, 0.02, 1); // middle shelf
makeBox(1.10, 0.08, 0.90, PAL.white, -10.95, Y_F2 + 1.00, -4.8, grpF2, null, 0.03, 1); // top counter
[-11.14, -10.76].forEach((tx, idx) => {
  addVectorMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.58, 12), idx === 0 ? PAL.pink : PAL.teal, tx, Y_F2 + 0.24, -4.74, grpF2, { noEdge: true }).rotation.x = Math.PI / 2;
  addVectorMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.58, 12), idx === 0 ? PAL.white : PAL.pinkLight, tx, Y_F2 + 0.68, -4.74, grpF2, { noEdge: true }).rotation.x = Math.PI / 2;
});
// Sculpted LatheGeometry Toilet with seat ring, lid, cistern tank, flush button & TP roll!
makeLathe([
  [0.01, 0], [0.24, 0], [0.20, 0.24], [0.34, 0.42], [0.38, 0.56], [0.38, 0.62], [0.01, 0.62]
], 16, PAL.white, -5.4, Y_F2, -4.76, grpF2, { strongEdge: true });
addVectorMesh(new THREE.CylinderGeometry(0.37, 0.37, 0.06, 18), PAL.skyPale, -5.4, Y_F2 + 0.64, -4.76, grpF2, { noEdge: true });
makeBox(0.76, 0.76, 0.32, PAL.white, -5.4, Y_F2 + 0.96, -5.28, grpF2, null, 0.06, 1);
makeBox(0.80, 0.08, 0.36, PAL.white, -5.4, Y_F2 + 1.36, -5.28, grpF2, null, 0.03, 1);
addVectorMesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 10), PAL.shadow, -5.4, Y_F2 + 1.41, -5.28, grpF2, { noEdge: true });
// Wall toilet paper roll
addVectorMesh(new THREE.CylinderGeometry(0.10, 0.10, 0.18, 12), PAL.white, -4.64, Y_F2 + 0.88, -4.85, grpF2).rotation.x = Math.PI / 2;
// Shaker Sink Vanity with recessed doors, pulls, basin & gooseneck faucet
makeBox(1.16, 1.24, 1.66, PAL.teal, -10.85, Y_F2 + 0.62, -0.6, grpF2, null, 0.05, 1);
[-0.98, -0.22].forEach((dz, i) => {
  makeBox(0.06, 0.96, 0.68, PAL.tealLight, -10.25, Y_F2 + 0.62, dz, grpF2, null, 0.02, 1);
  addVectorMesh(new THREE.SphereGeometry(0.045, 8, 8), PAL.yellow, -10.20, Y_F2 + 0.72, dz + (i === 0 ? 0.22 : -0.22), grpF2, { noEdge: true });
});
makeBox(1.24, 0.12, 1.74, PAL.white, -10.85, Y_F2 + 1.30, -0.6, grpF2, null, 0.03, 1);
addVectorMesh(new THREE.CylinderGeometry(0.36, 0.28, 0.06, 18), PAL.skyPale, -10.80, Y_F2 + 1.35, -0.6, grpF2, { noEdge: true });
makeTube([[-11.24, Y_F2 + 1.36, -0.6], [-11.24, Y_F2 + 1.66, -0.6], [-10.98, Y_F2 + 1.70, -0.6], [-10.94, Y_F2 + 1.56, -0.6]], 0.03, 10, 8, PAL.shadow, grpF2, { noEdge: true });
// Beveled round mirror
addVectorMesh(new THREE.CylinderGeometry(0.68, 0.68, 0.09, 26), PAL.white, -11.55, Y_F2 + 2.25, -0.6, grpF2, { strongEdge: true }).rotation.z = Math.PI / 2;
addVectorMesh(new THREE.CylinderGeometry(0.55, 0.55, 0.10, 26), PAL.skyPale, -11.52, Y_F2 + 2.25, -0.6, grpF2, { noEdge: true }).rotation.z = Math.PI / 2;
// Bath mat (sunny yellow!)
const bMat = addVectorMesh(new THREE.CylinderGeometry(0.86, 0.86, 0.05, 26), PAL.yellow, -8.9, Y_F2 + 0.025, -2.5, grpF2);
bMat.scale.set(1.24, 1, 0.74);
bMat.userData.walkFloor = 2;
makePottedPlant(-10.8, Y_F2, 4.4, 0.80, PAL.orange, PAL.orange, PAL.leaf, PAL.olive, grpF2, false);

// ---- STUDY (F2) — drawer desk, keyboard/mouse, 5-spoke chair & open filled bookshelf! ----
// Study Desk with right drawer pedestal, brass pulls & tapered legs
makeBox(2.26, 0.12, 1.06, PAL.wood, -1.6, Y_F2 + 1.29, -2.1, grpF2, null, 0.04, 1);
makeBox(0.62, 1.18, 0.90, PAL.wood, -2.32, Y_F2 + 0.60, -2.1, grpF2, null, 0.04, 1);
[0.32, 0.66, 1.00].forEach(dy => {
  makeBox(0.54, 0.28, 0.05, PAL.woodLight, -2.32, Y_F2 + dy, -1.63, grpF2, null, 0.015, 1);
  makeBox(0.18, 0.04, 0.05, PAL.yellow, -2.32, Y_F2 + dy, -1.58, grpF2, { noEdge: true }, 0.01, 1);
});
[[-0.64, -2.48], [-0.64, -1.72]].forEach(([lx, lz]) => {
  addVectorMesh(new THREE.CylinderGeometry(0.055, 0.036, 1.24, 10), PAL.woodDark, lx, Y_F2 + 0.62, lz, grpF2, { noEdge: true });
});
// Slim beveled monitor, keyboard, mouse pad & mouse
makeBox(0.42, 0.05, 0.30, PAL.shadow, -2.02, Y_F2 + 1.37, -2.36, grpF2, null, 0.015, 1);
makeBox(0.10, 0.22, 0.08, PAL.shadow, -2.02, Y_F2 + 1.48, -2.38, grpF2, { noEdge: true }, 0.015, 1);
makeBox(0.98, 0.62, 0.07, PAL.white, -2.02, Y_F2 + 1.76, -2.35, grpF2, null, 0.04, 1);
const monScr = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.50), vectorMat('#FFFFFF', { map: texMonitor, glowStrength: 0.25 }));
monScr.position.set(-2.02, Y_F2 + 1.76, -2.30); grpF2.add(monScr);
makeBox(0.68, 0.03, 0.24, PAL.white, -2.02, Y_F2 + 1.36, -1.94, grpF2, null, 0.01, 1); // keyboard
makeBox(0.28, 0.015, 0.24, PAL.tealPale, -1.46, Y_F2 + 1.355, -1.94, grpF2, { noEdge: true }, 0.005, 1); // mouse pad
makeBox(0.10, 0.05, 0.14, PAL.white, -1.46, Y_F2 + 1.38, -1.94, grpF2, { noEdge: true }, 0.025, 1); // mouse
// Ergonomic 5-spoke swivel desk chair with caster wheels (anchor: s_chair)
addVectorMesh(new THREE.CylinderGeometry(0.06, 0.07, 0.36, 10), PAL.shadow, -1.1, Y_F2 + 0.28, -0.6, grpF2, { noEdge: true });
for (let i = 0; i < 5; i++) {
  const a = (i / 5) * Math.PI * 2;
  const spoke = makeBox(0.06, 0.05, 0.38, PAL.shadow, -1.1 + Math.sin(a) * 0.19, Y_F2 + 0.10, -0.6 + Math.cos(a) * 0.19, grpF2, { noEdge: true }, 0.015, 1);
  spoke.rotation.y = a;
  addVectorMesh(new THREE.SphereGeometry(0.045, 8, 8), PAL.indigo, -1.1 + Math.sin(a) * 0.36, Y_F2 + 0.045, -0.6 + Math.cos(a) * 0.36, grpF2, { noEdge: true });
}
makeBox(0.76, 0.12, 0.72, PAL.sky, -1.1, Y_F2 + 0.50, -0.6, grpF2, null, 0.05, 2);
makeBox(0.68, 0.54, 0.12, PAL.sky, -1.1, Y_F2 + 0.88, -0.26, grpF2, null, 0.05, 2);
makeBox(0.08, 0.26, 0.08, PAL.shadow, -1.1, Y_F2 + 0.64, -0.24, grpF2, { noEdge: true }, 0.02, 1);

// Open hollow Bookshelf frame (4 shelves!) packed with ~24 varied colorful books!
makeBox(0.10, 2.50, 2.02, PAL.woodDark, -3.60, Y_F2 + 1.25, 3.8, grpF2, null, 0.02, 1); // recessed back panel
makeBox(0.88, 2.50, 0.12, PAL.wood, -3.20, Y_F2 + 1.25, 2.85, grpF2, null, 0.02, 1); // left side
makeBox(0.88, 2.50, 0.12, PAL.wood, -3.20, Y_F2 + 1.25, 4.75, grpF2, null, 0.02, 1); // right side
[0.08, 0.68, 1.28, 1.88, 2.45].forEach(sy => {
  makeBox(0.92, 0.10, 2.02, PAL.wood, -3.20, Y_F2 + sy, 3.8, grpF2, null, 0.02, 1);
});
const bookPal = [PAL.pink, PAL.yellow, PAL.teal, PAL.sky, PAL.orange, PAL.olive, PAL.lavender];
[0.13, 0.73, 1.33, 1.93].forEach((by, rIdx) => {
  let zCur = 2.98;
  for (let b = 0; b < 7 && zCur < 4.54; b++) {
    const thick = 0.13 + ((rIdx + b) % 3) * 0.035;
    const height = 0.34 + ((rIdx * 2 + b) % 3) * 0.06;
    const col = bookPal[(rIdx * 3 + b) % bookPal.length];
    const bm = makeBox(0.54, height, thick, col, -3.18, Y_F2 + by + height / 2, zCur + thick / 2, grpF2, { strongEdge: false }, 0.015, 1);
    if (b === 6 && rIdx % 2 === 0) bm.rotation.x = 0.18;
    zCur += thick + 0.03;
  }
});
// Beanbag (candy pink!) & teal play rug
const bean = addVectorMesh(new THREE.SphereGeometry(0.90, 22, 18), PAL.pink, 2.0, Y_F2 + 0.34, 3.5, grpF2, { contourScale: 1.04 });
bean.scale.set(1.12, 0.62, 1.12);
const sRug = addVectorMesh(new THREE.CylinderGeometry(1.68, 1.68, 0.05, 28), '#FFFFFF', 0, Y_F2 + 0.025, 1.5, grpF2, { map: texStudyRug });
sRug.userData.walkFloor = 2;
makeFramedArt(2.1, 1.44, texPoster, 0.4, Y_F2 + 2.55, HZ_MIN + 0.20, grpF2, 0, 0.13);
makeFramedArt(1.5, 0.96, texPinboard, -2.55, Y_F2 + 2.55, HZ_MIN + 0.20, grpF2, 0, 0.10);
makeBunting(-3.6, -5.9, 3.6, -5.9, Y_F2 + 3.65, grpF2);
makePottedPlant(-3.3, Y_F2, -4.9, 0.78, PAL.orange, PAL.orange, PAL.leaf, PAL.olive, grpF2, false);

// ---- BEDROOM (F2) — Slatted walnut bed, shaker wardrobe, 2-drawer nightstand & toy box ----
addSoftContactShadow(8.95, Y_F2, -4.0, 1.85, 1.85, grpF2, 0.52);
makeBox(3.0, 0.26, 3.12, PAL.woodDark, 8.95, Y_F2 + 0.52, -4.0, grpF2, null, 0.05, 1);
[[7.62, -5.44], [10.28, -5.44], [7.62, -2.56], [10.28, -2.56]].forEach(([lx, lz]) => {
  makeBox(0.22, 0.46, 0.22, PAL.woodDark, lx, Y_F2 + 0.23, lz, grpF2, null, 0.03, 1);
});
// Slatted headboard with corner post finials
makeBox(3.08, 0.16, 0.24, PAL.woodDark, 8.95, Y_F2 + 1.76, -5.58, grpF2, null, 0.04, 1);
makeBox(3.04, 0.16, 0.22, PAL.woodDark, 8.95, Y_F2 + 0.88, -5.58, grpF2, null, 0.03, 1);
for (let i = 0; i < 6; i++) {
  makeBox(0.28, 0.86, 0.12, PAL.wood, 7.82 + i * 0.45, Y_F2 + 1.32, -5.58, grpF2, null, 0.02, 1);
}
[7.52, 10.38].forEach(px => {
  makeBox(0.22, 1.82, 0.22, PAL.woodDark, px, Y_F2 + 0.96, -5.58, grpF2, null, 0.03, 1);
  addVectorMesh(new THREE.SphereGeometry(0.14, 12, 10), PAL.yellow, px, Y_F2 + 1.94, -5.58, grpF2, { noEdge: true });
});
// Mattress, turned-down sheet, plump olive comforter & piped pillows
makeBox(2.88, 0.26, 3.00, PAL.white, 8.95, Y_F2 + 0.72, -4.0, grpF2, null, 0.06, 1);
makeBox(2.90, 0.28, 2.28, PAL.olive, 8.95, Y_F2 + 0.88, -3.60, grpF2, null, 0.10, 2);
makeBox(2.92, 0.14, 0.44, PAL.oliveLight, 8.95, Y_F2 + 1.00, -4.52, grpF2, null, 0.06, 1);
makeBox(2.94, 0.10, 0.56, PAL.oliveLight, 8.95, Y_F2 + 1.02, -2.76, grpF2, null, 0.04, 1);
[8.28, 9.62].forEach(px => {
  makeBox(1.04, 0.26, 0.66, PAL.white, px, Y_F2 + 1.06, -5.06, grpF2, null, 0.11, 2);
});
makeFramedArt(2.4, 1.44, texRainbowArt, 8.95, Y_F2 + 2.85, HZ_MIN + 0.20, grpF2, 0, 0.14);
const beRug = makeBox(2.4, 0.05, 1.8, '#FFFFFF', 6.4, Y_F2 + 0.025, -1.5, grpF2, { map: texBedroomRug }, 0.02, 1);
beRug.userData.walkFloor = 2;
// Two-tone Teal & White Shaker Wardrobe with lower drawer & tapered feet
[[4.62, -5.66], [5.78, -5.66], [4.62, -4.92], [5.78, -4.92]].forEach(([fx, fz]) => {
  makeBox(0.14, 0.18, 0.14, PAL.woodDark, fx, Y_F2 + 0.09, fz, grpF2, null, 0.02, 1);
});
makeBox(1.48, 2.66, 1.0, PAL.teal, 5.2, Y_F2 + 1.50, -5.3, grpF2, null, 0.05, 1);
makeBox(1.36, 0.36, 0.06, PAL.white, 5.2, Y_F2 + 0.42, -4.77, grpF2, null, 0.02, 1);
makeBox(0.32, 0.05, 0.06, PAL.pink, 5.2, Y_F2 + 0.42, -4.72, grpF2, { noEdge: true }, 0.015, 1);
[4.84, 5.56].forEach((wx, idx) => {
  makeBox(0.64, 2.02, 0.06, PAL.white, wx, Y_F2 + 1.66, -4.77, grpF2, null, 0.02, 1);
  addVectorMesh(new THREE.SphereGeometry(0.065, 10, 8), PAL.pink, wx + (idx === 0 ? 0.22 : -0.22), Y_F2 + 1.58, -4.71, grpF2, { noEdge: true });
});
// Walnut 2-drawer Nightstand + LatheGeometry pink-base/yellow-shade lamp
makeBox(0.86, 0.90, 0.78, PAL.woodDark, 6.65, Y_F2 + 0.55, -5.25, grpF2, null, 0.04, 1);
[0.36, 0.74].forEach(dy => {
  makeBox(0.76, 0.30, 0.05, PAL.wood, 6.65, Y_F2 + dy, -4.84, grpF2, null, 0.015, 1);
  addVectorMesh(new THREE.SphereGeometry(0.045, 8, 8), PAL.yellow, 6.65, Y_F2 + dy, -4.79, grpF2, { noEdge: true });
});
[[6.32, -5.54], [6.98, -5.54], [6.32, -4.96], [6.98, -4.96]].forEach(([fx, fz]) => {
  makeBox(0.09, 0.14, 0.09, PAL.woodDark, fx, Y_F2 + 0.07, fz, grpF2, null, 0.015, 1);
});
makeLathe([[0.01, 0], [0.15, 0], [0.17, 0.10], [0.11, 0.22], [0.055, 0.30], [0.01, 0.30]], 14, PAL.pink, 6.44, Y_F2 + 1.00, -5.42, grpF2, { strongEdge: true });
const mCap = makeLathe([[0.25, 0], [0.20, 0.18], [0.13, 0.30], [0.01, 0.30]], 16, PAL.yellow, 6.44, Y_F2 + 1.24, -5.42, grpF2, { glowStrength: 0.72, strongEdge: true });
nightGlowMats.push(mCap.material);
// Toy box with front handle cutout & lip lid, woven laundry hamper & leafy corner plant
makeBox(1.88, 0.78, 1.12, PAL.sky, 7.9, Y_F2 + 0.39, 3.6, grpF2, null, 0.05, 1);
makeBox(1.98, 0.12, 1.20, PAL.yellow, 7.9, Y_F2 + 0.84, 3.6, grpF2, null, 0.04, 1);
makeBox(0.42, 0.10, 0.06, PAL.indigo, 7.9, Y_F2 + 0.60, 3.02, grpF2, { noEdge: true }, 0.02, 1);
makeLathe([[0.01, 0], [0.34, 0], [0.42, 0.84], [0.44, 0.88], [0.38, 0.88], [0.36, 0.80], [0.01, 0.78]], 18, PAL.white, 10.9, Y_F2, 3.6, grpF2, { strongEdge: true });
addVectorMesh(new THREE.TorusGeometry(0.39, 0.025, 8, 18), PAL.pink, 10.9, Y_F2 + 0.52, 3.6, grpF2, { noEdge: true }).rotation.x = Math.PI / 2;
makePottedPlant(10.9, Y_F2, -4.9, 0.76, PAL.orange, PAL.orange, PAL.leaf, PAL.olive, grpF2, false);
makeBunting(4.6, -5.9, 11.2, -5.9, Y_F2 + 3.65, grpF2);

// ---- ROOF, CHIMNEY & STATIC SCULPTED VECTOR CLOUDS ----
const roofHalfD = HZ_MAX + 0.65;
const slopeLen = Math.hypot(roofHalfD, Y_PEAK - Y_EAVES);
const slopeAng = Math.atan2(Y_PEAK - Y_EAVES, roofHalfD);
makeBox(HX * 2 + 1.9, 0.34, slopeLen, '#FFFFFF', 0, (Y_EAVES + Y_PEAK) / 2, -roofHalfD / 2, grpRoofBack, { map: texShingles, sheen: 0.18 }, 0.12, 1).rotation.x = -slopeAng;
makeBox(HX * 2 + 1.9, 0.34, slopeLen, '#FFFFFF', 0, (Y_EAVES + Y_PEAK) / 2,  roofHalfD / 2, grpRoofFront, { map: texShingles, sheen: 0.18 }, 0.12, 1).rotation.x = slopeAng;
// Thick crisp teal ridge beam capping the roof
makeBox(HX * 2 + 2.0, 0.28, 0.38, PAL.teal, 0, Y_PEAK + 0.05, 0, grpRoofBack, null, 0.08, 1);
// Crisp Slate-Blue chimney with white cap (matching reference!)
makeBox(1.42, 2.32, 1.42, PAL.shadow, -8.8, Y_PEAK - 0.15, -3.2, grpRoofBack, null, 0.06, 1);
makeBox(1.70, 0.28, 1.70, PAL.sky, -8.8, Y_PEAK + 1.05, -3.2, grpRoofBack, null, 0.06, 1);

// Static sculpted soft sky-blue vector chimney puffs (crisp against #F7F7F5, NO ambient animation!)
[
  [-8.6, Y_PEAK + 1.62, -3.2, 0.42],
  [-8.1, Y_PEAK + 2.10, -3.2, 0.34],
  [-7.6, Y_PEAK + 2.48, -3.2, 0.24]
].forEach(([px, py, pz, r]) => {
  addVectorMesh(new THREE.SphereGeometry(r, 16, 14), PAL.skyPale, px, py, pz, grpRoofBack, { colorB: PAL.white });
});

function makeGable(x) {
  const sh = new THREE.Shape();
  sh.moveTo(-HZ_MAX - 0.05, 0); sh.lineTo(HZ_MAX + 0.05, 0); sh.lineTo(0, Y_PEAK - Y_EAVES); sh.closePath();
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.28, bevelEnabled: false }), vectorMat(PAL.butterWall));
  m.rotation.y = Math.PI / 2;
  m.position.set(x - 0.14, Y_EAVES, 0);
  addEdgeLines(m, true);
  return m;
}
grpRoofBack.add(makeGable(-HX), makeGable(HX));

// Static gentle warm lamp glow halos (visible in Golden/Cozy mood — zero animation!)
const texLampHalo = makeCanvasTex(128, 128, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
  g.addColorStop(0.0, 'rgba(255, 240, 168, 0.62)');
  g.addColorStop(0.5, 'rgba(255, 240, 168, 0.22)');
  g.addColorStop(1.0, 'rgba(255, 240, 168, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
});
texLampHalo.wrapS = texLampHalo.wrapT = THREE.ClampToEdgeWrapping;
const lampHalos = [
  [5.1, Y_F1 + 2.48, -5.22, 2.0, grpF1],
  [6.44, Y_F2 + 1.28, -5.44, 1.5, grpF2]
].map(([hx, hy, hz, sc, parent]) => {
  const mat = new THREE.SpriteMaterial({ map: texLampHalo, transparent: true, opacity: 0.0, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.position.set(hx, hy, hz);
  sp.scale.set(sc, sc, 1);
  sp.raycast = () => {};
  parent.add(sp);
  return mat;
});

// ============================================================================
// 7. 24 LINELESS VECTOR 3D ITEMS, FIND ARROW & PADS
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
  const add = (geo, col, x, y, z, rx = 0, ry = 0, rz = 0, opts = null) => {
    const m = new THREE.Mesh(geo, vectorMat(col, opts));
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    if (!opts?.noEdge) {
      if (geo.type === 'SphereGeometry' || geo.type === 'TorusGeometry' || geo.type === 'ConeGeometry') {
        addThinContour(m, opts?.contourScale || 1.06);
      } else if (geo.type !== 'PlaneGeometry' && geo.type !== 'CircleGeometry') {
        addEdgeLines(m, Boolean(opts?.strongEdge));
      }
    }
    g.add(m);
    return m;
  };
  const lathe = (pts, segs, col, x = 0, y = 0, z = 0, opts = null) => {
    const vecs = pts.map(([r, yv]) => new THREE.Vector2(Math.max(0.002, r), yv));
    return add(new THREE.LatheGeometry(vecs, segs), col, x, y, z, 0, 0, 0, opts);
  };
  const tube = (pts, radius, tSegs, rSegs, col, opts = null) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([px, py, pz]) => new THREE.Vector3(px, py, pz)));
    return add(new THREE.TubeGeometry(curve, tSegs, radius, rSegs, false), col, 0, 0, 0, 0, 0, 0, opts);
  };
  const extrude = (shape, depth, bevel, col, x, y, z, rx = 0, ry = 0, rz = 0, opts = null) => {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
      bevelSegments: bevel > 0 ? 1 : 0, curveSegments: 14
    });
    geo.center();
    return add(geo, col, x, y, z, rx, ry, rz, opts);
  };

  switch (id) {
    case 'apple':
      // Dimpled LatheGeometry apple profile with curved woody stem & sculpted leaf
      lathe([
        [0.01, 0.04], [0.10, 0.0], [0.22, 0.06], [0.28, 0.20], [0.27, 0.34],
        [0.19, 0.46], [0.09, 0.49], [0.03, 0.43], [0.01, 0.42]
      ], 18, PAL.pink, 0, 0, 0, { strongEdge: true });
      tube([[0, 0.43, 0], [0.02, 0.54, 0], [0.06, 0.61, 0.01]], 0.022, 8, 6, PAL.woodDark, { noEdge: true });
      add(leafBladeGeo, PAL.leaf, 0.02, 0.52, -0.01, -0.5, 0.3, -1.05, { noEdge: true }).scale.set(0.42, 0.38, 0.65);
      break;
    case 'banana': {
      // Tapered curved crescent banana with brown blossom & stem tips
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.30, 0.14, 0),
        new THREE.Vector3(-0.10, 0.08, 0.08),
        new THREE.Vector3( 0.14, 0.11, 0.06),
        new THREE.Vector3( 0.30, 0.22, -0.02)
      ]);
      add(new THREE.TubeGeometry(curve, 14, 0.078, 10, false), PAL.yellow, 0, 0, 0, 0, 0, 0, { strongEdge: true });
      add(new THREE.SphereGeometry(0.052, 8, 8), PAL.woodDark, -0.31, 0.15, -0.01, 0, 0, 0, { noEdge: true });
      add(new THREE.CylinderGeometry(0.025, 0.038, 0.08, 8), PAL.woodDark, 0.32, 0.24, -0.03, 0, 0, -0.8, { noEdge: true });
      break;
    }
    case 'mug':
      // Hollowed ceramic mug with lip rim, dark coffee liquid & curved D-handle
      lathe([
        [0.01, 0.0], [0.18, 0.0], [0.20, 0.04], [0.21, 0.38], [0.22, 0.42],
        [0.19, 0.42], [0.18, 0.38], [0.17, 0.06], [0.01, 0.06]
      ], 18, PAL.sky, 0, 0, 0, { strongEdge: true });
      add(new THREE.CylinderGeometry(0.178, 0.178, 0.02, 16), PAL.woodDark, 0, 0.35, 0, 0, 0, 0, { noEdge: true });
      tube([[0.19, 0.33, 0], [0.33, 0.31, 0], [0.34, 0.17, 0], [0.19, 0.11, 0]], 0.032, 12, 8, PAL.white, { noEdge: true });
      break;
    case 'teapot':
      // Bulbous porcelain teapot with foot ring, stepped lid, knob, S-spout & C-handle
      lathe([
        [0.01, 0.0], [0.16, 0.0], [0.14, 0.04], [0.26, 0.15], [0.27, 0.28],
        [0.20, 0.39], [0.14, 0.42], [0.16, 0.44], [0.01, 0.44]
      ], 20, PAL.pink, 0, 0, 0, { strongEdge: true });
      add(new THREE.CylinderGeometry(0.135, 0.15, 0.06, 16), PAL.white, 0, 0.45, 0, 0, 0, 0, { strongEdge: true });
      add(new THREE.SphereGeometry(0.055, 10, 8), PAL.yellow, 0, 0.52, 0);
      tube([[0.22, 0.18, 0], [0.34, 0.24, 0], [0.36, 0.38, 0], [0.43, 0.42, 0]], 0.038, 12, 8, PAL.pinkLight, { noEdge: true });
      tube([[-0.22, 0.34, 0], [-0.36, 0.32, 0], [-0.36, 0.16, 0], [-0.22, 0.13, 0]], 0.032, 12, 8, PAL.white, { noEdge: true });
      break;
    case 'backpack':
      // Contoured school backpack with front zip pouch, side pockets, top handle & shoulder straps
      add(new RoundedBoxGeometry(0.46, 0.56, 0.28, 2, 0.10), PAL.pink, 0, 0.29, 0, 0, 0, 0, { strongEdge: true });
      add(new RoundedBoxGeometry(0.36, 0.24, 0.12, 2, 0.05), PAL.white, 0, 0.18, 0.16, 0, 0, 0, { strongEdge: true });
      add(new RoundedBoxGeometry(0.32, 0.03, 0.04, 1, 0.01), PAL.yellow, 0, 0.26, 0.22, 0, 0, 0, { noEdge: true }); // zip
      add(new RoundedBoxGeometry(0.06, 0.05, 0.03, 1, 0.01), PAL.teal, 0.10, 0.26, 0.23, 0, 0, 0, { noEdge: true }); // pull tab
      // Side water-bottle pockets
      [-0.25, 0.25].forEach(sx => {
        add(new RoundedBoxGeometry(0.07, 0.20, 0.18, 1, 0.03), PAL.pinkLight, sx, 0.16, 0, 0, 0, 0, { noEdge: true });
      });
      // Top loop handle & dual shoulder straps
      tube([[-0.08, 0.56, -0.02], [-0.05, 0.68, -0.02], [0.05, 0.68, -0.02], [0.08, 0.56, -0.02]], 0.025, 10, 6, PAL.teal, { noEdge: true });
      [-0.12, 0.12].forEach(sx => {
        tube([[sx, 0.50, -0.14], [sx, 0.34, -0.22], [sx, 0.10, -0.15]], 0.028, 8, 6, PAL.shadow, { noEdge: true });
      });
      break;
    case 'cap': {
      // Baseball cap with curved visor, top button & crown panel seams
      add(new THREE.SphereGeometry(0.26, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.54), PAL.pink, 0, 0.04, 0);
      add(new THREE.CylinderGeometry(0.265, 0.265, 0.04, 18), PAL.pinkDeep, 0, 0.04, 0, 0, 0, 0, { noEdge: true });
      const brim = new THREE.Shape();
      brim.moveTo(-0.22, 0); brim.lineTo(0.22, 0); brim.quadraticCurveTo(0.21, 0.30, 0, 0.34);
      brim.quadraticCurveTo(-0.21, 0.30, -0.22, 0);
      extrude(brim, 0.035, 0.012, PAL.white, 0, 0.04, 0.28, Math.PI / 2 + 0.08, 0, 0, { strongEdge: true });
      add(new THREE.SphereGeometry(0.052, 10, 8), PAL.yellow, 0, 0.31, 0, 0, 0, 0, { noEdge: true });
      break;
    }
    case 'umbrella':
      // Multi-ribbed dome canopy with ferrule tip, collar & curved J-hook handle
      add(new THREE.CylinderGeometry(0.026, 0.026, 0.66, 10), PAL.shadow, 0, 0.34, 0, 0, 0, 0, { noEdge: true });
      tube([[0, 0.14, 0], [0, 0.04, 0], [-0.07, 0.0, 0], [-0.14, 0.06, 0]], 0.028, 10, 8, PAL.pink, { noEdge: true });
      add(new THREE.ConeGeometry(0.35, 0.24, 6), PAL.sky, 0, 0.66, 0, 0, 0, 0, { strongEdge: true });
      add(new THREE.CylinderGeometry(0.02, 0.035, 0.10, 8), PAL.yellow, 0, 0.80, 0, 0, 0, 0, { noEdge: true });
      add(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 10), PAL.white, 0, 0.54, 0, 0, 0, 0, { noEdge: true });
      break;
    case 'remote':
      // Tapered ergonomic TV remote with D-pad ring, rocker bars & colored keypad buttons
      add(new RoundedBoxGeometry(0.22, 0.085, 0.50, 2, 0.04), PAL.indigo, 0, 0.045, 0, 0, 0, 0, { strongEdge: true });
      add(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 10), PAL.pink, -0.05, 0.092, -0.18, 0, 0, 0, { noEdge: true }); // power
      add(new THREE.TorusGeometry(0.055, 0.016, 8, 16), PAL.white, 0, 0.092, -0.05, Math.PI / 2, 0, 0, { noEdge: true }); // D-pad
      add(new THREE.CylinderGeometry(0.024, 0.024, 0.025, 10), PAL.yellow, 0, 0.092, -0.05, 0, 0, 0, { noEdge: true }); // OK
      add(new RoundedBoxGeometry(0.04, 0.025, 0.10, 1, 0.01), PAL.skyLight, -0.05, 0.092, 0.08, 0, 0, 0, { noEdge: true }); // vol
      add(new RoundedBoxGeometry(0.04, 0.025, 0.10, 1, 0.01), PAL.mint,  0.05, 0.092, 0.08, 0, 0, 0, { noEdge: true }); // ch
      [[-0.05, 0.17, PAL.white], [0, 0.17, PAL.white], [0.05, 0.17, PAL.white], [-0.05, 0.21, PAL.yellow], [0, 0.21, PAL.pinkLight], [0.05, 0.21, PAL.tealLight]].forEach(([bx, bz, bc]) => {
        add(new THREE.BoxGeometry(0.032, 0.018, 0.026), bc, bx, 0.090, bz, 0, 0, 0, { noEdge: true });
      });
      break;
    case 'console': {
      // Handheld switch-style console with screen decal, detachable Joy-Cons, sticks & ABXY dots
      add(new RoundedBoxGeometry(0.46, 0.09, 0.28, 2, 0.03), PAL.indigo, 0, 0.045, 0, 0, 0, 0, { strongEdge: true });
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.21), vectorMat('#FFFFFF', { map: texConsoleScr }));
      scr.rotation.x = -Math.PI / 2; scr.position.set(0, 0.092, 0); g.add(scr);
      add(new RoundedBoxGeometry(0.15, 0.10, 0.28, 2, 0.05), PAL.teal, -0.30, 0.05, 0, 0, 0, 0, { strongEdge: true });
      add(new RoundedBoxGeometry(0.15, 0.10, 0.28, 2, 0.05), PAL.pink,  0.30, 0.05, 0, 0, 0, 0, { strongEdge: true });
      // Thumbsticks & face buttons
      add(new THREE.CylinderGeometry(0.032, 0.036, 0.04, 10), PAL.white, -0.30, 0.11, -0.05, 0, 0, 0, { noEdge: true });
      add(new THREE.CylinderGeometry(0.032, 0.036, 0.04, 10), PAL.white,  0.30, 0.11,  0.05, 0, 0, 0, { noEdge: true });
      [[-0.30, 0.06], [0.30, -0.06]].forEach(([bx, bz]) => {
        add(new THREE.CylinderGeometry(0.022, 0.022, 0.025, 8), PAL.yellow, bx, 0.105, bz, 0, 0, 0, { noEdge: true });
      });
      break;
    }
    case 'cat': {
      // Curled sleeping cat with inner-pink ears, folded paws & curled tail
      add(new THREE.SphereGeometry(0.30, 18, 16), PAL.orangeLight, 0, 0.19, 0).scale.set(1.18, 0.68, 0.94);
      const head = add(new THREE.SphereGeometry(0.23, 18, 16), PAL.orangeLight, 0.24, 0.34, 0);
      head.rotation.y = Math.PI * 0.2;
      addFacePatch(0.236, texCatFace, head, 0, 0, Math.PI * 0.56, Math.PI * 0.34, Math.PI * 0.34);
      [-0.11, 0.11].forEach(ez => {
        add(new THREE.ConeGeometry(0.085, 0.16, 4), PAL.orange, 0.18, 0.53, ez, 0, 0.3, 0);
        add(new THREE.ConeGeometry(0.045, 0.09, 4), PAL.pinkLight, 0.20, 0.52, ez, 0, 0.3, 0, { noEdge: true });
      });
      // Folded front paws
      [-0.08, 0.08].forEach(pz => {
        add(new THREE.SphereGeometry(0.075, 10, 8), PAL.white, 0.28, 0.06, pz + 0.12, 0, 0, 0, { noEdge: true }).scale.set(1.2, 0.6, 0.9);
      });
      tube([[-0.28, 0.12, 0], [-0.42, 0.14, 0.16], [-0.30, 0.12, 0.34], [-0.10, 0.10, 0.30]], 0.048, 12, 8, PAL.orange, { noEdge: true });
      break;
    }
    case 'guitar': {
      // Realistic waist-pinched figure-8 acoustic guitar with soundhole, bridge, neck, frets & tuning pegs!
      const bodySh = new THREE.Shape();
      bodySh.moveTo(0, -0.22);
      bodySh.bezierCurveTo( 0.24, -0.22,  0.27, -0.02,  0.11,  0.05);
      bodySh.bezierCurveTo( 0.17,  0.12,  0.18,  0.28,  0.0,   0.28);
      bodySh.bezierCurveTo(-0.18,  0.28, -0.17,  0.12, -0.11,  0.05);
      bodySh.bezierCurveTo(-0.27, -0.02, -0.24, -0.22,  0.0,  -0.22);
      extrude(bodySh, 0.10, 0.02, PAL.orange, 0, 0.26, 0, 0, 0, 0, { strongEdge: true });
      // Cream rosette + dark soundhole + bridge
      add(new THREE.CylinderGeometry(0.082, 0.082, 0.025, 16), PAL.yellowLight, 0, 0.30, 0.066, Math.PI / 2, 0, 0, { noEdge: true });
      add(new THREE.CylinderGeometry(0.062, 0.062, 0.03, 16), PAL.indigo, 0, 0.30, 0.069, Math.PI / 2, 0, 0, { noEdge: true });
      add(new THREE.BoxGeometry(0.16, 0.04, 0.035), PAL.woodDark, 0, 0.16, 0.072, 0, 0, 0, { noEdge: true });
      // Tapered fretboard neck + 4 fret bars
      add(new RoundedBoxGeometry(0.075, 0.44, 0.045, 1, 0.015), PAL.woodDark, 0, 0.72, 0.02, 0, 0, 0, { strongEdge: true });
      [0.58, 0.67, 0.76, 0.85].forEach(fy => {
        add(new THREE.BoxGeometry(0.078, 0.012, 0.05), PAL.white, 0, fy, 0.022, 0, 0, 0, { noEdge: true });
      });
      // Headstock + 4 tuning pegs
      add(new RoundedBoxGeometry(0.12, 0.14, 0.045, 1, 0.02), PAL.woodDark, 0, 0.98, 0.02, 0, 0, 0, { strongEdge: true });
      [[-0.08, 0.95], [0.08, 0.95], [-0.08, 1.01], [0.08, 1.01]].forEach(([px, py]) => {
        add(new THREE.SphereGeometry(0.02, 8, 8), PAL.yellow, px, py, 0.02, 0, 0, 0, { noEdge: true });
      });
      break;
    }
    case 'duck':
      // Classic rubber duck with upturned tail, sculpted side wings, rounded head & flat bill
      add(new THREE.SphereGeometry(0.24, 18, 16), PAL.yellow, 0, 0.18, 0).scale.set(1.24, 0.82, 0.94);
      add(new THREE.ConeGeometry(0.12, 0.22, 10), PAL.yellow, -0.27, 0.25, 0, 0, 0, 0.92, { noEdge: true }); // tail
      [-0.20, 0.20].forEach(wz => {
        add(new THREE.SphereGeometry(0.13, 12, 10), PAL.yellowDeep, -0.02, 0.20, wz, 0, 0, 0.2, { noEdge: true }).scale.set(1.25, 0.65, 0.36);
      });
      add(new THREE.SphereGeometry(0.18, 18, 16), PAL.yellow, 0.17, 0.39, 0);
      add(new RoundedBoxGeometry(0.14, 0.06, 0.12, 1, 0.025), PAL.orange, 0.34, 0.36, 0, 0, 0, 0, { noEdge: true });
      [-0.075, 0.075].forEach(ez => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), new THREE.MeshBasicMaterial({ color: PAL.ink }));
        eye.position.set(0.30, 0.43, ez);
        g.add(eye);
      });
      break;
    case 'toothbrush':
      // Hollowed ceramic tumbler cup + two-tone ergonomic toothbrush with tufted bristles
      lathe([
        [0.01, 0], [0.12, 0], [0.14, 0.28], [0.15, 0.30], [0.12, 0.30],
        [0.11, 0.26], [0.10, 0.05], [0.01, 0.05]
      ], 16, PAL.white, 0, 0, 0, { strongEdge: true });
      add(new THREE.CylinderGeometry(0.026, 0.032, 0.46, 10), PAL.pink, 0.02, 0.34, 0, 0, 0, -0.24, { noEdge: true });
      add(new THREE.CylinderGeometry(0.030, 0.030, 0.14, 10), PAL.teal, 0.00, 0.24, 0, 0, 0, -0.24, { noEdge: true }); // grip
      add(new RoundedBoxGeometry(0.11, 0.07, 0.065, 1, 0.02), PAL.white, 0.10, 0.54, 0, 0, 0, -0.24, { strongEdge: true });
      add(new RoundedBoxGeometry(0.09, 0.055, 0.055, 1, 0.015), PAL.skyPale, 0.12, 0.56, 0, 0, 0, -0.24, { noEdge: true });
      break;
    case 'soap':
      // Tapered pump dispenser bottle + angled nozzle + soap dish with oval bar
      lathe([
        [0.01, 0], [0.12, 0], [0.14, 0.08], [0.14, 0.28], [0.09, 0.35],
        [0.05, 0.38], [0.05, 0.42], [0.01, 0.42]
      ], 16, PAL.lavenderLight, -0.09, 0, 0, { strongEdge: true });
      add(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 12), PAL.white, -0.09, 0.43, 0, 0, 0, 0, { noEdge: true });
      add(new THREE.CylinderGeometry(0.025, 0.025, 0.08, 10), PAL.white, -0.09, 0.48, 0, 0, 0, 0, { noEdge: true });
      add(new RoundedBoxGeometry(0.16, 0.04, 0.05, 1, 0.015), PAL.white, -0.03, 0.52, 0, 0, 0, 0, { noEdge: true });
      // Oval dish + pink soap bar
      add(new THREE.CylinderGeometry(0.14, 0.12, 0.04, 14), PAL.white, 0.16, 0.02, 0.06, 0, 0, 0, { strongEdge: true }).scale.set(1.15, 1, 0.85);
      add(new RoundedBoxGeometry(0.20, 0.075, 0.13, 2, 0.035), PAL.pink, 0.16, 0.065, 0.06, 0, 0.18, 0, { strongEdge: true });
      break;
    case 'book':
      // Hardcover book with overhanging boards, rounded spine, cream page block & bookmark ribbon
      add(new RoundedBoxGeometry(0.48, 0.035, 0.38, 1, 0.01), PAL.lavender, 0, 0.02, 0, 0, 0, 0, { strongEdge: true });
      add(new RoundedBoxGeometry(0.44, 0.09, 0.34, 1, 0.015), PAL.white, 0.02, 0.08, 0, 0, 0, 0, { noEdge: true });
      add(new RoundedBoxGeometry(0.48, 0.035, 0.38, 1, 0.01), PAL.lavender, 0, 0.14, 0, 0, 0, 0, { strongEdge: true });
      add(new THREE.CylinderGeometry(0.078, 0.078, 0.38, 12, 1, false, Math.PI, Math.PI), PAL.lavender, -0.23, 0.08, 0, Math.PI / 2, 0, 0, { noEdge: true });
      add(new THREE.BoxGeometry(0.22, 0.012, 0.14), PAL.yellow, 0.02, 0.162, 0, 0, 0, 0, { noEdge: true }); // cover plaque
      add(new THREE.BoxGeometry(0.05, 0.02, 0.16), PAL.pink, 0.06, 0.08, 0.20, 0, 0.25, 0, { noEdge: true }); // ribbon
      break;
    case 'key':
      // Ornate bow ring with collar, cylindrical shaft, stepped shoulder & notched blade teeth
      add(new THREE.TorusGeometry(0.16, 0.052, 12, 20), PAL.yellow, -0.20, 0.10, 0, Math.PI / 2, 0, 0, { strongEdge: true });
      add(new THREE.CylinderGeometry(0.055, 0.055, 0.07, 10), PAL.yellowDeep, -0.02, 0.10, 0, 0, 0, Math.PI / 2, { noEdge: true });
      add(new THREE.CylinderGeometry(0.036, 0.036, 0.38, 10), PAL.yellow, 0.18, 0.10, 0, 0, 0, Math.PI / 2, { noEdge: true });
      add(new THREE.BoxGeometry(0.055, 0.06, 0.12), PAL.yellow, 0.24, 0.095, 0.08, 0, 0, 0, { strongEdge: true });
      add(new THREE.BoxGeometry(0.055, 0.06, 0.16), PAL.yellow, 0.33, 0.095, 0.10, 0, 0, 0, { strongEdge: true });
      break;
    case 'globe':
      // Stepped base, tilted C-shaped meridian arc & world-map textured globe sphere
      lathe([[0.01, 0], [0.22, 0], [0.20, 0.05], [0.10, 0.09], [0.05, 0.18], [0.01, 0.18]], 16, PAL.white, 0, 0, 0, { strongEdge: true });
      add(new THREE.TorusGeometry(0.28, 0.02, 8, 24, Math.PI * 1.15), PAL.yellow, 0, 0.44, 0, 0, 0, -1.22, { noEdge: true });
      add(new THREE.SphereGeometry(0.23, 20, 18), '#FFFFFF', 0, 0.44, 0, 0, 0, 0.36, { map: texGlobe, contourScale: 1.04 });
      break;
    case 'bear': {
      // Seated teddy bear with belly patch, cupped two-tone ears, snout, nose & paw pads
      add(new THREE.SphereGeometry(0.26, 18, 16), PAL.wood, 0, 0.25, 0).scale.set(1.06, 0.96, 0.94);
      add(new THREE.SphereGeometry(0.16, 14, 12), PAL.white, 0, 0.24, 0.16, 0, 0, 0, { noEdge: true }).scale.set(0.95, 1.02, 0.45);
      // Forward seated legs + paw pads
      [-0.14, 0.14].forEach(lx => {
        add(new THREE.SphereGeometry(0.10, 12, 10), PAL.wood, lx, 0.10, 0.20).scale.set(0.95, 0.85, 1.35);
        add(new THREE.SphereGeometry(0.055, 8, 8), PAL.woodDark, lx, 0.10, 0.31, 0, 0, 0, { noEdge: true }).scale.set(1, 0.9, 0.4);
      });
      // Stubby arms
      [-0.25, 0.25].forEach((ax, i) => {
        add(new THREE.CapsuleGeometry(0.068, 0.14, 6, 10), PAL.wood, ax, 0.28, 0.08, 0.4, 0, i === 0 ? 0.5 : -0.5);
      });
      const head = add(new THREE.SphereGeometry(0.24, 20, 18), PAL.wood, 0, 0.56, 0);
      addFacePatch(0.246, texBearFace, head, 0, 0, Math.PI * 0.56, Math.PI * 0.34, Math.PI * 0.34);
      [-0.17, 0.17].forEach(ex => {
        add(new THREE.SphereGeometry(0.09, 12, 10), PAL.woodDark, ex, 0.74, 0);
        add(new THREE.SphereGeometry(0.048, 10, 8), PAL.woodLight, ex, 0.74, 0.06, 0, 0, 0, { noEdge: true });
      });
      add(new THREE.SphereGeometry(0.085, 12, 10), PAL.white, 0, 0.51, 0.19, 0, 0, 0, { noEdge: true }).scale.set(1.15, 0.85, 0.8);
      add(new THREE.SphereGeometry(0.036, 8, 8), PAL.ink, 0, 0.53, 0.25, 0, 0, 0, { noEdge: true });
      break;
    }
    case 'robot': {
      // Articulated retro toy robot with chest gauge, capsule arms, feet, neck & antenna
      [-0.10, 0.10].forEach(fx => {
        add(new RoundedBoxGeometry(0.12, 0.08, 0.18, 1, 0.025), PAL.indigo, fx, 0.04, 0.02, 0, 0, 0, { strongEdge: true });
        add(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 8), PAL.shadow, fx, 0.12, 0, 0, 0, 0, { noEdge: true });
      });
      add(new RoundedBoxGeometry(0.34, 0.32, 0.25, 2, 0.06), PAL.teal, 0, 0.32, 0, 0, 0, 0, { strongEdge: true });
      add(new THREE.BoxGeometry(0.20, 0.14, 0.03), PAL.white, 0, 0.33, 0.13, 0, 0, 0, { noEdge: true }); // chest panel
      add(new THREE.SphereGeometry(0.032, 8, 8), PAL.pink, -0.05, 0.33, 0.15, 0, 0, 0, { noEdge: true });
      add(new THREE.SphereGeometry(0.032, 8, 8), PAL.yellow, 0.05, 0.33, 0.15, 0, 0, 0, { noEdge: true });
      [-0.23, 0.23].forEach((ax, i) => {
        add(new THREE.CapsuleGeometry(0.045, 0.14, 6, 10), PAL.sky, ax, 0.32, 0, 0, 0, i === 0 ? 0.25 : -0.25);
        add(new THREE.SphereGeometry(0.048, 8, 8), PAL.yellow, ax * 1.15, 0.20, 0, 0, 0, 0, { noEdge: true });
      });
      add(new THREE.CylinderGeometry(0.06, 0.07, 0.08, 10), PAL.shadow, 0, 0.50, 0, 0, 0, 0, { noEdge: true });
      const head = add(new RoundedBoxGeometry(0.32, 0.26, 0.24, 2, 0.07), PAL.white, 0, 0.64, 0, 0, 0, 0, { strongEdge: true });
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.17), new THREE.MeshBasicMaterial({ map: texRobotFace, transparent: true }));
      scr.position.set(0, 0, 0.125);
      head.add(scr);
      add(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 8), PAL.shadow, 0, 0.80, 0, 0, 0, 0, { noEdge: true });
      add(new THREE.SphereGeometry(0.055, 10, 8), PAL.pink, 0, 0.88, 0);
      break;
    }
    case 'camera':
      // Retro rangefinder camera with stepped lens barrel, teal glass, flash, viewfinder & shutter
      add(new RoundedBoxGeometry(0.48, 0.28, 0.22, 2, 0.05), PAL.pink, 0, 0.15, 0, 0, 0, 0, { strongEdge: true });
      add(new RoundedBoxGeometry(0.48, 0.085, 0.23, 2, 0.03), PAL.white, 0, 0.28, 0, 0, 0, 0, { strongEdge: true });
      add(new THREE.CylinderGeometry(0.125, 0.135, 0.10, 18), PAL.white, 0, 0.15, 0.12, Math.PI / 2, 0, 0, { strongEdge: true });
      add(new THREE.CylinderGeometry(0.095, 0.10, 0.12, 18), PAL.shadow, 0, 0.15, 0.15, Math.PI / 2, 0, 0, { noEdge: true });
      add(new THREE.CylinderGeometry(0.072, 0.072, 0.13, 16), PAL.teal, 0, 0.15, 0.16, Math.PI / 2, 0, 0, { noEdge: true });
      add(new RoundedBoxGeometry(0.09, 0.055, 0.06, 1, 0.015), PAL.yellow, 0.14, 0.34, 0, 0, 0, 0, { noEdge: true }); // shutter
      add(new THREE.BoxGeometry(0.10, 0.055, 0.04), PAL.skyPale, -0.14, 0.28, 0.12, 0, 0, 0, { noEdge: true }); // flash
      add(new RoundedBoxGeometry(0.12, 0.06, 0.12, 1, 0.015), PAL.white, -0.02, 0.34, 0, 0, 0, 0, { noEdge: true }); // viewfinder
      [-0.25, 0.25].forEach(lx => {
        add(new THREE.CylinderGeometry(0.025, 0.025, 0.04, 8), PAL.shadow, lx, 0.22, 0, 0, 0, Math.PI / 2, { noEdge: true });
      });
      break;
    case 'binoculars':
      // Dual tapered barrels with eyepiece cups, objective rings, central hinge & focus wheel
      [-0.14, 0.14].forEach(bx => {
        add(new THREE.CylinderGeometry(0.08, 0.125, 0.38, 16), PAL.sky, bx, 0.13, 0, Math.PI / 2, 0, 0, { strongEdge: true });
        add(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 14), PAL.indigo, bx, 0.13, -0.20, Math.PI / 2, 0, 0, { noEdge: true }); // eyepiece
        add(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 16), PAL.white, bx, 0.13, 0.19, Math.PI / 2, 0, 0, { noEdge: true }); // lens ring
        add(new THREE.CylinderGeometry(0.092, 0.092, 0.06, 16), PAL.teal, bx, 0.13, 0.195, Math.PI / 2, 0, 0, { noEdge: true }); // glass
      });
      add(new RoundedBoxGeometry(0.18, 0.08, 0.14, 1, 0.025), PAL.indigo, 0, 0.13, 0, 0, 0, 0, { strongEdge: true });
      add(new THREE.CylinderGeometry(0.048, 0.048, 0.08, 12), PAL.yellow, 0, 0.17, -0.02, Math.PI / 2, 0, 0, { noEdge: true }); // focus wheel
      break;
    case 'can':
      // Realistic LatheGeometry watering can with angled spout, perforated rose head & dual handles
      lathe([
        [0.01, 0], [0.23, 0], [0.24, 0.06], [0.20, 0.36], [0.22, 0.39],
        [0.19, 0.39], [0.17, 0.35], [0.16, 0.05], [0.01, 0.05]
      ], 18, PAL.teal, 0, 0, 0, { strongEdge: true });
      tube([[0.17, 0.10, 0], [0.34, 0.24, 0], [0.46, 0.42, 0]], 0.036, 10, 8, PAL.teal, { noEdge: true });
      add(new THREE.CylinderGeometry(0.085, 0.042, 0.07, 14), PAL.yellow, 0.48, 0.45, 0, 0, 0, -0.82, { strongEdge: true }); // rose head
      tube([[-0.18, 0.33, 0], [-0.34, 0.28, 0], [-0.34, 0.12, 0], [-0.21, 0.08, 0]], 0.032, 12, 8, PAL.white, { noEdge: true }); // rear handle
      tube([[-0.14, 0.37, 0], [-0.02, 0.56, 0], [0.14, 0.37, 0]], 0.028, 10, 8, PAL.yellow, { noEdge: true }); // top arch handle
      break;
    case 'football': {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.29, 24, 20), vectorMat('#FFFFFF', { map: texFootball }));
      ball.position.y = 0.29;
      addThinContour(ball, 1.045);
      g.add(ball);
      break;
    }
    case 'frog': {
      // Squat frog with cream belly, folded webbed hind legs, front legs & raised eye turrets
      add(new THREE.SphereGeometry(0.24, 18, 16), PAL.leaf, 0, 0.20, 0).scale.set(1.12, 0.78, 1.0);
      add(new THREE.SphereGeometry(0.15, 14, 12), PAL.oliveLight, 0, 0.17, 0.12, 0, 0, 0, { noEdge: true }).scale.set(0.95, 0.85, 0.6);
      // Folded hind legs + webbed feet
      [-0.22, 0.22].forEach(lx => {
        add(new THREE.SphereGeometry(0.12, 12, 10), PAL.leaf, lx, 0.12, -0.06).scale.set(0.85, 0.9, 1.35);
        add(new RoundedBoxGeometry(0.16, 0.04, 0.18, 1, 0.015), PAL.olive, lx * 1.15, 0.03, 0.08, 0, lx > 0 ? -0.3 : 0.3, 0, { noEdge: true });
      });
      // Front legs
      [-0.14, 0.14].forEach(lx => {
        add(new THREE.CapsuleGeometry(0.042, 0.12, 6, 8), PAL.olive, lx, 0.12, 0.20, 0.4, 0, 0, { noEdge: true });
      });
      const head = add(new THREE.SphereGeometry(0.23, 18, 16), PAL.olive, 0, 0.39, 0.06);
      addFacePatch(0.236, texFrogFace, head, 0, 0, Math.PI * 0.56, Math.PI * 0.34, Math.PI * 0.34);
      [-0.14, 0.14].forEach(ex => {
        add(new THREE.SphereGeometry(0.088, 12, 10), PAL.olive, ex, 0.56, 0.08);
        add(new THREE.SphereGeometry(0.055, 10, 8), PAL.white, ex, 0.58, 0.13, 0, 0, 0, { noEdge: true });
        add(new THREE.SphereGeometry(0.032, 8, 8), PAL.ink, ex, 0.58, 0.165, 0, 0, 0, { noEdge: true });
      });
      break;
    }
    default:
      break;
  }
  g.traverse(c => { if (c.isMesh && c.name !== 'contour') c.userData.itemId = id; });
  return g;
}

// Static crisp vector find arrow (candy pink + white collar — NO ambient bobbing!)
const findArrow = new THREE.Group();
let findArrowBaseY = 2.0;
addVectorMesh(new THREE.ConeGeometry(0.32, 0.52, 16), PAL.pink, 0, 0.26, 0, findArrow, { colorB: PAL.yellow }).rotation.x = Math.PI;
addVectorMesh(new THREE.CylinderGeometry(0.12, 0.12, 0.46, 14), PAL.pink, 0, 0.64, 0, findArrow);
addVectorMesh(new THREE.TorusGeometry(0.20, 0.045, 8, 18), PAL.white, 0, 0.48, 0, findArrow).rotation.x = Math.PI / 2;
findArrow.visible = false;
scene.add(findArrow);

// Teleport burst FX (ONLY plays on user-triggered teleport/swap/quiz!)
const fxBeamGeo = new THREE.CylinderGeometry(0.32, 0.48, 3.4, 18, 1, true);
const fxRingGeo = new THREE.RingGeometry(0.24, 0.44, 24);
const fxBubbleGeo = new THREE.SphereGeometry(0.20, 10, 8);
const activeEffects = [];

function spawnTeleportEffect(x, y, z, color = PAL.teal) {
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
    new THREE.MeshBasicMaterial({ color: PAL.white, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  grp.add(ring);

  const bubbles = [];
  const bCols = [PAL.pink, PAL.yellow, PAL.sky, PAL.teal];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const b = new THREE.Mesh(
      fxBubbleGeo,
      new THREE.MeshBasicMaterial({ color: bCols[i % bCols.length], transparent: true, opacity: 0.9 })
    );
    b.position.set(0, 0.25, 0);
    grp.add(b);
    bubbles.push({ m: b, vx: Math.cos(ang) * 1.4, vy: 0.8 + Math.random() * 0.8, vz: Math.sin(ang) * 1.4 });
  }
  grpEffects.add(grp);
  activeEffects.push({ grp, beam, ring, bubbles, age: 0, dur: 0.72 });
}

// 47 static crisp vector landing pads (thick white ring + bright fill!)
const padDiscGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.06, 24);
const padRingGeo = new THREE.PlaneGeometry(1.24, 1.24);
const padRingMat = new THREE.MeshBasicMaterial({ map: texPadRing, transparent: true, depthWrite: false });
const padMeshes = ANCHORS.map(a => {
  const pad = new THREE.Group();
  pad.position.set(a.x, a.y + 0.07, a.z);
  const disc = new THREE.Mesh(padDiscGeo, new THREE.MeshBasicMaterial({ color: PAL.teal, transparent: true, opacity: 0.92 }));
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
    let col = occupiedAnchors.has(a.id) ? PAL.pink : (a.floor === 2 ? PAL.lavender : (a.floor === 0 ? PAL.mint : PAL.sky));
    if (isSpotMatch) col = PAL.yellow;
    if (isTarget) col = PAL.teal;
    pad.userData.disc.material.color.set(col);
    pad.userData.disc.material.opacity = isTarget ? 1.0 : (isSpotMatch ? 0.96 : (spotlightPrep ? 0.25 : 0.88));
    pad.scale.setScalar(isTarget ? 1.24 : 1.0);
  }
}

// Static crisp proximity ring (NO ambient pulsing!)
const proxRing = new THREE.Mesh(
  new THREE.RingGeometry(0.42, 0.56, 28),
  new THREE.MeshBasicMaterial({ color: PAL.teal, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false })
);
proxRing.rotation.x = -Math.PI / 2;
proxRing.visible = false;
proxRing.raycast = () => {};
scene.add(proxRing);

// Soft drag hover shadow shown under dragged item
const dragShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(0.95, 0.95),
  new THREE.MeshBasicMaterial({ map: texSoftShadow, transparent: true, opacity: 0.85, depthWrite: false })
);
dragShadow.rotation.x = -Math.PI / 2;
dragShadow.visible = false;
dragShadow.raycast = () => {};
scene.add(dragShadow);

// ============================================================================
// 8. PLAYFUL VECTOR AVATAR (NO IDLE BOBBING!) & COLLISION ROUTING
// ============================================================================
function createAvatar() {
  const root = new THREE.Group();
  addSoftContactShadow(0, 0, 0, 0.58, 0.50, root, 0.72);

  const body = new THREE.Group();
  root.add(body);

  // Solid teal sweater torso with crisp white collar & waist hem band
  addVectorMesh(new RoundedBoxGeometry(0.60, 0.62, 0.44, 2, 0.16), PAL.teal, 0, 0.96, 0, body, { strongEdge: false });
  addVectorMesh(new RoundedBoxGeometry(0.62, 0.08, 0.46, 1, 0.03), PAL.white, 0, 0.68, 0, body, { noEdge: true });
  addVectorMesh(new THREE.TorusGeometry(0.18, 0.05, 10, 20), PAL.white, 0, 1.27, 0.01, body, { noEdge: true }).rotation.x = Math.PI / 2;

  // Candy-pink backpack with front pocket, zip stripe & shoulder straps
  addVectorMesh(new RoundedBoxGeometry(0.44, 0.44, 0.24, 2, 0.10), PAL.pink, 0, 0.99, -0.27, body, { strongEdge: true });
  addVectorMesh(new RoundedBoxGeometry(0.29, 0.17, 0.09, 2, 0.04), PAL.white, 0, 0.90, -0.39, body, { noEdge: true });
  [-0.18, 0.18].forEach(sx => {
    makeTube([[sx, 1.20, 0.14], [sx, 1.22, -0.02], [sx, 1.12, -0.18]], 0.032, 8, 6, PAL.pinkDeep, body, { noEdge: true });
  });

  // Rounded head with ears, minimalist face decal & stylized hair cap
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, 0);
  addVectorMesh(new THREE.SphereGeometry(0.44, 24, 20), PAL.peach, 0, 0, 0, headGroup).scale.set(1.06, 0.95, 0.98);
  [-0.45, 0.45].forEach(ex => {
    addVectorMesh(new THREE.SphereGeometry(0.085, 10, 8), PAL.peach, ex, -0.03, -0.02, headGroup, { noEdge: true });
  });
  const faceShell = addFacePatch(0.446, texAvatarFace, headGroup, -0.02, 0, Math.PI * 0.44, Math.PI * 0.34, Math.PI * 0.34);
  faceShell.scale.set(1.06, 0.95, 0.98);

  const hair = addVectorMesh(new THREE.SphereGeometry(0.466, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), PAL.hair, 0, 0.05, -0.03, headGroup);
  hair.scale.set(1.07, 0.98, 1.02);
  hair.rotation.x = -0.22;
  const tuft = addVectorMesh(new THREE.SphereGeometry(0.11, 12, 10), PAL.hair, 0.06, 0.48, -0.02, headGroup, { noEdge: true });
  tuft.scale.set(0.85, 1.25, 0.85);
  tuft.rotation.z = -0.3;
  body.add(headGroup);

  // Arms with white sleeve cuffs & peach hands
  const armL = new THREE.Group(); armL.position.set(-0.37, 1.16, 0);
  addVectorMesh(new THREE.CapsuleGeometry(0.092, 0.27, 6, 12), PAL.tealLight, 0, -0.18, 0, armL, { noEdge: true });
  addVectorMesh(new THREE.CylinderGeometry(0.096, 0.096, 0.055, 12), PAL.white, 0, -0.31, 0, armL, { noEdge: true });
  addVectorMesh(new THREE.SphereGeometry(0.088, 12, 10), PAL.peach, 0, -0.38, 0, armL, { noEdge: true });
  body.add(armL);

  const armR = new THREE.Group(); armR.position.set(0.37, 1.16, 0);
  addVectorMesh(new THREE.CapsuleGeometry(0.092, 0.27, 6, 12), PAL.tealLight, 0, -0.18, 0, armR, { noEdge: true });
  addVectorMesh(new THREE.CylinderGeometry(0.096, 0.096, 0.055, 12), PAL.white, 0, -0.31, 0, armR, { noEdge: true });
  addVectorMesh(new THREE.SphereGeometry(0.088, 12, 10), PAL.peach, 0, -0.38, 0, armR, { noEdge: true });
  const carrySlot = new THREE.Group();
  carrySlot.position.set(0, -0.34, 0.42);
  armR.add(carrySlot);
  body.add(armR);

  // Legs + candy pink sneakers with crisp white soles & toe caps
  const makeLeg = (lx) => {
    const leg = new THREE.Group(); leg.position.set(lx, 0.62, 0);
    addVectorMesh(new THREE.CapsuleGeometry(0.10, 0.26, 6, 12), PAL.shadow, 0, -0.22, 0, leg, { noEdge: true });
    addVectorMesh(new RoundedBoxGeometry(0.24, 0.06, 0.36, 1, 0.025), PAL.white, 0, -0.57, 0.06, leg, { strongEdge: true });
    addVectorMesh(new RoundedBoxGeometry(0.22, 0.12, 0.28, 2, 0.06), PAL.pink, 0, -0.49, 0.04, leg, { strongEdge: false });
    addVectorMesh(new RoundedBoxGeometry(0.21, 0.075, 0.12, 1, 0.03), PAL.white, 0, -0.50, 0.18, leg, { noEdge: true });
    body.add(leg);
    return leg;
  };
  const legL = makeLeg(-0.15);
  const legR = makeLeg(0.15);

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
  aabb(-HX - halfW, HX + halfW, HZ_MIN - halfW, HZ_MIN + halfW),
  aabb(-HX - halfW, -HX + halfW, HZ_MIN - halfW, HZ_MAX + halfW),
  aabb(HX - halfW, HX + halfW, HZ_MIN - halfW, HZ_MAX + halfW),
  aabb(-HX - halfW, -DOOR_HALF_W, HZ_MAX - halfW, HZ_MAX + halfW),
  aabb(DOOR_HALF_W, HX + halfW, HZ_MAX - halfW, HZ_MAX + halfW),
  aabb(-DOOR_HALF_W, DOOR_HALF_W, HZ_MAX - halfW, HZ_MAX + halfW, () => currentView === 'full' && !frontDoorOpen),
  aabb(-DX - halfW, -DX + halfW, HZ_MIN, ARCH_Z_MIN),
  aabb(-DX - halfW, -DX + halfW, ARCH_Z_MAX, HZ_MAX),
  aabb(DX - halfW, DX + halfW, HZ_MIN, ARCH_Z_MIN),
  aabb(DX - halfW, DX + halfW, ARCH_Z_MAX, HZ_MAX),
  // Kitchen
  aabb(-11.35, -5.04, -6.2, -4.92),
  aabb(-11.63, -10.37, -2.55, -1.25),
  circ(-7.4, 2.3, 1.24),
  aabb(-9.4, -8.6, 1.9, 2.7),
  aabb(-6.2, -5.4, 1.9, 2.7),
  circ(-11.0, 4.9, 0.44),
  // Hallway
  aabb(-3.55, -1.95, 3.66, 4.54),
  circ(2.75, 5.05, 0.42),
  circ(3.25, -2.55, 0.46),
  aabb(STAIR_X_START + 1.0, STAIR_X_END + 0.12, STAIR_Z_MIN - 0.12, STAIR_Z_MAX + 0.12, () => !(avatar.root.position.z >= STAIR_Z_MIN && avatar.root.position.z <= STAIR_Z_MAX && avatar.root.position.x <= STAIR_X_END + 0.25 && avatar.root.position.y >= Y_F1 + 0.05)),
  // Living Room
  aabb(6.08, 9.52, -5.38, -4.02),
  aabb(6.8, 8.8, -1.86, -0.74),
  circ(5.5, 1.9, 0.80),
  circ(5.5, 3.9, 0.46),
  aabb(10.4, 11.42, -0.92, 2.12),
  circ(5.1, -5.2, 0.36),
  circ(10.7, -4.8, 0.54),
  // Garden
  circ(-14.0, 2.5, 0.65),
  circ(14.0, -4.0, 0.56),
  aabb(-10.02, -7.58, 9.02, 9.98),
  circ(3.3, 10.2, 0.35),
  aabb(6.7, 10.5, 8.84, 10.16),
  aabb(-8.7, -5.3, 6.68, 7.72),
  aabb(5.3, 8.7, 6.68, 7.72),
  circ(-12.8, 8.6, 0.58)
];

const COLLIDERS_F2 = [
  aabb(-HX - halfW, HX + halfW, HZ_MIN - halfW, HZ_MIN + halfW),
  aabb(-HX - halfW, -HX + halfW, HZ_MIN - halfW, HZ_MAX + halfW),
  aabb(-HX - halfW, HX + halfW, HZ_MAX - halfW, HZ_MAX + halfW),
  aabb(HX - halfW, HX + halfW, HZ_MIN, -BALC_DOOR_HALF),
  aabb(HX - halfW, HX + halfW, BALC_DOOR_HALF, HZ_MAX),
  aabb(HX, BALC_X_MAX, BALC_Z_MIN - 0.15, BALC_Z_MIN + 0.18),
  aabb(HX, BALC_X_MAX, BALC_Z_MAX - 0.18, BALC_Z_MAX + 0.15),
  aabb(BALC_X_MAX - 0.22, BALC_X_MAX + 0.15, BALC_Z_MIN, BALC_Z_MAX),
  circ(13.8, -1.35, 0.36),
  circ(13.75, 1.15, 0.46),
  circ(12.82, 1.48, 0.26),
  aabb(-DX - halfW, -DX + halfW, HZ_MIN, ARCH_Z_MIN),
  aabb(-DX - halfW, -DX + halfW, ARCH_Z_MAX, HZ_MAX),
  aabb(DX - halfW, DX + halfW, HZ_MIN, ARCH_Z_MIN),
  aabb(DX - halfW, DX + halfW, ARCH_Z_MAX, HZ_MAX),
  aabb(STAIR_X_START - 0.15, STAIR_X_END + 0.08, STAIR_Z_MAX - 0.06, STAIR_Z_MAX + 0.20),
  aabb(STAIR_X_START - 0.18, STAIR_X_START + 0.06, STAIR_Z_MIN - 0.1, STAIR_Z_MAX + 0.2),
  // Bathroom
  aabb(-10.22, -7.58, -5.52, -4.08),
  aabb(-11.48, -10.42, -5.24, -4.36),
  aabb(-5.82, -4.98, -5.48, -4.42),
  aabb(-11.45, -10.25, -1.44, 0.24),
  circ(-10.8, 4.4, 0.42),
  // Study
  aabb(-2.72, -0.48, -2.65, -1.55),
  circ(-1.1, -0.6, 0.40),
  aabb(-3.66, -2.74, 2.78, 4.82),
  circ(2.0, 3.5, 0.90),
  circ(-3.3, -4.9, 0.38),
  // Bedroom
  aabb(7.46, 10.44, -5.58, -2.44),
  aabb(4.46, 5.94, -5.82, -4.78),
  aabb(6.22, 7.08, -5.65, -4.85),
  aabb(6.95, 8.85, 3.04, 4.16),
  circ(10.9, 3.6, 0.44),
  circ(10.9, -4.9, 0.40)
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
    pos.z = Math.max(STAIR_Z_MIN + AV_R * 0.72, Math.min(STAIR_Z_MAX - AV_R * 0.72, pos.z));
    return pos;
  }

  const isF2 = y > 2.4;
  const list = isF2 ? COLLIDERS_F2 : COLLIDERS_F1;
  for (let pass = 0; pass < 2; pass++) {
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
  new THREE.RingGeometry(0.32, 0.48, 24),
  new THREE.MeshBasicMaterial({ color: PAL.pink, side: THREE.DoubleSide })
);
walkMarker.rotation.x = -Math.PI / 2;
walkMarker.visible = false;
scene.add(walkMarker);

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

  const cleanDest = resolveCollisions(tx, destY, tz, false);
  const fx = cleanDest.x;
  const fz = cleanDest.z;
  const pts = [];

  if (currFloor === 1 && destFloor === 2) {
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

  if (currentView === 'full' && !frontDoorOpen && destFloor === 0 && avatar.root.position.z <= HZ_MAX) {
    frontDoorOpen = true;
    showToast('Opened the Front Door!');
  }

  if (!destIsBalc && destFloor === 2) pts.push({ x: Math.min(HX - AV_R, fx), y: Y_F2, z: fz });
  else pts.push({ x: fx, y: destY, z: fz });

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

let lastDroppedItemId = null;
let lastDroppedX = 0;
let lastDroppedZ = 0;
let nearbyItemId = null;
let dropPreviewAnchorId = null;

let dragCandidate = null;
let dragItemId = null;
let dragSnapAnchorId = null;
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const dragHitPt = new THREE.Vector3();

let camGoalPos = null;
let camGoalTgt = null;
controls.addEventListener('start', () => { camGoalPos = null; camGoalTgt = null; });

function glideCamera(pos, tgt) {
  camGoalPos = pos.clone();
  camGoalTgt = tgt.clone();
}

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

const getFloorOfY = y => (y > 2.2 ? 2 : 1);
const isItemVisibleInView = a => (currentView === 'floor1' ? a.floor <= 1 : (currentView === 'floor2' ? a.floor === 2 : true));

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
    const sameFloor = (a.floor === 2 ? 2 : 1) === avFloor;
    const distXZ = Math.hypot(a.x - ax, a.z - az);
    candidates.push({ id: it.id, anchor: a, distXZ, sameFloor, weightedDist: distXZ + (sameFloor ? 0 : 12.0) });
  }
  candidates.sort((u, v) => u.weightedDist - v.weightedDist);
  if (candidates.length === 0) return null;

  if (!allowLastDropped && lastDroppedItemId && candidates[0].id === lastDroppedItemId) {
    const alt = candidates.find(c => c.id !== lastDroppedItemId && c.sameFloor && c.distXZ <= 4.8);
    if (alt) return alt;
  }
  return candidates[0];
}

function getStandSpotNearAnchor(a) {
  let sx = a.x;
  let sz = a.z;
  if (a.insideFridge) { sx = -9.35; sz = -1.9; }
  else if (a.id === 'k_counter' || a.id === 'k_stove') { sz = -4.0; }
  else if (a.id === 'k_table' || a.id === 'k_under_table' || a.id === 'k_chair') { sz = 4.2; }
  else if (a.id === 'h_bench') { sx = -1.15; }
  else if (a.id === 'h_under_stairs') { sx = 2.9; sz = -3.1; }
  else if (a.id === 'h_coat') { sx = 1.65; sz = 4.2; }
  else if (a.id === 'l_sofa') { sz = -3.2; }
  else if (a.id === 'l_coffee' || a.id === 'l_under_coffee') { sz = 0.05; }
  else if (a.id === 'l_armchair' || a.id === 'l_side_table') { sx = 6.9; }
  else if (a.id === 'l_tv_stand') { sx = 9.5; }
  else if (a.id === 'l_by_plant') { sx = 9.5; sz = -3.2; }
  else if (a.id === 'ba_tub' || a.id === 'ba_shelf') { sz = -3.1; }
  else if (a.id === 'ba_sink') { sx = -9.2; }
  else if (a.id === 's_desk' || a.id === 's_under_desk' || a.id === 's_chair') { sx = 0.1; sz = -0.65; }
  else if (a.id === 's_bookshelf') { sx = -1.8; sz = 3.8; }
  else if (a.id === 's_beanbag') { sx = 0.5; }
  else if (a.id === 'be_bed' || a.id === 'be_under_bed') { sx = 6.5; sz = -1.6; }
  else if (a.id === 'be_nightstand' || a.id === 'be_wardrobe') { sz = -3.7; }
  else if (a.id === 'be_toybox') { sz = 2.0; }
  else if (a.id === 'bl_table') { sx = 12.9; sz = 0.2; }
  else if (a.id === 'g_bench') { sz = 8.1; }
  else if (a.id === 'g_tree') { sx = -12.6; sz = 3.6; }
  else if (a.id === 'g_mailbox') { sx = 4.6; sz = 10.2; }
  else if (a.id === 'g_birdbath') { sx = -11.4; sz = 8.6; }
  else if (a.id === 'g_blanket') { sx = 11.4; sz = 8.6; }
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
    if (d < bestDist) { bestDist = d; best = a; }
  }
  return best;
}

function getSmartDropAnchor() {
  return findNearestAnchor(
    avatar.root.position.x + Math.sin(avatar.yaw) * 0.75,
    avatar.root.position.y,
    avatar.root.position.z + Math.cos(avatar.yaw) * 0.75,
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

  if (dragItemId !== null) {
    proxRing.visible = false;
  } else if (carryItemId !== null && dropPreviewAnchorId) {
    const a = getAnchorById(dropPreviewAnchorId);
    const occ = itemState.find(o => o.anchorId === a.id && o.id !== carryItemId);
    proxRing.position.set(a.x, a.y + 0.05, a.z);
    proxRing.material.color.set(occ ? PAL.pink : PAL.teal);
    proxRing.visible = true;
  } else if (nearbyItemId) {
    const it = getItemById(nearbyItemId);
    const a = getAnchorById(it.anchorId);
    proxRing.position.set(a.x, a.y + 0.05, a.z);
    proxRing.material.color.set(PAL.sky);
    proxRing.visible = true;
  } else {
    proxRing.visible = false;
  }

  if (prevNearby !== nearbyItemId && !document.hidden) renderItemsList();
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
    spawnTeleportEffect(a.x, a.y, a.z, PAL.yellow);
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
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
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
  } catch { /* ignore */ }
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
  } catch { /* fall back */ }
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
    undoStack.push({ aId: it.id, aOld: oldAnchorId, aNew: targetAnchorId, bId: occupant ? occupant.id : null });
    dom.btnUndo.disabled = false;
  }

  spawnTeleportEffect(oldAnchor.x, oldAnchor.y, oldAnchor.z, PAL.sky);
  spawnTeleportEffect(targetAnchor.x, targetAnchor.y, targetAnchor.z, PAL.teal);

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
  if (itA) { itA.anchorId = last.aOld; bounceAnims.set(itA.id, 0); }
  if (last.bId) {
    const itB = getItemById(last.bId);
    if (itB) { itB.anchorId = last.aNew; bounceAnims.set(itB.id, 0); }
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
  findArrowBaseY = a.y + 0.96;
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
// 10. VIEW MODES, BRIGHT CHEERFUL MOODS, FULLSCREEN & CLEAN UI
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
    glideCamera(new THREE.Vector3(-3.0, 23.0, 34.0), new THREE.Vector3(-0.7, 1.8, 1.2));
    setMinimapFloor(1);
  } else if (mode === 'floor2') {
    glideCamera(new THREE.Vector3(-3.0, 24.8, 34.5), new THREE.Vector3(-0.5, 5.8, 0.8));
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
  if (mood === 'day') {
    scene.background.set(PAL.cream);
    sharedUniforms.uLightDir.value.set(0.46, 0.86, 0.50).normalize();
    sharedUniforms.uLightColor.value.set('#FFFFFF');
    sharedUniforms.uShadowTint.value.set('#6F82BA');
    sharedUniforms.uBright.value = 0.91;
    sharedUniforms.uShadeMix.value = 0.24;
    sharedUniforms.uLampTint.value.set(PAL.lampGlow);
    sharedUniforms.uLampAmount.value = 0.0;
    for (let i = 0; i < lampHalos.length; i++) lampHalos[i].opacity = 0.0;
  } else if (mood === 'golden') {
    scene.background.set('#FFF6EC');
    sharedUniforms.uLightDir.value.set(0.68, 0.58, 0.52).normalize();
    sharedUniforms.uLightColor.value.set('#FFE6BF');
    sharedUniforms.uShadowTint.value.set('#807BA8');
    sharedUniforms.uBright.value = 0.88;
    sharedUniforms.uShadeMix.value = 0.25;
    sharedUniforms.uLampTint.value.set('#FFE99B');
    sharedUniforms.uLampAmount.value = 0.45;
    for (let i = 0; i < lampHalos.length; i++) lampHalos[i].opacity = 0.30;
  } else {
    // Cheerful pastel twilight (bright & friendly — never muddy or dark!)
    scene.background.set('#E3E8F8');
    sharedUniforms.uLightDir.value.set(-0.35, 0.85, 0.50).normalize();
    sharedUniforms.uLightColor.value.set('#C4D6FF');
    sharedUniforms.uShadowTint.value.set('#5A6B9C');
    sharedUniforms.uBright.value = 0.80;
    sharedUniforms.uShadeMix.value = 0.30;
    sharedUniforms.uLampTint.value.set('#FFF0A6');
    sharedUniforms.uLampAmount.value = 0.95;
    for (let i = 0; i < lampHalos.length; i++) lampHalos[i].opacity = 0.65;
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
// 11. UI RENDERING (ITEMS, ROOMS, POOLED LABELS & VECTOR MINIMAP)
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

// Clean lineless @playful_isometric_vector 2D Minimap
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

  for (let i = 0; i < ROOMS.length; i++) {
    const r = ROOMS[i];
    if (r.floor !== mmFloor) continue;
    const rx = mmToX(r.xMin);
    const rz = mmToZ(r.zMin);
    const rw = (r.xMax - r.xMin) * MM_SX;
    const rd = (r.zMax - r.zMin) * MM_SZ;
    mctx.fillStyle = r.color;
    drawRoundedRectPath(mctx, rx + 1, rz + 1, rw - 2, rd - 2, 5);
    mctx.fill();
    mctx.strokeStyle = PAL.white;
    mctx.lineWidth = 2.4;
    drawRoundedRectPath(mctx, rx + 1, rz + 1, rw - 2, rd - 2, 5);
    mctx.stroke();
  }

  // Stair gradient block
  const sx = mmToX(STAIR_X_START);
  const sz = mmToZ(STAIR_Z_MIN);
  const sw = (STAIR_X_END - STAIR_X_START) * MM_SX;
  const sd = (STAIR_Z_MAX - STAIR_Z_MIN) * MM_SZ;
  const sg = mctx.createLinearGradient(sx, sz, sx + sw, sz);
  sg.addColorStop(0, PAL.teal);
  sg.addColorStop(0.5, PAL.sky);
  sg.addColorStop(1, PAL.pink);
  mctx.fillStyle = sg;
  drawRoundedRectPath(mctx, sx, sz, sw, sd, 4);
  mctx.fill();
  mctx.strokeStyle = PAL.white;
  mctx.lineWidth = 1.5;
  for (let i = 1; i < 6; i++) {
    const tx = sx + (sw * i) / 6;
    mctx.beginPath(); mctx.moveTo(tx, sz + 2); mctx.lineTo(tx, sz + sd - 2); mctx.stroke();
  }

  // Items
  for (let i = 0; i < itemState.length; i++) {
    const it = itemState[i];
    if (carryItemId === it.id) continue;
    const a = getAnchorById(it.anchorId);
    if (a.floor !== mmFloor) continue;
    mctx.fillStyle = it.id === selectedItemId ? PAL.pink : PAL.shadow;
    mctx.beginPath();
    mctx.arc(mmToX(a.x), mmToZ(a.z), it.id === selectedItemId ? 4.4 : 2.6, 0, Math.PI * 2);
    mctx.fill();
    if (it.id === selectedItemId) {
      mctx.strokeStyle = PAL.white;
      mctx.lineWidth = 1.6;
      mctx.stroke();
    }
  }

  // Avatar with directional chevron
  const avF = avatar.root.position.y > 2.2 ? 2 : 1;
  if (avF === mmFloor) {
    const ax = mmToX(avatar.root.position.x);
    const az = mmToZ(avatar.root.position.z);
    mctx.save();
    mctx.translate(ax, az);
    mctx.rotate(avatar.yaw);
    mctx.fillStyle = PAL.shadow;
    mctx.beginPath();
    mctx.moveTo(0, 7.6);
    mctx.lineTo(-3.2, 2.2);
    mctx.lineTo(3.2, 2.2);
    mctx.closePath();
    mctx.fill();
    mctx.restore();
    mctx.fillStyle = PAL.teal;
    mctx.strokeStyle = PAL.white;
    mctx.lineWidth = 2.0;
    mctx.beginPath();
    mctx.arc(ax, az, 4.6, 0, Math.PI * 2);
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

function findDragSnapAnchor() {
  const padHits = raycaster.intersectObjects(padDiscs, false);
  for (let i = 0; i < padHits.length; i++) {
    const a = getAnchorById(padHits[i].object.userData.anchorId);
    if (isItemVisibleInView(a)) return a;
  }
  const fHits = raycaster.intersectObjects(floorTargets, true);
  for (let i = 0; i < fHits.length; i++) {
    const wf = fHits[i].object.userData.walkFloor;
    if (wf !== undefined) {
      const p = fHits[i].point;
      let best = null;
      let bestD = 2.35;
      for (let j = 0; j < ANCHORS.length; j++) {
        const a = ANCHORS[j];
        if (!isItemVisibleInView(a) || Math.abs(a.y - p.y) >= 1.85) continue;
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

  const iHits = raycaster.intersectObjects(grpItems.children, true);
  if (iHits.length > 0) {
    const id = iHits[0].object.userData.itemId;
    const it = id ? getItemById(id) : null;
    if (it) {
      const a = getAnchorById(it.anchorId);
      dragCandidate = {
        itemId: id, startX: e.clientX, startY: e.clientY,
        startAnchorId: it.anchorId, dragY: a.y + 0.85, active: false
      };
      controls.enabled = false;
    }
  }
});

renderer.domElement.addEventListener('pointermove', e => {
  setPointerFromEvent(e);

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
      const snap = findDragSnapAnchor();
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
      if (dropAnchorId && dropAnchorId !== startAnchorId) teleportItem(id, dropAnchorId, true);
      else {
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
    spawnTeleportEffect(a.x, a.y, a.z, PAL.yellow);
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
dom.minimapCanvas.addEventListener('mouseleave', () => { dom.padTooltip.style.display = 'none'; });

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
// 13. INTERACTION-ONLY ANIMATION LOOP (ZERO AMBIENT ANIMATION!)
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

  // User-triggered door swings
  const targetFr = fridgeOpen ? -Math.PI * 0.58 : 0;
  const frDelta = targetFr - fridgeDoorPivot.rotation.y;
  if (Math.abs(frDelta) > 0.002) fridgeDoorPivot.rotation.y += frDelta * Math.min(1, dt * 8);

  const targetFd = frontDoorOpen ? Math.PI * 0.55 : 0;
  const fdDelta = targetFd - frontDoorPivot.rotation.y;
  if (Math.abs(fdDelta) > 0.002) frontDoorPivot.rotation.y += fdDelta * Math.min(1, dt * 8);

  // User-triggered elastic bounce-pop when an item lands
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

  // User-triggered teleport burst FX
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
    ef.ring.material.opacity = (1 - p) * 0.92;
    const sc = Math.max(0.01, 1 - p);
    for (let j = 0; j < ef.bubbles.length; j++) {
      const b = ef.bubbles[j];
      b.m.position.x += b.vx * dt;
      b.m.position.y += b.vy * dt;
      b.m.position.z += b.vz * dt;
      b.m.scale.setScalar(sc);
    }
  }

  // Smooth camera glide (user-triggered only)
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

  // Avatar movement (WASD / click / minimap)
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
    avatar.legL.rotation.x *= 0.82;
    avatar.legR.rotation.x *= 0.82;
    avatar.armL.rotation.x *= 0.82;
    avatar.armR.rotation.x = carryItemId ? -0.9 : avatar.armR.rotation.x * 0.82;
    // Completely still when idle (zero ambient bobbing!)
    avatar.body.position.y = 0;
  }

  const avF = avatar.root.position.y > 2.4 ? 2 : 1;
  avatar.root.visible = currentView !== 'floor2' || avF === 2;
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
