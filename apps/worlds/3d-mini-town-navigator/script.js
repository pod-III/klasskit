import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  BEACH_DEPTH,
  BEACH_HALF_W,
  BEACH_Z0,
  addInk,
  buildAllPlaces,
  clamp,
  createTextures,
  createWindowFactory,
  lerp,
  makeRng,
  toon,
} from './buildings.js';

// =========================================================================
// 1. CONSTANTS, STORAGE KEYS & CACHED DOM REFS
// =========================================================================
const UI_MODE_KEY = 'kk_3d-mini-town-navigator_mode';
const PREFS_KEY = 'klasskit_3d-mini-town-navigator_v1';
const RAIL_Z = -110;
const W_ROAD = 10;
const XS = [-130, -78, -26, 26, 78, 130];
const ZS = [-78, -26, 26, 78];

const CAT_COLORS = {
  Town: '#5cc8ff',
  Food: '#ff9ebb',
  Fun: '#ffd93d',
  Transit: '#22d3ee',
  Coast: '#38bdf8',
  Shop: '#b69cff',
  Nature: '#5be49b',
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
  btnSound: document.getElementById('btn-sound'),
  btnFull: document.getElementById('btn-full'),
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
      }));
    } catch {}
  }, 150);
}

const prefs = loadPrefs();
let soundOn = Boolean(prefs.soundOn);
let showAllLabels = Boolean(prefs.showAllLabels);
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
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
UI.wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x9ee0ff, 0.00105);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.6, 1200);
camera.position.set(-72, 108, 198);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.maxPolarAngle = Math.PI * 0.478;
controls.minDistance = 12;
controls.maxDistance = 480;
controls.target.set(0, 2, 0);

const Tex = createTextures();
const windowGlowMats = [];
const makeWindowMat = createWindowFactory(windowGlowMats);

// Sky gradient dome
const skyUni = {
  top: { value: new THREE.Color(0x47b5ff) },
  horizon: { value: new THREE.Color(0xc5eeff) },
};
scene.add(new THREE.Mesh(
  new THREE.SphereGeometry(720, 28, 16),
  new THREE.ShaderMaterial({
    uniforms: skyUni,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top, horizon; varying vec3 vP; void main(){ float h=clamp(normalize(vP).y,0.0,1.0); gl_FragColor=vec4(mix(horizon, top, pow(h,0.55)), 1.0); }',
  })
));

// Plain Moon & subtle night dots
const moonOrb = new THREE.Mesh(new THREE.SphereGeometry(12, 18, 18), new THREE.MeshBasicMaterial({ color: 0xfff3b0 }));
moonOrb.position.set(-160, 140, -240);
moonOrb.visible = false;
scene.add(moonOrb);

const nightDotsGeo = new THREE.BufferGeometry();
const ndArr = new Float32Array(120 * 3);
const ndR = makeRng(707);
for (let i = 0; i < 120; i++) {
  const th = ndR() * Math.PI * 2;
  const ph = ndR() * Math.PI * 0.4 + 0.08;
  const rad = 600;
  ndArr[i * 3] = Math.cos(th) * Math.sin(ph) * rad;
  ndArr[i * 3 + 1] = Math.cos(ph) * rad;
  ndArr[i * 3 + 2] = Math.sin(th) * Math.sin(ph) * rad;
}
nightDotsGeo.setAttribute('position', new THREE.BufferAttribute(ndArr, 3));
const nightDotsMat = new THREE.PointsMaterial({ color: 0xe2e8f0, size: 1.5, transparent: true, opacity: 0, depthWrite: false });
scene.add(new THREE.Points(nightDotsGeo, nightDotsMat));

const hemiLight = new THREE.HemisphereLight(0xeef9ff, 0x7ad96d, 0.92);
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xfff8e1, 1.85);
sunLight.position.set(140, 190, 115);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -225;
sunLight.shadow.camera.right = 225;
sunLight.shadow.camera.top = 200;
sunLight.shadow.camera.bottom = -200;
sunLight.shadow.camera.near = 25;
sunLight.shadow.camera.far = 520;
scene.add(sunLight);

// Clouds (shared sphere geometry!)
const clouds = [];
const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const cloudPuffGeo = new THREE.SphereGeometry(1, 10, 8);
for (let i = 0; i < 10; i++) {
  const g = new THREE.Group();
  [[0, 0, 0, 7.5], [-6.5, -1.5, 1, 5.2], [6.5, -1.2, -1, 5.6], [2, 2.2, 1.5, 4.8]].forEach(([cx, cy, cz, r]) => {
    const m = new THREE.Mesh(cloudPuffGeo, cloudMat);
    m.position.set(cx, cy, cz);
    m.scale.set(r * 1.2, r * 0.72, r * 0.92);
    g.add(m);
  });
  g.position.set(-220 + i * 54, 96 + (i % 3) * 12, -210 + (i % 3) * 42);
  scene.add(g);
  clouds.push({ g, spd: 2.2 + (i % 3) * 0.65 });
}

