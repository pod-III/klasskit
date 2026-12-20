/**
 * SpinSuite Shared Runtime — KlassKit 5-Mode Randomizer Suite
 * Handles 10-theme palette extraction, Web Audio SFX, XSS-safe toasts,
 * cloud data: URL stripping, presets, cross-mode handoff, layout/focus mode,
 * and BroadcastChannel ?player Student View synchronization.
 */
(function (global) {
  'use strict';

  const HANDOFF_KEY = 'kk_spinsuite_handoff';
  const QC_MODE_KEY = 'kk_spinsuite_qc_mode';
  const SHARED_LIBRARY_KEY = 'kk_spinwheel_sets_v1';
  const SHARED_CLOUD_TOOL_KEY = 'spinwheel';
  const LEGACY_LIBRARY_KEYS = [
    'multispin_library_v2',
    'class_spinner_library_v2',
    'weighted_odds_library_v2',
    'elimgrid_library_v2'
  ];
  const LEGACY_KEY_MODE_MAP = {
    multispin_library_v2: 'wheel',
    class_spinner_library_v2: 'pencil',
    weighted_odds_library_v2: 'odd',
    elimgrid_library_v2: 'elim'
  };
  const LEGACY_CLOUD_EXTRA_KEYS = ['elimination_picker_data'];
  const CLOUD_LEGACY_DONE_PREFIX = 'kk_spinwheel_cloud_legacy_done_';
  const MODES = [
    {
      slug: 'wheel',
      label: 'Spin Wheel',
      short: 'Wheel',
      icon: 'dices',
      color: 'pink',
      rotate: 'group-hover:rotate-6',
      desc: 'Spin 1–3 synchronized wheels together or individually for students, prompts, or story builders.',
      libKey: SHARED_LIBRARY_KEY
    },
    {
      slug: 'pencil',
      label: 'Class Spinner',
      short: 'Spinner',
      icon: 'pen-tool',
      color: 'blue',
      rotate: 'group-hover:-rotate-6',
      desc: '5 tactile pointer skins with drag-flick physics, live tick audio, and full spin history.',
      libKey: SHARED_LIBRARY_KEY
    },
    {
      slug: 'odd',
      label: 'Weighted Odds',
      short: 'Odds',
      icon: 'pie-chart',
      color: 'orange',
      rotate: 'group-hover:rotate-6',
      desc: 'Adjust custom slice weights, view live probability %, and balance turns with Fairness Mode.',
      libKey: SHARED_LIBRARY_KEY
    },
    {
      slug: 'elim',
      label: 'Elimination Grid',
      short: 'Elim',
      icon: 'flame',
      color: 'green',
      rotate: 'group-hover:-rotate-6',
      desc: 'Last-standing classroom showdown with Auto-Battle, batch knocks, and instant Undo.',
      libKey: SHARED_LIBRARY_KEY
    }
  ];

  const PRESETS = {
    roster: {
      label: 'Class Roster (12)',
      title: 'Sample Class Roster',
      items: ['Alya', 'Budi', 'Citra', 'Dimas', 'Eka', 'Farah', 'Gilang', 'Hana', 'Ilham', 'Jihan', 'Kevin', 'Lina']
    },
    speaking: {
      label: 'Speaking Prompts (10)',
      title: 'ESL Speaking Prompts',
      items: [
        'Describe your favorite meal',
        'What did you do last weekend?',
        'Name 3 things in your bag',
        'If you could fly anywhere...',
        'Tell a 20-second story',
        'Compare cats and dogs',
        'What is your dream job?',
        'Describe your morning routine',
        'Recommend a movie or book',
        'Ask a classmate 2 questions'
      ]
    },
    verbs: {
      label: 'Action Verbs (12)',
      title: 'Action Verbs Practice',
      items: ['Jump', 'Whisper', 'Write', 'Climb', 'Explore', 'Balance', 'Invent', 'Sketch', 'Celebrate', 'Listen', 'Measure', 'Solve']
    },
    rewards: {
      label: 'Weighted Rewards (6)',
      title: 'Classroom Reward Odds',
      items: [
        { name: '1 Bonus Star', weight: 4 },
        { name: 'Team High-Five', weight: 4 },
        { name: 'Line Leader', weight: 3 },
        { name: 'Pick Next Warmup', weight: 2 },
        { name: 'Choose Class Song', weight: 2 },
        { name: 'Homework Pass', weight: 1 }
      ]
    },
    grammar3: {
      label: 'Grammar Roulette (3-Wheel)',
      title: 'ESL Grammar Roulette',
      wheels: [
        { name: 'Wheel A', label: 'Subject', options: ['I', 'My friend', 'The teacher', 'Our class', 'They', 'A robot'] },
        { name: 'Wheel B', label: 'Time / Tense', options: ['Every morning', 'Yesterday', 'Right now', 'Next Friday', 'Always', 'Last night'] },
        { name: 'Wheel C', label: 'Action', options: ['eat noodles', 'read a comic', 'sing loudly', 'ride a bike', 'draw a dragon', 'bake cookies'] }
      ]
    },
    story3: {
      label: 'Story Builder (3-Wheel)',
      title: 'Story Builder Prompts',
      wheels: [
        { name: 'Wheel A', label: 'Character', options: ['A sleepy wizard', 'A tiny astronaut', 'A clever fox', 'A brave chef', 'A talking backpack', 'A pirate cat'] },
        { name: 'Wheel B', label: 'Setting', options: ['in a treehouse', 'on the moon', 'under the library', 'at a night market', 'inside a clock', 'on a rainy bus'] },
        { name: 'Wheel C', label: 'Twist', options: ['loses their map', 'finds a glowing key', 'swaps voices', 'must bake 100 pies', 'freezes time', 'meets their twin'] }
      ]
    }
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeAttr(str) {
    return escapeHtml(str);
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function formatTime(ts) {
    try {
      return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (_) {
      return '';
    }
  }

  function shuffleArray(arr) {
    const copy = Array.isArray(arr) ? [...arr] : [];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function prefersReducedMotion() {
    try {
      return Boolean(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (_) {
      return false;
    }
  }

  function refreshIcons(root) {
    if (!global.lucide || typeof global.lucide.createIcons !== 'function') return;
    try {
      if (root) global.lucide.createIcons({ root });
      else global.lucide.createIcons();
    } catch (_) {
      try { global.lucide.createIcons(); } catch (__) {}
    }
  }

  // ==================== THEME & LIVE PALETTE ====================
  function parseColorToRgb(colorStr, fallback) {
    const str = String(colorStr || '').trim();
    if (!str) return fallback;
    const rgbMatch = str.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
    if (rgbMatch) {
      return [
        Math.round(Number(rgbMatch[1])),
        Math.round(Number(rgbMatch[2])),
        Math.round(Number(rgbMatch[3]))
      ];
    }
    const hex = str.replace('#', '');
    if (hex.length === 3) {
      return [
        parseInt(hex[0] + hex[0], 16),
        parseInt(hex[1] + hex[1], 16),
        parseInt(hex[2] + hex[2], 16)
      ];
    }
    if (hex.length === 6) {
      return [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16)
      ];
    }
    return fallback;
  }

  function relativeLuminance(rgb) {
    const [r, g, b] = rgb.map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function contrastFg(rgb) {
    return relativeLuminance(rgb) > 0.36 ? '#0f172a' : '#ffffff';
  }

  function mixRgb(a, b, t) {
    return [
      Math.round(a[0] + (b[0] - a[0]) * t),
      Math.round(a[1] + (b[1] - a[1]) * t),
      Math.round(a[2] + (b[2] - a[2]) * t)
    ];
  }

  function rgbCss(rgb) {
    return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
  }

  function getThemePalette() {
    const styles = getComputedStyle(document.documentElement);
    const read = (name, fb) => styles.getPropertyValue(name).trim() || fb;

    const pinkStr = read('--color-pink', '#ff4785');
    const orangeStr = read('--color-orange', '#ff7e33');
    const greenStr = read('--color-green', '#00d063');
    const blueStr = read('--color-blue', '#1ea7fd');
    const surfaceStr = read('--surface-card', '#ffffff');
    const mutedStr = read('--bg-tertiary', '#e2e8f0');
    const borderStr = read('--border-primary', '#1e293b');
    const inkStr = read('--text-primary', '#0f172a');
    const inkMutedStr = read('--text-secondary', '#475569');
    const shadowStr = read('--shadow-color', borderStr);

    const pinkRgb = parseColorToRgb(pinkStr, [255, 71, 133]);
    const orangeRgb = parseColorToRgb(orangeStr, [255, 126, 51]);
    const greenRgb = parseColorToRgb(greenStr, [0, 208, 99]);
    const blueRgb = parseColorToRgb(blueStr, [30, 167, 253]);
    const surfaceRgb = parseColorToRgb(surfaceStr, [255, 255, 255]);
    const mutedRgb = parseColorToRgb(mutedStr, [226, 232, 240]);

    const mixA = mixRgb(pinkRgb, blueRgb, 0.5);
    const mixB = mixRgb(orangeRgb, greenRgb, 0.5);
    const mixC = mixRgb(blueRgb, surfaceRgb, 0.32);
    const mixD = mixRgb(pinkRgb, mutedRgb, 0.25);

    const rawSlots = [pinkRgb, blueRgb, greenRgb, orangeRgb, mixA, mixB, mixC, mixD];
    const slots = rawSlots.map((rgb) => ({
      bg: rgbCss(rgb),
      fg: contrastFg(rgb)
    }));

    return {
      slots,
      colors: slots.map((s) => s.bg),
      pink: rgbCss(pinkRgb),
      orange: rgbCss(orangeRgb),
      green: rgbCss(greenRgb),
      blue: rgbCss(blueRgb),
      onPink: read('--on-pink', contrastFg(pinkRgb)),
      onOrange: read('--on-orange', contrastFg(orangeRgb)),
      onGreen: read('--on-green', contrastFg(greenRgb)),
      onBlue: read('--on-blue', contrastFg(blueRgb)),
      border: borderStr,
      surface: surfaceStr,
      muted: mutedStr,
      ink: inkStr,
      inkMuted: inkMutedStr,
      shadow: shadowStr
    };
  }

  function toggleDarkMode() {
    const currentlyDark = document.documentElement.classList.contains('dark');
    if (global.KlassKitTheme && typeof global.KlassKitTheme.setDark === 'function') {
      global.KlassKitTheme.setDark(!currentlyDark);
    } else {
      const next = !currentlyDark;
      document.documentElement.classList.toggle('dark', next);
      try {
        localStorage.setItem('theme_hub', next ? 'dark' : 'light');
      } catch (_) {}
      try {
        global.dispatchEvent(new CustomEvent('klasskit:theme-change', { detail: { isDark: next } }));
      } catch (_) {}
    }
    refreshIcons();
    return !currentlyDark;
  }

  function onThemeChange(cb) {
    if (typeof cb !== 'function') return;
    global.addEventListener('klasskit:theme-change', cb);
  }

  // ==================== ZERO-CDN WEB AUDIO SFX ====================
  const sfx = (function () {
    let ctx = null;
    let muted = false;

    function ensureCtx() {
      if (muted) return null;
      if (!ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        try {
          ctx = new AudioCtx();
        } catch (_) {
          return null;
        }
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function setMuted(val) {
      muted = Boolean(val);
    }

    function isMuted() {
      return muted;
    }

    function tick(pitch = 1) {
      const ac = ensureCtx();
      if (!ac) return;
      try {
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520 * pitch, now);
        osc.frequency.exponentialRampToValueAtTime(160 * pitch, now + 0.032);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.04);
      } catch (_) {}
    }

    function hover() {
      const ac = ensureCtx();
      if (!ac) return;
      try {
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(340, now);
        gain.gain.setValueAtTime(0.035, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.05);
      } catch (_) {}
    }

    function flip() {
      const ac = ensureCtx();
      if (!ac) return;
      try {
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(680, now + 0.075);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.09);
      } catch (_) {}
    }

    function riffle() {
      const ac = ensureCtx();
      if (!ac) return;
      try {
        const now = ac.currentTime;
        const bufferSize = Math.floor(ac.sampleRate * 0.035);
        const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
        const src = ac.createBufferSource();
        src.buffer = buffer;
        const filter = ac.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1800;
        const gain = ac.createGain();
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(ac.destination);
        src.start(now);
      } catch (_) {}
    }

    function boom() {
      const ac = ensureCtx();
      if (!ac) return;
      try {
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const oscGain = ac.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
        oscGain.gain.setValueAtTime(0.16, now);
        oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(oscGain);
        oscGain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.25);
        riffle();
      } catch (_) {}
    }

    function undo() {
      const ac = ensureCtx();
      if (!ac) return;
      try {
        const now = ac.currentTime;
        [520, 390].forEach((freq, idx) => {
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + idx * 0.06);
          gain.gain.setValueAtTime(0.08, now + idx * 0.06);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.07);
          osc.connect(gain);
          gain.connect(ac.destination);
          osc.start(now + idx * 0.06);
          osc.stop(now + idx * 0.06 + 0.08);
        });
      } catch (_) {}
    }

    function win() {
      const ac = ensureCtx();
      if (!ac) return;
      try {
        const now = ac.currentTime + 0.02;
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, idx) => {
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + idx * 0.08);
          gain.gain.setValueAtTime(0.14, now + idx * 0.08);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.35);
          osc.connect(gain);
          gain.connect(ac.destination);
          osc.start(now + idx * 0.08);
          osc.stop(now + idx * 0.08 + 0.36);
        });
      } catch (_) {}
    }

    return {
      init: ensureCtx,
      setMuted,
      isMuted,
      tick,
      hover,
      flip,
      riffle,
      boom,
      undo,
      win
    };
  })();

  function celebrate(opts = {}) {
    if (prefersReducedMotion() || typeof global.confetti !== 'function') return;
    const pal = getThemePalette();
    try {
      global.confetti({
        particleCount: 110,
        spread: 72,
        origin: { y: 0.6 },
        colors: pal.colors.slice(0, 4),
        ...opts
      });
    } catch (_) {}
  }

  // ==================== XSS-SAFE TOAST ====================
  function toast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'fixed top-4 left-1/2 -translate-x-1/2 z-[300] flex flex-col gap-2 pointer-events-none';
      document.body.appendChild(container);
    }

    const styles = {
      success: 'bg-green text-on-green border-line',
      error: 'bg-pink text-on-pink border-line',
      warning: 'bg-orange text-on-orange border-line',
      info: 'bg-blue text-on-blue border-line'
    };
    const icons = {
      success: 'check-circle',
      error: 'x-circle',
      warning: 'alert-triangle',
      info: 'info'
    };

    const el = document.createElement('div');
    el.className = `${styles[type] || styles.info} px-4 py-2.5 rounded-xl border-2 shadow-hard-sm font-heading font-bold text-sm flex items-center gap-2 pointer-events-auto transition-all duration-200 -translate-y-4 opacity-0`;

    const iconEl = document.createElement('i');
    iconEl.setAttribute('data-lucide', icons[type] || icons.info);
    iconEl.className = 'w-4 h-4 shrink-0';

    const spanEl = document.createElement('span');
    spanEl.textContent = String(message || '');

    el.appendChild(iconEl);
    el.appendChild(spanEl);
    container.appendChild(el);
    refreshIcons(el);

    requestAnimationFrame(() => {
      el.classList.remove('-translate-y-4', 'opacity-0');
    });

    setTimeout(() => {
      el.classList.add('-translate-y-4', 'opacity-0');
      setTimeout(() => el.remove(), 220);
    }, 2500);
  }

  // ==================== CONFIRM MODAL (MODAL_TOAST_PATTERN) ====================
  function showConfirm(title, message, options = {}) {
    const {
      confirmLabel = 'Yes, Replace',
      cancelLabel = 'Cancel',
      confirmColor = 'pink',
      icon = 'alert-triangle'
    } = options;

    return new Promise((resolve) => {
      let modal = document.getElementById('confirmModal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'confirmModal';
        modal.className = 'hidden fixed inset-0 bg-ink/60 backdrop-blur-md z-[500] items-center justify-center p-4';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'confirmTitle');
        modal.innerHTML = `
          <div class="ss-modal-card w-full max-w-sm rounded-[2rem] border-4 border-line shadow-hard-lg animate-pop-in overflow-hidden">
            <div class="p-6 text-center">
              <div id="confirmIconBox" class="w-16 h-16 rounded-2xl bg-pink/15 flex items-center justify-center border-[3px] border-line mx-auto mb-4">
                <i id="confirmIcon" data-lucide="alert-triangle" class="w-8 h-8 text-pink-ink"></i>
              </div>
              <h3 id="confirmTitle" class="text-xl font-heading font-bold text-ink mb-2">Are you sure?</h3>
              <p id="confirmMessage" class="text-sm font-bold text-ink-muted mb-6">This action will replace your current items.</p>
              <div class="flex gap-3">
                <button type="button" id="confirmBtnYes" class="flex-1 btn-chunky bg-pink text-on-pink py-3 rounded-2xl text-sm">Yes, Replace</button>
                <button type="button" id="confirmBtnNo" class="flex-1 btn-chunky bg-card text-ink py-3 rounded-2xl text-sm">Cancel</button>
              </div>
            </div>
          </div>
        `;
        document.body.appendChild(modal);
      }

      const titleEl = document.getElementById('confirmTitle');
      const msgEl = document.getElementById('confirmMessage');
      const yesBtn = document.getElementById('confirmBtnYes');
      const noBtn = document.getElementById('confirmBtnNo');
      const iconEl = document.getElementById('confirmIcon');
      const iconBox = document.getElementById('confirmIconBox');

      if (titleEl) titleEl.textContent = String(title || 'Are you sure?');
      if (msgEl) msgEl.textContent = String(message || '');
      if (yesBtn) {
        yesBtn.textContent = confirmLabel;
        yesBtn.className = `flex-1 btn-chunky bg-${confirmColor} text-on-${confirmColor} py-3 rounded-2xl text-sm`;
      }
      if (noBtn) noBtn.textContent = cancelLabel;
      if (iconEl) {
        iconEl.setAttribute('data-lucide', icon);
        iconEl.className = `w-8 h-8 text-${confirmColor}-ink`;
      }
      if (iconBox) {
        iconBox.className = `w-16 h-16 rounded-2xl bg-${confirmColor}/15 flex items-center justify-center border-[3px] border-line mx-auto mb-4`;
      }

      modal.classList.remove('hidden');
      modal.classList.add('flex');
      refreshIcons(modal);

      const onKeyDown = (e) => {
        if (e.key === 'Escape') cleanup(false);
      };

      const cleanup = (value) => {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        if (yesBtn) yesBtn.onclick = null;
        if (noBtn) noBtn.onclick = null;
        modal.onclick = null;
        window.removeEventListener('keydown', onKeyDown);
        resolve(value);
      };

      if (yesBtn) yesBtn.onclick = () => cleanup(true);
      if (noBtn) noBtn.onclick = () => cleanup(false);
      modal.onclick = (e) => { if (e.target === modal) cleanup(false); };
      window.addEventListener('keydown', onKeyDown);
    });
  }

  // ==================== CLOUD SANITIZER & MEDIA ====================
  function stripDataUrls(value) {
    if (value === null || value === undefined) return value;
    if (typeof value === 'string') {
      if (value.startsWith('data:') || value.length > 8000) return '';
      return value;
    }
    if (Array.isArray(value)) {
      return value.map(stripDataUrls);
    }
    if (typeof value === 'object') {
      const out = {};
      for (const [k, v] of Object.entries(value)) {
        out[k] = stripDataUrls(v);
      }
      return out;
    }
    return value;
  }

  async function uploadImages(fileList, toolId = 'spinwheel', setId = null) {
    const files = Array.from(fileList || []).filter((f) => f && f.type && f.type.startsWith('image/'));
    if (!files.length) return [];

    const results = [];
    for (const file of files) {
      const label = file.name.replace(/\.[^.]+$/, '').trim() || 'Image';
      let src = '';
      if (global.KlassKitMediaInput && typeof global.KlassKitMediaInput.uploadFile === 'function') {
        try {
          src = await global.KlassKitMediaInput.uploadFile(file, { toolId, setId });
        } catch (err) {
          console.warn('[SpinSuite] MediaInput upload failed, reading locally:', err);
        }
      }
      if (!src) {
        src = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve(e.target?.result || '');
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        });
      }
      if (src) results.push({ text: label, img: src });
    }
    return results;
  }

  async function resolveImages(items, field = 'img') {
    if (typeof global.isSandbox === 'function' && global.isSandbox()) return false;
    if (!Array.isArray(items) || !items.length) return false;
    const pending = [];
    for (const item of items) {
      if (item && typeof item === 'object') {
        const val = item[field];
        if (typeof val === 'string' && (val.includes('klasskit-media') || val.startsWith('kkmedia://')) && !val.startsWith('data:')) {
          pending.push({ item, url: val });
        }
      }
    }
    if (!pending.length) return false;

    let signedUrls = null;
    if (typeof global.resolveMediaUrls === 'function') {
      signedUrls = await global.resolveMediaUrls(pending.map((p) => p.url)).catch(() => null);
    } else if (typeof global.resolveMediaUrl === 'function') {
      signedUrls = await Promise.all(pending.map((p) => global.resolveMediaUrl(p.url).catch(() => p.url)));
    }
    if (!Array.isArray(signedUrls)) return false;

    let changed = false;
    pending.forEach((entry, idx) => {
      const fresh = signedUrls[idx];
      if (fresh && fresh !== entry.url) {
        entry.item[field] = fresh;
        changed = true;
      }
    });
    return changed;
  }

  // ==================== CROSS-MODE HANDOFF & MODE PICKER ====================
  function getModeUrl(targetSlug, query = '') {
    const inPages = location.pathname.includes('/pages/');
    if (targetSlug === 'wheel') {
      return (inPages ? '../index.html' : './index.html') + query;
    }
    return (inPages ? `./${targetSlug}.html` : `./pages/${targetSlug}.html`) + query;
  }

  function sendToMode(targetSlug, items, title = '', fromSlug = '') {
    const cleanItems = (Array.isArray(items) ? items : [])
      .map((item) => {
        if (typeof item === 'string') return { text: item.trim(), img: '', weight: 1 };
        if (item && typeof item === 'object') {
          const text = String(item.text || item.name || '').trim();
          const img = String(item.img || '').trim();
          const weight = Number(item.weight) > 0 ? Number(item.weight) : 1;
          return { text, img, weight };
        }
        return null;
      })
      .filter((item) => item && (item.text || item.img));

    if (!cleanItems.length) {
      toast('Add at least 1 item before sending to another mode.', 'warning');
      return;
    }

    try {
      sessionStorage.setItem(
        HANDOFF_KEY,
        JSON.stringify({
          items: cleanItems,
          title: String(title || '').trim(),
          from: fromSlug,
          ts: Date.now()
        })
      );
    } catch (_) {}

    global.location.href = getModeUrl(targetSlug, '?handoff=1');
  }

  function consumeHandoff() {
    try {
      const params = new URLSearchParams(location.search);
      if (!params.has('handoff')) return null;
      const raw = sessionStorage.getItem(HANDOFF_KEY);
      sessionStorage.removeItem(HANDOFF_KEY);
      if (!raw) return null;
      const pkt = JSON.parse(raw);
      if (!pkt || !Array.isArray(pkt.items) || !pkt.items.length) return null;
      if (Date.now() - Number(pkt.ts || 0) > 60000) return null;
      return pkt;
    } catch (_) {
      return null;
    }
  }

  function normalizeSharedItem(item) {
    if (typeof item === 'string') {
      const text = item.trim();
      return { text, name: text, img: null };
    }
    if (!item || typeof item !== 'object') return null;
    const label = String(item.name ?? item.text ?? '').trim();
    const img = item.img || item.image || item.src || null;
    const out = { ...item, text: label, name: label, img };
    if (item.weight !== undefined && item.weight !== null && item.weight !== '') {
      const w = Number(item.weight);
      if (Number.isFinite(w) && w >= 0) out.weight = w;
    }
    return out;
  }

  function extractItemsFromSet(rec) {
    if (!rec || typeof rec !== 'object') return [];
    let rawList = [];
    if (Array.isArray(rec.items) && rec.items.length > 0) {
      rawList = rec.items;
    } else if (Array.isArray(rec.players) && rec.players.length > 0) {
      rawList = rec.players;
    } else if (Array.isArray(rec.participants) && rec.participants.length > 0) {
      rawList = rec.participants;
    } else if (Array.isArray(rec.wheels) && rec.wheels.length > 0) {
      const firstActive = rec.wheels.find((w) => Array.isArray(w?.options) && w.options.length > 0);
      rawList = firstActive ? firstActive.options : [];
    }
    return rawList.map(normalizeSharedItem).filter((it) => it && (it.name || it.img));
  }

  function getWeightLookup(baseRec) {
    const map = new Map();
    if (!baseRec || typeof baseRec !== 'object') return map;
    const sources = [baseRec.players, baseRec.items];
    for (const list of sources) {
      if (!Array.isArray(list)) continue;
      for (const entry of list) {
        if (!entry || typeof entry !== 'object') continue;
        const key = String(entry.name ?? entry.text ?? '').trim().toLowerCase();
        const w = Number(entry.weight);
        if (key && Number.isFinite(w) && w >= 0 && !map.has(key)) {
          map.set(key, w);
        }
      }
    }
    return map;
  }

  function syncSharedFields(items, title, baseRec = null, sourceMode = null) {
    const weightMap = getWeightLookup(baseRec);
    const normItems = (Array.isArray(items) ? items : [])
      .map(normalizeSharedItem)
      .filter((it) => it && (it.name || it.img))
      .map((it) => {
        if (it.weight !== undefined) return it;
        const w = weightMap.get(String(it.name || it.text || '').trim().toLowerCase());
        return w !== undefined ? { ...it, weight: w } : it;
      });

    const players = normItems.map((it) => {
      const entry = { name: it.name || it.text || '', img: it.img || null };
      if (it.weight !== undefined) entry.weight = it.weight;
      return entry;
    });
    const participants = normItems.map((it) => ({
      name: it.name || it.text || '',
      img: it.img || null
    }));
    const toWheelOpts = (rawList) =>
      (Array.isArray(rawList) ? rawList : [])
        .map(normalizeSharedItem)
        .filter((it) => it && (it.text || it.name || it.img))
        .map((it) => ({ text: it.text || it.name || '', img: it.img || null }));
    const wheelOpts = toWheelOpts(normItems);

    const existingWheels = Array.isArray(baseRec?.wheels) ? baseRec.wheels : [];
    const wheels = [
      {
        name: existingWheels[0]?.name || 'Wheel A',
        label: existingWheels[0]?.label || String(title || 'Options'),
        options: wheelOpts
      },
      existingWheels[1] && typeof existingWheels[1] === 'object'
        ? { ...existingWheels[1], options: toWheelOpts(existingWheels[1].options) }
        : { name: 'Wheel B', label: 'Prompts', options: [] },
      existingWheels[2] && typeof existingWheels[2] === 'object'
        ? { ...existingWheels[2], options: toWheelOpts(existingWheels[2].options) }
        : { name: 'Wheel C', label: 'Bonus', options: [] }
    ];

    return {
      ...(baseRec && typeof baseRec === 'object' ? baseRec : {}),
      title: String(title || baseRec?.title || baseRec?.name || 'Untitled List'),
      name: String(title || baseRec?.title || baseRec?.name || 'Untitled List'),
      items: normItems,
      players,
      participants,
      wheels,
      ...(sourceMode || baseRec?.sourceMode ? { sourceMode: sourceMode || baseRec.sourceMode } : {})
    };
  }

  function normalizeSharedSetRecord(item, fallbackIdPrefix = 'ss') {
    if (!item || typeof item !== 'object') return null;
    const title = String(item.title || item.name || 'Untitled List').trim() || 'Untitled List';
    const ts = item.lastUsed || item.updatedAt || item.updated || item.createdAt || Date.now();
    const items = extractItemsFromSet(item);
    return {
      ...item,
      id: item.id !== undefined && item.id !== null ? item.id : `${fallbackIdPrefix}_${Date.now()}`,
      title,
      name: title,
      items,
      createdAt: item.createdAt || ts,
      updatedAt: item.updatedAt || ts,
      lastUsed: item.lastUsed || ts,
      usageCount: item.usageCount || 0
    };
  }

  function getSharedSetMeta(rec) {
    const items = extractItemsFromSet(rec);
    const activeWheels = Array.isArray(rec?.wheels)
      ? rec.wheels.filter((w) => Array.isArray(w?.options) && w.options.length > 0).length
      : 0;
    if (rec?.sourceMode === 'wheel' && activeWheels > 1) {
      return `${activeWheels} wheels · ${items.length} item${items.length === 1 ? '' : 's'}`;
    }
    return `${items.length} item${items.length === 1 ? '' : 's'}`;
  }

  function parseLegacyRawList(raw) {
    if (!raw) return [];
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (Array.isArray(parsed)) return parsed;
      if (parsed && Array.isArray(parsed.sets)) return parsed.sets;
    } catch (_) {}
    return [];
  }

  async function readLegacyElimGridIDB() {
    if (typeof indexedDB === 'undefined') return [];
    try {
      if (typeof indexedDB.databases === 'function') {
        const dbs = await indexedDB.databases();
        if (!Array.isArray(dbs) || !dbs.some((d) => d && d.name === 'ElimGridDB_v3')) {
          return [];
        }
      }
    } catch (_) {}
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open('ElimGridDB_v3');
        req.onupgradeneeded = (event) => {
          // Avoid creating an empty DB if ElimGridDB_v3 did not exist.
          try { event.target.transaction.abort(); } catch (_) {}
        };
        req.onsuccess = (event) => {
          const db = event.target.result;
          if (!db.objectStoreNames.contains('sets')) {
            db.close();
            resolve([]);
            return;
          }
          const tx = db.transaction('sets', 'readonly');
          const getAll = tx.objectStore('sets').getAll();
          getAll.onsuccess = () => {
            const res = getAll.result || [];
            db.close();
            resolve(res);
          };
          getAll.onerror = () => {
            db.close();
            resolve([]);
          };
        };
        req.onerror = () => resolve([]);
      } catch (_) {
        resolve([]);
      }
    });
  }

  function parseTsMs(val, fallback = 0) {
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string' && val.trim()) {
      const n = Number(val);
      if (Number.isFinite(n)) return n;
      const d = Date.parse(val);
      if (Number.isFinite(d)) return d;
    }
    return fallback;
  }

  function mergeDeletedMap(target, incoming) {
    if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return target;
    for (const [k, v] of Object.entries(incoming)) {
      const ts = parseTsMs(v, 0);
      if (ts > 0) target[String(k)] = Math.max(target[String(k)] || 0, ts);
    }
    return target;
  }

  function hydrateLegacyToolSetRow(row, sourceMode) {
    if (!row || typeof row !== 'object') return null;
    const body = row.data && typeof row.data === 'object' && !Array.isArray(row.data) ? row.data : {};
    const nowMs = Date.now();
    const createdAt = parseTsMs(row.created_at, nowMs);
    const updated = parseTsMs(row.updated_at, createdAt);
    const lastUsed = parseTsMs(row.last_used, updated);
    const title = String(row.title || body.title || body.name || 'Untitled List').trim() || 'Untitled List';
    return normalizeSharedSetRecord({
      ...body,
      id: row.client_id,
      title,
      name: title,
      sourceMode: body.sourceMode || sourceMode || undefined,
      createdAt,
      updated,
      updatedAt: updated,
      lastUsed,
      usageCount: Math.max(0, Math.floor(Number(row.usage_count) || 0))
    }, `legacy-ts-${sourceMode || 'ss'}`);
  }

  function upsertNewerCandidate(byId, norm, deletedMap) {
    if (!norm || typeof norm !== 'object') return;
    const sid = String(norm.id);
    const recUpdated = parseTsMs(norm.updated || norm.updatedAt || norm.lastUsed || norm.createdAt, 0);
    if ((deletedMap[sid] || 0) >= recUpdated && deletedMap[sid] > 0) return;
    const prev = byId.get(sid);
    if (!prev) {
      byId.set(sid, norm);
      return;
    }
    const prevUpdated = parseTsMs(prev.updated || prev.updatedAt || prev.lastUsed || prev.createdAt, 0);
    if (recUpdated > prevUpdated) {
      byId.set(sid, norm);
    }
  }

  async function migrateLegacySets({ currentSets = [], deletedIds = {}, extraSets = [], activeIdHint = null } = {}) {
    const deleted = mergeDeletedMap({}, deletedIds);
    const existingIds = new Set((currentSets || []).map((s) => String(s.id)));
    const byId = new Map();

    const addCandidate = (item, fallbackPrefix, sourceMode) => {
      if (!item || typeof item !== 'object') return;
      const norm = normalizeSharedSetRecord(
        sourceMode && !item.sourceMode ? { ...item, sourceMode } : item,
        fallbackPrefix
      );
      if (!norm) return;
      const sid = String(norm.id);
      if (existingIds.has(sid)) return;
      upsertNewerCandidate(byId, norm, deleted);
    };

    for (const key of LEGACY_LIBRARY_KEYS) {
      let raw = null;
      try { raw = localStorage.getItem(key); } catch (_) {}
      const parsed = raw ? (() => { try { return JSON.parse(raw); } catch (_) { return null; } })() : null;
      if (parsed && !Array.isArray(parsed) && parsed.deletedIds) mergeDeletedMap(deleted, parsed.deletedIds);
      const list = parseLegacyRawList(parsed);
      const mode = LEGACY_KEY_MODE_MAP[key] || null;
      list.forEach((item, idx) => addCandidate(item, `legacy-${mode || 'ss'}-${idx}`, mode));
    }

    const idbItems = await readLegacyElimGridIDB();
    idbItems.forEach((item, i) => {
      if (!item || typeof item !== 'object') return;
      addCandidate({ ...item, id: `legacy-eg-idb-${item.id ?? i}`, name: item.name || 'Legacy Set' }, 'legacy-eg-idb', 'elim');
    });

    if (typeof global.loadProgress === 'function') {
      try {
        const allKeys = [...LEGACY_LIBRARY_KEYS, ...LEGACY_CLOUD_EXTRA_KEYS];
        const cloudResults = await Promise.all(allKeys.map((key) => global.loadProgress(key).catch(() => null)));
        cloudResults.forEach((cloudRaw, kIdx) => {
          const key = allKeys[kIdx];
          if (cloudRaw && !Array.isArray(cloudRaw) && cloudRaw.deletedIds) {
            mergeDeletedMap(deleted, cloudRaw.deletedIds);
          }
          const mode = LEGACY_KEY_MODE_MAP[key] || (key === 'elimination_picker_data' ? 'elim' : null);
          const list = parseLegacyRawList(cloudRaw);
          list.forEach((item, idx) => {
            const candidate = key === 'elimination_picker_data' && item && typeof item === 'object'
              ? { ...item, id: `legacy-eg-cloud-${item.id ?? idx}`, name: item.name || 'Cloud Set' }
              : item;
            addCandidate(candidate, `legacy-cloud-${mode || 'ss'}-${idx}`, mode);
          });
        });
      } catch (_) {}
    }

    if (Array.isArray(extraSets)) {
      extraSets.forEach((entry, idx) => {
        if (!entry || typeof entry !== 'object') return;
        addCandidate(entry, `legacy-extra-${idx}`, entry.sourceMode || null);
      });
    }

    const importedSets = Array.from(byId.values());

    let activeId = null;
    if (activeIdHint && activeIdHint !== 'null' && activeIdHint !== 'undefined') {
      const pool = [...(currentSets || []), ...importedSets];
      const match = pool.find((s) => String(s.id) === String(activeIdHint));
      if (match) activeId = match.id;
    }

    return { sets: importedSets, activeId, deletedIds: deleted };
  }

  async function loadSharedCloudLibrary({ sessionKey, fallbackPrefix = 'ss', onSession } = {}) {
    let libRaw = null;
    let sessRaw = null;
    if (typeof global.loadProgress === 'function') {
      try {
        [libRaw, sessRaw] = await Promise.all([
          global.loadProgress(SHARED_LIBRARY_KEY),
          sessionKey ? global.loadProgress(sessionKey) : Promise.resolve(null)
        ]);
      } catch (_) {}
    }

    if (sessRaw && typeof onSession === 'function') {
      onSession(sessRaw);
    }

    const deletedIds = mergeDeletedMap(
      {},
      libRaw && !Array.isArray(libRaw) ? libRaw.deletedIds : null
    );
    const byId = new Map();
    const rawList = parseLegacyRawList(libRaw);
    rawList.forEach((item, idx) => {
      const norm = normalizeSharedSetRecord(item, `cloud-${fallbackPrefix}-${idx}`);
      upsertNewerCandidate(byId, norm, deletedIds);
    });

    // One-time per-user migration from legacy cloud progress & tool_sets rows
    try {
      const user = typeof global.getCloudUser === 'function' ? await global.getCloudUser() : null;
      const sandbox = typeof global.isSandbox === 'function' ? global.isSandbox() : !user;
      const client = typeof global.db !== 'undefined' && global.db && typeof global.db.from === 'function' ? global.db : null;
      if (user && !sandbox && !user.is_sandbox && user.id) {
        const doneKey = `${CLOUD_LEGACY_DONE_PREFIX}${user.id}`;
        let alreadyDone = false;
        try { alreadyDone = localStorage.getItem(doneKey) === '1'; } catch (_) {}
        if (!alreadyDone) {
          let allOk = true;
          if (typeof global.loadProgress === 'function') {
            const allKeys = [...LEGACY_LIBRARY_KEYS, ...LEGACY_CLOUD_EXTRA_KEYS];
            const progResults = await Promise.all(
              allKeys.map((k) =>
                global.loadProgress(k).catch(() => {
                  allOk = false;
                  return null;
                })
              )
            );
            progResults.forEach((raw, kIdx) => {
              const key = allKeys[kIdx];
              if (raw && !Array.isArray(raw) && raw.deletedIds) {
                mergeDeletedMap(deletedIds, raw.deletedIds);
              }
              const mode = LEGACY_KEY_MODE_MAP[key] || (key === 'elimination_picker_data' ? 'elim' : null);
              parseLegacyRawList(raw).forEach((item, idx) => {
                const candidate = key === 'elimination_picker_data' && item && typeof item === 'object'
                  ? { ...item, id: `legacy-eg-cloud-${item.id ?? idx}`, name: item.name || 'Cloud Set' }
                  : item;
                const norm = normalizeSharedSetRecord(
                  mode && candidate && !candidate.sourceMode ? { ...candidate, sourceMode: mode } : candidate,
                  `legacy-cloud-${mode || fallbackPrefix}-${idx}`
                );
                upsertNewerCandidate(byId, norm, deletedIds);
              });
            });
          }

          if (client) {
            const { data: legacyRows, error } = await client
              .from('tool_sets')
              .select('tool_key, client_id, title, summary, data, usage_count, last_used, created_at, updated_at')
              .eq('user_id', user.id)
              .in('tool_key', LEGACY_LIBRARY_KEYS);
            if (error) {
              allOk = false;
              console.warn('[SpinSuite] Legacy tool_sets migration deferred:', error);
            } else if (Array.isArray(legacyRows)) {
              legacyRows.forEach((row) => {
                const mode = LEGACY_KEY_MODE_MAP[row.tool_key] || null;
                const norm = hydrateLegacyToolSetRow(row, mode);
                upsertNewerCandidate(byId, norm, deletedIds);
              });
            }
          } else {
            allOk = false;
          }

          if (allOk) {
            try { localStorage.setItem(doneKey, '1'); } catch (_) {}
          }
        }
      }
    } catch (err) {
      console.warn('[SpinSuite] Legacy cloud library migration skipped:', err);
    }

    // Never fall back to libRaw.meta from another mode when sessRaw explicitly tracks activeId.
    const meta = sessRaw && Object.prototype.hasOwnProperty.call(sessRaw, 'activeId')
      ? { id: sessRaw.activeId }
      : null;

    return {
      sets: Array.from(byId.values()),
      meta,
      deletedIds,
      sessRaw
    };
  }

  async function saveSharedCloudWorkspace(sessionKey, ws, { id, title, unsaved, deletedIds, sets, useToolSetsTable } = {}, sessionExtra = {}) {
    if (typeof global.saveProgress !== 'function') return;
    const libPayload = {
      meta: { id: id ?? null, title, unsaved: !!unsaved, updated: Date.now() },
      deletedIds: deletedIds || {}
    };
    if (!useToolSetsTable) {
      libPayload.sets = stripDataUrls(
        (sets || []).map((s) => normalizeSharedSetRecord(s)).filter(Boolean)
      );
    }
    const safeWs = stripDataUrls(ws || {});
    await Promise.all([
      global.saveProgress(SHARED_LIBRARY_KEY, libPayload),
      global.saveProgress(sessionKey, {
        data: safeWs,
        activeId: id ?? null,
        ...sessionExtra,
        updatedAt: Date.now()
      })
    ]);
  }

  function countSavedSets(libKey) {
    try {
      const raw = localStorage.getItem(libKey || SHARED_LIBRARY_KEY);
      if (!raw) return 0;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.length;
      if (parsed && Array.isArray(parsed.sets)) return parsed.sets.length;
    } catch (_) {}
    return 0;
  }

  function openModePicker() {
    const picker = document.getElementById('ss-mode-picker');
    if (!picker) return;
    picker.querySelectorAll('[data-mode-count]').forEach((el) => {
      const key = el.getAttribute('data-mode-count');
      el.textContent = `${countSavedSets(key)} saved`;
    });
    picker.classList.remove('hidden');
    requestAnimationFrame(() => picker.classList.add('active'));
  }

  function closeModePicker() {
    const picker = document.getElementById('ss-mode-picker');
    if (!picker || picker.classList.contains('hidden')) return;
    picker.classList.remove('active');
    setTimeout(() => picker.classList.add('hidden'), 200);
  }

  function mountModeBar(containerSelector, activeSlug, getPayload) {
    const host = typeof containerSelector === 'string'
      ? document.querySelector(containerSelector)
      : containerSelector;
    if (!host) return;

    const sendMenuHtml = MODES.filter((m) => m.slug !== activeSlug)
      .map(
        (m) => `
        <button type="button" data-send-mode="${m.slug}"
          class="w-full px-3 py-2 text-left text-xs font-heading font-bold rounded-lg hover:bg-surface-muted flex items-center gap-2 text-ink transition-colors">
          <i data-lucide="${m.icon}" class="w-3.5 h-3.5 text-${m.color}-ink"></i>
          <span>${escapeHtml(m.label)}</span>
        </button>`
      )
      .join('');

    host.innerHTML = `
      <div class="inline-flex items-center gap-2">
        <button type="button" id="btn-modes" title="Switch Randomizer Mode"
          class="btn-chunky bg-card text-ink rounded-xl px-3 py-1.5 text-xs flex items-center gap-1.5">
          <i data-lucide="layout-grid" class="w-4 h-4 text-blue-ink"></i>
          <span>Modes</span>
        </button>

        <div id="ss-send-wrap" class="relative">
          <button type="button" id="ss-send-menu-btn"
            class="btn-chunky bg-card text-ink rounded-xl px-3 py-1.5 text-xs flex items-center gap-1.5"
            title="Send current list to another mode">
            <i data-lucide="send" class="w-3.5 h-3.5 text-orange-ink"></i>
            <span class="hidden sm:inline">Send List</span>
          </button>
          <div id="ss-send-menu" class="hidden absolute right-0 top-full mt-2 w-48 ss-card p-1.5 z-[120]">
            <p class="px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-ink-muted">Send List To</p>
            ${sendMenuHtml}
          </div>
        </div>
      </div>
    `;

    // Mount Card-Match / Reveal-Picture-Game Style Mode Picker Overlay
    let picker = document.getElementById('ss-mode-picker');
    if (!picker) {
      picker = document.createElement('div');
      picker.id = 'ss-mode-picker';
      picker.className = 'ss-mode-picker hidden';
      picker.setAttribute('role', 'dialog');
      picker.setAttribute('aria-modal', 'true');
      picker.setAttribute('aria-label', 'Choose Randomizer Mode');
      document.body.appendChild(picker);
    }

    const cardsHtml = MODES.map((m) => {
      const isCurrent = m.slug === activeSlug;
      return `
        <button type="button" data-mode-card="${m.slug}"
          class="ss-mode-card group w-full p-5 sm:p-6 text-left relative">
          <div class="flex items-start gap-4 sm:gap-5">
            <div class="w-14 h-14 sm:w-16 sm:h-16 bg-${m.color} text-on-${m.color} border-3 border-line rounded-2xl flex items-center justify-center shadow-hard-sm ${m.rotate} transition-transform shrink-0">
              <i data-lucide="${m.icon}" class="w-7 h-7 sm:w-8 sm:h-8"></i>
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2 mb-1">
                <h3 class="font-heading text-xl sm:text-2xl font-bold text-ink uppercase">${escapeHtml(m.label)}</h3>
                ${isCurrent ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-heading font-bold uppercase bg-${m.color} text-on-${m.color} border border-line">Active</span>` : ''}
                <span data-mode-count="${m.libKey}" class="ml-auto text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-surface-muted text-ink-muted border border-line-muted">0 saved</span>
              </div>
              <p class="text-xs sm:text-sm font-bold text-ink-muted leading-relaxed">${escapeHtml(m.desc)}</p>
            </div>
          </div>
        </button>`;
    }).join('');

    picker.innerHTML = `
      <div class="w-full max-w-5xl mx-auto my-auto py-3">
        <div class="flex justify-end mb-2">
          <button type="button" id="ss-mode-picker-close" class="btn-chunky bg-card text-ink px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5">
            <i data-lucide="arrow-left" class="w-4 h-4"></i>
            <span>Back to Stage</span>
          </button>
        </div>

        <div class="text-center mb-5 sm:mb-7">
          <div class="inline-flex items-center gap-2 bg-blue/15 text-blue-ink px-3 py-1 rounded-full border-2 border-blue/30 mb-3">
            <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
            <span class="text-[10px] font-black uppercase tracking-[0.2em]">Instant Classroom Tool</span>
          </div>
          <h2 class="font-heading text-3xl sm:text-4xl lg:text-5xl font-bold text-ink mb-2 uppercase tracking-tight leading-[1.1]">
            Choose Your <span class="text-blue-ink">Randomizer Mode</span>
          </h2>
          <p class="font-body text-sm sm:text-base font-bold text-ink-muted max-w-2xl mx-auto leading-relaxed mb-4 px-2">
            Pick a randomizer style to jump straight in, or use Send List to carry your active roster across modes.
          </p>
          <div class="flex items-center justify-center gap-2">
            <div class="h-1.5 w-8 bg-pink rounded-full"></div>
            <div class="h-1.5 w-8 bg-blue rounded-full"></div>
            <div class="h-1.5 w-8 bg-orange rounded-full"></div>
            <div class="h-1.5 w-8 bg-green rounded-full"></div>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          ${cardsHtml}
        </div>
      </div>
    `;

    host.querySelector('#btn-modes')?.addEventListener('click', openModePicker);
    picker.querySelector('#ss-mode-picker-close')?.addEventListener('click', closeModePicker);

    picker.querySelectorAll('[data-mode-card]').forEach((cardBtn) => {
      cardBtn.addEventListener('click', () => {
        const slug = cardBtn.getAttribute('data-mode-card');
        if (slug === activeSlug) {
          closeModePicker();
        } else {
          global.location.href = getModeUrl(slug);
        }
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !picker.classList.contains('hidden')) {
        closeModePicker();
      }
    });

    const sendBtn = host.querySelector('#ss-send-menu-btn');
    const menu = host.querySelector('#ss-send-menu');
    if (sendBtn && menu) {
      sendBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        menu.classList.toggle('hidden');
      });
      document.addEventListener('click', (e) => {
        if (!menu.contains(e.target) && e.target !== sendBtn) {
          menu.classList.add('hidden');
        }
      });
      menu.querySelectorAll('[data-send-mode]').forEach((itemBtn) => {
        itemBtn.addEventListener('click', () => {
          menu.classList.add('hidden');
          const slug = itemBtn.getAttribute('data-send-mode');
          const payload = typeof getPayload === 'function' ? getPayload() : { items: [], title: '' };
          sendToMode(slug, payload?.items || [], payload?.title || '', activeSlug);
        });
      });
    }

    refreshIcons(host);
    refreshIcons(picker);
  }

  // ==================== LAYOUT, PANELS & FOCUS MODE ====================
  function initLayout(options = {}) {
    const onLayoutChange = typeof options.onLayoutChange === 'function' ? options.onLayoutChange : () => {};
    let leftOpen = global.innerWidth >= 768;
    let rightOpen = global.innerWidth >= 1024;
    let focusMode = false;

    const controls = document.getElementById('controls');
    const configPanel = document.getElementById('config-panel');
    const leftIcon = document.getElementById('left-toggle-icon');
    const rightIcon = document.getElementById('right-toggle-icon');
    const focusToggleBtn = document.getElementById('focus-toggle-btn');
    const focusExitBtn = document.getElementById('focus-exit-btn');

    let backdrop = document.getElementById('ss-mobile-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'ss-mobile-backdrop';
      backdrop.className = 'ss-backdrop';
      document.body.appendChild(backdrop);
    }

    function syncBackdrop() {
      const isMobile = global.innerWidth < 768;
      const anyMobileOpen = isMobile && (leftOpen || rightOpen);
      backdrop.classList.toggle('open', anyMobileOpen);
    }

    function applyPanelClasses() {
      const isMobile = global.innerWidth < 768;
      if (controls) {
        if (isMobile) {
          controls.classList.remove('collapsed');
          controls.classList.toggle('mobile-open', leftOpen);
        } else {
          controls.classList.remove('mobile-open');
          controls.classList.toggle('collapsed', !leftOpen);
        }
      }
      if (configPanel) {
        if (isMobile) {
          configPanel.classList.remove('collapsed');
          configPanel.classList.toggle('mobile-open', rightOpen);
        } else {
          configPanel.classList.remove('mobile-open');
          configPanel.classList.toggle('collapsed', !rightOpen);
        }
      }
      if (leftIcon) {
        leftIcon.setAttribute('data-lucide', leftOpen ? 'panel-left-close' : 'panel-left-open');
      }
      if (rightIcon) {
        rightIcon.setAttribute('data-lucide', rightOpen ? 'panel-right-close' : 'panel-right-open');
      }
      syncBackdrop();
      refreshIcons();
    }

    function toggleLeftPanel(force) {
      const next = typeof force === 'boolean' ? force : !leftOpen;
      leftOpen = next;
      if (global.innerWidth < 768 && leftOpen) rightOpen = false;
      applyPanelClasses();
      setTimeout(onLayoutChange, 300);
    }

    function toggleRightPanel(force) {
      const next = typeof force === 'boolean' ? force : !rightOpen;
      rightOpen = next;
      if (global.innerWidth < 768 && rightOpen) leftOpen = false;
      applyPanelClasses();
      setTimeout(onLayoutChange, 300);
    }

    function toggleFocusMode(force) {
      focusMode = typeof force === 'boolean' ? force : !focusMode;
      document.body.classList.toggle('ss-focus-mode', focusMode);
      if (focusToggleBtn) {
        focusToggleBtn.setAttribute('aria-pressed', focusMode ? 'true' : 'false');
      }
      setTimeout(onLayoutChange, 300);
    }

    backdrop.addEventListener('click', () => {
      leftOpen = false;
      rightOpen = false;
      applyPanelClasses();
    });

    if (focusToggleBtn) {
      focusToggleBtn.addEventListener('click', () => toggleFocusMode());
    }
    if (focusExitBtn) {
      focusExitBtn.addEventListener('click', () => toggleFocusMode(false));
    }

    let resizeTimer = null;
    global.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        applyPanelClasses();
        onLayoutChange();
      }, 120);
    });

    applyPanelClasses();

    // Expose globals for inline onclick attributes if any remain
    global.toggleLeftPanel = toggleLeftPanel;
    global.toggleRightPanel = toggleRightPanel;
    global.togglePanel = toggleLeftPanel;
    global.toggleFocusMode = toggleFocusMode;

    return {
      toggleLeftPanel,
      toggleRightPanel,
      toggleFocusMode,
      isFocusMode: () => focusMode
    };
  }

  // ==================== BROADCAST CHANNEL (?player=1) ====================
  function createStudentSync(channelName, { title = 'Classroom Randomizer', getState, onState, onAction } = {}) {
    const IS_PLAYER = new URLSearchParams(global.location.search).has('player');
    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(channelName) : null;

    let throttleTimer = null;
    let lastBroadcastAt = 0;
    let retryTimer = null;
    let loadingOverlay = null;

    function buildSafeState() {
      return typeof getState === 'function' ? getState() : {};
    }

    function broadcastState(options = {}) {
      if (!bc || IS_PLAYER) return;
      const minInterval = options.immediate ? 0 : 16;
      const now = performance.now();

      if (throttleTimer) clearTimeout(throttleTimer);

      const dispatch = () => {
        lastBroadcastAt = performance.now();
        try {
          bc.postMessage({ type: 'state-update', state: buildSafeState() });
        } catch (_) {}
      };

      const elapsed = now - lastBroadcastAt;
      if (elapsed >= minInterval) {
        dispatch();
      } else {
        throttleTimer = setTimeout(dispatch, minInterval - elapsed);
      }
    }

    function broadcastAction(action) {
      if (!bc || IS_PLAYER) return;
      try {
        bc.postMessage({ type: 'action', action });
      } catch (_) {}
    }

    function openPlayerWindow() {
      if (global.KlassKitStudentView) {
        global.KlassKitStudentView.broadcast({
          appId: channelName,
          appTitle: title,
          url: global.location.href
        });
        return;
      }
      const url = global.location.pathname + '?player=1';
      global.open(
        url,
        `${channelName}-student`,
        'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no'
      );
    }

    function init() {
      const openBtn = document.getElementById('btn-open-player');
      if (openBtn) {
        openBtn.addEventListener('click', openPlayerWindow);
      }

      if (IS_PLAYER) {
        document.documentElement.classList.add('player-mode');
        document.title = `Student View — ${title}`;

        loadingOverlay = document.createElement('div');
        loadingOverlay.id = 'player-loading';
        loadingOverlay.className = 'ss-player-loading';
        loadingOverlay.innerHTML = `
          <div class="w-12 h-12 rounded-2xl bg-blue text-on-blue border-3 border-line shadow-hard flex items-center justify-center animate-bounce">
            <i data-lucide="monitor" class="w-6 h-6"></i>
          </div>
          <p class="font-heading font-bold text-xl text-ink">Connecting to Teacher Window...</p>
          <p class="text-xs font-bold text-ink-muted">Keep the teacher tab open in the same browser.</p>
        `;
        document.body.appendChild(loadingOverlay);
        refreshIcons(loadingOverlay);

        if (bc) {
          bc.onmessage = (evt) => {
            const msg = evt?.data;
            if (!msg || typeof msg !== 'object') return;
            if (msg.type === 'state-update') {
              if (retryTimer) {
                clearInterval(retryTimer);
                retryTimer = null;
              }
              if (loadingOverlay) {
                loadingOverlay.remove();
                loadingOverlay = null;
              }
              if (typeof onState === 'function') onState(msg.state);
            } else if (msg.type === 'action') {
              if (typeof onAction === 'function') onAction(msg.action);
            }
          };

          const ping = () => {
            try { bc.postMessage({ type: 'player-ready' }); } catch (_) {}
          };
          ping();
          retryTimer = setInterval(ping, 1500);
        }
      } else if (bc) {
        bc.onmessage = (evt) => {
          if (evt?.data?.type === 'player-ready') {
            broadcastState({ immediate: true });
          }
        };
      }
    }

    return {
      isPlayer: IS_PLAYER,
      init,
      broadcastState,
      broadcastAction,
      openPlayerWindow
    };
  }

  // ==================== QUICK / CUSTOM DUAL-MODE UX ====================
  function getQcModeKey(modeId) {
    if (modeId) return `${QC_MODE_KEY}_${modeId}`;
    const p = window.location.pathname || '';
    if (p.includes('pencil.html')) return `${QC_MODE_KEY}_pencil`;
    if (p.includes('odd.html')) return `${QC_MODE_KEY}_odd`;
    if (p.includes('elim.html')) return `${QC_MODE_KEY}_elim`;
    return `${QC_MODE_KEY}_wheel`;
  }

  function initQuickCustom(options = {}) {
    const {
      modeId = '',
      ctaLabel = 'SPIN',
      ctaIcon = 'dices',
      ctaColor = 'pink',
      placeholder = 'One item per line...',
      presetKey = 'roster',
      hideDefaultSample = false,
      extraControlsHtml = '',
      onMountQuickControls = () => {},
      getHideWinner = null,
      setHideWinner = null,
      getHiddenCount = null,
      onRestoreHidden = null,
      onOpenLibrary = null,
      getText = () => '',
      applyText = () => {},
      onCta = () => {},
      onModeChange = () => {}
    } = options;

    const storageKey = getQcModeKey(modeId);

    const pillHost = document.getElementById('qc-pill-slot');
    if (pillHost) {
      pillHost.innerHTML = `
        <div id="ss-qc-pill" class="ss-qc-pill" role="group" aria-label="Editor Mode">
          <button type="button" id="btn-qc-quick" class="ss-qc-btn active">Quick</button>
          <button type="button" id="btn-qc-custom" class="ss-qc-btn">Custom</button>
        </div>
      `;
    }

    const stageWorkspace = document.getElementById('stage-workspace');
    let dock = document.getElementById('ss-quick-dock');
    if (stageWorkspace && !dock) {
      dock = document.createElement('div');
      dock.id = 'ss-quick-dock';
      dock.className = 'w-full md:w-96 lg:w-[26rem] shrink-0 ss-card p-5 flex-col gap-3 max-h-[46vh] md:h-[min(580px,calc(100vh-105px))] md:max-h-[calc(100vh-100px)] z-20';
      dock.innerHTML = `
        <div class="flex items-center justify-between gap-2 shrink-0 flex-wrap">
          <span class="text-sm font-heading font-bold uppercase tracking-wider text-ink">Quick List</span>
          <div class="flex items-center gap-1.5 flex-wrap">
            ${getHideWinner ? '<button type="button" id="btn-quick-hide-winner" class="ss-seg-btn px-2 py-1 text-[11px] flex items-center gap-1" title="Auto-hide picked winner"><i data-lucide="eye-off" class="w-3.5 h-3.5"></i><span>Hide</span></button>' : ''}
            ${onRestoreHidden ? '<button type="button" id="btn-quick-restore" class="hidden ss-seg-btn px-2 py-1 text-[11px] flex items-center gap-1" title="Restore hidden items"><i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i><span id="quick-restore-label">Restore</span></button>' : ''}
            <button type="button" id="btn-quick-sets" class="ss-seg-btn px-2 py-1 text-[11px] flex items-center gap-1" title="Open My Library">
              <i data-lucide="folder-open" class="w-3.5 h-3.5"></i><span>Sets</span>
            </button>
            ${hideDefaultSample ? '' : '<button type="button" id="btn-quick-sample" class="ss-seg-btn px-2.5 py-1 text-[11px]">Example</button>'}
          </div>
        </div>
        ${extraControlsHtml ? `<div id="ss-quick-extra" class="shrink-0 space-y-2">${extraControlsHtml}</div>` : ''}
        <textarea id="ss-quick-textarea" rows="10"
          class="ss-textarea w-full p-3.5 text-sm sm:text-base font-bold resize-none flex-1 min-h-[140px] custom-scrollbar"
          placeholder="${escapeAttr(placeholder)}"></textarea>
        <button type="button" id="ss-quick-cta"
          class="btn-chunky w-full bg-${ctaColor} text-on-${ctaColor} py-4 rounded-2xl text-base tracking-widest flex items-center justify-center gap-2 shrink-0">
          <i data-lucide="${ctaIcon}" class="w-5 h-5"></i>
          <span>${escapeHtml(ctaLabel)}</span>
        </button>
      `;
      stageWorkspace.append(dock);

      refreshIcons(stageWorkspace);
      const extraEl = dock.querySelector('#ss-quick-extra');
      if (extraEl) onMountQuickControls(extraEl);
    }

    const ta = document.getElementById('ss-quick-textarea');
    const quickBtn = document.getElementById('btn-qc-quick');
    const customBtn = document.getElementById('btn-qc-custom');
    const sampleBtn = document.getElementById('btn-quick-sample');
    const setsBtn = document.getElementById('btn-quick-sets');
    const hideWinnerBtn = document.getElementById('btn-quick-hide-winner');
    const restoreBtn = document.getElementById('btn-quick-restore');
    const restoreLabel = document.getElementById('quick-restore-label');
    const ctaBtn = document.getElementById('ss-quick-cta');

    function syncQuickStatus() {
      if (hideWinnerBtn && typeof getHideWinner === 'function') {
        hideWinnerBtn.classList.toggle('active', Boolean(getHideWinner()));
      }
      if (restoreBtn && typeof getHiddenCount === 'function') {
        const hiddenCount = Number(getHiddenCount()) || 0;
        restoreBtn.classList.toggle('hidden', hiddenCount <= 0);
        if (restoreLabel) restoreLabel.textContent = hiddenCount > 0 ? `Restore (${hiddenCount})` : 'Restore';
      }
    }

    hideWinnerBtn?.addEventListener('click', () => {
      if (typeof getHideWinner === 'function' && typeof setHideWinner === 'function') {
        setHideWinner(!getHideWinner());
        syncQuickStatus();
      }
    });

    restoreBtn?.addEventListener('click', () => {
      if (typeof onRestoreHidden === 'function') {
        onRestoreHidden();
        syncQuickStatus();
      }
    });

    syncQuickStatus();

    let currentMode = 'quick';
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === 'custom' || saved === 'quick') currentMode = saved;
    } catch (_) {}

    function syncQuickText() {
      if (ta) ta.value = String(getText() || '');
      syncQuickStatus();
    }

    function setMode(nextMode, { persist = true } = {}) {
      const target = nextMode === 'custom' ? 'custom' : 'quick';
      if (target === 'custom' && ta && document.body.classList.contains('ss-quick-mode')) {
        applyText(ta.value);
      }
      currentMode = target;
      document.body.classList.toggle('ss-quick-mode', target === 'quick');
      quickBtn?.classList.toggle('active', target === 'quick');
      customBtn?.classList.toggle('active', target === 'custom');
      if (target === 'quick') syncQuickText();

      if (persist) {
        try { localStorage.setItem(storageKey, target); } catch (_) {}
      }
      requestAnimationFrame(() => onModeChange(target));
    }

    quickBtn?.addEventListener('click', () => setMode('quick'));
    customBtn?.addEventListener('click', () => setMode('custom'));

    ta?.addEventListener('input', () => {
      applyText(ta.value);
    });

    setsBtn?.addEventListener('click', () => {
      if (typeof onOpenLibrary === 'function') {
        onOpenLibrary();
      } else {
        document.querySelector('[data-kk-bar="open-library"]')?.click();
      }
    });

    sampleBtn?.addEventListener('click', async () => {
      const preset = PRESETS[presetKey];
      if (!preset || !Array.isArray(preset.items) || !ta) return;
      if (ta.value.trim().length > 0) {
        const ok = await showConfirm('Load Example?', `Loading "${preset.label}" will replace your current Quick List items.`);
        if (!ok) return;
      }
      ta.value = preset.items
        .map((item) => (typeof item === 'string' ? item : `${item.name}, ${item.weight ?? 1}`))
        .join('\n');
      applyText(ta.value);
      toast(`Loaded ${preset.label}`, 'success');
    });

    ctaBtn?.addEventListener('click', () => onCta());

    setMode(currentMode, { persist: false });

    return {
      getMode: () => currentMode,
      setMode,
      syncQuickText,
      syncQuickStatus
    };
  }

  global.SpinSuite = {
    MODES,
    PRESETS,
    SHARED_LIBRARY_KEY,
    SHARED_CLOUD_TOOL_KEY,
    LEGACY_LIBRARY_KEYS,
    normalizeSharedItem,
    extractItemsFromSet,
    syncSharedFields,
    normalizeSharedSetRecord,
    getSharedSetMeta,
    migrateLegacySets,
    loadSharedCloudLibrary,
    saveSharedCloudWorkspace,
    escapeHtml,
    escapeAttr,
    clamp,
    formatTime,
    shuffleArray,
    prefersReducedMotion,
    refreshIcons,
    getThemePalette,
    toggleDarkMode,
    onThemeChange,
    sfx,
    celebrate,
    toast,
    showConfirm,
    confirm: showConfirm,
    stripDataUrls,
    uploadImages,
    resolveImages,
    sendToMode,
    consumeHandoff,
    openModePicker,
    closeModePicker,
    mountModeBar,
    initLayout,
    createStudentSync,
    initQuickCustom
  };
})(window);
