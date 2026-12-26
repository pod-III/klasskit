/**
 * Story Dice 3D — Demand-Driven Three.js Scene Controller
 * Features:
 *   - 0% idle GPU usage (renders strictly on user interaction or active roll animation)
 *   - Bit-for-bit identical idle screenshots
 *   - Smooth parabolic tumble-and-bounce roll physics with guaranteed upright face landing
 *   - Raycast picking to click-to-lock/unlock individual dice on the tray
 *   - Projected floating 3D padlock badges for locked dice
 *   - Clamped orbit drag, subtle zoom wheel, and smooth camera preset glides
 *   - Responsive auto-framing for 1, 3, 5, 6, and 9 dice inside the 3D rolling tray
 */
import * as THREE from 'three';
import { CAMERA_PRESETS, DIE_STYLES } from './config.js';
import { createVectorKit } from './shader.js';
import { createStoryDie, DIE_SIZE } from './dice-mesh.js';
import { createSceneEnvironment } from './scenes.js';

const MIN_YAW = -0.78;
const MAX_YAW = 0.78;
const MIN_PITCH = 0.34;
const MAX_PITCH = 1.46;
const MIN_ZOOM = 0.72;
const MAX_ZOOM = 1.42;
const DRAG_THRESHOLD_PX = 6;

const HALF_DIE = DIE_SIZE / 2;

// Exact local normal and local "top of icon" vector for each of the 6 face plates
const FACE_BASES = [
  { n: new THREE.Vector3(1, 0, 0),  u: new THREE.Vector3(0, 1, 0) },   // 0: +X right
  { n: new THREE.Vector3(-1, 0, 0), u: new THREE.Vector3(0, 1, 0) },   // 1: -X left
  { n: new THREE.Vector3(0, 1, 0),  u: new THREE.Vector3(0, 0, -1) },  // 2: +Y top
  { n: new THREE.Vector3(0, -1, 0), u: new THREE.Vector3(0, 0, 1) },   // 3: -Y bottom
  { n: new THREE.Vector3(0, 0, 1),  u: new THREE.Vector3(0, 1, 0) },   // 4: +Z front
  { n: new THREE.Vector3(0, 0, -1), u: new THREE.Vector3(0, 1, 0) }    // 5: -Z back
];

function computeUprightFaceQuat(faceIdx) {
  const { n, u } = FACE_BASES[faceIdx] || FACE_BASES[2];
  // Local right = up x normal
  const localR = new THREE.Vector3().crossVectors(u, n).normalize();
  const localMat = new THREE.Matrix4().makeBasis(localR, u, n);

  // Desired world orientation: face normal -> +Y (up to sky), face top -> -Z (away from viewer = upright!)
  const wN = new THREE.Vector3(0, 1, 0);
  const wU = new THREE.Vector3(0, 0, -1);
  const wR = new THREE.Vector3().crossVectors(wU, wN).normalize(); // (+1, 0, 0)
  const worldMat = new THREE.Matrix4().makeBasis(wR, wU, wN);

  // Q maps localBasis -> worldBasis => worldMat * inverse(localMat)
  const rotMat = worldMat.multiply(localMat.clone().invert());
  return new THREE.Quaternion().setFromRotationMatrix(rotMat);
}

const UPRIGHT_QUATS = [0, 1, 2, 3, 4, 5].map(computeUprightFaceQuat);

