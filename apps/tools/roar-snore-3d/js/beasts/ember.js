/**
 * Voice Meter 3D — Ember the Dragon & Starlit Cavern Habitat
 * Chunky toon articulated dragon that sleeps peacefully when quiet, lifts its head
 * as voices rise, and spreads its wings to breathe blue-cyan-violet fire when woken.
 */
import * as THREE from 'three';
import { V } from '../toon.js';

const POSES = {
  bs:    [1.5, 4.0, 8.0],
  ba:    [0.05, 0.035, 0.05],
  hx:    [0.45, 0.2, 0.0],
  hy:    [0.42, 2.1, 2.9],
  hz:    [2.1, 1.9, 1.6],
  lift:  [0.2, 0.9, 1.3],
  sweep: [-1.25, -0.7, -0.2],
  droop: [0.5, 0.2, -0.05],
  size:  [0.75, 0.95, 1.15],
  fs:    [1.5, 3.0, 7.0],
  fa:    [0.03, 0.08, 0.32],
  ts:    [0.8, 2.2, 5.0],
  ta:    [0.15, 0.35, 0.6],
  turn:  [-0.2, 0.0, 0.35],
  pitch: [0.0, 0.08, 0.16],
  open:  [0.0, 0.08, 0.6],
  close: [1.0, 0.45, 0.0]
};

const STATE_INDEX = {
  sleeping: 0,
  stirring: 1,
  awake: 2
};

const Z_AXIS = V(0, 0, 1);

function paintZCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = '700 52px Fredoka, Nunito, sans-serif';
  ctx.fillStyle = '#c7d2fe';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeText('Z', 16, 50);
  ctx.fillText('Z', 16, 50);
}

