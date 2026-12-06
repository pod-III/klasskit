// --- DATA & CONFIG ---
const DEFAULT_WORDS_EASY = "Apple, Banana, Cat, Dog, Elephant, Fish, Guitar, House, Ice Cream, Jacket, Kite, Lion, Moon, Nose, Orange, Pizza, Queen, Robot, Sun, Tree, Umbrella, Violin, Water, X-ray, Yo-yo, Zebra, Ball, Car, Door, Egg, Frog, Hat, Key, Lamp, Mouse, Pen, Ring, Star, Train, Van";
const DEFAULT_WORDS_HARD = "Astronaut, Bacteria, Calendar, Dinosaur, Eclipse, Fossil, Gravity, Hurricane, Internet, Jungle, Kangaroo, Laboratory, Microscope, Nebula, Oxygen, Pyramid, Quartz, Revolution, Skeleton, Telescope, Universe, Volcano, Weather, Zoology, Architecture, Biography, Chemistry, Democracy, Economy, Geography, History, Literature, Mathematics, Philosophy, Psychology, Technology";
const CUSTOM_LISTS_KEY = 'hotseat_custom_lists';
const ACTIVE_LIST_KEY = 'hotseat_active_list_name';

let words = [];
let gameWords = [];
let currentWordIndex = 0;
let score = 0;
let passed = 0;
let timeLeft = 60;
let initialTime = 60;
let timerInterval = null;
let soundEnabled = true;
let gameMode = 'classic';
let isIntermission = false;
let pendingDefaultLoadType = null;
let setsLib = null;
let isHydrating = false;

// Theme Management
function initTheme() {
    if (window.KlassKitTheme) {
        window.KlassKitTheme.applyMode();
    }
}

function toggleTheme() {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('theme_hot-seat', isDark ? 'dark' : 'light');
}

