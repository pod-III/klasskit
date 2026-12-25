/* ============================================
   HANGMAN — KLASSKIT CLASSROOM GAME
   ============================================ */

// --- CONSTANTS & KEYS ---
const THEME_KEY = 'theme_hangman';
const MODE_KEY = 'kk_hangman_mode';
const BROADCAST_CHANNEL = 'hangman-sync';
const IS_PLAYER_WINDOW = new URLSearchParams(location.search).has('player');

const STARTER_TOPICS = {
    animals: [
        'ELEPHANT | Largest land mammal with a trunk',
        'CHAMELEON | Lizard that changes color',
        'PENGUIN | Flightless bird that loves cold water',
        'OCTOPUS | Sea creature with eight arms',
        'GIRAFFE | Tallest animal with a long neck'
    ].join('\n'),
    science: [
        'PHOTOSYNTHESIS | How plants make food from sunlight',
        'GRAVITY | Force that keeps us on the ground',
        'ECOSYSTEM | Community of living things and their habitat',
        'EVAPORATION | Liquid turning into gas',
        'MOLECULE | Two or more atoms bonded together'
    ].join('\n'),
    food: [
        'PINEAPPLE | Tropical fruit with spiky skin',
        'CROISSANT | Flaky crescent-shaped French pastry',
        'AVOCADO | Creamy green fruit used in guacamole',
        'SPAGHETTI | Long thin Italian pasta',
        'CINNAMON | Sweet warm spice from tree bark'
    ].join('\n'),
    actions: [
        'CELEBRATE | To mark a happy event with joy',
        'WHISPER | To speak very softly',
        'EXPLORE | To travel through an unfamiliar place',
        'IMAGINE | To form a picture in your mind',
        'DISCOVER | To find something for the first time'
    ].join('\n')
};

// --- THEME ---
function syncThemeIcon() {
    const btn = document.getElementById('themeBtn');
    if (!btn) return;
    const isDark = document.documentElement.classList.contains('dark');
    btn.innerHTML = isDark
        ? '<i data-lucide="sun" class="w-4 h-4"></i>'
        : '<i data-lucide="moon" class="w-4 h-4"></i>';
    if (window.lucide) lucide.createIcons();
}

function toggleTheme() {
    const isDark = !document.documentElement.classList.contains('dark');
    document.documentElement.classList.toggle('dark', isDark);
    try { localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light'); } catch (_) {}
    if (window.KlassKitTheme && typeof window.KlassKitTheme.applyMode === 'function') {
        window.KlassKitTheme.applyMode(isDark);
    }
    syncThemeIcon();
    AudioEngine.click();
}

function toggleFullscreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
        document.exitFullscreen?.().catch(() => {});
    }
}

document.addEventListener('fullscreenchange', () => {
    const btn = document.getElementById('fullscreenBtn');
    if (!btn) return;
    btn.innerHTML = document.fullscreenElement
        ? '<i data-lucide="minimize-2" class="w-4 h-4"></i>'
        : '<i data-lucide="maximize-2" class="w-4 h-4"></i>';
    if (window.lucide) lucide.createIcons();
});

// --- AUDIO ENGINE ---
const AudioEngine = {
    ctx: null,
    enabled: true,
    _ensureCtx() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC) this.ctx = new AC();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        return this.ctx;
    },
    playTone(freq, type, duration, vol = 0.08) {
        if (!this.enabled) return;
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(vol, ctx.currentTime);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
        osc.stop(ctx.currentTime + duration);
    },
    click() { this.playTone(620, 'sine', 0.05, 0.05); },
    correct() {
        this.playTone(600, 'sine', 0.1, 0.08);
        setTimeout(() => this.playTone(900, 'sine', 0.18, 0.08), 90);
    },
    wrong() {
        this.playTone(210, 'sawtooth', 0.16, 0.07);
        setTimeout(() => this.playTone(155, 'sawtooth', 0.2, 0.07), 95);
    },
    win() {
        [440, 554, 659, 880].forEach((f, i) => setTimeout(() => this.playTone(f, 'triangle', 0.28, 0.09), i * 95));
    },
    lose() {
        [380, 290, 210, 140].forEach((f, i) => setTimeout(() => this.playTone(f, 'sawtooth', 0.32, 0.07), i * 130));
    }
};

function toggleSound() {
    AudioEngine.enabled = !AudioEngine.enabled;
    const btn = document.getElementById('soundBtn');
    if (btn) {
        btn.innerHTML = AudioEngine.enabled
            ? '<i data-lucide="volume-2" class="w-4 h-4 text-green-ink"></i>'
            : '<i data-lucide="volume-x" class="w-4 h-4 text-pink-ink"></i>';
        if (window.lucide) lucide.createIcons();
    }
}

// --- IndexedDB LEGACY READER (Non-destructive migration) ---
const DB_NAME = 'HangmanDB';
const DB_VERSION = 1;
const STATE_STORE = 'game_state';
const SETS_STORE = 'word_sets';
let setsLib = null;
let bulkImportModal = null;
let isHydrating = false;

async function initDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(STATE_STORE)) db.createObjectStore(STATE_STORE);
            if (!db.objectStoreNames.contains(SETS_STORE)) db.createObjectStore(SETS_STORE, { keyPath: 'id', autoIncrement: true });
        };
        request.onsuccess = (e) => resolve(e.target.result);
        request.onerror = (e) => reject(e.target.error);
    });
}
async function dbGet(key) {
    try {
        const db = await initDB();
        return new Promise((res, rej) => {
            const r = db.transaction(STATE_STORE, 'readonly').objectStore(STATE_STORE).get(key);
            r.onsuccess = () => res(r.result);
            r.onerror = () => rej(r.error);
        });
    } catch (_) { return null; }
}
async function getAllWordSets() {
    try {
        const db = await initDB();
        return new Promise((res) => {
            const r = db.transaction(SETS_STORE, 'readonly').objectStore(SETS_STORE).getAll();
            r.onsuccess = () => res(r.result || []);
            r.onerror = () => res([]);
        });
    } catch (_) { return []; }
}

// --- GAME STATE ---
let setupMode = 'quick';
let wordOrder = 'seq';
let turnTimerSec = 0;
let showGallows = false;

let wordEntries = []; // [{ word: string, hint: string }]
let currentWordIndex = 0;
let wordToGuess = '';
let currentHint = '';
let hintVisible = false;
let guessedLetters = new Set();
let guessHistory = [];
let players = [];
let currentPlayerIndex = 0;
let gameActive = false;
let roundOutcome = null; // null | 'win' | 'lose' | 'complete'
let turnMode = 'auto';

let timerRemaining = 0;
let timerPaused = false;
let timerIntervalId = null;

