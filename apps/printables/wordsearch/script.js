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

const PENTATONIC = [330, 392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];

const RIBBON_PALETTE = [
    { fill: '#0ea5e9', pastel: '#e0f2fe', stroke: '#0284c7' }, // Sky Blue
    { fill: '#ec4899', pastel: '#fce7f3', stroke: '#db2777' }, // Pink
    { fill: '#10b981', pastel: '#dcfce7', stroke: '#059669' }, // Green
    { fill: '#f97316', pastel: '#ffedd5', stroke: '#ea580c' }, // Orange
    { fill: '#8b5cf6', pastel: '#ede9fe', stroke: '#7c3aed' }, // Purple
    { fill: '#14b8a6', pastel: '#ccfbf1', stroke: '#0d9488' }, // Teal
    { fill: '#eab308', pastel: '#fef9c3', stroke: '#ca8a04' }  // Gold
];

const Sound = {
    tap: () => playTone(600, 'sine', 0.08),
    step: (idx) => playTone(PENTATONIC[idx % PENTATONIC.length], 'sine', 0.09),
    click: () => playTone(420, 'triangle', 0.05),
    back: () => playTone(310, 'sine', 0.06),
    success: () => {
        playTone(523.25, 'triangle', 0.1);
        setTimeout(() => playTone(659.25, 'triangle', 0.11), 75);
        setTimeout(() => playTone(783.99, 'triangle', 0.18), 150);
    },
    error: () => playTone(165, 'sawtooth', 0.16),
    win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 'triangle', 0.18), i * 105)),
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
const CELL_GAP = 4;
let manualZoomOffset = 0;
let currentSavedPuzzleId = null;
let wsSetsLib = null;
let wsInitializing = true;
let wsInlineEditMode = false;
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
    unplacedWords: [],
    validWords: new Set(),
    foundWords: new Set(),
    selectionStart: null,
    isActive: false,
    revealed: false,
    totalWords: 0,
    hintCounts: {}
};

const Settings = {
    puzzleMode: 'classic', // 'classic' | 'snake'
    bankMode: 'full',
    letterCase: 'upper',
    gridSize: 10
};

const LassoState = {
    isDragging: false,
    pointerId: null,
    dragMoved: false,
    pointerLocal: null,
    activePath: [],
    tapMode: false
};

let gameSeconds = 0;
let gameTimerHandle = null;

function formatTimer(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
}

function startTimer() {
    stopTimer();
    gameSeconds = 0;
    const el = document.getElementById('game-timer');
    if (el) el.textContent = '00:00';
    if (IS_PLAYER_WINDOW) return;
    gameTimerHandle = setInterval(() => {
        if (!State.isActive) return;
        gameSeconds++;
        const timerEl = document.getElementById('game-timer');
        if (timerEl) timerEl.textContent = formatTimer(gameSeconds);
    }, 1000);
}

function stopTimer() {
    if (gameTimerHandle) {
        clearInterval(gameTimerHandle);
        gameTimerHandle = null;
    }
}

function getPlacedWordCells(pw) {
    if (!pw) return [];
    if (Array.isArray(pw.cells) && pw.cells.length > 0) return pw.cells;
    if (typeof pw.r === 'number' && typeof pw.c === 'number' && typeof pw.dr === 'number' && typeof pw.dc === 'number' && pw.word) {
        const cells = [];
        for (let i = 0; i < pw.word.length; i++) {
            cells.push({ r: pw.r + pw.dr * i, c: pw.c + pw.dc * i });
        }
        return cells;
    }
    return [];
}

function normalizePlacedWord(pw, idx) {
    const cells = getPlacedWordCells(pw);
    return {
        ...pw,
        cells,
        colorIdx: Number.isInteger(pw?.colorIdx) ? pw.colorIdx : (idx % RIBBON_PALETTE.length)
    };
}

function parseWsWordsList(raw = els.input?.value || '') {
    const seen = new Set();
    const out = [];
    String(raw)
        .split(/[,\n]+/)
        .forEach(token => {
            const w = token.trim().toUpperCase().replace(/[^A-Z]/g, '');
            if (w.length >= 2 && !seen.has(w)) {
                seen.add(w);
                out.push(w);
            }
        });
    return out;
}

