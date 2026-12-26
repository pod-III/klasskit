import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  BEACH_DEPTH,
  BEACH_HALF_W,
  BEACH_Z0,
  GRAD_PRESETS,
  PAL_ACCENT,
  PAL_LINE,
  PAL_PRIMARY,
  PAL_SECONDARY,
  PAL_SHADOW,
  PAL_WOOD,
  addInk,
  addSoftContactShadow,
  addThinContour,
  buildAllPlaces,
  clamp,
  createGradientRoadMat,
  createTextures,
  createWindowFactory,
  gradMat,
  lerp,
  makeExtrude,
  makeRng,
  sharedUniforms,
  toon,
  vectorMat,
} from './buildings.js';
import { buildNeighborhood } from './neighborhood.js';

// =========================================================================
// 1. CONSTANTS, STORAGE KEYS & CACHED DOM REFS
// =========================================================================
const UI_MODE_KEY = 'kk_3d-mini-town-navigator_mode';
const PREFS_KEY = 'klasskit_3d-mini-town-navigator_v1';
const RAIL_Z = -110;
const W_ROAD = 10;
const XS = [-182, -130, -78, -26, 26, 78, 130, 182];
const ZS = [-130, -78, -26, 26, 78];

const CAT_COLORS = {
  Town: '#54BDF4',
  Food: '#F46197',
  Fun: '#F7D154',
  Transit: '#2EC2B8',
  Coast: '#6EC8FA',
  Shop: '#A78BFA',
  Nature: '#6DA84F',
};
const CATS = ['All', 'Town', 'Food', 'Fun', 'Transit', 'Coast', 'Shop', 'Nature'];

const PLACES = [
  { id: 'stadium', name: 'Stadium', cat: 'Fun', addr: 'Station Blvd & Parkview Ave', x: -78, z: -52, rx: -78, rz: -26, w: 80, d: 34, h: 12, desc: 'Grand oval football stadium with tiered seating, white canopy arches, and grass pitch!' },
  { id: 'university', name: 'University', cat: 'Town', addr: 'North Market St & Central Ave', x: 0, z: -52, rx: 0, rz: -26, w: 34, d: 34, h: 16, desc: 'U-shaped brick campus with bell tower, domed library rotunda, and fountain quad!' },
  { id: 'bus_station', name: 'Bus Station', cat: 'Transit', addr: 'Station Blvd', x: 52, z: -61.5, rx: 52, rz: -78, w: 28, d: 15, h: 9, desc: 'Curved gull-wing canopy covering 3 bus bays across from the Train Station!' },
  { id: 'car_park', name: 'Car Park', cat: 'Transit', addr: 'North Market St', x: 52, z: -42.5, rx: 52, rz: -26, w: 28, d: 15, h: 11, desc: '3-storey rounded parking deck with sloped ramp, stair core, and barrier gate!' },
  { id: 'fire_station', name: 'Fire Station', cat: 'Town', addr: 'Station Blvd', x: 104, z: -61.5, rx: 104, rz: -78, w: 28, d: 15, h: 12, desc: 'Red brick firehouse with twin arched truck bays, hose tower, and fire engine!' },
  { id: 'police_station', name: 'Police Station', cat: 'Town', addr: 'North Market St', x: 104, z: -42.5, rx: 104, rz: -26, w: 28, d: 15, h: 11, desc: 'Cream & royal-blue civic hall with domed rotunda and chevron shield emblem!' },
  { id: 'sports_centre', name: 'Sports Centre', cat: 'Fun', addr: 'North Market St & Westside Ave', x: -104, z: -9.5, rx: -104, rz: -26, w: 28, d: 15, h: 10, desc: 'Curved barrel-vault athletic hall with coral arch ribs and mini basketball court!' },
  { id: 'gym', name: 'Gym', cat: 'Fun', addr: 'Main St & Westside Ave', x: -104, z: 9.5, rx: -104, rz: 26, w: 28, d: 15, h: 10, desc: 'Teal & coral fitness pavilion with a sculpted giant dumbbell mounted on top!' },
  { id: 'park', name: 'Park', cat: 'Nature', addr: 'Main St & Parkview Ave', x: -26, z: 0, rx: -26, rz: 26, w: 80, d: 32, h: 8, desc: 'Lush park with curved duck pond, arched footbridge, gazebo, fountain, and slide!' },
  { id: 'bus_stop', name: 'Bus Stop', cat: 'Transit', addr: 'Main St (Park Curb)', x: -26, z: 20.3, rx: -26, rz: 26, w: 10, d: 4.5, h: 4.5, desc: 'Arched glass-and-timber bus shelter right beside the yellow BUS curb bay!' },
  { id: 'skyscraper', name: 'Skyscraper', cat: 'Town', addr: 'North Market St & Central Ave', x: 52, z: -9.5, rx: 52, rz: -26, w: 22, d: 16, h: 44, desc: 'Art-Deco stepped-setback glass tower crowned by a dome, spire, and beacon!' },
  { id: 'bank', name: 'Bank', cat: 'Town', addr: 'Main St & Central Ave', x: 52, z: 9.5, rx: 52, rz: 26, w: 26, d: 15, h: 12, desc: 'Classical limestone domed rotunda temple with fluted columns and gold coin!' },
  { id: 'hospital', name: 'Hospital', cat: 'Town', addr: 'North Market St & Market Ave', x: 104, z: -9.5, rx: 104, rz: -26, w: 28, d: 16, h: 14, desc: 'White & aqua medical wings with red cross, ambulance bay, and rooftop H-pad!' },
  { id: 'school', name: 'School', cat: 'Town', addr: 'Main St & Market Ave', x: 104, z: 9.5, rx: 104, rz: 26, w: 28, d: 15, h: 11, desc: 'Pitched-gable brick & yellow campus with bell cupola and mini yellow school bus!' },
  { id: 'shopping_centre', name: 'Shopping Centre', cat: 'Shop', addr: 'Main St & Westside Ave', x: -104, z: 36.5, rx: -104, rz: 26, w: 28, d: 15, h: 11, desc: 'Sweeping multi-wing mall with curved glass skylight vault and striped awnings!' },
  { id: 'hotel', name: 'Hotel', cat: 'Town', addr: 'Boardwalk Blvd & Westside Ave', x: -104, z: 55.5, rx: -104, rz: 78, w: 26, d: 15, h: 20, desc: 'Coastal peach & cream resort with curved balconies, teal dome, and pool terrace!' },
  { id: 'museum', name: 'Museum', cat: 'Fun', addr: 'Main St & Campus Ave', x: -52, z: 36.5, rx: -52, rz: 26, w: 28, d: 15, h: 12, desc: 'Pantheon-inspired domed rotunda flanked by colonnades and sculpture plaza!' },
  { id: 'tourist_info', name: 'Tourist Information Centre', cat: 'Town', addr: 'Boardwalk Blvd & Campus Ave', x: -52, z: 55.5, rx: -52, rz: 78, w: 14, d: 14, h: 10, desc: 'Octagonal timber pavilion topped with a giant blue 3D info sphere!' },
  { id: 'cinema', name: 'Cinema', cat: 'Fun', addr: 'Main St & Parkview Ave', x: 0, z: 36.5, rx: 0, rz: 26, w: 28, d: 15, h: 13, desc: 'Art-Deco movie palace with round sphere marquee bulbs and popcorn bucket!' },
  { id: 'theatre', name: 'Theatre (Theater)', alt: 'theater', cat: 'Fun', addr: 'Boardwalk Blvd & Parkview Ave', x: 0, z: 55.5, rx: 0, rz: 78, w: 28, d: 15, h: 14, desc: 'Grand storybook opera house with gilded dome and crimson carpet steps!' },
  { id: 'bookshop', name: 'Bookshop', cat: 'Shop', addr: 'Main St & Central Ave', x: 52, z: 36.5, rx: 52, rz: 26, w: 26, d: 15, h: 11, desc: 'Gabled brick townhouse with corner turret and giant open book on the roof!' },
  { id: 'cafe', name: 'Café', alt: 'cafe', cat: 'Food', addr: 'Boardwalk Blvd & Central Ave', x: 52, z: 55.5, rx: 52, rz: 78, w: 24, d: 15, h: 10, desc: 'Parisian corner turret café with striped awning and steaming coffee cup!' },
  { id: 'post_office', name: 'Post Office', cat: 'Town', addr: 'Main St & Market Ave', x: 104, z: 36.5, rx: 104, rz: 26, w: 26, d: 15, h: 11, desc: 'Hip-roofed civic hall with clock cupola, parcel bay, and crimson postbox!' },
  { id: 'restaurant', name: 'Restaurant', cat: 'Food', addr: 'Boardwalk Blvd & Market Ave', x: 104, z: 55.5, rx: 104, rz: 78, w: 26, d: 15, h: 10, desc: 'Terracotta villa with stone chimney, timber pergola, and glowing round bulbs!' },
  { id: 'airport', name: 'Airport', cat: 'Transit', addr: 'Airport Loop (North-West)', x: -78, z: -154, rx: -78, rz: -134, w: 46, d: 22, h: 14, desc: 'Wave-roof terminal, ATC tower, windsock cone, runway, and parked airliner!' },
  { id: 'train_station', name: 'Train Station', cat: 'Transit', addr: 'Station Blvd (North-East)', x: 52, z: -93, rx: 52, rz: -78, w: 44, d: 20, h: 13, desc: 'Open curved glass train shed spanning the rails with twin clock turrets!' },
  { id: 'farm', name: 'Farm', cat: 'Nature', addr: 'Farm Lane (West)', x: -170, z: 0, rx: -160, rz: 0, w: 38, d: 34, h: 12, desc: 'Gambrel red barn, silver silo, spinning windmill, greenhouse, cows, and sheep!' },
  { id: 'harbour', name: 'Harbour', alt: 'harbor', cat: 'Coast', addr: 'Harbour Quay (South-West)', x: -104, z: 106, rx: -104, rz: 96, w: 38, d: 24, h: 20, desc: 'Breakwater basin, floating piers, bobbing sailboats, and striped lighthouse!' },
  { id: 'beach', name: 'Beach', cat: 'Coast', addr: 'Boardwalk Blvd (South)', x: 0, z: 108, rx: 0, rz: 78, w: 72, d: 26, h: 6, desc: 'Golden sandy cove with lifeguard tower, striped umbrellas, palms, and waves!' },
  { id: 'port', name: 'Port', cat: 'Coast', addr: 'Port Truck Apron (South-East)', x: 104, z: 108, rx: 104, rz: 98, w: 42, d: 26, h: 16, desc: 'Concrete quay with gantry crane, docked cargo freighter, and containers!' },
];
const placeById = new Map(PLACES.map((p) => [p.id, p]));

const UI = {
  wrap: document.getElementById('scene-wrap'),
  fallback: document.getElementById('webgl-fallback'),
  labelsLayer: document.getElementById('labels-layer'),
  toast: document.getElementById('toast'),
  dirPill: document.getElementById('directions-pill'),
  sidebar: document.getElementById('sidebar'),
  btnOpenSb: document.getElementById('btn-open-sb'),
  btnHideSb: document.getElementById('btn-hide-sb'),
  dirSearch: document.getElementById('dir-search'),
  catRow: document.getElementById('cat-row'),
  dirList: document.getElementById('dir-list'),
  connBadge: document.getElementById('conn-badge'),
  buzzySpeed: document.getElementById('buzzy-speed'),
  infoCard: document.getElementById('info-card'),
  infoCat: document.getElementById('info-cat'),
  infoName: document.getElementById('info-name'),
  infoSub: document.getElementById('info-sub'),
  infoDesc: document.getElementById('info-desc'),
  btnCloseInfo: document.getElementById('btn-close-info'),
  btnDriveHere: document.getElementById('btn-drive-here'),
  btnZoomIn: document.getElementById('btn-zoom-in'),
  btnLabels: document.getElementById('btn-labels'),
  btnIcons: document.getElementById('btn-icons'),
  btnMotion: document.getElementById('btn-motion'),
  btnTouch: document.getElementById('btn-touch'),
  btnSound: document.getElementById('btn-sound'),
  btnFull: document.getElementById('btn-full'),
  touchControls: document.getElementById('touch-controls'),
  joyBase: document.getElementById('joy-base'),
  joyKnob: document.getElementById('joy-knob'),
  touchActionBtns: Array.from(document.querySelectorAll('[data-touch-action]')),
  mmCard: document.getElementById('mm-card'),
  mmToggle: document.getElementById('btn-mm-toggle'),
  mm: document.getElementById('minimap'),
  camBtns: Array.from(document.querySelectorAll('.cam-btn')),
  todBtns: Array.from(document.querySelectorAll('.tod-btn')),
  modeBtns: Array.from(document.querySelectorAll('#mode-switch [data-ui-mode]')),
};

