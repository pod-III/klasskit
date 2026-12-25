/**
 * Voice Meter 3D — Leo the Lion & Twilight Savanna Habitat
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
  bs:      [1.4, 3.8, 7.6],
  ba:      [0.05, 0.04, 0.06],
  hy:      [1.02, 1.85, 2.28],
  hz:      [1.26, 1.15, 1.05],
  pitch:   [0.24, 0.02, -0.14],
  maneS:   [0.95, 1.03, 1.16],
  ts:      [0.9, 2.4, 5.2],
  ta:      [0.22, 0.48, 0.8],
  open:    [0.0, 0.16, 0.72],
  close:   [1.0, 0.45, 0.0],
  earBack: [0.22, 0.05, -0.22]
};

export function createLionBeast(kit) {
  const { add, group, ball, cone, taper, mat, flat, dk } = kit;
  const root = new THREE.Group();
  root.name = 'leo-twilight-savanna';

  // --- Twilight Savanna Habitat ---
  add(root, new THREE.CylinderGeometry(2.75, 3.05, 0.42, 10), mat(0xa8a29e), 0, -0.29, 0);
  add(root, new THREE.CylinderGeometry(2.45, 2.7, 0.08, 10), mat(0xd6d3d1), 0, -0.05, 0, false);

  // Acacia tree silhouette on back-left
  const tree = group(root, -2.15, -0.05, -1.05);
  add(tree, taper([[0, 0, 0], [0.1, 0.9, 0], [0.05, 1.85, 0]], 0.16, 0.09), mat(0x92400e));
  add(tree, taper([[0.05, 1.05, 0], [-0.45, 1.55, 0.15]], 0.09, 0.05), mat(0x92400e));
  add(tree, taper([[0.05, 1.25, 0], [0.55, 1.68, -0.1]], 0.08, 0.045), mat(0x92400e));
  add(tree, ball(0.95, 0.24, 0.55), mat(0x059669), 0.05, 1.92, 0.05);
  add(tree, ball(0.58, 0.18, 0.42), mat(0x10b981), -0.45, 1.68, 0.18);

  // Savanna grass tufts
  const bladeGeo = cone(0.06, 0.42);
  const grassMat = mat(0x65a30d);
  [[2.05, 0.85], [-1.75, 1.5]].forEach(([gx, gz]) => {
    const tuft = group(root, gx, 0.08, gz);
    [-0.35, 0, 0.35].forEach((ang, i) => {
      const b = add(tuft, bladeGeo, grassMat, i * 0.09 - 0.09, 0.05, 0);
      b.rotation.z = ang;
    });
  });

  // True extruded Crescent Moon (clean from every drag angle)
  const moonShape = new THREE.Shape();
  moonShape.absarc(0, 0, 0.44, 0.45, Math.PI * 2 - 0.9, false);
  moonShape.absarc(0.2, 0.14, 0.34, Math.PI * 2 - 1.1, 0.55, true);
  const moonGeo = new THREE.ExtrudeGeometry(moonShape, { depth: 0.1, bevelEnabled: false });
  moonGeo.center();
  const moonGroup = group(root, 2.55, 3.25, -2.35);
  add(moonGroup, moonGeo, flat(0xfde047));

  const starGeo = new THREE.OctahedronGeometry(0.055);
  const starMat = flat(0xfef08a);
  const stars = Array.from({ length: 14 }, (_, i) =>
    add(
      root,
      starGeo,
      starMat,
      Math.sin(i * 6.7) * 3.8,
      2.2 + Math.abs(Math.cos(i * 2.9)) * 1.9,
      -2.2 - (i % 3) * 0.4,
      false
    )
  );

  // --- Leo the Lion ---
  const lion = group(root);
  lion.rotation.y = 0.28;

  const fur = mat(0xfbbf24);
  const furLight = mat(0xfde68a);
  const maneMat = mat(0xea580c);
  const maneHi = mat(0xfb923c);
  const muzzleMat = mat(0xfffbeb);
  const rose = mat(0xfb7185);
  const darkBrown = mat(0x78350f);

  const chest = group(lion, 0, 0.96, -0.08);
  add(chest, ball(0.88, 0.72, 1.15), fur);
  add(chest, ball(0.62, 0.52, 0.92), muzzleMat, 0, -0.24, 0.2, false);
  add(chest, ball(0.66, 0.62, 0.72), fur, 0, -0.06, -0.78);

  // 4 Plush Paws
  const upperGeo = ball(0.28, 0.48, 0.32);
  const pawGeo = ball(0.28, 0.16, 0.38);
  [[-0.62, 0.62], [0.62, 0.62], [-0.68, -0.78], [0.68, -0.78]].forEach(([x, z]) => {
    const leg = group(lion, x, 0, z);
    add(leg, upperGeo, fur, 0, 0.52, -0.02);
    add(leg, pawGeo, furLight, 0, 0.12, z > 0 ? 0.28 : 0.12);
    if (z > 0) {
      [-0.1, 0, 0.1].forEach((tx) => {
        add(leg, ball(0.06, 0.055, 0.08), muzzleMat, tx, 0.07, 0.61, false);
      });
    }
  });

  // 16-segment tufted tail
  const tail = Array.from({ length: 16 }, (_, i) => {
    const r = 0.14 - i * 0.004;
    return add(lion, ball(r, r, r * 1.45), fur);
  });
  const tailTuft = group(lion);
  add(tailTuft, cone(0.22, 0.46), maneMat, 0, 0.12, 0.16).rotation.x = Math.PI * 0.4;
  add(tailTuft, ball(0.2, 0.2, 0.24), maneHi, 0, 0.02, 0.04);

  const tailCurve = new THREE.CubicBezierCurve3(
    V(0, 0.78, -1.35),
    V(-0.35, 0.45, -2.1),
    V(-1.45, 0.55, -1.45),
    V(-1.6, 1.35, -0.75)
  );
  const scratchTan = new THREE.Vector3();

  // Head + Multi-lobed Fiery Mane
  const head = group(lion, 0, 1.05, 1.24);
  const mane = group(head, 0, 0.06, -0.18);
  const puffGeo = ball(0.38, 0.42, 0.36);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const rx = Math.cos(ang) * 0.72;
    const ry = Math.sin(ang) * 0.66;
    const m = i % 2 === 0 ? maneMat : maneHi;
    const lobe = add(mane, puffGeo, m, rx, ry, -0.05 + (i % 3) * 0.03);
    lobe.rotation.z = ang;
    lobe.scale.setScalar(0.95 + (i % 2) * 0.18);
  }
  add(mane, ball(0.76, 0.74, 0.46), maneMat, 0, 0.02, -0.18);

  // Face skull
  add(head, ball(0.62, 0.56, 0.52), fur, 0, 0.04, 0.08);
  add(head, ball(0.22, 0.18, 0.24), muzzleMat, -0.19, -0.13, 0.52);
  add(head, ball(0.22, 0.18, 0.24), muzzleMat, 0.19, -0.13, 0.52);

  // Nose
  add(head, ball(0.14, 0.1, 0.1), rose, 0, -0.01, 0.64);
  add(head, ball(0.05, 0.025, 0.03), flat(0xffffff, 0.75), -0.04, 0.03, 0.72, false);

  // Whiskers
  [-1, 1].forEach((s) => {
    add(head, taper([[s * 0.28, -0.11, 0.56], [s * 0.64, -0.05, 0.48]], 0.016, 0.008), darkBrown, 0, 0, 0, false);
    add(head, taper([[s * 0.28, -0.17, 0.56], [s * 0.65, -0.2, 0.48]], 0.016, 0.008), darkBrown, 0, 0, 0, false);
  });

  // Hinged jaw & fangs
  const jaw = group(head, 0, -0.22, 0.22);
  add(jaw, ball(0.27, 0.12, 0.34), fur, 0, -0.04, 0.22);
  add(jaw, ball(0.16, 0.06, 0.18), rose, 0, 0.02, 0.28, false);
  const mouthCavity = add(head, ball(0.24, 0.18, 0.14), flat(0x7f1d1d), 0, -0.2, 0.48, false);
  mouthCavity.visible = false;
  [-0.14, 0.14].forEach((tx) => {
    add(head, cone(0.04, 0.14), flat(0xffffff), tx, -0.19, 0.58).rotation.x = Math.PI;
    add(jaw, cone(0.035, 0.11), flat(0xffffff), tx, 0.08, 0.4);
  });

  // Round ears
  const ears = [-1, 1].map((s) => {
    const e = group(head, s * 0.54, 0.48, 0.02);
    add(e, ball(0.19, 0.19, 0.1), fur);
    add(e, ball(0.11, 0.11, 0.06), mat(0xfda4af), 0, 0, 0.075, false);
    return e;
  });

  // Expressive eyes
  const eyes = [
    createCuteEye(kit, head, { x: -0.25, y: 0.14, z: 0.5, irisColor: 0x92400e, lidColor: 0xf59e0b, rotY: -0.28 }),
    createCuteEye(kit, head, { x: 0.25, y: 0.14, z: 0.5, irisColor: 0x92400e, lidColor: 0xf59e0b, rotY: 0.28 })
  ];

  // Brows shown when awake
  const brows = [-1, 1].map((s) => {
    const b = add(head, new THREE.BoxGeometry(0.26, 0.07, 0.08), dk, s * 0.26, 0.34, 0.56, false);
    b.rotation.z = s * 0.28;
    b.visible = false;
    return b;
  });

  const sleepBubble = createSleepBubble(kit, head, 0.28, -0.15, 0.68, 0xfffbeb);

  // Roar FX: golden shockwave rings + solar sparks
  const rings = createRingFx(lion, [0xfacc15, 0xfb923c, 0xfef08a], 2.0, 1.8);
  const sparks = createBurstParticles(head, 48, new THREE.IcosahedronGeometry(0.1, 0), [0xfef08a, 0xfacc15, 0xf97316, 0xef4444], 2);

  const zFx = createZSprites(root, '#fef08a');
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
    const shake = awake ? Math.sin(elapsed * 34) * 0.025 * shakeMult : s === 1 ? Math.sin(elapsed * 22) * 0.01 * (1 + m) * shakeMult : 0;

    chest.scale.set(1 + br * anim.ba * 0.5, 1 + br * anim.ba, 1);
    head.position.set(shake, anim.hy + br * 0.045, anim.hz);
    head.rotation.set(
      anim.pitch + (s === 1 ? Math.sin(elapsed * 2.5) * 0.04 : 0),
      s === 1 ? Math.sin(elapsed * 1.5) * 0.22 : 0,
      s === 0 ? 0.08 : 0
    );
    mane.scale.setScalar(anim.maneS + (awake ? Math.sin(elapsed * 14) * 0.035 : br * 0.015));

    const wag = Math.sin(phase.t) * anim.ta;
    tailCurve.v2.set(-1.55 + wag * 0.5, 0.55 + Math.abs(wag) * 0.2, -1.45);
    tailCurve.v3.set(-1.55 + wag, 1.35 + (awake ? 0.35 : 0), -0.75 + wag * 0.3);
    layChain(tail, tailCurve, scratchTan);
    tailTuft.position.copy(tail[tail.length - 1].position);
    tailTuft.quaternion.copy(tail[tail.length - 1].quaternion);

    ears[0].rotation.x = anim.earBack;
    ears[1].rotation.x = anim.earBack;
    applyEyelidClose(eyes, anim.close);
    brows[0].visible = awake;
    brows[1].visible = awake;

    jaw.rotation.x = anim.open * (awake ? 0.92 + Math.min(0.2, ratio * 0.14) : 1);
    mouthCavity.visible = awake || s === 1;

    sleepBubble.visible = s === 0;
    if (s === 0) {
      sleepBubble.scale.setScalar(0.85 + (Math.sin(phase.b) * 0.5 + 0.5) * 0.45);
    }

    rings.update(elapsed, awake, 0, head.position.y - 0.06, head.position.z + 0.72, 0.95, 2.5);
    sparks.updateStream(elapsed, awake, -0.18, 0.78, 0.95, 2.5, 0.38, 1.15);
    zFx.update(elapsed, s === 0, 1.35, 1.35, 1.85);

    for (let i = 0; i < stars.length; i++) {
      stars[i].scale.setScalar(0.8 + 0.45 * Math.sin(elapsed * 2.1 + i));
    }
  }

  function dispose() {
    zFx.dispose();
    kit.disposeObject(root);
  }

  update({ dt: 0, elapsed: 0, state: 'sleeping', meter: 0, vol: 0, threshold: 60 });
  return { root, update, dispose };
}