// --- BROADCAST CHANNEL (Student View) ---
const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(BROADCAST_CHANNEL) : null;
let _bcThrottle = null;
let _bcLastTime = 0;

function broadcastState(options = {}) {
    if (!bc || IS_PLAYER_WINDOW) return;
    const now = performance.now();
    const minInterval = options.immediate ? 0 : 80;
    if (_bcThrottle) clearTimeout(_bcThrottle);
    const go = () => { _bcLastTime = performance.now(); _performBroadcast(); };
    if (now - _bcLastTime >= minInterval) go();
    else _bcThrottle = setTimeout(go, minInterval - (now - _bcLastTime));
}

function _performBroadcast() {
    bc.postMessage({
        type: 'state-update',
        wordToGuess,
        currentHint: hintVisible ? currentHint : '',
        hintVisible,
        guessedLetters: [...guessedLetters],
        players: players.map(p => ({
            name: p.name,
            health: p.health,
            maxHealth: p.maxHealth,
            score: p.score,
            eliminated: p.eliminated
        })),
        currentPlayerIndex,
        gameActive,
        roundOutcome,
        turnMode,
        showGallows,
        timerEnabled: turnTimerSec > 0,
        timerRemaining,
        currentWordIndex,
        totalWords: wordEntries.length,
        messageText: document.getElementById('message-box')?.textContent || '',
        messageClass: document.getElementById('message-box')?.dataset?.tone || ''
    });
}

function broadcastFullState() { broadcastState({ immediate: true }); }

if (bc && IS_PLAYER_WINDOW) {
    bc.onmessage = ({ data }) => {
        if (data.type !== 'state-update') return;
        if (window._playerRetryInterval) {
            clearInterval(window._playerRetryInterval);
            window._playerRetryInterval = null;
        }
        window._playerLoadingEl?.remove();
        window._playerLoadingEl = null;

        wordToGuess = data.wordToGuess || '';
        currentHint = data.currentHint || '';
        hintVisible = !!data.hintVisible;
        guessedLetters = new Set(data.guessedLetters || []);
        players = (data.players || []).map(p => ({ ...p }));
        currentPlayerIndex = data.currentPlayerIndex || 0;
        gameActive = !!data.gameActive;
        roundOutcome = data.roundOutcome || null;
        turnMode = data.turnMode || 'auto';
        showGallows = data.showGallows !== false;
        timerRemaining = data.timerRemaining || 0;

        document.getElementById('teacher-console')?.classList.add('hidden');
        const gs = document.getElementById('game-section');
        gs?.classList.remove('hidden');
        gs?.classList.add('flex');

        updateRoundBadge(data.currentWordIndex || 0, data.totalWords || 0);

        const timerPill = document.getElementById('timer-pill');
        if (timerPill) {
            if (data.timerEnabled && gameActive) {
                timerPill.classList.remove('hidden');
                timerPill.classList.add('flex');
                const td = document.getElementById('timer-display');
                if (td) td.textContent = `${timerRemaining}s`;
            } else {
                timerPill.classList.add('hidden');
                timerPill.classList.remove('flex');
            }
        }

        if (players.length > 0 && (wordToGuess || roundOutcome === 'complete')) {
            renderUI();
            renderKeyboard();
            if (data.messageText) {
                setMessage(data.messageText, data.messageClass || 'text-ink');
            }
        } else {
            setMessage('Waiting for teacher to start...', 'text-ink-muted');
        }

        const sd = document.getElementById('student-round-display');
        if (sd) {
            if (roundOutcome === 'complete') sd.textContent = 'COMPLETE';
            else if (data.totalWords > 0) sd.textContent = `ROUND ${(data.currentWordIndex || 0) + 1} / ${data.totalWords}`;
            else sd.textContent = 'READY';
        }
    };
}

// --- SETUP & PARSING ---
function parseWordEntries(raw) {
    const entries = [];
    const lines = String(raw || '').split(/\r?\n/);
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        if (trimmed.includes('|')) {
            const [wPart, ...hParts] = trimmed.split('|');
            const word = wPart.trim().toUpperCase();
            const hint = hParts.join('|').trim();
            if (word) entries.push({ word, hint });
        } else {
            const parts = trimmed.split(',');
            for (const part of parts) {
                const word = part.trim().toUpperCase();
                if (word) entries.push({ word, hint: '' });
            }
        }
    }
    return entries;
}

function updateWordCountBadge() {
    const el = document.getElementById('word-count-badge');
    const input = document.getElementById('word-list-input');
    if (!el || !input) return;
    const count = parseWordEntries(input.value).length;
    el.textContent = `${count} ${count === 1 ? 'word' : 'words'}`;
}

function setSetupMode(mode, silent = false) {
    setupMode = mode === 'custom' ? 'custom' : 'quick';
    try { localStorage.setItem(MODE_KEY, setupMode); } catch (_) {}

    const qBtn = document.getElementById('qc-btn-quick');
    const cBtn = document.getElementById('qc-btn-custom');
    if (qBtn && cBtn) {
        qBtn.classList.toggle('is-active', setupMode === 'quick');
        cBtn.classList.toggle('is-active', setupMode === 'custom');
        qBtn.setAttribute('aria-selected', String(setupMode === 'quick'));
        cBtn.setAttribute('aria-selected', String(setupMode === 'custom'));
    }

    document.querySelectorAll('.custom-only').forEach(el => {
        el.classList.toggle('hidden', setupMode !== 'custom');
    });
    document.querySelectorAll('.quick-only').forEach(el => {
        el.classList.toggle('hidden', setupMode !== 'quick');
    });

    const tip = document.getElementById('quick-mode-tip');
    if (tip) tip.classList.toggle('hidden', setupMode === 'custom');

    const heading = document.getElementById('setup-heading');
    if (heading) heading.textContent = setupMode === 'custom' ? 'Custom Setup' : 'Quick Setup';

    if (!silent) AudioEngine.click();
}

function loadStarterTopic(topicKey) {
    const input = document.getElementById('word-list-input');
    if (!input || !STARTER_TOPICS[topicKey]) return;
    input.value = STARTER_TOPICS[topicKey];
    updateWordCountBadge();
    saveWords();
    AudioEngine.click();
    window.KlassKitModalToast?.toast(`Loaded ${topicKey} starter pack`, 'info');
}

function saveWords() {
    updateWordCountBadge();
    if (!isHydrating && setsLib) setsLib.markDirty();
}

function getHangmanWorkspace() {
    const input = document.getElementById('word-list-input');
    return {
        words: input ? input.value : '',
        players: Number(document.getElementById('player-count')?.value || 2),
        lives: Number(document.getElementById('max-lives')?.value || 5),
        turnMode: document.getElementById('turn-mode')?.value || 'auto',
        wordOrder,
        turnTimerSec,
        showGallows,
        updatedAt: Date.now()
    };
}