// =========================================================================
// 2. MATH HELPERS, PREFS & LAZY WEB AUDIO
// =========================================================================
const normAng = (a) => {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
};
const lerpAng = (a, b, t) => a + normAng(b - a) * t;
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

let saveTimer = null;
function savePrefs() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({
        tod: currentTod,
        soundOn,
        showAllLabels,
        showFloatingIcons,
        touchControls: touchControlsOn,
        liveMotion: liveMotionOn,
      }));
    } catch {}
  }, 150);
}

function detectTouchDevice() {
  const coarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const isIPad = /iPad/.test(navigator.userAgent)
    || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return coarse || isIPad;
}

const prefs = loadPrefs();
let soundOn = Boolean(prefs.soundOn);
let showAllLabels = Boolean(prefs.showAllLabels);
let showFloatingIcons = typeof prefs.showFloatingIcons === 'boolean' ? prefs.showFloatingIcons : true;
let touchControlsOn = typeof prefs.touchControls === 'boolean'
  ? prefs.touchControls
  : detectTouchDevice();
let liveMotionOn = typeof prefs.liveMotion === 'boolean' ? prefs.liveMotion : true; // Live town ambience ON by default (toggleable via Animate pill!)
let currentTod = ['morning', 'day', 'sunset', 'night'].includes(prefs.tod) ? prefs.tod : 'day';
let uiMode = 'quick';
try {
  if (localStorage.getItem(UI_MODE_KEY) === 'custom') uiMode = 'custom';
} catch {}

let audioCtx = null;
function unlockAudio() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  } catch {}
}
function playSfx(fn) {
  if (!soundOn) return;
  try {
    unlockAudio();
    if (audioCtx) fn(audioCtx, audioCtx.currentTime);
  } catch {}
}
const playChime = () => playSfx((ac, t) => {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(520, t);
  o.frequency.exponentialRampToValueAtTime(780, t + 0.08);
  g.gain.setValueAtTime(0.07, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + 0.15);
});
const playBoing = () => playSfx((ac, t) => {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(190, t);
  o.frequency.exponentialRampToValueAtTime(520, t + 0.12);
  o.frequency.exponentialRampToValueAtTime(250, t + 0.28);
  g.gain.setValueAtTime(0.11, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + 0.32);
});
const playHonk = () => playSfx((ac, t) => {
  [0, 0.15].forEach((off) => {
    [440, 554].forEach((f) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t + off);
      g.gain.setValueAtTime(0.001, t + off);
      g.gain.exponentialRampToValueAtTime(0.075, t + off + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.12);
      o.connect(g).connect(ac.destination);
      o.start(t + off);
      o.stop(t + off + 0.14);
    });
  });
});
const playFanfare = () => playSfx((ac, t) => {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f, t + i * 0.085);
    g.gain.setValueAtTime(0.001, t + i * 0.085);
    g.gain.exponentialRampToValueAtTime(0.09, t + i * 0.085 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.085 + 0.28);
    o.connect(g).connect(ac.destination);
    o.start(t + i * 0.085);
    o.stop(t + i * 0.085 + 0.3);
  });
});
const playDing = () => playSfx((ac, t) => {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(980, t);
  g.gain.setValueAtTime(0.04, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + 0.24);
});

let toastTimer = null;
function showToast(msg, ms = 2200) {
  if (!UI.toast) return;
  UI.toast.textContent = msg;
  UI.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => UI.toast.classList.remove('show'), ms);
}

// =========================================================================
// 3. RENDERER, SCENE, CAMERA & SKY
// =========================================================================
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  if (UI.fallback) UI.fallback.style.display = 'flex';
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = false;
UI.wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#B5DFF7');
scene.fog = new THREE.FogExp2(0xB5DFF7, 0.00086);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.8, 2600);
camera.position.set(-148, 204, 342);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.478;
controls.minDistance = 14;
controls.maxDistance = 760;
controls.target.set(0, 4, -18);

// On-demand render flag: guarantees bit-for-bit stillness when Motion is paused
let dirty = true;
function requestRender() {
  dirty = true;
}
controls.addEventListener('change', requestRender);

const Tex = createTextures();
const windowGlowMats = [];
const makeWindowMat = createWindowFactory(windowGlowMats);

// Smooth sky gradient dome matching atmospheric horizon fog seamlessly
const skyUni = {
  top: { value: new THREE.Color('#4FA8E8') },
  horizon: { value: new THREE.Color('#BCE3FA') },
};
const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(1600, 32, 18),
  new THREE.ShaderMaterial({
    uniforms: skyUni,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: /* glsl */ `
      uniform vec3 top, horizon;
      varying vec3 vP;
      void main() {
        float h = clamp(normalize(vP).y, 0.0, 1.0);
        gl_FragColor = vec4(mix(horizon, top, pow(h, 0.52)), 1.0);
        #include <colorspace_fragment>
      }
    `,
  })
);
scene.add(skyDome);
const moonOrb = new THREE.Mesh(new THREE.SphereGeometry(12, 18, 18), new THREE.MeshBasicMaterial({ color: 0xFFF6C9 }));
moonOrb.position.set(-190, 140, -260);
moonOrb.visible = false;
scene.add(moonOrb);
const nightDotsGeo = new THREE.BufferGeometry();
const ndArr = new Float32Array(100 * 3);
const ndR = makeRng(707);
for (let i = 0; i < 100; i++) {
  const th = ndR() * Math.PI * 2;
  const ph = ndR() * Math.PI * 0.4 + 0.08;
  const rad = 680;
  ndArr[i * 3] = Math.cos(th) * Math.sin(ph) * rad;
  ndArr[i * 3 + 1] = Math.cos(ph) * rad;
  ndArr[i * 3 + 2] = Math.sin(th) * Math.sin(ph) * rad;
}
nightDotsGeo.setAttribute('position', new THREE.BufferAttribute(ndArr, 3));
const nightDotsMat = new THREE.PointsMaterial({ color: 0xFFFFFF, size: 1.8, transparent: true, opacity: 0, depthWrite: false });
scene.add(new THREE.Points(nightDotsGeo, nightDotsMat));

// Clouds (shared sphere geometry!)
const clouds = [];
const cloudMat = vectorMat(0xF5F6FA, { noEdge: true });
const cloudPuffGeo = new THREE.SphereGeometry(1, 10, 8);
for (let i = 0; i < 8; i++) {
  const g = new THREE.Group();
  [[0, 0, 0, 7.5], [-6.5, -1.5, 1, 5.2], [6.5, -1.2, -1, 5.6], [2, 2.2, 1.5, 4.8]].forEach(([cx, cy, cz, r]) => {
    const m = new THREE.Mesh(cloudPuffGeo, cloudMat);
    m.position.set(cx, cy, cz);
    m.scale.set(r * 1.2, r * 0.72, r * 0.92);
    g.add(m);
  });
  g.position.set(-210 + i * 62, 102 + (i % 3) * 11, -210 + (i % 3) * 38);
  scene.add(g);
  clouds.push({ g, spd: 2.2 + (i % 3) * 0.65 });
}

// Seagulls (shared wing geometry, posed cleanly when still)
const birds = [];
const birdMat = new THREE.MeshBasicMaterial({ color: 0xFFFFFF, side: THREE.DoubleSide });
const wingGeo = new THREE.PlaneGeometry(1.8, 0.42);
for (let i = 0; i < 8; i++) {
  const bg = new THREE.Group();
  const l = new THREE.Mesh(wingGeo, birdMat);
  l.position.x = -0.9;
  l.rotation.z = 0.18;
  const r = new THREE.Mesh(wingGeo, birdMat);
  r.position.x = 0.9;
  r.rotation.z = -0.18;
  bg.add(l, r);
  const a = (i / 8) * Math.PI * 2;
  const rad = 62 + (i % 3) * 28;
  const h = 44 + (i % 3) * 7;
  bg.position.set(Math.cos(a) * rad, h, Math.sin(a) * rad);
  bg.rotation.y = -a;
  scene.add(bg);
  birds.push({ g: bg, l, r, ang: a, rad, h });
}

// =========================================================================
// 4. ENDLESS GRASS & SEA, COAST, BEACH & GRADIENT ROADS
// =========================================================================
const WORLD_SPAN = 3400;
const HALF_WORLD_DEPTH = 1700;
const COAST_Z = 86;

// Endless lush grass plain stretching north, west, and east to the horizon
const grass = new THREE.Mesh(
  new THREE.PlaneGeometry(WORLD_SPAN, HALF_WORLD_DEPTH),
  vectorMat('#FFFFFF', { map: Tex.grass })
);
grass.rotation.x = -Math.PI / 2;
grass.position.set(0, -0.08, COAST_Z - HALF_WORLD_DEPTH / 2);
scene.add(grass);

// Endless coastal seabed & cerulean ocean stretching south to the horizon
const seabed = new THREE.Mesh(
  new THREE.PlaneGeometry(WORLD_SPAN, HALF_WORLD_DEPTH),
  vectorMat('#156E8A')
);
seabed.rotation.x = -Math.PI / 2;
seabed.position.set(0, -2.4, COAST_Z + HALF_WORLD_DEPTH / 2);
scene.add(seabed);

const ocean = new THREE.Mesh(
  new THREE.PlaneGeometry(WORLD_SPAN, HALF_WORLD_DEPTH),
  vectorMat('#FFFFFF', { map: Tex.water, opacity: 0.90, transparent: true, gloss: 0.55 })
);
ocean.rotation.x = -Math.PI / 2;
ocean.position.set(0, -0.75, COAST_Z + HALF_WORLD_DEPTH / 2);
scene.add(ocean);

// Distant coastal shore edge extending cleanly beyond the town boardwalk
const farShoreMat = vectorMat('#8F9CB5');
const farShoreW = new THREE.Mesh(new THREE.BoxGeometry(1500, 1.5, 4.0), farShoreMat);
farShoreW.position.set(-960, -0.78, COAST_Z);
const farShoreE = new THREE.Mesh(new THREE.BoxGeometry(1500, 1.5, 4.0), farShoreMat);
farShoreE.position.set(960, -0.78, COAST_Z);
scene.add(farShoreW, farShoreE);

// Golden Beach Cove strictly x in [-68, +68] so Harbour & Port float in OPEN OCEAN!
const beachGeo = new THREE.PlaneGeometry(BEACH_HALF_W * 2, BEACH_DEPTH, 1, 1);
beachGeo.rotateX(-Math.PI / 2);
const bPos = beachGeo.attributes.position;
for (let i = 0; i < bPos.count; i++) {
  const t = (bPos.getZ(i) + BEACH_DEPTH / 2) / BEACH_DEPTH;
  bPos.setY(i, lerp(0.14, -1.1, t));
}
beachGeo.computeVertexNormals();
const beachMesh = new THREE.Mesh(beachGeo, gradMat('#DFB96E', '#EED38E', -1.2, 0.3));
beachMesh.position.set(0, 0, BEACH_Z0 + BEACH_DEPTH / 2);
scene.add(beachMesh);

// Concrete Seawall Embankments under the boardwalk flanking the sandy cove (full width!)
const seawallMat = gradMat('#9AA5C2', '#C2CAE0', -1, 1);
const westWall = new THREE.Mesh(new THREE.BoxGeometry(142, 1.8, 9.5), seawallMat);
westWall.position.set(-139, -0.75, 86.75);
const eastWall = new THREE.Mesh(new THREE.BoxGeometry(142, 1.8, 9.5), seawallMat);
eastWall.position.set(139, -0.75, 86.75);
scene.add(westWall, eastWall);

// Surf foam arcs ONLY along the sandy beach cove (width 128 < 136)
const foamArcs = [];
for (let i = 0; i < 2; i++) {
  const fm = new THREE.Mesh(
    new THREE.PlaneGeometry(126, 1.8),
    new THREE.MeshBasicMaterial({ color: 0xf4f8fc, transparent: true, opacity: 0.72 })
  );
  fm.rotation.x = -Math.PI / 2;
  fm.position.set(0, -0.71 + i * 0.01, 114 + i * 3.8);
  scene.add(fm);
  foamArcs.push(fm);
}

