// ==================== AUDIO & THEME ====================
const SOUND_KEY = 'sound_word_search';
const PREFS_KEY = 'word_search_prefs_v1';

let audioCtx = null;
let soundEnabled = true;
try {
    soundEnabled = localStorage.getItem(SOUND_KEY) !== 'off';
} catch (e) {
    soundEnabled = true;
}

function getAudioCtx() {
    if (!audioCtx && typeof window !== 'undefined') {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) audioCtx = new AudioContextClass();
    }
    return audioCtx;
}

const playTone = (freq, type, duration) => {
    if (!soundEnabled) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
};

function updateSoundToggleUI() {
    const btn = document.getElementById('sound-toggle');
    const onIcon = document.getElementById('sound-icon-on');
    const offIcon = document.getElementById('sound-icon-off');
    if (btn) btn.setAttribute('aria-pressed', String(soundEnabled));
    if (onIcon) onIcon.classList.toggle('hidden', !soundEnabled);
    if (offIcon) offIcon.classList.toggle('hidden', soundEnabled);
}

const Sound = {
    tap: () => playTone(600, 'sine', 0.08),
    click: () => playTone(420, 'triangle', 0.05),
    back: () => playTone(520, 'sine', 0.05),
    success: () => {
        playTone(500, 'triangle', 0.1);
        setTimeout(() => playTone(1000, 'triangle', 0.18), 100);
    },
    error: () => playTone(150, 'sawtooth', 0.18),
    win: () => [400, 500, 600, 800].forEach((f, i) => setTimeout(() => playTone(f, 'square', 0.18), i * 100)),
    toggleMute: () => {
        soundEnabled = !soundEnabled;
        try { localStorage.setItem(SOUND_KEY, soundEnabled ? 'on' : 'off'); } catch (e) { /* ignore */ }
        updateSoundToggleUI();
        if (soundEnabled) Sound.click();
    }
};

function initTheme() {
    if (window.KlassKitTheme) KlassKitTheme.applyMode();
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) themeBtn.setAttribute('aria-pressed', String(document.documentElement.classList.contains('dark')));
}

function toggleTheme() {
    const nextDark = !document.documentElement.classList.contains('dark');
    if (window.KlassKitTheme) {
        KlassKitTheme.setDark(nextDark);
    } else {
        document.documentElement.classList.toggle('dark', nextDark);
    }
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) themeBtn.setAttribute('aria-pressed', String(nextDark));
    Sound.click();
}