async function applyHangmanWorkspace(ws) {
    isHydrating = true;
    try {
        const input = document.getElementById('word-list-input');
        const wordsStr = typeof ws === 'string' ? ws : (ws?.words ?? ws?.content ?? '');
        if (input) input.value = wordsStr;
        updateWordCountBadge();
        if (ws && typeof ws === 'object') {
            if ([1, 2, 3, 4].includes(Number(ws.players))) selectPlayers(Number(ws.players), true);
            if ([3, 5, 7, 10].includes(Number(ws.lives))) selectLives(Number(ws.lives), true);
            if (ws.turnMode === 'auto' || ws.turnMode === 'manual') setTurnMode(ws.turnMode, true);
            if (ws.wordOrder === 'seq' || ws.wordOrder === 'shuffle') setWordOrder(ws.wordOrder, true);
            if ([0, 15, 30].includes(Number(ws.turnTimerSec))) setTurnTimer(Number(ws.turnTimerSec), true);
            if (typeof ws.showGallows === 'boolean') setShowGallows(ws.showGallows, true);
        }
    } finally {
        isHydrating = false;
    }
}

function selectPlayers(count, silent = false) {
    const el = document.getElementById('player-count');
    if (el) el.value = count;
    document.querySelectorAll('.player-select-btn').forEach(btn => {
        btn.classList.toggle('is-active', parseInt(btn.dataset.count, 10) === count);
    });
    if (!silent) { AudioEngine.click(); saveWords(); }
}

function selectLives(count, silent = false) {
    const el = document.getElementById('max-lives');
    if (el) el.value = count;
    document.querySelectorAll('.life-select-btn').forEach(btn => {
        btn.classList.toggle('is-active', parseInt(btn.dataset.count, 10) === count);
    });
    if (!silent) { AudioEngine.click(); saveWords(); }
}

function setTurnMode(mode, silent = false) {
    const el = document.getElementById('turn-mode');
    if (el) el.value = mode;
    document.getElementById('mode-auto')?.classList.toggle('is-active', mode === 'auto');
    document.getElementById('mode-manual')?.classList.toggle('is-active', mode === 'manual');
    if (!silent) { AudioEngine.click(); saveWords(); }
}

function setWordOrder(order, silent = false) {
    wordOrder = order === 'shuffle' ? 'shuffle' : 'seq';
    document.getElementById('order-seq')?.classList.toggle('is-active', wordOrder === 'seq');
    document.getElementById('order-shuffle')?.classList.toggle('is-active', wordOrder === 'shuffle');
    if (!silent) { AudioEngine.click(); saveWords(); }
}

function setTurnTimer(sec, silent = false) {
    turnTimerSec = Number(sec) || 0;
    document.querySelectorAll('.timer-select-btn').forEach(btn => {
        btn.classList.toggle('is-active', parseInt(btn.dataset.sec, 10) === turnTimerSec);
    });
    if (!silent) { AudioEngine.click(); saveWords(); }
}

function setShowGallows(show, silent = false) {
    showGallows = !!show;
    document.getElementById('gallows-on')?.classList.toggle('is-active', showGallows);
    document.getElementById('gallows-off')?.classList.toggle('is-active', !showGallows);
    if (!silent) { AudioEngine.click(); saveWords(); }
}

function openSetsLibrary() {
    if (setsLib && typeof setsLib.openLibrary === 'function') {
        AudioEngine.click();
        setsLib.openLibrary();
    }
}

async function newWordSet() {
    AudioEngine.click();
    const input = document.getElementById('word-list-input');
    const hasWords = !!(input && input.value.trim());

    const confirmFn = window.KlassKitModalToast?.confirm || window.showConfirmModal;
    if (typeof confirmFn === 'function') {
        const ok = await confirmFn(
            'New Word Set',
            hasWords
                ? 'Start a fresh blank word list? Any unsaved words in the box will be cleared.'
                : 'Start a fresh blank word set?',
            {
                variant: hasWords ? 'danger' : 'primary',
                confirmText: 'Start New Set',
                cancelText: 'Cancel',
                icon: 'file-plus-2'
            }
        );
        if (!ok) return;
    }

    if (setsLib && typeof setsLib.getActiveId === 'function' && setsLib.getActiveId()) {
        await setsLib.createNew();
    } else {
        if (input) input.value = '';
        if (setsLib && typeof setsLib.createNew === 'function') {
            await setsLib.createNew();
        }
        updateWordCountBadge();
    }

    window.KlassKitModalToast?.toast('Started a new word set', 'success');
}

// --- BULK IMPORT MODAL ---
function openBulkImport() {
    if (!window.KlassKitBulkImport) return;
    if (!bulkImportModal) {
        bulkImportModal = window.KlassKitBulkImport.create({
            id: 'hangman-bulk-import',
            title: 'Bulk Import Word List',
            subtitle: 'Paste words or WORD | Clue pairs (one per line or comma-separated)',
            accentColor: 'orange',
            unitLabel: 'word',
            unitLabelPlural: 'words',
            guideItems: [
                { label: 'Plain Words', syntax: 'APPLE, BANANA, MANGO', color: 'blue', desc: 'Comma or line separated' },
                { label: 'With Clues', syntax: 'VOLCANO | Mountain with lava', color: 'orange', desc: 'Optional clue after |' }
            ],
            tips: ['Use the | separator to attach a classroom hint teachers can reveal mid-round.'],
            placeholder: 'PHOTOSYNTHESIS | How plants make food\nGRAVITY | Force that pulls us down\nECOSYSTEM',
            template: 'PHOTOSYNTHESIS | How plants make food from sunlight\nGRAVITY | Force that keeps us on the ground\nECOSYSTEM | Living things and their habitat',
            options: [
                { id: 'replaceExisting', label: 'Replace current word list', defaultChecked: true }
            ],
            parse(text) {
                const items = parseWordEntries(text);
                return {
                    items,
                    warnings: [],
                    badges: items.length ? [{ label: `${items.length} words ready`, colorClass: 'bg-green/15 text-green-ink border-green/35' }] : []
                };
            },
            onImport(result, optionValues) {
                const input = document.getElementById('word-list-input');
                if (!input) return;
                const formatted = result.items.map(it => it.hint ? `${it.word} | ${it.hint}` : it.word).join('\n');
                input.value = optionValues.replaceExisting || !input.value.trim()
                    ? formatted
                    : `${input.value.trim()}\n${formatted}`;
                saveWords();
                window.KlassKitModalToast?.toast(`Imported ${result.items.length} words`, 'success');
            }
        });
    }
    bulkImportModal.open();
}

