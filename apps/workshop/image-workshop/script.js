/* =====================================================================
   KLASSKIT IMAGE STUDIO — CLIENT-SIDE IMAGE WORKSHOP ENGINE
   - Quick / Custom dual-mode UX (default Quick, kk_image-workshop_mode)
   - 7 Workspaces: Adjust & Crop, Draw/Text/Redact, Cutout/BG/Palette,
     Batch/Convert/PDF, Collage/Cards/Slice, GIF Animator, Meme/Mockup/Info
   - Blob + ObjectURL + IndexedDB storage (KlassKit_ImageWorkshop_DB)
   - Compatible with window.MediaManager & legacy pages/*.html hash routes
   - Lazy CDN loading for JSZip, pdf-lib, pdf.js & @imgly/background-removal
   ===================================================================== */
(() => {
  'use strict';

  /* ---------------- CONSTANTS ---------------- */
  const TOOL_ID = 'image-workshop';
  const MODE_KEY = 'kk_image-workshop_mode';
  const SOUND_KEY = 'sound_image-workshop';
  const DB_NAME = 'KlassKit_ImageWorkshop_DB';
  const DB_STORE = 'assets';
  const DB_KEY_QUEUE = 'image_queue';
  const DB_KEY_INIT = 'queue_initialized';
  const DB_KEY_LIBRARY = 'library_exports';

  const JSZIP_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
  const PDFLIB_CDN = 'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js';
  const PDFJS_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  const PDFJS_WORKER_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const IMGLY_ESM_URL = 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.6.0/+esm';

  const MAX_HISTORY_STEPS = 15;
  const MAX_HISTORY_BYTES = 50 * 1024 * 1024;
  const PREVIEW_PIXEL_THRESHOLD = 1_200_000;
  const PREVIEW_MAX_EDGE = 1024;

  const VALID_TABS = ['studio', 'draw', 'cutout', 'batch', 'collage', 'gif', 'mockup'];
  const HASH_ROUTES = {
    editor: { tab: 'studio' },
    studio: { tab: 'studio' },
    draw: { tab: 'draw' },
    'remove-bg': { tab: 'cutout' },
    cutout: { tab: 'cutout' },
    converter: { tab: 'batch', batSub: 'pdf' },
    batch: { tab: 'batch', batSub: 'convert' },
    pdf: { tab: 'batch', batSub: 'pdf' },
    splitter: { tab: 'collage', colSub: 'slicer' },
    slicer: { tab: 'collage', colSub: 'slicer' },
    collage: { tab: 'collage', colSub: 'collage' },
    flashcard: { tab: 'collage', colSub: 'flashcard' },
    gif: { tab: 'gif' },
    mockup: { tab: 'mockup', mkpSub: 'device' },
    meme: { tab: 'mockup', mkpSub: 'meme' },
    info: { tab: 'mockup', mkpSub: 'info' }
  };

  const DRAW_STAMPS = [
    { label: 'GREAT JOB', color: '#16A34A' },
    { label: 'CHECKED', color: '#2563EB' },
    { label: 'EXCELLENT', color: '#7C3AED' },
    { label: 'UNIT 4', color: '#EA580C' },
    { label: 'PAIR WORK', color: '#0D9488' },
    { label: 'LISTEN', color: '#E11D74' },
    { label: 'SPEAK', color: '#0284C7' },
    { label: 'READ', color: '#4F46E5' },
    { label: 'WRITE', color: '#B45309' },
    { label: 'NEW!', color: '#DC2626' },
    { label: 'TIP', color: '#15803D' },
    { label: 'QUIZ', color: '#BE123C' }
  ];

  const FILTER_PRESETS = [
    { id: 'original', name: 'Original', adj: {} },
    { id: 'auto', name: 'Auto Enhance', adj: { brightness: 6, contrast: 18, saturation: 16, sharpen: 22 } },
    { id: 'vivid', name: 'Vivid Pop', adj: { brightness: 4, contrast: 22, saturation: 46, temp: 8 } },
    { id: 'pastel', name: 'Soft Pastel', adj: { brightness: 14, contrast: -12, saturation: -18, fade: 28 } },
    { id: 'cinema', name: 'Cinema Warm', adj: { contrast: 16, saturation: -8, temp: 22, vignette: 32 } },
    { id: 'vintage', name: 'Vintage Fade', adj: { brightness: 4, contrast: -8, temp: 30, fade: 35, grain: 16, vignette: 26 } },
    { id: 'bw', name: 'Black & White', adj: { saturation: -100, contrast: 18 } },
    { id: 'inksave', name: 'Copy B&W', adj: { saturation: -100, brightness: 18, contrast: 58, threshold: 168 } },
    { id: 'sepia', name: 'Sepia', adj: { saturation: -100, temp: 58, contrast: 10, fade: 14 } },
    { id: 'neon', name: 'Cyber Neon', adj: { contrast: 36, saturation: 68, hue: 26, vignette: 30 } },
    { id: 'sketch', name: 'Sketch Edge', adj: { sketch: 1 } },
    { id: 'emboss', name: 'Emboss', adj: { emboss: 1 } },
    { id: 'invert', name: 'Invert', adj: { invert: 1 } },
    { id: 'pixel', name: 'Retro Pixel', adj: { pixelate: 10 } }
  ];

  const ADJ_DEFS = [
    { key: 'brightness', label: 'Brightness', min: -100, max: 100, step: 1, def: 0 },
    { key: 'contrast', label: 'Contrast', min: -100, max: 100, step: 1, def: 0 },
    { key: 'saturation', label: 'Saturation', min: -100, max: 100, step: 1, def: 0 },
    { key: 'temp', label: 'Warm / Cool', min: -100, max: 100, step: 1, def: 0 },
    { key: 'tint', label: 'Tint (G/M)', min: -100, max: 100, step: 1, def: 0 },
    { key: 'hue', label: 'Hue Rotate', min: -180, max: 180, step: 1, def: 0 },
    { key: 'fade', label: 'Fade Lift', min: 0, max: 100, step: 1, def: 0 },
    { key: 'sharpen', label: 'Sharpen', min: 0, max: 100, step: 2, def: 0 },
    { key: 'blur', label: 'Soft Blur', min: 0, max: 16, step: 0.5, def: 0 },
    { key: 'vignette', label: 'Vignette', min: 0, max: 100, step: 1, def: 0 },
    { key: 'grain', label: 'Film Grain', min: 0, max: 80, step: 1, def: 0 },
    { key: 'posterize', label: 'Posterize', min: 0, max: 12, step: 1, def: 0 },
    { key: 'threshold', label: 'B&W Cutoff', min: 0, max: 255, step: 1, def: 0 },
    { key: 'pixelate', label: 'Pixel Size', min: 0, max: 32, step: 1, def: 0 }
  ];

  const QUICK_TASKS = {
    optimize: [
      { id: 'webp1200', label: 'WebP Small (Max 1200px)' },
      { id: 'whatsapp', label: 'WhatsApp HD (Max 1280px)' },
      { id: 'square1080', label: 'Pad to Square (1080px)' },
      { id: 'icon256', label: 'Square Icon (256px)' }
    ],
    filter: [
      { id: 'auto', label: 'Auto Enhance' },
      { id: 'vivid', label: 'Vivid Pop' },
      { id: 'pastel', label: 'Soft Pastel' },
      { id: 'bw', label: 'Black & White' },
      { id: 'inksave', label: 'Copy B&W (Ink-Saver)' },
      { id: 'sepia', label: 'Sepia Warm' }
    ],
    cutout: [
      { id: 'chromaFlood', label: 'Remove White BG (Fast)' },
      { id: 'chromaAll', label: 'Remove Key Color (All)' },
      { id: 'sticker', label: 'Add Die-Cut Sticker Border' },
      { id: 'ai', label: 'AI Remove BG (Photos)' }
    ],
    transform: [
      { id: 'rotR', label: 'Rotate +90° Right' },
      { id: 'rotL', label: 'Rotate -90° Left' },
      { id: 'flipH', label: 'Flip Horizontal' },
      { id: 'trim', label: 'Trim Outer Borders' }
    ],
    create: [
      { id: 'pdf', label: 'Export A4 Print PDF' },
      { id: 'ico', label: 'Export Favicon (.ICO)' },
      { id: 'flashcard', label: 'Open in Flashcard Maker' },
      { id: 'pdf2img', label: 'Open PDF → Images' }
    ]
  };

  const DRAW_TIPS = {
    select: 'Click any overlay layer to move, resize, edit, or reorder.',
    brush: 'Drag to draw freehand strokes on the image.',
    highlight: 'Drag for translucent marker highlighting.',
    eraser: 'Drag to erase pixels directly from the base canvas (transparent alpha).',
    text: 'Click to drop an editable text box.',
    bubble: 'Click to add a comic speech bubble.',
    rect: 'Drag to draw a box or rectangle.',
    ellipse: 'Drag to draw a circle or ellipse.',
    arrow: 'Drag from start to tip to draw an arrow.',
    line: 'Drag to draw a straight line.',
    pixelate: 'Drag a privacy box to mosaic-pixelate student faces or info.',
    blur: 'Drag a region to blur smoothly.',
    redact: 'Drag a solid black bar to cover sensitive text.',
    spotlight: 'Drag to dim everything OUTSIDE a bright classroom focus box.'
  };

  const defaultAdj = () => {
    const o = { invert: 0, sketch: 0, emboss: 0 };
    for (let i = 0; i < ADJ_DEFS.length; i++) o[ADJ_DEFS[i].key] = ADJ_DEFS[i].def;
    return o;
  };

  const hasNonDefaultAdj = (adj) => {
    if (adj.invert || adj.sketch || adj.emboss) return true;
    for (let i = 0; i < ADJ_DEFS.length; i++) {
      const d = ADJ_DEFS[i];
      if (adj[d.key] !== d.def) return true;
    }
    return false;
  };

  /* ---------------- CACHED DOM & SCRATCH CANVASES ---------------- */
  const elCache = new Map();
  const $ = (id) => {
    let el = elCache.get(id);
    if (el && el.isConnected) return el;
    el = document.getElementById(id);
    if (el) elCache.set(id, el);
    return el;
  };
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function makeCanvas(w = 0, h = 0) {
    const c = document.createElement('canvas');
    if (w) c.width = w;
    if (h) c.height = h;
    return c;
  }

  /* ---------------- STATE ---------------- */
  const state = {
    appMode: 'quick',
    sfxMuted: false,
    activeTab: 'studio',
    batSubTab: 'convert',
    colSubTab: 'collage',
    mkpSubTab: 'meme',

    // Tray items: { id, name, blob, origBlob, url, origUrl, w, h, bytes, mime, rev }
    items: [],
    activeId: null,
    workCanvas: makeCanvas(),
    origCanvas: makeCanvas(),

    // History stores PNG Blobs (capped by count & byte budget)
    history: [], // [{ blob, bytes }]
    historyIdx: -1,
    historyBytes: 0,
    historyGen: 0,

    // Studio adjustments
    adj: defaultAdj(),
    activePreset: 'original',
    zoom: 0,
    checkerOn: true,
    splitOn: false,
    splitRatio: 0.5,
    quickShowOriginal: false,

    // Crop (normalized 0..1)
    cropActive: false,
    crop: { x: 0.12, y: 0.12, w: 0.76, h: 0.76 },

    // Draw overlays
    drawLayers: [],
    drawTool: 'select',
    selectedLayerId: null,

    // Cutout & Palette
    cutPreviewCanvas: null,
    cutoutImageData: null,
    eyedropPicking: false,
    customBgImg: null,
    extractedPalette: [],
    paletteItemKey: '',

    // Batch & PDF
    batchWmLogoImg: null,
    batchDirty: true,
    pdfFile: null,
    pdfRenderedPages: [], // [{ blob, name, url, w, h }]

    // Collage & GIF
    collageOrder: [],
    gifFrameIds: [],
    gifPlaying: true,
    gifIdx: 0,
    gifTimer: null,
    gifLoopGen: 0,
    gifDirty: true,

    // Inspector
    b64ItemKey: ''
  };

  // Scratch canvas caches (avoid per-frame allocations)
  const adjScratchCanvas = makeCanvas();
  const histScratchCanvas = makeCanvas();
  const imgCache = new Map(); // key `${id}@${rev}` | `${id}@orig` -> HTMLImageElement
  const drawLayerUrlRefs = new Map(); // url -> refCount
  let collageRenderGen = 0;
  let eraserRaf = 0;

  function invalidateCutoutPreview() {
    state.cutPreviewCanvas = null;
    state.cutoutImageData = null;
  }

  function replaceWorkCanvas(srcCv) {
    state.workCanvas.width = srcCv.width;
    state.workCanvas.height = srcCv.height;
    state.workCanvas.getContext('2d', { willReadFrequently: true }).drawImage(srcCv, 0, 0);
    invalidateCutoutPreview();
  }

  function flattenOntoBg(srcCv, bg = '#FFFFFF') {
    const out = makeCanvas(srcCv.width, srcCv.height);
    const ctx = out.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(srcCv, 0, 0);
    return out;
  }

  function retainDrawLayerUrl(url) {
    if (!url) return;
    drawLayerUrlRefs.set(url, (drawLayerUrlRefs.get(url) || 0) + 1);
  }

  function releaseDrawLayerUrl(url) {
    if (!url) return;
    const prev = drawLayerUrlRefs.get(url);
    if (prev === undefined || prev <= 1) {
      drawLayerUrlRefs.delete(url);
      try { URL.revokeObjectURL(url); } catch (_) {}
    } else {
      drawLayerUrlRefs.set(url, prev - 1);
    }
  }

  function revokeDrawLayerUrls(layers) {
    for (let i = 0; i < (layers || []).length; i++) {
      if (layers[i].type === 'image' && layers[i].url) releaseDrawLayerUrl(layers[i].url);
    }
  }

  function sampleCutoutPixel(ev) {
    const id = state.cutoutImageData;
    if (!id) return null;
    const r = ev.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(id.width - 1, Math.floor((ev.clientX - r.left) * (id.width / r.width))));
    const y = Math.max(0, Math.min(id.height - 1, Math.floor((ev.clientY - r.top) * (id.height / r.height))));
    const off = (y * id.width + x) * 4;
    return { r: id.data[off], g: id.data[off + 1], b: id.data[off + 2] };
  }
  const scriptPromises = new Map();
  let dbPromise = null;
  let aiRemoveBgFn = null;
  let audioCtx = null;
  let uidSeq = 1;
  let saveTimer = null;
  let idbSaveTimer = null;
  let studioRaf = 0;
  let studioLiveFlag = false;
  let quickRaf = 0;
  let drawInkRaf = 0;
  let resizeRaf = 0;
  let mockupRaf = 0;
  let collageRaf = 0;

  const nextId = (p = 'img') => `${p}_${Date.now().toString(36)}_${(uidSeq++).toString(36)}`;

  /* ---------------- UTILITIES ---------------- */
  function escapeHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function refreshIcons(root) {
    if (!window.lucide || typeof window.lucide.createIcons !== 'function') return;
    try {
      if (root && root !== document) {
        if (!root.querySelector('[data-lucide]')) return;
        window.lucide.createIcons({ root });
      } else {
        window.lucide.createIcons();
      }
    } catch (_) {
      try { window.lucide.createIcons(); } catch (__) {}
    }
  }

  function refreshLogo() {
    const slot = $('brandLogo');
    if (!slot) return;
    if (window.KlassKitTheme && typeof window.KlassKitTheme.buildLogoSvg === 'function') {
      slot.innerHTML = window.KlassKitTheme.buildLogoSvg(undefined, false);
    } else {
      slot.innerHTML = '<i data-lucide="image" class="w-5 h-5 text-blue-ink"></i>';
      refreshIcons(slot);
    }
  }

  function toast(msg, kind = 'info') {
    if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
      window.KlassKitModalToast.toast(msg, kind);
    } else if (typeof window.showToast === 'function') {
      window.showToast(msg, kind);
    } else {
      console.log(`[ImageStudio:${kind}] ${msg}`);
    }
  }

  function showProgress(title, desc = 'Working...', pct = 15) {
    $('progTitle').textContent = title;
    $('progDesc').textContent = desc;
    $('progBar').style.width = `${Math.max(4, Math.min(100, pct))}%`;
    $('progressOverlay').classList.add('open');
    $('progressOverlay').setAttribute('aria-hidden', 'false');
  }

  function hideProgress() {
    $('progressOverlay').classList.remove('open');
    $('progressOverlay').setAttribute('aria-hidden', 'true');
  }

  function playSfx(kind = 'click') {
    if (state.sfxMuted) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.connect(g);
      g.connect(audioCtx.destination);
      const t = audioCtx.currentTime;
      if (kind === 'click') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, t);
        osc.frequency.exponentialRampToValueAtTime(290, t + 0.04);
        g.gain.setValueAtTime(0.05, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
        osc.start(t);
        osc.stop(t + 0.05);
      } else if (kind === 'success') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, t);
        osc.frequency.setValueAtTime(554, t + 0.06);
        osc.frequency.setValueAtTime(659, t + 0.12);
        g.gain.setValueAtTime(0.06, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        osc.start(t);
        osc.stop(t + 0.26);
      } else if (kind === 'delete') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(240, t);
        osc.frequency.exponentialRampToValueAtTime(110, t + 0.08);
        g.gain.setValueAtTime(0.035, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        osc.start(t);
        osc.stop(t + 0.1);
      }
    } catch (_) {}
  }

  function updateSfxIcon() {
    const btn = $('btnSfxToggle');
    const icon = $('sfxIcon');
    if (icon) {
      icon.outerHTML = `<i id="sfxIcon" data-lucide="${state.sfxMuted ? 'volume-x' : 'volume-2'}" class="w-3.5 h-3.5"></i>`;
      refreshIcons(btn);
    }
  }

  function toggleDarkMode() {
    const nextDark = !document.documentElement.classList.contains('dark');
    if (window.KlassKitTheme && typeof window.KlassKitTheme.setDark === 'function') {
      window.KlassKitTheme.setDark(nextDark);
    } else {
      document.documentElement.classList.toggle('dark', nextDark);
      try { localStorage.setItem('theme_hub', JSON.stringify(nextDark ? 'dark' : 'light')); } catch (_) {}
    }
    refreshLogo();
    playSfx('click');
  }

  function formatBytes(b) {
    if (!b || b <= 0) return '0 B';
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  }

  function extForMime(mime) {
    if (mime === 'image/jpeg') return 'jpg';
    if (mime === 'image/webp') return 'webp';
    return 'png';
  }

  function hexToRgb(hex) {
    const c = (hex || '#000000').replace('#', '');
    const f = c.length === 3 ? c.split('').map((x) => x + x).join('') : c.padEnd(6, '0');
    const n = parseInt(f.slice(0, 6), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbToHex(r, g, b) {
    return (
      '#' +
      [r, g, b]
        .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase()
    );
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
  }

  function gcd(a, b) {
    a = Math.abs(Math.round(a));
    b = Math.abs(Math.round(b));
    while (b) { [a, b] = [b, a % b]; }
    return a || 1;
  }

  function sanitizeName(n) {
    return String(n || 'image').replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 44) || 'image';
  }

  function canvasToBlob(cv, mime = 'image/png', quality = 0.92) {
    return new Promise((res, rej) => {
      try {
        cv.toBlob((blob) => {
          if (blob) res(blob);
          else rej(new Error('Canvas export produced empty blob'));
        }, mime, quality);
      } catch (err) {
        rej(err);
      }
    });
  }

  function blobToDataUrl(blob) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result || ''));
      r.onerror = () => rej(r.error || new Error('Failed to read blob'));
      r.readAsDataURL(blob);
    });
  }

  function downloadBlob(blob, filename) {
    if (!blob) { toast('Nothing to download yet.', 'warn'); return; }
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
  }

  function loadImg(src) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error('Image decode failed'));
      im.src = src;
    });
  }

  function copyCanvasRoundRect(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  /* ---------------- LAZY CDN SCRIPT LOADER ---------------- */
  function loadScriptOnce(url) {
    if (scriptPromises.has(url)) return scriptPromises.get(url);
    const p = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = url;
      s.async = true;
      s.onload = () => res();
      s.onerror = () => {
        scriptPromises.delete(url);
        rej(new Error(`Failed to load ${url}`));
      };
      document.head.appendChild(s);
    });
    scriptPromises.set(url, p);
    return p;
  }

  async function ensureJSZip() {
    if (window.JSZip) return window.JSZip;
    await loadScriptOnce(JSZIP_CDN);
    if (!window.JSZip) throw new Error('JSZip unavailable');
    return window.JSZip;
  }

  async function ensurePDFLib() {
    if (window.PDFLib) return window.PDFLib;
    await loadScriptOnce(PDFLIB_CDN);
    if (!window.PDFLib) throw new Error('pdf-lib unavailable');
    return window.PDFLib;
  }

  async function ensurePDFJS() {
    if (window.pdfjsLib) return window.pdfjsLib;
    await loadScriptOnce(PDFJS_CDN);
    if (!window.pdfjsLib) throw new Error('pdf.js unavailable');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
    return window.pdfjsLib;
  }

  /* ---------------- INDEXEDDB & SETTINGS PERSISTENCE ---------------- */
  function openWorkshopDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
      };
      req.onsuccess = (e) => resolve(e.target.result);
      req.onerror = (e) => { dbPromise = null; reject(e.target.error); };
    });
    return dbPromise;
  }

  async function idbPut(key, value) {
    try {
      const db = await openWorkshopDB();
      return await new Promise((resolve) => {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(value, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch (_) {
      return false;
    }
  }

  async function idbGet(key) {
    try {
      const db = await openWorkshopDB();
      return await new Promise((resolve) => {
        const tx = db.transaction(DB_STORE, 'readonly');
        const req = tx.objectStore(DB_STORE).get(key);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => resolve(null);
      });
    } catch (_) {
      return null;
    }
  }

  async function loadLegacyIDBImages() {
    try {
      if (typeof indexedDB === 'undefined') return null;
      return await new Promise((resolve) => {
        const req = indexedDB.open('KlassKit_Editor_Images', 1);
        req.onupgradeneeded = () => {
          // Do not create empty object store in legacy DB
        };
        req.onsuccess = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('session_images')) {
            db.close();
            resolve(null);
            return;
          }
          const tx = db.transaction('session_images', 'readonly');
          const gr = tx.objectStore('session_images').get('current_batch');
          gr.onsuccess = () => {
            const res = gr.result;
            db.close();
            resolve(Array.isArray(res) && res.length ? res : null);
          };
          gr.onerror = () => { db.close(); resolve(null); };
        };
        req.onerror = () => resolve(null);
      });
    } catch (_) {
      return null;
    }
  }

  async function saveQueueToIDB() {
    const records = state.items.map((it) => ({
      id: it.id,
      name: it.name,
      type: it.mime || it.blob.type || 'image/png',
      blob: it.blob,
      origBlob: it.origBlob && it.origBlob !== it.blob ? it.origBlob : null
    }));
    await idbPut(DB_KEY_QUEUE, records);
    await idbPut(DB_KEY_INIT, true);
  }

  function scheduleQueueSave() {
    clearTimeout(idbSaveTimer);
    idbSaveTimer = setTimeout(() => { saveQueueToIDB(); }, 300);
  }

  function gatherSettings() {
    return {
      activeTab: state.activeTab,
      batSubTab: state.batSubTab,
      colSubTab: state.colSubTab,
      mkpSubTab: state.mkpSubTab,
      expFmt: $('expFmt').value,
      expSingleQual: $('expSingleQual').value,
      batFmt: $('batFmt').value,
      batQual: $('batQual').value,
      batRszMode: $('batRszMode').value,
      batRszVal: $('batRszVal').value,
      batPattern: $('batPattern').value,
      colLayout: $('colLayout').value,
      colRatio: $('colRatio').value,
      gifSize: $('gifSize').value,
      gifDelay: $('gifDelay').value
    };
  }

  function applySettings(s) {
    if (!s || typeof s !== 'object') return;
    if (VALID_TABS.includes(s.activeTab)) state.activeTab = s.activeTab;
    if (s.batSubTab === 'pdf' || s.batSubTab === 'convert') state.batSubTab = s.batSubTab;
    if (['collage', 'flashcard', 'slicer'].includes(s.colSubTab)) state.colSubTab = s.colSubTab;
    if (['meme', 'device', 'info'].includes(s.mkpSubTab)) state.mkpSubTab = s.mkpSubTab;
    const map = ['expFmt', 'expSingleQual', 'batFmt', 'batQual', 'batRszMode', 'batRszVal', 'batPattern', 'colLayout', 'colRatio', 'gifSize', 'gifDelay'];
    for (let i = 0; i < map.length; i++) {
      const k = map[i];
      if (s[k] !== undefined && $(k)) $(k).value = s[k];
    }
    if ($('gifDelayVal')) $('gifDelayVal').textContent = `${$('gifDelay').value} ms`;
  }

  function scheduleSaveSettings() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { flushSettings(); }, 800);
  }

  function flushSettings() {
    clearTimeout(saveTimer);
    const data = gatherSettings();
    try { localStorage.setItem(`prog_${TOOL_ID}`, JSON.stringify(data)); } catch (_) {}
    if (typeof window.saveProgress === 'function') {
      try { window.saveProgress(TOOL_ID, data); } catch (_) {}
    }
  }

  /* ---------------- PROCEDURAL CLASSROOM SAMPLE PACK (4 BLOBS) ---------------- */
  async function buildSampleBlobs() {
    const specs = [
      ['sunny-park-card.png', (ctx, W, H) => {
        const sky = ctx.createLinearGradient(0, 0, 0, H * 0.65);
        sky.addColorStop(0, '#38A3F1'); sky.addColorStop(1, '#BAE6FD');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#FACC15'; ctx.strokeStyle = '#18181B'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(650, 125, 62, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        const cloud = (cx, cy, s) => {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(cx, cy, 34 * s, 0, Math.PI * 2);
          ctx.arc(cx + 32 * s, cy - 14 * s, 40 * s, 0, Math.PI * 2);
          ctx.arc(cx + 70 * s, cy, 30 * s, 0, Math.PI * 2);
          ctx.fill();
        };
        cloud(120, 130, 1.0); cloud(360, 100, 0.8);
        ctx.fillStyle = '#4ADE80'; ctx.beginPath(); ctx.ellipse(220, 560, 380, 210, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#22C55E'; ctx.beginPath(); ctx.ellipse(610, 580, 360, 220, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#92400E'; ctx.fillRect(145, 300, 44, 140); ctx.strokeRect(145, 300, 44, 140);
        ctx.fillStyle = '#16A34A'; ctx.beginPath(); ctx.arc(167, 255, 86, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        [['#FF5D8F', 470, 450], ['#F97316', 540, 485], ['#FACC15', 640, 460], ['#E879F9', 350, 490]].forEach(([c, x, y]) => {
          ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
        });
        ctx.fillStyle = '#FFFFFF'; copyCanvasRoundRect(ctx, 250, 230, 330, 92, 22); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#18181B'; ctx.font = 'bold 42px Fredoka, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('SUNNY DAY', 415, 290); ctx.textAlign = 'left';
      }],
      ['cafe-cup-sticker.png', (ctx, W, H) => {
        ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = '#64748B'; ctx.lineWidth = 8; ctx.lineCap = 'round';
        [340, 400, 460].forEach((x) => {
          ctx.beginPath(); ctx.moveTo(x, 195); ctx.bezierCurveTo(x - 20, 145, x + 24, 120, x, 80); ctx.stroke();
        });
        ctx.strokeStyle = '#18181B'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
        ctx.fillStyle = '#FF8C42'; ctx.beginPath(); ctx.ellipse(400, 462, 185, 36, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(545, 345, 58, -Math.PI / 2, Math.PI / 2); ctx.lineWidth = 28; ctx.strokeStyle = '#18181B'; ctx.stroke();
        ctx.beginPath(); ctx.arc(545, 345, 58, -Math.PI / 2, Math.PI / 2); ctx.lineWidth = 14; ctx.strokeStyle = '#FF5D8F'; ctx.stroke();
        ctx.lineWidth = 7; ctx.strokeStyle = '#18181B';
        ctx.fillStyle = '#FF5D8F';
        ctx.beginPath(); ctx.moveTo(250, 235); ctx.lineTo(550, 235); ctx.quadraticCurveTo(550, 455, 400, 455); ctx.quadraticCurveTo(250, 455, 250, 235); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#78350F'; ctx.beginPath(); ctx.ellipse(400, 235, 150, 28, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FEF08A'; copyCanvasRoundRect(ctx, 308, 305, 184, 72, 16); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#18181B'; ctx.font = 'bold 34px Fredoka, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('COFFEE', 400, 353); ctx.textAlign = 'left';
      }],
      ['space-vocab.png', (ctx, W, H) => {
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, '#0F172A'); g.addColorStop(1, '#312E81');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 65; i++) {
          ctx.fillStyle = i % 5 === 0 ? '#FDE047' : '#FFFFFF';
          ctx.beginPath(); ctx.arc((i * 137) % W, (i * 97) % H, (i % 3) + 1.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#F59E0B'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(410, 300, 92, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#FDE68A'; ctx.lineWidth = 18;
        ctx.beginPath(); ctx.ellipse(410, 300, 178, 42, -0.26, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.arc(170, 210, 48, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FB7185'; ctx.beginPath(); ctx.arc(640, 185, 36, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 48px Fredoka, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('SPACE EXPLORERS', 400, 500);
        ctx.fillStyle = '#93C5FD'; ctx.font = 'bold 20px Nunito, sans-serif';
        ctx.fillText('PLANET  •  ORBIT  •  GALAXY  •  ASTRONAUT', 400, 540);
        ctx.textAlign = 'left';
      }],
      ['classroom-rules.png', (ctx, W, H) => {
        ctx.fillStyle = '#FAF7F2'; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = '#18181B'; ctx.lineWidth = 8;
        const colors = ['#FF5D8F', '#FF8C42', '#2ECC71', '#38A3F1'];
        const rules = ['LISTEN KINDLY', 'SPEAK ENGLISH', 'RAISE YOUR HAND', 'HELP YOUR TEAM'];
        rules.forEach((txt, i) => {
          const x = i % 2 === 0 ? 48 : 416;
          const y = i < 2 ? 120 : 350;
          ctx.fillStyle = '#18181B'; copyCanvasRoundRect(ctx, x + 6, y + 6, 336, 190, 22); ctx.fill();
          ctx.fillStyle = colors[i]; copyCanvasRoundRect(ctx, x, y, 336, 190, 22); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(x + 48, y + 50, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#18181B'; ctx.font = 'bold 26px Fredoka, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(String(i + 1), x + 48, y + 59);
          ctx.fillText(txt, x + 168, y + 132);
          ctx.textAlign = 'left';
        });
        ctx.fillStyle = '#18181B'; ctx.font = 'bold 38px Fredoka, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('OUR CLASSROOM RULES', 400, 74); ctx.textAlign = 'left';
      }]
    ];

    const cv = makeCanvas(800, 600);
    const ctx = cv.getContext('2d');
    const out = [];
    for (let i = 0; i < specs.length; i++) {
      const [name, fn] = specs[i];
      ctx.clearRect(0, 0, 800, 600);
      fn(ctx, 800, 600);
      const blob = await canvasToBlob(cv, 'image/png');
      out.push({ name, blob, mime: 'image/png' });
    }
    return out;
  }

  /* ---------------- TRAY & BLOB IMAGE MANAGEMENT ---------------- */
  const activeItem = () => state.items.find((i) => i.id === state.activeId) || null;

  function revokeItemUrls(item) {
    if (!item) return;
    if (item.url) { try { URL.revokeObjectURL(item.url); } catch (_) {} }
    if (item.origUrl && item.origUrl !== item.url) { try { URL.revokeObjectURL(item.origUrl); } catch (_) {} }
    for (const k of imgCache.keys()) {
      if (k.startsWith(`${item.id}@`)) imgCache.delete(k);
    }
  }

  async function getCachedItemImage(item, useOrig = false) {
    const key = useOrig ? `${item.id}@orig` : `${item.id}@${item.rev}`;
    const cached = imgCache.get(key);
    if (cached && cached.complete && cached.naturalWidth > 0) return cached;
    const im = await loadImg(useOrig ? item.origUrl : item.url);
    imgCache.set(key, im);
    return im;
  }

  async function addBlobToTray(blob, name, { mime, origBlob, setActive = true, skipRender = false, existingId } = {}) {
    const finalMime = mime || blob.type || 'image/png';
    const url = URL.createObjectURL(blob);
    const orig = origBlob || blob;
    const origUrl = orig === blob ? url : URL.createObjectURL(orig);
    let im;
    try {
      im = await loadImg(url);
    } catch (err) {
      URL.revokeObjectURL(url);
      if (origUrl !== url) URL.revokeObjectURL(origUrl);
      throw err;
    }
    const item = {
      id: existingId || nextId('im'),
      name: name || 'image.png',
      blob,
      origBlob: orig,
      url,
      origUrl,
      w: im.naturalWidth || im.width || 1,
      h: im.naturalHeight || im.height || 1,
      bytes: blob.size || 0,
      mime: finalMime,
      rev: 1
    };
    imgCache.set(`${item.id}@1`, im);
    if (origUrl === url) imgCache.set(`${item.id}@orig`, im);
    state.items.push(item);
    if (!state.gifFrameIds.includes(item.id)) state.gifFrameIds.push(item.id);
    if (!state.collageOrder.includes(item.id)) state.collageOrder.push(item.id);
    state.batchDirty = true;
    state.gifDirty = true;

    if (!skipRender) {
      if (setActive) await selectActiveItem(item.id);
      else {
        renderTray();
        updateHeaderInfo();
      }
      scheduleQueueSave();
    }
    return item;
  }

  async function selectActiveItem(id) {
    const item = state.items.find((x) => x.id === id);
    if (!item) return;
    state.activeId = id;
    state.historyGen++;
    const im = await getCachedItemImage(item, false);
    const origIm = await getCachedItemImage(item, true);

    state.workCanvas.width = im.naturalWidth || im.width;
    state.workCanvas.height = im.naturalHeight || im.height;
    state.workCanvas.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0);

    state.origCanvas.width = origIm.naturalWidth || origIm.width;
    state.origCanvas.height = origIm.naturalHeight || origIm.height;
    state.origCanvas.getContext('2d', { willReadFrequently: true }).drawImage(origIm, 0, 0);

    state.adj = defaultAdj();
    state.activePreset = 'original';
    revokeDrawLayerUrls(state.drawLayers);
    state.drawLayers = [];
    state.selectedLayerId = null;
    invalidateCutoutPreview();
    state.quickShowOriginal = false;
    state.b64ItemKey = '';
    if ($('b64Out')) $('b64Out').value = '';
    if ($('inspCompare')) $('inspCompare').innerHTML = '';

    // Reset history with initial item Blob (no re-encode needed!)
    state.history = [{ blob: item.blob, mime: item.mime || item.blob.type || 'image/png', bytes: item.blob.size || 0 }];
    state.historyIdx = 0;
    state.historyBytes = item.blob.size || 0;
    updateUndoBtns();

    syncResizeInputs();
    syncAdjSlidersUI();
    updateHeaderInfo();
    renderTray();
    renderActiveView();
  }

  function clearHistory() {
    state.historyGen++;
    state.history = [];
    state.historyIdx = -1;
    state.historyBytes = 0;
    updateUndoBtns();
  }

  async function commitWorkCanvasToHistory(saveBlobOpt) {
    const it = activeItem();
    if (!it) return;
    const gen = state.historyGen;
    const blob = saveBlobOpt || (await canvasToBlob(state.workCanvas, 'image/png'));
    if (gen !== state.historyGen || activeItem() !== it) return;

    // Truncate redo tail
    if (state.historyIdx < state.history.length - 1) {
      const removed = state.history.splice(state.historyIdx + 1);
      for (let i = 0; i < removed.length; i++) state.historyBytes -= removed[i].bytes;
    }
    const entry = { blob, mime: blob.type || it.mime || 'image/png', bytes: blob.size || 0 };
    state.history.push(entry);
    state.historyBytes += entry.bytes;
    while ((state.history.length > MAX_HISTORY_STEPS || state.historyBytes > MAX_HISTORY_BYTES) && state.history.length > 2) {
      const dropped = state.history.shift();
      state.historyBytes -= dropped.bytes;
    }
    state.historyIdx = state.history.length - 1;
    updateUndoBtns();
    applyBlobToActiveItem(it, blob);
  }

  function applyBlobToActiveItem(it, blob) {
    const oldUrl = it.url;
    const newUrl = URL.createObjectURL(blob);
    it.blob = blob;
    it.mime = blob.type || it.mime || 'image/png';
    it.url = newUrl;
    it.w = state.workCanvas.width;
    it.h = state.workCanvas.height;
    it.bytes = blob.size || 0;
    it.rev++;
    if (oldUrl && oldUrl !== it.origUrl) {
      try { URL.revokeObjectURL(oldUrl); } catch (_) {}
    }
    for (const k of imgCache.keys()) {
      if (k.startsWith(`${it.id}@`) && !k.endsWith('@orig')) imgCache.delete(k);
    }
    state.batchDirty = true;
    state.gifDirty = true;
    invalidateCutoutPreview();
    updateHeaderInfo();
    patchTrayItem(it);
    scheduleQueueSave();
  }

  async function restoreHistory(idx) {
    if (idx < 0 || idx >= state.history.length) return;
    const it = activeItem();
    if (!it) return;
    state.historyIdx = idx;
    const entry = state.history[idx];
    const tmpUrl = URL.createObjectURL(entry.blob);
    try {
      const im = await loadImg(tmpUrl);
      state.workCanvas.width = im.naturalWidth;
      state.workCanvas.height = im.naturalHeight;
      state.workCanvas.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0);
      applyBlobToActiveItem(it, entry.blob);
      syncResizeInputs();
      updateUndoBtns();
      renderActiveView();
    } finally {
      URL.revokeObjectURL(tmpUrl);
    }
  }

  function updateUndoBtns() {
    $('btnUndo').disabled = state.historyIdx <= 0;
    $('btnRedo').disabled = state.historyIdx >= state.history.length - 1;
  }

  function updateHeaderInfo() {
    const count = state.items.length;
    $('queueCountBadge').textContent = `${count} Image${count === 1 ? '' : 's'}`;
    $('clearQueueBtn').disabled = count === 0;
    $('saveQueueLibraryBtn').disabled = count === 0;
    if ($('quickSaveCopyBtn')) $('quickSaveCopyBtn').disabled = count === 0;
    if ($('quickSaveLibBtn')) $('quickSaveLibBtn').disabled = count === 0;
    if ($('quickDownloadBtn')) $('quickDownloadBtn').disabled = count === 0;
    if ($('quickBeforeBtn')) $('quickBeforeBtn').disabled = count === 0;

    const it = activeItem();
    if (!it) {
      $('hdrInfo').textContent = 'No image loaded';
      $('estFileSize').textContent = 'Est. —';
      $('quickStatDim').textContent = '— × —';
      $('quickStatRatio').textContent = '—:—';
      $('quickStatSize').textContent = '0 B';
      return;
    }
    const g = gcd(it.w, it.h);
    const ratio = `${Math.round(it.w / g)}:${Math.round(it.h / g)}`;
    $('hdrInfo').textContent = `${it.name} • ${it.w}×${it.h}px (${ratio}) • ${formatBytes(it.bytes)}`;
    $('estFileSize').textContent = `Current: ${formatBytes(it.bytes)}`;
    $('quickStatDim').textContent = `${it.w}×${it.h}`;
    $('quickStatRatio').textContent = ratio;
    $('quickStatSize').textContent = formatBytes(it.bytes);
  }

  function renderTray() {
    const box = $('trayList');
    if (!state.items.length) {
      box.innerHTML = `<span class="text-xs font-semibold text-ink-muted px-2">Drop images or click Sample to begin.</span>`;
      updateHeaderInfo();
      return;
    }
    box.innerHTML = state.items
      .map(
        (it) => `
      <div class="iw-tray-item ${it.id === state.activeId ? 'active' : ''}" data-tid="${escapeHtml(it.id)}" title="${escapeHtml(it.name)} (${it.w}×${it.h})">
        <img src="${it.url}" alt="${escapeHtml(it.name)}" />
        <button type="button" class="iw-tray-del" data-tdel="${escapeHtml(it.id)}" aria-label="Remove ${escapeHtml(it.name)}">&times;</button>
        <span class="iw-tray-dim">${it.w}×${it.h}</span>
      </div>`
      )
      .join('');
    updateHeaderInfo();
  }

  function patchTrayItem(it) {
    const tile = $('trayList').querySelector(`[data-tid="${CSS.escape(it.id)}"]`);
    if (!tile) { renderTray(); return; }
    const img = tile.querySelector('img');
    if (img) img.src = it.url;
    const dim = tile.querySelector('.iw-tray-dim');
    if (dim) dim.textContent = `${it.w}×${it.h}`;
    tile.title = `${it.name} (${it.w}×${it.h})`;
  }

  async function clearAllImages() {
    for (let i = 0; i < state.items.length; i++) revokeItemUrls(state.items[i]);
    state.items = [];
    state.activeId = null;
    state.collageOrder = [];
    state.gifFrameIds = [];
    revokeDrawLayerUrls(state.drawLayers);
    state.drawLayers = [];
    state.selectedLayerId = null;
    invalidateCutoutPreview();
    state.extractedPalette = [];
    state.paletteItemKey = '';
    state.batchDirty = true;
    state.gifDirty = true;
    state.workCanvas.width = 0;
    state.workCanvas.height = 0;
    state.origCanvas.width = 0;
    state.origCanvas.height = 0;
    clearHistory();
    await saveQueueToIDB();
    renderTray();
    renderActiveView();
    if (state.appMode === 'custom' && state.activeTab === 'batch') renderBatchQueue();
    if (state.appMode === 'custom' && state.activeTab === 'gif') renderGifFrameList();
  }

  async function handleFiles(fileList) {
    const all = Array.from(fileList || []);
    const pdfs = all.filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
    const imgs = all.filter((f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|bmp)$/i.test(f.name));

    if (!imgs.length && !pdfs.length) {
      toast('Drop image files (PNG, JPG, WebP, GIF, SVG) or a PDF.', 'warn');
      return;
    }

    if (imgs.length) {
      showProgress('Loading Images', `Adding ${imgs.length} file(s)...`, 20);
      try {
        let firstId = null;
        for (let i = 0; i < imgs.length; i++) {
          const f = imgs[i];
          const item = await addBlobToTray(f, f.name, { mime: f.type || 'image/png', skipRender: true });
          if (i === 0) firstId = item.id;
          showProgress('Loading Images', f.name, 20 + ((i + 1) / imgs.length) * 70);
        }
        await saveQueueToIDB();
        if (firstId) await selectActiveItem(firstId);
        renderTray();
        if (state.appMode === 'custom' && state.activeTab === 'batch') renderBatchQueue();
        if (state.appMode === 'custom' && state.activeTab === 'gif') renderGifFrameList();
        toast(`Loaded ${imgs.length} image(s) into tray!`, 'success');
        playSfx('success');
      } catch (err) {
        toast('Failed to read image: ' + (err?.message || err), 'error');
      } finally {
        hideProgress();
      }
    }

    if (pdfs.length) {
      setPdfFile(pdfs[0]);
      setAppMode('custom');
      switchTab('batch');
      setBatchSubTab('pdf');
      toast(`Loaded PDF "${pdfs[0].name}" — click Extract PDF Pages.`, 'info');
    }
  }

  /* ---------------- PIXEL FILTER & CONVOLUTION ENGINE ---------------- */
  function applyConvolve3x3(data, W, H, kernel, strength = 1) {
    const src = new Uint8ClampedArray(data);
    const invS = 1 - strength;
    const k0 = kernel[0], k1 = kernel[1], k2 = kernel[2];
    const k3 = kernel[3], k4 = kernel[4], k5 = kernel[5];
    const k6 = kernel[6], k7 = kernel[7], k8 = kernel[8];
    const stride = W * 4;
    for (let y = 1; y < H - 1; y++) {
      const row = y * stride;
      for (let x = 1; x < W - 1; x++) {
        const idxBase = row + x * 4;
        for (let c = 0; c < 3; c++) {
          const i = idxBase + c;
          const sum =
            src[i - stride - 4] * k0 + src[i - stride] * k1 + src[i - stride + 4] * k2 +
            src[i - 4] * k3 + src[i] * k4 + src[i + 4] * k5 +
            src[i + stride - 4] * k6 + src[i + stride] * k7 + src[i + stride + 4] * k8;
          const v = src[i] * invS + sum * strength;
          data[i] = v < 0 ? 0 : v > 255 ? 255 : v;
        }
      }
    }
  }

  function renderAdjustedCanvas(srcCanvas, targetCanvas, adj, maxEdge = 0) {
    const srcW = srcCanvas.width;
    const srcH = srcCanvas.height;
    if (!srcW || !srcH) return;
    let W = srcW;
    let H = srcH;
    if (maxEdge > 0 && Math.max(srcW, srcH) > maxEdge) {
      const s = maxEdge / Math.max(srcW, srcH);
      W = Math.max(1, Math.round(srcW * s));
      H = Math.max(1, Math.round(srcH * s));
    }
    targetCanvas.width = W;
    targetCanvas.height = H;
    const ctx = targetCanvas.getContext('2d', { willReadFrequently: true });
    ctx.clearRect(0, 0, W, H);
    const cssBlur = adj.blur > 0 ? `blur(${adj.blur}px) ` : '';
    const cssHue = adj.hue !== 0 ? `hue-rotate(${adj.hue}deg)` : '';
    ctx.filter = (cssBlur + cssHue).trim() || 'none';
    ctx.drawImage(srcCanvas, 0, 0, W, H);
    ctx.filter = 'none';

    if (adj.pixelate > 1) {
      const ps = Math.max(2, Math.round(adj.pixelate));
      const sw = Math.max(1, Math.round(W / ps));
      const sh = Math.max(1, Math.round(H / ps));
      adjScratchCanvas.width = sw;
      adjScratchCanvas.height = sh;
      adjScratchCanvas.getContext('2d').drawImage(targetCanvas, 0, 0, sw, sh);
      ctx.clearRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(adjScratchCanvas, 0, 0, W, H);
      ctx.imageSmoothingEnabled = true;
    }

    const needsPx =
      adj.brightness || adj.contrast || adj.saturation || adj.temp || adj.tint ||
      adj.fade || adj.grain || adj.posterize || adj.threshold || adj.invert ||
      adj.sharpen || adj.sketch || adj.emboss;

    if (needsPx) {
      const id = ctx.getImageData(0, 0, W, H);
      const d = id.data;
      const bOff = (adj.brightness || 0) * 2.55;
      const cVal = (adj.contrast || 0) * 2.55;
      const cFac = (259 * (cVal + 255)) / (255 * (259 - cVal));
      const sat = 1 + (adj.saturation || 0) / 100;
      const tmp = (adj.temp || 0) * 0.7;
      const tnt = (adj.tint || 0) * 0.6;
      const fade = (adj.fade || 0) * 0.6;
      const grn = (adj.grain || 0) * 1.1;
      const post = adj.posterize > 1 ? Math.round(adj.posterize) : 0;
      const postStep = post > 1 ? 255 / (post - 1) : 0;
      const thr = adj.threshold || 0;
      const inv = !!adj.invert;

      for (let i = 0; i < d.length; i += 4) {
        let r = d[i] + bOff + tmp + tnt * 0.5;
        let g = d[i + 1] + bOff - tnt * 0.6;
        let b = d[i + 2] + bOff - tmp + tnt * 0.5;
        r = cFac * (r - 128) + 128;
        g = cFac * (g - 128) + 128;
        b = cFac * (b - 128) + 128;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        r = lum + (r - lum) * sat;
        g = lum + (g - lum) * sat;
        b = lum + (b - lum) * sat;
        if (fade > 0) {
          r += fade * (1 - r / 255);
          g += fade * (1 - g / 255);
          b += fade * (1 - b / 255);
        }
        if (postStep > 0) {
          r = Math.round(r / postStep) * postStep;
          g = Math.round(g / postStep) * postStep;
          b = Math.round(b / postStep) * postStep;
        }
        if (grn > 0) {
          const n = (Math.random() - 0.5) * grn;
          r += n; g += n; b += n;
        }
        if (thr > 0) {
          const v = (0.299 * r + 0.587 * g + 0.114 * b) >= thr ? 255 : 0;
          r = g = b = v;
        }
        if (inv) { r = 255 - r; g = 255 - g; b = 255 - b; }
        d[i] = r < 0 ? 0 : r > 255 ? 255 : r;
        d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
        d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
      }

      if (adj.sharpen > 0) applyConvolve3x3(d, W, H, [0, -1, 0, -1, 5, -1, 0, -1, 0], adj.sharpen / 100);
      if (adj.emboss) applyConvolve3x3(d, W, H, [-2, -1, 0, -1, 1, 1, 0, 1, 2], 0.9);
      if (adj.sketch) {
        applyConvolve3x3(d, W, H, [-1, -1, -1, -1, 8, -1, -1, -1, -1], 1);
        for (let i = 0; i < d.length; i += 4) {
          const gray = 255 - Math.min(255, (d[i] + d[i + 1] + d[i + 2]) / 1.2);
          d[i] = d[i + 1] = d[i + 2] = gray;
        }
      }
      ctx.putImageData(id, 0, 0);
    }

    if (adj.vignette > 0) {
      const rad = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.28, W / 2, H / 2, Math.max(W, H) * 0.72);
      rad.addColorStop(0, 'rgba(0,0,0,0)');
      rad.addColorStop(1, `rgba(0,0,0,${(adj.vignette / 100) * 0.82})`);
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, W, H);
    }
  }

  /* ---------------- HISTOGRAM ---------------- */
  function drawHistogram(cv) {
    const hc = $('histCanvas');
    const hctx = hc.getContext('2d');
    const W = hc.width, H = hc.height;
    const histBg = getComputedStyle(document.documentElement).getPropertyValue('--iw-hist-bg').trim() || '#0F172A';
    hctx.fillStyle = histBg;
    hctx.fillRect(0, 0, W, H);
    if (!cv.width || !cv.height) return;
    const tw = 160;
    const th = Math.max(1, Math.round((tw * cv.height) / cv.width));
    histScratchCanvas.width = tw;
    histScratchCanvas.height = th;
    const sctx = histScratchCanvas.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(cv, 0, 0, tw, th);
    const d = sctx.getImageData(0, 0, tw, th).data;
    const bins = 64;
    const bR = new Uint32Array(bins), bG = new Uint32Array(bins), bB = new Uint32Array(bins);
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 20) continue;
      bR[d[i] >> 2]++;
      bG[d[i + 1] >> 2]++;
      bB[d[i + 2] >> 2]++;
    }
    let mx = 1;
    for (let i = 0; i < bins; i++) {
      if (bR[i] > mx) mx = bR[i];
      if (bG[i] > mx) mx = bG[i];
      if (bB[i] > mx) mx = bB[i];
    }
    const drawCh = (arr, col) => {
      hctx.fillStyle = col;
      hctx.beginPath();
      hctx.moveTo(0, H);
      for (let i = 0; i < bins; i++) hctx.lineTo((i / (bins - 1)) * W, H - (arr[i] / mx) * (H - 6));
      hctx.lineTo(W, H);
      hctx.closePath();
      hctx.fill();
    };
    hctx.globalCompositeOperation = 'lighter';
    drawCh(bR, 'rgba(239,68,68,0.55)');
    drawCh(bG, 'rgba(34,197,94,0.55)');
    drawCh(bB, 'rgba(56,163,241,0.55)');
    hctx.globalCompositeOperation = 'source-over';
  }

  /* ---------------- QUICK MODE ---------------- */
  function populateQuickActions() {
    const task = $('quickTaskSelect').value;
    const list = QUICK_TASKS[task] || QUICK_TASKS.optimize;
    $('quickActionSelect').innerHTML = list.map((a) => `<option value="${a.id}">${escapeHtml(a.label)}</option>`).join('');
  }

  function scheduleQuickRender() {
    if (quickRaf) return;
    quickRaf = requestAnimationFrame(() => {
      quickRaf = 0;
      renderQuickPreview();
    });
  }

  function renderQuickPreview() {
    const cv = $('quickPreviewCanvas');
    const frame = $('quickPreviewFrame');
    const empty = $('quickEmptyState');
    const wrap = $('quickStageWrap');
    const W = state.workCanvas.width;
    const H = state.workCanvas.height;

    if (!activeItem() || !W || !H) {
      frame.classList.add('hidden');
      empty.classList.remove('hidden');
      return;
    }
    frame.classList.remove('hidden');
    empty.classList.add('hidden');

    const src = state.quickShowOriginal ? state.origCanvas : state.workCanvas;
    if (state.quickShowOriginal || !hasNonDefaultAdj(state.adj)) {
      cv.width = src.width;
      cv.height = src.height;
      cv.getContext('2d').drawImage(src, 0, 0);
    } else {
      const cap = src.width * src.height > PREVIEW_PIXEL_THRESHOLD ? PREVIEW_MAX_EDGE : 0;
      renderAdjustedCanvas(src, cv, state.adj, cap);
    }

    const maxW = Math.max(220, wrap.clientWidth - 48);
    const maxH = Math.max(180, wrap.clientHeight - 44);
    const scale = Math.min(1, maxW / src.width, maxH / src.height);
    cv.style.width = `${Math.round(src.width * scale)}px`;
    cv.style.height = `${Math.round(src.height * scale)}px`;
    $('quickBeforeBtn').classList.toggle('iw-btn-active', state.quickShowOriginal);
  }

  function resizeCanvasToFit(src, maxW, maxH, { mode = 'maxW', size = 1200, padColor = '#FFFFFF' } = {}) {
    const sw = src.width, sh = src.height;
    let tw = sw, th = sh;
    if (mode === 'maxW') {
      if (sw > size) { th = Math.round(sh * (size / sw)); tw = size; }
    } else if (mode === 'squareContain') {
      tw = size; th = size;
    }
    const out = makeCanvas(tw, th);
    const ctx = out.getContext('2d');
    if (mode === 'squareContain') {
      ctx.fillStyle = padColor;
      ctx.fillRect(0, 0, tw, th);
      const s = Math.min(tw / sw, th / sh);
      ctx.drawImage(src, (tw - sw * s) / 2, (th - sh * s) / 2, sw * s, sh * s);
    } else {
      ctx.drawImage(src, 0, 0, tw, th);
    }
    return out;
  }

  async function runQuickAction() {
    const task = $('quickTaskSelect').value;
    const action = $('quickActionSelect').value;

    if (action === 'pdf2img') {
      setAppMode('custom');
      switchTab('batch');
      setBatchSubTab('pdf');
      return;
    }

    const it = activeItem();
    if (!it) {
      toast('Load an image first (drop a file or click Sample).', 'warn');
      return;
    }

    state.quickShowOriginal = false;

    if (task === 'optimize') {
      const cfg = {
        webp1200: { mode: 'maxW', size: 1200, mime: 'image/webp', q: 0.78, label: 'WebP Small' },
        whatsapp: { mode: 'maxW', size: 1280, mime: 'image/jpeg', q: 0.76, label: 'WhatsApp HD' },
        square1080: { mode: 'squareContain', size: 1080, mime: 'image/jpeg', q: 0.86, label: 'Square 1080' },
        icon256: { mode: 'squareContain', size: 256, mime: 'image/png', q: 0.92, label: 'Icon 256' }
      }[action];
      if (!cfg) return;
      const base = hasNonDefaultAdj(state.adj) ? (() => { const t = makeCanvas(); renderAdjustedCanvas(state.workCanvas, t, state.adj); return t; })() : state.workCanvas;
      let out = resizeCanvasToFit(base, cfg.size, cfg.size, cfg);
      if (cfg.mime === 'image/jpeg') out = flattenOntoBg(out, '#FFFFFF');
      replaceWorkCanvas(out);
      state.adj = defaultAdj();
      state.activePreset = 'original';
      const blob = await canvasToBlob(out, cfg.mime, cfg.q);
      it.mime = cfg.mime;
      await commitWorkCanvasToHistory(blob);
      syncResizeInputs();
      syncAdjSlidersUI();
      $('quickResultBadge').textContent = `${cfg.label} • ${formatBytes(blob.size)}`;
      renderQuickPreview();
      toast(`Optimized: ${out.width}×${out.height}px (${formatBytes(blob.size)})`, 'success');
      playSfx('success');
      return;
    }

    if (task === 'filter') {
      const p = FILTER_PRESETS.find((x) => x.id === action);
      if (!p) return;
      state.adj = { ...defaultAdj(), ...p.adj };
      state.activePreset = p.id;
      syncAdjSlidersUI();
      $('quickResultBadge').textContent = p.name;
      renderQuickPreview();
      toast(`Applied "${p.name}" preset — click Download or switch to Custom to fine-tune.`, 'success');
      playSfx('click');
      return;
    }

    if (task === 'cutout') {
      if (action === 'ai') {
        await runAiBackgroundRemoval();
        $('quickResultBadge').textContent = 'AI Cutout';
        renderQuickPreview();
        return;
      }
      if (action === 'sticker') {
        const res = addStickerOutline(state.workCanvas, '#FFFFFF', 10);
        replaceWorkCanvas(res);
        it.mime = 'image/png';
        await commitWorkCanvasToHistory();
        syncResizeInputs();
        $('quickResultBadge').textContent = 'Sticker Contour';
        renderQuickPreview();
        toast('Added die-cut white sticker contour!', 'success');
        playSfx('success');
        return;
      }
      const res = computeCutoutCanvas(action === 'chromaFlood', action === 'chromaFlood' ? '#FFFFFF' : $('bgKeyColor').value);
      replaceWorkCanvas(res);
      it.mime = 'image/png';
      await commitWorkCanvasToHistory();
      $('quickResultBadge').textContent = 'BG Removed';
      renderQuickPreview();
      toast('Background removed! Open Custom → Cutout to tweak tolerance.', 'success');
      playSfx('success');
      return;
    }

    if (task === 'transform') {
      if (action === 'rotR') rotateWork(Math.PI / 2);
      else if (action === 'rotL') rotateWork(-Math.PI / 2);
      else if (action === 'flipH') flipWork(true, false);
      else if (action === 'trim') trimWork();
      $('quickResultBadge').textContent = 'Transformed';
      renderQuickPreview();
      return;
    }

    if (task === 'create') {
      if (action === 'pdf' || action === 'ico') {
        $('expFmt').value = action;
        await exportSingleStudio();
        $('quickResultBadge').textContent = action === 'pdf' ? 'Saved PDF' : 'Saved ICO';
      } else if (action === 'flashcard') {
        setAppMode('custom');
        switchTab('collage');
        setCollageSubTab('flashcard');
      }
    }
  }

  /* ---------------- WORKSPACE 1: STUDIO ---------------- */
  function scheduleStudioRender(liveDrag = false) {
    if (state.appMode !== 'custom' || state.activeTab !== 'studio') return;
    studioLiveFlag = studioLiveFlag || liveDrag;
    if (studioRaf) return;
    studioRaf = requestAnimationFrame(() => {
      const live = studioLiveFlag;
      studioRaf = 0;
      studioLiveFlag = false;
      renderStudio(live);
    });
  }

  function renderStudio(isLiveDrag = false) {
    const cv = $('studioCanvas');
    const wrap = $('studioStageWrap');
    const W = state.workCanvas.width;
    const H = state.workCanvas.height;
    if (!W || !H) {
      cv.width = 0; cv.height = 0;
      $('studioFrame').style.width = '0px';
      $('studioFrame').style.height = '0px';
      return;
    }

    const cap = isLiveDrag && W * H > PREVIEW_PIXEL_THRESHOLD ? PREVIEW_MAX_EDGE : 0;
    if (!hasNonDefaultAdj(state.adj)) {
      cv.width = W; cv.height = H;
      cv.getContext('2d').drawImage(state.workCanvas, 0, 0);
    } else {
      renderAdjustedCanvas(state.workCanvas, cv, state.adj, cap);
    }

    const maxW = Math.max(240, wrap.clientWidth - 52);
    const maxH = Math.max(200, wrap.clientHeight - 48);
    const fitScale = Math.min(1, maxW / W, maxH / H);
    const scale = state.zoom > 0 ? state.zoom : fitScale;
    const dw = Math.round(W * scale);
    const dh = Math.round(H * scale);
    cv.style.width = `${dw}px`;
    cv.style.height = `${dh}px`;
    $('studioFrame').style.width = `${dw}px`;
    $('studioFrame').style.height = `${dh}px`;
    $('stZoomLabel').textContent = state.zoom > 0 ? `${Math.round(scale * 100)}%` : 'Fit';
    $('studioFrame').classList.toggle('iw-checker-bg', state.checkerOn);

    // Before/After split overlay (re-draw orig only when splitOn active)
    const spOv = $('splitOverlay');
    const spDiv = $('splitDivider');
    spOv.classList.toggle('active', state.splitOn);
    spDiv.style.display = state.splitOn ? 'block' : 'none';
    if (state.splitOn) {
      const spCv = $('splitOrigCanvas');
      if (spCv.width !== state.origCanvas.width || spCv.height !== state.origCanvas.height || spCv.dataset.rev !== String(activeItem()?.id || '')) {
        spCv.width = state.origCanvas.width;
        spCv.height = state.origCanvas.height;
        spCv.getContext('2d').drawImage(state.origCanvas, 0, 0);
        spCv.dataset.rev = String(activeItem()?.id || '');
      }
      spCv.style.width = `${dw}px`;
      spCv.style.height = `${dh}px`;
      spOv.style.clipPath = `inset(0 ${(1 - state.splitRatio) * 100}% 0 0)`;
      spDiv.style.left = `${state.splitRatio * 100}%`;
    }

    drawHistogram(cv);
    updateCropBoxGeometry();
  }

  function syncResizeInputs() {
    $('rszW').value = state.workCanvas.width || '';
    $('rszH').value = state.workCanvas.height || '';
  }

  function syncAdjSlidersUI() {
    for (let i = 0; i < ADJ_DEFS.length; i++) {
      const d = ADJ_DEFS[i];
      const sl = $(`adj_${d.key}`);
      const vl = $(`adjv_${d.key}`);
      if (sl) sl.value = state.adj[d.key];
      if (vl) vl.textContent = String(state.adj[d.key]);
    }
    const chips = $('filterPresetGrid').children;
    for (let i = 0; i < chips.length; i++) {
      chips[i].classList.toggle('active', chips[i].dataset.preset === state.activePreset);
    }
  }

  function buildStudioControlsUI() {
    $('filterPresetGrid').innerHTML = FILTER_PRESETS.map(
      (p) => `<button type="button" class="iw-filter-chip ${p.id === 'original' ? 'active' : ''}" data-preset="${p.id}">${escapeHtml(p.name)}</button>`
    ).join('');

    $('batFilter').innerHTML = FILTER_PRESETS.map(
      (p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`
    ).join('');

    $('adjSlidersBox').innerHTML = ADJ_DEFS.map(
      (d) => `
      <div>
        <div class="flex justify-between text-[10.5px] font-bold"><span>${escapeHtml(d.label)}</span><span id="adjv_${d.key}" class="font-mono">${d.def}</span></div>
        <input id="adj_${d.key}" data-adj="${d.key}" type="range" min="${d.min}" max="${d.max}" step="${d.step}" value="${d.def}" class="w-full" />
      </div>`
    ).join('');
  }

  function transformWork(fn) {
    if (!state.workCanvas.width) return;
    const out = fn(state.workCanvas);
    if (!out || out === state.workCanvas) return;
    replaceWorkCanvas(out);
    commitWorkCanvasToHistory();
    syncResizeInputs();
    renderActiveView();
    playSfx('click');
  }

  function rotateWork(rad) {
    transformWork((c) => {
      const o = makeCanvas(c.height, c.width);
      const x = o.getContext('2d');
      x.translate(o.width / 2, o.height / 2);
      x.rotate(rad);
      x.drawImage(c, -c.width / 2, -c.height / 2);
      return o;
    });
  }

  function flipWork(horiz, vert) {
    transformWork((c) => {
      const o = makeCanvas(c.width, c.height);
      const x = o.getContext('2d');
      x.translate(horiz ? o.width : 0, vert ? o.height : 0);
      x.scale(horiz ? -1 : 1, vert ? -1 : 1);
      x.drawImage(c, 0, 0);
      return o;
    });
  }

  function trimWork() {
    transformWork((c) => {
      const W = c.width, H = c.height;
      const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
      const bgR = d[0], bgG = d[1], bgB = d[2], bgA = d[3];
      let minX = W, minY = H, maxX = 0, maxY = 0, found = false;
      for (let y = 0; y < H; y++) {
        const row = y * W;
        for (let x = 0; x < W; x++) {
          const i = (row + x) * 4;
          if (Math.abs(d[i] - bgR) >= 16 || Math.abs(d[i + 1] - bgG) >= 16 || Math.abs(d[i + 2] - bgB) >= 16 || Math.abs(d[i + 3] - bgA) >= 24) {
            found = true;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (!found || (minX === 0 && minY === 0 && maxX === W - 1 && maxY === H - 1)) {
        toast('No outer border detected to trim.', 'info');
        return c;
      }
      const o = makeCanvas(maxX - minX + 1, maxY - minY + 1);
      o.getContext('2d').drawImage(c, minX, minY, o.width, o.height, 0, 0, o.width, o.height);
      toast(`Trimmed to ${o.width}×${o.height}px!`, 'success');
      return o;
    });
  }

  /* ---------------- CROP OVERLAY & CORNER HANDLES ---------------- */
  function setCropActive(active) {
    state.cropActive = active;
    $('cropOverlay').classList.toggle('active', active);
    $('btnApplyCrop').disabled = !active;
    const btn = $('btnToggleCrop');
    btn.innerHTML = active
      ? '<i data-lucide="x" class="w-3 h-3"></i><span>Cancel</span>'
      : '<i data-lucide="crop" class="w-3 h-3"></i><span>Start Crop</span>';
    refreshIcons(btn);
    if (active) enforceCropAspect();
    updateCropBoxGeometry();
  }

  function updateCropBoxGeometry() {
    if (!state.cropActive) { $('cropDimLabel').textContent = ''; return; }
    const box = $('cropBox');
    box.style.left = `${state.crop.x * 100}%`;
    box.style.top = `${state.crop.y * 100}%`;
    box.style.width = `${state.crop.w * 100}%`;
    box.style.height = `${state.crop.h * 100}%`;
    const cw = Math.round(state.crop.w * state.workCanvas.width);
    const ch = Math.round(state.crop.h * state.workCanvas.height);
    $('cropDimLabel').textContent = `${cw}×${ch}`;
  }

  function enforceCropAspect(anchorHandle = '') {
    const ar = parseFloat($('cropAspect').value);
    if (!ar || !state.workCanvas.width) return;
    const imgAR = state.workCanvas.width / state.workCanvas.height;
    const normAR = ar / imgAR;
    const rightEdge = state.crop.x + state.crop.w;
    const bottomEdge = state.crop.y + state.crop.h;
    let w = state.crop.w;
    let h = w / normAR;
    if (h > 0.96) { h = 0.96; w = h * normAR; }
    if (w > 0.96) { w = 0.96; h = w / normAR; }
    state.crop.w = Math.max(0.06, w);
    state.crop.h = Math.max(0.06, h);
    if (anchorHandle.includes('w')) state.crop.x = rightEdge - state.crop.w;
    if (anchorHandle.includes('n')) state.crop.y = bottomEdge - state.crop.h;
    state.crop.x = Math.min(1 - state.crop.w, Math.max(0, state.crop.x));
    state.crop.y = Math.min(1 - state.crop.h, Math.max(0, state.crop.y));
  }

  /* ---------------- SINGLE IMAGE EXPORT (PNG/JPG/WebP/ICO/PDF) ---------------- */
  async function buildIcoBlobFromCanvas(cv, size = 64) {
    const tc = makeCanvas(size, size);
    const ctx = tc.getContext('2d');
    const s = Math.min(size / cv.width, size / cv.height);
    ctx.drawImage(cv, (size - cv.width * s) / 2, (size - cv.height * s) / 2, cv.width * s, cv.height * s);
    const pngBlob = await canvasToBlob(tc, 'image/png');
    const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
    const buf = new ArrayBuffer(22 + pngBytes.byteLength);
    const dv = new DataView(buf);
    dv.setUint16(0, 0, true); dv.setUint16(2, 1, true); dv.setUint16(4, 1, true);
    dv.setUint8(6, size >= 256 ? 0 : size); dv.setUint8(7, size >= 256 ? 0 : size);
    dv.setUint8(8, 0); dv.setUint8(9, 0);
    dv.setUint16(10, 1, true); dv.setUint16(12, 32, true);
    dv.setUint32(14, pngBytes.byteLength, true);
    dv.setUint32(18, 22, true);
    new Uint8Array(buf, 22).set(pngBytes);
    return new Blob([buf], { type: 'image/x-icon' });
  }

  async function exportCanvasAsPdf(cv, filename) {
    let PDFLib;
    try { PDFLib = await ensurePDFLib(); } catch (_) {
      toast('Could not load pdf-lib CDN. Check your internet connection.', 'error');
      return;
    }
    const { PDFDocument } = PDFLib;
    const doc = await PDFDocument.create();
    const pngBlob = await canvasToBlob(cv, 'image/png');
    const emb = await doc.embedPng(new Uint8Array(await pngBlob.arrayBuffer()));
    const land = emb.width > emb.height;
    const pw = land ? 841.89 : 595.28;
    const ph = land ? 595.28 : 841.89;
    const pad = 28;
    const s = Math.min((pw - pad * 2) / emb.width, (ph - pad * 2) / emb.height);
    const p = doc.addPage([pw, ph]);
    p.drawImage(emb, { x: (pw - emb.width * s) / 2, y: (ph - emb.height * s) / 2, width: emb.width * s, height: emb.height * s });
    downloadBlob(new Blob([await doc.save()], { type: 'application/pdf' }), filename);
  }

  function renderAdjustedExportCanvas() {
    if (!hasNonDefaultAdj(state.adj)) return state.workCanvas;
    const out = makeCanvas();
    renderAdjustedCanvas(state.workCanvas, out, state.adj, 0);
    return out;
  }

  async function exportSingleStudio() {
    const it = activeItem();
    if (!it) { toast('Load an image first.', 'warn'); return; }
    const src = renderAdjustedExportCanvas();
    const fmt = $('expFmt').value;
    const q = Math.max(0.2, Math.min(1, (parseFloat($('expSingleQual').value) || 90) / 100));
    const base = sanitizeName(it.name);

    if (fmt === 'ico') {
      downloadBlob(await buildIcoBlobFromCanvas(src, 64), `${base}.ico`);
      playSfx('success');
      toast(`Exported ${base}.ico`, 'success');
      return;
    }
    if (fmt === 'pdf') {
      await exportCanvasAsPdf(src, `${base}.pdf`);
      playSfx('success');
      toast(`Exported ${base}.pdf`, 'success');
      return;
    }

    const mime = fmt === 'png' ? 'image/png' : fmt === 'webp' ? 'image/webp' : 'image/jpeg';
    let target = src;
    if (fmt === 'jpeg') {
      target = makeCanvas(src.width, src.height);
      const bx = target.getContext('2d');
      bx.fillStyle = '#FFFFFF';
      bx.fillRect(0, 0, target.width, target.height);
      bx.drawImage(src, 0, 0);
    }
    const blob = await canvasToBlob(target, mime, q);
    downloadBlob(blob, `${base}.${fmt === 'jpeg' ? 'jpg' : fmt}`);
    $('estFileSize').textContent = `Saved: ${formatBytes(blob.size)}`;
    playSfx('success');
    toast(`Exported ${base}.${fmt === 'jpeg' ? 'jpg' : fmt} (${formatBytes(blob.size)})`, 'success');
  }

  /* ---------------- WORKSPACE 2: DRAW, TEXT, SHAPES & REDACT ---------------- */
  let activeDrawStroke = null;
  let isDrawingLayer = false;

  function renderDrawStampsUI() {
    $('drawStampGrid').innerHTML = DRAW_STAMPS.map(
      (s, idx) => `<button type="button" class="iw-filter-chip !text-[10px]" data-dst="${idx}" style="color:${s.color};border-color:${s.color};">${escapeHtml(s.label)}</button>`
    ).join('');
  }

  function addDrawLayer(layer) {
    const obj = { id: nextId('ly'), ...layer };
    if (obj.type === 'image' && obj.url) retainDrawLayerUrl(obj.url);
    state.drawLayers.push(obj);
    state.selectedLayerId = obj.id;
    setDrawTool('select');
    renderDrawInkCanvas();
    renderDrawOverlayDom();
    playSfx('click');
  }

  function setDrawTool(t) {
    state.drawTool = t;
    $$('#drawToolGrid [data-dtool]').forEach((b) => b.classList.toggle('iw-btn-active', b.dataset.dtool === t));
    const ic = $('drawInkCanvas');
    ic.style.pointerEvents = t === 'select' ? 'none' : 'auto';
    ic.style.cursor = t === 'text' || t === 'bubble' ? 'text' : t === 'select' ? 'default' : 'crosshair';
    $('drawTip').textContent = DRAW_TIPS[t] || '';
  }

  function renderDrawStage() {
    const bcv = $('drawBaseCanvas');
    const icv = $('drawInkCanvas');
    const wrap = $('drawStageWrap');
    const W = state.workCanvas.width;
    const H = state.workCanvas.height;
    if (!W || !H) return;
    bcv.width = W; bcv.height = H;
    bcv.getContext('2d').drawImage(state.workCanvas, 0, 0);
    const maxW = Math.max(240, wrap.clientWidth - 52);
    const maxH = Math.max(200, wrap.clientHeight - 48);
    const drawScale = Math.min(1, maxW / W, maxH / H);
    const dw = Math.round(W * drawScale);
    const dh = Math.round(H * drawScale);
    bcv.style.width = `${dw}px`;
    bcv.style.height = `${dh}px`;
    icv.width = dw;
    icv.height = dh;
    $('drawFrame').style.width = `${dw}px`;
    $('drawFrame').style.height = `${dh}px`;
    renderDrawInkCanvas();
    renderDrawOverlayDom();
  }

  function clampRect(W, H, l) {
    const x1 = Math.max(0, Math.min(W - 1, Math.round(l.x * W)));
    const y1 = Math.max(0, Math.min(H - 1, Math.round(l.y * H)));
    const x2 = Math.max(x1 + 1, Math.min(W, Math.round((l.x + l.w) * W)));
    const y2 = Math.max(y1 + 1, Math.min(H, Math.round((l.y + l.h) * H)));
    return [x1, y1, x2 - x1, y2 - y1];
  }

  function paintDrawLayerOnCtx(ctx, W, H, l, forExport = false) {
    ctx.save();
    ctx.globalAlpha = l.opacity ?? 1;
    if (l.type === 'brush' || l.type === 'highlight') {
      if (l.pts && l.pts.length > 1) {
        ctx.globalAlpha = l.type === 'highlight' ? Math.min(0.42, l.opacity || 0.36) : (l.opacity ?? 1);
        ctx.strokeStyle = l.color;
        ctx.lineWidth = Math.max(2, (l.size || 6) * (W / 800));
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = 0; i < l.pts.length; i++) {
          const p = l.pts[i];
          if (i) ctx.lineTo(p[0] * W, p[1] * H);
          else ctx.moveTo(p[0] * W, p[1] * H);
        }
        ctx.stroke();
      }
    } else if (l.type === 'spotlight') {
      ctx.fillStyle = 'rgba(0,0,0,0.58)';
      ctx.fillRect(0, 0, W, H);
      ctx.clearRect(l.x * W, l.y * H, l.w * W, l.h * H);
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = Math.max(2, W * 0.005);
      ctx.strokeRect(l.x * W, l.y * H, l.w * W, l.h * H);
    } else if (l.type === 'pixelate') {
      const [rx, ry, rw, rh] = clampRect(W, H, l);
      const ps = Math.max(6, Math.round((l.size || 14) * (W / 600)));
      const t = makeCanvas(Math.max(1, Math.round(rw / ps)), Math.max(1, Math.round(rh / ps)));
      t.getContext('2d').drawImage(ctx.canvas, rx, ry, rw, rh, 0, 0, t.width, t.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(t, 0, 0, t.width, t.height, rx, ry, rw, rh);
      ctx.imageSmoothingEnabled = true;
    } else if (l.type === 'blur') {
      const [rx, ry, rw, rh] = clampRect(W, H, l);
      const t = makeCanvas(rw, rh);
      const tx = t.getContext('2d');
      tx.filter = `blur(${Math.max(4, Math.round((l.size || 16) * 0.6))}px)`;
      tx.drawImage(ctx.canvas, rx, ry, rw, rh, 0, 0, rw, rh);
      tx.filter = 'none';
      ctx.drawImage(t, rx, ry);
    } else if (l.type === 'redact') {
      ctx.fillStyle = '#000000';
      ctx.fillRect(l.x * W, l.y * H, l.w * W, l.h * H);
    } else if (l.type === 'line' || l.type === 'arrow') {
      const x1 = l.x1 * W, y1 = l.y1 * H, x2 = l.x2 * W, y2 = l.y2 * H;
      ctx.strokeStyle = l.color;
      ctx.fillStyle = l.color;
      ctx.lineWidth = Math.max(2, (l.size || 5) * (W / 800));
      if (l.dash) ctx.setLineDash([10, 7]);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      if (l.type === 'arrow') {
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const hl = Math.max(12, ctx.lineWidth * 3.8);
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - hl * Math.cos(ang - 0.45), y2 - hl * Math.sin(ang - 0.45));
        ctx.lineTo(x2 - hl * Math.cos(ang + 0.45), y2 - hl * Math.sin(ang + 0.45));
        ctx.closePath(); ctx.fill();
      }
    } else if (forExport) {
      const cx = (l.x + l.w / 2) * W, cy = (l.y + l.h / 2) * H;
      const lw = l.w * W, lh = l.h * H;
      ctx.translate(cx, cy);
      ctx.rotate(((l.rot || 0) * Math.PI) / 180);
      if (l.type === 'rect') {
        if (l.useFill) { ctx.fillStyle = l.fill; ctx.fillRect(-lw / 2, -lh / 2, lw, lh); }
        ctx.strokeStyle = l.color; ctx.lineWidth = Math.max(2, (l.size || 4) * (W / 800));
        if (l.dash) ctx.setLineDash([10, 6]);
        ctx.strokeRect(-lw / 2, -lh / 2, lw, lh);
      } else if (l.type === 'ellipse') {
        ctx.beginPath(); ctx.ellipse(0, 0, lw / 2, lh / 2, 0, 0, Math.PI * 2);
        if (l.useFill) { ctx.fillStyle = l.fill; ctx.fill(); }
        ctx.strokeStyle = l.color; ctx.lineWidth = Math.max(2, (l.size || 4) * (W / 800));
        if (l.dash) ctx.setLineDash([10, 6]);
        ctx.stroke();
      } else if (l.type === 'stamp') {
        ctx.fillStyle = 'rgba(255,255,255,0.88)'; copyCanvasRoundRect(ctx, -lw / 2, -lh / 2, lw, lh, 10); ctx.fill();
        ctx.strokeStyle = l.color; ctx.lineWidth = Math.max(3, W * 0.005); ctx.stroke();
        ctx.fillStyle = l.color; ctx.font = `bold ${Math.max(12, Math.round(lh * 0.44))}px Fredoka, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(l.text || 'STAMP', 0, 0);
      } else if (l.type === 'bubble') {
        ctx.fillStyle = l.fill || '#FFFFFF'; ctx.strokeStyle = l.color || '#18181B'; ctx.lineWidth = Math.max(3, W * 0.004);
        copyCanvasRoundRect(ctx, -lw / 2, -lh / 2, lw, lh * 0.82, 16); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-lw * 0.18, lh * 0.3); ctx.lineTo(-lw * 0.28, lh * 0.5); ctx.lineTo(0, lh * 0.32); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#18181B'; ctx.font = `bold ${Math.max(12, Math.round(lh * 0.22))}px Fredoka, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(l.text || 'Hello!', 0, -lh * 0.08, lw * 0.88);
      } else if (l.type === 'text') {
        if (l.useFill) { ctx.fillStyle = l.fill; copyCanvasRoundRect(ctx, -lw / 2, -lh / 2, lw, lh, 8); ctx.fill(); }
        const fs = Math.max(14, (l.size || 28) * (W / 600));
        ctx.font = `bold ${fs}px ${l.font || 'Fredoka'}, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const lines = String(l.text || '').split('\n');
        for (let idx = 0; idx < lines.length; idx++) {
          const ly = (idx - (lines.length - 1) / 2) * fs * 1.18;
          if (l.outline) { ctx.lineWidth = Math.max(3, fs * 0.14); ctx.strokeStyle = '#18181B'; ctx.strokeText(lines[idx], 0, ly); }
          ctx.fillStyle = l.color || '#FFFFFF'; ctx.fillText(lines[idx], 0, ly);
        }
      } else if (l.type === 'image' && l._img) {
        ctx.drawImage(l._img, -lw / 2, -lh / 2, lw, lh);
      }
    }
    ctx.restore();
  }

  function scheduleDrawInkRender() {
    if (drawInkRaf) return;
    drawInkRaf = requestAnimationFrame(() => {
      drawInkRaf = 0;
      renderDrawInkCanvas();
    });
  }

  function renderDrawInkCanvas() {
    const icv = $('drawInkCanvas');
    const ctx = icv.getContext('2d');
    const W = icv.width, H = icv.height;
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < state.drawLayers.length; i++) {
      const l = state.drawLayers[i];
      if (l.type === 'brush' || l.type === 'highlight' || l.type === 'line' || l.type === 'arrow' || l.type === 'spotlight') {
        paintDrawLayerOnCtx(ctx, W, H, l, false);
      }
    }
    if (activeDrawStroke && activeDrawStroke.type !== 'eraser') {
      if (activeDrawStroke.type === 'brush' || activeDrawStroke.type === 'highlight') {
        paintDrawLayerOnCtx(ctx, W, H, activeDrawStroke, false);
      } else if (activeDrawStroke.type === 'line' || activeDrawStroke.type === 'arrow') {
        ctx.save();
        ctx.strokeStyle = activeDrawStroke.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(activeDrawStroke.x1 * W, activeDrawStroke.y1 * H);
        ctx.lineTo(activeDrawStroke.x2 * W, activeDrawStroke.y2 * H);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.strokeStyle = activeDrawStroke.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(activeDrawStroke.x * W, activeDrawStroke.y * H, activeDrawStroke.w * W, activeDrawStroke.h * H);
        ctx.restore();
      }
    }
  }

  function renderDrawOverlayDom() {
    const icv = $('drawInkCanvas');
    const ov = $('drawOverlay');
    const W = icv.width, H = icv.height;
    const frag = document.createDocumentFragment();

    for (let i = 0; i < state.drawLayers.length; i++) {
      const l = state.drawLayers[i];
      if (l.type === 'brush' || l.type === 'highlight' || l.type === 'line' || l.type === 'arrow') continue;

      const node = document.createElement('div');
      node.className = 'draw-item' + (state.selectedLayerId === l.id ? ' selected' : '');
      node.dataset.lid = l.id;
      node.style.left = `${l.x * 100}%`;
      node.style.top = `${l.y * 100}%`;
      node.style.width = `${l.w * 100}%`;
      node.style.height = `${l.h * 100}%`;
      node.style.opacity = String(l.opacity ?? 1);
      if (l.rot) node.style.transform = `rotate(${l.rot}deg)`;

      if (l.type === 'text') {
        const fs = Math.max(11, (l.size || 28) * (W / 600));
        node.style.cssText += `;display:flex;align-items:center;justify-content:center;text-align:center;white-space:pre-wrap;font-weight:800;font-family:'${l.font || 'Fredoka'}',sans-serif;font-size:${fs}px;color:${l.color || '#FFFFFF'};`;
        if (l.outline) node.style.textShadow = '-2px -2px 0 #18181B,2px -2px 0 #18181B,-2px 2px 0 #18181B,2px 2px 0 #18181B';
        if (l.useFill) { node.style.background = l.fill; node.style.borderRadius = '8px'; }
        node.textContent = l.text || 'Text';
      } else if (l.type === 'bubble') {
        node.style.cssText += `;background:${l.fill || '#FFFFFF'};border:3px solid ${l.color || '#18181B'};border-radius:16px;display:flex;align-items:center;justify-content:center;font-family:'Fredoka',sans-serif;font-weight:700;color:#18181B;padding:6px;text-align:center;font-size:${Math.max(10, l.h * H * 0.24)}px;`;
        node.textContent = l.text || 'Hello!';
      } else if (l.type === 'stamp') {
        node.style.cssText += `;background:rgba(255,255,255,0.88);border:3px solid ${l.color};border-radius:10px;color:${l.color};display:flex;align-items:center;justify-content:center;font-family:'Fredoka',sans-serif;font-weight:700;font-size:${Math.max(10, l.h * H * 0.44)}px;`;
        node.textContent = l.text;
      } else if (l.type === 'rect' || l.type === 'ellipse') {
        node.style.border = `${Math.max(2, (l.size || 4) * (W / 800))}px ${l.dash ? 'dashed' : 'solid'} ${l.color}`;
        if (l.type === 'ellipse') node.style.borderRadius = '50%';
        if (l.useFill) node.style.background = l.fill;
      } else if (l.type === 'redact') {
        node.style.cssText += ';background:#000000;color:#EF4444;font-size:9px;font-weight:800;display:flex;align-items:center;justify-content:center;';
        node.textContent = 'REDACTED';
      } else if (l.type === 'pixelate' || l.type === 'blur') {
        node.style.cssText += `;border:2px dashed var(--color-blue);display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:800;color:#18181B;background:${l.type === 'pixelate' ? 'repeating-conic-gradient(#0002 0% 25%, #fff3 0% 50%) 0 0 / 12px 12px' : 'rgba(255,255,255,0.28)'};backdrop-filter:${l.type === 'blur' ? 'blur(8px)' : 'none'};`;
        node.textContent = l.type.toUpperCase();
      } else if (l.type === 'spotlight') {
        node.style.border = '2px dashed var(--color-orange)';
      } else if (l.type === 'image') {
        const im = document.createElement('img');
        im.src = l.url;
        im.alt = 'overlay';
        im.style.cssText = 'width:100%;height:100%;object-fit:contain;pointer-events:none;';
        node.appendChild(im);
      }

      if (state.selectedLayerId === l.id) {
        const rh = document.createElement('div');
        rh.className = 'draw-rh';
        rh.dataset.rh = l.id;
        node.appendChild(rh);
      }
      frag.appendChild(node);
    }

    ov.replaceChildren(frag);
    updateDrawInspector();
    renderDrawLayerList();
  }

  function startDrawDrag(ev, l) {
    const r = $('drawFrame').getBoundingClientRect();
    const sx = ev.clientX, sy = ev.clientY, ox = l.x, oy = l.y;
    const mv = (e) => {
      l.x = Math.max(-0.2, Math.min(0.95, ox + (e.clientX - sx) / r.width));
      l.y = Math.max(-0.2, Math.min(0.95, oy + (e.clientY - sy) / r.height));
      const domEl = $('drawOverlay').querySelector(`[data-lid="${CSS.escape(l.id)}"]`);
      if (domEl) { domEl.style.left = `${l.x * 100}%`; domEl.style.top = `${l.y * 100}%`; }
      if (l.type === 'spotlight') scheduleDrawInkRender();
    };
    const up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  function startDrawResize(ev, l) {
    ev.stopPropagation();
    const r = $('drawFrame').getBoundingClientRect();
    const sx = ev.clientX, sy = ev.clientY, ow = l.w, oh = l.h;
    const mv = (e) => {
      l.w = Math.max(0.04, Math.min(1.2, ow + (e.clientX - sx) / r.width));
      l.h = Math.max(0.04, Math.min(1.2, oh + (e.clientY - sy) / r.height));
      const domEl = $('drawOverlay').querySelector(`[data-lid="${CSS.escape(l.id)}"]`);
      if (domEl) { domEl.style.width = `${l.w * 100}%`; domEl.style.height = `${l.h * 100}%`; }
      if (l.type === 'spotlight') scheduleDrawInkRender();
    };
    const up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      renderDrawOverlayDom();
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  function updateDrawInspector() {
    const l = state.drawLayers.find((x) => x.id === state.selectedLayerId);
    $('drSelEmpty').classList.toggle('hidden', !!l);
    $('drSelProps').classList.toggle('hidden', !l);
    if (!l) return;
    const hasTxt = l.type === 'text' || l.type === 'bubble' || l.type === 'stamp';
    $('drSelTextWrap').classList.toggle('hidden', !hasTxt);
    if (hasTxt && document.activeElement !== $('drSelText')) $('drSelText').value = l.text || '';
    $('drSelColor').value = l.color || '#18181B';
    $('drSelRot').value = l.rot || 0;
    $('drSelOp').value = Math.round((l.opacity ?? 1) * 100);
  }

  function renderDrawLayerList() {
    $('drLayerCount').textContent = String(state.drawLayers.length);
    const box = $('drLayerList');
    if (!state.drawLayers.length) {
      box.innerHTML = `<span class="text-ink-muted">No overlays yet.</span>`;
      return;
    }
    const items = [];
    for (let i = state.drawLayers.length - 1; i >= 0; i--) {
      const l = state.drawLayers[i];
      const active = state.selectedLayerId === l.id;
      items.push(
        `<div class="flex items-center justify-between gap-1 px-2 py-1 rounded-lg border-2 cursor-pointer" data-dl-id="${escapeHtml(l.id)}"
          style="border-color:${active ? 'var(--color-blue)' : 'var(--border-secondary)'};background:var(--surface-card);">
          <span class="truncate">${escapeHtml(l.type.toUpperCase())}${l.text ? ': ' + escapeHtml(l.text.slice(0, 12)) : ''}</span>
          <button type="button" class="px-1 font-bold" style="color:var(--color-danger);" data-dl-del="${escapeHtml(l.id)}">&times;</button>
        </div>`
      );
    }
    box.innerHTML = items.join('');
  }

  async function flattenDrawToWorkCanvas() {
    if (!state.drawLayers.length) { toast('No overlay layers to flatten.', 'warn'); return; }
    const W = state.workCanvas.width, H = state.workCanvas.height;
    const ctx = state.workCanvas.getContext('2d', { willReadFrequently: true });
    for (let i = 0; i < state.drawLayers.length; i++) {
      const l = state.drawLayers[i];
      if (l.type === 'image' && l.url) l._img = await loadImg(l.url);
      if (l.type === 'spotlight') {
        const ov = makeCanvas(W, H);
        paintDrawLayerOnCtx(ov.getContext('2d'), W, H, l, true);
        ctx.drawImage(ov, 0, 0);
      } else {
        paintDrawLayerOnCtx(ctx, W, H, l, true);
      }
    }
    revokeDrawLayerUrls(state.drawLayers);
    state.drawLayers = [];
    state.selectedLayerId = null;
    invalidateCutoutPreview();
    await commitWorkCanvasToHistory();
    renderDrawStage();
    playSfx('success');
    toast('Flattened all layers into image!', 'success');
  }

  /* ---------------- WORKSPACE 3: CUTOUT, AI BG REMOVER & PALETTE ---------------- */
  function renderCutoutStage() {
    const cv = $('cutoutCanvas');
    const wrap = $('cutoutStageWrap');
    const src = state.cutPreviewCanvas || state.workCanvas;
    if (!src.width || !src.height) { cv.width = 0; cv.height = 0; state.cutoutImageData = null; return; }
    cv.width = src.width;
    cv.height = src.height;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(src, 0, 0);
    state.cutoutImageData = ctx.getImageData(0, 0, cv.width, cv.height);
    const maxW = Math.max(240, wrap.clientWidth - 48);
    const maxH = Math.max(200, wrap.clientHeight - 44);
    const s = Math.min(1, maxW / src.width, maxH / src.height);
    cv.style.width = `${Math.round(src.width * s)}px`;
    cv.style.height = `${Math.round(src.height * s)}px`;
  }

  function computeCutoutCanvas(floodOverride, keyHexOverride) {
    const W = state.workCanvas.width, H = state.workCanvas.height;
    const out = makeCanvas(W, H);
    const ctx = out.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(state.workCanvas, 0, 0);
    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;
    const key = hexToRgb(keyHexOverride || $('bgKeyColor').value);
    const tol = parseFloat($('bgTol').value) || 32;
    const feather = parseFloat($('bgFeather').value) || 12;
    const tolSq = tol * tol;
    const maxD = tol + feather;
    const maxDSq = maxD * maxD;
    const floodOnly = typeof floodOverride === 'boolean' ? floodOverride : $('bgFloodOnly').checked;
    const invFeather = 1 / Math.max(1, feather);

    if (floodOnly) {
      const visited = new Uint8Array(W * H);
      const q = new Int32Array(W * H);
      let head = 0, tail = 0;
      const pushIfMatch = (p) => {
        if (visited[p]) return;
        visited[p] = 1;
        const i = p * 4;
        const dr = d[i] - key.r, dg = d[i + 1] - key.g, db = d[i + 2] - key.b;
        if (dr * dr + dg * dg + db * db <= maxDSq) q[tail++] = p;
      };
      for (let x = 0; x < W; x++) { pushIfMatch(x); pushIfMatch((H - 1) * W + x); }
      for (let y = 1; y < H - 1; y++) { pushIfMatch(y * W); pushIfMatch(y * W + W - 1); }

      while (head < tail) {
        const p = q[head++];
        const i = p * 4;
        const dr = d[i] - key.r, dg = d[i + 1] - key.g, db = d[i + 2] - key.b;
        const dSq = dr * dr + dg * dg + db * db;
        if (dSq <= tolSq) d[i + 3] = 0;
        else d[i + 3] = Math.round(d[i + 3] * ((Math.sqrt(dSq) - tol) * invFeather));
        const x = p % W;
        const y = (p / W) | 0;
        if (x > 0) pushIfMatch(p - 1);
        if (x < W - 1) pushIfMatch(p + 1);
        if (y > 0) pushIfMatch(p - W);
        if (y < H - 1) pushIfMatch(p + W);
      }
    } else {
      for (let i = 0; i < d.length; i += 4) {
        const dr = d[i] - key.r, dg = d[i + 1] - key.g, db = d[i + 2] - key.b;
        const dSq = dr * dr + dg * dg + db * db;
        if (dSq <= tolSq) d[i + 3] = 0;
        else if (dSq <= maxDSq) d[i + 3] = Math.round(d[i + 3] * ((Math.sqrt(dSq) - tol) * invFeather));
      }
    }
    ctx.putImageData(img, 0, 0);
    return out;
  }

  async function runAiBackgroundRemoval() {
    const it = activeItem();
    if (!it) { toast('Load an image first.', 'warn'); return; }
    showProgress('AI Background Removal', 'Loading AI model (cached after first use)...', 10);
    try {
      if (!aiRemoveBgFn) {
        const mod = await import(IMGLY_ESM_URL);
        aiRemoveBgFn = mod.removeBackground;
      }
      const srcBlob = await canvasToBlob(state.workCanvas, 'image/png');
      const resultBlob = await aiRemoveBgFn(srcBlob, {
        progress: (key, current, total) => {
          const pct = total ? Math.round((current / total) * 100) : 50;
          const label = key.includes('fetch') ? 'Downloading model...' : key.includes('onnx') ? 'Preparing model...' : 'Removing background...';
          showProgress('AI Background Removal', `${label} ${pct}%`, pct);
        }
      });
      const tmpUrl = URL.createObjectURL(resultBlob);
      try {
        const im = await loadImg(tmpUrl);
        state.workCanvas.width = im.naturalWidth;
        state.workCanvas.height = im.naturalHeight;
        state.workCanvas.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0);
        invalidateCutoutPreview();
        const cur = activeItem();
        if (cur) cur.mime = 'image/png';
        await commitWorkCanvasToHistory(resultBlob);
        renderCutoutStage();
        toast('AI background removal complete!', 'success');
        playSfx('success');
      } finally {
        URL.revokeObjectURL(tmpUrl);
      }
    } catch (err) {
      toast('AI BG removal failed (try Remove White BG offline): ' + (err?.message || err), 'error');
    } finally {
      hideProgress();
    }
  }

  function applyBackdropToCanvas(srcCv) {
    const W = srcCv.width, H = srcCv.height;
    const out = makeCanvas(W, H);
    const ctx = out.getContext('2d');
    const mode = $('bgFillMode').value;
    const c1 = $('bgFillC1').value, c2 = $('bgFillC2').value;
    if (mode === 'solid') {
      ctx.fillStyle = c1; ctx.fillRect(0, 0, W, H);
    } else if (mode === 'gradient') {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, c1); g.addColorStop(1, c2);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    } else if (mode === 'dots') {
      ctx.fillStyle = c1; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = c2;
      for (let y = 16; y < H; y += 28) for (let x = 16; x < W; x += 28) { ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill(); }
    } else if (mode === 'grid') {
      ctx.fillStyle = '#FAF7F2'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(24,24,27,0.12)'; ctx.lineWidth = 2;
      for (let x = 0; x <= W; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y <= H; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    } else if (mode === 'image' && state.customBgImg) {
      const s = Math.max(W / state.customBgImg.width, H / state.customBgImg.height);
      ctx.drawImage(state.customBgImg, (W - state.customBgImg.width * s) / 2, (H - state.customBgImg.height * s) / 2, state.customBgImg.width * s, state.customBgImg.height * s);
    }
    ctx.drawImage(srcCv, 0, 0);
    return out;
  }

  function addStickerOutline(srcCv, color, width) {
    const W = srcCv.width, H = srcCv.height;
    const pad = width * 2;
    const out = makeCanvas(W + pad * 2, H + pad * 2);
    const ctx = out.getContext('2d');
    const sil = makeCanvas(W, H);
    const sctx = sil.getContext('2d');
    sctx.drawImage(srcCv, 0, 0);
    sctx.globalCompositeOperation = 'source-in';
    sctx.fillStyle = color;
    sctx.fillRect(0, 0, W, H);
    const steps = Math.max(16, Math.min(28, width * 2));
    for (let i = 0; i < steps; i++) {
      const ang = (i / steps) * Math.PI * 2;
      ctx.drawImage(sil, pad + Math.cos(ang) * width, pad + Math.sin(ang) * width);
    }
    ctx.drawImage(srcCv, pad, pad);
    return out;
  }

  function extractDominantPalette(k = 6, force = false) {
    const it = activeItem();
    const src = state.workCanvas;
    if (!it || !src.width) return [];
    const itemKey = `${it.id}@${it.rev}@${k}`;
    if (!force && state.paletteItemKey === itemKey && state.extractedPalette.length) return state.extractedPalette;

    const tw = 96;
    const th = Math.max(1, Math.round((tw * src.height) / src.width));
    histScratchCanvas.width = tw;
    histScratchCanvas.height = th;
    const sctx = histScratchCanvas.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(src, 0, 0, tw, th);
    const d = sctx.getImageData(0, 0, tw, th).data;
    const rawPts = new Uint8Array(tw * th * 3);
    let nPts = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 180) {
        const o = nPts * 3;
        rawPts[o] = d[i];
        rawPts[o + 1] = d[i + 1];
        rawPts[o + 2] = d[i + 2];
        nPts++;
      }
    }
    if (!nPts) return [];

    const cR = new Float64Array(k);
    const cG = new Float64Array(k);
    const cB = new Float64Array(k);
    for (let i = 0; i < k; i++) {
      const o = Math.floor((i / k) * nPts) * 3;
      cR[i] = rawPts[o];
      cG[i] = rawPts[o + 1];
      cB[i] = rawPts[o + 2];
    }
    const sR = new Float64Array(k);
    const sG = new Float64Array(k);
    const sB = new Float64Array(k);
    const counts = new Uint32Array(k);

    for (let iter = 0; iter < 10; iter++) {
      sR.fill(0); sG.fill(0); sB.fill(0); counts.fill(0);
      for (let j = 0; j < nPts; j++) {
        const o = j * 3;
        const r = rawPts[o], g = rawPts[o + 1], b = rawPts[o + 2];
        let best = 0, bestD = 1e9;
        for (let c = 0; c < k; c++) {
          const dr = r - cR[c], dg = g - cG[c], db = b - cB[c];
          const dd = dr * dr + dg * dg + db * db;
          if (dd < bestD) { bestD = dd; best = c; }
        }
        sR[best] += r; sG[best] += g; sB[best] += b; counts[best]++;
      }
      if (iter < 9) {
        for (let c = 0; c < k; c++) {
          const n = counts[c];
          if (n > 0) { cR[c] = sR[c] / n; cG[c] = sG[c] / n; cB[c] = sB[c] / n; }
        }
      }
    }

    const pal = [];
    for (let c = 0; c < k; c++) {
      const pct = (counts[c] / nPts) * 100;
      if (pct > 0.5) {
        const n = counts[c];
        pal.push({ hex: rgbToHex(sR[c] / n, sG[c] / n, sB[c] / n), pct });
      }
    }
    pal.sort((a, b) => b.pct - a.pct);

    state.extractedPalette = pal;
    state.paletteItemKey = itemKey;
    $('palBar').innerHTML = pal.map((p) => `<div style="width:${p.pct}%;background:${p.hex};height:100%;" title="${p.hex} (${p.pct.toFixed(1)}%)"></div>`).join('');
    $('palSwatches').innerHTML = pal
      .map(
        (p) => `
      <button type="button" class="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border-2 border-line bg-card text-xs font-mono font-bold cursor-pointer" data-copy-hex="${p.hex}">
        <span class="flex items-center gap-2"><span class="w-5 h-5 rounded border-2 border-line" style="background:${p.hex};"></span>${p.hex}</span>
        <span class="text-ink-muted">${p.pct.toFixed(1)}%</span>
      </button>`
      )
      .join('');
    return pal;
  }

  /* ---------------- WORKSPACE 4: BATCH, CONVERT & PDF TO IMAGES ---------------- */
  function setBatchSubTab(sub) {
    state.batSubTab = sub === 'pdf' ? 'pdf' : 'convert';
    $$('[data-batsub]').forEach((b) => b.classList.toggle('active', b.dataset.batsub === state.batSubTab));
    $('batSub-convert').classList.toggle('hidden', state.batSubTab !== 'convert');
    $('batSub-pdf').classList.toggle('hidden', state.batSubTab !== 'pdf');
    if (state.batSubTab === 'convert' && state.batchDirty) renderBatchQueue();
    scheduleSaveSettings();
  }

  function renderBatchQueue() {
    state.batchDirty = false;
    const grid = $('batchQueueGrid');
    if (!state.items.length) {
      grid.innerHTML = `<div class="col-span-full text-center text-xs font-bold py-8 text-ink-muted">Add images to the bottom tray to batch convert, resize, filter, or watermark.</div>`;
      return;
    }
    grid.innerHTML = state.items
      .map(
        (it) => `
      <div class="iw-card-sm p-1.5 flex flex-col gap-1">
        <div class="h-24 iw-checker-bg rounded border border-line overflow-hidden flex items-center justify-center">
          <img src="${it.url}" alt="${escapeHtml(it.name)}" class="max-h-full max-w-full object-contain" />
        </div>
        <div class="text-[10.5px] font-bold truncate">${escapeHtml(it.name)}</div>
        <div class="text-[9.5px] font-mono text-ink-muted">${it.w}×${it.h} • ${formatBytes(it.bytes)}</div>
      </div>`
      )
      .join('');
  }

  async function renderBatchItemToCanvas(it) {
    const im = await getCachedItemImage(it, false);
    const mode = $('batRszMode').value;
    const val = Math.max(10, parseInt($('batRszVal').value, 10) || 1280);
    const padCol = $('batPadColor').value || '#FFFFFF';
    let tw = im.naturalWidth, th = im.naturalHeight;
    if (mode === 'maxW' && tw > val) { th = Math.round(th * (val / tw)); tw = val; }
    else if (mode === 'maxH' && th > val) { tw = Math.round(tw * (val / th)); th = val; }
    else if (mode === 'pct') { tw = Math.max(8, Math.round(tw * (val / 100))); th = Math.max(8, Math.round(th * (val / 100))); }
    else if (mode === 'squareContain' || mode === 'squareCover') { tw = val; th = val; }

    const src = makeCanvas(tw, th);
    const ctx = src.getContext('2d');
    const fmt = $('batFmt').value;
    if (fmt === 'jpeg' || mode === 'squareContain') { ctx.fillStyle = padCol; ctx.fillRect(0, 0, tw, th); }
    if (mode === 'squareContain') {
      const s = Math.min(tw / im.naturalWidth, th / im.naturalHeight);
      ctx.drawImage(im, (tw - im.naturalWidth * s) / 2, (th - im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s);
    } else if (mode === 'squareCover') {
      const s = Math.max(tw / im.naturalWidth, th / im.naturalHeight);
      ctx.drawImage(im, (tw - im.naturalWidth * s) / 2, (th - im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s);
    } else {
      ctx.drawImage(im, 0, 0, tw, th);
    }

    const flt = $('batFilter').value;
    const preset = FILTER_PRESETS.find((p) => p.id === flt);
    if (preset && flt !== 'original') {
      const tmp = makeCanvas();
      renderAdjustedCanvas(src, tmp, { ...defaultAdj(), ...preset.adj }, 0);
      ctx.clearRect(0, 0, tw, th);
      ctx.drawImage(tmp, 0, 0);
    }

    if ($('batWmOn').checked) {
      ctx.save();
      ctx.globalAlpha = (parseFloat($('batWmOp').value) || 40) / 100;
      const pos = $('batWmPos').value;
      const wmTxt = $('batWmText').value || 'KlassKit';
      if (state.batchWmLogoImg) {
        const lw = Math.round(tw * 0.18);
        const lh = Math.round(lw * (state.batchWmLogoImg.height / state.batchWmLogoImg.width));
        if (pos === 'tile') {
          for (let y = 20; y < th; y += lh + 60) for (let x = 20; x < tw; x += lw + 60) ctx.drawImage(state.batchWmLogoImg, x, y, lw, lh);
        } else {
          const x = pos.endsWith('l') ? 16 : pos.endsWith('r') ? tw - lw - 16 : (tw - lw) / 2;
          const y = pos.startsWith('t') ? 16 : pos.startsWith('b') ? th - lh - 16 : (th - lh) / 2;
          ctx.drawImage(state.batchWmLogoImg, x, y, lw, lh);
        }
      } else {
        const fs = Math.max(14, Math.round(Math.min(tw, th) * 0.045));
        ctx.font = `bold ${fs}px Fredoka, sans-serif`;
        ctx.fillStyle = $('batWmColor').value;
        if (pos === 'tile') {
          for (let y = fs * 2; y < th; y += fs * 4) {
            for (let x = 24; x < tw; x += fs * 10) {
              ctx.save(); ctx.translate(x, y); ctx.rotate(-0.35); ctx.fillText(wmTxt, 0, 0); ctx.restore();
            }
          }
        } else {
          ctx.textAlign = pos.endsWith('l') ? 'left' : pos.endsWith('r') ? 'right' : 'center';
          const x = pos.endsWith('l') ? 18 : pos.endsWith('r') ? tw - 18 : tw / 2;
          const y = pos.startsWith('t') ? fs + 14 : pos.startsWith('b') ? th - 18 : th / 2;
          ctx.fillText(wmTxt, x, y);
        }
      }
      ctx.restore();
    }
    return src;
  }

  function clearPdfResults() {
    for (let i = 0; i < state.pdfRenderedPages.length; i++) {
      try { URL.revokeObjectURL(state.pdfRenderedPages[i].url); } catch (_) {}
    }
    state.pdfRenderedPages = [];
    $('pdfPagesGrid').innerHTML = '';
    $('pdfPagesGrid').classList.add('hidden');
    $('pdfEmptyState').classList.remove('hidden');
    $('pdfBulkActions').classList.add('hidden');
  }

  function setPdfFile(file) {
    if (!file) return;
    state.pdfFile = file;
    $('pdfFileName').textContent = file.name;
    $('pdfFileBadge').classList.remove('hidden');
    $('btnExtractPdf').disabled = false;
  }

  async function extractPdfToImages() {
    if (!state.pdfFile) return;
    let pdfjsLib;
    try { pdfjsLib = await ensurePDFJS(); } catch (_) {
      toast('Could not load pdf.js CDN. Check your internet connection.', 'error');
      return;
    }

    clearPdfResults();
    const prog = $('pdfInlineProgress');
    prog.classList.remove('hidden');
    $('pdfProgFill').style.width = '5%';
    $('pdfProgPct').textContent = '5%';
    $('pdfProgText').textContent = 'Reading PDF...';
    $('btnExtractPdf').disabled = true;

    const format = $('pdfOutFmt').value;
    const scale = parseFloat($('pdfOutScale').value) || 1.5;
    const ext = extForMime(format);
    const baseName = sanitizeName(state.pdfFile.name);

    try {
      const buf = await state.pdfFile.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
      const total = pdf.numPages;
      const frag = document.createDocumentFragment();
      const cv = makeCanvas();
      const ctx = cv.getContext('2d');

      $('pdfEmptyState').classList.add('hidden');
      $('pdfPagesGrid').classList.remove('hidden');

      for (let i = 1; i <= total; i++) {
        const page = await pdf.getPage(i);
        const vp = page.getViewport({ scale });
        cv.width = vp.width;
        cv.height = vp.height;
        if (format === 'image/jpeg') { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, cv.width, cv.height); }
        await page.render({ canvasContext: ctx, viewport: vp }).promise;

        const blob = await canvasToBlob(cv, format, 0.92);
        const name = `${baseName}-p${String(i).padStart(3, '0')}.${ext}`;
        const url = URL.createObjectURL(blob);
        const idx = state.pdfRenderedPages.length;
        state.pdfRenderedPages.push({ blob, name, url, mime: format });

        const card = document.createElement('div');
        card.className = 'iw-card-sm iw-pdf-card';
        card.innerHTML = `
          <div class="aspect-[3/4] iw-checker-bg rounded border border-line overflow-hidden flex items-center justify-center relative">
            <img src="${url}" alt="Page ${i}" class="w-full h-full object-contain" />
            <span class="iw-badge absolute top-1 left-1 !text-[9.5px] !py-0.5 !px-1.5 bg-card">PG ${i}</span>
          </div>
          <div class="grid grid-cols-2 gap-1">
            <button type="button" class="iw-btn iw-btn-green iw-btn-xs" data-pdf-dl="${idx}">Save</button>
            <button type="button" class="iw-btn iw-btn-blue iw-btn-xs" data-pdf-tray="${idx}">+ Tray</button>
          </div>`;
        frag.appendChild(card);

        const pct = Math.round((i / total) * 100);
        $('pdfProgFill').style.width = `${pct}%`;
        $('pdfProgPct').textContent = `${pct}%`;
        $('pdfProgText').textContent = `Page ${i} / ${total}`;
        await new Promise((r) => setTimeout(r, 0));
      }

      $('pdfPagesGrid').replaceChildren(frag);
      $('pdfBulkActions').classList.remove('hidden');
      toast(`Extracted ${total} page(s) from PDF!`, 'success');
      playSfx('success');
    } catch (err) {
      toast('PDF extraction failed: ' + (err?.message || err), 'error');
    } finally {
      $('btnExtractPdf').disabled = !state.pdfFile;
      prog.classList.add('hidden');
    }
  }

  /* ---------------- WORKSPACE 5: COLLAGE, FLASHCARD & SLICER ---------------- */
  function setCollageSubTab(sub) {
    state.colSubTab = ['collage', 'flashcard', 'slicer'].includes(sub) ? sub : 'collage';
    $$('[data-coltab]').forEach((b) => b.classList.toggle('active', b.dataset.coltab === state.colSubTab));
    $$('.col-ctrl').forEach((p) => p.classList.toggle('hidden', p.id !== `colCtrl-${state.colSubTab}`));
    scheduleCollageRender();
    scheduleSaveSettings();
  }

  function scheduleCollageRender() {
    if (collageRaf) return;
    collageRaf = requestAnimationFrame(() => {
      collageRaf = 0;
      renderCollageWorkspace();
    });
  }

  function getCollageRects(layout, W, H, pad, gap) {
    const iw = W - pad * 2, ih = H - pad * 2;
    const grid = (cols, rows) => {
      const cw = (iw - gap * (cols - 1)) / cols;
      const ch = (ih - gap * (rows - 1)) / rows;
      const out = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push([pad + c * (cw + gap), pad + r * (ch + gap), cw, ch]);
      return out;
    };
    if (layout === '2col') return grid(2, 1);
    if (layout === '2row') return grid(1, 2);
    if (layout === '3col') return grid(3, 1);
    if (layout === '2x2') return grid(2, 2);
    if (layout === '3x2') return grid(3, 2);
    if (layout === '3x3') return grid(3, 3);
    if (layout === 'heroL') {
      const lw = (iw - gap) * 0.62, rw = iw - gap - lw, rh = (ih - gap) / 2;
      return [[pad, pad, lw, ih], [pad + lw + gap, pad, rw, rh], [pad + lw + gap, pad + rh + gap, rw, rh]];
    }
    if (layout === 'heroT') {
      const th = (ih - gap) * 0.6, bh = ih - gap - th, bw = (iw - gap) / 2;
      return [[pad, pad, iw, th], [pad, pad + th + gap, bw, bh], [pad + bw + gap, pad + th + gap, bw, bh]];
    }
    if (layout === 'feat4') {
      const th = (ih - gap) * 0.66, bh = ih - gap - th, bw = (iw - gap * 2) / 3;
      return [[pad, pad, iw, th], [pad, pad + th + gap, bw, bh], [pad + bw + gap, pad + th + gap, bw, bh], [pad + (bw + gap) * 2, pad + th + gap, bw, bh]];
    }
    return grid(2, 2);
  }

  async function renderCollageWorkspace() {
    const myGen = ++collageRenderGen;
    const cv = $('collageCanvas');
    const ctx = cv.getContext('2d');
    if (state.colSubTab === 'collage') {
      const [W, H] = ($('colRatio').value || '1200x1200').split('x').map(Number);
      cv.width = W; cv.height = H;
      const pad = parseFloat($('colPad').value) || 0;
      const gap = parseFloat($('colGap').value) || 0;
      const rad = parseFloat($('colRad').value) || 0;
      const border = $('colBorder').checked;
      const labels = $('colLabels').checked;
      ctx.fillStyle = $('colBg').value || '#FAF7F2';
      ctx.fillRect(0, 0, W, H);
      const rects = getCollageRects($('colLayout').value, W, H, pad, gap);
      const itemMap = new Map(state.items.map((x) => [x.id, x]));
      const pool = state.collageOrder.filter((id) => itemMap.has(id));
      const usePool = pool.length ? pool : state.items.map((x) => x.id);

      for (let i = 0; i < rects.length; i++) {
        if (myGen !== collageRenderGen || state.colSubTab !== 'collage') return;
        const [x, y, w, h] = rects[i];
        let im = null;
        let it = null;
        if (usePool.length) {
          it = itemMap.get(usePool[i % usePool.length]);
          if (it) {
            im = await getCachedItemImage(it, false);
            if (myGen !== collageRenderGen || state.colSubTab !== 'collage') return;
          }
        }
        ctx.save();
        copyCanvasRoundRect(ctx, x, y, w, h, rad);
        ctx.clip();
        ctx.fillStyle = '#E5E7EB';
        ctx.fillRect(x, y, w, h);
        if (im && it) {
          const s = Math.max(w / im.naturalWidth, h / im.naturalHeight);
          ctx.drawImage(im, x + (w - im.naturalWidth * s) / 2, y + (h - im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s);
          if (labels) {
            ctx.fillStyle = 'rgba(24,24,27,0.76)';
            ctx.fillRect(x, y + h - 34, w, 34);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 18px Nunito, sans-serif';
            ctx.fillText(it.name, x + 12, y + h - 11);
          }
        }
        ctx.restore();
        if (border) {
          ctx.strokeStyle = '#18181B';
          ctx.lineWidth = Math.max(3, Math.round(W * 0.004));
          copyCanvasRoundRect(ctx, x, y, w, h, rad);
          ctx.stroke();
        }
      }
      return;
    }

    if (state.colSubTab === 'flashcard') {
      const W = 1240, H = 1754;
      cv.width = W; cv.height = H;
      const style = $('fcStyle').value;
      const bw = style === 'bw';
      const accent = bw ? '#18181B' : $('fcAccent').value;
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
      if (style === 'brutal') {
        ctx.fillStyle = '#FAF7F2'; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = 'rgba(24,24,27,0.06)'; ctx.lineWidth = 2;
        for (let gx = 0; gx < W; gx += 48) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
        for (let gy = 0; gy < H; gy += 48) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
      }
      ctx.strokeStyle = '#18181B'; ctx.lineWidth = style === 'cutout' ? 8 : 10;
      if (style === 'cutout') ctx.setLineDash([28, 18]);
      if (style === 'brutal') { ctx.fillStyle = '#18181B'; copyCanvasRoundRect(ctx, 76, 76, W - 136, H - 136, 40); ctx.fill(); }
      ctx.fillStyle = '#FFFFFF'; copyCanvasRoundRect(ctx, 64, 64, W - 128, H - 128, 40); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);

      let topY = 120;
      if ($('fcHeader').checked) {
        ctx.fillStyle = '#18181B'; ctx.font = 'bold 28px Nunito, sans-serif';
        ctx.fillText('Name: ____________________   Class: _________   Date: _________', 110, topY + 26);
        ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(100, topY + 54); ctx.lineTo(W - 100, topY + 54); ctx.stroke();
        topY += 92;
      }
      const badge = ($('fcBadge').value || '').trim();
      if (badge) {
        ctx.fillStyle = bw ? '#E5E7EB' : accent; copyCanvasRoundRect(ctx, 110, topY, 260, 62, 18); ctx.fill();
        ctx.lineWidth = 5; ctx.strokeStyle = '#18181B'; ctx.stroke();
        ctx.fillStyle = bw ? '#18181B' : '#FFFFFF'; ctx.font = 'bold 30px JetBrains Mono, monospace';
        ctx.textAlign = 'center'; ctx.fillText(badge, 240, topY + 42); ctx.textAlign = 'left';
      }
      const imgX = 110, imgY = topY + 95, imgW = W - 220, imgH = 820;
      ctx.save(); copyCanvasRoundRect(ctx, imgX, imgY, imgW, imgH, 28); ctx.clip();
      ctx.fillStyle = '#F3F4F6'; ctx.fillRect(imgX, imgY, imgW, imgH);
      if (state.workCanvas.width) {
        const s = Math.max(imgW / state.workCanvas.width, imgH / state.workCanvas.height);
        if (bw) ctx.filter = 'grayscale(100%) contrast(135%)';
        ctx.drawImage(state.workCanvas, imgX + (imgW - state.workCanvas.width * s) / 2, imgY + (imgH - state.workCanvas.height * s) / 2, state.workCanvas.width * s, state.workCanvas.height * s);
        ctx.filter = 'none';
      }
      ctx.restore();
      ctx.lineWidth = 7; ctx.strokeStyle = '#18181B'; copyCanvasRoundRect(ctx, imgX, imgY, imgW, imgH, 28); ctx.stroke();

      const ty = imgY + imgH + 115;
      ctx.textAlign = 'center'; ctx.fillStyle = '#18181B';
      ctx.font = 'bold 88px Fredoka, sans-serif'; ctx.fillText($('fcTitle').value || 'VOCAB WORD', W / 2, ty, W - 200);
      ctx.fillStyle = bw ? '#374151' : accent;
      ctx.font = 'bold 38px Nunito, sans-serif'; ctx.fillText($('fcSub').value || '', W / 2, ty + 68, W - 200);
      ctx.fillStyle = '#18181B'; ctx.font = '600 34px Nunito, sans-serif';
      const words = ($('fcExample').value || '').split(/\s+/);
      let line = '', ly = ty + 148;
      for (let i = 0; i < words.length; i++) {
        const test = line ? `${line} ${words[i]}` : words[i];
        if (ctx.measureText(test).width > W - 220 && line) { ctx.fillText(line, W / 2, ly); ly += 48; line = words[i]; }
        else line = test;
      }
      if (line) ctx.fillText(line, W / 2, ly);
      if ($('fcFooter').checked) {
        ctx.fillStyle = '#6B7280'; ctx.font = 'bold 24px Nunito, sans-serif';
        ctx.fillText('Made with KlassKit', W / 2, H - 102);
      }
      ctx.textAlign = 'left';
      return;
    }

    // Slicer preview
    const W = state.workCanvas.width || 800;
    const H = state.workCanvas.height || 600;
    cv.width = W; cv.height = H;
    if (state.workCanvas.width) ctx.drawImage(state.workCanvas, 0, 0);
    else { ctx.fillStyle = '#E5E7EB'; ctx.fillRect(0, 0, W, H); }
    const rows = Math.max(1, Math.min(8, parseInt($('slRows').value, 10) || 2));
    const cols = Math.max(1, Math.min(8, parseInt($('slCols').value, 10) || 2));
    const cw = W / cols, ch = H / rows;
    ctx.strokeStyle = '#FF5D8F'; ctx.lineWidth = Math.max(3, W * 0.005); ctx.setLineDash([12, 8]);
    for (let r = 1; r < rows; r++) { ctx.beginPath(); ctx.moveTo(0, r * ch); ctx.lineTo(W, r * ch); ctx.stroke(); }
    for (let c = 1; c < cols; c++) { ctx.beginPath(); ctx.moveTo(c * cw, 0); ctx.lineTo(c * cw, H); ctx.stroke(); }
    ctx.setLineDash([]);
    if ($('slLabels').checked) {
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        ctx.fillStyle = 'rgba(24,24,27,0.75)'; copyCanvasRoundRect(ctx, c * cw + 10, r * ch + 10, 74, 30, 8); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 16px JetBrains Mono, monospace';
        ctx.fillText(`R${r + 1}C${c + 1}`, c * cw + 22, r * ch + 30);
      }
    }
  }

  /* ---------------- WORKSPACE 6: PURE JS GIF89A ENCODER ---------------- */
  function buildGifPalette256() {
    const pal = new Uint8Array(256 * 3);
    let idx = 0;
    for (let r = 0; r < 6; r++) for (let g = 0; g < 6; g++) for (let b = 0; b < 6; b++) {
      pal[idx++] = r * 51; pal[idx++] = g * 51; pal[idx++] = b * 51;
    }
    for (let i = 0; i < 40; i++) {
      const v = Math.round((i / 39) * 255);
      pal[idx++] = v; pal[idx++] = v; pal[idx++] = v;
    }
    return pal;
  }

  function quantizeToGifPalette(rgba, W, H, pal, dither = true) {
    const total = W * H;
    const buf = new Float32Array(total * 3);
    for (let i = 0, p = 0; i < total; i++, p += 4) {
      const a = rgba[p + 3] / 255;
      const invA = 255 * (1 - a);
      buf[i * 3] = rgba[p] * a + invA;
      buf[i * 3 + 1] = rgba[p + 1] * a + invA;
      buf[i * 3 + 2] = rgba[p + 2] * a + invA;
    }
    const out = new Uint8Array(total);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const p = y * W + x;
        const p3 = p * 3;
        const r = buf[p3], g = buf[p3 + 1], b = buf[p3 + 2];
        const rc = r < 0 ? 0 : r > 255 ? 255 : r;
        const gc = g < 0 ? 0 : g > 255 ? 255 : g;
        const bc = b < 0 ? 0 : b > 255 ? 255 : b;
        const ri = Math.round(rc / 51), gi = Math.round(gc / 51), bi = Math.round(bc / 51);
        let ci = ri * 36 + gi * 6 + bi;
        let dr = rc - ri * 51, dg = gc - gi * 51, db = bc - bi * 51;
        const bestD = dr * dr + dg * dg + db * db;
        const gi2 = Math.round(((0.299 * rc + 0.587 * gc + 0.114 * bc) / 255) * 39);
        const gv = (gi2 / 39) * 255;
        dr = rc - gv; dg = gc - gv; db = bc - gv;
        if (dr * dr + dg * dg + db * db < bestD) ci = 216 + gi2;
        out[p] = ci;
        if (dither) {
          const er = r - pal[ci * 3], eg = g - pal[ci * 3 + 1], eb = b - pal[ci * 3 + 2];
          if (x + 1 < W) { const n = p3 + 3; buf[n] += er * 0.4375; buf[n + 1] += eg * 0.4375; buf[n + 2] += eb * 0.4375; }
          if (y + 1 < H) {
            const row = p3 + W * 3;
            if (x > 0) { const n = row - 3; buf[n] += er * 0.1875; buf[n + 1] += eg * 0.1875; buf[n + 2] += eb * 0.1875; }
            buf[row] += er * 0.3125; buf[row + 1] += eg * 0.3125; buf[row + 2] += eb * 0.3125;
            if (x + 1 < W) { const n = row + 3; buf[n] += er * 0.0625; buf[n + 1] += eg * 0.0625; buf[n + 2] += eb * 0.0625; }
          }
        }
      }
    }
    return out;
  }

  function lzwEncodeGif(indices, minCodeSize = 8) {
    const clearCode = 1 << minCodeSize;
    const eoiCode = clearCode + 1;
    let codeSize = minCodeSize + 1;
    let nextCode = eoiCode + 1;
    let dict = new Map();
    const bytes = [];
    let curByte = 0, curBits = 0;
    const emit = (code) => {
      curByte |= code << curBits;
      curBits += codeSize;
      while (curBits >= 8) { bytes.push(curByte & 0xff); curByte >>= 8; curBits -= 8; }
    };
    emit(clearCode);
    if (!indices.length) { emit(eoiCode); if (curBits > 0) bytes.push(curByte & 0xff); return bytes; }
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i];
      const key = (prefix << 8) | k;
      if (dict.has(key)) {
        prefix = dict.get(key);
      } else {
        emit(prefix);
        if (nextCode < 4096) {
          dict.set(key, nextCode++);
          if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
        } else {
          emit(clearCode);
          dict = new Map();
          codeSize = minCodeSize + 1;
          nextCode = eoiCode + 1;
        }
        prefix = k;
      }
    }
    emit(prefix);
    emit(eoiCode);
    if (curBits > 0) bytes.push(curByte & 0xff);
    return bytes;
  }

  function encodeGif89a(frames, W, H, delayMs) {
    const pal = buildGifPalette256();
    const out = [];
    const pushStr = (s) => { for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i)); };
    const pushU16 = (v) => { out.push(v & 0xff, (v >> 8) & 0xff); };
    pushStr('GIF89a');
    pushU16(W); pushU16(H);
    out.push(0xf7, 0x00, 0x00);
    for (let i = 0; i < pal.length; i++) out.push(pal[i]);
    out.push(0x21, 0xff, 0x0b); pushStr('NETSCAPE2.0'); out.push(0x03, 0x01, 0x00, 0x00, 0x00);
    const delayCs = Math.max(2, Math.round(delayMs / 10));
    for (let fi = 0; fi < frames.length; fi++) {
      out.push(0x21, 0xf9, 0x04, 0x04); pushU16(delayCs); out.push(0x00, 0x00);
      out.push(0x2c); pushU16(0); pushU16(0); pushU16(W); pushU16(H); out.push(0x00);
      out.push(0x08);
      const lzw = lzwEncodeGif(frames[fi], 8);
      for (let i = 0; i < lzw.length; i += 255) {
        const end = Math.min(lzw.length, i + 255);
        out.push(end - i);
        for (let j = i; j < end; j++) out.push(lzw[j]);
      }
      out.push(0x00);
    }
    out.push(0x3b);
    return new Uint8Array(out);
  }

  function renderGifFrameList() {
    state.gifDirty = false;
    const itemMap = new Map(state.items.map((x) => [x.id, x]));
    const frames = state.gifFrameIds.map((id) => itemMap.get(id)).filter(Boolean);
    $('gifFrameCount').textContent = String(frames.length);
    const list = $('gifFrameList');
    if (!frames.length) {
      list.innerHTML = `<div class="text-[11px] font-semibold text-ink-muted py-2">No frames. Click Sync Tray.</div>`;
      return;
    }
    list.innerHTML = frames
      .map(
        (it, idx) => `
      <div class="flex items-center gap-1.5 p-1 rounded-lg border-2 border-line bg-card">
        <span class="font-mono text-[10px] font-bold w-4 text-center">${idx + 1}</span>
        <img src="${it.url}" alt="frame" class="w-10 h-8 object-cover rounded border border-line bg-card" />
        <span class="text-[10.5px] font-bold truncate flex-1">${escapeHtml(it.name)}</span>
        <button type="button" class="iw-btn iw-btn-xs !p-0.5" data-gf-up="${idx}" ${idx === 0 ? 'disabled' : ''} aria-label="Move frame up">&uarr;</button>
        <button type="button" class="iw-btn iw-btn-xs iw-btn-danger !p-0.5" data-gf-del="${idx}" aria-label="Remove frame">&times;</button>
      </div>`
      )
      .join('');
  }

  function getActiveGifSequence() {
    const itemMap = new Map(state.items.map((x) => [x.id, x]));
    let seq = state.gifFrameIds.map((id) => itemMap.get(id)).filter(Boolean);
    if ($('gifPingPong').checked && seq.length > 2) seq = seq.concat(seq.slice(1, -1).reverse());
    return seq;
  }

  async function drawGifFrameToCanvas(it, cv, W, H) {
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
    const im = await getCachedItemImage(it, false);
    const fit = $('gifFit').value;
    const s = fit === 'cover' ? Math.max(W / im.naturalWidth, H / im.naturalHeight) : Math.min(W / im.naturalWidth, H / im.naturalHeight);
    ctx.drawImage(im, (W - im.naturalWidth * s) / 2, (H - im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s);
    const cap = ($('gifCaption').value || '').trim();
    if (cap) {
      ctx.fillStyle = 'rgba(24,24,27,0.78)'; ctx.fillRect(0, H - 30, W, 30);
      ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 16px Fredoka, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(cap, W / 2, H - 9); ctx.textAlign = 'left';
    }
  }

  function stopGifLoop() {
    state.gifLoopGen++;
    if (state.gifTimer) { clearTimeout(state.gifTimer); state.gifTimer = null; }
  }

  function restartGifPreviewLoop() {
    stopGifLoop();
    if (state.appMode !== 'custom' || state.activeTab !== 'gif' || !state.gifPlaying) return;
    const gen = state.gifLoopGen;
    const step = async () => {
      if (gen !== state.gifLoopGen) return;
      const seq = getActiveGifSequence();
      if (!seq.length) {
        $('gifStatusBadge').textContent = 'Add frames to preview';
        return;
      }
      const delay = Math.max(80, parseInt($('gifDelay').value, 10) || 600);
      state.gifIdx = state.gifIdx % seq.length;
      const W = parseInt($('gifSize').value, 10) || 320;
      const H = Math.round(W * 0.75);
      await drawGifFrameToCanvas(seq[state.gifIdx], $('gifPreviewCanvas'), W, H);
      if (gen !== state.gifLoopGen) return;
      $('gifStatusBadge').textContent = `Frame ${state.gifIdx + 1}/${seq.length} • ${W}×${H} • ${delay}ms`;
      state.gifIdx = (state.gifIdx + 1) % seq.length;
      state.gifTimer = setTimeout(step, delay);
    };
    step();
  }

  /* ---------------- WORKSPACE 7: MEME, MOCKUP & INSPECTOR ---------------- */
  function setMockupSubTab(sub) {
    state.mkpSubTab = ['meme', 'device', 'info'].includes(sub) ? sub : 'meme';
    $$('[data-mkptab]').forEach((b) => b.classList.toggle('active', b.dataset.mkptab === state.mkpSubTab));
    $$('.mkp-ctrl').forEach((p) => p.classList.toggle('hidden', p.id !== `mkpCtrl-${state.mkpSubTab}`));
    scheduleMockupRender();
    scheduleSaveSettings();
  }

  function scheduleMockupRender() {
    if (mockupRaf) return;
    mockupRaf = requestAnimationFrame(() => {
      mockupRaf = 0;
      renderMockupWorkspace();
    });
  }

  function renderMockupWorkspace() {
    const showInfo = state.mkpSubTab === 'info';
    $('mkpCanvasWrap').classList.toggle('hidden', showInfo);
    $('mkpExportBar').classList.toggle('hidden', showInfo);
    $('inspCodeWrap').classList.toggle('hidden', !showInfo);
    if (showInfo) { renderInspectorSpecs(); return; }

    const cv = $('mockupCanvas');
    const ctx = cv.getContext('2d');
    const src = state.workCanvas;
    if (!src.width) return;

    if (state.mkpSubTab === 'meme') {
      const style = $('mmStyle').value;
      const top = $('mmUpper').checked ? ($('mmTop').value || '').toUpperCase() : ($('mmTop').value || '');
      const bot = $('mmUpper').checked ? ($('mmBot').value || '').toUpperCase() : ($('mmBot').value || '');
      const fs = parseFloat($('mmSize').value) || 44;
      const padTop = style === 'header' ? Math.max(96, fs * 2.1) : 0;
      const padBot = style === 'poster' ? Math.max(96, fs * 2.1) : 0;
      const W = src.width, H = src.height + padTop + padBot;
      cv.width = W; cv.height = H;
      if (style === 'header') { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, padTop); }
      ctx.drawImage(src, 0, padTop);
      if (style === 'poster') { ctx.fillStyle = $('mmStroke').value; ctx.fillRect(0, src.height, W, padBot); }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `900 ${fs}px Impact, Fredoka, sans-serif`;
      const drawTxt = (txt, y, col, strokeCol, useStroke) => {
        if (!txt) return;
        if (useStroke) { ctx.lineWidth = Math.max(4, fs * 0.16); ctx.strokeStyle = strokeCol; ctx.strokeText(txt, W / 2, y, W - 40); }
        ctx.fillStyle = col; ctx.fillText(txt, W / 2, y, W - 40);
      };
      if (style === 'impact') {
        drawTxt(top, fs * 0.9, $('mmColor').value, $('mmStroke').value, true);
        drawTxt(bot, H - fs * 0.85, $('mmColor').value, $('mmStroke').value, true);
      } else if (style === 'header') {
        drawTxt(top, padTop * 0.36, '#18181B', '', false);
        drawTxt(bot, padTop * 0.72, '#18181B', '', false);
      } else {
        drawTxt(top, 36, '#FFFFFF', '#18181B', true);
        drawTxt(bot, src.height + padBot / 2, $('mmColor').value, '', false);
      }
      ctx.textAlign = 'left';
      return;
    }

    const frame = $('dvFrame').value;
    const pad = parseFloat($('dvPad').value) || 64;
    const shad = parseFloat($('dvShad').value) || 24;
    const c1 = $('dvBg1').value, c2 = $('dvBg2').value;
    const label = $('dvLabel').value || '';
    const sw = Math.min(900, src.width);
    const sh = Math.round(sw * (src.height / src.width));
    const topBar = frame === 'browser' ? 44 : frame === 'laptop' || frame === 'tablet' ? 28 : frame === 'phone' ? 42 : 18;
    const botBar = frame === 'polaroid' ? 92 : frame === 'laptop' ? 44 : frame === 'phone' ? 42 : 18;
    const sidePad = frame === 'polaroid' ? 28 : frame === 'card' ? 0 : 18;
    const fw = sw + sidePad * 2, fh = sh + topBar + botBar;
    const W = fw + pad * 2, H = fh + pad * 2;
    cv.width = W; cv.height = H;
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, c1); grad.addColorStop(1, c2);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    if ($('dvDots').checked) {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (let y = 18; y < H; y += 30) for (let x = 18; x < W; x += 30) { ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.34)'; ctx.shadowBlur = shad; ctx.shadowOffsetY = Math.round(shad * 0.45);
    ctx.fillStyle = frame === 'polaroid' ? '#FFFFFF' : '#18181B';
    copyCanvasRoundRect(ctx, pad, pad, fw, fh, frame === 'phone' ? 38 : frame === 'polaroid' ? 6 : 20);
    ctx.fill();
    ctx.restore();
    if (frame === 'browser') {
      ctx.fillStyle = '#E5E7EB'; copyCanvasRoundRect(ctx, pad, pad, fw, topBar, 14); ctx.fill();
      ctx.fillRect(pad, pad + 24, fw, 20);
      ['#EF4444', '#F59E0B', '#22C55E'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(pad + 22 + i * 20, pad + 22, 6, 0, Math.PI * 2); ctx.fill(); });
      ctx.fillStyle = '#FFFFFF'; copyCanvasRoundRect(ctx, pad + 92, pad + 9, fw - 120, 26, 8); ctx.fill();
      ctx.fillStyle = '#374151'; ctx.font = 'bold 14px JetBrains Mono, monospace'; ctx.fillText(label, pad + 106, pad + 27);
    } else if (frame === 'laptop') {
      ctx.fillStyle = '#64748B'; copyCanvasRoundRect(ctx, pad - 24, pad + fh - 26, fw + 48, 22, 10); ctx.fill();
    } else if (frame === 'phone') {
      ctx.fillStyle = '#334155'; copyCanvasRoundRect(ctx, pad + fw / 2 - 50, pad + 16, 100, 10, 5); ctx.fill();
    }
    ctx.save();
    copyCanvasRoundRect(ctx, pad + sidePad, pad + topBar, sw, sh, frame === 'polaroid' ? 0 : 10);
    ctx.clip();
    ctx.drawImage(src, pad + sidePad, pad + topBar, sw, sh);
    ctx.restore();
    if (frame === 'polaroid' && label) {
      ctx.fillStyle = '#18181B'; ctx.font = 'bold 30px Fredoka, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(label, W / 2, pad + topBar + sh + 56); ctx.textAlign = 'left';
    }
  }

  async function renderInspectorSpecs() {
    const it = activeItem();
    if (!it) { $('inspSpecs').innerHTML = '<span class="text-ink-muted">No image loaded.</span>'; return; }
    const g = gcd(it.w, it.h);
    const mp = ((it.w * it.h) / 1e6).toFixed(2);
    const ram = formatBytes(it.w * it.h * 4);
    $('inspSpecs').innerHTML = [
      ['Name', it.name],
      ['Dimensions', `${it.w} × ${it.h} px`],
      ['Aspect Ratio', `${Math.round(it.w / g)}:${Math.round(it.h / g)} (${(it.w / it.h).toFixed(2)})`],
      ['Megapixels', `${mp} MP`],
      ['Decoded RGBA RAM', ram],
      ['Encoded Size', formatBytes(it.bytes)],
      ['EXIF / GPS', 'Stripped on save']
    ]
      .map(([k, v]) => `<div class="flex justify-between gap-2"><span class="text-ink-muted">${escapeHtml(k)}</span><span class="font-bold truncate">${escapeHtml(v)}</span></div>`)
      .join('');

    const key = `${it.id}@${it.rev}`;
    if (state.b64ItemKey !== key) {
      state.b64ItemKey = key;
      $('b64Out').value = '';
    }
  }

  /* ---------------- MEDIA MANAGER INTEGRATION ---------------- */
  function openMediaLibrary() {
    if (window.MediaManager && typeof window.MediaManager.open === 'function') window.MediaManager.open();
    else toast('Picture Library is unavailable.', 'error');
  }

  async function importFromMediaLibrary() {
    if (!window.MediaManager || typeof window.MediaManager.pick !== 'function') {
      toast('Picture Library is unavailable.', 'error');
      return;
    }
    const picked = await window.MediaManager.pick({ multiple: true, title: 'Import Images from Picture Library' });
    if (!picked) return;
    const refs = Array.isArray(picked) ? picked : [picked];
    if (!refs.length) return;
    const files = [];
    for (let i = 0; i < refs.length; i++) {
      const ref = refs[i];
      if (!ref) continue;
      try {
        let resolvedUrl = ref;
        if (window.KlassKitMediaInput && typeof window.KlassKitMediaInput.resolveUrl === 'function') {
          resolvedUrl = await window.KlassKitMediaInput.resolveUrl(ref);
        } else if (typeof window.resolveMediaUrl === 'function') {
          resolvedUrl = await window.resolveMediaUrl(ref);
        }
        const resp = await fetch(resolvedUrl);
        const blob = await resp.blob();
        const ext = extForMime(blob.type || 'image/png');
        files.push(new File([blob], `library-image-${Date.now()}-${i + 1}.${ext}`, { type: blob.type || 'image/png' }));
      } catch (err) {
        console.warn('[ImageStudio] Library import failed:', err);
      }
    }
    if (files.length) await handleFiles(files);
    else toast('Could not import selected image(s).', 'error');
  }

  async function saveBlobToMediaLibrary(blob, filename) {
    if (!blob) { toast('No image to save.', 'warn'); return null; }
    const safeName = filename || `workshop-${Date.now()}.png`;
    const file = blob instanceof File ? blob : new File([blob], safeName, { type: blob.type || 'image/png' });
    const canCloudUpload =
      (typeof window.isSandbox === 'function' ? !window.isSandbox() : false) &&
      (typeof window.uploadMediaWithMeta === 'function' || typeof window.uploadMedia === 'function');

    if (canCloudUpload) {
      try {
        const meta = typeof window.uploadMediaWithMeta === 'function'
          ? await window.uploadMediaWithMeta(file, 'library')
          : { url: await window.uploadMedia(file, 'library'), deduplicated: false };
        toast(meta.deduplicated ? 'Already in Picture Library (0 B used)' : 'Saved to Picture Library!', meta.deduplicated ? 'info' : 'success');
        return meta.ref || meta.url;
      } catch (err) {
        toast(err?.message || 'Could not upload to Picture Library', 'error');
        return null;
      }
    }

    const existing = (await idbGet(DB_KEY_LIBRARY)) || [];
    existing.push({ id: nextId('lib'), name: safeName, type: file.type || 'image/png', blob: file });
    await idbPut(DB_KEY_LIBRARY, existing);
    toast(`Saved "${safeName}" to Picture Library!`, 'success');
    playSfx('success');
    return true;
  }

  async function saveActiveToLibrary(exportAdjusted = true) {
    const it = activeItem();
    if (!it) { toast('Load an image first.', 'warn'); return; }
    const cv = exportAdjusted ? renderAdjustedExportCanvas() : state.workCanvas;
    const blob = await canvasToBlob(cv, 'image/png');
    await saveBlobToMediaLibrary(blob, `${sanitizeName(it.name)}-studio.png`);
  }

  /* ---------------- MODE & TAB ROUTING ---------------- */
  function renderActiveView() {
    if (state.appMode === 'quick') {
      scheduleQuickRender();
      return;
    }
    if (!activeItem() && state.activeTab !== 'batch' && state.activeTab !== 'collage') {
      if (state.activeTab === 'studio') renderStudio(false);
      else if (state.activeTab === 'cutout') renderCutoutStage();
      return;
    }
    if (state.activeTab === 'studio') scheduleStudioRender(false);
    else if (state.activeTab === 'draw') renderDrawStage();
    else if (state.activeTab === 'cutout') { renderCutoutStage(); extractDominantPalette(parseInt($('palCount').value, 10) || 6); }
    else if (state.activeTab === 'batch') { if (state.batSubTab === 'convert') renderBatchQueue(); }
    else if (state.activeTab === 'collage') scheduleCollageRender();
    else if (state.activeTab === 'gif') { if (state.gifDirty) renderGifFrameList(); restartGifPreviewLoop(); }
    else if (state.activeTab === 'mockup') scheduleMockupRender();
  }

  function setAppMode(mode, persist = true) {
    const next = mode === 'custom' ? 'custom' : 'quick';
    state.appMode = next;
    if (persist) {
      try { localStorage.setItem(MODE_KEY, next); } catch (_) {}
    }
    $('btn-mode-quick').classList.toggle('is-active', next === 'quick');
    $('btn-mode-quick').setAttribute('aria-selected', next === 'quick' ? 'true' : 'false');
    $('btn-mode-custom').classList.toggle('is-active', next === 'custom');
    $('btn-mode-custom').setAttribute('aria-selected', next === 'custom' ? 'true' : 'false');
    $('quick-panel').classList.toggle('hidden', next !== 'quick');
    $('custom-panel').classList.toggle('hidden', next !== 'custom');

    if (next !== 'custom') stopGifLoop();
    else {
      $$('.iw-tab-pill').forEach((p) => {
        const active = p.dataset.tab === state.activeTab;
        p.classList.toggle('active', active);
        p.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      $$('.iw-workspace-pane').forEach((p) => p.classList.toggle('active', p.id === `pane-${state.activeTab}`));
    }
    renderActiveView();
    if (persist) playSfx('click');
  }

  function switchTab(t, updateHash = true) {
    if (!VALID_TABS.includes(t)) t = 'studio';
    state.activeTab = t;
    $$('.iw-tab-pill').forEach((p) => {
      const active = p.dataset.tab === t;
      p.classList.toggle('active', active);
      p.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    $$('.iw-workspace-pane').forEach((p) => p.classList.toggle('active', p.id === `pane-${t}`));
    if (t !== 'gif') stopGifLoop();
    if (updateHash && window.location.hash !== `#${t}`) {
      try { history.replaceState(null, '', `#${t}`); } catch (_) {}
    }
    renderActiveView();
    scheduleSaveSettings();
  }

  /* ---------------- EVENT BINDINGS ---------------- */
  function bindEvents() {
    // Header & Mode Pill
    $('btn-mode-quick').addEventListener('click', () => setAppMode('quick'));
    $('btn-mode-custom').addEventListener('click', () => setAppMode('custom'));
    $('quickOpenCustomBtn').addEventListener('click', () => setAppMode('custom'));
    $('quickPdfBtn').addEventListener('click', () => { setAppMode('custom'); switchTab('batch'); setBatchSubTab('pdf'); });

    $('themeToggle').addEventListener('click', toggleDarkMode);
    $('btnSfxToggle').addEventListener('click', () => {
      state.sfxMuted = !state.sfxMuted;
      try { localStorage.setItem(SOUND_KEY, state.sfxMuted ? 'muted' : 'on'); } catch (_) {}
      updateSfxIcon();
    });
    $('btnShortcuts').addEventListener('click', () => {
      $('helpModal').classList.add('open');
      $('helpModal').setAttribute('aria-hidden', 'false');
    });
    document.addEventListener('click', (e) => {
      const closeBtn = e.target.closest('[data-close]');
      if (closeBtn) {
        const m = $(closeBtn.dataset.close);
        if (m) { m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); }
      }
      if (e.target.classList.contains('iw-modal-backdrop')) {
        e.target.classList.remove('open');
        e.target.setAttribute('aria-hidden', 'true');
      }
    });

    $('btnUndo').addEventListener('click', () => { if (state.historyIdx > 0) { restoreHistory(state.historyIdx - 1); playSfx('click'); } });
    $('btnRedo').addEventListener('click', () => { if (state.historyIdx < state.history.length - 1) { restoreHistory(state.historyIdx + 1); playSfx('click'); } });
    $('btnAddImages').addEventListener('click', () => $('globalImgInput').click());
    $('btnTrayAdd').addEventListener('click', () => $('globalImgInput').click());
    $('globalImgInput').addEventListener('change', (e) => { handleFiles(e.target.files); e.target.value = ''; });
    $('btnQuickExport').addEventListener('click', exportSingleStudio);

    const doPasteClip = async () => {
      try {
        const clip = await navigator.clipboard.read();
        for (const item of clip) {
          const t = item.types.find((x) => x.startsWith('image/'));
          if (t) {
            const blob = await item.getType(t);
            await handleFiles([new File([blob], 'pasted-image.png', { type: t })]);
            return;
          }
        }
        toast('No image found in clipboard.', 'warn');
      } catch (_) {
        toast('Press Ctrl+V directly to paste an image.', 'info');
      }
    };
    $('btnPasteClip').addEventListener('click', doPasteClip);
    $('quickPasteBtn').addEventListener('click', (e) => { e.stopPropagation(); doPasteClip(); });
    window.addEventListener('paste', (e) => {
      const items = Array.from(e.clipboardData?.items || []);
      const imgItem = items.find((x) => x.type.startsWith('image/'));
      if (imgItem) {
        const f = imgItem.getAsFile();
        if (f) handleFiles([new File([f], 'clipboard-image.png', { type: f.type })]);
      }
    });

    const saveBranchCopy = async () => {
      const it = activeItem();
      if (!it) { toast('Load an image first.', 'warn'); return; }
      const cv = renderAdjustedExportCanvas();
      const blob = await canvasToBlob(cv, 'image/png');
      await addBlobToTray(blob, `${sanitizeName(it.name)}-copy.png`, { mime: 'image/png', setActive: true });
      toast('Saved copy to Media Tray!', 'success');
      playSfx('success');
    };
    $('btnSaveBranch').addEventListener('click', saveBranchCopy);
    $('quickSaveCopyBtn').addEventListener('click', saveBranchCopy);

    const loadSamples = async () => {
      const samples = await buildSampleBlobs();
      let firstId = null;
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const it = await addBlobToTray(s.blob, s.name, { mime: s.mime, skipRender: true });
        if (i === 0) firstId = it.id;
      }
      await saveQueueToIDB();
      if (firstId) await selectActiveItem(firstId);
      renderTray();
      if (state.appMode === 'custom' && state.activeTab === 'batch') renderBatchQueue();
      if (state.appMode === 'custom' && state.activeTab === 'gif') renderGifFrameList();
      toast('Loaded 4 classroom sample images!', 'success');
      playSfx('success');
    };
    $('sampleImgBtn').addEventListener('click', loadSamples);
    $('quickSampleBtn').addEventListener('click', loadSamples);

    // MediaManager buttons
    $('mediaLibraryBtn').addEventListener('click', openMediaLibrary);
    $('libraryImportBtn').addEventListener('click', importFromMediaLibrary);
    $('quickImportLibBtn').addEventListener('click', (e) => { e.stopPropagation(); importFromMediaLibrary(); });
    $('saveQueueLibraryBtn').addEventListener('click', () => saveActiveToLibrary(false));
    $('saveEditorLibraryBtn').addEventListener('click', () => saveActiveToLibrary(true));
    $('saveCutoutLibraryBtn').addEventListener('click', async () => {
      const cv = state.cutPreviewCanvas || state.workCanvas;
      if (!cv.width) { toast('No image to save.', 'warn'); return; }
      const blob = await canvasToBlob(cv, 'image/png');
      await saveBlobToMediaLibrary(blob, `${sanitizeName(activeItem()?.name)}-nobg.png`);
    });
    $('quickSaveLibBtn').addEventListener('click', () => saveActiveToLibrary(true));
    $('quickDownloadBtn').addEventListener('click', exportSingleStudio);

    const confirmClear = async () => {
      if (!state.items.length) return;
      if (typeof window.showConfirmModal === 'function') {
        const ok = await window.showConfirmModal(
          'This removes all images from your local workshop tray. Images already saved in Picture Library are kept.',
          {
            title: 'Clear Tray Images?',
            confirmText: 'Clear All',
            cancelText: 'Cancel',
            icon: 'trash-2',
            iconColor: 'pink'
          }
        );
        if (!ok) return;
      } else if (!window.confirm('Clear all images from your local workshop tray?')) {
        return;
      }
      await clearAllImages();
      toast('Tray cleared.', 'info');
      playSfx('delete');
    };
    $('clearQueueBtn').addEventListener('click', confirmClear);
    $('quickClearBtn').addEventListener('click', confirmClear);

    // Quick dropzone & controls
    const qdz = $('quickDropZone');
    qdz.addEventListener('click', (e) => { if (!e.target.closest('button')) $('globalImgInput').click(); });
    qdz.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('globalImgInput').click(); } });
    qdz.addEventListener('dragover', (e) => { e.preventDefault(); qdz.classList.add('is-dragover'); });
    qdz.addEventListener('dragleave', () => qdz.classList.remove('is-dragover'));
    qdz.addEventListener('drop', (e) => { e.preventDefault(); qdz.classList.remove('is-dragover'); if (e.dataTransfer?.files?.length) handleFiles(e.dataTransfer.files); });

    $('quickTaskSelect').addEventListener('change', populateQuickActions);
    $('quickRunBtn').addEventListener('click', runQuickAction);
    $('quickBeforeBtn').addEventListener('click', () => {
      state.quickShowOriginal = !state.quickShowOriginal;
      scheduleQuickRender();
      playSfx('click');
    });

    // Global drag & drop
    let dragDepth = 0;
    window.addEventListener('dragenter', (e) => {
      if (e.dataTransfer?.types?.includes('Files')) { dragDepth++; $('globalDropOverlay').classList.add('show'); }
    });
    window.addEventListener('dragleave', () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) $('globalDropOverlay').classList.remove('show');
    });
    window.addEventListener('dragover', (e) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); });
    window.addEventListener('drop', (e) => {
      dragDepth = 0;
      $('globalDropOverlay').classList.remove('show');
      if (e.dataTransfer?.files?.length) { e.preventDefault(); handleFiles(e.dataTransfer.files); }
    });

    // Tray delegation
    $('trayList').addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-tdel]');
      if (delBtn) {
        e.stopPropagation();
        const id = delBtn.dataset.tdel;
        const target = state.items.find((x) => x.id === id);
        if (target) revokeItemUrls(target);
        state.items = state.items.filter((x) => x.id !== id);
        state.gifFrameIds = state.gifFrameIds.filter((x) => x !== id);
        state.collageOrder = state.collageOrder.filter((x) => x !== id);
        state.batchDirty = true;
        state.gifDirty = true;
        scheduleQueueSave();
        if (state.activeId === id) {
          if (state.items.length) selectActiveItem(state.items[0].id);
          else {
            state.activeId = null;
            state.workCanvas.width = 0; state.workCanvas.height = 0;
            clearHistory();
            renderActiveView();
          }
        }
        renderTray();
        if (state.appMode === 'custom' && state.activeTab === 'batch') renderBatchQueue();
        if (state.appMode === 'custom' && state.activeTab === 'gif') renderGifFrameList();
        playSfx('delete');
        return;
      }
      const tile = e.target.closest('[data-tid]');
      if (tile) { selectActiveItem(tile.dataset.tid); playSfx('click'); }
    });

    // Tab bar delegation
    $$('.iw-tab-pill').forEach((p) => p.addEventListener('click', () => { switchTab(p.dataset.tab); playSfx('click'); }));

    // Workspace 1: Studio
    $('stRotR').addEventListener('click', () => rotateWork(Math.PI / 2));
    $('stRotL').addEventListener('click', () => rotateWork(-Math.PI / 2));
    $('stFlipH').addEventListener('click', () => flipWork(true, false));
    $('stFlipV').addEventListener('click', () => flipWork(false, true));
    $('stAngle').addEventListener('input', (e) => { $('stAngleVal').textContent = `${e.target.value}°`; });
    $('stApplyAngle').addEventListener('click', () => {
      const deg = parseFloat($('stAngle').value) || 0;
      if (!deg) return;
      transformWork((c) => {
        const rad = (deg * Math.PI) / 180;
        const nw = Math.round(Math.abs(c.width * Math.cos(rad)) + Math.abs(c.height * Math.sin(rad)));
        const nh = Math.round(Math.abs(c.width * Math.sin(rad)) + Math.abs(c.height * Math.cos(rad)));
        const o = makeCanvas(nw, nh);
        const x = o.getContext('2d');
        x.translate(nw / 2, nh / 2); x.rotate(rad); x.drawImage(c, -c.width / 2, -c.height / 2);
        return o;
      });
      $('stAngle').value = 0; $('stAngleVal').textContent = '0°';
    });
    $('stTrimBtn').addEventListener('click', trimWork);

    // Filter presets & adjustment sliders delegation
    $('filterPresetGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-preset]');
      if (!btn) return;
      const p = FILTER_PRESETS.find((x) => x.id === btn.dataset.preset);
      if (!p) return;
      state.adj = { ...defaultAdj(), ...p.adj };
      state.activePreset = p.id;
      syncAdjSlidersUI();
      scheduleStudioRender(false);
      playSfx('click');
    });
    $('adjSlidersBox').addEventListener('input', (e) => {
      const key = e.target.dataset.adj;
      if (!key) return;
      state.adj[key] = parseFloat(e.target.value);
      const vl = $(`adjv_${key}`);
      if (vl) vl.textContent = String(state.adj[key]);
      state.activePreset = 'custom';
      scheduleStudioRender(true);
    });
    $('adjSlidersBox').addEventListener('change', (e) => {
      if (e.target.dataset.adj) scheduleStudioRender(false);
    });

    // Crop controls + corner resize handles
    $('btnToggleCrop').addEventListener('click', () => setCropActive(!state.cropActive));
    $('cropAspect').addEventListener('change', () => { enforceCropAspect(); updateCropBoxGeometry(); });
    $('btnApplyCrop').addEventListener('click', () => {
      if (!state.cropActive) return;
      transformWork((c) => {
        const x = Math.round(state.crop.x * c.width);
        const y = Math.round(state.crop.y * c.height);
        const w = Math.max(8, Math.round(state.crop.w * c.width));
        const h = Math.max(8, Math.round(state.crop.h * c.height));
        const o = makeCanvas(w, h);
        o.getContext('2d').drawImage(c, x, y, w, h, 0, 0, w, h);
        return o;
      });
      setCropActive(false);
      toast('Crop applied!', 'success');
    });
    $('cropBox').addEventListener('pointerdown', (e) => {
      const handle = e.target.dataset.ch;
      e.stopPropagation();
      const r = $('cropOverlay').getBoundingClientRect();
      const sx = e.clientX, sy = e.clientY;
      const start = { ...state.crop };
      const mv = (ev) => {
        const dx = (ev.clientX - sx) / r.width;
        const dy = (ev.clientY - sy) / r.height;
        if (!handle) {
          state.crop.x = Math.max(0, Math.min(1 - start.w, start.x + dx));
          state.crop.y = Math.max(0, Math.min(1 - start.h, start.y + dy));
        } else {
          let x1 = start.x, y1 = start.y, x2 = start.x + start.w, y2 = start.y + start.h;
          if (handle.includes('w')) x1 = Math.max(0, Math.min(x2 - 0.06, start.x + dx));
          if (handle.includes('e')) x2 = Math.min(1, Math.max(x1 + 0.06, start.x + start.w + dx));
          if (handle.includes('n')) y1 = Math.max(0, Math.min(y2 - 0.06, start.y + dy));
          if (handle.includes('s')) y2 = Math.min(1, Math.max(y1 + 0.06, start.y + start.h + dy));
          state.crop.x = x1; state.crop.y = y1; state.crop.w = x2 - x1; state.crop.h = y2 - y1;
          enforceCropAspect(handle);
        }
        updateCropBoxGeometry();
      };
      const up = () => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
    $('cropOverlay').addEventListener('pointerdown', (e) => {
      if (e.target !== $('cropOverlay')) return;
      const r = $('cropOverlay').getBoundingClientRect();
      const sx = (e.clientX - r.left) / r.width;
      const sy = (e.clientY - r.top) / r.height;
      const mv = (ev) => {
        const ex = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
        const ey = Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height));
        state.crop.x = Math.min(sx, ex); state.crop.y = Math.min(sy, ey);
        state.crop.w = Math.max(0.05, Math.abs(ex - sx)); state.crop.h = Math.max(0.05, Math.abs(ey - sy));
        enforceCropAspect();
        updateCropBoxGeometry();
      };
      const up = () => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });

    // Resize
    $('rszW').addEventListener('input', () => {
      if ($('rszLock').checked && state.workCanvas.width && +$('rszW').value > 0) {
        $('rszH').value = Math.max(1, Math.round((+$('rszW').value) * (state.workCanvas.height / state.workCanvas.width)));
      }
    });
    $('rszH').addEventListener('input', () => {
      if ($('rszLock').checked && state.workCanvas.height && +$('rszH').value > 0) {
        $('rszW').value = Math.max(1, Math.round((+$('rszH').value) * (state.workCanvas.width / state.workCanvas.height)));
      }
    });
    $('rszQuickRow').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.rw) { $('rszW').value = b.dataset.rw; $('rszW').dispatchEvent(new Event('input')); }
      else if (b.dataset.pct) {
        const p = parseFloat(b.dataset.pct);
        $('rszW').value = Math.round(state.workCanvas.width * p);
        $('rszH').value = Math.round(state.workCanvas.height * p);
      }
    });
    $('btnApplyResize').addEventListener('click', () => {
      const nw = Math.max(16, Math.min(4096, parseInt($('rszW').value, 10) || state.workCanvas.width));
      const nh = Math.max(16, Math.min(4096, parseInt($('rszH').value, 10) || state.workCanvas.height));
      transformWork((c) => {
        const o = makeCanvas(nw, nh);
        const ctx = o.getContext('2d');
        ctx.imageSmoothingEnabled = !$('rszPixel').checked;
        ctx.drawImage(c, 0, 0, nw, nh);
        return o;
      });
      toast(`Resized to ${nw}×${nh}px`, 'success');
    });

    $('btnResetAdj').addEventListener('click', () => { state.adj = defaultAdj(); state.activePreset = 'original'; syncAdjSlidersUI(); scheduleStudioRender(false); playSfx('click'); });
    $('btnBakeAdj').addEventListener('click', async () => {
      if (!hasNonDefaultAdj(state.adj)) { toast('No adjustments to bake.', 'info'); return; }
      const tmp = makeCanvas();
      renderAdjustedCanvas(state.workCanvas, tmp, state.adj, 0);
      state.workCanvas.getContext('2d', { willReadFrequently: true }).clearRect(0, 0, state.workCanvas.width, state.workCanvas.height);
      state.workCanvas.getContext('2d', { willReadFrequently: true }).drawImage(tmp, 0, 0);
      state.adj = defaultAdj();
      state.activePreset = 'original';
      syncAdjSlidersUI();
      await commitWorkCanvasToHistory();
      scheduleStudioRender(false);
      playSfx('success');
      toast('Adjustments baked into image!', 'success');
    });
    $('btnResetOriginal').addEventListener('click', async () => {
      if (!state.origCanvas.width) return;
      state.workCanvas.width = state.origCanvas.width;
      state.workCanvas.height = state.origCanvas.height;
      state.workCanvas.getContext('2d', { willReadFrequently: true }).drawImage(state.origCanvas, 0, 0);
      state.adj = defaultAdj();
      state.activePreset = 'original';
      syncResizeInputs();
      syncAdjSlidersUI();
      await commitWorkCanvasToHistory();
      scheduleStudioRender(false);
      playSfx('click');
    });
    $('btnToggleChecker').addEventListener('click', () => { state.checkerOn = !state.checkerOn; $('studioFrame').classList.toggle('iw-checker-bg', state.checkerOn); });
    $('btnSplitCompare').addEventListener('click', () => { state.splitOn = !state.splitOn; scheduleStudioRender(false); });
    $('splitDivider').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const r = $('studioFrame').getBoundingClientRect();
      const mv = (ev) => {
        state.splitRatio = Math.max(0.05, Math.min(0.95, (ev.clientX - r.left) / r.width));
        $('splitOverlay').style.clipPath = `inset(0 ${(1 - state.splitRatio) * 100}% 0 0)`;
        $('splitDivider').style.left = `${state.splitRatio * 100}%`;
      };
      const up = () => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
    $('stZoomIn').addEventListener('click', () => { state.zoom = Math.min(3, (state.zoom || 1) + 0.25); scheduleStudioRender(false); });
    $('stZoomOut').addEventListener('click', () => { state.zoom = Math.max(0.25, (state.zoom || 1) - 0.25); scheduleStudioRender(false); });
    $('stZoomFit').addEventListener('click', () => { state.zoom = 0; scheduleStudioRender(false); });
    $('stZoom100').addEventListener('click', () => { state.zoom = 1; scheduleStudioRender(false); });
    $('btnDownloadSingle').addEventListener('click', exportSingleStudio);
    $('btnCopyImg').addEventListener('click', async () => {
      if (!activeItem()) return;
      try {
        const cv = renderAdjustedExportCanvas();
        const blob = await canvasToBlob(cv, 'image/png');
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        toast('Copied PNG to clipboard!', 'success');
      } catch (_) {
        toast('Clipboard image copy is not permitted in this browser context.', 'warn');
      }
    });
    $('expFmt').addEventListener('change', scheduleSaveSettings);
    $('expSingleQual').addEventListener('change', scheduleSaveSettings);

    // Workspace 2: Draw
    $('drawToolGrid').addEventListener('click', (e) => {
      const b = e.target.closest('[data-dtool]');
      if (!b) return;
      if (b.dataset.dtool === 'image') { $('drawImgInput').click(); return; }
      setDrawTool(b.dataset.dtool);
      playSfx('click');
    });
    $('drawStampGrid').addEventListener('click', (e) => {
      const b = e.target.closest('[data-dst]');
      if (!b) return;
      const st = DRAW_STAMPS[+b.dataset.dst];
      if (!st) return;
      addDrawLayer({ type: 'stamp', x: 0.34, y: 0.12, w: 0.28, h: 0.095, text: st.label, color: st.color, opacity: 0.94, rot: -8 });
    });
    $('drawImgInput').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f || !state.workCanvas.width) return;
      const url = URL.createObjectURL(f);
      try {
        const im = await loadImg(url);
        addDrawLayer({
          type: 'image', x: 0.3, y: 0.25, w: 0.28,
          h: Math.min(0.45, 0.28 * (im.naturalHeight / im.naturalWidth) * (state.workCanvas.width / state.workCanvas.height)),
          url, opacity: 1, rot: 0
        });
      } catch (_) { URL.revokeObjectURL(url); toast('Could not load overlay image.', 'error'); }
      e.target.value = '';
    });
    $('drSize').addEventListener('input', (e) => { $('drSizeVal').textContent = e.target.value; });
    $('drOpacity').addEventListener('input', (e) => { $('drOpVal').textContent = `${e.target.value}%`; });
    $('btnDrPutStamp').addEventListener('click', () => {
      const t = ($('drCustomStamp').value || '').trim();
      if (!t) return;
      addDrawLayer({ type: 'stamp', x: 0.32, y: 0.16, w: 0.3, h: 0.09, text: t.toUpperCase(), color: $('drColor').value, opacity: 0.95, rot: -6 });
      $('drCustomStamp').value = '';
    });
    $('btnFlattenDraw').addEventListener('click', flattenDrawToWorkCanvas);
    $('btnClearDraw').addEventListener('click', () => {
      revokeDrawLayerUrls(state.drawLayers);
      state.drawLayers = [];
      state.selectedLayerId = null;
      renderDrawInkCanvas();
      renderDrawOverlayDom();
      playSfx('delete');
    });
    $('drSelText').addEventListener('input', (e) => {
      const l = state.drawLayers.find((x) => x.id === state.selectedLayerId);
      if (!l) return;
      l.text = e.target.value;
      const domEl = $('drawOverlay').querySelector(`[data-lid="${CSS.escape(l.id)}"]`);
      if (domEl) {
        const rh = domEl.querySelector('.draw-rh');
        domEl.textContent = l.text || '';
        if (rh) domEl.appendChild(rh);
      } else {
        renderDrawOverlayDom();
      }
    });
    $('drSelColor').addEventListener('input', (e) => { const l = state.drawLayers.find((x) => x.id === state.selectedLayerId); if (l) { l.color = e.target.value; renderDrawOverlayDom(); } });
    $('drSelRot').addEventListener('input', (e) => { const l = state.drawLayers.find((x) => x.id === state.selectedLayerId); if (l) { l.rot = parseFloat(e.target.value) || 0; renderDrawOverlayDom(); } });
    $('drSelOp').addEventListener('input', (e) => { const l = state.drawLayers.find((x) => x.id === state.selectedLayerId); if (l) { l.opacity = parseFloat(e.target.value) / 100; renderDrawOverlayDom(); } });
    $('btnDrDup').addEventListener('click', () => {
      const l = state.drawLayers.find((x) => x.id === state.selectedLayerId);
      if (!l) return;
      const c = { ...l, pts: l.pts ? l.pts.map((p) => p.slice()) : undefined, id: nextId('ly'), x: Math.min(0.85, l.x + 0.03), y: Math.min(0.85, l.y + 0.03) };
      if (c.type === 'image' && c.url) retainDrawLayerUrl(c.url);
      state.drawLayers.push(c); state.selectedLayerId = c.id;
      renderDrawInkCanvas(); renderDrawOverlayDom();
    });
    $('btnDrFront').addEventListener('click', () => {
      const i = state.drawLayers.findIndex((x) => x.id === state.selectedLayerId);
      if (i >= 0) { const [it] = state.drawLayers.splice(i, 1); state.drawLayers.push(it); renderDrawInkCanvas(); renderDrawOverlayDom(); }
    });
    $('btnDrDel').addEventListener('click', () => {
      const target = state.drawLayers.find((x) => x.id === state.selectedLayerId);
      if (target && target.type === 'image' && target.url) releaseDrawLayerUrl(target.url);
      state.drawLayers = state.drawLayers.filter((x) => x.id !== state.selectedLayerId);
      state.selectedLayerId = null;
      renderDrawInkCanvas(); renderDrawOverlayDom(); playSfx('delete');
    });

    // Delegated overlay dragging/resizing
    $('drawOverlay').addEventListener('pointerdown', (e) => {
      const rh = e.target.closest('[data-rh]');
      if (rh) {
        const l = state.drawLayers.find((x) => x.id === rh.dataset.rh);
        if (l) startDrawResize(e, l);
        return;
      }
      const item = e.target.closest('[data-lid]');
      if (item && state.drawTool === 'select') {
        e.stopPropagation();
        const l = state.drawLayers.find((x) => x.id === item.dataset.lid);
        if (l) { state.selectedLayerId = l.id; renderDrawOverlayDom(); startDrawDrag(e, l); }
        return;
      }
      if (e.target === $('drawOverlay')) { state.selectedLayerId = null; renderDrawOverlayDom(); }
    });
    $('drLayerList').addEventListener('click', (e) => {
      const del = e.target.closest('[data-dl-del]');
      if (del) {
        e.stopPropagation();
        const target = state.drawLayers.find((x) => x.id === del.dataset.dlDel);
        if (target && target.type === 'image' && target.url) releaseDrawLayerUrl(target.url);
        state.drawLayers = state.drawLayers.filter((x) => x.id !== del.dataset.dlDel);
        if (state.selectedLayerId === del.dataset.dlDel) state.selectedLayerId = null;
        renderDrawInkCanvas(); renderDrawOverlayDom(); playSfx('delete');
        return;
      }
      const row = e.target.closest('[data-dl-id]');
      if (row) { state.selectedLayerId = row.dataset.dlId; renderDrawOverlayDom(); }
    });

    // Draw ink pointer engine with continuous eraser strokes
    const dic = $('drawInkCanvas');
    let lastEraserPt = null;
    const normD = (ev) => {
      const r = dic.getBoundingClientRect();
      return [Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height))];
    };
    const stampEraser = (pt1, pt2, size) => {
      const W = state.workCanvas.width, H = state.workCanvas.height;
      const ctx = state.workCanvas.getContext('2d', { willReadFrequently: true });
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = size * 3;
      ctx.beginPath();
      ctx.moveTo(pt1[0] * W, pt1[1] * H);
      ctx.lineTo(pt2[0] * W, pt2[1] * H);
      ctx.stroke();
      ctx.restore();
      invalidateCutoutPreview();
      if (!eraserRaf) {
        eraserRaf = requestAnimationFrame(() => {
          eraserRaf = 0;
          const bcv = $('drawBaseCanvas');
          if (!bcv || !state.workCanvas.width) return;
          const bctx = bcv.getContext('2d');
          bctx.clearRect(0, 0, bcv.width, bcv.height);
          bctx.drawImage(state.workCanvas, 0, 0);
        });
      }
    };
    dic.addEventListener('pointerdown', (ev) => {
      const t = state.drawTool;
      if (t === 'select' || !state.workCanvas.width) return;
      const [nx, ny] = normD(ev);
      const color = $('drColor').value, fill = $('drFill').value, useFill = $('drUseFill').checked;
      const size = parseFloat($('drSize').value) || 16;
      const opacity = (parseFloat($('drOpacity').value) || 100) / 100;
      const font = $('drFont').value, outline = $('drOutline').checked, dash = $('drDash').checked;
      if (t === 'text' || t === 'bubble') {
        addDrawLayer({
          type: t, x: nx, y: ny, w: 0.3, h: t === 'bubble' ? 0.14 : 0.1,
          text: t === 'bubble' ? 'Great idea!' : 'TYPE HERE',
          color: t === 'bubble' ? '#18181B' : color,
          fill: t === 'bubble' ? '#FFFFFF' : fill,
          useFill: t === 'bubble' ? true : useFill,
          size: Math.max(20, size), opacity, font, outline, rot: 0
        });
        $('drSelText').focus();
        return;
      }
      if (t === 'eraser') {
        isDrawingLayer = true;
        activeDrawStroke = { type: 'eraser', size };
        lastEraserPt = [nx, ny];
        stampEraser(lastEraserPt, lastEraserPt, size);
        return;
      }
      if (t === 'brush' || t === 'highlight') {
        isDrawingLayer = true;
        activeDrawStroke = { id: nextId('ly'), type: t, pts: [[nx, ny]], color: t === 'highlight' ? (useFill ? fill : '#FDE047') : color, size: t === 'highlight' ? Math.max(18, size * 1.4) : size, opacity: t === 'highlight' ? 0.38 : opacity };
        return;
      }
      isDrawingLayer = true;
      activeDrawStroke = { id: nextId('ly'), type: t, sx: nx, sy: ny, x: nx, y: ny, w: 0, h: 0, x1: nx, y1: ny, x2: nx, y2: ny, color, fill, useFill, size, opacity, dash, rot: 0 };
    });
    dic.addEventListener('pointermove', (ev) => {
      if (!isDrawingLayer || !activeDrawStroke) return;
      const pt = normD(ev);
      if (activeDrawStroke.type === 'eraser') {
        stampEraser(lastEraserPt || pt, pt, activeDrawStroke.size);
        lastEraserPt = pt;
        return;
      }
      if (activeDrawStroke.type === 'brush' || activeDrawStroke.type === 'highlight') {
        activeDrawStroke.pts.push(pt);
      } else {
        activeDrawStroke.x2 = pt[0]; activeDrawStroke.y2 = pt[1];
        activeDrawStroke.x = Math.min(activeDrawStroke.sx, pt[0]);
        activeDrawStroke.y = Math.min(activeDrawStroke.sy, pt[1]);
        activeDrawStroke.w = Math.abs(pt[0] - activeDrawStroke.sx);
        activeDrawStroke.h = Math.abs(pt[1] - activeDrawStroke.sy);
      }
      scheduleDrawInkRender();
    });
    const finishDrawStroke = () => {
      if (!isDrawingLayer || !activeDrawStroke) return;
      isDrawingLayer = false;
      const a = activeDrawStroke;
      activeDrawStroke = null;
      lastEraserPt = null;
      if (a.type === 'eraser') {
        const cur = activeItem();
        if (cur) cur.mime = 'image/png';
        commitWorkCanvasToHistory();
        return;
      }
      if ((a.type === 'brush' || a.type === 'highlight') && a.pts.length < 2) { renderDrawInkCanvas(); return; }
      if (a.type !== 'brush' && a.type !== 'highlight' && a.type !== 'line' && a.type !== 'arrow' && (a.w < 0.015 || a.h < 0.015)) { renderDrawInkCanvas(); return; }
      delete a.sx; delete a.sy;
      state.drawLayers.push(a);
      if (a.type !== 'brush' && a.type !== 'highlight' && a.type !== 'line' && a.type !== 'arrow') state.selectedLayerId = a.id;
      renderDrawInkCanvas();
      renderDrawOverlayDom();
      playSfx('click');
    };
    window.addEventListener('pointerup', finishDrawStroke);
    window.addEventListener('pointercancel', finishDrawStroke);

    // Workspace 3: Cutout & Palette
    $('bgTol').addEventListener('input', (e) => { $('bgTolVal').textContent = e.target.value; });
    $('bgFeather').addEventListener('input', (e) => { $('bgFeatherVal').textContent = e.target.value; });
    $('stkWidth').addEventListener('input', (e) => { $('stkWidthVal').textContent = `${e.target.value}px`; });
    $('btnBgEyedrop').addEventListener('click', () => { state.eyedropPicking = true; toast('Click the background color directly on the image.', 'info'); });

    $('cutoutCanvas').addEventListener('pointermove', (e) => {
      const px = sampleCutoutPixel(e);
      if (!px) return;
      const hex = rgbToHex(px.r, px.g, px.b);
      const [h, s, l] = rgbToHsl(px.r, px.g, px.b);
      $('eyeSwatch').style.background = hex;
      $('eyeReadout').textContent = `${hex}  RGB(${px.r},${px.g},${px.b})  HSL(${h},${s}%,${l}%)`;
    });
    $('cutoutCanvas').addEventListener('click', (e) => {
      const px = sampleCutoutPixel(e);
      if (!px) return;
      const hex = rgbToHex(px.r, px.g, px.b);
      if (state.eyedropPicking) {
        $('bgKeyColor').value = hex;
        state.eyedropPicking = false;
        toast(`Picked key color ${hex}`, 'success');
        playSfx('click');
      } else {
        navigator.clipboard?.writeText(hex).catch(() => {});
        toast(`Copied ${hex}`, 'info');
      }
    });
    $('btnPreviewCutout').addEventListener('click', () => { state.cutPreviewCanvas = computeCutoutCanvas(); renderCutoutStage(); playSfx('click'); });
    $('btnCutReset').addEventListener('click', () => { invalidateCutoutPreview(); renderCutoutStage(); });
    $('btnApplyCutout').addEventListener('click', async () => {
      if (!state.workCanvas.width) return;
      const c = state.cutPreviewCanvas || computeCutoutCanvas();
      replaceWorkCanvas(c);
      const cur = activeItem();
      if (cur) cur.mime = 'image/png';
      await commitWorkCanvasToHistory();
      renderCutoutStage();
      toast('Background removed!', 'success');
      playSfx('success');
    });
    $('btnAiCutout').addEventListener('click', runAiBackgroundRemoval);
    $('btnPickBgImg').addEventListener('click', () => $('bgImgInput').click());
    $('bgImgInput').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const u = URL.createObjectURL(f);
      try { state.customBgImg = await loadImg(u); $('bgFillMode').value = 'image'; toast('Custom background loaded!', 'success'); }
      catch (_) { toast('Could not load background image.', 'error'); }
      finally { URL.revokeObjectURL(u); }
      e.target.value = '';
    });
    $('btnApplyBackdrop').addEventListener('click', async () => {
      const src = state.cutPreviewCanvas || state.workCanvas;
      if (!src.width) return;
      const res = applyBackdropToCanvas(src);
      replaceWorkCanvas(res);
      await commitWorkCanvasToHistory();
      renderCutoutStage();
      toast('Backdrop applied!', 'success');
      playSfx('success');
    });
    $('btnApplySticker').addEventListener('click', async () => {
      const src = state.cutPreviewCanvas || state.workCanvas;
      if (!src.width) return;
      const res = addStickerOutline(src, $('stkColor').value, parseInt($('stkWidth').value, 10) || 8);
      replaceWorkCanvas(res);
      const cur = activeItem();
      if (cur) cur.mime = 'image/png';
      await commitWorkCanvasToHistory();
      renderCutoutStage();
      syncResizeInputs();
      toast('Die-cut sticker contour added!', 'success');
      playSfx('success');
    });
    $('btnColorSwap').addEventListener('click', async () => {
      if (!state.workCanvas.width) return;
      const from = hexToRgb($('repFrom').value), to = hexToRgb($('repTo').value);
      const tol = parseFloat($('repTol').value) || 40;
      const tolSq = tol * tol;
      const ctx = state.workCanvas.getContext('2d', { willReadFrequently: true });
      const img = ctx.getImageData(0, 0, state.workCanvas.width, state.workCanvas.height);
      const d = img.data;
      let count = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 20) continue;
        const dr = d[i] - from.r, dg = d[i + 1] - from.g, db = d[i + 2] - from.b;
        if (dr * dr + dg * dg + db * db <= tolSq) {
          d[i] = to.r; d[i + 1] = to.g; d[i + 2] = to.b; count++;
        }
      }
      ctx.putImageData(img, 0, 0);
      invalidateCutoutPreview();
      await commitWorkCanvasToHistory();
      renderCutoutStage();
      toast(`Swapped ${count.toLocaleString()} pixels!`, 'success');
      playSfx('success');
    });
    $('btnExtractPal').addEventListener('click', () => { extractDominantPalette(parseInt($('palCount').value, 10) || 6, true); playSfx('success'); });
    $('palSwatches').addEventListener('click', (e) => {
      const b = e.target.closest('[data-copy-hex]');
      if (!b) return;
      navigator.clipboard?.writeText(b.dataset.copyHex).catch(() => {});
      toast(`Copied ${b.dataset.copyHex}`, 'success');
      playSfx('click');
    });
    $('btnPalCss').addEventListener('click', async () => {
      const pal = state.extractedPalette.length ? state.extractedPalette : extractDominantPalette(6, true);
      if (!pal.length) { toast('Load an image first.', 'warn'); return; }
      const css = `:root {\n${pal.map((p, i) => `  --palette-${i + 1}: ${p.hex};`).join('\n')}\n}`;
      try { await navigator.clipboard.writeText(css); } catch (_) {}
      toast('Copied CSS variables!', 'success');
    });
    $('btnPalJson').addEventListener('click', () => {
      const pal = state.extractedPalette.length ? state.extractedPalette : extractDominantPalette(6, true);
      if (!pal.length) { toast('Load an image first.', 'warn'); return; }
      downloadBlob(new Blob([JSON.stringify(pal, null, 2)], { type: 'application/json' }), 'klasskit-palette.json');
    });
    $('btnPalCard').addEventListener('click', async () => {
      const pal = state.extractedPalette.length ? state.extractedPalette : extractDominantPalette(6, true);
      if (!pal.length) { toast('Load an image first.', 'warn'); return; }
      const cv = makeCanvas(960, 360);
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#FAF7F2'; ctx.fillRect(0, 0, 960, 360);
      ctx.fillStyle = '#18181B'; ctx.font = 'bold 28px Fredoka, sans-serif'; ctx.fillText('COLOR PALETTE — KLASSKIT IMAGE STUDIO', 36, 52);
      const cw = (960 - 72 - (pal.length - 1) * 12) / Math.max(1, pal.length);
      pal.forEach((p, i) => {
        const x = 36 + i * (cw + 12);
        ctx.fillStyle = p.hex; copyCanvasRoundRect(ctx, x, 80, cw, 190, 16); ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = '#18181B'; ctx.stroke();
        ctx.fillStyle = '#18181B'; ctx.font = 'bold 18px JetBrains Mono, monospace'; ctx.fillText(p.hex, x + 6, 304);
        ctx.font = 'bold 14px Nunito, sans-serif'; ctx.fillText(`${p.pct.toFixed(1)}%`, x + 6, 326);
      });
      downloadBlob(await canvasToBlob(cv, 'image/png'), 'klasskit-palette-card.png');
    });

    // Workspace 4: Batch & PDF
    $$('[data-batsub]').forEach((b) => b.addEventListener('click', () => { setBatchSubTab(b.dataset.batsub); playSfx('click'); }));
    $('batchPresetRow').addEventListener('click', (e) => {
      const b = e.target.closest('[data-bp]');
      if (!b) return;
      const presets = {
        webp: { fmt: 'webp', qual: 76, mode: 'maxW', val: 1200, flt: 'original' },
        whatsapp: { fmt: 'jpeg', qual: 72, mode: 'maxW', val: 1280, flt: 'original' },
        bw: { fmt: 'png', qual: 92, mode: 'none', val: 1280, flt: 'inksave' },
        square: { fmt: 'jpeg', qual: 86, mode: 'squareContain', val: 1080, flt: 'original' },
        icon: { fmt: 'png', qual: 92, mode: 'squareContain', val: 256, flt: 'original' }
      };
      const p = presets[b.dataset.bp];
      if (!p) return;
      $('batFmt').value = p.fmt; $('batQual').value = p.qual; $('batRszMode').value = p.mode; $('batRszVal').value = p.val; $('batFilter').value = p.flt;
      scheduleSaveSettings();
      toast(`Preset "${b.textContent}" applied!`, 'info');
      playSfx('click');
    });
    $('btnBatWmLogo').addEventListener('click', () => $('batchWmInput').click());
    $('batchWmInput').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const u = URL.createObjectURL(f);
      try { state.batchWmLogoImg = await loadImg(u); $('batWmLogoName').textContent = `Logo: ${f.name}`; $('batWmOn').checked = true; }
      catch (_) { toast('Could not load watermark logo.', 'error'); }
      finally { URL.revokeObjectURL(u); }
      e.target.value = '';
    });
    $('btnRunBatchZip').addEventListener('click', async () => {
      if (!state.items.length) { toast('Add images to the tray first.', 'warn'); return; }
      let JSZip;
      try { JSZip = await ensureJSZip(); } catch (_) { toast('Could not load JSZip CDN.', 'error'); return; }
      const fmt = $('batFmt').value;
      const mime = fmt === 'png' ? 'image/png' : fmt === 'webp' ? 'image/webp' : 'image/jpeg';
      const q = Math.max(0.25, Math.min(1, (parseFloat($('batQual').value) || 84) / 100));
      const pat = $('batPattern').value || '{name}_{w}x{h}';
      const today = new Date().toISOString().slice(0, 10);
      const zip = new JSZip();
      showProgress('Batch Exporting ZIP', `Processing ${state.items.length} image(s)...`, 10);
      try {
        for (let i = 0; i < state.items.length; i++) {
          const it = state.items[i];
          const cv = await renderBatchItemToCanvas(it);
          const blob = await canvasToBlob(cv, mime, q);
          const fname = pat.replace(/\{name\}/g, sanitizeName(it.name)).replace(/\{n\}/g, String(i + 1).padStart(2, '0')).replace(/\{w\}/g, cv.width).replace(/\{h\}/g, cv.height).replace(/\{date\}/g, today) + '.' + (fmt === 'jpeg' ? 'jpg' : fmt);
          zip.file(fname, blob);
          showProgress('Batch Exporting ZIP', fname, 10 + ((i + 1) / state.items.length) * 80);
        }
        downloadBlob(await zip.generateAsync({ type: 'blob' }), `klasskit-batch-${fmt}.zip`);
        playSfx('success');
        toast(`Downloaded ZIP of ${state.items.length} images!`, 'success');
      } finally { hideProgress(); }
    });
    $('btnRunBatchPdf').addEventListener('click', async () => {
      if (!state.items.length) { toast('Add images to the tray first.', 'warn'); return; }
      let PDFLib;
      try { PDFLib = await ensurePDFLib(); } catch (_) { toast('Could not load pdf-lib CDN.', 'error'); return; }
      showProgress('Building A4 PDF Pack', `Embedding ${state.items.length} image(s)...`, 15);
      try {
        const { PDFDocument } = PDFLib;
        const doc = await PDFDocument.create();
        for (let i = 0; i < state.items.length; i++) {
          const cv = await renderBatchItemToCanvas(state.items[i]);
          const blob = await canvasToBlob(cv, 'image/png');
          const emb = await doc.embedPng(new Uint8Array(await blob.arrayBuffer()));
          const land = emb.width > emb.height;
          const pw = land ? 841.89 : 595.28, ph = land ? 595.28 : 841.89;
          const p = doc.addPage([pw, ph]);
          const s = Math.min((pw - 48) / emb.width, (ph - 48) / emb.height);
          p.drawImage(emb, { x: (pw - emb.width * s) / 2, y: (ph - emb.height * s) / 2, width: emb.width * s, height: emb.height * s });
          showProgress('Building A4 PDF Pack', `Page ${i + 1}/${state.items.length}`, 15 + ((i + 1) / state.items.length) * 75);
        }
        downloadBlob(new Blob([await doc.save()], { type: 'application/pdf' }), 'klasskit-images-pack.pdf');
        playSfx('success');
        toast('Downloaded A4 PDF pack!', 'success');
      } finally { hideProgress(); }
    });

    // PDF -> Images events
    const pdz = $('pdfDropZone');
    pdz.addEventListener('click', () => $('pdfInput').click());
    pdz.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('pdfInput').click(); } });
    pdz.addEventListener('dragover', (e) => { e.preventDefault(); pdz.classList.add('is-dragover'); });
    pdz.addEventListener('dragleave', () => pdz.classList.remove('is-dragover'));
    pdz.addEventListener('drop', (e) => { e.preventDefault(); pdz.classList.remove('is-dragover'); if (e.dataTransfer?.files?.[0]) setPdfFile(e.dataTransfer.files[0]); });
    $('pdfInput').addEventListener('change', (e) => { if (e.target.files?.[0]) setPdfFile(e.target.files[0]); e.target.value = ''; });
    $('btnClearPdf').addEventListener('click', () => { state.pdfFile = null; $('pdfFileBadge').classList.add('hidden'); $('btnExtractPdf').disabled = true; clearPdfResults(); });
    $('btnExtractPdf').addEventListener('click', extractPdfToImages);
    $('pdfPagesGrid').addEventListener('click', async (e) => {
      const dl = e.target.closest('[data-pdf-dl]');
      if (dl) { const pg = state.pdfRenderedPages[+dl.dataset.pdfDl]; if (pg) downloadBlob(pg.blob, pg.name); return; }
      const tr = e.target.closest('[data-pdf-tray]');
      if (tr) {
        const pg = state.pdfRenderedPages[+tr.dataset.pdfTray];
        if (pg) { await addBlobToTray(pg.blob, pg.name, { mime: pg.mime, setActive: true }); toast(`Added ${pg.name} to tray!`, 'success'); }
      }
    });
    $('btnPdfAllTray').addEventListener('click', async () => {
      if (!state.pdfRenderedPages.length) return;
      for (let i = 0; i < state.pdfRenderedPages.length; i++) {
        const pg = state.pdfRenderedPages[i];
        await addBlobToTray(pg.blob, pg.name, { mime: pg.mime, skipRender: true });
      }
      await saveQueueToIDB();
      renderTray();
      if (state.appMode === 'custom' && state.activeTab === 'batch') renderBatchQueue();
      if (state.appMode === 'custom' && state.activeTab === 'gif') renderGifFrameList();
      toast(`Added ${state.pdfRenderedPages.length} PDF page(s) to tray!`, 'success');
      playSfx('success');
    });
    $('btnPdfAllZip').addEventListener('click', async () => {
      if (!state.pdfRenderedPages.length) return;
      let JSZip;
      try { JSZip = await ensureJSZip(); } catch (_) { toast('Could not load JSZip CDN.', 'error'); return; }
      const zip = new JSZip();
      for (let i = 0; i < state.pdfRenderedPages.length; i++) zip.file(state.pdfRenderedPages[i].name, state.pdfRenderedPages[i].blob);
      downloadBlob(await zip.generateAsync({ type: 'blob' }), `${sanitizeName(state.pdfFile?.name || 'pdf')}-pages.zip`);
      toast('Downloaded PDF pages ZIP!', 'success');
      playSfx('success');
    });

    // Workspace 5: Collage / Flashcard / Slicer
    $$('[data-coltab]').forEach((btn) => btn.addEventListener('click', () => { setCollageSubTab(btn.dataset.coltab); playSfx('click'); }));
    const colLabels = {
      colPad: (v) => { $('colPadVal').textContent = `${v}px`; },
      colGap: (v) => { $('colGapVal').textContent = `${v}px`; },
      colRad: (v) => { $('colRadVal').textContent = `${v}px`; }
    };
    ['colLayout', 'colRatio', 'colBg', 'colPad', 'colGap', 'colRad', 'colBorder', 'colLabels', 'fcTitle', 'fcSub', 'fcBadge', 'fcExample', 'fcAccent', 'fcStyle', 'fcHeader', 'fcFooter', 'slRows', 'slCols', 'slLabels'].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('input', () => {
        if (colLabels[id]) colLabels[id](el.value);
        scheduleCollageRender();
      });
      el.addEventListener('change', () => { scheduleCollageRender(); scheduleSaveSettings(); });
    });
    $('btnColShuffle').addEventListener('click', () => {
      for (let i = state.collageOrder.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [state.collageOrder[i], state.collageOrder[j]] = [state.collageOrder[j], state.collageOrder[i]];
      }
      scheduleCollageRender();
      playSfx('click');
    });
    $('btnColPrint').addEventListener('click', () => {
      if (collageRaf) { cancelAnimationFrame(collageRaf); collageRaf = 0; }
      renderCollageWorkspace().then(() => {
        document.documentElement.setAttribute('data-iw-print', 'collage');
        const clearPrintAttr = () => {
          document.documentElement.removeAttribute('data-iw-print');
          window.removeEventListener('afterprint', clearPrintAttr);
        };
        window.addEventListener('afterprint', clearPrintAttr);
        window.print();
        setTimeout(clearPrintAttr, 1500);
      });
    });
    $('btnColSaveTray').addEventListener('click', async () => {
      if (collageRaf) { cancelAnimationFrame(collageRaf); collageRaf = 0; }
      await renderCollageWorkspace();
      const blob = await canvasToBlob($('collageCanvas'), 'image/png');
      await addBlobToTray(blob, `klasskit-${state.colSubTab}.png`, { mime: 'image/png', setActive: false });
      toast('Added to Media Tray!', 'success');
      playSfx('success');
    });
    $('btnColDownload').addEventListener('click', async () => {
      if (collageRaf) { cancelAnimationFrame(collageRaf); collageRaf = 0; }
      await renderCollageWorkspace();
      downloadBlob(await canvasToBlob($('collageCanvas'), 'image/png'), `klasskit-${state.colSubTab}.png`);
      playSfx('success');
    });
    $('btnSliceZip').addEventListener('click', async () => {
      if (!state.workCanvas.width) { toast('Load an image first.', 'warn'); return; }
      let JSZip;
      try { JSZip = await ensureJSZip(); } catch (_) { toast('Could not load JSZip CDN.', 'error'); return; }
      const rows = Math.max(1, Math.min(8, parseInt($('slRows').value, 10) || 2));
      const cols = Math.max(1, Math.min(8, parseInt($('slCols').value, 10) || 2));
      const cw = Math.floor(state.workCanvas.width / cols), ch = Math.floor(state.workCanvas.height / rows);
      const zip = new JSZip();
      const t = makeCanvas(cw, ch);
      const tx = t.getContext('2d');
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        tx.clearRect(0, 0, cw, ch);
        tx.drawImage(state.workCanvas, c * cw, r * ch, cw, ch, 0, 0, cw, ch);
        zip.file(`tile-R${r + 1}C${c + 1}.png`, await canvasToBlob(t, 'image/png'));
      }
      downloadBlob(await zip.generateAsync({ type: 'blob' }), `sliced-${rows}x${cols}.zip`);
      playSfx('success');
      toast(`Exported ${rows * cols} tiles to ZIP!`, 'success');
    });
    $('btnSlicePosterPdf').addEventListener('click', async () => {
      if (!state.workCanvas.width) { toast('Load an image first.', 'warn'); return; }
      let PDFLib;
      try { PDFLib = await ensurePDFLib(); } catch (_) { toast('Could not load pdf-lib CDN.', 'error'); return; }
      const rows = Math.max(1, Math.min(6, parseInt($('slRows').value, 10) || 2));
      const cols = Math.max(1, Math.min(6, parseInt($('slCols').value, 10) || 2));
      const cw = Math.floor(state.workCanvas.width / cols), ch = Math.floor(state.workCanvas.height / rows);
      const { PDFDocument } = PDFLib;
      const doc = await PDFDocument.create();
      const t = makeCanvas(cw, ch);
      const tx = t.getContext('2d');
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        tx.clearRect(0, 0, cw, ch);
        tx.drawImage(state.workCanvas, c * cw, r * ch, cw, ch, 0, 0, cw, ch);
        const blob = await canvasToBlob(t, 'image/png');
        const emb = await doc.embedPng(new Uint8Array(await blob.arrayBuffer()));
        const p = doc.addPage([595.28, 841.89]);
        const s = Math.min(547 / emb.width, 793 / emb.height);
        p.drawImage(emb, { x: (595.28 - emb.width * s) / 2, y: (841.89 - emb.height * s) / 2, width: emb.width * s, height: emb.height * s });
      }
      downloadBlob(new Blob([await doc.save()], { type: 'application/pdf' }), `wall-poster-${rows}x${cols}.pdf`);
      playSfx('success');
      toast(`Created ${rows * cols}-page A4 Wall Poster PDF!`, 'success');
    });

    // Workspace 6: GIF Animator
    $('gifDelay').addEventListener('input', (e) => { $('gifDelayVal').textContent = `${e.target.value} ms`; restartGifPreviewLoop(); scheduleSaveSettings(); });
    $('gifSize').addEventListener('change', () => { restartGifPreviewLoop(); scheduleSaveSettings(); });
    $('gifFit').addEventListener('change', restartGifPreviewLoop);
    $('gifPingPong').addEventListener('change', restartGifPreviewLoop);
    $('gifCaption').addEventListener('input', () => { restartGifPreviewLoop(); });
    $('btnGifPlay').addEventListener('click', () => {
      state.gifPlaying = !state.gifPlaying;
      const btn = $('btnGifPlay');
      btn.innerHTML = state.gifPlaying
        ? '<i data-lucide="pause" class="w-3.5 h-3.5"></i><span>Pause</span>'
        : '<i data-lucide="play" class="w-3.5 h-3.5"></i><span>Play</span>';
      refreshIcons(btn);
      restartGifPreviewLoop();
    });
    $('btnGifLoadTray').addEventListener('click', () => { state.gifFrameIds = state.items.map((x) => x.id); renderGifFrameList(); restartGifPreviewLoop(); });
    $('gifFrameList').addEventListener('click', (e) => {
      const up = e.target.closest('[data-gf-up]');
      if (up) {
        const i = +up.dataset.gfUp;
        if (i > 0) { [state.gifFrameIds[i - 1], state.gifFrameIds[i]] = [state.gifFrameIds[i], state.gifFrameIds[i - 1]]; renderGifFrameList(); }
        return;
      }
      const del = e.target.closest('[data-gf-del]');
      if (del) { state.gifFrameIds.splice(+del.dataset.gfDel, 1); renderGifFrameList(); }
    });
    $('btnGifBuild').addEventListener('click', async () => {
      const seq = getActiveGifSequence();
      if (!seq.length) { toast('Add frames to the tray first.', 'warn'); return; }
      const W = parseInt($('gifSize').value, 10) || 320;
      const H = Math.round(W * 0.75);
      const delay = parseInt($('gifDelay').value, 10) || 600;
      const dither = $('gifDither').checked;
      const pal = buildGifPalette256();
      showProgress('Encoding Animated GIF', `Quantizing ${seq.length} frame(s)...`, 12);
      try {
        const cv = makeCanvas();
        const indexedFrames = [];
        for (let i = 0; i < seq.length; i++) {
          await drawGifFrameToCanvas(seq[i], cv, W, H);
          const rgba = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
          indexedFrames.push(quantizeToGifPalette(rgba, W, H, pal, dither));
          showProgress('Encoding Animated GIF', `Frame ${i + 1}/${seq.length}`, 12 + ((i + 1) / seq.length) * 68);
          await new Promise((r) => setTimeout(r, 0));
        }
        const gifBytes = encodeGif89a(indexedFrames, W, H, delay);
        const blob = new Blob([gifBytes], { type: 'image/gif' });
        downloadBlob(blob, 'klasskit-animation.gif');
        $('gifStatusBadge').textContent = `Saved GIF (${formatBytes(blob.size)})`;
        playSfx('success');
        toast(`Encoded ${seq.length}-frame GIF (${formatBytes(blob.size)})!`, 'success');
      } finally { hideProgress(); }
    });
    $('btnGifSprite').addEventListener('click', async () => {
      const seq = getActiveGifSequence();
      if (!seq.length) { toast('Add frames first.', 'warn'); return; }
      const W = parseInt($('gifSize').value, 10) || 320, H = Math.round(W * 0.75);
      const out = makeCanvas(W * seq.length, H);
      const ctx = out.getContext('2d'), t = makeCanvas();
      for (let i = 0; i < seq.length; i++) { await drawGifFrameToCanvas(seq[i], t, W, H); ctx.drawImage(t, i * W, 0); }
      downloadBlob(await canvasToBlob(out, 'image/png'), 'klasskit-spritesheet.png');
    });
    $('btnGifZip').addEventListener('click', async () => {
      const seq = getActiveGifSequence();
      if (!seq.length) { toast('Add frames first.', 'warn'); return; }
      let JSZip;
      try { JSZip = await ensureJSZip(); } catch (_) { toast('Could not load JSZip CDN.', 'error'); return; }
      const W = parseInt($('gifSize').value, 10) || 320, H = Math.round(W * 0.75);
      const zip = new JSZip(), t = makeCanvas();
      for (let i = 0; i < seq.length; i++) {
        await drawGifFrameToCanvas(seq[i], t, W, H);
        zip.file(`frame-${String(i + 1).padStart(2, '0')}.png`, await canvasToBlob(t, 'image/png'));
      }
      downloadBlob(await zip.generateAsync({ type: 'blob' }), 'gif-frames.zip');
    });

    // Workspace 7: Meme, Mockup & Inspector
    $$('[data-mkptab]').forEach((btn) => btn.addEventListener('click', () => { setMockupSubTab(btn.dataset.mkptab); playSfx('click'); }));
    const mkpLabels = {
      mmSize: (v) => { $('mmSizeVal').textContent = `${v}px`; },
      dvPad: (v) => { $('dvPadVal').textContent = `${v}px`; },
      dvShad: (v) => { $('dvShadVal').textContent = `${v}px`; }
    };
    ['mmStyle', 'mmTop', 'mmBot', 'mmColor', 'mmStroke', 'mmSize', 'mmUpper', 'dvFrame', 'dvLabel', 'dvBg1', 'dvBg2', 'dvPad', 'dvShad', 'dvDots'].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('input', () => {
        if (mkpLabels[id]) mkpLabels[id](el.value);
        scheduleMockupRender();
      });
      el.addEventListener('change', scheduleMockupRender);
    });
    $('btnMkpSaveTray').addEventListener('click', async () => {
      renderMockupWorkspace();
      const blob = await canvasToBlob($('mockupCanvas'), 'image/png');
      await addBlobToTray(blob, `klasskit-${state.mkpSubTab}.png`, { mime: 'image/png', setActive: false });
      toast('Saved to Media Tray!', 'success');
      playSfx('success');
    });
    $('btnMkpDownload').addEventListener('click', async () => {
      renderMockupWorkspace();
      downloadBlob(await canvasToBlob($('mockupCanvas'), 'image/png'), `klasskit-${state.mkpSubTab}.png`);
      playSfx('success');
    });
    $('btnRunCompare').addEventListener('click', async () => {
      const cv = state.workCanvas;
      const btn = $('btnRunCompare');
      if (!cv.width || btn.disabled) return;
      btn.disabled = true;
      try {
        const flat = flattenOntoBg(cv, '#FFFFFF');
        const entries = [
          ['PNG', (await canvasToBlob(cv, 'image/png')).size],
          ['JPG 90%', (await canvasToBlob(flat, 'image/jpeg', 0.9)).size],
          ['JPG 70%', (await canvasToBlob(flat, 'image/jpeg', 0.7)).size],
          ['WebP 85%', (await canvasToBlob(cv, 'image/webp', 0.85)).size],
          ['WebP 60%', (await canvasToBlob(cv, 'image/webp', 0.6)).size]
        ];
        $('inspCompare').innerHTML = entries.map(([k, b]) => `<div class="flex justify-between"><span>${k}</span><span class="font-bold">${formatBytes(b)}</span></div>`).join('');
      } finally {
        btn.disabled = false;
      }
    });
    $('btnGenBase64').addEventListener('click', async () => {
      if (!state.workCanvas.width) return;
      const blob = await canvasToBlob(state.workCanvas, 'image/png');
      $('b64Out').value = await blobToDataUrl(blob);
      toast('Generated Base64 data URL!', 'success');
    });
    $('btnCopyB64').addEventListener('click', async () => {
      const val = $('b64Out').value;
      if (!val) { toast('Generate Base64 first.', 'warn'); return; }
      try { await navigator.clipboard.writeText(val); toast('Copied Base64!', 'success'); }
      catch (_) { toast('Clipboard copy blocked.', 'warn'); }
    });
    $('btnCopyHtmlTag').addEventListener('click', async () => {
      const val = $('b64Out').value;
      if (!val) { toast('Generate Base64 first.', 'warn'); return; }
      try { await navigator.clipboard.writeText(`<img src="${val}" alt="KlassKit Image" />`); toast('Copied <img> tag!', 'success'); }
      catch (_) { toast('Clipboard copy blocked.', 'warn'); }
    });
    $('btnCopyCssBg').addEventListener('click', async () => {
      const val = $('b64Out').value;
      if (!val) { toast('Generate Base64 first.', 'warn'); return; }
      try { await navigator.clipboard.writeText(`background-image: url('${val}');`); toast('Copied CSS background!', 'success'); }
      catch (_) { toast('Clipboard copy blocked.', 'warn'); }
    });
    $('btnDlSvgWrap').addEventListener('click', async () => {
      if (!state.workCanvas.width) return;
      const w = state.workCanvas.width, h = state.workCanvas.height;
      const u = await blobToDataUrl(await canvasToBlob(state.workCanvas, 'image/png'));
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><image href="${u}" width="${w}" height="${h}"/></svg>`;
      downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), `${sanitizeName(activeItem()?.name)}.svg`);
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      const inField = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey && !inField) { e.preventDefault(); $('btnUndo').click(); }
      else if ((mod && e.key.toLowerCase() === 'y') || (mod && e.shiftKey && e.key.toLowerCase() === 'z')) { if (!inField) { e.preventDefault(); $('btnRedo').click(); } }
      else if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); exportSingleStudio(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && !inField && state.appMode === 'custom' && state.activeTab === 'draw' && state.selectedLayerId) { $('btnDrDel').click(); }
      else if (!inField && state.appMode === 'custom' && state.activeTab === 'studio' && (e.key === '+' || e.key === '=')) { $('stZoomIn').click(); }
      else if (!inField && state.appMode === 'custom' && state.activeTab === 'studio' && e.key === '-') { $('stZoomOut').click(); }
    });

    // rAF-throttled Resize
    window.addEventListener('resize', () => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        if (state.appMode === 'quick') renderQuickPreview();
        else if (state.activeTab === 'studio') renderStudio(false);
        else if (state.activeTab === 'draw') renderDrawStage();
        else if (state.activeTab === 'cutout') renderCutoutStage();
      });
    });

    // Hash routing for legacy pages/*.html redirects
    window.addEventListener('hashchange', () => {
      const h = window.location.hash.replace('#', '').toLowerCase();
      const route = HASH_ROUTES[h];
      if (!route) return;
      if (route.batSub) setBatchSubTab(route.batSub);
      if (route.colSub) setCollageSubTab(route.colSub);
      if (route.mkpSub) setMockupSubTab(route.mkpSub);
      setAppMode('custom', false);
      switchTab(route.tab, false);
    });

    // Theme picker / cross-tab theme sync
    window.addEventListener('klasskit:theme-change', refreshLogo);

    // Teardown
    const cleanup = () => {
      flushSettings();
      stopGifLoop();
      clearTimeout(idbSaveTimer);
      if (studioRaf) cancelAnimationFrame(studioRaf);
      if (quickRaf) cancelAnimationFrame(quickRaf);
      if (drawInkRaf) cancelAnimationFrame(drawInkRaf);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      if (mockupRaf) cancelAnimationFrame(mockupRaf);
      if (collageRaf) cancelAnimationFrame(collageRaf);
      if (eraserRaf) cancelAnimationFrame(eraserRaf);
      for (let i = 0; i < state.items.length; i++) revokeItemUrls(state.items[i]);
      revokeDrawLayerUrls(state.drawLayers);
      clearPdfResults();
    };
    window.addEventListener('pagehide', cleanup);
    window.addEventListener('beforeunload', cleanup);
  }

  /* ---------------- BOOT ---------------- */
  async function boot() {
    if (typeof window.requireAuth === 'function') await window.requireAuth();

    try { state.sfxMuted = localStorage.getItem(SOUND_KEY) === 'muted'; } catch (_) {}
    refreshLogo();
    updateSfxIcon();
    buildStudioControlsUI();
    renderDrawStampsUI();
    populateQuickActions();
    bindEvents();

    // Load saved lightweight settings
    let savedSettings = null;
    try {
      const raw = localStorage.getItem(`prog_${TOOL_ID}`);
      if (raw) savedSettings = JSON.parse(raw);
    } catch (_) {}
    if (!savedSettings && typeof window.loadProgress === 'function') {
      try { savedSettings = await window.loadProgress(TOOL_ID); } catch (_) {}
    }
    if (savedSettings) applySettings(savedSettings);
    setBatchSubTab(state.batSubTab);
    setCollageSubTab(state.colSubTab);
    setMockupSubTab(state.mkpSubTab);

    // Load persisted Blob queue from IndexedDB (legacy fallback + first-boot samples)
    const wasInit = await idbGet(DB_KEY_INIT);
    let storedQueue = await idbGet(DB_KEY_QUEUE);
    if ((!Array.isArray(storedQueue) || !storedQueue.length) && !wasInit) {
      const legacy = await loadLegacyIDBImages();
      if (legacy && legacy.length) {
        storedQueue = legacy.map((f) => ({ id: nextId('im'), name: f.name || 'image.png', type: f.type || 'image/png', blob: f }));
        await idbPut(DB_KEY_QUEUE, storedQueue);
        await idbPut(DB_KEY_INIT, true);
      }
    }

    if (Array.isArray(storedQueue) && storedQueue.length) {
      for (let i = 0; i < storedQueue.length; i++) {
        const rec = storedQueue[i];
        if (rec && rec.blob) {
          try {
            await addBlobToTray(rec.blob, rec.name, { mime: rec.type, origBlob: rec.origBlob || undefined, existingId: rec.id, skipRender: true });
          } catch (_) {}
        }
      }
      if (state.items.length) await selectActiveItem(state.items[0].id);
    } else if (!wasInit) {
      const samples = await buildSampleBlobs();
      for (let i = 0; i < samples.length; i++) {
        await addBlobToTray(samples[i].blob, samples[i].name, { mime: samples[i].mime, skipRender: true });
      }
      await saveQueueToIDB();
      if (state.items.length) await selectActiveItem(state.items[0].id);
    }
    renderTray();

    // Route determination: hash opens Custom directly; else saved pref; default Quick
    const hashKey = window.location.hash.replace('#', '').toLowerCase();
    const route = HASH_ROUTES[hashKey];
    let savedMode = null;
    try { savedMode = localStorage.getItem(MODE_KEY); } catch (_) {}

    if (route) {
      if (route.batSub) setBatchSubTab(route.batSub);
      if (route.colSub) setCollageSubTab(route.colSub);
      if (route.mkpSub) setMockupSubTab(route.mkpSub);
      state.activeTab = route.tab;
      setAppMode('custom', false);
      switchTab(route.tab, false);
    } else if (savedMode === 'custom') {
      setAppMode('custom', false);
    } else {
      setAppMode('quick', false);
    }

    refreshIcons();
  }

  // Expose minimal API for debugging / tests if needed
  window.__iwDebug = { getState: () => ({ appMode: state.appMode, activeTab: state.activeTab, itemCount: state.items.length }) };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