// --- TOAST NOTIFICATIONS ---
function showToast(message, type = 'info', duration = 2600) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    const colors = {
        success: 'bg-green text-on-green',
        error: 'bg-pink text-on-pink',
        info: 'bg-blue text-on-blue',
        warning: 'bg-orange text-on-orange'
    };

    toast.className = `px-4 py-2.5 rounded-2xl border-2 border-ink shadow-hard font-heading text-xs uppercase tracking-wide flex items-center gap-2 pointer-events-auto ${colors[type] || colors.info}`;
    toast.innerHTML = `<span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(8px)';
        toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
        setTimeout(() => toast.remove(), 220);
    }, duration);
}

// --- CONFIRM TOAST ---
function showConfirmToast(message, onConfirm, onCancel) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'bg-card border-2 border-ink px-4 py-3 rounded-2xl shadow-hard min-w-[280px] pointer-events-auto';
    toast.innerHTML = `
        <p class="font-bold text-ink text-sm mb-3">${escapeHtml(message)}</p>
        <div class="flex gap-2">
            <button id="confirm-yes" class="flex-1 bg-pink text-on-pink py-2 rounded-xl border-2 border-ink font-bold text-xs hover:brightness-110 transition">YES</button>
            <button id="confirm-no" class="flex-1 bg-surface-muted text-ink py-2 rounded-xl border-2 border-line font-bold text-xs hover:brightness-110 transition">NO</button>
        </div>
    `;

    container.appendChild(toast);

    toast.querySelector('#confirm-yes').onclick = () => {
        toast.remove();
        if (onConfirm) onConfirm();
    };

    toast.querySelector('#confirm-no').onclick = () => {
        toast.remove();
        if (onCancel) onCancel();
    };
}

function escapeHtml(text) {
    if (text === undefined || text === null) return '';
    return String(text).replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[ch]));
}

document.addEventListener('DOMContentLoaded', () => {
    if (window.lucide) lucide.createIcons();
});

// --- INDEXEDDB & STANDARDIZED SETS LIBRARY ---
const DB_NAME = 'WordSearchDB';
const DB_VERSION = 2;
const STORE_PRESETS = 'presets';
const STORE_SETTINGS = 'settings';
const STORE_PUZZLES = 'savedPuzzles';
const WS_LOCAL_KEY = 'klasskit_word_search_workspace_v1';
const WS_SETS_KEY = 'klasskit_word_search_sets_v1';
const WS_CLOUD_KEY = 'word_search';

let dataBase = null;
let GRID_SIZE = 10;
let CELL_SIZE = 45;
let currentSavedPuzzleId = null;
let wsSetsLib = null;
let wsInitializing = true;
let activePrintTitle = '';

function markWsDirty() {
    if (!wsInitializing && !IS_PLAYER_WINDOW && wsSetsLib) {
        wsSetsLib.markDirty();
    }
}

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
            if (!database.objectStoreNames.contains(STORE_PUZZLES)) {
                const puzzlesStore = database.createObjectStore(STORE_PUZZLES, { keyPath: 'id', autoIncrement: true });
                puzzlesStore.createIndex('name', 'name', { unique: false });
                puzzlesStore.createIndex('updatedAt', 'updatedAt', { unique: false });
            }
        };
    });
}

async function initDB() {
    try {
        dataBase = await openDB();
    } catch (e) {
        console.error('Failed to initialize IndexedDB:', e);
        showToast('Storage unavailable.', 'warning');
    }
}

function readLegacyWsIDB() {
    return new Promise((resolve) => {
        if (!dataBase) {
            resolve({ presets: [], wordInput: null, currentGame: null, currentPresetId: null });
            return;
        }
        let presets = [];
        let wordInput = null;
        let currentGame = null;
        let currentPresetId = null;
        let pending = 0;
        const finish = () => {
            pending--;
            if (pending <= 0) {
                resolve({ presets, wordInput, currentGame, currentPresetId });
            }
        };
        if (dataBase.objectStoreNames.contains(STORE_PRESETS)) pending++;
        if (dataBase.objectStoreNames.contains(STORE_SETTINGS)) pending += 3;
        if (pending === 0) {
            resolve({ presets: [], wordInput: null, currentGame: null, currentPresetId: null });
            return;
        }
        if (dataBase.objectStoreNames.contains(STORE_PRESETS)) {
            try {
                const req = dataBase.transaction(STORE_PRESETS, 'readonly').objectStore(STORE_PRESETS).getAll();
                req.onsuccess = () => {
                    presets = Array.isArray(req.result) ? req.result : [];
                    finish();
                };
                req.onerror = finish;
            } catch (_) {
                finish();
            }
        }
        if (dataBase.objectStoreNames.contains(STORE_SETTINGS)) {
            const readSetting = (key, cb) => {
                try {
                    const req = dataBase.transaction(STORE_SETTINGS, 'readonly').objectStore(STORE_SETTINGS).get(key);
                    req.onsuccess = () => { cb(req.result?.value ?? null); finish(); };
                    req.onerror = finish;
                } catch (_) {
                    finish();
                }
            };
            readSetting('wordInput', (v) => { if (typeof v === 'string') wordInput = v; });
            readSetting('currentGame', (v) => { if (v && typeof v === 'object') currentGame = v; });
            readSetting('currentPresetId', (v) => { currentPresetId = v; });
        }
    });
}

async function saveWordInput() {
    markWsDirty();
}

// --- STATE ---
const State = {
    grid: [],
    solutions: new Set(),
    placedWords: [],
    validWords: new Set(),
    foundWords: new Set(),
    selectionStart: null,
    isActive: false,
    totalWords: 0
};

const Settings = {
    bankMode: 'full',
    letterCase: 'upper',
    gridSize: 10
};

function parseWsWordsList(raw = els.input?.value || '') {
    return String(raw)
        .split(/[,\n]+/)
        .map(w => w.trim().toUpperCase().replace(/[^A-Z]/g, ''))
        .filter(w => w.length > 0);
}

function getCurrentGameSnapshot() {
    return {
        grid: State.grid,
        solutions: Array.from(State.solutions),
        placedWords: State.placedWords,
        validWords: Array.from(State.validWords),
        foundWords: Array.from(State.foundWords),
        totalWords: State.totalWords,
        isActive: State.isActive,
        revealedCells: Array.from(document.querySelectorAll('.grid-cell.revealed'), (cell) => `${cell.dataset.r},${cell.dataset.c}`)
    };
}

async function saveCurrentGameData() {
    markWsDirty();
}

async function saveCurrentGame() {
    if (!State.grid.length) return;
    markWsDirty();
}

function restoreCurrentGame(game) {
    if (!Array.isArray(game?.grid) || game.grid.length === 0) return false;
    if (!game.grid.every(row => Array.isArray(row) && row.length === game.grid.length)) return false;

    State.grid = game.grid;
    State.solutions = new Set(game.solutions || []);
    State.placedWords = Array.isArray(game.placedWords) ? game.placedWords : [];
    State.validWords = new Set(game.validWords || []);
    State.foundWords = new Set(game.foundWords || []);
    State.totalWords = Number.isFinite(game.totalWords) ? game.totalWords : State.validWords.size;
    State.isActive = game.isActive !== false;
    State.selectionStart = null;
    GRID_SIZE = game.grid.length;

    els.emptyStateCta?.classList.add('hidden');
    renderGrid(GRID_SIZE);
    renderWordBank(Array.from(State.validWords));
    updateHUD();
    State.placedWords.forEach(({ word, r, c, dr, dc }) => {
        if (!State.foundWords.has(word)) return;
        for (let i = 0; i < word.length; i++) {
            getCell(r + dr * i, c + dc * i)?.classList.add('found');
        }
    });
    (game.revealedCells || []).forEach(key => {
        const [r, c] = key.split(',');
        getCell(r, c)?.classList.add('revealed');
    });
    fitGridToDisplay();
    preparePrintVersion(WorksheetPreview.asKey);
    broadcastFullState();
    return true;
}

function loadLocalPrefs() {
    try {
        const raw = localStorage.getItem(PREFS_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed.bankMode && ['full', 'hints', 'pictures', 'count'].includes(parsed.bankMode)) {
            Settings.bankMode = parsed.bankMode;
        }
        if (parsed.letterCase && ['upper', 'lower'].includes(parsed.letterCase)) {
            Settings.letterCase = parsed.letterCase;
        }
        const parsedSize = parseInt(parsed.gridSize, 10);
        if (Number.isFinite(parsedSize) && parsedSize >= 6 && parsedSize <= 20) {
            Settings.gridSize = parsedSize;
        }
    } catch (e) { /* ignore */ }
}

function saveLocalPrefs() {
    try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(Settings));
    } catch (e) { /* ignore */ }
}

function applyPrefsToControls() {
    if (els.bankMode) els.bankMode.value = Settings.bankMode;
    document.querySelectorAll('input[name="ws-letter-case"]').forEach((r) => {
        r.checked = r.value === Settings.letterCase;
    });
    const sizeVal = parseInt(Settings.gridSize, 10);
    if (Number.isFinite(sizeVal) && sizeVal >= 6 && sizeVal <= 20) {
        if (els.sizeSlider) els.sizeSlider.value = String(sizeVal);
        if (els.sizeDisplay) els.sizeDisplay.innerText = `${sizeVal}x${sizeVal}`;
    }
}

function formatWordDisplay(word, mode, letterCase) {
    const cased = letterCase === 'lower' ? String(word).toLowerCase() : String(word).toUpperCase();
    if (mode === 'hints') {
        return `${cased[0] || ''} ${'_ '.repeat(Math.max(0, cased.length - 1)).trim()} (${cased.length})`;
    }
    return cased;
}

// --- DIFFICULTY ---
const Difficulty = {
    allowBackwards: false,
    allowDiagonal: false,
};

function getActiveDirs() {
    const dirs = [{ r: 0, c: 1 }, { r: 1, c: 0 }];
    if (Difficulty.allowBackwards) {
        dirs.push({ r: 0, c: -1 }, { r: -1, c: 0 });
    }
    if (Difficulty.allowDiagonal) {
        dirs.push({ r: 1, c: 1 }, { r: -1, c: 1 });
        if (Difficulty.allowBackwards) {
            dirs.push({ r: -1, c: -1 }, { r: 1, c: -1 });
        }
    }
    return dirs;
}

function toggleDifficulty(mode) {
    if (mode === 'backwards') {
        Difficulty.allowBackwards = !Difficulty.allowBackwards;
        document.getElementById('toggle-backwards')?.classList.toggle('active', Difficulty.allowBackwards);
    } else if (mode === 'diagonal') {
        Difficulty.allowDiagonal = !Difficulty.allowDiagonal;
        document.getElementById('toggle-diagonal')?.classList.toggle('active', Difficulty.allowDiagonal);
    }
    updateDifficultyLabel();
    Sound.click();
    markWsDirty();
}

function updateDifficultyLabel() {
    const el = document.getElementById('difficulty-label');
    if (!el) return;
    const { allowBackwards, allowDiagonal } = Difficulty;
    let text, colorClass;
    if (!allowBackwards && !allowDiagonal) {
        text = 'Easy — Horizontal & Vertical';
        colorClass = 'bg-green/10 border-green/30 text-green';
    } else if (allowBackwards && !allowDiagonal) {
        text = 'Medium — + Backwards';
        colorClass = 'bg-orange/10 border-orange/30 text-orange';
    } else if (!allowBackwards && allowDiagonal) {
        text = 'Medium — + Diagonal';
        colorClass = 'bg-orange/10 border-orange/30 text-orange';
    } else {
        text = 'Hard — All Directions';
        colorClass = 'bg-pink/10 border-pink/30 text-pink';
    }
    el.className = `text-center py-1 px-2.5 border rounded-lg ${colorClass}`;
    el.innerHTML = `<span class="text-[10px] font-bold uppercase tracking-widest">${text}</span>`;
}

// --- DOM ELEMENTS ---
const els = {
    grid: document.getElementById('word-grid'),
    bank: document.getElementById('word-bank'),
    input: document.getElementById('word-input'),
    controls: document.getElementById('controls'),
    sizeSlider: document.getElementById('size-slider'),
    sizeDisplay: document.getElementById('size-display'),
    foundCount: document.getElementById('found-count'),
    totalCount: document.getElementById('total-count'),
    statusBar: document.getElementById('status-bar'),
    zoomIn: document.getElementById('zoom-in'),
    zoomOut: document.getElementById('zoom-out'),
    generateBtn: document.getElementById('generate-btn'),
    giveUpBtn: document.getElementById('give-up-btn'),
    clearBoardBtn: document.getElementById('clear-board-btn'),
    savedPuzzleSelect: document.getElementById('savedPuzzleSelect'),
    savedPuzzleNameInput: document.getElementById('savedPuzzleNameInput'),
    bankMode: document.getElementById('ws-bank-mode'),
    emptyStateCta: document.getElementById('empty-state-cta'),
    emptyBankMsg: document.getElementById('empty-bank-msg')
};

// --- CLOUD PERSISTENCE & STANDARDIZED LIBRARY ---
let syncTimeout = null;
function syncToCloud() {
    if (wsInitializing || IS_PLAYER_WINDOW || !wsSetsLib) return;
    if (syncTimeout) clearTimeout(syncTimeout);
    syncTimeout = setTimeout(() => {
        wsSetsLib?.syncNow();
    }, 1200);
}

let wordImages = {};

function normalizeWordImagesMap(raw) {
    if (window.KlassKitMediaInput?.normalizeImageMap) {
        return window.KlassKitMediaInput.normalizeImageMap(raw);
    }
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    for (const [k, v] of Object.entries(raw)) {
        const key = String(k || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
        const val = typeof v === 'string' ? v.trim() : '';
        if (key && val) out[key] = val;
    }
    return out;
}

function getWsWorkspaceSnapshot() {
    return {
        words: els.input?.value || '',
        wordImages: { ...wordImages },
        size: String(els.sizeSlider?.value || 10),
        allowBackwards: Boolean(Difficulty.allowBackwards),
        allowDiagonal: Boolean(Difficulty.allowDiagonal),
        bankMode: Settings.bankMode,
        letterCase: Settings.letterCase,
        printTitle: document.getElementById('custom-title')?.value?.trim() || activePrintTitle || '',
        customSubtitle: document.getElementById('custom-subtitle')?.value || '',
        currentGame: State.grid.length ? getCurrentGameSnapshot() : null,
    };
}

function normalizeWsLegacyPreset(p) {
    if (!p || typeof p !== 'object') return null;
    if (p._kkSetsV1 || (!p.data && typeof p.words === 'string')) {
        return p;
    }
    const d = p.data && typeof p.data === 'object' ? p.data : {};
    const titleStr = (typeof p.name === 'string' && p.name.trim()) || (typeof p.title === 'string' && p.title.trim()) || 'Untitled Set';
    const createdAt = Number(p.createdAt || p.updatedAt || p.lastUsed) || Date.now();
    const updated = Number(p.lastUsed || p.updatedAt || p.updated || createdAt) || createdAt;
    const legacyId = p.id != null
        ? (String(p.id).startsWith('ws_idb_') ? String(p.id) : `ws_idb_${p.id}`)
        : `ws_legacy_${createdAt}_${titleStr.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24)}`;
    return {
        id: legacyId,
        name: titleStr,
        title: titleStr,
        words: typeof d.words === 'string' ? d.words : '',
        size: String(d.size || '10'),
        allowBackwards: Boolean(d.allowBackwards),
        allowDiagonal: Boolean(d.allowDiagonal),
        bankMode: d.bankMode && ['full', 'hints', 'pictures', 'count'].includes(d.bankMode) ? d.bankMode : 'full',
        letterCase: d.letterCase && ['upper', 'lower'].includes(d.letterCase) ? d.letterCase : 'upper',
        printTitle: d.printTitle || titleStr,
        createdAt,
        updated,
        updatedAt: updated,
        lastUsed: updated,
        usageCount: Number.isFinite(Number(p.usageCount)) ? Math.max(0, Math.floor(Number(p.usageCount))) : 0,
    };
}

function updateWordCountBadge() {
    const badge = document.getElementById('word-count-badge');
    if (!badge || !els.input) return;
    const count = els.input.value.split(/[\n,]+/).map(s => s.trim()).filter(Boolean).length;
    badge.textContent = `${count} word${count === 1 ? '' : 's'}`;
}

function applyWsWorkspaceData(data, ctx = {}) {
    if (!data || typeof data !== 'object') return;
    const src = data.data && typeof data.data === 'object' ? data.data : data;
    const prevInit = wsInitializing;
    wsInitializing = true;
    try {
        if (typeof src.words === 'string' && els.input) {
            els.input.value = src.words;
        }
        wordImages = normalizeWordImagesMap(src.wordImages);
        if (typeof renderWordImagesPanel === 'function') renderWordImagesPanel();
        const sizeVal = parseInt(src.size, 10);
        if (Number.isFinite(sizeVal) && sizeVal >= 6 && sizeVal <= 20) {
            Settings.gridSize = sizeVal;
            if (els.sizeSlider) els.sizeSlider.value = String(sizeVal);
            if (els.sizeDisplay) els.sizeDisplay.innerText = `${sizeVal}x${sizeVal}`;
        }
        if (src.allowBackwards !== undefined) {
            Difficulty.allowBackwards = Boolean(src.allowBackwards);
            document.getElementById('toggle-backwards')?.classList.toggle('active', Difficulty.allowBackwards);
        }
        if (src.allowDiagonal !== undefined) {
            Difficulty.allowDiagonal = Boolean(src.allowDiagonal);
            document.getElementById('toggle-diagonal')?.classList.toggle('active', Difficulty.allowDiagonal);
        }
        updateDifficultyLabel();
        if (src.bankMode && ['full', 'hints', 'pictures', 'count'].includes(src.bankMode)) {
            Settings.bankMode = src.bankMode;
        }
        if (src.letterCase && ['upper', 'lower'].includes(src.letterCase)) {
            Settings.letterCase = src.letterCase;
        }
        applyPrefsToControls();
        saveLocalPrefs();
        if (typeof src.printTitle === 'string') {
            activePrintTitle = src.printTitle;
        } else if (typeof src.sheetTitle === 'string') {
            activePrintTitle = src.sheetTitle;
        } else if (typeof src.title === 'string' && ctx.source === 'library') {
            activePrintTitle = src.title;
        }
        const titleEl = document.getElementById('custom-title');
        if (titleEl) titleEl.value = activePrintTitle || '';
        const subEl = document.getElementById('custom-subtitle');
        if (subEl && typeof src.customSubtitle === 'string') subEl.value = src.customSubtitle;
        if (typeof updateWordCountBadge === 'function') updateWordCountBadge();
        if (src.currentGame && Array.isArray(src.currentGame.grid) && src.currentGame.grid.length > 0) {
            restoreCurrentGame(src.currentGame);
        }
        const qInput = document.getElementById('ws-quick-input');
        if (qInput && els.input) {
            qInput.value = els.input.value;
            if (typeof updateQuickWordCount === 'function') updateQuickWordCount();
        }
        if (typeof syncQuickControlsUI === 'function') syncQuickControlsUI();
    } finally {
        wsInitializing = prevInit;
    }
}

function initWsSetsLib() {
    if (IS_PLAYER_WINDOW || wsSetsLib || !window.KlassKitSets) return wsSetsLib;
    wsSetsLib = window.KlassKitSets.create({
        id: 'word-search-sets',
        appId: 'word-search',
        title: 'My Library',
        accentColor: 'orange',
        unitLabel: 'word set',
        unitLabelPlural: 'word sets',
        untitledLabel: 'Untitled Set',
        unsavedSessionLabel: 'Unsaved word list',
        mountBar: '#sets-library-slot',
        enableCtrlS: true,
        storageKey: WS_LOCAL_KEY,
        libraryKey: WS_SETS_KEY,
        cloudToolKey: WS_CLOUD_KEY,
        useToolSetsTable: true,
        hydrateCloudSet: (rec) => normalizeWsLegacyPreset(rec) || rec,
        getWorkspace: () => getWsWorkspaceSnapshot(),
        applyWorkspace: (data, ctx) => applyWsWorkspaceData(data, ctx),
        createBlankWorkspace: () => {
            const prevInit = wsInitializing;
            wsInitializing = true;
            activePrintTitle = '';
            currentSavedPuzzleId = null;
            if (els.input) els.input.value = '';
            const titleEl = document.getElementById('custom-title');
            if (titleEl) titleEl.value = '';
            const subEl = document.getElementById('custom-subtitle');
            if (subEl) subEl.value = '';
            const qInput = document.getElementById('ws-quick-input');
            if (qInput) qInput.value = '';
            if (typeof updateQuickWordCount === 'function') updateQuickWordCount();
            wordImages = {};
            if (typeof renderWordImagesPanel === 'function') renderWordImagesPanel();
            if (els.savedPuzzleNameInput) els.savedPuzzleNameInput.value = '';
            if (els.savedPuzzleSelect) els.savedPuzzleSelect.value = '';
            clearCurrentGame();
            broadcastFullState();
            wsInitializing = prevInit;
        },
        serializeSet: (payload, title) => {
            const src = payload && payload.data && typeof payload.data === 'object' ? payload.data : (payload || {});
            const printTitle = (typeof src.printTitle === 'string' && src.printTitle.trim()) ? src.printTitle.trim() : title;
            return {
                words: typeof src.words === 'string' ? src.words : '',
                wordImages: normalizeWordImagesMap(src.wordImages ?? wordImages),
                size: String(src.size || '10'),
                allowBackwards: Boolean(src.allowBackwards),
                allowDiagonal: Boolean(src.allowDiagonal),
                bankMode: src.bankMode && ['full', 'hints', 'pictures', 'count'].includes(src.bankMode) ? src.bankMode : 'full',
                letterCase: src.letterCase && ['upper', 'lower'].includes(src.letterCase) ? src.letterCase : 'upper',
                printTitle,
            };
        },
        deserializeSet: (record) => {
            const src = record && record.data && typeof record.data === 'object' ? record.data : (record || {});
            return {
                words: typeof src.words === 'string' ? src.words : '',
                wordImages: normalizeWordImagesMap(src.wordImages),
                size: String(src.size || '10'),
                allowBackwards: Boolean(src.allowBackwards),
                allowDiagonal: Boolean(src.allowDiagonal),
                bankMode: src.bankMode || 'full',
                letterCase: src.letterCase || 'upper',
                printTitle: src.printTitle || record?.sheetTitle || record?.title || record?.name || '',
            };
        },
        getSetMeta: (rec) => {
            const wordsStr = rec?.data?.words ?? rec?.words ?? '';
            const count = String(wordsStr).split(/[,\n]+/).map(w => w.trim()).filter(Boolean).length;
            const sizeVal = rec?.data?.size ?? rec?.size ?? '10';
            return `${count} word${count === 1 ? '' : 's'} · ${sizeVal}×${sizeVal}`;
        },
        legacyImport: async ({ currentSets, currentWorkspace, deletedIds }) => {
            const legacy = await readLegacyWsIDB();
            const importedSets = [];
            const existingKeys = new Set((currentSets || []).map((s) => `${s.id}::${s.name || s.title || ''}`));
            const existingNames = new Set((currentSets || []).map((s) => `${s.name || s.title || ''}::${s.createdAt || ''}`));
            let mappedActiveId = null;

            for (const raw of (legacy.presets || [])) {
                const norm = normalizeWsLegacyPreset(raw);
                if (!norm) continue;
                if (deletedIds && deletedIds[String(norm.id)]) continue;
                const nameKey = `${norm.name}::${norm.createdAt || ''}`;
                if (existingKeys.has(`${norm.id}::${norm.name}`) || existingNames.has(nameKey)) {
                    if (legacy.currentPresetId != null && String(raw.id) === String(legacy.currentPresetId)) {
                        mappedActiveId = norm.id;
                    }
                    continue;
                }
                importedSets.push(norm);
                if (legacy.currentPresetId != null && String(raw.id) === String(legacy.currentPresetId)) {
                    mappedActiveId = norm.id;
                }
            }

            const result = {};
            if (importedSets.length) result.sets = importedSets;
            if (!currentWorkspace && (legacy.wordInput !== null || legacy.currentGame)) {
                result.workspace = {
                    words: legacy.wordInput || '',
                    size: String(els.sizeSlider?.value || 10),
                    allowBackwards: Boolean(Difficulty.allowBackwards),
                    allowDiagonal: Boolean(Difficulty.allowDiagonal),
                    bankMode: Settings.bankMode,
                    letterCase: Settings.letterCase,
                    printTitle: '',
                    currentGame: legacy.currentGame || null,
                };
            }
            if (mappedActiveId) result.activeId = mappedActiveId;
            return result;
        },
        buildCloudPayload: async ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
            const puzzles = await getAllSavedPuzzles();
            if (useToolSetsTable) {
                return {
                    puzzles,
                    currentPresetId: wsSetsLib?.getActiveId() || null,
                    workspace,
                    meta,
                    deletedIds,
                };
            }
            return {
                presets: sets,
                puzzles,
                currentPresetId: wsSetsLib?.getActiveId() || null,
                wordInput: workspace?.words || '',
                currentGame: workspace?.currentGame || null,
                workspace,
                sets,
                meta,
                deletedIds,
            };
        },
        parseCloudPayload: async (cloudRaw) => {
            if (!cloudRaw || typeof cloudRaw !== 'object') return {};
            if (Array.isArray(cloudRaw.puzzles) && dataBase) {
                for (const p of cloudRaw.puzzles) {
                    if (!p || !p.name) continue;
                    const tx = dataBase.transaction(STORE_PUZZLES, 'readwrite');
                    const store = tx.objectStore(STORE_PUZZLES);
                    const existing = await new Promise((r) => {
                        const req = store.index('name').get(p.name);
                        req.onsuccess = () => r(req.result);
                        req.onerror = () => r(null);
                    });
                    if (!existing) {
                        const copy = { ...p };
                        delete copy.id;
                        await new Promise((r) => {
                            const req = store.add(copy);
                            req.onsuccess = () => r();
                            req.onerror = () => r();
                        });
                    }
                }
                await renderSavedPuzzleSelector(false);
            }
            const rawList = Array.isArray(cloudRaw.sets)
                ? cloudRaw.sets
                : (Array.isArray(cloudRaw.presets) ? cloudRaw.presets : []);
            const sets = rawList.map(normalizeWsLegacyPreset).filter(Boolean);
            let workspace = cloudRaw.workspace || null;
            if (!workspace && (typeof cloudRaw.wordInput === 'string' || cloudRaw.currentGame)) {
                workspace = {
                    words: typeof cloudRaw.wordInput === 'string' ? cloudRaw.wordInput : '',
                    size: String(els.sizeSlider?.value || 10),
                    allowBackwards: Boolean(Difficulty.allowBackwards),
                    allowDiagonal: Boolean(Difficulty.allowDiagonal),
                    bankMode: Settings.bankMode,
                    letterCase: Settings.letterCase,
                    printTitle: '',
                    currentGame: cloudRaw.currentGame || null,
                };
            }
            return {
                workspace,
                sets,
                meta: cloudRaw.meta || null,
                deletedIds: cloudRaw.deletedIds || null,
            };
        },
        onToast: (msg, type) => showToast(msg, type),
    });
    return wsSetsLib;
}

// --- SAVED GRIDS ---
async function getAllSavedPuzzles() {
    if (!dataBase) return [];
    return new Promise((resolve) => {
        const tx = dataBase.transaction(STORE_PUZZLES, 'readonly');
        const index = tx.objectStore(STORE_PUZZLES).index('updatedAt');
        const request = index.getAll();
        request.onsuccess = () => resolve((request.result || []).reverse());
    });
}

async function renderSavedPuzzleSelector(triggerSync = false) {
    const puzzles = await getAllSavedPuzzles();
    if (!els.savedPuzzleSelect) return;
    els.savedPuzzleSelect.innerHTML = '<option value="">-- Load Saved --</option>';
    puzzles.forEach(p => {
        const option = document.createElement('option');
        option.value = p.id;
        option.textContent = p.name;
        if (p.id === currentSavedPuzzleId) option.selected = true;
        els.savedPuzzleSelect.appendChild(option);
    });
    if (triggerSync) syncToCloud();
}

async function onSavedPuzzleSelect() {
    const id = parseInt(els.savedPuzzleSelect.value, 10);
    if (!id && id !== 0) return;
    const puzzle = await getSavedPuzzle(id);
    if (puzzle) {
        currentSavedPuzzleId = id;
        loadSavedPuzzleData(puzzle.data);
        if (els.savedPuzzleNameInput) els.savedPuzzleNameInput.value = puzzle.name;
        showToast('Saved grid loaded!', 'success');
    }
}

async function getSavedPuzzle(id) {
    if (!dataBase) return null;
    return new Promise((resolve) => {
        const tx = dataBase.transaction(STORE_PUZZLES, 'readonly');
        const request = tx.objectStore(STORE_PUZZLES).get(id);
        request.onsuccess = () => resolve(request.result);
    });
}

async function saveCurrentPuzzle() {
    if (!State.grid.length) {
        showToast('Build a grid first before saving.', 'warning');
        Sound.error();
        return;
    }
    try {
        const name = (els.savedPuzzleNameInput?.value || '').trim() || `Grid ${new Date().toLocaleDateString()}`;
        const puzzleData = {
            grid: State.grid,
            solutions: Array.from(State.solutions),
            placedWords: State.placedWords || [],
            validWords: Array.from(State.validWords),
            totalWords: State.totalWords,
            size: State.grid.length
        };
        const id = await saveGeneratedPuzzle(name, puzzleData, currentSavedPuzzleId);
        currentSavedPuzzleId = id;
        await renderSavedPuzzleSelector(true);
        Sound.success();
        showToast('Grid saved!', 'success');
    } catch (e) {
        Sound.error();
        showToast('Failed to save grid', 'error');
    }
}

async function saveGeneratedPuzzle(name, data, id = null) {
    if (!dataBase) throw new Error('Database not initialized');
    const tx = dataBase.transaction(STORE_PUZZLES, 'readwrite');
    const store = tx.objectStore(STORE_PUZZLES);
    const puzzle = { name, data, updatedAt: Date.now() };
    if (id) puzzle.id = id;
    return new Promise((resolve, reject) => {
        const request = id ? store.put(puzzle) : store.add(puzzle);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function deleteCurrentSavedPuzzle() {
    if (!currentSavedPuzzleId) {
        showToast('No saved grid selected.', 'warning');
        return;
    }
    showConfirmToast('Delete this saved grid?', async () => {
        await deleteGeneratedPuzzle(currentSavedPuzzleId);
        currentSavedPuzzleId = null;
        if (els.savedPuzzleNameInput) els.savedPuzzleNameInput.value = '';
        if (els.savedPuzzleSelect) els.savedPuzzleSelect.value = '';
        await renderSavedPuzzleSelector(true);
        Sound.back();
        showToast('Saved grid deleted!', 'success');
    });
}

async function deleteGeneratedPuzzle(id) {
    if (!dataBase) throw new Error('Database not initialized');
    return new Promise((resolve, reject) => {
        const tx = dataBase.transaction(STORE_PUZZLES, 'readwrite');
        const store = tx.objectStore(STORE_PUZZLES);
        const request = store.delete(id);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

function loadSavedPuzzleData(data) {
    State.grid = data.grid;
    State.solutions = new Set(data.solutions || []);
    State.placedWords = Array.isArray(data.placedWords) ? data.placedWords : [];
    State.validWords = new Set(data.validWords || []);
    State.foundWords.clear();
    State.isActive = true;
    State.selectionStart = null;
    State.totalWords = data.totalWords;
    GRID_SIZE = State.grid.length || 10;

    els.emptyStateCta?.classList.add('hidden');
    renderGrid(data.size);
    renderWordBank(Array.from(State.validWords));
    updateHUD();
    setTimeout(fitGridToDisplay, 50);
    broadcastFullState();
    saveCurrentGame().catch((error) => console.error('Failed to save word-search puzzle:', error));
}

// --- UI HELPERS ---
function toggleControlPanel(forceHide = false) {
    const isHidden = window.innerWidth >= 768
        ? els.controls.classList.contains('hidden-panel-desktop')
        : els.controls.classList.contains('hidden-panel-mobile');

    if (forceHide || !isHidden) {
        els.controls.classList.add('hidden-panel-mobile', 'hidden-panel-desktop');
    } else {
        els.controls.classList.remove('hidden-panel-mobile', 'hidden-panel-desktop');
    }
    setTimeout(() => {
        fitGridToDisplay();
        window.__kkWorksheetView?.fit?.();
    }, 320);
}

function toggleSavedPuzzleControls() {
    const controls = document.getElementById('saved-puzzle-controls');
    const icon = document.getElementById('saved-puzzle-toggle-icon');
    if (controls && icon) {
        controls.classList.toggle('active');
        icon.classList.toggle('active');
    }
}

function updateGridSize() {
    document.querySelectorAll('.grid-cell').forEach(el => {
        el.style.width = `${CELL_SIZE}px`;
        el.style.height = `${CELL_SIZE}px`;
        const fontSize = Math.max(0.7, CELL_SIZE / 42);
        el.style.fontSize = `${fontSize}rem`;
    });
}

function fitGridToDisplay() {
    const container = els.grid?.parentElement?.parentElement;
    const size = State.grid.length;
    if (!size || !container || container.clientWidth <= 0 || container.clientHeight <= 0) return;

    const targetWidth = Math.max(120, container.clientWidth - 72);
    const targetHeight = Math.max(120, container.clientHeight - 72);
    const gapTotal = (size - 1) * 4;
    const paddingTotal = 8;
    const minDim = Math.min(targetWidth, targetHeight);

    CELL_SIZE = Math.floor((minDim - gapTotal - paddingTotal) / size);
    CELL_SIZE = Math.max(20, Math.min(CELL_SIZE, 80));

    updateGridSize();
}

function dedupeWords() {
    const tokens = (els.input.value || '')
        .split(/[,\n]+/)
        .map(w => w.trim().toUpperCase().replace(/[^A-Z]/g, ''))
        .filter(Boolean);
    const seen = new Set();
    const kept = [];
    let removed = 0;

    tokens.forEach((tok) => {
        if (seen.has(tok)) {
            removed++;
        } else {
            seen.add(tok);
            kept.push(tok);
        }
    });

    if (removed > 0) {
        els.input.value = kept.join(', ');
        renderWordImagesPanel();
        saveWordInput(els.input.value).catch((error) => console.error('Failed to save word-search input:', error));
        syncToCloud();
        showToast(`Removed ${removed} duplicate word${removed === 1 ? '' : 's'}.`, 'success');
        Sound.click();
    } else {
        showToast('No duplicate words found.', 'info');
        Sound.click();
    }
}

function clearBoardProgress() {
    if (!State.grid.length) {
        Sound.error();
        return;
    }
    State.foundWords.clear();
    State.selectionStart = null;
    State.isActive = true;
    document.querySelectorAll('.grid-cell').forEach(cell => {
        cell.classList.remove('found', 'revealed', 'active-start', 'preview-line', 'error', 'hint-pulse');
    });
    document.querySelectorAll('.word-tag').forEach(tag => {
        tag.classList.remove('found');
    });
    updateHUD();
    Sound.back();
    broadcastFullState();
    saveCurrentGame().catch((error) => console.error('Failed to save word-search progress:', error));
}

function clearCurrentGame() {
    State.grid = [];
    State.solutions.clear();
    State.placedWords = [];
    State.validWords.clear();
    State.foundWords.clear();
    State.selectionStart = null;
    State.isActive = false;
    State.totalWords = 0;
    GRID_SIZE = 10;
    els.grid.innerHTML = '';
    els.grid.style.gridTemplateColumns = 'repeat(10, 1fr)';
    els.emptyStateCta?.classList.remove('hidden');
    renderWordBank([]);
    updateHUD();
}

// --- GAME LOGIC ---
async function initGame(size, words, { silent = false } = {}) {
    GRID_SIZE = size;
    State.grid = Array(size).fill(null).map(() => Array(size).fill(''));
    State.solutions.clear();
    State.placedWords = [];
    State.validWords = new Set();
    State.foundWords.clear();
    State.selectionStart = null;
    State.isActive = true;

    const cleanWords = [...words].sort((a, b) => b.length - a.length);
    const placed = [];
    cleanWords.forEach(word => {
        if (placeWord(word, size)) {
            placed.push(word);
            State.validWords.add(word);
        }
    });

    const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            if (!State.grid[r][c]) State.grid[r][c] = alpha[Math.floor(Math.random() * 26)];
        }
    }

    State.totalWords = placed.length;
    try {
        await saveCurrentGameData({ ...getCurrentGameSnapshot(), revealedCells: [] });
        syncToCloud();
    } catch (error) {
        console.error('Failed to save word-search puzzle:', error);
        showToast('Puzzle built, but could not be saved.', 'warning');
    }
    els.emptyStateCta?.classList.add('hidden');
    renderGrid(size);
    renderWordBank(placed);
    updateHUD();
    fitGridToDisplay();
    preparePrintVersion(WorksheetPreview.asKey);
    if (!silent) {
        Sound.success();
        if (typeof confetti === 'function') {
            confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
        }
    }
    broadcastFullState();
}

function placeWord(word, size) {
    const dirs = getActiveDirs();
    for (let i = 0; i < 150; i++) {
        const d = dirs[Math.floor(Math.random() * dirs.length)];
        const r = Math.floor(Math.random() * size);
        const c = Math.floor(Math.random() * size);
        const er = r + d.r * (word.length - 1);
        const ec = c + d.c * (word.length - 1);
        if (er < 0 || er >= size || ec < 0 || ec >= size) continue;

        let ok = true;
        for (let j = 0; j < word.length; j++) {
            const char = State.grid[r + d.r * j][c + d.c * j];
            if (char && char !== word[j]) { ok = false; break; }
        }
        if (ok) {
            for (let j = 0; j < word.length; j++) {
                State.grid[r + d.r * j][c + d.c * j] = word[j];
                State.solutions.add(`${r + d.r * j},${c + d.c * j}`);
            }
            State.placedWords.push({ word, r, c, dr: d.r, dc: d.c });
            return true;
        }
    }
    return false;
}

function renderGrid(size) {
    els.grid.innerHTML = '';
    els.grid.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    const lower = Settings.letterCase === 'lower';

    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            const cell = document.createElement('div');
            cell.className = 'grid-cell';
            const rawCh = State.grid[r][c] || '';
            cell.innerText = lower ? rawCh.toLowerCase() : rawCh.toUpperCase();
            cell.dataset.r = r;
            cell.dataset.c = c;
            cell.onmousedown = () => handleInput(r, c, cell);
            cell.ontouchstart = (e) => { e.preventDefault(); handleInput(r, c, cell); };
            cell.onmouseenter = () => handleHover(r, c);
            els.grid.appendChild(cell);
        }
    }
    updateGridSize();
}

function renderWordBank(words) {
    els.bank.innerHTML = '';
    if (!words.length) {
        els.emptyBankMsg?.classList.remove('hidden');
        return;
    }
    els.emptyBankMsg?.classList.add('hidden');
    const displayMode = (Settings.bankMode === 'hints' || Settings.bankMode === 'pictures') ? 'hints' : 'full';

    [...words].sort().forEach(w => {
        const li = document.createElement('li');
        li.className = 'word-tag flex items-center gap-1.5' + (State.foundWords.has(w) ? ' found' : '');
        li.dataset.word = w;
        li.id = `tag-${w}`;
        li.title = 'Click to pulse first letter hint on board';

        const imgUrl = wordImages[w] || '';
        if (imgUrl) {
            const img = document.createElement('img');
            img.alt = 'Clue visual';
            img.className = 'w-6 h-6 rounded object-cover border border-line bg-card shrink-0';
            if (window.KlassKitMediaInput) {
                window.KlassKitMediaInput.applyImgSrc(img, imgUrl);
            } else {
                img.src = imgUrl;
            }
            li.appendChild(img);
        }

        if (!(Settings.bankMode === 'pictures' && imgUrl)) {
            const span = document.createElement('span');
            span.textContent = formatWordDisplay(w, displayMode, Settings.letterCase);
            li.appendChild(span);
        }

        li.onclick = () => hintWordFirstCell(w);
        els.bank.appendChild(li);
    });
}

function hintWordFirstCell(word) {
    if (IS_PLAYER_WINDOW || State.foundWords.has(word)) return;
    const placed = State.placedWords.find(p => p.word === word);
    if (!placed) return;
    const cell = getCell(placed.r, placed.c);
    if (!cell || cell.classList.contains('found')) return;
    cell.classList.remove('hint-pulse');
    void cell.offsetWidth;
    cell.classList.add('hint-pulse');
    Sound.click();
    setTimeout(() => cell.classList.remove('hint-pulse'), 1250);
}

function updateHUD() {
    if (els.foundCount) els.foundCount.innerText = State.foundWords.size;
    if (els.totalCount) els.totalCount.innerText = State.totalWords;
    if (State.foundWords.size === State.totalWords && State.totalWords > 0 && State.isActive) {
        endGame(true);
    }
}

function handleInput(r, c, el) {
    if (!State.isActive) return;
    if (!State.selectionStart) {
        State.selectionStart = { r, c, el };
        el.classList.add('active-start');
        Sound.tap();
    } else {
        if (State.selectionStart.r === r && State.selectionStart.c === c) {
            clearSelection();
        } else {
            checkMatch(State.selectionStart, { r, c, el });
        }
    }
}

let lastHovered = { r: -1, c: -1 };

function handleHover(r, c) {
    if (!State.selectionStart || !State.isActive) return;
    if (r === lastHovered.r && c === lastHovered.c) return;
    lastHovered = { r, c };

    document.querySelectorAll('.preview-line').forEach(el => {
        if (el.dataset.r != r || el.dataset.c != c) {
            el.classList.remove('preview-line');
        }
    });

    const path = getLine(State.selectionStart, { r, c });
    if (path) {
        path.forEach(p => {
            const cell = getCell(p.r, p.c);
            if (cell && !cell.classList.contains('found')) {
                cell.classList.add('preview-line');
            }
        });
    }
}

function checkMatch(start, end) {
    const path = getLine(start, end);
    if (!path) {
        Sound.error();
        end.el.classList.add('error');
        setTimeout(() => end.el.classList.remove('error'), 400);
        clearSelection();
        return;
    }

    const word = path.map(p => State.grid[p.r][p.c]).join('');
    const rev = word.split('').reverse().join('');
    let match = null;
    if (State.validWords.has(word) && !State.foundWords.has(word)) match = word;
    else if (State.validWords.has(rev) && !State.foundWords.has(rev)) match = rev;

    if (match) {
        Sound.success();
        path.forEach(p => getCell(p.r, p.c)?.classList.add('found'));
        const tag = document.getElementById(`tag-${match}`);
        if (tag) tag.classList.add('found');
        State.foundWords.add(match);
        updateHUD();
        broadcastState({ immediate: true });
        saveCurrentGame().catch((error) => console.error('Failed to save word-search progress:', error));
    } else {
        Sound.error();
        path.forEach(p => {
            const c = getCell(p.r, p.c);
            if (c) {
                c.classList.add('error');
                setTimeout(() => c.classList.remove('error'), 400);
            }
        });
    }
    clearSelection();
}

function getLine(s, e) {
    const dr = e.r - s.r, dc = e.c - s.c;
    if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
    const steps = Math.max(Math.abs(dr), Math.abs(dc));
    const rs = dr === 0 ? 0 : dr / steps, cs = dc === 0 ? 0 : dc / steps;
    const path = [];
    for (let i = 0; i <= steps; i++) path.push({ r: s.r + rs * i, c: s.c + cs * i });
    return path;
}

function getCell(r, c) { return document.querySelector(`.grid-cell[data-r="${r}"][data-c="${c}"]`); }

function clearSelection() {
    if (State.selectionStart) State.selectionStart.el.classList.remove('active-start');
    State.selectionStart = null;
    document.querySelectorAll('.preview-line').forEach(el => el.classList.remove('preview-line'));
}

function revealSolutions() {
    document.querySelectorAll('.grid-cell').forEach(cell => {
        if (State.solutions.has(`${cell.dataset.r},${cell.dataset.c}`)) cell.classList.add('revealed');
    });
    State.isActive = false;
    Sound.success();
    broadcastState({ immediate: true });
    saveCurrentGame().catch((error) => console.error('Failed to save word-search progress:', error));
}

function endGame(success) {
    State.isActive = false;
    if (success) {
        Sound.win();
        if (typeof confetti === 'function') {
            confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
        }
        showToast('You found everything!', 'success');
    }
    saveCurrentGame().catch((error) => console.error('Failed to save word-search progress:', error));
}

// ==================== BROADCAST CHANNEL (Student View) ====================
const BROADCAST_CHANNEL = 'word-search-sync';
const IS_PLAYER_WINDOW = typeof location !== 'undefined' && new URLSearchParams(location.search).has('player');
const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(BROADCAST_CHANNEL) : null;

let _bcThrottle = null, _bcLastTime = 0;

function broadcastState(options = {}) {
    if (!bc || IS_PLAYER_WINDOW) return;
    const now = performance.now();
    const minInterval = options.immediate ? 0 : 50;
    if (_bcThrottle) clearTimeout(_bcThrottle);
    const go = () => { _bcLastTime = performance.now(); _performBroadcast(); };
    if (now - _bcLastTime >= minInterval) go();
    else _bcThrottle = setTimeout(go, minInterval - (now - _bcLastTime));
}

function _performBroadcast() {
    const foundCells = [], revealedCells = [];
    document.querySelectorAll('.grid-cell').forEach(cell => {
        const key = `${cell.dataset.r},${cell.dataset.c}`;
        if (cell.classList.contains('found')) foundCells.push(key);
        if (cell.classList.contains('revealed')) revealedCells.push(key);
    });
    bc.postMessage({
        type: 'state-update',
        grid: State.grid,
        placedWords: State.placedWords,
        validWords: [...State.validWords],
        wordImages: { ...wordImages },
        foundWords: [...State.foundWords],
        foundCells,
        revealedCells,
        isActive: State.isActive,
        totalWords: State.totalWords,
        letterCase: Settings.letterCase,
        bankMode: Settings.bankMode,
        CELL_SIZE,
    });
}

function broadcastFullState() { broadcastState({ immediate: true }); }

if (bc && IS_PLAYER_WINDOW) {
    bc.onmessage = ({ data }) => {
        if (data.type !== 'state-update') return;
        if (window._playerRetryInterval) { clearInterval(window._playerRetryInterval); window._playerRetryInterval = null; }
        window._playerLoadingEl?.remove(); window._playerLoadingEl = null;

        State.grid = data.grid || [];
        State.placedWords = data.placedWords || [];
        State.validWords = new Set(data.validWords || []);
        wordImages = normalizeWordImagesMap(data.wordImages);
        State.foundWords = new Set(data.foundWords || []);
        State.isActive = Boolean(data.isActive);
        State.totalWords = data.totalWords || 0;
        if (data.letterCase) Settings.letterCase = data.letterCase;
        if (data.bankMode) Settings.bankMode = data.bankMode;
        CELL_SIZE = data.CELL_SIZE || CELL_SIZE;

        if (State.grid.length) {
            els.emptyStateCta?.classList.add('hidden');
            renderGrid(State.grid.length);
            renderWordBank([...State.validWords]);
            updateHUD();
            fitGridToDisplay();
        } else {
            els.grid.innerHTML = '';
            els.emptyStateCta?.classList.remove('hidden');
            renderWordBank([]);
            updateHUD();
        }
        (data.foundCells || []).forEach(key => {
            const [r, c] = key.split(',');
            getCell(r, c)?.classList.add('found');
        });
        (data.revealedCells || []).forEach(key => {
            const [r, c] = key.split(',');
            getCell(r, c)?.classList.add('revealed');
        });
        (data.foundWords || []).forEach(w => document.getElementById(`tag-${w}`)?.classList.add('found'));

        const sd = document.getElementById('student-round-display');
        if (sd) sd.textContent = `${State.foundWords.size} / ${State.totalWords}`;
    };
}

// --- INIT ---
window.onload = async () => {
    initTheme();
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) themeBtn.onclick = toggleTheme;
    const soundBtn = document.getElementById('sound-toggle');
    if (soundBtn) soundBtn.onclick = () => Sound.toggleMute();
    updateSoundToggleUI();
    loadLocalPrefs();
    applyPrefsToControls();

    if (IS_PLAYER_WINDOW) {
        document.documentElement.classList.add('player-mode');
        document.title = 'Student View | Word Search';
        document.getElementById('ws-qc-pill')?.style.setProperty('display', 'none');
        document.getElementById('ws-quick-panel')?.style.setProperty('display', 'none');
        document.getElementById('controls')?.style.setProperty('display', 'none');
        document.getElementById('btn-open-player')?.style.setProperty('display', 'none');
        document.getElementById('give-up-btn')?.style.setProperty('display', 'none');
        document.getElementById('clear-board-btn')?.style.setProperty('display', 'none');
        document.getElementById('sound-toggle')?.style.setProperty('display', 'none');
        document.getElementById('confirm-modal')?.style.setProperty('display', 'none');
        document.getElementById('player-toolbar')?.classList.remove('hidden');
        if (window.lucide) lucide.createIcons();
        const loadingEl = document.createElement('div');
        loadingEl.className = 'fixed top-4 right-4 z-[9999] flex items-center gap-2 px-4 py-2.5 bg-card/95 border-2 border-line rounded-full shadow-hard-sm backdrop-blur-sm';
        loadingEl.innerHTML = `<svg class="w-4 h-4 animate-spin text-blue" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M12 2a10 10 0 1 0 10 10"/></svg><span class="font-bold text-xs text-ink-muted uppercase tracking-widest">Connecting...</span>`;
        document.body.appendChild(loadingEl);
        window._playerLoadingEl = loadingEl;
        const ping = () => bc?.postMessage({ type: 'player-ready' });
        ping(); window._playerRetryInterval = setInterval(ping, 2000);
        return;
    }

    await initDB();
    if (typeof initWsBulkImportAndPresets === 'function') initWsBulkImportAndPresets();
    if (typeof requireAuth === 'function') await requireAuth();

    initWsSetsLib();
    wsInitializing = true;
    const boot = wsSetsLib ? wsSetsLib.initLocal() : { workspace: null };
    if (boot && boot.workspace) {
        applyWsWorkspaceData(boot.workspace, { source: 'local' });
    }
    wsInitializing = false;
    wsSetsLib?.renderBar();
    if (wsSetsLib) {
        await wsSetsLib.runLegacyImport();
        await wsSetsLib.syncFromCloud();
    }
    await renderSavedPuzzleSelector(false);

    els.input?.addEventListener('input', () => {
        markWsDirty();
    });

    if (els.sizeSlider) {
        els.sizeSlider.oninput = (e) => {
            const val = parseInt(e.target.value, 10) || 10;
            Settings.gridSize = val;
            if (els.sizeDisplay) els.sizeDisplay.innerText = `${val}x${val}`;
            saveLocalPrefs();
            markWsDirty();
            syncQuickControlsUI();
        };
    }

    document.querySelectorAll('input[name="ws-letter-case"]').forEach((r) => {
        r.addEventListener('change', () => {
            Settings.letterCase = r.value === 'lower' ? 'lower' : 'upper';
            saveLocalPrefs();
            markWsDirty();
            syncQuickControlsUI();
            if (State.grid.length) {
                renderGrid(State.grid.length);
                renderWordBank(Array.from(State.validWords));
                preparePrintVersion(WorksheetPreview.asKey);
                broadcastFullState();
            }
        });
    });

    els.bankMode?.addEventListener('change', () => {
        Settings.bankMode = els.bankMode.value;
        saveLocalPrefs();
        markWsDirty();
        const dockBank = document.getElementById('ws-dock-bank-mode');
        if (dockBank) dockBank.value = Settings.bankMode;
        if (State.validWords.size) {
            renderWordBank(Array.from(State.validWords));
            preparePrintVersion(WorksheetPreview.asKey);
            broadcastFullState();
        }
    });

    initQuickCustomAndWorksheetDock();

    if (els.zoomIn) els.zoomIn.onclick = () => { CELL_SIZE = Math.min(CELL_SIZE + 5, 80); updateGridSize(); };
    if (els.zoomOut) els.zoomOut.onclick = () => { CELL_SIZE = Math.max(CELL_SIZE - 5, 25); updateGridSize(); };

    if (els.generateBtn) {
        els.generateBtn.onclick = async () => {
            const words = parseWsWordsList();
            if (words.length < 1) return showToast('Enter some words!', 'error');

            currentSavedPuzzleId = null;
            if (els.savedPuzzleNameInput) els.savedPuzzleNameInput.value = '';
            if (els.savedPuzzleSelect) els.savedPuzzleSelect.value = '';

            await initGame(parseInt(els.sizeSlider.value, 10) || 10, words);
            if (window.innerWidth < 768) toggleControlPanel(true);
        };
    }

    document.querySelectorAll('[data-ws-tab]').forEach((tabBtn) => {
        tabBtn.addEventListener('click', () => {
            const target = tabBtn.dataset.wsTab;
            document.querySelectorAll('[data-ws-tab]').forEach((btn) => {
                const on = btn.dataset.wsTab === target;
                btn.classList.toggle('active', on);
                btn.setAttribute('aria-selected', on ? 'true' : 'false');
            });
            document.getElementById('ws-panel-words')?.classList.toggle('hidden', target !== 'words');
            document.getElementById('ws-panel-sheet')?.classList.toggle('hidden', target !== 'sheet');
            Sound.click();
        });
    });

    updateWordCountBadge();

    els.input?.addEventListener('input', updateWordCountBadge);

    document.getElementById('tidy-btn')?.addEventListener('click', () => {
        if (!els.input) return;
        const items = els.input.value
            .split(/[\n,]+/)
            .map(s => s.trim().toUpperCase().replace(/[^A-Z]/g, ''))
            .filter(Boolean);
        const unique = Array.from(new Set(items));
        els.input.value = unique.join(', ');
        updateWordCountBadge();
        renderWordImagesPanel();
        markWsDirty();
        Sound.click();
    });

    ['custom-title', 'custom-subtitle'].forEach((id) => {
        document.getElementById(id)?.addEventListener('input', () => {
            if (id === 'custom-title') {
                activePrintTitle = document.getElementById('custom-title')?.value?.trim() || '';
            }
            markWsDirty();
            preparePrintVersion(false);
        });
    });

    document.getElementById('dedupe-btn')?.addEventListener('click', dedupeWords);
    document.getElementById('clear-words-btn')?.addEventListener('click', () => {
        if (els.input) els.input.value = '';
        wordImages = {};
        updateWordCountBadge();
        renderWordImagesPanel();
        markWsDirty();
        Sound.back();
    });

    els.clearBoardBtn?.addEventListener('click', clearBoardProgress);

    if (els.giveUpBtn) els.giveUpBtn.onclick = () => document.getElementById('confirm-modal')?.classList.remove('hidden');
    document.getElementById('cancel-reveal')?.addEventListener('click', () => document.getElementById('confirm-modal')?.classList.add('hidden'));
    document.getElementById('confirm-reveal')?.addEventListener('click', () => {
        revealSolutions();
        document.getElementById('confirm-modal')?.classList.add('hidden');
    });

    document.querySelectorAll('.preset-btn').forEach(btn => {
        btn.onclick = async () => {
            if (els.input && els.input.value.trim()) {
                const ok = await wsConfirmModal('Load Example?', 'Loading this preset will replace your current word list. Continue?', 'Load Preset');
                if (!ok) return;
            }
            wsSetsLib?.detachActiveSet();
            if (els.input) els.input.value = btn.dataset.words || '';
            wordImages = {};
            renderWordImagesPanel();
            markWsDirty();
            els.generateBtn?.click();
            Sound.click();
        };
    });

    window.addEventListener('resize', () => { if (State.grid.length) fitGridToDisplay(); });

    if (window.innerWidth < 768) toggleControlPanel(true);

    bindWordImagesEvents();
    els.input?.addEventListener('input', () => renderWordImagesPanel());
    renderWordImagesPanel();

    if (bc) {
        bc.onmessage = (evt) => { if (evt.data?.type === 'player-ready') broadcastFullState(); };
    }
    document.getElementById('btn-open-player')?.addEventListener('click', () => {
        window.open(location.pathname + '?player=1', 'word-search-student', 'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no');
    });
};

