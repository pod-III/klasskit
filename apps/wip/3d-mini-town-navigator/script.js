import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ========================================================================
// 1. ZZFX PROCEDURAL SOUND EFFECTS
// ========================================================================
let audioCtx = null;
let soundEnabled = true;

function zzfx(...t) {
  if (!soundEnabled) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    let [
      volume = 1, randomness = 0.05, frequency = 220, attack = 0, sustain = 0,
      release = 0.1, shape = 0, shapeCurve = 1, slide = 0, deltaSlide = 0,
      pitchJump = 0, pitchJumpTime = 0, repeatTime = 0, noise = 0, modulation = 0,
      bitCrush = 0, delay = 0, sustainVolume = 1, decay = 0, tremolo = 0
    ] = t;

    const sampleRate = 44100;
    const PI2 = Math.PI * 2;
    const sign = v => (v > 0 ? 1 : -1);
    let startSlide = (slide *= (500 * PI2) / sampleRate / sampleRate);
    let startFrequency = (frequency *= ((1 + randomness * 2 * Math.random() - randomness) * PI2) / sampleRate);
    let b = [], tPos = 0, tm = 0, i = 0, j = 1, r = 0, c = 0, s = 0, f, length;

    attack = attack * sampleRate + 9;
    decay *= sampleRate;
    sustain *= sampleRate;
    release *= sampleRate;
    delay *= sampleRate;
    deltaSlide *= (500 * PI2) / sampleRate ** 3;
    modulation *= PI2 / sampleRate;
    pitchJump *= PI2 / sampleRate;
    pitchJumpTime *= sampleRate;
    repeatTime = (repeatTime * sampleRate) | 0;

    for (length = (attack + decay + sustain + release + delay) | 0; i < length; b[i++] = s) {
      if (!(++c % ((bitCrush * 100) | 0))) {
        s = shape
          ? shape > 1
            ? shape > 2
              ? shape > 3
                ? Math.sin((tPos % PI2) ** 3)
                : Math.max(Math.min(Math.tan(tPos), 1), -1)
              : 1 - (((((2 * tPos) / PI2) % 2) + 2) % 2)
            : 1 - 4 * Math.abs(Math.round(tPos / PI2) - tPos / PI2)
          : Math.sin(tPos);

        s =
          (repeatTime ? 1 - tremolo + tremolo * Math.sin((PI2 * i) / repeatTime) : 1) *
          sign(s) *
          Math.abs(s) ** shapeCurve *
          volume *
          0.26 *
          (i < attack
            ? i / attack
            : i < attack + decay
            ? 1 - ((i - attack) / decay) * (1 - sustainVolume)
            : i < attack + decay + sustain
            ? sustainVolume
            : i < length - delay
            ? ((length - i - delay) / release) * sustainVolume
            : 0);

        s = delay
          ? s / 2 + (delay > i ? 0 : ((i < length - delay ? 1 : (length - i) / delay) * b[(i - delay) | 0]) / 2)
          : s;
      }
      f = (frequency += slide += deltaSlide) * Math.cos(modulation * tm++);
      tPos += f - f * noise * (1 - (((Math.sin(i) + 1) * 1e9) % 2));
      if (j && ++j > pitchJumpTime) {
        frequency += pitchJump;
        startFrequency += pitchJump;
        j = 0;
      }
      if (repeatTime && !(++r % repeatTime)) {
        frequency = startFrequency;
        slide = startSlide;
        j = j || 1;
      }
    }
    const buffer = audioCtx.createBuffer(1, length, sampleRate);
    buffer.getChannelData(0).set(b);
    const source = audioCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(audioCtx.destination);
    source.start();
  } catch (_) {}
}

const SFX = {
  drive: () => zzfx(0.85, 0.05, 135, 0.02, 0.08, 0.14, 1, 1.3, 6, 0, 45, 0.05),
  turn: () => zzfx(0.75, 0.02, 420, 0.005, 0.02, 0.06, 0, 1.0, 0, 0, 140, 0.02),
  bump: () => zzfx(0.95, 0.08, 110, 0.01, 0.04, 0.15, 2, 1.6, -15),
  horn: () => zzfx(1.0, 0.02, 340, 0.01, 0.09, 0.12, 2, 1.1, 0, 0, 0, 0, 0.12),
  arrive: () => zzfx(1.1, 0.03, 523, 0.01, 0.08, 0.28, 0, 1.2, 0, 0, 261, 0.09, 0.1)
};

// ========================================================================
// 2. ASYMMETRICAL ROAD GRAPH & 16-LANDMARK CATALOG
// ========================================================================
const STORAGE_KEY = 'klasskit_3d-mini-town-navigator_v1';
const UI_MODE_KEY = 'kk_3d-mini-town-navigator_mode';

// 5x5 Intersection Lattice (gx: 0..4, gz: 0..4), STEP = 8.5 units
const STEP = 8.5;
const OFFSET = -2.0 * STEP; // -17.0
const H_STREETS = ['North Ave', 'Pine Ave', 'Maple Ave', 'Oak Ave', 'Riverfront Way']; // z = 0..4
const V_STREETS = ['1st St', 'Park St', 'Central Ave', 'Main St', 'Station St'];       // x = 0..4

// Explicit Undirected Road Graph (creates T-junctions, Cul-de-sac, & River Bridges)
const ROAD_EDGES = [
  // Horizontal Avenues
  [0,0, 1,0], [1,0, 2,0], [2,0, 3,0], [3,0, 4,0], // North Ave
  [0,1, 1,1], [1,1, 2,1], [2,1, 3,1], [3,1, 4,1], // Pine Ave
  [0,2, 1,2], [1,2, 2,2], [2,2, 3,2], [3,2, 4,2], // Maple Ave (ends in Cul-de-Sac at 4,2!)
  [0,3, 1,3], [1,3, 2,3], [2,3, 3,3], [3,3, 4,3], // Oak Ave (North Riverbank)
  [0,4, 1,4], [1,4, 2,4], [2,4, 3,4], [3,4, 4,4], // Riverfront Way (South Riverbank)

  // Vertical Streets (asymmetrical!)
  [0,0, 0,1], [0,1, 0,2], [0,2, 0,3],             // 1st St (stops at river)
  [1,0, 1,1], [1,1, 1,2], [1,2, 1,3], [1,3, 1,4], // Park St + WEST BRIDGE (1,3)-(1,4)
  [2,2, 2,3],                                     // Central Ave (T-junction at 2,2 facing Central Park!)
  [3,0, 3,1], [3,1, 3,2], [3,2, 3,3], [3,3, 3,4], // Main St + EAST BRIDGE (3,3)-(3,4)
  [4,0, 4,1]                                      // Station St (stops at Pine Ave -> leaves 4,2 as Cul-de-Sac!)
];

function edgeKey(x1, z1, x2, z2) {
  return x1 < x2 || (x1 === x2 && z1 < z2) ? `${x1},${z1}|${x2},${z2}` : `${x2},${z2}|${x1},${z1}`;
}

const VALID_EDGES = new Set(ROAD_EDGES.map(([x1, z1, x2, z2]) => edgeKey(x1, z1, x2, z2)));

function hasRoad(x1, z1, x2, z2) {
  return VALID_EDGES.has(edgeKey(x1, z1, x2, z2));
}

function isBridgeEdge(x1, z1, x2, z2) {
  const k = edgeKey(x1, z1, x2, z2);
  return k === edgeKey(1, 3, 1, 4) || k === edgeKey(3, 3, 3, 4);
}

function getBridgeName(x1, z1, x2, z2) {
  const k = edgeKey(x1, z1, x2, z2);
  if (k === edgeKey(1, 3, 1, 4)) return 'West Bridge';
  if (k === edgeKey(3, 3, 3, 4)) return 'East Bridge';
  return null;
}

// 16 Handcrafted Landmarks
const LANDMARK_CATALOG = {
  station:     { id: 'station',     name: 'Grand Train Station', emoji: '🚉', color: '#fb923c', double: true },
  park:        { id: 'park',        name: 'Central Park',        emoji: '🌳', color: '#2ed573', double: true },
  hospital:    { id: 'hospital',    name: 'City Hospital',       emoji: '🏥', color: '#ef4444', double: false },
  bakery:      { id: 'bakery',      name: 'Golden Bakery',       emoji: '🥐', color: '#ff9f43', double: false },
  fire:        { id: 'fire',        name: 'Fire Station',        emoji: '🚒', color: '#dc2626', double: false },
  bank:        { id: 'bank',        name: 'City Bank',           emoji: '🏦', color: '#54a0ff', double: false },
  cinema:      { id: 'cinema',      name: 'Star Cinema',         emoji: '🎬', color: '#a855f7', double: false },
  library:     { id: 'library',     name: 'Public Library',      emoji: '📚', color: '#ff6b9d', double: false },
  cafe:        { id: 'cafe',        name: 'Corner Café',         emoji: '☕', color: '#eab308', double: false },
  museum:      { id: 'museum',      name: 'City Museum',         emoji: '🏛️', color: '#38bdf8', double: false },
  supermarket: { id: 'supermarket', name: 'Supermarket',         emoji: '🛒', color: '#22c55e', double: false },
  school:      { id: 'school',      name: 'Town School',         emoji: '🏫', color: '#f97316', double: false },
  police:      { id: 'police',      name: 'Police Station',      emoji: '🚓', color: '#3b82f6', double: false },
  hotel:       { id: 'hotel',       name: 'Grand Hotel',         emoji: '🏨', color: '#6366f1', double: false },
  post:        { id: 'post',        name: 'Post Office',         emoji: '📮', color: '#f43f5e', double: false },
  lighthouse:  { id: 'lighthouse',  name: 'Waterfront Lighthouse', emoji: '🚨', color: '#e11d48', double: false }
};

