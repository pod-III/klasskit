import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const STORAGE_KEY = 'klasskit_3d-preposition-house_v1';
const UI_MODE_KEY = 'kk_3d-preposition-house_mode';
const ALL_PREPOSITIONS = ['in', 'on', 'under', 'next to', 'behind', 'in front of', 'between', 'above'];
const FLOOR2_Y = 3.6;

// Room camera presets and directional metadata
const ROOM_META = {
  all:      { name: 'Whole House',      floor: 0, floorWord: '',           sideWord: '',              camPos: [0, 9.0, 21.6],   target: [0, 2.9, 0] },
  living:   { name: 'Living Room',      floor: 1, floorWord: 'downstairs', sideWord: 'on the left',   camPos: [-5.2, 3.8, 7.6], target: [-5.0, 1.0, -0.4] },
  hallway:  { name: 'Entry Hallway',    floor: 1, floorWord: 'downstairs', sideWord: 'in the center', camPos: [0.0, 3.8, 7.6],  target: [0.0, 1.4, -0.2] },
  kitchen:  { name: 'Kitchen',          floor: 1, floorWord: 'downstairs', sideWord: 'on the right',  camPos: [5.2, 3.8, 7.6],  target: [5.0, 1.0, -0.4] },
  bathroom: { name: 'Bathroom',         floor: 2, floorWord: 'upstairs',   sideWord: 'on the left',   camPos: [-5.2, 7.4, 7.4], target: [-5.0, 4.5, -0.4] },
  landing:  { name: 'Upstairs Landing', floor: 2, floorWord: 'upstairs',   sideWord: 'in the center', camPos: [0.0, 7.4, 7.4],  target: [0.0, 4.6, -0.4] },
  bedroom:  { name: 'Bedroom',          floor: 2, floorWord: 'upstairs',   sideWord: 'on the right',  camPos: [5.2, 7.4, 7.4],  target: [5.0, 4.5, -0.4] }
};

// 12 Cartoon-Realistic Movable Items
const ITEMS_DEF = [
  { id: 'cat',      name: 'orange cat',      emoji: '🐱', defaultSpot: 'living-on-sofa' },
  { id: 'puppy',    name: 'puppy',           emoji: '🐶', defaultSpot: 'living-under-table' },
  { id: 'ball',     name: 'soccer ball',     emoji: '⚽', defaultSpot: 'hallway-front-stairs' },
  { id: 'backpack', name: 'school backpack', emoji: '🎒', defaultSpot: 'bedroom-on-desk' },
  { id: 'duck',     name: 'rubber duck',     emoji: '🦆', defaultSpot: 'bathroom-in-tub' },
  { id: 'bear',     name: 'teddy bear',      emoji: '🧸', defaultSpot: 'bedroom-on-bed' },
  { id: 'apple',    name: 'red apple',       emoji: '🍎', defaultSpot: 'kitchen-on-table' },
  { id: 'robot',    name: 'toy robot',       emoji: '🤖', defaultSpot: 'bedroom-in-toybox' },
  { id: 'book',     name: 'storybook',       emoji: '📖', defaultSpot: 'living-on-table' },
  { id: 'clock',    name: 'alarm clock',     emoji: '⏰', defaultSpot: 'bedroom-on-nightstand' },
  { id: 'mug',      name: 'cocoa mug',       emoji: '☕', defaultSpot: 'kitchen-on-counter' },
  { id: 'gift',     name: 'gift box',        emoji: '🎁', defaultSpot: 'living-in-box' }
];

// 34 Aligned 3D Anchor Spots across 1st & 2nd Floors
const SPOTS_DEF = [
  // 1F Living Room (x: -7.5..-2.5, y: 0)
  { id: 'living-on-sofa',        room: 'living',   floor: 1, prep: 'on',          landmark: 'the sofa',                      pos: [-5.2, 0.72, -1.65] },
  { id: 'living-behind-sofa',    room: 'living',   floor: 1, prep: 'behind',      landmark: 'the sofa',                      pos: [-5.2, 0.04, -2.75] },
  { id: 'living-between-sofa',   room: 'living',   floor: 1, prep: 'between',     landmark: 'the sofa and the plant',        pos: [-3.45, 0.04, -1.65] },
  { id: 'living-next-plant',     room: 'living',   floor: 1, prep: 'next to',     landmark: 'the plant',                     pos: [-3.05, 0.04, -0.75] },
  { id: 'living-on-table',       room: 'living',   floor: 1, prep: 'on',          landmark: 'the coffee table',              pos: [-5.1, 0.68, 0.45] },
  { id: 'living-under-table',    room: 'living',   floor: 1, prep: 'under',       landmark: 'the coffee table',              pos: [-5.1, 0.04, 0.45] },
  { id: 'living-in-box',         room: 'living',   floor: 1, prep: 'in',          landmark: 'the cardboard box',             pos: [-6.7, 0.12, 1.55] },
  { id: 'living-front-tv',       room: 'living',   floor: 1, prep: 'in front of', landmark: 'the TV',                        pos: [-6.0, 0.04, 2.05] },
  { id: 'living-behind-tv',      room: 'living',   floor: 1, prep: 'behind',      landmark: 'the TV',                        pos: [-7.05, 0.04, -0.1] },

  // 1F Entry Hallway & Staircase (x: -2.5..2.5, y: 0)
  { id: 'hallway-front-stairs',  room: 'hallway',  floor: 1, prep: 'in front of', landmark: 'the stairs',                    pos: [0.85, 0.04, 2.35] },
  { id: 'hallway-on-stairs',     room: 'hallway',  floor: 1, prep: 'on',          landmark: 'the stairs',                    pos: [0.85, 1.48, 0.35] },

  // 1F Kitchen & Dining (x: 2.5..7.5, y: 0)
  { id: 'kitchen-in-fridge',     room: 'kitchen',  floor: 1, prep: 'in',          landmark: 'the fridge',                    pos: [3.4, 0.92, -2.15] },
  { id: 'kitchen-front-fridge',  room: 'kitchen',  floor: 1, prep: 'in front of', landmark: 'the fridge',                    pos: [3.4, 0.04, -0.85] },
  { id: 'kitchen-next-fridge',   room: 'kitchen',  floor: 1, prep: 'next to',     landmark: 'the fridge',                    pos: [4.45, 0.04, -1.95] },
  { id: 'kitchen-in-sink',       room: 'kitchen',  floor: 1, prep: 'in',          landmark: 'the kitchen sink',              pos: [5.35, 0.88, -2.25] },
  { id: 'kitchen-on-counter',    room: 'kitchen',  floor: 1, prep: 'on',          landmark: 'the kitchen counter',           pos: [6.45, 1.02, -2.25] },
  { id: 'kitchen-above-stove',   room: 'kitchen',  floor: 1, prep: 'above',       landmark: 'the stove',                     pos: [6.45, 2.28, -2.55] },
  { id: 'kitchen-on-table',      room: 'kitchen',  floor: 1, prep: 'on',          landmark: 'the dining table',              pos: [5.1, 0.98, 1.05] },
  { id: 'kitchen-under-table',   room: 'kitchen',  floor: 1, prep: 'under',       landmark: 'the dining table',              pos: [5.1, 0.04, 1.05] },

  // 2F Bathroom (Upstairs Left, x: -7.5..-2.5, y: 3.6)
  { id: 'bathroom-in-tub',       room: 'bathroom', floor: 2, prep: 'in',          landmark: 'the bathtub',                   pos: [-5.9, FLOOR2_Y + 0.46, -1.75] },
  { id: 'bathroom-above-tub',    room: 'bathroom', floor: 2, prep: 'above',       landmark: 'the bathtub',                   pos: [-5.9, FLOOR2_Y + 2.15, -2.65] },
  { id: 'bathroom-next-tub',     room: 'bathroom', floor: 2, prep: 'next to',     landmark: 'the bathtub',                   pos: [-5.9, FLOOR2_Y + 0.04, -0.35] },
  { id: 'bathroom-between-tb',   room: 'bathroom', floor: 2, prep: 'between',     landmark: 'the toilet and the bathtub',    pos: [-4.15, FLOOR2_Y + 0.04, -1.75] },
  { id: 'bathroom-on-mat',       room: 'bathroom', floor: 2, prep: 'on',          landmark: 'the bath mat',                  pos: [-4.9, FLOOR2_Y + 0.08, 0.85] },
  { id: 'bathroom-under-sink',   room: 'bathroom', floor: 2, prep: 'under',       landmark: 'the bathroom sink',             pos: [-3.15, FLOOR2_Y + 0.04, 0.55] },
  { id: 'bathroom-front-mirror', room: 'bathroom', floor: 2, prep: 'in front of', landmark: 'the bathroom mirror',           pos: [-3.25, FLOOR2_Y + 0.98, 0.55] },

  // 2F Bedroom (Upstairs Right, x: 2.5..7.5, y: 3.6)
  { id: 'bedroom-on-bed',        room: 'bedroom',  floor: 2, prep: 'on',          landmark: 'the bed',                       pos: [3.9, FLOOR2_Y + 0.88, -1.15] },
  { id: 'bedroom-under-bed',     room: 'bedroom',  floor: 2, prep: 'under',       landmark: 'the bed',                       pos: [3.9, FLOOR2_Y + 0.04, -0.05] },
  { id: 'bedroom-above-bed',     room: 'bedroom',  floor: 2, prep: 'above',       landmark: 'the bed',                       pos: [3.9, FLOOR2_Y + 2.15, -2.65] },
  { id: 'bedroom-on-nightstand', room: 'bedroom',  floor: 2, prep: 'on',          landmark: 'the nightstand',                pos: [2.95, FLOOR2_Y + 0.74, -2.25] },
  { id: 'bedroom-between-bd',    room: 'bedroom',  floor: 2, prep: 'between',     landmark: 'the bed and the desk',          pos: [5.2, FLOOR2_Y + 0.04, -1.35] },
  { id: 'bedroom-on-desk',       room: 'bedroom',  floor: 2, prep: 'on',          landmark: 'the study desk',                pos: [6.4, FLOOR2_Y + 0.96, -1.65] },
  { id: 'bedroom-under-desk',    room: 'bedroom',  floor: 2, prep: 'under',       landmark: 'the study desk',                pos: [6.4, FLOOR2_Y + 0.04, -1.55] },
  { id: 'bedroom-behind-chair',  room: 'bedroom',  floor: 2, prep: 'behind',      landmark: 'the desk chair',                pos: [6.4, FLOOR2_Y + 0.04, 0.45] },
  { id: 'bedroom-in-toybox',     room: 'bedroom',  floor: 2, prep: 'in',          landmark: 'the toy box',                   pos: [3.35, FLOOR2_Y + 0.08, 1.85] },
  { id: 'bedroom-next-wardrobe', room: 'bedroom',  floor: 2, prep: 'next to',     landmark: 'the wardrobe',                  pos: [5.65, FLOOR2_Y + 0.04, 1.85] }
];

// Explorer Navigation Graph (waypoints + contextual actions)
const NAV_NODES = {
  hallway:  { pos: [-0.8, 0.04, 1.35],              label: '1st Floor · Hallway',  phrase: 'You are downstairs in the hallway.',
    actions: [
      { target: 'living',   text: '← Go left to Living Room', key: 'left',  say: 'Going left into the living room.' },
      { target: 'landing',  text: '↑ Go upstairs',            key: 'up',    say: 'Going upstairs to the second floor.' },
      { target: 'kitchen',  text: '→ Go right to Kitchen',    key: 'right', say: 'Going right into the kitchen.' }
    ]
  },
  living:   { pos: [-4.2, 0.04, 1.65],              label: '1st Floor · Living Room (Left)', phrase: 'You are downstairs in the living room (on the left).',
    actions: [
      { target: 'hallway',  text: '→ Go back to Hallway',     key: 'right', say: 'Going back to the hallway.' },
      { target: 'landing',  text: '↗ Go upstairs',            key: 'up',    say: 'Walking to the stairs and going upstairs.' }
    ]
  },
  kitchen:  { pos: [3.7, 0.04, 1.65],               label: '1st Floor · Kitchen (Right)', phrase: 'You are downstairs in the kitchen (on the right).',
    actions: [
      { target: 'hallway',  text: '← Go back to Hallway',     key: 'left',  say: 'Going back to the hallway.' },
      { target: 'landing',  text: '↖ Go upstairs',            key: 'up',    say: 'Walking to the stairs and going upstairs.' }
    ]
  },
  landing:  { pos: [-0.8, FLOOR2_Y + 0.04, 1.15],   label: '2nd Floor · Landing',  phrase: 'You are upstairs on the second-floor landing.',
    actions: [
      { target: 'bathroom', text: '← Go left to Bathroom',    key: 'left',  say: 'Turning left into the bathroom.' },
      { target: 'hallway',  text: '↓ Go downstairs',          key: 'down',  say: 'Going downstairs to the first floor.' },
      { target: 'bedroom',  text: '→ Go right to Bedroom',    key: 'right', say: 'Turning right into the bedroom.' }
    ]
  },
  bathroom: { pos: [-4.2, FLOOR2_Y + 0.04, 1.65],   label: '2nd Floor · Bathroom (Left)', phrase: 'You are upstairs in the bathroom (on the left).',
    actions: [
      { target: 'landing',  text: '→ Go out to Landing',      key: 'right', say: 'Going out to the upstairs landing.' },
      { target: 'hallway',  text: '↓ Go downstairs',          key: 'down',  say: 'Going downstairs to the first floor.' }
    ]
  },
  bedroom:  { pos: [4.2, FLOOR2_Y + 0.04, 1.45],    label: '2nd Floor · Bedroom (Right)', phrase: 'You are upstairs in the bedroom (on the right).',
    actions: [
      { target: 'landing',  text: '← Go out to Landing',      key: 'left',  say: 'Going out to the upstairs landing.' },
      { target: 'hallway',  text: '↓ Go downstairs',          key: 'down',  say: 'Going downstairs to the first floor.' }
    ]
  }
};

// Staircase step-by-step path points
const STAIR_PATH_UP = [
  new THREE.Vector3(0.85, 0.04, 2.05),
  new THREE.Vector3(0.85, 0.9, 1.15),
  new THREE.Vector3(0.85, 1.8, 0.15),
  new THREE.Vector3(0.85, 2.7, -0.85),
  new THREE.Vector3(0.85, FLOOR2_Y + 0.04, -1.75),
  new THREE.Vector3(-0.8, FLOOR2_Y + 0.04, -1.35)
];

// ==================== STATE & PERSISTENCE ====================
const defaultState = () => ({
  sfx: true,
  showLabels: true,
  hideSentence: false,
  mode: 'explore', // explore | place | quiz | navigate
  cameraMode: 'dollhouse', // dollhouse | walk
  floorFilter: 'all', // all | 1 | 2
  activeRoom: 'all',
  selectedItemId: 'cat',
  explorerNode: 'hallway',
  fridgeOpen: false,
  wardrobeOpen: false,
  toyBoxOpen: true,
  enabledPreps: [...ALL_PREPOSITIONS],
  enabledRooms: ['living', 'kitchen', 'bathroom', 'bedroom'],
  itemPositions: Object.fromEntries(ITEMS_DEF.map(i => [i.id, i.defaultSpot])),
  placeScore: 0, placeStreak: 0, placeListenOnly: false,
  quizScore: 0,  quizStreak: 0,  quizHideChoices: false,
  navScore: 0,   navStreak: 0
});

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return { ...defaultState(), ...JSON.parse(raw) };
  } catch {
    return defaultState();
  }
}

let state = loadState();
function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

let currentMission = null;
let currentQuiz = null;
let currentNavMission = null;

// ==================== WEB AUDIO SFX & TTS ====================
let audioCtx = null;
function playSfx(type) {
  if (!state.sfx) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain); gain.connect(audioCtx.destination);

    if (type === 'pop') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(700, now + 0.07);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now); osc.stop(now + 0.09);
    } else if (type === 'move') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(580, now + 0.14);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now); osc.stop(now + 0.16);
    } else if (type === 'step') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.05);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.start(now); osc.stop(now + 0.06);
    } else if (type === 'success') {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, now + i * 0.065);
        g.gain.setValueAtTime(0.13, now + i * 0.065);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.22);
        o.connect(g); g.connect(audioCtx.destination);
        o.start(now + i * 0.065); o.stop(now + i * 0.065 + 0.23);
      });
    } else if (type === 'error') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.linearRampToValueAtTime(145, now + 0.18);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now); osc.stop(now + 0.2);
    }
  } catch {}
}

function speakText(text) {
  if (!('speechSynthesis' in window) || !text) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.rate = 0.94;
  window.speechSynthesis.speak(u);
}

// ==================== THREE.JS SCENE & LIGHTING ====================
const stageEl = document.getElementById('stage-3d');
const tooltipEl = document.getElementById('canvas-tooltip');
const roomLabelsLayer = document.getElementById('room-labels-layer');

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xe8eef6, 40, 98);

const camera = new THREE.PerspectiveCamera(40, stageEl.clientWidth / stageEl.clientHeight, 0.1, 190);
camera.position.set(0, 21, 33);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.setSize(stageEl.clientWidth, stageEl.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
stageEl.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
controls.maxPolarAngle = Math.PI / 2.06;
controls.minDistance = 4.2;
controls.maxDistance = 36;
controls.target.set(...ROOM_META.all.target);

// Warm Balanced Lighting
const hemiLight = new THREE.HemisphereLight(0xfffdf7, 0xb9c7d6, 0.8);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff4e2, 2.0);
sunLight.position.set(13, 21, 15);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 4;
sunLight.shadow.camera.far = 62;
const sd = 11;
sunLight.shadow.camera.left = -sd; sunLight.shadow.camera.right = sd;
sunLight.shadow.camera.top = sd;   sunLight.shadow.camera.bottom = -sd;
sunLight.shadow.bias = -0.0006;
sunLight.shadow.normalBias = 0.03;
scene.add(sunLight);

const fillLight = new THREE.DirectionalLight(0xdcecff, 0.45);
fillLight.position.set(-14, 10, 9);
scene.add(fillLight);

// Soft bounce from the ground so undersides are not pitch black
const bounceLight = new THREE.DirectionalLight(0xffe8c4, 0.22);
bounceLight.position.set(0, -8, 5);
scene.add(bounceLight);

// Subtle warm interior point lights
const livingLampLight = new THREE.PointLight(0xffcf7a, 7.5, 8.5, 2);
livingLampLight.position.set(-7.0, 2.15, -2.1);
scene.add(livingLampLight);

const bedroomLampLight = new THREE.PointLight(0xffe1a3, 5.5, 6.5, 2);
bedroomLampLight.position.set(2.95, FLOOR2_Y + 1.1, -2.25);
scene.add(bedroomLampLight);

const kitchenLight = new THREE.PointLight(0xfff0c8, 6.5, 8.5, 2);
kitchenLight.position.set(5.4, 2.9, 0.7);
scene.add(kitchenLight);

// ==================== MATERIALS, TEXTURES & GEOMETRY HELPERS ====================
const tokenCache = new Map();
const getToken = (n) => {
  if (!tokenCache.has(n)) {
    tokenCache.set(n, getComputedStyle(document.documentElement).getPropertyValue(n).trim());
  }
  return tokenCache.get(n);
};
const themeMats = { pink: [], orange: [], green: [], blue: [], outlines: [] };

function stdMat(color, opts = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: opts.roughness ?? 0.58,
    metalness: opts.metalness ?? 0.06,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    map: opts.map ?? null,
    emissive: new THREE.Color(opts.emissive ?? 0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    flatShading: opts.flatShading ?? false
  });
  if (opts.themeKey) themeMats[opts.themeKey].push(m);
  return m;
}

function addOutline(mesh, geo, opts = {}) {
  const lineMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(getToken('--line') || '#1e293b'),
    transparent: true,
    opacity: opts.outlineOpacity ?? 0.4
  });
  themeMats.outlines.push(lineMat);
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, opts.outlineAngle ?? 30), lineMat));
}

function makeBox(w, h, d, color, opts = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, stdMat(color, opts));
  mesh.castShadow = opts.castShadow ?? true;
  mesh.receiveShadow = opts.receiveShadow ?? true;
  if (opts.outline !== false) addOutline(mesh, geo, opts);
  return mesh;
}

function makeRoundBox(w, h, d, r, color, opts = {}) {
  const radius = Math.max(0.008, Math.min(r, Math.min(w, h, d) / 2 - 0.006));
  const geo = new RoundedBoxGeometry(w, h, d, opts.segments ?? 2, radius);
  const mesh = new THREE.Mesh(geo, stdMat(color, opts));
  mesh.castShadow = opts.castShadow ?? true;
  mesh.receiveShadow = opts.receiveShadow ?? true;
  if (opts.outline) addOutline(mesh, geo, { ...opts, outlineAngle: 55 });
  return mesh;
}

function makeCyl(rt, rb, h, segs, color, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), stdMat(color, opts));
  mesh.castShadow = opts.castShadow ?? true;
  mesh.receiveShadow = opts.receiveShadow ?? true;
  return mesh;
}

function makeSphere(r, color, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), stdMat(color, opts));
  mesh.castShadow = opts.castShadow ?? true;
  mesh.receiveShadow = opts.receiveShadow ?? true;
  return mesh;
}

function makeCone(r, h, segs, color, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, segs), stdMat(color, opts));
  mesh.castShadow = opts.castShadow ?? true;
  mesh.receiveShadow = opts.receiveShadow ?? true;
  return mesh;
}

// ---------- Procedural canvas textures (no external assets) ----------
let textureSeed = 9241;
function rand() {
  textureSeed = (textureSeed * 16807) % 2147483647;
  return textureSeed / 2147483647;
}

