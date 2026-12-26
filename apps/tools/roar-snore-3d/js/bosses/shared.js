/**
 * Voice Meter 3D — Shared 3D Arena Dais, Geometry Helpers & Reactive Boss VFX
 * Provides chunky toon rounded boxes, 5-point extruded stars, octagonal battle
 * arenas, shield-regen bubbles, hit starbursts, damage cracks, orbiting K.O.
 * stars, and a full 3D sonic roar beam that rotates cleanly with camera orbit.
 */
import * as THREE from 'three';

/**
 * Rounded box geometry extruded in Z and centered on all axes.
 */
export function roundedBoxGeo(w, h, d, r = 0.12, segs = 6) {
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw * 0.85, hh * 0.85);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + rad, -hh);
  shape.lineTo(hw - rad, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  shape.lineTo(hw, hh - rad);
  shape.quadraticCurveTo(hw, hh, hw - rad, hh);
  shape.lineTo(-hw + rad, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  shape.lineTo(-hw, -hh + rad);
  shape.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.02, d - rad * 0.4),
    bevelEnabled: true,
    bevelThickness: rad * 0.2,
    bevelSize: rad * 0.18,
    bevelSegments: 2,
    curveSegments: segs
  });
  geo.center();
  return geo;
}

/**
 * Chunky 5-point star extrusion for K.O. halo, crowns, and hit bursts.
 */
export function starGeo(outerR = 0.26, innerR = 0.12, depth = 0.08) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const ang = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(ang) * rad;
    const y = Math.sin(ang) * rad;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.25,
    bevelSize: outerR * 0.05,
    bevelSegments: 1
  });
  geo.center();
  return geo;
}

/**
 * Jagged chevron (used for hurt "> <" eyes and lightning crests).
 */
export function chevronGeo(size = 0.22, thickness = 0.07, depth = 0.08) {
  const shape = new THREE.Shape();
  shape.moveTo(-size, size * 0.72);
  shape.lineTo(size * 0.6, 0);
  shape.lineTo(-size, -size * 0.72);
  shape.lineTo(-size + thickness * 1.15, -size * 0.72 - thickness * 0.45);
  shape.lineTo(size * 0.6 + thickness * 1.5, 0);
  shape.lineTo(-size + thickness * 1.15, size * 0.72 + thickness * 0.45);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geo.center();
  return geo;
}

/**
 * Chunky faceted lightning diamond / crystal shard.
 */
export function diamondGeo(rx = 0.22, ry = 0.34, rz = 0.14) {
  const geo = new THREE.OctahedronGeometry(1, 0);
  geo.scale(rx, ry, rz);
  return geo;
}

/**
 * Builds an octagonal battle arena dais with glowing trim rings, flanking
 * pillars, and floating ambient motes. Returns { motes, haloRing, update }.
 */
