// KlassKit tool: Classroom Studio (Canva-style Design & Presentation Studio).
// Auth runs from /supabase.js; palette tokens come from js/theme-init.js + tailwind.generated.css.

(function () {
  'use strict';

  /* -------------------------------------------------------------------------
     CONSTANTS & CONFIGURATION
     ------------------------------------------------------------------------- */
  const STORAGE_KEY = 'klasskit_studio_v1';
  const SETS_LIBRARY_KEY = 'klasskit_studio_sets_v1';
  const RECENT_COLORS_KEY = 'klasskit_studio_recent_colors_v1';
  const MAX_HISTORY = 30;
  const SAFE_MARGIN = 32;

  const FABRIC_PROPS = [
    'name',
    'visible',
    'lockMovementX',
    'lockMovementY',
    'lockRotation',
    'lockScalingX',
    'lockScalingY',
    'hasControls'
  ];

  const PRESETS = {
    slide:     { width: 960, height: 540, label: '16:9 Slide' },
    flashcard: { width: 800, height: 600, label: 'Flashcard (4:3)' },
    a4:        { width: 640, height: 905, label: 'A4 Worksheet' },
    poster:    { width: 720, height: 720, label: 'Poster (1:1)' }
  };

  const TEMPLATE_PRESET_MAP = {
    'slide-title': 'slide',
    'slide-objectives': 'slide',
    'slide-columns': 'slide',
    'slide-quiz': 'slide',
    flashcard: 'flashcard',
    worksheet: 'a4',
    poster: 'poster'
  };

  const DRAWER_TITLES = {
    templates: 'Decks & Layouts',
    text: 'Text',
    elements: 'Elements',
    media: 'Uploads',
    draw: 'Draw',
    background: 'Paper & Color'
  };

  const STICKERS = [
    { emoji: '🍎', label: 'Apple', kw: 'fruit food red' },
    { emoji: '⭐', label: 'Star', kw: 'reward gold' },
    { emoji: '🏆', label: 'Trophy', kw: 'win prize' },
    { emoji: '💡', label: 'Idea', kw: 'lightbulb tip' },
    { emoji: '💬', label: 'Speech', kw: 'talk chat' },
    { emoji: '✏️', label: 'Pencil', kw: 'write draw' },
    { emoji: '📚', label: 'Books', kw: 'read study' },
    { emoji: '⏰', label: 'Clock', kw: 'time timer' },
    { emoji: '🎯', label: 'Target', kw: 'goal aim' },
    { emoji: '🧩', label: 'Puzzle', kw: 'game match' },
    { emoji: '🌈', label: 'Rainbow', kw: 'color sky' },
    { emoji: '👏', label: 'Clap', kw: 'praise good' },
    { emoji: '✅', label: 'Check', kw: 'correct done' },
    { emoji: '❌', label: 'Cross', kw: 'wrong no' },
    { emoji: '🔥', label: 'Fire', kw: 'streak hot' },
    { emoji: '🎓', label: 'Grad', kw: 'school hat' },
    { emoji: '🚀', label: 'Rocket', kw: 'space launch' },
    { emoji: '🎉', label: 'Party', kw: 'celebrate' },
    { emoji: '❤️', label: 'Heart', kw: 'love like' },
    { emoji: '👍', label: 'Thumbs Up', kw: 'yes good' },
    { emoji: '❓', label: 'Question', kw: 'quiz ask' },
    { emoji: '❗', label: 'Alert', kw: 'important note' },
    { emoji: '🌍', label: 'Globe', kw: 'world earth' },
    { emoji: '🎵', label: 'Music', kw: 'song listen' },
    { emoji: '🎨', label: 'Palette', kw: 'art paint' },
    { emoji: '🔬', label: 'Science', kw: 'lab' },
    { emoji: '☀️', label: 'Sun', kw: 'weather morning' },
    { emoji: '🌙', label: 'Moon', kw: 'night sleep' }
  ];

  const CURATED_SWATCHES = [
    '#18181B', '#52525B', '#94A3B8', '#E2E8F0', '#F8FAFC', '#FFFFFF',
    '#EF4444', '#F97316', '#FACC15', '#22C55E', '#3B82F6', '#A855F7',
    '#FDF2F8', '#FFF7ED', '#FEFCE8', '#F0FDF4', '#EFF6FF', '#F5F3FF'
  ];

  /* -------------------------------------------------------------------------
     CACHED DOM REFERENCES
     ------------------------------------------------------------------------- */
  const $ = (id) => document.getElementById(id);
  const dom = {
    presetSelect: $('preset-select'),
    transitionSelect: $('transition-select'),
    activeDeckBadge: $('active-deck-badge'),
    btnUndo: $('btn-undo'),
    btnRedo: $('btn-redo'),
    btnDarkMode: $('btn-dark-mode'),
    iconDarkMode: $('icon-dark-mode'),
    btnSfx: $('btn-sfx'),
    iconSfx: $('icon-sfx'),

    leftDrawer: $('left-drawer'),
    leftDrawerTitle: $('left-drawer-title'),
    stickersGrid: $('stickers-grid'),
    brushColorsGrid: $('brush-colors-grid'),
    canvasBgSwatches: $('canvas-bg-swatches'),
    elementSearch: $('input-element-search'),
    shapesSection: $('shapes-section'),

    artboardStage: $('artboard-stage'),
    artboardCenter: $('artboard-center'),
    canvasFrame: $('canvas-frame'),
    artboardDims: $('artboard-dims'),
    floatingBar: $('canvas-floating-bar'),
    iconFloatLock: $('icon-float-lock'),
    contextMenu: $('canvas-context-menu'),

    ctxCanvas: $('ctx-canvas'),
    ctxText: $('ctx-text'),
    ctxShape: $('ctx-shape'),
    ctxImage: $('ctx-image'),
    ctxShared: $('ctx-shared'),
    ctxTypeBadge: $('ctx-type-badge'),
    ctxBgColorDot: $('ctx-bg-color-dot'),
    ctxTextColorBar: $('ctx-text-color-bar'),
    ctxFillColorDot: $('ctx-fill-color-dot'),
    ctxStrokeColorDot: $('ctx-stroke-color-dot'),
    ctxImgStrokeDot: $('ctx-img-stroke-dot'),
    ctxOpacityReadout: $('ctx-opacity-readout'),

    propFontFamily: $('prop-font-family'),
    propFontSize: $('prop-font-size'),
    btnTextBold: $('btn-text-bold'),
    btnTextItalic: $('btn-text-italic'),
    btnTextUnderline: $('btn-text-underline'),
    btnTextStrike: $('btn-text-strike'),
    propStrokeWidth: $('prop-stroke-width'),
    propStrokeLabel: $('prop-stroke-label'),
    propRadiusSection: $('prop-radius-section'),
    propRadiusSlider: $('prop-radius-slider'),
    propRadiusLabel: $('prop-radius-label'),
    propOpacitySlider: $('prop-opacity-slider'),
    propOpacityLabel: $('prop-opacity-label'),
    btnObjGroup: $('btn-obj-group'),
    btnObjGroupLabel: $('btn-obj-group-label'),
    iconObjLock: $('icon-obj-lock'),

    positionDrawer: $('position-drawer'),
    drawerTabPosition: $('drawer-tab-position'),
    drawerTabLayers: $('drawer-tab-layers'),
    layersCount: $('layers-count'),
    layersBadgeBtn: $('layers-badge-btn'),
    layersList: $('layers-list'),
    metricX: $('metric-x'),
    metricY: $('metric-y'),
    metricW: $('metric-w'),
    metricH: $('metric-h'),

    colorPopover: $('color-popover'),
    colorPopoverTitle: $('color-popover-title'),
    colorPopoverHex: $('color-popover-hex'),
    colorPopoverNative: $('color-popover-native'),
    colorRecentWrap: $('color-recent-wrap'),
    colorRecentGrid: $('color-recent-grid'),
    colorPaletteGrid: $('color-palette-grid'),
    opacityPopover: $('opacity-popover'),

    filmstripList: $('filmstrip-list'),
    pageCountBadge: $('page-count-badge'),
    iconFilmstripToggle: $('icon-filmstrip-toggle'),
    notesDrawer: $('speaker-notes-drawer'),
    notesInput: $('input-speaker-notes'),
    zoomSlider: $('zoom-slider'),
    zoomLabel: $('zoom-label'),

    gridOverlay: $('pages-grid-overlay'),
    gridList: $('pages-grid-list'),
    gridViewCount: $('grid-view-count'),

    presOverlay: $('presentation-overlay'),
    presStageWrapper: $('pres-stage-wrapper'),
    presSlideFrame: $('pres-slide-frame'),
    presSlideImg: $('pres-slide-img'),
    presAnnCanvas: $('pres-annotate-canvas'),
    presNotesCard: $('pres-notes-card'),
    presNotesText: $('pres-notes-text'),
    presCounter: $('pres-counter'),
    presProgressBar: $('pres-progress-bar'),
    presBtnPrev: $('btn-pres-prev'),
    presBtnNext: $('btn-pres-next'),
    presBtnLaser: $('btn-pres-laser'),
    presBtnChalk: $('btn-pres-chalk'),
    presChalkColors: $('pres-chalk-colors'),
    presBtnClearChalk: $('btn-pres-clear-chalk'),

    toastBox: $('toast-box'),
    toastMsg: $('toast-msg'),
    toastIcon: $('toast-icon')
  };

  /* -------------------------------------------------------------------------
     STUDIO STATE
     ------------------------------------------------------------------------- */
  const state = {
    deck: {
      version: 2,
      preset: 'slide',
      transition: 'fade',
      activePageIndex: 0,
      pages: []
    },
    zoom: 1,
    darkMode: false,
    sfxEnabled: true,
    activeLeftTab: 'templates',
    activeDrawerTab: 'position',
    history: [],
    historyIndex: -1,
    isRestoring: false,
    brushType: 'marker',
    brushColor: '#18181b',
    brushSize: 6,
    clipboardJson: null,
    filmstripCollapsed: false,
    recentColors: loadRecentColors(),
    colorTarget: null, // 'fill' | 'stroke' | 'canvas-bg'
    dragPageIndex: null,
    isSpaceDown: false,
    isPanning: false,
    panStart: null,
    snapGuides: [], // [{ type: 'v'|'h', pos }] in base artboard coords
    setsLib: null,
    pres: {
      active: false,
      index: 0,
      slidesData: [],
      mode: 'none', // 'none' | 'laser' | 'chalk'
      chalkColor: '#ff4785',
      chalkStrokes: {},
      laserTrail: [],
      isDrawing: false,
      currentStroke: null,
      rafId: null
    }
  };

  /* -------------------------------------------------------------------------
     HELPERS: ICONS, SFX, TOAST, CONFIRM, TOKENS
     ------------------------------------------------------------------------- */
  function refreshIcons(scopeNode) {
    if (!window.lucide) return;
    if (scopeNode) {
      window.lucide.createIcons({ nodes: [scopeNode] });
    } else {
      window.lucide.createIcons();
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getCssToken(varName, fallback = '') {
    return getComputedStyle(document.documentElement).getPropertyValue(varName).trim() || fallback;
  }

  function getBaseSize() {
    return PRESETS[state.deck.preset] || PRESETS.slide;
  }

  function getThemeAccentColors() {
    return [
      getCssToken('--pink', '#FF6B9E'),
      getCssToken('--orange', '#FF9F1C'),
      getCssToken('--green', '#4CAF50'),
      getCssToken('--blue', '#3B82F6')
    ];
  }

  function loadRecentColors() {
    try {
      const raw = JSON.parse(localStorage.getItem(RECENT_COLORS_KEY) || '[]');
      return Array.isArray(raw) ? raw.slice(0, 6) : [];
    } catch (_) {
      return [];
    }
  }

  function rememberColor(color) {
    if (!color || color === 'transparent') return;
    const normalized = String(color).toUpperCase();
    state.recentColors = [normalized, ...state.recentColors.filter((c) => c !== normalized)].slice(0, 6);
    try {
      localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(state.recentColors));
    } catch (_) {}
  }

  function isDarkHex(hex) {
    const clean = String(hex || '').replace('#', '');
    if (clean.length !== 6) return false;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return (r * 0.299 + g * 0.587 + b * 0.114) < 130;
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || '#18181b').replace('#', '');
    const full = clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean.padEnd(6, '0').slice(0, 6);
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  let audioCtx = null;
  function playClickSfx(freq = 520, duration = 0.032) {
    if (!state.sfxEnabled) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.6, audioCtx.currentTime + duration);
      gain.gain.setValueAtTime(0.055, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  let toastTimer = null;
  function showToast(message, type = 'success') {
    if (!dom.toastBox || !dom.toastMsg) return;
    dom.toastMsg.textContent = message;
    if (dom.toastIcon) {
      const iconMap = {
        warning: { name: 'alert-triangle', color: 'text-[var(--orange)]' },
        error: { name: 'alert-circle', color: 'text-[var(--pink)]' },
        info: { name: 'info', color: 'text-[var(--blue)]' },
        success: { name: 'check-circle-2', color: 'text-[var(--green)]' }
      };
      const cfg = iconMap[type] || iconMap.success;
      dom.toastIcon.setAttribute('data-lucide', cfg.name);
      dom.toastIcon.className = `w-4 h-4 ${cfg.color} shrink-0`;
      refreshIcons(dom.toastBox);
    }
    dom.toastBox.classList.remove('-translate-y-4', 'opacity-0');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toastBox.classList.add('-translate-y-4', 'opacity-0');
    }, 2000);
  }

  async function askConfirm(title, message, confirmText = 'Confirm') {
    if (typeof window.showConfirmModal === 'function') {
      return window.showConfirmModal(message, {
        title,
        confirmText,
        cancelText: 'Cancel',
        icon: 'alert-triangle',
        iconColor: 'pink'
      });
    }
    return window.confirm(message);
  }

  /* -------------------------------------------------------------------------
     FABRIC.JS INITIALIZATION & CANVA SELECTION HANDLES
     ------------------------------------------------------------------------- */
  const canvas = new fabric.Canvas('studio-canvas', {
    backgroundColor: '#ffffff',
    preserveObjectStacking: true,
    selection: true,
    stopContextMenu: true,
    fireRightClick: true
  });

  function applyCanvaControlStyle() {
    if (!fabric || !fabric.Object || !fabric.Object.prototype) return;
    const accent = getCssToken('--blue', '#3B82F6');
    const proto = fabric.Object.prototype;
    if (typeof proto.set === 'function') {
      proto.set({
        transparentCorners: false,
        cornerColor: '#ffffff',
        cornerStrokeColor: accent,
        borderColor: accent,
        cornerStyle: 'circle',
        cornerSize: 11,
        touchCornerSize: 22,
        borderScaleFactor: 2,
        padding: 4
      });
    }

    // Bottom-center circular rotate handle (Canva signature)
    if (proto.controls && proto.controls.mtr) {
      proto.controls.mtr = new fabric.Control({
        x: 0,
        y: 0.5,
        offsetY: 28,
        actionHandler: fabric.controlsUtils.rotationWithSnapping,
        cursorStyleHandler: fabric.controlsUtils.rotationStyleHandler,
        actionName: 'rotate',
        withConnection: false,
        cornerSize: 22,
        render(ctx, left, top) {
          ctx.save();
          ctx.translate(left, top);
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = getCssToken('--blue', '#3B82F6');
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Rotate arrow icon
          ctx.beginPath();
          ctx.arc(0, 0, 4.5, -Math.PI * 0.25, Math.PI * 1.15);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(2.5, -5.8);
          ctx.lineTo(4.8, -3.2);
          ctx.lineTo(1.2, -2.5);
          ctx.closePath();
          ctx.fillStyle = getCssToken('--blue', '#3B82F6');
          ctx.fill();
          ctx.restore();
        }
      });
    }

    // Apply live accent to existing objects on canvas
    canvas.getObjects().forEach((o) => {
      o.cornerStrokeColor = accent;
      o.borderColor = accent;
    });
    canvas.requestRenderAll();
  }

  /* -------------------------------------------------------------------------
     CANVA OBJECT-TO-OBJECT SMART GUIDES (drawn on contextTop — zero undo noise!)
     ------------------------------------------------------------------------- */
  function clearSnapGuides() {
    if (state.snapGuides.length) {
      state.snapGuides = [];
      canvas.requestRenderAll();
    }
  }

  function handleSmartGuides(obj) {
    if (!obj || state.isPanning) return;
    const { width: baseW, height: baseH } = getBaseSize();
    const threshold = Math.max(4, 6 / Math.max(0.25, state.zoom));

    const vTargets = [0, SAFE_MARGIN, baseW / 2, baseW - SAFE_MARGIN, baseW];
    const hTargets = [0, SAFE_MARGIN, baseH / 2, baseH - SAFE_MARGIN, baseH];

    const others = canvas.getObjects();
    for (let i = 0; i < others.length; i++) {
      const other = others[i];
      if (other === obj || other.visible === false) continue;
      if (obj.type === 'activeSelection' && obj.contains(other)) continue;
      const ob = other.getBoundingRect(true, true);
      vTargets.push(ob.left, ob.left + ob.width / 2, ob.left + ob.width);
      hTargets.push(ob.top, ob.top + ob.height / 2, ob.top + ob.height);
    }

    const bound = obj.getBoundingRect(true, true);
    const objXPoints = [bound.left, bound.left + bound.width / 2, bound.left + bound.width];
    const objYPoints = [bound.top, bound.top + bound.height / 2, bound.top + bound.height];

    let bestDx = threshold + 1;
    let snapX = null;
    for (let i = 0; i < objXPoints.length; i++) {
      for (let j = 0; j < vTargets.length; j++) {
        const diff = vTargets[j] - objXPoints[i];
        if (Math.abs(diff) < Math.abs(bestDx)) {
          bestDx = diff;
          snapX = vTargets[j];
        }
      }
    }

    let bestDy = threshold + 1;
    let snapY = null;
    for (let i = 0; i < objYPoints.length; i++) {
      for (let j = 0; j < hTargets.length; j++) {
        const diff = hTargets[j] - objYPoints[i];
        if (Math.abs(diff) < Math.abs(bestDy)) {
          bestDy = diff;
          snapY = hTargets[j];
        }
      }
    }

    const guides = [];
    if (snapX !== null && Math.abs(bestDx) <= threshold) {
      obj.set('left', obj.left + bestDx);
      guides.push({ type: 'v', pos: snapX });
    }
    if (snapY !== null && Math.abs(bestDy) <= threshold) {
      obj.set('top', obj.top + bestDy);
      guides.push({ type: 'h', pos: snapY });
    }
    state.snapGuides = guides;
  }

  canvas.on('after:render', () => {
    if (!state.snapGuides.length) return;
    const ctx = canvas.contextTop;
    if (!ctx) return;
    const z = state.zoom;
    const cw = canvas.getWidth();
    const ch = canvas.getHeight();
    ctx.save();
    ctx.strokeStyle = getCssToken('--pink', '#FF4785');
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    for (let i = 0; i < state.snapGuides.length; i++) {
      const g = state.snapGuides[i];
      ctx.beginPath();
      if (g.type === 'v') {
        const x = g.pos * z;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, ch);
      } else {
        const y = g.pos * z;
        ctx.moveTo(0, y);
        ctx.lineTo(cw, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  });

  canvas.on('object:moving', (e) => {
    handleSmartGuides(e.target);
    positionFloatingBar();
    updatePositionMetrics();
    scheduleLiveThumbnailUpdate();
  });

  canvas.on('mouse:up', () => {
    clearSnapGuides();
  });

  /* -------------------------------------------------------------------------
     DECK MODEL, PAPER PATTERNS & HISTORY STACK
     ------------------------------------------------------------------------- */
  function createEmptyPage(title = 'Slide', bgType = 'blank', bgColor = '#ffffff') {
    return {
      id: 'page_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      title,
      bgType,
      bgColor,
      notes: '',
      thumbnail: '',
      fabric: { version: '5.3.1', objects: [], background: bgColor }
    };
  }

  function getActivePage() {
    return state.deck.pages[state.deck.activePageIndex] || state.deck.pages[0];
  }

  function buildPaperPattern(bgType, bgColor = '#ffffff') {
    const dark = isDarkHex(bgColor);
    const ruleColor = dark ? 'rgba(255,255,255,0.22)' : '#cbd5e1';
    const gridColor = dark ? 'rgba(255,255,255,0.16)' : '#e2e8f0';
    const dotColor = dark ? 'rgba(255,255,255,0.28)' : '#94a3b8';

    const pCanvas = document.createElement('canvas');
    const pCtx = pCanvas.getContext('2d');
    if (bgType === 'lined') {
      pCanvas.width = 40;
      pCanvas.height = 36;
      pCtx.fillStyle = bgColor;
      pCtx.fillRect(0, 0, 40, 36);
      pCtx.strokeStyle = ruleColor;
      pCtx.lineWidth = 1.5;
      pCtx.beginPath();
      pCtx.moveTo(0, 35);
      pCtx.lineTo(40, 35);
      pCtx.stroke();
    } else if (bgType === 'grid') {
      pCanvas.width = 28;
      pCanvas.height = 28;
      pCtx.fillStyle = bgColor;
      pCtx.fillRect(0, 0, 28, 28);
      pCtx.strokeStyle = gridColor;
      pCtx.lineWidth = 1;
      pCtx.strokeRect(0, 0, 28, 28);
    } else if (bgType === 'dots') {
      pCanvas.width = 24;
      pCanvas.height = 24;
      pCtx.fillStyle = bgColor;
      pCtx.fillRect(0, 0, 24, 24);
      pCtx.fillStyle = dotColor;
      pCtx.beginPath();
      pCtx.arc(12, 12, 1.5, 0, Math.PI * 2);
      pCtx.fill();
    } else {
      return bgColor;
    }
    return new fabric.Pattern({ source: pCanvas, repeat: 'repeat' });
  }

  function applyCanvasBackground(bgType = 'blank', bgColor = '#ffffff', targetCanvas = canvas, onDone) {
    const bg = bgType === 'blank' ? bgColor : buildPaperPattern(bgType, bgColor);
    targetCanvas.setBackgroundColor(bg, () => {
      targetCanvas.requestRenderAll();
      if (typeof onDone === 'function') onDone();
    });
  }

  function captureActiveThumbnail() {
    try {
      const z = Math.max(0.25, state.zoom);
      return canvas.toDataURL({
        format: 'jpeg',
        quality: 0.58,
        left: 0,
        top: 0,
        width: canvas.getWidth(),
        height: canvas.getHeight(),
        multiplier: 0.24 / z
      });
    } catch (_) {
      return '';
    }
  }

  function syncActiveCanvasToPage({ generateThumb = true } = {}) {
    const page = getActivePage();
    if (!page) return;
    const rawJson = canvas.toJSON(FABRIC_PROPS);
    // Never serialize bulky/broken offscreen canvas patterns into JSON
    rawJson.background = page.bgColor || '#ffffff';
    page.fabric = rawJson;
    if (generateThumb) {
      const thumb = captureActiveThumbnail();
      if (thumb) page.thumbnail = thumb;
    }
  }

  function serializeDeckObj({ includeThumbnails = false } = {}) {
    syncActiveCanvasToPage({ generateThumb: includeThumbnails });
    return {
      version: 2,
      preset: state.deck.preset,
      transition: state.deck.transition,
      activePageIndex: state.deck.activePageIndex,
      pages: state.deck.pages.map((p) => ({
        id: p.id,
        title: p.title,
        bgType: p.bgType || 'blank',
        bgColor: p.bgColor || '#ffffff',
        notes: p.notes || '',
        thumbnail: includeThumbnails ? (p.thumbnail || '') : '',
        fabric: p.fabric
      }))
    };
  }

  function normalizeDeckPayload(raw) {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!parsed || typeof parsed !== 'object') throw new Error('Invalid deck');

    if (parsed.version === 2 && Array.isArray(parsed.pages) && parsed.pages.length > 0) {
      const preset = PRESETS[parsed.preset] ? parsed.preset : 'slide';
      const idx = Math.max(0, Math.min(parsed.pages.length - 1, Number(parsed.activePageIndex) || 0));
      return {
        version: 2,
        preset,
        transition: ['fade', 'slide', 'none'].includes(parsed.transition) ? parsed.transition : 'fade',
        activePageIndex: idx,
        pages: parsed.pages.map((p, i) => {
          const bgColor = typeof p.bgColor === 'string' && p.bgColor
            ? p.bgColor
            : (p.fabric && typeof p.fabric.background === 'string' ? p.fabric.background : '#ffffff');
          return {
            id: p.id || `page_${Date.now()}_${i}`,
            title: p.title || `Slide ${i + 1}`,
            bgType: p.bgType || 'blank',
            bgColor,
            notes: p.notes || '',
            thumbnail: p.thumbnail || '',
            fabric: p.fabric || { version: '5.3.1', objects: [], background: bgColor }
          };
        })
      };
    }

    // Legacy v1 single-canvas migration
    if (parsed.fabric) {
      const preset = PRESETS[parsed.preset] ? parsed.preset : 'flashcard';
      return {
        version: 2,
        preset,
        transition: 'fade',
        activePageIndex: 0,
        pages: [{
          id: 'page_migrated_1',
          title: 'Page 1',
          bgType: 'blank',
          bgColor: '#ffffff',
          notes: '',
          thumbnail: '',
          fabric: parsed.fabric
        }]
      };
    }

    throw new Error('Unrecognized project format');
  }

  let historyDebounceTimer = null;
  function scheduleHistorySnapshot(delayMs = 260) {
    if (state.isRestoring) return;
    clearTimeout(historyDebounceTimer);
    historyDebounceTimer = setTimeout(() => {
      saveHistorySnapshot();
    }, delayMs);
  }

  function saveHistorySnapshot({ rebuildFilmstrip = false } = {}) {
    if (state.isRestoring) return;
    clearTimeout(historyDebounceTimer);

    const page = getActivePage();
    if (page) {
      const rawJson = canvas.toJSON(FABRIC_PROPS);
      rawJson.background = page.bgColor || '#ffffff';
      page.fabric = rawJson;
      const thumb = captureActiveThumbnail();
      if (thumb) page.thumbnail = thumb;
    }

    const deckPayload = {
      version: 2,
      preset: state.deck.preset,
      transition: state.deck.transition,
      activePageIndex: state.deck.activePageIndex,
      pages: state.deck.pages.map((p) => ({
        id: p.id,
        title: p.title,
        bgType: p.bgType || 'blank',
        bgColor: p.bgColor || '#ffffff',
        notes: p.notes || '',
        thumbnail: '',
        fabric: p.fabric
      }))
    };

    const snapshot = JSON.stringify(deckPayload);
    if (state.history[state.historyIndex] === snapshot) {
      updateActiveThumbnailDom();
      return;
    }

    state.history = state.history.slice(0, state.historyIndex + 1);
    state.history.push(snapshot);
    if (state.history.length > MAX_HISTORY) state.history.shift();
    state.historyIndex = state.history.length - 1;

    updateHistoryButtons();
    refreshLayersPanel();
    if (rebuildFilmstrip) {
      renderFilmstrip();
    } else {
      updateActiveThumbnailDom();
    }

    if (state.setsLib) state.setsLib.markDirty();
    try {
      localStorage.setItem(STORAGE_KEY, snapshot);
    } catch (_) {}
  }

  function loadPageIntoCanvas(index, { saveCurrent = false } = {}) {
    if (saveCurrent) syncActiveCanvasToPage({ generateThumb: true });
    const clamped = Math.max(0, Math.min(state.deck.pages.length - 1, index));
    state.deck.activePageIndex = clamped;
    const page = state.deck.pages[clamped];

    state.isRestoring = true;
    canvas.discardActiveObject();
    canvas.loadFromJSON(page.fabric, () => {
      applyCanvasBackground(page.bgType || 'blank', page.bgColor || '#ffffff', canvas, () => {
        applyCanvaControlStyle();
        state.isRestoring = false;
        updateBgStyleButtons(page.bgType || 'blank', page.bgColor || '#ffffff');
        updateNotesInput();
        updateInspector();
        refreshLayersPanel();
        const thumb = captureActiveThumbnail();
        if (thumb) page.thumbnail = thumb;
        renderFilmstrip();
      });
    });
  }

  function loadDeckObject(rawObj, { recordHistory = true } = {}) {
    const normalized = normalizeDeckPayload(rawObj);
    state.isRestoring = true;
    state.deck = normalized;

    if (dom.presetSelect) dom.presetSelect.value = state.deck.preset;
    if (dom.transitionSelect) dom.transitionSelect.value = state.deck.transition;
    applyArtboardDimensions(state.deck.preset, true);

    const page = getActivePage();
    canvas.discardActiveObject();
    canvas.loadFromJSON(page.fabric, () => {
      applyCanvasBackground(page.bgType || 'blank', page.bgColor || '#ffffff', canvas, () => {
        applyCanvaControlStyle();
        state.isRestoring = false;
        updateBgStyleButtons(page.bgType || 'blank', page.bgColor || '#ffffff');
        updateNotesInput();
        updateHistoryButtons();
        updateInspector();
        refreshLayersPanel();
        const thumb = captureActiveThumbnail();
        if (thumb) page.thumbnail = thumb;
        renderFilmstrip();
        if (recordHistory) saveHistorySnapshot({ rebuildFilmstrip: true });
        generateMissingThumbnails();
      });
    });
  }

  let thumbGenRun = 0;
  async function generateMissingThumbnails(forceAll = false) {
    if (typeof fabric.StaticCanvas !== 'function') return;
    const runId = ++thumbGenRun;
    for (let i = 0; i < state.deck.pages.length; i++) {
      if (runId !== thumbGenRun) return;
      const p = state.deck.pages[i];
      if (!p || (!forceAll && p.thumbnail)) continue;
      if (i === state.deck.activePageIndex) {
        const activeThumb = captureActiveThumbnail();
        if (activeThumb) p.thumbnail = activeThumb;
      } else {
        try {
          p.thumbnail = await renderPageToDataUrl(p, 0.24, 'jpeg', 0.58);
        } catch (_) {}
      }
    }
    if (runId === thumbGenRun) {
      renderFilmstrip();
    }
  }

  function restoreSnapshot(snapshotStr) {
    loadDeckObject(JSON.parse(snapshotStr), { recordHistory: false });
  }

  function undo() {
    if (state.historyIndex > 0) {
      playClickSfx(420);
      state.historyIndex--;
      restoreSnapshot(state.history[state.historyIndex]);
    }
  }

  function redo() {
    if (state.historyIndex < state.history.length - 1) {
      playClickSfx(600);
      state.historyIndex++;
      restoreSnapshot(state.history[state.historyIndex]);
    }
  }

  function updateHistoryButtons() {
    if (dom.btnUndo) dom.btnUndo.disabled = state.historyIndex <= 0;
    if (dom.btnRedo) dom.btnRedo.disabled = state.historyIndex >= state.history.length - 1;
  }

  let liveThumbTimer = null;
  function updateActiveThumbnailDom() {
    const page = getActivePage();
    if (!page || !page.thumbnail || !dom.filmstripList) return;
    const activeImg = dom.filmstripList.querySelector('.slide-thumb-card.active img');
    if (activeImg) activeImg.src = page.thumbnail;
  }

  function scheduleLiveThumbnailUpdate() {
    if (state.isRestoring) return;
    clearTimeout(liveThumbTimer);
    liveThumbTimer = setTimeout(() => {
      const page = getActivePage();
      if (!page) return;
      const thumb = captureActiveThumbnail();
      if (thumb) {
        page.thumbnail = thumb;
        updateActiveThumbnailDom();
      }
    }, 150);
  }

  canvas.on('object:added', (e) => {
    if (e.target && !state.isRestoring) {
      e.target.cornerStrokeColor = getCssToken('--blue', '#3B82F6');
      e.target.borderColor = getCssToken('--blue', '#3B82F6');
      saveHistorySnapshot();
    }
  });
  canvas.on('object:modified', () => {
    saveHistorySnapshot();
    positionFloatingBar();
    updatePositionMetrics();
  });
  canvas.on('object:removed', () => {
    if (!state.isRestoring) saveHistorySnapshot();
  });
  canvas.on('text:changed', () => {
    refreshLayersPanel();
    scheduleLiveThumbnailUpdate();
    scheduleHistorySnapshot(350);
  });
  canvas.on('object:scaling', () => {
    positionFloatingBar();
    updatePositionMetrics();
    scheduleLiveThumbnailUpdate();
  });
  canvas.on('object:rotating', () => {
    positionFloatingBar();
    updatePositionMetrics();
    scheduleLiveThumbnailUpdate();
  });
  canvas.on('path:created', () => {
    scheduleLiveThumbnailUpdate();
    saveHistorySnapshot();
  });

  /* -------------------------------------------------------------------------
     CRISP NATIVE FABRIC.JS ZOOM, FIT & SPACE+DRAG PAN
     ------------------------------------------------------------------------- */
  function applyArtboardDimensions(presetKey, autoFit = true) {
    const p = PRESETS[presetKey] || PRESETS.slide;
    state.deck.preset = presetKey;
    if (dom.artboardDims) dom.artboardDims.textContent = `${p.width} × ${p.height}`;
    if (autoFit) {
      fitZoomToViewport();
    } else {
      setZoom(state.zoom);
    }
  }

  function setZoom(newZoom) {
    const clamped = Math.max(0.25, Math.min(2.0, Number(newZoom.toFixed(2))));
    state.zoom = clamped;
    const { width: baseW, height: baseH } = getBaseSize();
    const zW = Math.round(baseW * clamped);
    const zH = Math.round(baseH * clamped);
    canvas.setZoom(clamped);
    canvas.setDimensions({ width: zW, height: zH });
    if (dom.canvasFrame) {
      dom.canvasFrame.style.width = `${zW}px`;
      dom.canvasFrame.style.height = `${zH}px`;
    }
    canvas.requestRenderAll();
    const pct = Math.round(clamped * 100);
    if (dom.zoomLabel) dom.zoomLabel.textContent = `${pct}%`;
    if (dom.zoomSlider) dom.zoomSlider.value = String(pct);
    positionFloatingBar();
  }

  function fitZoomToViewport() {
    if (!dom.artboardStage) return;
    const { width: baseW, height: baseH } = getBaseSize();
    const availW = Math.max(240, dom.artboardStage.clientWidth - 48);
    const availH = Math.max(180, dom.artboardStage.clientHeight - 48);
    const scale = Math.min(availW / baseW, availH / baseH, 1.15);
    setZoom(scale);
  }

  if (window.ResizeObserver && dom.artboardStage) {
    const stageObserver = new ResizeObserver(() => {
      if (state.pres.active) return;
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        fitZoomToViewport();
      });
    });
    stageObserver.observe(dom.artboardStage);
  }

  let resizeRaf = null;
  window.addEventListener('resize', () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = null;
      if (!state.pres.active) fitZoomToViewport();
      else sizePresFrame();
    });
  });

  // Ctrl/Cmd + Wheel zoom on stage
  if (dom.artboardStage) {
    dom.artboardStage.addEventListener('wheel', (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.08 : -0.08;
        setZoom(state.zoom + delta);
      }
    }, { passive: false });

    // Spacebar + Drag scroll panning
    dom.artboardStage.addEventListener('mousedown', (e) => {
      if (!state.isSpaceDown) return;
      e.preventDefault();
      state.isPanning = true;
      dom.artboardStage.classList.add('is-panning-active');
      state.panStart = {
        x: e.clientX,
        y: e.clientY,
        scrollLeft: dom.artboardStage.scrollLeft,
        scrollTop: dom.artboardStage.scrollTop
      };
    });
  }

  window.addEventListener('mousemove', (e) => {
    if (!state.isPanning || !state.panStart || !dom.artboardStage) return;
    dom.artboardStage.scrollLeft = state.panStart.scrollLeft - (e.clientX - state.panStart.x);
    dom.artboardStage.scrollTop = state.panStart.scrollTop - (e.clientY - state.panStart.y);
  });

  window.addEventListener('mouseup', () => {
    if (!state.isPanning) return;
    state.isPanning = false;
    state.panStart = null;
    if (dom.artboardStage) dom.artboardStage.classList.remove('is-panning-active');
  });

  /* -------------------------------------------------------------------------
     FILMSTRIP & GRID VIEW (DocumentFragment + Event Delegation + Drag Reorder)
     ------------------------------------------------------------------------- */
  function getThumbCardWidth() {
    const { width, height } = getBaseSize();
    const ratio = width / height;
    const h = 50;
    return Math.round(Math.max(46, Math.min(112, h * ratio)));
  }

  function renderFilmstrip() {
    if (!dom.filmstripList) return;
    const total = state.deck.pages.length;
    if (dom.pageCountBadge) dom.pageCountBadge.textContent = `${state.deck.activePageIndex + 1} / ${total}`;
    if (dom.gridViewCount) dom.gridViewCount.textContent = String(total);

    const thumbW = getThumbCardWidth();
    const frag = document.createDocumentFragment();

    state.deck.pages.forEach((page, idx) => {
      const isActive = idx === state.deck.activePageIndex;
      const card = document.createElement('div');
      card.className = `slide-thumb-card relative shrink-0 h-[72px] p-1 flex flex-col justify-between overflow-hidden ${isActive ? 'active' : ''}`;
      card.style.width = `${thumbW + 10}px`;
      card.dataset.index = String(idx);
      card.draggable = true;

      const thumbHtml = page.thumbnail
        ? `<img src="${page.thumbnail}" alt="Slide ${idx + 1}" class="w-full h-[50px] object-contain rounded-md bg-white border border-[var(--line-muted)] pointer-events-none" />`
        : `<div class="w-full h-[50px] rounded-md bg-white border border-[var(--line-muted)] flex items-center justify-center text-[10px] text-[var(--ink-muted)] font-bold pointer-events-none">${idx + 1}</div>`;

      card.innerHTML = `
        ${thumbHtml}
        <div class="flex items-center justify-between px-0.5 text-[10px] font-bold leading-none">
          <span class="font-mono">${idx + 1}</span>
          <span class="truncate max-w-[70px] text-[var(--ink-muted)]">${escapeHtml(page.title || 'Slide')}</span>
        </div>
        <div class="slide-thumb-actions absolute top-1 right-1 flex items-center gap-0.5 bg-[var(--card)]/95 border border-[var(--line)] rounded-md p-0.5 shadow-sm">
          <button data-act="dup" class="p-0.5 hover:text-[var(--green)]" title="Duplicate Slide"><i data-lucide="copy" class="w-2.5 h-2.5"></i></button>
          <button data-act="del" class="p-0.5 hover:text-[var(--pink)]" title="Delete Slide"><i data-lucide="trash-2" class="w-2.5 h-2.5"></i></button>
        </div>
      `;
      frag.appendChild(card);
    });

    // Canva-style trailing "+" quick-add tile (distinct class from .slide-thumb-card!)
    const addTile = document.createElement('button');
    addTile.type = 'button';
    addTile.className = 'filmstrip-add-tile shrink-0 w-16 h-[72px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold';
    addTile.dataset.act = 'add-inline';
    addTile.title = 'Add New Slide';
    addTile.innerHTML = '<i data-lucide="plus" class="w-4 h-4"></i><span>Add</span>';
    frag.appendChild(addTile);

    dom.filmstripList.replaceChildren(frag);
    refreshIcons(dom.filmstripList);

    if (dom.gridOverlay && !dom.gridOverlay.classList.contains('hidden')) {
      renderGridView();
    }
  }

  function reorderPage(fromIdx, toIdx) {
    if (fromIdx === null || toIdx === null || fromIdx === toIdx) return;
    if (fromIdx < 0 || fromIdx >= state.deck.pages.length || toIdx < 0 || toIdx >= state.deck.pages.length) return;
    playClickSfx(540);
    syncActiveCanvasToPage({ generateThumb: true });
    const [moved] = state.deck.pages.splice(fromIdx, 1);
    state.deck.pages.splice(toIdx, 0, moved);
    const active = state.deck.activePageIndex;
    if (active === fromIdx) {
      state.deck.activePageIndex = toIdx;
    } else if (fromIdx < active && toIdx >= active) {
      state.deck.activePageIndex = active - 1;
    } else if (fromIdx > active && toIdx <= active) {
      state.deck.activePageIndex = active + 1;
    }
    renderFilmstrip();
    saveHistorySnapshot({ rebuildFilmstrip: true });
  }

  // Delegated click + drag/drop on filmstrip
  if (dom.filmstripList) {
    dom.filmstripList.addEventListener('click', (e) => {
      const addTile = e.target.closest('[data-act="add-inline"]');
      if (addTile) {
        addNewPage();
        return;
      }
      const card = e.target.closest('.slide-thumb-card');
      if (!card) return;
      const idx = Number(card.dataset.index);
      const actBtn = e.target.closest('button[data-act]');
      if (actBtn) {
        e.stopPropagation();
        if (actBtn.dataset.act === 'dup') duplicatePage(idx);
        else if (actBtn.dataset.act === 'del') deletePage(idx);
        return;
      }
      if (idx !== state.deck.activePageIndex) {
        playClickSfx(520);
        loadPageIntoCanvas(idx, { saveCurrent: true });
      }
    });

    dom.filmstripList.addEventListener('dragstart', (e) => {
      const card = e.target.closest('.slide-thumb-card');
      if (!card) return;
      state.dragPageIndex = Number(card.dataset.index);
      card.classList.add('is-dragging');
      if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    });

    dom.filmstripList.addEventListener('dragend', (e) => {
      state.dragPageIndex = null;
      dom.filmstripList.querySelectorAll('.is-dragging, .drag-over-before, .drag-over-after').forEach((el) => {
        el.classList.remove('is-dragging', 'drag-over-before', 'drag-over-after');
      });
    });

    dom.filmstripList.addEventListener('dragover', (e) => {
      const card = e.target.closest('.slide-thumb-card');
      if (!card || state.dragPageIndex === null) return;
      e.preventDefault();
      const rect = card.getBoundingClientRect();
      const before = e.clientX < rect.left + rect.width / 2;
      dom.filmstripList.querySelectorAll('.drag-over-before, .drag-over-after').forEach((el) => {
        el.classList.remove('drag-over-before', 'drag-over-after');
      });
      card.classList.add(before ? 'drag-over-before' : 'drag-over-after');
    });

    dom.filmstripList.addEventListener('drop', (e) => {
      const card = e.target.closest('.slide-thumb-card');
      if (!card || state.dragPageIndex === null) return;
      e.preventDefault();
      const targetIdx = Number(card.dataset.index);
      const fromIdx = state.dragPageIndex;
      state.dragPageIndex = null;
      reorderPage(fromIdx, targetIdx);
    });
  }

  function renderGridView() {
    if (!dom.gridList) return;
    if (dom.gridViewCount) dom.gridViewCount.textContent = String(state.deck.pages.length);
    const { width, height } = getBaseSize();
    const frag = document.createDocumentFragment();

    state.deck.pages.forEach((page, idx) => {
      const isActive = idx === state.deck.activePageIndex;
      const card = document.createElement('div');
      card.className = `grid-page-card p-2 flex flex-col gap-2 relative ${isActive ? 'active' : ''}`;
      card.dataset.index = String(idx);
      card.draggable = true;

      const thumb = page.thumbnail
        ? `<img src="${page.thumbnail}" alt="Slide ${idx + 1}" class="w-full h-full object-contain pointer-events-none" />`
        : `<span class="text-xs font-bold text-[var(--ink-muted)]">Slide ${idx + 1}</span>`;

      card.innerHTML = `
        <div class="w-full rounded-lg border border-[var(--line-muted)] bg-white overflow-hidden flex items-center justify-center" style="aspect-ratio:${width}/${height}">
          ${thumb}
        </div>
        <div class="flex items-center justify-between gap-2 px-0.5">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-[var(--surface-muted)] border border-[var(--line)]">${idx + 1}</span>
            <span class="text-xs font-bold truncate">${escapeHtml(page.title || 'Slide')}</span>
          </div>
          <div class="flex items-center gap-0.5 shrink-0">
            <button data-act="dup" class="p-1 rounded-md hover:bg-[var(--surface-muted)] hover:text-[var(--green)]" title="Duplicate"><i data-lucide="copy" class="w-3.5 h-3.5"></i></button>
            <button data-act="del" class="p-1 rounded-md hover:bg-[var(--surface-muted)] hover:text-[var(--pink)]" title="Delete"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
          </div>
        </div>
      `;
      frag.appendChild(card);
    });

    dom.gridList.replaceChildren(frag);
    refreshIcons(dom.gridList);
  }

  if (dom.gridList) {
    dom.gridList.addEventListener('click', (e) => {
      const card = e.target.closest('.grid-page-card');
      if (!card) return;
      const idx = Number(card.dataset.index);
      const actBtn = e.target.closest('button[data-act]');
      if (actBtn) {
        e.stopPropagation();
        if (actBtn.dataset.act === 'dup') duplicatePage(idx);
        else if (actBtn.dataset.act === 'del') deletePage(idx);
        return;
      }
      loadPageIntoCanvas(idx, { saveCurrent: true });
      dom.gridOverlay.classList.add('hidden');
    });

    dom.gridList.addEventListener('dragstart', (e) => {
      const card = e.target.closest('.grid-page-card');
      if (!card) return;
      state.dragPageIndex = Number(card.dataset.index);
    });

    dom.gridList.addEventListener('dragover', (e) => {
      const card = e.target.closest('.grid-page-card');
      if (!card || state.dragPageIndex === null) return;
      e.preventDefault();
      dom.gridList.querySelectorAll('.drag-over-before').forEach((el) => el.classList.remove('drag-over-before'));
      card.classList.add('drag-over-before');
    });

    dom.gridList.addEventListener('drop', (e) => {
      const card = e.target.closest('.grid-page-card');
      if (!card || state.dragPageIndex === null) return;
      e.preventDefault();
      const targetIdx = Number(card.dataset.index);
      const fromIdx = state.dragPageIndex;
      state.dragPageIndex = null;
      reorderPage(fromIdx, targetIdx);
      renderGridView();
    });
  }

  $('btn-grid-view').addEventListener('click', async () => {
    playClickSfx(560);
    syncActiveCanvasToPage({ generateThumb: true });
    renderGridView();
    dom.gridOverlay.classList.remove('hidden');
    await generateMissingThumbnails();
    renderGridView();
  });
  $('btn-close-grid-view').addEventListener('click', () => dom.gridOverlay.classList.add('hidden'));
  $('btn-grid-add-page').addEventListener('click', () => {
    addNewPage();
    renderGridView();
  });

  function addNewPage(title) {
    playClickSfx(620);
    syncActiveCanvasToPage({ generateThumb: true });
    const num = state.deck.pages.length + 1;
    const active = getActivePage();
    const newPage = createEmptyPage(title || `Slide ${num}`, 'blank', active ? (active.bgColor || '#ffffff') : '#ffffff');
    state.deck.pages.splice(state.deck.activePageIndex + 1, 0, newPage);
    loadPageIntoCanvas(state.deck.activePageIndex + 1, { saveCurrent: false });
    saveHistorySnapshot({ rebuildFilmstrip: true });
    showToast(`Added Slide ${state.deck.activePageIndex + 1}`);
  }

  function duplicatePage(idx) {
    playClickSfx(600);
    syncActiveCanvasToPage({ generateThumb: true });
    const src = state.deck.pages[idx];
    if (!src) return;
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = 'page_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    copy.title = `${src.title} (Copy)`;
    state.deck.pages.splice(idx + 1, 0, copy);
    loadPageIntoCanvas(idx + 1, { saveCurrent: false });
    saveHistorySnapshot({ rebuildFilmstrip: true });
    showToast('Duplicated slide');
  }

  async function deletePage(idx) {
    if (state.deck.pages.length <= 1) {
      showToast('A deck needs at least 1 slide', 'warning');
      return;
    }
    const ok = await askConfirm('Delete Slide?', `Remove "${state.deck.pages[idx].title}" from this deck?`, 'Delete');
    if (!ok) return;
    playClickSfx(360);
    state.deck.pages.splice(idx, 1);
    const nextIdx = Math.min(state.deck.activePageIndex, state.deck.pages.length - 1);
    loadPageIntoCanvas(nextIdx, { saveCurrent: false });
    saveHistorySnapshot({ rebuildFilmstrip: true });
    showToast('Slide deleted');
  }

  /* -------------------------------------------------------------------------
     SPEAKER NOTES
     ------------------------------------------------------------------------- */
  function updateNotesInput() {
    const page = getActivePage();
    if (dom.notesInput && page) dom.notesInput.value = page.notes || '';
  }

  $('btn-toggle-notes').addEventListener('click', () => {
    dom.notesDrawer.classList.toggle('hidden');
  });
  $('btn-close-notes').addEventListener('click', () => {
    dom.notesDrawer.classList.add('hidden');
  });
  dom.notesInput.addEventListener('input', (e) => {
    const page = getActivePage();
    if (page) page.notes = e.target.value;
    if (state.setsLib) state.setsLib.markDirty();
  });

  /* -------------------------------------------------------------------------
     STARTER TEMPLATES & MULTI-SLIDE PRESENTATION DECKS
     ------------------------------------------------------------------------- */
  function buildTemplateObjects(templateKey, w, h) {
    const pink = getCssToken('--pink', '#FF6B9E');
    const blue = getCssToken('--blue', '#3B82F6');
    const orange = getCssToken('--orange', '#FF9F1C');
    const green = getCssToken('--green', '#4CAF50');
    const objs = [];

    if (templateKey === 'slide-title') {
      objs.push(
        new fabric.Rect({
          name: 'Hero Backdrop', left: 32, top: 32, width: w - 64, height: h - 64,
          rx: 28, ry: 28, fill: '#ffffff', stroke: '#18181b', strokeWidth: 4
        }),
        new fabric.Rect({
          name: 'Lesson Pill', left: 72, top: 76, width: 220, height: 42,
          rx: 21, ry: 21, fill: pink, stroke: '#18181b', strokeWidth: 3
        }),
        new fabric.IText('ENGLISH LESSON', {
          name: 'Tag Text', left: 96, top: 86, fontFamily: 'Fredoka', fontSize: 19,
          fontWeight: 'bold', fill: '#ffffff'
        }),
        new fabric.IText('Daily Routines & Habits', {
          name: 'Slide Title', left: 72, top: 150, fontFamily: 'Fredoka', fontSize: 56,
          fontWeight: 'bold', fill: '#18181b'
        }),
        new fabric.Textbox('Use Present Simple to describe what you do every morning, afternoon, and evening.', {
          name: 'Subtitle', left: 72, top: 235, width: 640, fontFamily: 'Nunito',
          fontSize: 24, fontWeight: '600', fill: '#52525b'
        }),
        new fabric.Rect({
          name: 'Footer Accent', left: 72, top: h - 108, width: 320, height: 46,
          rx: 14, ry: 14, fill: orange, stroke: '#18181b', strokeWidth: 3
        }),
        new fabric.IText('Grade 5  •  Unit 3  •  Warm-Up', {
          name: 'Meta Text', left: 92, top: h - 96, fontFamily: 'Fredoka', fontSize: 20,
          fontWeight: 'bold', fill: '#18181b'
        }),
        new fabric.Text('🚀', { name: 'Rocket Sticker', left: w - 180, top: h - 190, fontSize: 88 })
      );
    } else if (templateKey === 'slide-objectives') {
      objs.push(
        new fabric.Rect({
          name: 'Header Bar', left: 48, top: 36, width: w - 96, height: 68,
          rx: 18, ry: 18, fill: blue, stroke: '#18181b', strokeWidth: 3.5
        }),
        new fabric.IText("TODAY'S LEARNING GOALS", {
          name: 'Heading', left: 76, top: 53, fontFamily: 'Fredoka', fontSize: 30,
          fontWeight: 'bold', fill: '#ffffff'
        }),
        new fabric.Rect({
          name: 'Goal Card 1', left: 48, top: 132, width: w - 96, height: 96,
          rx: 18, ry: 18, fill: '#fdf2f8', stroke: '#18181b', strokeWidth: 3
        }),
        new fabric.IText('1. Identify 8 morning routine verbs (wake up, brush, eat).', {
          name: 'Goal 1', left: 80, top: 164, fontFamily: 'Nunito', fontSize: 24,
          fontWeight: 'bold', fill: '#18181b'
        }),
        new fabric.Rect({
          name: 'Goal Card 2', left: 48, top: 248, width: w - 96, height: 96,
          rx: 18, ry: 18, fill: '#f0fdf4', stroke: '#18181b', strokeWidth: 3
        }),
        new fabric.IText('2. Ask a partner: "What time do you...?"', {
          name: 'Goal 2', left: 80, top: 280, fontFamily: 'Nunito', fontSize: 24,
          fontWeight: 'bold', fill: '#18181b'
        }),
        new fabric.Rect({
          name: 'Goal Card 3', left: 48, top: 364, width: w - 96, height: 96,
          rx: 18, ry: 18, fill: '#fff7ed', stroke: '#18181b', strokeWidth: 3
        }),
        new fabric.IText('3. Complete the 3-question Quick Check together!', {
          name: 'Goal 3', left: 80, top: 396, fontFamily: 'Nunito', fontSize: 24,
          fontWeight: 'bold', fill: '#18181b'
        })
      );
    } else if (templateKey === 'slide-columns') {
      objs.push(
        new fabric.IText('Compare & Contrast', {
          name: 'Heading', left: 48, top: 32, fontFamily: 'Fredoka', fontSize: 36,
          fontWeight: 'bold', fill: '#18181b'
        }),
        new fabric.Rect({
          name: 'Left Card', left: 48, top: 96, width: 416, height: 396,
          rx: 22, ry: 22, fill: '#eff6ff', stroke: '#18181b', strokeWidth: 3.5
        }),
        new fabric.Rect({
          name: 'Left Badge', left: 72, top: 118, width: 170, height: 40,
          rx: 12, ry: 12, fill: blue, stroke: '#18181b', strokeWidth: 2.5
        }),
        new fabric.IText('I / You / We / They', {
          name: 'Left Title', left: 88, top: 127, fontFamily: 'Fredoka', fontSize: 18,
          fontWeight: 'bold', fill: '#ffffff'
        }),
        new fabric.Textbox('• I wake up at 6:00 AM.\n• We eat breakfast.\n• They walk to school.', {
          name: 'Left Body', left: 72, top: 182, width: 368, fontFamily: 'Nunito',
          fontSize: 23, fontWeight: 'bold', fill: '#18181b', lineHeight: 1.45
        }),
        new fabric.Rect({
          name: 'Right Card', left: 496, top: 96, width: 416, height: 396,
          rx: 22, ry: 22, fill: '#fdf2f8', stroke: '#18181b', strokeWidth: 3.5
        }),
        new fabric.Rect({
          name: 'Right Badge', left: 520, top: 118, width: 150, height: 40,
          rx: 12, ry: 12, fill: pink, stroke: '#18181b', strokeWidth: 2.5
        }),
        new fabric.IText('He / She / It (+s)', {
          name: 'Right Title', left: 536, top: 127, fontFamily: 'Fredoka', fontSize: 18,
          fontWeight: 'bold', fill: '#ffffff'
        }),
        new fabric.Textbox('• She wakes up at 6:00 AM.\n• He eats breakfast.\n• It runs fast!', {
          name: 'Right Body', left: 520, top: 182, width: 368, fontFamily: 'Nunito',
          fontSize: 23, fontWeight: 'bold', fill: '#18181b', lineHeight: 1.45
        })
      );
    } else if (templateKey === 'slide-quiz') {
      objs.push(
        new fabric.Rect({
          name: 'Quiz Pill', left: 48, top: 36, width: 190, height: 42,
          rx: 21, ry: 21, fill: green, stroke: '#18181b', strokeWidth: 3
        }),
        new fabric.IText('QUICK CHECK', {
          name: 'Quiz Tag', left: 78, top: 45, fontFamily: 'Fredoka', fontSize: 20,
          fontWeight: 'bold', fill: '#ffffff'
        }),
        new fabric.Textbox('Which sentence is correct for "She"?', {
          name: 'Question', left: 48, top: 98, width: w - 96, fontFamily: 'Fredoka',
          fontSize: 40, fontWeight: 'bold', fill: '#18181b'
        }),
        new fabric.Rect({
          name: 'Option A', left: 48, top: 210, width: 416, height: 116,
          rx: 18, ry: 18, fill: '#fff7ed', stroke: '#18181b', strokeWidth: 3
        }),
        new fabric.IText('A. She brush her teeth.', {
          name: 'Option A Text', left: 76, top: 252, fontFamily: 'Nunito', fontSize: 24, fontWeight: 'bold', fill: '#18181b'
        }),
        new fabric.Rect({
          name: 'Option B', left: 496, top: 210, width: 416, height: 116,
          rx: 18, ry: 18, fill: '#f0fdf4', stroke: '#18181b', strokeWidth: 3
        }),
        new fabric.IText('B. She brushes her teeth.', {
          name: 'Option B Text', left: 524, top: 252, fontFamily: 'Nunito', fontSize: 24, fontWeight: 'bold', fill: '#18181b'
        }),
        new fabric.Rect({
          name: 'Option C', left: 48, top: 354, width: 416, height: 116,
          rx: 18, ry: 18, fill: '#eff6ff', stroke: '#18181b', strokeWidth: 3
        }),
        new fabric.IText('C. She brushing her teeth.', {
          name: 'Option C Text', left: 76, top: 396, fontFamily: 'Nunito', fontSize: 24, fontWeight: 'bold', fill: '#18181b'
        }),
        new fabric.Rect({
          name: 'Option D', left: 496, top: 354, width: 416, height: 116,
          rx: 18, ry: 18, fill: '#fdf2f8', stroke: '#18181b', strokeWidth: 3
        }),
        new fabric.IText('D. She to brush her teeth.', {
          name: 'Option D Text', left: 524, top: 396, fontFamily: 'Nunito', fontSize: 24, fontWeight: 'bold', fill: '#18181b'
        })
      );
    } else if (templateKey === 'flashcard') {
      objs.push(
        new fabric.Rect({
          name: 'Card Frame', left: 40, top: 40, width: w - 80, height: h - 80,
          rx: 28, ry: 28, fill: '#ffffff', stroke: '#18181b', strokeWidth: 5
        }),
        new fabric.Rect({
          name: 'Category Pill', left: 76, top: 72, width: 170, height: 38,
          rx: 19, ry: 19, fill: pink, stroke: '#18181b', strokeWidth: 2.5
        }),
        new fabric.IText('NOUN / FRUIT', {
          name: 'Category Label', left: 102, top: 81, fontFamily: 'Fredoka', fontSize: 17, fontWeight: 'bold', fill: '#ffffff'
        }),
        new fabric.Text('🍎', { name: 'Apple Sticker', left: w / 2 - 65, top: 155, fontSize: 130 }),
        new fabric.IText('APPLE', {
          name: 'Main Word', left: w / 2 - 110, top: 335, fontFamily: 'Fredoka', fontSize: 64, fontWeight: 'bold', fill: '#18181b'
        }),
        new fabric.IText('/ˈæp.əl/  —  "She eats a crunchy red apple."', {
          name: 'Pronunciation', left: 150, top: 430, fontFamily: 'Nunito', fontSize: 22, fontWeight: 'bold', fill: '#52525b'
        })
      );
    } else if (templateKey === 'worksheet') {
      objs.push(
        new fabric.Rect({
          name: 'Header Banner', left: 36, top: 36, width: w - 72, height: 84,
          rx: 18, ry: 18, fill: blue, stroke: '#18181b', strokeWidth: 3.5
        }),
        new fabric.IText('MATCH & DRAW WORKSHEET', {
          name: 'Worksheet Title', left: 60, top: 56, fontFamily: 'Fredoka', fontSize: 28, fontWeight: 'bold', fill: '#ffffff'
        }),
        new fabric.IText('Name: ______________________   Date: __________', {
          name: 'Name Field', left: 40, top: 140, fontFamily: 'Nunito', fontSize: 18, fontWeight: 'bold', fill: '#18181b'
        }),
        new fabric.Rect({
          name: 'Draw Box', left: 40, top: 190, width: w - 80, height: 220,
          rx: 18, ry: 18, fill: '#f8fafc', stroke: '#18181b', strokeWidth: 3
        }),
        new fabric.IText('Draw your favorite classroom object here:', {
          name: 'Prompt', left: 60, top: 208, fontFamily: 'Nunito', fontSize: 16, fontWeight: 'bold', fill: '#64748b'
        }),
        new fabric.Rect({
          name: 'Write Box', left: 40, top: 440, width: w - 80, height: 410,
          rx: 18, ry: 18, fill: '#ffffff', stroke: '#18181b', strokeWidth: 3
        }),
        new fabric.IText('Write 3 sentences about your drawing:', {
          name: 'Write Prompt', left: 60, top: 462, fontFamily: 'Fredoka', fontSize: 20, fontWeight: 'bold', fill: '#18181b'
        })
      );
    } else if (templateKey === 'poster') {
      objs.push(
        new fabric.Rect({
          name: 'Poster Border', left: 28, top: 28, width: w - 56, height: h - 56,
          rx: 28, ry: 28, fill: '#fffbeb', stroke: '#18181b', strokeWidth: 5
        }),
        new fabric.Rect({
          name: 'Poster Banner', left: 60, top: 56, width: w - 120, height: 80,
          rx: 20, ry: 20, fill: orange, stroke: '#18181b', strokeWidth: 4
        }),
        new fabric.IText('OUR CLASSROOM RULES', {
          name: 'Poster Title', left: 120, top: 76, fontFamily: 'Fredoka', fontSize: 38, fontWeight: 'bold', fill: '#18181b'
        }),
        new fabric.Textbox('1. Listen when others speak\n2. Raise your hand to share\n3. Always try your best!\n4. Be kind and helpful', {
          name: 'Rules List', left: 80, top: 185, width: w - 160, fontFamily: 'Fredoka',
          fontSize: 34, fontWeight: 'bold', fill: '#18181b', lineHeight: 1.55
        }),
        new fabric.Text('⭐', { name: 'Star', left: w - 150, top: h - 160, fontSize: 78 })
      );
    }
    return objs;
  }

  function renderObjectsToFabricJson(objs, bgColor = '#ffffff') {
    return {
      version: '5.3.1',
      objects: objs.map((o) => (typeof o.toObject === 'function' ? o.toObject(FABRIC_PROPS) : o)),
      background: bgColor
    };
  }

  function buildLessonDeckObj() {
    const { width: w, height: h } = PRESETS.slide;
    const slidesSpec = [
      { key: 'slide-title', title: 'Title Slide', notes: 'Welcome students! Ask what they did before coming to school today.' },
      { key: 'slide-objectives', title: 'Learning Goals', notes: 'Read the 3 goals aloud together with the class.' },
      { key: 'slide-columns', title: 'Grammar Compare', notes: 'Highlight the +s ending for He/She/It!' },
      { key: 'slide-quiz', title: 'Quick Check', notes: 'Answer key: B. She brushes her teeth.' }
    ];

    return {
      version: 2,
      preset: 'slide',
      transition: 'fade',
      activePageIndex: 0,
      pages: slidesSpec.map((spec, idx) => ({
        id: `page_deck_${Date.now()}_${idx}`,
        title: spec.title,
        bgType: 'blank',
        bgColor: '#ffffff',
        notes: spec.notes,
        thumbnail: '',
        fabric: renderObjectsToFabricJson(buildTemplateObjects(spec.key, w, h))
      }))
    };
  }

  function loadLessonDeck() {
    playClickSfx(620);
    loadDeckObject(buildLessonDeckObj(), { recordHistory: true });
    showToast('Loaded 4-Slide Lesson Deck!');
  }

  function loadSingleTemplate(templateKey) {
    playClickSfx(560);
    const insertAsNew = $('chk-template-new-page').checked;
    const targetPreset = TEMPLATE_PRESET_MAP[templateKey] || 'slide';
    if (!insertAsNew) applyArtboardDimensions(targetPreset, true);
    const { width: w, height: h } = getBaseSize();
    const objs = buildTemplateObjects(templateKey, w, h);

    if (insertAsNew) {
      syncActiveCanvasToPage({ generateThumb: true });
      const newPage = createEmptyPage(templateKey.replace('slide-', '').toUpperCase(), 'blank', '#ffffff');
      newPage.fabric = renderObjectsToFabricJson(objs);
      state.deck.pages.splice(state.deck.activePageIndex + 1, 0, newPage);
      loadPageIntoCanvas(state.deck.activePageIndex + 1, { saveCurrent: false });
      saveHistorySnapshot({ rebuildFilmstrip: true });
      showToast('Added template as new slide');
    } else {
      state.isRestoring = true;
      canvas.clear();
      const page = getActivePage();
      if (page) {
        page.bgType = 'blank';
        page.bgColor = '#ffffff';
      }
      applyCanvasBackground('blank', '#ffffff', canvas, () => {
        objs.forEach((o) => canvas.add(o));
        applyCanvaControlStyle();
        updateBgStyleButtons('blank', '#ffffff');
        canvas.requestRenderAll();
        state.isRestoring = false;
        saveHistorySnapshot({ rebuildFilmstrip: true });
        showToast('Applied layout');
      });
    }
  }

  document.querySelectorAll('.deck-card').forEach((btn) => {
    btn.addEventListener('click', loadLessonDeck);
  });
  document.querySelectorAll('.tpl-card').forEach((btn) => {
    btn.addEventListener('click', () => loadSingleTemplate(btn.dataset.template));
  });

  /* -------------------------------------------------------------------------
     COLLAPSIBLE LEFT TOOL RAIL (Canva toggle behavior)
     ------------------------------------------------------------------------- */
  function openLeftTab(tab) {
    if (tab !== 'draw' && canvas.isDrawingMode) setDrawingMode(false);
    const isSameOpen = state.activeLeftTab === tab && !dom.leftDrawer.classList.contains('collapsed');
    if (isSameOpen) {
      dom.leftDrawer.classList.add('collapsed');
      document.querySelectorAll('.tool-tab-btn').forEach((b) => b.classList.remove('active'));
      setTimeout(fitZoomToViewport, 20);
      return;
    }

    state.activeLeftTab = tab;
    dom.leftDrawer.classList.remove('collapsed');
    if (dom.leftDrawerTitle) dom.leftDrawerTitle.textContent = DRAWER_TITLES[tab] || tab;

    document.querySelectorAll('.tool-tab-btn').forEach((b) => {
      const match = b.dataset.tab === tab;
      b.classList.toggle('active', match);
      b.classList.toggle('border-transparent', !match);
    });
    document.querySelectorAll('.tool-panel').forEach((p) => p.classList.add('hidden'));
    const panel = $(`panel-${tab}`);
    if (panel) panel.classList.remove('hidden');
    setTimeout(fitZoomToViewport, 20);
  }

  document.querySelectorAll('.tool-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      playClickSfx(500);
      openLeftTab(btn.dataset.tab);
    });
  });

  $('btn-collapse-drawer').addEventListener('click', () => {
    dom.leftDrawer.classList.add('collapsed');
    document.querySelectorAll('.tool-tab-btn').forEach((b) => b.classList.remove('active'));
    setTimeout(fitZoomToViewport, 20);
  });

  /* -------------------------------------------------------------------------
     ELEMENT CREATORS & SEARCHABLE STICKERS
     ------------------------------------------------------------------------- */
  function centerAndSelect(obj) {
    const { width: baseW, height: baseH } = getBaseSize();
    canvas.add(obj);
    obj.setPositionByOrigin(new fabric.Point(baseW / 2, baseH / 2), 'center', 'center');
    obj.setCoords();
    canvas.setActiveObject(obj);
    canvas.requestRenderAll();
  }

  // Text & Combos
  $('btn-add-h1').addEventListener('click', () => {
    playClickSfx(600);
    centerAndSelect(new fabric.IText('Big Heading', {
      name: 'Heading', fontFamily: 'Fredoka', fontSize: 52, fontWeight: 'bold', fill: '#18181b'
    }));
  });
  $('btn-add-h2').addEventListener('click', () => {
    playClickSfx(580);
    centerAndSelect(new fabric.IText('Subheading Text', {
      name: 'Subheading', fontFamily: 'Fredoka', fontSize: 30, fontWeight: 'bold', fill: '#18181b'
    }));
  });
  $('btn-add-body').addEventListener('click', () => {
    playClickSfx(540);
    centerAndSelect(new fabric.Textbox('Double-click to edit this paragraph for your students.', {
      name: 'Body Text', width: 380, fontFamily: 'Nunito', fontSize: 20, fontWeight: '600', fill: '#27272a'
    }));
  });
  $('btn-add-pill').addEventListener('click', () => {
    playClickSfx(620);
    const pillBg = new fabric.Rect({
      width: 220, height: 48, rx: 24, ry: 24,
      fill: getCssToken('--orange', '#FF9F1C'), stroke: '#18181b', strokeWidth: 3,
      originX: 'center', originY: 'center'
    });
    const pillTxt = new fabric.IText('KEY POINT', {
      fontFamily: 'Fredoka', fontSize: 20, fontWeight: 'bold', fill: '#18181b',
      originX: 'center', originY: 'center'
    });
    centerAndSelect(new fabric.Group([pillBg, pillTxt], { name: 'Key Point Badge' }));
  });
  $('btn-combo-title').addEventListener('click', () => {
    playClickSfx(620);
    const title = new fabric.IText('UNIT TITLE', {
      fontFamily: 'Fredoka', fontSize: 44, fontWeight: 'bold',
      fill: getCssToken('--pink', '#FF6B9E'), originX: 'center', originY: 'center', top: -18
    });
    const sub = new fabric.IText('Double-click or ungroup to edit subtitle', {
      fontFamily: 'Nunito', fontSize: 20, fontWeight: '700',
      fill: '#52525b', originX: 'center', originY: 'center', top: 24
    });
    centerAndSelect(new fabric.Group([title, sub], { name: 'Title Combo' }));
  });
  $('btn-combo-quote').addEventListener('click', () => {
    playClickSfx(620);
    const bar = new fabric.Rect({
      width: 8, height: 96, rx: 4, ry: 4, fill: getCssToken('--blue', '#3B82F6'),
      originX: 'left', originY: 'center', left: -170, top: 0
    });
    const q = new fabric.Textbox('"Learning is a treasure that follows you everywhere."', {
      width: 330, fontFamily: 'Fredoka', fontSize: 22, fontStyle: 'italic',
      fill: '#18181b', originX: 'left', originY: 'center', left: -148, top: -10
    });
    const by = new fabric.IText('— Class Speaker', {
      fontFamily: 'Nunito', fontSize: 14, fontWeight: 'bold',
      fill: '#64748b', originX: 'left', originY: 'center', left: -148, top: 34
    });
    centerAndSelect(new fabric.Group([bar, q, by], { name: 'Quote Card' }));
  });
  $('btn-combo-vocab').addEventListener('click', () => {
    playClickSfx(620);
    const bg = new fabric.Rect({
      width: 280, height: 100, rx: 18, ry: 18, fill: '#eff6ff',
      stroke: '#18181b', strokeWidth: 3, originX: 'center', originY: 'center'
    });
    const word = new fabric.IText('CURIOUS', {
      fontFamily: 'Fredoka', fontSize: 30, fontWeight: 'bold',
      fill: getCssToken('--blue', '#3B82F6'), originX: 'center', originY: 'center', top: -14
    });
    const ipa = new fabric.IText('/ˈkjʊə.ri.əs/ • adj.', {
      fontFamily: 'JetBrains Mono', fontSize: 14, fontWeight: '600',
      fill: '#52525b', originX: 'center', originY: 'center', top: 22
    });
    centerAndSelect(new fabric.Group([bg, word, ipa], { name: 'Vocab Card' }));
  });

  // Shapes
  $('btn-shape-rect').addEventListener('click', () => {
    playClickSfx(540);
    centerAndSelect(new fabric.Rect({
      name: 'Card', width: 200, height: 130, rx: 18, ry: 18,
      fill: getCssToken('--blue', '#3B82F6'), stroke: '#18181b', strokeWidth: 3
    }));
  });
  $('btn-shape-circle').addEventListener('click', () => {
    playClickSfx(540);
    centerAndSelect(new fabric.Circle({
      name: 'Circle', radius: 68,
      fill: getCssToken('--pink', '#FF6B9E'), stroke: '#18181b', strokeWidth: 3
    }));
  });
  $('btn-shape-triangle').addEventListener('click', () => {
    playClickSfx(540);
    centerAndSelect(new fabric.Triangle({
      name: 'Triangle', width: 136, height: 120,
      fill: getCssToken('--orange', '#FF9F1C'), stroke: '#18181b', strokeWidth: 3
    }));
  });
  $('btn-shape-star').addEventListener('click', () => {
    playClickSfx(620);
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 66 : 28;
      const angle = (Math.PI / 5) * i - Math.PI / 2;
      pts.push({ x: r * Math.cos(angle), y: r * Math.sin(angle) });
    }
    centerAndSelect(new fabric.Polygon(pts, {
      name: 'Star', fill: '#FACC15', stroke: '#18181b', strokeWidth: 3
    }));
  });
  $('btn-shape-diamond').addEventListener('click', () => {
    playClickSfx(560);
    centerAndSelect(new fabric.Polygon([
      { x: 0, y: -64 }, { x: 64, y: 0 }, { x: 0, y: 64 }, { x: -64, y: 0 }
    ], {
      name: 'Diamond', fill: getCssToken('--pink', '#FF6B9E'), stroke: '#18181b', strokeWidth: 3
    }));
  });
  $('btn-shape-pill').addEventListener('click', () => {
    playClickSfx(560);
    centerAndSelect(new fabric.Rect({
      name: 'Pill', width: 180, height: 54, rx: 27, ry: 27,
      fill: getCssToken('--orange', '#FF9F1C'), stroke: '#18181b', strokeWidth: 3
    }));
  });
  $('btn-shape-arrow').addEventListener('click', () => {
    playClickSfx(560);
    centerAndSelect(new fabric.Path('M 0 22 L 90 22 L 90 0 L 140 36 L 90 72 L 90 50 L 0 50 Z', {
      name: 'Arrow', fill: getCssToken('--green', '#4CAF50'), stroke: '#18181b', strokeWidth: 3
    }));
  });
  $('btn-shape-line').addEventListener('click', () => {
    playClickSfx(520);
    centerAndSelect(new fabric.Rect({
      name: 'Divider Line', width: 360, height: 6, rx: 3, ry: 3,
      fill: '#18181b', strokeWidth: 0
    }));
  });
  $('btn-shape-bubble').addEventListener('click', () => {
    playClickSfx(580);
    centerAndSelect(new fabric.Path('M 20 0 H 180 A 20 20 0 0 1 200 20 V 90 A 20 20 0 0 1 180 110 H 80 L 45 142 L 52 110 H 20 A 20 20 0 0 1 0 90 V 20 A 20 20 0 0 1 20 0 Z', {
      name: 'Speech Bubble', fill: '#ffffff', stroke: '#18181b', strokeWidth: 3.5
    }));
  });

  // Stickers Grid (DocumentFragment + Event Delegation + Live Search)
  function renderStickers(filter = '') {
    if (!dom.stickersGrid) return;
    const q = filter.trim().toLowerCase();
    const frag = document.createDocumentFragment();
    for (let i = 0; i < STICKERS.length; i++) {
      const st = STICKERS[i];
      if (q && !`${st.label} ${st.kw}`.toLowerCase().includes(q)) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-chunky h-10 bg-[var(--surface-muted)] text-xl flex items-center justify-center hover:bg-[var(--card)]';
      btn.title = st.label;
      btn.dataset.emoji = st.emoji;
      btn.dataset.label = st.label;
      btn.textContent = st.emoji;
      frag.appendChild(btn);
    }
    dom.stickersGrid.replaceChildren(frag);
  }

  if (dom.stickersGrid) {
    dom.stickersGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-emoji]');
      if (!btn) return;
      playClickSfx(640);
      centerAndSelect(new fabric.Text(btn.dataset.emoji, {
        name: `${btn.dataset.label} Sticker`, fontSize: 80
      }));
    });
  }

  if (dom.elementSearch) {
    dom.elementSearch.addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      renderStickers(q);
      let anyShape = false;
      document.querySelectorAll('#shapes-section .element-item').forEach((btn) => {
        const show = !q || (btn.dataset.keywords || '').includes(q) || btn.textContent.toLowerCase().includes(q);
        btn.classList.toggle('hidden', !show);
        if (show) anyShape = true;
      });
      if (dom.shapesSection) dom.shapesSection.classList.toggle('hidden', !anyShape);
    });
  }

  /* -------------------------------------------------------------------------
     IMAGES: UPLOAD, DRAG-DROP, CLIPBOARD PASTE & MEDIA MANAGER
     ------------------------------------------------------------------------- */
  function insertImageFromUrl(src) {
    if (!src) return;
    const resolved = (window.KlassKitMediaInput && typeof window.KlassKitMediaInput.resolveUrl === 'function')
      ? window.KlassKitMediaInput.resolveUrl(src)
      : src;

    fabric.Image.fromURL(resolved, (img) => {
      if (!img) {
        showToast('Could not load image', 'error');
        return;
      }
      const { width: baseW, height: baseH } = getBaseSize();
      const maxDim = Math.min(baseW, baseH) * 0.55;
      if (img.width > maxDim || img.height > maxDim) img.scaleToWidth(maxDim);
      img.set({ name: 'Image' });
      centerAndSelect(img);
      showToast('Image added to slide');
    }, { crossOrigin: 'anonymous' });
  }

  function handleImageFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (ev) => insertImageFromUrl(ev.target.result);
    reader.readAsDataURL(file);
  }

  $('input-upload-image').addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) handleImageFile(e.target.files[0]);
    e.target.value = '';
  });

  $('btn-media-library').addEventListener('click', async () => {
    if (!window.MediaManager || typeof window.MediaManager.pick !== 'function') {
      showToast('Media Library not loaded', 'warning');
      return;
    }
    const picked = await window.MediaManager.pick({ title: 'Insert from Media Library' });
    if (picked) insertImageFromUrl(Array.isArray(picked) ? picked[0] : picked);
  });

  if (dom.artboardStage) {
    dom.artboardStage.addEventListener('dragover', (e) => e.preventDefault());
    dom.artboardStage.addEventListener('drop', (e) => {
      e.preventDefault();
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleImageFile(e.dataTransfer.files[0]);
      }
    });
  }

  window.addEventListener('paste', (e) => {
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          handleImageFile(file);
          break;
        }
      }
    }
  });

  /* -------------------------------------------------------------------------
     FREEHAND DRAW (Marker / Highlighter / Fine Pen)
     ------------------------------------------------------------------------- */
  function configureActiveBrush() {
    if (!canvas.freeDrawingBrush) canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
    if (state.brushType === 'highlighter') {
      canvas.freeDrawingBrush.color = hexToRgba(state.brushColor, 0.36);
      canvas.freeDrawingBrush.width = Math.max(12, state.brushSize * 2);
    } else if (state.brushType === 'fine') {
      canvas.freeDrawingBrush.color = state.brushColor;
      canvas.freeDrawingBrush.width = Math.max(2, Math.round(state.brushSize * 0.5));
    } else {
      canvas.freeDrawingBrush.color = state.brushColor;
      canvas.freeDrawingBrush.width = state.brushSize;
    }
  }

  function setDrawingMode(enabled) {
    canvas.isDrawingMode = enabled;
    const btn = $('btn-toggle-draw');
    const lbl = $('draw-mode-label');
    if (enabled) {
      configureActiveBrush();
      btn.classList.remove('bg-[var(--green)]', 'text-[var(--on-green)]');
      btn.classList.add('bg-[var(--pink)]', 'text-[var(--on-pink)]');
      lbl.textContent = 'Stop Drawing (Select)';
    } else {
      btn.classList.remove('bg-[var(--pink)]', 'text-[var(--on-pink)]');
      btn.classList.add('bg-[var(--green)]', 'text-[var(--on-green)]');
      lbl.textContent = 'Enable Marker Mode';
    }
  }

  $('btn-toggle-draw').addEventListener('click', () => {
    playClickSfx(560);
    setDrawingMode(!canvas.isDrawingMode);
  });

  document.querySelectorAll('.brush-type-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.brushType = btn.dataset.brush;
      document.querySelectorAll('.brush-type-btn').forEach((b) => {
        const match = b.dataset.brush === state.brushType;
        b.classList.toggle('bg-[var(--blue)]', match);
        b.classList.toggle('text-[var(--on-blue)]', match);
        b.classList.toggle('bg-[var(--surface-muted)]', !match);
      });
      configureActiveBrush();
    });
  });

  $('brush-size-slider').addEventListener('input', (e) => {
    state.brushSize = Number(e.target.value);
    $('brush-size-label').textContent = `${state.brushSize}px`;
    configureActiveBrush();
  });

  $('input-brush-color').addEventListener('input', (e) => {
    state.brushColor = e.target.value;
    rememberColor(state.brushColor);
    configureActiveBrush();
  });

  /* -------------------------------------------------------------------------
     PAPER STYLE & SLIDE BACKGROUND COLOR
     ------------------------------------------------------------------------- */
  function updateBgStyleButtons(bgType, bgColor = '#ffffff') {
    document.querySelectorAll('.bg-style-btn').forEach((b) => {
      const isMatch = b.dataset.bg === bgType;
      b.classList.toggle('bg-[var(--blue)]', isMatch);
      b.classList.toggle('text-[var(--on-blue)]', isMatch);
      if (b.classList.contains('paper-swatch-card')) {
        b.classList.toggle('bg-[var(--surface-muted)]', !isMatch);
      }
    });
    if (dom.ctxBgColorDot) dom.ctxBgColorDot.style.background = bgColor;
    const bgNative = $('input-canvas-bg-color');
    if (bgNative && /^#[0-9a-f]{6}$/i.test(bgColor)) bgNative.value = bgColor;
  }

  function setArtboardBackground(bgType, bgColorOverride) {
    const page = getActivePage();
    if (!page) return;
    const nextType = bgType || page.bgType || 'blank';
    const nextColor = bgColorOverride || page.bgColor || '#ffffff';
    page.bgType = nextType;
    page.bgColor = nextColor;
    updateBgStyleButtons(nextType, nextColor);
    applyCanvasBackground(nextType, nextColor, canvas, () => {
      saveHistorySnapshot();
    });
  }

  document.querySelectorAll('.bg-style-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      playClickSfx(500);
      setArtboardBackground(btn.dataset.bg);
    });
  });

  $('input-canvas-bg-color').addEventListener('input', (e) => {
    const col = e.target.value;
    rememberColor(col);
    setArtboardBackground(undefined, col);
  });

  $('btn-bg-apply-all').addEventListener('click', () => {
    const page = getActivePage();
    if (!page) return;
    const bgType = page.bgType || 'blank';
    const bgColor = page.bgColor || '#ffffff';
    state.deck.pages.forEach((p) => {
      p.bgType = bgType;
      p.bgColor = bgColor;
      if (p.fabric) p.fabric.background = bgColor;
    });
    saveHistorySnapshot({ rebuildFilmstrip: true });
    showToast('Applied paper style to all slides');
  });

  /* -------------------------------------------------------------------------
     REUSABLE COLOR POPOVER & OPACITY POPOVER
     ------------------------------------------------------------------------- */
  function getSwatchPalette() {
    return [...getThemeAccentColors(), ...CURATED_SWATCHES];
  }

  function renderSidebarSwatches() {
    const accents = [...getThemeAccentColors(), '#FACC15', '#A855F7', '#18181B', '#FFFFFF'];
    if (dom.brushColorsGrid) {
      const frag = document.createDocumentFragment();
      accents.forEach((col) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'w-6 h-6 rounded-full border-2 border-[var(--line)] hover:scale-110 transition';
        b.style.background = col;
        b.dataset.color = col;
        b.title = col;
        frag.appendChild(b);
      });
      dom.brushColorsGrid.replaceChildren(frag);
    }

    if (dom.canvasBgSwatches) {
      const bgCols = ['#FFFFFF', '#F8FAFC', '#FEFCE8', '#FFF7ED', '#FDF2F8', '#EFF6FF', '#F0FDF4', '#F5F3FF', '#1E293B', '#18181B'];
      const frag = document.createDocumentFragment();
      bgCols.forEach((col) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'w-7 h-7 rounded-lg border-2 border-[var(--line)] hover:scale-110 transition';
        b.style.background = col;
        b.dataset.color = col;
        b.title = col;
        frag.appendChild(b);
      });
      dom.canvasBgSwatches.replaceChildren(frag);
    }
  }

  if (dom.brushColorsGrid) {
    dom.brushColorsGrid.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-color]');
      if (!b) return;
      playClickSfx(580);
      state.brushColor = b.dataset.color;
      configureActiveBrush();
    });
  }

  if (dom.canvasBgSwatches) {
    dom.canvasBgSwatches.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-color]');
      if (!b) return;
      playClickSfx(540);
      rememberColor(b.dataset.color);
      setArtboardBackground(undefined, b.dataset.color);
    });
  }

  function applyColorToTarget(color) {
    if (!color) return;
    if (color !== 'transparent') rememberColor(color);
    const target = state.colorTarget;
    if (target === 'canvas-bg') {
      if (color === 'transparent') return;
      setArtboardBackground(undefined, color);
      return;
    }
    const obj = canvas.getActiveObject();
    if (!obj) return;
    if (target === 'fill') {
      obj.set('fill', color);
    } else if (target === 'stroke') {
      obj.set('stroke', color);
      if (color !== 'transparent' && !obj.strokeWidth) {
        obj.set('strokeWidth', 3);
        if (dom.propStrokeWidth) dom.propStrokeWidth.value = '3';
        if (dom.propStrokeLabel) dom.propStrokeLabel.textContent = '3px';
      }
    }
    canvas.requestRenderAll();
    updateInspector();
    scheduleHistorySnapshot(120);
  }

  function openColorPopover(anchorEl, target) {
    state.colorTarget = target;
    dom.opacityPopover.classList.add('hidden');
    const titleMap = {
      fill: 'Fill / Text Color',
      stroke: 'Border Color',
      'canvas-bg': 'Slide Background'
    };
    dom.colorPopoverTitle.textContent = titleMap[target] || 'Color';

    const page = getActivePage();
    const obj = canvas.getActiveObject();
    let current = '#18181b';
    if (target === 'canvas-bg') current = (page && page.bgColor) || '#ffffff';
    else if (obj && target === 'fill' && typeof obj.fill === 'string') current = obj.fill;
    else if (obj && target === 'stroke' && typeof obj.stroke === 'string') current = obj.stroke;

    dom.colorPopoverHex.textContent = String(current).toUpperCase();
    if (/^#[0-9a-f]{6}$/i.test(current)) dom.colorPopoverNative.value = current;

    // Render recent colors
    if (state.recentColors.length) {
      dom.colorRecentWrap.classList.remove('hidden');
      const rFrag = document.createDocumentFragment();
      state.recentColors.forEach((col) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'w-6 h-6 rounded-md border-2 border-[var(--line)] hover:scale-110 transition';
        btn.style.background = col;
        btn.dataset.swatch = col;
        btn.title = col;
        rFrag.appendChild(btn);
      });
      dom.colorRecentGrid.replaceChildren(rFrag);
    } else {
      dom.colorRecentWrap.classList.add('hidden');
    }

    // Render palette + optional transparent swatch
    const pFrag = document.createDocumentFragment();
    const swatches = getSwatchPalette();
    swatches.forEach((col) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'w-7 h-7 rounded-lg border-2 border-[var(--line)] hover:scale-110 transition';
      btn.style.background = col;
      btn.dataset.swatch = col;
      btn.title = col;
      pFrag.appendChild(btn);
    });
    if (target !== 'canvas-bg') {
      const noneBtn = document.createElement('button');
      noneBtn.type = 'button';
      noneBtn.className = 'w-7 h-7 rounded-lg border-2 border-[var(--line)] swatch-transparent hover:scale-110 transition';
      noneBtn.dataset.swatch = 'transparent';
      noneBtn.title = 'Transparent';
      pFrag.appendChild(noneBtn);
    }
    dom.colorPaletteGrid.replaceChildren(pFrag);

    const rect = anchorEl.getBoundingClientRect();
    dom.colorPopover.classList.remove('hidden');
    const popW = 240;
    const left = Math.max(8, Math.min(window.innerWidth - popW - 8, rect.left));
    dom.colorPopover.style.top = `${Math.round(rect.bottom + 6)}px`;
    dom.colorPopover.style.left = `${Math.round(left)}px`;
  }

  dom.colorPopover.addEventListener('click', (e) => {
    e.stopPropagation();
    const sw = e.target.closest('button[data-swatch]');
    if (!sw) return;
    playClickSfx(580);
    const col = sw.dataset.swatch;
    dom.colorPopoverHex.textContent = col.toUpperCase();
    applyColorToTarget(col);
  });

  dom.colorPopoverNative.addEventListener('input', (e) => {
    const col = e.target.value;
    dom.colorPopoverHex.textContent = col.toUpperCase();
    applyColorToTarget(col);
  });

  document.querySelectorAll('.ctx-swatch-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const target = btn.dataset.colorTarget;
      const isSameOpen = !dom.colorPopover.classList.contains('hidden') && state.colorTarget === target;
      if (isSameOpen) dom.colorPopover.classList.add('hidden');
      else openColorPopover(btn, target);
    });
  });

  $('btn-ctx-opacity').addEventListener('click', (e) => {
    e.stopPropagation();
    dom.colorPopover.classList.add('hidden');
    const isOpen = !dom.opacityPopover.classList.contains('hidden');
    if (isOpen) {
      dom.opacityPopover.classList.add('hidden');
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    dom.opacityPopover.classList.remove('hidden');
    const left = Math.max(8, Math.min(window.innerWidth - 216, rect.left));
    dom.opacityPopover.style.top = `${Math.round(rect.bottom + 6)}px`;
    dom.opacityPopover.style.left = `${Math.round(left)}px`;
  });

  dom.opacityPopover.addEventListener('click', (e) => e.stopPropagation());

  function closePopovers() {
    dom.colorPopover.classList.add('hidden');
    dom.opacityPopover.classList.add('hidden');
    dom.contextMenu.classList.add('hidden');
  }
  document.addEventListener('click', closePopovers);

  /* -------------------------------------------------------------------------
     CONTEXTUAL TOP TOOLBAR, FLOATING PILL & POSITION/LAYERS DRAWER
     ------------------------------------------------------------------------- */
  function positionFloatingBar() {
    const obj = canvas.getActiveObject();
    if (!obj || state.pres.active || state.isPanning) {
      dom.floatingBar.classList.add('hidden');
      return;
    }
    const rect = obj.getBoundingRect(false, true);
    const barW = 136;
    const centerX = Math.max(barW / 2 + 4, Math.min(canvas.getWidth() - barW / 2 - 4, rect.left + rect.width / 2));
    const aboveTop = rect.top - 48;
    const topY = aboveTop > 6 ? aboveTop : rect.top + rect.height + 36;
    dom.floatingBar.style.left = `${Math.round(centerX)}px`;
    dom.floatingBar.style.top = `${Math.round(topY)}px`;
    dom.floatingBar.classList.remove('hidden');
  }

  function updatePositionMetrics() {
    const obj = canvas.getActiveObject();
    if (!obj) {
      if (dom.metricX) dom.metricX.textContent = '—';
      if (dom.metricY) dom.metricY.textContent = '—';
      if (dom.metricW) dom.metricW.textContent = '—';
      if (dom.metricH) dom.metricH.textContent = '—';
      return;
    }
    const b = obj.getBoundingRect(true, true);
    dom.metricX.textContent = Math.round(b.left);
    dom.metricY.textContent = Math.round(b.top);
    dom.metricW.textContent = Math.round(b.width);
    dom.metricH.textContent = Math.round(b.height);
  }

  function updateInspector() {
    const obj = canvas.getActiveObject();
    if (!obj) {
      dom.ctxCanvas.classList.remove('hidden');
      dom.ctxText.classList.add('hidden');
      dom.ctxShape.classList.add('hidden');
      dom.ctxImage.classList.add('hidden');
      dom.ctxShared.classList.add('hidden');
      dom.ctxTypeBadge.textContent = 'Canvas';
      dom.floatingBar.classList.add('hidden');
      updatePositionMetrics();
      refreshLayersPanel();
      return;
    }

    const isText = obj.type === 'i-text' || obj.type === 'textbox' || obj.type === 'text';
    const isImage = obj.type === 'image';
    const isRect = obj.type === 'rect';
    const isGroupOrMulti = obj.type === 'group' || obj.type === 'activeSelection';

    dom.ctxCanvas.classList.add('hidden');
    dom.ctxShared.classList.remove('hidden');
    dom.ctxText.classList.toggle('hidden', !isText);
    dom.ctxImage.classList.toggle('hidden', !isImage);
    dom.ctxShape.classList.toggle('hidden', isText || isImage || obj.type === 'activeSelection');
    dom.ctxTypeBadge.textContent = obj.name || obj.type;

    // Group button visible only when actionable
    dom.btnObjGroup.classList.toggle('hidden', !isGroupOrMulti);
    dom.btnObjGroup.classList.toggle('flex', isGroupOrMulti);
    if (isGroupOrMulti) {
      dom.btnObjGroupLabel.textContent = obj.type === 'group' ? 'Ungroup' : 'Group';
    }

    const isLocked = Boolean(obj.lockMovementX);
    dom.iconObjLock.setAttribute('data-lucide', isLocked ? 'lock' : 'unlock');
    dom.iconFloatLock.setAttribute('data-lucide', isLocked ? 'lock' : 'unlock');
    refreshIcons(dom.ctxShared);
    refreshIcons(dom.floatingBar);

    if (isText) {
      dom.propFontFamily.value = obj.fontFamily || 'Fredoka';
      dom.propFontSize.value = String(Math.round(obj.fontSize || 24));
      if (dom.ctxTextColorBar) dom.ctxTextColorBar.style.background = typeof obj.fill === 'string' ? obj.fill : '#18181b';
      dom.btnTextBold.classList.toggle('active', obj.fontWeight === 'bold');
      dom.btnTextItalic.classList.toggle('active', obj.fontStyle === 'italic');
      dom.btnTextUnderline.classList.toggle('active', Boolean(obj.underline));
      dom.btnTextStrike.classList.toggle('active', Boolean(obj.linethrough));
      document.querySelectorAll('.text-align-btn').forEach((b) => {
        b.classList.toggle('active', (obj.textAlign || 'left') === b.dataset.alignText);
      });
    } else if (isImage) {
      dom.ctxImgStrokeDot.style.background = typeof obj.stroke === 'string' ? obj.stroke : 'transparent';
    } else {
      dom.ctxFillColorDot.style.background = typeof obj.fill === 'string' ? obj.fill : 'transparent';
      dom.ctxStrokeColorDot.style.background = typeof obj.stroke === 'string' ? obj.stroke : 'transparent';
      const sw = Math.round(obj.strokeWidth || 0);
      dom.propStrokeWidth.value = String(sw);
      dom.propStrokeLabel.textContent = `${sw}px`;
      dom.propRadiusSection.classList.toggle('hidden', !isRect);
      if (isRect) {
        const rx = Math.round(obj.rx || 0);
        dom.propRadiusSlider.value = String(rx);
        dom.propRadiusLabel.textContent = `${rx}px`;
      }
    }

    const op = Math.round((obj.opacity ?? 1) * 100);
    dom.propOpacitySlider.value = String(op);
    dom.propOpacityLabel.textContent = `${op}%`;
    dom.ctxOpacityReadout.textContent = `${op}%`;

    positionFloatingBar();
    updatePositionMetrics();
    refreshLayersPanel();
  }

  canvas.on('selection:created', updateInspector);
  canvas.on('selection:updated', updateInspector);
  canvas.on('selection:cleared', updateInspector);

  // Floating Mini Action Pill clicks
  dom.floatingBar.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-float]');
    if (!btn) return;
    const act = btn.dataset.float;
    if (act === 'dup') duplicateSelected();
    else if (act === 'lock') toggleLockSelected();
    else if (act === 'del') deleteSelected();
    else if (act === 'more') {
      e.stopPropagation();
      const r = btn.getBoundingClientRect();
      openContextMenu(r.left, r.bottom + 6);
    }
  });

  // Right-click Context Menu
  function openContextMenu(clientX, clientY) {
    dom.colorPopover.classList.add('hidden');
    dom.opacityPopover.classList.add('hidden');
    const menuW = 196;
    const menuH = 290;
    const left = Math.max(8, Math.min(window.innerWidth - menuW - 8, clientX));
    const top = Math.max(8, Math.min(window.innerHeight - menuH - 8, clientY));
    dom.contextMenu.style.left = `${Math.round(left)}px`;
    dom.contextMenu.style.top = `${Math.round(top)}px`;
    dom.contextMenu.classList.remove('hidden');
  }

  canvas.on('mouse:down', (opt) => {
    if (opt.button === 3 && opt.e) {
      opt.e.preventDefault();
      if (opt.target) {
        canvas.setActiveObject(opt.target);
        canvas.requestRenderAll();
      }
      openContextMenu(opt.e.clientX, opt.e.clientY);
    }
  });

  dom.contextMenu.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-ctx-cmd]');
    if (!btn) return;
    const cmd = btn.dataset.ctxCmd;
    dom.contextMenu.classList.add('hidden');
    if (cmd === 'copy') copySelected();
    else if (cmd === 'paste') pasteClipboard();
    else if (cmd === 'duplicate') duplicateSelected();
    else if (cmd === 'front') arrangeLayer('front');
    else if (cmd === 'forward') arrangeLayer('forward');
    else if (cmd === 'backward') arrangeLayer('backward');
    else if (cmd === 'back') arrangeLayer('back');
    else if (cmd === 'group') toggleGroupSelected();
    else if (cmd === 'lock') toggleLockSelected();
    else if (cmd === 'delete') deleteSelected();
  });

  // Slide-over Position & Layers Drawer
  function openDrawerTab(tab) {
    state.activeDrawerTab = tab;
    dom.positionDrawer.classList.remove('hidden');
    dom.drawerTabPosition.classList.toggle('hidden', tab !== 'position');
    dom.drawerTabLayers.classList.toggle('hidden', tab !== 'layers');
    document.querySelectorAll('.drawer-tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.drawerTab === tab);
      b.classList.toggle('text-[var(--ink-muted)]', b.dataset.drawerTab !== tab);
    });
    if (tab === 'layers') refreshLayersPanel();
    else updatePositionMetrics();
  }

  $('btn-open-position').addEventListener('click', () => {
    const isSame = !dom.positionDrawer.classList.contains('hidden') && state.activeDrawerTab === 'position';
    if (isSame) dom.positionDrawer.classList.add('hidden');
    else openDrawerTab('position');
  });
  $('btn-open-layers').addEventListener('click', () => {
    const isSame = !dom.positionDrawer.classList.contains('hidden') && state.activeDrawerTab === 'layers';
    if (isSame) dom.positionDrawer.classList.add('hidden');
    else openDrawerTab('layers');
  });
  $('btn-close-position-drawer').addEventListener('click', () => dom.positionDrawer.classList.add('hidden'));
  document.querySelectorAll('.drawer-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => openDrawerTab(btn.dataset.drawerTab));
  });

  // Align to Page (uses un-zoomed base dimensions!)
  document.querySelectorAll('.align-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const obj = canvas.getActiveObject();
      if (!obj || obj.lockMovementX) return;
      playClickSfx(540);
      const { width: cw, height: ch } = getBaseSize();
      const bound = obj.getBoundingRect(true, true);
      const mode = btn.dataset.align;
      if (mode === 'left') obj.set('left', obj.left - bound.left);
      else if (mode === 'center-h') obj.set('left', obj.left + (cw / 2 - (bound.left + bound.width / 2)));
      else if (mode === 'right') obj.set('left', obj.left + (cw - (bound.left + bound.width)));
      else if (mode === 'top') obj.set('top', obj.top - bound.top);
      else if (mode === 'center-v') obj.set('top', obj.top + (ch / 2 - (bound.top + bound.height / 2)));
      else if (mode === 'bottom') obj.set('top', obj.top + (ch - (bound.top + bound.height)));
      obj.setCoords();
      canvas.requestRenderAll();
      positionFloatingBar();
      updatePositionMetrics();
      saveHistorySnapshot();
    });
  });

  function arrangeLayer(dir) {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    playClickSfx(540);
    if (dir === 'front') canvas.bringToFront(obj);
    else if (dir === 'forward') canvas.bringForward(obj);
    else if (dir === 'backward') canvas.sendBackwards(obj);
    else if (dir === 'back') canvas.sendToBack(obj);
    canvas.requestRenderAll();
    saveHistorySnapshot();
  }
  $('btn-layer-front').addEventListener('click', () => arrangeLayer('front'));
  $('btn-layer-up').addEventListener('click', () => arrangeLayer('forward'));
  $('btn-layer-down').addEventListener('click', () => arrangeLayer('backward'));
  $('btn-layer-back').addEventListener('click', () => arrangeLayer('back'));

  function flipSelected(axis) {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    playClickSfx(560);
    obj.set(axis === 'x' ? 'flipX' : 'flipY', !(axis === 'x' ? obj.flipX : obj.flipY));
    canvas.requestRenderAll();
    saveHistorySnapshot();
  }
  $('btn-img-flip-x').addEventListener('click', () => flipSelected('x'));
  $('btn-img-flip-y').addEventListener('click', () => flipSelected('y'));
  $('btn-pos-flip-x').addEventListener('click', () => flipSelected('x'));
  $('btn-pos-flip-y').addEventListener('click', () => flipSelected('y'));

  // Text Controls
  dom.propFontFamily.addEventListener('change', (e) => {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    obj.set('fontFamily', e.target.value);
    canvas.requestRenderAll();
    saveHistorySnapshot();
  });
  function setActiveFontSize(size) {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    const clamped = Math.max(8, Math.min(220, Math.round(size)));
    obj.set('fontSize', clamped);
    dom.propFontSize.value = String(clamped);
    canvas.requestRenderAll();
    scheduleHistorySnapshot();
  }
  dom.propFontSize.addEventListener('input', (e) => setActiveFontSize(Number(e.target.value) || 24));
  $('btn-font-dec').addEventListener('click', () => {
    const obj = canvas.getActiveObject();
    if (obj) setActiveFontSize((obj.fontSize || 24) - 2);
  });
  $('btn-font-inc').addEventListener('click', () => {
    const obj = canvas.getActiveObject();
    if (obj) setActiveFontSize((obj.fontSize || 24) + 2);
  });
  document.querySelectorAll('.text-align-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const obj = canvas.getActiveObject();
      if (!obj) return;
      obj.set('textAlign', btn.dataset.alignText);
      canvas.requestRenderAll();
      updateInspector();
      saveHistorySnapshot();
    });
  });
  dom.btnTextBold.addEventListener('click', () => {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    obj.set('fontWeight', obj.fontWeight === 'bold' ? 'normal' : 'bold');
    canvas.requestRenderAll();
    updateInspector();
    saveHistorySnapshot();
  });
  dom.btnTextItalic.addEventListener('click', () => {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    obj.set('fontStyle', obj.fontStyle === 'italic' ? 'normal' : 'italic');
    canvas.requestRenderAll();
    updateInspector();
    saveHistorySnapshot();
  });
  dom.btnTextUnderline.addEventListener('click', () => {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    obj.set('underline', !obj.underline);
    canvas.requestRenderAll();
    updateInspector();
    saveHistorySnapshot();
  });
  dom.btnTextStrike.addEventListener('click', () => {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    obj.set('linethrough', !obj.linethrough);
    canvas.requestRenderAll();
    updateInspector();
    saveHistorySnapshot();
  });

  // Debounced Shape Sliders (no undo flooding while dragging!)
  dom.propStrokeWidth.addEventListener('input', (e) => {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    const val = Number(e.target.value);
    dom.propStrokeLabel.textContent = `${val}px`;
    obj.set('strokeWidth', val);
    if (val > 0 && !obj.stroke) obj.set('stroke', '#18181b');
    canvas.requestRenderAll();
    scheduleHistorySnapshot();
  });
  dom.propRadiusSlider.addEventListener('input', (e) => {
    const obj = canvas.getActiveObject();
    if (!obj || obj.type !== 'rect') return;
    const val = Number(e.target.value);
    dom.propRadiusLabel.textContent = `${val}px`;
    obj.set({ rx: val, ry: val });
    canvas.requestRenderAll();
    scheduleHistorySnapshot();
  });
  dom.propOpacitySlider.addEventListener('input', (e) => {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    const val = Number(e.target.value);
    dom.propOpacityLabel.textContent = `${val}%`;
    dom.ctxOpacityReadout.textContent = `${val}%`;
    obj.set('opacity', val / 100);
    canvas.requestRenderAll();
    scheduleHistorySnapshot();
  });

  // Core Object Actions
  function toggleGroupSelected() {
    const active = canvas.getActiveObject();
    if (!active) return;
    playClickSfx(580);
    if (active.type === 'activeSelection') {
      active.toGroup();
      canvas.requestRenderAll();
      saveHistorySnapshot();
      updateInspector();
      showToast('Grouped elements');
    } else if (active.type === 'group') {
      active.toActiveSelection();
      canvas.requestRenderAll();
      saveHistorySnapshot();
      updateInspector();
      showToast('Ungrouped elements');
    }
  }

  function copySelected() {
    const activeObj = canvas.getActiveObject();
    if (!activeObj) return;
    activeObj.clone((cloned) => {
      state.clipboardJson = cloned.toObject(FABRIC_PROPS);
      showToast('Copied element');
    }, FABRIC_PROPS);
  }

  function pasteClipboard() {
    if (!state.clipboardJson) return;
    fabric.util.enlivenObjects([state.clipboardJson], (objs) => {
      if (!objs || !objs[0]) return;
      const pasted = objs[0];
      pasted.set({
        left: (pasted.left || 50) + 20,
        top: (pasted.top || 50) + 20
      });
      // Explicitly restore lock/controls metadata
      FABRIC_PROPS.forEach((k) => {
        if (state.clipboardJson[k] !== undefined) pasted.set(k, state.clipboardJson[k]);
      });
      canvas.add(pasted);
      canvas.setActiveObject(pasted);
      canvas.requestRenderAll();
      saveHistorySnapshot();
    });
  }

  function duplicateSelected() {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    playClickSfx(600);
    obj.clone((cloned) => {
      canvas.discardActiveObject();
      cloned.set({ left: (cloned.left || 0) + 24, top: (cloned.top || 0) + 24, evented: true });
      if (cloned.type === 'activeSelection') {
        cloned.canvas = canvas;
        cloned.forEachObject((o) => canvas.add(o));
        cloned.setCoords();
      } else {
        canvas.add(cloned);
      }
      canvas.setActiveObject(cloned);
      canvas.requestRenderAll();
      saveHistorySnapshot();
    }, FABRIC_PROPS);
  }

  function toggleLockSelected() {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    playClickSfx(520);
    const lock = !obj.lockMovementX;
    obj.set({
      lockMovementX: lock, lockMovementY: lock,
      lockRotation: lock, lockScalingX: lock, lockScalingY: lock,
      hasControls: !lock
    });
    canvas.requestRenderAll();
    updateInspector();
    saveHistorySnapshot();
  }

  function deleteSelected() {
    const active = canvas.getActiveObjects();
    if (!active.length) return;
    playClickSfx(360);
    canvas.discardActiveObject();
    active.forEach((o) => canvas.remove(o));
    canvas.requestRenderAll();
    updateInspector();
  }

  dom.btnObjGroup.addEventListener('click', toggleGroupSelected);
  $('btn-obj-duplicate').addEventListener('click', duplicateSelected);
  $('btn-obj-lock').addEventListener('click', toggleLockSelected);
  $('btn-obj-delete').addEventListener('click', deleteSelected);

  // Enhanced Layers Panel (Visibility + Lock + Delete + Event Delegation)
  function refreshLayersPanel() {
    const objs = canvas.getObjects();
    const countStr = String(objs.length);
    if (dom.layersCount) dom.layersCount.textContent = countStr;
    if (dom.layersBadgeBtn) dom.layersBadgeBtn.textContent = countStr;
    if (!dom.layersList) return;

    const active = canvas.getActiveObject();
    const frag = document.createDocumentFragment();
    for (let i = objs.length - 1; i >= 0; i--) {
      const obj = objs[i];
      const isSelected = active === obj;
      const isHidden = obj.visible === false;
      const isLocked = Boolean(obj.lockMovementX);
      const row = document.createElement('div');
      row.className = `layer-row px-2 py-1.5 text-xs font-bold flex items-center justify-between gap-1.5 cursor-pointer ${isSelected ? 'active' : ''} ${isHidden ? 'is-hidden-layer' : ''}`;
      row.dataset.objIdx = String(i);
      const label = obj.name || (obj.text ? `"${obj.text.slice(0, 14)}"` : obj.type);
      row.innerHTML = `
        <span class="truncate flex-1">${escapeHtml(label)}</span>
        <button data-layer-act="vis" class="p-0.5 rounded hover:opacity-75" title="${isHidden ? 'Show Layer' : 'Hide Layer'}">
          <i data-lucide="${isHidden ? 'eye-off' : 'eye'}" class="w-3.5 h-3.5"></i>
        </button>
        <button data-layer-act="lock" class="p-0.5 rounded hover:opacity-75" title="${isLocked ? 'Unlock Layer' : 'Lock Layer'}">
          <i data-lucide="${isLocked ? 'lock' : 'unlock'}" class="w-3.5 h-3.5"></i>
        </button>
        <button data-layer-act="del" class="p-0.5 rounded hover:opacity-75" title="Delete Layer">
          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
        </button>
      `;
      frag.appendChild(row);
    }
    dom.layersList.replaceChildren(frag);
    refreshIcons(dom.layersList);
  }

  if (dom.layersList) {
    dom.layersList.addEventListener('click', (e) => {
      const row = e.target.closest('.layer-row');
      if (!row) return;
      const objs = canvas.getObjects();
      const obj = objs[Number(row.dataset.objIdx)];
      if (!obj) return;
      const actBtn = e.target.closest('button[data-layer-act]');
      if (actBtn) {
        e.stopPropagation();
        const act = actBtn.dataset.layerAct;
        if (act === 'vis') {
          obj.set('visible', obj.visible === false);
          if (obj.visible === false && canvas.getActiveObject() === obj) canvas.discardActiveObject();
          canvas.requestRenderAll();
          saveHistorySnapshot();
        } else if (act === 'lock') {
          const lock = !obj.lockMovementX;
          obj.set({
            lockMovementX: lock, lockMovementY: lock,
            lockRotation: lock, lockScalingX: lock, lockScalingY: lock,
            hasControls: !lock
          });
          canvas.requestRenderAll();
          updateInspector();
          saveHistorySnapshot();
        } else if (act === 'del') {
          canvas.remove(obj);
          canvas.requestRenderAll();
          updateInspector();
        }
        return;
      }
      if (obj.visible !== false) {
        canvas.setActiveObject(obj);
        canvas.requestRenderAll();
      }
    });
  }

  /* -------------------------------------------------------------------------
     FILMSTRIP COLLAPSE, TRANSITION & ZOOM CONTROLS
     ------------------------------------------------------------------------- */
  $('btn-toggle-filmstrip').addEventListener('click', () => {
    state.filmstripCollapsed = !state.filmstripCollapsed;
    dom.filmstripList.classList.toggle('hidden', state.filmstripCollapsed);
    dom.iconFilmstripToggle.style.transform = state.filmstripCollapsed ? 'rotate(-90deg)' : '';
    setTimeout(fitZoomToViewport, 25);
  });
  $('btn-add-page').addEventListener('click', () => addNewPage());
  dom.transitionSelect.addEventListener('change', (e) => {
    state.deck.transition = e.target.value;
    saveHistorySnapshot();
  });
  dom.zoomSlider.addEventListener('input', (e) => setZoom(Number(e.target.value) / 100));
  $('btn-zoom-in').addEventListener('click', () => setZoom(state.zoom + 0.1));
  $('btn-zoom-out').addEventListener('click', () => setZoom(state.zoom - 0.1));
  $('btn-zoom-fit').addEventListener('click', fitZoomToViewport);

  /* -------------------------------------------------------------------------
     OFFSCREEN RENDERING & FULLSCREEN PRESENTATION MODE
     ------------------------------------------------------------------------- */
  function renderPageToDataUrl(page, multiplier = 2, format = 'png', quality = 0.92) {
    return new Promise((resolve) => {
      const p = PRESETS[state.deck.preset] || PRESETS.slide;
      const CanvasCtor = typeof fabric.StaticCanvas === 'function' ? fabric.StaticCanvas : fabric.Canvas;
      const el = typeof fabric.StaticCanvas === 'function' ? null : document.createElement('canvas');
      const bgColor = page.bgColor || '#ffffff';
      const tmp = new CanvasCtor(el, { width: p.width, height: p.height, backgroundColor: bgColor });
      tmp.loadFromJSON(page.fabric, () => {
        applyCanvasBackground(page.bgType || 'blank', bgColor, tmp, () => {
          tmp.renderAll();
          const url = tmp.toDataURL({ format, quality, multiplier });
          if (typeof tmp.dispose === 'function') tmp.dispose();
          resolve(url);
        });
      });
    });
  }

  async function startPresentation(startIndex = 0) {
    playClickSfx(680);
    syncActiveCanvasToPage({ generateThumb: true });
    state.pres.slidesData = await Promise.all(state.deck.pages.map((p) => renderPageToDataUrl(p, 2)));
    state.pres.active = true;
    state.pres.index = Math.max(0, Math.min(state.deck.pages.length - 1, startIndex));
    state.pres.chalkStrokes = {};
    state.pres.mode = 'none';
    dom.floatingBar.classList.add('hidden');
    dom.presOverlay.classList.remove('hidden');
    if (dom.presOverlay.requestFullscreen) dom.presOverlay.requestFullscreen().catch(() => {});
    updatePresSlideDisplay(false);
    startPresAnnotationLoop();
  }

  function exitPresentation() {
    if (!state.pres.active) return;
    state.pres.active = false;
    state.pres.mode = 'none';
    if (state.pres.rafId) {
      cancelAnimationFrame(state.pres.rafId);
      state.pres.rafId = null;
    }
    dom.presOverlay.classList.add('hidden');
    dom.presNotesCard.classList.add('hidden');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    positionFloatingBar();
  }

  function sizePresFrame() {
    const p = PRESETS[state.deck.preset] || PRESETS.slide;
    const maxW = Math.max(320, dom.presStageWrapper.clientWidth - 48);
    const maxH = Math.max(240, dom.presStageWrapper.clientHeight - 96);
    const scale = Math.min(maxW / p.width, maxH / p.height);
    const fw = Math.round(p.width * scale);
    const fh = Math.round(p.height * scale);
    dom.presSlideFrame.style.width = `${fw}px`;
    dom.presSlideFrame.style.height = `${fh}px`;
    dom.presAnnCanvas.width = fw;
    dom.presAnnCanvas.height = fh;
  }

  function updatePresSlideDisplay(animate = true) {
    const idx = state.pres.index;
    const total = state.pres.slidesData.length;
    const trans = state.deck.transition;

    const applySlide = () => {
      sizePresFrame();
      dom.presSlideImg.src = state.pres.slidesData[idx] || '';
      dom.presCounter.textContent = `${idx + 1} / ${total}`;
      dom.presBtnPrev.disabled = idx <= 0;
      dom.presBtnNext.disabled = idx >= total - 1;
      if (dom.presProgressBar) {
        dom.presProgressBar.style.width = `${Math.round(((idx + 1) / Math.max(1, total)) * 100)}%`;
      }
      const page = state.deck.pages[idx];
      dom.presNotesText.textContent = (page && page.notes) ? page.notes : 'No speaker notes for this slide.';
      updatePresModeButtons();
    };

    if (animate && trans !== 'none') {
      const cls = trans === 'slide' ? 'trans-slide-out' : 'trans-fade-out';
      dom.presSlideFrame.classList.add(cls);
      setTimeout(() => {
        applySlide();
        dom.presSlideFrame.classList.remove(cls);
      }, 160);
    } else {
      applySlide();
    }
  }

  function updatePresModeButtons() {
    const isLaser = state.pres.mode === 'laser';
    const isChalk = state.pres.mode === 'chalk';
    dom.presBtnLaser.classList.toggle('bg-[var(--surface-muted)]', !isLaser);
    dom.presBtnLaser.classList.toggle('bg-[var(--pink)]', isLaser);
    dom.presBtnLaser.classList.toggle('text-[var(--on-pink)]', isLaser);
    dom.presBtnChalk.classList.toggle('bg-[var(--surface-muted)]', !isChalk);
    dom.presBtnChalk.classList.toggle('bg-[var(--orange)]', isChalk);
    dom.presBtnChalk.classList.toggle('text-[var(--on-orange)]', isChalk);
    dom.presChalkColors.classList.toggle('hidden', !isChalk);
    const hasChalk = (state.pres.chalkStrokes[state.pres.index] || []).length > 0;
    dom.presBtnClearChalk.classList.toggle('hidden', !isChalk && !hasChalk);
    dom.presAnnCanvas.style.cursor = state.pres.mode === 'none' ? 'default' : 'crosshair';
  }

  function startPresAnnotationLoop() {
    const ctx = dom.presAnnCanvas.getContext('2d');
    const tick = () => {
      if (!state.pres.active) return;
      const w = dom.presAnnCanvas.width;
      const h = dom.presAnnCanvas.height;
      ctx.clearRect(0, 0, w, h);

      const strokes = state.pres.chalkStrokes[state.pres.index] || [];
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 4;
      for (let s = 0; s < strokes.length; s++) {
        const stroke = strokes[s];
        if (!stroke || stroke.pts.length < 2) continue;
        ctx.strokeStyle = stroke.color;
        ctx.beginPath();
        ctx.moveTo(stroke.pts[0].x * w, stroke.pts[0].y * h);
        for (let i = 1; i < stroke.pts.length; i++) {
          ctx.lineTo(stroke.pts[i].x * w, stroke.pts[i].y * h);
        }
        ctx.stroke();
      }

      const now = Date.now();
      state.pres.laserTrail = state.pres.laserTrail.filter((pt) => now - pt.t < 420);
      if (state.pres.laserTrail.length > 1) {
        for (let i = 1; i < state.pres.laserTrail.length; i++) {
          const p0 = state.pres.laserTrail[i - 1];
          const p1 = state.pres.laserTrail[i];
          const alpha = Math.max(0, 1 - (now - p1.t) / 420);
          ctx.strokeStyle = `rgba(239, 68, 68, ${alpha})`;
          ctx.lineWidth = 5 * alpha + 1;
          ctx.beginPath();
          ctx.moveTo(p0.x * w, p0.y * h);
          ctx.lineTo(p1.x * w, p1.y * h);
          ctx.stroke();
        }
        const head = state.pres.laserTrail[state.pres.laserTrail.length - 1];
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(head.x * w, head.y * h, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      state.pres.rafId = requestAnimationFrame(tick);
    };
    tick();
  }

  function getNormCoords(e) {
    const rect = dom.presAnnCanvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
  }

  dom.presAnnCanvas.addEventListener('pointerdown', (e) => {
    if (state.pres.mode === 'chalk') {
      state.pres.isDrawing = true;
      const pt = getNormCoords(e);
      if (!state.pres.chalkStrokes[state.pres.index]) state.pres.chalkStrokes[state.pres.index] = [];
      state.pres.currentStroke = { color: state.pres.chalkColor, pts: [pt] };
      state.pres.chalkStrokes[state.pres.index].push(state.pres.currentStroke);
      updatePresModeButtons();
    } else if (state.pres.mode === 'none' && state.pres.index < state.pres.slidesData.length - 1) {
      state.pres.index++;
      updatePresSlideDisplay(true);
    }
  });
  dom.presAnnCanvas.addEventListener('pointermove', (e) => {
    if (state.pres.mode === 'laser') {
      const pt = getNormCoords(e);
      state.pres.laserTrail.push({ x: pt.x, y: pt.y, t: Date.now() });
    } else if (state.pres.mode === 'chalk' && state.pres.isDrawing && state.pres.currentStroke) {
      state.pres.currentStroke.pts.push(getNormCoords(e));
    }
  });
  window.addEventListener('pointerup', () => {
    state.pres.isDrawing = false;
    state.pres.currentStroke = null;
  });

  dom.presChalkColors.addEventListener('click', (e) => {
    const dot = e.target.closest('button[data-chalk]');
    if (!dot) return;
    state.pres.chalkColor = dot.dataset.chalk;
    dom.presChalkColors.querySelectorAll('.chalk-dot').forEach((d) => {
      d.classList.toggle('scale-110', d === dot);
    });
  });

  $('btn-present').addEventListener('click', () => startPresentation(0));
  $('btn-pres-exit').addEventListener('click', exitPresentation);
  dom.presBtnPrev.addEventListener('click', () => {
    if (state.pres.index > 0) { state.pres.index--; updatePresSlideDisplay(true); }
  });
  dom.presBtnNext.addEventListener('click', () => {
    if (state.pres.index < state.pres.slidesData.length - 1) { state.pres.index++; updatePresSlideDisplay(true); }
  });
  dom.presBtnLaser.addEventListener('click', () => {
    state.pres.mode = state.pres.mode === 'laser' ? 'none' : 'laser';
    updatePresModeButtons();
  });
  dom.presBtnChalk.addEventListener('click', () => {
    state.pres.mode = state.pres.mode === 'chalk' ? 'none' : 'chalk';
    updatePresModeButtons();
  });
  dom.presBtnClearChalk.addEventListener('click', () => {
    state.pres.chalkStrokes[state.pres.index] = [];
    updatePresModeButtons();
  });
  $('btn-pres-notes').addEventListener('click', () => dom.presNotesCard.classList.toggle('hidden'));
  $('btn-pres-close-notes').addEventListener('click', () => dom.presNotesCard.classList.add('hidden'));

  /* -------------------------------------------------------------------------
     TOP BAR ACTIONS: CANVAS SIZE, EXPORTS, DARK MODE, SFX & THEME SYNC
     ------------------------------------------------------------------------- */
  dom.presetSelect.addEventListener('change', (e) => {
    playClickSfx(540);
    applyArtboardDimensions(e.target.value, true);
    saveHistorySnapshot({ rebuildFilmstrip: true });
  });
  dom.btnUndo.addEventListener('click', undo);
  dom.btnRedo.addEventListener('click', redo);

  $('btn-export-png').addEventListener('click', async () => {
    playClickSfx(680);
    syncActiveCanvasToPage({ generateThumb: false });
    const page = getActivePage();
    if (!page) return;
    const url = await renderPageToDataUrl(page, 2);
    const link = document.createElement('a');
    link.download = `klasskit-studio-slide${state.deck.activePageIndex + 1}-${Date.now()}.png`;
    link.href = url;
    link.click();
    showToast('Exported 2x High-Res PNG!');
  });

  $('btn-print').addEventListener('click', async () => {
    playClickSfx(600);
    syncActiveCanvasToPage({ generateThumb: true });
    const printArea = $('print-export-area');
    const urls = await Promise.all(state.deck.pages.map((p) => renderPageToDataUrl(p, 2)));
    const frag = document.createDocumentFragment();
    urls.forEach((url, idx) => {
      const pageDiv = document.createElement('div');
      pageDiv.className = 'print-page';
      const img = document.createElement('img');
      img.src = url;
      img.alt = `Slide ${idx + 1}`;
      pageDiv.appendChild(img);
      frag.appendChild(pageDiv);
    });
    printArea.replaceChildren(frag);
    printArea.classList.remove('hidden');
    setTimeout(() => {
      window.print();
      printArea.classList.add('hidden');
    }, 150);
  });

  $('btn-save-json').addEventListener('click', () => {
    playClickSfx(560);
    const jsonStr = JSON.stringify(serializeDeckObj({ includeThumbnails: false }));
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `klasskit-deck-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded board backup file');
  });

  $('input-load-json').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        loadDeckObject(ev.target.result, { recordHistory: true });
        showToast('Board loaded successfully!');
      } catch (_) {
        showToast('This file is not a valid Classroom Studio board', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  dom.btnDarkMode.addEventListener('click', () => {
    playClickSfx(490);
    const nextDark = !document.documentElement.classList.contains('dark');
    state.darkMode = nextDark;
    if (window.KlassKitTheme && typeof KlassKitTheme.applyMode === 'function') {
      KlassKitTheme.applyMode(nextDark);
    } else {
      document.documentElement.classList.toggle('dark', nextDark);
    }
    try { localStorage.setItem('theme_classroom-studio', nextDark ? 'dark' : 'light'); } catch (_) {}
    dom.iconDarkMode.setAttribute('data-lucide', nextDark ? 'sun' : 'moon');
    refreshIcons(dom.btnDarkMode);
  });

  dom.btnSfx.addEventListener('click', () => {
    state.sfxEnabled = !state.sfxEnabled;
    if (state.sfxEnabled) playClickSfx(660);
    dom.iconSfx.setAttribute('data-lucide', state.sfxEnabled ? 'volume-2' : 'volume-x');
    refreshIcons(dom.btnSfx);
    showToast(state.sfxEnabled ? 'Sound effects ON' : 'Sound effects OFF');
  });

  // React to shared KlassKitThemePicker changes
  window.addEventListener('klasskit:theme-change', () => {
    renderSidebarSwatches();
    applyCanvaControlStyle();
  });

  /* -------------------------------------------------------------------------
     KEYBOARD SHORTCUTS (STUDIO + PRESENTATION MODE)
     ------------------------------------------------------------------------- */
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') {
      state.isSpaceDown = false;
      if (dom.artboardStage) dom.artboardStage.classList.remove('is-panning', 'is-panning-active');
    }
  });

  window.addEventListener('keydown', (e) => {
    if (state.pres.active) {
      if (e.key === 'Escape') { e.preventDefault(); exitPresentation(); }
      else if (['ArrowRight', ' ', 'Enter', 'PageDown'].includes(e.key)) {
        e.preventDefault();
        if (state.pres.index < state.pres.slidesData.length - 1) { state.pres.index++; updatePresSlideDisplay(true); }
      } else if (['ArrowLeft', 'Backspace', 'PageUp'].includes(e.key)) {
        e.preventDefault();
        if (state.pres.index > 0) { state.pres.index--; updatePresSlideDisplay(true); }
      } else if (e.key.toLowerCase() === 'l') {
        state.pres.mode = state.pres.mode === 'laser' ? 'none' : 'laser';
        updatePresModeButtons();
      } else if (e.key.toLowerCase() === 'd') {
        state.pres.mode = state.pres.mode === 'chalk' ? 'none' : 'chalk';
        updatePresModeButtons();
      } else if (e.key.toLowerCase() === 'n') {
        dom.presNotesCard.classList.toggle('hidden');
      }
      return;
    }

    if (e.key === 'Escape') {
      closePopovers();
      if (!dom.gridOverlay.classList.contains('hidden')) dom.gridOverlay.classList.add('hidden');
      return;
    }

    if (e.key === 'F5') {
      e.preventDefault();
      startPresentation(e.shiftKey ? state.deck.activePageIndex : 0);
      return;
    }

    const activeObj = canvas.getActiveObject();
    const isEditingText = activeObj && activeObj.isEditing;
    const isInputFocused = document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName);
    if (isEditingText || isInputFocused) return;

    if (e.code === 'Space' && !state.isSpaceDown) {
      state.isSpaceDown = true;
      if (dom.artboardStage) dom.artboardStage.classList.add('is-panning');
      e.preventDefault();
      return;
    }

    const mod = e.ctrlKey || e.metaKey;
    const lower = e.key.toLowerCase();
    if (mod && lower === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (mod && lower === 'y') { e.preventDefault(); redo(); return; }
    if (mod && lower === 'd') { e.preventDefault(); duplicateSelected(); return; }
    if (mod && lower === 'g') { e.preventDefault(); toggleGroupSelected(); return; }
    if (mod && lower === 'c' && activeObj) { e.preventDefault(); copySelected(); return; }
    if (mod && lower === 'v' && state.clipboardJson) { e.preventDefault(); pasteClipboard(); return; }
    if (mod && lower === '0') { e.preventDefault(); fitZoomToViewport(); return; }
    if (mod && lower === 'a') {
      e.preventDefault();
      const visible = canvas.getObjects().filter((o) => o.visible !== false);
      if (visible.length) {
        canvas.discardActiveObject();
        const sel = new fabric.ActiveSelection(visible, { canvas });
        canvas.setActiveObject(sel);
        canvas.requestRenderAll();
      }
      return;
    }
    if (mod && e.shiftKey && lower === 'l') { e.preventDefault(); toggleLockSelected(); return; }
    if (mod && e.key === ']') { e.preventDefault(); arrangeLayer('forward'); return; }
    if (mod && e.key === '[') { e.preventDefault(); arrangeLayer('backward'); return; }

    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      deleteSelected();
      return;
    }

    if (activeObj && !activeObj.lockMovementX && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      if (e.key === 'ArrowUp') activeObj.top -= step;
      if (e.key === 'ArrowDown') activeObj.top += step;
      if (e.key === 'ArrowLeft') activeObj.left -= step;
      if (e.key === 'ArrowRight') activeObj.left += step;
      activeObj.setCoords();
      canvas.requestRenderAll();
      positionFloatingBar();
      updatePositionMetrics();
      scheduleHistorySnapshot(250);
    }
  });

  /* -------------------------------------------------------------------------
     KLASSKITSETS INTEGRATION (SAVE / LOAD DESIGNS)
     ------------------------------------------------------------------------- */
  function initSetsLibrary() {
    if (!window.KlassKitSets || typeof window.KlassKitSets.create !== 'function') return;
    state.setsLib = window.KlassKitSets.create({
      id: 'classroom-studio-sets',
      appId: 'classroom-studio',
      title: 'My Designs & Decks',
      accentColor: 'pink',
      unitLabel: 'design',
      unitLabelPlural: 'designs',
      untitledLabel: 'Untitled Deck',
      unsavedSessionLabel: 'Unsaved Deck',
      enableCtrlS: true,
      storageKey: STORAGE_KEY,
      libraryKey: SETS_LIBRARY_KEY,
      cloudToolKey: 'classroom_studio',
      useToolSetsTable: true,
      onToast: showToast,
      getWorkspace: () => serializeDeckObj({ includeThumbnails: false }),
      applyWorkspace: (data) => {
        if (data) loadDeckObject(data, { recordHistory: true });
      },
      createBlankWorkspace: () => buildLessonDeckObj(),
      onStateChange: () => {
        if (dom.activeDeckBadge && state.setsLib) {
          dom.activeDeckBadge.textContent = state.setsLib.getActiveTitle() || 'Unsaved Deck';
        }
      }
    });

    $('btn-open-library').addEventListener('click', () => state.setsLib.openLibrary());
    $('btn-save-set').addEventListener('click', () => state.setsLib.openSaveModal());
    state.setsLib.initLocal();
    state.setsLib.syncFromCloud().catch(() => {});
  }

  /* -------------------------------------------------------------------------
     BOOT SEQUENCE
     ------------------------------------------------------------------------- */
  window.addEventListener('DOMContentLoaded', async () => {
    if (typeof requireAuth === 'function') {
      await requireAuth();
    }

    const isDark = document.documentElement.classList.contains('dark');
    state.darkMode = isDark;
    if (dom.iconDarkMode) dom.iconDarkMode.setAttribute('data-lucide', isDark ? 'sun' : 'moon');

    renderStickers('');
    renderSidebarSwatches();
    applyCanvaControlStyle();
    refreshIcons();

    const saved = localStorage.getItem(STORAGE_KEY);
    let restored = false;
    if (saved) {
      try {
        loadDeckObject(saved, { recordHistory: false });
        state.history = [JSON.stringify(serializeDeckObj({ includeThumbnails: false }))];
        state.historyIndex = 0;
        updateHistoryButtons();
        fitZoomToViewport();
        restored = true;
      } catch (_) {}
    }

    if (!restored) {
      loadLessonDeck();
    }

    initSetsLibrary();

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        canvas.requestRenderAll();
        generateMissingThumbnails(true);
      }).catch(() => {});
    }
  });
})();