function makeCanvasTexture(size, draw, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function paintWood(ctx, s, base, grainDark, grainLight) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 80; i++) {
    const y = rand() * s;
    ctx.globalAlpha = 0.05 + rand() * 0.12;
    ctx.strokeStyle = rand() > 0.5 ? grainDark : grainLight;
    ctx.lineWidth = 0.5 + rand() * 2.4;
    ctx.beginPath();
    ctx.moveTo(-6, y);
    for (let x = 0; x <= s + 8; x += 12) {
      ctx.lineTo(x, y + Math.sin(x * 0.04 + i * 1.7) * 2.4 + Math.sin(x * 0.12 + i) * 1.1);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = grainDark;
  ctx.lineWidth = 2.5;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(0, (i * s) / 4);
    ctx.lineTo(s, (i * s) / 4);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

const texFloorWood = makeCanvasTexture(256, (ctx, s) => paintWood(ctx, s, '#e8c58f', '#a9762f', '#f7e2b8'), 3, 4);
const texFloorWoodWarm = makeCanvasTexture(256, (ctx, s) => paintWood(ctx, s, '#f2d7a4', '#b98237', '#fff0cf'), 3, 4);
const texWoodTable = makeCanvasTexture(256, (ctx, s) => paintWood(ctx, s, '#c97a33', '#8a4b16', '#e5a05a'), 2, 2);
const texTile = makeCanvasTexture(256, (ctx, s) => {
  ctx.fillStyle = '#eef7fb';
  ctx.fillRect(0, 0, s, s);
  const n = 4, cell = s / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      ctx.fillStyle = `rgba(${190 + Math.floor(rand() * 25)}, ${218 + Math.floor(rand() * 22)}, 238, ${0.25 + rand() * 0.25})`;
      ctx.fillRect(x * cell + 2, y * cell + 2, cell - 4, cell - 4);
      ctx.strokeStyle = 'rgba(120, 150, 170, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2);
    }
  }
}, 3, 4);
const texCarpet = makeCanvasTexture(128, (ctx, s) => {
  ctx.fillStyle = '#e5e0f5';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(120, 110, 170, ${0.04 + rand() * 0.12})`;
    ctx.fillRect(rand() * s, rand() * s, 1.5, 1.5);
  }
}, 2, 2);
const texBrick = makeCanvasTexture(256, (ctx, s) => {
  ctx.fillStyle = '#e7d5c5';
  ctx.fillRect(0, 0, s, s);
  const rows = 8, bw = s / 4, bh = s / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw / 2);
    for (let c = -1; c < 5; c++) {
      const x = c * bw + offset, y = r * bh;
      ctx.fillStyle = `rgb(${150 + Math.floor(rand() * 35)}, ${82 + Math.floor(rand() * 25)}, ${64 + Math.floor(rand() * 18)})`;
      ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x + 2, y + 2, bw - 4, 2);
    }
  }
}, 2, 2);
const texGrass = makeCanvasTexture(256, (ctx, s) => {
  ctx.fillStyle = '#7cc46b';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 4200; i++) {
    const x = rand() * s, y = rand() * s;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(56, 130, 58, 0.35)' : 'rgba(180, 226, 140, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 2, y - 2 - rand() * 3);
    ctx.stroke();
  }
}, 16, 16);
const texRoof = makeCanvasTexture(256, (ctx, s) => {
  ctx.fillStyle = '#c0533f';
  ctx.fillRect(0, 0, s, s);
  const rows = 8, cols = 6, tw = s / cols, th = s / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (tw / 2);
    for (let c = -1; c < cols + 1; c++) {
      const x = c * tw + offset, y = r * th;
      ctx.fillStyle = `rgb(${168 + Math.floor(rand() * 34)}, ${66 + Math.floor(rand() * 22)}, ${48 + Math.floor(rand() * 18)})`;
      ctx.fillRect(x + 1, y + 1, tw - 2, th - 1);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(x + 1, y + th - 3, tw - 2, 2);
    }
  }
}, 6, 3);
const texRug = makeCanvasTexture(256, (ctx, s) => {
  ctx.fillStyle = '#ff9f43';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = '#ffd8a8';
  ctx.lineWidth = 12;
  ctx.strokeRect(18, 18, s - 36, s - 36);
  ctx.strokeStyle = '#e8590c';
  ctx.lineWidth = 4;
  ctx.strokeRect(34, 34, s - 68, s - 68);
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.35)' : 'rgba(232,89,12,0.35)';
    ctx.beginPath();
    ctx.arc(60 + rand() * (s - 120), 60 + rand() * (s - 120), 3 + rand() * 5, 0, Math.PI * 2);
    ctx.fill();
  }
});

// ---------- Soft glow + smoke sprites & particle emitters ----------
const texGlow = makeCanvasTexture(64, (ctx, s) => {
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
});
const texSmoke = makeCanvasTexture(64, (ctx, s) => {
  for (let i = 0; i < 9; i++) {
    const r = s * (0.16 + rand() * 0.2);
    const x = s / 2 + (rand() - 0.5) * s * 0.4;
    const y = s / 2 + (rand() - 0.5) * s * 0.4;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.5)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
});

function makeGlowSprite(color, size, opacity = 0.7, texture = texGlow) {
  const mat = new THREE.SpriteMaterial({
    map: texture,
    color: new THREE.Color(color),
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(size, size, 1);
  return sprite;
}

// Frame-rate independent damping (smooth, spring-like follow)
const damp = (current, target, lambda, dt) => current + (target - current) * (1 - Math.exp(-lambda * dt));

const particleEmitters = [];
function createEmitter({
  parent = scene, origin = [0, 0, 0], count = 8, color = '#ffffff', size = 0.16,
  rise = 0.9, spread = 0.07, life = 2.2, opacity = 0.4, drift = [0.08, 0, 0],
  texture = texSmoke, isActive = null
}) {
  const group = new THREE.Group();
  group.position.set(origin[0], origin[1], origin[2]);
  parent.add(group);
  const particles = [];
  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({
      map: texture,
      color: new THREE.Color(color),
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(mat);
    group.add(sprite);
    particles.push({
      sprite,
      t: rand() * life,
      ox: (rand() - 0.5) * spread,
      oz: (rand() - 0.5) * spread,
      spin: (rand() - 0.5) * 0.6
    });
  }
  const emitter = {
    group,
    update(dt) {
      const active = isActive ? isActive() : true;
      group.visible = active;
      if (!active) return;
      for (const p of particles) {
        p.t += dt;
        if (p.t > life) p.t -= life;
        const k = p.t / life;
        p.sprite.position.set(p.ox + drift[0] * p.t, rise * k, p.oz + drift[2] * p.t);
        const sc = size * (0.4 + k * 1.6);
        p.sprite.scale.set(sc, sc, 1);
        p.sprite.material.opacity = opacity * Math.sin(Math.PI * Math.min(1, k * 1.08));
        p.sprite.material.rotation = p.spin * p.t;
      }
    }
  };
  particleEmitters.push(emitter);
  return emitter;
}

// ==================== 2-STORY CUTAWAY DOLLHOUSE ====================
const floor1Group = new THREE.Group();
const floor2Group = new THREE.Group();
const roofGroup = new THREE.Group();
scene.add(floor1Group, floor2Group, roofGroup);

const clickableFurniture = [];
function tagFurniture(obj, label, roomKey, tip, extra = {}) {
  obj.traverse(c => {
    if (c.isMesh) {
      c.userData.furniture = { label, roomKey, tip, ...extra };
      clickableFurniture.push(c);
    }
  });
}

// ==================== EXTERIOR WORLD: SKY, LAWN & GARDEN ====================
const worldGroup = new THREE.Group();
scene.add(worldGroup);

// Sky dome (gradient colours are synced to the active theme)
const skyUniforms = {
  topColor: { value: new THREE.Color('#8fc6ff') },
  bottomColor: { value: new THREE.Color('#f7f3e8') }
};
const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(100, 24, 16),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: `varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }`,
    fragmentShader: `uniform vec3 topColor; uniform vec3 bottomColor; varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition + vec3(0.0, 18.0, 0.0)).y;
        float k = pow(clamp(h, 0.0, 1.0), 0.85);
        gl_FragColor = vec4(mix(bottomColor, topColor, k), 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false
  })
);
skyDome.frustumCulled = false;
worldGroup.add(skyDome);

// Sun halo sits in the same direction as the key light
const sunSprite = makeGlowSprite('#fff3cf', 30, 0.5);
sunSprite.position.set(30, 42, 34);
worldGroup.add(sunSprite);

// Big soft lawn
const lawn = makeBox(200, 0.12, 200, '#ffffff', { map: texGrass, castShadow: false, receiveShadow: true, outline: false });
lawn.position.set(0, -0.3, 0);
worldGroup.add(lawn);

// House foundation plinth
const ground = makeBox(16.6, 0.36, 8.6, '#ffffff', { map: texBrick, castShadow: false, outline: false });
ground.position.set(0, -0.2, 0.5);
floor1Group.add(ground);

// Raised front terrace strip + stepping stones down to the garden gate
const grass = makeBox(16.2, 0.08, 1.9, '#ffffff', { map: texGrass, castShadow: false, outline: false });
grass.position.set(0, 0.02, 3.85);
floor1Group.add(grass);

const terraceStep = makeBox(2.0, 0.18, 0.5, '#dfe6ee', { castShadow: false, outline: false });
terraceStep.position.set(0, -0.11, 4.95);
worldGroup.add(terraceStep);

for (let i = 0; i < 4; i++) {
  const stone = makeCyl(0.34, 0.38, 0.07, 9, '#e6edf5', { castShadow: false, outline: false });
  stone.position.set(Math.sin(i * 1.4) * 0.3, -0.19, 5.4 + i * 0.66);
  stone.rotation.y = i * 0.5;
  worldGroup.add(stone);
}

// ---------- Garden trees, bushes & flowers ----------
const swayObjects = [];

function addTree(x, z, scale = 1, foliageColor = '#3f9b46') {
  const tree = new THREE.Group();
  const trunk = makeCyl(0.18 * scale, 0.28 * scale, 2.1 * scale, 8, '#8a5a32');
  trunk.position.y = 1.05 * scale;
  tree.add(trunk);
  const canopy = new THREE.Group();
  canopy.position.y = 2.1 * scale;
  [[0, 0.55, 0, 1.0], [-0.5, 0.1, 0.16, 0.78], [0.52, 0.16, -0.1, 0.72], [0.05, 0.02, -0.5, 0.66]].forEach(([cx, cy, cz, r], i) => {
    const leaf = makeSphere(0.72 * r * scale, i % 2 ? foliageColor : '#59b45c');
    leaf.position.set(cx * scale, cy * scale, cz * scale);
    leaf.scale.set(1.05, 0.9, 1.05);
    canopy.add(leaf);
  });
  tree.add(canopy);
  tree.position.set(x, -0.24, z);
  worldGroup.add(tree);
  swayObjects.push({ obj: canopy, amp: 0.018, speed: 0.7 + rand() * 0.35, phase: rand() * 6.28, baseRot: 0 });
  return tree;
}

addTree(-9.6, 1.8, 1.05);
addTree(9.8, -0.6, 0.9, '#2f8f57');
addTree(-10.4, -3.4, 0.75, '#4aa24f');

// Birdhouse on the nearest tree
const birdhouse = new THREE.Group();
const bhBody = makeBox(0.46, 0.5, 0.42, '#ffd8a8');
const bhRoof = makeCone(0.4, 0.34, 4, '#c0533f');
bhRoof.position.y = 0.4;
bhRoof.rotation.y = Math.PI / 4;
const bhHole = makeCyl(0.08, 0.08, 0.44, 10, '#4a2c16', { outline: false });
bhHole.rotation.x = Math.PI / 2;
bhHole.position.set(0, 0.04, 0.02);
birdhouse.add(bhBody, bhRoof, bhHole);
birdhouse.position.set(-9.1, 1.85, 1.6);
worldGroup.add(birdhouse);

function addBush(x, z, s = 1) {
  const bush = new THREE.Group();
  [[0, 0.34, 0, 0.52], [-0.36, 0.2, 0.1, 0.4], [0.34, 0.22, -0.06, 0.42]].forEach(([bx, by, bz, br], i) => {
    const leaf = makeSphere(br * s, i === 1 ? '#4caf50' : '#61c261');
    leaf.position.set(bx * s, by * s, bz * s);
    leaf.scale.set(1.1, 0.9, 1.1);
    bush.add(leaf);
  });
  bush.position.set(x, -0.24, z);
  worldGroup.add(bush);
  swayObjects.push({ obj: bush, amp: 0.012, speed: 0.9 + rand() * 0.4, phase: rand() * 6.28, baseRot: 0 });
}

addBush(-7.4, 5.7, 1.1);
addBush(-5.6, 6.0, 0.85);
addBush(6.1, 5.9, 1.0);
addBush(8.0, 5.4, 0.9);

const flowerColors = ['#ff6b9d', '#ffd43b', '#ff922b', '#e599f7', '#ff6b9d', '#74c0fc'];
const flowerBed = [[-6.6, 5.2], [-6.0, 5.55], [-3.4, 5.9], [3.6, 5.8], [6.6, 5.1], [7.3, 5.6]];
flowerBed.forEach(([fx, fz], i) => {
  const flower = new THREE.Group();
  const stem = makeCyl(0.02, 0.025, 0.5, 5, '#4d8b3c', { outline: false });
  stem.position.y = 0.25;
  const bloom = makeSphere(0.11, flowerColors[i % flowerColors.length], { outline: false });
  bloom.scale.set(1.2, 0.7, 1.2);
  bloom.position.y = 0.52;
  const centre = makeSphere(0.04, '#fff3bf', { outline: false });
  centre.position.y = 0.56;
  flower.add(stem, bloom, centre);
  flower.position.set(fx, -0.24, fz);
  worldGroup.add(flower);
  swayObjects.push({ obj: flower, amp: 0.06, speed: 1.4 + rand() * 0.5, phase: rand() * 6.28, baseRot: 0 });
});

// ---------- Picket fence & gate ----------
const fence = new THREE.Group();
const fenceMatColor = '#fffdf8';
for (let x = -10; x <= 10.01; x += 1.25) {
  if (Math.abs(x) < 1.5) continue;
  const post = makeBox(0.16, 1.05, 0.16, fenceMatColor, { outlineOpacity: 0.3 });
  post.position.set(x, 0.52, 0);
  fence.add(post);
  const cap = makeCone(0.14, 0.18, 4, fenceMatColor, { outline: false });
  cap.position.set(x, 1.12, 0);
  cap.rotation.y = Math.PI / 4;
  fence.add(cap);
}
[-1.4, 1.4].forEach(gx => {
  const gatePost = makeBox(0.24, 1.3, 0.24, fenceMatColor);
  gatePost.position.set(gx, 0.65, 0);
  fence.add(gatePost);
  const gateCap = makeSphere(0.16, '#ffd43b');
  gateCap.position.set(gx, 1.36, 0);
  fence.add(gateCap);
});
[0.34, 0.8].forEach(railY => {
  [-5.7, 5.7].forEach(railX => {
    const rail = makeBox(8.6, 0.1, 0.08, fenceMatColor, { outlineOpacity: 0.3 });
    rail.position.set(railX, railY, 0);
    fence.add(rail);
  });
});
// Two open gate leaves
[-1, 1].forEach(side => {
  const gateLeaf = new THREE.Group();
  const leaf = makeBox(1.3, 0.82, 0.09, '#f8f0df', { outlineOpacity: 0.3 });
  leaf.position.x = 0.65;
  const brace = makeBox(1.3, 0.09, 0.1, '#e8dcc4', { outline: false });
  brace.position.set(0.65, 0.24, 0.02);
  gateLeaf.add(leaf, brace);
  gateLeaf.position.set(side * 1.4, 0.52, 0);
  gateLeaf.rotation.y = side * 0.85;
  fence.add(gateLeaf);
});
fence.position.set(0, -0.24, 6.6);
worldGroup.add(fence);

// Mailbox beside the path
const mailbox = new THREE.Group();
const mbPost = makeCyl(0.07, 0.08, 1.05, 8, '#8a5a32');
mbPost.position.y = 0.52;
const mbBox = makeRoundBox(0.5, 0.36, 0.34, 0.1, '#4dabf7', { themeKey: 'blue' });
mbBox.position.y = 1.12;
const mbFlag = makeBox(0.04, 0.3, 0.16, '#ffd43b', { outline: false });
mbFlag.position.set(0.2, 1.3, 0.1);
mailbox.add(mbPost, mbBox, mbFlag);
mailbox.position.set(1.9, -0.24, 6.1);
worldGroup.add(mailbox);

// Garden lamp with a warm glow
const gardenLamp = new THREE.Group();
const glBase = makeCyl(0.16, 0.2, 0.12, 10, '#334155');
const glPole = makeCyl(0.05, 0.06, 2.1, 8, '#334155');
glPole.position.y = 1.05;
const glHead = makeCyl(0.16, 0.22, 0.32, 8, '#fef3c7', { emissive: '#ffe9a8', emissiveIntensity: 0.9 });
glHead.position.y = 2.2;
const glGlow = makeGlowSprite('#ffdf8a', 2.6, 0.55);
glGlow.position.y = 2.2;
gardenLamp.add(glBase, glPole, glHead, glGlow);
gardenLamp.position.set(-2.6, -0.24, 6.1);
worldGroup.add(gardenLamp);

// ---------- Drifting clouds & birds ----------
const cloudSprites = [];
for (let i = 0; i < 7; i++) {
  const cloud = new THREE.Group();
  const puffs = 3 + Math.floor(rand() * 3);
  for (let p = 0; p < puffs; p++) {
    const puff = makeGlowSprite('#ffffff', 5 + rand() * 5, 0.5, texSmoke);
    puff.position.set((p - puffs / 2) * 2.1 + rand(), rand() * 1.4, (rand() - 0.5) * 2);
    cloud.add(puff);
  }
  cloud.position.set(-38 + rand() * 76, 15 + rand() * 7, -30 + rand() * 30);
  cloud.userData.speed = 0.18 + rand() * 0.22;
  worldGroup.add(cloud);
  cloudSprites.push(cloud);
}

const birds = [];
for (let i = 0; i < 3; i++) {
  const bird = new THREE.Group();
  const body = makeSphere(0.11, '#334155', { outline: false });
  const wingL = makeBox(0.34, 0.03, 0.14, '#475569', { outline: false });
  const wingR = makeBox(0.34, 0.03, 0.14, '#475569', { outline: false });
  wingL.position.x = -0.2;
  wingR.position.x = 0.2;
  bird.add(body, wingL, wingR);
  bird.userData = {
    wingL, wingR,
    radius: 13 + i * 3.5,
    height: 12.5 + i * 1.8,
    speed: 0.16 + i * 0.04,
    phase: i * 2.1
  };
  worldGroup.add(bird);
  birds.push(bird);
}

// Butterfly pair near the flower bed
const butterflies = [];
for (let i = 0; i < 2; i++) {
  const butterfly = new THREE.Group();
  const wingA = makeBox(0.16, 0.01, 0.22, '#ffd43b', { outline: false, side: THREE.DoubleSide });
  const wingB = makeBox(0.16, 0.01, 0.22, '#ffa94d', { outline: false, side: THREE.DoubleSide });
  wingA.position.x = -0.09;
  wingB.position.x = 0.09;
  butterfly.add(wingA, wingB);
  butterfly.userData = { wingA, wingB, phase: i * 2.7, cx: i ? 5.2 : -4.6, cz: 5.4 };
  worldGroup.add(butterfly);
  butterflies.push(butterfly);
}

