/**
 * Voice Meter 3D — Luna the Moon Owl (Realistic Great Horned Owl Edition)
 * Tapered raptor torso with barred owl breast plumage, feathered legs with
 * branch-gripping talons, fanned 5-feather tail, multi-layered articulated
 * wings (tucked teardrop at rest → wide sweeping mantle awake), low-set
 * broad head with heart-shaped facial disc, swept plumicorn ear tufts,
 * hooked raptor beak, and pure golden-periwinkle acoustic hoot shockwaves.
 */
import * as THREE from 'three';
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
  bs:      [1.3, 3.4, 7.0],
  ba:      [0.04, 0.03, 0.048],
  hy:      [1.62, 1.74, 1.84],
  headRot: [0.08, 0.0, -0.04],
  wingOut: [1.32, 0.45, -0.48],
  wingY:   [-0.38, -0.04, 0.08],
  wingFlp: [0.015, 0.1, 0.22],
  tailFan: [0.65, 0.85, 1.18],
  ws:      [1.2, 3.0, 6.8],
  beak:    [0.0, 0.16, 0.55],
  close:   [1.0, 0.42, 0.0]
};

export function createOwlBeast(kit) {
  const { add, group, ball, cone, taper, plate, mat, flat, dk } = kit;
  const root = new THREE.Group();
  root.name = 'luna-moonlit-hollow';

  // --- Gnarled Oak Perch & Moonlit Hollow Habitat ---
  const bark = mat(0x6d3b1a);
  const barkDark = mat(0x4a2410);
  const barkHi = mat(0x8c5228);
  const leafDark = mat(0x047857);
  const leafMid = mat(0x059669);
  const leafLight = mat(0x10b981);

  const branchGeo = taper(
    [[-3.25, 0.26, -0.32], [-1.45, 0.14, 0.06], [0.1, 0.2, 0.1], [1.75, 0.14, 0.02], [3.3, 0.36, -0.36]],
    0.32,
    0.24
  );
  add(root, branchGeo, bark);
  // Forked gnarled side branches & bark knot
  add(root, taper([[1.62, 0.18, 0.0], [2.42, 0.88, -0.22], [2.85, 1.12, -0.3]], 0.12, 0.042), barkDark);
  add(root, taper([[-1.78, 0.16, 0.02], [-2.55, 0.72, -0.18]], 0.11, 0.04), barkDark);
  add(root, ball(0.22, 0.12, 0.16), barkHi, -0.92, 0.34, 0.14);

  // Clustered oak leaves on side twigs
  [
    [-2.58, 0.74, -0.18, 0.45, leafMid],
    [-2.32, 0.64, 0.06, -0.28, leafDark],
    [-2.12, 0.8, -0.12, 0.62, leafLight],
    [2.44, 0.92, -0.18, -0.45, leafMid],
    [2.78, 1.14, -0.28, -0.22, leafLight],
    [2.16, 0.78, 0.05, 0.36, leafDark]
  ].forEach(([x, y, z, rz, m]) => {
    const lf = add(root, ball(0.26, 0.085, 0.14), m, x, y, z);
    lf.rotation.z = rz;
  });

  // Glowing Harvest Moon with subtle craters
  const moon = group(root, 2.45, 3.05, -2.55);
  add(moon, ball(0.68, 0.68, 0.24), flat(0xfef08a));
  add(moon, ball(0.14, 0.14, 0.05), flat(0xfde047), -0.2, 0.18, 0.22, false);
  add(moon, ball(0.09, 0.09, 0.05), flat(0xfde047), 0.24, -0.16, 0.22, false);
  add(moon, ball(0.065, 0.065, 0.04), flat(0xfde047), 0.08, 0.3, 0.22, false);

  // Twinkling constellation stars
  const starGeo = new THREE.OctahedronGeometry(0.055);
  const starMat = flat(0xe0e7ff);
  const stars = Array.from({ length: 16 }, (_, i) =>
    add(
      root,
      starGeo,
      starMat,
      Math.sin(i * 5.9) * 3.85,
      1.95 + Math.abs(Math.cos(i * 3.3)) * 2.1,
      -2.3 - (i % 3) * 0.4,
      false
    )
  );

  // --- Realistic Great Horned Moon Owl (Luna) ---
  const owl = group(root, 0, 0.28, 0.08);
  const plumDeep = mat(0x4f46e5);   // crisp indigo-violet primaries (pop against night sky!)
  const plumMid = mat(0x6366f1);    // rich twilight indigo mantle
  const plumLight = mat(0x818cf8);  // sunlit shoulder/covert feathers
  const plumSoft = mat(0xa5b4fc);   // pale moonlight wing accents
  const cream = mat(0xf8fafc);      // crisp snowy facial disc
  const bellyBase = mat(0xfef3c7);  // warm pale cream breast
  const barMat = mat(0x4338ca);     // horizontal owl chest barring
  const barGold = mat(0xd97706);    // subtle warm gold chest speckle
  const beakDark = mat(0x334155);   // authentic dark slate raptor beak
  const beakBase = mat(0xeab308);   // golden cere/base
  const talonMat = mat(0xd97706);   // sturdy raptor feet
  const clawMat = mat(0x1e293b);    // sharp dark curved claws
  const innerMouth = flat(0x7f1d1d);

  // Sleek tapered upright raptor torso (continuous seamless cream breast!)
  const chest = group(owl, 0, 0.96, 0);
  add(chest, ball(0.65, 0.72, 0.58), plumMid, 0, 0.12, 0.0);         // broad upper breast/back
  add(chest, ball(0.49, 0.58, 0.48), plumDeep, 0, -0.34, -0.06);     // tapered lower body
  add(chest, ball(0.47, 0.72, 0.45), bellyBase, 0, -0.06, 0.25, false); // seamless snowy breast

  // Subtle shoulder mantle feathers wrapping seamlessly around the neck base
  [-0.36, 0.36].forEach((sx) => {
    add(chest, ball(0.34, 0.26, 0.36), plumLight, sx, 0.46, 0.02);
  });

  // Authentic horizontal barred owl breast feathers (clean value rhythm)
  [0.24, 0.04, -0.16, -0.36].forEach((y, row) => {
    const w = 0.23 - row * 0.032;
    const zPos = 0.69 - Math.abs(y) * 0.2;
    const m = row % 2 === 0 ? barMat : barGold;
    add(chest, ball(w, 0.03, 0.038), m, 0, y, zPos, false);
    if (row < 3) {
      add(chest, ball(0.105, 0.026, 0.038), m, -(w + 0.1), y + 0.03, zPos - 0.08, false).rotation.z = -0.2;
      add(chest, ball(0.105, 0.026, 0.038), m, w + 0.1, y + 0.03, zPos - 0.08, false).rotation.z = 0.2;
    }
  });
  // Delicate crescent moon throat medallion
  add(chest, ball(0.08, 0.08, 0.036), flat(0xfde047), 0, 0.4, 0.66, true);

  // Fanned 5-feather owl tail curving cleanly behind the oak perch
  const tail = group(owl, 0, 0.4, -0.36);
  const tailFeathers = [-0.36, -0.18, 0, 0.18, 0.36].map((ang, i) => {
    const fg = group(tail);
    fg.rotation.z = ang;
    fg.rotation.x = 0.26;
    const f = add(fg, ball(0.125, 0.48, 0.06), i % 2 === 0 ? plumDeep : plumMid, 0, -0.34, 0);
    // Subtle pale tail tip bar
    add(f, ball(0.095, 0.045, 0.062), bellyBase, 0, -0.34, 0, false);
    return { fg, baseAng: ang };
  });

  // Feathered legs (tarsus) + curved talons wrapping naturally over the oak branch
  [-0.27, 0.27].forEach((x) => {
    // Fluffy feathered drumstick upper legs
    add(owl, ball(0.18, 0.22, 0.19), bellyBase, x, 0.32, 0.1);
    const foot = group(owl, x, 0.16, 0.22);
    [-0.085, 0, 0.085].forEach((tx, ti) => {
      const toe = group(foot, tx, 0, 0.02);
      toe.rotation.y = (ti - 1) * -0.18;
      // Front toe arching forward over bark
      add(toe, ball(0.048, 0.055, 0.13), talonMat, 0, -0.02, 0.07);
      // Curved sharp raptor claw gripping down
      add(toe, cone(0.028, 0.12), clawMat, 0, -0.1, 0.17).rotation.x = Math.PI * 0.85;
    });
  });

  // Multi-Layered Articulated Owl Wings (hinged flush at sides of torso, tucked cleanly in sleep)
  const wingPath = 'M0 10 C-72 2 -148 10 -224 44 C-204 72 -176 76 -154 62 C-140 96 -108 102 -92 80 C-74 108 -42 106 -26 82 C-12 72 -2 54 0 36';
  const covertPath = 'M0 4 C-58 -2 -118 8 -148 34 C-126 52 -98 46 -80 34 C-58 54 -28 52 -10 34 Z';
  const wings = [-1, 1].map((s) => {
    // Anchored flush along the lateral side of the chest/shoulder so folded wings hug the flanks
    const mount = group(owl, -s * 0.5, 1.24, 0.06);
    mount.scale.x = s;
    const wing = group(mount);
    // Rounded shoulder cap blends the wing smoothly into the side of the torso
    add(wing, ball(0.2, 0.22, 0.16), plumLight, -0.06, -0.04, 0.04);
    // Primary long flight feathers
    plate(wing, wingPath, 0, 0, plumDeep);
    // Layered upper covert wing mantle slightly in front
    const coverts = plate(wing, covertPath, 0, 0, plumLight);
    coverts.position.z = 0.055;
    // Soft pale wing-tip accent strip
    add(wing, ball(0.24, 0.12, 0.09), plumSoft, -0.44, -0.14, 0.08).rotation.z = -0.18;
    return { mount, wing, side: s };
  });

  // --- Realistic Broad Owl Head (Low-Set, Clean Facial Disc & Crisp Hooked Beak) ---
  const head = group(owl, 0, 1.62, 0.1);
  add(head, ball(0.6, 0.47, 0.52), plumMid, 0, 0.02, 0);
  // Subtle rounded collar tucked smoothly over upper breast
  add(head, ball(0.54, 0.18, 0.42), plumDeep, 0, -0.28, -0.04);

  // Unified rounded-heart owl facial disc (clean rim, no pinched gap between cheeks!)
  add(head, ball(0.5, 0.34, 0.11), plumDeep, 0, 0.02, 0.41, true);
  [-1, 1].forEach((s) => {
    add(head, ball(0.265, 0.245, 0.095), cream, s * 0.2, 0.02, 0.445, false);

    // Swept Great Horned Owl ear tufts (plumicorns) angled cleanly behind the brow
    const tuft = group(head, s * 0.38, 0.34, 0.02);
    tuft.rotation.z = -s * 0.68;
    tuft.rotation.x = -0.22;
    add(tuft, cone(0.11, 0.48), plumDeep, 0, 0.2, 0);
    add(tuft, cone(0.055, 0.3), plumLight, -s * 0.015, 0.18, 0.05, false);
    add(tuft, cone(0.036, 0.2), flat(0xfde047), 0, 0.24, 0.07, false);
  });
  // Clean pale center bridge joining left & right facial discs
  add(head, ball(0.13, 0.18, 0.08), cream, 0, -0.02, 0.455, false);

  // Crisp feathered V-brow crests framing the eyes without crowding the beak
  const brows = [-1, 1].map((s) =>
    add(head, taper([[s * 0.05, 0.13, 0.53], [s * 0.37, 0.29, 0.42]], 0.048, 0.024), plumDeep, 0, 0, 0, false)
  );

  // Calm golden-amber forward-facing owl eyes nestled inside the disc
  const eyes = [
    createCuteEye(kit, head, {
      x: -0.21, y: 0.03, z: 0.51,
      rx: 0.14, ry: 0.145, rz: 0.078,
      irisColor: 0xf59e0b, lidColor: 0x6366f1, rotY: -0.1
    }),
    createCuteEye(kit, head, {
      x: 0.21, y: 0.03, z: 0.51,
      rx: 0.14, ry: 0.145, rz: 0.078,
      irisColor: 0xf59e0b, lidColor: 0x6366f1, rotY: 0.1
    })
  ];

  // Clean, sharp triangular hooked owl beak (golden upper wedge + dark horn tip)
  const beakGroup = group(head, 0, -0.06, 0.56);
  const upperBeak = add(beakGroup, cone(0.092, 0.24), beakBase, 0, -0.06, 0.04);
  upperBeak.rotation.x = Math.PI * 0.88;
  upperBeak.scale.set(0.95, 1.0, 0.72);
  const beakTip = add(beakGroup, cone(0.04, 0.1), beakDark, 0, -0.155, 0.075, false);
  beakTip.rotation.x = Math.PI * 0.94;

  // Lower mandible tucked neatly behind the upper hook (opens only when hooting)
  const lowerBeak = group(beakGroup, 0, -0.09, 0.0);
  const lowerCone = add(lowerBeak, cone(0.062, 0.14), beakDark, 0, -0.03, 0.03);
  lowerCone.rotation.x = Math.PI * 0.86;
  lowerBeak.visible = false;
  const mouthCavity = add(beakGroup, ball(0.062, 0.055, 0.065), innerMouth, 0, -0.065, 0.015, false);
  mouthCavity.visible = false;

  // Pure Acoustic Hoot FX (NO sleep bubble, NO fire!): golden & periwinkle sound rings
  const rings = createRingFx(owl, [0xfef08a, 0x818cf8, 0xe0e7ff, 0xfde047], 1.75, 0.95);

  // Subtle moonlight feather/star specks drifting out during hoot
  const speckGeo = new THREE.OctahedronGeometry(0.065, 0);
  const specks = Array.from({ length: 24 }, (_, i) => {
    const m = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xfef08a : 0xc7d2fe,
      transparent: true,
      opacity: 0.82,
      depthWrite: false
    });
    const d = new THREE.Mesh(speckGeo, m);
    d.visible = false;
    d.userData = {
      o: (i * 0.6180339887) % 1,
      ang: (i / 24) * Math.PI * 2,
      rScale: 0.82 + (i % 4) * 0.22
    };
    owl.add(d);
    return d;
  });

  const zFx = createZSprites(root, '#e0e7ff');
  const anim = createPoseState(POSES);
  const phase = { b: 0, w: 0 };

  function update({ dt, elapsed, state, meter, vol, threshold, reducedMotion = false }) {
    const s = STATE_INDEX[state] ?? 0;
    stepPoses(anim, POSES, s, meter, elapsed, dt);
    const awake = s === 2;
    const ratio = Math.min(1.6, vol / Math.max(10, threshold || 60));

    phase.b += dt * anim.bs;
    phase.w += dt * anim.ws;
    const br = Math.sin(phase.b);
    const shakeMult = reducedMotion ? 0.25 : 1;
    const shake = awake ? Math.sin(elapsed * 30) * 0.018 * shakeMult : 0;

    chest.scale.set(1 + br * anim.ba * 0.55, 1 + br * anim.ba, 1);
    head.position.set(shake, anim.hy + br * 0.035, 0.1);
    head.rotation.set(
      anim.headRot,
      s === 1 ? Math.sin(elapsed * 1.45) * 0.36 : 0,
      s === 0 ? 0.1 : 0
    );

    // Classic Great Horned Owl wing mantle: tucked neatly at sides asleep → wide sweep awake
    const flap = Math.sin(phase.w) * anim.wingFlp;
    wings.forEach(({ mount, wing, side }) => {
      mount.rotation.set(0, side * anim.wingY, 0);
      wing.rotation.set(0, 0, anim.wingOut + flap);
      wing.scale.setScalar(awake ? 1.08 : 0.78);
    });

    // Tail fans slightly outward during alert/hoot
    tailFeathers.forEach(({ fg, baseAng }) => {
      fg.rotation.z = baseAng * anim.tailFan;
    });

    applyEyelidClose(eyes, anim.close);
    brows[0].rotation.z = awake ? -0.14 : 0;
    brows[1].rotation.z = awake ? 0.14 : 0;

    lowerBeak.visible = awake || s === 1;
    lowerBeak.rotation.x = anim.beak * (awake ? 0.8 + Math.min(0.22, ratio * 0.14) : 1);
    mouthCavity.visible = awake || s === 1;

    rings.update(elapsed, awake, 0, head.position.y - 0.08, 0.92, 0.95, 2.75);

    for (let i = 0; i < specks.length; i++) {
      const d = specks[i];
      d.visible = awake;
      if (!awake) continue;
      const k = (elapsed * 0.85 + d.userData.o) % 1;
      const r = (0.9 + k * 2.2) * d.userData.rScale;
      d.position.set(
        Math.cos(d.userData.ang) * r,
        head.position.y + Math.sin(d.userData.ang) * r * 0.65,
        0.55 + k * 0.3
      );
      d.scale.setScalar(0.55 + (1 - k) * 0.75);
      d.material.opacity = (1 - k) * 0.72;
      d.rotation.set(elapsed * 2.5 + i, elapsed * 1.8, 0);
    }

    zFx.update(elapsed, s === 0, 0.95, 1.92, 1.2);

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
