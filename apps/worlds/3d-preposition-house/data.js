// ============================================================================
// SUNNY HOUSE 3D — DATA TABLES & ARCHITECTURAL CONSTANTS
// Pure zero-dependency static configuration for rooms, items, doors, family
// members, Present Continuous actions, and camera presets.
// ============================================================================

export const STORAGE_KEY = 'klasskit_3d_preposition_house_v2';

// Crisp flat solid color palette (@playful_isometric_vector)
export const PAL = {
  teal:          '#2EC2B8',
  tealLight:     '#6FD1C4',
  tealPale:      '#CBECE8',
  tealDeep:      '#20A49B',
  sky:           '#54BDF4',
  skyLight:      '#8ED6FA',
  skyPale:       '#CBE9F9',
  skyDeep:       '#3AA1DA',
  pink:          '#F46197',
  pinkLight:     '#FF7BAE',
  pinkPale:      '#FFD4E5',
  pinkDeep:      '#D6417A',
  shadow:        '#5A6B9C',
  indigo:        '#4B5D93',
  periwinkle:    '#9AAAE0',
  ink:           '#3D4C7A',
  inkSoft:       '#5A6B9C',
  cream:         '#FAFBFD',
  butterWall:    '#FCF0C8',
  white:         '#FFFFFF',
  yellow:        '#F7D154',
  yellowLight:   '#FFE270',
  yellowDeep:    '#E0AE2D',
  orange:        '#E3835B',
  orangeLight:   '#F4A582',
  orangePale:    '#FFE3D6',
  lavender:      '#9B86DC',
  lavenderLight: '#C5B6F2',
  lavenderPale:  '#E8E4FA',
  mint:          '#8FD6C8',
  mintLight:     '#A8DFCE',
  mintPale:      '#E1F5F0',
  mintDeep:      '#5DA898',
  olive:         '#9BC150',
  oliveLight:    '#C2DF78',
  leaf:          '#6DA84F',
  leafDeep:      '#4D8A3A',
  peach:         '#FFE1C8',
  woodLight:     '#E8BC90',
  wood:          '#D8A16C',
  woodDark:      '#8F644C',
  soil:          '#6D5852',
  hair:          '#4F5F96',
  hairDark:      '#3B466C',
  hairSilver:    '#C9D2E6',
  hairAuburn:    '#9A5C48',
  lampGlow:      '#FFF0A6'
};

export const Y_GROUND = 0.0;
export const Y_F1 = 0.2;
export const F1_WALL_H = 4.4;
export const Y_F2 = 4.9;
export const F2_WALL_H = 4.2;
export const Y_EAVES = 9.1;
export const Y_PEAK = 12.2;
export const WALL_T = 0.28;

// Spacious house bounds (single source of truth for walls, colliders, minimap & routing)
export const HX = 11.8;
export const DX = 4.1;
export const HZ_MIN = -6.4;
export const HZ_MAX = 6.4;
export const ARCH_Z_MIN = -0.7;
export const ARCH_Z_MAX = 2.7;
export const ARCH_H = 3.1;
export const DOOR_HALF_W = 1.4;
export const BALC_X_MAX = 14.8;
export const BALC_Z_MIN = -2.2;
export const BALC_Z_MAX = 2.2;
export const BALC_DOOR_HALF = 1.3;
export const YARD_X_LIM = 15.6;
export const YARD_Z_MIN = -7.5;
export const YARD_Z_MAX = 12.1;
export const AV_R = 0.42;

// Staircase (left-to-right x: -2.4 -> +2.4, z: -5.9 -> -3.9)
export const STAIR_X_START = -2.4;
export const STAIR_X_END = 2.4;
export const STAIR_Z_MIN = -5.9;
export const STAIR_Z_MAX = -3.9;
export const STAIR_Z_MID = (STAIR_Z_MIN + STAIR_Z_MAX) / 2;
export const STAIR_STEPS = 12;

