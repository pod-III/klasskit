lucide.createIcons();

function escapeHTML(str) {
    return String(str ?? '').replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[ch]));
}

function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

let buildFeedbackTimer = null;

function showBuildFeedback(message, tone = 'error') {
    if (buildFeedbackTimer) {
        clearTimeout(buildFeedbackTimer);
        buildFeedbackTimer = null;
    }
    const el = document.getElementById('build-feedback');
    if (!el) return;
    if (!message) {
        el.textContent = '';
        el.classList.add('hidden');
        return;
    }
    el.textContent = message;
    el.className = 'text-xs font-bold px-3 py-2 rounded-lg border transition-colors ' + (
        tone === 'error'
            ? 'bg-pink/15 text-pink-ink border-pink/40'
            : tone === 'warn'
                ? 'bg-orange/15 text-orange-ink border-orange/40'
                : 'bg-green/15 text-green-ink border-green/40'
    );
}

const CW_WS_KEY = 'klasskit_crossword_workspace_v1';
const CW_SETS_KEY = 'klasskit_crossword_sets_v1';
const CW_CLOUD_KEY = 'crossword';
let cwSetsLib = null;
let latestCellStates = [];
let saveStateTimer = null;
const cellMap = new Map();
const cellInputMap = new Map();
let cachedFilledCells = [];
let cachedCellInputs = [];
let cachedCellNums = [];

function getCellEl(r, c) {
    return cellMap.get(`${r},${c}`) || null;
}

function getCellInputEl(r, c) {
    return cellInputMap.get(`${r},${c}`) || null;
}

function scheduleSaveGameState() {
    clearTimeout(saveStateTimer);
    saveStateTimer = setTimeout(() => {
        saveGameState();
    }, 220);
}

// --- LEGACY INDEXEDDB READERS (Non-destructive Legacy Import Only) ---
const DB_NAME = 'CrosswordDB';
const DB_VERSION = 2;
const STORE_NAME = 'game_state';
const SETS_STORE = 'word_sets';

async function initDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME);
            }
            if (!db.objectStoreNames.contains(SETS_STORE)) {
                db.createObjectStore(SETS_STORE, { keyPath: 'id', autoIncrement: true });
            }
        };
        request.onsuccess = (e) => resolve(e.target.result);
        request.onerror = (e) => reject(e.target.error);
    });
}

async function getFromDB(key) {
    try {
        const db = await initDB();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(STORE_NAME, 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.get(key);
            request.onsuccess = () => resolve(request.result);
            request.onerror = (e) => reject(e.target.error);
        });
    } catch (err) {
        console.error('IndexedDB Load Error:', err);
        return null;
    }
}

let clueImages = {};

function normalizeClueImagesMap(raw) {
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

function getCrosswordWorkspaceData() {
    return {
        word_input: els.input ? els.input.value : '',
        clue_images: { ...clueImages },
        custom_title: document.getElementById('custom-title')?.value || '',
        custom_subtitle: document.getElementById('custom-subtitle')?.value || '',
        show_clue_lengths: document.getElementById('toggle-clue-lengths')?.checked ?? true,
        show_word_bank: document.getElementById('toggle-word-bank')?.checked ?? false,
        orientation: CwWorksheetPreview.orientation,
        clue_font_scale: CwWorksheetPreview.clueFontScale,
        grid_cell_scale: CwWorksheetPreview.gridCellScale,
        grid_rows: GRID_ROWS,
        grid_cols: GRID_COLS,
        puzzle_data: puzzle,
        cell_states: latestCellStates.length ? latestCellStates : getCellStates(),
        activeSetId: cwSetsLib ? cwSetsLib.getActiveId() : null,
        updatedAt: Date.now()
    };
}

async function saveGameState(cellStates = getCellStates()) {
    latestCellStates = Array.isArray(cellStates) ? cellStates : [];
    if (IS_PLAYER_WINDOW) return true;
    if (cwSetsLib) {
        cwSetsLib.markDirty();
    } else {
        try { localStorage.setItem(CW_WS_KEY, JSON.stringify(getCrosswordWorkspaceData())); } catch (e) {}
    }
    return true;
}

function getCellStates() {
    const states = [];
    for (const input of cachedCellInputs) {
        const cell = input.parentElement;
        if (!cell) continue;
        states.push({
            r: input.dataset.r,
            c: input.dataset.c,
            value: input.value,
            locked: cell.classList.contains('locked')
        });
    }
    return states;
}

function restoreCellStates(cellStates = []) {
    cellStates.forEach((state) => {
        const cell = getCellEl(state.r, state.c);
        if (!cell) return;
        const input = getCellInputEl(state.r, state.c);
        if (input) input.value = state.value || '';
        cell.classList.toggle('locked', Boolean(state.locked));
    });

    words.forEach((word) => {
        let allLocked = true;
        for (let i = 0; i < word.word.length; i++) {
            const r = word.dir === 'across' ? word.row : word.row + i;
            const c = word.dir === 'across' ? word.col + i : word.col;
            if (!getCellEl(r, c)?.classList.contains('locked')) {
                allLocked = false;
                break;
            }
        }
        document.getElementById(`clue-${word.num}-${word.dir}`)?.classList.toggle('solved', allLocked);
    });
}

async function getAllWordSets() {
    try {
        const db = await initDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(SETS_STORE, 'readonly');
            const store = tx.objectStore(SETS_STORE);
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => reject(request.error);
        });
    } catch (err) {
        console.error('Get legacy word sets error:', err);
        return [];
    }
}

async function applyCrosswordWorkspaceData(data, ctx = {}) {
    if (!data || typeof data !== 'object') return;
    const rawWords = typeof data.word_input === 'string'
        ? data.word_input
        : (typeof data.content === 'string' ? data.content : undefined);
    if (rawWords !== undefined && els.input) {
        els.input.value = rawWords;
        updateWordCountBadge();
        const qInput = document.getElementById('ws-quick-input');
        if (qInput) {
            qInput.value = rawWords;
            if (typeof updateCwQuickCount === 'function') updateCwQuickCount();
            if (typeof cwQuickTab !== 'undefined' && cwQuickTab === 'table' && typeof renderCwQuickTable === 'function') {
                renderCwQuickTable();
            }
        }
    }
    clueImages = normalizeClueImagesMap(data.clue_images);
    if (typeof renderClueImagesPanel === 'function') renderClueImagesPanel();

    const titleEl = document.getElementById('custom-title');
    if (titleEl && typeof data.custom_title === 'string') titleEl.value = data.custom_title;
    const subEl = document.getElementById('custom-subtitle');
    if (subEl && typeof data.custom_subtitle === 'string') subEl.value = data.custom_subtitle;
    const lenEl = document.getElementById('toggle-clue-lengths');
    if (lenEl && typeof data.show_clue_lengths === 'boolean') lenEl.checked = data.show_clue_lengths;
    const bankEl = document.getElementById('toggle-word-bank');
    if (bankEl && typeof data.show_word_bank === 'boolean') bankEl.checked = data.show_word_bank;

    if (data.orientation === 'landscape' || data.orientation === 'portrait') {
        CwWorksheetPreview.orientation = data.orientation;
        applyWorksheetOrientation(data.orientation, false);
    }
    if (Number.isFinite(Number(data.clue_font_scale))) {
        CwWorksheetPreview.clueFontScale = Math.max(80, Math.min(135, Number(data.clue_font_scale)));
    }
    if (Number.isFinite(Number(data.grid_cell_scale))) {
        CwWorksheetPreview.gridCellScale = Math.max(70, Math.min(120, Number(data.grid_cell_scale)));
    }
    syncSizeControlsUI();

    if (ctx.source === 'library') {
        showBuildFeedback('');
        return;
    }

    if (data.grid_rows && data.grid_cols) {
        GRID_ROWS = data.grid_rows;
        GRID_COLS = data.grid_cols;
    }
    if (data.puzzle_data && data.puzzle_data.grid && data.puzzle_data.words) {
        puzzle = data.puzzle_data;
        grid = puzzle.grid;
        words = puzzle.words;
        GRID_ROWS = puzzle.rows || GRID_ROWS;
        GRID_COLS = puzzle.cols || GRID_COLS;
        latestCellStates = Array.isArray(data.cell_states) ? data.cell_states : [];
        render();
        restoreCellStates(latestCellStates);
    }
}

function initCrosswordSetsLibrary() {
    if (IS_PLAYER_WINDOW || !window.KlassKitSets) return null;
    return window.KlassKitSets.create({
        id: 'cw-sets-library',
        appId: 'crossword',
        title: 'My Library',
        accentColor: 'blue',
        unitLabel: 'word set',
        unitLabelPlural: 'word sets',
        untitledLabel: 'Untitled Crossword',
        mountBar: '#sets-library-slot',
        storageKey: CW_WS_KEY,
        libraryKey: CW_SETS_KEY,
        cloudToolKey: CW_CLOUD_KEY,
        useToolSetsTable: true,
        getWorkspace: () => getCrosswordWorkspaceData(),
        serializeSet: (ws, title, baseRec) => ({
            ...(baseRec || {}),
            name: title,
            title,
            content: ws?.word_input ?? (els.input ? els.input.value : ''),
            word_input: ws?.word_input ?? (els.input ? els.input.value : ''),
            clue_images: normalizeClueImagesMap(ws?.clue_images ?? clueImages)
        }),
        deserializeSet: (rec) => ({
            word_input: rec.content ?? rec.word_input ?? '',
            clue_images: normalizeClueImagesMap(rec.clue_images)
        }),
        getSetMeta: (s) => {
            const raw = s.content ?? s.word_input ?? '';
            const count = String(raw).split('\n').filter((l) => l.trim()).length;
            return `${count} words`;
        },
        applyWorkspace(data, ctx) {
            applyCrosswordWorkspaceData(data, ctx);
        },
        createBlankWorkspace() {
            if (els.input) {
                els.input.value = '';
                els.input.focus();
            }
            const qInput = document.getElementById('ws-quick-input');
            if (qInput) qInput.value = '';
            const titleEl = document.getElementById('custom-title');
            if (titleEl) titleEl.value = '';
            const subEl = document.getElementById('custom-subtitle');
            if (subEl) subEl.value = '';
            updateWordCountBadge();
            updateCwQuickCount();
            if (cwQuickTab === 'table') renderCwQuickTable();
            clueImages = {};
            if (typeof renderClueImagesPanel === 'function') renderClueImagesPanel();
            puzzle = null;
            grid = [];
            words = [];
            GRID_ROWS = 0;
            GRID_COLS = 0;
            currentFocus = { r: -1, c: -1 };
            currentDir = 'across';
            latestCellStates = [];
            showBuildFeedback('');
            render();
            broadcastFullState();
        },
        async legacyImport() {
            const [legacySets, wordInput, gridRows, gridCols, savedActiveSetId, savedPuzzle, savedCells] = await Promise.all([
                getAllWordSets(),
                getFromDB('word_input'),
                getFromDB('grid_rows'),
                getFromDB('grid_cols'),
                getFromDB('active_set_id'),
                getFromDB('puzzle_data'),
                getFromDB('cell_states')
            ]);

            const hasLegacyWs = (wordInput !== undefined && wordInput !== null) || Boolean(savedPuzzle);
            const workspace = hasLegacyWs ? {
                word_input: wordInput || '',
                grid_rows: gridRows || 15,
                grid_cols: gridCols || 15,
                puzzle_data: savedPuzzle || null,
                cell_states: Array.isArray(savedCells) ? savedCells : []
            } : null;

            const mappedSets = (legacySets || []).map((s) => ({
                ...s,
                name: s.name || s.title || 'Untitled Word Set',
                title: s.name || s.title || 'Untitled Word Set',
                content: s.content ?? s.word_input ?? '',
                word_input: s.content ?? s.word_input ?? '',
                updated: s.updatedAt || s.lastUsed || s.createdAt || Date.now()
            }));

            return {
                sets: mappedSets,
                workspace,
                activeId: savedActiveSetId ?? null
            };
        },
        buildCloudPayload({ workspace, sets, meta, deletedIds, useToolSetsTable }) {
            if (useToolSetsTable) {
                return { workspace, meta, deletedIds };
            }
            return {
                game_state: workspace,
                word_sets: sets.map((s) => ({
                    ...s,
                    content: s.content ?? s.word_input ?? ''
                })),
                workspace,
                sets,
                meta,
                deletedIds
            };
        },
        parseCloudPayload(cloudRaw) {
            if (!cloudRaw) return null;
            return {
                sets: Array.isArray(cloudRaw.sets)
                    ? cloudRaw.sets
                    : (Array.isArray(cloudRaw.word_sets) ? cloudRaw.word_sets : undefined),
                workspace: cloudRaw.workspace || cloudRaw.game_state,
                meta: cloudRaw.meta,
                deletedIds: cloudRaw.deletedIds
            };
        },
        onToast: (msg, type) => {
            if (typeof showCwToast === 'function') showCwToast(msg, type === 'error' ? 'warn' : type);
        }
    });
}

// --- THEME (handled by js/theme-init.js via window.KlassKitTheme) ---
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

// --- STATE ---
let GRID_ROWS = 15;
let GRID_COLS = 15;
let CELL_SIZE = 45;
let grid = [];
let words = [];
let puzzle = null;
let currentFocus = { r: -1, c: -1 };
let currentDir = 'across';

