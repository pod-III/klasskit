/**
 * Magic Cups 3D — Three.js Scene Controller
 * Features:
 *   - Demand-driven zero-idle render loop (0% idle GPU, bit-for-bit identical idle screenshots)
 *   - Clamped horizontal/vertical orbit drag + smooth preset recentering
 *   - True 3D semicircular arc swaps with banking & Turbo/Chaos hop arcs
 *   - Cup Tilt Peek mechanic (hover peek + tilted lift revealing hollow cup interiors)
 *   - Raycast picking with generous invisible hitboxes
 *   - Projected floating 3D Cup 1..8 pill positioning
 *   - WebGL fallback & safe GPU disposal
 */
import * as THREE from 'three';
import { CAMERA_PRESETS, BALL_COLORS, FORMATIONS, TABLE_METRICS } from './config.js';
import { createVectorKit } from './shader.js';
import { createTextureLibrary } from './textures.js';
import { createCup, createBall } from './cups.js';
import { createSceneEnvironment } from './scenes.js';

const MIN_YAW = -0.66;
const MAX_YAW = 0.66;
const MIN_PITCH = 0.19;
const MAX_PITCH = 1.04;
const DRAG_THRESHOLD_PX = 6;

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

export function createSceneController(mountEl, options = {}) {
  const {
    onError,
    onContextLost,
    onContextRestored,
    onCupPick,
    onCupHover,
    onLabelsUpdate,
    isInteractive = () => false,
    reducedMotion = false
  } = options;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true
    });
  } catch (err) {
    if (typeof onError === 'function') onError(err);
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute('aria-label', 'Interactive 3D Magic Cups stage');
  mountEl.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.2, 80);

  // Bright, natural daylight & open-room lighting rig (scene- & mood-aware)
  const SCENE_LIGHT_PRESETS = {
    1: { keyColor: '#FFFDF7', keyInt: 2.25, keyPos: [-8.5, 14.5, 10.5], sky: '#F5FAFF', ground: '#E8DEC8', hemiInt: 1.75, fillColor: '#EBF4FF', fillInt: 0.92, accent: null }, // Classroom (bright window daylight)
    2: { keyColor: '#FFFCF6', keyInt: 2.15, keyPos: [-7.5, 15.0, 10.5], sky: '#F0F8FF', ground: '#EEE4D6', hemiInt: 1.85, fillColor: '#FFF0F4', fillInt: 0.90, accent: null }, // Cozy Kids
    3: { keyColor: '#FFF9E8', keyInt: 2.20, keyPos: [-6.5, 16.0, 9.5],  sky: '#EBF8FF', ground: '#F2E0BC', hemiInt: 1.52, fillColor: '#DCF3FF', fillInt: 0.80, accent: null }, // Sunny Beach
    4: { keyColor: '#FFFBF0', keyInt: 2.35, keyPos: [7.0, 15.5, 10.0],  sky: '#EEF7FF', ground: '#C8DCA8', hemiInt: 1.80, fillColor: '#E8F4FF', fillInt: 0.90, accent: { color: '#FFEAA8', pos: [-6.2, 2.2, -4.5], int: 1.4, dist: 14 } }, // City Park
    5: { keyColor: '#FFF0E4', keyInt: 2.15, keyPos: [-8.5, 13.0, 9.5],  sky: '#E5DCFA', ground: '#E4A886', hemiInt: 1.65, fillColor: '#DCEEF8', fillInt: 0.85, accent: { color: '#DCACFF', pos: [6.8, 1.0, -3.6], int: 1.8, dist: 12 } }, // Mars Base
    6: { keyColor: '#FFF7E8', keyInt: 2.10, keyPos: [-7.0, 14.0, 10.5], sky: '#EEF0F5', ground: '#C9BFA9', hemiInt: 1.62, fillColor: '#E0ECFA', fillInt: 0.88, accent: { color: '#FFC670', pos: [0.45, 2.6, -5.0], int: 2.8, dist: 18 } } // Royal Castle
  };

  const hemiLight = new THREE.HemisphereLight('#F5FAFF', '#E8DEC8', 1.75);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#FFFDF7', 2.25);
  keyLight.position.set(-8.5, 14.5, 10.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 4;
  keyLight.shadow.camera.far = 36;
  keyLight.shadow.camera.left = -11;
  keyLight.shadow.camera.right = 11;
  keyLight.shadow.camera.top = 9.5;
  keyLight.shadow.camera.bottom = -9.5;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.radius = 3.2;
  scene.add(keyLight);
  scene.add(keyLight.target);

  const fillLight = new THREE.DirectionalLight('#EBF4FF', 0.92);
  fillLight.position.set(9.0, 10.5, 6.0);
  fillLight.castShadow = false;
  scene.add(fillLight);

  const accentLight = new THREE.PointLight('#FFC670', 0, 16, 1.6);
  accentLight.castShadow = false;
  scene.add(accentLight);

  function updateLighting() {
    const p = SCENE_LIGHT_PRESETS[sceneIndex] || SCENE_LIGHT_PRESETS[1];
    const moodMul = isDarkMood ? 0.82 : 1.0;

    keyLight.color.set(isDarkMood ? '#E8EFFF' : p.keyColor);
    keyLight.intensity = p.keyInt * moodMul;
    keyLight.position.set(p.keyPos[0], p.keyPos[1], p.keyPos[2]);

    hemiLight.color.set(isDarkMood ? '#A8C0E6' : p.sky);
    hemiLight.groundColor.set(isDarkMood ? '#727D99' : p.ground);
    hemiLight.intensity = p.hemiInt * (isDarkMood ? 0.82 : 1.0);

    fillLight.color.set(isDarkMood ? '#C2D6F5' : p.fillColor);
    fillLight.intensity = p.fillInt * (isDarkMood ? 0.88 : 1.0);

    if (p.accent) {
      accentLight.color.set(p.accent.color);
      accentLight.position.set(p.accent.pos[0], p.accent.pos[1], p.accent.pos[2]);
      accentLight.distance = p.accent.dist;
      accentLight.intensity = p.accent.int * (isDarkMood ? 1.45 : 0.65);
    } else {
      accentLight.intensity = 0;
    }

    renderer.toneMappingExposure = isDarkMood ? 1.08 : 1.24;
  }

  function updateShadowBounds(tableW) {
    const halfX = Math.max(10.5, tableW * 0.56);
    const halfY = 9.5;
    keyLight.shadow.camera.left = -halfX;
    keyLight.shadow.camera.right = halfX;
    keyLight.shadow.camera.top = halfY;
    keyLight.shadow.camera.bottom = -halfY;
    keyLight.shadow.camera.updateProjectionMatrix();
  }

  const kit = createVectorKit();
  const texLib = createTextureLibrary();
  const env = createSceneEnvironment(scene, kit, texLib);

  const cupsGroup = new THREE.Group();
  cupsGroup.name = 'cups-layer';
  scene.add(cupsGroup);

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const projVec = new THREE.Vector3();

  let cupCount = 3;
  let formation = 'triangle'; // 'triangle' | 'row' | '2x2' | '2x3' | '3x3' | 'circle'
  let baseSurfaceY = 0;
  let cupStyleIndex = 1;
  let ballColorIndex = 0;
  let sceneIndex = 1;
  let isDarkMood = false;
  let cameraPresetKey = 'front';
  let contextLost = false;

  let cups = [];      // [{ id, root, bodyGroup, shadowMesh, hitMesh, labelAnchorY, baseShadowScale, ball, slotX, lifted, found, hovered, liftT, squishT }]
  let hitMeshes = [];
  let slotPositions = [];
  let currentOrder = [];

  // Camera orbit state
  let yaw = CAMERA_PRESETS.front.yaw;
  let pitch = CAMERA_PRESETS.front.pitch;
  let camDist = 11;
  let camTargetY = CAMERA_PRESETS.front.targetY;
  let camGlide = null; // { fromYaw, fromPitch, toYaw, toPitch, start, dur }

  // Drag vs click tracking
  let pointerDown = false;
  let isDragging = false;
  let downX = 0;
  let downY = 0;
  let lastX = 0;
  let lastY = 0;
  let hoveredCupId = null;

  // Demand-driven render loop state
  let rafId = 0;
  let renderFrameCount = 0;
  let swapAnims = [];     // Active 3D swap arcs
  let orbitAnims = [];    // Active orbital ring rotations (Triangle & Circle Carousel!)
  let liftAnims = new Map(); // cupId -> { from, to, start, dur }
  let squishAnims = new Map(); // cupId -> { start, dur }
  let hoverAnims = new Map();  // cupId -> { from, to, start, dur }
  let disposed = false;

  function computeSlotPositions(formKey, count) {
    const f = FORMATIONS[formKey] || FORMATIONS.triangle;
    if (formKey === 'triangle') {
      const r = TABLE_METRICS.triangleRadius;
      return [
        { x: 0, z: -r * 0.86 },            // 1: Top-back
        { x: -r * 1.06, z: r * 0.68 },     // 2: Front-left
        { x: r * 1.06, z: r * 0.68 }       // 3: Front-right
      ];
    }
    if (formKey === 'circle') {
      const r = TABLE_METRICS.circleRadius;
      const out = [];
      const n = f.count;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / n;
        out.push({ x: Math.cos(a) * r, z: Math.sin(a) * r });
      }
      return out;
    }
    if (formKey === '2x2' || formKey === '2x3' || formKey === '3x3') {
      const gs = TABLE_METRICS.getGridSpacing(f.cols, f.rows);
      const out = [];
      for (let r = 0; r < f.rows; r++) {
        for (let c = 0; c < f.cols; c++) {
          out.push({
            x: (c - (f.cols - 1) / 2) * gs.x,
            z: (r - (f.rows - 1) / 2) * gs.z
          });
        }
      }
      return out;
    }
    const spacing = TABLE_METRICS.getSpacing(count);
    const totalSpan = Math.max(0, count - 1) * spacing;
    const out = [];
    for (let s = 0; s < count; s++) {
      out.push({ x: -totalSpan / 2 + s * spacing, z: 0 });
    }
    return out;
  }

  function getEffectivePresetPitch(presetKey) {
    const preset = CAMERA_PRESETS[presetKey] || CAMERA_PRESETS.front;
    const f = FORMATIONS[formation] || FORMATIONS.triangle;
    return Math.min(MAX_PITCH - 0.04, preset.pitch + (f.defaultPitchBoost || 0));
  }

  function computeCameraDistance() {
    const preset = CAMERA_PRESETS[cameraPresetKey] || CAMERA_PRESETS.front;
    const w = Math.max(1, mountEl.clientWidth || 960);
    const h = Math.max(1, mountEl.clientHeight || 640);
    const aspect = w / h;
    const f = FORMATIONS[formation] || FORMATIONS.triangle;

    let stageWidth;
    let stageHeight;
    if (formation === '2x2' || formation === '2x3' || formation === '3x3') {
      const gs = TABLE_METRICS.getGridSpacing(f.cols, f.rows);
      stageWidth = (f.cols - 1) * gs.x + 5.6;
      stageHeight = (f.rows - 1) * gs.z + 5.4;
    } else if (formation === 'circle') {
      stageWidth = TABLE_METRICS.circleRadius * 2 + 5.4;
      stageHeight = TABLE_METRICS.circleRadius * 2 + 3.6;
    } else if (formation === 'triangle') {
      stageWidth = TABLE_METRICS.triangleRadius * 2 + 6.4;
      stageHeight = 5.9;
    } else {
      const spacing = TABLE_METRICS.getSpacing(cupCount);
      stageWidth = Math.max(12.2, Math.max(1, cupCount - 1) * spacing + 5.8);
      stageHeight = 5.6;
    }

    const vFovRad = THREE.MathUtils.degToRad(preset.fov);
    const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

    const distH = (stageWidth / 2) / Math.tan(hFovRad / 2);
    const distV = (stageHeight / 2) / Math.tan(vFovRad / 2);
    return Math.max(11.6, Math.max(distH, distV) * preset.pad);
  }

  function applyCameraTransform() {
    const preset = CAMERA_PRESETS[cameraPresetKey] || CAMERA_PRESETS.front;
    camTargetY = preset.targetY;
    camDist = computeCameraDistance();

    const horiz = Math.cos(pitch) * camDist;
    const cx = Math.sin(yaw) * horiz;
    const cy = camTargetY + Math.sin(pitch) * camDist;
    const cz = Math.cos(yaw) * horiz;

    camera.fov = preset.fov;
    camera.position.set(cx, cy, cz);
    camera.lookAt(0, camTargetY, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  function emitLabels() {
    if (typeof onLabelsUpdate !== 'function' || disposed) return;
    const w = mountEl.clientWidth || 1;
    const h = mountEl.clientHeight || 1;
    const list = cups.map((c) => {
      const liftWorldY = c.bodyGroup.position.y * TABLE_METRICS.cupScale;
      projVec.set(
        c.root.position.x,
        c.root.position.y + liftWorldY + c.labelAnchorY,
        c.root.position.z
      );
      projVec.project(camera);
      const visible = projVec.z >= -1 && projVec.z <= 1;
      return {
        id: c.id,
        x: (projVec.x * 0.5 + 0.5) * w,
        y: (-projVec.y * 0.5 + 0.5) * h,
        visible
      };
    });
    onLabelsUpdate(list);
  }

  function drawFrame() {
    if (contextLost || disposed) return;
    applyCameraTransform();
    renderer.render(scene, camera);
    renderFrameCount++;
    emitLabels();
  }

  function hasActiveAnimations() {
    return (
      swapAnims.length > 0 ||
      orbitAnims.length > 0 ||
      liftAnims.size > 0 ||
      squishAnims.size > 0 ||
      hoverAnims.size > 0 ||
      camGlide !== null
    );
  }

  function updateCupBodyVisual(c) {
    const hoverAmt = c.hoverT || 0;
    const liftAmt = c.liftT || 0;
    const combinedLift = liftAmt * TABLE_METRICS.liftHeight + (1 - liftAmt) * hoverAmt * TABLE_METRICS.hoverLiftY;
    const combinedTilt = liftAmt * TABLE_METRICS.liftTiltX + (1 - liftAmt) * hoverAmt * TABLE_METRICS.hoverTiltX;

    c.bodyGroup.position.y = combinedLift;
    c.bodyGroup.rotation.x = combinedTilt;

    // Subtle AO contact shadow shrinks & softens as cup rises (real directional shadow handles the cast)
    const s = 1 - liftAmt * 0.30 - hoverAmt * 0.06;
    c.shadowMesh.scale.set(
      c.baseShadowScale[0] * s,
      c.baseShadowScale[1] * s,
      1
    );
    if (c.shadowMesh.material) {
      c.shadowMesh.material.opacity = Math.max(0.06, 0.22 - liftAmt * 0.14 - hoverAmt * 0.04);
    }
  }

  function tick(now) {
    rafId = 0;
    if (disposed || contextLost) return;

    // 1. Camera glide to preset
    if (camGlide) {
      const p = Math.min(1, (now - camGlide.start) / Math.max(1, camGlide.dur));
      const e = easeOutCubic(p);
      yaw = camGlide.fromYaw + (camGlide.toYaw - camGlide.fromYaw) * e;
      pitch = camGlide.fromPitch + (camGlide.toPitch - camGlide.fromPitch) * e;
      if (p >= 1) camGlide = null;
    }

    // 2. Active 3D arc swaps (supports both Row X/Z curves & 2D Grid perpendicular + hop arcs!)
    for (let i = swapAnims.length - 1; i >= 0; i--) {
      const sw = swapAnims[i];
      const p = Math.min(1, (now - sw.start) / Math.max(1, sw.dur));
      const e = easeInOutCubic(p);
      const arc = Math.sin(p * Math.PI);

      const nodeA = cups[sw.cupIdA];
      const nodeB = cups[sw.cupIdB];
      if (nodeA && nodeB) {
        const dx = sw.toXA - sw.fromXA;
        const bank = Math.sign(dx || 1) * arc * 0.075;
        const offX = sw.perpX * arc * sw.arcSpread;
        const offZ = sw.perpZ * arc * sw.arcSpread;

        nodeA.root.position.x = sw.fromXA + (sw.toXA - sw.fromXA) * e + offX;
        nodeA.root.position.z = sw.fromZA + (sw.toZA - sw.fromZA) * e + offZ;
        nodeA.root.position.y = baseSurfaceY;
        nodeA.root.rotation.z = -bank;
        nodeA.bodyGroup.position.y = sw.hop ? arc * sw.hopHeight : 0;

        nodeB.root.position.x = sw.fromXB + (sw.toXB - sw.fromXB) * e - offX;
        nodeB.root.position.z = sw.fromZB + (sw.toZB - sw.fromZB) * e - offZ;
        nodeB.root.position.y = baseSurfaceY;
        nodeB.root.rotation.z = bank;
        nodeB.bodyGroup.position.y = 0;
      }

      if (p >= 1) {
        if (nodeA) {
          nodeA.root.position.set(sw.toXA, baseSurfaceY, sw.toZA);
          nodeA.root.rotation.z = 0;
          updateCupBodyVisual(nodeA);
        }
        if (nodeB) {
          nodeB.root.position.set(sw.toXB, baseSurfaceY, sw.toZB);
          nodeB.root.rotation.z = 0;
          updateCupBodyVisual(nodeB);
        }
        swapAnims.splice(i, 1);
        sw.resolve?.();
      }
    }

    // 2b. Orbital rotation moves (Triangle 120° & Circle Carousel spins!)
    for (let i = orbitAnims.length - 1; i >= 0; i--) {
      const ob = orbitAnims[i];
      const p = Math.min(1, (now - ob.start) / Math.max(1, ob.dur));
      const e = easeInOutCubic(p);

      ob.items.forEach((it) => {
        const node = cups[it.cupId];
        if (!node) return;
        const ang = it.startAngle + it.deltaAngle * e;
        const rad = it.r0 + (it.r1 - it.r0) * e;
        node.root.position.x = Math.cos(ang) * rad;
        node.root.position.z = Math.sin(ang) * rad;
        node.root.position.y = baseSurfaceY;
      });

      if (p >= 1) {
        ob.items.forEach((it) => {
          const node = cups[it.cupId];
          if (!node) return;
          const dest = slotPositions[it.toSlot] || { x: 0, z: 0 };
          node.root.position.set(dest.x, baseSurfaceY, dest.z);
        });
        orbitAnims.splice(i, 1);
        ob.resolve?.();
      }
    }

    // 3. Cup lift & tilt peek animations
    liftAnims.forEach((anim, cupId) => {
      const c = cups[cupId];
      if (!c) {
        liftAnims.delete(cupId);
        return;
      }
      const p = Math.min(1, (now - anim.start) / Math.max(1, anim.dur));
      const e = anim.to > anim.from ? easeOutBack(p) : easeOutCubic(p);
      // Prevent overshoot below tabletop when lowering
      const next = anim.from + (anim.to - anim.from) * e;
      c.liftT = Math.max(0, Math.min(1.14, next));
      if (p >= 1) {
        c.liftT = anim.to;
        liftAnims.delete(cupId);
      }
      updateCupBodyVisual(c);
    });

    // 4. Hover tilt peek
    hoverAnims.forEach((anim, cupId) => {
      const c = cups[cupId];
      if (!c) {
        hoverAnims.delete(cupId);
        return;
      }
      const p = Math.min(1, (now - anim.start) / Math.max(1, anim.dur));
      c.hoverT = anim.from + (anim.to - anim.from) * easeOutCubic(p);
      if (p >= 1) {
        c.hoverT = anim.to;
        hoverAnims.delete(cupId);
      }
      updateCupBodyVisual(c);
    });

    // 5. Tap squish pop
    squishAnims.forEach((anim, cupId) => {
      const c = cups[cupId];
      if (!c) {
        squishAnims.delete(cupId);
        return;
      }
      const p = Math.min(1, (now - anim.start) / Math.max(1, anim.dur));
      const bell = Math.sin(p * Math.PI);
      const sx = 1 + bell * 0.11;
      const sy = 1 - bell * 0.12;
      c.bodyGroup.scale.set(sx, sy, sx);
      if (p >= 1) {
        c.bodyGroup.scale.set(1, 1, 1);
        squishAnims.delete(cupId);
      }
    });

    drawFrame();

    if (hasActiveAnimations()) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function requestRender() {
    if (disposed || contextLost || rafId) return;
    rafId = requestAnimationFrame(tick);
  }

  function renderImmediate() {
    if (disposed || contextLost) return;
    drawFrame();
  }

  function clearCups() {
    swapAnims.forEach((s) => s.resolve?.());
    swapAnims = [];
    orbitAnims.forEach((o) => o.resolve?.());
    orbitAnims = [];
    liftAnims.clear();
    hoverAnims.clear();
    squishAnims.clear();
    hoveredCupId = null;

    cups.forEach((c) => {
      cupsGroup.remove(c.root);
      kit.disposeObject(c.root);
    });
    cups = [];
    hitMeshes = [];
  }

  function rebuildCups(count, styleIdx, ballIdx, order = null, opts = null) {
    if (opts?.formation && FORMATIONS[opts.formation]) formation = opts.formation;

    const f = FORMATIONS[formation] || FORMATIONS.triangle;
    cupCount = f.count !== null
      ? f.count
      : Math.min(8, Math.max(2, parseInt(count, 10) || 3));
    cupStyleIndex = Math.min(10, Math.max(1, parseInt(styleIdx, 10) || 1));
    ballColorIndex = Math.min(BALL_COLORS.length - 1, Math.max(0, parseInt(ballIdx, 10) || 0));
    baseSurfaceY = 0;

    clearCups();

    const tableW = TABLE_METRICS.getTableWidth(formation, cupCount);
    env.setTableWidth(tableW);
    updateShadowBounds(tableW);

    slotPositions = computeSlotPositions(formation, cupCount);
    env.setFormationGuides(formation, slotPositions);

    currentOrder = Array.isArray(order) && order.length === cupCount
      ? order.slice()
      : Array.from({ length: cupCount }, (_, i) => i);

    const ballHex = BALL_COLORS[ballColorIndex]?.value || BALL_COLORS[0].value;

    for (let id = 0; id < cupCount; id++) {
      const built = createCup(id, cupStyleIndex, kit, texLib);
      const ball = createBall(ballHex, kit);
      built.root.add(ball.root);

      const slot = Math.max(0, currentOrder.indexOf(id));
      const pos = slotPositions[slot] || { x: 0, z: 0 };
      built.root.position.set(pos.x, baseSurfaceY, pos.z);

      cupsGroup.add(built.root);
      hitMeshes.push(built.hitMesh);
      cups.push({
        ...built,
        ball,
        lifted: false,
        found: false,
        liftT: 0,
        hoverT: 0
      });
    }

    renderImmediate();
  }

  function setScene(index) {
    sceneIndex = Math.min(6, Math.max(1, parseInt(index, 10) || 1));
    env.setScene(sceneIndex);
    updateLighting();
    renderImmediate();
  }

  function setMood(isDark) {
    isDarkMood = Boolean(isDark);
    env.setMood(isDarkMood);
    updateLighting();
    renderImmediate();
  }

  function setBallColor(idx) {
    ballColorIndex = Math.min(BALL_COLORS.length - 1, Math.max(0, parseInt(idx, 10) || 0));
    const hex = BALL_COLORS[ballColorIndex]?.value || BALL_COLORS[0].value;
    cups.forEach((c) => c.ball.setColor(hex));
    renderImmediate();
  }

  function setCupLift(cupId, lifted, immediate = false) {
    const c = cups[cupId];
    if (!c) return;
    c.lifted = Boolean(lifted);
    if (c.lifted) {
      hoverAnims.delete(cupId);
      c.hoverT = 0;
    }
    const target = c.lifted ? 1 : 0;
    if (immediate || reducedMotion) {
      liftAnims.delete(cupId);
      c.liftT = target;
      updateCupBodyVisual(c);
      renderImmediate();
      return;
    }
    liftAnims.set(cupId, {
      from: c.liftT,
      to: target,
      start: performance.now(),
      dur: c.lifted ? 290 : 230
    });
    requestRender();
  }

  function setCupBallVisible(cupId, visible, found = false) {
    const c = cups[cupId];
    if (!c) return;
    c.ball.root.visible = Boolean(visible);
    c.found = Boolean(found);
    renderImmediate();
  }

  function playCupSquish(cupId) {
    if (reducedMotion || !cups[cupId]) return;
    squishAnims.set(cupId, { start: performance.now(), dur: 150 });
    requestRender();
  }

  function resetAllCupsState(order = null) {
    swapAnims.forEach((s) => s.resolve?.());
    swapAnims = [];
    orbitAnims.forEach((o) => o.resolve?.());
    orbitAnims = [];
    liftAnims.clear();
    hoverAnims.clear();
    squishAnims.clear();
    hoveredCupId = null;

    if (Array.isArray(order) && order.length === cupCount) {
      currentOrder = order.slice();
    } else {
      currentOrder = Array.from({ length: cupCount }, (_, i) => i);
    }

    cups.forEach((c) => {
      const slot = Math.max(0, currentOrder.indexOf(c.id));
      const pos = slotPositions[slot] || { x: 0, z: 0 };
      c.root.position.set(pos.x, baseSurfaceY, pos.z);
      c.root.rotation.set(0, 0, 0);
      c.bodyGroup.scale.set(1, 1, 1);
      c.lifted = false;
      c.found = false;
      c.liftT = 0;
      c.hoverT = 0;
      c.ball.root.visible = false;
      updateCupBodyVisual(c);
    });
    renderImmediate();
  }

  function syncCupOrderImmediate(order) {
    if (!Array.isArray(order) || order.length !== cupCount) return;
    currentOrder = order.slice();
    cups.forEach((c) => {
      const slot = Math.max(0, currentOrder.indexOf(c.id));
      const pos = slotPositions[slot] || { x: 0, z: 0 };
      c.root.position.set(pos.x, baseSurfaceY, pos.z);
      c.root.rotation.z = 0;
    });
    renderImmediate();
  }

  function animateSwap(cupIdA, cupIdB, slotA, slotB, durationMs, { hop = false, arcDir = 1 } = {}) {
    const nodeA = cups[cupIdA];
    const nodeB = cups[cupIdB];
    if (!nodeA || !nodeB) return Promise.resolve();

    const posA = slotPositions[slotA] || { x: 0, z: 0 };
    const posB = slotPositions[slotB] || { x: 0, z: 0 };
    const fromXA = posA.x;
    const fromZA = posA.z;
    const toXA = posB.x;
    const toZA = posB.z;
    const fromXB = posB.x;
    const fromZB = posB.z;
    const toXB = posA.x;
    const toZB = posA.z;

    currentOrder[slotA] = cupIdB;
    currentOrder[slotB] = cupIdA;

    if (reducedMotion || durationMs <= 40) {
      nodeA.root.position.set(toXA, baseSurfaceY, toZA);
      nodeB.root.position.set(toXB, baseSurfaceY, toZB);
      renderImmediate();
      return Promise.resolve();
    }

    const dx = toXA - fromXA;
    const dz = toZA - fromZA;
    const spanDist = Math.hypot(dx, dz) || 1;
    // Perpendicular offset vector keeps opposing arcs from clipping!
    const perpX = (-dz / spanDist) * (arcDir || 1);
    const perpZ = (dx / spanDist) * (arcDir || 1);
    const isGrid = formation === '2x2' || formation === '2x3' || formation === '3x3';
    const arcSpread = isGrid
      ? Math.min(0.95, 0.52 + spanDist * 0.08)
      : Math.min(1.48, Math.max(0.96, 0.88 + spanDist * 0.08));
    // On multi-axis formations, hop one cup softly when crossing crowded interiors!
    const shouldHop = hop || ((isGrid || formation === 'circle') && spanDist > 2.6);
    const hopHeight = isGrid || formation === 'circle' ? 1.12 : 0.42;

    return new Promise((resolve) => {
      swapAnims.push({
        cupIdA,
        cupIdB,
        fromXA,
        fromZA,
        toXA,
        toZA,
        fromXB,
        fromZB,
        toXB,
        toZB,
        perpX,
        perpZ,
        arcSpread,
        hop: shouldHop,
        hopHeight,
        start: performance.now(),
        dur: durationMs,
        resolve
      });
      requestRender();
    });
  }

  function animateOrbitRotate(steps, durationMs) {
    const n = currentOrder.length;
    if (n < 3 || (formation !== 'circle' && formation !== 'triangle')) return Promise.resolve();

    const stepDir = steps >= 0 ? 1 : -1;
    const absSteps = Math.max(1, Math.min(n - 1, Math.abs(steps)));
    const nextOrder = new Array(n);
    const items = [];

    for (let slot = 0; slot < n; slot++) {
      const cupId = currentOrder[slot];
      const toSlot = (slot + stepDir * absSteps + n * 4) % n;
      nextOrder[toSlot] = cupId;

      const p0 = slotPositions[slot];
      const p1 = slotPositions[toSlot];
      const startAngle = Math.atan2(p0.z, p0.x);
      let endAngle = Math.atan2(p1.z, p1.x);
      // Ensure shortest/consistent signed rotation direction
      if (stepDir > 0) {
        while (endAngle <= startAngle) endAngle += Math.PI * 2;
      } else {
        while (endAngle >= startAngle) endAngle -= Math.PI * 2;
      }
      const r0 = Math.hypot(p0.x, p0.z);
      const r1 = Math.hypot(p1.x, p1.z);
      items.push({ cupId, toSlot, startAngle, deltaAngle: endAngle - startAngle, r0, r1 });
    }

    currentOrder = nextOrder;

    if (reducedMotion || durationMs <= 40) {
      items.forEach((it) => {
        const dest = slotPositions[it.toSlot] || { x: 0, z: 0 };
        cups[it.cupId]?.root.position.set(dest.x, baseSurfaceY, dest.z);
      });
      renderImmediate();
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      orbitAnims.push({
        items,
        start: performance.now(),
        dur: durationMs,
        resolve
      });
      requestRender();
    });
  }

  function setCameraPreset(presetKey, { glide = true } = {}) {
    const key = CAMERA_PRESETS[presetKey] ? presetKey : 'front';
    cameraPresetKey = key;
    const preset = CAMERA_PRESETS[key];
    const targetPitch = getEffectivePresetPitch(key);
    if (!glide || reducedMotion) {
      camGlide = null;
      yaw = preset.yaw;
      pitch = targetPitch;
      renderImmediate();
      return;
    }
    camGlide = {
      fromYaw: yaw,
      fromPitch: pitch,
      toYaw: preset.yaw,
      toPitch: targetPitch,
      start: performance.now(),
      dur: 340
    };
    requestRender();
  }

  function resetCamera(glide = true) {
    setCameraPreset(cameraPresetKey, { glide });
  }

  function pickCupFromEvent(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    if (hits.length === 0) return null;
    const id = hits[0].object?.userData?.cupId;
    return typeof id === 'number' ? id : null;
  }

  function setHoveredCup(nextId) {
    if (nextId === hoveredCupId) return;
    if (hoveredCupId !== null && cups[hoveredCupId] && !cups[hoveredCupId].lifted) {
      const prev = cups[hoveredCupId];
      hoverAnims.set(hoveredCupId, { from: prev.hoverT, to: 0, start: performance.now(), dur: 140 });
      requestRender();
    }
    hoveredCupId = nextId;
    if (nextId !== null && cups[nextId] && !cups[nextId].lifted) {
      const cur = cups[nextId];
      hoverAnims.set(nextId, { from: cur.hoverT, to: 1, start: performance.now(), dur: 140 });
      if (typeof onCupHover === 'function') onCupHover(nextId);
      requestRender();
    }
    renderer.domElement.style.cursor = nextId !== null ? 'pointer' : (isDragging ? 'grabbing' : 'grab');
  }

  function clearHover() {
    if (hoveredCupId !== null) setHoveredCup(null);
  }

  // Pointer handlers (cleanly distinguish click vs clamped orbit drag)
  const domEl = renderer.domElement;
  domEl.style.cursor = 'grab';

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    pointerDown = true;
    isDragging = false;
    downX = lastX = e.clientX;
    lastY = e.clientY;
    downY = e.clientY;
  };

  const onPointerMove = (e) => {
    if (pointerDown) {
      const totalDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (!isDragging && totalDist >= DRAG_THRESHOLD_PX) {
        isDragging = true;
        camGlide = null;
        clearHover();
        domEl.style.cursor = 'grabbing';
        try { domEl.setPointerCapture(e.pointerId); } catch {}
      }
      if (isDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        yaw = Math.max(MIN_YAW, Math.min(MAX_YAW, yaw - dx * 0.0065));
        pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, pitch + dy * 0.0055));
        renderImmediate();
        return;
      }
    }

    if (isInteractive()) {
      const hitId = pickCupFromEvent(e);
      if (hitId !== null && cups[hitId] && !cups[hitId].lifted) {
        setHoveredCup(hitId);
        return;
      }
    }
    setHoveredCup(null);
  };

  const onPointerUp = (e) => {
    const wasDragging = isDragging;
    pointerDown = false;
    isDragging = false;
    domEl.style.cursor = hoveredCupId !== null ? 'pointer' : 'grab';

    if (!wasDragging && isInteractive()) {
      const hitId = pickCupFromEvent(e);
      if (hitId !== null && typeof onCupPick === 'function') {
        onCupPick(hitId);
      }
    }
  };

  const onPointerLeave = () => {
    if (!isDragging) clearHover();
  };

  const onDblClick = () => {
    resetCamera(true);
  };

  const handleContextLost = (e) => {
    e.preventDefault();
    contextLost = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (typeof onContextLost === 'function') onContextLost();
  };

  const handleContextRestored = () => {
    contextLost = false;
    renderImmediate();
    if (typeof onContextRestored === 'function') onContextRestored();
  };

  domEl.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  domEl.addEventListener('pointerleave', onPointerLeave);
  domEl.addEventListener('dblclick', onDblClick);
  domEl.addEventListener('webglcontextlost', handleContextLost);
  domEl.addEventListener('webglcontextrestored', handleContextRestored);

  function resize() {
    if (disposed) return;
    const w = Math.max(1, mountEl.clientWidth || 1);
    const h = Math.max(1, mountEl.clientHeight || 1);
    renderer.setSize(w, h, true);
    camera.aspect = w / h;
    renderImmediate();
  }

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  if (ro) ro.observe(mountEl);

  // Initial mount
  env.setScene(sceneIndex);
  env.setMood(isDarkMood);
  updateLighting();
  rebuildCups(cupCount, cupStyleIndex, ballColorIndex);
  resize();

  function getCupScreenBounds() {
    const rect = mountEl.getBoundingClientRect();
    return cups.map((c) => {
      projVec.set(
        c.root.position.x,
        c.root.position.y + (c.bodyGroup.position.y + c.height * 0.5) * TABLE_METRICS.cupScale,
        c.root.position.z
      );
      projVec.project(camera);
      return {
        id: c.id,
        x: rect.left + (projVec.x * 0.5 + 0.5) * rect.width,
        y: rect.top + (-projVec.y * 0.5 + 0.5) * rect.height,
        worldX: c.root.position.x,
        worldZ: c.root.position.z,
        lifted: c.lifted
      };
    });
  }

  function getTelemetry() {
    return {
      renderFrameCount,
      isAnimating: hasActiveAnimations(),
      yaw,
      pitch,
      cameraPreset: cameraPresetKey,
      formation,
      cupCount,
      cupStyleIndex,
      sceneIndex,
      currentOrder: currentOrder.slice()
    };
  }

  function dispose() {
    disposed = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (ro) ro.disconnect();
    domEl.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    domEl.removeEventListener('pointerleave', onPointerLeave);
    domEl.removeEventListener('dblclick', onDblClick);
    domEl.removeEventListener('webglcontextlost', handleContextLost);
    domEl.removeEventListener('webglcontextrestored', handleContextRestored);

    clearCups();
    env.dispose();
    texLib.dispose();
    kit.disposeKit();
    renderer.dispose();
  }

  return {
    rebuildCups,
    setScene,
    setMood,
    setBallColor,
    setCupLift,
    setCupBallVisible,
    playCupSquish,
    resetAllCupsState,
    syncCupOrderImmediate,
    animateSwap,
    animateOrbitRotate,
    setCameraPreset,
    resetCamera,
    clearHover,
    resize,
    renderImmediate,
    getCupScreenBounds,
    getTelemetry,
    getCupStates: () => cups.map((c) => ({
      id: c.id,
      slot: currentOrder.indexOf(c.id),
      lifted: c.lifted,
      found: c.found,
      ballVisible: c.ball.root.visible
    })),
    dispose
  };
}