function getCurrentGameSnapshot() {
    return {
        puzzleMode: Settings.puzzleMode,
        grid: State.grid,
        solutions: Array.from(State.solutions),
        placedWords: State.placedWords,
        unplacedWords: State.unplacedWords,
        validWords: Array.from(State.validWords),
        foundWords: Array.from(State.foundWords),
        totalWords: State.totalWords,
        isActive: State.isActive,
        revealed: Boolean(State.revealed),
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

    if (game.puzzleMode === 'snake' || game.puzzleMode === 'classic') {
        Settings.puzzleMode = game.puzzleMode;
    }
    State.grid = game.grid;
    State.solutions = new Set(game.solutions || []);
    State.placedWords = Array.isArray(game.placedWords)
        ? game.placedWords.map((pw, idx) => normalizePlacedWord(pw, idx))
        : [];
    State.unplacedWords = Array.isArray(game.unplacedWords) ? game.unplacedWords : [];
    State.validWords = new Set(game.validWords || []);
    State.foundWords = new Set(game.foundWords || []);
    State.totalWords = Number.isFinite(game.totalWords) ? game.totalWords : State.validWords.size;
    State.isActive = game.isActive !== false;
    State.revealed = Boolean(game.revealed || (game.revealedCells && game.revealedCells.length > 0));
    State.selectionStart = null;
    State.hintCounts = {};
    GRID_SIZE = game.grid.length;

    els.emptyStateCta?.classList.add('hidden');
    document.getElementById('board-stage')?.classList.remove('is-empty');
    syncModeUI();
    renderGrid(GRID_SIZE);
    renderWordBank(Array.from(State.validWords));
    updateHUD();
    (game.revealedCells || []).forEach(key => {
        const [r, c] = key.split(',');
        getCell(r, c)?.classList.add('revealed');
    });
    redrawAllRibbons();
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
        if (parsed.puzzleMode && ['classic', 'snake'].includes(parsed.puzzleMode)) {
            Settings.puzzleMode = parsed.puzzleMode;
        }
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
    syncModeUI();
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
        if (Settings.puzzleMode === 'snake') return;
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
    const isSnake = Settings.puzzleMode === 'snake';
    const backBtn = document.getElementById('toggle-backwards');
    const diagLabel = document.getElementById('label-diagonal');
    if (diagLabel) diagLabel.textContent = isSnake ? 'Diag Turns' : 'Diagonal';
    if (backBtn) {
        backBtn.disabled = isSnake;
        backBtn.title = isSnake
            ? 'Word Snakes already bend in any direction!'
            : 'Allow words to be placed right-to-left or bottom-to-top';
        if (isSnake) backBtn.classList.remove('active');
        else backBtn.classList.toggle('active', Difficulty.allowBackwards);
    }
    if (!el) return;
    if (isSnake) {
        const text = Difficulty.allowDiagonal ? '8-Way Snake Bends' : '90° Snake Turns';
        el.className = 'text-center py-0.5 px-2 bg-pink/10 border border-pink/30 rounded-full text-pink-ink';
        el.innerHTML = `<span class="text-[10px] font-bold uppercase tracking-widest">${text}</span>`;
        return;
    }
    const { allowBackwards, allowDiagonal } = Difficulty;
    let text, colorClass;
    if (!allowBackwards && !allowDiagonal) {
        text = 'Easy — Horizontal & Vertical';
        colorClass = 'bg-green/10 border-green/30 text-green-ink';
    } else if (allowBackwards && !allowDiagonal) {
        text = 'Medium — + Backwards';
        colorClass = 'bg-orange/10 border-orange/30 text-orange-ink';
    } else if (!allowBackwards && allowDiagonal) {
        text = 'Medium — + Diagonal';
        colorClass = 'bg-orange/10 border-orange/30 text-orange-ink';
    } else {
        text = 'Hard — All Directions';
        colorClass = 'bg-pink/10 border-pink/30 text-pink-ink';
    }
    el.className = `text-center py-0.5 px-2 border rounded-full ${colorClass}`;
    el.innerHTML = `<span class="text-[10px] font-bold uppercase tracking-widest">${text}</span>`;
}

function syncModeUI() {
    const isSnake = Settings.puzzleMode === 'snake';
    const classicBtn = document.getElementById('mode-classic-btn');
    const snakeBtn = document.getElementById('mode-snake-btn');
    if (classicBtn) classicBtn.className = `ws-mode-btn ${!isSnake ? 'active' : ''} py-2 px-2.5 rounded-lg text-xs font-heading font-bold flex items-center justify-center gap-1.5 transition-all`;
    if (snakeBtn) snakeBtn.className = `ws-mode-btn ${isSnake ? 'active-snake' : ''} py-2 px-2.5 rounded-lg text-xs font-heading font-bold flex items-center justify-center gap-1.5 transition-all`;

    document.querySelectorAll('.ws-quick-mode-btn').forEach((btn) => {
        const mode = btn.dataset.quickMode;
        const active = mode === Settings.puzzleMode;
        btn.classList.remove('active', 'active-snake');
        if (active) {
            btn.classList.add(isSnake ? 'active-snake' : 'active');
        }
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    const modeHint = document.getElementById('puzzle-mode-hint');
    if (modeHint) modeHint.textContent = isSnake ? 'Bending paths' : 'Straight lines';

    const tipBadge = document.getElementById('mode-tip-badge');
    if (tipBadge) {
        tipBadge.textContent = isSnake
            ? 'Lasso bends around corners · Drag backward to unwind'
            : 'Drag straight across letters · Or tap start & end';
    }

    const statusBar = document.getElementById('status-bar');
    if (statusBar && !wsInlineEditMode) {
        statusBar.textContent = isSnake
            ? 'Drag Bending Lasso · Tap Tag to Hint'
            : 'Drag to Lasso · Tap Tag to Hint';
    }

    const dockMode = document.getElementById('ws-dock-mode');
    if (dockMode) {
        dockMode.classList.toggle('is-snake', isSnake);
        dockMode.innerHTML = isSnake
            ? '<i data-lucide="spline" class="w-3.5 h-3.5"></i><span>Snake</span>'
            : '<i data-lucide="layout-grid" class="w-3.5 h-3.5"></i><span>Search</span>';
        window.lucide?.createIcons?.({ root: dockMode });
    }

    updateDifficultyLabel();
    if (!LassoState.activePath.length) {
        updateLassoPill('');
    }
}

window.setPuzzleMode = async function (mode, { rebuild = true } = {}) {
    const next = mode === 'snake' ? 'snake' : 'classic';
    if (Settings.puzzleMode === next) return;
    Settings.puzzleMode = next;
    saveLocalPrefs();
    markWsDirty();
    syncModeUI();
    Sound.click();
    if (rebuild && !wsInitializing) {
        const words = parseWsWordsList();
        if (words.length >= 1) {
            await initGame(parseInt(els.sizeSlider?.value || Settings.gridSize || '10', 10) || 10, words, { silent: true });
            showToast(next === 'snake' ? 'Switched to Word Snake!' : 'Switched to Word Search!', 'info');
        } else {
            preparePrintVersion(WorksheetPreview.asKey);
        }
    }
};

window.togglePuzzleModeFromDock = function () {
    window.setPuzzleMode(Settings.puzzleMode === 'snake' ? 'classic' : 'snake');
};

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
        puzzleMode: Settings.puzzleMode,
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
        if (src.puzzleMode === 'snake' || src.puzzleMode === 'classic') {
            Settings.puzzleMode = src.puzzleMode;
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
                puzzleMode: src.puzzleMode === 'snake' ? 'snake' : 'classic',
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
                puzzleMode: src.puzzleMode === 'snake' ? 'snake' : 'classic',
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
    if (data.puzzleMode === 'snake' || data.puzzleMode === 'classic') {
        Settings.puzzleMode = data.puzzleMode;
    }
    State.grid = data.grid;
    State.solutions = new Set(data.solutions || []);
    State.placedWords = Array.isArray(data.placedWords)
        ? data.placedWords.map((pw, idx) => normalizePlacedWord(pw, idx))
        : [];
    State.unplacedWords = Array.isArray(data.unplacedWords) ? data.unplacedWords : [];
    State.validWords = new Set(data.validWords || []);
    State.foundWords.clear();
    State.isActive = true;
    State.revealed = false;
    State.selectionStart = null;
    State.hintCounts = {};
    State.totalWords = data.totalWords;
    GRID_SIZE = State.grid.length || 10;

    els.emptyStateCta?.classList.add('hidden');
    document.getElementById('board-stage')?.classList.remove('is-empty');
    syncModeUI();
    startTimer();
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

function cellCenter(r, c) {
    const stride = CELL_SIZE + CELL_GAP;
    return {
        x: c * stride + CELL_SIZE / 2,
        y: r * stride + CELL_SIZE / 2
    };
}

function updateGridSize() {
    const size = State.grid.length || GRID_SIZE || 10;
    const totalPx = size * CELL_SIZE + Math.max(0, size - 1) * CELL_GAP;
    const fontPx = Math.max(13, Math.round(CELL_SIZE * 0.52));

    const innerEl = document.getElementById('board-inner');
    const lettersEl = document.getElementById('grid-letters');
    const svgEl = document.getElementById('lasso-svg');

    if (innerEl) {
        innerEl.style.width = `${totalPx}px`;
        innerEl.style.height = `${totalPx}px`;
    }
    const template = `repeat(${size}, ${CELL_SIZE}px)`;
    if (els.grid) {
        els.grid.style.gridTemplateColumns = template;
        els.grid.style.gap = `${CELL_GAP}px`;
    }
    if (lettersEl) {
        lettersEl.style.gridTemplateColumns = template;
        lettersEl.style.gap = `${CELL_GAP}px`;
    }
    if (svgEl) {
        svgEl.setAttribute('viewBox', `0 0 ${totalPx} ${totalPx}`);
        svgEl.setAttribute('width', String(totalPx));
        svgEl.setAttribute('height', String(totalPx));
    }

    document.querySelectorAll('.grid-cell').forEach(el => {
        el.style.width = `${CELL_SIZE}px`;
        el.style.height = `${CELL_SIZE}px`;
    });
    document.querySelectorAll('#grid-letters .grid-letter').forEach(el => {
        el.style.width = `${CELL_SIZE}px`;
        el.style.height = `${CELL_SIZE}px`;
        el.style.fontSize = `${fontPx}px`;
    });

    redrawAllRibbons();
}

function fitGridToDisplay() {
    const container = document.getElementById('word-search-container');
    const size = State.grid.length;
    if (!size || !container || container.clientWidth <= 0 || container.clientHeight <= 0) return;

    const targetWidth = Math.max(160, container.clientWidth - 36);
    const targetHeight = Math.max(160, container.clientHeight - 36);
    const gapTotal = (size - 1) * CELL_GAP;
    const minDim = Math.min(targetWidth, targetHeight);

    const base = Math.floor((minDim - gapTotal) / size);
    CELL_SIZE = Math.max(25, Math.min(72, base + manualZoomOffset));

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
    State.revealed = false;
    State.selectionStart = null;
    State.isActive = true;
    State.hintCounts = {};
    cancelActiveSelection(true);
    startTimer();
    document.querySelectorAll('.grid-cell').forEach(cell => {
        cell.classList.remove('found', 'revealed', 'active-start', 'preview-line', 'error', 'hint-pulse', 'is-hint');
    });
    redrawAllRibbons();
    renderWordBank(Array.from(State.validWords));
    updateHUD();
    Sound.back();
    broadcastFullState();
    saveCurrentGame().catch((error) => console.error('Failed to save word-search progress:', error));
}

function clearCurrentGame() {
    stopTimer();
    State.grid = [];
    State.solutions.clear();
    State.placedWords = [];
    State.unplacedWords = [];
    State.validWords.clear();
    State.foundWords.clear();
    State.selectionStart = null;
    State.isActive = false;
    State.revealed = false;
    State.totalWords = 0;
    State.hintCounts = {};
    GRID_SIZE = 10;
    cancelActiveSelection(true);
    els.grid.innerHTML = '';
    const lettersEl = document.getElementById('grid-letters');
    if (lettersEl) lettersEl.innerHTML = '';
    const foundLayer = document.getElementById('lasso-found-layer');
    const revealLayer = document.getElementById('lasso-reveal-layer');
    const activeLayer = document.getElementById('lasso-active-layer');
    if (foundLayer) foundLayer.innerHTML = '';
    if (revealLayer) revealLayer.innerHTML = '';
    if (activeLayer) activeLayer.innerHTML = '';
    const innerEl = document.getElementById('board-inner');
    if (innerEl) {
        innerEl.style.width = '';
        innerEl.style.height = '';
    }
    document.getElementById('board-stage')?.classList.add('is-empty');
    els.emptyStateCta?.classList.remove('hidden');
    renderWordBank([]);
    updateHUD();
}

// --- GAME LOGIC (Word Search & Word Snake) ---
async function initGame(size, words, { silent = false } = {}) {
    GRID_SIZE = size;
    State.solutions.clear();
    State.placedWords = [];
    State.unplacedWords = [];
    State.validWords = new Set();
    State.foundWords.clear();
    State.selectionStart = null;
    State.isActive = true;
    State.revealed = false;
    State.hintCounts = {};
    cancelActiveSelection(true);

    const cleanWords = [...words].sort((a, b) => b.length - a.length);
    const isSnake = Settings.puzzleMode === 'snake';
    const boardRetries = isSnake ? 14 : 6;
    let bestResult = null;

    for (let attempt = 0; attempt < boardRetries; attempt++) {
        const res = isSnake
            ? generateSnakeBoard(size, cleanWords, Difficulty.allowDiagonal)
            : generateClassicBoard(size, cleanWords, Difficulty.allowDiagonal, Difficulty.allowBackwards);

        if (!bestResult || res.placed.length > bestResult.placed.length) {
            bestResult = res;
        }
        if (bestResult.placed.length === cleanWords.length) break;
    }

    const fillerPool = 'EEEEAAAARRRIIIOOOTTTNNNSSSLLLCCCUUUDDDPPPMMMHHHGGBBFFYYWWKVXZJQ';
    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            if (!bestResult.grid[r][c]) {
                bestResult.grid[r][c] = fillerPool[Math.floor(Math.random() * fillerPool.length)];
            }
        }
    }

    State.grid = bestResult.grid;
    State.placedWords = bestResult.placed.map((item, idx) => normalizePlacedWord(item, idx));
    State.placedWords.forEach((pw) => {
        State.validWords.add(pw.word);
        getPlacedWordCells(pw).forEach((cell) => State.solutions.add(`${cell.r},${cell.c}`));
    });
    const placedList = State.placedWords.map(p => p.word);
    State.unplacedWords = cleanWords.filter(w => !State.validWords.has(w));
    State.totalWords = placedList.length;

    startTimer();

    try {
        await saveCurrentGameData({ ...getCurrentGameSnapshot(), revealedCells: [] });
        syncToCloud();
    } catch (error) {
        console.error('Failed to save word-search puzzle:', error);
        showToast('Puzzle built, but could not be saved.', 'warning');
    }
    els.emptyStateCta?.classList.add('hidden');
    document.getElementById('board-stage')?.classList.remove('is-empty');
    renderGrid(size);
    renderWordBank(placedList);
    updateHUD();
    fitGridToDisplay();
    preparePrintVersion(WorksheetPreview.asKey);
    if (!silent) {
        Sound.success();
        if (State.unplacedWords.length > 0) {
            showToast(`${placedList.length} placed · ${State.unplacedWords.length} need a larger grid`, 'warning');
        } else if (typeof confetti === 'function') {
            confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
        }
    }
    broadcastFullState();
}

function generateSnakeBoard(size, words, allowDiagonal) {
    const grid = Array.from({ length: size }, () => Array(size).fill(''));
    const occupied = Array.from({ length: size }, () => Array(size).fill(false));
    const placed = [];

    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    if (allowDiagonal) dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);

    const countFreeNeighbors = (r, c, visitedSet) => {
        let count = 0;
        for (const [dr, dc] of dirs) {
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < size && nc >= 0 && nc < size && !occupied[nr][nc] && !visitedSet.has(`${nr},${nc}`)) {
                count++;
            }
        }
        return count;
    };

    const countSelfTouches = (r, c, path) => {
        let touches = 0;
        const ortho = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (let i = 0; i < path.length - 1; i++) {
            const cell = path[i];
            for (const [dr, dc] of ortho) {
                if (cell.r + dr === r && cell.c + dc === c) touches++;
            }
        }
        return touches;
    };

    const countTurns = (path) => {
        if (path.length < 3) return 0;
        let turns = 0;
        for (let i = 2; i < path.length; i++) {
            const dr1 = path[i - 1].r - path[i - 2].r;
            const dc1 = path[i - 1].c - path[i - 2].c;
            const dr2 = path[i].r - path[i - 1].r;
            const dc2 = path[i].c - path[i - 1].c;
            if (dr1 !== dr2 || dc1 !== dc2) turns++;
        }
        return turns;
    };

    for (const word of words) {
        let foundPath = null;
        let fallbackStraight = null;

        const empties = [];
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                if (!occupied[r][c]) empties.push({ r, c });
            }
        }
        for (let i = empties.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [empties[i], empties[j]] = [empties[j], empties[i]];
        }

        const startTries = Math.min(empties.length, 32);

        for (let s = 0; s < startTries && !foundPath; s++) {
            const start = empties[s];
            const path = [start];
            const visited = new Set([`${start.r},${start.c}`]);
            let nodesExplored = 0;
            const maxNodes = 260;

            const dfs = (idx, prevDr, prevDc, runLen) => {
                if (idx === word.length) return true;
                if (++nodesExplored > maxNodes) return false;

                const curr = path[path.length - 1];
                const candidates = [];

                for (const [dr, dc] of dirs) {
                    const nr = curr.r + dr;
                    const nc = curr.c + dc;
                    if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
                    const key = `${nr},${nc}`;
                    if (occupied[nr][nc] || visited.has(key)) continue;

                    const isSameDir = (dr === prevDr && dc === prevDc);
                    const touches = countSelfTouches(nr, nc, path);
                    const onward = countFreeNeighbors(nr, nc, visited);

                    // Encourage authentic snake bends while avoiding dead ends & self-tangling
                    let score = Math.random() * 2.2;
                    if (idx > 1) {
                        if (!isSameDir && runLen >= 2) score += 2.6;
                        else if (isSameDir && runLen >= 3) score -= 2.2;
                        else if (isSameDir && runLen === 1) score += 0.6;
                    }
                    score -= touches * 2.4;
                    if (idx < word.length - 1 && onward === 0) score -= 10;
                    else score += Math.min(onward, 3) * 0.45;

                    candidates.push({ nr, nc, dr, dc, isSameDir, score });
                }

                candidates.sort((a, b) => b.score - a.score);

                for (const cand of candidates) {
                    const key = `${cand.nr},${cand.nc}`;
                    path.push({ r: cand.nr, c: cand.nc });
                    visited.add(key);
                    if (dfs(idx + 1, cand.dr, cand.dc, cand.isSameDir ? runLen + 1 : 1)) {
                        return true;
                    }
                    path.pop();
                    visited.delete(key);
                }
                return false;
            };

            if (dfs(1, 0, 0, 0)) {
                const turns = countTurns(path);
                if (word.length >= 4 && turns === 0 && s < startTries - 6) {
                    if (!fallbackStraight) fallbackStraight = [...path];
                } else {
                    foundPath = [...path];
                }
            }
        }

        const chosen = foundPath || fallbackStraight;
        if (chosen) {
            chosen.forEach((cell, i) => {
                grid[cell.r][cell.c] = word[i];
                occupied[cell.r][cell.c] = true;
            });
            placed.push({ word, cells: chosen, r: chosen[0].r, c: chosen[0].c });
        }
    }

    return { grid, placed };
}