// --- AUDIO ---
const SOUND_KEY = 'sound_crossword';
let audioCtx = null;
let soundEnabled = localStorage.getItem(SOUND_KEY) !== 'off';

function getAudioCtx() {
    if (!audioCtx) {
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
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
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
    type: () => playTone(800, 'sine', 0.05),
    back: () => playTone(600, 'sine', 0.05),
    click: () => playTone(400, 'triangle', 0.05),
    success: () => { playTone(500, 'sine', 0.1); setTimeout(() => playTone(1000, 'sine', 0.2), 100); },
    error: () => playTone(150, 'sawtooth', 0.2),
    toggleMute: () => {
        soundEnabled = !soundEnabled;
        localStorage.setItem(SOUND_KEY, soundEnabled ? 'on' : 'off');
        updateSoundToggleUI();
        if (soundEnabled) Sound.click();
    }
};

// --- ELEMENTS ---
const els = {
    grid: document.getElementById('crossword-grid'),
    across: document.getElementById('clues-across'),
    down: document.getElementById('clues-down'),
    input: document.getElementById('word-input'),
    controls: document.getElementById('controls'),
    container: document.getElementById('crossword-container')
};

function autoFitGrid() {
    if (!els.container || !GRID_COLS || !GRID_ROWS) return;
    if (els.container.offsetWidth <= 0 || els.container.offsetHeight <= 0) return;
    const padding = 32;
    const availableWidth = els.container.offsetWidth - padding;
    const availableHeight = els.container.offsetHeight - padding;
    const size = Math.floor(Math.min(availableWidth / GRID_COLS, availableHeight / GRID_ROWS));
    CELL_SIZE = Math.max(25, Math.min(size, 80));
    updateGridSize();
}

// --- UI & UTILS ---
function toggleControlPanel(forceHide = false) {
    const isHidden = window.innerWidth >= 768
        ? els.controls.classList.contains('hidden-panel-desktop')
        : els.controls.classList.contains('hidden-panel-mobile');

    if (forceHide || !isHidden) els.controls.classList.add('hidden-panel-mobile', 'hidden-panel-desktop');
    else els.controls.classList.remove('hidden-panel-mobile', 'hidden-panel-desktop');
    setTimeout(autoFitGrid, 320);
}

function updateGridSize() {
    const cellPx = `${CELL_SIZE}px`;
    const fontRem = `${Math.max(0.8, CELL_SIZE / 30)}rem`;
    const numRem = `${Math.max(0.5, CELL_SIZE / 60)}rem`;
    for (const el of cachedFilledCells) {
        el.style.width = cellPx;
        el.style.height = cellPx;
    }
    for (const input of cachedCellInputs) {
        input.style.fontSize = fontRem;
    }
    for (const num of cachedCellNums) {
        num.style.fontSize = numRem;
    }
}

// --- LAYOUT ENGINE (Core Logic) ---

async function generateLayout(inputWords) {
    // Initial large search space for layout engine
    const searchSize = 30;
    grid = Array(searchSize).fill(null).map(() => Array(searchSize).fill(null));
    words = [];

    const best = findBestGrid(inputWords, 15, searchSize);
    if (best) {
        // Crop the best result to the bounding box
        cropToBoundingBox(best);
        
        puzzle = { grid: grid, words: words, rows: GRID_ROWS, cols: GRID_COLS };
        const isSaved = await saveGameState([]);
        render();
        if (!isSaved) showCwToast('Puzzle built, but could not be saved.', 'warning');
        return true;
    }
    return false;
}

function cropToBoundingBox(puzzleData) {
    const tempGrid = puzzleData.grid;
    const tempWords = puzzleData.words;
    
    let minR = 100, maxR = -1, minC = 100, maxC = -1;
    
    // Find bounds
    for (let r = 0; r < tempGrid.length; r++) {
        for (let c = 0; c < tempGrid[r].length; c++) {
            if (tempGrid[r][c] !== null) {
                minR = Math.min(minR, r);
                maxR = Math.max(maxR, r);
                minC = Math.min(minC, c);
                maxC = Math.max(maxC, c);
            }
        }
    }

    if (maxR === -1) return; // Should not happen if words were placed

    // Add 1 cell padding for aesthetics
    minR = Math.max(0, minR - 1);
    maxR = Math.min(tempGrid.length - 1, maxR + 1);
    minC = Math.max(0, minC - 1);
    maxC = Math.min(tempGrid[0].length - 1, maxC + 1);

    GRID_ROWS = (maxR - minR) + 1;
    GRID_COLS = (maxC - minC) + 1;

    // Re-map grid
    grid = Array(GRID_ROWS).fill(null).map(() => Array(GRID_COLS).fill(null));
    for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
            grid[r - minR][c - minC] = tempGrid[r][c];
        }
    }

    // Re-map words
    words = tempWords.map(w => ({
        ...w,
        row: w.row - minR,
        col: w.col - minC
    }));
}

function findBestGrid(inputWords, attempts, size) {
    let best = null;
    let bestScore = -Infinity;

    for (let i = 0; i < attempts; i++) {
        const currentGrid = Array.from({ length: size }, () => Array(size).fill(null));
        const charIndex = new Map();
        const currentPlacedWords = [];
        const wordsToPlace = inputWords.map(w => ({ ...w, placed: false }));
        const anchorIdx = i < 5 ? 0 : (i % Math.min(wordsToPlace.length, 4));
        const first = wordsToPlace[anchorIdx];
        const startR = Math.floor(size / 2);
        const startC = Math.floor((size - first.word.length) / 2);
        let minR = startR, maxR = startR, minC = startC, maxC = startC + first.word.length - 1;
        let intersections = 0;

        const addCharPos = (ch, r, c) => {
            let list = charIndex.get(ch);
            if (!list) {
                list = [];
                charIndex.set(ch, list);
            }
            list.push({ r, c });
        };

        const place = (item, r, c, dir) => {
            currentPlacedWords.push({ ...item, row: r, col: c, dir, placed: true });
            const endR = dir === 'across' ? r : r + item.word.length - 1;
            const endC = dir === 'across' ? c + item.word.length - 1 : c;
            if (r < minR) minR = r;
            if (endR > maxR) maxR = endR;
            if (c < minC) minC = c;
            if (endC > maxC) maxC = endC;
            for (let j = 0; j < item.word.length; j++) {
                const row = dir === 'across' ? r : r + j;
                const col = dir === 'across' ? c + j : c;
                if (currentGrid[row][col] === null) {
                    currentGrid[row][col] = item.word[j];
                    addCharPos(item.word[j], row, col);
                } else {
                    intersections++;
                }
            }
        };

        place(first, startR, startC, i % 2 === 0 ? 'across' : 'down');
        first.placed = true;

        const rest = wordsToPlace.filter((_, idx) => idx !== anchorIdx);
        const remaining = i === 0 ? rest : shuffleArray(rest);
        let placedCount = 1;

        for (let pass = 0; pass < 30; pass++) {
            let progress = false;
            for (const item of remaining) {
                if (item.placed) continue;
                let fitted = false;
                for (let charIdx = 0; charIdx < item.word.length && !fitted; charIdx++) {
                    const positions = charIndex.get(item.word[charIdx]);
                    if (!positions) continue;
                    for (let p = 0; p < positions.length && !fitted; p++) {
                        const { r, c } = positions[p];
                        if (checkPlacementDynamic(item.word, r - charIdx, c, 'down', currentGrid, size)) {
                            place(item, r - charIdx, c, 'down');
                            fitted = true;
                        } else if (checkPlacementDynamic(item.word, r, c - charIdx, 'across', currentGrid, size)) {
                            place(item, r, c - charIdx, 'across');
                            fitted = true;
                        }
                    }
                }
                if (fitted) {
                    item.placed = true;
                    placedCount++;
                    progress = true;
                }
            }
            if (!progress || placedCount === wordsToPlace.length) break;
        }

        const area = (maxR - minR + 1) * (maxC - minC + 1);
        const score = placedCount * 1000 + intersections * 35 - area * 0.6;
        if (score > bestScore) {
            bestScore = score;
            const finalizedWords = currentPlacedWords.filter(w => w.placed);
            finalizedWords.sort((a, b) => (a.row - b.row) || (a.col - b.col));
            let num = 1;
            const startNumByKey = new Map();
            finalizedWords.forEach((w) => {
                const key = `${w.row},${w.col}`;
                if (startNumByKey.has(key)) {
                    w.num = startNumByKey.get(key);
                } else {
                    w.num = num++;
                    startNumByKey.set(key, w.num);
                }
            });
            best = { grid: currentGrid, words: finalizedWords };
        }
    }
    return best;
}

function checkPlacementDynamic(word, startR, startC, dir, targetGrid, size) {
    if (startR < 0 || startC < 0) return false;
    if (dir === 'across' && startC + word.length > size) return false;
    if (dir === 'down' && startR + word.length > size) return false;

    for (let i = 0; i < word.length; i++) {
        const r = dir === 'across' ? startR : startR + i;
        const c = dir === 'across' ? startC + i : startC;
        const currentVal = targetGrid[r][c];
        const char = word[i];

        if (currentVal !== null && currentVal !== char) return false;

        if (currentVal === char) {
            if (dir === 'across') {
                if (c > 0 && c < size - 1 && targetGrid[r][c - 1] !== null && targetGrid[r][c + 1] !== null) return false;
            }
            if (dir === 'down') {
                if (r > 0 && r < size - 1 && targetGrid[r - 1][c] !== null && targetGrid[r + 1][c] !== null) return false;
            }
        }

        if (currentVal === null) {
            if (dir === 'across') {
                if (r > 0 && targetGrid[r - 1][c] !== null) return false;
                if (r < size - 1 && targetGrid[r + 1][c] !== null) return false;
            } else {
                if (c > 0 && targetGrid[r][c - 1] !== null) return false;
                if (c < size - 1 && targetGrid[r][c + 1] !== null) return false;
            }
        }
    }

    if (dir === 'across') {
        if (startC > 0 && targetGrid[startR][startC - 1] !== null) return false;
        if (startC + word.length < size && targetGrid[startR][startC + word.length] !== null) return false;
    } else {
        if (startR > 0 && targetGrid[startR - 1][startC] !== null) return false;
        if (startR + word.length < size && targetGrid[startR + word.length][startC] !== null) return false;
    }

    return true;
}


// --- RENDER ---
function render() {
    cellMap.clear();
    cellInputMap.clear();
    cachedFilledCells = [];
    cachedCellInputs = [];
    cachedCellNums = [];

    els.grid.innerHTML = '';
    els.grid.style.gridTemplateColumns = `repeat(${GRID_COLS || 1}, 1fr)`;

    const startNumMap = new Map();
    for (const w of words) {
        const key = `${w.row},${w.col}`;
        if (!startNumMap.has(key)) startNumMap.set(key, w.num);
    }

    const gridFrag = document.createDocumentFragment();
    for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
            const cell = document.createElement('div');
            const isFilled = Boolean(grid[r][c]);
            cell.className = 'cw-cell ' + (isFilled ? 'filled' : 'empty');
            cell.dataset.r = r;
            cell.dataset.c = c;
            cell.style.width = `${CELL_SIZE}px`;
            cell.style.height = `${CELL_SIZE}px`;
            cellMap.set(`${r},${c}`, cell);

            if (isFilled) {
                cachedFilledCells.push(cell);
                const startNum = startNumMap.get(`${r},${c}`);
                if (startNum !== undefined) {
                    const num = document.createElement('span');
                    num.className = 'cw-number';
                    num.textContent = startNum;
                    cell.appendChild(num);
                    cachedCellNums.push(num);
                }

                const input = document.createElement('input');
                input.maxLength = 1;
                input.dataset.r = r;
                input.dataset.c = c;
                input.setAttribute('aria-label', `Row ${r + 1}, Column ${c + 1}`);
                cell.appendChild(input);
                cellInputMap.set(`${r},${c}`, input);
                cachedCellInputs.push(input);
            }
            gridFrag.appendChild(cell);
        }
    }
    els.grid.appendChild(gridFrag);

    els.across.innerHTML = '';
    els.down.innerHTML = '';
    if (words.length === 0) {
        els.across.innerHTML = '<p class="text-ink-muted text-sm">No words placed yet.</p>';
        els.down.innerHTML = '<p class="text-ink-muted text-sm">No words placed yet.</p>';
    } else {
        const makeClueListItem = (w, numColorClass) => {
            const li = document.createElement('div');
            li.className = 'clue-item flex items-start gap-2.5';
            li.id = `clue-${w.num}-${w.dir}`;
            li.dataset.word = w.word;
            li.dataset.dir = w.dir;
            const numSpan = `<span class="font-bold ${numColorClass} shrink-0">${w.num}.</span>`;
            const imgHtml = w.img
                ? `<img data-cw-clue-img="${w.num}-${w.dir}" alt="Clue visual" class="w-12 h-12 rounded-lg border border-line object-cover bg-card shrink-0">`
                : '';
            const textHtml = w.clue ? `<span class="flex-1 min-w-0">${escapeHTML(w.clue)}</span>` : '';
            li.innerHTML = `${numSpan}${imgHtml}${textHtml}`;
            li.onclick = () => selectWordByClue(w);
            if (w.img && window.KlassKitMediaInput) {
                const imgEl = li.querySelector('img[data-cw-clue-img]');
                if (imgEl) window.KlassKitMediaInput.applyImgSrc(imgEl, w.img);
            }
            return li;
        };
        const acrossFrag = document.createDocumentFragment();
        const downFrag = document.createDocumentFragment();
        for (const w of words) {
            if (w.dir === 'across') acrossFrag.appendChild(makeClueListItem(w, 'text-blue'));
            else downFrag.appendChild(makeClueListItem(w, 'text-pink'));
        }
        els.across.appendChild(acrossFrag);
        els.down.appendChild(downFrag);
    }
    updateGridSize();
    autoFitGrid();
    preparePrintVersion(CwWorksheetPreview.asKey);
}