// Plot slots: 2 Double Plots + 14 Single Plots = 16 total
// Each slot defines its grid footprint (bx, bz, w=1|2) and valid arrival intersections
const TOWN_SLOTS = [
  // Double Plots (fixed to double landmarks)
  { slotId: 'D0', bx: 1, bz: 0, w: 2, double: true,  access: [[1,0],[2,0],[3,0],[1,1],[2,1],[3,1]], note: 'along North Ave & Pine Ave' },
  { slotId: 'D1', bx: 1, bz: 1, w: 2, double: true,  access: [[1,1],[2,1],[3,1],[1,2],[2,2],[3,2]], note: 'at the T-junction of Central Ave & Maple Ave' },

  // Single Plots — North Perimeter (organic silhouette)
  { slotId: 'S0', bx: 0, bz: -1, w: 1, double: false, access: [[0,0],[1,0]], note: 'on the north side of North Ave' },
  { slotId: 'S1', bx: 3, bz: -1, w: 1, double: false, access: [[3,0],[4,0]], note: 'on the north side of North Ave' },

  // Single Plots — Row 0 & Row 1 flanking the double campuses
  { slotId: 'S2', bx: 0, bz: 0, w: 1, double: false, access: [[0,0],[1,0],[0,1],[1,1]], note: 'on the corner of 1st St & North Ave' },
  { slotId: 'S3', bx: 3, bz: 0, w: 1, double: false, access: [[3,0],[4,0],[3,1],[4,1]], note: 'on the corner of Main St & North Ave' },
  { slotId: 'S4', bx: 0, bz: 1, w: 1, double: false, access: [[0,1],[1,1],[0,2],[1,2]], note: 'on the corner of 1st St & Pine Ave' },
  { slotId: 'S5', bx: 3, bz: 1, w: 1, double: false, access: [[3,1],[4,1],[3,2],[4,2]], note: 'near the Maple Ave dead-end cul-de-sac' },

  // Single Plots — Row 2 (North of River / Oak Ave)
  { slotId: 'S6', bx: 0, bz: 2, w: 1, double: false, access: [[0,2],[1,2],[0,3],[1,3]], note: 'on the corner of 1st St & Oak Ave' },
  { slotId: 'S7', bx: 1, bz: 2, w: 1, double: false, access: [[1,2],[2,2],[1,3],[2,3]], note: 'near West Bridge & the Central Ave T-junction' },
  { slotId: 'S8', bx: 2, bz: 2, w: 1, double: false, access: [[2,2],[3,2],[2,3],[3,3]], note: 'near East Bridge & the Central Ave T-junction' },
  { slotId: 'S9', bx: 3, bz: 2, w: 1, double: false, access: [[3,2],[4,2],[3,3],[4,3]], note: 'at the end of the Maple Ave cul-de-sac' },

  // Single Plots — Row 4 (Southern Waterfront across the River!)
  { slotId: 'S10', bx: 0, bz: 4, w: 1, double: false, access: [[0,4],[1,4]], note: 'across West Bridge on Riverfront Way' },
  { slotId: 'S11', bx: 1, bz: 4, w: 1, double: false, access: [[1,4],[2,4]], note: 'just south of West Bridge on Riverfront Way' },
  { slotId: 'S12', bx: 2, bz: 4, w: 1, double: false, access: [[2,4],[3,4]], note: 'just south of East Bridge on Riverfront Way' },
  { slotId: 'S13', bx: 3, bz: 4, w: 1, double: false, access: [[3,4],[4,4]], note: 'across East Bridge on the eastern waterfront' }
];

const PRESET_SINGLE_ORDERS = {
  riverbend: [
    'school', 'fire', 'bakery', 'hotel',
    'library', 'museum', 'hospital', 'cafe',
    'bank', 'cinema', 'supermarket', 'police',
    'post', 'lighthouse'
  ],
  harbor: [
    'hotel', 'police', 'supermarket', 'hospital',
    'bank', 'cinema', 'bakery', 'library',
    'school', 'museum', 'fire', 'post',
    'cafe', 'lighthouse'
  ]
};

function loadState() {
  const fallback = {
    sound: true,
    preset: 'riverbend',
    singleOrder: [...PRESET_SINGLE_ORDERS.riverbend],
    camMode: 'driver',
    blindDriver: false,
    showMinimap: true,
    minimapLarge: false
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

let appState = loadState();
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  } catch (_) {}
}

function gridToWorld(gx, gz) {
  return new THREE.Vector3(OFFSET + gx * STEP, 0, OFFSET + gz * STEP);
}

// ========================================================================
// 3. THREE.JS SCENE, CAMERA, LIGHTING & CONTROLS
// ========================================================================
const canvas = document.getElementById('town-canvas');
const viewportCard = document.getElementById('viewport-card');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, viewportCard.clientWidth / viewportCard.clientHeight, 0.1, 240);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(viewportCard.clientWidth, viewportCard.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const orbitControls = new OrbitControls(camera, canvas);
orbitControls.enableDamping = true;
orbitControls.dampingFactor = 0.08;
orbitControls.maxPolarAngle = Math.PI / 2.15;
orbitControls.minDistance = 8;
orbitControls.maxDistance = 68;
orbitControls.enabled = false;

const hemiLight = new THREE.HemisphereLight(0xffffff, 0xdbeafe, 1.35);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffffff, 1.5);
sunLight.position.set(22, 36, 24);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
const shadowBound = 32;
sunLight.shadow.camera.left = -shadowBound;
sunLight.shadow.camera.right = shadowBound;
sunLight.shadow.camera.top = shadowBound;
sunLight.shadow.camera.bottom = -shadowBound;
scene.add(sunLight);

// ========================================================================
// 4. ASYMMETRICAL ROADS, RIVER, ARCHED BRIDGES, CUL-DE-SAC & PROPS
// ========================================================================
const envGroup = new THREE.Group();
scene.add(envGroup);

// Lush Grass Base
const baseGround = new THREE.Mesh(
  new THREE.PlaneGeometry(140, 140),
  new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.92 })
);
baseGround.rotation.x = -Math.PI / 2;
baseGround.position.y = -0.08;
baseGround.receiveShadow = true;
envGroup.add(baseGround);

// --- SCENIC BLUE RIVER (between gz=3 and gz=4) ---
const riverZ = OFFSET + 3.5 * STEP;
const riverGroup = new THREE.Group();
envGroup.add(riverGroup);

// Sandy/Grassy Riverbanks
const bankMat = new THREE.MeshStandardMaterial({ color: 0xd9f99d, roughness: 0.9 });
const northBank = new THREE.Mesh(new THREE.BoxGeometry(110, 0.14, 1.3), bankMat);
northBank.position.set(0, -0.02, riverZ - 2.9);
const southBank = new THREE.Mesh(new THREE.BoxGeometry(110, 0.14, 1.3), bankMat);
southBank.position.set(0, -0.02, riverZ + 2.9);
riverGroup.add(northBank, southBank);

// Shimmering Blue Water Plane
const waterMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(110, 5.2),
  new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.15 })
);
waterMesh.rotation.x = -Math.PI / 2;
waterMesh.position.set(0, -0.03, riverZ);
riverGroup.add(waterMesh);

// Animated Water Ripples & Little Sailboats
const boats = [];
[-14, 0, 14].forEach((bx, idx) => {
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(
    new RoundedBoxGeometry(1.6, 0.35, 0.85, 3, 0.1),
    new THREE.MeshStandardMaterial({ color: idx === 1 ? 0xff6b9d : 0xffffff })
  );
  hull.position.y = 0.12;
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 1.3, 6),
    new THREE.MeshStandardMaterial({ color: 0x78350f })
  );
  mast.position.y = 0.85;
  const sail = new THREE.Mesh(
    new THREE.ConeGeometry(0.5, 1.0, 3),
    new THREE.MeshStandardMaterial({ color: idx === 0 ? 0xff9f43 : 0xfef08a })
  );
  sail.position.set(0.15, 0.9, 0);
  boat.add(hull, mast, sail);
  boat.position.set(bx, 0, riverZ + (idx % 2 === 0 ? -0.6 : 0.7));
  riverGroup.add(boat);
  boats.push({ mesh: boat, baseX: bx, speed: 0.6 + idx * 0.25, dir: idx % 2 === 0 ? 1 : -1 });
});

// --- EXPLICIT ROAD SEGMENTS, INTERSECTIONS, CUL-DE-SAC & BRIDGES ---
const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
const dashMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
const zebraMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const roadWidth = 2.4;

// Draw every valid road edge
ROAD_EDGES.forEach(([x1, z1, x2, z2]) => {
  const p1 = gridToWorld(x1, z1);
  const p2 = gridToWorld(x2, z2);
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  const isHoriz = z1 === z2;
  const len = STEP;

  if (isBridgeEdge(x1, z1, x2, z2)) {
    // 3D ARCHED BRIDGE over the River!
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(mid.x, 0, mid.z);

    const deck = new THREE.Mesh(
      new RoundedBoxGeometry(roadWidth + 0.5, 0.3, len + 0.6, 3, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 })
    );
    deck.position.y = 0.22;
    deck.receiveShadow = true;
    deck.castShadow = true;
    bridgeGroup.add(deck);

    // Twin Arched Red-Orange Steel Side Rails
    const railMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
    [-1.35, 1.35].forEach(rx => {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.14, 8, 20, Math.PI), railMat);
      arch.rotation.y = Math.PI / 2;
      arch.position.set(rx, 0.28, 0);
      arch.castShadow = true;
      bridgeGroup.add(arch);

      // Bridge pillars
      [-2.6, 2.6].forEach(pz => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.9, 0.32), new THREE.MeshStandardMaterial({ color: 0xcbd5e1 }));
        pillar.position.set(rx, 0.45, pz);
        bridgeGroup.add(pillar);
      });
    });

    // Bridge center dashes
    for (let s = -2.8; s <= 2.8; s += 1.4) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.7), dashMat);
      d.rotation.x = -Math.PI / 2;
      d.position.set(0, 0.38, s);
      bridgeGroup.add(d);
    }

    envGroup.add(bridgeGroup);
  } else {
    // Standard Asphalt Road Segment
    const segGeo = isHoriz
      ? new THREE.BoxGeometry(len, 0.12, roadWidth)
      : new THREE.BoxGeometry(roadWidth, 0.12, len);
    const seg = new THREE.Mesh(segGeo, asphaltMat);
    seg.position.set(mid.x, 0.01, mid.z);
    seg.receiveShadow = true;
    envGroup.add(seg);

    // Dashed Center Line
    for (let s = -len / 2 + 1.4; s <= len / 2 - 1.4; s += 1.4) {
      const dash = new THREE.Mesh(
        isHoriz ? new THREE.PlaneGeometry(0.65, 0.14) : new THREE.PlaneGeometry(0.14, 0.65),
        dashMat
      );
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(isHoriz ? mid.x + s : mid.x, 0.08, isHoriz ? mid.z : mid.z + s);
      envGroup.add(dash);
    }
  }
});

