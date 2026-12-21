// --- DATA & CONFIG ---
const DEFAULT_WORDS_EASY = "Apple, Banana, Cat, Dog, Elephant, Fish, Guitar, House, Ice Cream, Jacket, Kite, Lion, Moon, Nose, Orange, Pizza, Queen, Robot, Sun, Tree, Umbrella, Violin, Water, X-ray, Yo-yo, Zebra, Ball, Car, Door, Egg, Frog, Hat, Key, Lamp, Mouse, Pen, Ring, Star, Train, Van";
const DEFAULT_WORDS_HARD = "Astronaut, Bacteria, Calendar, Dinosaur, Eclipse, Fossil, Gravity, Hurricane, Internet, Jungle, Kangaroo, Laboratory, Microscope, Nebula, Oxygen, Pyramid, Quartz, Revolution, Skeleton, Telescope, Universe, Volcano, Weather, Zoology, Architecture, Biography, Chemistry, Democracy, Economy, Geography, History, Literature, Mathematics, Philosophy, Psychology, Technology";
const CUSTOM_LISTS_KEY = 'hotseat_custom_lists';
const ACTIVE_LIST_KEY = 'hotseat_active_list_name';
const QC_MODE_KEY = 'kk_hotseat_mode';
const SFX_KEY = 'kk_hotseat_sfx';

let words = []; // Array of { word: string, hints: string[] }
let gameWords = [];
let currentWordIndex = 0;
let score = 0;
let correctCount = 0;
let passed = 0;
let timeLeft = 60;
let initialTime = 60;
let timerInterval = null;
let soundEnabled = true;
let gameMode = 'classic';
let setupMode = 'quick';
let isIntermission = false;
let isPaused = false;
let passPenalty = false;
let pendingDefaultLoadType = null;
let setsLib = null;
let bulkImporter = null;
let isHydrating = false;

// Team Battle state
let teamMode = false;
let teamCount = 2;
let teams = [
    { name: 'Team 1', score: 0 },
    { name: 'Team 2', score: 0 },
    { name: 'Team 3', score: 0 },
    { name: 'Team 4', score: 0 }
];
let activeTeamIndex = 0;

// Round history & undo stack
let roundHistory = []; // { word, status: 'correct' | 'passed' | 'timeout' }
let actionStack = [];  // { prevIndex, prevScore, prevCorrect, prevPassed, historyLen }

// --- THEME & SFX ---
function initTheme() {
    if (window.KlassKitTheme) {
        window.KlassKitTheme.applyMode();
    }
}

function toggleTheme() {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('theme_hot-seat', isDark ? 'dark' : 'light');
}

function updateSfxIcons() {
    const iconName = soundEnabled ? 'volume-2' : 'volume-x';
    const colorClass = soundEnabled ? 'text-green-ink' : 'text-pink-ink';
    const el = document.getElementById('sfx-icon-slot');
    if (el) {
        el.innerHTML = `<i data-lucide="${iconName}" class="w-5 h-5 ${colorClass}"></i>`;
    }
    if (window.lucide) lucide.createIcons();
}

function toggleSfx() {
    soundEnabled = !soundEnabled;
    localStorage.setItem(SFX_KEY, soundEnabled ? '1' : '0');
    updateSfxIcons();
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
        if (typeof Tone !== 'undefined') {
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
        }
    },
    playCorrect: () => {
        if (!soundEnabled) return;
        Audio.init();
        Audio._poly?.triggerAttackRelease(["C5", "E5", "G5", "C6"], "16n");
    },
    playPass: () => {
        if (!soundEnabled) return;
        Audio.init();
        if (Audio._membrane) {
            Audio._membrane.volume.value = -5;
            Audio._membrane.triggerAttackRelease("G2", "16n");
        }
    },
    playTick: (pitch = "C4") => {
        if (!soundEnabled) return;
        Audio.init();
        if (Audio._membrane) {
            Audio._membrane.volume.value = -15;
            Audio._membrane.triggerAttackRelease(pitch, "32n");
        }
    },
    playEnd: (isWin = false) => {
        if (!soundEnabled) return;
        Audio.init();
        if (isWin) {
            Audio._endPoly?.triggerAttackRelease(["C4", "E4", "G4", "C5", "E5", "G5"], "4n");
        } else {
            Audio._endPoly?.triggerAttackRelease(["C3", "G2", "C2"], "2n");
        }
    }
};