// Seagulls (shared wing geometry!)
const birds = [];
const birdMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
const wingGeo = new THREE.PlaneGeometry(1.8, 0.42);
for (let i = 0; i < 8; i++) {
  const bg = new THREE.Group();
  const l = new THREE.Mesh(wingGeo, birdMat);
  l.position.x = -0.9;
  const r = new THREE.Mesh(wingGeo, birdMat);
  r.position.x = 0.9;
  bg.add(l, r);
  scene.add(bg);
  birds.push({ g: bg, l, r, ang: (i / 8) * Math.PI * 2, rad: 62 + (i % 3) * 28, h: 44 + (i % 3) * 7 });
}

// =========================================================================
// 4. COASTAL TERRAIN, ROADS (ZERO Z-FIGHTING), BLOCKS & RAILWAY
// =========================================================================
const seabed = new THREE.Mesh(new THREE.PlaneGeometry(760, 260), toon(0x1b7a8c));
seabed.rotation.x = -Math.PI / 2;
seabed.position.set(0, -2.8, 210);
scene.add(seabed);

const ocean = new THREE.Mesh(new THREE.PlaneGeometry(760, 260), toon(0xffffff, { map: Tex.water }));
ocean.rotation.x = -Math.PI / 2;
ocean.position.set(0, -0.75, 208);
scene.add(ocean);

const grass = new THREE.Mesh(new THREE.PlaneGeometry(660, 322), toon(0xffffff, { map: Tex.grass }));
grass.rotation.x = -Math.PI / 2;
grass.position.set(0, 0.0, -79);
grass.receiveShadow = true;
scene.add(grass);

// Golden Beach Cove strictly x in [-68, +68] so Harbour & Port float in OPEN OCEAN!
const beachGeo = new THREE.PlaneGeometry(BEACH_HALF_W * 2, BEACH_DEPTH, 1, 1);
beachGeo.rotateX(-Math.PI / 2);
const bPos = beachGeo.attributes.position;
for (let i = 0; i < bPos.count; i++) {
  const t = (bPos.getZ(i) + BEACH_DEPTH / 2) / BEACH_DEPTH;
  bPos.setY(i, lerp(0.14, -1.1, t));
}
beachGeo.computeVertexNormals();
const beachMesh = new THREE.Mesh(beachGeo, toon(0xffe082));
beachMesh.position.set(0, 0, BEACH_Z0 + BEACH_DEPTH / 2);
beachMesh.receiveShadow = true;
scene.add(beachMesh);

// Concrete Seawall Embankments under the boardwalk flanking the sandy cove
const seawallMat = toon(0xcbd5e1);
const westWall = addInk(new THREE.Mesh(new THREE.BoxGeometry(74, 1.8, 9.5), seawallMat));
westWall.position.set(-105, -0.75, 86.75);
const eastWall = addInk(new THREE.Mesh(new THREE.BoxGeometry(74, 1.8, 9.5), seawallMat));
eastWall.position.set(105, -0.75, 86.75);
scene.add(westWall, eastWall);

// Surf foam arcs ONLY along the sandy beach cove (width 128 < 136)
const foamArcs = [];
for (let i = 0; i < 2; i++) {
  const fm = new THREE.Mesh(
    new THREE.PlaneGeometry(126, 1.8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 })
  );
  fm.rotation.x = -Math.PI / 2;
  fm.position.set(0, -0.71 + i * 0.01, 114 + i * 3.8);
  scene.add(fm);
  foamArcs.push(fm);
}

// Coastal Boardwalk Promenade
const boardwalk = addInk(new THREE.Mesh(new THREE.BoxGeometry(276, 0.36, 5.5), toon(0xd4a373)));
boardwalk.position.set(0, 0.02, 88.25);
boardwalk.receiveShadow = true;
scene.add(boardwalk);
const postGeo = new THREE.BoxGeometry(0.4, 0.85, 0.4);
const postMat = toon(0x92400e);
for (let px = -132; px <= 132; px += 12) {
  const post = new THREE.Mesh(postGeo, postMat);
  post.position.set(px, 0.6, 90.65);
  scene.add(post);
}