// --- INTERACTION ---
function handleCellClick(e, r, c) {
    Sound.click();
    if (currentFocus.r === r && currentFocus.c === c) currentDir = currentDir === 'across' ? 'down' : 'across';
    else {
        const hasAcross = words.some(w => w.dir === 'across' && r === w.row && c >= w.col && c < w.col + w.word.length);
        const hasDown = words.some(w => w.dir === 'down' && c === w.col && r >= w.row && r < w.row + w.word.length);
        if (hasAcross && !hasDown) currentDir = 'across';
        else if (!hasAcross && hasDown) currentDir = 'down';
    }
    updateHighlights(r, c);
}

function handleKeyDown(e, r, c) {
    const key = e.key.toUpperCase();
    if (key.length === 1 && key >= 'A' && key <= 'Z') {
        e.preventDefault(); Sound.type();
        if (e.target.parentElement.classList.contains('locked')) return;
        e.target.value = key;
        checkCurrentWordCompletion(r, c);
        jumpToNextCell(r, c);
        broadcastState();
        saveGameState();
        return;
    }
    if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault(); if (e.target.parentElement.classList.contains('locked')) return;
        if (e.target.value) { e.target.value = ''; Sound.back(); broadcastState(); saveGameState(); }
        else { Sound.back(); jumpToPrevCell(r, c); }
    }
    else if (e.key === 'ArrowRight') focusCell(r, c + 1);
    else if (e.key === 'ArrowLeft') focusCell(r, c - 1);
    else if (e.key === 'ArrowDown') focusCell(r + 1, c);
    else if (e.key === 'ArrowUp') focusCell(r - 1, c);
    else if (e.key === 'Enter') { e.preventDefault(); currentDir = currentDir === 'across' ? 'down' : 'across'; updateHighlights(r, c); }
}

function jumpToNextCell(r, c) {
    const dr = currentDir === 'across' ? 0 : 1;
    const dc = currentDir === 'across' ? 1 : 0;
    let nr = r + dr, nc = c + dc;
    for (let i = 0; i < GRID_ROWS + GRID_COLS; i++) {
        const cell = getCellEl(nr, nc);
        if (!cell || !cell.classList.contains('filled')) break;
        const input = getCellInputEl(nr, nc);
        if (input && !cell.classList.contains('locked')) { focusCell(nr, nc); return; }
        nr += dr; nc += dc;
    }
}

function jumpToPrevCell(r, c) {
    const dr = currentDir === 'across' ? 0 : -1;
    const dc = currentDir === 'across' ? -1 : 0;
    let pr = r + dr, pc = c + dc;
    for (let i = 0; i < GRID_ROWS + GRID_COLS; i++) {
        const cell = getCellEl(pr, pc);
        if (!cell || !cell.classList.contains('filled')) break;
        const input = getCellInputEl(pr, pc);
        if (input && !cell.classList.contains('locked')) { input.value = ''; focusCell(pr, pc); return; }
        pr += dr; pc += dc;
    }
}

function checkCurrentWordCompletion(r, c) {
    const activeWord = words.find(w => w.dir === currentDir && (currentDir === 'across' ? (w.row === r && c >= w.col && c < w.col + w.word.length) : (w.col === c && r >= w.row && r < w.row + w.word.length)));
    if (!activeWord) return;
    let guess = '', isFull = true;
    const cells = [];
    for (let i = 0; i < activeWord.word.length; i++) {
        const cr = activeWord.dir === 'across' ? activeWord.row : activeWord.row + i;
        const cc = activeWord.dir === 'across' ? activeWord.col + i : activeWord.col;
        const cell = getCellEl(cr, cc);
        const inp = getCellInputEl(cr, cc);
        const val = inp ? inp.value.toUpperCase() : '';
        if (!val) { isFull = false; break; }
        guess += val;
        if (cell) cells.push(cell);
    }
    if (isFull) {
        if (guess === activeWord.word) {
            Sound.success();
            cells.forEach(cell => { cell.classList.add('locked'); cell.classList.remove('word-highlight', 'cell-focused'); });
            const clueEl = document.getElementById(`clue-${activeWord.num}-${activeWord.dir}`);
            if (clueEl) clueEl.classList.add('solved');
            const solvedCount = document.querySelectorAll('.clue-item.solved').length;
            if (words.length > 0 && solvedCount === words.length) {
                if (typeof confetti === 'function') confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
                showCwToast(`Puzzle Complete! All ${words.length} words solved!`, 'success');
            } else if (typeof confetti === 'function') {
                confetti({ particleCount: 30, spread: 40, origin: { y: 0.7 } });
            }
        } else {
            Sound.error();
            cells.forEach(cell => { cell.classList.add('error'); setTimeout(() => cell.classList.remove('error'), 400); });
        }
    }
}

function focusCell(r, c) {
    const input = getCellInputEl(r, c);
    if (input) { input.focus(); updateHighlights(r, c); }
}

function selectWordByClue(w) { currentDir = w.dir; focusCell(w.row, w.col); Sound.click(); }

function clearActiveHighlights() {
    document.querySelectorAll('.word-highlight').forEach(el => el.classList.remove('word-highlight'));
    document.querySelectorAll('.cell-focused').forEach(el => el.classList.remove('cell-focused'));
    document.querySelectorAll('.clue-item.active').forEach(el => el.classList.remove('active'));
}