// Draw Intersection Pads, Crosswalk Zebra Stripes & Street Lamps
const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

for (let gx = 0; gx < 5; gx++) {
  for (let gz = 0; gz < 5; gz++) {
    const pos = gridToWorld(gx, gz);
    // Check degree (number of connected roads)
    let deg = 0;
    if (hasRoad(gx, gz, gx + 1, gz)) deg++;
    if (hasRoad(gx, gz, gx - 1, gz)) deg++;
    if (hasRoad(gx, gz, gx, gz + 1)) deg++;
    if (hasRoad(gx, gz, gx, gz - 1)) deg++;

    if (deg === 1 && gx === 4 && gz === 2) {
      // DEAD-END CUL-DE-SAC Turnaround Circle!
      const cul = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.12, 24), asphaltMat);
      cul.position.set(pos.x, 0.01, pos.z);
      cul.receiveShadow = true;
      envGroup.add(cul);

      const island = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.75, 0.25, 16),
        new THREE.MeshStandardMaterial({ color: 0x4ade80 })
      );
      island.position.set(pos.x, 0.12, pos.z);
      envGroup.add(island);
    } else {
      // Square Intersection Pad
      const pad = new THREE.Mesh(new THREE.BoxGeometry(roadWidth + 0.1, 0.13, roadWidth + 0.1), asphaltMat);
      pad.position.set(pos.x, 0.01, pos.z);
      pad.receiveShadow = true;
      envGroup.add(pad);

      // Crosswalk Zebra Stripes at T-junctions and 4-way junctions
      if (deg >= 3) {
        for (let z = -0.8; z <= 0.8; z += 0.4) {
          const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.18), zebraMat);
          stripe.rotation.x = -Math.PI / 2;
          stripe.position.set(pos.x + 1.35, 0.085, pos.z + z);
          envGroup.add(stripe);
        }
      }
    }

    // Street Lamps at select intersections
    if ((gx + gz) % 2 === 0 && deg >= 2) {
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.5, 6), lampPostMat);
      pole.position.y = 1.25;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.07, 0.07), lampPostMat);
      arm.position.set(-0.25, 2.45, 0);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), lampBulbMat);
      bulb.position.set(-0.5, 2.35, 0);
      lamp.add(pole, arm, bulb);
      lamp.position.set(pos.x + 1.45, 0, pos.z + 1.45);
      envGroup.add(lamp);
    }
  }
}

// Street Name Plaques
function createStreetSignSprite(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(4, 4, 248, 56, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.toUpperCase(), 128, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  sprite.scale.set(3.4, 0.85, 1);
  return sprite;
}

for (let i = 0; i < 5; i++) {
  const pos = OFFSET + i * STEP;
  const hSign = createStreetSignSprite(H_STREETS[i]);
  hSign.position.set(OFFSET - 3.2, 0.9, pos);
  envGroup.add(hSign);

  const vSign = createStreetSignSprite(V_STREETS[i]);
  vSign.position.set(pos, 0.9, OFFSET - 3.2);
  envGroup.add(vSign);
}

// ========================================================================
// 5. HANDCRAFTED 3D ARCHITECTURAL MODELS FOR ALL 16 LANDMARKS
// ========================================================================
const buildingsGroup = new THREE.Group();
scene.add(buildingsGroup);

let placedBlocks = [];

function makeTree(scale = 1, color = 0x16a34a) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14 * scale, 0.2 * scale, 0.85 * scale, 7),
    new THREE.MeshStandardMaterial({ color: 0x78350f })
  );
  trunk.position.y = 0.42 * scale;
  const c1 = new THREE.Mesh(
    new THREE.SphereGeometry(0.65 * scale, 10, 10),
    new THREE.MeshStandardMaterial({ color })
  );
  c1.position.y = 1.15 * scale;
  c1.castShadow = true;
  const c2 = new THREE.Mesh(
    new THREE.SphereGeometry(0.45 * scale, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x22c55e })
  );
  c2.position.set(0.25 * scale, 1.55 * scale, 0.1 * scale);
  g.add(trunk, c1, c2);
  return g;
}

function addWindowsRow(group, width, y, z, cols, winColor = 0xfef08a) {
  const winMat = new THREE.MeshStandardMaterial({ color: winColor, roughness: 0.2 });
  const spacing = width / (cols + 1);
  for (let i = 1; i <= cols; i++) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.55, 0.08), winMat);
    w.position.set(-width / 2 + i * spacing, y, z);
    group.add(w);
  }
}

function createBuildingBannerTexture(emoji, name, bgHex) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 148;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 132, 26);
  ctx.fill();

  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(18, 18, 104, 112, 18);
  ctx.fill();

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 132, 26);
  ctx.stroke();

  ctx.font = '68px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 70, 76);

  ctx.fillStyle = '#1e293b';
  ctx.font = name.length > 14 ? '700 32px "Fredoka", sans-serif' : '700 40px "Fredoka", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(name, 138, 76);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Dedicated multi-part 3D architecture builder for each of the 16 landmarks
