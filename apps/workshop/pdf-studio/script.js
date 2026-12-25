/* =====================================================================
   KLASSKIT PDF STUDIO — CLIENT-SIDE PDF WORKSHOP ENGINE
   - Quick / Custom dual-mode UX (default Quick, kk_pdf-studio_mode)
   - 7 Workspaces: Organize & Split, Edit/Sign/Redact, Stamp & Layout,
     Convert & Compare, Compress & Security, ELT Worksheet Lab, Batch Export
   - 100% browser-local processing via pdf-lib, PDF.js, and JSZip
   - IndexedDB Signature Vault (PDFStudioDB) & ObjectURL thumbnail cache
   ===================================================================== */
(() => {
  'use strict';

  /* ---------------- CONSTANTS ---------------- */
  const TOOL_ID = 'pdf-studio';
  const MODE_KEY = 'kk_pdf-studio_mode';
  const SOUND_KEY = 'sound_pdf-studio';
  const SETTINGS_KEY = `prog_${TOOL_ID}`;

  const DB_NAME = 'PDFStudioDB';
  const DB_STORE = 'kv';
  const DB_SIGS_KEY = 'saved_sigs';
  const LEGACY_SIGS_LS_KEY = 'brutal_pdf_saved_sigs';
  const LEGACY_STUDIO_LS_KEY = 'klasskit_pdf_studio_v1';

  const VALID_TABS = ['organize', 'annotate', 'layout', 'convert', 'optimize', 'elt', 'export'];
  const HASH_ROUTES = {
    organize: { tab: 'organize' },
    merge: { tab: 'organize' },
    split: { tab: 'organize' },
    annotate: { tab: 'annotate' },
    sign: { tab: 'annotate' },
    edit: { tab: 'annotate' },
    redact: { tab: 'annotate' },
    layout: { tab: 'layout' },
    stamp: { tab: 'layout' },
    convert: { tab: 'convert' },
    optimize: { tab: 'optimize' },
    compress: { tab: 'optimize' },
    elt: { tab: 'elt' },
    worksheet: { tab: 'elt' },
    export: { tab: 'export' }
  };

  const PAGE_SIZES = {
    A4: [595.28, 841.89],
    LETTER: [612.0, 792.0],
    LEGAL: [612.0, 1008.0],
    A5: [419.53, 595.28],
    A3: [841.89, 1190.55],
    SLIDE: [960.0, 540.0]
  };

  const SOURCE_COLORS = ['#FF5D8F', '#38A3F1', '#2ECC71', '#FF8C42', '#9B5DE5', '#00BBF9', '#F15BB5', '#00A896'];

  const STAMP_PRESETS = [
    { label: 'CHECKED', color: '#16A34A' },
    { label: 'GREAT WORK', color: '#2563EB' },
    { label: 'EXCELLENT', color: '#7C3AED' },
    { label: 'REDO', color: '#DC2626' },
    { label: 'HOMEWORK', color: '#EA580C' },
    { label: 'ANSWER KEY', color: '#BE123C' },
    { label: 'PAIR WORK', color: '#0D9488' },
    { label: 'DRAFT', color: '#64748B' },
    { label: 'CONFIDENTIAL', color: '#991B1B' },
    { label: 'COPY', color: '#334155' },
    { label: 'DUE: ______', color: '#B45309' },
    { label: 'SCORE: __/__', color: '#1D4ED8' }
  ];

  const QUICK_TASKS = {
    handout: [
      { id: 'student', label: 'Student Handout (B&W + Name Bar)' },
      { id: 'answerkey', label: 'Teacher Answer Key (Stamp + Header)' },
      { id: '2up', label: '2-Up Handout (Side-by-Side)' },
      { id: '4up', label: '4-Up Compact Grid (2x2)' },
      { id: '6up', label: '6-Up Cut-Out Flashcards' },
      { id: 'booklet', label: 'Saddle-Stitch Booklet' }
    ],
    clean: [
      { id: 'rotAll', label: 'Rotate All Pages +90°' },
      { id: 'reverse', label: 'Reverse Page Order' },
      { id: 'interleave', label: 'Interleave Halves (Duplex Fix)' },
      { id: 'detectBlanks', label: 'Detect & Select Blank Pages' }
    ],
    protect: [
      { id: 'wmSample', label: 'Watermark "SAMPLE COPY"' },
      { id: 'wmDraft', label: 'Watermark "DRAFT"' },
      { id: 'stripMeta', label: 'Strip All Document Metadata' },
      { id: 'rasterLock', label: 'Raster Lock Read-Only PDF' }
    ],
    optimize: [
      { id: 'whatsapp', label: 'WhatsApp Small (110 DPI)' },
      { id: 'balanced', label: 'Balanced Print (150 DPI)' },
      { id: 'grayscale', label: 'Ink-Saver Grayscale PDF' },
      { id: 'pngZip', label: 'Export All Pages -> PNG ZIP' },
      { id: 'extractText', label: 'Extract All Text from Deck' }
    ],
    elt: [
      { id: 'wordsearch', label: 'Word Search Puzzle from PDF' },
      { id: 'cloze', label: 'Cloze Gap-Fill from PDF' },
      { id: 'flashcards', label: 'Cut-Out Flashcards from PDF' }
    ]
  };

  const STOPWORDS = new Set([
    'the','and','for','that','this','with','you','are','not','from','have','was','were','they','their',
    'what','when','where','which','will','would','could','should','there','about','your','just','into',
    'more','some','than','them','then','been','also','very','can','all','any','but','our','out','one',
    'two','has','had','its','who','how','did','does','may','might','must','too','use','used','using',
    'page','name','date','class','score','unit','lesson','made','klasskit','each','other','such','over',
    'after','before','between','while','because','here','like','make','only','time','well','even','good'
  ]);

  const ANNOT_TIPS = {
    select: 'Click any item to select, drag to move, or drag the corner handle to resize.',
    pen: 'Drag directly on the page to draw freehand ink.',
    highlight: 'Drag to highlight text with translucent marker.',
    text: 'Click anywhere on the page to drop an editable text box.',
    whiteout: 'Drag a white box to cover typos or old text cleanly.',
    redact: 'Drag a black security box. Redactions BURN flat to pixels on export!',
    rect: 'Drag to draw a rectangle outline or filled box.',
    ellipse: 'Drag to draw a circle or ellipse.',
    arrow: 'Drag from start to tip to draw an arrow.',
    line: 'Drag to draw a straight line.',
    note: 'Click to drop a classroom sticky note callout.',
    image: 'Choose an image file to insert onto this page.'
  };

  const DEFAULT_ELT_VOCAB = `appetizer | a small dish served before the main meal
beverage | something to drink, such as juice or tea
dessert | sweet food served at the end of a meal
menu | a list of dishes available in a restaurant
napkin | cloth or paper used to wipe hands and mouth
reservation | booking a table before arriving
vegetarian | food prepared without meat or fish
bill | the total price to pay after eating
waiter | the person who serves food at your table`;

  const DEFAULT_ELT_PASSAGE = `Good evening! Welcome to Harbor Bistro. Do you have a reservation tonight? Here are your menus. Would you like a beverage before choosing your appetizer? Our mushroom soup and garlic bread are very popular. For the main course, many guests enjoy grilled salmon with lemon. At the end of your meal, do not forget to try our mango cheesecake for dessert!`;

  const SAMPLE_MD = `# Unit 4: Restaurant Role-Play Guide
## Speaking Objectives
- Order a meal politely using **Could I have...** and **I would like...**
- Ask about ingredients and allergies
- Request the bill and leave a tip

---
## Quick Practice Checklist
[ ] Greeting the guest warmly
[ ] Recommending an appetizer
[ ] Writing down the order clearly
[ ] Checking satisfaction during the meal

| Phrase | When to Use |
| --- | --- |
| Table for two, please. | Arriving at the restaurant |
| What do you recommend? | Asking the waiter for advice |
| Could we have the bill? | Finishing the meal |

## Write Your Own Dialogue
1. Waiter: ________________________________________
2. Guest:  ________________________________________
3. Waiter: ________________________________________
4. Guest:  ________________________________________`;

  /* ---------------- LIBRARY CAPABILITY CHECKS ---------------- */
  const hasFullPDFLib = () =>
    Boolean(
      window.PDFLib &&
      window.PDFLib.PDFDocument &&
      typeof window.PDFLib.PDFDocument.create === 'function' &&
      window.PDFLib.StandardFonts &&
      typeof window.PDFLib.rgb === 'function'
    );

  const hasFullPDFJS = () =>
    Boolean(
      window.pdfjsLib &&
      typeof window.pdfjsLib.getDocument === 'function'
    );

  const hasFullJSZip = () => typeof window.JSZip === 'function';

  if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }

  /* ---------------- CACHED DOM & STATE ---------------- */
  const elCache = new Map();
  const $ = (id) => {
    let el = elCache.get(id);
    if (el && el.isConnected) return el;
    el = document.getElementById(id);
    if (el) elCache.set(id, el);
    return el;
  };
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // Thumbnail ObjectURL cache keyed by `${sourceId}:${sourcePageIndex}`
  const thumbCache = new Map();
  // Dedicated offscreen canvas for committed annotation strokes during live draw preview
  const annotStrokeBaseCanvas = document.createElement('canvas');
  // Cached rendered page buffers for visual diff slider scrubbing
  let diffCache = { keyA: '', keyB: '', cvA: null, cvB: null };
  let diffRaf = 0;

  function makeScratchCanvas(w = 1, h = 1) {
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w));
    cv.height = Math.max(1, Math.round(h));
    return cv;
  }

  function readFileAsDataUrl(file) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = () => rej(r.error || new Error('Failed to read file'));
      r.readAsDataURL(file);
    });
  }

  async function normalizeEmbeddableImage(dataUrl, mimeHint = '') {
    const isPng = mimeHint === 'image/png' || /^data:image\/png/i.test(dataUrl);
    const isJpeg = mimeHint === 'image/jpeg' || /^data:image\/jpe?g/i.test(dataUrl);
    if (isPng || isJpeg) {
      return { dataUrl, mime: isPng ? 'image/png' : 'image/jpeg' };
    }
    const img = await loadImageEl(dataUrl);
    const cv = makeScratchCanvas(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0);
    return { dataUrl: cv.toDataURL('image/png'), mime: 'image/png' };
  }

  function cloneAnnot(a) {
    const copy = { ...a };
    if (Array.isArray(a.pts)) copy.pts = a.pts.map((pt) => [pt[0], pt[1]]);
    return copy;
  }

  function cloneAnnots(list) {
    return Array.isArray(list) ? list.map(cloneAnnot) : [];
  }

  function destroySourceDocs() {
    for (const sid of state.sourceOrder) {
      try { state.sources[sid]?.pdfJsDoc?.destroy?.(); } catch (_) {}
    }
    diffCache = { keyA: '', keyB: '', cvA: null, cvB: null };
  }

  const state = {
    appMode: 'quick',
    sfxMuted: false,
    activeTab: 'organize',
    convSubTab: 'img2pdf',
    // Sources: { id, name, bytes:Uint8Array, color, pageCount, pdfJsDoc, password, formMeta, outline, pdfVersion, isDemo, meta }
    sources: {},
    sourceOrder: [],
    // Pages: { uid, sourceId, sourcePageIndex, width, height, origRot, userRot, selected, annots:[] }
    pages: [],
    lastClickedIdx: -1,
    // Undo/Redo snapshots
    history: [],
    historyIdx: -1,
    // Saved signatures (IndexedDB persisted)
    savedSigs: [],
    // Quick & Annotate shared active page index
    quickPageIdx: 0,
    quickTextView: false,
    annotPageIdx: 0,
    annotTool: 'select',
    annotZoom: 1.0,
    selectedAnnotId: null,
    // Watermark image
    wmImageBytes: null,
    wmImageMime: null,
    wmImageName: '',
    // Form values: { [sourceId]: { [fieldName]: string|boolean } }
    formValues: {},
    // Images -> PDF items
    i2pItems: [],
    // Extracted text cache
    extractedPages: [],
    minedVocab: [],
    // Session export history
    exportHistory: [],
    // Cached test-compression output
    lastCompressedBytes: null
  };

  let uidCounter = 1;
  const nextId = (prefix = 'id') => `${prefix}_${Date.now().toString(36)}_${(uidCounter++).toString(36)}`;
  let audioCtx = null;
  let saveTimer = null;
  let quickRenderRaf = 0;
  let layoutRaf = 0;
  let mdRaf = 0;
  let resizeRaf = 0;
  let thumbRenderToken = 0;
  let currentWorksheetData = null;

  /* ---------------- CORE HELPERS ---------------- */
  function escapeHtml(str) {
    return String(str ?? '')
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
      slot.innerHTML = '<i data-lucide="files" class="w-5 h-5 text-pink-ink"></i>';
      refreshIcons(slot);
    }
  }

  function toast(msg, kind = 'info') {
    const norm = kind === 'warn' ? 'warning' : kind;
    if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
      window.KlassKitModalToast.toast(msg, norm, { duration: 3000 });
    } else if (typeof window.showToast === 'function') {
      window.showToast(msg, norm);
    } else {
      console.log(`[PDFStudio:${norm}] ${msg}`);
    }
  }

  async function confirmDialog(title, message, { confirmText = 'Continue', variant = 'danger' } = {}) {
    if (window.KlassKitModalToast && typeof window.KlassKitModalToast.confirm === 'function') {
      return await window.KlassKitModalToast.confirm(title, message, { variant, confirmText, cancelText: 'Cancel' });
    }
    if (typeof window.showConfirmModal === 'function') {
      return await window.showConfirmModal({ title, message, confirmText });
    }
    return window.confirm(`${title}\n\n${message}`);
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

  function logExport(msg) {
    const pre = $('exportLog');
    if (!pre) return;
    const ts = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    pre.textContent += `\n[${ts}] ${msg}`;
    pre.scrollTop = pre.scrollHeight;
  }

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function hexToRgb01(hex) {
    const clean = (hex || '#000000').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
    const n = parseInt(full.slice(0, 6), 16);
    return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
  }

  function pdfRgb(hex) {
    const { r, g, b } = hexToRgb01(hex);
    return window.PDFLib.rgb(r, g, b);
  }

  function sanitizeWinAnsi(str) {
    return String(str ?? '')
      .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
      .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
      .replace(/[\u2013\u2014\u2212]/g, '-')
      .replace(/\u2026/g, '...')
      .replace(/\u2022/g, '-')
      .replace(/\u2192/g, '->')
      .replace(/\u2190/g, '<-')
      .replace(/\u2194/g, '<->')
      .replace(/\u00D7/g, 'x')
      .replace(/\u00F7/g, '/')
      .replace(/\u2713|\u2714/g, '[v]')
      .replace(/\u2717|\u2718/g, '[x]')
      .replace(/\u00A0/g, ' ')
      .replace(/[^\x09\x0A\x0D\x20-\x7E\xA1-\xFF]/g, '');
  }

  function parsePageRanges(expr, total) {
    const out = new Set();
    const raw = String(expr || '').trim().toLowerCase();
    if (!raw || raw === 'all') {
      for (let i = 1; i <= total; i++) out.add(i);
      return Array.from(out);
    }
    const parts = raw.split(/[,;]+/).map((s) => s.trim()).filter(Boolean);
    let reverseOrder = false;
    const ordered = [];
    for (const p of parts) {
      if (p === 'reverse') { reverseOrder = true; continue; }
      if (p === 'odd') {
        for (let i = 1; i <= total; i += 2) if (!out.has(i)) { out.add(i); ordered.push(i); }
        continue;
      }
      if (p === 'even') {
        for (let i = 2; i <= total; i += 2) if (!out.has(i)) { out.add(i); ordered.push(i); }
        continue;
      }
      if (p === 'last') {
        if (total >= 1 && !out.has(total)) { out.add(total); ordered.push(total); }
        continue;
      }
      const m = p.match(/^(\d+)\s*-\s*(\d+|last)$/);
      if (m) {
        const a = parseInt(m[1], 10);
        const b = m[2] === 'last' ? total : parseInt(m[2], 10);
        const step = a <= b ? 1 : -1;
        for (let i = a; step > 0 ? i <= b : i >= b; i += step) {
          if (i >= 1 && i <= total && !out.has(i)) { out.add(i); ordered.push(i); }
        }
        continue;
      }
      const single = parseInt(p, 10);
      if (!Number.isNaN(single) && single >= 1 && single <= total && !out.has(single)) {
        out.add(single);
        ordered.push(single);
      }
    }
    return reverseOrder ? ordered.reverse() : ordered;
  }

  function dataUrlToBytes(dataUrl) {
    const base64 = dataUrl.split(',')[1] || '';
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function loadImageEl(src) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = src;
    });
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

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return url;
  }

  function recordExportHistory(name, bytes, pageCount) {
    const blob = new Blob([bytes], { type: name.endsWith('.zip') ? 'application/zip' : 'application/pdf' });
    const url = URL.createObjectURL(blob);
    state.exportHistory.unshift({
      id: nextId('exp'),
      name,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      size: bytes.byteLength || bytes.length || 0,
      pages: pageCount,
      url
    });
    if (state.exportHistory.length > 15) {
      const old = state.exportHistory.pop();
      try { URL.revokeObjectURL(old.url); } catch (_) {}
    }
    renderExportHistory();
  }

  function playSfx(kind = 'click') {
    if (state.sfxMuted) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      const now = audioCtx.currentTime;
      if (kind === 'click') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(280, now + 0.045);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.start(now); osc.stop(now + 0.055);
      } else if (kind === 'success') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.setValueAtTime(554.37, now + 0.07);
        osc.frequency.setValueAtTime(659.25, now + 0.14);
        gain.gain.setValueAtTime(0.065, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now); osc.stop(now + 0.29);
      } else if (kind === 'delete') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.09);
        gain.gain.setValueAtTime(0.04, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.start(now); osc.stop(now + 0.11);
      } else if (kind === 'drop') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.07);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now); osc.stop(now + 0.09);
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

  /* ---------------- INDEXEDDB SIGNATURE VAULT & SETTINGS ---------------- */
  function openPdfStudioDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Failed to open PDFStudioDB'));
    });
  }

  function isValidSigEntry(item) {
    return Boolean(item && typeof item === 'object' && typeof item.dataUrl === 'string' && item.dataUrl.startsWith('data:image/'));
  }

  async function loadSavedSignatures() {
    let sigs = [];
    let db = null;
    try {
      db = await openPdfStudioDb();
      const stored = await new Promise((resolve, reject) => {
        const tx = db.transaction(DB_STORE, 'readonly');
        const req = tx.objectStore(DB_STORE).get(DB_SIGS_KEY);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      if (Array.isArray(stored)) sigs = stored.filter(isValidSigEntry);
    } catch (_) {
    } finally {
      try { if (db) db.close(); } catch (_) {}
    }

    let migrated = false;
    try {
      const legacy1 = localStorage.getItem(LEGACY_SIGS_LS_KEY);
      if (legacy1) {
        const parsed = JSON.parse(legacy1);
        if (Array.isArray(parsed)) {
          const seen = new Set(sigs.map((s) => s.id));
          for (const item of parsed) {
            if (isValidSigEntry(item) && !seen.has(item.id)) {
              sigs.push(item);
              seen.add(item.id);
              migrated = true;
            }
          }
        }
        localStorage.removeItem(LEGACY_SIGS_LS_KEY);
      }
    } catch (_) {}

    try {
      const legacy2 = localStorage.getItem(LEGACY_STUDIO_LS_KEY);
      if (legacy2) {
        const parsed = JSON.parse(legacy2);
        if (parsed && Array.isArray(parsed.savedSigs)) {
          const seen = new Set(sigs.map((s) => s.id));
          for (const item of parsed.savedSigs) {
            if (isValidSigEntry(item) && !seen.has(item.id)) {
              sigs.push(item);
              seen.add(item.id);
              migrated = true;
            }
          }
        }
        localStorage.removeItem(LEGACY_STUDIO_LS_KEY);
      }
    } catch (_) {}

    state.savedSigs = sigs.slice(0, 10);
    if (migrated) await persistSavedSignatures();
    renderSavedSigs();
  }

  async function persistSavedSignatures() {
    const payload = state.savedSigs.filter(isValidSigEntry).slice(0, 10);
    let db = null;
    try {
      db = await openPdfStudioDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(payload, DB_SIGS_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (_) {
    } finally {
      try { if (db) db.close(); } catch (_) {}
    }
  }

  function gatherLightSettings() {
    return {
      activeTab: state.activeTab,
      convSubTab: state.convSubTab,
      quickTask: $('quickTaskSelect')?.value || 'handout',
      quickAction: $('quickActionSelect')?.value || 'student',
      expFilename: $('expFilename')?.value || 'klasskit-workshop-output.pdf'
    };
  }

  function applyLightSettings(s) {
    if (!s || typeof s !== 'object') return;
    if (VALID_TABS.includes(s.activeTab)) state.activeTab = s.activeTab;
    if (s.convSubTab) state.convSubTab = s.convSubTab;
    if (s.quickTask && QUICK_TASKS[s.quickTask] && $('quickTaskSelect')) {
      $('quickTaskSelect').value = s.quickTask;
      populateQuickActions();
      if (s.quickAction && QUICK_TASKS[s.quickTask].some((a) => a.id === s.quickAction)) {
        $('quickActionSelect').value = s.quickAction;
      }
    }
    if (s.expFilename && $('expFilename')) $('expFilename').value = s.expFilename;
  }

  function scheduleSaveSettings() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushLightSettings, 500);
  }

  function flushLightSettings() {
    clearTimeout(saveTimer);
    const data = gatherLightSettings();
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(data)); } catch (_) {}
  }

  /* ---------------- HISTORY (UNDO / REDO) ---------------- */
  function serializeSnapshot() {
    return {
      pages: state.pages.map((p) => ({
        uid: p.uid,
        sourceId: p.sourceId,
        sourcePageIndex: p.sourcePageIndex,
        width: p.width,
        height: p.height,
        origRot: p.origRot,
        userRot: p.userRot,
        selected: p.selected,
        annots: cloneAnnots(p.annots)
      })),
      annotPageIdx: state.annotPageIdx,
      quickPageIdx: state.quickPageIdx
    };
  }

  function pushHistory() {
    const snap = serializeSnapshot();
    if (state.historyIdx < state.history.length - 1) {
      state.history = state.history.slice(0, state.historyIdx + 1);
    }
    state.history.push(snap);
    if (state.history.length > 35) state.history.shift();
    state.historyIdx = state.history.length - 1;
    updateUndoButtons();
  }

  function restoreSnapshot(snap) {
    state.pages = snap.pages.map((p) => ({ ...p, annots: cloneAnnots(p.annots) }));
    const maxIdx = Math.max(0, state.pages.length - 1);
    state.annotPageIdx = Math.max(0, Math.min(maxIdx, snap.annotPageIdx || 0));
    state.quickPageIdx = Math.max(0, Math.min(maxIdx, snap.quickPageIdx || 0));
    state.selectedAnnotId = null;
    renderAllAfterDeckChange();
  }

  function doUndo() {
    if (state.historyIdx <= 0) return;
    state.historyIdx--;
    restoreSnapshot(state.history[state.historyIdx]);
    updateUndoButtons();
    playSfx('click');
    toast('Undone');
  }

  function doRedo() {
    if (state.historyIdx >= state.history.length - 1) return;
    state.historyIdx++;
    restoreSnapshot(state.history[state.historyIdx]);
    updateUndoButtons();
    playSfx('click');
    toast('Redone');
  }

  function updateUndoButtons() {
    $('btnUndo').disabled = state.historyIdx <= 0;
    $('btnRedo').disabled = state.historyIdx >= state.history.length - 1;
  }

  /* ---------------- ROTATION-SAFE PDF GEOMETRY ---------------- */
  function drawEmbeddedPageUpright(outPage, embedded, origW, origH, totalRot, tx, ty, tw, th) {
    const rot = ((totalRot % 360) + 360) % 360;
    const vw = (rot === 90 || rot === 270) ? origH : origW;
    const vh = (rot === 90 || rot === 270) ? origW : origH;
    const s = Math.min(tw / vw, th / vh);
    const dw = origW * s;
    const dh = origH * s;
    const drawW = vw * s;
    const drawH = vh * s;
    const drawX = tx + (tw - drawW) / 2;
    const drawY = ty + (th - drawH) / 2;
    const { degrees } = window.PDFLib;

    if (rot === 0) {
      outPage.drawPage(embedded, { x: drawX, y: drawY, width: dw, height: dh, rotate: degrees(0) });
    } else if (rot === 90) {
      outPage.drawPage(embedded, { x: drawX, y: drawY + dw, width: dw, height: dh, rotate: degrees(-90) });
    } else if (rot === 180) {
      outPage.drawPage(embedded, { x: drawX + dw, y: drawY + dh, width: dw, height: dh, rotate: degrees(180) });
    } else if (rot === 270) {
      outPage.drawPage(embedded, { x: drawX + dh, y: drawY, width: dw, height: dh, rotate: degrees(90) });
    }
    return { x: drawX, y: drawY, w: drawW, h: drawH };
  }

  function getEffectiveDims(p) {
    const rot = (((p.origRot || 0) + (p.userRot || 0)) % 360 + 360) % 360;
    return {
      w: (rot === 90 || rot === 270) ? p.height : p.width,
      h: (rot === 90 || rot === 270) ? p.width : p.height,
      rot
    };
  }

  function applyCanvasColorFilter(ctx, w, h, mode) {
    if (!mode || mode === 'original') return;
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (mode === 'grayscale') {
        const y = 0.299 * r + 0.587 * g + 0.114 * b;
        d[i] = d[i + 1] = d[i + 2] = y;
      } else if (mode === 'bw') {
        const y = 0.299 * r + 0.587 * g + 0.114 * b;
        const v = y > 175 ? 255 : (y < 95 ? 0 : (y - 95) * 3.18);
        d[i] = d[i + 1] = d[i + 2] = Math.max(0, Math.min(255, v));
      } else if (mode === 'invert') {
        d[i] = 255 - r;
        d[i + 1] = 255 - g;
        d[i + 2] = 255 - b;
      } else if (mode === 'sepia') {
        d[i] = Math.min(255, 0.393 * r + 0.769 * g + 0.189 * b);
        d[i + 1] = Math.min(255, 0.349 * r + 0.686 * g + 0.168 * b);
        d[i + 2] = Math.min(255, 0.272 * r + 0.534 * g + 0.131 * b);
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  /* ---------------- PASSWORD PROMPT ---------------- */
  function promptPassword(filename) {
    return new Promise((resolve) => {
      $('pwdModalMsg').textContent = `"${filename}" appears to be password protected. Enter the password to unlock locally, or Skip.`;
      $('pwdModalInput').value = '';
      $('pwdModal').classList.add('open');
      $('pwdModalInput').focus();
      const cleanup = (val) => {
        $('pwdModal').classList.remove('open');
        $('pwdOkBtn').onclick = null;
        $('pwdCancelBtn').onclick = null;
        $('pwdModalInput').onkeydown = null;
        resolve(val);
      };
      $('pwdOkBtn').onclick = () => cleanup($('pwdModalInput').value);
      $('pwdCancelBtn').onclick = () => cleanup(null);
      $('pwdModalInput').onkeydown = (e) => {
        if (e.key === 'Enter') { e.preventDefault(); cleanup($('pwdModalInput').value); }
        else if (e.key === 'Escape') { e.preventDefault(); cleanup(null); }
      };
    });
  }

  /* ---------------- FILE INGESTION & THUMBNAIL CACHE ---------------- */
  function parsePdfVersion(bytes) {
    const head = new TextDecoder('ascii', { fatal: false }).decode(bytes.slice(0, 16));
    const m = head.match(/%PDF-(\d+\.\d+)/);
    return m ? m[1] : '1.4';
  }

  function clearThumbCache() {
    for (const entry of thumbCache.values()) {
      if (entry && entry.url) {
        try { URL.revokeObjectURL(entry.url); } catch (_) {}
      }
    }
    thumbCache.clear();
  }

  function clearExportHistoryUrls() {
    for (const h of state.exportHistory) {
      if (h && h.url) {
        try { URL.revokeObjectURL(h.url); } catch (_) {}
      }
    }
    state.exportHistory = [];
  }

  async function registerPdfBytes(bytes, name, isDemo = false) {
    if (!hasFullPDFLib() || !hasFullPDFJS()) {
      toast('PDF engine libraries are unavailable offline.', 'error');
      return null;
    }
    const safeBytes = new Uint8Array(bytes);
    let password;
    let pdfJsDoc = null;
    try {
      pdfJsDoc = await window.pdfjsLib.getDocument({ data: safeBytes.slice() }).promise;
    } catch (err) {
      if (err && err.name === 'PasswordException') {
        const pw = await promptPassword(name);
        if (!pw) { toast(`Skipped encrypted file: ${name}`, 'warn'); return null; }
        password = pw;
        try {
          pdfJsDoc = await window.pdfjsLib.getDocument({ data: safeBytes.slice(), password: pw }).promise;
        } catch (_) {
          toast(`Incorrect password for ${name}`, 'error');
          return null;
        }
      } else {
        throw err;
      }
    }

    if (!pdfJsDoc || !pdfJsDoc.numPages) return null;

    const sourceId = nextId('src');
    const color = SOURCE_COLORS[state.sourceOrder.length % SOURCE_COLORS.length];
    const formMeta = [];
    let title = '', author = '', subject = '', keywords = '';
    try {
      const plDoc = await window.PDFLib.PDFDocument.load(safeBytes.slice(), { ignoreEncryption: true });
      title = plDoc.getTitle() || '';
      author = plDoc.getAuthor() || '';
      subject = plDoc.getSubject() || '';
      keywords = plDoc.getKeywords() || '';
      const form = plDoc.getForm();
      form.getFields().forEach((f) => {
        const ctor = f.constructor.name || '';
        const fname = f.getName();
        let ftype = 'text', val = '', options = [];
        try {
          if (f instanceof window.PDFLib.PDFCheckBox) { ftype = 'checkbox'; val = f.isChecked(); }
          else if (f instanceof window.PDFLib.PDFDropdown) { ftype = 'dropdown'; options = f.getOptions(); val = (f.getSelected() || [''])[0] || ''; }
          else if (f instanceof window.PDFLib.PDFRadioGroup) { ftype = 'radio'; options = f.getOptions(); val = f.getSelected() || ''; }
          else if (f instanceof window.PDFLib.PDFTextField) { ftype = 'text'; val = f.getText() || ''; }
          else if (ctor.includes('Check')) { ftype = 'checkbox'; }
        } catch (_) {}
        formMeta.push({ name: fname, type: ftype, value: val, options });
      });
    } catch (_) {}

    let outline = [];
    try { outline = (await pdfJsDoc.getOutline()) || []; } catch (_) {}

    state.sources[sourceId] = {
      id: sourceId,
      name,
      bytes: safeBytes,
      color,
      pageCount: pdfJsDoc.numPages,
      pdfJsDoc,
      password,
      formMeta,
      outline,
      pdfVersion: parsePdfVersion(safeBytes),
      isDemo,
      meta: { title, author, subject, keywords }
    };
    state.sourceOrder.push(sourceId);

    if (state.sourceOrder.length === 1 && title && !$('metaTitle').value) {
      $('metaTitle').value = title;
      $('metaAuthor').value = author;
      $('metaSubject').value = subject;
      $('metaKeywords').value = keywords;
    }

    const newPages = [];
    for (let i = 1; i <= pdfJsDoc.numPages; i++) {
      const pg = await pdfJsDoc.getPage(i);
      const vp = pg.getViewport({ scale: 1.0, rotation: 0 });
      newPages.push({
        uid: nextId('pg'),
        sourceId,
        sourcePageIndex: i - 1,
        width: vp.width,
        height: vp.height,
        origRot: ((pg.rotate || 0) % 360 + 360) % 360,
        userRot: 0,
        selected: false,
        annots: []
      });
    }
    state.pages.push(...newPages);
    renderThumbnailsLazy(newPages);
    updateFormBadge();
    return sourceId;
  }

  async function convertImageFileToPdfBytes(file) {
    const dataUrl = await readFileAsDataUrl(file);
    const img = await loadImageEl(dataUrl);
    const cv = document.createElement('canvas');
    cv.width = img.naturalWidth || img.width;
    cv.height = img.naturalHeight || img.height;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(img, 0, 0);
    const isPng = file.type === 'image/png';
    const outUrl = cv.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.92);
    const doc = await window.PDFLib.PDFDocument.create();
    const emb = isPng ? await doc.embedPng(dataUrlToBytes(outUrl)) : await doc.embedJpg(dataUrlToBytes(outUrl));
    const maxW = 595.28, maxH = 841.89;
    const scale = Math.min(maxW / emb.width, maxH / emb.height, 1);
    const w = emb.width * scale, h = emb.height * scale;
    const page = doc.addPage([w, h]);
    page.drawImage(emb, { x: 0, y: 0, width: w, height: h });
    return await doc.save();
  }

  async function handleIncomingFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    if (!hasFullPDFLib() || !hasFullPDFJS()) {
      toast('PDF engines are unavailable offline.', 'error');
      return;
    }
    showProgress('Loading Files', `Reading ${files.length} file(s)...`, 15);
    let added = 0;
    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        showProgress('Loading Files', `${f.name} (${i + 1}/${files.length})`, 15 + (i / files.length) * 75);
        const lower = f.name.toLowerCase();
        if (lower.endsWith('.pdf') || f.type === 'application/pdf') {
          const buf = await f.arrayBuffer();
          const id = await registerPdfBytes(new Uint8Array(buf), f.name, false);
          if (id) added++;
        } else if (f.type.startsWith('image/')) {
          const pdfBytes = await convertImageFileToPdfBytes(f);
          const id = await registerPdfBytes(pdfBytes, f.name, false);
          if (id) added++;
        }
      }
      if (added) {
        state.quickTextView = false;
        pushHistory();
        renderAllAfterDeckChange();
        playSfx('success');
        toast(`Added ${added} file(s) locally`, 'success');
      }
    } catch (err) {
      console.error(err);
      toast(`Failed to load file: ${err.message || err}`, 'error');
    } finally {
      hideProgress();
    }
  }

  /* ---------------- DEMO PACK & TEMPLATES ---------------- */
  async function generateDemoPack() {
    if (!hasFullPDFLib() || !hasFullPDFJS()) return;
    showProgress('Generating ESL Demo Pack', 'Creating 4-page classroom PDF...', 40);
    try {
      const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
      const doc = await PDFDocument.create();
      const fBold = await doc.embedFont(StandardFonts.HelveticaBold);
      const fReg = await doc.embedFont(StandardFonts.Helvetica);
      const fIt = await doc.embedFont(StandardFonts.HelveticaOblique);
      doc.setTitle('Unit 4: Food & Ordering - KlassKit Demo Pack');
      doc.setAuthor('KlassKit PDF Studio');
      doc.setSubject('CEFR A2 ESL Classroom Materials');
      doc.setKeywords(['ELT', 'ESL', 'Food', 'Role-play', 'Worksheet']);

      const A4 = PAGE_SIZES.A4;

      // Page 1: Cover Sheet
      let p = doc.addPage(A4);
      p.drawRectangle({ x: 0, y: 0, width: 595.28, height: 841.89, color: rgb(0.98, 0.97, 0.95) });
      p.drawRectangle({ x: 40, y: 540, width: 515.28, height: 250, color: rgb(0.22, 0.64, 0.95), borderColor: rgb(0.09, 0.09, 0.11), borderWidth: 3 });
      p.drawText('KLASSKIT ELT CLASSROOM PACK', { x: 64, y: 745, size: 13, font: fBold, color: rgb(0.09, 0.09, 0.11) });
      p.drawText('UNIT 4: FOOD &', { x: 64, y: 675, size: 42, font: fBold, color: rgb(0.09, 0.09, 0.11) });
      p.drawText('ORDERING POLITE', { x: 64, y: 622, size: 42, font: fBold, color: rgb(0.09, 0.09, 0.11) });
      p.drawText('CEFR A2  |  Speaking, Vocabulary & Role-Play  |  Ages 9-14', { x: 64, y: 575, size: 13, font: fBold, color: rgb(0.09, 0.09, 0.11) });

      p.drawRectangle({ x: 40, y: 310, width: 515.28, height: 195, color: rgb(1, 1, 1), borderColor: rgb(0.09, 0.09, 0.11), borderWidth: 2.5 });
      p.drawText('PACK CONTENTS', { x: 60, y: 472, size: 15, font: fBold, color: rgb(0.09, 0.09, 0.11) });
      [
        'Page 1: Cover Sheet & Objectives',
        'Page 2: Core Menu Vocabulary & Matching Task',
        'Page 3: Restaurant Role-Play Dialogue (Waiter & Guest)',
        'Page 4: Exit Ticket & Reflection Prompt'
      ].forEach((line, idx) => {
        p.drawText(line, { x: 64, y: 438 - idx * 28, size: 13, font: fReg, color: rgb(0.15, 0.15, 0.18) });
      });

      p.drawRectangle({ x: 40, y: 120, width: 515.28, height: 150, color: rgb(1, 0.55, 0.26), borderColor: rgb(0.09, 0.09, 0.11), borderWidth: 2.5 });
      p.drawText('TRY THESE WORKSHOP TOOLS RIGHT NOW:', { x: 60, y: 238, size: 13, font: fBold, color: rgb(0.09, 0.09, 0.11) });
      [
        '- Use Quick Mode for 1-click B&W student handouts, booklets, or compression.',
        '- Switch to Custom -> Organize to drag pages, insert notes, or split ZIPs.',
        '- Open Edit, Sign & Redact to stamp CHECKED, sign, or burn redactions.',
        '- Click Mine PDF Vocab in ELT Worksheet Lab for instant puzzles!'
      ].forEach((line, idx) => {
        p.drawText(line, { x: 64, y: 210 - idx * 24, size: 11.5, font: fReg, color: rgb(0.09, 0.09, 0.11) });
      });

      // Page 2: Vocabulary Task
      p = doc.addPage(A4);
      p.drawText('PART A: MENU VOCABULARY MATCHING', { x: 45, y: 780, size: 19, font: fBold, color: rgb(0.09, 0.09, 0.11) });
      p.drawLine({ start: { x: 45, y: 768 }, end: { x: 550, y: 768 }, thickness: 2, color: rgb(0.09, 0.09, 0.11) });
      p.drawText('Read each word on the left and write the matching letter from the definitions column.', { x: 45, y: 742, size: 11.5, font: fIt, color: rgb(0.3, 0.3, 0.35) });
      const pairs = [
        ['1. appetizer', 'a. sweet food served at the end of a meal'],
        ['2. beverage', 'b. a list of dishes available in a restaurant'],
        ['3. dessert', 'c. the total price to pay after eating'],
        ['4. main course', 'd. a small dish eaten before the main meal'],
        ['5. menu', 'e. something to drink, like juice or tea'],
        ['6. napkin', 'f. extra money given for good service'],
        ['7. bill', 'g. the largest and most important part of a meal'],
        ['8. tip', 'h. cloth or paper used to wipe hands and mouth'],
        ['9. vegetarian', 'i. food prepared without meat or fish'],
        ['10. reservation', 'j. booking a table before you arrive']
      ];
      pairs.forEach(([left, right], i) => {
        const y = 695 - i * 48;
        p.drawRectangle({ x: 45, y: y - 10, width: 205, height: 32, color: rgb(0.95, 0.96, 0.98), borderColor: rgb(0.09, 0.09, 0.11), borderWidth: 1.5 });
        p.drawText(`${left}  [___]`, { x: 55, y, size: 12, font: fBold, color: rgb(0.09, 0.09, 0.11) });
        p.drawText(right, { x: 268, y, size: 11, font: fReg, color: rgb(0.15, 0.15, 0.18) });
      });
      p.drawText('TEACHER NOTE: Encourage students to categorize dishes into Starters, Mains, Drinks, and Desserts.', { x: 45, y: 120, size: 10, font: fIt, color: rgb(0.45, 0.12, 0.12) });

      // Page 3: Dialogue
      p = doc.addPage(A4);
      p.drawText('PART B: ORDERING AT HARBOR BISTRO', { x: 45, y: 780, size: 19, font: fBold, color: rgb(0.09, 0.09, 0.11) });
      p.drawLine({ start: { x: 45, y: 768 }, end: { x: 550, y: 768 }, thickness: 2, color: rgb(0.09, 0.09, 0.11) });
      const dialogue = [
        ['Waiter:', 'Good evening! Do you have a reservation for tonight?'],
        ['Guest:', 'Yes, a table for two under the name Nadia. Could we sit near the window?'],
        ['Waiter:', 'Certainly, right this way. Here are your menus. Would you like a beverage first?'],
        ['Guest:', 'I would love an iced lemon tea, please. What do you recommend as an appetizer?'],
        ['Waiter:', 'Our crispy mushroom soup and garlic bread are very popular with regular guests.'],
        ['Guest:', 'That sounds delicious! I will start with the soup and order grilled salmon for my main course.'],
        ['Waiter:', 'Excellent choice. Do you have any food allergies or special requests?'],
        ['Guest:', 'Could you make it without butter? I prefer lemon juice and black pepper instead.'],
        ['Waiter:', 'No problem at all. I will tell the chef right away. Anything for dessert later?'],
        ['Guest:', 'Maybe a slice of mango cheesecake after dinner, thank you!'],
        ['Waiter:', 'Wonderful. Enjoy your meal, and let me know whenever you are ready for the bill.']
      ];
      dialogue.forEach(([role, line], i) => {
        const y = 720 - i * 48;
        const isW = role === 'Waiter:';
        p.drawRectangle({ x: 45, y: y - 16, width: 505, height: 38, color: isW ? rgb(0.92, 0.96, 1) : rgb(0.99, 0.95, 0.92), borderColor: rgb(0.09, 0.09, 0.11), borderWidth: 1.5 });
        p.drawText(role, { x: 56, y, size: 11, font: fBold, color: rgb(0.09, 0.09, 0.11) });
        p.drawText(line, { x: 108, y, size: 10.5, font: fReg, color: rgb(0.15, 0.15, 0.18), maxWidth: 428, lineHeight: 14 });
      });

      // Page 4: Exit Ticket
      p = doc.addPage(A4);
      p.drawText('PART C: EXIT TICKET & SPEAKING CHECK', { x: 45, y: 780, size: 19, font: fBold, color: rgb(0.09, 0.09, 0.11) });
      p.drawLine({ start: { x: 45, y: 768 }, end: { x: 550, y: 768 }, thickness: 2, color: rgb(0.09, 0.09, 0.11) });
      [
        '1. Write two polite phrases you can use when ordering food in a restaurant:',
        '2. What is your favorite appetizer, main course, and dessert?',
        '3. Write one polite question a waiter asks before taking an order:'
      ].forEach((pr, idx) => {
        const topY = 720 - idx * 185;
        p.drawText(pr, { x: 45, y: topY, size: 12, font: fBold, color: rgb(0.09, 0.09, 0.11) });
        for (let l = 1; l <= 4; l++) {
          p.drawLine({ start: { x: 45, y: topY - l * 30 }, end: { x: 550, y: topY - l * 30 }, thickness: 1, color: rgb(0.65, 0.68, 0.72) });
        }
      });
      p.drawRectangle({ x: 45, y: 80, width: 505, height: 68, color: rgb(0.95, 0.99, 0.95), borderColor: rgb(0.09, 0.09, 0.11), borderWidth: 2 });
      p.drawText('Self-Check:  [  ] I can order politely   [  ] I used 4+ menu words   [  ] I checked the bill', { x: 65, y: 110, size: 11.5, font: fBold, color: rgb(0.09, 0.09, 0.11) });

      const bytes = await doc.save();
      state.quickTextView = false;
      await registerPdfBytes(bytes, 'ESL-Unit4-Food-Demo.pdf', true);
      pushHistory();
      renderAllAfterDeckChange();
      toast('Loaded 4-page ESL Classroom Demo Pack!', 'success');
    } catch (err) {
      console.error(err);
      toast('Could not generate demo PDF: ' + err.message, 'error');
    } finally {
      hideProgress();
    }
  }

  async function createTemplatePdfBytes(kind, sizeKey = 'A4', orient = 'portrait') {
    const { PDFDocument, rgb, StandardFonts } = window.PDFLib;
    const doc = await PDFDocument.create();
    const base = PAGE_SIZES[sizeKey] || PAGE_SIZES.A4;
    const w = orient === 'landscape' ? Math.max(base[0], base[1]) : Math.min(base[0], base[1]);
    const h = orient === 'landscape' ? Math.min(base[0], base[1]) : Math.max(base[0], base[1]);
    const p = doc.addPage([w, h]);
    const ink = rgb(0.18, 0.2, 0.24);
    const faint = rgb(0.75, 0.78, 0.84);
    const redMargin = rgb(0.9, 0.55, 0.55);
    const font = await doc.embedFont(StandardFonts.HelveticaBold);

    if (kind === 'lined') {
      p.drawLine({ start: { x: 58, y: 36 }, end: { x: 58, y: h - 36 }, thickness: 1, color: redMargin });
      for (let y = h - 72; y >= 48; y -= 24) p.drawLine({ start: { x: 32, y }, end: { x: w - 32, y }, thickness: 0.7, color: faint });
    } else if (kind === 'primary') {
      p.drawText('Handwriting & Spelling Practice', { x: 36, y: h - 42, size: 13, font, color: ink });
      for (let top = h - 74; top >= 72; top -= 56) {
        p.drawLine({ start: { x: 36, y: top }, end: { x: w - 36, y: top }, thickness: 1, color: rgb(0.35, 0.55, 0.85) });
        p.drawLine({ start: { x: 36, y: top - 16 }, end: { x: w - 36, y: top - 16 }, thickness: 0.8, color: rgb(0.85, 0.4, 0.4), dashArray: [4, 4] });
        p.drawLine({ start: { x: 36, y: top - 32 }, end: { x: w - 36, y: top - 32 }, thickness: 1.1, color: rgb(0.35, 0.55, 0.85) });
      }
    } else if (kind === 'grid') {
      for (let x = 24; x <= w - 24; x += 18) p.drawLine({ start: { x, y: 24 }, end: { x, y: h - 24 }, thickness: 0.45, color: faint });
      for (let y = 24; y <= h - 24; y += 18) p.drawLine({ start: { x: 24, y }, end: { x: w - 24, y }, thickness: 0.45, color: faint });
    } else if (kind === 'dot') {
      for (let x = 32; x <= w - 32; x += 20) {
        for (let y = 32; y <= h - 32; y += 20) {
          p.drawEllipse({ x, y, xScale: 1.1, yScale: 1.1, color: rgb(0.55, 0.58, 0.65) });
        }
      }
    } else if (kind === 'cornell') {
      p.drawRectangle({ x: 30, y: 30, width: w - 60, height: h - 60, borderColor: ink, borderWidth: 1.4 });
      p.drawLine({ start: { x: 30, y: h - 85 }, end: { x: w - 30, y: h - 85 }, thickness: 1.2, color: ink });
      p.drawLine({ start: { x: 30, y: 120 }, end: { x: w - 30, y: 120 }, thickness: 1.2, color: ink });
      p.drawLine({ start: { x: 30 + (w - 60) * 0.28, y: 120 }, end: { x: 30 + (w - 60) * 0.28, y: h - 85 }, thickness: 1.2, color: ink });
      p.drawText('TOPIC / DATE:', { x: 42, y: h - 55, size: 10, font, color: ink });
      p.drawText('CUES / QUESTIONS', { x: 42, y: h - 104, size: 9, font, color: ink });
      p.drawText('CLASS NOTES', { x: 42 + (w - 60) * 0.28, y: h - 104, size: 9, font, color: ink });
      p.drawText('SUMMARY', { x: 42, y: 100, size: 9, font, color: ink });
      for (let y = h - 130; y > 130; y -= 22) {
        p.drawLine({ start: { x: 38 + (w - 60) * 0.28, y }, end: { x: w - 38, y }, thickness: 0.5, color: faint });
      }
    } else if (kind === 'storyboard') {
      p.drawText('STORYBOARD — 6 PANELS', { x: 36, y: h - 42, size: 13, font, color: ink });
      const cols = 2, rows = 3, pad = 18, mX = 36, mTop = 64, mBot = 34;
      const cw = (w - mX * 2 - pad) / cols;
      const ch = (h - mTop - mBot - pad * (rows - 1)) / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const bx = mX + c * (cw + pad);
          const by = h - mTop - (r + 1) * ch - r * pad;
          p.drawRectangle({ x: bx, y: by + 26, width: cw, height: ch - 26, borderColor: ink, borderWidth: 1.5 });
          p.drawRectangle({ x: bx, y: by, width: cw, height: 22, borderColor: faint, borderWidth: 1 });
          p.drawText(`Panel ${r * cols + c + 1}`, { x: bx + 6, y: by + ch - 14, size: 8.5, font, color: rgb(0.45, 0.48, 0.55) });
        }
      }
    } else if (kind === 'tchart') {
      p.drawText('T-CHART COMPARISON', { x: 36, y: h - 42, size: 13, font, color: ink });
      p.drawRectangle({ x: 36, y: 36, width: w - 72, height: h - 98, borderColor: ink, borderWidth: 1.5 });
      p.drawLine({ start: { x: 36, y: h - 96 }, end: { x: w - 36, y: h - 96 }, thickness: 1.4, color: ink });
      p.drawLine({ start: { x: w / 2, y: 36 }, end: { x: w / 2, y: h - 62 }, thickness: 1.4, color: ink });
      for (let y = h - 126; y > 50; y -= 24) {
        p.drawLine({ start: { x: 46, y }, end: { x: w / 2 - 10, y }, thickness: 0.5, color: faint });
        p.drawLine({ start: { x: w / 2 + 10, y }, end: { x: w - 46, y }, thickness: 0.5, color: faint });
      }
    } else if (kind === 'vocab4') {
      p.drawText('VOCABULARY CARDS (CUT & STUDY)', { x: 36, y: h - 42, size: 12, font, color: ink });
      const cols = 2, rows = 2, pad = 20, mX = 36, mTop = 64, mBot = 36;
      const cw = (w - mX * 2 - pad) / cols;
      const ch = (h - mTop - mBot - pad * (rows - 1)) / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const bx = mX + c * (cw + pad);
          const by = h - mTop - (r + 1) * ch - r * pad;
          p.drawRectangle({ x: bx, y: by, width: cw, height: ch, borderColor: ink, borderWidth: 1.5, borderDashArray: [6, 4] });
          p.drawText('WORD:', { x: bx + 12, y: by + ch - 24, size: 9, font, color: ink });
          p.drawLine({ start: { x: bx + 12, y: by + ch - 48 }, end: { x: bx + cw - 12, y: by + ch - 48 }, thickness: 0.8, color: faint });
          p.drawText('MEANING / DRAW:', { x: bx + 12, y: by + ch * 0.55, size: 8.5, font, color: rgb(0.45, 0.48, 0.55) });
          p.drawText('EXAMPLE SENTENCE:', { x: bx + 12, y: by + 64, size: 8.5, font, color: rgb(0.45, 0.48, 0.55) });
          p.drawLine({ start: { x: bx + 12, y: by + 40 }, end: { x: bx + cw - 12, y: by + 40 }, thickness: 0.8, color: faint });
          p.drawLine({ start: { x: bx + 12, y: by + 20 }, end: { x: bx + cw - 12, y: by + 20 }, thickness: 0.8, color: faint });
        }
      }
    }
    return await doc.save();
  }

  /* ---------------- THUMBNAIL RENDERER ---------------- */
  async function renderThumbnailsLazy(pagesList) {
    const myToken = ++thumbRenderToken;
    const activeSet = new Set(state.pages);
    const imgByKey = new Map();
    $$('[data-thumb-key]').forEach((img) => {
      const k = img.dataset.thumbKey;
      if (!imgByKey.has(k)) imgByKey.set(k, []);
      imgByKey.get(k).push(img);
    });
    const thumbCv = makeScratchCanvas();
    for (const p of pagesList) {
      if (myToken !== thumbRenderToken && !activeSet.has(p)) continue;
      const key = `${p.sourceId}:${p.sourcePageIndex}`;
      if (thumbCache.has(key)) continue;
      const src = state.sources[p.sourceId];
      if (!src || !src.pdfJsDoc) continue;
      try {
        const pdfPage = await src.pdfJsDoc.getPage(p.sourcePageIndex + 1);
        const vp = pdfPage.getViewport({ scale: 0.36, rotation: 0 });
        thumbCv.width = Math.max(1, Math.round(vp.width));
        thumbCv.height = Math.max(1, Math.round(vp.height));
        await pdfPage.render({ canvasContext: thumbCv.getContext('2d'), viewport: vp }).promise;
        pdfPage.cleanup?.();
        const blob = await canvasToBlob(thumbCv, 'image/jpeg', 0.72);
        const url = URL.createObjectURL(blob);
        thumbCache.set(key, { url, blob });
        const targets = imgByKey.get(key) || $$(`[data-thumb-key="${key}"]`);
        targets.forEach((img) => { if (img.isConnected) img.src = url; });
      } catch (_) {}
    }
  }

  /* ---------------- HEADER & SHARED SYNC ---------------- */
  function updateHeaderStats() {
    const n = state.pages.length;
    const srcCount = state.sourceOrder.length;
    const selCount = state.pages.filter((p) => p.selected).length;
    const totalBytes = state.sourceOrder.reduce((acc, id) => acc + (state.sources[id]?.bytes?.byteLength || 0), 0);
    const summaryText = `${n} page${n === 1 ? '' : 's'} • ${srcCount} file${srcCount === 1 ? '' : 's'} • ${formatBytes(totalBytes)}`;
    $('hdrStats').textContent = summaryText;
    $('quickDeckSummary').textContent = `${n} page${n === 1 ? '' : 's'} • ${srcCount} file${srcCount === 1 ? '' : 's'}`;
    $('quickStatPages').textContent = `${n} Page${n === 1 ? '' : 's'}`;
    $('quickStatFiles').textContent = `${srcCount} File${srcCount === 1 ? '' : 's'}`;
    $('quickStatSize').textContent = formatBytes(totalBytes);

    const selEl = $('hdrSelected');
    if (selCount > 0) {
      selEl.textContent = `• ${selCount} selected`;
      selEl.classList.remove('hidden');
    } else {
      selEl.classList.add('hidden');
    }
    $('compOrigSize').textContent = formatBytes(totalBytes);
    $('annotPageTotal').textContent = `/ ${n}`;
    const hasRedacts = state.pages.some((p) => (p.annots || []).some((a) => a.type === 'redact'));
    $('annotRedactWarn').classList.toggle('hidden', !hasRedacts);
  }

  function renderAllAfterDeckChange() {
    const maxIdx = Math.max(0, state.pages.length - 1);
    if (state.annotPageIdx >= state.pages.length) state.annotPageIdx = maxIdx;
    if (state.quickPageIdx >= state.pages.length) state.quickPageIdx = maxIdx;
    updateHeaderStats();
    if (state.appMode === 'quick') {
      scheduleQuickRender();
    } else {
      renderSourceChips();
      renderOrganizeGrid();
      if (state.activeTab === 'annotate') renderAnnotatorPage();
      if (state.activeTab === 'layout') scheduleLayoutPreview();
    }
    updateUndoButtons();
  }

  /* ---------------- QUICK MODE ---------------- */
  function populateQuickActions() {
    const task = $('quickTaskSelect').value;
    const list = QUICK_TASKS[task] || QUICK_TASKS.handout;
    $('quickActionSelect').innerHTML = list.map((a) => `<option value="${a.id}">${escapeHtml(a.label)}</option>`).join('');
  }

  function scheduleQuickRender() {
    if (quickRenderRaf) return;
    quickRenderRaf = requestAnimationFrame(() => {
      quickRenderRaf = 0;
      renderQuickPreview();
    });
  }

  async function renderQuickPreview() {
    const frame = $('quickPreviewFrame');
    const txtOut = $('quickTextOutput');
    const empty = $('quickEmptyState');
    const wrap = $('quickStageWrap');
    const cv = $('quickPreviewCanvas');

    const total = state.pages.length;
    if (state.quickTextView) {
      frame.classList.add('hidden');
      empty.classList.add('hidden');
      txtOut.classList.remove('hidden');
      $('quickPageLabel').textContent = `${total ? state.quickPageIdx + 1 : 0} / ${total}`;
      return;
    }

    txtOut.classList.add('hidden');
    if (!total) {
      frame.classList.add('hidden');
      empty.classList.remove('hidden');
      $('quickPageLabel').textContent = '0 / 0';
      return;
    }

    const idx = Math.max(0, Math.min(total - 1, state.quickPageIdx));
    state.quickPageIdx = idx;
    $('quickPageLabel').textContent = `${idx + 1} / ${total}`;
    const p = state.pages[idx];
    const src = state.sources[p.sourceId];
    if (!src || !src.pdfJsDoc) {
      frame.classList.add('hidden');
      empty.classList.remove('hidden');
      return;
    }

    frame.classList.remove('hidden');
    empty.classList.add('hidden');

    try {
      const pdfPage = await src.pdfJsDoc.getPage(p.sourcePageIndex + 1);
      const totalRot = (((p.origRot || 0) + (p.userRot || 0)) % 360 + 360) % 360;
      const baseVp = pdfPage.getViewport({ scale: 1.0, rotation: totalRot });
      const maxW = Math.max(220, wrap.clientWidth - 40);
      const maxH = Math.max(180, wrap.clientHeight - 36);
      const scale = Math.min(1.8, maxW / baseVp.width, maxH / baseVp.height);
      const vp = pdfPage.getViewport({ scale: Math.max(0.25, scale), rotation: totalRot });

      cv.width = Math.max(1, Math.round(vp.width));
      cv.height = Math.max(1, Math.round(vp.height));
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, cv.width, cv.height);
      await pdfPage.render({ canvasContext: ctx, viewport: vp }).promise;
      if (p.annots && p.annots.length) {
        await paintAnnotsOnCanvas(ctx, cv.width, cv.height, p.annots);
      }
      const colorMode = $('colorFilterMode').value;
      if (colorMode && colorMode !== 'original') {
        applyCanvasColorFilter(ctx, cv.width, cv.height, colorMode);
      }
    } catch (err) {
      console.warn('[pdf-studio] quick preview failed:', err);
    }
  }

  async function runQuickAction() {
    if (!state.pages.length) {
      toast('Load a PDF or click Demo first.', 'warn');
      return;
    }
    const task = $('quickTaskSelect').value;
    const action = $('quickActionSelect').value;
    state.quickTextView = false;

    if (task === 'handout') {
      const presetMap = {
        student: () => applyTeacherPreset('student', false),
        answerkey: () => applyTeacherPreset('answerkey', false),
        '2up': () => { $('impMode').value = '2up'; $('colorFilterMode').value = 'original'; $('expFilename').value = 'handout-2up.pdf'; },
        '4up': () => { $('impMode').value = '4up'; $('colorFilterMode').value = 'original'; $('expFilename').value = 'handout-4up.pdf'; },
        '6up': () => applyTeacherPreset('flash6', false),
        booklet: () => applyTeacherPreset('booklet', false)
      };
      if (presetMap[action]) presetMap[action]();
      $('quickResultBadge').textContent = QUICK_TASKS.handout.find((x) => x.id === action)?.label.split('(')[0].trim() || 'Ready';
      scheduleQuickRender();
      await triggerMasterExport();
      return;
    }

    if (task === 'clean') {
      if (action === 'rotAll') {
        state.pages.forEach((p) => { p.userRot = (p.userRot + 90) % 360; });
        pushHistory();
        $('quickResultBadge').textContent = 'Rotated +90°';
        renderAllAfterDeckChange();
        toast('Rotated all pages +90°!', 'success');
      } else if (action === 'reverse') {
        state.pages.reverse();
        pushHistory();
        $('quickResultBadge').textContent = 'Order Reversed';
        renderAllAfterDeckChange();
        toast('Reversed page order!', 'success');
      } else if (action === 'interleave') {
        $('btnInterleave').click();
        $('quickResultBadge').textContent = 'Interleaved';
        scheduleQuickRender();
      } else if (action === 'detectBlanks') {
        const found = await detectBlankPages(false);
        $('quickResultBadge').textContent = found ? `${found} Blank Selected` : 'No Blanks';
        if (found > 0) {
          const ok = await confirmDialog('Remove Blank Pages?', `Detected ${found} near-blank page(s). Remove them from your deck?`, { confirmText: 'Remove Blanks' });
          if (ok) {
            state.pages = state.pages.filter((p) => !p.selected);
            pushHistory();
            renderAllAfterDeckChange();
            toast(`Removed ${found} blank page(s)!`, 'success');
          }
        } else {
          toast('No near-blank pages detected.', 'success');
        }
      }
      playSfx('click');
      return;
    }

    if (task === 'protect') {
      if (action === 'wmSample' || action === 'wmDraft') {
        $('wmEnabled').checked = true;
        $('wmText').value = action === 'wmDraft' ? 'DRAFT' : 'SAMPLE COPY';
        $('wmMode').value = 'single';
        $('expFilename').value = action === 'wmDraft' ? 'draft-watermarked.pdf' : 'sample-watermarked.pdf';
        $('quickResultBadge').textContent = action === 'wmDraft' ? 'Watermark: DRAFT' : 'Watermark: SAMPLE';
        await triggerMasterExport();
      } else if (action === 'stripMeta') {
        $('btnStripMeta').click();
        $('expFilename').value = 'clean-metadata-stripped.pdf';
        $('quickResultBadge').textContent = 'Metadata Stripped';
        await triggerMasterExport();
      } else if (action === 'rasterLock') {
        $('secRasterLock').checked = true;
        $('expFilename').value = 'read-only-locked.pdf';
        $('quickResultBadge').textContent = 'Raster Locked';
        await triggerMasterExport();
      }
      return;
    }

    if (task === 'optimize') {
      if (action === 'whatsapp' || action === 'balanced') {
        const isWa = action === 'whatsapp';
        $('compMethod').value = 'raster';
        $('compDpi').value = isWa ? 110 : 150;
        $('compQuality').value = isWa ? 62 : 78;
        $('compDpiVal').textContent = $('compDpi').value;
        $('compQualVal').textContent = `${$('compQuality').value}%`;
        try {
          const res = await buildMasterPdf({ forceRaster: true, rasterDpi: +$('compDpi').value, rasterQ: +$('compQuality').value, forceGray: false });
          if (!res) return;
          const fn = isWa ? 'whatsapp-compact.pdf' : 'balanced-print.pdf';
          downloadBlob(new Blob([res.bytes], { type: 'application/pdf' }), fn);
          recordExportHistory(fn, res.bytes, res.pages);
          $('quickResultBadge').textContent = `${formatBytes(res.bytes.byteLength)}`;
          playSfx('success');
          toast(`Built ${fn} (${formatBytes(res.bytes.byteLength)})`, 'success');
        } catch (err) {
          console.error(err);
          toast('Compression failed: ' + (err.message || err), 'error');
        } finally {
          hideProgress();
        }
      } else if (action === 'grayscale') {
        $('colorFilterMode').value = 'grayscale';
        $('expFilename').value = 'ink-saver-grayscale.pdf';
        $('quickResultBadge').textContent = 'Grayscale';
        scheduleQuickRender();
        await triggerMasterExport();
      } else if (action === 'pngZip') {
        $('p2iFormat').value = 'png';
        $('p2iDpi').value = '150';
        $('p2iRange').value = '';
        await exportPdfPagesZip();
        $('quickResultBadge').textContent = 'PNG ZIP Ready';
      } else if (action === 'extractText') {
        await extractAllDeckText();
        state.quickTextView = true;
        $('quickTextOutput').value = $('extOutput').value;
        $('quickResultBadge').textContent = `${state.extractedPages.length} Pages Text`;
        renderQuickPreview();
        toast('Extracted all deck text locally!', 'success');
        playSfx('success');
      }
      return;
    }

    if (task === 'elt') {
      await extractAllDeckText();
      const joined = state.extractedPages.map((p) => p.text).join('\n\n').slice(0, 3500);
      if (joined.trim()) {
        $('eltPassageInput').value = joined;
        const words = mineWordsArray(state.extractedPages).slice(0, 10);
        if (words.length >= 4) {
          $('eltVocabInput').value = words.map((w) => `${w.word} | key vocabulary word`).join('\n');
        }
      }
      $('eltType').value = action;
      updateEltOptionsUI();
      renderEltPreview();
      const b = await buildWorksheetPdfBytes();
      const fn = `klasskit-${action}-worksheet.pdf`;
      downloadBlob(new Blob([b], { type: 'application/pdf' }), fn);
      recordExportHistory(fn, b, currentWorksheetData?.sheets?.length || 1);
      $('quickResultBadge').textContent = `ELT ${action}`;
      playSfx('success');
      toast(`Built & downloaded ${fn}!`, 'success');
    }
  }

  function setAppMode(mode, persist = true) {
    const next = mode === 'custom' ? 'custom' : 'quick';
    state.appMode = next;
    const isQuick = next === 'quick';
    $('quick-panel').classList.toggle('hidden', !isQuick);
    $('custom-panel').classList.toggle('hidden', isQuick);
    $('btn-mode-quick').classList.toggle('is-active', isQuick);
    $('btn-mode-quick').setAttribute('aria-selected', String(isQuick));
    $('btn-mode-custom').classList.toggle('is-active', !isQuick);
    $('btn-mode-custom').setAttribute('aria-selected', String(!isQuick));

    if (persist) {
      try { localStorage.setItem(MODE_KEY, next); } catch (_) {}
    }

    if (isQuick) {
      state.quickTextView = false;
      scheduleQuickRender();
      refreshIcons($('quick-panel'));
    } else {
      renderSourceChips();
      renderOrganizeGrid();
      switchTab(state.activeTab, false);
      refreshIcons($('custom-panel'));
    }
  }

  /* ---------------- WORKSPACE 1: ORGANIZE ---------------- */
  function renderSourceChips() {
    const bar = $('sourceChipsBar');
    if (!state.sourceOrder.length) {
      bar.innerHTML = `<span class="text-ink-muted">Sources: none loaded yet</span>`;
      return;
    }
    const counts = new Map();
    for (let i = 0; i < state.pages.length; i++) {
      const sid = state.pages[i].sourceId;
      counts.set(sid, (counts.get(sid) || 0) + 1);
    }
    bar.innerHTML = `<span class="text-ink-muted">Sources:</span>` + state.sourceOrder.map((id) => {
      const s = state.sources[id];
      const countInDeck = counts.get(id) || 0;
      return `<button type="button" class="ps-badge cursor-pointer hover:opacity-80" data-sel-src="${id}" title="Click to select all pages from ${escapeHtml(s.name)}">
        <span class="w-2.5 h-2.5 rounded-full border border-line" style="background:${s.color};"></span>
        <span class="max-w-[140px] truncate">${escapeHtml(s.name)}</span>
        <span style="opacity:0.7;">(${countInDeck})</span>
      </button>`;
    }).join('');
  }

  let dragSrcIdx = -1;
  function renderOrganizeGrid() {
    const grid = $('orgGrid');
    const empty = $('orgEmptyState');
    if (!state.pages.length) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }
    empty.classList.add('hidden');
    grid.innerHTML = state.pages.map((p, idx) => {
      const src = state.sources[p.sourceId] || { name: '?', color: '#999' };
      const eff = getEffectiveDims(p);
      const rotCss = p.userRot ? `transform: rotate(${((p.userRot % 360) + 360) % 360}deg);` : '';
      const annotCnt = (p.annots || []).length;
      const redactCnt = (p.annots || []).filter((a) => a.type === 'redact').length;
      const key = `${p.sourceId}:${p.sourcePageIndex}`;
      const cached = thumbCache.get(key);
      return `
        <div class="page-card ${p.selected ? 'selected' : ''}" draggable="true" data-idx="${idx}" data-uid="${p.uid}">
          <div class="page-thumb-box">
            <img data-thumb-key="${key}" ${cached ? `src="${cached.url}"` : ''} alt="Page ${idx + 1}" style="${rotCss}" />
            <span class="page-num-pill">${idx + 1}</span>
            <span class="page-sel-check">${p.selected ? '&#10003;' : ''}</span>
            <div class="page-flag-bar">
              ${p.userRot ? `<span class="mini-flag">${((p.userRot % 360) + 360) % 360}°</span>` : ''}
              ${annotCnt ? `<span class="mini-flag" style="background:var(--color-blue); color:var(--on-blue);">${annotCnt} edit${annotCnt > 1 ? 's' : ''}</span>` : ''}
              ${redactCnt ? `<span class="mini-flag" style="background:var(--color-danger); color:var(--on-danger);">REDACT</span>` : ''}
            </div>
          </div>
          <div class="flex items-center justify-between gap-1 text-[10.5px] font-bold">
            <span class="flex items-center gap-1 truncate min-w-0">
              <span class="w-2.5 h-2.5 rounded-full border border-line flex-shrink-0" style="background:${src.color};"></span>
              <span class="truncate text-ink-muted">${escapeHtml(src.name)}</span>
            </span>
            <span class="font-mono flex-shrink-0 text-ink-muted">${Math.round(eff.w)}x${Math.round(eff.h)}</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <div class="flex gap-1">
              <button type="button" class="ps-btn ps-btn-xs !p-1" data-act="rot" data-idx="${idx}" title="Rotate 90°" aria-label="Rotate page"><i data-lucide="rotate-cw" class="w-3 h-3"></i></button>
              <button type="button" class="ps-btn ps-btn-xs !p-1" data-act="edit" data-idx="${idx}" title="Edit / Sign / Redact this page" aria-label="Edit page"><i data-lucide="pen-tool" class="w-3 h-3"></i></button>
              <button type="button" class="ps-btn ps-btn-xs !p-1" data-act="dup" data-idx="${idx}" title="Duplicate" aria-label="Duplicate page"><i data-lucide="copy" class="w-3 h-3"></i></button>
            </div>
            <button type="button" class="ps-btn ps-btn-xs ps-btn-danger !p-1" data-act="del" data-idx="${idx}" title="Delete" aria-label="Delete page"><i data-lucide="trash-2" class="w-3 h-3"></i></button>
          </div>
        </div>`;
    }).join('');
    refreshIcons(grid);
  }

  function getTargetIndices() {
    const sel = [];
    for (let i = 0; i < state.pages.length; i++) {
      if (state.pages[i].selected) sel.push(i);
    }
    return sel.length ? sel : state.pages.map((_, i) => i);
  }

  /* ---------------- BLANK PAGE DETECTOR ---------------- */
  async function detectBlankPages(showToastMsg = true) {
    if (!state.pages.length) return 0;
    const thresh = parseFloat($('blankThresh').value) / 100;
    showProgress('Scanning for Blank Pages', 'Analyzing pixel luminance...', 10);
    let found = 0;
    const scanCv = makeScratchCanvas();
    try {
      for (let i = 0; i < state.pages.length; i++) {
        const p = state.pages[i];
        p.selected = false;
        const src = state.sources[p.sourceId];
        if (!src || !src.pdfJsDoc) continue;
        const pg = await src.pdfJsDoc.getPage(p.sourcePageIndex + 1);
        const vp = pg.getViewport({ scale: 0.2, rotation: 0 });
        scanCv.width = Math.max(1, Math.round(vp.width));
        scanCv.height = Math.max(1, Math.round(vp.height));
        const ctx = scanCv.getContext('2d', { willReadFrequently: true });
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, scanCv.width, scanCv.height);
        await pg.render({ canvasContext: ctx, viewport: vp }).promise;
        pg.cleanup?.();
        const d = ctx.getImageData(0, 0, scanCv.width, scanCv.height).data;
        let whitePx = 0;
        const total = scanCv.width * scanCv.height;
        for (let k = 0; k < d.length; k += 4) {
          if (d[k] > 242 && d[k + 1] > 242 && d[k + 2] > 242) whitePx++;
        }
        if ((whitePx / total) >= thresh && (!p.annots || !p.annots.length)) {
          p.selected = true;
          found++;
        }
        showProgress('Scanning for Blank Pages', `Page ${i + 1} / ${state.pages.length}`, 10 + (i / state.pages.length) * 85);
      }
      renderOrganizeGrid();
      updateHeaderStats();
      if (showToastMsg) {
        toast(found ? `Selected ${found} near-blank page(s)! Click Delete to remove.` : 'No blank pages detected at this threshold.', found ? 'warn' : 'success');
      }
      return found;
    } catch (err) {
      console.error(err);
      toast('Blank page scan failed: ' + (err.message || err), 'error');
      return 0;
    } finally {
      hideProgress();
    }
  }

  /* ---------------- WORKSPACE 2: ANNOTATE, SIGN & REDACT ---------------- */
  let activeStroke = null;
  let isDrawingStroke = false;

  function currentAnnotPage() {
    return state.pages[state.annotPageIdx] || null;
  }

  function renderStampPresets() {
    $('stampPresetGrid').innerHTML = STAMP_PRESETS.map((s, idx) => `
      <button type="button" class="stamp-preset" data-stamp-idx="${idx}" style="color:${s.color}; border-color:${s.color};">${escapeHtml(s.label)}</button>
    `).join('');
  }

  function placeQuickStamp(text, color) {
    const p = currentAnnotPage();
    if (!p) { toast('Load a PDF page first.', 'warn'); return; }
    p.annots = p.annots || [];
    const a = {
      id: nextId('an'),
      type: 'stamp',
      x: 0.3,
      y: 0.14,
      w: 0.28,
      h: 0.085,
      text,
      color: color || '#DC2626',
      opacity: 0.88,
      rot: -10
    };
    p.annots.push(a);
    state.selectedAnnotId = a.id;
    setAnnotTool('select');
    pushHistory();
    renderAnnotOverlay();
    playSfx('drop');
  }

  function renderSavedSigs() {
    const box = $('savedSigList');
    if (!state.savedSigs.length) {
      box.innerHTML = `<span class="text-ink-muted">No saved signatures yet. Click + New.</span>`;
      return;
    }
    box.innerHTML = state.savedSigs.map((s, idx) => `
      <div class="flex items-center gap-1 border-2 border-line rounded-lg p-1 bg-white">
        <img src="${s.dataUrl}" alt="sig" class="h-7 flex-1 object-contain cursor-pointer" data-use-sig="${idx}" title="Click to place on page" />
        <button type="button" class="ps-btn ps-btn-xs ps-btn-danger !p-1" data-del-sig="${idx}" aria-label="Delete signature"><i data-lucide="x" class="w-3 h-3"></i></button>
      </div>
    `).join('');
    refreshIcons(box);
  }

  function placeImageAnnot(dataUrl, ratio = 1.5, type = 'image') {
    const p = currentAnnotPage();
    if (!p) { toast('Load a PDF page first.', 'warn'); return; }
    const w = type === 'signature' ? 0.28 : 0.24;
    const eff = getEffectiveDims(p);
    const h = Math.min(0.4, (w * eff.w / Math.max(0.2, ratio)) / eff.h);
    p.annots = p.annots || [];
    const a = {
      id: nextId('an'),
      type,
      x: 0.35,
      y: type === 'signature' ? 0.72 : 0.2,
      w,
      h,
      dataUrl,
      opacity: 1,
      rot: 0
    };
    p.annots.push(a);
    state.selectedAnnotId = a.id;
    setAnnotTool('select');
    pushHistory();
    renderAnnotOverlay();
    playSfx('drop');
  }

  function setAnnotTool(tool) {
    state.annotTool = tool;
    $$('#annotToolGrid [data-tool]').forEach((btn) => {
      btn.classList.toggle('ps-btn-active', btn.dataset.tool === tool);
    });
    const drawCv = $('annotDrawCanvas');
    drawCv.style.pointerEvents = tool === 'select' ? 'none' : 'auto';
    drawCv.style.cursor = (tool === 'text' || tool === 'note') ? 'text' : (tool === 'select' ? 'default' : 'crosshair');
    $('annotStatusTip').textContent = ANNOT_TIPS[tool] || '';
  }

  async function renderAnnotatorPage() {
    const p = currentAnnotPage();
    const cv = $('annotPdfCanvas');
    const dcv = $('annotDrawCanvas');
    $('annotPageInput').value = p ? state.annotPageIdx + 1 : 0;
    $('annotPageTotal').textContent = `/ ${state.pages.length}`;
    if (!p) {
      cv.width = 420; cv.height = 300;
      dcv.width = 420; dcv.height = 300;
      $('annotPageFrame').style.width = '420px';
      $('annotPageFrame').style.height = '300px';
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = '#666'; ctx.font = 'bold 16px Nunito, sans-serif';
      ctx.fillText('No pages loaded. Add a PDF or load Demo Pack.', 36, 150);
      $('annotOverlay').innerHTML = '';
      renderAnnotLayers();
      return;
    }
    const src = state.sources[p.sourceId];
    if (!src || !src.pdfJsDoc) return;
    const pdfPage = await src.pdfJsDoc.getPage(p.sourcePageIndex + 1);
    const totalRot = (((p.origRot || 0) + (p.userRot || 0)) % 360 + 360) % 360;
    const stageW = Math.max(320, $('annotStageWrap').clientWidth - 60);
    const baseVp = pdfPage.getViewport({ scale: 1.0, rotation: totalRot });
    const baseScale = Math.min(1.8, Math.max(0.5, stageW / baseVp.width));
    const finalScale = baseScale * state.annotZoom;
    const vp = pdfPage.getViewport({ scale: finalScale, rotation: totalRot });

    cv.width = Math.round(vp.width);
    cv.height = Math.round(vp.height);
    dcv.width = cv.width;
    dcv.height = cv.height;
    $('annotPageFrame').style.width = `${cv.width}px`;
    $('annotPageFrame').style.height = `${cv.height}px`;
    $('annotZoomLabel').textContent = `${Math.round(state.annotZoom * 100)}%`;

    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, cv.width, cv.height);
    await pdfPage.render({ canvasContext: ctx, viewport: vp }).promise;
    renderAnnotOverlay();
  }

  function getStrokeBoundingBox(a) {
    if (a.type === 'line' || a.type === 'arrow') {
      const minX = Math.min(a.x1, a.x2), maxX = Math.max(a.x1, a.x2);
      const minY = Math.min(a.y1, a.y2), maxY = Math.max(a.y1, a.y2);
      return { x: Math.max(0, minX - 0.015), y: Math.max(0, minY - 0.015), w: Math.max(0.03, maxX - minX + 0.03), h: Math.max(0.03, maxY - minY + 0.03) };
    }
    if ((a.type === 'pen' || a.type === 'highlight') && a.pts && a.pts.length) {
      let minX = 1, minY = 1, maxX = 0, maxY = 0;
      for (const pt of a.pts) {
        if (pt[0] < minX) minX = pt[0];
        if (pt[0] > maxX) maxX = pt[0];
        if (pt[1] < minY) minY = pt[1];
        if (pt[1] > maxY) maxY = pt[1];
      }
      return { x: Math.max(0, minX - 0.015), y: Math.max(0, minY - 0.015), w: Math.max(0.03, maxX - minX + 0.03), h: Math.max(0.03, maxY - minY + 0.03) };
    }
    return { x: a.x, y: a.y, w: a.w, h: a.h };
  }

  function renderAnnotOverlay() {
    const p = currentAnnotPage();
    const ov = $('annotOverlay');
    const dcv = $('annotDrawCanvas');
    const dctx = dcv.getContext('2d');
    dctx.clearRect(0, 0, dcv.width, dcv.height);
    ov.innerHTML = '';
    if (!p) { renderAnnotLayers(); return; }

    const W = dcv.width, H = dcv.height;
    const frag = document.createDocumentFragment();

    for (const a of (p.annots || [])) {
      const isVectorStroke = a.type === 'pen' || a.type === 'highlight' || a.type === 'line' || a.type === 'arrow';
      if (a.type === 'pen' || a.type === 'highlight') {
        if (a.pts && a.pts.length > 1) {
          dctx.save();
          dctx.globalAlpha = a.type === 'highlight' ? Math.min(0.42, a.opacity || 0.35) : (a.opacity || 1);
          dctx.strokeStyle = a.color;
          dctx.lineWidth = Math.max(2, (a.size || 4) * (W / 600));
          dctx.lineCap = 'round';
          dctx.lineJoin = 'round';
          dctx.beginPath();
          a.pts.forEach((pt, idx) => (idx === 0 ? dctx.moveTo(pt[0] * W, pt[1] * H) : dctx.lineTo(pt[0] * W, pt[1] * H)));
          dctx.stroke();
          dctx.restore();
        }
      } else if (a.type === 'line' || a.type === 'arrow') {
        const x1 = a.x1 * W, y1 = a.y1 * H, x2 = a.x2 * W, y2 = a.y2 * H;
        dctx.save();
        dctx.globalAlpha = a.opacity ?? 1;
        dctx.strokeStyle = a.color;
        dctx.fillStyle = a.color;
        dctx.lineWidth = Math.max(2, (a.size || 3) * (W / 600));
        if (a.dash) dctx.setLineDash([8, 6]);
        dctx.beginPath(); dctx.moveTo(x1, y1); dctx.lineTo(x2, y2); dctx.stroke();
        if (a.type === 'arrow') {
          const ang = Math.atan2(y2 - y1, x2 - x1);
          const hl = Math.max(10, dctx.lineWidth * 4);
          dctx.setLineDash([]);
          dctx.beginPath();
          dctx.moveTo(x2, y2);
          dctx.lineTo(x2 - hl * Math.cos(ang - 0.45), y2 - hl * Math.sin(ang - 0.45));
          dctx.lineTo(x2 - hl * Math.cos(ang + 0.45), y2 - hl * Math.sin(ang + 0.45));
          dctx.closePath();
          dctx.fill();
        }
        dctx.restore();
      }

      const el = document.createElement('div');
      el.className = 'annot-item' + (state.selectedAnnotId === a.id ? ' selected' : '');
      el.dataset.aid = a.id;

      if (isVectorStroke) {
        const box = getStrokeBoundingBox(a);
        el.style.left = `${box.x * 100}%`;
        el.style.top = `${box.y * 100}%`;
        el.style.width = `${box.w * 100}%`;
        el.style.height = `${box.h * 100}%`;
        el.style.cursor = 'pointer';
        frag.appendChild(el);
        continue;
      }

      el.style.left = `${a.x * 100}%`;
      el.style.top = `${a.y * 100}%`;
      el.style.width = `${a.w * 100}%`;
      el.style.height = `${a.h * 100}%`;
      el.style.opacity = String(a.opacity ?? 1);
      if (a.rot) el.style.transform = `rotate(${a.rot}deg)`;

      if (a.type === 'text') {
        const fs = Math.max(9, (a.size || 14) * (W / 595));
        el.style.color = a.color || '#18181B';
        el.style.fontSize = `${fs}px`;
        el.style.fontFamily = (a.font || '').includes('Times') ? 'Georgia, serif' : (a.font || '').includes('Courier') ? 'monospace' : 'Helvetica, Arial, sans-serif';
        el.style.fontWeight = (a.font || '').includes('Bold') ? '700' : '500';
        el.style.lineHeight = '1.2';
        el.style.whiteSpace = 'pre-wrap';
        el.style.padding = '2px 4px';
        if (a.useFill && a.fill) el.style.background = a.fill;
        el.textContent = a.text || 'Text';
      } else if (a.type === 'note') {
        el.style.background = a.fill || '#FEF08A';
        el.style.border = `2px solid ${a.color || '#CA8A04'}`;
        el.style.borderRadius = '8px';
        el.style.padding = '6px';
        el.style.color = '#18181B';
        el.style.fontSize = `${Math.max(10, 11 * (W / 595))}px`;
        el.style.fontWeight = '700';
        el.style.whiteSpace = 'pre-wrap';
        el.style.boxShadow = '2px 2px 0 rgba(0,0,0,0.25)';
        el.textContent = a.text || 'Note...';
      } else if (a.type === 'whiteout') {
        el.style.background = a.fill || '#FFFFFF';
        el.style.border = '1px dashed rgba(0,0,0,0.2)';
      } else if (a.type === 'redact') {
        el.style.background = '#000000';
        el.style.display = 'flex';
        el.style.alignItems = 'center';
        el.style.justifyContent = 'center';
        el.style.color = '#EF4444';
        el.style.fontSize = '9px';
        el.style.fontWeight = '800';
        el.style.letterSpacing = '0.08em';
        el.textContent = 'REDACTED';
      } else if (a.type === 'stamp') {
        el.style.border = `3px solid ${a.color}`;
        el.style.borderRadius = '8px';
        el.style.color = a.color;
        el.style.display = 'flex';
        el.style.alignItems = 'center';
        el.style.justifyContent = 'center';
        el.style.fontFamily = "'Fredoka', sans-serif";
        el.style.fontWeight = '700';
        el.style.fontSize = `${Math.max(10, a.h * H * 0.42)}px`;
        el.style.letterSpacing = '0.06em';
        el.style.textTransform = 'uppercase';
        el.style.background = 'rgba(255,255,255,0.25)';
        el.textContent = a.text || 'STAMP';
      } else if (a.type === 'signature' || a.type === 'image') {
        const img = document.createElement('img');
        img.src = a.dataUrl;
        img.alt = a.type;
        img.style.cssText = 'width:100%;height:100%;object-fit:contain;pointer-events:none;';
        el.appendChild(img);
      } else if (a.type === 'rect') {
        el.style.border = `${Math.max(1.5, (a.size || 3) * (W / 600))}px ${a.dash ? 'dashed' : 'solid'} ${a.color}`;
        if (a.useFill) el.style.background = a.fill;
      } else if (a.type === 'ellipse') {
        el.style.border = `${Math.max(1.5, (a.size || 3) * (W / 600))}px ${a.dash ? 'dashed' : 'solid'} ${a.color}`;
        el.style.borderRadius = '50%';
        if (a.useFill) el.style.background = a.fill;
      }

      if (state.selectedAnnotId === a.id) {
        const rh = document.createElement('div');
        rh.className = 'annot-resize-handle';
        el.appendChild(rh);
      }
      frag.appendChild(el);
    }

    ov.appendChild(frag);
    updateSelectedAnnotPanel();
    renderAnnotLayers();
    updateHeaderStats();
  }

  function startDragAnnot(ev, a) {
    const frame = $('annotPageFrame').getBoundingClientRect();
    const startX = ev.clientX, startY = ev.clientY;
    const origX = a.x, origY = a.y;
    let moved = false;
    const onMove = (e) => {
      if (Math.abs(e.clientX - startX) > 2 || Math.abs(e.clientY - startY) > 2) moved = true;
      a.x = Math.max(0, Math.min(1 - a.w * 0.2, origX + (e.clientX - startX) / frame.width));
      a.y = Math.max(0, Math.min(1 - a.h * 0.2, origY + (e.clientY - startY) / frame.height));
      const el = $('annotOverlay').querySelector(`[data-aid="${a.id}"]`);
      if (el) { el.style.left = `${a.x * 100}%`; el.style.top = `${a.y * 100}%`; }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (moved) pushHistory();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  function startResizeAnnot(ev, a) {
    ev.stopPropagation();
    const frame = $('annotPageFrame').getBoundingClientRect();
    const startX = ev.clientX, startY = ev.clientY;
    const origW = a.w, origH = a.h;
    let moved = false;
    const onMove = (e) => {
      if (Math.abs(e.clientX - startX) > 2 || Math.abs(e.clientY - startY) > 2) moved = true;
      a.w = Math.max(0.03, Math.min(1 - a.x, origW + (e.clientX - startX) / frame.width));
      a.h = Math.max(0.025, Math.min(1 - a.y, origH + (e.clientY - startY) / frame.height));
      const el = $('annotOverlay').querySelector(`[data-aid="${a.id}"]`);
      if (el) { el.style.width = `${a.w * 100}%`; el.style.height = `${a.h * 100}%`; }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (moved) pushHistory();
      renderAnnotOverlay();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  function updateSelectedAnnotPanel() {
    const p = currentAnnotPage();
    const a = p ? (p.annots || []).find((x) => x.id === state.selectedAnnotId) : null;
    if (!a) {
      $('selAnnotEmpty').classList.remove('hidden');
      $('selAnnotProps').classList.add('hidden');
      return;
    }
    $('selAnnotEmpty').classList.add('hidden');
    $('selAnnotProps').classList.remove('hidden');
    const hasText = ['text', 'note', 'stamp'].includes(a.type);
    $('selTextWrap').classList.toggle('hidden', !hasText);
    if (hasText) $('selAnnotText').value = a.text || '';
    $('selAnnotColor').value = a.color || '#18181B';
    $('selAnnotRot').value = a.rot || 0;
    $('selAnnotOpacity').value = Math.round((a.opacity ?? 1) * 100);
  }

  function renderAnnotLayers() {
    const p = currentAnnotPage();
    const list = $('annotLayerList');
    const arr = p ? (p.annots || []) : [];
    $('annotLayerCount').textContent = String(arr.length);
    if (!arr.length) {
      list.innerHTML = `<span class="text-ink-muted">No annotations on this page.</span>`;
      return;
    }
    list.innerHTML = arr.slice().reverse().map((a) => `
      <div class="flex items-center justify-between gap-1 px-2 py-1 rounded-lg border-2 cursor-pointer"
        data-sel-layer="${a.id}"
        style="border-color:${state.selectedAnnotId === a.id ? 'var(--color-blue)' : 'var(--border-secondary)'}; background:${state.selectedAnnotId === a.id ? 'color-mix(in srgb, var(--color-blue) 12%, var(--surface-card))' : 'var(--surface-card)'};">
        <span class="truncate">${escapeHtml(a.type.toUpperCase())}${a.text ? ': ' + escapeHtml(a.text.slice(0, 14)) : ''}</span>
        <button type="button" class="text-pink-ink px-1" data-del-layer="${a.id}" title="Delete" aria-label="Delete layer">&times;</button>
      </div>
    `).join('');
  }

  /* ---------------- DRAWING CANVAS POINTER EVENTS ---------------- */
  function initAnnotDrawEvents() {
    const dcv = $('annotDrawCanvas');
    const getNorm = (ev) => {
      const r = dcv.getBoundingClientRect();
      return [
        Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)),
        Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height))
      ];
    };

    dcv.addEventListener('pointerdown', (ev) => {
      const p = currentAnnotPage();
      if (!p || state.annotTool === 'select') return;
      ev.preventDefault();
      const [nx, ny] = getNorm(ev);
      const color = $('annotColor').value;
      const fill = $('annotFill').value;
      const useFill = $('annotUseFill').checked;
      const size = parseFloat($('annotSize').value) || 14;
      const opacity = (parseFloat($('annotOpacity').value) || 100) / 100;
      const font = $('annotFont').value;
      const dash = $('annotDash').checked;
      p.annots = p.annots || [];

      if (state.annotTool === 'text' || state.annotTool === 'note') {
        const a = {
          id: nextId('an'),
          type: state.annotTool,
          x: nx,
          y: ny,
          w: state.annotTool === 'note' ? 0.25 : 0.28,
          h: state.annotTool === 'note' ? 0.11 : 0.06,
          text: state.annotTool === 'note' ? 'Teacher Note:\nCheck spelling!' : 'Edit text',
          color: state.annotTool === 'note' ? '#CA8A04' : color,
          fill: state.annotTool === 'note' ? '#FEF08A' : fill,
          useFill: state.annotTool === 'note' ? true : useFill,
          size,
          opacity,
          font,
          rot: 0
        };
        p.annots.push(a);
        state.selectedAnnotId = a.id;
        setAnnotTool('select');
        pushHistory();
        renderAnnotOverlay();
        $('selAnnotText').focus();
        $('selAnnotText').select();
        playSfx('drop');
        return;
      }

      if (state.annotTool === 'pen' || state.annotTool === 'highlight') {
        annotStrokeBaseCanvas.width = dcv.width;
        annotStrokeBaseCanvas.height = dcv.height;
        annotStrokeBaseCanvas.getContext('2d').drawImage(dcv, 0, 0);
        isDrawingStroke = true;
        activeStroke = {
          id: nextId('an'),
          type: state.annotTool,
          pts: [[nx, ny]],
          color: state.annotTool === 'highlight' ? (useFill ? fill : '#FDE047') : color,
          size: state.annotTool === 'highlight' ? Math.max(14, size * 1.4) : Math.max(2, size / 3),
          opacity: state.annotTool === 'highlight' ? 0.38 : opacity
        };
        return;
      }

      annotStrokeBaseCanvas.width = dcv.width;
      annotStrokeBaseCanvas.height = dcv.height;
      annotStrokeBaseCanvas.getContext('2d').drawImage(dcv, 0, 0);
      isDrawingStroke = true;
      activeStroke = {
        id: nextId('an'),
        type: state.annotTool,
        startX: nx,
        startY: ny,
        x: nx,
        y: ny,
        w: 0,
        h: 0,
        x1: nx,
        y1: ny,
        x2: nx,
        y2: ny,
        color: state.annotTool === 'redact' ? '#000000' : color,
        fill: state.annotTool === 'whiteout' ? '#FFFFFF' : fill,
        useFill: state.annotTool === 'whiteout' || state.annotTool === 'redact' ? true : useFill,
        size: Math.max(2, size / 4),
        opacity: state.annotTool === 'redact' || state.annotTool === 'whiteout' ? 1 : opacity,
        dash,
        rot: 0
      };
    });

    dcv.addEventListener('pointermove', (ev) => {
      if (!isDrawingStroke || !activeStroke) return;
      const [nx, ny] = getNorm(ev);
      const ctx = dcv.getContext('2d');
      const W = dcv.width, H = dcv.height;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(annotStrokeBaseCanvas, 0, 0);
      if (activeStroke.type === 'pen' || activeStroke.type === 'highlight') {
        activeStroke.pts.push([nx, ny]);
        ctx.save();
        ctx.globalAlpha = activeStroke.opacity;
        ctx.strokeStyle = activeStroke.color;
        ctx.lineWidth = Math.max(2, activeStroke.size * (W / 600));
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        activeStroke.pts.forEach((pt, i) => (i ? ctx.lineTo(pt[0] * W, pt[1] * H) : ctx.moveTo(pt[0] * W, pt[1] * H)));
        ctx.stroke();
        ctx.restore();
      } else {
        activeStroke.x2 = nx;
        activeStroke.y2 = ny;
        activeStroke.x = Math.min(activeStroke.startX, nx);
        activeStroke.y = Math.min(activeStroke.startY, ny);
        activeStroke.w = Math.abs(nx - activeStroke.startX);
        activeStroke.h = Math.abs(ny - activeStroke.startY);
        ctx.save();
        ctx.strokeStyle = activeStroke.color;
        ctx.fillStyle = activeStroke.type === 'whiteout' ? 'rgba(255,255,255,0.9)' : activeStroke.type === 'redact' ? 'rgba(0,0,0,0.85)' : activeStroke.fill;
        ctx.lineWidth = 2;
        if (activeStroke.type === 'line' || activeStroke.type === 'arrow') {
          ctx.beginPath(); ctx.moveTo(activeStroke.x1 * W, activeStroke.y1 * H); ctx.lineTo(nx * W, ny * H); ctx.stroke();
        } else if (activeStroke.type === 'ellipse') {
          ctx.beginPath();
          ctx.ellipse((activeStroke.x + activeStroke.w / 2) * W, (activeStroke.y + activeStroke.h / 2) * H, activeStroke.w * W / 2, activeStroke.h * H / 2, 0, 0, Math.PI * 2);
          if (activeStroke.useFill) ctx.fill();
          ctx.stroke();
        } else {
          if (activeStroke.useFill) ctx.fillRect(activeStroke.x * W, activeStroke.y * H, activeStroke.w * W, activeStroke.h * H);
          ctx.strokeRect(activeStroke.x * W, activeStroke.y * H, activeStroke.w * W, activeStroke.h * H);
        }
        ctx.restore();
      }
    });

    const finishStroke = () => {
      if (!isDrawingStroke || !activeStroke) return;
      isDrawingStroke = false;
      const p = currentAnnotPage();
      const a = activeStroke;
      activeStroke = null;
      if (!p) return;
      if ((a.type === 'pen' || a.type === 'highlight') && a.pts.length < 2) return;
      if (['rect', 'ellipse', 'whiteout', 'redact'].includes(a.type) && (a.w < 0.01 || a.h < 0.01)) return;
      delete a.startX;
      delete a.startY;
      p.annots = p.annots || [];
      p.annots.push(a);
      if (!['pen', 'highlight', 'line', 'arrow'].includes(a.type)) state.selectedAnnotId = a.id;
      pushHistory();
      renderAnnotOverlay();
      playSfx('drop');
    };
    window.addEventListener('pointerup', finishStroke);
    window.addEventListener('pointercancel', finishStroke);
  }

  /* ---------------- SIGNATURE STUDIO ---------------- */
  let sigTab = 'draw';
  let sigPadHasInk = false;

  function removeWhiteBackground(cv) {
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    const img = ctx.getImageData(0, 0, cv.width, cv.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (r > 230 && g > 230 && b > 230) d[i + 3] = 0;
    }
    ctx.putImageData(img, 0, 0);
  }

  function initSignatureStudio() {
    const pad = $('sigPadCanvas');
    const ctx = pad.getContext('2d');
    let drawing = false;
    const pos = (ev) => {
      const r = pad.getBoundingClientRect();
      return [(ev.clientX - r.left) * (pad.width / r.width), (ev.clientY - r.top) * (pad.height / r.height)];
    };
    pad.addEventListener('pointerdown', (e) => {
      drawing = true;
      sigPadHasInk = true;
      const [x, y] = pos(e);
      ctx.beginPath();
      ctx.moveTo(x, y);
    });
    pad.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const [x, y] = pos(e);
      ctx.strokeStyle = $('sigInkColor').value;
      ctx.lineWidth = parseFloat($('sigWidth').value) || 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineTo(x, y);
      ctx.stroke();
    });
    window.addEventListener('pointerup', () => { drawing = false; });

    $('sigClearBtn').onclick = () => { ctx.clearRect(0, 0, pad.width, pad.height); sigPadHasInk = false; };

    const renderTypeSig = () => {
      const tcv = $('sigTypeCanvas');
      const tctx = tcv.getContext('2d');
      tctx.clearRect(0, 0, tcv.width, tcv.height);
      tctx.font = $('sigTypeStyle').value;
      tctx.fillStyle = $('sigInkColor').value;
      tctx.textAlign = 'center';
      tctx.textBaseline = 'middle';
      tctx.fillText($('sigTypeText').value || 'Signature', tcv.width / 2, tcv.height / 2);
    };
    $('sigTypeText').oninput = renderTypeSig;
    $('sigTypeStyle').onchange = renderTypeSig;
    $('sigInkColor').onchange = renderTypeSig;
    renderTypeSig();

    $$('.sig-tab').forEach((btn) => {
      btn.onclick = () => {
        sigTab = btn.dataset.sigtab;
        $$('.sig-tab').forEach((b) => b.classList.toggle('active', b === btn));
        $('sigTabDraw').classList.toggle('hidden', sigTab !== 'draw');
        $('sigTabType').classList.toggle('hidden', sigTab !== 'type');
        $('sigTabUpload').classList.toggle('hidden', sigTab !== 'upload');
      };
    });

    $('btnOpenSigModal').onclick = () => {
      renderTypeSig();
      $('sigModal').classList.add('open');
      $('sigModal').setAttribute('aria-hidden', 'false');
    };
    $('sigUploadBtn').onclick = () => $('sigUploadInput').click();
    $('sigUploadInput').onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const url = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); });
      const img = await loadImageEl(url);
      const cv = document.createElement('canvas');
      cv.width = Math.min(800, img.naturalWidth || 400);
      cv.height = Math.round(cv.width * ((img.naturalHeight || 150) / Math.max(1, img.naturalWidth || 400)));
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      if ($('sigRemoveWhiteBg').checked) removeWhiteBackground(cv);
      const outUrl = cv.toDataURL('image/png');
      const ratio = cv.width / Math.max(1, cv.height);
      state.savedSigs.unshift({ id: nextId('sig'), name: f.name, dataUrl: outUrl, ratio });
      if (state.savedSigs.length > 10) state.savedSigs.pop();
      await persistSavedSignatures();
      renderSavedSigs();
      $('sigModal').classList.remove('open');
      placeImageAnnot(outUrl, ratio, 'signature');
      e.target.value = '';
    };
    $('sigSaveBtn').onclick = async () => {
      const srcCanvas = sigTab === 'type' ? $('sigTypeCanvas') : $('sigPadCanvas');
      if (sigTab === 'draw' && !sigPadHasInk) { toast('Draw your signature first.', 'warn'); return; }
      if (sigTab === 'upload') { $('sigUploadInput').click(); return; }
      const url = srcCanvas.toDataURL('image/png');
      const ratio = srcCanvas.width / srcCanvas.height;
      state.savedSigs.unshift({ id: nextId('sig'), name: 'Signature', dataUrl: url, ratio });
      if (state.savedSigs.length > 10) state.savedSigs.pop();
      await persistSavedSignatures();
      renderSavedSigs();
      $('sigModal').classList.remove('open');
      placeImageAnnot(url, ratio, 'signature');
    };
  }

  /* ---------------- ACROFORM INSPECTOR ---------------- */
  function updateFormBadge() {
    const total = state.sourceOrder.reduce((acc, id) => acc + (state.sources[id]?.formMeta?.length || 0), 0);
    $('formFieldBadge').textContent = total ? `(${total})` : '';
  }

  function openFormsModal() {
    const box = $('formFieldsContainer');
    const entries = [];
    state.sourceOrder.forEach((sid) => {
      const src = state.sources[sid];
      (src.formMeta || []).forEach((f) => entries.push({ sid, srcName: src.name, ...f }));
    });
    if (!entries.length) {
      box.innerHTML = `<div class="ps-panel-muted p-4 text-center text-xs font-bold text-ink-muted">No fillable AcroForm fields found in the loaded PDF(s). You can still type over any PDF using the Text Box tool!</div>`;
    } else {
      box.innerHTML = entries.map((f, i) => {
        const cur = state.formValues[f.sid]?.[f.name] ?? f.value;
        if (f.type === 'checkbox') {
          return `<label class="ps-panel-muted p-2 flex items-center justify-between text-xs font-bold">
            <span>${escapeHtml(f.name)} <em class="text-ink-muted">(${escapeHtml(f.srcName)})</em></span>
            <input type="checkbox" data-f-sid="${f.sid}" data-f-name="${escapeHtml(f.name)}" data-f-type="checkbox" ${cur ? 'checked' : ''} class="w-4 h-4 accent-[var(--color-green)]" />
          </label>`;
        }
        if ((f.type === 'dropdown' || f.type === 'radio') && f.options.length) {
          return `<div class="ps-panel-muted p-2">
            <span class="ps-label-mini">${escapeHtml(f.name)}</span>
            <select class="ps-select" data-f-sid="${f.sid}" data-f-name="${escapeHtml(f.name)}" data-f-type="${f.type}">
              ${f.options.map((o) => `<option value="${escapeHtml(o)}" ${o === cur ? 'selected' : ''}>${escapeHtml(o)}</option>`).join('')}
            </select>
          </div>`;
        }
        return `<div class="ps-panel-muted p-2">
          <span class="ps-label-mini">${escapeHtml(f.name)} <span style="opacity:0.6;">(${i + 1})</span></span>
          <input class="ps-input" data-f-sid="${f.sid}" data-f-name="${escapeHtml(f.name)}" data-f-type="text" value="${escapeHtml(cur)}" />
        </div>`;
      }).join('');
    }
    $('formModal').classList.add('open');
  }

  function saveFormModalValues() {
    $$('[data-f-sid]', $('formFieldsContainer')).forEach((el) => {
      const sid = el.dataset.fSid;
      const name = el.dataset.fName;
      const type = el.dataset.fType;
      state.formValues[sid] = state.formValues[sid] || {};
      state.formValues[sid][name] = type === 'checkbox' ? el.checked : el.value;
    });
    $('formModal').classList.remove('open');
    toast('Form values saved! Export to bake into PDF.', 'success');
  }

  /* ---------------- WORKSPACE 3: STAMP & LAYOUT LIVE PREVIEW ---------------- */
  function getLayoutConfig() {
    return {
      hfEnabled: $('hfEnabled').checked,
      hfNameBar: $('hfNameBar').checked,
      hfTopL: $('hfTopL').value,
      hfTopC: $('hfTopC').value,
      hfTopR: $('hfTopR').value,
      hfBotL: $('hfBotL').value,
      hfBotC: $('hfBotC').value,
      hfBotR: $('hfBotR').value,
      hfSize: parseFloat($('hfSize').value) || 9,
      hfColor: $('hfColor').value || '#374151',
      hfRule: $('hfRule').checked,
      pgEnabled: $('pgNumEnabled').checked,
      pgFormat: $('pgNumFormat').value,
      pgPos: $('pgNumPos').value,
      pgStart: parseInt($('pgNumStart').value, 10) || 1,
      pgBatesPrefix: $('pgBatesPrefix').value || 'KK-',
      pgSize: parseFloat($('pgNumSize').value) || 10,
      pgColor: $('pgNumColor').value || '#18181B',
      pgSkipFirst: $('pgSkipFirst').checked,
      pgBadge: $('pgBadge').checked,
      wmEnabled: $('wmEnabled').checked,
      wmText: $('wmText').value || 'SAMPLE',
      wmMode: $('wmMode').value,
      wmPages: $('wmPages').value,
      wmSize: parseFloat($('wmSize').value) || 54,
      wmOpacity: (parseFloat($('wmOpacity').value) || 18) / 100,
      wmAngle: parseFloat($('wmAngle').value) || 35,
      wmColor: $('wmColor').value || '#DC2626',
      impMode: $('impMode').value,
      impSheetSize: $('impSheetSize').value,
      colorFilter: $('colorFilterMode').value,
      impMargin: parseFloat($('impMargin').value) || 18,
      impGap: parseFloat($('impGap').value) || 10,
      impCutLines: $('impCutLines').checked,
      impLabels: $('impLabels').checked
    };
  }

  function formatTokens(tpl, pageNum, total, filename = 'document.pdf') {
    const today = new Date().toISOString().slice(0, 10);
    return String(tpl || '')
      .replace(/\{n\}/g, String(pageNum))
      .replace(/\{total\}/g, String(total))
      .replace(/\{date\}/g, today)
      .replace(/\{filename\}/g, filename);
  }

  function scheduleLayoutPreview() {
    if (layoutRaf) return;
    layoutRaf = requestAnimationFrame(() => {
      layoutRaf = 0;
      renderLayoutPreview();
    });
  }

  function renderLayoutPreview() {
    const cv = $('layoutPreviewCanvas');
    if (!cv) return;
    const cfg = getLayoutConfig();
    const isLand = ['2up', '6up', 'booklet'].includes(cfg.impMode);
    cv.width = isLand ? 280 : 220;
    cv.height = isLand ? 205 : 295;
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    ctx.fillStyle = cfg.colorFilter === 'invert' ? '#18181B' : cfg.colorFilter === 'sepia' ? '#F5EFE0' : '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
    const sub = cfg.colorFilter === 'invert' ? '#9CA3AF' : '#A1A1AA';

    const m = Math.max(8, cfg.impMargin * 0.35);
    const g = Math.max(4, cfg.impGap * 0.35);
    const cells = (cfg.impMode === '2up' || cfg.impMode === 'booklet') ? [2, 1]
      : cfg.impMode === '4up' ? [2, 2]
      : cfg.impMode === '6up' ? [3, 2]
      : cfg.impMode === '9up' ? [3, 3]
      : cfg.impMode === '3notes' ? [1, 3] : [1, 1];
    const cw = (W - m * 2 - g * (cells[0] - 1)) / cells[0];
    const ch = (H - m * 2 - 26 - g * (cells[1] - 1)) / cells[1];
    for (let r = 0; r < cells[1]; r++) {
      for (let c = 0; c < cells[0]; c++) {
        const x = m + c * (cw + g);
        const y = m + 16 + r * (ch + g);
        ctx.strokeStyle = cfg.impCutLines ? sub : 'transparent';
        ctx.setLineDash(cfg.impCutLines ? [3, 2] : []);
        ctx.strokeRect(x, y, cfg.impMode === '3notes' ? cw * 0.56 : cw, ch);
        ctx.setLineDash([]);
        ctx.fillStyle = (cfg.colorFilter === 'grayscale' || cfg.colorFilter === 'bw') ? '#71717A' : '#38A3F1';
        ctx.fillRect(x + 5, y + 6, (cfg.impMode === '3notes' ? cw * 0.56 : cw) - 10, 6);
        ctx.fillStyle = sub;
        for (let ly = y + 18; ly < y + ch - 8; ly += 8) {
          ctx.fillRect(x + 5, ly, (cfg.impMode === '3notes' ? cw * 0.56 : cw) - 14, 2);
        }
        if (cfg.impMode === '3notes') {
          const nx = x + cw * 0.62;
          for (let ly = y + 10; ly < y + ch - 6; ly += 9) ctx.fillRect(nx, ly, cw * 0.36, 1.5);
        }
      }
    }

    if (cfg.hfEnabled) {
      ctx.fillStyle = cfg.hfColor;
      ctx.font = 'bold 7.5px monospace';
      const total = Math.max(1, state.pages.length || 4);
      if (cfg.hfTopL) ctx.fillText(formatTokens(cfg.hfTopL, 1, total).slice(0, 14), 10, 12);
      if (cfg.hfTopC) { ctx.textAlign = 'center'; ctx.fillText(formatTokens(cfg.hfTopC, 1, total).slice(0, 18), W / 2, 12); ctx.textAlign = 'left'; }
      if (cfg.hfTopR) { ctx.textAlign = 'right'; ctx.fillText(formatTokens(cfg.hfTopR, 1, total).slice(0, 14), W - 10, 12); ctx.textAlign = 'left'; }
      if (cfg.hfNameBar) {
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.fillRect(8, 15, W - 16, 13);
        ctx.strokeStyle = '#18181B';
        ctx.strokeRect(8, 15, W - 16, 13);
        ctx.fillStyle = '#18181B';
        ctx.font = 'bold 6.5px sans-serif';
        ctx.fillText('Name: ______  Class: ____  Date: ____  Score: __/__', 12, 24);
      }
      ctx.fillStyle = cfg.hfColor;
      if (cfg.hfBotL) ctx.fillText(formatTokens(cfg.hfBotL, 1, total).slice(0, 18), 10, H - 7);
      if (cfg.hfBotR) { ctx.textAlign = 'right'; ctx.fillText(formatTokens(cfg.hfBotR, 1, total).slice(0, 14), W - 10, H - 7); ctx.textAlign = 'left'; }
    }

    if (cfg.pgEnabled) {
      const total = Math.max(1, state.pages.length || 4);
      const lbl = cfg.pgFormat === 'BATES'
        ? `${cfg.pgBatesPrefix}${String(cfg.pgStart).padStart(4, '0')}`
        : formatTokens(cfg.pgFormat, cfg.pgStart, total);
      const py = cfg.pgPos.startsWith('t') ? 22 : H - 10;
      const px = cfg.pgPos.endsWith('l') ? 14 : cfg.pgPos.endsWith('r') ? W - 14 : W / 2;
      ctx.textAlign = cfg.pgPos.endsWith('l') ? 'left' : cfg.pgPos.endsWith('r') ? 'right' : 'center';
      ctx.fillStyle = cfg.pgColor;
      ctx.font = 'bold 8px monospace';
      ctx.fillText(lbl, px, py);
      ctx.textAlign = 'left';
    }

    if (cfg.wmEnabled) {
      ctx.save();
      ctx.globalAlpha = cfg.wmOpacity;
      ctx.fillStyle = cfg.wmColor;
      ctx.font = `bold ${Math.max(10, Math.round(cfg.wmSize * 0.36))}px Fredoka, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (cfg.wmMode === 'tile') {
        for (let y = 30; y < H; y += 64) {
          for (let x = 36; x < W; x += 92) {
            ctx.save(); ctx.translate(x, y); ctx.rotate((-cfg.wmAngle * Math.PI) / 180);
            ctx.fillText(cfg.wmText, 0, 0); ctx.restore();
          }
        }
      } else {
        ctx.translate(W / 2, H / 2);
        ctx.rotate((-cfg.wmAngle * Math.PI) / 180);
        ctx.fillText(cfg.wmText, 0, 0);
      }
      ctx.restore();
    }
  }

  /* ---------------- WORKSPACE 4A: IMAGES -> PDF ---------------- */
  function renderI2PList() {
    const box = $('i2pList');
    if (!state.i2pItems.length) {
      box.innerHTML = `<div class="col-span-full text-center text-xs font-bold py-6 text-ink-muted">Click "Add Images" to build a PDF from photos, slides, or whiteboard snaps.</div>`;
      return;
    }
    box.innerHTML = state.i2pItems.map((it, idx) => `
      <div class="ps-card-sm p-1.5 flex flex-col gap-1">
        <div class="h-24 bg-white border border-line rounded flex items-center justify-center overflow-hidden">
          <img src="${it.dataUrl}" alt="${escapeHtml(it.name)}" class="max-h-full max-w-full object-contain" style="transform:rotate(${it.rot}deg);" />
        </div>
        <div class="text-[10.5px] font-bold truncate">${escapeHtml(it.name)}</div>
        <div class="flex justify-between gap-1">
          <button type="button" class="ps-btn ps-btn-xs !p-1" data-i2p-rot="${idx}" title="Rotate 90°" aria-label="Rotate image"><i data-lucide="rotate-cw" class="w-3 h-3"></i></button>
          <button type="button" class="ps-btn ps-btn-xs !p-1" data-i2p-l="${idx}" ${idx === 0 ? 'disabled' : ''}>&larr;</button>
          <button type="button" class="ps-btn ps-btn-xs !p-1" data-i2p-r="${idx}" ${idx === state.i2pItems.length - 1 ? 'disabled' : ''}>&rarr;</button>
          <button type="button" class="ps-btn ps-btn-xs ps-btn-danger !p-1" data-i2p-del="${idx}" aria-label="Remove image">&times;</button>
        </div>
      </div>`).join('');
    refreshIcons(box);
  }

  async function buildI2PPdfBytes() {
    if (!state.i2pItems.length) { toast('Add at least one image first.', 'warn'); return null; }
    if (!hasFullPDFLib()) { toast('pdf-lib unavailable offline.', 'error'); return null; }
    const sizeKey = $('i2pSize').value;
    const orient = $('i2pOrient').value;
    const perPage = parseInt($('i2pPerPage').value, 10) || 1;
    const margin = parseFloat($('i2pMargin').value) || 20;
    const q = (parseFloat($('i2pQuality').value) || 88) / 100;
    const caption = $('i2pCaption').checked;
    const gray = $('i2pGray').checked;

    const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.HelveticaBold);

    for (let i = 0; i < state.i2pItems.length; i += perPage) {
      const chunk = state.i2pItems.slice(i, i + perPage);
      const cols = perPage === 4 ? 2 : perPage === 2 ? (orient === 'landscape' ? 2 : 1) : 1;
      const rows = Math.ceil(perPage / cols);
      let pw = 595.28, ph = 841.89;
      if (sizeKey === 'FIT' && perPage === 1) {
        const it = chunk[0];
        const rot = it.rot % 180 !== 0;
        const iw = rot ? it.height : it.width;
        const ih = rot ? it.width : it.height;
        pw = Math.min(1200, iw + margin * 2);
        ph = Math.min(1600, ih + margin * 2 + (caption ? 18 : 0));
      } else {
        const base = PAGE_SIZES[sizeKey] || PAGE_SIZES.A4;
        const isLand = orient === 'landscape' || (orient === 'auto' && perPage === 1 && chunk[0].width > chunk[0].height);
        pw = isLand ? Math.max(base[0], base[1]) : Math.min(base[0], base[1]);
        ph = isLand ? Math.min(base[0], base[1]) : Math.max(base[0], base[1]);
      }
      const page = doc.addPage([pw, ph]);
      const gap = 12;
      const cw = (pw - margin * 2 - gap * (cols - 1)) / cols;
      const ch = (ph - margin * 2 - gap * (rows - 1)) / rows;

      for (let k = 0; k < chunk.length; k++) {
        const it = chunk[k];
        const img = await loadImageEl(it.dataUrl);
        const rot = ((it.rot || 0) % 360 + 360) % 360;
        const swap = rot === 90 || rot === 270;
        const imgCv = makeScratchCanvas(swap ? img.naturalHeight : img.naturalWidth, swap ? img.naturalWidth : img.naturalHeight);
        const ctx = imgCv.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, imgCv.width, imgCv.height);
        ctx.save();
        ctx.translate(imgCv.width / 2, imgCv.height / 2);
        ctx.rotate((rot * Math.PI) / 180);
        ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
        ctx.restore();
        if (gray) applyCanvasColorFilter(ctx, imgCv.width, imgCv.height, 'grayscale');
        const jpgUrl = imgCv.toDataURL('image/jpeg', q);
        const emb = await doc.embedJpg(dataUrlToBytes(jpgUrl));

        const r = Math.floor(k / cols);
        const c = k % cols;
        const boxX = margin + c * (cw + gap);
        const boxY = ph - margin - (r + 1) * ch - r * gap + (caption ? 14 : 0);
        const boxH = ch - (caption ? 14 : 0);
        const s = Math.min(cw / emb.width, boxH / emb.height);
        const dw = emb.width * s, dh = emb.height * s;
        page.drawImage(emb, { x: boxX + (cw - dw) / 2, y: boxY + (boxH - dh) / 2, width: dw, height: dh });
        if (caption) {
          page.drawText(sanitizeWinAnsi(it.name).slice(0, 48), { x: boxX + 2, y: boxY - 12, size: 8.5, font, color: rgb(0.25, 0.25, 0.28) });
        }
      }
    }
    return await doc.save();
  }

  /* ---------------- WORKSPACE 4B: PDF -> IMAGES / ZIP / CONTACT SHEET ---------------- */
  async function renderDeckPageToCanvas(p, dpi = 150, filter = 'original', burnAnnots = false, burnRedacts = false) {
    const src = state.sources[p.sourceId];
    if (!src || !src.pdfJsDoc) throw new Error('Source PDF missing.');
    const pdfPage = await src.pdfJsDoc.getPage(p.sourcePageIndex + 1);
    const totalRot = (((p.origRot || 0) + (p.userRot || 0)) % 360 + 360) % 360;
    const scale = dpi / 72;
    const vp = pdfPage.getViewport({ scale, rotation: totalRot });
    const cv = makeScratchCanvas(vp.width, vp.height);
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, cv.width, cv.height);
    await pdfPage.render({ canvasContext: ctx, viewport: vp }).promise;
    pdfPage.cleanup?.();
    if (p.annots && p.annots.length && (burnAnnots || burnRedacts)) {
      const toPaint = burnAnnots ? p.annots : p.annots.filter((a) => a.type === 'redact');
      if (toPaint.length) await paintAnnotsOnCanvas(ctx, cv.width, cv.height, toPaint);
    }
    if (filter && filter !== 'original') applyCanvasColorFilter(ctx, cv.width, cv.height, filter);
    return cv;
  }

  async function paintAnnotsOnCanvas(ctx, W, H, annots) {
    for (const a of annots) {
      ctx.save();
      ctx.globalAlpha = a.opacity ?? 1;
      if (a.type === 'pen' || a.type === 'highlight') {
        if (a.pts && a.pts.length > 1) {
          ctx.globalAlpha = a.type === 'highlight' ? Math.min(0.42, a.opacity || 0.35) : (a.opacity || 1);
          ctx.strokeStyle = a.color;
          ctx.lineWidth = Math.max(2, (a.size || 4) * (W / 600));
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          a.pts.forEach((pt, idx) => (idx ? ctx.lineTo(pt[0] * W, pt[1] * H) : ctx.moveTo(pt[0] * W, pt[1] * H)));
          ctx.stroke();
        }
      } else if (a.type === 'whiteout' || a.type === 'redact') {
        ctx.fillStyle = a.type === 'redact' ? '#000000' : (a.fill || '#FFFFFF');
        ctx.fillRect(a.x * W, a.y * H, a.w * W, a.h * H);
      } else if (a.type === 'rect') {
        ctx.translate((a.x + a.w / 2) * W, (a.y + a.h / 2) * H);
        ctx.rotate(((a.rot || 0) * Math.PI) / 180);
        if (a.useFill) { ctx.fillStyle = a.fill; ctx.fillRect(-a.w * W / 2, -a.h * H / 2, a.w * W, a.h * H); }
        ctx.strokeStyle = a.color;
        ctx.lineWidth = Math.max(2, (a.size || 3) * (W / 600));
        if (a.dash) ctx.setLineDash([10, 6]);
        ctx.strokeRect(-a.w * W / 2, -a.h * H / 2, a.w * W, a.h * H);
      } else if (a.type === 'ellipse') {
        ctx.strokeStyle = a.color;
        ctx.lineWidth = Math.max(2, (a.size || 3) * (W / 600));
        if (a.dash) ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.ellipse((a.x + a.w / 2) * W, (a.y + a.h / 2) * H, a.w * W / 2, a.h * H / 2, ((a.rot || 0) * Math.PI) / 180, 0, Math.PI * 2);
        if (a.useFill) { ctx.fillStyle = a.fill; ctx.fill(); }
        ctx.stroke();
      } else if (a.type === 'line' || a.type === 'arrow') {
        const x1 = a.x1 * W, y1 = a.y1 * H, x2 = a.x2 * W, y2 = a.y2 * H;
        ctx.strokeStyle = a.color;
        ctx.fillStyle = a.color;
        ctx.lineWidth = Math.max(2, (a.size || 3) * (W / 600));
        if (a.dash) ctx.setLineDash([10, 6]);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        if (a.type === 'arrow') {
          const ang = Math.atan2(y2 - y1, x2 - x1);
          const hl = Math.max(10, ctx.lineWidth * 4);
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(x2 - hl * Math.cos(ang - 0.45), y2 - hl * Math.sin(ang - 0.45));
          ctx.lineTo(x2 - hl * Math.cos(ang + 0.45), y2 - hl * Math.sin(ang + 0.45));
          ctx.closePath();
          ctx.fill();
        }
      } else if (a.type === 'signature' || a.type === 'image') {
        const img = await loadImageEl(a.dataUrl);
        ctx.translate((a.x + a.w / 2) * W, (a.y + a.h / 2) * H);
        ctx.rotate(((a.rot || 0) * Math.PI) / 180);
        ctx.drawImage(img, -a.w * W / 2, -a.h * H / 2, a.w * W, a.h * H);
      } else if (a.type === 'stamp') {
        const cx = (a.x + a.w / 2) * W, cy = (a.y + a.h / 2) * H;
        ctx.translate(cx, cy);
        ctx.rotate(((a.rot || 0) * Math.PI) / 180);
        ctx.strokeStyle = a.color;
        ctx.lineWidth = Math.max(3, W * 0.005);
        ctx.strokeRect(-a.w * W / 2, -a.h * H / 2, a.w * W, a.h * H);
        ctx.fillStyle = a.color;
        ctx.font = `bold ${Math.max(12, Math.round(a.h * H * 0.44))}px Fredoka, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(a.text || 'STAMP', 0, 0);
      } else if (a.type === 'text' || a.type === 'note') {
        ctx.translate(a.x * W, a.y * H);
        ctx.rotate(((a.rot || 0) * Math.PI) / 180);
        if (a.type === 'note') {
          ctx.fillStyle = a.fill || '#FEF08A';
          ctx.fillRect(0, 0, a.w * W, a.h * H);
          ctx.strokeStyle = a.color || '#CA8A04';
          ctx.lineWidth = 2;
          ctx.strokeRect(0, 0, a.w * W, a.h * H);
        } else if (a.useFill && a.fill) {
          ctx.fillStyle = a.fill;
          ctx.fillRect(0, 0, a.w * W, a.h * H);
        }
        const fs = Math.max(10, (a.size || 13) * (W / 595));
        const fontFam = (a.font || '').includes('Times') ? 'Georgia, serif' : (a.font || '').includes('Courier') ? 'monospace' : 'Helvetica, sans-serif';
        const weight = (a.font || '').includes('Bold') || a.type === 'note' ? 'bold ' : '';
        ctx.fillStyle = a.type === 'note' ? '#18181B' : (a.color || '#18181B');
        ctx.font = `${weight}${fs}px ${fontFam}`;
        const maxW = Math.max(20, a.w * W - 12);
        const lh = fs * 1.25;
        let lineIdx = 0;
        String(a.text || '').split('\n').forEach((para) => {
          const words = para.split(/\s+/);
          let cur = '';
          words.forEach((w) => {
            const test = cur ? `${cur} ${w}` : w;
            if (cur && ctx.measureText(test).width > maxW) {
              ctx.fillText(cur, 6, fs + 4 + lineIdx++ * lh);
              cur = w;
            } else {
              cur = test;
            }
          });
          ctx.fillText(cur, 6, fs + 4 + lineIdx++ * lh);
        });
      }
      ctx.restore();
    }
  }

  async function exportPdfPagesZip() {
    if (!state.pages.length || !hasFullJSZip()) { toast('Load a PDF first.', 'warn'); return; }
    const fmt = $('p2iFormat').value;
    const mime = fmt === 'png' ? 'image/png' : fmt === 'webp' ? 'image/webp' : 'image/jpeg';
    const dpi = parseInt($('p2iDpi').value, 10) || 150;
    const q = (parseFloat($('p2iQuality').value) || 88) / 100;
    const idxs = parsePageRanges($('p2iRange').value || 'all', state.pages.length).map((n) => n - 1);
    showProgress('Rendering Images', `Exporting ${idxs.length} page(s)...`, 12);
    try {
      const zip = new window.JSZip();
      for (let i = 0; i < idxs.length; i++) {
        const cv = await renderDeckPageToCanvas(state.pages[idxs[i]], dpi, $('p2iFilter').value, true);
        const url = cv.toDataURL(mime, q);
        zip.file(`page-${String(idxs[i] + 1).padStart(3, '0')}.${fmt === 'jpeg' ? 'jpg' : fmt}`, dataUrlToBytes(url));
        showProgress('Rendering Images', `Page ${i + 1} / ${idxs.length}`, 12 + (i / idxs.length) * 78);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(blob, `pdf-pages-${fmt}.zip`);
      playSfx('success');
      toast(`Exported ${idxs.length} image(s) to ZIP!`, 'success');
    } catch (err) {
      console.error(err);
      toast('Image export failed: ' + (err.message || err), 'error');
    } finally {
      hideProgress();
    }
  }

  /* ---------------- WORKSPACE 4C: MARKDOWN / TEXT -> PDF ---------------- */
  function scheduleMarkdownPreview() {
    if (mdRaf) return;
    mdRaf = requestAnimationFrame(() => {
      mdRaf = 0;
      renderMarkdownPreview();
    });
  }

  function renderMarkdownPreview() {
    const md = $('mdInput').value || '';
    const lines = md.split('\n');
    let html = '';
    if ($('mdNameBar').checked) {
      html += `<div class="ws-header-bar"><span>Name: ______________</span><span>Class: ________</span><span>Date: ________</span><span>Score: ____/____</span></div>`;
    }
    let inTable = false;
    for (const raw of lines) {
      const ln = raw.trim();
      if (ln.startsWith('|')) {
        const cells = ln.split('|').slice(1, -1).map((c) => c.trim());
        if (cells.every((c) => /^[-:]+$/.test(c))) continue;
        if (!inTable) { html += `<table class="w-full border-collapse my-2 text-xs">`; inTable = true; }
        html += `<tr>${cells.map((c) => `<td class="border border-[#18181B] px-2 py-1">${escapeHtml(c).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</td>`).join('')}</tr>`;
        continue;
      } else if (inTable) {
        html += `</table>`;
        inTable = false;
      }
      if (/^---+$/.test(ln)) html += `<hr class="my-3 border-t-2 border-[#18181B]" />`;
      else if (ln.startsWith('### ')) html += `<h3 class="text-sm font-bold mt-3 mb-1">${escapeHtml(ln.slice(4))}</h3>`;
      else if (ln.startsWith('## ')) html += `<h2 class="text-base font-bold mt-4 mb-1 border-b border-gray-300 pb-0.5">${escapeHtml(ln.slice(3))}</h2>`;
      else if (ln.startsWith('# ')) html += `<h1 class="text-xl font-bold mb-2">${escapeHtml(ln.slice(2))}</h1>`;
      else if (/^\[ \]\s+/.test(ln)) html += `<div class="text-xs my-0.5">&#9744; ${escapeHtml(ln.slice(4))}</div>`;
      else if (/^\[x\]\s+/i.test(ln)) html += `<div class="text-xs my-0.5">&#9745; ${escapeHtml(ln.slice(4))}</div>`;
      else if (ln.startsWith('- ') || ln.startsWith('* ')) html += `<div class="text-xs ml-4 my-0.5">&bull; ${escapeHtml(ln.slice(2)).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</div>`;
      else if (/^\d+\.\s+/.test(ln)) html += `<div class="text-xs ml-3 my-0.5">${escapeHtml(ln).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</div>`;
      else if (ln) html += `<p class="text-xs my-1 leading-relaxed">${escapeHtml(ln).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</p>`;
      else html += `<div class="h-2"></div>`;
    }
    if (inTable) html += `</table>`;
    $('mdLivePreview').innerHTML = html;
  }

  async function buildMarkdownPdfBytes() {
    if (!hasFullPDFLib()) { toast('pdf-lib unavailable offline.', 'error'); return null; }
    const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
    const doc = await PDFDocument.create();
    const size = PAGE_SIZES[$('mdPageSize').value] || PAGE_SIZES.A4;
    const fontChoice = $('mdFont').value;
    const fReg = await doc.embedFont(StandardFonts[fontChoice] || StandardFonts.Helvetica);
    const fBold = await doc.embedFont(
      fontChoice === 'TimesRoman' ? StandardFonts.TimesRomanBold
      : fontChoice === 'Courier' ? StandardFonts.CourierBold : StandardFonts.HelveticaBold
    );
    const baseSize = parseFloat($('mdFontSize').value) || 11;
    const [pw, ph] = size;
    const mX = 44, mTop = 44, mBot = 46;
    let page = doc.addPage([pw, ph]);
    let y = ph - mTop;

    const newPage = () => { page = doc.addPage([pw, ph]); y = ph - mTop; };
    const ensureSpace = (h) => { if (y - h < mBot) newPage(); };

    const drawWrapped = (text, font, sz, indent = 0, color = rgb(0.1, 0.1, 0.12)) => {
      const clean = sanitizeWinAnsi(text.replace(/\*\*/g, ''));
      const maxW = pw - mX * 2 - indent;
      const words = clean.split(/\s+/);
      let line = '';
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (font.widthOfTextAtSize(test, sz) > maxW && line) {
          ensureSpace(sz * 1.45);
          page.drawText(line, { x: mX + indent, y, size: sz, font, color });
          y -= sz * 1.45;
          line = w;
        } else {
          line = test;
        }
      }
      if (line) {
        ensureSpace(sz * 1.45);
        page.drawText(line, { x: mX + indent, y, size: sz, font, color });
        y -= sz * 1.45;
      }
    };

    if ($('mdNameBar').checked) {
      page.drawText('Name: _______________________   Class: __________   Date: __________   Score: ____/____', {
        x: mX, y, size: 9.5, font: fBold, color: rgb(0.1, 0.1, 0.12)
      });
      y -= 10;
      page.drawLine({ start: { x: mX, y }, end: { x: pw - mX, y }, thickness: 1.5, color: rgb(0.1, 0.1, 0.12) });
      y -= 20;
    }

    const lines = ($('mdInput').value || '').split('\n');
    for (const raw of lines) {
      const ln = raw.trim();
      if (/^---+$/.test(ln)) {
        ensureSpace(14); y -= 4;
        page.drawLine({ start: { x: mX, y }, end: { x: pw - mX, y }, thickness: 1, color: rgb(0.3, 0.3, 0.35) });
        y -= 12;
      } else if (ln.startsWith('# ')) {
        y -= 4; drawWrapped(ln.slice(2), fBold, baseSize + 8); y -= 4;
      } else if (ln.startsWith('## ')) {
        y -= 5; drawWrapped(ln.slice(3), fBold, baseSize + 4);
        page.drawLine({ start: { x: mX, y: y + 4 }, end: { x: pw - mX, y: y + 4 }, thickness: 0.7, color: rgb(0.7, 0.72, 0.76) });
        y -= 4;
      } else if (ln.startsWith('### ')) {
        y -= 3; drawWrapped(ln.slice(4), fBold, baseSize + 1.5);
      } else if (/^\[ \]\s+/.test(ln)) {
        ensureSpace(baseSize * 1.5);
        page.drawRectangle({ x: mX + 4, y: y - 1, width: 9, height: 9, borderColor: rgb(0.1, 0.1, 0.12), borderWidth: 1 });
        drawWrapped(ln.slice(4), fReg, baseSize, 18);
      } else if (ln.startsWith('- ') || ln.startsWith('* ')) {
        drawWrapped('- ' + ln.slice(2), fReg, baseSize, 12);
      } else if (ln.startsWith('|')) {
        const cells = ln.split('|').slice(1, -1).map((c) => sanitizeWinAnsi(c.trim()));
        if (cells.every((c) => /^[-:]+$/.test(c))) continue;
        ensureSpace(baseSize + 12);
        const colW = (pw - mX * 2) / Math.max(1, cells.length);
        cells.forEach((c, ci) => {
          page.drawRectangle({ x: mX + ci * colW, y: y - 5, width: colW, height: baseSize + 9, borderColor: rgb(0.2, 0.2, 0.25), borderWidth: 0.7 });
          page.drawText(c.slice(0, 42), { x: mX + ci * colW + 4, y, size: baseSize - 1, font: fReg, color: rgb(0.1, 0.1, 0.12) });
        });
        y -= (baseSize + 9);
      } else if (!ln) {
        y -= baseSize * 0.75;
      } else {
        drawWrapped(ln, ln.startsWith('**') && ln.endsWith('**') ? fBold : fReg, baseSize);
      }
    }
    return await doc.save();
  }

  /* ---------------- WORKSPACE 4D: TEXT EXTRACT & SEARCH ---------------- */
  async function extractAllDeckText() {
    if (!state.pages.length) return [];
    showProgress('Extracting Text', 'Reading PDF text streams locally...', 10);
    const results = [];
    try {
      for (let i = 0; i < state.pages.length; i++) {
        const p = state.pages[i];
        const src = state.sources[p.sourceId];
        if (!src || !src.pdfJsDoc) continue;
        const pg = await src.pdfJsDoc.getPage(p.sourcePageIndex + 1);
        const tc = await pg.getTextContent();
        pg.cleanup?.();
        let lastY = null, text = '';
        for (const item of tc.items) {
          const curY = item.transform ? Math.round(item.transform[5]) : null;
          if (lastY !== null && curY !== null && Math.abs(curY - lastY) > 6) text += '\n';
          else if (text && !text.endsWith(' ') && !text.endsWith('\n') && item.str && !item.str.startsWith(' ')) text += ' ';
          text += item.str || '';
          if (item.hasEOL) text += '\n';
          lastY = curY;
        }
        results.push({ pageNum: i + 1, source: src.name, text: text.trim() });
        showProgress('Extracting Text', `Page ${i + 1} / ${state.pages.length}`, 10 + (i / state.pages.length) * 85);
      }
      state.extractedPages = results;
      $('extOutput').value = results.map((r) => `--- PAGE ${r.pageNum} (${r.source}) ---\n${r.text}`).join('\n\n');
      return results;
    } catch (err) {
      console.error(err);
      toast('Text extraction failed: ' + (err.message || err), 'error');
      return results;
    } finally {
      hideProgress();
    }
  }

  async function searchAcrossDeck() {
    const q = ($('extSearchInput').value || '').trim().toLowerCase();
    if (!q) { toast('Enter a word or phrase to search.', 'warn'); return; }
    if (!state.extractedPages.length) await extractAllDeckText();
    const box = $('extSearchResults');
    const hits = [];
    state.extractedPages.forEach((p) => {
      p.text.split('\n').forEach((ln) => {
        if (ln.toLowerCase().includes(q)) hits.push({ pageNum: p.pageNum, snippet: ln.slice(0, 120) });
      });
    });
    box.classList.remove('hidden');
    if (!hits.length) {
      box.innerHTML = `<span class="text-ink-muted">No matches found for "${escapeHtml(q)}".</span>`;
      return;
    }
    box.innerHTML = `<div class="font-bold mb-1 text-green-ink">${hits.length} match(es) found:</div>` +
      hits.slice(0, 60).map((h) => `
        <button type="button" class="text-left px-2 py-1 rounded border border-line-muted bg-card hover:bg-surface-muted cursor-pointer" data-jump-pg="${h.pageNum}">
          <span class="font-mono font-bold text-blue-ink">p.${h.pageNum}:</span> ${escapeHtml(h.snippet)}
        </button>`).join('');
  }

  /* ---------------- WORKSPACE 4E: VISUAL PAGE DIFF ---------------- */
  async function runVisualDiff(opts = {}) {
    if (!state.pages.length) { toast('Load PDF pages first.', 'warn'); return; }
    const aIdx = Math.max(0, Math.min(state.pages.length - 1, (parseInt($('diffPageA').value, 10) || 1) - 1));
    const bIdx = Math.max(0, Math.min(state.pages.length - 1, (parseInt($('diffPageB').value, 10) || 1) - 1));
    const pA = state.pages[aIdx];
    const pB = state.pages[bIdx];
    const keyA = `${pA.uid}:${pA.userRot || 0}`;
    const keyB = `${pB.uid}:${pB.userRot || 0}`;
    const mode = $('diffMode').value;
    const val = parseFloat($('diffSlider').value) / 100;
    const needsRender = diffCache.keyA !== keyA || diffCache.keyB !== keyB || !diffCache.cvA || !diffCache.cvB;
    if (needsRender && !opts.silent) showProgress('Comparing Pages', `Diffing p.${aIdx + 1} vs p.${bIdx + 1}...`, 35);
    try {
      let cvA = diffCache.cvA, cvB = diffCache.cvB;
      if (needsRender) {
        cvA = await renderDeckPageToCanvas(pA, 100, 'original', false);
        cvB = await renderDeckPageToCanvas(pB, 100, 'original', false);
        diffCache = { keyA, keyB, cvA, cvB };
      }
      const out = $('diffOutput');
      out.innerHTML = '';

      if (mode === 'side') {
        [cvA, cvB].forEach((c, i) => {
          const wrap = document.createElement('div');
          wrap.className = 'text-center';
          const copy = makeScratchCanvas(c.width, c.height);
          copy.getContext('2d').drawImage(c, 0, 0);
          copy.style.maxHeight = '460px';
          copy.style.width = 'auto';
          copy.className = 'border-2 border-line rounded bg-white';
          wrap.innerHTML = `<div class="ps-label-mini mb-1">Page ${i === 0 ? aIdx + 1 : bIdx + 1}</div>`;
          wrap.appendChild(copy);
          out.appendChild(wrap);
        });
        $('diffStat').textContent = 'Side-by-side';
        return;
      }

      const W = Math.max(cvA.width, cvB.width);
      const H = Math.max(cvA.height, cvB.height);
      const normCv = makeScratchCanvas(W, H);
      const tx = normCv.getContext('2d', { willReadFrequently: true });
      const norm = (c) => {
        tx.fillStyle = '#FFFFFF';
        tx.fillRect(0, 0, W, H);
        tx.drawImage(c, 0, 0);
        return new Uint8ClampedArray(tx.getImageData(0, 0, W, H).data);
      };
      const dA = norm(cvA), dB = norm(cvB);
      const resCv = makeScratchCanvas(W, H);
      const rctx = resCv.getContext('2d');
      const img = rctx.createImageData(W, H);
      const dd = img.data;
      let changed = 0;
      const thresh = 15 + (1 - val) * 60;
      for (let i = 0; i < dA.length; i += 4) {
        if (mode === 'overlay') {
          dd[i] = dA[i] * (1 - val) + dB[i] * val;
          dd[i + 1] = dA[i + 1] * (1 - val) + dB[i + 1] * val;
          dd[i + 2] = dA[i + 2] * (1 - val) + dB[i + 2] * val;
          dd[i + 3] = 255;
        } else {
          const delta = Math.abs(dA[i] - dB[i]) + Math.abs(dA[i + 1] - dB[i + 1]) + Math.abs(dA[i + 2] - dB[i + 2]);
          if (delta > thresh) {
            dd[i] = 239; dd[i + 1] = 68; dd[i + 2] = 68; dd[i + 3] = 255;
            changed++;
          } else {
            const lum = 0.299 * dA[i] + 0.587 * dA[i + 1] + 0.114 * dA[i + 2];
            const pale = Math.round(lum * 0.4 + 255 * 0.6);
            dd[i] = dd[i + 1] = dd[i + 2] = pale;
            dd[i + 3] = 255;
          }
        }
      }
      rctx.putImageData(img, 0, 0);
      resCv.style.maxHeight = '480px';
      resCv.style.width = 'auto';
      resCv.className = 'border-2 border-line rounded bg-white';
      out.appendChild(resCv);
      const pct = ((changed / (W * H)) * 100).toFixed(2);
      $('diffStat').textContent = mode === 'heatmap' ? `${pct}% pixels differ` : `Blend ${Math.round(val * 100)}%`;
    } catch (err) {
      console.error(err);
      toast('Visual diff failed: ' + (err.message || err), 'error');
    } finally {
      if (needsRender && !opts.silent) hideProgress();
    }
  }

  /* ---------------- WORKSPACE 5: DIAGNOSTICS ---------------- */
  async function runDiagnostics() {
    if (!state.pages.length) { toast('Load PDF pages first.', 'warn'); return; }
    await extractAllDeckText();
    const totalWords = state.extractedPages.reduce((acc, p) => acc + (p.text.match(/\b[A-Za-z]+\b/g) || []).length, 0);
    const totalSents = state.extractedPages.reduce((acc, p) => acc + Math.max(0, (p.text.match(/[.!?]+/g) || []).length), 0) || 1;
    const totalSyllables = state.extractedPages.reduce((acc, p) => {
      const words = p.text.toLowerCase().match(/\b[a-z]+\b/g) || [];
      return acc + words.reduce((s, w) => s + Math.max(1, (w.match(/[aeiouy]+/g) || []).length), 0);
    }, 0);
    const fkGrade = totalWords > 10 ? Math.max(1, 0.39 * (totalWords / totalSents) + 11.8 * (totalSyllables / totalWords) - 15.59) : 0;

    const formCount = state.sourceOrder.reduce((a, id) => a + (state.sources[id]?.formMeta?.length || 0), 0);
    const totalBytes = state.sourceOrder.reduce((a, id) => a + (state.sources[id]?.bytes?.byteLength || 0), 0);
    const versions = [...new Set(state.sourceOrder.map((id) => state.sources[id]?.pdfVersion || '1.4'))].join(', ');
    const sizeSet = new Set(state.pages.map((p) => { const e = getEffectiveDims(p); return `${Math.round(e.w / 5) * 5}x${Math.round(e.h / 5) * 5}`; }));
    const orients = new Set(state.pages.map((p) => { const e = getEffectiveDims(p); return e.w > e.h ? 'landscape' : 'portrait'; }));

    $('diagMetrics').innerHTML = [
      ['Pages', state.pages.length],
      ['PDF Ver.', versions],
      ['Total Size', formatBytes(totalBytes)],
      ['Words', totalWords.toLocaleString()],
      ['Est. FK Grade', fkGrade ? fkGrade.toFixed(1) : 'N/A'],
      ['Form Fields', formCount]
    ].map(([k, v]) => `<div class="ps-panel-muted p-2 text-center"><div class="ps-label-mini">${escapeHtml(k)}</div><div class="font-mono text-base font-bold">${escapeHtml(v)}</div></div>`).join('');

    const warns = [];
    if (sizeSet.size > 1) warns.push(`Mixed page dimensions detected (${sizeSet.size} sizes). Use Uniform A4/Letter in Organize.`);
    if (orients.size > 1) warns.push('Mixed Portrait & Landscape pages detected.');
    if (formCount > 0) warns.push(`Contains ${formCount} fillable AcroForm field(s). Edit inside Tab 2 -> Form Fields.`);
    const redacts = state.pages.reduce((a, p) => a + (p.annots || []).filter((x) => x.type === 'redact').length, 0);
    if (redacts > 0) warns.push(`${redacts} redaction box(es) queued — auto-burn enabled on export.`);
    if (!warns.length) warns.push('Deck looks clean! Uniform page sizing and orientation.');
    warns.push('Sizes: ' + Array.from(sizeSet).join(', ') + ' pt');
    $('diagWarnings').innerHTML = warns.map((w) => `<div>&bull; ${escapeHtml(w)}</div>`).join('');

    const outlines = [];
    state.sourceOrder.forEach((id) => {
      const s = state.sources[id];
      (s.outline || []).forEach((o) => outlines.push(`${s.name}: ${o.title || '(untitled)'}`));
    });
    $('diagOutline').innerHTML = outlines.length
      ? outlines.slice(0, 40).map((o) => `<div>&bull; ${escapeHtml(o)}</div>`).join('')
      : `<span class="text-ink-muted">No embedded bookmarks/outline found.</span>`;
  }

  /* ---------------- WORKSPACE 6: ELT WORKSHEET LAB (8 TEMPLATES) ---------------- */
  function updateEltOptionsUI() {
    const t = $('eltType').value;
    const opts = $('eltDynamicOpts');
    const showPassage = ['cloze', 'reading'].includes(t);
    $('eltPassageWrap').classList.toggle('hidden', !showPassage);
    $('eltInputLabel').textContent = t === 'reading'
      ? 'Questions (one per line)'
      : t === 'handwriting'
      ? 'Target Words / Phrases (one per line)'
      : 'Vocabulary List (word | clue)';

    if (t === 'wordsearch') {
      opts.innerHTML = `
        <div><span class="ps-label-mini">Grid Size</span><select id="wsGridSize" class="ps-select"><option value="10">10 x 10</option><option value="12" selected>12 x 12</option><option value="15">15 x 15</option></select></div>
        <div><span class="ps-label-mini">Directions</span><select id="wsDirs" class="ps-select"><option value="easy">Easy (H+V)</option><option value="med" selected>Med (H+V+Diag)</option><option value="hard">Hard (+Reverse)</option></select></div>`;
    } else if (t === 'cloze') {
      opts.innerHTML = `
        <div><span class="ps-label-mini">Blank Mode</span><select id="clzMode" class="ps-select"><option value="vocab">Use Vocab List</option><option value="nth">Every Nth Word</option><option value="articles">Articles / Prep</option></select></div>
        <div><span class="ps-label-mini">Every N</span><input id="clzN" type="number" min="3" max="15" value="6" class="ps-input font-mono" /></div>`;
    } else if (t === 'bingo') {
      opts.innerHTML = `
        <div><span class="ps-label-mini">Card Grid</span><select id="bngGrid" class="ps-select"><option value="3">3 x 3</option><option value="4" selected>4 x 4</option><option value="5">5 x 5</option></select></div>
        <div><span class="ps-label-mini">Unique Cards</span><input id="bngCount" type="number" min="1" max="30" value="6" class="ps-input font-mono" /></div>`;
    } else if (t === 'handwriting') {
      opts.innerHTML = `
        <div><span class="ps-label-mini">Trace Copies</span><input id="hwCopies" type="number" min="1" max="4" value="2" class="ps-input font-mono" /></div>
        <div><span class="ps-label-mini">Font Size</span><input id="hwSize" type="number" min="18" max="36" value="24" class="ps-input font-mono" /></div>`;
    } else {
      opts.innerHTML = '';
    }
    $$('select, input', opts).forEach((el) => { el.onchange = () => renderEltPreview(); });
  }

  function parseVocabLines() {
    return ($('eltVocabInput').value || '').split('\n')
      .map((l) => l.trim()).filter(Boolean)
      .map((l) => {
        const [w, ...rest] = l.split('|');
        return { word: w.trim(), clue: rest.join('|').trim() || 'Write the definition or example.' };
      });
  }

  function seededShuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function buildWordSearchData(words, size = 12, diff = 'med') {
    const grid = Array.from({ length: size }, () => Array(size).fill(''));
    const used = Array.from({ length: size }, () => Array(size).fill(false));
    const placed = [];
    const dirs = diff === 'easy' ? [[0, 1], [1, 0]]
      : diff === 'hard' ? [[0, 1], [1, 0], [1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1], [-1, 1]]
      : [[0, 1], [1, 0], [1, 1], [1, -1]];
    const cleanWords = [...new Set(
      words.map((w) => w.word.toUpperCase().replace(/[^A-Z]/g, ''))
        .filter((w) => w.length >= 2 && w.length <= size)
    )].sort((a, b) => b.length - a.length);
    for (const w of cleanWords) {
      let ok = false;
      for (let tries = 0; tries < 120 && !ok; tries++) {
        const [dr, dc] = dirs[Math.floor(Math.random() * dirs.length)];
        const r0 = Math.floor(Math.random() * size);
        const c0 = Math.floor(Math.random() * size);
        const rEnd = r0 + dr * (w.length - 1);
        const cEnd = c0 + dc * (w.length - 1);
        if (rEnd < 0 || rEnd >= size || cEnd < 0 || cEnd >= size) continue;
        let fit = true;
        for (let k = 0; k < w.length; k++) {
          const cell = grid[r0 + dr * k][c0 + dc * k];
          if (cell !== '' && cell !== w[k]) { fit = false; break; }
        }
        if (fit) {
          for (let k = 0; k < w.length; k++) {
            grid[r0 + dr * k][c0 + dc * k] = w[k];
            used[r0 + dr * k][c0 + dc * k] = true;
          }
          placed.push(w);
          ok = true;
        }
      }
    }
    const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!grid[r][c]) grid[r][c] = alpha[Math.floor(Math.random() * 26)];
      }
    }
    return { grid, used, placed };
  }

  function scrambleWord(w) {
    if (w.length <= 2) return w;
    const letters = w.split('');
    for (let tries = 0; tries < 10; tries++) {
      const s = seededShuffle(letters).join('');
      if (s.toLowerCase() !== w.toLowerCase()) return s;
    }
    return w.split('').reverse().join('');
  }

  function buildWorksheetPagesModel() {
    const type = $('eltType').value;
    const title = $('eltTitle').value || 'KlassKit Worksheet';
    const level = $('eltLevel').value || '';
    const instr = $('eltInstr').value || '';
    const showHeader = $('eltShowHeader').checked;
    const showKey = $('eltAnswerKey').checked;
    const showBank = $('eltWordBank').checked;
    const showFooter = $('eltFooter').checked;
    const bw = $('eltBwMode').checked;
    const vocab = parseVocabLines();
    const passage = $('eltPassageInput').value || DEFAULT_ELT_PASSAGE;
    const sheets = [];

    if (type === 'cloze') {
      const mode = $('clzMode')?.value || 'vocab';
      const nStep = Math.max(3, parseInt($('clzN')?.value || '6', 10));
      const answers = [];
      const vocabSet = new Set(vocab.map((v) => v.word.toLowerCase()));
      const funcSet = new Set(['a','an','the','in','on','at','to','for','of','with','by','from','before','after']);
      let idxCount = 0;
      const blankedText = passage.replace(/\b([A-Za-z]+)\b/g, (m) => {
        const lw = m.toLowerCase();
        idxCount++;
        let hit = false;
        if (mode === 'vocab') hit = vocabSet.has(lw);
        else if (mode === 'articles') hit = funcSet.has(lw);
        else hit = (idxCount % nStep === 0 && m.length > 2);
        if (hit) { answers.push(m); return `(${answers.length}) ____________`; }
        return m;
      });
      const bank = seededShuffle(answers.slice());
      sheets.push({
        kind: 'cloze',
        subtitle: 'Student Sheet',
        bodyHtml: (showBank && bank.length ? `<div class="border-2 border-[#18181B] rounded-lg p-3 mb-4" style="background:${bw ? '#f3f4f6' : '#eff6ff'};"><b>WORD BANK:</b> ${bank.map(escapeHtml).join(' &nbsp;&bull;&nbsp; ')}</div>` : '') +
          `<p class="text-[15px] leading-[2.3] whitespace-pre-wrap">${escapeHtml(blankedText)}</p>`,
        pdfLines: [...(showBank && bank.length ? ['WORD BANK: ' + bank.join('  |  '), ''] : []), blankedText]
      });
      if (showKey) {
        sheets.push({
          kind: 'key',
          subtitle: 'ANSWER KEY',
          bodyHtml: `<h4 class="font-bold text-base mb-2">Answers (${answers.length}):</h4><div class="grid grid-cols-2 gap-2 text-sm font-bold">${answers.map((a, i) => `<div>${i + 1}. ${escapeHtml(a)}</div>`).join('')}</div>`,
          pdfLines: ['ANSWER KEY', '', ...answers.map((a, i) => `${i + 1}. ${a}`)]
        });
      }
    } else if (type === 'wordsearch') {
      const gsz = parseInt($('wsGridSize')?.value || '12', 10);
      const dirs = $('wsDirs')?.value || 'med';
      const ws = buildWordSearchData(vocab, gsz, dirs);
      sheets.push({
        kind: 'wordsearch',
        subtitle: 'Word Search Puzzle',
        wsData: ws,
        isKey: false,
        bodyHtml: `<table class="ws-search-grid">${ws.grid.map((row) => `<tr>${row.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>
          <div class="mt-4 border-2 border-[#18181B] rounded-lg p-3"><b class="block mb-1">FIND THESE WORDS (${ws.placed.length}):</b><div class="grid grid-cols-3 gap-1.5 text-sm font-mono font-bold">${ws.placed.map((w) => `<div>&#9744; ${w}</div>`).join('')}</div></div>`
      });
      if (showKey) {
        sheets.push({
          kind: 'wordsearch',
          subtitle: 'ANSWER KEY',
          wsData: ws,
          isKey: true,
          bodyHtml: `<table class="ws-search-grid">${ws.grid.map((row, r) => `<tr>${row.map((c, col) => `<td class="${ws.used[r][col] ? 'hl' : ''}">${c}</td>`).join('')}</tr>`).join('')}</table>`
        });
      }
    } else if (type === 'scramble') {
      const rows = vocab.map((v) => ({ word: v.word, scram: scrambleWord(v.word.toUpperCase()), clue: v.clue }));
      sheets.push({
        kind: 'scramble',
        subtitle: 'Word Scramble',
        rows,
        isKey: false,
        bodyHtml: `<div class="flex flex-col gap-3">${rows.map((r, i) => `<div class="border-b border-gray-300 pb-2 text-sm flex flex-wrap justify-between gap-2"><div><b>${i + 1}.</b> <span class="font-mono font-bold tracking-widest">${escapeHtml(r.scram)}</span><div class="text-xs text-gray-600">${escapeHtml(r.clue)}</div></div><div class="font-mono">__________________</div></div>`).join('')}</div>`
      });
      if (showKey) {
        sheets.push({
          kind: 'key',
          subtitle: 'ANSWER KEY',
          pdfLines: rows.map((r, i) => `${i + 1}. ${r.scram}  ->  ${r.word}`),
          bodyHtml: rows.map((r, i) => `<div class="text-sm font-bold mb-1">${i + 1}. <span class="font-mono">${escapeHtml(r.scram)}</span> &rarr; ${escapeHtml(r.word)}</div>`).join('')
        });
      }
    } else if (type === 'matching') {
      const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const shuffledClues = seededShuffle(vocab.map((v, i) => ({ origIdx: i, clue: v.clue })));
      const keyMap = vocab.map((v, i) => {
        const pos = shuffledClues.findIndex((c) => c.origIdx === i);
        return `${i + 1}. ${v.word} -> ${letters[pos] || pos + 1}`;
      });
      sheets.push({
        kind: 'matching',
        subtitle: 'Vocabulary Matching',
        vocab,
        shuffledClues,
        bodyHtml: `<div class="grid grid-cols-2 gap-6 text-sm">
          <div class="flex flex-col gap-3">${vocab.map((v, i) => `<div class="border-2 border-[#18181B] rounded p-2 font-bold flex justify-between"><span>${i + 1}. ${escapeHtml(v.word)}</span><span>[___]</span></div>`).join('')}</div>
          <div class="flex flex-col gap-3">${shuffledClues.map((c, j) => `<div class="p-2 border-b border-gray-300"><b>${letters[j] || j + 1}.</b> ${escapeHtml(c.clue)}</div>`).join('')}</div>
        </div>`
      });
      if (showKey) {
        sheets.push({
          kind: 'key',
          subtitle: 'ANSWER KEY',
          pdfLines: keyMap,
          bodyHtml: `<div class="grid grid-cols-2 gap-2 text-sm font-bold">${keyMap.map((k) => `<div>${escapeHtml(k)}</div>`).join('')}</div>`
        });
      }
    } else if (type === 'flashcards') {
      for (let i = 0; i < vocab.length; i += 8) {
        const chunk = vocab.slice(i, i + 8);
        sheets.push({
          kind: 'flashcards',
          subtitle: `Cut-Out Flashcards (Front ${Math.floor(i / 8) + 1})`,
          cards: chunk.map((c) => c.word),
          bodyHtml: `<div class="grid grid-cols-2 gap-3">${chunk.map((c) => `<div class="border-2 border-dashed border-[#18181B] rounded-lg h-36 flex items-center justify-center text-2xl font-display font-bold">${escapeHtml(c.word)}</div>`).join('')}</div>`
        });
        sheets.push({
          kind: 'flashcards',
          subtitle: `Cut-Out Flashcards (Back ${Math.floor(i / 8) + 1})`,
          cards: chunk.map((c) => c.clue),
          bodyHtml: `<div class="grid grid-cols-2 gap-3">${chunk.map((c) => `<div class="border-2 border-dashed border-[#18181B] rounded-lg h-36 flex items-center justify-center text-center p-3 text-sm font-bold">${escapeHtml(c.clue)}</div>`).join('')}</div>`
        });
      }
    } else if (type === 'reading') {
      const qs = ($('eltVocabInput').value || '').split('\n').map((s) => s.trim()).filter(Boolean);
      sheets.push({
        kind: 'reading',
        subtitle: 'Reading Comprehension',
        passage,
        qs,
        bodyHtml: `<div class="border-2 border-[#18181B] rounded-lg p-4 mb-5 leading-relaxed text-[14px]">${escapeHtml(passage)}</div>
          <h4 class="font-bold mb-2">Comprehension Questions</h4>` +
          qs.map((q, i) => `<div class="mb-4"><div class="font-bold text-sm mb-2">${i + 1}. ${escapeHtml(q.split('|')[0])}</div><div class="border-b border-gray-500 h-6"></div><div class="border-b border-gray-500 h-6"></div></div>`).join('')
      });
    } else if (type === 'bingo') {
      const g = parseInt($('bngGrid')?.value || '4', 10);
      const count = Math.max(1, Math.min(30, parseInt($('bngCount')?.value || '6', 10)));
      const pool = vocab.map((v) => v.word);
      while (pool.length < g * g) pool.push(`Word ${pool.length + 1}`);
      for (let c = 0; c < count; c++) {
        const pick = seededShuffle(pool).slice(0, g * g);
        if (g % 2 === 1) pick[Math.floor((g * g) / 2)] = 'FREE';
        sheets.push({
          kind: 'bingo',
          subtitle: `Bingo Card #${c + 1}`,
          gridSize: g,
          cells: pick,
          bodyHtml: `<table class="w-full border-collapse mt-4">${Array.from({ length: g }, (_, r) => `<tr>${Array.from({ length: g }, (_, col) => {
            const txt = pick[r * g + col];
            return `<td class="border-2 border-[#18181B] text-center font-display font-bold p-4 ${txt === 'FREE' ? 'bg-gray-200' : ''}" style="height:${Math.round(420 / g)}px; width:${Math.round(100 / g)}%; font-size:${g === 5 ? 12 : 15}px;">${escapeHtml(txt)}</td>`;
          }).join('')}</tr>`).join('')}</table>`
        });
      }
    } else if (type === 'handwriting') {
      const words = vocab.map((v) => v.word);
      const copies = Math.max(1, Math.min(4, parseInt($('hwCopies')?.value || '2', 10)));
      const fontSize = Math.max(18, Math.min(36, parseInt($('hwSize')?.value || '24', 10)));
      sheets.push({
        kind: 'handwriting',
        subtitle: 'Tracing & Spelling',
        words,
        copies,
        fontSize,
        bodyHtml: words.slice(0, 7).map((w) => `
          <div class="mb-5">
            <div class="border-t-2 border-b-2 relative flex items-center gap-6 px-3" style="height:${Math.round(fontSize * 2)}px; border-color:${bw ? '#18181B' : '#60a5fa'};">
              <div class="absolute inset-x-0 top-1/2 border-t border-dashed pointer-events-none" style="border-color:${bw ? '#6b7280' : '#f87171'};"></div>
              ${Array.from({ length: copies }, (_, i) => `<span class="font-display font-bold relative z-10" style="font-size:${fontSize}px; color:${i === 0 ? '#18181B' : '#CBD5E1'};">${escapeHtml(w)}</span>`).join('')}
            </div>
          </div>`).join('')
      });
    }
    return { type, title, level, instr, showHeader, showFooter, bw, sheets };
  }

  function renderEltPreview() {
    currentWorksheetData = buildWorksheetPagesModel();
    const { title, level, instr, showHeader, showFooter, sheets } = currentWorksheetData;
    $('eltPreviewContainer').innerHTML = sheets.map((sh) => `
      <div class="ws-sheet">
        <div>
          ${showHeader ? `<div class="ws-header-bar"><span>Name: ___________________</span><span>Class: _________</span><span>Date: _________</span><span>Score: ____/____</span></div>` : ''}
          <div class="flex items-start justify-between gap-2 mb-1">
            <h2 class="text-2xl font-display font-bold leading-tight">${escapeHtml(title)}</h2>
            <span class="text-xs font-mono font-bold border-2 border-[#18181B] px-2 py-0.5 rounded">${escapeHtml(level || sh.subtitle)}</span>
          </div>
          <p class="text-xs italic text-gray-600 mb-4">${escapeHtml(sh.subtitle)}${instr ? ' — ' + escapeHtml(instr) : ''}</p>
          ${sh.bodyHtml}
        </div>
        ${showFooter ? `<div class="ws-footer-bar"><span>Made with KlassKit</span><span>${escapeHtml(title)} • ${escapeHtml(sh.subtitle)}</span></div>` : ''}
      </div>`).join('');
  }

  async function buildWorksheetPdfBytes() {
    if (!hasFullPDFLib()) { toast('pdf-lib unavailable offline.', 'error'); return null; }
    const data = currentWorksheetData || buildWorksheetPagesModel();
    const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
    const doc = await PDFDocument.create();
    const fBold = await doc.embedFont(StandardFonts.HelveticaBold);
    const fReg = await doc.embedFont(StandardFonts.Helvetica);
    const fMono = await doc.embedFont(StandardFonts.CourierBold);
    const fIt = await doc.embedFont(StandardFonts.HelveticaOblique);
    const [pw, ph] = PAGE_SIZES.A4;
    const ink = rgb(0.09, 0.09, 0.11);
    const gray = rgb(0.42, 0.44, 0.48);
    const mX = 40;

    for (const sh of data.sheets) {
      const p = doc.addPage([pw, ph]);
      let y = ph - 38;
      if (data.showHeader) {
        p.drawText('Name: _______________________   Class: ________   Date: ________   Score: ___/___', { x: mX, y, size: 9, font: fBold, color: ink });
        y -= 8;
        p.drawLine({ start: { x: mX, y }, end: { x: pw - mX, y }, thickness: 1.6, color: ink });
        y -= 24;
      }
      p.drawText(sanitizeWinAnsi(data.title), { x: mX, y, size: 19, font: fBold, color: ink, maxWidth: pw - mX * 2 - 80 });
      if (data.level) p.drawText(sanitizeWinAnsi(data.level), { x: pw - mX - fMono.widthOfTextAtSize(sanitizeWinAnsi(data.level), 9) - 10, y: y + 4, size: 9, font: fMono, color: ink });
      y -= 18;
      const instrTxt = sanitizeWinAnsi(`${sh.subtitle}${data.instr ? ' - ' + data.instr : ''}`);
      const instrEstLines = Math.max(1, Math.ceil(fIt.widthOfTextAtSize(instrTxt, 9.5) / Math.max(120, pw - mX * 2)));
      p.drawText(instrTxt, { x: mX, y, size: 9.5, font: fIt, color: gray, maxWidth: pw - mX * 2, lineHeight: 12 });
      y -= (instrEstLines * 12 + 12);

      if (sh.kind === 'wordsearch') {
        const ws = sh.wsData;
        const gsz = ws.grid.length;
        const cell = Math.min(32, (pw - mX * 2) / gsz);
        const sx = (pw - cell * gsz) / 2;
        for (let r = 0; r < gsz; r++) {
          for (let c = 0; c < gsz; c++) {
            const bx = sx + c * cell, by = y - (r + 1) * cell;
            if (sh.isKey && ws.used[r][c]) p.drawRectangle({ x: bx, y: by, width: cell, height: cell, color: rgb(0.99, 0.9, 0.54) });
            p.drawRectangle({ x: bx, y: by, width: cell, height: cell, borderColor: ink, borderWidth: 0.9 });
            p.drawText(ws.grid[r][c], { x: bx + cell * 0.32, y: by + cell * 0.3, size: Math.max(9, cell * 0.45), font: fMono, color: ink });
          }
        }
        y -= gsz * cell + 24;
        if (!sh.isKey) {
          p.drawText(`FIND THESE WORDS (${ws.placed.length}):`, { x: mX, y, size: 10.5, font: fBold, color: ink });
          y -= 16;
          const colW = (pw - mX * 2) / 3;
          ws.placed.forEach((w, idx) => {
            p.drawText(`[ ] ${w}`, { x: mX + (idx % 3) * colW, y: y - Math.floor(idx / 3) * 16, size: 10, font: fMono, color: ink });
          });
        }
      } else if (sh.kind === 'scramble') {
        sh.rows.forEach((r, i) => {
          if (y < 70) return;
          p.drawText(sanitizeWinAnsi(`${i + 1}.  ${r.scram}`), { x: mX, y, size: 12, font: fMono, color: ink });
          p.drawText('______________________', { x: pw - mX - 155, y, size: 11, font: fReg, color: ink });
          y -= 14;
          p.drawText(sanitizeWinAnsi(r.clue), { x: mX + 18, y, size: 9, font: fIt, color: gray, maxWidth: 320 });
          y -= 26;
        });
      } else if (sh.kind === 'matching') {
        const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const topY = y;
        sh.vocab.forEach((v, i) => {
          const ry = topY - i * 44;
          p.drawRectangle({ x: mX, y: ry - 10, width: 225, height: 28, borderColor: ink, borderWidth: 1.2 });
          p.drawText(sanitizeWinAnsi(`${i + 1}. ${v.word}`), { x: mX + 8, y: ry, size: 11, font: fBold, color: ink });
          p.drawText('[___]', { x: mX + 184, y: ry, size: 10, font: fMono, color: ink });
        });
        sh.shuffledClues.forEach((c, j) => {
          const ry = topY - j * 44;
          p.drawText(sanitizeWinAnsi(`${letters[j] || j + 1}. ${c.clue}`), { x: mX + 245, y: ry + 2, size: 9.5, font: fReg, color: ink, maxWidth: pw - mX * 2 - 245, lineHeight: 12 });
        });
      } else if (sh.kind === 'flashcards') {
        const cw = (pw - mX * 2 - 16) / 2, ch = (y - 62 - 36) / 4;
        sh.cards.forEach((txt, idx) => {
          const r = Math.floor(idx / 2), c = idx % 2;
          const bx = mX + c * (cw + 16), by = y - (r + 1) * ch - r * 12;
          p.drawRectangle({ x: bx, y: by, width: cw, height: ch, borderColor: ink, borderWidth: 1.3, borderDashArray: [6, 4] });
          const clean = sanitizeWinAnsi(txt);
          const sz = clean.length > 22 ? 10 : 18;
          p.drawText(clean, { x: bx + 14, y: by + ch / 2 - sz / 3, size: sz, font: fBold, color: ink, maxWidth: cw - 28, lineHeight: sz * 1.3 });
        });
      } else if (sh.kind === 'reading') {
        const lines = sanitizeWinAnsi(sh.passage).match(/.{1,82}(\s|$)/g) || [sanitizeWinAnsi(sh.passage)];
        const boxH = lines.length * 16 + 24;
        p.drawRectangle({ x: mX, y: y - boxH + 10, width: pw - mX * 2, height: boxH, borderColor: ink, borderWidth: 1.3 });
        lines.forEach((ln, i) => p.drawText(ln.trim(), { x: mX + 12, y: y - 10 - i * 16, size: 11, font: fReg, color: ink }));
        y -= boxH + 22;
        p.drawText('COMPREHENSION QUESTIONS', { x: mX, y, size: 11, font: fBold, color: ink }); y -= 20;
        sh.qs.forEach((q, i) => {
          if (y < 90) return;
          p.drawText(sanitizeWinAnsi(`${i + 1}. ${q.split('|')[0]}`), { x: mX, y, size: 11, font: fBold, color: ink, maxWidth: pw - mX * 2 });
          y -= 26;
          p.drawLine({ start: { x: mX, y }, end: { x: pw - mX, y }, thickness: 0.7, color: gray }); y -= 22;
          p.drawLine({ start: { x: mX, y }, end: { x: pw - mX, y }, thickness: 0.7, color: gray }); y -= 22;
        });
      } else if (sh.kind === 'bingo') {
        const g = sh.gridSize;
        const side = Math.min(pw - mX * 2, y - 90);
        const cell = side / g;
        const sx = (pw - side) / 2;
        for (let r = 0; r < g; r++) {
          for (let c = 0; c < g; c++) {
            const txt = sanitizeWinAnsi(sh.cells[r * g + c]);
            const bx = sx + c * cell, by = y - (r + 1) * cell;
            if (txt === 'FREE') p.drawRectangle({ x: bx, y: by, width: cell, height: cell, color: rgb(0.88, 0.89, 0.92) });
            p.drawRectangle({ x: bx, y: by, width: cell, height: cell, borderColor: ink, borderWidth: 1.5 });
            const fs = g === 5 ? 9.5 : 12;
            const tw = Math.min(cell - 10, fBold.widthOfTextAtSize(txt, fs));
            p.drawText(txt, { x: bx + (cell - tw) / 2, y: by + cell / 2 - fs / 3, size: fs, font: fBold, color: ink, maxWidth: cell - 10 });
          }
        }
      } else if (sh.kind === 'handwriting') {
        const hwFs = Math.max(16, Math.min(34, sh.fontSize || 22));
        const guideCol = data.bw ? rgb(0.1, 0.1, 0.12) : rgb(0.3, 0.55, 0.85);
        const midCol = data.bw ? rgb(0.45, 0.45, 0.48) : rgb(0.85, 0.4, 0.4);
        sh.words.slice(0, 8).forEach((w) => {
          if (y < 80) return;
          const lineH = Math.max(36, Math.round(hwFs * 1.6));
          p.drawLine({ start: { x: mX, y }, end: { x: pw - mX, y }, thickness: 1, color: guideCol });
          p.drawLine({ start: { x: mX, y: y - lineH / 2 }, end: { x: pw - mX, y: y - lineH / 2 }, thickness: 0.8, color: midCol, dashArray: [4, 4] });
          p.drawLine({ start: { x: mX, y: y - lineH }, end: { x: pw - mX, y: y - lineH }, thickness: 1.2, color: guideCol });
          const clean = sanitizeWinAnsi(w);
          const step = Math.min(180, (pw - mX * 2) / Math.max(1, sh.copies));
          for (let k = 0; k < sh.copies; k++) {
            p.drawText(clean, { x: mX + 10 + k * step, y: y - lineH + Math.max(5, (lineH - hwFs) / 2), size: hwFs, font: fBold, color: k === 0 ? ink : rgb(0.78, 0.8, 0.84) });
          }
          y -= (lineH + 28);
        });
      } else {
        let curPage = p;
        const drawSheetFooter = (targetPage) => {
          if (!data.showFooter) return;
          targetPage.drawLine({ start: { x: mX, y: 34 }, end: { x: pw - mX, y: 34 }, thickness: 0.7, color: gray });
          targetPage.drawText('Made with KlassKit', { x: mX, y: 21, size: 8.5, font: fBold, color: gray });
          const footRight = sanitizeWinAnsi(`${data.title} - ${sh.subtitle}`).slice(0, 68);
          const frw = fReg.widthOfTextAtSize(footRight, 8);
          targetPage.drawText(footRight, { x: pw - mX - frw, y: 21, size: 8, font: fReg, color: gray });
        };
        (sh.pdfLines || []).forEach((block) => {
          const words = sanitizeWinAnsi(block).split(/\s+/);
          let line = '';
          const flushLine = (txt) => {
            if (y < 60) {
              drawSheetFooter(curPage);
              curPage = doc.addPage([pw, ph]);
              y = ph - 48;
            }
            curPage.drawText(txt, { x: mX, y, size: 12.5, font: fReg, color: ink });
            y -= 22;
          };
          for (const w of words) {
            const test = line ? `${line} ${w}` : w;
            if (fReg.widthOfTextAtSize(test, 12.5) > pw - mX * 2 && line) {
              flushLine(line);
              line = w;
            } else line = test;
          }
          if (line) flushLine(line);
          y -= 6;
        });
        if (curPage !== p && data.showFooter) drawSheetFooter(curPage);
      }

      if (data.showFooter) {
        p.drawLine({ start: { x: mX, y: 34 }, end: { x: pw - mX, y: 34 }, thickness: 0.7, color: gray });
        p.drawText('Made with KlassKit', { x: mX, y: 21, size: 8.5, font: fBold, color: gray });
        const footRight = sanitizeWinAnsi(`${data.title} - ${sh.subtitle}`).slice(0, 68);
        const frw = fReg.widthOfTextAtSize(footRight, 8);
        p.drawText(footRight, { x: pw - mX - frw, y: 21, size: 8, font: fReg, color: gray });
      }
    }
    return await doc.save();
  }

  function mineWordsArray(pages) {
    const counts = Object.create(null);
    for (const p of pages) {
      const matches = p.text.toLowerCase().match(/\b[a-z]{4,18}\b/g) || [];
      for (const w of matches) {
        if (!STOPWORDS.has(w)) counts[w] = (counts[w] || 0) + 1;
      }
    }
    return Object.entries(counts)
      .sort((a, b) => (b[1] - a[1]) || (b[0].length - a[0].length))
      .slice(0, 35)
      .map(([word, freq]) => ({
        word,
        freq,
        band: word.length >= 9 ? 'B1–B2 est.' : word.length >= 6 ? 'A2–B1 est.' : 'A1–A2 est.'
      }));
  }

  async function mineVocabFromDeck() {
    if (!state.pages.length) { toast('Load a PDF first to mine vocabulary.', 'warn'); return; }
    await extractAllDeckText();
    const sorted = mineWordsArray(state.extractedPages);
    state.minedVocab = sorted;
    $('minedVocabBox').classList.remove('hidden');
    $('minedVocabList').innerHTML = sorted.map((m, i) => `
      <label class="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded bg-card border border-line-muted">
        <span class="flex items-center gap-1.5"><input type="checkbox" class="accent-[var(--color-green)]" data-mv-idx="${i}" ${i < 10 ? 'checked' : ''} /> ${escapeHtml(m.word)}</span>
        <span class="font-mono text-[10px] text-ink-muted">${m.freq}x • ${m.band}</span>
      </label>`).join('');
    toast(`Mined ${sorted.length} target words from deck!`, 'success');
  }

  /* ---------------- WORKSPACE 7: MASTER EXPORT PIPELINE ---------------- */
  function rotateAroundBoxCenter(bx, by, bw, bh, rotDeg, lx = 0, ly = 0) {
    const rad = (rotDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const cx = bx + bw / 2;
    const cy = by + bh / 2;
    const dx = lx - bw / 2;
    const dy = ly - bh / 2;
    return {
      x: cx + dx * cos - dy * sin,
      y: cy + dx * sin + dy * cos
    };
  }

  async function drawVectorAnnotsOnPdfPage(outDoc, outPage, effW, effH, annots, fontCache, ox = 0, oy = 0) {
    const { StandardFonts, rgb, degrees } = window.PDFLib;
    const getFont = async (name) => {
      const key = StandardFonts[name] ? name : 'Helvetica';
      if (!fontCache[key]) fontCache[key] = await outDoc.embedFont(StandardFonts[key]);
      return fontCache[key];
    };
    for (const a of (annots || [])) {
      if (a.type === 'pen' || a.type === 'highlight') {
        if (!a.pts || a.pts.length < 2) continue;
        const col = pdfRgb(a.color);
        const thick = Math.max(1.5, (a.size || 4) * (effW / 600));
        const op = a.type === 'highlight' ? Math.min(0.4, a.opacity || 0.35) : (a.opacity ?? 1);
        for (let i = 1; i < a.pts.length; i++) {
          outPage.drawLine({
            start: { x: ox + a.pts[i - 1][0] * effW, y: oy + (1 - a.pts[i - 1][1]) * effH },
            end: { x: ox + a.pts[i][0] * effW, y: oy + (1 - a.pts[i][1]) * effH },
            thickness: thick,
            color: col,
            opacity: op
          });
        }
      } else if (a.type === 'whiteout' || a.type === 'redact') {
        const bx = ox + a.x * effW, by = oy + (1 - a.y - a.h) * effH, bw = a.w * effW, bh = a.h * effH;
        const rot = -(a.rot || 0);
        const pt = rot ? rotateAroundBoxCenter(bx, by, bw, bh, rot) : { x: bx, y: by };
        outPage.drawRectangle({
          x: pt.x,
          y: pt.y,
          width: bw,
          height: bh,
          color: a.type === 'redact' ? rgb(0, 0, 0) : pdfRgb(a.fill || '#FFFFFF'),
          opacity: 1,
          rotate: rot ? degrees(rot) : undefined
        });
      } else if (a.type === 'rect') {
        const bx = ox + a.x * effW, by = oy + (1 - a.y - a.h) * effH, bw = a.w * effW, bh = a.h * effH;
        const rot = -(a.rot || 0);
        const pt = rot ? rotateAroundBoxCenter(bx, by, bw, bh, rot) : { x: bx, y: by };
        outPage.drawRectangle({
          x: pt.x,
          y: pt.y,
          width: bw,
          height: bh,
          borderColor: pdfRgb(a.color),
          borderWidth: Math.max(1, (a.size || 3) * (effW / 600)),
          borderDashArray: a.dash ? [6, 4] : undefined,
          color: a.useFill ? pdfRgb(a.fill) : undefined,
          opacity: a.opacity ?? 1,
          borderOpacity: a.opacity ?? 1,
          rotate: rot ? degrees(rot) : undefined
        });
      } else if (a.type === 'ellipse') {
        outPage.drawEllipse({
          x: ox + (a.x + a.w / 2) * effW,
          y: oy + (1 - a.y - a.h / 2) * effH,
          xScale: (a.w * effW) / 2,
          yScale: (a.h * effH) / 2,
          borderColor: pdfRgb(a.color),
          borderWidth: Math.max(1, (a.size || 3) * (effW / 600)),
          borderDashArray: a.dash ? [6, 4] : undefined,
          color: a.useFill ? pdfRgb(a.fill) : undefined,
          opacity: a.opacity ?? 1,
          borderOpacity: a.opacity ?? 1
        });
      } else if (a.type === 'line' || a.type === 'arrow') {
        const x1 = ox + a.x1 * effW, y1 = oy + (1 - a.y1) * effH;
        const x2 = ox + a.x2 * effW, y2 = oy + (1 - a.y2) * effH;
        const th = Math.max(1.2, (a.size || 3) * (effW / 600));
        outPage.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: th, color: pdfRgb(a.color), opacity: a.opacity ?? 1, dashArray: a.dash ? [6, 4] : undefined });
        if (a.type === 'arrow') {
          const ang = Math.atan2(y2 - y1, x2 - x1);
          const hl = Math.max(8, th * 4);
          outPage.drawLine({ start: { x: x2, y: y2 }, end: { x: x2 - hl * Math.cos(ang - 0.45), y: y2 - hl * Math.sin(ang - 0.45) }, thickness: th, color: pdfRgb(a.color) });
          outPage.drawLine({ start: { x: x2, y: y2 }, end: { x: x2 - hl * Math.cos(ang + 0.45), y: y2 - hl * Math.sin(ang + 0.45) }, thickness: th, color: pdfRgb(a.color) });
        }
      } else if (a.type === 'signature' || a.type === 'image') {
        const norm = await normalizeEmbeddableImage(a.dataUrl);
        const bytes = dataUrlToBytes(norm.dataUrl);
        const emb = norm.mime === 'image/png' ? await outDoc.embedPng(bytes) : await outDoc.embedJpg(bytes);
        const bx = ox + a.x * effW, by = oy + (1 - a.y - a.h) * effH, bw = a.w * effW, bh = a.h * effH;
        const rot = -(a.rot || 0);
        const pt = rot ? rotateAroundBoxCenter(bx, by, bw, bh, rot) : { x: bx, y: by };
        outPage.drawImage(emb, {
          x: pt.x,
          y: pt.y,
          width: bw,
          height: bh,
          opacity: a.opacity ?? 1,
          rotate: rot ? degrees(rot) : undefined
        });
      } else if (a.type === 'stamp') {
        const bx = ox + a.x * effW, by = oy + (1 - a.y - a.h) * effH, bw = a.w * effW, bh = a.h * effH;
        const font = await getFont('HelveticaBold');
        const col = pdfRgb(a.color || '#DC2626');
        const txt = sanitizeWinAnsi(a.text || 'STAMP').toUpperCase();
        const sz = Math.max(8, Math.min(28, bh * 0.42));
        const tw = font.widthOfTextAtSize(txt, sz);
        const rot = -(a.rot || 0);
        const rectPt = rot ? rotateAroundBoxCenter(bx, by, bw, bh, rot) : { x: bx, y: by };
        const txtPt = rotateAroundBoxCenter(bx, by, bw, bh, rot, Math.max(4, (bw - tw) / 2), bh / 2 - sz / 3);
        outPage.drawRectangle({ x: rectPt.x, y: rectPt.y, width: bw, height: bh, borderColor: col, borderWidth: 2.5, opacity: 0.14, borderOpacity: a.opacity ?? 0.9, rotate: rot ? degrees(rot) : undefined });
        outPage.drawText(txt, { x: txtPt.x, y: txtPt.y, size: sz, font, color: col, opacity: a.opacity ?? 0.9, rotate: rot ? degrees(rot) : undefined });
      } else if (a.type === 'text' || a.type === 'note') {
        const bx = ox + a.x * effW, by = oy + (1 - a.y - a.h) * effH, bw = a.w * effW, bh = a.h * effH;
        const rot = -(a.rot || 0);
        const rectPt = rot ? rotateAroundBoxCenter(bx, by, bw, bh, rot) : { x: bx, y: by };
        if (a.type === 'note') {
          outPage.drawRectangle({ x: rectPt.x, y: rectPt.y, width: bw, height: bh, color: pdfRgb(a.fill || '#FEF08A'), borderColor: pdfRgb(a.color || '#CA8A04'), borderWidth: 1.5, opacity: a.opacity ?? 1, rotate: rot ? degrees(rot) : undefined });
        } else if (a.useFill && a.fill) {
          outPage.drawRectangle({ x: rectPt.x, y: rectPt.y, width: bw, height: bh, color: pdfRgb(a.fill), opacity: a.opacity ?? 1, rotate: rot ? degrees(rot) : undefined });
        }
        const font = await getFont(a.type === 'note' ? 'HelveticaBold' : (a.font || 'Helvetica'));
        const sz = Math.max(7, a.type === 'note' ? 10 : (a.size || 13));
        const lh = sz * 1.25;
        const maxW = Math.max(20, bw - 8);
        const wrappedLines = [];
        sanitizeWinAnsi(a.text || '').split('\n').forEach((para) => {
          const words = para.split(/\s+/);
          let cur = '';
          for (const w of words) {
            const test = cur ? `${cur} ${w}` : w;
            if (cur && font.widthOfTextAtSize(test, sz) > maxW) {
              wrappedLines.push(cur);
              cur = w;
            } else {
              cur = test;
            }
          }
          wrappedLines.push(cur);
        });
        wrappedLines.forEach((ln, idx) => {
          const pt = rotateAroundBoxCenter(bx, by, bw, bh, rot, 4, bh - sz - 3 - idx * lh);
          outPage.drawText(ln, {
            x: pt.x,
            y: pt.y,
            size: sz,
            font,
            color: a.type === 'note' ? rgb(0.09, 0.09, 0.11) : pdfRgb(a.color || '#18181B'),
            opacity: a.opacity ?? 1,
            rotate: rot ? degrees(rot) : undefined
          });
        });
      }
    }
  }

  async function prepareSourceBytesWithForms(srcId, flattenForms) {
    const src = state.sources[srcId];
    const vals = state.formValues[srcId];
    const hasEdits = vals && Object.keys(vals).length > 0;
    if (!hasEdits && !flattenForms) return src.bytes.slice();
    try {
      const doc = await window.PDFLib.PDFDocument.load(src.bytes.slice(), { ignoreEncryption: true });
      const form = doc.getForm();
      if (hasEdits) {
        for (const [name, val] of Object.entries(vals)) {
          try {
            const f = form.getField(name);
            if (f instanceof window.PDFLib.PDFCheckBox) { val ? f.check() : f.uncheck(); }
            else if (f instanceof window.PDFLib.PDFDropdown) { f.select(String(val)); }
            else if (f instanceof window.PDFLib.PDFRadioGroup) { f.select(String(val)); }
            else if (f instanceof window.PDFLib.PDFTextField) { f.setText(sanitizeWinAnsi(String(val))); }
          } catch (_) {}
        }
      }
      if (flattenForms) form.flatten();
      return await doc.save();
    } catch (_) {
      return src.bytes.slice();
    }
  }

  async function buildMasterPdf(overrides = {}) {
    if (!state.pages.length) { toast('No pages in workspace.', 'warn'); return null; }
    if (!hasFullPDFLib()) { toast('pdf-lib unavailable offline.', 'error'); return null; }

    const { PDFDocument, StandardFonts, rgb, degrees } = window.PDFLib;
    const cfg = getLayoutConfig();
    const useGeom = overrides.useGeom ?? $('expUseGeom').checked;
    const useAnnots = overrides.useAnnots ?? $('expUseAnnots').checked;
    const useHF = overrides.useHF ?? $('expUseHF').checked;
    const usePgNum = overrides.usePgNum ?? $('expUsePgNum').checked;
    const useWm = overrides.useWm ?? $('expUseWm').checked;
    const useImp = overrides.useImp ?? $('expUseImp').checked;
    const useFilter = overrides.useFilter ?? $('expUseFilter').checked;
    const useRedact = overrides.useRedact ?? $('expUseRedact').checked;
    const useSec = overrides.useSec ?? $('expUseSec').checked;

    const forceRaster = overrides.forceRaster ?? ($('compMethod').value === 'raster');
    const rasterDpi = overrides.rasterDpi || parseFloat($('compDpi').value) || 150;
    const rasterQ = (overrides.rasterQ ?? parseFloat($('compQuality').value) ?? 78) / 100;
    const forceGray = overrides.forceGray ?? $('compGray').checked;

    const normSize = useGeom ? $('normSize').value : 'keep';
    const noteSide = useGeom ? $('normNoteSide').value : 'none';
    const cropPt = useGeom ? (parseFloat($('cropMarginPt').value) || 0) : 0;
    const addPt = useGeom ? (parseFloat($('addMarginPt').value) || 0) : 0;
    const mirrorGutter = useGeom ? $('mirrorGutter').checked : false;
    const filterMode = forceGray ? 'grayscale' : (useFilter ? cfg.colorFilter : 'original');
    const rasterLock = useSec && $('secRasterLock').checked;
    const burnRedacts = useRedact && $('secBurnRedactions').checked;
    const flattenForms = useSec && $('secFlattenForms').checked;

    logExport(`Starting pipeline for ${state.pages.length} page(s)...`);
    showProgress('Building PDF', 'Preparing sources...', 8);

    const srcDocCache = {};
    const activeSourceIds = new Set(state.pages.map((p) => p.sourceId));
    for (const sid of state.sourceOrder) {
      if (!activeSourceIds.has(sid)) continue;
      const bytes = await prepareSourceBytesWithForms(sid, flattenForms);
      srcDocCache[sid] = await PDFDocument.load(bytes.slice(), { ignoreEncryption: true });
    }

    const stage1 = await PDFDocument.create();
    const fontCache = {};

    for (let i = 0; i < state.pages.length; i++) {
      const p = state.pages[i];
      const eff = getEffectiveDims(p);
      const hasRedactBox = (p.annots || []).some((a) => a.type === 'redact');
      const needRaster = forceRaster || rasterLock || (filterMode !== 'original') || (hasRedactBox && burnRedacts);

      let baseW = eff.w, baseH = eff.h;
      if (normSize !== 'keep' && PAGE_SIZES[normSize]) {
        const ns = PAGE_SIZES[normSize];
        const isLand = eff.w > eff.h;
        baseW = isLand ? Math.max(ns[0], ns[1]) : Math.min(ns[0], ns[1]);
        baseH = isLand ? Math.min(ns[0], ns[1]) : Math.max(ns[0], ns[1]);
      }
      const extraRight = noteSide === 'right' ? 140 : 0;
      const extraBottom = noteSide === 'bottom' ? 120 : 0;
      const extraAll = noteSide === 'all' ? 36 : 0;
      const outW = baseW + extraRight + extraAll * 2 + addPt * (mirrorGutter ? 1 : 0);
      const outH = baseH + extraBottom + extraAll * 2;
      const outPage = stage1.addPage([outW, outH]);
      const gxLeft = mirrorGutter ? (i % 2 === 0 ? addPt : 0) : addPt;
      const gxRight = mirrorGutter ? (i % 2 === 1 ? addPt : 0) : addPt;
      const targetX = extraAll + gxLeft;
      const targetY = extraAll + extraBottom + (noteSide === 'all' ? 0 : addPt * (mirrorGutter ? 0 : 1));
      const targetW = Math.max(40, outW - extraRight - extraAll * 2 - gxLeft - gxRight);
      const targetH = Math.max(40, outH - extraBottom - extraAll * 2 - (mirrorGutter ? 0 : addPt * 2));

      if (needRaster) {
        const dpiUse = forceRaster ? rasterDpi : Math.max(140, rasterDpi);
        const cv = await renderDeckPageToCanvas(p, dpiUse, filterMode, useAnnots, burnRedacts);
        let jpg;
        if (cropPt > 0) {
          const cp = Math.round(cropPt * (dpiUse / 72));
          const sw = Math.max(10, cv.width - cp * 2), sh = Math.max(10, cv.height - cp * 2);
          const cropCv = makeScratchCanvas(sw, sh);
          cropCv.getContext('2d').drawImage(cv, cp, cp, sw, sh, 0, 0, sw, sh);
          jpg = cropCv.toDataURL('image/jpeg', rasterQ);
        } else {
          jpg = cv.toDataURL('image/jpeg', rasterQ);
        }
        const emb = await stage1.embedJpg(dataUrlToBytes(jpg));
        const s = Math.min(targetW / emb.width, targetH / emb.height);
        outPage.drawImage(emb, { x: targetX + (targetW - emb.width * s) / 2, y: targetY + (targetH - emb.height * s) / 2, width: emb.width * s, height: emb.height * s });
      } else {
        const srcDoc = srcDocCache[p.sourceId];
        const srcPage = srcDoc.getPage(p.sourcePageIndex);
        let box;
        if (cropPt > 0) {
          const mb = srcPage.getMediaBox();
          if (mb.width > cropPt * 2 + 20 && mb.height > cropPt * 2 + 20) {
            box = { left: mb.x + cropPt, bottom: mb.y + cropPt, right: mb.x + mb.width - cropPt, top: mb.y + mb.height - cropPt };
          }
        }
        const emb = await stage1.embedPage(srcPage, box);
        const drawn = drawEmbeddedPageUpright(outPage, emb, box ? (box.right - box.left) : p.width, box ? (box.top - box.bottom) : p.height, eff.rot, targetX, targetY, targetW, targetH);
        if (useAnnots && p.annots && p.annots.length) {
          await drawVectorAnnotsOnPdfPage(stage1, outPage, drawn.w, drawn.h, p.annots, fontCache, drawn.x, drawn.y);
        }
      }

      if (noteSide === 'right' || noteSide === 'bottom') {
        const f = await stage1.embedFont(StandardFonts.HelveticaBold);
        if (noteSide === 'right') {
          outPage.drawText('NOTES', { x: outW - 126, y: outH - 28, size: 9, font: f, color: rgb(0.45, 0.47, 0.5) });
          for (let ly = outH - 48; ly >= 36; ly -= 22) outPage.drawLine({ start: { x: outW - 128, y: ly }, end: { x: outW - 16, y: ly }, thickness: 0.6, color: rgb(0.75, 0.77, 0.8) });
        } else {
          outPage.drawText('NOTES', { x: 24, y: 102, size: 9, font: f, color: rgb(0.45, 0.47, 0.5) });
          for (let ly = 86; ly >= 20; ly -= 20) outPage.drawLine({ start: { x: 24, y: ly }, end: { x: outW - 24, y: ly }, thickness: 0.6, color: rgb(0.75, 0.77, 0.8) });
        }
      }
      showProgress('Building PDF', `Processing page ${i + 1} / ${state.pages.length}`, 10 + (i / state.pages.length) * 55);
    }

    let finalDoc = stage1;
    if (useImp && cfg.impMode !== '1up') {
      logExport(`Applying imposition layout: ${cfg.impMode}`);
      const s1Bytes = await stage1.save();
      const s1Read = await PDFDocument.load(s1Bytes);
      const stage2 = await PDFDocument.create();
      const sheetBase = PAGE_SIZES[cfg.impSheetSize] || PAGE_SIZES.A4;
      const m = cfg.impMargin, g = cfg.impGap;
      const fLbl = await stage2.embedFont(StandardFonts.HelveticaBold);
      const nTotal = s1Read.getPageCount();

      if (cfg.impMode === 'poster2' || cfg.impMode === 'poster3') {
        const div = cfg.impMode === 'poster2' ? 2 : 3;
        const [pw, ph] = sheetBase;
        for (let pi = 0; pi < nTotal; pi++) {
          const srcP = s1Read.getPage(pi);
          const { width: sw, height: sh } = srcP.getSize();
          for (let r = 0; r < div; r++) {
            for (let c = 0; c < div; c++) {
              const emb = await stage2.embedPage(srcP, {
                left: (c / div) * sw,
                right: ((c + 1) / div) * sw,
                top: ((div - r) / div) * sh,
                bottom: ((div - r - 1) / div) * sh
              });
              const tp = stage2.addPage([pw, ph]);
              const tw = pw - m * 2, th = ph - m * 2;
              const s = Math.min(tw / emb.width, th / emb.height);
              tp.drawPage(emb, { x: m + (tw - emb.width * s) / 2, y: m + (th - emb.height * s) / 2, width: emb.width * s, height: emb.height * s });
              if (cfg.impCutLines) tp.drawRectangle({ x: m, y: m, width: tw, height: th, borderColor: rgb(0.55, 0.57, 0.6), borderWidth: 0.7, borderDashArray: [5, 4] });
              tp.drawText(`p.${pi + 1} Tile R${r + 1}C${c + 1}`, { x: Math.max(4, m + 4), y: Math.max(4, m - 10), size: 7.5, font: fLbl, color: rgb(0.45, 0.45, 0.5) });
            }
          }
        }
      } else if (cfg.impMode === 'booklet') {
        const pw = Math.max(sheetBase[0], sheetBase[1]), ph = Math.min(sheetBase[0], sheetBase[1]);
        const padded = Math.ceil(nTotal / 4) * 4;
        const order = [];
        for (let i = 0; i < padded / 2; i++) {
          order.push(i % 2 === 0 ? [padded - 1 - i, i] : [i, padded - 1 - i]);
        }
        const cw = (pw - m * 2 - g) / 2, ch = ph - m * 2;
        for (const [leftIdx, rightIdx] of order) {
          const tp = stage2.addPage([pw, ph]);
          if (cfg.impCutLines) tp.drawLine({ start: { x: pw / 2, y: 12 }, end: { x: pw / 2, y: ph - 12 }, thickness: 0.7, color: rgb(0.65, 0.67, 0.7), dashArray: [4, 4] });
          for (let slot = 0; slot < 2; slot++) {
            const idx = slot === 0 ? leftIdx : rightIdx;
            if (idx >= nTotal) continue;
            const emb = await stage2.embedPage(s1Read.getPage(idx));
            const s = Math.min(cw / emb.width, ch / emb.height);
            const bx = m + slot * (cw + g);
            tp.drawPage(emb, { x: bx + (cw - emb.width * s) / 2, y: m + (ch - emb.height * s) / 2, width: emb.width * s, height: emb.height * s });
            if (cfg.impLabels) tp.drawText(`${idx + 1}`, { x: bx + cw / 2, y: 6, size: 8, font: fLbl, color: rgb(0.4, 0.4, 0.45) });
          }
        }
      } else {
        const layoutMap = {
          '2up': { cols: 2, rows: 1, land: true },
          '3notes': { cols: 1, rows: 3, land: false, notes: true },
          '4up': { cols: 2, rows: 2, land: false },
          '6up': { cols: 3, rows: 2, land: true },
          '9up': { cols: 3, rows: 3, land: false }
        };
        const lm = layoutMap[cfg.impMode] || { cols: 2, rows: 1, land: true };
        const pw = lm.land ? Math.max(sheetBase[0], sheetBase[1]) : Math.min(sheetBase[0], sheetBase[1]);
        const ph = lm.land ? Math.min(sheetBase[0], sheetBase[1]) : Math.max(sheetBase[0], sheetBase[1]);
        const per = lm.cols * lm.rows;
        const cw = (pw - m * 2 - g * (lm.cols - 1)) / lm.cols;
        const ch = (ph - m * 2 - g * (lm.rows - 1)) / lm.rows;
        for (let i = 0; i < nTotal; i += per) {
          const tp = stage2.addPage([pw, ph]);
          for (let k = 0; k < per && (i + k) < nTotal; k++) {
            const r = Math.floor(k / lm.cols), c = k % lm.cols;
            const bx = m + c * (cw + g);
            const by = ph - m - (r + 1) * ch - r * g;
            const emb = await stage2.embedPage(s1Read.getPage(i + k));
            const slideW = lm.notes ? cw * 0.56 : cw;
            const s = Math.min(slideW / emb.width, ch / emb.height);
            tp.drawPage(emb, { x: bx + (slideW - emb.width * s) / 2, y: by + (ch - emb.height * s) / 2, width: emb.width * s, height: emb.height * s });
            if (cfg.impCutLines) tp.drawRectangle({ x: bx, y: by, width: slideW, height: ch, borderColor: rgb(0.55, 0.57, 0.62), borderWidth: 0.7, borderDashArray: [5, 4] });
            if (lm.notes) {
              const nx = bx + cw * 0.6;
              for (let ly = by + ch - 18; ly >= by + 12; ly -= 20) tp.drawLine({ start: { x: nx, y: ly }, end: { x: bx + cw, y: ly }, thickness: 0.6, color: rgb(0.65, 0.67, 0.72) });
            }
            if (cfg.impLabels) tp.drawText(`p.${i + k + 1}`, { x: bx + 4, y: by + 4, size: 7.5, font: fLbl, color: rgb(0.35, 0.37, 0.42) });
          }
        }
      }
      finalDoc = stage2;
    }

    const finalPages = finalDoc.getPages();
    const totalOut = finalPages.length;
    const fHF = await finalDoc.embedFont(StandardFonts.Helvetica);
    const fHFBold = await finalDoc.embedFont(StandardFonts.HelveticaBold);
    let wmEmb = null;
    if (useWm && cfg.wmEnabled && cfg.wmMode === 'image' && state.wmImageBytes) {
      wmEmb = state.wmImageMime === 'image/png'
        ? await finalDoc.embedPng(state.wmImageBytes)
        : await finalDoc.embedJpg(state.wmImageBytes);
    }
    const outName = $('expFilename').value || 'klasskit-output.pdf';

    for (let i = 0; i < totalOut; i++) {
      const p = finalPages[i];
      const { width: W, height: H } = p.getSize();
      const num = i + 1;

      if (useHF && cfg.hfEnabled) {
        const col = pdfRgb(cfg.hfColor);
        const sz = cfg.hfSize;
        const drawSlot = (txt, align, y) => {
          const s = sanitizeWinAnsi(formatTokens(txt, num, totalOut, outName));
          if (!s) return;
          const tw = fHF.widthOfTextAtSize(s, sz);
          const x = align === 'l' ? 24 : align === 'r' ? W - 24 - tw : (W - tw) / 2;
          p.drawText(s, { x, y, size: sz, font: fHF, color: col });
        };
        drawSlot(cfg.hfTopL, 'l', H - 18);
        drawSlot(cfg.hfTopC, 'c', H - 18);
        drawSlot(cfg.hfTopR, 'r', H - 18);
        drawSlot(cfg.hfBotL, 'l', 14);
        drawSlot(cfg.hfBotC, 'c', 14);
        drawSlot(cfg.hfBotR, 'r', 14);
        if (cfg.hfRule) {
          p.drawLine({ start: { x: 24, y: H - 23 }, end: { x: W - 24, y: H - 23 }, thickness: 0.6, color: rgb(0.7, 0.72, 0.76) });
          p.drawLine({ start: { x: 24, y: 26 }, end: { x: W - 24, y: 26 }, thickness: 0.6, color: rgb(0.7, 0.72, 0.76) });
        }
        if (cfg.hfNameBar) {
          p.drawRectangle({ x: 24, y: H - 48, width: W - 48, height: 22, color: rgb(1, 1, 1), borderColor: rgb(0.1, 0.1, 0.12), borderWidth: 1.2 });
          p.drawText('Name: ________________________   Class: _________   Date: _________   Score: ____/____', { x: 32, y: H - 41, size: 8.5, font: fHFBold, color: rgb(0.1, 0.1, 0.12) });
        }
      }

      if (usePgNum && cfg.pgEnabled && !(cfg.pgSkipFirst && i === 0)) {
        const label = cfg.pgFormat === 'BATES'
          ? `${cfg.pgBatesPrefix}${String(cfg.pgStart + i).padStart(4, '0')}`
          : sanitizeWinAnsi(formatTokens(cfg.pgFormat, cfg.pgStart + i, cfg.pgStart + totalOut - 1, outName));
        const sz = cfg.pgSize;
        const tw = fHFBold.widthOfTextAtSize(label, sz);
        const py = cfg.pgPos.startsWith('t') ? H - 30 : (useHF && cfg.hfEnabled ? 29 : 12);
        const px = cfg.pgPos.endsWith('l') ? 26 : cfg.pgPos.endsWith('r') ? W - 26 - tw : (W - tw) / 2;
        if (cfg.pgBadge) {
          p.drawRectangle({ x: px - 6, y: py - 3, width: tw + 12, height: sz + 6, color: rgb(1, 1, 1), borderColor: pdfRgb(cfg.pgColor), borderWidth: 0.8 });
        }
        p.drawText(label, { x: px, y: py, size: sz, font: fHFBold, color: pdfRgb(cfg.pgColor) });
      }

      if (useWm && cfg.wmEnabled) {
        const applyWm = cfg.wmPages === 'all' || (cfg.wmPages === 'odd' && num % 2 === 1) || (cfg.wmPages === 'even' && num % 2 === 0) || (cfg.wmPages === 'skip1' && num > 1);
        if (applyWm) {
          if (cfg.wmMode === 'image' && wmEmb) {
            const targetW = W * 0.42;
            const sc = targetW / wmEmb.width;
            const dw = wmEmb.width * sc, dh = wmEmb.height * sc;
            p.drawImage(wmEmb, { x: (W - dw) / 2, y: (H - dh) / 2, width: dw, height: dh, opacity: cfg.wmOpacity, rotate: degrees(cfg.wmAngle) });
          } else {
            const txt = sanitizeWinAnsi(cfg.wmText || 'SAMPLE');
            const col = pdfRgb(cfg.wmColor);
            const sz = cfg.wmSize;
            if (cfg.wmMode === 'tile') {
              const ssz = Math.max(14, sz * 0.55);
              for (let y = 70; y < H; y += 160) {
                for (let x = 50; x < W; x += 210) {
                  p.drawText(txt, { x, y, size: ssz, font: fHFBold, color: col, opacity: cfg.wmOpacity, rotate: degrees(cfg.wmAngle) });
                }
              }
            } else {
              const tw = fHFBold.widthOfTextAtSize(txt, sz);
              const rad = (cfg.wmAngle * Math.PI) / 180;
              p.drawText(txt, {
                x: W / 2 - (tw / 2) * Math.cos(rad) + (sz / 3) * Math.sin(rad),
                y: H / 2 - (tw / 2) * Math.sin(rad) - (sz / 3) * Math.cos(rad),
                size: sz,
                font: fHFBold,
                color: col,
                opacity: cfg.wmOpacity,
                rotate: degrees(cfg.wmAngle)
              });
            }
          }
        }
      }
    }

    if (useSec && $('metaApply').checked) {
      finalDoc.setTitle($('metaTitle').value || '');
      finalDoc.setAuthor($('metaAuthor').value || '');
      finalDoc.setSubject($('metaSubject').value || '');
      const kws = ($('metaKeywords').value || '').split(',').map((s) => s.trim()).filter(Boolean);
      finalDoc.setKeywords(kws);
      finalDoc.setCreator($('metaCreator').value || '');
      finalDoc.setProducer($('metaProducer').value || '');
    }

    showProgress('Finalizing PDF', 'Packing object streams...', 92);
    const outBytes = await finalDoc.save({ useObjectStreams: true });
    logExport(`Done! ${totalOut} final page(s) • ${formatBytes(outBytes.byteLength)}`);
    return { bytes: outBytes, pages: totalOut };
  }

  /* ---------------- SPLIT / EXTRACT / EXPORT HELPERS ---------------- */
  async function exportSelectedPdf(indices, filename) {
    if (!indices.length) { toast('Select at least one page.', 'warn'); return; }
    if (!hasFullPDFLib()) { toast('pdf-lib unavailable offline.', 'error'); return; }
    showProgress('Extracting Pages', `Building ${filename}...`, 25);
    try {
      const { PDFDocument, degrees } = window.PDFLib;
      const out = await PDFDocument.create();
      const cache = {};
      for (let i = 0; i < indices.length; i++) {
        const p = state.pages[indices[i]];
        if (!cache[p.sourceId]) cache[p.sourceId] = await PDFDocument.load(state.sources[p.sourceId].bytes.slice(), { ignoreEncryption: true });
        const [copied] = await out.copyPages(cache[p.sourceId], [p.sourcePageIndex]);
        copied.setRotation(degrees((((p.origRot || 0) + (p.userRot || 0)) % 360 + 360) % 360));
        out.addPage(copied);
      }
      const bytes = await out.save({ useObjectStreams: true });
      downloadBlob(new Blob([bytes], { type: 'application/pdf' }), filename);
      recordExportHistory(filename, bytes, indices.length);
      playSfx('success');
      toast(`Downloaded ${filename}`, 'success');
    } catch (err) {
      console.error(err);
      toast('Extract failed: ' + (err.message || err), 'error');
    } finally {
      hideProgress();
    }
  }

  async function exportSplitGroupsZip(groups, zipName) {
    if (!hasFullJSZip() || !hasFullPDFLib()) { toast('ZIP/PDF library unavailable.', 'error'); return; }
    if (!groups.length) { toast('No groups to split.', 'warn'); return; }
    showProgress('Splitting to ZIP', `Packing ${groups.length} PDF(s)...`, 15);
    try {
      const { PDFDocument, degrees } = window.PDFLib;
      const zip = new window.JSZip();
      const cache = {};
      for (let g = 0; g < groups.length; g++) {
        const { name, indices } = groups[g];
        if (!indices.length) continue;
        const out = await PDFDocument.create();
        for (const pi of indices) {
          const p = state.pages[pi];
          if (!cache[p.sourceId]) cache[p.sourceId] = await PDFDocument.load(state.sources[p.sourceId].bytes.slice(), { ignoreEncryption: true });
          const [copied] = await out.copyPages(cache[p.sourceId], [p.sourcePageIndex]);
          copied.setRotation(degrees((((p.origRot || 0) + (p.userRot || 0)) % 360 + 360) % 360));
          out.addPage(copied);
        }
        zip.file(name, await out.save({ useObjectStreams: true }));
        showProgress('Splitting to ZIP', `${name} (${g + 1}/${groups.length})`, 15 + (g / groups.length) * 70);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const bytes = new Uint8Array(await blob.arrayBuffer());
      downloadBlob(blob, zipName);
      recordExportHistory(zipName, bytes, state.pages.length);
      playSfx('success');
      toast(`Downloaded ${zipName} (${groups.length} PDFs)`, 'success');
    } catch (err) {
      console.error(err);
      toast('Split ZIP failed: ' + (err.message || err), 'error');
    } finally {
      hideProgress();
    }
  }

  function renderExportHistory() {
    const box = $('exportHistoryList');
    $('histCount').textContent = String(state.exportHistory.length);
    if (!state.exportHistory.length) {
      box.innerHTML = `<span class="text-ink-muted">Exports built this session appear here for instant re-download.</span>`;
      return;
    }
    box.innerHTML = state.exportHistory.map((h) => `
      <div class="ps-panel-muted p-2 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="truncate">${escapeHtml(h.name)}</div>
          <div class="font-mono text-[10px] text-ink-muted">${h.time} • ${h.pages}p • ${formatBytes(h.size)}</div>
        </div>
        <a href="${h.url}" download="${escapeHtml(h.name)}" class="ps-btn ps-btn-xs ps-btn-blue !no-underline">Get</a>
      </div>`).join('');
  }

  function applyTeacherPreset(id, notify = true) {
    // Reset stale compression / security / watermark / geometry defaults before applying preset
    $('compMethod').value = 'vector';
    $('compGray').checked = false;
    $('secRasterLock').checked = false;
    $('secFlattenForms').checked = false;
    $('normSize').value = 'keep';
    $('normNoteSide').value = 'none';
    $('cropMarginPt').value = 0;
    $('addMarginPt').value = 0;
    $('cropMarginVal').textContent = '0 pt';
    $('addMarginVal').textContent = '0 pt';
    $('wmEnabled').checked = false;
    if (id === 'student') {
      $('hfEnabled').checked = true; $('hfNameBar').checked = true; $('hfBotL').value = 'Made with KlassKit'; $('hfBotR').value = 'Page {n} of {total}';
      $('pgNumEnabled').checked = false; $('colorFilterMode').value = 'grayscale'; $('impMode').value = '1up';
      $('expFilename').value = 'student-handout-bw.pdf';
    } else if (id === 'answerkey') {
      $('hfEnabled').checked = true; $('hfTopC').value = 'TEACHER ANSWER KEY'; $('hfNameBar').checked = false;
      $('wmEnabled').checked = true; $('wmText').value = 'ANSWER KEY'; $('wmMode').value = 'single'; $('wmOpacity').value = 20; $('wmColor').value = '#DC2626';
      $('colorFilterMode').value = 'original'; $('impMode').value = '1up';
      $('expFilename').value = 'teacher-answer-key.pdf';
    } else if (id === 'booklet') {
      $('impMode').value = 'booklet'; $('impCutLines').checked = true; $('impLabels').checked = true; $('colorFilterMode').value = 'original';
      $('expFilename').value = 'classroom-booklet.pdf';
    } else if (id === 'flash6') {
      $('impMode').value = '6up'; $('impCutLines').checked = true; $('impGap').value = 14; $('impMargin').value = 18;
      $('impGapVal').textContent = '14 pt'; $('impMarginVal').textContent = '18 pt';
      $('expFilename').value = 'flashcards-6up.pdf';
    } else if (id === 'whatsapp') {
      $('compMethod').value = 'raster'; $('compDpi').value = 110; $('compQuality').value = 62; $('compDpiVal').textContent = '110'; $('compQualVal').textContent = '62%';
      $('expFilename').value = 'whatsapp-compact.pdf';
    } else if (id === 'archive') {
      ['metaTitle', 'metaAuthor', 'metaSubject', 'metaKeywords', 'metaCreator', 'metaProducer'].forEach((k) => { $(k).value = ''; });
      $('metaApply').checked = true;
      $('colorFilterMode').value = 'original'; $('impMode').value = '1up';
      $('expFilename').value = 'clean-archive.pdf';
    }
    scheduleLayoutPreview();
    if (notify) {
      playSfx('click');
      toast(`Applied "${id}" preset! Click Build & Download.`, 'success');
    }
  }

  /* ---------------- TAB SWITCHING ---------------- */
  function switchTab(tab, save = true) {
    if (!VALID_TABS.includes(tab)) return;
    state.activeTab = tab;
    $$('.ps-tab-pill').forEach((p) => {
      const isAct = p.dataset.tab === tab;
      p.classList.toggle('active', isAct);
      p.setAttribute('aria-selected', String(isAct));
    });
    $$('.ps-workspace-pane').forEach((p) => p.classList.toggle('active', p.id === `pane-${tab}`));
    if (tab === 'annotate') renderAnnotatorPage();
    if (tab === 'layout') scheduleLayoutPreview();
    if (tab === 'elt' && !currentWorksheetData) renderEltPreview();
    if (tab === 'convert') scheduleMarkdownPreview();
    if (save) scheduleSaveSettings();
    refreshIcons($(`pane-${tab}`));
  }

  function setConvertSubTab(sub) {
    state.convSubTab = sub;
    $$('[data-convtab]').forEach((b) => b.classList.toggle('active', b.dataset.convtab === sub));
    $$('.conv-sub').forEach((s) => s.classList.toggle('hidden', s.id !== `conv-${sub}`));
    if (sub === 'md2pdf') scheduleMarkdownPreview();
    scheduleSaveSettings();
  }

  async function triggerMasterExport() {
    try {
      const res = await buildMasterPdf();
      if (!res) return;
      let fn = ($('expFilename').value || 'klasskit-workshop-output.pdf').trim();
      if (!fn.toLowerCase().endsWith('.pdf')) fn += '.pdf';
      downloadBlob(new Blob([res.bytes], { type: 'application/pdf' }), fn);
      recordExportHistory(fn, res.bytes, res.pages);
      playSfx('success');
      toast(`Exported ${fn} (${res.pages} pages, ${formatBytes(res.bytes.byteLength)})`, 'success');
    } catch (err) {
      console.error(err);
      logExport('ERROR: ' + (err.message || err));
      toast('Export failed: ' + (err.message || err), 'error');
    } finally {
      hideProgress();
    }
  }

  async function clearWorkspace() {
    if (!state.pages.length) return;
    const ok = await confirmDialog('Clear PDF Workspace?', 'This removes all loaded PDFs and unsaved page edits from this session.', { confirmText: 'Clear All' });
    if (!ok) return;
    destroySourceDocs();
    clearThumbCache();
    state.pages = [];
    state.sources = {};
    state.sourceOrder = [];
    state.extractedPages = [];
    state.formValues = {};
    state.lastCompressedBytes = null;
    state.minedVocab = [];
    state.selectedAnnotId = null;
    state.quickPageIdx = 0;
    state.annotPageIdx = 0;
    state.quickTextView = false;
    state.history = [];
    state.historyIdx = -1;
    $('quickResultBadge').textContent = 'Cleared';
    $('minedVocabBox').classList.add('hidden');
    $('extOutput').value = '';
    $('extSearchResults').innerHTML = '';
    $('extSearchResults').classList.add('hidden');
    $('diagMetrics').innerHTML = '';
    $('diagWarnings').innerHTML = '';
    $('diagOutline').innerHTML = '';
    ['metaTitle', 'metaAuthor', 'metaSubject', 'metaKeywords'].forEach((id) => { $(id).value = ''; });
    updateUndoButtons();
    renderAllAfterDeckChange();
    playSfx('delete');
  }

  /* ---------------- EVENT BINDING (DELEGATED) ---------------- */
  function bindEvents() {
    // Quick / Custom mode toggle
    $('btn-mode-quick').onclick = () => { setAppMode('quick', true); playSfx('click'); };
    $('btn-mode-custom').onclick = () => { setAppMode('custom', true); playSfx('click'); };
    $('quickOpenCustomBtn').onclick = () => { setAppMode('custom', true); playSfx('click'); };

    // Quick Mode controls
    $('quickTaskSelect').onchange = () => { populateQuickActions(); scheduleSaveSettings(); playSfx('click'); };
    $('quickActionSelect').onchange = () => { scheduleSaveSettings(); playSfx('click'); };
    $('quickRunBtn').onclick = runQuickAction;
    $('quickDemoBtn').onclick = generateDemoPack;
    $('quickClearBtn').onclick = clearWorkspace;
    $('quickDropZone').onclick = () => $('globalFileInput').click();
    $('quickDropZone').onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('globalFileInput').click(); }
    };
    $('quickPrevPage').onclick = () => {
      if (state.quickPageIdx > 0) { state.quickPageIdx--; state.quickTextView = false; scheduleQuickRender(); }
    };
    $('quickNextPage').onclick = () => {
      if (state.quickPageIdx < state.pages.length - 1) { state.quickPageIdx++; state.quickTextView = false; scheduleQuickRender(); }
    };
    $('quickRotPageBtn').onclick = () => {
      const p = state.pages[state.quickPageIdx];
      if (!p) { toast('Load a PDF first.', 'warn'); return; }
      p.userRot = (p.userRot + 90) % 360;
      pushHistory();
      state.quickTextView = false;
      scheduleQuickRender();
      playSfx('click');
    };
    $('quickExtractBtn').onclick = () => {
      if (!state.pages.length) { toast('Load a PDF first.', 'warn'); return; }
      exportSelectedPdf([state.quickPageIdx], `page-${state.quickPageIdx + 1}.pdf`);
    };
    $('quickDownloadBtn').onclick = () => {
      if (!state.pages.length) { toast('Load a PDF first.', 'warn'); return; }
      triggerMasterExport();
    };

    // Workspace 7 tabs
    $$('.ps-tab-pill').forEach((p) => { p.onclick = () => { switchTab(p.dataset.tab); playSfx('click'); }; });

    // Header actions
    $('btnAddFiles').onclick = () => $('globalFileInput').click();
    $('emptyAddBtn').onclick = () => $('globalFileInput').click();
    $('globalFileInput').onchange = (e) => { handleIncomingFiles(e.target.files); e.target.value = ''; };
    $('btnLoadDemo').onclick = generateDemoPack;
    $('emptyDemoBtn').onclick = generateDemoPack;
    $('emptyBlankBtn').onclick = async () => {
      if (!hasFullPDFLib()) return;
      const bytes = await createTemplatePdfBytes('blank', 'A4', 'portrait');
      await registerPdfBytes(bytes, 'Blank-Deck.pdf', false);
      pushHistory();
      renderAllAfterDeckChange();
      playSfx('success');
    };
    $('btnClearAll').onclick = clearWorkspace;
    $('btnUndo').onclick = doUndo;
    $('btnRedo').onclick = doRedo;
    $('themeToggle').onclick = toggleDarkMode;
    $('btnSfxToggle').onclick = () => {
      state.sfxMuted = !state.sfxMuted;
      try { localStorage.setItem(SOUND_KEY, state.sfxMuted ? 'muted' : 'on'); } catch (_) {}
      updateSfxIcon();
    };
    $('btnShortcuts').onclick = () => $('helpModal').classList.add('open');
    $$('[data-close]').forEach((btn) => { btn.onclick = () => $(btn.dataset.close)?.classList.remove('open'); });
    $$('.ps-modal-backdrop').forEach((mb) => { mb.onclick = (e) => { if (e.target === mb) mb.classList.remove('open'); }; });
    $('btnQuickExport').onclick = () => {
      if (!state.pages.length) { toast('Load a PDF first.', 'warn'); return; }
      triggerMasterExport();
    };

    // Global drag & drop files
    let dragCounter = 0;
    window.addEventListener('dragenter', (e) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
        dragCounter++;
        $('globalDropOverlay').classList.add('show');
      }
    });
    window.addEventListener('dragleave', () => {
      dragCounter = Math.max(0, dragCounter - 1);
      if (!dragCounter) $('globalDropOverlay').classList.remove('show');
    });
    window.addEventListener('dragover', (e) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) e.preventDefault();
    });
    window.addEventListener('drop', (e) => {
      dragCounter = 0;
      $('globalDropOverlay').classList.remove('show');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        e.preventDefault();
        handleIncomingFiles(e.dataTransfer.files);
      }
    });

    // Delegated Source Chips Bar
    $('sourceChipsBar').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sel-src]');
      if (!btn) return;
      const sid = btn.dataset.selSrc;
      state.pages.forEach((p) => { p.selected = (p.sourceId === sid); });
      renderOrganizeGrid();
      updateHeaderStats();
      playSfx('click');
    });

    // Delegated Organize Grid (click + card actions + drag-and-drop)
    const orgGrid = $('orgGrid');
    orgGrid.addEventListener('click', (e) => {
      const actBtn = e.target.closest('[data-act]');
      if (actBtn) {
        e.stopPropagation();
        const i = parseInt(actBtn.dataset.idx, 10);
        const act = actBtn.dataset.act;
        if (act === 'rot') {
          state.pages[i].userRot = (state.pages[i].userRot + 90) % 360;
          pushHistory(); renderOrganizeGrid(); playSfx('click');
        } else if (act === 'edit') {
          state.annotPageIdx = i; switchTab('annotate'); playSfx('click');
        } else if (act === 'dup') {
          const orig = state.pages[i];
          const copy = { ...orig, uid: nextId('pg'), selected: false, annots: JSON.parse(JSON.stringify(orig.annots || [])) };
          state.pages.splice(i + 1, 0, copy);
          pushHistory(); renderAllAfterDeckChange(); playSfx('drop');
        } else if (act === 'del') {
          state.pages.splice(i, 1);
          pushHistory(); renderAllAfterDeckChange(); playSfx('delete');
        }
        return;
      }

      const card = e.target.closest('.page-card');
      if (!card) return;
      const idx = parseInt(card.dataset.idx, 10);
      if (e.shiftKey && state.lastClickedIdx >= 0) {
        const a = Math.min(state.lastClickedIdx, idx);
        const b = Math.max(state.lastClickedIdx, idx);
        const cards = orgGrid.querySelectorAll('.page-card');
        for (let i = a; i <= b; i++) {
          state.pages[i].selected = true;
          const c = cards[i];
          if (c) {
            c.classList.add('selected');
            const chk = c.querySelector('.page-sel-check');
            if (chk) chk.innerHTML = '&#10003;';
          }
        }
      } else {
        const nextSel = !state.pages[idx].selected;
        state.pages[idx].selected = nextSel;
        card.classList.toggle('selected', nextSel);
        const chk = card.querySelector('.page-sel-check');
        if (chk) chk.innerHTML = nextSel ? '&#10003;' : '';
      }
      state.lastClickedIdx = idx;
      updateHeaderStats();
      playSfx('click');
    });

    orgGrid.addEventListener('dblclick', (e) => {
      const card = e.target.closest('.page-card');
      if (!card || e.target.closest('button')) return;
      state.annotPageIdx = parseInt(card.dataset.idx, 10);
      switchTab('annotate');
    });

    orgGrid.addEventListener('dragstart', (e) => {
      const card = e.target.closest('.page-card');
      if (!card) return;
      dragSrcIdx = parseInt(card.dataset.idx, 10);
      card.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(dragSrcIdx));
    });

    orgGrid.addEventListener('dragend', () => {
      $$('.page-card.dragging, .page-card.drag-over', orgGrid).forEach((c) => c.classList.remove('dragging', 'drag-over'));
    });

    orgGrid.addEventListener('dragover', (e) => {
      const card = e.target.closest('.page-card');
      if (!card) return;
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      card.classList.add('drag-over');
    });

    orgGrid.addEventListener('dragleave', (e) => {
      const card = e.target.closest('.page-card');
      if (card) card.classList.remove('drag-over');
    });

    orgGrid.addEventListener('drop', (e) => {
      const card = e.target.closest('.page-card');
      if (!card) return;
      card.classList.remove('drag-over');
      if (e.dataTransfer.files && e.dataTransfer.files.length) return;
      e.preventDefault();
      const idx = parseInt(card.dataset.idx, 10);
      const from = dragSrcIdx >= 0 ? dragSrcIdx : parseInt(e.dataTransfer.getData('text/plain'), 10);
      if (Number.isNaN(from) || from === idx) return;
      const [moved] = state.pages.splice(from, 1);
      state.pages.splice(idx, 0, moved);
      dragSrcIdx = -1;
      pushHistory();
      renderOrganizeGrid();
      updateHeaderStats();
      playSfx('drop');
    });

    // Organize toolbar controls
    $('orgSelAll').onclick = () => { state.pages.forEach((p) => { p.selected = true; }); renderOrganizeGrid(); updateHeaderStats(); };
    $('orgSelNone').onclick = () => { state.pages.forEach((p) => { p.selected = false; }); renderOrganizeGrid(); updateHeaderStats(); };
    $('orgSelInvert').onclick = () => { state.pages.forEach((p) => { p.selected = !p.selected; }); renderOrganizeGrid(); updateHeaderStats(); };
    $('orgSelOdd').onclick = () => { state.pages.forEach((p, i) => { p.selected = (i % 2 === 0); }); renderOrganizeGrid(); updateHeaderStats(); };
    $('orgSelEven').onclick = () => { state.pages.forEach((p, i) => { p.selected = (i % 2 === 1); }); renderOrganizeGrid(); updateHeaderStats(); };
    $('orgSelPortrait').onclick = () => { state.pages.forEach((p) => { const e = getEffectiveDims(p); p.selected = e.h >= e.w; }); renderOrganizeGrid(); updateHeaderStats(); };
    $('orgSelLandscape').onclick = () => { state.pages.forEach((p) => { const e = getEffectiveDims(p); p.selected = e.w > e.h; }); renderOrganizeGrid(); updateHeaderStats(); };
    $('orgRangeSelect').onclick = () => {
      const picked = new Set(parsePageRanges($('orgRangeInput').value, state.pages.length));
      state.pages.forEach((p, i) => { p.selected = picked.has(i + 1); });
      renderOrganizeGrid(); updateHeaderStats(); playSfx('click');
    };
    $('orgRotL').onclick = () => { getTargetIndices().forEach((i) => { state.pages[i].userRot = (state.pages[i].userRot + 270) % 360; }); pushHistory(); renderOrganizeGrid(); playSfx('click'); };
    $('orgRotR').onclick = () => { getTargetIndices().forEach((i) => { state.pages[i].userRot = (state.pages[i].userRot + 90) % 360; }); pushHistory(); renderOrganizeGrid(); playSfx('click'); };
    $('orgDup').onclick = () => {
      const idxs = getTargetIndices();
      if (!idxs.length) return;
      const copies = idxs.map((i) => ({ ...state.pages[i], uid: nextId('pg'), selected: false, annots: JSON.parse(JSON.stringify(state.pages[i].annots || [])) }));
      state.pages.push(...copies); pushHistory(); renderAllAfterDeckChange(); playSfx('drop');
    };
    $('orgDel').onclick = () => {
      if (!state.pages.some((p) => p.selected)) { toast('Select page(s) to delete first.', 'warn'); return; }
      state.pages = state.pages.filter((p) => !p.selected);
      pushHistory(); renderAllAfterDeckChange(); playSfx('delete');
    };
    $('orgMoveL').onclick = () => {
      for (let i = 1; i < state.pages.length; i++) {
        if (state.pages[i].selected && !state.pages[i - 1].selected) [state.pages[i - 1], state.pages[i]] = [state.pages[i], state.pages[i - 1]];
      }
      pushHistory(); renderOrganizeGrid(); playSfx('click');
    };
    $('orgMoveR').onclick = () => {
      for (let i = state.pages.length - 2; i >= 0; i--) {
        if (state.pages[i].selected && !state.pages[i + 1].selected) [state.pages[i + 1], state.pages[i]] = [state.pages[i], state.pages[i + 1]];
      }
      pushHistory(); renderOrganizeGrid(); playSfx('click');
    };
    $('orgReverse').onclick = () => {
      const selIdxs = state.pages.map((p, i) => (p.selected ? i : -1)).filter((i) => i >= 0);
      if (selIdxs.length >= 2) {
        const rev = selIdxs.map((i) => state.pages[i]).reverse();
        selIdxs.forEach((pi, k) => { state.pages[pi] = rev[k]; });
      } else {
        state.pages.reverse();
      }
      pushHistory(); renderOrganizeGrid(); playSfx('click');
    };
    $('orgZoomSlider').oninput = (e) => { $('orgGrid').style.setProperty('--thumb-min', `${e.target.value}px`); };
    $('blankThresh').oninput = (e) => { $('blankThreshVal').textContent = `${e.target.value}%`; };
    $('cropMarginPt').oninput = (e) => { $('cropMarginVal').textContent = `${e.target.value} pt`; };
    $('addMarginPt').oninput = (e) => { $('addMarginVal').textContent = `${e.target.value} pt`; };
    $('btnDetectBlanks').onclick = () => detectBlankPages(true);

    $('btnInsertTpl').onclick = async () => {
      if (!hasFullPDFLib()) return;
      const kind = $('tplType').value;
      const bytes = await createTemplatePdfBytes(kind, $('tplSize').value, $('tplOrient').value);
      const pos = $('tplPos').value;
      const oldLen = state.pages.length;
      await registerPdfBytes(bytes, `Template-${kind}.pdf`, false);
      if (state.pages.length > oldLen) {
        const added = state.pages.pop();
        const firstSel = state.pages.findIndex((p) => p.selected);
        const lastSel = state.pages.map((p) => p.selected).lastIndexOf(true);
        if (pos === 'start') state.pages.unshift(added);
        else if (pos === 'before' && firstSel >= 0) state.pages.splice(firstSel, 0, added);
        else if (pos === 'after' && lastSel >= 0) state.pages.splice(lastSel + 1, 0, added);
        else state.pages.push(added);
        pushHistory(); renderAllAfterDeckChange(); playSfx('success'); toast(`Inserted ${kind} page!`, 'success');
      }
    };

    $('btnExtractSelected').onclick = () => {
      const idxs = state.pages.map((p, i) => (p.selected ? i : -1)).filter((i) => i >= 0);
      exportSelectedPdf(idxs.length ? idxs : state.pages.map((_, i) => i), 'extracted-pages.pdf');
    };
    $('btnSplitEvery1').onclick = () => {
      exportSplitGroupsZip(state.pages.map((_, i) => ({ name: `page-${String(i + 1).padStart(3, '0')}.pdf`, indices: [i] })), 'split-pages.zip');
    };
    $('btnSplitEveryN').onclick = () => {
      const n = Math.max(1, parseInt($('splitEveryN').value, 10) || 2);
      const groups = [];
      for (let i = 0; i < state.pages.length; i += n) {
        const idxs = [];
        for (let k = i; k < Math.min(state.pages.length, i + n); k++) idxs.push(k);
        groups.push({ name: `part-${groups.length + 1}-p${i + 1}-${idxs[idxs.length - 1] + 1}.pdf`, indices: idxs });
      }
      exportSplitGroupsZip(groups, `split-every-${n}.zip`);
    };
    $('btnSplitRanges').onclick = () => {
      const chunks = ($('splitCustomRanges').value || '').split(';').map((s) => s.trim()).filter(Boolean);
      if (!chunks.length) { toast('Enter ranges separated by semicolons, e.g. 1-2; 3-4', 'warn'); return; }
      const groups = chunks.map((ch, idx) => ({ name: `range-${idx + 1}.pdf`, indices: parsePageRanges(ch, state.pages.length).map((p) => p - 1) }));
      exportSplitGroupsZip(groups, 'split-ranges.zip');
    };
    $('btnSplitOddEven').onclick = () => {
      exportSplitGroupsZip([
        { name: 'odd-pages.pdf', indices: state.pages.map((_, i) => i).filter((i) => i % 2 === 0) },
        { name: 'even-pages.pdf', indices: state.pages.map((_, i) => i).filter((i) => i % 2 === 1) }
      ], 'odd-even-split.zip');
    };
    $('btnSplitBySource').onclick = () => {
      const grouped = new Map();
      state.pages.forEach((p, i) => {
        if (!grouped.has(p.sourceId)) grouped.set(p.sourceId, []);
        grouped.get(p.sourceId).push(i);
      });
      const groups = state.sourceOrder
        .map((sid, idx) => ({
          name: `${idx + 1}-${(state.sources[sid]?.name || 'file.pdf').replace(/\.pdf$/i, '')}.pdf`,
          indices: grouped.get(sid) || []
        }))
        .filter((g) => g.indices.length);
      exportSplitGroupsZip(groups, 'split-by-source.zip');
    };
    $('btnInterleave').onclick = () => {
      if (state.pages.length < 3) return;
      const mid = Math.ceil(state.pages.length / 2);
      const a = state.pages.slice(0, mid), b = state.pages.slice(mid);
      const merged = [];
      for (let i = 0; i < mid; i++) { merged.push(a[i]); if (b[i]) merged.push(b[i]); }
      state.pages = merged; pushHistory(); renderOrganizeGrid(); playSfx('drop'); toast('Interleaved halves for duplex collation!');
    };
    $('btnSortLandscape').onclick = () => {
      state.pages.sort((a, b) => {
        const ea = getEffectiveDims(a), eb = getEffectiveDims(b);
        return (ea.w > ea.h ? 1 : 0) - (eb.w > eb.h ? 1 : 0);
      });
      pushHistory(); renderOrganizeGrid(); playSfx('drop');
    };
    $('btnSortSource').onclick = () => {
      const orderMap = new Map(state.sourceOrder.map((sid, i) => [sid, i]));
      state.pages.sort((a, b) => (orderMap.get(a.sourceId) ?? 999) - (orderMap.get(b.sourceId) ?? 999));
      pushHistory(); renderOrganizeGrid(); playSfx('drop');
    };

    // Workspace 2: Annotate (delegated events)
    $('annotToolGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tool]');
      if (!btn) return;
      if (btn.dataset.tool === 'image') { $('imgInsertInput').click(); return; }
      setAnnotTool(btn.dataset.tool);
      playSfx('click');
    });
    $('stampPresetGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-stamp-idx]');
      if (!btn) return;
      const st = STAMP_PRESETS[parseInt(btn.dataset.stampIdx, 10)];
      if (st) placeQuickStamp(st.label, st.color);
    });
    $('savedSigList').addEventListener('click', async (e) => {
      const delBtn = e.target.closest('[data-del-sig]');
      if (delBtn) {
        state.savedSigs.splice(parseInt(delBtn.dataset.delSig, 10), 1);
        await persistSavedSignatures();
        renderSavedSigs();
        playSfx('delete');
        return;
      }
      const img = e.target.closest('[data-use-sig]');
      if (img) {
        const s = state.savedSigs[parseInt(img.dataset.useSig, 10)];
        if (s) placeImageAnnot(s.dataUrl, s.ratio || 2.8, 'signature');
      }
    });
    $('annotOverlay').addEventListener('pointerdown', (e) => {
      if (e.target === $('annotOverlay')) {
        state.selectedAnnotId = null;
        renderAnnotOverlay();
        return;
      }
      const p = currentAnnotPage();
      if (!p) return;
      if (e.target.classList.contains('annot-resize-handle')) {
        const item = e.target.closest('.annot-item');
        const a = (p.annots || []).find((x) => x.id === item?.dataset.aid);
        if (a) startResizeAnnot(e, a);
        return;
      }
      const item = e.target.closest('.annot-item');
      if (!item || state.annotTool !== 'select') return;
      e.stopPropagation();
      const a = (p.annots || []).find((x) => x.id === item.dataset.aid);
      if (!a) return;
      state.selectedAnnotId = a.id;
      const isVectorStroke = ['pen', 'highlight', 'line', 'arrow'].includes(a.type);
      if (!isVectorStroke) startDragAnnot(e, a);
      renderAnnotOverlay();
    });
    $('annotLayerList').addEventListener('click', (e) => {
      const p = currentAnnotPage();
      if (!p) return;
      const del = e.target.closest('[data-del-layer]');
      if (del) {
        e.stopPropagation();
        p.annots = (p.annots || []).filter((x) => x.id !== del.dataset.delLayer);
        if (state.selectedAnnotId === del.dataset.delLayer) state.selectedAnnotId = null;
        pushHistory(); renderAnnotOverlay(); playSfx('delete');
        return;
      }
      const row = e.target.closest('[data-sel-layer]');
      if (row) {
        state.selectedAnnotId = row.dataset.selLayer;
        renderAnnotOverlay();
      }
    });

    $('imgInsertInput').onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const rawUrl = await readFileAsDataUrl(f);
        const norm = await normalizeEmbeddableImage(rawUrl, f.type);
        const img = await loadImageEl(norm.dataUrl);
        placeImageAnnot(norm.dataUrl, img.naturalWidth / Math.max(1, img.naturalHeight), 'image');
      } catch (err) {
        console.error(err);
        toast('Could not load image: ' + (err.message || err), 'error');
      }
      e.target.value = '';
    };
    $('annotSize').oninput = (e) => { $('annotSizeVal').textContent = e.target.value; };
    $('annotOpacity').oninput = (e) => { $('annotOpacityVal').textContent = `${e.target.value}%`; };
    $('btnAddCustomStamp').onclick = () => {
      const txt = ($('customStampText').value || '').trim();
      if (!txt) return;
      placeQuickStamp(txt.toUpperCase(), $('annotColor').value);
      $('customStampText').value = '';
    };
    $('annotPrev').onclick = () => { if (state.annotPageIdx > 0) { state.annotPageIdx--; state.selectedAnnotId = null; renderAnnotatorPage(); } };
    $('annotNext').onclick = () => { if (state.annotPageIdx < state.pages.length - 1) { state.annotPageIdx++; state.selectedAnnotId = null; renderAnnotatorPage(); } };
    $('annotPageInput').onchange = (e) => {
      const n = Math.max(1, Math.min(state.pages.length, parseInt(e.target.value, 10) || 1));
      state.annotPageIdx = n - 1; state.selectedAnnotId = null; renderAnnotatorPage();
    };
    $('annotZoomIn').onclick = () => { state.annotZoom = Math.min(2.5, +(state.annotZoom + 0.15).toFixed(2)); renderAnnotatorPage(); };
    $('annotZoomOut').onclick = () => { state.annotZoom = Math.max(0.45, +(state.annotZoom - 0.15).toFixed(2)); renderAnnotatorPage(); };
    $('annotZoomFit').onclick = () => { state.annotZoom = 1.0; renderAnnotatorPage(); };
    $('btnOpenForms').onclick = openFormsModal;
    $('formApplyBtn').onclick = saveFormModalValues;
    $('annotClearPage').onclick = () => {
      const p = currentAnnotPage();
      if (!p || !p.annots.length) return;
      p.annots = []; state.selectedAnnotId = null; pushHistory(); renderAnnotOverlay(); playSfx('delete');
    };
    $('selAnnotText').oninput = (e) => {
      const p = currentAnnotPage();
      const a = p?.annots?.find((x) => x.id === state.selectedAnnotId);
      if (a) { a.text = e.target.value; renderAnnotOverlay(); }
    };
    $('selAnnotColor').oninput = (e) => {
      const p = currentAnnotPage();
      const a = p?.annots?.find((x) => x.id === state.selectedAnnotId);
      if (a) { a.color = e.target.value; renderAnnotOverlay(); }
    };
    $('selAnnotRot').oninput = (e) => {
      const p = currentAnnotPage();
      const a = p?.annots?.find((x) => x.id === state.selectedAnnotId);
      if (a) { a.rot = parseFloat(e.target.value) || 0; renderAnnotOverlay(); }
    };
    $('selAnnotOpacity').oninput = (e) => {
      const p = currentAnnotPage();
      const a = p?.annots?.find((x) => x.id === state.selectedAnnotId);
      if (a) { a.opacity = (parseFloat(e.target.value) || 100) / 100; renderAnnotOverlay(); }
    };
    ['selAnnotText', 'selAnnotColor', 'selAnnotRot', 'selAnnotOpacity'].forEach((id) => {
      $(id).addEventListener('change', () => { if (state.selectedAnnotId) pushHistory(); });
    });
    $('btnApplyAnnotAll').onclick = () => {
      const p = currentAnnotPage();
      const a = p?.annots?.find((x) => x.id === state.selectedAnnotId);
      if (!a) return;
      state.pages.forEach((pg, idx) => {
        if (idx === state.annotPageIdx) return;
        pg.annots = pg.annots || [];
        pg.annots.push({ ...cloneAnnot(a), id: nextId('an') });
      });
      pushHistory(); renderOrganizeGrid(); updateHeaderStats(); toast('Cloned item to ALL pages!', 'success'); playSfx('success');
    };
    $('btnApplyAnnotOdd').onclick = () => {
      const p = currentAnnotPage();
      const a = p?.annots?.find((x) => x.id === state.selectedAnnotId);
      if (!a) return;
      const parity = state.annotPageIdx % 2;
      state.pages.forEach((pg, idx) => {
        if (idx === state.annotPageIdx || idx % 2 !== parity) return;
        pg.annots = pg.annots || [];
        pg.annots.push({ ...cloneAnnot(a), id: nextId('an') });
      });
      pushHistory(); renderOrganizeGrid(); updateHeaderStats(); toast(`Cloned to ${parity === 0 ? 'odd' : 'even'} pages!`, 'success');
    };
    $('btnDeleteSelectedAnnot').onclick = () => {
      const p = currentAnnotPage();
      if (!p || !state.selectedAnnotId) return;
      p.annots = p.annots.filter((x) => x.id !== state.selectedAnnotId);
      state.selectedAnnotId = null; pushHistory(); renderAnnotOverlay(); playSfx('delete');
    };

    // Workspace 3: Layout live updates
    const layoutLabels = {
      wmSize: (v) => { $('wmSizeVal').textContent = v; },
      wmOpacity: (v) => { $('wmOpVal').textContent = `${v}%`; },
      wmAngle: (v) => { $('wmAngVal').textContent = `${v}°`; },
      impMargin: (v) => { $('impMarginVal').textContent = `${v} pt`; },
      impGap: (v) => { $('impGapVal').textContent = `${v} pt`; }
    };
    const layoutIds = ['hfEnabled','hfNameBar','hfTopL','hfTopC','hfTopR','hfBotL','hfBotC','hfBotR','hfSize','hfColor','hfRule','pgNumEnabled','pgNumFormat','pgNumPos','pgNumStart','pgBatesPrefix','pgNumSize','pgNumColor','pgSkipFirst','pgBadge','wmEnabled','wmText','wmMode','wmPages','wmSize','wmOpacity','wmAngle','wmColor','impMode','impSheetSize','colorFilterMode','impMargin','impGap','impCutLines','impLabels'];
    layoutIds.forEach((id) => {
      const el = $(id);
      if (!el) return;
      const handler = () => {
        if (layoutLabels[id]) layoutLabels[id](el.value);
        scheduleLayoutPreview();
      };
      el.addEventListener('input', handler);
      el.addEventListener('change', handler);
    });
    $$('.wm-quick').forEach((b) => {
      b.onclick = () => { $('wmEnabled').checked = true; $('wmText').value = b.dataset.wm; scheduleLayoutPreview(); playSfx('click'); };
    });
    $('btnPickWmImage').onclick = () => $('wmImageInput').click();
    $('wmImageInput').onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const rawUrl = await readFileAsDataUrl(f);
        const norm = await normalizeEmbeddableImage(rawUrl, f.type);
        state.wmImageBytes = dataUrlToBytes(norm.dataUrl);
        state.wmImageMime = norm.mime;
        state.wmImageName = f.name;
        $('wmImgName').textContent = f.name;
        $('wmMode').value = 'image';
        $('wmEnabled').checked = true;
        scheduleLayoutPreview();
      } catch (err) {
        console.error(err);
        toast('Could not load watermark image: ' + (err.message || err), 'error');
      }
      e.target.value = '';
    };
    $('btnLayoutGoExport').onclick = triggerMasterExport;

    // Workspace 4: Convert sub-tabs & delegated list
    $$('[data-convtab]').forEach((btn) => {
      btn.onclick = () => { setConvertSubTab(btn.dataset.convtab); playSfx('click'); };
    });
    $('i2pAddBtn').onclick = () => $('i2pInput').click();
    $('i2pClearBtn').onclick = () => { state.i2pItems = []; renderI2PList(); };
    $('i2pInput').onchange = async (e) => {
      for (const f of Array.from(e.target.files || [])) {
        try {
          const dataUrl = await readFileAsDataUrl(f);
          const img = await loadImageEl(dataUrl);
          state.i2pItems.push({ id: nextId('im'), name: f.name, dataUrl, width: img.naturalWidth, height: img.naturalHeight, rot: 0 });
        } catch (err) {
          toast(`Skipped ${f.name}: unreadable image`, 'warn');
        }
      }
      renderI2PList();
      e.target.value = '';
    };
    $('i2pList').addEventListener('click', (e) => {
      const rot = e.target.closest('[data-i2p-rot]');
      if (rot) { const i = +rot.dataset.i2pRot; state.i2pItems[i].rot = (state.i2pItems[i].rot + 90) % 360; renderI2PList(); return; }
      const l = e.target.closest('[data-i2p-l]');
      if (l) { const i = +l.dataset.i2pL; if (i > 0) { [state.i2pItems[i - 1], state.i2pItems[i]] = [state.i2pItems[i], state.i2pItems[i - 1]]; renderI2PList(); } return; }
      const r = e.target.closest('[data-i2p-r]');
      if (r) { const i = +r.dataset.i2pR; if (i < state.i2pItems.length - 1) { [state.i2pItems[i + 1], state.i2pItems[i]] = [state.i2pItems[i], state.i2pItems[i + 1]]; renderI2PList(); } return; }
      const del = e.target.closest('[data-i2p-del]');
      if (del) { state.i2pItems.splice(+del.dataset.i2pDel, 1); renderI2PList(); }
    });
    $('i2pDownload').onclick = async () => {
      const b = await buildI2PPdfBytes();
      if (!b) return;
      downloadBlob(new Blob([b], { type: 'application/pdf' }), 'images-to-pdf.pdf');
      recordExportHistory('images-to-pdf.pdf', b, state.i2pItems.length);
      playSfx('success');
    };
    $('i2pAppendDeck').onclick = async () => {
      const b = await buildI2PPdfBytes();
      if (!b) return;
      await registerPdfBytes(b, 'Images-Batch.pdf', false);
      pushHistory(); renderAllAfterDeckChange(); toast('Appended images PDF to Organizer!', 'success'); playSfx('success');
    };

    // PDF -> Images / ZIP / Contact Sheet
    $('p2iPreviewFirst').onclick = async () => {
      if (!state.pages.length) return;
      const cv = await renderDeckPageToCanvas(state.pages[0], 110, $('p2iFilter').value, true);
      $('p2iPreviewImg').src = cv.toDataURL('image/png');
      $('p2iPreviewBox').classList.remove('hidden');
    };
    $('p2iExportZip').onclick = exportPdfPagesZip;
    $('p2iExportContact').onclick = async () => {
      if (!state.pages.length) return;
      const cols = parseInt($('p2iCols').value, 10) || 2;
      const idxs = parsePageRanges($('p2iRange').value || 'all', state.pages.length).map((n) => n - 1);
      showProgress('Building Contact Sheet', `Stitching ${idxs.length} pages...`, 20);
      try {
        const cvs = [];
        for (const idx of idxs) cvs.push(await renderDeckPageToCanvas(state.pages[idx], 96, $('p2iFilter').value, true));
        const cellW = Math.max(...cvs.map((c) => c.width));
        const cellH = Math.max(...cvs.map((c) => c.height));
        const rows = Math.ceil(cvs.length / cols);
        const pad = 16;
        const out = document.createElement('canvas');
        out.width = Math.min(8000, cols * cellW + (cols + 1) * pad);
        out.height = Math.min(12000, rows * cellH + (rows + 1) * pad);
        const ctx = out.getContext('2d');
        ctx.fillStyle = '#E4E4E7'; ctx.fillRect(0, 0, out.width, out.height);
        cvs.forEach((c, i) => {
          const r = Math.floor(i / cols), col = i % cols;
          ctx.drawImage(c, pad + col * (cellW + pad), pad + r * (cellH + pad));
        });
        const blob = await new Promise((res) => out.toBlob(res, 'image/png'));
        if (blob) downloadBlob(blob, 'klasskit-contact-sheet.png');
        playSfx('success');
        toast('Downloaded Contact Sheet PNG!', 'success');
      } catch (err) {
        console.error(err);
        toast('Contact sheet export failed: ' + (err.message || err), 'error');
      } finally {
        hideProgress();
      }
    };

    // Markdown -> PDF
    $('mdInput').value = SAMPLE_MD;
    $('mdLoadSample').onclick = () => { $('mdInput').value = SAMPLE_MD; renderMarkdownPreview(); };
    $('mdInput').oninput = scheduleMarkdownPreview;
    $('mdNameBar').onchange = renderMarkdownPreview;
    $('mdDownloadPdf').onclick = async () => {
      const b = await buildMarkdownPdfBytes();
      if (!b) return;
      downloadBlob(new Blob([b], { type: 'application/pdf' }), 'markdown-handout.pdf');
      try {
        const mdDoc = await window.PDFLib.PDFDocument.load(b.slice());
        recordExportHistory('markdown-handout.pdf', b, mdDoc.getPageCount());
      } catch (_) {
        recordExportHistory('markdown-handout.pdf', b, 1);
      }
      playSfx('success');
    };
    $('mdAppendDeck').onclick = async () => {
      const b = await buildMarkdownPdfBytes();
      if (!b) return;
      await registerPdfBytes(b, 'Markdown-Handout.pdf', false);
      pushHistory(); renderAllAfterDeckChange(); toast('Appended Markdown handout to Organizer!', 'success');
    };

    // Extract & Search
    $('btnRunExtract').onclick = () => extractAllDeckText();
    $('btnExtSearch').onclick = searchAcrossDeck;
    $('extSearchResults').addEventListener('click', (e) => {
      const b = e.target.closest('[data-jump-pg]');
      if (!b) return;
      state.annotPageIdx = parseInt(b.dataset.jumpPg, 10) - 1;
      switchTab('annotate');
    });
    $('extCopy').onclick = async () => {
      try { await navigator.clipboard.writeText($('extOutput').value); toast('Copied text to clipboard!', 'success'); }
      catch (_) { $('extOutput').select(); document.execCommand('copy'); toast('Copied!'); }
    };
    $('extSendElt').onclick = () => {
      $('eltPassageInput').value = $('extOutput').value.slice(0, 4000);
      $('eltType').value = 'cloze';
      updateEltOptionsUI(); switchTab('elt'); renderEltPreview();
      toast('Sent extracted text to ELT Cloze generator!', 'success');
    };
    $('extDlTxt').onclick = () => downloadBlob(new Blob([$('extOutput').value], { type: 'text/plain' }), 'extracted.txt');
    $('extDlMd').onclick = () => downloadBlob(new Blob([state.extractedPages.map((p) => `## Page ${p.pageNum}\n\n${p.text}`).join('\n\n---\n\n')], { type: 'text/markdown' }), 'extracted.md');
    $('extDlJson').onclick = () => downloadBlob(new Blob([JSON.stringify(state.extractedPages, null, 2)], { type: 'application/json' }), 'extracted.json');
    $('extDlCsv').onclick = () => {
      const rows = [['page', 'source', 'line']];
      state.extractedPages.forEach((p) => p.text.split('\n').forEach((ln) => {
        if (ln.trim()) rows.push([p.pageNum, `"${p.source.replace(/"/g, '""')}"`, `"${ln.replace(/"/g, '""')}"`]);
      }));
      downloadBlob(new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' }), 'extracted.csv');
    };

    // Visual Diff
    $('btnRunDiff').onclick = () => runVisualDiff();
    $('diffSlider').oninput = () => {
      if (!$('diffOutput').children.length || diffRaf) return;
      diffRaf = requestAnimationFrame(() => {
        diffRaf = 0;
        runVisualDiff({ silent: true });
      });
    };

    // Workspace 5: Compress & Security
    $$('.comp-preset').forEach((btn) => {
      btn.onclick = () => {
        $$('.comp-preset').forEach((b) => b.classList.remove('ps-btn-active'));
        btn.classList.add('ps-btn-active');
        $('compMethod').value = btn.dataset.mode;
        if (+btn.dataset.dpi > 0) { $('compDpi').value = btn.dataset.dpi; $('compDpiVal').textContent = btn.dataset.dpi; }
        $('compQuality').value = btn.dataset.q;
        $('compQualVal').textContent = `${btn.dataset.q}%`;
        $('compGray').checked = btn.dataset.gray === '1';
        playSfx('click');
      };
    });
    $('compDpi').oninput = (e) => { $('compDpiVal').textContent = e.target.value; };
    $('compQuality').oninput = (e) => { $('compQualVal').textContent = `${e.target.value}%`; };
    $('btnTestCompress').onclick = async () => {
      try {
        const res = await buildMasterPdf({
          forceRaster: $('compMethod').value === 'raster',
          rasterDpi: parseInt($('compDpi').value, 10) || 150,
          rasterQ: parseInt($('compQuality').value, 10) || 78,
          forceGray: $('compGray').checked
        });
        if (!res) return;
        state.lastCompressedBytes = res.bytes;
        const orig = state.sourceOrder.reduce((a, id) => a + (state.sources[id]?.bytes?.byteLength || 0), 0) || 1;
        const delta = ((orig - res.bytes.byteLength) / orig) * 100;
        $('compNewSize').textContent = formatBytes(res.bytes.byteLength);
        $('compSavedBadge').textContent = delta >= 0 ? `-${delta.toFixed(1)}%` : `+${Math.abs(delta).toFixed(1)}%`;
        $('compSavedBadge').style.background = delta >= 0 ? 'var(--color-green)' : 'var(--color-orange)';
        $('compSavedBadge').style.color = delta >= 0 ? 'var(--on-green)' : 'var(--on-orange)';
        playSfx('success');
        toast(`Test build complete: ${formatBytes(res.bytes.byteLength)}`, 'success');
      } catch (err) {
        console.error(err);
        toast('Compression test failed: ' + (err.message || err), 'error');
      } finally {
        hideProgress();
      }
    };
    $('btnDownloadCompressed').onclick = async () => {
      if (!state.lastCompressedBytes) await $('btnTestCompress').onclick();
      if (state.lastCompressedBytes) {
        downloadBlob(new Blob([state.lastCompressedBytes], { type: 'application/pdf' }), 'klasskit-optimized.pdf');
        recordExportHistory('klasskit-optimized.pdf', state.lastCompressedBytes, state.pages.length);
      }
    };
    $('btnStripMeta').onclick = () => {
      ['metaTitle', 'metaAuthor', 'metaSubject', 'metaKeywords', 'metaCreator', 'metaProducer'].forEach((id) => { $(id).value = ''; });
      $('metaApply').checked = true;
      toast('Metadata cleared! Export PDF to strip from output.', 'success');
      playSfx('click');
    };
    $('btnRunDiagnostics').onclick = runDiagnostics;

    // Workspace 6: ELT Worksheet Lab
    $('eltVocabInput').value = DEFAULT_ELT_VOCAB;
    $('eltPassageInput').value = DEFAULT_ELT_PASSAGE;
    updateEltOptionsUI();
    $('eltType').onchange = () => {
      updateEltOptionsUI();
      if ($('eltType').value === 'reading' && $('eltVocabInput').value === DEFAULT_ELT_VOCAB) {
        $('eltVocabInput').value = 'Why did the guest visit Harbor Bistro?\nWhich starter does the waiter recommend?\nWhat dessert is mentioned in the text?';
      }
      renderEltPreview();
    };
    $('eltPullTextBtn').onclick = async () => {
      if (!state.pages.length) { toast('Load a PDF first to pull text.', 'warn'); return; }
      if (!state.extractedPages.length) await extractAllDeckText();
      const joined = state.extractedPages.map((p) => p.text).join('\n\n').trim().slice(0, 3500);
      if (!joined) { toast('No extractable text found in deck.', 'warn'); return; }
      if (['cloze', 'reading'].includes($('eltType').value)) $('eltPassageInput').value = joined;
      else $('eltVocabInput').value = joined.split('\n').slice(0, 12).join('\n');
      renderEltPreview();
    };
    $('btnMineVocab').onclick = mineVocabFromDeck;
    $('btnUseMined').onclick = () => {
      const picked = $$('[data-mv-idx]', $('minedVocabList'))
        .filter((ch) => ch.checked)
        .map((ch) => state.minedVocab[+ch.dataset.mvIdx].word);
      if (!picked.length) return;
      $('eltVocabInput').value = picked.map((w) => `${w} | definition or example`).join('\n');
      renderEltPreview();
      toast(`Loaded ${picked.length} mined words into worksheet!`, 'success');
    };
    $('btnEltPreview').onclick = () => { renderEltPreview(); playSfx('click'); };
    $('btnEltPrint').onclick = () => { renderEltPreview(); window.print(); };
    $('btnEltDownloadPdf').onclick = async () => {
      renderEltPreview();
      const b = await buildWorksheetPdfBytes();
      if (!b) return;
      const fn = `klasskit-${$('eltType').value}-worksheet.pdf`;
      downloadBlob(new Blob([b], { type: 'application/pdf' }), fn);
      recordExportHistory(fn, b, currentWorksheetData?.sheets?.length || 1);
      playSfx('success');
      toast(`Downloaded ${fn}!`, 'success');
    };
    $('btnEltAppendDeck').onclick = async () => {
      renderEltPreview();
      const b = await buildWorksheetPdfBytes();
      if (!b) return;
      await registerPdfBytes(b, `ELT-${$('eltType').value}.pdf`, false);
      pushHistory(); renderAllAfterDeckChange(); toast('Added worksheet PDF to Organizer deck!', 'success'); playSfx('success');
    };

    // Workspace 7: Export, Presets & Recipes
    $$('.preset-btn').forEach((btn) => { btn.onclick = () => applyTeacherPreset(btn.dataset.preset, true); });
    $('btnMasterExport').onclick = triggerMasterExport;
    $('expFilename').oninput = scheduleSaveSettings;
    $('btnSaveRecipe').onclick = () => {
      const recipe = {
        version: 1,
        layout: getLayoutConfig(),
        geom: { normSize: $('normSize').value, normNoteSide: $('normNoteSide').value, crop: $('cropMarginPt').value, add: $('addMarginPt').value, mirror: $('mirrorGutter').checked },
        meta: { title: $('metaTitle').value, author: $('metaAuthor').value, subject: $('metaSubject').value, keywords: $('metaKeywords').value },
        filename: $('expFilename').value
      };
      downloadBlob(new Blob([JSON.stringify(recipe, null, 2)], { type: 'application/json' }), 'klasskit-pdf-recipe.json');
      toast('Saved reusable recipe JSON!', 'success');
    };
    $('btnLoadRecipe').onclick = () => $('recipeFileInput').click();
    $('recipeFileInput').onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const rec = JSON.parse(await f.text());
        if (rec.layout) {
          const L = rec.layout;
          $('hfEnabled').checked = !!L.hfEnabled; $('hfNameBar').checked = !!L.hfNameBar;
          $('hfTopL').value = L.hfTopL || ''; $('hfTopC').value = L.hfTopC || ''; $('hfTopR').value = L.hfTopR || '';
          $('hfBotL').value = L.hfBotL || ''; $('hfBotC').value = L.hfBotC || ''; $('hfBotR').value = L.hfBotR || '';
          if (L.hfSize != null) $('hfSize').value = L.hfSize;
          if (L.hfColor) $('hfColor').value = L.hfColor;
          if (L.hfRule != null) $('hfRule').checked = !!L.hfRule;
          $('pgNumEnabled').checked = !!L.pgEnabled; $('pgNumFormat').value = L.pgFormat || 'Page {n} of {total}';
          if (L.pgPos) $('pgNumPos').value = L.pgPos;
          if (L.pgStart != null) $('pgNumStart').value = L.pgStart;
          if (L.pgBatesPrefix != null) $('pgBatesPrefix').value = L.pgBatesPrefix;
          if (L.pgSize != null) $('pgNumSize').value = L.pgSize;
          if (L.pgColor) $('pgNumColor').value = L.pgColor;
          if (L.pgSkipFirst != null) $('pgSkipFirst').checked = !!L.pgSkipFirst;
          if (L.pgBadge != null) $('pgBadge').checked = !!L.pgBadge;
          $('wmEnabled').checked = !!L.wmEnabled; $('wmText').value = L.wmText || 'SAMPLE';
          if (L.wmMode) $('wmMode').value = L.wmMode;
          if (L.wmPages) $('wmPages').value = L.wmPages;
          if (L.wmSize != null) $('wmSize').value = L.wmSize;
          if (L.wmOpacity != null) $('wmOpacity').value = Math.round(L.wmOpacity <= 1 ? L.wmOpacity * 100 : L.wmOpacity);
          if (L.wmAngle != null) $('wmAngle').value = L.wmAngle;
          if (L.wmColor) $('wmColor').value = L.wmColor;
          $('impMode').value = L.impMode || '1up';
          if (L.impSheetSize) $('impSheetSize').value = L.impSheetSize;
          if (L.impMargin != null) $('impMargin').value = L.impMargin;
          if (L.impGap != null) $('impGap').value = L.impGap;
          if (L.impCutLines != null) $('impCutLines').checked = !!L.impCutLines;
          if (L.impLabels != null) $('impLabels').checked = !!L.impLabels;
          $('colorFilterMode').value = L.colorFilter || 'original';
        }
        if (rec.geom) {
          $('normSize').value = rec.geom.normSize || 'keep'; $('normNoteSide').value = rec.geom.normNoteSide || 'none';
          $('cropMarginPt').value = rec.geom.crop || 0; $('addMarginPt').value = rec.geom.add || 0;
          $('mirrorGutter').checked = !!rec.geom.mirror;
        }
        if (rec.meta) {
          $('metaTitle').value = rec.meta.title || '';
          $('metaAuthor').value = rec.meta.author || '';
          $('metaSubject').value = rec.meta.subject || '';
          $('metaKeywords').value = rec.meta.keywords || '';
          $('metaApply').checked = true;
        }
        if (rec.filename) $('expFilename').value = rec.filename;
        $('wmSizeVal').textContent = $('wmSize').value;
        $('wmOpVal').textContent = `${$('wmOpacity').value}%`;
        $('wmAngVal').textContent = `${$('wmAngle').value}°`;
        $('impMarginVal').textContent = `${$('impMargin').value} pt`;
        $('impGapVal').textContent = `${$('impGap').value} pt`;
        $('cropMarginVal').textContent = `${$('cropMarginPt').value} pt`;
        $('addMarginVal').textContent = `${$('addMarginPt').value} pt`;
        scheduleLayoutPreview();
        toast('Recipe loaded!', 'success');
      } catch (_) {
        toast('Invalid recipe JSON file.', 'error');
      }
      e.target.value = '';
    };

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      const inField = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName || '');
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey && !inField) { e.preventDefault(); doUndo(); }
      else if ((mod && e.key.toLowerCase() === 'y') || (mod && e.shiftKey && e.key.toLowerCase() === 'z')) {
        if (!inField) { e.preventDefault(); doRedo(); }
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault(); if (state.pages.length) triggerMasterExport();
      } else if (mod && e.key.toLowerCase() === 'a' && state.appMode === 'custom' && state.activeTab === 'organize' && !inField) {
        e.preventDefault(); state.pages.forEach((p) => { p.selected = true; }); renderOrganizeGrid(); updateHeaderStats();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && !inField && state.appMode === 'custom') {
        if (state.activeTab === 'organize' && state.pages.some((p) => p.selected)) {
          state.pages = state.pages.filter((p) => !p.selected); pushHistory(); renderAllAfterDeckChange(); playSfx('delete');
        } else if (state.activeTab === 'annotate' && state.selectedAnnotId) {
          $('btnDeleteSelectedAnnot').click();
        }
      } else if (!inField && state.appMode === 'custom' && state.activeTab === 'annotate') {
        if (e.key === '[' || e.key === 'ArrowLeft') $('annotPrev').click();
        if (e.key === ']' || e.key === 'ArrowRight') $('annotNext').click();
      } else if (!inField && state.appMode === 'quick') {
        if (e.key === 'ArrowLeft') $('quickPrevPage').click();
        if (e.key === 'ArrowRight') $('quickNextPage').click();
      }
    });

    // rAF-throttled Resize
    window.addEventListener('resize', () => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        if (state.appMode === 'quick') renderQuickPreview();
        else if (state.activeTab === 'annotate') renderAnnotatorPage();
      });
    });

    // Hash routing
    window.addEventListener('hashchange', () => {
      const h = window.location.hash.replace('#', '').toLowerCase();
      const route = HASH_ROUTES[h];
      if (!route) return;
      state.activeTab = route.tab;
      setAppMode('custom', false);
      switchTab(route.tab, false);
    });

    // Theme picker / cross-tab theme sync
    window.addEventListener('klasskit:theme-change', refreshLogo);

    // Clean teardown
    const cleanup = () => {
      flushLightSettings();
      if (quickRenderRaf) cancelAnimationFrame(quickRenderRaf);
      if (layoutRaf) cancelAnimationFrame(layoutRaf);
      if (mdRaf) cancelAnimationFrame(mdRaf);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      if (diffRaf) cancelAnimationFrame(diffRaf);
      destroySourceDocs();
      clearThumbCache();
      clearExportHistoryUrls();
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
    populateQuickActions();
    renderStampPresets();
    initAnnotDrawEvents();
    initSignatureStudio();
    renderI2PList();
    renderLayoutPreview();
    renderMarkdownPreview();
    bindEvents();

    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) applyLightSettings(JSON.parse(raw));
    } catch (_) {}

    await loadSavedSignatures();

    // Check PDF engines; gracefully show notice if stubbed/offline
    if (!hasFullPDFLib() || !hasFullPDFJS()) {
      const missing = [];
      if (!hasFullPDFLib()) missing.push('pdf-lib');
      if (!hasFullPDFJS()) missing.push('PDF.js');
      if (!hasFullJSZip()) missing.push('JSZip');
      if (missing.length) {
        const b = $('cdnBanner');
        b.textContent = `Offline / CDN notice: ${missing.join(', ')} unavailable — full PDF processing requires external libraries.`;
        b.classList.remove('hidden');
      }
    } else {
      await generateDemoPack();
    }

    // Route determination: hash opens Custom directly; else saved pref; default Quick
    const hashKey = window.location.hash.replace('#', '').toLowerCase();
    const route = HASH_ROUTES[hashKey];
    let savedMode = null;
    try { savedMode = localStorage.getItem(MODE_KEY); } catch (_) {}

    if (route) {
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

  window.__psDebug = {
    getState: () => ({
      appMode: state.appMode,
      activeTab: state.activeTab,
      pageCount: state.pages.length,
      sourceCount: state.sourceOrder.length
    })
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