function updateHighlights(r, c) {
    currentFocus = { r, c };
    clearActiveHighlights();
    const focusedCell = getCellEl(r, c);
    if (focusedCell) focusedCell.classList.add('cell-focused');
    const activeWord = words.find(w => w.dir === currentDir && (currentDir === 'across' ? (w.row === r && c >= w.col && c < w.col + w.word.length) : (w.col === c && r >= w.row && r < w.row + w.word.length)));
    if (activeWord) {
        for (let i = 0; i < activeWord.word.length; i++) {
            const row = activeWord.dir === 'across' ? activeWord.row : activeWord.row + i;
            const col = activeWord.dir === 'across' ? activeWord.col + i : activeWord.col;
            const cell = getCellEl(row, col);
            if (cell && !cell.classList.contains('locked')) cell.classList.add('word-highlight');
        }
        const clue = document.getElementById(`clue-${activeWord.num}-${activeWord.dir}`);
        if (clue) { clue.classList.add('active'); clue.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    }
}

// --- NEW: Print Mode Trigger ---
let printingAsKey = false;
let printingCustomClues = false;
const CustomPrintConfig = {
    style: 'grass', // 'grass' | 'cards' | 'large'
    size: 'lg',     // 'md' | 'lg' | 'xl'
    includeAnswers: false,
    showLengths: true
};

window.openCustomPrintModal = function() {
    if (!words || !words.length) {
        if (typeof showCwToast === 'function') showCwToast('Build a puzzle first before printing clues!', 'warning');
        Sound.error();
        return;
    }
    const modal = document.getElementById('custom-print-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    if (typeof lucide !== 'undefined') lucide.createIcons({ root: modal });
};

window.closeCustomPrintModal = function() {
    const modal = document.getElementById('custom-print-modal');
    if (modal) modal.classList.add('hidden');
};

window.setCustomPrintStyle = function(style) {
    CustomPrintConfig.style = style;
    document.querySelectorAll('[data-cw-print-style]').forEach(btn => {
        const active = btn.getAttribute('data-cw-print-style') === style;
        btn.classList.toggle('bg-blue', active);
        btn.classList.toggle('text-on-blue', active);
        btn.classList.toggle('border-blue', active);
        btn.classList.toggle('bg-surface-muted', !active);
        btn.classList.toggle('text-ink', !active);
        btn.classList.toggle('border-line', !active);
    });
};

window.setCustomPrintSize = function(size) {
    CustomPrintConfig.size = size;
    document.querySelectorAll('[data-cw-print-size]').forEach(btn => {
        const active = btn.getAttribute('data-cw-print-size') === size;
        btn.classList.toggle('bg-green', active);
        btn.classList.toggle('text-on-green', active);
        btn.classList.toggle('border-green', active);
        btn.classList.toggle('bg-surface-muted', !active);
        btn.classList.toggle('text-ink', !active);
        btn.classList.toggle('border-line', !active);
    });
};

window.applyCustomPrint = function() {
    const ansEl = document.getElementById('cw-custom-answers');
    const lenEl = document.getElementById('cw-custom-lengths');
    CustomPrintConfig.includeAnswers = Boolean(ansEl?.checked);
    CustomPrintConfig.showLengths = lenEl ? Boolean(lenEl.checked) : true;
    closeCustomPrintModal();
    window.setPrintMode('custom-clues', CustomPrintConfig.includeAnswers);
};

let skipNextBeforePrint = false;

window.setPrintMode = async function(mode, asKey = false) {
    if (!words || !words.length) {
        if (typeof showCwToast === 'function') showCwToast('Build a puzzle first before printing!', 'warning');
        Sound.error();
        return;
    }
    const printArea = document.getElementById('print-area');
    if (!printArea) return;
    printingCustomClues = mode === 'custom-clues';
    printArea.classList.toggle('print-custom-clues', printingCustomClues);
    printArea.classList.toggle('print-grid-only', mode === 'grid-only');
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
    window.print();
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
    printingAsKey = CwWorksheetPreview.asKey;
    printingCustomClues = false;
    const printArea = document.getElementById('print-area');
    if (printArea) {
        printArea.classList.remove('print-custom-clues');
        printArea.classList.toggle('print-separate-pages', CwWorksheetPreview.layout === 'separate');
        printArea.classList.toggle('print-grid-only', CwWorksheetPreview.layout === 'grid-only');
    }
    preparePrintVersion(CwWorksheetPreview.asKey);
});

function getActiveGridBounds(sourceGrid) {
    if (!Array.isArray(sourceGrid) || !sourceGrid.length) return null;
    let minR = Infinity;
    let maxR = -1;
    let minC = Infinity;
    let maxC = -1;

    for (let r = 0; r < sourceGrid.length; r++) {
        const row = sourceGrid[r];
        if (!Array.isArray(row)) continue;
        for (let c = 0; c < row.length; c++) {
            if (row[c]) {
                if (r < minR) minR = r;
                if (r > maxR) maxR = r;
                if (c < minC) minC = c;
                if (c > maxC) maxC = c;
            }
        }
    }

    if (maxR === -1) return null;
    return {
        minR,
        maxR,
        minC,
        maxC,
        activeRows: maxR - minR + 1,
        activeCols: maxC - minC + 1
    };
}

function buildPrintCrosswordSVG({ grid: sourceGrid, words: sourceWords, bounds, cellSizeMm, asKey }) {
    const { minR, minC, activeRows, activeCols } = bounds;
    const U = 100;

    const outerStroke = Math.max(4.5, Math.min(9.0, +((0.68 / cellSizeMm) * U).toFixed(2)));
    const innerStroke = Math.max(3.0, Math.min(5.8, +((0.40 / cellSizeMm) * U).toFixed(2)));
    const shadowOffset = Math.max(4.5, Math.min(11.0, +((0.75 / cellSizeMm) * U).toFixed(2)));
    const padTL = Math.ceil(outerStroke * 0.75);
    const padBR = Math.ceil(shadowOffset + outerStroke * 0.75);
    const vbW = activeCols * U + padTL + padBR;
    const vbH = activeRows * U + padTL + padBR;
    const svgWidthMm = (vbW / U) * cellSizeMm;
    const svgHeightMm = (vbH / U) * cellSizeMm;

    const startNumMap = new Map();
    (sourceWords || []).forEach((w) => {
        const pr = w.row - minR;
        const pc = w.col - minC;
        if (pr >= 0 && pr < activeRows && pc >= 0 && pc < activeCols) {
            const key = `${pr},${pc}`;
            if (!startNumMap.has(key)) startNumMap.set(key, w.num);
        }
    });

    const hasCell = (pr, pc) => (
        pr >= 0 &&
        pr < activeRows &&
        pc >= 0 &&
        pc < activeCols &&
        Boolean(sourceGrid[pr + minR]?.[pc + minC])
    );

    const shadowRects = [];
    const fillRects = [];
    const innerPaths = [];
    const outerPaths = [];
    const numTexts = [];
    const answerTexts = [];

    const numPt = Math.max(5.8, Math.min(8.5, cellSizeMm * 0.68));
    const numSizeU = Math.min(28, +(((numPt * 0.352778) / cellSizeMm) * U).toFixed(2));
    const insetX = +(outerStroke * 0.5 + Math.max(7, U * 0.08)).toFixed(2);
    const insetY = +(outerStroke * 0.5 + Math.max(6, U * 0.07)).toFixed(2);
    const numBaselineY = +(insetY + numSizeU * 0.82).toFixed(2);

    const letterSizeU = numSizeU > 25 ? 48 : 54;
    const letterBaselineY = Math.min(80, Math.max(73, +(numBaselineY + 6 + letterSizeU * 0.72).toFixed(2)));

    for (let pr = 0; pr < activeRows; pr++) {
        for (let pc = 0; pc < activeCols; pc++) {
            const ch = sourceGrid[pr + minR]?.[pc + minC];
            if (!ch) continue;

            const x = pc * U;
            const y = pr * U;

            shadowRects.push(
                `<rect x="${(x + shadowOffset).toFixed(2)}" y="${(y + shadowOffset).toFixed(2)}" width="${(U + 0.5).toFixed(2)}" height="${(U + 0.5).toFixed(2)}"/>`
            );
            fillRects.push(
                `<rect x="${x}" y="${y}" width="${U}" height="${U}"/>`
            );

            if (hasCell(pr, pc + 1)) {
                innerPaths.push(`M${(pc + 1) * U} ${y}V${(pr + 1) * U}`);
            }
            if (hasCell(pr + 1, pc)) {
                innerPaths.push(`M${x} ${(pr + 1) * U}H${(pc + 1) * U}`);
            }

            if (!hasCell(pr - 1, pc)) {
                outerPaths.push(`M${x} ${y}H${(pc + 1) * U}`);
            }
            if (!hasCell(pr + 1, pc)) {
                outerPaths.push(`M${x} ${(pr + 1) * U}H${(pc + 1) * U}`);
            }
            if (!hasCell(pr, pc - 1)) {
                outerPaths.push(`M${x} ${y}V${(pr + 1) * U}`);
            }
            if (!hasCell(pr, pc + 1)) {
                outerPaths.push(`M${(pc + 1) * U} ${y}V${(pr + 1) * U}`);
            }

            const num = startNumMap.get(`${pr},${pc}`);
            if (num !== undefined) {
                numTexts.push(
                    `<text x="${(x + insetX).toFixed(2)}" y="${(y + numBaselineY).toFixed(2)}" font-family="Nunito, sans-serif" font-weight="800" font-size="${numSizeU}" fill="#1e293b" text-anchor="start">${num}</text>`
                );
            }

            if (asKey) {
                answerTexts.push(
                    `<text x="${(x + 50).toFixed(2)}" y="${(y + letterBaselineY).toFixed(2)}" font-family="Fredoka, sans-serif" font-weight="700" font-size="${letterSizeU}" fill="#9d174d" text-anchor="middle">${escapeHTML(ch)}</text>`
                );
            }
        }
    }

    const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svgEl.setAttribute('class', 'cw-print-svg');
    svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svgEl.setAttribute('viewBox', `0 0 ${vbW} ${vbH}`);
    svgEl.setAttribute('width', `${svgWidthMm.toFixed(2)}mm`);
    svgEl.setAttribute('height', `${svgHeightMm.toFixed(2)}mm`);
    svgEl.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svgEl.setAttribute('role', 'img');
    svgEl.setAttribute('aria-label', 'Crossword puzzle grid');
    svgEl.style.width = `${svgWidthMm.toFixed(2)}mm`;
    svgEl.style.height = `${svgHeightMm.toFixed(2)}mm`;

    const shadowFill = asKey ? '#f5d0de' : '#cbd5e1';
    const cellFill = asKey ? '#fff1f5' : '#ffffff';

    svgEl.innerHTML = [
        `<g transform="translate(${padTL} ${padTL})">`,
        `<g fill="${shadowFill}" shape-rendering="crispEdges">${shadowRects.join('')}</g>`,
        `<g fill="${cellFill}" shape-rendering="crispEdges">${fillRects.join('')}</g>`,
        innerPaths.length
            ? `<path d="${innerPaths.join('')}" fill="none" stroke="#1e293b" stroke-width="${innerStroke}" stroke-linecap="square"/>`
            : '',
        outerPaths.length
            ? `<path d="${outerPaths.join('')}" fill="none" stroke="#0f172a" stroke-width="${outerStroke}" stroke-linecap="square"/>`
            : '',
        `<g text-rendering="geometricPrecision">${numTexts.join('')}${asKey ? answerTexts.join('') : ''}</g>`,
        '</g>'
    ].join('');

    return { svgEl, svgWidthMm, svgHeightMm };
}

// --- UPDATED: Vector SVG Print Layout ---
function preparePrintVersion(asKey = CwWorksheetPreview.asKey) {
    const printContainer = document.getElementById('print-grid-container');
    const printArea = document.getElementById('print-area');
    if (!printContainer || !printArea) return;

    const customTitle = document.getElementById('custom-title')?.value?.trim() || '';
    const customSubtitle = document.getElementById('custom-subtitle')?.value?.trim() || '';
    const showClueLengths = document.getElementById('toggle-clue-lengths')?.checked ?? true;
    const showWordBank = document.getElementById('toggle-word-bank')?.checked ?? false;

    const activeTitle = cwSetsLib ? cwSetsLib.getActiveTitle() : '';
    const baseTitle = customTitle || (activeTitle && activeTitle !== 'Untitled Crossword' ? activeTitle : '').trim() || 'Crossword Puzzle';
    const isGridOnly = printArea.classList.contains('print-grid-only');
    const headingEl = document.getElementById('print-heading');
    const subEl = document.getElementById('print-subheading');
    const badgeEl = document.getElementById('print-mode-badge');
    const page2TitleEl = printArea.querySelector('.cw-print-page2-title');
    const footerNoteEl = document.getElementById('print-footer-note');
    const footerNoteP1El = document.getElementById('print-footer-note-p1');

    const isLandscape = CwWorksheetPreview.orientation === 'landscape';
    printArea.classList.toggle('cw-landscape', isLandscape);
    printArea.style.setProperty('--cw-clue-scale', String((CwWorksheetPreview.clueFontScale || 100) / 100));
    printArea.classList.toggle('print-answer-key', Boolean(asKey));
    if (headingEl) headingEl.textContent = baseTitle;
    if (subEl) {
        const subText = asKey
            ? 'Teacher Reference Sheet showing the completed grid and word clues.'
            : customSubtitle;
        subEl.textContent = subText;
        subEl.classList.toggle('hidden', !subText);
    }
    if (badgeEl) {
        badgeEl.hidden = !asKey;
        badgeEl.classList.toggle('hidden', !asKey);
        badgeEl.style.display = asKey ? 'inline-block' : 'none';
    }
    if (page2TitleEl) page2TitleEl.textContent = asKey ? `${baseTitle} — Clues (Key)` : `${baseTitle} — Clues`;

    const acrossWords = (words || []).filter(w => w.dir === 'across').slice().sort((a, b) => a.num - b.num);
    const downWords = (words || []).filter(w => w.dir === 'down').slice().sort((a, b) => a.num - b.num);
    const bounds = getActiveGridBounds(grid);
    const isSeparate = printArea.classList.contains('print-separate-pages');

    const noteText = (bounds && words && words.length)
        ? `${bounds.activeCols}×${bounds.activeRows} Grid · ${words.length} Clue${words.length === 1 ? '' : 's'} · ${acrossWords.length} Across, ${downWords.length} Down`
        : 'Crossword Puzzle';
    if (footerNoteP1El) footerNoteP1El.textContent = isSeparate ? `${noteText} · Page 1 of 2` : noteText;
    if (footerNoteEl) footerNoteEl.textContent = isSeparate ? `${noteText} · Page 2 of 2` : noteText;

    printContainer.innerHTML = '';

    const pa = document.getElementById('print-clues-across');
    const pd = document.getElementById('print-clues-down');
    const acrossIcon = '<svg class="cw-clue-head-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>';
    const downIcon = '<svg class="cw-clue-head-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="m19 12-7 7-7-7"/></svg>';
    pa.innerHTML = `<div class="cw-clue-card-head cw-head-across"><span class="cw-clue-head-label">${acrossIcon}<span>Across</span></span><span class="cw-clue-count">${acrossWords.length}</span></div>`;
    pd.innerHTML = `<div class="cw-clue-card-head cw-head-down"><span class="cw-clue-head-label">${downIcon}<span>Down</span></span><span class="cw-clue-count">${downWords.length}</span></div>`;

    if (!words || !words.length || !bounds) return;

    const estimateColLines = (list) => list.reduce((sum, w) => {
        const extra = asKey ? (w.word.length + 6) : 5;
        const imgLines = w.img ? 3.5 : 0;
        return sum + imgLines + Math.max(1, Math.ceil(((w.clue || '').length + extra) / 42));
    }, 0);
    const maxColLines = Math.max(estimateColLines(acrossWords), estimateColLines(downWords), 2);
    const maxColItems = Math.max(acrossWords.length, downWords.length, 1);

    printArea.classList.remove('cw-clues-compact', 'cw-clues-dense');
    if (!isSeparate) {
        if (maxColLines > 20) printArea.classList.add('cw-clues-dense');
        else if (maxColLines > 13) printArea.classList.add('cw-clues-compact');
    } else if (maxColLines > 36) {
        printArea.classList.add('cw-clues-compact');
    }

    const svgPadMm = 1.8;
    let maxW;
    let maxH;
    let maxCellCap;

    if (isSeparate) {
        maxW = isLandscape ? 255 : 172;
        maxH = isLandscape ? (asKey ? 148 : 156) : (asKey ? 206 : 214);
        maxCellCap = isLandscape ? 16.0 : 15.0;
    } else if (isGridOnly) {
        maxW = isLandscape ? 265 : 184;
        maxH = isLandscape ? 156 : 218;
        maxCellCap = 17.5;
    } else if (isLandscape) {
        maxW = 142;
        maxH = asKey ? 148 : 156;
        maxCellCap = 13.5;
    } else {
        const estClueH = maxColLines > 20
            ? (11 + maxColLines * 3.4 + maxColItems * 0.8)
            : maxColLines > 13
                ? (12 + maxColLines * 3.8 + maxColItems * 1.0)
                : (14 + maxColLines * 4.5 + maxColItems * 1.4);
        const overhead = asKey ? 48 : 43;
        maxW = 170;
        maxH = Math.max(76, Math.min(168, 268 - overhead - estClueH));
        maxCellCap = 12.5;
    }

    const baseCellMm = Math.max(
        4.8,
        Math.min(maxCellCap, (maxW - svgPadMm) / bounds.activeCols, (maxH - svgPadMm) / bounds.activeRows)
    );
    const scaleFactor = (CwWorksheetPreview.gridCellScale || 100) / 100;
    const cellSizeMm = Math.max(
        4.4,
        Math.min(maxCellCap * 1.2, (maxW - svgPadMm) / bounds.activeCols, (maxH - svgPadMm) / bounds.activeRows, baseCellMm * scaleFactor)
    );

    const { svgEl } = buildPrintCrosswordSVG({
        grid,
        words,
        bounds,
        cellSizeMm,
        asKey: Boolean(asKey)
    });
    printContainer.appendChild(svgEl);

    const makeClueRow = (w) => {
        const div = document.createElement('div');
        div.className = 'print-clue';
        const ansTag = asKey ? `<span class="print-clue-ans">${escapeHTML(w.word)}</span>` : '';
        const imgTag = w.img ? `<img class="cw-print-clue-img" alt="Clue visual">` : '';
        const textTag = w.clue ? `<span class="print-clue-text">${escapeHTML(w.clue)}</span>` : '';
        const lenTag = showClueLengths ? `<span class="print-clue-len">(${w.word.length})</span>` : '';
        div.innerHTML = `<span class="print-clue-num">${w.num}.</span><span class="print-clue-body">${imgTag}${textTag}${lenTag}${ansTag}</span>`;
        if (w.img) {
            const imgEl = div.querySelector('.cw-print-clue-img');
            if (imgEl && window.KlassKitMediaInput) {
                window.KlassKitMediaInput.applyImgSrc(imgEl, w.img);
            } else if (imgEl) {
                imgEl.src = w.img;
            }
        }
        return div;
    };

    const acrossFrag = document.createDocumentFragment();
    acrossWords.forEach(w => acrossFrag.appendChild(makeClueRow(w)));
    pa.appendChild(acrossFrag);
    const downFrag = document.createDocumentFragment();
    downWords.forEach(w => downFrag.appendChild(makeClueRow(w)));
    pd.appendChild(downFrag);

    const wordBankEl = document.getElementById('print-word-bank');
    if (wordBankEl) {
        const shouldShowBank = showWordBank && !isGridOnly && !asKey && words.length > 0;
        wordBankEl.classList.toggle('hidden', !shouldShowBank);
        if (shouldShowBank) {
            const sortedWords = words.map(w => w.word).slice().sort((a, b) => a.localeCompare(b));
            wordBankEl.innerHTML = `<span class="cw-print-bank-label">Word Bank:</span>` +
                sortedWords.map(word => `<span class="cw-print-bank-chip">${escapeHTML(word)}</span>`).join('');
        } else {
            wordBankEl.innerHTML = '';
        }
    }

    renderCustomPrintClues({ baseTitle, acrossWords, downWords });
}

function renderCustomPrintClues({ baseTitle, acrossWords, downWords }) {
    const container = document.getElementById('print-custom-clues-container');
    if (!container) return;

    const allClues = [
        ...acrossWords.map(w => ({ ...w, dirLabel: 'ACROSS', dirClass: 'is-across' })),
        ...downWords.map(w => ({ ...w, dirLabel: 'DOWN', dirClass: 'is-down' }))
    ];

    container.className = `cw-custom-wrap cw-custom-${CustomPrintConfig.style} cw-size-${CustomPrintConfig.size}`;
    if (!allClues.length) {
        container.innerHTML = '';
        return;
    }

    const scissorSvg = '<svg class="cw-cut-scissor" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/></svg>';

    const buildItemContent = (w) => {
        const lenBadge = CustomPrintConfig.showLengths ? `<span class="cw-custom-len">(${w.word.length} letters)</span>` : '';
        const ansBadge = CustomPrintConfig.includeAnswers ? `<span class="cw-custom-ans">${escapeHTML(w.word)}</span>` : '';
        const imgHtml = w.img ? `<img class="cw-custom-img" data-cw-custom-img="${escapeHTML(w.word)}" alt="Clue visual">` : '';
        const textHtml = w.clue ? `<div class="cw-custom-text">${escapeHTML(w.clue)}</div>` : '';
        return `
            <div class="cw-custom-meta">
                <span class="cw-custom-badge ${w.dirClass}">${w.num} ${w.dirLabel}</span>
                ${lenBadge}
                ${ansBadge}
            </div>
            ${imgHtml}
            ${textHtml}
        `;
    };

    if (CustomPrintConfig.style === 'grass') {
        container.innerHTML = `
            <div class="cw-custom-banner">
                <div>
                    <h2 class="cw-custom-title">${escapeHTML(baseTitle)} — Cut-Out Clue Strips</h2>
                    <p class="cw-custom-sub">Cut along the dashed lines from the right edge toward the spine like paper grass, or snip strips loose!</p>
                </div>
                <span class="cw-custom-count">${allClues.length} Clues</span>
            </div>
            <div class="cw-grass-sheet">
                <div class="cw-grass-spine"><span>${escapeHTML(baseTitle)}</span></div>
                <div class="cw-grass-strips">
                    ${allClues.map(w => `
                        <div class="cw-grass-strip">
                            <div class="cw-grass-cut-line">${scissorSvg}</div>
                            <div class="cw-grass-strip-body">${buildItemContent(w)}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    } else if (CustomPrintConfig.style === 'cards') {
        container.innerHTML = `
            <div class="cw-custom-banner">
                <div>
                    <h2 class="cw-custom-title">${escapeHTML(baseTitle)} — Cut-Out Clue Cards</h2>
                    <p class="cw-custom-sub">Cut along the dashed borders to make individual clue cards for stations, sorting, or group hunts.</p>
                </div>
                <span class="cw-custom-count">${allClues.length} Cards</span>
            </div>
            <div class="cw-cards-grid">
                ${allClues.map(w => `
                    <div class="cw-cut-card">
                        <span class="cw-card-scissor">${scissorSvg}</span>
                        ${buildItemContent(w)}
                    </div>
                `).join('')}
            </div>
        `;
    } else {
        container.innerHTML = `
            <div class="cw-custom-banner">
                <div>
                    <h2 class="cw-custom-title">${escapeHTML(baseTitle)} — Large Print Clues</h2>
                    <p class="cw-custom-sub">Enlarged clues sheet for easy classroom reading.</p>
                </div>
                <span class="cw-custom-count">${allClues.length} Clues</span>
            </div>
            <div class="cw-large-cols">
                <div class="cw-large-group">
                    <div class="cw-clue-card-head cw-head-across"><span class="cw-clue-head-label">Across</span><span class="cw-clue-count">${acrossWords.length}</span></div>
                    ${acrossWords.map(w => `<div class="cw-large-row">${buildItemContent({ ...w, dirLabel: 'ACROSS', dirClass: 'is-across' })}</div>`).join('')}
                </div>
                <div class="cw-large-group">
                    <div class="cw-clue-card-head cw-head-down"><span class="cw-clue-head-label">Down</span><span class="cw-clue-count">${downWords.length}</span></div>
                    ${downWords.map(w => `<div class="cw-large-row">${buildItemContent({ ...w, dirLabel: 'DOWN', dirClass: 'is-down' })}</div>`).join('')}
                </div>
            </div>
        `;
    }
    if (window.KlassKitMediaInput) {
        container.querySelectorAll('img[data-cw-custom-img]').forEach((imgEl) => {
            const wordKey = imgEl.getAttribute('data-cw-custom-img');
            const match = allClues.find(c => c.word === wordKey && c.img);
            if (match) window.KlassKitMediaInput.applyImgSrc(imgEl, match.img);
        });
    }
    window.__kkWorksheetView?.fit?.();
}

// ==================== QUICK / CUSTOM DUAL-MODE & WORKSHEET DOCK ====================
const CW_QC_MODE_KEY = 'kk_cw_qc_mode';
const CW_QC_TAB_KEY = 'kk_cw_qc_tab';
let cwUiMode = 'quick';
let cwLiveBuildTimer = null;
const CwWorksheetPreview = {
    layout: 'combined', // 'combined' | 'separate' | 'grid-only'
    asKey: false,
    orientation: 'portrait', // 'portrait' | 'landscape'
    clueFontScale: 100,
    gridCellScale: 100
};

function applyWorksheetOrientation(orientation, rebuild = true) {
    const next = orientation === 'landscape' ? 'landscape' : 'portrait';
    CwWorksheetPreview.orientation = next;
    document.querySelectorAll('[data-cw-orient]').forEach((btn) => {
        const active = btn.getAttribute('data-cw-orient') === next;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const printArea = document.getElementById('print-area');
    if (printArea) printArea.classList.toggle('cw-landscape', next === 'landscape');
    let styleEl = document.getElementById('dynamicPrintStyles');
    if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'dynamicPrintStyles';
        document.head.appendChild(styleEl);
    }
    styleEl.textContent = `@media print { @page { size: A4 ${next}; margin: 0; } }`;
    if (rebuild) {
        preparePrintVersion(CwWorksheetPreview.asKey);
        window.__kkWorksheetView?.fit?.();
    }
}

window.setWorksheetOrientation = function (orientation) {
    applyWorksheetOrientation(orientation, true);
    saveGameState();
    Sound.click();
};

function syncSizeControlsUI() {
    const fontEl = document.getElementById('clue-font-scale');
    const fontVal = document.getElementById('clue-font-scale-val');
    const cellEl = document.getElementById('grid-cell-scale');
    const cellVal = document.getElementById('grid-cell-scale-val');
    if (fontEl) fontEl.value = String(CwWorksheetPreview.clueFontScale);
    if (fontVal) fontVal.textContent = `${CwWorksheetPreview.clueFontScale}%`;
    if (cellEl) cellEl.value = String(CwWorksheetPreview.gridCellScale);
    if (cellVal) cellVal.textContent = `${CwWorksheetPreview.gridCellScale}%`;
    const printArea = document.getElementById('print-area');
    if (printArea) printArea.style.setProperty('--cw-clue-scale', String(CwWorksheetPreview.clueFontScale / 100));
    document.querySelectorAll('[data-cw-qfont]').forEach((btn) => {
        const active = Number(btn.dataset.cwQfont) === Number(CwWorksheetPreview.clueFontScale);
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const qLen = document.getElementById('q-toggle-clue-lengths');
    const cLen = document.getElementById('toggle-clue-lengths');
    if (qLen && cLen) qLen.checked = cLen.checked;
    const qBank = document.getElementById('q-toggle-word-bank');
    const cBank = document.getElementById('toggle-word-bank');
    if (qBank && cBank) qBank.checked = cBank.checked;
}

window.setQuickClueSize = function (scale) {
    CwWorksheetPreview.clueFontScale = Number(scale) || 100;
    syncSizeControlsUI();
    scheduleSaveGameState();
    window.__kkWorksheetView?.fit?.();
    Sound.click();
};

window.setQuickPrintLayout = function (layout) {
    if (typeof window.setWorksheetPreviewLayout === 'function') {
        window.setWorksheetPreviewLayout(layout);
    }
    document.querySelectorAll('[data-cw-qlayout]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.cwQlayout === layout);
    });
};

window.syncQuickToggle = function (targetId, checked) {
    const target = document.getElementById(targetId);
    if (target) target.checked = Boolean(checked);
    saveGameState();
    preparePrintVersion(CwWorksheetPreview.asKey);
    Sound.click();
};

function setCwQuickCollapsed(collapsed) {
    const consoleEl = document.getElementById('game-console');
    if (!consoleEl) return;
    consoleEl.classList.toggle('kk-quick-collapsed', Boolean(collapsed));
    setTimeout(() => {
        window.__kkWorksheetView?.fit?.();
        if (words && words.length) autoFitGrid();
    }, 60);
}

function scheduleCwQuickLiveBuild() {
    clearTimeout(cwLiveBuildTimer);
    cwLiveBuildTimer = setTimeout(() => {
        if (cwUiMode !== 'quick') return;
        const validItems = parseWordsFromInput()
            .filter(item => item.word.length >= 2 && (item.clue.length > 0 || Boolean(item.img)));
        if (validItems.length >= 2) {
            buildPuzzleFromInput({ autoCloseMobile: false, celebrate: false });
        }
    }, 420);
}

function updateCwQuickCount() {
    const qInput = document.getElementById('ws-quick-input');
    const qBadge = document.getElementById('ws-quick-count');
    if (!qInput || !qBadge) return;
    const count = qInput.value.split('\n').map(l => l.trim()).filter(Boolean).length;
    qBadge.textContent = `${count} ${count === 1 ? 'word' : 'words'}`;
}

window.openQuickEditor = function () {
    window.setUiMode('quick', true);
    setCwQuickCollapsed(false);
    const qInput = document.getElementById('ws-quick-input');
    setTimeout(() => qInput?.focus(), 40);
    Sound.click();
};

window.setUiMode = function (mode, persist = true) {
    cwUiMode = mode === 'custom' ? 'custom' : 'quick';
    const consoleEl = document.getElementById('game-console');
    if (consoleEl) {
        consoleEl.classList.toggle('kk-qc-quick', cwUiMode === 'quick');
        consoleEl.classList.toggle('kk-qc-custom', cwUiMode === 'custom');
    }
    document.getElementById('btn-qc-quick')?.classList.toggle('active', cwUiMode === 'quick');
    document.getElementById('btn-qc-custom')?.classList.toggle('active', cwUiMode === 'custom');

    const qInput = document.getElementById('ws-quick-input');
    const wInput = document.getElementById('word-input');
    if (cwUiMode === 'custom') {
        if (persist && qInput && wInput && qInput.value.trim() && qInput.value !== wInput.value) {
            wInput.value = qInput.value;
            updateWordCountBadge();
            renderClueImagesPanel();
            saveGameState();
        }
        consoleEl?.classList.remove('kk-quick-collapsed');
    } else {
        if (qInput && wInput) {
            qInput.value = wInput.value;
            updateCwQuickCount();
        }
        if (cwQuickTab === 'table') renderCwQuickTable();
        setCwQuickCollapsed(false);
    }

    if (persist) {
        try { localStorage.setItem(CW_QC_MODE_KEY, cwUiMode); } catch (e) { /* ignore */ }
    }
    const dockCustom = document.getElementById('ws-dock-custom');
    if (dockCustom) {
        const isCustom = cwUiMode === 'custom';
        dockCustom.title = isCustom ? 'Switch to Quick mode' : 'Open Custom settings & control panel';
        dockCustom.innerHTML = isCustom
            ? '<i data-lucide="zap" class="w-3.5 h-3.5"></i><span>Quick</span>'
            : '<i data-lucide="sliders-horizontal" class="w-3.5 h-3.5"></i><span>Settings</span>';
        window.lucide?.createIcons?.({ root: dockCustom });
    }
    setTimeout(() => {
        if (words && words.length) autoFitGrid();
        window.__kkWorksheetView?.fit?.();
    }, 60);
};

window.openCustomSettings = function () {
    window.setUiMode('custom', true);
    document.getElementById('controls')?.classList.remove('hidden-panel-mobile', 'hidden-panel-desktop');
    setTimeout(() => {
        if (words && words.length) autoFitGrid();
        window.__kkWorksheetView?.fit?.();
    }, 80);
};

window.toggleDockQuickCustom = function () {
    if (cwUiMode === 'custom') window.setUiMode('quick', true);
    else window.openCustomSettings();
};

window.startNewQuickSet = async function () {
    if (cwSetsLib && typeof cwSetsLib.createNew === 'function') {
        await cwSetsLib.createNew();
    } else {
        const qInput = document.getElementById('ws-quick-input');
        const wInput = document.getElementById('word-input');
        if (qInput && qInput.value.trim()) {
            const ok = await cwConfirmModal('Start New Set?', 'This will clear your current words, clues, and puzzle. Continue?', 'New Set');
            if (!ok) return;
        }
        if (qInput) qInput.value = '';
        if (wInput) wInput.value = '';
        const titleEl = document.getElementById('custom-title');
        if (titleEl) titleEl.value = '';
        const subEl = document.getElementById('custom-subtitle');
        if (subEl) subEl.value = '';
        clueImages = {};
        if (typeof renderClueImagesPanel === 'function') renderClueImagesPanel();
        puzzle = null;
        grid = [];
        words = [];
        GRID_ROWS = 0;
        GRID_COLS = 0;
        currentFocus = { r: -1, c: -1 };
        currentDir = 'across';
        latestCellStates = [];
        updateWordCountBadge();
        updateCwQuickCount();
        if (cwQuickTab === 'table') renderCwQuickTable();
        render();
        broadcastFullState();
    }
    setCwQuickCollapsed(false);
    const qInput = document.getElementById('ws-quick-input');
    setTimeout(() => qInput?.focus(), 40);
    Sound.click();
};

window.openQuickSetsLibrary = function () {
    if (cwSetsLib && typeof cwSetsLib.openLibrary === 'function') {
        cwSetsLib.openLibrary();
    } else {
        document.querySelector('#sets-library-slot [data-kk-bar="library"], #sets-library-slot button')?.click();
    }
};

function cwConfirmModal(title, message, confirmText = 'Yes, Replace') {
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
    const wInput = document.getElementById('word-input');
    if (qInput && qInput.value.trim()) {
        const ok = await cwConfirmModal('Load Example?', 'Loading an example will replace your current words and clues. Continue?', 'Load Example');
        if (!ok) return;
    }
    const exampleText = 'LION : King of the jungle\nTIGER : Big striped cat\nZEBRA : Black and white horse\nMONKEY : Loves bananas\nBEAR : Big furry forest animal';
    const titleEl = document.getElementById('custom-title');
    if (titleEl) titleEl.value = 'Animals';
    const subEl = document.getElementById('custom-subtitle');
    if (subEl) subEl.value = '';
    if (qInput) qInput.value = exampleText;
    if (wInput) wInput.value = exampleText;
    updateCwQuickCount();
    updateWordCountBadge();
    renderClueImagesPanel();
    if (cwQuickTab === 'table') renderCwQuickTable();
    saveGameState();
    buildPuzzleFromInput({ autoCloseMobile: false, celebrate: false });
    Sound.click();
};

let cwQuickTab = 'text';
function parseCwQuickRows(raw) {
    const lines = String(raw || '').split('\n');
    const rows = [];
    lines.forEach((line) => {
        const t = line.trim();
        if (!t) return;
        const idx = t.indexOf(':');
        if (idx === -1) rows.push({ word: t, clue: '' });
        else rows.push({ word: t.slice(0, idx).trim(), clue: t.slice(idx + 1).trim() });
    });
    return rows;
}

function syncCwTableToText() {
    const rowsEl = document.getElementById('cw-quick-rows');
    const qInput = document.getElementById('ws-quick-input');
    const wInput = document.getElementById('word-input');
    if (!rowsEl || !qInput) return;
    const lines = [];
    rowsEl.querySelectorAll('.cw-qrow').forEach((row) => {
        const w = row.querySelector('[data-cw-col="word"]')?.value.trim() || '';
        const c = row.querySelector('[data-cw-col="clue"]')?.value.trim() || '';
        if (!w && !c) return;
        lines.push(c ? `${w} : ${c}` : w);
    });
    const text = lines.join('\n');
    qInput.value = text;
    if (wInput) wInput.value = text;
    updateCwQuickCount();
    updateWordCountBadge();
    renderClueImagesPanel();
    saveGameState();
    scheduleCwQuickLiveBuild();
}

function createCwQuickRow(item = { word: '', clue: '' }) {
    const row = document.createElement('div');
    row.className = 'cw-qrow kk-qp-row';
    row.innerHTML = `
        <input type="text" data-cw-col="word" class="kk-qp-cell font-mono uppercase" placeholder="WORD" value="${escapeHTML(item.word || '')}" style="flex:0.8">
        <input type="text" data-cw-col="clue" class="kk-qp-cell" placeholder="Clue description" value="${escapeHTML(item.clue || '')}" style="flex:1.4">
        <button type="button" class="kk-qp-del" title="Remove row"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>
    `;
    return row;
}

function renderCwQuickTable() {
    const rowsEl = document.getElementById('cw-quick-rows');
    const qInput = document.getElementById('ws-quick-input');
    if (!rowsEl || !qInput) return;
    const parsed = parseCwQuickRows(qInput.value);
    const list = parsed.length ? parsed : [{ word: '', clue: '' }, { word: '', clue: '' }];
    const frag = document.createDocumentFragment();
    list.forEach((item) => frag.appendChild(createCwQuickRow(item)));
    rowsEl.replaceChildren(frag);
    if (window.lucide) lucide.createIcons({ root: rowsEl });
}

window.setCwQuickTab = function (tab, persist = true) {
    cwQuickTab = tab === 'table' ? 'table' : 'text';
    document.getElementById('cw-qtab-text')?.classList.toggle('active', cwQuickTab === 'text');
    document.getElementById('cw-qtab-table')?.classList.toggle('active', cwQuickTab === 'table');
    document.getElementById('ws-quick-input')?.classList.toggle('hidden', cwQuickTab !== 'text');
    const wrap = document.getElementById('cw-quick-table-wrap');
    if (wrap) {
        wrap.classList.toggle('hidden', cwQuickTab !== 'table');
        wrap.classList.toggle('flex', cwQuickTab === 'table');
        wrap.classList.toggle('flex-col', cwQuickTab === 'table');
        wrap.classList.toggle('flex-1', cwQuickTab === 'table');
        wrap.classList.toggle('min-h-0', cwQuickTab === 'table');
    }
    if (cwQuickTab === 'table') renderCwQuickTable();
    if (persist) {
        try { localStorage.setItem(CW_QC_TAB_KEY, cwQuickTab); } catch (e) { /* ignore */ }
        Sound.click();
    }
};

window.addCwQuickRow = function () {
    const rowsEl = document.getElementById('cw-quick-rows');
    if (!rowsEl) return;
    const row = createCwQuickRow();
    rowsEl.appendChild(row);
    if (window.lucide) lucide.createIcons({ root: row });
    row.querySelector('input')?.focus();
};

let cwInlineEditMode = false;
window.toggleCwInlineEdit = function () {
    cwInlineEditMode = !cwInlineEditMode;
    const btn = document.getElementById('ws-inline-edit-btn');
    const consoleEl = document.getElementById('game-console');
    if (btn) {
        btn.classList.toggle('is-active', cwInlineEditMode);
        btn.setAttribute('aria-pressed', cwInlineEditMode ? 'true' : 'false');
    }
    consoleEl?.classList.toggle('kk-inline-editing', cwInlineEditMode);
    Sound.click();
};

window.setWorksheetPreviewLayout = function (layout) {
    CwWorksheetPreview.layout = ['separate', 'grid-only'].includes(layout) ? layout : 'combined';
    const printArea = document.getElementById('print-area');
    if (printArea) {
        printArea.classList.toggle('print-separate-pages', CwWorksheetPreview.layout === 'separate');
        printArea.classList.toggle('print-grid-only', CwWorksheetPreview.layout === 'grid-only');
    }
    document.getElementById('ws-dock-1page')?.classList.toggle('is-active', CwWorksheetPreview.layout === 'combined');
    document.getElementById('ws-dock-2page')?.classList.toggle('is-active', CwWorksheetPreview.layout === 'separate');
    document.getElementById('ws-dock-grid')?.classList.toggle('is-active', CwWorksheetPreview.layout === 'grid-only');
    document.querySelectorAll('[data-cw-qlayout]').forEach((btn) => {
        const active = btn.dataset.cwQlayout === CwWorksheetPreview.layout;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    preparePrintVersion(CwWorksheetPreview.asKey);
    window.__kkWorksheetView?.fit?.();
    Sound.click();
};

window.toggleWorksheetAnswerKey = function () {
    CwWorksheetPreview.asKey = !CwWorksheetPreview.asKey;
    printingAsKey = CwWorksheetPreview.asKey;
    const keyBtn = document.getElementById('ws-dock-key');
    if (keyBtn) {
        keyBtn.classList.toggle('is-active', CwWorksheetPreview.asKey);
        keyBtn.setAttribute('aria-pressed', CwWorksheetPreview.asKey ? 'true' : 'false');
    }
    preparePrintVersion(CwWorksheetPreview.asKey);
    window.__kkWorksheetView?.fit?.();
    Sound.click();
};

window.printCurrentWorksheet = function () {
    window.setPrintMode(CwWorksheetPreview.layout, CwWorksheetPreview.asKey);
};

function initCwQuickCustomAndDock() {
    const qInput = document.getElementById('ws-quick-input');
    const wInput = document.getElementById('word-input');
    qInput?.addEventListener('input', () => {
        if (wInput) {
            wInput.value = qInput.value;
            updateWordCountBadge();
            renderClueImagesPanel();
        }
        updateCwQuickCount();
        scheduleSaveGameState();
        scheduleCwQuickLiveBuild();
    });
    qInput?.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            document.getElementById('ws-quick-build-btn')?.click();
        }
    });
    wInput?.addEventListener('input', () => {
        if (qInput) {
            qInput.value = wInput.value;
            updateCwQuickCount();
            if (cwQuickTab === 'table') renderCwQuickTable();
        }
        scheduleSaveGameState();
    });

    const quickRowsEl = document.getElementById('cw-quick-rows');
    quickRowsEl?.addEventListener('input', (e) => {
        if (e.target.matches('input[data-cw-col]')) syncCwTableToText();
    });
    quickRowsEl?.addEventListener('click', (e) => {
        const delBtn = e.target.closest('.kk-qp-del');
        if (!delBtn) return;
        delBtn.closest('.cw-qrow')?.remove();
        syncCwTableToText();
    });

    document.getElementById('ws-quick-collapse-btn')?.addEventListener('click', () => setCwQuickCollapsed(true));

    document.getElementById('ws-quick-build-btn')?.addEventListener('click', () => {
        if (qInput && wInput) {
            wInput.value = qInput.value;
            updateWordCountBadge();
        }
        document.getElementById('generate-btn')?.click();
    });

    let savedTab = 'text';
    try {
        if (localStorage.getItem(CW_QC_TAB_KEY) === 'table') savedTab = 'table';
    } catch (e) { /* ignore */ }
    window.setCwQuickTab(savedTab, false);

    let savedMode = 'quick';
    try {
        const raw = localStorage.getItem(CW_QC_MODE_KEY);
        if (raw === 'custom' || raw === 'quick') savedMode = raw;
    } catch (e) { /* ignore */ }
    window.setUiMode(savedMode, false);

    // Inline Edit Mode: clicking a clue in Across/Down edits that word/clue directly and rebuilds
    ['clues-across', 'clues-down'].forEach((id) => {
        document.getElementById(id)?.addEventListener('click', async (e) => {
            if (!cwInlineEditMode) return;
            const itemEl = e.target.closest('[data-word], .clue-item');
            if (!itemEl) return;
            e.stopImmediatePropagation();
            e.preventDefault();
            const targetWord = itemEl.dataset.word || '';
            const wObj = words.find(w => w.word === targetWord);
            if (!wObj) return;
            const currentLine = wObj.clue ? `${wObj.word} : ${wObj.clue}` : wObj.word;
            const nextLine = typeof quickPrompt === 'function'
                ? await quickPrompt({ title: 'Edit Word & Clue', description: 'Format: WORD : Clue description', defaultValue: currentLine, placeholder: 'WORD : Clue' })
                : window.prompt('Edit WORD : Clue:', currentLine);
            if (!nextLine || nextLine.trim() === currentLine) return;
            const wInput = document.getElementById('word-input');
            if (wInput) {
                const lines = wInput.value.split('\n');
                const idx = lines.findIndex(l => l.trim().toUpperCase().startsWith(targetWord));
                if (idx !== -1) lines[idx] = nextLine.trim();
                else lines.push(nextLine.trim());
                wInput.value = lines.join('\n');
                updateWordCountBadge();
                document.getElementById('generate-btn')?.click();
            }
        }, true);
    });
}

// ==================== BROADCAST CHANNEL (Student View) ====================
const BROADCAST_CHANNEL = 'crossword-sync';
const IS_PLAYER_WINDOW = new URLSearchParams(location.search).has('player');
const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(BROADCAST_CHANNEL) : null;

let _bcThrottle = null, _bcLastTime = 0, _bcPuzzleId = null;

function broadcastState(options = {}) {
    if (!bc || IS_PLAYER_WINDOW) return;
    const now = performance.now();
    const minInterval = options.immediate ? 0 : 100;
    if (_bcThrottle) clearTimeout(_bcThrottle);
    const go = () => { _bcLastTime = performance.now(); _performBroadcast(); };
    if (now - _bcLastTime >= minInterval) go();
    else _bcThrottle = setTimeout(go, minInterval - (now - _bcLastTime));
}

function _performBroadcast() {
    // Snapshot all cell values + locked states
    const cellStates = [];
    document.querySelectorAll('.cw-cell.filled').forEach(cell => {
        const inp = cell.querySelector('input');
        if (!inp) return;
        cellStates.push({
            r: cell.dataset.r,
            c: cell.dataset.c,
            value: inp.value,
            locked: cell.classList.contains('locked'),
        });
    });

    // Only send the full puzzle object when it has changed — prevents the student
    // from calling render() (full DOM rebuild) on every keystroke.
    const currentPuzzleId = puzzle ? `${puzzle.rows}x${puzzle.cols}:${puzzle.words?.length}` : null;
    const puzzleChanged = currentPuzzleId !== _bcPuzzleId;
    if (puzzleChanged) _bcPuzzleId = currentPuzzleId;

    bc.postMessage({
        type: 'state-update',
        puzzle: puzzleChanged ? puzzle : undefined,
        GRID_ROWS,
        GRID_COLS,
        CELL_SIZE,
        cellStates,
    });
}

function broadcastFullState() { _bcPuzzleId = null; broadcastState({ immediate: true }); }

if (bc && IS_PLAYER_WINDOW) {
    bc.onmessage = ({ data }) => {
        if (data.type !== 'state-update') return;
        if (window._playerRetryInterval) { clearInterval(window._playerRetryInterval); window._playerRetryInterval = null; }
        window._playerLoadingEl?.remove(); window._playerLoadingEl = null;

        if (data.puzzle) {
            puzzle = data.puzzle;
            grid = puzzle.grid;
            words = puzzle.words;
            GRID_ROWS = data.GRID_ROWS || puzzle.rows || GRID_ROWS;
            GRID_COLS = data.GRID_COLS || puzzle.cols || GRID_COLS;
            CELL_SIZE = data.CELL_SIZE || CELL_SIZE;
            render();
        } else {
            puzzle = null;
            grid = [];
            words = [];
            GRID_ROWS = 0;
            GRID_COLS = 0;
            render();
        }
        // Apply cell values + locked state
        data.cellStates?.forEach(cs => {
            const cell = document.querySelector(`.cw-cell[data-r="${cs.r}"][data-c="${cs.c}"]`);
            if (!cell) return;
            const inp = cell.querySelector('input');
            if (inp) inp.value = cs.value;
            if (cs.locked) {
                cell.classList.add('locked');
            } else {
                cell.classList.remove('locked');
            }
        });

        // Mark clue items solved based on whether all their cells are locked,
        // since the student window never runs checkCurrentWordCompletion.
        if (words.length > 0) {
            words.forEach(w => {
                const allLocked = Array.from({ length: w.word.length }, (_, i) => {
                    const r = w.dir === 'across' ? w.row : w.row + i;
                    const c = w.dir === 'across' ? w.col + i : w.col;
                    return document.querySelector(`.cw-cell[data-r="${r}"][data-c="${c}"]`)?.classList.contains('locked');
                }).every(Boolean);
                const clueEl = document.getElementById(`clue-${w.num}-${w.dir}`);
                if (clueEl) clueEl.classList.toggle('solved', allLocked);
            });
        }

        const sd = document.getElementById('student-round-display');
        if (sd) {
            const total = words.length;
            const solved = document.querySelectorAll('.clue-item.solved').length;
            sd.textContent = puzzle ? `${solved} / ${total} words` : 'Waiting...';
        }
    };
}

function updateWordCountBadge() {
    const badge = document.getElementById('word-count-badge');
    if (!badge) return;
    const n = parseWordsFromInput().length;
    badge.textContent = `${n} word${n === 1 ? '' : 's'}`;
}

function tidyWordsInput() {
    const rawLines = els.input.value.split('\n');
    let changed = false;
    const out = rawLines.map((line) => {
        const trimmed = line.trim();
        if (!trimmed) return '';
        const sepIdx = trimmed.search(/[:=|]/);
        const wordRaw = sepIdx >= 0 ? trimmed.slice(0, sepIdx) : trimmed;
        const clueRaw = sepIdx >= 0 ? trimmed.slice(sepIdx + 1) : '';
        const word = wordRaw.trim().toUpperCase().replace(/[^A-Z]/g, '');
        const clue = clueRaw.trim().replace(/\s+/g, ' ');
        if (!word) return trimmed;
        const rebuilt = clue ? `${word} : ${clue}` : word;
        if (rebuilt !== trimmed) changed = true;
        return rebuilt;
    });

    if (!changed) {
        showBuildFeedback('Word list already tidy.', 'warn');
        Sound.click();
        return;
    }
    els.input.value = out.join('\n');
    renderClueImagesPanel();
    updateWordCountBadge();
    saveGameState();
    showBuildFeedback('Word list tidied.', 'success');
    Sound.click();
}

function dedupeWords() {
    const rawLines = els.input.value.split('\n');
    const seen = new Set();
    const kept = [];
    let removed = 0;

    rawLines.forEach(line => {
        const trimmed = line.trim();
        if (!trimmed) return;
        const colonIdx = trimmed.indexOf(':');
        const keySource = colonIdx !== -1 ? trimmed.slice(0, colonIdx) : trimmed;
        const key = keySource.trim().toUpperCase().replace(/[^A-Z]/g, '');
        if (!key) {
            kept.push(line);
            return;
        }
        if (seen.has(key)) {
            removed++;
            return;
        }
        seen.add(key);
        kept.push(trimmed);
    });

    if (removed > 0) {
        els.input.value = kept.join('\n');
        renderClueImagesPanel();
        updateWordCountBadge();
        saveGameState();
        showBuildFeedback(`Removed ${removed} duplicate word${removed === 1 ? '' : 's'}.`, 'success');
        Sound.click();
    } else {
        showBuildFeedback('No duplicate words found.', 'warn');
        Sound.click();
    }
}

function clearBoardLetters() {
    if (!puzzle || words.length === 0) {
        Sound.error();
        return;
    }
    document.querySelectorAll('.cw-cell').forEach(cell => {
        cell.classList.remove('locked', 'error', 'cell-focused', 'word-highlight');
        const inp = cell.querySelector('input');
        if (inp) inp.value = '';
    });
    document.querySelectorAll('.clue-item').forEach(el => el.classList.remove('solved', 'active'));
    currentFocus = { r: -1, c: -1 };
    Sound.back();
    broadcastFullState();
    saveGameState();
}

function parseWordsFromInput() {
    const rawLines = (els.input ? els.input.value : '').split('\n');
    const seen = new Set();
    const out = [];
    for (const l of rawLines) {
        const trimmed = l.trim();
        if (!trimmed) continue;
        const colonIdx = trimmed.indexOf(':');
        const wRaw = colonIdx >= 0 ? trimmed.slice(0, colonIdx) : trimmed;
        const cRaw = colonIdx >= 0 ? trimmed.slice(colonIdx + 1) : '';
        const word = wRaw.trim().toUpperCase().replace(/[^A-Z]/g, '');
        if (word.length < 2 || seen.has(word)) continue;
        seen.add(word);
        out.push({
            word,
            clue: cRaw.trim(),
            img: clueImages[word] || ''
        });
    }
    return out;
}

let cwImagePanelCtrl = null;

function syncClueImagesToActivePuzzle() {
    if (Array.isArray(words) && words.length > 0) {
        words.forEach((w) => {
            w.img = clueImages[w.word] || '';
        });
        if (puzzle && Array.isArray(puzzle.words)) {
            puzzle.words.forEach((w) => {
                w.img = clueImages[w.word] || '';
            });
        }
        const savedCells = getCellStates();
        render();
        restoreCellStates(savedCells);
        broadcastFullState();
    }
    saveGameState();
}

function renderClueImagesPanel() {
    if (cwImagePanelCtrl) {
        cwImagePanelCtrl.render();
    } else if (window.KlassKitMediaInput?.mountWordImagePanel) {
        bindClueImagesEvents();
        cwImagePanelCtrl?.render();
    }
}

function bindClueImagesEvents() {
    if (cwImagePanelCtrl || !window.KlassKitMediaInput?.mountWordImagePanel) return;
    cwImagePanelCtrl = window.KlassKitMediaInput.mountWordImagePanel({
        toggleBtn: document.getElementById('toggle-clue-images-btn'),
        panelEl: document.getElementById('clue-images-panel'),
        chevronEl: document.getElementById('clue-images-chevron'),
        listEl: document.getElementById('clue-images-list'),
        countEl: document.getElementById('clue-images-count'),
        prefix: 'cw',
        getWords: () => parseWordsFromInput().map(it => it.word),
        getImages: () => clueImages,
        setImage: (word, url) => {
            if (url) clueImages[word] = url;
            else delete clueImages[word];
        },
        toolId: 'crossword',
        getSetId: () => (cwSetsLib?.getActiveId ? cwSetsLib.getActiveId() : null),
        onChange: () => syncClueImagesToActivePuzzle(),
        onToast: (msg, type) => {
            if (typeof showCwToast === 'function') showCwToast(msg, type);
        }
    });
}

async function buildPuzzleFromInput({ autoCloseMobile = true, celebrate = true } = {}) {
    showBuildFeedback('');
    const inputData = parseWordsFromInput()
        .filter(item => item.word.length >= 2 && (item.clue.length > 0 || Boolean(item.img)))
        .sort((a, b) => b.word.length - a.word.length);

    if (inputData.length < 2) {
        showBuildFeedback('Add at least 2 valid "WORD : CLUE" lines (or words with clue images).', 'error');
        Sound.error();
        const btn = document.getElementById('generate-btn');
        if (btn) {
            btn.classList.add('bg-pink', 'animate-shake');
            setTimeout(() => btn.classList.remove('bg-pink', 'animate-shake'), 400);
        }
        return false;
    }

    if (await generateLayout(inputData)) {
        if (words.length < inputData.length) {
            showBuildFeedback(`Placed ${words.length} of ${inputData.length} words (others could not intersect).`, 'warn');
        } else {
            showBuildFeedback(`Puzzle built with all ${words.length} words!`, 'success');
            buildFeedbackTimer = setTimeout(() => showBuildFeedback(''), 3000);
        }
        if (autoCloseMobile && window.innerWidth < 768) toggleControlPanel(true);
        if (celebrate && typeof confetti === 'function') {
            confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 }, colors: ['#1ea7fd', '#ff4785'] });
        }
        broadcastFullState();
        return true;
    } else {
        showBuildFeedback('Could not generate a puzzle from these words.', 'error');
        Sound.error();
        const btn = document.getElementById('generate-btn');
        if (btn) {
            btn.classList.add('bg-pink', 'animate-shake');
            setTimeout(() => btn.classList.remove('bg-pink', 'animate-shake'), 400);
        }
        return false;
    }
}

