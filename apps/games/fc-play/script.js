/* ============================================================
   Flashcard Displayer (fc-play) — Main Application Script
   ============================================================ */

const APP_SLUG = 'fc-play';
const MODE_STORAGE_KEY = 'kk_fc-play_mode';
const SFX_STORAGE_KEY = 'kk_fc-play_muted';
const THEME_STORAGE_KEY = 'theme_fc-play';

const appState = {
  data: {
    name: '',
    cards: [], // [{id, type:'word'|'img', label, src?, hidden, posX, posY, rot}]
    viewMode: 'spread',
    cardSize: 140,
    cardLayout: 'portrait',
    showCaptions: true,
    nextId: 1
  },
  activeId: null,
  mode: 'quick', // 'quick' | 'custom'
  muted: false
};

// ============================================================
// BROADCAST CHANNEL (Student View Sync)
// ============================================================
const BROADCAST_CHANNEL = 'fc-play-sync';
const IS_PLAYER_WINDOW = new URLSearchParams(location.search).has('player');
const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(BROADCAST_CHANNEL) : null;

let _broadcastThrottle = null;
let _lastBroadcastTime = 0;
const _cardSrcCacheSent = new Set();
let _playerSuppressBroadcast = false;

// Backward-compatible global aliases
Object.defineProperty(window, 'cards', {
  get() { return appState.data.cards; },
  set(v) { appState.data.cards = v; }
});
Object.defineProperty(window, 'viewMode', {
  get() { return appState.data.viewMode; },
  set(v) { appState.data.viewMode = v; }
});
Object.defineProperty(window, 'cardSize', {
  get() { return appState.data.cardSize; },
  set(v) { appState.data.cardSize = v; }
});
Object.defineProperty(window, 'cardLayout', {
  get() { return appState.data.cardLayout; },
  set(v) { appState.data.cardLayout = v; }
});
Object.defineProperty(window, 'nextId', {
  get() { return appState.data.nextId; },
  set(v) { appState.data.nextId = v; }
});

let focusedId = null;
let leftOpen = true;
let rightOpen = true;

// ============================================================
// STORAGE & INDEXEDDB IMAGE CACHE
// ============================================================
const SESSION_KEY = 'flashcard_displayer_session';
const LIBRARY_KEY = 'flashcard_displayer_library_v2';

const FC_IMG_DB_NAME = 'KlassKitFcPlayImgDB';
const FC_IMG_DB_VERSION = 1;
const FC_IMG_STORE = 'local_images';
const FC_IDB_PREFIX = 'kk_idb_img:';
let _fcImgDBPromise = null;
const _fcRefToData = new Map();
const _fcDataToRef = new Map();
let _fcSetsLib = null;
let _fcIsHydrating = false;
let _fcHydrateSeq = 0;
let _bulkImportModal = null;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

function showToast(msg, type = 'info') {
  if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
    window.KlassKitModalToast.toast(msg, type);
    return;
  }
  const c = document.getElementById('toast-container');
  if (!c) return;
  const t = document.createElement('div');
  t.className = 'px-4 py-2.5 rounded-xl border-2 border-line bg-card text-ink shadow-hard-sm font-heading font-bold text-sm pointer-events-auto';
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => t.remove(), 2400);
}

// ============================================================
// WEB AUDIO SFX (Zero external dependencies)
// ============================================================
let _audioCtx = null;
function getAudioCtx() {
  if (_audioCtx) return _audioCtx;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  _audioCtx = new Ctx();
  return _audioCtx;
}

function playSfx(kind) {
  if (appState.muted || IS_PLAYER_WINDOW) return;
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'add') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (kind === 'flip') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(480, now + 0.07);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (kind === 'focus') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.12);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (kind === 'shuffle') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.linearRampToValueAtTime(420, now + 0.09);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.start(now);
      osc.stop(now + 0.11);
    } else if (kind === 'remove') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.09);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.1);
    }
  } catch (_) {}
}

function toggleSfx() {
  appState.muted = !appState.muted;
  localStorage.setItem(SFX_STORAGE_KEY, appState.muted ? '1' : '0');
  updateSfxButton();
  showToast(appState.muted ? 'Sound effects muted' : 'Sound effects on', 'info');
}

function updateSfxButton() {
  const icon = document.getElementById('sfx-icon');
  if (!icon) return;
  icon.setAttribute('data-lucide', appState.muted ? 'volume-x' : 'volume-2');
  refreshIcons();
}

// ============================================================
// INDEXEDDB IMAGE STORE
// ============================================================
function openFcImgDB() {
  if (_fcImgDBPromise) return _fcImgDBPromise;
  _fcImgDBPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') { resolve(null); return; }
    try {
      const req = indexedDB.open(FC_IMG_DB_NAME, FC_IMG_DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(FC_IMG_STORE)) {
          db.createObjectStore(FC_IMG_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (_) {
      resolve(null);
    }
  });
  return _fcImgDBPromise;
}

function putFcImgRecord(id, dataUrl) {
  openFcImgDB().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(FC_IMG_STORE, 'readwrite');
      tx.objectStore(FC_IMG_STORE).put({ id, dataUrl, updatedAt: Date.now() });
    } catch (_) {}
  });
}

function getFcImgRecord(id) {
  return openFcImgDB().then((db) => {
    if (!db) return '';
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(FC_IMG_STORE, 'readonly');
        const req = tx.objectStore(FC_IMG_STORE).get(id);
        req.onsuccess = () => resolve((req.result && req.result.dataUrl) || '');
        req.onerror = () => resolve('');
      } catch (_) {
        resolve('');
      }
    });
  });
}

function externalizeFcImg(val) {
  if (typeof val !== 'string' || !val) return val || '';
  if (val.startsWith('data:')) {
    const existing = _fcDataToRef.get(val);
    if (existing) return existing;
    const ref = FC_IDB_PREFIX + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    _fcDataToRef.set(val, ref);
    _fcRefToData.set(ref, val);
    putFcImgRecord(ref, val);
    return ref;
  }
  return val;
}

async function hydrateFcImg(val) {
  if (typeof val !== 'string' || !val) return '';
  if (val.startsWith('data:')) {
    externalizeFcImg(val);
    return val;
  }
  if (!val.startsWith(FC_IDB_PREFIX)) return val;
  const cached = _fcRefToData.get(val);
  if (cached) return cached;
  const fromDb = await getFcImgRecord(val);
  if (fromDb) {
    _fcRefToData.set(val, fromDb);
    _fcDataToRef.set(fromDb, val);
  }
  return fromDb || '';
}

function externalizeFcCard(c) {
  if (!c || typeof c !== 'object') return c;
  let src = c.src;
  if (typeof src === 'string' && src.startsWith('data:')) {
    src = externalizeFcImg(src);
  } else if (!src && c._idbRef) {
    src = c._idbRef;
  }
  return {
    id: c.id,
    type: c.type || 'word',
    label: c.label || '',
    src: src || null,
    hidden: Boolean(c.hidden),
    posX: Number(c.posX) || 0,
    posY: Number(c.posY) || 0,
    rot: Number(c.rot) || 0
  };
}

function externalizeFcCards(list) {
  return Array.isArray(list) ? list.map(externalizeFcCard) : [];
}

async function hydrateFcCards(list) {
  if (!Array.isArray(list)) return [];
  return Promise.all(list.map(async (c) => {
    if (!c || typeof c !== 'object') return c;
    let src = c.src;
    if (typeof src === 'string' && src.startsWith(FC_IDB_PREFIX)) {
      src = (await hydrateFcImg(src)) || '';
    }
    return {
      id: c.id,
      type: c.type || 'word',
      label: c.label || '',
      src: src || null,
      hidden: Boolean(c.hidden),
      posX: Number(c.posX) || 0,
      posY: Number(c.posY) || 0,
      rot: Number(c.rot) || 0
    };
  }));
}

function collectFcMediaUrls(obj) {
  const urls = [];
  const cardsList = Array.isArray(obj) ? obj : (obj && Array.isArray(obj.cards) ? obj.cards : []);
  cardsList.forEach((c) => {
    if (c && c.type === 'img' && typeof c.src === 'string' && c.src.includes('klasskit-media')) {
      urls.push(c.src);
    }
  });
  return urls;
}

