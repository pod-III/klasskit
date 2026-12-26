// --- 1. HELPERS ---
function refreshLucideIcons(root) {
    if (typeof lucide === 'undefined' || !lucide || typeof lucide.createIcons !== 'function') return;
    if (root && root !== document && root.nodeType === 1) {
        try {
            lucide.createIcons({ root });
            return;
        } catch (_) {}
    }
    lucide.createIcons();
}

function getCardLenClass(len) {
    if (len <= 4) return 'card-len-2xs';
    if (len <= 8) return 'card-len-xs';
    if (len <= 16) return 'card-len-sm';
    if (len <= 32) return 'card-len-md';
    if (len <= 60) return 'card-len-lg';
    return 'card-len-xl';
}

function computeOptimalGrid(width, height, count) {
    const gap = Math.round(Math.max(8, Math.min(16, Math.min(width, height) * 0.016)));
    const minW = 76;
    const minH = 64;
    const targetRatio = 1.35;
    const exact = [];
    const near = [];

    for (let cols = 1; cols <= count; cols++) {
        const rows = Math.ceil(count / cols);
        const cellW = (width - gap * (cols - 1)) / cols;
        const cellH = (height - gap * (rows - 1)) / rows;
        if (cellW < minW || cellH < minH) continue;

        const ratio = cellW / cellH;
        const empty = cols * rows - count;
        const aspectPenalty = Math.abs(Math.log(ratio / targetRatio));
        const stretchPenalty = ratio > 2.25
            ? (ratio - 2.25) * 2.0
            : (ratio < 0.72 ? (0.72 - ratio) * 2.5 : 0);
        const entry = {
            cols,
            rows,
            gap,
            cellW,
            cellH,
            aspectScore: aspectPenalty + stretchPenalty,
            nearScore: aspectPenalty + stretchPenalty + empty * 0.35 + (empty / (cols * rows)) * 2.0
        };
        if (empty === 0 && ratio >= 0.72 && ratio <= 2.35) exact.push(entry);
        near.push(entry);
    }

    if (exact.length > 0) {
        exact.sort((a, b) => a.aspectScore - b.aspectScore);
        return exact[0];
    }
    if (near.length > 0) {
        near.sort((a, b) => a.nearScore - b.nearScore);
        return near[0];
    }
    return null;
}

function prefersReducedMotion() {
    return typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function speakText(text) {
    if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(String(text).trim());
        utter.lang = 'en-US';
        utter.rate = 0.95;
        window.speechSynthesis.speak(utter);
    } catch (_) {}
}

// --- 2. AUDIO ENGINE ---
const AudioEngine = {
    ctx: null,
    muted: localStorage.getItem('sound_card-match') === 'muted',
    init: function () {
        if (!this.ctx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) this.ctx = new Ctx();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
    },
    playTone: function (freq, type, duration, vol = 0.1, delay = 0) {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;
        const startAt = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, startAt);
        gain.gain.setValueAtTime(vol, startAt);
        gain.gain.exponentialRampToValueAtTime(0.008, startAt + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + duration);
    },
    playFlip: function () { this.playTone(420, 'sine', 0.09, 0.05); },
    playPeek: function () {
        this.playTone(523.25, 'sine', 0.1, 0.06, 0);
        this.playTone(659.25, 'sine', 0.12, 0.06, 0.07);
    },
    playMatch: function () {
        this.playTone(587.33, 'triangle', 0.11, 0.09, 0);
        this.playTone(880, 'triangle', 0.18, 0.09, 0.09);
    },
    playMismatch: function () {
        this.playTone(230, 'sawtooth', 0.12, 0.04, 0);
        this.playTone(185, 'sawtooth', 0.14, 0.04, 0.09);
    },
    playWin: function () {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, i) => this.playTone(n, 'triangle', 0.28, 0.1, i * 0.12));
    }
};

// --- 3. STARTER ELT PACKS ---
function makeSvgCardDataUrl(emoji, bgHex) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><rect width="160" height="120" rx="18" fill="${bgHex}"/><text x="80" y="76" font-size="62" text-anchor="middle" dominant-baseline="middle">${emoji}</text></svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

const EXAMPLE_IMAGE_DECKS = {
    'text-img': {
        title: 'Picture Vocabulary (Example)',
        pairs: [
            { label: 'Apple', emoji: '🍎', bg: '#fee2e2' },
            { label: 'Sun', emoji: '☀️', bg: '#fef3c7' },
            { label: 'Cat', emoji: '🐱', bg: '#e0f2fe' },
            { label: 'Book', emoji: '📖', bg: '#ede9fe' },
            { label: 'Tree', emoji: '🌳', bg: '#dcfce7' },
            { label: 'Star', emoji: '⭐', bg: '#fef9c3' }
        ]
    },
    'img-img': {
        title: 'Visual Match (Example)',
        pairs: [
            { emoji: '🚀', bg: '#e0f2fe' },
            { emoji: '🎸', bg: '#fce7f3' },
            { emoji: '⚽', bg: '#dcfce7' },
            { emoji: '🎨', bg: '#fef3c7' },
            { emoji: '🦋', bg: '#ede9fe' },
            { emoji: '🍦', bg: '#ffedd5' }
        ]
    }
};

const STARTER_PACKS = {
    opposites: {
        title: 'Opposites & Antonyms',
        mode: 'text-definition',
        pairs: [
            ['Hot', 'Cold'],
            ['Big', 'Small'],
            ['Fast', 'Slow'],
            ['Happy', 'Sad'],
            ['Light', 'Dark'],
            ['Clean', 'Dirty']
        ]
    },
    irregular: {
        title: 'Irregular Verbs',
        mode: 'text-definition',
        pairs: [
            ['Go', 'Went'],
            ['Eat', 'Ate'],
            ['See', 'Saw'],
            ['Write', 'Wrote'],
            ['Take', 'Took'],
            ['Speak', 'Spoke']
        ]
    },
    actions: {
        title: 'Daily Actions',
        mode: 'text-definition',
        pairs: [
            ['Wake up', 'Get out of bed'],
            ['Brush teeth', 'Clean your teeth'],
            ['Read a book', 'Look at stories'],
            ['Take a bus', 'Ride to school'],
            ['Cook dinner', 'Make evening food'],
            ['Go to sleep', 'Rest at night']
        ]
    },
    classroom: {
        title: 'Classroom English',
        mode: 'text-definition',
        pairs: [
            ['Pencil', 'Used for writing'],
            ['Notebook', 'Book for class notes'],
            ['Ruler', 'Measures straight lines'],
            ['Eraser', 'Removes pencil marks'],
            ['Backpack', 'Carries school books'],
            ['Whiteboard', 'Teacher writes on it']
        ]
    },
    phonics: {
        title: 'Sight Words',
        mode: 'text-text',
        pairs: [
            ['Because', 'Because'],
            ['Through', 'Through'],
            ['Friend', 'Friend'],
            ['Always', 'Always'],
            ['Enough', 'Enough'],
            ['Should', 'Should']
        ]
    }
};

// --- 4. DATABASE (LocalImages IDB + Legacy Reader + KlassKitSets) ---
const DB_NAME = 'KlassKitMemoryDB_V3';
const DB_VERSION = 2;
const STORE_NAME = 'Presets';
const IMG_STORE_NAME = 'LocalImages';
const CM_IDB_PREFIX = 'kk_idb_img:';
const MAX_DECK_PAIRS = 18;
const _cmRefToData = new Map();
const _cmDataToRef = new Map();
let _cmSetsLib = null;
let _cmIsHydrating = false;
let _cmHydrateSeq = 0;

const dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
    }
    let settled = false;
    let timer = null;
    const finish = (val) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        resolve(val);
    };
    timer = setTimeout(() => finish(null), 2000);
    try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            if (!db.objectStoreNames.contains(IMG_STORE_NAME)) db.createObjectStore(IMG_STORE_NAME, { keyPath: 'id' });
        };
        req.onsuccess = (e) => {
            const db = e.target.result;
            if (db) {
                db.onversionchange = () => {
                    try { db.close(); } catch (_) {}
                };
            }
            finish(db);
        };
        req.onerror = () => finish(null);
        req.onblocked = () => finish(null);
    } catch (e) {
        finish(null);
    }
});

async function getAllLegacyPresets() {
    const db = await dbPromise;
    if (!db || !db.objectStoreNames.contains(STORE_NAME)) return [];
    return new Promise((resolve) => {
        try {
            const req = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = () => resolve([]);
        } catch (e) {
            resolve([]);
        }
    });
}

function readLegacyV2ReadOnly() {
    return new Promise((resolve) => {
        if (typeof indexedDB === 'undefined') {
            resolve(null);
            return;
        }
        let settled = false;
        let timer = null;
        const finish = (val) => {
            if (settled) return;
            settled = true;
            if (timer) clearTimeout(timer);
            resolve(val);
        };
        timer = setTimeout(() => finish(null), 2000);
        try {
            const req = indexedDB.open('KlassKitMemoryDB_V2', 1);
            req.onupgradeneeded = (e) => {
                try { e.target.transaction.abort(); } catch (_) {}
                finish(null);
            };
            req.onsuccess = (e) => {
                const db = e.target.result;
                if (!db || !db.objectStoreNames.contains('Configs')) {
                    try { if (db) db.close(); } catch (_) {}
                    finish(null);
                    return;
                }
                try {
                    const tx = db.transaction('Configs', 'readonly');
                    const getReq = tx.objectStore('Configs').get('pairs_v2');
                    getReq.onsuccess = () => {
                        const res = getReq.result;
                        try { db.close(); } catch (_) {}
                        finish(Array.isArray(res) && res.length > 0 ? res : null);
                    };
                    getReq.onerror = () => {
                        try { db.close(); } catch (_) {}
                        finish(null);
                    };
                } catch (_) {
                    try { db.close(); } catch (__) {}
                    finish(null);
                }
            };
            req.onerror = () => finish(null);
            req.onblocked = () => finish(null);
        } catch (e) {
            finish(null);
        }
    });
}

function putCmImgRecord(id, dataUrl) {
    dbPromise.then((db) => {
        if (!db || !db.objectStoreNames.contains(IMG_STORE_NAME)) return;
        try {
            const tx = db.transaction(IMG_STORE_NAME, 'readwrite');
            tx.objectStore(IMG_STORE_NAME).put({ id, dataUrl, updatedAt: Date.now() });
        } catch (_) {}
    });
}

function getCmImgRecord(id) {
    return dbPromise.then((db) => {
        if (!db || !db.objectStoreNames.contains(IMG_STORE_NAME)) return '';
        return new Promise((resolve) => {
            try {
                const req = db.transaction(IMG_STORE_NAME, 'readonly').objectStore(IMG_STORE_NAME).get(id);
                req.onsuccess = () => resolve((req.result && req.result.dataUrl) || '');
                req.onerror = () => resolve('');
            } catch (_) {
                resolve('');
            }
        });
    });
}

function externalizeCmImg(val) {
    if (typeof val !== 'string' || !val) return val || '';
    if (val.startsWith('data:')) {
        const existing = _cmDataToRef.get(val);
        if (existing) return existing;
        const ref = CM_IDB_PREFIX + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
        _cmDataToRef.set(val, ref);
        _cmRefToData.set(ref, val);
        putCmImgRecord(ref, val);
        return ref;
    }
    return val;
}

async function hydrateCmImg(val) {
    if (typeof val !== 'string' || !val) return '';
    if (val.startsWith('data:')) {
        externalizeCmImg(val);
        return val;
    }
    if (!val.startsWith(CM_IDB_PREFIX)) return val;
    const cached = _cmRefToData.get(val);
    if (cached) return cached;
    const fromDb = await getCmImgRecord(val);
    if (fromDb) {
        _cmRefToData.set(val, fromDb);
        _cmDataToRef.set(fromDb, val);
    }
    return fromDb || '';
}

function generatePairId() {
    return 'pair_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
}

function externalizeCmItem(item) {
    if (!item || typeof item !== 'object') return { type: 'text', content: '' };
    if (item.type !== 'image') return { type: 'text', content: String(item.content || '') };
    let content = item.content;
    if (typeof content === 'string' && content.startsWith('data:')) {
        content = externalizeCmImg(content);
    } else if (!content && item._idbRef) {
        content = item._idbRef;
    }
    return { type: 'image', content: String(content || '') };
}

function externalizeCmPairs(list) {
    if (!Array.isArray(list)) return [];
    return list.map((p) => {
        if (!p || typeof p !== 'object') return null;
        return {
            id: p.id || generatePairId(),
            type: p.type || 'text-text',
            item1: externalizeCmItem(p.item1),
            item2: externalizeCmItem(p.item2)
        };
    }).filter(Boolean);
}

async function hydrateCmPairs(list) {
    if (!Array.isArray(list)) return [];
    return Promise.all(list.map(async (p) => {
        const hydrateItem = async (item) => {
            if (!item || item.type !== 'image') return { type: 'text', content: String(item?.content || '') };
            let content = String(item.content || '');
            if (content.startsWith(CM_IDB_PREFIX)) {
                content = (await hydrateCmImg(content)) || '';
            }
            return { type: 'image', content };
        };
        return {
            id: p.id || generatePairId(),
            type: p.type || 'text-text',
            item1: await hydrateItem(p.item1),
            item2: await hydrateItem(p.item2)
        };
    }));
}

