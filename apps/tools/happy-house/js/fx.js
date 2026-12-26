/* Happy House — World Bubbles & Konva FX Bridge */
window.HappyHouseFX = (function () {
  'use strict';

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

  function spawnWorldToastBubble(containerEl, leftPxOrPct, topPxOrPct, text, duration = 2300, usePx = false) {
    if (!containerEl) return;
    const existing = containerEl.querySelector('.hh-prop-bubble');
    if (existing) existing.remove();
    const el = document.createElement('div');
    el.className = 'hh-prop-bubble';
    el.style.left = usePx ? `${leftPxOrPct}px` : `${leftPxOrPct}%`;
    el.style.top = usePx ? `${topPxOrPct}px` : `${topPxOrPct}%`;
    el.textContent = text;
    containerEl.appendChild(el);
    window.setTimeout(() => el.remove(), duration);
  }

  return {
    spawnSpeechBubble,
    spawnWorldToastBubble
  };
})();