export function createEmberBeast(kit) {
  const { add, group, ball, cone, taper, plate, mat, flat, dk } = kit;

  const root = new THREE.Group();
  root.name = 'ember-starlit-cavern';

  // --- Starlit Cavern Habitat ---
  add(root, new THREE.CylinderGeometry(2.7, 3, 0.4, 9), mat(0x64748b), 0, -0.28, 0);

  const mossGeo = ball(0.3, 0.1, 0.25);
  const mossMat = mat(0x059669);
  [[-1.35, 1.85], [2.1, 1.1]].forEach(([x, z]) => {
    add(root, mossGeo, mossMat, x, -0.08, z);
  });

  const crystalMat = mat(0x8b5cf6);
  [
    [-2.6, 0.5, -0.6, 1.4],
    [-2.2, 0.3, -1.0, 0.9],
    [2.6, 0.6, -0.6, 1.6],
    [2.2, 0.25, -1.0, 0.8]
  ].forEach(([x, y, z, h]) => {
    const geo = new THREE.OctahedronGeometry(0.3);
    geo.scale(1, h * 1.8, 1);
    add(root, geo, crystalMat, x, y, z);
  });

  // Shared geometry & material for twinkling cavern stars
  const starGeo = new THREE.OctahedronGeometry(0.05);
  const starMat = flat(0xfde68a);
  const stars = Array.from({ length: 18 }, (_, i) =>
    add(
      root,
      starGeo,
      starMat,
      Math.sin(i * 7.3) * 4,
      2.2 + Math.abs(Math.cos(i * 3.1)) * 2,
      -2 - (i % 3),
      false
    )
  );

  // --- Ember the Dragon ---
  const drg = group(root);
  drg.rotation.y = 0.55;

  const hide = mat(0x1f6f78);
  const dark = mat(0x163d4d);
  const belly = mat(0x94a3b8);
  const bone = mat(0xe2e8f0);
  const skin = mat(0x5b21b6);
  const shard = mat(0x8b5cf6);

  const chest = group(drg, 0, 1.05, 0);
  add(chest, ball(0.74, 0.7, 1.1), hide);
  add(chest, ball(0.55, 0.5, 0.95), belly, 0, -0.28, 0.12, false);
  const chestShardGeo = cone(0.13, 0.55);
  [0.5, 0, -0.5].forEach((z) => {
    add(chest, chestShardGeo, shard, 0, 0.75, z).rotation.x = -0.5;
  });

  add(drg, ball(0.62, 0.62, 0.7), hide, 0, 0.9, -0.85);

  const legUpperGeo = ball(0.27, 0.52, 0.34);
  const legLowerGeo = ball(0.17, 0.34, 0.18);
  const footGeo = ball(0.25, 0.13, 0.34);
  const clawGeo = cone(0.05, 0.22);
  [
    [-1, 0.72, 0.65],
    [1, 0.72, 0.65],
    [-1, 0.75, -0.85],
    [1, 0.75, -0.85]
  ].forEach(([s, x, z]) => {
    const leg = group(drg, s * x, 0, z);
    add(leg, legUpperGeo, hide, 0, 0.68, -0.05).rotation.x = z > 0 ? -0.25 : 0.35;
    add(leg, legLowerGeo, hide, s * 0.05, 0.3, 0.08);
    add(leg, footGeo, dark, s * 0.05, 0.07, 0.22);
    [-0.14, 0, 0.14].forEach((c) => {
      add(leg, clawGeo, bone, s * 0.05 + c, 0.04, 0.56).rotation.x = Math.PI / 2;
    });
  });

  // Neck and tail chains laid along reusable CubicBezierCurve3 instances
  const buildChain = (count, r0, r1, lean, front) =>
    Array.from({ length: count }, (_, i) => {
      const r = r0 + ((r1 - r0) * i) / (count - 1);
      const seg = add(drg, ball(r, r, Math.max(0.2, r * 1.35)), hide);
      add(seg, cone(r * 0.22, r * 0.95), shard, 0, r * 1.08, 0).rotation.x = lean;
      if (front) {
        add(seg, ball(r * 0.72, r * 0.4, r), belly, 0, -r * 0.72, 0, false);
      }
      return seg;
    });

  const neck = buildChain(15, 0.44, 0.25, -0.6, true);
  const tail = buildChain(20, 0.48, 0.07, 0.6, false);

  const bladeGeo = new THREE.OctahedronGeometry(1);
  bladeGeo.scale(0.3, 0.08, 0.55);
  const blade = add(drg, bladeGeo, shard);

  // Head, jaw, glowing throat, horns, spikes, teeth & eyes
  const head = group(drg);
  const snoutGeo = (f, b, l) => {
    const g = new THREE.CylinderGeometry(f, b, l, 8);
    g.rotateX(Math.PI / 2);
    g.scale(1, 0.62, 1);
    return g;
  };

  add(head, ball(0.4, 0.32, 0.44), hide);
  add(head, snoutGeo(0.14, 0.31, 0.95), hide, 0, -0.01, 0.7);

  const jaw = group(head, 0, -0.16, 0.15);
  add(jaw, snoutGeo(0.1, 0.24, 0.9), dark, 0, -0.05, 0.48);

  const throat = add(head, ball(0.17, 0.09, 0.25), flat(0x67e8f9), 0, -0.16, 0.55, false);
  throat.visible = false;

  const eyeBallGeo = ball(0.11, 0.08, 0.06);
  const eyeMat = flat(0x00e676);
  const pupilGeo = ball(0.018, 0.072, 0.02);
  const toothTopGeo = cone(0.035, 0.17);
  const toothBotGeo = cone(0.035, 0.15);
  const nostrilGeo = ball(0.04);
  const cheekSpikeGeo = cone(0.07, 0.45);

  const eyes = [-1, 1].map((s) => {
    add(head, taper([[s * 0.12, 0.3, 0.5], [s * 0.3, 0.32, 0.22], [s * 0.48, 0.46, -0.18]], 0.11, 0.02), dark);
    add(head, taper([[s * 0.2, 0.22, -0.1], [s * 0.38, 0.5, -0.6], [s * 0.45, 0.55, -1.2]], 0.14, 0.01), bone);
    add(head, taper([[s * 0.3, 0, -0.1], [s * 0.55, 0.02, -0.4], [s * 0.68, 0.14, -0.75]], 0.09, 0.01), bone);
    add(head, cheekSpikeGeo, dark, s * 0.32, -0.22, -0.05).rotation.set(-1.9, 0, -s * 0.5);
    add(head, nostrilGeo, dk, s * 0.08, 0.08, 1.14, false);

    [0.95, 0.72, 0.52].forEach((z) => {
      add(head, toothTopGeo, bone, s * (0.25 - z * 0.12), -0.17, z).rotation.x = Math.PI;
    });
    add(jaw, toothBotGeo, bone, s * 0.1, 0.08, 0.82);

    const eye = group(head, s * 0.31, 0.09, 0.38);
    eye.rotation.y = s * 0.55;
    add(eye, eyeBallGeo, eyeMat);
    add(eye, pupilGeo, dk, 0, 0, 0.058, false);
    return eye;
  });

  // Mirrored SVG-path extruded wings with tapered bone fingers & thumb claws
  const wingPath = 'M0 0 L-90 -150 L-290 -190 C-235 -150 -230 -100 -250 -60 C-210 -80 -170 -60 -165 0 C-130 -30 -90 0 -80 50 C-60 20 -25 20 0 40';
  const wings = [1, -1].map((s) => {
    const mount = group(drg, -0.5 * s, 1.55, 0.1);
    mount.scale.x = s;
    const wing = group(mount);
    plate(wing, wingPath, 0, 0, skin);
    add(wing, taper([[0, 0, 0.05], [-0.5, 0.8, 0.05], [-0.9, 1.5, 0.05]], 0.15, 0.09), hide);
    [[-2.9, 1.9], [-2.5, 0.6], [-1.65, 0], [-0.8, -0.5]].forEach(([x, y]) => {
      add(
        wing,
        taper([[-0.9, 1.5, 0.05], [(x - 0.9) / 2, (y + 1.5) / 2 + 0.15, 0.05], [x, y, 0.05]], 0.08, 0.015),
        hide
      );
    });
    add(wing, cone(0.08, 0.38), bone, -0.9, 1.72, 0.05);
    return wing;
  });

  // 110 blue-cyan-violet flame particles sharing 1 geometry
  const flameGeo = new THREE.IcosahedronGeometry(0.13, 0);
  const flames = Array.from({ length: 110 }, (_, i) => {
    const fm = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    });
    const f = add(head, flameGeo, fm, 0, 0, 0, false);
    f.visible = false;
    f.userData = { o: i / 110, a: Math.sin(i * 12.9), b: Math.cos(i * 7.7) };
    return f;
  });

  // Floating Zzz sprites sharing 1 CanvasTexture (refreshed once Fredoka finishes loading)
  const zCanvas = document.createElement('canvas');
  zCanvas.width = 64;
  zCanvas.height = 64;
  paintZCanvas(zCanvas);
  const zTex = new THREE.CanvasTexture(zCanvas);
  zTex.colorSpace = THREE.SRGBColorSpace;

  let disposed = false;
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready
      .then(() => {
        if (disposed) return;
        paintZCanvas(zCanvas);
        zTex.needsUpdate = true;
      })
      .catch(() => {});
  }

  const zs = [0, 1, 2].map(() => {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: zTex, transparent: true, depthWrite: false })
    );
    root.add(sprite);
    return sprite;
  });

  // Reusable animation state & scratch math objects (zero per-frame allocations)
  const anim = {};
  for (const k of Object.keys(POSES)) {
    anim[k] = POSES[k][0];
  }
  const phase = { b: 0, f: 0, t: 0 };

  const neckCurve = new THREE.CubicBezierCurve3(
    V(0, 1.3, 0.75),
    V(0, 1.5, 1.35),
    V(0.45, 0.52, 1.1),
    V(0.45, 0.42, 1.85)
  );
  const tailCurve = new THREE.CubicBezierCurve3(
    V(0, 0.9, -1.2),
    V(-0.3, 0.2, -2.6),
    V(-2.7, 0.15, -1),
    V(-2.2, 0.2, 0.9)
  );
  const scratchTan = new THREE.Vector3();

  function lay(segs, curve) {
    const last = segs.length - 1;
    for (let i = 0; i <= last; i++) {
      const u = i / last;
      curve.getPointAt(u, segs[i].position);
      curve.getTangentAt(u, scratchTan);
      segs[i].quaternion.setFromUnitVectors(Z_AXIS, scratchTan);
    }
  }

  const cIce = new THREE.Color(0xecfeff);
  const cCyan = new THREE.Color(0x67e8f9);
  const cBlue = new THREE.Color(0x2979ff);
  const cViolet = new THREE.Color(0x7c3aed);

  function update({ dt, elapsed, state, meter, vol, threshold, reducedMotion = false }) {
    const s = STATE_INDEX[state] ?? 0;
    const m = Math.max(0, Math.min(1, meter / 100));
    const safeLimit = Math.max(10, threshold || 60);
    const ratio = Math.min(1.6, vol / safeLimit);
    const awake = s === 2;

    for (const k of Object.keys(POSES)) {
      let goal = POSES[k][s];
      if (k === 'close') {
        goal = s === 0
          ? Math.max(0.9, 1 - m * 0.1)
          : s === 1
            ? (elapsed % 3.8 > 3.55 ? 0.96 : Math.max(0.08, 0.55 - m * 0.45))
            : 0;
      }
      const speed = k === 'close' ? 12 : 6;
      anim[k] += (goal - anim[k]) * (1 - Math.exp(-speed * dt));
    }

    phase.b += dt * anim.bs;
    phase.f += dt * anim.fs;
    phase.t += dt * anim.ts;

    const br = Math.sin(phase.b);
    const shakeMult = reducedMotion ? 0.25 : 1;
    const shake = awake
      ? Math.sin(elapsed * 38) * 0.025 * shakeMult
      : s === 1
        ? Math.sin(elapsed * 26) * 0.01 * (1 + m) * shakeMult
        : 0;

    chest.scale.set(1 + br * anim.ba * 0.5, 1 + br * anim.ba, 1);
    head.position.set(anim.hx + shake, anim.hy + br * 0.05, anim.hz);
    head.rotation.set(
      anim.pitch + (s === 1 ? Math.sin(elapsed * 3) * 0.04 : 0),
      anim.turn + (s === 1 ? Math.sin(elapsed * 1.4) * 0.25 : 0),
      0.12 * anim.close
    );

    const q = head.position;
    const wag = Math.sin(phase.t) * anim.ta;

    neckCurve.v1.set(0, 1.3 + anim.lift, 1.35);
    neckCurve.v2.set(q.x, q.y + 0.1, q.z - 1);
    neckCurve.v3.set(q.x, q.y, q.z - 0.25);
    lay(neck, neckCurve);

    tailCurve.v2.set(-2.7, 0.15, -1 + wag);
    tailCurve.v3.set(-2.2 + wag, 0.2 + (awake ? Math.abs(wag) : 0), 0.9);
    lay(tail, tailCurve);

    blade.position.copy(tail[tail.length - 1].position);
    blade.quaternion.copy(tail[tail.length - 1].quaternion);

    const flap = Math.sin(phase.f) * anim.fa;
    for (let i = 0; i < wings.length; i++) {
      wings[i].rotation.set(0, anim.sweep + flap * 0.4, anim.droop + flap);
      wings[i].scale.setScalar(anim.size);
    }

    const eyeScaleY = Math.max(0.12, 1 - anim.close);
    for (let i = 0; i < eyes.length; i++) {
      eyes[i].scale.y = eyeScaleY;
    }

    jaw.rotation.x = anim.open * (awake ? 0.9 + Math.min(0.2, ratio * 0.14) : 1);
    throat.visible = awake;

    for (let i = 0; i < flames.length; i++) {
      const f = flames[i];
      f.visible = awake;
      if (!awake) continue;
      const { o, a, b } = f.userData;
      const k = (elapsed * 1.6 + o) % 1;
      f.position.set(a * k * 0.55, -0.16 + b * k * 0.5, 1.15 + k * 2.7);
      f.scale.setScalar(0.4 + k * 2.3);
      f.rotation.set(elapsed * 5 + a, elapsed * 4 + b, 0);
      f.material.color.copy(k < 0.25 ? cIce : k < 0.55 ? cCyan : k < 0.8 ? cBlue : cViolet);
      f.material.opacity = 1 - k * k;
    }

    for (let i = 0; i < zs.length; i++) {
      const z = zs[i];
      z.visible = s === 0;
      if (s !== 0) continue;
      const k = (elapsed * 0.3 + i / 3) % 1;
      z.position.set(1.8 + k * 0.9 + Math.sin(k * 9) * 0.12, 0.9 + k * 1.5, 1.8);
      z.scale.setScalar(0.25 + k * 0.4);
      z.material.opacity = 1 - k;
    }

    for (let i = 0; i < stars.length; i++) {
      stars[i].scale.setScalar(0.8 + 0.5 * Math.sin(elapsed * 2 + i));
    }
  }

  function dispose() {
    disposed = true;
    kit.disposeObject(root);
    zTex.dispose();
  }

  // Run one initial pose tick so the very first frame shows Ember curled peacefully asleep
  update({ dt: 0, elapsed: 0, state: 'sleeping', meter: 0, vol: 0, threshold: 60 });

  return { root, update, dispose };
}
