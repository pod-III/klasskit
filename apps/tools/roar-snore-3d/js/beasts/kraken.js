/**
 * Voice Meter 3D — Ollie the Kraken & Coral Lagoon Habitat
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
  bs:    [1.3, 3.6, 7.2],
  ba:    [0.055, 0.04, 0.06],
  hy:    [1.56, 2.02, 2.38],
  lift:  [0.14, 0.68, 1.25],
  ws:    [1.1, 2.8, 6.2],
  wa:    [0.18, 0.45, 0.78],
  open:  [0.0, 0.16, 0.65],
  close: [1.0, 0.45, 0.0]
};

export function createKrakenBeast(kit) {
  const { add, group, ball, taper, mat, flat, dk } = kit;
  const root = new THREE.Group();
  root.name = 'ollie-coral-lagoon';

  // --- Coral Lagoon Habitat ---
  add(root, new THREE.CylinderGeometry(2.8, 3.1, 0.42, 10), mat(0xf59e0b), 0, -0.29, 0);
  add(root, new THREE.CylinderGeometry(2.55, 2.75, 0.06, 10), mat(0xfde68a), 0, -0.05, 0, false);

  // Scallop shell
  add(root, ball(0.32, 0.16, 0.24), mat(0xfda4af), 1.85, 0.04, 1.15);

  // Branching coral formations
  const coralPink = mat(0xfb7185);
  const coralLav = mat(0xa78bfa);
  [[-2.35, -0.7, coralPink], [2.35, -0.65, coralLav]].forEach(([x, z, cMat]) => {
    const cg = group(root, x, -0.04, z);
    add(cg, taper([[0, 0, 0], [0, 0.85, 0], [0.05, 1.5, 0]], 0.15, 0.08), cMat);
    add(cg, taper([[0, 0.55, 0], [-0.42, 1.05, 0.1]], 0.11, 0.06), cMat);
    add(cg, taper([[0, 0.75, 0], [0.38, 1.2, -0.08]], 0.1, 0.055), cMat);
  });

  // Swaying kelp fronds
  const kelpMat = mat(0x10b981);
  const kelps = [[-1.85, -1.1], [1.85, -1.1]].map(([x, z], i) => {
    const k = add(root, taper([[0, 0, 0], [0.12, 0.7, 0], [-0.1, 1.4, 0], [0.08, 2.05, 0]], 0.08, 0.03), kelpMat, x, -0.04, z);
    k.userData = { phase: i * 1.8 };
    return k;
  });

  // Rising habitat bubbles
  const habBubbleGeo = ball(0.11, 0.11, 0.11);
  const habBubbleMat = flat(0x7dd3fc, 0.55);
  const habBubbles = Array.from({ length: 10 }, (_, i) => {
    const b = add(root, habBubbleGeo, habBubbleMat, Math.sin(i * 4.7) * 2.7, 0.4 + (i % 5) * 0.6, -1.2 + Math.cos(i * 3.3) * 0.8, true);
    b.userData = { o: i / 10, x0: b.position.x, z0: b.position.z, s: 0.6 + (i % 3) * 0.4 };
    return b;
  });

  // --- Ollie the Kraken ---
  const kraken = group(root);

  const bodyMat = mat(0x14b8a6);
  const bodyLight = mat(0x5eead4);
  const finMat = mat(0xfb7185);
  const suckerMat = mat(0xfde68a);
  const skirtMat = mat(0xccfbf1);

  // Mantle base skirt
  const skirt = add(kraken, ball(0.82, 0.42, 0.78), skirtMat, 0, 0.52, 0);

  // 8 Articulated curling tentacles
  const tentacles = Array.from({ length: 8 }, (_, idx) => {
    const ang = (idx / 8) * Math.PI * 2 + Math.PI / 8;
    const segs = Array.from({ length: 10 }, (_, i) => {
      const r = 0.22 - i * 0.015;
      const seg = add(kraken, ball(r, r, r * 1.3), bodyMat);
      if (i > 1 && i < 8 && i % 2 === 0) {
        add(seg, ball(r * 0.34, r * 0.25, r * 0.34), suckerMat, 0, -r * 0.86, 0, false);
      }
      return seg;
    });
    const curve = new THREE.CubicBezierCurve3(
      V(Math.cos(ang) * 0.62, 0.6, Math.sin(ang) * 0.62),
      V(Math.cos(ang) * 1.15, 0.45, Math.sin(ang) * 1.15),
      V(Math.cos(ang) * 1.65, 0.25, Math.sin(ang) * 1.65),
      V(Math.cos(ang) * 1.85, 0.28, Math.sin(ang) * 1.85)
    );
    return { ang, segs, curve };
  });
  const scratchTan = new THREE.Vector3();

  // Big bulbous kraken dome head
  const head = group(kraken, 0, 1.56, 0);
  add(head, ball(0.88, 0.92, 0.84), bodyMat, 0, 0.05, 0);
  add(head, ball(0.55, 0.42, 0.46), bodyLight, -0.18, 0.46, 0.34, false);

  // Ear fins
  const fins = [-1, 1].map((s) => {
    const f = add(head, ball(0.32, 0.22, 0.14), finMat, s * 0.94, 0.1, -0.05);
    f.rotation.z = s * 0.25;
    return f;
  });

  // Glowing golden crown spots
  add(head, ball(0.14, 0.1, 0.08), flat(0xfde047), 0, 0.72, 0.52, true);
  add(head, ball(0.085, 0.065, 0.06), flat(0xfde047), -0.34, 0.62, 0.54, true);
  add(head, ball(0.085, 0.065, 0.06), flat(0xfde047), 0.34, 0.62, 0.54, true);

  // Expressive amber eyes
  const eyes = [
    createCuteEye(kit, head, { x: -0.36, y: -0.08, z: 0.74, rx: 0.2, ry: 0.22, irisColor: 0xf59e0b, lidColor: 0x0d9488, rotY: -0.32 }),
    createCuteEye(kit, head, { x: 0.36, y: -0.08, z: 0.74, rx: 0.2, ry: 0.22, irisColor: 0xf59e0b, lidColor: 0x0d9488, rotY: 0.32 })
  ];
  const brows = [-1, 1].map((s) => {
    const b = add(head, new THREE.BoxGeometry(0.32, 0.075, 0.09), dk, s * 0.36, 0.2, 0.82, false);
    b.rotation.z = s * 0.26;
    b.visible = false;
    return b;
  });

  // Mouth cavity + tongue
  const mouth = group(head, 0, -0.44, 0.72);
  add(mouth, ball(0.22, 0.15, 0.12), flat(0x7f1d1d), 0, 0, 0, true);
  add(mouth, ball(0.12, 0.06, 0.08), finMat, 0, -0.07, 0.06, false);

  const sleepBubble = createSleepBubble(kit, head, 0.22, -0.38, 0.92, 0xccfbf1);

  // Roar FX: electric aqua rings + rising bubble blast
  const rings = createRingFx(kraken, [0x38bdf8, 0x5eead4, 0xbae6fd], 1.9, 1.0);
  const blasts = createBurstParticles(kraken, 48, new THREE.SphereGeometry(0.11, 10, 8), [0xe0f2fe, 0x7dd3fc, 0x2dd4bf, 0x0284c7], 6);
  const zFx = createZSprites(root, '#99f6e4');

  const anim = createPoseState(POSES);
  const phase = { b: 0, w: 0 };

  function update({ dt, elapsed, state, meter, vol, threshold, reducedMotion = false }) {
    const s = STATE_INDEX[state] ?? 0;
    const m = stepPoses(anim, POSES, s, meter, elapsed, dt);
    const awake = s === 2;
    const ratio = Math.min(1.6, vol / Math.max(10, threshold || 60));

    phase.b += dt * anim.bs;
    phase.w += dt * anim.ws;
    const br = Math.sin(phase.b);
    const shakeMult = reducedMotion ? 0.25 : 1;
    const shake = awake ? Math.sin(elapsed * 30) * 0.025 * shakeMult : 0;

    skirt.scale.set(1 + br * anim.ba * 0.4, 1 + br * anim.ba, 1 + br * anim.ba * 0.4);
    head.position.set(shake, anim.hy + br * 0.08, 0);
    head.scale.set(1 + br * anim.ba * 0.35, 1 + br * anim.ba * 0.55, 1 + br * anim.ba * 0.35);
    head.rotation.set(
      s === 0 ? 0.14 : s === 1 ? -0.02 : -0.08,
      s === 1 ? Math.sin(elapsed * 1.4) * 0.25 : 0,
      Math.sin(elapsed * 1.2) * (awake ? 0.08 : 0.04)
    );

    fins.forEach((f, i) => {
      const side = i === 0 ? -1 : 1;
      f.rotation.z = side * (0.25 + Math.sin(phase.w * 0.7) * (awake ? 0.35 : 0.1));
    });

    for (let i = 0; i < tentacles.length; i++) {
      const { ang, segs, curve } = tentacles[i];
      const wave = Math.sin(phase.w + i * 0.9) * anim.wa;
      const sway = Math.cos(phase.w * 0.8 + i * 1.1) * anim.wa * 0.35;
      const rMid = 1.18 + anim.lift * 0.14;
      const rTip = 1.82 + Math.abs(wave) * 0.25;
      const tipY = Math.max(0.18, 0.22 + anim.lift + wave * (awake ? 0.65 : 0.3));
      curve.v0.set(Math.cos(ang) * 0.62, head.position.y - 0.96, Math.sin(ang) * 0.62);
      curve.v1.set(Math.cos(ang + sway) * rMid, 0.48 + anim.lift * 0.25, Math.sin(ang + sway) * rMid);
      curve.v2.set(Math.cos(ang - sway * 0.8) * (rTip * 0.92), tipY * 0.62, Math.sin(ang - sway * 0.8) * (rTip * 0.92));
      curve.v3.set(Math.cos(ang + sway * 0.4) * rTip, tipY, Math.sin(ang + sway * 0.4) * rTip);
      layChain(segs, curve, scratchTan);
    }

    kelps.forEach((k) => {
      k.rotation.z = Math.sin(elapsed * 1.4 + k.userData.phase) * 0.08;
    });

    habBubbles.forEach((b) => {
      const k = (elapsed * 0.28 + b.userData.o) % 1;
      b.position.set(b.userData.x0 + Math.sin(elapsed * 2 + b.userData.o * 9) * 0.14, 0.2 + k * 3.4, b.userData.z0);
      b.scale.setScalar(b.userData.s * (0.65 + k * 0.45));
    });

    applyEyelidClose(eyes, anim.close);
    brows[0].visible = awake;
    brows[1].visible = awake;
    mouth.visible = awake || s === 1;
    mouth.scale.setScalar(awake ? 1.0 + Math.min(0.35, ratio * 0.2) : 0.55);

    sleepBubble.visible = s === 0;
    if (s === 0) sleepBubble.scale.setScalar(0.82 + (Math.sin(phase.b) * 0.5 + 0.5) * 0.42);

    rings.update(elapsed, awake, 0, head.position.y - 0.06, 0.95, 1.05, 2.6);
    blasts.updateRadial(elapsed, awake, 0, head.position.y - 0.1, 0.8, 2.5, 1.1);
    zFx.update(elapsed, s === 0, 1.25, 1.85, 1.4);
  }

  function dispose() {
    zFx.dispose();
    kit.disposeObject(root);
  }

  update({ dt: 0, elapsed: 0, state: 'sleeping', meter: 0, vol: 0, threshold: 60 });
  return { root, update, dispose };
}