function getAllReferencedFcMediaUrls(excludeSetId) {
  const refs = new Set();
  if (_fcSetsLib) {
    _fcSetsLib.getSets().forEach((s) => {
      if (!s || (excludeSetId != null && s.id === excludeSetId)) return;
      collectFcMediaUrls(s).forEach((u) => refs.add(u));
    });
  }
  collectFcMediaUrls(cards).forEach((u) => refs.add(u));
  return refs;
}

function cleanupOrphanedFcMedia(candidateUrls, excludeSetId) {
  if (!Array.isArray(candidateUrls) || candidateUrls.length === 0 || typeof deleteMediaFromUrl !== 'function') return;
  const stillReferenced = getAllReferencedFcMediaUrls(excludeSetId);
  Array.from(new Set(candidateUrls)).forEach((url) => {
    if (url && url.includes('klasskit-media') && !stillReferenced.has(url)) {
      deleteMediaFromUrl(url).catch((e) => console.warn('Cloud media delete failed:', e));
    }
  });
}

// ============================================================
// INIT
// ============================================================
window.addEventListener('DOMContentLoaded', async () => {
  // Migrate legacy theme key if needed
  const legacyTheme = localStorage.getItem('fcd_theme');
  if (legacyTheme && !localStorage.getItem(THEME_STORAGE_KEY)) {
    localStorage.setItem(THEME_STORAGE_KEY, legacyTheme);
    document.documentElement.classList.toggle('dark', legacyTheme === 'dark');
  }

  appState.muted = localStorage.getItem(SFX_STORAGE_KEY) === '1';
  updateSfxButton();
  refreshIcons();

  if (IS_PLAYER_WINDOW) {
    document.documentElement.classList.add('player-mode');
    document.title = 'Student View | Flashcard Displayer';
    document.getElementById('topBar')?.classList.add('hidden');
    document.getElementById('left-panel')?.classList.add('hidden');
    document.getElementById('right-panel')?.classList.add('hidden');
    document.getElementById('quick-dock')?.classList.add('hidden');
    document.getElementById('left-toggle-btn')?.classList.add('hidden');
    document.getElementById('right-toggle-btn')?.classList.add('hidden');
    document.getElementById('player-toolbar')?.classList.remove('hidden');

    const loadingEl = document.createElement('div');
    loadingEl.id = 'player-loading';
    loadingEl.className = 'fixed top-4 right-4 z-[9999] flex items-center gap-2 px-4 py-2 bg-card border-2 border-line rounded-full shadow-hard-sm';
    loadingEl.innerHTML = `
      <div class="w-4 h-4 border-2 border-blue/30 border-t-blue rounded-full animate-spin"></div>
      <span class="font-heading font-bold text-xs text-ink-muted uppercase tracking-widest">Connecting to teacher...</span>`;
    document.body.appendChild(loadingEl);
    window._playerLoadingEl = loadingEl;

    const ping = () => bc?.postMessage({ type: 'player-ready' });
    ping();
    window._playerRetryInterval = setInterval(ping, 2000);
    return;
  }

  // Host window
  if (typeof requireAuth === 'function') {
    await requireAuth();
  }
  await initApp();
  mountThemePicker();
  setupDragDrop();

  const savedMode = localStorage.getItem(MODE_STORAGE_KEY);
  setAppMode(savedMode === 'custom' ? 'custom' : 'quick', { skipSave: true });
  render();

  if (bc) {
    bc.onmessage = (evt) => {
      if (evt.data?.type === 'player-ready') broadcastFullState();
    };
  }

  document.getElementById('btn-open-player')?.addEventListener('click', () => {
    if (window.KlassKitStudentView) {
      window.KlassKitStudentView.broadcast({
        appId: 'fc-play',
        appTitle: 'Flashcard Play',
        url: location.href
      });
      return;
    }
    window.open(
      location.pathname + '?player=1',
      'fc-play-student-view',
      'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no'
    );
  });
});

// ============================================================
// QUICK / CUSTOM MODE
// ============================================================
function setAppMode(mode, options = {}) {
  if (IS_PLAYER_WINDOW) return;
  const next = mode === 'custom' ? 'custom' : 'quick';
  appState.mode = next;
  if (!options.skipSave) {
    localStorage.setItem(MODE_STORAGE_KEY, next);
  }

  const isCustom = next === 'custom';
  const btnQuick = document.getElementById('btn-mode-quick');
  const btnCustom = document.getElementById('btn-mode-custom');
  if (btnQuick && btnCustom) {
    btnQuick.className = isCustom
      ? 'px-3 py-1 rounded-lg font-heading font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer text-ink-muted hover:text-ink'
      : 'px-3 py-1 rounded-lg font-heading font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer bg-blue text-on-blue shadow-hard-xs';
    btnCustom.className = isCustom
      ? 'px-3 py-1 rounded-lg font-heading font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer bg-blue text-on-blue shadow-hard-xs'
      : 'px-3 py-1 rounded-lg font-heading font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer text-ink-muted hover:text-ink';
  }

  document.getElementById('left-panel')?.classList.toggle('hidden', !isCustom);
  document.getElementById('right-panel')?.classList.toggle('hidden', !isCustom);
  document.getElementById('left-toggle-btn')?.classList.toggle('hidden', !isCustom);
  document.getElementById('right-toggle-btn')?.classList.toggle('hidden', !isCustom);
  document.getElementById('quick-dock')?.classList.toggle('hidden', isCustom);

  if (viewMode === 'grid') {
    setTimeout(renderGrid, 60);
  }
  refreshIcons();
}

// ============================================================
// WORKSPACE SYNC & SETS LIBRARY
// ============================================================
function normalizeFcWorkspace(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const list = Array.isArray(src.cards) ? src.cards : (Array.isArray(raw) ? raw : []);
  const extCards = externalizeFcCards(list);
  const maxCardId = extCards.reduce((m, c) => Math.max(m, Number(c?.id) || 0), 0);
  return {
    name: typeof src.name === 'string' ? src.name : '',
    cards: extCards,
    viewMode: src.viewMode === 'grid' ? 'grid' : 'spread',
    cardSize: Number(src.cardSize) || 140,
    cardLayout: src.cardLayout === 'landscape' ? 'landscape' : 'portrait',
    showCaptions: src.showCaptions !== false,
    nextId: Math.max(Number(src.nextId) || 1, maxCardId + 1)
  };
}

function applyFcWorkspaceSync(wsData, ctx) {
  const norm = normalizeFcWorkspace(wsData);
  const mySeq = ++_fcHydrateSeq;
  _fcIsHydrating = true;
  try {
    unfocusCard();
    focusedId = null;
    appState.activeId = _fcSetsLib ? _fcSetsLib.getActiveId() : null;
    appState.data = {
      name: _fcSetsLib && _fcSetsLib.getActiveTitle() ? _fcSetsLib.getActiveTitle() : (norm.name || ''),
      cards: norm.cards.map((c) => {
        if (typeof c.src === 'string' && c.src.startsWith(FC_IDB_PREFIX)) {
          return { ...c, src: _fcRefToData.get(c.src) || '', _idbRef: c.src };
        }
        return c;
      }),
      viewMode: norm.viewMode,
      cardSize: norm.cardSize,
      cardLayout: norm.cardLayout,
      showCaptions: norm.showCaptions,
      nextId: norm.nextId
    };
    syncControlsToState();
    if (!ctx || ctx.source !== 'init') {
      render();
      broadcastFullState();
    }
  } finally {
    _fcIsHydrating = false;
  }

  const hasIdbRefs = norm.cards.some((c) => typeof c.src === 'string' && c.src.startsWith(FC_IDB_PREFIX));
  if (hasIdbRefs) {
    hydrateFcCards(norm.cards).then((hydrated) => {
      if (mySeq !== _fcHydrateSeq) return;
      _fcIsHydrating = true;
      try {
        appState.data.cards = hydrated;
        render();
        broadcastFullState();
      } finally {
        _fcIsHydrating = false;
      }
    });
  }
}