// Coastal Boardwalk Promenade (spanning full expanded town!)
const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(398, 0.36, 5.5), gradMat('#B88456', '#CE9B6E', -0.2, 0.2));
boardwalk.position.set(0, 0.02, 88.25);
scene.add(boardwalk);
const postGeo = new THREE.BoxGeometry(0.4, 0.85, 0.4);
const postMat = vectorMat('#E4E6F0');
for (let px = -192; px <= 192; px += 12) {
  const post = new THREE.Mesh(postGeo, postMat);
  post.position.set(px, 0.6, 90.65);
  scene.add(post);
}

// Exact road segments for expanded 8×5 city grid
const roadSegs = [];
ZS.forEach((z) => {
  for (let i = 0; i < XS.length - 1; i++) {
    // Keep Airport runway clear at z=-130 west edge
    if (z === -130 && XS[i] === -182) continue;
    roadSegs.push([XS[i], z, XS[i + 1], z]);
  }
});
XS.forEach((x) => {
  for (let j = 0; j < ZS.length - 1; j++) {
    const z1 = ZS[j];
    const z2 = ZS[j + 1];
    if (x === -78 && z1 === -78 && z2 === -26) continue;
    if (x === -26 && z1 === -26 && z2 === 26) continue;
    // Keep Train Station open-ended shed clear (x=26..78 crosses Z=-110 only via ends)
    if (x === 26 && z1 === -130 && z2 === -78) continue;
    if (x === 78 && z1 === -130 && z2 === -78) continue;
    roadSegs.push([x, z1, x, z2]);
  }
});
roadSegs.push(
  [-78, -78, -78, -134],
  [-108, -134, -78, -134],
  [-78, -134, -48, -134],
  [-130, 0, -160, 0],
  [-104, 78, -104, 96],
  [104, 78, 104, 98]
);

// Candy-gradient world-space road shader + crisp white dashes & bike-lane lines!
const asphaltMat = createGradientRoadMat();
const dashMat = new THREE.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2 });
const laneLineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72, polygonOffset: true, polygonOffsetFactor: -2 });
const drawnPads = new Set();
const padGeo = new THREE.BoxGeometry(W_ROAD, 0.16, W_ROAD);

roadSegs.forEach(([x1, z1, x2, z2]) => {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;
  const isH = Math.abs(z1 - z2) < 0.01;
  const seg = new THREE.Mesh(new THREE.BoxGeometry(isH ? len : W_ROAD, 0.14, isH ? W_ROAD : len), asphaltMat);
  seg.position.set(cx, isH ? -0.01 : -0.005, cz);
  scene.add(seg);

  const dashGeo = new THREE.PlaneGeometry(isH ? 3.2 : 0.34, isH ? 0.34 : 3.2);
  for (let d = -len / 2 + 5; d <= len / 2 - 5; d += 7) {
    const dash = new THREE.Mesh(dashGeo, dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(isH ? cx + d : cx, 0.105, isH ? cz : cz + d);
    scene.add(dash);
  }
  // Crisp white bike-lane edge stripes along avenue sides
  if (len >= 40) {
    const edgeGeo = new THREE.PlaneGeometry(isH ? len - 12 : 0.18, isH ? 0.18 : len - 12);
    [-3.7, 3.7].forEach((off) => {
      const el = new THREE.Mesh(edgeGeo, laneLineMat);
      el.rotation.x = -Math.PI / 2;
      el.position.set(isH ? cx : cx + off, 0.108, isH ? cz + off : cz);
      scene.add(el);
    });
  }
  [[x1, z1], [x2, z2]].forEach(([nx, nz]) => {
    const k = `${nx},${nz}`;
    if (!drawnPads.has(k)) {
      drawnPads.add(k);
      const pad = new THREE.Mesh(padGeo, asphaltMat);
      pad.position.set(nx, 0.002, nz);
      scene.add(pad);
    }
  });
});

// Sidewalks & Merged Super-Block Plazas (grounded tones so buildings & markings pop)
const swMat = gradMat('#D5D8E6', '#E5E7F0', -0.2, 0.2);
const parkGrassMat = gradMat('#59B682', '#78CC96', -0.2, 0.2);
[
  { x0: -122.5, x1: -33.5, z0: -70.5, z1: -33.5, park: true },
  { x0: -70.5, x1: 18.5, z0: -18.5, z1: 18.5, park: true },
  { x0: -18.5, x1: 18.5, z0: -70.5, z1: -33.5, park: false },
  { x0: 33.5, x1: 70.5, z0: -70.5, z1: -33.5, park: false },
  { x0: 85.5, x1: 122.5, z0: -70.5, z1: -33.5, park: false },
  { x0: -122.5, x1: -85.5, z0: -18.5, z1: 18.5, park: false },
  { x0: 33.5, x1: 70.5, z0: -18.5, z1: 18.5, park: false },
  { x0: 85.5, x1: 122.5, z0: -18.5, z1: 18.5, park: false },
  { x0: -122.5, x1: -85.5, z0: 33.5, z1: 70.5, park: false },
  { x0: -70.5, x1: -33.5, z0: 33.5, z1: 70.5, park: false },
  { x0: -18.5, x1: 18.5, z0: 33.5, z1: 70.5, park: false },
  { x0: 33.5, x1: 70.5, z0: 33.5, z1: 70.5, park: false },
  { x0: 85.5, x1: 122.5, z0: 33.5, z1: 70.5, park: false },
].forEach((b) => {
  const slab = new THREE.Mesh(new THREE.BoxGeometry(b.x1 - b.x0, 0.36, b.z1 - b.z0), b.park ? parkGrassMat : swMat);
  slab.position.set((b.x0 + b.x1) / 2, 0.0, (b.z0 + b.z1) / 2);
  slab.receiveShadow = true;
  scene.add(slab);
});

// Painted Yellow BUS curb bay outside Park Bus Stop
const busBay = new THREE.Mesh(
  new THREE.PlaneGeometry(14, 3.6),
  new THREE.MeshBasicMaterial({ color: 0xffd93d, polygonOffset: true, polygonOffsetFactor: -1 })
);
busBay.rotation.x = -Math.PI / 2;
busBay.position.set(-26, 0.11, 23.2);
scene.add(busBay);

// Crosswalks
function makeCrosswalk(x, z, horiz = true) {
  const g = new THREE.Group();
  g.position.set(x, 0.115, z);
  const wm = new THREE.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2 });
  const sg = new THREE.PlaneGeometry(horiz ? 3.2 : 0.72, horiz ? 0.72 : 3.2);
  for (let i = -3; i <= 3; i++) {
    const st = new THREE.Mesh(sg, wm);
    st.rotation.x = -Math.PI / 2;
    if (horiz) st.position.z = i * 1.25;
    else st.position.x = i * 1.25;
    g.add(st);
  }
  scene.add(g);
}
makeCrosswalk(52, -78, false);
makeCrosswalk(52, -71, true);
makeCrosswalk(-26, 26, false);
makeCrosswalk(0, 78, true);
makeCrosswalk(104, 26, false);

// Railway line (Z = -110) extending seamlessly across the endless countryside
const ballast = new THREE.Mesh(new THREE.BoxGeometry(2400, 0.2, 8.6), toon(0x8E9AB8));
ballast.position.set(0, 0.0, RAIL_Z);
scene.add(ballast);
const sleeperGeo = new THREE.BoxGeometry(0.85, 0.16, 5.6);
const sleeperMat = toon(0x6E4C3A);
const sleeperCount = 301;
const sleepersInst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
const sleeperDummy = new THREE.Object3D();
for (let i = 0; i < sleeperCount; i++) {
  sleeperDummy.position.set(-600 + i * 4, 0.08, RAIL_Z);
  sleeperDummy.updateMatrix();
  sleepersInst.setMatrixAt(i, sleeperDummy.matrix);
}
sleepersInst.instanceMatrix.needsUpdate = true;
scene.add(sleepersInst);
const railMat = toon(0xC4CEE0);
[-1.7, 1.7].forEach((rz) => {
  const r = new THREE.Mesh(new THREE.BoxGeometry(2400, 0.14, 0.22), railMat);
  r.position.set(0, 0.24, RAIL_Z + rz);
  scene.add(r);
});
// Timber grade crossing planks where Airport Spur crosses the railway
const crossingDeck = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.18, 7.6), toon(PAL_WOOD));
crossingDeck.position.set(-78, 0.12, RAIL_Z);
scene.add(crossingDeck);

// Fixed positive-width striped Railroad Level Crossing Boom Gates (raised cleanly when still)
const crossingGates = [];
const crossLightMats = [];
const gateArmMat = toon(0xffffff, { map: Tex.gateStripe });
[-6.2, 6.2].forEach((dx, idx) => {
  const gz = idx === 0 ? RAIL_Z + 5.8 : RAIL_Z - 5.8;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 4.5, 6), toon(PAL_LINE));
  post.position.set(-78 + dx, 2.25, gz);
  scene.add(post);
  const lm = new THREE.MeshBasicMaterial({ color: 0xF46197 });
  crossLightMats.push(lm);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), lm);
  lamp.position.set(-78 + dx, 4.4, gz);
  scene.add(lamp);
  const piv = new THREE.Group();
  piv.position.set(-78 + dx, 2.0, gz);
  const arm = addInk(new THREE.Mesh(new THREE.BoxGeometry(11, 0.32, 0.24), gateArmMat), 34, true);
  arm.position.x = idx === 0 ? -5.5 : 5.5;
  piv.add(arm);
  const side = idx === 0 ? 1 : -1;
  piv.rotation.z = side * -Math.PI * 0.46;
  scene.add(piv);
  crossingGates.push({ piv, side });
});

// Streetlamps (shared pole & bulb geometries)
const lampMats = [];
const lampPoleGeo = new THREE.CylinderGeometry(0.14, 0.18, 5.2, 6);
const lampPoleMat = toon(PAL_SHADOW);
const lampBulbGeo = new THREE.SphereGeometry(0.5, 8, 8);
XS.forEach((x, i) => ZS.forEach((z, j) => {
  if ((i + j) % 2 !== 0) return;
  const p = new THREE.Mesh(lampPoleGeo, lampPoleMat);
  p.position.set(x + 6.2, 2.6, z - 6.2);
  scene.add(p);
  const bm = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
  lampMats.push(bm);
  const b = new THREE.Mesh(lampBulbGeo, bm);
  b.position.set(x + 6.2, 5.3, z - 6.2);
  scene.add(b);
}));

// =========================================================================
// 5. ROAD GRAPH, 30 SCULPTURAL BUILDINGS & LIVING PROPS
// =========================================================================
const nKey = (x, z) => `${Math.round(x * 10) / 10},${Math.round(z * 10) / 10}`;
const nodes = new Map();
const adj = new Map();

function ensureNode(x, z) {
  const k = nKey(x, z);
  if (!nodes.has(k)) {
    nodes.set(k, { x, z, key: k });
    adj.set(k, []);
  }
  return k;
}

const splitPts = PLACES.map((p) => ({ x: p.rx, z: p.rz }));
splitPts.push({ x: 0, z: 26 });
// Include every road segment endpoint so T-junction spurs (e.g. Farm lane -130,0) always split parent roads
roadSegs.forEach(([x1, z1, x2, z2]) => {
  splitPts.push({ x: x1, z: z1 }, { x: x2, z: z2 });
});
roadSegs.forEach(([x1, z1, x2, z2]) => {
  const pts = [{ x: x1, z: z1 }, { x: x2, z: z2 }];
  const isH = Math.abs(z1 - z2) < 0.01;
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minZ = Math.min(z1, z2);
  const maxZ = Math.max(z1, z2);
  splitPts.forEach((sp) => {
    if (isH && Math.abs(sp.z - z1) < 0.2 && sp.x > minX + 0.2 && sp.x < maxX - 0.2) pts.push({ x: sp.x, z: z1 });
    else if (!isH && Math.abs(sp.x - x1) < 0.2 && sp.z > minZ + 0.2 && sp.z < maxZ - 0.2) pts.push({ x: x1, z: sp.z });
  });
  pts.sort((a, b) => (isH ? a.x - b.x : a.z - b.z));
  for (let i = 0; i < pts.length - 1; i++) {
    const ka = ensureNode(pts[i].x, pts[i].z);
    const kb = ensureNode(pts[i + 1].x, pts[i + 1].z);
    if (ka === kb) continue;
    const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
    const ea = adj.get(ka);
    const eb = adj.get(kb);
    if (!ea.some((e) => e.to === kb)) ea.push({ to: kb, len });
    if (!eb.some((e) => e.to === ka)) eb.push({ to: ka, len });
  }
});

