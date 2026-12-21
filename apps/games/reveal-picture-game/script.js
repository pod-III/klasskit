/**
 * REVEAL PIC — 6-Mode Classroom Mystery Picture Game
 * Modes: tiles | zoom | blur | pixel | spotlight | silhouette
 * Preserves KlassKitRevealDB, KlassKitSets ('reveal-picture'), and BroadcastChannel ('reveal-picture-sync').
 */

// ==================== 1. INDEXED DB MANAGER ====================
const DB = {
    dbName: 'KlassKitRevealDB',
    dbVersion: 3,
    dataBase: null,
    imgStore: 'LocalImages',

    init() {
        if (this.dataBase) return Promise.resolve(this.dataBase);
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.dbVersion);
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains('Presets')) {
                    const store = db.createObjectStore('Presets', { keyPath: 'id' });
                    store.createIndex('lastAccessed', 'lastAccessed', { unique: false });
                }
                if (!db.objectStoreNames.contains('LocalImages')) {
                    db.createObjectStore('LocalImages', { keyPath: 'id' });
                }
            };
            request.onsuccess = (event) => {
                this.dataBase = event.target.result;
                resolve(this.dataBase);
            };
            request.onerror = (event) => reject(event.target.error);
        });
    },

    async getAllPresets() {
        if (!this.dataBase) await this.init();
        if (!this.dataBase || !this.dataBase.objectStoreNames.contains('Presets')) return [];
        return new Promise((resolve) => {
            try {
                const tx = this.dataBase.transaction(['Presets'], 'readonly');
                const req = tx.objectStore('Presets').getAll();
                req.onsuccess = () => resolve(req.result || []);
                req.onerror = () => resolve([]);
            } catch (_) {
                resolve([]);
            }
        });
    },

    putLocalImage(id, dataUrl) {
        const write = (db) => {
            if (!db || !db.objectStoreNames.contains('LocalImages')) return;
            try {
                const tx = db.transaction(['LocalImages'], 'readwrite');
                tx.objectStore('LocalImages').put({ id, dataUrl, updatedAt: Date.now() });
            } catch (_) {}
        };
        if (this.dataBase) {
            write(this.dataBase);
            return;
        }
        this.init().then(write).catch(() => {});
    },

    async getLocalImage(id) {
        try {
            const db = await this.init();
            if (!db || !db.objectStoreNames.contains('LocalImages')) return '';
            return await new Promise((resolve) => {
                const tx = db.transaction(['LocalImages'], 'readonly');
                const req = tx.objectStore('LocalImages').get(id);
                req.onsuccess = () => resolve((req.result && req.result.dataUrl) || '');
                req.onerror = () => resolve('');
            });
        } catch (_) {
            return '';
        }
    },

    migrateLegacyDB() {
        return new Promise((resolve) => {
            let request;
            try {
                request = indexedDB.open('MysteryBoxDB', 1);
            } catch (_) {
                resolve(null);
                return;
            }
            request.onsuccess = (event) => {
                const legacyDb = event.target.result;
                if (!legacyDb.objectStoreNames.contains('images')) {
                    legacyDb.close();
                    resolve(null);
                    return;
                }
                const tx = legacyDb.transaction(['images'], 'readonly');
                const req = tx.objectStore('images').getAll();
                req.onsuccess = () => {
                    const results = req.result;
                    legacyDb.close();
                    resolve(results && results.length ? results.map((i) => i.data) : null);
                };
                req.onerror = () => {
                    legacyDb.close();
                    resolve(null);
                };
            };
            request.onerror = () => resolve(null);
            request.onupgradeneeded = (e) => {
                e.target.transaction.abort();
                resolve(null);
            };
        });
    }
};

const RV_IDB_PREFIX = 'kk_idb_img:';
const _rvRefToData = new Map();
const _rvDataToRef = new Map();
let _rvSetsLib = null;
let _rvIsHydrating = false;
let _rvHydrateSeq = 0;
let _rvPendingHydration = false;
let _rvHasAppliedWorkspace = false;
let _rvCloudOrLegacyAdopted = false;

function normalizeItem(entry) {
    if (!entry) return null;
    if (typeof entry === 'string') return { src: entry, label: '', hint: '' };
    if (typeof entry === 'object' && typeof entry.src === 'string' && entry.src) {
        return {
            src: entry.src,
            label: String(entry.label || '').trim(),
            hint: String(entry.hint || '').trim()
        };
    }
    return null;
}

function externalizeRvImg(val) {
    if (typeof val !== 'string' || !val) return '';
    if (val.startsWith('data:image/svg+xml') && val.length < 8192) {
        return val;
    }
    if (val.startsWith('data:')) {
        const existing = _rvDataToRef.get(val);
        if (existing) return existing;
        const ref = RV_IDB_PREFIX + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
        _rvDataToRef.set(val, ref);
        _rvRefToData.set(ref, val);
        DB.putLocalImage(ref, val);
        return ref;
    }
    return val;
}

function externalizeRvImages(list) {
    if (!Array.isArray(list)) return [];
    return list
        .map((item) => {
            const norm = normalizeItem(item);
            if (!norm) return null;
            const extSrc = externalizeRvImg(norm.src);
            if (!extSrc) return null;
            if (!norm.label && !norm.hint) return extSrc;
            return { src: extSrc, label: norm.label, hint: norm.hint };
        })
        .filter(Boolean);
}

async function hydrateRvImages(list) {
    if (!Array.isArray(list)) return [];
    const out = [];
    for (const item of list) {
        const norm = normalizeItem(item);
        if (!norm) continue;
        let src = norm.src;
        if (src.startsWith(RV_IDB_PREFIX)) {
            let dataUrl = _rvRefToData.get(src);
            if (!dataUrl) {
                dataUrl = await DB.getLocalImage(src);
                if (dataUrl) {
                    _rvRefToData.set(src, dataUrl);
                    _rvDataToRef.set(dataUrl, src);
                }
            }
            src = dataUrl || '';
        }
        if (src) out.push({ src, label: norm.label, hint: norm.hint });
    }
    return out;
}

