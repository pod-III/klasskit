/* ==========================================================================
   WORLD ITEMS — REFACTORED SCENE & WORKSHEET CONTROLLER
   KlassKit Interactive World & ESL Printable Activity
   ========================================================================== */
(function () {
  'use strict';

  const {
    SVG_W,
    SVG_H,
    STORAGE_KEY,
    MODE_KEY,
    MAX_HISTORY,
    COLOR_SWATCHES,
    CATEGORIES,
    SHARED_DEFS,
    SURFACES,
    ITEM_CATALOG,
    ITEM_MAP,
    SURFACE_MAP,
    ITEM_IDS,
    mulberry32,
    hashString,
    renderSurfaceMarkup,
  } = window.WorldItemsData;

  /* ------------------------------------------------------------------
     1. UTILITIES
  ------------------------------------------------------------------ */
  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function debounce(fn, ms) {
    let timer = null;
    return function (...args) {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), ms);
    };
  }

  function refreshIcons(root) {
    if (!window.lucide) return;
    if (root && typeof lucide.createIcons === 'function') {
      try {
        lucide.createIcons({ root });
        return;
      } catch (_) {
        // Fallback for older Lucide signatures
      }
    }
    lucide.createIcons();
  }

  function notify(msg, type = 'info') {
    if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
      window.KlassKitModalToast.toast(msg, type, { duration: 2200 });
    } else if (typeof window.showToast === 'function') {
      window.showToast(msg, type);
    }
  }

  // Lazy Web Audio API SFX
  let audioCtx = null;
  function playSfx(type = 'pop') {
    if (!state.sfx) return;
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audioCtx = new AC();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.connect(g);
      g.connect(audioCtx.destination);
      const t = audioCtx.currentTime;
      o.type = type === 'shuffle' ? 'triangle' : 'sine';
      const f1 = type === 'delete' ? 280 : type === 'shuffle' ? 320 : 500;
      const f2 = type === 'delete' ? 120 : type === 'shuffle' ? 640 : 680;
      o.frequency.setValueAtTime(f1, t);
      o.frequency.exponentialRampToValueAtTime(f2, t + 0.065);
      g.gain.setValueAtTime(0.06, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      o.start(t);
      o.stop(t + 0.085);
    } catch (_) {}
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ------------------------------------------------------------------
     2. STATE, INDEX & PERSISTENCE
  ------------------------------------------------------------------ */
  const DEFAULT_STATE = {
    sfx: true,
    sceneId: 'wooden-desk',
    density: 'medium',
    layout: 'cluster',
    itemScale: 1,
    seed: 'klasskit-01',
    randomColors: true,
    allowDupes: false,
    shadows: true,
    detailedShading: true,
    paperSize: 'A4',
    mode: 'numbered',
    cutoutCols: 4,
    cutoutWords: true,
    showHeader: true,
    showWordBank: true,
    taskLabel: true,
    taskISpy: false,
    taskPrep: false,
    taskDescribe: false,
    showArticles: true,
    zoom: 1,
    wsTitle: SURFACES[0].prompt,
    items: [],
    selectedUid: null,
  };

  let state = { ...DEFAULT_STATE };
  let itemByUid = new Map();
  let activeCategory = 'All';
  let history = [];
  let historyIdx = -1;
  let dragState = null;
  let dragRafId = 0;
  let pendingDragEvent = null;
  let cachedTheme = document.documentElement.getAttribute('data-theme') || 'rainbow';

  const IMAGE_ITEM_ID = '__image__';
  const resolvedImageUrls = new Map();
  const pendingImageResolves = new Set();

  function isValidItem(it) {
    return Boolean(it && (ITEM_MAP.has(it.id) || (it.id === IMAGE_ITEM_ID && typeof it.imageRef === 'string' && it.imageRef)));
  }

  function inferArticle(word) {
    const first = String(word || '').trim().toLowerCase()[0];
    return 'aeiou'.includes(first) ? 'an' : 'a';
  }

  function getItemMeta(it) {
    if (!it) return null;
    if (it.id === IMAGE_ITEM_ID) {
      const name = String(it.name || 'image').trim() || 'image';
      return {
        id: IMAGE_ITEM_ID,
        name,
        plural: it.plural || (name.endsWith('s') ? name : `${name}s`),
        article: it.article || inferArticle(name),
        colorable: false,
        defaultColor: '#ffffff',
        isImage: true,
      };
    }
    return ITEM_MAP.get(it.id) || null;
  }

  function getResolvedImageUrl(ref) {
    if (!ref) return '';
    if (resolvedImageUrls.has(ref)) return resolvedImageUrls.get(ref);
    if (!/^kkmedia:\/\//i.test(ref)) {
      resolvedImageUrls.set(ref, ref);
      return ref;
    }
    if (!pendingImageResolves.has(ref) && window.KlassKitMediaInput && typeof window.KlassKitMediaInput.resolveUrl === 'function') {
      pendingImageResolves.add(ref);
      Promise.resolve(window.KlassKitMediaInput.resolveUrl(ref))
        .then((url) => {
          pendingImageResolves.delete(ref);
          if (url) {
            resolvedImageUrls.set(ref, url);
            renderSceneSvg();
            renderCutOutGrid();
          }
        })
        .catch(() => pendingImageResolves.delete(ref));
    }
    return '';
  }

  function renderItemGraphic(it, d) {
    if (it.id === IMAGE_ITEM_ID) {
      const href = getResolvedImageUrl(it.imageRef);
      if (!href) {
        return `<rect x="8" y="8" width="84" height="84" rx="12" fill="#f1f5f9" stroke="#1a1a1a" stroke-width="2.5" stroke-dasharray="6 4"/><text x="50" y="54" text-anchor="middle" font-size="11" font-weight="700" fill="#64748b" font-family="Nunito,sans-serif">IMG</text>`;
      }
      return `<image href="${escapeHtml(href)}" x="4" y="4" width="92" height="92" preserveAspectRatio="xMidYMid meet"/>`;
    }
    return d.draw(it.color || d.defaultColor, it.uid);
  }

  function rebuildItemIndex() {
    itemByUid = new Map();
    for (let i = 0; i < state.items.length; i++) {
      itemByUid.set(state.items[i].uid, state.items[i]);
    }
  }

  function getSelectedItem() {
    return state.selectedUid ? itemByUid.get(state.selectedUid) || null : null;
  }

  function isPaperTheme() {
    return (document.documentElement.getAttribute('data-theme') || cachedTheme) === 'paper';
  }

  function updateHistoryButtons() {
    dom.undoBtn.disabled = historyIdx <= 0;
    dom.redoBtn.disabled = historyIdx >= history.length - 1;
  }

  function pushHistory() {
    const snap = JSON.stringify(state.items);
    if (historyIdx >= 0 && history[historyIdx] === snap) {
      updateHistoryButtons();
      return;
    }
    history = history.slice(0, historyIdx + 1);
    history.push(snap);
    if (history.length > MAX_HISTORY) history.shift();
    historyIdx = history.length - 1;
    updateHistoryButtons();
  }

  function saveStateNow() {
    try {
      const payload = { ...state, selectedUid: null };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }
  const saveState = debounce(saveStateNow, 180);

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return false;
      state = { ...DEFAULT_STATE, ...parsed, selectedUid: null };
      if (!SURFACE_MAP.has(state.sceneId)) state.sceneId = SURFACES[0].id;
      if (!Array.isArray(state.items)) state.items = [];
      state.items = state.items.filter(isValidItem);
      rebuildItemIndex();
      return true;
    } catch (_) {
      return false;
    }
  }

  /* ------------------------------------------------------------------
     3. CACHED DOM REFERENCES
  ------------------------------------------------------------------ */
  const dom = {
    defsSprite: $('wi-defs-sprite'),
    printPageStyle: $('wi-print-page-style'),
    btnQcQuick: $('btn-qc-quick'),
    btnQcCustom: $('btn-qc-custom'),
    btnToggleLeft: $('btn-toggle-left'),
    btnToggleRight: $('btn-toggle-right'),
    railLeft: $('rail-left'),
    railRight: $('rail-right'),
    undoBtn: $('undoBtn'),
    redoBtn: $('redoBtn'),
    darkModeBtn: $('darkModeBtn'),
    sfxBtn: $('sfxBtn'),
    btnExportMenu: $('btn-export-menu'),
    exportDropdown: $('export-dropdown'),
    exportSvgBtn: $('exportSvgBtn'),
    exportPngBtn: $('exportPngBtn'),
    exportJsonBtn: $('exportJsonBtn'),
    loadJsonBtn: $('loadJsonBtn'),
    loadJsonInput: $('loadJsonInput'),
    printBtn: $('printBtn'),
    sceneSelect: $('sceneSelect'),
    densityGroup: $('densityGroup'),
    layoutGroup: $('layoutGroup'),
    modeGroup: $('modeGroup'),
    itemScaleRange: $('itemScaleRange'),
    itemScaleLabel: $('itemScaleLabel'),
    seedInput: $('seedInput'),
    shuffleBtn: $('shuffleBtn'),
    generateBtn: $('generateBtn'),
    paperSizeSelect: $('paperSizeSelect'),
    clearSceneBtn: $('clearSceneBtn'),
    resetAppBtn: $('resetAppBtn'),
    cutoutControls: $('cutoutControls'),
    cutoutColsSelect: $('cutoutColsSelect'),
    cutoutWordsToggle: $('cutoutWordsToggle'),
    zoomOutBtn: $('zoomOutBtn'),
    zoomInBtn: $('zoomInBtn'),
    zoomLabel: $('zoomLabel'),
    itemCountBadge: $('itemCountBadge'),
    inspectorBar: $('inspectorBar'),
    inspName: $('inspName'),
    inspLabelInput: $('inspLabelInput'),
    inspScale: $('inspScale'),
    inspRot: $('inspRot'),
    inspSwatches: $('inspSwatches'),
    flipBtn: $('flipBtn'),
    bringFwdBtn: $('bringFwdBtn'),
    sendBackBtn: $('sendBackBtn'),
    lockItemBtn: $('lockItemBtn'),
    dupItemBtn: $('dupItemBtn'),
    delItemBtn: $('delItemBtn'),
    printableSheet: $('printableSheet'),
    wsHeader: $('wsHeader'),
    wsTitleInput: $('wsTitleInput'),
    sceneDropZone: $('sceneDropZone'),
    sceneSvg: $('sceneSvg'),
    cutoutGrid: $('cutoutGrid'),
    wsTasks: $('wsTasks'),
    wsFooterMeta: $('wsFooterMeta'),
    quickTitleInput: $('quick-title-input'),
    quickSceneSelect: $('quick-scene-select'),
    quickModeSelect: $('quick-mode-select'),
    btnQuickGenerate: $('btn-quick-generate'),
    drawerSearch: $('drawerSearch'),
    btnAddImgUpload: $('btn-add-img-upload'),
    btnAddImgLibrary: $('btn-add-img-library'),
    btnAddImgUrl: $('btn-add-img-url'),
    addImageFileInput: $('addImageFileInput'),
    catChips: $('catChips'),
    drawerGrid: $('drawerGrid'),
    catalogCountLabel: $('catalogCountLabel'),
    toggles: {
      randomColors: $('randomColorsToggle'),
      allowDupes: $('allowDupesToggle'),
      shadows: $('shadowsToggle'),
      detailedShading: $('shadingToggle'),
      showHeader: $('showHeaderToggle'),
      showWordBank: $('showWordBankToggle'),
      taskLabel: $('taskLabelToggle'),
      taskISpy: $('taskISpyToggle'),
      taskPrep: $('taskPrepToggle'),
      taskDescribe: $('taskDescribeToggle'),
      showArticles: $('showArticlesToggle'),
    },
  };

  /* ------------------------------------------------------------------
     4. QUICK / CUSTOM MODE & PRINT PAGE SETUP
  ------------------------------------------------------------------ */
  function setWorkspaceMode(mode) {
    const next = mode === 'custom' ? 'custom' : 'quick';
    document.body.setAttribute('data-mode', next);
    const isQuick = next === 'quick';
    dom.btnQcQuick.classList.toggle('is-active', isQuick);
    dom.btnQcQuick.setAttribute('aria-selected', String(isQuick));
    dom.btnQcCustom.classList.toggle('is-active', !isQuick);
    dom.btnQcCustom.setAttribute('aria-selected', String(!isQuick));
    // Hand off title smoothly between Quick & Custom
    if (!isQuick && dom.quickTitleInput.value.trim()) {
      state.wsTitle = dom.quickTitleInput.value.trim();
      dom.wsTitleInput.value = state.wsTitle;
    } else if (isQuick) {
      dom.quickTitleInput.value = state.wsTitle;
      state.selectedUid = null;
      renderSceneSvg();
      renderInspector();
    }
    try {
      localStorage.setItem(MODE_KEY, next);
    } catch (_) {}
  }

  function applyPrintPageSize() {
    const size = state.paperSize === 'Letter' ? 'letter landscape' : 'A4 landscape';
    dom.printPageStyle.textContent = `@page { margin: 7mm; size: ${size}; }`;
  }

  function syncSegGroup(groupEl, value) {
    const btns = groupEl.querySelectorAll('.wi-seg-btn');
    for (let i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('is-active', btns[i].getAttribute('data-val') === value);
    }
  }

  function syncDarkModeIcon() {
    const isDark = document.documentElement.classList.contains('dark');
    dom.darkModeBtn.innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="w-4 h-4"></i>`;
    refreshIcons(dom.darkModeBtn);
  }

  function syncSfxIcon() {
    dom.sfxBtn.innerHTML = `<i data-lucide="${state.sfx ? 'volume-2' : 'volume-x'}" class="w-4 h-4"></i>`;
    refreshIcons(dom.sfxBtn);
  }

  function syncControls() {
    dom.sceneSelect.value = state.sceneId;
    dom.quickSceneSelect.value = state.sceneId;
    dom.quickModeSelect.value = state.mode;
    dom.seedInput.value = state.seed;
    dom.itemScaleRange.value = String(state.itemScale || 1);
    dom.itemScaleLabel.textContent = `${Math.round((state.itemScale || 1) * 100)}%`;
    dom.paperSizeSelect.value = state.paperSize;
    dom.wsTitleInput.value = state.wsTitle;
    dom.quickTitleInput.value = state.wsTitle;
    dom.cutoutColsSelect.value = String(state.cutoutCols);
    dom.cutoutWordsToggle.classList.toggle('is-active', state.cutoutWords);
    dom.cutoutWordsToggle.textContent = state.cutoutWords ? 'Labels ON' : 'Picture Only';
    syncSegGroup(dom.densityGroup, state.density);
    syncSegGroup(dom.layoutGroup, state.layout);
    syncSegGroup(dom.modeGroup, state.mode);
    for (const [key, el] of Object.entries(dom.toggles)) {
      if (el) el.checked = Boolean(state[key]);
    }
    applyPrintPageSize();
    syncDarkModeIcon();
    syncSfxIcon();
  }

  /* ------------------------------------------------------------------
     5. SEEDED NO-OVERLAP GENERATOR
  ------------------------------------------------------------------ */
  const DENSITY_RANGES = {
    light: [6, 8],
    medium: [11, 14],
    packed: [18, 22],
  };

  function generateScene() {
    const surf = SURFACE_MAP.get(state.sceneId) || SURFACES[0];
    const rng = mulberry32(hashString(`${state.seed}|${state.sceneId}|${state.density}|${state.layout}|${state.allowDupes}`));
    const [minC, maxC] = DENSITY_RANGES[state.density] || DENSITY_RANGES.medium;
    const target = Math.floor(rng() * (maxC - minC + 1)) + minC;

    const basePool = surf.pool.filter((id) => ITEM_MAP.has(id)).sort(() => rng() - 0.5);
    const baseSet = new Set(basePool);
    const extras = ITEM_IDS.filter((id) => !baseSet.has(id)).sort(() => rng() - 0.5);
    const fullPool = basePool.concat(extras);

    const chosen = [];
    for (let i = 0; i < target; i++) {
      if (state.allowDupes && i > 3 && rng() < 0.35) {
        chosen.push(chosen[Math.floor(rng() * chosen.length)]);
      } else {
        chosen.push(fullPool[i % fullPool.length]);
      }
    }

    const marginX = 82;
    const marginY = 82;
    const placed = [];
    const now = Date.now();

    function collides(cx, cy, r) {
      for (let i = 0; i < placed.length; i++) {
        const p = placed[i];
        const pr = Math.max(p.w * p.scale, p.h * p.scale) * 0.44 + 12;
        if (Math.hypot(cx - p.x, cy - p.y) < r + pr) return true;
      }
      return false;
    }

    if (state.layout === 'grid') {
      const cols = target <= 8 ? 4 : target <= 15 ? 5 : 6;
      const rows = Math.ceil(target / cols);
      const cw = (SVG_W - marginX * 2) / cols;
      const ch = (SVG_H - marginY * 2) / rows;
      const sc = Number(((state.density === 'packed' ? 0.84 : 0.96) * (state.itemScale || 1)).toFixed(2));
      for (let i = 0; i < chosen.length; i++) {
        const id = chosen[i];
        const d = ITEM_MAP.get(id);
        const col = i % cols;
        const row = Math.floor(i / cols);
        const sw = COLOR_SWATCHES[Math.floor(rng() * COLOR_SWATCHES.length)];
        placed.push({
          uid: `it_${now}_${i}_${Math.floor(rng() * 9999)}`,
          id,
          x: Math.round(marginX + col * cw + cw / 2),
          y: Math.round(marginY + row * ch + ch / 2),
          w: d.baseW,
          h: d.baseH,
          scale: sc,
          rot: Math.round((rng() - 0.5) * 6),
          flip: false,
          color: state.randomColors && d.colorable ? sw : d.defaultColor,
          locked: false,
          z: i,
        });
      }
    } else {
      const baseScale = (state.density === 'packed' ? 0.8 : state.density === 'light' ? 1.08 : 0.95) * (state.itemScale || 1);
      const rotRange = state.layout === 'scattered' ? 72 : 28;
      for (let i = 0; i < chosen.length; i++) {
        const id = chosen[i];
        const d = ITEM_MAP.get(id);
        const sc = Number((baseScale * (0.92 + rng() * 0.16)).toFixed(2));
        const rad = Math.max(d.baseW * sc, d.baseH * sc) * 0.44;
        let bx = SVG_W / 2;
        let by = SVG_H / 2;
        for (let t = 0; t < 110; t++) {
          const cx = marginX + rng() * (SVG_W - marginX * 2);
          const cy = marginY + rng() * (SVG_H - marginY * 2);
          if (!collides(cx, cy, rad)) {
            bx = cx;
            by = cy;
            break;
          }
        }
        const sw = COLOR_SWATCHES[Math.floor(rng() * COLOR_SWATCHES.length)];
        placed.push({
          uid: `it_${now}_${i}_${Math.floor(rng() * 9999)}`,
          id,
          x: Math.round(bx),
          y: Math.round(by),
          w: d.baseW,
          h: d.baseH,
          scale: sc,
          rot: Math.round((rng() - 0.5) * rotRange),
          flip: false,
          color: state.randomColors && d.colorable ? sw : d.defaultColor,
          locked: false,
          z: i,
        });
      }
    }

    state.items = placed;
    state.selectedUid = null;
    rebuildItemIndex();
    pushHistory();
    renderAll();
    saveState();
    playSfx('shuffle');
  }

  /* ------------------------------------------------------------------
     6. RENDERING ENGINE
  ------------------------------------------------------------------ */
  const getSortedItems = () =>
    [...state.items].sort((a, b) => Math.round(a.y / 110) - Math.round(b.y / 110) || a.x - b.x);

  const fmtLabel = (d) => (!state.showArticles || !d.article ? d.name : `${d.article} ${d.name}`);

  function buildSelectionOverlaySvg(sel) {
    const w = sel.w * sel.scale + 12;
    const h = sel.h * sel.scale + 12;
    return `<g id="selectionOverlay" transform="translate(${sel.x},${sel.y}) rotate(${sel.rot})"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="8" fill="none" stroke="#2563eb" stroke-width="2.2" stroke-dasharray="6 4" pointer-events="none"/><line x1="0" y1="${-h / 2}" x2="0" y2="${-h / 2 - 22}" stroke="#2563eb" stroke-width="2" pointer-events="none"/><circle class="rotate-handle" data-handle="rotate" cx="0" cy="${-h / 2 - 24}" r="8" fill="#ffd93d" stroke="#1a1a1a" stroke-width="2"/><rect class="selection-handle" data-handle="resize" x="${w / 2 - 7}" y="${h / 2 - 7}" width="14" height="14" rx="4" fill="#3b82f6" stroke="#1a1a1a" stroke-width="2"/></g>`;
  }

  function renderSceneSvg() {
    const surf = SURFACE_MAP.get(state.sceneId) || SURFACES[0];
    const sorted = getSortedItems();
    const numMap = new Map();
    for (let i = 0; i < sorted.length; i++) numMap.set(sorted[i].uid, i + 1);

    const zSorted = [...state.items].sort((a, b) => (a.z || 0) - (b.z || 0));
    const shadowAttr = state.shadows && state.detailedShading ? 'filter="url(#dropShadow)"' : '';

    let itemsSvg = '';
    for (let i = 0; i < zSorted.length; i++) {
      const it = zSorted[i];
      const d = getItemMeta(it);
      if (!d) continue;
      const w = it.w * it.scale;
      const h = it.h * it.scale;
      itemsSvg += `<g class="scene-item-g${it.locked ? ' locked' : ''}" data-uid="${it.uid}" transform="translate(${it.x},${it.y}) rotate(${it.rot}) scale(${it.flip ? -1 : 1},1)" ${shadowAttr}><g transform="translate(${-w / 2},${-h / 2})"><svg width="${w}" height="${h}" viewBox="0 0 100 100" overflow="visible">${renderItemGraphic(it, d)}</svg></g></g>`;
    }

    let overlays = '';
    if (state.mode === 'numbered') {
      const badgeFill = isPaperTheme() ? '#e5e5e5' : '#ffd93d';
      for (let i = 0; i < sorted.length; i++) {
        const it = sorted[i];
        const bx = Math.max(20, Math.min(SVG_W - 20, it.x - it.w * it.scale * 0.36));
        const by = Math.max(20, Math.min(SVG_H - 20, it.y - it.h * it.scale * 0.36));
        overlays += `<g pointer-events="none"><circle cx="${bx}" cy="${by}" r="14" fill="${badgeFill}" stroke="#1a1a1a" stroke-width="2.4"/><text x="${bx}" y="${by + 4.5}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="12" font-weight="700" fill="#1a1a1a">${numMap.get(it.uid)}</text></g>`;
      }
    } else if (state.mode === 'labeled') {
      for (let i = 0; i < sorted.length; i++) {
        const it = sorted[i];
        const d = getItemMeta(it);
        const txt = `${numMap.get(it.uid)}. ${fmtLabel(d)}`;
        const lw = Math.max(66, txt.length * 7.2 + 16);
        const lx = Math.max(8, Math.min(SVG_W - lw - 8, it.x - lw / 2));
        const ly = Math.min(SVG_H - 28, it.y + it.h * it.scale * 0.42);
        overlays += `<g pointer-events="none"><rect x="${lx}" y="${ly}" width="${lw}" height="22" rx="11" fill="#fff" stroke="#1a1a1a" stroke-width="2"/><text x="${lx + lw / 2}" y="${ly + 15}" text-anchor="middle" font-family="Nunito,sans-serif" font-size="11.5" font-weight="800" fill="#1a1a1a">${escapeHtml(txt)}</text></g>`;
      }
    }

    const sel = getSelectedItem();
    const selSvg = sel && state.mode !== 'cutouts' ? buildSelectionOverlaySvg(sel) : '';
    const vignette = state.detailedShading
      ? '<rect id="wi-vignette" width="1000" height="650" fill="url(#gVignette)" pointer-events="none"/>'
      : '';

    dom.sceneSvg.setAttribute('data-shading', state.detailedShading ? 'full' : 'flat');
    dom.sceneSvg.innerHTML = `${renderSurfaceMarkup(surf)}${vignette}${itemsSvg}${overlays}${selSvg}`;
    dom.itemCountBadge.textContent = `${state.items.length} items`;
    dom.wsFooterMeta.textContent = `Seed: ${state.seed} · ${state.items.length} items`;
  }

  function renderCutOutGrid() {
    const isCutouts = state.mode === 'cutouts';
    dom.sceneDropZone.style.display = isCutouts ? 'none' : 'block';
    dom.cutoutGrid.style.display = isCutouts ? 'grid' : 'none';
    dom.cutoutControls.classList.toggle('hidden', !isCutouts);
    dom.cutoutControls.classList.toggle('flex', isCutouts);
    if (!isCutouts) return;

    dom.cutoutGrid.className = `wi-cutout-grid cols-${state.cutoutCols}`;
    dom.cutoutGrid.setAttribute('data-shading', state.detailedShading ? 'full' : 'flat');

    const sorted = getSortedItems();
    let html = '';
    for (let i = 0; i < sorted.length; i++) {
      const it = sorted[i];
      const d = getItemMeta(it);
      if (!d) continue;
      html += `<div class="wi-cutout-card"><span class="wi-cutout-scissor">cut #${i + 1}</span><svg viewBox="0 0 100 100">${renderItemGraphic(it, d)}</svg>${state.cutoutWords ? `<div class="wi-cutout-card-label">${escapeHtml(fmtLabel(d))}</div>` : ''}</div>`;
    }
    dom.cutoutGrid.innerHTML = html;
  }

  function renderWorksheetTasks() {
    const surf = SURFACE_MAP.get(state.sceneId) || SURFACES[0];
    const sorted = getSortedItems();
    let html = '';

    if (state.showWordBank && (state.mode === 'numbered' || state.mode === 'labeled') && sorted.length) {
      const rng = mulberry32(hashString(state.seed + '_wb'));
      const words = sorted.map((it) => fmtLabel(getItemMeta(it))).sort(() => rng() - 0.5);
      html += `<div class="wi-word-bank-box"><span class="wi-wb-title">Word Bank:</span>${words.map((w) => `<span class="wi-wb-chip">${escapeHtml(w)}</span>`).join('')}</div>`;
    }

    if (state.taskLabel && (state.mode === 'numbered' || state.mode === 'labeled') && sorted.length) {
      html += `<div class="wi-label-lines-grid">${sorted
        .map(
          (it, i) =>
            `<div class="wi-label-line-item"><span class="wi-label-num-badge">${i + 1}</span><span class="wi-blank-line">${
              state.mode === 'labeled' ? escapeHtml(fmtLabel(getItemMeta(it))) : ''
            }</span></div>`
        )
        .join('')}</div>`;
    }

    if (state.taskISpy && sorted.length) {
      const counts = new Map();
      for (let i = 0; i < sorted.length; i++) {
        const p = getItemMeta(sorted[i]).plural;
        counts.set(p, (counts.get(p) || 0) + 1);
      }
      const entries = Array.from(counts.entries()).slice(0, 8);
      html += `<div class="wi-task-box"><div class="wi-task-box-title"><span>I Spy &amp; Count Tally</span></div><div class="wi-ispy-table">${entries
        .map(([k, v]) => `<span>${escapeHtml(k)}: ${state.mode === 'labeled' ? v : '___'}</span>`)
        .join('')}</div></div>`;
    }

    if (state.taskPrep && sorted.length >= 2) {
      const sents = [];
      const limit = Math.min(4, sorted.length - 1);
      for (let i = 0; i < limit; i++) {
        const a = sorted[i];
        const b = sorted[i + 1];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const prep =
          Math.abs(dx) > Math.abs(dy)
            ? dx < 0 ? 'to the left of' : 'to the right of'
            : dy < 0 ? 'above' : 'below';
        sents.push(
          `<li>The ${escapeHtml(getItemMeta(a).name)} is ${
            state.mode === 'labeled' ? `<strong>${prep}</strong>` : '__________'
          } the ${escapeHtml(getItemMeta(b).name)}.</li>`
        );
      }
      html += `<div class="wi-task-box"><div class="wi-task-box-title"><span>Prepositions of Place (left of / right of / above / below)</span></div><ol class="wi-prep-list">${sents.join('')}</ol></div>`;
    }

    if (state.taskDescribe) {
      const lead = surf.prep.charAt(0).toUpperCase() + surf.prep.slice(1);
      html += `<div class="wi-task-box"><div class="wi-task-box-title"><span>Describe It — Speaking &amp; Writing Starters</span></div><div style="font-weight:700;font-size:10.5px;">• ${escapeHtml(lead)}, there is a ________________. &nbsp; • I can see a ________________ next to the ________________.</div></div>`;
    }

    dom.wsTasks.innerHTML = html;
  }

  // Pre-build static thumbnail markup once per item (zero duplicate <defs>!)
  const _thumbCache = new Map();
  function getItemThumbMarkup(it) {
    let cached = _thumbCache.get(it.id);
    if (!cached) {
      cached = `<div class="wi-drawer-card" draggable="true" data-item-id="${it.id}"><div class="wi-drawer-thumb"><svg viewBox="0 0 100 100">${it.draw(it.defaultColor, it.id)}</svg></div><div class="wi-drawer-name">${escapeHtml(it.name)}</div></div>`;
      _thumbCache.set(it.id, cached);
    }
    return cached;
  }

  function renderDrawer() {
    const q = dom.drawerSearch.value.trim().toLowerCase();
    let count = 0;
    let html = '';
    for (let i = 0; i < ITEM_CATALOG.length; i++) {
      const it = ITEM_CATALOG[i];
      if (activeCategory !== 'All' && it.category !== activeCategory) continue;
      if (q && !it.searchText.includes(q)) continue;
      html += getItemThumbMarkup(it);
      count++;
    }
    dom.catalogCountLabel.textContent = `${count} / ${ITEM_CATALOG.length}`;
    dom.drawerGrid.innerHTML = html;
  }

  function renderInspector() {
    const sel = getSelectedItem();
    if (!sel || state.mode === 'cutouts') {
      dom.inspectorBar.classList.remove('is-visible');
      return;
    }
    const d = getItemMeta(sel);
    if (!d) return;
    dom.inspectorBar.classList.add('is-visible');
    dom.inspName.textContent = d.isImage ? 'IMAGE' : d.name.toUpperCase();
    if (d.isImage) {
      dom.inspLabelInput.classList.remove('hidden');
      if (document.activeElement !== dom.inspLabelInput) dom.inspLabelInput.value = sel.name || '';
    } else {
      dom.inspLabelInput.classList.add('hidden');
    }
    dom.inspScale.value = sel.scale;
    dom.inspRot.value = sel.rot;
    dom.lockItemBtn.textContent = sel.locked ? 'Unlock' : 'Lock';
    dom.inspSwatches.innerHTML = d.colorable
      ? COLOR_SWATCHES.slice(0, 7)
          .map((sw) => `<button type="button" class="wi-swatch-dot" style="background:${sw}" data-col="${sw}" aria-label="Color ${sw}"></button>`)
          .join('')
      : '';
  }

  function renderAll() {
    dom.wsHeader.style.display = state.showHeader ? 'flex' : 'none';
    if (document.activeElement !== dom.wsTitleInput) dom.wsTitleInput.value = state.wsTitle;
    dom.printableSheet.style.transform = `scale(${state.zoom})`;
    dom.zoomLabel.textContent = `${Math.round(state.zoom * 100)}%`;
    renderSceneSvg();
    renderCutOutGrid();
    renderWorksheetTasks();
    renderInspector();
  }

  /* ------------------------------------------------------------------
     7. DIRECT SVG DRAG / RESIZE / ROTATE (rAF-coalesced, O(1) per frame)
  ------------------------------------------------------------------ */
  function getSvgPoint(e) {
    const ctm = dom.sceneSvg.getScreenCTM();
    if (!ctm) return { x: SVG_W / 2, y: SVG_H / 2 };
    const pt = dom.sceneSvg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    return pt.matrixTransform(ctm.inverse());
  }

  function applyDirectTransform(it) {
    if (!dragState) return;
    if (dragState.itemEl) {
      dragState.itemEl.setAttribute(
        'transform',
        `translate(${it.x},${it.y}) rotate(${it.rot}) scale(${it.flip ? -1 : 1},1)`
      );
      if (dragState.type === 'resize' && dragState.innerGroup && dragState.innerSvg) {
        const w = it.w * it.scale;
        const h = it.h * it.scale;
        dragState.innerGroup.setAttribute('transform', `translate(${-w / 2},${-h / 2})`);
        dragState.innerSvg.setAttribute('width', w);
        dragState.innerSvg.setAttribute('height', h);
      }
    }
    if (dragState.overlayEl) {
      dragState.overlayEl.setAttribute('transform', `translate(${it.x},${it.y}) rotate(${it.rot})`);
      if (dragState.type === 'resize') {
        const w = it.w * it.scale + 12;
        const h = it.h * it.scale + 12;
        if (dragState.ovRect) {
          dragState.ovRect.setAttribute('x', -w / 2);
          dragState.ovRect.setAttribute('y', -h / 2);
          dragState.ovRect.setAttribute('width', w);
          dragState.ovRect.setAttribute('height', h);
        }
        if (dragState.ovLine) {
          dragState.ovLine.setAttribute('y1', -h / 2);
          dragState.ovLine.setAttribute('y2', -h / 2 - 22);
        }
        if (dragState.ovRot) dragState.ovRot.setAttribute('cy', -h / 2 - 24);
        if (dragState.ovResize) {
          dragState.ovResize.setAttribute('x', w / 2 - 7);
          dragState.ovResize.setAttribute('y', h / 2 - 7);
        }
      }
    }
  }

  function flushDragFrame() {
    dragRafId = 0;
    if (!dragState || !pendingDragEvent) return;
    const it = itemByUid.get(dragState.uid);
    if (!it) return;
    const p = getSvgPoint(pendingDragEvent);
    pendingDragEvent = null;

    if (dragState.type === 'move') {
      it.x = Math.max(40, Math.min(SVG_W - 40, Math.round(p.x + dragState.ox)));
      it.y = Math.max(40, Math.min(SVG_H - 40, Math.round(p.y + dragState.oy)));
    } else if (dragState.type === 'resize') {
      const dist = Math.hypot(p.x - it.x, p.y - it.y);
      it.scale = Number(Math.max(0.5, Math.min(3, dragState.origScale * (dist / Math.max(10, dragState.startDist)))).toFixed(2));
      dom.inspScale.value = it.scale;
    } else if (dragState.type === 'rotate') {
      const ang = Math.atan2(p.y - it.y, p.x - it.x);
      it.rot = Math.round(((dragState.origRot + (ang - dragState.startAng) * 180 / Math.PI) + 180) % 360 - 180);
      dom.inspRot.value = it.rot;
    }
    dragState.moved = true;
    applyDirectTransform(it);
  }

  dom.sceneSvg.addEventListener('pointerdown', (e) => {
    if (document.body.getAttribute('data-mode') === 'quick') return;
    const h = e.target.getAttribute('data-handle');
    if (h && state.selectedUid) {
      const it = getSelectedItem();
      if (!it || it.locked) return;
      const p = getSvgPoint(e);
      const itemEl = dom.sceneSvg.querySelector(`.scene-item-g[data-uid="${it.uid}"]`);
      const overlayEl = dom.sceneSvg.querySelector('#selectionOverlay');
      dragState = {
        type: h,
        uid: it.uid,
        origScale: it.scale,
        origRot: it.rot,
        startDist: Math.hypot(p.x - it.x, p.y - it.y),
        startAng: Math.atan2(p.y - it.y, p.x - it.x),
        moved: false,
        itemEl,
        innerGroup: itemEl ? itemEl.querySelector('g') : null,
        innerSvg: itemEl ? itemEl.querySelector('svg') : null,
        overlayEl,
        ovRect: overlayEl ? overlayEl.querySelector('rect[pointer-events="none"]') : null,
        ovLine: overlayEl ? overlayEl.querySelector('line') : null,
        ovRot: overlayEl ? overlayEl.querySelector('.rotate-handle') : null,
        ovResize: overlayEl ? overlayEl.querySelector('.selection-handle') : null,
      };
      dom.sceneSvg.setPointerCapture(e.pointerId);
      e.stopPropagation();
      return;
    }

    const g = e.target.closest('.scene-item-g');
    if (g) {
      state.selectedUid = g.getAttribute('data-uid');
      renderSceneSvg();
      renderInspector();
      const it = getSelectedItem();
      if (it && !it.locked) {
        const p = getSvgPoint(e);
        const itemEl = dom.sceneSvg.querySelector(`.scene-item-g[data-uid="${it.uid}"]`);
        const overlayEl = dom.sceneSvg.querySelector('#selectionOverlay');
        dragState = {
          type: 'move',
          uid: it.uid,
          ox: it.x - p.x,
          oy: it.y - p.y,
          moved: false,
          itemEl,
          overlayEl,
        };
        dom.sceneSvg.setPointerCapture(e.pointerId);
      }
    } else if (state.selectedUid) {
      state.selectedUid = null;
      renderSceneSvg();
      renderInspector();
    }
  });

  dom.sceneSvg.addEventListener('pointermove', (e) => {
    if (!dragState) return;
    pendingDragEvent = e;
    if (!dragRafId) dragRafId = requestAnimationFrame(flushDragFrame);
  });

  function finishDrag() {
    if (!dragState) return;
    if (dragRafId) {
      cancelAnimationFrame(dragRafId);
      flushDragFrame();
    }
    const wasMoved = dragState.moved;
    dragState = null;
    pendingDragEvent = null;
    if (wasMoved) {
      pushHistory();
      renderSceneSvg();
      renderWorksheetTasks();
      renderInspector();
      saveState();
    }
  }
  dom.sceneSvg.addEventListener('pointerup', finishDrag);
  dom.sceneSvg.addEventListener('pointercancel', finishDrag);

  /* ------------------------------------------------------------------
     8. ITEM CRUD & EXPORTS
  ------------------------------------------------------------------ */
  function addItem(id, x = null, y = null) {
    const d = ITEM_MAP.get(id);
    if (!d) return;
    const it = {
      uid: `it_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      id,
      x: x !== null ? Math.round(Math.max(40, Math.min(SVG_W - 40, x))) : Math.round(160 + Math.random() * 680),
      y: y !== null ? Math.round(Math.max(40, Math.min(SVG_H - 40, y))) : Math.round(130 + Math.random() * 390),
      w: d.baseW,
      h: d.baseH,
      scale: Number((state.itemScale || 1).toFixed(2)),
      rot: 0,
      flip: false,
      color: state.randomColors && d.colorable
        ? COLOR_SWATCHES[Math.floor(Math.random() * COLOR_SWATCHES.length)]
        : d.defaultColor,
      locked: false,
      z: state.items.length + 1,
    };
    state.items.push(it);
    itemByUid.set(it.uid, it);
    state.selectedUid = it.uid;
    pushHistory();
    renderAll();
    saveState();
    playSfx('pop');
  }

  function addImageItem(imageRef, rawName = 'image', x = null, y = null) {
    if (!imageRef) return;
    const cleanName = String(rawName || 'image')
      .replace(/\.[^.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .trim()
      .slice(0, 32) || 'image';
    const it = {
      uid: `it_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      id: IMAGE_ITEM_ID,
      imageRef,
      name: cleanName,
      article: inferArticle(cleanName),
      x: x !== null ? Math.round(Math.max(40, Math.min(SVG_W - 40, x))) : Math.round(220 + Math.random() * 560),
      y: y !== null ? Math.round(Math.max(40, Math.min(SVG_H - 40, y))) : Math.round(160 + Math.random() * 330),
      w: 100,
      h: 100,
      scale: Number((state.itemScale || 1).toFixed(2)),
      rot: 0,
      flip: false,
      color: '#ffffff',
      locked: false,
      z: state.items.length + 1,
    };
    state.items.push(it);
    itemByUid.set(it.uid, it);
    state.selectedUid = it.uid;
    getResolvedImageUrl(imageRef);
    pushHistory();
    renderAll();
    saveState();
    playSfx('pop');
  }

  async function handleImageFileUpload(file) {
    if (!file || !file.type.startsWith('image/')) return;
    try {
      let ref = '';
      if (window.KlassKitMediaInput && typeof window.KlassKitMediaInput.uploadFile === 'function') {
        const res = await window.KlassKitMediaInput.uploadFile(file, { toolId: 'world-items' });
        ref = typeof res === 'string' ? res : (res && (res.ref || res.url)) || '';
      }
      if (!ref) {
        notify('Media upload unavailable', 'error');
        return;
      }
      addImageItem(ref, file.name || 'image');
      notify('Image item added!', 'success');
    } catch (err) {
      notify(err?.message || 'Failed to add image', 'error');
    }
  }

  function deleteSelected() {
    const sel = getSelectedItem();
    if (!sel || sel.locked) return;
    state.items = state.items.filter((i) => i.uid !== sel.uid);
    itemByUid.delete(sel.uid);
    state.selectedUid = null;
    pushHistory();
    renderAll();
    saveState();
    playSfx('delete');
  }

  function undo() {
    if (historyIdx <= 0) return;
    historyIdx--;
    state.items = JSON.parse(history[historyIdx]);
    state.selectedUid = null;
    rebuildItemIndex();
    updateHistoryButtons();
    renderAll();
    saveState();
  }

  function redo() {
    if (historyIdx >= history.length - 1) return;
    historyIdx++;
    state.items = JSON.parse(history[historyIdx]);
    state.selectedUid = null;
    rebuildItemIndex();
    updateHistoryButtons();
    renderAll();
    saveState();
  }

  function getCleanSvgString() {
    const clone = dom.sceneSvg.cloneNode(true);
    const selEl = clone.querySelector('#selectionOverlay');
    if (selEl) selEl.remove();
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(SVG_W));
    clone.setAttribute('height', String(SVG_H));
    // Ensure standalone exported SVG carries canonical <defs>
    const serialized = new XMLSerializer().serializeToString(clone);
    return serialized.replace(/>/, `>${SHARED_DEFS}`);
  }

  function closeExportMenu() {
    dom.exportDropdown.classList.add('hidden');
    dom.btnExportMenu.setAttribute('aria-expanded', 'false');
  }

  /* ------------------------------------------------------------------
     9. EVENT BINDINGS
  ------------------------------------------------------------------ */
  function bindEvents() {
    // Quick / Custom Mode Pill
    dom.btnQcQuick.addEventListener('click', () => setWorkspaceMode('quick'));
    dom.btnQcCustom.addEventListener('click', () => setWorkspaceMode('custom'));

    // Side panel toggles
    dom.btnToggleLeft.addEventListener('click', () => dom.railLeft.classList.toggle('collapsed'));
    dom.btnToggleRight.addEventListener('click', () => dom.railRight.classList.toggle('collapsed'));

    // Dark mode & SFX
    dom.darkModeBtn.addEventListener('click', () => {
      const isDark = document.documentElement.classList.toggle('dark');
      try {
        localStorage.setItem('theme_hub', isDark ? 'dark' : 'light');
      } catch (_) {}
      syncDarkModeIcon();
    });

    dom.sfxBtn.addEventListener('click', () => {
      state.sfx = !state.sfx;
      syncSfxIcon();
      notify(state.sfx ? 'Sound effects ON' : 'Sound effects OFF', 'info');
      saveState();
    });

    // Export dropdown
    dom.btnExportMenu.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = dom.exportDropdown.classList.toggle('hidden');
      dom.btnExportMenu.setAttribute('aria-expanded', String(!open));
    });
    document.addEventListener('click', (e) => {
      if (!dom.exportDropdown.contains(e.target) && e.target !== dom.btnExportMenu) {
        closeExportMenu();
      }
    });

    dom.exportSvgBtn.addEventListener('click', () => {
      closeExportMenu();
      downloadBlob(new Blob([getCleanSvgString()], { type: 'image/svg+xml' }), `world-items-${state.seed}.svg`);
      notify('SVG exported!', 'success');
    });

    dom.exportPngBtn.addEventListener('click', () => {
      closeExportMenu();
      const url = URL.createObjectURL(new Blob([getCleanSvgString()], { type: 'image/svg+xml' }));
      const img = new Image();
      img.onload = () => {
        const cv = document.createElement('canvas');
        cv.width = 2000;
        cv.height = 1300;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 2000, 1300);
        ctx.drawImage(img, 0, 0, 2000, 1300);
        URL.revokeObjectURL(url);
        cv.toBlob((b) => {
          if (b) {
            downloadBlob(b, `world-items-${state.seed}.png`);
            notify('2x PNG exported!', 'success');
          }
        });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        notify('PNG export failed', 'error');
      };
      img.src = url;
    });

    dom.exportJsonBtn.addEventListener('click', () => {
      closeExportMenu();
      downloadBlob(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }), `world-items-${state.seed}.json`);
      notify('Scene JSON saved!', 'success');
    });

    dom.loadJsonBtn.addEventListener('click', () => {
      closeExportMenu();
      dom.loadJsonInput.value = '';
      dom.loadJsonInput.click();
    });

    dom.loadJsonInput.addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const loaded = JSON.parse(String(r.result));
          if (!loaded || typeof loaded !== 'object') throw new Error('bad');
          state = { ...DEFAULT_STATE, ...loaded, selectedUid: null };
          if (!SURFACE_MAP.has(state.sceneId)) state.sceneId = SURFACES[0].id;
          state.items = Array.isArray(state.items) ? state.items.filter(isValidItem) : [];
          rebuildItemIndex();
          syncControls();
          pushHistory();
          renderAll();
          saveStateNow();
          notify('Scene loaded!', 'success');
        } catch (_) {
          notify('Invalid JSON file', 'error');
        }
      };
      r.readAsText(f);
    });

    dom.printBtn.addEventListener('click', () => {
      state.selectedUid = null;
      applyPrintPageSize();
      renderSceneSvg();
      renderInspector();
      window.print();
    });

    // Undo / Redo
    dom.undoBtn.addEventListener('click', undo);
    dom.redoBtn.addEventListener('click', redo);

    // Quick dock controls (state-synced with Custom mode)
    const debouncedTitle = debounce((val) => {
      state.wsTitle = val;
      saveState();
    }, 180);

    dom.quickTitleInput.addEventListener('input', (e) => {
      const val = e.target.value;
      dom.wsTitleInput.value = val;
      debouncedTitle(val);
    });
    dom.quickTitleInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        dom.btnQuickGenerate.click();
      }
    });

    dom.quickSceneSelect.addEventListener('change', (e) => {
      state.sceneId = e.target.value;
      dom.sceneSelect.value = state.sceneId;
      state.wsTitle = SURFACE_MAP.get(state.sceneId).prompt;
      dom.wsTitleInput.value = state.wsTitle;
      dom.quickTitleInput.value = state.wsTitle;
      generateScene();
    });

    dom.quickModeSelect.addEventListener('change', (e) => {
      state.mode = e.target.value;
      syncSegGroup(dom.modeGroup, state.mode);
      renderAll();
      saveState();
    });

    dom.btnQuickGenerate.addEventListener('click', () => {
      const typed = dom.quickTitleInput.value.trim();
      state.wsTitle = typed || (SURFACE_MAP.get(state.sceneId) || SURFACES[0]).prompt;
      dom.wsTitleInput.value = state.wsTitle;
      state.seed = `kk-${Math.floor(100 + Math.random() * 899)}`;
      dom.seedInput.value = state.seed;
      generateScene();
    });

    // Left rail generator controls
    dom.sceneSelect.addEventListener('change', (e) => {
      state.sceneId = e.target.value;
      dom.quickSceneSelect.value = state.sceneId;
      state.wsTitle = SURFACE_MAP.get(state.sceneId).prompt;
      dom.wsTitleInput.value = state.wsTitle;
      dom.quickTitleInput.value = state.wsTitle;
      generateScene();
    });

    const bindSeg = (el, key, regen) => {
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.wi-seg-btn');
        if (!b) return;
        state[key] = b.getAttribute('data-val');
        syncSegGroup(el, state[key]);
        if (key === 'mode') dom.quickModeSelect.value = state.mode;
        if (regen) generateScene();
        else {
          renderAll();
          saveState();
        }
      });
    };
    bindSeg(dom.densityGroup, 'density', true);
    bindSeg(dom.layoutGroup, 'layout', true);
    bindSeg(dom.modeGroup, 'mode', false);

    // Global scene-wide item size slider (rescales existing items proportionally)
    dom.itemScaleRange.addEventListener('input', (e) => {
      const prev = Number(state.itemScale) || 1;
      const next = Number(e.target.value) || 1;
      if (prev <= 0 || next === prev) return;
      const ratio = next / prev;
      state.itemScale = next;
      dom.itemScaleLabel.textContent = `${Math.round(next * 100)}%`;
      for (let i = 0; i < state.items.length; i++) {
        const it = state.items[i];
        it.scale = Number(Math.max(0.4, Math.min(3.5, it.scale * ratio)).toFixed(2));
      }
      renderSceneSvg();
      renderInspector();
      saveState();
    });
    dom.itemScaleRange.addEventListener('change', () => pushHistory());

    dom.seedInput.addEventListener('input', (e) => {
      state.seed = e.target.value || 'seed';
      dom.wsFooterMeta.textContent = `Seed: ${state.seed} · ${state.items.length} items`;
      saveState();
    });

    dom.shuffleBtn.addEventListener('click', () => {
      state.seed = `kk-${Math.floor(100 + Math.random() * 899)}`;
      dom.seedInput.value = state.seed;
      generateScene();
    });

    dom.generateBtn.addEventListener('click', generateScene);

    // Toggles
    for (const [key, el] of Object.entries(dom.toggles)) {
      if (!el) continue;
      el.addEventListener('change', (e) => {
        state[key] = e.target.checked;
        renderAll();
        saveState();
      });
    }

    // Paper & canvas controls
    dom.paperSizeSelect.addEventListener('change', (e) => {
      state.paperSize = e.target.value;
      applyPrintPageSize();
      saveState();
      notify(`Paper set to ${state.paperSize} Landscape`, 'info');
    });

    dom.clearSceneBtn.addEventListener('click', () => {
      state.items = [];
      state.selectedUid = null;
      rebuildItemIndex();
      pushHistory();
      renderAll();
      saveState();
    });

    dom.resetAppBtn.addEventListener('click', () => {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (_) {}
      state = { ...DEFAULT_STATE };
      syncControls();
      generateScene();
      notify('Reset complete', 'success');
    });

    // Stage toolbar
    dom.cutoutColsSelect.addEventListener('change', (e) => {
      state.cutoutCols = Number(e.target.value);
      renderCutOutGrid();
      saveState();
    });

    dom.cutoutWordsToggle.addEventListener('click', () => {
      state.cutoutWords = !state.cutoutWords;
      dom.cutoutWordsToggle.classList.toggle('is-active', state.cutoutWords);
      dom.cutoutWordsToggle.textContent = state.cutoutWords ? 'Labels ON' : 'Picture Only';
      renderCutOutGrid();
      saveState();
    });

    dom.zoomInBtn.addEventListener('click', () => {
      state.zoom = Math.min(1.4, Number((state.zoom + 0.1).toFixed(1)));
      dom.printableSheet.style.transform = `scale(${state.zoom})`;
      dom.zoomLabel.textContent = `${Math.round(state.zoom * 100)}%`;
      saveState();
    });

    dom.zoomOutBtn.addEventListener('click', () => {
      state.zoom = Math.max(0.6, Number((state.zoom - 0.1).toFixed(1)));
      dom.printableSheet.style.transform = `scale(${state.zoom})`;
      dom.zoomLabel.textContent = `${Math.round(state.zoom * 100)}%`;
      saveState();
    });

    dom.wsTitleInput.addEventListener('input', (e) => {
      const val = e.target.value;
      dom.quickTitleInput.value = val;
      debouncedTitle(val);
    });

    // Inspector bar
    dom.inspLabelInput.addEventListener('input', (e) => {
      const s = getSelectedItem();
      if (!s || s.id !== IMAGE_ITEM_ID) return;
      const val = e.target.value.trim() || 'image';
      s.name = val;
      s.article = inferArticle(val);
      delete s.plural;
      renderSceneSvg();
      renderWorksheetTasks();
      saveState();
    });

    dom.inspScale.addEventListener('input', (e) => {
      const s = getSelectedItem();
      if (!s || s.locked) return;
      s.scale = Number(e.target.value);
      renderSceneSvg();
      saveState();
    });

    dom.inspRot.addEventListener('input', (e) => {
      const s = getSelectedItem();
      if (!s || s.locked) return;
      s.rot = Number(e.target.value);
      renderSceneSvg();
      saveState();
    });

    dom.inspSwatches.addEventListener('click', (e) => {
      const dot = e.target.closest('.wi-swatch-dot');
      const s = getSelectedItem();
      if (!dot || !s || s.locked) return;
      s.color = dot.getAttribute('data-col');
      pushHistory();
      renderAll();
      saveState();
    });

    dom.flipBtn.addEventListener('click', () => {
      const s = getSelectedItem();
      if (!s || s.locked) return;
      s.flip = !s.flip;
      pushHistory();
      renderAll();
      saveState();
    });

    dom.bringFwdBtn.addEventListener('click', () => {
      const s = getSelectedItem();
      if (!s) return;
      s.z = (s.z || 0) + 10;
      pushHistory();
      renderAll();
      saveState();
    });

    dom.sendBackBtn.addEventListener('click', () => {
      const s = getSelectedItem();
      if (!s) return;
      s.z = (s.z || 0) - 10;
      pushHistory();
      renderAll();
      saveState();
    });

    dom.lockItemBtn.addEventListener('click', () => {
      const s = getSelectedItem();
      if (!s) return;
      s.locked = !s.locked;
      renderAll();
      saveState();
    });

    dom.dupItemBtn.addEventListener('click', () => {
      const s = getSelectedItem();
      if (!s) return;
      const copy = {
        ...s,
        uid: `it_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
        x: Math.min(SVG_W - 40, s.x + 28),
        y: Math.min(SVG_H - 40, s.y + 22),
        locked: false,
        z: (s.z || 0) + 1,
      };
      state.items.push(copy);
      itemByUid.set(copy.uid, copy);
      state.selectedUid = copy.uid;
      pushHistory();
      renderAll();
      saveState();
      playSfx('pop');
    });

    dom.delItemBtn.addEventListener('click', deleteSelected);

    // Custom image item actions (Upload / Library / URL / Paste)
    dom.btnAddImgUpload.addEventListener('click', () => {
      dom.addImageFileInput.value = '';
      dom.addImageFileInput.click();
    });
    dom.addImageFileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleImageFileUpload(file);
    });

    dom.btnAddImgLibrary.addEventListener('click', async () => {
      try {
        let picked = null;
        if (window.MediaManager && typeof window.MediaManager.pick === 'function') {
          picked = await window.MediaManager.pick({ title: 'Add Item Image' });
        } else if (window.KlassKitMediaInput && typeof window.KlassKitMediaInput.pickFromLibrary === 'function') {
          picked = await window.KlassKitMediaInput.pickFromLibrary({ title: 'Add Item Image' });
        }
        const refs = Array.isArray(picked) ? picked : picked ? [picked] : [];
        if (refs.length) {
          refs.forEach((r) => addImageItem(r, 'image'));
          notify(refs.length > 1 ? `${refs.length} image items added!` : 'Image item added!', 'success');
        }
      } catch (_) {
        notify('Media Library unavailable', 'error');
      }
    });

    dom.btnAddImgUrl.addEventListener('click', async () => {
      if (!window.KlassKitMediaInput || typeof window.KlassKitMediaInput.promptImageUrl !== 'function') {
        notify('URL input unavailable', 'error');
        return;
      }
      const url = await window.KlassKitMediaInput.promptImageUrl({
        title: 'Add Item from Image URL',
        toolId: 'world-items',
      });
      if (url) {
        addImageItem(url, 'image');
        notify('Image item added!', 'success');
      }
    });

    document.addEventListener('paste', (e) => {
      if (document.body.getAttribute('data-mode') === 'quick') return;
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (window.KlassKitMediaInput && typeof window.KlassKitMediaInput.extractClipboardImage === 'function') {
        const file = window.KlassKitMediaInput.extractClipboardImage(e);
        if (file) {
          e.preventDefault();
          handleImageFileUpload(file);
        }
      }
    });

    // Drawer delegation & drag-and-drop
    dom.catChips.addEventListener('click', (e) => {
      const b = e.target.closest('.wi-cat-chip');
      if (!b) return;
      activeCategory = b.getAttribute('data-cat');
      const all = dom.catChips.querySelectorAll('.wi-cat-chip');
      for (let i = 0; i < all.length; i++) {
        all[i].classList.toggle('is-active', all[i] === b);
      }
      renderDrawer();
    });

    dom.drawerSearch.addEventListener('input', debounce(renderDrawer, 110));

    dom.drawerGrid.addEventListener('click', (e) => {
      const card = e.target.closest('.wi-drawer-card');
      if (card) addItem(card.getAttribute('data-item-id'));
    });

    dom.drawerGrid.addEventListener('dragstart', (e) => {
      const card = e.target.closest('.wi-drawer-card');
      if (card) e.dataTransfer.setData('text/plain', card.getAttribute('data-item-id'));
    });

    dom.sceneDropZone.addEventListener('dragover', (e) => e.preventDefault());
    dom.sceneDropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      const id = e.dataTransfer.getData('text/plain');
      if (id && ITEM_MAP.has(id)) {
        const p = getSvgPoint(e);
        addItem(id, p.x, p.y);
      }
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      const tag = e.target && e.target.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (isTyping) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (state.selectedUid) {
          e.preventDefault();
          deleteSelected();
        }
      } else if (e.key === 'Escape' && state.selectedUid) {
        state.selectedUid = null;
        renderSceneSvg();
        renderInspector();
      }
    });

    // Observe KlassKit theme changes (e.g. switching to 'paper' B&W ink-saver theme)
    const themeObserver = new MutationObserver(() => {
      const nextTheme = document.documentElement.getAttribute('data-theme') || 'rainbow';
      if (nextTheme !== cachedTheme) {
        cachedTheme = nextTheme;
        renderSceneSvg();
      }
      syncDarkModeIcon();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    });
  }

  /* ------------------------------------------------------------------
     10. BOOT
  ------------------------------------------------------------------ */
  function init() {
    // Mount canonical SVG <defs> once
    dom.defsSprite.innerHTML = SHARED_DEFS;

    // Populate surface pickers & category chips once
    const surfaceOpts = SURFACES.map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
    dom.sceneSelect.innerHTML = surfaceOpts;
    dom.quickSceneSelect.innerHTML = surfaceOpts;
    dom.catChips.innerHTML = CATEGORIES.map(
      (c) => `<button type="button" class="wi-cat-chip${c === 'All' ? ' is-active' : ''}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`
    ).join('');

    const loaded = loadState();
    let initialMode = 'quick';
    try {
      const savedMode = localStorage.getItem(MODE_KEY);
      if (savedMode === 'custom' || savedMode === 'quick') initialMode = savedMode;
    } catch (_) {}

    syncControls();
    bindEvents();
    renderDrawer();
    setWorkspaceMode(initialMode);

    if (!loaded || !state.items.length) {
      generateScene();
    } else {
      pushHistory();
      renderAll();
    }
  }

  init();
})();