function nearestNode(x, z) {
  let best = null;
  let bd = Infinity;
  nodes.forEach((n, k) => {
    const d = Math.hypot(n.x - x, n.z - z);
    if (d < bd) {
      bd = d;
      best = k;
    }
  });
  return best;
}

const { clickTargets, aabbs, anim } = buildAllPlaces(scene, PLACES, { Tex, makeWindowMat });
const { iconPlaques } = buildNeighborhood(scene, { Tex, makeWindowMat, aabbs });

// Sleek 5-Car Pastel Express Train with rounded bullet nose & glowing headlight!
const trainGroup = new THREE.Group();
const trainWinMat = vectorMat('#E6F7FF', { gloss: 0.75 });
[
  GRAD_PRESETS.pinkYellow,
  GRAD_PRESETS.tealMint,
  GRAD_PRESETS.skyBlue,
  GRAD_PRESETS.lavenderIce,
  GRAD_PRESETS.peachGold,
].forEach((gp, i) => {
  const car = new THREE.Group();
  car.position.x = -i * 15;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(13.4, 3.8, 3.9),
    gradMat(gp[0], gp[1], -1.9, 1.9, { gloss: 0.4 })
  );
  body.position.y = 2.4;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.45, 4.1), vectorMat('#FFFFFF'));
  roof.position.y = 4.35;
  const winBand = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.15, 4.0), trainWinMat);
  winBand.position.y = 2.9;
  // Soft undercarriage bogie skirt
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.65, 3.3), vectorMat(PAL_SHADOW));
  skirt.position.y = 0.52;
  car.add(body, roof, winBand, skirt);
  if (i === 0) {
    // Aerodynamic rounded front nose cone + warm headlight
    const nose = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.95, 3.6, 12, 1, false, 0, Math.PI),
      gradMat(gp[0], '#FFFFFF', -1.8, 1.8, { gloss: 0.5 })
    );
    nose.rotation.z = -Math.PI / 2;
    nose.scale.set(1.0, 1.0, 1.02);
    nose.position.set(6.7, 2.35, 0);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), new THREE.MeshBasicMaterial({ color: 0xFFF6C9 }));
    hl.position.set(8.45, 1.8, 0);
    car.add(nose, hl);
  }
  addSoftContactShadow(0, 0.26, 0, 7.4, 2.5, car, 0.42);
  trainGroup.add(car);
});
trainGroup.position.set(74, 0, RAIL_Z);
scene.add(trainGroup);

// Propeller plane poised gracefully over Airport
const propPlane = new THREE.Group();
const propModel = new THREE.Group();
const fuse = new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 5.5, 6, 8), toon(0xF7D154));
fuse.rotation.x = Math.PI / 2;
addThinContour(fuse, 1.05);
const planeWing = addInk(new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.28, 1.7), toon(PAL_ACCENT)), 34, true);
const tailFin = addInk(new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.0, 1.4), toon(PAL_ACCENT)), 34, true);
tailFin.position.set(0, 1.1, -3.1);
const propeller = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 0.16), toon(PAL_LINE));
propeller.position.set(0, 0, 3.85);
propModel.add(fuse, planeWing, tailFin, propeller);
propModel.rotation.z = -0.22; // gentle banking tilt into left turn
propPlane.add(propModel);
propPlane.position.set(-46, 52, -148);
propPlane.rotation.y = Math.atan2(-28, 32);
scene.add(propPlane);

// Windmill sails initial 45° pose
if (anim.windmillSails) anim.windmillSails.rotation.z = Math.PI / 4;

// 60 Chibi gradient pedestrians strolling sidewalks, parks & boardwalk
const peds = [];
const pGrads = [GRAD_PRESETS.pinkYellow, GRAD_PRESETS.tealMint, GRAD_PRESETS.skyBlue, GRAD_PRESETS.lavenderIce, GRAD_PRESETS.peachGold];
const pBodyGeo = new THREE.CylinderGeometry(0.36, 0.56, 1.25, 10);
const pHeadGeo = new THREE.SphereGeometry(0.42, 10, 10);
const pHeadMat = gradMat('#FFE2C4', '#FFF2DF', -0.4, 0.4);
const pHairMat = vectorMat('#5A6B9C');
const pRng = makeRng(404);
for (let i = 0; i < 60; i++) {
  const pg = new THREE.Group();
  const gp = pGrads[i % pGrads.length];
  const b = new THREE.Mesh(pBodyGeo, gradMat(gp[0], gp[1], -0.6, 0.6));
  b.position.y = 0.65;
  const h = new THREE.Mesh(pHeadGeo, pHeadMat);
  h.position.y = 1.56;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), pHairMat);
  cap.position.set(0, 1.68, -0.04);
  addSoftContactShadow(0, 0.04, 0, 0.72, 0.72, pg, 0.42);
  pg.add(b, h, cap);
  const horiz = i % 2 === 0;
  const baseZ = ZS[i % ZS.length];
  const lane = horiz ? (baseZ === 78 ? 88.2 : baseZ + 6.4) : XS[i % XS.length] + 6.4;
  const t = -168 + pRng() * 336;
  const baseY = horiz && baseZ === 78 ? 0.22 : 0.18;
  const dir = pRng() > 0.5 ? 1 : -1;
  pg.position.set(horiz ? t : lane, baseY, horiz ? lane : t);
  pg.rotation.y = horiz ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (dir > 0 ? 0 : Math.PI);
  scene.add(pg);
  peds.push({ g: pg, horiz, baseY, dir, spd: 2.3 + pRng() * 1.6, ph: pRng() * 6.28 });
}

// Steady crisp selection ring (no pulsing!)
const beaconRing = new THREE.Mesh(
  new THREE.RingGeometry(1.0, 1.07, 48),
  new THREE.MeshBasicMaterial({ color: 0xF7D154, side: THREE.DoubleSide, depthWrite: false })
);
beaconRing.rotation.x = -Math.PI / 2;
beaconRing.visible = false;
scene.add(beaconRing);

// =========================================================================
// 6. HERO CAR "BUZZY" + 16 AI VEHICLES
// =========================================================================
// Sculpted realistic curved vehicles (extruded side profile, sloped glass, mirrors, roof pods & contact shadows)
const carProfileShape = new THREE.Shape();
carProfileShape.moveTo(-2.1, 0.0);
carProfileShape.lineTo(2.1, 0.0);
carProfileShape.quadraticCurveTo(2.25, 0.55, 1.95, 0.92);
carProfileShape.lineTo(1.22, 1.02);
carProfileShape.quadraticCurveTo(0.82, 1.72, 0.45, 1.82);
carProfileShape.lineTo(-0.88, 1.82);
carProfileShape.quadraticCurveTo(-1.32, 1.68, -1.62, 1.05);
carProfileShape.lineTo(-1.98, 0.95);
carProfileShape.quadraticCurveTo(-2.25, 0.55, -2.1, 0.0);
carProfileShape.closePath();

const sharedCarExtGeo = new THREE.ExtrudeGeometry(carProfileShape, {
  depth: 2.02,
  bevelEnabled: true,
  bevelThickness: 0.12,
  bevelSize: 0.12,
  bevelSegments: 1,
  curveSegments: 8,
});
sharedCarExtGeo.center();
sharedCarExtGeo.rotateY(-Math.PI / 2);

const wheelGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.36, 12);
const hubGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.4, 8);
const wheelMat = vectorMat(PAL_SHADOW);
const hubMat = vectorMat('#FFFFFF');
const headLightMat = new THREE.MeshBasicMaterial({ color: 0xFFF6C9 });
const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xF46197 });
const glassBandMat = vectorMat('#DCF5FF', { gloss: 0.95 });
const headlightConeMats = [];

function buildVehicle(color, isHero = false, kind = 'car') {
  const g = new THREE.Group();
  const bodyGrp = new THREE.Group();
  g.add(bodyGrp);

  if (kind === 'bike') {
    const fMat = vectorMat(color);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 1.9), fMat);
    frame.position.y = 0.85;
    const rider = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.0, 8), gradMat(color, '#FFFFFF', -0.5, 0.5));
    rider.position.set(0, 1.55, -0.1);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), vectorMat('#FFE2C4'));
    head.position.set(0, 2.25, -0.05);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58), vectorMat('#FFFFFF'));
    helmet.position.set(0, 2.29, -0.05);
    const bwGeo = new THREE.TorusGeometry(0.4, 0.1, 6, 12);
    const w1 = new THREE.Mesh(bwGeo, wheelMat); w1.rotation.y = Math.PI / 2; w1.position.set(0, 0.42, 0.75);
    const w2 = w1.clone(); w2.position.z = -0.75;
    addSoftContactShadow(0, 0.06, 0, 0.75, 1.35, g, 0.38);
    bodyGrp.add(frame, rider, head, helmet);
    g.add(w1, w2);
    return { g, bodyGrp, wheels: [w1, w2], hl: null };
  }

  const len = kind === 'bus' ? 8.2 : kind === 'van' ? 5.2 : 4.3;
  const wid = kind === 'bus' ? 2.5 : 2.2;
  const hgt = kind === 'bus' ? 2.2 : kind === 'van' ? 1.65 : 1.05;

  if (kind === 'car') {
    const ext = new THREE.Mesh(
      sharedCarExtGeo,
      gradMat(color, isHero ? '#FF9A7A' : '#FFFFFF', -0.9, 1.4, { gloss: 0.5 })
    );
    ext.position.set(0, 1.42, 0);
    bodyGrp.add(ext);
    // Recessed wrap-around windshield / side glass + glossy roof cap
    const wind = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.88, 0.52, 2.08), glassBandMat);
    wind.position.set(0, 1.9, -0.1);
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.78, 0.16, 1.48), vectorMat('#FFFFFF', { gloss: 0.5 }));
    roofCap.position.set(0, 2.34, -0.2);
    // Side mirrors
    [-wid / 2 - 0.08, wid / 2 + 0.08].forEach((mx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.18), vectorMat(color));
      m.position.set(mx, 1.56, 0.78);
      bodyGrp.add(m);
    });
    bodyGrp.add(wind, roofCap);
  } else {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(wid, hgt, len),
      gradMat(color, '#FFFFFF', -hgt, hgt * 1.4, { gloss: 0.4 })
    );
    body.position.y = 0.55 + hgt / 2;
    const wind = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.06, 0.68, len * 0.82), glassBandMat);
    wind.position.set(0, 0.85 + hgt * 0.62, 0);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.12, 0.24, len - 0.14), vectorMat('#FFFFFF'));
    roof.position.y = 0.58 + hgt;
    bodyGrp.add(body, wind, roof);
    // AC pod on bus roof or cargo rack on van
    if (kind === 'bus') {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.34, 2.2), vectorMat('#E3ECFA'));
      ac.position.set(0, 0.82 + hgt, 0.4);
      bodyGrp.add(ac);
    } else {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 2.4), vectorMat('#D5E2F5'));
      rack.position.set(0, 0.78 + hgt, -0.35);
      bodyGrp.add(rack);
    }
  }

  // Soft white bumpers front & rear
  const bumpGeo = new THREE.BoxGeometry(wid + 0.1, 0.24, 0.24);
  const bf = new THREE.Mesh(bumpGeo, hubMat); bf.position.set(0, 0.6, len / 2 + 0.05);
  const br = new THREE.Mesh(bumpGeo, hubMat); br.position.set(0, 0.6, -len / 2 - 0.05);
  bodyGrp.add(bf, br);

  // Headlights (+Z front) & taillights (-Z rear)
  const lampGeo = new THREE.BoxGeometry(0.46, 0.24, 0.16);
  [-wid * 0.3, wid * 0.3].forEach((lx) => {
    const f = new THREE.Mesh(lampGeo, headLightMat);
    f.position.set(lx, 0.96, len / 2 + 0.04);
    const r = new THREE.Mesh(lampGeo, tailLightMat);
    r.position.set(lx, 0.96, -len / 2 - 0.04);
    bodyGrp.add(f, r);
  });

  const wheels = [];
  const wz = kind === 'bus' ? 2.6 : 1.28;
  [[-wid / 2, wz], [wid / 2, wz], [-wid / 2, -wz], [wid / 2, -wz]].forEach(([wx, zp]) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.5, zp);
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(wx, 0.5, zp);
    g.add(w, hub);
    wheels.push(w);
  });

  addSoftContactShadow(0, 0.09, 0, wid * 0.80, len * 0.70, g, 0.50);

  if (isHero) {
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xFFE5A3,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    headlightConeMats.push(coneMat);
    [-0.65, 0.65].forEach((lx) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.4, 9.5, 10, 1, true), coneMat);
      cone.rotation.x = Math.PI / 2;
      cone.position.set(lx, 0.45, len / 2 + 4.8);
      cone.scale.set(1, 1, 0.25);
      bodyGrp.add(cone);
    });
  }
  return { g, bodyGrp, wheels, hl: null };
}

