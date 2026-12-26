/**
 * Voice Meter 3D — Slime Bosses
 * Variant 0: Grumble Blob (emerald jelly + silver crown)
 * Variant 1: King Mega-Slime (royal pink jelly + jeweled gold crown)
 */
import * as THREE from 'three';
import {
  buildBattleArena,
  createBossFxRig,
  chevronGeo,
  applyBossFace,
  computeBossMotion
} from './shared.js';

export function createSlimeBoss(variant = 0, kit) {
  const { add, group, ball, cone, mat, flat, dk } = kit;
  const isRoyal = variant === 1;

  const root = new THREE.Group();
  root.name = isRoyal ? 'boss-king-mega-slime' : 'boss-grumble-blob';

  const bodyHex = isRoyal ? 0xf472b6 : 0x4ade80;
  const bodyDeepHex = isRoyal ? 0xdb2777 : 0x16a34a;
  const crownHex = isRoyal ? 0xfacc15 : 0xcbd5e1;
  const gemHex = isRoyal ? 0x38bdf8 : 0xef4444;
  const rimHex = isRoyal ? 0xf43f5e : 0x22c55e;
  const accentHex = isRoyal ? 0xfacc15 : 0xa3e635;

  const arena = buildBattleArena(kit, root, {
    baseColor: isRoyal ? 0x4c1d4b : 0x1f3a36,
    topColor: isRoyal ? 0x6b2868 : 0x2a5049,
    rimColor: rimHex,
    accentColor: accentHex,
    moteColor: isRoyal ? 0xfde047 : 0xbef264,
    pillarColor: isRoyal ? 0x581c87 : 0x1e3a34,
    isRank2: isRoyal
  });

  // Jelly puddle beneath the blob + glossy splash rim & popping slime droplets
  add(root, new THREE.CylinderGeometry(1.62, 1.84, 0.14, 18), mat(bodyDeepHex), 0, 0.08, 0.05);
  add(root, new THREE.TorusGeometry(1.66, 0.045, 6, 32), flat(bodyHex, 0.72), 0, 0.11, 0.05, false).rotation.x = Math.PI / 2;
  add(root, ball(0.42, 0.09, 0.34), mat(bodyHex), -1.48, 0.07, 0.72);
  add(root, ball(0.32, 0.08, 0.28), mat(bodyHex), 1.56, 0.07, 0.52);
  const puddleDrops = [
    [-1.78, 0.14, 0.42, 0.1],
    [1.82, 0.14, 0.22, 0.085],
    [-1.36, 0.13, 1.12, 0.08],
    [1.42, 0.13, 0.96, 0.095]
  ].map(([dx, dy, dz, r], idx) => {
    const d = add(root, ball(r, r, r), mat(bodyHex), dx, dy, dz, true);
    d.userData = { y0: dy, phase: idx * 1.7 };
    return d;
  });

  // Main squishy body
  const body = group(root, 0, 0.06, 0);

  // Slightly translucent chunky toon jelly dome + solid inner core
  const jellyMat = new THREE.MeshToonMaterial({
    color: bodyHex,
    gradientMap: kit.grad,
    transparent: true,
    opacity: 0.9
  });
  const domeGeo = new THREE.SphereGeometry(1.42, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.62);
  domeGeo.scale(1.12, 1.24, 0.98);
  const domeMesh = add(body, domeGeo, jellyMat, 0, 0.22, 0, true);
  // Bottom rounded belly cap
  add(body, ball(1.52, 0.44, 1.32), mat(bodyDeepHex), 0, 0.28, 0, false);

  // Glossy jelly top highlight patch
  const shine = add(body, ball(0.44, 0.18, 0.12), flat(0xffffff, 0.58), -0.58, 1.52, 0.88, false);
  shine.rotation.set(-0.35, -0.35, 0.4);
  add(body, ball(0.18, 0.1, 0.08), flat(0xffffff, 0.5), -0.92, 1.22, 1.06, false);

  // Pulsing internal nucleus core & floating jelly bubbles
  const core = group(body, 0, 0.82, 0.15);
  add(core, ball(0.42, 0.42, 0.42), flat(0xffffff, 0.34), 0, 0, 0, false);
  add(core, ball(0.22, 0.22, 0.22), flat(gemHex, 0.88), 0, 0, 0, false);

  const bubbles = [
    [-0.82, 0.72, 0.52, 0.16],
    [-0.95, 1.15, 0.24, 0.1],
    [0.84, 0.78, 0.48, 0.19],
    [0.98, 1.24, 0.18, 0.11]
  ].map(([x, y, z, r], idx) => {
    const b = add(body, ball(r, r, r), flat(0xffffff, 0.42), x, y, z, false);
    b.userData = { y0: y, phase: idx * 1.45 };
    return b;
  });

  // Squishy 2-joint waving arms & round blob fists
  const armL = group(body, -1.32, 0.92, 0.18);
  add(armL, ball(0.32, 0.26, 0.28), mat(bodyHex), -0.26, 0, 0);
  const fistL = add(armL, ball(0.34, 0.32, 0.32), mat(bodyDeepHex), -0.66, 0.06, 0.14);

  const armR = group(body, 1.32, 0.92, 0.18);
  add(armR, ball(0.32, 0.26, 0.28), mat(bodyHex), 0.26, 0, 0);
  const fistR = add(armR, ball(0.34, 0.32, 0.32), mat(bodyDeepHex), 0.66, 0.06, 0.14);

  // Secondary-lagged Royal Crown (with plush velvet cap for King Mega-Slime + full-circle jewel studs)
  const crown = group(body, 0, 2.02, 0.02);
  add(crown, new THREE.CylinderGeometry(0.62, 0.5, 0.38, 12), mat(crownHex), 0, 0.14, 0);
  if (isRoyal) {
    add(crown, ball(0.48, 0.36, 0.48), mat(0xe11d48), 0, 0.34, 0, true);
    add(crown, ball(0.11, 0.11, 0.11), flat(0xfef08a), 0, 0.72, 0, true);
  }
  const spikeGeo = cone(0.16, 0.48);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const sp = add(crown, spikeGeo, mat(crownHex), Math.cos(ang) * 0.48, 0.46, Math.sin(ang) * 0.48);
    sp.rotation.z = -Math.cos(ang) * 0.22;
    sp.rotation.x = Math.sin(ang) * 0.22;
    add(crown, ball(0.065, 0.065, 0.055), flat(i % 2 === 0 ? gemHex : 0xf43f5e), Math.cos(ang) * 0.56, 0.14, Math.sin(ang) * 0.56, false);
    if (isRoyal && i % 2 === 0) {
      add(crown, ball(0.085, 0.085, 0.085), flat(0xf43f5e), Math.cos(ang) * 0.55, 0.68, Math.sin(ang) * 0.55);
    }
  }
  add(crown, ball(0.14, 0.14, 0.1), flat(gemHex), 0, 0.18, 0.56);

  // Face container pinned right on the front dome surface (+ plush rosy cheeks)
  const faceRoot = group(body, 0, 1.02, 1.18);
  [-1, 1].forEach((s) => {
    add(faceRoot, ball(0.18, 0.1, 0.06), flat(isRoyal ? 0xfda4af : 0x86efac, 0.72), s * 0.74, -0.02, 0.05, false);
  });

  // Healthy face
  const faceHealthy = group(faceRoot);
  [-1, 1].forEach((s) => {
    add(faceHealthy, ball(0.24, 0.25, 0.12), flat(0xffffff), s * 0.46, 0.22, 0.12);
    add(faceHealthy, ball(0.12, 0.13, 0.08), dk, s * 0.42, 0.22, 0.22, false);
    add(faceHealthy, ball(0.055, 0.055, 0.04), flat(0xffffff), s * 0.47, 0.28, 0.27, false);
    const brow = add(faceHealthy, new THREE.BoxGeometry(0.46, 0.11, 0.1), dk, s * 0.46, 0.5, 0.22);
    brow.rotation.z = s * 0.28;
  });
  const jaw = group(faceRoot, 0, -0.14, 0.16);
  add(jaw, ball(0.48, 0.24, 0.16), mat(0x7f1d1d), 0, -0.06, 0);
  add(jaw, cone(0.09, 0.22), flat(0xffffff), -0.22, 0.06, 0.1).rotation.x = Math.PI;
  add(jaw, cone(0.09, 0.22), flat(0xffffff), 0.22, 0.06, 0.1).rotation.x = Math.PI;

  // Hurt face (> < eyes + wavy grimace)
  const faceHurt = group(faceRoot);
  const hEyeGeo = chevronGeo(0.2, 0.065, 0.09);
  add(faceHurt, hEyeGeo, dk, -0.46, 0.22, 0.18);
  const hEyeR = add(faceHurt, hEyeGeo, dk, 0.46, 0.22, 0.18);
  hEyeR.rotation.y = Math.PI;
  for (let i = -2; i <= 2; i++) {
    const seg = add(faceHurt, new THREE.BoxGeometry(0.18, 0.08, 0.09), dk, i * 0.15, -0.18 + (i % 2 === 0 ? 0.04 : -0.04), 0.22, false);
    seg.rotation.z = i % 2 === 0 ? 0.45 : -0.45;
  }
  faceHurt.visible = false;

  // KO face (spiral rings + tongue out)
  const faceKo = group(faceRoot);
  [-1, 1].forEach((s) => {
    add(faceKo, new THREE.TorusGeometry(0.18, 0.045, 8, 18), dk, s * 0.46, 0.22, 0.2, false);
    add(faceKo, new THREE.TorusGeometry(0.08, 0.03, 6, 14), dk, s * 0.46, 0.22, 0.22, false);
  });
  add(faceKo, ball(0.26, 0.18, 0.12), mat(0x7f1d1d), 0, -0.18, 0.16);
  add(faceKo, ball(0.13, 0.14, 0.09), mat(0xfb7185), 0.1, -0.32, 0.24);
  faceKo.visible = false;

  const faces = { healthy: faceHealthy, hurt: faceHurt, ko: faceKo };
  const fx = createBossFxRig(kit, root, {
    targetY: 1.15,
    targetZ: 0.72,
    shieldRadius: 2.08,
    koStarY: 2.95,
    koStarRadius: 0.96,
    sweatX: 1.24,
    sweatY: 1.98
  });

  function update({ dt = 0, elapsed = 0, isAttacking = false, isRegenerating = false, isDefeated = false, hitFlash = 0, hpPct = 100, vol = 0, threshold = 42, reducedMotion = false }) {
    void dt;
    const isHurt = isAttacking || hitFlash > 0.18;
    const m = computeBossMotion(elapsed, { isAttacking, isDefeated, hitFlash, hpPct, reducedMotion });

    // Chunky jelly bounce & recoil (hilarious flat pancake-splat K.O.!)
    body.position.set(m.shakeX, 0.06 + (isDefeated ? -0.04 : Math.abs(m.breath) * 0.08), m.recoilZ);
    body.scale.set(
      isDefeated ? 1.32 : m.squishX,
      isDefeated ? 0.56 : m.squishY,
      isDefeated ? 1.24 : m.squishX
    );
    body.rotation.z = isDefeated ? 0.08 : m.tiltZ;

    // Slight bright flash tint when struck
    domeMesh.material.emissive?.setHex?.(0x000000);
    if (hitFlash > 0.15 && !isDefeated) {
      jellyMat.color.setHex(0xffffff).lerp(new THREE.Color(bodyHex), 1 - hitFlash * 0.52);
    } else {
      jellyMat.color.setHex(bodyHex);
    }

    // Internal core & floating bubbles + popping puddle droplets
    const corePulse = 1 + Math.sin(elapsed * 4.2) * 0.12;
    core.scale.setScalar(corePulse);
    for (let i = 0; i < bubbles.length; i++) {
      const b = bubbles[i];
      b.position.y = b.userData.y0 + Math.sin(elapsed * 2.4 + b.userData.phase) * 0.1;
    }
    for (let i = 0; i < puddleDrops.length; i++) {
      const d = puddleDrops[i];
      d.position.y = d.userData.y0 + (isDefeated ? 0 : Math.abs(Math.sin(elapsed * 2.1 + d.userData.phase)) * 0.14);
    }

    // Arms wave or flail when hurt
    const armAmp = isDefeated ? 0 : (isAttacking ? 0.55 : 0.22);
    armL.rotation.z = isDefeated ? -1.15 : Math.sin(elapsed * (isAttacking ? 18 : 2.8)) * armAmp + (isAttacking ? 0.45 : 0);
    armR.rotation.z = isDefeated ? 1.15 : -Math.sin(elapsed * (isAttacking ? 18 : 2.8) + 0.6) * armAmp - (isAttacking ? 0.45 : 0);
    fistL.position.y = 0.06 + Math.sin(elapsed * 4) * 0.05;
    fistR.position.y = 0.06 - Math.sin(elapsed * 4) * 0.05;

    // Secondary-lagged crown bob & knocked-askew slide on K.O.
    crown.position.x = isDefeated ? 0.46 : 0;
    crown.rotation.z = isDefeated ? -0.58 : -m.tiltZ * 1.4 + Math.sin(elapsed * 2.2 - 0.6) * 0.06;
    crown.position.y = isDefeated ? 1.92 : 2.02 + Math.sin(elapsed * 3.1 - 0.5) * 0.05;

    // Jaw chomp
    jaw.scale.y = isAttacking ? 1.25 : 0.88 + Math.abs(Math.sin(elapsed * 3)) * 0.24;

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