// ==================== 2. STARTER ELT PACKS (100% OFFLINE SVG) ====================
const StarterPacks = {
    makeIllustration(emoji, bg1, bg2, badgeText) {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">
            <defs>
                <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="${bg1}"/>
                    <stop offset="100%" stop-color="${bg2}"/>
                </linearGradient>
                <radialGradient id="glow" cx="50%" cy="48%" r="42%">
                    <stop offset="0%" stop-color="rgba(255,255,255,0.85)"/>
                    <stop offset="100%" stop-color="rgba(255,255,255,0)"/>
                </radialGradient>
            </defs>
            <rect width="800" height="600" fill="url(#g)"/>
            <circle cx="130" cy="110" r="75" fill="rgba(255,255,255,0.14)"/>
            <circle cx="690" cy="490" r="110" fill="rgba(255,255,255,0.14)"/>
            <circle cx="400" cy="295" r="240" fill="url(#glow)"/>
            <text x="400" y="345" font-size="250" text-anchor="middle" dominant-baseline="middle">${emoji}</text>
            <rect x="36" y="36" width="16" height="16" rx="4" fill="rgba(255,255,255,0.4)"/>
            <rect x="748" y="36" width="16" height="16" rx="4" fill="rgba(255,255,255,0.4)"/>
        </svg>`;
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    },

    packs: {
        animals: [
            { emoji: '🦁', bg1: '#fef08a', bg2: '#f97316', label: 'Lion', hint: 'King of the savanna with a big mane' },
            { emoji: '🐘', bg1: '#bae6fd', bg2: '#3b82f6', label: 'Elephant', hint: 'Largest land animal with a long trunk' },
            { emoji: '🐧', bg1: '#e0f2fe', bg2: '#0284c7', label: 'Penguin', hint: 'A flightless bird that loves icy water' },
            { emoji: '🐙', bg1: '#fbcfe8', bg2: '#ec4899', label: 'Octopus', hint: 'Sea creature with eight clever arms' },
            { emoji: '🦒', bg1: '#fde68a', bg2: '#d97706', label: 'Giraffe', hint: 'Tallest animal with a very long neck' },
            { emoji: '🦋', bg1: '#ddd6fe', bg2: '#8b5cf6', label: 'Butterfly', hint: 'Starts as a caterpillar and has colorful wings' }
        ],
        food: [
            { emoji: '🍕', bg1: '#fed7aa', bg2: '#ef4444', label: 'Pizza', hint: 'Round Italian dish with cheese and toppings' },
            { emoji: '🍉', bg1: '#bbf7d0', bg2: '#16a34a', label: 'Watermelon', hint: 'Green outside, sweet juicy red inside' },
            { emoji: '🍔', bg1: '#fde68a', bg2: '#ea580c', label: 'Hamburger', hint: 'A sandwich with a patty inside a round bun' },
            { emoji: '🍦', bg1: '#fbcfe8', bg2: '#a855f7', label: 'Ice Cream', hint: 'A cold, sweet dessert in a cone' },
            { emoji: '🍍', bg1: '#fef08a', bg2: '#eab308', label: 'Pineapple', hint: 'Spiky tropical fruit that is yellow inside' },
            { emoji: '🥐', bg1: '#fed7aa', bg2: '#b45309', label: 'Croissant', hint: 'Flaky crescent-shaped French pastry' }
        ],
        transport: [
            { emoji: '🚀', bg1: '#c7d2fe', bg2: '#4338ca', label: 'Rocket', hint: 'Flies astronauts high into outer space' },
            { emoji: '✈️', bg1: '#bae6fd', bg2: '#0369a1', label: 'Airplane', hint: 'Has wings and carries passengers in the sky' },
            { emoji: '🚲', bg1: '#bbf7d0', bg2: '#059669', label: 'Bicycle', hint: 'Two wheels powered by pedaling' },
            { emoji: '🚂', bg1: '#fecaca', bg2: '#dc2626', label: 'Train', hint: 'Travels on steel railway tracks' },
            { emoji: '⛵', bg1: '#a5f3fc', bg2: '#0284c7', label: 'Sailboat', hint: 'Uses wind and a sail to glide on water' },
            { emoji: '🚁', bg1: '#fde68a', bg2: '#d97706', label: 'Helicopter', hint: 'Can hover in place with spinning blades' }
        ],
        objects: [
            { emoji: '🎸', bg1: '#fecdd3', bg2: '#e11d48', label: 'Guitar', hint: 'Musical instrument with strings you strum' },
            { emoji: '📷', bg1: '#e2e8f0', bg2: '#475569', label: 'Camera', hint: 'Used to take photographs and capture memories' },
            { emoji: '☂️', bg1: '#ddd6fe', bg2: '#7c3aed', label: 'Umbrella', hint: 'Keeps you dry when it rains' },
            { emoji: '🎒', bg1: '#fed7aa', bg2: '#ea580c', label: 'Backpack', hint: 'Carried on your shoulders to hold school books' },
            { emoji: '🔭', bg1: '#bfdbfe', bg2: '#1d4ed8', label: 'Telescope', hint: 'Helps you see distant stars and planets' },
            { emoji: '🏆', bg1: '#fef08a', bg2: '#ca8a04', label: 'Trophy', hint: 'A shiny prize awarded to a winner' }
        ]
    },

    buildPack(packKey) {
        const items = this.packs[packKey] || this.packs.animals;
        return items.map((item) => ({
            src: this.makeIllustration(item.emoji, item.bg1, item.bg2, item.label),
            label: item.label,
            hint: item.hint
        }));
    },

    async load(packKey, silent = false) {
        const built = this.buildPack(packKey);
        Game.images = built;
        Game.currentIndex = 0;
        Game.revealedIndices = [];
        Game.loadLevel();
        if (!silent) {
            app.syncWorkspace();
            PageState.save();
            UI.showToast(`Loaded ${packKey.toUpperCase()} starter pack (${built.length} pictures)!`, 'success');
        }
    }
};

// ==================== 3. BROADCAST SYNC (STUDENT VIEW) ====================
const BROADCAST_CHANNEL = 'reveal-picture-sync';
const IS_PLAYER_WINDOW = new URLSearchParams(location.search).has('player');
const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(BROADCAST_CHANNEL) : null;
let _broadcastThrottle = null;
let _lastBroadcastTime = 0;
let _lastBroadcastImageIndex = -1;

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
    const item = Game.images[Game.currentIndex] || null;
    const imgEl = document.getElementById('target-image');
    const resolvedSrc = (imgEl && imgEl.src && imgEl.src !== window.location.href) ? imgEl.src : (item ? item.src : null);

    const indexChanged = Game.currentIndex !== _lastBroadcastImageIndex;
    if (indexChanged) _lastBroadcastImageIndex = Game.currentIndex;

    bc.postMessage({
        type: 'state-update',
        mode: Game.mode,
        currentIndex: Game.currentIndex,
        totalImages: Game.images.length,
        imageSrc: (indexChanged && resolvedSrc) ? resolvedSrc : undefined,
        label: item ? item.label : '',
        hint: item ? item.hint : '',
        showAnswer: Game.answerRevealed,
        showHint: Game.hintShown,
        gridSize: Game.gridSize,
        showTileNumbers: Game.showTileNumbers,
        revealedIndices: Game.revealedIndices,
        tilesRemaining: Game.tilesRemaining,
        zoomCurrentZoom: Game.zoomCurrent,
        zoomPosition: Game.zoomPosition,
        blurLevel: Game.blurLevel,
        pixelLevel: Game.pixelLevel,
        spotlightPos: Game.spotlightPos,
        spotlightSize: Game.spotlightSize,
        silhouetteRevealed: Game.silhouetteRevealed,
        silhouetteFlash: Game.silhouetteFlash,
        teams: Teams.list,
        teamCount: Teams.count,
        activeTeam: Teams.activeIndex
    });
}

function broadcastFullState() {
    _lastBroadcastImageIndex = -1;
    broadcastState({ immediate: true });
}

if (bc && IS_PLAYER_WINDOW) {
    bc.onmessage = ({ data }) => {
        if (data.type !== 'state-update') return;
        if (window._playerRetryInterval) {
            clearInterval(window._playerRetryInterval);
            window._playerRetryInterval = null;
        }
        window._playerLoadingEl?.remove();
        window._playerLoadingEl = null;

        Game.mode = data.mode || 'tiles';
        Game.currentIndex = data.currentIndex || 0;
        Game.gridSize = data.gridSize || 4;
        Game.showTileNumbers = data.showTileNumbers !== false;
        Game.revealedIndices = data.revealedIndices || [];
        Game.tilesRemaining = data.tilesRemaining || 0;
        Game.zoomCurrent = data.zoomCurrentZoom ?? 1;
        Game.zoomPosition = data.zoomPosition || { x: 50, y: 50 };
        Game.blurLevel = data.blurLevel ?? 0;
        Game.pixelLevel = data.pixelLevel ?? 0;
        Game.spotlightPos = data.spotlightPos || { x: 50, y: 50 };
        Game.spotlightSize = data.spotlightSize || 16;
        Game.silhouetteRevealed = Boolean(data.silhouetteRevealed);
        Game.silhouetteFlash = Boolean(data.silhouetteFlash);
        Game.answerRevealed = Boolean(data.showAnswer);
        Game.hintShown = Boolean(data.showHint);

        if (typeof data.teamCount === 'number') {
            Teams.count = data.teamCount;
            Teams.list = Array.isArray(data.teams) ? data.teams : Teams.list;
            Teams.activeIndex = data.activeTeam || 0;
            Teams.render();
        }

        const emptyState = document.getElementById('empty-state');
        const img = document.getElementById('target-image');
        const roundDisplay = document.getElementById('student-round-display');

        if (!data.totalImages) {
            window._studentLastImageSrc = null;
            if (img) img.removeAttribute('src');
            if (emptyState) emptyState.classList.remove('hidden');
            if (roundDisplay) roundDisplay.textContent = '0 / 0';
            Game.applyModeVisuals();
            return;
        }

        if (emptyState) emptyState.classList.add('hidden');
        if (roundDisplay) roundDisplay.textContent = `${data.currentIndex + 1} / ${data.totalImages}`;

        if (img && data.imageSrc) {
            window._studentLastImageSrc = data.imageSrc;
            if (img.src !== data.imageSrc) {
                img.onload = () => Game.applyModeVisuals();
                img.src = data.imageSrc;
            }
        } else if (img && window._studentLastImageSrc && img.src !== window._studentLastImageSrc) {
            img.onload = () => Game.applyModeVisuals();
            img.src = window._studentLastImageSrc;
        }

        Game.applyModeVisuals();
        Game.renderBanners(data.label, data.hint);
    };
}

// ==================== 4. KLASSKIT SETS INTEGRATION ====================
const RV_SETS_LS_KEY = 'kk_reveal_picture_sets_v1';

function normalizeRvWorkspace(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const imgs = Array.isArray(src.images) ? src.images : (Array.isArray(raw) ? raw : []);
    return {
        images: externalizeRvImages(imgs),
        currentIndex: Math.max(0, Number(src.currentIndex) || 0),
        gridSize: Math.max(2, Math.min(10, Number(src.gridSize) || 4)),
        revealedIndices: Array.isArray(src.revealedIndices) ? src.revealedIndices.slice() : []
    };
}

function applyRevealBoardState(hydratedImages, norm, options = {}) {
    const source = options.source || 'local';
    _rvIsHydrating = true;
    try {
        if (source !== 'local' || !PageState.load()?.gridSize) {
            Game.gridSize = norm.gridSize || 4;
            const gridSlider = document.getElementById('grid-slider');
            const gridVal = document.getElementById('grid-val');
            if (gridSlider) gridSlider.value = Game.gridSize;
            if (gridVal) gridVal.textContent = `${Game.gridSize} x ${Game.gridSize}`;
        }

        Game.images = Array.isArray(hydratedImages) ? hydratedImages.map(normalizeItem).filter(Boolean) : [];
        Game.currentIndex = Math.max(0, norm.currentIndex || 0);
        Game.revealedIndices = Array.isArray(norm.revealedIndices) ? norm.revealedIndices.slice() : [];

        if (source !== 'local') {
            Game.answerRevealed = false;
            Game.hintShown = false;
            Game.zoomCurrent = Game.zoomStart;
            Game.zoomPosition = { x: 50, y: 50 };
            Game.blurLevel = Game.blurStart;
            Game.pixelLevel = Game.pixelStart;
            Game.spotlightPos = { x: 50, y: 50 };
            Game.silhouetteRevealed = false;
            Game.silhouetteFlash = false;
        }

        if (Game.images.length > 0) {
            if (Game.currentIndex >= Game.images.length) Game.currentIndex = 0;
            Game.loadLevel({ preserveProgress: true });
        } else {
            Game.showEmptyState();
        }

        if (source !== 'local' && !options.pendingIdb) {
            PageState.save();
        }

        const mgrModal = document.getElementById('image-manager-modal');
        if (mgrModal && !mgrModal.classList.contains('hidden')) {
            app.renderImageManagerList();
        }
    } finally {
        _rvIsHydrating = false;
    }
}

function applyRvWorkspace(wsData, ctx = {}) {
    const source = ctx?.source || 'local';
    _rvHasAppliedWorkspace = true;
    if (source === 'cloud' || source === 'legacy') {
        _rvCloudOrLegacyAdopted = true;
    }

    const norm = normalizeRvWorkspace(wsData);
    const mySeq = ++_rvHydrateSeq;
    const activeId = _rvSetsLib ? (_rvSetsLib.getActiveId() || 'workspace') : 'workspace';
    app.activePresetId = activeId;

    const syncImgs = norm.images
        .map((entry) => {
            const item = normalizeItem(entry);
            if (!item) return null;
            if (item.src.startsWith(RV_IDB_PREFIX)) {
                const cached = _rvRefToData.get(item.src);
                return cached ? { ...item, src: cached } : null;
            }
            return item;
        })
        .filter(Boolean);

    const hasIdb = norm.images.some((entry) => {
        const item = normalizeItem(entry);
        return item && item.src.startsWith(RV_IDB_PREFIX);
    });

    applyRevealBoardState(syncImgs, norm, { source, pendingIdb: hasIdb });

    _rvPendingHydration = hasIdb;
    if (hasIdb) {
        return hydrateRvImages(norm.images).then((hydrated) => {
            if (mySeq !== _rvHydrateSeq) return;
            _rvPendingHydration = false;
            applyRevealBoardState(hydrated, norm, { source, pendingIdb: false });
        });
    }
    return Promise.resolve();
}

function createRevealSetsLibrary() {
    if (!window.KlassKitSets || IS_PLAYER_WINDOW) return null;
    return window.KlassKitSets.create({
        id: 'reveal-picture',
        appId: 'reveal-picture',
        title: 'Picture Sets',
        accentColor: 'pink',
        unitLabel: 'picture',
        unitLabelPlural: 'pictures',
        untitledLabel: 'Untitled Set',
        unsavedSessionLabel: 'Unsaved Pictures',
        mountBar: '#sets-library-slot',
        enableCtrlS: true,
        storageKey: 'kk_reveal_picture_workspace_v1',
        libraryKey: RV_SETS_LS_KEY,
        metaKey: 'kk_reveal_picture_meta_v1',
        cloudToolKey: 'reveal_picture',
        useToolSetsTable: true,
        prepareCloudSet: (s) => ({ ...s, ...normalizeRvWorkspace(s) }),
        hydrateCloudSet: (s) => {
            const norm = normalizeRvWorkspace(s);
            let localSets = [];
            try {
                const lr = localStorage.getItem(RV_SETS_LS_KEY);
                if (lr) localSets = JSON.parse(lr) || [];
            } catch (_) {}
            const lp = localSets.find((x) => String(x?.id) === String(s?.id));
            const mergedImages = norm.images.length > 0 ? norm.images : (lp && Array.isArray(lp.images) ? lp.images : []);
            return { ...s, ...norm, images: mergedImages };
        },
        onToast: (msg, type) => UI.showToast(msg, type === 'error' ? 'error' : type === 'success' ? 'success' : 'info'),
        onStateChange: ({ currentId }) => {
            app.activePresetId = currentId || 'workspace';
            if (currentId) localStorage.setItem('mb_active_preset_id', currentId);
            else localStorage.removeItem('mb_active_preset_id');
        },
        getWorkspace: () => ({
            images: externalizeRvImages(Game.images),
            currentIndex: Game.currentIndex || 0,
            gridSize: Game.gridSize || 4,
            revealedIndices: Array.isArray(Game.revealedIndices) ? Game.revealedIndices.slice() : []
        }),
        applyWorkspace: (ws, ctx) => applyRvWorkspace(ws, ctx),
        createBlankWorkspace: () => {
            return applyRvWorkspace({ images: [], currentIndex: 0, gridSize: Game.gridSize || 4, revealedIndices: [] }, { source: 'blank' });
        },
        isWorkspacePristine: (ws) => !Array.isArray(ws?.images) || ws.images.length === 0,
        serializeSet: (payload, title) => {
            const norm = normalizeRvWorkspace(payload);
            return {
                title,
                images: norm.images,
                currentIndex: norm.currentIndex,
                gridSize: norm.gridSize,
                revealedIndices: norm.revealedIndices
            };
        },
        deserializeSet: (rec) => normalizeRvWorkspace(rec),
        getSetMeta: (rec) => {
            const count = Array.isArray(rec?.images) ? rec.images.length : 0;
            return count === 1 ? '1 picture' : `${count} pictures`;
        },
        getCount: (ws) => (ws && Array.isArray(ws.images) ? ws.images.length : 0),
        exportSetPayload: (rawOrWs, title) => {
            const norm = normalizeRvWorkspace(rawOrWs);
            const exportImages = norm.images.map((entry) => {
                if (typeof entry === 'string') {
                    return entry.startsWith(RV_IDB_PREFIX) && _rvRefToData.has(entry) ? _rvRefToData.get(entry) : entry;
                }
                if (entry && typeof entry.src === 'string') {
                    const src = entry.src.startsWith(RV_IDB_PREFIX) && _rvRefToData.has(entry.src) ? _rvRefToData.get(entry.src) : entry.src;
                    return { ...entry, src };
                }
                return entry;
            });
            return {
                app: 'klasskit-reveal-picture',
                version: 2,
                title,
                currentIndex: norm.currentIndex,
                gridSize: norm.gridSize,
                revealedIndices: norm.revealedIndices,
                images: exportImages
            };
        },
        importSetPayload: (parsed) => {
            if (!parsed || typeof parsed !== 'object') {
                UI.showToast('This backup file is not valid', 'error');
                return false;
            }
            const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.images) ? parsed.images : null);
            if (!list) {
                UI.showToast('Invalid Reveal Picture backup file', 'error');
                return false;
            }
            applyRvWorkspace(normalizeRvWorkspace(parsed), { source: 'import-json' });
            return {
                title: String((!Array.isArray(parsed) && (parsed.title || parsed.name)) || 'Imported Pictures').trim() || 'Imported Pictures'
            };
        },
        legacyImport: async ({ currentSets, deletedIds }) => {
            const delMap = deletedIds || {};
            const existing = Array.isArray(currentSets) ? currentSets : [];
            const imported = [];

            const storedPresets = await DB.getAllPresets();
            const nonEmpty = (storedPresets || []).filter((p) => p && Array.isArray(p.images) && p.images.length > 0);

            nonEmpty.forEach((p, idx) => {
                const legId = p.id != null ? String(p.id) : 'legacy_rv_' + idx;
                if (delMap[legId]) return;
                if (existing.some((cs) => cs.id === legId)) return;
                const norm = normalizeRvWorkspace(p);
                if (norm.images.length === 0) return;
                imported.push({
                    id: legId,
                    title: String(p.title || p.name || 'Saved Game').trim() || 'Saved Game',
                    images: norm.images,
                    currentIndex: norm.currentIndex,
                    gridSize: norm.gridSize,
                    revealedIndices: norm.revealedIndices,
                    createdAt: Number(p.lastAccessed) || Date.now(),
                    updatedAt: Number(p.lastAccessed) || Date.now(),
                    lastUsed: Number(p.lastAccessed) || 0,
                    usageCount: 0
                });
            });

            if (nonEmpty.length === 0) {
                const legacyImgs = await DB.migrateLegacyDB();
                if (Array.isArray(legacyImgs) && legacyImgs.length > 0) {
                    const mbId = 'legacy_rv_mysterybox';
                    if (!delMap[mbId] && !existing.some((cs) => cs.id === mbId)) {
                        imported.push({
                            id: mbId,
                            title: 'Saved Set',
                            images: externalizeRvImages(legacyImgs),
                            currentIndex: 0,
                            gridSize: 4,
                            revealedIndices: [],
                            createdAt: Date.now(),
                            updatedAt: Date.now(),
                            lastUsed: Date.now(),
                            usageCount: 0
                        });
                    }
                }
            }

            if (imported.length === 0) return null;
            const savedActiveId = localStorage.getItem('mb_active_preset_id');
            const activeMatch = (savedActiveId && imported.find((s) => s.id === savedActiveId)) || imported[0];
            return {
                sets: imported,
                workspace: activeMatch ? normalizeRvWorkspace(activeMatch) : null,
                activeId: activeMatch ? activeMatch.id : null
            };
        },
        parseCloudPayload: (raw) => {
            if (!raw || typeof raw !== 'object') return null;
            const deletedIds = raw.deletedIds && typeof raw.deletedIds === 'object' ? raw.deletedIds : {};
            let localSets = [];
            try {
                const localRaw = localStorage.getItem(RV_SETS_LS_KEY);
                if (localRaw) localSets = JSON.parse(localRaw) || [];
            } catch (_) {}
            const localMap = new Map(localSets.map((s) => [s.id, s]));

            if (Array.isArray(raw.sets)) {
                const sets = raw.sets.map((s) => {
                    const norm = normalizeRvWorkspace(s);
                    const lp = localMap.get(s.id);
                    const mergedImages = norm.images.length > 0 ? norm.images : (lp && Array.isArray(lp.images) ? lp.images : []);
                    return { ...s, ...norm, images: mergedImages };
                });
                const fallbackId = raw.activeSetId || raw.activePresetId || null;
                return {
                    sets,
                    deletedIds,
                    meta: raw.meta || (fallbackId ? { id: fallbackId } : null),
                    workspace: raw.workspace ? normalizeRvWorkspace(raw.workspace) : null
                };
            }

            if (Array.isArray(raw.presets)) {
                const sets = raw.presets
                    .filter((p) => p && Array.isArray(p.images) && p.images.length > 0)
                    .map((p, idx) => {
                        const id = p.id != null ? String(p.id) : 'legacy_rv_' + idx;
                        const norm = normalizeRvWorkspace(p);
                        const lp = localMap.get(id);
                        const localIdb = lp && Array.isArray(lp.images)
                            ? lp.images.filter((u) => typeof u === 'string' && u.startsWith(RV_IDB_PREFIX) && !norm.images.includes(u))
                            : [];
                        return {
                            id,
                            title: String(p.title || p.name || 'Saved Game').trim() || 'Saved Game',
                            ...norm,
                            images: (norm.images.length > 0 ? norm.images : []).concat(localIdb),
                            createdAt: Number(p.lastAccessed) || Date.now(),
                            updatedAt: Number(p.lastAccessed) || Date.now()
                        };
                    });
                const fallbackId = raw.activeSetId || raw.activePresetId || null;
                return {
                    sets,
                    deletedIds,
                    meta: fallbackId ? { id: fallbackId } : null,
                    workspace: null
                };
            }
            return null;
        }
    });
}

// ==================== 5. ZERO-LEAK WEB AUDIO FX ====================
const AudioFX = {
    ctx: null,
    muted: localStorage.getItem('kk_reveal_muted') === '1',

    getContext() {
        if (this.muted) return null;
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC) this.ctx = new AC();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        return this.ctx;
    },

    tone(freq, dur = 0.08, type = 'sine', gainVal = 0.14, delay = 0) {
        const ctx = this.getContext();
        if (!ctx) return;
        const t = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(gainVal, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.02);
    },

    pop() { this.tone(520 + Math.random() * 140, 0.07, 'triangle', 0.15); },
    step() { this.tone(440, 0.06, 'sine', 0.1); },
    flash() { this.tone(660, 0.09, 'sine', 0.12); },
    correct() {
        this.tone(523.25, 0.1, 'triangle', 0.16, 0);
        this.tone(659.25, 0.1, 'triangle', 0.16, 0.07);
        this.tone(783.99, 0.16, 'triangle', 0.18, 0.14);
    },
    wrong() {
        this.tone(220, 0.12, 'sawtooth', 0.1, 0);
        this.tone(180, 0.18, 'sawtooth', 0.1, 0.1);
    },
    reveal() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
            this.tone(f, 0.22, 'triangle', 0.15, i * 0.06);
        });
    },

    toggleMute() {
        this.muted = !this.muted;
        localStorage.setItem('kk_reveal_muted', this.muted ? '1' : '0');
        this.updateUI();
        if (!this.muted) this.pop();
    },

    updateUI() {
        const btn = document.getElementById('sound-toggle');
        const lbl = document.getElementById('sound-label');
        if (!btn) return;
        const icon = btn.querySelector('i');
        if (this.muted) {
            if (icon) icon.setAttribute('data-lucide', 'volume-x');
            if (lbl) lbl.textContent = 'Muted';
        } else {
            if (icon) icon.setAttribute('data-lucide', 'volume-2');
            if (lbl) lbl.textContent = 'On';
        }
        if (window.lucide) lucide.createIcons({ root: btn });
    }
};

// ==================== 6. TEAM SCOREBOARD ====================
const Teams = {
    count: Number(localStorage.getItem('kk_reveal_teams') ?? 2),
    activeIndex: 0,
    list: [
        { name: 'Team 1', score: 0, color: 'bg-pink text-on-pink' },
        { name: 'Team 2', score: 0, color: 'bg-blue text-on-blue' },
        { name: 'Team 3', score: 0, color: 'bg-orange text-on-orange' },
        { name: 'Team 4', score: 0, color: 'bg-green text-on-green' }
    ],

    setCount(n) {
        this.count = Math.max(0, Math.min(4, Number(n) || 0));
        localStorage.setItem('kk_reveal_teams', String(this.count));
        if (this.activeIndex >= this.count) this.activeIndex = 0;
        this.render();
        PageState.save();
        broadcastState();
    },

    award(idx, delta) {
        if (!this.list[idx]) return;
        this.list[idx].score = Math.max(0, this.list[idx].score + delta);
        this.activeIndex = idx;
        if (delta > 0) AudioFX.correct();
        this.render();
        PageState.save();
        broadcastState();
    },

    select(idx) {
        this.activeIndex = idx;
        this.render();
        PageState.save();
        broadcastState();
    },

    render() {
        const container = document.getElementById('team-scoreboard');
        if (!container) return;
        if (this.count <= 0) {
            container.innerHTML = '';
            container.classList.add('hidden');
            return;
        }
        container.classList.remove('hidden');
        container.innerHTML = this.list.slice(0, this.count).map((t, i) => {
            const isActive = i === this.activeIndex;
            const ring = isActive ? 'ring-2 ring-offset-1 ring-ink' : 'opacity-85';
            return `
                <div class="flex items-center gap-1.5 bg-card border-2 border-line rounded-xl px-2 py-1 shadow-hard-sm ${ring} transition-all">
                    <button type="button" onclick="Teams.select(${i})" class="px-2 py-0.5 rounded-lg ${t.color} font-heading font-bold text-xs border border-line cursor-pointer">
                        ${t.name}
                    </button>
                    <span class="font-mono font-bold text-sm text-ink min-w-[1.5rem] text-center">${t.score}</span>
                    ${IS_PLAYER_WINDOW ? '' : `
                    <button type="button" onclick="Teams.award(${i}, 1)" class="w-6 h-6 rounded-lg bg-surface-muted hover:bg-green hover:text-on-green border border-line text-xs font-black flex items-center justify-center">+</button>
                    <button type="button" onclick="Teams.award(${i}, -1)" class="w-6 h-6 rounded-lg bg-surface-muted hover:bg-pink hover:text-on-pink border border-line text-xs font-black flex items-center justify-center">-</button>
                    `}
                </div>
            `;
        }).join('');
    }
};

// ==================== 7. AUTO CONTROLLER ====================
const AutoController = {
    timer: null,
    rafId: null,
    active: false,
    speedLevel: 3, // 1 (slow) .. 5 (fast)
    roamAngle: 0,

    toggle() {
        if (this.active) this.stop();
        else this.start();
    },

    start() {
        if (!Game.images.length) return;
        this.active = true;
        this.updateButton();

        if (Game.mode === 'tiles') {
            const msMap = { 1: 2200, 2: 1500, 3: 1000, 4: 600, 5: 280 };
            const stepMs = msMap[this.speedLevel] || 1000;
            this.timer = setInterval(() => {
                if (!Game.revealRandomTile()) this.stop();
            }, stepMs);
        } else if (Game.mode === 'zoom') {
            const stepRates = { 1: 0.012, 2: 0.022, 3: 0.038, 4: 0.06, 5: 0.095 };
            const rate = stepRates[this.speedLevel] || 0.038;
            const tick = () => {
                if (!this.active) return;
                if (Game.zoomCurrent > 1.02) {
                    Game.zoomCurrent = Math.max(1, Game.zoomCurrent - rate);
                    Game.applyModeVisuals();
                    broadcastState();
                    this.rafId = requestAnimationFrame(tick);
                } else {
                    Game.zoomCurrent = 1;
                    Game.revealAll();
                    this.stop();
                }
            };
            this.rafId = requestAnimationFrame(tick);
        } else if (Game.mode === 'blur') {
            const stepRates = { 1: 0.015, 2: 0.028, 3: 0.045, 4: 0.075, 5: 0.12 };
            const rate = stepRates[this.speedLevel] || 0.045;
            const tick = () => {
                if (!this.active) return;
                if (Game.blurLevel > 0.05) {
                    Game.blurLevel = Math.max(0, Game.blurLevel - rate);
                    Game.applyModeVisuals();
                    broadcastState();
                    this.rafId = requestAnimationFrame(tick);
                } else {
                    Game.blurLevel = 0;
                    Game.revealAll();
                    this.stop();
                }
            };
            this.rafId = requestAnimationFrame(tick);
        } else if (Game.mode === 'pixel') {
            const msMap = { 1: 1800, 2: 1300, 3: 900, 4: 550, 5: 320 };
            this.timer = setInterval(() => {
                if (Game.pixelLevel > 0) {
                    Game.pixelLevel = Math.max(0, Game.pixelLevel - 0.5);
                    Game.applyModeVisuals();
                    broadcastState();
                    if (Game.pixelLevel <= 0) {
                        Game.revealAll();
                        this.stop();
                    }
                } else {
                    this.stop();
                }
            }, msMap[this.speedLevel] || 900);
        } else if (Game.mode === 'spotlight') {
            const speedRates = { 1: 0.02, 2: 0.035, 3: 0.055, 4: 0.08, 5: 0.12 };
            const rate = speedRates[this.speedLevel] || 0.055;
            const tick = () => {
                if (!this.active) return;
                this.roamAngle += rate;
                Game.spotlightPos = {
                    x: 50 + Math.sin(this.roamAngle) * 32,
                    y: 50 + Math.sin(this.roamAngle * 1.4) * 28
                };
                Game.applyModeVisuals();
                broadcastState();
                this.rafId = requestAnimationFrame(tick);
            };
            this.rafId = requestAnimationFrame(tick);
        } else if (Game.mode === 'silhouette') {
            const msMap = { 1: 2400, 2: 1800, 3: 1300, 4: 900, 5: 600 };
            this.timer = setInterval(() => {
                Game.flashSilhouette();
            }, msMap[this.speedLevel] || 1300);
        }
    },

    stop() {
        this.active = false;
        if (this.timer) { clearInterval(this.timer); this.timer = null; }
        if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
        this.updateButton();
    },

    updateButton() {
        const btn = document.getElementById('auto-reveal-btn');
        if (!btn) return;
        if (this.active) {
            btn.classList.remove('bg-blue', 'text-on-blue');
            btn.classList.add('bg-orange', 'text-on-orange');
            btn.innerHTML = `<i data-lucide="pause" class="w-3.5 h-3.5 fill-current"></i><span class="hidden sm:inline">Pause</span>`;
        } else {
            btn.classList.remove('bg-orange', 'text-on-orange');
            btn.classList.add('bg-blue', 'text-on-blue');
            btn.innerHTML = `<i data-lucide="play" class="w-3.5 h-3.5 fill-current"></i><span class="hidden sm:inline">Auto</span>`;
        }
        if (window.lucide) lucide.createIcons({ root: btn });
    }
};

// ==================== 8. MAIN GAME ENGINE ====================
const MODE_META = {
    tiles: { label: 'Tile Reveal', pillClass: 'bg-pink/15 text-pink border-pink/30' },
    zoom: { label: 'Zoom Out', pillClass: 'bg-orange/15 text-orange border-orange/30' },
    blur: { label: 'Blur Reveal', pillClass: 'bg-green/15 text-green border-green/30' },
    pixel: { label: 'Pixelate', pillClass: 'bg-blue/15 text-blue border-blue/30' },
    spotlight: { label: 'Spotlight', pillClass: 'bg-purple-500/15 text-purple-500 border-purple-500/30' },
    silhouette: { label: 'Shadow', pillClass: 'bg-ink/10 text-ink border-line-muted' }
};

const Game = {
    mode: 'tiles', // tiles | zoom | blur | pixel | spotlight | silhouette
    images: [],    // Array<{ src, label, hint }>
    currentIndex: 0,

    // Mode states
    gridSize: 4,
    showTileNumbers: true,
    revealedIndices: [],
    tilesRemaining: 0,

    zoomStart: 4,
    zoomCurrent: 4,
    zoomPosition: { x: 50, y: 50 },

    blurStart: 4,
    blurLevel: 4,

    pixelStart: 4,
    pixelLevel: 4,

    spotlightPos: { x: 50, y: 50 },
    spotlightSize: 16,

    silhouetteRevealed: false,
    silhouetteFlash: false,

    answerRevealed: false,
    hintShown: false,

    selectMode(newMode, { playNow = false } = {}) {
        const preserveProgress = newMode === this.mode;
        this.setMode(newMode, { preserveProgress });
        if (playNow) this.playCurrentMode();
    },

    showModeSelection() {
        AutoController.stop();
        document.getElementById('setup-modal')?.classList.remove('is-open');
        document.getElementById('mode-selection')?.classList.remove('is-hidden');
        document.getElementById('game-board')?.classList.add('is-hidden');
        document.getElementById('modes-btn')?.classList.add('is-hidden');

        const pill = document.getElementById('header-mode-pill');
        if (pill) {
            pill.textContent = '6 Modes';
            pill.className = 'hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-heading font-bold uppercase tracking-wider bg-pink/15 text-pink border border-pink/30';
        }
        const sub = document.getElementById('header-deck-subtitle');
        if (sub) sub.textContent = `${this.images.length} picture${this.images.length === 1 ? '' : 's'} ready · Choose a mode`;

        document.querySelectorAll('[data-mode-card]').forEach((card) => {
            card.classList.toggle('is-current', card.dataset.modeCard === this.mode);
        });
    },

    playCurrentMode() {
        document.getElementById('mode-selection')?.classList.add('is-hidden');
        document.getElementById('game-board')?.classList.remove('is-hidden');
        document.getElementById('modes-btn')?.classList.remove('is-hidden');
        this.updateHeaderMeta();
        this.applyModeVisuals();
        broadcastFullState();
    },

    updateHeaderMeta() {
        const meta = MODE_META[this.mode] || MODE_META.tiles;
        const onBoard = !document.getElementById('game-board')?.classList.contains('is-hidden');
        const pill = document.getElementById('header-mode-pill');
        if (pill && onBoard) {
            pill.textContent = meta.label;
            pill.className = `hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-heading font-bold uppercase tracking-wider border ${meta.pillClass}`;
        }
        const sub = document.getElementById('header-deck-subtitle');
        if (sub) {
            if (onBoard) {
                const countText = this.images.length ? `Picture ${this.currentIndex + 1} of ${this.images.length}` : 'No pictures loaded';
                sub.textContent = `${countText} · ${meta.label}`;
            } else {
                sub.textContent = `${this.images.length} picture${this.images.length === 1 ? '' : 's'} ready · Choose a mode`;
            }
        }
    },

    setMode(newMode, { preserveProgress = false } = {}) {
        const valid = ['tiles', 'zoom', 'blur', 'pixel', 'spotlight', 'silhouette'];
        if (!valid.includes(newMode)) newMode = 'tiles';
        AutoController.stop();
        this.mode = newMode;

        document.querySelectorAll('[data-setup-mode]').forEach((btn) => {
            const active = btn.dataset.setupMode === newMode;
            btn.classList.toggle('bg-blue', active);
            btn.classList.toggle('text-on-blue', active);
            btn.classList.toggle('bg-surface-muted', !active);
            btn.classList.toggle('text-ink', !active);
        });

        document.querySelectorAll('[data-mode-card]').forEach((card) => {
            card.classList.toggle('is-current', card.dataset.modeCard === newMode);
        });

        valid.forEach((m) => {
            const panel = document.getElementById(`cfg-${m}`);
            if (panel) panel.classList.toggle('hidden', m !== newMode);
        });

        const badge = document.getElementById('active-mode-badge');
        if (badge) badge.textContent = newMode.toUpperCase();

        const stepLabels = {
            tiles: 'Tile',
            zoom: 'Zoom -',
            blur: 'Sharpen',
            pixel: 'Unpixel',
            spotlight: 'Expand',
            silhouette: 'Flash'
        };
        const stepLbl = document.getElementById('step-btn-label');
        if (stepLbl) stepLbl.textContent = stepLabels[newMode] || 'Step';

        const stage = document.getElementById('picture-stage');
        if (stage) {
            stage.classList.toggle('is-spotlight-active', newMode === 'spotlight');
            stage.classList.toggle('is-zoom-pick', newMode === 'zoom');
        }

        if (!document.getElementById('game-board')?.classList.contains('is-hidden')) {
            this.updateHeaderMeta();
        }
        if (preserveProgress) {
            this.applyModeVisuals();
            const item = this.images[this.currentIndex];
            this.renderBanners(item?.label, item?.hint);
        } else {
            this.resetEffect();
        }
        PageState.save();
    },

    showEmptyState() {
        AutoController.stop();
        this.answerRevealed = false;
        this.hintShown = false;
        this.revealedIndices = [];
        this.tilesRemaining = 0;
        const empty = document.getElementById('empty-state');
        const img = document.getElementById('target-image');
        const tileGrid = document.getElementById('tile-grid');
        const pixelCanvas = document.getElementById('pixel-canvas');
        const spotlightOverlay = document.getElementById('spotlight-overlay');
        const roundDisplay = document.getElementById('round-display');
        const nextBtn = document.getElementById('next-round-btn');
        const prevBtn = document.getElementById('prev-round-btn');
        if (empty) empty.classList.remove('hidden');
        if (img) img.removeAttribute('src');
        if (tileGrid) {
            tileGrid.innerHTML = '';
            tileGrid.classList.add('hidden');
        }
        if (pixelCanvas) pixelCanvas.classList.add('hidden');
        if (spotlightOverlay) spotlightOverlay.classList.add('hidden');
        if (roundDisplay) roundDisplay.textContent = '0 / 0';
        if (nextBtn) nextBtn.disabled = true;
        if (prevBtn) prevBtn.disabled = true;
        this.renderBanners('', '');
        this.updateHud('Empty', 0, '0');
        this.updateHeaderMeta();
        this.updateMgrCount();
        broadcastFullState();
    },

    async loadLevel({ preserveProgress = false } = {}) {
        AutoController.stop();
        const item = this.images[this.currentIndex];
        if (!item) {
            this.showEmptyState();
            return;
        }

        const empty = document.getElementById('empty-state');
        if (empty) empty.classList.add('hidden');

        let resolvedSrc = item.src;
        if (typeof resolveMediaUrl === 'function') {
            try {
                resolvedSrc = await resolveMediaUrl(item.src);
            } catch (_) {
                resolvedSrc = item.src;
            }
        }

        const img = document.getElementById('target-image');
        if (img) {
            img.onload = () => {
                this.applyModeVisuals();
            };
            img.src = resolvedSrc || item.src;
        }

        if (!preserveProgress) {
            this.answerRevealed = false;
            this.hintShown = false;
            this.revealedIndices = [];
            this.zoomCurrent = this.zoomStart;
            this.blurLevel = this.blurStart;
            this.pixelLevel = this.pixelStart;
            this.silhouetteRevealed = false;
            this.silhouetteFlash = false;
            this.spotlightPos = { x: 50, y: 50 };
        } else {
            const totalTiles = this.gridSize * this.gridSize;
            this.revealedIndices = (Array.isArray(this.revealedIndices) ? this.revealedIndices : [])
                .filter((i) => Number.isInteger(i) && i >= 0 && i < totalTiles);
        }

        this.updateNav();
        this.applyModeVisuals();
        this.renderBanners(item.label, item.hint);
        this.updateMgrCount();
        if (!_rvIsHydrating) PageState.save();
        broadcastFullState();
    },

    resetEffect() {
        AutoController.stop();
        this.answerRevealed = false;
        this.revealedIndices = [];
        this.zoomCurrent = this.zoomStart;
        this.blurLevel = this.blurStart;
        this.pixelLevel = this.pixelStart;
        this.silhouetteRevealed = false;
        this.silhouetteFlash = false;
        this.applyModeVisuals();
        const item = this.images[this.currentIndex];
        this.renderBanners(item?.label, item?.hint);
        if (!_rvIsHydrating) PageState.save();
        broadcastState({ immediate: true });
    },

    applyModeVisuals() {
        const img = document.getElementById('target-image');
        const tileGrid = document.getElementById('tile-grid');
        const pixelCanvas = document.getElementById('pixel-canvas');
        const spotlightOverlay = document.getElementById('spotlight-overlay');
        if (!img) return;

        // Reset shared layer visibility
        if (tileGrid) tileGrid.classList.toggle('hidden', this.mode !== 'tiles');
        if (pixelCanvas) pixelCanvas.classList.toggle('hidden', this.mode !== 'pixel' || this.pixelLevel <= 0);
        if (spotlightOverlay) spotlightOverlay.classList.toggle('hidden', this.mode !== 'spotlight' || this.answerRevealed);

        img.classList.remove('silhouette-hidden', 'silhouette-flash');
        img.style.filter = '';
        img.style.transform = '';
        img.style.transformOrigin = 'center center';
        img.style.opacity = '1';

        if (this.mode === 'tiles') {
            this.buildGrid();
            const total = this.gridSize * this.gridSize;
            const left = Math.max(0, total - this.revealedIndices.length);
            this.tilesRemaining = left;
            const pct = total > 0 ? Math.round(((total - left) / total) * 100) : 0;
            this.updateHud('Tiles Left', pct, String(left));
        } else if (this.mode === 'zoom') {
            img.style.transition = this.zoomCurrent <= 1 ? 'transform 0.3s ease-out' : 'transform 0.08s linear';
            img.style.transformOrigin = `${this.zoomPosition.x}% ${this.zoomPosition.y}%`;
            img.style.transform = `scale(${this.zoomCurrent})`;
            const pct = Math.round(((this.zoomStart - this.zoomCurrent) / Math.max(0.1, this.zoomStart - 1)) * 100);
            this.updateHud('Zoom', Math.max(0, Math.min(100, pct)), `${this.zoomCurrent.toFixed(1)}x`);
        } else if (this.mode === 'blur') {
            const blurPx = (this.blurLevel / 5) * 45;
            img.style.filter = blurPx > 0.2 ? `blur(${blurPx.toFixed(1)}px)` : 'none';
            img.style.transform = blurPx > 0.2 ? 'scale(1.06)' : 'scale(1)';
            const clarity = Math.round(((5 - this.blurLevel) / 5) * 100);
            this.updateHud('Clarity', Math.max(0, Math.min(100, clarity)), `${clarity}%`);
        } else if (this.mode === 'pixel') {
            this.renderPixelCanvas();
            const clarity = Math.round(((5 - this.pixelLevel) / 5) * 100);
            this.updateHud('Clarity', Math.max(0, Math.min(100, clarity)), `${clarity}%`);
        } else if (this.mode === 'spotlight') {
            if (spotlightOverlay && !this.answerRevealed) {
                const r = this.spotlightSize;
                spotlightOverlay.style.background = `radial-gradient(circle ${r}vmax at ${this.spotlightPos.x}% ${this.spotlightPos.y}%, transparent 0%, rgba(10, 15, 28, 0.92) 70%, rgba(10, 15, 28, 0.98) 100%)`;
            }
            this.updateHud('Spotlight', this.answerRevealed ? 100 : 25, `${this.spotlightSize}%`);
        } else if (this.mode === 'silhouette') {
            if (!this.silhouetteRevealed) {
                img.classList.add(this.silhouetteFlash ? 'silhouette-flash' : 'silhouette-hidden');
            }
            this.updateHud('Shadow', this.silhouetteRevealed ? 100 : 0, this.silhouetteRevealed ? 'Clear' : 'Hidden');
        }
    },

    buildGrid() {
        const grid = document.getElementById('tile-grid');
        if (!grid) return;
        const total = this.gridSize * this.gridSize;
        grid.style.gridTemplateColumns = `repeat(${this.gridSize}, 1fr)`;
        grid.style.gridTemplateRows = `repeat(${this.gridSize}, 1fr)`;

        // Rebuild only if count changed
        if (grid.children.length !== total) {
            grid.innerHTML = '';
            for (let i = 0; i < total; i++) {
                const tile = document.createElement('div');
                tile.className = 'tile';
                tile.dataset.idx = String(i);
                const num = document.createElement('span');
                num.className = 'tile-num';
                num.textContent = String(i + 1);
                tile.appendChild(num);
                if (!IS_PLAYER_WINDOW) {
                    tile.addEventListener('click', () => this.revealTile(i));
                }
                grid.appendChild(tile);
            }
        }

        const revealedSet = new Set(this.revealedIndices);
        Array.from(grid.children).forEach((tile, idx) => {
            tile.classList.toggle('revealed', revealedSet.has(idx));
            const numEl = tile.querySelector('.tile-num');
            if (numEl) numEl.style.display = this.showTileNumbers ? 'block' : 'none';
        });
    },

    revealTile(idx) {
        if (this.mode !== 'tiles' || this.revealedIndices.includes(idx)) return;
        this.revealedIndices.push(idx);
        AudioFX.pop();
        this.applyModeVisuals();
        if (this.tilesRemaining === 0) {
            this.onFullyRevealed();
        } else {
            PageState.save();
            broadcastState();
        }
    },

    revealRandomTile() {
        const total = this.gridSize * this.gridSize;
        const hidden = [];
        for (let i = 0; i < total; i++) {
            if (!this.revealedIndices.includes(i)) hidden.push(i);
        }
        if (hidden.length === 0) return false;
        const pick = hidden[Math.floor(Math.random() * hidden.length)];
        this.revealTile(pick);
        return true;
    },

    renderPixelCanvas() {
        const canvas = document.getElementById('pixel-canvas');
        const img = document.getElementById('target-image');
        const stage = document.getElementById('picture-stage');
        if (!canvas || !img || !stage || !img.complete || !img.naturalWidth) return;

        if (this.pixelLevel <= 0) {
            canvas.classList.add('hidden');
            return;
        }
        canvas.classList.remove('hidden');

        const rect = stage.getBoundingClientRect();
        const w = Math.max(1, Math.floor(rect.width));
        const h = Math.max(1, Math.floor(rect.height));
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }

        // Aspect-fit math (mirrors object-fit: contain)
        const imgRatio = img.naturalWidth / img.naturalHeight;
        const boxRatio = w / h;
        let drawW = w, drawH = h, drawX = 0, drawY = 0;
        if (imgRatio > boxRatio) {
            drawH = w / imgRatio;
            drawY = (h - drawH) / 2;
        } else {
            drawW = h * imgRatio;
            drawX = (w - drawW) / 2;
        }

        // Map pixelLevel (5 -> chunky, 0.5 -> near clear) to tiny offscreen grid
        const blockFactor = Math.max(2, Math.round(Math.pow(2.1, this.pixelLevel + 1.5)));
        const tinyW = Math.max(4, Math.round(drawW / blockFactor));
        const tinyH = Math.max(4, Math.round(drawH / blockFactor));

        const off = document.createElement('canvas');
        off.width = tinyW;
        off.height = tinyH;
        const octx = off.getContext('2d');
        octx.imageSmoothingEnabled = true;
        octx.drawImage(img, 0, 0, tinyW, tinyH);

        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(off, 0, 0, tinyW, tinyH, drawX, drawY, drawW, drawH);
    },

    flashSilhouette() {
        if (this.mode !== 'silhouette' || this.silhouetteRevealed) return;
        AudioFX.flash();
        this.silhouetteFlash = true;
        this.applyModeVisuals();
        broadcastState({ immediate: true });
        setTimeout(() => {
            this.silhouetteFlash = false;
            this.applyModeVisuals();
            broadcastState({ immediate: true });
        }, 280);
    },

    stepReveal() {
        if (!this.images.length) return;
        if (this.mode === 'tiles') {
            this.revealRandomTile();
        } else if (this.mode === 'zoom') {
            AudioFX.step();
            this.zoomCurrent = Math.max(1, this.zoomCurrent - 0.6);
            if (this.zoomCurrent <= 1.05) this.revealAll();
            else { this.applyModeVisuals(); PageState.save(); broadcastState(); }
        } else if (this.mode === 'blur') {
            AudioFX.step();
            this.blurLevel = Math.max(0, this.blurLevel - 0.8);
            if (this.blurLevel <= 0.1) this.revealAll();
            else { this.applyModeVisuals(); PageState.save(); broadcastState(); }
        } else if (this.mode === 'pixel') {
            AudioFX.step();
            this.pixelLevel = Math.max(0, this.pixelLevel - 0.8);
            if (this.pixelLevel <= 0.1) this.revealAll();
            else { this.applyModeVisuals(); PageState.save(); broadcastState(); }
        } else if (this.mode === 'spotlight') {
            AudioFX.step();
            this.spotlightSize = Math.min(45, this.spotlightSize + 4);
            const slider = document.getElementById('spotlight-size-slider');
            if (slider) slider.value = Math.min(32, this.spotlightSize);
            this.applyModeVisuals();
            PageState.save();
            broadcastState();
        } else if (this.mode === 'silhouette') {
            this.flashSilhouette();
        }
    },

    revealAll() {
        if (!this.images.length) return;
        AutoController.stop();

        if (this.mode === 'tiles') {
            const total = this.gridSize * this.gridSize;
            this.revealedIndices = Array.from({ length: total }, (_, i) => i);
        } else if (this.mode === 'zoom') {
            this.zoomCurrent = 1;
        } else if (this.mode === 'blur') {
            this.blurLevel = 0;
        } else if (this.mode === 'pixel') {
            this.pixelLevel = 0;
        } else if (this.mode === 'silhouette') {
            this.silhouetteRevealed = true;
        }

        this.onFullyRevealed();
    },

    onFullyRevealed() {
        const wasRevealed = this.answerRevealed;
        this.answerRevealed = true;
        this.applyModeVisuals();

        const item = this.images[this.currentIndex];
        this.renderBanners(item?.label, item?.hint);

        if (!wasRevealed) {
            AudioFX.reveal();
            if (window.confetti) {
                confetti({ particleCount: 55, spread: 65, origin: { y: 0.7 } });
            }
            const autoTts = document.getElementById('toggle-auto-tts');
            if (autoTts && autoTts.checked && item?.label) {
                this.speakAnswer();
            }
        }
        PageState.save();
        broadcastState({ immediate: true });
    },

    renderBanners(label, hint) {
        const ansBanner = document.getElementById('answer-banner');
        const ansText = document.getElementById('answer-banner-text');
        const hintBanner = document.getElementById('hint-banner');
        const hintText = document.getElementById('hint-banner-text');
        const btnHint = document.getElementById('btn-show-hint');
        const btnSpeak = document.getElementById('btn-speak-word');

        if (btnHint) {
            btnHint.classList.toggle('hidden', !hint);
            btnHint.classList.toggle('flex', Boolean(hint));
        }
        if (btnSpeak) {
            btnSpeak.classList.toggle('hidden', !label);
            btnSpeak.classList.toggle('flex', Boolean(label));
        }

        if (ansBanner && ansText) {
            if (this.answerRevealed && label) {
                ansText.textContent = label;
                ansBanner.classList.remove('hidden');
            } else {
                ansBanner.classList.add('hidden');
            }
        }

        if (hintBanner && hintText) {
            if (this.hintShown && hint) {
                hintText.textContent = hint;
                hintBanner.classList.remove('hidden');
            } else {
                hintBanner.classList.add('hidden');
            }
        }
    },

    toggleHintBanner() {
        this.hintShown = !this.hintShown;
        const item = this.images[this.currentIndex];
        this.renderBanners(item?.label, item?.hint);
        PageState.save();
        broadcastState({ immediate: true });
    },

    speakAnswer() {
        const item = this.images[this.currentIndex];
        if (!item || !item.label || !window.speechSynthesis) return;
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(item.label);
        u.lang = 'en-US';
        u.rate = 0.92;
        window.speechSynthesis.speak(u);
    },

    checkGuess() {
        const input = document.getElementById('guess-input');
        if (!input) return;
        const guess = input.value.trim().toLowerCase();
        if (!guess) return;
        const item = this.images[this.currentIndex];
        const target = (item?.label || '').trim().toLowerCase();
        if (!target) {
            UI.showToast('This picture has no answer label set yet.', 'info');
            return;
        }
        if (guess === target || target.includes(guess) && guess.length >= 3) {
            input.value = '';
            if (Teams.count > 0) Teams.award(Teams.activeIndex, 1);
            this.revealAll();
            UI.showToast(`Correct! "${item.label}"`, 'success');
        } else {
            AudioFX.wrong();
            input.classList.add('ring-2', 'ring-pink');
            setTimeout(() => input.classList.remove('ring-2', 'ring-pink'), 400);
            UI.showToast('Not quite — try again!', 'error');
        }
    },

    randomizeFocalPoint() {
        this.zoomPosition = {
            x: 20 + Math.round(Math.random() * 60),
            y: 20 + Math.round(Math.random() * 60)
        };
        this.applyModeVisuals();
        PageState.save();
        broadcastState({ immediate: true });
        UI.showToast(`Zoom focal spot: ${this.zoomPosition.x}%, ${this.zoomPosition.y}%`, 'info');
    },

    prevLevel() {
        if (this.currentIndex > 0) {
            this.currentIndex--;
            this.loadLevel();
            app.syncWorkspace();
        }
    },

    nextLevel() {
        if (this.currentIndex < this.images.length - 1) {
            this.currentIndex++;
            this.loadLevel();
            app.syncWorkspace();
        }
    },

    updateNav() {
        const roundDisplay = document.getElementById('round-display');
        const prevBtn = document.getElementById('prev-round-btn');
        const nextBtn = document.getElementById('next-round-btn');
        if (roundDisplay) {
            roundDisplay.textContent = this.images.length ? `${this.currentIndex + 1} / ${this.images.length}` : '0 / 0';
        }
        if (prevBtn) prevBtn.disabled = this.currentIndex <= 0;
        if (nextBtn) nextBtn.disabled = this.currentIndex >= this.images.length - 1;
        this.updateHeaderMeta();
    },

    updateHud(label, pct, value) {
        const hudLbl = document.getElementById('hud-label');
        const hudBar = document.getElementById('hud-bar');
        const hudVal = document.getElementById('hud-value');
        if (hudLbl) hudLbl.textContent = label;
        if (hudBar) hudBar.style.width = `${Math.max(0, Math.min(100, pct))}%`;
        if (hudVal) hudVal.textContent = value;
    },

    updateMgrCount() {
        const el = document.getElementById('mgr-btn-count');
        if (el) el.textContent = String(this.images.length);
        window.__rvPictureBank?.render();
    }
};

// ==================== 9. APP & IMAGE MANAGER ====================
const app = {
    activePresetId: 'workspace',

    syncWorkspace() {
        if (_rvSetsLib && !_rvIsHydrating) {
            _rvSetsLib.markDirty();
        }
    },

    async handleFiles(files) {
        const validFiles = Array.from(files || []).filter((f) => f.type && f.type.startsWith('image/'));
        if (!validFiles.length) return;

        const loader = document.getElementById('db-loader');
        if (loader) loader.classList.remove('hidden');

        try {
            const added = [];
            for (const file of validFiles) {
                let src = '';
                let user = null;
                if (typeof getCloudUser === 'function') {
                    try { user = await getCloudUser(); } catch (_) { user = null; }
                }
                if (user && !user.is_sandbox && typeof uploadMediaWithMeta === 'function') {
                    const meta = await uploadMediaWithMeta(file, 'reveal-picture', _rvSetsLib?.getActiveId() || null);
                    if (meta.deduplicated) UI.showToast('Reused existing image from your library (0 B used)', 'info');
                    src = meta.ref || meta.url;
                } else if (window.KlassKitMediaInput && typeof window.KlassKitMediaInput.uploadFile === 'function') {
                    src = await window.KlassKitMediaInput.uploadFile(file, { toolId: 'reveal-picture' });
                } else {
                    src = await new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = (e) => resolve(e.target.result);
                        reader.onerror = reject;
                        reader.readAsDataURL(file);
                    });
                }
                const cleanName = (file.name || '').replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
                added.push({ src, label: cleanName, hint: '' });
            }

            if (added.length) {
                const wasEmpty = Game.images.length === 0;
                Game.images.push(...added);
                if (wasEmpty) Game.currentIndex = 0;
                Game.loadLevel();
                this.syncWorkspace();
                UI.showToast(`Added ${added.length} picture${added.length > 1 ? 's' : ''}!`, 'success');
            }
        } catch (err) {
            console.error(err);
            UI.showToast(err.message || 'Could not process image', 'error');
        } finally {
            if (loader) loader.classList.add('hidden');
        }
    },

    async pickFromMediaLibrary() {
        if (!window.KlassKitMediaInput || typeof window.KlassKitMediaInput.pickFromLibrary !== 'function') return;
        try {
            const picked = await window.KlassKitMediaInput.pickFromLibrary({
                title: 'Add Reveal Pictures',
                multiple: true
            });
            const refs = Array.isArray(picked) ? picked : (picked ? [picked] : []);
            if (refs.length === 0) return;
            const wasEmpty = Game.images.length === 0;
            refs.forEach((src) => Game.images.push({ src, label: 'Library Picture', hint: '' }));
            if (wasEmpty) Game.currentIndex = 0;
            Game.loadLevel();
            this.syncWorkspace();
            UI.showToast(`Added ${refs.length} picture${refs.length > 1 ? 's' : ''} from Media Library!`, 'success');
        } catch (err) {
            UI.showToast(err?.message || 'Could not open Media Library', 'error');
        }
    },

    async promptAddImageUrl() {
        let url = '';
        if (window.KlassKitInputModal && typeof window.KlassKitInputModal.prompt === 'function') {
            url = await window.KlassKitInputModal.prompt({
                title: 'Add Image Link',
                label: 'Paste an image link (https://...)',
                placeholder: 'https://example.com/picture.jpg'
            });
        } else {
            url = window.prompt('Paste an image link:');
        }
        if (!url || !url.trim()) return;
        const cleanUrl = url.trim();
        Game.images.push({ src: cleanUrl, label: '', hint: '' });
        if (Game.images.length === 1) Game.currentIndex = 0;
        Game.loadLevel();
        this.syncWorkspace();
        window.__rvPictureBank?.render();
        if (!document.getElementById('image-manager-modal')?.classList.contains('hidden')) {
            this.renderImageManagerList();
        }
        UI.showToast('Image link added!', 'success');
    },

    openImageManager() {
        const modal = document.getElementById('image-manager-modal');
        if (!modal) return;
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        this.renderImageManagerList();
    },

    closeImageManager() {
        const modal = document.getElementById('image-manager-modal');
        if (!modal) return;
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    },

    async renderImageManagerList() {
        const list = document.getElementById('image-manager-list');
        const countEl = document.getElementById('image-manager-count');
        if (!list) return;
        if (countEl) countEl.textContent = `${Game.images.length} Picture${Game.images.length === 1 ? '' : 's'}`;

        if (!Game.images.length) {
            list.innerHTML = `<div class="col-span-full py-12 text-center text-ink-muted font-bold">No pictures in this set yet.</div>`;
            return;
        }

        let resolvedList = Game.images.map((item) => item.src);
        if (typeof resolveMediaUrls === 'function') {
            try {
                resolvedList = await resolveMediaUrls(resolvedList);
            } catch (_) {}
        }

        list.innerHTML = Game.images.map((item, idx) => {
            const isCurrent = idx === Game.currentIndex;
            const thumbSrc = resolvedList[idx] || item.src;
            return `
                <div class="bg-surface-muted border-2 ${isCurrent ? 'border-pink' : 'border-line'} rounded-xl p-2.5 flex flex-col gap-2">
                    <div class="relative aspect-video bg-card rounded-lg overflow-hidden border border-line-muted cursor-pointer" onclick="Game.currentIndex=${idx};Game.loadLevel();app.syncWorkspace();app.closeImageManager();">
                        <img src="${thumbSrc}" class="w-full h-full object-contain" alt="" />
                        <span class="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-ink text-card font-mono text-[10px] font-bold">#${idx + 1}</span>
                        <button type="button" onclick="event.stopPropagation(); app.removeImage(${idx})" title="Delete"
                            class="absolute top-1 right-1 w-6 h-6 rounded-lg bg-pink text-on-pink border border-line flex items-center justify-center text-xs font-black">×</button>
                    </div>
                    <input type="text" value="${(item.label || '').replace(/"/g, '&quot;')}" placeholder="Answer word (optional)"
                        onchange="app.updateMeta(${idx}, 'label', this.value)"
                        class="w-full px-2 py-1 rounded-lg bg-card border border-line-muted text-xs font-bold text-ink outline-none focus:border-blue" />
                    <input type="text" value="${(item.hint || '').replace(/"/g, '&quot;')}" placeholder="Clue / Hint (optional)"
                        onchange="app.updateMeta(${idx}, 'hint', this.value)"
                        class="w-full px-2 py-1 rounded-lg bg-card border border-line-muted text-xs font-semibold text-ink-muted outline-none focus:border-orange" />
                </div>
            `;
        }).join('');
    },

    updateMeta(idx, field, val) {
        if (!Game.images[idx]) return;
        Game.images[idx][field] = String(val || '').trim();
        if (idx === Game.currentIndex) {
            Game.renderBanners(Game.images[idx].label, Game.images[idx].hint);
            broadcastState({ immediate: true });
        }
        window.__rvPictureBank?.render();
        this.syncWorkspace();
    },

    removeImage(idx) {
        Game.images.splice(idx, 1);
        if (Game.currentIndex >= Game.images.length) {
            Game.currentIndex = Math.max(0, Game.images.length - 1);
        }
        Game.loadLevel();
        this.renderImageManagerList();
        this.syncWorkspace();
    },

    clearActiveImages() {
        Game.images = [];
        Game.currentIndex = 0;
        Game.showEmptyState();
        Game.updateMgrCount();
        this.renderImageManagerList();
        this.syncWorkspace();
        UI.showToast('Cleared all pictures', 'info');
    }
};

function initRevealPictureBank() {
    const slot = document.getElementById('rv-picture-bank-slot');
    if (!slot || window.__rvPictureBank || !window.KlassKitPictureBank) return;
    window.__rvPictureBank = window.KlassKitPictureBank.mount(slot, {
        toolId: 'reveal-picture',
        title: 'Picture Bank',
        hint: 'Click a picture to preview it on stage',
        columns: 4,
        enableGlobalPaste: false,
        getSetId: () => _rvSetsLib ? (_rvSetsLib.getActiveId() || null) : null,
        getPool: () => Game.images.map((item, idx) => ({
            id: `rv_${idx}`,
            src: item.src,
            name: item.label || `Picture ${idx + 1}`
        })),
        setPool: (next) => {
            const prevMap = new Map();
            Game.images.forEach((img) => {
                if (img?.src && !prevMap.has(img.src)) prevMap.set(img.src, img);
            });
            const wasEmpty = Game.images.length === 0;
            Game.images = next.map((entry) => {
                const existing = prevMap.get(entry.src);
                if (existing) return existing;
                const cleanName = (entry.name && entry.name !== 'Library Image')
                    ? entry.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim()
                    : '';
                return { src: entry.src, label: cleanName, hint: '' };
            });
            if (Game.images.length === 0) {
                Game.currentIndex = 0;
                Game.showEmptyState();
                Game.updateMgrCount();
            } else {
                if (wasEmpty || Game.currentIndex >= Game.images.length) Game.currentIndex = 0;
                Game.loadLevel();
            }
            app.syncWorkspace();
        },
        onAssign: (_src, _item, idx) => {
            if (!Game.images[idx]) return;
            Game.currentIndex = idx;
            Game.loadLevel();
            app.syncWorkspace();
            UI.showToast(`Loaded picture #${idx + 1}`, 'info');
        },
        onRemoveSrc: () => {
            if (Game.images.length === 0) {
                Game.currentIndex = 0;
                Game.showEmptyState();
                Game.updateMgrCount();
            } else {
                if (Game.currentIndex >= Game.images.length) Game.currentIndex = Game.images.length - 1;
                Game.loadLevel();
            }
            app.syncWorkspace();
        },
        onClearAll: () => {
            Game.images = [];
            Game.currentIndex = 0;
            Game.showEmptyState();
            Game.updateMgrCount();
            app.syncWorkspace();
        },
        onToast: (msg, type) => UI.showToast(msg, type)
    });
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initRevealPictureBank);
} else {
    initRevealPictureBank();
}