function generateClassicBoard(size, words, allowDiagonal, allowBackwards) {
    const grid = Array.from({ length: size }, () => Array(size).fill(''));
    const placed = [];

    const dirs = [[0, 1], [1, 0]];
    if (allowBackwards) dirs.push([0, -1], [-1, 0]);
    if (allowDiagonal) {
        dirs.push([1, 1], [-1, 1]);
        if (allowBackwards) dirs.push([-1, -1], [1, -1]);
    }

    for (const word of words) {
        for (let tries = 0; tries < 180; tries++) {
            const [dr, dc] = dirs[Math.floor(Math.random() * dirs.length)];
            const r = Math.floor(Math.random() * size);
            const c = Math.floor(Math.random() * size);
            const er = r + dr * (word.length - 1);
            const ec = c + dc * (word.length - 1);
            if (er < 0 || er >= size || ec < 0 || ec >= size) continue;

            let ok = true;
            for (let i = 0; i < word.length; i++) {
                const existing = grid[r + dr * i][c + dc * i];
                if (existing && existing !== word[i]) { ok = false; break; }
            }
            if (ok) {
                const cells = [];
                for (let i = 0; i < word.length; i++) {
                    const nr = r + dr * i, nc = c + dc * i;
                    grid[nr][nc] = word[i];
                    cells.push({ r: nr, c: nc });
                }
                placed.push({ word, r, c, dr, dc, cells });
                break;
            }
        }
    }
    return { grid, placed };
}