// ---------- Floating dust motes in the sunlit rooms ----------
const dustCount = 90;
const dustPositions = new Float32Array(dustCount * 3);
const dustBase = new Float32Array(dustCount * 3);
for (let i = 0; i < dustCount; i++) {
  const x = -7 + rand() * 14;
  const y = 0.3 + rand() * 6.6;
  const z = -2.8 + rand() * 5.4;
  dustPositions.set([x, y, z], i * 3);
  dustBase.set([x, y, z], i * 3);
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
const dustMotes = new THREE.Points(
  dustGeo,
  new THREE.PointsMaterial({
    color: 0xfff3d6,
    size: 0.05,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    sizeAttenuation: true
  })
);
worldGroup.add(dustMotes);

// ---------- 1ST FLOOR ARCHITECTURE (y = 0) ----------
// 3 Room Floors (real wood planks, warm landing boards, kitchen tiles)
const fLiving = makeBox(5.0, 0.08, 6.2, '#ffffff', { map: texFloorWood, castShadow: false });
fLiving.position.set(-5.0, 0.0, 0);
const fHall = makeBox(5.0, 0.08, 6.2, '#ffffff', { map: texFloorWoodWarm, castShadow: false });
fHall.position.set(0.0, 0.0, 0);
const fKitchen = makeBox(5.0, 0.08, 6.2, '#ffffff', { map: texTile, castShadow: false });
fKitchen.position.set(5.0, 0.0, 0);
floor1Group.add(fLiving, fHall, fKitchen);

// Skirting boards along the back wall
[-5.0, 0, 5.0].forEach(x => {
  const skirt = makeBox(4.9, 0.16, 0.06, '#fbf6ee', { castShadow: false, outline: false });
  skirt.position.set(x, 0.08, -2.99);
  floor1Group.add(skirt);
});

// 1F Back & Side Walls
const wall1Back = makeBox(15.2, 3.6, 0.22, '#fffbeb');
wall1Back.position.set(0, 1.8, -3.12);
const wall1Left = makeBox(0.22, 3.6, 6.2, '#fef3c7');
wall1Left.position.set(-7.52, 1.8, 0);
const wall1Right = makeBox(0.22, 3.6, 6.2, '#f0fdf4');
wall1Right.position.set(7.52, 1.8, 0);
// Interior 1F Dividers with wide open archways at front
const div1L = makeBox(0.18, 3.55, 3.2, '#e2e8f0');
div1L.position.set(-2.5, 1.78, -1.5);
const div1R = makeBox(0.18, 3.55, 3.2, '#e2e8f0');
div1R.position.set(2.5, 1.78, -1.5);
floor1Group.add(wall1Back, wall1Left, wall1Right, div1L, div1R);

// Helper: Framed Window with Curtains, Sill and Glass Glow
const swayCurtains = [];
function addWindow(parent, x, y, z, rotY = 0, curtainColor = '#ff6b9d') {
  const g = new THREE.Group();
  const frame = makeBox(1.85, 1.25, 0.12, '#ffffff');
  const glass = makeBox(1.6, 1.0, 0.14, '#8fd8f7', {
    roughness: 0.08,
    metalness: 0.15,
    emissive: '#bfe9ff',
    emissiveIntensity: 0.35
  });
  const barV = makeBox(0.07, 1.05, 0.16, '#ffffff', { outline: false });
  const barH = makeBox(1.65, 0.07, 0.16, '#ffffff', { outline: false });
  const sill = makeBox(2.05, 0.1, 0.34, '#fffaf0', { outline: false });
  sill.position.set(0, -0.68, 0.12);
  const curtL = makeCyl(0.12, 0.16, 1.35, 8, curtainColor); curtL.position.set(-0.92, -0.05, 0.08);
  const curtR = curtL.clone(); curtR.position.x = 0.92;
  const rod = makeCyl(0.03, 0.03, 2.15, 8, '#64748b'); rod.rotation.z = Math.PI / 2; rod.position.set(0, 0.68, 0.1);
  const sheen = makeBox(1.1, 0.16, 0.02, '#ffffff', {
    outline: false,
    transparent: true,
    opacity: 0.35,
    emissive: '#ffffff',
    emissiveIntensity: 0.5
  });
  sheen.position.set(-0.1, 0.24, 0.09);
  sheen.rotation.z = -0.55;
  g.add(frame, glass, barV, barH, sill, curtL, curtR, rod, sheen);

  // Flower box for ground-floor windows
  if (y < 3.2) {
    const boxPlanter = makeBox(1.5, 0.24, 0.28, '#c27c4b', { outlineOpacity: 0.3 });
    boxPlanter.position.set(0, -0.86, 0.2);
    g.add(boxPlanter);
    ['#ff6b9d', '#ffd43b', '#ff922b', '#e599f7'].forEach((c, i) => {
      const bloom = makeSphere(0.09, c, { outline: false });
      bloom.scale.set(1.15, 0.8, 1.15);
      bloom.position.set(-0.52 + i * 0.35, -0.7, 0.22);
      g.add(bloom);
    });
  }

  g.position.set(x, y, z);
  g.rotation.y = rotY;
  parent.add(g);

  swayCurtains.push({ mesh: curtL, phase: rand() * 6.28, side: -1 });
  swayCurtains.push({ mesh: curtR, phase: rand() * 6.28, side: 1 });
}
addWindow(floor1Group, -5.2, 2.25, -2.98, 0, '#ff6b9d');
addWindow(floor1Group,  5.3, 2.25, -2.98, 0, '#fb923c');

// ---------- 1F LIVING ROOM FURNITURE ----------
// Patterned Rounded Area Rug
const lRug = makeCyl(1.9, 1.9, 0.05, 32, '#ffffff', { map: texRug, castShadow: false, outline: false });
lRug.scale.set(1.15, 1, 0.85);
lRug.position.set(-5.1, 0.05, -0.2);
floor1Group.add(lRug);

// Plush 3-Seater Sofa (rounded cushions + tilted pillows + throw blanket)
const sofa = new THREE.Group();
const sBase = makeRoundBox(2.8, 0.44, 1.15, 0.12, '#ff6b9d', { themeKey: 'pink' }); sBase.position.set(0, 0.34, 0);
const sBack = makeRoundBox(2.8, 0.86, 0.3, 0.12, '#ff6b9d', { themeKey: 'pink' }); sBack.position.set(0, 0.8, -0.46);
const sArmL = makeCyl(0.19, 0.19, 1.15, 14, '#ff6b9d', { themeKey: 'pink' }); sArmL.rotation.x = Math.PI / 2; sArmL.position.set(-1.32, 0.56, 0);
const sArmR = sArmL.clone(); sArmR.position.x = 1.32;
[-0.82, 0, 0.82].forEach(cx => {
  const cush = makeRoundBox(0.82, 0.2, 0.94, 0.07, '#fda4af', { outline: false });
  cush.position.set(cx, 0.6, 0.04);
  sofa.add(cush);
});
const pil1 = makeRoundBox(0.44, 0.38, 0.18, 0.07, '#fef08a'); pil1.position.set(-0.92, 0.86, -0.22); pil1.rotation.z = 0.22;
const pil2 = makeRoundBox(0.44, 0.38, 0.18, 0.07, '#7dd3fc'); pil2.position.set( 0.92, 0.86, -0.22); pil2.rotation.z = -0.22;
const throwBlanket = makeRoundBox(0.52, 0.1, 1.02, 0.045, '#fef3c7');
throwBlanket.position.set(-1.3, 0.7, 0.06);
throwBlanket.rotation.z = 0.06;
[[-1.2, -0.45], [1.2, -0.45], [-1.2, 0.45], [1.2, 0.45]].forEach(([fx, fz]) => {
  const foot = makeCyl(0.06, 0.04, 0.16, 8, '#78350f'); foot.position.set(fx, 0.08, fz); sofa.add(foot);
});
sofa.add(sBase, sBack, sArmL, sArmR, pil1, pil2, throwBlanket);
sofa.position.set(-5.2, 0.04, -1.65);
floor1Group.add(sofa);
tagFurniture(sofa, 'Plush Sofa', 'living', 'Try ON, BEHIND, or BETWEEN the sofa and the plant!');

// Framed abstract wall art above the sofa
const wallArt1 = new THREE.Group();
const wa1Frame = makeBox(1.3, 0.9, 0.09, '#fffaf0');
const wa1Canvas = makeBox(1.1, 0.7, 0.11, '#ffd8a8', { outline: false, emissive: '#ffd8a8', emissiveIntensity: 0.12 });
wa1Canvas.position.z = 0.005;
const wa1ShapeA = makeBox(0.42, 0.42, 0.02, '#ff6b9d', { outline: false, themeKey: 'pink' });
wa1ShapeA.position.set(-0.22, 0.05, 0.07);
wa1ShapeA.rotation.z = 0.4;
const wa1ShapeB = makeCyl(0.2, 0.2, 0.02, 18, '#4dabf7', { themeKey: 'blue', outline: false });
wa1ShapeB.rotation.x = Math.PI / 2;
wa1ShapeB.position.set(0.24, -0.08, 0.07);
wallArt1.add(wa1Frame, wa1Canvas, wa1ShapeA, wa1ShapeB);
wallArt1.position.set(-3.45, 2.2, -2.99);
floor1Group.add(wallArt1);

// Wood-and-Glass Coffee Table (clear space under)
const cTable = new THREE.Group();
const ctFrame = makeRoundBox(1.85, 0.12, 1.05, 0.04, '#ffffff', { map: texWoodTable });
ctFrame.position.y = 0.58;
const ctGlass = makeBox(1.55, 0.1, 0.78, '#c7eefb', { roughness: 0.08, transparent: true, opacity: 0.55, outline: false, emissive: '#bae6fd', emissiveIntensity: 0.15 });
ctGlass.position.y = 0.63;
[[-0.78, -0.4], [0.78, -0.4], [-0.78, 0.4], [0.78, 0.4]].forEach(([lx, lz]) => {
  const leg = makeCyl(0.05, 0.035, 0.56, 8, '#78350f'); leg.position.set(lx, 0.28, lz); cTable.add(leg);
});
cTable.add(ctFrame, ctGlass);
cTable.position.set(-5.1, 0.04, 0.45);
floor1Group.add(cTable);
tagFurniture(cTable, 'Coffee Table', 'living', 'Items can go ON or UNDER the coffee table.');

// Potted Ficus/Monstera Plant (leaves gently sway)
const plant = new THREE.Group();
const pot = makeCyl(0.32, 0.22, 0.48, 12, '#c2410c'); pot.position.y = 0.24;
const soil = makeCyl(0.28, 0.28, 0.05, 10, '#451a03'); soil.position.y = 0.48;
const stem = makeCyl(0.05, 0.07, 0.5, 8, '#15803d'); stem.position.y = 0.72;
const plantLeaves = [];
[[-0.18, 0.98, 0.12, 0.3], [0.2, 1.05, -0.08, 0.32], [0, 1.24, 0.02, 0.28], [-0.05, 0.88, -0.2, 0.24]].forEach(([x, y, z, r], i) => {
  const leaf = makeSphere(r, i % 2 ? '#22c55e' : '#16a34a');
  leaf.scale.set(1.1, 0.8, 1.1);
  leaf.position.set(x, y, z);
  plant.add(leaf);
  plantLeaves.push({ mesh: leaf, phase: rand() * 6.28, amp: 0.05 + rand() * 0.04 });
});
plant.add(pot, soil, stem);
plant.position.set(-2.95, 0.04, -1.65);
floor1Group.add(plant);
tagFurniture(plant, 'Potted Plant', 'living', 'Try NEXT TO the plant or BETWEEN the sofa and the plant.');

// Curved Floor Lamp (warm halo)
const fLamp = new THREE.Group();
const flBase = makeCyl(0.26, 0.28, 0.08, 14, '#334155'); flBase.position.y = 0.04;
const flPole = makeCyl(0.04, 0.04, 2.05, 8, '#475569'); flPole.position.y = 1.05;
const flShade = makeCyl(0.18, 0.34, 0.42, 16, '#fff3c4', { roughness: 0.3, emissive: '#ffe9a8', emissiveIntensity: 0.85 });
flShade.position.y = 2.08;
const flGlow = makeGlowSprite('#ffdf8a', 2.1, 0.6);
flGlow.position.y = 2.02;
fLamp.add(flBase, flPole, flShade, flGlow);
fLamp.position.set(-7.0, 0.04, -2.25);
floor1Group.add(fLamp);
tagFurniture(fLamp, 'Floor Lamp', 'living', 'A cozy glowing lamp in the living room.');

// TV Media Unit with an animated cartoon screen
const tvUnit = new THREE.Group();
const tvCab = makeRoundBox(0.55, 0.55, 1.7, 0.06, '#475569'); tvCab.position.y = 0.28;
const tvScr = makeRoundBox(0.12, 0.94, 1.5, 0.04, '#0f172a'); tvScr.position.set(0.02, 1.08, 0);
const tvCanvas = document.createElement('canvas');
tvCanvas.width = 256;
tvCanvas.height = 152;
const tvCtx = tvCanvas.getContext('2d');
const tvTex = new THREE.CanvasTexture(tvCanvas);
tvTex.colorSpace = THREE.SRGBColorSpace;
const tvScreen = new THREE.Mesh(
  new THREE.PlaneGeometry(1.3, 0.76),
  new THREE.MeshBasicMaterial({ map: tvTex, toneMapped: false })
);
tvScreen.rotation.y = Math.PI / 2;
tvScreen.position.set(0.095, 1.08, 0);
const tvGlow = makeGlowSprite('#7dd3fc', 2.4, 0.32);
tvGlow.position.set(0.4, 1.1, 0);
tvUnit.add(tvCab, tvScr, tvScreen, tvGlow);
tvUnit.position.set(-6.55, 0.04, -0.05);
floor1Group.add(tvUnit);
tagFurniture(tvUnit, 'TV & Media Unit', 'living', 'Place items IN FRONT OF or BEHIND the TV!');

function drawTvFrame(time) {
  const w = tvCanvas.width, h = tvCanvas.height;
  const sky = tvCtx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#9fd8ff');
  sky.addColorStop(1, '#ffe9a8');
  tvCtx.fillStyle = sky;
  tvCtx.fillRect(0, 0, w, h);

  // Sun
  tvCtx.fillStyle = '#ffd43b';
  tvCtx.beginPath();
  tvCtx.arc(w * 0.8, h * 0.22, 17, 0, Math.PI * 2);
  tvCtx.fill();

  // Rolling hills
  tvCtx.fillStyle = '#74c0fc';
  tvCtx.beginPath();
  tvCtx.moveTo(0, h * 0.68);
  tvCtx.quadraticCurveTo(w * 0.3, h * 0.46, w * 0.62, h * 0.66);
  tvCtx.quadraticCurveTo(w * 0.85, h * 0.78, w, h * 0.62);
  tvCtx.lineTo(w, h);
  tvCtx.lineTo(0, h);
  tvCtx.closePath();
  tvCtx.fill();
  tvCtx.fillStyle = '#51cf66';
  tvCtx.beginPath();
  tvCtx.moveTo(0, h * 0.8);
  tvCtx.quadraticCurveTo(w * 0.42, h * 0.64, w, h * 0.84);
  tvCtx.lineTo(w, h);
  tvCtx.lineTo(0, h);
  tvCtx.closePath();
  tvCtx.fill();

  // Bouncing ball
  const t = time * 1.5;
  const bx = w * 0.5 + Math.sin(t) * w * 0.3;
  const by = h * 0.74 - Math.abs(Math.sin(t * 1.6)) * h * 0.34;
  tvCtx.fillStyle = '#ff6b6b';
  tvCtx.beginPath();
  tvCtx.arc(bx, by, 13, 0, Math.PI * 2);
  tvCtx.fill();
  tvCtx.fillStyle = 'rgba(255,255,255,0.75)';
  tvCtx.beginPath();
  tvCtx.arc(bx - 4, by - 4, 4, 0, Math.PI * 2);
  tvCtx.fill();

  // Subtle scanline shimmer
  tvCtx.fillStyle = `rgba(255,255,255,${0.03 + Math.sin(time * 6) * 0.02})`;
  tvCtx.fillRect(0, (time * 40) % h, w, 3);

  tvTex.needsUpdate = true;
}

// Open Cardboard Storage Box (with folded flaps)
const cBox = new THREE.Group();
const cbCol = '#d4a373';
cBox.add(makeBox(0.92, 0.08, 0.92, cbCol));
const cbN = makeBox(0.92, 0.52, 0.07, cbCol); cbN.position.set(0, 0.28, -0.43);
const cbS = makeBox(0.92, 0.52, 0.07, cbCol); cbS.position.set(0, 0.28,  0.43);
const cbW = makeBox(0.07, 0.52, 0.8, cbCol);  cbW.position.set(-0.43, 0.28, 0);
const cbE = makeBox(0.07, 0.52, 0.8, cbCol);  cbE.position.set( 0.43, 0.28, 0);
const flapL = makeBox(0.32, 0.05, 0.8, '#c69362'); flapL.position.set(-0.56, 0.52, 0); flapL.rotation.z = 0.45;
const flapR = makeBox(0.32, 0.05, 0.8, '#c69362'); flapR.position.set( 0.56, 0.52, 0); flapR.rotation.z = -0.45;
cBox.add(cbN, cbS, cbW, cbE, flapL, flapR);
cBox.position.set(-6.7, 0.04, 1.55);
floor1Group.add(cBox);
tagFurniture(cBox, 'Cardboard Box', 'living', 'Put an item IN the cardboard box!');

// ---------- 1F ENTRY HALLWAY & 10-STEP STAIRCASE ----------
const welcomeMat = makeRoundBox(1.4, 0.05, 0.8, 0.04, '#f59e0b', { castShadow: false });
welcomeMat.position.set(-0.8, 0.06, 2.5);
floor1Group.add(welcomeMat);

// Coat Rack with hanging coats
const coatRack = new THREE.Group();
coatRack.add(makeCyl(0.28, 0.3, 0.07, 10, '#78350f'));
const crPole = makeCyl(0.045, 0.055, 1.75, 8, '#92400e'); crPole.position.y = 0.88;
coatRack.add(crPole);
[0, 1.57, 3.14, 4.71].forEach(a => {
  const peg = makeCyl(0.025, 0.025, 0.22, 6, '#d97706');
  peg.position.set(Math.cos(a) * 0.1, 1.62, Math.sin(a) * 0.1);
  peg.rotation.z = Math.cos(a) * -0.7;
  peg.rotation.x = Math.sin(a) * 0.7;
  coatRack.add(peg);
});
const coatRed = makeRoundBox(0.34, 0.85, 0.2, 0.06, '#ef4444');
coatRed.position.set(0.2, 1.15, 0.06);
coatRed.rotation.z = -0.08;
const coatBlue = makeRoundBox(0.3, 0.7, 0.18, 0.06, '#3b82f6', { themeKey: 'blue' });
coatBlue.position.set(-0.18, 1.24, -0.05);
coatBlue.rotation.z = 0.07;
coatRack.add(coatRed, coatBlue);
coatRack.position.set(-1.95, 0.04, -2.35);
floor1Group.add(coatRack);
tagFurniture(coatRack, 'Coat Rack', 'hallway', 'Near the front hallway and stairs.');

// Wall Clock in Hallway (real ticking hands)
const wClock = new THREE.Group();
const wcFace = makeCyl(0.32, 0.32, 0.07, 18, '#ffffff'); wcFace.rotation.x = Math.PI / 2;
const wcRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 8, 20), stdMat('#ef4444'));
wClock.add(wcFace, wcRim);
[[0, 0.27], [0.27, 0], [0, -0.27], [-0.27, 0]].forEach(([tx, ty]) => {
  const tick = makeBox(0.035, 0.07, 0.02, '#334155', { outline: false });
  tick.position.set(tx, ty, 0.05);
  wClock.add(tick);
});
const wcHourPivot = new THREE.Group();
wcHourPivot.position.z = 0.05;
const wcHourHand = makeBox(0.045, 0.16, 0.02, '#1e293b', { outline: false });
wcHourHand.position.y = 0.07;
wcHourPivot.add(wcHourHand);
const wcMinutePivot = new THREE.Group();
wcMinutePivot.position.z = 0.055;
const wcMinuteHand = makeBox(0.03, 0.24, 0.02, '#1e293b', { outline: false });
wcMinuteHand.position.y = 0.1;
wcMinutePivot.add(wcMinuteHand);
const wcCentre = makeSphere(0.035, '#ef4444', { outline: false });
wcCentre.position.z = 0.06;
wClock.add(wcHourPivot, wcMinutePivot, wcCentre);
wClock.position.set(-0.9, 2.45, -2.96);
floor1Group.add(wClock);

// Warm pendant light over the hallway
const hallPendant = new THREE.Group();
const hpCord = makeCyl(0.015, 0.015, 0.7, 6, '#334155'); hpCord.position.y = -0.35;
const hpShade = makeCyl(0.1, 0.26, 0.24, 14, '#fff3c4', { emissive: '#ffe9a8', emissiveIntensity: 0.8 });
hpShade.position.y = -0.78;
const hpBulb = makeSphere(0.09, '#fffbe6', { emissive: '#ffe9a8', emissiveIntensity: 1.4, outline: false });
hpBulb.position.y = -0.88;
const hpGlow = makeGlowSprite('#ffdf8a', 1.7, 0.5);
hpGlow.position.y = -0.82;
hallPendant.add(hpCord, hpShade, hpBulb, hpGlow);
hallPendant.position.set(-1.25, 3.55, -0.4);
floor1Group.add(hallPendant);

// 10-Step Wooden Staircase (climbs from z = 1.9, y = 0 up to z = -1.7, y = 3.6 along x = 0.85)
const stairsGroup = new THREE.Group();
const numSteps = 10;
const stepH = FLOOR2_Y / numSteps;
const stepD = 3.6 / numSteps;
for (let i = 0; i < numSteps; i++) {
  const step = makeBox(1.38, stepH * 0.92, stepD + 0.06, '#ffffff', { map: texWoodTable, outlineOpacity: 0.3 });
  step.position.set(0.85, (i + 0.5) * stepH, 1.75 - i * stepD);
  stairsGroup.add(step);
  // Baluster post on left side of stairs
  if (i % 2 === 0) {
    const bal = makeCyl(0.03, 0.03, 0.85, 6, '#78350f');
    bal.position.set(0.22, (i + 1) * stepH + 0.4, 1.75 - i * stepD);
    stairsGroup.add(bal);
  }
}
// Sloped Wooden Handrail
const railLen = Math.hypot(3.6, FLOOR2_Y);
const handrail = makeBox(0.09, 0.09, railLen, '#78350f');
handrail.position.set(0.22, FLOOR2_Y / 2 + 0.85, 0.0);
handrail.rotation.x = Math.atan2(FLOOR2_Y, 3.6);
stairsGroup.add(handrail);
// Per-step carpet runner with gold trim (sits flush on each tread)
for (let i = 0; i < numSteps; i++) {
  const treadY = (i + 0.5) * stepH + stepH * 0.46 + 0.012;
  const treadZ = 1.75 - i * stepD;
  const runner = makeBox(0.7, 0.014, stepD + 0.02, '#b23a48', { outline: false, castShadow: false });
  runner.position.set(0.85, treadY, treadZ);
  stairsGroup.add(runner);
  [-0.33, 0.33].forEach(off => {
    const trim = makeBox(0.04, 0.016, stepD + 0.02, '#ffd43b', { outline: false, castShadow: false });
    trim.position.set(0.85 + off, treadY + 0.002, treadZ);
    stairsGroup.add(trim);
  });
}
floor1Group.add(stairsGroup);
tagFurniture(stairsGroup, 'Wooden Staircase', 'hallway', 'Walk UPSTAIRS to the 2nd floor or place items ON/IN FRONT OF the stairs!');

// ---------- 1F KITCHEN & DINING FURNITURE ----------
// Retro Rounded Refrigerator with Clickable Swinging Door + interior glow!
const fridgeGroup = new THREE.Group();
const fBack = makeBox(1.15, 2.25, 0.14, '#f8fafc'); fBack.position.set(0, 1.12, -0.48);
const fLeft = makeBox(0.12, 2.25, 1.0, '#f8fafc');  fLeft.position.set(-0.52, 1.12, 0);
const fRight = makeBox(0.12, 2.25, 1.0, '#f8fafc'); fRight.position.set( 0.52, 1.12, 0);
const fTop = makeBox(1.15, 0.14, 1.0, '#f8fafc');   fTop.position.set(0, 2.18, 0);
const fBot = makeBox(1.15, 0.14, 1.0, '#f8fafc');   fBot.position.set(0, 0.07, 0);
const fShelf1 = makeBox(0.95, 0.06, 0.82, '#e0f2fe', { outline: false }); fShelf1.position.set(0, 0.82, -0.05);
const fShelf2 = makeBox(0.95, 0.06, 0.82, '#e0f2fe', { outline: false }); fShelf2.position.set(0, 1.52, -0.05);
fridgeGroup.add(fBack, fLeft, fRight, fTop, fBot, fShelf1, fShelf2);

// Interior light strip + cold mist
const fridgeInterior = makeBox(0.95, 0.05, 0.8, '#eaf7ff', {
  emissive: '#d6ecff',
  emissiveIntensity: 0,
  outline: false,
  castShadow: false
});
fridgeInterior.position.set(0, 2.04, -0.02);
fridgeGroup.add(fridgeInterior);
const fridgeGlow = makeGlowSprite('#cfeaff', 1.7, 0);
fridgeGlow.position.set(0, 1.2, 0.3);
fridgeGroup.add(fridgeGlow);
createEmitter({
  parent: fridgeGroup,
  origin: [0, 1.15, 0.3],
  count: 7,
  color: '#e6f4ff',
  size: 0.4,
  rise: 0.55,
  spread: 0.55,
  life: 2.8,
  opacity: 0.22,
  drift: [0, 0, 0.55],
  isActive: () => state.fridgeOpen
});