// --- AUDIO ENGINE ---
const Audio = {
    ctx: null,
    _poly: null,
    _membrane: null,
    _endPoly: null,
    init: () => {
        if (!Audio.ctx) {
            Audio.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (Tone.context.state !== 'running') Tone.start();
        if (!Audio._poly) {
            Audio._poly = new Tone.PolySynth(Tone.Synth, {
                volume: -6,
                oscillator: { type: "triangle" },
                envelope: { attack: 0.02, decay: 0.1, sustain: 0.1, release: 1 }
            }).toDestination();
        }
        if (!Audio._membrane) {
            Audio._membrane = new Tone.MembraneSynth().toDestination();
        }
        if (!Audio._endPoly) {
            Audio._endPoly = new Tone.PolySynth().toDestination();
        }
    },
    playCorrect: () => {
        if (!soundEnabled) return;
        Audio.init();
        Audio._poly.triggerAttackRelease(["C5", "E5", "G5", "C6"], "16n");
    },
    playPass: () => {
        if (!soundEnabled) return;
        Audio.init();
        Audio._membrane.volume.value = -5;
        Audio._membrane.triggerAttackRelease("G2", "16n");
    },
    playTick: (pitch = "C4") => {
        if (!soundEnabled) return;
        Audio.init();
        Audio._membrane.volume.value = -15;
        Audio._membrane.triggerAttackRelease(pitch, "32n");
    },
    playEnd: (isWin = false) => {
        if (!soundEnabled) return;
        Audio.init();
        if (isWin) {
            Audio._endPoly.triggerAttackRelease(["C4", "E4", "G4", "C5", "E5", "G5"], "4n");
        } else {
            Audio._endPoly.triggerAttackRelease(["C3", "G2", "C2"], "2n");
        }
    }
};

// --- WORD LIST MANAGEMENT ---
function parseWordsList(rawText) {
    return String(rawText || '').split(/[\n,]+/).map(w => w.trim()).filter(Boolean);
}

function getHotSeatWorkspace() {
    return {
        content: document.getElementById('word-input')?.value || '',
        gameMode: gameMode || 'classic',
        timer: Number(document.getElementById('time-input')?.value || 60),
        updatedAt: Date.now()
    };
}

async function applyHotSeatWorkspace(ws) {
    isHydrating = true;
    try {
        const src = ws && typeof ws === 'object' ? ws : {};
        const content = typeof src.content === 'string'
            ? src.content
            : (Array.isArray(src.words) ? src.words.join(', ') : DEFAULT_WORDS_EASY);
        const wordInput = document.getElementById('word-input');
        if (wordInput) wordInput.value = content;
        parseWords(content);
        if (src.timer && document.getElementById('time-input')) {
            document.getElementById('time-input').value = src.timer;
        }
        setMode(src.gameMode || gameMode || 'classic', true);
    } finally {
        isHydrating = false;
    }
}

function selectList(name) {
    const wordInput = document.getElementById('word-input');
    let content = '';
    if (name === 'Default (Easy)') {
        content = DEFAULT_WORDS_EASY;
    } else if (name === 'Default (Hard)') {
        content = DEFAULT_WORDS_HARD;
    }
    if (content && wordInput) {
        wordInput.value = content;
        parseWords(content);
        if (setsLib) {
            setsLib.detachActiveSet();
            setsLib.setActive(null, name, true);
            setsLib.markDirty();
        }
    }
}

async function init() {
    await requireAuth();

    const wordInput = document.getElementById('word-input');
    if (wordInput && !wordInput.value.trim()) {
        wordInput.value = DEFAULT_WORDS_EASY;
    }
    parseWords(wordInput?.value || DEFAULT_WORDS_EASY);
    setMode('classic', true);
    initTheme();
    lucide.createIcons();

    if (window.KlassKitSets && typeof window.KlassKitSets.create === 'function') {
        setsLib = window.KlassKitSets.create({
            id: 'hot-seat',
            appId: 'hot-seat',
            title: 'Saved Word Lists',
            accentColor: 'orange',
            unitLabel: 'word list',
            unitLabelPlural: 'word lists',
            untitledLabel: 'Untitled Word List',
            unsavedSessionLabel: 'Unsaved List',
            mountBar: '#sets-library-slot',
            inlineLibrary: true,
            enableCtrlS: true,
            storageKey: 'kk_hot_seat_ws',
            libraryKey: 'kk_hot_seat_sets',
            metaKey: 'kk_hot_seat_meta',
            cloudToolKey: 'hot_seat',
            useToolSetsTable: true,
            hydrateCloudSet: (rec) => {
                const content = typeof rec?.content === 'string'
                    ? rec.content
                    : (Array.isArray(rec?.words) ? rec.words.join(', ') : '');
                return {
                    ...rec,
                    content,
                    words: Array.isArray(rec?.words) ? rec.words : parseWordsList(content)
                };
            },
            getWorkspace: getHotSeatWorkspace,
            serializeSet: (ws) => ({
                content: String(ws.content || ''),
                words: parseWordsList(ws.content || ''),
                gameMode: ws.gameMode || 'classic',
                timer: Number(ws.timer) || 60
            }),
            deserializeSet: (rec) => ({
                content: typeof rec.content === 'string' ? rec.content : (Array.isArray(rec.words) ? rec.words.join(', ') : ''),
                gameMode: rec.gameMode || gameMode || 'classic',
                timer: rec.timer || Number(document.getElementById('time-input')?.value || 60)
            }),
            getSetMeta: (s) => {
                const count = Array.isArray(s.words) ? s.words.length : parseWordsList(s.content || '').length;
                return `${count} words`;
            },
            isWorkspacePristine: (ws) => !String(ws?.content || '').trim() || String(ws.content).trim() === DEFAULT_WORDS_EASY.trim(),
            applyWorkspace: applyHotSeatWorkspace,
            createBlankWorkspace: async () => {
                isHydrating = true;
                try {
                    const el = document.getElementById('word-input');
                    if (el) el.value = '';
                    parseWords('');
                } finally {
                    isHydrating = false;
                }
            },
            legacyImport: async () => {
                let importedSets = [];
                try {
                    const raw = localStorage.getItem(CUSTOM_LISTS_KEY);
                    const parsed = raw ? JSON.parse(raw) : [];
                    if (Array.isArray(parsed)) {
                        importedSets = parsed.map((l, i) => ({
                            id: 'legacy_hs_' + (l.name || i).toString().replace(/[^a-z0-9]/gi, '_'),
                            title: l.name || 'Untitled Word List',
                            name: l.name || 'Untitled Word List',
                            content: String(l.content || ''),
                            words: parseWordsList(l.content || ''),
                            createdAt: Date.now(),
                            updated: Date.now(),
                            updatedAt: Date.now()
                        }));
                    }
                } catch (_) {}

                const savedDraft = localStorage.getItem('hotseat_draft');
                const savedMode = localStorage.getItem('hotseat_mode');
                const savedTimer = localStorage.getItem('hotseat_timer');
                const savedActiveName = localStorage.getItem(ACTIVE_LIST_KEY);
                let workspace = null;
                let activeId = null;

                if (savedActiveName && importedSets.length) {
                    const match = importedSets.find(s => s.name === savedActiveName);
                    if (match) activeId = match.id;
                }

                if (savedDraft !== null || savedMode || savedTimer) {
                    workspace = {
                        content: savedDraft !== null ? savedDraft : (savedActiveName === 'Default (Hard)' ? DEFAULT_WORDS_HARD : DEFAULT_WORDS_EASY),
                        gameMode: savedMode || 'classic',
                        timer: Number(savedTimer) || 60,
                        updatedAt: Date.now()
                    };
                }
                return { sets: importedSets, workspace, activeId };
            },
            parseCloudPayload: (raw) => {
                if (!raw || typeof raw !== 'object') return {};
                if (raw.workspace || Array.isArray(raw.sets) || raw.meta || raw.deletedIds) {
                    return {
                        workspace: raw.workspace,
                        sets: Array.isArray(raw.sets) ? raw.sets : [],
                        meta: raw.meta,
                        deletedIds: raw.deletedIds
                    };
                }
                const legacySets = Array.isArray(raw.customLists) ? raw.customLists.map((l, i) => ({
                    id: 'cloud_hs_' + (l.name || i).toString().replace(/[^a-z0-9]/gi, '_'),
                    title: l.name || 'Untitled Word List',
                    name: l.name || 'Untitled Word List',
                    content: String(l.content || ''),
                    words: parseWordsList(l.content || ''),
                    createdAt: Date.now(),
                    updated: Date.now(),
                    updatedAt: Date.now()
                })) : [];
                let wsContent = null;
                if (raw.activeListName === 'Default (Hard)') wsContent = DEFAULT_WORDS_HARD;
                else if (raw.activeListName && legacySets.length) {
                    wsContent = legacySets.find(s => s.name === raw.activeListName)?.content || null;
                }
                return {
                    sets: legacySets,
                    workspace: (wsContent || raw.gameMode || raw.timer) ? {
                        content: wsContent || DEFAULT_WORDS_EASY,
                        gameMode: raw.gameMode || 'classic',
                        timer: Number(raw.timer) || 60,
                        updatedAt: 0
                    } : null,
                    deletedIds: raw.deletedIds
                };
            },
            buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
                if (useToolSetsTable) {
                    return {
                        workspace,
                        meta,
                        deletedIds,
                        activeListName: meta?.title || 'Custom',
                        gameMode: workspace?.gameMode || 'classic',
                        timer: String(workspace?.timer ?? 60)
                    };
                }
                return {
                    workspace,
                    sets,
                    meta,
                    deletedIds,
                    customLists: (sets || []).map(s => ({
                        name: s.title || s.name || 'Untitled Word List',
                        content: String(s.content ?? (Array.isArray(s.words) ? s.words.join(', ') : ''))
                    })),
                    activeListName: meta?.title || 'Custom',
                    gameMode: workspace?.gameMode || 'classic',
                    timer: String(workspace?.timer ?? 60)
                };
            }
        });

        isHydrating = true;
        try {
            const boot = setsLib.initLocal();
            if (boot && boot.workspace) {
                await applyHotSeatWorkspace(boot.workspace);
            }
            setsLib.renderBar();
            await setsLib.runLegacyImport();
            await setsLib.syncFromCloud();
        } finally {
            isHydrating = false;
        }
    }

    document.getElementById('time-input').addEventListener('input', () => {
        if (!isHydrating && setsLib) setsLib.markDirty();
    });
    document.getElementById('word-input').addEventListener('input', (e) => {
        parseWords(e.target.value);
        if (!isHydrating && setsLib) setsLib.markDirty();
    });
}