window.autoExpandAndRebuild = async function () {
    const nextSize = Math.min(20, (parseInt(els.sizeSlider?.value || Settings.gridSize || '10', 10) || 10) + 2);
    Settings.gridSize = nextSize;
    if (els.sizeSlider) els.sizeSlider.value = String(nextSize);
    if (els.sizeDisplay) els.sizeDisplay.innerText = `${nextSize}x${nextSize}`;
    saveLocalPrefs();
    markWsDirty();
    syncQuickControlsUI();
    const words = parseWsWordsList();
    if (words.length >= 1) {
        await initGame(nextSize, words);
    }
};

function renderGrid(size) {
    const lettersEl = document.getElementById('grid-letters');
    els.grid.innerHTML = '';
    if (lettersEl) lettersEl.innerHTML = '';
    document.getElementById('board-stage')?.classList.toggle('is-empty', !size);
    const lower = Settings.letterCase === 'lower';

    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            const cell = document.createElement('div');
            cell.className = 'grid-cell';
            cell.dataset.r = r;
            cell.dataset.c = c;
            els.grid.appendChild(cell);

            if (lettersEl) {
                const letter = document.createElement('div');
                letter.className = 'grid-letter';
                letter.dataset.r = r;
                letter.dataset.c = c;
                const rawCh = State.grid[r]?.[c] || '';
                letter.textContent = lower ? rawCh.toLowerCase() : rawCh.toUpperCase();
                lettersEl.appendChild(letter);
            }
        }
    }
    updateGridSize();
}

