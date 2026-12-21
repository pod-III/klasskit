(() => {
    'use strict';

    /* =========================================================================
       CONSTANTS & LOOKUP TABLES
    ========================================================================= */
    const TOOL_KEY = 'mystery_tiles';
    const THEME_STORAGE_KEY = 'theme_mystery-tiles';
    const SOUND_STORAGE_KEY = 'sound_mystery-tiles';
    const MODE_STORAGE_KEY = 'kk_mystery-tiles_mode';
    const DRAFT_STORAGE_KEY = 'klasskit_mystery_tiles_draft_v1';
    const SETS_STORAGE_KEY = 'klasskit_mystery_tiles_sets_v1';
    const MAX_UNDO_HISTORY = 15;
    const BROADCAST_CHANNEL = 'mystery-tiles-sync';
    const IS_PLAYER_WINDOW = new URLSearchParams(location.search).has('player');
    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(BROADCAST_CHANNEL) : null;

    let broadcastRafId = null;
    let resizeRafId = null;
    let draftSaveTimerId = null;
    let luckyPickTimerId = null;
    let isPickingLuckyTile = false;
    let gridResizeObserver = null;

    // Distinct team swatch colors (kept consistent across themes so teams stay distinguishable)
    const TEAM_PALETTE = [
        { name: 'Pink',   bg: '#ff4785', text: '#ffffff' },
        { name: 'Orange', bg: '#ff7e33', text: '#0f172a' },
        { name: 'Green',  bg: '#00d063', text: '#0f172a' },
        { name: 'Blue',   bg: '#1ea7fd', text: '#ffffff' },
        { name: 'Purple', bg: '#a855f7', text: '#ffffff' },
        { name: 'Yellow', bg: '#facc15', text: '#0f172a' }
    ];

    const TRAPS = [
        { id: 'lose',    icon: 'bomb',          name: 'Bomb!',       short: 'Bomb (-P)',  desc: P => `Lose ${P} points (min 0).` },
        { id: 'half',    icon: 'scissors',      name: 'Snip snip!',  short: 'Snip (½)',   desc: () => 'Lose half of your points!' },
        { id: 'skip',    icon: 'pause',         name: 'Frozen!',     short: 'Frozen',     desc: () => 'Skip your next turn.' },
        { id: 'give',    icon: 'send',          name: 'Generous!',   short: 'Give P',     desc: P => `Give up to ${P} points to a chosen team.`, target: true },
        { id: 'charity', icon: 'users',         name: 'Freebies!',   short: 'Others +P',  desc: P => `Every other team gains +${P} points!` },
        { id: 'last',    icon: 'trending-down', name: 'Slip!',       short: 'Swap Last',  desc: () => 'Swap scores with the lowest-scoring team!' },
        { id: 'wipe',    icon: 'flame',         name: 'Disaster!',   short: 'Reset to 0', desc: () => 'Oh no! Your score resets to 0!' }
    ];

    const GIFTS = [
        { id: 'bonus',   icon: 'star',             name: 'Bonus!',         short: 'Bonus (2×P)',   desc: P => `Gain ${P * 2} bonus points!` },
        { id: 'jackpot', icon: 'gem',              name: 'Jackpot!',       short: 'Jackpot (3×P)', desc: P => `Huge win! Gain ${P * 3} bonus points!` },
        { id: 'double',  icon: 'zap',              name: 'Double up!',     short: 'Double (×2)',   desc: () => 'Your score is doubled!' },
        { id: 'steal',   icon: 'hand',             name: 'Sneaky!',        short: 'Steal P',       desc: P => `Steal up to ${P} points from a team.`, target: true },
        { id: 'swap',    icon: 'arrow-left-right', name: 'Switcheroo!',    short: 'Swap Scores',   desc: () => 'Swap total scores with a chosen team.', target: true },
        { id: 'party',   icon: 'party-popper',     name: 'Group hug!',     short: 'All +P',        desc: P => `Celebration! Every team gains +${P} points!` },
        { id: 'lead',    icon: 'crown',            name: 'Take the lead!', short: 'Take Lead',     desc: P => `Swap with #1 (or +${P} if already #1)!` },
        { id: 'extra',   icon: 'repeat',           name: 'Go again!',      short: 'Go Again',      desc: () => 'Take an extra turn right away!' }
    ];

    const TRAP_BY_ID = new Map(TRAPS.map(t => [t.id, t]));
    const GIFT_BY_ID = new Map(GIFTS.map(g => [g.id, g]));

    const QUICK_TRAPS = ['lose', 'skip'];
    const QUICK_GIFTS = ['bonus', 'extra'];
    const QUICK_SIZE_PLANS = {
        '12': { targetTiles: 12, minEach: 1, maxEach: 2 },
        '16': { targetTiles: 16, minEach: 2, maxEach: 3 },
        '18': { targetTiles: 18, minEach: 2, maxEach: 3 },
        '24': { targetTiles: 24, minEach: 3, maxEach: 4 }
    };

    const TEAM_COL_MAP = {
        2: 'grid-cols-2',
        3: 'grid-cols-3',
        4: 'grid-cols-2 md:grid-cols-4',
        5: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5',
        6: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
    };

    const TILE_OUTCOME_ICONS = {
        right: 'check',
        wrong: 'x',
        trap: 'bomb',
        gift: 'gift'
    };

    const MODAL_META = {
        q:    { icon: 'help-circle', title: 'Question', headerCls: 'bg-blue text-on-blue' },
        trap: { icon: 'skull',       title: 'Trap!',    headerCls: 'bg-pink text-on-pink' },
        gift: { icon: 'gift',        title: 'Gift!',    headerCls: 'bg-green text-on-green' }
    };

    const TOAST_TYPE_FALLBACK_CLS = {
        success: 'bg-green text-on-green',
        error:   'bg-pink text-on-pink',
        warning: 'bg-orange text-on-orange',
        info:    'bg-blue text-on-blue'
    };

    const FALLBACK_DEFAULT_Q = [
        { q: 'What is the past tense of "go"?', a: 'went' },
        { q: 'What is the opposite of "expensive"?', a: 'cheap' },
        { q: 'Complete: She ___ (not like) pizza.', a: 'doesn’t like' },
        { q: 'Spell the place where you borrow books.', a: 'library' },
        { q: 'What is the plural of "child"?', a: 'children' },
        { q: 'What do you say when you meet someone for the first time?', a: 'Nice to meet you!' },
        { q: 'Choose: There is / There are ___ two cats.', a: 'There are' },
        { q: 'Unscramble: school / to / goes / she', a: 'She goes to school.' },
        { q: 'What is the past participle of "eat"?', a: 'eaten' },
        { q: 'Complete: I have lived here ___ 2020.', a: 'since' },
        { q: 'Name three red fruits.', a: 'apple, strawberry, cherry...' },
        { q: 'Make a sentence with "because".', a: '(any correct sentence)' }
    ];

    /* =========================================================================
       SOUND ENGINE (Lazy Web Audio Synth)
    ========================================================================= */
    const SoundEngine = (() => {
        let ctx = null;
        let muted = localStorage.getItem(SOUND_STORAGE_KEY) === 'muted';

        function getCtx() {
            if (muted) return null;
            if (!ctx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) ctx = new AudioCtx();
            }
            if (ctx && ctx.state === 'suspended') {
                ctx.resume().catch(() => {});
            }
            return ctx;
        }

        function tone(freq, duration, type = 'sine', gainVal = 0.14, delay = 0) {
            const ac = getCtx();
            if (!ac) return;
            const now = ac.currentTime + delay;
            const osc = ac.createOscillator();
            const gain = ac.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, now);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
            osc.connect(gain);
            gain.connect(ac.destination);
            osc.start(now);
            osc.stop(now + duration + 0.02);
        }

        return {
            isMuted: () => muted,
            toggleMute: () => {
                muted = !muted;
                localStorage.setItem(SOUND_STORAGE_KEY, muted ? 'muted' : 'active');
                return muted;
            },
            click: () => tone(540, 0.06, 'triangle', 0.1),
            hop: () => tone(680, 0.04, 'triangle', 0.06),
            openQuestion: () => {
                tone(440, 0.09, 'triangle', 0.12, 0);
                tone(587.33, 0.12, 'triangle', 0.12, 0.06);
            },
            correct: () => {
                tone(523.25, 0.11, 'triangle', 0.16, 0);
                tone(659.25, 0.11, 'triangle', 0.16, 0.08);
                tone(783.99, 0.22, 'triangle', 0.18, 0.16);
            },
            wrong: () => {
                tone(260, 0.16, 'sawtooth', 0.09, 0);
                tone(195, 0.26, 'sawtooth', 0.09, 0.13);
            },
            trap: () => {
                tone(320, 0.12, 'sawtooth', 0.1, 0);
                tone(220, 0.15, 'sawtooth', 0.11, 0.1);
                tone(130, 0.3, 'sawtooth', 0.12, 0.22);
            },
            gift: () => {
                [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
                    tone(f, 0.16, 'sine', 0.15, idx * 0.07);
                });
            },
            tick: () => tone(880, 0.04, 'square', 0.05),
            timeUp: () => {
                tone(440, 0.14, 'square', 0.1, 0);
                tone(330, 0.25, 'square', 0.1, 0.15);
            },
            win: () => {
                const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
                const times = [0, 0.1, 0.2, 0.3, 0.45, 0.58];
                notes.forEach((f, i) => tone(f, i === notes.length - 1 ? 0.4 : 0.15, 'triangle', 0.17, times[i]));
            }
        };
    })();

    /* =========================================================================
       MODE HELPERS (Quick / Custom with legacy simple/complex migration)
    ========================================================================= */
    function normalizeSetupMode(raw) {
        if (raw === 'custom' || raw === 'complex') return 'custom';
        return 'quick';
    }

    function readInitialSetupMode() {
        try {
            const saved = localStorage.getItem(MODE_STORAGE_KEY);
            if (saved) return normalizeSetupMode(saved);
        } catch (_) {}
        return 'quick';
    }

    function persistSetupMode(mode) {
        try {
            localStorage.setItem(MODE_STORAGE_KEY, mode);
        } catch (_) {}
    }

    /* =========================================================================
       STATE
    ========================================================================= */
    const state = {
        view: 'setup', // 'waiting' | 'setup' | 'game' | 'end'
        setupMode: readInitialSetupMode(), // 'quick' | 'custom'
        presets: [],
        activeSetId: null,
        editorMode: 'text', // 'text' | 'cards'
        setup: {
            title: 'Starter Mix (A1–A2)',
            teamCount: 3,
            teamNames: ['Team 1', 'Team 2', 'Team 3', 'Team 4', 'Team 5', 'Team 6'],
            teamColors: [0, 1, 2, 3, 4, 5],
            simpleSize: 'auto',
            maxQuestions: 0,
            pts: 10,
            traps: 3,
            gifts: 3,
            timerSec: 0,
            revealBadge: true,
            allowSteal: true,
            enabledTraps: TRAPS.map(t => t.id),
            enabledGifts: GIFTS.map(g => g.id),
            questionsText: questionsToText(FALLBACK_DEFAULT_Q),
            questions: FALLBACK_DEFAULT_Q.map(it => ({ q: it.q, a: it.a, img: it.img || '' }))
        },
        game: null,
        pendingResumeGame: null,
        timer: {
            intervalId: null,
            remaining: 0,
            total: 0,
            paused: false
        },
        lastNotice: '',
        scoreDeltas: {},
        lastBroadcastDeltas: {},
        bulkImportModal: null
    };
    let setsLib = null;
    let isHydrating = false;

    /* =========================================================================
       DOM REFERENCES
    ========================================================================= */
    const $ = id => document.getElementById(id);
    const els = {
        headerSubtitle: $('header-subtitle'),
        qcModeWrap: $('qc-mode-wrap'),
        btnModeQuick: $('btn-mode-quick'),
        btnModeCustom: $('btn-mode-custom'),
        setupHeading: $('setup-heading'),
        setupModeHint: $('setup-mode-hint'),

        headerGameActions: $('header-game-actions'),
        btnStudentView: $('btn-student-view'),
        playerViewBadge: $('player-view-badge'),
        btnUndo: $('btn-undo'),
        btnEndGame: $('btn-end-game'),
        btnFullscreen: $('btn-fullscreen'),
        iconFsEnter: $('icon-fs-enter'),
        iconFsExit: $('icon-fs-exit'),
        btnSound: $('btn-sound'),
        iconSoundOn: $('icon-sound-on'),
        iconSoundOff: $('icon-sound-off'),
        btnTheme: $('btn-theme'),
        btnHelp: $('btn-help'),

        resumeBanner: $('resume-banner'),
        resumeBannerMeta: $('resume-banner-meta'),
        btnResumeMatch: $('btn-resume-match'),
        btnDiscardMatch: $('btn-discard-match'),

        viewPlayerWaiting: $('view-player-waiting'),
        viewSetup: $('view-setup'),
        viewGame: $('view-game'),
        viewEnd: $('view-end'),

        btnShuffleTeams: $('btn-shuffle-teams'),
        teamCountGroup: $('team-count-group'),
        teamList: $('team-list'),

        simpleSizeGroup: $('simple-size-group'),
        selectMaxQuestions: $('select-max-questions'),
        setupTileSummary: $('setup-tile-summary'),
        inputPts: $('input-pts'),
        inputTraps: $('input-traps'),
        inputGifts: $('input-gifts'),
        quickPtsGroup: $('quick-pts-group'),
        selectTimer: $('select-timer'),
        toggleRevealBadge: $('toggle-reveal-badge'),
        toggleAllowSteal: $('toggle-allow-steal'),
        poolCountPill: $('pool-count-pill'),
        poolTraps: $('pool-traps'),
        poolGifts: $('pool-gifts'),

        presetsStrip: $('presets-strip'),
        btnQuickLibrary: $('btn-quick-library'),
        btnQuickNewSet: $('btn-quick-new-set'),
        btnBulkImportTop: $('btn-bulk-import-top'),

        qCountBadge: $('q-count-badge'),
        tabModeText: $('tab-mode-text'),
        tabModeCards: $('tab-mode-cards'),
        btnShuffleQuestions: $('btn-shuffle-questions'),
        btnBulkImport: $('btn-bulk-import'),
        paneText: $('pane-text'),
        inputQuestionsText: $('input-questions-text'),
        paneCards: $('pane-cards'),
        visualCardsList: $('visual-cards-list'),
        btnAddQCard: $('btn-add-q-card'),
        btnStartGame: $('btn-start-game'),
        btnStartLabel: $('btn-start-label'),
        btnStartGameTop: $('btn-start-game-top'),
        btnStartLabelTop: $('btn-start-label-top'),

        scoreboardGrid: $('scoreboard-grid'),
        turnBanner: $('turn-banner'),
        turnDot: $('turn-dot'),
        turnPrompt: $('turn-prompt'),
        turnNotice: $('turn-notice'),
        btnRandomTile: $('btn-random-tile'),
        remainingPill: $('remaining-pill'),
        tilesGridWrap: $('tiles-grid-wrap'),
        tilesGrid: $('tiles-grid'),

        endHeadline: $('end-headline'),
        endLeaderboard: $('end-leaderboard'),
        btnPlayAgain: $('btn-play-again'),
        btnBackSetup: $('btn-back-setup'),

        modalTile: $('modal-tile'),
        modalTileCard: $('modal-tile-card'),
        modalTileHeader: $('modal-tile-header'),
        modalTileIconWrap: $('modal-tile-icon-wrap'),
        modalTileTitle: $('modal-tile-title'),
        modalTileNum: $('modal-tile-num'),
        btnReturnTile: $('btn-return-tile'),
        modalTimerBarWrap: $('modal-timer-bar-wrap'),
        modalTimerText: $('modal-timer-text'),
        btnTimerToggle: $('btn-timer-toggle'),
        btnTimerPlus10: $('btn-timer-plus10'),
        modalTimerFill: $('modal-timer-fill'),
        modalTileBody: $('modal-tile-body'),

        modalHelp: $('modal-help'),
        btnCloseHelp: $('btn-close-help'),

        modalSystem: $('modal-system'),
        sysModalHeader: $('sys-modal-header'),
        sysModalTitle: $('sys-modal-title'),
        sysModalMsg: $('sys-modal-msg'),
        sysModalInput: $('sys-modal-input'),
        sysModalActions: $('sys-modal-actions'),

        toastContainer: $('toast-container')
    };

    /* =========================================================================
       UTILITIES
    ========================================================================= */
    function esc(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function shuffle(arr) {
        const copy = [...arr];
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    }

    function pick(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
    }

    function deepClone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    function refreshIcons(root = document) {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons({ root });
        }
    }

    function questionsToText(items) {
        return (items || [])
            .map(it => {
                const qStr = (it.q || '').trim() || (it.img ? '[Image]' : '');
                if (!qStr && !it.a) return '';
                return it.a ? `${qStr} | ${it.a}` : qStr;
            })
            .filter(Boolean)
            .join('\n');
    }

    function parseQuestionsText(raw) {
        return String(raw || '')
            .replace(/\r\n/g, '\n')
            .split('\n')
            .map(l => l.trim())
            .filter(Boolean)
            .map(line => {
                const parts = line.split('|');
                const q = parts[0].trim();
                const a = parts.slice(1).join('|').trim();
                return { q, a, img: '' };
            })
            .filter(item => item.q.length > 0);
    }

    function normalizeQuestionItem(item) {
        return {
            q: String(item?.q || '').trim(),
            a: String(item?.a || '').trim(),
            img: String(item?.img || '').trim()
        };
    }

    function getSetupQuestions(cfg = state.setup) {
        if (Array.isArray(cfg?.questions)) {
            return cfg.questions
                .map(normalizeQuestionItem)
                .filter(it => it.q.length > 0 || it.a.length > 0 || it.img.length > 0);
        }
        return parseQuestionsText(cfg?.questionsText || '');
    }

    function setSetupQuestions(items) {
        const normalized = (Array.isArray(items) ? items : [])
            .map(normalizeQuestionItem)
            .filter(it => it.q.length > 0 || it.a.length > 0 || it.img.length > 0);
        state.setup.questions = normalized;
        state.setup.questionsText = questionsToText(normalized);
        return normalized;
    }

    // O(n) image preservation when editing in Text List mode
    function syncQuestionsFromText(rawText) {
        const prev = getSetupQuestions();
        const parsed = parseQuestionsText(rawText);

        // Build lookup queue of previous image-bearing items by question key
        const usedPrevIdx = new Set();
        const imgQueueByText = new Map();
        prev.forEach((p, idx) => {
            if (!p.img) return;
            const key = p.q || '[Image]';
            if (!imgQueueByText.has(key)) imgQueueByText.set(key, []);
            imgQueueByText.get(key).push(idx);
        });

        const sameLength = parsed.length === prev.length;
        const merged = parsed.map((item, idx) => {
            const byIndex = prev[idx];
            if (
                byIndex &&
                byIndex.img &&
                !usedPrevIdx.has(idx) &&
                (byIndex.q === item.q || (item.q === '[Image]' && !byIndex.q) || sameLength)
            ) {
                usedPrevIdx.add(idx);
                return { ...item, q: item.q === '[Image]' ? '' : item.q, img: byIndex.img };
            }
            const queue = imgQueueByText.get(item.q);
            if (queue) {
                while (queue.length > 0) {
                    const candidateIdx = queue.shift();
                    if (!usedPrevIdx.has(candidateIdx)) {
                        usedPrevIdx.add(candidateIdx);
                        return { ...item, q: item.q === '[Image]' ? '' : item.q, img: prev[candidateIdx].img };
                    }
                }
            }
            return item;
        });

        state.setup.questions = merged;
        state.setup.questionsText = String(rawText || '');
    }

    function showToast(message, type = 'info') {
        if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
            window.KlassKitModalToast.toast(message, type, { duration: 2400 });
            return;
        }
        if (!els.toastContainer) return;
        const tone = TOAST_TYPE_FALLBACK_CLS[type] || TOAST_TYPE_FALLBACK_CLS.info;
        const toast = document.createElement('div');
        toast.className = `pointer-events-auto mt-card-sm px-4 py-2 font-heading font-bold text-sm flex items-center gap-2 animate-slide-down ${tone}`;
        toast.innerHTML = `<i data-lucide="sparkles" class="w-4 h-4 shrink-0 stroke-[2.5]"></i><span>${esc(message)}</span>`;
        els.toastContainer.appendChild(toast);
        refreshIcons(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(8px)';
            toast.style.transition = 'all 0.2s ease';
            setTimeout(() => toast.remove(), 220);
        }, 2400);
    }

    function syncFullscreenUI() {
        const isFs = Boolean(document.fullscreenElement);
        if (els.iconFsEnter) els.iconFsEnter.classList.toggle('hidden', isFs);
        if (els.iconFsExit) els.iconFsExit.classList.toggle('hidden', !isFs);
    }

    function toggleFullscreen() {
        if (!document.fullscreenEnabled) return;
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    }

    function toggleDarkMode() {
        const nextDark = !document.documentElement.classList.contains('dark');
        if (window.KlassKitTheme && typeof window.KlassKitTheme.setDark === 'function') {
            window.KlassKitTheme.setDark(nextDark);
        } else {
            document.documentElement.classList.toggle('dark', nextDark);
        }
        try {
            localStorage.setItem(THEME_STORAGE_KEY, nextDark ? 'dark' : 'light');
        } catch (_) {}
        SoundEngine.click();
        broadcastState();
    }

    /* =========================================================================
       MATCH MENU / SYSTEM MODAL
    ========================================================================= */
    function showSystemModal(options) {
        const {
            title = 'Notice',
            message = '',
            headerClass = 'bg-orange text-on-orange',
            promptDefault = null,
            promptPlaceholder = '',
            confirmText = 'Confirm',
            confirmClass = 'bg-green text-on-green',
            cancelText = 'Cancel',
            showCancel = true,
            extraActions = [],
            onConfirm
        } = options || {};

        els.sysModalHeader.className = `${headerClass} px-5 py-3.5 border-b-[3px] border-line flex items-center justify-between`;
        els.sysModalTitle.textContent = title;
        els.sysModalMsg.textContent = message;

        const isPrompt = promptDefault !== null;
        if (isPrompt) {
            els.sysModalInput.value = promptDefault;
            els.sysModalInput.placeholder = promptPlaceholder;
            els.sysModalInput.classList.remove('hidden');
            els.sysModalInput.onkeydown = e => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    closeAndConfirm();
                }
            };
            setTimeout(() => {
                els.sysModalInput.focus();
                els.sysModalInput.select();
            }, 40);
        } else {
            els.sysModalInput.classList.add('hidden');
            els.sysModalInput.onkeydown = null;
        }

        function close() {
            els.modalSystem.classList.add('hidden');
        }

        function closeAndConfirm() {
            const val = els.sysModalInput.value;
            close();
            if (onConfirm) onConfirm(isPrompt ? val : true);
        }

        const frag = document.createDocumentFragment();
        if (showCancel) {
            const btnCancel = document.createElement('button');
            btnCancel.type = 'button';
            btnCancel.className = 'mt-btn rounded-xl bg-card text-ink px-4 py-2 font-heading font-bold text-sm uppercase';
            btnCancel.textContent = cancelText;
            btnCancel.onclick = close;
            frag.appendChild(btnCancel);
        }

        extraActions.forEach(action => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `mt-btn rounded-xl px-4 py-2 font-heading font-bold text-sm uppercase ${action.className || 'bg-blue text-on-blue'}`;
            btn.textContent = action.label;
            btn.onclick = () => {
                close();
                if (action.onClick) action.onClick();
            };
            frag.appendChild(btn);
        });

        if (confirmText) {
            const btnConfirm = document.createElement('button');
            btnConfirm.type = 'button';
            btnConfirm.className = `mt-btn rounded-xl px-4 py-2 font-heading font-bold text-sm uppercase ${confirmClass}`;
            btnConfirm.textContent = confirmText;
            btnConfirm.onclick = closeAndConfirm;
            frag.appendChild(btnConfirm);
        }

        els.sysModalActions.replaceChildren(frag);
        els.modalSystem.classList.remove('hidden');
    }

    /* =========================================================================
       PERSISTENCE (Debounced local-first + Supabase Cloud Sync via KlassKitSets)
    ========================================================================= */
    function getMysteryTilesWorkspace() {
        const safeGame = state.game
            ? { ...state.game, modal: null, history: (state.game.history || []).slice(-MAX_UNDO_HISTORY) }
            : null;
        return {
            setupMode: state.setupMode,
            setup: state.setup,
            game: safeGame,
            updatedAt: Date.now()
        };
    }

    function flushDraftSave() {
        if (draftSaveTimerId) {
            clearTimeout(draftSaveTimerId);
            draftSaveTimerId = null;
        }
        if (!isHydrating && setsLib) setsLib.markDirty();
    }

    function saveDraftToLocal(debounced = false) {
        if (isHydrating || !setsLib) return;
        if (!debounced) {
            flushDraftSave();
            return;
        }
        if (draftSaveTimerId) clearTimeout(draftSaveTimerId);
        draftSaveTimerId = setTimeout(() => {
            draftSaveTimerId = null;
            if (!isHydrating && setsLib) setsLib.markDirty();
        }, 220);
    }

    async function applyMysteryTilesWorkspace(ws, ctx = {}) {
        isHydrating = true;
        try {
            const src = ws && typeof ws === 'object' ? ws : {};
            // Only adopt workspace mode if user has not explicitly picked a mode key yet
            let hasExplicitMode = false;
            try { hasExplicitMode = Boolean(localStorage.getItem(MODE_STORAGE_KEY)); } catch (_) {}
            if (!hasExplicitMode && src.setupMode) {
                state.setupMode = normalizeSetupMode(src.setupMode);
            }
            if (src.setup && typeof src.setup === 'object') {
                state.setup = { ...state.setup, ...src.setup };
                if (Array.isArray(src.setup.questions)) {
                    setSetupQuestions(src.setup.questions);
                } else {
                    setSetupQuestions(parseQuestionsText(state.setup.questionsText || ''));
                }
            }
            if (ctx?.record?.title) {
                state.setup.title = ctx.record.title;
                state.activeSetId = ctx.record.id;
            } else if (src.setup?.title) {
                state.activeSetId = ctx?.source === 'library' ? (ctx?.record?.id || null) : null;
            }
            if (
                (ctx?.source === 'local' || ctx?.source === 'legacy' || ctx?.source === 'cloud') &&
                src.game &&
                Array.isArray(src.game.tiles) &&
                !src.game.tiles.every(t => t.used)
            ) {
                state.pendingResumeGame = src.game;
                const remaining = src.game.tiles.filter(t => !t.used).length;
                if (els.resumeBannerMeta) {
                    els.resumeBannerMeta.textContent = `${src.game.teams.length} teams · ${remaining} of ${src.game.tiles.length} tiles left`;
                }
                if (els.resumeBanner) els.resumeBanner.classList.remove('hidden');
            }
            renderSetup();
        } finally {
            isHydrating = false;
        }
    }

    async function loadInitialData() {
        try {
            const res = await fetch('./presets.json');
            if (res.ok) {
                const parsed = await res.json();
                if (Array.isArray(parsed) && parsed.length > 0) {
                    state.presets = parsed;
                }
            }
        } catch (err) {
            console.warn('[Mystery Tiles] Could not fetch presets.json, using fallback:', err);
        }

        if (state.presets.length === 0) {
            state.presets = [{
                id: 'preset-starter-mix',
                title: 'Starter Mix (A1–A2)',
                level: 'A1–A2',
                pts: 10,
                traps: 3,
                gifts: 3,
                questions: FALLBACK_DEFAULT_Q
            }];
        }

        if (!window.KlassKitSets || typeof window.KlassKitSets.create !== 'function') {
            if (state.presets[0]) applySetData(state.presets[0], true);
            else renderSetup();
            return;
        }

        setsLib = window.KlassKitSets.create({
            id: 'mystery-tiles',
            appId: 'mystery-tiles',
            title: 'Saved Question Sets',
            accentColor: 'orange',
            unitLabel: 'question set',
            unitLabelPlural: 'question sets',
            untitledLabel: 'Untitled Set',
            unsavedSessionLabel: 'Unsaved Set',
            mountBar: '#sets-library-slot',
            enableCtrlS: true,
            storageKey: 'kk_mystery_tiles_ws',
            libraryKey: 'kk_mystery_tiles_sets',
            metaKey: 'kk_mystery_tiles_meta',
            cloudToolKey: TOOL_KEY,
            useToolSetsTable: true,
            onToast: (msg, type) => showToast(msg, type === 'error' ? 'error' : (type === 'success' ? 'success' : 'info')),
            getWorkspace: getMysteryTilesWorkspace,
            serializeSet: (ws, title) => {
                const s = ws?.setup || state.setup;
                return {
                    title,
                    pts: Math.max(1, parseInt(s.pts, 10) || 10),
                    traps: Math.max(0, parseInt(s.traps, 10) || 0),
                    gifts: Math.max(0, parseInt(s.gifts, 10) || 0),
                    timerSec: parseInt(s.timerSec, 10) || 0,
                    questions: getSetupQuestions(s).map(it => it.img ? { q: it.q, a: it.a, img: it.img } : { q: it.q, a: it.a })
                };
            },
            deserializeSet: (rec) => ({
                setupMode: state.setupMode,
                setup: {
                    ...state.setup,
                    title: rec.title || rec.name || 'Untitled Set',
                    pts: typeof rec.pts === 'number' ? Math.max(1, rec.pts) : state.setup.pts,
                    traps: typeof rec.traps === 'number' ? Math.max(0, rec.traps) : state.setup.traps,
                    gifts: typeof rec.gifts === 'number' ? Math.max(0, rec.gifts) : state.setup.gifts,
                    timerSec: typeof rec.timerSec === 'number' ? rec.timerSec : state.setup.timerSec,
                    questions: (Array.isArray(rec.questions) ? rec.questions : []).map(normalizeQuestionItem),
                    questionsText: questionsToText(Array.isArray(rec.questions) ? rec.questions : [])
                }
            }),
            getSetMeta: (s) => `${Array.isArray(s.questions) ? s.questions.length : 0} Qs · ${s.pts || 10} pts`,
            isWorkspacePristine: (ws) => {
                const qs = getSetupQuestions(ws?.setup);
                if (qs.some(it => it.img)) return false;
                const qText = ws?.setup?.questionsText || '';
                return !qText.trim() || qText.trim() === questionsToText(FALLBACK_DEFAULT_Q).trim();
            },
            applyWorkspace: applyMysteryTilesWorkspace,
            createBlankWorkspace: async () => {
                isHydrating = true;
                try {
                    state.activeSetId = null;
                    state.setup.title = 'New Custom Set';
                    setSetupQuestions([]);
                    renderSetup();
                    if (state.editorMode === 'text' && els.inputQuestionsText) {
                        els.inputQuestionsText.focus();
                    }
                } finally {
                    isHydrating = false;
                }
            },
            onStateChange: (st) => {
                if (st && st.currentTitle) {
                    state.setup.title = st.currentTitle;
                }
            },
            legacyImport: async () => {
                let sets = [];
                try {
                    const rawSets = localStorage.getItem(SETS_STORAGE_KEY);
                    if (rawSets) {
                        const parsedSets = JSON.parse(rawSets);
                        if (Array.isArray(parsedSets)) {
                            sets = parsedSets.map(s => ({
                                ...s,
                                name: s.title || s.name || 'Untitled Set',
                                createdAt: s.updatedAt || Date.now(),
                                updated: s.updatedAt || Date.now()
                            }));
                        }
                    }
                } catch (_) {}

                let workspace = null;
                let activeId = null;
                try {
                    const rawDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
                    if (rawDraft) {
                        const parsed = JSON.parse(rawDraft);
                        if (parsed && parsed.setup) {
                            workspace = {
                                setupMode: normalizeSetupMode(parsed.setupMode),
                                setup: { ...state.setup, ...parsed.setup },
                                game: parsed.game || null,
                                updatedAt: Date.now()
                            };
                            if (parsed.activeSetId && sets.some(s => String(s.id) === String(parsed.activeSetId))) {
                                activeId = parsed.activeSetId;
                            }
                        }
                    }
                } catch (_) {}

                return { sets, workspace, activeId };
            },
            parseCloudPayload: (raw) => {
                if (!raw || typeof raw !== 'object') return {};
                if (raw.workspace || raw.meta) {
                    return {
                        workspace: raw.workspace,
                        sets: Array.isArray(raw.sets) ? raw.sets : [],
                        meta: raw.meta,
                        deletedIds: raw.deletedIds
                    };
                }
                const mappedSets = Array.isArray(raw.sets) ? raw.sets.map((s, i) => ({
                    ...s,
                    id: s.id || `cloud_mt_${i}`,
                    title: s.title || s.name || 'Untitled Set',
                    name: s.title || s.name || 'Untitled Set',
                    createdAt: s.updatedAt || Date.now(),
                    updated: s.updatedAt || Date.now(),
                    updatedAt: s.updatedAt || Date.now()
                })) : [];
                return {
                    sets: mappedSets,
                    workspace: raw.preferences ? {
                        setupMode: state.setupMode,
                        setup: { ...state.setup, ...raw.preferences },
                        updatedAt: 0
                    } : null,
                    deletedIds: raw.deletedIds
                };
            },
            buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
                const s = workspace?.setup || state.setup;
                const base = {
                    workspace,
                    meta,
                    deletedIds,
                    preferences: {
                        teamCount: s.teamCount,
                        teamNames: s.teamNames,
                        teamColors: s.teamColors,
                        pts: s.pts,
                        traps: s.traps,
                        gifts: s.gifts,
                        timerSec: s.timerSec,
                        revealBadge: s.revealBadge,
                        allowSteal: s.allowSteal,
                        enabledTraps: s.enabledTraps,
                        enabledGifts: s.enabledGifts
                    }
                };
                if (!useToolSetsTable) {
                    base.sets = (sets || []).map(rec => ({
                        id: rec.id,
                        title: rec.title || rec.name || 'Untitled Set',
                        pts: rec.pts,
                        traps: rec.traps,
                        gifts: rec.gifts,
                        timerSec: rec.timerSec || 0,
                        questions: Array.isArray(rec.questions) ? rec.questions : [],
                        updatedAt: rec.updated || rec.updatedAt || Date.now()
                    }));
                }
                return base;
            }
        });

        isHydrating = true;
        try {
            const boot = setsLib.initLocal();
            if (boot && boot.workspace) {
                await applyMysteryTilesWorkspace(boot.workspace, { source: 'local', record: boot.activeSet });
            } else if (state.presets[0]) {
                applySetData(state.presets[0], true);
            } else {
                renderSetup();
            }
            setsLib.renderBar();
            await setsLib.runLegacyImport();
            await setsLib.syncFromCloud();
        } finally {
            isHydrating = false;
        }
    }

    /* =========================================================================
       SETS LIBRARY & EDITOR SYNC
    ========================================================================= */
    function applySetData(setObj, skipToast = false) {
        state.activeSetId = setObj.id || null;
        state.setup.title = setObj.title || 'Untitled Set';
        if (typeof setObj.pts === 'number') state.setup.pts = Math.max(1, setObj.pts);
        if (typeof setObj.traps === 'number') state.setup.traps = Math.max(0, setObj.traps);
        if (typeof setObj.gifts === 'number') state.setup.gifts = Math.max(0, setObj.gifts);
        if (typeof setObj.timerSec === 'number') state.setup.timerSec = setObj.timerSec;
        setSetupQuestions(setObj.questions || []);

        if (setsLib && !isHydrating) {
            setsLib.detachActiveSet();
            setsLib.setActive(null, state.setup.title, true);
        }
        renderSetup();
        saveDraftToLocal();
        if (!skipToast) {
            showToast(`Loaded "${state.setup.title}"`, 'info');
        }
    }

    /* =========================================================================
       RENDER: SETUP CONSOLE
    ========================================================================= */
    function renderTeamSetup() {
        els.teamCountGroup.innerHTML = [2, 3, 4, 5, 6].map(n => {
            const active = state.setup.teamCount === n;
            return `<button type="button" data-team-count="${n}"
                class="mt-btn w-10 h-10 rounded-xl font-heading font-bold text-base ${active ? 'bg-pink text-on-pink' : 'bg-card text-ink'}">
                ${n}
            </button>`;
        }).join('');

        els.teamList.innerHTML = Array.from({ length: state.setup.teamCount }, (_, i) => {
            const paletteIdx = (state.setup.teamColors[i] ?? i) % TEAM_PALETTE.length;
            const pal = TEAM_PALETTE[paletteIdx];
            return `
                <div class="flex items-center gap-2">
                    <button type="button" data-cycle-color="${i}"
                        class="mt-btn w-9 h-9 rounded-xl shrink-0 flex items-center justify-center font-heading font-bold text-xs"
                        style="background:${pal.bg};color:${pal.text}"
                        title="Click to change team color (${pal.name})">
                        T${i + 1}
                    </button>
                    <input type="text" data-team-name="${i}" value="${esc(state.setup.teamNames[i] || `Team ${i + 1}`)}"
                        maxlength="24" placeholder="Team ${i + 1}"
                        class="input-chunky flex-1 min-w-0 px-2.5 py-1.5 text-sm font-bold bg-surface-muted text-ink border-line">
                </div>
            `;
        }).join('');
    }

    function renderPowerUpPools() {
        const pts = Math.max(1, parseInt(state.setup.pts, 10) || 10);
        const makeChips = (list, activeIds, kind) => {
            const activeSet = new Set(activeIds);
            const activeClass = kind === 'trap' ? 'bg-pink text-on-pink' : 'bg-green text-on-green';
            return list.map(fx => {
                const on = activeSet.has(fx.id);
                return `<button type="button" data-pool-kind="${kind}" data-pool-id="${fx.id}"
                    title="${esc(fx.desc(pts))}"
                    class="mt-btn rounded-xl px-2.5 py-1 text-xs font-heading font-bold flex items-center gap-1.5 ${on ? activeClass : 'bg-surface-muted text-ink-muted opacity-65'}">
                    <i data-lucide="${fx.icon}" class="w-3.5 h-3.5 stroke-[2.5]"></i>
                    <span>${fx.short}</span>
                </button>`;
            }).join('');
        };

        els.poolTraps.innerHTML = makeChips(TRAPS, state.setup.enabledTraps, 'trap');
        els.poolGifts.innerHTML = makeChips(GIFTS, state.setup.enabledGifts, 'gift');

        const activeTotal = state.setup.enabledTraps.length + state.setup.enabledGifts.length;
        const maxTotal = TRAPS.length + GIFTS.length;
        els.poolCountPill.textContent = activeTotal === maxTotal ? 'All Active' : `${activeTotal}/${maxTotal} Active`;
        refreshIcons(els.poolTraps.parentElement?.parentElement || els.poolTraps);
    }

    function renderLibraryStrips() {
        if (!els.presetsStrip) return;
        els.presetsStrip.innerHTML = state.presets.map(p => {
            const active = state.activeSetId === p.id;
            return `<button type="button" data-load-preset="${esc(p.id)}"
                class="mt-btn rounded-xl px-2.5 py-1 text-xs font-heading font-bold flex items-center gap-1.5 ${active ? 'bg-blue text-on-blue' : 'bg-surface-muted text-ink'}">
                <span>${esc(p.title)}</span>
                <span class="px-1.5 py-0.2 rounded bg-card/60 text-[10px]">${(p.questions || []).length}</span>
            </button>`;
        }).join('');
    }

    function buildTileGenerationPlan(allQuestions, sampleShuffle = false, cfg = state.setup, mode = state.setupMode) {
        const sourceQs = Array.isArray(allQuestions) ? allQuestions : [];

        if (mode === 'quick') {
            const sizeKey = String(cfg.simpleSize || 'auto');
            const plan = QUICK_SIZE_PLANS[sizeKey] || null;
            let candidates = [];

            if (plan) {
                for (let n = plan.minEach; n <= plan.maxEach; n++) {
                    const neededQ = plan.targetTiles - n * 2;
                    if (neededQ >= 1 && neededQ <= sourceQs.length) {
                        candidates.push(n);
                    }
                }
                if (candidates.length === 0) {
                    const cap = sourceQs.length >= 2 ? Math.max(1, Math.floor(sourceQs.length / 2)) : 0;
                    if (cap === 0) {
                        candidates = [0];
                    } else {
                        const lo = Math.min(plan.minEach, cap);
                        const hi = Math.min(plan.maxEach, cap);
                        for (let n = lo; n <= hi; n++) candidates.push(n);
                    }
                }
            } else {
                const qLen = sourceQs.length;
                if (qLen <= 1) {
                    candidates = [0];
                } else if (qLen <= 3) {
                    candidates = [1];
                } else {
                    const lo = Math.max(1, Math.min(4, Math.round(qLen * 0.15)));
                    const hi = Math.max(lo, Math.min(5, Math.ceil(qLen * 0.25)));
                    for (let n = lo; n <= hi; n++) candidates.push(n);
                }
            }

            const minN = candidates[0];
            const maxN = candidates[candidates.length - 1];
            const chosenN = sampleShuffle ? pick(candidates) : minN;

            const qLimitFor = n => {
                if (plan && plan.targetTiles - n * 2 <= sourceQs.length && plan.targetTiles - n * 2 >= 1) {
                    return plan.targetTiles - n * 2;
                }
                return sourceQs.length;
            };

            const qLimit = qLimitFor(chosenN);
            const selectedQs = sourceQs.length > qLimit
                ? (sampleShuffle ? shuffle(sourceQs).slice(0, qLimit) : sourceQs.slice(0, qLimit))
                : (sampleShuffle ? shuffle(sourceQs) : sourceQs);

            const minTiles = qLimitFor(maxN) + maxN * 2;
            const maxTiles = qLimitFor(minN) + minN * 2;

            return {
                questions: selectedQs,
                trapCount: chosenN,
                giftCount: chosenN,
                totalTiles: selectedQs.length + chosenN * 2,
                minN,
                maxN,
                minTiles: Math.min(minTiles, maxTiles),
                maxTiles: Math.max(minTiles, maxTiles),
                isRandomSplit: maxN > minN
            };
        }

        let selectedQs = sourceQs;
        const maxQ = Math.max(0, parseInt(cfg.maxQuestions, 10) || 0);
        if (maxQ > 0 && sourceQs.length > maxQ) {
            selectedQs = sampleShuffle ? shuffle(sourceQs).slice(0, maxQ) : sourceQs.slice(0, maxQ);
        }
        const trapCount = Math.max(0, parseInt(cfg.traps, 10) || 0);
        const giftCount = Math.max(0, parseInt(cfg.gifts, 10) || 0);
        const totalTiles = selectedQs.length + trapCount + giftCount;

        return {
            questions: selectedQs,
            trapCount,
            giftCount,
            totalTiles,
            minN: trapCount,
            maxN: giftCount,
            minTiles: totalTiles,
            maxTiles: totalTiles,
            isRandomSplit: false
        };
    }

    function setSetupMode(mode, persist = true) {
        state.setupMode = normalizeSetupMode(mode);
        const isQuick = state.setupMode === 'quick';

        document.body.classList.toggle('setup-quick', isQuick);
        document.body.classList.toggle('setup-custom', !isQuick);

        if (els.btnModeQuick) {
            els.btnModeQuick.classList.toggle('is-active', isQuick);
            els.btnModeQuick.setAttribute('aria-selected', String(isQuick));
        }
        if (els.btnModeCustom) {
            els.btnModeCustom.classList.toggle('is-active', !isQuick);
            els.btnModeCustom.setAttribute('aria-selected', String(!isQuick));
        }
        if (els.setupHeading) {
            els.setupHeading.textContent = isQuick ? 'Quick Setup' : 'Custom Setup';
        }
        if (els.setupModeHint) {
            els.setupModeHint.textContent = isQuick
                ? 'Pick teams, choose a starter pack or type questions, and start right away.'
                : 'Full control over saved sets, bulk import, images, timers, steal rule, and power-ups.';
        }

        if (isQuick && state.editorMode !== 'text') {
            state.editorMode = 'text';
            renderEditorMode();
        }

        updateTileCountsSummary();
        if (persist) {
            persistSetupMode(state.setupMode);
            saveDraftToLocal();
        }
    }

    function setStartButtons(mainLabel, topLabel, disabled) {
        els.btnStartLabel.textContent = mainLabel;
        els.btnStartGame.disabled = disabled;
        if (els.btnStartLabelTop && els.btnStartGameTop) {
            els.btnStartLabelTop.textContent = topLabel;
            els.btnStartGameTop.disabled = disabled;
        }
    }

    function updateTileCountsSummary() {
        const qs = getSetupQuestions();
        const plan = buildTileGenerationPlan(qs, false);
        const total = plan.totalTiles;
        els.qCountBadge.textContent = `${qs.length} Question${qs.length === 1 ? '' : 's'}`;

        if (qs.length === 0) {
            els.setupTileSummary.textContent = '0 Tiles';
            setStartButtons('Add Questions to Start', 'Add Questions', true);
        } else if (plan.isRandomSplit) {
            const rangeTiles = plan.minTiles === plan.maxTiles
                ? `${plan.minTiles} Tiles`
                : `${plan.minTiles}–${plan.maxTiles} Tiles`;
            els.setupTileSummary.textContent = plan.minTiles === plan.maxTiles
                ? `${plan.minTiles} Tiles (${plan.minN}–${plan.maxN} each T/G)`
                : `${plan.questions.length}Q + ${plan.minN}–${plan.maxN} each T/G`;
            setStartButtons(`Start Mystery Game (${rangeTiles})`, `Start (${rangeTiles})`, false);
        } else {
            els.setupTileSummary.textContent = `${plan.questions.length}Q + ${plan.trapCount}T + ${plan.giftCount}G = ${total} Tiles`;
            setStartButtons(`Start Mystery Game (${total} Tiles)`, `Start (${total} Tiles)`, false);
        }

        if (els.simpleSizeGroup) {
            const activeSize = String(state.setup.simpleSize || 'auto');
            els.simpleSizeGroup.querySelectorAll('.simple-size-chip').forEach(btn => {
                const matches = btn.dataset.simpleSize === activeSize;
                btn.classList.toggle('bg-orange', matches);
                btn.classList.toggle('text-on-orange', matches);
                btn.classList.toggle('bg-surface-muted', !matches);
                btn.classList.toggle('text-ink', !matches);
            });
        }

        els.quickPtsGroup.querySelectorAll('.pts-chip').forEach(btn => {
            const matches = Number(btn.dataset.pts) === Number(state.setup.pts);
            btn.classList.toggle('bg-orange', matches);
            btn.classList.toggle('text-on-orange', matches);
            btn.classList.toggle('bg-surface-muted', !matches);
            btn.classList.toggle('text-ink', !matches);
        });
    }

    function renderVisualCards() {
        const rows = getSetupQuestions();

        if (rows.length === 0) {
            els.visualCardsList.innerHTML = `
                <div class="text-center py-8 border-2 border-dashed border-line-muted rounded-2xl text-ink-muted font-bold text-sm">
                    No questions yet. Click "Add Question Row" or switch to Text List!
                </div>`;
            return;
        }

        els.visualCardsList.innerHTML = rows.map((row, idx) => `
            <div class="mt-card-sm bg-surface-muted p-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2" data-card-row="${idx}">
                <span class="w-7 h-7 rounded-lg bg-blue text-on-blue font-heading font-bold text-xs flex items-center justify-center shrink-0 self-start sm:self-center">
                    ${idx + 1}
                </span>
                <input type="text" data-card-field="q" data-card-idx="${idx}" value="${esc(row.q)}"
                    placeholder="Question or prompt..."
                    class="input-chunky flex-1 px-3 py-1.5 text-sm font-bold bg-card text-ink border-line">
                <input type="text" data-card-field="a" data-card-idx="${idx}" value="${esc(row.a)}"
                    placeholder="Answer (optional)"
                    class="input-chunky sm:w-44 px-3 py-1.5 text-sm font-bold bg-card text-ink border-line">
                <div class="flex items-center gap-1 justify-end shrink-0">
                    <input type="file" accept="image/*" class="hidden" data-card-file="${idx}">
                    ${row.img ? `
                        <div class="relative shrink-0">
                            <img data-card-img-preview="${idx}" alt="Question visual"
                                class="w-8 h-8 rounded-lg border-2 border-line object-cover bg-card cursor-pointer"
                                data-card-img-upload="${idx}" title="Click to replace image">
                            <button type="button" data-card-img-del="${idx}"
                                class="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-pink text-on-pink border border-line flex items-center justify-center hover:scale-110 transition-transform cursor-pointer"
                                title="Remove image">
                                <i data-lucide="x" class="w-2.5 h-2.5 stroke-[3]"></i>
                            </button>
                        </div>
                    ` : ''}
                    <button type="button" data-card-img-upload="${idx}"
                        class="p-1.5 rounded-lg border-2 cursor-pointer ${row.img ? 'bg-blue/15 text-blue-ink border-blue' : 'bg-card text-ink border-line hover:bg-canvas'}"
                        title="${row.img ? 'Replace image' : 'Upload image'}">
                        <i data-lucide="image-plus" class="w-3.5 h-3.5"></i>
                    </button>
                    <button type="button" data-card-img-url="${idx}"
                        class="p-1.5 rounded-lg border-2 border-line bg-card text-ink hover:bg-canvas cursor-pointer"
                        title="Paste image link">
                        <i data-lucide="link" class="w-3.5 h-3.5"></i>
                    </button>
                    <button type="button" data-card-img-lib="${idx}"
                        class="p-1.5 rounded-lg border-2 border-line bg-card text-ink hover:bg-canvas cursor-pointer"
                        title="Pick from Picture Library">
                        <i data-lucide="folder-open" class="w-3.5 h-3.5"></i>
                    </button>
                    <button type="button" data-card-move="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''}
                        class="p-1.5 rounded-lg border-2 border-line bg-card text-ink hover:bg-canvas disabled:opacity-30 cursor-pointer"
                        title="Move up">
                        <i data-lucide="arrow-up" class="w-3.5 h-3.5"></i>
                    </button>
                    <button type="button" data-card-move="${idx}" data-dir="1" ${idx === rows.length - 1 ? 'disabled' : ''}
                        class="p-1.5 rounded-lg border-2 border-line bg-card text-ink hover:bg-canvas disabled:opacity-30 cursor-pointer"
                        title="Move down">
                        <i data-lucide="arrow-down" class="w-3.5 h-3.5"></i>
                    </button>
                    <button type="button" data-card-del="${idx}"
                        class="p-1.5 rounded-lg border-2 border-line bg-pink text-on-pink hover:opacity-90 cursor-pointer"
                        title="Delete question">
                        <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                    </button>
                </div>
            </div>
        `).join('');

        refreshIcons(els.visualCardsList);

        if (window.KlassKitMediaInput) {
            els.visualCardsList.querySelectorAll('[data-card-img-preview]').forEach(imgEl => {
                const idx = Number(imgEl.dataset.cardImgPreview);
                if (rows[idx]?.img) window.KlassKitMediaInput.applyImgSrc(imgEl, rows[idx].img);
            });
        }
    }

    function renderEditorMode() {
        const isCards = state.editorMode === 'cards';
        els.tabModeText.classList.toggle('bg-blue', !isCards);
        els.tabModeText.classList.toggle('text-on-blue', !isCards);
        els.tabModeText.classList.toggle('text-ink-muted', isCards);
        els.tabModeCards.classList.toggle('bg-blue', isCards);
        els.tabModeCards.classList.toggle('text-on-blue', isCards);
        els.tabModeCards.classList.toggle('text-ink-muted', !isCards);

        els.paneText.classList.toggle('hidden', isCards);
        els.paneCards.classList.toggle('hidden', !isCards);

        if (isCards) {
            renderVisualCards();
        } else {
            els.inputQuestionsText.value = state.setup.questionsText;
        }
    }

    function renderSetup() {
        els.inputPts.value = state.setup.pts;
        els.inputTraps.value = state.setup.traps;
        els.inputGifts.value = state.setup.gifts;
        if (els.selectMaxQuestions) {
            els.selectMaxQuestions.value = String(state.setup.maxQuestions || 0);
        }
        els.selectTimer.value = String(state.setup.timerSec || 0);
        els.toggleRevealBadge.checked = state.setup.revealBadge !== false;
        els.toggleAllowSteal.checked = state.setup.allowSteal !== false;
        els.inputQuestionsText.value = state.setup.questionsText;

        renderTeamSetup();
        renderPowerUpPools();
        renderLibraryStrips();
        renderEditorMode();
        setSetupMode(state.setupMode, false);
    }

    /* =========================================================================
       VIEW SWITCHING & HEADER
    ========================================================================= */
    function switchView(viewName) {
        state.view = viewName;
        document.body.classList.toggle('in-game-viewport', viewName === 'game');
        if (els.viewPlayerWaiting) {
            els.viewPlayerWaiting.classList.toggle('hidden', viewName !== 'waiting');
        }
        els.viewSetup.classList.toggle('hidden', viewName !== 'setup');
        els.viewGame.classList.toggle('hidden', viewName !== 'game');
        els.viewEnd.classList.toggle('hidden', viewName !== 'end');

        const showModePill = viewName === 'setup' && !IS_PLAYER_WINDOW;
        if (els.qcModeWrap) {
            els.qcModeWrap.classList.toggle('hidden', !showModePill);
            els.qcModeWrap.classList.toggle('flex', showModePill);
        }

        const inGame = viewName === 'game' && !IS_PLAYER_WINDOW;
        els.headerGameActions.classList.toggle('hidden', !inGame);
        els.headerGameActions.classList.toggle('flex', inGame);

        if (viewName === 'waiting') {
            els.headerSubtitle.textContent = 'Student Projector View';
        } else if (viewName === 'setup') {
            els.headerSubtitle.textContent = 'Surprise Tile Classroom Battle';
        } else if (viewName === 'game' && state.game) {
            els.headerSubtitle.textContent = `${state.game.setTitle || 'Active Match'} · ${state.game.pts} pts/Q`;
            els.resumeBanner.classList.add('hidden');
            requestAnimationFrame(fitTileGridToViewport);
        } else if (viewName === 'end') {
            els.headerSubtitle.textContent = 'Final Classroom Leaderboard';
        }
        broadcastState();
    }

    /* =========================================================================
       GAME ENGINE & UNDO HISTORY
    ========================================================================= */
    function pushUndoSnapshot() {
        if (!state.game) return;
        const snapshot = deepClone({
            teams: state.game.teams,
            cur: state.game.cur,
            tiles: state.game.tiles,
            lastNotice: state.lastNotice
        });
        state.game.history = state.game.history || [];
        state.game.history.push(snapshot);
        if (state.game.history.length > MAX_UNDO_HISTORY) {
            state.game.history.shift();
        }
        updateUndoButton();
    }

    function updateUndoButton() {
        const canUndo = Boolean(state.game && state.game.history && state.game.history.length > 0);
        els.btnUndo.disabled = !canUndo;
    }

    function cancelLuckyPick() {
        if (luckyPickTimerId) {
            clearTimeout(luckyPickTimerId);
            luckyPickTimerId = null;
        }
        isPickingLuckyTile = false;
        els.tilesGrid?.querySelectorAll('.tile-lucky-flash').forEach(el => el.classList.remove('tile-lucky-flash'));
    }

    function undoLastAction() {
        if (!state.game || !state.game.history || state.game.history.length === 0) return;
        cancelLuckyPick();
        stopModalTimer();
        closeTileModalDOM();
        const prev = state.game.history.pop();
        state.game.teams = prev.teams;
        state.game.cur = prev.cur;
        state.game.tiles = prev.tiles;
        state.lastNotice = prev.lastNotice || '';
        SoundEngine.click();
        updateUndoButton();
        saveDraftToLocal();
        if (state.view !== 'game') switchView('game');
        renderGameBoard();
        showToast('Reverted last action', 'info');
    }

    function startNewGame(overrideSetup) {
        cancelLuckyPick();
        flushDraftSave();
        const cfg = overrideSetup || state.setup;
        const isQuick = state.setupMode === 'quick';
        const allQuestions = getSetupQuestions(cfg);
        if (allQuestions.length === 0) {
            showToast('Add at least 1 question before starting!', 'error');
            return;
        }

        const plan = buildTileGenerationPlan(allQuestions, true, cfg, state.setupMode);
        const pool = shuffle([
            ...plan.questions.map(item => ({ kind: 'q', q: item.q, a: item.a, img: item.img || '' })),
            ...Array.from({ length: plan.trapCount }, () => ({ kind: 'trap' })),
            ...Array.from({ length: plan.giftCount }, () => ({ kind: 'gift' }))
        ]).map(tile => ({ ...tile, used: false, outcome: null }));

        const teams = Array.from({ length: cfg.teamCount }, (_, i) => {
            const palIdx = (cfg.teamColors[i] ?? i) % TEAM_PALETTE.length;
            const pal = TEAM_PALETTE[palIdx];
            return {
                name: (cfg.teamNames[i] || '').trim() || `Team ${i + 1}`,
                score: 0,
                skip: false,
                color: pal.bg,
                txt: pal.text,
                stats: { right: 0, traps: 0, gifts: 0 }
            };
        });

        state.game = {
            setTitle: (cfg.title || 'Mystery Tiles').trim(),
            teams,
            cur: 0,
            pts: Math.max(1, parseInt(cfg.pts, 10) || 10),
            timerSec: isQuick ? 0 : (parseInt(cfg.timerSec, 10) || 0),
            revealBadge: isQuick ? true : (cfg.revealBadge !== false),
            allowSteal: isQuick ? false : (cfg.allowSteal !== false),
            enabledTraps: isQuick
                ? [...QUICK_TRAPS]
                : (cfg.enabledTraps.length ? [...cfg.enabledTraps] : TRAPS.map(t => t.id)),
            enabledGifts: isQuick
                ? [...QUICK_GIFTS]
                : (cfg.enabledGifts.length ? [...cfg.enabledGifts] : GIFTS.map(g => g.id)),
            tiles: pool,
            modal: null,
            history: []
        };

        state.lastNotice = '';
        state.pendingResumeGame = null;
        SoundEngine.click();
        updateUndoButton();
        saveDraftToLocal();
        switchView('game');
        renderGameBoard();
    }

    function advanceTurn(extraTurn = false, customNotice = '') {
        const G = state.game;
        if (!G) return;
        G.modal = null;

        if (G.tiles.every(t => t.used)) {
            finishGame();
            return;
        }

        if (!extraTurn) {
            const skippedNames = [];
            for (let k = 0; k < G.teams.length * 2; k++) {
                G.cur = (G.cur + 1) % G.teams.length;
                const candidate = G.teams[G.cur];
                if (candidate.skip) {
                    candidate.skip = false;
                    skippedNames.push(candidate.name);
                    continue;
                }
                break;
            }
            if (skippedNames.length > 0) {
                const skipMsg = `Frozen! Skipped ${skippedNames.join(', ')}`;
                state.lastNotice = customNotice ? `${customNotice} · ${skipMsg}` : skipMsg;
            } else {
                state.lastNotice = customNotice;
            }
        } else {
            state.lastNotice = `${G.teams[G.cur].name} goes again!`;
        }

        saveDraftToLocal();
        renderGameBoard();
    }

    function finishGame() {
        cancelLuckyPick();
        stopModalTimer();
        closeTileModalDOM();
        saveDraftToLocal();
        switchView('end');
        renderEndScreen();
        SoundEngine.win();

        if (typeof confetti === 'function') {
            confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
            setTimeout(() => confetti({ particleCount: 55, spread: 100, origin: { y: 0.55 } }), 350);
        }
    }

    function pickRandomTile() {
        const G = state.game;
        if (!G || IS_PLAYER_WINDOW || isPickingLuckyTile || !els.modalTile.classList.contains('hidden')) return;

        const openIndices = [];
        for (let i = 0; i < G.tiles.length; i++) {
            if (!G.tiles[i].used) openIndices.push(i);
        }
        if (openIndices.length === 0) return;
        const targetIdx = pick(openIndices);

        const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (openIndices.length === 1 || reduceMotion) {
            openTile(targetIdx);
            return;
        }

        isPickingLuckyTile = true;
        let step = 0;
        const totalSteps = Math.min(8, Math.max(5, openIndices.length));
        let prevBtn = null;

        const tickHop = () => {
            if (!state.game || state.view !== 'game') {
                cancelLuckyPick();
                return;
            }
            if (prevBtn) prevBtn.classList.remove('tile-lucky-flash');
            const isFinal = step >= totalSteps;
            const idx = isFinal ? targetIdx : pick(openIndices);
            const btn = els.tilesGrid.querySelector(`[data-open-tile="${idx}"]`);
            if (btn) btn.classList.add('tile-lucky-flash');
            prevBtn = btn;
            SoundEngine.hop();

            if (isFinal) {
                luckyPickTimerId = setTimeout(() => {
                    cancelLuckyPick();
                    openTile(targetIdx);
                }, 140);
                return;
            }
            step += 1;
            const delay = 35 + step * 14;
            luckyPickTimerId = setTimeout(tickHop, delay);
        };
        tickHop();
    }

    /* =========================================================================
       RENDER: GAME BOARD & CHROMEBOOK AUTO-FIT GRID
    ========================================================================= */
    function computeBestTileGrid(count, width, height, gap = 12) {
        if (count <= 0 || width <= 0 || height <= 0) {
            return { cols: 4, rows: 1, fontPx: 36, scrollable: false };
        }
        let best = null;
        const capScale = count >= 100 ? 0.34 : 0.42;
        for (let cols = 1; cols <= count; cols++) {
            const rows = Math.ceil(count / cols);
            const cellW = (width - gap * (cols - 1)) / cols;
            const cellH = (height - gap * (rows - 1)) / rows;
            if (cellW < 46 || cellH < 46) continue;

            const ratio = Math.max(cellW / cellH, cellH / cellW);
            if (ratio > 2.4 && cols > 1 && rows > 1) continue;

            const emptySlots = cols * rows - count;
            const emptyRatio = emptySlots / (cols * rows);
            const fontFit = Math.min(cellW * capScale, cellH * 0.56);
            const score = fontFit / (Math.pow(ratio, 0.35) * (1 + emptyRatio * 1.1));

            if (!best || score > best.score) {
                best = { cols, rows, fontFit, score };
            }
        }

        if (!best) {
            const cols = Math.min(count, Math.max(3, Math.floor((width + gap) / 86)));
            const rows = Math.ceil(count / cols);
            const cellW = (width - gap * (cols - 1)) / cols;
            return {
                cols,
                rows,
                fontPx: Math.max(22, Math.min(48, Math.round(cellW * 0.42))),
                scrollable: true
            };
        }

        return {
            cols: best.cols,
            rows: best.rows,
            fontPx: Math.max(22, Math.min(96, Math.round(best.fontFit))),
            scrollable: false
        };
    }

    function fitTileGridToViewport() {
        const G = state.game;
        if (!G || state.view !== 'game' || !els.tilesGridWrap || !els.tilesGrid) return;

        if (window.innerWidth < 768) {
            els.tilesGrid.classList.remove('is-scrollable');
            els.tilesGrid.style.removeProperty('--tile-cols');
            els.tilesGrid.style.removeProperty('--tile-rows');
            els.tilesGrid.style.setProperty('--tile-font', G.tiles.length > 24 ? '24px' : '30px');
            return;
        }

        const W = els.tilesGridWrap.clientWidth;
        const H = els.tilesGridWrap.clientHeight;
        if (W <= 0 || H <= 0) return;

        const gap = G.tiles.length > 24 ? 10 : 12;
        const layout = computeBestTileGrid(G.tiles.length, W, H, gap);

        els.tilesGrid.style.setProperty('--tile-cols', String(layout.cols));
        els.tilesGrid.style.setProperty('--tile-rows', String(layout.rows));
        els.tilesGrid.style.setProperty('--tile-gap', `${gap}px`);
        els.tilesGrid.style.setProperty('--tile-font', `${layout.fontPx}px`);
        els.tilesGrid.classList.toggle('is-scrollable', Boolean(layout.scrollable));
    }

    function scheduleFitTileGrid() {
        if (resizeRafId) return;
        resizeRafId = requestAnimationFrame(() => {
            resizeRafId = null;
            fitTileGridToViewport();
        });
    }

    function renderGameBoard() {
        const G = state.game;
        if (!G) return;

        const maxScore = Math.max(...G.teams.map(t => t.score));
        const hasLeader = maxScore > 0;
        const deltas = state.scoreDeltas || {};
        state.lastBroadcastDeltas = { ...deltas };

        els.scoreboardGrid.className = `grid gap-2 shrink-0 ${TEAM_COL_MAP[G.teams.length] || 'grid-cols-2 md:grid-cols-3'}`;

        els.scoreboardGrid.innerHTML = G.teams.map((t, idx) => {
            const isActive = idx === G.cur;
            const isLeader = hasLeader && t.score === maxScore;
            const deltaText = deltas[idx] || '';
            const activeBgStyle = isActive
                ? `background: color-mix(in srgb, ${t.color} 13%, rgb(var(--surface-card-rgb))); outline: 3px solid ${t.color}; outline-offset: 1px;`
                : '';

            return `
                <div class="mt-card overflow-hidden transition-all relative ${isActive ? 'team-card-active' : 'opacity-85 hover:opacity-100'}"
                    style="${activeBgStyle}">
                    <div class="h-1.5 w-full" style="background:${t.color}"></div>

                    ${deltaText ? `
                        <span class="score-delta-badge absolute top-2 right-2 px-2 py-0.5 rounded-full bg-ink text-canvas font-heading font-bold text-xs">
                            ${esc(deltaText)}
                        </span>` : ''}

                    <div class="px-2.5 py-1.5">
                        <div class="flex items-center justify-between gap-1.5 mb-0.5">
                            <div class="font-heading font-bold text-sm truncate flex items-center gap-1.5 text-ink">
                                <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${t.color}"></span>
                                <span class="truncate">${esc(t.name)}</span>
                                ${isLeader ? `<i data-lucide="crown" class="w-3.5 h-3.5 shrink-0 text-orange-ink stroke-[2.5]"></i>` : ''}
                            </div>
                            ${isActive ? `<span class="px-1.5 py-0.5 rounded-full font-heading font-bold text-[10px] uppercase shrink-0" style="background:${t.color};color:${t.txt}">Turn</span>` : ''}
                        </div>

                        <div class="flex items-center justify-between gap-1">
                            ${IS_PLAYER_WINDOW ? '' : `
                            <button type="button" data-adj-team="${idx}" data-adj-dir="-1"
                                class="w-7 h-7 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted flex items-center justify-center transition-colors cursor-pointer"
                                aria-label="Subtract ${G.pts} points from ${esc(t.name)}" title="-${G.pts} pts">
                                <i data-lucide="minus" class="w-3.5 h-3.5 stroke-[2.5]"></i>
                            </button>`}
                            <div class="font-heading font-bold text-2xl md:text-3xl tabular-nums leading-none text-ink ${IS_PLAYER_WINDOW ? 'mx-auto' : ''}">
                                ${t.score}
                            </div>
                            ${IS_PLAYER_WINDOW ? '' : `
                            <button type="button" data-adj-team="${idx}" data-adj-dir="1"
                                class="w-7 h-7 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted flex items-center justify-center transition-colors cursor-pointer"
                                aria-label="Add ${G.pts} points to ${esc(t.name)}" title="+${G.pts} pts">
                                <i data-lucide="plus" class="w-3.5 h-3.5 stroke-[2.5]"></i>
                            </button>`}
                        </div>

                        ${t.skip ? `
                            <div class="mt-0.5 text-[11px] font-extrabold text-pink-ink flex items-center justify-center gap-1">
                                <i data-lucide="pause" class="w-3 h-3 stroke-[2.5]"></i> Skips next turn
                            </div>` : ''}
                    </div>
                </div>
            `;
        }).join('');

        state.scoreDeltas = {};

        const curTeam = G.teams[G.cur];
        if (els.turnDot) els.turnDot.style.background = curTeam.color;
        els.turnPrompt.textContent = `${curTeam.name}’s turn — Pick a tile`;

        if (state.lastNotice) {
            els.turnNotice.textContent = `Last: ${state.lastNotice}`;
            els.turnNotice.classList.remove('hidden');
        } else {
            els.turnNotice.classList.add('hidden');
        }

        let unusedCount = 0;
        els.tilesGrid.innerHTML = G.tiles.map((tile, i) => {
            if (tile.used) {
                let outcomeBadge = '';
                if (G.revealBadge && tile.outcome) {
                    const iconName = (tile.outcome === 'trap' || tile.outcome === 'gift')
                        ? (tile.outcomeIcon || TILE_OUTCOME_ICONS[tile.outcome])
                        : (TILE_OUTCOME_ICONS[tile.outcome] || 'check');
                    outcomeBadge = `<i data-lucide="${iconName}" class="w-3.5 h-3.5 md:w-4 md:h-4 mt-1 opacity-50"></i>`;
                }
                return `
                    <button type="button" disabled class="tile-btn tile-used flex flex-col items-center justify-center">
                        <span class="font-heading font-bold line-through leading-none" style="font-size: calc(var(--tile-font, 36px) * 0.58)">${i + 1}</span>
                        ${outcomeBadge}
                    </button>
                `;
            }

            unusedCount += 1;
            if (IS_PLAYER_WINDOW) {
                return `
                    <div class="tile-btn flex items-center justify-center font-heading font-bold cursor-default" aria-label="Tile ${i + 1}">
                        <span class="tile-num">${i + 1}</span>
                    </div>
                `;
            }

            return `
                <button type="button" data-open-tile="${i}"
                    class="tile-btn flex items-center justify-center font-heading font-bold"
                    aria-label="Open tile ${i + 1}">
                    <span class="tile-num">${i + 1}</span>
                </button>
            `;
        }).join('');

        els.remainingPill.textContent = `${unusedCount} left`;
        if (els.btnRandomTile) {
            els.btnRandomTile.classList.toggle('hidden', IS_PLAYER_WINDOW);
            els.btnRandomTile.disabled = unusedCount === 0;
        }

        refreshIcons(els.scoreboardGrid);
        refreshIcons(els.tilesGrid);
        updateUndoButton();
        requestAnimationFrame(fitTileGridToViewport);
        broadcastState();
    }

    /* =========================================================================
       TILE MODAL: TIMER, QUESTIONS, TRAPS & GIFTS
    ========================================================================= */
    function stopModalTimer() {
        if (state.timer.intervalId) {
            clearInterval(state.timer.intervalId);
            state.timer.intervalId = null;
        }
    }

    function hideTimerBar() {
        stopModalTimer();
        els.modalTimerBarWrap.classList.add('hidden');
    }

    function updateTimerUI() {
        const { remaining, total, paused } = state.timer;
        const pct = total > 0 ? Math.max(0, Math.min(100, (remaining / total) * 100)) : 0;
        els.modalTimerText.textContent = remaining > 0 ? `${remaining}s left${paused ? ' (Paused)' : ''}` : 'Time’s up!';
        els.btnTimerToggle.textContent = paused ? 'Resume' : 'Pause';
        els.modalTimerFill.style.width = `${pct}%`;

        els.modalTimerFill.classList.remove('bg-green', 'bg-orange', 'bg-pink');
        if (pct > 50) els.modalTimerFill.classList.add('bg-green');
        else if (pct > 25) els.modalTimerFill.classList.add('bg-orange');
        else els.modalTimerFill.classList.add('bg-pink');
        if (!IS_PLAYER_WINDOW) broadcastState();
    }

    function startModalTimer(seconds) {
        stopModalTimer();
        if (!seconds || seconds <= 0) {
            els.modalTimerBarWrap.classList.add('hidden');
            return;
        }
        state.timer.total = seconds;
        state.timer.remaining = seconds;
        state.timer.paused = false;
        els.modalTimerBarWrap.classList.remove('hidden');
        updateTimerUI();

        state.timer.intervalId = setInterval(() => {
            if (state.timer.paused) return;
            state.timer.remaining = Math.max(0, state.timer.remaining - 1);
            updateTimerUI();
            if (state.timer.remaining > 0 && state.timer.remaining <= 5) {
                SoundEngine.tick();
            }
            if (state.timer.remaining === 0) {
                stopModalTimer();
                SoundEngine.timeUp();
            }
        }, 1000);
    }

    function closeTileModalDOM() {
        els.modalTile.classList.add('hidden');
        if (!IS_PLAYER_WINDOW) broadcastState();
    }

    function openTile(idx) {
        const G = state.game;
        if (!G || isPickingLuckyTile) return;
        const tile = G.tiles[idx];
        if (!tile || tile.used) return;

        // Snapshot before opening so Undo reverts cleanly back to closed tile
        pushUndoSnapshot();

        tile.used = true;
        if (tile.kind === 'q') {
            G.modal = { i: idx, kind: 'q', q: tile.q, a: tile.a, img: tile.img || '', showAnswer: false, showSteal: false };
            SoundEngine.openQuestion();
            startModalTimer(G.timerSec);
        } else {
            const isTrap = tile.kind === 'trap';
            const pool = isTrap ? TRAPS : GIFTS;
            const enabledSet = new Set(isTrap ? G.enabledTraps : G.enabledGifts);
            const activePool = pool.filter(item => enabledSet.has(item.id));
            const fx = pick(activePool.length ? activePool : pool);
            G.modal = { i: idx, kind: tile.kind, fx };
            tile.outcome = tile.kind;
            tile.outcomeIcon = fx.icon;
            G.teams[G.cur].stats[isTrap ? 'traps' : 'gifts'] += 1;
            hideTimerBar();
            if (isTrap) SoundEngine.trap();
            else SoundEngine.gift();
        }

        renderGameBoard();
        renderTileModal();
    }

    function computeTargetPreview(fxId, curTeam, targetTeam, pts) {
        switch (fxId) {
            case 'give': {
                const amt = Math.min(pts, curTeam.score);
                return `Give +${amt} → ${targetTeam.score + amt}`;
            }
            case 'steal': {
                const amt = Math.min(pts, targetTeam.score);
                return `Steal +${amt} (${targetTeam.score} → ${targetTeam.score - amt})`;
            }
            case 'swap':
                return `Swap (${targetTeam.score} ↔ ${curTeam.score})`;
            default:
                return `${targetTeam.score} pts`;
        }
    }

    function computeSingleEffectPreview(fxId, curTeam, pts) {
        const s = curTeam.score;
        switch (fxId) {
            case 'lose':
                return `${curTeam.name}: ${s} → ${Math.max(0, s - pts)} pts`;
            case 'half':
                return `${curTeam.name}: ${s} → ${Math.floor(s / 2)} pts`;
            case 'skip':
                return `${curTeam.name} skips next turn`;
            case 'charity':
                return `All other teams +${pts} pts`;
            case 'last': {
                const G = state.game;
                if (!G || G.teams.length < 2) return '';
                const others = G.teams.filter(t => t !== curTeam);
                const lowest = others.reduce((min, t) => (t.score < min.score ? t : min), others[0]);
                if (lowest.score >= s) return `${curTeam.name} is already in last place`;
                return `${curTeam.name} (${s}) ↔ ${lowest.name} (${lowest.score})`;
            }
            case 'wipe':
                return `${curTeam.name}: ${s} → 0 pts`;
            case 'bonus':
                return `${curTeam.name}: ${s} → ${s + pts * 2} pts (+${pts * 2})`;
            case 'jackpot':
                return `${curTeam.name}: ${s} → ${s + pts * 3} pts (+${pts * 3})`;
            case 'double':
                return `${curTeam.name}: ${s} → ${s * 2} pts (×2)`;
            case 'party':
                return `Every team +${pts} pts`;
            case 'lead': {
                const G = state.game;
                if (!G || G.teams.length < 2) return `${curTeam.name}: ${s} → ${s + pts} pts`;
                const others = G.teams.filter(t => t !== curTeam);
                const highest = others.reduce((max, t) => (t.score > max.score ? t : max), others[0]);
                if (highest.score <= s) return `Already leading! +${pts} pts`;
                return `${curTeam.name} (${s}) ↔ ${highest.name} (${highest.score})`;
            }
            case 'extra':
                return `${curTeam.name} gets another pick!`;
            default:
                return '';
        }
    }

    function renderTileModal() {
        const G = state.game;
        const m = G && G.modal;
        if (!m) {
            closeTileModalDOM();
            return;
        }

        const meta = MODAL_META[m.kind] || MODAL_META.gift;
        els.modalTileHeader.className = `${meta.headerCls} px-5 py-3 border-b-[3px] border-line flex items-center justify-between gap-3 shrink-0`;
        els.modalTileIconWrap.innerHTML = `<i data-lucide="${meta.icon}" class="w-6 h-6 stroke-[2.5]"></i>`;
        els.modalTileTitle.textContent = meta.title;
        els.modalTileNum.textContent = `Tile #${m.i + 1}`;
        els.btnReturnTile.classList.toggle('hidden', IS_PLAYER_WINDOW || m.kind !== 'q');

        if (IS_PLAYER_WINDOW) {
            els.btnTimerToggle.classList.add('hidden');
            els.btnTimerPlus10.classList.add('hidden');
        }

        els.modalTileCard.classList.remove('animate-pop-in');
        void els.modalTileCard.offsetWidth;
        els.modalTileCard.classList.add('animate-pop-in');

        const curTeam = G.teams[G.cur];

        if (m.kind === 'q') {
            const answerBlock = m.a
                ? (m.showAnswer
                    ? `<div class="mt-card-sm border-dashed bg-green/10 px-5 py-3 text-center animate-pop-in">
                            <span class="block text-[11px] font-heading font-bold uppercase tracking-widest text-green-ink mb-0.5">Answer</span>
                            <p class="font-heading font-bold text-2xl md:text-3xl text-ink">${esc(m.a)}</p>
                       </div>`
                    : (IS_PLAYER_WINDOW ? '' : `<div class="text-center">
                            <button type="button" data-modal-act="show-answer"
                                class="mt-btn rounded-xl bg-surface-muted text-ink px-5 py-2 font-heading font-bold text-sm md:text-base uppercase inline-flex items-center gap-2">
                                <i data-lucide="eye" class="w-4 h-4 stroke-[2.5]"></i> Show Answer
                            </button>
                       </div>`))
                : '';

            const stealBlock = !IS_PLAYER_WINDOW && G.allowSteal && G.teams.length > 1
                ? (m.showSteal
                    ? `<div class="pt-3 border-t-2 border-line-muted space-y-2 animate-slide-down">
                            <p class="text-center text-xs font-extrabold uppercase tracking-wider text-ink-muted">
                                Choose team stealing +${G.pts} pts:
                            </p>
                            <div class="flex flex-wrap justify-center gap-2">
                                ${G.teams.map((t, idx) => idx === G.cur ? '' : `
                                    <button type="button" data-modal-act="steal-answer" data-team="${idx}"
                                        class="mt-btn rounded-xl px-3.5 py-1.5 font-heading font-bold text-xs uppercase"
                                        style="background:${t.color};color:${t.txt}">
                                        ${esc(t.name)} +${G.pts}
                                    </button>
                                `).join('')}
                            </div>
                       </div>`
                    : `<div class="text-center pt-0.5">
                            <button type="button" data-modal-act="toggle-steal"
                                class="text-xs font-extrabold text-ink-muted hover:text-blue-ink transition-colors underline underline-offset-4 cursor-pointer">
                                Another team wants to steal?
                            </button>
                       </div>`)
                : '';

            const hostControlsBlock = IS_PLAYER_WINDOW ? '' : `
                    <div class="grid grid-cols-2 gap-3 pt-1">
                        <button type="button" data-modal-act="right"
                            class="mt-btn rounded-2xl bg-green text-on-green py-3 px-4 font-heading font-bold text-lg md:text-xl uppercase flex items-center justify-center gap-2">
                            <i data-lucide="check" class="w-5 h-5 stroke-[3]"></i> Correct +${G.pts}
                        </button>
                        <button type="button" data-modal-act="wrong"
                            class="mt-btn rounded-2xl bg-pink text-on-pink py-3 px-4 font-heading font-bold text-lg md:text-xl uppercase flex items-center justify-center gap-2">
                            <i data-lucide="x" class="w-5 h-5 stroke-[3]"></i> Wrong
                        </button>
                    </div>
                    ${stealBlock}`;

            const imageBlock = m.img ? `
                        <div class="flex justify-center">
                            <img id="modal-tile-q-img" alt="Question visual"
                                class="max-h-[28vh] w-auto max-w-full rounded-xl border-[3px] border-line object-contain shadow-hard-sm bg-card">
                        </div>` : '';

            els.modalTileBody.innerHTML = `
                <div class="space-y-4">
                    <div class="text-center space-y-2.5">
                        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-muted border border-line-muted text-xs font-extrabold text-ink">
                            <span class="w-2.5 h-2.5 rounded-full" style="background:${curTeam.color}"></span>
                            <span>${esc(curTeam.name)}</span>
                            <span class="text-ink-muted">·</span>
                            <span class="text-blue-ink">+${G.pts} pts</span>
                        </div>
                        ${imageBlock}
                        ${m.q ? `<p class="font-heading font-bold projector-question-text text-ink">${esc(m.q)}</p>` : ''}
                    </div>
                    ${answerBlock}
                    ${hostControlsBlock}
                </div>
            `;
            if (m.img && window.KlassKitMediaInput) {
                const modalImgEl = document.getElementById('modal-tile-q-img');
                if (modalImgEl) window.KlassKitMediaInput.applyImgSrc(modalImgEl, m.img);
            }
        } else {
            const fx = m.fx;
            const isTrap = m.kind === 'trap';
            const badgeBg = isTrap ? 'bg-pink text-on-pink' : 'bg-green text-on-green';
            const badgeAnim = isTrap ? 'animate-trap-shake' : 'animate-gift-bounce';
            const previewText = fx.target ? '' : computeSingleEffectPreview(fx.id, curTeam, G.pts);

            const actionArea = IS_PLAYER_WINDOW
                ? `<div class="pt-1 text-xs font-extrabold uppercase tracking-widest text-ink-muted">
                        ${fx.target ? 'Teacher choosing target team...' : 'Waiting for teacher to apply effect...'}
                   </div>`
                : (fx.target
                ? `<div class="space-y-2 pt-1">
                        <p class="text-center text-xs font-extrabold uppercase tracking-wider text-ink-muted">
                            Choose a team
                        </p>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            ${G.teams.map((t, idx) => idx === G.cur ? '' : `
                                <button type="button" data-modal-act="target" data-team="${idx}"
                                    class="mt-btn rounded-2xl px-4 py-3 text-left flex items-center justify-between gap-2 bg-card text-ink">
                                    <span class="font-heading font-bold text-base truncate flex items-center gap-2">
                                        <span class="w-3 h-3 rounded-full shrink-0" style="background:${t.color}"></span>
                                        <span class="truncate">${esc(t.name)}</span>
                                    </span>
                                    <span class="text-xs font-extrabold text-ink-muted shrink-0">
                                        ${esc(computeTargetPreview(fx.id, curTeam, t, G.pts))}
                                    </span>
                                </button>
                            `).join('')}
                        </div>
                   </div>`
                : `<button type="button" data-modal-act="apply"
                        class="mt-btn w-full rounded-2xl bg-orange text-on-orange py-3.5 font-heading font-bold text-xl uppercase">
                        Apply
                   </button>`);

            els.modalTileBody.innerHTML = `
                <div class="text-center space-y-4">
                    <div class="flex justify-center">
                        <div class="w-20 h-20 rounded-3xl ${badgeBg} ${badgeAnim} border-4 border-line shadow-hard-md flex items-center justify-center">
                            <i data-lucide="${fx.icon}" class="w-10 h-10 stroke-[2.5]"></i>
                        </div>
                    </div>
                    <div class="space-y-1">
                        <h3 class="font-heading font-bold text-3xl md:text-4xl uppercase tracking-tight text-ink">${esc(fx.name)}</h3>
                        <p class="text-base md:text-lg font-extrabold text-ink-muted">
                            ${esc(fx.desc(G.pts))}${previewText ? ` — ${esc(previewText)}` : ''}
                        </p>
                    </div>
                    ${actionArea}
                </div>
            `;
        }

        els.modalTile.classList.remove('hidden');
        refreshIcons(els.modalTile);
        if (!IS_PLAYER_WINDOW) broadcastState();
    }

    function applyFx(fx, targetIdx) {
        const G = state.game;
        if (!G || !fx) return;
        const curIdx = G.cur;
        const curTeam = G.teams[curIdx];
        const target = typeof targetIdx === 'number' ? G.teams[targetIdx] : null;
        const P = G.pts;
        let extraTurn = false;
        let notice = '';

        switch (fx.id) {
            case 'lose': {
                const lost = Math.min(P, curTeam.score);
                curTeam.score = Math.max(0, curTeam.score - P);
                state.scoreDeltas[curIdx] = `-${lost}`;
                notice = `Bomb! ${curTeam.name} -${lost}`;
                break;
            }
            case 'half': {
                const prev = curTeam.score;
                curTeam.score = Math.floor(curTeam.score / 2);
                const diff = prev - curTeam.score;
                state.scoreDeltas[curIdx] = diff > 0 ? `-${diff}` : '½';
                notice = `Snip snip! ${curTeam.name} halved to ${curTeam.score}`;
                break;
            }
            case 'skip':
                curTeam.skip = true;
                notice = `Frozen! ${curTeam.name} skips next turn`;
                break;
            case 'charity':
                G.teams.forEach((t, idx) => {
                    if (idx !== curIdx) {
                        t.score += P;
                        state.scoreDeltas[idx] = `+${P}`;
                    }
                });
                notice = `Freebies! All other teams +${P}`;
                break;
            case 'last': {
                let lowestIdx = -1;
                G.teams.forEach((t, idx) => {
                    if (idx === curIdx) return;
                    if (lowestIdx === -1 || t.score < G.teams[lowestIdx].score) lowestIdx = idx;
                });
                if (lowestIdx !== -1 && G.teams[lowestIdx].score < curTeam.score) {
                    const lowest = G.teams[lowestIdx];
                    [curTeam.score, lowest.score] = [lowest.score, curTeam.score];
                    state.scoreDeltas[curIdx] = 'Swap';
                    state.scoreDeltas[lowestIdx] = 'Swap';
                    notice = `Slip! ${curTeam.name} ↔ ${lowest.name}`;
                } else {
                    notice = `${curTeam.name} is already in last place`;
                }
                break;
            }
            case 'wipe': {
                const lost = curTeam.score;
                curTeam.score = 0;
                state.scoreDeltas[curIdx] = lost > 0 ? `-${lost}` : '0';
                notice = `Disaster! ${curTeam.name} reset to 0`;
                break;
            }
            case 'give':
                if (target) {
                    const amt = Math.min(P, curTeam.score);
                    curTeam.score -= amt;
                    target.score += amt;
                    state.scoreDeltas[curIdx] = `-${amt}`;
                    state.scoreDeltas[targetIdx] = `+${amt}`;
                    notice = `${curTeam.name} gave +${amt} to ${target.name}`;
                }
                break;
            case 'bonus':
                curTeam.score += P * 2;
                state.scoreDeltas[curIdx] = `+${P * 2}`;
                notice = `Bonus! ${curTeam.name} +${P * 2}`;
                break;
            case 'jackpot':
                curTeam.score += P * 3;
                state.scoreDeltas[curIdx] = `+${P * 3}`;
                notice = `Jackpot! ${curTeam.name} +${P * 3}`;
                break;
            case 'double': {
                const gained = curTeam.score;
                curTeam.score *= 2;
                state.scoreDeltas[curIdx] = gained > 0 ? `+${gained}` : '×2';
                notice = `Double up! ${curTeam.name} now ${curTeam.score}`;
                break;
            }
            case 'party':
                G.teams.forEach((t, idx) => {
                    t.score += P;
                    state.scoreDeltas[idx] = `+${P}`;
                });
                notice = `Group hug! Every team +${P}`;
                break;
            case 'lead': {
                let topIdx = -1;
                G.teams.forEach((t, idx) => {
                    if (idx === curIdx) return;
                    if (topIdx === -1 || t.score > G.teams[topIdx].score) topIdx = idx;
                });
                if (topIdx !== -1 && G.teams[topIdx].score > curTeam.score) {
                    const leader = G.teams[topIdx];
                    [curTeam.score, leader.score] = [leader.score, curTeam.score];
                    state.scoreDeltas[curIdx] = 'Swap';
                    state.scoreDeltas[topIdx] = 'Swap';
                    notice = `Take the lead! ${curTeam.name} ↔ ${leader.name}`;
                } else {
                    curTeam.score += P;
                    state.scoreDeltas[curIdx] = `+${P}`;
                    notice = `Already #1! ${curTeam.name} +${P}`;
                }
                break;
            }
            case 'steal':
                if (target) {
                    const amt = Math.min(P, target.score);
                    target.score -= amt;
                    curTeam.score += amt;
                    state.scoreDeltas[curIdx] = `+${amt}`;
                    state.scoreDeltas[targetIdx] = `-${amt}`;
                    notice = `${curTeam.name} stole +${amt} from ${target.name}`;
                }
                break;
            case 'swap':
                if (target) {
                    [curTeam.score, target.score] = [target.score, curTeam.score];
                    state.scoreDeltas[curIdx] = 'Swap';
                    state.scoreDeltas[targetIdx] = 'Swap';
                    notice = `Switcheroo! ${curTeam.name} ↔ ${target.name}`;
                }
                break;
            case 'extra':
                extraTurn = true;
                break;
        }

        closeTileModalDOM();
        advanceTurn(extraTurn, notice);
    }

    function renderEndScreen() {
        const G = state.game;
        if (!G) return;

        const sorted = [...G.teams].sort((a, b) => b.score - a.score);
        const topScore = sorted[0].score;
        const winners = sorted.filter(t => t.score === topScore);

        els.endHeadline.textContent = winners.length > 1
            ? `${winners.map(w => w.name).join(' & ')} Tie!`
            : `${winners[0].name} Wins!`;

        els.endLeaderboard.innerHTML = sorted.map((t, rank) => `
            <div class="mt-card-sm px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                style="background:${t.color};color:${t.txt}">
                <div class="flex items-center gap-3 min-w-0">
                    <span class="w-9 h-9 rounded-xl bg-card text-ink border-2 border-line font-heading font-bold text-lg flex items-center justify-center shrink-0">
                        #${rank + 1}
                    </span>
                    <div class="min-w-0">
                        <div class="font-heading font-bold text-xl md:text-2xl truncate">${esc(t.name)}</div>
                        <div class="text-xs font-extrabold opacity-85">
                            Correct: ${t.stats?.right || 0} · Traps: ${t.stats?.traps || 0} · Gifts: ${t.stats?.gifts || 0}
                        </div>
                    </div>
                </div>
                <div class="font-heading font-bold text-3xl md:text-4xl tabular-nums">${t.score}</div>
            </div>
        `).join('');

        if (els.btnPlayAgain) els.btnPlayAgain.classList.toggle('hidden', IS_PLAYER_WINDOW);
        if (els.btnBackSetup) els.btnBackSetup.classList.toggle('hidden', IS_PLAYER_WINDOW);
        if (!IS_PLAYER_WINDOW) broadcastState();
    }

    /* =========================================================================
       BULK IMPORT INTEGRATION (KlassKitBulkImport)
    ========================================================================= */
    const BULK_TEMPLATE = `// ============================================================
//  KLASSKIT MYSTERY TILES (CLASSROOM BOARD GAME) TEMPLATE
//  Interactive mystery-tile game: teams uncover questions & hidden surprises.
//  Lines starting with // or single # are ignored comments.
// ============================================================
//
// Optional Heading:
// ## Set Title
//
// Format per question (mix & match freely):
// Question | Answer       (single-line pipe, tab, or semicolon pair)
// - Question              (followed by "= Answer" on the next line)
// Open speaking prompt    (answer optional — becomes an open prompt)
// Recommended: 12–25 questions per game set.

## Unit Review Questions
What is the past tense of "go"? | went
What is the opposite of "expensive"? | cheap
- Complete: She ___ (not like) pizza.
= doesn't like
Describe your favorite weekend activity.`;

    const BULK_SAMPLE = `## Unit Review Questions
What is the past tense of "go"? | went
What is the opposite of "expensive"? | cheap
- Complete: She ___ (not like) pizza.
= doesn't like
Describe your favorite weekend activity.`;

    function parseBulkMysteryImport(rawText) {
        const lines = String(rawText || '').replace(/\r\n?/g, '\n').split('\n');
        const hasDoubleHashHeader = lines.some(l => /^##+\s*\S/.test(l.trim()));
        let detectedTitle = '';
        const items = [];
        let pendingQuestion = null;

        const flushPending = () => {
            if (pendingQuestion && pendingQuestion.q) items.push(pendingQuestion);
            pendingQuestion = null;
        };

        lines.forEach(rawLine => {
            const line = rawLine.trim();
            if (!line) {
                flushPending();
                return;
            }
            if (line.startsWith('//')) return;
            if (/^##+\s*/.test(line)) {
                const candidateTitle = line.replace(/^##+\s*/, '').trim();
                if (!detectedTitle && items.length === 0 && !pendingQuestion && candidateTitle) {
                    detectedTitle = candidateTitle;
                }
                return;
            }
            if (line.startsWith('#')) {
                if (
                    !hasDoubleHashHeader &&
                    !detectedTitle &&
                    items.length === 0 &&
                    !pendingQuestion &&
                    /^#\s+\S/.test(line) &&
                    !/^#\s*(?:===|---|\/\/|format|lines starting|optional|klasskit)/i.test(line)
                ) {
                    detectedTitle = line.replace(/^#\s+/, '').trim();
                }
                return;
            }
            if (pendingQuestion && (/^=\s*/.test(line) || /^a:\s*/i.test(line))) {
                const ans = line.replace(/^(?:=\s*|a:\s*)/i, '').trim();
                pendingQuestion.a = pendingQuestion.a ? `${pendingQuestion.a} ${ans}` : ans;
                flushPending();
                return;
            }

            flushPending();
            const clean = line.replace(/^(?:[-*•]\s*|\d+[.)]\s*|q:\s*)/i, '').trim();
            let q = clean;
            let a = '';

            if (clean.includes('|')) {
                const parts = clean.split('|');
                q = parts[0].trim();
                a = parts.slice(1).join('|').trim();
            } else if (clean.includes('\t')) {
                const parts = clean.split('\t');
                q = parts[0].trim();
                a = parts.slice(1).join(' ').trim();
            } else if (clean.includes(';')) {
                const parts = clean.split(';');
                q = parts[0].trim();
                a = parts.slice(1).join(';').trim();
            }

            if (q) {
                pendingQuestion = { q, a };
                if (a) flushPending();
            }
        });
        flushPending();

        const warnings = [];
        const withAnswers = items.filter(it => it.a).length;
        if (items.length > 0 && withAnswers < items.length) {
            warnings.push(`${items.length - withAnswers} question(s) have no answer and will appear as open prompts.`);
        }

        const badges = items.slice(0, 6).map((it, idx) => ({
            tag: `Q${idx + 1}`,
            label: it.q,
            meta: it.a ? `Ans: ${it.a}` : 'Open prompt',
            tone: ['blue', 'pink', 'green', 'orange'][idx % 4]
        }));
        if (items.length > 6) {
            badges.push({
                tag: `+${items.length - 6}`,
                label: `${items.length - 6} more questions ready`,
                meta: 'Full list',
                tone: 'slate'
            });
        }

        return { title: detectedTitle, items, warnings, badges };
    }

    function openBulkImportModal() {
        if (!window.KlassKitBulkImport) {
            showToast('Paste List is unavailable.', 'error');
            return;
        }
        if (!state.bulkImportModal) {
            state.bulkImportModal = window.KlassKitBulkImport.create({
                id: 'mt-bulk-import-overlay',
                title: 'Bulk Import Questions',
                subtitle: 'Board game questions — copy AI template or paste below',
                accentColor: 'orange',
                unitLabel: 'question',
                unitLabelPlural: 'questions',
                guideItems: [
                    { label: 'Pipe Format', syntax: 'Question | Answer', color: 'blue', desc: 'Fast single-line format. Answer is optional.' },
                    { label: 'Two-Line Pairs', syntax: '- Question\n= Answer', color: 'green', desc: 'Use - Question and = Answer (or Q: / A:).' },
                    { label: 'Set Title', syntax: '## Set Title', color: 'pink', desc: 'Optional heading updates the active set name.' }
                ],
                tips: [
                    '<strong>Open Prompts:</strong> Omit the answer to create open-ended speaking or discussion tiles.',
                    '<strong>Comments:</strong> Lines starting with <code>//</code> or single <code>#</code> are ignored.'
                ],
                placeholder: BULK_SAMPLE,
                template: BULK_TEMPLATE,
                sample: BULK_SAMPLE,
                options: [
                    { id: 'replaceExisting', label: 'Replace current questions (uncheck to append)', defaultChecked: true },
                    { id: 'saveSet', label: 'Save immediately to Your Saved Sets', defaultChecked: false }
                ],
                confirmText: 'Import Questions',
                parse: parseBulkMysteryImport,
                onCopyTemplate: () => showToast('Template copied!', 'warning'),
                onImport: (result, opts) => {
                    if (!result || !result.items || result.items.length === 0) return false;
                    const existing = opts && opts.replaceExisting ? [] : getSetupQuestions();
                    setSetupQuestions([...existing, ...result.items]);
                    if (result.title) state.setup.title = result.title;
                    if (opts && opts.saveSet && setsLib) {
                        setsLib.saveSetWithTitle(state.setup.title || 'Imported Set', { saveAsCopy: true });
                    } else {
                        saveDraftToLocal();
                    }
                    renderSetup();
                    showToast(`Imported ${result.items.length} questions!`, 'success');
                    return true;
                }
            });
        }
        state.bulkImportModal.open();
    }

    /* =========================================================================
       EVENT WIRING
    ========================================================================= */
    function resolveQuestionOutcome(action, targetIdx) {
        const G = state.game;
        const m = G && G.modal;
        if (!m || m.kind !== 'q') return;

        stopModalTimer();
        let notice = '';

        if (action === 'right') {
            G.teams[G.cur].score += G.pts;
            G.teams[G.cur].stats.right += 1;
            G.tiles[m.i].outcome = 'right';
            state.scoreDeltas[G.cur] = `+${G.pts}`;
            notice = `${G.teams[G.cur].name} +${G.pts} pts!`;
            SoundEngine.correct();
        } else if (action === 'wrong') {
            G.tiles[m.i].outcome = 'wrong';
            notice = `${G.teams[G.cur].name} missed`;
            SoundEngine.wrong();
        } else if (action === 'steal-answer') {
            if (G.teams[targetIdx]) {
                G.teams[targetIdx].score += G.pts;
                G.teams[targetIdx].stats.right += 1;
                state.scoreDeltas[targetIdx] = `+${G.pts}`;
                notice = `${G.teams[targetIdx].name} stole +${G.pts} pts!`;
            }
            G.tiles[m.i].outcome = 'right';
            SoundEngine.correct();
        }

        closeTileModalDOM();
        advanceTurn(false, notice);
    }

    function bindEvents() {
        // Sound, Theme, Fullscreen, Student View & Help
        els.btnSound.addEventListener('click', () => {
            const muted = SoundEngine.toggleMute();
            els.iconSoundOn.classList.toggle('hidden', muted);
            els.iconSoundOff.classList.toggle('hidden', !muted);
            showToast(muted ? 'Sound muted' : 'Sound on', 'info');
        });

        els.btnTheme.addEventListener('click', toggleDarkMode);
        if (els.btnFullscreen) els.btnFullscreen.addEventListener('click', toggleFullscreen);
        document.addEventListener('fullscreenchange', syncFullscreenUI);
        window.addEventListener('klasskit:theme-change', broadcastState);

        if (els.btnStudentView) {
            els.btnStudentView.addEventListener('click', openStudentView);
        }

        els.btnHelp.addEventListener('click', () => {
            els.modalHelp.classList.remove('hidden');
            refreshIcons(els.modalHelp);
            SoundEngine.click();
        });
        els.btnCloseHelp.addEventListener('click', () => els.modalHelp.classList.add('hidden'));
        els.modalHelp.addEventListener('click', e => {
            if (e.target === els.modalHelp) els.modalHelp.classList.add('hidden');
        });

        // Quick / Custom Mode Pill
        if (els.btnModeQuick) {
            els.btnModeQuick.addEventListener('click', () => {
                SoundEngine.click();
                setSetupMode('quick');
            });
        }
        if (els.btnModeCustom) {
            els.btnModeCustom.addEventListener('click', () => {
                SoundEngine.click();
                setSetupMode('custom');
            });
        }

        // Quick Mode Library & New Set Triggers
        if (els.btnQuickLibrary) {
            els.btnQuickLibrary.addEventListener('click', () => {
                SoundEngine.click();
                if (setsLib && typeof setsLib.openLibrary === 'function') {
                    setsLib.openLibrary();
                } else {
                    showToast('Library is loading…', 'info');
                }
            });
        }
        if (els.btnQuickNewSet) {
            els.btnQuickNewSet.addEventListener('click', () => {
                SoundEngine.click();
                if (setsLib && typeof setsLib.createNew === 'function') {
                    setsLib.createNew();
                } else {
                    state.activeSetId = null;
                    state.setup.title = 'New Custom Set';
                    setSetupQuestions([]);
                    renderSetup();
                }
                showToast('Started a fresh question list', 'info');
            });
        }

        // Header In-Game Actions
        els.btnUndo.addEventListener('click', undoLastAction);

        els.btnEndGame.addEventListener('click', () => {
            showSystemModal({
                title: 'Match Menu',
                message: 'Show final results now, reshuffle with the current setup, or return to Setup.',
                headerClass: 'bg-pink text-on-pink',
                cancelText: 'Keep Playing',
                confirmText: 'End & Show Podium',
                confirmClass: 'bg-green text-on-green',
                extraActions: [
                    {
                        label: 'Reshuffle Board',
                        className: 'bg-orange text-on-orange',
                        onClick: () => startNewGame()
                    },
                    {
                        label: 'Back to Setup',
                        className: 'bg-blue text-on-blue',
                        onClick: () => {
                            cancelLuckyPick();
                            stopModalTimer();
                            closeTileModalDOM();
                            state.game = null;
                            saveDraftToLocal();
                            switchView('setup');
                            renderSetup();
                        }
                    }
                ],
                onConfirm: () => finishGame()
            });
        });

        // Resume Match Banner
        els.btnResumeMatch.addEventListener('click', () => {
            if (!state.pendingResumeGame) return;
            state.game = state.pendingResumeGame;
            state.game.modal = null;
            state.pendingResumeGame = null;
            switchView('game');
            renderGameBoard();
            showToast('Resumed match!', 'success');
        });

        els.btnDiscardMatch.addEventListener('click', () => {
            state.pendingResumeGame = null;
            state.game = null;
            els.resumeBanner.classList.add('hidden');
            saveDraftToLocal();
        });

        // Team Setup Controls
        els.teamCountGroup.addEventListener('click', e => {
            const btn = e.target.closest('[data-team-count]');
            if (!btn) return;
            state.setup.teamCount = Number(btn.dataset.teamCount);
            SoundEngine.click();
            renderTeamSetup();
            saveDraftToLocal();
        });

        els.teamList.addEventListener('click', e => {
            const swatchBtn = e.target.closest('[data-cycle-color]');
            if (!swatchBtn) return;
            const i = Number(swatchBtn.dataset.cycleColor);
            state.setup.teamColors[i] = ((state.setup.teamColors[i] ?? i) + 1) % TEAM_PALETTE.length;
            SoundEngine.click();
            renderTeamSetup();
            saveDraftToLocal();
        });

        els.teamList.addEventListener('input', e => {
            const inp = e.target.closest('[data-team-name]');
            if (!inp) return;
            state.setup.teamNames[Number(inp.dataset.teamName)] = inp.value;
            saveDraftToLocal(true);
        });

        els.btnShuffleTeams.addEventListener('click', () => {
            const count = state.setup.teamCount;
            const mixed = shuffle(Array.from({ length: count }, (_, i) => ({
                name: state.setup.teamNames[i],
                color: state.setup.teamColors[i]
            })));
            mixed.forEach((item, i) => {
                state.setup.teamNames[i] = item.name;
                state.setup.teamColors[i] = item.color;
            });
            SoundEngine.click();
            renderTeamSetup();
            saveDraftToLocal();
            showToast('Team order mixed up!', 'info');
        });

        // Board & Rules Controls
        if (els.simpleSizeGroup) {
            els.simpleSizeGroup.addEventListener('click', e => {
                const chip = e.target.closest('.simple-size-chip');
                if (!chip) return;
                state.setup.simpleSize = chip.dataset.simpleSize || 'auto';
                SoundEngine.click();
                updateTileCountsSummary();
                saveDraftToLocal();
            });
        }

        els.inputPts.addEventListener('input', () => {
            state.setup.pts = Math.max(1, parseInt(els.inputPts.value, 10) || 1);
            updateTileCountsSummary();
            saveDraftToLocal(true);
        });
        els.inputTraps.addEventListener('input', () => {
            state.setup.traps = Math.max(0, parseInt(els.inputTraps.value, 10) || 0);
            updateTileCountsSummary();
            saveDraftToLocal(true);
        });
        els.inputGifts.addEventListener('input', () => {
            state.setup.gifts = Math.max(0, parseInt(els.inputGifts.value, 10) || 0);
            updateTileCountsSummary();
            saveDraftToLocal(true);
        });
        if (els.selectMaxQuestions) {
            els.selectMaxQuestions.addEventListener('change', () => {
                state.setup.maxQuestions = Math.max(0, parseInt(els.selectMaxQuestions.value, 10) || 0);
                updateTileCountsSummary();
                saveDraftToLocal();
            });
        }
        els.quickPtsGroup.addEventListener('click', e => {
            const chip = e.target.closest('.pts-chip');
            if (!chip) return;
            state.setup.pts = Number(chip.dataset.pts);
            els.inputPts.value = state.setup.pts;
            SoundEngine.click();
            updateTileCountsSummary();
            saveDraftToLocal();
        });
        els.selectTimer.addEventListener('change', () => {
            state.setup.timerSec = Number(els.selectTimer.value) || 0;
            saveDraftToLocal();
        });
        els.toggleRevealBadge.addEventListener('change', () => {
            state.setup.revealBadge = els.toggleRevealBadge.checked;
            saveDraftToLocal();
        });
        els.toggleAllowSteal.addEventListener('change', () => {
            state.setup.allowSteal = els.toggleAllowSteal.checked;
            saveDraftToLocal();
        });

        // Traps & Gifts Selector
        const handlePoolClick = e => {
            const btn = e.target.closest('[data-pool-id]');
            if (!btn) return;
            const kind = btn.dataset.poolKind;
            const id = btn.dataset.poolId;
            const key = kind === 'trap' ? 'enabledTraps' : 'enabledGifts';
            const list = state.setup[key];
            if (list.includes(id)) {
                if (list.length <= 1) {
                    showToast(`Keep at least 1 ${kind} active.`, 'warning');
                    return;
                }
                state.setup[key] = list.filter(x => x !== id);
            } else {
                state.setup[key] = [...list, id];
            }
            SoundEngine.click();
            renderPowerUpPools();
            saveDraftToLocal();
        };
        els.poolTraps.addEventListener('click', handlePoolClick);
        els.poolGifts.addEventListener('click', handlePoolClick);

        // Starter Packs Strip
        els.presetsStrip.addEventListener('click', e => {
            const btn = e.target.closest('[data-load-preset]');
            if (!btn) return;
            const preset = state.presets.find(p => p.id === btn.dataset.loadPreset);
            if (preset) {
                SoundEngine.click();
                applySetData(preset);
            }
        });

        // Question Editor Controls
        els.tabModeText.addEventListener('click', () => {
            state.editorMode = 'text';
            SoundEngine.click();
            renderEditorMode();
        });
        els.tabModeCards.addEventListener('click', () => {
            state.editorMode = 'cards';
            SoundEngine.click();
            renderEditorMode();
        });

        els.inputQuestionsText.addEventListener('input', () => {
            syncQuestionsFromText(els.inputQuestionsText.value);
            updateTileCountsSummary();
            saveDraftToLocal(true);
        });

        els.visualCardsList.addEventListener('input', e => {
            if (!e.target.closest('[data-card-field]')) return;
            if (!Array.isArray(state.setup.questions)) {
                state.setup.questions = getSetupQuestions();
            }
            const rowEl = e.target.closest('[data-card-row]');
            const idx = Number(rowEl?.dataset.cardRow);
            if (!Number.isInteger(idx) || idx < 0 || !rowEl) return;
            const qVal = (rowEl.querySelector('[data-card-field="q"]')?.value || '').trim();
            const aVal = (rowEl.querySelector('[data-card-field="a"]')?.value || '').trim();
            const existing = state.setup.questions[idx] || { q: '', a: '', img: '' };
            state.setup.questions[idx] = { ...existing, q: qVal, a: aVal };
            state.setup.questionsText = questionsToText(state.setup.questions);
            updateTileCountsSummary();
            saveDraftToLocal(true);
        });

        els.visualCardsList.addEventListener('change', async e => {
            const fileInput = e.target.closest('[data-card-file]');
            if (!fileInput) return;
            const file = fileInput.files && fileInput.files[0];
            if (!file) return;
            const idx = Number(fileInput.dataset.cardFile);
            const rowEl = fileInput.closest('[data-card-row]');
            const uploadBtn = rowEl?.querySelector(`button[data-card-img-upload="${idx}"]`);
            const originalHTML = uploadBtn ? uploadBtn.innerHTML : '';
            if (uploadBtn) {
                uploadBtn.disabled = true;
                uploadBtn.innerHTML = '<i data-lucide="loader-2" class="w-3.5 h-3.5 animate-spin"></i>';
                refreshIcons(uploadBtn);
            }
            try {
                const imgUrl = await window.KlassKitMediaInput.uploadFile(file, {
                    toolId: TOOL_KEY,
                    setId: state.activeSetId || null
                });
                const rows = getSetupQuestions();
                if (rows[idx]) {
                    rows[idx].img = imgUrl;
                    setSetupQuestions(rows);
                    renderVisualCards();
                    updateTileCountsSummary();
                    saveDraftToLocal();
                    showToast('Image attached!', 'success');
                }
            } catch (err) {
                console.error('Image upload failed:', err);
                showToast(err.message || 'Could not upload image.', 'error');
            } finally {
                fileInput.value = '';
                if (uploadBtn && uploadBtn.isConnected) {
                    uploadBtn.disabled = false;
                    uploadBtn.innerHTML = originalHTML;
                    refreshIcons(uploadBtn);
                }
            }
        });

        els.visualCardsList.addEventListener('click', async e => {
            const uploadBtn = e.target.closest('[data-card-img-upload]');
            if (uploadBtn) {
                const fileInput = els.visualCardsList.querySelector(`[data-card-file="${uploadBtn.dataset.cardImgUpload}"]`);
                if (fileInput) fileInput.click();
                return;
            }
            const urlBtn = e.target.closest('[data-card-img-url]');
            if (urlBtn) {
                const idx = Number(urlBtn.dataset.cardImgUrl);
                const rows = getSetupQuestions();
                const result = await window.KlassKitMediaInput.promptImageUrl({
                    title: 'Question Image Link',
                    currentUrl: rows[idx]?.img || '',
                    toolId: TOOL_KEY,
                    setId: state.activeSetId || null
                });
                if (result === null) return;
                const next = getSetupQuestions();
                if (next[idx]) {
                    next[idx].img = result;
                    setSetupQuestions(next);
                    renderVisualCards();
                    updateTileCountsSummary();
                    saveDraftToLocal();
                    if (result) showToast('Image saved!', 'success');
                }
                return;
            }
            const libBtn = e.target.closest('[data-card-img-lib]');
            if (libBtn) {
                const idx = Number(libBtn.dataset.cardImgLib);
                const result = await window.KlassKitMediaInput.pickFromLibrary({ title: 'Pick Question Image' });
                if (!result) return;
                const next = getSetupQuestions();
                if (next[idx]) {
                    next[idx].img = result;
                    setSetupQuestions(next);
                    renderVisualCards();
                    updateTileCountsSummary();
                    saveDraftToLocal();
                    showToast('Image attached!', 'success');
                }
                return;
            }
            const delImgBtn = e.target.closest('[data-card-img-del]');
            if (delImgBtn) {
                const idx = Number(delImgBtn.dataset.cardImgDel);
                const rows = getSetupQuestions();
                if (rows[idx]) {
                    rows[idx].img = '';
                    setSetupQuestions(rows);
                    SoundEngine.click();
                    renderVisualCards();
                    updateTileCountsSummary();
                    saveDraftToLocal();
                }
                return;
            }
            const delBtn = e.target.closest('[data-card-del]');
            if (delBtn) {
                const rows = getSetupQuestions();
                rows.splice(Number(delBtn.dataset.cardDel), 1);
                setSetupQuestions(rows);
                SoundEngine.click();
                renderVisualCards();
                updateTileCountsSummary();
                saveDraftToLocal();
                return;
            }
            const moveBtn = e.target.closest('[data-card-move]');
            if (moveBtn) {
                const idx = Number(moveBtn.dataset.cardMove);
                const targetIdx = idx + Number(moveBtn.dataset.dir);
                const rows = getSetupQuestions();
                if (targetIdx < 0 || targetIdx >= rows.length) return;
                [rows[idx], rows[targetIdx]] = [rows[targetIdx], rows[idx]];
                setSetupQuestions(rows);
                SoundEngine.click();
                renderVisualCards();
                saveDraftToLocal();
            }
        });

        els.btnAddQCard.addEventListener('click', () => {
            const rows = getSetupQuestions();
            rows.push({ q: 'New question?', a: '', img: '' });
            setSetupQuestions(rows);
            SoundEngine.click();
            renderVisualCards();
            updateTileCountsSummary();
            saveDraftToLocal();
            const inputs = els.visualCardsList.querySelectorAll('[data-card-field="q"]');
            if (inputs.length) {
                const last = inputs[inputs.length - 1];
                last.focus();
                last.select();
            }
        });

        els.btnShuffleQuestions.addEventListener('click', () => {
            const rows = getSetupQuestions();
            if (rows.length < 2) return;
            setSetupQuestions(shuffle(rows));
            SoundEngine.click();
            renderEditorMode();
            saveDraftToLocal();
            showToast('Question list shuffled!', 'warning');
        });

        els.btnBulkImport.addEventListener('click', openBulkImportModal);
        if (els.btnBulkImportTop) els.btnBulkImportTop.addEventListener('click', openBulkImportModal);
        els.btnStartGame.addEventListener('click', () => startNewGame());
        if (els.btnStartGameTop) els.btnStartGameTop.addEventListener('click', () => startNewGame());

        // rAF-coalesced Resize & ResizeObserver
        window.addEventListener('resize', scheduleFitTileGrid);
        if (typeof ResizeObserver === 'function' && els.tilesGridWrap) {
            gridResizeObserver = new ResizeObserver(scheduleFitTileGrid);
            gridResizeObserver.observe(els.tilesGridWrap);
        }

        // Game Board Events
        els.scoreboardGrid.addEventListener('click', e => {
            const adj = e.target.closest('[data-adj-team]');
            if (!adj || !state.game) return;
            pushUndoSnapshot();
            const i = Number(adj.dataset.adjTeam);
            const delta = Number(adj.dataset.adjDir) * state.game.pts;
            const team = state.game.teams[i];
            const prev = team.score;
            team.score = Math.max(0, team.score + delta);
            const diff = team.score - prev;
            if (diff !== 0) state.scoreDeltas[i] = diff > 0 ? `+${diff}` : `${diff}`;
            SoundEngine.click();
            saveDraftToLocal();
            renderGameBoard();
        });

        els.tilesGrid.addEventListener('click', e => {
            const tileBtn = e.target.closest('[data-open-tile]');
            if (!tileBtn) return;
            openTile(Number(tileBtn.dataset.openTile));
        });

        if (els.btnRandomTile) {
            els.btnRandomTile.addEventListener('click', pickRandomTile);
        }

        // Tile Modal Actions
        els.btnReturnTile.addEventListener('click', () => {
            const G = state.game;
            const m = G && G.modal;
            if (!m || m.kind !== 'q') return;
            hideTimerBar();
            closeTileModalDOM();
            G.tiles[m.i].used = false;
            G.tiles[m.i].outcome = null;
            G.modal = null;
            if (G.history && G.history.length > 0) G.history.pop();
            SoundEngine.click();
            saveDraftToLocal();
            renderGameBoard();
            showToast(`Returned Tile #${m.i + 1}`, 'info');
        });

        els.btnTimerToggle.addEventListener('click', () => {
            state.timer.paused = !state.timer.paused;
            SoundEngine.click();
            updateTimerUI();
        });

        els.btnTimerPlus10.addEventListener('click', () => {
            state.timer.total += 10;
            state.timer.remaining += 10;
            SoundEngine.click();
            updateTimerUI();
        });

        els.modalTileBody.addEventListener('click', e => {
            const btn = e.target.closest('[data-modal-act]');
            if (!btn || !state.game || !state.game.modal) return;
            const m = state.game.modal;
            const action = btn.dataset.modalAct;

            if (action === 'show-answer') {
                m.showAnswer = true;
                SoundEngine.click();
                renderTileModal();
            } else if (action === 'toggle-steal') {
                m.showSteal = true;
                SoundEngine.click();
                renderTileModal();
            } else if (action === 'right' || action === 'wrong' || action === 'steal-answer') {
                resolveQuestionOutcome(action, Number(btn.dataset.team));
            } else if (action === 'apply') {
                SoundEngine.click();
                applyFx(m.fx, null);
            } else if (action === 'target') {
                SoundEngine.click();
                applyFx(m.fx, Number(btn.dataset.team));
            }
        });

        // End Screen Buttons
        els.btnPlayAgain.addEventListener('click', () => startNewGame());
        els.btnBackSetup.addEventListener('click', () => {
            state.game = null;
            saveDraftToLocal();
            switchView('setup');
            renderSetup();
        });

        // Keyboard Shortcuts
        document.addEventListener('keydown', e => {
            if (document.querySelector('.kk-import-overlay.open, .kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open')) return;
            const tag = e.target?.tagName ? e.target.tagName.toLowerCase() : '';
            const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';

            if (e.key === 'Escape') {
                if (!els.modalSystem.classList.contains('hidden')) {
                    els.modalSystem.classList.add('hidden');
                    return;
                }
                if (!els.modalHelp.classList.contains('hidden')) {
                    els.modalHelp.classList.add('hidden');
                    return;
                }
            }

            if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

            const modalOpen = !els.modalTile.classList.contains('hidden');
            const key = e.key.toLowerCase();

            if (modalOpen) {
                const m = state.game && state.game.modal;
                if (e.code === 'Space' && m && m.kind === 'q' && m.a && !m.showAnswer) {
                    e.preventDefault();
                    m.showAnswer = true;
                    SoundEngine.click();
                    renderTileModal();
                    return;
                }
                if (key === 'c' && m && m.kind === 'q') {
                    e.preventDefault();
                    resolveQuestionOutcome('right');
                    return;
                }
                if (key === 'w' && m && m.kind === 'q') {
                    e.preventDefault();
                    resolveQuestionOutcome('wrong');
                    return;
                }
                if (key === 't' && !els.modalTimerBarWrap.classList.contains('hidden')) {
                    e.preventDefault();
                    els.btnTimerToggle.click();
                    return;
                }
                if (e.key === 'Enter') {
                    const applyBtn = els.modalTileBody.querySelector('[data-modal-act="apply"]');
                    if (applyBtn) {
                        e.preventDefault();
                        applyBtn.click();
                    }
                    return;
                }
            } else if (state.view === 'game') {
                if (key === 'z') {
                    e.preventDefault();
                    undoLastAction();
                    return;
                }
                if (key === 'r') {
                    e.preventDefault();
                    pickRandomTile();
                    return;
                }
            }

            if (key === 'f') {
                e.preventDefault();
                toggleFullscreen();
                return;
            }
            if (key === 'm') {
                els.btnSound.click();
            }
        });

        // Clean teardown on unload
        window.addEventListener('beforeunload', () => {
            if (draftSaveTimerId) flushDraftSave();
            cancelLuckyPick();
            stopModalTimer();
            if (broadcastRafId) cancelAnimationFrame(broadcastRafId);
            if (resizeRafId) cancelAnimationFrame(resizeRafId);
            if (gridResizeObserver) gridResizeObserver.disconnect();
            if (bc) bc.close();
        });
    }

    /* =========================================================================
       BROADCASTCHANNEL STUDENT VIEW SYNC (10-Theme + Dark Mode + Live Stage)
    ========================================================================= */
    function getActiveColorTheme() {
        if (window.KlassKitTheme && typeof window.KlassKitTheme.getColorTheme === 'function') {
            return window.KlassKitTheme.getColorTheme();
        }
        return document.documentElement.getAttribute('data-theme') || 'nusantara';
    }

    function buildPlayerPayload() {
        const G = state.game;
        const theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
        const colorTheme = getActiveColorTheme();
        if (!G || state.view === 'setup') {
            return { type: 'state-update', view: 'waiting', theme, colorTheme };
        }

        let safeModal = null;
        if (G.modal) {
            if (G.modal.kind === 'q') {
                safeModal = {
                    i: G.modal.i,
                    kind: 'q',
                    q: G.modal.q,
                    img: G.modal.img || '',
                    a: G.modal.showAnswer ? G.modal.a : '',
                    showAnswer: !!G.modal.showAnswer
                };
            } else {
                safeModal = {
                    i: G.modal.i,
                    kind: G.modal.kind,
                    fx: G.modal.fx ? {
                        id: G.modal.fx.id,
                        icon: G.modal.fx.icon,
                        name: G.modal.fx.name,
                        target: !!G.modal.fx.target
                    } : null
                };
            }
        }

        return {
            type: 'state-update',
            view: state.view,
            theme,
            colorTheme,
            lastNotice: state.lastNotice || '',
            scoreDeltas: state.lastBroadcastDeltas || {},
            timer: {
                active: Boolean(G.modal && G.modal.kind === 'q' && G.timerSec > 0 && state.timer.total > 0),
                remaining: state.timer.remaining,
                total: state.timer.total,
                paused: state.timer.paused
            },
            game: {
                setTitle: G.setTitle,
                cur: G.cur,
                pts: G.pts,
                revealBadge: G.revealBadge,
                teams: G.teams,
                tiles: G.tiles.map(t => ({
                    used: !!t.used,
                    outcome: t.used ? t.outcome : null,
                    outcomeIcon: t.used ? t.outcomeIcon : null
                })),
                modal: safeModal
            }
        };
    }

    function broadcastState() {
        if (!bc || IS_PLAYER_WINDOW || broadcastRafId) return;
        broadcastRafId = requestAnimationFrame(() => {
            broadcastRafId = null;
            try {
                bc.postMessage(buildPlayerPayload());
            } catch (err) {
                console.warn('[Mystery Tiles] Broadcast error:', err);
            }
        });
    }

    function openStudentView() {
        if (IS_PLAYER_WINDOW) return;
        if (window.KlassKitStudentView) {
            window.KlassKitStudentView.broadcast({
                appId: 'mystery-tiles',
                appTitle: 'Mystery Tiles',
                url: location.href
            });
            return;
        }
        const win = window.open('index.html?player=1', 'klasskit_mystery_tiles_player', 'noopener');
        if (!win) {
            showToast('Popup blocked — allow popups for Student View', 'error');
        }
    }

    let lastPlayerBoardSig = null;
    let lastPlayerModalSig = null;

    function applyPlayerState(payload) {
        if (!payload || payload.type !== 'state-update') return;
        if (payload.colorTheme && window.KlassKitTheme?.applyColorTheme) {
            window.KlassKitTheme.applyColorTheme(payload.colorTheme);
        }
        if (payload.theme) {
            document.documentElement.classList.toggle('dark', payload.theme === 'dark');
        }

        if (payload.view === 'waiting' || !payload.game) {
            state.game = null;
            lastPlayerBoardSig = null;
            lastPlayerModalSig = null;
            hideTimerBar();
            closeTileModalDOM();
            switchView('waiting');
            refreshIcons(els.viewPlayerWaiting);
            return;
        }

        const incoming = payload.game;
        if (incoming.modal && incoming.modal.fx) {
            const fxId = incoming.modal.fx.id;
            const lookup = (incoming.modal.kind === 'trap' ? TRAP_BY_ID : GIFT_BY_ID).get(fxId);
            incoming.modal.fx = {
                ...incoming.modal.fx,
                desc: lookup ? lookup.desc : () => ''
            };
        }

        state.game = incoming;
        state.lastNotice = payload.lastNotice || '';
        state.scoreDeltas = payload.scoreDeltas || {};

        if (payload.view === 'end') {
            lastPlayerBoardSig = null;
            lastPlayerModalSig = null;
            closeTileModalDOM();
            switchView('end');
            renderEndScreen();
            return;
        }

        const wasGameView = state.view === 'game';
        if (!wasGameView) switchView('game');

        const boardSig = JSON.stringify({
            cur: incoming.cur,
            pts: incoming.pts,
            revealBadge: incoming.revealBadge,
            lastNotice: state.lastNotice,
            teams: incoming.teams,
            tiles: incoming.tiles
        });
        if (!wasGameView || boardSig !== lastPlayerBoardSig) {
            lastPlayerBoardSig = boardSig;
            renderGameBoard();
        }

        if (incoming.modal) {
            const tState = payload.timer || {};
            if (tState.active) {
                state.timer.remaining = tState.remaining;
                state.timer.total = tState.total;
                state.timer.paused = tState.paused;
                els.modalTimerBarWrap.classList.remove('hidden');
                updateTimerUI();
            } else {
                els.modalTimerBarWrap.classList.add('hidden');
            }
            const modalSig = JSON.stringify({
                i: incoming.modal.i,
                kind: incoming.modal.kind,
                q: incoming.modal.q,
                img: incoming.modal.img || '',
                a: incoming.modal.a,
                showAnswer: incoming.modal.showAnswer,
                fxId: incoming.modal.fx ? incoming.modal.fx.id : null
            });
            if (modalSig !== lastPlayerModalSig || els.modalTile.classList.contains('hidden')) {
                lastPlayerModalSig = modalSig;
                renderTileModal();
            }
        } else {
            lastPlayerModalSig = null;
            els.modalTimerBarWrap.classList.add('hidden');
            closeTileModalDOM();
        }
    }

    if (bc) {
        bc.onmessage = event => {
            const msg = event && event.data;
            if (!msg) return;
            if (!IS_PLAYER_WINDOW && msg.type === 'player-ready') {
                broadcastState();
            } else if (IS_PLAYER_WINDOW && msg.type === 'state-update') {
                applyPlayerState(msg);
            }
        };
    }

    /* =========================================================================
       BOOTSTRAP
    ========================================================================= */
    async function init() {
        if (IS_PLAYER_WINDOW) {
            document.body.classList.add('player-view');
            if (els.qcModeWrap) els.qcModeWrap.classList.add('hidden');
            if (els.playerViewBadge) {
                els.playerViewBadge.classList.remove('hidden');
                els.playerViewBadge.classList.add('inline-flex');
            }
            if (els.btnSound) els.btnSound.classList.add('hidden');
            if (els.btnHelp) els.btnHelp.classList.add('hidden');
            if (els.resumeBanner) els.resumeBanner.classList.add('hidden');
            if (els.btnFullscreen) els.btnFullscreen.addEventListener('click', toggleFullscreen);
            document.addEventListener('fullscreenchange', syncFullscreenUI);
            if (els.btnTheme) els.btnTheme.addEventListener('click', toggleDarkMode);
            window.addEventListener('resize', scheduleFitTileGrid);
            if (typeof ResizeObserver === 'function' && els.tilesGridWrap) {
                gridResizeObserver = new ResizeObserver(scheduleFitTileGrid);
                gridResizeObserver.observe(els.tilesGridWrap);
            }
            window.addEventListener('beforeunload', () => {
                if (gridResizeObserver) gridResizeObserver.disconnect();
                if (bc) bc.close();
            });
            switchView('waiting');
            refreshIcons(document);
            if (bc) bc.postMessage({ type: 'player-ready' });
            return;
        }

        try {
            if (typeof requireAuth === 'function') {
                const ok = await requireAuth();
                if (!ok) return;
            }
        } catch (err) {
            console.warn('[Mystery Tiles] requireAuth failed:', err);
        }

        const muted = SoundEngine.isMuted();
        els.iconSoundOn.classList.toggle('hidden', muted);
        els.iconSoundOff.classList.toggle('hidden', !muted);

        bindEvents();
        await loadInitialData();
        switchView('setup');
        refreshIcons(document);
    }

    document.addEventListener('DOMContentLoaded', init);
})();