export const ROOMS = [
  { id: 'kitchen',  name: 'Kitchen',     floor: 1, color: '#FFF3CC', xMin: -HX,  xMax: -DX,  zMin: HZ_MIN, zMax: HZ_MAX, cx: -7.95, cz: 6.2,  walkX: -6.4, walkZ: 1.0, labelY: 0.35 },
  { id: 'hallway',  name: 'Hallway',     floor: 1, color: '#FFE1EC', xMin: -DX,  xMax:  DX,  zMin: HZ_MIN, zMax: HZ_MAX, cx:  0.0,  cz: 6.2,  walkX:  0.0, walkZ: 2.2, labelY: 0.35 },
  { id: 'living',   name: 'Living Room', floor: 1, color: '#D8F8EC', xMin:  DX,  xMax:  HX,  zMin: HZ_MIN, zMax: HZ_MAX, cx:  7.95, cz: 6.2,  walkX:  7.2, walkZ: 1.6, labelY: 0.35 },
  { id: 'bathroom', name: 'Bathroom',    floor: 2, color: '#DCF4FF', xMin: -HX,  xMax: -DX,  zMin: HZ_MIN, zMax: HZ_MAX, cx: -7.95, cz: -0.6, walkX: -7.4, walkZ: 1.2, labelY: 8.85 },
  { id: 'study',    name: 'Study',       floor: 2, color: '#EFE8FF', xMin: -DX,  xMax:  DX,  zMin: HZ_MIN, zMax: HZ_MAX, cx:  0.0,  cz: 0.4,  walkX:  0.0, walkZ: 1.2, labelY: 9.35 },
  { id: 'bedroom',  name: 'Bedroom',     floor: 2, color: '#FFE2EC', xMin:  DX,  xMax:  HX,  zMin: HZ_MIN, zMax: HZ_MAX, cx:  7.95, cz: -0.6, walkX:  6.4, walkZ: 1.2, labelY: 8.85 },
  { id: 'balcony',  name: 'Balcony',     floor: 2, color: '#CEF4F5', xMin:  HX,  xMax: BALC_X_MAX, zMin: BALC_Z_MIN, zMax: BALC_Z_MAX, cx: 13.3, cz: 0.0, walkX: 12.95, walkZ: -0.15, labelY: 8.15 },
  { id: 'garden',   name: 'Garden',      floor: 0, color: '#D4F5E9', xMin: -17.8, xMax: 17.8, zMin: -9.0, zMax: 13.8, cx:  0.0, cz: 12.1, walkX: -1.4, walkZ: 8.8, labelY: 0.72 }
];

// Ideal crisp isometric camera framing per single-room exclusive mode
export const ROOM_CAM_VIEWS = {
  kitchen:  { pos: [-11.8, 12.8, 22.8], tgt: [-8.0, 1.5, -0.8] },
  hallway:  { pos: [ -2.2, 13.2, 24.0], tgt: [ 0.0, 1.9, -0.4] },
  living:   { pos: [ 11.4, 12.4, 22.2], tgt: [ 7.9, 1.3, -0.8] },
  bathroom: { pos: [-11.6, 16.4, 21.8], tgt: [-8.0, 5.9, -1.2] },
  study:    { pos: [ -2.6, 16.2, 22.6], tgt: [ 0.0, 6.0, -0.2] },
  bedroom:  { pos: [ 11.6, 16.4, 22.0], tgt: [ 8.0, 6.0, -1.0] },
  balcony:  { pos: [ 21.8, 12.2, 11.8], tgt: [13.2, 5.8,  0.0] },
  garden:   { pos: [ -1.0, 20.0, 38.0], tgt: [ -0.8, 1.0,  5.5] }
};