let wsBulkModalInstance = null;
function initWsBulkImportAndPresets() {
    if (wsBulkModalInstance || !window.KlassKitBulkImport) return;
    wsBulkModalInstance = window.KlassKitBulkImport.create({
        id: 'ws-bulk-import-overlay',
        title: 'Paste Word List',
        subtitle: 'Printable word-search puzzle — copy AI template or paste word list',
        accentColor: 'orange',
        unitLabel: 'word',
        unitLabelPlural: 'words',
        confirmText: 'Import & Build',
        guideItems: [
            { label: 'Title (Optional)', syntax: '## Space Vocabulary', color: 'orange', desc: 'Updates the Set Name field automatically.' },
            { label: 'Comma or Line List', syntax: 'APPLE, BANANA\nCHERRY', color: 'green', desc: 'Paste one word per line or comma-separated (letters A–Z, min 2 letters).' },
            { label: 'Word Pairs / Lists', syntax: '1. PLANET : Earth orbits\n- GRAVITY', color: 'blue', desc: 'Bullets, numbers, and clues after :, |, or - are stripped automatically.' },
            { label: 'Comments', syntax: '// or # Unit 4 Science', color: 'pink', desc: 'Lines starting with // or single # are ignored.' }
        ],
        tips: [
            '<strong>Recommended Count:</strong> <b>8–15 words</b> fit cleanly into standard 10×10 to 14×14 classroom grids.',
            '<strong>Comments:</strong> Lines starting with <code>//</code> or single <code>#</code> are ignored.'
        ],
        placeholder: '## Science Vocabulary\nGRAVITY\nECLIPSE, ORBIT\n1. GALAXY : Spiral star system\n2. COMET',
        template: `// ============================================================
//  KLASSKIT WORD SEARCH MAKER (PRINTABLE GRID PUZZLE) TEMPLATE
//  Generates a printable & interactive Word Search puzzle + answer key.
//  Lines starting with // or single # are ignored comments.
// ============================================================
//
// Format:
// ## Set Title            (optional name for your word set)
// List one word per line, comma-separated, or WORD : Clue (clues are stripped).
// Rules: Letters A–Z only, minimum 2 letters per word.
// Recommended: 8–15 words per puzzle.

## Space & Science
PLANET
GALAXY
ORBIT
ECLIPSE
GRAVITY
COMET
NEBULA
ASTEROID
METEOR
TELESCOPE`,
        sample: 'GRAVITY, ECLIPSE, ORBIT, GALAXY, MOLECULE, COMET, NEBULA, ENERGY, MAGNET, PRISM',
        options: [
            { id: 'append', label: 'Append to current vocabulary box', defaultChecked: false }
        ],
        onCopyTemplate: () => showToast('Template copied — paste into any AI or editor!', 'success'),
        parse(rawText) {
            const lines = String(rawText || '').replace(/\r\n?/g, '\n').split('\n');
            const words = [];
            const seen = new Set();
            const warnings = [];
            let title = '';

            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed || trimmed.startsWith('//')) continue;
                if (trimmed.startsWith('##')) {
                    title = trimmed.slice(2).trim();
                    continue;
                }
                if (trimmed.startsWith('#')) continue;
                const parts = trimmed.split(',');
                for (let part of parts) {
                    part = part.trim()
                        .replace(/^[-*•]\s+/, '')
                        .replace(/^\d+[\).\]]\s+/, '');
                    const head = part.split(/\s*(?:\||::|:|\s+[-–—]\s+)\s*/)[0].trim();
                    const clean = head.toUpperCase().replace(/[^A-Z]/g, '');
                    if (!clean) continue;
                    if (clean.length < 2) {
                        warnings.push(`Skipped "${head}" (too short for grid).`);
                        continue;
                    }
                    if (!seen.has(clean)) {
                        seen.add(clean);
                        words.push(clean);
                    }
                }
            }

            return {
                items: words,
                title,
                warnings: warnings.slice(0, 4),
                badges: words.map(w => ({ label: w, tone: 'orange' }))
            };
        },
        async onImport(result, optionValues) {
            const imported = result.items || [];
            if (!imported.length) return false;
            if (!(optionValues && optionValues.append)) {
                wsSetsLib?.detachActiveSet();
                activePrintTitle = result.title || '';
                wordImages = {};
            } else if (result.title && !activePrintTitle) {
                activePrintTitle = result.title;
            }
            let finalWords = imported;
            if (optionValues && optionValues.append && els.input.value.trim()) {
                const existing = els.input.value
                    .split(/[,\n]+/)
                    .map(w => w.trim().toUpperCase().replace(/[^A-Z]/g, ''))
                    .filter(Boolean);
                finalWords = Array.from(new Set([...existing, ...imported]));
                els.input.value = finalWords.join(', ');
            } else {
                els.input.value = imported.join(', ');
            }
            renderWordImagesPanel();
            markWsDirty();
            if (els.generateBtn?.onclick) {
                els.generateBtn.click();
            } else {
                await initGame(parseInt(els.sizeSlider?.value, 10) || 10, finalWords);
            }
            showToast(`Imported ${imported.length} words!`, 'success');
            return true;
        }
    });

    document.getElementById('btn-bulk-import')?.addEventListener('click', () => wsBulkModalInstance.open());

    window.KlassKitBulkImport.mountPresets({
        container: '#cefr-presets-slot',
        url: 'presets.json',
        title: 'CEFR Word Sets',
        collapsible: true,
        getMeta: (p) => ({ icon: 'hash', label: `${(p.words || []).length}w` }),
        onSelect: async (preset) => {
            const words = (preset.words || [])
                .map(w => String(w).trim().toUpperCase().replace(/[^A-Z]/g, ''))
                .filter(Boolean);
            if (!words.length) return;
            wsSetsLib?.detachActiveSet();
            els.input.value = words.join(', ');
            wordImages = {};
            renderWordImagesPanel();
            currentSavedPuzzleId = null;
            if (els.savedPuzzleNameInput) els.savedPuzzleNameInput.value = '';
            if (els.savedPuzzleSelect) els.savedPuzzleSelect.value = '';
            markWsDirty();
            await initGame(parseInt(els.sizeSlider.value, 10) || 10, words);
            if (window.innerWidth < 768) toggleControlPanel(true);
            showToast(`Loaded "${preset.title}" (${preset.level})`, 'success');
        }
    });
}