// --- WORD PARSING & SYNC ---
function parseWordEntries(rawText) {
    const raw = String(rawText || '');
    // If newlines exist, split primarily on newlines (and commas when no pipe is on that line)
    const tokens = [];
    raw.split(/\n+/).forEach(line => {
        const trimmedLine = line.trim();
        if (!trimmedLine) return;
        if (trimmedLine.includes('|')) {
            const parts = trimmedLine.split('|');
            const word = parts[0].trim();
            const hints = parts.slice(1).join(' ').split(',').map(h => h.trim()).filter(Boolean);
            if (word) tokens.push({ word, hints });
        } else {
            trimmedLine.split(',').forEach(part => {
                const w = part.trim();
                if (w) tokens.push({ word: w, hints: [] });
            });
        }
    });
    return tokens;
}

function parseWordsList(rawText) {
    return parseWordEntries(rawText).map(e => e.hints.length ? `${e.word} | ${e.hints.join(', ')}` : e.word);
}

function syncWordTextareas(content, sourceId) {
    const mainInput = document.getElementById('word-input');
    const quickInput = document.getElementById('quick-word-input');
    if (sourceId !== 'word-input' && mainInput) mainInput.value = content;
    if (sourceId !== 'quick-word-input' && quickInput) quickInput.value = content;
}

function parseWords(text) {
    words = parseWordEntries(text);
    const count = words.length;
    const countEl = document.getElementById('word-count-display');
    const badgeEl = document.getElementById('word-count-badge');
    const modalCountEl = document.getElementById('modal-word-count');
    if (countEl) countEl.innerText = count;
    if (badgeEl) badgeEl.innerText = `${count} ${count === 1 ? 'word' : 'words'}`;
    if (modalCountEl) modalCountEl.innerText = count;
}

function getHotSeatWorkspace() {
    return {
        content: document.getElementById('word-input')?.value || '',
        gameMode: gameMode || 'classic',
        timer: Number(document.getElementById('time-input')?.value || 60),
        teamMode,
        teamCount,
        teams: teams.map(t => ({ name: t.name, score: t.score })),
        passPenalty,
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
        syncWordTextareas(content);
        parseWords(content);
        if (src.timer && document.getElementById('time-input')) {
            document.getElementById('time-input').value = src.timer;
        }
        if (typeof src.teamMode === 'boolean') {
            teamMode = src.teamMode;
        }
        if (typeof src.teamCount === 'number' && src.teamCount >= 2 && src.teamCount <= 4) {
            teamCount = src.teamCount;
        }
        if (Array.isArray(src.teams) && src.teams.length >= 2) {
            teams = src.teams.slice(0, 4).map((t, i) => ({
                name: String(t?.name || `Team ${i + 1}`),
                score: Number(t?.score) || 0
            }));
            while (teams.length < 4) {
                teams.push({ name: `Team ${teams.length + 1}`, score: 0 });
            }
        }
        if (typeof src.passPenalty === 'boolean') {
            passPenalty = src.passPenalty;
        }
        renderTeamConfig();
        updatePassPenaltyUI();
        setMode(src.gameMode || gameMode || 'classic', true);
    } finally {
        isHydrating = false;
    }
}

function selectList(name) {
    let content = '';
    if (name === 'Default (Easy)') content = DEFAULT_WORDS_EASY;
    else if (name === 'Default (Hard)') content = DEFAULT_WORDS_HARD;

    if (content) {
        syncWordTextareas(content);
        parseWords(content);
        if (setsLib) {
            setsLib.detachActiveSet();
            setsLib.setActive(null, name, true);
            setsLib.markDirty();
        }
    }
}

// --- QUICK / CUSTOM DUAL MODE ---
function setSetupMode(mode) {
    setupMode = mode === 'custom' ? 'custom' : 'quick';
    localStorage.setItem(QC_MODE_KEY, setupMode);

    const quickBtn = document.getElementById('btn-qc-quick');
    const customBtn = document.getElementById('btn-qc-custom');
    const customPanel = document.getElementById('custom-options-panel');

    if (quickBtn && customBtn) {
        const isQuick = setupMode === 'quick';
        quickBtn.setAttribute('aria-selected', isQuick ? 'true' : 'false');
        customBtn.setAttribute('aria-selected', !isQuick ? 'true' : 'false');

        quickBtn.className = isQuick
            ? 'px-3 md:px-4 py-1.5 rounded-lg font-heading font-bold text-xs md:text-sm uppercase tracking-wide transition-all bg-blue text-on-blue shadow-hard-xs flex items-center gap-1.5'
            : 'px-3 md:px-4 py-1.5 rounded-lg font-heading font-bold text-xs md:text-sm uppercase tracking-wide transition-all text-ink-muted hover:text-ink flex items-center gap-1.5';

        customBtn.className = !isQuick
            ? 'px-3 md:px-4 py-1.5 rounded-lg font-heading font-bold text-xs md:text-sm uppercase tracking-wide transition-all bg-blue text-on-blue shadow-hard-xs flex items-center gap-1.5'
            : 'px-3 md:px-4 py-1.5 rounded-lg font-heading font-bold text-xs md:text-sm uppercase tracking-wide transition-all text-ink-muted hover:text-ink flex items-center gap-1.5';
    }

    if (customPanel) {
        customPanel.classList.toggle('hidden', setupMode !== 'custom');
    }
}