// Layout coordinates cleanly centered inside the 9.2 x 6.2 felt rolling tray
function getSlotLayout(count) {
  if (count === 1) {
    return [{ x: 0, z: 0, scale: 1.32, yaw: -0.06 }];
  }
  if (count === 3) {
    return [
      { x: -2.45, z: 0.22, scale: 1.06, yaw: -0.07 },
      { x: 0.0,   z: 0.08, scale: 1.06, yaw: 0.04 },
      { x: 2.45,  z: 0.22, scale: 1.06, yaw: 0.08 }
    ];
  }
  if (count === 5) {
    return [
      { x: -2.55, z: -1.12, scale: 0.96, yaw: -0.07 },
      { x: 0.0,   z: -1.18, scale: 0.96, yaw: 0.04 },
      { x: 2.55,  z: -1.10, scale: 0.96, yaw: 0.08 },
      { x: -1.30, z: 1.15,  scale: 0.96, yaw: 0.06 },
      { x: 1.30,  z: 1.15,  scale: 0.96, yaw: -0.05 }
    ];
  }
  if (count === 6) {
    return [
      { x: -2.55, z: -1.18, scale: 0.95, yaw: -0.06 },
      { x: 0.0,   z: -1.18, scale: 0.95, yaw: 0.03 },
      { x: 2.55,  z: -1.18, scale: 0.95, yaw: 0.07 },
      { x: -2.55, z: 1.18,  scale: 0.95, yaw: 0.05 },
      { x: 0.0,   z: 1.18,  scale: 0.95, yaw: -0.04 },
      { x: 2.55,  z: 1.18,  scale: 0.95, yaw: 0.08 }
    ];
  }
  // 9 dice (classic 3x3 Rory's Story Cubes grid)
  const out = [];
  const xs = [-2.55, 0, 2.55];
  const zs = [-1.85, 0, 1.85];
  zs.forEach((z, r) => {
    xs.forEach((x, c) => {
      out.push({ x, z, scale: 0.86, yaw: ((r * 3 + c) % 2 === 0 ? -0.04 : 0.05) });
    });
  });
  return out;
}

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function createSceneController(mountEl, options = {}) {
  const {
    onError,
    onDieClick,
    onDieHover,
    onBounce,
    onRollComplete,
    onBadgesUpdate,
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
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = false;
  renderer.domElement.setAttribute('aria-label', 'Interactive 3D Story Dice tabletop');
  mountEl.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.2, 80);

  const kit = createVectorKit();
  const env = createSceneEnvironment(scene, kit);

  const diceGroup = new THREE.Group();
  diceGroup.name = 'dice-layer';
  scene.add(diceGroup);

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const projVec = new THREE.Vector3();

  let trayFloorY = 0.03;
  let activeSceneId = 'desk';
  let activeStyleId = 'ivory';
  let isDarkMood = false;
  let showLabels = true;
  let cameraPresetKey = 'tabletop';
  let hoveredIndex = -1;
  let dice = []; // [{ index, mesh, slot, currentFace, locked, anim, category, items }]
  let hitMeshes = [];

  // Camera orbit state
  let yaw = CAMERA_PRESETS.tabletop.yaw;
  let pitch = CAMERA_PRESETS.tabletop.pitch;
  let zoom = 1.0;
  let baseDist = 13.8;
  let targetY = CAMERA_PRESETS.tabletop.targetY;
  let camGlide = null;

  // Animation loop management (demand-driven!)
  let rafId = null;
  let rollActive = false;
  let rollFinalizeTimer = null;

  // Pointer drag detection
  let dragging = false;
  let pointerMoved = false;
  let downX = 0;
  let downY = 0;
  let startYaw = 0;
  let startPitch = 0;

  function getActiveStyle() {
    return DIE_STYLES.find((s) => s.id === activeStyleId) || DIE_STYLES[0];
  }

  function updateCameraTransform() {
    const preset = CAMERA_PRESETS[cameraPresetKey] || CAMERA_PRESETS.tabletop;
    const dist = baseDist * (preset.distScale || 1.0) * zoom;
    const cosP = Math.cos(pitch);
    camera.position.set(
      Math.sin(yaw) * cosP * dist,
      targetY + Math.sin(pitch) * dist,
      Math.cos(yaw) * cosP * dist
    );
    camera.lookAt(0, targetY, 0.15);
  }

  function updateBadgePositions() {
    if (typeof onBadgesUpdate !== 'function') return;
    const w = mountEl.clientWidth || 1;
    const h = mountEl.clientHeight || 1;
    const badges = dice.map((d) => {
      const topY = d.mesh.root.position.y + d.mesh.bodyGroup.position.y + HALF_DIE * d.slot.scale + 0.34;
      projVec.set(d.mesh.root.position.x, topY, d.mesh.root.position.z);
      projVec.project(camera);
      const sx = (projVec.x * 0.5 + 0.5) * w;
      const sy = (-projVec.y * 0.5 + 0.5) * h;
      return {
        index: d.index,
        x: sx,
        y: sy,
        locked: d.locked,
        visible: projVec.z < 1
      };
    });
    onBadgesUpdate(badges);
  }

  function renderFrame() {
    updateCameraTransform();
    renderer.render(scene, camera);
    updateBadgePositions();
  }

  function handleResize() {
    const w = Math.max(1, mountEl.clientWidth);
    const h = Math.max(1, mountEl.clientHeight);
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = `${w}px`;
    renderer.domElement.style.height = `${h}px`;
    camera.aspect = w / h;
    // Dynamically frame the tray nicely on narrow mobile or wide 1366x768 projector screens
    const aspectFit = w / h < 1.25 ? 1.30 : (w / h < 1.55 ? 1.14 : 1.04);
    baseDist = 14.6 * aspectFit;
    camera.updateProjectionMatrix();
    renderFrame();
  }

  function tick(now) {
    rafId = null;
    let needsMore = false;

    // 1. Camera glide
    if (camGlide) {
      const t = Math.min(1, (now - camGlide.start) / camGlide.dur);
      const e = easeInOutCubic(t);
      yaw = camGlide.fromYaw + (camGlide.toYaw - camGlide.fromYaw) * e;
      pitch = camGlide.fromPitch + (camGlide.toPitch - camGlide.fromPitch) * e;
      targetY = camGlide.fromTargetY + (camGlide.toTargetY - camGlide.fromTargetY) * e;
      zoom = camGlide.fromZoom + (camGlide.toZoom - camGlide.fromZoom) * e;
      if (t >= 1) camGlide = null;
      else needsMore = true;
    }

    // 2. Active die roll animations
    let anyRolling = false;
    for (const d of dice) {
      if (!d.anim) continue;
      const elapsed = now - d.anim.start;
      if (elapsed < 0) {
        anyRolling = true;
        needsMore = true;
        continue;
      }
      const t = Math.min(1, elapsed / d.anim.dur);
      const s = d.slot.scale;
      const restY = trayFloorY + HALF_DIE * s;

      // Parabolic jump + crisp two-bounce settle curve
      let arcY = 0;
      if (t < 0.62) {
        const u = t / 0.62;
        arcY = Math.sin(u * Math.PI) * d.anim.peakH;
      } else if (t < 0.84) {
        const u = (t - 0.62) / 0.22;
        if (!d.anim.bounced1) {
          d.anim.bounced1 = true;
          onBounce?.(0.85);
        }
        arcY = Math.sin(u * Math.PI) * (d.anim.peakH * 0.28);
      } else if (t < 0.96) {
        const u = (t - 0.84) / 0.12;
        if (!d.anim.bounced2) {
          d.anim.bounced2 = true;
          onBounce?.(0.4);
        }
        arcY = Math.sin(u * Math.PI) * (d.anim.peakH * 0.09);
      } else {
        arcY = 0;
      }

      // Lateral scatter slide that converges cleanly to its tray slot
      const settleX = easeOutCubic(Math.min(1, t / 0.92));
      const rx = d.anim.fromX + (d.slot.x - d.anim.fromX) * settleX;
      const rz = d.anim.fromZ + (d.slot.z - d.anim.fromZ) * settleX;
      d.mesh.root.position.set(rx, 0, rz);
      d.mesh.bodyGroup.position.y = restY + arcY;

      // Contact shadow scales & fades realistically with height
      const heightRatio = Math.min(1, arcY / Math.max(0.5, d.anim.peakH));
      d.mesh.shadowMesh.scale.setScalar(DIE_SIZE * 1.38 * s * (1 + heightRatio * 0.32));
      d.mesh.shadowMesh.material.opacity = 0.56 * (1 - heightRatio * 0.58);

      // Tumble rotation -> smooth slerp into exact upright final face quaternion!
      if (t < 0.66) {
        const spin = elapsed * 0.001;
        const eul = new THREE.Euler(
          d.anim.spinX * spin,
          d.anim.spinY * spin,
          d.anim.spinZ * spin,
          'XYZ'
        );
        d.mesh.bodyGroup.quaternion.setFromEuler(eul).premultiply(d.anim.startQuat);
      } else {
        if (!d.anim.blendStartQuat) {
          d.anim.blendStartQuat = d.mesh.bodyGroup.quaternion.clone();
        }
        const u = easeOutCubic((t - 0.66) / 0.34);
        d.mesh.bodyGroup.quaternion.slerpQuaternions(d.anim.blendStartQuat, d.anim.targetQuat, u);
      }

      if (t >= 1) {
        // Snap cleanly to rest pose
        d.mesh.root.position.set(d.slot.x, 0, d.slot.z);
        d.mesh.bodyGroup.position.y = restY;
        d.mesh.bodyGroup.quaternion.copy(d.anim.targetQuat);
        d.mesh.shadowMesh.scale.setScalar(DIE_SIZE * 1.38 * s);
        d.mesh.shadowMesh.material.opacity = 0.56;
        d.anim = null;
      } else {
        anyRolling = true;
        needsMore = true;
      }
    }

    renderFrame();

    if (rollActive && !anyRolling) {
      rollActive = false;
      onRollComplete?.();
    }

    if (needsMore) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function requestRender() {
    if (!rafId) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function applyStaticPose(d) {
    const s = d.slot.scale;
    const restY = trayFloorY + HALF_DIE * s;
    d.mesh.root.position.set(d.slot.x, 0, d.slot.z);
    d.mesh.bodyGroup.scale.setScalar(s);
    d.mesh.bodyGroup.position.y = restY + (hoveredIndex === d.index && !rollActive ? 0.14 : 0);
    d.mesh.shadowMesh.scale.setScalar(DIE_SIZE * 1.38 * s);
    d.mesh.shadowMesh.material.opacity = 0.56;
    const q = UPRIGHT_QUATS[d.currentFace].clone();
    const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), d.slot.yaw);
    d.mesh.bodyGroup.quaternion.copy(yawQ.multiply(q));
    d.mesh.setIndicator({ locked: d.locked, hovered: hoveredIndex === d.index });
  }

  function setScene(sceneId, dark = isDarkMood) {
    activeSceneId = sceneId || activeSceneId;
    isDarkMood = Boolean(dark);
    kit.setMood(isDarkMood);
    const info = env.build(activeSceneId, isDarkMood);
    trayFloorY = info.floorY;
    dice.forEach((d) => {
      if (!d.anim) applyStaticPose(d);
    });
    renderFrame();
  }

  function buildDiceSet(descriptors, opts = {}) {
    const { labels = showLabels, styleId = activeStyleId } = opts;
    showLabels = labels;
    activeStyleId = styleId;
    const style = getActiveStyle();

    // Dispose previous dice
    dice.forEach((d) => {
      diceGroup.remove(d.mesh.root);
      d.mesh.dispose();
    });
    dice = [];
    hitMeshes = [];
    hoveredIndex = -1;

    const slots = getSlotLayout(descriptors.length);
    descriptors.forEach((desc, i) => {
      const slot = slots[i];
      const mesh = createStoryDie({
        index: i,
        category: desc.category,
        style,
        items: desc.items,
        showLabels,
        kit
      });
      diceGroup.add(mesh.root);
      hitMeshes.push(mesh.hitMesh);
      const entry = {
        index: i,
        mesh,
        slot,
        currentFace: typeof desc.faceIndex === 'number' ? desc.faceIndex : 2,
        locked: Boolean(desc.locked),
        category: desc.category,
        items: desc.items,
        anim: null
      };
      dice.push(entry);
      applyStaticPose(entry);
    });

    renderFrame();
  }

  function updateDieAppearance({ styleId = activeStyleId, labels = showLabels } = {}) {
    activeStyleId = styleId;
    showLabels = labels;
    const style = getActiveStyle();
    dice.forEach((d) => {
      d.mesh.updateStyle(style, d.category, d.items, { showLabels });
    });
    renderFrame();
  }

  function setDieLocked(index, locked) {
    const d = dice[index];
    if (!d) return;
    d.locked = Boolean(locked);
    d.mesh.setIndicator({ locked: d.locked, hovered: hoveredIndex === index });
    renderFrame();
  }

  function rollDice(targets) {
    // targets: [{ index, faceIndex, newItem }]
    if (!targets || !targets.length) return;
    const style = getActiveStyle();
    const now = performance.now();
    let anyAnimated = false;

    targets.forEach((tgt, order) => {
      const d = dice[tgt.index];
      if (!d) return;

      // Update the target face texture cleanly before landing
      if (tgt.newItem) {
        d.items[tgt.faceIndex] = tgt.newItem;
        d.mesh.setFaceItem(tgt.faceIndex, tgt.newItem, d.category, style, { showLabels });
      }
      d.currentFace = tgt.faceIndex;

      const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), d.slot.yaw);
      const targetQuat = yawQ.clone().multiply(UPRIGHT_QUATS[tgt.faceIndex]);

      if (reducedMotion) {
        d.anim = null;
        applyStaticPose(d);
        return;
      }

      anyAnimated = true;
      const offsetX = (Math.random() - 0.5) * 1.4;
      const offsetZ = (Math.random() - 0.5) * 0.9;
      d.anim = {
        start: now + order * 65,
        dur: 980 + Math.random() * 240,
        peakH: 2.35 + Math.random() * 0.95,
        fromX: Math.max(-3.6, Math.min(3.6, d.slot.x + offsetX)),
        fromZ: Math.max(-2.1, Math.min(2.1, d.slot.z + offsetZ)),
        startQuat: d.mesh.bodyGroup.quaternion.clone(),
        blendStartQuat: null,
        targetQuat,
        spinX: (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 5),
        spinY: (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 5),
        spinZ: (Math.random() > 0.5 ? 1 : -1) * (9 + Math.random() * 5),
        bounced1: false,
        bounced2: false
      };
    });

    if (anyAnimated) {
      rollActive = true;
      requestRender();
    } else {
      onRollComplete?.();
    }
  }

  function landInstant(faceItems) {
    // faceItems: [{ index, faceIndex, item, category }]
    const style = getActiveStyle();
    faceItems.forEach((f) => {
      const d = dice[f.index];
      if (!d) return;
      if (f.category) d.category = f.category;
      if (f.item) {
        d.items[f.faceIndex] = f.item;
        d.mesh.setFaceItem(f.faceIndex, f.item, d.category, style, { showLabels });
      }
      d.currentFace = f.faceIndex;
      d.anim = null;
      applyStaticPose(d);
    });
    rollActive = false;
    renderFrame();
  }

  function setCameraPreset(presetKey, instant = false) {
    const preset = CAMERA_PRESETS[presetKey] || CAMERA_PRESETS.tabletop;
    cameraPresetKey = preset.id;
    if (instant || reducedMotion) {
      camGlide = null;
      yaw = preset.yaw;
      pitch = preset.pitch;
      targetY = preset.targetY;
      zoom = 1.0;
      renderFrame();
      return;
    }
    camGlide = {
      fromYaw: yaw,
      fromPitch: pitch,
      fromTargetY: targetY,
      fromZoom: zoom,
      toYaw: preset.yaw,
      toPitch: preset.pitch,
      toTargetY: preset.targetY,
      toZoom: 1.0,
      start: performance.now(),
      dur: 420
    };
    requestRender();
  }

  function pickDieAt(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    if (hits.length > 0) {
      return hits[0].object.userData.dieIndex;
    }
    return -1;
  }

  function onPointerDown(e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragging = true;
    pointerMoved = false;
    downX = e.clientX;
    downY = e.clientY;
    startYaw = yaw;
    startPitch = pitch;
    camGlide = null;
    renderer.domElement.setPointerCapture?.(e.pointerId);
  }

  function onPointerMove(e) {
    if (dragging) {
      const dx = e.clientX - downX;
      const dy = e.clientY - downY;
      if (Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
        pointerMoved = true;
      }
      if (pointerMoved) {
        yaw = Math.max(MIN_YAW, Math.min(MAX_YAW, startYaw - dx * 0.006));
        pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, startPitch + dy * 0.0055));
        renderFrame();
      }
      return;
    }
    // Lightweight hover highlight
    if (!rollActive) {
      const hitIdx = pickDieAt(e.clientX, e.clientY);
      if (hitIdx !== hoveredIndex) {
        const prev = hoveredIndex;
        hoveredIndex = hitIdx;
        renderer.domElement.style.cursor = hitIdx >= 0 ? 'pointer' : 'grab';
        if (prev >= 0 && dice[prev]) applyStaticPose(dice[prev]);
        if (hitIdx >= 0 && dice[hitIdx]) applyStaticPose(dice[hitIdx]);
        onDieHover?.(hitIdx);
        renderFrame();
      }
    }
  }

  function onPointerUp(e) {
    if (!dragging) return;
    dragging = false;
    renderer.domElement.releasePointerCapture?.(e.pointerId);
    if (!pointerMoved && !rollActive) {
      const hitIdx = pickDieAt(e.clientX, e.clientY);
      if (hitIdx >= 0) {
        onDieClick?.(hitIdx, { shiftKey: Boolean(e.shiftKey) });
      }
    }
  }

  function onWheel(e) {
    e.preventDefault();
    camGlide = null;
    zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom + e.deltaY * 0.0007));
    renderFrame();
  }

  const ro = new ResizeObserver(handleResize);
  ro.observe(mountEl);

  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

  // Initial setup
  setScene(activeSceneId, isDarkMood);
  handleResize();

  function dispose() {
    if (rafId) cancelAnimationFrame(rafId);
    if (rollFinalizeTimer) clearTimeout(rollFinalizeTimer);
    ro.disconnect();
    renderer.domElement.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    renderer.domElement.removeEventListener('wheel', onWheel);
    dice.forEach((d) => d.mesh.dispose());
    env.dispose();
    kit.disposeKit();
    renderer.dispose();
  }

  return {
    get isRolling() { return rollActive; },
    get cameraPreset() { return cameraPresetKey; },
    get yaw() { return yaw; },
    get pitch() { return pitch; },
    get diceCount() { return dice.length; },
    get sceneId() { return activeSceneId; },
    get styleId() { return activeStyleId; },
    setScene,
    buildDiceSet,
    updateDieAppearance,
    setDieLocked,
    rollDice,
    landInstant,
    setCameraPreset,
    renderFrame,
    dispose
  };
}