// --- PRINT MODE (Vector SVG Renderer) ---
let printingAsKey = false;
let printingCustomWords = false;
const CustomPrintConfig = {
    style: 'grass', // 'grass' | 'cards' | 'large'
    size: 'lg',     // 'md' | 'lg' | 'xl'
    mode: 'full',   // 'full' | 'hints'
    showLengths: true
};

window.openCustomPrintModal = function () {
    if (!State.grid || !State.grid.length) {
        showToast('Build a puzzle first before printing word slips!', 'warning');
        Sound.error();
        return;
    }
    const modal = document.getElementById('custom-print-modal');
    if (!modal) return;
    const picsEl = document.getElementById('ws-custom-pictures');
    if (picsEl) picsEl.checked = Settings.bankMode === 'pictures';
    modal.classList.remove('hidden');
    if (typeof lucide !== 'undefined') lucide.createIcons();
};

window.closeCustomPrintModal = function () {
    const modal = document.getElementById('custom-print-modal');
    if (modal) modal.classList.add('hidden');
};

window.setCustomPrintStyle = function (style) {
    CustomPrintConfig.style = style;
    document.querySelectorAll('[data-ws-print-style]').forEach(btn => {
        const active = btn.getAttribute('data-ws-print-style') === style;
        btn.classList.toggle('bg-blue', active);
        btn.classList.toggle('text-on-blue', active);
        btn.classList.toggle('border-blue', active);
        btn.classList.toggle('bg-surface-muted', !active);
        btn.classList.toggle('text-ink', !active);
        btn.classList.toggle('border-line', !active);
    });
};

