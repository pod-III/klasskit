/**
 * Voice Meter 3D — Yeti Bosses
 * Variant 0: Frost Stomper (snow white fur + sky blue skin + ice spikes)
 * Variant 1: Blizzard Titan (periwinkle indigo fur + royal blue skin + triple ice crown)
 */
import * as THREE from 'three';
import {
  buildBattleArena,
  createBossFxRig,
  chevronGeo,
  diamondGeo,
  roundedBoxGeo,
  applyBossFace,
  computeBossMotion
} from './shared.js';

export function createYetiBoss(variant = 0, kit) {
  const { add, group, ball, cone, taper, mat, flat, dk } = kit;
  const isTitan = variant === 1;

  const root = new THREE.Group();
  root.name = isTitan ? 'boss-blizzard-titan' : 'boss-frost-stomper';

  const furHex = isTitan ? 0xc7d2fe : 0xf1f5f9;
  const furShadeHex = isTitan ? 0x818cf8 : 0xbae6fd;
  const skinHex = isTitan ? 0x4f46e5 : 0x0284c7;
  const iceHex = 0x67e8f9;

  const arena = buildBattleArena(kit, root, {
    baseColor: isTitan ? 0x26325e : 0x334e68,
    topColor: isTitan ? 0x4a5e96 : 0xcbd5e1,
    rimColor: 0x38bdf8,
    accentColor: 0xa5f3fc,
    moteColor: 0xe0f2fe,
    pillarColor: isTitan ? 0x3c4b7d : 0x64748b,
    isRank2: isTitan
  });

  // Sculpted glacial icicle clusters framing the plinth
  [-1, 1].forEach((s) => {
    const ic = group(root, s * 2.15, 0.02, 0.56);
    add(ic, cone(0.22, 0.82), mat(iceHex), 0, 0.36, 0).rotation.z = -s * 0.14;
    add(ic, cone(0.15, 0.56), mat(0xa5f3fc), s * 0.24, 0.22, 0.14).rotation.z = -s * 0.32;
    add(ic, cone(0.12, 0.44), mat(0xe0f2fe), -s * 0.18, 0.18, 0.2).rotation.z = s * 0.2;
  });

  const body = group(root, 0, 0, 0);

  // Heavy stompy snowy legs & blue clawed feet
  [-1, 1].forEach((s) => {
    add(body, ball(0.46, 0.48, 0.44), mat(furShadeHex), s * 0.68, 0.38, 0);
    add(body, ball(0.42, 0.2, 0.48), mat(skinHex), s * 0.68, 0.14, 0.18);
    [-0.18, 0, 0.18].forEach((ox) => {
      add(body, cone(0.06, 0.22), flat(0xffffff), s * 0.68 + ox, 0.1, 0.64).rotation.x = Math.PI / 2;
    });
  });

  // Shaggy mountain torso + layered fluffy chest/shoulder fur tufts
  const torso = group(body, 0, 1.38, 0);
  add(torso, ball(1.26, 1.12, 1.02), mat(furHex), 0, 0, 0);
  add(torso, ball(1.06, 0.68, 0.92), mat(furShadeHex), 0, -0.36, -0.06, false);
  [-0.56, 0, 0.56].forEach((tx, idx) => {
    const tuft = add(torso, cone(0.24, 0.46), mat(furHex), tx, idx === 1 ? -0.78 : -0.7, 0.72);
    tuft.rotation.x = Math.PI - 0.18;
  });
  [-1, 1].forEach((s) => {
    add(torso, ball(0.32, 0.24, 0.3), mat(furHex), s * 0.86, 0.68, 0.42);
  });

  // Jagged shoulder ice spikes
  [-1, 1].forEach((s) => {
    const sp1 = add(torso, cone(0.24, 0.78), mat(iceHex), s * 1.12, 0.86, 0);
    sp1.rotation.z = -s * 0.56;
    const sp2 = add(torso, cone(0.16, 0.54), mat(0xa5f3fc), s * 1.36, 0.62, -0.18);
    sp2.rotation.z = -s * 0.85;
  });

  // Diamond Glacial Core
  const core = group(torso, 0, -0.12, 0.98);
  add(core, diamondGeo(0.28, 0.38, 0.14), mat(iceHex));
  add(core, diamondGeo(0.16, 0.22, 0.16), flat(0xecfeff), 0, 0, 0.04, false);

  // Massive snowy arms & blue clawed fists
  const armL = group(torso, -1.28, 0.38, 0.05);
  add(armL, ball(0.46, 0.62, 0.44), mat(furHex), -0.28, -0.32, 0.06).rotation.z = -0.22;
  const fistL = group(armL, -0.46, -0.92, 0.24);
  add(fistL, ball(0.44, 0.38, 0.42), mat(skinHex));
  [-0.18, 0, 0.18].forEach((ox) => {
    add(fistL, cone(0.06, 0.26), flat(0xffffff), ox, -0.28, 0.28).rotation.x = Math.PI * 0.78;
  });

  const armR = group(torso, 1.28, 0.38, 0.05);
  add(armR, ball(0.46, 0.62, 0.44), mat(furHex), 0.28, -0.32, 0.06).rotation.z = 0.22;
  const fistR = group(armR, 0.46, -0.92, 0.24);
  add(fistR, ball(0.44, 0.38, 0.42), mat(skinHex));
  [-0.18, 0, 0.18].forEach((ox) => {
    add(fistR, cone(0.06, 0.26), flat(0xffffff), ox, -0.28, 0.28).rotation.x = Math.PI * 0.78;
  });

  // Recessed blue Yeti Face & Horns
  const head = group(torso, 0, 0.64, 0.34);
  add(head, ball(0.84, 0.64, 0.56), mat(skinHex), 0, 0, 0.22);

  // Curved golden ram horns with sculpted ridge bands
  [-1, 1].forEach((s) => {
    add(head, taper([[s * 0.62, 0.52, -0.02], [s * 0.96, 0.88, 0.06], [s * 0.78, 1.22, 0.24]], 0.18, 0.03), mat(0xfde047));
    add(head, new THREE.TorusGeometry(0.16, 0.035, 6, 14), mat(0xd97706), s * 0.78, 0.72, 0.02).rotation.set(0.95, 0, s * 0.5);
    add(head, new THREE.TorusGeometry(0.12, 0.03, 6, 14), mat(0xd97706), s * 0.92, 0.94, 0.08).rotation.set(1.25, 0, -s * 0.2);
  });

  // Ice crown
  const crown = group(head, 0, 0.68, -0.02);
  add(crown, cone(0.22, 0.62), mat(iceHex), 0, 0.26, 0);
  if (isTitan) {
    add(crown, cone(0.16, 0.48), mat(0xa5f3fc), -0.32, 0.16, 0).rotation.z = 0.3;
    add(crown, cone(0.16, 0.48), mat(0xa5f3fc), 0.32, 0.16, 0).rotation.z = -0.3;
  }

  // Face Expressions
  const faceHealthy = group(head, 0, 0.02, 0.68);
  [-1, 1].forEach((s) => {
    add(faceHealthy, ball(0.2, 0.2, 0.11), flat(0xffffff), s * 0.36, 0.14, 0.04);
    add(faceHealthy, ball(0.09, 0.095, 0.07), dk, s * 0.32, 0.14, 0.13, false);
    const brow = add(faceHealthy, roundedBoxGeo(0.46, 0.12, 0.1, 0.04), flat(0xe0f2fe), s * 0.36, 0.36, 0.14);
    brow.rotation.z = s * 0.26;
  });
  const jaw = group(faceHealthy, 0, -0.26, 0.05);
  add(jaw, roundedBoxGeo(0.84, 0.24, 0.16, 0.08), mat(0x1e293b), 0, 0, 0, false);
  add(jaw, cone(0.095, 0.28), flat(0xffffff), -0.24, 0.08, 0.1);
  add(jaw, cone(0.095, 0.28), flat(0xffffff), 0.24, 0.08, 0.1);

  const faceHurt = group(head, 0, 0.02, 0.7);
  const hEyeGeo = chevronGeo(0.18, 0.06, 0.08);
  add(faceHurt, hEyeGeo, flat(0xffffff), -0.36, 0.14, 0.12);
  const hR = add(faceHurt, hEyeGeo, flat(0xffffff), 0.36, 0.14, 0.12);
  hR.rotation.y = Math.PI;
  for (let i = -2; i <= 2; i++) {
    add(faceHurt, new THREE.BoxGeometry(0.17, 0.08, 0.08), flat(0xe0f2fe), i * 0.14, -0.26 + (i % 2 === 0 ? 0.04 : -0.04), 0.12, false).rotation.z = i % 2 === 0 ? 0.42 : -0.42;
  }
  faceHurt.visible = false;

  const faceKo = group(head, 0, 0.02, 0.7);
  [-1, 1].forEach((s) => {
    add(faceKo, new THREE.TorusGeometry(0.16, 0.04, 8, 18), flat(0xffffff), s * 0.36, 0.14, 0.12, false);
    add(faceKo, new THREE.TorusGeometry(0.07, 0.026, 6, 14), flat(0xffffff), s * 0.36, 0.14, 0.14, false);
  });
  add(faceKo, ball(0.22, 0.14, 0.1), mat(0x0f172a), 0, -0.26, 0.1);
  faceKo.visible = false;

  // Orbiting floating frost crystal shards
  const frostShards = [-1, 1].map((s, i) => {
    const sh = add(body, diamondGeo(0.18, 0.34, 0.12), flat(iceHex), s * 2.05, 2.35, -0.1, true);
    sh.userData = { s, phase: i * Math.PI };
    return sh;
  });

  const faces = { healthy: faceHealthy, hurt: faceHurt, ko: faceKo };
  const fx = createBossFxRig(kit, root, {
    targetY: 1.65,
    targetZ: 0.65,
    shieldRadius: 2.22,
    koStarY: 3.42,
    koStarRadius: 1.02,
    sweatX: 1.28,
    sweatY: 2.66
  });

  function update({ dt = 0, elapsed = 0, isAttacking = false, isRegenerating = false, isDefeated = false, hitFlash = 0, hpPct = 100, vol = 0, threshold = 54, reducedMotion = false }) {
    void dt;
    const isHurt = isAttacking || hitFlash > 0.18;
    const m = computeBossMotion(elapsed, { isAttacking, isDefeated, hitFlash, hpPct, reducedMotion });

    body.position.set(m.shakeX, isDefeated ? -0.22 : 0, m.recoilZ);
    body.rotation.set(isDefeated ? -0.18 : 0, 0, isDefeated ? 0.26 : m.tiltZ);
    torso.scale.set(m.squishX, m.squishY, m.squishX);

    if (isDefeated) {
      armL.rotation.set(0.65, 0, -0.95);
      armR.rotation.set(0.65, 0, 0.95);
      head.rotation.x = 0.28;
    } else if (isAttacking) {
      armL.rotation.set(-0.6 + Math.sin(elapsed * 20) * 0.22, 0, -0.2);
      armR.rotation.set(-0.6 - Math.sin(elapsed * 20) * 0.22, 0, 0.2);
      head.rotation.x = -0.12;
    } else {
      const sway = Math.sin(elapsed * 2.0) * 0.18;
      armL.rotation.set(sway, 0, 0.06);
      armR.rotation.set(-sway, 0, -0.06);
      head.rotation.x = Math.sin(elapsed * 1.6) * 0.05;
    }

    core.scale.setScalar(1 + Math.sin(elapsed * 4.0) * 0.1);
    for (let i = 0; i < frostShards.length; i++) {
      const sh = frostShards[i];
      sh.position.y = 2.35 + Math.sin(elapsed * 2.5 + sh.userData.phase) * 0.24;
      sh.rotation.y = elapsed * (reducedMotion ? 0.25 : 1.6) + sh.userData.phase;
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