// Exact road segments
const roadSegs = [];
ZS.forEach((z) => {
  for (let i = 0; i < XS.length - 1; i++) roadSegs.push([XS[i], z, XS[i + 1], z]);
});
XS.forEach((x) => {
  for (let j = 0; j < ZS.length - 1; j++) {
    const z1 = ZS[j];
    const z2 = ZS[j + 1];
    if (x === -78 && z1 === -78 && z2 === -26) continue;
    if (x === -26 && z1 === -26 && z2 === 26) continue;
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

// Staggered top elevations eliminate coplanar z-fighting at intersections
const asphaltMat = toon(0xffffff, { map: Tex.asphalt });
const dashMat = new THREE.MeshBasicMaterial({ color: 0xfffdf0, polygonOffset: true, polygonOffsetFactor: -2 });
const drawnPads = new Set();
const padGeo = new THREE.BoxGeometry(W_ROAD, 0.16, W_ROAD);

roadSegs.forEach(([x1, z1, x2, z2]) => {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;
  const isH = Math.abs(z1 - z2) < 0.01;
  const seg = new THREE.Mesh(new THREE.BoxGeometry(isH ? len : W_ROAD, 0.14, isH ? W_ROAD : len), asphaltMat);
  seg.position.set(cx, isH ? -0.01 : -0.005, cz);
  seg.receiveShadow = true;
  scene.add(seg);

  const dashGeo = new THREE.PlaneGeometry(isH ? 3.2 : 0.36, isH ? 0.36 : 3.2);
  for (let d = -len / 2 + 5; d <= len / 2 - 5; d += 7) {
    const dash = new THREE.Mesh(dashGeo, dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(isH ? cx + d : cx, 0.105, isH ? cz : cz + d);
    scene.add(dash);
  }
  [[x1, z1], [x2, z2]].forEach(([nx, nz]) => {
    const k = `${nx},${nz}`;
    if (!drawnPads.has(k)) {
      drawnPads.add(k);
      const pad = new THREE.Mesh(padGeo, asphaltMat);
      pad.position.set(nx, 0.002, nz);
      pad.receiveShadow = true;
      scene.add(pad);
    }
  });
});

// Sidewalks & Merged Super-Block Plazas
const swMat = toon(0xfff3de);
const parkGrassMat = toon(0x6de378);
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

// Railway line (Z = -110)
const ballast = new THREE.Mesh(new THREE.BoxGeometry(420, 0.2, 8.6), toon(0x94a3b8));
ballast.position.set(0, 0.0, RAIL_Z);
scene.add(ballast);
const sleeperGeo = new THREE.BoxGeometry(0.85, 0.16, 5.6);
const sleeperMat = toon(0x8d5b4c);
for (let tx = -204; tx <= 204; tx += 4) {
  const sl = new THREE.Mesh(sleeperGeo, sleeperMat);
  sl.position.set(tx, 0.08, RAIL_Z);
  scene.add(sl);
}
const railMat = toon(0xcbd5e1);
[-1.7, 1.7].forEach((rz) => {
  const r = new THREE.Mesh(new THREE.BoxGeometry(420, 0.14, 0.22), railMat);
  r.position.set(0, 0.24, RAIL_Z + rz);
  scene.add(r);
});
// Timber grade crossing planks where Airport Spur crosses the railway
const crossingDeck = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.18, 7.6), toon(0xc69c6d));
crossingDeck.position.set(-78, 0.12, RAIL_Z);
scene.add(crossingDeck);

// Fixed positive-width striped Railroad Level Crossing Boom Gates
const crossingGates = [];
const crossLightMats = [];
const gateArmMat = toon(0xffffff, { map: Tex.gateStripe });
[-6.2, 6.2].forEach((dx, idx) => {
  const gz = idx === 0 ? RAIL_Z + 5.8 : RAIL_Z - 5.8;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 4.5, 6), toon(0x1e293b));
  post.position.set(-78 + dx, 2.25, gz);
  scene.add(post);
  const lm = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  crossLightMats.push(lm);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), lm);
  lamp.position.set(-78 + dx, 4.4, gz);
  scene.add(lamp);
  const piv = new THREE.Group();
  piv.position.set(-78 + dx, 2.0, gz);
  const arm = addInk(new THREE.Mesh(new THREE.BoxGeometry(11, 0.32, 0.24), gateArmMat));
  arm.position.x = idx === 0 ? -5.5 : 5.5;
  piv.add(arm);
  scene.add(piv);
  crossingGates.push({ piv, side: idx === 0 ? 1 : -1 });
});

// Streetlamps (shared pole & bulb geometries)
const lampMats = [];
const lampPoleGeo = new THREE.CylinderGeometry(0.14, 0.18, 5.2, 6);
const lampPoleMat = toon(0x334155);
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

// Commuter Train on Z = -110
const trainGroup = new THREE.Group();
const trainWinMat = toon(0x8ce0ff);
[0xff6b6b, 0xfff3de, 0xfff3de, 0xfff3de].forEach((col, i) => {
  const car = new THREE.Group();
  car.position.x = -i * 15;
  const body = addInk(new THREE.Mesh(new THREE.BoxGeometry(13.2, 3.8, 3.8), toon(col)));
  body.position.y = 2.4;
  body.castShadow = true;
  const winBand = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.1, 3.9), trainWinMat);
  winBand.position.y = 2.9;
  car.add(body, winBand);
  trainGroup.add(car);
});
trainGroup.position.set(-165, 0, RAIL_Z);
scene.add(trainGroup);