const buzzy = buildVehicle(PAL_ACCENT, true, 'car');
buzzy.g.position.set(0, 0.08, 26);
buzzy.g.rotation.y = Math.PI / 2;
scene.add(buzzy.g);
const buzzyState = { status: 'Parked', heading: Math.PI / 2, speed: 0, steer: 0, wps: [], wpIdx: 0, dest: null, hopY: 0, hopV: 0 };

const aiCols = [0xFFD94A, PAL_SECONDARY, PAL_PRIMARY, 0xFF8CB6, 0x9F8CF7, 0x4AD9A8, 0xFFA266, 0x5CD8DC];
const aiVehicles = [];
const nKeys = Array.from(nodes.keys());
for (let k = 0; k < 28; k++) {
  const startKey = nKeys[(k * 3) % nKeys.length];
  const next = adj.get(startKey)[0].to;
  const sn = nodes.get(startKey);
  const nn = nodes.get(next);
  const kind = k === 0 ? 'bus' : k >= 20 ? 'bike' : k % 5 === 0 ? 'bus' : k % 3 === 0 ? 'van' : 'car';
  const v = buildVehicle(k === 0 ? PAL_PRIMARY : aiCols[k % aiCols.length], false, kind);
  v.g.position.set(sn.x, 0.08, sn.z);
  const initHeading = Math.atan2(nn.x - sn.x, nn.z - sn.z);
  v.g.rotation.y = initHeading;
  scene.add(v.g);
  aiVehicles.push({
    v,
    cur: startKey,
    next,
    heading: initHeading,
    spd: kind === 'bike' ? 6.8 : kind === 'bus' ? 8.8 : 11.8,
    laneOff: kind === 'bike' ? 3.9 : 2.1,
    isCityBus: k === 0,
    pause: 0,
  });
}

// =========================================================================
// 7. DIJKSTRA ROUTING, CONNECTIVITY CHECK & ESL DIRECTIONS
// =========================================================================
function dijkstra(startKey, goalKey) {
  if (startKey === goalKey) return [startKey];
  const dist = new Map();
  const prev = new Map();
  const unvis = new Set(adj.keys());
  unvis.forEach((k) => {
    dist.set(k, Infinity);
    prev.set(k, null);
  });
  dist.set(startKey, 0);

  while (unvis.size) {
    let u = null;
    let best = Infinity;
    for (const k of unvis) {
      const d = dist.get(k);
      if (d < best) {
        best = d;
        u = k;
      }
    }
    if (!u || u === goalKey) break;
    unvis.delete(u);
    const edges = adj.get(u) || [];
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (!unvis.has(e.to)) continue;
      const alt = best + e.len;
      if (alt < dist.get(e.to)) {
        dist.set(e.to, alt);
        prev.set(e.to, u);
      }
    }
  }
  const path = [];
  let cur = goalKey;
  while (cur) {
    path.unshift(cur);
    cur = prev.get(cur);
  }
  return path;
}

function verifyTownConnectivity() {
  const start = nearestNode(0, 26);
  const vis = new Set([start]);
  const q = [start];
  while (q.length) {
    const u = q.shift();
    for (const e of adj.get(u) || []) {
      if (!vis.has(e.to)) {
        vis.add(e.to);
        q.push(e.to);
      }
    }
  }
  let ok = 0;
  for (const p of PLACES) {
    if (vis.has(nearestNode(p.rx, p.rz))) ok++;
  }
  if (UI.connBadge) UI.connBadge.textContent = `${ok} / ${PLACES.length} Connected`;
}

function buildDirections(pathKeys, destName) {
  if (pathKeys.length < 2) return `Arrive at ${destName}!`;
  const steps = ['Start straight'];
  for (let i = 1; i < pathKeys.length - 1; i++) {
    const a = nodes.get(pathKeys[i - 1]);
    const b = nodes.get(pathKeys[i]);
    const c = nodes.get(pathKeys[i + 1]);
    const dx1 = b.x - a.x;
    const dz1 = b.z - a.z;
    const dx2 = c.x - b.x;
    const dz2 = c.z - b.z;
    const l1 = Math.hypot(dx1, dz1) || 1;
    const l2 = Math.hypot(dx2, dz2) || 1;
    const cross = (dx1 / l1) * (dz2 / l2) - (dz1 / l1) * (dx2 / l2);
    const s = cross > 0.3 ? 'Turn right' : cross < -0.3 ? 'Turn left' : 'Go straight';
    if (steps[steps.length - 1] !== s) steps.push(s);
  }
  steps.push(`${destName} is here!`);
  return steps.join(' → ');
}

let routeLine = null;
function drawRoute(pts) {
  if (routeLine) {
    scene.remove(routeLine);
    routeLine.geometry.dispose();
    routeLine = null;
  }
  if (!pts || pts.length < 2) return;
  routeLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(p.x, 0.32, p.z))),
    new THREE.LineBasicMaterial({ color: 0x22d3ee })
  );
  scene.add(routeLine);
}

// =========================================================================
// 8. SELECTION, FLOATING LABELS & UI CONTROLS (EVENT DELEGATION + FRAGMENTS)
// =========================================================================
let selectedPlace = null;
let activeCat = 'All';
let camMode = 'orbit';
let camGoalT = null;
let camGoalP = null;
let lastSpeedText = '';

const labelEls = new Map();
const labelFrag = document.createDocumentFragment();
PLACES.forEach((p) => {
  const el = document.createElement('div');
  el.className = 'float-lbl';
  el.textContent = p.name;
  labelFrag.appendChild(el);
  labelEls.set(p.id, el);
});
UI.labelsLayer.appendChild(labelFrag);

function setSidebarOpen(open) {
  UI.sidebar.classList.toggle('collapsed', !open);
  UI.btnOpenSb.classList.toggle('show', !open);
  document.body.classList.toggle('sb-open', open);
}

function applyUiMode(mode, persist = true) {
  uiMode = mode === 'custom' ? 'custom' : 'quick';
  document.body.classList.toggle('mode-quick', uiMode === 'quick');
  document.body.classList.toggle('mode-custom', uiMode === 'custom');
  UI.modeBtns.forEach((btn) => btn.classList.toggle('is-active', btn.dataset.uiMode === uiMode));
  setSidebarOpen(uiMode === 'custom');
  if (persist) {
    try { localStorage.setItem(UI_MODE_KEY, uiMode); } catch {}
  }
}

function renderCats() {
  const frag = document.createDocumentFragment();
  CATS.forEach((c) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.cat = c;
    btn.textContent = c;
    btn.className = `cat-chip${c === activeCat ? ' active' : ''}`;
    frag.appendChild(btn);
  });
  UI.catRow.replaceChildren(frag);
}