// --- TEAM BATTLE & PASS RULE ---
function setTeamMode(enabled) {
    teamMode = !!enabled;
    renderTeamConfig();
    if (!isHydrating && setsLib) setsLib.markDirty();
}

function setTeamCount(count) {
    teamCount = Math.min(4, Math.max(2, Number(count) || 2));
    if (activeTeamIndex >= teamCount) activeTeamIndex = 0;
    renderTeamConfig();
    if (!isHydrating && setsLib) setsLib.markDirty();
}

function renderTeamConfig() {
    const soloBtn = document.getElementById('btn-play-solo');
    const teamsBtn = document.getElementById('btn-play-teams');
    const configBox = document.getElementById('team-config-box');

    if (soloBtn && teamsBtn) {
        soloBtn.classList.toggle('hs-pill-active', !teamMode);
        soloBtn.classList.toggle('text-ink-muted', teamMode);
        teamsBtn.classList.toggle('hs-pill-active', teamMode);
        teamsBtn.classList.toggle('text-ink-muted', !teamMode);
    }
    if (configBox) {
        configBox.classList.toggle('hidden', !teamMode);
    }

    [2, 3, 4].forEach(n => {
        const b = document.getElementById(`btn-teams-${n}`);
        if (b) b.classList.toggle('hs-pill-active', teamCount === n);
    });

    const grid = document.getElementById('team-names-grid');
    if (grid) {
        grid.innerHTML = '';
        for (let i = 0; i < teamCount; i++) {
            const input = document.createElement('input');
            input.type = 'text';
            input.value = teams[i].name;
            input.maxLength = 20;
            input.placeholder = `Team ${i + 1}`;
            input.className = 'w-full rounded-lg border border-line-muted bg-card px-2.5 py-1.5 text-xs font-bold text-ink focus:border-blue outline-none';
            input.addEventListener('input', (e) => {
                teams[i].name = e.target.value.trim() || `Team ${i + 1}`;
                if (!isHydrating && setsLib) setsLib.markDirty();
            });
            grid.appendChild(input);
        }
    }
}

function togglePassPenalty() {
    passPenalty = !passPenalty;
    updatePassPenaltyUI();
    if (!isHydrating && setsLib) setsLib.markDirty();
}

function updatePassPenaltyUI() {
    const label = document.getElementById('pass-rule-label');
    const btn = document.getElementById('btn-pass-penalty');
    if (label) label.innerText = passPenalty ? '-1 Point on Pass' : 'No Penalty';
    if (btn) {
        btn.innerText = passPenalty ? '-1 pt' : '0 pts';
        btn.classList.toggle('bg-pink/15', passPenalty);
        btn.classList.toggle('text-pink-ink', passPenalty);
        btn.classList.toggle('border-pink', passPenalty);
    }
}

function setTimerPreset(sec) {
    const input = document.getElementById('time-input');
    if (input) {
        input.value = sec;
        if (!isHydrating && setsLib) setsLib.markDirty();
    }
}