window.setCustomPrintSize = function (size) {
    CustomPrintConfig.size = size;
    document.querySelectorAll('[data-ws-print-size]').forEach(btn => {
        const active = btn.getAttribute('data-ws-print-size') === size;
        btn.classList.toggle('bg-green', active);
        btn.classList.toggle('text-on-green', active);
        btn.classList.toggle('border-green', active);
        btn.classList.toggle('bg-surface-muted', !active);
        btn.classList.toggle('text-ink', !active);
        btn.classList.toggle('border-line', !active);
    });
};

window.applyCustomPrint = function () {
    const hintsEl = document.getElementById('ws-custom-hints');
    const picsEl = document.getElementById('ws-custom-pictures');
    const lenEl = document.getElementById('ws-custom-lengths');
    CustomPrintConfig.mode = picsEl?.checked ? 'pictures' : (hintsEl?.checked ? 'hints' : 'full');
    CustomPrintConfig.showLengths = lenEl ? Boolean(lenEl.checked) : true;
    closeCustomPrintModal();
    window.setPrintMode('custom-words', false);
};

let skipNextBeforePrint = false;

window.setPrintMode = async function (mode, asKey = false) {
    if (!State.grid || !State.grid.length) {
        showToast('Build a puzzle first before printing!', 'warning');
        Sound.error();
        return;
    }
    const printArea = document.getElementById('print-area');
    if (!printArea) return;
    printingCustomWords = mode === 'custom-words';
    printArea.classList.toggle('print-custom-words', printingCustomWords);
    if (mode === 'separate') {
        printArea.classList.add('print-separate-pages');
    } else {
        printArea.classList.remove('print-separate-pages');
    }
    printingAsKey = Boolean(asKey);
    preparePrintVersion(printingAsKey);
    if (window.KlassKitMediaInput?.waitForImages) {
        await window.KlassKitMediaInput.waitForImages(printArea);
    }
    skipNextBeforePrint = true;
    originalPrint.call(window);
};