function showCwToast(message, type = 'info') {
    let container = document.getElementById('cw-toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'cw-toast-container';
        container.className = 'no-print fixed bottom-6 left-1/2 -translate-x-1/2 z-[400] flex flex-col gap-2 pointer-events-none';
        document.body.appendChild(container);
    }
    const bgMap = {
        success: 'bg-green text-on-green',
        warning: 'bg-orange text-on-orange',
        info: 'bg-blue text-on-blue',
    };
    const toast = document.createElement('div');
    toast.className = `px-4 py-2.5 rounded-2xl border-2 border-ink shadow-hard font-heading text-xs uppercase tracking-wide flex items-center gap-2 ${bgMap[type] || bgMap.info}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(8px)';
        setTimeout(() => toast.remove(), 220);
    }, 2200);
}

function parseCrosswordImport(rawText) {
    const validLevels = new Set(['A1', 'A2', 'B1', 'B1+', 'B2', 'B2+', 'C1', 'C2']);
    const blocks = window.KlassKitBulkImport.splitImportBlocks(rawText);
    const items = [];
    const warnings = [];
    const badges = [];

    blocks.forEach((block, blockIdx) => {
        const setNum = blockIdx + 1;
        let level = '';
        const entries = [];
        const seen = new Set();

        for (const rawLine of block.lines) {
            const trimmed = rawLine.trim();
            if (!trimmed) continue;

            if (trimmed.startsWith('@') && !/\s/.test(trimmed.slice(1).trim())) {
                const lvl = trimmed.slice(1).trim().toUpperCase();
                if (validLevels.has(lvl)) {
                    level = lvl;
                } else {
                    warnings.push(`Set ${setNum}: Unknown level "${trimmed}" — ignored.`);
                }
                continue;
            }

            // Tolerate optional list bullet (- , * , 1. ) only before a WORD : Clue pair
            const cleanedLine = trimmed.replace(/^(?:[-*•]|\d+[.)])\s+(?=[^:=|]+[:=|])/, '');
            const pairMatch = cleanedLine.match(/^([^:=|]+?)\s*[:=|]\s*(.*)$/);
            if (!pairMatch) {
                warnings.push(`Set ${setNum}: Line "${trimmed.slice(0, 32)}" missing ": Clue" separator — skipped.`);
                continue;
            }

            const rawWord = pairMatch[1].trim();
            const word = rawWord.toUpperCase().replace(/[^A-Z]/g, '');
            const clue = pairMatch[2].trim();

            if (word.length < 2) {
                warnings.push(`Set ${setNum}: "${rawWord}" skipped (words need at least 2 A–Z letters).`);
                continue;
            }
            if (!clue) {
                warnings.push(`Set ${setNum}: "${word}" skipped (missing clue).`);
                continue;
            }
            if (seen.has(word)) {
                warnings.push(`Set ${setNum}: Duplicate word "${word}" skipped.`);
                continue;
            }
            if (word.length > 22) {
                warnings.push(`Set ${setNum}: "${word}" is ${word.length} letters long and may not fit cleanly.`);
            }

            seen.add(word);
            entries.push({ word, clue });
        }

        if (entries.length < 2) {
            if (entries.length > 0 || block.hasExplicitTitle) {
                warnings.push(`Set ${setNum}${block.title ? ` ("${block.title}")` : ''}: Needs at least 2 valid WORD : Clue pairs (found ${entries.length}).`);
            }
            return;
        }

        const cleanTitle = block.title || `Imported Crossword ${items.length + 1}`;
        const formatted = entries.map(e => `${e.word} : ${e.clue}`).join('\n');
        items.push({ title: cleanTitle, level, entries, content: formatted });
        badges.push({
            tag: level || 'CROSSWORD',
            label: cleanTitle,
            meta: `${entries.length} words`,
            tone: window.KlassKitBulkImport.LEVEL_TONES[level] || 'green',
            title: `${cleanTitle}: ${entries.map(e => e.word).join(', ')}`,
        });
    });

    return { items, warnings, badges };
}

function initCrosswordImportAndPresets() {
    if (IS_PLAYER_WINDOW || !window.KlassKitBulkImport) return;

    const CW_TEMPLATE = `// ============================================================
//  KLASSKIT CROSSWORD TEMPLATE
//  Lines starting with // or single # are ignored comments.
// ============================================================
//
// Format per word set (separate multiple sets with ## Title or ---):
// ## Set Title
// @A1   (optional CEFR badge: A1, A2, B1, B1+, B2, C1, C2)
// WORD : Short, clear clue for students
// (Also accepts = or | instead of : , letters A-Z only, min 2 letters)

## Classroom Objects
@A1
TEACHER : The person who helps students learn
PENCIL : Wooden tool used for writing
ERASER : Removes pencil marks from paper
NOTEBOOK : Book with lined pages for writing notes
RULER : Tool used to measure or draw straight lines
BACKPACK : Bag carried on your shoulders to school

---

## Weather & Sky
@A2
RAINBOW : Colorful arc in the sky after rain
CLOUD : White or gray mass floating high in the sky
BREEZE : A gentle, pleasant wind
THUNDER : Loud rumbling sound during a storm
SUNSHINE : Warm bright light coming from the sun`;

    const importModal = window.KlassKitBulkImport.create({
        id: 'cw-import-overlay',
        title: 'Paste Word Sets',
        subtitle: 'Copy AI template or paste WORD : Clue lists',
        accentColor: 'blue',
        unitLabel: 'word set',
        unitLabelPlural: 'word sets',
        guideItems: [
            { label: 'Set Title', syntax: '## My Word Set', color: 'orange', desc: 'Optional name; starts a new word set (or divide with ---).' },
            { label: 'Word & Clue', syntax: 'WORD : Clue', color: 'blue', desc: 'One pair per line (also accepts = or |).' },
            { label: 'Level Tag', syntax: '@A1 … @B2', color: 'green', desc: 'Optional CEFR badge shown in the preview bar.' },
        ],
        tips: [
            '<strong>Tips:</strong> Use at least <b>2 words</b> per set; letters A–Z only.',
            '<strong>Comments:</strong> Lines starting with <code>//</code> or single <code>#</code> are ignored.',
        ],
        placeholder: `## Animals\n@A1\nELEPHANT : Large gray animal with a trunk\nGIRAFFE : Tall animal with a very long neck\nMONKEY : Playful animal that climbs trees`,
        template: CW_TEMPLATE,
        sample: `## Kitchen & Cooking\n@A2\nTOMATO : Red juicy fruit used in pasta sauce\nCHEESE : Dairy food melted on pizza\nSPOON : Round utensil used for eating soup\nOVEN : Appliance used for baking bread\nRECIPE : Step-by-step instructions for cooking a meal\nGARLIC : Flavorful bulb used to season dishes`,
        options: [
            { id: 'saveToSets', label: 'Save imported list(s) to Saved Word Sets', defaultChecked: true },
        ],
        parse: parseCrosswordImport,
        onCopyTemplate: () => {
            Sound.click();
            showCwToast('Template copied — paste into any AI or editor!', 'success');
        },
        onImport: async (result, opts) => {
            const items = result.items || [];
            if (!items.length) return false;

            const first = items[0];
            if ((opts.saveToSets || items.length > 1) && cwSetsLib) {
                for (let i = items.length - 1; i >= 1; i--) {
                    const extra = items[i];
                    const label = extra.level ? `[${extra.level}] ${extra.title}` : extra.title;
                    await cwSetsLib.saveSetWithTitle(label, {
                        saveAsCopy: true,
                        data: { word_input: extra.content, content: extra.content },
                        activate: false,
                        silent: true
                    });
                }
                const firstLabel = first.level ? `[${first.level}] ${first.title}` : first.title;
                await cwSetsLib.saveSetWithTitle(firstLabel, {
                    saveAsCopy: true,
                    data: { word_input: first.content, content: first.content },
                    activate: true,
                    silent: true
                });
            } else {
                cwSetsLib?.detachActiveSet();
            }

            els.input.value = first.content;
            const titleEl = document.getElementById('custom-title');
            if (titleEl) titleEl.value = first.title || '';
            const subEl = document.getElementById('custom-subtitle');
            if (subEl) subEl.value = '';
            const qInput = document.getElementById('ws-quick-input');
            if (qInput) {
                qInput.value = first.content;
                updateCwQuickCount();
                if (cwQuickTab === 'table') renderCwQuickTable();
            }
            clueImages = {};
            renderClueImagesPanel();
            updateWordCountBadge();
            await saveGameState();
            await buildPuzzleFromInput({ autoCloseMobile: false, celebrate: true });

            if (items.length === 1) {
                showCwToast(`Imported "${first.title}" (${first.entries.length} words)`, 'success');
            } else {
                showCwToast(`Imported ${items.length} sets & built "${first.title}"!`, 'success');
            }
            return true;
        },
    });

    document.getElementById('open-import-btn')?.addEventListener('click', () => {
        Sound.click();
        importModal.open();
    });

    window.KlassKitBulkImport.mountPresets({
        container: '#crossword-presets-slot',
        url: 'presets.json',
        collapsible: false,
        maxHeightClass: 'max-h-52',
        getMeta: (p) => ({ icon: 'hash', label: `${(p.items || []).length}w` }),
        onSelect: async (preset) => {
            const lines = (preset.items || []).map(it => `${it.word} : ${it.clue}`).join('\n');
            if (!lines) return;
            cwSetsLib?.detachActiveSet();
            els.input.value = lines;
            const titleEl = document.getElementById('custom-title');
            if (titleEl) titleEl.value = preset.title || '';
            const subEl = document.getElementById('custom-subtitle');
            if (subEl) subEl.value = '';
            const qInput = document.getElementById('ws-quick-input');
            if (qInput) {
                qInput.value = lines;
                updateCwQuickCount();
                if (cwQuickTab === 'table') renderCwQuickTable();
            }
            clueImages = {};
            renderClueImagesPanel();
            updateWordCountBadge();
            await saveGameState();
            Sound.click();
            await buildPuzzleFromInput({ autoCloseMobile: false, celebrate: false });
            showCwToast(`Loaded "${preset.title}" (${preset.level})`, 'success');
        },
    });
}

