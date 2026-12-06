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
  let prevBouncyVol = 0;

  // Studio Voice Gauge spring physics & spectrum smoothing
  let needleVal = 0;
  let needleVel = 0;
  let peakVal = 0;
  let peakHoldUntil = 0;
  const spectrumSmoothed = new Array(24).fill(0);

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
    const desired = habitatKey === 'bouncy' || habitatKey === 'gauge' ? 0 : 18;
    if (ambientMotes.length === desired && ambientMotes[0]?.habitat === habitatKey) return;
    ambientMotes = [];
    for (let i = 0; i < desired; i++) {
      let vy = (Math.random() - 0.5) * 10;
      let vx = (Math.random() - 0.5) * 14;
      if (habitatKey === 'dragon' || habitatKey === 'battle' || habitatKey === 'kraken') {
        vy = -(10 + Math.random() * 18);
      } else if (habitatKey === 'fox') {
        vx = 8 + Math.random() * 10;
        vy = 10 + Math.random() * 12;
      }
      ambientMotes.push({
        habitat: habitatKey,
        x: Math.random() * canvasW,
        y: Math.random() * canvasH,
        r: 2 + Math.random() * 3.5,
        vx,
        vy,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function drawAmbientHabitat(habitatKey, dt, nowSec) {
    if (!ctx || habitatKey === 'bouncy' || habitatKey === 'gauge') return;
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
      if (habitatKey === 'kraken') {
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * 1.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      if (habitatKey === 'dragon') {
        ctx.fillStyle = m.phase > 3.14 ? '#FDE047' : '#FB923C';
      } else if (habitatKey === 'lion') {
        ctx.fillStyle = '#FACC15';
      } else if (habitatKey === 'tiger') {
        ctx.fillStyle = '#34D399';
      } else if (habitatKey === 'owl') {
        ctx.fillStyle = m.phase > 3.14 ? '#FDE047' : '#C7D2FE';
      } else if (habitatKey === 'fox') {
        ctx.fillStyle = m.phase > 3.14 ? '#FDA4AF' : '#5EEAD4';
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

  function spawnStarBurst() {
    const cx = canvasW * 0.5;
    const cy = canvasH * 0.36;
    particles.push({
      type: 'ring',
      x: cx,
      y: cy,
      r: 20,
      maxR: Math.max(canvasW, canvasH) * 0.36,
      lineWidth: 7,
      color: '#FACC15',
      life: 1,
      decay: 0.025
    });
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18;
      const spd = 2.8 + Math.random() * 4.5;
      particles.push({
        type: 'spark',
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        color: i % 2 === 0 ? '#FDE047' : '#F59E0B',
        size: 7 + Math.random() * 4,
        life: 1,
        decay: 0.02
      });
    }
  }

  function spawnStarBreak() {
    const cx = canvasW * 0.5;
    const cy = canvasH * 0.32;
    particles.push({
      type: 'ring',
      x: cx,
      y: cy,
      r: 26,
      maxR: Math.max(canvasW, canvasH) * 0.3,
      lineWidth: 6,
      color: '#EF4444',
      life: 1,
      decay: 0.028
    });
    for (let i = 0; i < 16; i++) {
      const ang = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
      const spd = 2.4 + Math.random() * 4.2;
      particles.push({
        type: 'confetti',
        x: cx + (Math.random() - 0.5) * 80,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd + 1.5,
        size: 6 + Math.random() * 5,
        color: i % 2 === 0 ? '#EF4444' : '#F59E0B',
        rot: Math.random() * 360,
        vrot: (Math.random() - 0.5) * 18,
        life: 1,
        decay: 0.022
      });
    }
  }

  /* =========================================================================
     3. LIVE SONIC ROAR BEAM (ROAR BATTLE)
     ========================================================================= */

  function drawSonicBeam(vol, threshold, nowMs, isFullscreen = false) {
    if (!ctx) return;
    const startX = canvasW * 0.5;
    const startY = isFullscreen ? canvasH - 104 : canvasH - 12;
    const targetX = canvasW * 0.5;
    const targetY = isFullscreen ? canvasH * 0.48 : canvasH * 0.50;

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
    const safeTop = 68;
    const safeBot = Math.max(safeTop + 120, canvasH - 12);
    for (let i = 0; i < count; i++) {
      const r = 19 + Math.random() * 12;
      balls.push({
        x: 16 + r + Math.random() * Math.max(40, canvasW - (r * 2 + 32)),
        y: safeTop + r + Math.random() * Math.max(40, (safeBot - safeTop) * 0.52),
        vx: (Math.random() - 0.5) * 160,
        vy: (Math.random() - 0.5) * 80,
        r,
        mass: r * r,
        rot: Math.random() * Math.PI * 2,
        vrot: 0,
        squashX: 1,
        squashY: 1,
        phase: Math.random() * Math.PI * 2,
        color: themeColors.palette[i % themeColors.palette.length],
        faceVariant: i % 4,
        letter: BALL_LETTERS[i % BALL_LETTERS.length]
      });
    }
    prevBouncyVol = 0;
  }

  function getBalls() {
    return balls;
  }

  function getBouncyBounds(isFullscreen = false) {
    const left = 10;
    const right = Math.max(left + 120, canvasW - 10);
    const top = isFullscreen ? 14 : 68;
    const bottom = isFullscreen
      ? Math.max(top + 120, canvasH - 96)
      : Math.max(top + 120, canvasH - 10);
    return { left, right, top, bottom };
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

  function updateAndDrawBalls(vol = 0, threshold = 60, theme = 'balls', dt = 0.016, isFullscreen = false, nowMs = 0) {
    const bounds = getBouncyBounds(isFullscreen);
    const leftBound = bounds.left;
    const rightBound = bounds.right;
    const topBound = bounds.top;
    const bottomBound = bounds.bottom;
    const chamberH = Math.max(120, bottomBound - topBound);
    const speakerZoneH = Math.max(46, chamberH * 0.24);

    const isBubbles = theme === 'bubbles';
    const gravity = isBubbles ? 620 : 1380;
    const restitution = isBubbles ? 0.65 : 0.78;
    const collisionRestitution = isBubbles ? 0.68 : 0.84;
    const maxSpeed = 980;

    const frameDt = Math.min(0.05, Math.max(0.002, dt));
    const subSteps = 2;
    const subDt = frameDt / subSteps;
    const nowSec = (nowMs || 0) * 0.001;

    const lvl = Math.max(0, Math.min(1, vol / 100));
    const volDelta = Math.max(0, vol - prevBouncyVol);
    const hasShockSpike = volDelta > 4.5;
    prevBouncyVol = vol;

    const ink = themeColors.isDark ? '#020617' : '#1E293B';
    const airDrag = Math.pow(isBubbles ? 0.992 : 0.996, subDt * 60);
    const floorFriction = Math.pow(0.955, subDt * 60);

    for (let step = 0; step < subSteps; step++) {
      // 1. Forces, Gravity & Acoustic Floor Excitation
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        const distFromFloor = bottomBound - (b.y + b.r);

        // Acoustic floor speaker trampoline kick (prevents mid-air anti-gravity ceiling gluing)
        if (vol > 6 && distFromFloor <= speakerZoneH && b.vy >= -95) {
          const rhythm = 0.74 + 0.48 * Math.abs(Math.sin(nowSec * 3.2 + b.phase));
          const maxJumpV = (isBubbles ? 440 : 780) * Math.pow(lvl, 0.86) * rhythm;
          if (-b.vy < maxJumpV * 0.65) {
            const boost = Math.max(0, maxJumpV - Math.max(0, -b.vy));
            b.vy -= Math.min(boost, maxJumpV * 0.85);
            b.vx += Math.sin(nowSec * 6.4 + b.phase) * (155 * lvl);
          }
        }

        // Sudden loud clap / spike shockwave (bounded cleanly)
        if (step === 0 && (hasShockSpike || (vol >= threshold && Math.abs(Math.sin(nowSec * 5 + b.phase)) > 0.92))) {
          const spikeBoost = isBubbles ? 190 : 320;
          b.vy -= spikeBoost * lvl * (0.6 + 0.4 * Math.abs(Math.cos(b.phase)));
          b.vx += Math.cos(nowSec * 4.5 + b.phase) * 120 * lvl;
        }

        if (isBubbles) {
          b.vx += Math.sin(nowSec * 2.1 + b.phase) * 110 * subDt;
        }

        b.vy += gravity * subDt;
        b.vx *= airDrag;
        b.vy *= airDrag;

        const speed = Math.hypot(b.vx, b.vy);
        if (speed > maxSpeed) {
          const scale = maxSpeed / speed;
          b.vx *= scale;
          b.vy *= scale;
        }

        b.x += b.vx * subDt;
        b.y += b.vy * subDt;

        // Realistic rolling rotation only from actual motion
        if (bottomBound - (b.y + b.r) <= 1.5) {
          b.vx *= floorFriction;
          b.rot += (b.vx * subDt) / Math.max(8, b.r);
          b.vrot = b.vx / Math.max(8, b.r);
        } else {
          b.rot += b.vrot * subDt;
          b.vrot *= airDrag;
        }

        // Resting sleep stabilization when quiet
        if (vol <= 6 && bottomBound - (b.y + b.r) <= 1 && Math.abs(b.vy) < 34 && Math.abs(b.vx) < 10) {
          b.vx = 0;
          b.vy = 0;
          b.vrot = 0;
        }
      }

      // 2. Mass-Weighted Elastic Ball-to-Ball Collisions
      for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
          const a = balls[i];
          const b = balls[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          let dist = Math.hypot(dx, dy);
          const minDist = a.r + b.r;

          if (dist < minDist) {
            let nx;
            let ny;
            if (dist < 0.001) {
              const ang = ((i * 1.7 + j * 0.9) % (Math.PI * 2));
              nx = Math.cos(ang);
              ny = Math.sin(ang);
              dist = 0.001;
            } else {
              nx = dx / dist;
              ny = dy / dist;
            }

            const invA = 1 / Math.max(1, a.mass || a.r * a.r);
            const invB = 1 / Math.max(1, b.mass || b.r * b.r);
            const invSum = invA + invB;

            // Slop-protected positional separation to prevent jitter when stacked
            const slop = 0.5;
            const penetration = minDist - dist;
            if (penetration > slop) {
              const corr = ((penetration - slop) / invSum) * 0.76;
              a.x -= nx * corr * invA;
              a.y -= ny * corr * invA;
              b.x += nx * corr * invB;
              b.y += ny * corr * invB;
            }

            // Relative normal velocity impulse
            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;

            if (vn < 0) {
              const jImpulse = (-(1 + collisionRestitution) * vn) / invSum;
              a.vx -= jImpulse * invA * nx;
              a.vy -= jImpulse * invA * ny;
              b.vx += jImpulse * invB * nx;
              b.vy += jImpulse * invB * ny;

              // Tangential spin coupling
              const tx = -ny;
              const ty = nx;
              const vt = rvx * tx + rvy * ty;
              a.vrot += (vt * 0.015);
              b.vrot -= (vt * 0.015);
            }
          }
        }
      }

      // 3. Post-Collision Boundary Enforcement & Axis-Aligned Impact Squash
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        if (b.y + b.r > bottomBound) {
          if (b.vy > 120) {
            const sq = Math.min(0.26, b.vy * 0.00042);
            b.squashX = Math.max(b.squashX, 1 + sq);
            b.squashY = Math.min(b.squashY, 1 - sq * 0.78);
          }
          b.y = bottomBound - b.r;
          b.vy = (Math.abs(b.vy) < 42 && vol <= 6) ? 0 : -Math.abs(b.vy) * restitution;
          b.vx *= 0.97;
        }
        if (b.y - b.r < topBound) {
          if (b.vy < -120) {
            const sq = Math.min(0.2, Math.abs(b.vy) * 0.00035);
            b.squashX = Math.max(b.squashX, 1 + sq);
            b.squashY = Math.min(b.squashY, 1 - sq * 0.75);
          }
          b.y = topBound + b.r;
          b.vy = Math.abs(b.vy) * 0.74;
        }
        if (b.x - b.r < leftBound) {
          if (b.vx < -120) {
            const sq = Math.min(0.22, Math.abs(b.vx) * 0.00038);
            b.squashY = Math.max(b.squashY, 1 + sq);
            b.squashX = Math.min(b.squashX, 1 - sq * 0.75);
          }
          b.x = leftBound + b.r;
          b.vx = Math.abs(b.vx) * restitution;
          b.vrot = b.vy / Math.max(10, b.r);
        }
        if (b.x + b.r > rightBound) {
          if (b.vx > 120) {
            const sq = Math.min(0.22, b.vx * 0.00038);
            b.squashY = Math.max(b.squashY, 1 + sq);
            b.squashX = Math.min(b.squashX, 1 - sq * 0.75);
          }
          b.x = rightBound - b.r;
          b.vx = -Math.abs(b.vx) * restitution;
          b.vrot = -b.vy / Math.max(10, b.r);
        }
      }
    }

    // Relax squash back toward 1.0 smoothly each frame
    const relaxRate = Math.min(1, frameDt * 12);
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      b.squashX += (1 - b.squashX) * relaxRate;
      b.squashY += (1 - b.squashY) * relaxRate;
    }

    if (!ctx) return;

    for (const b of balls) {
      // Soft grounded floor shadow when near floor
      const floorDist = Math.max(0, bottomBound - (b.y + b.r));
      if (floorDist < 120) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - floorDist / 120) * 0.22);
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.ellipse(b.x, bottomBound + 3, b.r * 0.86, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(b.squashX, b.squashY);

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
        const pd = Math.min(b.r * 0.36, Math.hypot(b.vx, b.vy) * 0.025);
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

  /* =========================================================================
     5. MATURE STUDIO VOICE GAUGE & SPECTRUM VISUALIZER
     ========================================================================= */

  function formatMmSs(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = String(Math.floor(s / 60)).padStart(2, '0');
    const r = String(s % 60).padStart(2, '0');
    return `${m}:${r}`;
  }

  function drawStudioGauge({
    vol = 0,
    threshold = 42,
    gaugeSubMode = 'projection',
    activeSpeechSec = 0,
    targetSpeechSec = 120,
    spectrumBands = null,
    isFullscreen = false,
    dt = 0.016,
    now = 0
  }) {
    if (!ctx) return;
    const frameDt = Math.min(0.05, Math.max(0.002, dt));

    // Spring-damped needle physics
    const targetVal = Math.max(0, Math.min(100, vol));
    const accel = (targetVal - needleVal) * 180 - needleVel * 19;
    needleVel += accel * frameDt;
    needleVal = Math.max(0, Math.min(100, needleVal + needleVel * frameDt));

    if (targetVal >= peakVal) {
      peakVal = targetVal;
      peakHoldUntil = now + 900;
    } else if (now > peakHoldUntil) {
      peakVal = Math.max(needleVal, peakVal - 26 * frameDt);
    }

    const topPad = isFullscreen ? 82 : 70;
    const botPad = isFullscreen ? 112 : 20;
    const usableH = Math.max(200, canvasH - topPad - botPad);
    const specMaxH = isFullscreen
      ? Math.min(82, Math.max(38, usableH * 0.14))
      : Math.min(64, Math.max(28, usableH * 0.13));
    const progressExtra = (gaugeSubMode === 'projection' && targetSpeechSec > 0) ? 46 : 10;
    const maxByHeight = (usableH - specMaxH - progressExtra - 28) / 1.92;
    const R = Math.max(
      72,
      isFullscreen
        ? Math.min(235, canvasW * 0.28, maxByHeight)
        : Math.min(168, canvasW * 0.27, maxByHeight)
    );
    const arcW = Math.max(18, Math.min(isFullscreen ? 32 : 28, R * 0.17));
    const totalH = (R + arcW * 0.55) + (R * 0.86 + specMaxH + progressExtra);
    const cx = canvasW * 0.5;
    const cy = topPad + Math.max(0, (usableH - totalH) * 0.5) + (R + arcW * 0.55);

    const startAng = (150 * Math.PI) / 180;
    const sweepAng = (240 * Math.PI) / 180;
    const valToAng = (v) => startAng + (Math.max(0, Math.min(100, v)) / 100) * sweepAng;

    const ink = themeColors.isDark ? '#F8FAFC' : '#1E293B';
    const borderCol = themeColors.border || '#1E293B';
    const trackBg = themeColors.isDark ? 'rgba(30, 41, 59, 0.85)' : 'rgba(226, 232, 240, 0.9)';

    ctx.save();

    // Base Track Arc with Soft-Brutalist border
    ctx.beginPath();
    ctx.arc(cx, cy, R, startAng, startAng + sweepAng);
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = arcW + 6;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, R, startAng, startAng + sweepAng);
    ctx.strokeStyle = trackBg;
    ctx.lineWidth = arcW;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Colored Threshold Zone Bands along the rim
    if (gaugeSubMode === 'projection') {
      // Muted slate below threshold, emerald/blue target zone above threshold
      ctx.beginPath();
      ctx.arc(cx, cy, R, valToAng(threshold), startAng + sweepAng);
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.34)';
      ctx.lineWidth = arcW - 4;
      ctx.lineCap = 'butt';
      ctx.stroke();
    } else {
      const warnStart = Math.max(5, threshold * 0.68);
      ctx.beginPath();
      ctx.arc(cx, cy, R, startAng, valToAng(warnStart));
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.32)';
      ctx.lineWidth = arcW - 4;
      ctx.lineCap = 'butt';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, R, valToAng(warnStart), valToAng(threshold));
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.36)';
      ctx.lineWidth = arcW - 4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, R, valToAng(threshold), startAng + sweepAng);
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.36)';
      ctx.lineWidth = arcW - 4;
      ctx.stroke();
    }

    // Live Value Fill Arc
    let activeColor = themeColors.blue;
    if (gaugeSubMode === 'projection') {
      activeColor = needleVal >= threshold ? '#10B981' : themeColors.blue;
    } else {
      activeColor = needleVal >= threshold ? '#EF4444' : needleVal >= threshold * 0.68 ? '#F59E0B' : '#10B981';
    }

    if (needleVal > 1) {
      ctx.beginPath();
      ctx.arc(cx, cy, R, startAng, valToAng(needleVal));
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = arcW - 4;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Precision Scale Ticks & Numbers
    for (let v = 0; v <= 100; v += 10) {
      const ang = valToAng(v);
      const isMajor = v % 20 === 0;
      const rIn = R - arcW * 0.5 - (isMajor ? 11 : 6);
      const rOut = R - arcW * 0.5 - 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
      ctx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
      ctx.strokeStyle = ink;
      ctx.lineWidth = isMajor ? 2.5 : 1.5;
      ctx.globalAlpha = isMajor ? 0.75 : 0.4;
      ctx.stroke();
      ctx.globalAlpha = 1;

      if (isMajor && R > 95) {
        const rTxt = rIn - 13;
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.fillStyle = ink;
        ctx.globalAlpha = 0.65;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(v), cx + Math.cos(ang) * rTxt, cy + Math.sin(ang) * rTxt);
        ctx.globalAlpha = 1;
      }
    }

    // Threshold Notch Marker
    const thAng = valToAng(threshold);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(thAng) * (R - arcW * 0.65), cy + Math.sin(thAng) * (R - arcW * 0.65));
    ctx.lineTo(cx + Math.cos(thAng) * (R + arcW * 0.68), cy + Math.sin(thAng) * (R + arcW * 0.68));
    ctx.strokeStyle = themeColors.orange;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Peak Hold Tick
    if (peakVal > 4) {
      const pkAng = valToAng(peakVal);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(pkAng) * R, cy + Math.sin(pkAng) * R, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#0F172A';
      ctx.stroke();
    }

    // Tapered Studio VU Needle
    const nAng = valToAng(needleVal);
    const nLen = R - arcW * 0.45;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(nAng);
    ctx.beginPath();
    ctx.moveTo(-14, -5);
    ctx.lineTo(nLen, 0);
    ctx.lineTo(-14, 5);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = borderCol;
    ctx.stroke();
    ctx.restore();

    // Center Hub Cap
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fillStyle = themeColors.orange;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = borderCol;
    ctx.stroke();

    // Big Monospace Digital Readout inside lower arc mouth
    ctx.font = `700 ${Math.round(Math.max(26, R * 0.34))}px "JetBrains Mono", monospace`;
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.round(vol)), cx, cy + R * 0.44);

    ctx.font = '800 11px Nunito, sans-serif';
    ctx.globalAlpha = 0.72;
    const subTag = gaugeSubMode === 'projection'
      ? (vol >= threshold ? 'GOOD PROJECTION' : `TARGET >= ${threshold}`)
      : (vol >= threshold ? 'OVER LIMIT' : `QUIET LIMIT ${threshold}`);
    ctx.fillText(subTag, cx, cy + R * 0.68);
    ctx.globalAlpha = 1;

    // 24-Band Studio Audio Spectrum Equalizer
    const specW = Math.min(isFullscreen ? 720 : 540, canvasW - 72);
    const specX = cx - specW * 0.5;
    const specTop = cy + R * 0.86;
    const bandCount = 24;
    const barGap = 4;
    const barW = Math.max(5, (specW - barGap * (bandCount - 1)) / bandCount);
    const tSec = now * 0.001;

    for (let i = 0; i < bandCount; i++) {
      let targetBand;
      if (spectrumBands && spectrumBands.length === bandCount) {
        targetBand = spectrumBands[i];
      } else {
        // Organic reactive demo curve centered in speech frequencies
        const pos = i / (bandCount - 1);
        const bell = Math.exp(-Math.pow((pos - 0.38) / 0.36, 2));
        const mod = 0.58 + 0.42 * Math.sin(tSec * (6 + (i % 5)) + i * 0.7);
        targetBand = Math.min(1, (vol / 100) * bell * mod * 1.15);
      }
      spectrumSmoothed[i] += (targetBand - spectrumSmoothed[i]) * Math.min(1, frameDt * 18);
      const hFrac = Math.max(0.08, spectrumSmoothed[i]);
      const barH = Math.max(4, hFrac * specMaxH);
      const bx = specX + i * (barW + barGap);
      const by = specTop + specMaxH - barH;

      ctx.fillStyle = hFrac > 0.72 ? themeColors.pink : hFrac > 0.42 ? themeColors.orange : themeColors.blue;
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(bx, by, barW, barH, 4);
      } else {
        ctx.rect(bx, by, barW, barH);
      }
      ctx.fill();
      ctx.stroke();
    }

    // Speech Endurance Progress Strip (Projection Goal)
    if (gaugeSubMode === 'projection' && targetSpeechSec > 0) {
      const pY = specTop + specMaxH + 14;
      const pH = 18;
      const pct = Math.max(0, Math.min(1, activeSpeechSec / targetSpeechSec));

      ctx.fillStyle = trackBg;
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(specX, pY, specW, pH, 9);
      } else {
        ctx.rect(specX, pY, specW, pH);
      }
      ctx.fill();
      ctx.stroke();

      if (pct > 0.01) {
        ctx.fillStyle = '#10B981';
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(specX + 2, pY + 2, Math.max(8, (specW - 4) * pct), pH - 4, 7);
        } else {
          ctx.rect(specX + 2, pY + 2, Math.max(8, (specW - 4) * pct), pH - 4);
        }
        ctx.fill();
      }

      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(`SPEECH PROGRESS ${formatMmSs(activeSpeechSec)} / ${formatMmSs(targetSpeechSec)} (${Math.round(pct * 100)}%)`, cx, pY + pH + 5);
    }

    ctx.restore();
  }

  function renderFrame({
    mode,
    character,
    bouncyTheme,
    vol,
    threshold,
    isAttacking,
    isFullscreen = false,
    gaugeSubMode = 'projection',
    activeSpeechSec = 0,
    targetSpeechSec = 120,
    spectrumBands = null,
    dt,
    now
  }) {
    if (!ctx) return;
    ctx.clearRect(0, 0, canvasW, canvasH);

    const habitatKey = mode === 'bouncy' ? 'bouncy' : mode === 'gauge' ? 'gauge' : mode === 'loud' ? 'battle' : character;
    drawAmbientHabitat(habitatKey, dt, now * 0.001);

    if (mode === 'bouncy') {
      updateAndDrawBalls(vol, threshold, bouncyTheme, dt, isFullscreen, now);
    } else if (mode === 'gauge') {
      drawStudioGauge({
        vol,
        threshold,
        gaugeSubMode,
        activeSpeechSec,
        targetSpeechSec,
        spectrumBands,
        isFullscreen,
        dt,
        now
      });
    } else if (mode === 'loud' && isAttacking) {
      drawSonicBeam(vol, threshold, now, isFullscreen);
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
    getBalls,
    getBouncyBounds,
    spawnParticle,
    spawnDamageNumber,
    spawnBossKoBurst,
    spawnStarBurst,
    spawnStarBreak,
    triggerBellVfx,
    spawnConfetti,
    initBalls,
    updateAndDrawBalls,
    drawStudioGauge,
    renderFrame
  };
})(window);
