// --- 1. HELPERS ---
function refreshLucideIcons() {
    if (typeof lucide !== 'undefined' && lucide && typeof lucide.createIcons === 'function') {
        lucide.createIcons();
    }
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
            this.ctx.resume().catch(() => { });
        }
    },
    playTone: function (freq, type, duration, vol = 0.1) {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    },
    playFlip: function () { this.playTone(400, 'sine', 0.1, 0.05); },
    playMatch: function () {
        this.playTone(600, 'triangle', 0.1, 0.1);
        setTimeout(() => this.playTone(800, 'triangle', 0.2, 0.1), 100);
    },
    playWin: function () {
        const notes = [523.25, 659.25, 783.99, 1046.50];
        notes.forEach((n, i) => setTimeout(() => this.playTone(n, 'square', 0.3, 0.1), i * 150));
    },
};

// --- 3. DATABASE (LocalImages IDB + Legacy Reader + KlassKitSets) ---
const DB_NAME = 'KlassKitMemoryDB_V3';
const DB_VERSION = 2; // Bumped from 1 -> 2 to add LocalImages object store
const STORE_NAME = 'Presets';
const IMG_STORE_NAME = 'LocalImages';
const CM_IDB_PREFIX = 'kk_idb_img:';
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
        } catch (e) {}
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
            } catch (e) {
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

function getAllReferencedCmMediaUrls(excludeSetId) {
    const refs = new Set();
    if (_cmSetsLib) {
        _cmSetsLib.getSets().forEach((s) => {
            if (!s || (excludeSetId != null && s.id === excludeSetId)) return;
            collectCmMediaUrlsFromPairs(s.pairs).forEach((u) => refs.add(u));
        });
    }
    collectCmMediaUrlsFromPairs(app.pairs).forEach((u) => refs.add(u));
    return refs;
}

function cleanupOrphanedCmMedia(candidateUrls, excludeSetId) {
    if (!Array.isArray(candidateUrls) || candidateUrls.length === 0 || typeof deleteMediaFromUrl !== 'function') return;
    const stillReferenced = getAllReferencedCmMediaUrls(excludeSetId);
    Array.from(new Set(candidateUrls)).forEach((url) => {
        if (url && url.includes('klasskit-media') && !stillReferenced.has(url)) {
            deleteMediaFromUrl(url).catch((e) => console.warn('Cloud delete failed:', e));
        }
    });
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
        const startBtn = document.getElementById('start-game-btn');
        if (startBtn) startBtn.disabled = app.pairs.length < 2;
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
                const startBtn = document.getElementById('start-game-btn');
                if (startBtn) startBtn.disabled = app.pairs.length < 2;
            } finally {
                _cmIsHydrating = false;
            }
        });
    }

    if (ctx && (ctx.source === 'library' || ctx.source === 'import-json' || ctx.source === 'blank')) {
        app.showConsole();
    }
}