// Door Pivot hinged on left-front edge (-0.54, 0, 0.5)
const fridgeDoorPivot = new THREE.Group();
fridgeDoorPivot.position.set(-0.54, 0, 0.5);
const fDoorPanel = makeRoundBox(1.12, 2.2, 0.1, 0.05, '#f1f5f9'); fDoorPanel.position.set(0.56, 1.12, 0.04);
const fHandleTop = makeCyl(0.03, 0.03, 0.45, 8, '#94a3b8'); fHandleTop.position.set(0.98, 1.65, 0.14);
const fHandleBot = makeCyl(0.03, 0.03, 0.65, 8, '#94a3b8'); fHandleBot.position.set(0.98, 0.82, 0.14);
// Colorful fridge magnets
const mag1 = makeSphere(0.06, '#ff6b9d', { themeKey: 'pink' }); mag1.position.set(0.32, 1.75, 0.1);
const mag2 = makeSphere(0.06, '#2ed573', { themeKey: 'green' }); mag2.position.set(0.52, 1.62, 0.1);
const mag3 = makeSphere(0.06, '#4dabf7', { themeKey: 'blue' }); mag3.position.set(0.4, 1.48, 0.1);
fridgeDoorPivot.add(fDoorPanel, fHandleTop, fHandleBot, mag1, mag2, mag3);
fridgeGroup.add(fridgeDoorPivot);
fridgeGroup.position.set(3.4, 0.04, -2.15);
floor1Group.add(fridgeGroup);
tagFurniture(fridgeGroup, 'Retro Fridge (Click Door!)', 'kitchen', 'Click to OPEN/CLOSE the fridge! Put items IN, IN FRONT OF, or NEXT TO it.', { isFridge: true });

// Kitchen Counter + Recessed Sink + Gooseneck Faucet + Stove with Red Pot
const counter = new THREE.Group();
const cab = makeBox(2.55, 0.88, 1.05, '#fef9c3'); cab.position.set(0, 0.44, 0);
// Tiled backsplash
const splash = makeBox(2.55, 0.62, 0.06, '#ffffff', { map: texTile, outline: false, castShadow: false });
splash.position.set(0, 1.28, -0.51);
// Upper wall cabinets
const upperCab = makeBox(1.35, 0.64, 0.38, '#fff7d6');
upperCab.position.set(-0.42, 1.94, -0.32);
const upperDoorL = makeBox(0.62, 0.54, 0.05, '#fffdf0', { outline: false });
upperDoorL.position.set(-0.76, 1.94, -0.11);
const upperDoorR = makeBox(0.62, 0.54, 0.05, '#fffdf0', { outline: false });
upperDoorR.position.set(-0.08, 1.94, -0.11);
const upperHandleL = makeCyl(0.018, 0.018, 0.14, 6, '#94a3b8');
upperHandleL.position.set(-0.5, 1.9, -0.08);
const upperHandleR = makeCyl(0.018, 0.018, 0.14, 6, '#94a3b8');
upperHandleR.position.set(-0.34, 1.9, -0.08);
// Sink rim on left half (x = -0.55)
const sRimB = makeBox(1.05, 0.14, 0.15, '#94a3b8'); sRimB.position.set(-0.55, 0.94, -0.45);
const sRimF = makeBox(1.05, 0.14, 0.15, '#94a3b8'); sRimF.position.set(-0.55, 0.94,  0.45);
const sRimL = makeBox(0.15, 0.14, 0.78, '#94a3b8'); sRimL.position.set(-1.0,  0.94, 0);
const sRimR = makeBox(0.15, 0.14, 0.78, '#94a3b8'); sRimR.position.set(-0.1,  0.94, 0);
const sinkBasin = makeBox(0.8, 0.05, 0.66, '#cbd5e1', { outline: false });
sinkBasin.position.set(-0.55, 0.87, 0);
const faucetStem = makeCyl(0.035, 0.04, 0.36, 8, '#cbd5e1'); faucetStem.position.set(-0.55, 1.12, -0.42);
const faucetArc = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 8, 12, Math.PI), stdMat('#cbd5e1', { metalness: 0.6 }));
faucetArc.position.set(-0.55, 1.28, -0.28); faucetArc.rotation.y = Math.PI / 2;
// Stove on right half (x = +0.55)
const stoveTop = makeBox(1.15, 0.12, 1.02, '#334155'); stoveTop.position.set(0.55, 0.94, 0);
[[-0.25, -0.22], [0.25, -0.22], [-0.25, 0.22], [0.25, 0.22]].forEach(([bx, bz]) => {
  const b = makeCyl(0.15, 0.15, 0.03, 12, '#0f172a'); b.position.set(0.55 + bx, 1.01, bz); counter.add(b);
});
const redPot = makeCyl(0.19, 0.18, 0.22, 14, '#ef4444'); redPot.position.set(0.82, 1.13, -0.22);
const potGlow = makeGlowSprite('#ff8a5b', 0.7, 0.35);
potGlow.position.set(0.82, 1.04, -0.22);
const ovenWin = makeBox(0.75, 0.45, 0.06, '#1e293b'); ovenWin.position.set(0.55, 0.45, 0.53);
const ovenGlow = makeBox(0.6, 0.3, 0.02, '#ff9f43', { emissive: '#ff8a5b', emissiveIntensity: 0.6, outline: false });
ovenGlow.position.set(0.55, 0.45, 0.57);
counter.add(cab, splash, upperCab, upperDoorL, upperDoorR, upperHandleL, upperHandleR,
  sRimB, sRimF, sRimL, sRimR, sinkBasin, faucetStem, faucetArc,
  stoveTop, redPot, potGlow, ovenWin, ovenGlow);
counter.position.set(5.9, 0.04, -2.25);
floor1Group.add(counter);
tagFurniture(counter, 'Kitchen Counter, Sink & Stove', 'kitchen', 'Place items IN the sink, ON the counter, or ABOVE the stove.');

// Steam rising from the pot on the stove
createEmitter({
  parent: counter,
  origin: [0.82, 1.26, -0.22],
  count: 6,
  color: '#ffffff',
  size: 0.3,
  rise: 0.75,
  spread: 0.14,
  life: 2.2,
  opacity: 0.26,
  drift: [0.06, 0, 0]
});

// Overhead Wall Shelf ABOVE Stove
const stoveShelf = makeBox(1.35, 0.12, 0.55, '#f59e0b');
stoveShelf.position.set(6.45, 2.22, -2.62);
floor1Group.add(stoveShelf);
tagFurniture(stoveShelf, 'Shelf Above Stove', 'kitchen', 'Items here are ABOVE the stove!');

// Wooden Dining Table + 2 Detailed Chairs
const dTable = new THREE.Group();
const dtTop = makeRoundBox(1.85, 0.13, 1.25, 0.04, '#ffffff', { map: texWoodTable });
dtTop.position.y = 0.9;
[[-0.78, -0.48], [0.78, -0.48], [-0.78, 0.48], [0.78, 0.48]].forEach(([lx, lz]) => {
  const leg = makeCyl(0.055, 0.04, 0.88, 8, '#9a3412'); leg.position.set(lx, 0.44, lz); dTable.add(leg);
});
// 2 Dining Chairs
[-1.18, 1.18].forEach(cx => {
  const ch = new THREE.Group();
  const seat = makeRoundBox(0.52, 0.1, 0.52, 0.04, '#fb923c'); seat.position.y = 0.52;
  const back = makeRoundBox(0.1, 0.55, 0.52, 0.04, '#fb923c'); back.position.set(cx > 0 ? 0.22 : -0.22, 0.8, 0);
  [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(([lx, lz]) => {
    const l = makeCyl(0.03, 0.025, 0.5, 6, '#7c2d12'); l.position.set(lx, 0.25, lz); ch.add(l);
  });
  ch.add(seat, back); ch.position.set(cx, 0, 0);
  dTable.add(ch);
});
dTable.add(dtTop);
dTable.position.set(5.1, 0.04, 1.05);
floor1Group.add(dTable);
tagFurniture(dTable, 'Dining Table & Chairs', 'kitchen', 'Put items ON or UNDER the dining table.');

// Warm pendant over the dining table
const diningPendant = new THREE.Group();
const dpCord = makeCyl(0.015, 0.015, 0.85, 6, '#334155'); dpCord.position.y = -0.42;
const dpShade = makeCyl(0.12, 0.34, 0.28, 16, '#fff3c4', { emissive: '#ffe9a8', emissiveIntensity: 0.85 });
dpShade.position.y = -0.96;
const dpBulb = makeSphere(0.1, '#fffbe6', { emissive: '#ffe9a8', emissiveIntensity: 1.4, outline: false });
dpBulb.position.y = -1.08;
const dpGlow = makeGlowSprite('#ffdf8a', 2.2, 0.5);
dpGlow.position.y = -1.0;
diningPendant.add(dpCord, dpShade, dpBulb, dpGlow);
diningPendant.position.set(5.1, 3.55, 1.05);
floor1Group.add(diningPendant);

// ---------- 2ND FLOOR ARCHITECTURE (y = 3.6) ----------
// Floor 2 Slabs (with stairwell cutout around x: 0.1..1.7, z: -1.8..2.0)
const f2Bath = makeBox(5.0, 0.16, 6.2, '#ffffff', { map: texTile, castShadow: false });
f2Bath.position.set(-5.0, FLOOR2_Y - 0.08, 0);
const f2Bed = makeBox(5.0, 0.16, 6.2, '#ffffff', { map: texCarpet, castShadow: false });
f2Bed.position.set(5.0, FLOOR2_Y - 0.08, 0);
// Landing left of stairwell + back & front strips
const f2LandL = makeBox(2.55, 0.16, 6.2, '#ffffff', { map: texFloorWoodWarm, castShadow: false });
f2LandL.position.set(-1.22, FLOOR2_Y - 0.08, 0);
const f2LandR = makeBox(0.85, 0.16, 6.2, '#ffffff', { map: texFloorWoodWarm, castShadow: false });
f2LandR.position.set(2.08, FLOOR2_Y - 0.08, 0);
const f2LandBack = makeBox(1.75, 0.16, 1.35, '#ffffff', { map: texFloorWoodWarm, castShadow: false });
f2LandBack.position.set(0.85, FLOOR2_Y - 0.08, -2.42);
const f2LandFront = makeBox(1.75, 0.16, 1.1, '#ffffff', { map: texFloorWoodWarm, castShadow: false });
f2LandFront.position.set(0.85, FLOOR2_Y - 0.08, 2.55);
floor2Group.add(f2Bath, f2Bed, f2LandL, f2LandR, f2LandBack, f2LandFront);

// 2F Back, Side & Interior Divider Walls
const wall2Back = makeBox(15.2, 3.3, 0.22, '#f8fafc');
wall2Back.position.set(0, FLOOR2_Y + 1.65, -3.12);
const wall2Left = makeBox(0.22, 3.3, 6.2, '#e0f2fe');
wall2Left.position.set(-7.52, FLOOR2_Y + 1.65, 0);
const wall2Right = makeBox(0.22, 3.3, 6.2, '#f5f3ff');
wall2Right.position.set(7.52, FLOOR2_Y + 1.65, 0);
const div2L = makeBox(0.18, 3.25, 3.2, '#e2e8f0');
div2L.position.set(-2.5, FLOOR2_Y + 1.62, -1.5);
const div2R = makeBox(0.18, 3.25, 3.2, '#e2e8f0');
div2R.position.set(2.5, FLOOR2_Y + 1.62, -1.5);
floor2Group.add(wall2Back, wall2Left, wall2Right, div2L, div2R);

// 2F skirting boards
[-5.0, 0, 5.0].forEach(x => {
  const skirt = makeBox(4.9, 0.16, 0.06, '#fbf6ee', { castShadow: false, outline: false });
  skirt.position.set(x, FLOOR2_Y + 0.08, -2.99);
  floor2Group.add(skirt);
});

// Upstairs Landing Safety Railing around Stairwell + Runner Rug + Framed Art
const railFront = makeBox(1.7, 0.08, 0.08, '#78350f');
railFront.position.set(0.85, FLOOR2_Y + 0.85, 2.02);
const railLeft = makeBox(0.08, 0.08, 3.7, '#78350f');
railLeft.position.set(0.02, FLOOR2_Y + 0.85, 0.15);
floor2Group.add(railFront, railLeft);
for (let z = -1.5; z <= 2.0; z += 0.7) {
  const p = makeCyl(0.03, 0.03, 0.85, 6, '#92400e');
  p.position.set(0.02, FLOOR2_Y + 0.42, z);
  floor2Group.add(p);
}
const landRug = makeRoundBox(1.5, 0.04, 2.6, 0.05, '#ffffff', { map: texRug, castShadow: false, outline: false });
landRug.position.set(-1.15, FLOOR2_Y + 0.03, 0.4);
const wallArtFrame = makeBox(1.35, 0.95, 0.08, '#f59e0b');
wallArtFrame.position.set(-0.95, FLOOR2_Y + 1.9, -2.97);
const wallArtCanvas = makeBox(1.15, 0.75, 0.1, '#fef08a', { outline: false, emissive: '#fef08a', emissiveIntensity: 0.1 });
wallArtCanvas.position.set(-0.95, FLOOR2_Y + 1.9, -2.96);
floor2Group.add(landRug, wallArtFrame, wallArtCanvas);

addWindow(floor2Group, -4.3, FLOOR2_Y + 2.05, -2.98, 0, '#38bdf8');
addWindow(floor2Group,  5.8, FLOOR2_Y + 2.05, -2.98, 0, '#a78bfa');

// ---------- 2F BATHROOM FURNITURE (UPSTAIRS, LEFT) ----------
// Sculpted Rounded Bathtub with rippling water
const tub = new THREE.Group();
const tBot = makeRoundBox(2.2, 0.2, 1.25, 0.08, '#ffffff'); tBot.position.y = 0.1;
const tN = makeRoundBox(2.2, 0.66, 0.16, 0.07, '#ffffff'); tN.position.set(0, 0.4, -0.55);
const tS = makeRoundBox(2.2, 0.66, 0.16, 0.07, '#ffffff'); tS.position.set(0, 0.4,  0.55);
const tW = makeRoundBox(0.16, 0.66, 0.98, 0.07, '#ffffff'); tW.position.set(-1.02, 0.4, 0);
const tE = makeRoundBox(0.16, 0.66, 0.98, 0.07, '#ffffff'); tE.position.set( 1.02, 0.4, 0);
const waterGeo = new THREE.PlaneGeometry(1.9, 0.96, 18, 12);
const waterBase = Float32Array.from(waterGeo.attributes.position.array);
const water = new THREE.Mesh(
  waterGeo,
  stdMat('#4cc9f0', {
    roughness: 0.05,
    metalness: 0.22,
    transparent: true,
    opacity: 0.62,
    emissive: '#7dd3fc',
    emissiveIntensity: 0.3,
    side: THREE.DoubleSide
  })
);
water.rotation.x = -Math.PI / 2;
water.position.y = 0.44;
water.receiveShadow = false;
const showerPole = makeCyl(0.03, 0.03, 1.5, 8, '#cbd5e1'); showerPole.position.set(-0.98, 1.3, 0);
const showerHead = makeCyl(0.14, 0.06, 0.12, 10, '#94a3b8'); showerHead.position.set(-0.78, 1.98, 0); showerHead.rotation.z = -0.45;
const showerDrip = makeGlowSprite('#dff6ff', 0.3, 0.5);
showerDrip.position.set(-0.74, 1.9, 0);
// Chrome rim + floating bubbles
const rimOpts = { metalness: 0.25, roughness: 0.32 };
const rimN = makeBox(2.24, 0.06, 0.09, '#e4ebf4', { ...rimOpts, outline: false }); rimN.position.set(0, 0.74, -0.59);
const rimS = makeBox(2.24, 0.06, 0.09, '#e4ebf4', { ...rimOpts, outline: false }); rimS.position.set(0, 0.74, 0.59);
const rimW = makeBox(0.09, 0.06, 1.09, '#e4ebf4', { ...rimOpts, outline: false }); rimW.position.set(-1.07, 0.74, 0);
const rimE = makeBox(0.09, 0.06, 1.09, '#e4ebf4', { ...rimOpts, outline: false }); rimE.position.set(1.07, 0.74, 0);
const tapBase = makeCyl(0.05, 0.06, 0.16, 8, '#e4ebf4', { ...rimOpts, outline: false }); tapBase.position.set(0.98, 0.82, 0);
const tapArc = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 8, 12, Math.PI), stdMat('#dfe8f2', { metalness: 0.35, roughness: 0.25 }));
tapArc.position.set(0.87, 0.9, 0); tapArc.rotation.z = Math.PI;
const bubbles = [];
[[-0.55, 0.47, 0.18, 0.09], [-0.3, 0.48, -0.24, 0.06], [-0.78, 0.47, -0.1, 0.05], [-0.15, 0.48, 0.3, 0.05]].forEach(([bx, by, bz, br]) => {
  const bub = makeSphere(br, '#ffffff', { outline: false, transparent: true, opacity: 0.8 });
  bub.position.set(bx, by, bz);
  bub.castShadow = false;
  bubbles.push(bub);
});
tub.add(rimN, rimS, rimW, rimE, tapBase, tapArc, ...bubbles);
tub.add(tBot, tN, tS, tW, tE, water, showerPole, showerHead, showerDrip);
tub.position.set(-5.9, FLOOR2_Y + 0.04, -1.75);
floor2Group.add(tub);
tagFurniture(tub, 'Bathtub', 'bathroom', 'Put items IN, NEXT TO, ABOVE, or BETWEEN the toilet and bathtub!');

// Falling water droplets from the shower head
createEmitter({
  parent: tub,
  origin: [-0.74, 1.9, 0],
  count: 5,
  color: '#cfefff',
  size: 0.1,
  rise: -1.1,
  spread: 0.08,
  life: 1.1,
  opacity: 0.6,
  drift: [0, 0, 0]
});

// Wall Shelf ABOVE Bathtub
const tubShelf = makeBox(1.45, 0.12, 0.5, '#4dabf7', { themeKey: 'blue' });
tubShelf.position.set(-5.9, FLOOR2_Y + 2.08, -2.72);
floor2Group.add(tubShelf);
tagFurniture(tubShelf, 'Shelf Above Bathtub', 'bathroom', 'Items here are ABOVE the bathtub!');

// Stylized Cartoon Toilet + toilet roll
const toilet = new THREE.Group();
const tPed = makeCyl(0.24, 0.2, 0.42, 12, '#ffffff'); tPed.position.y = 0.21;
const tBowl = makeCyl(0.32, 0.24, 0.24, 14, '#ffffff'); tBowl.position.set(0, 0.44, 0.06);
const tTank = makeRoundBox(0.54, 0.68, 0.26, 0.05, '#f8fafc'); tTank.position.set(0, 0.72, -0.26);
const tRoll = makeCyl(0.07, 0.07, 0.14, 10, '#ffffff');
tRoll.rotation.z = Math.PI / 2;
tRoll.position.set(-0.3, 0.62, -0.18);
toilet.add(tPed, tBowl, tTank, tRoll);
toilet.position.set(-3.15, FLOOR2_Y + 0.04, -1.75);
floor2Group.add(toilet);
tagFurniture(toilet, 'Toilet', 'bathroom', 'Try BETWEEN the toilet and the bathtub!');

// Soft Rounded Bath Mat
const bathMat = makeCyl(0.75, 0.75, 0.05, 22, '#2ed573', { themeKey: 'green', castShadow: false });
bathMat.scale.set(1.2, 1, 0.8);
bathMat.position.set(-4.9, FLOOR2_Y + 0.04, 0.85);
floor2Group.add(bathMat);
tagFurniture(bathMat, 'Bath Mat', 'bathroom', 'Items can sit ON the bath mat.');

// Bathroom Vanity Sink + Rounded Mirror + Toothbrush Cup
const bSink = new THREE.Group();
const bsTop = makeRoundBox(0.85, 0.16, 1.35, 0.04, '#f8fafc'); bsTop.position.y = 0.88;
const bsBowl = makeCyl(0.28, 0.22, 0.08, 14, '#bae6fd'); bsBowl.position.set(-0.05, 0.95, 0);
[[-0.32, -0.56], [0.32, -0.56], [-0.32, 0.56], [0.32, 0.56]].forEach(([lx, lz]) => {
  const l = makeCyl(0.04, 0.035, 0.84, 8, '#94a3b8'); l.position.set(lx, 0.42, lz); bSink.add(l);
});
const cup = makeCyl(0.07, 0.06, 0.16, 10, '#ff6b9d', { themeKey: 'pink' }); cup.position.set(0.18, 1.04, 0.42);
const mirror = makeCyl(0.48, 0.48, 0.07, 22, '#e0f2fe', { roughness: 0.08, metalness: 0.35, emissive: '#dbeafe', emissiveIntensity: 0.2 });
mirror.rotation.z = Math.PI / 2; mirror.position.set(0.42, 1.68, 0);
const towelRail = makeCyl(0.02, 0.02, 0.8, 8, '#94a3b8');
towelRail.rotation.x = Math.PI / 2;
towelRail.position.set(-0.32, 1.25, 0.2);
const towel = makeRoundBox(0.16, 0.55, 0.42, 0.04, '#7dd3fc');
towel.position.set(-0.32, 0.98, 0.2);
bSink.add(bsTop, bsBowl, cup, mirror, towelRail, towel);
bSink.position.set(-3.15, FLOOR2_Y + 0.04, 0.55);
floor2Group.add(bSink);
tagFurniture(bSink, 'Bathroom Sink & Mirror', 'bathroom', 'Try UNDER the bathroom sink or IN FRONT OF the mirror!');

// Soft ceiling glow in the bathroom
const bathGlow = makeGlowSprite('#e0f2fe', 3.4, 0.35);
bathGlow.position.set(-5.0, FLOOR2_Y + 2.9, 0.4);
floor2Group.add(bathGlow);

// ---------- 2F BEDROOM FURNITURE (UPSTAIRS, RIGHT) ----------
// Soft patterned rug under the bed
const bedRug = makeRoundBox(2.9, 0.04, 2.5, 0.06, '#ffffff', { map: texRug, castShadow: false, outline: false });
bedRug.position.set(4.0, FLOOR2_Y + 0.03, -1.15);
floor2Group.add(bedRug);

// Detailed Cozy Bed (clear space underneath)
const bed = new THREE.Group();
const hb = makeRoundBox(1.9, 1.15, 0.18, 0.08, '#8b5cf6'); hb.position.set(0, 0.85, -1.25);
const bFrame = makeRoundBox(1.9, 0.22, 2.55, 0.06, '#7c3aed'); bFrame.position.y = 0.54;
const matt = makeRoundBox(1.76, 0.26, 2.4, 0.09, '#ffffff'); matt.position.y = 0.75;
const quilt = makeRoundBox(1.8, 0.28, 1.5, 0.1, '#4dabf7', { themeKey: 'blue' }); quilt.position.set(0, 0.78, 0.42);
const quiltFold = makeBox(1.78, 0.06, 0.18, '#a5d8ff', { outline: false }); quiltFold.position.set(0, 0.93, -0.28);
const p1 = makeRoundBox(0.72, 0.2, 0.46, 0.08, '#fef08a'); p1.position.set(-0.42, 0.95, -0.86);
const p2 = makeRoundBox(0.72, 0.2, 0.46, 0.08, '#fda4af'); p2.position.set( 0.42, 0.95, -0.86);
[[-0.84, -1.16], [0.84, -1.16], [-0.84, 1.16], [0.84, 1.16]].forEach(([lx, lz]) => {
  const l = makeCyl(0.06, 0.045, 0.5, 8, '#5b21b6'); l.position.set(lx, 0.25, lz); bed.add(l);
});
bed.add(hb, bFrame, matt, quilt, quiltFold, p1, p2);
bed.position.set(3.9, FLOOR2_Y + 0.04, -1.35);
floor2Group.add(bed);
tagFurniture(bed, 'Cozy Bed', 'bedroom', 'Try ON, UNDER, ABOVE, or BETWEEN the bed and the desk!');