// 47 exact teleport anchor spots
export const ANCHORS = [
  // Kitchen (F1)
  { id: 'k_fridge',       room: 'kitchen',  floor: 1, prep: 'in',          targetName: 'the Fridge',        label: 'in the Fridge',              x: -11.00, y: Y_F1 + 1.08,     z: -1.9,  insideFridge: true },
  { id: 'k_table',        room: 'kitchen',  floor: 1, prep: 'on',          targetName: 'the Dining Table',  label: 'on the Dining Table',        x: -7.4,   y: Y_F1 + 1.25,     z:  2.3 },
  { id: 'k_under_table',  room: 'kitchen',  floor: 1, prep: 'under',       targetName: 'the Dining Table',  label: 'under the Dining Table',     x: -7.4,   y: Y_F1,            z:  3.15 },
  { id: 'k_chair',        room: 'kitchen',  floor: 1, prep: 'on',          targetName: 'the Dining Chair',  label: 'on the Dining Chair',        x: -9.0,   y: Y_F1 + 0.72,     z:  2.3 },
  { id: 'k_counter',      room: 'kitchen',  floor: 1, prep: 'on',          targetName: 'the Counter',       label: 'on the Counter',             x: -9.2,   y: Y_F1 + 1.38,     z: -5.55 },
  { id: 'k_stove',        room: 'kitchen',  floor: 1, prep: 'on',          targetName: 'the Stove',         label: 'on the Stove',               x: -5.65,  y: Y_F1 + 1.36,     z: -5.55 },
  { id: 'k_floor',        room: 'kitchen',  floor: 1, prep: 'next to',     targetName: 'the Fridge',        label: 'next to the Fridge',         x: -9.45,  y: Y_F1,            z: -1.9 },
  // Hallway (F1)
  { id: 'h_rug',          room: 'hallway',  floor: 1, prep: 'on',          targetName: 'the Hall Rug',      label: 'on the Hall Rug',            x:  0.0,   y: Y_F1 + 0.03,     z:  1.8 },
  { id: 'h_under_stairs', room: 'hallway',  floor: 1, prep: 'under',       targetName: 'the Stairs',        label: 'under the Stairs',           x:  1.5,   y: Y_F1,            z: -4.4 },
  { id: 'h_bench',        room: 'hallway',  floor: 1, prep: 'on',          targetName: 'the Shoe Bench',    label: 'on the Shoe Bench',          x: -2.75,  y: Y_F1 + 0.65,     z:  4.1 },
  { id: 'h_coat',         room: 'hallway',  floor: 1, prep: 'next to',     targetName: 'the Coat Rack',     label: 'next to the Coat Rack',      x:  2.65,  y: Y_F1,            z:  3.9 },
  { id: 'h_door',         room: 'hallway',  floor: 1, prep: 'in front of', targetName: 'the Front Door',    label: 'in front of the Front Door', x:  0.0,   y: Y_F1 + 0.03,     z:  5.0 },
  // Living Room (F1)
  { id: 'l_sofa',         room: 'living',   floor: 1, prep: 'on',          targetName: 'the Sofa',          label: 'on the Sofa',                x:  7.8,   y: Y_F1 + 0.75,     z: -4.45 },
  { id: 'l_coffee',       room: 'living',   floor: 1, prep: 'on',          targetName: 'the Coffee Table',  label: 'on the Coffee Table',        x:  7.8,   y: Y_F1 + 0.60,     z: -1.3 },
  { id: 'l_under_coffee', room: 'living',   floor: 1, prep: 'under',       targetName: 'the Coffee Table',  label: 'under the Coffee Table',     x:  7.8,   y: Y_F1 + 0.03,     z: -0.7 },
  { id: 'l_armchair',     room: 'living',   floor: 1, prep: 'on',          targetName: 'the Armchair',      label: 'on the Armchair',            x:  5.5,   y: Y_F1 + 0.68,     z:  1.9 },
  { id: 'l_side_table',   room: 'living',   floor: 1, prep: 'on',          targetName: 'the Side Table',    label: 'on the Side Table',          x:  5.5,   y: Y_F1 + 0.62,     z:  3.9 },
  { id: 'l_rug',          room: 'living',   floor: 1, prep: 'in front of', targetName: 'the Sofa',          label: 'in front of the Sofa',       x:  7.8,   y: Y_F1 + 0.03,     z:  0.7 },
  { id: 'l_tv_stand',     room: 'living',   floor: 1, prep: 'next to',     targetName: 'the TV',            label: 'next to the TV',             x: 10.9,   y: Y_F1 + 0.76,     z:  1.65 },
  { id: 'l_by_plant',     room: 'living',   floor: 1, prep: 'next to',     targetName: 'the Big Plant',     label: 'next to the Big Plant',      x: 10.55,  y: Y_F1,            z: -3.4 },
  // Bathroom (F2)
  { id: 'ba_tub',         room: 'bathroom', floor: 2, prep: 'in',          targetName: 'the Bathtub',       label: 'in the Bathtub',             x: -8.9,   y: Y_F2 + 0.74,     z: -4.8 },
  { id: 'ba_shelf',       room: 'bathroom', floor: 2, prep: 'on',          targetName: 'the Towel Shelf',   label: 'on the Towel Shelf',         x: -10.95, y: Y_F2 + 1.06,     z: -4.8 },
  { id: 'ba_by_tub',      room: 'bathroom', floor: 2, prep: 'next to',     targetName: 'the Bathtub',       label: 'next to the Bathtub',        x: -6.85,  y: Y_F2,            z: -4.6 },
  { id: 'ba_sink',        room: 'bathroom', floor: 2, prep: 'on',          targetName: 'the Sink Counter',  label: 'on the Sink Counter',        x: -10.8,  y: Y_F2 + 1.35,     z: -0.6 },
  { id: 'ba_mat',         room: 'bathroom', floor: 2, prep: 'on',          targetName: 'the Bath Mat',      label: 'on the Bath Mat',            x: -8.9,   y: Y_F2 + 0.04,     z: -2.5 },
  { id: 'ba_next_toilet', room: 'bathroom', floor: 2, prep: 'next to',     targetName: 'the Toilet',        label: 'next to the Toilet',         x: -5.4,   y: Y_F2,            z: -3.2 },
  // Study (F2)
  { id: 's_desk',         room: 'study',    floor: 2, prep: 'on',          targetName: 'the Study Desk',    label: 'on the Study Desk',          x: -1.1,   y: Y_F2 + 1.35,     z: -2.1 },
  { id: 's_under_desk',   room: 'study',    floor: 2, prep: 'under',       targetName: 'the Study Desk',    label: 'under the Study Desk',       x: -2.05,  y: Y_F2,            z: -1.45 },
  { id: 's_chair',        room: 'study',    floor: 2, prep: 'on',          targetName: 'the Desk Chair',    label: 'on the Desk Chair',          x: -1.1,   y: Y_F2 + 0.56,     z: -0.6 },
  { id: 's_bookshelf',    room: 'study',    floor: 2, prep: 'on',          targetName: 'the Bookshelf',     label: 'on the Bookshelf',           x: -3.2,   y: Y_F2 + 2.52,     z:  3.8 },
  { id: 's_beanbag',      room: 'study',    floor: 2, prep: 'on',          targetName: 'the Beanbag',       label: 'on the Beanbag',             x:  2.0,   y: Y_F2 + 0.55,     z:  3.5 },
  { id: 's_rug',          room: 'study',    floor: 2, prep: 'on',          targetName: 'the Play Rug',      label: 'on the Play Rug',            x:  0.0,   y: Y_F2 + 0.04,     z:  1.5 },
  { id: 's_landing',      room: 'study',    floor: 2, prep: 'at',          targetName: 'the Top of Stairs', label: 'at the Top of Stairs',       x:  3.15,  y: Y_F2,            z: -4.85 },
  // Bedroom (F2)
  { id: 'be_bed',         room: 'bedroom',  floor: 2, prep: 'on',          targetName: 'the Bed',           label: 'on the Bed',                 x:  8.95,  y: Y_F2 + 1.02,     z: -3.8 },
  { id: 'be_under_bed',   room: 'bedroom',  floor: 2, prep: 'under',       targetName: 'the Bed',           label: 'under the Bed',              x:  8.95,  y: Y_F2,            z: -2.25 },
  { id: 'be_nightstand',  room: 'bedroom',  floor: 2, prep: 'on',          targetName: 'the Nightstand',    label: 'on the Nightstand',          x:  6.78,  y: Y_F2 + 1.00,     z: -5.04 },
  { id: 'be_wardrobe',    room: 'bedroom',  floor: 2, prep: 'in front of', targetName: 'the Wardrobe',      label: 'in front of the Wardrobe',   x:  5.2,   y: Y_F2,            z: -3.9 },
  { id: 'be_toybox',      room: 'bedroom',  floor: 2, prep: 'on',          targetName: 'the Toy Box',       label: 'on the Toy Box',             x:  7.9,   y: Y_F2 + 0.89,     z:  3.6 },
  { id: 'be_rug',         room: 'bedroom',  floor: 2, prep: 'next to',     targetName: 'the Bed',           label: 'next to the Bed',            x:  6.6,   y: Y_F2 + 0.04,     z: -1.6 },
  // Balcony (F2)
  { id: 'bl_floor',       room: 'balcony',  floor: 2, prep: 'on',          targetName: 'the Balcony',       label: 'on the Balcony',             x: 12.95,  y: Y_F2,            z: -0.2 },
  { id: 'bl_table',       room: 'balcony',  floor: 2, prep: 'on',          targetName: 'the Bistro Table',  label: 'on the Bistro Table',        x: 13.75,  y: Y_F2 + 0.79,     z:  1.15 },
  // Garden (F0)
  { id: 'g_grass',        room: 'garden',   floor: 0, prep: 'in front of', targetName: 'the House',         label: 'in front of the House',      x:  1.6,   y: Y_GROUND,        z:  9.2 },
  { id: 'g_tree',         room: 'garden',   floor: 0, prep: 'under',       targetName: 'the Apple Tree',    label: 'under the Apple Tree',       x: -13.1,  y: Y_GROUND,        z:  3.8 },
  { id: 'g_bench',        room: 'garden',   floor: 0, prep: 'on',          targetName: 'the Garden Bench',  label: 'on the Garden Bench',        x: -8.8,   y: Y_GROUND + 0.62, z:  9.5 },
  { id: 'g_mailbox',      room: 'garden',   floor: 0, prep: 'next to',     targetName: 'the Mailbox',       label: 'next to the Mailbox',        x:  4.4,   y: Y_GROUND,        z: 10.2 },
  { id: 'g_blanket',      room: 'garden',   floor: 0, prep: 'on',          targetName: 'the Picnic Blanket',label: 'on the Picnic Blanket',      x: 12.8,   y: Y_GROUND + 0.05, z:  8.6 },
  { id: 'g_birdbath',     room: 'garden',   floor: 0, prep: 'next to',     targetName: 'the Birdbath',      label: 'next to the Birdbath',       x: -11.7,  y: Y_GROUND,        z:  8.6 }
];