// --- BULK IMPORT ---
function openBulkImport() {
    if (!bulkImporter && window.KlassKitBulkImport) {
        bulkImporter = window.KlassKitBulkImport.create({
            title: 'AI / Bulk Word Import',
            subtitle: 'Paste a word list or use an AI prompt to generate a classroom pack.',
            accentColor: 'orange',
            unitLabel: 'word',
            unitLabelPlural: 'words',
            placeholder: 'Apple, Banana, Cat\nElephant | trunk, grey, big\nAstronaut | space, rocket',
            template: 'Generate 25 ESL Hot Seat vocabulary words on the topic "[TOPIC]" for [LEVEL] students.\nFormat: one word per line (or comma-separated). Optional: add 2-3 forbidden clue words after a pipe, e.g. "Astronaut | space, rocket, moon".',
            guideItems: [
                'Comma-separated or one word per line',
                'Optional forbidden/clue words after | (e.g. Pizza | cheese, Italy)'
            ],
            parse: (text) => {
                const parsed = parseWordEntries(text);
                return {
                    items: parsed,
                    summary: `${parsed.length} ${parsed.length === 1 ? 'word' : 'words'} ready`
                };
            },
            onImport: (result) => {
                const items = result?.items || [];
                if (!items.length) return;
                const formatted = items.map(e => e.hints.length ? `${e.word} | ${e.hints.join(', ')}` : e.word).join('\n');
                syncWordTextareas(formatted);
                parseWords(formatted);
                if (setsLib) {
                    setsLib.detachActiveSet();
                    setsLib.markDirty();
                }
            }
        });
    }
    bulkImporter?.open();
}

// --- INIT ---
async function init() {
    await requireAuth();

    soundEnabled = localStorage.getItem(SFX_KEY) !== '0';
    updateSfxIcons();

    const savedQc = localStorage.getItem(QC_MODE_KEY);
    setSetupMode(savedQc === 'custom' ? 'custom' : 'quick');

    const wordInput = document.getElementById('word-input');
    if (wordInput && !wordInput.value.trim()) {
        syncWordTextareas(DEFAULT_WORDS_EASY);
    }
    parseWords(wordInput?.value || DEFAULT_WORDS_EASY);
    setMode('classic', true);
    renderTeamConfig();
    updatePassPenaltyUI();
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
                    syncWordTextareas('');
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

    document.getElementById('time-input')?.addEventListener('input', () => {
        if (!isHydrating && setsLib) setsLib.markDirty();
    });

    document.getElementById('word-input')?.addEventListener('input', (e) => {
        syncWordTextareas(e.target.value, 'word-input');
        parseWords(e.target.value);
        if (!isHydrating && setsLib) setsLib.markDirty();
    });

    document.getElementById('quick-word-input')?.addEventListener('input', (e) => {
        syncWordTextareas(e.target.value, 'quick-word-input');
        parseWords(e.target.value);
        if (!isHydrating && setsLib) setsLib.markDirty();
    });

    document.addEventListener('fullscreenchange', updateFullscreenIcon);
}

function setMode(mode, preserveTimer = false) {
    gameMode = mode;
    const btnClassic = document.getElementById('btn-mode-classic');
    const btnSingle = document.getElementById('btn-mode-single');
    const timeInput = document.getElementById('time-input');

    btnClassic?.classList.remove('hs-pill-active');
    btnSingle?.classList.remove('hs-pill-active');

    if (mode === 'classic') {
        btnClassic?.classList.add('hs-pill-active');
        btnClassic?.classList.remove('text-ink-muted');
        btnSingle?.classList.add('text-ink-muted');
        if (!preserveTimer && timeInput) timeInput.value = 60;
    } else {
        btnSingle?.classList.add('hs-pill-active');
        btnSingle?.classList.remove('text-ink-muted');
        btnClassic?.classList.add('text-ink-muted');
        if (!preserveTimer && timeInput) timeInput.value = 15;
    }
    if (!preserveTimer && !isHydrating && setsLib) setsLib.markDirty();
}

function saveWords() {
    const content = document.getElementById('word-input').value.trim();
    syncWordTextareas(content, 'word-input');
    parseWords(content);
    if (!isHydrating && setsLib) setsLib.markDirty();
    toggleWords();
}