// Framed art on the right wall
const bedArt = new THREE.Group();
const bedArtFrame = makeBox(0.95, 0.7, 0.08, '#fffaf0');
const bedArtCanvas = makeBox(0.78, 0.54, 0.1, '#c8f7c5', { outline: false, emissive: '#c8f7c5', emissiveIntensity: 0.12 });
const bedArtSun = makeCyl(0.13, 0.13, 0.02, 16, '#ffd43b', { outline: false });
bedArtSun.rotation.x = Math.PI / 2;
bedArtSun.position.set(0.14, 0.1, 0.07);
const bedArtHill = makeBox(0.5, 0.16, 0.02, '#51cf66', { outline: false });
bedArtHill.position.set(-0.08, -0.16, 0.07);
bedArt.add(bedArtFrame, bedArtCanvas, bedArtSun, bedArtHill);
bedArt.rotation.y = -Math.PI / 2;
bedArt.position.set(7.38, FLOOR2_Y + 1.85, 0.3);
floor2Group.add(bedArt);

// Wall Shelf ABOVE Bed
const bedShelf = makeBox(1.5, 0.12, 0.5, '#f59e0b');
bedShelf.position.set(3.9, FLOOR2_Y + 2.08, -2.72);
floor2Group.add(bedShelf);
tagFurniture(bedShelf, 'Shelf Above Bed', 'bedroom', 'Items here are ABOVE the bed!');

// Bedside Nightstand with Glowing Lamp
const nStand = new THREE.Group();
const nsBody = makeRoundBox(0.62, 0.68, 0.58, 0.05, '#c084fc'); nsBody.position.y = 0.34;
const nsDrawer = makeBox(0.52, 0.18, 0.04, '#a855f7', { outline: false }); nsDrawer.position.set(0, 0.48, 0.3);
const nsKnob = makeSphere(0.035, '#fef08a', { outline: false }); nsKnob.position.set(0, 0.48, 0.34);
const nsLampBase = makeCyl(0.1, 0.12, 0.16, 10, '#f59e0b'); nsLampBase.position.set(-0.14, 0.76, -0.1);
const nsLampShade = makeCyl(0.1, 0.18, 0.22, 14, '#fff3c4', { emissive: '#ffe9a8', emissiveIntensity: 0.9 }); nsLampShade.position.set(-0.14, 0.94, -0.1);
const nsGlow = makeGlowSprite('#ffe9a8', 1.3, 0.55);
nsGlow.position.set(-0.14, 0.94, -0.1);
nStand.add(nsBody, nsDrawer, nsKnob, nsLampBase, nsLampShade, nsGlow);
nStand.position.set(2.95, FLOOR2_Y + 0.04, -2.25);
floor2Group.add(nStand);
tagFurniture(nStand, 'Nightstand', 'bedroom', 'Put an alarm clock or mug ON the nightstand!');

// Study Desk with Open Laptop + Desk Chair
const desk = new THREE.Group();
const dkTop = makeRoundBox(1.5, 0.13, 1.05, 0.04, '#ffffff', { map: texWoodTable });
dkTop.position.y = 0.88;
[[-0.66, -0.44], [0.66, -0.44], [-0.66, 0.44], [0.66, 0.44]].forEach(([lx, lz]) => {
  const l = makeCyl(0.05, 0.04, 0.86, 8, '#854d0e'); l.position.set(lx, 0.43, lz); desk.add(l);
});
const lapB = makeRoundBox(0.44, 0.05, 0.3, 0.02, '#475569'); lapB.position.set(0.38, 0.97, -0.12);
const lapS = makeRoundBox(0.44, 0.29, 0.05, 0.02, '#1e293b'); lapS.position.set(0.38, 1.12, -0.26);
const lapGlow = makeBox(0.38, 0.22, 0.01, '#7dd3fc', { emissive: '#7dd3fc', emissiveIntensity: 0.7, outline: false });
lapGlow.position.set(0.38, 1.12, -0.23);
const bookStack = new THREE.Group();
['#ef4444', '#3b82f6', '#facc15'].forEach((c, i) => {
  const bk = makeBox(0.34 - i * 0.03, 0.05, 0.26, c, { outline: false });
  bk.position.y = i * 0.05;
  bookStack.add(bk);
});
bookStack.position.set(-0.36, 0.97, -0.06);
const pencilCup = makeCyl(0.07, 0.06, 0.14, 10, '#94a3b8');
pencilCup.position.set(-0.36, 1.02, 0.34);
desk.add(dkTop, lapB, lapS, lapGlow, bookStack, pencilCup);
desk.position.set(6.4, FLOOR2_Y + 0.04, -1.65);
floor2Group.add(desk);
tagFurniture(desk, 'Study Desk', 'bedroom', 'Put items ON or UNDER the study desk.');

const dChair = new THREE.Group();
const dcSeat = makeRoundBox(0.62, 0.1, 0.62, 0.05, '#ff6b9d', { themeKey: 'pink' }); dcSeat.position.y = 0.5;
const dcBack = makeRoundBox(0.62, 0.58, 0.1, 0.05, '#ff6b9d', { themeKey: 'pink' }); dcBack.position.set(0, 0.8, 0.27);
[[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]].forEach(([lx, lz]) => {
  const l = makeCyl(0.035, 0.03, 0.48, 6, '#334155'); l.position.set(lx, 0.24, lz); dChair.add(l);
});
dChair.add(dcSeat, dcBack);
dChair.position.set(6.4, FLOOR2_Y + 0.04, -0.45);
floor2Group.add(dChair);
tagFurniture(dChair, 'Desk Chair', 'bedroom', 'Place an item BEHIND the desk chair!');

// Hollow Toy Chest with a hinged lid (click to open)
const toyBox = new THREE.Group();
const tbCol = '#2ed573';
toyBox.add(makeBox(0.95, 0.08, 0.8, tbCol, { themeKey: 'green' }));
const tbN = makeBox(0.95, 0.48, 0.08, tbCol, { themeKey: 'green' }); tbN.position.set(0, 0.26, -0.36);
const tbS = makeBox(0.95, 0.48, 0.08, tbCol, { themeKey: 'green' }); tbS.position.set(0, 0.26,  0.36);
const tbW = makeBox(0.08, 0.48, 0.68, tbCol, { themeKey: 'green' }); tbW.position.set(-0.44, 0.26, 0);
const tbE = makeBox(0.08, 0.48, 0.68, tbCol, { themeKey: 'green' }); tbE.position.set( 0.44, 0.26, 0);
// Toys peeking out of the chest
const toyBall = makeSphere(0.13, '#ff6b9d', { themeKey: 'pink' }); toyBall.position.set(-0.16, 0.2, 0.02);
const toyBlock = makeBox(0.16, 0.16, 0.16, '#facc15'); toyBlock.position.set(0.18, 0.18, -0.08);
toyBlock.rotation.y = 0.4;
const toyBoxLidPivot = new THREE.Group();
toyBoxLidPivot.position.set(0, 0.5, -0.4);
const toyBoxLid = makeBox(1.0, 0.07, 0.84, '#1f9e54', { themeKey: 'green' });
toyBoxLid.position.set(0, 0, 0.42);
toyBoxLidPivot.add(toyBoxLid);
toyBox.add(tbN, tbS, tbW, tbE, toyBall, toyBlock, toyBoxLidPivot);
toyBox.position.set(3.35, FLOOR2_Y + 0.04, 1.85);
floor2Group.add(toyBox);
tagFurniture(toyBox, 'Toy Box (Click to open!)', 'bedroom', 'Click the lid to open it, then put a toy IN the toy box!', { action: 'toybox' });

// Tall Wardrobe with swinging doors and hanging clothes (click to open)
const wardrobe = new THREE.Group();
const wBody = makeBox(1.15, 2.25, 0.72, '#a78bfa'); wBody.position.y = 1.12;
const wBack = makeBox(1.04, 2.1, 0.05, '#ddd6fe', { outline: false }); wBack.position.set(0, 1.12, -0.32);
const wRod = makeCyl(0.025, 0.025, 0.98, 8, '#94a3b8'); wRod.rotation.z = Math.PI / 2; wRod.position.set(0, 1.75, -0.16);
['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#ec4899'].forEach((c, i) => {
  const shirt = makeRoundBox(0.26, 0.62, 0.09, 0.03, c, { outline: false });
  shirt.position.set(-0.4 + i * 0.2, 1.3, -0.16);
  wardrobe.add(shirt);
});
const wShelf = makeBox(1.02, 0.05, 0.6, '#c4b5fd', { outline: false }); wShelf.position.set(0, 0.45, -0.02);
const wShoesL = makeRoundBox(0.18, 0.12, 0.3, 0.04, '#334155'); wShoesL.position.set(-0.22, 0.56, 0.02);
const wShoesR = wShoesL.clone(); wShoesR.position.x = 0.14;
wardrobe.add(wBody, wBack, wRod, wShelf, wShoesL, wShoesR);

const wardrobeDoorL = new THREE.Group();
wardrobeDoorL.position.set(-0.57, 1.12, 0.36);
const wPanelL = makeRoundBox(0.55, 2.2, 0.06, 0.03, '#a78bfa'); wPanelL.position.x = 0.28;
const wHandleL = makeSphere(0.045, '#fef08a'); wHandleL.position.set(0.5, 0, 0.06);
wardrobeDoorL.add(wPanelL, wHandleL);
const wardrobeDoorR = new THREE.Group();
wardrobeDoorR.position.set(0.57, 1.12, 0.36);
const wPanelR = makeRoundBox(0.55, 2.2, 0.06, 0.03, '#a78bfa'); wPanelR.position.x = -0.28;
const wHandleR = makeSphere(0.045, '#fef08a'); wHandleR.position.set(-0.5, 0, 0.06);
wardrobeDoorR.add(wPanelR, wHandleR);
wardrobe.add(wardrobeDoorL, wardrobeDoorR);
wardrobe.position.set(6.65, FLOOR2_Y + 0.04, 1.85);
floor2Group.add(wardrobe);
tagFurniture(wardrobe, 'Wardrobe (Click to open!)', 'bedroom', 'Click the doors to open the wardrobe, or place an item NEXT TO it.', { action: 'wardrobe' });

// ---------- CUTAWAY GABLE ROOF, CHIMNEY & WEATHER VANE ----------
// Only the rear slope is built so the dollhouse interior stays visible from the front.
const roofEaveY = FLOOR2_Y + 3.35;
const roofRidgeY = FLOOR2_Y + 4.55;
const roofEaveZ = -3.75;
const roofRidgeZ = 0.05;
const roofSlope = Math.hypot(roofRidgeZ - roofEaveZ, roofRidgeY - roofEaveY);
const roofAngle = Math.atan2(roofRidgeY - roofEaveY, roofRidgeZ - roofEaveZ);

const roofPanel = makeBox(16.0, 0.22, roofSlope + 0.2, '#ffffff', {
  map: texRoof,
  outline: false,
  outlineOpacity: 0.3
});
roofPanel.position.set(0, (roofEaveY + roofRidgeY) / 2 + 0.06, (roofEaveZ + roofRidgeZ) / 2);
roofPanel.rotation.x = -roofAngle;
roofGroup.add(roofPanel);

// Warm ceiling board on the visible underside of the slope
const roofSoffit = makeBox(15.9, 0.06, roofSlope - 0.1, '#fff6e6', { outline: false, castShadow: false });
roofSoffit.position.set(0, (roofEaveY + roofRidgeY) / 2 - 0.1, (roofEaveZ + roofRidgeZ) / 2);
roofSoffit.rotation.x = -roofAngle;
roofGroup.add(roofSoffit);

// ridge cap + front fascia board
const roofRidge = makeBox(16.2, 0.16, 0.5, '#b04a38');
roofRidge.position.set(0, roofRidgeY + 0.18, roofRidgeZ - 0.02);
roofGroup.add(roofRidge);
const roofFascia = makeBox(16.1, 0.3, 0.18, '#fffaf0');
roofFascia.position.set(0, roofRidgeY - 0.02, roofRidgeZ + 0.12);
roofGroup.add(roofFascia);

// cream bargeboards running down the slope at both gable ends
[-1, 1].forEach(side => {
  const barge = makeBox(0.18, 0.26, roofSlope + 0.18, '#fffaf0', { outline: false });
  barge.position.set(side * 7.98, (roofEaveY + roofRidgeY) / 2 + 0.05, (roofEaveZ + roofRidgeZ) / 2);
  barge.rotation.x = -roofAngle;
  roofGroup.add(barge);
});

// Gable end triangles
const gablePositions = [];
[-1, 1].forEach(side => {
  const gx = side * 7.6;
  gablePositions.push(
    gx, roofEaveY, roofEaveZ,
    gx, roofRidgeY, roofRidgeZ,
    gx, roofEaveY, roofRidgeZ
  );
});
const gableGeo = new THREE.BufferGeometry();
gableGeo.setAttribute('position', new THREE.Float32BufferAttribute(gablePositions, 3));
gableGeo.computeVertexNormals();
const gable = new THREE.Mesh(
  gableGeo,
  stdMat('#fffaf0', { side: THREE.DoubleSide, roughness: 0.8 })
);
gable.castShadow = true;
gable.receiveShadow = true;
roofGroup.add(gable);

// Brick chimney + cap
const chimney = makeBox(0.9, 1.8, 0.9, '#ffffff', { map: texBrick });
chimney.position.set(-5.4, roofEaveY + 0.85, -2.4);
roofGroup.add(chimney);
const chimneyCap = makeBox(1.05, 0.16, 1.05, '#9a9a9a');
chimneyCap.position.set(-5.4, roofEaveY + 1.78, -2.4);
roofGroup.add(chimneyCap);

// Chimney smoke
createEmitter({
  parent: roofGroup,
  origin: [-5.4, roofEaveY + 1.9, -2.4],
  count: 10,
  color: '#eef2f6',
  size: 0.55,
  rise: 1.9,
  spread: 0.3,
  life: 4.2,
  opacity: 0.3,
  drift: [0.45, 0, 0.1]
});

// Weather vane on the ridge
const vane = new THREE.Group();
const vanePole = makeCyl(0.025, 0.025, 0.7, 6, '#4b5563');
vanePole.position.y = 0.35;
const vaneArrow = makeBox(0.5, 0.04, 0.04, '#4b5563', { outline: false });
vaneArrow.position.y = 0.7;
const vaneTail = makeBox(0.14, 0.18, 0.03, '#4b5563', { outline: false });
vaneTail.position.set(-0.2, 0.7, 0);
const vaneBall = makeSphere(0.05, '#ffd43b', { outline: false });
vaneBall.position.y = 0.74;
vane.add(vanePole, vaneArrow, vaneTail, vaneBall);
vane.position.set(2.6, roofRidgeY + 0.2, roofRidgeZ);
roofGroup.add(vane);

// ==================== 12 SCULPTED CARTOON-REALISTIC 3D ITEMS ====================
const itemMeshes = {};
const clickableItems = [];

function createItemModel(def) {
  const g = new THREE.Group();
  const parts = {};

  if (def.id === 'cat') {
    const body = makeSphere(0.26, '#fb923c'); body.scale.set(0.95, 0.85, 1.25); body.position.set(0, 0.24, 0);
    const head = makeSphere(0.22, '#fb923c'); head.position.set(0, 0.52, 0.22);
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 6), stdMat('#ea580c')); earL.position.set(-0.13, 0.72, 0.22);
    const earR = earL.clone(); earR.position.x = 0.13;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 16), stdMat('#ef4444')); collar.rotation.x = Math.PI / 2; collar.position.set(0, 0.38, 0.18);
    const eyeL = makeSphere(0.035, '#0f172a'); eyeL.position.set(-0.08, 0.55, 0.41);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.08;
    const nose = makeSphere(0.028, '#fda4af'); nose.position.set(0, 0.5, 0.43);
    const tail = makeCyl(0.04, 0.04, 0.38, 8, '#ea580c'); tail.position.set(0, 0.42, -0.34); tail.rotation.x = -0.45;
    g.add(body, head, earL, earR, collar, eyeL, eyeR, nose, tail);
    parts.tail = tail; parts.earL = earL; parts.earR = earR;
    parts.body = body; parts.head = head; parts.eyes = [eyeL, eyeR]; parts.pet = 'cat';
  } else if (def.id === 'puppy') {
    const body = makeSphere(0.26, '#fde68a'); body.scale.set(0.95, 0.82, 1.28); body.position.set(0, 0.23, 0);
    const head = makeSphere(0.22, '#fde68a'); head.position.set(0, 0.5, 0.24);
    const snout = makeSphere(0.11, '#fef9c3'); snout.position.set(0, 0.46, 0.42);
    const nose = makeSphere(0.04, '#1e293b'); nose.position.set(0, 0.49, 0.51);
    const earL = makeSphere(0.12, '#92400e'); earL.scale.set(0.45, 1.25, 0.7); earL.position.set(-0.21, 0.48, 0.22);
    const earR = earL.clone(); earR.position.x = 0.21;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 16), stdMat('#3b82f6')); collar.rotation.x = Math.PI / 2; collar.position.set(0, 0.36, 0.18);
    const eyeL = makeSphere(0.035, '#0f172a'); eyeL.position.set(-0.09, 0.55, 0.41);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.09;
    const tail = makeCyl(0.035, 0.04, 0.26, 8, '#92400e'); tail.position.set(0, 0.36, -0.34); tail.rotation.x = -0.5;
    g.add(body, head, snout, nose, earL, earR, collar, eyeL, eyeR, tail);
    parts.tail = tail; parts.earL = earL; parts.earR = earR;
    parts.body = body; parts.head = head; parts.eyes = [eyeL, eyeR]; parts.pet = 'puppy';
  } else if (def.id === 'ball') {
    const ballGroup = new THREE.Group();
    const base = makeSphere(0.3, '#ffffff'); base.position.y = 0.3;
    ballGroup.add(base);
    [[0, 0.3, 0.27], [0, 0.3, -0.27], [0.27, 0.3, 0], [-0.27, 0.3, 0], [0, 0.57, 0]].forEach(([x, y, z]) => {
      const patch = makeSphere(0.09, '#1e293b'); patch.position.set(x, y, z); ballGroup.add(patch);
    });
    g.add(ballGroup);
    parts.ball = ballGroup;
  } else if (def.id === 'backpack') {
    const main = makeBox(0.46, 0.56, 0.28, '#3b82f6'); main.position.y = 0.3;
    const topRound = makeCyl(0.14, 0.14, 0.46, 12, '#3b82f6'); topRound.rotation.z = Math.PI / 2; topRound.position.y = 0.56;
    const pocket = makeBox(0.36, 0.24, 0.12, '#facc15'); pocket.position.set(0, 0.2, 0.17);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 12, Math.PI), stdMat('#1d4ed8')); handle.position.y = 0.68;
    g.add(main, topRound, pocket, handle);
    parts.pocket = pocket;
  } else if (def.id === 'duck') {
    const body = makeSphere(0.25, '#facc15'); body.scale.set(1, 0.78, 1.25); body.position.y = 0.2;
    const head = makeSphere(0.18, '#facc15'); head.position.set(0, 0.46, 0.2);
    const bill = makeSphere(0.1, '#f97316'); bill.scale.set(1.1, 0.45, 1.25); bill.position.set(0, 0.43, 0.38);
    const wingL = makeSphere(0.14, '#eab308'); wingL.scale.set(0.35, 0.75, 1.2); wingL.position.set(-0.24, 0.22, -0.02);
    const wingR = wingL.clone(); wingR.position.x = 0.24;
    const eyeL = makeSphere(0.03, '#0f172a'); eyeL.position.set(-0.08, 0.51, 0.34);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.08;
    g.add(body, head, bill, wingL, wingR, eyeL, eyeR);
    parts.head = head; parts.body = body; parts.bill = bill;
    parts.wings = [wingL, wingR]; parts.eyes = [eyeL, eyeR];
  } else if (def.id === 'bear') {
    const body = makeSphere(0.24, '#a16207'); body.position.y = 0.24;
    const belly = makeSphere(0.16, '#fde68a'); belly.position.set(0, 0.24, 0.14);
    const head = makeSphere(0.2, '#b45309'); head.position.set(0, 0.56, 0);
    const earL = makeSphere(0.085, '#92400e'); earL.position.set(-0.16, 0.73, 0);
    const earR = earL.clone(); earR.position.x = 0.16;
    const snout = makeSphere(0.08, '#fde68a'); snout.position.set(0, 0.52, 0.17);
    const bow = makeBox(0.18, 0.07, 0.06, '#ef4444', { outline: false }); bow.position.set(0, 0.39, 0.18);
    const eyeL = makeSphere(0.028, '#0f172a'); eyeL.position.set(-0.08, 0.6, 0.17);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.08;
    g.add(body, belly, head, earL, earR, snout, bow, eyeL, eyeR);
    parts.head = head; parts.body = body; parts.ears = [earL, earR]; parts.bow = bow;
  } else if (def.id === 'apple') {
    const fruit = makeSphere(0.25, '#dc2626', { roughness: 0.25 }); fruit.scale.set(1.06, 0.94, 1.06); fruit.position.y = 0.24;
    const stem = makeCyl(0.025, 0.03, 0.16, 6, '#713f12'); stem.position.set(0, 0.5, 0); stem.rotation.z = -0.15;
    const leaf = makeSphere(0.1, '#22c55e'); leaf.scale.set(1.2, 0.25, 0.6); leaf.position.set(0.1, 0.52, 0); leaf.rotation.z = 0.35;
    g.add(fruit, stem, leaf);
    parts.fruit = fruit; parts.leaf = leaf;
  } else if (def.id === 'robot') {
    const body = makeBox(0.36, 0.38, 0.26, '#94a3b8', { metalness: 0.35 }); body.position.y = 0.32;
    const head = makeBox(0.32, 0.26, 0.26, '#cbd5e1', { metalness: 0.35 }); head.position.y = 0.68;
    const visor = makeBox(0.24, 0.1, 0.05, '#22d3ee', { outline: false }); visor.position.set(0, 0.68, 0.13);
    const ant = makeCyl(0.018, 0.018, 0.16, 6, '#64748b'); ant.position.y = 0.88;
    const antTip = makeSphere(0.045, '#ef4444'); antTip.position.y = 0.96;
    const legL = makeCyl(0.06, 0.06, 0.16, 8, '#475569'); legL.position.set(-0.1, 0.08, 0);
    const legR = legL.clone(); legR.position.x = 0.1;
    g.add(body, head, visor, ant, antTip, legL, legR);
    parts.head = head; parts.visor = visor; parts.antTip = antTip; parts.eyes = [visor];
  } else if (def.id === 'book') {
    const cover = makeBox(0.46, 0.12, 0.56, '#6366f1'); cover.position.y = 0.07;
    const pages = makeBox(0.42, 0.09, 0.52, '#fef9c3', { outline: false }); pages.position.set(0.02, 0.07, 0);
    const ribbon = makeBox(0.05, 0.03, 0.22, '#ef4444', { outline: false }); ribbon.position.set(0.05, 0.05, 0.32);
    g.add(cover, pages, ribbon);
  } else if (def.id === 'clock') {
    const body = makeCyl(0.24, 0.24, 0.14, 18, '#ef4444'); body.rotation.x = Math.PI / 2; body.position.y = 0.28;
    const face = makeCyl(0.19, 0.19, 0.16, 18, '#ffffff'); face.rotation.x = Math.PI / 2; face.position.y = 0.28;
    const bellL = makeSphere(0.085, '#facc15', { metalness: 0.4 }); bellL.position.set(-0.18, 0.5, 0);
    const bellR = bellL.clone(); bellR.position.x = 0.18;
    const hand1Pivot = new THREE.Group();
    hand1Pivot.position.set(0, 0.28, 0.09);
    const hand1 = makeBox(0.025, 0.12, 0.02, '#0f172a', { outline: false }); hand1.position.y = 0.05;
    hand1Pivot.add(hand1);
    const hand2Pivot = new THREE.Group();
    hand2Pivot.position.set(0, 0.28, 0.095);
    const hand2 = makeBox(0.1, 0.025, 0.02, '#0f172a', { outline: false }); hand2.position.x = 0.04;
    hand2Pivot.add(hand2);
    const centrePin = makeSphere(0.022, '#ef4444', { outline: false }); centrePin.position.set(0, 0.28, 0.11);
    g.add(body, face, bellL, bellR, hand1Pivot, hand2Pivot, centrePin);
    parts.hand1 = hand1Pivot; parts.hand2 = hand2Pivot; parts.bells = [bellL, bellR];
  } else if (def.id === 'mug') {
    const cup = makeCyl(0.18, 0.16, 0.34, 16, '#f8fafc'); cup.position.y = 0.18;
    const cocoa = makeCyl(0.15, 0.15, 0.03, 14, '#78350f'); cocoa.position.y = 0.34;
    const marsh = makeCyl(0.05, 0.05, 0.06, 8, '#ffffff'); marsh.position.set(0.04, 0.36, 0.02);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.032, 8, 14), stdMat('#ff6b9d', { themeKey: 'pink' }));
    handle.position.set(0.19, 0.19, 0);
    g.add(cup, cocoa, marsh, handle);
    createEmitter({
      parent: g,
      origin: [0, 0.4, 0],
      count: 4,
      color: '#ffffff',
      size: 0.16,
      rise: 0.42,
      spread: 0.08,
      life: 1.6,
      opacity: 0.22,
      drift: [0.05, 0, 0]
    });
  } else if (def.id === 'gift') {
    const box = makeBox(0.44, 0.4, 0.44, '#2ed573', { themeKey: 'green' }); box.position.y = 0.2;
    const rib1 = makeBox(0.47, 0.42, 0.09, '#ff6b9d', { themeKey: 'pink', outline: false }); rib1.position.y = 0.2;
    const rib2 = makeBox(0.09, 0.42, 0.47, '#ff6b9d', { themeKey: 'pink', outline: false }); rib2.position.y = 0.2;
    const bowL = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 8, 12), stdMat('#ff6b9d', { themeKey: 'pink' }));
    bowL.position.set(-0.08, 0.46, 0); bowL.rotation.y = 0.4;
    const bowR = bowL.clone(); bowR.position.x = 0.08; bowR.rotation.y = -0.4;
    g.add(box, rib1, rib2, bowL, bowR);
    parts.bow = [bowL, bowR];
  }

  // Selection Halo
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.36, 0.48, 24),
    new THREE.MeshBasicMaterial({ color: 0xff6b9d, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.03;
  halo.visible = false;
  halo.name = 'selectionHalo';
  g.add(halo);

  // Generous Invisible Hitbox
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.88, 0.76), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.42;
  hit.userData.itemId = def.id;
  g.add(hit);
  clickableItems.push(hit);

  g.userData.itemId = def.id;
  g.userData.parts = parts;
  scene.add(g);
  return g;
}

