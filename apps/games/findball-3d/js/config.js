/**
 * Magic Cups 3D — Shared Configuration, Presets & Layout Metrics
 */

export const SOUND_KEY = 'sound_find-the-ball';
export const THEME_KEY = 'theme_find-the-ball';
export const STATS_KEY = 'kk_find_the_ball_stats';
export const WORKSPACE_KEY = 'kk_findball_3d_ws';
export const SETS_LIBRARY_KEY = 'kk_find_the_ball_sets';
export const SETS_META_KEY = 'kk_find_the_ball_meta';
export const CLOUD_TOOL_KEY = 'magic_cups';
export const BROADCAST_CHANNEL = 'find-the-ball-3d-sync';

export const CUP_STYLES = [
  { id: 1,  name: 'Star Cup',     bg: '#FAF3DF', accent: '#F46197', rim: '#8E3E33' },
  { id: 2,  name: 'Traffic Cone', bg: '#F48A3E', accent: '#FFFFFF', rim: '#5A6270' },
  { id: 3,  name: 'Party Hat',    bg: '#F46197', accent: '#8CC6EC', rim: '#6DA84F' },
  { id: 4,  name: 'Magic Hat',    bg: '#6495B8', accent: '#EC7C8C', rim: '#6DA84F' },
  { id: 5,  name: 'Flower Pot',   bg: '#E38B78', accent: '#9CC796', rim: '#7EC4EA' },
  { id: 6,  name: 'Gift Box',     bg: '#F8D485', accent: '#7CA8C9', rim: '#5E8AB0' },
  { id: 7,  name: 'Metal Barrel', bg: '#9EA6AD', accent: '#F2CE6B', rim: '#5D6670' },
  { id: 8,  name: 'Waffle Cone',  bg: '#E7B067', accent: '#C6823D', rim: '#8E5A2B' },
  { id: 9,  name: 'Gold Chalice', bg: '#F2C14E', accent: '#D9435A', rim: '#3D82D4' },
  { id: 10, name: 'Teacup',       bg: '#FBF2DC', accent: '#D9914A', rim: '#B56E2E' }
];

export const SCENE_THEMES = [
  { id: 1, name: 'Classroom',    skyDay: '#ECE7D6', skyDark: '#D3DCEE', swatchTop: '#4A7F64', swatchBot: '#E1B980', tableTop: '#DFB37B', tableEdge: '#BE8A54', tableApron: '#9E6E42' },
  { id: 2, name: 'Cozy Kids',    skyDay: '#A7CFE6', skyDark: '#9AB8D8', swatchTop: '#A7CFE6', swatchBot: '#E5B97C', tableTop: '#E5B97D', tableEdge: '#C79256', tableApron: '#A67340' },
  { id: 3, name: 'Sunny Beach',  skyDay: '#C4E8FA', skyDark: '#9CC4E8', swatchTop: '#54BDF4', swatchBot: '#E8CC9D', tableTop: '#E8C594', tableEdge: '#CA9E69', tableApron: '#AA7F50' },
  { id: 4, name: 'City Park',    skyDay: '#BFE4F5', skyDark: '#A0C2E0', swatchTop: '#7EC165', swatchBot: '#DDA872', tableTop: '#DCA970', tableEdge: '#B9814C', tableApron: '#97663A' },
  { id: 5, name: 'Mars Base',    skyDay: '#B8A8CE', skyDark: '#8E82B3', swatchTop: '#C998BE', swatchBot: '#DF9B6A', tableTop: '#D9A776', tableEdge: '#B47E52', tableApron: '#8F6142' },
  { id: 6, name: 'Royal Castle', skyDay: '#C5C0B8', skyDark: '#A8ACC2', swatchTop: '#B5A898', swatchBot: '#BA8B59', tableTop: '#C89B67', tableEdge: '#A17347', tableApron: '#7E5637' }
];

export const SHUFFLE_PRESETS = {
  chill:   { label: 'Chill',   speed: 0.7, swaps: 6 },
  classic: { label: 'Classic', speed: 1.1, swaps: 10 },
  turbo:   { label: 'Turbo',   speed: 1.8, swaps: 14 },
  chaos:   { label: 'Chaos',   speed: 2.4, swaps: 18 }
};

export const PROMPT_PRESETS = {
  speaking: [
    'What did you do last weekend?',
    'Name 3 animals that live in the ocean.',
    'Describe your favorite meal using 2 adjectives.',
    'Ask your classmate a question using "Have you ever...?"',
    'Tell us one thing you want to learn this year.'
  ].join('\n'),
  actions: [
    'Do 5 jumping jacks while counting aloud!',
    'Pretend to swim like a penguin for 5 seconds.',
    'Point to something blue and say a sentence about it.',
    'Give a high-five to the person on your left!',
    'Strike a superhero pose and introduce yourself!'
  ].join('\n'),
  vocab: [
    'Spell the word ELEPHANT aloud.',
    'Name 3 things inside your school backpack.',
    'Give the opposite of: FAST, HAPPY, BIG.',
    'Name 4 fruits in 5 seconds!',
    'Use the word "because" in a complete sentence.'
  ].join('\n'),
  grammar: [
    'Fix: "She go to school yesterday."',
    'Change to future tense: "I eat lunch at noon."',
    'Make a question: "They are playing soccer."',
    'Use a comparative adjective (bigger / faster / better).',
    'Complete: "If it rains tomorrow, I will..."'
  ].join('\n')
};