function collectCmMediaUrlsFromPairs(pairsList) {
    const urls = [];
    (Array.isArray(pairsList) ? pairsList : []).forEach((p) => {
        if (!p) return;
        if (p.item1?.type === 'image' && typeof p.item1.content === 'string' && p.item1.content.includes('klasskit-media')) {
            urls.push(p.item1.content);
        }
        if (p.item2?.type === 'image' && typeof p.item2.content === 'string' && p.item2.content.includes('klasskit-media')) {
            urls.push(p.item2.content);
        }
    });
    return urls;
}

function addCmPairsMediaRefs(refs, pairs) {
    collectCmMediaUrlsFromPairs(pairs).forEach((url) => refs.add(url));
}

function addCmPayloadMediaRefs(refs, payload, excludeSetId, excludeMode, mode) {
    if (!payload || typeof payload !== 'object') return;
    const records = [
        ...(Array.isArray(payload.sets) ? payload.sets : []),
        ...(Array.isArray(payload.presets) ? payload.presets : [])
    ];
    records.forEach((record) => {
        if (mode === excludeMode && excludeSetId != null && String(record?.id) === String(excludeSetId)) return;
        addCmPairsMediaRefs(refs, record?.pairs);
    });
    addCmPairsMediaRefs(refs, payload.workspace?.pairs);
    addCmPairsMediaRefs(refs, payload.pairs);
}

async function getAllReferencedCmMediaUrls(excludeSetId, excludeMode) {
    const refs = new Set();
    const readStored = (key) => {
        const raw = localStorage.getItem(key);
        return raw === null ? null : JSON.parse(raw);
    };
    const addStoredSets = (key, mode = null) => {
        const stored = readStored(key);
        if (stored === null) return;
        if (!Array.isArray(stored)) throw new Error(`Invalid saved deck library: ${key}`);
        stored.forEach((record) => {
            if (mode === excludeMode && excludeSetId != null && String(record?.id) === String(excludeSetId)) return;
            addCmPairsMediaRefs(refs, record?.pairs);
        });
    };

    addStoredSets(CM_LEGACY_LIBRARY_KEY);
    addCmPairsMediaRefs(refs, readStored(CM_LEGACY_WORKSPACE_KEY)?.pairs);
    Object.entries(CM_MODES).forEach(([mode]) => {
        addStoredSets(`${CM_LEGACY_LIBRARY_KEY}__${mode}`, mode);
        addCmPairsMediaRefs(refs, readStored(`${CM_LEGACY_WORKSPACE_KEY}__${mode}`)?.pairs);
        const entry = _cmModeEntries[mode];
        entry?.lib.getSets().forEach((record) => {
            if (mode === excludeMode && excludeSetId != null && String(record?.id) === String(excludeSetId)) return;
            addCmPairsMediaRefs(refs, record?.pairs);
        });
    });

    (await getAllLegacyPresets()).forEach((record) => addCmPairsMediaRefs(refs, record?.pairs));
    addCmPairsMediaRefs(refs, await readLegacyV2ReadOnly());

    if (typeof loadProgress !== 'function') throw new Error('Cloud progress reader is unavailable');
    const cloudKeys = [CM_LEGACY_CLOUD_KEY, ...Object.keys(CM_MODES).map((mode) => `card-match-${mode}`)];
    const cloudPayloads = await Promise.all(cloudKeys.map((key) => loadProgress(key)));
    cloudPayloads.forEach((payload, index) => {
        const mode = index === 0 ? null : Object.keys(CM_MODES)[index - 1];
        addCmPayloadMediaRefs(refs, payload, excludeSetId, excludeMode, mode);
    });

    addCmPairsMediaRefs(refs, app.pairs);
    return refs;
}

async function cleanupOrphanedCmMedia(candidateUrls, excludeSetId, excludeMode) {
    if (!Array.isArray(candidateUrls) || candidateUrls.length === 0 || typeof deleteMediaFromUrl !== 'function') return;
    let stillReferenced;
    try {
        stillReferenced = await getAllReferencedCmMediaUrls(excludeSetId, excludeMode);
    } catch (e) {
        console.warn('[CardMatch] Media reference scan failed; skipping cleanup:', e);
        return;
    }
    await Promise.all(Array.from(new Set(candidateUrls)).map(async (url) => {
        if (!url || !url.includes('klasskit-media') || stillReferenced.has(url)) return;
        try {
            await deleteMediaFromUrl(url);
        } catch (e) {
            console.warn('Cloud delete failed:', e);
        }
    }));
}

function mergePresetWithLocalImages(cloudPreset, localPreset) {
    if (!localPreset) return cloudPreset;
    const localPairMap = new Map((localPreset.pairs || []).map((p) => [p.id, p]));
    const mergedPairs = (cloudPreset.pairs || []).map((cp) => {
        const lp = localPairMap.get(cp.id);
        if (!lp) return cp;
        const fixItem = (cloudItem, localItem) => {
            if (cloudItem && cloudItem.type === 'image' && !cloudItem.content && localItem && localItem.content) {
                return { ...cloudItem, content: localItem.content };
            }
            return cloudItem;
        };
        return {
            ...cp,
            item1: fixItem(cp.item1, lp.item1),
            item2: fixItem(cp.item2, lp.item2)
        };
    });
    return { ...cloudPreset, pairs: mergedPairs };
}

function applyCmWorkspace(wsData, ctx) {
    const rawPairs = Array.isArray(wsData?.pairs) ? wsData.pairs : (Array.isArray(wsData) ? wsData : []);
    const extPairs = externalizeCmPairs(rawPairs);
    const mySeq = ++_cmHydrateSeq;
    _cmIsHydrating = true;
    try {
        app.activePresetId = _cmSetsLib ? (_cmSetsLib.getActiveId() || 'workspace') : 'workspace';
        app.pairs = extPairs.map((p) => {
            const mapItem = (item) => {
                if (item.type === 'image' && typeof item.content === 'string' && item.content.startsWith(CM_IDB_PREFIX)) {
                    return { ...item, content: _cmRefToData.get(item.content) || '', _idbRef: item.content };
                }
                return item;
            };
            return { ...p, item1: mapItem(p.item1), item2: mapItem(p.item2) };
        });
        app.renderPairList();
        app.syncStartBtnState();
    } finally {
        _cmIsHydrating = false;
    }

    const needsHydration = extPairs.some((p) =>
        (p.item1?.type === 'image' && String(p.item1.content).startsWith(CM_IDB_PREFIX)) ||
        (p.item2?.type === 'image' && String(p.item2.content).startsWith(CM_IDB_PREFIX))
    );
    if (needsHydration) {
        hydrateCmPairs(extPairs).then((hydrated) => {
            if (mySeq !== _cmHydrateSeq) return;
            _cmIsHydrating = true;
            try {
                app.pairs = hydrated;
                app.renderPairList();
                app.syncStartBtnState();
                if (ctx && ctx.source !== 'library' && app.pairs.length >= 2) {
                    app.startGame();
                }
            } finally {
                _cmIsHydrating = false;
            }
        });
    }

    if (ctx && (ctx.source === 'library' || ctx.source === 'import-json') && app.pairs.length >= 2) {
        app.updateHeaderContext();
    }
}

const CM_MODES = {
    'text-definition': { label: 'Term & Definition', accent: 'pink' },
    'text-text': { label: 'Word Match', accent: 'orange' },
    'text-img': { label: 'Text to Image', accent: 'blue' },
    'img-img': { label: 'Image Matching', accent: 'green' }
};
const CM_LEGACY_LIBRARY_KEY = 'kk_card_match_sets_v1';
const CM_LEGACY_WORKSPACE_KEY = 'kk_card_match_workspace_v1';
const CM_LEGACY_CLOUD_KEY = 'card-match';
const CM_SETTINGS_KEY = 'kk_card_match_settings_v1';
const CM_ACTIVE_MODE_KEY = 'kk_card_match_active_mode_v1';
const _cmModeEntries = {};

function inferCmMode(pairs) {
    const list = Array.isArray(pairs) ? pairs : [];
    if (list.length === 0) return 'text-definition';
    const isImg = (it) => it && it.type === 'image';
    if (list.every((p) => isImg(p?.item1) && isImg(p?.item2))) return 'img-img';
    if (list.some((p) => isImg(p?.item1) || isImg(p?.item2))) return 'text-img';
    if (list.every((p) => String(p?.item1?.content || '') === String(p?.item2?.content || ''))) return 'text-text';
    return 'text-definition';
}

async function readCmLegacyUnified() {
    const byId = new Map();
    const add = (s, idx) => {
        if (!s || typeof s !== 'object' || !Array.isArray(s.pairs)) return;
        const id = s.id != null ? String(s.id) : 'legacy_cm_' + idx;
        if (!byId.has(id)) byId.set(id, { ...s, id });
    };
    try {
        const raw = localStorage.getItem(CM_LEGACY_LIBRARY_KEY);
        (raw ? JSON.parse(raw) || [] : []).forEach(add);
    } catch (_) {}
    try {
        let cloud = null;
        if (typeof loadProgress === 'function') cloud = await loadProgress(CM_LEGACY_CLOUD_KEY);
        if (cloud && typeof cloud === 'object') {
            (Array.isArray(cloud.sets) ? cloud.sets : (Array.isArray(cloud.presets) ? cloud.presets : [])).forEach(add);
        }
    } catch (_) {}
    (await getAllLegacyPresets()).forEach(add);
    const v2 = await readLegacyV2ReadOnly();
    if (v2 && v2.length > 0) add({ id: 'legacy_cm_v2_pairs', title: 'Imported Pairs', pairs: v2 });
    return Array.from(byId.values());
}