function syncControlsToState() {
  const slider = document.getElementById('size-slider');
  const sizeLabel = document.getElementById('size-label');
  const capToggle = document.getElementById('toggle-captions');
  if (slider) slider.value = appState.data.cardSize;
  if (sizeLabel) sizeLabel.textContent = appState.data.cardSize + 'px';
  if (capToggle) capToggle.checked = appState.data.showCaptions !== false;
  updateLayoutButtons();
  updateActiveIndicator();
}

function createFcSetsLibrary() {
  if (!window.KlassKitSets || IS_PLAYER_WINDOW) return null;
  return window.KlassKitSets.create({
    id: 'fc-play',
    appId: 'fc-play',
    title: 'Flashcard Library',
    accentColor: 'blue',
    unitLabel: 'card',
    unitLabelPlural: 'cards',
    untitledLabel: 'Untitled Set',
    unsavedSessionLabel: 'Unsaved Flashcards',
    mountBar: '#sets-library-slot',
    enableCtrlS: true,
    storageKey: 'kk_fc_play_workspace_v1',
    libraryKey: 'kk_fc_play_sets_v1',
    metaKey: 'kk_fc_play_meta_v1',
    cloudToolKey: LIBRARY_KEY,
    useToolSetsTable: true,
    prepareCloudSet: (s) => ({
      ...s,
      cards: normalizeFcWorkspace(s).cards
    }),
    hydrateCloudSet: (s) => {
      const norm = normalizeFcWorkspace(s);
      return {
        ...s,
        cards: norm.cards,
        viewMode: norm.viewMode,
        cardSize: norm.cardSize,
        cardLayout: norm.cardLayout,
        showCaptions: norm.showCaptions,
        nextId: norm.nextId
      };
    },
    onToast: (msg, type) => showToast(msg, type === 'error' ? 'error' : type === 'success' ? 'success' : 'info'),
    onStateChange: ({ currentId, currentTitle }) => {
      appState.activeId = currentId || null;
      appState.data.name = currentTitle || '';
      updateActiveIndicator();
    },
    getWorkspace: () => ({
      name: appState.data.name || '',
      cards: externalizeFcCards(appState.data.cards),
      viewMode: appState.data.viewMode || 'spread',
      cardSize: appState.data.cardSize || 140,
      cardLayout: appState.data.cardLayout || 'portrait',
      showCaptions: appState.data.showCaptions !== false,
      nextId: appState.data.nextId || 1
    }),
    applyWorkspace: (wsData, ctx) => applyFcWorkspaceSync(wsData, ctx),
    createBlankWorkspace: () => {
      applyFcWorkspaceSync({
        name: '',
        cards: [],
        viewMode: appState.data.viewMode || 'spread',
        cardSize: appState.data.cardSize || 140,
        cardLayout: appState.data.cardLayout || 'portrait',
        showCaptions: appState.data.showCaptions !== false,
        nextId: 1
      }, { source: 'blank' });
    },
    isWorkspacePristine: (ws) => normalizeFcWorkspace(ws).cards.length === 0,
    serializeSet: (payload, title) => {
      const norm = normalizeFcWorkspace(payload);
      return {
        title,
        cards: norm.cards,
        viewMode: norm.viewMode,
        cardSize: norm.cardSize,
        cardLayout: norm.cardLayout,
        showCaptions: norm.showCaptions,
        nextId: norm.nextId
      };
    },
    deserializeSet: (rec) => normalizeFcWorkspace(rec),
    getSetMeta: (rec) => {
      const len = Array.isArray(rec?.cards) ? rec.cards.length : 0;
      return len === 1 ? '1 card' : `${len} cards`;
    },
    exportSetPayload: (rawOrWs, title) => {
      const norm = normalizeFcWorkspace(rawOrWs);
      const exportCards = norm.cards.map((c) => {
        if (typeof c.src === 'string' && c.src.startsWith(FC_IDB_PREFIX) && _fcRefToData.has(c.src)) {
          return { ...c, src: _fcRefToData.get(c.src) };
        }
        return c;
      });
      return {
        app: 'klasskit-fc-play',
        version: 2,
        title,
        viewMode: norm.viewMode,
        cardSize: norm.cardSize,
        cardLayout: norm.cardLayout,
        showCaptions: norm.showCaptions,
        nextId: norm.nextId,
        cards: exportCards
      };
    },
    importSetPayload: (parsed) => {
      if (!parsed || typeof parsed !== 'object') {
        showToast('This backup file is not valid', 'error');
        return false;
      }
      const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.cards) ? parsed.cards : null);
      if (!list) {
        showToast('Invalid Flashcards backup file', 'error');
        return false;
      }
      applyFcWorkspaceSync(normalizeFcWorkspace(parsed), { source: 'import-json' });
      return {
        title: String((!Array.isArray(parsed) && (parsed.title || parsed.name)) || 'Imported Flashcards').trim() || 'Imported Flashcards'
      };
    },
    legacyImport: ({ currentSets, currentWorkspace, deletedIds }) => {
      const delMap = deletedIds || {};
      const existing = Array.isArray(currentSets) ? currentSets : [];
      const imported = [];
      let workspaceUpdate = null;

      try {
        const rawLib = localStorage.getItem(LIBRARY_KEY);
        if (rawLib) {
          const parsedLib = JSON.parse(rawLib);
          if (Array.isArray(parsedLib)) {
            parsedLib.forEach((item, idx) => {
              if (!item || typeof item !== 'object') return;
              const legId = 'legacy_fc_' + (item.id != null ? item.id : idx);
              if (delMap[legId] || existing.some((cs) => cs.id === legId)) return;
              const norm = normalizeFcWorkspace(item);
              imported.push({
                id: legId,
                title: String(item.name || item.title || 'Saved Set').trim() || 'Saved Set',
                cards: norm.cards,
                viewMode: norm.viewMode,
                cardSize: norm.cardSize,
                cardLayout: norm.cardLayout,
                showCaptions: norm.showCaptions,
                nextId: norm.nextId,
                createdAt: Number(item.createdAt) || Date.now(),
                updatedAt: Number(item.lastUsed || item.createdAt) || Date.now(),
                lastUsed: Number(item.lastUsed) || 0,
                usageCount: Number(item.usageCount) || 0
              });
            });
          }
        }
      } catch (_) {}

      const curNorm = normalizeFcWorkspace(currentWorkspace);
      if (curNorm.cards.length === 0) {
        try {
          const rawSess = localStorage.getItem(SESSION_KEY) || localStorage.getItem('flashcard_displayer_v1');
          if (rawSess) {
            const sessNorm = normalizeFcWorkspace(JSON.parse(rawSess));
            if (sessNorm.cards.length > 0) workspaceUpdate = sessNorm;
          }
        } catch (_) {}
      }

      if (imported.length === 0 && !workspaceUpdate) return null;
      return { sets: imported, workspace: workspaceUpdate };
    },
    parseCloudPayload: (raw) => {
      if (!raw) return null;
      if (Array.isArray(raw)) {
        const sets = raw.map((item, idx) => {
          if (!item || typeof item !== 'object') return null;
          const legId = item.id != null && String(item.id).startsWith('legacy_fc_') ? String(item.id) : 'legacy_fc_' + (item.id != null ? item.id : idx);
          const norm = normalizeFcWorkspace(item);
          return {
            id: legId,
            title: String(item.name || item.title || 'Saved Set').trim() || 'Saved Set',
            cards: norm.cards,
            viewMode: norm.viewMode,
            cardSize: norm.cardSize,
            cardLayout: norm.cardLayout,
            showCaptions: norm.showCaptions,
            nextId: norm.nextId,
            createdAt: Number(item.createdAt) || Date.now(),
            updatedAt: Number(item.lastUsed || item.createdAt) || Date.now()
          };
        }).filter(Boolean);
        return { sets, deletedIds: {}, meta: null, workspace: null };
      }
      if (typeof raw !== 'object') return null;
      const sets = Array.isArray(raw.sets)
        ? raw.sets.map((s) => {
            const norm = normalizeFcWorkspace(s);
            return { ...s, cards: norm.cards, viewMode: norm.viewMode, cardSize: norm.cardSize, cardLayout: norm.cardLayout, showCaptions: norm.showCaptions, nextId: norm.nextId };
          })
        : [];
      return {
        sets,
        deletedIds: raw.deletedIds && typeof raw.deletedIds === 'object' ? raw.deletedIds : {},
        meta: raw.meta || (raw.activeSetId ? { id: raw.activeSetId } : null),
        workspace: raw.workspace ? normalizeFcWorkspace(raw.workspace) : null
      };
    },
    buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
      const ws = normalizeFcWorkspace(workspace);
      if (useToolSetsTable) {
        return { workspace: ws, meta: meta || null, activeSetId: meta?.id || null, deletedIds: deletedIds || {}, v: 2 };
      }
      const cleanSets = (Array.isArray(sets) ? sets : []).map((s) => ({ ...s, cards: normalizeFcWorkspace(s).cards }));
      return { sets: cleanSets, workspace: ws, meta: meta || null, activeSetId: meta?.id || null, deletedIds: deletedIds || {}, v: 2 };
    },
    cloudAdapter: {
      deleteSet: async (id, rec) => {
        cleanupOrphanedFcMedia(collectFcMediaUrls(rec), id);
      }
    }
  });
}