export const BALL_COLORS = [
  { name: 'Orange', value: '#FF8C42', light: '#FFB74D', dark: '#D9641A' },
  { name: 'Red',    value: '#F4516C', light: '#FF8AA0', dark: '#C42E49' },
  { name: 'Yellow', value: '#F7D154', light: '#FFEA94', dark: '#D4A822' },
  { name: 'Green',  value: '#3CC98D', light: '#80E6B8', dark: '#219A68' },
  { name: 'Blue',   value: '#4B96FF', light: '#8CBFFF', dark: '#2668CC' },
  { name: 'Purple', value: '#B86BFF', light: '#D8ABFF', dark: '#8A3ED1' },
  { name: 'Pink',   value: '#F46197', light: '#FF9AC0', dark: '#C7386E' }
];

export const TEAM_COLORS = [
  'bg-pink text-on-pink',
  'bg-blue text-on-blue',
  'bg-orange text-on-orange',
  'bg-green text-on-green'
];

export const STATUS_META = {
  ready:     { badge: 'bg-surface-muted text-ink', dot: 'bg-blue', text: 'READY' },
  watch:     { badge: 'bg-orange text-on-orange',  dot: 'bg-card animate-pulse', text: 'WATCH THE BALL!' },
  shuffling: { badge: 'bg-blue text-on-blue',      dot: 'bg-card animate-ping',  text: 'SHUFFLING...' },
  guessing:  { badge: 'bg-orange text-on-orange',  dot: 'bg-card animate-pulse', text: 'GUESS NOW!' },
  win:       { badge: 'bg-green text-on-green',    dot: 'bg-card', text: 'ALL FOUND!' },
  progress:  { badge: 'bg-green text-on-green',    dot: 'bg-card', text: '' },
  empty:     { badge: 'bg-pink text-on-pink',      dot: 'bg-card', text: 'EMPTY!' },
  revealed:  { badge: 'bg-blue text-on-blue',      dot: 'bg-card', text: 'REVEALED' }
};

export const FORMATIONS = {
  triangle: { key: 'triangle', label: 'Triangle', short: 'Triangle', count: 3, cols: 3, rows: 2, defaultPitchBoost: 0.20 },
  row:      { key: 'row',      label: 'Row',      short: 'Row',      count: null, cols: 0, rows: 1, defaultPitchBoost: 0.00 },
  '2x2':    { key: '2x2',      label: '2×2',      short: '2×2',      count: 4, cols: 2, rows: 2, defaultPitchBoost: 0.22 },
  '2x3':    { key: '2x3',      label: '2×3',      short: '2×3',      count: 6, cols: 3, rows: 2, defaultPitchBoost: 0.24 },
  '3x3':    { key: '3x3',      label: '3×3',      short: '3×3',      count: 9, cols: 3, rows: 3, defaultPitchBoost: 0.28 },
  circle:   { key: 'circle',   label: 'Circle',   short: 'Circle',   count: 5, cols: 5, rows: 2, defaultPitchBoost: 0.26 }
};

export const FORMATION_ORDER = ['triangle', 'row', '2x2', '2x3', '3x3', 'circle'];

export const CAMERA_PRESETS = {
  front: { key: 'front', label: 'Front', yaw: 0,    pitch: 0.28, targetY: 0.86, fov: 35, pad: 1.18 },
  high:  { key: 'high',  label: 'High',  yaw: 0,    pitch: 0.56, targetY: 0.65, fov: 35, pad: 1.24 },
  angle: { key: 'angle', label: 'Angle', yaw: 0.30, pitch: 0.38, targetY: 0.82, fov: 35, pad: 1.22 }
};

export const CAMERA_ORDER = ['front', 'high', 'angle'];

export const TABLE_METRICS = {
  cupScale: 0.78, // Smaller realistic cup proportions relative to big table & set
  depth: 9.2,
  thickness: 0.44,
  ballRadius: 0.38,
  liftHeight: 1.62,
  liftTiltX: -0.38, // Tilts open hollow rim cleanly toward camera so ball & cavity pop!
  hoverLiftY: 0.22,
  hoverTiltX: -0.14,
  arcBaseZ: 1.28,
  cupRadiusApprox: 0.66,
  triangleRadius: 2.35,
  circleRadius: 2.65,
  getSpacing(cupCount) {
    if (cupCount <= 3) return 2.65;
    if (cupCount <= 4) return 2.38;
    if (cupCount <= 6) return 2.16;
    return 1.98;
  },
  getGridSpacing(cols, rows) {
    return {
      x: cols >= 3 ? 2.42 : 2.58,
      z: rows >= 3 ? 2.44 : 2.52
    };
  },
  getTableWidth(formation, cupCount) {
    const f = FORMATIONS[formation] || FORMATIONS.triangle;
    if (formation === '2x2' || formation === '2x3' || formation === '3x3') {
      const gs = this.getGridSpacing(f.cols, f.rows);
      return Math.max(17.8, (f.cols - 1) * gs.x + 11.4);
    }
    if (formation === 'row') {
      const span = Math.max(1, cupCount - 1) * this.getSpacing(cupCount);
      return Math.max(17.6, span + 7.2);
    }
    return 17.8;
  }
};
