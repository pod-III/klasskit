// KlassKit Hub — Universal Countdown Timer

// --- UNIVERSAL COUNTDOWN TIMER ---
const Timer = {
  el: null,
  _displayEl: null,
  _statusEl: null,
  _ringFgEl: null,
  _playBtn: null,
  _pauseBtn: null,
  _muteBtn: null,
  _compactBtn: null,
  _sideBtn: null,
  _sideBadge: null,
  _ringCircumference: 2 * Math.PI * 48,
  _lastTotalSeconds: -1,
  _lastCompact: false,
  running: false,
  compact: false,
  alarmMuted: false,
  finished: false,
  remaining: 0,    // ms remaining on countdown
  initial: 0,      // ms total duration set
  lastTick: 0,
  intervalId: null,
  alarmTimeout: null,
  _compactKey: 'klasskit_timerCompact',
  _alarmMutedKey: 'klasskit_timerAlarmMuted',
  drag: { active: false, offsetX: 0, offsetY: 0, rafId: null, pendingX: 0, pendingY: 0, cRect: null, maxX: 0, maxY: 0 },
  presets: [
    { label: '1m', seconds: 60 },
    { label: '2m', seconds: 120 },
    { label: '3m', seconds: 180 },
    { label: '5m', seconds: 300 },
    { label: '10m', seconds: 600 },
  ],

  init() {
    if (this.el) return;

    this.compact = !!Storage.get(this._compactKey, false);
    this.alarmMuted = !!Storage.get(this._alarmMutedKey, false);
    this._sideBtn = document.getElementById('side-panel-timer-btn') || document.querySelector('[data-action="toggleTimer"]');
    this._sideBadge = document.getElementById('side-panel-timer-badge');

    const timer = document.createElement('div');
    timer.id = 'universal-timer';
    timer.className = 'universal-timer hidden';
    timer.setAttribute('role', 'region');
    timer.setAttribute('aria-label', 'Universal Countdown Timer');
    if (this.compact) timer.classList.add('timer-compact');

    timer.innerHTML = `
      <div class="timer-header">
        <div class="timer-drag-handle" title="Drag to move (double-click to center)">
          <i data-lucide="grip-vertical" class="w-3.5 h-3.5 opacity-60"></i>
          <span>Timer</span>
        </div>
        <div class="timer-header-actions">
          <button type="button" class="timer-icon-btn timer-compact-btn" title="Compact view" aria-label="Toggle compact timer view">
            <i data-lucide="${this.compact ? 'maximize-2' : 'minimize-2'}" class="w-3 h-3"></i>
          </button>
          <button type="button" class="timer-icon-btn timer-exit-btn" title="Close timer" aria-label="Close timer">
            <i data-lucide="x" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      </div>

      <div class="timer-ring-wrap" title="Click when finished to dismiss alarm">
        <svg class="timer-ring" viewBox="0 0 112 112" aria-hidden="true">
          <circle class="timer-ring-bg" cx="56" cy="56" r="48" />
          <circle class="timer-ring-fg" cx="56" cy="56" r="48" />
        </svg>
        <div class="timer-display-stack">
          <div class="timer-display" aria-live="off">05:00</div>
          <div class="timer-status-label"></div>
        </div>
      </div>

      <div class="timer-presets" role="group" aria-label="Timer presets">
        ${this.presets.map(p => `<button type="button" class="timer-preset-btn" data-seconds="${p.seconds}">${p.label}</button>`).join('')}
        <button type="button" class="timer-preset-btn timer-custom-btn" data-seconds="custom" title="Custom time" aria-label="Set custom duration">
          <i data-lucide="pencil" class="w-3 h-3"></i>
        </button>
      </div>

      <div class="timer-custom-input hidden">
        <div class="timer-custom-fields">
          <div class="timer-custom-field">
            <input type="number" class="timer-input-min" min="0" max="99" value="5" placeholder="00" aria-label="Minutes" />
            <label>min</label>
          </div>
          <span class="timer-custom-sep">:</span>
          <div class="timer-custom-field">
            <input type="number" class="timer-input-sec" min="0" max="59" value="0" placeholder="00" aria-label="Seconds" />
            <label>sec</label>
          </div>
        </div>
        <button type="button" class="timer-preset-btn timer-set-btn">Set</button>
      </div>

      <div class="timer-controls">
        <button type="button" class="timer-btn timer-reset" title="Reset" aria-label="Reset timer">
          <i data-lucide="rotate-ccw" class="w-4 h-4"></i>
        </button>
        <button type="button" class="timer-btn timer-play timer-primary-btn" title="Start" aria-label="Start timer">
          <i data-lucide="play" class="w-4 h-4"></i>
          <span class="timer-primary-label">Start</span>
        </button>
        <button type="button" class="timer-btn timer-pause timer-primary-btn hidden" title="Pause" aria-label="Pause timer">
          <i data-lucide="pause" class="w-4 h-4"></i>
          <span class="timer-primary-label">Pause</span>
        </button>
        <button type="button" class="timer-btn timer-mute" title="${this.alarmMuted ? 'Unmute alarm' : 'Mute alarm'}" aria-label="${this.alarmMuted ? 'Unmute alarm' : 'Mute alarm'}" aria-pressed="${this.alarmMuted}">
          <i data-lucide="${this.alarmMuted ? 'bell-off' : 'bell'}" class="w-4 h-4"></i>
        </button>
      </div>

      <div class="timer-add-time" role="group" aria-label="Adjust remaining time">
        <button type="button" class="timer-add-btn" data-add="-30" title="Subtract 30 seconds">-30s</button>
        <button type="button" class="timer-add-btn" data-add="30" title="Add 30 seconds">+30s</button>
        <button type="button" class="timer-add-btn" data-add="60" title="Add 1 minute">+1m</button>
      </div>
    `;

    document.getElementById('tab-content-area')?.appendChild(timer);
    this.el = timer;
    this._displayEl = timer.querySelector('.timer-display');
    this._statusEl = timer.querySelector('.timer-status-label');
    this._ringFgEl = timer.querySelector('.timer-ring-fg');
    this._playBtn = timer.querySelector('.timer-play');
    this._pauseBtn = timer.querySelector('.timer-pause');
    this._muteBtn = timer.querySelector('.timer-mute');
    this._compactBtn = timer.querySelector('.timer-compact-btn');
    if (this._ringFgEl) {
      this._ringFgEl.style.strokeDasharray = `${this._ringCircumference}`;
    }

    this.updateMuteUI();

    // Restore duration or set default 5 min
    const savedDuration = Storage.get(CONFIG.storageKeys.timerDuration);
    this.setDuration(savedDuration || 300, { silent: true });

    // Restore visibility
    const visible = Storage.get(CONFIG.storageKeys.timerVisible);
    if (visible) {
      this.show({ silent: true });
    } else {
      this.updateSidePanelBadge();
    }

    // Restore position
    this.applySavedPosition();

    this.bindEvents();
    Utils.refreshIcons(timer);
  },

  getContainerRect() {
    const container = document.getElementById('tab-content-area') || this.el?.offsetParent || document.body;
    return container.getBoundingClientRect();
  },

  centerPosition(save = false) {
    if (!this.el) return;
    this.el.style.left = '50%';
    this.el.style.top = '50%';
    this.el.style.right = 'auto';
    this.el.style.bottom = 'auto';
    this.el.style.transform = 'translate(-50%, -50%)';
    if (save) Storage.set(CONFIG.storageKeys.timerPosition, null);
  },

  applySavedPosition() {
    if (!this.el) return;
    const pos = Storage.get(CONFIG.storageKeys.timerPosition);
    if (pos && typeof pos.x === 'number' && typeof pos.y === 'number') {
      const cRect = this.getContainerRect();
      const elWidth = this.el.offsetWidth || (this.compact ? 190 : 218);
      const elHeight = this.el.offsetHeight || (this.compact ? 56 : 290);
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
      this.centerPosition(false);
    }
  },

  clampCurrentPosition() {
    if (!this.el || this.el.style.transform === 'translate(-50%, -50%)') return;
    const cRect = this.getContainerRect();
    const rect = this.el.getBoundingClientRect();
    const maxX = Math.max(0, cRect.width - rect.width);
    const maxY = Math.max(0, cRect.height - rect.height);
    const relX = Math.max(0, Math.min(Math.round(rect.left - cRect.left), maxX));
    const relY = Math.max(0, Math.min(Math.round(rect.top - cRect.top), maxY));
    this.el.style.left = `${relX}px`;
    this.el.style.top = `${relY}px`;
    Storage.set(CONFIG.storageKeys.timerPosition, { x: relX, y: relY });
  },

  bindEvents() {
    if (!this.el) return;
    const handle = this.el.querySelector('.timer-drag-handle');
    const ringWrap = this.el.querySelector('.timer-ring-wrap');
    const playBtn = this.el.querySelector('.timer-play');
    const pauseBtn = this.el.querySelector('.timer-pause');
    const resetBtn = this.el.querySelector('.timer-reset');
    const muteBtn = this.el.querySelector('.timer-mute');
    const compactBtn = this.el.querySelector('.timer-compact-btn');
    const exitBtn = this.el.querySelector('.timer-exit-btn');

    exitBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hide();
      AudioEngine.close();
    });

    compactBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleCompact();
      AudioEngine.toggleState(!this.compact);
    });

    muteBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleMute();
      AudioEngine.toggleState(!this.alarmMuted);
    });

    ringWrap?.addEventListener('click', () => {
      if (this.finished) {
        this.dismissAlarm();
        AudioEngine.click();
      }
    });

    // Double-click drag handle to re-center
    handle?.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      this.centerPosition(true);
      AudioEngine.click();
    });

    // --- Pointer-based drag (mouse + touch unified, smooth via RAF) ---
    handle?.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.drag.active = true;
      const rect = this.el.getBoundingClientRect();
      const cRect = this.getContainerRect();
      this.el.style.transform = 'none';
      this.el.style.left = `${rect.left - cRect.left}px`;
      this.el.style.top = `${rect.top - cRect.top}px`;
      this.drag.cRect = cRect;
      this.drag.maxX = Math.max(0, cRect.width - rect.width);
      this.drag.maxY = Math.max(0, cRect.height - rect.height);
      this.drag.offsetX = e.clientX - rect.left;
      this.drag.offsetY = e.clientY - rect.top;
      this.el.classList.add('timer-dragging');
      try { handle.setPointerCapture(e.pointerId); } catch {}
      e.preventDefault();
    });

    handle?.addEventListener('pointermove', (e) => {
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
    handle?.addEventListener('pointerup', endDrag);
    handle?.addEventListener('pointercancel', endDrag);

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
        const sec = parseInt(btn.dataset.seconds, 10);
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
    const minInput = this.el.querySelector('.timer-input-min');
    const secInput = this.el.querySelector('.timer-input-sec');

    const applyCustomDuration = () => {
      const mins = Math.max(0, Math.min(99, parseInt(minInput?.value, 10) || 0));
      const secs = Math.max(0, Math.min(59, parseInt(secInput?.value, 10) || 0));
      const totalSec = mins * 60 + secs;
      if (totalSec > 0) {
        this.setDuration(totalSec);
        customPanel?.classList.add('hidden');
        AudioEngine.click();
      }
    };

    customBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = customPanel?.classList.contains('hidden');
      customPanel?.classList.toggle('hidden');
      if (willOpen) {
        const baseSec = Math.max(1, Math.round((this.initial || 300000) / 1000));
        if (minInput) minInput.value = String(Math.floor(baseSec / 60));
        if (secInput) secInput.value = String(baseSec % 60);
        requestAnimationFrame(() => {
          minInput?.focus();
          minInput?.select();
        });
      }
      AudioEngine.click();
    });

    // Custom set button
    const setBtn = this.el.querySelector('.timer-set-btn');
    setBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      applyCustomDuration();
    });

    // Keyboard support inside custom inputs
    [minInput, secInput].forEach(inp => {
      if (!inp) return;
      inp.addEventListener('wheel', (e) => e.stopPropagation());
      inp.addEventListener('pointerdown', (e) => e.stopPropagation());
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          applyCustomDuration();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          customPanel?.classList.add('hidden');
        }
      });
    });

    // --- Timer controls ---
    playBtn?.addEventListener('click', (e) => { e.stopPropagation(); this.start(); });
    pauseBtn?.addEventListener('click', (e) => { e.stopPropagation(); this.pause(); });
    resetBtn?.addEventListener('click', (e) => { e.stopPropagation(); this.reset(); });

    // --- Adjust time buttons (-30s / +30s / +1m) ---
    this.el.querySelectorAll('.timer-add-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sec = parseInt(btn.dataset.add, 10);
        if (sec) this.addTime(sec);
      });
    });
  },

  toggleCompact() {
    this.compact = !this.compact;
    this.el?.classList.toggle('timer-compact', this.compact);
    if (this._compactBtn) {
      this._compactBtn.title = this.compact ? 'Expand view' : 'Compact view';
      this._compactBtn.setAttribute('aria-label', this.compact ? 'Expand timer view' : 'Toggle compact timer view');
      this._compactBtn.innerHTML = `<i data-lucide="${this.compact ? 'maximize-2' : 'minimize-2'}" class="w-3 h-3"></i>`;
      Utils.refreshIcons(this._compactBtn);
    }
    Storage.set(this._compactKey, this.compact);
    requestAnimationFrame(() => this.clampCurrentPosition());
  },

  toggleMute() {
    this.alarmMuted = !this.alarmMuted;
    Storage.set(this._alarmMutedKey, this.alarmMuted);
    this.updateMuteUI();
  },

  updateMuteUI() {
    if (!this._muteBtn) return;
    this._muteBtn.classList.toggle('muted', this.alarmMuted);
    this._muteBtn.title = this.alarmMuted ? 'Unmute alarm' : 'Mute alarm';
    this._muteBtn.setAttribute('aria-label', this.alarmMuted ? 'Unmute alarm' : 'Mute alarm');
    this._muteBtn.setAttribute('aria-pressed', String(this.alarmMuted));
    this._muteBtn.innerHTML = `<i data-lucide="${this.alarmMuted ? 'bell-off' : 'bell'}" class="w-4 h-4"></i>`;
    Utils.refreshIcons(this._muteBtn);
  },

  setDuration(seconds, opts = {}) {
    const validSec = Math.max(1, parseInt(seconds, 10) || 300);
    this.pause({ silent: true });
    this.dismissAlarm();
    this.initial = validSec * 1000;
    this.remaining = this.initial;
    this._lastTotalSeconds = -1;
    this.updateDisplay();
    this.updateRing();
    this.updateUrgencyState();
    this.updatePresetActiveState(validSec);
    if (!opts.silent) {
      Storage.set(CONFIG.storageKeys.timerDuration, validSec);
    }
  },

  updatePresetActiveState(seconds) {
    if (!this.el) return;
    let matchedPreset = false;
    this.el.querySelectorAll('.timer-preset-btn:not(.timer-custom-btn):not(.timer-set-btn)').forEach(btn => {
      const isMatch = parseInt(btn.dataset.seconds, 10) === seconds;
      btn.classList.toggle('active', isMatch);
      if (isMatch) matchedPreset = true;
    });
    const customBtn = this.el.querySelector('.timer-custom-btn');
    customBtn?.classList.toggle('active', !matchedPreset);
  },

  toggle() {
    const wasHidden = !this.el || this.el.classList.contains('hidden');
    if (!this.el) this.init();
    if (wasHidden) {
      this.show({ silent: true });
      AudioEngine.open();
    } else {
      this.hide();
      AudioEngine.close();
    }
  },

  show(opts = {}) {
    if (!this.el) this.init();
    this.el.classList.remove('hidden');
    this.applySavedPosition();
    Storage.set(CONFIG.storageKeys.timerVisible, true);
    this.updateSidePanelBadge();
    Utils.refreshIcons(this.el);
    if (!opts.silent && typeof AudioEngine !== 'undefined') AudioEngine.click();
  },

  hide() {
    if (!this.el) return;
    this.el.classList.add('hidden');
    this.el.querySelector('.timer-custom-input')?.classList.add('hidden');
    Storage.set(CONFIG.storageKeys.timerVisible, false);
    this.updateSidePanelBadge();
  },

  start() {
    if (this.running) return;
    if (this.remaining <= 0) {
      this.remaining = this.initial;
      this._lastTotalSeconds = -1;
    }
    this.dismissAlarm();
    this.running = true;
    this.lastTick = performance.now();
    this.intervalId = setInterval(() => this.tick(), 50);
    this.updatePlayPauseUI();
    this.updateDisplay();
    this.updateRing();
    this.updateUrgencyState();
    this.updateSidePanelBadge();
    AudioEngine.success();
  },

  pause(opts = {}) {
    if (!this.running) return;
    this.running = false;
    clearInterval(this.intervalId);
    this.intervalId = null;
    this.updatePlayPauseUI();
    this.updateUrgencyState();
    this.updateSidePanelBadge();
    if (!opts.silent && typeof AudioEngine !== 'undefined') AudioEngine.click();
  },

  reset() {
    this.pause({ silent: true });
    this.dismissAlarm();
    this.remaining = this.initial;
    this._lastTotalSeconds = -1;
    this.updateDisplay();
    this.updateRing();
    this.updateUrgencyState();
    this.updateSidePanelBadge();
    AudioEngine.close();
  },

  addTime(seconds) {
    const ms = seconds * 1000;
    if (ms > 0) {
      if (this.remaining <= 0 || this.finished) {
        this.dismissAlarm();
        this.initial = ms;
        this.remaining = ms;
      } else {
        this.initial += ms;
        this.remaining += ms;
      }
    } else {
      if (this.remaining <= 0) return;
      this.remaining = Math.max(0, this.remaining + ms);
      if (this.remaining <= 0) {
        this.remaining = 0;
        this.running = false;
        clearInterval(this.intervalId);
        this.intervalId = null;
        this.updatePlayPauseUI();
        this.onTimerComplete();
      }
    }
    this._lastTotalSeconds = -1;
    this.updateDisplay();
    this.updateRing();
    this.updateUrgencyState();
    this.updateSidePanelBadge();
    AudioEngine.switchTab();
  },

  tick() {
    const now = performance.now();
    const delta = now - this.lastTick;
    this.lastTick = now;
    this.remaining = Math.max(0, this.remaining - delta);
    this.updateDisplay();
    this.updateRing();
    this.updateUrgencyState();

    if (this.remaining <= 0) {
      this.running = false;
      clearInterval(this.intervalId);
      this.intervalId = null;
      this.updatePlayPauseUI();
      this.onTimerComplete();
    }
  },

  formatTime(totalSeconds) {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) {
      return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  },

  updateDisplay() {
    const totalSeconds = Math.ceil(this.remaining / 1000);
    if (totalSeconds === this._lastTotalSeconds) return;
    this._lastTotalSeconds = totalSeconds;

    const display = this._displayEl || this.el?.querySelector('.timer-display');
    if (display) {
      display.textContent = this.formatTime(totalSeconds);
    }

    if (this.running && totalSeconds > 0 && totalSeconds <= 5) {
      AudioEngine.tick?.(totalSeconds <= 2);
    }

    this.updateSidePanelBadge();
  },

  updateRing() {
    const fg = this._ringFgEl || this.el?.querySelector('.timer-ring-fg');
    if (!fg) return;
    const fraction = this.initial > 0 ? Math.max(0, Math.min(1, this.remaining / this.initial)) : 0;
    fg.style.strokeDashoffset = `${this._ringCircumference * (1 - fraction)}`;
  },

  updateUrgencyState() {
    if (!this.el) return;
    const secLeft = Math.ceil(this.remaining / 1000);
    const isWarning = this.running && secLeft > 0 && secLeft <= 10;
    this.el.classList.toggle('timer-warning', isWarning);

    if (this._statusEl) {
      if (this.finished) {
        this._statusEl.textContent = "Time's up!";
      } else if (isWarning) {
        this._statusEl.textContent = 'Almost done';
      } else if (this.running) {
        this._statusEl.textContent = 'Running';
      } else if (this.remaining < this.initial && this.remaining > 0) {
        this._statusEl.textContent = 'Paused';
      } else {
        this._statusEl.textContent = 'Ready';
      }
    }

    const subBtn = this.el.querySelector('.timer-add-btn[data-add="-30"]');
    if (subBtn) subBtn.disabled = this.remaining <= 0;
  },

  updateSidePanelBadge() {
    const btn = this._sideBtn || document.getElementById('side-panel-timer-btn') || document.querySelector('[data-action="toggleTimer"]');
    const badge = this._sideBadge || document.getElementById('side-panel-timer-badge');
    const isOpen = !!this.el && !this.el.classList.contains('hidden');

    if (btn) {
      btn.classList.toggle('active', isOpen);
      btn.classList.toggle('timer-btn-running', this.running);
      btn.classList.toggle('timer-btn-finished', this.finished);
      btn.setAttribute('aria-pressed', String(isOpen));
    }

    if (!badge) return;
    if (this.finished) {
      badge.textContent = '0:00';
      badge.classList.remove('hidden', 'running', 'warning');
      badge.classList.add('finished');
    } else if (this.running) {
      const sec = Math.ceil(this.remaining / 1000);
      const mins = Math.floor(sec / 60);
      const remSec = sec % 60;
      badge.textContent = mins >= 60
        ? `${Math.floor(mins / 60)}h`
        : `${mins}:${String(remSec).padStart(2, '0')}`;
      badge.classList.remove('hidden', 'finished');
      badge.classList.add('running');
      badge.classList.toggle('warning', sec <= 10);
    } else {
      badge.classList.add('hidden');
      badge.classList.remove('running', 'warning', 'finished');
    }
  },

  dismissAlarm() {
    if (this.alarmTimeout) {
      clearTimeout(this.alarmTimeout);
      this.alarmTimeout = null;
    }
    this.finished = false;
    this.el?.classList.remove('timer-finished');
    this.updateUrgencyState();
    this.updateSidePanelBadge();
  },

  onTimerComplete() {
    this.finished = true;
    this.el?.classList.remove('timer-warning');
    this.el?.classList.add('timer-finished');
    this.updateUrgencyState();
    this.updateSidePanelBadge();
    this.playAlarm();
    // Auto-stop flashing after 10 seconds
    if (this.alarmTimeout) clearTimeout(this.alarmTimeout);
    this.alarmTimeout = setTimeout(() => {
      this.el?.classList.remove('timer-finished');
      this.alarmTimeout = null;
      this.updateSidePanelBadge();
    }, 10000);
  },

  playAlarm() {
    if (this.alarmMuted) return;
    if (typeof AudioEngine !== 'undefined' && typeof AudioEngine.alarm === 'function') {
      AudioEngine.alarm();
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