function setMode(mode, preserveTimer = false) {
    gameMode = mode;
    const btnClassic = document.getElementById('btn-mode-classic');
    const btnSingle = document.getElementById('btn-mode-single');
    const timeInput = document.getElementById('time-input');

    btnClassic.classList.remove('mode-button-active');
    btnSingle.classList.remove('mode-button-active');

    if (mode === 'classic') {
        btnClassic.classList.add('mode-button-active');
        if (!preserveTimer) {
            timeInput.value = 60;
        }
    } else {
        btnSingle.classList.add('mode-button-active');
        if (!preserveTimer) {
            timeInput.value = 15;
        }
    }
    if (!preserveTimer && !isHydrating && setsLib) setsLib.markDirty();
}

function parseWords(text) {
    words = String(text || '').split(/[\n,]+/).map(w => w.trim()).filter(w => w.length > 0);
    document.getElementById('word-count-display').innerText = words.length;
}

function saveWords() {
    const content = document.getElementById('word-input').value.trim();
    parseWords(content);
    if (!isHydrating && setsLib) setsLib.markDirty();
    toggleWords();
}

function loadDefault(type) {
    const currentInput = document.getElementById('word-input').value.split(/[\n,]+/).map(w => w.trim()).filter(w => w.length > 0).join(', ');
    const lastSavedContent = words.join(', ');
    if (currentInput !== lastSavedContent) {
        pendingDefaultLoadType = type;
        toggleOverwriteModal(true);
    } else {
        confirmLoadDefault(type);
    }
}