// Stand spot lookup table (replaces 27-branch if/else chain)
export const STAND_SPOT_OVERRIDES = new Map([
  ['k_fridge',       { x: -9.35, z: -1.9 }],
  ['k_counter',      { z: -4.0 }],
  ['k_stove',        { z: -4.0 }],
  ['k_table',        { z: 4.2 }],
  ['k_under_table',  { z: 4.2 }],
  ['k_chair',        { z: 4.2 }],
  ['h_bench',        { x: -1.15 }],
  ['h_under_stairs', { x: 2.9, z: -3.1 }],
  ['h_coat',         { x: 1.65, z: 4.2 }],
  ['l_sofa',         { z: -3.2 }],
  ['l_coffee',       { z: 0.05 }],
  ['l_under_coffee', { z: 0.05 }],
  ['l_armchair',     { x: 6.9 }],
  ['l_side_table',   { x: 6.9 }],
  ['l_tv_stand',     { x: 9.5 }],
  ['l_by_plant',     { x: 9.5, z: -3.2 }],
  ['ba_tub',         { z: -3.1 }],
  ['ba_shelf',       { z: -3.1 }],
  ['ba_sink',        { x: -9.2 }],
  ['s_desk',         { x: 0.1, z: -0.65 }],
  ['s_under_desk',   { x: 0.1, z: -0.65 }],
  ['s_chair',        { x: 0.1, z: -0.65 }],
  ['s_bookshelf',    { x: -1.8, z: 3.8 }],
  ['s_beanbag',      { x: 0.5 }],
  ['be_bed',         { x: 6.5, z: -1.6 }],
  ['be_under_bed',   { x: 6.5, z: -1.6 }],
  ['be_nightstand',  { z: -3.7 }],
  ['be_wardrobe',    { z: -3.7 }],
  ['be_toybox',      { z: 2.0 }],
  ['bl_table',       { x: 12.9, z: 0.2 }],
  ['g_bench',        { z: 8.1 }],
  ['g_tree',         { x: -12.6, z: 3.6 }],
  ['g_mailbox',      { x: 4.6, z: 10.2 }],
  ['g_birdbath',     { x: -11.4, z: 8.6 }],
  ['g_blanket',      { x: 11.4, z: 8.6 }]
]);

