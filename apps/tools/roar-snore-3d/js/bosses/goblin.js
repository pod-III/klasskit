/**
 * Voice Meter 3D — Goblin Bosses
 * Variant 0: Rumble Imp (lime skin + spiked wooden club + orange armor)
 * Variant 1: Warlord Snarl (violet skin + double battle axe + triple mohawk + gold armor)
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

export function createGoblinBoss(variant = 0, kit) {
  const { add, group, ball, cone, taper, mat, flat, dk } = kit;
  const isWarlord = variant === 1;

  const root = new THREE.Group();
  root.name = isWarlord ? 'boss-warlord-snarl' : 'boss-rumble-imp';

  const skinHex = isWarlord ? 0xa855f7 : 0x84cc16;
  const skinDarkHex = isWarlord ? 0x7e22ce : 0x4d7c0f;
  const armorHex = isWarlord ? 0xf59e0b : 0xf97316;
  const steelHex = 0x475569;

  const arena = buildBattleArena(kit, root, {
    baseColor: isWarlord ? 0x3b175c : 0x2e3b1f,
    topColor: isWarlord ? 0x52217a : 0x3f5228,
    rimColor: isWarlord ? 0xc084fc : 0xa3e635,
    accentColor: armorHex,
    moteColor: 0xfde047,
    pillarColor: isWarlord ? 0x3f2358 : 0x334155,
    isRank2: isWarlord
  });

  const body = group(root, 0, 0, 0);

  // Stubby armored boots/feet
  [-1, 1].forEach((s) => {
    add(body, ball(0.32, 0.2, 0.4), mat(0x334155), s * 0.56, 0.16, 0.18);
    add(body, roundedBoxGeo(0.36, 0.14, 0.16, 0.05), mat(armorHex), s * 0.56, 0.28, 0.36);
  });

  // Squat armored torso, leather belt, front tabard apron & rivets
  const torso = group(body, 0, 0.96, 0);
  add(torso, ball(1.06, 0.78, 0.84), mat(steelHex), 0, 0, 0);
  add(torso, roundedBoxGeo(1.82, 0.26, 1.56, 0.1), mat(0x78350f), 0, -0.34, 0);
  add(torso, roundedBoxGeo(0.56, 0.46, 0.14, 0.06), mat(isWarlord ? 0x991b1b : 0x92400e), 0, -0.58, 0.76);
  [-0.56, 0.56].forEach((rx) => {
    add(torso, ball(0.055, 0.055, 0.05), flat(0xfde047), rx, -0.34, 0.79, false);
  });
  const strap = add(torso, new THREE.BoxGeometry(0.24, 1.38, 1.52), mat(armorHex), 0, 0.1, 0);
  strap.rotation.z = -0.38;

  // Glowing chest buckle core
  const core = group(torso, 0, -0.02, 0.82);
  add(core, ball(0.26, 0.26, 0.14), mat(armorHex), 0, 0, 0);
  add(core, ball(0.13, 0.13, 0.1), flat(0xfef08a), 0, 0, 0.09, false);

  // Shoulder pauldrons with iron rim studs
  [-1, 1].forEach((s) => {
    const p = add(torso, ball(0.38, 0.32, 0.36), mat(armorHex), s * 1.02, 0.46, 0);
    add(p, cone(0.09, 0.34), mat(0xfef08a), s * 0.18, 0.28, 0).rotation.z = -s * 0.45;
    add(p, ball(0.06, 0.06, 0.05), flat(0xfef08a), s * 0.05, 0.05, 0.33, false);
  });

  // Articulated Left Arm + Club / Double-Headed Battle Axe
  const armL = group(torso, -1.12, 0.28, 0.05);
  add(armL, taper([[0, 0, 0], [-0.42, -0.18, 0.18], [-0.66, -0.04, 0.44]], 0.22, 0.2), mat(skinHex));
  const handL = group(armL, -0.7, -0.02, 0.48);
  add(handL, ball(0.27, 0.27, 0.27), mat(skinHex));

  const weapon = group(handL, -0.04, 0.18, 0.08);
  weapon.rotation.set(0.18, 0, 0.34);
  if (isWarlord) {
    // Double-headed curved crescent steel battle axe
    add(weapon, new THREE.CylinderGeometry(0.065, 0.075, 1.62, 8), mat(0x78350f), 0, 0.52, 0);
    const axeShape = new THREE.Shape();
    axeShape.moveTo(0.06, -0.18);
    axeShape.lineTo(0.48, -0.44);
    axeShape.quadraticCurveTo(0.68, 0, 0.48, 0.44);
    axeShape.lineTo(0.06, 0.18);
    axeShape.closePath();
    const axeGeo = new THREE.ExtrudeGeometry(axeShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
    axeGeo.center();
    const bladeR = add(weapon, axeGeo, mat(0xe2e8f0), 0.34, 1.02, 0);
    const bladeL = add(weapon, axeGeo, mat(0xe2e8f0), -0.34, 1.02, 0);
    bladeL.rotation.y = Math.PI;
    bladeR.rotation.z = 0;
    add(weapon, new THREE.BoxGeometry(0.06, 0.56, 0.12), flat(0xffffff, 0.65), 0.52, 1.02, 0, false);
    add(weapon, new THREE.BoxGeometry(0.06, 0.56, 0.12), flat(0xffffff, 0.65), -0.52, 1.02, 0, false);
    add(weapon, ball(0.12, 0.12, 0.12), mat(0xf59e0b), 0, 1.02, 0);
    add(weapon, ball(0.1, 0.1, 0.1), flat(0xfde047), 0, 1.38, 0);
  } else {
    // Chunky spiked club
    add(weapon, new THREE.CylinderGeometry(0.19, 0.07, 1.22, 10), mat(0x78350f), 0, 0.48, 0);
    add(weapon, ball(0.22, 0.22, 0.22), mat(0x94a3b8), 0, 1.02, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const sp = add(weapon, cone(0.065, 0.24), mat(0xe2e8f0), Math.cos(a) * 0.2, 0.96, Math.sin(a) * 0.2);
      sp.rotation.z = -Math.cos(a) * 1.4;
      sp.rotation.x = Math.sin(a) * 1.4;
    }
  }

  // Right arm with clawed fist
  const armR = group(torso, 1.12, 0.28, 0.05);
  add(armR, taper([[0, 0, 0], [0.42, -0.18, 0.18], [0.66, -0.02, 0.46]], 0.22, 0.2), mat(skinHex));
  const handR = group(armR, 0.7, 0.02, 0.5);
  add(handR, ball(0.27, 0.27, 0.27), mat(skinHex));
  [-0.12, 0, 0.12].forEach((ox) => {
    add(handR, cone(0.05, 0.22), mat(0xfef08a), ox, 0.06, 0.28).rotation.x = Math.PI / 2;
  });

  // Oversized Goblin Head + brow headband strap
  const head = group(torso, 0, 1.15, 0.12);
  add(head, ball(0.92, 0.78, 0.78), mat(skinHex), 0, 0, 0);
  const band = add(head, new THREE.TorusGeometry(0.79, 0.065, 8, 28), mat(isWarlord ? 0xf59e0b : 0x334155), 0, 0.42, 0);
  band.rotation.x = Math.PI / 2 - 0.12;
  // Pointy goblin nose
  const nose = add(head, cone(0.18, 0.46), mat(skinDarkHex), 0, -0.06, 0.86);
  nose.rotation.x = Math.PI * 0.56;

  // Long twitching pointed ears
  const ears = [-1, 1].map((s) => {
    const eg = group(head, s * 0.78, 0.08, -0.02);
    const ear = add(eg, cone(0.24, 0.98), mat(skinHex), s * 0.36, 0.16, -0.08);
    ear.rotation.z = -s * 1.15;
    ear.rotation.x = -0.15;
    add(eg, cone(0.11, 0.56), mat(isWarlord ? 0xe879f9 : 0xbef264), s * 0.34, 0.14, 0.02, false).rotation.z = -s * 1.15;
    return eg;
  });

  // Curved ivory horns
  [-1, 1].forEach((s) => {
    add(head, taper([[s * 0.46, 0.52, 0.06], [s * 0.74, 0.94, 0.16], [s * 0.66, 1.24, 0.28]], 0.15, 0.025), mat(0xfef08a));
  });

  // War crest / mohawk
  const crest = group(head, 0, 0.74, 0);
  add(crest, cone(0.18, 0.56), mat(armorHex), 0, 0.18, 0);
  if (isWarlord) {
    add(crest, cone(0.15, 0.48), mat(0xef4444), -0.26, 0.12, -0.06).rotation.z = 0.26;
    add(crest, cone(0.15, 0.48), mat(0xef4444), 0.26, 0.12, -0.06).rotation.z = -0.26;
  }

  // Face Expressions
  const faceHealthy = group(head, 0, -0.02, 0.64);
  [-1, 1].forEach((s) => {
    add(faceHealthy, ball(0.22, 0.2, 0.12), flat(0xfef08a), s * 0.38, 0.18, 0.06);
    add(faceHealthy, ball(0.11, 0.11, 0.08), flat(0xdc2626), s * 0.36, 0.18, 0.14, false);
    add(faceHealthy, ball(0.055, 0.055, 0.05), dk, s * 0.36, 0.18, 0.19, false);
    const brow = add(faceHealthy, new THREE.BoxGeometry(0.42, 0.1, 0.1), dk, s * 0.38, 0.4, 0.16);
    brow.rotation.z = s * 0.34;
  });
  const jaw = group(faceHealthy, 0, -0.28, 0.08);
  add(jaw, roundedBoxGeo(0.84, 0.16, 0.14, 0.06), dk, 0, 0, 0, false);
  // Upward protruding lower tusks
  add(jaw, cone(0.095, 0.34), flat(0xffffff), -0.32, 0.16, 0.08).rotation.z = 0.12;
  add(jaw, cone(0.095, 0.34), flat(0xffffff), 0.32, 0.16, 0.08).rotation.z = -0.12;

  const faceHurt = group(head, 0, -0.02, 0.66);
  const hEyeGeo = chevronGeo(0.19, 0.065, 0.08);
  add(faceHurt, hEyeGeo, dk, -0.38, 0.18, 0.12);
  const hR = add(faceHurt, hEyeGeo, dk, 0.38, 0.18, 0.12);
  hR.rotation.y = Math.PI;
  for (let i = -2; i <= 2; i++) {
    add(faceHurt, new THREE.BoxGeometry(0.17, 0.08, 0.08), dk, i * 0.14, -0.28 + (i % 2 === 0 ? 0.04 : -0.04), 0.14, false).rotation.z = i % 2 === 0 ? 0.42 : -0.42;
  }
  faceHurt.visible = false;

  const faceKo = group(head, 0, -0.02, 0.66);
  [-1, 1].forEach((s) => {
    add(faceKo, new THREE.TorusGeometry(0.17, 0.045, 8, 18), dk, s * 0.38, 0.18, 0.12, false);
    add(faceKo, new THREE.TorusGeometry(0.075, 0.028, 6, 14), dk, s * 0.38, 0.18, 0.14, false);
  });
  add(faceKo, ball(0.24, 0.16, 0.1), mat(0x7f1d1d), 0, -0.28, 0.1);
  faceKo.visible = false;

  const faces = { healthy: faceHealthy, hurt: faceHurt, ko: faceKo };
  const fx = createBossFxRig(kit, root, {
    targetY: 1.52,
    targetZ: 0.42,
    shieldRadius: 2.15,
    koStarY: 3.32,
    koStarRadius: 0.96,
    sweatX: 1.16,
    sweatY: 2.48
  });

  function update({ dt = 0, elapsed = 0, isAttacking = false, isRegenerating = false, isDefeated = false, hitFlash = 0, hpPct = 100, vol = 0, threshold = 48, reducedMotion = false }) {
    void dt;
    const isHurt = isAttacking || hitFlash > 0.18;
    const m = computeBossMotion(elapsed, { isAttacking, isDefeated, hitFlash, hpPct, reducedMotion });

    body.position.set(m.shakeX, isDefeated ? -0.14 : 0, m.recoilZ);
    body.rotation.z = isDefeated ? -0.28 : m.tiltZ;
    torso.scale.set(m.squishX, m.squishY, m.squishX);

    // Twitchy ears & crest bob
    ears[0].rotation.z = isDefeated ? -0.68 : Math.sin(elapsed * 4.5) * 0.08;
    ears[1].rotation.z = isDefeated ? 0.68 : -Math.sin(elapsed * 4.5 + 0.8) * 0.08;
    crest.rotation.z = -m.tiltZ * 0.9;

    // Weapon swing taunt vs dramatic slump droop on KO
    if (isDefeated) {
      armL.rotation.set(0.92, 0.25, -0.85);
      armR.rotation.set(0.62, 0, 0.78);
      head.rotation.x = 0.34;
    } else if (isAttacking) {
      armL.rotation.set(-0.45 + Math.sin(elapsed * 22) * 0.25, 0, 0.35);
      armR.rotation.set(-0.35 - Math.sin(elapsed * 22) * 0.25, 0, -0.35);
      head.rotation.x = -0.18;
    } else {
      armL.rotation.set(Math.sin(elapsed * 2.4) * 0.22, 0, 0.08);
      armR.rotation.set(-Math.sin(elapsed * 2.4) * 0.18, 0, -0.08);
      head.rotation.x = Math.sin(elapsed * 1.9) * 0.06;
    }

    // Core pulse
    core.scale.setScalar(1 + Math.sin(elapsed * 5.0) * 0.1);
    jaw.position.y = -0.28 + (isAttacking ? -0.05 : Math.sin(elapsed * 3.5) * 0.025);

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
