/**
 * Voice Meter 3D — Lightweight 2D Overlay FX Canvas
 * Draws confetti, star bursts/breaks, sweat tension drops, and golden Bell ripples
 * on top of the 3D stage with zero idle cost when no particles are active.
 */

const CONFETTI_COLORS = ['#FF6B95', '#FF8C42', '#00E676', '#2979FF', '#FDE047', '#A78BFA'];

export function createOverlayFx(canvasEl, stageEl) {
  if (!canvasEl || !stageEl) {
    return {
      spawnConfetti() {},
      spawnStarBurst() {},
      spawnStarBreak() {},
      spawnSweat() {},
      triggerBellRings() {},
      step() {},
      clear() {},
      dispose() {}
    };
  }

  const ctx = canvasEl.getContext('2d');
  let width = 1;
  let height = 1;
  let particles = [];
  let rings = [];
  let dirty = false;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, stageEl.clientWidth || 1);
    height = Math.max(1, stageEl.clientHeight || 1);
    canvasEl.width = Math.round(width * dpr);
    canvasEl.height = Math.round(height * dpr);
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => resize()) : null;
  if (ro) ro.observe(stageEl);
  resize();

  function spawnConfetti(count = 70) {
    for (let i = 0; i < count; i++) {
      particles.push({
        kind: 'confetti',
        x: width * (0.2 + Math.random() * 0.6),
        y: height * (0.18 + Math.random() * 0.25),
        vx: (Math.random() - 0.5) * 420,
        vy: -180 - Math.random() * 280,
        g: 520,
        w: 7 + Math.random() * 7,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        life: 1.8 + Math.random() * 0.9,
        maxLife: 2.7
      });
    }
    dirty = true;
  }

  function spawnStarBurst() {
    const cx = width * 0.5;
    const cy = height * 0.48;
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + Math.random() * 0.2;
      const spd = 120 + Math.random() * 190;
      particles.push({
        kind: 'star',
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        g: 240,
        size: 8 + Math.random() * 8,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 6,
        color: i % 2 === 0 ? '#FDE047' : '#FFFFFF',
        life: 0.9 + Math.random() * 0.35,
        maxLife: 1.25
      });
    }
    dirty = true;
  }

  function spawnStarBreak() {
    const cx = Math.min(200, width * 0.2);
    const cy = height - 90;
    for (let i = 0; i < 12; i++) {
      const ang = -Math.PI + Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 140;
      particles.push({
        kind: 'shard',
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 70,
        g: 420,
        size: 6 + Math.random() * 6,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 12,
        color: i % 2 === 0 ? '#EF4444' : '#FCA5A5',
        life: 0.75 + Math.random() * 0.25,
        maxLife: 1.0
      });
    }
    dirty = true;
  }

  function spawnSweat() {
    const side = Math.random() < 0.5 ? -1 : 1;
    particles.push({
      kind: 'sweat',
      x: width * 0.5 + side * (50 + Math.random() * 65),
      y: height * (0.28 + Math.random() * 0.14),
      vx: side * (45 + Math.random() * 55),
      vy: -70 - Math.random() * 45,
      g: 360,
      size: 6 + Math.random() * 3,
      rot: 0,
      vrot: 0,
      color: '#67E8F9',
      life: 0.55 + Math.random() * 0.25,
      maxLife: 0.8
    });
    dirty = true;
  }

  function triggerBellRings() {
    const maxR = Math.hypot(width, height) * 0.55;
    for (let i = 0; i < 3; i++) {
      rings.push({
        x: width * 0.5,
        y: height * 0.44,
        r: 24,
        maxR,
        delay: i * 0.14,
        life: 0.95,
        maxLife: 0.95,
        color: i === 1 ? '#FDE047' : '#FF8C42'
      });
    }
    dirty = true;
  }

  function drawStar(x, y, r, rot, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a1 = (i * Math.PI * 2) / 5 - Math.PI / 2;
      const a2 = a1 + Math.PI / 5;
      const px1 = Math.cos(a1) * r;
      const py1 = Math.sin(a1) * r;
      const px2 = Math.cos(a2) * (r * 0.45);
      const py2 = Math.sin(a2) * (r * 0.45);
      if (i === 0) ctx.moveTo(px1, py1);
      else ctx.lineTo(px1, py1);
      ctx.lineTo(px2, py2);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1.6;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function step(dt) {
    if (!ctx) return;
    if (particles.length === 0 && rings.length === 0) {
      if (dirty) {
        ctx.clearRect(0, 0, width, height);
        dirty = false;
      }
      return;
    }

    ctx.clearRect(0, 0, width, height);

    const nextRings = [];
    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i];
      if (ring.delay > 0) {
        ring.delay -= dt;
        nextRings.push(ring);
        continue;
      }
      ring.life -= dt;
      if (ring.life <= 0) continue;
      const p = 1 - ring.life / ring.maxLife;
      const eased = 1 - Math.pow(1 - p, 3);
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 10 * (1 - p) + 2;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, 28 + ring.maxR * eased, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      nextRings.push(ring);
    }
    rings = nextRings;

    const nextParticles = [];
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;

      const alpha = Math.max(0, Math.min(1, p.life / Math.min(0.6, p.maxLife)));
      ctx.globalAlpha = alpha;

      if (p.kind === 'confetti') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      } else if (p.kind === 'star') {
        drawStar(p.x, p.y, p.size, p.rot, p.color);
      } else if (p.kind === 'shard') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.7, p.size * 0.6);
        ctx.lineTo(-p.size * 0.7, p.size * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'sweat') {
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      nextParticles.push(p);
    }

    ctx.globalAlpha = 1;
    particles = nextParticles;
    dirty = particles.length > 0 || rings.length > 0;
  }

  function clear() {
    particles = [];
    rings = [];
    dirty = false;
    if (ctx) ctx.clearRect(0, 0, width, height);
  }

  function dispose() {
    if (ro) ro.disconnect();
    clear();
  }

  return {
    spawnConfetti,
    spawnStarBurst,
    spawnStarBreak,
    spawnSweat,
    triggerBellRings,
    step,
    clear,
    dispose
  };
}