export const DEFAULT_ITEMS = [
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

export const FLOOR_GROUPS = [
  [1, 'Floor 1 (Downstairs)'],
  [2, 'Floor 2 (Upstairs)'],
  [0, 'Garden / Yard']
];

export const LABEL_MODES = ['rooms', 'selected', 'all', 'off'];
export const ALL_PREPS = ['in', 'on', 'under', 'next to', 'in front of', 'at'];

// All 7 interactive doors in the house (front + fridge + 4 interior arch double doors + balcony patio double door)
export const DOOR_DEFS = [
  { id: 'kitchen_hall',  name: 'Kitchen Door',  floor: 1, rooms: ['kitchen', 'hallway'],   x: -DX, zMin: ARCH_Z_MIN, zMax: ARCH_Z_MAX, y: Y_F1, h: ARCH_H - 0.06, color: PAL.yellow,     accent: PAL.teal,  knob: PAL.white,  defaultOpen: true,  pane: PAL.skyPale },
  { id: 'hall_living',   name: 'Living Door',   floor: 1, rooms: ['hallway', 'living'],    x:  DX, zMin: ARCH_Z_MIN, zMax: ARCH_Z_MAX, y: Y_F1, h: ARCH_H - 0.06, color: PAL.tealLight,  accent: PAL.pink,  knob: PAL.yellow, defaultOpen: true,  pane: PAL.skyPale },
  { id: 'bath_study',    name: 'Bathroom Door', floor: 2, rooms: ['bathroom', 'study'],    x: -DX, zMin: ARCH_Z_MIN, zMax: ARCH_Z_MAX, y: Y_F2, h: ARCH_H - 0.06, color: PAL.periwinkle, accent: PAL.white, knob: PAL.yellow, defaultOpen: true,  pane: PAL.white },
  { id: 'study_bedroom', name: 'Bedroom Door',  floor: 2, rooms: ['study', 'bedroom'],     x:  DX, zMin: ARCH_Z_MIN, zMax: ARCH_Z_MAX, y: Y_F2, h: ARCH_H - 0.06, color: PAL.pinkLight,  accent: PAL.white, knob: PAL.yellow, defaultOpen: true,  pane: PAL.skyPale },
  { id: 'bed_balcony',   name: 'Balcony Door',  floor: 2, rooms: ['bedroom', 'balcony'],   x:  HX, zMin: -BALC_DOOR_HALF, zMax: BALC_DOOR_HALF, y: Y_F2, h: 2.86, color: PAL.white, accent: PAL.sky, knob: PAL.yellow, defaultOpen: true, pane: PAL.skyLight, glass: true }
];

// 5-member family cast (zero ambient bobbing/wandering!)
export const FAMILY_DEFS = [
  {
    id: 'alex',
    name: 'Alex',
    role: 'Kid',
    emoji: '🧒',
    shirt: PAL.teal,
    sleeve: PAL.tealLight,
    pants: PAL.shadow,
    shoe: PAL.pink,
    hair: PAL.hair,
    hairStyle: 'tuft',
    accessory: 'backpack',
    accent: PAL.pink,
    scale: 1.0,
    dotColor: PAL.teal,
    defaultRoom: 'hallway',
    defaultPos: [0, Y_F1, 2.2],
    defaultYaw: Math.PI,
    defaultAction: 'idle'
  },
  {
    id: 'mom',
    name: 'Mom',
    role: 'Maya',
    emoji: '👩',
    shirt: PAL.pink,
    sleeve: PAL.pinkLight,
    pants: PAL.indigo,
    shoe: PAL.teal,
    hair: PAL.hairDark,
    hairStyle: 'bob',
    accessory: 'apron',
    accent: PAL.white,
    scale: 1.06,
    dotColor: PAL.pink,
    defaultRoom: 'kitchen',
    defaultPos: [-5.65, Y_F1, -4.15],
    defaultYaw: Math.PI,
    defaultAction: 'cooking'
  },
  {
    id: 'dad',
    name: 'Dad',
    role: 'Ben',
    emoji: '👨',
    shirt: PAL.sky,
    sleeve: PAL.skyLight,
    pants: PAL.indigo,
    shoe: PAL.woodDark,
    hair: PAL.hairAuburn,
    hairStyle: 'short',
    accessory: 'tie',
    accent: PAL.yellow,
    scale: 1.11,
    dotColor: PAL.sky,
    defaultRoom: 'living',
    defaultPos: [6.9, Y_F1 + 0.74, -4.38],
    defaultYaw: 0.72,
    defaultAction: 'watching_tv'
  },
  {
    id: 'mia',
    name: 'Mia',
    role: 'Sister',
    emoji: '👧',
    shirt: PAL.lavender,
    sleeve: PAL.lavenderLight,
    pants: PAL.pinkDeep,
    shoe: PAL.yellow,
    hair: PAL.hairDark,
    hairStyle: 'pigtails',
    accessory: 'bow',
    accent: PAL.yellow,
    scale: 0.88,
    dotColor: PAL.lavender,
    defaultRoom: 'study',
    defaultPos: [-1.1, Y_F2 + 0.56, -0.6],
    defaultYaw: Math.PI,
    defaultAction: 'working'
  },
  {
    id: 'grandpa',
    name: 'Grandpa',
    role: 'Leo',
    emoji: '👴',
    shirt: PAL.yellow,
    sleeve: PAL.cream,
    pants: PAL.woodDark,
    shoe: PAL.shadow,
    hair: PAL.hairSilver,
    hairStyle: 'classic',
    accessory: 'mustache',
    accent: PAL.woodDark,
    scale: 1.03,
    dotColor: PAL.yellowDeep,
    defaultRoom: 'garden',
    defaultPos: [-8.8, 0.60, 9.52],
    defaultYaw: 0,
    defaultAction: 'sitting'
  }
];

// 12 ELT-friendly Present Continuous actions (static pose + optional one-shot finite gesture!)
export const ACTION_DEFS = [
  { id: 'idle',        label: 'Stand',     gerund: 'standing',       emoji: '🧍', room: 'hallway',  spot: [0, Y_F1, 2.2],              yaw: Math.PI,        locText: 'in the Hallway',         prop: null,          pose: 'idle',      once: 'shift',
    spots: [
      { pos: [0, Y_F1, 2.2],    yaw: Math.PI, room: 'hallway', locText: 'in the Hallway' },
      { pos: [-1.5, Y_F1, 1.4], yaw: Math.PI, room: 'hallway', locText: 'in the Hallway' },
      { pos: [1.5, Y_F1, 1.4],  yaw: Math.PI, room: 'hallway', locText: 'in the Hallway' }
    ] },
  { id: 'eating',      label: 'Eat',       gerund: 'eating',         emoji: '🍽️', room: 'kitchen',  spot: [-9.0, Y_F1 + 0.70, 2.3],    yaw: Math.PI * 0.5,  locText: 'at the Dining Table',    prop: 'eat',         pose: 'sit_eat',   once: 'bite',
    spots: [
      { pos: [-9.0, Y_F1 + 0.70, 2.3],   yaw: Math.PI * 0.5,  room: 'kitchen', locText: 'at the Dining Table' },
      { pos: [-5.8, Y_F1 + 0.70, 2.3],   yaw: -Math.PI * 0.5, room: 'kitchen', locText: 'at the Dining Table' },
      { pos: [12.82, Y_F2 + 0.46, 1.48], yaw: 2.05,           room: 'balcony', locText: 'at the Bistro Table' }
    ] },
  { id: 'cooking',     label: 'Cook',      gerund: 'cooking',        emoji: '🍳', room: 'kitchen',  spot: [-5.65, Y_F1, -4.15],        yaw: Math.PI,        locText: 'at the Stove',           prop: 'spatula',     pose: 'cook',      once: 'stir' },
  { id: 'sleeping',    label: 'Sleep',     gerund: 'sleeping',       emoji: '😴', room: 'bedroom',  spot: [8.28, Y_F2 + 1.02, -3.35],  yaw: 0,              locText: 'in the Bed',             prop: 'zzz',         pose: 'sleep',     once: 'stretch',
    spots: [
      { pos: [8.28, Y_F2 + 1.02, -3.35], yaw: 0, room: 'bedroom', locText: 'in the Bed' },
      { pos: [9.62, Y_F2 + 1.02, -3.35], yaw: 0, room: 'bedroom', locText: 'in the Bed' }
    ] },
  { id: 'reading',     label: 'Read',      gerund: 'reading',        emoji: '📖', room: 'study',    spot: [2.0, Y_F2 + 0.56, 3.5],     yaw: -0.35,          locText: 'on the Beanbag',         prop: 'openBook',    pose: 'sit_read',  once: 'page',
    spots: [
      { pos: [2.0, Y_F2 + 0.56, 3.5],  yaw: -0.35, room: 'study',  locText: 'on the Beanbag' },
      { pos: [5.5, Y_F1 + 0.64, 1.9],  yaw: 0.72,  room: 'living', locText: 'on the Armchair' }
    ] },
  { id: 'watching_tv', label: 'Watch TV',  gerund: 'watching TV',    emoji: '📺', room: 'living',   spot: [6.9, Y_F1 + 0.74, -4.38],   yaw: 0.72,           locText: 'on the Sofa',            prop: null,          pose: 'sit',       once: 'nod',
    spots: [
      { pos: [6.9, Y_F1 + 0.74, -4.38], yaw: 0.72, room: 'living', locText: 'on the Sofa' },
      { pos: [8.6, Y_F1 + 0.74, -4.38], yaw: 0.56, room: 'living', locText: 'on the Sofa' },
      { pos: [5.5, Y_F1 + 0.64, 1.9],   yaw: 1.25, room: 'living', locText: 'on the Armchair' }
    ] },
  { id: 'working',     label: 'Study',     gerund: 'studying',       emoji: '💻', room: 'study',    spot: [-1.1, Y_F2 + 0.56, -0.6],   yaw: Math.PI + 0.18, locText: 'at the Study Desk',      prop: null,          pose: 'type',      once: 'type' },
  { id: 'bathing',     label: 'Bath',      gerund: 'taking a bath',  emoji: '🛁', room: 'bathroom', spot: [-8.9, Y_F2 + 0.56, -4.8],   yaw: 0.28,           locText: 'in the Bathtub',         prop: null,          pose: 'sit_low',   once: 'splash' },
  { id: 'brushing',    label: 'Brush',     gerund: 'brushing teeth', emoji: '🪥', room: 'bathroom', spot: [-9.65, Y_F2, -0.6],         yaw: -Math.PI * 0.5, locText: 'at the Bathroom Sink',   prop: 'toothbrush',  pose: 'brush',     once: 'brush' },
  { id: 'sitting',     label: 'Sit',       gerund: 'sitting',        emoji: '🪑', room: 'garden',   spot: [-8.8, 0.60, 9.52],          yaw: 0,              locText: 'on the Garden Bench',    prop: null,          pose: 'sit',       once: 'nod',
    spots: [
      { pos: [-8.8, 0.60, 9.52],           yaw: 0,              room: 'garden',  locText: 'on the Garden Bench' },
      { pos: [-2.75, Y_F1 + 0.71, 4.1],    yaw: Math.PI * 0.5,  room: 'hallway', locText: 'on the Shoe Bench' },
      { pos: [12.8, 0.08, 8.6],            yaw: -0.35,          room: 'garden',  locText: 'on the Picnic Blanket' }
    ] },
  { id: 'waving',      label: 'Wave',      gerund: 'waving',         emoji: '👋', room: 'hallway',  spot: [0.0, Y_F1, 4.8],            yaw: 0,              locText: 'in front of the Door',   prop: null,          pose: 'wave',      once: 'wave' },
  { id: 'watering',    label: 'Water',     gerund: 'watering',       emoji: '💧', room: 'garden',   spot: [6.0, Y_GROUND, 9.5],        yaw: Math.PI * 0.5,  locText: 'by the Flower Bed',      prop: 'wateringCan', pose: 'water',     once: 'pour',
    spots: [
      { pos: [6.0, Y_GROUND, 9.5],   yaw: Math.PI * 0.5,  room: 'garden', locText: 'by the Flower Bed' },
      { pos: [-4.6, Y_GROUND, 7.2],  yaw: -Math.PI * 0.5, room: 'garden', locText: 'by the Flower Bed' }
    ] }
];

export const ROOM_MAP = new Map(ROOMS.map(r => [r.id, r]));
export const ANCHOR_MAP = new Map(ANCHORS.map(a => [a.id, a]));
export const FAMILY_MAP = new Map(FAMILY_DEFS.map(f => [f.id, f]));
export const ACTION_MAP = new Map(ACTION_DEFS.map(a => [a.id, a]));
export const DOOR_DEF_MAP = new Map(DOOR_DEFS.map(d => [d.id, d]));

export const getRoomById = id => ROOM_MAP.get(id) || ROOMS[1];
export const getAnchorById = id => ANCHOR_MAP.get(id) || ANCHORS[0];
export const getActionById = id => ACTION_MAP.get(id) || ACTION_DEFS[0];

export function getRoomAt(x, y, z) {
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

export function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, ch => (
    ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : '&#39;'
  ));
}
