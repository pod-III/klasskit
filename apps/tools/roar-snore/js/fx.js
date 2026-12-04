/**
 * Roar & Snore — HiDPI Canvas 2D Effects Engine
 * Handles Ambient Habitats, Quiet Beast Particles, Roar Battle Sonic Beams & Damage Popups,
 * Separated Attention Bell VFX Ripples, Confetti, and Bouncy Lab Squash-and-Stretch Physics.
 */
(function (global) {
  'use strict';

  let canvas = null;
  let ctx = null;
  let canvasW = 640;
  let canvasH = 380;
  let resizeObserver = null;

  let particles = [];
  let ambientMotes = [];
  let balls = [];

  const BALL_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  let themeColors = {
    pink: '#FF4785',
    orange: '#FF7E33',
    green: '#00D063',
    blue: '#1EA7FD',
    border: '#1E293B',
    text: '#1E293B',
    isDark: false,
    palette: ['#FF4785', '#FF7E33', '#00D063', '#1EA7FD', '#FACC15', '#A855F7', '#F43F5E', '#14B8A6']
  };

  function readCssVar(styles, name, fallback) {
    if (!styles) return fallback;
    const val = styles.getPropertyValue(name);
    return val && val.trim() ? val.trim() : fallback;
  }

  function refreshThemeColors() {
    try {
      const root = global.document && global.document.documentElement;
      if (!root || typeof global.getComputedStyle !== 'function') return;
      const styles = global.getComputedStyle(root);
      const pink = readCssVar(styles, '--color-pink', '#FF4785');
      const orange = readCssVar(styles, '--color-orange', '#FF7E33');
      const green = readCssVar(styles, '--color-green', '#00D063');
      const blue = readCssVar(styles, '--color-blue', '#1EA7FD');
      const border = readCssVar(styles, '--border-primary', '#1E293B');
      const text = readCssVar(styles, '--text-primary', '#1E293B');
      const isDark = root.classList.contains('dark');

      themeColors = {
        pink,
        orange,
        green,
        blue,
        border,
        text,
        isDark,
        palette: [pink, orange, green, blue, '#FACC15', '#A855F7', '#F43F5E', '#14B8A6']
      };

      balls.forEach((b, idx) => {
        b.color = themeColors.palette[idx % themeColors.palette.length];
      });
    } catch (e) {}
  }

  function init(canvasEl, stageEl) {
    canvas = canvasEl;
    if (!canvas) return;
    ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    refreshThemeColors();
    resize(stageEl || canvas.parentElement);

    if (typeof global.ResizeObserver === 'function' && (stageEl || canvas.parentElement)) {
      if (resizeObserver) resizeObserver.disconnect();
      resizeObserver = new global.ResizeObserver(() => {
        resize(stageEl || canvas.parentElement);
      });
      resizeObserver.observe(stageEl || canvas.parentElement);
    }
  }

  function resize(stageEl) {
    if (!canvas) return;
    const target = stageEl || canvas;
    const dpr = Math.min(2, global.devicePixelRatio || 1);
    canvasW = Math.max(300, target.offsetWidth || canvas.offsetWidth || 640);
    canvasH = Math.max(200, target.offsetHeight || canvas.offsetHeight || 380);
    canvas.width = Math.round(canvasW * dpr);
    canvas.height = Math.round(canvasH * dpr);
    if (ctx && typeof ctx.setTransform === 'function') {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function getDimensions() {
    return { width: canvasW, height: canvasH };
  }

  function clearParticles() {
    particles = [];
  }

  function getParticleCount() {
    return particles.length;
  }

  /* =========================================================================
     1. AMBIENT HABITAT ATMOSPHERE
     ========================================================================= */

  function ensureAmbientMotes(habitatKey) {
    const desired = habitatKey === 'bouncy' ? 0 : 18;
    if (ambientMotes.length === desired && ambientMotes[0]?.habitat === habitatKey) return;
    ambientMotes = [];
    for (let i = 0; i < desired; i++) {
      ambientMotes.push({
        habitat: habitatKey,
        x: Math.random() * canvasW,
        y: Math.random() * canvasH,
        r: 2 + Math.random() * 3.5,
        vx: (Math.random() - 0.5) * 14,
        vy: habitatKey === 'dragon' || habitatKey === 'battle'
          ? -(10 + Math.random() * 18)
          : (Math.random() - 0.5) * 10,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function drawAmbientHabitat(habitatKey, dt, nowSec) {
    if (!ctx || habitatKey === 'bouncy') return;
    ensureAmbientMotes(habitatKey);

    for (const m of ambientMotes) {
      m.x += m.vx * dt + Math.sin(nowSec * 1.4 + m.phase) * 0.25;
      m.y += m.vy * dt;

      if (m.y < -12) m.y = canvasH + 10;
      if (m.y > canvasH + 12) m.y = -10;
      if (m.x < -12) m.x = canvasW + 10;
      if (m.x > canvasW + 12) m.x = -10;

      const twinkle = 0.28 + 0.35 * (0.5 + 0.5 * Math.sin(nowSec * 2.8 + m.phase));
      ctx.save();
      ctx.globalAlpha = twinkle;
      if (habitatKey === 'dragon') {
        ctx.fillStyle = m.phase > 3.14 ? '#FDE047' : '#FB923C';
      } else if (habitatKey === 'lion') {
        ctx.fillStyle = '#FACC15';
      } else if (habitatKey === 'tiger') {
        ctx.fillStyle = '#34D399';
      } else {
        ctx.fillStyle = m.phase > 3.14 ? themeColors.orange : '#38BDF8';
      }
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /* =========================================================================
     2. PARTICLES: QUIET BEAST, ROAR BATTLE, BELL VFX & CONFETTI
     ========================================================================= */

  function spawnParticle(type) {
    const cx = canvasW * 0.57;
    const cy = canvasH * 0.42;
    if (type === 'zzz') {
      particles.push({
        type: 'zzz',
        x: cx + (Math.random() - 0.5) * 28,
        y: cy,
        vx: 0.42 + Math.random() * 0.3,
        vy: -1.05 - Math.random() * 0.35,
        size: 21 + Math.random() * 12,
        life: 1,
        decay: 0.0085
      });
    } else if (type === 'sweat') {
      particles.push({
        type: 'sweat',
        x: canvasW * 0.5 + (Math.random() - 0.5) * 110,
        y: canvasH * 0.34,
        vx: (Math.random() - 0.5) * 2.5,
        vy: -1.8,
        size: 6.5,
        life: 1,
        decay: 0.024
      });
    } else if (type === 'wakeWave') {
      particles.push({
        type: 'ring',
        x: canvasW * 0.5,
        y: canvasH * 0.5,
        r: 40,
        maxR: Math.max(canvasW, canvasH) * 0.48,
        lineWidth: 7,
        color: '#EF4444',
        life: 1,
        decay: 0.025
      });
    }
  }

  function spawnDamageNumber(amount, isCrit = false) {
    const bx = canvasW * 0.5 + (Math.random() - 0.5) * 130;
    const by = canvasH * 0.38 + (Math.random() - 0.5) * 44;
    particles.push({
      type: 'dmg',
      x: bx,
      y: by,
      vx: (Math.random() - 0.5) * 1.8,
      vy: isCrit ? -3.4 : -2.5,
      text: isCrit ? `CRIT -${amount}!` : `-${amount}`,
      color: isCrit ? '#FACC15' : '#FFFFFF',
      size: isCrit ? 30 : 23,
      life: 1,
      decay: 0.02
    });

    const sparkCount = isCrit ? 12 : 6;
    for (let i = 0; i < sparkCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 5.5;
      particles.push({
        type: 'spark',
        x: canvasW * 0.5 + (Math.random() - 0.5) * 50,
        y: canvasH * 0.46 + (Math.random() - 0.5) * 40,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: isCrit ? '#FACC15' : themeColors.orange,
        size: isCrit ? 7 : 5,
        life: 1,
        decay: 0.036
      });
    }
  }

  function spawnBossKoBurst() {
    const cx = canvasW * 0.5;
    const cy = canvasH * 0.48;
    const maxR = Math.max(canvasW, canvasH) * 0.58;
    particles.push({
      type: 'ring',
      x: cx,
      y: cy,
      r: 30,
      maxR,
      lineWidth: 10,
      color: '#FACC15',
      life: 1,
      decay: 0.018
    });
    particles.push({
      type: 'ring',
      x: cx,
      y: cy,
      r: 12,
      maxR: maxR * 0.78,
      lineWidth: 7,
      color: themeColors.pink,
      life: 1,
      decay: 0.022
    });
    for (let i = 0; i < 28; i++) {
      const ang = (Math.PI * 2 * i) / 28;
      const spd = 4 + Math.random() * 6.5;
      particles.push({
        type: 'spark',
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: i % 2 === 0 ? '#FACC15' : themeColors.blue,
        size: 8,
        life: 1,
        decay: 0.018
      });
    }
    spawnConfetti(110);
  }

  function triggerBellVfx(style = 'ripple-banner') {
    const cx = canvasW * 0.5;
    const cy = canvasH * 0.48;
    const maxR = Math.max(canvasW, canvasH) * 0.68;

    if (style === 'minimal-badge') {
      particles.push({
        type: 'ring',
        x: cx,
        y: 36,
        r: 18,
        maxR: canvasW * 0.42,
        lineWidth: 5,
        color: '#FACC15',
        life: 1,
        decay: 0.022
      });
      for (let i = 0; i < 10; i++) {
        particles.push({
          type: 'spark',
          x: cx + (Math.random() - 0.5) * 160,
          y: 36 + Math.random() * 14,
          vx: (Math.random() - 0.5) * 2.6,
          vy: 1.2 + Math.random() * 2.2,
          color: '#FDE047',
          size: 5,
          life: 1,
          decay: 0.024
        });
      }
      return;
    }

    const ringCount = style === 'screen-pulse' ? 3 : 4;
    for (let i = 0; i < ringCount; i++) {
      particles.push({
        type: 'ring',
        x: cx,
        y: cy,
        r: 22 - i * 16,
        maxR: maxR * (0.65 + i * 0.14),
        lineWidth: 8 - i,
        color: i % 2 === 0 ? '#FACC15' : themeColors.blue,
        life: 1 + i * 0.12,
        decay: 0.017
      });
    }

    const sparkCount = style === 'screen-pulse' ? 16 : 24;
    for (let i = 0; i < sparkCount; i++) {
      const ang = (Math.PI * 2 * i) / sparkCount;
      const spd = 3.2 + Math.random() * 5.2;
      particles.push({
        type: 'spark',
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: i % 3 === 0 ? '#FFFFFF' : '#FACC15',
        size: 6 + Math.random() * 3,
        life: 1,
        decay: 0.02
      });
    }
  }

  function spawnConfetti(count = 85) {
    const cx = canvasW * 0.5;
    const cy = canvasH * 0.44;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 3 + Math.random() * 9;
      particles.push({
        type: 'confetti',
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 4,
        size: 7 + Math.random() * 6,
        color: themeColors.palette[i % themeColors.palette.length],
        rot: Math.random() * 360,
        vrot: (Math.random() - 0.5) * 14,
        life: 1,
        decay: 0.008 + Math.random() * 0.005
      });
    }
  }

  /* =========================================================================
     3. LIVE SONIC ROAR BEAM (ROAR BATTLE)
     ========================================================================= */

  function drawSonicBeam(vol, threshold, nowMs) {
    if (!ctx) return;
    const startX = canvasW * 0.5;
    const startY = canvasH - 12;
    const targetX = canvasW * 0.5;
    const targetY = canvasH * 0.49;

    const excess = Math.max(0, Math.min(1, (vol - threshold) / Math.max(10, 100 - threshold)));
    const width = 18 + excess * 26;
    const t = nowMs * 0.001;

    ctx.save();

    // Outer radiant energy beam
    const grad = ctx.createLinearGradient(startX, startY, targetX, targetY);
    grad.addColorStop(0, themeColors.blue);
    grad.addColorStop(0.55, '#FACC15');
    grad.addColorStop(1, '#FFFFFF');

    ctx.globalAlpha = 0.45 + excess * 0.35;
    ctx.strokeStyle = grad;
    ctx.lineWidth = width + Math.sin(t * 28) * 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(targetX, targetY);
    ctx.stroke();

    // Inner white-hot core beam
    ctx.globalAlpha = 0.88;
    ctx.strokeStyle = '#FEF9C3';
    ctx.lineWidth = Math.max(6, width * 0.38);
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(targetX, targetY);
    ctx.stroke();

    // Traveling concentric sonic shockwave rings along the beam
    for (let i = 0; i < 4; i++) {
      const prog = ((t * 2.4 + i * 0.25) % 1);
      const py = startY + (targetY - startY) * prog;
      const rx = 20 + prog * (28 + excess * 22);
      ctx.globalAlpha = (1 - prog) * 0.85;
      ctx.strokeStyle = i % 2 === 0 ? '#FACC15' : themeColors.blue;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(startX, py, rx, rx * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Impact flare star at boss strike point
    const flareR = 26 + Math.sin(t * 36) * 8 + excess * 18;
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let p = 0; p < 12; p++) {
      const ang = (p * Math.PI) / 6 + t * 5;
      const rad = p % 2 === 0 ? flareR : flareR * 0.44;
      const px = targetX + Math.cos(ang) * rad;
      const py = targetY + Math.sin(ang) * rad;
      if (p === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function updateAndDrawParticles() {
    if (!ctx) return;
    const strokeCol = '#1E293B';

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= p.decay;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));

      if (p.type === 'zzz') {
        p.x += p.vx;
        p.y += p.vy;
        ctx.font = `700 ${p.size}px Fredoka, sans-serif`;
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = strokeCol;
        ctx.fillStyle = '#FACC15';
        ctx.strokeText('Z', p.x, p.y);
        ctx.fillText('Z', p.x, p.y);
      } else if (p.type === 'sweat') {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.16;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = '#38BDF8';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = strokeCol;
        ctx.stroke();
      } else if (p.type === 'dmg') {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.08;
        ctx.font = `700 ${p.size}px Fredoka, sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#0F172A';
        ctx.fillStyle = p.color;
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillText(p.text, p.x, p.y);
      } else if (p.type === 'spark') {
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.97;
        p.vy *= 0.97;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = strokeCol;
        ctx.stroke();
      } else if (p.type === 'ring') {
        const progress = Math.max(0, 1 - p.life);
        const curR = Math.max(4, p.r + (p.maxR - p.r) * progress);
        ctx.beginPath();
        ctx.arc(p.x, p.y, curR, 0, Math.PI * 2);
        ctx.lineWidth = Math.max(2, p.lineWidth * p.life);
        ctx.strokeStyle = p.color;
        ctx.stroke();
      } else if (p.type === 'confetti') {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.18;
        p.rot += p.vrot;
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = strokeCol;
        ctx.strokeRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
      }

      ctx.restore();
    }
  }

  /* =========================================================================
     4. UPGRADED BOUNCY LAB PHYSICS (5 CRISP VECTOR THEMES)
     ========================================================================= */

  function initBalls(count) {
    balls = [];
    for (let i = 0; i < count; i++) {
      const r = 19 + Math.random() * 13;
      balls.push({
        x: r + Math.random() * Math.max(40, canvasW - r * 2),
        y: r + 64 + Math.random() * Math.max(40, canvasH * 0.45),
        vx: (Math.random() - 0.5) * 3,
        vy: (Math.random() - 0.5) * 2,
        r,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.08,
        squash: 0,
        color: themeColors.palette[i % themeColors.palette.length],
        faceVariant: i % 4,
        letter: BALL_LETTERS[i % BALL_LETTERS.length]
      });
    }
  }

  function drawVectorFace(b, ink, vol, threshold) {
    const isSurprised = vol >= threshold;
    // Base Circle
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fillStyle = isSurprised ? '#FDE047' : b.color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = ink;
    ctx.stroke();

    // Specular Top Shine
    ctx.beginPath();
    ctx.arc(-b.r * 0.28, -b.r * 0.34, b.r * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fill();

    // Eyes
    const ex = b.r * 0.32;
    const ey = -b.r * 0.14;
    ctx.fillStyle = ink;
    if (isSurprised) {
      ctx.beginPath();
      ctx.arc(-ex, ey, b.r * 0.14, 0, Math.PI * 2);
      ctx.arc(ex, ey, b.r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, b.r * 0.28, b.r * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = '#7F1D1D';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (b.faceVariant === 0) {
      // Happy smile
      ctx.beginPath();
      ctx.arc(-ex, ey, b.r * 0.11, 0, Math.PI * 2);
      ctx.arc(ex, ey, b.r * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, b.r * 0.08, b.r * 0.36, 0.18 * Math.PI, 0.82 * Math.PI);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.stroke();
    } else if (b.faceVariant === 1) {
      // Winking playful face
      ctx.beginPath();
      ctx.arc(-ex, ey, b.r * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(ex - b.r * 0.14, ey);
      ctx.quadraticCurveTo(ex, ey - b.r * 0.14, ex + b.r * 0.14, ey);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, b.r * 0.1, b.r * 0.34, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (b.faceVariant === 2) {
      // Rosy giggling cheeks
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(-b.r * 0.45, b.r * 0.12, b.r * 0.14, 0, Math.PI * 2);
      ctx.arc(b.r * 0.45, b.r * 0.12, b.r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-ex, ey, b.r * 0.13, Math.PI, 0);
      ctx.arc(ex, ey, b.r * 0.13, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, b.r * 0.12, b.r * 0.3, 0, Math.PI);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.stroke();
    } else {
      // Cozy sleepy face
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-ex, ey, b.r * 0.13, 0, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ex, ey, b.r * 0.13, 0, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, b.r * 0.24, b.r * 0.14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function updateAndDrawBalls(vol = 0, threshold = 60, theme = 'balls', dt = 0.016) {
    if (!ctx) return;
    const w = canvasW;
    const h = canvasH;
    const timeScale = Math.min(2, dt * 60);
    const gravity = 0.42 * timeScale;
    const bounce = 0.74;
    const impulse = vol > 6 ? (vol / 100) * 1.48 * timeScale : 0;
    const ink = themeColors.isDark ? '#020617' : '#1E293B';

    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      b.vy += gravity;
      if (impulse > 0) {
        b.vy -= impulse * (0.65 + Math.random() * 0.75);
        b.vx += (Math.random() - 0.5) * impulse * 0.9;
      }
      b.vx *= Math.pow(0.992, timeScale);
      b.x += b.vx * timeScale;
      b.y += b.vy * timeScale;
      b.rot += (b.vx * 0.025 + b.vrot * 0.3) * timeScale;
      b.squash = Math.max(0, b.squash - 0.04 * timeScale);

      if (b.y + b.r > h - 10) {
        if (Math.abs(b.vy) > 2.2) b.squash = Math.min(0.28, Math.abs(b.vy) * 0.025);
        b.y = h - 10 - b.r;
        b.vy = -Math.abs(b.vy) * bounce;
        if (Math.abs(b.vy) < 0.8) b.vy = 0;
      }
      if (b.y - b.r < 64) {
        b.y = 64 + b.r;
        b.vy = Math.abs(b.vy) * 0.6;
      }
      if (b.x - b.r < 10) {
        b.x = 10 + b.r;
        b.vx = Math.abs(b.vx) * bounce;
      }
      if (b.x + b.r > w - 10) {
        b.x = w - 10 - b.r;
        b.vx = -Math.abs(b.vx) * bounce;
      }
    }

    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i];
        const b = balls[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.r + b.r;
        if (dist > 0 && dist < minDist) {
          const overlap = (minDist - dist) * 0.38;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
        }
      }
    }

    for (const b of balls) {
      // Soft grounded floor shadow when near floor
      const floorDist = Math.max(0, (h - 10) - (b.y + b.r));
      if (floorDist < 120) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - floorDist / 120) * 0.2);
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.ellipse(b.x, h - 7, b.r * 0.85, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(b.x, b.y);
      const sx = 1 + b.squash;
      const sy = 1 - b.squash * 0.75;
      ctx.scale(sx, sy);

      if (theme === 'balls') {
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.fillStyle = b.color;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = ink;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-b.r * 0.32, -b.r * 0.32, b.r * 0.22, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fill();
      } else if (theme === 'faces') {
        ctx.rotate(b.rot * 0.35);
        drawVectorFace(b, ink, vol, threshold);
      } else if (theme === 'bubbles') {
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.20)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = b.color;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-b.r * 0.35, -b.r * 0.35, b.r * 0.24, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      } else if (theme === 'eyes') {
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = ink;
        ctx.stroke();
        const ang = Math.atan2(b.vy, b.vx);
        const pd = Math.min(b.r * 0.36, Math.hypot(b.vx, b.vy) * 1.5);
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * pd, Math.sin(ang) * pd, b.r * 0.42, 0, Math.PI * 2);
        ctx.fillStyle = b.color;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * pd, Math.sin(ang) * pd, b.r * 0.22, 0, Math.PI * 2);
        ctx.fillStyle = '#0F172A';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * pd - b.r * 0.1, Math.sin(ang) * pd - b.r * 0.1, b.r * 0.1, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      } else if (theme === 'abc') {
        ctx.rotate(b.rot * 0.42);
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.fillStyle = b.color;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = ink;
        ctx.stroke();
        ctx.font = `700 ${Math.round(b.r * 1.08)}px Fredoka, sans-serif`;
        ctx.fillStyle = '#0F172A';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.letter, 0, 2);
      }
      ctx.restore();
    }
  }

  function renderFrame({ mode, character, bouncyTheme, vol, threshold, isAttacking, dt, now }) {
    if (!ctx) return;
    ctx.clearRect(0, 0, canvasW, canvasH);

    const habitatKey = mode === 'bouncy' ? 'bouncy' : mode === 'loud' ? 'battle' : character;
    drawAmbientHabitat(habitatKey, dt, now * 0.001);

    if (mode === 'bouncy') {
      updateAndDrawBalls(vol, threshold, bouncyTheme, dt);
    } else if (mode === 'loud' && isAttacking) {
      drawSonicBeam(vol, threshold, now);
    }

    updateAndDrawParticles();
  }

  global.RoarFx = {
    init,
    resize,
    refreshThemeColors,
    getDimensions,
    clearParticles,
    getParticleCount,
    spawnParticle,
    spawnDamageNumber,
    spawnBossKoBurst,
    triggerBellVfx,
    spawnConfetti,
    initBalls,
    updateAndDrawBalls,
    renderFrame
  };
})(window);
