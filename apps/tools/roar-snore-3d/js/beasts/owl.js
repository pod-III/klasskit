/**
 * Voice Meter 3D — Luna the Moon Owl & Moonlit Hollow Habitat
 */
import * as THREE from 'three';
import {
  STATE_INDEX,
  createPoseState,
  stepPoses,
  createZSprites,
  createRingFx,
  createBurstParticles,
  createCuteEye,
  applyEyelidClose,
  createSleepBubble
} from './shared.js';

const POSES = {
  bs:      [1.35, 3.6, 7.2],
  ba:      [0.055, 0.04, 0.06],
  hy:      [1.92, 2.15, 2.38],
  headRot: [0.1, 0.0, -0.06],
  wingOut: [0.68, 0.15, -0.34],
  wingFlp: [0.04, 0.14, 0.32],
  ws:      [1.2, 3.2, 7.5],
  beak:    [0.0, 0.22, 0.68],
  close:   [1.0, 0.45, 0.0]
};

export function createOwlBeast(kit) {
  const { add, group, ball, cone, taper, plate, mat, flat, dk } = kit;
  const root = new THREE.Group();
  root.name = 'luna-moonlit-hollow';

  // --- Moonlit Hollow Habitat ---
  const bark = mat(0x78350f);
  const barkDark = mat(0x451a03);
  const branchGeo = taper(
    [[-3.2, 0.32, -0.35], [-1.4, 0.16, 0.05], [0.2, 0.22, 0.12], [1.8, 0.14, 0.02], [3.3, 0.42, -0.4]],
    0.34,
    0.26
  );
  add(root, branchGeo, bark);
  add(root, taper([[1.65, 0.18, 0.02], [2.4, 0.85, -0.2]], 0.14, 0.05), barkDark);
  // Branch leaves
  const leafMat = mat(0x10b981);
  [[-2.55, 0.65, -0.15, 0.45], [-2.15, 0.56, 0.22, -0.3], [2.5, 0.92, -0.18, -0.5]].forEach(([x, y, z, rz]) => {
    add(root, ball(0.32, 0.12, 0.18), leafMat, x, y, z).rotation.z = rz;
  });

  // Glowing harvest moon
  const moon = group(root, 2.4, 3.0, -2.5);
  add(moon, ball(0.68, 0.68, 0.25), flat(0xfef08a));
  add(moon, ball(0.14, 0.14, 0.06), flat(0xfde047), -0.2, 0.18, 0.23, false);
  add(moon, ball(0.09, 0.09, 0.05), flat(0xfde047), 0.24, -0.16, 0.23, false);

  // Twinkling stars
  const starGeo = new THREE.OctahedronGeometry(0.06);
  const starMat = flat(0xe0e7ff);
  const stars = Array.from({ length: 16 }, (_, i) =>
    add(root, starGeo, starMat, Math.sin(i * 5.9) * 3.8, 1.9 + Math.abs(Math.cos(i * 3.3)) * 2.1, -2.3 - (i % 3) * 0.4, false)
  );

  // --- Luna the Moon Owl ---
  const owl = group(root, 0, 0.28, 0.06);
  const plum = mat(0x6366f1);
  const plumLight = mat(0x818cf8);
  const plumDark = mat(0x3730a3);
  const bellyMat = mat(0xfde68a);
  const creamMat = mat(0xeef2ff);
  const beakMat = mat(0xfbbf24);
  const talonMat = mat(0xf59e0b);

  // Plump upright body
  const chest = group(owl, 0, 1.0, 0);
  add(chest, ball(0.86, 0.94, 0.78), plum);
  add(chest, ball(0.62, 0.68, 0.56), bellyMat, 0, -0.08, 0.34, false);
  // Subtle scalloped feather rows & gold moon crest
  [0.14, -0.14, -0.4].forEach((y, row) => {
    const count = row === 2 ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const ox = (i - (count - 1) / 2) * 0.3;
      add(chest, ball(0.11, 0.06, 0.05), talonMat, ox, y, 0.88 - Math.abs(ox) * 0.25, false);
    }
  });
  add(chest, ball(0.11, 0.11, 0.05), flat(0xfde047), 0, 0.42, 0.84, true);

  // Tail fan behind branch
  const tail = group(owl, 0, 0.32, -0.58);
  [-0.3, 0, 0.3].forEach((ang, i) => {
    const f = add(tail, ball(0.18, 0.48, 0.09), i === 1 ? plumLight : plumDark, Math.sin(ang) * 0.34, -0.22, 0);
    f.rotation.z = ang;
  });

  // Perched talons
  [-0.34, 0.34].forEach((x) => {
    const foot = group(owl, x, 0.16, 0.16);
    [-0.1, 0, 0.1].forEach((tx) => {
      add(foot, ball(0.065, 0.09, 0.16), talonMat, tx, 0, 0.08);
    });
  });

  // SVG-extruded multi-feather owl wings (cradle neatly beside torso, spread wide when roaring)
  const wingPath = 'M0 0 C-95 -40 -195 -10 -240 60 C-215 90 -185 88 -165 72 C-155 110 -120 112 -102 90 C-86 122 -48 118 -34 90 C-18 82 -4 62 0 40';
  const wings = [-1, 1].map((s) => {
    const mount = group(owl, -s * 0.72, 1.5, 0.08);
    mount.scale.x = s;
    const wing = group(mount);
    plate(wing, wingPath, 0, 0, plumDark);
    add(wing, ball(0.32, 0.52, 0.12), plumLight, -0.5, -0.28, 0.08).rotation.z = -0.55;
    return { mount, wing, side: s };
  });

  // Owl head + facial discs + ear tufts + beak
  const head = group(owl, 0, 1.95, 0.14);
  add(head, ball(0.76, 0.62, 0.62), plum);
  [-1, 1].forEach((s) => {
    // Facial disc
    add(head, ball(0.36, 0.34, 0.12), creamMat, s * 0.28, 0.02, 0.52, true);
    // Ear tufts
    const tuft = group(head, s * 0.52, 0.44, 0.08);
    tuft.rotation.z = -s * 0.52;
    add(tuft, cone(0.18, 0.58), plumDark, 0, 0.24, 0);
    add(tuft, cone(0.08, 0.32), flat(0xfde047), 0, 0.28, 0.11, false);
    // Blush cheeks
    add(head, ball(0.11, 0.06, 0.04), flat(0xfb7185, 0.5), s * 0.52, -0.16, 0.46, false);
  });

  // Big golden eyes
  const eyes = [
    createCuteEye(kit, head, { x: -0.28, y: 0.04, z: 0.6, rx: 0.2, ry: 0.21, irisColor: 0xf59e0b, lidColor: 0x818cf8, rotY: -0.16 }),
    createCuteEye(kit, head, { x: 0.28, y: 0.04, z: 0.6, rx: 0.2, ry: 0.21, irisColor: 0xf59e0b, lidColor: 0x818cf8, rotY: 0.16 })
  ];

  // Brows
  const brows = [-1, 1].map((s) => {
    const b = add(head, new THREE.BoxGeometry(0.3, 0.07, 0.08), dk, s * 0.28, 0.29, 0.64, false);
    b.rotation.z = s * 0.26;
    b.visible = false;
    return b;
  });

  // Hinged yellow beak
  add(head, cone(0.15, 0.3), beakMat, 0, -0.1, 0.72).rotation.x = Math.PI * 0.58;
  const lowerBeak = group(head, 0, -0.18, 0.62);
  add(lowerBeak, cone(0.11, 0.22), talonMat, 0, -0.04, 0.1).rotation.x = Math.PI * 0.68;

  const sleepBubble = createSleepBubble(kit, head, 0.22, -0.22, 0.8, 0xe0e7ff);

  // Roar FX: golden & periwinkle hoot rings + starburst sparks
  const rings = createRingFx(owl, [0xfde047, 0x818cf8, 0xe0e7ff], 1.9, 1.0);
  const sparks = createBurstParticles(owl, 36, new THREE.OctahedronGeometry(0.1, 0), [0xfefce8, 0xfde047, 0xa5b4fc, 0x6366f1], 4);
  const zFx = createZSprites(root, '#e0e7ff');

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
    const shake = awake ? Math.sin(elapsed * 32) * 0.02 * shakeMult : 0;

    chest.scale.set(1 + br * anim.ba * 0.6, 1 + br * anim.ba, 1);
    head.position.set(shake, anim.hy + br * 0.05, 0.14);
    head.rotation.set(
      anim.headRot,
      s === 1 ? Math.sin(elapsed * 1.45) * 0.34 : 0,
      s === 0 ? 0.12 : 0
    );

    const flap = Math.sin(phase.w) * anim.wingFlp;
    wings.forEach(({ mount, wing }) => {
      // Positive z drops the left-pointing wing beside the body; negative z lifts it wide open
      mount.rotation.set(0, 0, 0);
      wing.rotation.set(0, 0, anim.wingOut + flap);
      wing.scale.setScalar(awake ? 1.12 : 0.92);
    });

    applyEyelidClose(eyes, anim.close);
    brows[0].visible = awake;
    brows[1].visible = awake;
    lowerBeak.rotation.x = anim.beak * (awake ? 0.85 + Math.min(0.25, ratio * 0.15) : 1);

    sleepBubble.visible = s === 0;
    if (s === 0) sleepBubble.scale.setScalar(0.82 + (Math.sin(phase.b) * 0.5 + 0.5) * 0.4);

    rings.update(elapsed, awake, 0, head.position.y - 0.05, 0.95, 1.0, 2.7);
    sparks.updateRadial(elapsed, awake, 0, head.position.y, 0.65, 2.4, 0.55);
    zFx.update(elapsed, s === 0, 1.0, 2.15, 1.25);

    for (let i = 0; i < stars.length; i++) {
      stars[i].scale.setScalar(0.75 + 0.5 * Math.sin(elapsed * 2.2 + i));
    }
  }

  function dispose() {
    zFx.dispose();
    kit.disposeObject(root);
  }

  update({ dt: 0, elapsed: 0, state: 'sleeping', meter: 0, vol: 0, threshold: 60 });
  return { root, update, dispose };
}