function loadDefault(type) {
    const currentText = (document.getElementById('word-input')?.value || '').trim();
    const isDefault = currentText === DEFAULT_WORDS_EASY.trim() || currentText === DEFAULT_WORDS_HARD.trim() || currentText === '';
    if (!isDefault) {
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

// --- GAMEPLAY ---
async function startGame() {
    if (words.length === 0) {
        await showAlertModal("Please add some words before starting!", {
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
    correctCount = 0;
    passed = 0;
    roundHistory = [];
    actionStack = [];
    initialTime = Math.max(5, parseInt(document.getElementById('time-input').value, 10) || 60);
    timeLeft = initialTime;
    isIntermission = false;
    isPaused = false;

    updateScoreUI();
    updateUndoButton();
    updatePauseUI();

    const teamBadge = document.getElementById('active-team-badge');
    if (teamBadge) {
        if (teamMode) {
            teamBadge.innerText = teams[activeTeamIndex]?.name || `Team ${activeTeamIndex + 1}`;
            teamBadge.classList.remove('hidden');
        } else {
            teamBadge.classList.add('hidden');
        }
    }

    // Ensure result view is hidden if restarting from there
    document.getElementById('view-result').classList.remove('view-visible');
    document.getElementById('view-result').classList.add('view-hidden');

    switchView('view-setup', 'view-game');
    document.getElementById('mode-badge').innerText = gameMode === 'classic' ? 'Classic Run' : 'Quick Fire';
    document.getElementById('bg-pulse').className = "absolute inset-0 z-0 transition-colors duration-200 pointer-events-none";

    document.getElementById('controls-standard').classList.remove('hidden');
    document.getElementById('controls-intermission').classList.add('hidden');
    document.getElementById('word-card').style.backgroundColor = '';
    document.getElementById('current-word').style.color = '';
    document.getElementById('feedback-icon').classList.add('hidden');

    showNextWord();
    startTimer();
}

function updateScoreUI() {
    const d = document.getElementById('score-display');
    const m = document.getElementById('score-display-mobile');
    if (d) d.innerText = score;
    if (m) m.innerText = score;
}

function updateUndoButton() {
    const btn = document.getElementById('btn-undo');
    if (btn) btn.disabled = actionStack.length === 0 || isIntermission || isPaused;
}

function switchView(fromId, toId) {
    const fromEl = document.getElementById(fromId);
    const toEl = document.getElementById(toId);
    fromEl.classList.remove('view-visible');
    fromEl.classList.add('view-hidden');
    toEl.classList.remove('view-hidden');
    toEl.classList.add('view-visible');

    const inGame = toId === 'view-game';
    document.getElementById('hs-qc-pill')?.classList.toggle('hidden', inGame);
    document.getElementById('game-hud-center')?.classList.toggle('hidden', !inGame);
    document.getElementById('game-hud-center')?.classList.toggle('flex', inGame);
    document.getElementById('mode-badge')?.classList.toggle('hidden', !inGame);
    document.getElementById('btn-undo')?.classList.toggle('hidden', !inGame);
    document.getElementById('btn-undo')?.classList.toggle('flex', inGame);
    document.getElementById('btn-pause')?.classList.toggle('hidden', !inGame);
    document.getElementById('btn-pause')?.classList.toggle('flex', inGame);
    document.getElementById('exitBtn')?.classList.toggle('hidden', !inGame);
}

function startTimer() {
    if (timerInterval) clearInterval(timerInterval);
    const bar = document.getElementById('timer-bar');
    const text = document.getElementById('timer-text');
    text.innerText = timeLeft + 's';
    bar.style.transition = 'none';
    bar.style.width = `${Math.max(0, (timeLeft / initialTime) * 100)}%`;
    bar.style.backgroundColor = 'rgb(var(--color-green-rgb))';
    void bar.offsetWidth;
    bar.style.transition = 'width 1s linear, background-color 0.4s ease';

    timerInterval = setInterval(() => {
        if (isIntermission || isPaused) return;
        timeLeft--;
        text.innerText = timeLeft + 's';
        const pct = (timeLeft / initialTime) * 100;
        bar.style.width = `${Math.max(0, pct)}%`;

        if (timeLeft <= 5 && timeLeft > 0) {
            bar.style.backgroundColor = 'rgb(var(--color-pink-rgb))';
            Audio.playTick("C5");
            const bg = document.getElementById('bg-pulse');
            bg.className = "absolute inset-0 z-0 bg-pink/15 pointer-events-none transition-colors duration-100";
            setTimeout(() => bg.className = "absolute inset-0 z-0 bg-transparent pointer-events-none transition-colors duration-100", 250);
        } else if (pct < 50 && timeLeft > 5) {
            bar.style.backgroundColor = 'rgb(var(--color-orange-rgb))';
        }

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
    const hintsEl = document.getElementById('word-hints');

    cardEl.style.backgroundColor = '';
    wordEl.style.color = '';
    iconEl.classList.add('hidden');
    iconEl.innerHTML = '';

    cardEl.classList.remove('pop-in');
    void cardEl.offsetWidth;
    cardEl.classList.add('pop-in');

    const rot = (Math.random() * 4 - 2).toFixed(1);
    cardEl.style.transform = `rotate(${rot}deg)`;

    const entry = gameWords[currentWordIndex] || { word: 'WORD', hints: [] };
    wordEl.innerText = entry.word;

    if (entry.word.length > 14) wordEl.style.fontSize = "clamp(2.5rem, 6.5vw, 4.75rem)";
    else if (entry.word.length > 8) wordEl.style.fontSize = "clamp(3.5rem, 10vw, 6.75rem)";
    else wordEl.style.fontSize = "clamp(4.5rem, 13vw, 9rem)";

    if (hintsEl) {
        if (entry.hints && entry.hints.length > 0) {
            hintsEl.innerHTML = entry.hints.map(h =>
                `<span class="px-3 py-1 rounded-full bg-surface-muted border-2 border-line-muted text-xs sm:text-sm font-extrabold text-ink-muted uppercase tracking-wide">${escapeHtml(h)}</span>`
            ).join('');
            hintsEl.classList.remove('hidden');
        } else {
            hintsEl.innerHTML = '';
            hintsEl.classList.add('hidden');
        }
    }
}

function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function startIntermission(result) {
    isIntermission = true;
    clearInterval(timerInterval);
    updateUndoButton();
    document.getElementById('controls-standard').classList.add('hidden');
    document.getElementById('controls-intermission').classList.remove('hidden');

    const cardEl = document.getElementById('word-card');
    const wordEl = document.getElementById('current-word');
    const iconEl = document.getElementById('feedback-icon');
    const hintsEl = document.getElementById('word-hints');
    if (hintsEl) hintsEl.classList.add('hidden');
    iconEl.classList.remove('hidden');

    if (result === 'correct') {
        cardEl.style.backgroundColor = 'rgba(var(--color-green-rgb), 0.18)';
        wordEl.innerText = "CORRECT!";
        wordEl.style.color = 'rgb(var(--green-ink-rgb))';
        wordEl.style.fontSize = "clamp(2.5rem, 7vw, 4.5rem)";
        iconEl.innerHTML = '<i data-lucide="check-circle" class="w-14 h-14 text-green-ink"></i>';
        Audio.playCorrect();
    } else {
        const currentEntry = gameWords[currentWordIndex];
        if (currentEntry) {
            roundHistory.push({ word: currentEntry.word, status: 'timeout' });
        }
        cardEl.style.backgroundColor = 'rgba(var(--color-pink-rgb), 0.18)';
        wordEl.innerText = "TIME'S UP!";
        wordEl.style.color = 'rgb(var(--pink-ink-rgb))';
        wordEl.style.fontSize = "clamp(2.5rem, 7vw, 4.5rem)";
        iconEl.innerHTML = '<i data-lucide="clock" class="w-14 h-14 text-pink-ink"></i>';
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
    updateUndoButton();
    showNextWord();
    startTimer();
}

function handleCorrect() {
    if (isPaused || isIntermission) return;
    actionStack.push({
        prevIndex: currentWordIndex,
        prevScore: score,
        prevCorrect: correctCount,
        prevPassed: passed,
        historyLen: roundHistory.length
    });
    const entry = gameWords[currentWordIndex];
    if (entry) roundHistory.push({ word: entry.word, status: 'correct' });

    score++;
    correctCount++;
    currentWordIndex++;
    updateScoreUI();
    updateUndoButton();

    if (gameMode === 'single') {
        startIntermission('correct');
    } else {
        Audio.playCorrect();
        const bg = document.getElementById('bg-pulse');
        bg.className = "absolute inset-0 z-0 bg-green/20 pointer-events-none transition-colors duration-200";
        setTimeout(() => bg.className = "absolute inset-0 z-0 bg-transparent pointer-events-none transition-colors duration-200", 200);
        showNextWord();
    }
}

function handlePass() {
    if (isPaused || isIntermission) return;
    actionStack.push({
        prevIndex: currentWordIndex,
        prevScore: score,
        prevCorrect: correctCount,
        prevPassed: passed,
        historyLen: roundHistory.length
    });
    const entry = gameWords[currentWordIndex];
    if (entry) roundHistory.push({ word: entry.word, status: 'passed' });

    if (passPenalty) {
        score = Math.max(0, score - 1);
    }
    passed++;
    currentWordIndex++;
    updateScoreUI();
    updateUndoButton();
    Audio.playPass();

    const bg = document.getElementById('bg-pulse');
    bg.className = "absolute inset-0 z-0 bg-orange/20 pointer-events-none transition-colors duration-200";
    setTimeout(() => bg.className = "absolute inset-0 z-0 bg-transparent pointer-events-none transition-colors duration-200", 200);
    showNextWord();
}

function undoLastAction() {
    if (isPaused || isIntermission || actionStack.length === 0) return;
    const prev = actionStack.pop();
    currentWordIndex = prev.prevIndex;
    score = prev.prevScore;
    correctCount = prev.prevCorrect;
    passed = prev.prevPassed;
    roundHistory.length = prev.historyLen;
    updateScoreUI();
    updateUndoButton();
    showNextWord();
}

function togglePause() {
    if (isIntermission || document.getElementById('view-game').classList.contains('view-hidden')) return;
    isPaused = !isPaused;
    updatePauseUI();
    updateUndoButton();
}

function updatePauseUI() {
    const overlay = document.getElementById('pause-overlay');
    const iconSlot = document.getElementById('pause-icon-slot');
    if (overlay) overlay.classList.toggle('hidden', !isPaused);
    if (iconSlot) {
        iconSlot.innerHTML = isPaused
            ? '<i data-lucide="play" class="w-4 h-4 text-green-ink fill-current"></i>'
            : '<i data-lucide="pause" class="w-4 h-4"></i>';
    }
    if (window.lucide) lucide.createIcons();
}

function toggleFullscreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
        document.exitFullscreen?.().catch(() => {});
    }
}

function updateFullscreenIcon() {
    const slot = document.getElementById('fullscreen-icon-slot');
    if (!slot) return;
    const isFs = !!document.fullscreenElement;
    slot.innerHTML = isFs
        ? '<i data-lucide="minimize-2" class="w-4 h-4"></i>'
        : '<i data-lucide="maximize-2" class="w-4 h-4"></i>';
    if (window.lucide) lucide.createIcons();
}

function endGame() {
    clearInterval(timerInterval);
    isPaused = false;
    updatePauseUI();
    Audio.playEnd(score > 0);

    // Record team score if Team Battle is active
    if (teamMode && teams[activeTeamIndex]) {
        teams[activeTeamIndex].score += score;
    }

    switchView('view-game', 'view-result');

    const titleEl = document.getElementById('result-title');
    const subEl = document.getElementById('result-subtitle');
    if (teamMode) {
        const tName = teams[activeTeamIndex]?.name || `Team ${activeTeamIndex + 1}`;
        if (titleEl) titleEl.innerText = `${tName.toUpperCase()} FINISHED!`;
        if (subEl) subEl.innerText = score > 0 ? 'Points added to team total!' : 'Better luck next turn!';
    } else {
        if (titleEl) titleEl.innerText = "TIME'S UP!";
        if (subEl) subEl.innerText = score > 0 ? 'Great Job!' : 'Ready for another try!';
    }

    animateValue("final-score", 0, score, 700);
    animateValue("final-correct", 0, correctCount, 700);
    animateValue("final-passed", 0, passed, 700);

    renderTeamStandings();
    renderRoundReview();

    if (score > 0 && typeof confetti === 'function') {
        const duration = 2200;
        const end = Date.now() + duration;
        (function frame() {
            confetti({ particleCount: 4, angle: 60, spread: 55, origin: { x: 0 }, colors: ['#00d063', '#1ea7fd'] });
            confetti({ particleCount: 4, angle: 120, spread: 55, origin: { x: 1 }, colors: ['#ff4785', '#ff7e33'] });
            if (Date.now() < end) requestAnimationFrame(frame);
        }());
    }
}

function renderTeamStandings() {
    const wrap = document.getElementById('team-standings');
    const grid = document.getElementById('team-standings-grid');
    const nextBtn = document.getElementById('btn-next-team');
    const playAgainBtn = document.getElementById('btn-play-again');

    if (!teamMode) {
        wrap?.classList.add('hidden');
        nextBtn?.classList.add('hidden');
        playAgainBtn?.classList.remove('hidden');
        return;
    }

    wrap?.classList.remove('hidden');
    nextBtn?.classList.remove('hidden');
    playAgainBtn?.classList.add('hidden');

    const nextIdx = (activeTeamIndex + 1) % teamCount;
    const nextName = teams[nextIdx]?.name || `Team ${nextIdx + 1}`;
    if (nextBtn) nextBtn.innerText = `NEXT: ${nextName.toUpperCase()}`;

    if (grid) {
        const activeTeams = teams.slice(0, teamCount);
        const maxScore = Math.max(...activeTeams.map(t => t.score));
        grid.innerHTML = activeTeams.map((t, idx) => {
            const isLeader = maxScore > 0 && t.score === maxScore;
            const isCurrent = idx === activeTeamIndex;
            return `
                <div class="flex items-center justify-between px-3 py-2 rounded-xl border-2 ${isCurrent ? 'border-blue bg-blue/10' : 'border-line-muted bg-card'}">
                    <span class="text-xs font-extrabold text-ink truncate">${escapeHtml(t.name)} ${isLeader ? '👑' : ''}</span>
                    <span class="font-heading text-lg text-ink ml-2">${t.score}</span>
                </div>
            `;
        }).join('');
    }
}

function nextTeamTurn() {
    activeTeamIndex = (activeTeamIndex + 1) % teamCount;
    startGame();
}

function resetTeamScores() {
    teams.forEach(t => { t.score = 0; });
    activeTeamIndex = 0;
    renderTeamStandings();
}

function renderRoundReview() {
    const listEl = document.getElementById('round-review-list');
    const wrapEl = document.getElementById('round-review-wrap');
    if (!listEl || !wrapEl) return;

    if (roundHistory.length === 0) {
        wrapEl.classList.add('hidden');
        return;
    }
    wrapEl.classList.remove('hidden');
    listEl.innerHTML = roundHistory.map(item => {
        const isOk = item.status === 'correct';
        const cls = isOk
            ? 'bg-green/15 border-green text-green-ink'
            : 'bg-pink/15 border-pink text-pink-ink';
        const icon = isOk ? '✓' : '✕';
        return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-bold ${cls}"><span>${icon}</span><span>${escapeHtml(item.word)}</span></span>`;
    }).join('');
}

function animateValue(id, start, end, duration) {
    const obj = document.getElementById(id);
    if (!obj) return;
    if (start === end) {
        obj.innerText = end;
        return;
    }
    const range = end - start;
    let current = start;
    const increment = end > start ? 1 : -1;
    const stepTime = Math.max(16, Math.abs(Math.floor(duration / range)));
    const timer = setInterval(() => {
        current += increment;
        obj.innerText = current;
        if (current === end) clearInterval(timer);
    }, stepTime);
}

function toggleExitModal() {
    const m = document.getElementById('modal-confirm');
    m.classList.toggle('hidden');
}

function confirmExit() {
    toggleExitModal();
    isIntermission = false;
    isPaused = false;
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
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
        if (e.key === 'Escape') {
            const wordModal = document.getElementById('modal-words');
            if (wordModal && !wordModal.classList.contains('hidden')) toggleWords();
        }
        return;
    }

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

    if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        togglePause();
        return;
    }
    if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
        return;
    }

    if (isPaused) {
        if (e.key === 'Escape') toggleExitModal();
        return;
    }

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
    } else if (e.code === 'Backspace' || e.code === 'Delete' || e.key === 'x' || e.key === 'X') {
        handlePass();
    } else if (e.key === 'Escape') {
        toggleExitModal();
    }
});

window.onload = () => {
    init();
    const IS_SV_PLAYER = new URLSearchParams(location.search).has('player') || new URLSearchParams(location.search).has('sv');
    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('hotseat-sync') : null;
    if (!bc) return;
    let raf = null;
    const pushSnapshot = () => {
        if (IS_SV_PLAYER) return;
        const card = document.getElementById('word-card');
        if (!card) return;
        const viewGame = document.getElementById('view-game');
        const inGame = viewGame ? !viewGame.classList.contains('hidden') : false;
        const timerBar = document.getElementById('timer-bar');
        try {
            bc.postMessage({
                type: 'stage-snapshot',
                inGame,
                cardHtml: card.innerHTML,
                timerStyle: timerBar ? timerBar.getAttribute('style') || '' : ''
            });
        } catch (_) {}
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
            document.getElementById('view-setup')?.classList.add('hidden');
            document.getElementById('view-game')?.classList.remove('hidden');
            const card = document.getElementById('word-card');
            if (card && typeof d.cardHtml === 'string') card.innerHTML = d.cardHtml;
            const timerBar = document.getElementById('timer-bar');
            if (timerBar && d.timerStyle) timerBar.setAttribute('style', d.timerStyle);
        };
        const ping = () => { try { bc.postMessage({ type: 'player-ready' }); } catch (_) {} };
        ping();
        retryId = setInterval(ping, 700);
    } else {
        bc.onmessage = (evt) => { if (evt.data?.type === 'player-ready') pushSnapshot(); };
        const watch = document.getElementById('view-game') || document.body;
        if (watch && typeof MutationObserver !== 'undefined') {
            new MutationObserver(schedulePush).observe(watch, { childList: true, subtree: true, attributes: true, characterData: true });
        }
        document.querySelector('[data-kk-sv-broadcast]')?.addEventListener('click', () => setTimeout(pushSnapshot, 250));
    }
};