ITEMS_DEF.forEach(def => { itemMeshes[def.id] = createItemModel(def); });

// Ambient life for each item model, driven by elapsed time so it stays in sync
// regardless of frame rate.
function animateItemParts(mesh, t) {
  const p = mesh.userData.parts;
  if (!p) return;

  if (p.pet) {
    const isCat = p.pet === 'cat';
    const speed = isCat ? 2.1 : 6.8;
    p.tail.rotation.z = Math.sin(t * speed) * (isCat ? 0.3 : 0.5);
    p.tail.rotation.x = -0.45 + Math.cos(t * speed) * 0.12;
    p.earL.rotation.z = Math.sin(t * 1.6) * 0.1;
    p.earR.rotation.z = -Math.sin(t * 1.6) * 0.1;
    p.head.rotation.y = Math.sin(t * 0.7) * 0.2;
    p.head.rotation.x = Math.sin(t * 1.1) * 0.04;
  }
  if (p.ball) {
    p.ball.rotation.x = t * 0.65;
    p.ball.rotation.z = Math.sin(t * 0.9) * 0.12;
  }
  if (p.wings) {
    p.wings[0].rotation.z = Math.sin(t * 3.2) * 0.14;
    p.wings[1].rotation.z = -Math.sin(t * 3.2) * 0.14;
    p.head.rotation.y = Math.sin(t * 0.6) * 0.26;
  }
  if (p.ears) {
    p.ears[0].rotation.z = Math.sin(t * 1.4) * 0.12;
    p.ears[1].rotation.z = -Math.sin(t * 1.4) * 0.12;
    p.head.rotation.z = Math.sin(t * 0.8) * 0.06;
  }
  if (p.leaf) p.leaf.rotation.z = 0.35 + Math.sin(t * 1.7) * 0.16;
  if (p.visor) {
    p.visor.scale.x = 1 + Math.sin(t * 2.6) * 0.05;
    p.head.rotation.y = Math.sin(t * 0.9) * 0.15;
  }
  if (p.antTip) p.antTip.scale.setScalar(1 + Math.sin(t * 4) * 0.18);
  if (p.hand1) p.hand1.rotation.z = -t * 2.6;
  if (p.hand2) p.hand2.rotation.z = -t * 0.22;
  if (p.bow) {
    const bows = Array.isArray(p.bow) ? p.bow : [p.bow];
    bows.forEach((b, i) => { b.rotation.z = (i % 2 ? -1 : 1) * Math.sin(t * 2) * 0.1; });
  }
  if (p.pocket) p.pocket.position.z = 0.17 + Math.sin(t * 1.2) * 0.006;
}

// ==================== 3D EXPLORER CHARACTER ====================
const explorerGroup = new THREE.Group();
const exBody = makeCyl(0.22, 0.26, 0.62, 14, '#4dabf7', { themeKey: 'blue' }); exBody.position.y = 0.64;
const exHead = makeSphere(0.24, '#fde68a'); exHead.position.y = 1.18;
const exHair = makeSphere(0.25, '#451a03'); exHair.scale.set(1.02, 0.62, 1.02); exHair.position.set(0, 1.29, -0.02);
const exEyeL = makeSphere(0.032, '#0f172a'); exEyeL.position.set(-0.08, 1.19, 0.21);
const exEyeR = exEyeL.clone(); exEyeR.position.x = 0.08;
const exPack = makeBox(0.32, 0.38, 0.16, '#ff9f43', { themeKey: 'orange' }); exPack.position.set(0, 0.72, -0.25);
const exArmL = makeCyl(0.06, 0.055, 0.44, 8, '#fde68a'); exArmL.position.set(-0.27, 0.82, 0); exArmL.rotation.z = -0.18;
const exArmR = exArmL.clone(); exArmR.position.x = 0.27; exArmR.rotation.z = 0.18;
const exLegL = makeCyl(0.075, 0.07, 0.36, 8, '#1e293b'); exLegL.position.set(-0.1, 0.18, 0);
const exLegR = makeCyl(0.075, 0.07, 0.36, 8, '#1e293b'); exLegR.position.set( 0.1, 0.18, 0);
explorerGroup.add(exBody, exHead, exHair, exEyeL, exEyeR, exPack, exArmL, exArmR, exLegL, exLegR);
explorerGroup.position.set(...NAV_NODES[state.explorerNode].pos);
scene.add(explorerGroup);

// Explorer Walking Path Queue
let explorerWaypoints = [];
let explorerMoving = false;
let stepTimer = 0;

function walkExplorerTo(targetNodeKey, customPhrase = null) {
  const fromKey = state.explorerNode;
  if (fromKey === targetNodeKey && !explorerMoving) return;

  const fromNode = NAV_NODES[fromKey];
  const toNode = NAV_NODES[targetNodeKey];
  const fromFloor = fromKey === 'hallway' || fromKey === 'living' || fromKey === 'kitchen' ? 1 : 2;
  const toFloor = targetNodeKey === 'landing' || targetNodeKey === 'bathroom' || targetNodeKey === 'bedroom' ? 2 : 1;

  const pts = [];
  if (fromFloor !== toFloor) {
    if (fromFloor === 1) {
      if (fromKey !== 'hallway') pts.push(new THREE.Vector3(...NAV_NODES.hallway.pos));
      STAIR_PATH_UP.forEach(p => pts.push(p.clone()));
      if (targetNodeKey !== 'landing') pts.push(new THREE.Vector3(...NAV_NODES.landing.pos));
    } else {
      if (fromKey !== 'landing') pts.push(new THREE.Vector3(...NAV_NODES.landing.pos));
      [...STAIR_PATH_UP].reverse().forEach(p => pts.push(p.clone()));
      if (targetNodeKey !== 'hallway') pts.push(new THREE.Vector3(...NAV_NODES.hallway.pos));
    }
  } else {
    if (fromFloor === 1 && fromKey !== 'hallway' && targetNodeKey !== 'hallway') {
      pts.push(new THREE.Vector3(...NAV_NODES.hallway.pos));
    }
    if (fromFloor === 2 && fromKey !== 'landing' && targetNodeKey !== 'landing') {
      pts.push(new THREE.Vector3(...NAV_NODES.landing.pos));
    }
  }
  pts.push(new THREE.Vector3(...toNode.pos));

  explorerWaypoints = pts;
  explorerMoving = true;
  state.explorerNode = targetNodeKey;
  saveState();

  // Auto-show both floors if walking to 2nd floor while 1st Floor Only was active
  if (toFloor === 2 && state.floorFilter === '1') setFloorFilter('all');
  if (toFloor === 1 && state.floorFilter === '2') setFloorFilter('all');

  const phrase = customPhrase || toNode.phrase;
  document.getElementById('nav-phrase').textContent = phrase;
  renderNavHUD();
  if (customPhrase) speakText(customPhrase);
}

// ==================== GLOWING PLACEMENT PADS ====================
const spotPads = {};
const clickablePads = [];

SPOTS_DEF.forEach(spot => {
  const padGroup = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x4dabf7, side: THREE.DoubleSide, transparent: true, opacity: 0.88 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.36, 22), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.025;

  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.22, 18),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.4 })
  );
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.015;

  const hitCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.32, 12), new THREE.MeshBasicMaterial({ visible: false }));
  hitCyl.position.y = 0.15;
  hitCyl.userData.spotId = spot.id;

  padGroup.add(ring, disc, hitCyl);
  padGroup.position.set(...spot.pos);
  padGroup.userData = { spot, ringMat };
  scene.add(padGroup);

  spotPads[spot.id] = padGroup;
  clickablePads.push(hitCyl);
});

// ==================== 2D PROJECTED ROOM LABELS ====================
const roomLabelAnchors = [
  { key: 'living',   floor: 1, text: '1F · Living Room (Left)',  pos: new THREE.Vector3(-5.0, 2.95, -2.6) },
  { key: 'hallway',  floor: 1, text: '1F · Hallway & Stairs',    pos: new THREE.Vector3( 0.0, 2.95, -2.6) },
  { key: 'kitchen',  floor: 1, text: '1F · Kitchen (Right)',     pos: new THREE.Vector3( 5.0, 2.95, -2.6) },
  { key: 'bathroom', floor: 2, text: '2F · Bathroom (Left)',     pos: new THREE.Vector3(-5.0, FLOOR2_Y + 2.85, -2.6) },
  { key: 'landing',  floor: 2, text: '2F · Upstairs Landing',    pos: new THREE.Vector3( 0.0, FLOOR2_Y + 2.85, -2.6) },
  { key: 'bedroom',  floor: 2, text: '2F · Bedroom (Right)',     pos: new THREE.Vector3( 5.0, FLOOR2_Y + 2.85, -2.6) }
];

const roomLabelEls = roomLabelAnchors.map(a => {
  const el = document.createElement('div');
  el.className = 'room-tag';
  el.textContent = a.text;
  roomLabelsLayer.appendChild(el);
  return { ...a, el };
});

function updateRoomLabels() {
  const w = stageEl.clientWidth, h = stageEl.clientHeight;
  roomLabelEls.forEach(item => {
    const floorHidden = (state.floorFilter === '1' && item.floor === 2) || (state.floorFilter === '2' && item.floor === 1);
    if (!state.showLabels || floorHidden) { item.el.style.display = 'none'; return; }
    const v = item.pos.clone().project(camera);
    if (v.z > 1) { item.el.style.display = 'none'; return; }
    item.el.style.display = 'block';
    item.el.style.left = `${(v.x * 0.5 + 0.5) * w}px`;
    item.el.style.top = `${(-v.y * 0.5 + 0.5) * h}px`;
  });
}

// ==================== ANIMATION & FLOOR VISIBILITY ====================
const activeItemAnims = {};
let cameraAnim = null;
controls.addEventListener('start', () => { cameraAnim = null; });

function setFloorFilter(f) {
  state.floorFilter = f;
  saveState();
  floor1Group.visible = (f === 'all' || f === '1');
  floor2Group.visible = (f === 'all' || f === '2');
  roofGroup.visible = (f === 'all' || f === '2');

  document.querySelectorAll('.floor-btn').forEach(btn => {
    const active = btn.dataset.floor === f;
    btn.classList.toggle('btn-active-blue', active);
    if (!active) { btn.style.background = 'transparent'; btn.style.color = 'var(--ink)'; btn.style.border = 'none'; }
    else { btn.style.borderWidth = '2px'; }
  });

  updateItemAndPadVisibility();
  updateRoomLabels();
}

function setCameraMode(mode) {
  state.cameraMode = mode;
  saveState();
  const isDoll = mode === 'dollhouse';
  controls.enabled = isDoll;

  const dBtn = document.getElementById('cam-dollhouse');
  const wBtn = document.getElementById('cam-walk');
  dBtn.classList.toggle('btn-active-pink', isDoll);
  wBtn.classList.toggle('btn-active-pink', !isDoll);
  if (isDoll) {
    wBtn.style.background = 'transparent'; wBtn.style.color = 'var(--ink)'; wBtn.style.border = 'none';
    dBtn.style.border = '2px solid var(--line)';
  } else {
    dBtn.style.background = 'transparent'; dBtn.style.color = 'var(--ink)'; dBtn.style.border = 'none';
    wBtn.style.border = '2px solid var(--line)';
  }
}

function flyCameraToRoom(roomKey) {
  state.activeRoom = roomKey;
  const meta = ROOM_META[roomKey] || ROOM_META.all;
  // Isolate the matching floor so the upstairs slab never hides a downstairs room.
  setFloorFilter(meta.floor === 1 || meta.floor === 2 ? String(meta.floor) : 'all');

  if (state.cameraMode === 'dollhouse') {
    cameraAnim = {
      toPos: new THREE.Vector3(...meta.camPos),
      toTarget: new THREE.Vector3(...meta.target)
    };
  }
  document.querySelectorAll('.room-btn').forEach(btn => {
    const active = btn.dataset.room === roomKey;
    btn.classList.toggle('btn-active-orange', active);
    if (!active) { btn.style.background = 'var(--card)'; btn.style.color = 'var(--ink)'; }
  });
}

function snapItemsToState() {
  ITEMS_DEF.forEach(def => {
    const spot = SPOTS_DEF.find(s => s.id === state.itemPositions[def.id]) || SPOTS_DEF[0];
    itemMeshes[def.id].position.set(...spot.pos);
  });
}

function moveItemToSpot(itemId, targetSpotId, animate = true) {
  const prevSpotId = state.itemPositions[itemId];
  if (prevSpotId === targetSpotId) return;

  const occupantId = Object.keys(state.itemPositions).find(id => id !== itemId && state.itemPositions[id] === targetSpotId);
  if (occupantId) {
    state.itemPositions[occupantId] = prevSpotId;
    const prevSpot = SPOTS_DEF.find(s => s.id === prevSpotId);
    if (animate && prevSpot) {
      activeItemAnims[occupantId] = { from: itemMeshes[occupantId].position.clone(), to: new THREE.Vector3(...prevSpot.pos), t: 0, duration: 0.45 };
    } else if (prevSpot) {
      itemMeshes[occupantId].position.set(...prevSpot.pos);
    }
  }

  state.itemPositions[itemId] = targetSpotId;
  const targetSpot = SPOTS_DEF.find(s => s.id === targetSpotId);
  if (targetSpotId === 'kitchen-in-fridge' && !state.fridgeOpen) toggleFridge(true);
  if (targetSpotId === 'bedroom-in-toybox' && !state.toyBoxOpen) toggleToyBox();

  if (animate && targetSpot) {
    activeItemAnims[itemId] = { from: itemMeshes[itemId].position.clone(), to: new THREE.Vector3(...targetSpot.pos), t: 0, duration: 0.45 };
  } else if (targetSpot) {
    itemMeshes[itemId].position.set(...targetSpot.pos);
  }
  saveState();
  updateItemAndPadVisibility();
}

function toggleFridge(forceState = null) {
  state.fridgeOpen = forceState !== null ? forceState : !state.fridgeOpen;
  saveState();
  playSfx('pop');
  const btn = document.getElementById('btn-fridge-toggle');
  btn.classList.toggle('btn-active-blue', state.fridgeOpen);
  if (!state.fridgeOpen) { btn.style.background = 'var(--card)'; btn.style.color = 'var(--ink)'; }
}

function toggleWardrobe() {
  state.wardrobeOpen = !state.wardrobeOpen;
  saveState();
  playSfx('pop');
}

function toggleToyBox() {
  state.toyBoxOpen = !state.toyBoxOpen;
  saveState();
  playSfx('pop');
}

// ==================== SENTENCE & FILTER HELPERS ====================
const getItemDef = (id) => ITEMS_DEF.find(i => i.id === id);
const getSpotDef = (id) => SPOTS_DEF.find(s => s.id === id);

function getFilteredSpots() {
  const list = SPOTS_DEF.filter(s =>
    state.enabledPreps.includes(s.prep) &&
    (state.enabledRooms.includes(s.room) || s.room === 'hallway')
  );
  return list.length ? list : SPOTS_DEF;
}

function buildSentence(itemId, spotId, includeLocation = true) {
  const item = getItemDef(itemId);
  const spot = getSpotDef(spotId);
  if (!item || !spot) return '';
  const meta = ROOM_META[spot.room];
  return includeLocation
    ? `The ${item.name} is ${spot.prep} ${spot.landmark} (${meta.floorWord}, ${meta.name}).`
    : `The ${item.name} is ${spot.prep} ${spot.landmark}.`;
}

function buildSentenceHTML(itemId, spotId) {
  const item = getItemDef(itemId);
  const spot = getSpotDef(spotId);
  if (!item || !spot) return '';
  const meta = ROOM_META[spot.room];
  return `The <span class="px-1.5 py-0.5 rounded-md border" style="background: var(--orange); color: var(--on-orange); border-color: var(--line);">${item.name}</span> is <span class="px-1.5 py-0.5 rounded-md border uppercase" style="background: var(--pink); color: var(--on-pink); border-color: var(--line);">${spot.prep}</span> ${spot.landmark} <span style="color: var(--ink-muted);">(${meta.floorWord}, ${meta.name})</span>.`;
}

// ==================== VISIBILITY & UI RENDERERS ====================
function updateItemAndPadVisibility() {
  const allowedIds = new Set(getFilteredSpots().map(s => s.id));
  const showPads = state.mode === 'explore' || (state.mode === 'place' && currentMission && !currentMission.solved);
  const blueHex = getToken('--blue') || '#4dabf7';
  const pinkHex = getToken('--pink') || '#ff6b9d';

  SPOTS_DEF.forEach(spot => {
    const pad = spotPads[spot.id];
    const floorOk = state.floorFilter === 'all' || String(spot.floor) === state.floorFilter;
    pad.visible = showPads && allowedIds.has(spot.id) && floorOk;
    const isSelectedSpot = state.mode === 'explore' && state.itemPositions[state.selectedItemId] === spot.id;
    pad.userData.ringMat.color.set(isSelectedSpot ? pinkHex : blueHex);
  });

  ITEMS_DEF.forEach(def => {
    const spot = getSpotDef(state.itemPositions[def.id]);
    const floorOk = !spot || state.floorFilter === 'all' || String(spot.floor) === state.floorFilter;
    itemMeshes[def.id].visible = floorOk;
    const halo = itemMeshes[def.id].getObjectByName('selectionHalo');
    if (halo) {
      halo.visible =
        ((state.mode === 'explore' || state.mode === 'place') && state.selectedItemId === def.id) ||
        (state.mode === 'quiz' && currentQuiz && currentQuiz.itemId === def.id);
      halo.material.color.set(pinkHex);
    }
  });
}