// Properly oriented circling propeller plane over Airport
const propPlane = new THREE.Group();
const propModel = new THREE.Group();
const fuse = addInk(new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 5.5, 6, 8), toon(0xffd93d)));
fuse.rotation.x = Math.PI / 2;
const planeWing = addInk(new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.28, 1.7), toon(0xff6b6b)));
const tailFin = addInk(new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.0, 1.4), toon(0xff6b6b)));
tailFin.position.set(0, 1.1, -3.1);
const propeller = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 0.16), toon(0x1e293b));
propeller.position.set(0, 0, 3.85);
propModel.add(fuse, planeWing, tailFin, propeller);
propModel.rotation.z = -0.22; // gentle banking tilt into left turn
propPlane.add(propModel);
scene.add(propPlane);

// 36 Chibi pedestrians (south row walks right along the sunny boardwalk!)
const peds = [];
const pCols = [0xff6b6b, 0x5cc8ff, 0xffd93d, 0x5be49b, 0xb69cff];
const pBodyGeo = new THREE.CylinderGeometry(0.4, 0.55, 1.2, 8);
const pHeadGeo = new THREE.SphereGeometry(0.4, 8, 8);
const pHeadMat = toon(0xffe0bd);
const pRng = makeRng(404);
for (let i = 0; i < 36; i++) {
  const pg = new THREE.Group();
  const b = addInk(new THREE.Mesh(pBodyGeo, toon(pCols[i % pCols.length])));
  b.position.y = 0.6;
  const h = addInk(new THREE.Mesh(pHeadGeo, pHeadMat));
  h.position.y = 1.5;
  pg.add(b, h);
  const horiz = i % 2 === 0;
  const baseZ = ZS[i % 4];
  const lane = horiz ? (baseZ === 78 ? 88.2 : baseZ + 6.4) : XS[i % 6] + 6.4;
  const t = -110 + pRng() * 220;
  const baseY = horiz && baseZ === 78 ? 0.22 : 0.18;
  pg.position.set(horiz ? t : lane, baseY, horiz ? lane : t);
  scene.add(pg);
  peds.push({ g: pg, horiz, baseY, dir: pRng() > 0.5 ? 1 : -1, spd: 2.2 + pRng() * 1.4, ph: pRng() * 6.28 });
}

// Tracked beacon ring
const beaconRing = new THREE.Mesh(
  new THREE.RingGeometry(1.0, 1.07, 48),
  new THREE.MeshBasicMaterial({ color: 0xffd93d, side: THREE.DoubleSide, depthWrite: false })
);
beaconRing.rotation.x = -Math.PI / 2;
beaconRing.visible = false;
scene.add(beaconRing);

// =========================================================================
// 6. HERO CAR "BUZZY" + 16 AI VEHICLES
// =========================================================================
const wheelGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.34, 10);
const wheelMat = toon(0x1e293b);
const headLightMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
const glassBandMat = toon(0x8ce0ff);

function buildVehicle(color, isHero = false, kind = 'car') {
  const g = new THREE.Group();
  const len = kind === 'bus' ? 8.2 : kind === 'van' ? 5.2 : 4.2;
  const wid = kind === 'bus' ? 2.5 : 2.2;
  const hgt = kind === 'bus' ? 2.2 : kind === 'van' ? 1.65 : 1.05;
  const body = addInk(new THREE.Mesh(new THREE.BoxGeometry(wid, hgt, len), toon(color)));
  body.position.y = 0.55 + hgt / 2;
  body.castShadow = true;
  g.add(body);

  if (kind === 'car') {
    const cab = addInk(new THREE.Mesh(new THREE.BoxGeometry(wid * 0.84, 0.85, len * 0.5), toon(0xfffdf7)));
    cab.position.set(0, 1.8, -0.15);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.86, 0.52, len * 0.42), glassBandMat);
    wind.position.set(0, 1.84, -0.15);
    g.add(cab, wind);
  } else {
    const wind = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.05, 0.65, len * 0.82), glassBandMat);
    wind.position.set(0, 0.85 + hgt * 0.62, 0);
    g.add(wind);
  }

  // Headlights (+Z front) & taillights (-Z rear)
  const lampGeo = new THREE.BoxGeometry(0.42, 0.24, 0.14);
  [-wid * 0.3, wid * 0.3].forEach((lx) => {
    const f = new THREE.Mesh(lampGeo, headLightMat);
    f.position.set(lx, 0.95, len / 2 + 0.03);
    const r = new THREE.Mesh(lampGeo, tailLightMat);
    r.position.set(lx, 0.95, -len / 2 - 0.03);
    g.add(f, r);
  });

  const wheels = [];
  const wz = kind === 'bus' ? 2.6 : 1.25;
  [[-wid / 2, wz], [wid / 2, wz], [-wid / 2, -wz], [wid / 2, -wz]].forEach(([wx, zp]) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.5, zp);
    g.add(w);
    wheels.push(w);
  });

  let hl = null;
  if (isHero) {
    hl = new THREE.SpotLight(0xfff3c4, 0, 42, Math.PI / 6, 0.6, 1.2);
    hl.position.set(0, 1.0, 2.2);
    hl.target.position.set(0, 0, 18);
    g.add(hl, hl.target);
  }
  return { g, wheels, hl };
}

