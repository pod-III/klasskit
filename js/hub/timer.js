// KlassKit Hub — Universal Countdown Timer

// --- UNIVERSAL COUNTDOWN TIMER ---
const Timer = {
  el: null,
  _displayEl: null,
  _ringFgEl: null,
  _playBtn: null,
  _pauseBtn: null,
  _ringCircumference: 2 * Math.PI * 34,
  _lastTotalSeconds: -1,
  running: false,
  remaining: 0,    // ms remaining on countdown
  initial: 0,      // ms total duration set
  lastTick: 0,
  intervalId: null,
  alarmTimeout: null,
  drag: { active: false, offsetX: 0, offsetY: 0, rafId: null, pendingX: 0, pendingY: 0, cRect: null, maxX: 0, maxY: 0 },
  presets: [
    { label: '1m', seconds: 60 },
    { label: '2m', seconds: 120 },
    { label: '3m', seconds: 180 },
    { label: '5m', seconds: 300 },
    { label: '10m', seconds: 600 },
  ],
  alarmAudioCtx: null,

  init() {
    if (this.el) return;

    const timer = document.createElement('div');
    timer.id = 'universal-timer';
    timer.className = 'universal-timer hidden';
    timer.innerHTML = `
      <button class="timer-exit-btn" title="Close" aria-label="Close timer">
        <i data-lucide="x" class="w-3 h-3"></i>
      </button>
      <div class="timer-drag-handle" title="Drag to move" touch-action="none">
        <i data-lucide="grip-vertical" class="w-3 h-3 opacity-50"></i>
        <span>Timer</span>
      </div>
      <div class="timer-ring-wrap">
        <svg class="timer-ring" viewBox="0 0 80 80">
          <circle class="timer-ring-bg" cx="40" cy="40" r="34" />
          <circle class="timer-ring-fg" cx="40" cy="40" r="34" />
        </svg>
        <div class="timer-display">00:00</div>
      </div>
      <div class="timer-presets">
        ${this.presets.map(p => `<button class="timer-preset-btn" data-seconds="${p.seconds}">${p.label}</button>`).join('')}
        <button class="timer-preset-btn timer-custom-btn" data-seconds="custom" title="Custom time">
          <i data-lucide="pencil" class="w-3 h-3"></i>
        </button>
      </div>
      <div class="timer-custom-input hidden">
        <div class="timer-custom-fields">
          <div class="timer-custom-field">
            <input type="number" class="timer-input-min" min="0" max="99" value="5" placeholder="00" />
            <label>min</label>
          </div>
          <span class="timer-custom-sep">:</span>
          <div class="timer-custom-field">
            <input type="number" class="timer-input-sec" min="0" max="59" value="0" placeholder="00" />
            <label>sec</label>
          </div>
        </div>
        <button class="timer-preset-btn timer-set-btn">Set</button>
      </div>
      <div class="timer-controls">
        <button class="timer-btn timer-play" title="Start" aria-label="Start timer">
          <i data-lucide="play" class="w-4 h-4"></i>
        </button>
        <button class="timer-btn timer-pause hidden" title="Pause" aria-label="Pause timer">
          <i data-lucide="pause" class="w-4 h-4"></i>
        </button>
        <button class="timer-btn timer-reset" title="Reset" aria-label="Reset timer">
          <i data-lucide="rotate-ccw" class="w-4 h-4"></i>
        </button>
      </div>
      <div class="timer-add-time">
        <button class="timer-add-btn" data-add="30" title="Add 30 seconds">+30s</button>
        <button class="timer-add-btn" data-add="60" title="Add 1 minute">+1m</button>
      </div>
    `;
    document.getElementById('tab-content-area')?.appendChild(timer);
    this.el = timer;
    this._displayEl = timer.querySelector('.timer-display');
    this._ringFgEl = timer.querySelector('.timer-ring-fg');
    this._playBtn = timer.querySelector('.timer-play');
    this._pauseBtn = timer.querySelector('.timer-pause');
    if (this._ringFgEl) {
      this._ringFgEl.style.strokeDasharray = `${this._ringCircumference}`;
    }

    // Restore visibility
    const visible = Storage.get(CONFIG.storageKeys.timerVisible);
    if (visible) this.show();

    // Restore position
    this.applySavedPosition();

    // Restore duration or set default 5 min
    const savedDuration = Storage.get(CONFIG.storageKeys.timerDuration);
    this.setDuration(savedDuration || 300);

    this.bindEvents();
    Utils.refreshIcons(timer);
  },

  getContainerRect() {
    const container = document.getElementById('tab-content-area') || this.el?.offsetParent || document.body;
    return container.getBoundingClientRect();
  },

  applySavedPosition() {
    if (!this.el) return;
    const pos = Storage.get(CONFIG.storageKeys.timerPosition);
    if (pos && typeof pos.x === 'number' && typeof pos.y === 'number') {
      const cRect = this.getContainerRect();
      const elWidth = this.el.offsetWidth || 260;
      const elHeight = this.el.offsetHeight || 280;
      const maxX = Math.max(0, cRect.width - elWidth);
      const maxY = Math.max(0, cRect.height - elHeight);
      const x = Math.max(0, Math.min(pos.x, maxX));
      const y = Math.max(0, Math.min(pos.y, maxY));
      this.el.style.left = `${x}px`;
      this.el.style.top = `${y}px`;
      this.el.style.right = 'auto';
      this.el.style.bottom = 'auto';
      this.el.style.transform = 'none';
    } else {
      this.el.style.left = '50%';
      this.el.style.top = '50%';
      this.el.style.right = 'auto';
      this.el.style.bottom = 'auto';
      this.el.style.transform = 'translate(-50%, -50%)';
    }
  },

  bindEvents() {
    if (!this.el) return;
    const handle = this.el.querySelector('.timer-drag-handle');
    const playBtn = this.el.querySelector('.timer-play');
    const pauseBtn = this.el.querySelector('.timer-pause');
    const resetBtn = this.el.querySelector('.timer-reset');
    const exitBtn = this.el.querySelector('.timer-exit-btn');

    exitBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hide();
      AudioEngine.click();
    });

    // --- Pointer-based drag (mouse + touch unified, smooth via RAF) ---
    handle.addEventListener('pointerdown', (e) => {
      // Only primary button (left-click / single touch)
      if (e.button !== 0) return;
      this.drag.active = true;
      this.el.style.transform = 'none';
      const rect = this.el.getBoundingClientRect();
      const cRect = this.getContainerRect();
      this.drag.cRect = cRect;
      this.drag.maxX = Math.max(0, cRect.width - rect.width);
      this.drag.maxY = Math.max(0, cRect.height - rect.height);
      this.drag.offsetX = e.clientX - rect.left;
      this.drag.offsetY = e.clientY - rect.top;
      this.el.classList.add('timer-dragging');
      handle.setPointerCapture(e.pointerId);
      e.preventDefault();
    });

    handle.addEventListener('pointermove', (e) => {
      if (!this.drag.active || !this.drag.cRect) return;
      e.preventDefault();

      this.drag.pendingX = e.clientX - this.drag.offsetX - this.drag.cRect.left;
      this.drag.pendingY = e.clientY - this.drag.offsetY - this.drag.cRect.top;

      if (!this.drag.rafId) {
        this.drag.rafId = requestAnimationFrame(() => {
          this.drag.rafId = null;
          if (!this.drag.active) return;
          const x = Math.max(0, Math.min(this.drag.pendingX, this.drag.maxX));
          const y = Math.max(0, Math.min(this.drag.pendingY, this.drag.maxY));
          this.el.style.left = `${x}px`;
          this.el.style.top = `${y}px`;
          this.el.style.right = 'auto';
          this.el.style.bottom = 'auto';
        });
      }
    });

    const endDrag = () => {
      if (this.drag.active) {
        this.drag.active = false;
        if (this.drag.rafId) {
          cancelAnimationFrame(this.drag.rafId);
          this.drag.rafId = null;
        }
        this.el.classList.remove('timer-dragging');
        const cRect = this.getContainerRect();
        const rect = this.el.getBoundingClientRect();
        const maxX = Math.max(0, cRect.width - rect.width);
        const maxY = Math.max(0, cRect.height - rect.height);
        const relX = Math.max(0, Math.min(Math.round(rect.left - cRect.left), maxX));
        const relY = Math.max(0, Math.min(Math.round(rect.top - cRect.top), maxY));
        Storage.set(CONFIG.storageKeys.timerPosition, { x: relX, y: relY });
      }
    };
    handle.addEventListener('pointerup', endDrag);
    handle.addEventListener('pointercancel', endDrag);

    if (!this._resizeBound) {
      this._resizeBound = true;
      window.addEventListener('resize', () => {
        if (this.el && !this.el.classList.contains('hidden')) {
          this.applySavedPosition();
        }
      });
    }

    // --- Preset buttons ---
    this.el.querySelectorAll('.timer-preset-btn:not(.timer-custom-btn):not(.timer-set-btn)').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sec = parseInt(btn.dataset.seconds);
        if (sec > 0) {
          this.setDuration(sec);
          this.el.querySelector('.timer-custom-input')?.classList.add('hidden');
          AudioEngine.click();
        }
      });
    });

    // Custom button toggle
    const customBtn = this.el.querySelector('.timer-custom-btn');
    const customPanel = this.el.querySelector('.timer-custom-input');
    customBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      customPanel?.classList.toggle('hidden');
      AudioEngine.click();
    });

    // Custom set button
    const setBtn = this.el.querySelector('.timer-set-btn');
    setBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const minInput = this.el.querySelector('.timer-input-min');
      const secInput = this.el.querySelector('.timer-input-sec');
      const mins = Math.max(0, parseInt(minInput?.value) || 0);
      const secs = Math.max(0, Math.min(59, parseInt(secInput?.value) || 0));
      const totalSec = mins * 60 + secs;
      if (totalSec > 0) {
        this.setDuration(totalSec);
        customPanel?.classList.add('hidden');
        AudioEngine.click();
      }
    });

    // Prevent input scroll from propagating
    this.el.querySelectorAll('input[type="number"]').forEach(inp => {
      inp.addEventListener('wheel', (e) => e.stopPropagation());
      inp.addEventListener('pointerdown', (e) => e.stopPropagation());
    });

    // --- Timer controls ---
    playBtn?.addEventListener('click', (e) => { e.stopPropagation(); this.start(); });
    pauseBtn?.addEventListener('click', (e) => { e.stopPropagation(); this.pause(); });
    resetBtn?.addEventListener('click', (e) => { e.stopPropagation(); this.reset(); });

    // --- Add time buttons ---
    this.el.querySelectorAll('.timer-add-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sec = parseInt(btn.dataset.add);
        if (sec > 0) this.addTime(sec);
      });
    });
  },

  setDuration(seconds) {
    this.pause();
    this.initial = seconds * 1000;
    this.remaining = this.initial;
    this.el?.classList.remove('timer-finished');
    this.updateDisplay();
    this.updateRing();
    // Highlight active preset
    this.el?.querySelectorAll('.timer-preset-btn:not(.timer-custom-btn):not(.timer-set-btn)').forEach(btn => {
      btn.classList.toggle('active', parseInt(btn.dataset.seconds) === seconds);
    });
    // Save duration to storage
    Storage.set(CONFIG.storageKeys.timerDuration, seconds);
  },

  toggle() {
    const wasHidden = !this.el || this.el.classList.contains('hidden');
    if (!this.el) this.init();
    if (wasHidden) {
      this.show();
    } else {
      this.hide();
    }
    AudioEngine.click();
  },

  show() {
    if (!this.el) this.init();
    this.el.classList.remove('hidden', 'animate-pop-in');
    this.applySavedPosition();
    Storage.set(CONFIG.storageKeys.timerVisible, true);
    Utils.refreshIcons(this.el);
  },

  hide() {
    if (!this.el) return;
    this.el.classList.add('hidden');
    this.el.classList.remove('animate-pop-in');
    Storage.set(CONFIG.storageKeys.timerVisible, false);
  },

  start() {
    if (this.running) return;
    if (this.remaining <= 0) {
      // If already at zero, reset to initial first
      this.remaining = this.initial;
      this.el?.classList.remove('timer-finished');
    }
    this.running = true;
    this.lastTick = performance.now();
    this.intervalId = setInterval(() => this.tick(), 50);
    this.updatePlayPauseUI();
    AudioEngine.click();
  },

  pause() {
    if (!this.running) return;
    this.running = false;
    clearInterval(this.intervalId);
    this.intervalId = null;
    this.updatePlayPauseUI();
    AudioEngine.click();
  },

  reset() {
    this.pause();
    this.remaining = this.initial;
    this.el?.classList.remove('timer-finished');
    this.updateDisplay();
    this.updateRing();
    AudioEngine.click();
  },

  addTime(seconds) {
    const ms = seconds * 1000;
    this.initial += ms;
    this.remaining += ms;
    this.el?.classList.remove('timer-finished');
    this.updateDisplay();
    this.updateRing();
    AudioEngine.click();
  },

  tick() {
    const now = performance.now();
    const delta = now - this.lastTick;
    this.lastTick = now;
    this.remaining = Math.max(0, this.remaining - delta);
    this.updateDisplay();
    this.updateRing();

    if (this.remaining <= 0) {
      this.running = false;
      clearInterval(this.intervalId);
      this.intervalId = null;
      this.updatePlayPauseUI();
      this.onTimerComplete();
    }
  },

  updateDisplay() {
    const totalSeconds = Math.ceil(this.remaining / 1000);
    if (totalSeconds === this._lastTotalSeconds) return;
    this._lastTotalSeconds = totalSeconds;

    const display = this._displayEl || this.el?.querySelector('.timer-display');
    if (!display) return;

    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
      display.textContent = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    } else {
      display.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }
  },

  updateRing() {
    const fg = this._ringFgEl || this.el?.querySelector('.timer-ring-fg');
    if (!fg) return;
    const fraction = this.initial > 0 ? this.remaining / this.initial : 0;
    fg.style.strokeDashoffset = `${this._ringCircumference * (1 - fraction)}`;
  },

  onTimerComplete() {
    this.el?.classList.add('timer-finished');
    this.playAlarm();
    // Auto-stop flashing after 8 seconds
    if (this.alarmTimeout) clearTimeout(this.alarmTimeout);
    this.alarmTimeout = setTimeout(() => {
      this.el?.classList.remove('timer-finished');
    }, 8000);
  },

  playAlarm() {
    if (typeof AudioEngine !== 'undefined' && AudioEngine.muted) return;
    try {
      const sharedCtx = typeof AudioEngine !== 'undefined' ? AudioEngine.ctx : null;
      const ctx = sharedCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const playBeep = (time, freq, dur) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, time);
        gain.gain.setValueAtTime(0.3, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + dur);
        osc.start(time);
        osc.stop(time + dur);
      };
      const now = ctx.currentTime;
      // Play a triple-beep alarm pattern
      playBeep(now, 880, 0.15);
      playBeep(now + 0.2, 880, 0.15);
      playBeep(now + 0.4, 1100, 0.3);
      playBeep(now + 0.9, 880, 0.15);
      playBeep(now + 1.1, 880, 0.15);
      playBeep(now + 1.3, 1100, 0.3);
      if (!sharedCtx) {
        setTimeout(() => {
          ctx.close().catch(() => {});
        }, 2200);
      }
    } catch (e) {
      // Silently fail if audio context not available
    }
  },

  updatePlayPauseUI() {
    if (!this.el) return;
    const playBtn = this._playBtn || this.el.querySelector('.timer-play');
    const pauseBtn = this._pauseBtn || this.el.querySelector('.timer-pause');
    if (playBtn) playBtn.classList.toggle('hidden', this.running);
    if (pauseBtn) pauseBtn.classList.toggle('hidden', !this.running);
    this.el.classList.toggle('running', this.running);
  }
};

