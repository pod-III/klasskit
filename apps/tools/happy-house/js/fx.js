/* Happy House 2.0 — Visual FX (Confetti, Speech Bubbles, Sparkles) */
window.HappyHouseFX = (function () {
  'use strict';

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function launchConfetti(count = 48) {
    if (prefersReducedMotion()) return;
    const colors = ['var(--pink)', 'var(--orange)', 'var(--green)', 'var(--blue)', '#FDE047'];
    const frag = document.createDocumentFragment();
    const nodes = [];
    for (let i = 0; i < count; i++) {
      const el = document.createElement('div');
      el.className = 'confetti-piece';
      el.style.left = (8 + Math.random() * 84) + 'vw';
      el.style.top = (8 + Math.random() * 24) + 'vh';
      el.style.background = colors[i % colors.length];
      el.style.animationDuration = (1.1 + Math.random() * 0.8) + 's';
      el.style.transform = `rotate(${Math.floor(Math.random() * 180)}deg)`;
      frag.appendChild(el);
      nodes.push(el);
    }
    document.body.appendChild(frag);
    window.setTimeout(() => {
      for (let i = 0; i < nodes.length; i++) nodes[i].remove();
    }, 2050);
  }

  function spawnSpeechBubble(anchorEl, text, toneBg = 'var(--orange)', toneInk = 'var(--on-orange)', duration = 1400) {
    if (!anchorEl) return;
    const old = anchorEl.querySelector('.hh-bubble');
    if (old) old.remove();
    const bubble = document.createElement('div');
    bubble.className = 'hh-bubble';
    bubble.style.background = toneBg;
    bubble.style.color = toneInk;
    bubble.textContent = text;
    anchorEl.appendChild(bubble);
    window.setTimeout(() => bubble.remove(), duration);
  }

  function spawnWorldToastBubble(containerEl, leftPct, topPct, text, duration = 2300) {
    if (!containerEl) return;
    const existing = containerEl.querySelector('.hh-prop-bubble');
    if (existing) existing.remove();
    const el = document.createElement('div');
    el.className = 'hh-prop-bubble';
    el.style.left = `${leftPct}%`;
    el.style.top = `${topPct}%`;
    el.textContent = text;
    containerEl.appendChild(el);
    window.setTimeout(() => el.remove(), duration);
  }

  function spawnSparkles(containerEl, xPx, yPx, count = 7) {
    if (prefersReducedMotion() || !containerEl) return;
    const frag = document.createDocumentFragment();
    const chars = ['✨', '⭐', '💛'];
    const nodes = [];
    for (let i = 0; i < count; i++) {
      const sp = document.createElement('span');
      sp.className = 'hh-sparkle';
      const angle = (Math.PI * 2 * i) / count + (Math.random() * 0.4 - 0.2);
      const dist = 26 + Math.random() * 26;
      sp.style.left = `${xPx}px`;
      sp.style.top = `${yPx}px`;
      sp.style.setProperty('--dx', `${Math.round(Math.cos(angle) * dist)}px`);
      sp.style.setProperty('--dy', `${Math.round(Math.sin(angle) * dist - 14)}px`);
      sp.textContent = chars[i % chars.length];
      frag.appendChild(sp);
      nodes.push(sp);
    }
    containerEl.appendChild(frag);
    window.setTimeout(() => {
      for (let i = 0; i < nodes.length; i++) nodes[i].remove();
    }, 760);
  }

  function triggerCheerBounce(buddyEl) {
    const svg = buddyEl && buddyEl.querySelector('.hh-buddy-svg');
    if (!svg) return;
    svg.classList.remove('anim-cheer');
    void svg.offsetWidth;
    svg.classList.add('anim-cheer');
    window.setTimeout(() => svg.classList.remove('anim-cheer'), 580);
  }

  return {
    launchConfetti,
    spawnSpeechBubble,
    spawnWorldToastBubble,
    spawnSparkles,
    triggerCheerBounce
  };
})();