const buzzy = buildVehicle(0xff4757, true, 'car');
buzzy.g.position.set(0, 0.08, 26);
scene.add(buzzy.g);
const buzzyState = { status: 'Parked', heading: 0, speed: 0, steer: 0, wps: [], wpIdx: 0, dest: null, hopY: 0, hopV: 0 };

const aiCols = [0xffd93d, 0x5cc8ff, 0x5be49b, 0xff9ebb, 0xffffff, 0xb69cff, 0xffa756, 0x2dd4bf];
const aiVehicles = [];
const nKeys = Array.from(nodes.keys());
for (let k = 0; k < 16; k++) {
  const startKey = nKeys[(k * 3) % nKeys.length];
  const next = adj.get(startKey)[0].to;
  const sn = nodes.get(startKey);
  const nn = nodes.get(next);
  const kind = k === 0 ? 'bus' : k % 5 === 0 ? 'bus' : k % 3 === 0 ? 'van' : 'car';
  const v = buildVehicle(k === 0 ? 0x2dd4bf : aiCols[k % aiCols.length], false, kind);
  v.g.position.set(sn.x, 0.08, sn.z);
  const initHeading = Math.atan2(nn.x - sn.x, nn.z - sn.z);
  v.g.rotation.y = initHeading;
  scene.add(v.g);
  aiVehicles.push({
    v,
    cur: startKey,
    next,
    heading: initHeading,
    spd: kind === 'bus' ? 8.2 : 11.2,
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
}

function applyTod(mode, persist = true) {
  currentTod = mode;
  UI.todBtns.forEach((b) => b.classList.toggle('active', b.dataset.tod === mode));
  if (mode === 'morning') {
    skyUni.top.value.setHex(0x63b3ff);
    skyUni.horizon.value.setHex(0xffdfd3);
    scene.fog.color.setHex(0xfce7dc);
    sunLight.position.set(-160, 100, 90);
    sunLight.intensity = 1.65;
    hemiLight.intensity = 0.9;
    moonOrb.visible = false;
    nightDotsMat.opacity = 0;
    windowGlowMats.forEach((m) => { m.emissiveIntensity = 0; });
    if (buzzy.hl) buzzy.hl.intensity = 0;
    lampMats.forEach((m) => m.color.setHex(0xfff3b0));
  } else if (mode === 'day') {
    skyUni.top.value.setHex(0x47b5ff);
    skyUni.horizon.value.setHex(0xc5eeff);
    scene.fog.color.setHex(0x9ee0ff);
    sunLight.position.set(140, 190, 115);
    sunLight.intensity = 1.85;
    hemiLight.intensity = 0.92;
    moonOrb.visible = false;
    nightDotsMat.opacity = 0;
    windowGlowMats.forEach((m) => { m.emissiveIntensity = 0; });
    if (buzzy.hl) buzzy.hl.intensity = 0;
    lampMats.forEach((m) => m.color.setHex(0xfff3b0));
  } else if (mode === 'sunset') {
    skyUni.top.value.setHex(0x8e72ff);
    skyUni.horizon.value.setHex(0xff9a6b);
    scene.fog.color.setHex(0xffb596);
    sunLight.position.set(180, 48, -40);
    sunLight.intensity = 1.5;
    hemiLight.intensity = 0.65;
    moonOrb.visible = false;
    nightDotsMat.opacity = 0.25;
    windowGlowMats.forEach((m) => { m.emissiveIntensity = 0.55; });
    if (buzzy.hl) buzzy.hl.intensity = 45;
    lampMats.forEach((m) => m.color.setHex(0xffe066));
  } else {
    skyUni.top.value.setHex(0x16224a);
    skyUni.horizon.value.setHex(0x31457d);
    scene.fog.color.setHex(0x21305e);
    sunLight.position.set(-120, 140, -60);
    sunLight.intensity = 0.62;
    hemiLight.intensity = 0.45;
    moonOrb.visible = true;
    nightDotsMat.opacity = 0.72;
    windowGlowMats.forEach((m) => { m.emissiveIntensity = 0.95; });
    if (buzzy.hl) buzzy.hl.intensity = 85;
    lampMats.forEach((m) => m.color.setHex(0xffeb80));
  }
  if (persist) savePrefs();
}

function toggleLabels() {
  showAllLabels = !showAllLabels;
  UI.btnLabels.classList.toggle('active-mint', showAllLabels);
  savePrefs();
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
});
UI.btnDriveHere.addEventListener('click', () => driveTo(selectedPlace));
UI.btnZoomIn.addEventListener('click', () => {
  if (selectedPlace) selectPlace(selectedPlace.id, true);
});
UI.btnLabels.addEventListener('click', toggleLabels);
UI.btnSound.addEventListener('click', toggleSound);
UI.btnFull.addEventListener('click', toggleFullscreen);
UI.camBtns.forEach((b) => b.addEventListener('click', () => {
  camMode = b.dataset.cam;
  camGoalT = null;
  camGoalP = null;
  playChime();
  updateCamBtns();
}));
UI.todBtns.forEach((b) => b.addEventListener('click', () => {
  playChime();
  applyTod(b.dataset.tod);
}));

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
  }
  if (e.code === 'Space' && buzzyState.hopY <= 0.05) {
    buzzyState.hopV = 12.5;
    playBoing();
  } else if (e.code === 'KeyH') {
    playHonk();
    showToast('Beep-beep!');
  } else if (e.code === 'KeyR') {
    buzzy.g.position.set(0, 0.08, 26);
    buzzyState.heading = 0;
    buzzyState.speed = 0;
    buzzyState.status = 'Parked';
    drawRoute([]);
    UI.dirPill.classList.remove('show');
    showToast('Buzzy reset to Main St!');
  } else if (e.code === 'KeyL') {
    toggleLabels();
  } else if (e.code === 'KeyM') {
    UI.mmCard.classList.toggle('hidden-map');
  } else if (e.code === 'KeyV') {
    toggleSound();
  } else if (e.code === 'KeyF') {
    toggleFullscreen();
  } else if (e.code === 'Digit1') {
    camMode = 'orbit';
    updateCamBtns();
  } else if (e.code === 'Digit2') {
    camMode = 'follow';
    updateCamBtns();
  } else if (e.code === 'Digit3') {
    camMode = 'driver';
    updateCamBtns();
  } else if (e.code === 'Digit4') {
    camMode = 'top';
    updateCamBtns();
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
  const sc = W / 410;
  const tx = (x) => W / 2 + x * sc;
  const ty = (z) => H / 2 - 18 * sc + z * sc;
  mmBg.width = W;
  mmBg.height = H;
  const ctx = mmBg.getContext('2d');

  ctx.fillStyle = '#87d977';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#22c5db';
  ctx.fillRect(0, ty(82), W, H);
  // Narrowed beach cove matching 3D scene (open ocean at Harbour & Port!)
  ctx.fillStyle = '#ffe082';
  ctx.fillRect(tx(-BEACH_HALF_W), ty(BEACH_Z0), BEACH_HALF_W * 2 * sc, BEACH_DEPTH * sc);
  // Concrete seawall edges
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(tx(-142), ty(82), 74 * sc, 9.5 * sc);
  ctx.fillRect(tx(68), ty(82), 74 * sc, 9.5 * sc);
  // Railway
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3 * sc;
  ctx.beginPath();
  ctx.moveTo(tx(-205), ty(RAIL_Z));
  ctx.lineTo(tx(205), ty(RAIL_Z));
  ctx.stroke();
  // Roads
  ctx.strokeStyle = '#475569';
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
  e.target.textContent = mmBig ? 'Shrink' : 'Expand';
  buildMinimapBg();
});