// --- GAME LIFECYCLE ---
function startGame() {
    const input = document.getElementById('word-list-input');
    const rawInput = input ? input.value : '';
    saveWords();

    let parsed = parseWordEntries(rawInput);
    const err = document.getElementById('error-msg');
    if (parsed.length === 0) {
        err?.classList.remove('hidden');
        AudioEngine.wrong();
        return;
    }
    err?.classList.add('hidden');

    if (wordOrder === 'shuffle') {
        for (let i = parsed.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [parsed[i], parsed[j]] = [parsed[j], parsed[i]];
        }
    }
    wordEntries = parsed;

    const playerCount = parseInt(document.getElementById('player-count')?.value || '2', 10);
    const livesCount = parseInt(document.getElementById('max-lives')?.value || '5', 10);
    turnMode = document.getElementById('turn-mode')?.value || 'auto';

    players = Array.from({ length: playerCount }, (_, i) => ({
        id: i,
        name: playerCount === 1 ? 'Class Team' : `Team ${i + 1}`,
        health: livesCount,
        maxHealth: livesCount,
        score: 0,
        eliminated: false
    }));

    document.getElementById('teacher-console')?.classList.add('hidden');
    document.getElementById('qc-mode-wrap')?.classList.add('hidden');
    const gs = document.getElementById('game-section');
    gs?.classList.remove('hidden');
    gs?.classList.add('flex');

    currentWordIndex = 0;
    initRound();
}

function initRound() {
    stopTimer();

    if (currentWordIndex >= wordEntries.length) {
        showLessonComplete();
        return;
    }

    const entry = wordEntries[currentWordIndex];
    wordToGuess = entry.word;
    currentHint = entry.hint || '';
    hintVisible = false;
    guessedLetters.clear();
    guessHistory = [];
    gameActive = true;
    roundOutcome = null;

    players.forEach(p => {
        p.health = p.maxHealth;
        p.eliminated = false;
    });
    currentPlayerIndex = 0;

    document.getElementById('podium-panel')?.classList.add('hidden');
    document.getElementById('keyboard-wrap')?.classList.remove('hidden');
    document.getElementById('next-round-btn')?.classList.add('hidden');
    document.getElementById('skip-round-btn')?.classList.remove('hidden');
    document.getElementById('btn-reveal-letter')?.removeAttribute('disabled');

    const hintBtn = document.getElementById('btn-toggle-hint');
    if (hintBtn) hintBtn.classList.toggle('hidden', !currentHint);
    const hintLabel = document.getElementById('hint-btn-label');
    if (hintLabel) hintLabel.textContent = 'Show Clue';

    updateRoundBadge(currentWordIndex, wordEntries.length);
    updateUndoButton();
    renderUI();
    renderKeyboard();
    setMessage(`Round ${currentWordIndex + 1}: ${players[0].name}'s turn!`, 'text-ink');

    if (turnTimerSec > 0) startTurnTimer();
    broadcastFullState();
}

function showLessonComplete() {
    stopTimer();
    gameActive = false;
    roundOutcome = 'complete';
    updateRoundBadge(wordEntries.length, wordEntries.length, true);
    setMessage('🎉 LESSON COMPLETE! 🎉', 'text-green-ink');

    const wd = document.getElementById('word-display');
    if (wd) wd.innerHTML = '';
    document.getElementById('hint-banner')?.classList.add('hidden');
    document.getElementById('keyboard-wrap')?.classList.add('hidden');
    document.getElementById('next-round-btn')?.classList.add('hidden');
    document.getElementById('skip-round-btn')?.classList.add('hidden');
    document.getElementById('btn-toggle-hint')?.classList.add('hidden');
    document.getElementById('btn-reveal-letter')?.setAttribute('disabled', 'true');

    renderPodium();
    AudioEngine.win();
    if (typeof confetti === 'function') {
        confetti({ particleCount: 140, spread: 95, origin: { y: 0.6 } });
    }
    broadcastFullState();
}

function renderPodium() {
    const panel = document.getElementById('podium-panel');
    const standings = document.getElementById('podium-standings');
    if (!panel || !standings) return;

    const sorted = [...players].sort((a, b) => b.score - a.score);
    standings.innerHTML = sorted.map((p, idx) => `
        <div class="flex items-center justify-between px-4 py-3 rounded-2xl border-2 border-line ${idx === 0 ? 'bg-green/15' : 'bg-surface-muted'} shadow-hard-xs">
            <div class="flex items-center gap-3">
                <span class="w-8 h-8 rounded-xl border-2 border-line flex items-center justify-center font-heading font-bold text-sm ${idx === 0 ? 'bg-orange text-on-orange' : 'bg-card text-ink'}">
                    #${idx + 1}
                </span>
                <span class="font-heading font-bold text-lg text-ink">${escapeHtml(p.name)}</span>
            </div>
            <span class="font-mono font-bold text-lg text-ink flex items-center gap-1.5">
                <i data-lucide="trophy" class="w-4 h-4 text-orange-ink"></i> ${p.score}
            </span>
        </div>
    `).join('');

    panel.classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
}

function replayLesson() {
    currentWordIndex = 0;
    players.forEach(p => { p.score = 0; });
    initRound();
}

// --- TIMER ---
function startTurnTimer() {
    stopTimer();
    if (turnTimerSec <= 0 || !gameActive) return;
    timerRemaining = turnTimerSec;
    timerPaused = false;
    updateTimerUI();

    timerIntervalId = setInterval(() => {
        if (!gameActive || timerPaused) return;
        timerRemaining -= 1;
        updateTimerUI();
        if (timerRemaining <= 0) {
            handleTimerExpired();
        }
    }, 1000);
}

function stopTimer() {
    if (timerIntervalId) {
        clearInterval(timerIntervalId);
        timerIntervalId = null;
    }
    const pill = document.getElementById('timer-pill');
    if (pill && turnTimerSec <= 0) {
        pill.classList.add('hidden');
        pill.classList.remove('flex');
    }
}

function toggleTimerPause() {
    timerPaused = !timerPaused;
    const btn = document.getElementById('timer-pause-btn');
    if (btn) btn.textContent = timerPaused ? 'Resume' : 'Pause';
    AudioEngine.click();
}

function updateTimerUI() {
    const pill = document.getElementById('timer-pill');
    const disp = document.getElementById('timer-display');
    if (!pill || !disp) return;
    if (turnTimerSec > 0 && gameActive) {
        pill.classList.remove('hidden');
        pill.classList.add('flex');
        disp.textContent = `${timerRemaining}s`;
        disp.classList.toggle('text-pink-ink', timerRemaining <= 5);
    } else {
        pill.classList.add('hidden');
        pill.classList.remove('flex');
    }
}