function createCmSetsLibrary() {
    if (!window.KlassKitSets) return null;
    const LIBRARY_LS_KEY = 'kk_card_match_sets_v1';
    return window.KlassKitSets.create({
        id: 'card-match',
        appId: 'card-match',
        title: 'Match Decks',
        accentColor: 'blue',
        unitLabel: 'pair',
        unitLabelPlural: 'pairs',
        untitledLabel: 'Untitled Deck',
        unsavedSessionLabel: 'Unsaved Deck',
        mountBar: '#sets-library-slot',
        barVariant: 'inline',
        enableCtrlS: true,
        storageKey: 'kk_card_match_workspace_v1',
        libraryKey: LIBRARY_LS_KEY,
        metaKey: 'kk_card_match_meta_v1',
        cloudToolKey: 'card-match',
        onToast: (msg, type) => app.toast(msg, type === 'error' ? 'error' : type === 'success' ? 'success' : 'info'),
        onStateChange: ({ currentId, currentTitle, sets }) => {
            app.activePresetId = currentId || 'workspace';
            const titleEl = document.getElementById('console-deck-title');
            if (titleEl) {
                const activeRec = Array.isArray(sets) && currentId !== null && currentId !== undefined
                    ? sets.find((s) => String(s.id) === String(currentId))
                    : null;
                const displayTitle = activeRec
                    ? (activeRec.title || activeRec.name || 'Untitled Deck')
                    : (currentTitle && currentTitle !== 'Untitled Deck' ? currentTitle : 'Unsaved Deck');
                titleEl.textContent = displayTitle;
            }
        },
        getWorkspace: () => ({
            pairs: externalizeCmPairs(app.pairs)
        }),
        applyWorkspace: (wsData, ctx) => applyCmWorkspace(wsData, ctx),
        createBlankWorkspace: () => {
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
                app.toast('Invalid JSON backup file', 'error');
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

            const legacyPresets = await getAllLegacyPresets();
            legacyPresets.forEach((p, idx) => {
                if (!p || typeof p !== 'object') return;
                const legId = p.id != null ? String(p.id) : 'legacy_cm_' + idx;
                if (delMap[legId]) return;
                if (existing.some((cs) => cs.id === legId)) return;
                imported.push({
                    id: legId,
                    title: String(p.title || p.name || 'Saved Deck').trim() || 'Saved Deck',
                    pairs: externalizeCmPairs(p.pairs),
                    createdAt: Number(p.lastAccessed) || Date.now(),
                    updatedAt: Number(p.lastAccessed) || Date.now(),
                    lastUsed: Number(p.lastAccessed) || 0,
                    usageCount: 0
                });
            });

            const legacyV2 = await readLegacyV2ReadOnly();
            if (legacyV2 && legacyV2.length > 0) {
                const v2Id = 'legacy_cm_v2_pairs';
                if (!delMap[v2Id] && !existing.some((cs) => cs.id === v2Id) && !imported.some((cs) => cs.id === v2Id)) {
                    imported.push({
                        id: v2Id,
                        title: 'Migrated Pairs',
                        pairs: externalizeCmPairs(legacyV2),
                        createdAt: Date.now(),
                        updatedAt: Date.now(),
                        lastUsed: Date.now(),
                        usageCount: 0
                    });
                }
            }

            if (imported.length === 0) return null;
            imported.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
            return {
                sets: imported,
                workspace: { pairs: imported[0].pairs },
                activeId: imported[0].id
            };
        },
        parseCloudPayload: (raw) => {
            if (!raw || typeof raw !== 'object') return null;
            const deletedIds = raw.deletedIds && typeof raw.deletedIds === 'object' ? raw.deletedIds : {};
            let localSets = [];
            try {
                const localRaw = localStorage.getItem(LIBRARY_LS_KEY);
                if (localRaw) localSets = JSON.parse(localRaw) || [];
            } catch (e) {}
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
            return null;
        },
        buildCloudPayload: ({ workspace, sets, meta, deletedIds }) => {
            const extWsPairs = externalizeCmPairs(workspace?.pairs);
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
                cleanupOrphanedCmMedia(collectCmMediaUrlsFromPairs(rec?.pairs), id);
            }
        }
    });
}