// --- INIT & EVENTS ---
document.querySelectorAll('[data-cw-tab]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
        const target = tabBtn.dataset.cwTab;
        document.querySelectorAll('[data-cw-tab]').forEach((btn) => {
            const on = btn.dataset.cwTab === target;
            btn.classList.toggle('active', on);
            btn.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        document.getElementById('cw-panel-words')?.classList.toggle('hidden', target !== 'words');
        document.getElementById('cw-panel-sheet')?.classList.toggle('hidden', target !== 'sheet');
        Sound.click();
    });
});
['custom-title', 'custom-subtitle'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', () => {
        scheduleSaveGameState();
        preparePrintVersion(CwWorksheetPreview.asKey);
    });
});
['toggle-clue-lengths', 'toggle-word-bank'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', () => {
        syncSizeControlsUI();
        saveGameState();
        preparePrintVersion(CwWorksheetPreview.asKey);
        Sound.click();
    });
});
document.getElementById('clue-font-scale')?.addEventListener('input', (e) => {
    CwWorksheetPreview.clueFontScale = Number(e.target.value) || 100;
    syncSizeControlsUI();
    scheduleSaveGameState();
    window.__kkWorksheetView?.fit?.();
});
document.getElementById('grid-cell-scale')?.addEventListener('input', (e) => {
    CwWorksheetPreview.gridCellScale = Number(e.target.value) || 100;
    syncSizeControlsUI();
    preparePrintVersion(CwWorksheetPreview.asKey);
    scheduleSaveGameState();
    window.__kkWorksheetView?.fit?.();
});
document.getElementById('reset-sizes-btn')?.addEventListener('click', () => {
    CwWorksheetPreview.clueFontScale = 100;
    CwWorksheetPreview.gridCellScale = 100;
    syncSizeControlsUI();
    preparePrintVersion(CwWorksheetPreview.asKey);
    saveGameState();
    window.__kkWorksheetView?.fit?.();
    Sound.click();
});