function buildSvgPathD(cells) {
    if (!cells.length) return '';
    return cells.map((cell, i) => {
        const pt = cellCenter(cell.r, cell.c);
        return `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
    }).join(' ');
}

function createRibbonGroup(cells, { fill, outlineColor = 'var(--border-primary)', opacity = 0.94, dashed = false }) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    const w = Math.round(CELL_SIZE * 0.78);

    if (cells.length === 1) {
        const pt = cellCenter(cells[0].r, cells[0].c);
        const outer = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        outer.setAttribute('cx', pt.x);
        outer.setAttribute('cy', pt.y);
        outer.setAttribute('r', (w / 2) + 2.5);
        outer.setAttribute('fill', outlineColor);
        outer.setAttribute('opacity', opacity);
        g.appendChild(outer);

        const inner = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        inner.setAttribute('cx', pt.x);
        inner.setAttribute('cy', pt.y);
        inner.setAttribute('r', w / 2);
        inner.setAttribute('fill', fill);
        inner.setAttribute('opacity', opacity);
        g.appendChild(inner);
    } else {
        const d = buildSvgPathD(cells);

        const outer = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        outer.setAttribute('d', d);
        outer.setAttribute('fill', 'none');
        outer.setAttribute('stroke', outlineColor);
        outer.setAttribute('stroke-width', w + 5);
        outer.setAttribute('stroke-linecap', 'round');
        outer.setAttribute('stroke-linejoin', 'round');
        outer.setAttribute('opacity', opacity);
        g.appendChild(outer);

        const inner = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        inner.setAttribute('d', d);
        inner.setAttribute('fill', 'none');
        inner.setAttribute('stroke', fill);
        inner.setAttribute('stroke-width', w);
        inner.setAttribute('stroke-linecap', 'round');
        inner.setAttribute('stroke-linejoin', 'round');
        inner.setAttribute('opacity', opacity);
        g.appendChild(inner);

        if (dashed) {
            const ants = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            ants.setAttribute('d', d);
            ants.setAttribute('fill', 'none');
            ants.setAttribute('stroke', '#ffffff');
            ants.setAttribute('stroke-width', 2.8);
            ants.setAttribute('stroke-linecap', 'round');
            ants.setAttribute('stroke-linejoin', 'round');
            ants.setAttribute('stroke-dasharray', '7 7');
            ants.setAttribute('class', 'lasso-ants');
            ants.setAttribute('opacity', '0.9');
            g.appendChild(ants);
        }
    }
    return g;
}

function redrawAllRibbons() {
    const foundLayer = document.getElementById('lasso-found-layer');
    const revealLayer = document.getElementById('lasso-reveal-layer');
    if (!foundLayer || !revealLayer) return;

    foundLayer.innerHTML = '';
    revealLayer.innerHTML = '';

    const foundCellKeys = new Set();
    const revealedCellKeys = new Set();

    State.placedWords.forEach((pw, idx) => {
        const cells = getPlacedWordCells(pw);
        if (!cells.length) return;
        const pal = RIBBON_PALETTE[(Number.isInteger(pw.colorIdx) ? pw.colorIdx : idx) % RIBBON_PALETTE.length];
        if (State.foundWords.has(pw.word)) {
            const op = Settings.puzzleMode === 'classic' ? 0.84 : 0.96;
            foundLayer.appendChild(createRibbonGroup(cells, { fill: pal.fill, opacity: op }));
            cells.forEach(c => foundCellKeys.add(`${c.r},${c.c}`));
        } else if (State.revealed) {
            revealLayer.appendChild(createRibbonGroup(cells, { fill: 'var(--color-pink)', opacity: 0.72 }));
            cells.forEach(c => revealedCellKeys.add(`${c.r},${c.c}`));
        }
    });

    document.querySelectorAll('.grid-cell').forEach(el => {
        const key = `${el.dataset.r},${el.dataset.c}`;
        el.classList.toggle('found', foundCellKeys.has(key));
        if (State.revealed) {
            el.classList.toggle('revealed', revealedCellKeys.has(key));
        }
    });

    document.querySelectorAll('#grid-letters .grid-letter').forEach(el => {
        const key = `${el.dataset.r},${el.dataset.c}`;
        el.classList.toggle('on-ribbon', foundCellKeys.has(key) || revealedCellKeys.has(key));
    });

    redrawActiveLasso();
}

function redrawActiveLasso(errorFlash = false) {
    const activeLayer = document.getElementById('lasso-active-layer');
    if (!activeLayer) return;
    activeLayer.innerHTML = '';

    const activeKeys = new Set(LassoState.activePath.map(c => `${c.r},${c.c}`));
    document.querySelectorAll('#grid-letters .grid-letter').forEach(el => {
        const key = `${el.dataset.r},${el.dataset.c}`;
        el.classList.toggle('on-active', !errorFlash && activeKeys.has(key));
        el.classList.toggle('on-error', errorFlash && activeKeys.has(key));
    });

    if (!LassoState.activePath.length) {
        updateLassoPill('');
        document.getElementById('tap-chain-bar')?.classList.add('hidden');
        return;
    }

    const color = errorFlash ? '#f97316' : 'var(--color-blue)';
    const ribbon = createRibbonGroup(LassoState.activePath, {
        fill: color,
        opacity: errorFlash ? 0.92 : 0.86,
        dashed: !errorFlash
    });
    activeLayer.appendChild(ribbon);

    if (LassoState.isDragging && LassoState.pointerLocal && !errorFlash) {
        const tail = LassoState.activePath[LassoState.activePath.length - 1];
        const tailPt = cellCenter(tail.r, tail.c);
        const dx = LassoState.pointerLocal.x - tailPt.x;
        const dy = LassoState.pointerLocal.y - tailPt.y;
        const dist = Math.hypot(dx, dy);

        if (dist > CELL_SIZE * 0.25) {
            const cord = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            cord.setAttribute('x1', tailPt.x);
            cord.setAttribute('y1', tailPt.y);
            cord.setAttribute('x2', LassoState.pointerLocal.x);
            cord.setAttribute('y2', LassoState.pointerLocal.y);
            cord.setAttribute('stroke', 'var(--border-primary)');
            cord.setAttribute('stroke-width', '3');
            cord.setAttribute('stroke-dasharray', '5 5');
            cord.setAttribute('stroke-linecap', 'round');
            cord.setAttribute('class', 'lasso-ants');
            activeLayer.appendChild(cord);

            const tip = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            tip.setAttribute('cx', LassoState.pointerLocal.x);
            tip.setAttribute('cy', LassoState.pointerLocal.y);
            tip.setAttribute('r', '7');
            tip.setAttribute('fill', 'var(--color-pink)');
            tip.setAttribute('stroke', 'var(--border-primary)');
            tip.setAttribute('stroke-width', '2.5');
            activeLayer.appendChild(tip);
        }
    }

    const spelled = LassoState.activePath.map(c => State.grid[c.r]?.[c.c] || '').join('');
    updateLassoPill(spelled, errorFlash);

    const tapBar = document.getElementById('tap-chain-bar');
    if (tapBar) {
        tapBar.classList.toggle('hidden', !(LassoState.tapMode && Settings.puzzleMode === 'snake' && LassoState.activePath.length >= 2));
    }
}

function updateLassoPill(spelled, isError = false) {
    const pill = document.getElementById('lasso-pill');
    const text = document.getElementById('lasso-pill-text');
    if (!pill || !text) return;

    if (!spelled) {
        pill.style.background = 'var(--surface-card)';
        text.className = 'font-heading font-bold text-xs md:text-sm tracking-wide text-ink-muted';
        text.textContent = Settings.puzzleMode === 'snake'
            ? 'Drag to lasso a bending word snake!'
            : 'Drag across letters to lasso a word!';
        return;
    }

    const formatted = Settings.letterCase === 'lower' ? spelled.toLowerCase() : spelled.toUpperCase();
    if (isError) {
        pill.style.background = 'var(--color-orange)';
        text.className = 'font-heading font-bold text-sm md:text-base tracking-[0.2em] text-on-orange';
        text.textContent = `${formatted} ✕`;
    } else {
        pill.style.background = 'var(--color-blue)';
        text.className = 'font-heading font-bold text-sm md:text-base tracking-[0.22em] text-on-blue';
        text.textContent = formatted;
    }
}

function renderWordBank(words) {
    els.bank.innerHTML = '';
    const unplacedBanner = document.getElementById('unplaced-banner');
    const unplacedMsg = document.getElementById('unplaced-msg');
    if (unplacedBanner && unplacedMsg) {
        if (State.unplacedWords && State.unplacedWords.length > 0 && words.length > 0) {
            unplacedBanner.classList.remove('hidden');
            unplacedMsg.textContent = `${State.unplacedWords.length} word${State.unplacedWords.length > 1 ? 's' : ''} couldn't fit (${State.unplacedWords.slice(0, 2).join(', ')}).`;
        } else {
            unplacedBanner.classList.add('hidden');
        }
    }

    if (!words.length) {
        els.emptyBankMsg?.classList.remove('hidden');
        return;
    }
    els.emptyBankMsg?.classList.add('hidden');

    if (Settings.bankMode === 'count') {
        const remaining = Math.max(0, words.length - State.foundWords.size);
        const card = document.createElement('div');
        card.className = 'w-full p-4 rounded-2xl border-2 border-dashed border-line bg-surface-muted text-center space-y-1';
        card.innerHTML = `
            <div class="font-heading text-2xl font-bold text-blue">${remaining}</div>
            <div class="text-xs font-extrabold uppercase tracking-wider text-ink-muted">Hidden Words Left</div>
            <p class="text-[11px] text-ink-muted">Challenge mode — no word list shown!</p>
        `;
        els.bank.appendChild(card);
        return;
    }

    const displayMode = (Settings.bankMode === 'hints' || Settings.bankMode === 'pictures') ? 'hints' : 'full';

    [...words].sort().forEach(w => {
        const pwIndex = State.placedWords.findIndex(p => p.word === w);
        const pw = pwIndex >= 0 ? State.placedWords[pwIndex] : null;
        const pal = RIBBON_PALETTE[(pw && Number.isInteger(pw.colorIdx) ? pw.colorIdx : Math.max(0, pwIndex)) % RIBBON_PALETTE.length];
        const isFound = State.foundWords.has(w);

        const li = document.createElement('li');
        li.className = 'word-tag flex items-center gap-1.5' + (isFound ? ' found' : '');
        li.dataset.word = w;
        li.id = `tag-${w}`;
        li.title = isFound ? 'Found!' : 'Click to pulse first letter hint on board';

        const imgUrl = wordImages[w] || '';
        const isPictureOnly = Settings.bankMode === 'pictures' && Boolean(imgUrl);

        if (!isPictureOnly) {
            const swatch = document.createElement('b');
            swatch.className = 'word-swatch';
            swatch.style.background = isFound ? pal.fill : 'var(--bg-tertiary)';
            li.appendChild(swatch);
        }

        if (isFound) {
            li.style.background = pal.pastel;
            li.style.color = '#0f172a';
            li.style.borderColor = pal.stroke;
        }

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

        if (!isPictureOnly) {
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
    const cells = getPlacedWordCells(placed);
    if (!cells.length) return;

    const times = (State.hintCounts[word] || 0) + 1;
    State.hintCounts[word] = times;

    const toPulse = times >= 2 && cells.length >= 2 ? cells.slice(0, 2) : [cells[0]];
    toPulse.forEach((pos, idx) => {
        setTimeout(() => {
            const cell = getCell(pos.r, pos.c);
            if (!cell || cell.classList.contains('found')) return;
            cell.classList.remove('hint-pulse', 'is-hint');
            void cell.offsetWidth;
            cell.classList.add('hint-pulse', 'is-hint');
            setTimeout(() => cell.classList.remove('hint-pulse', 'is-hint'), 1250);
        }, idx * 140);
    });

    Sound.step(3);
}

function triggerRandomHint() {
    if (IS_PLAYER_WINDOW || !State.grid.length) return;
    const remaining = State.placedWords.filter(p => !State.foundWords.has(p.word));
    if (!remaining.length) return;
    const pick = remaining[Math.floor(Math.random() * remaining.length)];
    hintWordFirstCell(pick.word);
    showToast(
        (State.hintCounts[pick.word] || 0) >= 2
            ? `Direction hint shown for ${formatWordDisplay(pick.word, 'hints', Settings.letterCase)}!`
            : 'First letter pulsed on the board!',
        'info'
    );
}

function updateHUD() {
    if (els.foundCount) els.foundCount.innerText = State.foundWords.size;
    if (els.totalCount) els.totalCount.innerText = State.totalWords;
    if (State.foundWords.size === State.totalWords && State.totalWords > 0 && State.isActive) {
        endGame(true);
    }
}

// --- POINTER LASSO & TAP-CHAIN INTERACTION ---
function pointerToLocal(e) {
    const inner = document.getElementById('board-inner');
    if (!inner) return { x: 0, y: 0 };
    const rect = inner.getBoundingClientRect();
    return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
    };
}

function localToCell(pt, strictCircle = false, isTouch = false) {
    const size = State.grid.length;
    if (!size) return null;
    const stride = CELL_SIZE + CELL_GAP;
    const c = Math.floor(pt.x / stride);
    const r = Math.floor(pt.y / stride);
    if (r < 0 || r >= size || c < 0 || c >= size) return null;

    if (strictCircle) {
        const center = cellCenter(r, c);
        const dist = Math.hypot(pt.x - center.x, pt.y - center.y);
        const hitRadius = CELL_SIZE * (isTouch ? 0.52 : 0.46);
        if (dist > hitRadius) return null;
    }
    return { r, c };
}

function isAdjacentCell(a, b) {
    const dr = Math.abs(a.r - b.r);
    const dc = Math.abs(a.c - b.c);
    if (dr === 0 && dc === 0) return false;
    if (Difficulty.allowDiagonal) return dr <= 1 && dc <= 1;
    return (dr + dc) === 1;
}

function computeSnappedLine(start, pt) {
    const size = State.grid.length;
    const startPt = cellCenter(start.r, start.c);
    const dx = pt.x - startPt.x;
    const dy = pt.y - startPt.y;
    const dist = Math.hypot(dx, dy);
    const stride = CELL_SIZE + CELL_GAP;

    if (dist < CELL_SIZE * 0.35) return [start];

    const angle = Math.atan2(dy, dx);
    const octant = Math.round(angle / (Math.PI / 4));
    const dirs = {
        0: [0, 1], 1: [1, 1], 2: [1, 0], 3: [1, -1],
        4: [0, -1], '-4': [0, -1], '-3': [-1, -1], '-2': [-1, 0], '-1': [-1, 1]
    };
    const [dr, dc] = dirs[octant] || [0, 1];
    const stepPx = (dr !== 0 && dc !== 0) ? stride * Math.SQRT2 : stride;
    const rawSteps = Math.round(dist / stepPx);

    const path = [];
    for (let i = 0; i <= rawSteps; i++) {
        const nr = start.r + dr * i;
        const nc = start.c + dc * i;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) break;
        path.push({ r: nr, c: nc });
    }
    return path.length ? path : [start];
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

function shouldAutoCompleteTapSnake(path) {
    const str = path.map(c => State.grid[c.r][c.c]).join('');
    const rev = str.split('').reverse().join('');
    const unfound = Array.from(State.validWords).filter(w => !State.foundWords.has(w));
    const isExact = unfound.includes(str) || unfound.includes(rev);
    if (!isExact) return false;
    const isPrefixOfLonger = unfound.some(w => w.length > str.length && (w.startsWith(str) || w.endsWith(str)));
    return !isPrefixOfLonger;
}

window.submitTapChain = function () {
    if (LassoState.activePath.length >= 2) evaluatePath(LassoState.activePath);
};

window.cancelActiveSelection = function (silent = false) {
    LassoState.isDragging = false;
    LassoState.dragMoved = false;
    LassoState.tapMode = false;
    LassoState.pointerId = null;
    LassoState.pointerLocal = null;
    LassoState.activePath = [];
    State.selectionStart = null;
    if (!silent) redrawActiveLasso();
};

function evaluatePath(path) {
    if (!path || path.length < 2) {
        cancelActiveSelection();
        return;
    }
    const word = path.map(p => State.grid[p.r]?.[p.c] || '').join('');
    const rev = word.split('').reverse().join('');

    let match = null;
    if (State.validWords.has(word) && !State.foundWords.has(word)) match = word;
    else if (State.validWords.has(rev) && !State.foundWords.has(rev)) match = rev;

    if (match) {
        const placedMatch = State.placedWords.find(p => p.word === match);
        if (placedMatch) placedMatch.cells = [...path];
        State.foundWords.add(match);
        cancelActiveSelection(true);

        Sound.success();
        redrawAllRibbons();
        renderWordBank(Array.from(State.validWords));
        updateHUD();
        broadcastState({ immediate: true });
        saveCurrentGame().catch((error) => console.error('Failed to save word-search progress:', error));
    } else {
        Sound.error();
        redrawActiveLasso(true);
        const snapLen = path.length;
        setTimeout(() => {
            if (LassoState.activePath.length === snapLen) {
                cancelActiveSelection();
            }
        }, 380);
    }
}

let boardEventsBound = false;
function bindBoardPointerEvents() {
    if (boardEventsBound) return;
    const stage = document.getElementById('board-stage');
    if (!stage) return;
    boardEventsBound = true;

    stage.addEventListener('pointerdown', (e) => {
        if (!State.isActive || !State.grid.length) return;
        if (e.pointerType === 'mouse' && e.button > 0) return;
        if (LassoState.isDragging && e.pointerId !== LassoState.pointerId) return;
        const pt = pointerToLocal(e);
        const cell = localToCell(pt, false);
        if (!cell) return;

        e.preventDefault();
        try { stage.setPointerCapture(e.pointerId); } catch (_) {}
        LassoState.pointerId = e.pointerId;
        LassoState.pointerLocal = pt;

        // Handle Tap-Chain / Tap-First-Last continuation
        if (LassoState.tapMode && LassoState.activePath.length > 0) {
            if (Settings.puzzleMode === 'classic') {
                if (cell.r === LassoState.activePath[0].r && cell.c === LassoState.activePath[0].c) {
                    cancelActiveSelection();
                    Sound.back();
                    return;
                }
                const line = getLine(LassoState.activePath[0], cell);
                if (line && line.length >= 2) {
                    LassoState.activePath = line;
                    evaluatePath(LassoState.activePath);
                    return;
                }
            } else {
                const last = LassoState.activePath[LassoState.activePath.length - 1];
                const prev = LassoState.activePath.length > 1 ? LassoState.activePath[LassoState.activePath.length - 2] : null;
                if (prev && prev.r === cell.r && prev.c === cell.c) {
                    LassoState.activePath.pop();
                    Sound.back();
                    redrawActiveLasso();
                    return;
                }
                if (last.r === cell.r && last.c === cell.c) {
                    if (LassoState.activePath.length >= 2) evaluatePath(LassoState.activePath);
                    else cancelActiveSelection();
                    return;
                }
                const alreadyIn = LassoState.activePath.some(c => c.r === cell.r && c.c === cell.c);
                if (!alreadyIn && isAdjacentCell(last, cell)) {
                    LassoState.activePath.push(cell);
                    Sound.step(LassoState.activePath.length - 1);
                    redrawActiveLasso();
                    if (shouldAutoCompleteTapSnake(LassoState.activePath)) {
                        evaluatePath(LassoState.activePath);
                    }
                    return;
                }
            }
        }

        // Fresh Lasso Drag Start
        LassoState.isDragging = true;
        LassoState.dragMoved = false;
        LassoState.tapMode = false;
        LassoState.activePath = [cell];
        Sound.step(0);
        redrawActiveLasso();
    });

    stage.addEventListener('pointermove', (e) => {
        if (!State.isActive || !State.grid.length) return;
        const pt = pointerToLocal(e);

        if (LassoState.isDragging && e.pointerId === LassoState.pointerId) {
            e.preventDefault();
            LassoState.pointerLocal = pt;

            if (Settings.puzzleMode === 'classic') {
                const start = LassoState.activePath[0];
                if (!start) return;
                const nextPath = computeSnappedLine(start, pt);
                if (nextPath.length > 1) LassoState.dragMoved = true;
                const prevEnd = LassoState.activePath[LassoState.activePath.length - 1];
                const nextEnd = nextPath[nextPath.length - 1];
                if (nextPath.length !== LassoState.activePath.length || nextEnd.r !== prevEnd.r || nextEnd.c !== prevEnd.c) {
                    const grew = nextPath.length > LassoState.activePath.length;
                    LassoState.activePath = nextPath;
                    if (grew) Sound.step(nextPath.length - 1);
                }
                redrawActiveLasso();
            } else {
                const cell = localToCell(pt, true, e.pointerType === 'touch');
                if (cell && LassoState.activePath.length > 0) {
                    const last = LassoState.activePath[LassoState.activePath.length - 1];
                    if (cell.r !== last.r || cell.c !== last.c) {
                        const prev = LassoState.activePath.length > 1 ? LassoState.activePath[LassoState.activePath.length - 2] : null;
                        if (prev && prev.r === cell.r && prev.c === cell.c) {
                            LassoState.activePath.pop();
                            Sound.back();
                        } else {
                            const alreadyIdx = LassoState.activePath.findIndex(c => c.r === cell.r && c.c === cell.c);
                            if (alreadyIdx === -1 && isAdjacentCell(last, cell)) {
                                LassoState.activePath.push(cell);
                                LassoState.dragMoved = true;
                                Sound.step(LassoState.activePath.length - 1);
                            }
                        }
                    }
                }
                redrawActiveLasso();
            }
            return;
        }

        if (e.pointerType !== 'touch' && LassoState.tapMode && Settings.puzzleMode === 'classic' && LassoState.activePath.length >= 1) {
            const cell = localToCell(pt, false);
            if (cell) {
                const line = getLine(LassoState.activePath[0], cell);
                if (line) {
                    LassoState.activePath = line;
                    redrawActiveLasso();
                }
            }
        }
    });

    const finishPointer = (e) => {
        if (!LassoState.isDragging || e.pointerId !== LassoState.pointerId) return;
        LassoState.isDragging = false;
        LassoState.pointerId = null;
        LassoState.pointerLocal = null;
        try {
            if (stage.hasPointerCapture && stage.hasPointerCapture(e.pointerId)) {
                stage.releasePointerCapture(e.pointerId);
            }
        } catch (_) {}

        if (LassoState.dragMoved && LassoState.activePath.length >= 2) {
            evaluatePath(LassoState.activePath);
        } else if (LassoState.activePath.length === 1) {
            LassoState.tapMode = true;
            redrawActiveLasso();
        } else {
            cancelActiveSelection();
        }
    };

    stage.addEventListener('pointerup', finishPointer);
    stage.addEventListener('pointercancel', finishPointer);
    stage.addEventListener('lostpointercapture', finishPointer);
    stage.addEventListener('touchmove', (e) => {
        if (LassoState.isDragging) e.preventDefault();
    }, { passive: false });
    stage.addEventListener('contextmenu', (e) => {
        if (State.isActive && State.grid.length) e.preventDefault();
    });
}

function getCell(r, c) { return document.querySelector(`.grid-cell[data-r="${r}"][data-c="${c}"]`); }

function revealSolutions() {
    State.revealed = true;
    State.isActive = false;
    stopTimer();
    cancelActiveSelection(true);
    document.querySelectorAll('.grid-cell').forEach(cell => {
        if (State.solutions.has(`${cell.dataset.r},${cell.dataset.c}`)) cell.classList.add('revealed');
    });
    redrawAllRibbons();
    Sound.success();
    broadcastState({ immediate: true });
    saveCurrentGame().catch((error) => console.error('Failed to save word-search progress:', error));
}

function endGame(success) {
    State.isActive = false;
    stopTimer();
    if (success) {
        Sound.win();
        if (typeof confetti === 'function') {
            confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
        }
        showToast(`All ${State.totalWords} words lassoed in ${formatTimer(gameSeconds)}!`, 'success');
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
        puzzleMode: Settings.puzzleMode,
        grid: State.grid,
        placedWords: State.placedWords,
        validWords: [...State.validWords],
        wordImages: { ...wordImages },
        foundWords: [...State.foundWords],
        foundCells,
        revealedCells,
        revealed: Boolean(State.revealed),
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

        if (data.puzzleMode === 'snake' || data.puzzleMode === 'classic') {
            Settings.puzzleMode = data.puzzleMode;
        }
        State.grid = data.grid || [];
        State.placedWords = Array.isArray(data.placedWords)
            ? data.placedWords.map((pw, idx) => normalizePlacedWord(pw, idx))
            : [];
        State.validWords = new Set(data.validWords || []);
        wordImages = normalizeWordImagesMap(data.wordImages);
        State.foundWords = new Set(data.foundWords || []);
        State.revealed = Boolean(data.revealed || (data.revealedCells && data.revealedCells.length > 0));
        State.isActive = Boolean(data.isActive);
        State.totalWords = data.totalWords || 0;
        if (data.letterCase) Settings.letterCase = data.letterCase;
        if (data.bankMode) Settings.bankMode = data.bankMode;
        CELL_SIZE = data.CELL_SIZE || CELL_SIZE;

        syncModeUI();
        if (State.grid.length) {
            els.emptyStateCta?.classList.add('hidden');
            document.getElementById('board-stage')?.classList.remove('is-empty');
            renderGrid(State.grid.length);
            renderWordBank([...State.validWords]);
            updateHUD();
            fitGridToDisplay();
        } else {
            els.grid.innerHTML = '';
            document.getElementById('grid-letters')?.replaceChildren();
            const innerEl = document.getElementById('board-inner');
    if (innerEl) {
        innerEl.style.width = '';
        innerEl.style.height = '';
    }
    document.getElementById('board-stage')?.classList.add('is-empty');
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
        redrawAllRibbons();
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
        document.title = 'Broadcast | Word Search';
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
    bindBoardPointerEvents();

    if (els.zoomIn) els.zoomIn.onclick = () => { manualZoomOffset = Math.min(24, manualZoomOffset + 5); fitGridToDisplay(); Sound.click(); };
    if (els.zoomOut) els.zoomOut.onclick = () => { manualZoomOffset = Math.max(-16, manualZoomOffset - 5); fitGridToDisplay(); Sound.click(); };
    document.getElementById('btn-hint')?.addEventListener('click', triggerRandomHint);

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
                const ok = await wsConfirmModal('Load Example?', 'Loading this starter set will replace your current word list. Continue?', 'Load Set');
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
        if (window.KlassKitStudentView) {
            window.KlassKitStudentView.broadcast({
                appId: 'wordsearch',
                appTitle: 'Word Search',
                url: location.href
            });
            return;
        }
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
            const capStroke = Math.max(3.6, +(outerStroke * 0.72).toFixed(2));
            placedWords.forEach((pw, idx) => {
                if (!pw || !pw.word) return;
                const cells = getPlacedWordCells(pw);
                if (!cells.length) return;
                const pal = RIBBON_PALETTE[(Number.isInteger(pw.colorIdx) ? pw.colorIdx : idx) % RIBBON_PALETTE.length];
                if (cells.length === 1) {
                    const cx = cells[0].c * U + 50;
                    const cy = cells[0].r * U + 50;
                    answerCapsules.push(
                        `<circle cx="${cx}" cy="${cy}" r="38" fill="${pal.pastel}" fill-opacity="0.72" stroke="${pal.stroke}" stroke-width="${capStroke}"/>`
                    );
                } else {
                    const d = cells.map((cell, i) => `${i === 0 ? 'M' : 'L'}${cell.c * U + 50} ${cell.r * U + 50}`).join(' ');
                    answerCapsules.push(
                        `<path d="${d}" fill="none" stroke="${pal.stroke}" stroke-width="76" stroke-linecap="round" stroke-linejoin="round" opacity="0.88"/>` +
                        `<path d="${d}" fill="none" stroke="${pal.pastel}" stroke-width="64" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>`
                    );
                }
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
    const isSnake = Settings.puzzleMode === 'snake';
    const modeLabel = isSnake ? 'Word Snake' : 'Word Search';
    const baseTitle = customTitle || validPreset || validSaved || modeLabel;

    let dirSummary;
    if (isSnake) {
        dirSummary = Difficulty.allowDiagonal ? '8-Way Snake Bends' : '90° Snake Turns';
    } else {
        const dirParts = ['Horizontal & Vertical'];
        if (Difficulty.allowDiagonal) dirParts.push('Diagonal');
        if (Difficulty.allowBackwards) dirParts.push('Backwards');
        dirSummary = dirParts.join(' + ');
    }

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
        const actionVerb = isSnake ? 'trace and loop' : 'find and circle';
        if (asKey) {
            subEl.textContent = `Teacher Reference Sheet showing all hidden ${modeLabel.toLowerCase()} paths (${dirSummary}).`;
        } else if (customSubtitle) {
            subEl.textContent = customSubtitle;
        } else if (Settings.bankMode === 'count') {
            subEl.textContent = `Challenge Mode: ${isSnake ? 'Trace and loop' : 'Find and circle'} all hidden words without a word list (${dirSummary}).`;
        } else if (Settings.bankMode === 'hints') {
            subEl.textContent = `Use the first-letter hints below to ${actionVerb} each hidden word (${dirSummary}).`;
        } else if (Settings.bankMode === 'pictures') {
            subEl.textContent = `Use the picture clues below to ${actionVerb} each hidden word (${dirSummary}).`;
        } else if (isSnake) {
            subEl.textContent = `Words snake and bend around corners (${dirSummary})! Trace and loop all hidden words.`;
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
        const active = parseInt(btn.dataset.quickSize, 10) === sizeVal;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    document.querySelectorAll('.ws-quick-case-btn').forEach((btn) => {
        const active = btn.dataset.quickCase === Settings.letterCase;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    syncQuickPrintLayoutUI();
    const dockCase = document.getElementById('ws-dock-case');
    if (dockCase) dockCase.textContent = Settings.letterCase === 'lower' ? 'abc' : 'ABC';
    const dockBank = document.getElementById('ws-dock-bank-mode');
    if (dockBank) dockBank.value = Settings.bankMode || 'full';
    syncModeUI();
}

function syncQuickPrintLayoutUI() {
    const activeLayout = WorksheetPreview.asKey ? 'key' : WorksheetPreview.layout;
    document.querySelectorAll('[data-ws-qlayout]').forEach((btn) => {
        const active = btn.dataset.wsQlayout === activeLayout;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
}

window.setQuickPrintLayout = function (layout) {
    if (layout === 'key') {
        if (!WorksheetPreview.asKey) {
            window.toggleWorksheetAnswerKey();
        } else {
            syncQuickPrintLayoutUI();
        }
        return;
    }
    if (WorksheetPreview.asKey) {
        WorksheetPreview.asKey = false;
        printingAsKey = false;
        const keyBtn = document.getElementById('ws-dock-key');
        if (keyBtn) {
            keyBtn.classList.remove('is-active');
            keyBtn.setAttribute('aria-pressed', 'false');
        }
    }
    window.setWorksheetPreviewLayout(layout === 'separate' ? 'separate' : 'combined');
};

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
            : (Settings.puzzleMode === 'snake' ? 'Drag Bending Lasso · Tap Tag to Hint' : 'Drag to Lasso · Tap Tag to Hint');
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
    syncQuickPrintLayoutUI();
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
    syncQuickPrintLayoutUI();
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
