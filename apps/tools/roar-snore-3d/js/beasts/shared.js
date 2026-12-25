/**
 * Voice Meter 3D — Shared Helpers for Guardian Beasts
 * Keeps all 6 beasts lean with zero per-frame allocations and clean GPU disposal.
 */
import * as THREE from 'three';
import { V } from '../toon.js';

export const STATE_INDEX = {
  sleeping: 0,
  stirring: 1,
  awake: 2
};

export const Z_AXIS = V(0, 0, 1);

export function createPoseState(poses) {
  const anim = {};
  for (const k of Object.keys(poses)) {
    anim[k] = poses[k][0];
  }
  return anim;
}

export function stepPoses(anim, poses, stateIdx, meter, elapsed, dt) {
  const m = Math.max(0, Math.min(1, meter / 100));
  for (const k of Object.keys(poses)) {
    let goal = poses[k][stateIdx];
    if (k === 'close') {
      goal = stateIdx === 0
        ? Math.max(0.9, 1 - m * 0.1)
        : stateIdx === 1
          ? (elapsed % 3.8 > 3.55 ? 0.96 : Math.max(0.08, 0.55 - m * 0.45))
          : 0;
    }
    const speed = k === 'close' ? 12 : 6;
    anim[k] += (goal - anim[k]) * (1 - Math.exp(-speed * dt));
  }
  return m;
}

function paintZCanvas(canvas, fillColor) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = '700 52px Fredoka, Nunito, sans-serif';
  ctx.fillStyle = fillColor;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeText('Z', 16, 50);
  ctx.fillText('Z', 16, 50);
}

export function createZSprites(root, fillColor = '#c7d2fe') {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  paintZCanvas(canvas, fillColor);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  let disposed = false;
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready
      .then(() => {
        if (disposed) return;
        paintZCanvas(canvas, fillColor);
        tex.needsUpdate = true;
      })
      .catch(() => {});
  }

  const sprites = [0, 1, 2].map(() => {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })
    );
    root.add(sp);
    return sp;
  });

  return {
    update(elapsed, visible, originX = 1.6, originY = 1.1, originZ = 1.8) {
      for (let i = 0; i < sprites.length; i++) {
        const z = sprites[i];
        z.visible = visible;
        if (!visible) continue;
        const k = (elapsed * 0.3 + i / 3) % 1;
        z.position.set(originX + k * 0.85 + Math.sin(k * 9) * 0.12, originY + k * 1.45, originZ);
        z.scale.setScalar(0.24 + k * 0.38);
        z.material.opacity = 1 - k;
      }
    },
    dispose() {
      disposed = true;
      tex.dispose();
    }
  };
}

export function createRingFx(parent, colors, y = 1.9, z = 0.8) {
  const geo = new THREE.TorusGeometry(1, 0.055, 8, 42);
  const rings = colors.map((color, i) => {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, y, z);
    mesh.visible = false;
    mesh.userData = { offset: i / colors.length };
    parent.add(mesh);
    return mesh;
  });

  return {
    update(elapsed, active, centerX = 0, centerY = y, centerZ = z, scaleMin = 0.6, scaleSpan = 2.6) {
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        r.visible = active;
        if (!active) continue;
        const k = (elapsed * 1.35 + r.userData.offset) % 1;
        r.position.set(centerX, centerY, centerZ + k * 0.4);
        r.scale.setScalar(scaleMin + k * scaleSpan);
        r.material.opacity = (1 - k) * 0.92;
      }
    }
  };
}