function createLandmarkArchitecture(lmId) {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.2 });

  switch (lmId) {
    case 'park': {
      // 1. CENTRAL PARK (2x1 Double Plot)
      const lawn = new THREE.Mesh(
        new RoundedBoxGeometry(13.2, 0.22, 5.4, 3, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.9 })
      );
      lawn.position.y = 0.11;
      lawn.receiveShadow = true;
      g.add(lawn);

      // Winding stone footpaths
      const pathMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 });
      const pathH = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.06, 0.85), pathMat);
      pathH.position.set(0, 0.24, 0);
      const pathV = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 4.8), pathMat);
      pathV.position.set(0, 0.24, 0);
      g.add(pathH, pathV);

      // Central Tiered Water Fountain
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.35, 16), new THREE.MeshStandardMaterial({ color: 0xcbd5e1 }));
      basin.position.set(0, 0.38, 0);
      const water = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.38, 16), glassMat);
      water.position.set(0, 0.39, 0);
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.95, 10), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
      spout.position.set(0, 0.85, 0);
      g.add(basin, water, spout);

      // Blue Duck Pond with Lily Pads
      const pond = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.08, 20), glassMat);
      pond.scale.set(1.3, 1, 0.85);
      pond.position.set(-3.8, 0.23, 0.6);
      g.add(pond);
      [[-4.2, 0.8], [-3.4, 0.4]].forEach(([lx, lz]) => {
        const lily = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 8), new THREE.MeshStandardMaterial({ color: 0x15803d }));
        lily.position.set(lx, 0.28, lz);
        g.add(lily);
      });

      // Wooden Park Benches
      const benchMat = new THREE.MeshStandardMaterial({ color: 0x92400e });
      [[-1.8, -1.2], [1.8, -1.2], [2.4, 1.3]].forEach(([bx, bz]) => {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.42), benchMat);
        bench.position.set(bx, 0.36, bz);
        g.add(bench);
      });

      // 9 Varied Multi-tiered Trees
      [
        [-5.6, -1.8, 1.1], [-4.8, 1.7, 0.9], [-2.2, 1.8, 1.0],
        [-1.5, -1.9, 0.85], [1.8, -1.8, 1.15], [3.8, -1.5, 1.0],
        [5.4, -1.7, 0.95], [5.2, 1.5, 1.1], [3.6, 1.7, 0.85]
      ].forEach(([tx, tz, sc]) => {
        const t = makeTree(sc, sc > 1 ? 0x15803d : 0x16a34a);
        t.position.set(tx, 0.22, tz);
        g.add(t);
      });
      return { group: g, topY: 3.1 };
    }

    case 'station': {
      // 2. GRAND TRAIN STATION & RAILWAY (2x1 Double Plot)
      const platform = new THREE.Mesh(
        new RoundedBoxGeometry(13.2, 0.35, 5.4, 3, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0 })
      );
      platform.position.y = 0.175;
      platform.receiveShadow = true;
      g.add(platform);

      // Steel Railway Tracks & Wooden Ties
      const railMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.3 });
      const tieMat = new THREE.MeshStandardMaterial({ color: 0x78350f });
      for (let tx = -6.0; tx <= 6.0; tx += 0.65) {
        const tie = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 1.5), tieMat);
        tie.position.set(tx, 0.38, -1.5);
        g.add(tie);
      }
      [-1.95, -1.05].forEach(rz => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.08, 0.1), railMat);
        rail.position.set(0, 0.42, rz);
        g.add(rail);
      });

      // Vaulted Arched Glass-and-Steel Train Shed Roof
      const shed = new THREE.Mesh(
        new THREE.CylinderGeometry(2.1, 2.1, 9.2, 16, 1, false, 0, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72, roughness: 0.15 })
      );
      shed.rotation.z = Math.PI / 2;
      shed.position.set(-1.2, 1.35, -0.4);
      g.add(shed);

      // Front Brick Clock Tower
      const tower = new THREE.Mesh(
        new RoundedBoxGeometry(2.4, 4.4, 2.4, 3, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xea580c })
      );
      tower.position.set(4.2, 2.4, 0.8);
      tower.castShadow = true;
      const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.12, 16), whiteMat);
      clockFace.rotation.x = Math.PI / 2;
      clockFace.position.set(4.2, 3.6, 2.02);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.2, 4), darkMat);
      spire.rotation.y = Math.PI / 4;
      spire.position.set(4.2, 5.2, 0.8);
      g.add(tower, clockFace, spire);

      // Stylized 3D Train Parked at Platform
      const loco = new THREE.Mesh(
        new RoundedBoxGeometry(3.4, 1.2, 1.25, 3, 0.12),
        new THREE.MeshStandardMaterial({ color: 0xef4444 })
      );
      loco.position.set(-2.5, 1.05, -1.5);
      loco.castShadow = true;
      const car2 = new THREE.Mesh(
        new RoundedBoxGeometry(3.2, 1.1, 1.2, 3, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x3b82f6 })
      );
      car2.position.set(1.1, 1.0, -1.5);
      car2.castShadow = true;
      g.add(loco, car2);

      return { group: g, topY: 5.8 };
    }

    case 'hospital': {
      // 3. CITY HOSPITAL
      const main = new THREE.Mesh(new RoundedBoxGeometry(4.4, 3.6, 3.6, 3, 0.12), whiteMat);
      main.position.y = 2.0;
      main.castShadow = true;
      const wing = new THREE.Mesh(new RoundedBoxGeometry(2.2, 2.4, 2.8, 3, 0.1), whiteMat);
      wing.position.set(-1.6, 1.4, 0.3);
      const tealBand = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.4, 3.7), new THREE.MeshStandardMaterial({ color: 0x14b8a6 }));
      tealBand.position.y = 3.2;
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 1.2), new THREE.MeshStandardMaterial({ color: 0x0ea5e9 }));
      canopy.position.set(0.5, 1.2, 2.1);

      // Bold 3D Red Cross
      const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444 });
      const cV = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.2, 0.14), redMat);
      cV.position.set(0.5, 2.4, 1.85);
      const cH = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.38, 0.14), redMat);
      cH.position.set(0.5, 2.4, 1.85);

      // Rooftop Helipad with H
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.1, 20), new THREE.MeshStandardMaterial({ color: 0x475569 }));
      pad.position.set(0.3, 3.85, 0);
      const hMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const hL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.9), hMat); hL.position.set(-0.05, 3.92, 0);
      const hR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.9), hMat); hR.position.set(0.65, 3.92, 0);
      const hM = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.16), hMat); hM.position.set(0.3, 3.92, 0);

      g.add(main, wing, tealBand, canopy, cV, cH, pad, hL, hR, hM);
      return { group: g, topY: 4.5 };
    }

    case 'bakery': {
      // 4. GOLDEN BAKERY
      const body = new THREE.Mesh(
        new RoundedBoxGeometry(3.8, 2.3, 3.4, 3, 0.12),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7 })
      );
      body.position.y = 1.35;
      body.castShadow = true;
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(2.85, 1.45, 4),
        new THREE.MeshStandardMaterial({ color: 0xc2410c })
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 3.2;
      roof.castShadow = true;

      // Brick Chimney
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.2, 0.55), new THREE.MeshStandardMaterial({ color: 0x9a3412 }));
      chim.position.set(1.1, 3.4, -0.7);

      // Pink & White Striped Awning
      for (let i = 0; i < 6; i++) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.56, 0.12, 0.9),
          new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xff6b9d : 0xffffff })
        );
        stripe.rotation.x = 0.35;
        stripe.position.set(-1.4 + i * 0.56, 1.65, 1.95);
        g.add(stripe);
      }
      addWindowsRow(g, 3.4, 0.95, 1.72, 2, 0xfde047);
      g.add(body, roof, chim);
      return { group: g, topY: 4.2 };
    }

    case 'fire': {
      // 5. FIRE STATION
      const hall = new THREE.Mesh(
        new RoundedBoxGeometry(4.2, 2.5, 3.6, 3, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xb91c1c })
      );
      hall.position.y = 1.45;
      hall.castShadow = true;

      // Tall Brick Watchtower
      const tower = new THREE.Mesh(
        new RoundedBoxGeometry(1.3, 4.2, 1.3, 2, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x991b1b })
      );
      tower.position.set(-1.6, 2.3, -1.0);
      tower.castShadow = true;

      // Twin Garage Bay Doors + Peeking Red Fire Truck Nose
      const bay1 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.45, 0.12), darkMat);
      bay1.position.set(-0.9, 0.95, 1.8);
      const bay2 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.45, 0.12), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
      bay2.position.set(0.9, 0.95, 1.8);

      const truckNose = new THREE.Mesh(
        new RoundedBoxGeometry(1.0, 0.95, 0.9, 2, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xef4444 })
      );
      truckNose.position.set(0.9, 0.72, 2.15);
      const yellowStripe = new THREE.Mesh(new THREE.BoxGeometry(4.25, 0.22, 3.65), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
      yellowStripe.position.y = 2.4;

      g.add(hall, tower, bay1, bay2, truckNose, yellowStripe);
      return { group: g, topY: 4.7 };
    }

    case 'bank': {
      // 6. CITY BANK (Neoclassical Columns + Pediment + Golden Dome)
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 });
      const steps = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 4.2), stoneMat);
      steps.position.y = 0.35;
      const body = new THREE.Mesh(new RoundedBoxGeometry(4.0, 2.8, 3.2, 2, 0.08), stoneMat);
      body.position.set(0, 1.85, -0.2);
      body.castShadow = true;

      // 4 Fluted Front Columns
      [-1.5, -0.5, 0.5, 1.5].forEach(cx => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 2.6, 10), whiteMat);
        col.position.set(cx, 1.8, 1.65);
        col.castShadow = true;
        g.add(col);
      });

      // Triangular Pediment & Golden Dome
      const ped = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.0, 4), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
      ped.rotation.y = Math.PI / 4;
      ped.scale.set(1.2, 1, 0.9);
      ped.position.set(0, 3.7, 0.2);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.75, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.5, roughness: 0.25 })
      );
      dome.position.set(0, 4.05, 0.2);

      g.add(steps, body, ped, dome);
      return { group: g, topY: 5.0 };
    }

    case 'cinema': {
      // 7. STAR CINEMA (Art-Deco + Lit Marquee + Vertical Tower)
      const hall = new THREE.Mesh(
        new RoundedBoxGeometry(4.2, 2.8, 3.8, 3, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x6b21a8 })
      );
      hall.position.y = 1.6;
      hall.castShadow = true;

      const tower = new THREE.Mesh(
        new RoundedBoxGeometry(1.4, 4.2, 1.2, 2, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xec4899 })
      );
      tower.position.set(0, 2.3, 1.45);
      tower.castShadow = true;

      // Protruding Illuminated Marquee Canopy + Bulb Spheres
      const marquee = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.45, 1.0),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b })
      );
      marquee.position.set(0, 1.7, 2.25);
      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      for (let bx = -1.4; bx <= 1.4; bx += 0.4) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), bulbMat);
        b.position.set(bx, 1.7, 2.78);
        g.add(b);
      }

      // Poster Panels
      [-1.35, 1.35].forEach(px => {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.0, 0.08), new THREE.MeshStandardMaterial({ color: 0x38bdf8 }));
        p.position.set(px, 0.95, 1.92);
        g.add(p);
      });

      g.add(hall, tower, marquee);
      return { group: g, topY: 4.8 };
    }

    case 'library': {
      // 8. PUBLIC LIBRARY
      const hall = new THREE.Mesh(
        new RoundedBoxGeometry(4.2, 2.5, 3.4, 3, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xfde68a })
      );
      hall.position.y = 1.45;
      hall.castShadow = true;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.1, 4), new THREE.MeshStandardMaterial({ color: 0x0f766e }));
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 3.2;
      const skylight = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), glassMat);
      skylight.position.y = 3.55;
      addWindowsRow(g, 3.8, 1.5, 1.72, 3, 0x38bdf8);
      const tree = makeTree(0.75, 0x22c55e);
      tree.position.set(1.9, 0.2, 1.85);
      g.add(hall, roof, skylight, tree);
      return { group: g, topY: 4.4 };
    }

    case 'cafe': {
      // 9. CORNER CAFÉ (Patio Umbrellas + Giant Roof Coffee Mug)
      const body = new THREE.Mesh(
        new RoundedBoxGeometry(3.4, 2.1, 2.9, 3, 0.12),
        new THREE.MeshStandardMaterial({ color: 0xfacc15 })
      );
      body.position.set(0, 1.25, -0.4);
      body.castShadow = true;

      // Giant Coffee Mug on Roof
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.5, 0.95, 14), whiteMat);
      mug.position.set(0, 2.75, -0.4);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 8, 12), whiteMat);
      handle.position.set(0.55, 2.75, -0.4);
      g.add(mug, handle);

      // Outdoor Patio Tables with Striped Umbrellas
      [-1.1, 1.1].forEach((ux, i) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6), darkMat);
        pole.position.set(ux, 0.85, 1.75);
        const table = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 12), whiteMat);
        table.position.set(ux, 0.65, 1.75);
        const umb = new THREE.Mesh(
          new THREE.ConeGeometry(0.75, 0.35, 8),
          new THREE.MeshStandardMaterial({ color: i === 0 ? 0xff6b9d : 0x38bdf8 })
        );
        umb.position.set(ux, 1.55, 1.75);
        g.add(pole, table, umb);
      });

      g.add(body);
      return { group: g, topY: 3.6 };
    }

    case 'museum': {
      // 10. CITY MUSEUM (Modern Wing + Translucent Glass Pyramid Atrium)
      const wing = new THREE.Mesh(
        new RoundedBoxGeometry(4.4, 2.4, 2.4, 2, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9 })
      );
      wing.position.set(0, 1.4, -0.9);
      wing.castShadow = true;

      const pyramid = new THREE.Mesh(
        new THREE.ConeGeometry(1.45, 1.75, 4),
        new THREE.MeshStandardMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.72, roughness: 0.1 })
      );
      pyramid.rotation.y = Math.PI / 4;
      pyramid.position.set(0, 1.1, 1.2);

      // Twin Colorful Museum Banners
      [-1.85, 1.85].forEach((bx, i) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), darkMat);
        pole.position.set(bx, 1.5, 1.65);
        const flag = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 1.2, 0.06),
          new THREE.MeshStandardMaterial({ color: i === 0 ? 0xff6b9d : 0xf59e0b })
        );
        flag.position.set(bx, 2.0, 1.72);
        g.add(pole, flag);
      });

      g.add(wing, pyramid);
      return { group: g, topY: 3.4 };
    }

    case 'supermarket': {
      // 11. SUPERMARKET
      const store = new THREE.Mesh(
        new RoundedBoxGeometry(4.6, 2.0, 3.2, 3, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc })
      );
      store.position.set(0, 1.2, -0.5);
      store.castShadow = true;
      const fascia = new THREE.Mesh(
        new THREE.BoxGeometry(4.8, 0.55, 3.5),
        new THREE.MeshStandardMaterial({ color: 0x22c55e })
      );
      fascia.position.set(0, 2.25, -0.4);
      const doors = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.3, 0.1), glassMat);
      doors.position.set(0, 0.85, 1.12);

      // Painted Parking Stall Lines
      for (let px = -1.8; px <= 1.8; px += 0.9) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 1.1), whiteMat);
        line.position.set(px, 0.25, 1.85);
        g.add(line);
      }

      g.add(store, fascia, doors);
      return { group: g, topY: 3.1 };
    }

    case 'school': {
      // 12. TOWN SCHOOL (Two-Wing Campus + Bell Tower + Mini Basketball Court)
      const brickMat = new THREE.MeshStandardMaterial({ color: 0xea580c });
      const leftWing = new THREE.Mesh(new RoundedBoxGeometry(4.2, 2.1, 2.2, 2, 0.08), brickMat);
      leftWing.position.set(0, 1.25, -1.0);
      leftWing.castShadow = true;
      const bellTower = new THREE.Mesh(new RoundedBoxGeometry(1.1, 3.4, 1.1, 2, 0.08), whiteMat);
      bellTower.position.set(0, 1.9, -1.0);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.8, 4), darkMat);
      cap.rotation.y = Math.PI / 4;
      cap.position.set(0, 4.0, -1.0);

      // Mini Outdoor Basketball Court
      const court = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.06, 2.0),
        new THREE.MeshStandardMaterial({ color: 0x60a5fa })
      );
      court.position.set(0, 0.25, 1.3);

      // Flagpole
      const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.8, 6), whiteMat);
      fp.position.set(1.9, 1.6, 1.6);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.38, 0.05), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
      flag.position.set(2.22, 2.75, 1.6);

      g.add(leftWing, bellTower, cap, court, fp, flag);
      return { group: g, topY: 4.5 };
    }

    case 'police': {
      // 13. POLICE STATION
      const body = new THREE.Mesh(new RoundedBoxGeometry(4.2, 2.6, 3.4, 3, 0.1), whiteMat);
      body.position.y = 1.5;
      body.castShadow = true;
      const navyStripe = new THREE.Mesh(new THREE.BoxGeometry(4.26, 0.55, 3.46), new THREE.MeshStandardMaterial({ color: 0x1d4ed8 }));
      navyStripe.position.y = 2.2;
      addWindowsRow(g, 3.8, 1.25, 1.72, 3, 0x93c5fd);

      // Rooftop Red & Blue Beacon Light Bar + Radio Mast
      const redB = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.28, 0.35), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      redB.position.set(-0.4, 2.95, 1.2);
      const blueB = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.28, 0.35), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
      blueB.position.set(0.4, 2.95, 1.2);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.8, 6), darkMat);
      mast.position.set(1.3, 3.7, -0.8);

      g.add(body, navyStripe, redB, blueB, mast);
      return { group: g, topY: 4.7 };
    }

    case 'hotel': {
      // 14. GRAND HOTEL (Tall Stepped High-Rise + Balconies + Spire)
      const lower = new THREE.Mesh(
        new RoundedBoxGeometry(4.0, 3.2, 3.4, 3, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x4f46e5 })
      );
      lower.position.y = 1.8;
      lower.castShadow = true;
      const upper = new THREE.Mesh(
        new RoundedBoxGeometry(2.8, 2.2, 2.4, 3, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x6366f1 })
      );
      upper.position.y = 4.3;
      upper.castShadow = true;

      // Balcony Ledges
      [1.6, 2.5, 3.9, 4.7].forEach(by => {
        const ledge = new THREE.Mesh(new THREE.BoxGeometry(by > 3.2 ? 3.0 : 4.2, 0.12, by > 3.2 ? 2.6 : 3.6), whiteMat);
        ledge.position.y = by;
        g.add(ledge);
      });
      addWindowsRow(g, 3.6, 2.1, 1.72, 3, 0xfef08a);
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.15, 1.4, 8), new THREE.MeshStandardMaterial({ color: 0xfbbf24 }));
      spire.position.y = 6.0;

      g.add(lower, upper, spire);
      return { group: g, topY: 6.7 };
    }

    case 'post': {
      // 15. POST OFFICE
      const body = new THREE.Mesh(
        new RoundedBoxGeometry(3.8, 2.2, 3.2, 3, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x3b82f6 })
      );
      body.position.y = 1.3;
      body.castShadow = true;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.2, 4), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 3.0;
      addWindowsRow(g, 3.4, 1.2, 1.62, 2, 0xfef9c3);

      // Classic Sidewalk Mailbox
      const box = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.85, 0.45, 2, 0.08), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
      box.position.set(1.55, 0.62, 1.95);
      g.add(body, roof, box);
      return { group: g, topY: 3.9 };
    }

    case 'lighthouse':
    default: {
      // 16. WATERFRONT LIGHTHOUSE & BOAT CLUB (Striped Tower + Wooden Pier)
      const pierMat = new THREE.MeshStandardMaterial({ color: 0x92400e });
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 3.4), pierMat);
      pier.position.set(0, 0.28, -2.6);
      g.add(pier);

      // Red & White Striped Cylindrical Lighthouse Tower
      const stripeColors = [0xef4444, 0xffffff, 0xef4444, 0xffffff, 0xef4444];
      stripeColors.forEach((col, idx) => {
        const rBot = 1.15 - idx * 0.1;
        const rTop = 1.05 - idx * 0.1;
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(rTop, rBot, 0.85, 16),
          new THREE.MeshStandardMaterial({ color: col })
        );
        seg.position.y = 0.65 + idx * 0.82;
        seg.castShadow = true;
        g.add(seg);
      });

      // Glowing Lantern Room + Dome
      const lantern = new THREE.Mesh(
        new THREE.CylinderGeometry(0.58, 0.58, 0.7, 12),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      lantern.position.y = 5.05;
      const dome = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.65, 12), darkMat);
      dome.position.y = 5.7;
      g.add(lantern, dome);
      return { group: g, topY: 6.2 };
    }
  }
}

