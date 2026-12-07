// --- Tailwind Configuration ---
if (typeof tailwind !== 'undefined') {
    tailwind.config = {
        darkMode: 'class',
        theme: {
            extend: {
                colors: {
                    brand: {
                        pink: '#FF6B95',
                        orange: '#FF8C42',
                        green: '#00E676',
                        blue: '#2979FF',
                        purple: '#A855F7',
                        yellow: '#FACC15',
                        red: '#EF4444',
                        slate: '#64748B',
                        dark: '#1e293b',
                        chalk: '#f8fafc',
                    }
                },
                fontFamily: {
                    sans: ['Nunito', 'sans-serif'],
                    heading: ['Fredoka', 'sans-serif'],
                },
                boxShadow: {
                    'neo': '4px 4px 0px 0px rgba(30, 41, 59, 1)',
                    'neo-sm': '2px 2px 0px 0px rgba(30, 41, 59, 1)',
                    'neo-lg': '8px 8px 0px 0px rgba(30, 41, 59, 1)',
                }
            }
        }
    };
}

// --- Quiz Block Game Logic ---
const QuizBlock = (function() {

    // --- Helper: Create fresh 2D questions array without shared object references ---
    function createQuestionsGrid(rows, cols, pointMultiplier = 100) {
        return Array.from({ length: rows }, (_, r) =>
            Array.from({ length: cols }, () => ({
                q: "Edit Me",
                a: "Answer",
                points: (r + 1) * pointMultiplier,
                bonus: false
            }))
        );
    }

    function createVisitedGrid(rows, cols) {
        return Array.from({ length: rows }, () =>
            Array.from({ length: cols }, () => false)
        );
    }

    // --- Config & Default State ---
    function createDefaultState() {
        return {
            gameName: "Classroom Quiz",
            activeGameId: null,
            sourcePresetId: null,
            hasCustomEdits: false,
            updatedAt: 0,
            timerDuration: 15,
            pointMultiplier: 100,
            categories: ["Grammar", "Vocab", "Spelling", "Mystery", "Speaking"],
            teams: ["Team 1", "Team 2", "Team 3", "Team 4"],
            questions: createQuestionsGrid(5, 5, 100),
            visited: createVisitedGrid(5, 5),
            scores: [0, 0, 0, 0]
        };
    }

    // Deep-normalize any loaded state so every cell is a distinct object and dimensions match
    function normalizeState(raw) {
        const fallback = createDefaultState();
        if (!raw || typeof raw !== 'object') return fallback;

        const categories = Array.isArray(raw.categories) && raw.categories.length >= 2
            ? raw.categories.map((c, i) => String(c || `Category ${i + 1}`))
            : fallback.categories.slice();

        const cols = categories.length;
        const rows = Array.isArray(raw.questions) && raw.questions.length >= 1
            ? raw.questions.length
            : 5;

        const pointMultiplier = Number(raw.pointMultiplier) > 0 ? Number(raw.pointMultiplier) : 100;
        const timerDuration = Number(raw.timerDuration) > 0 ? Number(raw.timerDuration) : 15;

        const questions = Array.from({ length: rows }, (_, r) =>
            Array.from({ length: cols }, (__, c) => {
                const src = (raw.questions && raw.questions[r] && raw.questions[r][c]) || {};
                const defaultPts = (r + 1) * pointMultiplier;
                return {
                    q: typeof src.q === 'string' ? src.q : "Edit Me",
                    a: typeof src.a === 'string' ? src.a : "Answer",
                    img: typeof src.img === 'string' ? src.img : "",
                    points: typeof src.points === 'number' && !isNaN(src.points) ? src.points : defaultPts,
                    bonus: Boolean(src.bonus)
                };
            })
        );

        const visited = Array.from({ length: rows }, (_, r) =>
            Array.from({ length: cols }, (__, c) => {
                return Boolean(raw.visited && raw.visited[r] && raw.visited[r][c]);
            })
        );

        const teams = Array.isArray(raw.teams) && raw.teams.length >= 1
            ? raw.teams.map((t, i) => String(t || `Team ${i + 1}`))
            : ["Team 1", "Team 2", "Team 3", "Team 4"];

        const scores = teams.map((_, i) => {
            const val = raw.scores && typeof raw.scores[i] === 'number' && !isNaN(raw.scores[i])
                ? raw.scores[i]
                : 0;
            return val;
        });

        return {
            gameName: typeof raw.gameName === 'string' && raw.gameName.trim() ? raw.gameName.trim() : "Classroom Quiz",
            activeGameId: raw.activeGameId || null,
            sourcePresetId: raw.sourcePresetId || null,
            hasCustomEdits: Boolean(raw.hasCustomEdits),
            updatedAt: Number(raw.updatedAt) || 0,
            timerDuration,
            pointMultiplier,
            categories,
            teams,
            questions,
            visited,
            scores
        };
    }

    // --- Storage Keys & State Initialization ---
    const STORAGE_KEY_STATE = 'kk_quiz_block_v3';
    const STORAGE_KEY_CUSTOM = 'quiz_block_custom_games';
    const STORAGE_KEY_PRESET_EDITS = 'quiz_block_preset_edits';
    const STORAGE_KEY_THEME = 'quiz_block_theme';
    const SESSION_KEY_VIEW = 'quiz_block_active_view';
    const SESSION_KEY_EDIT = 'quiz_block_edit_mode';

    let presetEditsData = {};
    let setsLib = null;
    let isHydrating = false;

    try {
        const parsedPresetEdits = JSON.parse(localStorage.getItem(STORAGE_KEY_PRESET_EDITS));
        if (parsedPresetEdits && typeof parsedPresetEdits === 'object') {
            Object.keys(parsedPresetEdits).forEach(k => {
                presetEditsData[k] = normalizeState(parsedPresetEdits[k]);
            });
        }
    } catch (e) {
        console.warn("Failed to parse preset edits from localStorage:", e);
    }

    let state = createDefaultState();

    let isEditMode = sessionStorage.getItem(SESSION_KEY_EDIT) === 'true';
    let currentEdit = { r: 0, c: 0 };
    let currentPlayTile = { r: 0, c: 0, points: 100 };
    let hasUserInteracted = false;
    let setupConfig = {
        mode: 'new', // 'new' or 'configure'
        gameName: 'Classroom Quiz',
        cols: 5,
        rows: 5,
        teams: 4,
        timer: 15,
        points: 100
    };

    let presetsData = [];
    let timerInterval = null;
    let timerRemaining = 15;
    let toastTimeout = null;

    // --- BroadcastChannel Student View ---
    const BROADCAST_CHANNEL = 'quiz-block-sync';
    const STORAGE_KEY_STUDENT_SYNC = 'quiz_block_student_sync';
    const IS_PLAYER_WINDOW = new URLSearchParams(location.search).has('player');
    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(BROADCAST_CHANNEL) : null;
    const SYNC_SESSION_ID = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    let syncSeq = 0;
    let timerEndAt = null;
    let studentLastSid = null;
    let studentLastSeq = 0;
    let studentTimerInterval = null;
    let studentTimerState = null;
    let studentLastBoardSig = '';
    let studentLastScoreSig = '';
    let _broadcastThrottle = null;
    let _lastBroadcastTime = 0;
    let playModalState = {
        open: false,
        answerRevealed: false,
        timerRunning: false,
        cat: '',
        points: 100,
        q: '',
        a: '',
        bonus: false
    };

    // --- DOM Elements ---
    const els = {
        grid: document.getElementById('game-board'),
        cats: document.getElementById('category-row'),
        scores: document.getElementById('scoreboard-container'),
        status: document.getElementById('status-indicator'),
        saveDot: document.getElementById('save-dot'),
        saveText: document.getElementById('save-text'),
        gameTitleText: document.getElementById('current-game-title-text'),
        saveCustomBtnLabel: document.getElementById('btn-save-custom-label'),
        designToolbar: document.getElementById('design-toolbar'),
        designProgressBadge: document.getElementById('design-progress-badge'),
        designColsCount: document.getElementById('design-cols-count'),
        designRowsCount: document.getElementById('design-rows-count'),
        toast: {
            wrapper: document.getElementById('toast-notification'),
            dot: document.getElementById('toast-dot'),
            text: document.getElementById('toast-text')
        },
        landing: {
            page: document.getElementById('landing-page'),
            presetsList: document.getElementById('presets-list'),
            presetsCount: document.getElementById('presets-count'),
            resumeBanner: document.getElementById('resume-game-banner'),
            resumeTitle: document.getElementById('resume-game-title'),
            resumeMeta: document.getElementById('resume-game-meta'),
            syncBadge: document.getElementById('landing-sync-badge')
        },
        gameWrappers: [
            document.getElementById('game-header'),
            document.getElementById('game-main'),
            document.getElementById('game-footer')
        ],
        modals: {
            play: document.getElementById('modal-play'),
            edit: document.getElementById('modal-edit'),
            system: document.getElementById('modal-system'),
            setup: document.getElementById('modal-setup')
        },
        play: {
            q: document.getElementById('view-question'),
            a: document.getElementById('view-answer'),
            imgWrap: document.getElementById('play-image-wrap'),
            img: document.getElementById('play-image'),
            text: document.getElementById('play-text'),
            answer: document.getElementById('play-answer'),
            cat: document.getElementById('play-cat'),
            points: document.getElementById('play-points'),
            bonusBadge: document.getElementById('play-bonus-badge'),
            timerBar: document.getElementById('timer-bar'),
            timerReadout: document.getElementById('play-timer-readout'),
            timerBtnLabel: document.getElementById('btn-timer-label'),
            awardPointsLabel: document.getElementById('play-award-points-label'),
            awardTeams: document.getElementById('play-award-teams')
        },
        inputs: {
            q: document.getElementById('edit-q'),
            a: document.getElementById('edit-a'),
            imgFile: document.getElementById('edit-img-file'),
            imgUploadBtn: document.getElementById('edit-img-upload-btn'),
            imgClearBtn: document.getElementById('edit-img-clear-btn'),
            imgPreviewWrap: document.getElementById('edit-img-preview-wrap'),
            imgPreview: document.getElementById('edit-img-preview'),
            imgUrl: document.getElementById('edit-img-url'),
            imgError: document.getElementById('edit-img-error'),
            points: document.getElementById('edit-points'),
            bonus: document.getElementById('edit-bonus'),
            visited: document.getElementById('edit-visited'),
            meta: document.getElementById('edit-tile-meta'),
            position: document.getElementById('edit-tile-position')
        },
        setup: {
            title: document.getElementById('setup-modal-title'),
            subtitle: document.getElementById('setup-modal-subtitle'),
            nameInput: document.getElementById('setup-game-name'),
            confirmBtn: document.getElementById('setup-confirm-btn')
        },
        sys: {
            title: document.getElementById('sys-title'),
            msg: document.getElementById('sys-msg'),
            input: document.getElementById('sys-input'),
            actions: document.getElementById('sys-actions'),
            header: document.getElementById('sys-header')
        }
    };

    function safeCreateIcons() {
        if (typeof window.lucide !== 'undefined' && typeof window.lucide.createIcons === 'function') {
            try {
                window.lucide.createIcons();
            } catch (err) {
                console.warn("Lucide icon render warning:", err);
            }
        }
    }

    // --- Toast Notification ---
    function showToast(message, colorClass = 'bg-brand-green') {
        if (!els.toast.wrapper) return;
        if (toastTimeout) clearTimeout(toastTimeout);
        els.toast.text.textContent = message;
        els.toast.dot.className = `w-3 h-3 rounded-full ${colorClass} border-2 border-brand-dark`;
        els.toast.wrapper.classList.remove('hidden');
        toastTimeout = setTimeout(() => {
            els.toast.wrapper.classList.add('hidden');
        }, 2200);
    }

    function updateSaveStatusUI(statusText, dotColor = 'bg-brand-green') {
        if (els.saveText) els.saveText.textContent = statusText;
        if (els.saveDot) els.saveDot.className = `w-1.5 h-1.5 rounded-full ${dotColor} inline-block`;
    }

    // --- BroadcastChannel Sync Helpers ---
    function publishStudentMessage(msg) {
        if (IS_PLAYER_WINDOW || !msg) return;
        const envelope = {
            ...msg,
            _sid: SYNC_SESSION_ID,
            _seq: ++syncSeq
        };
        if (bc) {
            try { bc.postMessage(envelope); } catch (_) {}
        }
        try {
            localStorage.setItem(STORAGE_KEY_STUDENT_SYNC, JSON.stringify(envelope));
        } catch (_) {}
    }

    function broadcastState(options = {}) {
        if (IS_PLAYER_WINDOW) return;

        const now = performance.now();
        const minInterval = options.immediate ? 0 : 16;

        if (_broadcastThrottle) clearTimeout(_broadcastThrottle);

        const doBroadcast = () => {
            _lastBroadcastTime = performance.now();
            _performBroadcast();
        };

        const elapsed = now - _lastBroadcastTime;
        if (elapsed >= minInterval) {
            doBroadcast();
        } else {
            _broadcastThrottle = setTimeout(doBroadcast, minInterval - elapsed);
        }
    }

    function _performBroadcast() {
        if (IS_PLAYER_WINDOW) return;
        const isOnLanding = Boolean(els.landing.page && !els.landing.page.classList.contains('hidden'));
        const duration = Number(state.timerDuration) > 0 ? Number(state.timerDuration) : 15;

        publishStudentMessage({
            type: 'state-update',
            view: isOnLanding ? 'landing' : 'board',
            isDark: document.documentElement.classList.contains('dark'),
            gameName: state.gameName,
            categories: state.categories,
            teams: state.teams,
            scores: state.scores,
            visited: state.visited,
            pointMultiplier: state.pointMultiplier,
            timerDuration: duration,
            tilePoints: state.questions.map(row => row.map(cell => ({ points: cell.points }))),
            play: {
                open: playModalState.open,
                answerRevealed: playModalState.answerRevealed,
                timerRunning: playModalState.timerRunning,
                timerRemaining,
                timerTotal: duration,
                timerEndAt: playModalState.timerRunning ? timerEndAt : null,
                cat: playModalState.cat,
                points: playModalState.points,
                q: playModalState.open ? playModalState.q : '',
                a: playModalState.open && playModalState.answerRevealed ? playModalState.a : '',
                img: playModalState.open ? (playModalState.img || '') : '',
                bonus: playModalState.bonus
            }
        });
    }

    function broadcastTimerTick() {
        if (IS_PLAYER_WINDOW) return;
        const duration = Number(state.timerDuration) > 0 ? Number(state.timerDuration) : 15;
        publishStudentMessage({
            type: 'timer-tick',
            timerRunning: playModalState.timerRunning,
            timerRemaining,
            timerTotal: duration,
            timerEndAt: playModalState.timerRunning ? timerEndAt : null,
            answerRevealed: playModalState.answerRevealed
        });
    }

    function openStudentView() {
        if (IS_PLAYER_WINDOW) return;
        if (typeof BroadcastChannel === 'undefined') {
            showToast('Student View is not supported in this browser.', 'bg-brand-pink');
            return;
        }
        window.open(
            location.pathname + '?player=1',
            'quiz-block-student',
            'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no'
        );
        broadcastState({ immediate: true });
        showToast('Opened Student View window', 'bg-brand-blue');
    }

    function setupStudentWindowUI() {
        document.body.classList.add('student-view');
        if (els.landing.page) els.landing.page.classList.add('hidden');
        if (els.designToolbar) els.designToolbar.classList.add('hidden');

        const actionsBar = document.getElementById('header-actions-bar');
        if (actionsBar) actionsBar.classList.add('hidden');

        const studentBadge = document.getElementById('student-view-badge');
        if (studentBadge) {
            studentBadge.classList.remove('hidden');
            studentBadge.classList.add('inline-flex');
        }

        const titleBtn = document.getElementById('current-game-title');
        if (titleBtn) {
            titleBtn.onclick = null;
            titleBtn.style.pointerEvents = 'none';
            const penIcon = titleBtn.querySelector('svg, i');
            if (penIcon) penIcon.classList.add('hidden');
        }

        ['play-close-btn', 'play-q-actions', 'play-view-prompt-btn', 'play-award-section', 'play-continue-btn'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.classList.add('hidden');
        });

        const waiting = document.getElementById('student-waiting-overlay');
        if (waiting) waiting.classList.remove('hidden');
    }

    function stopStudentTimer() {
        if (studentTimerInterval) {
            clearInterval(studentTimerInterval);
            studentTimerInterval = null;
        }
        studentTimerState = null;
    }

    function applyStudentTimerUI(timerData) {
        if (!timerData) return;
        const total = Number(timerData.timerTotal) > 0 ? Number(timerData.timerTotal) : 15;
        const rawRem = (timerData.timerRunning && timerData.timerEndAt)
            ? Math.ceil((Number(timerData.timerEndAt) - Date.now()) / 1000)
            : Number(timerData.timerRemaining ?? total);
        const rem = Math.max(0, Math.min(total, Number.isFinite(rawRem) ? rawRem : total));
        const running = Boolean(timerData.timerRunning && rem > 0);
        const answerRevealed = Boolean(timerData.answerRevealed);

        if (els.play.timerReadout) {
            if (rem <= 0 && !running && !answerRevealed && total > 0) {
                els.play.timerReadout.textContent = "TIME'S UP!";
            } else {
                els.play.timerReadout.textContent = `${rem}s`;
            }
            const urgent = rem > 0 ? (rem <= 5 && running) : (!answerRevealed && rem === 0);
            els.play.timerReadout.classList.toggle('bg-brand-red', urgent);
            els.play.timerReadout.classList.toggle('text-white', urgent);
            els.play.timerReadout.classList.toggle('timer-urgent', urgent);
        }

        if (els.play.timerBar) {
            const pct = running
                ? Math.max(0, Math.min(100, (rem / total) * 100))
                : (rem === 0 && !answerRevealed ? 0 : 100);
            els.play.timerBar.style.transition = running ? 'width 1s linear' : 'none';
            els.play.timerBar.style.width = `${pct}%`;
            els.play.timerBar.className = `h-full w-full ${rem <= 5 && (running || (rem === 0 && !answerRevealed)) ? 'bg-brand-red' : 'bg-brand-orange'}`;
        }
    }

    function syncStudentTimerInterval(timerData) {
        if (studentTimerInterval) {
            clearInterval(studentTimerInterval);
            studentTimerInterval = null;
        }
        if (timerData && timerData.timerRunning && timerData.timerEndAt) {
            studentTimerState = {
                timerEndAt: Number(timerData.timerEndAt),
                timerTotal: Number(timerData.timerTotal) || 15,
                answerRevealed: Boolean(timerData.answerRevealed)
            };
            studentTimerInterval = setInterval(() => {
                if (!studentTimerState) {
                    stopStudentTimer();
                    return;
                }
                const rem = Math.max(0, Math.ceil((studentTimerState.timerEndAt - Date.now()) / 1000));
                applyStudentTimerUI({
                    ...studentTimerState,
                    timerRunning: rem > 0,
                    timerRemaining: rem
                });
                if (rem <= 0) {
                    stopStudentTimer();
                }
            }, 250);
        } else {
            studentTimerState = null;
        }
    }

    function applyStudentPayload(payload) {
        if (!payload || typeof payload !== 'object') return;
        if (payload._sid && payload._sid === studentLastSid && Number(payload._seq) <= studentLastSeq) return;
        if (payload._sid) {
            studentLastSid = payload._sid;
            studentLastSeq = Number(payload._seq) || 0;
        }

        if (payload.type === 'timer-tick') {
            if (els.modals.play && !els.modals.play.classList.contains('hidden')) {
                applyStudentTimerUI(payload);
                syncStudentTimerInterval(payload);
            }
            return;
        }

        if (payload.type !== 'state-update') return;

        document.documentElement.classList.toggle('dark', Boolean(payload.isDark));

        const waiting = document.getElementById('student-waiting-overlay');
        if (payload.view === 'landing') {
            stopStudentTimer();
            studentLastBoardSig = '';
            studentLastScoreSig = '';
            if (waiting) waiting.classList.remove('hidden');
            els.gameWrappers.forEach(el => el && el.classList.add('hidden'));
            els.modals.play.classList.add('hidden');
            return;
        }

        if (waiting) waiting.classList.add('hidden');
        els.gameWrappers[0].classList.replace('hidden', 'flex');
        els.gameWrappers[1].classList.replace('hidden', 'flex');
        els.gameWrappers[2].classList.remove('hidden');

        isEditMode = false;
        state.gameName = payload.gameName || 'Classroom Quiz';
        state.categories = Array.isArray(payload.categories) ? payload.categories : state.categories;
        state.teams = Array.isArray(payload.teams) ? payload.teams : state.teams;
        state.scores = Array.isArray(payload.scores) ? payload.scores : state.scores;
        state.visited = Array.isArray(payload.visited) ? payload.visited : state.visited;
        state.pointMultiplier = payload.pointMultiplier || 100;
        state.timerDuration = payload.timerDuration || 15;

        if (Array.isArray(payload.tilePoints)) {
            state.questions = payload.tilePoints.map((row, r) =>
                row.map((cell, c) => ({
                    q: '',
                    a: '',
                    points: typeof cell?.points === 'number' ? cell.points : (r + 1) * state.pointMultiplier,
                    bonus: false
                }))
            );
        }

        if (els.gameTitleText) els.gameTitleText.textContent = state.gameName;
        if (els.status) {
            els.status.textContent = 'Live Projection';
            els.status.className = 'text-[10px] font-bold text-brand-blue uppercase tracking-widest';
        }
        if (els.saveText) els.saveText.textContent = 'Synced with Host';

        const boardSig = JSON.stringify([state.gameName, state.categories, state.visited, state.pointMultiplier, payload.tilePoints]);
        const scoreSig = JSON.stringify([state.teams, state.scores, state.pointMultiplier]);
        const boardChanged = boardSig !== studentLastBoardSig;
        const scoreChanged = scoreSig !== studentLastScoreSig;

        if (boardChanged) {
            studentLastBoardSig = boardSig;
            renderBoard();
        }
        if (scoreChanged) {
            studentLastScoreSig = scoreSig;
            renderScoreboard();
        }

        const play = payload.play;
        if (play && play.open) {
            const qText = (play.q || '').trim();
            const hasImg = Boolean(play.img && play.img.trim());
            els.play.cat.textContent = play.cat || '';
            els.play.points.textContent = `$${play.points || 100}`;
            els.play.text.textContent = play.q || '';
            els.play.text.classList.toggle('hidden', !qText && hasImg);
            els.play.answer.textContent = play.a || '';
            setPlayImage(play.img || '');
            if (els.play.bonusBadge) {
                els.play.bonusBadge.classList.toggle('hidden', !play.bonus);
            }

            if (play.answerRevealed) {
                els.play.q.classList.add('hidden');
                els.play.a.classList.remove('hidden');
                els.play.a.classList.add('flex');
            } else {
                els.play.a.classList.add('hidden');
                els.play.a.classList.remove('flex');
                els.play.q.classList.remove('hidden');
            }

            applyStudentTimerUI(play);
            syncStudentTimerInterval(play);

            els.modals.play.classList.remove('hidden');
        } else {
            stopStudentTimer();
            els.modals.play.classList.add('hidden');
        }

        if (boardChanged || scoreChanged) {
            safeCreateIcons();
        }
    }

    // --- Core Init ---
    async function init() {
        // Restore legacy theme preference if theme_quiz-block is unset
        if (!localStorage.getItem('theme_quiz-block') && localStorage.getItem(STORAGE_KEY_THEME)) {
            const legacy = localStorage.getItem(STORAGE_KEY_THEME);
            localStorage.setItem('theme_quiz-block', legacy);
            if (window.KlassKitTheme) window.KlassKitTheme.applyMode(legacy === 'dark');
        }

        if (IS_PLAYER_WINDOW) {
            setupStudentWindowUI();
            safeCreateIcons();
            if (bc) {
                bc.onmessage = (event) => applyStudentPayload(event.data);
                bc.postMessage({ type: 'player-ready' });
            }
            window.addEventListener('storage', (event) => {
                if (event.key === STORAGE_KEY_STUDENT_SYNC && event.newValue) {
                    try { applyStudentPayload(JSON.parse(event.newValue)); } catch (_) {}
                }
            });
            document.addEventListener('visibilitychange', () => {
                if (document.hidden) return;
                if (studentTimerState) {
                    const rem = Math.max(0, Math.ceil((studentTimerState.timerEndAt - Date.now()) / 1000));
                    applyStudentTimerUI({
                        ...studentTimerState,
                        timerRunning: rem > 0,
                        timerRemaining: rem
                    });
                }
                try {
                    const raw = localStorage.getItem(STORAGE_KEY_STUDENT_SYNC);
                    if (raw && studentLastSid) applyStudentPayload(JSON.parse(raw));
                } catch (_) {}
                if (bc) bc.postMessage({ type: 'player-ready' });
            });
            return;
        }

        if (bc) {
            bc.onmessage = (event) => {
                if (event.data && event.data.type === 'player-ready') {
                    broadcastState({ immediate: true });
                }
            };
        }

        state = normalizeState(state);
        setupKeyboardShortcuts();
        bindEditImageEvents();
        safeCreateIcons();

        // Fetch presets first
        await fetchPresets();

        initSetsLibrary();

        isHydrating = true;
        try {
            if (setsLib) {
                const boot = setsLib.initLocal();
                if (boot && boot.workspace) {
                    await applyQuizBlockWorkspace(boot.workspace, { source: 'local', record: boot.activeSet });
                }
                setsLib.renderBar();
            }
        } finally {
            isHydrating = false;
        }

        // If the user refreshed the page while on the board, keep them on the board
        if (sessionStorage.getItem(SESSION_KEY_VIEW) === 'board') {
            hideLandingPage();
        } else {
            renderLandingPage();
            showLandingPage();
        }

        // Run legacy import & cloud auth/sync in background
        try {
            if (typeof requireAuth === 'function') {
                await requireAuth();
            }
            if (setsLib) {
                await setsLib.runLegacyImport();
                await setsLib.syncFromCloud();
            }
            if (sessionStorage.getItem(SESSION_KEY_VIEW) === 'board') {
                updateHeaderTitleAndMeta();
                renderBoard();
                renderScoreboard();
            } else {
                renderLandingPage();
            }
        } catch (e) {
            console.warn("Cloud auth/load failed or bypassed in Sandbox mode.", e);
        }
    }

    async function fetchPresets() {
        try {
            const response = await fetch('presets.json');
            if (response.ok) {
                presetsData = await response.json();
            } else {
                console.warn('Failed to load presets.json');
            }
        } catch (error) {
            console.error('Error fetching presets:', error);
        }
    }

    // --- KlassKitSets Standardized Persistence & Cloud Sync ---
    function mergePresetEdits(localEdits, cloudEdits) {
        const merged = { ...(localEdits || {}) };
        if (cloudEdits && typeof cloudEdits === 'object') {
            Object.keys(cloudEdits).forEach(presetId => {
                const cloudState = normalizeState(cloudEdits[presetId]);
                const localState = merged[presetId] ? normalizeState(merged[presetId]) : null;
                if (!localState || (cloudState.updatedAt || 0) >= (localState.updatedAt || 0)) {
                    merged[presetId] = cloudState;
                }
            });
        }
        return merged;
    }

    function getQuizBlockWorkspace() {
        const ws = normalizeState(JSON.parse(JSON.stringify(state)));
        ws.presetEdits = JSON.parse(JSON.stringify(presetEditsData || {}));
        ws.updatedAt = state.updatedAt || Date.now();
        return ws;
    }

    async function applyQuizBlockWorkspace(ws, ctx = {}) {
        isHydrating = true;
        try {
            const src = ws && typeof ws === 'object' ? ws : {};
            if (src.presetEdits && typeof src.presetEdits === 'object') {
                presetEditsData = mergePresetEdits(presetEditsData, src.presetEdits);
                localStorage.setItem(STORAGE_KEY_PRESET_EDITS, JSON.stringify(presetEditsData));
            }
            state = normalizeState(src);
            if (ctx?.record?.title) {
                state.gameName = ctx.record.title;
                state.activeGameId = ctx.record.id;
            } else if (ctx?.source === 'library') {
                state.activeGameId = ctx?.record?.id || state.activeGameId;
                state.hasCustomEdits = true;
            }
            updateHeaderTitleAndMeta();
            if (ctx?.source === 'library') {
                isEditMode = false;
                hideLandingPage();
            } else if (sessionStorage.getItem(SESSION_KEY_VIEW) === 'board') {
                renderBoard();
                renderScoreboard();
            } else {
                renderLandingPage();
            }
        } finally {
            isHydrating = false;
        }
    }

    function initSetsLibrary() {
        if (!window.KlassKitSets || typeof window.KlassKitSets.create !== 'function') return;
        setsLib = window.KlassKitSets.create({
            id: 'quiz-block',
            appId: 'quiz-block',
            title: 'My Saved Games',
            accentColor: 'green',
            unitLabel: 'game',
            unitLabelPlural: 'games',
            untitledLabel: 'Custom Quiz',
            unsavedSessionLabel: 'Unsaved Game',
            mountBar: '#sets-library-slot',
            inlineLibrary: true,
            enableCtrlS: true,
            storageKey: 'kk_quiz_block_ws',
            libraryKey: 'kk_quiz_block_sets',
            metaKey: 'kk_quiz_block_meta',
            cloudToolKey: 'quiz_block',
            useToolSetsTable: true,
            hydrateCloudSet: (rec) => {
                const norm = normalizeState(rec?.state || rec);
                const cleanTitle = rec?.title || rec?.name || norm.gameName || 'Custom Quiz';
                return {
                    ...rec,
                    ...norm,
                    id: rec?.id,
                    title: cleanTitle,
                    name: cleanTitle
                };
            },
            onToast: (msg, type) => showToast(msg, type === 'error' ? 'bg-brand-pink' : (type === 'info' ? 'bg-brand-blue' : 'bg-brand-green')),
            getWorkspace: getQuizBlockWorkspace,
            serializeSet: (ws, title) => {
                const norm = normalizeState(JSON.parse(JSON.stringify(ws || {})));
                norm.gameName = title;
                norm.presetEdits = undefined;
                delete norm.presetEdits;
                return {
                    ...norm,
                    name: title,
                    title,
                    timestamp: Date.now()
                };
            },
            deserializeSet: (rec) => {
                const rawState = (rec && rec.state && typeof rec.state === 'object') ? rec.state : rec;
                const norm = normalizeState(JSON.parse(JSON.stringify(rawState || {})));
                norm.gameName = rec.title || rec.name || norm.gameName || 'Custom Quiz';
                norm.activeGameId = rec.id || norm.activeGameId || null;
                return norm;
            },
            getSetMeta: (s) => {
                const rawState = (s && s.state && typeof s.state === 'object') ? s.state : s;
                const stats = getBoardStats(normalizeState(rawState));
                return `${stats.cols}×${stats.rows} board · ${stats.edited}/${stats.total} Qs`;
            },
            isWorkspacePristine: (ws) => {
                const stats = getBoardStats(normalizeState(ws || {}));
                return !ws?.hasCustomEdits && stats.edited === 0 && stats.played === 0;
            },
            applyWorkspace: applyQuizBlockWorkspace,
            createBlankWorkspace: async () => {
                isHydrating = true;
                try {
                    state = createDefaultState();
                    state.hasCustomEdits = true;
                    isEditMode = true;
                    hideLandingPage();
                } finally {
                    isHydrating = false;
                }
            },
            onStateChange: (st) => {
                if (els.saveCustomBtnLabel) {
                    const isLinked = st && st.currentId !== null && !st.hasUnsavedChanges;
                    els.saveCustomBtnLabel.textContent = isLinked ? 'Saved ✓' : 'Save Game';
                }
                if (st && st.currentId !== null && st.currentTitle) {
                    state.gameName = st.currentTitle;
                    if (els.gameTitleText) els.gameTitleText.textContent = st.currentTitle;
                }
            },
            legacyImport: async () => {
                const importedSets = [];
                let workspace = null;
                let activeId = null;

                const ingestList = (arr) => {
                    if (!Array.isArray(arr)) return;
                    for (const g of arr) {
                        if (!g || typeof g !== 'object') continue;
                        const norm = normalizeState(g.state || g);
                        const title = g.name || norm.gameName || 'Custom Quiz';
                        importedSets.push({
                            ...norm,
                            id: g.id || ('legacy_qb_' + importedSets.length),
                            title,
                            name: title,
                            createdAt: g.timestamp || norm.updatedAt || Date.now(),
                            updated: g.timestamp || norm.updatedAt || Date.now(),
                            updatedAt: g.timestamp || norm.updatedAt || Date.now()
                        });
                    }
                };

                try {
                    const rawCustom = localStorage.getItem(STORAGE_KEY_CUSTOM);
                    if (rawCustom) ingestList(JSON.parse(rawCustom));
                } catch (_) {}

                try {
                    const rawState = localStorage.getItem(STORAGE_KEY_STATE);
                    if (rawState) {
                        const parsed = JSON.parse(rawState);
                        if (Array.isArray(parsed?.customGames) && importedSets.length === 0) {
                            ingestList(parsed.customGames);
                        }
                        if (parsed?.presetEdits && typeof parsed.presetEdits === 'object') {
                            presetEditsData = mergePresetEdits(presetEditsData, parsed.presetEdits);
                            localStorage.setItem(STORAGE_KEY_PRESET_EDITS, JSON.stringify(presetEditsData));
                        }
                        const normWs = normalizeState(parsed);
                        workspace = { ...normWs, presetEdits: presetEditsData, updatedAt: normWs.updatedAt || Date.now() };
                        if (normWs.activeGameId && importedSets.some(s => String(s.id) === String(normWs.activeGameId))) {
                            activeId = normWs.activeGameId;
                        }
                    }
                } catch (_) {}

                return { sets: importedSets, workspace, activeId };
            },
            parseCloudPayload: (raw) => {
                if (!raw || typeof raw !== 'object') return {};
                if (raw.presetEdits && typeof raw.presetEdits === 'object') {
                    presetEditsData = mergePresetEdits(presetEditsData, raw.presetEdits);
                    localStorage.setItem(STORAGE_KEY_PRESET_EDITS, JSON.stringify(presetEditsData));
                }
                if (raw.workspace || Array.isArray(raw.sets) || raw.meta || raw.deletedIds) {
                    return {
                        workspace: raw.workspace,
                        sets: Array.isArray(raw.sets) ? raw.sets : [],
                        meta: raw.meta,
                        deletedIds: raw.deletedIds
                    };
                }
                const mappedSets = Array.isArray(raw.customGames) ? raw.customGames.map((g, i) => {
                    const norm = normalizeState(g.state || g);
                    const title = g.name || norm.gameName || 'Custom Quiz';
                    return {
                        ...norm,
                        id: g.id || `cloud_qb_${i}`,
                        title,
                        name: title,
                        createdAt: g.timestamp || norm.updatedAt || Date.now(),
                        updated: g.timestamp || norm.updatedAt || Date.now(),
                        updatedAt: g.timestamp || norm.updatedAt || Date.now()
                    };
                }) : [];
                const normCloud = normalizeState(raw);
                const cloudStats = getBoardStats(normCloud);
                const hasWsContent = (Number(raw.updatedAt) || 0) > 0 || cloudStats.edited > 0;
                return {
                    sets: mappedSets,
                    workspace: hasWsContent ? { ...normCloud, presetEdits: presetEditsData, updatedAt: Number(raw.updatedAt) || 0 } : null,
                    meta: raw.activeGameId ? { id: raw.activeGameId } : undefined,
                    deletedIds: raw.deletedIds
                };
            },
            buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
                const ws = normalizeState(workspace || state);
                const editsClone = JSON.parse(JSON.stringify(presetEditsData || {}));
                if (useToolSetsTable) {
                    return {
                        workspace: workspace || ws,
                        meta,
                        deletedIds,
                        presetEdits: editsClone,
                        updatedAt: ws.updatedAt || Date.now()
                    };
                }
                return {
                    ...ws,
                    workspace: workspace || ws,
                    sets,
                    meta,
                    deletedIds,
                    customGames: (sets || []).map(s => {
                        const norm = normalizeState(s);
                        return {
                            id: s.id,
                            name: s.title || s.name || norm.gameName || 'Custom Quiz',
                            timestamp: s.updated || s.createdAt || Date.now(),
                            state: norm
                        };
                    }),
                    presetEdits: editsClone
                };
            }
        });
    }

    function save(options = {}) {
        const { immediate = false, markEdited = false, toastMsg = null } = options;
        if (isHydrating) return;
        hasUserInteracted = true;
        state.updatedAt = Date.now();

        if (markEdited) {
            state.hasCustomEdits = true;
            if (state.sourcePresetId) {
                presetEditsData[state.sourcePresetId] = normalizeState(JSON.parse(JSON.stringify(state)));
                localStorage.setItem(STORAGE_KEY_PRESET_EDITS, JSON.stringify(presetEditsData));
            }
        }

        updateHeaderTitleAndMeta();
        if (setsLib) {
            setsLib.markDirty({ immediateCloud: Boolean(immediate) });
        }

        if (toastMsg) {
            showToast(toastMsg, 'bg-brand-green');
        }
    }

    // --- Helper: Board stats ---
    function isTilePlaceholder(cell) {
        const hasText = Boolean(cell && cell.q && cell.q.trim() !== '' && cell.q.trim() !== 'Edit Me');
        const hasImg = Boolean(cell && cell.img && cell.img.trim());
        return !hasText && !hasImg;
    }

    function getBoardStats(targetState = state) {
        let total = 0;
        let edited = 0;
        let played = 0;
        const rows = targetState.questions.length;
        const cols = targetState.categories.length;
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                total++;
                const cell = targetState.questions[r] && targetState.questions[r][c];
                if (!isTilePlaceholder(cell)) {
                    edited++;
                }
                if (targetState.visited && targetState.visited[r] && targetState.visited[r][c]) {
                    played++;
                }
            }
        }
        return { rows, cols, total, edited, played };
    }

    function updateHeaderTitleAndMeta() {
        if (els.gameTitleText) {
            els.gameTitleText.textContent = state.gameName || 'Classroom Quiz';
        }
        if (els.saveCustomBtnLabel) {
            const st = setsLib ? setsLib.getState() : null;
            const isLinked = st && st.currentId !== null && !st.hasUnsavedChanges;
            els.saveCustomBtnLabel.textContent = isLinked ? 'Saved ✓' : 'Save Game';
        }
        const stats = getBoardStats(state);
        if (els.designProgressBadge) {
            els.designProgressBadge.textContent = `${stats.edited} / ${stats.total} Tiles Ready`;
        }
        if (els.designColsCount) {
            els.designColsCount.textContent = String(stats.cols);
        }
        if (els.designRowsCount) {
            els.designRowsCount.textContent = String(stats.rows);
        }
    }

    // --- Landing Page Logic ---
    function showLandingPage() {
        stopTimer();
        sessionStorage.setItem(SESSION_KEY_VIEW, 'landing');
        renderLandingPage();
        els.landing.page.classList.remove('hidden');
        els.gameWrappers.forEach(el => el.classList.add('hidden'));
        els.gameWrappers[1].classList.remove('flex');
        if (els.designToolbar) els.designToolbar.classList.add('hidden');
        if (setsLib) setsLib.renderBar();
        broadcastState({ immediate: true });
    }

    function hideLandingPage() {
        sessionStorage.setItem(SESSION_KEY_VIEW, 'board');
        sessionStorage.setItem(SESSION_KEY_EDIT, isEditMode ? 'true' : 'false');
        els.landing.page.classList.add('hidden');
        els.gameWrappers[0].classList.replace('hidden', 'flex'); // header
        els.gameWrappers[1].classList.replace('hidden', 'flex'); // main
        els.gameWrappers[2].classList.remove('hidden'); // footer

        updateHeaderTitleAndMeta();
        updateEditUI();
        renderBoard();
        renderScoreboard();
        safeCreateIcons();
        broadcastState({ immediate: true });
    }

    function resumeCurrentGame(openInEditMode = false) {
        hasUserInteracted = true;
        isEditMode = Boolean(openInEditMode);
        hideLandingPage();
    }

    function renderLandingPage() {
        // 1. Resume Current Game Banner
        const stats = getBoardStats(state);
        const hasActiveSession = state.updatedAt > 0 || state.hasCustomEdits || stats.edited > 0 || stats.played > 0;
        if (els.landing.resumeBanner) {
            if (hasActiveSession) {
                els.landing.resumeBanner.classList.remove('hidden');
                els.landing.resumeTitle.textContent = state.gameName || 'Classroom Quiz';
                els.landing.resumeMeta.textContent = `${stats.cols} Categories • ${stats.edited}/${stats.total} Ready • ${stats.played} Played`;
            } else {
                els.landing.resumeBanner.classList.add('hidden');
            }
        }

        // 2. Render Built-in Presets
        els.landing.presetsList.innerHTML = '';
        if (els.landing.presetsCount) {
            els.landing.presetsCount.textContent = String(presetsData.length);
        }
        if (presetsData.length === 0) {
            els.landing.presetsList.innerHTML = '<div class="text-center text-sm font-bold text-slate-400 p-4">No presets found.</div>';
        } else {
            presetsData.forEach(preset => {
                const wrapper = document.createElement('div');
                wrapper.className = "flex gap-1.5 w-full min-w-0 items-stretch";

                const hasPresetEdits = Boolean(presetEditsData[preset.id]);
                const effectiveState = hasPresetEdits ? presetEditsData[preset.id] : preset.state;
                const catCount = effectiveState && Array.isArray(effectiveState.categories) ? effectiveState.categories.length : 5;

                const btn = document.createElement('button');
                btn.className = "btn-chunky flex-1 min-w-0 text-left p-2.5 bg-brand-chalk dark:bg-slate-700 rounded-xl border-2 border-brand-dark hover:bg-brand-blue hover:text-white transition-all group relative overflow-hidden";
                btn.innerHTML = `
                    <div class="flex items-center gap-2.5 min-w-0">
                        <div class="p-2 bg-brand-blue/10 rounded-lg group-hover:bg-white/20 shrink-0">
                            <i data-lucide="layout" class="w-4 h-4 text-brand-blue group-hover:text-white"></i>
                        </div>
                        <div class="min-w-0 flex-1 overflow-hidden">
                            <div class="flex items-center justify-between gap-1.5">
                                <h4 class="font-heading font-bold text-sm text-brand-dark dark:text-brand-chalk group-hover:text-white truncate">${escapeHtml(effectiveState.gameName || preset.name)}</h4>
                                <span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded ${hasPresetEdits ? 'bg-brand-pink text-white' : 'bg-brand-blue/10 text-brand-blue'} group-hover:bg-white/20 group-hover:text-white shrink-0">${hasPresetEdits ? 'Edited' : `${catCount} Cats`}</span>
                            </div>
                            <p class="text-[11px] opacity-65 group-hover:opacity-100 truncate">${escapeHtml(preset.description || 'Pre-made classroom quiz.')}</p>
                        </div>
                    </div>
                `;
                btn.onclick = () => loadPreset(preset.id, false);

                const editBtn = document.createElement('button');
                editBtn.className = "btn-chunky px-2.5 bg-white dark:bg-slate-700 text-brand-dark dark:text-white rounded-xl border-2 border-brand-dark hover:bg-brand-pink hover:text-white transition-colors flex items-center justify-center shrink-0";
                editBtn.title = "Open preset in Design Mode to customize";
                editBtn.innerHTML = `<i data-lucide="edit-3" class="w-4 h-4"></i>`;
                editBtn.onclick = () => loadPreset(preset.id, true);

                wrapper.appendChild(btn);
                wrapper.appendChild(editBtn);

                if (hasPresetEdits) {
                    const resetPresetBtn = document.createElement('button');
                    resetPresetBtn.className = "btn-chunky px-2 bg-slate-100 dark:bg-slate-600 text-slate-600 dark:text-slate-200 rounded-xl border-2 border-brand-dark hover:bg-brand-orange hover:text-white transition-colors flex items-center justify-center shrink-0";
                    resetPresetBtn.title = "Restore default preset questions";
                    resetPresetBtn.innerHTML = `<i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>`;
                    resetPresetBtn.onclick = () => resetPresetToDefault(preset.id, preset.name);
                    wrapper.appendChild(resetPresetBtn);
                }

                els.landing.presetsList.appendChild(wrapper);
            });
        }

        // 3. Render Sets Library Bar
        if (setsLib) setsLib.renderBar();
        safeCreateIcons();
    }

    // --- Game Setup & Board Configuration Modal ---
    function startNewBlankGame() {
        const count = setsLib ? setsLib.getSets().length : 0;
        setupConfig = {
            mode: 'new',
            gameName: `Custom Quiz ${count + 1}`,
            cols: 5,
            rows: 5,
            teams: 4,
            timer: 15,
            points: 100
        };
        if (els.setup.title) els.setup.title.textContent = "NEW GAME SETUP";
        if (els.setup.subtitle) els.setup.subtitle.textContent = "Configure your board and build it in Design Mode";
        if (els.setup.nameInput) els.setup.nameInput.value = setupConfig.gameName;
        if (els.setup.confirmBtn) els.setup.confirmBtn.textContent = "Create & Design";

        updateSetupUI();
        els.modals.setup.classList.remove('hidden');
        setTimeout(() => els.setup.nameInput && els.setup.nameInput.select(), 60);
    }

    function openConfigureGameModal() {
        setupConfig = {
            mode: 'configure',
            gameName: state.gameName || 'Classroom Quiz',
            cols: state.categories.length,
            rows: state.questions.length,
            teams: state.teams.length,
            timer: state.timerDuration || 15,
            points: state.pointMultiplier || 100
        };
        if (els.setup.title) els.setup.title.textContent = "BOARD SETTINGS";
        if (els.setup.subtitle) els.setup.subtitle.textContent = "Resize categories, rows, teams & timer (keeps existing questions)";
        if (els.setup.nameInput) els.setup.nameInput.value = setupConfig.gameName;
        if (els.setup.confirmBtn) els.setup.confirmBtn.textContent = "Apply Settings";

        updateSetupUI();
        els.modals.setup.classList.remove('hidden');
    }

    function setSetupVal(type, val) {
        setupConfig[type] = val;
        updateSetupUI();
    }

    function updateSetupButtonGroup(selector, activeVal, activeColorClass) {
        document.querySelectorAll(selector).forEach(btn => {
            const val = parseInt(btn.dataset.val, 10);
            const isActive = val === activeVal;
            btn.classList.toggle('active', isActive);
            btn.classList.remove('bg-brand-orange', 'bg-brand-blue', 'bg-brand-pink', 'bg-brand-green', 'bg-brand-purple', 'text-white', 'bg-white', 'dark:bg-slate-700', 'dark:text-white');
            if (isActive) {
                btn.classList.add(activeColorClass, 'text-white');
            } else {
                btn.classList.add('bg-white', 'dark:bg-slate-700', 'dark:text-white');
            }
        });
    }

    function updateSetupUI() {
        updateSetupButtonGroup('.setup-btn-cols', setupConfig.cols, 'bg-brand-orange');
        updateSetupButtonGroup('.setup-btn-rows', setupConfig.rows, 'bg-brand-pink');
        updateSetupButtonGroup('.setup-btn-teams', setupConfig.teams, 'bg-brand-blue');
        updateSetupButtonGroup('.setup-btn-timer', setupConfig.timer, 'bg-brand-purple');
        updateSetupButtonGroup('.setup-btn-points', setupConfig.points, 'bg-brand-green');
    }

    function closeSetupModal() {
        els.modals.setup.classList.add('hidden');
    }

    function applyBoardResizeNonDestructive(targetCols, targetRows, targetTeams, pointStep) {
        const oldPointStep = state.pointMultiplier || 100;
        state.pointMultiplier = pointStep;

        // 1. Categories
        while (state.categories.length < targetCols) {
            state.categories.push(`Category ${state.categories.length + 1}`);
        }
        if (state.categories.length > targetCols) {
            state.categories = state.categories.slice(0, targetCols);
        }

        // 2. Questions & Visited rows/cols
        const newQuestions = Array.from({ length: targetRows }, (_, r) =>
            Array.from({ length: targetCols }, (__, c) => {
                const existing = state.questions[r] && state.questions[r][c];
                const defaultOldPts = (r + 1) * oldPointStep;
                const defaultNewPts = (r + 1) * pointStep;
                if (existing) {
                    return {
                        q: existing.q,
                        a: existing.a,
                        points: existing.points === defaultOldPts ? defaultNewPts : existing.points,
                        bonus: Boolean(existing.bonus)
                    };
                }
                return {
                    q: "Edit Me",
                    a: "Answer",
                    points: defaultNewPts,
                    bonus: false
                };
            })
        );

        const newVisited = Array.from({ length: targetRows }, (_, r) =>
            Array.from({ length: targetCols }, (__, c) => {
                return Boolean(state.visited[r] && state.visited[r][c]);
            })
        );

        state.questions = newQuestions;
        state.visited = newVisited;

        // 3. Teams & Scores
        while (state.teams.length < targetTeams) {
            const idx = state.teams.length + 1;
            state.teams.push(`Team ${idx}`);
            state.scores.push(0);
        }
        if (state.teams.length > targetTeams) {
            state.teams = state.teams.slice(0, targetTeams);
            state.scores = state.scores.slice(0, targetTeams);
        }
    }

    function confirmSetup() {
        const { mode, cols, rows, teams, timer, points } = setupConfig;
        const enteredName = (els.setup.nameInput && els.setup.nameInput.value.trim()) || "Classroom Quiz";

        if (mode === 'configure') {
            state.gameName = enteredName;
            state.timerDuration = timer;
            applyBoardResizeNonDestructive(cols, rows, teams, points);
            save({ immediate: true, markEdited: true, toastMsg: 'Board settings updated!' });
            closeSetupModal();
            renderBoard();
            renderScoreboard();
            return;
        }

        state = {
            gameName: enteredName,
            activeGameId: null,
            sourcePresetId: null,
            hasCustomEdits: true,
            updatedAt: Date.now(),
            timerDuration: timer,
            pointMultiplier: points,
            categories: Array.from({ length: cols }, (_, i) => `Category ${i + 1}`),
            teams: Array.from({ length: teams }, (_, i) => `Team ${i + 1}`),
            questions: createQuestionsGrid(rows, cols, points),
            visited: createVisitedGrid(rows, cols),
            scores: Array.from({ length: teams }, () => 0)
        };

        if (setsLib) {
            setsLib.detachActiveSet();
            setsLib.setActive(null, enteredName, true);
        }

        // Open blank games directly in Design Mode so the teacher can immediately edit tiles
        isEditMode = true;
        save({ immediate: true, markEdited: true, toastMsg: 'New game created in Design Mode!' });
        closeSetupModal();
        hideLandingPage();
    }

    function resizeBoard(axis, delta) {
        const currentCols = state.categories.length;
        const currentRows = state.questions.length;
        let nextCols = currentCols;
        let nextRows = currentRows;

        if (axis === 'cols') {
            nextCols = Math.min(6, Math.max(2, currentCols + delta));
            if (nextCols === currentCols) return;
        } else if (axis === 'rows') {
            nextRows = Math.min(6, Math.max(3, currentRows + delta));
            if (nextRows === currentRows) return;
        }

        applyBoardResizeNonDestructive(nextCols, nextRows, state.teams.length, state.pointMultiplier || 100);
        save({ immediate: true, markEdited: true, toastMsg: `Board resized to ${nextCols}×${nextRows}` });
        renderBoard();
    }

    function renameGameTitle() {
        showSystemModal({
            type: 'prompt',
            title: 'Rename Quiz',
            message: 'Enter a title for this quiz:',
            defaultValue: state.gameName || 'Classroom Quiz',
            onConfirm: (val) => {
                if (val && val.trim()) {
                    state.gameName = val.trim();
                    save({ immediate: true, markEdited: true, toastMsg: 'Quiz title saved!' });
                }
            }
        });
    }

    function loadPreset(id, openInDesign = false) {
        const preset = presetsData.find(p => p.id === id);
        if (!preset) return;

        // If the user previously edited this preset, load their saved edits for this preset!
        if (presetEditsData[id]) {
            state = normalizeState(JSON.parse(JSON.stringify(presetEditsData[id])));
            state.sourcePresetId = id;
            state.activeGameId = null;
        } else {
            state = normalizeState(JSON.parse(JSON.stringify(preset.state)));
            state.gameName = preset.name || state.gameName;
            state.sourcePresetId = id;
            state.activeGameId = null;
            state.hasCustomEdits = false;
        }

        if (setsLib) {
            setsLib.detachActiveSet();
            setsLib.setActive(null, state.gameName || preset.name, true);
        }

        isEditMode = Boolean(openInDesign);
        save({ immediate: true });
        hideLandingPage();
    }

    function resetPresetToDefault(presetId, presetName) {
        showSystemModal({
            type: 'confirm',
            title: 'Restore Default Preset?',
            message: `Reset "${presetName}" back to its original built-in questions?`,
            onConfirm: () => {
                delete presetEditsData[presetId];
                localStorage.setItem(STORAGE_KEY_PRESET_EDITS, JSON.stringify(presetEditsData));
                if (setsLib) setsLib.markDirty({ immediateCloud: true });
                renderLandingPage();
                showToast('Preset restored to default!', 'bg-brand-blue');
            }
        });
    }

    function saveToCustomGames() {
        if (setsLib) setsLib.manualSave();
    }

    function openLibrary() {
        if (setsLib) setsLib.openLibrary();
    }

    // --- System Modal (Alert / Confirm / Prompt) ---
    function showSystemModal(options) {
        const { type, title, message, defaultValue, onConfirm, extraActions } = options;

        els.sys.title.textContent = title || "Notification";
        els.sys.msg.textContent = message || "";
        els.sys.input.value = defaultValue !== undefined ? defaultValue : "";
        els.sys.input.classList.add('hidden');
        els.sys.actions.innerHTML = '';

        const colors = { alert: 'bg-brand-blue', confirm: 'bg-brand-orange', prompt: 'bg-brand-pink' };
        els.sys.header.className = `p-4 border-b-4 border-brand-dark ${colors[type] || 'bg-brand-dark'}`;

        const triggerConfirm = () => {
            const val = els.sys.input.value;
            els.modals.system.classList.add('hidden');
            if (onConfirm) onConfirm(type === 'prompt' ? val : true);
        };

        if (type === 'prompt') {
            els.sys.input.classList.remove('hidden');
            els.sys.input.onkeydown = (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    triggerConfirm();
                } else if (e.key === 'Escape') {
                    els.modals.system.classList.add('hidden');
                }
            };
            setTimeout(() => {
                els.sys.input.focus();
                els.sys.input.select();
            }, 60);
        }

        const btnCancel = document.createElement('button');
        btnCancel.className = "btn-neo px-5 py-2 rounded-xl font-bold border-2 border-brand-dark bg-slate-200 dark:bg-slate-700 text-brand-dark dark:text-white font-heading";
        btnCancel.textContent = type === 'alert' ? "Close" : "Cancel";
        btnCancel.onclick = () => els.modals.system.classList.add('hidden');

        if (type !== 'alert') els.sys.actions.appendChild(btnCancel);

        if (Array.isArray(extraActions)) {
            extraActions.forEach(action => {
                const b = document.createElement('button');
                b.className = `btn-neo px-5 py-2 rounded-xl font-bold border-2 border-brand-dark font-heading ${action.className || 'bg-brand-blue text-white'}`;
                b.textContent = action.label;
                b.onclick = () => {
                    els.modals.system.classList.add('hidden');
                    if (action.onClick) action.onClick();
                };
                els.sys.actions.appendChild(b);
            });
        }

        const btnConfirm = document.createElement('button');
        btnConfirm.className = "btn-neo px-5 py-2 rounded-xl font-bold border-2 border-brand-dark bg-brand-green text-white font-heading";
        btnConfirm.textContent = options.confirmLabel || "Confirm";
        btnConfirm.onclick = triggerConfirm;

        els.sys.actions.appendChild(btnConfirm);
        els.modals.system.classList.remove('hidden');
    }

    // --- Escape HTML helper for safe rendering ---
    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    // --- Render Logic ---
    function renderBoard() {
        els.cats.innerHTML = '';
        els.grid.innerHTML = '';

        const cols = state.categories.length;
        const rows = state.questions.length;

        const gridStyle = `grid-template-columns: repeat(${cols}, minmax(0, 1fr));`;
        els.cats.style = gridStyle;
        els.grid.style = gridStyle + ` grid-template-rows: repeat(${rows}, minmax(0, 1fr));`;

        // Categories
        const catColors = ['bg-brand-pink', 'bg-brand-orange', 'bg-brand-green', 'bg-brand-blue', 'bg-brand-purple', 'bg-brand-yellow', 'bg-brand-red', 'bg-brand-slate'];
        state.categories.forEach((cat, idx) => {
            const div = document.createElement('div');
            div.className = `${catColors[idx % catColors.length]} text-white border-4 border-brand-dark rounded-xl min-h-[46px] sm:min-h-[54px] px-2 py-1.5 flex items-center justify-center shadow-neo relative select-none transition-transform ${isEditMode ? 'cursor-pointer hover:scale-[1.01] active:scale-95' : ''}`;
            div.innerHTML = `<span class="font-heading font-bold uppercase text-center leading-[1.1] drop-shadow-md tracking-wide line-clamp-2" style="font-size: clamp(0.8rem, 1.6vw, 1.2rem);">${escapeHtml(cat)}</span>`;

            if (isEditMode) {
                div.innerHTML += `<div class="absolute -top-1.5 -right-1.5 bg-white dark:bg-slate-800 text-brand-dark dark:text-white border-2 border-brand-dark rounded-full p-1 shadow-neo-sm"><i data-lucide="edit-2" class="w-3 h-3"></i></div>`;
                div.onclick = () => {
                    showSystemModal({
                        type: 'prompt',
                        title: 'Rename Category',
                        message: `Enter new name for "${cat}":`,
                        defaultValue: cat,
                        onConfirm: (val) => {
                            if (val && val.trim()) {
                                state.categories[idx] = val.trim();
                                save({ immediate: true, markEdited: true, toastMsg: 'Category renamed!' });
                                renderBoard();
                            }
                        }
                    });
                };
            }
            els.cats.appendChild(div);
        });

        // Grid Cells
        const pointMult = state.pointMultiplier || 100;
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const cell = state.questions[r][c];
                const visited = state.visited[r][c];
                const points = typeof cell.points === 'number' && !isNaN(cell.points) ? cell.points : (r + 1) * pointMult;
                const hasText = Boolean(cell && cell.q && cell.q.trim() !== '' && cell.q.trim() !== 'Edit Me');
                const hasImg = Boolean(cell && cell.img && cell.img.trim());
                const isPlaceholder = !hasText && !hasImg;

                const btn = document.createElement('button');
                let cls = "tile-card w-full h-full min-h-[46px] rounded-xl border-4 border-brand-dark flex flex-col items-center justify-center font-heading font-bold shadow-neo btn-chunky transition-all relative overflow-hidden px-2.5 py-1.5 ";

                if (visited && !isEditMode) {
                    cls += "bg-slate-200 dark:bg-slate-800/50 text-slate-400 dark:text-slate-600 cursor-not-allowed shadow-none border-slate-300 dark:border-slate-700 opacity-60";
                    btn.disabled = true;
                } else {
                    cls += "bg-gradient-to-br from-white to-brand-chalk text-brand-blue hover:z-10 dark:from-slate-800 dark:to-slate-900 dark:text-brand-blue";
                }

                if (isEditMode && isPlaceholder) {
                    cls += " bg-red-50/90 dark:bg-red-950/30 border-dashed border-brand-pink";
                }

                btn.className = cls;

                if (isEditMode) {
                    const statusBadge = isPlaceholder
                        ? `<span class="text-[9px] font-sans font-black uppercase px-1.5 py-0.5 rounded bg-brand-pink/20 text-brand-pink border border-brand-pink/40">Needs Edit</span>`
                        : `<span class="text-[9px] font-sans font-black uppercase px-1.5 py-0.5 rounded bg-brand-green/20 text-emerald-700 dark:text-brand-green border border-brand-green/40">Ready ✓</span>`;

                    const bonusIcon = cell.bonus
                        ? `<span class="text-[10px] bg-brand-yellow text-brand-dark font-black px-1.5 py-0.5 rounded border border-brand-dark" title="Bonus Tile">★</span>`
                        : '';

                    const visitedBadge = visited
                        ? `<span class="text-[9px] bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-black px-1.5 py-0.5 rounded">Played</span>`
                        : '';

                    const imgBadge = hasImg
                        ? `<span class="text-[9px] bg-brand-blue/15 text-brand-blue font-black px-1 py-0.5 rounded border border-brand-blue/30" title="Has image"><i data-lucide="image" class="w-2.5 h-2.5 inline"></i></span>`
                        : '';

                    btn.innerHTML = `
                        <div class="w-full flex items-center justify-between gap-1 z-10">
                            <span class="font-heading font-black text-xs sm:text-sm text-brand-blue dark:text-brand-blue leading-none">$${points}</span>
                            <div class="flex items-center gap-1">
                                ${bonusIcon}
                                ${imgBadge}
                                ${visitedBadge}
                                ${statusBadge}
                            </div>
                        </div>
                        <div class="w-full text-left z-10 flex-1 flex flex-col justify-center min-h-0 mt-0.5">
                            <p class="font-sans font-bold text-xs text-brand-dark dark:text-white truncate leading-tight">${escapeHtml(isPlaceholder ? 'Click to write question...' : (hasText ? cell.q : '🖼 Image question'))}</p>
                            <p class="font-sans font-semibold text-[10px] text-slate-400 dark:text-slate-400 truncate leading-tight">A: ${escapeHtml(cell.a || '...')}</p>
                        </div>
                    `;
                } else {
                    btn.innerHTML = `<span class="relative z-10 leading-none" style="font-size: clamp(1.25rem, min(3.4vw, 4.2vh), 2.75rem);">$${points}</span>`;
                    if (!visited) {
                        btn.innerHTML += `<div class="absolute -bottom-4 -right-4 w-12 h-12 bg-slate-100 dark:bg-slate-700 rounded-full z-0"></div>`;
                    }
                }

                if (IS_PLAYER_WINDOW) {
                    btn.style.pointerEvents = 'none';
                } else {
                    btn.onclick = () => handleTileClick(r, c);
                }
                els.grid.appendChild(btn);
            }
        }
        updateHeaderTitleAndMeta();
        safeCreateIcons();
        broadcastState();
    }

    // Complete static Tailwind class map so CDN JIT never drops dynamic team colors
    const TEAM_COLOR_STYLES = [
        { bar: 'bg-brand-pink', textHover: 'hover:text-brand-pink', badge: 'bg-brand-pink' },
        { bar: 'bg-brand-orange', textHover: 'hover:text-brand-orange', badge: 'bg-brand-orange' },
        { bar: 'bg-brand-blue', textHover: 'hover:text-brand-blue', badge: 'bg-brand-blue' },
        { bar: 'bg-brand-green', textHover: 'hover:text-brand-green', badge: 'bg-brand-green' },
        { bar: 'bg-brand-purple', textHover: 'hover:text-brand-purple', badge: 'bg-brand-purple' },
        { bar: 'bg-brand-yellow', textHover: 'hover:text-brand-yellow', badge: 'bg-brand-yellow' },
        { bar: 'bg-brand-red', textHover: 'hover:text-brand-red', badge: 'bg-brand-red' },
        { bar: 'bg-brand-slate', textHover: 'hover:text-brand-slate', badge: 'bg-brand-slate' }
    ];

    function renderScoreboard() {
        els.scores.innerHTML = '';
        const teamCount = state.scores.length;
        const step = state.pointMultiplier || 100;
        const maxScore = Math.max(...state.scores);
        const hasLeader = maxScore > 0;

        if (teamCount <= 2) {
            els.scores.className = "grid grid-cols-2 gap-2 max-w-2xl mx-auto";
        } else if (teamCount === 3) {
            els.scores.className = "grid grid-cols-3 gap-2 max-w-4xl mx-auto";
        } else if (teamCount <= 4) {
            els.scores.className = "grid grid-cols-2 md:grid-cols-4 gap-2";
        } else {
            els.scores.className = "grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2";
        }

        state.scores.forEach((score, idx) => {
            const style = TEAM_COLOR_STYLES[idx % TEAM_COLOR_STYLES.length];
            const teamName = state.teams[idx] || `Team ${idx + 1}`;
            const isLeader = hasLeader && score === maxScore;

            const div = document.createElement('div');
            div.className = "bg-white dark:bg-slate-800 border-[3px] border-brand-dark shadow-neo-sm rounded-xl px-2.5 py-1.5 flex flex-col items-center relative overflow-hidden transition-all group";

            div.innerHTML = IS_PLAYER_WINDOW
                ? `
                <div class="absolute top-0 left-0 w-full h-1.5 ${style.bar} border-b-2 border-brand-dark"></div>
                <div class="flex items-center justify-center gap-1 mt-1 max-w-full z-10">
                    ${isLeader ? '<span class="text-xs" title="Current Leader">👑</span>' : ''}
                    <span class="font-heading font-bold text-xs sm:text-sm dark:text-white truncate max-w-full opacity-90">
                        ${escapeHtml(teamName)}
                    </span>
                </div>
                <div class="flex items-center justify-center w-full mt-1 z-10 px-0.5">
                    <span class="text-lg sm:text-xl font-black font-sans text-brand-dark dark:text-brand-chalk leading-none px-1.5">
                        ${score}
                    </span>
                </div>
            `
                : `
                <div class="absolute top-0 left-0 w-full h-1.5 ${style.bar} border-b-2 border-brand-dark"></div>
                
                <div class="flex items-center justify-center gap-1 mt-1 max-w-full z-10">
                    ${isLeader ? '<span class="text-xs" title="Current Leader">👑</span>' : ''}
                    <button onclick="QuizBlock.renameTeam(${idx})" class="font-heading font-bold text-xs sm:text-sm dark:text-white ${style.textHover} hover:underline decoration-2 underline-offset-2 truncate max-w-full opacity-90" title="Click to rename team">
                        ${escapeHtml(teamName)}
                    </button>
                </div>
                
                <div class="flex items-center justify-between w-full mt-1 z-10 px-0.5">
                    <button onclick="QuizBlock.modScore(${idx}, -${step})" class="btn-chunky w-7 h-7 shrink-0 rounded-md bg-brand-pink text-white border-2 border-brand-dark font-bold text-xs sm:text-sm shadow-sm flex items-center justify-center hover:bg-pink-400 leading-none" title="Subtract ${step}">-</button>
                    
                    <button onclick="QuizBlock.editScore(${idx})" class="text-lg sm:text-xl font-black font-sans text-brand-dark dark:text-brand-chalk hover:scale-110 transition-transform cursor-pointer leading-none px-1.5" title="Click to set score manually">
                        ${score}
                    </button>
                    
                    <button onclick="QuizBlock.modScore(${idx}, ${step})" class="btn-chunky w-7 h-7 shrink-0 rounded-md bg-brand-green text-white border-2 border-brand-dark font-bold text-xs sm:text-sm shadow-sm flex items-center justify-center hover:bg-green-400 leading-none" title="Add ${step}">+</button>
                </div>
            `;
            els.scores.appendChild(div);
        });
        broadcastState();
    }

    // --- Actions ---
    function handleTileClick(r, c) {
        if (isEditMode) {
            openEditModalForTile(r, c);
        } else {
            const cell = state.questions[r][c];
            const pointMult = state.pointMultiplier || 100;
            const points = typeof cell.points === 'number' && !isNaN(cell.points) ? cell.points : (r + 1) * pointMult;
            state.visited[r][c] = true;
            currentPlayTile = { r, c, points };
            save({ immediate: false });
            renderBoard();
            openPlayModal(cell, state.categories[c], points);
        }
    }

    function openEditModalForTile(r, c) {
        currentEdit = { r, c };
        const cell = state.questions[r][c];
        const pointMult = state.pointMultiplier || 100;
        const points = typeof cell.points === 'number' && !isNaN(cell.points) ? cell.points : (r + 1) * pointMult;

        els.inputs.q.value = cell.q === "Edit Me" ? "" : cell.q;
        els.inputs.a.value = cell.a === "Answer" ? "" : cell.a;
        setEditImage(cell.img || '');
        if (els.inputs.points) els.inputs.points.value = points;
        if (els.inputs.bonus) els.inputs.bonus.checked = Boolean(cell.bonus);
        if (els.inputs.visited) els.inputs.visited.checked = Boolean(state.visited[r][c]);

        if (els.inputs.meta) {
            els.inputs.meta.textContent = `${state.categories[c] || `Category ${c + 1}`} • $${points}`;
        }
        if (els.inputs.position) {
            const total = state.questions.length * state.categories.length;
            const idx = r * state.categories.length + c + 1;
            els.inputs.position.textContent = `Tile ${idx} of ${total} (R${r + 1}, C${c + 1})`;
        }

        els.modals.edit.classList.remove('hidden');
        setTimeout(() => els.inputs.q.focus(), 50);
    }

    function commitCurrentEditFields() {
        const { r, c } = currentEdit;
        const pointMult = state.pointMultiplier || 100;
        const defaultPts = (r + 1) * pointMult;
        const rawQ = els.inputs.q.value.trim();
        const rawA = els.inputs.a.value.trim();
        const rawPts = els.inputs.points ? parseInt(els.inputs.points.value, 10) : defaultPts;

        // Assign a brand-new object so no shared reference can ever exist
        state.questions[r][c] = {
            q: rawQ || (currentEditImg ? "" : "Edit Me"),
            a: rawA || "Answer",
            img: currentEditImg || "",
            points: !isNaN(rawPts) && rawPts >= 0 ? rawPts : defaultPts,
            bonus: Boolean(els.inputs.bonus && els.inputs.bonus.checked)
        };

        if (els.inputs.visited) {
            state.visited[r][c] = Boolean(els.inputs.visited.checked);
        }
    }

    function validatePendingImageUrl() {
        if (!els.inputs.imgUrl) return true;
        const val = els.inputs.imgUrl.value.trim();
        if (!val) return true;
        const normalized = window.KlassKitMediaInput?.normalizeImageUrl(val) || '';
        if (!normalized) {
            if (els.inputs.imgError) {
                els.inputs.imgError.textContent = 'Enter a valid http(s):// or data:image/ URL.';
                els.inputs.imgError.classList.remove('hidden');
            }
            els.inputs.imgUrl.focus();
            return false;
        }
        return true;
    }

    function saveEdit() {
        if (!validatePendingImageUrl()) return;
        commitCurrentEditFields();
        save({ immediate: true, markEdited: true, toastMsg: 'Question saved locally & synced!' });
        renderBoard();
        closeEditModal();
    }

    function navigateEditTile(direction) {
        if (!validatePendingImageUrl()) return;
        commitCurrentEditFields();
        save({ immediate: true, markEdited: true, toastMsg: 'Saved tile!' });
        renderBoard();

        const rows = state.questions.length;
        const cols = state.categories.length;
        const total = rows * cols;
        const currentFlat = currentEdit.r * cols + currentEdit.c;
        const nextFlat = (currentFlat + direction + total) % total;
        const nextR = Math.floor(nextFlat / cols);
        const nextC = nextFlat % cols;

        openEditModalForTile(nextR, nextC);
    }

    let currentEditImg = '';

    function setPlayImage(url) {
        if (!els.play.imgWrap || !els.play.img) return;
        const clean = typeof url === 'string' ? url.trim() : '';
        if (!clean) {
            els.play.imgWrap.classList.add('hidden');
            els.play.imgWrap.classList.remove('flex');
            els.play.img.removeAttribute('src');
            return;
        }
        els.play.imgWrap.classList.remove('hidden');
        els.play.imgWrap.classList.add('flex');
        if (window.KlassKitMediaInput) {
            window.KlassKitMediaInput.applyImgSrc(els.play.img, clean);
        } else {
            els.play.img.src = clean;
        }
    }

    function setEditImage(url, { syncUrlInput = true } = {}) {
        const clean = typeof url === 'string' ? url.trim() : '';
        currentEditImg = clean;
        if (els.inputs.imgError) {
            els.inputs.imgError.classList.add('hidden');
        }
        if (els.inputs.imgUrl && syncUrlInput) {
            els.inputs.imgUrl.value = clean.startsWith('data:') ? '' : clean;
            els.inputs.imgUrl.placeholder = clean.startsWith('data:')
                ? 'Uploaded image attached (paste URL to replace)'
                : 'Or paste an image URL (https://...)...';
        }
        if (els.inputs.imgClearBtn) {
            els.inputs.imgClearBtn.classList.toggle('hidden', !clean);
        }
        if (els.inputs.imgPreviewWrap && els.inputs.imgPreview) {
            if (clean) {
                els.inputs.imgPreviewWrap.classList.remove('hidden');
                if (window.KlassKitMediaInput) {
                    window.KlassKitMediaInput.applyImgSrc(els.inputs.imgPreview, clean);
                } else {
                    els.inputs.imgPreview.src = clean;
                }
            } else {
                els.inputs.imgPreviewWrap.classList.add('hidden');
                els.inputs.imgPreview.removeAttribute('src');
            }
        }
    }

    function clearEditImage() {
        setEditImage('');
        if (els.inputs.imgFile) els.inputs.imgFile.value = '';
    }

    async function handleEditImageFileUpload(file, successToast = 'Image attached!') {
        if (!file) return;
        const btn = els.inputs.imgUploadBtn;
        const origHTML = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i data-lucide="loader-2" class="w-3.5 h-3.5 animate-spin"></i> Uploading...';
            safeCreateIcons();
        }
        try {
            const url = await window.KlassKitMediaInput.uploadFile(file, {
                toolId: 'quiz_block',
                setId: state.activeGameId || (setsLib?.getActiveId && setsLib.getActiveId()) || null
            });
            setEditImage(url);
            showToast(successToast, 'bg-brand-green');
        } catch (err) {
            console.error('Image upload failed:', err);
            showToast(err.message || 'Could not upload image.', 'bg-brand-pink');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origHTML;
                safeCreateIcons();
            }
        }
    }

    function bindEditImageEvents() {
        if (els.inputs.imgFile) {
            els.inputs.imgFile.addEventListener('change', async () => {
                const file = els.inputs.imgFile.files && els.inputs.imgFile.files[0];
                els.inputs.imgFile.value = '';
                if (!file) return;
                await handleEditImageFileUpload(file, 'Image attached!');
            });
        }
        if (els.inputs.imgUrl) {
            els.inputs.imgUrl.addEventListener('input', () => {
                const val = els.inputs.imgUrl.value.trim();
                if (!val) {
                    setEditImage('', { syncUrlInput: false });
                    return;
                }
                const normalized = window.KlassKitMediaInput?.normalizeImageUrl(val) || '';
                if (normalized) {
                    setEditImage(normalized, { syncUrlInput: false });
                } else if (els.inputs.imgError) {
                    els.inputs.imgError.textContent = 'Enter a valid http(s):// or data:image/ URL.';
                    els.inputs.imgError.classList.remove('hidden');
                }
            });
        }
        if (els.modals.edit) {
            els.modals.edit.addEventListener('paste', async (e) => {
                if (els.modals.edit.classList.contains('hidden')) return;
                const file = window.KlassKitMediaInput?.extractClipboardImage?.(e);
                if (!file) return;
                e.preventDefault();
                await handleEditImageFileUpload(file, 'Image pasted!');
            });
        }
    }

    function closeEditModal() {
        els.modals.edit.classList.add('hidden');
    }

    function renameTeam(idx) {
        showSystemModal({
            type: 'prompt',
            title: 'Rename Team',
            message: `Enter name for Team ${idx + 1}:`,
            defaultValue: state.teams[idx],
            onConfirm: (val) => {
                if (val && val.trim()) {
                    state.teams[idx] = val.trim();
                    save({ immediate: true, toastMsg: 'Team renamed!' });
                    renderScoreboard();
                }
            }
        });
    }

    function editScore(idx) {
        showSystemModal({
            type: 'prompt',
            title: 'Adjust Score',
            message: `Manually set score for ${state.teams[idx]}:`,
            defaultValue: state.scores[idx],
            onConfirm: (val) => {
                if (val !== null && val !== '' && !isNaN(val)) {
                    state.scores[idx] = parseInt(val, 10);
                    save({ immediate: true });
                    renderScoreboard();
                }
            }
        });
    }

    function modScore(idx, val) {
        state.scores[idx] += val;
        save({ immediate: false });
        renderScoreboard();
        renderPlayAwardBar();
    }

    // --- Play Mode ---
    function openPlayModal(data, cat, points) {
        els.play.q.classList.remove('hidden');
        els.play.a.classList.add('hidden');
        els.play.a.classList.remove('flex');

        const qText = (data.q || '').trim();
        const hasImg = Boolean(data.img && data.img.trim());
        els.play.cat.textContent = cat;
        els.play.points.textContent = `$${points}`;
        els.play.text.textContent = data.q || '';
        els.play.text.classList.toggle('hidden', !qText && hasImg);
        els.play.answer.textContent = data.a;
        setPlayImage(data.img || '');

        if (els.play.bonusBadge) {
            els.play.bonusBadge.classList.toggle('hidden', !data.bonus);
        }

        playModalState = {
            open: true,
            answerRevealed: false,
            timerRunning: false,
            cat,
            points,
            q: data.q,
            a: data.a,
            img: data.img || '',
            bonus: Boolean(data.bonus)
        };

        stopTimer();
        renderPlayAwardBar();
        els.modals.play.classList.remove('hidden');
        safeCreateIcons();
        broadcastState({ immediate: true });
    }

    function renderPlayAwardBar() {
        if (!els.play.awardTeams) return;
        const pts = currentPlayTile.points || 100;
        if (els.play.awardPointsLabel) {
            els.play.awardPointsLabel.textContent = `$${pts}`;
        }
        els.play.awardTeams.innerHTML = '';

        state.teams.forEach((teamName, idx) => {
            const score = state.scores[idx] || 0;
            const card = document.createElement('div');
            card.className = "bg-slate-50 dark:bg-slate-700/80 border-2 border-brand-dark rounded-xl p-2 flex flex-col items-center gap-1";
            card.innerHTML = `
                <div class="flex items-center justify-between w-full px-1">
                    <span class="font-heading font-bold text-xs text-brand-dark dark:text-white truncate">${escapeHtml(teamName)}</span>
                    <span class="font-mono font-black text-xs text-brand-blue dark:text-brand-chalk">${score}</span>
                </div>
                <div class="flex gap-1.5 w-full">
                    <button onclick="QuizBlock.modScore(${idx}, -${pts})" class="btn-chunky flex-1 py-1 bg-brand-pink text-white rounded-lg border-2 border-brand-dark font-heading font-bold text-xs">
                        -${pts}
                    </button>
                    <button onclick="QuizBlock.modScore(${idx}, ${pts})" class="btn-chunky flex-1 py-1 bg-brand-green text-white rounded-lg border-2 border-brand-dark font-heading font-bold text-xs">
                        +${pts}
                    </button>
                </div>
            `;
            els.play.awardTeams.appendChild(card);
        });
    }

    function startTimer() {
        const duration = Number(state.timerDuration) > 0 ? Number(state.timerDuration) : 15;
        stopTimer();

        timerRemaining = duration;
        if (els.play.timerReadout) {
            els.play.timerReadout.textContent = `${timerRemaining}s`;
            els.play.timerReadout.classList.remove('bg-brand-red', 'text-white', 'timer-urgent');
        }
        if (els.play.timerBtnLabel) {
            els.play.timerBtnLabel.textContent = "Restart Timer";
        }

        els.play.timerBar.style.transition = 'none';
        els.play.timerBar.style.width = '100%';
        els.play.timerBar.className = 'h-full bg-brand-orange w-full';
        void els.play.timerBar.offsetWidth;

        els.play.timerBar.style.transition = `width ${duration}s linear`;
        els.play.timerBar.style.width = '0%';
        timerEndAt = Date.now() + duration * 1000;
        playModalState.timerRunning = true;
        broadcastState({ immediate: true });

        timerInterval = setInterval(() => {
            timerRemaining -= 1;
            if (timerRemaining > 0) {
                if (els.play.timerReadout) {
                    els.play.timerReadout.textContent = `${timerRemaining}s`;
                    if (timerRemaining <= 5) {
                        els.play.timerReadout.classList.add('bg-brand-red', 'text-white', 'timer-urgent');
                        els.play.timerBar.classList.replace('bg-brand-orange', 'bg-brand-red');
                    }
                }
                broadcastTimerTick();
            } else {
                clearInterval(timerInterval);
                timerInterval = null;
                timerEndAt = null;
                playModalState.timerRunning = false;
                if (els.play.timerReadout) {
                    els.play.timerReadout.textContent = "TIME'S UP!";
                    els.play.timerReadout.classList.add('bg-brand-red', 'text-white', 'timer-urgent');
                }
                broadcastTimerTick();
            }
        }, 1000);
    }

    function stopTimer() {
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
        timerEndAt = null;
        playModalState.timerRunning = false;
        const duration = Number(state.timerDuration) > 0 ? Number(state.timerDuration) : 15;
        timerRemaining = duration;
        if (els.play.timerBar) {
            els.play.timerBar.style.transition = 'none';
            els.play.timerBar.style.width = '100%';
            els.play.timerBar.className = 'h-full bg-brand-orange w-full';
        }
        if (els.play.timerReadout) {
            els.play.timerReadout.textContent = `${duration}s`;
            els.play.timerReadout.classList.remove('bg-brand-red', 'text-white', 'timer-urgent');
        }
        if (els.play.timerBtnLabel) {
            els.play.timerBtnLabel.textContent = "Start Timer";
        }
    }

    function revealAnswer() {
        stopTimer();
        playModalState.answerRevealed = true;
        els.play.q.classList.add('hidden');
        els.play.a.classList.remove('hidden');
        els.play.a.classList.add('flex');
        renderPlayAwardBar();
        safeCreateIcons();
        broadcastState({ immediate: true });
    }

    function showQuestionView() {
        playModalState.answerRevealed = false;
        els.play.a.classList.add('hidden');
        els.play.a.classList.remove('flex');
        els.play.q.classList.remove('hidden');
        broadcastState({ immediate: true });
    }

    function closePlayModal() {
        stopTimer();
        playModalState.open = false;
        playModalState.answerRevealed = false;
        els.modals.play.classList.add('hidden');
        broadcastState({ immediate: true });
    }

    // --- Edit Mode Toggle ---
    function toggleEditMode() {
        isEditMode = !isEditMode;
        sessionStorage.setItem(SESSION_KEY_EDIT, isEditMode ? 'true' : 'false');
        updateEditUI();
        renderBoard();
    }

    function updateEditUI() {
        const track = document.getElementById('toggle-track');
        const dot = document.getElementById('toggle-dot');
        const btn = document.getElementById('btn-edit-toggle');

        if (isEditMode) {
            document.body.classList.add('edit-active');
            track.classList.replace('bg-slate-300', 'bg-brand-green');
            dot.style.transform = 'translateX(100%)';
            els.status.textContent = "DESIGN MODE ACTIVE";
            els.status.className = "text-[10px] font-bold text-brand-pink uppercase tracking-widest animate-pulse";
            btn.classList.add('bg-slate-100', 'dark:bg-slate-600');
            if (els.designToolbar) els.designToolbar.classList.remove('hidden');
        } else {
            document.body.classList.remove('edit-active');
            track.classList.replace('bg-brand-green', 'bg-slate-300');
            dot.style.transform = 'translateX(0)';
            els.status.textContent = "Ready to Play";
            els.status.className = "text-[10px] font-bold text-brand-green uppercase tracking-widest";
            btn.classList.remove('bg-slate-100', 'dark:bg-slate-600');
            if (els.designToolbar) els.designToolbar.classList.add('hidden');
        }
    }

    function resetBoardState() {
        showSystemModal({
            type: 'confirm',
            title: 'Reset Game State',
            message: "Choose whether to reset visited tiles only, or reset both visited tiles and team scores:",
            confirmLabel: "Reset Tiles Only",
            extraActions: [
                {
                    label: "Reset Tiles + Scores",
                    className: "bg-brand-pink text-white",
                    onClick: () => {
                        state.visited = createVisitedGrid(state.questions.length, state.categories.length);
                        state.scores = state.scores.map(() => 0);
                        save({ immediate: true, toastMsg: 'Board & scores reset!' });
                        renderBoard();
                        renderScoreboard();
                    }
                }
            ],
            onConfirm: () => {
                state.visited = createVisitedGrid(state.questions.length, state.categories.length);
                save({ immediate: true, toastMsg: 'All tiles marked unplayed!' });
                renderBoard();
            }
        });
    }

    function toggleTheme() {
        const isDark = document.documentElement.classList.toggle('dark');
        const val = isDark ? 'dark' : 'light';
        localStorage.setItem('theme_quiz-block', val);
        localStorage.setItem(STORAGE_KEY_THEME, val);
        broadcastState({ immediate: true });
    }

    // --- Guided Bulk Import (Plain Text -> Quiz Board) ---
    let bulkImportModal = null;
    let bulkImportSource = 'landing';

    const QUIZ_BLOCK_IMPORT_TEMPLATE = [
        '// ============================================================',
        '//  KLASSKIT QUIZ BLOCK (JEOPARDY-STYLE CATEGORY BOARD) BULK IMPORT TEMPLATE',
        '//  Interactive Jeopardy-style team quiz board with categories & point tiles.',
        '//  Lines starting with // or single # are ignored comments.',
        '// ============================================================',
        '//',
        '// Optional Header:',
        '// ## Board Title',
        '// @points 100  @timer 15  @teams 4',
        '//',
        '// Format per Category Column (2–6 columns, 3–6 rows recommended):',
        '// == Category Name',
        '// - Question prompt (add *bonus or @500 anywhere on line if desired)',
        '// = Answer',
        '',
        '## Classroom Review Challenge',
        '@points 100  @timer 15  @teams 4',
        '',
        '== Grammar',
        '- Rewrite in the past simple: "She goes to school by bus."',
        '= She went to school by bus.',
        '- Choose the correct word: "There isn\'t ___ milk left." (many / much)',
        '= much',
        '- Correct the mistake: "He don\'t like spicy food."',
        '= He doesn\'t like spicy food.',
        '- Form a polite question using "Could you..." to ask for the menu. *bonus @500',
        '= Could you bring me the menu, please? (or equivalent)',
        '',
        '== Vocabulary',
        '- What is the opposite of "ancient"?',
        '= Modern / new',
        '- Name three vegetables that grow underground.',
        '= Carrots, potatoes, onions (any 3 valid answers)',
        '- A person whose job is to fix water pipes and sinks.',
        '= Plumber',
        '- Give two synonyms for "delicious". @400',
        '= Tasty, yummy, flavorful (any 2 valid answers)',
        '',
        '== World & Culture',
        '- Which continent has the most countries?',
        '= Africa (54 countries)',
        '- What currency is used in Japan?',
        '= Japanese Yen',
        '- Which planet is known as the Red Planet?',
        '= Mars',
        '- Name two countries that speak Portuguese as an official language. *bonus',
        '= Brazil, Portugal, Angola, Mozambique (any 2)',
        '',
        '== Quick Brainteasers',
        '- What has keys that open no locks?',
        '= A piano / keyboard',
        '- Spell the day of the week that comes after Tuesday.',
        '= W-E-D-N-E-S-D-A-Y',
        '- Unscramble the travel word: "S A P S T R O P".',
        '= Passport',
        '- Name four English words that start with "QU". @500',
        '= Queen, quiet, question, quick (any 4 valid answers)'
    ].join('\n');

    const QUIZ_BLOCK_IMPORT_SAMPLE = [
        '## Classroom Review Challenge',
        '@points 100  @timer 15  @teams 4',
        '',
        '== Grammar',
        '- Rewrite in the past simple: "She goes to school by bus."',
        '= She went to school by bus.',
        '- Choose the correct word: "There isn\'t ___ milk left." (many / much)',
        '= much',
        '- Correct the mistake: "He don\'t like spicy food."',
        '= He doesn\'t like spicy food.',
        '- Form a polite question using "Could you..." to ask for the menu. *bonus @500',
        '= Could you bring me the menu, please? (or equivalent)',
        '',
        '== Vocabulary',
        '- What is the opposite of "ancient"?',
        '= Modern / new',
        '- Name three vegetables that grow underground.',
        '= Carrots, potatoes, onions (any 3 valid answers)',
        '- A person whose job is to fix water pipes and sinks.',
        '= Plumber',
        '- Give two synonyms for "delicious". @400',
        '= Tasty, yummy, flavorful (any 2 valid answers)',
        '',
        '== World & Culture',
        '- Which continent has the most countries?',
        '= Africa (54 countries)',
        '- What currency is used in Japan?',
        '= Japanese Yen',
        '- Which planet is known as the Red Planet?',
        '= Mars',
        '- Name two countries that speak Portuguese as an official language. *bonus',
        '= Brazil, Portugal, Angola, Mozambique (any 2)',
        '',
        '== Quick Brainteasers',
        '- What has keys that open no locks?',
        '= A piano / keyboard',
        '- Spell the day of the week that comes after Tuesday.',
        '= W-E-D-N-E-S-D-A-Y',
        '- Unscramble the travel word: "S A P S T R O P".',
        '= Passport',
        '- Name four English words that start with "QU". @500',
        '= Queen, quiet, question, quick (any 4 valid answers)'
    ].join('\n');

    function parseQuizBlockImport(rawText) {
        const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
        let gameName = '';
        let pointMultiplier = 100;
        let timerDuration = 15;
        let teamsCount = null;

        const columns = [];
        let currentCol = null;
        let currentTile = null;
        let inAnswer = false;

        const ensureColumn = (fallbackTitle) => {
            if (!currentCol) {
                currentCol = { name: fallbackTitle || `Category ${columns.length + 1}`, items: [] };
                columns.push(currentCol);
            }
            return currentCol;
        };

        const stripInlineMeta = (str, tile) => {
            let clean = str;
            // Detect *bonus or [bonus] or ★
            if (/(?:^|\s)(?:\*bonus|\[bonus\]|★)(?=$|\s)/i.test(clean)) {
                tile.bonus = true;
                clean = clean.replace(/(?:^|\s)(?:\*bonus|\[bonus\]|★)(?=$|\s)/ig, ' ');
            }
            // Detect explicit points tag like @300 or @250pts (preserves prices like $20 inside questions)
            clean = clean.replace(/(?:^|\s)@(\d+)(?:pts?)?(?=$|\s)/ig, (_, numStr) => {
                const pts = parseInt(numStr, 10);
                if (pts > 0) tile.points = pts;
                return ' ';
            });
            return clean.replace(/\s{2,}/g, ' ').trim();
        };

        const flushTile = () => {
            if (!currentTile) return;
            currentTile.q = currentTile.q.trim();
            currentTile.a = currentTile.a.trim();
            if (currentTile.q || currentTile.a) {
                currentCol.items.push(currentTile);
            }
            currentTile = null;
            inAnswer = false;
        };

        lines.forEach((rawLine) => {
            const line = rawLine.trim();
            if (!line) {
                // Blank line cleanly closes the open tile while staying in the same category
                flushTile();
                return;
            }
            if (line.startsWith('//') || (line.startsWith('#') && !line.startsWith('##'))) {
                return;
            }

            // Board title: ## Game Title
            const titleMatch = line.match(/^##+\s*(.+)$/);
            if (titleMatch) {
                flushTile();
                gameName = titleMatch[1].trim();
                return;
            }

            // Board-level settings line: @points 100 @timer 20 @teams 4
            if (/^@(?:points|timer|teams)\b/i.test(line)) {
                const ptsM = line.match(/@points\s+(\d+)\b/i);
                const tmrM = line.match(/@timer\s+(\d+)\b/i);
                const tmM = line.match(/@teams\s+(\d+)\b/i);
                if (ptsM) {
                    const pVal = parseInt(ptsM[1], 10);
                    if (pVal >= 10) pointMultiplier = pVal;
                }
                if (tmrM) {
                    const tVal = parseInt(tmrM[1], 10);
                    if (tVal >= 5 && tVal <= 120) timerDuration = tVal;
                }
                if (tmM) {
                    const cVal = parseInt(tmM[1], 10);
                    if (cVal >= 1 && cVal <= 8) teamsCount = cVal;
                }
                return;
            }

            // Category header: == Category Name or [Category Name]
            const catHeaderEq = line.match(/^==+\s*(.+)$/);
            const catHeaderBracket = line.match(/^\[([^\]]+)\]$/) && !/^\[bonus\]$/i.test(line)
                ? line.match(/^\[([^\]]+)\]$/)
                : null;
            const catMatch = catHeaderEq || catHeaderBracket;
            if (catMatch) {
                flushTile();
                currentCol = { name: catMatch[1].trim(), items: [] };
                columns.push(currentCol);
                return;
            }

            // Explicit answer starter: = Answer or A: Answer
            const ansMatch = line.match(/^(?:=\s*|a(?:nswer)?\s*:\s*)(.*)$/i);
            if (ansMatch) {
                ensureColumn();
                if (!currentTile) {
                    currentTile = { q: 'Edit Me', a: '', points: null, bonus: false };
                }
                const cleanedA = stripInlineMeta(ansMatch[1], currentTile);
                currentTile.a = currentTile.a ? `${currentTile.a}\n${cleanedA}` : cleanedA;
                inAnswer = true;
                return;
            }

            // Explicit question starter: - Q, Q: Q, or numbered 1. Q
            const qMatch = line.match(/^(?:-\s+|q(?:uestion)?\s*:\s*|\d+[.)]\s+)(.+)$/i);
            if (qMatch) {
                flushTile();
                ensureColumn();
                currentTile = { q: '', a: '', points: null, bonus: false };
                currentTile.q = stripInlineMeta(qMatch[1], currentTile);
                inAnswer = false;
                return;
            }

            // Fallback line inside a category
            ensureColumn();
            if (!currentTile) {
                currentTile = { q: '', a: '', points: null, bonus: false };
                currentTile.q = stripInlineMeta(line, currentTile);
                inAnswer = false;
            } else if (inAnswer) {
                const cleanedA = stripInlineMeta(line, currentTile);
                if (cleanedA) currentTile.a = currentTile.a ? `${currentTile.a} ${cleanedA}` : cleanedA;
            } else {
                const cleanedQ = stripInlineMeta(line, currentTile);
                if (cleanedQ) currentTile.q = currentTile.q ? `${currentTile.q} ${cleanedQ}` : cleanedQ;
            }
        });
        flushTile();

        const warnings = [];
        const activeCols = columns.filter(c => c.name || c.items.length > 0);
        if (activeCols.length === 0) {
            return { items: [], warnings, badges: [], board: null };
        }

        const totalParsedTiles = [];
        let missingAnswers = 0;
        let bonusCount = 0;

        activeCols.forEach((col, colIdx) => {
            if (col.items.length === 0) {
                warnings.push(`Category "${col.name || 'Category ' + (colIdx + 1)}" has no questions yet.`);
            }
            col.items.forEach(item => {
                if (!item.q) item.q = 'Edit Me';
                if (!item.a) {
                    item.a = 'Answer';
                    missingAnswers++;
                }
                if (item.bonus) bonusCount++;
                totalParsedTiles.push(item);
            });
        });

        if (activeCols.length === 1) {
            activeCols.push({ name: 'Category 2', items: [] });
            warnings.push('Only 1 category found — added a placeholder 2nd category so the board has at least 2 columns.');
        }

        const numCols = activeCols.length;
        const maxColLen = Math.max(1, ...activeCols.map(c => c.items.length));
        const numRows = maxColLen;

        if (numCols > 6) {
            warnings.push(`${numCols} categories found — Quiz Block layouts fit best with 2–6 columns.`);
        }
        if (numRows > 6) {
            warnings.push(`${numRows} rows detected — Quiz Block boards work best with 3–6 rows.`);
        }

        const hasUneven = activeCols.some(c => c.items.length < numRows);
        if (hasUneven) {
            warnings.push(`Uneven category lengths — shorter columns padded with "Edit Me" tiles to complete ${numCols}×${numRows} grid.`);
        }
        if (missingAnswers > 0) {
            warnings.push(`${missingAnswers} question(s) are missing an "= Answer" line (filled with "Answer").`);
        }

        // Transpose column lists into row-major questions[row][col]
        const questions = Array.from({ length: numRows }, (_, r) =>
            Array.from({ length: numCols }, (__, c) => {
                const rawItem = activeCols[c].items[r];
                const defaultPts = (r + 1) * pointMultiplier;
                if (!rawItem) {
                    return { q: 'Edit Me', a: 'Answer', points: defaultPts, bonus: false };
                }
                return {
                    q: rawItem.q,
                    a: rawItem.a,
                    points: typeof rawItem.points === 'number' ? rawItem.points : defaultPts,
                    bonus: Boolean(rawItem.bonus)
                };
            })
        );

        const colTones = ['pink', 'orange', 'green', 'blue'];
        const badges = activeCols.map((col, idx) => {
            const colBonus = col.items.filter(it => it.bonus).length;
            return {
                tag: `COL ${idx + 1}`,
                label: col.name || `Category ${idx + 1}`,
                meta: `${col.items.length} Q${col.items.length === 1 ? '' : 's'}${colBonus ? ` · ★${colBonus}` : ''}`,
                tone: colTones[idx % colTones.length],
                title: `${col.name}: ${col.items.length} questions`
            };
        });

        return {
            items: totalParsedTiles,
            warnings,
            badges,
            board: {
                gameName: gameName || 'Imported Quiz Board',
                pointMultiplier,
                timerDuration,
                teamsCount,
                numCols,
                numRows,
                categories: activeCols.map((c, idx) => c.name || `Category ${idx + 1}`),
                questions,
                bonusCount
            }
        };
    }

    function ensureBulkImportModal() {
        if (bulkImportModal || !window.KlassKitBulkImport) return bulkImportModal;
        bulkImportModal = window.KlassKitBulkImport.create({
            id: 'qb-bulk-import-overlay',
            title: 'BULK IMPORT QUIZ BOARD',
            subtitle: 'Paste plain text or AI-generated categories & Q/A pairs to build a full Quiz Block board instantly.',
            accentColor: 'pink',
            unitLabel: 'tile',
            unitLabelPlural: 'tiles',
            guideItems: [
                { label: 'Board Title', syntax: '## My Quiz Title', color: 'blue', desc: 'Optional board title & optional @points 100 @timer 20 @teams 4.' },
                { label: 'Category Column', syntax: '== Category Name', color: 'pink', desc: 'Starts a new board column (2–6 recommended). [Name] also works.' },
                { label: 'Question & Answer', syntax: '- Question\n= Answer', color: 'green', desc: 'One pair per tile. Q:/A: or numbered 1. lines also supported.' },
                { label: 'Points & Bonus', syntax: '@400 or *bonus', color: 'orange', desc: 'Optional custom points or ★ surprise bonus tile anywhere on the line.' }
            ],
            tips: [
                '<strong>AI Prompt Shortcut:</strong> Ask any AI to output a 4×4 quiz board using <code class="px-1 rounded bg-slate-200 dark:bg-slate-700 font-mono">== Category</code> headings, <code class="px-1 rounded bg-slate-200 dark:bg-slate-700 font-mono">- Question</code>, and <code class="px-1 rounded bg-slate-200 dark:bg-slate-700 font-mono">= Answer</code>.',
                'Row points default automatically to <code class="px-1 rounded bg-slate-200 dark:bg-slate-700 font-mono">$100, $200, $300...</code> unless you override a tile with <code class="px-1 rounded bg-slate-200 dark:bg-slate-700 font-mono">@500</code>.'
            ],
            placeholder: '## Classroom Review\n\n== Grammar\n- Past tense of "go"?\n= Went\n\n== Vocabulary\n- Opposite of "hot"?\n= Cold *bonus',
            template: QUIZ_BLOCK_IMPORT_TEMPLATE,
            sample: QUIZ_BLOCK_IMPORT_SAMPLE,
            options: [
                { id: 'saveToLibrary', label: 'Save imported board to "My Saved Games"', defaultChecked: true },
                { id: 'openInDesign', label: 'Open in Design Mode after importing', defaultChecked: false }
            ],
            confirmText: 'Import Quiz Board',
            parse: parseQuizBlockImport,
            onCopyTemplate: () => {
                showToast('Template copied to clipboard!', 'bg-brand-orange');
            },
            onImport: (result, opts) => {
                if (!result || !result.board) return false;
                const b = result.board;
                const targetTeamsCount = b.teamsCount || (state.teams && state.teams.length) || 4;
                const nextTeams = Array.from({ length: targetTeamsCount }, (_, i) => `Team ${i + 1}`);
                const nextScores = nextTeams.map(() => 0);

                state = normalizeState({
                    gameName: b.gameName,
                    activeGameId: opts.saveToLibrary ? ('custom-' + Date.now()) : null,
                    sourcePresetId: null,
                    hasCustomEdits: Boolean(opts.saveToLibrary),
                    updatedAt: Date.now(),
                    timerDuration: b.timerDuration,
                    pointMultiplier: b.pointMultiplier,
                    categories: b.categories,
                    teams: nextTeams,
                    questions: b.questions,
                    visited: createVisitedGrid(b.numRows, b.numCols),
                    scores: nextScores
                });

                isEditMode = Boolean(opts.openInDesign);
                save({
                    immediate: true,
                    markEdited: Boolean(opts.saveToLibrary),
                    toastMsg: `Imported ${b.numCols}×${b.numRows} board (${result.items.length} tiles)!`
                });
                hideLandingPage();
                return true;
            }
        });
        return bulkImportModal;
    }

    function openBulkImport(source = 'landing') {
        bulkImportSource = source;
        const modal = ensureBulkImportModal();
        if (!modal) {
            showToast('Bulk Import module not loaded.', 'bg-brand-pink');
            return;
        }
        modal.open();
    }

    // --- Keyboard Shortcuts ---
    function setupKeyboardShortcuts() {
        window.addEventListener('keydown', (e) => {
            if (document.querySelector('.kk-import-overlay.open, .kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open')) return;
            if (!els.modals.edit.classList.contains('hidden')) {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    saveEdit();
                } else if (e.key === 'Escape') {
                    e.preventDefault();
                    closeEditModal();
                }
                return;
            }

            if (!els.modals.play.classList.contains('hidden')) {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    closePlayModal();
                } else if (e.key === ' ' && document.activeElement.tagName !== 'BUTTON') {
                    e.preventDefault();
                    if (!els.play.q.classList.contains('hidden')) {
                        startTimer();
                    }
                }
                return;
            }

            if (!els.modals.setup.classList.contains('hidden') && e.key === 'Escape') {
                closeSetupModal();
            }
        });
    }

    return {
        init,
        toggleEditMode,
        handleTileClick,
        renameTeam,
        editScore,
        modScore,
        saveEdit,
        clearEditImage,
        navigateEditTile,
        closeEditModal,
        openPlayModal,
        closePlayModal,
        revealAnswer,
        showQuestionView,
        startTimer,
        resetBoardState,
        toggleTheme,
        showLandingPage,
        resumeCurrentGame,
        startNewBlankGame,
        openConfigureGameModal,
        resizeBoard,
        renameGameTitle,
        saveToCustomGames,
        openLibrary,
        openBulkImport,
        setSetupVal,
        confirmSetup,
        closeSetupModal,
        openStudentView
    };
})();

// Initialize Game
QuizBlock.init();