function renderNavHUD() {
  const node = NAV_NODES[state.explorerNode];
  document.getElementById('nav-location-badge').textContent = node.label;
  const btnsEl = document.getElementById('nav-buttons');
  btnsEl.innerHTML = node.actions.map((a, idx) => `
    <button data-nav-idx="${idx}" class="btn-chunky px-2 py-1 text-[11px]" style="background: var(--card); color: var(--ink);">${a.text}</button>
  `).join('');
  btnsEl.querySelectorAll('[data-nav-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      const act = node.actions[Number(btn.dataset.navIdx)];
      playSfx('pop');
      walkExplorerTo(act.target, act.say);
    });
  });
}

function updateSentenceBanner() {
  const badge = document.getElementById('banner-badge');
  const text = document.getElementById('banner-text');

  if (state.mode === 'explore') {
    badge.textContent = 'Sentence';
    badge.style.background = 'var(--blue)'; badge.style.color = 'var(--on-blue)';
    const spotId = state.itemPositions[state.selectedItemId];
    if (state.hideSentence) {
      text.innerHTML = `<span style="color: var(--ink-muted);">Hidden for speaking! Ask: <b>"Where is the ${getItemDef(state.selectedItemId).name}?"</b></span>`;
    } else {
      text.innerHTML = buildSentenceHTML(state.selectedItemId, spotId);
    }
  } else if (state.mode === 'place' && currentMission) {
    badge.textContent = 'Mission';
    badge.style.background = 'var(--pink)'; badge.style.color = 'var(--on-pink)';
    const item = getItemDef(currentMission.itemId);
    const spot = getSpotDef(currentMission.spotId);
    const meta = ROOM_META[spot.room];
    text.innerHTML = (state.placeListenOnly && !currentMission.solved)
      ? `<span style="color: var(--ink-muted);">Listening Challenge! Click <b>Listen</b> and place the item.</span>`
      : `Go ${meta.floorWord} to the <b>${meta.name}</b> (${meta.sideWord}) &amp; put the <b>${item.name}</b> <span class="uppercase underline">${spot.prep}</span> ${spot.landmark}!`;
  } else if (state.mode === 'quiz' && currentQuiz) {
    badge.textContent = 'Quiz';
    badge.style.background = 'var(--orange)'; badge.style.color = 'var(--on-orange)';
    const item = getItemDef(currentQuiz.itemId);
    const spot = getSpotDef(currentQuiz.spotId);
    text.innerHTML = currentQuiz.solved
      ? buildSentenceHTML(currentQuiz.itemId, currentQuiz.spotId)
      : `The <b>${item.name}</b> is <span class="px-2 py-0.5 rounded border-2 font-mono-kk" style="border-color: var(--line); background: var(--card);">_____</span> ${spot.landmark}.`;
  } else if (state.mode === 'navigate' && currentNavMission) {
    badge.textContent = 'Directions';
    badge.style.background = 'var(--green)'; badge.style.color = 'var(--on-green)';
    text.innerHTML = currentNavMission.solved
      ? `🎉 Found it! ${buildSentenceHTML(currentNavMission.itemId, currentNavMission.spotId)}`
      : currentNavMission.text;
  }
}

function renderExplorePanel() {
  const container = document.getElementById('explore-item-list');
  container.innerHTML = ITEMS_DEF.map(def => {
    const spot = getSpotDef(state.itemPositions[def.id]);
    const selected = state.selectedItemId === def.id;
    return `
      <button data-select-item="${def.id}" class="btn-chunky text-left px-2 py-1.5 flex items-center gap-1.5 ${selected ? 'btn-active-pink' : ''}"
        style="${selected ? '' : 'background: var(--card); color: var(--ink);'}">
        <span class="text-lg leading-none">${def.emoji}</span>
        <div class="min-w-0 flex-1 leading-tight">
          <div class="font-display font-bold text-xs capitalize truncate">${def.name}</div>
          <div class="text-[10px] font-bold truncate" style="opacity: 0.85;">${spot.prep} ${spot.landmark}</div>
        </div>
      </button>
    `;
  }).join('');
  container.querySelectorAll('[data-select-item]').forEach(btn => {
    btn.addEventListener('click', () => selectItem(btn.dataset.selectItem, true));
  });
}

function selectItem(itemId, focusRoom = false) {
  state.selectedItemId = itemId;
  playSfx('pop');
  const def = getItemDef(itemId);
  const spot = getSpotDef(state.itemPositions[itemId]);

  if (state.mode === 'explore') {
    const meta = ROOM_META[spot.room];
    document.getElementById('inspector-room').textContent = `${meta.floor}F · ${meta.name}`;
    document.getElementById('inspector-title').textContent = `${def.emoji} ${def.name.replace(/\b\w/g, c => c.toUpperCase())}`;
    document.getElementById('inspector-desc').textContent = `Currently ${spot.prep} ${spot.landmark} (${meta.floorWord}). Click any glowing ring to move it!`;
    if (focusRoom) flyCameraToRoom(spot.room);
  }

  renderExplorePanel();
  renderPlaceItemPicker();
  updateItemAndPadVisibility();
  updateSentenceBanner();
}

// ==================== MODE 2: PLACE IT! ====================
function startNewMission() {
  const spots = getFilteredSpots();
  const item = ITEMS_DEF[Math.floor(Math.random() * ITEMS_DEF.length)];
  const candidates = spots.filter(s => s.id !== state.itemPositions[item.id]);
  const targetSpot = candidates[Math.floor(Math.random() * candidates.length)] || spots[0];

  currentMission = { itemId: item.id, spotId: targetSpot.id, solved: false };
  setFloorFilter('all');
  flyCameraToRoom('all');
  renderPlacePanel();
  updateItemAndPadVisibility();
  updateSentenceBanner();
  if (state.placeListenOnly) {
    const meta = ROOM_META[targetSpot.room];
    speakText(`Go ${meta.floorWord} to the ${meta.name} ${meta.sideWord} and put the ${item.name} ${targetSpot.prep} ${targetSpot.landmark}.`);
  }
}

function renderPlaceItemPicker() {
  const container = document.getElementById('place-item-picker');
  container.innerHTML = ITEMS_DEF.map(def => {
    const selected = state.selectedItemId === def.id;
    return `
      <button data-pick-item="${def.id}" class="btn-chunky px-2 py-1 text-[11px] flex items-center gap-1 ${selected ? 'btn-active-blue' : ''}"
        style="${selected ? '' : 'background: var(--card); color: var(--ink);'}">
        <span>${def.emoji}</span>
        <span class="capitalize truncate">${def.name}</span>
      </button>
    `;
  }).join('');
  container.querySelectorAll('[data-pick-item]').forEach(btn => {
    btn.addEventListener('click', () => selectItem(btn.dataset.pickItem, false));
  });
}

function renderPlacePanel() {
  document.getElementById('place-score').textContent = state.placeScore;
  document.getElementById('place-streak').textContent = state.placeStreak;
  document.getElementById('btn-place-listen-only').textContent = state.placeListenOnly ? 'Show Text' : 'Hide Text';
  const promptEl = document.getElementById('place-prompt');
  const feedbackEl = document.getElementById('place-feedback');
  if (!currentMission) return;
  const item = getItemDef(currentMission.itemId);
  const spot = getSpotDef(currentMission.spotId);
  const meta = ROOM_META[spot.room];

  promptEl.innerHTML = (state.placeListenOnly && !currentMission.solved)
    ? `<span style="color: var(--ink-muted);">🎧 Listen carefully and place the item in the 2-story house!</span>`
    : `Go <b>${meta.floorWord}</b> to the <b>${meta.name}</b> (${meta.sideWord}) and put the <span style="color: var(--blue);">${item.emoji} ${item.name}</span> <span class="uppercase underline" style="color: var(--pink);">${spot.prep}</span> ${spot.landmark}!`;

  if (!currentMission.solved) feedbackEl.classList.add('hidden');
  renderPlaceItemPicker();
}

function handlePlaceAttempt(spotId) {
  if (!currentMission || currentMission.solved) return;
  const chosenItem = getItemDef(state.selectedItemId);
  const chosenSpot = getSpotDef(spotId);
  const feedbackEl = document.getElementById('place-feedback');

  moveItemToSpot(state.selectedItemId, spotId, true);

  if (state.selectedItemId === currentMission.itemId && spotId === currentMission.spotId) {
    currentMission.solved = true;
    state.placeScore += 10; state.placeStreak += 1; saveState();
    playSfx('success');
    feedbackEl.classList.remove('hidden');
    feedbackEl.style.background = 'var(--green)'; feedbackEl.style.color = 'var(--on-green)';
    feedbackEl.innerHTML = `🎉 Spot on! ${buildSentence(chosenItem.id, spotId, true)}`;
    speakText(`Great job! ${buildSentence(chosenItem.id, spotId, false)}`);
    flyCameraToRoom(chosenSpot.room);
  } else {
    state.placeStreak = 0; saveState();
    playSfx('error');
    feedbackEl.classList.remove('hidden');
    feedbackEl.style.background = 'var(--orange)'; feedbackEl.style.color = 'var(--on-orange)';
    feedbackEl.innerHTML = (state.selectedItemId !== currentMission.itemId)
      ? `Oops! You moved the <b>${chosenItem.name}</b>. Pick the <b>${getItemDef(currentMission.itemId).name}</b>!`
      : `Close! You put it <b>${chosenSpot.prep} ${chosenSpot.landmark}</b>. Try again!`;
  }
  renderPlacePanel();
  updateItemAndPadVisibility();
  updateSentenceBanner();
}

// ==================== MODE 3: FIND & SAY QUIZ ====================
function startNewQuiz() {
  const spots = getFilteredSpots();
  const spot = spots[Math.floor(Math.random() * spots.length)];
  const item = ITEMS_DEF[Math.floor(Math.random() * ITEMS_DEF.length)];

  moveItemToSpot(item.id, spot.id, true);
  state.selectedItemId = item.id;

  const pool = state.enabledPreps.length >= 4 ? [...state.enabledPreps] : [...ALL_PREPOSITIONS];
  const distractors = pool.filter(p => p !== spot.prep).sort(() => Math.random() - 0.5).slice(0, 3);
  const choices = [spot.prep, ...distractors].sort(() => Math.random() - 0.5);

  currentQuiz = { itemId: item.id, spotId: spot.id, choices, solved: false };
  setCameraMode('dollhouse');
  flyCameraToRoom(spot.room);
  renderQuizPanel();
  updateItemAndPadVisibility();
  updateSentenceBanner();
}

function renderQuizPanel() {
  document.getElementById('quiz-score').textContent = state.quizScore;
  document.getElementById('quiz-streak').textContent = state.quizStreak;
  document.getElementById('btn-quiz-toggle-choices').textContent = state.quizHideChoices ? 'Show Choices' : 'Hide Choices';
  const choicesEl = document.getElementById('quiz-choices');
  const feedbackEl = document.getElementById('quiz-feedback');
  if (!currentQuiz) return;

  const item = getItemDef(currentQuiz.itemId);
  const spot = getSpotDef(currentQuiz.spotId);
  const meta = ROOM_META[spot.room];
  document.getElementById('quiz-room-badge').textContent = `${meta.floor}F · ${meta.name}`;

  document.getElementById('quiz-question').innerHTML = currentQuiz.solved
    ? `The ${item.emoji} <b>${item.name}</b> is <span class="uppercase px-1.5 py-0.5 rounded-md border" style="background: var(--green); color: var(--on-green); border-color: var(--line);">${spot.prep}</span> ${spot.landmark}.`
    : `Where is the ${item.emoji} <b>${item.name}</b>?<br/><span class="text-xs font-bold" style="color: var(--ink-muted);">It is _____ ${spot.landmark}.</span>`;

  if (!currentQuiz.solved) feedbackEl.classList.add('hidden');

  if (state.quizHideChoices && !currentQuiz.solved) {
    choicesEl.innerHTML = `<button id="btn-quiz-reveal" class="btn-chunky col-span-2 py-2 text-sm" style="background: var(--orange); color: var(--on-orange);">👀 Reveal Answer</button>`;
    document.getElementById('btn-quiz-reveal').addEventListener('click', () => {
      currentQuiz.solved = true; playSfx('success');
      speakText(buildSentence(item.id, spot.id, false));
      renderQuizPanel(); updateSentenceBanner();
    });
  } else {
    choicesEl.innerHTML = currentQuiz.choices.map(prep => {
      let style = 'background: var(--card); color: var(--ink);';
      if (currentQuiz.solved && prep === spot.prep) style = 'background: var(--green); color: var(--on-green);';
      return `<button data-quiz-choice="${prep}" ${currentQuiz.solved ? 'disabled' : ''} class="btn-chunky py-2 px-2 text-xs uppercase" style="${style}">${prep}</button>`;
    }).join('');
    choicesEl.querySelectorAll('[data-quiz-choice]').forEach(btn => {
      btn.addEventListener('click', () => handleQuizChoice(btn.dataset.quizChoice, btn));
    });
  }
}

function handleQuizChoice(prep, btnEl) {
  if (!currentQuiz || currentQuiz.solved) return;
  const spot = getSpotDef(currentQuiz.spotId);
  const item = getItemDef(currentQuiz.itemId);
  const feedbackEl = document.getElementById('quiz-feedback');

  if (prep === spot.prep) {
    currentQuiz.solved = true; state.quizScore += 10; state.quizStreak += 1; saveState();
    playSfx('success');
    feedbackEl.classList.remove('hidden');
    feedbackEl.style.background = 'var(--green)'; feedbackEl.style.color = 'var(--on-green)';
    feedbackEl.textContent = `✅ Correct! ${buildSentence(item.id, spot.id, false)}`;
    speakText(buildSentence(item.id, spot.id, false));
    renderQuizPanel(); updateSentenceBanner();
  } else {
    state.quizStreak = 0; saveState();
    playSfx('error');
    btnEl.style.background = 'var(--orange)'; btnEl.style.color = 'var(--on-orange)'; btnEl.disabled = true;
    feedbackEl.classList.remove('hidden');
    feedbackEl.style.background = 'var(--orange)'; feedbackEl.style.color = 'var(--on-orange)';
    feedbackEl.textContent = `Not "${prep}" — look closely and try again!`;
    document.getElementById('quiz-streak').textContent = state.quizStreak;
  }
}

// ==================== MODE 4: NAVIGATE & FIND ====================
function startNewNavMission() {
  // Reset explorer to 1st Floor Hallway
  explorerWaypoints = [];
  explorerMoving = false;
  state.explorerNode = 'hallway';
  explorerGroup.position.set(...NAV_NODES.hallway.pos);
  renderNavHUD();

  const spots = getFilteredSpots().filter(s => ['living', 'kitchen', 'bathroom', 'bedroom'].includes(s.room));
  const spot = spots[Math.floor(Math.random() * spots.length)] || SPOTS_DEF[0];
  const item = ITEMS_DEF[Math.floor(Math.random() * ITEMS_DEF.length)];
  moveItemToSpot(item.id, spot.id, false);

  const meta = ROOM_META[spot.room];
  const step1 = meta.floor === 2 ? 'Go upstairs, ' : '';
  const dirText = `${step1}go to the ${meta.name.toLowerCase()} ${meta.sideWord}, and click the item ${spot.prep.toUpperCase()} ${spot.landmark}!`;

  currentNavMission = { itemId: item.id, spotId: spot.id, targetRoom: spot.room, text: dirText, solved: false };
  setCameraMode('walk');
  renderNavPanel();
  updateItemAndPadVisibility();
  updateSentenceBanner();
  speakText(dirText);
}

function renderNavPanel() {
  document.getElementById('nav-score').textContent = state.navScore;
  document.getElementById('nav-streak').textContent = state.navStreak;
  if (!currentNavMission) return;
  document.getElementById('nav-mission-prompt').textContent = currentNavMission.text;
  if (!currentNavMission.solved) document.getElementById('nav-feedback').classList.add('hidden');
}

function handleNavItemClick(itemId) {
  if (!currentNavMission || currentNavMission.solved) return;
  const feedbackEl = document.getElementById('nav-feedback');
  const inRightRoom = state.explorerNode === currentNavMission.targetRoom;

  if (!inRightRoom) {
    playSfx('error');
    feedbackEl.classList.remove('hidden');
    feedbackEl.style.background = 'var(--orange)'; feedbackEl.style.color = 'var(--on-orange)';
    feedbackEl.textContent = `Walk the Explorer into the ${ROOM_META[currentNavMission.targetRoom].name} first!`;
    return;
  }

  if (itemId === currentNavMission.itemId) {
    currentNavMission.solved = true;
    state.navScore += 15; state.navStreak += 1; saveState();
    playSfx('success');
    feedbackEl.classList.remove('hidden');
    feedbackEl.style.background = 'var(--green)'; feedbackEl.style.color = 'var(--on-green)';
    feedbackEl.textContent = `🎉 Awesome navigation! ${buildSentence(itemId, currentNavMission.spotId, true)}`;
    speakText(`Awesome! You found the ${getItemDef(itemId).name}!`);
    renderNavPanel(); updateSentenceBanner();
  } else {
    state.navStreak = 0; saveState();
    playSfx('error');
    feedbackEl.classList.remove('hidden');
    feedbackEl.style.background = 'var(--orange)'; feedbackEl.style.color = 'var(--on-orange)';
    feedbackEl.textContent = `That's the ${getItemDef(itemId).name}. Look for the item ${getSpotDef(currentNavMission.spotId).prep} ${getSpotDef(currentNavMission.spotId).landmark}!`;
    document.getElementById('nav-streak').textContent = state.navStreak;
  }
}

// ==================== 3D RAYCASTING (HOVER & CLICK) ====================
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDownPos = { x: 0, y: 0 };
let hoveredPad = null;

function getPointerNDC(e) {
  const rect = renderer.domElement.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
    y: -((e.clientY - rect.top) / rect.height) * 2 + 1,
    lx: e.clientX - rect.left,
    ly: e.clientY - rect.top
  };
}

renderer.domElement.addEventListener('pointerdown', (e) => { pointerDownPos = { x: e.clientX, y: e.clientY }; });

renderer.domElement.addEventListener('pointermove', (e) => {
  const ndc = getPointerNDC(e);
  pointer.set(ndc.x, ndc.y);
  raycaster.setFromCamera(pointer, camera);

  if (hoveredPad) { hoveredPad.scale.set(1, 1, 1); hoveredPad = null; }

  const visItems = clickableItems.filter(h => h.parent.visible);
  const itemHits = raycaster.intersectObjects(visItems);
  if (itemHits.length > 0) {
    const def = getItemDef(itemHits[0].object.userData.itemId);
    renderer.domElement.style.cursor = 'pointer';
    tooltipEl.textContent = `${def.emoji} ${def.name}`;
    tooltipEl.style.left = `${ndc.lx}px`; tooltipEl.style.top = `${ndc.ly}px`; tooltipEl.style.opacity = '1';
    return;
  }

  const visPads = clickablePads.filter(p => p.parent.visible);
  const padHits = raycaster.intersectObjects(visPads);
  if (padHits.length > 0) {
    const padGroup = padHits[0].object.parent;
    hoveredPad = padGroup;
    hoveredPad.scale.set(1.22, 1, 1.22);
    renderer.domElement.style.cursor = 'pointer';
    const spot = padGroup.userData.spot;
    tooltipEl.textContent = state.mode === 'place' ? 'Click to place here!' : `${spot.prep} ${spot.landmark}`;
    tooltipEl.style.left = `${ndc.lx}px`; tooltipEl.style.top = `${ndc.ly}px`; tooltipEl.style.opacity = '1';
    return;
  }

  const visFurn = clickableFurniture.filter(f => {
    let p = f; while (p) { if (!p.visible) return false; p = p.parent; } return true;
  });
  const furnHits = raycaster.intersectObjects(visFurn);
  if (furnHits.length > 0 && state.mode === 'explore') {
    const info = furnHits[0].object.userData.furniture;
    renderer.domElement.style.cursor = 'pointer';
    tooltipEl.textContent = info.label;
    tooltipEl.style.left = `${ndc.lx}px`; tooltipEl.style.top = `${ndc.ly}px`; tooltipEl.style.opacity = '1';
    return;
  }

  renderer.domElement.style.cursor = state.cameraMode === 'dollhouse' ? 'grab' : 'default';
  tooltipEl.style.opacity = '0';
});

renderer.domElement.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) return;

  const ndc = getPointerNDC(e);
  pointer.set(ndc.x, ndc.y);
  raycaster.setFromCamera(pointer, camera);

  // 1. Click 3D Item
  const visItems = clickableItems.filter(h => h.parent.visible);
  const itemHits = raycaster.intersectObjects(visItems);
  if (itemHits.length > 0) {
    const itemId = itemHits[0].object.userData.itemId;
    if (state.mode === 'navigate') {
      handleNavItemClick(itemId);
    } else if (state.mode !== 'quiz') {
      selectItem(itemId, false);
    }
    return;
  }

  // 2. Click Glowing Pad
  const visPads = clickablePads.filter(p => p.parent.visible);
  const padHits = raycaster.intersectObjects(visPads);
  if (padHits.length > 0) {
    const spotId = padHits[0].object.userData.spotId;
    if (state.mode === 'explore') {
      moveItemToSpot(state.selectedItemId, spotId, true);
      playSfx('move');
      renderExplorePanel();
      updateSentenceBanner();
      const def = getItemDef(state.selectedItemId);
      const spot = getSpotDef(spotId);
      const meta = ROOM_META[spot.room];
      document.getElementById('inspector-room').textContent = `${meta.floor}F · ${meta.name}`;
      document.getElementById('inspector-title').textContent = `${def.emoji} ${def.name.replace(/\b\w/g, c => c.toUpperCase())}`;
      document.getElementById('inspector-desc').textContent = buildSentence(def.id, spotId, true);
    } else if (state.mode === 'place') {
      handlePlaceAttempt(spotId);
    }
    return;
  }

  // 3. Click Furniture (Fridge Door or Inspector)
  const visFurn = clickableFurniture.filter(f => {
    let p = f; while (p) { if (!p.visible) return false; p = p.parent; } return true;
  });
  const furnHits = raycaster.intersectObjects(visFurn);
  if (furnHits.length > 0) {
    const info = furnHits[0].object.userData.furniture;
    if (info.isFridge) { toggleFridge(); return; }
    if (info.action === 'wardrobe') { toggleWardrobe(); return; }
    if (info.action === 'toybox') { toggleToyBox(); return; }
    if (state.mode === 'explore') {
      playSfx('pop');
      const meta = ROOM_META[info.roomKey];
      document.getElementById('inspector-room').textContent = `${meta.floor}F · ${meta.name}`;
      document.getElementById('inspector-title').textContent = info.label;
      document.getElementById('inspector-desc').textContent = info.tip;
    }
  }
});

