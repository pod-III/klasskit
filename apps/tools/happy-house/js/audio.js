/* Happy House 2.0 — Lazy Web Audio SFX */
window.HappyHouseAudio = (function () {
  'use strict';

  let audioCtx = null;

  function ensureContext() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(type, soundOn) {
    if (!soundOn) return;
    try {
      const ctx = ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      const beep = (freq, startOffset, dur, gainVal, wave = 'triangle', endFreq = null) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = wave;
        osc.connect(g);
        g.connect(ctx.destination);
        osc.frequency.setValueAtTime(freq, now + startOffset);
        if (endFreq !== null) {
          osc.frequency.exponentialRampToValueAtTime(endFreq, now + startOffset + dur * 0.85);
        }
        g.gain.setValueAtTime(gainVal, now + startOffset);
        g.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + dur + 0.02);
      };

      switch (type) {
        case 'cheer':
          beep(587.33, 0, 0.22, 0.14);
          beep(880, 0.07, 0.24, 0.14);
          break;
        case 'stamp':
          beep(523.25, 0, 0.14, 0.12);
          beep(659.25, 0.06, 0.16, 0.13);
          beep(1046.5, 0.12, 0.26, 0.14);
          break;
        case 'happy':
          beep(523.25, 0, 0.22, 0.13);
          beep(659.25, 0.07, 0.22, 0.13);
          beep(783.99, 0.14, 0.26, 0.13);
          break;
        case 'pick':
          beep(440, 0, 0.11, 0.12);
          beep(554.37, 0.06, 0.11, 0.12);
          beep(659.25, 0.12, 0.16, 0.13);
          beep(880, 0.18, 0.28, 0.15);
          break;
        case 'doorbell':
          // Classic warm "ding-dong"
          beep(783.99, 0, 0.34, 0.13, 'sine');
          beep(659.25, 0.22, 0.48, 0.12, 'sine');
          break;
        case 'mailbox':
          beep(392, 0, 0.12, 0.09, 'triangle', 587.33);
          beep(783.99, 0.11, 0.22, 0.1, 'sine');
          break;
        case 'recharge':
          beep(420, 0, 0.26, 0.09, 'sine', 300);
          break;
        case 'ready':
          beep(659.25, 0, 0.22, 0.11, 'sine');
          beep(987.77, 0.11, 0.36, 0.12, 'sine');
          break;
        case 'weather':
          beep(360, 0, 0.18, 0.08, 'sine', 520);
          break;
        case 'party':
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
            beep(f, i * 0.08, 0.38, 0.15);
          });
          break;
        case 'undo':
          beep(480, 0, 0.14, 0.08, 'sine', 350);
          break;
        case 'cloud':
          beep(520, 0, 0.14, 0.06, 'sine', 760);
          break;
        case 'fireplace':
          beep(220, 0, 0.08, 0.06, 'triangle', 140);
          beep(440, 0.04, 0.07, 0.04, 'square', 680);
          break;
        case 'sofa':
          beep(280, 0, 0.12, 0.08, 'sine', 190);
          beep(360, 0.08, 0.11, 0.06, 'sine', 420);
          break;
        case 'flower':
          beep(698.46, 0, 0.12, 0.06, 'sine');
          beep(1046.5, 0.06, 0.16, 0.06, 'sine');
          break;
        default:
          break;
      }
    } catch (_) {}
  }

  return { playTone };
})();
