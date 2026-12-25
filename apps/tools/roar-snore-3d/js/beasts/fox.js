/**
 * Voice Meter 3D — Pip the Star Fox & Sakura Clearing Habitat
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
  bs:    [1.5, 4.0, 7.6],
  ba:    [0.048, 0.038, 0.058],
  hy:    [1.18, 1.88, 2.24],
  hz:    [1.06, 0.94, 0.88],
  pitch: [0.2, 0.02, -0.1],
  ts:    [1.1, 2.8, 6.0],
  ta:    [0.24, 0.52, 0.95],
  wispS: [0.65, 1.0, 1.35],
  open:  [0.0, 0.14, 0.66],
  close: [1.0, 0.45, 0.0]
};

export function createFoxBeast(kit) {
  const { add, group, ball, cone, taper, mat, flat, dk } = kit;
  const root = new THREE.Group();
  root.name = 'pip-sakura-clearing';

  // --- Sakura Clearing Habitat ---
  add(root, new THREE.CylinderGeometry(2.75, 3.05, 0.42, 10), mat(0x059669), 0, -0.29, 0);
  add(root, new THREE.CylinderGeometry(2.5, 2.7, 0.06, 10), mat(0x34d399), 0, -0.05, 0, false);

  // Sakura blossom trees flanking rear
  const trunkMat = mat(0x78350f);
  const blossom1 = mat(0xfda4af);
  const blossom2 = mat(0xfecdd3);
  [[-2.25, -0.95, 1], [2.25, -0.9, -1]].forEach(([x, z, s]) => {
    const tr = group(root, x, -0.06, z);
    add(tr, taper([[0, 0, 0], [0.15 * s, 1.0, 0], [-0.1 * s, 1.9, 0.05]], 0.18, 0.09), trunkMat);
    add(tr, ball(0.68, 0.48, 0.54), blossom1, -0.1 * s, 2.05, 0.08);
    add(tr, ball(0.48, 0.36, 0.4), blossom2, 0.38 * s, 2.22, -0.1);
    add(tr, ball(0.42, 0.3, 0.36), blossom2, -0.5 * s, 1.88, 0.22);
  });

  // Floating sakura petals
  const petalGeo = ball(0.08, 0.03, 0.05);
  const petalMat = flat(0xfecdd3);
  const petals = Array.from({ length: 16 }, (_, i) => {
    const p = add(root, petalGeo, petalMat, Math.sin(i * 4.3) * 3.2, 1.0 + (i % 5) * 0.65, -0.8 + Math.cos(i * 3.1) * 1.4, false);
    p.userData = { o: i / 16, x0: Math.sin(i * 4.3) * 3.0, z0: -0.6 + Math.cos(i * 3.1) * 1.3 };
    return p;
  });

  // Hovering turquoise foxfire orbs
  const foxfireMat = flat(0x5eead4);
  const orbs = [[-1.95, 1.8, 0.2], [1.95, 1.75, 0.25]].map(([x, y, z], i) => {
    const orb = add(root, ball(0.14, 0.14, 0.14), foxfireMat, x, y, z, true);
    add(orb, ball(0.06, 0.06, 0.06), flat(0xffffff, 0.9), -0.03, 0.04, 0.11, false);
    orb.userData = { baseY: y, phase: i * 2.1 };
    return orb;
  });

  // --- Pip the Star Fox ---
  const fox = group(root);
  fox.rotation.y = 0.26;

  const fur = mat(0xf97316);
  const cream = mat(0xfffbeb);
  const sock = mat(0x334155);
  const teal = mat(0x2dd4bf);
  const rose = mat(0xfb7185);

  const chest = group(fox, 0, 0.98, -0.05);
  add(chest, ball(0.68, 0.78, 0.86), fur);
  add(chest, ball(0.48, 0.6, 0.56), cream, 0, -0.02, 0.42, false);
  add(chest, ball(0.54, 0.46, 0.62), fur, 0, -0.22, -0.58);

  // Dark-stocking front paws & tucked hind legs
  [[-0.36, 0.62], [0.36, 0.62]].forEach(([x, z]) => {
    const leg = group(fox, x, 0, z);
    add(leg, ball(0.18, 0.46, 0.2), fur, 0, 0.48, -0.04);
    add(leg, ball(0.15, 0.22, 0.24), sock, 0, 0.14, 0.1);
  });
  [[-0.52, -0.52], [0.52, -0.52]].forEach(([x, z]) => {
    add(fox, ball(0.26, 0.3, 0.38), fur, x, 0.32, z);
    add(fox, ball(0.14, 0.12, 0.24), sock, x, 0.1, z + 0.22);
  });

  // Spirit shoulder wisps
  const wisps = [-1, 1].map((s) => {
    const w = add(fox, ball(0.32, 0.12, 0.12), flat(0x5eead4, 0.85), s * 0.92, 1.32, -0.05, true);
    w.rotation.z = s * 0.4;
    return w;
  });

  // Big fluffy cream-tipped 20-segment fox tail
  const tail = Array.from({ length: 20 }, (_, i) => {
    const u = i / 19;
    const thickness = 0.18 + Math.sin(u * Math.PI) * 0.34;
    const r = Math.max(0.08, thickness * (u > 0.78 ? 1.0 - (u - 0.78) * 2.2 : 1));
    return add(fox, ball(r, r, r * 1.25), u > 0.68 ? cream : fur);
  });
  const tailCurve = new THREE.CubicBezierCurve3(
    V(0, 0.46, -0.9),
    V(-0.7, 0.48, -1.75),
    V(-1.75, 1.05, -1.05),
    V(-1.55, 2.05, -0.35)
  );
  const scratchTan = new THREE.Vector3();

  // Head + tall ears + star mark + pointed snout
  const head = group(fox, 0, 1.2, 1.05);
  add(head, ball(0.56, 0.48, 0.52), fur, 0, 0.06, 0);
  // Pointed cheek ruffs
  [-1, 1].forEach((s) => {
    add(head, cone(0.24, 0.42), cream, s * 0.6, -0.06, 0.14).rotation.z = -s * 1.55;
  });
  // Pointed snout
  add(head, cone(0.28, 0.52), fur, 0, -0.04, 0.58).rotation.x = Math.PI * 0.52;
  add(head, cone(0.24, 0.42), cream, 0, -0.1, 0.56).rotation.x = Math.PI * 0.52;
  add(head, ball(0.09, 0.065, 0.08), dk, 0, -0.03, 0.85, false);

  // Turquoise star crest on forehead
  add(head, new THREE.OctahedronGeometry(0.11).scale(1, 1.15, 0.45), flat(0x2dd4bf), 0, 0.36, 0.45, true);

  // Tall ears with dark tips
  [-1, 1].forEach((s) => {
    const e = group(head, s * 0.4, 0.46, -0.04);
    e.rotation.z = -s * 0.35;
    add(e, cone(0.22, 0.72), fur, 0, 0.28, 0);
    add(e, cone(0.11, 0.48), cream, 0, 0.22, 0.1, false);
    add(e, cone(0.1, 0.24), sock, 0, 0.58, 0, false);
  });

  // Jaw & teeth
  const jaw = group(head, 0, -0.18, 0.22);
  add(jaw, ball(0.18, 0.08, 0.28), cream, 0, -0.03, 0.22);
  add(jaw, ball(0.1, 0.05, 0.14), rose, 0, 0.02, 0.25, false);
  const mouthCavity = add(head, ball(0.18, 0.13, 0.12), flat(0x7f1d1d), 0, -0.16, 0.46, false);
  mouthCavity.visible = false;

  // Teal eyes
  const eyes = [
    createCuteEye(kit, head, { x: -0.23, y: 0.14, z: 0.47, rx: 0.13, ry: 0.145, irisColor: 0x14b8a6, lidColor: 0xea580c, rotY: -0.3 }),
    createCuteEye(kit, head, { x: 0.23, y: 0.14, z: 0.47, rx: 0.13, ry: 0.145, irisColor: 0x14b8a6, lidColor: 0xea580c, rotY: 0.3 })
  ];
  const brows = [-1, 1].map((s) => {
    const b = add(head, new THREE.BoxGeometry(0.24, 0.06, 0.07), dk, s * 0.24, 0.32, 0.5, false);
    b.rotation.z = s * 0.28;
    b.visible = false;
    return b;
  });

  const sleepBubble = createSleepBubble(kit, head, 0.22, -0.14, 0.85, 0xfffbeb);

  // Roar FX: turquoise & rose rings + foxfire bursts
  const rings = createRingFx(fox, [0x2dd4bf, 0xfb7185, 0x99f6e4], 2.0, 1.3);
  const sparks = createBurstParticles(fox, 42, new THREE.OctahedronGeometry(0.1, 0), [0xccfbf1, 0x2dd4bf, 0xfb7185, 0xfde047], 5);
  const zFx = createZSprites(root, '#fecdd3');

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
    const shake = awake ? Math.sin(elapsed * 36) * 0.02 * shakeMult : 0;

    chest.scale.set(1 + br * anim.ba * 0.5, 1 + br * anim.ba, 1);
    head.position.set(shake, anim.hy + br * 0.04, anim.hz);
    head.rotation.set(
      anim.pitch,
      s === 1 ? Math.sin(elapsed * 1.65) * 0.28 : 0,
      s === 0 ? 0.1 : 0
    );

    const wag = Math.sin(phase.t) * anim.ta;
    tailCurve.v2.set(-1.75 + wag * 0.45, 1.0 + Math.abs(wag) * 0.15, -1.05);
    tailCurve.v3.set(-1.55 + wag, 2.0 + (awake ? 0.25 : 0), -0.35 + wag * 0.25);
    layChain(tail, tailCurve, scratchTan);

    wisps.forEach((w, i) => {
      const side = i === 0 ? -1 : 1;
      w.scale.setScalar(anim.wispS + Math.sin(elapsed * 3 + i) * 0.08);
      w.position.y = 1.32 + Math.sin(elapsed * 2.5 + i * 2) * 0.12;
      w.rotation.z = side * (0.4 + Math.sin(elapsed * 2 + i) * 0.12);
    });

    orbs.forEach((orb) => {
      orb.position.y = orb.userData.baseY + Math.sin(elapsed * 2.2 + orb.userData.phase) * 0.18;
    });

    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      const k = (elapsed * 0.2 + p.userData.o) % 1;
      p.position.set(
        p.userData.x0 + Math.sin(elapsed * 1.3 + i) * 0.35,
        3.6 - k * 3.5,
        p.userData.z0
      );
      p.rotation.set(elapsed + i, elapsed * 0.8 + i, elapsed * 0.5);
    }

    applyEyelidClose(eyes, anim.close);
    brows[0].visible = awake;
    brows[1].visible = awake;
    jaw.rotation.x = anim.open * (awake ? 0.88 + Math.min(0.2, ratio * 0.15) : 1);
    mouthCavity.visible = awake || s === 1;

    sleepBubble.visible = s === 0;
    if (s === 0) sleepBubble.scale.setScalar(0.8 + (Math.sin(phase.b) * 0.5 + 0.5) * 0.38);

    rings.update(elapsed, awake, 0, head.position.y - 0.05, head.position.z + 0.55, 0.95, 2.5);
    sparks.updateRadial(elapsed, awake, 0, head.position.y, 0.7, 2.4, 0.65);
    zFx.update(elapsed, s === 0, 1.15, 1.45, 1.65);
  }

  function dispose() {
    zFx.dispose();
    kit.disposeObject(root);
  }

  update({ dt: 0, elapsed: 0, state: 'sleeping', meter: 0, vol: 0, threshold: 60 });
  return { root, update, dispose };
}