// ==================== 10. PAGE STATE PERSISTENCE ====================
const RV_UI_STATE_KEY = 'kk_reveal_picture_ui_state_v1';
const PageState = {
    load() {
        try {
            const raw = localStorage.getItem(RV_UI_STATE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (_) {
            return null;
        }
    },
    save() {
        if (IS_PLAYER_WINDOW) return;
        try {
            const guessEl = document.getElementById('toggle-guess-bar');
            const ttsEl = document.getElementById('toggle-auto-tts');
            localStorage.setItem(RV_UI_STATE_KEY, JSON.stringify({
                mode: Game.mode,
                gridSize: Game.gridSize,
                showTileNumbers: Game.showTileNumbers,
                zoomStart: Game.zoomStart,
                blurStart: Game.blurStart,
                pixelStart: Game.pixelStart,
                spotlightSize: Game.spotlightSize,
                speedLevel: AutoController.speedLevel,
                showGuessBar: Boolean(guessEl?.checked),
                autoTts: ttsEl ? Boolean(ttsEl.checked) : true,
                teamCount: Teams.count,
                activeTeam: Teams.activeIndex,
                teamScores: Teams.list.map((t) => t.score),
                currentIndex: Game.currentIndex,
                revealedIndices: Array.isArray(Game.revealedIndices) ? Game.revealedIndices.slice() : [],
                zoomCurrent: Game.zoomCurrent,
                zoomPosition: Game.zoomPosition,
                blurLevel: Game.blurLevel,
                pixelLevel: Game.pixelLevel,
                spotlightPos: Game.spotlightPos,
                silhouetteRevealed: Game.silhouetteRevealed,
                answerRevealed: Game.answerRevealed,
                hintShown: Game.hintShown
            }));
        } catch (_) {}
    },
    applyToUI(saved) {
        if (!saved || typeof saved !== 'object') return;
        if (typeof saved.gridSize === 'number') {
            Game.gridSize = Math.max(2, Math.min(10, saved.gridSize));
            const s = document.getElementById('grid-slider');
            const v = document.getElementById('grid-val');
            if (s) s.value = Game.gridSize;
            if (v) v.textContent = `${Game.gridSize} x ${Game.gridSize}`;
        }
        if (typeof saved.showTileNumbers === 'boolean') {
            Game.showTileNumbers = saved.showTileNumbers;
            const cb = document.getElementById('toggle-tile-numbers');
            if (cb) cb.checked = saved.showTileNumbers;
        }
        if (typeof saved.zoomStart === 'number') {
            Game.zoomStart = Math.max(2, Math.min(10, saved.zoomStart));
            Game.zoomCurrent = Game.zoomStart;
            const s = document.getElementById('zoom-start-slider');
            const v = document.getElementById('zoom-start-val');
            if (s) s.value = Game.zoomStart;
            if (v) v.textContent = `${Game.zoomStart.toFixed(1)}x`;
        }
        const lvlNames = { 1: 'Subtle', 2: 'Low', 3: 'Medium', 4: 'High', 5: 'Extreme' };
        if (typeof saved.blurStart === 'number') {
            Game.blurStart = Math.max(1, Math.min(5, saved.blurStart));
            Game.blurLevel = Game.blurStart;
            const s = document.getElementById('blur-start-slider');
            const v = document.getElementById('blur-start-val');
            if (s) s.value = Game.blurStart;
            if (v) v.textContent = lvlNames[Game.blurStart] || 'High';
        }
        const pxNames = { 1: 'Fine', 2: 'Soft', 3: 'Retro', 4: 'Chunky', 5: '8-Bit' };
        if (typeof saved.pixelStart === 'number') {
            Game.pixelStart = Math.max(1, Math.min(5, saved.pixelStart));
            Game.pixelLevel = Game.pixelStart;
            const s = document.getElementById('pixel-start-slider');
            const v = document.getElementById('pixel-start-val');
            if (s) s.value = Game.pixelStart;
            if (v) v.textContent = pxNames[Game.pixelStart] || 'Chunky';
        }
        if (typeof saved.spotlightSize === 'number') {
            Game.spotlightSize = Math.max(8, Math.min(32, saved.spotlightSize));
            const s = document.getElementById('spotlight-size-slider');
            const v = document.getElementById('spotlight-size-val');
            if (s) s.value = Game.spotlightSize;
            if (v) v.textContent = Game.spotlightSize <= 12 ? 'Small' : Game.spotlightSize >= 24 ? 'Large' : 'Medium';
        }
        const speedNames = { 1: 'Very Slow', 2: 'Slow', 3: 'Medium', 4: 'Fast', 5: 'Turbo' };
        if (typeof saved.speedLevel === 'number') {
            AutoController.speedLevel = Math.max(1, Math.min(5, saved.speedLevel));
            const s = document.getElementById('speed-slider');
            const v = document.getElementById('speed-label');
            if (s) s.value = AutoController.speedLevel;
            if (v) v.textContent = speedNames[AutoController.speedLevel] || 'Medium';
        }
        if (typeof saved.showGuessBar === 'boolean') {
            const cb = document.getElementById('toggle-guess-bar');
            const bar = document.getElementById('teacher-guess-bar');
            if (cb) cb.checked = saved.showGuessBar;
            if (bar) {
                bar.classList.toggle('hidden', !saved.showGuessBar);
                bar.classList.toggle('flex', saved.showGuessBar);
            }
        }
        if (typeof saved.autoTts === 'boolean') {
            const cb = document.getElementById('toggle-auto-tts');
            if (cb) cb.checked = saved.autoTts;
        }
        if (typeof saved.teamCount === 'number') {
            Teams.count = Math.max(0, Math.min(4, saved.teamCount));
            const sel = document.getElementById('team-count-select');
            if (sel) sel.value = String(Teams.count);
        }
        if (Array.isArray(saved.teamScores)) {
            saved.teamScores.forEach((sc, i) => {
                if (Teams.list[i] && typeof sc === 'number') Teams.list[i].score = Math.max(0, sc);
            });
        }
        if (typeof saved.activeTeam === 'number') {
            Teams.activeIndex = Math.max(0, Math.min(3, saved.activeTeam));
        }
        Teams.render();
    },
    async applyProgress(saved) {
        if (!saved || typeof saved !== 'object' || Game.images.length === 0) return;
        let indexChanged = false;
        if (typeof saved.currentIndex === 'number' && Number.isFinite(saved.currentIndex)) {
            const clamped = Math.max(0, Math.min(Game.images.length - 1, Math.floor(saved.currentIndex)));
            if (clamped !== Game.currentIndex) {
                Game.currentIndex = clamped;
                indexChanged = true;
            }
        }
        const totalTiles = Game.gridSize * Game.gridSize;
        if (Array.isArray(saved.revealedIndices)) {
            Game.revealedIndices = saved.revealedIndices.filter((i) => Number.isInteger(i) && i >= 0 && i < totalTiles);
        }
        if (typeof saved.zoomCurrent === 'number' && Number.isFinite(saved.zoomCurrent)) {
            Game.zoomCurrent = Math.max(1, Math.min(10, saved.zoomCurrent));
        }
        if (saved.zoomPosition && typeof saved.zoomPosition.x === 'number' && typeof saved.zoomPosition.y === 'number') {
            Game.zoomPosition = {
                x: Math.max(0, Math.min(100, saved.zoomPosition.x)),
                y: Math.max(0, Math.min(100, saved.zoomPosition.y))
            };
        }
        if (typeof saved.blurLevel === 'number' && Number.isFinite(saved.blurLevel)) {
            Game.blurLevel = Math.max(0, Math.min(5, saved.blurLevel));
        }
        if (typeof saved.pixelLevel === 'number' && Number.isFinite(saved.pixelLevel)) {
            Game.pixelLevel = Math.max(0, Math.min(5, saved.pixelLevel));
        }
        if (saved.spotlightPos && typeof saved.spotlightPos.x === 'number' && typeof saved.spotlightPos.y === 'number') {
            Game.spotlightPos = {
                x: Math.max(5, Math.min(95, saved.spotlightPos.x)),
                y: Math.max(5, Math.min(95, saved.spotlightPos.y))
            };
        }
        if (typeof saved.silhouetteRevealed === 'boolean') Game.silhouetteRevealed = saved.silhouetteRevealed;
        if (typeof saved.answerRevealed === 'boolean') Game.answerRevealed = saved.answerRevealed;
        if (typeof saved.hintShown === 'boolean') Game.hintShown = saved.hintShown;

        if (indexChanged) {
            await Game.loadLevel({ preserveProgress: true });
        } else {
            Game.updateNav();
            Game.applyModeVisuals();
            const item = Game.images[Game.currentIndex];
            Game.renderBanners(item?.label, item?.hint);
            broadcastFullState();
        }
    }
};

// ==================== 11. UI HELPERS ====================
const UI = {
    openSetup(tab = 'settings') {
        const modal = document.getElementById('setup-modal');
        if (!modal) return;
        this.switchSetupTab(tab);
        modal.classList.add('is-open');
        if (window.lucide) lucide.createIcons({ root: modal });
    },

    closeSetup() {
        document.getElementById('setup-modal')?.classList.remove('is-open');
        setTimeout(() => {
            if (Game.mode === 'pixel') Game.renderPixelCanvas();
        }, 100);
    },

    switchSetupTab(tab) {
        document.querySelectorAll('.setup-tab-btn').forEach((btn) => {
            btn.classList.toggle('is-active', btn.dataset.setupTab === tab);
        });
        document.getElementById('tab-settings')?.classList.toggle('hidden', tab !== 'settings');
        document.getElementById('tab-images')?.classList.toggle('hidden', tab !== 'images');
    },

    toggleTheme() {
        const isDark = document.documentElement.classList.toggle('dark');
        localStorage.setItem('theme_reveal-picture', isDark ? 'dark' : 'light');
        if (window.lucide) lucide.createIcons();
    },

    toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    },

    showToast(msg, type = 'info') {
        const container = document.getElementById('toast-container');
        if (!container) return;
        const colors = {
            success: 'bg-green text-on-green',
            error: 'bg-pink text-on-pink',
            info: 'bg-card text-ink'
        };
        const el = document.createElement('div');
        el.className = `px-4 py-2 rounded-xl border-2 border-line shadow-hard-sm font-heading font-bold text-xs sm:text-sm ${colors[type] || colors.info}`;
        el.textContent = msg;
        container.appendChild(el);
        setTimeout(() => {
            el.style.opacity = '0';
            el.style.transition = 'opacity 0.25s ease';
            setTimeout(() => el.remove(), 260);
        }, 2400);
    }
};

// ==================== 11. INITIALIZATION & EVENTS ====================
function bindEvents() {
    // Grid slider
    const gridSlider = document.getElementById('grid-slider');
    gridSlider?.addEventListener('input', (e) => {
        Game.gridSize = Number(e.target.value) || 4;
        const val = document.getElementById('grid-val');
        if (val) val.textContent = `${Game.gridSize} x ${Game.gridSize}`;
        Game.revealedIndices = [];
        Game.applyModeVisuals();
        PageState.save();
        broadcastState();
    });

    // Tile numbers toggle
    document.getElementById('toggle-tile-numbers')?.addEventListener('change', (e) => {
        Game.showTileNumbers = e.target.checked;
        Game.applyModeVisuals();
        PageState.save();
        broadcastState();
    });

    // Zoom start slider
    document.getElementById('zoom-start-slider')?.addEventListener('input', (e) => {
        Game.zoomStart = Number(e.target.value) || 4;
        Game.zoomCurrent = Game.zoomStart;
        const lbl = document.getElementById('zoom-start-val');
        if (lbl) lbl.textContent = `${Game.zoomStart.toFixed(1)}x`;
        Game.applyModeVisuals();
        PageState.save();
        broadcastState();
    });

    // Blur start slider
    const lvlNames = { 1: 'Subtle', 2: 'Low', 3: 'Medium', 4: 'High', 5: 'Extreme' };
    document.getElementById('blur-start-slider')?.addEventListener('input', (e) => {
        Game.blurStart = Number(e.target.value) || 4;
        Game.blurLevel = Game.blurStart;
        const lbl = document.getElementById('blur-start-val');
        if (lbl) lbl.textContent = lvlNames[Game.blurStart] || 'High';
        Game.applyModeVisuals();
        PageState.save();
        broadcastState();
    });

    // Pixel start slider
    const pxNames = { 1: 'Fine', 2: 'Soft', 3: 'Retro', 4: 'Chunky', 5: '8-Bit' };
    document.getElementById('pixel-start-slider')?.addEventListener('input', (e) => {
        Game.pixelStart = Number(e.target.value) || 4;
        Game.pixelLevel = Game.pixelStart;
        const lbl = document.getElementById('pixel-start-val');
        if (lbl) lbl.textContent = pxNames[Game.pixelStart] || 'Chunky';
        Game.applyModeVisuals();
        PageState.save();
        broadcastState();
    });

    // Spotlight size slider
    document.getElementById('spotlight-size-slider')?.addEventListener('input', (e) => {
        Game.spotlightSize = Number(e.target.value) || 16;
        const lbl = document.getElementById('spotlight-size-val');
        if (lbl) lbl.textContent = Game.spotlightSize <= 12 ? 'Small' : Game.spotlightSize >= 24 ? 'Large' : 'Medium';
        Game.applyModeVisuals();
        PageState.save();
        broadcastState();
    });

    // Auto speed slider
    const speedNames = { 1: 'Very Slow', 2: 'Slow', 3: 'Medium', 4: 'Fast', 5: 'Turbo' };
    document.getElementById('speed-slider')?.addEventListener('input', (e) => {
        AutoController.speedLevel = Number(e.target.value) || 3;
        const lbl = document.getElementById('speed-label');
        if (lbl) lbl.textContent = speedNames[AutoController.speedLevel] || 'Medium';
        PageState.save();
        if (AutoController.active) {
            AutoController.stop();
            AutoController.start();
        }
    });

    // Team count & guess bar & auto-tts & mute
    document.getElementById('team-count-select')?.addEventListener('change', (e) => Teams.setCount(e.target.value));
    document.getElementById('toggle-guess-bar')?.addEventListener('change', (e) => {
        const bar = document.getElementById('teacher-guess-bar');
        if (bar) {
            bar.classList.toggle('hidden', !e.target.checked);
            bar.classList.toggle('flex', e.target.checked);
        }
        PageState.save();
    });
    document.getElementById('toggle-auto-tts')?.addEventListener('change', () => PageState.save());
    document.getElementById('sound-toggle')?.addEventListener('click', () => AudioFX.toggleMute());

    // File input
    document.getElementById('file-input')?.addEventListener('change', (e) => {
        if (e.target.files?.length) app.handleFiles(e.target.files);
        e.target.value = '';
    });

    // Drag & drop + Paste
    if (!IS_PLAYER_WINDOW) {
        let dragCounter = 0;
        window.addEventListener('dragenter', (e) => {
            e.preventDefault();
            dragCounter++;
            document.body.classList.add('dragging');
        });
        window.addEventListener('dragleave', () => {
            dragCounter = Math.max(0, dragCounter - 1);
            if (!dragCounter) document.body.classList.remove('dragging');
        });
        window.addEventListener('dragover', (e) => e.preventDefault());
        window.addEventListener('drop', (e) => {
            e.preventDefault();
            dragCounter = 0;
            document.body.classList.remove('dragging');
            if (e.dataTransfer?.files?.length) app.handleFiles(e.dataTransfer.files);
        });
        window.addEventListener('paste', (e) => {
            const files = e.clipboardData?.files;
            if (files?.length) app.handleFiles(files);
        });
    }

    // Stage pointer interaction for Spotlight & Zoom focal point
    const stage = document.getElementById('picture-stage');
    if (stage && !IS_PLAYER_WINDOW) {
        const updatePointer = (clientX, clientY) => {
            const rect = stage.getBoundingClientRect();
            const x = Math.max(5, Math.min(95, ((clientX - rect.left) / rect.width) * 100));
            const y = Math.max(5, Math.min(95, ((clientY - rect.top) / rect.height) * 100));
            if (Game.mode === 'spotlight') {
                Game.spotlightPos = { x, y };
                Game.applyModeVisuals();
                broadcastState();
            }
        };
        stage.addEventListener('pointermove', (e) => {
            if (Game.mode === 'spotlight' && !AutoController.active) {
                updatePointer(e.clientX, e.clientY);
            }
        });
        stage.addEventListener('click', (e) => {
            if (Game.mode === 'zoom' && !Game.answerRevealed) {
                const rect = stage.getBoundingClientRect();
                Game.zoomPosition = {
                    x: Math.round(((e.clientX - rect.left) / rect.width) * 100),
                    y: Math.round(((e.clientY - rect.top) / rect.height) * 100)
                };
                Game.applyModeVisuals();
                PageState.save();
                broadcastState({ immediate: true });
            }
        });
    }

    if (!IS_PLAYER_WINDOW) {
        const flushProgress = () => {
            PageState.save();
            _rvSetsLib?.flush();
        };
        window.addEventListener('beforeunload', flushProgress);
        window.addEventListener('pagehide', flushProgress);
    }

    // Fullscreen change listener
    document.addEventListener('fullscreenchange', () => {
        const isFs = Boolean(document.fullscreenElement);
        document.body.classList.toggle('is-fullscreen', isFs);
        const icon = document.getElementById('fullscreen-icon');
        if (icon) {
            icon.setAttribute('data-lucide', isFs ? 'minimize-2' : 'maximize-2');
            if (window.lucide) lucide.createIcons();
        }
        setTimeout(() => {
            if (Game.mode === 'pixel') Game.renderPixelCanvas();
        }, 100);
    });

    window.addEventListener('resize', () => {
        if (Game.mode === 'pixel') Game.renderPixelCanvas();
    });

    // Keyboard shortcuts
    if (!IS_PLAYER_WINDOW) {
        document.addEventListener('keydown', (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
            if (e.code === 'Space') { e.preventDefault(); AutoController.toggle(); }
            else if (e.key === 'Enter' || e.key.toLowerCase() === 'v') { e.preventDefault(); Game.revealAll(); }
            else if (e.key === 'ArrowRight') { e.preventDefault(); Game.nextLevel(); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); Game.prevLevel(); }
            else if (e.key.toLowerCase() === 'r') {
                e.preventDefault();
                if (Game.mode === 'tiles') Game.revealRandomTile();
                else Game.resetEffect();
            }
            else if (e.key === 'Escape') { UI.closeSetup(); app.closeImageManager(); }
            else if (e.key.toLowerCase() === 's') { e.preventDefault(); UI.openSetup(); }
            else if (e.key.toLowerCase() === 'f') { e.preventDefault(); UI.toggleFullscreen(); }
            else if (Game.mode === 'tiles' && /^[1-9]$/.test(e.key)) {
                const idx = Number(e.key) - 1;
                if (idx < Game.gridSize * Game.gridSize) Game.revealTile(idx);
            }
        });
    }

    // Setup modal backdrop click
    document.getElementById('setup-modal')?.addEventListener('click', (e) => {
        if (e.target.id === 'setup-modal') UI.closeSetup();
    });

    // Open Student View button
    document.getElementById('btn-open-player')?.addEventListener('click', () => {
        if (window.KlassKitStudentView) {
            window.KlassKitStudentView.broadcast({
                appId: 'reveal-picture-game',
                appTitle: 'Reveal Picture',
                url: location.href
            });
            setTimeout(() => broadcastFullState(), 400);
            return;
        }
        const url = new URL(location.href);
        url.searchParams.set('player', '1');
        window.open(url.toString(), 'reveal-picture-player', 'width=1280,height=800');
        setTimeout(() => broadcastFullState(), 400);
    });
}