export function buildBattleArena(kit, root, {
  baseColor = 0x334155,
  topColor = 0x475569,
  rimColor = 0x38bdf8,
  accentColor = 0xfacc15,
  moteColor = 0xfde047,
  pillarColor = 0x475569,
  pillarCount = 4,
  isRank2 = false
} = {}) {
  const { add, group, ball, mat, flat } = kit;

  // Main stepped stone dais
  add(root, new THREE.CylinderGeometry(2.92, 3.28, 0.46, 10), mat(baseColor), 0, -0.32, 0);
  add(root, new THREE.CylinderGeometry(2.58, 2.86, 0.14, 10), mat(topColor), 0, -0.05, 0);

  // Glowing battle circle inlays on the platform floor
  const outerRing = add(
    root,
    new THREE.TorusGeometry(2.26, isRank2 ? 0.055 : 0.04, 8, 48),
    flat(rimColor, isRank2 ? 0.92 : 0.75),
    0, 0.035, 0,
    false
  );
  outerRing.rotation.x = Math.PI / 2;

  const innerRing = add(
    root,
    new THREE.TorusGeometry(1.56, 0.028, 6, 36),
    flat(accentColor, 0.52),
    0, 0.038, 0,
    false
  );
  innerRing.rotation.x = Math.PI / 2;

  // Flanking cracked arena pillars with floating crystal toppers
  const pGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.92, 6);
  const capGeo = new THREE.OctahedronGeometry(0.18, 0);
  capGeo.scale(0.85, 1.35, 0.85);
  const caps = [];
  for (let i = 0; i < pillarCount; i++) {
    const t = pillarCount === 2
      ? (i === 0 ? -0.78 : 0.78) * Math.PI
      : (-0.82 + (i / Math.max(1, pillarCount - 1)) * 0.64) * Math.PI + (i >= pillarCount / 2 ? 0.82 * Math.PI : 0);
    const angle = pillarCount === 4
      ? [-2.52, -1.98, -1.16, -0.62][i]
      : t;
    const dist = 2.68 + (i % 2) * 0.16;
    const hScale = (i === 1 || i === 2) ? 1.25 : 0.82;
    const px = Math.cos(angle) * dist;
    const pz = Math.sin(angle) * dist;
    const pg = group(root, px, -0.02, pz);
    add(pg, pGeo, mat(pillarColor), 0, 0.42 * hScale, 0).scale.y = hScale;
    const cap = add(pg, capGeo, flat(i % 2 === 0 ? rimColor : accentColor), 0, 0.92 * hScale + 0.34, 0);
    cap.userData = { baseY: 0.92 * hScale + 0.34, phase: i * 1.6 };
    caps.push(cap);
  }

  // Soft grounding contact shadow disk right beneath the boss
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.48, 28),
    flat(0x0f172a, 0.34)
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.042, 0.02);
  root.add(contactShadow);

  // Subtle floating arena rune halo behind the boss
  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(isRank2 ? 2.28 : 2.1, isRank2 ? 0.055 : 0.036, 8, 42),
    flat(accentColor, isRank2 ? 0.48 : 0.3)
  );
  haloRing.position.set(0, 1.78, -1.25);
  root.add(haloRing);

  // Floating background rank-2 star emblem (camera-facing, spins on Z so it never becomes a sliver)
  let rankEmblem = null;
  if (isRank2) {
    rankEmblem = add(root, starGeo(0.52, 0.24, 0.08), flat(accentColor, 0.82), 0, 3.88, -1.35, true);
  }

  // Arena floating motes
  const moteGeo = ball(0.055, 0.055, 0.055);
  const moteMat = flat(moteColor, 0.78);
  const motes = Array.from({ length: 14 }, (_, i) => {
    const ang = (i / 14) * Math.PI * 2;
    const rad = 2.6 + (i % 3) * 0.55;
    const m = add(root, moteGeo, moteMat, Math.cos(ang) * rad, 0.6 + (i % 5) * 0.62, Math.sin(ang) * rad * 0.7 - 0.6, false);
    m.userData = { ang, rad, y0: 0.6 + (i % 5) * 0.62, phase: i * 1.17 };
    return m;
  });

  function update(elapsed, { isAttacking = false, isDefeated = false, reducedMotion = false } = {}) {
    const speed = reducedMotion ? 0.2 : (isAttacking ? 2.6 : 0.85);
    outerRing.rotation.z = elapsed * 0.16 * speed;
    innerRing.rotation.z = -elapsed * 0.22 * speed;
    haloRing.rotation.z = elapsed * (isDefeated ? 0.08 : 0.38) * (reducedMotion ? 0.25 : 1);
    haloRing.rotation.x = Math.sin(elapsed * 0.55) * 0.12;
    const pulse = isAttacking ? 1 + Math.sin(elapsed * 18) * 0.05 : 1 + Math.sin(elapsed * 1.8) * 0.025;
    haloRing.scale.setScalar(pulse);

    if (rankEmblem) {
      rankEmblem.rotation.z = elapsed * (reducedMotion ? 0.15 : 0.75);
      rankEmblem.position.y = 3.88 + Math.sin(elapsed * 2.2) * 0.1;
    }

    for (let i = 0; i < caps.length; i++) {
      const c = caps[i];
      c.position.y = c.userData.baseY + Math.sin(elapsed * 2.0 + c.userData.phase) * (reducedMotion ? 0.02 : 0.1);
      c.rotation.y = elapsed * (reducedMotion ? 0.2 : 1.1) + c.userData.phase;
    }

    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      const u = m.userData;
      const t = elapsed * (reducedMotion ? 0.18 : 0.7) + u.phase;
      m.position.set(
        Math.cos(u.ang + t * 0.18) * u.rad,
        u.y0 + ((t * 0.42) % 2.4),
        Math.sin(u.ang + t * 0.18) * u.rad * 0.65 - 0.6
      );
      m.scale.setScalar(0.65 + 0.45 * Math.sin(elapsed * 2.8 + u.phase));
    }
  }

  return { outerRing, innerRing, haloRing, motes, update };
}

