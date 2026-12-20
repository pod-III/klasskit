// KlassKit Hub — Semantic Web Audio Engine
// Zero-dependency procedural sound palette tuned for classroom speakers & offline PWA use.

const AudioEngine = {
  ctx: null,
  muted: false,
  volume: 0.7,
  profile: 'soft',       // 'soft' | 'crisp' | 'playful'
  timerAlarm: 'chime',   // 'chime' | 'bell' | 'gong' | 'arcade' | 'beep'
  timerTick: true,

  _storageKeys: {
    volume: 'klasskit_soundVolume',
    profile: 'klasskit_soundProfile',
    timerAlarm: 'klasskit_timerAlarm',
    timerTick: 'klasskit_timerTick',
  },

  init() {
    this._loadPreferences();
    if (!this.ctx) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) {
          this.ctx = new AudioContext();
        }
      } catch (error) {
        console.warn('Web Audio API not supported:', error);
      }
    }
    this.updateUI();
  },

  _loadPreferences() {
    try {
      if (typeof Storage !== 'undefined' && typeof CONFIG !== 'undefined') {
        this.muted = Boolean(Storage.get(CONFIG.storageKeys.sound, false));
        const vol = parseFloat(Storage.get(this._storageKeys.volume, 0.7));
        this.volume = Number.isFinite(vol) ? Math.max(0.1, Math.min(1, vol)) : 0.7;
        const prof = Storage.get(this._storageKeys.profile, 'soft');
        if (['soft', 'crisp', 'playful'].includes(prof)) this.profile = prof;
        const alarm = Storage.get(this._storageKeys.timerAlarm, 'chime');
        if (['chime', 'bell', 'gong', 'arcade', 'beep'].includes(alarm)) this.timerAlarm = alarm;
        this.timerTick = Boolean(Storage.get(this._storageKeys.timerTick, true));
      }
    } catch {
      // Fallback to defaults if storage isn't ready yet
    }
  },

  _ensureCtx() {
    if (!this.ctx) this.init();
    if (!this.ctx) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  },

  _canPlay(ignoreMute = false) {
    if (!ignoreMute && this.muted) return null;
    return this._ensureCtx();
  },

  _profileScale() {
    if (this.profile === 'crisp') return { pitch: 1.18, decay: 0.78, gain: 0.9, wave: 'triangle' };
    if (this.profile === 'playful') return { pitch: 1.32, decay: 1.05, gain: 0.95, wave: 'sine' };
    return { pitch: 1.0, decay: 1.0, gain: 0.85, wave: 'sine' };
  },

  // Low-level tone helper with smooth attack & exponential decay (no harsh pops)
  _tone(ctx, opts = {}) {
    const {
      freq = 440,
      endFreq = null,
      type = 'sine',
      gain = 0.14,
      delay = 0,
      attack = 0.008,
      duration = 0.12,
      filterFreq = null,
    } = opts;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const peak = Math.max(0.001, gain * this.volume);

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(attack + 0.02, duration));

    let node = osc;
    if (filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, now);
      node.connect(filter);
      node = filter;
    }

    node.connect(env);
    env.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  },

  // Backwards-compatible tone method
  playTone(freq, type = 'sine', duration = 0.1) {
    const ctx = this._canPlay();
    if (!ctx) return;
    try {
      this._tone(ctx, { freq, type, duration, gain: 0.12 });
    } catch (error) {
      console.warn('Audio error:', error);
    }
  },

  // --- SEMANTIC UI SOUND PALETTE ---

  // Very subtle tactile hover tick
  hover() {
    const ctx = this._canPlay();
    if (!ctx) return;
    const p = this._profileScale();
    this._tone(ctx, {
      freq: 520 * p.pitch,
      type: 'sine',
      gain: 0.035 * p.gain,
      duration: 0.045 * p.decay,
      attack: 0.005,
    });
  },

  // General button / card tap — warm soft pop instead of harsh square beep
  click() {
    const ctx = this._canPlay();
    if (!ctx) return;
    const p = this._profileScale();
    this._tone(ctx, {
      freq: (this.profile === 'crisp' ? 760 : 540) * p.pitch,
      endFreq: 260 * p.pitch,
      type: p.wave,
      gain: 0.11 * p.gain,
      duration: 0.055 * p.decay,
      attack: 0.004,
      filterFreq: this.profile === 'soft' ? 1400 : 2800,
    });
  },

  // Switch / checkbox toggle (upward for ON, downward for OFF)
  toggleState(on = true) {
    const ctx = this._canPlay();
    if (!ctx) return;
    const p = this._profileScale();
    const base = on ? [440, 620] : [560, 390];
    this._tone(ctx, {
      freq: base[0] * p.pitch,
      type: p.wave,
      gain: 0.085 * p.gain,
      duration: 0.055 * p.decay,
      delay: 0,
    });
    this._tone(ctx, {
      freq: base[1] * p.pitch,
      type: p.wave,
      gain: 0.1 * p.gain,
      duration: 0.085 * p.decay,
      delay: 0.045,
    });
  },

  // Switching tabs, segmented buttons, view modes
  switchTab() {
    const ctx = this._canPlay();
    if (!ctx) return;
    const p = this._profileScale();
    this._tone(ctx, {
      freq: 660 * p.pitch,
      endFreq: 480 * p.pitch,
      type: 'triangle',
      gain: 0.065 * p.gain,
      duration: 0.045 * p.decay,
      attack: 0.003,
      filterFreq: 1800,
    });
  },

  // Opening a modal, drawer, timer panel, or new activity tab
  open() {
    const ctx = this._canPlay();
    if (!ctx) return;
    const p = this._profileScale();
    this._tone(ctx, {
      freq: 360 * p.pitch,
      endFreq: 560 * p.pitch,
      type: 'sine',
      gain: 0.095 * p.gain,
      duration: 0.11 * p.decay,
      attack: 0.008,
    });
    this._tone(ctx, {
      freq: 540 * p.pitch,
      endFreq: 780 * p.pitch,
      type: 'triangle',
      gain: 0.05 * p.gain,
      duration: 0.12 * p.decay,
      delay: 0.035,
      filterFreq: 2000,
    });
  },

  // Closing a modal, drawer, timer panel, or tab
  close() {
    const ctx = this._canPlay();
    if (!ctx) return;
    const p = this._profileScale();
    this._tone(ctx, {
      freq: 480 * p.pitch,
      endFreq: 270 * p.pitch,
      type: 'sine',
      gain: 0.085 * p.gain,
      duration: 0.095 * p.decay,
      attack: 0.006,
    });
  },

  // Pinning / favoriting an activity
  favorite(on = true) {
    const ctx = this._canPlay();
    if (!ctx) return;
    const p = this._profileScale();
    if (on) {
      this._tone(ctx, { freq: 587.33 * p.pitch, type: 'sine', gain: 0.09 * p.gain, duration: 0.12, delay: 0 });
      this._tone(ctx, { freq: 880 * p.pitch, type: 'sine', gain: 0.11 * p.gain, duration: 0.2, delay: 0.06 });
    } else {
      this._tone(ctx, { freq: 440 * p.pitch, endFreq: 330 * p.pitch, type: 'sine', gain: 0.08 * p.gain, duration: 0.1 });
    }
  },

  // Positive confirmation / starting timer / saving
  success() {
    const ctx = this._canPlay();
    if (!ctx) return;
    const p = this._profileScale();
    this._tone(ctx, { freq: 523.25 * p.pitch, type: 'triangle', gain: 0.09 * p.gain, duration: 0.14, delay: 0, filterFreq: 2200 });
    this._tone(ctx, { freq: 659.25 * p.pitch, type: 'triangle', gain: 0.095 * p.gain, duration: 0.18, delay: 0.06, filterFreq: 2400 });
    this._tone(ctx, { freq: 783.99 * p.pitch, type: 'sine', gain: 0.1 * p.gain, duration: 0.28, delay: 0.12 });
  },

  // Subtle low caution sound
  warning() {
    const ctx = this._canPlay();
    if (!ctx) return;
    this._tone(ctx, { freq: 290, endFreq: 240, type: 'triangle', gain: 0.11, duration: 0.12, delay: 0, filterFreq: 1200 });
    this._tone(ctx, { freq: 250, endFreq: 200, type: 'triangle', gain: 0.11, duration: 0.15, delay: 0.14, filterFreq: 1200 });
  },

  // Gentle woodblock tick for final countdown seconds
  tick(urgent = false) {
    if (!this.timerTick) return;
    const ctx = this._canPlay();
    if (!ctx) return;
    this._tone(ctx, {
      freq: urgent ? 1040 : 820,
      endFreq: urgent ? 680 : 520,
      type: 'triangle',
      gain: urgent ? 0.11 : 0.075,
      duration: 0.04,
      attack: 0.002,
      filterFreq: 2200,
    });
  },

  // --- SELECTABLE CLASSROOM TIMER ALARMS ---
  alarm(styleOverride = null, { ignoreMute = false } = {}) {
    const ctx = this._canPlay(ignoreMute);
    if (!ctx) return;
    const style = styleOverride || this.timerAlarm || 'chime';

    if (style === 'bell') {
      // Bright classroom desk bell (inharmonic overtones)
      const hit = (delay) => {
        this._tone(ctx, { freq: 1174.66, type: 'sine', gain: 0.22, duration: 1.1, delay, attack: 0.003 });
        this._tone(ctx, { freq: 2349.32, type: 'sine', gain: 0.12, duration: 0.75, delay, attack: 0.003 });
        this._tone(ctx, { freq: 3505, type: 'sine', gain: 0.07, duration: 0.45, delay, attack: 0.002 });
      };
      hit(0);
      hit(0.65);
    } else if (style === 'gong') {
      // Calm, resonant meditation bowl / gong
      this._tone(ctx, { freq: 196, endFreq: 192, type: 'sine', gain: 0.24, duration: 2.2, delay: 0, attack: 0.025 });
      this._tone(ctx, { freq: 392, endFreq: 386, type: 'sine', gain: 0.12, duration: 1.8, delay: 0.01, attack: 0.02 });
      this._tone(ctx, { freq: 587, type: 'triangle', gain: 0.06, duration: 1.3, delay: 0.02, attack: 0.02, filterFreq: 1200 });
    } else if (style === 'arcade') {
      // Upbeat game-show finish fanfare
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        this._tone(ctx, { freq: f, type: 'triangle', gain: 0.16, duration: i === 3 ? 0.42 : 0.14, delay: i * 0.11, filterFreq: 2600 });
      });
    } else if (style === 'beep') {
      // Clean digital triple-beep
      [0, 0.2, 0.4, 0.9, 1.1, 1.3].forEach((d, idx) => {
        const isLast = idx === 2 || idx === 5;
        this._tone(ctx, { freq: isLast ? 1100 : 880, type: 'sine', gain: 0.18, duration: isLast ? 0.26 : 0.13, delay: d });
      });
    } else {
      // Default: warm major-chord chime
      const chord = (offset) => {
        this._tone(ctx, { freq: 523.25, type: 'sine', gain: 0.15, duration: 0.85, delay: offset, attack: 0.012 });
        this._tone(ctx, { freq: 659.25, type: 'sine', gain: 0.12, duration: 0.85, delay: offset + 0.08, attack: 0.012 });
        this._tone(ctx, { freq: 783.99, type: 'sine', gain: 0.13, duration: 1.0, delay: offset + 0.16, attack: 0.012 });
      };
      chord(0);
      chord(0.75);
    }
  },

  // --- PREFERENCES ---
  setVolume(vol) {
    const next = Math.max(0.1, Math.min(1, parseFloat(vol) || 0.7));
    this.volume = next;
    if (typeof Storage !== 'undefined') Storage.set(this._storageKeys.volume, next);
  },

  setProfile(profile) {
    if (!['soft', 'crisp', 'playful'].includes(profile)) return;
    this.profile = profile;
    if (typeof Storage !== 'undefined') Storage.set(this._storageKeys.profile, profile);
  },

  setTimerAlarm(style, preview = true) {
    if (!['chime', 'bell', 'gong', 'arcade', 'beep'].includes(style)) return;
    this.timerAlarm = style;
    if (typeof Storage !== 'undefined') Storage.set(this._storageKeys.timerAlarm, style);
    if (preview) this.alarm(style, { ignoreMute: false });
  },

  setTimerTick(enabled) {
    this.timerTick = Boolean(enabled);
    if (typeof Storage !== 'undefined') Storage.set(this._storageKeys.timerTick, this.timerTick);
  },

  toggle() {
    this._ensureCtx();
    this.muted = !this.muted;
    if (typeof Storage !== 'undefined' && typeof CONFIG !== 'undefined') {
      Storage.set(CONFIG.storageKeys.sound, this.muted);
    }
    if (!this.muted) this.toggleState(true);
    this.updateUI();
    window.SettingsModal?.syncControls?.();
  },

  updateUI() {
    const config = this.muted
      ? { icon: 'volume-x', color: 'rgb(248 113 113)' }
      : { icon: 'volume-2', color: 'rgb(74 222 128)' };
    document.querySelectorAll('#sound-btn-icon, .sound-btn-icon').forEach(node => {
      const fresh = document.createElement('i');
      if (node.id) fresh.id = node.id;
      fresh.setAttribute('data-lucide', config.icon);
      fresh.setAttribute('class', node.getAttribute('class') || '');
      fresh.setAttribute('aria-hidden', 'true');
      fresh.style.color = config.color;
      node.replaceWith(fresh);
      if (fresh.parentElement && typeof Utils !== 'undefined') Utils.refreshIcons(fresh.parentElement);
    });
  }
};

window.AudioEngine = AudioEngine;