export function createBurstParticles(parent, count, geo, palette, seed = 1) {
  const colorObjs = palette.map((hex) => new THREE.Color(hex));
  const list = Array.from({ length: count }, (_, i) => {
    const m = new THREE.MeshBasicMaterial({
      color: palette[i % palette.length],
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, m);
    mesh.visible = false;
    mesh.userData = {
      // Golden-ratio phase scramble breaks up spiral alignment so radial bursts scatter evenly in 360°
      o: (i * 0.6180339887 + seed * 0.13) % 1,
      a: Math.sin((i + seed * 3.1) * 12.9),
      b: Math.cos((i + seed * 1.7) * 7.7),
      ang: (i / count) * Math.PI * 2 + Math.sin(i * 4.3 + seed) * 0.25,
      rScale: 0.72 + ((i * 37) % 100) / 100 * 0.52
    };
    parent.add(mesh);
    return mesh;
  });

  return {
    updateStream(elapsed, active, originY = 0, originZ = 0.9, spread = 0.65, reach = 2.5, sizeMin = 0.45, sizeSpan = 1.65) {
      const len = colorObjs.length;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.visible = active;
        if (!active) continue;
        const { o, a, b } = p.userData;
        const k = (elapsed * 1.55 + o) % 1;
        p.position.set(a * k * spread, originY + b * k * spread * 0.75, originZ + k * reach);
        p.scale.setScalar(sizeMin + k * sizeSpan);
        p.rotation.set(elapsed * 4 + a, elapsed * 3 + b, 0);
        const ci = Math.min(len - 1, Math.floor(k * len));
        p.material.color.copy(colorObjs[ci]);
        p.material.opacity = 1 - k * k;
      }
    },
    updateRadial(elapsed, active, cx = 0, cy = 2.0, cz = 0.7, maxR = 2.8, rise = 0.9) {
      const len = colorObjs.length;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.visible = active;
        if (!active) continue;
        const { o, ang, a, rScale } = p.userData;
        const k = (elapsed * 1.15 + o) % 1;
        const r = (0.75 + k * maxR) * rScale;
        p.position.set(cx + Math.cos(ang + k * 0.25) * r, cy + Math.sin(ang) * r * 0.75 + k * rise, cz + a * k * 0.55);
        p.scale.setScalar(0.5 + (1 - k) * 0.85);
        p.rotation.set(elapsed * 3.5 + ang, elapsed * 2.8, 0);
        const ci = Math.min(len - 1, Math.floor(k * len));
        p.material.color.copy(colorObjs[ci]);
        p.material.opacity = 1 - k * k;
      }
    }
  };
}

export function layChain(segs, curve, scratchTan) {
  const last = segs.length - 1;
  for (let i = 0; i <= last; i++) {
    const u = i / last;
    curve.getPointAt(u, segs[i].position);
    curve.getTangentAt(u, scratchTan);
    segs[i].quaternion.setFromUnitVectors(Z_AXIS, scratchTan);
  }
}

export function createCuteEye(kit, parent, {
  x, y, z,
  rx = 0.14, ry = 0.15, rz = 0.08,
  irisColor = 0x92400e,
  lidColor = 0xf59e0b,
  rotY = 0,
  verticalPupil = false
}) {
  const { group, add, ball, flat, mat, dk } = kit;
  const g = group(parent, x, y, z);
  g.rotation.y = rotY;
  add(g, ball(rx, ry, rz), flat(0xffffff), 0, 0, 0, true);
  add(g, ball(rx * 0.56, ry * 0.56, rz * 0.45), flat(irisColor), 0, 0, rz * 0.62, false);
  if (verticalPupil) {
    add(g, ball(rx * 0.18, ry * 0.44, rz * 0.35), dk, 0, 0, rz * 0.82, false);
  } else {
    add(g, ball(rx * 0.32, ry * 0.32, rz * 0.35), dk, 0, 0, rz * 0.82, false);
  }
  add(g, ball(rx * 0.19, ry * 0.19, rz * 0.25), flat(0xffffff), -rx * 0.18, ry * 0.2, rz * 0.94, false);

  // Eyelid shell scales down on Y when eyes open, with crisp sleepy dark arc crease
  const lid = add(g, ball(rx * 1.07, ry * 1.07, rz * 1.09), mat(lidColor), 0, 0.01, rz * 0.12, true);
  const lashGeo = new THREE.TorusGeometry(rx * 0.64, Math.max(0.016, rx * 0.115), 8, 16, Math.PI * 0.88);
  const lash = add(lid, lashGeo, dk, 0, -ry * 0.06, rz * 1.06, false);
  lash.rotation.z = Math.PI + Math.PI * 0.06;
  return { group: g, lid, lash };
}

export function applyEyelidClose(eyes, closeAmount) {
  const c = Math.max(0, Math.min(1, closeAmount));
  for (let i = 0; i < eyes.length; i++) {
    const { lid, lash } = eyes[i];
    lid.visible = c > 0.06;
    if (lid.visible) {
      lid.scale.y = Math.max(0.08, c);
      lid.position.y = (1 - c) * 0.1;
      if (lash) lash.visible = c > 0.55;
    }
  }
}

export function createSleepBubble(kit, parent, x, y, z, color = 0xfffbeb) {
  const bubble = kit.add(parent, kit.ball(0.16, 0.16, 0.16), kit.flat(color, 0.72), x, y, z, true);
  kit.add(bubble, kit.ball(0.045, 0.045, 0.045), kit.flat(0xffffff, 0.9), -0.05, 0.05, 0.12, false);
  return bubble;
}