// --- 4. APP LOGIC ---
const app = {
    _initialized: false,
    pairs: [],
    activePresetId: 'workspace',
    presetToDeleteCallback: null,
    toastTimeout: null,
    mismatchTimeout: null,
    winTimeout: null,
    gameState: {
        active: false,
        flipped: [],
        matched: [],
        moves: 0,
        startTime: null,
        timerInterval: null
    },

    openLibrary: function () {
        if (!_cmSetsLib) _cmSetsLib = createCmSetsLibrary();
        if (_cmSetsLib) _cmSetsLib.openLibrary();
    },

    init: async function () {
        if (this._initialized) return;
        this._initialized = true;

        this.updateSoundUI();
        this.setupEventListeners();
        this.toggleInputMode();

        _cmSetsLib = createCmSetsLibrary();
        if (_cmSetsLib) {
            const boot = _cmSetsLib.initLocal();
            if (boot && boot.workspace && Array.isArray(boot.workspace.pairs)) {
                applyCmWorkspace(boot.workspace, { source: 'local' });
            } else if (boot && boot.activeSet && Array.isArray(boot.activeSet.pairs)) {
                applyCmWorkspace({ pairs: boot.activeSet.pairs }, { source: 'local' });
            } else {
                this.renderPairList();
                const startBtn = document.getElementById('start-game-btn');
                if (startBtn) startBtn.disabled = this.pairs.length < 2;
            }
            _cmSetsLib.renderBar();
        } else {
            this.renderPairList();
            const startBtn = document.getElementById('start-game-btn');
            if (startBtn) startBtn.disabled = this.pairs.length < 2;
        }
        refreshLucideIcons();

        try {
            await dbPromise;
        } catch (err) {
            console.warn('[CardMatch] IndexedDB unavailable:', err);
        }

        if (_cmSetsLib) {
            try {
                await _cmSetsLib.runLegacyImport();
                _cmSetsLib.renderBar();
            } catch (err) {
                console.warn('[CardMatch] Legacy import failed:', err);
            }
        }

        // Auth Guard + Cloud Sync
        try {
            if (typeof requireAuth === 'function') {
                await requireAuth();
            }
        } catch (err) {
            console.warn('[CardMatch] Auth check skipped:', err);
        }

        if (_cmSetsLib) {
            try {
                await _cmSetsLib.syncFromCloud();
                _cmSetsLib.renderBar();
            } catch (err) {
                console.warn('[CardMatch] Cloud sync skipped:', err);
            }
        }
    },

    toggleTheme: function () {
        const isDark = document.documentElement.classList.toggle('dark');
        localStorage.setItem('theme_card-match', isDark ? 'dark' : 'light');
        refreshLucideIcons();
    },

    toggleSound: function () {
        AudioEngine.muted = !AudioEngine.muted;
        localStorage.setItem('sound_card-match', AudioEngine.muted ? 'muted' : 'unmuted');
        this.updateSoundUI();
        if (!AudioEngine.muted) AudioEngine.playFlip();
    },

    updateSoundUI: function () {
        const btn = document.getElementById('sound-toggle-btn');
        if (!btn) return;
        btn.setAttribute('aria-pressed', String(!AudioEngine.muted));
        btn.title = AudioEngine.muted ? 'Unmute Sound' : 'Mute Sound';
        btn.innerHTML = `<i data-lucide="${AudioEngine.muted ? 'volume-x' : 'volume-2'}" class="w-5 h-5 ${AudioEngine.muted ? 'text-slate-400' : ''}"></i>`;
        refreshLucideIcons();
    },

    clearPendingTimers: function () {
        if (this.gameState.timerInterval) {
            clearInterval(this.gameState.timerInterval);
            this.gameState.timerInterval = null;
        }
        if (this.mismatchTimeout) {
            clearTimeout(this.mismatchTimeout);
            this.mismatchTimeout = null;
        }
        if (this.winTimeout) {
            clearTimeout(this.winTimeout);
            this.winTimeout = null;
        }
    },

    showModeSelection: function () {
        this.clearPendingTimers();
        this.gameState.active = false;
        document.getElementById('mode-selection').classList.remove('hidden');
        document.getElementById('teacher-console').classList.add('hidden');
        document.getElementById('game-screen').classList.add('hidden');
        document.getElementById('win-modal').classList.add('hidden');
        document.getElementById('teacher-mode-btn').classList.add('hidden');
    },

    showConsole: function () {
        this.clearPendingTimers();
        this.gameState.active = false;

        document.getElementById('mode-selection').classList.add('hidden');
        document.getElementById('teacher-console').classList.remove('hidden');
        document.getElementById('game-screen').classList.add('hidden');
        document.getElementById('win-modal').classList.add('hidden');
        document.getElementById('teacher-mode-btn').classList.add('hidden');

        if (_cmSetsLib) _cmSetsLib.renderBar();
        refreshLucideIcons();
    },

    selectMode: function (mode) {
        document.getElementById('mode-selection').classList.add('hidden');
        document.getElementById('teacher-console').classList.remove('hidden');
        document.getElementById('teacher-mode-btn').classList.add('hidden');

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
        if (_cmSetsLib) _cmSetsLib.renderBar();
        refreshLucideIcons();
    },

    setupEventListeners: function () {
        this.setupDropZone('mixed-drop', 'mixed-file');
        this.setupDropZone('img1-drop', 'img1-file');
        this.setupDropZone('img2-drop', 'img2-file');

        const startBtn = document.getElementById('start-game-btn');
        if (startBtn) startBtn.onclick = () => this.startGame();

        const teacherBtn = document.getElementById('teacher-mode-btn');
        if (teacherBtn) teacherBtn.onclick = () => this.showConsole();

        const restartBtn = document.getElementById('restart-btn');
        if (restartBtn) restartBtn.onclick = () => this.restartGame();

        const mixedInput = document.getElementById('mixed-text');
        if (mixedInput) {
            mixedInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.addMixedPair();
                }
            });
        }

        document.addEventListener('keydown', (e) => {
            if (document.querySelector('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open')) {
                return;
            }
            if (e.target && e.target.closest && e.target.closest('.kk-sets-root, .kk-sets-modal-overlay, .kk-sets-confirm-overlay, .kk-sets-drawer-overlay')) {
                return;
            }
            const confirmModal = document.getElementById('confirmModal');
            const winModal = document.getElementById('win-modal');
            const isConfirmOpen = confirmModal && !confirmModal.classList.contains('hidden');
            const isWinOpen = winModal && !winModal.classList.contains('hidden');

            if (e.key === 'Escape') {
                if (isConfirmOpen) {
                    this.closeConfirmModal(false);
                    return;
                }
                if (isWinOpen) {
                    winModal.classList.add('hidden');
                    return;
                }
            }

            const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) {
                return;
            }
            if (isConfirmOpen || isWinOpen) return;

            const isGameVisible = !document.getElementById('game-screen').classList.contains('hidden');
            if (isGameVisible && (e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault();
                this.restartGame();
            }
        });
    },

    setupDropZone: function (dropId, fileId) {
        const drop = document.getElementById(dropId);
        const file = document.getElementById(fileId);
        if (!drop || !file) return;

        file.addEventListener('change', () => {
            if (file.files && file.files[0]) {
                if (!file.files[0].type.startsWith('image/')) {
                    this.toast("Please select an image file.", "error");
                    file.value = '';
                    return;
                }
                const name = file.files[0].name;
                const p = drop.querySelector('p');
                if (p) p.innerText = name;
                drop.classList.add('bg-blue/5', 'border-blue', 'drag-over');
                const icon = drop.querySelector('i, svg');
                if (icon) {
                    const replacement = document.createElement('i');
                    replacement.setAttribute('data-lucide', 'check-circle');
                    replacement.className = icon.className.baseVal || icon.className;
                    icon.replaceWith(replacement);
                }
                refreshLucideIcons();
            }
        });

        drop.onclick = () => file.click();
        drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('border-blue', 'scale-[0.98]', 'bg-blue/5', 'drag-over'); });
        drop.addEventListener('dragleave', () => {
            if (!file.files || !file.files[0]) {
                drop.classList.remove('border-blue', 'scale-[0.98]', 'bg-blue/5', 'drag-over');
            }
        });
        drop.addEventListener('drop', (e) => {
            e.preventDefault();
            drop.classList.remove('scale-[0.98]');
            if (e.dataTransfer && e.dataTransfer.files.length > 0) {
                const dt = new DataTransfer();
                dt.items.add(e.dataTransfer.files[0]);
                file.files = dt.files;
                file.dispatchEvent(new Event('change'));
            }
        });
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
            replacement.className = 'w-8 h-8 text-slate-300 dark:text-slate-500 mx-auto mb-2';
            if (dropId === 'mixed-drop') {
                replacement.className = 'w-10 h-10 text-slate-300 dark:text-slate-500 mx-auto mb-2 group-hover:text-blue group-hover:scale-110 transition-transform';
            }
            icon.replaceWith(replacement);
        }
        drop.classList.remove('bg-blue/5', 'border-blue', 'drag-over');
        refreshLucideIcons();
    },

    switchTab: function (tabName) {
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(content => content.classList.add('hidden'));

        const targetButton = document.querySelector(`.tab-btn[onclick*="app.switchTab('${tabName}')"]`);
        if (targetButton) {
            targetButton.classList.add('active');
        }
        document.getElementById(`tab-${tabName}`).classList.remove('hidden');
    },

    // --- DATA MANAGEMENT ---

    toggleInputMode: function () {
        const isSingle = document.getElementById('single-word-mode').checked;
        const input = document.getElementById('simple-input');
        const helper = document.getElementById('text-input-helper');

        if (isSingle) {
            helper.innerHTML = 'Format: One word per line (Auto-pairs with itself)';
            input.placeholder = 'Dog\nCat\nElephant';
        } else {
            helper.innerHTML = 'Format: <code>Word, Translation</code> or <code>Term, Definition</code>';
            input.placeholder = 'Dog, Anjing\nHappy, Feeling or showing pleasure';
        }
    },

    addTextPairs: function () {
        const input = document.getElementById('simple-input');
        const isSingleMode = document.getElementById('single-word-mode').checked;
        const lines = input.value.split('\n').filter(l => l.trim());

        if (lines.length === 0) return;

        let addedCount = 0;
        lines.forEach(line => {
            if (this.pairs.length >= 12) return;

            let val1, val2;

            if (isSingleMode) {
                val1 = line.trim();
                val2 = val1;
            } else {
                const commaIdx = line.indexOf(',');
                if (commaIdx !== -1) {
                    val1 = line.slice(0, commaIdx).trim();
                    val2 = line.slice(commaIdx + 1).trim() || val1;
                } else {
                    val1 = line.trim();
                    val2 = val1;
                }
            }

            if (!val1) return;

            this.pairs.push({
                id: generatePairId(),
                type: 'text-text',
                item1: { type: 'text', content: val1 },
                item2: { type: 'text', content: val2 }
            });
            addedCount++;
        });

        if (addedCount > 0) {
            input.value = '';
            this.saveAndRender();
            this.toast(`Added ${addedCount} text pairs!`, 'success');
        } else {
            this.toast("Max 12 pairs limit reached or empty.", "error");
        }
    },

    addMixedPair: async function () {
        if (this.pairs.length >= 12) return this.toast("Max 12 pairs allowed!", "error");

        const btn = document.querySelector('#tab-mixed button[onclick="app.addMixedPair()"]');
        const txtInput = document.getElementById('mixed-text');
        const imgInput = document.getElementById('mixed-file');
        const textVal = txtInput.value.trim();
        const file = imgInput.files[0];

        if (!textVal || !file) return this.toast("Please provide both text and image.", "error");

        const originalHTML = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<i data-lucide="loader-2" class="w-5 h-5 animate-spin"></i> UPLOADING...';
        refreshLucideIcons();

        try {
            let imgSource;
            const user = await getCloudUser();
            if (user) {
                imgSource = await uploadMedia(file, 'card_match', this.activePresetId);
            } else {
                imgSource = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = (e) => resolve(e.target.result);
                    reader.onerror = reject;
                    reader.readAsDataURL(file);
                });
            }

            this.pairs.push({
                id: generatePairId(),
                type: 'text-image',
                item1: { type: 'text', content: textVal },
                item2: { type: 'image', content: imgSource }
            });

            txtInput.value = '';
            imgInput.value = '';
            this.resetDropZone('mixed-drop', 'Click or drag image here', 'upload-cloud');
            this.saveAndRender();
            this.toast("Mixed pair added!", "success");
        } catch (err) {
            console.error("Mixed Pair Add Failed:", err);
            this.toast(`Upload failed: ${err.message || 'Unknown error'}`, "error");
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalHTML;
            refreshLucideIcons();
        }
    },

    addImagePair: async function () {
        if (this.pairs.length >= 12) return this.toast("Max 12 pairs allowed!", "error");

        const btn = document.querySelector('#tab-image button[onclick="app.addImagePair()"]');
        const f1 = document.getElementById('img1-file').files[0];
        const f2 = document.getElementById('img2-file').files[0];

        if (!f1 || !f2) return this.toast("Please upload both images.", "error");

        const originalHTML = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<i data-lucide="loader-2" class="w-5 h-5 animate-spin"></i> UPLOADING...';
        refreshLucideIcons();

        try {
            const user = await getCloudUser();
            const canUpload = Boolean(user);

            const processFile = async (file) => {
                if (canUpload) return await uploadMedia(file, 'card_match', this.activePresetId);
                return await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = (e) => resolve(e.target.result);
                    reader.onerror = reject;
                    reader.readAsDataURL(file);
                });
            };

            const src1 = await processFile(f1);
            const src2 = await processFile(f2);

            this.pairs.push({
                id: generatePairId(),
                type: 'image-image',
                item1: { type: 'image', content: src1 },
                item2: { type: 'image', content: src2 }
            });

            document.getElementById('img1-file').value = '';
            document.getElementById('img2-file').value = '';
            this.resetDropZone('img1-drop', 'Card 1', 'image');
            this.resetDropZone('img2-drop', 'Card 2', 'image');
            this.saveAndRender();
            this.toast("Image pair added!", "success");
        } catch (err) {
            console.error("Image Pair Add Failed:", err);
            this.toast(`Upload failed: ${err.message || 'Unknown error'}`, "error");
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalHTML;
            refreshLucideIcons();
        }
    },

    dedupePairs: function () {
        if (this.pairs.length < 2) return this.toast("Nothing to dedupe.");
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
            this.toast(`Removed ${removed} duplicate pair${removed > 1 ? 's' : ''}!`, "success");
        } else {
            this.toast("No duplicate pairs found.");
        }
    },

    // --- DECK PERSISTENCE ---

    clearPairs: function () {
        if (this.pairs.length === 0) return;
        this.showConfirmModal({
            title: 'Clear Active Deck?',
            message: `Remove all ${this.pairs.length} pairs from this deck?`,
            confirmText: 'Clear All',
            callback: () => {
                const mediaUrls = collectCmMediaUrlsFromPairs(this.pairs);
                this.pairs = [];
                this.saveAndRender();
                cleanupOrphanedCmMedia(mediaUrls, null);
                this.toast("All pairs have been cleared!", "success");
            }
        });
    },

    showConfirmModal: function (configOrCallback) {
        const modal = document.getElementById('confirmModal');
        const content = document.getElementById('confirmModalContent');
        const titleEl = document.getElementById('confirmModalTitle');
        const msgEl = document.getElementById('confirmModalMessage');
        const actionBtn = document.getElementById('confirmModalActionBtn');

        if (!modal || !content) return;

        if (typeof configOrCallback === 'function') {
            this.presetToDeleteCallback = configOrCallback;
            if (titleEl) titleEl.textContent = 'Delete Preset?';
            if (msgEl) msgEl.textContent = 'Are you sure you want to delete this preset? This cannot be undone.';
            if (actionBtn) actionBtn.textContent = 'Delete';
        } else {
            this.presetToDeleteCallback = configOrCallback.callback;
            if (titleEl) titleEl.textContent = configOrCallback.title || 'Confirm?';
            if (msgEl) msgEl.textContent = configOrCallback.message || 'Are you sure?';
            if (actionBtn) actionBtn.textContent = configOrCallback.confirmText || 'Confirm';
        }

        modal.classList.remove('hidden');
        requestAnimationFrame(() => {
            modal.classList.remove('opacity-0');
            content.classList.add('scale-100');
            content.classList.remove('scale-95');
        });
    },

    closeConfirmModal: function (confirmed) {
        const modal = document.getElementById('confirmModal');
        const content = document.getElementById('confirmModalContent');
        if (!modal || !content) return;
        modal.classList.add('opacity-0');
        content.classList.remove('scale-100');
        content.classList.add('scale-95');
        setTimeout(() => {
            modal.classList.add('hidden');
        }, 300);

        const cb = this.presetToDeleteCallback;
        this.presetToDeleteCallback = null;
        if (confirmed && cb) {
            cb();
        }
    },

    saveAndRender: async function () {
        if (!_cmIsHydrating && _cmSetsLib) {
            _cmSetsLib.markDirty({ syncBar: true });
        }

        this.renderPairList();
        const startBtn = document.getElementById('start-game-btn');
        if (startBtn) startBtn.disabled = this.pairs.length < 2;
    },

    renderPairList: function () {
        const container = document.getElementById('pairs-list');
        const countBadge = document.getElementById('pair-count');
        if (!container || !countBadge) return;
        container.innerHTML = '';
        countBadge.innerText = this.pairs.length;

        if (this.pairs.length === 0) {
            container.innerHTML = `
                <div class="flex flex-col items-center justify-center py-14 text-slate-400 dark:text-slate-500">
                    <i data-lucide="layers-2" class="w-10 h-10 mb-3 opacity-40"></i>
                    <p class="font-bold uppercase tracking-widest text-xs">Deck is empty (add at least 2 pairs)</p>
                </div>
            `;
            refreshLucideIcons();
            return;
        }

        this.pairs.forEach((pair, idx) => {
            const div = document.createElement('div');
            div.className = 'flex items-center justify-between bg-white dark:bg-slate-800 p-2.5 rounded-xl border-2 border-dark dark:border-slate-500 mb-2.5 animate-pop shadow-hard-sm';

            const renderItem = (item) => {
                if (item.type === 'text') {
                    const safeText = escapeHTML(item.content);
                    return `<span class="px-2 py-1 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-md text-xs font-bold text-dark dark:text-white truncate max-w-[110px]" title="${safeText}">${safeText}</span>`;
                }
                const safeUrl = escapeHTML(item.content);
                return `<div class="w-9 h-9 rounded-lg border border-dark dark:border-slate-500 overflow-hidden shadow-sm card-preview"><img src="${safeUrl}" alt="Card preview" class="w-full h-full object-cover"></div>`;
            };

            const icon = pair.type === 'text-text' ? 'type' : pair.type === 'image-image' ? 'copy' : 'image-plus';
            const colorClass = pair.type === 'text-text' ? 'bg-pink' : pair.type === 'image-image' ? 'bg-green text-dark' : 'bg-blue';

            div.innerHTML = `
                <div class="flex items-center gap-2.5 min-w-0">
                    <div class="${colorClass} text-white p-1.5 rounded-lg border-2 border-dark dark:border-slate-500 shrink-0">
                        <i data-lucide="${icon}" class="w-3.5 h-3.5"></i>
                    </div>
                    <div class="flex items-center gap-2 min-w-0">
                        ${renderItem(pair.item1)}
                        <i data-lucide="arrow-right-left" class="w-3 h-3 text-slate-300 dark:text-slate-500 shrink-0"></i>
                        ${renderItem(pair.item2)}
                    </div>
                </div>
                <button type="button" onclick="app.removePair(${idx})" aria-label="Remove pair ${idx + 1}" class="p-1.5 text-slate-400 hover:text-pink transition-colors shrink-0">
                    <i data-lucide="x-circle" class="w-5 h-5"></i>
                </button>
            `;
            container.appendChild(div);
        });
        this.hydrateThumbnails();
        refreshLucideIcons();
    },

    async hydrateThumbnails() {
        const cloudThumbs = Array.from(document.querySelectorAll('.card-preview img, #game-grid img'))
            .filter(img => img.src && img.src.includes('klasskit-media'));
        if (cloudThumbs.length === 0) return;
        const signedUrls = (typeof resolveMediaUrls === 'function')
            ? await resolveMediaUrls(cloudThumbs.map(img => img.src))
            : await Promise.all(cloudThumbs.map(img => resolveMediaUrl(img.src)));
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
            cleanupOrphanedCmMedia(removedUrls, null);
        }
    },

    // --- GAME LOGIC ---

    startGame: async function () {
        if (this.pairs.length < 2) return this.toast("Need at least 2 pairs!", "error");

        this.clearPendingTimers();

        document.getElementById('mode-selection').classList.add('hidden');
        document.getElementById('teacher-console').classList.add('hidden');
        document.getElementById('game-screen').classList.remove('hidden');
        document.getElementById('teacher-mode-btn').classList.remove('hidden');

        let cards = [];
        this.pairs.forEach((pair, pairIdx) => {
            const matchKey = `m_${pairIdx}`;
            cards.push({
                id: `${matchKey}_1`,
                matchId: matchKey,
                type: pair.item1.type,
                content: pair.item1.content
            });
            cards.push({
                id: `${matchKey}_2`,
                matchId: matchKey,
                type: pair.item2.type,
                content: pair.item2.content
            });
        });

        const imageCards = cards.filter(c => c.type === 'image');
        if (imageCards.length > 0) {
            const signedUrls = (typeof resolveMediaUrls === 'function')
                ? await resolveMediaUrls(imageCards.map(c => c.content))
                : await Promise.all(imageCards.map(c => resolveMediaUrl(c.content)));
            imageCards.forEach((card, idx) => {
                if (signedUrls[idx]) card.content = signedUrls[idx];
            });
        }

        cards = shuffleArray(cards);

        const grid = document.getElementById('game-grid');
        if (!grid) return;
        grid.innerHTML = '';
        grid.className = 'grid gap-3 sm:gap-4 mx-auto perspective-1000';

        const count = cards.length;
        if (count <= 8) {
            grid.classList.add('grid-cols-2', 'sm:grid-cols-4', 'max-w-4xl');
        } else if (count <= 12) {
            grid.classList.add('grid-cols-3', 'sm:grid-cols-4', 'max-w-5xl');
        } else if (count <= 16) {
            grid.classList.add('grid-cols-4', 'sm:grid-cols-4', 'max-w-5xl', 'grid-compact');
        } else {
            grid.classList.add('grid-cols-4', 'sm:grid-cols-6', 'max-w-6xl', 'grid-compact');
        }

        cards.forEach((card, index) => {
            const el = document.createElement('div');
            el.className = 'game-card';
            el.dataset.index = index;
            el.dataset.matchId = card.matchId;
            el.setAttribute('role', 'button');
            el.setAttribute('tabindex', '0');
            el.setAttribute('aria-label', `Card ${index + 1}`);

            const len = card.content.length;
            const sizeClass = len > 60 ? 'text-xs sm:text-sm' : len > 30 ? 'text-sm sm:text-base' : len > 12 ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl';
            const weightClass = 'font-black';

            let innerContent = '';
            if (card.type === 'image') {
                const safeSrc = escapeHTML(card.content);
                innerContent = `<div class="w-full h-full p-2"><img src="${safeSrc}" alt="Memory card" class="w-full h-full object-contain rounded-lg"></div>`;
            } else {
                const safeText = escapeHTML(card.content);
                innerContent = `<div class="w-full h-full flex items-center justify-center p-3 text-center leading-[1.05] overflow-hidden">
                    <span class="${sizeClass} ${weightClass} text-dark dark:text-white break-words uppercase font-heading tracking-tight w-full">${safeText}</span>
                </div>`;
            }

            el.innerHTML = `
                <div class="card-inner">
                    <div class="card-front">
                        <i data-lucide="sparkle" class="text-white/40 w-8 h-8 animate-pulse"></i>
                    </div>
                    <div class="card-back border-3 border-dark dark:border-slate-500 bg-white dark:bg-slate-900 overflow-hidden rounded-xl shadow-inner">
                        ${innerContent}
                    </div>
                </div>
            `;

            el.onclick = () => this.handleCardClick(index);
            el.onkeydown = (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    this.handleCardClick(index);
                }
            };
            grid.appendChild(el);
        });

        refreshLucideIcons();

        this.gameState = {
            active: true,
            flipped: [],
            matched: [],
            moves: 0,
            startTime: Date.now(),
            timerInterval: setInterval(() => this.updateTimer(), 1000)
        };
        const timerEl = document.getElementById('timer');
        if (timerEl) timerEl.innerText = '00:00';
        this.updateUI();

        AudioEngine.init();
    },

    handleCardClick: function (index) {
        const { flipped, active } = this.gameState;
        const cardEl = document.querySelector(`.game-card[data-index="${index}"]`);
        if (!cardEl) return;

        if (!active) return;
        if (flipped.includes(index)) return;
        if (cardEl.classList.contains('matched')) return;
        if (flipped.length >= 2) return;

        AudioEngine.playFlip();
        cardEl.classList.add('flipped');
        flipped.push(index);

        if (flipped.length === 2) {
            this.gameState.moves++;
            this.updateUI();
            this.checkMatch();
        }
    },

    checkMatch: function () {
        const [idx1, idx2] = this.gameState.flipped;
        const card1 = document.querySelector(`.game-card[data-index="${idx1}"]`);
        const card2 = document.querySelector(`.game-card[data-index="${idx2}"]`);
        if (!card1 || !card2) return;

        const match1 = card1.dataset.matchId;
        const match2 = card2.dataset.matchId;

        if (match1 === match2) {
            AudioEngine.playMatch();
            card1.classList.add('matched');
            card2.classList.add('matched');
            this.gameState.matched.push(match1);
            this.gameState.flipped = [];

            if (this.gameState.matched.length === this.pairs.length) {
                this.handleWin();
            }
        } else {
            this.mismatchTimeout = setTimeout(() => {
                card1.classList.remove('flipped');
                card2.classList.remove('flipped');
                this.gameState.flipped = [];
                this.mismatchTimeout = null;
                AudioEngine.playFlip();
            }, 900);
        }
    },

    handleWin: function () {
        this.clearPendingTimers();
        this.gameState.active = false;
        AudioEngine.playWin();

        const finalTimeStr = document.getElementById('timer').innerText;
        document.getElementById('final-time').innerText = finalTimeStr;
        document.getElementById('final-moves').innerText = this.gameState.moves;

        if (typeof confetti === 'function') {
            confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 }, colors: ['#ff4785', '#ff7e33', '#00d063', '#1ea7fd'] });
        }

        this.winTimeout = setTimeout(() => {
            document.getElementById('win-modal').classList.remove('hidden');
            this.winTimeout = null;
        }, 450);
    },

    updateTimer: function () {
        const diff = Math.floor((Date.now() - this.gameState.startTime) / 1000);
        const m = Math.floor(diff / 60).toString().padStart(2, '0');
        const s = (diff % 60).toString().padStart(2, '0');
        const timerEl = document.getElementById('timer');
        if (timerEl) timerEl.innerText = `${m}:${s}`;
    },

    updateUI: function () {
        const movesEl = document.getElementById('moves');
        if (movesEl) movesEl.innerText = this.gameState.moves;
    },

    restartGame: function () {
        document.getElementById('win-modal').classList.add('hidden');
        this.clearPendingTimers();
        this.startGame();
    },

    toast: function (msg, type = 'info') {
        const el = document.getElementById('toast');
        const txt = document.getElementById('toast-msg');
        if (!el || !txt) return;
        const container = el.querySelector('.flex.items-center.gap-3');
        if (!container) return;

        const oldIcon = container.querySelector('i, svg');
        if (oldIcon && oldIcon !== txt) oldIcon.remove();

        const icon = document.createElement('i');
        txt.innerText = msg;

        if (type === 'success') {
            icon.setAttribute('data-lucide', 'check-circle');
            icon.className = 'w-5 h-5 text-green';
        } else if (type === 'error') {
            icon.setAttribute('data-lucide', 'alert-circle');
            icon.className = 'w-5 h-5 text-pink';
        } else {
            icon.setAttribute('data-lucide', 'info');
            icon.className = 'w-5 h-5 text-blue';
        }

        container.prepend(icon);
        refreshLucideIcons();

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