// Delegated event handlers on the crossword grid (zero per-cell listeners)
els.grid?.addEventListener('mousedown', (e) => {
    const inp = e.target.closest('input[data-r][data-c]');
    if (!inp) return;
    handleCellClick(e, Number(inp.dataset.r), Number(inp.dataset.c));
});
els.grid?.addEventListener('keydown', (e) => {
    const inp = e.target.closest('input[data-r][data-c]');
    if (!inp) return;
    handleKeyDown(e, Number(inp.dataset.r), Number(inp.dataset.c));
});
els.grid?.addEventListener('focusin', (e) => {
    const inp = e.target.closest('input[data-r][data-c]');
    if (!inp) return;
    updateHighlights(Number(inp.dataset.r), Number(inp.dataset.c));
});
els.grid?.addEventListener('focusout', (e) => {
    if (e.relatedTarget && els.grid.contains(e.relatedTarget)) return;
    clearActiveHighlights();
});
document.getElementById('tidy-btn')?.addEventListener('click', tidyWordsInput);
document.getElementById('dedupe-btn')?.addEventListener('click', dedupeWords);

document.getElementById('generate-btn').onclick = async () => { await buildPuzzleFromInput(); };

document.getElementById('solution-btn').onclick = () => {
    if (!puzzle || words.length === 0) {
        Sound.error();
        return;
    }
    document.querySelectorAll('.cw-cell input').forEach(inp => {
        const r = inp.dataset.r; const c = inp.dataset.c;
        inp.value = grid[r][c]; inp.parentElement.classList.add('locked');
    });
    document.querySelectorAll('.clue-item').forEach(el => el.classList.add('solved'));
    Sound.success();
    broadcastFullState();
    saveGameState();
};