const originalPrint = window.print;
window.print = function () {
    preparePrintVersion(printingAsKey);
    originalPrint.call(window);
};

window.addEventListener('beforeprint', () => {
    if (skipNextBeforePrint) {
        skipNextBeforePrint = false;
        return;
    }
    preparePrintVersion(printingAsKey);
});

window.addEventListener('afterprint', () => {
    skipNextBeforePrint = false;
    printingAsKey = WorksheetPreview.asKey;
    printingCustomWords = false;
    const printArea = document.getElementById('print-area');
    if (printArea) {
        printArea.classList.remove('print-custom-words');
        printArea.classList.toggle('print-separate-pages', WorksheetPreview.layout === 'separate');
    }
    preparePrintVersion(WorksheetPreview.asKey);
});

function buildPrintWordSearchSVG({ grid, placedWords, solutions, gridSizeMm, letterCase, asKey }) {
    const size = grid.length;
    const U = 100;
    const cellSizeMm = gridSizeMm / size;

    const outerStroke = Math.max(4.4, Math.min(9.0, +((0.68 / cellSizeMm) * U).toFixed(2)));
    const innerStroke = Math.max(2.6, Math.min(5.4, +((0.36 / cellSizeMm) * U).toFixed(2)));
    const shadowOffset = Math.max(4.5, Math.min(11.0, +((0.80 / cellSizeMm) * U).toFixed(2)));
    const padTL = Math.ceil(outerStroke * 0.75);
    const padBR = Math.ceil(shadowOffset + outerStroke * 0.75);
    const vbW = size * U + padTL + padBR;
    const vbH = size * U + padTL + padBR;
    const svgSizeMm = (vbW / U) * cellSizeMm;

    const innerPaths = [];
    for (let i = 1; i < size; i++) {
        innerPaths.push(`M${i * U} 0V${size * U}`);
        innerPaths.push(`M0 ${i * U}H${size * U}`);
    }

    const answerCapsules = [];
    if (asKey) {
        if (Array.isArray(placedWords) && placedWords.length > 0) {
            const capsulePalettes = [
                { fill: '#fce7f3', stroke: '#ec4899' },
                { fill: '#e0f2fe', stroke: '#0284c7' },
                { fill: '#dcfce7', stroke: '#16a34a' },
                { fill: '#ffedd5', stroke: '#ea580c' }
            ];
            const capStroke = Math.max(3.6, +(outerStroke * 0.72).toFixed(2));
            const capH = 72;
            const capRx = 36;
            placedWords.forEach((pw, idx) => {
                if (!pw || !pw.word) return;
                const pal = capsulePalettes[idx % capsulePalettes.length];
                const sx = pw.c * U + 50;
                const sy = pw.r * U + 50;
                const ex = (pw.c + pw.dc * (pw.word.length - 1)) * U + 50;
                const ey = (pw.r + pw.dr * (pw.word.length - 1)) * U + 50;
                const mx = (sx + ex) / 2;
                const my = (sy + ey) / 2;
                const dist = Math.hypot(ex - sx, ey - sy);
                const deg = +((Math.atan2(ey - sy, ex - sx) * 180) / Math.PI).toFixed(2);
                const capW = +(dist + capH).toFixed(2);
                answerCapsules.push(
                    `<rect x="${(-capW / 2).toFixed(2)}" y="${(-capH / 2).toFixed(2)}" width="${capW}" height="${capH}" rx="${capRx}" ry="${capRx}" transform="translate(${mx.toFixed(2)} ${my.toFixed(2)}) rotate(${deg})" fill="${pal.fill}" fill-opacity="0.58" stroke="${pal.stroke}" stroke-width="${capStroke}"/>`
                );
            });
        } else if (solutions && solutions.size > 0) {
            const capStroke = Math.max(3.6, +(outerStroke * 0.72).toFixed(2));
            solutions.forEach((key) => {
                const [rStr, cStr] = String(key).split(',');
                const r = parseInt(rStr, 10);
                const c = parseInt(cStr, 10);
                if (!Number.isFinite(r) || !Number.isFinite(c)) return;
                answerCapsules.push(
                    `<rect x="${c * U + 12}" y="${r * U + 12}" width="76" height="76" rx="18" ry="18" fill="#fce7f3" fill-opacity="0.65" stroke="#ec4899" stroke-width="${capStroke}"/>`
                );
            });
        }
    }

    const lower = letterCase === 'lower';
    const textYOffset = lower ? 66.5 : 69.5;
    const letterEls = [];
    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            const rawCh = grid[r]?.[c] || '';
            const ch = lower ? rawCh.toLowerCase() : rawCh.toUpperCase();
            const isSol = asKey && solutions?.has(`${r},${c}`);
            const fill = asKey ? (isSol ? '#0f172a' : '#94a3b8') : '#0f172a';
            const weight = asKey ? (isSol ? '700' : '600') : '700';
            letterEls.push(
                `<text x="${c * U + 50}" y="${r * U + textYOffset}" font-family="Fredoka, sans-serif" font-weight="${weight}" font-size="56" fill="${fill}" text-anchor="middle">${escapeHtml(ch)}</text>`
            );
        }
    }

    const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svgEl.setAttribute('class', 'ws-print-svg');
    svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svgEl.setAttribute('viewBox', `0 0 ${vbW} ${vbH}`);
    svgEl.setAttribute('width', `${svgSizeMm.toFixed(2)}mm`);
    svgEl.setAttribute('height', `${svgSizeMm.toFixed(2)}mm`);
    svgEl.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svgEl.setAttribute('role', 'img');
    svgEl.setAttribute('aria-label', 'Word search puzzle grid');
    svgEl.style.width = `${svgSizeMm.toFixed(2)}mm`;
    svgEl.style.height = `${svgSizeMm.toFixed(2)}mm`;

    const boardLen = size * U;
    const shadowFill = asKey ? '#f5d0de' : '#cbd5e1';

    svgEl.innerHTML = [
        `<g transform="translate(${padTL} ${padTL})">`,
        `<rect x="${shadowOffset}" y="${shadowOffset}" width="${boardLen}" height="${boardLen}" fill="${shadowFill}" shape-rendering="crispEdges"/>`,
        `<rect x="0" y="0" width="${boardLen}" height="${boardLen}" fill="#ffffff" shape-rendering="crispEdges"/>`,
        innerPaths.length
            ? `<path d="${innerPaths.join('')}" fill="none" stroke="#334155" stroke-width="${innerStroke}" stroke-linecap="square"/>`
            : '',
        asKey && answerCapsules.length
            ? `<g>${answerCapsules.join('')}</g>`
            : '',
        `<rect x="0" y="0" width="${boardLen}" height="${boardLen}" fill="none" stroke="#0f172a" stroke-width="${outerStroke}"/>`,
        `<g text-rendering="geometricPrecision">${letterEls.join('')}</g>`,
        '</g>'
    ].join('');

    return { svgEl, svgSizeMm };
}

