/**
 * Voice Meter 3D — Leo the Lion (True Feline Proportions, Zero Fire)
 * Keeps Ember's articulated multi-part rig strength (ribcage, waist, haunches,
 * 4 jointed legs, hinged jaw, curved tail), redesigned from the ground up as a
 * genuine broad-shouldered African lion with a boxy feline muzzle, lush rounded
 * layered mane, tucked sphinx sleep pose, and acoustic shockwave roar rings.
 */
import * as THREE from 'three';
import { V } from '../toon.js';
import {
  STATE_INDEX,
  createPoseState,
  stepPoses,
  createZSprites,
  createRingFx,
  createCuteEye,
  applyEyelidClose
} from './shared.js';

// Pose table: [sleeping, stirring, awake]
const POSES = {
  bs:      [1.25, 3.4, 7.2],
  ba:      [0.045, 0.032, 0.052],
  chestY:  [0.72, 1.02, 1.18],
  hx:      [0.06, 0.04, 0.0],
  hy:      [0.56, 1.48, 2.02],
  hz:      [1.56, 1.44, 1.32],
  pitch:   [0.14, 0.02, -0.18],
  turn:    [-0.1, 0.0, 0.14],
  maneS:   [0.98, 1.03, 1.1],
  ts:      [0.8, 2.2, 5.0],
  ta:      [0.14, 0.36, 0.7],
  open:    [0.0, 0.14, 0.86],
  close:   [1.0, 0.42, 0.0],
  earBack: [0.12, 0.0, -0.28]
};