/**
 * Shared 3D Battle Effects mounted on the boss root:
 * - Shield Regen Bubble (visible when regenerating)
 * - Sonic Roar Beam shooting from front-bottom into the boss chest when attacking
 * - Impact Flash Burst & Sparks when hit
 * - Orbiting Golden K.O. Stars when defeated
 * - Tension Sweat Drops when critical (<33% HP)
 */
export function createBossFxRig(kit, root, {
  targetY = 1.65,
  targetZ = 0.25,
  shieldRadius = 2.05,
  koStarY = 3.15,
  koStarRadius = 0.92,
  sweatX = 1.18,
  sweatY = 2.35
} = {}) {
  const { add, group, ball, flat } = kit;

  // 1. Shield Regen Bubble (translucent cyan sphere + clean geodesic EdgesGeometry cage + orbiting rune bands + healing sparkles)
  const shieldGroup = group(root, 0, targetY, 0);
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.14,
    depthWrite: false
  });
  const shieldShell = new THREE.Mesh(new THREE.SphereGeometry(shieldRadius, 24, 18), shieldMat);
  shieldGroup.add(shieldShell);

  const shieldCageGeo = new THREE.IcosahedronGeometry(shieldRadius * 1.03, 1);
  const shieldEdgesGeo = new THREE.EdgesGeometry(shieldCageGeo, 2);
  shieldCageGeo.dispose();
  const shieldWireMat = new THREE.LineBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.45
  });
  const shieldWire = new THREE.LineSegments(shieldEdgesGeo, shieldWireMat);
  shieldGroup.add(shieldWire);

  const shieldBandGeo = new THREE.TorusGeometry(shieldRadius * 1.06, 0.032, 6, 40);
  const shieldBandMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.55,
    depthWrite: false
  });
  const shieldBandA = new THREE.Mesh(shieldBandGeo, shieldBandMat);
  shieldBandA.rotation.x = Math.PI * 0.42;
  const shieldBandB = new THREE.Mesh(shieldBandGeo, shieldBandMat);
  shieldBandB.rotation.set(Math.PI * 0.46, Math.PI * 0.35, 0.4);
  shieldGroup.add(shieldBandA);
  shieldGroup.add(shieldBandB);

  const healGeo = new THREE.OctahedronGeometry(0.085, 0);
  const healMotes = Array.from({ length: 8 }, (_, i) => {
    const hm = new THREE.Mesh(
      healGeo,
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x67e8f9 : 0x6ee7b7,
        transparent: true,
        opacity: 0.85,
        depthWrite: false
      })
    );
    hm.userData = { ang: (i / 8) * Math.PI * 2, offset: i / 8 };
    shieldGroup.add(hm);
    return hm;
  });
  shieldGroup.visible = false;

  // 2. Hit Flash Starburst (centered slightly lower on chest so hurt eyes stay clearly readable)
  const burstGroup = group(root, 0, targetY - 0.32, targetZ + 0.55);
  const burstOuter = new THREE.Mesh(
    starGeo(1.06, 0.48, 0.06),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.65,
      depthWrite: false
    })
  );
  const burstInner = new THREE.Mesh(
    starGeo(0.66, 0.3, 0.08),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.78,
      depthWrite: false
    })
  );
  burstInner.rotation.z = Math.PI / 5;
  burstGroup.add(burstOuter);
  burstGroup.add(burstInner);
  burstGroup.visible = false;

  // 3. 3D Sonic Roar Beam (from player front-bottom into the boss chest)
  const beamGroup = group(root, 0, 0, 0);
  const beamStart = new THREE.Vector3(0, 0.05, 5.4);
  const beamEnd = new THREE.Vector3(0, targetY - 0.36, targetZ + 0.42);
  const beamVec = new THREE.Vector3().subVectors(beamEnd, beamStart);
  const beamLen = beamVec.length();
  const beamMid = new THREE.Vector3().addVectors(beamStart, beamEnd).multiplyScalar(0.5);
  const beamQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), beamVec.clone().normalize());

  const beamAxis = new THREE.Group();
  beamAxis.position.copy(beamMid);
  beamAxis.quaternion.copy(beamQuat);
  beamGroup.add(beamAxis);

  const outerBeamMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.38,
    depthWrite: false
  });
  const outerBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.22, beamLen, 16, 1, true), outerBeamMat);
  beamAxis.add(outerBeam);

  const innerBeamMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.76,
    depthWrite: false
  });
  const innerBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.1, beamLen, 12), innerBeamMat);
  beamAxis.add(innerBeam);

  // Glowing Launch Emitter Ring at the mouth of the beam
  const emitterMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.86,
    depthWrite: false
  });
  const emitterRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.065, 8, 28), emitterMat);
  emitterRing.rotation.x = Math.PI / 2;
  emitterRing.position.y = -beamLen * 0.49;
  beamAxis.add(emitterRing);

  // Impact chest ripple ring right where beam meets boss
  const chestRippleMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.82,
    depthWrite: false
  });
  const chestRipple = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.055, 8, 30), chestRippleMat);
  chestRipple.rotation.x = Math.PI / 2;
  chestRipple.position.y = beamLen * 0.47;
  beamAxis.add(chestRipple);

  // Floor shockwave ring on the dais (pulses during attack, blooms gold on K.O.)
  const floorShockMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.0,
    depthWrite: false
  });
  const floorShock = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.065, 8, 42), floorShockMat);
  floorShock.rotation.x = Math.PI / 2;
  floorShock.position.set(0, 0.07, 0);
  floorShock.visible = false;
  root.add(floorShock);

  const sonicRingGeo = new THREE.TorusGeometry(0.52, 0.055, 8, 28);
  const sonicRings = [0, 1, 2, 3].map((i) => {
    const rMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xfacc15 : 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      depthWrite: false
    });
    const ring = new THREE.Mesh(sonicRingGeo, rMat);
    ring.rotation.x = Math.PI / 2;
    ring.userData = { offset: i / 4 };
    beamAxis.add(ring);
    return ring;
  });

  // Impact spark cubes radiating around hit point
  const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
  const sparkColors = [0xfde047, 0xff8c42, 0x38bdf8, 0xffffff];
  const sparks = Array.from({ length: 12 }, (_, i) => {
    const sMat = new THREE.MeshBasicMaterial({
      color: sparkColors[i % sparkColors.length],
      transparent: true,
      opacity: 0.92,
      depthWrite: false
    });
    const sp = new THREE.Mesh(sparkGeo, sMat);
    sp.userData = {
      ang: (i / 12) * Math.PI * 2,
      offset: (i * 0.618) % 1,
      zBias: Math.sin(i * 4.3) * 0.45
    };
    burstGroup.add(sp);
    return sp;
  });
  beamGroup.visible = false;

  // 4. Orbiting Golden K.O. Stars
  const koGroup = group(root, 0, koStarY, 0);
  const koStarMeshGeo = starGeo(0.28, 0.125, 0.08);
  const koStars = [0, 1, 2].map((i) => {
    const st = add(koGroup, koStarMeshGeo, flat(i === 1 ? 0xfef08a : 0xfacc15), 0, 0, 0, true);
    st.userData = { offset: (i * Math.PI * 2) / 3 };
    return st;
  });
  koGroup.visible = false;

  // 5. Phase Cracks/Bandage Tension Sweat Drop (<33% HP)
  const sweatDrop = group(root, sweatX, sweatY, 0.55);
  const dropGeo = new THREE.ConeGeometry(0.11, 0.28, 10);
  add(sweatDrop, dropGeo, flat(0x38bdf8), 0, 0.1, 0, true);
  add(sweatDrop, ball(0.11, 0.11, 0.11), flat(0x38bdf8), 0, -0.02, 0, true);
  sweatDrop.visible = false;

  // 6. Floating X-bandaid patch on body (appears <66% HP)
  const bandaid = group(root, -0.68, targetY - 0.15, targetZ + 0.92);
  add(bandaid, roundedBoxGeo(0.42, 0.16, 0.06, 0.04), flat(0xfef3c7), 0, 0, 0, true);
  add(bandaid, roundedBoxGeo(0.14, 0.12, 0.07, 0.02), flat(0xfda4af), 0, 0, 0.01, false);
  bandaid.rotation.set(0, -0.42, -0.28);
  bandaid.visible = false;

  function update({
    elapsed,
    isAttacking = false,
    isRegenerating = false,
    isDefeated = false,
    hitFlash = 0,
    hpPct = 100,
    vol = 0,
    threshold = 60,
    reducedMotion = false
  }) {
    // Shield bubble + rune bands + rising healing sparkles
    shieldGroup.visible = isRegenerating && !isDefeated;
    if (shieldGroup.visible) {
      shieldWire.rotation.y = elapsed * (reducedMotion ? 0.25 : 0.85);
      shieldWire.rotation.x = Math.sin(elapsed * 0.7) * 0.18;
      shieldBandA.rotation.z = elapsed * (reducedMotion ? 0.3 : 1.4);
      shieldBandB.rotation.z = -elapsed * (reducedMotion ? 0.25 : 1.15);
      const sp = 1 + Math.sin(elapsed * 5.2) * 0.03;
      shieldGroup.scale.setScalar(sp);
      shieldMat.opacity = 0.12 + Math.sin(elapsed * 5.5) * 0.04;

      for (let i = 0; i < healMotes.length; i++) {
        const hm = healMotes[i];
        const k = (elapsed * 0.85 + hm.userData.offset) % 1;
        const ang = hm.userData.ang + elapsed * 0.9;
        const rad = shieldRadius * (0.72 + Math.sin(k * Math.PI) * 0.16);
        hm.position.set(Math.cos(ang) * rad, -shieldRadius * 0.6 + k * shieldRadius * 1.25, Math.sin(ang) * rad);
        hm.scale.setScalar(0.55 + Math.sin(k * Math.PI) * 0.75);
        hm.rotation.y = elapsed * 3 + i;
        hm.material.opacity = Math.sin(k * Math.PI) * 0.9;
      }
    }

    // Sonic roar beam + launch emitter + impact ripple
    beamGroup.visible = isAttacking && !isDefeated;
    if (beamGroup.visible) {
      const excess = Math.max(0, Math.min(1, (vol - threshold) / Math.max(10, 100 - threshold)));
      const pulse = 1 + Math.sin(elapsed * 32) * (reducedMotion ? 0.04 : 0.16);
      const beamScale = (0.78 + excess * 0.65) * pulse;
      outerBeam.scale.set(beamScale, 1, beamScale);
      innerBeam.scale.set(0.85 + excess * 0.5, 1, 0.85 + excess * 0.5);
      outerBeamMat.color.setHex(excess > 0.55 ? 0xfacc15 : 0x38bdf8);
      emitterMat.color.setHex(excess > 0.55 ? 0xfacc15 : 0x38bdf8);
      emitterRing.scale.setScalar(0.9 + Math.sin(elapsed * 24) * 0.16 + excess * 0.35);

      const rk = (elapsed * 3.1) % 1;
      chestRipple.scale.setScalar(0.6 + rk * (1.25 + excess * 0.6));
      chestRippleMat.opacity = (1 - rk) * 0.9;

      for (let i = 0; i < sonicRings.length; i++) {
        const ring = sonicRings[i];
        const k = (elapsed * 2.5 + ring.userData.offset) % 1;
        ring.position.y = -beamLen * 0.48 + k * beamLen * 0.94;
        ring.scale.setScalar((0.55 + k * 0.82) * (0.85 + excess * 0.4));
        ring.material.opacity = (1 - k) * 0.92;
      }
    }

    // Dais floor shockwave ring (pulses under impact or softly rings on K.O.)
    floorShock.visible = isAttacking || isDefeated;
    if (floorShock.visible) {
      const fk = (elapsed * (isDefeated ? 0.85 : 2.1)) % 1;
      floorShock.scale.setScalar(0.75 + fk * (isDefeated ? 1.15 : 0.95));
      floorShockMat.color.setHex(isDefeated ? 0xfacc15 : 0x38bdf8);
      floorShockMat.opacity = (1 - fk) * (isDefeated ? 0.72 : 0.55);
    }

    // Hit starburst & radiating sparks
    const showBurst = !isDefeated && (isAttacking || hitFlash > 0.12);
    burstGroup.visible = showBurst;
    if (showBurst) {
      const amt = Math.max(hitFlash, isAttacking ? 0.72 : 0);
      burstOuter.rotation.z = elapsed * 4.5;
      burstInner.rotation.z = -elapsed * 6.0;
      const bs = 0.65 + amt * 0.58 + Math.sin(elapsed * 28) * 0.08;
      burstOuter.scale.setScalar(bs);
      burstInner.scale.setScalar(bs * 0.85);
      burstOuter.material.opacity = Math.min(0.68, amt * 0.72);
      burstInner.material.opacity = Math.min(0.8, amt * 0.82);

      for (let i = 0; i < sparks.length; i++) {
        const sp = sparks[i];
        const k = (elapsed * 2.2 + sp.userData.offset) % 1;
        const r = 0.42 + k * 1.45;
        sp.position.set(
          Math.cos(sp.userData.ang) * r,
          Math.sin(sp.userData.ang) * r,
          sp.userData.zBias * k
        );
        sp.rotation.set(elapsed * 6 + i, elapsed * 5, 0);
        sp.scale.setScalar(0.45 + (1 - k) * 0.95);
        sp.material.opacity = (1 - k) * Math.min(1, amt + 0.25);
      }
    }

    // Orbiting K.O. stars
    koGroup.visible = isDefeated;
    if (isDefeated) {
      for (let i = 0; i < koStars.length; i++) {
        const st = koStars[i];
        const ang = elapsed * (reducedMotion ? 0.7 : 2.8) + st.userData.offset;
        st.position.set(Math.cos(ang) * koStarRadius, Math.sin(ang * 2) * 0.09, Math.sin(ang) * koStarRadius * 0.58);
        st.rotation.y = -ang + elapsed * 2;
      }
    }

    // Damage stage indicators
    bandaid.visible = hpPct <= 66 && !isDefeated;
    sweatDrop.visible = hpPct <= 33 && !isDefeated;
    if (sweatDrop.visible) {
      const sk = (elapsed * 1.4) % 1;
      sweatDrop.position.set(sweatX, sweatY - sk * 0.45, 0.55);
      sweatDrop.scale.setScalar(0.75 + Math.sin(sk * Math.PI) * 0.35);
    }
  }

  return { shieldGroup, burstGroup, beamGroup, koGroup, sweatDrop, bandaid, update };
}