async function initApp() {
  await openFcImgDB();
  _fcSetsLib = createFcSetsLibrary();
  if (_fcSetsLib) {
    _fcSetsLib.initLocal();
    await _fcSetsLib.runLegacyImport();
    _fcSetsLib.renderBar();
    await _fcSetsLib.syncFromCloud();
  }
  syncControlsToState();
}

function saveState() {
  if (!_fcIsHydrating && _fcSetsLib) {
    _fcSetsLib.markDirty({ syncBar: true });
  }
  broadcastState();
}

// ============================================================
// BROADCAST — Host Side
// ============================================================
function broadcastState(options = {}) {
  if (!bc || IS_PLAYER_WINDOW) return;
  const now = performance.now();
  const minInterval = options.immediate ? 0 : 16;
  if (_broadcastThrottle) clearTimeout(_broadcastThrottle);
  const doBroadcast = () => {
    _lastBroadcastTime = performance.now();
    _performBroadcast();
  };
  const elapsed = now - _lastBroadcastTime;
  if (elapsed >= minInterval) doBroadcast();
  else _broadcastThrottle = setTimeout(doBroadcast, minInterval - elapsed);
}

function _performBroadcast() {
  const cardPayload = appState.data.cards.map(c => {
    const isNew = !_cardSrcCacheSent.has(c.id);
    if (isNew && c.src) _cardSrcCacheSent.add(c.id);
    return {
      id: c.id,
      type: c.type,
      label: c.label,
      hidden: c.hidden,
      posX: c.posX,
      posY: c.posY,
      rot: c.rot,
      src: isNew ? c.src : undefined
    };
  });

  bc.postMessage({
    type: 'state-update',
    cards: cardPayload,
    viewMode: appState.data.viewMode,
    cardSize: appState.data.cardSize,
    cardLayout: appState.data.cardLayout,
    showCaptions: appState.data.showCaptions !== false,
    focusedId
  });
}

function broadcastFullState() {
  _cardSrcCacheSent.clear();
  broadcastState({ immediate: true });
}

function updateActiveIndicator() {
  const indicator = document.getElementById('active-indicator');
  const nameEl = document.getElementById('active-set-name');
  const subtitle = document.getElementById('default-subtitle');
  if (!indicator || !nameEl || !subtitle) return;

  if (appState.activeId && appState.data.name) {
    indicator.classList.remove('hidden');
    subtitle.classList.add('hidden');
    nameEl.textContent = appState.data.name;
  } else {
    indicator.classList.add('hidden');
    subtitle.classList.remove('hidden');
  }
}

// ============================================================
// ADDING CARDS & BULK IMPORT
// ============================================================
function addQuickInput() {
  const input = document.getElementById('quick-word-input');
  if (!input) return;
  const raw = input.value.trim();
  if (!raw) return;

  const items = raw.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
  if (!items.length) return;

  items.forEach(item => {
    const card = makeCard('word', item, null);
    cards.push(card);
    if (viewMode === 'spread') renderCardEl(card);
  });

  input.value = '';
  saveState();
  if (viewMode === 'grid') renderGrid();
  renderCardList();
  updateCount();
  updateEmptyState();
  playSfx('add');
  showToast(items.length === 1 ? `Added "${items[0]}"` : `Added ${items.length} cards`, 'success');
}

function addWord() {
  const input = document.getElementById('word-input');
  const val = input.value.trim();
  if (!val) return;
  const card = makeCard('word', val, null);
  cards.push(card);
  input.value = '';
  saveState();
  if (viewMode === 'spread') renderCardEl(card);
  else renderGrid();
  renderCardList();
  updateCount();
  updateEmptyState();
  playSfx('add');
  showToast(`Added "${val}"`, 'success');
}

function addBatch() {
  const ta = document.getElementById('batch-input');
  const lines = ta.value.split(/[\n,]+/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) return;
  lines.forEach(line => cards.push(makeCard('word', line, null)));
  ta.value = '';
  saveState();
  render();
  playSfx('add');
  showToast(`Added ${lines.length} card${lines.length > 1 ? 's' : ''}`, 'success');
}

function openBulkImport() {
  if (!window.KlassKitBulkImport) {
    showToast('Bulk Import is not available', 'error');
    return;
  }
  if (!_bulkImportModal) {
    _bulkImportModal = window.KlassKitBulkImport.create({
      title: 'Bulk Import Flashcards',
      subtitle: 'Paste a word list (one per line or comma-separated)',
      accentColor: 'blue',
      unitLabel: 'card',
      unitLabelPlural: 'cards',
      placeholder: 'Apple\nBanana\nCherry\nDragonfruit',
      template: 'Apple\nBanana\nCherry\nGrape\nMango\nOrange',
      parse: (text) => {
        const items = String(text || '')
          .split(/[\n,]+/)
          .map(s => s.trim())
          .filter(Boolean);
        return { items, count: items.length };
      },
      onImport: (result) => {
        const items = result?.items || [];
        if (!items.length) return;
        items.forEach(w => cards.push(makeCard('word', w, null)));
        saveState();
        render();
        playSfx('add');
        showToast(`Added ${items.length} flashcard${items.length > 1 ? 's' : ''}`, 'success');
      }
    });
  }
  _bulkImportModal.open();
}

function loadSampleDeck(pack) {
  const packs = {
    animals: ['Lion', 'Elephant', 'Giraffe', 'Penguin', 'Dolphin', 'Kangaroo', 'Octopus', 'Butterfly'],
    classroom: ['Pencil', 'Notebook', 'Backpack', 'Eraser', 'Scissors', 'Ruler', 'Whiteboard', 'Dictionary']
  };
  const words = packs[pack] || packs.animals;
  words.forEach(w => cards.push(makeCard('word', w, null)));
  saveState();
  render();
  playSfx('add');
  showToast(`Loaded ${words.length} sample cards`, 'success');
}

async function addImages(input) {
  const files = Array.from(input.files || []);
  if (!files.length) return;
  input.value = '';
  const fileCardPairs = [];

  for (const file of files) {
    const label = file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ');
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = e => resolve(e.target.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const card = makeCard('img', label, dataUrl);
      cards.push(card);
      fileCardPairs.push({ file, cardId: card.id });
    } catch (_) {
      showToast(`Failed to read ${file.name}`, 'error');
    }
  }

  saveState();
  render();
  if (fileCardPairs.length > 0) {
    playSfx('add');
    showToast(`Added ${fileCardPairs.length} picture${fileCardPairs.length > 1 ? 's' : ''}`, 'success');
  }

  // Background cloud upload
  if (typeof getUser === 'function' && typeof isSandbox === 'function') {
    const user = await getUser();
    if (!isSandbox() && user) {
      for (const { file, cardId } of fileCardPairs) {
        try {
          const meta = (typeof uploadMediaWithMeta === 'function')
            ? await uploadMediaWithMeta(file, APP_SLUG)
            : { url: await uploadMedia(file, APP_SLUG), ref: null };
          const card = cards.find(c => c.id === cardId);
          if (card) {
            card.src = meta.ref || meta.url;
            saveState();
            const img = document.querySelector(`[data-id="${cardId}"] img`);
            if (img && meta.url) img.src = meta.url;
          }
        } catch (err) {
          console.error('[Cloud] Upload failed for', file.name, err);
        }
      }
    }
  }
}

