/* ============================================
   MEMORY BLOCK - Sequencer & Listening Studio
   KlassKit Modernized Modular Script (IDB Preserved)
   ============================================ */

(function () {
    'use strict';

    // --- CONSTANTS & CRITICAL STORAGE KEYS ---
    const DB_NAME = 'MemoryBlockKlassKitDB_V2';
    const DB_VERSION = 2;
    const STORE_NAME = 'settings';
    const IMG_STORE = 'images';
    const LEGACY_MB_IDB_HASH = '0f374bd6';
    const IDB_IMG_PREFIX = 'kk_idb_img:';
    const SOUND_KEY = 'sound_memory-block';
    const HIGHSCORE_KEY = 'highscore_memory-block';

    const ALL_COLORS = {
        pink:   { id: 'pink',   hex: 'var(--color-pink)',   freq: 329.63, label: 'Pink',   cls: 'pad-pink' },
        orange: { id: 'orange', hex: 'var(--color-orange)', freq: 261.63, label: 'Orange', cls: 'pad-orange' },
        green:  { id: 'green',  hex: 'var(--color-green)',  freq: 392.00, label: 'Green',  cls: 'pad-green' },
        blue:   { id: 'blue',   hex: 'var(--color-blue)',   freq: 523.25, label: 'Blue',   cls: 'pad-blue' },
        purple: { id: 'purple', hex: '#a855f7', freq: 587.33, label: 'Purple', cls: 'pad-purple' },
        yellow: { id: 'yellow', hex: '#facc15', freq: 659.25, label: 'Yellow', cls: 'pad-yellow' },
        red:    { id: 'red',    hex: '#ef4444', freq: 440.00, label: 'Red',    cls: 'pad-red' },
        teal:   { id: 'teal',   hex: '#14b8a6', freq: 493.88, label: 'Teal',   cls: 'pad-teal' },
        indigo: { id: 'indigo', hex: '#6366f1', freq: 698.46, label: 'Indigo', cls: 'pad-indigo' }
    };

    const GRIDS = {
        2: ['pink', 'orange', 'green', 'blue'],
        6: ['pink', 'orange', 'green', 'blue', 'purple', 'yellow'],
        3: ['pink', 'orange', 'green', 'blue', 'purple', 'yellow', 'red', 'teal', 'indigo']
    };

    const SPEEDS = {
        slow: 950,
        normal: 680,
        fast: 380
    };

    const LABEL_PRESETS = {
        colors:    ['Pink', 'Orange', 'Green', 'Blue', 'Purple', 'Yellow', 'Red', 'Teal', 'Indigo'],
        animals:   ['Lion', 'Tiger', 'Frog', 'Whale', 'Panda', 'Bee', 'Fox', 'Duck', 'Bear'],
        verbs:     ['Run', 'Jump', 'Clap', 'Swim', 'Sing', 'Dance', 'Read', 'Sleep', 'Draw'],
        classroom: ['Book', 'Pen', 'Desk', 'Bag', 'Ruler', 'Chair', 'Clock', 'Board', 'Glue']
    };

    // --- INDEXEDDB & LEGACY MIGRATION ---
    let dataBase = null;
    let dbInitPromise = null;
    const blobCache = new Map();
    const refToData = new Map();
    const dataToRef = new Map();

    function _hashDbName(str) {
        let h = 0x811c9dc5;
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 0x01000193);
        }
        return (h >>> 0).toString(16).padStart(8, '0');
    }

    async function migrateLegacyMemoryBlockDB(targetDb) {
        try {
            const migFlag = 'kk_mb_idb_migrated_' + targetDb.name;
            if (localStorage.getItem(migFlag) === '1') return;
            if (!indexedDB.databases) return;
            const CLOUD_PREFIX = 'kk_cloud_';
            const isCloudDb = targetDb.name.startsWith(CLOUD_PREFIX);
            const dbs = await indexedDB.databases();
            const legacyInfo = dbs.find((db) => {
                if (!db || !db.name) return false;
                if (isCloudDb) {
                    return db.name.startsWith(CLOUD_PREFIX) &&
                        _hashDbName(db.name.slice(CLOUD_PREFIX.length)) === LEGACY_MB_IDB_HASH;
                }
                return !db.name.startsWith(CLOUD_PREFIX) && _hashDbName(db.name) === LEGACY_MB_IDB_HASH;
            });
            if (!legacyInfo) {
                localStorage.setItem(migFlag, '1');
                return;
            }
            const nativeOpen = window.__kkNativeIdbOpen || indexedDB.open;
            const oldDb = await new Promise((resolve, reject) => {
                const req = nativeOpen.call(indexedDB, legacyInfo.name);
                req.onsuccess = (ev) => resolve(ev.target.result);
                req.onerror = (ev) => reject(ev.target.error);
            });
            const stores = [STORE_NAME, IMG_STORE].filter(
                (s) => oldDb.objectStoreNames.contains(s) && targetDb.objectStoreNames.contains(s)
            );
            for (const storeName of stores) {
                const entries = await new Promise((resolve, reject) => {
                    const tx = oldDb.transaction(storeName, 'readonly');
                    const store = tx.objectStore(storeName);
                    const keysReq = store.getAllKeys();
                    const valsReq = store.getAll();
                    tx.oncomplete = () => {
                        const keys = keysReq.result || [];
                        const vals = valsReq.result || [];
                        resolve(keys.map((k, i) => [k, vals[i]]));
                    };
                    tx.onerror = (ev) => reject(ev.target.error);
                });
                if (entries.length > 0) {
                    await new Promise((resolve, reject) => {
                        const tx = targetDb.transaction(storeName, 'readwrite');
                        const store = tx.objectStore(storeName);
                        for (const [k, v] of entries) {
                            const checkReq = store.getKey(k);
                            checkReq.onsuccess = () => {
                                if (checkReq.result === undefined) store.put(v, k);
                            };
                        }
                        tx.oncomplete = () => resolve();
                        tx.onerror = (ev) => reject(ev.target.error);
                    });
                }
            }
            oldDb.close();
            localStorage.setItem(migFlag, '1');
        } catch (err) {
            console.warn('[MemoryBlock] Legacy DB migration skipped:', err);
        }
    }

    function initDB() {
        if (dbInitPromise) return dbInitPromise;
        dbInitPromise = new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);
            request.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
                if (!db.objectStoreNames.contains(IMG_STORE)) db.createObjectStore(IMG_STORE);
            };
            request.onsuccess = async (e) => {
                dataBase = e.target.result;
                await migrateLegacyMemoryBlockDB(dataBase);
                resolve(dataBase);
            };
            request.onerror = (e) => {
                dbInitPromise = null;
                reject(e.target.error);
            };
        });
        return dbInitPromise;
    }

    async function getImg(url) {
        try {
            const db = await initDB();
            return new Promise((res) => {
                const r = db.transaction(IMG_STORE, 'readonly').objectStore(IMG_STORE).get(url);
                r.onsuccess = () => res(r.result);
                r.onerror = () => res(null);
            });
        } catch (_) {
            return null;
        }
    }

    async function putImg(url, blob) {
        const db = await initDB();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(IMG_STORE, 'readwrite');
            transaction.objectStore(IMG_STORE).put(blob, url);
            transaction.oncomplete = () => resolve();
            transaction.onerror = () => reject(transaction.error || new Error('Image storage failed'));
            transaction.onabort = () => reject(transaction.error || new Error('Image storage aborted'));
        });
    }

    async function externalizeImg(val) {
        if (typeof val !== 'string' || !val.startsWith('data:')) return val || '';
        const existing = dataToRef.get(val);
        if (existing) return existing;
        const ref = IDB_IMG_PREFIX + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
        await putImg(ref, val);
        dataToRef.set(val, ref);
        refToData.set(ref, val);
        return ref;
    }

    async function resolveAndCache(url) {
        if (!url || typeof url !== 'string') return '';
        if (url.startsWith(IDB_IMG_PREFIX)) {
            if (refToData.has(url)) return refToData.get(url);
            const stored = await getImg(url);
            if (typeof stored === 'string' && stored) {
                refToData.set(url, stored);
                dataToRef.set(stored, url);
                return stored;
            }
            return '';
        }
        if (!url.includes('klasskit-media')) {
            if (window.KlassKitMediaInput && typeof window.KlassKitMediaInput.resolveUrl === 'function') {
                return await window.KlassKitMediaInput.resolveUrl(url);
            }
            return url;
        }
        if (blobCache.has(url)) return blobCache.get(url);

        const cachedBlob = await getImg(url);
        if (cachedBlob) {
            const bUrl = URL.createObjectURL(cachedBlob);
            blobCache.set(url, bUrl);
            return bUrl;
        }
        try {
            const signedUrl = typeof window.resolveMediaUrl === 'function' ? await window.resolveMediaUrl(url) : url;
            const resp = await fetch(signedUrl);
            const blob = await resp.blob();
            await putImg(url, blob);
            const bUrl = URL.createObjectURL(blob);
            blobCache.set(url, bUrl);
            return bUrl;
        } catch (_) {
            return url;
        }
    }

    async function saveSettings(settings) {
        const db = await initDB();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([STORE_NAME], 'readwrite');
            transaction.objectStore(STORE_NAME).put(settings, 'current_config');
            transaction.oncomplete = () => resolve();
            transaction.onerror = () => reject(transaction.error);
            transaction.onabort = () => reject(transaction.error);
        });
    }

    async function loadSettings() {
        try {
            const db = await initDB();
            return new Promise((resolve) => {
                const transaction = db.transaction([STORE_NAME], 'readonly');
                const store = transaction.objectStore(STORE_NAME);
                const request = store.get('current_config');
                request.onsuccess = () => resolve(request.result || {});
                request.onerror = () => resolve({});
            });
        } catch (_) {
            return {};
        }
    }

    // --- ZERO-LEAK WEB AUDIO ---
    let audioCtx = null;
    let soundEnabled = localStorage.getItem(SOUND_KEY) !== 'muted';

    function ensureAudioCtx() {
        if (!audioCtx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) audioCtx = new Ctx();
        }
        if (audioCtx && audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }
        return audioCtx;
    }

    function playTone(freq, type = 'sine', duration = 0.28, delay = 0) {
        if (!soundEnabled) return;
        const ctx = ensureAudioCtx();
        if (!ctx) return;
        const startAt = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, startAt);
        gain.gain.setValueAtTime(0, startAt);
        gain.gain.linearRampToValueAtTime(0.16, startAt + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
        };
        osc.start(startAt);
        osc.stop(startAt + duration + 0.03);
    }

    function playGameOverSound() {
        if (!soundEnabled) return;
        playTone(185, 'sawtooth', 0.22, 0);
        playTone(130, 'sawtooth', 0.38, 0.14);
    }

    function playLevelUpSound() {
        if (!soundEnabled) return;
        playTone(523.25, 'triangle', 0.16, 0);
        playTone(659.25, 'triangle', 0.16, 0.09);
        playTone(783.99, 'triangle', 0.26, 0.18);
    }

    // --- STATE ---
    let gridSize = 2; // 2 (2x2), 6 (2x3), 3 (3x3)
    let currentColors = GRIDS[2];
    let playMode = 'classic'; // 'classic' | 'reverse' | 'listen'
    let speedPreset = 'normal'; // 'slow' | 'normal' | 'fast'
    let teamCount = 1;
    let teams = [{ name: 'Solo', score: 0, lives: 2 }];
    let activeTeamIdx = 0;

    let gameSequence = [];
    let userClickedPattern = [];
    let started = false;
    let canClick = false;
    let level = 0;
    let bestScore = parseInt(localStorage.getItem(HIGHSCORE_KEY) || '0', 10) || 0;
    let gameVersion = 0;

    let customData = { 2: {}, 6: {}, 3: {} };
    let draftData = null;
    let draftFiles = {};
    let draftVersion = 0;
    let pendingImages = 0;
    let setsLib = null;
    let bulkImportModal = null;
    let isHydrating = true;

    const els = {
        gameContainer: document.getElementById('game-container'),
        padGrid: document.getElementById('pad-grid'),
        setupModal: document.getElementById('setup-modal'),
        resultModal: document.getElementById('result-modal'),
        setupGrid: document.getElementById('setup-grid'),
        setupModeText: document.getElementById('setup-mode-text'),
        levelTitle: document.getElementById('level-title'),
        playModeBadge: document.getElementById('play-mode-badge'),
        scoreDisplay: document.getElementById('score'),
        bestScoreDisplay: document.getElementById('best-score'),
        turnIndicator: document.getElementById('turn-indicator'),
        turnText: document.getElementById('turn-text'),
        statusText: document.getElementById('status-text'),
        statusBar: document.getElementById('status-bar'),
        startBtn: document.getElementById('start-btn'),
        startBtnLabel: document.getElementById('start-btn-label'),
        replayBtn: document.getElementById('replay-btn'),
        audioOnlyWrap: document.getElementById('audio-only-wrap'),
        audioOnlyToggle: document.getElementById('audio-only-toggle'),
        teamModeSelect: document.getElementById('team-mode-select'),
        teamStrip: document.getElementById('team-strip'),
        soundBtn: document.getElementById('sound-toggle-btn'),
        soundIconSlot: document.getElementById('sound-icon-slot'),
        themeIconSlot: document.getElementById('theme-icon-slot'),
        fullscreenIconSlot: document.getElementById('fullscreen-icon-slot')
    };

    Object.defineProperty(window, '__MB_TEST_STATE__', {
        configurable: true,
        get() {
            return {
                sequence: gameSequence.slice(),
                level,
                score: Math.max(0, level - 1),
                canClick,
                started,
                playMode,
                gridSize,
                teamCount,
                activeTeamIdx
            };
        }
    });

    function refreshIcons() {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }
    }

    function escapeHTML(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // --- WORKSPACE NORMALIZATION ---
    function normalizeGridSize(val) {
        const n = Number(val);
        if (n === 3 || n === 6) return n;
        return 2;
    }

    function normalizeWorkspace(ws) {
        const size = normalizeGridSize(ws?.gridSize);
        const data = ws?.customData && typeof ws.customData === 'object' ? ws.customData : {};
        const hasModeKeys = Boolean(data['2'] || data['3'] || data['6']);
        const modes = hasModeKeys ? data : { [size]: data };
        const clean = JSON.parse(JSON.stringify({
            2: modes[2] || {},
            6: modes[6] || {},
            3: modes[3] || {}
        }));
        return { gridSize: size, customData: clean };
    }

    async function normalizeWorkspaceImages(ws) {
        const normalized = normalizeWorkspace(ws);
        for (const mode of [2, 6, 3]) {
            for (const item of Object.values(normalized.customData[mode])) {
                if (item && typeof item.img === 'string') {
                    item.img = await externalizeImg(item.img);
                }
            }
        }
        return normalized;
    }

    function getWorkspace() {
        return normalizeWorkspace({ gridSize, customData: draftData || customData });
    }

    function legacyCloudFields() {
        const data = normalizeWorkspace({ gridSize, customData }).customData;
        for (const mode of [2, 6, 3]) {
            for (const item of Object.values(data[mode])) {
                item.img = typeof item.img === 'string' && item.img.startsWith('http') ? item.img : '';
            }
        }
        return { gridSize, customData: data };
    }

    function cloudSafeWorkspace(workspace) {
        const data = normalizeWorkspace(workspace);
        for (const mode of [2, 6, 3]) {
            for (const item of Object.values(data.customData[mode])) {
                item.img = typeof item.img === 'string' && item.img.startsWith('http') ? item.img : '';
            }
        }
        return data;
    }

    function syncToCloud() {
        if (isHydrating) return;
        if (setsLib) {
            setsLib.markDirty();
        } else if (typeof window.saveProgress === 'function') {
            if (window.syncTimeout) clearTimeout(window.syncTimeout);
            window.syncTimeout = setTimeout(() => window.saveProgress('memory_block', legacyCloudFields()), 2000);
        }
    }

    async function applyWorkspace(ws, { source } = {}) {
        const previousHydrating = isHydrating;
        isHydrating = true;
        try {
            const normalized = await normalizeWorkspaceImages(ws);
            if (started && normalized.gridSize !== gridSize) {
                gameVersion++;
                started = false;
                canClick = false;
                els.replayBtn.disabled = true;
                els.startBtnLabel.textContent = 'Start Game';
            }
            customData = normalized.customData;
            draftVersion++;
            draftFiles = {};
            draftData = els.setupModal.classList.contains('open') ? normalizeWorkspace({ gridSize: normalized.gridSize, customData }).customData : null;
            setMode(normalized.gridSize);
            if (draftData) {
                renderSetupInputs();
                updateSetupModeText();
            }
            renderGameGrid();
            if (source !== 'initial') await saveSettings(customData);
        } catch (err) {
            console.error('[MemoryBlock] Workspace load error:', err);
            throw err;
        } finally {
            isHydrating = previousHydrating;
        }
    }

    // --- THEME, SOUND & FULLSCREEN ---
    function syncThemeIcon() {
        const isDark = document.documentElement.classList.contains('dark');
        if (els.themeIconSlot) {
            els.themeIconSlot.innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="w-4 h-4 ${isDark ? 'text-orange' : ''}"></i>`;
            refreshIcons();
        }
    }

    function toggleTheme() {
        const nextDark = !document.documentElement.classList.contains('dark');
        if (window.KlassKitTheme && typeof window.KlassKitTheme.applyMode === 'function') {
            window.KlassKitTheme.applyMode(nextDark);
        } else {
            document.documentElement.classList.toggle('dark', nextDark);
        }
        try { localStorage.setItem('theme_memory-block', nextDark ? 'dark' : 'light'); } catch (_) {}
        syncThemeIcon();
    }

    function syncSoundIcon() {
        if (els.soundBtn) els.soundBtn.setAttribute('aria-pressed', String(soundEnabled));
        if (els.soundIconSlot) {
            els.soundIconSlot.innerHTML = `<i data-lucide="${soundEnabled ? 'volume-2' : 'volume-x'}" class="w-4 h-4 ${soundEnabled ? 'text-green-ink' : 'text-ink-muted'}"></i>`;
            refreshIcons();
        }
    }

    function toggleSound() {
        soundEnabled = !soundEnabled;
        try { localStorage.setItem(SOUND_KEY, soundEnabled ? 'unmuted' : 'muted'); } catch (_) {}
        syncSoundIcon();
        if (soundEnabled) playTone(523.25, 'sine', 0.12);
    }

    function syncFullscreenIcon() {
        const isFs = Boolean(document.fullscreenElement || document.body.classList.contains('is-stage-fullscreen'));
        if (els.fullscreenIconSlot) {
            els.fullscreenIconSlot.innerHTML = `<i data-lucide="${isFs ? 'minimize-2' : 'maximize-2'}" class="w-4 h-4"></i>`;
            refreshIcons();
        }
    }

    async function toggleFullscreen() {
        if (document.fullscreenElement) {
            try { await document.exitFullscreen(); } catch (_) {}
            document.body.classList.remove('is-stage-fullscreen');
        } else {
            try {
                await document.documentElement.requestFullscreen();
                document.body.classList.add('is-stage-fullscreen');
            } catch (_) {
                document.body.classList.toggle('is-stage-fullscreen');
            }
        }
        syncFullscreenIcon();
    }

    // --- STAGE MODES & TEAM MANAGEMENT ---
    function setMode(size) {
        const nextSize = normalizeGridSize(size);
        gridSize = nextSize;
        currentColors = GRIDS[gridSize];

        const btnMap = { 2: 'mode-2x2', 6: 'mode-2x3', 3: 'mode-3x3' };
        Object.entries(btnMap).forEach(([sz, id]) => {
            const btn = document.getElementById(id);
            if (btn) btn.classList.toggle('is-active', Number(sz) === gridSize);
        });
        document.querySelectorAll('[data-setup-grid]').forEach((btn) => {
            btn.classList.toggle('is-active', Number(btn.dataset.setupGrid) === gridSize);
        });

        if (started) {
            gameVersion++;
            started = false;
            canClick = false;
            els.replayBtn.disabled = true;
            els.startBtnLabel.textContent = 'Start Game';
            setTurn(false, 'READY', 'Grid changed — press Start Game!');
        }

        renderGameGrid();
        updateSetupModeText();
        syncToCloud();
    }

    function switchSetupGrid(size) {
        setMode(size);
        renderSetupInputs();
    }

    function setPlayMode(mode) {
        if (!['classic', 'reverse', 'listen'].includes(mode)) return;
        playMode = mode;
        document.querySelectorAll('[data-play-mode]').forEach((b) => {
            b.classList.toggle('is-active', b.dataset.playMode === playMode);
        });
        const badgeText = playMode === 'reverse'
            ? 'REVERSE ORDER'
            : playMode === 'listen'
                ? 'LISTEN & TAP'
                : 'Classic Order';
        els.playModeBadge.textContent = badgeText;
        els.playModeBadge.className = playMode === 'reverse'
            ? 'sticker bg-pink text-on-pink px-2.5 py-1 rounded-xl text-xs'
            : playMode === 'listen'
                ? 'sticker bg-blue text-on-blue px-2.5 py-1 rounded-xl text-xs'
                : 'sticker bg-surface-muted text-ink px-2.5 py-1 rounded-xl text-xs';

        els.audioOnlyWrap.classList.toggle('is-hidden', playMode !== 'listen');
    }

    function setSpeed(preset) {
        if (!SPEEDS[preset]) return;
        speedPreset = preset;
        document.querySelectorAll('[data-speed]').forEach((b) => {
            b.classList.toggle('is-active', b.dataset.speed === speedPreset);
        });
    }

    function resetTeamsState() {
        teams = Array.from({ length: teamCount }, (_, i) => ({
            name: teamCount === 1 ? 'Solo' : `Team ${i + 1}`,
            score: 0,
            lives: 2
        }));
        activeTeamIdx = 0;
        renderTeamStrip();
    }

    function setTeamCount(val) {
        const count = Math.min(4, Math.max(1, parseInt(val, 10) || 1));
        teamCount = count;
        if (els.teamModeSelect) els.teamModeSelect.value = String(teamCount);
        resetTeamsState();
    }

    function renderTeamStrip() {
        const show = teamCount > 1;
        els.teamStrip.classList.toggle('is-hidden', !show);
        if (!show) return;
        els.teamStrip.innerHTML = '';

        teams.forEach((team, idx) => {
            const chip = document.createElement('div');
            chip.className = `mb-team-chip ${idx === activeTeamIdx && started ? 'is-active-turn' : ''} ${team.lives <= 0 ? 'is-eliminated' : ''}`;
            const hearts = '♥'.repeat(Math.max(0, team.lives)) + '♡'.repeat(Math.max(0, 2 - team.lives));
            chip.innerHTML = `
                <div class="min-w-0">
                    <div class="font-heading font-bold text-sm truncate">${escapeHTML(team.name)}</div>
                    <div class="text-xs font-bold text-pink tracking-widest">${hearts}</div>
                </div>
                <span class="sticker bg-blue text-on-blue px-2.5 py-0.5 rounded-lg text-xs">${team.score}</span>
            `;
            els.teamStrip.appendChild(chip);
        });
    }

    // --- BOARD RENDERING ---
    function renderGameGrid() {
        els.padGrid.innerHTML = '';
        if (gridSize === 2) {
            els.padGrid.className = 'grid grid-cols-2 grid-rows-2 gap-3 sm:gap-4 w-full max-w-3xl mx-auto flex-1 min-h-0';
        } else if (gridSize === 6) {
            els.padGrid.className = 'grid grid-cols-2 sm:grid-cols-3 sm:grid-rows-2 gap-3 sm:gap-4 w-full max-w-4xl mx-auto flex-1 min-h-0';
        } else {
            els.padGrid.className = 'grid grid-cols-3 grid-rows-3 gap-2.5 sm:gap-3 w-full max-w-3xl mx-auto flex-1 min-h-0';
        }

        currentColors.forEach((colorKey, index) => {
            const config = ALL_COLORS[colorKey];
            const modeData = customData[gridSize] || {};
            const data = modeData[colorKey] || { text: '', img: '' };

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = colorKey;
            btn.dataset.padIndex = String(index + 1);
            btn.className = `arcade-pad ${config.cls}`;
            btn.setAttribute('aria-label', `${data.text || config.label} (Key ${index + 1})`);
            btn.onclick = () => handlePadClick(colorKey);

            const keyBadge = document.createElement('span');
            keyBadge.className = 'pad-key-badge';
            keyBadge.textContent = String(index + 1);
            btn.appendChild(keyBadge);

            const contentDiv = document.createElement('div');
            contentDiv.className = 'pad-content';

            if (data.img) {
                const img = document.createElement('img');
                img.id = `img-display-${colorKey}`;
                img.alt = data.text || config.label;
                img.className = 'pad-img';
                resolveAndCache(data.img).then((url) => { if (url) img.src = url; });
                contentDiv.appendChild(img);
            }

            const labelText = (data.text || '').trim();
            if (labelText || !data.img) {
                const span = document.createElement('span');
                span.id = `text-display-${colorKey}`;
                span.className = 'pad-label-pill';
                span.textContent = labelText || config.label;
                contentDiv.appendChild(span);
            }

            btn.appendChild(contentDiv);
            els.padGrid.appendChild(btn);
        });
    }

    // --- SPEECH & VISUAL FLASH ---
    function speakPad(colorKey) {
        if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') return;
        const modeData = customData[gridSize] || {};
        const word = (modeData[colorKey]?.text || ALL_COLORS[colorKey].label || colorKey).trim();
        try {
            window.speechSynthesis.cancel();
            const utter = new window.SpeechSynthesisUtterance(word);
            utter.lang = 'en-US';
            utter.rate = 0.96;
            window.speechSynthesis.speak(utter);
        } catch (_) {}
    }

    function flashButton(id) {
        if (playMode === 'listen' && els.audioOnlyToggle && els.audioOnlyToggle.checked) return;
        const btn = document.getElementById(id);
        if (btn) {
            btn.classList.add('flash');
            setTimeout(() => btn.classList.remove('flash'), 240);
        }
    }

    function animatePress(id) {
        const btn = document.getElementById(id);
        if (btn) {
            btn.classList.add('active-pad');
            setTimeout(() => btn.classList.remove('active-pad'), 130);
        }
    }

    function setTurn(isPlayer, labelOverride = null, msgOverride = null) {
        canClick = isPlayer;
        els.replayBtn.disabled = !started || !isPlayer;
        if (isPlayer) {
            els.turnIndicator.className = 'w-3 h-3 rounded-full bg-green border-2 border-line animate-pulse shrink-0';
            els.turnText.textContent = labelOverride || (teamCount > 1 ? teams[activeTeamIdx].name.toUpperCase() : 'YOUR TURN');
            els.turnText.className = 'text-xs font-heading font-bold uppercase tracking-wider text-green-ink shrink-0';
            els.statusText.textContent = msgOverride || (playMode === 'reverse'
                ? 'Tap the pattern IN REVERSE order!'
                : 'Repeat the sequence!');
        } else {
            els.turnIndicator.className = 'w-3 h-3 rounded-full bg-orange border-2 border-line shrink-0';
            els.turnText.textContent = labelOverride || 'WATCH';
            els.turnText.className = 'text-xs font-heading font-bold uppercase tracking-wider text-ink-muted shrink-0';
            els.statusText.textContent = msgOverride || (playMode === 'listen'
                ? 'Listen closely to each word...'
                : 'Watch the sequence carefully...');
        }
        renderTeamStrip();
    }

    // --- CORE GAME FLOW ---
    function updateBestScore(score) {
        if (score > bestScore) {
            bestScore = score;
            try { localStorage.setItem(HIGHSCORE_KEY, String(bestScore)); } catch (_) {}
            els.bestScoreDisplay.textContent = String(bestScore);
            return true;
        }
        return false;
    }

    function startGame() {
        ensureAudioCtx();
        closeResultModal();
        gameVersion++;
        level = 0;
        gameSequence = [];
        userClickedPattern = [];
        started = true;
        canClick = false;
        els.scoreDisplay.textContent = '0';
        els.startBtnLabel.textContent = 'Restart';
        resetTeamsState();
        els.gameContainer.classList.remove('stage-error-flash');
        nextSequence();
    }

    function playStepAudioAndFlash(colorKey) {
        flashButton(colorKey);
        if (playMode === 'listen') {
            speakPad(colorKey);
        } else {
            playTone(ALL_COLORS[colorKey].freq);
        }
    }

    function runSequencePlayback(version) {
        setTurn(false);
        const baseStepMs = SPEEDS[speedPreset] || SPEEDS.normal;
        const speed = Math.max(260, baseStepMs - level * 20);

        setTimeout(() => {
            if (version !== gameVersion || !started) return;
            let i = 0;
            playStepAudioAndFlash(gameSequence[i]);
            i++;
            if (i >= gameSequence.length) {
                setTimeout(() => { if (version === gameVersion && started) setTurn(true); }, speed);
                return;
            }
            const interval = setInterval(() => {
                if (version !== gameVersion || !started) {
                    clearInterval(interval);
                    return;
                }
                playStepAudioAndFlash(gameSequence[i]);
                i++;
                if (i >= gameSequence.length) {
                    clearInterval(interval);
                    setTimeout(() => { if (version === gameVersion && started) setTurn(true); }, speed);
                }
            }, speed);
        }, 420);
    }

    function replaySequence() {
        if (!started || !canClick || gameSequence.length === 0) return;
        userClickedPattern = [];
        runSequencePlayback(gameVersion);
    }

    function nextSequence() {
        userClickedPattern = [];
        level++;
        els.levelTitle.textContent = `Level ${level}`;
        const currentScore = level - 1;
        els.scoreDisplay.textContent = String(currentScore);
        updateBestScore(currentScore);

        const randomColor = currentColors[Math.floor(Math.random() * currentColors.length)];
        gameSequence.push(randomColor);
        runSequencePlayback(gameVersion);
    }

    function advanceTeamTurn() {
        if (teamCount <= 1) return;
        for (let step = 1; step <= teams.length; step++) {
            const candidate = (activeTeamIdx + step) % teams.length;
            if (teams[candidate].lives > 0) {
                activeTeamIdx = candidate;
                return;
            }
        }
    }

    function handlePadClick(colorKey) {
        if (!started || !canClick) return;
        ensureAudioCtx();
        animatePress(colorKey);
        if (playMode === 'listen') {
            speakPad(colorKey);
        } else {
            playTone(ALL_COLORS[colorKey].freq);
        }

        const stepIdx = userClickedPattern.length;
        userClickedPattern.push(colorKey);

        const expectedKey = playMode === 'reverse'
            ? gameSequence[gameSequence.length - 1 - stepIdx]
            : gameSequence[stepIdx];

        if (colorKey === expectedKey) {
            if (userClickedPattern.length === gameSequence.length) {
                canClick = false;
                els.replayBtn.disabled = true;
                playLevelUpSound();

                const newScore = level;
                els.scoreDisplay.textContent = String(newScore);
                const isNewBest = updateBestScore(newScore);

                if (teamCount > 1) {
                    teams[activeTeamIdx].score += level;
                    advanceTeamTurn();
                    renderTeamStrip();
                }

                if ((isNewBest || level % 5 === 0) && typeof window.confetti === 'function') {
                    window.confetti({ particleCount: 90, spread: 65, origin: { y: 0.65 } });
                }

                setTurn(false, 'NICE!', teamCount > 1
                    ? `Great job! Next up: ${teams[activeTeamIdx].name}`
                    : 'Great job! Get ready for the next level...');
                const version = gameVersion;
                setTimeout(() => {
                    if (version === gameVersion && started) nextSequence();
                }, 750);
            }
            return;
        }

        // Wrong tap handling
        playGameOverSound();
        els.gameContainer.classList.remove('stage-error-flash');
        void els.gameContainer.offsetWidth;
        els.gameContainer.classList.add('stage-error-flash');

        if (teamCount > 1) {
            teams[activeTeamIdx].lives = Math.max(0, teams[activeTeamIdx].lives - 1);
            const aliveTeams = teams.filter((t) => t.lives > 0);
            if (aliveTeams.length > 0 && (aliveTeams.length > 1 || teams[activeTeamIdx].lives > 0)) {
                userClickedPattern = [];
                advanceTeamTurn();
                renderTeamStrip();
                setTurn(false, 'OOPS!', `Lost a heart! ${teams[activeTeamIdx].name}'s turn to try this pattern.`);
                const version = gameVersion;
                setTimeout(() => {
                    if (version === gameVersion && started) runSequencePlayback(version);
                }, 850);
                return;
            }
        }

        finishGame();
    }

    function finishGame() {
        canClick = false;
        started = false;
        els.replayBtn.disabled = true;
        els.startBtnLabel.textContent = 'Play Again';
        const finalScore = Math.max(0, level - 1);
        updateBestScore(finalScore);
        setTurn(false, 'GAME OVER', `Reached Level ${level} • Final Score: ${finalScore}`);

        document.getElementById('modal-title').textContent = teamCount > 1 ? 'Match Complete!' : 'Game Over!';
        if (teamCount > 1) {
            const top = Math.max(...teams.map((t) => t.score));
            const winners = teams.filter((t) => t.score === top).map((t) => t.name).join(' & ');
            document.getElementById('modal-desc').innerHTML = `Winner: <strong>${escapeHTML(winners)}</strong><br>Reached Level <strong>${level}</strong> (Best: <strong>${bestScore}</strong>)`;
        } else {
            document.getElementById('modal-desc').innerHTML = `Grid: <strong>${gridSize === 6 ? '2×3' : `${gridSize}×${gridSize}`}</strong> • Score: <strong>${finalScore}</strong><br>Best Score: <strong>${bestScore}</strong>`;
        }
        els.resultModal.classList.add('open');
        refreshIcons();
    }

    function closeResultModal() {
        els.resultModal.classList.remove('open');
    }

    function playAgainFromModal() {
        closeResultModal();
        startGame();
    }

    // --- SETUP MODAL, MEDIA & BULK IMPORT ---
    function openSetup() {
        draftVersion++;
        draftData = normalizeWorkspace({ gridSize, customData }).customData;
        draftFiles = {};
        updateSetupModeText();
        renderSetupInputs();
        els.setupModal.classList.add('open');
        refreshIcons();
    }

    function hideSetup() {
        const changed = draftData && JSON.stringify(draftData) !== JSON.stringify(customData);
        draftVersion++;
        draftData = null;
        draftFiles = {};
        els.setupModal.classList.remove('open');
        if (changed) syncToCloud();
    }

    function updateSetupModeText() {
        const label = gridSize === 2
            ? '2×2 Grid (4 Pads)'
            : gridSize === 6
                ? '2×3 Grid (6 Pads)'
                : '3×3 Grid (9 Pads)';
        if (els.setupModeText) els.setupModeText.textContent = label;
    }

    function renderSetupInputs() {
        if (!els.setupGrid) return;
        els.setupGrid.innerHTML = '';

        currentColors.forEach((key, idx) => {
            const config = ALL_COLORS[key];
            const modeData = (draftData || customData)[gridSize] || {};
            const data = modeData[key] || { text: '', img: '' };

            const card = document.createElement('div');
            card.className = 'p-3.5 rounded-2xl border-2 border-line bg-card shadow-hard-sm flex flex-col gap-2.5';
            card.innerHTML = `
                <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2">
                        <span class="w-4 h-4 rounded-full border-2 border-line shrink-0" style="background-color: ${config.hex}"></span>
                        <span class="font-heading font-bold text-sm text-ink">#${idx + 1} ${config.label}</span>
                    </div>
                    ${data.img ? `<button type="button" data-clear-pad="${key}" class="text-[11px] font-bold text-pink hover:underline cursor-pointer">Clear Img</button>` : ''}
                </div>

                <div id="preview-${key}" class="w-full h-24 rounded-xl border-2 border-dashed border-line-muted flex items-center justify-center bg-canvas overflow-hidden">
                    ${data.img ? '<img alt="Pad preview" class="w-full h-full object-contain p-1">' : '<i data-lucide="image" class="w-6 h-6 text-ink-muted opacity-50"></i>'}
                </div>

                <input type="text" id="input-text-${key}" placeholder="Custom label (optional)"
                    class="w-full bg-canvas border-2 border-line rounded-xl px-3 py-1.5 text-sm font-bold text-ink focus:outline-none focus:border-blue" />

                <div class="flex items-center gap-1.5">
                    <button type="button" data-url-pad="${key}"
                        class="btn-chunky bg-card text-ink rounded-xl px-2.5 py-1.5 text-xs flex-1 flex items-center justify-center gap-1">
                        <i data-lucide="link" class="w-3.5 h-3.5 text-blue-ink"></i>
                        <span>Link</span>
                    </button>
                    <div class="file-input-wrapper flex-1">
                        <button type="button" class="btn-chunky bg-card text-ink w-full rounded-xl px-2.5 py-1.5 text-xs flex items-center justify-center gap-1">
                            <i data-lucide="upload" class="w-3.5 h-3.5 text-orange"></i>
                            <span id="label-${key}">${data.img ? 'Replace' : 'Upload'}</span>
                        </button>
                        <input type="file" id="input-img-${key}" accept="image/*" />
                    </div>
                </div>
            `;

            els.setupGrid.appendChild(card);

            const textInput = card.querySelector(`#input-text-${key}`);
            textInput.value = data.text || '';
            textInput.addEventListener('input', () => {
                if (!draftData) draftData = normalizeWorkspace({ gridSize, customData }).customData;
                if (!draftData[gridSize][key]) draftData[gridSize][key] = {};
                draftData[gridSize][key].text = textInput.value;
                syncToCloud();
            });

            const fileInput = card.querySelector(`#input-img-${key}`);
            fileInput.addEventListener('change', () => updateFileLabel(key));

            const urlBtn = card.querySelector(`[data-url-pad="${key}"]`);
            urlBtn.addEventListener('click', () => promptPadImageUrl(key));

            const clearBtn = card.querySelector(`[data-clear-pad="${key}"]`);
            if (clearBtn) {
                clearBtn.addEventListener('click', () => {
                    if (!draftData) draftData = normalizeWorkspace({ gridSize, customData }).customData;
                    if (!draftData[gridSize][key]) draftData[gridSize][key] = {};
                    draftData[gridSize][key].img = '';
                    delete draftFiles[key];
                    renderSetupInputs();
                    syncToCloud();
                });
            }

            const previewBox = card.querySelector(`#preview-${key}`);
            if (previewBox) {
                previewBox.addEventListener('dragover', (e) => {
                    e.preventDefault();
                    previewBox.classList.add('border-blue');
                });
                previewBox.addEventListener('dragleave', () => {
                    previewBox.classList.remove('border-blue');
                });
                previewBox.addEventListener('drop', (e) => {
                    e.preventDefault();
                    previewBox.classList.remove('border-blue');
                    const bankSrc = e.dataTransfer?.getData('text/klasskit-img');
                    if (bankSrc) {
                        if (!draftData) draftData = normalizeWorkspace({ gridSize, customData }).customData;
                        if (!draftData[gridSize][key]) draftData[gridSize][key] = {};
                        draftData[gridSize][key].img = bankSrc;
                        delete draftFiles[key];
                        renderSetupInputs();
                        syncToCloud();
                    }
                });
            }

            if (data.img) {
                const pImg = card.querySelector('img');
                resolveAndCache(data.img).then((url) => { if (pImg && url) pImg.src = url; });
            }
        });

        refreshIcons();
    }

    async function promptPadImageUrl(key) {
        if (!window.KlassKitMediaInput || typeof window.KlassKitMediaInput.promptImageUrl !== 'function') return;
        const currentUrl = draftData?.[gridSize]?.[key]?.img || '';
        const res = await window.KlassKitMediaInput.promptImageUrl({
            title: `${ALL_COLORS[key].label} Pad Image`,
            currentUrl,
            toolId: 'memory_block',
            setId: setsLib ? (setsLib.getActiveId() || 'workspace') : 'workspace'
        });
        if (res === null) return;
        if (!draftData) draftData = normalizeWorkspace({ gridSize, customData }).customData;
        if (!draftData[gridSize][key]) draftData[gridSize][key] = {};
        draftData[gridSize][key].img = res ? await externalizeImg(res) : '';
        delete draftFiles[key];
        renderSetupInputs();
        syncToCloud();
    }

    function updateFileLabel(key) {
        const input = document.getElementById(`input-img-${key}`);
        const file = input?.files?.[0];
        if (!file) return;
        const version = draftVersion;
        const mode = gridSize;
        const reader = new FileReader();
        pendingImages++;
        const saveBtn = document.getElementById('save-btn');
        if (saveBtn) saveBtn.disabled = true;

        const finish = () => {
            pendingImages--;
            if (!pendingImages && saveBtn) saveBtn.disabled = false;
        };

        reader.onload = async () => {
            try {
                if (version !== draftVersion || !draftData || input.files?.[0] !== file) return;
                const imageRef = await externalizeImg(reader.result);
                if (!draftData[mode][key]) draftData[mode][key] = {};
                draftData[mode][key].img = imageRef;
                draftFiles[key] = file;
                renderSetupInputs();
                syncToCloud();
            } catch (err) {
                console.warn('[MemoryBlock] File read failed:', err);
            } finally {
                finish();
            }
        };
        reader.onerror = finish;
        reader.onabort = finish;
        reader.readAsDataURL(file);
    }

    async function saveSetup() {
        if (pendingImages || !draftData) return;
        const saveBtn = document.getElementById('save-btn');
        const version = draftVersion;
        const mode = gridSize;
        const nextData = normalizeWorkspace({ gridSize, customData: draftData }).customData;
        const files = { ...draftFiles };
        if (saveBtn) saveBtn.disabled = true;

        try {
            let user = null;
            if (typeof window.getCloudUser === 'function') {
                try { user = await window.getCloudUser(); } catch (_) {}
            }
            if (user && !user.is_sandbox && typeof window.uploadMedia === 'function') {
                const uploads = await Promise.allSettled(
                    Object.entries(files).map(([, file]) => window.uploadMedia(file, 'memory_block', setsLib?.getActiveId() || 'workspace'))
                );
                const failed = uploads.find((u) => u.status === 'rejected');
                if (failed) {
                    if (typeof window.showAlertModal === 'function') {
                        await window.showAlertModal(failed.reason?.message || 'Could not upload image. Please try again.', { title: 'Upload Error', icon: 'alert-circle', iconColor: 'pink' });
                    }
                    return;
                }
                Object.entries(files).forEach(([key], index) => {
                    nextData[mode][key].img = uploads[index].value;
                });
            }

            if (version !== draftVersion) return;
            customData = nextData;
            draftData = normalizeWorkspace({ gridSize, customData }).customData;
            draftFiles = {};
            await saveSettings(customData);
            renderGameGrid();
            if (setsLib) {
                setsLib.markDirty();
                setsLib.flush();
                setsLib.syncNow();
            }
            hideSetup();
        } finally {
            if (saveBtn) saveBtn.disabled = false;
        }
    }

    async function clearData() {
        let confirmed = true;
        if (typeof window.showConfirmModal === 'function') {
            confirmed = await window.showConfirmModal('Reset all pad labels and images for this grid layout?', {
                title: 'Reset Pads?',
                confirmText: 'Reset',
                cancelText: 'Cancel',
                icon: 'rotate-ccw',
                iconColor: 'red'
            });
        }
        if (!confirmed) return;
        draftVersion++;
        draftFiles = {};
        if (!customData[gridSize]) customData[gridSize] = {};
        currentColors.forEach((k) => { customData[gridSize][k] = { text: '', img: '' }; });
        draftData = normalizeWorkspace({ gridSize, customData }).customData;
        await saveSettings(customData);
        syncToCloud();
        renderSetupInputs();
        renderGameGrid();
    }

    function applyLabelPreset(presetKey) {
        const labels = LABEL_PRESETS[presetKey];
        if (!labels) return;
        if (!draftData) draftData = normalizeWorkspace({ gridSize, customData }).customData;
        currentColors.forEach((padKey, i) => {
            if (!draftData[gridSize][padKey]) draftData[gridSize][padKey] = {};
            draftData[gridSize][padKey].text = labels[i] || '';
        });
        renderSetupInputs();
        syncToCloud();
    }

    function setupBulkImport() {
        if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.create !== 'function') return;
        bulkImportModal = window.KlassKitBulkImport.create({
            id: 'mb-bulk-import',
            title: 'Paste Pad Labels',
            subtitle: 'Assign one label per pad in grid order',
            accentColor: 'blue',
            unitLabel: 'label',
            unitLabelPlural: 'labels',
            guideItems: [
                { label: 'Pad Order', syntax: 'One word per line or comma-separated', color: 'blue', desc: 'Lines map to pads #1 through #N of the active grid.' }
            ],
            placeholder: 'Apple\nBanana\nCherry\nDate\nElderberry\nFig',
            template: LABEL_PRESETS.animals.slice(0, 6).join('\n'),
            sample: LABEL_PRESETS.animals.slice(0, 6).join('\n'),
            parse(rawText) {
                const items = String(rawText || '')
                    .split(/[\n,]+/)
                    .map((s) => s.trim())
                    .filter(Boolean);
                const warnings = [];
                if (rawText.trim() && items.length === 0) warnings.push('Enter at least one label.');
                const badges = items.length ? [{ label: 'Mapped Labels', meta: `${Math.min(items.length, currentColors.length)} / ${currentColors.length} pads`, tone: 'blue' }] : [];
                return { items, warnings, badges };
            },
            onImport(result) {
                if (!result || !result.items || !result.items.length) return;
                if (!draftData) draftData = normalizeWorkspace({ gridSize, customData }).customData;
                currentColors.forEach((padKey, idx) => {
                    if (!draftData[gridSize][padKey]) draftData[gridSize][padKey] = {};
                    if (result.items[idx] !== undefined) {
                        draftData[gridSize][padKey].text = result.items[idx];
                    }
                });
                renderSetupInputs();
                syncToCloud();
            }
        });
    }

    function openBulkImport() {
        if (bulkImportModal) bulkImportModal.open();
    }

    // --- INIT & KEYBOARD ---
    async function init() {
        if (typeof window.requireAuth === 'function') {
            try { await window.requireAuth(); } catch (_) {}
        }

        syncThemeIcon();
        syncSoundIcon();
        syncFullscreenIcon();
        els.bestScoreDisplay.textContent = String(bestScore);
        setupBulkImport();

        window.addEventListener('klasskit:theme-change', syncThemeIcon);
        document.addEventListener('fullscreenchange', syncFullscreenIcon);

        try {
            await initDB();
            const cloudData = typeof window.loadProgress === 'function' ? await window.loadProgress('memory_block') : null;
            const saved = cloudData || { gridSize: 2, customData: await loadSettings() };
            const legacyWorkspace = normalizeWorkspace(saved);
            await applyWorkspace(legacyWorkspace, { source: 'initial' });

            if (window.KlassKitSets && typeof window.KlassKitSets.create === 'function') {
                setsLib = window.KlassKitSets.create({
                    id: 'memory-block',
                    appId: 'memory-block',
                    title: 'Saved Block Sets',
                    accentColor: 'blue',
                    unitLabel: 'set',
                    unitLabelPlural: 'sets',
                    untitledLabel: 'Untitled Set',
                    unsavedSessionLabel: 'Unsaved Set',
                    mountBar: '#sets-library-slot',
                    inlineLibrary: true,
                    enableCtrlS: true,
                    storageKey: 'kk_memory_block_ws',
                    libraryKey: 'kk_memory_block_sets',
                    metaKey: 'kk_memory_block_meta',
                    cloudToolKey: 'memory_block',
                    useToolSetsTable: true,
                    prepareCloudSet: (s) => ({ ...s, ...cloudSafeWorkspace(s) }),
                    getWorkspace,
                    serializeSet: (ws) => normalizeWorkspace(ws),
                    deserializeSet: (rec) => normalizeWorkspace(rec),
                    getSetMeta: (rec) => {
                        const sz = Number(rec.gridSize);
                        if (sz === 3) return '3×3 grid';
                        if (sz === 6) return '2×3 grid';
                        return '2×2 grid';
                    },
                    isWorkspacePristine: (ws) => {
                        const data = normalizeWorkspace(ws).customData;
                        return [2, 6, 3].every((mode) => Object.values(data[mode] || {}).every((item) => !item.text && !item.img));
                    },
                    applyWorkspace,
                    createBlankWorkspace: () => applyWorkspace({ gridSize: 2, customData: { 2: {}, 6: {}, 3: {} } }),
                    legacyImport: async () => ({ sets: [] }),
                    parseCloudPayload: (raw) => ({
                        workspace: raw?.workspace || null,
                        sets: raw?.sets || [],
                        meta: raw?.meta,
                        deletedIds: raw?.deletedIds
                    }),
                    buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
                        if (useToolSetsTable) {
                            return {
                                ...legacyCloudFields(),
                                workspace: cloudSafeWorkspace(workspace),
                                meta,
                                deletedIds
                            };
                        }
                        return {
                            ...legacyCloudFields(),
                            workspace: cloudSafeWorkspace(workspace),
                            sets: (sets || []).map((set) => ({ ...set, ...cloudSafeWorkspace(set) })),
                            meta,
                            deletedIds
                        };
                    }
                });

                const boot = setsLib.initLocal();
                if (boot?.workspace) await applyWorkspace(boot.workspace);
                setsLib.renderBar();
                await setsLib.runLegacyImport();
                await setsLib.syncFromCloud();
                if (!boot?.workspace) setsLib.flush();
            }
        } catch (err) {
            console.warn('[MemoryBlock] Init fallback:', err);
            renderGameGrid();
        } finally {
            isHydrating = false;
        }

        els.setupModal.addEventListener('click', (e) => {
            if (e.target === els.setupModal) hideSetup();
        });
        const pbSlot = document.getElementById('memory-block-picture-bank');
        if (pbSlot && window.KlassKitPictureBank) {
            window.__mbImagePool = window.__mbImagePool || [];
            window.KlassKitPictureBank.mount(pbSlot, {
                toolId: 'memory_block',
                title: 'Picture Bank',
                hint: 'Click a thumb to fill next pad (or drag onto a pad)',
                getSetId: () => setsLib ? (setsLib.getActiveId() || 'workspace') : 'workspace',
                getPool: () => window.__mbImagePool,
                setPool: (next) => { window.__mbImagePool = next; },
                onAssign: (src) => {
                    if (!draftData) draftData = normalizeWorkspace({ gridSize, customData }).customData;
                    const targetKey = currentColors.find(k => !draftData[gridSize]?.[k]?.img) || currentColors[0];
                    if (!targetKey) return;
                    if (!draftData[gridSize][targetKey]) draftData[gridSize][targetKey] = {};
                    draftData[gridSize][targetKey].img = src;
                    delete draftFiles[targetKey];
                    renderSetupInputs();
                    syncToCloud();
                },
                onAutoFill: (pool) => {
                    if (!pool.length) return;
                    if (!draftData) draftData = normalizeWorkspace({ gridSize, customData }).customData;
                    currentColors.forEach((k, idx) => {
                        if (pool[idx]?.src) {
                            if (!draftData[gridSize][k]) draftData[gridSize][k] = {};
                            draftData[gridSize][k].img = pool[idx].src;
                            delete draftFiles[k];
                        }
                    });
                    renderSetupInputs();
                    syncToCloud();
                }
            });
        }
        els.resultModal.addEventListener('click', (e) => {
            if (e.target === els.resultModal) closeResultModal();
        });

        document.addEventListener('keydown', (e) => {
            const inputModal = document.getElementById('universalInputModal');
            const urlModal = document.getElementById('kk-media-url-modal');
            const isAlertOpen = (inputModal && !inputModal.classList.contains('hidden')) || Boolean(urlModal);
            const isSetupOpen = els.setupModal.classList.contains('open');
            const isResultOpen = els.resultModal.classList.contains('open');
            const isBulkOpen = bulkImportModal && bulkImportModal.overlay && bulkImportModal.overlay.classList.contains('open');

            if (e.key === 'Escape') {
                if (isSetupOpen && !isBulkOpen && !isAlertOpen) {
                    hideSetup();
                } else if (isResultOpen && !isAlertOpen) {
                    closeResultModal();
                }
                return;
            }

            const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
            if (isSetupOpen || isBulkOpen || isAlertOpen) return;

            if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault();
                toggleFullscreen();
                return;
            }

            if (e.key === ' ' && !started && tag !== 'BUTTON') {
                e.preventDefault();
                startGame();
                return;
            }

            if (started && canClick && /^[1-9]$/.test(e.key)) {
                const idx = parseInt(e.key, 10) - 1;
                if (idx >= 0 && idx < currentColors.length) {
                    e.preventDefault();
                    handlePadClick(currentColors[idx]);
                }
            }
        });

        refreshIcons();
    }

    // Export public handlers used by HTML inline events
    window.setMode = setMode;
    window.switchSetupGrid = switchSetupGrid;
    window.setPlayMode = setPlayMode;
    window.setSpeed = setSpeed;
    window.setTeamCount = setTeamCount;
    window.startGame = startGame;
    window.replaySequence = replaySequence;
    window.openSetup = openSetup;
    window.hideSetup = hideSetup;
    window.saveSetup = saveSetup;
    window.clearData = clearData;
    window.applyLabelPreset = applyLabelPreset;
    window.openBulkImport = openBulkImport;
    window.toggleTheme = toggleTheme;
    window.toggleSound = toggleSound;
    window.toggleFullscreen = toggleFullscreen;
    window.closeResultModal = closeResultModal;
    window.playAgainFromModal = playAgainFromModal;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    const IS_SV_PLAYER = new URLSearchParams(location.search).has('player') || new URLSearchParams(location.search).has('sv');
    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('simon-memory-sync') : null;
    if (bc) {
        let raf = null;
        const pushSnapshot = () => {
            if (IS_SV_PLAYER) return;
            const stage = document.getElementById('game-container');
            if (!stage) return;
            try { bc.postMessage({ type: 'stage-snapshot', html: stage.innerHTML }); } catch (_) {}
        };
        const schedulePush = () => {
            if (raf) return;
            raf = requestAnimationFrame(() => { raf = null; pushSnapshot(); });
        };
        if (IS_SV_PLAYER) {
            let retryId = null;
            bc.onmessage = (evt) => {
                const d = evt && evt.data;
                if (!d || d.type !== 'stage-snapshot') return;
                if (retryId) { clearInterval(retryId); retryId = null; }
                const stage = document.getElementById('game-container');
                if (stage && typeof d.html === 'string') {
                    stage.innerHTML = d.html;
                    if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons();
                }
            };
            const ping = () => { try { bc.postMessage({ type: 'player-ready' }); } catch (_) {} };
            ping();
            retryId = setInterval(ping, 700);
        } else {
            bc.onmessage = (evt) => { if (evt.data?.type === 'player-ready') pushSnapshot(); };
            const stage = document.getElementById('game-container');
            if (stage && typeof MutationObserver !== 'undefined') {
                new MutationObserver(schedulePush).observe(stage, { childList: true, subtree: true, attributes: true, characterData: true });
            }
            document.querySelector('[data-kk-sv-broadcast]')?.addEventListener('click', () => setTimeout(pushSnapshot, 250));
        }
    }
})();