function handleTimerExpired() {
    AudioEngine.wrong();
    damageCurrentPlayer();
    setMessage(`Time's up! ${players[currentPlayerIndex].name} lost a life.`, 'text-pink-ink');
    if (gameActive && turnMode === 'auto') advanceTurn();
    if (gameActive) {
        timerRemaining = turnTimerSec;
        updateTimerUI();
    } else {
        stopTimer();
    }
    renderUI();
    broadcastState({ immediate: true });
}

// --- RENDERING ---
function updateRoundBadge(idx, total, isDone = false) {
    const badge = document.getElementById('round-badge');
    if (!badge) return;
    if (total <= 0) {
        badge.classList.add('hidden');
        return;
    }
    badge.classList.remove('hidden');
    badge.textContent = isDone ? 'COMPLETE' : `Round ${idx + 1}/${total}`;
}

function renderGallows() {
    const wrap = document.getElementById('gallows-wrap');
    if (!wrap) return;
    wrap.classList.toggle('hidden', !showGallows);
    if (!showGallows) return;

    const active = players[currentPlayerIndex] || players[0];
    const lost = active ? Math.max(0, active.maxHealth - active.health) : 0;
    const maxH = active ? Math.max(1, active.maxHealth) : 5;
    const partsShown = active && active.health <= 0
        ? 6
        : Math.min(6, Math.round((lost / maxH) * 6));

    for (let i = 0; i < 6; i++) {
        const part = document.getElementById(`hg-part-${i}`);
        if (part) part.classList.toggle('is-hidden', i >= partsShown);
    }
}

function renderUI() {
    const container = document.getElementById('health-container');
    const playerCount = players.length;
    if (container) {
        const colsClass = playerCount === 1
            ? 'grid-cols-1 max-w-md mx-auto'
            : playerCount === 2
                ? 'grid-cols-2'
                : playerCount === 3
                    ? 'grid-cols-3'
                    : 'grid-cols-2 md:grid-cols-4';
        container.className = `w-full grid gap-3 ${colsClass}`;
        container.innerHTML = '';

        players.forEach((p, idx) => {
            const isCurrent = idx === currentPlayerIndex && !p.eliminated && gameActive;
            const healthRatio = p.maxHealth > 0 ? p.health / p.maxHealth : 0;
            let barColor = 'bg-green';
            if (healthRatio <= 0.5) barColor = 'bg-orange';
            if (healthRatio <= 0.25) barColor = 'bg-pink';

            const card = document.createElement('div');
            card.id = `team-card-${idx}`;
            card.className = `bg-card p-3 rounded-2xl border-3 transition-all duration-200 relative flex flex-col justify-between ${!IS_PLAYER_WINDOW ? 'cursor-pointer' : ''} ${isCurrent ? 'border-orange shadow-hard ring-4 ring-orange/25' : 'border-line shadow-hard-xs opacity-90'} ${p.eliminated ? 'opacity-50 grayscale' : ''}`;
            if (!IS_PLAYER_WINDOW) card.onclick = () => setCurrentTeam(idx);

            card.innerHTML = `
                <div class="flex justify-between items-center gap-2 mb-2">
                    <input type="text"
                        class="font-heading font-bold text-base sm:text-lg leading-none bg-transparent border-b-2 border-transparent focus:border-line outline-none w-full truncate pb-0.5 ${isCurrent ? 'text-orange-ink' : 'text-ink'}"
                        value="${escapeHtml(p.name)}"
                        ${IS_PLAYER_WINDOW ? 'readonly' : `onchange="updateTeamName(${idx}, this.value)" onclick="event.stopPropagation()" title="Rename Team"`}>
                    <button type="button" onclick="claimWin(${idx}); event.stopPropagation();"
                        class="host-only w-7 h-7 rounded-lg bg-green/15 hover:bg-green text-green-ink hover:text-on-green border-2 border-line-muted hover:border-line flex items-center justify-center transition-all shrink-0"
                        title="Award Round Win">
                        <i data-lucide="award" class="w-4 h-4"></i>
                    </button>
                </div>

                <div class="grid grid-cols-2 gap-1.5 mb-2.5">
                    <div class="bg-surface-muted border border-line-muted rounded-xl py-1 px-1.5 flex items-center justify-between" onclick="event.stopPropagation()">
                        <button type="button" onclick="adjScore(${idx}, -1)" class="host-only w-5 h-5 rounded flex items-center justify-center hover:bg-card text-ink-muted hover:text-pink-ink font-bold text-sm">-</button>
                        <div class="flex flex-col items-center mx-auto">
                            <span class="text-[9px] font-extrabold text-ink-muted uppercase tracking-wider leading-none">Score</span>
                            <div class="font-mono font-bold text-sm sm:text-base text-ink flex items-center gap-1 leading-tight">
                                <i data-lucide="trophy" class="w-3 h-3 text-orange-ink"></i>${p.score}
                            </div>
                        </div>
                        <button type="button" onclick="adjScore(${idx}, 1)" class="host-only w-5 h-5 rounded flex items-center justify-center hover:bg-card text-ink-muted hover:text-green-ink font-bold text-sm">+</button>
                    </div>

                    <div class="bg-surface-muted border border-line-muted rounded-xl py-1 px-1.5 flex items-center justify-between" onclick="event.stopPropagation()">
                        <button type="button" onclick="adjLives(${idx}, -1)" class="host-only w-5 h-5 rounded flex items-center justify-center hover:bg-card text-ink-muted hover:text-pink-ink font-bold text-sm">-</button>
                        <div class="flex flex-col items-center mx-auto">
                            <span class="text-[9px] font-extrabold text-ink-muted uppercase tracking-wider leading-none">Lives</span>
                            <div class="font-mono font-bold text-sm sm:text-base text-ink flex items-center gap-1 leading-tight">
                                <i data-lucide="heart" class="w-3 h-3 ${p.health > 0 ? 'fill-current text-pink-ink' : 'text-ink-muted'}"></i>${p.health}
                            </div>
                        </div>
                        <button type="button" onclick="adjLives(${idx}, 1)" class="host-only w-5 h-5 rounded flex items-center justify-center hover:bg-card text-ink-muted hover:text-green-ink font-bold text-sm">+</button>
                    </div>
                </div>

                <div class="w-full h-2.5 bg-surface-muted rounded-full overflow-hidden border border-line-muted">
                    <div class="h-full ${barColor} transition-all duration-300 rounded-full" style="width: ${Math.max(0, Math.min(100, healthRatio * 100))}%"></div>
                </div>
            `;
            container.appendChild(card);
        });
    }

    // Manual turn controls
    const manualControls = document.getElementById('manual-turn-controls');
    const manualBtns = document.getElementById('manual-turn-btns');
    if (manualControls && manualBtns) {
        if (turnMode === 'manual' && gameActive && !IS_PLAYER_WINDOW) {
            manualControls.classList.remove('hidden');
            manualControls.classList.add('flex');
            manualBtns.innerHTML = '';
            players.forEach((p, idx) => {
                if (!p.eliminated) {
                    const isCurrent = idx === currentPlayerIndex;
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = `btn-chunky px-3 py-1 rounded-xl font-heading font-bold text-xs ${isCurrent ? 'bg-orange text-on-orange' : 'bg-card text-ink'}`;
                    btn.textContent = p.name;
                    btn.onclick = () => setCurrentTeam(idx);
                    manualBtns.appendChild(btn);
                }
            });
        } else {
            manualControls.classList.add('hidden');
            manualControls.classList.remove('flex');
        }
    }

    // Hint Banner
    const hintBanner = document.getElementById('hint-banner');
    const hintText = document.getElementById('hint-text');
    if (hintBanner && hintText) {
        if (hintVisible && currentHint) {
            hintText.textContent = currentHint;
            hintBanner.classList.remove('hidden');
        } else {
            hintBanner.classList.add('hidden');
        }
    }

    // Gallows
    renderGallows();

    // Word Display
    const wordDisplay = document.getElementById('word-display');
    if (wordDisplay && roundOutcome !== 'complete') {
        wordDisplay.innerHTML = '';
        [...wordToGuess].forEach(char => {
            if (char === ' ') {
                const space = document.createElement('div');
                space.className = 'w-4 sm:w-7';
                wordDisplay.appendChild(space);
            } else {
                const isAlpha = /^[A-Z]$/.test(char);
                const isGuessed = guessedLetters.has(char);
                const isRevealed = isGuessed || !isAlpha;
                const box = document.createElement('div');
                box.className = 'letter-tile';

                if (roundOutcome === 'lose' && isAlpha && !isGuessed) {
                    box.classList.add('is-missed-reveal');
                    box.textContent = char;
                } else if (isRevealed) {
                    box.classList.add('is-revealed');
                    box.textContent = char;
                } else {
                    box.classList.add('is-hidden');
                    box.innerHTML = '&nbsp;';
                }
                wordDisplay.appendChild(box);
            }
        });
    }

    if (window.lucide) lucide.createIcons();
    broadcastState();
}