window.addEventListener('DOMContentLoaded', async () => {
    if (window.lucide) lucide.createIcons();
    AudioFX.updateUI();
    const savedUi = IS_PLAYER_WINDOW ? null : PageState.load();
    if (savedUi) PageState.applyToUI(savedUi);
    else Teams.render();
    bindEvents();

    if (IS_PLAYER_WINDOW) {
        document.body.classList.add('is-player-view');
        const roundPill = document.createElement('div');
        roundPill.id = 'student-round-display';
        roundPill.className = 'fixed top-3 right-3 z-50 px-3 py-1 rounded-xl bg-card/90 border-2 border-line font-mono text-xs font-bold text-ink shadow-hard-sm';
        roundPill.textContent = '0 / 0';
        document.body.appendChild(roundPill);
        if (bc) {
            bc.postMessage({ type: 'player-ready' });
            window._playerRetryInterval = setInterval(() => bc.postMessage({ type: 'player-ready' }), 600);
        }
        return;
    }

    if (typeof requireAuth === 'function') {
        await requireAuth().catch(() => {});
    }

    await DB.init().catch(() => {});

    if (bc) {
        bc.onmessage = ({ data }) => {
            if (data?.type === 'player-ready') broadcastFullState();
        };
    }

    _rvSetsLib = createRevealSetsLibrary();
    let hadSavedWorkspace = false;
    if (_rvSetsLib) {
        const boot = _rvSetsLib.initLocal();
        if (boot && boot.workspace) {
            hadSavedWorkspace = true;
            await applyRvWorkspace(boot.workspace, { source: 'local' });
        } else if (boot && boot.activeSet) {
            hadSavedWorkspace = true;
            await applyRvWorkspace(boot.activeSet, { source: 'local' });
        }
        await _rvSetsLib.runLegacyImport?.();
        await _rvSetsLib.syncFromCloud?.();
    }

    if (savedUi && !_rvCloudOrLegacyAdopted && Game.images.length > 0) {
        await PageState.applyProgress(savedUi);
    }

    // Only load Animals starter pack on true first boot (never overwrite a saved or new blank workspace)
    if (!hadSavedWorkspace && !_rvHasAppliedWorkspace && !Game.images.length && !_rvPendingHydration) {
        await StarterPacks.load('animals', true);
        if (savedUi) await PageState.applyProgress(savedUi);
    }

    // URL ?mode= override (from legacy pages/tiles.html, zoom.html, blur.html redirects)
    const urlMode = new URLSearchParams(location.search).get('mode');
    const targetMode = urlMode || savedUi?.mode || 'tiles';
    const preserveOnBoot = !urlMode || urlMode === savedUi?.mode;
    Game.setMode(targetMode, { preserveProgress: preserveOnBoot });

    if (urlMode) {
        Game.playCurrentMode();
    } else {
        Game.showModeSelection();
    }

    if (window.lucide) lucide.createIcons();
});
