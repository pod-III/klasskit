/**
 * Voice Meter 3D — Golem Bosses
 * Variant 0: Cinder Crusher (slate rock + blazing orange magma)
 * Variant 1: Volcano Colossus (basalt charcoal + crimson lava + dual horn crown)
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

export function createGolemBoss(variant = 0, kit) {
  const { add, group, cone, mat, flat } = kit;
  const isVolcano = variant === 1;

  const root = new THREE.Group();
  root.name = isVolcano ? 'boss-volcano-colossus' : 'boss-cinder-crusher';

  const stoneHex = isVolcano ? 0x44403c : 0x64748b;
  const stoneDeepHex = isVolcano ? 0x292524 : 0x334155;
  const lavaHex = isVolcano ? 0xef4444 : 0xf97316;

  const arena = buildBattleArena(kit, root, {
    baseColor: isVolcano ? 0x291a16 : 0x2b323d,
    topColor: isVolcano ? 0x422a22 : 0x475569,
    rimColor: lavaHex,
    accentColor: 0xfacc15,
    moteColor: isVolcano ? 0xf87171 : 0xfdba74,
    pillarColor: stoneDeepHex,
    isRank2: isVolcano
  });

  // Craggy basalt spikes framing the volcanic dais
  [-1, 1].forEach((s) => {
    const sp = add(root, cone(0.24, 0.76), mat(stoneDeepHex), s * 2.18, 0.34, 0.42);
    sp.rotation.z = -s * 0.26;
    add(sp, cone(0.11, 0.28), flat(lavaHex), 0, 0.26, 0.14, false);
  });

  const body = group(root, 0, 0, 0);

  // Heavy floating pedestal legs
  [-1, 1].forEach((s) => {
    add(body, new THREE.DodecahedronGeometry(0.46, 0).scale(0.95, 1.05, 0.9), mat(stoneDeepHex), s * 0.68, 0.42, 0);
    add(body, roundedBoxGeo(0.56, 0.22, 0.62, 0.08), mat(stoneHex), s * 0.68, 0.14, 0.12);
  });

  // Monolithic faceted stone torso
  const torso = group(body, 0, 1.48, 0);
  add(torso, new THREE.DodecahedronGeometry(1.18, 0).scale(1.16, 1.0, 0.88), mat(stoneHex), 0, 0, 0);

  // Magma fissures across front shoulders, lower chest, AND back (for 360° orbit craft)
  [-1, 1].forEach((s) => {
    const crack = add(torso, new THREE.BoxGeometry(0.52, 0.09, 0.12), flat(lavaHex), s * 0.68, 0.42, 0.84, false);
    crack.rotation.z = -s * 0.46;
    const bCrack = add(torso, new THREE.BoxGeometry(0.46, 0.09, 0.12), flat(lavaHex), s * 0.56, 0.24, -0.84, false);
    bCrack.rotation.z = s * 0.42;
  });
  add(torso, new THREE.BoxGeometry(0.11, 0.42, 0.12), flat(lavaHex), 0, -0.62, 0.88, false);
  add(torso, new THREE.OctahedronGeometry(0.28, 0), flat(lavaHex), 0, 0.08, -0.9, false);

  // Floating angled magma shoulder collar rune plates
  const collarPlates = [-1, 1].map((s) => {
    const cp = add(torso, roundedBoxGeo(0.54, 0.18, 0.46, 0.06), mat(stoneDeepHex), s * 1.12, 0.96, 0);
    cp.rotation.z = -s * 0.42;
    add(cp, new THREE.BoxGeometry(0.32, 0.07, 0.1), flat(lavaHex), 0, 0.06, 0.22, false);
    return cp;
  });

  // Spinning molten chest core
  const core = group(torso, 0, -0.02, 0.92);
  const coreRing = add(core, new THREE.TorusGeometry(0.42, 0.11, 8, 20), flat(lavaHex), 0, 0, 0, true);
  add(core, new THREE.CylinderGeometry(0.32, 0.32, 0.1, 16), flat(0xfef08a), 0, 0, -0.02, false).rotation.x = Math.PI / 2;
  const coreGem = add(core, new THREE.OctahedronGeometry(0.22, 0), flat(lavaHex), 0, 0, 0.08, false);

  // Floating disconnected magma boulder arms & huge faceted fists
  const makeBoulderArm = (s) => {
    const arm = group(torso, s * 1.48, 0.22, 0.08);
    add(arm, new THREE.DodecahedronGeometry(0.36, 0), mat(stoneDeepHex), s * 0.06, 0.12, 0);
    // Glowing floating tether dot between forearm and shoulder
    add(arm, new THREE.OctahedronGeometry(0.12, 0), flat(lavaHex), -s * 0.22, 0.26, 0, false);
    const fist = group(arm, s * 0.38, -0.58, 0.28);
    add(fist, new THREE.DodecahedronGeometry(0.52, 0).scale(0.95, 1.08, 0.95), mat(stoneHex));
    const knuckle = add(fist, new THREE.BoxGeometry(0.44, 0.1, 0.12), flat(lavaHex), 0, 0.06, 0.42, false);
    knuckle.rotation.z = s * 0.35;
    return { arm, fist };
  };
  const armL = makeBoulderArm(-1);
  const armR = makeBoulderArm(1);

  // Blocky Monolith Head & dual lava horn crown
  const head = group(torso, 0, 1.24, 0.12);
  add(head, roundedBoxGeo(1.36, 1.02, 0.98, 0.16), mat(stoneHex), 0, 0, 0);
  add(head, roundedBoxGeo(1.16, 0.24, 0.26, 0.06), mat(stoneDeepHex), 0, 0.32, 0.44);

  [-1, 1].forEach((s) => {
    const horn = add(head, cone(0.19, isVolcano ? 0.78 : 0.62), flat(lavaHex), s * 0.44, 0.74, 0.02);
    horn.rotation.z = -s * 0.24;
  });

  // Face Expressions
  const faceHealthy = group(head, 0, 0.02, 0.46);
  [-1, 1].forEach((s) => {
    const eye = add(faceHealthy, new THREE.BoxGeometry(0.36, 0.16, 0.09), flat(0xfef08a), s * 0.32, 0.08, 0.08);
    eye.rotation.z = -s * 0.24;
  });
  // Jagged lava grin
  const jaw = group(faceHealthy, 0, -0.26, 0.08);
  for (let i = -2; i <= 2; i++) {
    add(jaw, new THREE.BoxGeometry(0.2, 0.09, 0.08), flat(lavaHex), i * 0.16, i % 2 === 0 ? 0.04 : -0.04, 0.02, false).rotation.z = i % 2 === 0 ? -0.35 : 0.35;
  }

  const faceHurt = group(head, 0, 0.02, 0.48);
  const hEyeGeo = chevronGeo(0.18, 0.06, 0.08);
  add(faceHurt, hEyeGeo, flat(0xfde047), -0.32, 0.08, 0.1);
  const hR = add(faceHurt, hEyeGeo, flat(0xfde047), 0.32, 0.08, 0.1);
  hR.rotation.y = Math.PI;
  add(faceHurt, roundedBoxGeo(0.68, 0.11, 0.08, 0.03), flat(0xfacc15), 0, -0.26, 0.08, false);
  faceHurt.visible = false;

  const faceKo = group(head, 0, 0.02, 0.48);
  [-1, 1].forEach((s) => {
    add(faceKo, new THREE.TorusGeometry(0.14, 0.04, 8, 16), flat(0xfef08a), s * 0.32, 0.08, 0.1, false);
  });
  add(faceKo, new THREE.BoxGeometry(0.46, 0.14, 0.09), mat(0x7c2d12), 0, -0.26, 0.08, false);
  faceKo.visible = false;

  // Orbiting cinder boulders
  const boulders = [-1, 1].map((s, i) => {
    const bg = group(body, s * 2.15, 2.55, -0.15);
    add(bg, new THREE.DodecahedronGeometry(0.24, 0), mat(stoneHex), 0, 0, 0);
    add(bg, new THREE.OctahedronGeometry(0.09, 0), flat(i === 0 ? lavaHex : 0xfacc15), 0, 0.04, 0.22, false);
    bg.userData = { s, phase: i * Math.PI };
    return bg;
  });

  const faces = { healthy: faceHealthy, hurt: faceHurt, ko: faceKo };
  const fx = createBossFxRig(kit, root, {
    targetY: 1.65,
    targetZ: 0.45,
    shieldRadius: 2.32,
    koStarY: 3.55,
    koStarRadius: 1.04,
    sweatX: 1.24,
    sweatY: 2.92
  });

  function update({ dt = 0, elapsed = 0, isAttacking = false, isRegenerating = false, isDefeated = false, hitFlash = 0, hpPct = 100, vol = 0, threshold = 60, reducedMotion = false }) {
    void dt;
    const isHurt = isAttacking || hitFlash > 0.18;
    const m = computeBossMotion(elapsed, { isAttacking, isDefeated, hitFlash, hpPct, reducedMotion });

    body.position.set(m.shakeX, 0, m.recoilZ);
    body.rotation.z = isDefeated ? -0.15 : m.tiltZ;
    torso.position.y = 1.48 + (isDefeated ? -0.28 : m.breath * 0.07);
    torso.scale.set(m.squishX, m.squishY, m.squishX);

    // Spinning molten core (dims & halts on K.O.)
    const spinSpeed = isDefeated ? 0.12 : isAttacking ? 5.2 : 1.4;
    coreRing.rotation.z = elapsed * (reducedMotion ? 0.3 : spinSpeed);
    coreGem.rotation.z = -elapsed * (reducedMotion ? 0.3 : spinSpeed * 1.4);
    coreGem.rotation.y = elapsed * 1.2;
    coreGem.visible = !isDefeated;

    // Floating boulder fists hover, slam, or crash flat onto the dais on K.O.
    if (isDefeated) {
      armL.arm.position.set(-1.62, -0.62, 0.36);
      armR.arm.position.set(1.62, -0.62, 0.36);
      armL.arm.rotation.z = -0.82;
      armR.arm.rotation.z = 0.82;
      head.rotation.z = 0.22;
      collarPlates[0].position.y = 0.56;
      collarPlates[1].position.y = 0.56;
    } else if (isAttacking) {
      armL.arm.position.set(-1.48, 0.35 + Math.sin(elapsed * 22) * 0.16, 0.08);
      armR.arm.position.set(1.48, 0.35 - Math.sin(elapsed * 22) * 0.16, 0.08);
      armL.arm.rotation.z = 0.28;
      armR.arm.rotation.z = -0.28;
      head.rotation.z = 0;
      collarPlates[0].position.y = 1.06;
      collarPlates[1].position.y = 1.06;
    } else {
      armL.arm.position.set(-1.48, 0.22 + Math.sin(elapsed * 2.2) * 0.12, 0.08);
      armR.arm.position.set(1.48, 0.22 + Math.sin(elapsed * 2.2 + 1.5) * 0.12, 0.08);
      armL.arm.rotation.z = 0;
      armR.arm.rotation.z = 0;
      head.rotation.z = 0;
      collarPlates[0].position.y = 0.96 + Math.sin(elapsed * 2.5) * 0.06;
      collarPlates[1].position.y = 0.96 + Math.sin(elapsed * 2.5 + 1.1) * 0.06;
    }

    for (let i = 0; i < boulders.length; i++) {
      const b = boulders[i];
      const ang = elapsed * (reducedMotion ? 0.2 : 0.9) + b.userData.phase;
      b.position.set(Math.cos(ang) * 2.15, 2.55 + Math.sin(elapsed * 2.4 + b.userData.phase) * 0.2, Math.sin(ang) * 0.65 - 0.15);
      b.rotation.set(elapsed * 0.8, elapsed * 1.1, 0);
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