function renderKeyboard() {
    const kb = document.getElementById('keyboard');
    if (!kb) return;
    kb.innerHTML = '';
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

    [...alphabet].forEach(letter => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = letter;

        const isGuessed = guessedLetters.has(letter);
        btn.className = 'btn-chunky kb-key';

        if (isGuessed) {
            btn.disabled = true;
            btn.classList.add(wordToGuess.includes(letter) ? 'is-correct' : 'is-wrong');
        } else if (!gameActive || IS_PLAYER_WINDOW) {
            btn.disabled = true;
        }

        btn.onclick = () => handleGuess(letter);
        kb.appendChild(btn);
    });
}

// --- GAMEPLAY ACTIONS ---
function handleGuess(letter) {
    if (!gameActive || guessedLetters.has(letter) || IS_PLAYER_WINDOW) return;

    const p = players[currentPlayerIndex];
    const snapshot = {
        letter,
        playerIndex: currentPlayerIndex,
        prevHealth: p.health,
        prevEliminated: p.eliminated,
        prevTurnIndex: currentPlayerIndex
    };

    guessedLetters.add(letter);
    const isCorrect = wordToGuess.includes(letter);
    snapshot.wasCorrect = isCorrect;
    guessHistory.push(snapshot);
    updateUndoButton();

    if (isCorrect) {
        AudioEngine.correct();
        const won = checkWin();
        if (!won) {
            setMessage(turnMode === 'auto' ? 'Correct! Next team\'s turn.' : 'Correct!', 'text-green-ink');
        }
    } else {
        AudioEngine.wrong();
        damageCurrentPlayer();
        if (gameActive) {
            setMessage(turnMode === 'auto' ? 'Oops! -1 life. Next team!' : 'Oops! Lost a life.', 'text-pink-ink');
        }
    }

    if (gameActive && turnMode === 'auto') {
        advanceTurn();
    }
    if (gameActive && turnTimerSec > 0) {
        timerRemaining = turnTimerSec;
        updateTimerUI();
    }

    renderUI();
    renderKeyboard();
    broadcastState({ immediate: true });
}

function undoLastGuess() {
    if (IS_PLAYER_WINDOW || guessHistory.length === 0) return;
    const last = guessHistory.pop();
    guessedLetters.delete(last.letter);

    const p = players[last.playerIndex];
    if (p) {
        p.health = last.prevHealth;
        p.eliminated = last.prevEliminated;
    }
    currentPlayerIndex = last.prevTurnIndex;

    if (!gameActive && roundOutcome !== 'complete') {
        gameActive = true;
        roundOutcome = null;
        document.getElementById('next-round-btn')?.classList.add('hidden');
        document.getElementById('skip-round-btn')?.classList.remove('hidden');
        if (turnTimerSec > 0) startTurnTimer();
    }

    AudioEngine.click();
    updateUndoButton();
    setMessage(`Undid "${last.letter}" — ${players[currentPlayerIndex].name}'s turn`, 'text-ink-muted');
    renderUI();
    renderKeyboard();
    broadcastState({ immediate: true });
}

function updateUndoButton() {
    const btn = document.getElementById('btn-undo');
    if (btn) btn.disabled = guessHistory.length === 0 || roundOutcome === 'complete';
}

function revealOneLetter() {
    if (!gameActive || IS_PLAYER_WINDOW) return;
    const unguessed = [...new Set([...wordToGuess].filter(c => /^[A-Z]$/.test(c) && !guessedLetters.has(c)))];
    if (unguessed.length === 0) return;

    const pick = unguessed[Math.floor(Math.random() * unguessed.length)];
    guessedLetters.add(pick);
    AudioEngine.correct();
    const won = checkWin();
    if (!won) {
        setMessage(`Revealed letter "${pick}"!`, 'text-blue-ink');
    }
    renderUI();
    renderKeyboard();
    broadcastState({ immediate: true });
}

function toggleHint() {
    if (!currentHint || IS_PLAYER_WINDOW) return;
    hintVisible = !hintVisible;
    const label = document.getElementById('hint-btn-label');
    if (label) label.textContent = hintVisible ? 'Hide Clue' : 'Show Clue';
    AudioEngine.click();
    renderUI();
    broadcastState({ immediate: true });
}