async function pickFromMediaLibrary() {
  if (!window.KlassKitMediaInput || typeof window.KlassKitMediaInput.pickFromLibrary !== 'function') return;
  try {
    const picked = await window.KlassKitMediaInput.pickFromLibrary({ title: 'Pick Flashcard Pictures', multiple: true });
    const refs = Array.isArray(picked) ? picked : (picked ? [picked] : []);
    if (refs.length === 0) return;
    refs.forEach((ref) => cards.push(makeCard('img', 'Picture', ref)));
    saveState();
    render();
    playSfx('add');
    showToast(`Added ${refs.length} picture${refs.length > 1 ? 's' : ''} from Media Library`, 'success');
  } catch (err) {
    showToast(err?.message || 'Could not open Media Library', 'error');
  }
}

function makeCard(type, label, src) {
  const { x, y } = randomPos();
  const rot = (Math.random() * 12 - 6).toFixed(2);
  return { id: nextId++, type, label, src, hidden: false, posX: x, posY: y, rot: parseFloat(rot) };
}

function randomPos() {
  const board = document.getElementById('board');
  const bw = (board && board.clientWidth) || (window.innerWidth - 300);
  const bh = (board && board.clientHeight) || (window.innerHeight - 160);
  const pad = 24;
  const bottomReserve = appState.mode === 'quick' && !IS_PLAYER_WINDOW ? 96 : 24;
  const { width: cw, height: ch } = getCardMaxDimensions();
  const maxX = Math.max(pad, bw - cw - pad);
  const maxY = Math.max(pad, bh - ch - bottomReserve);
  const x = pad + Math.random() * (maxX - pad);
  const y = pad + Math.random() * (maxY - pad);
  return { x: Math.max(pad, x), y: Math.max(pad, y) };
}

// ============================================================
// CARD ACTIONS
// ============================================================
async function editCardLabel(id) {
  const card = cards.find(c => c.id === id);
  if (!card || typeof showInputModal !== 'function') return;
  showInputModal({
    title: 'Edit Card Text',
    description: card.type === 'img' ? 'Update the caption shown on this picture card.' : 'Update the word on this flashcard.',
    placeholder: 'Enter word or caption...',
    defaultValue: card.label || '',
    confirmText: 'Save',
    icon: 'pencil',
    iconColor: 'blue',
    onConfirm: (val) => {
      const trimmed = String(val || '').trim();
      if (!trimmed) return;
      card.label = trimmed;
      saveState();
      render();
      if (focusedId === id) {
        focusedId = null;
        focusCard(id);
      }
      showToast('Card updated', 'success');
    }
  });
}

async function removeCard(id) {
  const card = cards.find(c => c.id === id);
  const cloudUrl = card && card.type === 'img' && card.src && card.src.includes('klasskit-media') ? card.src : null;

  if (focusedId === id) unfocusCard();

  const el = document.querySelector(`[data-id="${id}"]`);
  if (el) {
    el.classList.add('removing');
    setTimeout(() => el.remove(), 320);
  }
  cards = cards.filter(c => c.id !== id);
  saveState();
  renderCardList();
  updateCount();
  updateEmptyState();
  playSfx('remove');

  if (cloudUrl) cleanupOrphanedFcMedia([cloudUrl], null);
}

function toggleHide(id) {
  const card = cards.find(c => c.id === id);
  if (!card) return;
  card.hidden = !card.hidden;
  const el = document.querySelector(`[data-id="${id}"]`);
  if (el) {
    el.classList.toggle('hidden-card', card.hidden);
    el.querySelector('.hidden-badge')?.remove();
    if (card.hidden) {
      const badge = document.createElement('div');
      badge.className = 'hidden-badge';
      badge.innerHTML = `<i data-lucide="eye-off" class="w-2.5 h-2.5"></i> Hidden`;
      el.prepend(badge);
    }
  }
  const btn = el?.querySelector('.btn-hide');
  if (btn) btn.setAttribute('data-lucide', card.hidden ? 'eye' : 'eye-off');
  if (focusedId === id) updateSpotlightControls();
  updateQuickHideToggle();
  saveState();
  playSfx('flip');
  refreshIcons();
}

function toggleAllVisibility() {
  if (!cards.length) return;
  const anyVisible = cards.some(c => !c.hidden);
  if (anyVisible) hideAllCards();
  else showAllCards();
}

function hideAllCards() {
  if (!cards.length) return;
  cards.forEach(c => { c.hidden = true; });
  document.querySelectorAll('.fc-card').forEach(el => {
    el.classList.add('hidden-card');
    if (!el.querySelector('.hidden-badge')) {
      const badge = document.createElement('div');
      badge.className = 'hidden-badge';
      badge.innerHTML = `<i data-lucide="eye-off" class="w-2.5 h-2.5"></i> Hidden`;
      el.prepend(badge);
    }
  });
  document.querySelectorAll('.btn-hide').forEach(btn => btn.setAttribute('data-lucide', 'eye'));
  updateQuickHideToggle();
  if (focusedId !== null) updateSpotlightControls();
  saveState();
  playSfx('flip');
  refreshIcons();
  showToast('All cards hidden', 'info');
}

function showAllCards() {
  if (!cards.length) return;
  cards.forEach(c => { c.hidden = false; });
  document.querySelectorAll('.fc-card').forEach(el => {
    el.classList.remove('hidden-card');
    el.querySelector('.hidden-badge')?.remove();
  });
  document.querySelectorAll('.btn-hide').forEach(btn => btn.setAttribute('data-lucide', 'eye-off'));
  updateQuickHideToggle();
  if (focusedId !== null) updateSpotlightControls();
  saveState();
  playSfx('flip');
  refreshIcons();
  showToast('All cards revealed', 'success');
}

function updateQuickHideToggle() {
  const icon = document.getElementById('quick-hide-icon');
  if (!icon) return;
  const allHidden = cards.length > 0 && cards.every(c => c.hidden);
  icon.setAttribute('data-lucide', allHidden ? 'eye' : 'eye-off');
}

function shuffleCards() {
  if (!cards.length) return;
  cards.forEach(card => {
    const { x, y } = randomPos();
    const rot = (Math.random() * 14 - 7).toFixed(2);
    card.posX = x;
    card.posY = y;
    card.rot = parseFloat(rot);
    const el = document.querySelector(`[data-id="${card.id}"]`);
    if (el && viewMode === 'spread') {
      el.style.left = card.posX + 'px';
      el.style.top = card.posY + 'px';
      el.style.setProperty('--rot', card.rot + 'deg');
      el.style.transform = `rotate(${card.rot}deg)`;
    }
  });
  cards.sort(() => Math.random() - 0.5);
  if (viewMode === 'grid') renderGrid();
  renderCardList();
  saveState();
  playSfx('shuffle');
  showToast('Cards mixed up!', 'info');
}

function sortCards() {
  if (!cards.length) return;
  cards.sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
  if (viewMode === 'grid') {
    renderGrid();
  } else {
    const board = document.getElementById('board');
    const bw = board.clientWidth || 800;
    const { width: cw, height: ch } = getCardMaxDimensions();
    const cols = Math.max(1, Math.floor(bw / (cw + 28)));
    const padX = 28, padY = 28, gapX = 20, gapY = 20;
    cards.forEach((card, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      card.posX = padX + col * (cw + gapX) + (Math.random() * 6 - 3);
      card.posY = padY + row * (ch + gapY) + (Math.random() * 6 - 3);
      card.rot = parseFloat((Math.random() * 4 - 2).toFixed(2));
      const el = document.querySelector(`[data-id="${card.id}"]`);
      if (el) {
        el.style.left = card.posX + 'px';
        el.style.top = card.posY + 'px';
        el.style.setProperty('--rot', card.rot + 'deg');
        el.style.transform = `rotate(${card.rot}deg)`;
      }
    });
  }
  renderCardList();
  saveState();
  playSfx('shuffle');
  showToast('Sorted A–Z', 'info');
}