/**
 * Switches between the 3 facial expression groups on any boss.
 */
export function applyBossFace(faces, { isDefeated = false, isHurt = false } = {}) {
  if (!faces) return;
  if (faces.healthy) faces.healthy.visible = !isDefeated && !isHurt;
  if (faces.hurt) faces.hurt.visible = !isDefeated && isHurt;
  if (faces.ko) faces.ko.visible = isDefeated;
}

/**
 * Shared squash/recoil/KO motion helper so every boss feels weighty and juicy.
 */
export function computeBossMotion(elapsed, {
  isAttacking = false,
  isDefeated = false,
  hitFlash = 0,
  hpPct = 100,
  reducedMotion = false
} = {}) {
  const m = reducedMotion ? 0.28 : 1;
  const breath = Math.sin(elapsed * (hpPct <= 33 ? 5.2 : 2.35));
  const shakeX = isAttacking ? Math.sin(elapsed * 42) * 0.1 * m : hitFlash > 0.1 ? Math.sin(elapsed * 48) * 0.08 * hitFlash * m : 0;
  const recoilZ = isAttacking ? -0.34 - Math.sin(elapsed * 26) * 0.06 * m : -hitFlash * 0.28;
  const tiltZ = isDefeated ? 0.18 : (isAttacking ? Math.sin(elapsed * 22) * 0.09 * m : Math.sin(elapsed * 1.6) * 0.035 * m);
  const squishY = isDefeated ? 0.8 : (1 + breath * 0.035 - (isAttacking ? 0.06 : hitFlash * 0.07));
  const squishX = isDefeated ? 1.15 : (1 - breath * 0.02 + (isAttacking ? 0.05 : hitFlash * 0.06));
  return { breath, shakeX, recoilZ, tiltZ, squishY, squishX };
}