function damageCurrentPlayer() {
    const p = players[currentPlayerIndex];
    if (!p) return;
    p.health = Math.max(0, p.health - 1);

    const card = document.getElementById(`team-card-${currentPlayerIndex}`);
    if (card) {
        card.classList.remove('animate-shake');
        void card.offsetWidth;
        card.classList.add('animate-shake');
    }

    if (p.health <= 0) {
        p.eliminated = true;
        if (players.every(pl => pl.eliminated)) {
            triggerRoundLoss();
        }
    }
}

function triggerRoundLoss() {
    stopTimer();
    gameActive = false;
    roundOutcome = 'lose';
    setMessage(`GAME OVER! The word was ${wordToGuess}`, 'text-pink-ink');
    document.getElementById('next-round-btn')?.classList.remove('hidden');
    document.getElementById('skip-round-btn')?.classList.add('hidden');
    AudioEngine.lose();
}

function setCurrentTeam(idx) {
    if (!gameActive || IS_PLAYER_WINDOW) return;
    if (!players[idx] || players[idx].eliminated) return;
    currentPlayerIndex = idx;
    AudioEngine.click();
    setMessage(`${players[idx].name}'s Turn`, 'text-ink');
    renderUI();
}

function updateTeamName(idx, name) {
    if (IS_PLAYER_WINDOW || !players[idx]) return;
    players[idx].name = name.trim() || `Team ${idx + 1}`;
    renderUI();
}

function adjScore(idx, delta) {
    if (IS_PLAYER_WINDOW || !players[idx]) return;
    players[idx].score = Math.max(0, players[idx].score + delta);
    AudioEngine.click();
    renderUI();
}

function adjLives(idx, delta) {
    if (IS_PLAYER_WINDOW || !players[idx]) return;
    const p = players[idx];
    p.health = Math.max(0, p.health + delta);
    if (p.health > p.maxHealth) p.maxHealth = p.health;
    p.eliminated = p.health <= 0;
    AudioEngine.click();
    renderUI();
}

function claimWin(playerIndex) {
    if (!gameActive || IS_PLAYER_WINDOW || !players[playerIndex]) return;
    stopTimer();
    players[playerIndex].score += 1;
    [...wordToGuess].forEach(l => { if (/^[A-Z]$/.test(l)) guessedLetters.add(l); });
    gameActive = false;
    roundOutcome = 'win';
    AudioEngine.win();
    setMessage(`🎉 ${players[playerIndex].name} wins the round!`, 'text-green-ink');
    document.getElementById('next-round-btn')?.classList.remove('hidden');
    document.getElementById('skip-round-btn')?.classList.add('hidden');
    if (typeof confetti === 'function') {
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
    }
    renderUI();
    renderKeyboard();
    broadcastState({ immediate: true });
}

function advanceTurn() {
    let attempts = 0;
    do {
        currentPlayerIndex = (currentPlayerIndex + 1) % players.length;
        attempts++;
    } while (players[currentPlayerIndex].eliminated && attempts < players.length);

    if (players.every(p => p.eliminated)) {
        triggerRoundLoss();
    }
}

function checkWin() {
    const remaining = [...wordToGuess].filter(c => /^[A-Z]$/.test(c) && !guessedLetters.has(c));
    if (remaining.length === 0) {
        stopTimer();
        gameActive = false;
        roundOutcome = 'win';
        if (players[currentPlayerIndex]) players[currentPlayerIndex].score += 1;
        setMessage(`🎉 ${players[currentPlayerIndex]?.name || 'Team'} solved it!`, 'text-green-ink');
        document.getElementById('next-round-btn')?.classList.remove('hidden');
        document.getElementById('skip-round-btn')?.classList.add('hidden');
        AudioEngine.win();
        if (typeof confetti === 'function') {
            confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
        }
        return true;
    }
    return false;
}

function setMessage(msg, toneClass = 'text-ink') {
    const box = document.getElementById('message-box');
    if (!box) return;
    box.textContent = msg;
    box.dataset.tone = toneClass;
    box.className = `font-heading font-bold text-xl sm:text-2xl mb-3 min-h-[2rem] ${toneClass}`;
}

function nextRound() {
    currentWordIndex += 1;
    initRound();
}

function skipRound() {
    if (IS_PLAYER_WINDOW) return;
    AudioEngine.click();
    currentWordIndex += 1;
    initRound();
}