function pickRandomCard() {
  if (!cards.length) {
    showToast('Add some cards first!', 'warning');
    return;
  }
  const pool = cards.filter(c => !c.hidden && c.id !== focusedId);
  const candidates = pool.length ? pool : cards.filter(c => c.id !== focusedId);
  const chosen = candidates.length ? candidates[Math.floor(Math.random() * candidates.length)] : cards[0];
  if (chosen) focusCard(chosen.id);
}

async function clearAll() {
  if (!cards.length) return;
  const confirmed = await showConfirmModal('Clear all cards from the current board?', {
    title: 'Clear Board?',
    confirmText: 'Clear',
    cancelText: 'Keep',
    icon: 'rotate-ccw',
    iconColor: 'orange'
  });
  if (!confirmed) return;
  unfocusCard();

  const cloudUrls = cards
    .filter(c => c.type === 'img' && c.src && c.src.includes('klasskit-media'))
    .map(c => c.src);

  cards = [];
  saveState();
  render();
  playSfx('remove');
  showToast('Board cleared', 'info');
  cleanupOrphanedFcMedia(cloudUrls, null);
}

function updateCardSize(val) {
  cardSize = Math.min(260, Math.max(80, parseInt(val, 10) || 140));
  const slider = document.getElementById('size-slider');
  const label = document.getElementById('size-label');
  if (slider) slider.value = cardSize;
  if (label) label.textContent = cardSize + 'px';
  document.querySelectorAll('.fc-card').forEach(el => applyCardSize(el));
  saveState();
  if (viewMode === 'grid') renderGrid();
}

function stepCardSize(delta) {
  updateCardSize(cardSize + delta);
}

function toggleShowCaptions(checked) {
  appState.data.showCaptions = Boolean(checked);
  saveState();
  render();
}

function applyCardSize(el) {
  const isImg = el.dataset.type === 'img';
  if (cardLayout === 'landscape') {
    el.style.width = (isImg ? cardSize * 1.2 : cardSize * 1.15) + 'px';
    el.style.height = cardSize + 'px';
  } else {
    el.style.width = cardSize + 'px';
    el.style.height = (isImg ? cardSize * 1.2 : cardSize * 1.1) + 'px';
  }
  const label = el.querySelector('.card-label');
  if (label) label.style.fontSize = Math.max(11, cardSize * 0.14) + 'px';
}

// ============================================================
// SPOTLIGHT (FOCUS)
// ============================================================
function focusCard(id) {
  if (focusedId === id) { unfocusCard(); return; }
  if (focusedId !== null) unfocusCard(false);
  focusedId = id;
  const el = document.querySelector(`[data-id="${id}"]`);
  if (!el) return;
  el.classList.add('focused');
  const isImg = el.dataset.type === 'img';
  let w, h;
  if (cardLayout === 'landscape') {
    h = Math.min(300, window.innerHeight * 0.58);
    w = isImg ? h * 1.2 : h * 1.15;
  } else {
    w = Math.min(340, window.innerWidth * 0.8);
    h = isImg ? w * 1.2 : w * 0.9;
  }
  el.style.width = w + 'px';
  el.style.height = h + 'px';
  el.style.left = ((window.innerWidth - w) / 2) + 'px';
  el.style.top = ((window.innerHeight - h) / 2 - 20) + 'px';
  el.style.transform = 'rotate(0deg)';
  const label = el.querySelector('.card-label');
  if (label) label.style.fontSize = Math.max(16, Math.min(w, h) * 0.14) + 'px';

  document.getElementById('focus-overlay')?.classList.add('active');
  if (!IS_PLAYER_WINDOW) {
    document.getElementById('spotlight-controls')?.classList.add('active');
    updateSpotlightControls();
    playSfx('focus');
  }
  if (!_playerSuppressBroadcast) broadcastState({ immediate: true });
}

function unfocusCard(show = true) {
  const el = focusedId !== null ? document.querySelector(`[data-id="${focusedId}"]`) : null;
  if (el) {
    el.classList.remove('focused');
    const card = cards.find(c => c.id === focusedId);
    if (card) {
      applyCardSize(el);
      if (viewMode === 'spread') {
        el.style.left = card.posX + 'px';
        el.style.top = card.posY + 'px';
        el.style.transform = `rotate(${card.rot}deg)`;
      } else {
        el.style.left = '';
        el.style.top = '';
        el.style.transform = '';
      }
    }
  }
  focusedId = null;
  if (show) {
    document.getElementById('focus-overlay')?.classList.remove('active');
    document.getElementById('spotlight-controls')?.classList.remove('active');
  }
  if (!_playerSuppressBroadcast) broadcastState({ immediate: true });
}

function stepFocusedCard(dir) {
  if (!cards.length || focusedId === null) return;
  const idx = cards.findIndex(c => c.id === focusedId);
  if (idx === -1) return;
  const nextIdx = (idx + dir + cards.length) % cards.length;
  focusCard(cards[nextIdx].id);
}

function toggleFocusedCardHide() {
  if (focusedId === null) return;
  toggleHide(focusedId);
}

function updateSpotlightControls() {
  const card = cards.find(c => c.id === focusedId);
  const flipBtn = document.getElementById('spotlight-flip');
  const flipLabel = document.getElementById('spotlight-flip-label');
  if (!card || !flipBtn || !flipLabel) return;
  const icon = flipBtn.querySelector('i');
  if (card.hidden) {
    flipLabel.textContent = 'Reveal';
    if (icon) icon.setAttribute('data-lucide', 'eye');
  } else {
    flipLabel.textContent = 'Hide';
    if (icon) icon.setAttribute('data-lucide', 'eye-off');
  }
  refreshIcons();
}

// ============================================================
// RENDER
// ============================================================
function render() {
  if (viewMode === 'spread') renderSpread();
  else renderGrid();
  renderCardList();
  updateCount();
  updateEmptyState();
  updateViewButtons();
  updateQuickHideToggle();
  refreshIcons();
}

function renderSpread() {
  const board = document.getElementById('board');
  const gb = document.getElementById('grid-board');
  board.querySelectorAll('.fc-card').forEach(el => {
    if (el._dragCleanup) el._dragCleanup();
  });
  gb.classList.add('hidden');
  gb.style.display = 'none';
  board.classList.remove('hidden');
  board.style.display = '';
  board.innerHTML = '';
  cards.forEach(card => renderCardEl(card));
}

function renderGrid() {
  const board = document.getElementById('board');
  const gb = document.getElementById('grid-board');
  board.classList.add('hidden');
  board.style.display = 'none';
  gb.classList.remove('hidden');
  gb.style.display = 'grid';
  gb.innerHTML = '';
  const { width: cw } = getCardMaxDimensions();
  const cols = Math.max(1, Math.floor((gb.clientWidth || 800) / (cw + 24)));
  gb.style.gridTemplateColumns = `repeat(${cols}, ${cw}px)`;
  gb.style.justifyContent = 'center';
  gb.style.gap = '20px';

  cards.forEach(card => {
    const el = buildCardElement(card);
    el.style.position = 'relative';
    el.style.left = '';
    el.style.top = '';
    el.style.transform = '';
    gb.appendChild(el);
    if (card.type === 'img' && card.src && card.src.includes('klasskit-media') && typeof resolveMediaUrl === 'function') {
      resolveMediaUrl(card.src).then(url => {
        const img = el.querySelector('img');
        if (img && url) img.src = url;
      });
    }
  });
  refreshIcons();
}

function renderCardEl(card) {
  const el = buildCardElement(card);
  document.getElementById('board').appendChild(el);
  if (card.type === 'img' && card.src && card.src.includes('klasskit-media') && typeof resolveMediaUrl === 'function') {
    resolveMediaUrl(card.src).then(url => {
      const img = el.querySelector('img');
      if (img && url) img.src = url;
    });
  }
  requestAnimationFrame(() => el.classList.add('spawning'));
  refreshIcons();
}