function createCmSetsLibrary(mode, entry) {
    if (!window.KlassKitSets) return null;
    const modeInfo = CM_MODES[mode] || CM_MODES['text-definition'];
    const LIBRARY_LS_KEY = `${CM_LEGACY_LIBRARY_KEY}__${mode}`;
    let lib = null;
    const isActive = () => _cmSetsLib === lib;
    lib = window.KlassKitSets.create({
        id: `card-match-${mode}`,
        appId: 'card-match',
        title: `Match Decks · ${modeInfo.label}`,
        accentColor: modeInfo.accent,
        unitLabel: 'pair',
        unitLabelPlural: 'pairs',
        untitledLabel: 'Untitled Deck',
        unsavedSessionLabel: 'Unsaved Deck',
        mountBar: '#sets-library-slot',
        enableCtrlS: false,
        storageKey: `${CM_LEGACY_WORKSPACE_KEY}__${mode}`,
        libraryKey: LIBRARY_LS_KEY,
        metaKey: `kk_card_match_meta_v1__${mode}`,
        cloudToolKey: `card-match-${mode}`,
        useToolSetsTable: true,
        prepareCloudSet: (s) => ({
            ...s,
            pairs: externalizeCmPairs(s?.pairs)
        }),
        hydrateCloudSet: (s) => {
            const ext = { ...s, pairs: externalizeCmPairs(s?.pairs) };
            let localSets = [];
            try {
                const lr = localStorage.getItem(LIBRARY_LS_KEY);
                if (lr) localSets = JSON.parse(lr) || [];
            } catch (_) {}
            const lp = localSets.find((x) => String(x?.id) === String(ext?.id));
            return lp ? mergePresetWithLocalImages(ext, lp) : ext;
        },
        onToast: (msg, type) => app.toast(msg, type === 'error' ? 'error' : type === 'success' ? 'success' : 'info'),
        onStateChange: ({ currentId, currentTitle, sets }) => {
            if (!isActive()) return;
            app.activePresetId = currentId || 'workspace';
            const titleEl = document.getElementById('console-deck-title');
            const activeRec = Array.isArray(sets) && currentId !== null && currentId !== undefined
                ? sets.find((s) => String(s.id) === String(currentId))
                : null;
            const displayTitle = activeRec
                ? (activeRec.title || activeRec.name || 'Untitled Deck')
                : (currentTitle && currentTitle !== 'Untitled Deck' ? currentTitle : (app.starterLabel || 'Unsaved Deck'));
            if (titleEl) titleEl.textContent = displayTitle;
            app.updateHeaderContext(displayTitle);
        },
        getWorkspace: () => (isActive()
            ? { pairs: externalizeCmPairs(app.pairs) }
            : (entry.snapshot || { pairs: [] })),
        applyWorkspace: (wsData, ctx) => {
            if (!isActive()) {
                entry.snapshot = { pairs: externalizeCmPairs(wsData?.pairs) };
                return;
            }
            applyCmWorkspace(wsData, ctx);
        },
        createBlankWorkspace: () => {
            if (!isActive()) {
                entry.snapshot = { pairs: [] };
                return;
            }
            applyCmWorkspace({ pairs: [] }, { source: 'blank' });
        },
        isWorkspacePristine: (ws) => !Array.isArray(ws?.pairs) || ws.pairs.length === 0,
        serializeSet: (payload, title) => ({
            title,
            pairs: externalizeCmPairs(payload?.pairs)
        }),
        deserializeSet: (rec) => ({
            pairs: externalizeCmPairs(rec?.pairs)
        }),
        getSetMeta: (rec) => {
            const count = Array.isArray(rec?.pairs) ? rec.pairs.length : 0;
            return count === 1 ? '1 pair' : `${count} pairs`;
        },
        exportSetPayload: (rawOrWs, title) => {
            const extPairs = externalizeCmPairs(rawOrWs?.pairs);
            const exportPairs = extPairs.map((p) => {
                const res = (item) => item.type === 'image' && String(item.content).startsWith(CM_IDB_PREFIX) && _cmRefToData.has(item.content)
                    ? { ...item, content: _cmRefToData.get(item.content) }
                    : item;
                return { ...p, item1: res(p.item1), item2: res(p.item2) };
            });
            return {
                app: 'klasskit-card-match',
                version: 2,
                title,
                pairs: exportPairs
            };
        },
        importSetPayload: (parsed) => {
            if (!parsed || typeof parsed !== 'object') {
                app.toast('This backup file is not valid', 'error');
                return false;
            }
            const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.pairs) ? parsed.pairs : null);
            if (!list) {
                app.toast('Invalid Card Match backup file', 'error');
                return false;
            }
            applyCmWorkspace({ pairs: externalizeCmPairs(list) }, { source: 'import-json' });
            return {
                title: String((!Array.isArray(parsed) && (parsed.title || parsed.name)) || 'Imported Deck').trim() || 'Imported Deck'
            };
        },
        legacyImport: async ({ currentSets, deletedIds }) => {
            const delMap = deletedIds || {};
            const existing = Array.isArray(currentSets) ? currentSets : [];
            const imported = [];

            (await readCmLegacyUnified()).forEach((p) => {
                const legId = String(p.id);
                if (delMap[legId] || existing.some((cs) => String(cs.id) === legId)) return;
                const pairs = externalizeCmPairs(p.pairs);
                if (inferCmMode(pairs) !== mode) return;
                imported.push({
                    id: legId,
                    title: String(p.title || p.name || 'Saved Deck').trim() || 'Saved Deck',
                    pairs,
                    createdAt: Number(p.createdAt || p.updatedAt || p.lastAccessed) || Date.now(),
                    updatedAt: Number(p.updatedAt || p.lastAccessed) || Date.now(),
                    lastUsed: Number(p.lastUsed || p.lastAccessed) || 0,
                    usageCount: Number(p.usageCount) || 0
                });
            });

            let workspace = null;
            let activeId = null;
            try {
                const wsRaw = localStorage.getItem(CM_LEGACY_WORKSPACE_KEY);
                const ws = wsRaw ? JSON.parse(wsRaw) : null;
                if (ws && Array.isArray(ws.pairs) && ws.pairs.length > 0 && inferCmMode(ws.pairs) === mode) {
                    workspace = { pairs: externalizeCmPairs(ws.pairs) };
                    const metaRaw = localStorage.getItem('kk_card_match_meta_v1');
                    const meta = metaRaw ? JSON.parse(metaRaw) : null;
                    if (meta && meta.id != null && imported.some((s) => String(s.id) === String(meta.id))) activeId = meta.id;
                }
            } catch (_) {}

            if (imported.length === 0 && !workspace) return null;
            imported.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
            return { sets: imported, workspace, activeId };
        },
        parseCloudPayload: (raw) => {
            if (!raw || typeof raw !== 'object') return null;
            const deletedIds = raw.deletedIds && typeof raw.deletedIds === 'object' ? raw.deletedIds : {};
            let localSets = [];
            try {
                const localRaw = localStorage.getItem(LIBRARY_LS_KEY);
                if (localRaw) localSets = JSON.parse(localRaw) || [];
            } catch (_) {}
            const localMap = new Map(localSets.map((s) => [s.id, s]));

            if (Array.isArray(raw.sets)) {
                const sets = raw.sets.map((s) => {
                    const ext = { ...s, pairs: externalizeCmPairs(s.pairs) };
                    const lp = localMap.get(ext.id);
                    return lp ? mergePresetWithLocalImages(ext, lp) : ext;
                });
                return {
                    sets,
                    deletedIds,
                    meta: raw.meta || (raw.activeSetId ? { id: raw.activeSetId } : null),
                    workspace: raw.workspace ? { pairs: externalizeCmPairs(raw.workspace.pairs) } : null
                };
            }

            if (Array.isArray(raw.presets)) {
                const sets = raw.presets.map((p, idx) => {
                    if (!p || typeof p !== 'object') return null;
                    const id = p.id != null ? String(p.id) : 'legacy_cm_' + idx;
                    const lp = localMap.get(id);
                    const ext = {
                        id,
                        title: String(p.title || p.name || 'Saved Deck').trim() || 'Saved Deck',
                        pairs: externalizeCmPairs(p.pairs),
                        createdAt: Number(p.lastAccessed) || Date.now(),
                        updatedAt: Number(p.lastAccessed) || Date.now()
                    };
                    return lp ? mergePresetWithLocalImages(ext, lp) : ext;
                }).filter(Boolean);
                return { sets, deletedIds, meta: null, workspace: null };
            }
            if (raw.workspace || raw.meta || raw.deletedIds) {
                return {
                    sets: [],
                    deletedIds,
                    meta: raw.meta || (raw.activeSetId ? { id: raw.activeSetId } : null),
                    workspace: raw.workspace ? { pairs: externalizeCmPairs(raw.workspace.pairs) } : null
                };
            }
            return null;
        },
        buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
            const extWsPairs = externalizeCmPairs(workspace?.pairs);
            if (useToolSetsTable) {
                return {
                    workspace: { pairs: extWsPairs },
                    meta: meta || null,
                    activeSetId: meta?.id || null,
                    deletedIds: deletedIds || {},
                    v: 2
                };
            }
            const cleanSets = (Array.isArray(sets) ? sets : []).map((s) => ({
                ...s,
                pairs: externalizeCmPairs(s.pairs)
            }));
            const legacyPresets = cleanSets.map((s) => ({
                id: s.id,
                title: s.title || 'Untitled Deck',
                lastAccessed: s.updatedAt || Date.now(),
                pairs: s.pairs.map((pair) => ({
                    ...pair,
                    item1: {
                        ...pair.item1,
                        content: String(pair.item1?.content || '').startsWith('http')
                            ? pair.item1.content
                            : (pair.item1?.type === 'image' ? '' : String(pair.item1?.content || ''))
                    },
                    item2: {
                        ...pair.item2,
                        content: String(pair.item2?.content || '').startsWith('http')
                            ? pair.item2.content
                            : (pair.item2?.type === 'image' ? '' : String(pair.item2?.content || ''))
                    }
                }))
            }));
            return {
                presets: legacyPresets,
                sets: cleanSets,
                workspace: { pairs: extWsPairs },
                meta: meta || null,
                activeSetId: meta?.id || null,
                deletedIds: deletedIds || {},
                v: 2
            };
        },
        cloudAdapter: {
            deleteSet: async (id, rec) => {
                await cleanupOrphanedCmMedia(collectCmMediaUrlsFromPairs(rec?.pairs), id, mode);
            }
        }
    });
    return lib;
}

function getCmModeLibrary(mode) {
    if (!_cmModeEntries[mode]) {
        const entry = { lib: null, snapshot: null };
        entry.lib = createCmSetsLibrary(mode, entry);
        if (!entry.lib) return null;
        _cmModeEntries[mode] = entry;
        entry.booted = false;
    }
    return _cmModeEntries[mode];
}

// --- 5. APP LOGIC ---
const TEAM_COLORS = [
    { name: 'Blue', dot: 'bg-blue', text: 'text-blue-ink', badgeClass: 'team-blue' },
    { name: 'Pink', dot: 'bg-pink', text: 'text-pink-ink', badgeClass: 'team-pink' },
    { name: 'Orange', dot: 'bg-orange', text: 'text-orange', badgeClass: 'team-orange' },
    { name: 'Green', dot: 'bg-green', text: 'text-green-ink', badgeClass: 'team-green' }
];

