/**
 * INDEXED DB MANAGER
 * Handles LocalImages store for offline images & non-destructive legacy migration
 * from MysteryBoxDB (v1) and KlassKitRevealDB Presets (v2 -> v3)
 */
const DB = {
    dbName: 'KlassKitRevealDB',
    dbVersion: 3, // Bumped 2 -> 3 to add LocalImages store
    dataBase: null,
    imgStore: 'LocalImages',

    init() {
        if (this.dataBase) return Promise.resolve(this.dataBase);
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.dbVersion);

            request.onupgradeneeded = (event) => {
                const dataBase = event.target.result;
                if (!dataBase.objectStoreNames.contains('Presets')) {
                    const store = dataBase.createObjectStore('Presets', { keyPath: 'id' });
                    store.createIndex('lastAccessed', 'lastAccessed', { unique: false });
                }
                if (!dataBase.objectStoreNames.contains('LocalImages')) {
                    dataBase.createObjectStore('LocalImages', { keyPath: 'id' });
                }
            };

            request.onsuccess = (event) => {
                this.dataBase = event.target.result;
                resolve(this.dataBase);
            };

            request.onerror = (event) => {
                console.error("IDB Error:", event.target.error);
                reject(event.target.error);
            };
        });
    },

    async getAllPresets() {
        if (!this.dataBase) await this.init();
        if (!this.dataBase || !this.dataBase.objectStoreNames.contains('Presets')) return [];
        return new Promise((resolve) => {
            try {
                const transaction = this.dataBase.transaction(['Presets'], 'readonly');
                const store = transaction.objectStore('Presets');
                const request = store.getAll();
                request.onsuccess = () => resolve(request.result || []);
                request.onerror = () => resolve([]);
            } catch (e) {
                resolve([]);
            }
        });
    },

    putLocalImage(id, dataUrl) {
        this.init().then((db) => {
            if (!db || !db.objectStoreNames.contains('LocalImages')) return;
            try {
                const tx = db.transaction(['LocalImages'], 'readwrite');
                tx.objectStore('LocalImages').put({ id, dataUrl, updatedAt: Date.now() });
            } catch (e) {}
        }).catch(() => {});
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
        } catch (e) {
            return '';
        }
    },

    // Legacy Migration Helper (read-only)
    migrateLegacyDB() {
        return new Promise((resolve) => {
            let request;
            try {
                request = indexedDB.open('MysteryBoxDB', 1);
            } catch (e) {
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

                const transaction = legacyDb.transaction(['images'], 'readonly');
                const store = transaction.objectStore('images');
                const getAllRequest = store.getAll();

                getAllRequest.onsuccess = () => {
                    const results = getAllRequest.result;
                    legacyDb.close();
                    if (results && results.length > 0) {
                        resolve(results.map(item => item.data));
                    } else {
                        resolve(null);
                    }
                };

                getAllRequest.onerror = () => {
                    legacyDb.close();
                    resolve(null);
                };
            };

            request.onerror = () => resolve(null);

            request.onupgradeneeded = (event) => {
                event.target.transaction.abort();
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

function externalizeRvImg(val) {
    if (typeof val !== 'string' || !val) return '';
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

async function hydrateRvImg(val) {
    if (typeof val !== 'string' || !val) return '';
    if (val.startsWith('data:')) {
        externalizeRvImg(val);
        return val;
    }
    if (!val.startsWith(RV_IDB_PREFIX)) return val;
    const cached = _rvRefToData.get(val);
    if (cached) return cached;
    const fromDb = await DB.getLocalImage(val);
    if (fromDb) {
        _rvRefToData.set(val, fromDb);
        _rvDataToRef.set(fromDb, val);
    }
    return fromDb || '';
}

function externalizeRvImages(list) {
    if (!Array.isArray(list)) return [];
    return list.map(externalizeRvImg).filter(Boolean);
}

async function hydrateRvImages(list) {
    if (!Array.isArray(list)) return [];
    const out = await Promise.all(list.map(hydrateRvImg));
    return out.filter(Boolean);
}

function collectRvMediaUrls(imagesList) {
    const urls = [];
    (Array.isArray(imagesList) ? imagesList : []).forEach((u) => {
        if (typeof u === 'string' && u.includes('klasskit-media')) {
            urls.push(u);
        }
    });
    return urls;
}

function getAllReferencedRvMediaUrls(excludeSetId) {
    const refs = new Set();
    if (_rvSetsLib) {
        _rvSetsLib.getSets().forEach((s) => {
            if (!s || (excludeSetId != null && s.id === excludeSetId)) return;
            collectRvMediaUrls(s.images).forEach((u) => refs.add(u));
        });
    }
    collectRvMediaUrls(Game.images).forEach((u) => refs.add(u));
    return refs;
}

function cleanupOrphanedRvMedia(candidateUrls, excludeSetId) {
    if (!Array.isArray(candidateUrls) || candidateUrls.length === 0 || typeof deleteMediaFromUrl !== 'function') return;
    const stillReferenced = getAllReferencedRvMediaUrls(excludeSetId);
    Array.from(new Set(candidateUrls)).forEach((url) => {
        if (url && url.includes('klasskit-media') && !stillReferenced.has(url)) {
            deleteMediaFromUrl(url).catch((e) => console.warn('Cloud delete failed:', e));
        }
    });
}

// ==================== BROADCAST CHANNEL (Student View) ====================
const BROADCAST_CHANNEL = 'reveal-picture-sync';
const IS_PLAYER_WINDOW = new URLSearchParams(location.search).has('player');
const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(BROADCAST_CHANNEL) : null;

let _broadcastThrottle = null;
let _lastBroadcastTime = 0;
let _lastBroadcastImageIndex = -1; // Track which index's src we last sent

function broadcastState(options = {}) {
    if (!bc || IS_PLAYER_WINDOW) return;
    const now = performance.now();
    const minInterval = options.immediate ? 0 : 16;
    if (_broadcastThrottle) clearTimeout(_broadcastThrottle);
    const doBroadcast = () => { _lastBroadcastTime = performance.now(); _performBroadcast(); };
    const elapsed = now - _lastBroadcastTime;
    if (elapsed >= minInterval) { doBroadcast(); }
    else { _broadcastThrottle = setTimeout(doBroadcast, minInterval - elapsed); }
}

function getGameMode() {
    if (document.getElementById('zoom-container')) return 'zoom';
    if (document.getElementById('blur-container')) return 'blur';
    const pathname = window.location.pathname;
    if (pathname.includes('zoom')) return 'zoom';
    if (pathname.includes('blur')) return 'blur';
    return 'tiles';
}

function _performBroadcast() {
    // Read the already-resolved src from the DOM (set by loadLevel via resolveMediaUrl)
    // This is either a signed URL (cloud) or a DataURL (local) — both are usable by the student.
    const imgEl = document.getElementById('target-image');
    const resolvedSrc = (imgEl && imgEl.src && imgEl.src !== window.location.href) ? imgEl.src : null;

    // Only send imageSrc when the index changed (avoids resending large DataURLs on every tick)
    const indexChanged = Game.currentIndex !== _lastBroadcastImageIndex;
    if (indexChanged) _lastBroadcastImageIndex = Game.currentIndex;

    const mode = getGameMode();

    const payload = {
        type: 'state-update',
        mode,
        currentIndex: Game.currentIndex,
        totalImages: Game.images.length,
        imageSrc: (indexChanged && resolvedSrc) ? resolvedSrc : undefined,
        gridSize: Game.gridSize,
        revealedIndices: Game.revealedIndices,
        tilesRemaining: Game.tilesRemaining,
    };

    if (mode === 'zoom' && typeof ZoomGame !== 'undefined') {
        payload.zoomCurrentZoom = ZoomGame.currentZoom;
        payload.zoomPosition = ZoomGame.zoomPosition;
        payload.zoomRevealed = ZoomGame.revealed;
    } else if (mode === 'blur' && typeof BlurGame !== 'undefined') {
        payload.blurCurrentLevel = BlurGame.currentLevel;
        payload.blurMaxLevel = BlurGame.maxLevel;
        payload.blurRevealed = BlurGame.revealed;
    }

    bc.postMessage(payload);
}

function broadcastFullState() {
    _lastBroadcastImageIndex = -1; // Force image resend on next broadcast
    broadcastState({ immediate: true });
}

// ==================== STUDENT RECEIVER ====================
if (bc && IS_PLAYER_WINDOW) {
    bc.onmessage = async ({ data }) => {
        if (data.type !== 'state-update') return;

        // Stop retry pings and remove loading overlay
        if (window._playerRetryInterval) {
            clearInterval(window._playerRetryInterval);
            window._playerRetryInterval = null;
        }
        window._playerLoadingEl?.remove();
        window._playerLoadingEl = null;

        const img = document.getElementById('target-image');
        const emptyState = document.getElementById('empty-state');
        const roundDisplay = document.getElementById('student-round-display');

        if (!data.totalImages) {
            window._studentLastImageSrc = null;
            if (img) {
                img.removeAttribute('src');
                img.style.filter = '';
                img.style.transform = '';
            }
            if (emptyState) emptyState.style.display = 'flex';
            const tileGrid = document.getElementById('tile-grid');
            if (tileGrid) tileGrid.innerHTML = '';
            if (roundDisplay) roundDisplay.textContent = '0 / 0';
            return;
        }

        // Update image if new src provided
        if (img && data.imageSrc) {
            if (img.src !== data.imageSrc) img.src = data.imageSrc;
            window._studentLastImageSrc = data.imageSrc;
            // Hide the empty-state overlay (normally hidden by Game.start() which student never calls)
            if (emptyState) emptyState.style.display = 'none';
        } else if (img && !data.imageSrc && window._studentLastImageSrc && img.src !== window._studentLastImageSrc) {
            img.src = window._studentLastImageSrc;
            if (emptyState) emptyState.style.display = 'none';
        }

        // Update round counter (student toolbar uses id="student-round-display")
        if (roundDisplay) roundDisplay.textContent = `${data.currentIndex + 1} / ${data.totalImages}`;

        if (data.mode === 'tiles') {
            // Sync tiles
            Game.gridSize = data.gridSize;
            Game.revealedIndices = data.revealedIndices || [];
            Game.tilesRemaining = data.tilesRemaining;
            if (img?.src && img.src !== window.location.href) Game.buildGrid();

        } else if (data.mode === 'zoom' && typeof ZoomGame !== 'undefined') {
            ZoomGame.currentZoom = data.zoomCurrentZoom ?? ZoomGame.zoomStart;
            ZoomGame.zoomPosition = data.zoomPosition || { x: 50, y: 50 };
            ZoomGame.revealed = Boolean(data.zoomRevealed);
            if (img) {
                img.style.transition = ZoomGame.revealed ? 'transform 0.25s ease-out' : 'none';
                img.style.transformOrigin = `${ZoomGame.zoomPosition.x}% ${ZoomGame.zoomPosition.y}%`;
                img.style.transform = `scale(${ZoomGame.currentZoom})`;
            }

        } else if (data.mode === 'blur' && typeof BlurGame !== 'undefined') {
            BlurGame.currentLevel = data.blurCurrentLevel ?? BlurGame.maxLevel;
            BlurGame.maxLevel = data.blurMaxLevel ?? BlurGame.maxLevel;
            BlurGame.revealed = Boolean(data.blurRevealed);
            if (img) {
                const blurPx = (BlurGame.currentLevel / 5) * 45;
                img.style.filter = blurPx > 0 ? `blur(${blurPx}px)` : 'none';
                img.style.transform = blurPx > 0 ? 'scale(1.08)' : 'scale(1)';
            }
        }
    };
}

/**
 * APP STATE & PRESET MANAGER (KlassKitSets)
 */
const RV_SETS_LS_KEY = 'kk_reveal_picture_sets_v1';

function normalizeRvWorkspace(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const imgs = Array.isArray(src.images) ? src.images : (Array.isArray(raw) ? raw : []);
    return {
        images: externalizeRvImages(imgs),
        currentIndex: Math.max(0, Number(src.currentIndex) || 0),
        gridSize: Math.max(2, Number(src.gridSize) || 4),
        revealedIndices: Array.isArray(src.revealedIndices) ? src.revealedIndices.slice() : []
    };
}

function applyRevealBoardState(hydratedImages, norm) {
    _rvIsHydrating = true;
    try {
        Game.gridSize = norm.gridSize || 4;
        const gridSlider = document.getElementById('grid-slider');
        const gridVal = document.getElementById('grid-val');
        if (gridSlider) gridSlider.value = Game.gridSize;
        if (gridVal) gridVal.textContent = `${Game.gridSize} x ${Game.gridSize}`;

        Game.images = Array.isArray(hydratedImages) ? hydratedImages.filter(Boolean) : [];
        Game.currentIndex = Math.max(0, norm.currentIndex || 0);
        Game.revealedIndices = Array.isArray(norm.revealedIndices) ? norm.revealedIndices : [];

        if (Game.images.length > 0) {
            if (Game.currentIndex >= Game.images.length) Game.currentIndex = 0;
            const emptyState = document.getElementById('empty-state');
            if (emptyState) emptyState.style.display = 'none';
            Game.loadLevel();
        } else {
            const emptyState = document.getElementById('empty-state');
            const targetImage = document.getElementById('target-image');
            const tileGrid = document.getElementById('tile-grid');
            const roundDisplay = document.getElementById('round-display');
            const nextBtn = document.getElementById('next-round-btn');
            const prevBtn = document.getElementById('prev-round-btn');

            if (emptyState) emptyState.style.display = 'flex';
            if (targetImage) {
                targetImage.removeAttribute('src');
                targetImage.style.filter = '';
                targetImage.style.transform = '';
            }
            if (tileGrid) tileGrid.innerHTML = '';
            if (roundDisplay) roundDisplay.textContent = "0 / 0";
            if (nextBtn) nextBtn.disabled = true;
            if (prevBtn) prevBtn.disabled = true;
            UI.updateCount(0);
            broadcastFullState();
        }

        const mgrModal = document.getElementById('image-manager-modal');
        if (mgrModal && !mgrModal.classList.contains('hidden')) {
            app.renderImageManagerList();
        }
    } finally {
        _rvIsHydrating = false;
    }
}

function applyRvWorkspace(wsData, ctx) {
    const norm = normalizeRvWorkspace(wsData);
    const mySeq = ++_rvHydrateSeq;
    const activeId = _rvSetsLib ? (_rvSetsLib.getActiveId() || 'workspace') : 'workspace';
    app.activePresetId = activeId;
    if (_rvSetsLib?.getActiveId()) localStorage.setItem('mb_active_preset_id', _rvSetsLib.getActiveId());
    else localStorage.removeItem('mb_active_preset_id');

    const syncImgs = norm.images.map((u) => (u.startsWith(RV_IDB_PREFIX) ? (_rvRefToData.get(u) || '') : u)).filter(Boolean);
    applyRevealBoardState(syncImgs, norm);

    const hasIdb = norm.images.some((u) => u.startsWith(RV_IDB_PREFIX));
    if (hasIdb) {
        hydrateRvImages(norm.images).then((hydrated) => {
            if (mySeq !== _rvHydrateSeq) return;
            applyRevealBoardState(hydrated, norm);
        });
    }
}

function createRevealSetsLibrary() {
    if (!window.KlassKitSets || IS_PLAYER_WINDOW) return null;
    const mode = getGameMode();
    const accentColor = mode === 'blur' ? 'green' : mode === 'zoom' ? 'orange' : 'pink';
    return window.KlassKitSets.create({
        id: 'reveal-picture',
        appId: 'reveal-picture',
        title: 'Picture Sets',
        accentColor,
        unitLabel: 'image',
        unitLabelPlural: 'images',
        untitledLabel: 'Untitled Set',
        unsavedSessionLabel: 'Unsaved Pictures',
        mountBar: '#sets-library-slot',
        enableCtrlS: true,
        storageKey: 'kk_reveal_picture_workspace_v1',
        libraryKey: RV_SETS_LS_KEY,
        metaKey: 'kk_reveal_picture_meta_v1',
        cloudToolKey: 'reveal_picture',
        useToolSetsTable: true,
        prepareCloudSet: (s) => ({
            ...s,
            ...normalizeRvWorkspace(s)
        }),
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
        applyWorkspace: (wsData, ctx) => applyRvWorkspace(wsData, ctx),
        createBlankWorkspace: () => {
            applyRvWorkspace({
                images: [],
                currentIndex: 0,
                gridSize: 4,
                revealedIndices: []
            }, { source: 'blank' });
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
            return count === 1 ? '1 image' : `${count} images`;
        },
        exportSetPayload: (rawOrWs, title) => {
            const norm = normalizeRvWorkspace(rawOrWs);
            const exportImages = norm.images.map((u) => (u.startsWith(RV_IDB_PREFIX) && _rvRefToData.has(u) ? _rvRefToData.get(u) : u));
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
                UI.showToast('Invalid JSON backup file', 'error');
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
                            title: 'Migrated Offline DB',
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
            } catch (e) {}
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
                        const mergedImgs = (norm.images.length > 0 ? norm.images : []).concat(
                            (lp && Array.isArray(lp.images) ? lp.images.filter((u) => u.startsWith(RV_IDB_PREFIX) && !norm.images.includes(u)) : [])
                        );
                        return {
                            id,
                            title: String(p.title || p.name || 'Saved Game').trim() || 'Saved Game',
                            ...norm,
                            images: mergedImgs,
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
            if (raw.workspace || raw.meta || raw.deletedIds) {
                const fallbackId = raw.activeSetId || raw.activePresetId || null;
                return {
                    sets: [],
                    deletedIds,
                    meta: raw.meta || (fallbackId ? { id: fallbackId } : null),
                    workspace: raw.workspace ? normalizeRvWorkspace(raw.workspace) : null
                };
            }
            return null;
        },
        buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
            const ws = normalizeRvWorkspace(workspace);
            if (useToolSetsTable) {
                return {
                    workspace: ws,
                    meta: meta || null,
                    activeSetId: meta?.id || null,
                    deletedIds: deletedIds || {},
                    v: 2
                };
            }
            const cleanSets = (Array.isArray(sets) ? sets : []).map((s) => ({
                ...s,
                ...normalizeRvWorkspace(s)
            }));
            const legacyMetadata = cleanSets
                .map((s) => ({
                    id: s.id,
                    title: s.title || 'Untitled Set',
                    images: (s.images || []).filter((img) => typeof img === 'string' && img.startsWith('http')),
                    currentIndex: s.currentIndex || 0,
                    gridSize: s.gridSize || 4,
                    lastAccessed: s.updatedAt || Date.now()
                }))
                .filter((p) => p.images.length > 0);
            const activeHasCloud = legacyMetadata.some((p) => p.id === meta?.id);
            return {
                presets: legacyMetadata,
                activePresetId: activeHasCloud ? meta.id : (legacyMetadata[0]?.id || null),
                sets: cleanSets,
                workspace: ws,
                meta: meta || null,
                activeSetId: meta?.id || null,
                deletedIds: deletedIds || {},
                v: 2
            };
        },
        cloudAdapter: {
            deleteSet: async (id, rec) => {
                cleanupOrphanedRvMedia(collectRvMediaUrls(rec?.images), id);
            }
        }
    });
}

const app = {
    activePresetId: 'workspace',

    async init() {
        try {
            if (typeof requireAuth === 'function') {
                await requireAuth();
            }
            await DB.init();

            _rvSetsLib = createRevealSetsLibrary();
            if (_rvSetsLib) {
                _rvSetsLib.initLocal();
                await _rvSetsLib.runLegacyImport();
                _rvSetsLib.renderBar();
                if (typeof isSandbox !== 'function' || !isSandbox()) {
                    await _rvSetsLib.syncFromCloud();
                }
            }
        } catch (e) {
            console.error("App Init Error:", e);
            UI.showToast("Failed to initialize database", "error");
        }
    },

    async saveCurrentState() {
        if (!_rvIsHydrating && _rvSetsLib) {
            _rvSetsLib.markDirty({ syncBar: true });
        }
    },

openImageManager() {
    const modal = document.getElementById('image-manager-modal');
    const content = document.getElementById('image-manager-content');

    this.renderImageManagerList();

    modal.classList.remove('hidden');
    modal.classList.add('flex');

    requestAnimationFrame(() => {
        content.classList.remove('scale-95', 'opacity-0');
        content.classList.add('scale-100', 'opacity-100');
    });
},

closeImageManager() {
    const modal = document.getElementById('image-manager-modal');
    const content = document.getElementById('image-manager-content');

    content.classList.remove('scale-100', 'opacity-100');
    content.classList.add('scale-95', 'opacity-0');

    setTimeout(() => {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }, 200);
},

renderImageManagerList() {
    const list = document.getElementById('image-manager-list');
    document.getElementById('image-manager-count').textContent = `${Game.images.length} Image${Game.images.length === 1 ? '' : 's'}`;

    if (Game.images.length === 0) {
        list.innerHTML = `<div class="col-span-full h-32 flex flex-col items-center justify-center text-slate-400 font-bold font-body"><i data-lucide="image-minus" class="w-8 h-8 mb-3 opacity-50"></i>No images in this preset.</div>`;
        lucide.createIcons();
        return;
    }

    list.innerHTML = Game.images.map((imgSrc, index) => `
            <div class="relative group aspect-square rounded-xl overflow-hidden border-2 border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 shadow-sm">
                <img src="${imgSrc}" class="w-full h-full object-cover">
                <div class="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm">
                    <button onclick="app.deleteImage(${index})" class="p-3 bg-red-500 text-white rounded-xl hover:scale-110 hover:bg-red-600 transition-all shadow-hard-sm active:scale-95 active:shadow-none translate-y-2 group-hover:translate-y-0" title="Delete Image">
                        <i data-lucide="trash-2" class="w-5 h-5"></i>
                    </button>
                </div>
                <div class="absolute top-2 left-2 bg-slate-900/70 text-white text-[10px] font-bold px-2 py-1 rounded backdrop-blur-md border-[1px] border-white/20">
                    #${index + 1}
                </div>
            </div>
        `).join('');
    lucide.createIcons();
},

    async deleteImage(index) {
    if (index < 0 || index >= Game.images.length) return;

    const url = Game.images[index];
    Game.images.splice(index, 1);

    if (Game.currentIndex >= Game.images.length) {
        Game.currentIndex = Math.max(0, Game.images.length - 1);
    }

    await this.saveCurrentState();
    if (url && url.includes('klasskit-media')) {
        cleanupOrphanedRvMedia([url], null);
    }
    this.renderImageManagerList();
    applyRevealBoardState(Game.images, {
        currentIndex: Game.currentIndex,
        gridSize: Game.gridSize,
        revealedIndices: Game.revealedIndices
    });
    UI.showToast("Image removed", "success");
},

    async clearActiveImages() {
    const confirmed = await showConfirmModal("Are you sure you want to remove ALL images from this preset?", {
        title: "Remove All Images?",
        confirmText: "Remove",
        cancelText: "Keep",
        icon: "trash-2",
        iconColor: "red"
    });
    if (!confirmed) return;
    const oldUrls = collectRvMediaUrls(Game.images);
    Game.images = [];
    Game.currentIndex = 0;
    await this.saveCurrentState();
    cleanupOrphanedRvMedia(oldUrls, null);
    this.renderImageManagerList();
    applyRevealBoardState([], {
        currentIndex: 0,
        gridSize: Game.gridSize,
        revealedIndices: []
    });
    this.closeImageManager();
    UI.showToast("All images cleared", "success");
}
};

/**
 * AUDIO CONTROLLER
 */
const Audio = {
    enabled: true,
    init: async () => { await Tone.start(); },

    toggle: () => {
        Audio.enabled = !Audio.enabled;
        const btn = document.getElementById('sound-toggle');
        const icon = Audio.enabled ? 'volume-2' : 'volume-x';
        btn.innerHTML = `<i data-lucide="${icon}" class="w-4 h-4"></i>`;
        if (!Audio.enabled) btn.classList.add('text-pink');
        else btn.classList.remove('text-pink');
        lucide.createIcons();
        localStorage.setItem('mb_audio', Audio.enabled);
    },

    playPop: () => {
        if (!Audio.enabled) return;
        const notes = ["C3", "E3", "G3", "A3"];
        const note = notes[Math.floor(Math.random() * notes.length)];
        const synth = new Tone.MembraneSynth({
            pitchDecay: 0.05,
            octaves: 2,
            oscillator: { type: "sine" },
            envelope: { attack: 0.001, decay: 0.2, sustain: 0.01, release: 0.4 }
        }).toDestination();
        synth.triggerAttackRelease(note, "32n");
    },

    playWin: () => {
        if (!Audio.enabled) return;
        const synth = new Tone.PolySynth(Tone.Synth).toDestination();
        const now = Tone.now();
        synth.triggerAttackRelease(["C4", "E4", "G4"], "8n", now);
        synth.triggerAttackRelease(["E4", "G4", "C5"], "8n", now + 0.1);
        synth.triggerAttackRelease(["G4", "C5", "E5"], "4n", now + 0.2);
    }
};

/**
 * AUTO REVEAL CONTROLLER
 */
const AutoReveal = {
    intervalId: null,
    speed: 1500,
    isPlaying: false,

    init() {
        const slider = document.getElementById('speed-slider');
        const label = document.getElementById('speed-label');
        if (!slider) return; // Skip if not in tile mode

        slider.addEventListener('input', (e) => {
            AutoReveal.speed = parseInt(e.target.value);
            label.innerText = (AutoReveal.speed / 1000).toFixed(1) + 's';

            if (AutoReveal.isPlaying) {
                AutoReveal.stop();
                AutoReveal.start();
            }
        });
    },

    toggle() {
        if (this.isPlaying) this.stop();
        else this.start();
    },

    start() {
        if (Game.tilesRemaining <= 0) return;

        this.isPlaying = true;
        const btn = document.getElementById('auto-reveal-btn');

        btn.innerHTML = `<i data-lucide="pause" class="w-4 h-4 md:w-5 md:h-5 fill-current"></i> <span class="hidden md:inline">PAUSE</span>`;
        btn.classList.replace('bg-blue', 'bg-white');
        btn.classList.replace('text-white', 'text-blue');
        btn.classList.add('dark:bg-slate-800', 'border-blue');
        lucide.createIcons();

        this.intervalId = setInterval(() => {
            const tiles = Array.from(document.querySelectorAll('.tile:not(.revealed)'));
            if (tiles.length === 0) {
                this.stop();
                return;
            }
            const randomTile = tiles[Math.floor(Math.random() * tiles.length)];
            const idx = parseInt(randomTile.dataset.index, 10);
            Game.revealTile(randomTile, Number.isNaN(idx) ? undefined : idx);
        }, this.speed);
    },

    stop() {
        this.isPlaying = false;
        clearInterval(this.intervalId);

        const btn = document.getElementById('auto-reveal-btn');
        if (!btn) return;

        btn.innerHTML = `<i data-lucide="play" class="w-4 h-4 md:w-5 md:h-5 fill-current"></i> <span class="hidden md:inline">AUTO</span>`;
        btn.classList.replace('bg-white', 'bg-blue');
        btn.classList.replace('text-blue', 'text-white');
        btn.classList.remove('dark:bg-slate-800', 'border-blue');
        lucide.createIcons();
    }
};

/**
 * CORE GAME ENGINE
 */
const Game = {
    images: [], // Array of strings (DataURLs)
    currentIndex: 0,
    gridSize: 4,
    tilesRemaining: 0,
    revealedIndices: [], // Track which tiles are revealed
    _revealAllTimeout: null,

    async init() {
        // Restore Theme
        const savedTheme = localStorage.getItem('theme_reveal-picture');
        if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }

        const savedAudio = localStorage.getItem('mb_audio');
        if (savedAudio === 'false') Audio.toggle();

        // Init modules
        AutoReveal.init();

        await requireAuth();
    },

    start(fileList, restoring = false) {
        if (!fileList || fileList.length === 0) return;

        // Merge new files into existing if not restoring
        if (!restoring) {
            this.images = [...this.images, ...fileList];
        } else {
            this.images = fileList;
        }

        document.getElementById('empty-state').style.display = 'none';

        // If not restoring, jump to the first new image (or stay if just appending)
        if (!restoring && this.images.length === fileList.length) {
            this.currentIndex = 0;
            this.revealedIndices = [];
        }

        this.loadLevel();

        if (window.innerWidth < 768) UI.togglePanel(true);
    },

    async loadLevel() {
        if (!this.images || this.images.length === 0) return;

        if (this._revealAllTimeout) {
            clearTimeout(this._revealAllTimeout);
            this._revealAllTimeout = null;
        }

        // Bounds check
        if (this.currentIndex >= this.images.length) this.currentIndex = 0;
        if (this.currentIndex < 0) this.currentIndex = this.images.length - 1;

        // Update Image — resolve signed/DataURL first, then set src
        const resolvedSrc = await resolveMediaUrl(this.images[this.currentIndex]);
        document.getElementById('target-image').src = resolvedSrc;
        document.getElementById('round-display').textContent = `${this.currentIndex + 1} / ${this.images.length}`;

        // Reset State
        document.getElementById('next-round-btn').disabled = true;
        const prevBtn = document.getElementById('prev-round-btn');
        if (prevBtn) prevBtn.disabled = true;
        AutoReveal.stop();
        this.buildGrid();

        // Broadcast after image src is in the DOM so _performBroadcast picks up the resolved URL
        broadcastFullState();
    },

    buildGrid() {
        const grid = document.getElementById('tile-grid');
        if (!grid) return; // Skip if not in tile mode
        grid.innerHTML = '';
        grid.style.gridTemplateColumns = `repeat(${this.gridSize}, 1fr)`;

        const totalTiles = this.gridSize * this.gridSize;
        this.tilesRemaining = totalTiles - this.revealedIndices.length;
        UI.updateCount(this.tilesRemaining);

        for (let i = 0; i < totalTiles; i++) {
            const tile = document.createElement('div');
            const isRevealed = this.revealedIndices.includes(i);
            tile.className = 'tile' + (isRevealed ? ' revealed' : '');
            tile.dataset.index = i;
            
            const numColor = (i % 2 === 0) ? 'text-slate-200' : 'text-slate-300';
            tile.innerHTML = `<span class="text-3xl font-heading ${numColor} pointer-events-none select-none">${i + 1}</span>`;

            tile.onmousedown = () => this.revealTile(tile, i);
            // Student view: tiles are read-only (no click)
            if (IS_PLAYER_WINDOW) tile.onmousedown = null;
            grid.appendChild(tile);
        }

        if (this.tilesRemaining <= 0) this.win();
    },

    revealTile(tile, index) {
        if (tile.classList.contains('revealed')) return;
        if (Tone.context.state !== 'running') Tone.start();

        const resolvedIndex = index !== undefined ? index : parseInt(tile.dataset.index, 10);
        tile.classList.add('revealed');
        if (!Number.isNaN(resolvedIndex) && !this.revealedIndices.includes(resolvedIndex)) {
            this.revealedIndices.push(resolvedIndex);
        }
        
        this.tilesRemaining--;
        UI.updateCount(this.tilesRemaining);
        Audio.playPop();
        broadcastState();
        app.saveCurrentState();

        if (this.tilesRemaining <= 0) this.win();
    },

    revealAll() {
        if (this.tilesRemaining === 0) return;

        AutoReveal.stop();
        const tiles = document.querySelectorAll('.tile:not(.revealed)');

        tiles.forEach((t, i) => {
            setTimeout(() => {
                t.classList.add('revealed');
                if (i % 3 === 0) Audio.playPop();
            }, i * 30);
        });

        if (this._revealAllTimeout) clearTimeout(this._revealAllTimeout);
        this._revealAllTimeout = setTimeout(() => {
            this._revealAllTimeout = null;
            this.tilesRemaining = 0;
            this.revealedIndices = Array.from({length: this.gridSize * this.gridSize}, (_, i) => i);
            UI.updateCount(0);
            broadcastState({ immediate: true });
            this.win();
        }, tiles.length * 30 + 100);
    },

    win() {
        Audio.playWin();
        UI.fireConfetti();
        AutoReveal.stop();

        const btn = document.getElementById('next-round-btn');
        btn.disabled = false;
        btn.classList.add('animate-bounce');
        setTimeout(() => btn.classList.remove('animate-bounce'), 1000);

        const prevBtn = document.getElementById('prev-round-btn');
        if (prevBtn) {
            prevBtn.disabled = false;
            prevBtn.classList.add('animate-bounce');
            setTimeout(() => prevBtn.classList.remove('animate-bounce'), 1000);
        }
        
        // Save full revealed state
        this.revealedIndices = Array.from({length: this.gridSize * this.gridSize}, (_, i) => i);
        app.saveCurrentState();
    },

    resetLevel() {
        if (this._revealAllTimeout) {
            clearTimeout(this._revealAllTimeout);
            this._revealAllTimeout = null;
        }
        this.revealedIndices = [];
        this.buildGrid();
        AutoReveal.stop();
        broadcastState({ immediate: true });
        app.saveCurrentState();
    },

    nextLevel() {
        this.currentIndex++;
        if (this.currentIndex >= this.images.length) this.currentIndex = 0;
        this.revealedIndices = [];
        this.loadLevel();
        app.saveCurrentState();
    },

    prevLevel() {
        this.currentIndex--;
        if (this.currentIndex < 0) this.currentIndex = this.images.length - 1;
        this.revealedIndices = [];
        this.loadLevel();
        app.saveCurrentState();
    },

    updateGridSize(val) {
        this.gridSize = parseInt(val);
        this.revealedIndices = []; // Indices are invalid if grid size changes
        const gridVal = document.getElementById('grid-val');
        if (gridVal) gridVal.textContent = `${val} x ${val}`;
        if (this.images.length > 0) this.buildGrid();
        broadcastState({ immediate: true });
        app.saveCurrentState();
    }
};

/**
 * UI MANAGER
 */
const UI = {
    toggleTheme() {
        const isDark = document.documentElement.classList.toggle('dark');
        localStorage.setItem('theme_reveal-picture', isDark ? 'dark' : 'light');
    },

    togglePanel(forceHide) {
        const panel = document.getElementById('controls');
        const isHidden = window.innerWidth >= 768
            ? panel.classList.contains('hidden-panel-desktop')
            : panel.classList.contains('hidden-panel-mobile');

        if (forceHide || !isHidden) {
            panel.classList.add('hidden-panel-mobile', 'hidden-panel-desktop');
        } else {
            panel.classList.remove('hidden-panel-mobile', 'hidden-panel-desktop');
        }
        setTimeout(() => window.dispatchEvent(new Event('resize')), 300);
    },

    updateCount(num) {
        const countEl = document.getElementById('tiles-count');
        if (countEl) countEl.innerText = num;
    },

    fireConfetti() {
        const end = Date.now() + 1000;
        const colors = ['#FF6B95', '#FF8C42', '#00E676', '#2979FF'];

        (function frame() {
            confetti({ particleCount: 4, angle: 60, spread: 55, origin: { x: 0 }, colors });
            confetti({ particleCount: 4, angle: 120, spread: 55, origin: { x: 1 }, colors });
            if (Date.now() < end) requestAnimationFrame(frame);
        }());
    },

    showToast(msg, type = 'info') {
        const t = document.getElementById('toast');
        const tMsg = document.getElementById('toast-msg');
        const tIcon = document.getElementById('toast-icon');

        t.classList.remove('border-green-500', 'border-red-500', 'border-blue-500');

        if (type === 'success') {
            t.classList.add('border-green-500');
            tIcon.outerHTML = `<i id="toast-icon" data-lucide="check-circle" class="w-5 h-5 text-green-500"></i>`;
        } else if (type === 'error') {
            t.classList.add('border-red-500');
            tIcon.outerHTML = `<i id="toast-icon" data-lucide="alert-circle" class="w-5 h-5 text-red-500"></i>`;
        } else {
            t.classList.add('border-blue-500');
            tIcon.outerHTML = `<i id="toast-icon" data-lucide="info" class="w-5 h-5 text-blue-500"></i>`;
        }

        lucide.createIcons();
        tMsg.innerText = msg;

        t.classList.remove('opacity-0', 'translate-y-20');
        setTimeout(() => t.classList.add('opacity-0', 'translate-y-20'), 3000);
    },

    toggleLoader(show) {
        const l = document.getElementById('db-loader');
        if (show) l.classList.remove('hidden');
        else l.classList.add('hidden');
    }
};

// --- EVENT BINDINGS ---

const gridSlider = document.getElementById('grid-slider');
if (gridSlider) {
    gridSlider.addEventListener('input', (e) => Game.updateGridSize(e.target.value));
}
const soundToggle = document.getElementById('sound-toggle');
if (soundToggle) {
    soundToggle.addEventListener('click', Audio.toggle);
}

// 2. File Loading & Persistence
const handleFiles = async (files) => {
    const list = [];
    UI.toggleLoader(true);
    const user = await getCloudUser();

    for (const f of Array.from(files)) {
        try {
            if (user) {
                const url = await uploadMedia(f, 'reveal_picture', app.activePresetId);
                list.push(url);
            } else {
                // Fallback to local DataURL (stored in IndexedDB by app.saveCurrentState)
                const dataUrl = await new Promise((resolve) => {
                    const reader = new FileReader();
                    reader.onload = (e) => resolve(e.target.result);
                    reader.readAsDataURL(f);
                });
                list.push(dataUrl);
            }
        } catch (err) {
            console.error("File processing failed:", err);
            UI.showToast("Failed to process some images", "error");
        }
    }

    if (list.length > 0) {
        Game.start(list);
        await app.saveCurrentState();
        UI.showToast(`Saved ${list.length} Images to Preset!`, "success");
    }
    UI.toggleLoader(false);
};

document.getElementById('file-input').addEventListener('change', (e) => handleFiles(e.target.files));

// 3. Drag & Drop
window.addEventListener('dragover', (e) => {
    e.preventDefault();
    document.body.classList.add('dragging');
});
window.addEventListener('dragleave', (e) => {
    if (e.clientX === 0 && e.clientY === 0) document.body.classList.remove('dragging');
});
window.addEventListener('drop', (e) => {
    e.preventDefault();
    document.body.classList.remove('dragging');
    if (e.dataTransfer.files.length > 0) handleFiles(e.dataTransfer.files);
});

// 4. Keyboard Shortcuts
document.addEventListener('keydown', (e) => {
    if (document.querySelector('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open')) {
        return;
    }
    if (e.target?.closest?.('.kk-sets-root, .kk-sets-modal-overlay, .kk-sets-confirm-overlay, .kk-sets-drawer-overlay')) {
        return;
    }
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
    if (Game.images.length === 0) return;

    const mode = getGameMode();
    switch (e.code) {
        case 'Space':
            e.preventDefault();
            if (mode === 'zoom') ZoomGame.toggleAuto();
            else if (mode === 'blur') BlurGame.toggleAuto();
            else AutoReveal.toggle();
            break;
        case 'KeyR':
            if (mode === 'zoom') ZoomGame.reset();
            else if (mode === 'blur') BlurGame.reset();
            else Game.resetLevel();
            break;
        case 'KeyN': {
            const canAdvance = mode === 'zoom' ? ZoomGame.revealed : mode === 'blur' ? BlurGame.revealed : Game.tilesRemaining <= 0;
            if (canAdvance) Game.nextLevel();
            break;
        }
        case 'KeyP': {
            const canAdvance = mode === 'zoom' ? ZoomGame.revealed : mode === 'blur' ? BlurGame.revealed : Game.tilesRemaining <= 0;
            if (canAdvance) Game.prevLevel();
            break;
        }
    }
});

window.addEventListener('resize', () => {
    const panel = document.getElementById('controls');
    if (window.innerWidth >= 768) panel.classList.remove('hidden-panel-mobile');
    else panel.classList.remove('hidden-panel-desktop');
});

// Init
window.onload = async () => {
    lucide.createIcons();

    if (IS_PLAYER_WINDOW) {
        // ── STUDENT WINDOW ──
        document.documentElement.classList.add('player-mode');
        document.title = 'Student View | Reveal Picture';

        // Hide teacher-only chrome
        const controls = document.getElementById('controls');
        if (controls) controls.style.display = 'none';

        // Hide the top action bar inside <main> (PREV/NEXT/REVEAL buttons etc.)
        const actionBar = document.getElementById('main-action-bar');
        if (actionBar) actionBar.style.display = 'none';

        // Hide student view button itself
        const btnOpenPlayer = document.getElementById('btn-open-player');
        if (btnOpenPlayer) btnOpenPlayer.style.display = 'none';

        // Show student toolbar
        document.getElementById('player-toolbar')?.classList.remove('hidden');

        // Restore theme only
        const savedTheme = localStorage.getItem('theme_reveal-picture');
        if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
            document.documentElement.classList.add('dark');
        }

        // Loading overlay
        const loadingEl = document.createElement('div');
        loadingEl.id = 'player-loading';
        loadingEl.className = 'fixed top-4 right-4 z-[9999] flex items-center gap-2 px-4 py-2.5 bg-white/95 dark:bg-slate-900/95 border-2 border-dark dark:border-white/20 rounded-full shadow-neo backdrop-blur-sm';
        loadingEl.innerHTML = `
            <svg class="w-4 h-4 text-blue animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M12 2a10 10 0 1 0 10 10"/></svg>
            <span class="font-heading font-bold text-xs text-slate-500 uppercase tracking-widest">Connecting to teacher...</span>`;
        document.body.appendChild(loadingEl);
        window._playerLoadingEl = loadingEl;

        // Ping host until first state-update arrives
        const ping = () => bc?.postMessage({ type: 'player-ready' });
        ping();
        window._playerRetryInterval = setInterval(ping, 2000);

    } else {
        // ── HOST WINDOW ──
        const mode = getGameMode();
        if (mode === 'zoom') ZoomGame.init();
        else if (mode === 'blur') BlurGame.init();

        await app.init();
        await Game.init();

        if (window.innerWidth < 768) UI.togglePanel(true);

        // Respond to student-ready pings
        if (bc) {
            bc.onmessage = (evt) => {
                if (evt.data?.type === 'player-ready') broadcastFullState();
            };
        }

        // Wire Student View button
        document.getElementById('btn-open-player')?.addEventListener('click', () => {
            window.open(
                window.location.pathname + '?player=1',
                'reveal-picture-student-view',
                'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no'
            );
        });
    }

    lucide.createIcons();
};

// ==================== ZOOM MODE ====================
const ZoomGame = {
    currentZoom: 3.0,
    zoomStart: 3.0,
    zoomPosition: { x: 50, y: 50 },
    isAutoZooming: false,
    animationId: null,
    revealed: false,
    _lastFrameTime: 0,
    
    init() {
        const startSlider = document.getElementById('zoom-start-slider');
        const startVal = document.getElementById('zoom-start-val');
        if (startSlider) {
            this.zoomStart = parseFloat(startSlider.value) || 3.0;
            this.currentZoom = this.zoomStart;
            if (startVal) startVal.textContent = this.zoomStart.toFixed(1) + 'x';
            const display = document.getElementById('zoom-display');
            if (display) display.textContent = this.zoomStart.toFixed(1) + 'x';

            startSlider.addEventListener('input', (e) => {
                this.zoomStart = parseFloat(e.target.value);
                if (startVal) startVal.textContent = this.zoomStart.toFixed(1) + 'x';
                if (!this.isAutoZooming && !this.revealed) {
                    this.currentZoom = this.zoomStart;
                    this.updateZoom();
                }
            });
        }

        const speedLabels = ['Very Slow', 'Slow', 'Medium', 'Fast', 'Very Fast'];
        const speedSlider = document.getElementById('zoom-speed-slider');
        const speedVal = document.getElementById('zoom-speed-val');
        if (speedSlider) {
            const idx = Math.max(0, Math.min(4, (parseInt(speedSlider.value, 10) || 3) - 1));
            if (speedVal) speedVal.textContent = speedLabels[idx];
            speedSlider.addEventListener('input', (e) => {
                if (speedVal) speedVal.textContent = speedLabels[parseInt(e.target.value, 10) - 1];
            });
        }
    },

    pickZoomPoint(img) {
        // Compute a random point inside the actual rendered image area (accounting for object-fit: contain)
        if (img && img.naturalWidth > 0 && img.naturalHeight > 0 && img.clientWidth > 0 && img.clientHeight > 0) {
            const boxW = img.clientWidth;
            const boxH = img.clientHeight;
            const imgRatio = img.naturalWidth / img.naturalHeight;
            const boxRatio = boxW / boxH;

            let renderW, renderH, offsetX, offsetY;
            if (imgRatio > boxRatio) {
                renderW = boxW;
                renderH = boxW / imgRatio;
                offsetX = 0;
                offsetY = (boxH - renderH) / 2;
            } else {
                renderH = boxH;
                renderW = boxH * imgRatio;
                offsetX = (boxW - renderW) / 2;
                offsetY = 0;
            }

            const rx = offsetX + (0.2 + Math.random() * 0.6) * renderW;
            const ry = offsetY + (0.2 + Math.random() * 0.6) * renderH;
            return {
                x: Math.round((rx / boxW) * 1000) / 10,
                y: Math.round((ry / boxH) * 1000) / 10
            };
        }
        return {
            x: 25 + Math.random() * 50,
            y: 25 + Math.random() * 50
        };
    },

    reset(shouldBroadcast = true) {
        this.stopAutoZoom();
        this.revealed = false;
        this.currentZoom = this.zoomStart;
        const img = document.getElementById('target-image');
        this.zoomPosition = this.pickZoomPoint(img);

        const guessSection = document.getElementById('guess-section');
        if (guessSection) guessSection.classList.add('hidden');

        // Apply zoom immediately so the image never appears unzoomed
        if (img) {
            img.style.transition = 'transform 0.25s ease-out';
            img.style.transformOrigin = `${this.zoomPosition.x}% ${this.zoomPosition.y}%`;
            img.style.transform = `scale(${this.currentZoom})`;
            img.onload = () => {
                if (!this.revealed && !this.isAutoZooming) {
                    this.zoomPosition = this.pickZoomPoint(img);
                    this.updateZoom(true);
                }
            };
        }

        const display = document.getElementById('zoom-display');
        if (display) display.textContent = this.currentZoom.toFixed(1) + 'x';
        this.updateZoomBar();
        
        const btn = document.getElementById('auto-zoom-btn');
        if (btn) {
            btn.innerHTML = `<i data-lucide="play" class="w-4 h-4 md:w-5 md:h-5 fill-current"></i><span class="hidden md:inline">AUTO ZOOM</span>`;
            btn.classList.remove('bg-white', 'dark:bg-slate-800', 'text-blue', 'border-blue');
            btn.classList.add('bg-blue', 'text-white');
            lucide.createIcons();
        }

        if (shouldBroadcast) broadcastState({ immediate: true });
    },

    updateZoom(immediate = false) {
        const img = document.getElementById('target-image');
        if (!img || !img.src || img.src === window.location.href) return;
        const scale = this.currentZoom;
        const x = this.zoomPosition.x;
        const y = this.zoomPosition.y;
        // Center the zoom point and apply scale
        img.style.transformOrigin = `${x}% ${y}%`;
        img.style.transform = `scale(${scale})`;
        const display = document.getElementById('zoom-display');
        if (display) display.textContent = scale.toFixed(1) + 'x';
        this.updateZoomBar();
        broadcastState({ immediate });
    },

    updateZoomBar() {
        const bar = document.getElementById('zoom-bar');
        if (!bar) return;
        const denom = Math.max(0.1, this.zoomStart - 1);
        const percent = 100 - ((this.currentZoom - 1) / denom) * 100;
        bar.style.width = Math.max(0, Math.min(100, percent)) + '%';
    },

    startAutoZoom() {
        if (this.isAutoZooming || this.revealed) return;
        this.isAutoZooming = true;
        const img = document.getElementById('target-image');
        if (img) img.style.transition = 'none';

        const speedSlider = document.getElementById('zoom-speed-slider');
        const speedMultiplier = speedSlider ? parseInt(speedSlider.value, 10) : 3;
        // Scale-per-second so auto-zoom feels smooth and consistent across refresh rates
        const zoomPerSecond = 0.18 * speedMultiplier;
        this._lastFrameTime = performance.now();
        
        const animate = (now) => {
            if (!this.isAutoZooming || this.revealed) return;
            const dt = Math.min(0.1, (now - this._lastFrameTime) / 1000);
            this._lastFrameTime = now;
            this.currentZoom = Math.max(1.0, this.currentZoom - zoomPerSecond * dt);
            this.updateZoom();
            if (this.currentZoom <= 1.01) {
                this.revealComplete();
            } else {
                this.animationId = requestAnimationFrame(animate);
            }
        };
        this.animationId = requestAnimationFrame(animate);
    },

    stopAutoZoom() {
        this.isAutoZooming = false;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        const img = document.getElementById('target-image');
        if (img) img.style.transition = 'transform 0.15s ease-out';
    },

    revealComplete() {
        this.stopAutoZoom();
        this.revealed = true;
        this.currentZoom = 1.0;
        const img = document.getElementById('target-image');
        if (img) img.style.transition = 'transform 0.3s ease-out';
        this.updateZoom(true);
        Audio.playWin();
        UI.fireConfetti();
        const btn = document.getElementById('next-round-btn');
        if (btn) btn.disabled = false;
        const prevBtn = document.getElementById('prev-round-btn');
        if (prevBtn) prevBtn.disabled = false;
    },

    toggleAuto() {
        if (this.isAutoZooming) {
            this.stopAutoZoom();
            const btn = document.getElementById('auto-zoom-btn');
            if (btn) {
                btn.innerHTML = `<i data-lucide="play" class="w-4 h-4 md:w-5 md:h-5 fill-current"></i><span class="hidden md:inline">AUTO ZOOM</span>`;
                btn.classList.remove('bg-white', 'dark:bg-slate-800', 'text-blue', 'border-blue');
                btn.classList.add('bg-blue', 'text-white');
                lucide.createIcons();
            }
        } else {
            this.startAutoZoom();
            const btn = document.getElementById('auto-zoom-btn');
            if (btn) {
                btn.innerHTML = `<i data-lucide="pause" class="w-4 h-4 md:w-5 md:h-5 fill-current"></i><span class="hidden md:inline">PAUSE</span>`;
                btn.classList.remove('bg-blue', 'text-white');
                btn.classList.add('bg-white', 'dark:bg-slate-800', 'text-blue', 'border-blue');
                lucide.createIcons();
            }
        }
    },

    revealAll() {
        this.stopAutoZoom();
        this.revealComplete();
    }
};

// ==================== BLUR MODE ====================
const BlurGame = {
    currentLevel: 4,
    maxLevel: 4,
    isAutoRevealing: false,
    animationId: null,
    revealed: false,
    
    init() {
        const blurSlider = document.getElementById('blur-start-slider');
        const blurVal = document.getElementById('blur-start-val');
        if (blurSlider) {
            const labels = ['Low', 'Medium', 'High', 'Very High', 'Extreme'];
            this.maxLevel = parseInt(blurSlider.value, 10) || 4;
            this.currentLevel = this.maxLevel;
            if (blurVal) blurVal.textContent = labels[this.maxLevel - 1];

            blurSlider.addEventListener('input', (e) => {
                this.maxLevel = parseInt(e.target.value, 10);
                if (blurVal) blurVal.textContent = labels[this.maxLevel - 1];
                if (!this.isAutoRevealing && !this.revealed) {
                    this.currentLevel = this.maxLevel;
                    this.updateEffect();
                }
            });
        }

        const speedLabels = ['Very Slow', 'Slow', 'Medium', 'Fast', 'Very Fast'];
        const speedSlider = document.getElementById('blur-speed-slider');
        const speedVal = document.getElementById('blur-speed-val');
        if (speedSlider) {
            const idx = Math.max(0, Math.min(4, (parseInt(speedSlider.value, 10) || 3) - 1));
            if (speedVal) speedVal.textContent = speedLabels[idx];
            speedSlider.addEventListener('input', (e) => {
                if (speedVal) speedVal.textContent = speedLabels[parseInt(e.target.value, 10) - 1];
            });
        }
    },

    reset() {
        this.stopAutoReveal();
        this.revealed = false;
        this.currentLevel = this.maxLevel;
        const guessSection = document.getElementById('guess-section');
        if (guessSection) guessSection.classList.add('hidden');
        this.updateEffect(true);
        
        const btn = document.getElementById('auto-blur-btn');
        if (btn) {
            btn.innerHTML = `<i data-lucide="play" class="w-4 h-4 md:w-5 md:h-5 fill-current"></i><span class="hidden md:inline">AUTO REVEAL</span>`;
            btn.classList.remove('bg-white', 'dark:bg-slate-800', 'text-blue', 'border-blue');
            btn.classList.add('bg-blue', 'text-white');
            lucide.createIcons();
        }
    },

    updateEffect(immediate = false) {
        const img = document.getElementById('target-image');
        if (!img) return;
        
        const blurPx = (this.currentLevel / 5) * 45;
        img.style.filter = blurPx > 0 ? `blur(${blurPx}px)` : 'none';
        img.style.transform = blurPx > 0 ? 'scale(1.08)' : 'scale(1)';
        
        const display = document.getElementById('blur-display');
        if (display) {
            const clarity = Math.round((1 - this.currentLevel / this.maxLevel) * 100);
            display.textContent = clarity + '%';
        }
        this.updateBlurBar();
        broadcastState({ immediate });
    },

    updateBlurBar() {
        const bar = document.getElementById('blur-bar');
        if (!bar) return;
        const percent = (1 - this.currentLevel / this.maxLevel) * 100;
        bar.style.width = percent + '%';
    },

    startAutoReveal() {
        if (this.isAutoRevealing || this.revealed) return;
        this.isAutoRevealing = true;
        const speedSlider = document.getElementById('blur-speed-slider');
        const speedMultiplier = speedSlider ? parseInt(speedSlider.value, 10) : 3;
        const stepDelay = 600 / speedMultiplier;
        
        const step = () => {
            if (!this.isAutoRevealing || this.revealed) return;
            if (this.currentLevel > 0) {
                this.currentLevel -= 0.5;
                if (this.currentLevel < 0) this.currentLevel = 0;
                this.updateEffect();
                if (this.currentLevel > 0) {
                    this.animationId = setTimeout(() => requestAnimationFrame(step), stepDelay);
                } else {
                    this.revealComplete();
                }
            }
        };
        step();
    },

    stopAutoReveal() {
        this.isAutoRevealing = false;
        if (this.animationId) {
            clearTimeout(this.animationId);
            this.animationId = null;
        }
    },

    revealComplete() {
        this.stopAutoReveal();
        this.revealed = true;
        this.currentLevel = 0;
        this.updateEffect(true);
        Audio.playWin();
        UI.fireConfetti();
        const btn = document.getElementById('next-round-btn');
        if (btn) btn.disabled = false;
        const prevBtn = document.getElementById('prev-round-btn');
        if (prevBtn) prevBtn.disabled = false;
    },

    toggleAuto() {
        if (this.isAutoRevealing) {
            this.stopAutoReveal();
            const btn = document.getElementById('auto-blur-btn');
            if (btn) {
                btn.innerHTML = `<i data-lucide="play" class="w-4 h-4 md:w-5 md:h-5 fill-current"></i><span class="hidden md:inline">AUTO REVEAL</span>`;
                btn.classList.remove('bg-white', 'dark:bg-slate-800', 'text-blue', 'border-blue');
                btn.classList.add('bg-blue', 'text-white');
                lucide.createIcons();
            }
        } else {
            this.startAutoReveal();
            const btn = document.getElementById('auto-blur-btn');
            if (btn) {
                btn.innerHTML = `<i data-lucide="pause" class="w-4 h-4 md:w-5 md:h-5 fill-current"></i><span class="hidden md:inline">PAUSE</span>`;
                btn.classList.remove('bg-blue', 'text-white');
                btn.classList.add('bg-white', 'dark:bg-slate-800', 'text-blue', 'border-blue');
                lucide.createIcons();
            }
        }
    },

    revealAll() {
        this.stopAutoReveal();
        this.currentLevel = 0;
        this.revealComplete();
    }
};

// ==================== AUTO CONTROLLERS ====================
const AutoZoom = {
    toggle: () => ZoomGame.toggleAuto()
};

const AutoBlur = {
    toggle: () => BlurGame.toggleAuto()
};

// ==================== MODE OVERRIDES ====================
const currentMode = getGameMode();
if (currentMode === 'zoom') {
    const originalLoadLevel = Game.loadLevel;
    Game.loadLevel = async function() {
        // Pre-apply zoom so the image is never visible unzoomed during transition
        const img = document.getElementById('target-image');
        if (img) {
            img.style.transition = 'none';
            img.style.transform = `scale(${ZoomGame.zoomStart})`;
        }
        ZoomGame.currentZoom = ZoomGame.zoomStart;
        ZoomGame.revealed = false;
        await originalLoadLevel.call(this);
        ZoomGame.reset(true);
    };
    Game.resetZoom = () => ZoomGame.reset();
    Game.revealAll = () => ZoomGame.revealAll();
    Game.checkGuess = () => {
        const input = document.getElementById('guess-input');
        const guess = input.value.trim().toLowerCase();
        const modal = document.getElementById('guess-modal');
        const content = document.getElementById('guess-modal-content');
        const icon = document.getElementById('guess-result-icon');
        const title = document.getElementById('guess-result-title');
        const msg = document.getElementById('guess-result-msg');
        
        if (guess.length > 2) {
            icon.className = 'w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 border-2 bg-green-100 text-green-500 border-green-200';
            icon.innerHTML = '<i data-lucide="check-circle" class="w-8 h-8"></i>';
            title.textContent = 'Good Guess!';
            msg.textContent = 'You guessed: "' + guess + '"';
        } else {
            icon.className = 'w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 border-2 bg-blue-100 text-blue-500 border-blue-200';
            icon.innerHTML = '<i data-lucide="help-circle" class="w-8 h-8"></i>';
            title.textContent = 'Think about it...';
            msg.textContent = 'Keep guessing or move to next image!';
        }
        
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        requestAnimationFrame(() => {
            content.classList.remove('scale-95', 'opacity-0');
            content.classList.add('scale-100', 'opacity-100');
        });
        lucide.createIcons();
        input.value = '';
    };
    Game.closeGuessModal = () => {
        const modal = document.getElementById('guess-modal');
        const content = document.getElementById('guess-modal-content');
        content.classList.remove('scale-100', 'opacity-100');
        content.classList.add('scale-95', 'opacity-0');
        setTimeout(() => {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        }, 200);
    };
} else if (currentMode === 'blur') {
    const originalLoadLevel = Game.loadLevel;
    Game.loadLevel = async function() {
        // Pre-apply blur so the image never flashes unblurred while loading
        const img = document.getElementById('target-image');
        if (img) {
            const blurPx = (BlurGame.maxLevel / 5) * 45;
            img.style.filter = `blur(${blurPx}px)`;
            img.style.transform = 'scale(1.08)';
        }
        BlurGame.currentLevel = BlurGame.maxLevel;
        BlurGame.revealed = false;
        await originalLoadLevel.call(this);
        BlurGame.reset();
    };
    Game.resetBlur = () => BlurGame.reset();
    Game.revealAll = () => BlurGame.revealAll();
    Game.checkGuess = () => {
        const input = document.getElementById('guess-input');
        const guess = input.value.trim().toLowerCase();
        const modal = document.getElementById('guess-modal');
        const content = document.getElementById('guess-modal-content');
        const icon = document.getElementById('guess-result-icon');
        const title = document.getElementById('guess-result-title');
        const msg = document.getElementById('guess-result-msg');
        
        if (guess.length > 2) {
            icon.className = 'w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 border-2 bg-green-100 text-green-500 border-green-200';
            icon.innerHTML = '<i data-lucide="check-circle" class="w-8 h-8"></i>';
            title.textContent = 'Good Guess!';
            msg.textContent = 'You guessed: "' + guess + '"';
        } else {
            icon.className = 'w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 border-2 bg-blue-100 text-blue-500 border-blue-200';
            icon.innerHTML = '<i data-lucide="help-circle" class="w-8 h-8"></i>';
            title.textContent = 'Think about it...';
            msg.textContent = 'Keep guessing or move to next image!';
        }
        
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        requestAnimationFrame(() => {
            content.classList.remove('scale-95', 'opacity-0');
            content.classList.add('scale-100', 'opacity-100');
        });
        lucide.createIcons();
        input.value = '';
    };
    Game.closeGuessModal = () => {
        const modal = document.getElementById('guess-modal');
        const content = document.getElementById('guess-modal-content');
        content.classList.remove('scale-100', 'opacity-100');
        content.classList.add('scale-95', 'opacity-0');
        setTimeout(() => {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        }, 200);
    };
}