function preparePrintVersion(asKey = WorksheetPreview.asKey) {
    const printArea = document.getElementById('print-area');
    const gridContainer = document.getElementById('print-grid-container');
    const printBank = document.getElementById('print-word-bank');
    const countBanner = document.getElementById('print-count-banner');
    if (!printArea || !gridContainer || !printBank) return;

    const libTitle = wsSetsLib && wsSetsLib.getActiveId() ? wsSetsLib.getActiveTitle() : '';
    const presetName = (libTitle || activePrintTitle || '').trim();
    const savedName = (els.savedPuzzleNameInput?.value || '').trim();
    const validPreset = presetName && presetName.toLowerCase() !== 'new preset' && presetName.toLowerCase() !== 'untitled' ? presetName : '';
    const validSaved = savedName && savedName.toLowerCase() !== 'new preset' && savedName.toLowerCase() !== 'untitled' ? savedName : '';
    const customTitle = document.getElementById('custom-title')?.value?.trim() || '';
    const customSubtitle = document.getElementById('custom-subtitle')?.value?.trim() || '';
    const baseTitle = customTitle || validPreset || validSaved || 'Word Search';

    const dirParts = ['Horizontal & Vertical'];
    if (Difficulty.allowDiagonal) dirParts.push('Diagonal');
    if (Difficulty.allowBackwards) dirParts.push('Backwards');
    const dirSummary = dirParts.join(' + ');

    const headingEl = document.getElementById('print-heading');
    const subEl = document.getElementById('print-subheading');
    const badgeEl = document.getElementById('print-mode-badge');
    const page2TitleEl = printArea.querySelector('.ws-print-page2-title');
    const countEl = document.getElementById('print-word-count');
    const footerNoteEl = document.getElementById('print-footer-note');
    const footerNoteP1El = document.getElementById('print-footer-note-p1');

    printArea.classList.toggle('print-answer-key', Boolean(asKey));
    if (headingEl) headingEl.textContent = baseTitle;
    if (subEl) {
        if (asKey) {
            subEl.textContent = `Teacher Reference Sheet showing all hidden word paths (${dirSummary}).`;
        } else if (customSubtitle) {
            subEl.textContent = customSubtitle;
        } else if (Settings.bankMode === 'count') {
            subEl.textContent = `Challenge Mode: Find and circle all hidden words without a word list (${dirSummary}).`;
        } else if (Settings.bankMode === 'hints') {
            subEl.textContent = `Use the first-letter hints below to find and circle each hidden word (${dirSummary}).`;
        } else if (Settings.bankMode === 'pictures') {
            subEl.textContent = `Use the picture clues below to find and circle each hidden word (${dirSummary}).`;
        } else {
            subEl.textContent = `Find and circle all hidden words in the grid (${dirSummary}).`;
        }
    }
    if (badgeEl) {
        badgeEl.hidden = !asKey;
        badgeEl.classList.toggle('hidden', !asKey);
        badgeEl.style.display = asKey ? 'inline-block' : 'none';
    }
    if (page2TitleEl) page2TitleEl.textContent = asKey ? `${baseTitle} — Word Bank (Key)` : `${baseTitle} — Word Bank`;

    const wordsList = Array.from(State.validWords || []).sort();
    const gridSize = State.grid.length || 10;
    const isSeparate = printArea.classList.contains('print-separate-pages');
    const noteText = `${gridSize}×${gridSize} Grid · ${wordsList.length} Word${wordsList.length === 1 ? '' : 's'} · ${dirSummary}`;
    if (countEl) countEl.textContent = `${wordsList.length} Word${wordsList.length === 1 ? '' : 's'}`;
    if (footerNoteP1El) footerNoteP1El.textContent = isSeparate ? `${noteText} · Page 1 of 2` : noteText;
    if (footerNoteEl) footerNoteEl.textContent = isSeparate ? `${noteText} · Page 2 of 2` : noteText;

    gridContainer.innerHTML = '';
    printBank.innerHTML = '';
    if (countBanner) {
        countBanner.textContent = '';
        countBanner.classList.add('hidden');
    }
    printBank.classList.remove('hidden');

    if (!State.grid.length) return;

    const effectiveBankMode = asKey ? 'full' : Settings.bankMode;
    const bankCols = effectiveBankMode === 'hints'
        ? (wordsList.length > 8 ? 3 : 2)
        : (wordsList.length > 15 ? 4 : 3);
    printArea.style.setProperty('--ws-bank-cols', String(bankCols));

    const bankRows = effectiveBankMode === 'count' ? 1 : Math.max(1, Math.ceil(wordsList.length / bankCols));
    printArea.classList.remove('ws-bank-compact', 'ws-bank-dense');
    if (!isSeparate && effectiveBankMode !== 'count') {
        if (bankRows > 7) printArea.classList.add('ws-bank-dense');
        else if (bankRows > 5) printArea.classList.add('ws-bank-compact');
    }

    let gridSizeMm;
    if (isSeparate) {
        gridSizeMm = 170;
    } else {
        const hasImages = effectiveBankMode !== 'count' && wordsList.some(w => Boolean(wordImages[w]));
        const rowStep = hasImages ? 13.5 : (bankRows > 7 ? 5.2 : bankRows > 5 ? 6.0 : 6.8);
        const estBankH = effectiveBankMode === 'count'
            ? 24
            : (18 + bankRows * rowStep);
        const overhead = asKey ? 48 : 43;
        gridSizeMm = Math.max(90, Math.min(162, 268 - overhead - estBankH));
    }

    const { svgEl } = buildPrintWordSearchSVG({
        grid: State.grid,
        placedWords: State.placedWords,
        solutions: State.solutions,
        gridSizeMm,
        letterCase: Settings.letterCase,
        asKey: Boolean(asKey)
    });
    gridContainer.appendChild(svgEl);

    if (effectiveBankMode === 'count') {
        printBank.classList.add('hidden');
        if (countBanner) {
            countBanner.classList.remove('hidden');
            countBanner.textContent = `Challenge: Find and circle all ${wordsList.length} hidden word${wordsList.length === 1 ? '' : 's'} in the grid above!`;
        }
    } else {
        const modeForText = (effectiveBankMode === 'hints' || effectiveBankMode === 'pictures') ? 'hints' : 'full';
        wordsList.forEach(w => {
            const li = document.createElement('li');
            const imgUrl = wordImages[w] || '';
            const isPicOnly = effectiveBankMode === 'pictures' && Boolean(imgUrl);
            li.className = 'print-word' + (isPicOnly ? ' is-picture-only' : '');
            if (imgUrl) {
                const img = document.createElement('img');
                img.alt = 'Clue visual';
                img.className = 'ws-print-word-img';
                if (window.KlassKitMediaInput) {
                    window.KlassKitMediaInput.applyImgSrc(img, imgUrl);
                } else {
                    img.src = imgUrl;
                }
                li.appendChild(img);
            }
            if (!isPicOnly) {
                const span = document.createElement('span');
                span.textContent = formatWordDisplay(w, modeForText, Settings.letterCase);
                li.appendChild(span);
            }
            printBank.appendChild(li);
        });
    }

    renderCustomPrintWords({ baseTitle, wordsList });
}

function renderCustomPrintWords({ baseTitle, wordsList }) {
    const container = document.getElementById('print-custom-words-container');
    if (!container) return;

    container.className = `ws-custom-wrap ws-custom-${CustomPrintConfig.style} ws-size-${CustomPrintConfig.size}`;
    if (!wordsList || !wordsList.length) {
        container.innerHTML = '';
        return;
    }

    const scissorSvg = '<svg class="ws-cut-scissor" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/></svg>';

    const buildWordMarkup = (w, i) => {
        const imgUrl = wordImages[w] || '';
        const modeForText = CustomPrintConfig.mode === 'pictures' ? 'hints' : CustomPrintConfig.mode;
        const display = formatWordDisplay(w, modeForText, Settings.letterCase);
        const lenBadge = CustomPrintConfig.showLengths ? `<span class="ws-custom-len">(${w.length} letters)</span>` : '';
        const imgHtml = imgUrl ? `<img class="ws-custom-img" data-ws-custom-img="${escapeHtml(w)}" alt="Clue visual">` : '';
        const textHtml = (CustomPrintConfig.mode === 'pictures' && imgUrl) ? '' : `<div class="ws-custom-text">${escapeHtml(display)}</div>`;
        return `
            <div class="ws-custom-meta">
                <span class="ws-custom-num">#${i + 1}</span>
                ${lenBadge}
            </div>
            ${imgHtml}
            ${textHtml}
        `;
    };

    if (CustomPrintConfig.style === 'grass') {
        container.innerHTML = `
            <div class="ws-custom-banner">
                <div>
                    <h2 class="ws-custom-title">${escapeHtml(baseTitle)} — Cut-Out Word Strips</h2>
                    <p class="ws-custom-sub">Cut along the dashed lines from the right edge toward the spine like paper grass, or snip strips loose!</p>
                </div>
                <span class="ws-custom-count">${wordsList.length} Words</span>
            </div>
            <div class="ws-grass-sheet">
                <div class="ws-grass-spine"><span>${escapeHtml(baseTitle)}</span></div>
                <div class="ws-grass-strips">
                    ${wordsList.map((w, i) => `
                        <div class="ws-grass-strip">
                            <div class="ws-grass-cut-line">${scissorSvg}</div>
                            <div class="ws-grass-strip-body">${buildWordMarkup(w, i)}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    } else if (CustomPrintConfig.style === 'cards') {
        container.innerHTML = `
            <div class="ws-custom-banner">
                <div>
                    <h2 class="ws-custom-title">${escapeHtml(baseTitle)} — Cut-Out Word Cards</h2>
                    <p class="ws-custom-sub">Cut along the dashed borders to make individual word cards or station slips.</p>
                </div>
                <span class="ws-custom-count">${wordsList.length} Cards</span>
            </div>
            <div class="ws-cards-grid">
                ${wordsList.map((w, i) => `
                    <div class="ws-cut-card">
                        <span class="ws-card-scissor">${scissorSvg}</span>
                        ${buildWordMarkup(w, i)}
                    </div>
                `).join('')}
            </div>
        `;
    } else {
        container.innerHTML = `
            <div class="ws-custom-banner">
                <div>
                    <h2 class="ws-custom-title">${escapeHtml(baseTitle)} — Large Print Word Bank</h2>
                    <p class="ws-custom-sub">Enlarged word list for easy classroom reading.</p>
                </div>
                <span class="ws-custom-count">${wordsList.length} Words</span>
            </div>
            <div class="ws-large-grid">
                ${wordsList.map((w, i) => `<div class="ws-large-row">${buildWordMarkup(w, i)}</div>`).join('')}
            </div>
        `;
    }
    if (window.KlassKitMediaInput) {
        container.querySelectorAll('img[data-ws-custom-img]').forEach((imgEl) => {
            const w = imgEl.getAttribute('data-ws-custom-img');
            if (w && wordImages[w]) window.KlassKitMediaInput.applyImgSrc(imgEl, wordImages[w]);
        });
    }
    window.__kkWorksheetView?.fit?.();
}

// ============================================================================
// QUICK / CUSTOM DUAL-MODE & WORKSHEET CONTROL DOCK
// ============================================================================
const WS_QC_MODE_KEY = 'kk_ws_qc_mode';
let currentUiMode = 'quick';
let wsLiveBuildTimer = null;
const WorksheetPreview = {
    layout: 'combined', // 'combined' | 'separate'
    asKey: false
};

function setQuickCollapsed(collapsed) {
    const consoleEl = document.getElementById('game-console');
    if (!consoleEl) return;
    consoleEl.classList.toggle('kk-quick-collapsed', Boolean(collapsed));
    setTimeout(() => {
        window.__kkWorksheetView?.fit?.();
        fitGridToDisplay();
    }, 60);
}

function scheduleWsQuickLiveBuild() {
    clearTimeout(wsLiveBuildTimer);
    wsLiveBuildTimer = setTimeout(() => {
        if (currentUiMode !== 'quick') return;
        const words = parseWsWordsList();
        if (words.length >= 1) {
            initGame(parseInt(els.sizeSlider?.value || Settings.gridSize || '10', 10) || 10, words, { silent: true });
        }
    }, 380);
}

function updateQuickWordCount() {
    const qInput = document.getElementById('ws-quick-input');
    const qBadge = document.getElementById('ws-quick-count');
    if (!qInput || !qBadge) return;
    const count = parseWsWordsList(qInput.value).length;
    qBadge.textContent = `${count} ${count === 1 ? 'word' : 'words'}`;
}

function syncQuickControlsUI() {
    const sizeVal = parseInt(els.sizeSlider?.value || Settings.gridSize || '10', 10);
    document.querySelectorAll('.ws-quick-size-btn').forEach((btn) => {
        btn.classList.toggle('active', parseInt(btn.dataset.quickSize, 10) === sizeVal);
    });
    document.querySelectorAll('.ws-quick-case-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.quickCase === Settings.letterCase);
    });
    const dockCase = document.getElementById('ws-dock-case');
    if (dockCase) dockCase.textContent = Settings.letterCase === 'lower' ? 'abc' : 'ABC';
    const dockBank = document.getElementById('ws-dock-bank-mode');
    if (dockBank) dockBank.value = Settings.bankMode || 'full';
}

window.setQuickSize = function (size) {
    const parsed = parseInt(size, 10) || 10;
    Settings.gridSize = parsed;
    if (els.sizeSlider) els.sizeSlider.value = String(parsed);
    if (els.sizeDisplay) els.sizeDisplay.innerText = `${parsed}x${parsed}`;
    saveLocalPrefs();
    markWsDirty();
    syncQuickControlsUI();
    Sound.click();
    const words = parseWsWordsList();
    if (words.length >= 1) {
        initGame(parsed, words, { silent: true });
    }
};

window.setQuickCase = function (letterCase) {
    Settings.letterCase = letterCase === 'lower' ? 'lower' : 'upper';
    document.querySelectorAll('input[name="ws-letter-case"]').forEach((r) => {
        r.checked = r.value === Settings.letterCase;
    });
    saveLocalPrefs();
    markWsDirty();
    syncQuickControlsUI();
    if (State.grid.length) {
        renderGrid(State.grid.length);
        renderWordBank(Array.from(State.validWords));
        preparePrintVersion(WorksheetPreview.asKey);
        broadcastFullState();
    }
    Sound.click();
};

window.openQuickEditor = function () {
    window.setUiMode('quick', true);
    setQuickCollapsed(false);
    const qInput = document.getElementById('ws-quick-input');
    setTimeout(() => qInput?.focus(), 40);
    Sound.click();
};

window.setUiMode = function (mode, persist = true) {
    currentUiMode = mode === 'custom' ? 'custom' : 'quick';
    const consoleEl = document.getElementById('game-console');
    if (consoleEl) {
        consoleEl.classList.toggle('kk-qc-quick', currentUiMode === 'quick');
        consoleEl.classList.toggle('kk-qc-custom', currentUiMode === 'custom');
        consoleEl.classList.toggle('ws-qc-quick', currentUiMode === 'quick');
        consoleEl.classList.toggle('ws-qc-custom', currentUiMode === 'custom');
    }
    document.getElementById('btn-qc-quick')?.classList.toggle('active', currentUiMode === 'quick');
    document.getElementById('btn-qc-custom')?.classList.toggle('active', currentUiMode === 'custom');

    const qInput = document.getElementById('ws-quick-input');
    if (currentUiMode === 'custom') {
        if (persist && qInput && els.input && qInput.value.trim() && qInput.value !== els.input.value) {
            els.input.value = qInput.value;
            updateWordCountBadge();
            renderWordImagesPanel();
            markWsDirty();
        }
        consoleEl?.classList.remove('kk-quick-collapsed');
    } else {
        if (qInput && els.input) {
            qInput.value = els.input.value;
            updateQuickWordCount();
        }
        syncQuickControlsUI();
        setQuickCollapsed(false);
    }

    if (persist) {
        try { localStorage.setItem(WS_QC_MODE_KEY, currentUiMode); } catch (e) { /* ignore */ }
    }
    const dockCustom = document.getElementById('ws-dock-custom');
    if (dockCustom) {
        const isCustom = currentUiMode === 'custom';
        dockCustom.title = isCustom ? 'Switch to Quick mode' : 'Open Custom settings & control panel';
        dockCustom.innerHTML = isCustom
            ? '<i data-lucide="zap" class="w-3.5 h-3.5"></i><span>Quick</span>'
            : '<i data-lucide="sliders-horizontal" class="w-3.5 h-3.5"></i><span>Settings</span>';
        window.lucide?.createIcons?.({ root: dockCustom });
    }
    setTimeout(() => {
        fitGridToDisplay();
        window.__kkWorksheetView?.fit?.();
    }, 60);
};