// Keyboard WASD / Arrow Navigation
window.addEventListener('keydown', (e) => {
  if (document.getElementById('setup-modal').classList.contains('flex')) return;
  const map = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
  const dir = map[e.code];
  if (!dir) return;
  const node = NAV_NODES[state.explorerNode];
  const act = node.actions.find(a => a.key === dir);
  if (act) {
    e.preventDefault();
    playSfx('pop');
    walkExplorerTo(act.target, act.say);
  }
});

// ==================== UI CONTROLS & THEME SYNC ====================
function setMode(mode) {
  state.mode = mode; saveState();
  ['explore', 'place', 'quiz', 'navigate'].forEach(m => {
    const btn = document.getElementById(`mode-${m}`);
    const panel = document.getElementById(`panel-${m}`);
    const active = m === mode;
    btn.classList.toggle('btn-active-blue', active);
    if (!active) { btn.style.background = 'var(--card)'; btn.style.color = 'var(--ink)'; }
    panel.classList.toggle('hidden', !active);
    panel.classList.toggle('flex', active);
  });

  if (mode === 'explore') renderExplorePanel();
  else if (mode === 'place') { if (!currentMission) startNewMission(); else renderPlacePanel(); }
  else if (mode === 'quiz') startNewQuiz();
  else if (mode === 'navigate') startNewNavMission();

  updateItemAndPadVisibility();
  updateSentenceBanner();
}

function applyTheme() {
  tokenCache.clear();
  const sync = (list, tok) => { const v = getToken(tok); if (v) list.forEach(m => m.color.set(v)); };
  sync(themeMats.pink, '--pink'); sync(themeMats.orange, '--orange');
  sync(themeMats.green, '--green'); sync(themeMats.blue, '--blue');
  sync(themeMats.outlines, '--line');

  // Sky, fog and clear colour follow the active theme palette
  const bg = new THREE.Color(getToken('--bg-primary') || '#eef4fb');
  const accent = new THREE.Color(getToken('--blue') || '#4dabf7');
  skyUniforms.topColor.value.copy(bg).lerp(accent, 0.55);
  skyUniforms.bottomColor.value.copy(bg).lerp(new THREE.Color('#ffffff'), 0.55);
  if (scene.fog) scene.fog.color.copy(skyUniforms.bottomColor.value);
  renderer.setClearColor(skyUniforms.bottomColor.value);

  updateItemAndPadVisibility();
  if (window.lucide) lucide.createIcons();
}

// --- Quick / Custom workspace mode (defaults to Quick) ---
function getUiMode() {
  try {
    return localStorage.getItem(UI_MODE_KEY) === 'custom' ? 'custom' : 'quick';
  } catch {
    return 'quick';
  }
}

function applyUiMode(mode) {
  const isQuick = mode !== 'custom';
  document.body.classList.toggle('mode-quick', isQuick);
  document.body.classList.toggle('mode-custom', !isQuick);
  document.querySelectorAll('[data-ui-mode]').forEach(btn => {
    const active = btn.dataset.uiMode === mode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  if (window.lucide) lucide.createIcons();
}

function setUiMode(mode) {
  try {
    localStorage.setItem(UI_MODE_KEY, mode);
  } catch (_) {}
  applyUiMode(mode);
}

document.getElementById('mode-explore').addEventListener('click', () => { playSfx('pop'); setMode('explore'); });
document.getElementById('mode-place').addEventListener('click', () => { playSfx('pop'); setMode('place'); });
document.getElementById('mode-quiz').addEventListener('click', () => { playSfx('pop'); setMode('quiz'); });
document.getElementById('mode-navigate').addEventListener('click', () => { playSfx('pop'); setMode('navigate'); });

document.querySelectorAll('[data-ui-mode]').forEach(btn => {
  btn.addEventListener('click', () => { playSfx('pop'); setUiMode(btn.dataset.uiMode); });
});

window.addEventListener('klasskit:theme-change', applyTheme);

const sfxBtn = document.getElementById('btn-sfx');
function updateSfxBtn() {
  sfxBtn.style.background = state.sfx ? 'var(--green)' : 'var(--surface-muted)';
  sfxBtn.style.color = state.sfx ? 'var(--on-green)' : 'var(--ink)';
  sfxBtn.innerHTML = `<i data-lucide="${state.sfx ? 'volume-2' : 'volume-x'}" class="w-4 h-4"></i>`;
  if (window.lucide) lucide.createIcons();
}
sfxBtn.addEventListener('click', () => { state.sfx = !state.sfx; saveState(); updateSfxBtn(); });

document.getElementById('cam-dollhouse').addEventListener('click', () => { playSfx('pop'); setCameraMode('dollhouse'); });
document.getElementById('cam-walk').addEventListener('click', () => { playSfx('pop'); setCameraMode('walk'); });

document.querySelectorAll('.floor-btn').forEach(btn => {
  btn.addEventListener('click', () => { playSfx('pop'); setFloorFilter(btn.dataset.floor); });
});

document.querySelectorAll('.room-btn').forEach(btn => {
  btn.addEventListener('click', () => { playSfx('pop'); setCameraMode('dollhouse'); flyCameraToRoom(btn.dataset.room); });
});

document.getElementById('btn-fridge-toggle').addEventListener('click', () => toggleFridge());
document.getElementById('btn-reset-cam').addEventListener('click', () => { playSfx('pop'); setCameraMode('dollhouse'); setFloorFilter('all'); flyCameraToRoom('all'); });
document.getElementById('btn-labels').addEventListener('click', () => { state.showLabels = !state.showLabels; saveState(); playSfx('pop'); updateRoomLabels(); });

const eyeBtn = document.getElementById('btn-toggle-sentence');
function updateEyeBtn() {
  eyeBtn.innerHTML = `<i data-lucide="${state.hideSentence ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>`;
  if (window.lucide) lucide.createIcons();
}
eyeBtn.addEventListener('click', () => { state.hideSentence = !state.hideSentence; saveState(); playSfx('pop'); updateEyeBtn(); updateSentenceBanner(); });

document.getElementById('btn-speak').addEventListener('click', () => {
  if (state.mode === 'explore') speakText(buildSentence(state.selectedItemId, state.itemPositions[state.selectedItemId], true));
  else if (state.mode === 'place' && currentMission) {
    const s = getSpotDef(currentMission.spotId), m = ROOM_META[s.room];
    speakText(`Go ${m.floorWord} to the ${m.name} ${m.sideWord} and put the ${getItemDef(currentMission.itemId).name} ${s.prep} ${s.landmark}.`);
  } else if (state.mode === 'quiz' && currentQuiz) {
    speakText(currentQuiz.solved ? buildSentence(currentQuiz.itemId, currentQuiz.spotId, false) : `Where is the ${getItemDef(currentQuiz.itemId).name}?`);
  } else if (state.mode === 'navigate' && currentNavMission) {
    speakText(currentNavMission.text);
  }
});

document.getElementById('btn-shuffle-items').addEventListener('click', () => {
  playSfx('move');
  const pool = [...SPOTS_DEF].sort(() => Math.random() - 0.5);
  ITEMS_DEF.forEach((def, i) => {
    const target = pool[i];
    state.itemPositions[def.id] = target.id;
    activeItemAnims[def.id] = { from: itemMeshes[def.id].position.clone(), to: new THREE.Vector3(...target.pos), t: 0, duration: 0.5 };
  });
  saveState(); renderExplorePanel(); updateItemAndPadVisibility(); updateSentenceBanner();
});

// Place It!, Quiz, Navigate Panel Buttons
document.getElementById('btn-place-next').addEventListener('click', () => { playSfx('pop'); startNewMission(); });
document.getElementById('btn-place-speak').addEventListener('click', () => {
  if (!currentMission) return;
  const s = getSpotDef(currentMission.spotId), m = ROOM_META[s.room];
  speakText(`Go ${m.floorWord} to the ${m.name} ${m.sideWord} and put the ${getItemDef(currentMission.itemId).name} ${s.prep} ${s.landmark}.`);
});
document.getElementById('btn-place-hint').addEventListener('click', () => {
  if (!currentMission) return;
  playSfx('pop'); setCameraMode('dollhouse'); flyCameraToRoom(getSpotDef(currentMission.spotId).room);
});
document.getElementById('btn-place-listen-only').addEventListener('click', () => {
  state.placeListenOnly = !state.placeListenOnly; saveState(); renderPlacePanel(); updateSentenceBanner();
});

document.getElementById('btn-quiz-next').addEventListener('click', () => { playSfx('pop'); startNewQuiz(); });
document.getElementById('btn-quiz-toggle-choices').addEventListener('click', () => {
  state.quizHideChoices = !state.quizHideChoices; saveState(); renderQuizPanel();
});

document.getElementById('btn-nav-next').addEventListener('click', () => { playSfx('pop'); startNewNavMission(); });
document.getElementById('btn-nav-speak').addEventListener('click', () => { if (currentNavMission) speakText(currentNavMission.text); });
document.getElementById('btn-nav-reset-pos').addEventListener('click', () => { playSfx('pop'); walkExplorerTo('hallway', 'Back to the first floor hallway.'); });

// ==================== TEACHER SETUP MODAL ====================
const setupModal = document.getElementById('setup-modal');
function renderSetupModal() {
  const prepWrap = document.getElementById('setup-prep-toggles');
  prepWrap.innerHTML = ALL_PREPOSITIONS.map(p => {
    const active = state.enabledPreps.includes(p);
    return `<button data-toggle-prep="${p}" class="btn-chunky px-2.5 py-1 text-xs uppercase ${active ? 'btn-active-pink' : ''}"
      style="${active ? '' : 'background: var(--card); color: var(--ink);'}">${p}</button>`;
  }).join('');
  prepWrap.querySelectorAll('[data-toggle-prep]').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.togglePrep;
      if (state.enabledPreps.includes(p)) { if (state.enabledPreps.length > 1) state.enabledPreps = state.enabledPreps.filter(x => x !== p); }
      else state.enabledPreps.push(p);
      playSfx('pop'); renderSetupModal();
    });
  });

  const roomWrap = document.getElementById('setup-room-toggles');
  roomWrap.innerHTML = ['living', 'kitchen', 'bathroom', 'bedroom'].map(r => {
    const active = state.enabledRooms.includes(r);
    const m = ROOM_META[r];
    return `<button data-toggle-room="${r}" class="btn-chunky px-2.5 py-1.5 text-xs ${active ? 'btn-active-blue' : ''}"
      style="${active ? '' : 'background: var(--card); color: var(--ink);'}">${m.floor}F · ${m.name}</button>`;
  }).join('');
  roomWrap.querySelectorAll('[data-toggle-room]').forEach(btn => {
    btn.addEventListener('click', () => {
      const r = btn.dataset.toggleRoom;
      if (state.enabledRooms.includes(r)) { if (state.enabledRooms.length > 1) state.enabledRooms = state.enabledRooms.filter(x => x !== r); }
      else state.enabledRooms.push(r);
      playSfx('pop'); renderSetupModal();
    });
  });
}

document.getElementById('btn-setup').addEventListener('click', () => {
  playSfx('pop'); renderSetupModal();
  setupModal.classList.remove('hidden'); setupModal.classList.add('flex');
  if (window.lucide) lucide.createIcons();
});
const closeSetup = () => {
  setupModal.classList.add('hidden'); setupModal.classList.remove('flex');
  saveState(); updateItemAndPadVisibility();
  if (state.mode === 'place') startNewMission();
  if (state.mode === 'quiz') startNewQuiz();
  if (state.mode === 'navigate') startNewNavMission();
};
document.getElementById('btn-close-setup').addEventListener('click', closeSetup);
document.getElementById('btn-save-setup').addEventListener('click', () => { playSfx('pop'); closeSetup(); });
document.getElementById('preset-a0').addEventListener('click', () => { state.enabledPreps = ['in', 'on', 'under']; playSfx('pop'); renderSetupModal(); });
document.getElementById('preset-all').addEventListener('click', () => { state.enabledPreps = [...ALL_PREPOSITIONS]; playSfx('pop'); renderSetupModal(); });
document.getElementById('btn-reset-all').addEventListener('click', () => {
  localStorage.removeItem(STORAGE_KEY);
  state = defaultState();
  snapItemsToState();
  explorerGroup.position.set(...NAV_NODES.hallway.pos);
  applyTheme(); updateSfxBtn(); updateEyeBtn(); setFloorFilter('all'); setCameraMode('dollhouse'); setMode('explore'); renderNavHUD(); renderSetupModal();
  playSfx('move');
});

// ==================== RESIZE & RENDER LOOP ====================
new ResizeObserver(() => {
  const w = stageEl.clientWidth, h = stageEl.clientHeight;
  if (!w || !h) return;
  camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
}).observe(stageEl);

const clock = new THREE.Clock();
let tvAccum = 0;
function animate() {
  requestAnimationFrame(animate);
  if (document.hidden) return;

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  // Smooth Fridge Door Swing
  const targetDoorRot = state.fridgeOpen ? -Math.PI * 0.62 : 0;
  fridgeDoorPivot.rotation.y = damp(fridgeDoorPivot.rotation.y, targetDoorRot, 8.5, dt);

  // Wardrobe doors & toy box lid swing open
  const wDoor = state.wardrobeOpen ? 1.6 : 0;
  wardrobeDoorL.rotation.y = damp(wardrobeDoorL.rotation.y, -wDoor, 6, dt);
  wardrobeDoorR.rotation.y = damp(wardrobeDoorR.rotation.y, wDoor, 6, dt);
  toyBoxLidPivot.rotation.x = damp(toyBoxLidPivot.rotation.x, state.toyBoxOpen ? -1.55 : 0, 6, dt);

  // Explorer Step-by-Step Walking Animation
  if (explorerWaypoints.length > 0) {
    const target = explorerWaypoints[0];
    const diff = new THREE.Vector3().subVectors(target, explorerGroup.position);
    const dist = diff.length();
    const speed = 4.6;
    if (dist < 0.12) {
      explorerGroup.position.copy(target);
      explorerWaypoints.shift();
      if (explorerWaypoints.length === 0) {
        explorerMoving = false;
        exLegL.rotation.x = 0; exLegR.rotation.x = 0;
        exArmL.rotation.x = 0; exArmR.rotation.x = 0;
      }
    } else {
      diff.normalize();
      explorerGroup.position.addScaledVector(diff, Math.min(speed * dt, dist));
      explorerGroup.rotation.y = Math.atan2(diff.x, diff.z);
      exLegL.rotation.x = Math.sin(elapsed * 14) * 0.55;
      exLegR.rotation.x = -Math.sin(elapsed * 14) * 0.55;
      exArmL.rotation.x = -Math.sin(elapsed * 14) * 0.42;
      exArmR.rotation.x = Math.sin(elapsed * 14) * 0.42;
      exBody.rotation.x = 0.07;
      stepTimer += dt;
      if (stepTimer > 0.28) { playSfx('step'); stepTimer = 0; }
    }
  } else if (!explorerMoving) {
    // Idle breathing + gentle arm sway
    exArmL.rotation.x = Math.sin(elapsed * 1.4) * 0.05;
    exArmR.rotation.x = -Math.sin(elapsed * 1.4) * 0.05;
    exBody.rotation.x = damp(exBody.rotation.x, 0, 5, dt);
  }

  // Camera Control: Walk & Follow vs Dollhouse Orbit
  if (state.cameraMode === 'walk') {
    const desiredPos = new THREE.Vector3(
      explorerGroup.position.x * 0.85,
      explorerGroup.position.y + 3.1,
      explorerGroup.position.z + 5.8
    );
    const desiredTarget = new THREE.Vector3(
      explorerGroup.position.x,
      explorerGroup.position.y + 1.0,
      explorerGroup.position.z - 1.2
    );
    camera.position.lerp(desiredPos, 1 - Math.exp(-4.6 * dt));
    controls.target.lerp(desiredTarget, 1 - Math.exp(-5.4 * dt));
  } else if (cameraAnim) {
    const camK = 1 - Math.exp(-4.8 * dt);
    camera.position.lerp(cameraAnim.toPos, camK);
    controls.target.lerp(cameraAnim.toTarget, camK);
    if (camera.position.distanceTo(cameraAnim.toPos) < 0.06 && controls.target.distanceTo(cameraAnim.toTarget) < 0.06) {
      cameraAnim = null;
    }
  }

  // Parabolic Item Jump Animations
  for (const [id, anim] of Object.entries(activeItemAnims)) {
    anim.t += dt / anim.duration;
    const p = Math.min(anim.t, 1);
    const ease = 1 - Math.pow(1 - p, 3);
    const mesh = itemMeshes[id];
    mesh.position.lerpVectors(anim.from, anim.to, ease);
    mesh.position.y += Math.sin(p * Math.PI) * 1.4;
    mesh.rotation.y = Math.sin(p * Math.PI) * Math.PI * 2;
    const squash = 1 + Math.sin(p * Math.PI) * 0.08;
    mesh.scale.set(squash, 1 / squash, squash);
    if (p >= 1) {
      mesh.position.copy(anim.to);
      mesh.rotation.y = 0;
      mesh.scale.set(1, 1, 1);
      delete activeItemAnims[id];
    }
  }

  // Gentle Idle Bob on Selected Item
  const selMesh = itemMeshes[state.selectedItemId];
  if (selMesh && !activeItemAnims[state.selectedItemId]) {
    const spot = getSpotDef(state.itemPositions[state.selectedItemId]);
    if (spot) selMesh.position.y = spot.pos[1] + Math.abs(Math.sin(elapsed * 3.5)) * 0.09;
  }

  // Pulse on Glowing Placement Pads
  const pulse = 0.72 + Math.sin(elapsed * 4) * 0.18;
  SPOTS_DEF.forEach(s => {
    const pad = spotPads[s.id];
    if (pad.visible) pad.userData.ringMat.opacity = pulse;
  });

  // ---------- Living environment ----------
  // Trees, bushes & flowers swaying in the breeze
  for (const s of swayObjects) {
    s.obj.rotation.z = Math.sin(elapsed * s.speed + s.phase) * s.amp;
    s.obj.rotation.x = Math.cos(elapsed * s.speed * 0.8 + s.phase) * s.amp * 0.6;
  }
  // Curtains breathing beside the windows
  for (const c of swayCurtains) {
    c.mesh.rotation.z = c.side * (0.02 + Math.sin(elapsed * 1.5 + c.phase) * 0.045);
  }
  // Clouds drift across the sky
  for (const cloud of cloudSprites) {
    cloud.position.x += cloud.userData.speed * dt;
    if (cloud.position.x > 42) cloud.position.x = -42;
  }
  // Birds circle the house with flapping wings
  for (const bird of birds) {
    const u = bird.userData;
    const a = elapsed * u.speed + u.phase;
    bird.position.set(Math.cos(a) * u.radius, u.height + Math.sin(a * 1.7) * 0.5, Math.sin(a) * u.radius * 0.7 - 3);
    bird.rotation.y = -a;
    const flap = Math.sin(elapsed * 9 + u.phase) * 0.55;
    u.wingL.rotation.z = flap;
    u.wingR.rotation.z = -flap;
  }
  // Butterflies dance over the flower bed
  for (const bf of butterflies) {
    const u = bf.userData;
    const a = elapsed * 0.8 + u.phase;
    bf.position.set(u.cx + Math.sin(a) * 1.5, 0.25 + Math.sin(elapsed * 2.1 + u.phase) * 0.28, u.cz + Math.cos(a * 1.3) * 1.1);
    bf.rotation.y = a;
    const flap = Math.sin(elapsed * 18 + u.phase) * 0.7;
    u.wingA.rotation.z = flap;
    u.wingB.rotation.z = -flap;
  }

  // Steam, smoke, mist & shower droplets
  for (const emitter of particleEmitters) emitter.update(dt);

  // Dust motes drifting in the light
  const dustAttr = dustMotes.geometry.attributes.position;
  for (let i = 0; i < dustCount; i++) {
    dustAttr.array[i * 3] = dustBase[i * 3] + Math.sin(elapsed * 0.22 + i * 1.7) * 0.22;
    dustAttr.array[i * 3 + 1] = dustBase[i * 3 + 1] + Math.sin(elapsed * 0.35 + i) * 0.3;
  }
  dustAttr.needsUpdate = true;

  // Hallway wall clock keeps real time
  wcMinutePivot.rotation.z = -elapsed * 0.35;
  wcHourPivot.rotation.z = -elapsed * 0.03;

  // Bathtub water ripples
  if (water) {
    const wp = water.geometry.attributes.position;
    for (let i = 0; i < wp.count; i++) {
      const bx = waterBase[i * 3], by = waterBase[i * 3 + 1];
      wp.setZ(i, Math.sin(bx * 6 + elapsed * 2.4) * 0.016 + Math.cos(by * 7 - elapsed * 1.7) * 0.012);
    }
    wp.needsUpdate = true;
  }

  // Bath bubbles drifting on the surface
  bubbles.forEach((b, i) => {
    b.position.y = 0.47 + Math.sin(elapsed * 1.7 + i * 1.3) * 0.012;
  });

  // Animated cartoon on the living-room TV (throttled to ~12 fps)
  tvAccum += dt;
  if (tvAccum > 0.08) { drawTvFrame(elapsed); tvAccum = 0; }

  // Item models: tails, wings, visors, clock hands...
  for (const id in itemMeshes) {
    const m = itemMeshes[id];
    if (m.visible) animateItemParts(m, elapsed);
  }

  // Spinning selection halo
  for (const id in itemMeshes) {
    const halo = itemMeshes[id].getObjectByName('selectionHalo');
    if (halo && halo.visible) {
      halo.rotation.z = elapsed * 0.9;
      const s = 1 + Math.sin(elapsed * 3.2) * 0.06;
      halo.scale.set(s, s, 1);
    }
  }

  controls.update();
  renderer.render(scene, camera);
  updateRoomLabels();
}

// ==================== INITIALIZE ====================
window.onload = function () {
  snapItemsToState();
  applyTheme();
  applyUiMode(getUiMode());
  updateSfxBtn();
  updateEyeBtn();
  setFloorFilter(state.floorFilter);
  setCameraMode(state.cameraMode);
  renderNavHUD();
  setMode(state.mode);
  // Gentle intro fly-in to the saved room
  const startRoom = ROOM_META[state.activeRoom] || ROOM_META.all;
  if (state.cameraMode === 'dollhouse') {
    cameraAnim = {
      toPos: new THREE.Vector3(...startRoom.camPos),
      toTarget: new THREE.Vector3(...startRoom.target)
    };
  }
  animate();
  if (window.lucide) lucide.createIcons();
};