function confirmLoadDefault(type = pendingDefaultLoadType) {
    if (!type) return;
    const name = type === 'easy' ? 'Default (Easy)' : 'Default (Hard)';
    selectList(name);
    pendingDefaultLoadType = null;
    toggleOverwriteModal(false);
}

function toggleOverwriteModal(show) {
    const modal = document.getElementById('modal-overwrite-warning');
    if (show === true) modal.classList.remove('hidden');
    else {
        modal.classList.add('hidden');
        pendingDefaultLoadType = null;
    }
}

function shuffle(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

async function startGame() {
    if (words.length === 0) {
        await showAlertModal("Please add some words first!", {
            title: 'Words Required',
            icon: 'alert-circle',
            iconColor: 'orange'
        });
        toggleWords();
        return;
    }
    Audio.init();
    gameWords = shuffle([...words]);
    currentWordIndex = 0;
    score = 0;
    passed = 0;
    initialTime = parseInt(document.getElementById('time-input').value) || 60;
    timeLeft = initialTime;
    isIntermission = false;

    document.getElementById('score-display').innerText = '0';
    document.getElementById('score-display-mobile').innerText = '0';

    // FIX: Ensure result view is hidden if restarting from there
    document.getElementById('view-result').classList.remove('view-visible');
    document.getElementById('view-result').classList.add('view-hidden');

    switchView('view-setup', 'view-game');
    document.getElementById('mode-badge').innerText = gameMode === 'classic' ? 'Classic Run' : 'Quick Fire';
    document.getElementById('bg-pulse').className = "absolute inset-0 z-0 transition-colors duration-200 pointer-events-none";

    document.getElementById('controls-standard').classList.remove('hidden');
    document.getElementById('controls-intermission').classList.add('hidden');
    document.getElementById('word-card').style.backgroundColor = 'var(--surface-card)';
    document.getElementById('current-word').style.color = 'var(--text-primary)';
    document.getElementById('feedback-icon').classList.add('hidden');

    showNextWord();
    startTimer();
}

function switchView(fromId, toId) {
    const fromEl = document.getElementById(fromId);
    const toEl = document.getElementById(toId);
    fromEl.classList.remove('view-visible');
    fromEl.classList.add('view-hidden');
    toEl.classList.remove('view-hidden');
    toEl.classList.add('view-visible');
}

function startTimer() {
    if (timerInterval) clearInterval(timerInterval);
    const bar = document.getElementById('timer-bar');
    const text = document.getElementById('timer-text');
    text.innerText = timeLeft + 's';
    bar.style.transition = 'none';
    bar.style.width = '100%';
    bar.style.backgroundColor = 'var(--color-green)';
    void bar.offsetWidth;
    bar.style.transition = `width 1s linear, background-color 0.5s ease`;

    timerInterval = setInterval(() => {
        if (isIntermission) return;
        timeLeft--;
        text.innerText = timeLeft + 's';
        const pct = (timeLeft / initialTime) * 100;
        bar.style.width = `${pct}%`;

        if (timeLeft <= 5) {
            bar.style.backgroundColor = 'var(--color-pink)';
            Audio.playTick("C5");
            const bg = document.getElementById('bg-pulse');
            bg.className = "absolute inset-0 z-0 bg-brand-pink/10 pointer-events-none transition-colors duration-100";
            setTimeout(() => bg.className = "absolute inset-0 z-0 bg-transparent pointer-events-none transition-colors duration-100", 250);
        } else if (pct < 50) bar.style.backgroundColor = 'var(--color-orange)';

        if (timeLeft <= 0) {
            if (gameMode === 'classic') endGame();
            else startIntermission('timeout');
        }
    }, 1000);
}

function showNextWord() {
    if (currentWordIndex >= gameWords.length) {
        gameWords = shuffle([...words]);
        currentWordIndex = 0;
    }
    const wordEl = document.getElementById('current-word');
    const cardEl = document.getElementById('word-card');
    const iconEl = document.getElementById('feedback-icon');

    cardEl.style.backgroundColor = 'var(--surface-card)';
    wordEl.style.color = 'var(--text-primary)';
    iconEl.classList.add('hidden');
    iconEl.innerHTML = '';

    cardEl.classList.remove('pop-in');
    void cardEl.offsetWidth;
    cardEl.classList.add('pop-in');

    const rot = (Math.random() * 6 - 3).toFixed(1);
    cardEl.style.transform = `rotate(${rot}deg)`;

    const word = gameWords[currentWordIndex];
    wordEl.innerText = word;

    if (word.length > 12) wordEl.style.fontSize = "clamp(2rem, 6vw, 4rem)";
    else if (word.length > 7) wordEl.style.fontSize = "clamp(3rem, 9vw, 6rem)";
    else wordEl.style.fontSize = "clamp(4rem, 12vw, 8rem)";
}

function startIntermission(result) {
    isIntermission = true;
    clearInterval(timerInterval);
    document.getElementById('controls-standard').classList.add('hidden');
    document.getElementById('controls-intermission').classList.remove('hidden');

    const cardEl = document.getElementById('word-card');
    const wordEl = document.getElementById('current-word');
    const iconEl = document.getElementById('feedback-icon');
    iconEl.classList.remove('hidden');

    const isDark = document.documentElement.classList.contains('dark');
    if (result === 'correct') {
        cardEl.style.backgroundColor = isDark ? '#064e3b' : '#dcfce7';
        wordEl.innerText = "CORRECT!";
        wordEl.style.color = '#10b981';
        wordEl.style.fontSize = "4rem";
        iconEl.innerHTML = '<i data-lucide="check-circle" class="w-16 h-16 text-brand-green"></i>';
        Audio.playCorrect();
    } else {
        cardEl.style.backgroundColor = isDark ? '#7f1d1d' : '#fee2e2';
        wordEl.innerText = "TIME'S UP!";
        wordEl.style.color = '#ef4444';
        wordEl.style.fontSize = "4rem";
        iconEl.innerHTML = '<i data-lucide="clock" class="w-16 h-16 text-brand-pink"></i>';
        Audio.playPass();
        passed++;
        currentWordIndex++;
    }
    lucide.createIcons();
}

function resumeQuickFire() {
    isIntermission = false;
    document.getElementById('controls-standard').classList.remove('hidden');
    document.getElementById('controls-intermission').classList.add('hidden');
    timeLeft = initialTime;
    document.getElementById('timer-text').innerText = timeLeft + 's';
    showNextWord();
    startTimer();
}

function handleCorrect() {
    score++;
    currentWordIndex++;
    document.getElementById('score-display').innerText = score;
    document.getElementById('score-display-mobile').innerText = score;
    if (gameMode === 'single') startIntermission('correct');
    else {
        Audio.playCorrect();
        const bg = document.getElementById('bg-pulse');
        bg.className = "absolute inset-0 z-0 bg-brand-green/20 pointer-events-none transition-colors duration-200";
        setTimeout(() => bg.className = "absolute inset-0 z-0 bg-transparent pointer-events-none transition-colors duration-200", 200);
        showNextWord();
    }
}

function handlePass() {
    passed++;
    currentWordIndex++;
    Audio.playPass();
    const bg = document.getElementById('bg-pulse');
    bg.className = "absolute inset-0 z-0 bg-brand-orange/20 pointer-events-none transition-colors duration-200";
    setTimeout(() => bg.className = "absolute inset-0 z-0 bg-transparent pointer-events-none transition-colors duration-200", 200);
    showNextWord();
}

function endGame() {
    clearInterval(timerInterval);
    Audio.playEnd();
    switchView('view-game', 'view-result');
    animateValue("final-score", 0, score, 1000);
    animateValue("final-correct", 0, score, 1000);
    animateValue("final-passed", 0, passed, 1000);
    if (score > 0) {
        const duration = 3000;
        const end = Date.now() + duration;
        (function frame() {
            confetti({ particleCount: 5, angle: 60, spread: 55, origin: { x: 0 }, colors: ['#00d063', '#1ea7fd'] });
            confetti({ particleCount: 5, angle: 120, spread: 55, origin: { x: 1 }, colors: ['#ff4785', '#ff7e33'] });
            if (Date.now() < end) requestAnimationFrame(frame);
        }());
    }
}

function animateValue(id, start, end, duration) {
    if (start === end) { document.getElementById(id).innerHTML = end; return; }
    const range = end - start;
    let current = start;
    const increment = end > start ? 1 : -1;
    const stepTime = Math.abs(Math.floor(duration / range));
    const obj = document.getElementById(id);
    const timer = setInterval(function () {
        current += increment;
        obj.innerHTML = current;
        if (current == end) clearInterval(timer);
    }, stepTime);
}

function toggleExitModal() {
    const m = document.getElementById('modal-confirm');
    m.classList.toggle('hidden');
}

function confirmExit() {
    toggleExitModal();
    isIntermission = false;
    clearInterval(timerInterval);
    switchView('view-game', 'view-setup');
}

function resetGame() {
    switchView('view-result', 'view-setup');
}

function toggleWords() {
    const modal = document.getElementById('modal-words');
    modal.classList.toggle('hidden');
    if (!modal.classList.contains('hidden')) {
        if (setsLib) setsLib.renderBar();
        setTimeout(() => document.getElementById('word-input')?.focus(), 50);
    }
}

document.addEventListener('keydown', (e) => {
    if (document.querySelector('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open')) return;
    const exitModal = document.getElementById('modal-confirm');
    const overwriteModal = document.getElementById('modal-overwrite-warning');

    if (!exitModal.classList.contains('hidden')) {
        if (e.key === 'Escape') toggleExitModal();
        else if (e.key === 'Enter') confirmExit();
        return;
    }
    if (!overwriteModal.classList.contains('hidden')) {
        if (e.key === 'Escape') toggleOverwriteModal(false);
        else if (e.key === 'Enter') confirmLoadDefault();
        return;
    }

    const wordModal = document.getElementById('modal-words');
    if (!wordModal.classList.contains('hidden')) {
        if (e.key === 'Escape') toggleWords();
        return;
    }

    if (document.getElementById('view-game').classList.contains('view-hidden')) return;

    if (isIntermission) {
        if (e.code === 'Space' || e.code === 'Enter') {
            e.preventDefault();
            resumeQuickFire();
        }
        return;
    }

    if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleCorrect();
    } else if (e.code === 'Backspace' || e.code === 'Delete' || e.key === 'x') {
        handlePass();
    } else if (e.key === 'Escape') {
        toggleExitModal();
    }
});

window.onload = init;