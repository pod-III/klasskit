/**
 * Voice Meter 3D — Kira the Tiger (True Feline Proportions, Zero Mane & Zero Fire)
 * Built on the same realistic big-cat articulated anatomy as Leo (barrel chest,
 * high shoulders, tapered waist, haunches, 4 jointed legs, boxy feline muzzle,
 * hinged jaw with fangs, sleek continuous tail), styled with sleek striped coat,
 * iconic white cheek ruffs, forehead "King" stripes, white ear spots, sphinx
 * sleep pose, and pure jade-emerald acoustic shockwave roar rings.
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

// Pose table: [sleeping, stirring, awake] — compact neck tucked neatly into shoulders
const POSES = {
  bs:      [1.3, 3.6, 7.4],
  ba:      [0.04, 0.028, 0.046],
  chestY:  [0.64, 0.96, 1.12],
  hx:      [0.04, 0.02, 0.0],
  hy:      [0.48, 1.24, 1.54],
  hz:      [1.34, 1.24, 1.12],
  pitch:   [0.14, 0.02, -0.14],
  turn:    [-0.1, 0.0, 0.14],
  ts:      [0.85, 2.4, 5.4],
  ta:      [0.16, 0.4, 0.78],
  open:    [0.0, 0.14, 0.8],
  close:   [1.0, 0.42, 0.0],
  earBack: [0.12, 0.0, -0.3]
};

export function createTigerBeast(kit) {
  const { add, group, ball, cone, taper, mat, flat, dk } = kit;
  const root = new THREE.Group();
  root.name = 'kira-bamboo-shrine';

  // --- Stepped Carved Stone Dais & Misty Bamboo Shrine Habitat ---
  const stoneBase = mat(0x64748b);
  const stoneMid = mat(0x94a3b8);
  const stoneTop = mat(0xcbd5e1);
  const mossMat = mat(0x059669);

  add(root, new THREE.CylinderGeometry(2.85, 3.16, 0.44, 10), stoneBase, 0, -0.3, 0);
  add(root, new THREE.CylinderGeometry(2.55, 2.8, 0.12, 10), stoneMid, 0, -0.05, 0);
  add(root, new THREE.CylinderGeometry(2.35, 2.48, 0.04, 10), stoneTop, 0, 0.015, 0, false);

  // Subtle shrine edge stones & moss accents
  add(root, new THREE.DodecahedronGeometry(0.42).scale(1.4, 0.48, 1.0), stoneBase, -2.0, -0.2, 1.05).rotation.y = 0.35;
  add(root, new THREE.DodecahedronGeometry(0.32).scale(1.3, 0.44, 1.0), stoneMid, 1.92, 0.0, 1.15).rotation.y = -0.35;
  add(root, ball(0.28, 0.08, 0.22), mossMat, -1.75, 0.04, 1.48);
  add(root, ball(0.22, 0.07, 0.18), mossMat, 1.68, 0.05, 1.32);

  // Tall jointed emerald bamboo stalks with angled leaf clusters
  const bambooMat = mat(0x10b981);
  const bambooDark = mat(0x059669);
  const bambooLight = mat(0x34d399);
  const leafGeo = ball(0.3, 0.055, 0.11);

  [
    [-2.48, -0.68, 3.7, 0.05],
    [-2.08, -1.2, 3.1, -0.04],
    [2.48, -0.58, 3.55, -0.05],
    [2.02, -1.22, 2.95, 0.04]
  ].forEach(([x, z, h, tilt]) => {
    const sg = group(root, x, -0.08, z);
    sg.rotation.z = tilt;
    add(sg, new THREE.CylinderGeometry(0.105, 0.125, h, 8), bambooMat, 0, h / 2, 0);
    for (let y = 0.72; y < h; y += 0.82) {
      add(sg, new THREE.CylinderGeometry(0.14, 0.14, 0.055, 8), bambooDark, 0, y, 0);
    }
    const dir = x < 0 ? 1 : -1;
    const lf1 = add(sg, leafGeo, bambooLight, dir * 0.34, h * 0.72, 0.05);
    lf1.rotation.z = dir * 0.32;
    const lf2 = add(sg, leafGeo, bambooMat, dir * 0.28, h * 0.54, -0.06);
    lf2.rotation.z = dir * -0.18;
    const lf3 = add(sg, leafGeo, bambooDark, -dir * 0.24, h * 0.84, 0.08);
    lf3.rotation.z = -dir * 0.38;
  });

  // Gently swaying warm shrine paper lantern
  const lanternPivot = group(root, 2.08, 3.38, -0.42);
  add(lanternPivot, new THREE.CylinderGeometry(0.02, 0.02, 0.72, 6), dk, 0, -0.36, 0, false);
  add(lanternPivot, ball(0.24, 0.3, 0.24), flat(0xfde047), 0, -0.82, 0, true);
  add(lanternPivot, new THREE.TorusGeometry(0.21, 0.015, 6, 16), mat(0xea580c), 0, -0.74, 0, false).rotation.x = Math.PI / 2;
  add(lanternPivot, new THREE.TorusGeometry(0.21, 0.015, 6, 16), mat(0xea580c), 0, -0.9, 0, false).rotation.x = Math.PI / 2;
  add(lanternPivot, new THREE.CylinderGeometry(0.12, 0.12, 0.07, 8), mat(0x1e293b), 0, -0.54, 0, false);
  add(lanternPivot, new THREE.CylinderGeometry(0.11, 0.11, 0.07, 8), mat(0x1e293b), 0, -1.1, 0, false);
  add(lanternPivot, cone(0.055, 0.28), mat(0xef4444), 0, -1.28, 0, false).rotation.x = Math.PI;

  // --- Authentic Proportions Bengal Tiger (Kira) ---
  const tiger = group(root);
  tiger.rotation.y = 0.46;

  const fur = mat(0xf48c32);        // vibrant tawny Bengal orange
  const furLight = mat(0xfdb86b);   // warm sunlit highlight
  const white = mat(0xf8fafc);      // crisp white belly, cheek ruffs & mitts
  const stripeMat = mat(0x1e293b);  // rich charcoal-ink tiger stripes
  const noseMat = mat(0xe11d48);    // weathered rose tiger nose
  const innerMouth = flat(0x7f1d1d);
  const tongueMat = mat(0xf43f5e);
  const bone = mat(0xf1f5f9);
  const earInnerMat = mat(0xfda4af);

  // Lean, athletic high-shouldered tiger torso (no mane, trimmed proportions!)
  const chest = group(tiger, 0, 0.64, 0.0);
  add(chest, ball(0.55, 0.49, 0.88), fur, 0, 0.06, 0.22);          // lean deep ribcage
  add(chest, ball(0.41, 0.31, 0.78), white, 0, -0.22, 0.22, false); // crisp white belly
  add(chest, ball(0.48, 0.37, 0.48), fur, 0, 0.26, 0.48);           // muscular shoulder blades
  // Tucked athletic waist
  add(chest, ball(0.39, 0.36, 0.72), fur, 0, -0.01, -0.46);
  add(chest, ball(0.28, 0.21, 0.58), white, 0, -0.2, -0.44, false);
  // Defined hindquarters
  add(chest, ball(0.47, 0.43, 0.6), fur, 0, -0.02, -0.88);

  // Trim white chest bib blending cleanly under the short tiger neck
  add(chest, ball(0.32, 0.3, 0.28), white, 0, 0.06, 0.76, false);

  // Organic dark charcoal tiger stripes wrapped snugly across flanks, shoulders & spine
  [
    [0.52, 0.21, 0.49, 0.19],
    [0.24, 0.13, 0.54, 0.27],
    [-0.08, 0.11, 0.47, 0.25],
    [-0.4, 0.1, 0.4, 0.22],
    [-0.74, 0.12, 0.44, 0.24]
  ].forEach(([z, y, xOff, h]) => {
    [-1, 1].forEach((s) => {
      const st = add(chest, ball(0.095, h, 0.058), stripeMat, s * xOff, y, z, false);
      st.rotation.z = s * 0.28;
      st.rotation.y = s * -0.18;
    });
    // Dorsal spine bar
    add(chest, ball(0.2, 0.058, 0.058), stripeMat, 0, y + h + 0.075, z, false);
  });

  // 4 Lean Athletic Tiger Legs with trim white-mitt paws & leg stripes
  const foreLegs = [-1, 1].map((s) => {
    const leg = group(tiger, s * 0.42, 0, 0.6);
    const upper = add(leg, ball(0.205, 0.46, 0.24), fur, 0, 0.54, -0.04);
    add(upper, ball(0.155, 0.048, 0.135), stripeMat, s * 0.085, 0.07, 0.12, false);
    add(upper, ball(0.145, 0.044, 0.125), stripeMat, s * 0.075, -0.09, 0.12, false);

    const lower = group(leg, s * 0.02, 0.28, 0.08);
    add(lower, ball(0.14, 0.3, 0.16), furLight, 0, -0.02, 0.04);
    add(lower, ball(0.115, 0.04, 0.12), stripeMat, 0, 0.05, 0.1, false);

    const paw = group(leg, s * 0.02, 0.075, 0.3);
    add(paw, ball(0.205, 0.105, 0.29), white, 0, 0, 0);
    [-0.095, -0.032, 0.032, 0.095].forEach((tx) => {
      add(paw, ball(0.055, 0.052, 0.08), white, tx, -0.012, 0.22, false);
    });
    return { leg, upper, lower, paw };
  });

  const hindLegs = [-1, 1].map((s) => {
    const leg = group(tiger, s * 0.46, 0, -0.82);
    const thigh = add(leg, ball(0.235, 0.44, 0.32), fur, 0, 0.5, -0.02);
    thigh.rotation.x = 0.35;
    add(thigh, ball(0.175, 0.052, 0.17), stripeMat, s * 0.105, 0.09, 0.14, false);
    add(thigh, ball(0.155, 0.048, 0.155), stripeMat, s * 0.085, -0.07, 0.14, false);

    add(leg, ball(0.14, 0.31, 0.165), furLight, s * 0.02, 0.24, 0.08).rotation.x = -0.22;
    const paw = group(leg, s * 0.02, 0.07, 0.22);
    add(paw, ball(0.19, 0.1, 0.26), white, 0, 0, 0);
    [-0.085, -0.028, 0.028, 0.085].forEach((tx) => {
      add(paw, ball(0.05, 0.048, 0.072), white, tx, -0.012, 0.19, false);
    });
    return leg;
  });

  // Sleek continuous striped Tiger Tail (trimmer feline profile)
  const tailGeo = new THREE.SphereGeometry(1, 20, 14);
  const tail = Array.from({ length: 18 }, (_, i) => {
    const r = 0.095 - i * 0.0019;
    const isStripe = i > 1 && i < 16 && i % 3 === 0;
    const m = i >= 16 ? white : isStripe ? stripeMat : fur;
    const seg = add(tiger, tailGeo.clone().scale(r, r, r * 2.2), m, 0, 0, 0, false);
    seg.add(new THREE.Mesh(seg.geometry, kit.ink));
    return seg;
  });

  const tailCurve = new THREE.CubicBezierCurve3(
    V(0, 0.58, -1.2),
    V(-0.48, 0.2, -2.12),
    V(-1.92, 0.18, -1.04),
    V(-1.68, 0.24, 0.4)
  );
  const scratchTan = new THREE.Vector3();

  // --- Sculpted Tiger Head (Leaner Skull, Shorter Neck, Sleek Cheek Ruffs) ---
  const head = group(tiger, 0.04, 0.48, 1.34);

  // Short sturdy muscular neck tucked neatly into the shoulders
  const neckBridge = add(head, ball(0.37, 0.33, 0.36), fur, 0, -0.1, -0.32);
  neckBridge.scale.set(1.04, 0.96, 1.05);
  add(head, ball(0.27, 0.21, 0.28), white, 0, -0.24, -0.27, false);
  [-1, 1].forEach((s) => {
    add(head, ball(0.068, 0.18, 0.058), stripeMat, s * 0.34, -0.04, -0.26, false).rotation.z = s * 0.22;
    add(head, ball(0.068, 0.16, 0.058), stripeMat, s * 0.35, -0.02, -0.4, false).rotation.z = s * 0.18;
  });

  // Lean Bengal Tiger Cranium & Sleek Swept-Back White Cheek Ruffs
  add(head, ball(0.42, 0.35, 0.42), fur, 0, 0.05, 0.06);
  [-1, 1].forEach((s) => {
    // Defined cheekbone volume
    add(head, ball(0.2, 0.16, 0.21), fur, s * 0.3, -0.02, 0.18);
    // Sleek swept-back white cheek ruffs (no puffy side spheres!)
    add(head, ball(0.19, 0.14, 0.14), white, s * 0.41, -0.1, 0.12).rotation.z = s * -0.24;
    add(head, cone(0.13, 0.3), white, s * 0.51, -0.11, 0.08).rotation.z = s * -1.6;
    add(head, cone(0.1, 0.24), white, s * 0.46, -0.2, 0.12).rotation.z = s * -1.92;

    // Classic tiger cheek stripes
    add(head, ball(0.15, 0.03, 0.055), stripeMat, s * 0.38, 0.03, 0.32, false).rotation.y = s * -0.54;
    add(head, ball(0.14, 0.028, 0.052), stripeMat, s * 0.39, -0.06, 0.33, false).rotation.y = s * -0.52;
    // Crown brow stripes
    add(head, ball(0.1, 0.03, 0.055), stripeMat, s * 0.22, 0.29, 0.3, false).rotation.z = s * 0.32;
  });

  // Iconic forehead "King" (王) stripes
  add(head, ball(0.165, 0.03, 0.055), stripeMat, 0, 0.37, 0.26, false);
  add(head, ball(0.13, 0.028, 0.055), stripeMat, 0, 0.3, 0.34, false);
  add(head, ball(0.145, 0.028, 0.055), stripeMat, 0, 0.23, 0.4, false);
  add(head, ball(0.035, 0.12, 0.055), stripeMat, 0, 0.3, 0.34, false);

  // Sleek boxy tiger muzzle
  add(head, ball(0.25, 0.18, 0.26), furLight, 0, -0.06, 0.43);
  add(head, ball(0.2, 0.12, 0.2), white, 0, -0.13, 0.49);

  // Trim white divided whisker pads & curved dark whiskers
  [-1, 1].forEach((s) => {
    add(head, ball(0.13, 0.105, 0.13), white, s * 0.11, -0.14, 0.56);
    add(head, taper([[s * 0.17, -0.12, 0.63], [s * 0.52, -0.07, 0.53]], 0.012, 0.005), dk, 0, 0, 0, false);
    add(head, taper([[s * 0.17, -0.16, 0.63], [s * 0.54, -0.17, 0.53]], 0.012, 0.005), dk, 0, 0, 0, false);
    add(head, taper([[s * 0.16, -0.2, 0.61], [s * 0.48, -0.27, 0.51]], 0.011, 0.005), dk, 0, 0, 0, false);
  });

  // Broad rose-pink tiger nose with highlight
  const nose = add(head, ball(0.1, 0.072, 0.078), noseMat, 0, -0.05, 0.66);
  nose.scale.set(1.18, 0.9, 0.85);
  add(head, ball(0.034, 0.016, 0.018), flat(0xffffff, 0.65), -0.03, -0.015, 0.71, false);

  // Tightened hinged lower jaw, inner mouth, tongue & sharp fangs
  const jaw = group(head, 0, -0.15, 0.22);
  add(jaw, ball(0.19, 0.095, 0.26), white, 0, -0.045, 0.24);
  add(jaw, ball(0.115, 0.048, 0.2), tongueMat, 0, 0.018, 0.28, false);

  const mouthCavity = add(head, ball(0.18, 0.17, 0.22), innerMouth, 0, -0.16, 0.41, false);
  mouthCavity.visible = false;

  [-0.115, 0.115].forEach((tx) => {
    add(head, cone(0.03, 0.14), bone, tx, -0.21, 0.54).rotation.x = Math.PI;
    add(jaw, cone(0.025, 0.105), bone, tx * 0.86, 0.05, 0.4);
  });
  [-0.055, 0, 0.055].forEach((tx) => {
    add(head, cone(0.018, 0.058), bone, tx, -0.185, 0.6).rotation.x = Math.PI;
  });

  // Refined Rounded Tiger Ears (dark back with crisp white ocelli spot)
  const ears = [-1, 1].map((s) => {
    const e = group(head, s * 0.39, 0.36, 0.02);
    e.rotation.z = -s * 0.36;
    add(e, ball(0.135, 0.145, 0.075), fur);
    add(e, ball(0.102, 0.108, 0.048), stripeMat, 0, 0.035, -0.04, false);
    add(e, ball(0.055, 0.048, 0.026), white, 0, 0.042, -0.075, false);
    add(e, ball(0.08, 0.088, 0.04), earInnerMat, 0, -0.01, 0.045, false);
    return e;
  });

  // Sharper Emerald-Green Feline Eyes & Dark Brow Ridges
  const eyes = [
    createCuteEye(kit, head, {
      x: -0.21, y: 0.095, z: 0.39,
      rx: 0.095, ry: 0.078, rz: 0.058,
      irisColor: 0x10b981, lidColor: 0xf48c32, rotY: -0.36, verticalPupil: true
    }),
    createCuteEye(kit, head, {
      x: 0.21, y: 0.095, z: 0.39,
      rx: 0.095, ry: 0.078, rz: 0.058,
      irisColor: 0x10b981, lidColor: 0xf48c32, rotY: 0.36, verticalPupil: true
    })
  ];
  const brows = [-1, 1].map((s) =>
    add(head, taper([[s * 0.09, 0.19, 0.42], [s * 0.28, 0.215, 0.31]], 0.042, 0.02), stripeMat, 0, 0, 0, false)
  );

  // Pure Acoustic Roar FX (NO fire!): jade-emerald & sky-blue shockwave rings
  const rings = createRingFx(tiger, [0xa7f3d0, 0x34d399, 0x38bdf8, 0x6ee7b7], 1.98, 1.9);

  // Subtle swirling bamboo-leaf / jade wind specks kicked up around the dais during roar
  const leafSpeckGeo = new THREE.OctahedronGeometry(0.07, 0);
  const specks = Array.from({ length: 24 }, (_, i) => {
    const m = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0x6ee7b7 : 0x7dd3fc,
      transparent: true,
      opacity: 0.78,
      depthWrite: false
    });
    const d = new THREE.Mesh(leafSpeckGeo, m);
    d.visible = false;
    d.userData = {
      o: (i * 0.6180339887) % 1,
      ang: (i / 24) * Math.PI * 2,
      rBase: 1.05 + (i % 4) * 0.3
    };
    tiger.add(d);
    return d;
  });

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
    const shake = awake
      ? Math.sin(elapsed * 34) * 0.02 * shakeMult
      : s === 1
        ? Math.sin(elapsed * 22) * 0.008 * (1 + m) * shakeMult
        : 0;

    // Torso rises smoothly from sphinx sleep to tall heroic stand
    chest.position.y = anim.chestY + br * 0.02;
    chest.scale.set(1 + br * anim.ba * 0.45, 1 + br * anim.ba, 1);

    const standFactor = Math.max(0, Math.min(1, (anim.chestY - 0.64) / 0.48));
    foreLegs.forEach(({ upper, lower, paw }) => {
      upper.position.y = 0.42 + standFactor * 0.2;
      upper.rotation.x = -0.34 + standFactor * 0.19;
      lower.position.y = 0.19 + standFactor * 0.13;
      lower.position.z = 0.21 - standFactor * 0.13;
      paw.position.z = 0.52 - standFactor * 0.22;
    });
    hindLegs.forEach((leg) => {
      leg.position.y = standFactor * 0.08;
    });

    head.position.set(anim.hx + shake, anim.hy + br * 0.03, anim.hz);
    head.rotation.set(
      anim.pitch + (s === 1 ? Math.sin(elapsed * 2.6) * 0.04 : 0),
      anim.turn + (s === 1 ? Math.sin(elapsed * 1.45) * 0.24 : 0),
      -0.08 * anim.close
    );

    const wag = Math.sin(phase.t) * anim.ta;
    tailCurve.v0.set(0, anim.chestY - 0.04, -1.2);
    tailCurve.v2.set(-1.96 + wag * 0.35, 0.2 + (awake ? 0.3 : 0), -1.04 + wag * 0.42);
    tailCurve.v3.set(-1.68 + wag, 0.26 + (awake ? Math.abs(wag) * 0.72 : 0), 0.4);

    const last = tail.length - 1;
    for (let i = 0; i <= last; i++) {
      const u = i / last;
      tailCurve.getPointAt(u, tail[i].position);
      tailCurve.getTangentAt(u, scratchTan);
      tail[i].quaternion.setFromUnitVectors(V(0, 0, 1), scratchTan);
    }

    lanternPivot.rotation.z = Math.sin(elapsed * 1.35) * 0.07;

    ears[0].rotation.x = anim.earBack;
    ears[1].rotation.x = anim.earBack;
    applyEyelidClose(eyes, anim.close);
    brows[0].rotation.z = awake ? -0.18 : 0;
    brows[1].rotation.z = awake ? 0.18 : 0;

    jaw.rotation.x = anim.open * (awake ? 0.62 + Math.min(0.14, ratio * 0.1) : 0.72);
    mouthCavity.visible = awake || s === 1;

    const q = head.position;
    rings.update(elapsed, awake, q.x, q.y - 0.06, q.z + 0.72, 0.9, 2.6);

    for (let i = 0; i < specks.length; i++) {
      const d = specks[i];
      d.visible = awake;
      if (!awake) continue;
      const k = (elapsed * 0.95 + d.userData.o) % 1;
      const r = d.userData.rBase + k * 0.95;
      d.position.set(
        Math.cos(d.userData.ang) * r,
        0.16 + k * 0.75,
        Math.sin(d.userData.ang) * r * 0.65 + 0.2
      );
      d.scale.setScalar(0.55 + k * 1.1);
      d.material.opacity = (1 - k) * 0.65;
      d.rotation.set(elapsed * 2.2, elapsed * 1.6, 0);
    }

    zFx.update(elapsed, s === 0, 1.25, 0.92, 1.5);
  }

  function dispose() {
    zFx.dispose();
    kit.disposeObject(root);
  }

  update({ dt: 0, elapsed: 0, state: 'sleeping', meter: 0, vol: 0, threshold: 60 });
  return { root, update, dispose };
}
