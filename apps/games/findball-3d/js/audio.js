/**
 * Magic Cups 3D — Zero-Leak Web Audio SFX Synthesizer
 * Automatically respects KlassKitStudentView Broadcast muting and saved sound setting.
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
    gain.gain.linearRampToValueAtTime(vol, startAt + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(startAt);
    osc.stop(startAt + duration + 0.025);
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
    playLift() {
      tone(390, 'sine', 0.09, 0.06, 0, 520);
    },
    playSetDown() {
      // Soft wooden tabletop knock when cup lowers back down
      tone(175, 'triangle', 0.06, 0.055, 0, 110);
    },
    playTick() {
      tone(620, 'sine', 0.032, 0.026, 0, 560);
    },
    playWhoosh(speedFactor = 1) {
      const base = Math.min(340, 195 + speedFactor * 42);
      tone(base, 'triangle', 0.065, 0.034, 0, base * 0.72);
    },
    playReveal() {
      tone(392, 'sine', 0.085, 0.055, 0);
      tone(523.25, 'sine', 0.11, 0.055, 0.06);
    },
    playFound() {
      tone(523.25, 'triangle', 0.11, 0.09, 0);
      tone(659.25, 'triangle', 0.13, 0.09, 0.075);
      tone(783.99, 'triangle', 0.18, 0.09, 0.15);
    },
    playEmpty() {
      tone(190, 'sawtooth', 0.11, 0.05, 0);
      tone(150, 'sawtooth', 0.13, 0.045, 0.08);
    },
    playWin() {
      tone(523.25, 'triangle', 0.13, 0.095, 0);
      tone(659.25, 'triangle', 0.13, 0.095, 0.085);
      tone(783.99, 'triangle', 0.15, 0.095, 0.17);
      tone(1046.5, 'triangle', 0.28, 0.11, 0.255);
    },
    dispose() {
      try {
        ctx?.close?.();
      } catch {}
      ctx = null;
    }
  };
}
