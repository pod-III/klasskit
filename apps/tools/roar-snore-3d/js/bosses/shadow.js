/**
 * Voice Meter 3D — Shadow / Wyvern Bosses
 * Variant 0: Storm Wyvern (deep indigo + electric sky blue lightning wings & horns)
 * Variant 1: Supernova Overlord (imperial violet + blazing gold supernova halo ring)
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

export function createShadowBoss(variant = 0, kit) {
  const { add, group, ball, cone, taper, plate, mat, flat } = kit;
  const isOverlord = variant === 1;

  const root = new THREE.Group();
  root.name = isOverlord ? 'boss-supernova-overlord' : 'boss-storm-wyvern';

  const bodyHex = isOverlord ? 0xa855f7 : 0x6366f1;
  const bodyDeepHex = isOverlord ? 0x3b0764 : 0x1e1b4b;
  const boltHex = isOverlord ? 0xfde047 : 0x38bdf8;

  const arena = buildBattleArena(kit, root, {
    baseColor: isOverlord ? 0x2e0b4f : 0x191a3d,
    topColor: isOverlord ? 0x4c1d95 : 0x312e81,
    rimColor: bodyHex,
    accentColor: boltHex,
    moteColor: boltHex,
    pillarColor: bodyDeepHex,
    isRank2: isOverlord
  });

  const body = group(root, 0, 0.08, 0);

  // Armored wyvern torso + layered belly chevron scales
  const torso = group(body, 0, 1.42, 0);
  add(torso, ball(0.92, 0.98, 0.84), mat(bodyHex), 0, 0, 0);
  add(torso, ball(0.76, 0.62, 0.72), mat(bodyDeepHex), 0, -0.35, -0.06, false);
  [-0.56, -0.78].forEach((py, idx) => {
    const sc = add(torso, new THREE.BoxGeometry(0.68 - idx * 0.14, 0.11, 0.16), mat(bodyDeepHex), 0, py, 0.62 - idx * 0.12, true);
    sc.rotation.x = 0.28;
  });
  // Dorsal spine fins for richer side-orbit silhouette
  [0.52, 0.12, -0.28].forEach((sy) => {
    const fin = add(torso, cone(0.14, 0.42), flat(boltHex), 0, sy, -0.84);
    fin.rotation.x = -1.25;
  });

  // Glowing plasma diamond core
  const core = group(torso, 0, 0.04, 0.84);
  add(core, diamondGeo(0.38, 0.56, 0.16), flat(boltHex), 0, 0, 0, true);
  add(core, diamondGeo(0.22, 0.34, 0.18), flat(0xffffff), 0, 0, 0.04, false);

  // 2-Joint whipping barbed tail curving out behind
  const tailSegs = Array.from({ length: 8 }, (_, i) => {
    const r = 0.28 - i * 0.024;
    return add(body, ball(r, r, r * 1.3), mat(i % 2 === 0 ? bodyHex : bodyDeepHex));
  });
  const tailSpike = add(body, cone(0.24, 0.66), flat(boltHex), 0, 0, 0, true);
  tailSpike.rotation.x = Math.PI / 2;

  // Towering extruded lightning wings (reusing toon.js SVG plate helper)
  const wingPath = 'M0 0 L-115 -140 L-275 -195 L-215 -78 L-245 -22 L-160 14 L-120 75 L-42 56 Z';
  const wings = [1, -1].map((s) => {
    const mount = group(torso, -0.72 * s, 0.44, -0.18);
    mount.scale.x = s;
    const wg = group(mount);
    plate(wg, wingPath, 0, 0, mat(bodyHex));
    // Glowing lightning wing rib accents + bone talon hook at wing crest
    add(wg, taper([[0, 0, 0.06], [-1.08, 1.34, 0.06], [-2.5, 1.82, 0.06]], 0.09, 0.03), flat(boltHex));
    add(wg, taper([[-1.08, 1.34, 0.06], [-1.85, 0.65, 0.06]], 0.065, 0.025), flat(boltHex));
    add(wg, cone(0.11, 0.38), flat(0xfef08a), -1.16, 1.56, 0.06).rotation.z = 0.2;
    return wg;
  });

  // Armored Wyvern Head, Sculpted Cheek Fangs & Towering Lightning Horns
  const head = group(torso, 0, 1.26, 0.12);
  add(head, ball(0.82, 0.66, 0.72), mat(bodyHex), 0, 0, 0);
  add(head, ball(0.56, 0.3, 0.42), mat(bodyDeepHex), 0, -0.22, 0.46, true);
  [-1, 1].forEach((s) => {
    const spike = add(head, cone(0.12, 0.36), mat(bodyHex), s * 0.78, -0.14, 0.12);
    spike.rotation.z = -s * 1.4;
  });
  // Angular dragon crest brow
  add(head, cone(0.22, 0.62), flat(boltHex), 0, 0.68, 0.02);

  // Towering jagged lightning horns
  [-1, 1].forEach((s) => {
    add(head, taper([[s * 0.44, 0.42, 0], [s * 0.88, 0.96, -0.1], [s * 1.16, 1.48, 0.08]], 0.19, 0.03), flat(boltHex));
  });

  // Supernova Overlord dual counter-rotating blazing gold halo rings behind head
  let halo = null;
  let haloInner = null;
  if (isOverlord) {
    halo = group(head, 0, 0.18, -0.38);
    add(halo, new THREE.TorusGeometry(1.18, 0.07, 8, 36), flat(0xfde047, 0.9), 0, 0, 0, true);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const ray = add(halo, cone(0.085, 0.34), flat(0xfacc15), Math.cos(a) * 1.34, Math.sin(a) * 1.34, 0, false);
      ray.rotation.z = a - Math.PI / 2;
    }
    haloInner = group(head, 0, 0.18, -0.32);
    add(haloInner, new THREE.TorusGeometry(0.88, 0.035, 6, 30), flat(0xffffff, 0.78), 0, 0, 0, false);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      add(haloInner, diamondGeo(0.11, 0.2, 0.06), flat(0xfef08a), Math.cos(a) * 0.96, Math.sin(a) * 0.96, 0, false).rotation.z = a - Math.PI / 2;
    }
  }

  // Face Expressions
  const faceHealthy = group(head, 0, -0.02, 0.66);
  [-1, 1].forEach((s) => {
    const eye = add(faceHealthy, diamondGeo(0.24, 0.13, 0.07), flat(boltHex), s * 0.34, 0.1, 0.04, false);
    eye.rotation.z = -s * 0.28;
    const brow = add(faceHealthy, new THREE.BoxGeometry(0.42, 0.09, 0.09), mat(bodyDeepHex), s * 0.34, 0.28, 0.1, false);
    brow.rotation.z = s * 0.3;
  });
  const jaw = group(faceHealthy, 0, -0.26, 0.06);
  add(jaw, new THREE.BoxGeometry(0.68, 0.08, 0.08), flat(0xffffff), 0, 0, 0, false);
  add(jaw, cone(0.07, 0.22), flat(0xffffff), -0.24, -0.08, 0.06).rotation.x = Math.PI;
  add(jaw, cone(0.07, 0.22), flat(0xffffff), 0.24, -0.08, 0.06).rotation.x = Math.PI;

  const faceHurt = group(head, 0, -0.02, 0.68);
  const hEyeGeo = chevronGeo(0.18, 0.06, 0.07);
  add(faceHurt, hEyeGeo, flat(boltHex), -0.34, 0.1, 0.06);
  const hR = add(faceHurt, hEyeGeo, flat(boltHex), 0.34, 0.1, 0.06);
  hR.rotation.y = Math.PI;
  add(faceHurt, new THREE.BoxGeometry(0.54, 0.08, 0.06), flat(0xffffff), 0, -0.26, 0.06, false);
  faceHurt.visible = false;

  const faceKo = group(head, 0, 0.02, 0.68);
  [-1, 1].forEach((s) => {
    add(faceKo, new THREE.TorusGeometry(0.15, 0.038, 8, 16), flat(boltHex), s * 0.34, 0.08, 0.06, false);
  });
  add(faceKo, ball(0.2, 0.13, 0.09), mat(0x0f172a), 0, -0.26, 0.06, false);
  faceKo.visible = false;

  // Orbiting storm diamond shards
  const shards = [-1, 1].map((s, i) => {
    const sh = add(body, diamondGeo(0.16, 0.34, 0.1), flat(boltHex), s * 2.25, 2.75, 0.1, true);
    sh.userData = { s, phase: i * Math.PI };
    return sh;
  });

  const tailCurve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(-0.3, 0.85, -0.7),
    new THREE.Vector3(-1.3, 0.45, -1.2),
    new THREE.Vector3(-2.1, 0.65, -0.5),
    new THREE.Vector3(-2.3, 1.4, 0.15)
  );
  const scratchTan = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);

  const faces = { healthy: faceHealthy, hurt: faceHurt, ko: faceKo };
  const fx = createBossFxRig(kit, root, {
    targetY: 1.65,
    targetZ: 0.48,
    shieldRadius: 2.38,
    koStarY: 3.72,
    koStarRadius: 1.05,
    sweatX: 1.28,
    sweatY: 2.86
  });

  function update({ dt = 0, elapsed = 0, isAttacking = false, isRegenerating = false, isDefeated = false, hitFlash = 0, hpPct = 100, vol = 0, threshold = 72, reducedMotion = false }) {
    void dt;
    const isHurt = isAttacking || hitFlash > 0.18;
    const m = computeBossMotion(elapsed, { isAttacking, isDefeated, hitFlash, hpPct, reducedMotion });

    const hover = isDefeated ? -0.58 : 0.08 + Math.sin(elapsed * 2.5) * 0.12;
    body.position.set(m.shakeX, hover, m.recoilZ);
    body.rotation.z = isDefeated ? 0.24 : m.tiltZ;
    head.rotation.z = isDefeated ? -0.26 : 0;
    torso.scale.set(m.squishX, m.squishY, m.squishX);

    // Wing flap (folds limply down on K.O.)
    const flapSpeed = isAttacking ? 16 : 3.2;
    const flapAmp = isDefeated ? 0 : (isAttacking ? 0.28 : 0.18);
    const flap = Math.sin(elapsed * flapSpeed) * flapAmp;
    wings[0].rotation.set(0, isDefeated ? -0.82 : -0.18 + flap * 0.45, isDefeated ? 0.62 : flap);
    wings[1].rotation.set(0, isDefeated ? -0.82 : -0.18 + flap * 0.45, isDefeated ? 0.62 : flap);

    // Whipping curved tail
    const wag = Math.sin(elapsed * (isAttacking ? 9.5 : 2.8)) * (isDefeated ? 0.12 : 0.55);
    tailCurve.v2.set(-2.05, 0.7 + wag * 0.3, -0.5 + wag);
    tailCurve.v3.set(-2.25 + wag * 0.35, 1.45 + Math.abs(wag) * 0.45, 0.15 + wag * 0.4);
    for (let i = 0; i < tailSegs.length; i++) {
      const u = i / (tailSegs.length - 1);
      tailCurve.getPointAt(u, tailSegs[i].position);
      tailCurve.getTangentAt(u, scratchTan);
      tailSegs[i].quaternion.setFromUnitVectors(zAxis, scratchTan);
    }
    tailSpike.position.copy(tailSegs[tailSegs.length - 1].position);
    tailSpike.quaternion.copy(tailSegs[tailSegs.length - 1].quaternion);
    tailSpike.rotateX(Math.PI / 2);

    // Dual counter-rotating supernova halo rings
    if (halo) {
      halo.rotation.z = elapsed * (isDefeated ? 0.12 : 1.05) * (reducedMotion ? 0.25 : 1);
    }
    if (haloInner) {
      haloInner.visible = !isDefeated;
      haloInner.rotation.z = -elapsed * (reducedMotion ? 0.3 : 1.65);
    }

    // Core pulse & orbiting storm shards
    core.scale.setScalar(1 + Math.sin(elapsed * 5.2) * 0.12);
    for (let i = 0; i < shards.length; i++) {
      const sh = shards[i];
      const ang = elapsed * (reducedMotion ? 0.25 : 1.4) + sh.userData.phase;
      sh.position.set(Math.cos(ang) * 2.2, 2.7 + Math.sin(elapsed * 3.0 + sh.userData.phase) * 0.22, Math.sin(ang) * 0.85);
      sh.rotation.y = elapsed * 2;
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