function buildTownBlocks() {
  while (buildingsGroup.children.length > 0) {
    buildingsGroup.remove(buildingsGroup.children[0]);
  }
  placedBlocks = [];

  let singleIdx = 0;
  const doubleIds = ['station', 'park'];
  let doubleIdx = 0;

  TOWN_SLOTS.forEach((slot) => {
    const lmId = slot.double
      ? doubleIds[doubleIdx++]
      : appState.singleOrder[singleIdx++ % appState.singleOrder.length];
    const lm = LANDMARK_CATALOG[lmId] || LANDMARK_CATALOG.bakery;

    // World Center for 1x1 or 2x1 plot
    const centerX = OFFSET + (slot.bx + slot.w * 0.5) * STEP;
    const centerZ = OFFSET + (slot.bz + 0.5) * STEP;

    const blockGroup = new THREE.Group();
    blockGroup.position.set(centerX, 0, centerZ);

    // Sidewalk Pad
    const padW = slot.w === 2 ? 14.0 : 5.6;
    const padD = 5.8;
    const sidewalk = new THREE.Mesh(
      new RoundedBoxGeometry(padW, 0.22, padD, 3, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 })
    );
    sidewalk.position.y = 0.11;
    sidewalk.receiveShadow = true;
    blockGroup.add(sidewalk);

    // Handcrafted 3D Architecture
    const { group: archGroup, topY } = createLandmarkArchitecture(lm.id);
    archGroup.traverse(obj => {
      if (obj.isMesh) obj.userData.blockIndex = placedBlocks.length;
    });
    blockGroup.add(archGroup);

    // Floating Soft Brutalist Landmark Sign Banner
    const signTex = createBuildingBannerTexture(lm.emoji, lm.name, lm.color);
    const signSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex, depthTest: false }));
    signSprite.scale.set(slot.w === 2 ? 4.8 : 3.7, 1.15, 1);
    signSprite.position.set(0, topY + 0.95, 0);
    blockGroup.add(signSprite);

    // Pulsing Destination Beacon Ring
    const ringGeo = new THREE.RingGeometry(slot.w === 2 ? 4.4 : 2.9, slot.w === 2 ? 4.9 : 3.35, 36);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x2ed573,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88
    });
    const targetRing = new THREE.Mesh(ringGeo, ringMat);
    targetRing.rotation.x = -Math.PI / 2;
    targetRing.position.y = 0.09;
    targetRing.visible = false;
    blockGroup.add(targetRing);

    buildingsGroup.add(blockGroup);
    placedBlocks.push({
      index: placedBlocks.length,
      slot,
      landmark: lm,
      group: blockGroup,
      signSprite,
      targetRing
    });
  });

  updateSignVisibility();
}

