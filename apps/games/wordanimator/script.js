/* ============================================
   WORD ANIMATOR — RUNTIME SCRIPT
   ============================================ */

(() => {
    'use strict';

    const LS_KEY_WORDS = 'wordAnimatorData_v3';
    const LS_KEY_PHYSICS = 'wordAnimatorPhysics_v3';
    const LS_KEY_SETTINGS = 'wordAnimatorSettings_v4';
    const LS_KEY_THEME = 'theme_word-animator';
    const LS_KEY_SFX = 'kk_mute';

    const DB_NAME = 'WordAnimatorDB';
    const DB_VERSION = 2;
    const STORE_PRESETS = 'presets';
    const STORE_SETTINGS = 'settings';
    const STORE_LOCAL_IMAGES = 'local_images';
    const WA_IDB_PREFIX = 'kk_idb_img:';
    const WA_SETS_LS_KEY = 'kk_word_animator_sets_v1';

    const BROADCAST_CHANNEL = 'word-animator-sync';
    const IS_PLAYER_WINDOW = new URLSearchParams(location.search).has('player');
    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(BROADCAST_CHANNEL) : null;

    let dataBase = null;
    let currentPresetId = null;
    const _waRefToData = new Map();
    const _waDataToRef = new Map();
    let _waSetsLib = null;
    let _waIsHydrating = false;
    let _waHydrateSeq = 0;

    let roundsData = [];
    let currentRoundIndex = -1;
    let activeBouncingWords = [];
    let animationFrameId = null;
    let globalSpeedMultiplier = 1.5;
    const revealEase = 0.12;
    let isRevealed = false;
    let isFrozen = false;
    let isAligned = false;
    let collisionsEnabled = true;
    let uploadedImages = [];

    let classroomSettings = {
        autoSpeak: false,
        bounceSfx: false,
        motionStyle: 'bounce', // 'bounce' | 'float' | 'chaos'
        timerDuration: 0
    };

    let sfxMuted = localStorage.getItem(LS_KEY_SFX) === '1';
    let timerRemaining = 0;
    let timerIntervalId = null;
    let lastBounceSfxAt = 0;

    const COLORS = ['text-pink', 'text-orange', 'text-green', 'text-blue', 'text-ink'];
    const FONT_SIZES = ['text-5xl md:text-6xl', 'text-6xl md:text-7xl', 'text-7xl md:text-8xl', 'text-8xl md:text-9xl'];
    const UNIFIED_SIZE_CLASS = 'text-5xl sm:text-6xl md:text-8xl';

    const STARTER_PACKS = [
        {
            id: 'cvc',
            label: 'Phonics CVC',
            content: 'C,A,T\nD,O,G\nS,U,N\nB,U,S\nP,I,G\nH,A,T'
        },
        {
            id: 'animals',
            label: 'Animals',
            content: 'T,I,G,E,R\nZ,E,B,R,A\nM,O,N,K,E,Y\nE,L,E,P,H,A,N,T\nG,I,R,A,F,F,E'
        },
        {
            id: 'sight',
            label: 'Sight Words',
            content: 'B,E,C,A,U,S,E\nF,R,I,E,N,D\nT,H,R,O,U,G,H\nA,L,W,A,Y,S\nT,O,G,E,T,H,E,R'
        },
        {
            id: 'sentences',
            label: 'Sentence Scramble',
            content: 'The,cat,sat,on,the,mat\nShe,likes,to,read,books\nWe,are,learning,English,today\nCan,you,spell,this,word'
        },
        {
            id: 'verbs',
            label: 'Irregular Verbs',
            content: 'G,O,-,W,E,N,T\nE,A,T,-,A,T,E\nS,E,E,-,S,A,W\nR,U,N,-,R,A,N\nW,R,I,T,E,-,W,R,O,T,E'
        }
    ];

    const wordInput = document.getElementById('word-input');

    // ==================== ZERO-LEAK WEB AUDIO SFX ====================
    const AudioFX = (() => {
        let ctx = null;
        function getCtx() {
            if (sfxMuted) return null;
            if (!ctx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return null;
                ctx = new AC();
            }
            if (ctx.state === 'suspended') ctx.resume().catch(() => {});
            return ctx;
        }
        function tone(freq, dur = 0.08, type = 'sine', vol = 0.12, delay = 0) {
            const c = getCtx();
            if (!c) return;
            const now = c.currentTime + delay;
            const osc = c.createOscillator();
            const gain = c.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, now);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.exponentialRampToValueAtTime(vol, now + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
            osc.connect(gain);
            gain.connect(c.destination);
            osc.start(now);
            osc.stop(now + dur + 0.02);
        }
        return {
            bounce() {
                const now = performance.now();
                if (now - lastBounceSfxAt < 140) return;
                lastBounceSfxAt = now;
                tone(260 + Math.random() * 140, 0.05, 'triangle', 0.06);
            },
            freeze() {
                tone(520, 0.08, 'sine', 0.11);
                tone(390, 0.11, 'sine', 0.1, 0.05);
            },
            reveal() {
                tone(523.25, 0.1, 'triangle', 0.14, 0);
                tone(659.25, 0.1, 'triangle', 0.14, 0.07);
                tone(783.99, 0.16, 'triangle', 0.16, 0.14);
                tone(1046.5, 0.24, 'sine', 0.15, 0.22);
            },
            start() {
                tone(330, 0.07, 'sine', 0.1, 0);
                tone(495, 0.11, 'sine', 0.12, 0.06);
            },
            timerEnd() {
                tone(440, 0.12, 'sawtooth', 0.12, 0);
                tone(349, 0.22, 'sawtooth', 0.12, 0.14);
            }
        };
    })();

    function refreshIcons() {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }
    }

    // ==================== THEME & FULLSCREEN ====================
    function syncThemeIcon() {
        const slot = document.getElementById('themeToggleIconSlot');
        if (!slot) return;
        const isDark = document.documentElement.classList.contains('dark');
        slot.innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="w-4 h-4"></i>`;
        refreshIcons();
    }

    window.toggleTheme = function () {
        if (window.KlassKitTheme && typeof window.KlassKitTheme.toggleDarkMode === 'function') {
            window.KlassKitTheme.toggleDarkMode();
        } else {
            const isDark = document.documentElement.classList.toggle('dark');
            localStorage.setItem(LS_KEY_THEME, isDark ? 'dark' : 'light');
        }
        syncThemeIcon();
    };

    function loadTheme() {
        if (window.KlassKitTheme && typeof window.KlassKitTheme.applySaved === 'function') {
            window.KlassKitTheme.applySaved();
        } else {
            const saved = localStorage.getItem(LS_KEY_THEME) || 'light';
            if (saved === 'dark') document.documentElement.classList.add('dark');
        }
        syncThemeIcon();
    }

    window.toggleSfx = function () {
        sfxMuted = !sfxMuted;
        localStorage.setItem(LS_KEY_SFX, sfxMuted ? '1' : '0');
        const slot = document.getElementById('sfxIconSlot');
        if (slot) {
            slot.innerHTML = sfxMuted
                ? '<i data-lucide="volume-x" class="w-4 h-4 text-ink-muted"></i>'
                : '<i data-lucide="volume-2" class="w-4 h-4 text-green-ink"></i>';
            refreshIcons();
        }
        showToast(sfxMuted ? 'Sound effects muted' : 'Sound effects enabled', 'info', 1800);
    };

    window.toggleFullscreen = function () {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    };

    document.addEventListener('fullscreenchange', () => {
        const slot = document.getElementById('fullscreenIconSlot');
        if (!slot) return;
        const isFs = Boolean(document.fullscreenElement);
        slot.innerHTML = `<i data-lucide="${isFs ? 'minimize-2' : 'maximize-2'}" class="w-4 h-4"></i>`;
        refreshIcons();
    });

    // ==================== TOAST NOTIFICATIONS ====================
    function showToast(message, type = 'info', duration = 2600) {
        const container = document.getElementById('toast-container');
        if (!container) return;
        const toast = document.createElement('div');
        const toneMap = {
            success: 'bg-green text-on-green',
            error: 'bg-pink text-on-pink',
            info: 'bg-blue text-on-blue',
            warning: 'bg-orange text-on-orange'
        };
        const iconMap = {
            success: 'check-circle',
            error: 'x-circle',
            info: 'info',
            warning: 'alert-triangle'
        };
        toast.className = `${toneMap[type] || toneMap.info} px-4 py-2.5 rounded-xl border-2 border-line shadow-hard-sm font-bold text-xs sm:text-sm flex items-center gap-2 pointer-events-auto transition-all duration-200 -translate-y-3 opacity-0`;
        toast.innerHTML = `<i data-lucide="${iconMap[type] || 'info'}" class="w-4 h-4 shrink-0"></i><span>${message}</span>`;
        container.appendChild(toast);
        refreshIcons();
        requestAnimationFrame(() => toast.classList.remove('-translate-y-3', 'opacity-0'));
        setTimeout(() => {
            toast.classList.add('-translate-y-3', 'opacity-0');
            setTimeout(() => toast.remove(), 220);
        }, duration);
    }

    // ==================== BROADCAST CHANNEL (Student View) ====================
    let _broadcastThrottle = null;
    let _lastBroadcastTime = 0;
    let _lastBroadcastRoundIndex = -99;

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
        const roundChanged = currentRoundIndex !== _lastBroadcastRoundIndex;
        if (roundChanged) _lastBroadcastRoundIndex = currentRoundIndex;

        const words = activeBouncingWords.map((w) => ({
            text: w.isImage ? null : w.element?.textContent || null,
            isImage: w.isImage,
            imageSrc: w.isImage && roundChanged ? w.imageSrc : undefined,
            colorClass: w.colorClass || null,
            sizeClass: isRevealed ? UNIFIED_SIZE_CLASS : w.sizeClass || null,
            x: Math.round(w.x),
            y: Math.round(w.y),
            currentRotation: +w.currentRotation.toFixed(2),
            scale: +w.scale.toFixed(3),
            width: Math.round(w.width),
            height: Math.round(w.height)
        }));

        bc.postMessage({
            type: 'state-update',
            currentRoundIndex,
            totalRounds: roundsData.length,
            isRevealed,
            isFrozen,
            isAligned,
            globalSpeedMultiplier,
            timerRemaining,
            timerActive: classroomSettings.timerDuration > 0 && currentRoundIndex >= 0,
            words,
            roundChanged
        });
    }

    function broadcastFullState() {
        _lastBroadcastRoundIndex = -99;
        broadcastState({ immediate: true });
    }

    // ==================== STUDENT RECEIVER ====================
    if (bc && IS_PLAYER_WINDOW) {
        const _studentImageCache = new Map();

        bc.onmessage = ({ data }) => {
            if (!data || data.type !== 'state-update') return;

            if (window._playerRetryInterval) {
                clearInterval(window._playerRetryInterval);
                window._playerRetryInterval = null;
            }
            window._playerLoadingEl?.remove();
            window._playerLoadingEl = null;

            const studentRound = document.getElementById('student-round-display');
            if (studentRound) {
                studentRound.textContent = data.totalRounds > 0
                    ? `Round ${data.currentRoundIndex + 1} / ${data.totalRounds}`
                    : 'Ready';
            }

            const studentTimer = document.getElementById('student-timer-display');
            if (studentTimer) {
                if (data.timerActive) {
                    studentTimer.classList.remove('hidden');
                    studentTimer.textContent = formatSeconds(data.timerRemaining);
                } else {
                    studentTimer.classList.add('hidden');
                }
            }

            const display = document.getElementById('word-display');
            if (!display) return;

            if (data.roundChanged) {
                display.querySelectorAll('.moving-word, .bouncing-img').forEach((el) => el.remove());
                window._studentWordEls = [];

                (data.words || []).forEach((w, i) => {
                    let el;
                    if (w.isImage) {
                        el = document.createElement('div');
                        el.className = 'bouncing-img flex items-center justify-center';
                        el.style.width = '100px';
                        el.style.height = '100px';
                        el.style.pointerEvents = 'none';
                        const imgEl = document.createElement('img');
                        imgEl.style.width = '100%';
                        imgEl.style.height = '100%';
                        imgEl.style.objectFit = 'contain';
                        imgEl.draggable = false;
                        const src = w.imageSrc || _studentImageCache.get(i);
                        if (src) {
                            imgEl.src = src;
                            _studentImageCache.set(i, src);
                        }
                        el.appendChild(imgEl);
                    } else {
                        el = document.createElement('div');
                        el.className = `moving-word font-heading font-black ${w.sizeClass || UNIFIED_SIZE_CLASS} ${w.colorClass || ''}`;
                        el.textContent = w.text || '';
                        el.style.pointerEvents = 'none';
                    }
                    display.appendChild(el);
                    window._studentWordEls.push(el);
                });
            }

            const els = window._studentWordEls || [];
            (data.words || []).forEach((w, i) => {
                const el = els[i];
                if (!el) return;
                if (data.isRevealed && !w.isImage) {
                    el.className = `moving-word font-heading font-black ${UNIFIED_SIZE_CLASS} ${w.colorClass || ''}`;
                }
                const scale = w.scale !== undefined ? w.scale : 1;
                el.style.transform = `translate(${w.x}px, ${w.y}px) rotate(${w.currentRotation}deg) scale(${scale})`;
                if (w.isImage && w.imageSrc) {
                    const innerImg = el.querySelector('img');
                    if (innerImg && innerImg.src !== w.imageSrc) {
                        innerImg.src = w.imageSrc;
                        _studentImageCache.set(i, w.imageSrc);
                    }
                }
            });
        };
    }

    // ==================== INDEXEDDB & SAVED SETS (KlassKitSets) ====================
    function openDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);
            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
            request.onupgradeneeded = (event) => {
                const database = event.target.result;
                if (!database.objectStoreNames.contains(STORE_PRESETS)) {
                    const presetsStore = database.createObjectStore(STORE_PRESETS, { keyPath: 'id', autoIncrement: true });
                    presetsStore.createIndex('name', 'name', { unique: false });
                    presetsStore.createIndex('updatedAt', 'updatedAt', { unique: false });
                }
                if (!database.objectStoreNames.contains(STORE_SETTINGS)) {
                    database.createObjectStore(STORE_SETTINGS, { keyPath: 'key' });
                }
                if (!database.objectStoreNames.contains(STORE_LOCAL_IMAGES)) {
                    database.createObjectStore(STORE_LOCAL_IMAGES, { keyPath: 'id' });
                }
            };
        });
    }

    async function initDB() {
        if (dataBase) return dataBase;
        try {
            dataBase = await openDB();
        } catch (e) {
            console.error('Failed to initialize IndexedDB:', e);
        }
        return dataBase;
    }

    function putWaLocalImage(id, dataUrl) {
        initDB().then((db) => {
            if (!db || !db.objectStoreNames.contains(STORE_LOCAL_IMAGES)) return;
            try {
                db.transaction(STORE_LOCAL_IMAGES, 'readwrite').objectStore(STORE_LOCAL_IMAGES).put({ id, dataUrl, updatedAt: Date.now() });
            } catch (_) {}
        });
    }

    async function getWaLocalImage(id) {
        try {
            const db = await initDB();
            if (!db || !db.objectStoreNames.contains(STORE_LOCAL_IMAGES)) return '';
            return await new Promise((resolve) => {
                const req = db.transaction(STORE_LOCAL_IMAGES, 'readonly').objectStore(STORE_LOCAL_IMAGES).get(id);
                req.onsuccess = () => resolve((req.result && req.result.dataUrl) || '');
                req.onerror = () => resolve('');
            });
        } catch (_) {
            return '';
        }
    }

    function externalizeWaImg(val) {
        if (typeof val !== 'string' || !val) return '';
        if (val.startsWith('data:')) {
            const existing = _waDataToRef.get(val);
            if (existing) return existing;
            const ref = WA_IDB_PREFIX + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
            _waDataToRef.set(val, ref);
            _waRefToData.set(ref, val);
            putWaLocalImage(ref, val);
            return ref;
        }
        return val;
    }

    async function hydrateWaImg(val) {
        if (typeof val !== 'string' || !val) return '';
        if (val.startsWith('data:')) {
            externalizeWaImg(val);
            return val;
        }
        if (!val.startsWith(WA_IDB_PREFIX)) return val;
        const cached = _waRefToData.get(val);
        if (cached) return cached;
        const fromDb = await getWaLocalImage(val);
        if (fromDb) {
            _waRefToData.set(val, fromDb);
            _waDataToRef.set(fromDb, val);
        }
        return fromDb || '';
    }

    function externalizeWaImages(list) {
        if (!Array.isArray(list)) return [];
        return list.map(externalizeWaImg).filter(Boolean);
    }

    async function hydrateWaImages(list) {
        if (!Array.isArray(list)) return [];
        const out = await Promise.all(list.map(hydrateWaImg));
        return out.filter(Boolean);
    }

    function collectWaMediaUrls(list) {
        const urls = [];
        (Array.isArray(list) ? list : []).forEach((u) => {
            if (typeof u === 'string' && u.includes('klasskit-media')) urls.push(u);
        });
        return urls;
    }

    function getAllReferencedWaMediaUrls(excludeSetId) {
        const refs = new Set();
        if (_waSetsLib) {
            _waSetsLib.getSets().forEach((s) => {
                if (!s || (excludeSetId != null && s.id === excludeSetId)) return;
                collectWaMediaUrls(s.images).forEach((u) => refs.add(u));
            });
        }
        collectWaMediaUrls(uploadedImages).forEach((u) => refs.add(u));
        return refs;
    }

    function cleanupOrphanedWaMedia(candidateUrls, excludeSetId) {
        if (!Array.isArray(candidateUrls) || candidateUrls.length === 0 || typeof deleteMediaFromUrl !== 'function') return;
        const stillReferenced = getAllReferencedWaMediaUrls(excludeSetId);
        Array.from(new Set(candidateUrls)).forEach((url) => {
            if (url && url.includes('klasskit-media') && !stillReferenced.has(url)) {
                deleteMediaFromUrl(url).catch((e) => console.warn('Cloud delete failed:', e));
            }
        });
    }

    async function readAllLegacyWaPresets() {
        const db = await initDB();
        if (!db || !db.objectStoreNames.contains(STORE_PRESETS)) return [];
        return new Promise((resolve) => {
            try {
                const req = db.transaction(STORE_PRESETS, 'readonly').objectStore(STORE_PRESETS).getAll();
                req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
                req.onerror = () => resolve([]);
            } catch (_) {
                resolve([]);
            }
        });
    }

    async function readLegacyWaCurrentId() {
        const db = await initDB();
        if (!db || !db.objectStoreNames.contains(STORE_SETTINGS)) return null;
        return new Promise((resolve) => {
            try {
                const req = db.transaction(STORE_SETTINGS, 'readonly').objectStore(STORE_SETTINGS).get('currentPresetId');
                req.onsuccess = () => resolve(req.result?.value ?? null);
                req.onerror = () => resolve(null);
            } catch (_) {
                resolve(null);
            }
        });
    }

    function normalizeWaWorkspace(raw) {
        const src = raw && typeof raw === 'object' ? raw : {};
        return {
            content: typeof src.content === 'string' ? src.content : '',
            images: externalizeWaImages(src.images)
        };
    }

    async function resolvePresetImages(images) {
        if (!images || images.length === 0) return [];
        return Promise.all(
            images.map(async (url) => {
                try {
                    return typeof resolveMediaUrl === 'function' ? await resolveMediaUrl(url) : url;
                } catch (_) {
                    return url;
                }
            })
        );
    }

    function applyWaWorkspace(wsData) {
        const norm = normalizeWaWorkspace(wsData);
        const mySeq = ++_waHydrateSeq;
        _waIsHydrating = true;
        try {
            currentPresetId = _waSetsLib ? (_waSetsLib.getActiveId() || null) : null;
            if (wordInput && norm.content) wordInput.value = norm.content;
            else if (wordInput && wsData && typeof wsData.content === 'string') wordInput.value = wsData.content;
            uploadedImages = norm.images.map((u) => (u.startsWith(WA_IDB_PREFIX) ? (_waRefToData.get(u) || '') : u)).filter(Boolean);
            renderImageThumbs();
        } finally {
            _waIsHydrating = false;
        }

        const needsAsync = norm.images.some((u) => u.startsWith(WA_IDB_PREFIX) || u.includes('klasskit-media') || u.startsWith('kkmedia://'));
        if (needsAsync) {
            hydrateWaImages(norm.images)
                .then((idbHydrated) => resolvePresetImages(idbHydrated))
                .then((resolved) => {
                    if (mySeq !== _waHydrateSeq) return;
                    _waIsHydrating = true;
                    try {
                        uploadedImages = resolved.filter(Boolean);
                        renderImageThumbs();
                    } finally {
                        _waIsHydrating = false;
                    }
                });
        }
    }

    function createWaSetsLibrary() {
        if (!window.KlassKitSets || IS_PLAYER_WINDOW) return null;
        return window.KlassKitSets.create({
            id: 'word-animator',
            appId: 'word-animator',
            title: 'Animator Presets',
            accentColor: 'blue',
            unitLabel: 'round',
            unitLabelPlural: 'rounds',
            untitledLabel: 'Untitled Preset',
            unsavedSessionLabel: 'Unsaved Animator',
            mountBar: '#sets-library-slot',
            enableCtrlS: true,
            storageKey: 'kk_word_animator_workspace_v1',
            libraryKey: WA_SETS_LS_KEY,
            metaKey: 'kk_word_animator_meta_v1',
            cloudToolKey: 'word-animator',
            useToolSetsTable: true,
            prepareCloudSet: (s) => ({ ...s, ...normalizeWaWorkspace(s) }),
            hydrateCloudSet: (s) => ({ ...s, ...normalizeWaWorkspace(s) }),
            onToast: (msg, type) => showToast(msg, type === 'error' ? 'error' : type === 'success' ? 'success' : 'info'),
            onStateChange: ({ currentId }) => {
                currentPresetId = currentId || null;
            },
            getWorkspace: () => ({
                content: wordInput ? wordInput.value : '',
                images: externalizeWaImages(uploadedImages)
            }),
            applyWorkspace: (wsData) => applyWaWorkspace(wsData),
            createBlankWorkspace: () => applyWaWorkspace({ content: '', images: [] }),
            isWorkspacePristine: (ws) => {
                const content = String(ws?.content || '').trim();
                const imgs = Array.isArray(ws?.images) ? ws.images : [];
                return (!content || content === 'A,P,P,L,E\nB,A,N,A,N,A\nC,A,T') && imgs.length === 0;
            },
            serializeSet: (payload, title) => {
                const norm = normalizeWaWorkspace(payload);
                return { title, content: norm.content, images: norm.images };
            },
            deserializeSet: (rec) => normalizeWaWorkspace(rec),
            getSetMeta: (rec) => {
                const lines = String(rec?.content || '').split('\n').map((l) => l.trim()).filter(Boolean).length;
                const imgs = Array.isArray(rec?.images) ? rec.images.length : 0;
                if (lines === 0 && imgs > 0) return imgs === 1 ? '1 image' : `${imgs} images`;
                return lines === 1 ? '1 round' : `${lines} rounds`;
            },
            exportSetPayload: (rawOrWs, title) => {
                const norm = normalizeWaWorkspace(rawOrWs);
                const exportImgs = norm.images.map((u) => (u.startsWith(WA_IDB_PREFIX) && _waRefToData.has(u) ? _waRefToData.get(u) : u));
                return {
                    app: 'klasskit-word-animator',
                    version: 2,
                    title,
                    content: norm.content,
                    images: exportImgs
                };
            },
            importSetPayload: (parsed) => {
                if (!parsed || typeof parsed !== 'object' || (typeof parsed.content !== 'string' && !Array.isArray(parsed.images))) {
                    showToast('Invalid Word Animator backup file', 'error');
                    return false;
                }
                applyWaWorkspace(normalizeWaWorkspace(parsed));
                return { title: String(parsed.title || parsed.name || 'Imported Preset').trim() || 'Imported Preset' };
            },
            legacyImport: async ({ currentSets, deletedIds }) => {
                const delMap = deletedIds || {};
                const existing = Array.isArray(currentSets) ? currentSets : [];
                const imported = [];

                const oldPresets = await readAllLegacyWaPresets();
                oldPresets.forEach((p, idx) => {
                    if (!p || typeof p !== 'object') return;
                    const legId = 'legacy_wa_' + (p.id != null ? p.id : idx);
                    if (delMap[legId] || existing.some((cs) => cs.id === legId)) return;
                    const norm = normalizeWaWorkspace(p);
                    imported.push({
                        id: legId,
                        title: String(p.name || p.title || 'Saved Preset').trim() || 'Saved Preset',
                        content: norm.content,
                        images: norm.images,
                        createdAt: Number(p.updatedAt) || Date.now(),
                        updatedAt: Number(p.updatedAt) || Date.now(),
                        lastUsed: Number(p.updatedAt) || 0,
                        usageCount: 0
                    });
                });

                try {
                    const savedLsWords = localStorage.getItem(LS_KEY_WORDS);
                    if (savedLsWords) {
                        const lsId = 'legacy_wa_ls_default';
                        if (!delMap[lsId] && !existing.some((cs) => cs.id === lsId) && !imported.some((cs) => cs.id === lsId)) {
                            imported.push({
                                id: lsId,
                                title: 'Default',
                                content: String(savedLsWords),
                                images: [],
                                createdAt: Date.now(),
                                updatedAt: Date.now(),
                                lastUsed: Date.now(),
                                usageCount: 0
                            });
                        }
                    }
                } catch (_) {}

                if (imported.length === 0) return null;
                const oldActive = await readLegacyWaCurrentId();
                const targetLegId = oldActive != null ? 'legacy_wa_' + oldActive : null;
                const activeMatch = (targetLegId && imported.find((s) => s.id === targetLegId)) || imported[0];
                return {
                    sets: imported,
                    workspace: activeMatch ? normalizeWaWorkspace(activeMatch) : null,
                    activeId: activeMatch ? activeMatch.id : null
                };
            },
            parseCloudPayload: (raw) => {
                if (!raw || typeof raw !== 'object') return null;
                const deletedIds = raw.deletedIds && typeof raw.deletedIds === 'object' ? raw.deletedIds : {};
                if (Array.isArray(raw.sets)) {
                    return {
                        sets: raw.sets.map((s) => ({ ...s, ...normalizeWaWorkspace(s) })),
                        deletedIds,
                        meta: raw.meta || (raw.activeSetId ? { id: raw.activeSetId } : null),
                        workspace: raw.workspace ? normalizeWaWorkspace(raw.workspace) : null
                    };
                }
                if (Array.isArray(raw.presets)) {
                    const sets = raw.presets
                        .map((p, idx) => {
                            if (!p || typeof p !== 'object') return null;
                            const id = p.id != null ? 'legacy_wa_' + p.id : 'legacy_wa_' + idx;
                            return {
                                id,
                                title: String(p.name || p.title || 'Saved Preset').trim() || 'Saved Preset',
                                ...normalizeWaWorkspace(p),
                                createdAt: Number(p.updatedAt) || Date.now(),
                                updatedAt: Number(p.updatedAt) || Date.now()
                            };
                        })
                        .filter(Boolean);
                    const activeId = raw.currentPresetId != null ? 'legacy_wa_' + raw.currentPresetId : null;
                    return { sets, deletedIds, meta: activeId ? { id: activeId } : null, workspace: null };
                }
                if (raw.workspace || raw.meta || raw.deletedIds) {
                    return {
                        sets: [],
                        deletedIds,
                        meta: raw.meta || (raw.activeSetId ? { id: raw.activeSetId } : null),
                        workspace: raw.workspace ? normalizeWaWorkspace(raw.workspace) : null
                    };
                }
                return null;
            },
            buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
                const ws = normalizeWaWorkspace(workspace);
                if (useToolSetsTable) {
                    return {
                        currentPresetId: meta?.id || null,
                        workspace: ws,
                        meta: meta || null,
                        activeSetId: meta?.id || null,
                        deletedIds: deletedIds || {},
                        v: 2
                    };
                }
                const cleanSets = (Array.isArray(sets) ? sets : []).map((s) => ({ ...s, ...normalizeWaWorkspace(s) }));
                return {
                    presets: cleanSets.map((s) => ({
                        id: s.id,
                        name: s.title || 'Untitled Preset',
                        content: s.content || '',
                        images: (s.images || []).filter((img) => typeof img === 'string' && !img.startsWith('data:')),
                        updatedAt: s.updatedAt || Date.now()
                    })),
                    currentPresetId: meta?.id || null,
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
                    cleanupOrphanedWaMedia(collectWaMediaUrls(rec?.images), id);
                }
            }
        });
    }

    function saveWords() {
        if (!_waIsHydrating && _waSetsLib) {
            _waSetsLib.markDirty({ syncBar: true });
        }
    }

    // ==================== STARTER PACKS & BULK IMPORT ====================
    function renderStarterPacks() {
        const container = document.getElementById('starter-packs-pills');
        if (!container) return;
        container.innerHTML = '';
        STARTER_PACKS.forEach((pack) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn-chunky bg-card text-ink rounded-lg px-2.5 py-1 text-[11px] hover:bg-blue hover:text-on-blue transition-colors';
            btn.textContent = pack.label;
            btn.onclick = () => {
                if (wordInput) {
                    wordInput.value = pack.content;
                    saveWords();
                }
                showToast(`Loaded "${pack.label}" pack!`, 'success', 1800);
                parseAndLoadRounds();
            };
            container.appendChild(btn);
        });
    }

    window.formatWordInput = function (mode) {
        if (!wordInput) return;
        const lines = wordInput.value
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean);
        if (lines.length === 0) return;

        let nextLines = lines;
        if (mode === 'letters') {
            nextLines = lines.map((line) => {
                const raw = line.replace(/,/g, '').replace(/\s+/g, '');
                return Array.from(raw)
                    .map((ch) => (/[a-zA-Z]/.test(ch) ? ch.toUpperCase() : ch))
                    .join(',');
            });
            showToast('Split all lines into letters', 'info', 1600);
        } else if (mode === 'words') {
            nextLines = lines.map((line) =>
                line
                    .split(/[\s,]+/)
                    .map((w) => w.trim())
                    .filter(Boolean)
                    .join(',')
            );
            showToast('Split all lines into word tokens', 'info', 1600);
        } else if (mode === 'shuffle') {
            nextLines = lines.map((line) => {
                const tokens = line.split(',').map((t) => t.trim()).filter(Boolean);
                for (let i = tokens.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [tokens[i], tokens[j]] = [tokens[j], tokens[i]];
                }
                return tokens.join(',');
            });
            showToast('Shuffled tokens on each line', 'info', 1600);
        }
        wordInput.value = nextLines.join('\n');
        saveWords();
    };

    window.openBulkImportModal = function () {
        if (!window.KlassKitBulkImport) {
            showToast('Paste List is unavailable', 'error');
            return;
        }
        const modal = window.KlassKitBulkImport.create({
            id: 'word-animator-bulk-import',
            title: 'Paste Rounds',
            subtitle: 'Paste words, sentences, or comma-separated lists',
            accentColor: 'orange',
            unitLabel: 'round',
            unitLabelPlural: 'rounds',
            guideItems: [
                { label: 'Letters', syntax: 'APPLE', color: 'blue', desc: 'Auto-splits to A,P,P,L,E when "Split single words into letters" is checked' },
                { label: 'Sentence', syntax: 'The cat sat', color: 'green', desc: 'Splits spaces into The,cat,sat' },
                { label: 'Comma List', syntax: 'A,P,P,L,E', color: 'orange', desc: 'Comma-separated words kept as-is' }
            ],
            tips: ['Put one round per line. Empty lines are ignored.'],
            placeholder: 'APPLE\nBANANA\nThe cat sat on the mat',
            template: 'APPLE\nBANANA\nGIRAFFE\nThe cat sat on the mat',
            options: [
                { id: 'splitLetters', label: 'Split single words into letters (APPLE → A,P,P,L,E)', defaultChecked: true },
                { id: 'replaceExisting', label: 'Replace current rounds (uncheck to append)', defaultChecked: true }
            ],
            parse(text) {
                const lines = String(text || '')
                    .split('\n')
                    .map((l) => l.trim())
                    .filter(Boolean);
                return {
                    items: lines,
                    warnings: [],
                    badges: lines.length ? [{ label: `${lines.length} rounds ready`, colorClass: 'bg-green/15 text-green border-green/35' }] : []
                };
            },
            onImport(result, optionValues) {
                const splitLetters = Boolean(optionValues.splitLetters);
                const replace = Boolean(optionValues.replaceExisting);
                const formatted = result.items.map((line) => {
                    if (line.includes(',')) return line;
                    if (line.includes(' ')) {
                        return line.split(/\s+/).filter(Boolean).join(',');
                    }
                    if (splitLetters) {
                        return Array.from(line)
                            .map((ch) => (/[a-zA-Z]/.test(ch) ? ch.toUpperCase() : ch))
                            .join(',');
                    }
                    return line;
                });
                const joined = formatted.join('\n');
                if (wordInput) {
                    wordInput.value = replace || !wordInput.value.trim() ? joined : `${wordInput.value.trim()}\n${joined}`;
                    saveWords();
                }
                showToast(`Imported ${formatted.length} rounds`, 'success');
                parseAndLoadRounds();
            }
        });
        modal.open();
    };

    // ==================== IMAGES (Upload + URL + Delete) ====================
    window.handleImageUpload = async function (files) {
        if (!files || files.length === 0) return;
        const user = typeof getCloudUser === 'function' ? await getCloudUser() : null;
        const canUpload = Boolean(user) && (typeof isSandbox !== 'function' || !isSandbox());
        showToast(canUpload ? 'Uploading images...' : 'Adding images...', 'info', 1800);

        for (const file of files) {
            try {
                if (window.KlassKitMediaInput && typeof window.KlassKitMediaInput.uploadFile === 'function') {
                    const url = await window.KlassKitMediaInput.uploadFile(file, {
                        toolId: 'word-animator',
                        setId: currentPresetId || 'workspace'
                    });
                    uploadedImages.push(url);
                } else if (canUpload && typeof uploadMedia === 'function') {
                    const url = await uploadMedia(file, 'word-animator', currentPresetId || 'workspace');
                    uploadedImages.push(url);
                } else {
                    const dataUrl = await new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = (e) => resolve(e.target.result);
                        reader.onerror = reject;
                        reader.readAsDataURL(file);
                    });
                    uploadedImages.push(dataUrl);
                }
            } catch (e) {
                console.error('Image upload failed:', e);
                showToast('Upload failed: ' + e.message, 'error');
            }
        }
        renderImageThumbs();
        const inputEl = document.getElementById('img-upload');
        if (inputEl) inputEl.value = '';
        saveWords();
    };

    window.pickImagesFromLibrary = async function () {
        if (!window.KlassKitMediaInput || typeof window.KlassKitMediaInput.pickFromLibrary !== 'function') return;
        try {
            const picked = await window.KlassKitMediaInput.pickFromLibrary({
                title: 'Add Bouncing Images',
                multiple: true
            });
            const refs = Array.isArray(picked) ? picked : (picked ? [picked] : []);
            if (refs.length === 0) return;
            const resolved = await resolvePresetImages(refs);
            uploadedImages.push(...resolved);
            renderImageThumbs();
            saveWords();
            showToast(`Added ${refs.length} image${refs.length > 1 ? 's' : ''} from Picture Library!`, 'success', 1500);
        } catch (e) {
            showToast(e?.message || 'Could not open Picture Library', 'error');
        }
    };

    window.addImageByUrl = async function () {
        if (!window.KlassKitMediaInput || typeof window.KlassKitMediaInput.promptImageUrl !== 'function') {
            const url = window.prompt('Paste an image link (https://...):');
            if (url && url.trim()) {
                uploadedImages.push(url.trim());
                renderImageThumbs();
                saveWords();
            }
            return;
        }
        const url = await window.KlassKitMediaInput.promptImageUrl({
            title: 'Add Bouncing Image Link',
            toolId: 'word-animator',
            setId: currentPresetId || 'workspace'
        });
        if (url) {
            uploadedImages.push(url);
            renderImageThumbs();
            saveWords();
            showToast('Image added!', 'success', 1500);
        }
    };

    window.removeImageAt = function (idx) {
        const removed = uploadedImages.splice(idx, 1);
        renderImageThumbs();
        saveWords();
        cleanupOrphanedWaMedia(collectWaMediaUrls(removed), null);
    };

    window.clearImages = function () {
        const oldUrls = collectWaMediaUrls(uploadedImages);
        uploadedImages = [];
        renderImageThumbs();
        saveWords();
        cleanupOrphanedWaMedia(oldUrls, null);
    };

    function renderImageThumbs() {
        const container = document.getElementById('img-thumb-container');
        const count = document.getElementById('img-count');
        const clearBtn = document.getElementById('clear-img-btn');
        if (!container) return;
        container.innerHTML = '';
        if (uploadedImages.length === 0) {
            container.classList.add('hidden');
            clearBtn?.classList.add('hidden');
            if (count) count.textContent = '0 images';
            return;
        }
        container.classList.remove('hidden');
        clearBtn?.classList.remove('hidden');
        if (count) count.textContent = `${uploadedImages.length} image${uploadedImages.length > 1 ? 's' : ''}`;
        uploadedImages.forEach((url, idx) => {
            const card = document.createElement('div');
            card.className = 'img-thumb-card';
            const img = document.createElement('img');
            if (window.KlassKitMediaInput && typeof window.KlassKitMediaInput.applyImgSrc === 'function') {
                window.KlassKitMediaInput.applyImgSrc(img, url);
            } else {
                img.src = url;
            }
            img.alt = `Uploaded image ${idx + 1}`;
            const rm = document.createElement('button');
            rm.type = 'button';
            rm.className = 'img-thumb-remove';
            rm.title = 'Remove image';
            rm.textContent = '×';
            rm.onclick = () => window.removeImageAt(idx);
            card.appendChild(img);
            card.appendChild(rm);
            container.appendChild(card);
        });
    }

    // ==================== SETTINGS & SPEED ====================
    window.updatePhysicsSetting = function () {
        const el = document.getElementById('collision-toggle');
        collisionsEnabled = el ? el.checked : true;
        localStorage.setItem(LS_KEY_PHYSICS, String(collisionsEnabled));
    };

    window.updateClassroomSettings = function () {
        classroomSettings.autoSpeak = Boolean(document.getElementById('autospeak-toggle')?.checked);
        classroomSettings.bounceSfx = Boolean(document.getElementById('bounce-sfx-toggle')?.checked);
        classroomSettings.motionStyle = document.getElementById('motion-style-select')?.value || 'bounce';
        classroomSettings.timerDuration = parseInt(document.getElementById('timer-duration-select')?.value || '0', 10) || 0;
        localStorage.setItem(LS_KEY_SETTINGS, JSON.stringify(classroomSettings));
    };

    function loadSettings() {
        const savedPhysics = localStorage.getItem(LS_KEY_PHYSICS);
        if (savedPhysics !== null) {
            collisionsEnabled = savedPhysics === 'true';
            const colEl = document.getElementById('collision-toggle');
            if (colEl) colEl.checked = collisionsEnabled;
        }
        try {
            const raw = localStorage.getItem(LS_KEY_SETTINGS);
            if (raw) {
                const parsed = JSON.parse(raw);
                classroomSettings = { ...classroomSettings, ...parsed };
            }
        } catch (_) {}
        const asEl = document.getElementById('autospeak-toggle');
        const bsEl = document.getElementById('bounce-sfx-toggle');
        const msEl = document.getElementById('motion-style-select');
        const tdEl = document.getElementById('timer-duration-select');
        if (asEl) asEl.checked = classroomSettings.autoSpeak;
        if (bsEl) bsEl.checked = classroomSettings.bounceSfx;
        if (msEl) msEl.value = classroomSettings.motionStyle;
        if (tdEl) tdEl.value = String(classroomSettings.timerDuration);
    }

    window.updateSpeed = function (val) {
        const v = parseFloat(val);
        if (Number.isNaN(v)) return;
        globalSpeedMultiplier = Math.max(0.1, Math.min(50, v));
        const slider = document.getElementById('speed-slider');
        const num = document.getElementById('speed-number');
        const disp = document.getElementById('speed-display');
        if (slider && Math.abs(parseFloat(slider.value) - globalSpeedMultiplier) > 0.01) slider.value = globalSpeedMultiplier;
        if (num && Math.abs(parseFloat(num.value) - globalSpeedMultiplier) > 0.01) num.value = globalSpeedMultiplier;
        if (disp) disp.textContent = globalSpeedMultiplier.toFixed(1) + 'x';
    };

    window.adjustSpeed = function (delta) {
        window.updateSpeed(globalSpeedMultiplier + delta);
    };

    // ==================== ROUND TIMER & TTS ====================
    function formatSeconds(sec) {
        const s = Math.max(0, Math.floor(sec));
        const m = Math.floor(s / 60);
        const rem = s % 60;
        return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    }

    function stopRoundTimer() {
        if (timerIntervalId) {
            clearInterval(timerIntervalId);
            timerIntervalId = null;
        }
    }

    function startRoundTimer() {
        stopRoundTimer();
        const badge = document.getElementById('timer-badge');
        const disp = document.getElementById('timer-display');
        if (!classroomSettings.timerDuration || classroomSettings.timerDuration <= 0) {
            badge?.classList.add('hidden');
            badge?.classList.remove('inline-flex');
            timerRemaining = 0;
            return;
        }
        timerRemaining = classroomSettings.timerDuration;
        if (disp) disp.textContent = formatSeconds(timerRemaining);
        badge?.classList.remove('hidden');
        badge?.classList.add('inline-flex');

        timerIntervalId = setInterval(() => {
            if (isFrozen || isRevealed) return;
            timerRemaining = Math.max(0, timerRemaining - 1);
            if (disp) disp.textContent = formatSeconds(timerRemaining);
            broadcastState({ immediate: true });
            if (timerRemaining === 0) {
                stopRoundTimer();
                AudioFX.timerEnd();
                showToast("Time's up!", 'warning', 2000);
            }
        }, 1000);
    }

    window.speakCurrentRound = function () {
        if (currentRoundIndex < 0 || !roundsData[currentRoundIndex]) return;
        const tokens = roundsData[currentRoundIndex];
        if (!tokens || tokens.length === 0) return;
        if (!('speechSynthesis' in window)) {
            showToast('Text-to-Speech not supported in this browser', 'warning');
            return;
        }
        // Smart join: if most tokens are single characters (A,P,P,L,E), speak as one word "APPLE".
        const singleCharCount = tokens.filter((t) => Array.from(t).length === 1).length;
        const phrase = singleCharCount >= Math.ceil(tokens.length * 0.7) ? tokens.join('') : tokens.join(' ');
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(phrase);
        utter.lang = 'en-US';
        utter.rate = 0.92;
        window.speechSynthesis.speak(utter);
    };

    // ==================== PHYSICS & BOUNCING WORD ====================
    class BouncingWord {
        constructor(text, containerWidth, containerHeight, imgSrc = null) {
            this.element = document.createElement('div');
            this.isImage = Boolean(imgSrc);
            const initialRotate = classroomSettings.motionStyle === 'float' ? 0 : Math.floor(Math.random() * 20) - 10;

            if (this.isImage) {
                this.imageSrc = imgSrc;
                const img = document.createElement('img');
                img.src = imgSrc;
                img.draggable = false;
                img.style.width = '100%';
                img.style.height = '100%';
                img.style.objectFit = 'contain';
                this.element.appendChild(img);
                this.element.className = 'bouncing-img flex items-center justify-center';
                this.element.style.width = '100px';
                this.element.style.height = '100px';
            } else {
                this.element.textContent = text;
                this.colorClass = COLORS[Math.floor(Math.random() * COLORS.length)];
                this.sizeClass = FONT_SIZES[Math.floor(Math.random() * FONT_SIZES.length)];
                this.element.className = `moving-word font-heading font-black ${this.colorClass} ${this.sizeClass}`;
            }
            this.element.style.opacity = '0';

            document.getElementById('word-display').appendChild(this.element);

            this.width = this.element.offsetWidth || 80;
            this.height = this.element.offsetHeight || 80;
            this.mass = Math.max(1, (this.width * this.height) / 500);

            this.x = Math.random() * Math.max(1, containerWidth - this.width);
            this.y = Math.random() * Math.max(1, containerHeight - this.height);
            this.targetX = 0;
            this.targetY = 0;

            const angle = Math.random() * Math.PI * 2;
            const baseVel = classroomSettings.motionStyle === 'float' ? 0.65 : 1;
            this.vx = Math.cos(angle) * baseVel;
            this.vy = Math.sin(angle) * baseVel;

            this.currentRotation = initialRotate;
            this.angularVelocity = classroomSettings.motionStyle === 'chaos'
                ? (Math.random() - 0.5) * 6
                : classroomSettings.motionStyle === 'float'
                    ? (Math.random() - 0.5) * 0.4
                    : (Math.random() - 0.5) * 2;
            this.scale = 1;
            this.targetScale = 1;

            this.updatePosition();
            requestAnimationFrame(() => {
                this.element.style.opacity = '1';
            });
        }

        get center() {
            return { x: this.x + this.width / 2, y: this.y + this.height / 2 };
        }

        update(containerWidth, containerHeight) {
            if (isRevealed) {
                this.x += (this.targetX - this.x) * revealEase;
                this.y += (this.targetY - this.y) * revealEase;
                this.currentRotation += (0 - this.currentRotation) * revealEase;
                this.scale += (this.targetScale - this.scale) * revealEase;
            } else if (!isFrozen) {
                this.x += this.vx * globalSpeedMultiplier;
                this.y += this.vy * globalSpeedMultiplier;
                const spinFactor = classroomSettings.motionStyle === 'chaos' ? 1.1 : classroomSettings.motionStyle === 'float' ? 0.15 : 0.5;
                this.currentRotation += this.angularVelocity * (globalSpeedMultiplier * spinFactor);
                if (classroomSettings.motionStyle !== 'chaos') {
                    this.angularVelocity *= 0.99;
                }

                if (this.x <= 0) {
                    this.x = 0;
                    this.vx = Math.abs(this.vx);
                    this.onBounce('wall');
                } else if (this.x + this.width >= containerWidth) {
                    this.x = Math.max(0, containerWidth - this.width);
                    this.vx = -Math.abs(this.vx);
                    this.onBounce('wall');
                }

                if (this.y <= 0) {
                    this.y = 0;
                    this.vy = Math.abs(this.vy);
                    this.onBounce('wall');
                } else if (this.y + this.height >= containerHeight) {
                    this.y = Math.max(0, containerHeight - this.height);
                    this.vy = -Math.abs(this.vy);
                    this.onBounce('wall');
                }

                this.scale += (1 - this.scale) * 0.15;
            } else {
                this.scale += (1 - this.scale) * 0.15;
            }
            this.updatePosition();
        }

        onBounce(type) {
            this.scale = 0.88;
            if (classroomSettings.motionStyle !== 'float') {
                this.angularVelocity += (Math.random() - 0.5) * 4;
            }
            if (type === 'wall' && classroomSettings.bounceSfx) {
                AudioFX.bounce();
            }
        }

        updatePosition() {
            this.element.style.transform = `translate(${this.x}px, ${this.y}px) rotate(${this.currentRotation}deg) scale(${this.scale})`;
        }
    }

    function handleCollisions() {
        if (isRevealed || isFrozen || !collisionsEnabled) return;
        for (let i = 0; i < activeBouncingWords.length; i++) {
            for (let j = i + 1; j < activeBouncingWords.length; j++) {
                const b1 = activeBouncingWords[i];
                const b2 = activeBouncingWords[j];

                const dx = b2.center.x - b1.center.x;
                const dy = b2.center.y - b1.center.y;
                const combinedHalfWidth = (b1.width + b2.width) / 2;
                const combinedHalfHeight = (b1.height + b2.height) / 2;
                const overlapX = combinedHalfWidth - Math.abs(dx);
                const overlapY = combinedHalfHeight - Math.abs(dy);

                if (overlapX > 0 && overlapY > 0) {
                    let nx, ny, overlap;
                    if (overlapX < overlapY) {
                        overlap = overlapX;
                        nx = dx > 0 ? 1 : -1;
                        ny = 0;
                    } else {
                        overlap = overlapY;
                        nx = 0;
                        ny = dy > 0 ? 1 : -1;
                    }

                    const totalMass = b1.mass + b2.mass;
                    const m1Ratio = b2.mass / totalMass;
                    const m2Ratio = b1.mass / totalMass;

                    b1.x -= nx * overlap * m1Ratio;
                    b1.y -= ny * overlap * m1Ratio;
                    b2.x += nx * overlap * m2Ratio;
                    b2.y += ny * overlap * m2Ratio;

                    const rvx = b2.vx - b1.vx;
                    const rvy = b2.vy - b1.vy;
                    const velAlongNormal = rvx * nx + rvy * ny;
                    if (velAlongNormal > 0) continue;

                    const e = 0.95;
                    let jImpulse = -(1 + e) * velAlongNormal;
                    jImpulse /= 1 / b1.mass + 1 / b2.mass;

                    const impulseX = jImpulse * nx;
                    const impulseY = jImpulse * ny;

                    b1.vx -= (1 / b1.mass) * impulseX;
                    b1.vy -= (1 / b1.mass) * impulseY;
                    b2.vx += (1 / b2.mass) * impulseX;
                    b2.vy += (1 / b2.mass) * impulseY;

                    const tangentX = -ny;
                    const tangentY = nx;
                    const tanVel = rvx * tangentX + rvy * tangentY;
                    b1.angularVelocity -= tanVel * 0.1;
                    b2.angularVelocity += tanVel * 0.1;

                    b1.onBounce('word');
                    b2.onBounce('word');
                }
            }
        }
    }

    function calculateRevealPositions() {
        const container = document.getElementById('word-display');
        if (!container) return;
        const containerW = container.clientWidth;
        const containerH = container.clientHeight;
        const gap = 16;

        let currentLine = [];
        const allLines = [];
        let currentLineWidth = 0;
        const maxLineWidth = containerW * 0.85;

        activeBouncingWords.forEach((wordObj) => {
            if (currentLineWidth + wordObj.width > maxLineWidth && currentLine.length > 0) {
                allLines.push({ words: currentLine, width: currentLineWidth - gap });
                currentLine = [];
                currentLineWidth = 0;
            }
            currentLine.push(wordObj);
            currentLineWidth += wordObj.width + gap;
        });
        if (currentLine.length > 0) allLines.push({ words: currentLine, width: currentLineWidth - gap });

        const maxLineHeight = activeBouncingWords.reduce((max, w) => Math.max(max, w.height), 0);
        const totalBlockHeight = allLines.length * maxLineHeight + Math.max(0, allLines.length - 1) * gap;
        let startY = Math.max(24, (containerH - totalBlockHeight) / 2);

        // Adaptive scale if many lines exceed container height
        const fitScale = totalBlockHeight > containerH * 0.72 ? Math.max(0.55, (containerH * 0.72) / totalBlockHeight) : 1;

        allLines.forEach((line) => {
            let startX = (containerW - line.width) / 2;
            line.words.forEach((wordObj) => {
                wordObj.targetX = startX;
                wordObj.targetY = startY;
                wordObj.targetScale = fitScale;
                startX += wordObj.width + gap;
            });
            startY += maxLineHeight + gap;
        });
    }

    window.revealWord = function () {
        if (activeBouncingWords.length === 0) return;

        const measureGhost = (text) => {
            const span = document.createElement('div');
            span.textContent = text;
            span.className = `moving-word font-heading font-black ${UNIFIED_SIZE_CLASS}`;
            span.style.visibility = 'hidden';
            span.style.position = 'absolute';
            document.body.appendChild(span);
            const w = span.offsetWidth;
            const h = span.offsetHeight;
            document.body.removeChild(span);
            return { w, h };
        };

        activeBouncingWords.forEach((word) => {
            if (word.isImage) return;
            const dim = measureGhost(word.element.textContent);
            word.width = dim.w;
            word.height = dim.h;
            word.element.className = `moving-word font-heading font-black ${word.colorClass || 'text-ink'} ${UNIFIED_SIZE_CLASS}`;
        });

        isRevealed = true;
        isFrozen = false;
        isAligned = false;
        stopRoundTimer();
        calculateRevealPositions();
        broadcastState({ immediate: true });
        AudioFX.reveal();

        if (classroomSettings.autoSpeak) {
            window.speakCurrentRound();
        }

        if (typeof confetti === 'function') {
            confetti({ particleCount: 40, spread: 60, origin: { y: 0.7 } });
        }

        document.getElementById('reveal-btn')?.classList.add('hidden');
        document.getElementById('skip-btn')?.classList.add('hidden');
        document.getElementById('freeze-btn')?.classList.add('hidden');
        document.getElementById('align-btn')?.classList.add('hidden');
        document.getElementById('scramble-btn')?.classList.remove('hidden');
        document.getElementById('next-round-btn')?.classList.remove('hidden');
        document.getElementById('speed-control-display')?.classList.add('opacity-50', 'pointer-events-none');
    };

    window.rescrambleRound = function () {
        if (currentRoundIndex < 0) return;
        loadRound(currentRoundIndex);
    };

    function gameLoop() {
        const container = document.getElementById('word-display');
        if (!container) return;
        const w = container.clientWidth;
        const h = container.clientHeight;

        handleCollisions();
        activeBouncingWords.forEach((word) => word.update(w, h));
        broadcastState();
        animationFrameId = requestAnimationFrame(gameLoop);
    }

    function loadRound(index) {
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        const display = document.getElementById('word-display');
        if (!display) return;
        display.querySelectorAll('.moving-word, .bouncing-img').forEach((el) => el.remove());
        document.getElementById('readyOverlay')?.classList.add('hidden');
        activeBouncingWords = [];
        if (!roundsData.length && !uploadedImages.length) return;

        let nextIndex = index;
        if (roundsData.length && nextIndex >= roundsData.length) nextIndex = 0;
        currentRoundIndex = nextIndex;

        const words = roundsData[currentRoundIndex] || [];
        isRevealed = false;
        isFrozen = false;
        isAligned = false;

        document.getElementById('reveal-btn')?.classList.remove('hidden');
        document.getElementById('skip-btn')?.classList.remove('hidden');
        document.getElementById('prev-round-btn')?.classList.remove('hidden');
        document.getElementById('speak-btn')?.classList.remove('hidden');
        document.getElementById('freeze-btn')?.classList.remove('hidden');
        document.getElementById('align-btn')?.classList.add('hidden');
        document.getElementById('scramble-btn')?.classList.add('hidden');
        document.getElementById('next-round-btn')?.classList.add('hidden');
        document.getElementById('speed-control-display')?.classList.remove('opacity-50', 'pointer-events-none');

        const freezeBtn = document.getElementById('freeze-btn');
        if (freezeBtn) {
            freezeBtn.innerHTML = '<i data-lucide="pause" class="w-5 h-5"></i><span>FREEZE</span>';
            freezeBtn.classList.remove('text-orange-ink');
            freezeBtn.classList.add('text-blue-ink');
        }

        const status = document.getElementById('round-counter');
        const totalRounds = Math.max(1, roundsData.length);
        if (status) {
            status.innerHTML = `ROUND <span class="text-blue-ink font-black text-sm px-1.5 py-0.5 bg-blue/15 rounded-md">${currentRoundIndex + 1}</span> / ${totalRounds}`;
        }

        words.forEach((text) => {
            activeBouncingWords.push(new BouncingWord(text, display.clientWidth, display.clientHeight));
        });
        uploadedImages.forEach((url) => {
            activeBouncingWords.push(new BouncingWord(null, display.clientWidth, display.clientHeight, url));
        });

        AudioFX.start();
        startRoundTimer();
        refreshIcons();
        broadcastFullState();
        gameLoop();
    }

    window.parseAndLoadRounds = function () {
        const input = wordInput ? wordInput.value : '';
        const lines = input.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);
        roundsData = lines
            .map((line) => line.split(',').map((w) => w.trim()).filter((w) => w.length > 0))
            .filter((r) => r.length > 0);

        if (!roundsData.length && uploadedImages.length > 0) {
            roundsData = [[]];
        }
        if (!roundsData.length && !uploadedImages.length) {
            showToast('Add at least one word or image first!', 'warning');
            return;
        }

        toggleControlPanel(true);
        currentRoundIndex = -1;
        window.loadNextRound();
    };

    window.loadNextRound = function () {
        if (!roundsData.length && !uploadedImages.length) return;
        loadRound(currentRoundIndex + 1);
    };

    window.loadPreviousRound = function () {
        if (!roundsData.length && !uploadedImages.length) return;
        let prevIndex = currentRoundIndex - 1;
        if (prevIndex < 0) prevIndex = Math.max(0, roundsData.length - 1);
        loadRound(prevIndex);
    };

    window.toggleFreeze = function () {
        if (isRevealed || activeBouncingWords.length === 0) return;
        isFrozen = !isFrozen;
        AudioFX.freeze();
        broadcastState({ immediate: true });
        const btn = document.getElementById('freeze-btn');
        const alignBtn = document.getElementById('align-btn');
        if (isFrozen) {
            if (btn) {
                btn.innerHTML = '<i data-lucide="play" class="w-5 h-5"></i><span>RESUME</span>';
                btn.classList.remove('text-blue-ink');
                btn.classList.add('text-orange-ink');
            }
            alignBtn?.classList.remove('hidden');
        } else {
            if (btn) {
                btn.innerHTML = '<i data-lucide="pause" class="w-5 h-5"></i><span>FREEZE</span>';
                btn.classList.remove('text-orange-ink');
                btn.classList.add('text-blue-ink');
            }
            alignBtn?.classList.add('hidden');
            isAligned = false;
        }
        refreshIcons();
    };

    window.toggleAlign = function () {
        if (!isFrozen || isRevealed) return;
        isAligned = !isAligned;
        broadcastState({ immediate: true });
        activeBouncingWords.forEach((word) => {
            if (isAligned) {
                word.savedRotation = word.currentRotation;
                word.currentRotation = 0;
                word.angularVelocity = 0;
            } else {
                word.currentRotation = word.savedRotation ?? word.currentRotation;
            }
        });
        const btn = document.getElementById('align-btn');
        if (btn) {
            btn.innerHTML = isAligned
                ? '<i data-lucide="rotate-3d" class="w-5 h-5"></i><span>ROTATE</span>'
                : '<i data-lucide="align-center" class="w-5 h-5"></i><span>ALIGN</span>';
        }
        refreshIcons();
    };

    // ==================== SETUP DRAWER ====================
    window.toggleControlPanel = function (forceHide = false) {
        const controls = document.getElementById('controls');
        const backdrop = document.getElementById('drawerBackdrop');
        if (!controls) return;
        const isCollapsed = controls.classList.contains('is-collapsed');
        const shouldHide = forceHide || !isCollapsed;

        if (shouldHide) {
            controls.classList.add('is-collapsed');
            backdrop?.classList.add('hidden');
        } else {
            controls.classList.remove('is-collapsed');
            backdrop?.classList.remove('hidden');
        }
    };

    window.addEventListener('resize', () => {
        if (isRevealed) calculateRevealPositions();
    });

    // ==================== KEYBOARD SHORTCUTS ====================
    document.addEventListener('keydown', (e) => {
        if (IS_PLAYER_WINDOW) return;
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
        if (document.querySelector('.kk-modal-backdrop, [role="dialog"]')) return;

        if (e.key === 'f' || e.key === 'F') {
            e.preventDefault();
            window.toggleFullscreen();
        } else if (e.key === ' ' && activeBouncingWords.length > 0 && !isRevealed) {
            e.preventDefault();
            window.toggleFreeze();
        } else if ((e.key === 'Enter' || e.key === 'r' || e.key === 'R') && activeBouncingWords.length > 0 && !isRevealed) {
            e.preventDefault();
            window.revealWord();
        } else if (e.key === 'ArrowRight' || e.key === 'n' || e.key === 'N') {
            if (activeBouncingWords.length > 0) {
                e.preventDefault();
                window.loadNextRound();
            }
        } else if (e.key === 'ArrowLeft' || e.key === 'p' || e.key === 'P') {
            if (activeBouncingWords.length > 0) {
                e.preventDefault();
                window.loadPreviousRound();
            }
        } else if ((e.key === 's' || e.key === 'S') && activeBouncingWords.length > 0) {
            e.preventDefault();
            window.speakCurrentRound();
        }
    });

    // ==================== INIT ====================
    async function init() {
        if (IS_PLAYER_WINDOW) {
            document.documentElement.classList.add('player-mode');
            document.title = 'Student View | Word Animator';
            document.getElementById('player-toolbar')?.classList.remove('hidden');
            loadTheme();

            const loadingEl = document.createElement('div');
            loadingEl.id = 'player-loading';
            loadingEl.className = 'fixed top-4 right-4 z-[9999] flex items-center gap-2 px-4 py-2 bg-card border-2 border-line rounded-full shadow-hard-sm';
            loadingEl.innerHTML = `
                <svg class="w-4 h-4 text-blue animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M12 2a10 10 0 1 0 10 10"/></svg>
                <span class="font-heading font-bold text-xs text-ink-muted uppercase tracking-widest">Connecting to teacher...</span>`;
            document.body.appendChild(loadingEl);
            window._playerLoadingEl = loadingEl;

            const ping = () => bc?.postMessage({ type: 'player-ready' });
            ping();
            window._playerRetryInterval = setInterval(ping, 2000);
            refreshIcons();
            return;
        }

        if (typeof requireAuth === 'function') {
            await requireAuth();
        }

        loadTheme();
        loadSettings();
        renderStarterPacks();

        // Sync SFX icon on boot
        const sfxSlot = document.getElementById('sfxIconSlot');
        if (sfxSlot && sfxMuted) {
            sfxSlot.innerHTML = '<i data-lucide="volume-x" class="w-4 h-4 text-ink-muted"></i>';
        }

        await initDB();
        _waSetsLib = createWaSetsLibrary();
        if (_waSetsLib) {
            const boot = _waSetsLib.initLocal();
            if (boot && boot.workspace) {
                applyWaWorkspace(boot.workspace);
            } else if (boot && boot.activeSet) {
                applyWaWorkspace(boot.activeSet);
            }
            await _waSetsLib.runLegacyImport();
            _waSetsLib.renderBar();
            await _waSetsLib.syncFromCloud();
        }

        wordInput?.addEventListener('input', () => saveWords());
        window.updateSpeed(document.getElementById('speed-slider')?.value || 1.5);
        refreshIcons();

        if (bc) {
            bc.onmessage = (evt) => {
                if (evt.data?.type === 'player-ready') broadcastFullState();
            };
        }

        document.getElementById('btn-open-player')?.addEventListener('click', () => {
            if (window.KlassKitStudentView) {
                window.KlassKitStudentView.broadcast({
                    appId: 'wordanimator',
                    appTitle: 'Word Animator',
                    url: location.href
                });
                return;
            }
            window.open(
                location.pathname + '?player=1',
                'word-animator-student-view',
                'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no'
            );
        });
    }

    init();
})();
