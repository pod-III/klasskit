/**
 * Story Dice 3D — Zero-Leak Web Audio SFX Synthesizer
 * Respects saved sound toggle and KlassKitStudentView Broadcast muting.
 */
import { SOUND_KEY } from './config.js';

export function createAudioFX() {
  let ctx = null;
  let muted = false;
  try {
    muted = localStorage.getItem(SOUND_KEY) === 'muted';
  } catch {
    muted = false;
  }

  function ensureCtx() {
    if (!ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) ctx = new Ctx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, type, duration, vol = 0.08, delay = 0, endFreq = null) {
    if (muted) return;
    const ac = ensureCtx();
    if (!ac) return;
    const startAt = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startAt);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startAt + duration);
    }
    gain.gain.setValueAtTime(0.001, startAt);
    gain.gain.linearRampToValueAtTime(vol, startAt + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(startAt);
    osc.stop(startAt + duration + 0.02);
  }

  return {
    get muted() {
      return muted;
    },
    setMuted(next) {
      muted = Boolean(next);
      try {
        localStorage.setItem(SOUND_KEY, muted ? 'muted' : 'unmuted');
      } catch {}
    },
    ensureCtx,
    playShake() {
      // Crisp wooden dice cup rattle burst
      const freqs = [240, 310, 275, 360, 225];
      freqs.forEach((f, idx) => {
        tone(f + Math.random() * 40, 'triangle', 0.042, 0.045, idx * 0.042, f * 0.6);
      });
    },
    playBounce(intensity = 0.7) {
      const vol = Math.min(0.11, Math.max(0.02, 0.075 * intensity));
      const base = 145 + Math.random() * 65 + intensity * 40;
      tone(base, 'triangle', 0.055, vol, 0, base * 0.58);
      tone(base * 2.1, 'sine', 0.025, vol * 0.35, 0, base * 1.4);
    },
    playSettle() {
      tone(392, 'sine', 0.08, 0.055, 0);
      tone(523.25, 'sine', 0.12, 0.06, 0.065);
    },
    playLock(locked) {
      if (locked) {
        tone(520, 'triangle', 0.065, 0.07, 0, 680);
      } else {
        tone(480, 'triangle', 0.065, 0.06, 0, 340);
      }
    },
    playClick() {
      tone(440, 'sine', 0.04, 0.045, 0, 360);
    },
    playTimerEnd() {
      tone(587.33, 'triangle', 0.16, 0.09, 0);
      tone(783.99, 'triangle', 0.16, 0.09, 0.16);
      tone(1046.5, 'triangle', 0.32, 0.1, 0.32);
    },
    dispose() {
      try {
        ctx?.close?.();
      } catch {}
      ctx = null;
    }
  };
}