mm.addEventListener('click', (e) => {
  const r = mm.getBoundingClientRect();
  const mx = (e.clientX - r.left) * (mm.width / r.width);
  const my = (e.clientY - r.top) * (mm.height / r.height);
  const sc = mm.width / 410;
  const wx = (mx - mm.width / 2) / sc;
  const wz = (my - mm.height / 2 + 18 * sc) / sc;
  let best = null;
  let bd = 24;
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
  const sc = W / 410;
  const tx = (x) => W / 2 + x * sc;
  const ty = (z) => H / 2 - 18 * sc + z * sc;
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
    mctx.fillStyle = isSel ? '#ffd93d' : (CAT_COLORS[p.cat] || '#fff');
    mctx.strokeStyle = '#1e293b';
    mctx.lineWidth = 1.2;
    mctx.beginPath();
    mctx.arc(tx(p.x), ty(p.z), isSel ? 5 : 3, 0, Math.PI * 2);
    mctx.fill();
    mctx.stroke();
  }
  mctx.fillStyle = '#ff6b6b';
  mctx.fillRect(tx(trainGroup.position.x - 14), ty(RAIL_Z - 3), 28 * sc, 6 * sc);

  mctx.save();
  mctx.translate(tx(buzzy.g.position.x), ty(buzzy.g.position.z));
  mctx.rotate(-buzzyState.heading + Math.PI);
  mctx.fillStyle = '#ff4757';
  mctx.strokeStyle = '#1e293b';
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
// 10. MAIN ANIMATION LOOP (PAUSES WHEN TAB HIDDEN, ZERO THRASHING)
// =========================================================================
const clock = new THREE.Clock();
const proj = new THREE.Vector3();
const tmpPos = new THREE.Vector3();
const tmpTarget = new THREE.Vector3();
let dingPlayed = false;
let labelsVisiblePrev = false;

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) clock.getDelta();
});