const app = {
    _initialized: false,
    _cardEls: [],
    _gridCols: 4,
    _gridResizeObserver: null,
    _fitRafId: 0,
    _elapsedBeforePause: 0,
    _timerPaused: false,
    currentMode: 'text-definition',
    pairs: [],
    roundPairs: [],
    activePresetId: 'workspace',
    starterLabel: '',
    toastTimeout: null,
    resolveTimeout: null,
    mismatchTimeout: null,
    winTimeout: null,
    peekTimeout: null,
    peekInterval: null,
    bulkImportModal: null,
    pendingMixedUrl: '',
    pendingDualUrls: { 1: '', 2: '' },
    settings: {
        teamCount: 1,
        teamNames: ['Team 1', 'Team 2', 'Team 3', 'Team 4'],
        turnRule: 'keep',
        roundSize: 0,
        peekDuration: 0,
        ttsMode: 'off',
        imageSize: 'fit',
        textSize: 'md',
        flipDelay: 700,
        showNumbers: true
    },
    gameState: {
        active: false,
        isPeeking: false,
        flipped: [],
        matched: [],
        moves: 0,
        streak: 0,
        startTime: null,
        timerInterval: null,
        teamScores: [0, 0, 0, 0],
        currentTeam: 0
    },

    init: async function () {
        if (this._initialized) return;
        this._initialized = true;

        this.loadSettings();
        this.updateSoundUI();
        this.updateThemeIcon();
        window.addEventListener('klasskit:theme-change', () => this.updateThemeIcon());
        this.setupEventListeners();
        this.renderSettingsUI();
        const savedSetupMode = localStorage.getItem('kk_cardmatch_mode');
        this.setSetupMode(savedSetupMode === 'custom' ? 'custom' : 'quick', true);

        const savedMode = localStorage.getItem(CM_ACTIVE_MODE_KEY);
        const initialMode = (savedMode && CM_MODES[savedMode]) ? savedMode : 'text-definition';
        await this.activateModeLibrary(initialMode, { autoPlay: false });
        this.showModeSelection();
        refreshLucideIcons();

        this._ready = (async () => {
            try {
                await dbPromise;
            } catch (err) {
                console.warn('[CardMatch] IndexedDB unavailable:', err);
            }
            try {
                if (typeof requireAuth === 'function') await requireAuth();
            } catch (err) {
                console.warn('[CardMatch] Auth check skipped:', err);
            }
        })();
        await this._ready;
    },

    loadSettings: function () {
        try {
            const raw = localStorage.getItem(CM_SETTINGS_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                this.settings.teamCount = [1, 2, 3, 4].includes(Number(parsed.teamCount)) ? Number(parsed.teamCount) : 1;
                if (Array.isArray(parsed.teamNames) && parsed.teamNames.length === 4) {
                    this.settings.teamNames = parsed.teamNames.map((n, i) => String(n || `Team ${i + 1}`).trim() || `Team ${i + 1}`);
                }
                this.settings.turnRule = parsed.turnRule === 'alternate' ? 'alternate' : 'keep';
                this.settings.roundSize = [0, 6, 8, 10, 12].includes(Number(parsed.roundSize)) ? Number(parsed.roundSize) : 0;
                this.settings.peekDuration = [0, 3, 5].includes(Number(parsed.peekDuration)) ? Number(parsed.peekDuration) : 0;
                this.settings.ttsMode = ['off', 'flip', 'match'].includes(parsed.ttsMode) ? parsed.ttsMode : 'off';
                this.settings.imageSize = ['compact', 'fit', 'fill'].includes(parsed.imageSize) ? parsed.imageSize : 'fit';
                this.settings.textSize = ['sm', 'md', 'lg'].includes(parsed.textSize) ? parsed.textSize : 'md';
                this.settings.flipDelay = [450, 700, 1400].includes(Number(parsed.flipDelay)) ? Number(parsed.flipDelay) : 700;
                this.settings.showNumbers = parsed.showNumbers !== false;
            }
        } catch (_) {}
    },

    saveSettings: function () {
        try {
            localStorage.setItem(CM_SETTINGS_KEY, JSON.stringify(this.settings));
        } catch (_) {}
    },

    updateSetting: function (key, value) {
        this.settings[key] = value;
        this.saveSettings();
        this.renderSettingsUI();
    },

    renderSettingsUI: function () {
        document.querySelectorAll('[data-team-count]').forEach((btn) => {
            btn.classList.toggle('active', Number(btn.dataset.teamCount) === this.settings.teamCount);
        });
        document.querySelectorAll('[data-turn-rule]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.turnRule === this.settings.turnRule);
        });
        document.querySelectorAll('[data-round-size]').forEach((btn) => {
            btn.classList.toggle('active', Number(btn.dataset.roundSize) === this.settings.roundSize);
        });
        document.querySelectorAll('[data-peek-sec]').forEach((btn) => {
            btn.classList.toggle('active', Number(btn.dataset.peekSec) === this.settings.peekDuration);
        });
        document.querySelectorAll('[data-tts-mode]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.ttsMode === this.settings.ttsMode);
        });
        document.querySelectorAll('[data-image-size]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.imageSize === this.settings.imageSize);
        });
        document.querySelectorAll('[data-text-size]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.textSize === this.settings.textSize);
        });
        document.querySelectorAll('[data-flip-delay]').forEach((btn) => {
            btn.classList.toggle('active', Number(btn.dataset.flipDelay) === this.settings.flipDelay);
        });
        this.applyVisualSettings();
        const numToggle = document.getElementById('show-numbers-toggle');
        if (numToggle) numToggle.checked = this.settings.showNumbers !== false;

        const teamPanel = document.getElementById('team-config-panel');
        const namesGrid = document.getElementById('team-name-inputs');
        if (teamPanel && namesGrid) {
            teamPanel.classList.toggle('is-hidden', this.settings.teamCount <= 1);
            const frag = document.createDocumentFragment();
            for (let i = 0; i < this.settings.teamCount; i++) {
                const input = document.createElement('input');
                input.type = 'text';
                input.maxLength = 18;
                input.value = this.settings.teamNames[i] || `Team ${i + 1}`;
                input.placeholder = `Team ${i + 1}`;
                input.setAttribute('aria-label', `Team ${i + 1} name`);
                input.className = 'w-full bg-canvas border-2 border-line-muted rounded-lg px-2.5 py-1.5 text-xs font-bold text-ink focus:outline-none focus:border-blue';
                input.addEventListener('input', (e) => {
                    this.settings.teamNames[i] = e.target.value.trim() || `Team ${i + 1}`;
                    this.saveSettings();
                });
                frag.appendChild(input);
            }
            namesGrid.replaceChildren(frag);
        }
    },

    setTeamCount: function (count) { this.updateSetting('teamCount', count); },
    setTurnRule: function (rule) { this.updateSetting('turnRule', rule); },
    setRoundSize: function (size) { this.updateSetting('roundSize', size); },
    setPeekDuration: function (sec) { this.updateSetting('peekDuration', sec); },
    setTtsMode: function (mode) { this.updateSetting('ttsMode', mode); },
    setImageSize: function (size) {
        if (!['compact', 'fit', 'fill'].includes(size)) return;
        this.updateSetting('imageSize', size);
    },
    setTextSize: function (size) {
        if (!['sm', 'md', 'lg'].includes(size)) return;
        this.updateSetting('textSize', size);
    },
    setFlipDelay: function (ms) {
        const val = [450, 700, 1400].includes(Number(ms)) ? Number(ms) : 700;
        this.updateSetting('flipDelay', val);
    },
    applyVisualSettings: function () {
        const grid = document.getElementById('game-grid');
        if (!grid) return;
        grid.dataset.imageSize = this.settings.imageSize || 'fit';
        const scaleMap = { sm: '0.82', md: '1', lg: '1.22' };
        grid.style.setProperty('--cm-text-scale', scaleMap[this.settings.textSize] || '1');
    },
    setShowNumbers: function (enabled) {
        this.settings.showNumbers = Boolean(enabled);
        this.saveSettings();
        // Sync live card corner numbers immediately without shuffling
        const show = this.settings.showNumbers;
        this._cardEls.forEach((el, idx) => {
            const front = el?.querySelector('.card-front');
            if (!front) return;
            const corner = front.querySelector('.kk-cb-corner');
            if (show) {
                if (corner) {
                    corner.textContent = String(idx + 1);
                } else {
                    const cb = front.querySelector('.kk-cb');
                    if (cb) {
                        const span = document.createElement('span');
                        span.className = 'kk-cb-corner';
                        span.textContent = String(idx + 1);
                        cb.appendChild(span);
                    }
                }
            } else if (corner) {
                corner.remove();
            }
        });
    },

    openLibrary: function () {
        if (_cmSetsLib) _cmSetsLib.openLibrary();
    },

    setupMode: 'quick',

    setSetupMode: function (mode, silent = false) {
        this.setupMode = mode === 'custom' ? 'custom' : 'quick';
        try { localStorage.setItem('kk_cardmatch_mode', this.setupMode); } catch (_) {}

        const qBtn = document.getElementById('qc-btn-quick');
        const cBtn = document.getElementById('qc-btn-custom');
        if (qBtn && cBtn) {
            qBtn.classList.toggle('is-active', this.setupMode === 'quick');
            cBtn.classList.toggle('is-active', this.setupMode === 'custom');
            qBtn.setAttribute('aria-selected', String(this.setupMode === 'quick'));
            cBtn.setAttribute('aria-selected', String(this.setupMode === 'custom'));
        }

        const modal = document.getElementById('setup-modal');
        if (modal) modal.dataset.setupMode = this.setupMode;
        const scope = modal || document;
        scope.querySelectorAll('.custom-only').forEach((el) => {
            el.classList.toggle('hidden', this.setupMode !== 'custom');
        });
        scope.querySelectorAll('.quick-only').forEach((el) => {
            el.classList.toggle('hidden', this.setupMode !== 'quick');
        });

        const heading = document.getElementById('setup-modal-title');
        if (heading) heading.textContent = this.setupMode === 'custom' ? 'Custom Setup' : 'Quick Setup';

        if (!silent) AudioEngine.playFlip();
    },

    openSetup: function () {
        const modal = document.getElementById('setup-modal');
        if (!modal) return;
        if (this.gameState.active && !this._timerPaused && this.gameState.startTime) {
            this._elapsedBeforePause += Date.now() - this.gameState.startTime;
            this.gameState.startTime = null;
            this._timerPaused = true;
            if (this.gameState.timerInterval) {
                clearInterval(this.gameState.timerInterval);
                this.gameState.timerInterval = null;
            }
        }
        modal.classList.add('is-open');
        this.setSetupMode(this.setupMode, true);
        if (_cmSetsLib) _cmSetsLib.renderBar();
        this.renderSettingsUI();
        refreshLucideIcons(modal);
    },

    closeSetup: function () {
        const modal = document.getElementById('setup-modal');
        if (!modal) return;
        modal.classList.remove('is-open');
        if (this.gameState.active && this._timerPaused) {
            this._timerPaused = false;
            this.gameState.startTime = Date.now();
            this.gameState.timerInterval = setInterval(() => this.updateTimer(), 1000);
        }
        if (document.body.classList.contains('in-game-viewport')) {
            this.scheduleGridFit();
        }
    },

    showModeSelection: function () {
        this.clearPendingTimers();
        this.gameState.active = false;
        this._timerPaused = false;
        this._elapsedBeforePause = 0;
        if (this._fitRafId) {
            cancelAnimationFrame(this._fitRafId);
            this._fitRafId = 0;
        }
        document.body.classList.remove('in-game-viewport');
        document.getElementById('win-modal')?.classList.remove('is-open');
        document.getElementById('mode-selection')?.classList.remove('is-hidden');
        document.getElementById('game-screen')?.classList.add('is-hidden');
        document.getElementById('modes-btn')?.classList.add('is-hidden');
        const subtitleEl = document.getElementById('header-deck-subtitle');
        if (subtitleEl) subtitleEl.textContent = 'Choose a mode to start';
        const modePill = document.getElementById('header-mode-pill');
        if (modePill) modePill.textContent = '4 Modes';
        refreshLucideIcons(document.getElementById('mode-selection'));
    },

    showGameStage: function () {
        document.body.classList.add('in-game-viewport');
        document.getElementById('mode-selection')?.classList.add('is-hidden');
        document.getElementById('game-screen')?.classList.remove('is-hidden');
        document.getElementById('modes-btn')?.classList.remove('is-hidden');
        this.scheduleGridFit();
    },

    applyAndPlay: function () {
        if (this.pairs.length < 2) {
            this.toast('Add at least 2 pairs to play!', 'error');
            return;
        }
        this.closeSetup();
        this.showGameStage();
        this.startGame();
    },

    closeWinAndOpenSetup: function () {
        const winModal = document.getElementById('win-modal');
        if (winModal) winModal.classList.remove('is-open');
        this.openSetup();
    },

    updateHeaderContext: function (deckTitleOverride) {
        const modeInfo = CM_MODES[this.currentMode] || CM_MODES['text-definition'];
        const modePill = document.getElementById('header-mode-pill');
        if (modePill) modePill.textContent = modeInfo.label;

        const subtitleEl = document.getElementById('header-deck-subtitle');
        const consoleTitle = document.getElementById('console-deck-title')?.textContent;
        const label = deckTitleOverride || consoleTitle || this.starterLabel || 'Ready to play';
        if (subtitleEl) {
            subtitleEl.textContent = `${label} · ${this.pairs.length} ${this.pairs.length === 1 ? 'pair' : 'pairs'}`;
        }
    },

    syncStartBtnState: function () {
        const startBtn = document.getElementById('start-game-btn');
        if (startBtn) startBtn.disabled = this.pairs.length < 2;
    },

    // Switches the deck library (sets, workspace, cloud record) to the chosen game mode.
    activateModeLibrary: async function (mode, { autoPlay = false } = {}) {
        const entry = getCmModeLibrary(mode);
        this.currentMode = mode;
        localStorage.setItem(CM_ACTIVE_MODE_KEY, mode);

        document.querySelectorAll('[data-mode-pill]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.modePill === mode);
        });

        const sameWordToggle = document.getElementById('single-word-mode');
        if (mode === 'text-definition') {
            this.switchTab('text');
            if (sameWordToggle) sameWordToggle.checked = false;
        } else if (mode === 'text-text') {
            this.switchTab('text');
            if (sameWordToggle) sameWordToggle.checked = true;
        } else if (mode === 'text-img') {
            this.switchTab('mixed');
        } else if (mode === 'img-img') {
            this.switchTab('image');
        }
        this.toggleInputMode();

        if (!entry) {
            if (autoPlay) this.ensurePlayableStarter();
            return;
        }

        if (_cmSetsLib !== entry.lib) {
            if (_cmSetsLib) {
                const prev = Object.values(_cmModeEntries).find((e) => e.lib === _cmSetsLib);
                _cmSetsLib.flush();
                if (prev) prev.snapshot = { pairs: externalizeCmPairs(this.pairs) };
            }
            _cmSetsLib = entry.lib;

            if (!entry.booted) {
                entry.booted = true;
                const boot = entry.lib.initLocal();
                if (boot && boot.workspace && Array.isArray(boot.workspace.pairs)) {
                    entry.snapshot = { pairs: externalizeCmPairs(boot.workspace.pairs) };
                } else if (boot && boot.activeSet && Array.isArray(boot.activeSet.pairs)) {
                    entry.snapshot = { pairs: externalizeCmPairs(boot.activeSet.pairs) };
                } else {
                    entry.snapshot = { pairs: [] };
                }
            }
            applyCmWorkspace(entry.snapshot, { source: 'local' });
            entry.lib.renderBar();
        } else {
            entry.lib.renderBar();
        }

        if (autoPlay) {
            this.ensurePlayableStarter();
        } else {
            this.updateHeaderContext();
        }

        if (!entry.synced) {
            entry.synced = true;
            await this._ready;
            try {
                await entry.lib.runLegacyImport();
                await entry.lib.syncFromCloud();
                if (_cmSetsLib === entry.lib) {
                    entry.lib.renderBar();
                    this.updateHeaderContext();
                }
            } catch (err) {
                console.warn('[CardMatch] Library sync skipped:', err);
            }
        }
    },

    ensurePlayableStarter: function () {
        if (this.pairs.length >= 2) {
            this.showGameStage();
            this.startGame();
            return;
        }
        if (this.currentMode === 'text-definition' || this.currentMode === 'text-text') {
            const key = this.currentMode === 'text-text' ? 'phonics' : 'opposites';
            this.applyStarterPackToMemory(key);
        } else if (this.currentMode === 'text-img') {
            const ex = EXAMPLE_IMAGE_DECKS['text-img'];
            this.starterLabel = ex.title;
            this.pairs = ex.pairs.map((p) => {
                const imgUrl = makeSvgCardDataUrl(p.emoji, p.bg);
                return {
                    id: generatePairId(),
                    type: 'text-image',
                    item1: { type: 'text', content: p.label },
                    item2: { type: 'image', content: imgUrl }
                };
            });
            this.renderPairList();
            this.syncStartBtnState();
            this.updateHeaderContext(ex.title);
        } else if (this.currentMode === 'img-img') {
            const ex = EXAMPLE_IMAGE_DECKS['img-img'];
            this.starterLabel = ex.title;
            this.pairs = ex.pairs.map((p) => {
                const imgUrl = makeSvgCardDataUrl(p.emoji, p.bg);
                return {
                    id: generatePairId(),
                    type: 'image-image',
                    item1: { type: 'image', content: imgUrl },
                    item2: { type: 'image', content: imgUrl }
                };
            });
            this.renderPairList();
            this.syncStartBtnState();
            this.updateHeaderContext(ex.title);
        }
        this.showGameStage();
        this.startGame();
    },

    applyStarterPackToMemory: function (packKey) {
        const pack = STARTER_PACKS[packKey];
        if (!pack) return false;
        this.starterLabel = pack.title;
        this.pairs = pack.pairs.map(([a, b]) => ({
            id: generatePairId(),
            type: 'text-text',
            item1: { type: 'text', content: a },
            item2: { type: 'text', content: b }
        }));
        this.renderPairList();
        this.syncStartBtnState();
        this.updateHeaderContext(pack.title);
        return true;
    },

    loadStarterPack: function (packKey) {
        const pack = STARTER_PACKS[packKey];
        if (!pack) return;
        if (pack.mode && pack.mode !== this.currentMode) {
            // Keep current library if already text mode; otherwise switch to pack.mode
            if (this.currentMode === 'text-img' || this.currentMode === 'img-img') {
                this.selectMode(pack.mode);
            }
        }
        this.applyStarterPackToMemory(packKey);
        if (!_cmIsHydrating && _cmSetsLib) {
            _cmSetsLib.markDirty({ syncBar: true });
        }
        this.toast(`Loaded "${pack.title}" (${pack.pairs.length} pairs)`, 'success');
    },

    selectMode: function (mode, { playNow = false } = {}) {
        this.activateModeLibrary(mode, { autoPlay: playNow });
        refreshLucideIcons();
    },

    toggleTheme: function () {
        const nextDark = !document.documentElement.classList.contains('dark');
        if (window.KlassKitTheme && typeof window.KlassKitTheme.setDark === 'function') {
            window.KlassKitTheme.setDark(nextDark);
        } else {
            document.documentElement.classList.toggle('dark', nextDark);
        }
        try { localStorage.setItem('theme_card-match', nextDark ? 'dark' : 'light'); } catch (_) {}
        this.updateThemeIcon();
    },

    updateThemeIcon: function () {
        const slot = document.getElementById('theme-icon-slot');
        if (!slot) return;
        const isDark = document.documentElement.classList.contains('dark');
        slot.innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="w-4 h-4 ${isDark ? 'text-orange' : ''}"></i>`;
        refreshLucideIcons(slot);
    },

    toggleSound: function () {
        AudioEngine.muted = !AudioEngine.muted;
        localStorage.setItem('sound_card-match', AudioEngine.muted ? 'muted' : 'unmuted');
        this.updateSoundUI();
        if (!AudioEngine.muted) AudioEngine.playFlip();
    },

    updateSoundUI: function () {
        const btn = document.getElementById('sound-toggle-btn');
        const slot = document.getElementById('sound-icon-slot');
        if (!btn || !slot) return;
        btn.setAttribute('aria-pressed', String(!AudioEngine.muted));
        btn.title = AudioEngine.muted ? 'Unmute Sound (M)' : 'Mute Sound (M)';
        slot.innerHTML = `<i data-lucide="${AudioEngine.muted ? 'volume-x' : 'volume-2'}" class="w-4 h-4 ${AudioEngine.muted ? 'text-ink-muted' : 'text-green-ink'}"></i>`;
        refreshLucideIcons(slot);
    },

    toggleFullscreen: function () {
        const doc = document;
        if (!doc.fullscreenElement) {
            doc.documentElement.requestFullscreen?.().catch(() => {});
        } else {
            doc.exitFullscreen?.().catch(() => {});
        }
    },

    syncFullscreenUI: function () {
        const isFs = Boolean(document.fullscreenElement);
        document.body.classList.toggle('is-stage-fullscreen', isFs);
        const slot = document.getElementById('fullscreen-icon-slot');
        if (slot) {
            slot.innerHTML = `<i data-lucide="${isFs ? 'minimize-2' : 'maximize-2'}" class="w-4 h-4"></i>`;
            refreshLucideIcons(slot);
        }
        this.scheduleGridFit();
    },

    clearPendingTimers: function () {
        if (this.gameState.timerInterval) {
            clearInterval(this.gameState.timerInterval);
            this.gameState.timerInterval = null;
        }
        if (this.resolveTimeout) {
            clearTimeout(this.resolveTimeout);
            this.resolveTimeout = null;
        }
        if (this.mismatchTimeout) {
            clearTimeout(this.mismatchTimeout);
            this.mismatchTimeout = null;
        }
        if (this.winTimeout) {
            clearTimeout(this.winTimeout);
            this.winTimeout = null;
        }
        if (this.peekTimeout) {
            clearTimeout(this.peekTimeout);
            this.peekTimeout = null;
        }
        if (this.peekInterval) {
            clearInterval(this.peekInterval);
            this.peekInterval = null;
        }
        const peekBanner = document.getElementById('peek-banner');
        if (peekBanner) peekBanner.classList.add('is-hidden');
    },

    setupEventListeners: function () {
        this.setupDropZone('mixed-drop', 'mixed-file', (url) => { this.pendingMixedUrl = url; });
        this.setupDropZone('img1-drop', 'img1-file', (url) => { this.pendingDualUrls[1] = url; });
        this.setupDropZone('img2-drop', 'img2-file', (url) => { this.pendingDualUrls[2] = url; });
        this.initPictureBank();

        const mixedInput = document.getElementById('mixed-text');
        if (mixedInput) {
            mixedInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.addMixedPair();
                }
            });
        }

        document.addEventListener('fullscreenchange', () => this.syncFullscreenUI());

        // Delegated card grid interactions (click, speak button, Enter/Space, Arrow nav)
        const grid = document.getElementById('game-grid');
        if (grid) {
            grid.addEventListener('click', (e) => {
                const speakBtn = e.target.closest('.card-speak-btn');
                if (speakBtn) {
                    e.stopPropagation();
                    const cardEl = speakBtn.closest('.game-card');
                    if (cardEl && cardEl.dataset.text) speakText(cardEl.dataset.text);
                    return;
                }
                const cardEl = e.target.closest('.game-card');
                if (cardEl) this.handleCardClick(Number(cardEl.dataset.index));
            });

            grid.addEventListener('keydown', (e) => {
                const cardEl = e.target.closest('.game-card');
                if (!cardEl) return;
                const idx = Number(cardEl.dataset.index);
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    this.handleCardClick(idx);
                    return;
                }
                const cols = Math.max(1, this._gridCols || 1);
                const total = this._cardEls.length;
                let next = -1;
                if (e.key === 'ArrowRight') next = Math.min(total - 1, idx + 1);
                else if (e.key === 'ArrowLeft') next = Math.max(0, idx - 1);
                else if (e.key === 'ArrowDown') next = idx + cols < total ? idx + cols : idx;
                else if (e.key === 'ArrowUp') next = idx - cols >= 0 ? idx - cols : idx;
                if (next >= 0 && next !== idx && this._cardEls[next]) {
                    e.preventDefault();
                    this._cardEls[next].focus();
                }
            });
        }

        // Delegated team scoreboard turn switching (click any team pill to set active turn)
        const teamBoard = document.getElementById('team-scoreboard');
        if (teamBoard) {
            teamBoard.addEventListener('click', (e) => {
                const pill = e.target.closest('[data-team-idx]');
                if (!pill || !this.gameState.active || this.gameState.flipped.length > 0) return;
                const nextTeam = Number(pill.dataset.teamIdx);
                if (nextTeam >= 0 && nextTeam < this.settings.teamCount && nextTeam !== this.gameState.currentTeam) {
                    this.gameState.currentTeam = nextTeam;
                    this.updateHudUI();
                }
            });
        }

        // Delegated review speaker button in win modal
        const reviewEl = document.getElementById('win-pairs-review');
        if (reviewEl) {
            reviewEl.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-speak-review]');
                if (btn) speakText(btn.getAttribute('data-speak-review'));
            });
        }

        // Auto-fit card grid whenever stage container resizes
        const gridWrap = document.getElementById('game-grid-wrap');
        if (gridWrap && typeof ResizeObserver === 'function') {
            this._gridResizeObserver = new ResizeObserver(() => this.scheduleGridFit());
            this._gridResizeObserver.observe(gridWrap);
        } else {
            window.addEventListener('resize', () => this.scheduleGridFit(), { passive: true });
        }

        document.addEventListener('paste', async (e) => {
            const setupModal = document.getElementById('setup-modal');
            if (!setupModal || !setupModal.classList.contains('is-open')) return;
            if (!window.KlassKitMediaInput || typeof window.KlassKitMediaInput.extractClipboardImage !== 'function') return;
            const file = window.KlassKitMediaInput.extractClipboardImage(e);
            if (!file) return;
            const mixedTab = document.getElementById('tab-mixed');
            if (mixedTab && !mixedTab.classList.contains('hidden')) {
                e.preventDefault();
                const dt = new DataTransfer();
                dt.items.add(file);
                const fileInput = document.getElementById('mixed-file');
                if (fileInput) {
                    fileInput.files = dt.files;
                    fileInput.dispatchEvent(new Event('change'));
                    this.toast('Pasted image ready!', 'success');
                }
            }
        });

        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 's' && _cmSetsLib) {
                e.preventDefault();
                _cmSetsLib.manualSave();
                return;
            }
            if (document.querySelector('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open')) {
                return;
            }
            if (e.target && e.target.closest && e.target.closest('.kk-sets-root, .kk-sets-modal-overlay, .kk-sets-confirm-overlay, .kk-sets-drawer-overlay')) {
                return;
            }

            const inputModal = document.getElementById('universalInputModal');
            const winModal = document.getElementById('win-modal');
            const setupModal = document.getElementById('setup-modal');
            const isInputOpen = inputModal && !inputModal.classList.contains('hidden');
            const isWinOpen = winModal && winModal.classList.contains('is-open');
            const isSetupOpen = setupModal && setupModal.classList.contains('is-open');

            if (e.key === 'Escape') {
                if (isInputOpen && typeof window.hideInputModal === 'function') { window.hideInputModal(); return; }
                if (isWinOpen) { winModal.classList.remove('is-open'); return; }
                if (isSetupOpen) { this.closeSetup(); return; }
            }

            const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) {
                return;
            }
            if (isInputOpen || isWinOpen || isSetupOpen) return;
            if (e.ctrlKey || e.metaKey || e.altKey) return;

            const key = String(e.key || '').toLowerCase();
            if (key === 'r') {
                e.preventDefault();
                this.restartGame();
            } else if (key === 'f') {
                e.preventDefault();
                this.toggleFullscreen();
            } else if (key === 'p') {
                e.preventDefault();
                this.peekCards();
            } else if (key === 'm') {
                e.preventDefault();
                this.toggleSound();
            } else if (/^[1-9]$/.test(key)) {
                const idx = Number(key) - 1;
                this.handleCardClick(idx);
            }
        });
    },

    setupDropZone: function (dropId, fileId, onFileSelect) {
        const drop = document.getElementById(dropId);
        const file = document.getElementById(fileId);
        if (!drop || !file) return;

        file.addEventListener('change', () => {
            if (file.files && file.files[0]) {
                if (!file.files[0].type.startsWith('image/')) {
                    this.toast('Please select an image file.', 'error');
                    file.value = '';
                    return;
                }
                if (onFileSelect) onFileSelect('');
                const name = file.files[0].name;
                const p = drop.querySelector('p');
                if (p) p.innerText = name;
                drop.classList.add('border-blue', 'drag-over');
                const icon = drop.querySelector('i, svg');
                if (icon) {
                    const replacement = document.createElement('i');
                    replacement.setAttribute('data-lucide', 'check-circle');
                    replacement.className = icon.className.baseVal || icon.className;
                    icon.replaceWith(replacement);
                }
                refreshLucideIcons(drop);
            }
        });

        drop.onclick = () => file.click();
        drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('border-blue', 'drag-over'); });
        drop.addEventListener('dragleave', () => {
            if (!file.files || !file.files[0]) {
                drop.classList.remove('border-blue', 'drag-over');
            }
        });
        drop.addEventListener('drop', (e) => {
            e.preventDefault();
            const bankSrc = e.dataTransfer?.getData('text/klasskit-img');
            if (bankSrc) {
                if (onFileSelect) onFileSelect(bankSrc);
                file.value = '';
                this.markDropZoneUrl(dropId, 'Image ready');
                return;
            }
            if (e.dataTransfer && e.dataTransfer.files.length > 0) {
                const dt = new DataTransfer();
                dt.items.add(e.dataTransfer.files[0]);
                file.files = dt.files;
                file.dispatchEvent(new Event('change'));
            }
        });
    },

    initPictureBank: function () {
        const slot = document.getElementById('card-match-picture-bank');
        if (!slot || !window.KlassKitPictureBank) return;
        this.imagePool = Array.isArray(this.imagePool) ? this.imagePool : [];
        this.pictureBank = window.KlassKitPictureBank.mount(slot, {
            toolId: 'card_match',
            title: 'Picture Bank',
            hint: 'Click to assign (or drag onto Card 1 / 2)',
            enableGlobalPaste: false,
            getSetId: () => this.activePresetId,
            getPool: () => this.imagePool,
            setPool: (next) => { this.imagePool = next; },
            onAssign: (src) => {
                const isMixed = !document.getElementById('tab-mixed')?.classList.contains('hidden');
                if (isMixed) {
                    this.pendingMixedUrl = src;
                    const f = document.getElementById('mixed-file');
                    if (f) f.value = '';
                    this.markDropZoneUrl('mixed-drop', 'Image ready');
                    this.toast('Assigned image to Text ↔ Image slot', 'success');
                } else {
                    const targetSlot = !this.pendingDualUrls?.[1] ? 1 : (!this.pendingDualUrls?.[2] ? 2 : 1);
                    this.pendingDualUrls[targetSlot] = src;
                    const f = document.getElementById(`img${targetSlot}-file`);
                    if (f) f.value = '';
                    this.markDropZoneUrl(`img${targetSlot}-drop`, 'Image ready');
                    this.toast(`Assigned image to Card ${targetSlot}`, 'success');
                }
            },
            onAutoFill: (pool) => {
                if (!pool.length) return this.toast('Picture Bank is empty', 'warning');
                let added = 0;
                for (const item of pool) {
                    if (this.pairs.length >= MAX_DECK_PAIRS) break;
                    this.pairs.push({
                        id: generatePairId(),
                        type: 'image-image',
                        item1: { type: 'image', content: item.src },
                        item2: { type: 'image', content: item.src }
                    });
                    added++;
                }
                if (added > 0) {
                    this.starterLabel = '';
                    this.saveAndRender();
                    this.toast(`Added ${added} matching image pair${added > 1 ? 's' : ''}`, 'success');
                } else {
                    this.toast(`Max ${MAX_DECK_PAIRS} pairs reached`, 'warning');
                }
            },
            onToast: (msg, type) => this.toast(msg, type)
        });
    },

    markDropZoneUrl: function (dropId, label) {
        const drop = document.getElementById(dropId);
        if (!drop) return;
        const p = drop.querySelector('p');
        if (p) p.innerText = label;
        drop.classList.add('border-blue', 'drag-over');
        const icon = drop.querySelector('i, svg');
        if (icon) {
            const replacement = document.createElement('i');
            replacement.setAttribute('data-lucide', 'link');
            replacement.className = icon.className.baseVal || icon.className;
            icon.replaceWith(replacement);
        }
        refreshLucideIcons(drop);
    },

    resetDropZone: function (dropId, originalText, originalIcon) {
        const drop = document.getElementById(dropId);
        if (!drop) return;
        const p = drop.querySelector('p');
        if (p) p.innerText = originalText;
        const icon = drop.querySelector('i, svg');
        if (icon) {
            const replacement = document.createElement('i');
            replacement.setAttribute('data-lucide', originalIcon);
            replacement.className = dropId === 'mixed-drop'
                ? 'w-7 h-7 text-ink-muted mx-auto mb-1'
                : 'w-6 h-6 text-ink-muted mx-auto mb-1';
            icon.replaceWith(replacement);
        }
        drop.classList.remove('border-blue', 'drag-over');
        refreshLucideIcons(drop);
    },

    switchTab: function (tabName) {
        document.querySelectorAll('.tab-btn').forEach((btn) => btn.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach((content) => content.classList.add('hidden'));

        const targetButton = document.querySelector(`.tab-btn[onclick*="app.switchTab('${tabName}')"]`);
        if (targetButton) targetButton.classList.add('active');
        const targetPanel = document.getElementById(`tab-${tabName}`);
        if (targetPanel) targetPanel.classList.remove('hidden');
    },

    // --- DATA MANAGEMENT ---
    toggleInputMode: function () {
        const toggle = document.getElementById('single-word-mode');
        const input = document.getElementById('simple-input');
        const helper = document.getElementById('text-input-helper');
        if (!toggle || !input || !helper) return;

        if (toggle.checked) {
            helper.innerHTML = 'Format: One word per line (Auto-pairs with itself)';
            input.placeholder = 'Dog\nCat\nElephant';
        } else {
            helper.innerHTML = 'Format: <code>Word, Definition</code> or <code>Word | Definition</code>';
            input.placeholder = 'Hot, Cold\nBig | Small';
        }
    },

    parsePairLine: function (line, isSingleMode) {
        const trimmed = String(line || '').trim();
        if (!trimmed) return null;
        if (isSingleMode) return [trimmed, trimmed];

        for (const sep of ['|', '\t', ',', ';']) {
            const idx = trimmed.indexOf(sep);
            if (idx !== -1) {
                const left = trimmed.slice(0, idx).trim();
                const right = trimmed.slice(idx + 1).trim() || left;
                if (left) return [left, right];
            }
        }
        return [trimmed, trimmed];
    },

    addTextPairs: function () {
        const input = document.getElementById('simple-input');
        const isSingleMode = Boolean(document.getElementById('single-word-mode')?.checked);
        const lines = input.value.split('\n').filter((l) => l.trim());
        if (lines.length === 0) return;

        let addedCount = 0;
        lines.forEach((line) => {
            if (this.pairs.length >= MAX_DECK_PAIRS) return;
            const parsed = this.parsePairLine(line, isSingleMode);
            if (!parsed) return;
            this.pairs.push({
                id: generatePairId(),
                type: 'text-text',
                item1: { type: 'text', content: parsed[0] },
                item2: { type: 'text', content: parsed[1] }
            });
            addedCount++;
        });

        if (addedCount > 0) {
            input.value = '';
            this.starterLabel = '';
            this.saveAndRender();
            this.toast(`Added ${addedCount} text ${addedCount === 1 ? 'pair' : 'pairs'}!`, 'success');
        } else {
            this.toast(`Max ${MAX_DECK_PAIRS} pairs limit reached or empty.`, 'error');
        }
    },

    openBulkImport: function () {
        if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.create !== 'function') {
            this.toast('Paste List is loading...', 'info');
            return;
        }
        const isSingle = this.currentMode === 'text-text' || Boolean(document.getElementById('single-word-mode')?.checked);
        if (!this.bulkImportModal) {
            this.bulkImportModal = window.KlassKitBulkImport.create({
                title: 'Paste Matching Pairs',
                subtitle: 'Paste vocabulary pairs or single words',
                accentColor: 'orange',
                unitLabel: 'pair',
                unitLabelPlural: 'pairs',
                guideItems: [
                    { label: 'Term | Match', syntax: 'Hot | Cold', color: 'orange', desc: 'Pipe, comma, or tab separated' },
                    { label: 'Single Word', syntax: 'Elephant', color: 'blue', desc: 'Auto-pairs with itself in Word Match' }
                ],
                tips: [`Up to ${MAX_DECK_PAIRS} pairs per deck.`],
                placeholder: 'Hot | Cold\nFast | Slow\nHappy | Sad',
                template: 'Hot | Cold\nFast | Slow\nBig | Small\nClean | Dirty\nLight | Dark\nEarly | Late',
                options: [{ id: 'replaceDeck', label: 'Replace current deck', defaultChecked: false }],
                parse: (text) => {
                    const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
                    const items = [];
                    const warnings = [];
                    lines.forEach((line) => {
                        if (items.length >= MAX_DECK_PAIRS) return;
                        const parsed = this.parsePairLine(line, isSingle);
                        if (parsed) items.push(parsed);
                    });
                    if (lines.length > MAX_DECK_PAIRS) {
                        warnings.push(`Only the first ${MAX_DECK_PAIRS} pairs will be imported.`);
                    }
                    return {
                        items,
                        warnings,
                        badges: items.slice(0, 6).map(([a, b]) => ({
                            label: a === b ? a : `${a} ↔ ${b}`,
                            colorClass: 'bg-orange/15 text-orange border-orange/35'
                        }))
                    };
                },
                onImport: (result, opts) => {
                    const imported = (result?.items || []).map(([a, b]) => ({
                        id: generatePairId(),
                        type: 'text-text',
                        item1: { type: 'text', content: a },
                        item2: { type: 'text', content: b }
                    }));
                    if (imported.length === 0) return;
                    if (opts?.replaceDeck) {
                        this.pairs = imported.slice(0, MAX_DECK_PAIRS);
                    } else {
                        const room = Math.max(0, MAX_DECK_PAIRS - this.pairs.length);
                        this.pairs.push(...imported.slice(0, room));
                    }
                    this.starterLabel = '';
                    this.saveAndRender();
                    this.toast(`Imported ${imported.length} pairs!`, 'success');
                }
            });
        }
        this.bulkImportModal.open();
    },

    pickMixedImageUrl: async function () {
        if (!window.KlassKitMediaInput || typeof window.KlassKitMediaInput.promptImageUrl !== 'function') return;
        const url = await window.KlassKitMediaInput.promptImageUrl({
            title: 'Card Image Link',
            currentUrl: this.pendingMixedUrl || '',
            toolId: 'card_match',
            setId: this.activePresetId
        });
        if (!url) return;
        this.pendingMixedUrl = url;
        const fileInput = document.getElementById('mixed-file');
        if (fileInput) fileInput.value = '';
        this.markDropZoneUrl('mixed-drop', 'Image link ready');
    },

    pickDualImageUrl: async function (slotNum) {
        if (!window.KlassKitMediaInput || typeof window.KlassKitMediaInput.promptImageUrl !== 'function') return;
        const url = await window.KlassKitMediaInput.promptImageUrl({
            title: `Card ${slotNum} Image Link`,
            currentUrl: this.pendingDualUrls[slotNum] || '',
            toolId: 'card_match',
            setId: this.activePresetId
        });
        if (!url) return;
        this.pendingDualUrls[slotNum] = url;
        const fileInput = document.getElementById(`img${slotNum}-file`);
        if (fileInput) fileInput.value = '';
        this.markDropZoneUrl(`img${slotNum}-drop`, 'Image link ready');
    },

    withButtonBusy: async function (btn, task) {
        if (!btn) return task();
        const originalHTML = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Adding...</span>';
        refreshLucideIcons(btn);
        try {
            return await task();
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalHTML;
            refreshLucideIcons(btn);
        }
    },

    processImageUpload: async function (file) {
        if (window.KlassKitMediaInput && typeof window.KlassKitMediaInput.uploadFile === 'function') {
            return await window.KlassKitMediaInput.uploadFile(file, {
                toolId: 'card_match',
                setId: this.activePresetId
            });
        }
        const user = typeof getCloudUser === 'function' ? await getCloudUser() : null;
        if (user && typeof uploadMedia === 'function') {
            return await uploadMedia(file, 'card_match', this.activePresetId);
        }
        return await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    },

    addMixedPair: async function () {
        if (this.pairs.length >= MAX_DECK_PAIRS) return this.toast(`Max ${MAX_DECK_PAIRS} pairs allowed!`, 'error');

        const btn = document.getElementById('add-mixed-btn');
        const txtInput = document.getElementById('mixed-text');
        const imgInput = document.getElementById('mixed-file');
        const textVal = txtInput?.value.trim() || '';
        const file = imgInput?.files?.[0] || null;
        const urlVal = this.pendingMixedUrl || '';

        if (!textVal || (!file && !urlVal)) {
            return this.toast('Please provide both text and an image.', 'error');
        }

        await this.withButtonBusy(btn, async () => {
            try {
                const imgSource = file ? await this.processImageUpload(file) : urlVal;
                this.pairs.push({
                    id: generatePairId(),
                    type: 'text-image',
                    item1: { type: 'text', content: textVal },
                    item2: { type: 'image', content: imgSource }
                });

                if (txtInput) txtInput.value = '';
                if (imgInput) imgInput.value = '';
                this.pendingMixedUrl = '';
                this.starterLabel = '';
                this.resetDropZone('mixed-drop', 'Click, drag, or paste image here', 'upload-cloud');
                this.saveAndRender();
                this.toast('Text ↔ Image pair added!', 'success');
            } catch (err) {
                console.error('Mixed Pair Add Failed:', err);
                this.toast(`Upload failed: ${err.message || 'Unknown error'}`, 'error');
            }
        });
    },

    addImagePair: async function () {
        if (this.pairs.length >= MAX_DECK_PAIRS) return this.toast(`Max ${MAX_DECK_PAIRS} pairs allowed!`, 'error');

        const btn = document.getElementById('add-image-btn');
        const f1 = document.getElementById('img1-file')?.files?.[0] || null;
        const f2 = document.getElementById('img2-file')?.files?.[0] || null;
        const u1 = this.pendingDualUrls[1] || '';
        const u2 = this.pendingDualUrls[2] || '';

        if ((!f1 && !u1) || (!f2 && !u2)) {
            return this.toast('Please provide both images.', 'error');
        }

        await this.withButtonBusy(btn, async () => {
            try {
                const src1 = f1 ? await this.processImageUpload(f1) : u1;
                const src2 = f2 ? await this.processImageUpload(f2) : u2;

                this.pairs.push({
                    id: generatePairId(),
                    type: 'image-image',
                    item1: { type: 'image', content: src1 },
                    item2: { type: 'image', content: src2 }
                });

                document.getElementById('img1-file').value = '';
                document.getElementById('img2-file').value = '';
                this.pendingDualUrls = { 1: '', 2: '' };
                this.starterLabel = '';
                this.resetDropZone('img1-drop', 'Card 1', 'image');
                this.resetDropZone('img2-drop', 'Card 2', 'image');
                this.saveAndRender();
                this.toast('Image pair added!', 'success');
            } catch (err) {
                console.error('Image Pair Add Failed:', err);
                this.toast(`Upload failed: ${err.message || 'Unknown error'}`, 'error');
            }
        });
    },

    editPair: async function (idx) {
        const pair = this.pairs[idx];
        if (!pair || pair.item1?.type !== 'text' || pair.item2?.type !== 'text') return;
        const current = `${pair.item1.content} | ${pair.item2.content}`;
        let nextVal = null;
        if (typeof window.showInputModal === 'function') {
            nextVal = await new Promise((resolve) => {
                window.showInputModal({
                    title: 'Edit Pair',
                    description: 'Separate the two cards with | or a comma.',
                    placeholder: 'Hot | Cold',
                    defaultValue: current,
                    confirmText: 'Save Pair',
                    cancelText: 'Cancel',
                    icon: 'pencil',
                    iconColor: 'blue',
                    onConfirm: (val) => resolve(val),
                    onCancel: () => resolve(null)
                });
            });
        } else {
            nextVal = window.prompt('Edit pair (Term | Match):', current);
        }
        if (nextVal === null) return;
        const parsed = this.parsePairLine(nextVal, false);
        if (!parsed) return;
        pair.item1.content = parsed[0];
        pair.item2.content = parsed[1];
        this.saveAndRender();
        this.toast('Pair updated!', 'success');
    },

    dedupePairs: function () {
        if (this.pairs.length < 2) return this.toast('No duplicate pairs to remove.');
        const seen = new Set();
        const unique = [];
        let removed = 0;

        for (const pair of this.pairs) {
            const key = `${pair.type}|${pair.item1.type}:${pair.item1.content.trim().toLowerCase()}|${pair.item2.type}:${pair.item2.content.trim().toLowerCase()}`;
            if (seen.has(key)) {
                removed++;
            } else {
                seen.add(key);
                unique.push(pair);
            }
        }

        if (removed > 0) {
            this.pairs = unique;
            this.saveAndRender();
            this.toast(`Removed ${removed} duplicate ${removed > 1 ? 'pairs' : 'pair'}!`, 'success');
        } else {
            this.toast('No duplicate pairs found.');
        }
    },

    clearPairs: async function () {
        if (this.pairs.length === 0) return;
        const message = `Remove all ${this.pairs.length} pairs from this deck?`;
        const confirmed = typeof window.showConfirmModal === 'function'
            ? await window.showConfirmModal(message, {
                title: 'Clear Active Deck?',
                confirmText: 'Clear All',
                cancelText: 'Cancel',
                icon: 'trash-2',
                iconColor: 'pink'
            })
            : window.confirm(message);
        if (!confirmed) return;

        const mediaUrls = collectCmMediaUrlsFromPairs(this.pairs);
        this.pairs = [];
        this.starterLabel = '';
        this.saveAndRender();
        void cleanupOrphanedCmMedia(mediaUrls, null);
        this.toast('All pairs cleared!', 'success');
    },

    saveAndRender: async function () {
        if (!_cmIsHydrating && _cmSetsLib) {
            _cmSetsLib.markDirty({ syncBar: true });
        }
        this.renderPairList();
        this.syncStartBtnState();
        this.updateHeaderContext();
    },

    renderPairList: function () {
        const container = document.getElementById('pairs-list');
        const countBadge = document.getElementById('pair-count');
        if (!container || !countBadge) return;
        countBadge.innerText = `${this.pairs.length} ${this.pairs.length === 1 ? 'pair' : 'pairs'}`;

        if (this.pairs.length === 0) {
            container.innerHTML = `
                <div class="flex flex-col items-center justify-center py-8 text-ink-muted">
                    <i data-lucide="layers-2" class="w-8 h-8 mb-2 opacity-40"></i>
                    <p class="font-bold uppercase tracking-widest text-[11px]">Deck is empty (add at least 2 pairs)</p>
                </div>
            `;
            refreshLucideIcons(container);
            return;
        }

        const frag = document.createDocumentFragment();
        const renderItem = (item) => {
            if (item.type === 'text') {
                const safeText = escapeHTML(item.content);
                return `<span class="px-2 py-0.5 bg-surface-muted border border-line-muted rounded-md text-xs font-bold text-ink truncate max-w-[115px]" title="${safeText}">${safeText}</span>`;
            }
            const safeUrl = escapeHTML(item.content);
            return `<div class="w-8 h-8 rounded-lg border border-line overflow-hidden card-preview shrink-0"><img src="${safeUrl}" alt="Card preview" class="w-full h-full object-cover"></div>`;
        };

        this.pairs.forEach((pair, idx) => {
            const div = document.createElement('div');
            div.className = 'flex items-center justify-between bg-card p-2 rounded-xl border-2 border-line shadow-hard-sm gap-2';

            const isBothText = pair.item1?.type === 'text' && pair.item2?.type === 'text';
            const icon = pair.type === 'text-text' ? 'type' : pair.type === 'image-image' ? 'copy' : 'image-plus';
            const colorClass = pair.type === 'text-text' ? 'bg-pink text-on-pink' : pair.type === 'image-image' ? 'bg-green text-on-green' : 'bg-blue text-on-blue';

            div.innerHTML = `
                <div class="flex items-center gap-2 min-w-0">
                    <div class="${colorClass} p-1.5 rounded-lg border border-line shrink-0">
                        <i data-lucide="${icon}" class="w-3.5 h-3.5"></i>
                    </div>
                    <div class="flex items-center gap-1.5 min-w-0">
                        ${renderItem(pair.item1)}
                        <i data-lucide="arrow-right-left" class="w-3 h-3 text-ink-muted shrink-0"></i>
                        ${renderItem(pair.item2)}
                    </div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                    ${isBothText ? `<button type="button" onclick="app.editPair(${idx})" aria-label="Edit pair ${idx + 1}" class="p-1 text-ink-muted hover:text-blue-ink transition-colors"><i data-lucide="pencil" class="w-4 h-4"></i></button>` : ''}
                    <button type="button" onclick="app.removePair(${idx})" aria-label="Remove pair ${idx + 1}" class="p-1 text-ink-muted hover:text-pink-ink transition-colors">
                        <i data-lucide="x-circle" class="w-4 h-4"></i>
                    </button>
                </div>
            `;
            frag.appendChild(div);
        });
        container.replaceChildren(frag);
        this.hydrateThumbnails(container);
        refreshLucideIcons(container);
    },

    async hydrateThumbnails(rootEl) {
        const scope = rootEl || document;
        const cloudThumbs = Array.from(scope.querySelectorAll('.card-preview img, #game-grid img'))
            .filter((img) => {
                const rawSrc = img.getAttribute('src') || '';
                return rawSrc.includes('klasskit-media') || rawSrc.startsWith('kkmedia://');
            });
        if (cloudThumbs.length === 0) return;
        const hasBatch = typeof resolveMediaUrls === 'function';
        const hasSingle = typeof resolveMediaUrl === 'function';
        if (!hasBatch && !hasSingle) return;
        const srcs = cloudThumbs.map((img) => img.getAttribute('src') || '');
        const signedUrls = hasBatch
            ? await resolveMediaUrls(srcs)
            : await Promise.all(srcs.map((s) => resolveMediaUrl(s)));
        cloudThumbs.forEach((img, idx) => {
            if (signedUrls[idx]) img.src = signedUrls[idx];
        });
    },

    removePair: function (idx) {
        const pair = this.pairs[idx];
        const removedUrls = pair ? collectCmMediaUrlsFromPairs([pair]) : [];
        this.pairs.splice(idx, 1);
        this.saveAndRender();
        if (removedUrls.length > 0) {
            void cleanupOrphanedCmMedia(removedUrls, null);
        }
    },

    // --- GAME LOGIC & AUTO-FIT GRID ---
    scheduleGridFit: function () {
        if (this._fitRafId) cancelAnimationFrame(this._fitRafId);
        this._fitRafId = requestAnimationFrame(() => {
            this._fitRafId = 0;
            this.fitGameGrid();
        });
    },

    fitGameGrid: function () {
        const grid = document.getElementById('game-grid');
        const wrap = document.getElementById('game-grid-wrap');
        if (!grid || !wrap) return;
        const count = this._cardEls.length;
        if (count === 0) return;

        // Read container dimensions once before writing CSS custom properties
        const width = wrap.clientWidth;
        const height = wrap.clientHeight;
        if (width < 40 || height < 40) return;

        const isMobile = window.innerWidth < 768;
        const best = isMobile ? null : computeOptimalGrid(width, height, count);

        if (!best) {
            grid.classList.add('is-scrollable');
            this._gridCols = Math.max(2, Math.floor((width + 10) / 106));
            grid.style.setProperty('--cm-gap', '10px');
            return;
        }

        grid.classList.remove('is-scrollable');
        this._gridCols = best.cols;
        grid.style.setProperty('--cm-cols', String(best.cols));
        grid.style.setProperty('--cm-rows', String(best.rows));
        grid.style.setProperty('--cm-gap', `${best.gap}px`);
        grid.style.setProperty('--cm-card-w', `${Math.floor(best.cellW)}px`);
        grid.style.setProperty('--cm-card-h', `${Math.floor(best.cellH)}px`);
    },

    startGame: async function () {
        if (this.pairs.length < 2) {
            this.toast('Need at least 2 pairs!', 'error');
            return;
        }

        this.clearPendingTimers();
        document.getElementById('win-modal')?.classList.remove('is-open');

        // Slice round pairs if roundSize is configured
        const limit = this.settings.roundSize > 0 ? Math.min(this.settings.roundSize, this.pairs.length) : this.pairs.length;
        this.roundPairs = shuffleArray(this.pairs).slice(0, limit);

        let cards = [];
        this.roundPairs.forEach((pair, pairIdx) => {
            const matchKey = `m_${pairIdx}`;
            cards.push({ id: `${matchKey}_1`, matchId: matchKey, type: pair.item1.type, content: pair.item1.content });
            cards.push({ id: `${matchKey}_2`, matchId: matchKey, type: pair.item2.type, content: pair.item2.content });
        });

        const imageCards = cards.filter((c) => c.type === 'image');
        if (imageCards.length > 0 && (typeof resolveMediaUrls === 'function' || typeof resolveMediaUrl === 'function')) {
            const srcs = imageCards.map((c) => c.content);
            const signedUrls = typeof resolveMediaUrls === 'function'
                ? await resolveMediaUrls(srcs)
                : await Promise.all(srcs.map((s) => resolveMediaUrl(s)));
            imageCards.forEach((card, idx) => {
                if (signedUrls[idx]) card.content = signedUrls[idx];
            });
        }

        cards = shuffleArray(cards);

        const grid = document.getElementById('game-grid');
        if (!grid) return;
        grid.className = 'cm-card-grid';

        const frag = document.createDocumentFragment();
        const cardEls = [];
        const showNumbers = this.settings.showNumbers !== false;

        cards.forEach((card, index) => {
            const el = document.createElement('div');
            const reduceMotion = prefersReducedMotion();
            el.className = reduceMotion ? 'game-card' : 'game-card is-dealing';
            if (!reduceMotion) {
                el.style.setProperty('--deal-delay', `${Math.min(index * 24, 360)}ms`);
                el.addEventListener('animationend', () => el.classList.remove('is-dealing'), { once: true });
            }
            el.dataset.index = String(index);
            el.dataset.matchId = card.matchId;
            el.dataset.type = card.type;
            el.dataset.text = card.type === 'text' ? card.content : '';
            el.setAttribute('role', 'button');
            el.setAttribute('tabindex', '0');
            el.setAttribute('aria-label', `Card ${index + 1}`);

            let innerContent = '';
            if (card.type === 'image') {
                const safeSrc = escapeHTML(card.content);
                innerContent = `<div class="card-face-media"><img src="${safeSrc}" alt="Memory card" draggable="false"></div>`;
            } else {
                const safeText = escapeHTML(card.content);
                const lenClass = getCardLenClass(card.content.length);
                innerContent = `
                    <div class="card-face-text-wrap">
                        <span class="card-face-text ${lenClass}">${safeText}</span>
                    </div>
                    <button type="button" class="card-speak-btn" aria-label="Speak ${safeText}" title="Speak">
                        <i data-lucide="volume-2" class="w-3.5 h-3.5"></i>
                    </button>
                `;
            }

            const cardBackHtml = window.KlassKitCardBack
                ? window.KlassKitCardBack.render(showNumbers ? { number: index + 1 } : {})
                : (showNumbers ? `<span class="font-heading font-bold text-ink">${index + 1}</span>` : '');

            el.innerHTML = `
                <div class="card-inner">
                    <div class="card-front">
                        ${cardBackHtml}
                    </div>
                    <div class="card-back">
                        <span class="card-match-badge" aria-hidden="true">
                            <i data-lucide="check" class="w-3 h-3 stroke-[3]"></i>
                        </span>
                        ${innerContent}
                    </div>
                </div>
            `;

            cardEls.push(el);
            frag.appendChild(el);
        });

        this._cardEls = cardEls;
        grid.replaceChildren(frag);
        refreshLucideIcons(grid);

        this._elapsedBeforePause = 0;
        this._timerPaused = false;
        this.gameState = {
            active: true,
            isPeeking: false,
            flipped: [],
            matched: [],
            moves: 0,
            streak: 0,
            startTime: Date.now(),
            timerInterval: null,
            teamScores: [0, 0, 0, 0],
            currentTeam: 0
        };

        this.updateHudUI();
        this.updateTimer();
        this.updateHeaderContext();
        this.fitGameGrid();

        if (this.settings.peekDuration > 0) {
            this.runStartPeek(this.settings.peekDuration);
        } else {
            this.gameState.timerInterval = setInterval(() => this.updateTimer(), 1000);
        }

        AudioEngine.init();
    },

    runStartPeek: function (seconds) {
        this.gameState.isPeeking = true;
        this.gameState.active = false;
        const cards = this._cardEls;
        cards.forEach((c) => c.classList.add('flipped'));
        AudioEngine.playPeek();

        const banner = document.getElementById('peek-banner');
        const bannerText = document.getElementById('peek-banner-text');
        let remaining = seconds;
        if (banner && bannerText) {
            bannerText.textContent = `Memorize! ${remaining}s`;
            banner.classList.remove('is-hidden');
        }

        this.peekInterval = setInterval(() => {
            remaining--;
            if (remaining > 0 && bannerText) {
                bannerText.textContent = `Memorize! ${remaining}s`;
            }
        }, 1000);

        this.peekTimeout = setTimeout(() => {
            clearInterval(this.peekInterval);
            this.peekInterval = null;
            this.peekTimeout = null;
            if (banner) banner.classList.add('is-hidden');
            cards.forEach((c) => c.classList.remove('flipped'));
            this.gameState.isPeeking = false;
            this.gameState.active = true;
            this._elapsedBeforePause = 0;
            this.gameState.startTime = Date.now();
            this.gameState.timerInterval = setInterval(() => this.updateTimer(), 1000);
            AudioEngine.playFlip();
        }, seconds * 1000);
    },

    peekCards: function () {
        if (!this.gameState.active || this.gameState.isPeeking || this.gameState.flipped.length > 0) return;
        this.gameState.isPeeking = true;
        const unMatched = this._cardEls.filter((c) => !c.classList.contains('matched'));
        if (unMatched.length === 0) {
            this.gameState.isPeeking = false;
            return;
        }
        AudioEngine.playPeek();
        unMatched.forEach((c) => c.classList.add('flipped'));
        this.peekTimeout = setTimeout(() => {
            unMatched.forEach((c) => c.classList.remove('flipped'));
            this.gameState.isPeeking = false;
            this.peekTimeout = null;
            AudioEngine.playFlip();
        }, 2000);
    },

    handleCardClick: function (index) {
        const { flipped, active, isPeeking } = this.gameState;
        const cardEl = this._cardEls[index];
        if (!cardEl || !active || isPeeking) return;
        if (flipped.includes(index) || cardEl.classList.contains('matched')) return;
        if (flipped.length >= 2) return;

        AudioEngine.playFlip();
        cardEl.classList.add('flipped');
        flipped.push(index);

        if (this.settings.ttsMode === 'flip' && cardEl.dataset.text) {
            speakText(cardEl.dataset.text);
        }

        if (flipped.length === 2) {
            this.gameState.moves++;
            this.updateHudUI();
            this.checkMatch();
        }
    },

    checkMatch: function () {
        const [idx1, idx2] = this.gameState.flipped;
        const card1 = this._cardEls[idx1];
        const card2 = this._cardEls[idx2];
        if (!card1 || !card2) return;

        const match1 = card1.dataset.matchId;
        const match2 = card2.dataset.matchId;

        // Wait for Card 2's 3D flip transition (~460ms) before running match-pop or mismatch-shake
        this.resolveTimeout = setTimeout(() => {
            this.resolveTimeout = null;
            if (!this.gameState.active) return;

            if (match1 === match2) {
                AudioEngine.playMatch();
                card1.classList.add('matched');
                card2.classList.add('matched');
                this.gameState.matched.push(match1);
                this.gameState.flipped = [];
                this.gameState.streak++;

                if (this.settings.ttsMode === 'match') {
                    const textToSpeak = card1.dataset.text || card2.dataset.text;
                    if (textToSpeak) speakText(textToSpeak);
                }

                if (this.settings.teamCount > 1) {
                    const teamColor = TEAM_COLORS[this.gameState.currentTeam % TEAM_COLORS.length];
                    if (teamColor?.badgeClass) {
                        card1.querySelector('.card-match-badge')?.classList.add(teamColor.badgeClass);
                        card2.querySelector('.card-match-badge')?.classList.add(teamColor.badgeClass);
                    }
                    this.gameState.teamScores[this.gameState.currentTeam]++;
                    if (this.settings.turnRule === 'alternate') {
                        this.gameState.currentTeam = (this.gameState.currentTeam + 1) % this.settings.teamCount;
                    }
                }
                this.updateHudUI();

                if (this.gameState.matched.length === this.roundPairs.length) {
                    this.handleWin();
                }
            } else {
                AudioEngine.playMismatch();
                this.gameState.streak = 0;
                card1.classList.add('mismatch');
                card2.classList.add('mismatch');
                this.mismatchTimeout = setTimeout(() => {
                    card1.classList.remove('flipped', 'mismatch');
                    card2.classList.remove('flipped', 'mismatch');
                    this.gameState.flipped = [];
                    this.mismatchTimeout = null;
                    if (this.settings.teamCount > 1) {
                        this.gameState.currentTeam = (this.gameState.currentTeam + 1) % this.settings.teamCount;
                    }
                    this.updateHudUI();
                    AudioEngine.playFlip();
                }, this.settings.flipDelay || 700);
            }
        }, 460);
    },

    handleWin: function () {
        this.clearPendingTimers();
        this.gameState.active = false;
        AudioEngine.playWin();

        const timerStr = document.getElementById('timer')?.innerText || '00:00';
        const moves = this.gameState.moves || 1;
        const accuracy = Math.min(100, Math.round((this.roundPairs.length / moves) * 100));

        document.getElementById('final-time').innerText = timerStr;
        document.getElementById('final-moves').innerText = String(this.gameState.moves);
        document.getElementById('final-accuracy').innerText = `${accuracy}%`;

        const titleEl = document.getElementById('win-modal-title');
        const subEl = document.getElementById('win-subtitle');
        const podiumEl = document.getElementById('win-team-podium');

        if (this.settings.teamCount > 1 && podiumEl) {
            const scores = [];
            for (let i = 0; i < this.settings.teamCount; i++) {
                scores.push({
                    idx: i,
                    name: this.settings.teamNames[i] || `Team ${i + 1}`,
                    score: this.gameState.teamScores[i] || 0
                });
            }
            const sorted = scores.slice().sort((a, b) => b.score - a.score);
            const topScore = sorted[0].score;
            const winners = sorted.filter((t) => t.score === topScore);
            if (titleEl) {
                titleEl.textContent = winners.length > 1 ? "It's a Tie!" : `${winners[0].name} Wins!`;
            }
            if (subEl) {
                subEl.textContent = winners.length > 1
                    ? `${winners.map((w) => w.name).join(' & ')} tied with ${topScore} pairs!`
                    : `Finished with ${topScore} matched pairs!`;
            }
            podiumEl.classList.remove('is-hidden');
            podiumEl.innerHTML = sorted.map((t) => {
                const c = TEAM_COLORS[t.idx % TEAM_COLORS.length];
                return `
                    <div class="bg-surface-muted border-2 ${t.score === topScore ? 'border-orange' : 'border-line-muted'} rounded-xl px-3 py-2 flex items-center justify-between">
                        <span class="flex items-center gap-2 font-heading font-bold text-xs text-ink truncate">
                            <span class="team-dot ${c.dot}"></span>
                            <span class="truncate">${escapeHTML(t.name)}</span>
                        </span>
                        <span class="font-mono font-bold text-sm text-ink">${t.score}</span>
                    </div>
                `;
            }).join('');
        } else {
            if (titleEl) titleEl.textContent = 'Round Complete!';
            if (subEl) subEl.textContent = 'Amazing memory skills!';
            if (podiumEl) podiumEl.classList.add('is-hidden');
        }

        const reviewEl = document.getElementById('win-pairs-review');
        if (reviewEl) {
            reviewEl.innerHTML = this.roundPairs.map((p) => {
                const t1 = p.item1?.type === 'text' ? p.item1.content : '[Image]';
                const t2 = p.item2?.type === 'text' ? p.item2.content : '[Image]';
                const speakVal = p.item1?.type === 'text' ? p.item1.content : (p.item2?.type === 'text' ? p.item2.content : '');
                return `
                    <div class="flex items-center justify-between gap-2 bg-card border border-line-muted rounded-lg px-2.5 py-1.5 text-xs">
                        <span class="font-bold text-ink truncate">${escapeHTML(t1)} <span class="text-ink-muted mx-1">↔</span> ${escapeHTML(t2)}</span>
                        ${speakVal ? `<button type="button" data-speak-review="${escapeHTML(speakVal)}" class="text-blue-ink hover:underline shrink-0 font-bold" aria-label="Speak ${escapeHTML(speakVal)}"><i data-lucide="volume-2" class="w-3.5 h-3.5"></i></button>` : ''}
                    </div>
                `;
            }).join('');
            refreshLucideIcons(reviewEl);
        }

        if (typeof confetti === 'function' && !prefersReducedMotion()) {
            const styles = getComputedStyle(document.documentElement);
            const colors = ['--color-pink', '--color-orange', '--color-green', '--color-blue']
                .map((v) => styles.getPropertyValue(v).trim())
                .filter(Boolean);
            confetti({
                particleCount: 110,
                spread: 70,
                origin: { y: 0.6 },
                colors: colors.length ? colors : undefined
            });
        }

        this.winTimeout = setTimeout(() => {
            document.getElementById('win-modal')?.classList.add('is-open');
            this.winTimeout = null;
        }, 400);
    },

    updateTimer: function () {
        const runningMs = this.gameState.startTime ? (Date.now() - this.gameState.startTime) : 0;
        const diff = Math.max(0, Math.floor((this._elapsedBeforePause + runningMs) / 1000));
        const m = Math.floor(diff / 60).toString().padStart(2, '0');
        const s = (diff % 60).toString().padStart(2, '0');
        const str = `${m}:${s}`;
        const timerEl = document.getElementById('timer');
        const teamTimerEl = document.getElementById('team-timer-badge');
        if (timerEl) timerEl.innerText = str;
        if (teamTimerEl) teamTimerEl.innerText = str;
    },

    updateHudUI: function () {
        const total = this.roundPairs.length;
        const matched = this.gameState.matched.length;
        const pairsStr = `${matched} / ${total}`;

        const movesEl = document.getElementById('moves');
        const pairsEl = document.getElementById('pairs-progress');
        const teamPairsEl = document.getElementById('team-pairs-badge');
        const streakEl = document.getElementById('streak-badge');
        if (movesEl) movesEl.innerText = String(this.gameState.moves);
        if (pairsEl) pairsEl.innerText = pairsStr;
        if (teamPairsEl) teamPairsEl.innerText = pairsStr;

        const isTeam = this.settings.teamCount > 1;
        if (streakEl) {
            const showStreak = !isTeam && this.gameState.streak >= 2;
            streakEl.classList.toggle('is-hidden', !showStreak);
            if (showStreak) streakEl.textContent = `${this.gameState.streak} Streak!`;
        }

        const teamBoard = document.getElementById('team-scoreboard');
        const soloStats = document.getElementById('solo-stats');
        const teamCompact = document.getElementById('team-compact-stats');

        if (teamBoard) teamBoard.classList.toggle('is-hidden', !isTeam);
        if (soloStats) soloStats.classList.toggle('is-hidden', isTeam);
        if (teamCompact) teamCompact.classList.toggle('is-hidden', !isTeam);

        if (isTeam && teamBoard) {
            const frag = document.createDocumentFragment();
            for (let i = 0; i < this.settings.teamCount; i++) {
                const c = TEAM_COLORS[i % TEAM_COLORS.length];
                const isTurn = this.gameState.currentTeam === i;
                const pill = document.createElement('button');
                pill.type = 'button';
                pill.dataset.teamIdx = String(i);
                pill.title = 'Click to switch active turn';
                pill.setAttribute('aria-pressed', String(isTurn));
                pill.className = `team-pill ${isTurn ? 'is-active-turn' : ''}`;
                pill.innerHTML = `
                    <span class="team-dot ${c.dot}"></span>
                    <span class="truncate max-w-[110px]">${escapeHTML(this.settings.teamNames[i] || `Team ${i + 1}`)}</span>
                    <span class="px-1.5 py-0.5 rounded-md bg-surface-muted font-mono text-xs">${this.gameState.teamScores[i] || 0}</span>
                    ${isTurn ? '<span class="text-[9px] uppercase tracking-wider text-orange font-black">TURN</span>' : ''}
                `;
                frag.appendChild(pill);
            }
            teamBoard.replaceChildren(frag);
        }
    },

    restartGame: function () {
        document.getElementById('win-modal')?.classList.remove('is-open');
        this.clearPendingTimers();
        this.startGame();
    },

    toast: function (msg, type = 'info') {
        const el = document.getElementById('toast');
        const txt = document.getElementById('toast-msg');
        if (!el || !txt) return;
        const container = el.querySelector('div');
        if (!container) return;

        txt.innerText = msg;
        if (container.dataset.toastType !== type) {
            container.dataset.toastType = type;
            const oldIcon = container.querySelector('i, svg');
            if (oldIcon) oldIcon.remove();
            const icon = document.createElement('i');
            if (type === 'success') {
                icon.setAttribute('data-lucide', 'check-circle');
                icon.className = 'w-4 h-4 text-green-ink shrink-0';
            } else if (type === 'error') {
                icon.setAttribute('data-lucide', 'alert-circle');
                icon.className = 'w-4 h-4 text-pink-ink shrink-0';
            } else {
                icon.setAttribute('data-lucide', 'info');
                icon.className = 'w-4 h-4 text-blue-ink shrink-0';
            }
            container.prepend(icon);
            refreshLucideIcons(container);
        }

        if (this.toastTimeout) clearTimeout(this.toastTimeout);
        el.classList.remove('opacity-0', 'translate-y-24');
        this.toastTimeout = setTimeout(() => {
            el.classList.add('opacity-0', 'translate-y-24');
            this.toastTimeout = null;
        }, 3000);
    }
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => app.init());
} else {
    app.init();
}

(function () {
    const IS_SV_PLAYER = new URLSearchParams(location.search).has('player') || new URLSearchParams(location.search).has('sv');
    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('cardmatch-sync') : null;
    if (!bc) return;
    let raf = null;

    function pushSnapshot() {
        if (IS_SV_PLAYER) return;
        const grid = document.getElementById('game-grid');
        const screen = document.getElementById('game-screen');
        const board = document.getElementById('team-scoreboard');
        if (!grid || !screen) return;
        try {
            bc.postMessage({
                type: 'stage-snapshot',
                inGame: !screen.classList.contains('is-hidden'),
                gridClass: grid.className,
                gridStyle: grid.getAttribute('style') || '',
                gridHtml: grid.innerHTML,
                boardHidden: board ? board.classList.contains('is-hidden') : true,
                boardHtml: board ? board.innerHTML : ''
            });
        } catch (_) {}
    }

    function schedulePush() {
        if (raf) return;
        raf = requestAnimationFrame(() => { raf = null; pushSnapshot(); });
    }

    if (IS_SV_PLAYER) {
        document.body.classList.add('in-game-viewport');
        let retryId = null;
        bc.onmessage = (evt) => {
            const d = evt && evt.data;
            if (!d || d.type !== 'stage-snapshot') return;
            if (retryId) { clearInterval(retryId); retryId = null; }
            document.body.classList.add('in-game-viewport');
            document.getElementById('mode-selection')?.classList.add('is-hidden');
            const screen = document.getElementById('game-screen');
            const grid = document.getElementById('game-grid');
            const board = document.getElementById('team-scoreboard');
            if (screen) screen.classList.remove('is-hidden');
            if (grid) {
                if (d.gridClass) grid.className = d.gridClass;
                if (d.gridStyle) grid.setAttribute('style', d.gridStyle);
                grid.innerHTML = d.gridHtml || '';
            }
            if (board) {
                board.classList.toggle('is-hidden', Boolean(d.boardHidden));
                board.innerHTML = d.boardHtml || '';
            }
        };
        const ping = () => { try { bc.postMessage({ type: 'player-ready' }); } catch (_) {} };
        ping();
        retryId = setInterval(ping, 700);
    } else {
        bc.onmessage = (evt) => { if (evt.data?.type === 'player-ready') pushSnapshot(); };
        const target = document.getElementById('game-screen');
        if (target && typeof MutationObserver !== 'undefined') {
            new MutationObserver(schedulePush).observe(target, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
        }
        document.querySelector('[data-kk-sv-broadcast]')?.addEventListener('click', () => setTimeout(pushSnapshot, 250));
    }
})();
