// ── Puzzle Maker — Refactored Engine & Classroom UX ─────────────────────────
(() => {
  'use strict';

  // ── Constants ─────────────────────────────────────────────────────────────
  const DB_NAME = 'klasskit_puzzle_db';
  const DB_VERSION = 2; // Preserved for sets management + cloud sync compatibility
  const STORE_IMAGES = 'puzzle_images';
  const STORE_SETS = 'puzzle_sets';

  const PM_LOCAL_KEY = 'prog_puzzle-maker';
  const PM_SETS_KEY = 'klasskit_puzzle_maker_sets_v1';
  const PM_CLOUD_KEY = 'puzzle-maker';
  const PM_MODE_KEY = 'kk_puzzle-maker_mode';
  const PM_MUTE_KEY = 'kk_puzzle-maker_mute';

  const MAX_PREVIEW_DIM = 1400;
  const MAX_PRINT_DIM = 1700;
  const MAX_UPLOAD_DIM = 1600;
  const MAX_PLAY_GRID = 8;

  const DEFAULT_STYLE = () => ({
    rows: 4,
    cols: 4,
    style: 'straight',
    color: '#ffffff',
    width: 3,
    opacity: 1,
    depth: 0.55,
    freq: 3,
    dash: 'solid',
    halo: true,
    outerBorder: true,
    layout: 'overlay',
    gap: 14,
    labels: 'none',
    fit: 'contain',
  });

  const DEFAULT_SHEET_SETTINGS = () => ({
    sheetTitle: '',
    sheetSubtitle: '',
    headerSize: 'md',
    showHeader: false,
    showNameDate: true,
    showFooter: false,
    showAnswerKey: false,
    printOrientation: 'portrait',
  });

  const HEADER_SCALE_MAP = { sm: 0.8, md: 1, lg: 1.22 };
  const HEADER_SIZE_LABELS = { sm: 'Small', md: 'Medium', lg: 'Large' };
  const LAYOUT_LABELS = { overlay: 'Overlay', separated: 'Cut-Out', scrambled: 'Scrambled' };

  // ── Cached DOM References ─────────────────────────────────────────────────
  const $ = (id) => document.getElementById(id);
  const el = {
    body: document.body,
    modeBadge: $('modeBadge'),
    pieceCountBadge: $('pieceCountBadge'),
    darkToggle: $('darkToggle'),
    darkIcon: $('darkIcon'),
    qcQuickBtn: $('qc-btn-quick'),
    qcCustomBtn: $('qc-btn-custom'),
    quickNewBtn: $('quickNewBtn'),
    quickExampleBtn: $('quickExampleBtn'),
    quickLibraryBtn: $('quickLibraryBtn'),
    dropZone: $('dropZone'),
    fileIn: $('fileIn'),
    bulkImportBtn: $('bulkImportBtn'),
    bulkImagesBtn: $('bulkImagesBtn'),
    mediaLibraryBtn: $('mediaLibraryBtn'),
    mediaLibraryCustomBtn: $('mediaLibraryCustomBtn'),
    imgInfo: $('imgInfo'),
    pagesSection: $('pagesSection'),
    pageCountLbl: $('pageCountLbl'),
    pagesList: $('pagesList'),
    addPageBtn: $('addPageBtn'),
    dupPageBtn: $('dupPageBtn'),
    clearPagesBtn: $('clearPagesBtn'),
    moveLeftBtn: $('moveLeftBtn'),
    moveRightBtn: $('moveRightBtn'),
    applyAllBtn: $('applyAllBtn'),
    gridSummaryLbl: $('gridSummaryLbl'),
    rowsR: $('rowsR'),
    rowsLbl: $('rowsLbl'),
    colsR: $('colsR'),
    colsLbl: $('colsLbl'),
    gapRow: $('gapRow'),
    gapR: $('gapR'),
    gapLbl: $('gapLbl'),
    orientPortrait: $('orientPortrait'),
    orientLandscape: $('orientLandscape'),
    colorPick: $('colorPick'),
    haloToggle: $('haloToggle'),
    borderToggle: $('borderToggle'),
    widthR: $('widthR'),
    widthLbl: $('widthLbl'),
    opacR: $('opacR'),
    opacLbl: $('opacLbl'),
    depthR: $('depthR'),
    depthLbl: $('depthLbl'),
    freqRow: $('freqRow'),
    freqR: $('freqR'),
    freqLbl: $('freqLbl'),
    sheetTitle: $('sheetTitle'),
    sheetSubtitle: $('sheetSubtitle'),
    fontSizeLbl: $('fontSizeLbl'),
    showHeaderToggle: $('showHeaderToggle'),
    showNameDateToggle: $('showNameDateToggle'),
    showFooterToggle: $('showFooterToggle'),
    showAnswerKeyToggle: $('showAnswerKeyToggle'),
    shuffleBtn: $('shuffleBtn'),
    downloadBtn: $('downloadBtn'),
    printBtn: $('printBtn'),
    printBtnLabel: $('printBtnLabel'),
    sidebarToggleBtn: $('sidebarToggleBtn'),
    sidebarToggleIcon: $('sidebarToggleIcon'),
    tryPuzzleBtn: $('tryPuzzleBtn'),
    tryPuzzleBtnLbl: $('tryPuzzleBtnLbl'),
    empty: $('empty'),
    emptyUploadBtn: $('emptyUploadBtn'),
    emptyExampleBtn: $('emptyExampleBtn'),
    emptyPasteBtn: $('emptyPasteBtn'),
    canvasWrap: $('canvasWrap'),
    sheetFrame: $('sheetFrame'),
    previewHeader: $('previewHeader'),
    previewTitle: $('previewTitle'),
    previewSubtitle: $('previewSubtitle'),
    previewBadge: $('previewBadge'),
    previewMeta: $('previewMeta'),
    canvasStage: $('canvasStage'),
    canvas: $('canvas'),
    answerKeyThumb: $('answerKeyThumb'),
    previewFooter: $('previewFooter'),
    previewFooterNote: $('previewFooterNote'),
    playWrap: $('playWrap'),
    playCanvas: $('playCanvas'),
    playHintOverlay: $('playHintOverlay'),
    playHintImg: $('playHintImg'),
    playWinOverlay: $('playWinOverlay'),
    playWinStats: $('playWinStats'),
    playAgainBtn: $('playAgainBtn'),
    playWinPrintBtn: $('playWinPrintBtn'),
    playWinEditBtn: $('playWinEditBtn'),
    playMoves: $('playMoves'),
    playTimer: $('playTimer'),
    playProgress: $('playProgress'),
    playHintBtn: $('playHintBtn'),
    playReshuffleBtn: $('playReshuffleBtn'),
    playMuteBtn: $('playMuteBtn'),
    playMuteIcon: $('playMuteIcon'),
    sizeLbl: $('sizeLbl'),
    layoutStatusLbl: $('layoutStatusLbl'),
  };

  const mainCtx = el.canvas ? el.canvas.getContext('2d') : null;
  const playCtx = el.playCanvas ? el.playCanvas.getContext('2d') : null;

  const styleBtns = Array.from(document.querySelectorAll('.style-btn'));
  const gridQuickBtns = Array.from(document.querySelectorAll('.grid-quick-btn'));
  const layoutBtns = Array.from(document.querySelectorAll('.layout-btn'));
  const orientBtns = Array.from(document.querySelectorAll('[data-orient="portrait"], [data-orient="landscape"]'));
  const dashBtns = Array.from(document.querySelectorAll('.dash-btn'));
  const labelModeBtns = Array.from(document.querySelectorAll('.label-mode-btn'));
  const headerSizeBtns = Array.from(document.querySelectorAll('.header-size-btn'));
  const fitBtns = Array.from(document.querySelectorAll('.fit-btn'));
  const swatchBtns = Array.from(document.querySelectorAll('.swatch[data-color]'));
  const allSwatches = Array.from(document.querySelectorAll('.swatch'));

  // ── State ─────────────────────────────────────────────────────────────────
  let pages = [];
  let activePageIndex = -1;
  let src = null;
  let seed = Math.random() * 9e5;
  let S = DEFAULT_STYLE();
  let sheet = DEFAULT_SHEET_SETTINGS();
  let currentMode = 'quick';
  let pmSetsLib = null;
  let pmInitializing = true;
  let dbInstance = null;
  let redrawRaf = 0;
  let lastPreviewW = 0;
  let lastPreviewH = 0;
  let lastAnswerKeySrc = '';
  let sidebarCollapsed = false;

  // ── Toast & Confirm (backed by components/modal-toast.js) ─────────────────
  function notify(message, type = 'info') {
    if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
      window.KlassKitModalToast.toast(message, type);
      return;
    }
    if (typeof window.showToast === 'function') {
      window.showToast(message, type);
    }
  }

  async function askConfirm(title, message, opts = {}) {
    if (window.KlassKitModalToast && typeof window.KlassKitModalToast.confirm === 'function') {
      return window.KlassKitModalToast.confirm(title, message, opts);
    }
    if (typeof window.showConfirm === 'function') {
      return window.showConfirm(title, message, opts);
    }
    return true;
  }

  // ── Safe Storage Helpers ──────────────────────────────────────────────────
  function readLocal(key, fallback = null) {
    try {
      const val = localStorage.getItem(key);
      return val == null ? fallback : val;
    } catch (_) {
      return fallback;
    }
  }

  function writeLocal(key, val) {
    try { localStorage.setItem(key, val); } catch (_) {}
  }

  function refreshIconsIn(node) {
    if (!window.lucide || typeof window.lucide.createIcons !== 'function') return;
    if (node) {
      window.lucide.createIcons({ nodes: Array.isArray(node) ? node : [node] });
    } else {
      window.lucide.createIcons();
    }
  }

  // ── Style & Sheet Normalization ───────────────────────────────────────────
  function normalizeStyle(raw) {
    const base = DEFAULT_STYLE();
    if (!raw || typeof raw !== 'object') return base;
    const rows = clampInt(raw.rows, 2, 16, base.rows);
    const cols = clampInt(raw.cols, 2, 16, base.cols);
    const style = ['straight', 'jigsaw', 'jagged', 'wavy', 'curved', 'bumpy'].includes(raw.style) ? raw.style : base.style;
    const layout = ['overlay', 'separated', 'scrambled'].includes(raw.layout) ? raw.layout : base.layout;
    const labels = ['none', 'num', 'grid'].includes(raw.labels) ? raw.labels : base.labels;
    const dash = raw.dash === 'dashed' ? 'dashed' : 'solid';
    const fit = raw.fit === 'cover' ? 'cover' : 'contain';
    return {
      rows,
      cols,
      style,
      color: typeof raw.color === 'string' && raw.color.trim() ? raw.color : base.color,
      width: clampNum(raw.width, 1, 12, base.width),
      opacity: clampNum(raw.opacity, 0.1, 1, base.opacity),
      depth: clampNum(raw.depth, 0.1, 1, base.depth),
      freq: clampInt(raw.freq, 1, 8, base.freq),
      dash,
      halo: typeof raw.halo === 'boolean' ? raw.halo : base.halo,
      outerBorder: typeof raw.outerBorder === 'boolean' ? raw.outerBorder : base.outerBorder,
      layout,
      gap: clampInt(raw.gap, 4, 36, base.gap),
      labels,
      fit,
    };
  }

  function normalizeSheet(raw) {
    const base = DEFAULT_SHEET_SETTINGS();
    if (!raw || typeof raw !== 'object') return base;
    return {
      sheetTitle: typeof raw.sheetTitle === 'string' ? raw.sheetTitle : '',
      sheetSubtitle: typeof raw.sheetSubtitle === 'string' ? raw.sheetSubtitle : '',
      headerSize: ['sm', 'md', 'lg'].includes(raw.headerSize) ? raw.headerSize : base.headerSize,
      showHeader: typeof raw.showHeader === 'boolean' ? raw.showHeader : base.showHeader,
      showNameDate: typeof raw.showNameDate === 'boolean' ? raw.showNameDate : base.showNameDate,
      showFooter: typeof raw.showFooter === 'boolean' ? raw.showFooter : base.showFooter,
      showAnswerKey: typeof raw.showAnswerKey === 'boolean' ? raw.showAnswerKey : base.showAnswerKey,
      printOrientation: raw.printOrientation === 'landscape' ? 'landscape' : 'portrait',
    };
  }

  function clampNum(v, min, max, fallback) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function clampInt(v, min, max, fallback) {
    return Math.round(clampNum(v, min, max, fallback));
  }

  function uid(prefix = 'img') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function effectiveTitle() {
    const val = (sheet.sheetTitle || '').trim();
    return val || el.sheetTitle?.placeholder || 'Classroom Puzzle';
  }

  function effectiveSubtitle() {
    const val = (sheet.sheetSubtitle || '').trim();
    return val || el.sheetSubtitle?.placeholder || 'Cut along the lines and solve the picture.';
  }

  // ── Mode Switching (Quick | Custom) ───────────────────────────────────────
  function setMode(mode, persist = true) {
    const next = mode === 'custom' ? 'custom' : 'quick';
    currentMode = next;
    el.body.dataset.mode = next;
    if (el.modeBadge) el.modeBadge.textContent = next === 'custom' ? 'Custom' : 'Quick';
    if (el.qcQuickBtn) {
      el.qcQuickBtn.classList.toggle('active', next === 'quick');
      el.qcQuickBtn.setAttribute('aria-selected', String(next === 'quick'));
    }
    if (el.qcCustomBtn) {
      el.qcCustomBtn.classList.toggle('active', next === 'custom');
      el.qcCustomBtn.setAttribute('aria-selected', String(next === 'custom'));
    }
    if (persist) writeLocal(PM_MODE_KEY, next);
    if (next === 'custom' && pmSetsLib) {
      pmSetsLib.renderBar();
    }
    scheduleRedraw();
  }

  function initMode() {
    const stored = readLocal(PM_MODE_KEY, 'quick');
    setMode(stored === 'custom' ? 'custom' : 'quick', false);
  }

  // ── IndexedDB Persistence ─────────────────────────────────────────────────
  function initDB() {
    return new Promise((resolve, reject) => {
      if (dbInstance) return resolve(dbInstance);
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_IMAGES)) {
          db.createObjectStore(STORE_IMAGES);
        }
        if (!db.objectStoreNames.contains(STORE_SETS)) {
          db.createObjectStore(STORE_SETS, { keyPath: 'id' });
        }
      };
      request.onsuccess = (e) => {
        dbInstance = e.target.result;
        resolve(dbInstance);
      };
      request.onerror = (e) => reject(e.target.error);
    });
  }

  function dataUrlMime(dataUrl) {
    const m = /^data:([^;,]+)/i.exec(dataUrl || '');
    return m ? m[1].toLowerCase() : 'image/png';
  }

  function mimeToExt(mime) {
    if (mime.includes('webp')) return 'webp';
    if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
    if (mime.includes('gif')) return 'gif';
    return 'png';
  }

  async function saveImageToDB(id, dataUrl, setId = null) {
    if (!dataUrl) return { localId: id, cloudUrl: null };
    try {
      const db = await initDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_IMAGES, 'readwrite');
        const req = tx.objectStore(STORE_IMAGES).put(dataUrl, id);
        req.onsuccess = () => resolve();
        req.onerror = (e) => reject(e.target.error);
      });

      if ((typeof isSandbox !== 'function' || !isSandbox()) && typeof uploadMedia === 'function' && setId) {
        try {
          const user = typeof getUser === 'function' ? await getUser() : null;
          if (user) {
            const response = await fetch(dataUrl);
            const blob = await response.blob();
            const mime = blob.type || dataUrlMime(dataUrl);
            const file = new File([blob], `puzzle_${id}.${mimeToExt(mime)}`, { type: mime });
            const cloudUrl = (typeof uploadMediaWithMeta === 'function')
              ? (await uploadMediaWithMeta(file, 'puzzle_maker', setId)).ref
              : await uploadMedia(file, 'puzzle_maker', setId);
            return { localId: id, cloudUrl };
          }
        } catch (err) {
          console.warn('[Cloud] Image upload failed:', err);
          if (err?.message) notify(err.message, 'warning');
        }
      }
      return { localId: id, cloudUrl: null };
    } catch (err) {
      console.error('saveImageToDB error:', err);
      return { localId: id, cloudUrl: null };
    }
  }

  async function loadImageFromDB(id, cloudUrl = null) {
    try {
      const db = await initDB();
      const localData = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_IMAGES, 'readonly');
        const req = tx.objectStore(STORE_IMAGES).get(id);
        req.onsuccess = () => resolve(req.result);
        req.onerror = (e) => reject(e.target.error);
      });
      if (localData) return localData;

      if (cloudUrl && typeof resolveMediaUrl === 'function') {
        try {
          const resolvedUrl = await resolveMediaUrl(cloudUrl);
          if (resolvedUrl) {
            const response = await fetch(resolvedUrl);
            const blob = await response.blob();
            const dataUrl = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result);
              reader.onerror = () => reject(reader.error);
              reader.readAsDataURL(blob);
            });
            await saveImageToDB(id, dataUrl);
            return dataUrl;
          }
        } catch (err) {
          console.warn('[Cloud] Failed to load image from cloud:', err);
        }
      }
      return null;
    } catch (err) {
      console.error('loadImageFromDB error:', err);
      return null;
    }
  }

  async function deleteImageFromDB(id) {
    if (!id) return;
    try {
      const db = await initDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_IMAGES, 'readwrite');
        const req = tx.objectStore(STORE_IMAGES).delete(id);
        req.onsuccess = () => resolve();
        req.onerror = (e) => reject(e.target.error);
      });
    } catch (err) {
      console.error('deleteImageFromDB error:', err);
    }
  }

  // ── Image Compression & Loading Helpers ───────────────────────────────────
  function optimizeImageToDataUrl(im, preferPng = false) {
    const srcW = im.naturalWidth || im.width || 1200;
    const srcH = im.naturalHeight || im.height || 900;
    const scale = Math.min(1, MAX_UPLOAD_DIM / Math.max(srcW, srcH, 1));
    const W = Math.max(1, Math.round(srcW * scale));
    const H = Math.max(1, Math.round(srcH * scale));
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    ctx.drawImage(im, 0, 0, W, H);
    if (!preferPng) {
      const webp = c.toDataURL('image/webp', 0.88);
      if (webp.startsWith('data:image/webp')) return webp;
    }
    return c.toDataURL('image/png');
  }

  function loadImageElement(srcUrl, crossOrigin = false) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      if (crossOrigin) im.crossOrigin = 'anonymous';
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('Could not load image'));
      im.src = srcUrl;
    });
  }

  async function ensurePageImagePersisted(page, setId = null) {
    if (!page) return null;
    if (page._dataUrl) {
      const res = await saveImageToDB(page.id, page._dataUrl, setId);
      if (res.cloudUrl && !page.cloudUrl) page.cloudUrl = res.cloudUrl;
      return res;
    }
    const existing = await loadImageFromDB(page.id, page.cloudUrl);
    if (existing && setId && !page.cloudUrl) {
      const res = await saveImageToDB(page.id, existing, setId);
      if (res.cloudUrl) page.cloudUrl = res.cloudUrl;
      return res;
    }
    return { localId: page.id, cloudUrl: page.cloudUrl || null };
  }

  // ── Built-In Canvas Starter Illustrations (Zero Network Dependency) ───────
  function createCanvasScene(drawFn, name, W = 1200, H = 900) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    drawFn(ctx, W, H);
    return {
      name,
      dataUrl: c.toDataURL('image/webp', 0.9),
      width: W,
      height: H,
    };
  }

  function drawCloud(ctx, x, y, s) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 36 * s, 0, Math.PI * 2);
    ctx.arc(x + 36 * s, y - 14 * s, 44 * s, 0, Math.PI * 2);
    ctx.arc(x + 82 * s, y - 4 * s, 36 * s, 0, Math.PI * 2);
    ctx.arc(x + 42 * s, y + 12 * s, 36 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFlower(ctx, x, y, petalColor, r = 18) {
    ctx.fillStyle = petalColor;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSunnyFarm(ctx, W, H) {
    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.65);
    sky.addColorStop(0, '#38bdf8');
    sky.addColorStop(1, '#bae6fd');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Sun with rays
    ctx.save();
    ctx.translate(210, 175);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 90, Math.sin(a) * 90);
      ctx.lineTo(Math.cos(a) * 124, Math.sin(a) * 124);
      ctx.stroke();
    }
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    drawCloud(ctx, 510, 150, 1.1);
    drawCloud(ctx, 880, 190, 0.95);

    // Far hill
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.quadraticCurveTo(320, 420, 680, 520);
    ctx.quadraticCurveTo(960, 430, W, 540);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // Silo + Red Barn
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(665, 340, 88, 250, [44, 44, 0, 0]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(670, 390, 78, 12);
    ctx.fillRect(670, 455, 78, 12);

    ctx.fillStyle = '#dc2626';
    ctx.fillRect(410, 415, 270, 185);
    ctx.strokeRect(410, 415, 270, 185);

    // Roof
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(385, 425);
    ctx.lineTo(445, 340);
    ctx.lineTo(545, 305);
    ctx.lineTo(645, 340);
    ctx.lineTo(705, 425);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Barn doors (X cross)
    ctx.fillStyle = '#fef2f2';
    ctx.fillRect(488, 480, 114, 120);
    ctx.strokeRect(488, 480, 114, 120);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(496, 488, 98, 104);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(498, 490);
    ctx.lineTo(592, 590);
    ctx.moveTo(592, 490);
    ctx.lineTo(498, 590);
    ctx.stroke();

    // Loft window
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 5;
    ctx.fillRect(520, 370, 50, 48);
    ctx.strokeRect(520, 370, 50, 48);

    // Near meadow
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(0, 620);
    ctx.quadraticCurveTo(360, 560, 740, 610);
    ctx.quadraticCurveTo(1000, 580, W, 620);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // Apple tree on left
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 5;
    ctx.fillRect(160, 515, 54, 175);
    ctx.strokeRect(160, 515, 54, 175);
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(140, 470, 70, 0, Math.PI * 2);
    ctx.arc(230, 465, 74, 0, Math.PI * 2);
    ctx.arc(185, 415, 76, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    [[135, 460], [205, 405], [240, 475], [178, 490], [160, 420]].forEach(([ax, ay]) => {
      ctx.beginPath();
      ctx.arc(ax, ay, 14, 0, Math.PI * 2);
      ctx.fill();
    });

    // Pond on right
    ctx.fillStyle = '#0ea5e9';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(950, 725, 165, 78, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.ellipse(915, 708, 42, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rubber duck
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(965, 722, 30, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(990, 696, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(1004, 693);
    ctx.lineTo(1022, 699);
    ctx.lineTo(1004, 705);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(995, 692, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Fence
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 4;
    ctx.fillRect(280, 622, 410, 14);
    ctx.strokeRect(280, 622, 410, 14);
    ctx.fillRect(280, 654, 410, 14);
    ctx.strokeRect(280, 654, 410, 14);
    for (let x = 290; x <= 680; x += 65) {
      ctx.fillRect(x, 600, 18, 92);
      ctx.strokeRect(x, 600, 18, 92);
    }

    // Winding dirt path
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.moveTo(510, 600);
    ctx.quadraticCurveTo(460, 740, 320, H);
    ctx.lineTo(540, H);
    ctx.quadraticCurveTo(590, 735, 580, 600);
    ctx.closePath();
    ctx.fill();

    // Foreground flowers
    drawFlower(ctx, 110, 770, '#fb7185', 22);
    drawFlower(ctx, 210, 815, '#c084fc', 19);
    drawFlower(ctx, 640, 795, '#fb923c', 22);
    drawFlower(ctx, 735, 835, '#ffffff', 18);
  }

  function drawOceanReef(ctx, W, H) {
    const sea = ctx.createLinearGradient(0, 0, 0, H);
    sea.addColorStop(0, '#0ea5e9');
    sea.addColorStop(0.6, '#0284c7');
    sea.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, W, H);

    // Sun rays
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    [[140, 120], [430, 150], [790, 130]].forEach(([x, w]) => {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + w, 0);
      ctx.lineTo(x + w + 180, H);
      ctx.lineTo(x + 60, H);
      ctx.closePath();
      ctx.fill();
    });

    // Sandy floor
    ctx.fillStyle = '#fcd34d';
    ctx.beginPath();
    ctx.moveTo(0, 715);
    ctx.quadraticCurveTo(320, 665, 650, 730);
    ctx.quadraticCurveTo(960, 675, W, 720);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // Seaweed
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    [120, 185, 1020, 1090].forEach((sx, i) => {
      ctx.beginPath();
      ctx.moveTo(sx, 760);
      ctx.bezierCurveTo(sx - 45, 640, sx + 45, 560, sx + (i % 2 ? 15 : -15), 455 + (i % 2) * 45);
      ctx.stroke();
    });

    // Coral
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.moveTo(350, 735);
    ctx.lineTo(350, 560);
    ctx.moveTo(350, 655);
    ctx.lineTo(285, 595);
    ctx.moveTo(350, 625);
    ctx.lineTo(420, 570);
    ctx.stroke();

    // Striped Fish
    const drawFish = (fx, fy, s, body, stripe, flip = 1) => {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(flip * s, s);
      ctx.fillStyle = body;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-65, 0);
      ctx.lineTo(-115, -42);
      ctx.lineTo(-115, 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, 72, 48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = stripe;
      ctx.fillRect(-18, -42, 16, 84);
      ctx.fillRect(14, -38, 14, 76);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(44, -10, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(47, -10, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawFish(340, 290, 1.15, '#fb923c', '#ffffff', 1);
    drawFish(860, 220, 0.9, '#facc15', '#fb7185', -1);
    drawFish(740, 535, 1.0, '#a78bfa', '#ffffff', -1);

    // Friendly Octopus
    ctx.save();
    ctx.translate(580, 390);
    ctx.strokeStyle = '#ec4899';
    ctx.lineWidth = 24;
    ctx.lineCap = 'round';
    [-80, -35, 35, 80].forEach((tx, i) => {
      ctx.beginPath();
      ctx.moveTo(tx * 0.55, 35);
      ctx.quadraticCurveTo(tx * 1.1, 105, tx + (i % 2 ? 22 : -22), 145);
      ctx.stroke();
    });
    ctx.fillStyle = '#f472b6';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-24, -6, 10, 0, Math.PI * 2);
    ctx.arc(24, -6, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 14, 18, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
    ctx.restore();

    // Bubbles
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 5;
    [[560, 220, 20], [610, 165, 14], [520, 140, 26], [920, 380, 18], [965, 330, 12], [220, 440, 16]].forEach(([bx, by, br]) => {
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }

  function drawRainbowGarden(ctx, W, H) {
    ctx.fillStyle = '#dbeafe';
    ctx.fillRect(0, 0, W, H);

    // Rainbow arc
    const colors = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#8b5cf6'];
    colors.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 36;
      ctx.beginPath();
      ctx.arc(W / 2, 620, 430 - i * 35, Math.PI, 0);
      ctx.stroke();
    });

    drawCloud(ctx, 130, 560, 1.25);
    drawCloud(ctx, 940, 560, 1.25);

    // Grass
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(0, 610, W, H - 610);
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.ellipse(W / 2, 920, 760, 240, 0, Math.PI, 0);
    ctx.fill();

    // Giant Sunflowers
    const drawSunflower = (x, y, h) => {
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + h);
      ctx.stroke();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(x - 36, y + h * 0.55, 36, 16, -0.4, 0, Math.PI * 2);
      ctx.ellipse(x + 36, y + h * 0.65, 36, 16, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * 58, y + Math.sin(a) * 58, 28, 16, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };
    drawSunflower(240, 460, 310);
    drawSunflower(965, 480, 290);

    // Friendly Ladybug
    ctx.save();
    ctx.translate(600, 730);
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, 76, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, -68, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.lineTo(0, 74);
    ctx.stroke();
    [[-34, -10], [34, -10], [-28, 34], [28, 34]].forEach(([dx, dy]) => {
      ctx.beginPath();
      ctx.arc(dx, dy, 14, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    drawFlower(ctx, 415, 760, '#f472b6', 24);
    drawFlower(ctx, 795, 770, '#fb923c', 24);
  }

  function drawStarrySpace(ctx, W, H) {
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 60, W * 0.5, H * 0.5, W * 0.7);
    bg.addColorStop(0, '#312e81');
    bg.addColorStop(1, '#0f172a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Deterministic stars
    for (let i = 0; i < 65; i++) {
      const x = rngWithSeed(i * 17.3, 42) * W;
      const y = rngWithSeed(i * 29.1, 99) * H;
      const r = 2 + rngWithSeed(i * 11.7, 7) * 5;
      ctx.fillStyle = i % 5 === 0 ? '#fde047' : '#f8fafc';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ringed Saturn
    ctx.save();
    ctx.translate(290, 270);
    ctx.rotate(-0.3);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.ellipse(0, 0, 175, 42, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, 0, 95, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, 175, 42, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();

    // Red Planet
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(960, 650, 108, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(925, 625, 22, 0, Math.PI * 2);
    ctx.arc(1005, 690, 30, 0, Math.PI * 2);
    ctx.fill();

    // Earth-like Moon top-right
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(940, 210, 82, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(918, 195, 26, 0, Math.PI * 2);
    ctx.arc(968, 228, 30, 0, Math.PI * 2);
    ctx.fill();

    // Rocket Ship
    ctx.save();
    ctx.translate(600, 460);
    ctx.rotate(0.45);
    // Flame
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(-42, 130);
    ctx.lineTo(0, 240);
    ctx.lineTo(42, 130);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-24, 130);
    ctx.lineTo(0, 198);
    ctx.lineTo(24, 130);
    ctx.closePath();
    ctx.fill();
    // Fins
    ctx.fillStyle = '#ec4899';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-58, 70);
    ctx.lineTo(-108, 155);
    ctx.lineTo(-42, 130);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(58, 70);
    ctx.lineTo(108, 155);
    ctx.lineTo(42, 130);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Body
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, -170);
    ctx.quadraticCurveTo(82, -45, 58, 130);
    ctx.lineTo(-58, 130);
    ctx.quadraticCurveTo(-82, -45, 0, -170);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Nose
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.moveTo(0, -170);
    ctx.quadraticCurveTo(42, -108, 48, -68);
    ctx.lineTo(-48, -68);
    ctx.quadraticCurveTo(-42, -108, 0, -170);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Window
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, 10, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  const EXAMPLE_SCENES = [
    { name: 'Sunny Farm.webp', draw: drawSunnyFarm },
    { name: 'Ocean Reef.webp', draw: drawOceanReef },
    { name: 'Rainbow Garden.webp', draw: drawRainbowGarden },
    { name: 'Starry Space.webp', draw: drawStarrySpace },
  ];

  async function loadAutoSampleIfEmpty() {
    if (pages.length > 0) return;
    const prevInit = pmInitializing;
    pmInitializing = true;
    try {
      const scene = createCanvasScene(EXAMPLE_SCENES[0].draw, EXAMPLE_SCENES[0].name);
      const im = await loadImageElement(scene.dataUrl);
      const sampleStyle = normalizeStyle({
        ...DEFAULT_STYLE(),
        rows: 3,
        cols: 4,
        style: 'jigsaw',
        color: '#ffffff',
        width: 4,
        halo: true,
      });
      pages = [{
        id: uid('sample'),
        im,
        name: scene.name,
        seed: 42197,
        S: sampleStyle,
        cloudUrl: null,
        isAutoSample: true,
        _dataUrl: scene.dataUrl,
      }];
      activePageIndex = 0;
      showCanvasStage();
      selectPage(0, { skipSave: true });
    } finally {
      pmInitializing = prevInit;
    }
  }

  async function loadExamplePack() {
    const hasRealPages = pages.some((p) => !p.isAutoSample);
    if (hasRealPages) {
      const ok = await askConfirm(
        'Load Example Set?',
        'This will replace your current puzzle pages with 4 ready-to-print classroom scenes.',
        { variant: 'primary', confirmText: 'Load Examples', cancelText: 'Cancel' }
      );
      if (!ok) return;
    }
    exitPlayMode();
    pages.forEach((p) => { if (!p.isAutoSample) deleteImageFromDB(p.id); });
    const nextPages = [];
    const presetStyles = ['jigsaw', 'wavy', 'curved', 'zigzag'];
    for (let i = 0; i < EXAMPLE_SCENES.length; i++) {
      const sDef = EXAMPLE_SCENES[i];
      const scene = createCanvasScene(sDef.draw, sDef.name);
      const im = await loadImageElement(scene.dataUrl);
      const pageId = uid('ex');
      await saveImageToDB(pageId, scene.dataUrl, pmSetsLib?.getActiveId() || null);
      nextPages.push({
        id: pageId,
        im,
        name: sDef.name,
        seed: 10000 + i * 7717,
        S: normalizeStyle({
          ...DEFAULT_STYLE(),
          rows: i === 0 ? 3 : 4,
          cols: 4,
          style: presetStyles[i] === 'zigzag' ? 'jagged' : presetStyles[i],
          color: '#ffffff',
          width: 4,
          halo: true,
        }),
        cloudUrl: null,
        isAutoSample: false,
        _dataUrl: scene.dataUrl,
      });
    }
    pages = nextPages;
    sheet = DEFAULT_SHEET_SETTINGS();
    activePageIndex = 0;
    showCanvasStage();
    selectPage(0);
    syncSheetInputsUI();
    notify('Loaded 4-page Example Set!', 'success');
  }

  // ── Library & Cloud Sync (KlassKitSets) ───────────────────────────────────
  function isPmUuid(id) {
    if (typeof id !== 'string') return false;
    if (typeof isValidUuid === 'function') return isValidUuid(id);
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  }

  async function readLegacyPuzzleSetsFromIDB() {
    try {
      const localDb = await initDB();
      if (!localDb.objectStoreNames.contains(STORE_SETS)) return [];
      return new Promise((res) => {
        const r = localDb.transaction(STORE_SETS, 'readonly').objectStore(STORE_SETS).getAll();
        r.onsuccess = () => res(Array.isArray(r.result) ? r.result : []);
        r.onerror = () => res([]);
      });
    } catch (_) {
      return [];
    }
  }

  function deserializePmSet(record) {
    const data = record && record.stateData && typeof record.stateData === 'object' ? record.stateData : (record || {});
    const normalizedSheet = normalizeSheet({
      ...data,
      printOrientation: data.printOrientation || 'portrait',
    });
    return {
      activePageIndex: Number.isFinite(data.activePageIndex) ? data.activePageIndex : 0,
      pages: Array.isArray(data.pages)
        ? data.pages.map((p) => ({
            id: p.id,
            name: p.name,
            seed: Number.isFinite(p.seed) ? p.seed : Math.random() * 9e5,
            S: normalizeStyle(p.S || data.S),
            cloudUrl: p.cloudUrl || null,
          }))
        : [],
      S: normalizeStyle(data.S),
      ...normalizedSheet,
    };
  }

  function normalizePmLegacySet(raw, fallbackPrefix = 'pm_idb') {
    if (!raw || typeof raw !== 'object') return null;
    if (raw._kkSetsV1 || (!raw.stateData && !raw.state_data && Array.isArray(raw.pages))) {
      return raw;
    }
    const sd = (raw.stateData && typeof raw.stateData === 'object')
      ? raw.stateData
      : (raw.state_data && typeof raw.state_data === 'object' ? raw.state_data : {});
    const setName = (typeof raw.name === 'string' && raw.name.trim()) || (typeof raw.title === 'string' && raw.title.trim()) || 'Untitled Puzzle Set';
    const createdAt = Number(raw.createdAt || raw.created_at) || Date.now();
    const updated = Number(raw.lastUsed || raw.last_used || raw.updated || raw.updatedAt || createdAt) || createdAt;
    const rawId = raw.id != null ? String(raw.id) : '';
    const legacyId = rawId
      ? (isPmUuid(rawId) ? rawId : `${fallbackPrefix}_${rawId}`)
      : `${fallbackPrefix}_${createdAt}_${setName.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24)}`;
    return {
      ...deserializePmSet(sd),
      id: legacyId,
      name: setName,
      title: setName,
      createdAt,
      updated,
      updatedAt: updated,
      lastUsed: updated,
      usageCount: Number.isFinite(Number(raw.usageCount || raw.usage_count))
        ? Math.max(0, Math.floor(Number(raw.usageCount || raw.usage_count)))
        : 0,
    };
  }

  function getPmWorkspaceSnapshot() {
    return {
      activePageIndex,
      pages: pages.map((p) => ({
        id: p.id,
        name: p.name,
        seed: p.seed,
        S: { ...p.S },
        cloudUrl: p.cloudUrl || null,
      })),
      S: { ...S },
      ...sheet,
    };
  }

  function resetToBlankWorkspace(skipSave = false) {
    exitPlayMode();
    const prevInit = pmInitializing;
    pmInitializing = true;
    pages = [];
    activePageIndex = -1;
    src = null;
    seed = Math.random() * 9e5;
    S = DEFAULT_STYLE();
    sheet = DEFAULT_SHEET_SETTINGS();
    showEmptyStage();
    syncSheetInputsUI();
    updateControlsUI();
    renderPagesList();
    pmInitializing = prevInit;
    if (!skipSave) saveState();
  }

  async function applyPmWorkspaceData(data) {
    if (!data || typeof data !== 'object') return;
    exitPlayMode();
    const sd = deserializePmSet(data);
    const prevInit = pmInitializing;
    pmInitializing = true;
    try {
      S = normalizeStyle(sd.S);
      sheet = normalizeSheet(sd);

      const pagePromises = sd.pages.map(async (p) => {
        const dataUrl = await loadImageFromDB(p.id, p.cloudUrl);
        if (!dataUrl) return null;
        try {
          const im = await loadImageElement(dataUrl);
          return {
            id: p.id,
            im,
            name: p.name || 'Puzzle Page',
            seed: p.seed,
            S: normalizeStyle(p.S || S),
            cloudUrl: p.cloudUrl || null,
            isAutoSample: false,
          };
        } catch (_) {
          return null;
        }
      });

      pages = (await Promise.all(pagePromises)).filter(Boolean);
      syncSheetInputsUI();
      if (pages.length > 0) {
        const idx = clampInt(sd.activePageIndex, 0, pages.length - 1, 0);
        showCanvasStage();
        selectPage(idx, { skipSave: true });
      } else {
        activePageIndex = -1;
        src = null;
        showEmptyStage();
        updateControlsUI();
        renderPagesList();
      }
    } finally {
      pmInitializing = prevInit;
    }
  }

  function collectPmMediaUrls(obj) {
    const urls = [];
    if (!obj || typeof obj !== 'object') return urls;
    const sources = [obj, obj.stateData, obj.data, obj.state_data];
    for (const s of sources) {
      if (!s || !Array.isArray(s.pages)) continue;
      for (const p of s.pages) {
        if (p && typeof p.cloudUrl === 'string' && p.cloudUrl.includes('klasskit-media')) {
          urls.push(p.cloudUrl);
        }
      }
    }
    return urls;
  }

  function initPuzzleSetsLib() {
    if (pmSetsLib || !window.KlassKitSets) return pmSetsLib;
    pmSetsLib = window.KlassKitSets.create({
      id: 'puzzle-maker-sets',
      appId: 'puzzle-maker',
      title: 'My Library',
      accentColor: 'green',
      unitLabel: 'puzzle set',
      unitLabelPlural: 'puzzle sets',
      untitledLabel: 'Untitled Puzzle Set',
      unsavedSessionLabel: 'Unsaved puzzle pages',
      mountBar: '#sets-library-slot',
      enableCtrlS: true,
      storageKey: PM_LOCAL_KEY,
      libraryKey: PM_SETS_KEY,
      cloudToolKey: PM_CLOUD_KEY,
      getWorkspace: () => getPmWorkspaceSnapshot(),
      applyWorkspace: (data) => applyPmWorkspaceData(data),
      createBlankWorkspace: () => resetToBlankWorkspace(true),
      isWorkspacePristine: (ws) => !ws || !Array.isArray(ws.pages) || ws.pages.length === 0,
      serializeSet: (payload) => deserializePmSet(payload),
      deserializeSet: (record) => deserializePmSet(record),
      getSetMeta: (rec) => {
        const pList = Array.isArray(rec?.pages) ? rec.pages : (Array.isArray(rec?.stateData?.pages) ? rec.stateData.pages : []);
        return `${pList.length} page${pList.length === 1 ? '' : 's'}`;
      },
      legacyImport: async ({ currentSets, currentWorkspace, deletedIds }) => {
        const legacySets = await readLegacyPuzzleSetsFromIDB();
        const importedSets = [];
        const existingKeys = new Set((currentSets || []).map((s) => `${s.id}::${s.name || s.title || ''}`));
        const existingNames = new Set((currentSets || []).map((s) => `${s.name || s.title || ''}::${s.createdAt || ''}`));
        let mappedActiveId = null;
        const legacyActiveRaw = currentWorkspace && currentWorkspace.activeSetId != null ? currentWorkspace.activeSetId : null;

        for (const raw of legacySets) {
          const norm = normalizePmLegacySet(raw, 'pm_idb');
          if (!norm || (deletedIds && deletedIds[String(norm.id)])) continue;
          const nameKey = `${norm.name}::${norm.createdAt || ''}`;
          if (existingKeys.has(`${norm.id}::${norm.name}`) || existingNames.has(nameKey)) {
            if (legacyActiveRaw != null && String(raw.id) === String(legacyActiveRaw)) mappedActiveId = norm.id;
            continue;
          }
          importedSets.push(norm);
          if (legacyActiveRaw != null && String(raw.id) === String(legacyActiveRaw)) mappedActiveId = norm.id;
        }

        const result = {};
        if (importedSets.length) result.sets = importedSets;
        if (mappedActiveId) result.activeId = mappedActiveId;
        return result;
      },
      cloudAdapter: {
        loadAll: async () => {
          let workspace = null;
          if (typeof loadProgress === 'function') {
            try { workspace = await loadProgress('puzzle-maker'); } catch (_) {}
          }
          if ((typeof isSandbox === 'function' && isSandbox()) || typeof db === 'undefined') {
            return { workspace };
          }
          const user = typeof getCloudUser === 'function' ? await getCloudUser() : null;
          if (!user) return { workspace };

          const { data, error } = await db.from('tools_puzzlemaker')
            .select('*')
            .eq('user_id', user.id)
            .order('last_used', { ascending: false });
          if (error) {
            console.error('[PuzzleSet] Cloud fetch error:', error);
            return { workspace };
          }
          const sets = (data || []).map((d) => ({
            ...deserializePmSet(d.state_data),
            id: d.id,
            name: d.name,
            title: d.name,
            usageCount: d.usage_count || 0,
            lastUsed: new Date(d.last_used).getTime() || Date.now(),
            createdAt: new Date(d.created_at).getTime() || Date.now(),
            updated: new Date(d.last_used).getTime() || Date.now(),
            updatedAt: new Date(d.last_used).getTime() || Date.now(),
          }));
          return { sets, workspace };
        },
        saveSet: async (record, existingId) => {
          if ((typeof isSandbox === 'function' && isSandbox()) || typeof db === 'undefined') return null;
          const user = typeof getCloudUser === 'function' ? await getCloudUser() : null;
          if (!user) return null;

          const recPages = Array.isArray(record.pages) ? record.pages : [];
          await Promise.all(recPages.filter((p) => !p.cloudUrl).map(async (p) => {
            const live = pages.find((lp) => lp.id === p.id);
            const result = await ensurePageImagePersisted(live || p, existingId || 'temp');
            if (result && result.cloudUrl) {
              p.cloudUrl = result.cloudUrl;
              if (live) live.cloudUrl = result.cloudUrl;
            }
          }));

          const cleanState = deserializePmSet(record);
          const sanitized = typeof sanitizeCloudPayload === 'function' ? sanitizeCloudPayload(cleanState) : cleanState;
          const setRow = {
            user_id: user.id,
            name: record.name || record.title || 'Untitled Puzzle Set',
            state_data: sanitized,
            last_used: new Date().toISOString(),
          };

          if (existingId && isPmUuid(String(existingId))) {
            const { data, error } = await db.from('tools_puzzlemaker')
              .update({ name: setRow.name, state_data: setRow.state_data, last_used: setRow.last_used })
              .eq('id', existingId)
              .eq('user_id', user.id)
              .select('id').single();
            if (error) { console.error('[PuzzleSet] Update failed:', error); return null; }
            return data?.id || null;
          }
          const { data, error } = await db.from('tools_puzzlemaker')
            .insert([setRow])
            .select('id').single();
          if (error) { console.error('[PuzzleSet] Insert failed:', error); return null; }
          return data?.id || null;
        },
        touchSet: async (record) => {
          if ((typeof isSandbox === 'function' && isSandbox()) || typeof db === 'undefined') return;
          if (!record?.id || !isPmUuid(String(record.id))) return;
          const user = typeof getCloudUser === 'function' ? await getCloudUser() : null;
          if (!user) return;
          const { error } = await db.from('tools_puzzlemaker')
            .update({ usage_count: record.usageCount || 0, last_used: new Date().toISOString() })
            .eq('id', record.id)
            .eq('user_id', user.id);
          if (error) console.error('[PuzzleSet] Update metadata failed:', error);
        },
        deleteSet: async (id, rec) => {
          if ((typeof isSandbox === 'function' && isSandbox()) || typeof db === 'undefined') return;
          const user = typeof getCloudUser === 'function' ? await getCloudUser() : null;
          if (!user) return;
          const candidateUrls = Array.from(new Set(collectPmMediaUrls(rec)));
          if (candidateUrls.length > 0 && typeof deleteMediaFromUrl === 'function') {
            const referenced = new Set(collectPmMediaUrls({ pages }));
            for (const s of (pmSetsLib?.getSets() || [])) {
              if (!s || String(s.id) === String(id)) continue;
              collectPmMediaUrls(s).forEach((u) => referenced.add(u));
            }
            for (const url of candidateUrls) {
              if (!referenced.has(url)) {
                deleteMediaFromUrl(url).catch((e) => console.warn('Cloud media delete failed', e));
              }
            }
          }
          if (isPmUuid(String(id))) {
            await db.from('tools_puzzlemaker').delete().eq('id', id).eq('user_id', user.id);
          }
        },
        saveWorkspace: async (ws) => {
          if (typeof saveProgress !== 'function') return;
          const cloudState = JSON.parse(JSON.stringify(ws || getPmWorkspaceSnapshot()));
          cloudState.pages = (Array.isArray(cloudState.pages) ? cloudState.pages : []).map((p) => ({
            ...p,
            cloudUrl: p.cloudUrl || null,
          }));
          await saveProgress('puzzle-maker', cloudState);
        },
      },
      onToast: (msg, type) => notify(msg, type),
    });
    return pmSetsLib;
  }

  function saveState() {
    if (!pmInitializing && pmSetsLib) {
      // Persist any auto-sample image if the user explicitly started editing it
      const sample = pages.find((p) => p.isAutoSample && p._dataUrl);
      if (sample) {
        sample.isAutoSample = false;
        const dataUrl = sample._dataUrl;
        delete sample._dataUrl;
        saveImageToDB(sample.id, dataUrl, pmSetsLib.getActiveId()).then((res) => {
          if (res.cloudUrl) sample.cloudUrl = res.cloudUrl;
        });
      }
      pmSetsLib.markDirty();
    }
  }

  async function loadState() {
    initPuzzleSetsLib();
    pmInitializing = true;
    const boot = pmSetsLib ? pmSetsLib.initLocal() : { workspace: null };
    if (boot && boot.workspace && Array.isArray(boot.workspace.pages) && boot.workspace.pages.length > 0) {
      await applyPmWorkspaceData(boot.workspace);
    } else if (boot && boot.workspace) {
      sheet = normalizeSheet(boot.workspace);
      S = normalizeStyle(boot.workspace.S);
      syncSheetInputsUI();
      updateControlsUI();
    }
    pmInitializing = false;
    pmSetsLib?.renderBar();
    if (pmSetsLib) {
      await pmSetsLib.runLegacyImport();
      await pmSetsLib.syncFromCloud();
    }
    // Load friendly starter scene if user still has no saved pages
    if (pages.length === 0) {
      await loadAutoSampleIfEmpty();
    }
  }

  // ── Dark Mode & Theme Sync ────────────────────────────────────────────────
  function updateDarkIcon() {
    const isDark = document.documentElement.classList.contains('dark');
    if (el.darkIcon) {
      el.darkIcon.setAttribute('data-lucide', isDark ? 'sun' : 'moon');
      refreshIconsIn(el.darkIcon);
    }
  }

  el.darkToggle?.addEventListener('click', () => {
    document.documentElement.classList.toggle('dark');
    const isDark = document.documentElement.classList.contains('dark');
    writeLocal('theme_puzzle-maker', isDark ? 'dark' : 'light');
    updateDarkIcon();
  });

  window.addEventListener('storage', (e) => {
    if (e.key === 'theme_hub' || e.key === 'theme_puzzle-maker') {
      setTimeout(updateDarkIcon, 50);
    }
  });

  // ── Stage Visibility Helpers ──────────────────────────────────────────────
  function showEmptyStage() {
    el.empty?.classList.remove('hidden');
    el.canvasWrap?.classList.add('hidden');
    el.canvasWrap?.classList.remove('flex');
    el.pagesSection?.classList.add('hidden');
    el.imgInfo?.classList.add('hidden');
    updateActionLabels();
    updateStatusBar();
  }

  function showCanvasStage() {
    el.empty?.classList.add('hidden');
    if (!playState.active) {
      el.canvasWrap?.classList.remove('hidden');
      el.canvasWrap?.classList.add('flex');
    }
    el.pagesSection?.classList.remove('hidden');
    updateActionLabels();
  }

  function updateSidebarCollapseUI() {
    el.body.classList.toggle('sidebar-collapsed', sidebarCollapsed);
    if (el.sidebarToggleIcon) {
      el.sidebarToggleIcon.setAttribute('data-lucide', sidebarCollapsed ? 'panel-left-open' : 'panel-left-close');
      refreshIconsIn(el.sidebarToggleIcon);
    }
  }

  el.sidebarToggleBtn?.addEventListener('click', () => {
    if (playState.active) {
      exitPlayMode();
      return;
    }
    sidebarCollapsed = !sidebarCollapsed;
    updateSidebarCollapseUI();
  });

  // ── Page & Upload Management ──────────────────────────────────────────────
  async function appendLoadedImage(im, name, dataUrlToPersist, opts = {}) {
    const {
      cloudUrl = null,
      deferRender = false,
      replaceAutoSample = false,
    } = opts;

    if (replaceAutoSample && pages.length === 1 && pages[0].isAutoSample) {
      pages = [];
      activePageIndex = -1;
    }

    const pageId = uid('img');
    const newPage = {
      id: pageId,
      im,
      name: name || 'Puzzle Page',
      seed: Math.random() * 9e5,
      S: { ...S },
      cloudUrl,
      isAutoSample: false,
    };
    pages.push(newPage);

    if (dataUrlToPersist) {
      const currentSetId = pmSetsLib ? pmSetsLib.getActiveId() : null;
      const result = await saveImageToDB(pageId, dataUrlToPersist, currentSetId);
      if (result.cloudUrl && !newPage.cloudUrl) newPage.cloudUrl = result.cloudUrl;
    }

    if (!deferRender) {
      showCanvasStage();
      selectPage(pages.length - 1);
    }
    return newPage;
  }

  async function handleFileList(fileList, replaceAutoSample = false) {
    const files = Array.from(fileList || []).filter((f) => f && f.type.startsWith('image/'));
    if (!files.length) return;
    let added = 0;
    const shouldReplaceFirst = replaceAutoSample && pages.length === 1 && pages[0].isAutoSample;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const rawUrl = await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = (e) => resolve(e.target.result);
          r.onerror = () => reject(r.error);
          r.readAsDataURL(file);
        });
        const im = await loadImageElement(rawUrl);
        const preferPng = file.type === 'image/png' || file.type === 'image/gif';
        const optimized = optimizeImageToDataUrl(im, preferPng);
        const finalIm = optimized === rawUrl ? im : await loadImageElement(optimized);
        await appendLoadedImage(finalIm, file.name, optimized, {
          deferRender: true,
          replaceAutoSample: shouldReplaceFirst && i === 0,
        });
        added++;
      } catch (_) {
        notify(`Could not load "${file.name}".`, 'error');
      }
    }

    if (added > 0) {
      showCanvasStage();
      selectPage(pages.length - 1);
      if (added > 1) notify(`Added ${added} puzzle pages!`, 'success');
    }
  }

  async function addRemoteOrDataPage(urlOrDataUrl, name, opts = {}) {
    try {
      const isHttp = /^https?:/i.test(urlOrDataUrl);
      const im = await loadImageElement(urlOrDataUrl, isHttp);
      let dataToSave = null;
      if (urlOrDataUrl.startsWith('data:')) {
        dataToSave = urlOrDataUrl;
      } else {
        try {
          dataToSave = optimizeImageToDataUrl(im, false);
        } catch (_) {
          dataToSave = null;
        }
      }
      await appendLoadedImage(im, name, dataToSave, {
        cloudUrl: isHttp ? null : opts.cloudUrl || null,
        deferRender: opts.deferRender || false,
        replaceAutoSample: opts.replaceAutoSample || false,
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  async function openMediaLibraryPicker() {
    if (!window.KlassKitMediaInput || typeof window.KlassKitMediaInput.pickFromLibrary !== 'function') {
      notify('Picture Library is not available right now.', 'warning');
      return;
    }
    try {
      const picked = await window.KlassKitMediaInput.pickFromLibrary({ title: 'Pick Puzzle Pictures', multiple: true });
      const refs = Array.isArray(picked) ? picked : (picked ? [picked] : []);
      if (!refs.length) return;
      let added = 0;
      const shouldReplaceFirst = pages.length === 1 && pages[0].isAutoSample;
      for (let i = 0; i < refs.length; i++) {
        const ref = refs[i];
        try {
          const resolvedUrl = await window.KlassKitMediaInput.resolveUrl(ref);
          const im = await loadImageElement(resolvedUrl, true);
          await appendLoadedImage(im, 'Library Picture', null, {
            cloudUrl: ref,
            deferRender: true,
            replaceAutoSample: shouldReplaceFirst && i === 0,
          });
          added++;
        } catch (_) {
          notify('Could not load one selected picture.', 'warning');
        }
      }
      if (added > 0) {
        showCanvasStage();
        selectPage(pages.length - 1);
        notify(`Added ${added} picture${added === 1 ? '' : 's'} from library.`, 'success');
      }
    } catch (err) {
      notify(err?.message || 'Could not open Picture Library.', 'error');
    }
  }

  // ── Text Card Renderer (for Bulk Import) ──────────────────────────────────
  function renderTextCardToDataUrl({ emoji = '', title = '', subtitle = '', idx = 0 }) {
    const W = 1200;
    const H = 900;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    const accents = ['#ff4785', '#ff7e33', '#00d063', '#1ea7fd'];
    const tints = ['#fff1f2', '#fff7ed', '#f0fdf4', '#f0f9ff'];
    const accent = accents[idx % accents.length];
    const tint = tints[idx % tints.length];

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = tint;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(42, 42, W - 84, H - 84, 42);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(42, 42, W - 84, 54, [42, 42, 0, 0]);
    ctx.fill();
    ctx.strokeRect(42, 42, W - 84, 54);

    const centerX = W / 2;
    let curY = emoji ? 290 : 380;

    if (emoji) {
      ctx.font = '180px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emoji, centerX, curY);
      curY += 170;
    }

    const maxWidth = W - 200;
    const drawWrapped = (textWords, fontSize, fontWeight, color, startY, lineHeight) => {
      ctx.font = `${fontWeight} ${fontSize}px Fredoka, Nunito, sans-serif`;
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lines = [];
      let line = '';
      for (const w of textWords) {
        const test = line ? `${line} ${w}` : w;
        if (ctx.measureText(test).width > maxWidth && line) {
          lines.push(line);
          line = w;
        } else {
          line = test;
        }
      }
      if (line) lines.push(line);
      lines.forEach((ln, i) => ctx.fillText(ln, centerX, startY + i * lineHeight));
      return startY + lines.length * lineHeight;
    };

    const titleText = title || 'PUZZLE CARD';
    const titleSize = titleText.length > 26 ? 64 : titleText.length > 14 ? 84 : 104;
    curY = drawWrapped(titleText.split(/\s+/).filter(Boolean), titleSize, '700', '#1e293b', curY, titleSize * 1.15);

    if (subtitle) {
      drawWrapped(subtitle.split(/\s+/).filter(Boolean), 40, '700', '#475569', curY + 34, 52);
    }

    const webp = c.toDataURL('image/webp', 0.9);
    return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/png');
  }

  // ── Bulk Import Modal ─────────────────────────────────────────────────────
  const puzzleBulkModal = window.KlassKitBulkImport ? window.KlassKitBulkImport.create({
    id: 'puzzle-bulk-import-overlay',
    title: 'Paste Puzzle Cards',
    subtitle: 'Create printable puzzle pages fast — copy the AI template or paste one item per line',
    accentColor: 'pink',
    unitLabel: 'puzzle page',
    unitLabelPlural: 'puzzle pages',
    confirmText: 'Create Puzzle Pages',
    guideItems: [
      { label: 'Emoji Vocab Card', syntax: '🦁 | LION | King of the savanna', color: 'pink', desc: 'Builds a bold poster card puzzle (Emoji | Title | Clue).' },
      { label: 'Text Card (1 or 2 Parts)', syntax: 'LION | King of the savanna\nThe quick brown fox jumps.', color: 'blue', desc: 'Turns a word pair or sentence into a puzzle page.' },
      { label: 'Picture Link', syntax: 'Space | https://example.com/img.png', color: 'green', desc: 'Paste direct image links (with optional name before |).' },
      { label: 'Optional Sheet Header', syntax: '@title: Weather Pack\n@subtitle: Cut and match each picture.', color: 'orange', desc: 'Updates the worksheet title and instructions automatically.' },
    ],
    tips: [
      '<strong>Printable Pages:</strong> Each line creates one full puzzle page ready to print and cut.',
      '<strong>Comments:</strong> Lines starting with <code>//</code> or <code>#</code> are ignored.',
    ],
    placeholder: '@title: Animals Pack\n🦁 | LION | King of the savanna\n🐘 | ELEPHANT | Biggest land animal\n🚀 | BLAST OFF! | Count down 3-2-1',
    template: `// ============================================================
//  KLASSKIT PUZZLE MAKER TEMPLATE
//  Creates printable classroom puzzle pages (1 page per line).
//  Lines starting with // or # are ignored comments.
// ============================================================
// Optional worksheet header:
// @title: Fruit Puzzle Pack
// @subtitle: Cut along the lines and put each picture back together.
//
// Supported Line Formats (one puzzle page per line):
// 1) Emoji | Title | Optional Clue   -> 🦁 | LION | King of the savanna
// 2) Title | Subtitle  (or plain text) -> APPLE | Crunchy red fruit
// 3) Title | Picture Link              -> Space | https://example.com/img.png

@title: Fruit Puzzle Pack
🍎 | APPLE | Crunchy red fruit
🍌 | BANANA | Yellow monkey snack
🍇 | GRAPES | Sweet purple bunch
🍓 | STRAWBERRY | Red berry with seeds`,
    sample: '@title: Weather Puzzles\n@subtitle: Cut out the pieces and build each weather scene.\n🌞 | SUNNY | Bright clear sky\n🌧️ | RAINY | Grab your umbrella\n❄️ | SNOWY | Cold winter flakes\n💨 | WINDY | Leaves blowing fast',
    options: [
      { id: 'append', label: 'Add to current puzzle pages', defaultChecked: true },
    ],
    onCopyTemplate: () => notify('Template copied — paste into any AI or editor!', 'success'),
    parse(rawText) {
      const rawLines = String(rawText || '').replace(/\r\n?/g, '\n').split('\n');
      const items = [];
      const warnings = [];
      let parsedTitle = null;
      let parsedSubtitle = null;
      const isImgUrl = (s) => /^(https?:\/\/|data:image\/)/i.test((s || '').trim());

      for (const line of rawLines) {
        const t = line.trim();
        if (!t || t.startsWith('#') || t.startsWith('//')) continue;

        const titleMatch = /^@?title\s*:\s*(.+)$/i.exec(t);
        if (titleMatch) {
          parsedTitle = titleMatch[1].trim();
          continue;
        }
        const subMatch = /^@?(?:subtitle|instructions)\s*:\s*(.+)$/i.exec(t);
        if (subMatch) {
          parsedSubtitle = subMatch[1].trim();
          continue;
        }

        const cleaned = isImgUrl(t) ? t : t.replace(/^(?:[-*•]|\d+[.)])\s+/, '').trim();
        if (!cleaned) continue;
        const parts = cleaned.split('|').map((p) => p.trim());

        if (isImgUrl(parts[0])) {
          items.push({ kind: 'url', url: parts[0], name: `Web Puzzle ${items.length + 1}` });
        } else if (parts.length >= 2 && isImgUrl(parts[1])) {
          items.push({ kind: 'url', url: parts[1], name: parts[0] || `Web Puzzle ${items.length + 1}` });
        } else if (parts.length >= 3) {
          items.push({
            kind: 'card',
            emoji: parts[0],
            title: parts[1] || parts[0],
            subtitle: parts.slice(2).join(' · '),
          });
        } else if (parts.length === 2) {
          const looksLikeEmoji = !/[\p{L}]/u.test(parts[0]) && (
            /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20E3]/u.test(parts[0]) ||
            (!/\p{N}/u.test(parts[0]) && parts[0].length <= 6)
          );
          items.push(looksLikeEmoji
            ? { kind: 'card', emoji: parts[0], title: parts[1] || parts[0], subtitle: '' }
            : { kind: 'card', emoji: '', title: parts[0], subtitle: parts[1] });
        } else {
          items.push({ kind: 'card', emoji: '', title: parts[0], subtitle: '' });
        }
      }

      if (items.length > 20) warnings.push(`${items.length} puzzle pages may take a moment to save on this device.`);
      return {
        items,
        warnings,
        meta: { title: parsedTitle, subtitle: parsedSubtitle },
        badges: items.map((it, i) => ({
          tag: `P${i + 1}`,
          label: it.kind === 'url' ? it.name : [it.emoji, it.title].filter(Boolean).join(' '),
          tone: it.kind === 'url' ? 'green' : 'pink',
        })),
      };
    },
    async onImport(result, opts) {
      const items = result.items || [];
      if (!items.length) return false;
      exitPlayMode();

      const replacing = !opts || !opts.append;
      const meta = result.meta || {};
      if (replacing) {
        pages.forEach((p) => { if (!p.isAutoSample) deleteImageFromDB(p.id); });
        pages = [];
        activePageIndex = -1;
        src = null;
        sheet.sheetTitle = meta.title !== null ? (meta.title || '') : '';
        sheet.sheetSubtitle = meta.subtitle !== null ? (meta.subtitle || '') : '';
        if (meta.title || meta.subtitle) sheet.showHeader = true;
      } else {
        if (meta.title) { sheet.sheetTitle = meta.title; sheet.showHeader = true; }
        if (meta.subtitle) { sheet.sheetSubtitle = meta.subtitle; sheet.showHeader = true; }
      }

      const replaceSampleOnFirst = !replacing && pages.length === 1 && pages[0].isAutoSample;
      let okCount = 0;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const url = it.kind === 'url' ? it.url : renderTextCardToDataUrl({ ...it, idx: i });
        const name = it.kind === 'url' ? it.name : `${it.title || 'Card'}.webp`;
        const ok = await addRemoteOrDataPage(url, name, {
          deferRender: true,
          replaceAutoSample: replaceSampleOnFirst && i === 0,
        });
        if (ok) okCount++;
      }

      syncSheetInputsUI();
      if (okCount === 0) {
        notify('Could not load any valid pictures or cards.', 'error');
        return false;
      }
      showCanvasStage();
      selectPage(pages.length - 1);
      notify(`Created ${okCount} puzzle page${okCount === 1 ? '' : 's'}!`, 'success');
      return true;
    },
  }) : null;

  // ── Page Selection, Duplication, Reorder, Delete ──────────────────────────
  function selectPage(index, opts = {}) {
    if (index < 0 || index >= pages.length) return;
    activePageIndex = index;
    const p = pages[index];
    S = p.S;
    src = p.im;
    seed = p.seed;

    if (el.imgInfo) {
      el.imgInfo.textContent = `${p.name}  (${src.width} × ${src.height})`;
      el.imgInfo.classList.remove('hidden');
    }

    updateControlsUI();
    renderPagesList();
    updateActionLabels();
    scheduleRedraw();
    if (!opts.skipSave) saveState();
    if (playState.active) startPlayMode();
  }

  function deletePage(index) {
    if (index < 0 || index >= pages.length) return;
    const target = pages[index];
    if (!target.isAutoSample) deleteImageFromDB(target.id);
    pages.splice(index, 1);

    if (pages.length === 0) {
      activePageIndex = -1;
      src = null;
      exitPlayMode();
      showEmptyStage();
      renderPagesList();
      saveState();
      return;
    }
    if (activePageIndex >= pages.length) activePageIndex = pages.length - 1;
    selectPage(activePageIndex);
  }

  async function duplicateCurrentPage() {
    if (activePageIndex < 0 || !pages[activePageIndex]) return;
    const orig = pages[activePageIndex];
    const dataUrl = orig._dataUrl || await loadImageFromDB(orig.id, orig.cloudUrl) || optimizeImageToDataUrl(orig.im, false);
    const copyId = uid('img');
    const copy = {
      id: copyId,
      im: orig.im,
      name: `${orig.name} (Copy)`,
      seed: Math.random() * 9e5,
      S: { ...orig.S },
      cloudUrl: orig.cloudUrl || null,
      isAutoSample: false,
      _dataUrl: orig._dataUrl || undefined,
    };
    if (!orig.isAutoSample && dataUrl) {
      await saveImageToDB(copyId, dataUrl, pmSetsLib?.getActiveId() || null);
    }
    pages.splice(activePageIndex + 1, 0, copy);
    selectPage(activePageIndex + 1);
    notify('Duplicated page.', 'success');
  }

  function moveActivePage(delta) {
    const nextIdx = activePageIndex + delta;
    if (activePageIndex < 0 || nextIdx < 0 || nextIdx >= pages.length) return;
    const [item] = pages.splice(activePageIndex, 1);
    pages.splice(nextIdx, 0, item);
    selectPage(nextIdx);
  }

  function applyStyleToAllPages() {
    if (pages.length <= 1) return;
    const snapshot = { ...S };
    for (let i = 0; i < pages.length; i++) {
      pages[i].S = { ...snapshot };
    }
    S = pages[activePageIndex].S;
    saveState();
    notify(`Applied settings to all ${pages.length} pages.`, 'success');
  }

  async function clearAllPages() {
    if (!pages.length) return;
    const ok = await askConfirm(
      'Clear All Pages?',
      `Remove all ${pages.length} puzzle page${pages.length === 1 ? '' : 's'} from this workspace?`,
      { variant: 'danger', confirmText: 'Clear Pages', cancelText: 'Keep' }
    );
    if (!ok) return;
    pages.forEach((p) => { if (!p.isAutoSample) deleteImageFromDB(p.id); });
    resetToBlankWorkspace(false);
    notify('Cleared all puzzle pages.', 'info');
  }

  async function handleNewSet() {
    const hasRealPages = pages.some((p) => !p.isAutoSample);
    if (hasRealPages) {
      const ok = await askConfirm(
        'Start a New Set?',
        'This starts a blank puzzle set and clears the current title and instructions.',
        { variant: 'primary', confirmText: 'New Set', cancelText: 'Cancel' }
      );
      if (!ok) return;
    }
    if (pmSetsLib && typeof pmSetsLib.detachActiveSet === 'function') {
      pmSetsLib.detachActiveSet();
    }
    resetToBlankWorkspace(false);
    notify('Ready for a new puzzle set!', 'info');
  }

  function renderPagesList() {
    if (!el.pagesList) return;
    if (el.pageCountLbl) el.pageCountLbl.textContent = String(pages.length);

    const frag = document.createDocumentFragment();
    for (let i = 0; i < pages.length; i++) {
      const isActive = i === activePageIndex;
      const pill = document.createElement('div');
      pill.className = `page-pill${isActive ? ' active' : ''}`;
      pill.dataset.pageIndex = String(i);
      pill.setAttribute('role', 'button');
      pill.setAttribute('tabindex', '0');
      pill.setAttribute('title', pages[i].name || `Page ${i + 1}`);

      const title = document.createElement('span');
      title.textContent = `P${i + 1}`;
      pill.appendChild(title);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'delete-page-btn';
      delBtn.dataset.deleteIndex = String(i);
      delBtn.setAttribute('aria-label', `Remove page ${i + 1}`);
      delBtn.innerHTML = '<i data-lucide="x" class="w-3 h-3"></i>';
      pill.appendChild(delBtn);

      frag.appendChild(pill);
    }

    el.pagesList.replaceChildren(frag);
    refreshIconsIn(el.pagesList);

    if (el.moveLeftBtn) el.moveLeftBtn.disabled = activePageIndex <= 0;
    if (el.moveRightBtn) el.moveRightBtn.disabled = activePageIndex < 0 || activePageIndex >= pages.length - 1;
    if (el.applyAllBtn) el.applyAllBtn.disabled = pages.length <= 1;
  }

  // Single delegated listener for page switching & deleting
  el.pagesList?.addEventListener('click', (e) => {
    const delBtn = e.target.closest('.delete-page-btn');
    if (delBtn) {
      e.stopPropagation();
      deletePage(Number(delBtn.dataset.deleteIndex));
      return;
    }
    const pill = e.target.closest('.page-pill');
    if (pill) selectPage(Number(pill.dataset.pageIndex));
  });

  el.pagesList?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const pill = e.target.closest('.page-pill');
    if (!pill || e.target.closest('.delete-page-btn')) return;
    e.preventDefault();
    selectPage(Number(pill.dataset.pageIndex));
  });

  // ── UI Synchronization ────────────────────────────────────────────────────
  function syncSheetInputsUI() {
    if (el.sheetTitle) el.sheetTitle.value = sheet.sheetTitle;
    if (el.sheetSubtitle) el.sheetSubtitle.value = sheet.sheetSubtitle;
    if (el.showHeaderToggle) el.showHeaderToggle.checked = sheet.showHeader;
    if (el.showNameDateToggle) el.showNameDateToggle.checked = sheet.showNameDate;
    if (el.showFooterToggle) el.showFooterToggle.checked = sheet.showFooter;
    if (el.showAnswerKeyToggle) el.showAnswerKeyToggle.checked = sheet.showAnswerKey;
    if (el.fontSizeLbl) el.fontSizeLbl.textContent = HEADER_SIZE_LABELS[sheet.headerSize] || 'Medium';

    headerSizeBtns.forEach((b) => {
      b.classList.toggle('active', b.dataset.headerSize === sheet.headerSize);
    });
    orientBtns.forEach((b) => {
      const isAct = b.dataset.orient === sheet.printOrientation;
      b.classList.toggle('active', isAct);
      b.setAttribute('aria-pressed', String(isAct));
    });
    syncPreviewChrome();
  }

  function syncPreviewChrome() {
    const showChrome = sheet.showHeader || sheet.showFooter || S.layout !== 'overlay';
    if (el.sheetFrame) {
      el.sheetFrame.dataset.orient = sheet.printOrientation;
      el.sheetFrame.dataset.headerSize = sheet.headerSize;
      el.sheetFrame.classList.toggle('is-sheet', showChrome);
    }
    if (el.previewHeader) {
      el.previewHeader.classList.toggle('hidden', !sheet.showHeader);
    }
    if (el.previewTitle) el.previewTitle.textContent = effectiveTitle();
    if (el.previewSubtitle) el.previewSubtitle.textContent = effectiveSubtitle();
    if (el.previewBadge) el.previewBadge.textContent = `${S.rows * S.cols} Pieces · ${S.rows}×${S.cols}`;
    if (el.previewMeta) el.previewMeta.classList.toggle('hidden', !sheet.showNameDate);
    if (el.previewFooter) el.previewFooter.classList.toggle('hidden', !sheet.showFooter);
    if (el.previewFooterNote) {
      const pageNum = pages.length > 0 ? activePageIndex + 1 : 0;
      el.previewFooterNote.textContent = `Page ${pageNum} of ${pages.length} · Cut along the lines`;
    }
    updateStatusBar();
  }

  function updateStatusBar() {
    const orientTxt = sheet.printOrientation === 'landscape' ? 'Landscape' : 'Portrait';
    const layoutTxt = LAYOUT_LABELS[S.layout] || 'Overlay';
    if (el.layoutStatusLbl) el.layoutStatusLbl.textContent = `${orientTxt} · ${layoutTxt}`;
    if (!src && el.sizeLbl) {
      el.sizeLbl.textContent = 'No picture loaded';
    }
  }

  function updateActionLabels() {
    const total = pages.length;
    if (el.printBtnLabel) {
      el.printBtnLabel.textContent = total > 1 ? `Print (${total})` : 'Print';
    }
    if (el.tryPuzzleBtn) {
      el.tryPuzzleBtn.disabled = !src;
      el.tryPuzzleBtn.classList.toggle('opacity-50', !src);
      el.tryPuzzleBtn.classList.toggle('cursor-not-allowed', !src);
    }
  }

  function updateControlsUI() {
    const pieceTotal = S.rows * S.cols;
    if (el.rowsR) el.rowsR.value = S.rows;
    if (el.rowsLbl) el.rowsLbl.textContent = S.rows;
    if (el.colsR) el.colsR.value = S.cols;
    if (el.colsLbl) el.colsLbl.textContent = S.cols;
    if (el.gridSummaryLbl) el.gridSummaryLbl.textContent = `${S.rows}×${S.cols} = ${pieceTotal}`;
    if (el.pieceCountBadge) el.pieceCountBadge.textContent = `${pieceTotal} pcs`;

    if (el.gapR) el.gapR.value = S.gap;
    if (el.gapLbl) el.gapLbl.textContent = `${S.gap}px`;
    if (el.gapRow) el.gapRow.classList.toggle('hidden', S.layout === 'overlay');

    if (el.widthR) el.widthR.value = S.width;
    if (el.widthLbl) el.widthLbl.textContent = `${S.width}px`;
    if (el.opacR) el.opacR.value = Math.round(S.opacity * 100);
    if (el.opacLbl) el.opacLbl.textContent = `${Math.round(S.opacity * 100)}%`;
    if (el.depthR) el.depthR.value = Math.round(S.depth * 100);
    if (el.depthLbl) el.depthLbl.textContent = `${Math.round(S.depth * 100)}%`;
    if (el.freqR) el.freqR.value = S.freq;
    if (el.freqLbl) el.freqLbl.textContent = S.freq;

    if (el.haloToggle) el.haloToggle.checked = S.halo;
    if (el.borderToggle) el.borderToggle.checked = S.outerBorder;
    if (el.freqRow) el.freqRow.style.display = (S.style === 'wavy' || S.style === 'bumpy') ? '' : 'none';

    styleBtns.forEach((b) => b.classList.toggle('active', b.dataset.style === S.style));
    gridQuickBtns.forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.rows) === S.rows && Number(b.dataset.cols) === S.cols);
    });
    layoutBtns.forEach((b) => b.classList.toggle('active', b.dataset.layout === S.layout));
    dashBtns.forEach((b) => b.classList.toggle('active', b.dataset.dash === S.dash));
    labelModeBtns.forEach((b) => b.classList.toggle('active', b.dataset.labels === S.labels));
    fitBtns.forEach((b) => b.classList.toggle('active', b.dataset.fit === S.fit));

    let matchedSwatch = false;
    swatchBtns.forEach((sw) => {
      const hit = sw.dataset.color.toLowerCase() === S.color.toLowerCase();
      if (hit) matchedSwatch = true;
      sw.classList.toggle('sel', hit);
    });
    if (el.colorPick) {
      el.colorPick.value = S.color;
      el.colorPick.classList.toggle('sel', !matchedSwatch);
    }

    syncPreviewChrome();
  }

  // ── Deterministic RNG & Derangement Shuffle ───────────────────────────────
  function rngWithSeed(s, pSeed) {
    const x = Math.sin(s + pSeed) * 1e5;
    return x - Math.floor(x);
  }

  function buildDerangement(n, pSeed) {
    const arr = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rngWithSeed(i * 97 + 13, pSeed) * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    if (n > 1) {
      for (let i = 0; i < n; i++) {
        if (arr[i] === i) {
          const swapIdx = (i + 1) % n;
          const tmp = arr[i];
          arr[i] = arr[swapIdx];
          arr[swapIdx] = tmp;
        }
      }
    }
    return arr;
  }

  // ── Exact Closed-Path Cut Geometry Engine ─────────────────────────────────
  function buildEdgeOps(x0, y0, x1, y1, hz, cW, cH, style, dir, depth, freq) {
    const ops = [];
    if (style === 'straight') {
      ops.push({ cmd: 'L', x: x1, y: y1 });
      return ops;
    }

    const span = hz ? Math.abs(x1 - x0) : Math.abs(y1 - y0);
    if (style === 'jigsaw') {
      // Classic rounded neck-and-bulb jigsaw tab (3 smooth cubic Beziers)
      const h = (hz ? cH : cW) * 0.25 * depth * dir;
      const w = span * 0.14;
      const neck = span * 0.085;
      const bulb = span * 0.155;
      const mid = hz ? (x0 + x1) / 2 : (y0 + y1) / 2;
      if (hz) {
        ops.push({ cmd: 'L', x: mid - w, y: y0 });
        ops.push({ cmd: 'C', c1x: mid - neck * 0.6, c1y: y0, c2x: mid - neck * 0.55, c2y: y0 - h * 0.42, x: mid - neck, y: y0 - h * 0.58 });
        ops.push({ cmd: 'C', c1x: mid - bulb * 1.15, c1y: y0 - h * 0.85, c2x: mid - bulb * 0.85, c2y: y0 - h * 1.48, x: mid, y: y0 - h * 1.48 });
        ops.push({ cmd: 'C', c1x: mid + bulb * 0.85, c1y: y0 - h * 1.48, c2x: mid + bulb * 1.15, c2y: y0 - h * 0.85, x: mid + neck, y: y0 - h * 0.58 });
        ops.push({ cmd: 'C', c1x: mid + neck * 0.55, c1y: y0 - h * 0.42, c2x: mid + neck * 0.6, c2y: y0, x: mid + w, y: y0 });
        ops.push({ cmd: 'L', x: x1, y: y1 });
      } else {
        ops.push({ cmd: 'L', x: x0, y: mid - w });
        ops.push({ cmd: 'C', c1x: x0, c1y: mid - neck * 0.6, c2x: x0 - h * 0.42, c2y: mid - neck * 0.55, x: x0 - h * 0.58, y: mid - neck });
        ops.push({ cmd: 'C', c1x: x0 - h * 0.85, c1y: mid - bulb * 1.15, c2x: x0 - h * 1.48, c2y: mid - bulb * 0.85, x: x0 - h * 1.48, y: mid });
        ops.push({ cmd: 'C', c1x: x0 - h * 1.48, c1y: mid + bulb * 0.85, c2x: x0 - h * 0.85, c2y: mid + bulb * 1.15, x: x0 - h * 0.58, y: mid + neck });
        ops.push({ cmd: 'C', c1x: x0 - h * 0.42, c1y: mid + neck * 0.55, c2x: x0, c2y: mid + neck * 0.6, x: x0, y: mid + w });
        ops.push({ cmd: 'L', x: x1, y: y1 });
      }
      return ops;
    }

    if (style === 'jagged') {
      const amp = (hz ? cH : cW) * 0.14 * depth;
      const steps = 10;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const off = i === steps ? 0 : (i % 2 === 0 ? 1 : -1) * amp;
        ops.push({
          cmd: 'L',
          x: hz ? x0 + (x1 - x0) * t : x0 + off,
          y: hz ? y0 + off : y0 + (y1 - y0) * t,
        });
      }
      return ops;
    }

    if (style === 'wavy') {
      const amp = (hz ? cH : cW) * 0.12 * depth;
      const steps = Math.max(20, Math.min(48, Math.round(span / 4)));
      const k = Math.PI * 2 * freq;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const wave = i === steps ? 0 : Math.sin(t * k) * amp;
        ops.push({
          cmd: 'L',
          x: hz ? x0 + (x1 - x0) * t : x0 + wave,
          y: hz ? y0 + wave : y0 + (y1 - y0) * t,
        });
      }
      return ops;
    }

    if (style === 'curved') {
      const off = (hz ? cH : cW) * 0.34 * depth * dir;
      if (hz) {
        ops.push({ cmd: 'C', c1x: x0 + (x1 - x0) * 0.33, c1y: y0 + off, c2x: x0 + (x1 - x0) * 0.66, c2y: y0 - off, x: x1, y: y1 });
      } else {
        ops.push({ cmd: 'C', c1x: x0 + off, c1y: y0 + (y1 - y0) * 0.33, c2x: x0 - off, c2y: y0 + (y1 - y0) * 0.66, x: x1, y: y1 });
      }
      return ops;
    }

    // bumpy
    const amp = (hz ? cH : cW) * 0.13 * depth;
    const steps = freq * 2;
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const mid = (t0 + t1) / 2;
      const sign = i % 2 === 0 ? -1 : 1;
      if (hz) {
        ops.push({ cmd: 'Q', cx: x0 + (x1 - x0) * mid, cy: y0 + sign * amp * 1.5, x: x0 + (x1 - x0) * t1, y: y0 });
      } else {
        ops.push({ cmd: 'Q', cx: x0 + sign * amp * 1.5, cy: y0 + (y1 - y0) * mid, x: x0, y: y0 + (y1 - y0) * t1 });
      }
    }
    return ops;
  }

  function traceOpsForward(ctx, ops) {
    for (let i = 0; i < ops.length; i++) {
      const op = ops[i];
      if (op.cmd === 'L') ctx.lineTo(op.x, op.y);
      else if (op.cmd === 'C') ctx.bezierCurveTo(op.c1x, op.c1y, op.c2x, op.c2y, op.x, op.y);
      else ctx.quadraticCurveTo(op.cx, op.cy, op.x, op.y);
    }
  }

  function traceOpsReverse(ctx, ops, startX, startY) {
    for (let i = ops.length - 1; i >= 0; i--) {
      const op = ops[i];
      const endX = i === 0 ? startX : ops[i - 1].x;
      const endY = i === 0 ? startY : ops[i - 1].y;
      if (op.cmd === 'L') ctx.lineTo(endX, endY);
      else if (op.cmd === 'C') ctx.bezierCurveTo(op.c2x, op.c2y, op.c1x, op.c1y, endX, endY);
      else ctx.quadraticCurveTo(op.cx, op.cy, endX, endY);
    }
  }

  function buildEdgeTable(rows, cols, cW, cH, settings, pSeed) {
    const { style, depth, freq } = settings;
    const hEdges = Array.from({ length: rows + 1 }, () => new Array(cols));
    const vEdges = Array.from({ length: rows }, () => new Array(cols + 1));

    for (let r = 1; r < rows; r++) {
      const y = r * cH;
      for (let c = 0; c < cols; c++) {
        const dir = rngWithSeed(r * 1000 + c, pSeed) > 0.5 ? 1 : -1;
        hEdges[r][c] = buildEdgeOps(c * cW, y, (c + 1) * cW, y, true, cW, cH, style, dir, depth, freq);
      }
    }
    for (let c = 1; c < cols; c++) {
      const x = c * cW;
      for (let r = 0; r < rows; r++) {
        const dir = rngWithSeed(c * 1000 + r + 50000, pSeed) > 0.5 ? 1 : -1;
        vEdges[r][c] = buildEdgeOps(x, r * cH, x, (r + 1) * cH, false, cW, cH, style, dir, depth, freq);
      }
    }
    return { hEdges, vEdges };
  }

  function tracePiecePath(ctx, r, c, rows, cols, cW, cH, edges, offsetX = 0, offsetY = 0) {
    const x0 = c * cW;
    const y0 = r * cH;
    const x1 = x0 + cW;
    const y1 = y0 + cH;
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    // Top
    if (r === 0) ctx.lineTo(x1, y0);
    else traceOpsForward(ctx, edges.hEdges[r][c]);
    // Right
    if (c === cols - 1) ctx.lineTo(x1, y1);
    else traceOpsForward(ctx, edges.vEdges[r][c + 1]);
    // Bottom (reversed)
    if (r === rows - 1) ctx.lineTo(x0, y1);
    else traceOpsReverse(ctx, edges.hEdges[r + 1][c], x0, y1);
    // Left (reversed)
    if (c === 0) ctx.lineTo(x0, y0);
    else traceOpsReverse(ctx, edges.vEdges[r][c], x0, y0);
    ctx.closePath();
    ctx.restore();
  }

  function computeTabMargin(cW, cH, settings) {
    if (settings.style === 'straight') return 0;
    const maxDim = Math.max(cW, cH);
    if (settings.style === 'jigsaw') return maxDim * 0.25 * 1.56 * settings.depth;
    if (settings.style === 'curved') return maxDim * 0.34 * 0.9 * settings.depth;
    if (settings.style === 'bumpy') return maxDim * 0.13 * 1.6 * settings.depth;
    if (settings.style === 'jagged') return maxDim * 0.14 * settings.depth;
    return maxDim * 0.12 * settings.depth;
  }

  function isLightColor(hex) {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec((hex || '').trim());
    if (!m) return true;
    const r = parseInt(m[1], 16);
    const g = parseInt(m[2], 16);
    const b = parseInt(m[3], 16);
    return (r * 0.299 + g * 0.587 + b * 0.114) > 155;
  }

  function formatPieceLabel(r, c, cols, mode) {
    if (mode === 'num') return String(r * cols + c + 1);
    if (mode === 'grid') return `${String.fromCharCode(65 + (r % 26))}${c + 1}`;
    return '';
  }

  function drawPieceLabel(ctx, text, cx, cy, cellSize, scale = 1) {
    if (!text) return;
    const fs = Math.max(11, Math.min(34, Math.round(cellSize * 0.19 * scale)));
    ctx.save();
    ctx.font = `700 ${fs}px Fredoka, Nunito, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const padX = fs * 0.48;
    const boxW = Math.max(fs * 1.35, ctx.measureText(text).width + padX * 2);
    const boxH = fs * 1.28;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.strokeStyle = 'rgba(15,23,42,0.85)';
    ctx.lineWidth = Math.max(1.5, fs * 0.08);
    ctx.beginPath();
    ctx.roundRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, boxH / 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillText(text, cx, cy + 1);
    ctx.restore();
  }

  function drawFittedImage(ctx, im, W, H, fit = 'contain') {
    if (fit === 'cover') {
      const s = Math.max(W / im.width, H / im.height);
      const dw = im.width * s;
      const dh = im.height * s;
      ctx.drawImage(im, (W - dw) / 2, (H - dh) / 2, dw, dh);
      return;
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    const s = Math.min(W / im.width, H / im.height);
    const dw = im.width * s;
    const dh = im.height * s;
    ctx.drawImage(im, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }

  // Batched Overlay renderer (2 draw calls total regardless of grid size!)
  function drawOverlayPuzzle(ctx, W, H, im, settings, pSeed, labelScale = 1) {
    const { rows, cols, color, width, opacity, dash, halo, outerBorder, labels, fit } = settings;
    const cW = W / cols;
    const cH = H / rows;
    const edges = buildEdgeTable(rows, cols, cW, cH, settings, pSeed);

    drawFittedImage(ctx, im, W, H, fit);

    ctx.save();
    ctx.beginPath();
    for (let r = 1; r < rows; r++) {
      const y = r * cH;
      for (let c = 0; c < cols; c++) {
        ctx.moveTo(c * cW, y);
        traceOpsForward(ctx, edges.hEdges[r][c]);
      }
    }
    for (let c = 1; c < cols; c++) {
      const x = c * cW;
      for (let r = 0; r < rows; r++) {
        ctx.moveTo(x, r * cH);
        traceOpsForward(ctx, edges.vEdges[r][c]);
      }
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (dash === 'dashed') ctx.setLineDash([Math.max(8, width * 3), Math.max(6, width * 2.2)]);

    if (halo) {
      ctx.strokeStyle = isLightColor(color) ? 'rgba(15,23,42,0.72)' : 'rgba(255,255,255,0.82)';
      ctx.lineWidth = width + Math.max(2, width * 0.65);
      ctx.globalAlpha = opacity * 0.85;
      ctx.stroke();
    }

    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.globalAlpha = opacity;
    ctx.stroke();
    ctx.restore();

    if (outerBorder) {
      ctx.save();
      ctx.strokeStyle = halo && isLightColor(color) ? '#0f172a' : (isLightColor(color) ? '#0f172a' : color);
      ctx.lineWidth = Math.max(3, width * 1.2);
      ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, W - ctx.lineWidth, H - ctx.lineWidth);
      ctx.restore();
    }

    if (labels !== 'none') {
      const minCell = Math.min(cW, cH);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          drawPieceLabel(ctx, formatPieceLabel(r, c, cols, labels), (c + 0.5) * cW, (r + 0.5) * cH, minCell, labelScale);
        }
      }
    }
  }

  // Separated (Cut-Out) & Scrambled Sheet renderer using exact piece clipping
  function drawSplitPuzzle(ctx, W, H, im, settings, pSeed, scrambled = false, labelScale = 1) {
    const { rows, cols, color, width, opacity, dash, halo, gap, labels, fit } = settings;

    // Render base fitted picture onto offscreen source canvas once
    const baseCanvas = document.createElement('canvas');
    baseCanvas.width = W;
    baseCanvas.height = H;
    const baseCtx = baseCanvas.getContext('2d');
    drawFittedImage(baseCtx, im, W, H, fit);

    const cW = W / cols;
    const cH = H / rows;
    const edges = buildEdgeTable(rows, cols, cW, cH, settings, pSeed);
    const margin = computeTabMargin(cW, cH, settings);
    const pad = Math.round(gap);

    // Compute piece slot scale so all separated pieces + tabs stay inside W x H
    const totalPadX = pad * (cols + 1);
    const totalPadY = pad * (rows + 1);
    const innerW = Math.max(40, W - totalPadX);
    const innerH = Math.max(40, H - totalPadY);
    const slotW = innerW / cols;
    const slotH = innerH / rows;
    const pieceScale = Math.min(slotW / (cW + margin * 2), slotH / (cH + margin * 2));

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    const count = rows * cols;
    const slotOrder = scrambled ? buildDerangement(count, pSeed + 31337) : Array.from({ length: count }, (_, i) => i);
    const strokeCol = isLightColor(color) && !halo ? '#0f172a' : (isLightColor(color) ? '#0f172a' : color);
    const minSlot = Math.min(cW * pieceScale, cH * pieceScale);

    for (let srcIdx = 0; srcIdx < count; srcIdx++) {
      const sr = Math.floor(srcIdx / cols);
      const sc = srcIdx % cols;
      const dstIdx = slotOrder[srcIdx];
      const dr = Math.floor(dstIdx / cols);
      const dc = dstIdx % cols;

      const slotCx = pad + dc * (slotW + pad) + slotW / 2;
      const slotCy = pad + dr * (slotH + pad) + slotH / 2;
      const pieceCx = (sc + 0.5) * cW;
      const pieceCy = (sr + 0.5) * cH;

      ctx.save();
      ctx.translate(slotCx, slotCy);
      ctx.scale(pieceScale, pieceScale);
      ctx.translate(-pieceCx, -pieceCy);

      tracePiecePath(ctx, sr, sc, rows, cols, cW, cH, edges);
      ctx.save();
      ctx.clip();
      ctx.drawImage(baseCanvas, 0, 0);
      ctx.restore();

      if (dash === 'dashed') ctx.setLineDash([Math.max(8, width * 2.5), Math.max(6, width * 2)]);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = halo ? '#0f172a' : strokeCol;
      ctx.lineWidth = Math.max(2, width / Math.max(pieceScale, 0.35));
      ctx.globalAlpha = opacity;
      ctx.stroke();
      ctx.restore();

      if (labels !== 'none') {
        const lbl = scrambled ? String(dstIdx + 1) : formatPieceLabel(sr, sc, cols, labels);
        drawPieceLabel(ctx, lbl, slotCx, slotCy, minSlot, labelScale);
      }
    }
  }

  function renderPuzzleToCanvas(canvas, im, settings, pSeed, maxDim, labelScale = 1) {
    const srcW = im.width || 1200;
    const srcH = im.height || 900;
    const scale = Math.min(1, maxDim / Math.max(srcW, srcH, 1));
    const W = Math.max(1, Math.round(srcW * scale));
    const H = Math.max(1, Math.round(srcH * scale));
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    if (settings.layout === 'separated') {
      drawSplitPuzzle(ctx, W, H, im, settings, pSeed, false, labelScale);
    } else if (settings.layout === 'scrambled') {
      drawSplitPuzzle(ctx, W, H, im, settings, pSeed, true, labelScale);
    } else {
      drawOverlayPuzzle(ctx, W, H, im, settings, pSeed, labelScale);
    }
    return { W, H };
  }

  // ── rAF-Batched Preview Redraw ────────────────────────────────────────────
  function scheduleRedraw() {
    if (!src || playState.active) return;
    if (redrawRaf) return;
    redrawRaf = requestAnimationFrame(() => {
      redrawRaf = 0;
      redrawNow();
    });
  }

  function redrawNow() {
    if (!src || !el.canvas || !mainCtx) return;
    const headerScale = HEADER_SCALE_MAP[sheet.headerSize] || 1;
    const srcW = src.width || 1200;
    const srcH = src.height || 900;
    const scale = Math.min(1, MAX_PREVIEW_DIM / Math.max(srcW, srcH, 1));
    const W = Math.max(1, Math.round(srcW * scale));
    const H = Math.max(1, Math.round(srcH * scale));

    if (W !== lastPreviewW || H !== lastPreviewH) {
      el.canvas.width = W;
      el.canvas.height = H;
      lastPreviewW = W;
      lastPreviewH = H;
    }

    mainCtx.clearRect(0, 0, W, H);
    if (S.layout === 'separated') {
      drawSplitPuzzle(mainCtx, W, H, src, S, seed, false, headerScale);
    } else if (S.layout === 'scrambled') {
      drawSplitPuzzle(mainCtx, W, H, src, S, seed, true, headerScale);
    } else {
      drawOverlayPuzzle(mainCtx, W, H, src, S, seed, headerScale);
    }

    if (el.sizeLbl) {
      el.sizeLbl.textContent = `${W} × ${H} px · ${S.rows * S.cols} pcs`;
    }

    // Answer key thumbnail (meaningful for Scrambled sheets)
    if (el.answerKeyThumb) {
      const showKey = sheet.showAnswerKey && S.layout === 'scrambled';
      el.answerKeyThumb.classList.toggle('hidden', !showKey);
      if (showKey && src.src && src.src !== lastAnswerKeySrc) {
        lastAnswerKeySrc = src.src;
        el.answerKeyThumb.src = src.src;
      }
    }
  }

  // ── Print Engine ──────────────────────────────────────────────────────────
  function printAllPages() {
    if (!pages.length) {
      notify('Add a picture first before printing.', 'warning');
      return;
    }
    let printArea = $('printArea');
    if (!printArea) {
      printArea = document.createElement('div');
      printArea.id = 'printArea';
      printArea.className = 'hidden';
      document.body.appendChild(printArea);
    }

    const frag = document.createDocumentFragment();
    const headerScale = HEADER_SCALE_MAP[sheet.headerSize] || 1;
    const hasChrome = sheet.showHeader || sheet.showFooter;

    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      const tempCanvas = document.createElement('canvas');
      renderPuzzleToCanvas(tempCanvas, p.im, p.S, p.seed, MAX_PRINT_DIM, headerScale);

      const pageDiv = document.createElement('div');
      pageDiv.className = `print-page${hasChrome ? ' has-chrome' : ' is-full-bleed'}`;
      pageDiv.dataset.headerSize = sheet.headerSize;

      if (sheet.showHeader) {
        const hdr = document.createElement('header');
        hdr.className = 'kk-print-header';

        const titleWrap = document.createElement('div');
        titleWrap.className = 'kk-print-title';
        const h1 = document.createElement('h1');
        h1.textContent = effectiveTitle();
        const sub = document.createElement('p');
        sub.textContent = effectiveSubtitle();
        const badge = document.createElement('span');
        badge.className = 'kk-print-badge kk-badge-pink';
        badge.textContent = `${p.S.rows * p.S.cols} Pieces · ${p.S.rows}×${p.S.cols}`;
        titleWrap.append(h1, sub, badge);
        hdr.appendChild(titleWrap);

        if (sheet.showNameDate) {
          const meta = document.createElement('div');
          meta.className = 'kk-print-meta';
          meta.innerHTML = '<div class="kk-meta-line"><span>Name:</span><span class="kk-line"></span></div><div class="kk-meta-line"><span>Date:</span><span class="kk-line"></span></div>';
          hdr.appendChild(meta);
        }
        pageDiv.appendChild(hdr);
      }

      const body = document.createElement('div');
      body.className = 'print-body';
      const img = document.createElement('img');
      img.src = tempCanvas.toDataURL('image/png');
      img.className = `print-img${p.S.outerBorder && !hasChrome ? ' with-border' : ''}`;
      img.alt = p.name || `Puzzle page ${i + 1}`;
      body.appendChild(img);

      if (sheet.showAnswerKey && p.S.layout === 'scrambled' && p.im.src) {
        const keyImg = document.createElement('img');
        keyImg.src = p.im.src;
        keyImg.className = 'print-answer-key';
        keyImg.alt = 'Answer key';
        body.appendChild(keyImg);
      }
      pageDiv.appendChild(body);

      if (sheet.showFooter) {
        const ftr = document.createElement('footer');
        ftr.className = 'kk-print-brand-footer';
        const note = document.createElement('span');
        note.className = 'kk-print-footer-note';
        note.textContent = `Page ${i + 1} of ${pages.length} · Cut along the lines`;
        const mark = document.createElement('span');
        mark.className = 'kk-print-brand-mark';
        mark.innerHTML = 'Made with <strong>KlassKit</strong>';
        ftr.append(note, mark);
        pageDiv.appendChild(ftr);
      }

      frag.appendChild(pageDiv);
    }

    printArea.replaceChildren(frag);

    let pageStyle = $('printPageStyle');
    if (pageStyle) pageStyle.remove();
    pageStyle = document.createElement('style');
    pageStyle.id = 'printPageStyle';
    pageStyle.textContent = `@media print { @page { size: A4 ${sheet.printOrientation}; margin: 0; } }`;
    document.head.appendChild(pageStyle);

    const imgs = Array.from(printArea.querySelectorAll('img'));
    const decodeWithTimeout = (img) => {
      if (!img.decode) return Promise.resolve();
      return Promise.race([
        img.decode(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 5000)),
      ]);
    };

    Promise.all(imgs.map(decodeWithTimeout))
      .catch(() => {})
      .then(() => window.print());

    window.addEventListener('afterprint', () => {
      pageStyle?.remove();
    }, { once: true });
  }

  // ── Interactive Classroom Warm-Up ("Try Puzzle") ──────────────────────────
  const playState = {
    active: false,
    muted: readLocal(PM_MUTE_KEY, '0') === '1',
    rows: 4,
    cols: 4,
    W: 0,
    H: 0,
    cW: 0,
    cH: 0,
    margin: 0,
    sprites: [],
    slots: [], // slots[slotIdx] = pieceIdx
    selectedSlot: -1,
    dragging: null, // { slotIdx, x, y, startX, startY, moved }
    moves: 0,
    elapsedSec: 0,
    timerId: 0,
    solved: false,
    audioCtx: null,
    flashSlot: -1,
    flashUntil: 0,
    hintVisible: false,
  };

  function getAudioCtx() {
    if (playState.muted) return null;
    if (!playState.audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) playState.audioCtx = new AC();
    }
    if (playState.audioCtx && playState.audioCtx.state === 'suspended') {
      playState.audioCtx.resume().catch(() => {});
    }
    return playState.audioCtx;
  }

  function playTone(freq, dur = 0.08, type = 'triangle', gainPeak = 0.09, delay = 0) {
    const ac = getAudioCtx();
    if (!ac) return;
    const t = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function playSfx(kind) {
    if (playState.muted) return;
    if (kind === 'pick') playTone(420, 0.055, 'sine', 0.06);
    else if (kind === 'swap') playTone(320, 0.07, 'triangle', 0.07);
    else if (kind === 'match') {
      playTone(523, 0.09, 'triangle', 0.09);
      playTone(659, 0.12, 'triangle', 0.09, 0.07);
    } else if (kind === 'win') {
      [523, 659, 784, 1046].forEach((f, idx) => playTone(f, 0.22, 'triangle', 0.11, idx * 0.09));
    }
  }

  function syncMuteIcon() {
    if (el.playMuteIcon) {
      el.playMuteIcon.setAttribute('data-lucide', playState.muted ? 'volume-x' : 'volume-2');
      refreshIconsIn(el.playMuteIcon);
    }
    el.playMuteBtn?.classList.toggle('active', playState.muted);
  }

  function formatTimer(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function stopPlayTimer() {
    if (playState.timerId) {
      clearInterval(playState.timerId);
      playState.timerId = 0;
    }
  }

  function startPlayTimer() {
    stopPlayTimer();
    playState.timerId = setInterval(() => {
      if (!playState.active || playState.solved || document.hidden) return;
      playState.elapsedSec++;
      if (el.playTimer) el.playTimer.textContent = formatTimer(playState.elapsedSec);
    }, 1000);
  }

  function updatePlayHUD() {
    const total = playState.slots.length;
    let matched = 0;
    for (let i = 0; i < total; i++) if (playState.slots[i] === i) matched++;
    if (el.playMoves) el.playMoves.textContent = String(playState.moves);
    if (el.playTimer) el.playTimer.textContent = formatTimer(playState.elapsedSec);
    if (el.playProgress) el.playProgress.textContent = `${matched}/${total}`;
  }

  function buildPlaySprites() {
    const rows = Math.min(S.rows, MAX_PLAY_GRID);
    const cols = Math.min(S.cols, MAX_PLAY_GRID);
    if (S.rows > MAX_PLAY_GRID || S.cols > MAX_PLAY_GRID) {
      notify(`Warm-up uses a ${rows}×${cols} board (your print stays ${S.rows}×${S.cols}).`, 'info');
    }

    const srcW = src.width || 1200;
    const srcH = src.height || 900;
    const maxW = 1040;
    const maxH = 620;
    const scale = Math.min(maxW / srcW, maxH / srcH);
    const W = Math.max(240, Math.round(srcW * scale));
    const H = Math.max(180, Math.round(srcH * scale));
    const cW = W / cols;
    const cH = H / rows;
    const playSettings = { ...S, rows, cols };
    const margin = Math.ceil(computeTabMargin(cW, cH, playSettings)) + 6;
    const edges = buildEdgeTable(rows, cols, cW, cH, playSettings, seed);

    const baseCanvas = document.createElement('canvas');
    baseCanvas.width = W;
    baseCanvas.height = H;
    drawFittedImage(baseCanvas.getContext('2d'), src, W, H, S.fit);

    const sprites = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const sp = document.createElement('canvas');
        sp.width = Math.ceil(cW + margin * 2);
        sp.height = Math.ceil(cH + margin * 2);
        const sctx = sp.getContext('2d');
        const offX = margin - c * cW;
        const offY = margin - r * cH;

        tracePiecePath(sctx, r, c, rows, cols, cW, cH, edges, offX, offY);
        sctx.save();
        sctx.clip();
        sctx.drawImage(baseCanvas, offX, offY);
        sctx.restore();
        sctx.strokeStyle = 'rgba(15,23,42,0.78)';
        sctx.lineWidth = 2.5;
        sctx.stroke();

        sprites.push(sp);
      }
    }

    playState.rows = rows;
    playState.cols = cols;
    playState.W = W;
    playState.H = H;
    playState.cW = cW;
    playState.cH = cH;
    playState.margin = margin;
    playState.sprites = sprites;

    if (el.playCanvas) {
      el.playCanvas.width = W;
      el.playCanvas.height = H;
    }
    if (el.playHintImg && src.src) el.playHintImg.src = src.src;
  }

  function shufflePlayBoard() {
    const n = playState.rows * playState.cols;
    playState.slots = buildDerangement(n, Math.random() * 9e5);
    playState.selectedSlot = -1;
    playState.dragging = null;
    playState.moves = 0;
    playState.elapsedSec = 0;
    playState.solved = false;
    playState.flashSlot = -1;
    el.playWinOverlay?.classList.add('hidden');
    updatePlayHUD();
    startPlayTimer();
    drawPlayBoard();
  }

  function startPlayMode() {
    if (!src) return;
    playState.active = true;
    playState.hintVisible = false;
    el.playHintOverlay?.classList.add('hidden');
    el.playHintBtn?.classList.remove('active');
    el.body.classList.add('play-mode');
    el.canvasWrap?.classList.add('hidden');
    el.canvasWrap?.classList.remove('flex');
    el.playWrap?.classList.remove('hidden');
    if (el.tryPuzzleBtnLbl) el.tryPuzzleBtnLbl.textContent = 'Back to Edit';
    syncMuteIcon();
    buildPlaySprites();
    shufflePlayBoard();
  }

  function exitPlayMode() {
    if (!playState.active) return;
    playState.active = false;
    playState.sprites = [];
    stopPlayTimer();
    el.body.classList.remove('play-mode');
    el.playWrap?.classList.add('hidden');
    el.playWinOverlay?.classList.add('hidden');
    el.playHintOverlay?.classList.add('hidden');
    if (el.tryPuzzleBtnLbl) el.tryPuzzleBtnLbl.textContent = 'Try Puzzle';
    if (src) {
      el.canvasWrap?.classList.remove('hidden');
      el.canvasWrap?.classList.add('flex');
      scheduleRedraw();
    }
  }

  function drawPlayBoard() {
    if (!playCtx || !playState.active) return;
    const { W, H, cW, cH, rows, cols, margin, slots, sprites, selectedSlot, dragging, flashSlot, flashUntil } = playState;
    playCtx.clearRect(0, 0, W, H);

    // Subtle mat background
    playCtx.fillStyle = '#f8fafc';
    playCtx.fillRect(0, 0, W, H);

    // Faint slot guides
    playCtx.strokeStyle = 'rgba(15,23,42,0.12)';
    playCtx.lineWidth = 1.5;
    for (let r = 1; r < rows; r++) {
      playCtx.beginPath();
      playCtx.moveTo(0, r * cH);
      playCtx.lineTo(W, r * cH);
      playCtx.stroke();
    }
    for (let c = 1; c < cols; c++) {
      playCtx.beginPath();
      playCtx.moveTo(c * cW, 0);
      playCtx.lineTo(c * cW, H);
      playCtx.stroke();
    }

    const dragSlot = dragging && dragging.moved ? dragging.slotIdx : -1;
    const now = performance.now();

    // Draw non-dragged pieces
    for (let slotIdx = 0; slotIdx < slots.length; slotIdx++) {
      if (slotIdx === dragSlot) continue;
      const pieceIdx = slots[slotIdx];
      const sr = Math.floor(slotIdx / cols);
      const sc = slotIdx % cols;
      const dx = sc * cW - margin;
      const dy = sr * cH - margin;
      playCtx.drawImage(sprites[pieceIdx], dx, dy);

      if (slotIdx === selectedSlot) {
        playCtx.save();
        playCtx.strokeStyle = '#ff4785';
        playCtx.lineWidth = 5;
        playCtx.strokeRect(sc * cW + 3, sr * cH + 3, cW - 6, cH - 6);
        playCtx.restore();
      } else if (slotIdx === flashSlot && now < flashUntil) {
        playCtx.save();
        playCtx.fillStyle = 'rgba(34,197,94,0.28)';
        playCtx.fillRect(sc * cW, sr * cH, cW, cH);
        playCtx.restore();
      }
    }

    // Draw lifted dragged piece on top
    if (dragSlot !== -1) {
      const pieceIdx = slots[dragSlot];
      const targetSlot = pointToPlaySlot(dragging.x, dragging.y);
      if (targetSlot !== -1 && targetSlot !== dragSlot) {
        const tr = Math.floor(targetSlot / cols);
        const tc = targetSlot % cols;
        playCtx.save();
        playCtx.fillStyle = 'rgba(30,167,253,0.2)';
        playCtx.strokeStyle = '#1ea7fd';
        playCtx.lineWidth = 4;
        playCtx.fillRect(tc * cW, tr * cH, cW, cH);
        playCtx.strokeRect(tc * cW + 2, tr * cH + 2, cW - 4, cH - 4);
        playCtx.restore();
      }
      playCtx.save();
      playCtx.shadowColor = 'rgba(15,23,42,0.35)';
      playCtx.shadowBlur = 18;
      playCtx.shadowOffsetX = 6;
      playCtx.shadowOffsetY = 8;
      playCtx.drawImage(sprites[pieceIdx], dragging.x - cW / 2 - margin, dragging.y - cH / 2 - margin);
      playCtx.restore();
    }
  }

  function pointerCoords(e) {
    const rect = el.playCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * playState.W,
      y: ((e.clientY - rect.top) / rect.height) * playState.H,
    };
  }

  function pointToPlaySlot(x, y) {
    const c = Math.floor(x / playState.cW);
    const r = Math.floor(y / playState.cH);
    if (r < 0 || r >= playState.rows || c < 0 || c >= playState.cols) return -1;
    return r * playState.cols + c;
  }

  function swapSlots(a, b) {
    if (a === b || a < 0 || b < 0 || playState.solved) return;
    const tmp = playState.slots[a];
    playState.slots[a] = playState.slots[b];
    playState.slots[b] = tmp;
    playState.moves++;
    playState.selectedSlot = -1;

    const aMatched = playState.slots[a] === a;
    const bMatched = playState.slots[b] === b;
    if (aMatched || bMatched) {
      playState.flashSlot = bMatched ? b : a;
      playState.flashUntil = performance.now() + 280;
      setTimeout(() => { if (playState.active) drawPlayBoard(); }, 300);
      playSfx('match');
    } else {
      playSfx('swap');
    }

    updatePlayHUD();
    drawPlayBoard();

    if (playState.slots.every((p, idx) => p === idx)) {
      playState.solved = true;
      stopPlayTimer();
      playSfx('win');
      if (el.playWinStats) {
        el.playWinStats.textContent = `${playState.moves} moves · ${formatTimer(playState.elapsedSec)}`;
      }
      el.playWinOverlay?.classList.remove('hidden');
    }
  }

  el.playCanvas?.addEventListener('pointerdown', (e) => {
    if (!playState.active || playState.solved) return;
    const { x, y } = pointerCoords(e);
    const slotIdx = pointToPlaySlot(x, y);
    if (slotIdx === -1) return;
    el.playCanvas.setPointerCapture?.(e.pointerId);
    playState.dragging = { slotIdx, x, y, startX: x, startY: y, moved: false };
    playSfx('pick');
  });

  el.playCanvas?.addEventListener('pointermove', (e) => {
    if (!playState.dragging) return;
    const { x, y } = pointerCoords(e);
    playState.dragging.x = x;
    playState.dragging.y = y;
    if (!playState.dragging.moved && Math.hypot(x - playState.dragging.startX, y - playState.dragging.startY) > 8) {
      playState.dragging.moved = true;
    }
    if (playState.dragging.moved) drawPlayBoard();
  });

  function finishPlayPointer(e) {
    if (!playState.dragging) return;
    const d = playState.dragging;
    playState.dragging = null;
    if (d.moved) {
      const { x, y } = pointerCoords(e);
      const dropSlot = pointToPlaySlot(x, y);
      if (dropSlot !== -1 && dropSlot !== d.slotIdx) {
        swapSlots(d.slotIdx, dropSlot);
      } else {
        drawPlayBoard();
      }
      return;
    }
    // Click-to-swap fallback (great on classroom smartboards!)
    if (playState.selectedSlot === -1) {
      playState.selectedSlot = d.slotIdx;
      drawPlayBoard();
    } else if (playState.selectedSlot === d.slotIdx) {
      playState.selectedSlot = -1;
      drawPlayBoard();
    } else {
      swapSlots(playState.selectedSlot, d.slotIdx);
    }
  }

  el.playCanvas?.addEventListener('pointerup', finishPlayPointer);
  el.playCanvas?.addEventListener('pointercancel', () => {
    playState.dragging = null;
    drawPlayBoard();
  });

  // ── Wire Events ───────────────────────────────────────────────────────────
  el.qcQuickBtn?.addEventListener('click', () => setMode('quick'));
  el.qcCustomBtn?.addEventListener('click', () => setMode('custom'));

  el.quickNewBtn?.addEventListener('click', handleNewSet);
  el.quickExampleBtn?.addEventListener('click', loadExamplePack);
  el.quickLibraryBtn?.addEventListener('click', () => pmSetsLib?.openLibrary());

  el.emptyUploadBtn?.addEventListener('click', () => el.fileIn?.click());
  el.emptyExampleBtn?.addEventListener('click', loadExamplePack);
  el.emptyPasteBtn?.addEventListener('click', () => puzzleBulkModal?.open());

  el.dropZone?.addEventListener('click', () => el.fileIn?.click());
  el.dropZone?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.fileIn?.click(); }
  });
  el.dropZone?.addEventListener('dragover', (e) => { e.preventDefault(); el.dropZone.classList.add('over'); });
  el.dropZone?.addEventListener('dragleave', () => el.dropZone.classList.remove('over'));
  el.dropZone?.addEventListener('drop', (e) => {
    e.preventDefault();
    el.dropZone.classList.remove('over');
    handleFileList(e.dataTransfer.files, true);
  });

  el.fileIn?.addEventListener('change', (e) => {
    handleFileList(e.target.files, true);
    e.target.value = '';
  });

  el.addPageBtn?.addEventListener('click', () => el.fileIn?.click());
  el.bulkImagesBtn?.addEventListener('click', () => el.fileIn?.click());
  el.bulkImportBtn?.addEventListener('click', () => puzzleBulkModal?.open());
  el.mediaLibraryBtn?.addEventListener('click', openMediaLibraryPicker);
  el.mediaLibraryCustomBtn?.addEventListener('click', openMediaLibraryPicker);
  el.dupPageBtn?.addEventListener('click', duplicateCurrentPage);
  el.clearPagesBtn?.addEventListener('click', clearAllPages);
  el.moveLeftBtn?.addEventListener('click', () => moveActivePage(-1));
  el.moveRightBtn?.addEventListener('click', () => moveActivePage(1));
  el.applyAllBtn?.addEventListener('click', applyStyleToAllPages);

  // Sliders
  function bindRange(inputEl, lblEl, key, fmt, conv) {
    if (!inputEl) return;
    inputEl.addEventListener('input', () => {
      const v = parseFloat(inputEl.value);
      S[key] = conv ? conv(v) : v;
      if (lblEl) lblEl.textContent = fmt(v);
      if (key === 'rows' || key === 'cols') {
        const total = S.rows * S.cols;
        if (el.gridSummaryLbl) el.gridSummaryLbl.textContent = `${S.rows}×${S.cols} = ${total}`;
        if (el.pieceCountBadge) el.pieceCountBadge.textContent = `${total} pcs`;
        if (el.previewBadge) el.previewBadge.textContent = `${total} Pieces · ${S.rows}×${S.cols}`;
        gridQuickBtns.forEach((b) => {
          b.classList.toggle('active', Number(b.dataset.rows) === S.rows && Number(b.dataset.cols) === S.cols);
        });
      }
      scheduleRedraw();
      saveState();
    });
  }

  bindRange(el.rowsR, el.rowsLbl, 'rows', (v) => Math.round(v), (v) => Math.round(v));
  bindRange(el.colsR, el.colsLbl, 'cols', (v) => Math.round(v), (v) => Math.round(v));
  bindRange(el.gapR, el.gapLbl, 'gap', (v) => `${Math.round(v)}px`, (v) => Math.round(v));
  bindRange(el.widthR, el.widthLbl, 'width', (v) => `${Math.round(v)}px`, (v) => Math.round(v));
  bindRange(el.opacR, el.opacLbl, 'opacity', (v) => `${Math.round(v)}%`, (v) => v / 100);
  bindRange(el.depthR, el.depthLbl, 'depth', (v) => `${Math.round(v)}%`, (v) => v / 100);
  bindRange(el.freqR, el.freqLbl, 'freq', (v) => Math.round(v), (v) => Math.round(v));

  gridQuickBtns.forEach((b) => {
    b.addEventListener('click', () => {
      S.rows = clampInt(b.dataset.rows, 2, 16, 4);
      S.cols = clampInt(b.dataset.cols, 2, 16, 4);
      updateControlsUI();
      scheduleRedraw();
      saveState();
    });
  });

  styleBtns.forEach((b) => {
    b.addEventListener('click', () => {
      S.style = b.dataset.style;
      updateControlsUI();
      scheduleRedraw();
      saveState();
    });
  });

  layoutBtns.forEach((b) => {
    b.addEventListener('click', () => {
      S.layout = b.dataset.layout;
      updateControlsUI();
      scheduleRedraw();
      saveState();
    });
  });

  orientBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      sheet.printOrientation = btn.dataset.orient === 'landscape' ? 'landscape' : 'portrait';
      syncSheetInputsUI();
      saveState();
    });
  });

  dashBtns.forEach((b) => {
    b.addEventListener('click', () => {
      S.dash = b.dataset.dash === 'dashed' ? 'dashed' : 'solid';
      updateControlsUI();
      scheduleRedraw();
      saveState();
    });
  });

  labelModeBtns.forEach((b) => {
    b.addEventListener('click', () => {
      S.labels = b.dataset.labels;
      updateControlsUI();
      scheduleRedraw();
      saveState();
    });
  });

  headerSizeBtns.forEach((b) => {
    b.addEventListener('click', () => {
      sheet.headerSize = b.dataset.headerSize;
      syncSheetInputsUI();
      scheduleRedraw();
      saveState();
    });
  });

  fitBtns.forEach((b) => {
    b.addEventListener('click', () => {
      S.fit = b.dataset.fit === 'cover' ? 'cover' : 'contain';
      updateControlsUI();
      scheduleRedraw();
      saveState();
    });
  });

  el.haloToggle?.addEventListener('change', () => {
    S.halo = el.haloToggle.checked;
    scheduleRedraw();
    saveState();
  });

  el.borderToggle?.addEventListener('change', () => {
    S.outerBorder = el.borderToggle.checked;
    scheduleRedraw();
    saveState();
  });

  swatchBtns.forEach((sw) => {
    sw.addEventListener('click', () => {
      S.color = sw.dataset.color;
      allSwatches.forEach((x) => x.classList.remove('sel'));
      sw.classList.add('sel');
      if (el.colorPick) el.colorPick.value = S.color;
      scheduleRedraw();
      saveState();
    });
  });

  el.colorPick?.addEventListener('input', () => {
    allSwatches.forEach((x) => x.classList.remove('sel'));
    el.colorPick.classList.add('sel');
    S.color = el.colorPick.value;
    scheduleRedraw();
    saveState();
  });

  // Header & Print toggles
  el.sheetTitle?.addEventListener('input', () => {
    sheet.sheetTitle = el.sheetTitle.value;
    if (sheet.sheetTitle.trim() && !sheet.showHeader) {
      sheet.showHeader = true;
      if (el.showHeaderToggle) el.showHeaderToggle.checked = true;
    }
    syncPreviewChrome();
    saveState();
  });

  el.sheetSubtitle?.addEventListener('input', () => {
    sheet.sheetSubtitle = el.sheetSubtitle.value;
    if (sheet.sheetSubtitle.trim() && !sheet.showHeader) {
      sheet.showHeader = true;
      if (el.showHeaderToggle) el.showHeaderToggle.checked = true;
    }
    syncPreviewChrome();
    saveState();
  });

  el.showHeaderToggle?.addEventListener('change', () => {
    sheet.showHeader = el.showHeaderToggle.checked;
    syncPreviewChrome();
    saveState();
  });
  el.showNameDateToggle?.addEventListener('change', () => {
    sheet.showNameDate = el.showNameDateToggle.checked;
    syncPreviewChrome();
    saveState();
  });
  el.showFooterToggle?.addEventListener('change', () => {
    sheet.showFooter = el.showFooterToggle.checked;
    syncPreviewChrome();
    saveState();
  });
  el.showAnswerKeyToggle?.addEventListener('change', () => {
    sheet.showAnswerKey = el.showAnswerKeyToggle.checked;
    scheduleRedraw();
    saveState();
  });

  // Primary Actions
  el.shuffleBtn?.addEventListener('click', () => {
    seed = Math.random() * 9e5;
    if (activePageIndex !== -1) pages[activePageIndex].seed = seed;
    scheduleRedraw();
    saveState();
  });

  el.downloadBtn?.addEventListener('click', () => {
    if (!src || !el.canvas) return;
    redrawNow();
    const a = document.createElement('a');
    a.download = `puzzle-page-${activePageIndex + 1}.png`;
    a.href = el.canvas.toDataURL('image/png');
    a.click();
    notify('Saved PNG image!', 'success');
  });

  el.printBtn?.addEventListener('click', printAllPages);

  // Interactive Try Puzzle buttons
  el.tryPuzzleBtn?.addEventListener('click', () => {
    if (playState.active) exitPlayMode();
    else startPlayMode();
  });
  el.playAgainBtn?.addEventListener('click', shufflePlayBoard);
  el.playWinPrintBtn?.addEventListener('click', () => { exitPlayMode(); printAllPages(); });
  el.playWinEditBtn?.addEventListener('click', exitPlayMode);
  el.playReshuffleBtn?.addEventListener('click', shufflePlayBoard);
  el.playHintBtn?.addEventListener('click', () => {
    playState.hintVisible = !playState.hintVisible;
    el.playHintOverlay?.classList.toggle('hidden', !playState.hintVisible);
    el.playHintBtn.classList.toggle('active', playState.hintVisible);
  });
  el.playMuteBtn?.addEventListener('click', () => {
    playState.muted = !playState.muted;
    writeLocal(PM_MUTE_KEY, playState.muted ? '1' : '0');
    syncMuteIcon();
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return;
    if (document.querySelector('.kk-import-overlay.open, .presentation-overlay.is-open, #kk-confirm-modal:not(.hidden), [role="dialog"].open, [role="dialog"][aria-hidden="false"]')) return;

    if (e.key === 'Escape' && playState.active) {
      e.preventDefault();
      exitPlayMode();
    } else if (e.key === ' ' && !playState.active && src) {
      e.preventDefault();
      el.shuffleBtn?.click();
    } else if (e.key === 'ArrowLeft' && !playState.active && pages.length > 1) {
      selectPage((activePageIndex - 1 + pages.length) % pages.length);
    } else if (e.key === 'ArrowRight' && !playState.active && pages.length > 1) {
      selectPage((activePageIndex + 1) % pages.length);
    }
  });

  window.addEventListener('beforeunload', () => {
    stopPlayTimer();
    if (redrawRaf) cancelAnimationFrame(redrawRaf);
  });

  // ── Init ──────────────────────────────────────────────────────────────────
  refreshIconsIn();
  updateDarkIcon();
  initMode();
  syncSheetInputsUI();
  updateControlsUI();
  updateActionLabels();

  (async () => {
    if (typeof requireAuth === 'function') await requireAuth();
    await loadState();
  })();
})();