window.openCustomSettings = function () {
    window.setUiMode('custom', true);
    els.controls?.classList.remove('hidden-panel-mobile', 'hidden-panel-desktop');
    setTimeout(() => {
        fitGridToDisplay();
        window.__kkWorksheetView?.fit?.();
    }, 80);
};

window.toggleDockQuickCustom = function () {
    if (currentUiMode === 'custom') window.setUiMode('quick', true);
    else window.openCustomSettings();
};

window.createNewQuickSet = function () {
    if (wsSetsLib && typeof wsSetsLib.createNew === 'function') {
        wsSetsLib.createNew();
    } else {
        document.querySelector('#sets-library-slot [data-kk-bar="new-set"], #sets-library-slot [data-kk-inline-action="new"]')?.click();
    }
};

window.openQuickSetsLibrary = function () {
    if (wsSetsLib && typeof wsSetsLib.openLibrary === 'function') {
        wsSetsLib.openLibrary();
    } else {
        document.querySelector('#sets-library-slot [data-kk-bar="open-library"], #sets-library-slot [data-kk-inline-action="manage"]')?.click();
    }
};

// Standardized Confirmation Modal (ref/modal_toast_pattern.md)
function wsConfirmModal(title, message, confirmText = 'Yes, Replace') {
    return new Promise((resolve) => {
        let modal = document.getElementById('kk-qc-confirm-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'kk-qc-confirm-modal';
            modal.className = 'no-print hidden fixed inset-0 bg-oled/65 backdrop-blur-md z-[550] items-center justify-center p-4';
            modal.innerHTML = `
                <div class="bg-card w-full max-w-sm rounded-[2rem] border-4 border-line shadow-hard animate-pop-in overflow-hidden">
                    <div class="p-6 text-center">
                        <div class="w-16 h-16 rounded-2xl bg-pink/15 flex items-center justify-center border-[3px] border-line mx-auto mb-4">
                            <i data-lucide="alert-triangle" class="w-8 h-8 text-pink"></i>
                        </div>
                        <h3 data-kk-cm="title" class="text-xl font-heading font-bold text-ink mb-2"></h3>
                        <p data-kk-cm="msg" class="text-sm text-ink-muted mb-6"></p>
                        <div class="flex gap-3">
                            <button type="button" data-kk-cm="yes" class="flex-1 btn-chunky bg-pink text-on-pink py-3 rounded-2xl font-bold"></button>
                            <button type="button" data-kk-cm="no" class="flex-1 btn-chunky bg-surface-muted text-ink py-3 rounded-2xl font-bold">Cancel</button>
                        </div>
                    </div>
                </div>`;
            document.body.appendChild(modal);
            if (window.lucide) window.lucide.createIcons({ root: modal });
        }
        modal.querySelector('[data-kk-cm="title"]').textContent = title;
        modal.querySelector('[data-kk-cm="msg"]').textContent = message;
        const yesBtn = modal.querySelector('[data-kk-cm="yes"]');
        const noBtn = modal.querySelector('[data-kk-cm="no"]');
        yesBtn.textContent = confirmText;
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        const done = (val) => {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
            yesBtn.onclick = null;
            noBtn.onclick = null;
            modal.onclick = null;
            resolve(val);
        };
        yesBtn.onclick = () => done(true);
        noBtn.onclick = () => done(false);
        modal.onclick = (e) => { if (e.target === modal) done(false); };
    });
}

window.loadQuickExample = async function () {
    const qInput = document.getElementById('ws-quick-input');
    if (qInput && qInput.value.trim()) {
        const ok = await wsConfirmModal('Load Example?', 'Loading an example will replace your current word list. Continue?', 'Load Example');
        if (!ok) return;
    }
    const exampleWords = 'RED, BLUE, GREEN, PINK, ORANGE, BLACK, WHITE';
    if (qInput) qInput.value = exampleWords;
    if (els.input) els.input.value = exampleWords;
    wordImages = {};
    updateQuickWordCount();
    updateWordCountBadge();
    renderWordImagesPanel();
    markWsDirty();
    Sound.click();
    const words = parseWsWordsList(exampleWords);
    if (words.length >= 1) {
        initGame(parseInt(els.sizeSlider?.value || Settings.gridSize || '10', 10) || 10, words, { silent: true });
    }
};

let wsInlineEditMode = false;
window.toggleWsInlineEdit = function () {
    wsInlineEditMode = !wsInlineEditMode;
    const btn = document.getElementById('ws-inline-edit-btn');
    const consoleEl = document.getElementById('game-console');
    if (btn) {
        btn.classList.toggle('is-active', wsInlineEditMode);
        btn.setAttribute('aria-pressed', wsInlineEditMode ? 'true' : 'false');
    }
    consoleEl?.classList.toggle('kk-inline-editing', wsInlineEditMode);
    if (els.statusBar) {
        els.statusBar.textContent = wsInlineEditMode
            ? 'Edit Mode: Tap any word below to rename it on the board'
            : 'Tap First & Last Letter · Tap Tag to Hint';
    }
    Sound.click();
};

window.setWorksheetPreviewLayout = function (layout) {
    WorksheetPreview.layout = layout === 'separate' ? 'separate' : 'combined';
    const printArea = document.getElementById('print-area');
    if (printArea) {
        printArea.classList.toggle('print-separate-pages', WorksheetPreview.layout === 'separate');
    }
    document.getElementById('ws-dock-1page')?.classList.toggle('is-active', WorksheetPreview.layout === 'combined');
    document.getElementById('ws-dock-2page')?.classList.toggle('is-active', WorksheetPreview.layout === 'separate');
    preparePrintVersion(WorksheetPreview.asKey);
    window.__kkWorksheetView?.fit?.();
    Sound.click();
};

window.toggleWorksheetAnswerKey = function () {
    WorksheetPreview.asKey = !WorksheetPreview.asKey;
    printingAsKey = WorksheetPreview.asKey;
    const keyBtn = document.getElementById('ws-dock-key');
    if (keyBtn) {
        keyBtn.classList.toggle('is-active', WorksheetPreview.asKey);
        keyBtn.setAttribute('aria-pressed', WorksheetPreview.asKey ? 'true' : 'false');
    }
    preparePrintVersion(WorksheetPreview.asKey);
    window.__kkWorksheetView?.fit?.();
    Sound.click();
};

window.toggleWorksheetLetterCase = function () {
    window.setQuickCase(Settings.letterCase === 'lower' ? 'upper' : 'lower');
};

window.printCurrentWorksheet = function () {
    window.setPrintMode(WorksheetPreview.layout, WorksheetPreview.asKey);
};

function initQuickCustomAndWorksheetDock() {
    const qInput = document.getElementById('ws-quick-input');
    qInput?.addEventListener('input', () => {
        if (els.input) {
            els.input.value = qInput.value;
            updateWordCountBadge();
            renderWordImagesPanel();
            markWsDirty();
        }
        updateQuickWordCount();
        scheduleWsQuickLiveBuild();
    });
    qInput?.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            document.getElementById('ws-quick-build-btn')?.click();
        }
    });

    document.getElementById('ws-quick-collapse-btn')?.addEventListener('click', () => setQuickCollapsed(true));

    els.input?.addEventListener('input', () => {
        if (qInput) {
            qInput.value = els.input.value;
            updateQuickWordCount();
        }
    });

    document.querySelectorAll('.ws-quick-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
            const words = chip.dataset.words || '';
            if (qInput) qInput.value = words;
            if (els.input) els.input.value = words;
            wordImages = {};
            updateQuickWordCount();
            updateWordCountBadge();
            renderWordImagesPanel();
            markWsDirty();
            Sound.click();
            const parsedWords = parseWsWordsList(words);
            if (parsedWords.length >= 1) {
                initGame(parseInt(els.sizeSlider?.value || Settings.gridSize || '10', 10) || 10, parsedWords, { silent: true });
            }
        });
    });

    document.getElementById('ws-quick-build-btn')?.addEventListener('click', () => {
        if (qInput && els.input) {
            els.input.value = qInput.value;
            updateWordCountBadge();
        }
        els.generateBtn?.click();
    });

    const dockBank = document.getElementById('ws-dock-bank-mode');
    if (dockBank) {
        dockBank.value = Settings.bankMode || 'full';
        dockBank.addEventListener('change', () => {
            if (els.bankMode) {
                els.bankMode.value = dockBank.value;
                els.bankMode.dispatchEvent(new Event('change'));
            }
        });
    }

    // Sync .ws-in-worksheet on #game-console whenever main.kk-worksheet-mode toggles
    const consoleEl = document.getElementById('game-console');
    const mainEl = document.querySelector('.game-console main');
    if (consoleEl && mainEl) {
        const syncWsClass = () => {
            consoleEl.classList.toggle('ws-in-worksheet', mainEl.classList.contains('kk-worksheet-mode'));
            setTimeout(() => window.__kkWorksheetView?.fit?.(), 50);
        };
        syncWsClass();
        if (window.MutationObserver) {
            new MutationObserver(syncWsClass).observe(mainEl, { attributes: true, attributeFilter: ['class'] });
        }
    }

    // Inline Edit Mode: clicking a word in #word-bank edits it directly and rebuilds
    els.bank?.addEventListener('click', async (e) => {
        if (!wsInlineEditMode) return;
        const li = e.target.closest('li[data-word]');
        if (!li) return;
        e.stopImmediatePropagation();
        e.preventDefault();
        const oldWord = li.dataset.word;
        const nextWord = typeof quickPrompt === 'function'
            ? await quickPrompt({ title: 'Edit Word', description: `Replace "${oldWord}" on the puzzle board:`, defaultValue: oldWord, placeholder: 'WORD' })
            : window.prompt(`Replace "${oldWord}":`, oldWord);
        if (!nextWord) return;
        const clean = nextWord.trim().toUpperCase().replace(/[^A-Z]/g, '');
        if (!clean || clean === oldWord) return;
        if (els.input) {
            const list = els.input.value.split(/[,\n]+/).map(s => s.trim().toUpperCase().replace(/[^A-Z]/g, '')).filter(Boolean);
            const idx = list.indexOf(oldWord);
            if (idx !== -1) list[idx] = clean;
            else list.push(clean);
            els.input.value = list.join(', ');
            updateWordCountBadge();
            renderWordImagesPanel();
            markWsDirty();
            els.generateBtn?.click();
        }
    }, true);

    let savedMode = 'quick';
    try {
        const raw = localStorage.getItem(WS_QC_MODE_KEY);
        if (raw === 'custom' || raw === 'quick') savedMode = raw;
    } catch (e) { /* ignore */ }
    window.setUiMode(savedMode, false);
    syncQuickControlsUI();
}

function parseInputWordsForImages() {
    const raw = els.input ? els.input.value : '';
    const seen = new Set();
    const out = [];
    for (const line of raw.split(/[,\n]+/)) {
        const w = line.split(/[:|\-]/)[0].trim().toUpperCase().replace(/[^A-Z]/g, '');
        if (w.length >= 2 && !seen.has(w)) {
            seen.add(w);
            out.push(w);
        }
    }
    return out;
}

let wsImagePanelCtrl = null;

function renderWordImagesPanel() {
    if (wsImagePanelCtrl) {
        wsImagePanelCtrl.render();
    } else if (window.KlassKitMediaInput?.mountWordImagePanel) {
        bindWordImagesEvents();
        wsImagePanelCtrl?.render();
    }
}

function bindWordImagesEvents() {
    if (wsImagePanelCtrl || !window.KlassKitMediaInput?.mountWordImagePanel) return;
    wsImagePanelCtrl = window.KlassKitMediaInput.mountWordImagePanel({
        toggleBtn: document.getElementById('toggle-ws-images-btn'),
        panelEl: document.getElementById('ws-images-panel'),
        chevronEl: document.getElementById('ws-images-chevron'),
        listEl: document.getElementById('ws-images-list'),
        countEl: document.getElementById('ws-images-count'),
        prefix: 'ws',
        getWords: parseInputWordsForImages,
        getImages: () => wordImages,
        setImage: (word, url) => {
            if (url) wordImages[word] = url;
            else delete wordImages[word];
        },
        toolId: 'word_search',
        getSetId: () => (wsSetsLib?.getActiveId ? wsSetsLib.getActiveId() : null),
        onChange: () => {
            if (State.validWords.size) {
                renderWordBank(Array.from(State.validWords));
                preparePrintVersion(false);
                broadcastFullState();
            }
            markWsDirty();
        },
        onToast: showToast
    });
}