function buildCardElement(card) {
  const isImg = card.type === 'img';
  const el = document.createElement('div');
  el.className = 'fc-card' + (card.hidden ? ' hidden-card' : '');
  el.dataset.id = card.id;
  el.dataset.type = card.type;

  if (viewMode === 'spread') {
    el.style.left = card.posX + 'px';
    el.style.top = card.posY + 'px';
    el.style.setProperty('--rot', card.rot + 'deg');
    el.style.transform = `rotate(${card.rot}deg)`;
    el.style.zIndex = Math.floor(Math.random() * 50 + 10);
  }
  applyCardSize(el);

  const stripColors = ['var(--color-pink)', 'var(--color-orange)', 'var(--color-blue)', 'var(--color-green)'];
  const accentColor = stripColors[card.id % stripColors.length];
  const safeLabel = escapeHtml(card.label);
  const hiddenBadge = card.hidden
    ? `<div class="hidden-badge"><i data-lucide="eye-off" class="w-2.5 h-2.5"></i> Hidden</div>`
    : '';

  const actionsHtml = `
    <div class="card-actions">
      <button class="card-action-btn" title="Spotlight card" onclick="event.stopPropagation();focusCard(${card.id})">
        <i data-lucide="maximize-2" class="w-3.5 h-3.5"></i>
      </button>
      <button class="card-action-btn" title="Edit text" onclick="event.stopPropagation();editCardLabel(${card.id})">
        <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
      </button>
      <button class="card-action-btn btn-hide" title="${card.hidden ? 'Reveal' : 'Hide'}" onclick="event.stopPropagation();toggleHide(${card.id})">
        <i data-lucide="${card.hidden ? 'eye' : 'eye-off'}" class="w-3.5 h-3.5"></i>
      </button>
      <button class="card-action-btn" title="Remove card" style="color:var(--pink-ink)" onclick="event.stopPropagation();removeCard(${card.id})">
        <i data-lucide="x" class="w-3.5 h-3.5"></i>
      </button>
    </div>`;

  const cardBackHtml = window.KlassKitCardBack
    ? window.KlassKitCardBack.render()
    : '';

  if (isImg) {
    const showCaption = appState.data.showCaptions !== false && Boolean(card.label);
    el.innerHTML = `
      ${hiddenBadge}
      ${actionsHtml}
      <div class="card-flipper">
        <div class="card-face front w-full h-full flex flex-col">
          <div class="flex-1 overflow-hidden bg-surface-muted">
            <img src="${escapeHtml(card.src || '')}" alt="${safeLabel}" class="w-full h-full object-cover" draggable="false" />
          </div>
          ${showCaption ? `<div class="card-img-caption text-xs truncate">${safeLabel}</div>` : ''}
        </div>
        <div class="card-face back">${cardBackHtml}</div>
      </div>`;
  } else {
    el.innerHTML = `
      ${hiddenBadge}
      ${actionsHtml}
      <div class="card-flipper">
        <div class="card-face front w-full h-full flex flex-col items-center justify-center px-3 py-3 gap-2">
          <div class="w-full h-1.5 rounded-full" style="background:${accentColor}"></div>
          <span class="card-label font-heading font-bold text-center text-ink leading-tight break-words w-full" style="font-size:${Math.max(11, cardSize * 0.14)}px">${safeLabel}</span>
          <div class="w-full h-1.5 rounded-full" style="background:${accentColor}"></div>
        </div>
        <div class="card-face back">${cardBackHtml}</div>
      </div>`;
  }

  el.addEventListener('click', () => {
    if (IS_PLAYER_WINDOW) return;
    if (!el.classList.contains('removing')) toggleHide(card.id);
  });
  el.addEventListener('dblclick', () => {
    if (!IS_PLAYER_WINDOW) focusCard(card.id);
  });

  if (viewMode === 'spread' && !IS_PLAYER_WINDOW) {
    makeDraggable(el, card);
  }

  return el;
}

// ============================================================
// DRAG (Spread Mode)
// ============================================================
function makeDraggable(el, card) {
  let startX, startY, startLeft, startTop, dragging = false, hasDragged = false, pointerDown = false;
  const onDown = e => {
    if (e.target.closest('.card-action-btn')) return;
    if (e.touches) e.preventDefault();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    startX = clientX;
    startY = clientY;
    startLeft = card.posX;
    startTop = card.posY;
    dragging = false;
    hasDragged = false;
    pointerDown = true;
    el.style.zIndex = 500;
    el.style.transition = 'none';
  };
  const onMove = e => {
    if (!pointerDown) return;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const dx = clientX - startX;
    const dy = clientY - startY;
    if (!dragging && Math.abs(dx) + Math.abs(dy) > 5) {
      dragging = true;
      hasDragged = true;
    }
    if (!dragging) return;
    card.posX = startLeft + dx;
    card.posY = startTop + dy;
    el.style.left = card.posX + 'px';
    el.style.top = card.posY + 'px';
    e.preventDefault();
  };
  const onUp = () => {
    pointerDown = false;
    el.style.transition = '';
    el.style.zIndex = Math.floor(Math.random() * 50 + 10);
    if (dragging) saveState();
    dragging = false;
  };
  const onClickBlock = e => {
    if (hasDragged) {
      e.stopImmediatePropagation();
      e.preventDefault();
      hasDragged = false;
    }
  };
  el.addEventListener('mousedown', onDown);
  document.addEventListener('mousemove', onMove);
  document.addEventListener('mouseup', onUp);
  el.addEventListener('touchstart', onDown, { passive: false });
  document.addEventListener('touchmove', onMove, { passive: false });
  document.addEventListener('touchend', onUp);
  el.addEventListener('click', onClickBlock, true);
  el._dragCleanup = () => {
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', onUp);
    document.removeEventListener('touchmove', onMove);
    document.removeEventListener('touchend', onUp);
    el.removeEventListener('click', onClickBlock, true);
  };
}

// ============================================================
// CARD LIST (Right Sidebar)
// ============================================================
function renderCardList() {
  const list = document.getElementById('card-list');
  const countEl = document.getElementById('list-count');
  if (countEl) countEl.textContent = cards.length;
  if (!list) return;

  if (cards.length === 0) {
    list.innerHTML = '<p class="text-[11px] text-ink-muted text-center py-4 italic">No cards yet</p>';
    return;
  }

  const badgeColors = ['bg-pink text-on-pink', 'bg-orange text-on-orange', 'bg-blue text-on-blue', 'bg-green text-on-green'];
  list.innerHTML = cards.map(card => `
    <div class="thumb-item group" onclick="focusCard(${card.id})">
      ${card.type === 'img'
        ? `<img src="${escapeHtml(card.src || '')}" data-original="${escapeHtml(card.src || '')}" class="w-8 h-8 rounded-lg object-cover border-2 border-line shrink-0" />`
        : `<div class="w-8 h-8 rounded-lg border-2 border-line shrink-0 flex items-center justify-center text-xs font-heading font-bold ${badgeColors[card.id % badgeColors.length]}">${escapeHtml((card.label || '?').charAt(0).toUpperCase())}</div>`
      }
      <span class="flex-1 font-body text-xs font-bold text-ink truncate">${escapeHtml(card.label)}</span>
      <div class="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
        <button onclick="event.stopPropagation();editCardLabel(${card.id})" class="p-1 text-ink-muted hover:text-blue-ink cursor-pointer" title="Edit">
          <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
        </button>
        <button onclick="event.stopPropagation();toggleHide(${card.id})" class="p-1 text-ink-muted hover:text-blue-ink cursor-pointer" title="${card.hidden ? 'Reveal' : 'Hide'}">
          <i data-lucide="${card.hidden ? 'eye' : 'eye-off'}" class="w-3.5 h-3.5"></i>
        </button>
        <button onclick="event.stopPropagation();removeCard(${card.id})" class="p-1 text-ink-muted hover:text-pink-ink cursor-pointer" title="Remove">
          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
        </button>
      </div>
    </div>`).join('');

  refreshIcons();

  if (typeof resolveMediaUrl === 'function') {
    list.querySelectorAll('img[data-original]').forEach(img => {
      const original = img.dataset.original;
      if (original && original.includes('klasskit-media')) {
        resolveMediaUrl(original).then(url => { if (url) img.src = url; });
      }
    });
  }
}