function updateSignVisibility() {
  const hideInDriver = appState.blindDriver && appState.camMode === 'driver';
  placedBlocks.forEach(b => {
    b.signSprite.visible = !hideInDriver;
  });
}

// ========================================================================
// 6. CHUNKY 3D CAR & ASYMMETRICAL ROAD NAVIGATION
// ========================================================================
const carGroup = new THREE.Group();
scene.add(carGroup);

const chassis = new THREE.Mesh(
  new RoundedBoxGeometry(1.18, 0.52, 1.9, 4, 0.14),
  new THREE.MeshStandardMaterial({ color: 0xff4757, roughness: 0.3 })
);
chassis.position.y = 0.44;
chassis.castShadow = true;
carGroup.add(chassis);

const cabin = new THREE.Mesh(
  new RoundedBoxGeometry(0.96, 0.44, 1.02, 4, 0.14),
  new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })
);
cabin.position.set(0, 0.84, -0.08);
cabin.castShadow = true;
carGroup.add(cabin);

// Glowing Headlights & Brake Lights
const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
const brakeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
[[-0.36, 0.46, -0.95], [0.36, 0.46, -0.95]].forEach(([x, y, z]) => {
  const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), headMat);
  hl.position.set(x, y, z);
  carGroup.add(hl);
});
[[-0.36, 0.46, 0.95], [0.36, 0.46, 0.95]].forEach(([x, y, z]) => {
  const bl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), brakeMat);
  bl.position.set(x, y, z);
  carGroup.add(bl);
});

const wheelGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.22, 14);
wheelGeo.rotateZ(Math.PI / 2);
const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
[[-0.6, 0.25, -0.58], [0.6, 0.25, -0.58], [-0.6, 0.25, 0.58], [0.6, 0.25, 0.58]].forEach(([wx, wy, wz]) => {
  const w = new THREE.Mesh(wheelGeo, wheelMat);
  w.position.set(wx, wy, wz);
  carGroup.add(w);
});

const DIR_NAMES = ['NORTH', 'EAST', 'SOUTH', 'WEST'];
const DIR_VECTORS = [
  { dx: 0, dz: -1, yaw: 0 },
  { dx: 1, dz: 0, yaw: -Math.PI / 2 },
  { dx: 0, dz: 1, yaw: Math.PI },
  { dx: -1, dz: 0, yaw: Math.PI / 2 }
];

const START_GX = 2; // Central Ave
const START_GZ = 3; // Oak Ave

let carState = {
  gx: START_GX,
  gz: START_GZ,
  dir: 0,
  targetPos: gridToWorld(START_GX, START_GZ),
  targetYaw: 0,
  moves: 0,
  trail: [{ gx: START_GX, gz: START_GZ }]
};

carGroup.position.copy(carState.targetPos);

function logDirection(htmlSentence, plainSummary) {
  const logEl = document.getElementById('direction-log');
  const li = document.createElement('li');
  li.className = 'p-2 rounded-xl bg-[var(--surface-muted)] border border-[var(--line-muted)]';
  li.innerHTML = htmlSentence;
  logEl.appendChild(li);
  logEl.scrollTop = logEl.scrollHeight;

  if (plainSummary) {
    document.getElementById('hud-last-move').textContent = plainSummary;
  }
}

function updateCompassUI() {
  document.getElementById('compass-dir').textContent = DIR_NAMES[carState.dir];
  const moveStr = `${carState.moves} move${carState.moves === 1 ? '' : 's'}`;
  document.getElementById('mission-steps').textContent = moveStr;
  document.getElementById('minimap-step-badge').textContent = moveStr;
}

function turnCar(deltaDir, labelText, plainLabel) {
  SFX.turn();
  carState.dir = (carState.dir + deltaDir + 4) % 4;
  const desired = DIR_VECTORS[carState.dir].yaw;
  let diff = desired - carState.targetYaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  carState.targetYaw += diff;

  carState.moves++;
  updateCompassUI();
  logDirection(
    `${labelText} (now facing <strong>${DIR_NAMES[carState.dir]}</strong>).`,
    `${plainLabel} → Facing ${DIR_NAMES[carState.dir]}`
  );
}

function driveForward() {
  const vec = DIR_VECTORS[carState.dir];
  const nextX = carState.gx + vec.dx;
  const nextZ = carState.gz + vec.dz;

  // Contextual Dead-End, River, & T-Junction Feedback!
  if (!hasRoad(carState.gx, carState.gz, nextX, nextZ)) {
    SFX.bump();
    if ((carState.gz === 3 && nextZ === 4) || (carState.gz === 4 && nextZ === 3)) {
      logDirection(`🌊 <strong>River ahead!</strong> Use <strong>West Bridge</strong> (Park St) or <strong>East Bridge</strong> (Main St).`, `🌊 River ahead — use a bridge!`);
    } else if (carState.gx === 2 && carState.gz === 2 && nextZ === 1) {
      logDirection(`🌳 <strong>T-junction!</strong> Road ends at <strong>Central Park</strong> — turn left or right.`, `🌳 T-junction at Central Park!`);
    } else if (carState.gx === 4 && carState.gz === 2) {
      logDirection(`🛑 <strong>Dead-end cul-de-sac!</strong> Make a U-turn to go back along Maple Ave.`, `🛑 Cul-de-sac — make a U-turn!`);
    } else {
      logDirection(`⚠️ <strong>No road ahead!</strong> Turn left or right at this junction.`, `⚠️ No road ahead — turn!`);
    }
    return;
  }

  const bridgeName = getBridgeName(carState.gx, carState.gz, nextX, nextZ);

  SFX.drive();
  carState.gx = nextX;
  carState.gz = nextZ;
  carState.targetPos = gridToWorld(nextX, nextZ);
  carState.moves++;
  carState.trail.push({ gx: nextX, gz: nextZ });
  updateCompassUI();

  const streetNow = vec.dx !== 0 ? H_STREETS[carState.gz] : V_STREETS[carState.gx];
  const crossStreet = vec.dx !== 0 ? V_STREETS[carState.gx] : H_STREETS[carState.gz];

  if (bridgeName) {
    logDirection(
      `🌉 Cross <strong>${bridgeName}</strong> along <strong>${streetNow}</strong> to <strong>${crossStreet}</strong>.`,
      `🌉 Crossed ${bridgeName} → ${crossStreet}`
    );
  } else {
    logDirection(
      `Go straight 1 block along <strong>${streetNow}</strong> to <strong>${crossStreet}</strong>.`,
      `Straight on ${streetNow} → ${crossStreet}`
    );
  }

  checkArrival();
}

// ========================================================================
// 7. LIVE ASYMMETRICAL 2D MINIMAP RENDERER (260x260 / 340x340)
// ========================================================================
const minimapCanvas = document.getElementById('minimap-canvas');
const mmCtx = minimapCanvas.getContext('2d');
let minimapHitBoxes = [];

function syncMinimapSize() {
  const size = appState.minimapLarge ? 340 : 260;
  if (minimapCanvas.width !== size) {
    minimapCanvas.width = size;
    minimapCanvas.height = size;
  }
  document.getElementById('mm-zoom-label').textContent = appState.minimapLarge ? 'Shrink' : 'Zoom';
  document.getElementById('mm-zoom-icon').setAttribute('data-lucide', appState.minimapLarge ? 'zoom-out' : 'zoom-in');
  if (window.lucide) window.lucide.createIcons();
}