function animate() {
  requestAnimationFrame(animate);
  if (document.hidden) return;

  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  for (let i = 0; i < anim.spinMeshes.length; i++) anim.spinMeshes[i].rotation.y += dt * 1.2;
  if (anim.windmillSails) anim.windmillSails.rotation.z += dt * 1.1;
  if (anim.radarBar) anim.radarBar.rotation.y += dt * 2.2;
  if (anim.lighthouseBeam) anim.lighthouseBeam.rotation.y += dt * 0.85;
  if (anim.gantryTrolley) anim.gantryTrolley.position.x = -2 + Math.sin(t * 0.8) * 8;
  if (anim.fountainSpray) anim.fountainSpray.scale.y = 0.86 + Math.sin(t * 5.2) * 0.14;
  if (anim.skyBeaconMat) anim.skyBeaconMat.color.setHex(Math.sin(t * 4) > 0 ? 0xff3b30 : 0x550000);
  const flash = Math.sin(t * 8) > 0;
  for (let i = 0; i < anim.lightbarMats.length; i++) {
    const lb = anim.lightbarMats[i];
    lb.r.color.setHex(flash ? 0xff3b30 : 0x771111);
    lb.b.color.setHex(!flash ? 0x2563eb : 0x112266);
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
  for (let i = 0; i < anim.steamPuffs.length; i++) {
    const p = anim.steamPuffs[i];
    const ph = (p.ph + t * 0.35) % 1;
    p.m.position.set(p.bx + ph * 3.2, p.by + ph * 6.5, p.bz);
    p.m.scale.setScalar(0.7 + ph * 1.1);
    p.m.material.opacity = (1 - ph) * 0.72;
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

  // Circling propeller plane over Airport (tangent heading + spinning prop!)
  const pa = t * 0.32;
  const px = -78 + Math.cos(pa) * 52;
  const pz = -154 + Math.sin(pa) * 38;
  propPlane.position.set(px, 54, pz);
  propPlane.rotation.y = Math.atan2(-Math.sin(pa) * 52, Math.cos(pa) * 38);
  propeller.rotation.z += dt * 24;

  // Train & Level Crossing Boom Gates
  trainGroup.position.x += 28 * dt;
  if (trainGroup.position.x > 220) trainGroup.position.x = -220;
  const nearCrossing = Math.abs(trainGroup.position.x + 78) < 34;
  for (let i = 0; i < crossingGates.length; i++) {
    const cg = crossingGates[i];
    const targetRot = nearCrossing ? 0 : cg.side * -Math.PI * 0.46;
    cg.piv.rotation.z = lerp(cg.piv.rotation.z, targetRot, clamp(dt * 5, 0, 1));
  }
  const lampHex = nearCrossing && Math.sin(t * 10) > 0 ? 0xff3b30 : 0x551111;
  for (let i = 0; i < crossLightMats.length; i++) crossLightMats[i].color.setHex(lampHex);
  if (nearCrossing && !dingPlayed) {
    playDing();
    dingPlayed = true;
  } else if (!nearCrossing) {
    dingPlayed = false;
  }

  // Pedestrians
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i];
    const mv = p.spd * dt * p.dir;
    if (p.horiz) {
      p.g.position.x += mv;
      if (p.g.position.x > 120 || p.g.position.x < -120) p.dir *= -1;
      p.g.rotation.y = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    } else {
      p.g.position.z += mv;
      if (p.g.position.z > 74 || p.g.position.z < -74) p.dir *= -1;
      p.g.rotation.y = p.dir > 0 ? 0 : Math.PI;
    }
    p.g.position.y = p.baseY + Math.abs(Math.sin(t * 7 + p.ph)) * 0.16;
  }

  // AI Vehicles (stop cleanly before crossing, never freeze on tracks)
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
    const tx = nextN.x - (dz / len) * 2.2;
    const tz = nextN.z + (dx / len) * 2.2;
    const remX = tx - p.x;
    const remZ = tz - p.z;
    const dist = Math.hypot(remX, remZ);
    a.heading = lerpAng(a.heading, Math.atan2(remX, remZ), clamp(dt * 6, 0, 1));
    p.x += Math.sin(a.heading) * a.spd * dt;
    p.z += Math.cos(a.heading) * a.spd * dt;
    a.v.g.rotation.y = a.heading;
    for (let wi = 0; wi < a.v.wheels.length; wi++) a.v.wheels[wi].rotation.x += a.spd * dt * 2.0;

    if (dist < 2.2) {
      if (a.isCityBus && Math.hypot(p.x + 26, p.z - 26) < 4) a.pause = 2.6;
      const prev = a.cur;
      a.cur = a.next;
      const all = adj.get(a.cur);
      const opts = all.filter((e) => e.to !== prev);
      const pick = opts.length ? opts[Math.floor(Math.random() * opts.length)] : all[0];
      a.next = pick.to;
    }
  }

  // Hero Car Buzzy
  const bp = buzzy.g.position;
  if (buzzyState.status === 'Auto' && buzzyState.wpIdx < buzzyState.wps.length) {
    const wp = buzzyState.wps[buzzyState.wpIdx];
    const dx = wp.x - bp.x;
    const dz = wp.z - bp.z;
    const d = Math.hypot(dx, dz);
    buzzyState.speed = lerp(buzzyState.speed, 18, clamp(dt * 4, 0, 1));
    buzzyState.heading = lerpAng(buzzyState.heading, Math.atan2(dx, dz), clamp(dt * 7, 0, 1));
    bp.x += Math.sin(buzzyState.heading) * buzzyState.speed * dt;
    bp.z += Math.cos(buzzyState.heading) * buzzyState.speed * dt;
    if (d < 2.6) buzzyState.wpIdx++;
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
    const acc = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const st = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0);
    if (acc !== 0) buzzyState.speed = clamp(buzzyState.speed + acc * 26 * dt, -10, 26);
    else buzzyState.speed = lerp(buzzyState.speed, 0, clamp(dt * 3, 0, 1));
    buzzyState.steer = lerp(buzzyState.steer, st * 0.55, clamp(dt * 8, 0, 1));
    if (Math.abs(buzzyState.speed) > 0.2) buzzyState.heading += buzzyState.steer * buzzyState.speed * 0.13 * dt;

    const nx = clamp(bp.x + Math.sin(buzzyState.heading) * buzzyState.speed * dt, -165, 138);
    // Keep Buzzy out of deep water outside the sandy beach cove
    const maxZ = Math.abs(nx) < BEACH_HALF_W - 2 ? 102 : 95;
    const nz = clamp(bp.z + Math.cos(buzzyState.heading) * buzzyState.speed * dt, -140, maxZ);
    const hit = aabbs.some((a) => nx > a.minX && nx < a.maxX && nz > a.minZ && nz < a.maxZ);
    if (!hit) {
      bp.x = nx;
      bp.z = nz;
    } else {
      buzzyState.speed *= -0.25;
    }
  }
  if (buzzyState.hopY > 0 || buzzyState.hopV !== 0) {
    buzzyState.hopY += buzzyState.hopV * dt;
    buzzyState.hopV -= 32 * dt;
    if (buzzyState.hopY <= 0) {
      buzzyState.hopY = 0;
      buzzyState.hopV = 0;
    }
  }
  bp.y = 0.08 + buzzyState.hopY;
  buzzy.g.rotation.y = buzzyState.heading;
  const sq = buzzyState.hopY > 0.2 ? 1 + buzzyState.hopY * 0.05 : 1;
  buzzy.g.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
  for (let wi = 0; wi < buzzy.wheels.length; wi++) buzzy.wheels[wi].rotation.x += buzzyState.speed * dt * 2.2;

  const speedText = `${Math.round(Math.abs(buzzyState.speed) * 2.2)} MPH`;
  if (speedText !== lastSpeedText) {
    lastSpeedText = speedText;
    UI.buzzySpeed.textContent = speedText;
  }

  // GPU-composited floating 3D labels (skipped when no labels are active!)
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

  if (selectedPlace) {
    beaconRing.scale.setScalar((Math.max(selectedPlace.w, selectedPlace.d) * 0.58 + 2.5) * (1 + Math.sin(t * 4.5) * 0.05));
  }

  // Camera Modes
  if (camMode === 'follow') {
    tmpPos.set(bp.x - Math.sin(buzzyState.heading) * 24, 15, bp.z - Math.cos(buzzyState.heading) * 24);
    tmpTarget.set(bp.x, 2, bp.z);
    camera.position.lerp(tmpPos, clamp(dt * 4.5, 0, 1));
    controls.target.lerp(tmpTarget, clamp(dt * 6, 0, 1));
  } else if (camMode === 'driver') {
    tmpPos.set(bp.x - Math.sin(buzzyState.heading) * 1.4, bp.y + 2.8, bp.z - Math.cos(buzzyState.heading) * 1.4);
    tmpTarget.set(bp.x + Math.sin(buzzyState.heading) * 18, bp.y + 2, bp.z + Math.cos(buzzyState.heading) * 18);
    camera.position.lerp(tmpPos, clamp(dt * 12, 0, 1));
    controls.target.lerp(tmpTarget, clamp(dt * 12, 0, 1));
  } else if (camMode === 'top') {
    tmpPos.set(0, 390, 22);
    tmpTarget.set(0, 0, -4);
    camera.position.lerp(tmpPos, clamp(dt * 3.5, 0, 1));
    controls.target.lerp(tmpTarget, clamp(dt * 4, 0, 1));
  } else if (camGoalT && camGoalP) {
    controls.target.lerp(camGoalT, clamp(dt * 4.5, 0, 1));
    camera.position.lerp(camGoalP, clamp(dt * 4, 0, 1));
    if (camera.position.distanceTo(camGoalP) < 1.2) {
      camGoalT = null;
      camGoalP = null;
    }
  }

  controls.update();
  drawMinimap();
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Boot immediately (never miss window.load in module scripts)
buildMinimapBg();
verifyTownConnectivity();
renderCats();
renderDir();
UI.btnLabels.classList.toggle('active-mint', showAllLabels);
UI.btnSound.classList.toggle('active-mint', soundOn);
applyTod(currentTod, false);
applyUiMode(uiMode, false);
updateCamBtns();
animate();