// ============================================================
// UI HELPERS & LAYOUT CONTROLS
// ============================================================
function updateCount() {
  const countEl = document.getElementById('card-count');
  const headerBadge = document.getElementById('header-count-badge');
  if (countEl) countEl.textContent = cards.length;
  if (headerBadge) headerBadge.textContent = cards.length === 1 ? '1 card' : `${cards.length} cards`;
}

function updateEmptyState() {
  const show = cards.length === 0;
  document.getElementById('empty-state')?.classList.toggle('hidden', !show);
}

function updateViewButtons() {
  document.getElementById('btn-spread')?.classList.toggle('is-active', viewMode === 'spread');
  document.getElementById('btn-grid')?.classList.toggle('is-active', viewMode === 'grid');
  const quickIcon = document.getElementById('quick-view-icon');
  if (quickIcon) {
    quickIcon.setAttribute('data-lucide', viewMode === 'spread' ? 'grid-3x3' : 'scatter-chart');
  }
}

function updateLayoutButtons() {
  document.getElementById('btn-portrait')?.classList.toggle('is-active', cardLayout === 'portrait');
  document.getElementById('btn-landscape')?.classList.toggle('is-active', cardLayout === 'landscape');
}

function setCardLayout(layout) {
  appState.data.cardLayout = layout;
  updateLayoutButtons();
  document.querySelectorAll('.fc-card').forEach(el => applyCardSize(el));
  if (viewMode === 'grid') renderGrid();
  else sortCards();
  saveState();
}

function getCardMaxDimensions() {
  if (cardLayout === 'landscape') {
    return { width: cardSize * 1.2, height: cardSize };
  }
  return { width: cardSize, height: cardSize * 1.2 };
}

function setViewMode(mode) {
  viewMode = mode;
  unfocusCard();
  saveState();
  render();
}

function toggleQuickViewMode() {
  setViewMode(viewMode === 'spread' ? 'grid' : 'spread');
}

// ============================================================
// PANEL COLLAPSE, THEME & FULLSCREEN
// ============================================================
function toggleLeftPanel() {
  leftOpen = !leftOpen;
  document.getElementById('left-panel')?.classList.toggle('collapsed', !leftOpen);
  const icon = document.getElementById('left-toggle-icon');
  if (icon) icon.setAttribute('data-lucide', leftOpen ? 'panel-left-close' : 'panel-left-open');
  refreshIcons();
}

function toggleRightPanel() {
  rightOpen = !rightOpen;
  document.getElementById('right-panel')?.classList.toggle('collapsed', !rightOpen);
  const icon = document.getElementById('right-toggle-icon');
  if (icon) icon.setAttribute('data-lucide', rightOpen ? 'panel-right-close' : 'panel-right-open');
  refreshIcons();
}

function toggleTheme() {
  const nextDark = !document.documentElement.classList.contains('dark');
  if (window.KlassKitTheme && typeof window.KlassKitTheme.setDark === 'function') {
    window.KlassKitTheme.setDark(nextDark);
  } else {
    document.documentElement.classList.toggle('dark', nextDark);
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, nextDark ? 'dark' : 'light');
    localStorage.setItem('fcd_theme', nextDark ? 'dark' : 'light');
  } catch (_) {}
  refreshIcons();
}

function mountThemePicker() {
  if (IS_PLAYER_WINDOW || !window.KlassKitThemePicker) return;
  const slot = document.getElementById('fc-theme-picker');
  if (!slot || slot.dataset.mounted === '1') return;
  slot.dataset.mounted = '1';
  window.KlassKitThemePicker.mount(slot, {
    id: 'fc-theme-picker-widget',
    triggerClass: 'w-9 h-9 p-2 bg-card border-2 border-line rounded-xl text-ink-muted hover:text-ink shadow-hard-xs transition-colors cursor-pointer relative inline-flex items-center justify-center'
  });
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

document.addEventListener('fullscreenchange', () => {
  const icon = document.getElementById('fullscreen-icon');
  if (!icon) return;
  icon.setAttribute('data-lucide', document.fullscreenElement ? 'minimize' : 'maximize');
  refreshIcons();
});

// ============================================================
// DRAG-DROP PICTURES ONTO BOARD
// ============================================================
function setupDragDrop() {
  const zone = document.getElementById('drop-zone');
  if (zone) {
    ['dragenter', 'dragover'].forEach(e => zone.addEventListener(e, ev => {
      ev.preventDefault();
      zone.classList.add('dragover');
    }));
    ['dragleave', 'drop'].forEach(e => zone.addEventListener(e, ev => {
      ev.preventDefault();
      zone.classList.remove('dragover');
    }));
    zone.addEventListener('drop', ev => {
      const files = Array.from(ev.dataTransfer.files).filter(f => f.type.startsWith('image/'));
      if (files.length) addImages({ files });
    });
  }

  const board = document.getElementById('main-board');
  if (board) {
    board.addEventListener('dragover', e => e.preventDefault());
    board.addEventListener('drop', e => {
      e.preventDefault();
      const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
      if (files.length) addImages({ files });
    });
  }
}

// ============================================================
// KEYBOARD SHORTCUTS
// ============================================================
document.addEventListener('keydown', e => {
  if (document.querySelector('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open')) return;
  if (e.target?.closest?.('input, textarea, [contenteditable="true"], .kk-sets-root, .kk-sets-modal-overlay, .kk-sets-confirm-overlay, .kk-sets-drawer-overlay')) return;

  if (e.key === 'Escape') {
    unfocusCard();
    return;
  }
  if (focusedId !== null) {
    if (e.key === 'ArrowRight') { e.preventDefault(); stepFocusedCard(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); stepFocusedCard(-1); }
    else if (e.key === ' ') { e.preventDefault(); toggleFocusedCardHide(); }
  }
});

// ============================================================
// STUDENT VIEW (?player=1) RECEIVER
// ============================================================
function playerFitToScreen() {
  window.scrollTo(0, 0);
  const board = document.getElementById('board');
  if (board) board.scrollTo(0, 0);
}

if (bc && IS_PLAYER_WINDOW) {
  const _playerImgCache = new Map();

  bc.onmessage = async ({ data }) => {
    if (!data || data.type !== 'state-update') return;

    if (window._playerRetryInterval) {
      clearInterval(window._playerRetryInterval);
      window._playerRetryInterval = null;
    }
    window._playerLoadingEl?.remove();
    window._playerLoadingEl = null;

    appState.data.viewMode = data.viewMode;
    appState.data.cardSize = data.cardSize;
    appState.data.cardLayout = data.cardLayout;
    appState.data.showCaptions = data.showCaptions !== false;
    updateLayoutButtons();

    const existingMap = new Map(appState.data.cards.map(c => [c.id, c]));
    appState.data.cards = await Promise.all(data.cards.map(async cd => {
      const existing = existingMap.get(cd.id);
      let src = cd.src !== undefined ? cd.src : (existing?.src ?? null);

      if (cd.src && !_playerImgCache.has(cd.id)) {
        await new Promise(res => {
          const img = new Image();
          img.onload = img.onerror = res;
          img.src = cd.src;
        });
        _playerImgCache.set(cd.id, cd.src);
      } else if (!cd.src && _playerImgCache.has(cd.id)) {
        src = _playerImgCache.get(cd.id);
      }

      return { ...cd, src };
    }));

    render();

    if (data.focusedId !== null && data.focusedId !== focusedId) {
      focusedId = null;
      _playerSuppressBroadcast = true;
      focusCard(data.focusedId);
      _playerSuppressBroadcast = false;
    } else if (data.focusedId === null && focusedId !== null) {
      _playerSuppressBroadcast = true;
      unfocusCard();
      _playerSuppressBroadcast = false;
    }
  };
}
