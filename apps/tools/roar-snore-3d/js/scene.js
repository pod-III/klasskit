/**
 * Voice Meter 3D — Three.js Scene Controller
 * Manages WebGLRenderer, lighting, responsive camera framing, horizontal drag orbit,
 * graceful WebGL/context-loss fallbacks, beast lifecycle, and clean disposal.
 */
import * as THREE from 'three';
import { createToonKit } from './toon.js';
import { createBeast } from './beasts/index.js';
import { createBoss } from './bosses/index.js';

const MIN_YAW = -1.3;
const MAX_YAW = 1.3;

export function createSceneController(mountEl, { onError, onContextLost, onContextRestored } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
  } catch (err) {
    if (typeof onError === 'function') onError(err);
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.domElement.setAttribute('aria-label', 'Interactive 3D beast stage — drag horizontally to rotate');
  mountEl.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);

  // Soft studio-cavern lighting matching the chunky toon prototype
  scene.add(new THREE.HemisphereLight(0xffffff, 0x4338ca, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-3, 5, 5);
  scene.add(sun);

  const world = new THREE.Group();
  scene.add(world);

  const kit = createToonKit();
  let activeActor = null;
  let activeKey = null;
  let cameraMode = 'beast';
  let contextLost = false;

  // Horizontal orbit drag (clamped so the underside of the cavern dais never exposes)
  let dragX = null;
  let targetYaw = 0;
  let currentYaw = 0;
  let punchAmount = 0;

  const dom = renderer.domElement;

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragX = e.clientX;
    dom.classList.add('is-dragging');
    try {
      dom.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer events without capture
    }
  };

  const onPointerMove = (e) => {
    if (dragX === null) return;
    const dx = e.clientX - dragX;
    dragX = e.clientX;
    targetYaw = Math.max(MIN_YAW, Math.min(MAX_YAW, targetYaw + dx * 0.008));
  };

  const endDrag = () => {
    dragX = null;
    dom.classList.remove('is-dragging');
  };

  const onDblClick = () => {
    resetView();
  };

  const handleContextLost = (e) => {
    e.preventDefault();
    contextLost = true;
    if (typeof onContextLost === 'function') onContextLost();
  };

  const handleContextRestored = () => {
    contextLost = false;
    if (typeof onContextRestored === 'function') onContextRestored();
  };

  dom.addEventListener('pointerdown', onPointerDown);
  dom.addEventListener('pointermove', onPointerMove);
  dom.addEventListener('pointerup', endDrag);
  dom.addEventListener('pointercancel', endDrag);
  dom.addEventListener('dblclick', onDblClick);
  dom.addEventListener('webglcontextlost', handleContextLost);
  dom.addEventListener('webglcontextrestored', handleContextRestored);

  function applyCamera() {
    const w = Math.max(1, mountEl.clientWidth || 1);
    const h = Math.max(1, mountEl.clientHeight || 1);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (cameraMode === 'boss') {
      const dist = Math.max(14.8, 16.6 / camera.aspect);
      camera.position.set(0, 3.3, dist);
      camera.lookAt(0, 2.15, 0);
    } else {
      const dist = Math.max(12.6, 14.5 / camera.aspect);
      camera.position.set(0, 3.05, dist);
      camera.lookAt(0, 1.72, 0);
    }
    camera.updateProjectionMatrix();
  }

  function resize() {
    applyCamera();
  }

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => resize()) : null;
  if (ro) ro.observe(mountEl);
  resize();

  function unmountActive() {
    if (!activeActor) return;
    world.remove(activeActor.root);
    activeActor.dispose();
    activeActor = null;
    activeKey = null;
  }

  function mountBeast(key = 'dragon') {
    const nextKey = `beast:${key}`;
    if (cameraMode !== 'beast') {
      cameraMode = 'beast';
      applyCamera();
    }
    if (activeActor && activeKey === nextKey) return activeActor;
    unmountActive();
    activeActor = createBeast(key, kit);
    activeKey = nextKey;
    world.add(activeActor.root);
    return activeActor;
  }

  function mountBoss(archetype = 'slime', variant = 0) {
    const safeVariant = variant === 1 ? 1 : 0;
    const nextKey = `boss:${archetype}:${safeVariant}`;
    if (cameraMode !== 'boss') {
      cameraMode = 'boss';
      applyCamera();
    }
    if (activeActor && activeKey === nextKey) return activeActor;
    unmountActive();
    activeActor = createBoss(archetype, safeVariant, kit);
    activeKey = nextKey;
    world.add(activeActor.root);
    return activeActor;
  }

  function resetView() {
    targetYaw = 0;
  }

  function setYaw(yaw) {
    const clamped = Math.max(MIN_YAW, Math.min(MAX_YAW, Number(yaw) || 0));
    targetYaw = clamped;
    currentYaw = clamped;
    world.rotation.y = clamped;
  }

  function getYaw() {
    return world.rotation.y;
  }

  function getTargetYaw() {
    return targetYaw;
  }

  function triggerPunch(strength = 0.7) {
    punchAmount = Math.max(punchAmount, Math.min(1.2, Number(strength) || 0.7));
  }

  function render(frameState) {
    if (contextLost) return;
    const dt = frameState.dt || 0;
    const damp = 1 - Math.exp(-9 * Math.max(0.001, dt));
    currentYaw += (targetYaw - currentYaw) * damp;
    world.rotation.y = currentYaw;

    // Subtle camera hit-shake / micro-punch on phase breaks and K.O.
    if (punchAmount > 0.005) {
      punchAmount = Math.max(0, punchAmount - dt * 3.2);
      const scale = frameState.reducedMotion ? 0.2 : 1;
      const t = frameState.elapsed || 0;
      world.position.set(
        Math.sin(t * 58) * 0.18 * punchAmount * scale,
        Math.cos(t * 47) * 0.11 * punchAmount * scale,
        0
      );
    } else if (world.position.x !== 0 || world.position.y !== 0) {
      world.position.set(0, 0, 0);
    }

    if (activeActor) {
      activeActor.update(frameState);
    }
    renderer.render(scene, camera);
  }

  function dispose() {
    if (ro) ro.disconnect();
    dom.removeEventListener('pointerdown', onPointerDown);
    dom.removeEventListener('pointermove', onPointerMove);
    dom.removeEventListener('pointerup', endDrag);
    dom.removeEventListener('pointercancel', endDrag);
    dom.removeEventListener('dblclick', onDblClick);
    dom.removeEventListener('webglcontextlost', handleContextLost);
    dom.removeEventListener('webglcontextrestored', handleContextRestored);

    unmountActive();
    kit.disposeKit();
    renderer.dispose();
  }

  return {
    mountBeast,
    mountBoss,
    render,
    resize,
    resetView,
    setYaw,
    getYaw,
    getTargetYaw,
    triggerPunch,
    dispose
  };
}