function renderDir() {
  const q = UI.dirSearch.value.trim().toLowerCase();
  const frag = document.createDocumentFragment();
  for (let i = 0; i < PLACES.length; i++) {
    const p = PLACES[i];
    if (activeCat !== 'All' && p.cat !== activeCat) continue;
    if (q) {
      const hay = `${p.name} ${p.alt || ''} ${p.cat}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    const row = document.createElement('div');
    row.className = `dir-item${selectedPlace && selectedPlace.id === p.id ? ' selected' : ''}`;
    row.dataset.id = p.id;
    const dot = document.createElement('span');
    dot.className = 'dir-dot';
    dot.style.background = CAT_COLORS[p.cat] || '#ffd93d';
    const meta = document.createElement('div');
    meta.className = 'dir-meta';
    const name = document.createElement('div');
    name.className = 'dir-name';
    name.textContent = p.name;
    const cat = document.createElement('div');
    cat.className = 'dir-cat';
    cat.textContent = p.cat;
    meta.append(name, cat);
    row.append(dot, meta);
    frag.appendChild(row);
  }
  UI.dirList.replaceChildren(frag);
}

function updateCamBtns() {
  UI.camBtns.forEach((b) => b.classList.toggle('active-sky', b.dataset.cam === camMode));
}

function selectPlace(id, zoom = false) {
  const p = placeById.get(id);
  if (!p) return;
  selectedPlace = p;
  playChime();
  beaconRing.scale.setScalar(Math.max(p.w, p.d) * 0.58 + 2.5);
  beaconRing.position.set(p.x, 0.36, p.z);
  beaconRing.visible = true;
  UI.infoCard.classList.add('show');
  UI.infoCat.textContent = p.cat;
  UI.infoCat.style.background = CAT_COLORS[p.cat] || '#ffd93d';
  UI.infoName.textContent = p.name;
  UI.infoSub.textContent = p.addr;
  UI.infoDesc.textContent = p.desc;
  if (zoom) {
    camMode = 'orbit';
    updateCamBtns();
    camGoalT = new THREE.Vector3(p.x, p.h * 0.35, p.z);
    camGoalP = new THREE.Vector3(p.x - 32, Math.max(24, p.h + 20), p.z + 36);
  }
  renderDir();
  requestRender();
}

function driveTo(p) {
  if (!p) return;
  const st = nearestNode(buzzy.g.position.x, buzzy.g.position.z);
  const gl = nearestNode(p.rx, p.rz);
  const pk = dijkstra(st, gl);
  buzzyState.wps = pk.map((k) => ({ x: nodes.get(k).x, z: nodes.get(k).z }));
  buzzyState.wpIdx = 0;
  buzzyState.dest = p;
  buzzyState.status = 'Auto';
  drawRoute([{ x: buzzy.g.position.x, z: buzzy.g.position.z }, ...buzzyState.wps]);
  UI.dirPill.textContent = buildDirections(pk, p.name);
  UI.dirPill.classList.add('show');
  camMode = 'follow';
  updateCamBtns();
  showToast(`Driving Buzzy to ${p.name}!`);
  requestRender();
}

function applyTod(mode, persist = true) {
  currentTod = mode;
  UI.todBtns.forEach((b) => b.classList.toggle('active', b.dataset.tod === mode));
  if (mode === 'morning') {
    skyUni.top.value.setHex(0x56A0E8);
    skyUni.horizon.value.setHex(0xF5CBB4);
    scene.background.setHex(0xEECBB8);
    scene.fog.color.setHex(0xEECBB8);
    scene.fog.density = 0.00086;
    sharedUniforms.uLightDir.value.set(-0.52, 0.68, 0.42).normalize();
    sharedUniforms.uLightColor.value.set('#FFEEDB');
    sharedUniforms.uBright.value = 0.85;
    sharedUniforms.uShadeMix.value = 0.60;
    sharedUniforms.uLampAmount.value = 0.0;
    moonOrb.visible = false;
    nightDotsMat.opacity = 0;
    headlightConeMats.forEach((m) => { m.opacity = 0; });
    if (anim.lighthouseBeam) { anim.lighthouseBeam.visible = false; anim.lighthouseBeamMat.opacity = 0; }
    lampMats.forEach((m) => m.color.setHex(0xFFF3B0));
  } else if (mode === 'day') {
    skyUni.top.value.setHex(0x439EE3);
    skyUni.horizon.value.setHex(0xB5DFF7);
    scene.background.setHex(0xB5DFF7);
    scene.fog.color.setHex(0xB5DFF7);
    scene.fog.density = 0.00086;
    sharedUniforms.uLightDir.value.set(0.44, 0.80, 0.42).normalize();
    sharedUniforms.uLightColor.value.set('#FFF8EE');
    sharedUniforms.uBright.value = 0.83;
    sharedUniforms.uShadeMix.value = 0.64;
    sharedUniforms.uLampAmount.value = 0.0;
    moonOrb.visible = false;
    nightDotsMat.opacity = 0;
    headlightConeMats.forEach((m) => { m.opacity = 0; });
    if (anim.lighthouseBeam) { anim.lighthouseBeam.visible = false; anim.lighthouseBeamMat.opacity = 0; }
    lampMats.forEach((m) => m.color.setHex(0xFFF3B0));
  } else if (mode === 'sunset') {
    skyUni.top.value.setHex(0x634EB0);
    skyUni.horizon.value.setHex(0xEC8D6C);
    scene.background.setHex(0xE89575);
    scene.fog.color.setHex(0xE89575);
    scene.fog.density = 0.00095;
    sharedUniforms.uLightDir.value.set(0.75, 0.42, -0.35).normalize();
    sharedUniforms.uLightColor.value.set('#FFC99E');
    sharedUniforms.uBright.value = 0.78;
    sharedUniforms.uShadeMix.value = 0.70;
    sharedUniforms.uLampAmount.value = 0.58;
    moonOrb.visible = false;
    nightDotsMat.opacity = 0.24;
    headlightConeMats.forEach((m) => { m.opacity = 0.26; });
    if (anim.lighthouseBeam) { anim.lighthouseBeam.visible = true; anim.lighthouseBeamMat.opacity = 0.24; }
    lampMats.forEach((m) => m.color.setHex(0xFFDF8A));
  } else {
    // Cozy Twilight — moody yet crisp and clearly legible!
    skyUni.top.value.setHex(0x162246);
    skyUni.horizon.value.setHex(0x34487D);
    scene.background.setHex(0x283868);
    scene.fog.color.setHex(0x283868);
    scene.fog.density = 0.00105;
    sharedUniforms.uLightDir.value.set(-0.42, 0.68, -0.40).normalize();
    sharedUniforms.uLightColor.value.set('#B4C7FF');
    sharedUniforms.uBright.value = 0.52;
    sharedUniforms.uShadeMix.value = 0.74;
    sharedUniforms.uLampAmount.value = 0.96;
    moonOrb.visible = true;
    nightDotsMat.opacity = 0.72;
    headlightConeMats.forEach((m) => { m.opacity = 0.46; });
    if (anim.lighthouseBeam) { anim.lighthouseBeam.visible = true; anim.lighthouseBeamMat.opacity = 0.36; }
    lampMats.forEach((m) => m.color.setHex(0xFFEB99));
  }
  if (persist) savePrefs();
  requestRender();
}

function applyFloatingIconsUI() {
  for (let i = 0; i < iconPlaques.length; i++) {
    iconPlaques[i].g.visible = showFloatingIcons;
  }
  if (UI.btnIcons) {
    UI.btnIcons.classList.toggle('active-mint', showFloatingIcons);
    UI.btnIcons.setAttribute('aria-pressed', String(showFloatingIcons));
  }
}

function toggleFloatingIcons() {
  showFloatingIcons = !showFloatingIcons;
  applyFloatingIconsUI();
  playChime();
  showToast(showFloatingIcons ? 'Floating icons ON' : 'Floating icons OFF');
  savePrefs();
  requestRender();
}

function toggleLabels() {
  showAllLabels = !showAllLabels;
  UI.btnLabels.classList.toggle('active-mint', showAllLabels);
  savePrefs();
  requestRender();
}

function toggleMotion() {
  liveMotionOn = !liveMotionOn;
  if (UI.btnMotion) {
    UI.btnMotion.classList.toggle('active-mint', liveMotionOn);
    UI.btnMotion.setAttribute('aria-pressed', String(liveMotionOn));
    const sp = UI.btnMotion.querySelector('span');
    if (sp) sp.textContent = liveMotionOn ? 'Animate' : 'Paused';
  }
  showToast(liveMotionOn ? 'Town animation ON' : 'Town animation paused');
  savePrefs();
  requestRender();
}

function applyTouchControlsUI() {
  document.body.classList.toggle('touch-on', touchControlsOn);
  if (UI.touchControls) UI.touchControls.hidden = !touchControlsOn;
  if (UI.btnTouch) {
    UI.btnTouch.classList.toggle('active-mint', touchControlsOn);
    UI.btnTouch.setAttribute('aria-pressed', String(touchControlsOn));
  }
  if (!touchControlsOn) clearTouchInputs();
}

function toggleTouchControls() {
  touchControlsOn = !touchControlsOn;
  applyTouchControlsUI();
  playChime();
  savePrefs();
}

function resetBuzzy() {
  buzzy.g.position.set(0, 0.08, 26);
  buzzyState.heading = Math.PI / 2;
  smoothCamHeading = Math.PI / 2;
  buzzyState.speed = 0;
  buzzyState.steer = 0;
  buzzyState.hopY = 0;
  buzzyState.hopV = 0;
  buzzyState.wps = [];
  buzzyState.status = 'Parked';
  drawRoute([]);
  UI.dirPill.classList.remove('show');
  showToast('Buzzy reset to Main St!');
  requestRender();
}

function hopBuzzy() {
  if (buzzyState.hopY <= 0.05) {
    buzzyState.hopV = 12.5;
    playBoing();
    requestRender();
  }
}

function toggleSound() {
  soundOn = !soundOn;
  UI.btnSound.classList.toggle('active-mint', soundOn);
  if (soundOn) {
    unlockAudio();
    playChime();
  }
  savePrefs();
}

function toggleFullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
  else document.exitFullscreen().catch(() => {});
}

// Delegated event bindings
UI.catRow.addEventListener('click', (e) => {
  const chip = e.target.closest('.cat-chip');
  if (!chip) return;
  activeCat = chip.dataset.cat;
  playChime();
  Array.from(UI.catRow.children).forEach((el) => el.classList.toggle('active', el === chip));
  renderDir();
});

UI.dirList.addEventListener('click', (e) => {
  const row = e.target.closest('.dir-item');
  if (row && row.dataset.id) selectPlace(row.dataset.id, true);
});

UI.modeBtns.forEach((btn) => btn.addEventListener('click', () => {
  playChime();
  applyUiMode(btn.dataset.uiMode);
}));
UI.dirSearch.addEventListener('input', renderDir);
UI.btnHideSb.addEventListener('click', () => setSidebarOpen(false));
UI.btnOpenSb.addEventListener('click', () => setSidebarOpen(true));
UI.btnCloseInfo.addEventListener('click', () => {
  selectedPlace = null;
  beaconRing.visible = false;
  UI.infoCard.classList.remove('show');
  renderDir();
  requestRender();
});
UI.btnDriveHere.addEventListener('click', () => driveTo(selectedPlace));
UI.btnZoomIn.addEventListener('click', () => {
  if (selectedPlace) selectPlace(selectedPlace.id, true);
});
UI.btnLabels.addEventListener('click', toggleLabels);
if (UI.btnIcons) UI.btnIcons.addEventListener('click', toggleFloatingIcons);
if (UI.btnMotion) UI.btnMotion.addEventListener('click', toggleMotion);
if (UI.btnTouch) UI.btnTouch.addEventListener('click', toggleTouchControls);
UI.btnSound.addEventListener('click', toggleSound);
UI.btnFull.addEventListener('click', toggleFullscreen);
UI.camBtns.forEach((b) => b.addEventListener('click', () => {
  camMode = b.dataset.cam;
  camGoalT = null;
  camGoalP = null;
  playChime();
  updateCamBtns();
  requestRender();
}));
UI.todBtns.forEach((b) => b.addEventListener('click', () => {
  playChime();
  applyTod(b.dataset.tod);
}));

// Analog virtual joystick controller for iPad (pointer-captured, deadzone + snap-back)
const JOY_DEADZONE = 0.14;
const joyState = { x: 0, y: 0, pointerId: null, maxR: 38 };

function setJoyKnob(dx, dy) {
  if (UI.joyKnob) {
    UI.joyKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  }
}

function updateJoystickFromPointer(e) {
  if (!UI.joyBase) return;
  const r = UI.joyBase.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const maxR = Math.max(24, Math.min(r.width, r.height) * 0.32);
  joyState.maxR = maxR;

  let dx = e.clientX - cx;
  let dy = e.clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    const s = maxR / dist;
    dx *= s;
    dy *= s;
  }
  setJoyKnob(dx, dy);

  const nx = dx / maxR;
  const ny = dy / maxR;
  joyState.x = Math.abs(nx) < JOY_DEADZONE ? 0 : nx;
  joyState.y = Math.abs(ny) < JOY_DEADZONE ? 0 : ny;
  if (joyState.x !== 0 || joyState.y !== 0) {
    buzzyState.status = 'Manual';
    buzzyState.wps = [];
    drawRoute([]);
    UI.dirPill.classList.remove('show');
    requestRender();
  }
}

function clearTouchInputs() {
  joyState.pointerId = null;
  joyState.x = 0;
  joyState.y = 0;
  if (UI.joyBase) UI.joyBase.classList.remove('is-active');
  setJoyKnob(0, 0);
}

if (UI.joyBase) {
  UI.joyBase.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (joyState.pointerId !== null) return;
    joyState.pointerId = e.pointerId;
    UI.joyBase.classList.add('is-active');
    try { UI.joyBase.setPointerCapture(e.pointerId); } catch {}
    updateJoystickFromPointer(e);
  });
  UI.joyBase.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyState.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    updateJoystickFromPointer(e);
  });
  const endJoy = (e) => {
    if (e.pointerId !== joyState.pointerId) return;
    e.stopPropagation();
    clearTouchInputs();
  };
  UI.joyBase.addEventListener('pointerup', endJoy);
  UI.joyBase.addEventListener('pointercancel', endJoy);
  UI.joyBase.addEventListener('lostpointercapture', endJoy);
  UI.joyBase.addEventListener('contextmenu', (e) => e.preventDefault());
}

UI.touchActionBtns.forEach((btn) => {
  const act = btn.dataset.touchAction;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    btn.classList.add('is-pressed');
    if (act === 'hop') hopBuzzy();
    else if (act === 'honk') {
      playHonk();
      showToast('Beep-beep!');
    } else if (act === 'reset') {
      resetBuzzy();
    }
  });
  const unpress = (e) => {
    e.stopPropagation();
    btn.classList.remove('is-pressed');
  };
  btn.addEventListener('pointerup', unpress);
  btn.addEventListener('pointercancel', unpress);
  btn.addEventListener('pointerleave', unpress);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
});

window.addEventListener('blur', clearTouchInputs);

const keys = Object.create(null);
const DRIVE_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  keys[e.code] = true;
  if (DRIVE_CODES.has(e.code) || e.code === 'Space') e.preventDefault();
  if (DRIVE_CODES.has(e.code)) {
    buzzyState.status = 'Manual';
    buzzyState.wps = [];
    drawRoute([]);
    UI.dirPill.classList.remove('show');
    requestRender();
  }
  if (e.code === 'Space') {
    hopBuzzy();
  } else if (e.code === 'KeyH') {
    playHonk();
    showToast('Beep-beep!');
  } else if (e.code === 'KeyR') {
    resetBuzzy();
  } else if (e.code === 'KeyL') {
    toggleLabels();
  } else if (e.code === 'KeyI') {
    toggleFloatingIcons();
  } else if (e.code === 'KeyP') {
    toggleMotion();
  } else if (e.code === 'KeyT') {
    toggleTouchControls();
  } else if (e.code === 'KeyM') {
    UI.mmCard.classList.toggle('hidden-map');
    document.body.classList.toggle('mm-hidden', UI.mmCard.classList.contains('hidden-map'));
  } else if (e.code === 'KeyV') {
    toggleSound();
  } else if (e.code === 'KeyF') {
    toggleFullscreen();
  } else if (e.code === 'Digit1') {
    camMode = 'orbit';
    updateCamBtns();
    requestRender();
  } else if (e.code === 'Digit2') {
    camMode = 'follow';
    updateCamBtns();
    requestRender();
  } else if (e.code === 'Digit3') {
    camMode = 'driver';
    updateCamBtns();
    requestRender();
  } else if (e.code === 'Digit4') {
    camMode = 'top';
    updateCamBtns();
    requestRender();
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

// Raycast clicking on 3D buildings
const raycaster = new THREE.Raycaster();
const ptr = new THREE.Vector2();
let dx0 = 0;
let dy0 = 0;
renderer.domElement.addEventListener('pointerdown', (e) => {
  dx0 = e.clientX;
  dy0 = e.clientY;
});
renderer.domElement.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - dx0, e.clientY - dy0) > 6) return;
  ptr.x = (e.clientX / window.innerWidth) * 2 - 1;
  ptr.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(ptr, camera);
  const hits = raycaster.intersectObjects(clickTargets, false);
  if (hits.length > 0 && hits[0].object.userData.buildingId) {
    selectPlace(hits[0].object.userData.buildingId, false);
  }
});

// =========================================================================
// 9. INTERACTIVE 2D MINIMAP WITH CACHED STATIC BACKGROUND LAYER
// =========================================================================
const mm = UI.mm;
const mctx = mm.getContext('2d');
const mmBg = document.createElement('canvas');
let mmBig = false;

function buildMinimapBg() {
  const W = mm.width;
  const H = mm.height;
  const sc = W / 450;
  const tx = (x) => W / 2 + x * sc;
  const ty = (z) => H / 2 + 21 * sc + z * sc;
  mmBg.width = W;
  mmBg.height = H;
  const ctx = mmBg.getContext('2d');

  // Endless grass & sea matching the 3D coastal world
  ctx.fillStyle = '#5EB076';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#2B96D4';
  ctx.fillRect(0, ty(COAST_Z), W, H - ty(COAST_Z));
  // Sandy beach cove matching 3D scene
  ctx.fillStyle = '#DFB96E';
  ctx.fillRect(tx(-BEACH_HALF_W), ty(BEACH_Z0), BEACH_HALF_W * 2 * sc, BEACH_DEPTH * sc);
  // Concrete seawall edges
  ctx.fillStyle = '#B8C0D6';
  ctx.fillRect(tx(-210), ty(82), 142 * sc, 9.5 * sc);
  ctx.fillRect(tx(68), ty(82), 142 * sc, 9.5 * sc);
  // Railway
  ctx.strokeStyle = '#6C7AA0';
  ctx.lineWidth = 3 * sc;
  ctx.beginPath();
  ctx.moveTo(0, ty(RAIL_Z));
  ctx.lineTo(W, ty(RAIL_Z));
  ctx.stroke();
  // Richer gradient roads on minimap matching 3D roads
  const rg = ctx.createLinearGradient(0, 0, W, H);
  rg.addColorStop(0, '#4F98D9');
  rg.addColorStop(0.5, '#7E8CC9');
  rg.addColorStop(1, '#C87FA1');
  ctx.strokeStyle = rg;
  ctx.lineWidth = 6 * sc;
  roadSegs.forEach(([x1, z1, x2, z2]) => {
    ctx.beginPath();
    ctx.moveTo(tx(x1), ty(z1));
    ctx.lineTo(tx(x2), ty(z2));
    ctx.stroke();
  });
}

UI.mmToggle.addEventListener('click', (e) => {
  mmBig = !mmBig;
  mm.width = mmBig ? 330 : 230;
  mm.height = mmBig ? 280 : 200;
  document.body.classList.toggle('mm-big', mmBig);
  e.target.textContent = mmBig ? 'Shrink' : 'Expand';
  buildMinimapBg();
  requestRender();
});

mm.addEventListener('click', (e) => {
  const r = mm.getBoundingClientRect();
  const mx = (e.clientX - r.left) * (mm.width / r.width);
  const my = (e.clientY - r.top) * (mm.height / r.height);
  const sc = mm.width / 450;
  const wx = (mx - mm.width / 2) / sc;
  const wz = (my - mm.height / 2 - 21 * sc) / sc;
  let best = null;
  let bd = 26;
  for (let i = 0; i < PLACES.length; i++) {
    const p = PLACES[i];
    const d = Math.hypot(wx - p.x, wz - p.z);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  if (best) {
    selectPlace(best.id, false);
    driveTo(best);
  }
});

function drawMinimap() {
  const W = mm.width;
  const H = mm.height;
  const sc = W / 450;
  const tx = (x) => W / 2 + x * sc;
  const ty = (z) => H / 2 + 21 * sc + z * sc;
  mctx.drawImage(mmBg, 0, 0);

  if (buzzyState.wps.length > 0) {
    mctx.strokeStyle = '#22d3ee';
    mctx.lineWidth = 3;
    mctx.beginPath();
    mctx.moveTo(tx(buzzy.g.position.x), ty(buzzy.g.position.z));
    for (let i = buzzyState.wpIdx; i < buzzyState.wps.length; i++) {
      const wp = buzzyState.wps[i];
      mctx.lineTo(tx(wp.x), ty(wp.z));
    }
    mctx.stroke();
  }
  for (let i = 0; i < PLACES.length; i++) {
    const p = PLACES[i];
    const isSel = selectedPlace && selectedPlace.id === p.id;
    mctx.fillStyle = isSel ? '#F7D154' : (CAT_COLORS[p.cat] || '#fff');
    mctx.strokeStyle = '#4B5B8F';
    mctx.lineWidth = 1.2;
    mctx.beginPath();
    mctx.arc(tx(p.x), ty(p.z), isSel ? 5 : 3, 0, Math.PI * 2);
    mctx.fill();
    mctx.stroke();
  }
  mctx.fillStyle = '#F46197';
  mctx.fillRect(tx(trainGroup.position.x - 14), ty(RAIL_Z - 3), 28 * sc, 6 * sc);

  mctx.save();
  mctx.translate(tx(buzzy.g.position.x), ty(buzzy.g.position.z));
  mctx.rotate(-buzzyState.heading + Math.PI);
  mctx.fillStyle = '#F46197';
  mctx.strokeStyle = '#4B5B8F';
  mctx.lineWidth = 1.4;
  mctx.beginPath();
  mctx.moveTo(0, -6);
  mctx.lineTo(4.5, 4.5);
  mctx.lineTo(-4.5, 4.5);
  mctx.closePath();
  mctx.fill();
  mctx.stroke();
  mctx.restore();
}

// =========================================================================
// 10. MAIN ON-DEMAND RENDER LOOP (ZERO AMBIENT MOTION BY DEFAULT)
// =========================================================================
const clock = new THREE.Clock();
const proj = new THREE.Vector3();
const tmpPos = new THREE.Vector3();
const tmpTarget = new THREE.Vector3();
const prevCamPos = new THREE.Vector3();
const prevCamTgt = new THREE.Vector3();
const camLookVec = new THREE.Vector3(0, 4, -18);
let smoothCamHeading = Math.PI / 2;
let dingPlayed = false;
let labelsVisiblePrev = false;

document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearTouchInputs();
  else {
    clock.getDelta();
    requestRender();
  }
});

function animate() {
  requestAnimationFrame(animate);
  if (document.hidden) return;

  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  let moved = false;

  // Ambient town motion runs ONLY when user enables Live Motion toggle (default OFF)
  if (liveMotionOn) {
    moved = true;
    for (let i = 0; i < anim.spinMeshes.length; i++) anim.spinMeshes[i].rotation.y += dt * 1.2;
    if (anim.windmillSails) anim.windmillSails.rotation.z += dt * 1.1;
    if (anim.radarBar) anim.radarBar.rotation.y += dt * 2.2;
    if (anim.lighthouseBeam) anim.lighthouseBeam.rotation.y += dt * 0.85;
    if (anim.gantryTrolley) anim.gantryTrolley.position.x = -2 + Math.sin(t * 0.8) * 8;
    if (anim.fountainSpray) anim.fountainSpray.scale.y = 0.86 + Math.sin(t * 5.2) * 0.14;
    if (anim.skyBeaconMat) anim.skyBeaconMat.color.setHex(Math.sin(t * 4) > 0 ? 0xF46197 : 0x5A6B9C);
    const flash = Math.sin(t * 8) > 0;
    for (let i = 0; i < anim.lightbarMats.length; i++) {
      const lb = anim.lightbarMats[i];
      lb.r.color.setHex(flash ? 0xF46197 : 0x8F4E6A);
      lb.b.color.setHex(!flash ? 0x54BDF4 : 0x4B5B8F);
    }

    Tex.water.offset.x = (t * 0.04) % 1;
    for (let i = 0; i < foamArcs.length; i++) {
      foamArcs[i].position.z = 114 + i * 3.8 + Math.sin(t * 1.8 + i) * 1.3;
    }
    for (let i = 0; i < anim.sailboats.length; i++) {
      const s = anim.sailboats[i];
      s.g.rotation.z = Math.sin(t * 1.8 + s.ph) * 0.07;
    }
    for (let i = 0; i < anim.duckies.length; i++) {
      const d = anim.duckies[i];
      d.g.position.y = 0.6 + Math.sin(t * 2.6 + d.ph) * 0.12;
    }
    if (showFloatingIcons) {
      for (let i = 0; i < iconPlaques.length; i++) {
        const pq = iconPlaques[i];
        pq.g.position.y = pq.baseY + Math.sin(t * 1.45 + pq.ph) * 0.9;
      }
    }
    for (let i = 0; i < anim.steamPuffs.length; i++) {
      const p = anim.steamPuffs[i];
      if (p.local) {
        const ph = (p.ph + t * 0.35) % 1;
        p.m.position.set(-8 + ph * 3.0, 15.2 + ph * 5.8, -2.4);
        p.m.scale.setScalar(0.65 + ph * 0.9);
      } else {
        const ph = (p.ph + t * 0.35) % 1;
        p.m.position.set(p.bx + ph * 3.2, p.by + ph * 6.5, p.bz);
        p.m.scale.setScalar(0.7 + ph * 1.1);
      }
    }
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      c.g.position.x += c.spd * dt;
      if (c.g.position.x > 260) c.g.position.x = -260;
    }
    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      const a = b.ang + t * 0.24;
      b.g.position.set(Math.cos(a) * b.rad, b.h + Math.sin(t * 2 + b.ang) * 1.2, Math.sin(a) * b.rad);
      b.g.rotation.y = -a;
      const fl = Math.sin(t * 8 + b.ang * 3) * 0.45;
      b.l.rotation.z = fl;
      b.r.rotation.z = -fl;
    }

    const pa = t * 0.32;
    const px = -78 + Math.cos(pa) * 52;
    const pz = -154 + Math.sin(pa) * 38;
    propPlane.position.set(px, 54, pz);
    propPlane.rotation.y = Math.atan2(-Math.sin(pa) * 52, Math.cos(pa) * 38);
    propeller.rotation.z += dt * 24;

    trainGroup.position.x += 28 * dt;
    if (trainGroup.position.x > 220) trainGroup.position.x = -220;
    const nearCrossing = Math.abs(trainGroup.position.x + 78) < 34;
    for (let i = 0; i < crossingGates.length; i++) {
      const cg = crossingGates[i];
      const targetRot = nearCrossing ? 0 : cg.side * -Math.PI * 0.46;
      cg.piv.rotation.z = lerp(cg.piv.rotation.z, targetRot, clamp(dt * 5, 0, 1));
    }
    const lampHex = nearCrossing && Math.sin(t * 10) > 0 ? 0xF46197 : 0x5A6B9C;
    for (let i = 0; i < crossLightMats.length; i++) crossLightMats[i].color.setHex(lampHex);
    if (nearCrossing && !dingPlayed) {
      playDing();
      dingPlayed = true;
    } else if (!nearCrossing) {
      dingPlayed = false;
    }

    for (let i = 0; i < peds.length; i++) {
      const p = peds[i];
      const mv = p.spd * dt * p.dir;
      if (p.horiz) {
        p.g.position.x += mv;
        if (p.g.position.x > 176 || p.g.position.x < -176) p.dir *= -1;
        p.g.rotation.y = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        p.g.position.z += mv;
        if (p.g.position.z > 74 || p.g.position.z < -120) p.dir *= -1;
        p.g.rotation.y = p.dir > 0 ? 0 : Math.PI;
      }
      p.g.position.y = p.baseY + Math.abs(Math.sin(t * 7 + p.ph)) * 0.16;
    }

    for (let i = 0; i < aiVehicles.length; i++) {
      const a = aiVehicles[i];
      if (a.pause > 0) {
        a.pause -= dt;
        continue;
      }
      const p = a.v.g.position;
      const zDiff = Math.abs(p.z - RAIL_Z);
      if (nearCrossing && Math.abs(p.x + 78) < 4 && zDiff > 5.5 && zDiff < 13) continue;

      const curN = nodes.get(a.cur);
      const nextN = nodes.get(a.next);
      const dx = nextN.x - curN.x;
      const dz = nextN.z - curN.z;
      const len = Math.hypot(dx, dz) || 1;
      const lOff = a.laneOff || 2.1;
      const tx = nextN.x - (dz / len) * lOff;
      const tz = nextN.z + (dx / len) * lOff;
      const remX = tx - p.x;
      const remZ = tz - p.z;
      const dist = Math.hypot(remX, remZ);
      const crossingAhead = nearCrossing && Math.abs(p.x + 78) < 5 && zDiff > 4.5 && zDiff < 16;
      const targetSpd = crossingAhead ? 0 : a.spd;
      a.curSpd = lerp(a.curSpd ?? a.spd, targetSpd, damp(3.5, dt));
      if (a.curSpd > 0.15) {
        a.heading = lerpAng(a.heading, Math.atan2(remX, remZ), damp(4.2, dt));
        p.x += Math.sin(a.heading) * a.curSpd * dt;
        p.z += Math.cos(a.heading) * a.curSpd * dt;
        a.v.g.rotation.y = a.heading;
        for (let wi = 0; wi < a.v.wheels.length; wi++) a.v.wheels[wi].rotation.x += a.curSpd * dt * 2.0;
      }

      if (dist < 3.4) {
        if (a.isCityBus && Math.hypot(p.x + 26, p.z - 26) < 4) a.pause = 2.6;
        const prev = a.cur;
        a.cur = a.next;
        const all = adj.get(a.cur);
        const opts = all.filter((e) => e.to !== prev);
        const pick = opts.length ? opts[Math.floor(Math.random() * opts.length)] : all[0];
        a.next = pick.to;
      }
    }
  }

  // Hero Car Buzzy — silky-smooth exponential damping & corner ease to prevent motion sickness!
  const bp = buzzy.g.position;
  let targetBodyPitch = 0;
  let targetBodyRoll = 0;
  if (buzzyState.status === 'Auto' && buzzyState.wpIdx < buzzyState.wps.length) {
    moved = true;
    const wp = buzzyState.wps[buzzyState.wpIdx];
    const nextWp = buzzyState.wps[buzzyState.wpIdx + 1];
    // Look-ahead smoothing around corners so turns curve gracefully
    let aimX = wp.x;
    let aimZ = wp.z;
    const d = Math.hypot(wp.x - bp.x, wp.z - bp.z);
    if (nextWp && d < 9.5) {
      const blend = clamp((9.5 - d) / 9.5, 0, 0.55);
      aimX = lerp(wp.x, nextWp.x, blend);
      aimZ = lerp(wp.z, nextWp.z, blend);
    }
    const desiredHeading = Math.atan2(aimX - bp.x, aimZ - bp.z);
    const turnErr = Math.abs(normAng(desiredHeading - buzzyState.heading));
    const cornerSpeed = turnErr > 0.65 ? 9.5 : turnErr > 0.25 ? 13.0 : 16.5;
    buzzyState.speed = lerp(buzzyState.speed, cornerSpeed, damp(2.8, dt));
    buzzyState.heading = lerpAng(buzzyState.heading, desiredHeading, damp(4.0, dt));
    bp.x += Math.sin(buzzyState.heading) * buzzyState.speed * dt;
    bp.z += Math.cos(buzzyState.heading) * buzzyState.speed * dt;
    targetBodyRoll = clamp(-normAng(desiredHeading - buzzyState.heading) * 0.14, -0.09, 0.09);
    if (d < 3.6) buzzyState.wpIdx++;
    if (buzzyState.wpIdx >= buzzyState.wps.length) {
      buzzyState.speed = 0;
      buzzyState.status = 'Parked';
      drawRoute([]);
      buzzyState.hopV = 9.0;
      playFanfare();
      UI.dirPill.classList.remove('show');
      if (buzzyState.dest) showToast(`Arrived at ${buzzyState.dest.name}!`);
    }
  } else if (buzzyState.status === 'Manual') {
    const kbAcc = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const kbSt = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0);
    const acc = kbAcc !== 0 ? kbAcc : -joyState.y;
    const st = kbSt !== 0 ? kbSt : -joyState.x;
    if (Math.abs(acc) > 0.01 || Math.abs(st) > 0.01 || Math.abs(buzzyState.speed) > 0.04) {
      moved = true;
      const targetSpd = acc > 0.01 ? acc * 20 : acc < -0.01 ? acc * 9 : 0;
      const accelRate = Math.abs(acc) > 0.01 ? 2.4 : 2.1;
      const prevSpd = buzzyState.speed;
      buzzyState.speed = lerp(buzzyState.speed, targetSpd, damp(accelRate, dt));
      // Speed-sensitive steering prevents horizon whipping on high-speed turns
      const steerLimit = lerp(0.55, 0.34, clamp(Math.abs(buzzyState.speed) / 20, 0, 1));
      buzzyState.steer = lerp(buzzyState.steer, st * steerLimit, damp(5.2, dt));
      if (Math.abs(buzzyState.speed) > 0.2) buzzyState.heading += buzzyState.steer * buzzyState.speed * 0.115 * dt;

      targetBodyPitch = clamp(-(buzzyState.speed - prevSpd) * 0.4, -0.06, 0.06);
      targetBodyRoll = clamp(-buzzyState.steer * clamp(buzzyState.speed / 12, -1, 1) * 0.14, -0.08, 0.08);

      const nx = clamp(bp.x + Math.sin(buzzyState.heading) * buzzyState.speed * dt, -196, 196);
      const maxZ = Math.abs(nx) < BEACH_HALF_W - 2 ? 102 : 95;
      const nz = clamp(bp.z + Math.cos(buzzyState.heading) * buzzyState.speed * dt, -182, maxZ);
      const hit = aabbs.some((a) => nx > a.minX && nx < a.maxX && nz > a.minZ && nz < a.maxZ);
      if (!hit) {
        bp.x = nx;
        bp.z = nz;
      } else {
        buzzyState.speed *= -0.18;
      }
      if (Math.abs(buzzyState.speed) <= 0.04 && Math.abs(acc) <= 0.01) buzzyState.speed = 0;
    }
  }
  if (buzzyState.hopY > 0 || buzzyState.hopV !== 0) {
    moved = true;
    buzzyState.hopY += buzzyState.hopV * dt;
    buzzyState.hopV -= 32 * dt;
    if (buzzyState.hopY <= 0) {
      buzzyState.hopY = 0;
      buzzyState.hopV = 0;
    }
  }
  if (moved) {
    bp.y = 0.08 + buzzyState.hopY;
    buzzy.g.rotation.y = buzzyState.heading;
    if (buzzy.bodyGrp) {
      buzzy.bodyGrp.rotation.x = lerp(buzzy.bodyGrp.rotation.x, targetBodyPitch, damp(6, dt));
      buzzy.bodyGrp.rotation.z = lerp(buzzy.bodyGrp.rotation.z, targetBodyRoll, damp(6, dt));
    }
    const sq = buzzyState.hopY > 0.2 ? 1 + buzzyState.hopY * 0.04 : 1;
    buzzy.g.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    for (let wi = 0; wi < buzzy.wheels.length; wi++) buzzy.wheels[wi].rotation.x += buzzyState.speed * dt * 2.2;
  }

  const speedText = `${Math.round(Math.abs(buzzyState.speed) * 2.2)} MPH`;
  if (speedText !== lastSpeedText) {
    lastSpeedText = speedText;
    UI.buzzySpeed.textContent = speedText;
  }

  // Camera Modes — critically damped, horizon-locked Follow & Driver POV (NO OrbitControls fighting!)
  const lockedCam = camMode === 'follow' || camMode === 'driver';
  controls.enabled = !lockedCam;
  if (camMode === 'follow') {
    smoothCamHeading = lerpAng(smoothCamHeading, buzzyState.heading, damp(3.2, dt));
    tmpPos.set(
      bp.x - Math.sin(smoothCamHeading) * 25,
      14.5,
      bp.z - Math.cos(smoothCamHeading) * 25
    );
    tmpTarget.set(
      bp.x + Math.sin(smoothCamHeading) * 5,
      2.2,
      bp.z + Math.cos(smoothCamHeading) * 5
    );
    if (camera.position.distanceTo(tmpPos) > 0.04 || camLookVec.distanceTo(tmpTarget) > 0.04) {
      camera.position.lerp(tmpPos, damp(3.4, dt));
      camLookVec.lerp(tmpTarget, damp(4.2, dt));
      camera.lookAt(camLookVec);
      controls.target.copy(camLookVec);
      moved = true;
    }
  } else if (camMode === 'driver') {
    // Horizon-locked driver POV right ahead of windshield (zero hop shake, zero hood clip)
    smoothCamHeading = lerpAng(smoothCamHeading, buzzyState.heading, damp(4.8, dt));
    tmpPos.set(
      bp.x + Math.sin(smoothCamHeading) * 1.4,
      3.1,
      bp.z + Math.cos(smoothCamHeading) * 1.4
    );
    tmpTarget.set(
      bp.x + Math.sin(smoothCamHeading) * 28,
      2.65,
      bp.z + Math.cos(smoothCamHeading) * 28
    );
    if (camera.position.distanceTo(tmpPos) > 0.03 || camLookVec.distanceTo(tmpTarget) > 0.03) {
      camera.position.lerp(tmpPos, damp(6.5, dt));
      camLookVec.lerp(tmpTarget, damp(6.2, dt));
      camera.lookAt(camLookVec);
      controls.target.copy(camLookVec);
      moved = true;
    }
  } else if (camMode === 'top') {
    tmpPos.set(0, 520, 12);
    tmpTarget.set(0, 0, -20);
    if (camera.position.distanceTo(tmpPos) > 0.15 || controls.target.distanceTo(tmpTarget) > 0.15) {
      camera.position.lerp(tmpPos, damp(3.2, dt));
      controls.target.lerp(tmpTarget, damp(3.8, dt));
      moved = true;
    }
  } else if (camGoalT && camGoalP) {
    controls.target.lerp(camGoalT, damp(4.2, dt));
    camera.position.lerp(camGoalP, damp(3.8, dt));
    moved = true;
    if (camera.position.distanceTo(camGoalP) < 1.2) {
      camGoalT = null;
      camGoalP = null;
    }
  }

  prevCamPos.copy(camera.position);
  prevCamTgt.copy(controls.target);
  if (!lockedCam) controls.update();
  const camChanged = camera.position.distanceToSquared(prevCamPos) > 1e-6
    || controls.target.distanceToSquared(prevCamTgt) > 1e-6;

  if (!dirty && !moved && !camChanged) return;
  dirty = false;

  // GPU-composited floating 3D labels (updated only on render!)
  if (showAllLabels || selectedPlace) {
    labelsVisiblePrev = true;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    for (let i = 0; i < PLACES.length; i++) {
      const p = PLACES[i];
      const el = labelEls.get(p.id);
      const isSel = selectedPlace && selectedPlace.id === p.id;
      if (!showAllLabels && !isSel) {
        if (el.style.display !== 'none') el.style.display = 'none';
        continue;
      }
      proj.set(p.x, p.h + (isSel ? 6.5 : 4.5), p.z).project(camera);
      if (proj.z < 1) {
        el.style.display = 'block';
        el.classList.toggle('selected', Boolean(isSel));
        const sx = Math.round((proj.x * 0.5 + 0.5) * vw);
        const sy = Math.round((-proj.y * 0.5 + 0.5) * vh);
        el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
      } else if (el.style.display !== 'none') {
        el.style.display = 'none';
      }
    }
  } else if (labelsVisiblePrev) {
    labelsVisiblePrev = false;
    labelEls.forEach((el) => { el.style.display = 'none'; });
  }

  drawMinimap();
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  requestRender();
});

// Boot immediately (never miss window.load in module scripts)
buildMinimapBg();
verifyTownConnectivity();
renderCats();
renderDir();
UI.btnLabels.classList.toggle('active-mint', showAllLabels);
applyFloatingIconsUI();
UI.btnSound.classList.toggle('active-mint', soundOn);
if (UI.btnMotion) {
  UI.btnMotion.classList.toggle('active-mint', liveMotionOn);
  UI.btnMotion.setAttribute('aria-pressed', String(liveMotionOn));
  const sp = UI.btnMotion.querySelector('span');
  if (sp) sp.textContent = liveMotionOn ? 'Animate' : 'Paused';
}
applyTouchControlsUI();
applyTod(currentTod, false);
applyUiMode(uiMode, false);
updateCamBtns();
requestRender();
animate();
