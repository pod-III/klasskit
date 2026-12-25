/**
 * Voice Meter 3D — Kira the Tiger & Bamboo Shrine Habitat
 */
import * as THREE from 'three';
import { V } from '../toon.js';
import {
  STATE_INDEX,
  createPoseState,
  stepPoses,
  createZSprites,
  createRingFx,
  createBurstParticles,
  layChain,
  createCuteEye,
  applyEyelidClose,
  createSleepBubble
} from './shared.js';

const POSES = {
  bs:    [1.45, 4.0, 7.8],
  ba:    [0.05, 0.04, 0.06],
  hy:    [0.98, 1.85, 2.26],
  hz:    [1.3, 1.18, 1.08],
  pitch: [0.22, 0.02, -0.12],
  ts:    [1.0, 2.6, 5.8],
  ta:    [0.24, 0.55, 0.9],
  open:  [0.0, 0.14, 0.7],
  close: [1.0, 0.45, 0.0]
};

export function createTigerBeast(kit) {
  const { add, group, ball, cone, taper, mat, flat, dk } = kit;
  const root = new THREE.Group();
  root.name = 'kira-bamboo-shrine';

  // --- Misty Bamboo Shrine Habitat ---
  add(root, new THREE.CylinderGeometry(2.75, 3.05, 0.42, 10), mat(0x94a3b8), 0, -0.29, 0);
  add(root, new THREE.CylinderGeometry(2.48, 2.7, 0.06, 10), mat(0xcbd5e1), 0, -0.05, 0, false);

  const bambooMat = mat(0x10b981);
  const bambooDark = mat(0x059669);
  const leafGeo = ball(0.32, 0.07, 0.12);
  const stalks = [[-2.45, -0.65, 3.6], [-2.05, -1.15, 3.0], [2.45, -0.55, 3.5], [2.0, -1.15, 2.8]];
  stalks.forEach(([x, z, h]) => {
    const sg = group(root, x, -0.08, z);
    add(sg, new THREE.CylinderGeometry(0.11, 0.13, h, 8), bambooMat, 0, h / 2, 0);
    for (let y = 0.75; y < h; y += 0.85) {
      add(sg, new THREE.CylinderGeometry(0.145, 0.145, 0.06, 8), bambooDark, 0, y, 0);
    }
    const lf = add(sg, leafGeo, bambooMat, x < 0 ? 0.34 : -0.34, h * 0.72, 0.05);
    lf.rotation.z = x < 0 ? 0.35 : -0.35;
  });

  // Hanging glowing paper lantern on right
  const lanternPivot = group(root, 2.1, 3.35, -0.4);
  add(lanternPivot, new THREE.CylinderGeometry(0.02, 0.02, 0.7, 6), dk, 0, -0.35, 0, false);
  add(lanternPivot, ball(0.24, 0.3, 0.24), flat(0xfde047), 0, -0.82, 0, true);
  add(lanternPivot, new THREE.CylinderGeometry(0.12, 0.12, 0.07, 8), mat(0x1e293b), 0, -0.54, 0, false);
  add(lanternPivot, new THREE.CylinderGeometry(0.11, 0.11, 0.07, 8), mat(0x1e293b), 0, -1.1, 0, false);
  add(lanternPivot, cone(0.06, 0.28), mat(0xef4444), 0, -1.28, 0, false).rotation.x = Math.PI;

  // --- Kira the Tiger ---
  const tiger = group(root);
  tiger.rotation.y = 0.32;

  const fur = mat(0xfb923c);
  const cream = mat(0xf8fafc);
  const stripeMat = mat(0x1e293b);
  const rose = mat(0xfb7185);

  const chest = group(tiger, 0, 0.96, -0.05);
  add(chest, ball(0.84, 0.68, 1.18), fur);
  add(chest, ball(0.58, 0.5, 0.96), cream, 0, -0.24, 0.16, false);
  add(chest, ball(0.64, 0.6, 0.72), fur, 0, -0.05, -0.82);

  // Body stripes
  [-0.55, -0.1, 0.35].forEach((z) => {
    [-1, 1].forEach((s) => {
      const st = add(chest, ball(0.16, 0.42, 0.09), stripeMat, s * 0.72, 0.16, z, false);
      st.rotation.z = s * 0.35;
    });
  });

  // White-mitt paws
  const upperGeo = ball(0.27, 0.48, 0.32);
  const pawGeo = ball(0.26, 0.15, 0.37);
  [[-0.6, 0.66], [0.6, 0.66], [-0.66, -0.8], [0.66, -0.8]].forEach(([x, z]) => {
    const leg = group(tiger, x, 0, z);
    add(leg, upperGeo, fur, 0, 0.52, -0.02);
    add(leg, pawGeo, cream, 0, 0.11, z > 0 ? 0.28 : 0.12);
    if (z > 0) {
      [-0.1, 0, 0.1].forEach((tx) => add(leg, ball(0.05, 0.045, 0.07), stripeMat, tx, 0.08, 0.58, false));
    }
  });

  // 18-segment long striped tail
  const tail = Array.from({ length: 18 }, (_, i) => {
    const r = 0.15 - i * 0.004;
    const isStripe = i > 1 && i < 16 && i % 3 === 0;
    return add(tiger, ball(r, r, r * 1.45), i === 17 ? cream : isStripe ? stripeMat : fur);
  });
  const tailCurve = new THREE.CubicBezierCurve3(
    V(0, 0.76, -1.35),
    V(-0.38, 0.4, -2.2),
    V(-1.7, 0.5, -1.35),
    V(-1.8, 1.4, -0.6)
  );
  const scratchTan = new THREE.Vector3();

  // Head + stripes + cheek tufts
  const head = group(tiger, 0, 1.0, 1.28);
  add(head, ball(0.66, 0.56, 0.54), fur, 0, 0.04, 0.06);
  // White cheek tufts
  [-1, 1].forEach((s) => {
    add(head, cone(0.24, 0.36), cream, s * 0.68, -0.08, 0.18).rotation.z = -s * 1.65;
    add(head, ball(0.2, 0.17, 0.22), cream, s * 0.18, -0.14, 0.52);
    // Cheek stripes
    add(head, ball(0.16, 0.04, 0.06), stripeMat, s * 0.48, 0.05, 0.38, false).rotation.z = s * 0.18;
    add(head, ball(0.14, 0.04, 0.06), stripeMat, s * 0.44, -0.08, 0.42, false).rotation.z = -s * 0.1;
  });

  // Forehead "King" stripes
  add(head, ball(0.22, 0.04, 0.07), stripeMat, 0, 0.48, 0.34, false);
  add(head, ball(0.18, 0.04, 0.07), stripeMat, 0, 0.38, 0.44, false);
  add(head, ball(0.05, 0.18, 0.07), stripeMat, 0, 0.4, 0.43, false);

  // Nose & whiskers
  add(head, ball(0.13, 0.095, 0.1), rose, 0, -0.02, 0.64);
  [-1, 1].forEach((s) => {
    add(head, taper([[s * 0.26, -0.12, 0.55], [s * 0.66, -0.06, 0.48]], 0.015, 0.008), stripeMat, 0, 0, 0, false);
    add(head, taper([[s * 0.26, -0.18, 0.55], [s * 0.68, -0.22, 0.48]], 0.015, 0.008), stripeMat, 0, 0, 0, false);
  });

  // Hinged jaw & fangs
  const jaw = group(head, 0, -0.22, 0.22);
  add(jaw, ball(0.26, 0.12, 0.34), cream, 0, -0.04, 0.22);
  add(jaw, ball(0.15, 0.06, 0.18), rose, 0, 0.02, 0.28, false);
  const mouthCavity = add(head, ball(0.23, 0.17, 0.14), flat(0x7f1d1d), 0, -0.2, 0.48, false);
  mouthCavity.visible = false;
  [-0.14, 0.14].forEach((tx) => {
    add(head, cone(0.04, 0.15), flat(0xffffff), tx, -0.19, 0.58).rotation.x = Math.PI;
    add(jaw, cone(0.035, 0.11), flat(0xffffff), tx, 0.08, 0.4);
  });

  // Pointed ears with white spot & pink inner
  [-1, 1].forEach((s) => {
    const e = group(head, s * 0.5, 0.52, -0.02);
    e.rotation.z = -s * 0.32;
    add(e, cone(0.22, 0.38), fur, 0, 0.12, 0);
    add(e, cone(0.11, 0.24), mat(0xfda4af), 0, 0.08, 0.09, false);
    add(e, ball(0.06, 0.045, 0.04), cream, 0, 0.14, -0.12, false);
  });

  // Emerald eyes
  const eyes = [
    createCuteEye(kit, head, { x: -0.25, y: 0.12, z: 0.51, irisColor: 0x10b981, lidColor: 0xea580c, rotY: -0.26, verticalPupil: true }),
    createCuteEye(kit, head, { x: 0.25, y: 0.12, z: 0.51, irisColor: 0x10b981, lidColor: 0xea580c, rotY: 0.26, verticalPupil: true })
  ];
  const brows = [-1, 1].map((s) => {
    const b = add(head, new THREE.BoxGeometry(0.26, 0.07, 0.08), dk, s * 0.25, 0.32, 0.56, false);
    b.rotation.z = s * 0.3;
    b.visible = false;
    return b;
  });

  const sleepBubble = createSleepBubble(kit, head, 0.28, -0.14, 0.68, 0xecfeff);

  // Roar FX: emerald/sky sonic rings + jade energy stream
  const rings = createRingFx(tiger, [0x34d399, 0x38bdf8, 0xa7f3d0], 2.0, 1.8);
  const gusts = createBurstParticles(head, 50, new THREE.OctahedronGeometry(0.1, 0), [0xecfdf5, 0x34d399, 0x10b981, 0x38bdf8], 3);
  const zFx = createZSprites(root, '#a7f3d0');

  const anim = createPoseState(POSES);
  const phase = { b: 0, t: 0 };

  function update({ dt, elapsed, state, meter, vol, threshold, reducedMotion = false }) {
    const s = STATE_INDEX[state] ?? 0;
    const m = stepPoses(anim, POSES, s, meter, elapsed, dt);
    const awake = s === 2;
    const ratio = Math.min(1.6, vol / Math.max(10, threshold || 60));

    phase.b += dt * anim.bs;
    phase.t += dt * anim.ts;
    const br = Math.sin(phase.b);
    const shakeMult = reducedMotion ? 0.25 : 1;
    const shake = awake ? Math.sin(elapsed * 36) * 0.025 * shakeMult : s === 1 ? Math.sin(elapsed * 24) * 0.01 * (1 + m) * shakeMult : 0;

    chest.scale.set(1 + br * anim.ba * 0.5, 1 + br * anim.ba, 1);
    head.position.set(shake, anim.hy + br * 0.045, anim.hz);
    head.rotation.set(
      anim.pitch + (s === 1 ? Math.sin(elapsed * 2.8) * 0.04 : 0),
      s === 1 ? Math.sin(elapsed * 1.6) * 0.24 : 0,
      s === 0 ? -0.07 : 0
    );

    const wag = Math.sin(phase.t) * anim.ta;
    tailCurve.v2.set(-1.7 + wag * 0.5, 0.5 + Math.abs(wag) * 0.2, -1.35);
    tailCurve.v3.set(-1.8 + wag, 1.4 + (awake ? 0.3 : 0), -0.6 + wag * 0.35);
    layChain(tail, tailCurve, scratchTan);

    lanternPivot.rotation.z = Math.sin(elapsed * 1.35) * 0.07;

    applyEyelidClose(eyes, anim.close);
    brows[0].visible = awake;
    brows[1].visible = awake;
    jaw.rotation.x = anim.open * (awake ? 0.92 + Math.min(0.2, ratio * 0.14) : 1);
    mouthCavity.visible = awake || s === 1;

    sleepBubble.visible = s === 0;
    if (s === 0) sleepBubble.scale.setScalar(0.85 + (Math.sin(phase.b) * 0.5 + 0.5) * 0.42);

    rings.update(elapsed, awake, 0, head.position.y - 0.04, head.position.z + 0.72, 0.95, 2.5);
    gusts.updateStream(elapsed, awake, -0.16, 0.8, 0.95, 2.6, 0.35, 1.15);
    zFx.update(elapsed, s === 0, 1.35, 1.32, 1.88);
  }

  function dispose() {
    zFx.dispose();
    kit.disposeObject(root);
  }

  update({ dt: 0, elapsed: 0, state: 'sleeping', meter: 0, vol: 0, threshold: 60 });
  return { root, update, dispose };
}