export function createLionBeast(kit) {
  const { add, group, ball, cone, taper, mat, flat, dk } = kit;
  const root = new THREE.Group();
  root.name = 'leo-twilight-savanna';

  // --- Stepped Pride Rock & Twilight Savanna Habitat ---
  const rockBase = mat(0x78716c);
  const rockMid = mat(0xa8a29e);
  const rockTop = mat(0xd6d3d1);

  add(root, new THREE.CylinderGeometry(2.85, 3.18, 0.44, 10), rockBase, 0, -0.3, 0);
  add(root, new THREE.CylinderGeometry(2.55, 2.8, 0.12, 10), rockMid, 0, -0.05, 0);
  add(root, new THREE.DodecahedronGeometry(0.55).scale(1.8, 0.42, 1.1), rockBase, -2.0, -0.22, 0.95).rotation.y = 0.4;
  add(root, new THREE.DodecahedronGeometry(0.45).scale(1.6, 0.36, 1.0), rockBase, 2.15, -0.22, 0.65).rotation.y = -0.3;
  add(root, new THREE.DodecahedronGeometry(0.32).scale(1.4, 0.5, 1.1), rockTop, 1.85, 0.02, 1.18).rotation.y = 0.5;
  add(root, new THREE.DodecahedronGeometry(0.26).scale(1.3, 0.42, 1.0), rockMid, -1.65, 0.01, 1.38).rotation.y = -0.4;

  // Sculpted Serengeti Acacia Tree
  const bark = mat(0x78350f);
  const barkLight = mat(0x92400e);
  const canopyDark = mat(0x047857);
  const canopyMid = mat(0x059669);
  const canopyLight = mat(0x10b981);

  const tree = group(root, -2.35, -0.04, -1.15);
  add(tree, taper([[0, 0, 0], [0.14, 0.65, 0.04], [0.06, 1.4, 0], [0.02, 2.15, -0.02]], 0.19, 0.095), bark);
  add(tree, taper([[0.08, 1.25, 0.02], [-0.55, 1.78, 0.14], [-0.88, 2.02, 0.18]], 0.09, 0.038), barkLight);
  add(tree, taper([[0.05, 1.38, 0], [0.62, 1.88, -0.08], [0.95, 2.08, -0.1]], 0.085, 0.036), barkLight);
  add(tree, taper([[0.04, 1.55, 0], [-0.15, 2.15, -0.22]], 0.075, 0.034), barkLight);
  add(tree, ball(1.05, 0.18, 0.56), canopyDark, 0.04, 2.22, -0.02);
  add(tree, ball(0.86, 0.14, 0.44), canopyMid, 0.04, 2.31, 0.0, false);
  add(tree, ball(0.62, 0.14, 0.4), canopyMid, -0.78, 2.05, 0.16);
  add(tree, ball(0.55, 0.13, 0.36), canopyLight, 0.82, 2.12, -0.08);

  // Savanna grass tufts
  const grassDark = mat(0x4d7c0f);
  const grassMid = mat(0x65a30d);
  const grassGold = mat(0xa16207);
  const bladeTall = cone(0.042, 0.56);
  const bladeShort = cone(0.035, 0.38);
  [[2.08, 0.82], [-1.92, 1.15], [-2.28, -0.35]].forEach(([gx, gz], idx) => {
    const tuft = group(root, gx, 0.08, gz);
    [-0.42, -0.18, 0.05, 0.28, 0.52].forEach((ang, bi) => {
      const m = bi % 3 === 0 ? grassDark : bi % 3 === 1 ? grassMid : grassGold;
      const g = bi % 2 === 0 ? bladeTall : bladeShort;
      const b = add(tuft, g, m, (bi - 2) * 0.065, bi % 2 === 0 ? 0.12 : 0.04, (bi % 2) * 0.04 - 0.02);
      b.rotation.z = ang + (idx % 2) * 0.08;
      b.rotation.x = (bi - 2) * 0.08;
    });
  });

  // Clean extruded Crescent Moon
  const moonShape = new THREE.Shape();
  moonShape.absarc(0, 0, 0.44, 0.55, Math.PI * 2 - 0.85, false);
  const innerEnd = { x: 0.44 * Math.cos(0.55), y: 0.44 * Math.sin(0.55) };
  moonShape.quadraticCurveTo(0.06, -0.02, innerEnd.x, innerEnd.y);
  const moonGeo = new THREE.ExtrudeGeometry(moonShape, { depth: 0.1, bevelEnabled: false });
  moonGeo.center();
  add(group(root, 2.55, 3.28, -2.35), moonGeo, flat(0xfde047));

  const starGeo = new THREE.OctahedronGeometry(0.05);
  const starMat = flat(0xfef08a);
  const stars = Array.from({ length: 16 }, (_, i) =>
    add(
      root,
      starGeo,
      starMat,
      Math.sin(i * 6.7) * 3.9,
      2.2 + Math.abs(Math.cos(i * 2.9)) * 1.9,
      -2.2 - (i % 3) * 0.35,
      false
    )
  );

  // --- Authentic Proportions African Lion (Leo) ---
  const lion = group(root);
  lion.rotation.y = 0.46;

  const fur = mat(0xdc9a36);       // warm tawny-gold lion coat
  const furLight = mat(0xf0c76e);  // sunlit flank & paw highlight
  const belly = mat(0xf8e7be);     // pale cream underbelly & whisker pads
  const maneDeep = mat(0x5c260e);  // rich dark espresso-mahogany under-mane
  const maneDark = mat(0x8a3812);  // burnt chestnut mane body
  const maneMid = mat(0xb85118);   // warm copper-russet outer mane
  const maneHi = mat(0xd97324);    // sunlit golden-amber mane highlight
  const noseMat = mat(0x5c260e);   // authentic dark lion nose
  const innerMouth = flat(0x7f1d1d);
  const tongueMat = mat(0xf43f5e);
  const bone = mat(0xf1f5f9);
  const earBackMat = mat(0x452010);
  const earInnerMat = mat(0xdab092);

  // Muscular high-shouldered torso (true lion barrel chest + tucked waist + solid haunches)
  const chest = group(lion, 0, 0.72, 0.0);
  add(chest, ball(0.68, 0.62, 0.86), fur, 0, 0.08, 0.22);          // deep barrel ribcage
  add(chest, ball(0.56, 0.42, 0.78), belly, 0, -0.26, 0.22, false); // cream chest belly
  // Broad muscular shoulder hump (iconic lion silhouette!)
  add(chest, ball(0.62, 0.48, 0.56), fur, 0, 0.36, 0.48);
  // Subtle athletic waist tapering toward pelvis
  add(chest, ball(0.49, 0.46, 0.72), fur, 0, -0.02, -0.46);
  add(chest, ball(0.38, 0.28, 0.58), belly, 0, -0.26, -0.42, false);
  // Muscular rounded hindquarters / pelvis
  add(chest, ball(0.56, 0.52, 0.64), fur, 0, -0.04, -0.84);

  // Rich chest-mane apron draped smoothly between the shoulders (blends neck & chest)
  const chestMane = group(chest, 0, 0.2, 0.82);
  add(chestMane, ball(0.56, 0.48, 0.38), maneDeep, 0, -0.04, 0.02);
  add(chestMane, ball(0.46, 0.44, 0.3), maneDark, 0, -0.18, 0.12);
  add(chestMane, ball(0.28, 0.32, 0.22), maneMid, 0, -0.34, 0.16);
  [-0.36, 0.36].forEach((sx) => {
    add(chestMane, ball(0.32, 0.42, 0.32), maneDark, sx, 0.08, -0.08);
  });

  // 4 Sturdy Multi-Jointed Lion Legs (front paws stretch forward cleanly in sphinx sleep!)
  const foreLegs = [-1, 1].map((s) => {
    const leg = group(lion, s * 0.52, 0, 0.62);
    const upper = add(leg, ball(0.26, 0.5, 0.3), fur, 0, 0.58, -0.04);
    const lower = group(leg, s * 0.02, 0.3, 0.08);
    add(lower, ball(0.185, 0.32, 0.2), furLight, 0, -0.02, 0.04);
    // Broad rounded cat paw with 4 plump toes
    const paw = group(leg, s * 0.02, 0.08, 0.32);
    add(paw, ball(0.25, 0.12, 0.34), furLight, 0, 0, 0);
    [-0.12, -0.04, 0.04, 0.12].forEach((tx) => {
      add(paw, ball(0.068, 0.065, 0.095), furLight, tx, -0.015, 0.26, false);
    });
    return { leg, upper, lower, paw };
  });

  const hindLegs = [-1, 1].map((s) => {
    const leg = group(lion, s * 0.58, 0, -0.82);
    const thigh = add(leg, ball(0.29, 0.48, 0.38), fur, 0, 0.54, -0.02);
    thigh.rotation.x = 0.35;
    add(leg, ball(0.175, 0.34, 0.2), furLight, s * 0.02, 0.26, 0.08).rotation.x = -0.22;
    const paw = group(leg, s * 0.02, 0.08, 0.24);
    add(paw, ball(0.23, 0.115, 0.31), furLight, 0, 0, 0);
    [-0.1, -0.03, 0.04, 0.11].forEach((tx) => {
      add(paw, ball(0.062, 0.06, 0.085), furLight, tx, -0.015, 0.22, false);
    });
    return leg;
  });

  // Sleek continuous Lion Tail (smooth overlapped tapered tube segments + soft teardrop tuft)
  const tailGeo = new THREE.SphereGeometry(1, 20, 14);
  const tail = Array.from({ length: 16 }, (_, i) => {
    const r = 0.11 - i * 0.0022;
    const seg = add(lion, tailGeo.clone().scale(r, r, r * 2.2), fur, 0, 0, 0, false);
    // Single thin outer contour on tail segments avoids beaded black rings
    seg.add(new THREE.Mesh(seg.geometry, kit.ink));
    return seg;
  });
  const tailTuft = group(lion);
  add(tailTuft, ball(0.145, 0.145, 0.26), maneDeep, 0, 0, 0.12);
  add(tailTuft, ball(0.11, 0.11, 0.2), maneDark, 0, 0.01, 0.28, false);

  const tailCurve = new THREE.CubicBezierCurve3(
    V(0, 0.62, -1.2),
    V(-0.45, 0.2, -2.15),
    V(-1.85, 0.18, -1.1),
    V(-1.65, 0.24, 0.35)
  );
  const scratchTan = new THREE.Vector3();

  // --- Sculpted Lion Head + Lush Rounded Layered Mane ---
  const head = group(lion, 0.06, 0.56, 1.56);

  // Thick short muscular neck hidden smoothly inside the mane collar
  const neckBridge = add(head, ball(0.46, 0.46, 0.52), maneDeep, 0, -0.1, -0.44);
  neckBridge.scale.set(1.06, 1.0, 1.12);

  // Lush Rounded 3-Layer Mane (soft organic sculpted tufts, zero dragon spikes!)
  const mane = group(head, 0, 0.04, -0.18);
  add(mane, ball(0.76, 0.72, 0.62), maneDeep, 0, -0.02, -0.26);

  const lockBig = ball(0.32, 0.42, 0.34);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const isBottom = Math.sin(ang) < -0.3;
    const radX = isBottom ? 0.5 : 0.6;
    const radY = isBottom ? 0.58 : 0.56;
    const m = i % 3 === 0 ? maneDeep : i % 3 === 1 ? maneDark : maneMid;
    const tuft = add(mane, lockBig, m, Math.cos(ang) * radX, Math.sin(ang) * radY, -0.14);
    tuft.rotation.z = ang + Math.PI * 0.5;
    tuft.rotation.x = 0.25;
  }
  const lockFront = ball(0.24, 0.32, 0.26);
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2 + 0.15;
    const m = i % 2 === 0 ? maneMid : maneHi;
    const tuft = add(mane, lockFront, m, Math.cos(ang) * 0.49, Math.sin(ang) * 0.47, 0.06);
    tuft.rotation.z = ang + Math.PI * 0.5;
  }
  // Crown forelock & full rounded lion chin ruff
  add(mane, ball(0.24, 0.22, 0.22), maneHi, 0, 0.56, 0.22);
  add(mane, ball(0.22, 0.2, 0.2), maneMid, -0.2, 0.5, 0.2);
  add(mane, ball(0.22, 0.2, 0.2), maneMid, 0.2, 0.5, 0.2);
  add(mane, ball(0.28, 0.26, 0.24), maneDark, 0, -0.46, 0.18);

  // Broad Authentic Feline Skull (wide forehead, strong cheekbones, short heavy boxy muzzle)
  add(head, ball(0.47, 0.4, 0.44), fur, 0, 0.06, 0.08);
  [-1, 1].forEach((s) => {
    add(head, ball(0.24, 0.2, 0.24), fur, s * 0.34, -0.02, 0.22);
  });

  // Short, wide, deep boxy lion muzzle (NOT a skinny dragon snout!)
  add(head, ball(0.32, 0.22, 0.28), furLight, 0, -0.06, 0.44);
  add(head, ball(0.26, 0.15, 0.22), belly, 0, -0.14, 0.5);

  // Plump divided feline whisker pads
  [-1, 1].forEach((s) => {
    add(head, ball(0.165, 0.135, 0.16), belly, s * 0.135, -0.16, 0.58);
    // Fine dark curved whiskers
    add(head, taper([[s * 0.2, -0.14, 0.66], [s * 0.54, -0.08, 0.56]], 0.013, 0.006), dk, 0, 0, 0, false);
    add(head, taper([[s * 0.2, -0.18, 0.66], [s * 0.56, -0.19, 0.56]], 0.013, 0.006), dk, 0, 0, 0, false);
    add(head, taper([[s * 0.19, -0.22, 0.64], [s * 0.5, -0.29, 0.54]], 0.012, 0.006), dk, 0, 0, 0, false);
  });

  // Broad dark weathered feline nose
  const nose = add(head, ball(0.125, 0.09, 0.095), noseMat, 0, -0.06, 0.68);
  nose.scale.set(1.18, 0.9, 0.85);
  add(head, ball(0.042, 0.02, 0.022), flat(0xffffff, 0.6), -0.04, -0.02, 0.74, false);

  // Heavy hinged lower jaw, inner mouth, tongue & sharp fangs
  const jaw = group(head, 0, -0.22, 0.22);
  add(jaw, ball(0.24, 0.12, 0.28), belly, 0, -0.05, 0.28);
  add(jaw, ball(0.18, 0.11, 0.18), maneDark, 0, -0.14, 0.24); // subtle dark chin beard
  add(jaw, ball(0.14, 0.055, 0.2), tongueMat, 0, 0.01, 0.3, false);

  const mouthCavity = add(head, ball(0.2, 0.16, 0.2), innerMouth, 0, -0.2, 0.42, false);
  mouthCavity.visible = false;

  [-0.14, 0.14].forEach((tx) => {
    add(head, cone(0.036, 0.16), bone, tx, -0.24, 0.58).rotation.x = Math.PI;
    add(jaw, cone(0.03, 0.12), bone, tx * 0.86, 0.06, 0.42);
  });
  [-0.07, 0, 0.07].forEach((tx) => {
    add(head, cone(0.02, 0.065), bone, tx, -0.21, 0.64).rotation.x = Math.PI;
  });

  // Rounded lion ears nestled naturally in the mane with dark back tips
  const ears = [-1, 1].map((s) => {
    const e = group(head, s * 0.44, 0.4, 0.06);
    e.rotation.z = -s * 0.34;
    add(e, ball(0.155, 0.165, 0.085), fur);
    add(e, ball(0.115, 0.115, 0.055), earBackMat, 0, 0.04, -0.046, false);
    add(e, ball(0.095, 0.105, 0.048), earInnerMat, 0, -0.01, 0.052, false);
    return e;
  });

  // Expressive Golden-Amber Feline Eyes & Strong Brow Ridges
  const eyes = [
    createCuteEye(kit, head, {
      x: -0.24, y: 0.11, z: 0.42,
      rx: 0.105, ry: 0.095, rz: 0.065,
      irisColor: 0xd97706, lidColor: 0xdc9a36, rotY: -0.34, verticalPupil: true
    }),
    createCuteEye(kit, head, {
      x: 0.24, y: 0.11, z: 0.42,
      rx: 0.105, ry: 0.095, rz: 0.065,
      irisColor: 0xd97706, lidColor: 0xdc9a36, rotY: 0.34, verticalPupil: true
    })
  ];

  const brows = [-1, 1].map((s) =>
    add(head, taper([[s * 0.11, 0.22, 0.46], [s * 0.32, 0.25, 0.34]], 0.048, 0.022), maneDeep, 0, 0, 0, false)
  );

  // Pure Acoustic Roar FX (NO fire!): golden expanding soundwave rings + subtle sound arcs
  const rings = createRingFx(lion, [0xfef08a, 0xfbbf24, 0xf97316, 0xfde68a], 2.0, 1.9);

  // Gentle savanna golden dust/shimmer specks kicked up by the powerful roar (NOT flames!)
  const dustGeo = new THREE.OctahedronGeometry(0.075, 0);
  const dustMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.8, depthWrite: false });
  const dusts = Array.from({ length: 24 }, (_, i) => {
    const d = new THREE.Mesh(dustGeo, dustMat.clone());
    d.visible = false;
    d.userData = {
      o: (i * 0.6180339887) % 1,
      ang: (i / 24) * Math.PI * 2,
      rBase: 1.0 + (i % 4) * 0.32
    };
    lion.add(d);
    return d;
  });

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
    const shake = awake
      ? Math.sin(elapsed * 34) * 0.02 * shakeMult
      : s === 1
        ? Math.sin(elapsed * 22) * 0.008 * (1 + m) * shakeMult
        : 0;

    // Torso rises proudly from low sphinx sleep to standing tall when roaring
    chest.position.y = anim.chestY + br * 0.02;
    chest.scale.set(1 + br * anim.ba * 0.45, 1 + br * anim.ba, 1);

    // Front legs bend low in sphinx sleep and straighten powerfully when awake
    const standFactor = Math.max(0, Math.min(1, (anim.chestY - 0.72) / 0.46));
    foreLegs.forEach(({ upper, lower, paw }) => {
      upper.position.y = 0.46 + standFactor * 0.22;
      upper.rotation.x = -0.35 + standFactor * 0.2;
      lower.position.y = 0.2 + standFactor * 0.14;
      lower.position.z = 0.22 - standFactor * 0.14;
      paw.position.z = 0.56 - standFactor * 0.24;
    });
    hindLegs.forEach((leg) => {
      leg.position.y = standFactor * 0.08;
    });

    head.position.set(anim.hx + shake, anim.hy + br * 0.035, anim.hz);
    head.rotation.set(
      anim.pitch + (s === 1 ? Math.sin(elapsed * 2.5) * 0.04 : 0),
      anim.turn + (s === 1 ? Math.sin(elapsed * 1.4) * 0.22 : 0),
      0.08 * anim.close
    );
    mane.scale.setScalar(anim.maneS + (awake ? Math.sin(elapsed * 12) * 0.025 : br * 0.01));

    const wag = Math.sin(phase.t) * anim.ta;
    tailCurve.v0.set(0, anim.chestY - 0.06, -1.2);
    tailCurve.v2.set(-1.95 + wag * 0.35, 0.22 + (awake ? 0.28 : 0), -1.1 + wag * 0.4);
    tailCurve.v3.set(-1.65 + wag, 0.26 + (awake ? Math.abs(wag) * 0.75 : 0), 0.38);

    const last = tail.length - 1;
    for (let i = 0; i <= last; i++) {
      const u = i / last;
      tailCurve.getPointAt(u, tail[i].position);
      tailCurve.getTangentAt(u, scratchTan);
      tail[i].quaternion.setFromUnitVectors(V(0, 0, 1), scratchTan);
    }
    tailTuft.position.copy(tail[last].position);
    tailTuft.quaternion.copy(tail[last].quaternion);

    ears[0].rotation.x = anim.earBack;
    ears[1].rotation.x = anim.earBack;
    applyEyelidClose(eyes, anim.close);
    brows[0].rotation.z = awake ? -0.18 : 0;
    brows[1].rotation.z = awake ? 0.18 : 0;

    jaw.rotation.x = anim.open * (awake ? 0.9 + Math.min(0.2, ratio * 0.14) : 1);
    mouthCavity.visible = awake || s === 1;

    // Pure acoustic shockwave roar rings (NO dragon fire!)
    const q = head.position;
    rings.update(elapsed, awake, q.x, q.y - 0.08, q.z + 0.78, 0.95, 2.7);

    // Subtle ground savanna dust puffs rising around Pride Rock during roar
    for (let i = 0; i < dusts.length; i++) {
      const d = dusts[i];
      d.visible = awake;
      if (!awake) continue;
      const k = (elapsed * 0.9 + d.userData.o) % 1;
      const r = d.userData.rBase + k * 0.95;
      d.position.set(
        Math.cos(d.userData.ang) * r,
        0.16 + k * 0.7,
        Math.sin(d.userData.ang) * r * 0.65 + 0.2
      );
      d.scale.setScalar(0.6 + k * 1.15);
      d.material.opacity = (1 - k) * 0.6;
      d.rotation.set(elapsed * 2, elapsed * 1.5, 0);
    }

    zFx.update(elapsed, s === 0, 1.35, 1.0, 1.7);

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
