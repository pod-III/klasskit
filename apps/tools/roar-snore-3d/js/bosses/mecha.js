/**
 * Voice Meter 3D — Mecha Boss
 * Variant 0: Volt-Bot 9000 (steel slate + electric cyan neon + scanning yellow visor)
 * Variant 1: Gold prototype support (brass gold + crimson neon)
 */
import * as THREE from 'three';
import {
  buildBattleArena,
  createBossFxRig,
  chevronGeo,
  roundedBoxGeo,
  applyBossFace,
  computeBossMotion
} from './shared.js';

function gearGeo(teeth = 8, outerR = 0.44, innerR = 0.34, depth = 0.12) {
  const shape = new THREE.Shape();
  const steps = teeth * 2;
  for (let i = 0; i < steps; i++) {
    const a0 = (i / steps) * Math.PI * 2;
    const a1 = ((i + 1) / steps) * Math.PI * 2;
    const r = i % 2 === 0 ? outerR : innerR;
    if (i === 0) shape.moveTo(Math.cos(a0) * r, Math.sin(a0) * r);
    else shape.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
    shape.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
  }
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  g.center();
  return g;
}

export function createMechaBoss(variant = 0, kit) {
  const { add, group, ball, cone, mat, flat } = kit;
  const isGold = variant === 1;

  const root = new THREE.Group();
  root.name = isGold ? 'boss-volt-bot-gold' : 'boss-volt-bot-9000';

  const metalHex = isGold ? 0xfacc15 : 0x94a3b8;
  const metalDarkHex = isGold ? 0xd97706 : 0x475569;
  const neonHex = isGold ? 0xef4444 : 0x38bdf8;

  const arena = buildBattleArena(kit, root, {
    baseColor: 0x1e293b,
    topColor: 0x334155,
    rimColor: neonHex,
    accentColor: 0xfde047,
    moteColor: neonHex,
    pillarColor: 0x475569,
    isRank2: isGold
  });

  const body = group(root, 0, 0, 0);

  // Hover thruster base & glowing exhaust cones
  const thrusters = [-1, 1].map((s) => {
    add(body, new THREE.CylinderGeometry(0.28, 0.36, 0.32, 10), mat(0x334155), s * 0.62, 0.56, 0);
    const jet = add(body, cone(0.26, 0.56), flat(neonHex, 0.86), s * 0.62, 0.24, 0, false);
    jet.rotation.x = Math.PI;
    return jet;
  });

  // Riveted rounded-box robot chassis + twin back jetpack thrusters (360° orbit craft)
  const torso = group(body, 0, 1.38, 0);
  add(torso, roundedBoxGeo(2.08, 1.38, 1.18, 0.22), mat(metalHex), 0, 0, 0);
  add(torso, roundedBoxGeo(1.76, 0.22, 1.24, 0.06), mat(metalDarkHex), 0, -0.62, 0);
  add(torso, roundedBoxGeo(1.24, 0.14, 0.12, 0.04), flat(0xfacc15), 0, -0.62, 0.62, false);
  // Twin back jetpack canisters
  [-0.44, 0.44].forEach((jx) => {
    add(torso, new THREE.CylinderGeometry(0.22, 0.26, 0.88, 10), mat(metalDarkHex), jx, 0.08, -0.72);
    add(torso, new THREE.CylinderGeometry(0.18, 0.22, 0.14, 10), mat(0xfacc15), jx, 0.56, -0.72);
  });

  // Corner rivets
  [
    [-0.86, 0.52], [0.86, 0.52],
    [-0.86, -0.46], [0.86, -0.46]
  ].forEach(([rx, ry]) => {
    add(torso, ball(0.06, 0.06, 0.05), mat(0x1e293b), rx, ry, 0.6, false);
  });

  // Spinning chest turbine core
  const core = group(torso, 0, 0.02, 0.58);
  add(core, new THREE.CylinderGeometry(0.46, 0.46, 0.14, 22), mat(0x0f172a), 0, 0, 0).rotation.x = Math.PI / 2;
  const turbine = add(core, gearGeo(8, 0.44, 0.32, 0.12), flat(neonHex), 0, 0, 0.06, true);
  add(core, new THREE.CylinderGeometry(0.18, 0.18, 0.16, 16), flat(0xfef08a), 0, 0, 0.08, true).rotation.x = Math.PI / 2;

  // Shoulder vent exhausts with glowing spark triangles
  [-1, 1].forEach((s) => {
    add(torso, roundedBoxGeo(0.42, 0.28, 0.64, 0.08), mat(metalDarkHex), s * 1.06, 0.62, -0.04);
    add(torso, cone(0.12, 0.28), flat(0xfde047), s * 1.06, 0.92, -0.04, false);
  });

  // 2-Joint Hydraulic Piston Claw Arms (with piston collar rings)
  const makeClawArm = (s) => {
    const arm = group(torso, s * 1.24, 0.06, 0.06);
    add(arm, roundedBoxGeo(0.56, 0.34, 0.42, 0.1), mat(metalHex), s * 0.22, 0, 0);
    add(arm, new THREE.CylinderGeometry(0.12, 0.12, 0.42, 10), mat(0x334155), s * 0.56, 0, 0).rotation.z = Math.PI / 2;
    add(arm, new THREE.TorusGeometry(0.145, 0.025, 6, 14), mat(0xfacc15), s * 0.52, 0, 0).rotation.y = Math.PI / 2;
    const claw = group(arm, s * 0.78, 0, 0.14);
    add(claw, ball(0.2, 0.2, 0.2), mat(0x334155), 0, 0, 0);
    const pTop = add(claw, roundedBoxGeo(0.42, 0.13, 0.14, 0.04), mat(0x1e293b), s * 0.24, 0.18, 0.08);
    pTop.rotation.z = s * 0.45;
    const pBot = add(claw, roundedBoxGeo(0.42, 0.13, 0.14, 0.04), mat(0x1e293b), s * 0.24, -0.18, 0.08);
    pBot.rotation.z = -s * 0.45;
    return { arm, claw, pTop, pBot, s };
  };
  const armL = makeClawArm(-1);
  const armR = makeClawArm(1);

  // Boxy Visor Head
  const head = group(torso, 0, 1.28, 0.06);
  add(head, roundedBoxGeo(1.68, 1.02, 1.02, 0.22), mat(metalHex), 0, 0, 0);
  // Dark recessed screen plate (dims slightly when powered down)
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  add(head, roundedBoxGeo(1.36, 0.56, 0.16, 0.12), screenMat, 0, 0.06, 0.48, true);

  // Top red beacon siren
  const sirenMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  add(head, new THREE.SphereGeometry(0.18, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), sirenMat, 0, 0.5, 0, true);

  // Dual springy lightning antennae
  const antennae = [-1, 1].map((s) => {
    const ag = group(head, s * 0.54, 0.5, 0);
    add(ag, new THREE.CylinderGeometry(0.04, 0.04, 0.58, 8), mat(0x1e293b), s * 0.08, 0.26, 0).rotation.z = -s * 0.28;
    add(ag, ball(0.13, 0.13, 0.13), flat(neonHex), s * 0.18, 0.56, 0, true);
    return ag;
  });

  // Mouth speaker grille
  const grille = group(head, 0, -0.32, 0.52);
  add(grille, roundedBoxGeo(0.84, 0.14, 0.08, 0.03), mat(0x1e293b), 0, 0, 0, false);
  [-0.24, 0, 0.24].forEach((gx) => {
    add(grille, new THREE.BoxGeometry(0.05, 0.12, 0.1), flat(0x64748b), gx, 0, 0.02, false);
  });

  // Face Expressions inside visor screen
  const faceHealthy = group(head, 0, 0.06, 0.57);
  [-1, 1].forEach((s) => {
    add(faceHealthy, ball(0.16, 0.16, 0.06), flat(neonHex), s * 0.36, 0, 0, false);
  });
  // Scanning yellow visor light bar
  const scanner = add(faceHealthy, roundedBoxGeo(0.14, 0.36, 0.06, 0.04), flat(0xfde047, 0.92), 0, 0, 0.04, false);

  const faceHurt = group(head, 0, 0.06, 0.58);
  const hEyeGeo = chevronGeo(0.17, 0.055, 0.06);
  add(faceHurt, hEyeGeo, flat(0xfacc15), -0.36, 0, 0.02);
  const hR = add(faceHurt, hEyeGeo, flat(0xfacc15), 0.36, 0, 0.02);
  hR.rotation.y = Math.PI;
  faceHurt.visible = false;

  const faceKo = group(head, 0, 0.06, 0.58);
  [-1, 1].forEach((s) => {
    add(faceKo, new THREE.TorusGeometry(0.15, 0.038, 8, 16), flat(neonHex), s * 0.36, 0, 0.02, false);
  });
  faceKo.visible = false;

  const faces = { healthy: faceHealthy, hurt: faceHurt, ko: faceKo };
  const fx = createBossFxRig(kit, root, {
    targetY: 1.56,
    targetZ: 0.48,
    shieldRadius: 2.24,
    koStarY: 3.48,
    koStarRadius: 1.02,
    sweatX: 1.24,
    sweatY: 2.74
  });

  function update({ dt = 0, elapsed = 0, isAttacking = false, isRegenerating = false, isDefeated = false, hitFlash = 0, hpPct = 100, vol = 0, threshold = 64, reducedMotion = false }) {
    void dt;
    const isHurt = isAttacking || hitFlash > 0.18;
    const m = computeBossMotion(elapsed, { isAttacking, isDefeated, hitFlash, hpPct, reducedMotion });

    // Hover bobbing (crashes hard onto dais when powered down on K.O.!)
    const hover = isDefeated ? -0.62 : Math.sin(elapsed * 2.8) * 0.14;
    body.position.set(m.shakeX, hover, m.recoilZ);
    body.rotation.z = isDefeated ? 0.18 : m.tiltZ;
    head.rotation.z = isDefeated ? -0.22 : 0;
    screenMat.color.setHex(isDefeated ? 0x1e293b : 0x0f172a);
    torso.scale.set(m.squishX, m.squishY, m.squishX);

    // Thruster flames
    for (let i = 0; i < thrusters.length; i++) {
      thrusters[i].visible = !isDefeated;
      thrusters[i].scale.y = 0.8 + Math.abs(Math.sin(elapsed * 26 + i)) * 0.45;
    }

    // Spinning chest turbine
    turbine.rotation.z = elapsed * (isDefeated ? 0.08 : isAttacking ? 8.5 : 2.1) * (reducedMotion ? 0.3 : 1);

    // Scanner bar sweeps across visor screen
    scanner.position.x = Math.sin(elapsed * 3.4) * 0.48;

    // Siren beacon pulse
    const sirenBright = Math.sin(elapsed * (isAttacking ? 18 : 6)) > 0;
    sirenMat.color.setHex(isDefeated ? 0x64748b : (sirenBright ? 0xfca5a5 : 0xef4444));

    // Antenna wiggle (droops sideways when knocked out!)
    antennae[0].rotation.z = isDefeated ? 0.58 : Math.sin(elapsed * (isAttacking ? 22 : 4)) * 0.12;
    antennae[1].rotation.z = isDefeated ? -0.68 : -Math.sin(elapsed * (isAttacking ? 22 : 4) + 0.5) * 0.12;

    // Claw pincers
    const pinch = isAttacking ? 0.15 + Math.abs(Math.sin(elapsed * 18)) * 0.28 : 0.45;
    [armL, armR].forEach(({ arm, pTop, pBot, s }, idx) => {
      arm.rotation.z = isDefeated ? -s * 0.45 : Math.sin(elapsed * 2.2 + idx * Math.PI) * 0.12;
      pTop.rotation.z = s * pinch;
      pBot.rotation.z = -s * pinch;
    });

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
