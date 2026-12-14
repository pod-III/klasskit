// KlassKit tool: Classroom Studio (Canva-like Design & Presentation Studio).
// Auth runs from /supabase.js; palette tokens come from js/theme-init.js + tailwind.generated.css.

(function () {
  'use strict';

  /* -------------------------------------------------------------------------
     CONSTANTS & CONFIGURATION
     ------------------------------------------------------------------------- */
  const STORAGE_KEY = 'klasskit_studio_v1';
  const SETS_LIBRARY_KEY = 'klasskit_studio_sets_v1';
  const FABRIC_PROPS = [
    'name',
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

  const STICKERS = [
    { emoji: '🍎', label: 'Apple' },
    { emoji: '⭐', label: 'Star' },
    { emoji: '🏆', label: 'Trophy' },
    { emoji: '💡', label: 'Idea' },
    { emoji: '💬', label: 'Speech' },
    { emoji: '✏️', label: 'Pencil' },
    { emoji: '📚', label: 'Books' },
    { emoji: '⏰', label: 'Clock' },
    { emoji: '🎯', label: 'Target' },
    { emoji: '🧩', label: 'Puzzle' },
    { emoji: '🌈', label: 'Rainbow' },
    { emoji: '👏', label: 'Clap' },
    { emoji: '✅', label: 'Check' },
    { emoji: '🔥', label: 'Fire' },
    { emoji: '🎓', label: 'Grad' },
    { emoji: '🚀', label: 'Rocket' }
  ];

  function getThemeList() {
    if (window.KlassKitTheme && Array.isArray(KlassKitTheme.THEMES) && KlassKitTheme.THEMES.length) {
      return KlassKitTheme.THEMES.map((t) => ({
        id: t.id,
        name: t.label,
        swatch: (t.swatches && t.swatches[0]) || '#26468F'
      }));
    }
    return [
      { id: 'nusantara', name: 'Nusantara', swatch: '#26468F' },
      { id: 'rainbow', name: 'Rainbow', swatch: '#ff4785' },
      { id: 'sunset-coral', name: 'Sunset Coral', swatch: '#d43f35' },
      { id: 'berry-pop', name: 'Berry Pop', swatch: '#c0267d' },
      { id: 'solaris-gold', name: 'Solaris Gold', swatch: '#facc15' },
      { id: 'cobalt-lime', name: 'Cobalt & Lime', swatch: '#a3e635' },
      { id: 'paper', name: 'B&W Paper', swatch: '#111111' },
      { id: 'earthy', name: 'Earthy', swatch: '#4D6B45' },
      { id: 'sky', name: 'Sky', swatch: '#1DA1F2' },
      { id: 'forest', name: 'Forest', swatch: '#183B2B' }
    ];
  }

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
    theme: 'rainbow',
    darkMode: false,
    sfxEnabled: true,
    history: [],
    historyIndex: -1,
    isRestoring: false,
    brushColor: '#18181b',
    brushSize: 6,
    clipboardJson: null,
    filmstripCollapsed: false,
    setsLib: null,
    pres: {
      active: false,
      index: 0,
      slidesData: [],
      mode: 'none', // 'none' | 'laser' | 'chalk'
      notesOpen: false,
      chalkStrokes: {}, // index -> array of strokes
      laserTrail: [],
      isDrawing: false,
      currentStroke: null,
      rafId: null
    }
  };

  /* -------------------------------------------------------------------------
     WEB AUDIO SFX & TOAST
     ------------------------------------------------------------------------- */
  let audioCtx = null;
  function playClickSfx(freq = 520, duration = 0.035) {
    if (!state.sfxEnabled) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.6, audioCtx.currentTime + duration);
      gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  let toastTimer = null;
  function showToast(message, type = 'success') {
    const box = document.getElementById('toast-box');
    const msg = document.getElementById('toast-msg');
    const icon = document.getElementById('toast-icon');
    if (!box || !msg) return;
    msg.textContent = message;
    if (icon) {
      const iconMap = {
        warning: { name: 'alert-triangle', color: 'text-[var(--orange)]' },
        error: { name: 'alert-circle', color: 'text-[var(--pink)]' },
        info: { name: 'info', color: 'text-[var(--blue)]' },
        success: { name: 'check-circle-2', color: 'text-[var(--green)]' }
      };
      const cfg = iconMap[type] || iconMap.success;
      icon.setAttribute('data-lucide', cfg.name);
      icon.className = `w-4 h-4 ${cfg.color} shrink-0`;
      if (window.lucide) lucide.createIcons({ nodes: [box] });
    }
    box.classList.remove('translate-y-20', 'opacity-0');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      box.classList.add('translate-y-20', 'opacity-0');
    }, 2200);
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
     SEMANTIC PALETTE HELPERS
     ------------------------------------------------------------------------- */
  function getCssToken(varName) {
    return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  }

  function getPaletteColors() {
    return [
      getCssToken('--pink') || '#FF6B9E',
      getCssToken('--orange') || '#FF9F1C',
      getCssToken('--green') || '#4CAF50',
      getCssToken('--blue') || '#3B82F6',
      '#FACC15',
      '#A855F7',
      '#18181B',
      '#FFFFFF',
      '#F4F4F5',
      'transparent'
    ];
  }

  /* -------------------------------------------------------------------------
     FABRIC.JS INITIALIZATION & SMART GUIDES
     ------------------------------------------------------------------------- */
  const canvas = new fabric.Canvas('studio-canvas', {
    backgroundColor: '#ffffff',
    preserveObjectStacking: true,
    selection: true
  });

  let vGuide = null;
  let hGuide = null;

  function clearSnapGuides() {
    if (vGuide) { canvas.remove(vGuide); vGuide = null; }
    if (hGuide) { canvas.remove(hGuide); hGuide = null; }
  }

  canvas.on('object:moving', (e) => {
    const obj = e.target;
    if (!obj) return;
    const center = obj.getCenterPoint();
    const cw = canvas.getWidth() / 2;
    const ch = canvas.getHeight() / 2;
    const threshold = 8;

    clearSnapGuides();

    let snappedX = false;
    let snappedY = false;

    if (Math.abs(center.x - cw) < threshold) {
      obj.setPositionByOrigin(new fabric.Point(cw, center.y), 'center', 'center');
      snappedX = true;
    }

    const updatedCenter = obj.getCenterPoint();
    if (Math.abs(updatedCenter.y - ch) < threshold) {
      obj.setPositionByOrigin(new fabric.Point(updatedCenter.x, ch), 'center', 'center');
      snappedY = true;
    }

    const guideColor = getCssToken('--pink') || '#FF6B9E';
    if (snappedX) {
      vGuide = new fabric.Line([cw, 0, cw, canvas.getHeight()], {
        stroke: guideColor,
        strokeWidth: 1.5,
        strokeDashArray: [5, 5],
        selectable: false,
        evented: false,
        excludeFromExport: true,
        isGuide: true
      });
      canvas.add(vGuide);
    }

    if (snappedY) {
      hGuide = new fabric.Line([0, ch, canvas.getWidth(), ch], {
        stroke: guideColor,
        strokeWidth: 1.5,
        strokeDashArray: [5, 5],
        selectable: false,
        evented: false,
        excludeFromExport: true,
        isGuide: true
      });
      canvas.add(hGuide);
    }
  });

  canvas.on('mouse:up', clearSnapGuides);

  /* -------------------------------------------------------------------------
     DECK MODEL, THUMBNAILS & HISTORY STACK
     ------------------------------------------------------------------------- */
  function createEmptyPage(title = 'Slide', bgType = 'blank') {
    return {
      id: 'page_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      title,
      bgType,
      notes: '',
      thumbnail: '',
      fabric: { version: '5.3.1', objects: [], background: '#ffffff' }
    };
  }

  function getActivePage() {
    return state.deck.pages[state.deck.activePageIndex] || state.deck.pages[0];
  }

  function syncActiveCanvasToPage({ generateThumb = true } = {}) {
    const page = getActivePage();
    if (!page) return;
    clearSnapGuides();
    page.fabric = canvas.toJSON(FABRIC_PROPS);
    if (generateThumb) {
      try {
        page.thumbnail = canvas.toDataURL({ format: 'jpeg', quality: 0.55, multiplier: 0.22 });
      } catch (_) {}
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
        notes: p.notes || '',
        thumbnail: includeThumbnails ? (p.thumbnail || '') : '',
        fabric: p.fabric
      }))
    };
  }

  function normalizeDeckPayload(raw) {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!parsed || typeof parsed !== 'object') throw new Error('Invalid deck');

    // v2 multi-page deck
    if (parsed.version === 2 && Array.isArray(parsed.pages) && parsed.pages.length > 0) {
      const preset = PRESETS[parsed.preset] ? parsed.preset : 'slide';
      const idx = Math.max(0, Math.min(parsed.pages.length - 1, Number(parsed.activePageIndex) || 0));
      return {
        version: 2,
        preset,
        transition: ['fade', 'slide', 'none'].includes(parsed.transition) ? parsed.transition : 'fade',
        activePageIndex: idx,
        pages: parsed.pages.map((p, i) => ({
          id: p.id || `page_${Date.now()}_${i}`,
          title: p.title || `Slide ${i + 1}`,
          bgType: p.bgType || 'blank',
          notes: p.notes || '',
          thumbnail: p.thumbnail || '',
          fabric: p.fabric || { version: '5.3.1', objects: [], background: '#ffffff' }
        }))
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
          notes: '',
          thumbnail: '',
          fabric: parsed.fabric
        }]
      };
    }

    throw new Error('Unrecognized project format');
  }

  function saveHistorySnapshot() {
    if (state.isRestoring) return;
    const deckObj = serializeDeckObj({ includeThumbnails: false });
    const snapshot = JSON.stringify(deckObj);
    if (state.history[state.historyIndex] === snapshot) return;

    state.history = state.history.slice(0, state.historyIndex + 1);
    state.history.push(snapshot);
    if (state.history.length > 30) state.history.shift();
    state.historyIndex = state.history.length - 1;

    updateHistoryButtons();
    refreshLayersPanel();
    syncActiveCanvasToPage({ generateThumb: true });
    renderFilmstrip();

    if (state.setsLib) state.setsLib.markDirty();

    try {
      localStorage.setItem(STORAGE_KEY, snapshot);
    } catch (_) {}
  }

  function loadPageIntoCanvas(index, { saveCurrent = false } = {}) {
    if (saveCurrent) {
      syncActiveCanvasToPage({ generateThumb: true });
    }
    const clamped = Math.max(0, Math.min(state.deck.pages.length - 1, index));
    state.deck.activePageIndex = clamped;
    const page = state.deck.pages[clamped];

    state.isRestoring = true;
    canvas.discardActiveObject();
    canvas.loadFromJSON(page.fabric, () => {
      canvas.renderAll();
      state.isRestoring = false;
      updateBgStyleButtons(page.bgType || 'blank');
      updateNotesInput();
      updateInspector();
      refreshLayersPanel();
      syncActiveCanvasToPage({ generateThumb: true });
      renderFilmstrip();
    });
  }

  function loadDeckObject(rawObj, { recordHistory = true } = {}) {
    const normalized = normalizeDeckPayload(rawObj);
    state.isRestoring = true;
    state.deck = normalized;

    document.getElementById('preset-select').value = state.deck.preset;
    document.getElementById('transition-select').value = state.deck.transition;
    applyArtboardDimensions(state.deck.preset, true);

    const page = getActivePage();
    canvas.discardActiveObject();
    canvas.loadFromJSON(page.fabric, () => {
      canvas.renderAll();
      state.isRestoring = false;
      updateBgStyleButtons(page.bgType || 'blank');
      updateNotesInput();
      updateHistoryButtons();
      updateInspector();
      refreshLayersPanel();
      syncActiveCanvasToPage({ generateThumb: true });
      renderFilmstrip();
      if (recordHistory) saveHistorySnapshot();
    });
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
    document.getElementById('btn-undo').disabled = state.historyIndex <= 0;
    document.getElementById('btn-redo').disabled = state.historyIndex >= state.history.length - 1;
  }

  let liveThumbTimer = null;
  function scheduleLiveThumbnailUpdate() {
    if (state.isRestoring) return;
    clearTimeout(liveThumbTimer);
    liveThumbTimer = setTimeout(() => {
      const page = getActivePage();
      if (!page) return;
      try {
        page.thumbnail = canvas.toDataURL({ format: 'jpeg', quality: 0.55, multiplier: 0.22 });
        const activeImg = document.querySelector('#filmstrip-list .slide-thumb-card.active img');
        if (activeImg && page.thumbnail) {
          activeImg.src = page.thumbnail;
        }
      } catch (_) {}
    }, 140);
  }

  canvas.on('object:added', (e) => {
    if (e.target && !e.target.isGuide) saveHistorySnapshot();
  });
  canvas.on('object:modified', saveHistorySnapshot);
  canvas.on('object:removed', (e) => {
    if (e.target && !e.target.isGuide) saveHistorySnapshot();
  });
  canvas.on('text:changed', () => {
    refreshLayersPanel();
    scheduleLiveThumbnailUpdate();
  });
  canvas.on('object:moving', scheduleLiveThumbnailUpdate);
  canvas.on('object:scaling', scheduleLiveThumbnailUpdate);
  canvas.on('object:rotating', scheduleLiveThumbnailUpdate);
  canvas.on('path:created', scheduleLiveThumbnailUpdate);

  /* -------------------------------------------------------------------------
     ARTBOARD RESIZING & VIEWPORT FIT ZOOM
     ------------------------------------------------------------------------- */
  function applyArtboardDimensions(presetKey, autoFit = true) {
    const p = PRESETS[presetKey] || PRESETS.slide;
    state.deck.preset = presetKey;
    canvas.setWidth(p.width);
    canvas.setHeight(p.height);
    canvas.renderAll();
    document.getElementById('artboard-dims').textContent = `${p.width} × ${p.height}`;
    if (autoFit) fitZoomToViewport();
  }

  function setZoom(newZoom) {
    state.zoom = Math.max(0.25, Math.min(1.6, Number(newZoom.toFixed(2))));
    const wrapper = document.getElementById('canvas-scale-wrapper');
    wrapper.style.transform = `scale(${state.zoom})`;
    document.getElementById('zoom-label').textContent = `${Math.round(state.zoom * 100)}%`;
  }

  function fitZoomToViewport() {
    const stage = document.getElementById('artboard-stage');
    if (!stage) return;
    const availW = Math.max(240, stage.clientWidth - 48);
    const availH = Math.max(200, stage.clientHeight - 72);
    const scale = Math.min(availW / canvas.getWidth(), availH / canvas.getHeight(), 1.0);
    setZoom(scale);
  }

  window.addEventListener('resize', fitZoomToViewport);

  /* -------------------------------------------------------------------------
     FILMSTRIP & MULTI-PAGE CONTROLS
     ------------------------------------------------------------------------- */
  function renderFilmstrip() {
    const list = document.getElementById('filmstrip-list');
    const badge = document.getElementById('page-count-badge');
    if (!list) return;

    const total = state.deck.pages.length;
    if (badge) badge.textContent = `${state.deck.activePageIndex + 1} / ${total}`;

    list.innerHTML = '';
    state.deck.pages.forEach((page, idx) => {
      const isActive = idx === state.deck.activePageIndex;
      const card = document.createElement('div');
      card.className = `slide-thumb-card relative shrink-0 w-32 h-20 p-1 flex flex-col justify-between overflow-hidden ${isActive ? 'active' : ''}`;

      const thumbHtml = page.thumbnail
        ? `<img src="${page.thumbnail}" alt="Slide ${idx + 1}" class="w-full h-14 object-contain rounded-lg bg-white border border-[var(--line-muted)]" />`
        : `<div class="w-full h-14 rounded-lg bg-white border border-[var(--line-muted)] flex items-center justify-center text-[10px] text-[var(--ink-muted)] font-bold">Slide ${idx + 1}</div>`;

      card.innerHTML = `
        ${thumbHtml}
        <div class="flex items-center justify-between px-1 text-[10px] font-bold leading-none">
          <span class="font-mono">${idx + 1}</span>
          <span class="truncate max-w-[82px] text-[var(--ink-muted)]">${escapeHtml(page.title || 'Slide')}</span>
        </div>
        <div class="slide-thumb-actions absolute top-1 right-1 flex items-center gap-0.5 bg-[var(--card)]/95 border border-[var(--line)] rounded-lg p-0.5 shadow-sm">
          <button data-act="left" class="p-0.5 hover:text-[var(--blue)]" title="Move Left"><i data-lucide="chevron-left" class="w-3 h-3"></i></button>
          <button data-act="right" class="p-0.5 hover:text-[var(--blue)]" title="Move Right"><i data-lucide="chevron-right" class="w-3 h-3"></i></button>
          <button data-act="dup" class="p-0.5 hover:text-[var(--green)]" title="Duplicate Slide"><i data-lucide="copy" class="w-3 h-3"></i></button>
          <button data-act="del" class="p-0.5 hover:text-[var(--pink)]" title="Delete Slide"><i data-lucide="trash-2" class="w-3 h-3"></i></button>
        </div>
      `;

      card.addEventListener('click', (e) => {
        const actBtn = e.target.closest('button[data-act]');
        if (actBtn) {
          e.stopPropagation();
          const act = actBtn.dataset.act;
          if (act === 'dup') duplicatePage(idx);
          else if (act === 'del') deletePage(idx);
          else if (act === 'left') movePage(idx, -1);
          else if (act === 'right') movePage(idx, 1);
          return;
        }
        if (idx !== state.deck.activePageIndex) {
          playClickSfx(520);
          loadPageIntoCanvas(idx, { saveCurrent: true });
        }
      });

      list.appendChild(card);
    });

    if (window.lucide) lucide.createIcons();
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function addNewPage(title) {
    playClickSfx(620);
    syncActiveCanvasToPage({ generateThumb: true });
    const num = state.deck.pages.length + 1;
    const newPage = createEmptyPage(title || `Slide ${num}`, 'blank');
    state.deck.pages.splice(state.deck.activePageIndex + 1, 0, newPage);
    loadPageIntoCanvas(state.deck.activePageIndex + 1, { saveCurrent: false });
    saveHistorySnapshot();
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
    saveHistorySnapshot();
    showToast('Duplicated slide');
  }

  function movePage(idx, delta) {
    const target = idx + delta;
    if (target < 0 || target >= state.deck.pages.length) return;
    playClickSfx(540);
    syncActiveCanvasToPage({ generateThumb: true });
    const [moved] = state.deck.pages.splice(idx, 1);
    state.deck.pages.splice(target, 0, moved);
    if (state.deck.activePageIndex === idx) state.deck.activePageIndex = target;
    else if (state.deck.activePageIndex === target) state.deck.activePageIndex = idx;
    renderFilmstrip();
    saveHistorySnapshot();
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
    saveHistorySnapshot();
    showToast('Slide deleted');
  }

  /* -------------------------------------------------------------------------
     SPEAKER NOTES
     ------------------------------------------------------------------------- */
  function updateNotesInput() {
    const page = getActivePage();
    const input = document.getElementById('input-speaker-notes');
    if (input && page) input.value = page.notes || '';
  }

  document.getElementById('btn-toggle-notes').addEventListener('click', () => {
    document.getElementById('speaker-notes-drawer').classList.toggle('hidden');
  });

  document.getElementById('btn-close-notes').addEventListener('click', () => {
    document.getElementById('speaker-notes-drawer').classList.add('hidden');
  });

  document.getElementById('input-speaker-notes').addEventListener('input', (e) => {
    const page = getActivePage();
    if (page) page.notes = e.target.value;
    if (state.setsLib) state.setsLib.markDirty();
  });

  /* -------------------------------------------------------------------------
     STARTER TEMPLATES & MULTI-SLIDE PRESENTATION DECKS
     ------------------------------------------------------------------------- */
  function buildTemplateObjects(templateKey, w, h) {
    const pink = getCssToken('--pink') || '#FF6B9E';
    const blue = getCssToken('--blue') || '#3B82F6';
    const orange = getCssToken('--orange') || '#FF9F1C';
    const green = getCssToken('--green') || '#4CAF50';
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

  function renderObjectsToFabricJson(objs) {
    return {
      version: '5.3.1',
      objects: objs.map((o) => (typeof o.toObject === 'function' ? o.toObject(FABRIC_PROPS) : o)),
      background: '#ffffff'
    };
  }

  function buildLessonDeckObj() {
    const w = PRESETS.slide.width;
    const h = PRESETS.slide.height;

    const slidesSpec = [
      { key: 'slide-title', title: 'Title Slide', notes: 'Welcome students! Ask what they did before coming to school today.' },
      { key: 'slide-objectives', title: 'Learning Goals', notes: 'Read the 3 goals aloud together with the class.' },
      { key: 'slide-columns', title: 'Grammar Compare', notes: 'Highlight the +s ending for He/She/It!' },
      { key: 'slide-quiz', title: 'Quick Check', notes: 'Answer key: B. She brushes her teeth.' }
    ];

    const pages = slidesSpec.map((spec, idx) => ({
      id: `page_deck_${Date.now()}_${idx}`,
      title: spec.title,
      bgType: 'blank',
      notes: spec.notes,
      thumbnail: '',
      fabric: renderObjectsToFabricJson(buildTemplateObjects(spec.key, w, h), w, h)
    }));

    return {
      version: 2,
      preset: 'slide',
      transition: 'fade',
      activePageIndex: 0,
      pages
    };
  }

  function loadLessonDeck() {
    playClickSfx(620);
    applyArtboardDimensions('slide', true);
    loadDeckObject(buildLessonDeckObj(), { recordHistory: true });
    showToast('Loaded 4-Slide Lesson Deck!');
  }

  function loadSingleTemplate(templateKey) {
    playClickSfx(560);
    const insertAsNew = document.getElementById('chk-template-new-page').checked;
    const presetMap = {
      'slide-title': 'slide',
      'slide-columns': 'slide',
      'slide-quiz': 'slide',
      flashcard: 'flashcard',
      worksheet: 'a4',
      poster: 'poster'
    };
    const targetPreset = presetMap[templateKey] || 'slide';
    if (!insertAsNew) {
      applyArtboardDimensions(targetPreset, true);
    }
    const w = canvas.getWidth();
    const h = canvas.getHeight();
    const objs = buildTemplateObjects(templateKey, w, h);

    if (insertAsNew) {
      syncActiveCanvasToPage({ generateThumb: true });
      const newPage = createEmptyPage(templateKey.replace('slide-', '').toUpperCase(), 'blank');
      newPage.fabric = renderObjectsToFabricJson(objs);
      state.deck.pages.splice(state.deck.activePageIndex + 1, 0, newPage);
      loadPageIntoCanvas(state.deck.activePageIndex + 1, { saveCurrent: false });
      saveHistorySnapshot();
      showToast('Inserted template as new slide');
    } else {
      state.isRestoring = true;
      canvas.clear();
      canvas.setBackgroundColor('#ffffff', () => {
        objs.forEach((o) => canvas.add(o));
        const page = getActivePage();
        if (page) page.bgType = 'blank';
        updateBgStyleButtons('blank');
        canvas.renderAll();
        state.isRestoring = false;
        saveHistorySnapshot();
        showToast('Applied template');
      });
    }
  }

  document.querySelectorAll('.deck-card').forEach((btn) => {
    btn.addEventListener('click', () => loadLessonDeck());
  });

  document.querySelectorAll('.tpl-card').forEach((btn) => {
    btn.addEventListener('click', () => loadSingleTemplate(btn.dataset.template));
  });

  /* -------------------------------------------------------------------------
     LEFT TOOL RAIL TABS & ELEMENT CREATORS
     ------------------------------------------------------------------------- */
  document.querySelectorAll('.tool-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      playClickSfx(500);
      const tab = btn.dataset.tab;
      if (tab !== 'draw' && canvas.isDrawingMode) setDrawingMode(false);

      document.querySelectorAll('.tool-tab-btn').forEach((b) => {
        b.classList.remove('bg-[var(--pink)]', 'text-[var(--on-pink)]', 'border-[var(--line)]', 'shadow-[2px_2px_0_var(--line)]');
        b.classList.add('border-transparent');
      });
      btn.classList.add('bg-[var(--pink)]', 'text-[var(--on-pink)]', 'border-[var(--line)]', 'shadow-[2px_2px_0_var(--line)]');
      btn.classList.remove('border-transparent');

      document.querySelectorAll('.tool-panel').forEach((p) => p.classList.add('hidden'));
      document.getElementById(`panel-${tab}`).classList.remove('hidden');
    });
  });

  function centerAndSelect(obj) {
    canvas.add(obj);
    if (typeof canvas.centerObject === 'function') canvas.centerObject(obj);
    if (typeof obj.setCoords === 'function') obj.setCoords();
    canvas.setActiveObject(obj);
    canvas.renderAll();
  }

  // Text creators
  document.getElementById('btn-add-h1').addEventListener('click', () => {
    playClickSfx(600);
    centerAndSelect(new fabric.IText('Big Heading', {
      name: 'Heading', fontFamily: 'Fredoka', fontSize: 48, fontWeight: 'bold', fill: '#18181b'
    }));
  });

  document.getElementById('btn-add-h2').addEventListener('click', () => {
    playClickSfx(580);
    centerAndSelect(new fabric.IText('Subheading Text', {
      name: 'Subheading', fontFamily: 'Fredoka', fontSize: 30, fontWeight: 'bold', fill: '#18181b'
    }));
  });

  document.getElementById('btn-add-body').addEventListener('click', () => {
    playClickSfx(540);
    centerAndSelect(new fabric.Textbox('Tap twice to edit this paragraph for your students.', {
      name: 'Body Text', width: 380, fontFamily: 'Nunito', fontSize: 20, fontWeight: '600', fill: '#27272a'
    }));
  });

  document.getElementById('btn-add-pill').addEventListener('click', () => {
    playClickSfx(620);
    const pillBg = new fabric.Rect({
      width: 210, height: 46, rx: 23, ry: 23,
      fill: getCssToken('--orange') || '#FF9F1C', stroke: '#18181b', strokeWidth: 3,
      originX: 'center', originY: 'center'
    });
    const pillTxt = new fabric.IText('KEY POINT', {
      fontFamily: 'Fredoka', fontSize: 20, fontWeight: 'bold', fill: '#18181b',
      originX: 'center', originY: 'center'
    });
    centerAndSelect(new fabric.Group([pillBg, pillTxt], { name: 'Callout Badge' }));
  });

  // Shapes & Elements
  document.getElementById('btn-shape-rect').addEventListener('click', () => {
    playClickSfx(540);
    centerAndSelect(new fabric.Rect({
      name: 'Card', width: 200, height: 130, rx: 18, ry: 18,
      fill: getCssToken('--blue') || '#3B82F6', stroke: '#18181b', strokeWidth: 3
    }));
  });

  document.getElementById('btn-shape-circle').addEventListener('click', () => {
    playClickSfx(540);
    centerAndSelect(new fabric.Circle({
      name: 'Circle', radius: 68,
      fill: getCssToken('--pink') || '#FF6B9E', stroke: '#18181b', strokeWidth: 3
    }));
  });

  document.getElementById('btn-shape-triangle').addEventListener('click', () => {
    playClickSfx(540);
    centerAndSelect(new fabric.Triangle({
      name: 'Triangle', width: 136, height: 120,
      fill: getCssToken('--orange') || '#FF9F1C', stroke: '#18181b', strokeWidth: 3
    }));
  });

  document.getElementById('btn-shape-star').addEventListener('click', () => {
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

  document.getElementById('btn-shape-arrow').addEventListener('click', () => {
    playClickSfx(560);
    const path = 'M 0 22 L 90 22 L 90 0 L 140 36 L 90 72 L 90 50 L 0 50 Z';
    centerAndSelect(new fabric.Path(path, {
      name: 'Arrow', fill: getCssToken('--green') || '#4CAF50', stroke: '#18181b', strokeWidth: 3
    }));
  });

  document.getElementById('btn-shape-line').addEventListener('click', () => {
    playClickSfx(520);
    centerAndSelect(new fabric.Rect({
      name: 'Divider Line', width: 360, height: 6, rx: 3, ry: 3,
      fill: '#18181b', strokeWidth: 0
    }));
  });

  document.getElementById('btn-shape-bubble').addEventListener('click', () => {
    playClickSfx(580);
    const path = 'M 20 0 H 180 A 20 20 0 0 1 200 20 V 90 A 20 20 0 0 1 180 110 H 80 L 45 142 L 52 110 H 20 A 20 20 0 0 1 0 90 V 20 A 20 20 0 0 1 20 0 Z';
    centerAndSelect(new fabric.Path(path, {
      name: 'Speech Bubble', fill: '#ffffff', stroke: '#18181b', strokeWidth: 3.5
    }));
  });

  // Stickers Grid
  const stickersGrid = document.getElementById('stickers-grid');
  STICKERS.forEach((st) => {
    const btn = document.createElement('button');
    btn.className = 'btn-chunky h-11 bg-[var(--surface-muted)] text-xl flex items-center justify-center hover:bg-[var(--card)]';
    btn.title = st.label;
    btn.textContent = st.emoji;
    btn.addEventListener('click', () => {
      playClickSfx(640);
      centerAndSelect(new fabric.Text(st.emoji, { name: `${st.label} Sticker`, fontSize: 80 }));
    });
    stickersGrid.appendChild(btn);
  });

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
      const maxDim = Math.min(canvas.getWidth(), canvas.getHeight()) * 0.55;
      if (img.width > maxDim || img.height > maxDim) {
        img.scaleToWidth(maxDim);
      }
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

  document.getElementById('input-upload-image').addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) handleImageFile(e.target.files[0]);
    e.target.value = '';
  });

  document.getElementById('btn-media-library').addEventListener('click', async () => {
    if (!window.MediaManager || typeof window.MediaManager.pick !== 'function') {
      showToast('Media Library not loaded');
      return;
    }
    const picked = await window.MediaManager.pick({ title: 'Insert from Media Library' });
    if (picked) {
      insertImageFromUrl(Array.isArray(picked) ? picked[0] : picked);
    }
  });

  const artboardStage = document.getElementById('artboard-stage');
  artboardStage.addEventListener('dragover', (e) => e.preventDefault());
  artboardStage.addEventListener('drop', (e) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageFile(e.dataTransfer.files[0]);
    }
  });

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
     FREEHAND MARKER MODE
     ------------------------------------------------------------------------- */
  function setDrawingMode(enabled) {
    canvas.isDrawingMode = enabled;
    const btn = document.getElementById('btn-toggle-draw');
    const lbl = document.getElementById('draw-mode-label');
    if (enabled) {
      canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
      canvas.freeDrawingBrush.color = state.brushColor;
      canvas.freeDrawingBrush.width = state.brushSize;
      btn.classList.remove('bg-[var(--green)]', 'text-[var(--on-green)]');
      btn.classList.add('bg-[var(--pink)]', 'text-[var(--on-pink)]');
      lbl.textContent = 'Stop Drawing (Select)';
    } else {
      btn.classList.remove('bg-[var(--pink)]', 'text-[var(--on-pink)]');
      btn.classList.add('bg-[var(--green)]', 'text-[var(--on-green)]');
      lbl.textContent = 'Enable Marker Mode';
    }
  }

  document.getElementById('btn-toggle-draw').addEventListener('click', () => {
    playClickSfx(560);
    setDrawingMode(!canvas.isDrawingMode);
  });

  document.getElementById('brush-size-slider').addEventListener('input', (e) => {
    state.brushSize = Number(e.target.value);
    document.getElementById('brush-size-label').textContent = `${state.brushSize}px`;
    if (canvas.freeDrawingBrush) canvas.freeDrawingBrush.width = state.brushSize;
  });

  /* -------------------------------------------------------------------------
     ARTBOARD PAPER BACKGROUND PATTERNS
     ------------------------------------------------------------------------- */
  function updateBgStyleButtons(bgType) {
    document.querySelectorAll('.bg-style-btn').forEach((b) => {
      const isMatch = b.dataset.bg === bgType;
      b.classList.toggle('bg-[var(--blue)]', isMatch);
      b.classList.toggle('text-[var(--on-blue)]', isMatch);
    });
  }

  function setArtboardBackground(bgType) {
    playClickSfx(500);
    const page = getActivePage();
    if (page) page.bgType = bgType;
    updateBgStyleButtons(bgType);

    if (bgType === 'blank') {
      canvas.setBackgroundColor('#ffffff', () => {
        canvas.renderAll();
        saveHistorySnapshot();
      });
      return;
    }

    const pCanvas = document.createElement('canvas');
    const pCtx = pCanvas.getContext('2d');
    if (bgType === 'lined') {
      pCanvas.width = 40;
      pCanvas.height = 36;
      pCtx.fillStyle = '#ffffff';
      pCtx.fillRect(0, 0, 40, 36);
      pCtx.strokeStyle = '#cbd5e1';
      pCtx.lineWidth = 1.5;
      pCtx.beginPath();
      pCtx.moveTo(0, 35);
      pCtx.lineTo(40, 35);
      pCtx.stroke();
    } else if (bgType === 'grid') {
      pCanvas.width = 28;
      pCanvas.height = 28;
      pCtx.fillStyle = '#ffffff';
      pCtx.fillRect(0, 0, 28, 28);
      pCtx.strokeStyle = '#e2e8f0';
      pCtx.lineWidth = 1;
      pCtx.strokeRect(0, 0, 28, 28);
    } else if (bgType === 'dots') {
      pCanvas.width = 24;
      pCanvas.height = 24;
      pCtx.fillStyle = '#ffffff';
      pCtx.fillRect(0, 0, 24, 24);
      pCtx.fillStyle = '#94a3b8';
      pCtx.beginPath();
      pCtx.arc(12, 12, 1.5, 0, Math.PI * 2);
      pCtx.fill();
    }

    const pattern = new fabric.Pattern({ source: pCanvas, repeat: 'repeat' });
    canvas.setBackgroundColor(pattern, () => {
      canvas.renderAll();
      saveHistorySnapshot();
    });
  }

  document.querySelectorAll('.bg-style-btn').forEach((btn) => {
    btn.addEventListener('click', () => setArtboardBackground(btn.dataset.bg));
  });

  /* -------------------------------------------------------------------------
     INSPECTOR, ALIGNMENT, GROUPING & LAYERS
     ------------------------------------------------------------------------- */
  function renderColorSwatches() {
    const palette = getPaletteColors();
    const fillGrid = document.getElementById('fill-swatches');
    const strokeGrid = document.getElementById('stroke-swatches');
    const brushGrid = document.getElementById('brush-colors-grid');

    fillGrid.innerHTML = '';
    strokeGrid.innerHTML = '';
    brushGrid.innerHTML = '';

    palette.forEach((col) => {
      const fBtn = document.createElement('button');
      fBtn.className = 'w-6 h-6 rounded-lg border-2 border-[var(--line)] hover:scale-110 transition';
      fBtn.style.background = col === 'transparent' ? 'repeating-linear-gradient(45deg,#ccc,#ccc 3px,#fff 3px,#fff 6px)' : col;
      fBtn.title = col;
      fBtn.addEventListener('click', () => {
        const obj = canvas.getActiveObject();
        if (!obj) return;
        playClickSfx(580);
        obj.set('fill', col);
        canvas.renderAll();
        saveHistorySnapshot();
      });
      fillGrid.appendChild(fBtn);

      if (col !== 'transparent') {
        const sBtn = document.createElement('button');
        sBtn.className = 'w-5 h-5 rounded-full border-2 border-[var(--line)] hover:scale-110 transition';
        sBtn.style.background = col;
        sBtn.addEventListener('click', () => {
          const obj = canvas.getActiveObject();
          if (!obj) return;
          playClickSfx(580);
          obj.set('stroke', col);
          if (!obj.strokeWidth) {
            obj.set('strokeWidth', 3);
            document.getElementById('prop-stroke-width').value = 3;
            document.getElementById('prop-stroke-label').textContent = '3px';
          }
          canvas.renderAll();
          saveHistorySnapshot();
        });
        strokeGrid.appendChild(sBtn);

        const bBtn = document.createElement('button');
        bBtn.className = 'w-6 h-6 rounded-full border-2 border-[var(--line)] hover:scale-110 transition';
        bBtn.style.background = col;
        bBtn.addEventListener('click', () => {
          playClickSfx(580);
          state.brushColor = col;
          if (canvas.freeDrawingBrush) canvas.freeDrawingBrush.color = col;
        });
        brushGrid.appendChild(bBtn);
      }
    });
  }

  function updateInspector() {
    const obj = canvas.getActiveObject();
    const emptyEl = document.getElementById('inspector-empty');
    const controlsEl = document.getElementById('inspector-controls');
    const badgeEl = document.getElementById('inspector-type-badge');

    if (!obj) {
      emptyEl.classList.remove('hidden');
      controlsEl.classList.add('hidden');
      badgeEl.textContent = 'None';
      refreshLayersPanel();
      return;
    }

    emptyEl.classList.add('hidden');
    controlsEl.classList.remove('hidden');
    badgeEl.textContent = obj.name || obj.type;

    const isLocked = Boolean(obj.lockMovementX);
    document.getElementById('icon-obj-lock').setAttribute('data-lucide', isLocked ? 'lock' : 'unlock');

    const isText = obj.type === 'i-text' || obj.type === 'textbox' || obj.type === 'text';
    document.getElementById('prop-text-section').classList.toggle('hidden', !isText);
    if (isText) {
      document.getElementById('prop-font-family').value = obj.fontFamily || 'Fredoka';
      document.getElementById('prop-font-size').value = Math.round(obj.fontSize || 24);
    }

    const isRect = obj.type === 'rect';
    document.getElementById('prop-radius-section').classList.toggle('hidden', !isRect);
    if (isRect) {
      const rx = Math.round(obj.rx || 0);
      document.getElementById('prop-radius-slider').value = rx;
      document.getElementById('prop-radius-label').textContent = `${rx}px`;
    }

    const sw = Math.round(obj.strokeWidth || 0);
    document.getElementById('prop-stroke-width').value = sw;
    document.getElementById('prop-stroke-label').textContent = `${sw}px`;

    const op = Math.round((obj.opacity ?? 1) * 100);
    document.getElementById('prop-opacity-slider').value = op;
    document.getElementById('prop-opacity-label').textContent = `${op}%`;

    if (window.lucide) lucide.createIcons();
    refreshLayersPanel();
  }

  canvas.on('selection:created', updateInspector);
  canvas.on('selection:updated', updateInspector);
  canvas.on('selection:cleared', updateInspector);

  // Align Tools
  document.querySelectorAll('.align-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const obj = canvas.getActiveObject();
      if (!obj) return;
      playClickSfx(540);
      const cw = canvas.getWidth();
      const ch = canvas.getHeight();
      const bound = obj.getBoundingRect(true, true);
      const mode = btn.dataset.align;

      if (mode === 'left') obj.set('left', obj.left - bound.left);
      else if (mode === 'center-h') obj.set('left', obj.left + (cw / 2 - (bound.left + bound.width / 2)));
      else if (mode === 'right') obj.set('left', obj.left + (cw - (bound.left + bound.width)));
      else if (mode === 'top') obj.set('top', obj.top - bound.top);
      else if (mode === 'center-v') obj.set('top', obj.top + (ch / 2 - (bound.top + bound.height / 2)));
      else if (mode === 'bottom') obj.set('top', obj.top + (ch - (bound.top + bound.height)));

      obj.setCoords();
      canvas.renderAll();
      saveHistorySnapshot();
    });
  });

  // Group / Ungroup
  function toggleGroupSelected() {
    const active = canvas.getActiveObject();
    if (!active) return;
    playClickSfx(580);
    if (active.type === 'activeSelection') {
      active.toGroup();
      canvas.requestRenderAll();
      saveHistorySnapshot();
      showToast('Grouped elements');
    } else if (active.type === 'group') {
      active.toActiveSelection();
      canvas.requestRenderAll();
      saveHistorySnapshot();
      showToast('Ungrouped elements');
    }
  }
  document.getElementById('btn-obj-group').addEventListener('click', toggleGroupSelected);

  // Text Inspector
  document.getElementById('prop-font-family').addEventListener('change', (e) => {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    obj.set('fontFamily', e.target.value);
    canvas.renderAll();
    saveHistorySnapshot();
  });

  document.getElementById('prop-font-size').addEventListener('input', (e) => {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    obj.set('fontSize', Math.max(10, Number(e.target.value) || 24));
    canvas.renderAll();
    saveHistorySnapshot();
  });

  document.querySelectorAll('.text-align-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const obj = canvas.getActiveObject();
      if (!obj) return;
      obj.set('textAlign', btn.dataset.alignText);
      canvas.renderAll();
      saveHistorySnapshot();
    });
  });

  document.getElementById('btn-text-bold').addEventListener('click', () => {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    obj.set('fontWeight', obj.fontWeight === 'bold' ? 'normal' : 'bold');
    canvas.renderAll();
    saveHistorySnapshot();
  });

  document.getElementById('btn-text-italic').addEventListener('click', () => {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    obj.set('fontStyle', obj.fontStyle === 'italic' ? 'normal' : 'italic');
    canvas.renderAll();
    saveHistorySnapshot();
  });

  document.getElementById('prop-stroke-width').addEventListener('input', (e) => {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    const val = Number(e.target.value);
    document.getElementById('prop-stroke-label').textContent = `${val}px`;
    obj.set('strokeWidth', val);
    if (val > 0 && !obj.stroke) obj.set('stroke', '#18181b');
    canvas.renderAll();
    saveHistorySnapshot();
  });

  document.getElementById('prop-radius-slider').addEventListener('input', (e) => {
    const obj = canvas.getActiveObject();
    if (!obj || obj.type !== 'rect') return;
    const val = Number(e.target.value);
    document.getElementById('prop-radius-label').textContent = `${val}px`;
    obj.set({ rx: val, ry: val });
    canvas.renderAll();
    saveHistorySnapshot();
  });

  document.getElementById('prop-opacity-slider').addEventListener('input', (e) => {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    const val = Number(e.target.value);
    document.getElementById('prop-opacity-label').textContent = `${val}%`;
    obj.set('opacity', val / 100);
    canvas.renderAll();
    saveHistorySnapshot();
  });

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

  function deleteSelected() {
    const active = canvas.getActiveObjects();
    if (!active.length) return;
    playClickSfx(360);
    canvas.discardActiveObject();
    active.forEach((o) => canvas.remove(o));
    canvas.requestRenderAll();
    updateInspector();
  }

  document.getElementById('btn-obj-duplicate').addEventListener('click', duplicateSelected);
  document.getElementById('btn-obj-delete').addEventListener('click', deleteSelected);

  document.getElementById('btn-obj-lock').addEventListener('click', () => {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    playClickSfx(520);
    const lock = !obj.lockMovementX;
    obj.set({
      lockMovementX: lock, lockMovementY: lock,
      lockRotation: lock, lockScalingX: lock, lockScalingY: lock,
      hasControls: !lock
    });
    canvas.renderAll();
    updateInspector();
    saveHistorySnapshot();
  });

  document.getElementById('btn-layer-up').addEventListener('click', () => {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    canvas.bringForward(obj);
    canvas.renderAll();
    saveHistorySnapshot();
  });

  document.getElementById('btn-layer-down').addEventListener('click', () => {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    canvas.sendBackwards(obj);
    canvas.renderAll();
    saveHistorySnapshot();
  });

  function refreshLayersPanel() {
    const listEl = document.getElementById('layers-list');
    const objs = canvas.getObjects().filter((o) => !o.isGuide);
    document.getElementById('layers-count').textContent = objs.length;

    const active = canvas.getActiveObject();
    listEl.innerHTML = '';

    [...objs].reverse().forEach((obj) => {
      const isSelected = active === obj;
      const row = document.createElement('div');
      row.className = `px-2 py-1.5 rounded-xl border-2 text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition ${
        isSelected
          ? 'bg-[var(--pink)] text-[var(--on-pink)] border-[var(--line)]'
          : 'bg-[var(--card)] border-[var(--line-muted)] hover:border-[var(--line)]'
      }`;
      const label = obj.name || (obj.text ? `"${obj.text.slice(0, 14)}"` : obj.type);
      row.innerHTML = `
        <span class="truncate">${escapeHtml(label)}</span>
        ${obj.lockMovementX ? '<i data-lucide="lock" class="w-3 h-3 shrink-0"></i>' : ''}
      `;
      row.addEventListener('click', () => {
        canvas.setActiveObject(obj);
        canvas.renderAll();
      });
      listEl.appendChild(row);
    });

    if (window.lucide) lucide.createIcons();
  }

  /* -------------------------------------------------------------------------
     COLLAPSIBLE PANELS
     ------------------------------------------------------------------------- */
  document.getElementById('btn-toggle-left').addEventListener('click', () => {
    document.getElementById('left-rail').classList.toggle('studio-sidebar-collapsed');
    setTimeout(fitZoomToViewport, 30);
  });

  document.getElementById('btn-toggle-right').addEventListener('click', () => {
    document.getElementById('right-rail').classList.toggle('studio-sidebar-collapsed');
    setTimeout(fitZoomToViewport, 30);
  });

  document.getElementById('btn-toggle-filmstrip').addEventListener('click', () => {
    state.filmstripCollapsed = !state.filmstripCollapsed;
    document.getElementById('filmstrip-list').classList.toggle('hidden', state.filmstripCollapsed);
    setTimeout(fitZoomToViewport, 30);
  });

  document.getElementById('btn-add-page').addEventListener('click', () => addNewPage());

  document.getElementById('transition-select').addEventListener('change', (e) => {
    state.deck.transition = e.target.value;
    saveHistorySnapshot();
  });

  /* -------------------------------------------------------------------------
     OFFSCREEN RENDERING & PRESENTATION MODE
     ------------------------------------------------------------------------- */
  function renderPageToDataUrl(page, multiplier = 2) {
    return new Promise((resolve) => {
      const p = PRESETS[state.deck.preset] || PRESETS.slide;
      const CanvasCtor = typeof fabric.StaticCanvas === 'function' ? fabric.StaticCanvas : fabric.Canvas;
      const el = typeof fabric.StaticCanvas === 'function' ? null : document.createElement('canvas');
      const tmp = new CanvasCtor(el, {
        width: p.width,
        height: p.height,
        backgroundColor: '#ffffff'
      });
      tmp.loadFromJSON(page.fabric, () => {
        tmp.renderAll();
        const url = tmp.toDataURL({ format: 'png', multiplier });
        if (typeof tmp.dispose === 'function') tmp.dispose();
        resolve(url);
      });
    });
  }

  async function startPresentation(startIndex = 0) {
    playClickSfx(680);
    syncActiveCanvasToPage({ generateThumb: true });
    state.pres.slidesData = await Promise.all(
      state.deck.pages.map((p) => renderPageToDataUrl(p, 2))
    );
    state.pres.active = true;
    state.pres.index = Math.max(0, Math.min(state.deck.pages.length - 1, startIndex));
    state.pres.chalkStrokes = {};
    state.pres.mode = 'none';

    const overlay = document.getElementById('presentation-overlay');
    overlay.classList.remove('hidden');

    if (overlay.requestFullscreen) {
      overlay.requestFullscreen().catch(() => {});
    }

    updatePresSlideDisplay(false);
    startPresAnnotationLoop();
  }

  function exitPresentation() {
    if (!state.pres.active) return;
    state.pres.active = false;
    state.pres.mode = 'none';
    if (state.pres.rafId) cancelAnimationFrame(state.pres.rafId);

    document.getElementById('presentation-overlay').classList.add('hidden');
    document.getElementById('pres-notes-card').classList.add('hidden');
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }

  function sizePresFrame() {
    const p = PRESETS[state.deck.preset] || PRESETS.slide;
    const wrapper = document.getElementById('pres-stage-wrapper');
    const frame = document.getElementById('pres-slide-frame');
    const annCanvas = document.getElementById('pres-annotate-canvas');
    if (!wrapper || !frame) return;

    const maxW = Math.max(320, wrapper.clientWidth - 48);
    const maxH = Math.max(240, wrapper.clientHeight - 96);
    const scale = Math.min(maxW / p.width, maxH / p.height);
    const fw = Math.round(p.width * scale);
    const fh = Math.round(p.height * scale);

    frame.style.width = `${fw}px`;
    frame.style.height = `${fh}px`;
    annCanvas.width = fw;
    annCanvas.height = fh;
  }

  function updatePresSlideDisplay(animate = true) {
    const idx = state.pres.index;
    const total = state.pres.slidesData.length;
    const frame = document.getElementById('pres-slide-frame');
    const img = document.getElementById('pres-slide-img');
    const trans = state.deck.transition;

    const applySlide = () => {
      sizePresFrame();
      img.src = state.pres.slidesData[idx] || '';
      document.getElementById('pres-counter').textContent = `${idx + 1} / ${total}`;
      document.getElementById('btn-pres-prev').disabled = idx <= 0;
      document.getElementById('btn-pres-next').disabled = idx >= total - 1;

      const page = state.deck.pages[idx];
      document.getElementById('pres-notes-text').textContent = (page && page.notes) ? page.notes : 'No speaker notes for this slide.';
      updatePresModeButtons();
    };

    if (animate && trans !== 'none') {
      const cls = trans === 'slide' ? 'trans-slide-out' : 'trans-fade-out';
      frame.classList.add(cls);
      setTimeout(() => {
        applySlide();
        frame.classList.remove(cls);
      }, 160);
    } else {
      applySlide();
    }
  }

  function updatePresModeButtons() {
    const laserBtn = document.getElementById('btn-pres-laser');
    const chalkBtn = document.getElementById('btn-pres-chalk');
    const clearBtn = document.getElementById('btn-pres-clear-chalk');
    const annCanvas = document.getElementById('pres-annotate-canvas');

    laserBtn.classList.toggle('bg-[var(--pink)]', state.pres.mode === 'laser');
    laserBtn.classList.toggle('text-[var(--on-pink)]', state.pres.mode === 'laser');
    chalkBtn.classList.toggle('bg-[var(--orange)]', state.pres.mode === 'chalk');
    chalkBtn.classList.toggle('text-[var(--on-orange)]', state.pres.mode === 'chalk');

    const hasChalk = (state.pres.chalkStrokes[state.pres.index] || []).length > 0;
    clearBtn.classList.toggle('hidden', state.pres.mode !== 'chalk' && !hasChalk);
    annCanvas.style.cursor = state.pres.mode === 'none' ? 'default' : 'crosshair';
  }

  function startPresAnnotationLoop() {
    const annCanvas = document.getElementById('pres-annotate-canvas');
    const ctx = annCanvas.getContext('2d');

    const tick = () => {
      if (!state.pres.active) return;
      ctx.clearRect(0, 0, annCanvas.width, annCanvas.height);

      // Draw persistent chalk strokes for active slide
      const strokes = state.pres.chalkStrokes[state.pres.index] || [];
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ff4785';
      for (const stroke of strokes) {
        if (stroke.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(stroke[0].x * annCanvas.width, stroke[0].y * annCanvas.height);
        for (let i = 1; i < stroke.length; i++) {
          ctx.lineTo(stroke[i].x * annCanvas.width, stroke[i].y * annCanvas.height);
        }
        ctx.stroke();
      }

      // Draw fading laser trail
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
          ctx.moveTo(p0.x * annCanvas.width, p0.y * annCanvas.height);
          ctx.lineTo(p1.x * annCanvas.width, p1.y * annCanvas.height);
          ctx.stroke();
        }
        const head = state.pres.laserTrail[state.pres.laserTrail.length - 1];
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(head.x * annCanvas.width, head.y * annCanvas.height, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      state.pres.rafId = requestAnimationFrame(tick);
    };
    tick();
  }

  const annCanvasEl = document.getElementById('pres-annotate-canvas');
  function getNormCoords(e) {
    const rect = annCanvasEl.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height
    };
  }

  annCanvasEl.addEventListener('pointerdown', (e) => {
    if (state.pres.mode === 'chalk') {
      state.pres.isDrawing = true;
      const pt = getNormCoords(e);
      if (!state.pres.chalkStrokes[state.pres.index]) state.pres.chalkStrokes[state.pres.index] = [];
      state.pres.currentStroke = [pt];
      state.pres.chalkStrokes[state.pres.index].push(state.pres.currentStroke);
      updatePresModeButtons();
    } else if (state.pres.mode === 'none') {
      // Click slide to advance
      if (state.pres.index < state.pres.slidesData.length - 1) {
        state.pres.index++;
        updatePresSlideDisplay(true);
      }
    }
  });

  annCanvasEl.addEventListener('pointermove', (e) => {
    if (state.pres.mode === 'laser') {
      const pt = getNormCoords(e);
      state.pres.laserTrail.push({ x: pt.x, y: pt.y, t: Date.now() });
    } else if (state.pres.mode === 'chalk' && state.pres.isDrawing && state.pres.currentStroke) {
      state.pres.currentStroke.push(getNormCoords(e));
    }
  });

  window.addEventListener('pointerup', () => {
    state.pres.isDrawing = false;
    state.pres.currentStroke = null;
  });

  document.getElementById('btn-present').addEventListener('click', () => startPresentation(0));
  document.getElementById('btn-pres-exit').addEventListener('click', exitPresentation);
  document.getElementById('btn-pres-prev').addEventListener('click', () => {
    if (state.pres.index > 0) { state.pres.index--; updatePresSlideDisplay(true); }
  });
  document.getElementById('btn-pres-next').addEventListener('click', () => {
    if (state.pres.index < state.pres.slidesData.length - 1) { state.pres.index++; updatePresSlideDisplay(true); }
  });
  document.getElementById('btn-pres-laser').addEventListener('click', () => {
    state.pres.mode = state.pres.mode === 'laser' ? 'none' : 'laser';
    updatePresModeButtons();
  });
  document.getElementById('btn-pres-chalk').addEventListener('click', () => {
    state.pres.mode = state.pres.mode === 'chalk' ? 'none' : 'chalk';
    updatePresModeButtons();
  });
  document.getElementById('btn-pres-clear-chalk').addEventListener('click', () => {
    state.pres.chalkStrokes[state.pres.index] = [];
    updatePresModeButtons();
  });
  document.getElementById('btn-pres-notes').addEventListener('click', () => {
    document.getElementById('pres-notes-card').classList.toggle('hidden');
  });
  document.getElementById('btn-pres-close-notes').addEventListener('click', () => {
    document.getElementById('pres-notes-card').classList.add('hidden');
  });

  /* -------------------------------------------------------------------------
     TOP BAR ACTIONS: PRESETS, ZOOM, EXPORT PNG, MULTI-PAGE PDF, JSON, THEMES
     ------------------------------------------------------------------------- */
  document.getElementById('preset-select').addEventListener('change', (e) => {
    playClickSfx(540);
    applyArtboardDimensions(e.target.value, true);
    saveHistorySnapshot();
  });

  document.getElementById('btn-undo').addEventListener('click', undo);
  document.getElementById('btn-redo').addEventListener('click', redo);
  document.getElementById('btn-zoom-in').addEventListener('click', () => setZoom(state.zoom + 0.1));
  document.getElementById('btn-zoom-out').addEventListener('click', () => setZoom(state.zoom - 0.1));
  document.getElementById('btn-zoom-fit').addEventListener('click', fitZoomToViewport);

  document.getElementById('btn-export-png').addEventListener('click', () => {
    playClickSfx(680);
    canvas.discardActiveObject();
    canvas.renderAll();
    const link = document.createElement('a');
    link.download = `klasskit-studio-slide${state.deck.activePageIndex + 1}-${Date.now()}.png`;
    link.href = canvas.toDataURL({ format: 'png', multiplier: 2 });
    link.click();
    showToast('Exported 2x High-Res PNG!');
  });

  document.getElementById('btn-print').addEventListener('click', async () => {
    playClickSfx(600);
    syncActiveCanvasToPage({ generateThumb: true });
    const printArea = document.getElementById('print-export-area');
    printArea.innerHTML = '';

    const urls = await Promise.all(state.deck.pages.map((p) => renderPageToDataUrl(p, 2)));
    urls.forEach((url, idx) => {
      const pageDiv = document.createElement('div');
      pageDiv.className = 'print-page';
      const img = document.createElement('img');
      img.src = url;
      img.alt = `Slide ${idx + 1}`;
      pageDiv.appendChild(img);
      printArea.appendChild(pageDiv);
    });

    printArea.classList.remove('hidden');
    setTimeout(() => {
      window.print();
      printArea.classList.add('hidden');
    }, 150);
  });

  document.getElementById('btn-save-json').addEventListener('click', () => {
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

  document.getElementById('input-load-json').addEventListener('change', (e) => {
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

  /* -------------------------------------------------------------------------
     10-THEME SWITCHER & BLACKBOARD DARK MODE
     ------------------------------------------------------------------------- */
  function currentColorTheme() {
    if (window.KlassKitTheme && typeof KlassKitTheme.getColorTheme === 'function') {
      return KlassKitTheme.getColorTheme();
    }
    return document.documentElement.dataset.colorTheme || 'rainbow';
  }

  function applyTheme(themeId) {
    state.theme = themeId;
    if (window.KlassKitTheme && typeof KlassKitTheme.applyColorTheme === 'function') {
      KlassKitTheme.applyColorTheme(themeId);
    } else {
      document.documentElement.dataset.colorTheme = themeId;
    }
    const themeMeta = getThemeList().find((t) => t.id === themeId);
    if (themeMeta) {
      document.getElementById('current-theme-label').textContent = themeMeta.name;
    }
    renderColorSwatches();
    showToast(`Theme: ${themeMeta ? themeMeta.name : themeId}`);
  }

  const themeListEl = document.getElementById('theme-options-list');
  getThemeList().forEach((t) => {
    const btn = document.createElement('button');
    btn.className = 'w-full px-2.5 py-1.5 rounded-xl hover:bg-[var(--surface-muted)] flex items-center gap-2 text-xs font-bold text-left';
    btn.innerHTML = `
      <span class="w-3.5 h-3.5 rounded-full border border-[var(--line)] shrink-0" style="background:${t.swatch}"></span>
      <span>${t.name}</span>
    `;
    btn.addEventListener('click', () => {
      playClickSfx(580);
      applyTheme(t.id);
      document.getElementById('theme-dropdown').classList.add('hidden');
    });
    themeListEl.appendChild(btn);
  });

  document.getElementById('btn-theme-menu').addEventListener('click', (e) => {
    e.stopPropagation();
    document.getElementById('theme-dropdown').classList.toggle('hidden');
  });

  document.addEventListener('click', () => {
    document.getElementById('theme-dropdown').classList.add('hidden');
  });

  document.getElementById('btn-dark-mode').addEventListener('click', () => {
    playClickSfx(490);
    const nextDark = !document.documentElement.classList.contains('dark');
    state.darkMode = nextDark;
    if (window.KlassKitTheme && typeof KlassKitTheme.applyMode === 'function') {
      KlassKitTheme.applyMode(nextDark);
    } else {
      document.documentElement.classList.toggle('dark', nextDark);
    }
    try { localStorage.setItem('theme_classroom-studio', nextDark ? 'dark' : 'light'); } catch (_) {}
    document.getElementById('icon-dark-mode').setAttribute('data-lucide', nextDark ? 'sun' : 'moon');
    if (window.lucide) lucide.createIcons();
  });

  document.getElementById('btn-sfx').addEventListener('click', () => {
    state.sfxEnabled = !state.sfxEnabled;
    if (state.sfxEnabled) playClickSfx(660);
    document.getElementById('icon-sfx').setAttribute('data-lucide', state.sfxEnabled ? 'volume-2' : 'volume-x');
    if (window.lucide) lucide.createIcons();
    showToast(state.sfxEnabled ? 'Sound effects ON' : 'Sound effects OFF');
  });

  /* -------------------------------------------------------------------------
     KEYBOARD SHORTCUTS (STUDIO + PRESENTATION MODE)
     ------------------------------------------------------------------------- */
  window.addEventListener('keydown', (e) => {
    // Presentation Mode shortcuts
    if (state.pres.active) {
      if (e.key === 'Escape') {
        e.preventDefault();
        exitPresentation();
      } else if (['ArrowRight', ' ', 'Enter', 'PageDown'].includes(e.key)) {
        e.preventDefault();
        if (state.pres.index < state.pres.slidesData.length - 1) {
          state.pres.index++;
          updatePresSlideDisplay(true);
        }
      } else if (['ArrowLeft', 'Backspace', 'PageUp'].includes(e.key)) {
        e.preventDefault();
        if (state.pres.index > 0) {
          state.pres.index--;
          updatePresSlideDisplay(true);
        }
      } else if (e.key.toLowerCase() === 'l') {
        state.pres.mode = state.pres.mode === 'laser' ? 'none' : 'laser';
        updatePresModeButtons();
      } else if (e.key.toLowerCase() === 'd') {
        state.pres.mode = state.pres.mode === 'chalk' ? 'none' : 'chalk';
        updatePresModeButtons();
      } else if (e.key.toLowerCase() === 'n') {
        document.getElementById('pres-notes-card').classList.toggle('hidden');
      }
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

    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
      return;
    }
    if (mod && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redo();
      return;
    }
    if (mod && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      duplicateSelected();
      return;
    }
    if (mod && e.key.toLowerCase() === 'g') {
      e.preventDefault();
      toggleGroupSelected();
      return;
    }
    if (mod && e.key.toLowerCase() === 'c' && activeObj) {
      e.preventDefault();
      activeObj.clone((cloned) => {
        state.clipboardJson = cloned.toObject(FABRIC_PROPS);
        showToast('Copied element');
      }, FABRIC_PROPS);
      return;
    }
    if (mod && e.key.toLowerCase() === 'v' && state.clipboardJson) {
      e.preventDefault();
      fabric.util.enlivenObjects([state.clipboardJson], (objs) => {
        if (!objs || !objs[0]) return;
        const pasted = objs[0];
        pasted.set({ left: (pasted.left || 50) + 20, top: (pasted.top || 50) + 20 });
        canvas.add(pasted);
        canvas.setActiveObject(pasted);
        canvas.requestRenderAll();
        saveHistorySnapshot();
      });
      return;
    }

    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      deleteSelected();
      return;
    }

    if (activeObj && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      if (e.key === 'ArrowUp') activeObj.top -= step;
      if (e.key === 'ArrowDown') activeObj.top += step;
      if (e.key === 'ArrowLeft') activeObj.left -= step;
      if (e.key === 'ArrowRight') activeObj.left += step;
      activeObj.setCoords();
      canvas.renderAll();
      saveHistorySnapshot();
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
        const badge = document.getElementById('active-deck-badge');
        if (badge && state.setsLib) {
          badge.textContent = state.setsLib.getActiveTitle() || 'Unsaved Deck';
        }
      }
    });

    document.getElementById('btn-open-library').addEventListener('click', () => {
      state.setsLib.openLibrary();
    });
    document.getElementById('btn-save-set').addEventListener('click', () => {
      state.setsLib.openSaveModal();
    });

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

    const activeTheme = currentColorTheme();
    state.theme = activeTheme;
    const themeMeta = getThemeList().find((t) => t.id === activeTheme);
    if (themeMeta) document.getElementById('current-theme-label').textContent = themeMeta.name;

    const isDark = document.documentElement.classList.contains('dark');
    state.darkMode = isDark;
    document.getElementById('icon-dark-mode').setAttribute('data-lucide', isDark ? 'sun' : 'moon');

    renderColorSwatches();
    if (window.lucide) lucide.createIcons();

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
  });
})();