function renderMinimap() {
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  const isDark = document.documentElement.classList.contains('dark');

  mmCtx.fillStyle = isDark ? '#1e293b' : '#ecfdf5';
  mmCtx.fillRect(0, 0, w, h);

  // Map lattice x: 0..4, z: -1..5 -> normalize nicely into canvas
  const padX = 22;
  const padTop = 36;
  const padBot = 36;
  const stepX = (w - padX * 2) / 4;
  const stepZ = (h - padTop - padBot) / 4;

  const toX = gx => padX + gx * stepX;
  const toY = gz => padTop + gz * stepZ;

  // 1. Draw Blue River Band between gz=3 and gz=4
  const riverY = toY(3.5);
  mmCtx.fillStyle = '#38bdf8';
  mmCtx.fillRect(0, riverY - stepZ * 0.34, w, stepZ * 0.68);

  // 2. Draw Explicit Asymmetrical Road Edges
  mmCtx.lineCap = 'round';
  ROAD_EDGES.forEach(([x1, z1, x2, z2]) => {
    const bridge = isBridgeEdge(x1, z1, x2, z2);
    mmCtx.strokeStyle = bridge ? '#f97316' : (isDark ? '#475569' : '#334155');
    mmCtx.lineWidth = bridge ? 10 : 7;
    mmCtx.beginPath();
    mmCtx.moveTo(toX(x1), toY(z1));
    mmCtx.lineTo(toX(x2), toY(z2));
    mmCtx.stroke();
  });

  // Cul-de-sac turnaround dot at (4,2)
  mmCtx.fillStyle = isDark ? '#475569' : '#334155';
  mmCtx.beginPath();
  mmCtx.arc(toX(4), toY(2), 7, 0, Math.PI * 2);
  mmCtx.fill();

  // 3. Draw Cyan Breadcrumb Trail
  if (carState.trail.length > 1) {
    mmCtx.strokeStyle = '#38bdf8';
    mmCtx.lineWidth = 3;
    mmCtx.beginPath();
    carState.trail.forEach((pt, idx) => {
      if (idx === 0) mmCtx.moveTo(toX(pt.gx), toY(pt.gz));
      else mmCtx.lineTo(toX(pt.gx), toY(pt.gz));
    });
    mmCtx.stroke();
  }

  // 4. Draw True-Scale Single (1x1) & Double (2x1) Landmarks
  minimapHitBoxes = [];
  const hideLabels = appState.blindDriver && appState.camMode === 'driver';

  placedBlocks.forEach(block => {
    const { bx, bz, w: bw } = block.slot;
    const inset = 5;
    const rx = toX(bx) + inset;
    const ry = toY(bz) + inset;
    const rw = bw * stepX - inset * 2;
    const rh = stepZ - inset * 2;
    const isGoal = activeTargetBlock && activeTargetBlock.index === block.index;

    mmCtx.fillStyle = hideLabels ? (isDark ? '#334155' : '#cbd5e1') : block.landmark.color;
    mmCtx.beginPath();
    mmCtx.roundRect(rx, ry, rw, rh, 6);
    mmCtx.fill();

    mmCtx.lineWidth = isGoal ? 2.8 : 1.6;
    mmCtx.strokeStyle = isGoal ? '#10b981' : '#1e293b';
    mmCtx.stroke();

    if (isGoal) {
      const pulse = 2 + Math.sin(performance.now() * 0.007) * 2;
      mmCtx.strokeStyle = 'rgba(16, 185, 129, 0.85)';
      mmCtx.lineWidth = 2.2;
      mmCtx.beginPath();
      mmCtx.roundRect(rx - pulse, ry - pulse, rw + pulse * 2, rh + pulse * 2, 8);
      mmCtx.stroke();
    }

    const fontSize = appState.minimapLarge ? 18 : 14;
    mmCtx.font = `${fontSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    mmCtx.textAlign = 'center';
    mmCtx.textBaseline = 'middle';
    mmCtx.fillText(hideLabels ? '❓' : block.landmark.emoji, rx + rw / 2, ry + rh / 2 + 1);

    minimapHitBoxes.push({ x: rx, y: ry, w: rw, h: rh, block });
  });

  // 5. Draw Live Rotating Car Arrow
  const normX = (carGroup.position.x - OFFSET) / (STEP * 4);
  const normZ = (carGroup.position.z - OFFSET) / (STEP * 4);
  const carPx = padX + normX * (w - padX * 2);
  const carPy = padTop + normZ * (h - padTop - padBot);

  mmCtx.save();
  mmCtx.translate(carPx, carPy);
  mmCtx.rotate(-carGroup.rotation.y);

  mmCtx.fillStyle = '#ffffff';
  mmCtx.beginPath();
  mmCtx.arc(0, 0, 9, 0, Math.PI * 2);
  mmCtx.fill();
  mmCtx.lineWidth = 2;
  mmCtx.strokeStyle = '#1e293b';
  mmCtx.stroke();

  mmCtx.fillStyle = '#f43f5e';
  mmCtx.beginPath();
  mmCtx.moveTo(0, -6.5);
  mmCtx.lineTo(5, 5);
  mmCtx.lineTo(0, 2.5);
  mmCtx.lineTo(-5, 5);
  mmCtx.closePath();
  mmCtx.fill();
  mmCtx.restore();
}

minimapCanvas.addEventListener('click', e => {
  const rect = minimapCanvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (minimapCanvas.width / rect.width);
  const my = (e.clientY - rect.top) * (minimapCanvas.height / rect.height);
  const hit = minimapHitBoxes.find(b => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
  if (hit) {
    SFX.turn();
    describeBuildingPrepositions(hit.block);
  }
});

// ========================================================================
// 8. MISSIONS, FULLSCREEN TOGGLE & PREPOSITION INSPECTOR
// ========================================================================
let activeTargetBlock = null;
let isWindowExpanded = false;

function isAnyFullscreen() {
  return Boolean(document.fullscreenElement) || isWindowExpanded;
}

function syncFullscreenUI() {
  const active = isAnyFullscreen();
  document.getElementById('fs-icon').setAttribute('data-lucide', active ? 'minimize-2' : 'maximize-2');
  document.getElementById('fs-label').textContent = active ? 'Exit Full Screen' : 'Full Screen';

  const driveDock = document.getElementById('fs-drive-dock');
  driveDock.classList.toggle('hidden', !active);
  driveDock.classList.toggle('flex', active);

  const fsMissionBtn = document.getElementById('btn-fs-mission');
  fsMissionBtn.classList.toggle('hidden', !active);
  fsMissionBtn.classList.toggle('flex', active);

  if (window.lucide) window.lucide.createIcons();
  resizeRenderer();
}

async function toggleFullScreen() {
  SFX.turn();
  if (document.fullscreenElement) {
    await document.exitFullscreen().catch(() => {});
    isWindowExpanded = false;
    viewportCard.classList.remove('is-expanded');
    syncFullscreenUI();
    return;
  }
  if (isWindowExpanded) {
    isWindowExpanded = false;
    viewportCard.classList.remove('is-expanded');
    syncFullscreenUI();
    return;
  }
  try {
    await viewportCard.requestFullscreen();
    syncFullscreenUI();
  } catch {
    isWindowExpanded = true;
    viewportCard.classList.add('is-expanded');
    syncFullscreenUI();
  }
}

document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && !isWindowExpanded) {
    viewportCard.classList.remove('is-expanded');
  }
  syncFullscreenUI();
});

function pickNewMission() {
  if (placedBlocks.length === 0) return;
  document.getElementById('arrival-banner').classList.add('hidden');
  document.getElementById('fs-arrival-toast').classList.add('hidden');

  carState.gx = START_GX;
  carState.gz = START_GZ;
  carState.dir = 0;
  carState.targetPos = gridToWorld(START_GX, START_GZ);
  carState.targetYaw = 0;
  carState.moves = 0;
  carState.trail = [{ gx: START_GX, gz: START_GZ }];
  carGroup.position.copy(carState.targetPos);
  carGroup.rotation.y = 0;
  updateCompassUI();

  // Exclude plots immediately touching start (2,3)
  const candidates = placedBlocks.filter(
    b => !b.slot.access.some(([ax, az]) => ax === START_GX && az === START_GZ)
  );
  const chosen = candidates[Math.floor(Math.random() * candidates.length)] || placedBlocks[0];
  activeTargetBlock = chosen;

  placedBlocks.forEach(b => {
    b.targetRing.visible = b.index === chosen.index;
  });

  document.getElementById('target-emoji').textContent = chosen.landmark.emoji;
  document.getElementById('target-name').textContent = chosen.landmark.name;
  document.getElementById('target-clue').textContent = chosen.slot.note;

  document.getElementById('hud-target-emoji').textContent = chosen.landmark.emoji;
  document.getElementById('hud-target-name').textContent = chosen.landmark.name;

  const logEl = document.getElementById('direction-log');
  logEl.innerHTML = '';
  logDirection(
    `Mission: Drive from <strong>Central Ave &amp; Oak Ave</strong> to the <strong>${chosen.landmark.name}</strong>.`,
    `Drive to ${chosen.landmark.name}`
  );
}

function checkArrival() {
  if (!activeTargetBlock) return;
  const reached = activeTargetBlock.slot.access.some(
    ([ax, az]) => ax === carState.gx && az === carState.gz
  );
  if (reached) {
    SFX.arrive();
    const lm = activeTargetBlock.landmark;
    document.getElementById('arrival-banner').classList.remove('hidden');
    document.getElementById('arrival-summary').textContent =
      `Arrived at ${lm.name} in ${carState.moves} moves! Swap roles: Navigator becomes Driver.`;

    if (isAnyFullscreen()) {
      document.getElementById('fs-arrival-toast').classList.remove('hidden');
      document.getElementById('fs-arrival-text').textContent =
        `You reached the ${lm.name} in ${carState.moves} moves!`;
    }
    logDirection(`🎉 <strong>Arrived at the ${lm.name}!</strong>`, `🎉 Arrived at ${lm.name}!`);
  }
}

function describeBuildingPrepositions(block) {
  const { bx, bz, w, note } = block.slot;
  const { landmark } = block;
  const parts = [];

  const leftNeighbor = placedBlocks.find(b => b.slot.bz === bz && b.slot.bx + b.slot.w === bx);
  const rightNeighbor = placedBlocks.find(b => b.slot.bz === bz && b.slot.bx === bx + w);

  if (leftNeighbor && rightNeighbor) {
    parts.push(`between the ${leftNeighbor.landmark.name} and the ${rightNeighbor.landmark.name}`);
  } else if (leftNeighbor) {
    parts.push(`next to the ${leftNeighbor.landmark.name}`);
  } else if (rightNeighbor) {
    parts.push(`next to the ${rightNeighbor.landmark.name}`);
  }

  parts.push(note);

  document.getElementById('insp-emoji').textContent = landmark.emoji;
  document.getElementById('insp-title').textContent = landmark.name;
  document.getElementById('insp-desc').textContent =
    `The ${landmark.name} is ${parts.join(', ')}.`;
}

// Raycast click on 3D buildings
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPos = { x: 0, y: 0 };

canvas.addEventListener('pointerdown', e => {
  downPos = { x: e.clientX, y: e.clientY };
});

canvas.addEventListener('pointerup', e => {
  if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 8) return;
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(buildingsGroup.children, true);
  if (hits.length > 0) {
    const idx = hits[0].object.userData.blockIndex;
    if (idx !== undefined && placedBlocks[idx]) {
      SFX.turn();
      describeBuildingPrepositions(placedBlocks[idx]);
    }
  }
});

// ========================================================================
// 9. CAMERA MODES & RENDER LOOP
// ========================================================================
function setCameraMode(mode) {
  appState.camMode = mode;
  saveState();

  document.querySelectorAll('.cam-btn').forEach(btn => {
    const active = btn.dataset.cam === mode;
    btn.style.background = active ? 'var(--orange)' : 'var(--card)';
    btn.style.color = active ? 'var(--on-orange)' : 'var(--ink)';
  });

  orbitControls.enabled = mode === 'orbit';
  if (mode === 'orbit') {
    camera.position.set(26, 28, 30);
    orbitControls.target.set(0, 0, 2);
    orbitControls.update();
  }
  updateSignVisibility();
}

function resizeRenderer() {
  const w = viewportCard.clientWidth;
  const h = viewportCard.clientHeight;
  if (w > 0 && h > 0) {
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
}

const clock = new THREE.Clock();
const desiredCamPos = new THREE.Vector3();
const desiredLookAt = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const lerpAlpha = 1 - Math.exp(-9 * dt);

  carGroup.position.lerp(carState.targetPos, lerpAlpha);
  carGroup.rotation.y += (carState.targetYaw - carGroup.rotation.y) * lerpAlpha;

  // Gently drift boats along the river
  const t = performance.now() * 0.001;
  boats.forEach(b => {
    b.mesh.position.x = b.baseX + Math.sin(t * b.speed) * 4.5 * b.dir;
    b.mesh.position.y = Math.sin(t * 2.5 + b.baseX) * 0.04;
  });

  if (activeTargetBlock && activeTargetBlock.targetRing.visible) {
    const pulse = 1 + Math.sin(performance.now() * 0.005) * 0.06;
    activeTargetBlock.targetRing.scale.set(pulse, pulse, 1);
  }

  if (appState.camMode === 'bird') {
    desiredCamPos.set(0, 44, 18);
    desiredLookAt.set(0, 0, 2.5);
    camera.position.lerp(desiredCamPos, lerpAlpha);
    camera.lookAt(desiredLookAt);
  } else if (appState.camMode === 'driver') {
    const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), carGroup.rotation.y);
    desiredCamPos.copy(carGroup.position).addScaledVector(forward, -3.4).add(new THREE.Vector3(0, 2.35, 0));
    desiredLookAt.copy(carGroup.position).addScaledVector(forward, 6.2).add(new THREE.Vector3(0, 1.25, 0));
    camera.position.lerp(desiredCamPos, lerpAlpha);
    camera.lookAt(desiredLookAt);
  } else {
    orbitControls.update();
  }

  if (appState.showMinimap) renderMinimap();
  renderer.render(scene, camera);
}

window.addEventListener('resize', resizeRenderer);

// ========================================================================
// 10. UI WIRING & THEME SYNC
// ========================================================================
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

  if (isQuick && appState.minimapLarge) {
    appState.minimapLarge = false;
    syncMinimapSize();
  }
  resizeRenderer();
  if (window.lucide) window.lucide.createIcons();
}

function setUiMode(mode) {
  try {
    localStorage.setItem(UI_MODE_KEY, mode);
  } catch (_) {}
  applyUiMode(mode);
}

function applyThemeAndMode() {
  const isDark = document.documentElement.classList.contains('dark');
  scene.background = new THREE.Color(isDark ? 0x0f172a : 0xbae6fd);
  renderMinimap();
  if (window.lucide) window.lucide.createIcons();
}

function syncMinimapVisibility() {
  document.getElementById('minimap-card').classList.toggle('hidden', !appState.showMinimap);
  document.getElementById('minimap-toggle-label').textContent = appState.showMinimap ? 'Map: ON' : 'Map: OFF';
}

document.getElementById('btn-toggle-minimap').addEventListener('click', () => {
  SFX.turn();
  appState.showMinimap = !appState.showMinimap;
  saveState();
  syncMinimapVisibility();
});

document.getElementById('btn-zoom-minimap').addEventListener('click', () => {
  SFX.turn();
  appState.minimapLarge = !appState.minimapLarge;
  saveState();
  syncMinimapSize();
});

document.getElementById('btn-fullscreen').addEventListener('click', toggleFullScreen);

document.querySelectorAll('.cam-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    SFX.turn();
    setCameraMode(btn.dataset.cam);
  });
});

document.querySelectorAll('[data-drive]').forEach(btn => {
  btn.addEventListener('click', () => {
    const action = btn.dataset.drive;
    if (action === 'straight') driveForward();
    else if (action === 'left') turnCar(-1, 'Turn <strong>left</strong>', 'Turn Left');
    else if (action === 'right') turnCar(1, 'Turn <strong>right</strong>', 'Turn Right');
    else if (action === 'uturn') turnCar(2, 'Make a <strong>U-turn</strong>', 'U-Turn');
  });
});

document.getElementById('btn-horn').addEventListener('click', () => SFX.horn());

document.getElementById('btn-reset-car').addEventListener('click', () => {
  SFX.turn();
  document.getElementById('fs-arrival-toast').classList.add('hidden');
  carState.gx = START_GX;
  carState.gz = START_GZ;
  carState.dir = 0;
  carState.targetPos = gridToWorld(START_GX, START_GZ);
  carState.targetYaw = 0;
  carState.moves = 0;
  carState.trail = [{ gx: START_GX, gz: START_GZ }];
  updateCompassUI();
  logDirection('Car reset to <strong>Central Ave &amp; Oak Ave</strong> facing <strong>North</strong>.', 'Reset at Central Ave & Oak Ave');
});

document.getElementById('btn-new-mission').addEventListener('click', () => { SFX.turn(); pickNewMission(); });
document.getElementById('btn-fs-mission').addEventListener('click', () => { SFX.turn(); pickNewMission(); });
document.getElementById('btn-toast-next').addEventListener('click', () => { SFX.turn(); pickNewMission(); });
document.getElementById('btn-clear-log').addEventListener('click', () => {
  document.getElementById('direction-log').innerHTML = '';
});

const townSelect = document.getElementById('town-preset-select');
townSelect.value = appState.preset;
townSelect.addEventListener('change', e => {
  appState.preset = e.target.value;
  appState.singleOrder = [...PRESET_SINGLE_ORDERS[appState.preset]];
  saveState();
  buildTownBlocks();
  pickNewMission();
});

document.getElementById('btn-shuffle-town').addEventListener('click', () => {
  SFX.drive();
  // Keep Lighthouse on the waterfront (last slot) and shuffle the other 13 single landmarks
  const head = appState.singleOrder.slice(0, 13);
  for (let i = head.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [head[i], head[j]] = [head[j], head[i]];
  }
  appState.singleOrder = [...head, 'lighthouse'];
  saveState();
  buildTownBlocks();
  pickNewMission();
});

function syncBlindDriverUI() {
  document.getElementById('blind-label').textContent = appState.blindDriver ? 'Driver Signs: Hidden' : 'Signs: Visible';
  document.getElementById('blind-icon').setAttribute('data-lucide', appState.blindDriver ? 'eye-off' : 'eye');
  const btn = document.getElementById('btn-blind-driver');
  btn.style.background = appState.blindDriver ? 'var(--pink)' : 'var(--card)';
  btn.style.color = appState.blindDriver ? 'var(--on-pink)' : 'var(--ink)';
  if (window.lucide) window.lucide.createIcons();
  updateSignVisibility();
}

document.getElementById('btn-blind-driver').addEventListener('click', () => {
  appState.blindDriver = !appState.blindDriver;
  saveState();
  SFX.turn();
  syncBlindDriverUI();
});

function syncSoundUI() {
  soundEnabled = appState.sound !== false;
  document.getElementById('sound-icon').setAttribute('data-lucide', soundEnabled ? 'volume-2' : 'volume-x');
  if (window.lucide) window.lucide.createIcons();
}

document.getElementById('btn-sound').addEventListener('click', () => {
  appState.sound = !soundEnabled;
  saveState();
  syncSoundUI();
  if (soundEnabled) SFX.turn();
});


document.querySelectorAll('[data-ui-mode]').forEach(btn => {
  btn.addEventListener('click', () => {
    SFX.turn();
    setUiMode(btn.dataset.uiMode);
  });
});

window.addEventListener('klasskit:theme-change', applyThemeAndMode);

window.addEventListener('keydown', e => {
  if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
  const key = e.key.toLowerCase();
  if (e.key === 'ArrowUp' || key === 'w') {
    e.preventDefault();
    driveForward();
  } else if (e.key === 'ArrowLeft' || key === 'a') {
    e.preventDefault();
    turnCar(-1, 'Turn <strong>left</strong>', 'Turn Left');
  } else if (e.key === 'ArrowRight' || key === 'd') {
    e.preventDefault();
    turnCar(1, 'Turn <strong>right</strong>', 'Turn Right');
  } else if (e.key === 'ArrowDown' || key === 's') {
    e.preventDefault();
    turnCar(2, 'Make a <strong>U-turn</strong>', 'U-Turn');
  } else if (key === 'f') {
    e.preventDefault();
    toggleFullScreen();
  } else if (key === 'm') {
    e.preventDefault();
    appState.showMinimap = !appState.showMinimap;
    saveState();
    syncMinimapVisibility();
  } else if (key === 'h') {
    SFX.horn();
  } else if (e.key === 'Escape' && isWindowExpanded) {
    isWindowExpanded = false;
    viewportCard.classList.remove('is-expanded');
    syncFullscreenUI();
  }
});

// Boot
applyThemeAndMode();
applyUiMode(getUiMode());
buildTownBlocks();
syncSoundUI();
syncBlindDriverUI();
syncMinimapSize();
syncMinimapVisibility();
setCameraMode(appState.camMode);
pickNewMission();
animate();