async function returnToConsole(force = false) {
    if (!force && gameActive && roundOutcome !== 'complete') {
        const confirmFn = window.KlassKitModalToast?.confirm || window.showConfirmModal;
        if (typeof confirmFn === 'function') {
            const ok = await confirmFn('Exit Current Game?', 'Your current round progress will be lost.', {
                variant: 'danger',
                confirmText: 'Exit to Setup',
                cancelText: 'Keep Playing'
            });
            if (!ok) return;
        }
    }
    stopTimer();
    gameActive = false;
    document.getElementById('game-section')?.classList.add('hidden');
    document.getElementById('game-section')?.classList.remove('flex');
    document.getElementById('teacher-console')?.classList.remove('hidden');
    document.getElementById('qc-mode-wrap')?.classList.remove('hidden');
    document.getElementById('round-badge')?.classList.add('hidden');
    broadcastState({ immediate: true });
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

// --- INITIALIZATION ---
window.addEventListener('DOMContentLoaded', async () => {
    if (IS_PLAYER_WINDOW) {
        document.documentElement.classList.add('player-mode');
        document.title = 'Broadcast | Hangman';
        document.getElementById('player-toolbar')?.classList.remove('hidden');
        document.getElementById('teacher-console')?.classList.add('hidden');
        const gs = document.getElementById('game-section');
        gs?.classList.remove('hidden');
        gs?.classList.add('flex');
        setMessage('Waiting for game to start...', 'text-ink-muted');
        if (window.lucide) lucide.createIcons();

        const loadingEl = document.createElement('div');
        loadingEl.className = 'fixed top-16 right-4 z-[9999] flex items-center gap-2 px-4 py-2 bg-card border-2 border-line rounded-full shadow-hard-sm';
        loadingEl.innerHTML = '<span class="w-2.5 h-2.5 rounded-full bg-orange animate-ping"></span><span class="font-bold text-xs text-ink-muted uppercase tracking-widest">Connecting...</span>';
        document.body.appendChild(loadingEl);
        window._playerLoadingEl = loadingEl;

        const ping = () => bc?.postMessage({ type: 'player-ready' });
        ping();
        window._playerRetryInterval = setInterval(ping, 2000);
        return;
    }

    if (typeof requireAuth === 'function') {
        await requireAuth();
    }

    syncThemeIcon();

    let savedMode = 'quick';
    try { savedMode = localStorage.getItem(MODE_KEY) || 'quick'; } catch (_) {}
    setSetupMode(savedMode, true);
    selectPlayers(2, true);
    selectLives(5, true);
    setShowGallows(false, true);

    if (window.KlassKitSets && typeof window.KlassKitSets.create === 'function') {
        setsLib = window.KlassKitSets.create({
            id: 'hangman',
            appId: 'hangman',
            title: 'Saved Word Sets',
            accentColor: 'pink',
            unitLabel: 'word set',
            unitLabelPlural: 'word sets',
            untitledLabel: 'Untitled Word Set',
            unsavedSessionLabel: 'Unsaved Words',
            mountBar: '#sets-library-slot',
            enableCtrlS: true,
            onToast: (msg, type) => window.KlassKitModalToast?.toast(msg, type),
            storageKey: 'kk_hangman_ws',
            libraryKey: 'kk_hangman_sets',
            metaKey: 'kk_hangman_meta',
            cloudToolKey: 'hangman',
            useToolSetsTable: true,
            hydrateCloudSet: (s) => {
                const c = String(s?.content ?? s?.words ?? '');
                return { ...s, content: c, words: c };
            },
            getWorkspace: getHangmanWorkspace,
            serializeSet: (ws) => ({
                content: String(ws.words || ''),
                words: String(ws.words || ''),
                players: ws.players,
                lives: ws.lives,
                turnMode: ws.turnMode,
                wordOrder: ws.wordOrder,
                turnTimerSec: ws.turnTimerSec,
                showGallows: ws.showGallows
            }),
            deserializeSet: (rec) => ({
                words: String(rec.content ?? rec.words ?? ''),
                players: rec.players,
                lives: rec.lives,
                turnMode: rec.turnMode,
                wordOrder: rec.wordOrder,
                turnTimerSec: rec.turnTimerSec,
                showGallows: rec.showGallows
            }),
            getSetMeta: (s) => {
                const raw = String(s.content ?? s.words ?? '');
                const count = parseWordEntries(raw).length;
                return `${count} ${count === 1 ? 'word' : 'words'}`;
            },
            isWorkspacePristine: (ws) => !String(ws?.words || '').trim() || String(ws.words).trim() === STARTER_TOPICS.animals.trim(),
            applyWorkspace: applyHangmanWorkspace,
            createBlankWorkspace: async () => {
                isHydrating = true;
                try {
                    const input = document.getElementById('word-list-input');
                    if (input) input.value = '';
                    updateWordCountBadge();
                } finally {
                    isHydrating = false;
                }
            },
            legacyImport: async () => {
                const [words, wordSets] = await Promise.all([dbGet('words'), getAllWordSets()]);
                const sets = (Array.isArray(wordSets) ? wordSets : []).map((s, idx) => ({
                    id: s.id !== undefined ? `legacy_hm_${s.id}` : `legacy_hm_idx_${idx}`,
                    title: s.name || 'Untitled Word Set',
                    name: s.name || 'Untitled Word Set',
                    content: String(s.content || ''),
                    words: String(s.content || ''),
                    createdAt: s.createdAt || Date.now(),
                    updated: s.createdAt || Date.now(),
                    updatedAt: s.createdAt || Date.now()
                }));
                return {
                    sets,
                    workspace: words ? { words: String(words), updatedAt: Date.now() } : null
                };
            },
            parseCloudPayload: (raw) => {
                if (!raw || typeof raw !== 'object') return {};
                if (Array.isArray(raw.sets) || raw.workspace || raw.meta || raw.deletedIds) {
                    return {
                        workspace: raw.workspace || (raw.words ? { words: raw.words } : null),
                        sets: Array.isArray(raw.sets) ? raw.sets : [],
                        meta: raw.meta,
                        deletedIds: raw.deletedIds
                    };
                }
                const legacySets = Array.isArray(raw.word_sets) ? raw.word_sets.map((s, i) => ({
                    id: s.id !== undefined ? s.id : `cloud_hm_${i}`,
                    title: s.name || s.title || 'Untitled Word Set',
                    name: s.name || s.title || 'Untitled Word Set',
                    content: String(s.content ?? s.words ?? ''),
                    words: String(s.content ?? s.words ?? ''),
                    createdAt: s.createdAt || Date.now(),
                    updated: s.updatedAt || s.createdAt || Date.now(),
                    updatedAt: s.updatedAt || s.createdAt || Date.now()
                })) : [];
                return {
                    workspace: raw.words ? { words: String(raw.words), updatedAt: 0 } : null,
                    sets: legacySets,
                    deletedIds: raw.deletedIds
                };
            },
            buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
                if (useToolSetsTable) {
                    return {
                        workspace,
                        meta,
                        deletedIds,
                        words: String(workspace?.words || '')
                    };
                }
                return {
                    workspace,
                    sets,
                    meta,
                    deletedIds,
                    words: String(workspace?.words || ''),
                    word_sets: (sets || []).map(s => ({
                        id: s.id,
                        name: s.title || s.name || 'Untitled Word Set',
                        content: String(s.content ?? s.words ?? ''),
                        createdAt: s.createdAt || Date.now()
                    }))
                };
            }
        });

        isHydrating = true;
        try {
            const boot = setsLib.initLocal();
            if (boot && boot.workspace && String(boot.workspace.words || '').trim()) {
                await applyHangmanWorkspace(boot.workspace);
            } else {
                const input = document.getElementById('word-list-input');
                if (input && !input.value.trim()) input.value = STARTER_TOPICS.animals;
            }
            setsLib.renderBar();
            await setsLib.runLegacyImport();
            await setsLib.syncFromCloud();
        } finally {
            isHydrating = false;
        }
    }

    updateWordCountBadge();
    if (window.lucide) lucide.createIcons();

    if (bc) {
        bc.onmessage = (evt) => {
            if (evt.data?.type === 'player-ready') broadcastFullState();
        };
    }

    document.getElementById('btn-open-player')?.addEventListener('click', () => {
        if (window.KlassKitStudentView) {
            window.KlassKitStudentView.broadcast({
                appId: 'hangman',
                appTitle: 'Hangman',
                url: location.href
            });
            return;
        }
        window.open(location.pathname + '?player=1', 'hangman-student', 'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no');
    });

    document.getElementById('word-list-input')?.addEventListener('input', saveWords);
});

// --- KEYBOARD SHORTCUTS ---
document.addEventListener('keydown', (e) => {
    if (document.querySelector('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open')) return;
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

    if (e.key === 'f' || e.key === 'F') {
        if (!gameActive) {
            toggleFullscreen();
            return;
        }
    }

    if (!gameActive && roundOutcome && roundOutcome !== 'complete' && e.key === 'Enter') {
        nextRound();
        return;
    }

    if (!gameActive) return;
    const key = e.key.toUpperCase();
    if (/^[A-Z]$/.test(key)) {
        handleGuess(key);
    }
});
