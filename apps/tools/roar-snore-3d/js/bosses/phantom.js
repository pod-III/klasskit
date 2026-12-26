/**
 * Voice Meter 3D — Phantom Boss
 * Variant 0: Gloom Phantom (violet shroud + golden wisps + crown)
 * Variant 1: Specter support (rose-magenta shroud + mint wisps)
 */
import * as THREE from 'three';
import {
  buildBattleArena,
  createBossFxRig,
  chevronGeo,
  diamondGeo,
  applyBossFace,
  computeBossMotion
} from './shared.js';

export function createPhantomBoss(variant = 0, kit) {
  const { add, group, ball, cone, taper, mat, flat } = kit;
  const isSpecter = variant === 1;

  const root = new THREE.Group();
  root.name = isSpecter ? 'boss-phantom-specter' : 'boss-gloom-phantom';

  const cloakHex = isSpecter ? 0xf472b6 : 0x8b5cf6;
  const cloakDeepHex = isSpecter ? 0x831843 : 0x312e81;
  const glowHex = isSpecter ? 0x5eead4 : 0xfde047;

  const arena = buildBattleArena(kit, root, {
    baseColor: isSpecter ? 0x3b0f2a : 0x1e1b4b,
    topColor: isSpecter ? 0x5a1840 : 0x312e81,
    rimColor: cloakHex,
    accentColor: glowHex,
    moteColor: glowHex,
    pillarColor: cloakDeepHex,
    isRank2: isSpecter
  });

  const body = group(root, 0, 0.25, 0);

  // Ethereal tapered shroud body + tattered spectral shoulder collar mantle
  const shroud = group(body, 0, 1.32, 0);
  add(shroud, new THREE.CylinderGeometry(0.76, 1.18, 1.85, 10), mat(cloakHex), 0, 0, 0);
  add(shroud, new THREE.CylinderGeometry(0.68, 1.02, 1.4, 8), mat(cloakDeepHex), 0, -0.18, -0.06, false);
  const collar = add(shroud, new THREE.TorusGeometry(0.84, 0.13, 8, 22), mat(cloakDeepHex), 0, 0.86, 0.02);
  collar.rotation.x = Math.PI / 2 - 0.12;
  add(shroud, new THREE.TorusGeometry(0.86, 0.045, 6, 24), flat(glowHex, 0.88), 0, 0.86, 0.06, false).rotation.x = Math.PI / 2 - 0.12;

  // Undulating jagged lower cloak tails
  const tails = [-0.88, -0.44, 0, 0.44, 0.88].map((tx, i) => {
    const tg = group(shroud, tx, -0.92, (i % 2 === 0 ? 0.14 : -0.12));
    const tCone = add(tg, cone(0.28, 0.72), mat(i % 2 === 0 ? cloakHex : cloakDeepHex), 0, -0.26, 0);
    tCone.rotation.x = Math.PI;
    tg.userData = { phase: i * 1.15 };
    return tg;
  });

  // Pulsing Soul Orb chest core
  const core = group(shroud, 0, 0.12, 0.86);
  add(core, ball(0.32, 0.32, 0.18), flat(glowHex), 0, 0, 0, true);
  add(core, ball(0.15, 0.15, 0.18), flat(0xffffff), 0, 0.02, 0.05, false);

  // Floating spectral sleeves & glowing claw hands
  const makeSleeveArm = (s) => {
    const arm = group(shroud, s * 1.02, 0.36, 0.08);
    add(arm, taper([[0, 0, 0], [s * 0.42, -0.08, 0.22], [s * 0.72, 0.06, 0.48]], 0.28, 0.18), mat(cloakHex));
    const hand = group(arm, s * 0.82, 0.1, 0.56);
    add(hand, ball(0.24, 0.26, 0.16), flat(glowHex), 0, 0, 0, true);
    [-0.12, 0, 0.12].forEach((fx) => {
      const f = add(hand, cone(0.055, 0.26), flat(glowHex), fx, 0.26, 0.04, false);
      f.rotation.z = -fx * 1.6;
    });
    return { arm, hand, s };
  };
  const armL = makeSleeveArm(-1);
  const armR = makeSleeveArm(1);

  // Hooded Head & Dark Void Interior
  const head = group(shroud, 0, 1.24, 0.08);
  add(head, ball(0.96, 0.88, 0.84), mat(cloakHex), 0, 0, 0);
  // Pointed ghost hood tip bending back
  const hoodTip = add(head, cone(0.46, 0.92), mat(cloakHex), 0, 0.62, -0.44);
  hoodTip.rotation.x = -0.95;

  // Dark void face opening with glowing hood trim
  add(head, ball(0.68, 0.56, 0.36), mat(0x0f172a), 0, -0.02, 0.64);
  add(head, new THREE.TorusGeometry(0.64, 0.045, 6, 24), flat(glowHex, 0.7), 0, -0.02, 0.68, false).scale.set(1.06, 0.88, 1);

  // Floating golden royal crown
  const crown = group(head, 0, 0.92, 0.12);
  add(crown, new THREE.CylinderGeometry(0.46, 0.38, 0.26, 10), mat(0xfacc15), 0, 0.08, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    add(crown, cone(0.11, 0.38), mat(0xfacc15), Math.cos(a) * 0.34, 0.34, Math.sin(a) * 0.34);
  }

  // Face Expressions inside hood void
  const faceHealthy = group(head, 0, 0.02, 0.96);
  [-1, 1].forEach((s) => {
    const eye = add(faceHealthy, diamondGeo(0.24, 0.16, 0.06), flat(glowHex), s * 0.28, 0.06, 0.02, false);
    eye.rotation.z = -s * 0.28;
  });
  // Zig-zag spooky grin
  for (let i = -2; i <= 2; i++) {
    add(faceHealthy, new THREE.BoxGeometry(0.16, 0.065, 0.06), flat(0xffffff), i * 0.12, -0.22 + (i % 2 === 0 ? 0.035 : -0.035), 0.02, false).rotation.z = i % 2 === 0 ? 0.45 : -0.45;
  }

  const faceHurt = group(head, 0, 0.02, 0.98);
  const hEyeGeo = chevronGeo(0.18, 0.06, 0.06);
  add(faceHurt, hEyeGeo, flat(glowHex), -0.28, 0.06, 0.02);
  const hR = add(faceHurt, hEyeGeo, flat(glowHex), 0.28, 0.06, 0.02);
  hR.rotation.y = Math.PI;
  add(faceHurt, new THREE.BoxGeometry(0.46, 0.08, 0.06), flat(0xffffff), 0, -0.24, 0.02, false);
  faceHurt.visible = false;

  const faceKo = group(head, 0, 0.02, 0.98);
  [-1, 1].forEach((s) => {
    add(faceKo, new THREE.TorusGeometry(0.14, 0.036, 8, 16), flat(glowHex), s * 0.28, 0.06, 0.02, false);
  });
  add(faceKo, ball(0.18, 0.12, 0.08), flat(0xfb7185), 0, -0.24, 0.02, false);
  faceKo.visible = false;

  // Orbiting spectral fire wisps with bright white-hot inner cores
  const wisps = [-1, 1].map((s, i) => {
    const wg = group(body, s * 1.98, 2.28, 0.1);
    add(wg, ball(0.18, 0.2, 0.18), flat(glowHex), 0, 0, 0, true);
    add(wg, cone(0.15, 0.34), flat(glowHex), 0, 0.22, 0, false);
    add(wg, ball(0.085, 0.1, 0.085), flat(0xffffff), 0, 0.02, 0.12, false);
    wg.userData = { s, phase: i * Math.PI };
    return wg;
  });

  const faces = { healthy: faceHealthy, hurt: faceHurt, ko: faceKo };
  const fx = createBossFxRig(kit, root, {
    targetY: 1.72,
    targetZ: 0.45,
    shieldRadius: 2.18,
    koStarY: 3.68,
    koStarRadius: 0.98,
    sweatX: 1.18,
    sweatY: 2.78
  });

  function update({ dt = 0, elapsed = 0, isAttacking = false, isRegenerating = false, isDefeated = false, hitFlash = 0, hpPct = 100, vol = 0, threshold = 68, reducedMotion = false }) {
    void dt;
    const isHurt = isAttacking || hitFlash > 0.18;
    const m = computeBossMotion(elapsed, { isAttacking, isDefeated, hitFlash, hpPct, reducedMotion });

    // Spooky floating bob (deflates into a slumped draped ghost sheet on K.O.!)
    const floatY = isDefeated ? -0.32 : 0.25 + Math.sin(elapsed * 2.2) * 0.2;
    body.position.set(m.shakeX, floatY, m.recoilZ);
    body.rotation.z = isDefeated ? -0.32 : m.tiltZ;
    shroud.scale.set(
      isDefeated ? 1.24 : m.squishX,
      isDefeated ? 0.62 : m.squishY,
      isDefeated ? 1.16 : m.squishX
    );

    // Undulating cloak tails
    for (let i = 0; i < tails.length; i++) {
      const t = tails[i];
      t.rotation.x = Math.sin(elapsed * 3.8 + t.userData.phase) * 0.24;
      t.rotation.z = Math.cos(elapsed * 2.6 + t.userData.phase) * 0.12;
    }

    // Floating crown hovers independently or tumbles askew on K.O.
    crown.position.x = isDefeated ? 0.56 : 0;
    crown.position.y = (isDefeated ? 0.64 : 0.94 + Math.sin(elapsed * 2.8 - 0.5) * 0.08);
    crown.rotation.y = elapsed * (reducedMotion ? 0.25 : 0.9);
    crown.rotation.z = isDefeated ? -0.72 : -m.tiltZ * 1.2;

    // Spectral sleeve hands wave / recoil
    [armL, armR].forEach(({ arm, s }, idx) => {
      if (isDefeated) {
        arm.rotation.set(0.5, 0, -s * 0.5);
      } else if (isAttacking) {
        arm.rotation.set(-0.45 + Math.sin(elapsed * 22 + idx) * 0.25, 0, -s * 0.35);
      } else {
        arm.rotation.set(Math.sin(elapsed * 2.1 + idx * 1.5) * 0.18, 0, -s * 0.1);
      }
    });

    // Core pulse & flanking orbiting fire wisps (kept clear of the face)
    core.scale.setScalar(1 + Math.sin(elapsed * 4.5) * 0.14);
    for (let i = 0; i < wisps.length; i++) {
      const w = wisps[i];
      const ang = elapsed * (reducedMotion ? 0.3 : 1.1) + w.userData.phase;
      w.position.set(
        w.userData.s * (2.05 + Math.cos(ang) * 0.24),
        2.32 + Math.sin(elapsed * 2.8 + w.userData.phase) * 0.24,
        -0.15 + Math.sin(ang) * 0.42
      );
    }

    applyBossFace(faces, { isDefeated, isHurt });
    arena.update(elapsed, { isAttacking, isDefeated, reducedMotion });
    fx.update({ elapsed, isAttacking, isRegenerating, isDefeated, hitFlash, hpPct, vol, threshold, reducedMotion });
  }

  function dispose() {
    kit.disposeObject(root);
  }

  update({ elapsed: 0, hpPct: 100 });
  return { root, update, dispose };
}
