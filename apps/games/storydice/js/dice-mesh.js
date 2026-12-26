/**
 * Story Dice 3D — Sculpted Beveled 3D Story Die Builder
 * Each die combines:
 *   - RoundedBoxGeometry chamfered cube body (flat-vector stepped shading + subtle Slate-Blue contour)
 *   - 6 crisp rounded-corner face plates displaying high-DPI Lucide icon CanvasTextures
 *   - Under-die Lock / Hover ring frame rendered directly on the rolling tray
 *   - Generous invisible raycast hitbox for effortless classroom touch/mouse clicking
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createDieFaceTexture } from './icons.js';

export const DIE_SIZE = 1.56;
const HALF = DIE_SIZE / 2;
const FACE_INSET = DIE_SIZE * 0.805;
const FACE_OFFSET = HALF + 0.008;

// 6 face orientations matching FACE_NAMES: right(+X), left(-X), top(+Y), bottom(-Y), front(+Z), back(-Z)
const FACE_TRANSFORMS = [
  { pos: [FACE_OFFSET, 0, 0],  rot: [0, Math.PI / 2, 0] },     // 0: +X right
  { pos: [-FACE_OFFSET, 0, 0], rot: [0, -Math.PI / 2, 0] },    // 1: -X left
  { pos: [0, FACE_OFFSET, 0],  rot: [-Math.PI / 2, 0, 0] },    // 2: +Y top
  { pos: [0, -FACE_OFFSET, 0], rot: [Math.PI / 2, 0, 0] },     // 3: -Y bottom
  { pos: [0, 0, FACE_OFFSET],  rot: [0, 0, 0] },               // 4: +Z front
  { pos: [0, 0, -FACE_OFFSET], rot: [0, Math.PI, 0] }          // 5: -Z back
];

let sharedBodyGeo = null;
let sharedFaceGeo = null;
let sharedHitGeo = null;
let sharedRingGeo = null;
let sharedContourMat = null;

function createRoundedFaceGeometry(size, radius = 0.16, segs = 5) {
  const s = size / 2;
  const r = Math.min(radius, s * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-s + r, -s);
  shape.lineTo(s - r, -s);
  shape.quadraticCurveTo(s, -s, s, -s + r);
  shape.lineTo(s, s - r);
  shape.quadraticCurveTo(s, s, s - r, s);
  shape.lineTo(-s + r, s);
  shape.quadraticCurveTo(-s, s, -s, s - r);
  shape.lineTo(-s, -s + r);
  shape.quadraticCurveTo(-s, -s, -s + r, -s);

  const geo = new THREE.ShapeGeometry(shape, segs);
  // Normalize UVs cleanly to [0..1]
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) + s) / size;
    const v = (pos.getY(i) + s) / size;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geo;
}

function createLockRingGeometry(outer = 1.06, inner = 0.89, r = 0.24) {
  const makeRoundedRect = (half, rad) => {
    const p = new THREE.Shape();
    const cr = Math.min(rad, half * 0.45);
    p.moveTo(-half + cr, -half);
    p.lineTo(half - cr, -half);
    p.quadraticCurveTo(half, -half, half, -half + cr);
    p.lineTo(half, half - cr);
    p.quadraticCurveTo(half, half, half - cr, half);
    p.lineTo(-half + cr, half);
    p.quadraticCurveTo(-half, half, -half, half - cr);
    p.lineTo(-half, -half + cr);
    p.quadraticCurveTo(-half, -half, -half + cr, -half);
    return p;
  };
  const shape = makeRoundedRect(outer, r);
  const hole = makeRoundedRect(inner, r * 0.85);
  shape.holes.push(hole);
  const geo = new THREE.ShapeGeometry(shape, 5);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function ensureSharedGeos() {
  if (!sharedBodyGeo) {
    sharedBodyGeo = new RoundedBoxGeometry(DIE_SIZE, DIE_SIZE, DIE_SIZE, 3, 0.20);
  }
  if (!sharedFaceGeo) {
    sharedFaceGeo = createRoundedFaceGeometry(FACE_INSET, 0.16, 5);
  }
  if (!sharedHitGeo) {
    sharedHitGeo = new THREE.BoxGeometry(DIE_SIZE * 1.18, DIE_SIZE * 1.18, DIE_SIZE * 1.18);
  }
  if (!sharedRingGeo) {
    sharedRingGeo = createLockRingGeometry(DIE_SIZE * 0.67, DIE_SIZE * 0.56, 0.22);
  }
  if (!sharedContourMat) {
    sharedContourMat = new THREE.MeshBasicMaterial({
      color: '#4B5B8F',
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
  }
}

export function createStoryDie({ index, category, style, items, showLabels, kit }) {
  ensureSharedGeos();

  const root = new THREE.Group();
  root.name = `story-die-${index}`;

  const bodyGroup = new THREE.Group();
  bodyGroup.name = `story-die-body-${index}`;
  root.add(bodyGroup);

  const bodyColor = style.useCategoryBody ? category.color : style.bodyColor;
  const bodyMesh = new THREE.Mesh(sharedBodyGeo, kit.mat(bodyColor));
  bodyMesh.name = 'die-body';
  bodyGroup.add(bodyMesh);

  // Subtle flat-vector contour outline hull (slightly scaled BackSide)
  const hull = new THREE.Mesh(sharedBodyGeo, sharedContourMat);
  hull.scale.setScalar(1.032);
  hull.raycast = () => {};
  hull.name = 'outline';
  bodyGroup.add(hull);

  // 6 Crisp Illustrated Face Plates
  const faceMeshes = [];
  const faceTextures = [];
  for (let f = 0; f < 6; f++) {
    const tex = createDieFaceTexture(items[f], category, style, { showLabels, locked: false });
    faceTextures.push(tex);
    // MeshBasicMaterial keeps crisp flat icon readability regardless of tilt/dark-mode shading
    const fMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: false
    });
    const fMesh = new THREE.Mesh(sharedFaceGeo, fMat);
    const t = FACE_TRANSFORMS[f];
    fMesh.position.set(t.pos[0], t.pos[1], t.pos[2]);
    fMesh.rotation.set(t.rot[0], t.rot[1], t.rot[2]);
    fMesh.raycast = () => {};
    fMesh.name = `die-face-${f}`;
    bodyGroup.add(fMesh);
    faceMeshes.push(fMesh);
  }

  // Contact shadow on tabletop
  const shadowMesh = kit.makeContactShadow(DIE_SIZE * 1.38, DIE_SIZE * 1.38, 0, 0.014, 0, root, 0.56);

  // Ground indicator ring (hidden unless hovered or locked)
  const lockRingMat = new THREE.MeshBasicMaterial({
    color: '#F7D154',
    transparent: true,
    opacity: 0.95,
    depthWrite: false
  });
  const lockRing = new THREE.Mesh(sharedRingGeo, lockRingMat);
  lockRing.position.set(0, 0.022, 0);
  lockRing.visible = false;
  lockRing.raycast = () => {};
  lockRing.renderOrder = 2;
  root.add(lockRing);

  // Generous invisible hitbox for raycasting
  const hitMesh = new THREE.Mesh(
    sharedHitGeo,
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitMesh.userData.dieIndex = index;
  hitMesh.name = `die-hit-${index}`;
  bodyGroup.add(hitMesh);

  function setFaceItem(faceIdx, item, nextCategory, nextStyle, opts) {
    const fMesh = faceMeshes[faceIdx];
    if (!fMesh) return;
    const oldTex = faceTextures[faceIdx];
    const nextTex = createDieFaceTexture(item, nextCategory || category, nextStyle || style, opts);
    faceTextures[faceIdx] = nextTex;
    fMesh.material.map = nextTex;
    fMesh.material.needsUpdate = true;
    if (oldTex) oldTex.dispose();
  }

  function updateStyle(nextStyle, nextCategory, nextItems, opts) {
    const nextBodyColor = nextStyle.useCategoryBody ? nextCategory.color : nextStyle.bodyColor;
    bodyMesh.material = kit.mat(nextBodyColor);
    for (let f = 0; f < 6; f++) {
      setFaceItem(f, nextItems[f], nextCategory, nextStyle, opts);
    }
  }

  function setIndicator({ locked = false, hovered = false } = {}) {
    if (locked) {
      lockRing.visible = true;
      lockRingMat.color.set('#F7D154');
      lockRingMat.opacity = 0.96;
      lockRing.scale.setScalar(1.0);
    } else if (hovered) {
      lockRing.visible = true;
      lockRingMat.color.set('#2EC2B8');
      lockRingMat.opacity = 0.85;
      lockRing.scale.setScalar(1.04);
    } else {
      lockRing.visible = false;
    }
  }

  function dispose() {
    faceTextures.forEach((t) => t.dispose());
    faceMeshes.forEach((m) => m.material.dispose());
    lockRingMat.dispose();
    hitMesh.material.dispose();
  }

  return {
    index,
    root,
    bodyGroup,
    shadowMesh,
    lockRing,
    hitMesh,
    faceMeshes,
    setFaceItem,
    updateStyle,
    setIndicator,
    dispose
  };
}