document.getElementById('clear-grid-btn')?.addEventListener('click', clearBoardLetters);

document.getElementById('zoom-in').onclick = () => { CELL_SIZE = Math.min(CELL_SIZE + 5, 80); updateGridSize(); };
document.getElementById('zoom-out').onclick = () => { CELL_SIZE = Math.max(CELL_SIZE - 5, 25); updateGridSize(); };

window.addEventListener('resize', autoFitGrid);

els.input.addEventListener('input', () => {
    renderClueImagesPanel();
    updateWordCountBadge();
    scheduleSaveGameState();
});
els.input.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        buildPuzzleFromInput();
    }
});
bindClueImagesEvents();

window.onload = async () => {
    initTheme();
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) themeBtn.onclick = toggleTheme;
    const soundBtn = document.getElementById('sound-toggle');
    if (soundBtn) soundBtn.onclick = () => Sound.toggleMute();
    updateSoundToggleUI();

    if (IS_PLAYER_WINDOW) {
        document.documentElement.classList.add('player-mode');
        document.title = 'Broadcast | Crossword';
        document.getElementById('ws-qc-pill')?.style.setProperty('display', 'none');
        document.getElementById('ws-quick-panel')?.style.setProperty('display', 'none');
        document.getElementById('controls')?.style.setProperty('display', 'none');
        document.getElementById('btn-open-player')?.style.setProperty('display', 'none');
        document.getElementById('solution-btn')?.style.setProperty('display', 'none');
        document.getElementById('clear-grid-btn')?.style.setProperty('display', 'none');
        document.getElementById('sound-toggle')?.style.setProperty('display', 'none');
        document.getElementById('generate-btn')?.style.setProperty('display', 'none');
        document.getElementById('player-toolbar')?.classList.remove('hidden');
        lucide.createIcons();
        const loadingEl = document.createElement('div');
        loadingEl.className = 'fixed top-4 right-4 z-[9999] flex items-center gap-2 px-4 py-2.5 bg-card/95 border-2 border-line rounded-full shadow-hard-sm backdrop-blur-sm';
        loadingEl.innerHTML = `<svg class="w-4 h-4 animate-spin text-blue" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M12 2a10 10 0 1 0 10 10"/></svg><span class="font-bold text-xs text-ink-muted uppercase tracking-widest">Connecting...</span>`;
        document.body.appendChild(loadingEl);
        window._playerLoadingEl = loadingEl;
        const ping = () => bc?.postMessage({ type: 'player-ready' });
        ping(); window._playerRetryInterval = setInterval(ping, 2000);
        return;
    }

    initCrosswordImportAndPresets();
    cwSetsLib = initCrosswordSetsLibrary();
    const boot = cwSetsLib ? cwSetsLib.initLocal() : null;
    if (boot && boot.workspace) {
        await applyCrosswordWorkspaceData(boot.workspace, { source: 'local' });
    }
    cwSetsLib?.renderBar();
    applyWorksheetOrientation(CwWorksheetPreview.orientation, false);
    syncSizeControlsUI();
    renderClueImagesPanel();
    updateWordCountBadge();
    initCwQuickCustomAndDock();
    if (window.innerWidth < 768) toggleControlPanel(true);

    if (bc) {
        bc.onmessage = (evt) => { if (evt.data?.type === 'player-ready') broadcastFullState(); };
    }
    document.getElementById('btn-open-player')?.addEventListener('click', () => {
        if (window.KlassKitStudentView) {
            window.KlassKitStudentView.broadcast({
                appId: 'crossword',
                appTitle: 'Crossword',
                url: location.href
            });
            return;
        }
        window.open(location.pathname + '?player=1', 'crossword-student', 'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no');
    });

    if (cwSetsLib) {
        await cwSetsLib.runLegacyImport();
        await cwSetsLib.syncFromCloud();
    }
};
