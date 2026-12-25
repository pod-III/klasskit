// --- Quiz Block Game Logic ---
const QuizBlock = (function() {

    // --- Helper: Fast Deep Clone ---
    function cloneData(obj) {
        if (typeof structuredClone === 'function') {
            try { return structuredClone(obj); } catch (_) {}
        }
        return JSON.parse(JSON.stringify(obj));
    }

    function safeSetStorage(key, value) {
        try {
            localStorage.setItem(key, value);
            return true;
        } catch (err) {
            console.warn(`Storage write failed for "${key}":`, err);
            return false;
        }
    }

    // --- Helper: Create fresh 2D grids without shared references ---
    function createQuestionsGrid(rows, cols, pointMultiplier = 100) {
        return Array.from({ length: rows }, (_, r) =>
            Array.from({ length: cols }, () => ({
                q: "Edit Me",
                a: "Answer",
                img: "",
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

    // --- Default State & Normalization ---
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
                    points: typeof src.points === 'number' && !Number.isNaN(src.points) ? src.points : defaultPts,
                    bonus: Boolean(src.bonus)
                };
            })
        );

        const visited = Array.from({ length: rows }, (_, r) =>
            Array.from({ length: cols }, (__, c) => Boolean(raw.visited && raw.visited[r] && raw.visited[r][c]))
        );

        const teams = Array.isArray(raw.teams) && raw.teams.length >= 1
            ? raw.teams.map((t, i) => String(t || `Team ${i + 1}`))
            : ["Team 1", "Team 2", "Team 3", "Team 4"];

        const scores = teams.map((_, i) => {
            const val = raw.scores && typeof raw.scores[i] === 'number' && !Number.isNaN(raw.scores[i])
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

    // --- Storage Keys & Runtime State ---
    const STORAGE_KEY_STATE = 'kk_quiz_block_v3';
    const STORAGE_KEY_CUSTOM = 'quiz_block_custom_games';
    const STORAGE_KEY_PRESET_EDITS = 'quiz_block_preset_edits';
    const STORAGE_KEY_THEME = 'quiz_block_theme';
    const STORAGE_KEY_MUTED = 'kk_quiz_block_muted';
    const SESSION_KEY_VIEW = 'quiz_block_active_view';
    const SESSION_KEY_EDIT = 'quiz_block_edit_mode';

    const CAT_CLASSES = [
        'qb-cat-pink', 'qb-cat-orange', 'qb-cat-green', 'qb-cat-blue',
        'qb-cat-purple', 'qb-cat-amber', 'qb-cat-red', 'qb-cat-teal'
    ];
    const TOAST_DOT_MAP = {
        green: 'qb-dot-green',
        pink: 'qb-dot-pink',
        orange: 'qb-dot-orange',
        blue: 'qb-dot-blue'
    };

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
        console.warn("Failed to parse saved starter edits:", e);
    }

    let state = createDefaultState();
    let isEditMode = sessionStorage.getItem(SESSION_KEY_EDIT) === 'true';
    let isMuted = localStorage.getItem(STORAGE_KEY_MUTED) === 'true';
    let currentEdit = { r: 0, c: 0 };
    let currentPlayTile = { r: 0, c: 0, points: 100 };
    let currentEditImg = '';
    let winnerShownForSession = false;

    let setupConfig = {
        mode: 'new',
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
    let timerEndAt = null;
    let timerPaused = false;
    let lastTickSecond = -1;
    let toastTimeout = null;

    // --- Lazy Web Audio SFX Engine ---
    let audioCtx = null;

    function getAudioCtx() {
        if (isMuted || IS_PLAYER_WINDOW) return null;
        if (!audioCtx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return null;
            audioCtx = new Ctx();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }
        return audioCtx;
    }

    function playTone(freq, duration, type = 'sine', gainVal = 0.08, delay = 0, freqEnd = null) {
        const ctx = getAudioCtx();
        if (!ctx) return;
        const start = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);
        if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, start + duration);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(gainVal, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration + 0.02);
    }

    const SFX = {
        open:      () => { playTone(440, 0.1, 'triangle', 0.07, 0); playTone(587.33, 0.14, 'triangle', 0.07, 0.06); },
        bonus:     () => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, 0.18, 'triangle', 0.09, i * 0.07)); },
        tick:      () => { playTone(880, 0.05, 'sine', 0.05, 0); },
        timeout:   () => { playTone(220, 0.28, 'sawtooth', 0.08, 0, 140); playTone(185, 0.35, 'sawtooth', 0.08, 0.18, 110); },
        reveal:    () => { playTone(523.25, 0.12, 'triangle', 0.08, 0); playTone(783.99, 0.22, 'triangle', 0.08, 0.08); },
        scoreUp:   () => { playTone(587.33, 0.09, 'sine', 0.08, 0); playTone(880, 0.16, 'sine', 0.08, 0.06); },
        scoreDown: () => { playTone(293.66, 0.14, 'triangle', 0.07, 0, 200); },
        win:       () => { [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) => playTone(f, 0.22, 'triangle', 0.09, i * 0.09)); }
    };

    function fireConfetti(opts = {}) {
        if (typeof window.confetti !== 'function' || IS_PLAYER_WINDOW) return;
        try {
            window.confetti({
                particleCount: opts.particleCount || 70,
                spread: opts.spread || 65,
                origin: opts.origin || { y: 0.65 },
                disableForReducedMotion: true
            });
        } catch (_) {}
    }

    // --- BroadcastChannel Student View ---
    const BROADCAST_CHANNEL = 'quiz-block-sync';
    const STORAGE_KEY_STUDENT_SYNC = 'quiz_block_student_sync';
    const IS_PLAYER_WINDOW = new URLSearchParams(location.search).has('player');
    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(BROADCAST_CHANNEL) : null;
    const SYNC_SESSION_ID = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    let syncSeq = 0;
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
        timerPaused: false,
        cat: '',
        points: 100,
        q: '',
        a: '',
        img: '',
        bonus: false
    };

    // --- Cached DOM Elements ---
    const els = {
        grid: document.getElementById('game-board'),
        cats: document.getElementById('category-row'),
        scores: document.getElementById('scoreboard-container'),
        status: document.getElementById('status-indicator'),
        boardProgressPill: document.getElementById('board-progress-pill'),
        saveDot: document.getElementById('save-dot'),
        saveText: document.getElementById('save-text'),
        gameTitleText: document.getElementById('current-game-title-text'),
        saveCustomBtnLabel: document.getElementById('btn-save-custom-label'),
        designToolbar: document.getElementById('design-toolbar'),
        designProgressBadge: document.getElementById('design-progress-badge'),
        designColsCount: document.getElementById('design-cols-count'),
        designRowsCount: document.getElementById('design-rows-count'),
        fsEnterIcon: document.getElementById('icon-fs-enter'),
        fsExitIcon: document.getElementById('icon-fs-exit'),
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
            resumeMeta: document.getElementById('resume-game-meta')
        },
        gameWrappers: [
            document.getElementById('game-header'),
            document.getElementById('game-main'),
            document.getElementById('game-footer')
        ],
        modals: {
            play: document.getElementById('modal-play'),
            playCard: document.getElementById('modal-play-card'),
            edit: document.getElementById('modal-edit'),
            system: document.getElementById('modal-system'),
            setup: document.getElementById('modal-setup'),
            winner: document.getElementById('modal-winner')
        },
        winner: {
            heading: document.getElementById('winner-heading'),
            subtitle: document.getElementById('winner-subtitle'),
            standings: document.getElementById('winner-standings')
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
            timerPauseBtn: document.getElementById('btn-timer-pause'),
            timerPauseLabel: document.getElementById('btn-timer-pause-label'),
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

    function safeCreateIcons(root) {
        if (typeof window.lucide !== 'undefined' && typeof window.lucide.createIcons === 'function') {
            try {
                if (root && root instanceof Element) {
                    window.lucide.createIcons({ nameAttr: 'data-lucide', attrs: {}, root });
                } else {
                    window.lucide.createIcons();
                }
            } catch (err) {
                console.warn("Icon render warning:", err);
            }
        }
    }

    function showToast(message, tone = 'green') {
        if (!els.toast.wrapper) return;
        if (toastTimeout) clearTimeout(toastTimeout);
        const dotClass = TOAST_DOT_MAP[tone] || (tone.startsWith('qb-dot-') ? tone : 'qb-dot-green');
        els.toast.text.textContent = message;
        els.toast.dot.className = `w-3 h-3 rounded-full ${dotClass} border-2 border-line`;
        els.toast.wrapper.classList.remove('hidden');
        toastTimeout = setTimeout(() => {
            els.toast.wrapper.classList.add('hidden');
        }, 2200);
    }

    function syncSoundUI() {
        document.querySelectorAll('.icon-sound-on').forEach(el => el.classList.toggle('hidden', isMuted));
        document.querySelectorAll('.icon-sound-off').forEach(el => el.classList.toggle('hidden', !isMuted));
    }

    function toggleSound() {
        isMuted = !isMuted;
        safeSetStorage(STORAGE_KEY_MUTED, isMuted ? 'true' : 'false');
        syncSoundUI();
        showToast(isMuted ? 'Sound muted' : 'Sound on', isMuted ? 'orange' : 'green');
        if (!isMuted) SFX.open();
    }

    function toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    }

    function syncFullscreenUI() {
        const isFs = Boolean(document.fullscreenElement);
        if (els.fsEnterIcon) els.fsEnterIcon.classList.toggle('hidden', isFs);
        if (els.fsExitIcon) els.fsExitIcon.classList.toggle('hidden', !isFs);
    }

    // --- BroadcastChannel Sync Helpers ---
    function publishStudentMessage(msg) {
        if (IS_PLAYER_WINDOW || !msg) return;
        const envelope = { ...msg, _sid: SYNC_SESSION_ID, _seq: ++syncSeq };
        if (bc) {
            try { bc.postMessage(envelope); } catch (_) {}
        }
        safeSetStorage(STORAGE_KEY_STUDENT_SYNC, JSON.stringify(envelope));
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
            theme: document.documentElement.getAttribute('data-theme') || '',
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
                timerPaused: playModalState.timerPaused,
                timerRemaining,
                timerTotal: duration,
                timerEndAt: playModalState.timerRunning && !playModalState.timerPaused ? timerEndAt : null,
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
            timerPaused: playModalState.timerPaused,
            timerRemaining,
            timerTotal: duration,
            timerEndAt: playModalState.timerRunning && !playModalState.timerPaused ? timerEndAt : null,
            answerRevealed: playModalState.answerRevealed
        });
    }

    function openStudentView() {
        if (IS_PLAYER_WINDOW) return;
        if (typeof BroadcastChannel === 'undefined') {
            showToast('Broadcast is not supported in this browser.', 'pink');
            return;
        }
        if (window.KlassKitStudentView) {
            window.KlassKitStudentView.broadcast({
                appId: 'quizblock',
                appTitle: 'Quiz Block',
                url: location.href
            });
            broadcastState({ immediate: true });
            return;
        }
        window.open(
            location.pathname + '?player=1',
            'quiz-block-student',
            'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no'
        );
        broadcastState({ immediate: true });
        showToast('Opened Broadcast window', 'blue');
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
        const paused = Boolean(timerData.timerPaused);
        const rawRem = (timerData.timerRunning && !paused && timerData.timerEndAt)
            ? Math.ceil((Number(timerData.timerEndAt) - Date.now()) / 1000)
            : Number(timerData.timerRemaining ?? total);
        const rem = Math.max(0, Math.min(total, Number.isFinite(rawRem) ? rawRem : total));
        const running = Boolean(timerData.timerRunning && !paused && rem > 0);
        const answerRevealed = Boolean(timerData.answerRevealed);

        if (els.play.timerReadout) {
            if (rem <= 0 && !running && !paused && !answerRevealed && total > 0) {
                els.play.timerReadout.textContent = "TIME'S UP!";
            } else if (paused) {
                els.play.timerReadout.textContent = `${rem}s ❚❚`;
            } else {
                els.play.timerReadout.textContent = `${rem}s`;
            }
            const urgent = rem > 0 ? (rem <= 5 && running) : (!answerRevealed && !paused && rem === 0);
            els.play.timerReadout.classList.toggle('timer-urgent', urgent);
        }

        if (els.play.timerBar) {
            const pct = (running || paused)
                ? Math.max(0, Math.min(100, (rem / total) * 100))
                : (rem === 0 && !answerRevealed ? 0 : 100);
            els.play.timerBar.style.transition = running ? 'width 0.35s linear' : 'none';
            els.play.timerBar.style.width = `${pct}%`;
            els.play.timerBar.classList.toggle('timer-bar-urgent', rem <= 5 && (running || (rem === 0 && !answerRevealed && !paused)));
        }
    }

    function syncStudentTimerInterval(timerData) {
        if (studentTimerInterval) {
            clearInterval(studentTimerInterval);
            studentTimerInterval = null;
        }
        if (timerData && timerData.timerRunning && !timerData.timerPaused && timerData.timerEndAt) {
            studentTimerState = {
                timerEndAt: Number(timerData.timerEndAt),
                timerTotal: Number(timerData.timerTotal) || 15,
                answerRevealed: Boolean(timerData.answerRevealed),
                timerPaused: false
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
                if (rem <= 0) stopStudentTimer();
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
        if (payload.theme) {
            document.documentElement.setAttribute('data-theme', payload.theme);
        }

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
                row.map(cell => ({
                    q: '',
                    a: '',
                    img: '',
                    points: typeof cell?.points === 'number' ? cell.points : (r + 1) * state.pointMultiplier,
                    bonus: false
                }))
            );
        }

        if (els.gameTitleText) els.gameTitleText.textContent = state.gameName;
        if (els.status) {
            els.status.textContent = 'Live View';
            els.status.className = 'text-[10px] font-extrabold text-blue-ink uppercase tracking-widest';
        }
        if (els.saveText) els.saveText.textContent = 'Connected';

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
            if (els.play.bonusBadge) els.play.bonusBadge.classList.toggle('hidden', !play.bonus);
            if (els.modals.playCard) els.modals.playCard.classList.toggle('modal-bonus-glow', Boolean(play.bonus));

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
    }

    // --- Event Delegation Setup ---
    function bindDelegatedEvents() {
        if (els.cats) {
            els.cats.addEventListener('click', (e) => {
                if (!isEditMode || IS_PLAYER_WINDOW) return;
                const catEl = e.target.closest('[data-cat-idx]');
                if (!catEl) return;
                const idx = parseInt(catEl.dataset.catIdx, 10);
                if (Number.isNaN(idx)) return;
                const cat = state.categories[idx];
                showSystemModal({
                    type: 'prompt',
                    title: 'Rename Category',
                    message: `Enter a new name for "${cat}":`,
                    defaultValue: cat,
                    onConfirm: (val) => {
                        if (val && val.trim()) {
                            state.categories[idx] = val.trim();
                            save({ immediate: true, markEdited: true, toastMsg: 'Category renamed!' });
                            renderBoard();
                        }
                    }
                });
            });
        }

        if (els.grid) {
            els.grid.addEventListener('click', (e) => {
                if (IS_PLAYER_WINDOW) return;
                const btn = e.target.closest('[data-tile-r]');
                if (!btn || btn.disabled) return;
                const r = parseInt(btn.dataset.tileR, 10);
                const c = parseInt(btn.dataset.tileC, 10);
                if (!Number.isNaN(r) && !Number.isNaN(c)) handleTileClick(r, c);
            });
        }

        if (els.scores) {
            els.scores.addEventListener('click', (e) => {
                if (IS_PLAYER_WINDOW) return;
                const btn = e.target.closest('[data-score-action]');
                if (!btn) return;
                const idx = parseInt(btn.dataset.teamIdx, 10);
                if (Number.isNaN(idx)) return;
                const action = btn.dataset.scoreAction;
                if (action === 'rename') renameTeam(idx);
                else if (action === 'edit') editScore(idx);
                else if (action === 'mod') modScore(idx, parseInt(btn.dataset.delta, 10) || 0);
            });
        }

        if (els.play.awardTeams) {
            els.play.awardTeams.addEventListener('click', (e) => {
                if (IS_PLAYER_WINDOW) return;
                const btn = e.target.closest('[data-award-idx]');
                if (!btn) return;
                const idx = parseInt(btn.dataset.awardIdx, 10);
                const delta = parseInt(btn.dataset.awardDelta, 10) || 0;
                if (!Number.isNaN(idx)) modScore(idx, delta);
            });
        }

        if (els.landing.presetsList) {
            els.landing.presetsList.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-preset-action]');
                if (!btn) return;
                const id = btn.dataset.presetId;
                const action = btn.dataset.presetAction;
                if (!id) return;
                if (action === 'load') loadPreset(id, false);
                else if (action === 'edit') loadPreset(id, true);
                else if (action === 'reset') resetPresetToDefault(id, btn.dataset.presetName || 'Starter Set');
            });
        }

        // Clean teardown of timers and BroadcastChannel
        window.addEventListener('pagehide', () => {
            if (timerInterval) clearInterval(timerInterval);
            if (studentTimerInterval) clearInterval(studentTimerInterval);
            if (toastTimeout) clearTimeout(toastTimeout);
            if (_broadcastThrottle) clearTimeout(_broadcastThrottle);
            if (bc) {
                try { bc.close(); } catch (_) {}
            }
        });

        document.addEventListener('fullscreenchange', syncFullscreenUI);
    }

    // --- Core Init ---
    async function init() {
        if (!localStorage.getItem('theme_quiz-block') && localStorage.getItem(STORAGE_KEY_THEME)) {
            const legacy = localStorage.getItem(STORAGE_KEY_THEME);
            safeSetStorage('theme_quiz-block', legacy);
            if (window.KlassKitTheme) window.KlassKitTheme.applyMode(legacy === 'dark');
        }

        syncSoundUI();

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

        // Re-broadcast theme changes when user picks from 10-theme palette picker
        window.addEventListener('klasskit:themechange', () => broadcastState({ immediate: true }));

        state = normalizeState(state);
        bindDelegatedEvents();
        setupKeyboardShortcuts();
        bindEditImageEvents();
        safeCreateIcons();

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

        if (sessionStorage.getItem(SESSION_KEY_VIEW) === 'board') {
            hideLandingPage();
        } else {
            renderLandingPage();
            showLandingPage();
        }

        // Auth guard & background cloud sync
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
            console.warn("Cloud sign-in/load skipped or unavailable:", e);
        }
    }

    async function fetchPresets() {
        try {
            const response = await fetch('presets.json');
            if (response.ok) {
                presetsData = await response.json();
            } else {
                console.warn('Failed to load starter sets');
            }
        } catch (error) {
            console.error('Error loading starter sets:', error);
        }
    }

    // --- KlassKitSets Persistence & Cloud Sync ---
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
        const ws = normalizeState(cloneData(state));
        ws.presetEdits = cloneData(presetEditsData || {});
        ws.updatedAt = state.updatedAt || Date.now();
        return ws;
    }

    async function applyQuizBlockWorkspace(ws, ctx = {}) {
        isHydrating = true;
        try {
            const src = ws && typeof ws === 'object' ? ws : {};
            if (src.presetEdits && typeof src.presetEdits === 'object') {
                presetEditsData = mergePresetEdits(presetEditsData, src.presetEdits);
                safeSetStorage(STORAGE_KEY_PRESET_EDITS, JSON.stringify(presetEditsData));
            }
            state = normalizeState(src);
            winnerShownForSession = false;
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
                return { ...rec, ...norm, id: rec?.id, title: cleanTitle, name: cleanTitle };
            },
            onToast: (msg, type) => showToast(msg, type === 'error' ? 'pink' : (type === 'info' ? 'blue' : 'green')),
            getWorkspace: getQuizBlockWorkspace,
            serializeSet: (ws, title) => {
                const norm = normalizeState(cloneData(ws || {}));
                norm.gameName = title;
                delete norm.presetEdits;
                return { ...norm, name: title, title, timestamp: Date.now() };
            },
            deserializeSet: (rec) => {
                const rawState = (rec && rec.state && typeof rec.state === 'object') ? rec.state : rec;
                const norm = normalizeState(cloneData(rawState || {}));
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
                    winnerShownForSession = false;
                    hideLandingPage();
                } finally {
                    isHydrating = false;
                }
            },
            onStateChange: (st) => {
                if (els.saveCustomBtnLabel) {
                    const isLinked = st && st.currentId !== null && !st.hasUnsavedChanges;
                    els.saveCustomBtnLabel.textContent = isLinked ? 'Saved ✓' : 'Save';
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
                        const ts = g.timestamp || norm.updatedAt || Date.now();
                        importedSets.push({
                            ...norm,
                            id: g.id || ('legacy_qb_' + importedSets.length),
                            title,
                            name: title,
                            createdAt: ts,
                            updated: ts,
                            updatedAt: ts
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
                            safeSetStorage(STORAGE_KEY_PRESET_EDITS, JSON.stringify(presetEditsData));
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
                    safeSetStorage(STORAGE_KEY_PRESET_EDITS, JSON.stringify(presetEditsData));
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
                    const ts = g.timestamp || norm.updatedAt || Date.now();
                    return {
                        ...norm,
                        id: g.id || `cloud_qb_${i}`,
                        title,
                        name: title,
                        createdAt: ts,
                        updated: ts,
                        updatedAt: ts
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
                const editsClone = cloneData(presetEditsData || {});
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
        state.updatedAt = Date.now();

        if (markEdited) {
            state.hasCustomEdits = true;
            if (state.sourcePresetId) {
                presetEditsData[state.sourcePresetId] = normalizeState(cloneData(state));
                safeSetStorage(STORAGE_KEY_PRESET_EDITS, JSON.stringify(presetEditsData));
            }
        }

        updateHeaderTitleAndMeta();
        if (setsLib) {
            setsLib.markDirty({ immediateCloud: Boolean(immediate) });
        }
        if (toastMsg) showToast(toastMsg, 'green');
    }

    // --- Board Stats ---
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
                if (!isTilePlaceholder(cell)) edited++;
                if (targetState.visited && targetState.visited[r] && targetState.visited[r][c]) played++;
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
            els.saveCustomBtnLabel.textContent = isLinked ? 'Saved ✓' : 'Save';
        }
        const stats = getBoardStats(state);
        if (els.boardProgressPill) {
            els.boardProgressPill.textContent = `${stats.played}/${stats.total} played`;
        }
        if (els.designProgressBadge) {
            els.designProgressBadge.textContent = `${stats.edited} / ${stats.total} Ready`;
        }
        if (els.designColsCount) els.designColsCount.textContent = String(stats.cols);
        if (els.designRowsCount) els.designRowsCount.textContent = String(stats.rows);
    }

    // --- Landing Page ---
    function showLandingPage() {
        stopTimer();
        closeWinnerModal();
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
        els.gameWrappers[0].classList.replace('hidden', 'flex');
        els.gameWrappers[1].classList.replace('hidden', 'flex');
        els.gameWrappers[2].classList.remove('hidden');

        updateHeaderTitleAndMeta();
        updateEditUI();
        renderBoard();
        renderScoreboard();
        safeCreateIcons(els.gameWrappers[0]);
        broadcastState({ immediate: true });
    }

    function resumeCurrentGame(openInEditMode = false) {
        isEditMode = Boolean(openInEditMode);
        hideLandingPage();
    }

    function renderLandingPage() {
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

        if (els.landing.presetsCount) {
            els.landing.presetsCount.textContent = String(presetsData.length);
        }

        if (presetsData.length === 0) {
            els.landing.presetsList.innerHTML = '<div class="text-center text-sm font-bold text-ink-muted p-4">No starter sets found.</div>';
        } else {
            const frag = document.createDocumentFragment();
            presetsData.forEach(preset => {
                const wrapper = document.createElement('div');
                wrapper.className = "flex gap-1.5 w-full min-w-0 items-stretch";

                const hasPresetEdits = Boolean(presetEditsData[preset.id]);
                const effectiveState = hasPresetEdits ? presetEditsData[preset.id] : preset.state;
                const catCount = effectiveState && Array.isArray(effectiveState.categories) ? effectiveState.categories.length : 5;
                const rowCount = effectiveState && Array.isArray(effectiveState.questions) ? effectiveState.questions.length : 5;

                const btn = document.createElement('button');
                btn.type = 'button';
                btn.dataset.presetAction = 'load';
                btn.dataset.presetId = preset.id;
                btn.className = "btn-chunky flex-1 min-w-0 text-left p-2.5 bg-card rounded-xl border-2 border-line hover:bg-blue hover:text-on-blue transition-colors group relative overflow-hidden";
                btn.innerHTML = `
                    <div class="flex items-center gap-2.5 min-w-0">
                        <div class="p-2 bg-surface-muted rounded-lg border border-line-muted group-hover:bg-card/20 shrink-0">
                            <i data-lucide="layout-grid" class="w-4 h-4 text-blue-ink group-hover:text-on-blue"></i>
                        </div>
                        <div class="min-w-0 flex-1 overflow-hidden">
                            <div class="flex items-center justify-between gap-1.5">
                                <h4 class="font-heading font-bold text-sm text-ink group-hover:text-on-blue truncate">${escapeHtml(effectiveState.gameName || preset.name)}</h4>
                                <span class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${hasPresetEdits ? 'bg-pink text-on-pink' : 'bg-surface-muted text-ink-muted'} group-hover:bg-card/20 group-hover:text-on-blue shrink-0">${hasPresetEdits ? 'Edited' : `${catCount}×${rowCount}`}</span>
                            </div>
                            <p class="text-[11px] text-ink-muted group-hover:text-on-blue/90 truncate">${escapeHtml(preset.description || 'Ready-to-use classroom quiz.')}</p>
                        </div>
                    </div>
                `;

                const editBtn = document.createElement('button');
                editBtn.type = 'button';
                editBtn.dataset.presetAction = 'edit';
                editBtn.dataset.presetId = preset.id;
                editBtn.className = "btn-chunky px-2.5 bg-card text-ink rounded-xl border-2 border-line hover:bg-pink hover:text-on-pink transition-colors flex items-center justify-center shrink-0";
                editBtn.title = "Customize in Design Mode";
                editBtn.setAttribute('aria-label', `Edit ${preset.name}`);
                editBtn.innerHTML = `<i data-lucide="edit-3" class="w-4 h-4"></i>`;

                wrapper.appendChild(btn);
                wrapper.appendChild(editBtn);

                if (hasPresetEdits) {
                    const resetBtn = document.createElement('button');
                    resetBtn.type = 'button';
                    resetBtn.dataset.presetAction = 'reset';
                    resetBtn.dataset.presetId = preset.id;
                    resetBtn.dataset.presetName = preset.name || 'Starter Set';
                    resetBtn.className = "btn-chunky px-2 bg-surface-muted text-ink-muted rounded-xl border-2 border-line hover:bg-orange hover:text-on-orange transition-colors flex items-center justify-center shrink-0";
                    resetBtn.title = "Restore original questions";
                    resetBtn.setAttribute('aria-label', `Restore ${preset.name}`);
                    resetBtn.innerHTML = `<i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>`;
                    wrapper.appendChild(resetBtn);
                }

                frag.appendChild(wrapper);
            });
            els.landing.presetsList.replaceChildren(frag);
        }

        if (setsLib) setsLib.renderBar();
        safeCreateIcons(els.landing.presetsList);
    }

    // --- Board Setup / Settings Modal ---
    function getTitlePlaceholder() {
        return (els.setup && els.setup.nameInput && els.setup.nameInput.placeholder || '').trim() || 'Classroom Quiz';
    }

    function startNewBlankGame() {
        const count = setsLib ? setsLib.getSets().length : 0;
        setupConfig = {
            mode: 'new',
            gameName: '',
            cols: 5,
            rows: 5,
            teams: 4,
            timer: 15,
            points: 100
        };
        if (els.setup.title) els.setup.title.textContent = "CREATE NEW BOARD";
        if (els.setup.subtitle) els.setup.subtitle.textContent = "Choose your board size, teams, and timer";
        if (els.setup.nameInput) {
            els.setup.nameInput.placeholder = count > 0 ? `Custom Quiz ${count + 1}` : 'Classroom Quiz';
            els.setup.nameInput.value = '';
        }
        if (els.setup.confirmBtn) els.setup.confirmBtn.textContent = "Create Board";

        updateSetupUI();
        els.modals.setup.classList.remove('hidden');
        setTimeout(() => els.setup.nameInput && els.setup.nameInput.focus(), 60);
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
        if (els.setup.subtitle) els.setup.subtitle.textContent = "Resize categories, rows, teams & timer (keeps existing questions & images)";
        if (els.setup.nameInput) els.setup.nameInput.value = setupConfig.gameName;
        if (els.setup.confirmBtn) els.setup.confirmBtn.textContent = "Apply Settings";

        updateSetupUI();
        els.modals.setup.classList.remove('hidden');
    }

    function setSetupVal(type, val) {
        setupConfig[type] = val;
        updateSetupUI();
    }

    function updateSetupButtonGroup(selector, activeVal, activeClasses) {
        const clsList = activeClasses.split(' ');
        document.querySelectorAll(selector).forEach(btn => {
            const val = parseInt(btn.dataset.val, 10);
            const isActive = val === activeVal;
            btn.classList.toggle('active', isActive);
            btn.classList.remove('bg-orange', 'text-on-orange', 'bg-blue', 'text-on-blue', 'bg-pink', 'text-on-pink', 'bg-green', 'text-on-green', 'bg-surface-muted', 'text-ink');
            if (isActive) btn.classList.add(...clsList);
            else btn.classList.add('bg-surface-muted', 'text-ink');
        });
    }

    function updateSetupUI() {
        updateSetupButtonGroup('.setup-btn-cols', setupConfig.cols, 'bg-orange text-on-orange');
        updateSetupButtonGroup('.setup-btn-rows', setupConfig.rows, 'bg-pink text-on-pink');
        updateSetupButtonGroup('.setup-btn-teams', setupConfig.teams, 'bg-blue text-on-blue');
        updateSetupButtonGroup('.setup-btn-timer', setupConfig.timer, 'bg-orange text-on-orange');
        updateSetupButtonGroup('.setup-btn-points', setupConfig.points, 'bg-green text-on-green');
    }

    function closeSetupModal() {
        els.modals.setup.classList.add('hidden');
    }

    function applyBoardResizeNonDestructive(targetCols, targetRows, targetTeams, pointStep) {
        const oldPointStep = state.pointMultiplier || 100;
        state.pointMultiplier = pointStep;

        while (state.categories.length < targetCols) {
            state.categories.push(`Category ${state.categories.length + 1}`);
        }
        if (state.categories.length > targetCols) {
            state.categories = state.categories.slice(0, targetCols);
        }

        const newQuestions = Array.from({ length: targetRows }, (_, r) =>
            Array.from({ length: targetCols }, (__, c) => {
                const existing = state.questions[r] && state.questions[r][c];
                const defaultOldPts = (r + 1) * oldPointStep;
                const defaultNewPts = (r + 1) * pointStep;
                if (existing) {
                    return {
                        q: existing.q,
                        a: existing.a,
                        img: typeof existing.img === 'string' ? existing.img : "",
                        points: existing.points === defaultOldPts ? defaultNewPts : existing.points,
                        bonus: Boolean(existing.bonus)
                    };
                }
                return { q: "Edit Me", a: "Answer", img: "", points: defaultNewPts, bonus: false };
            })
        );

        const newVisited = Array.from({ length: targetRows }, (_, r) =>
            Array.from({ length: targetCols }, (__, c) => Boolean(state.visited[r] && state.visited[r][c]))
        );

        state.questions = newQuestions;
        state.visited = newVisited;

        while (state.teams.length < targetTeams) {
            state.teams.push(`Team ${state.teams.length + 1}`);
            state.scores.push(0);
        }
        if (state.teams.length > targetTeams) {
            state.teams = state.teams.slice(0, targetTeams);
            state.scores = state.scores.slice(0, targetTeams);
        }
    }

    function confirmSetup() {
        const { mode, cols, rows, teams, timer, points } = setupConfig;
        const enteredName = (els.setup.nameInput && els.setup.nameInput.value.trim()) || getTitlePlaceholder();

        if (mode === 'configure') {
            state.gameName = enteredName;
            state.timerDuration = timer;
            applyBoardResizeNonDestructive(cols, rows, teams, points);
            winnerShownForSession = false;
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
        winnerShownForSession = false;

        if (setsLib) {
            setsLib.detachActiveSet();
            setsLib.setActive(null, enteredName, true);
        }

        isEditMode = true;
        save({ immediate: true, markEdited: true, toastMsg: 'New board ready to edit!' });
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
        save({ immediate: true, markEdited: true, toastMsg: `Board size: ${nextCols}×${nextRows}` });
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
                    save({ immediate: true, markEdited: true, toastMsg: 'Title updated!' });
                }
            }
        });
    }

    function loadPreset(id, openInDesign = false) {
        const preset = presetsData.find(p => p.id === id);
        if (!preset) return;

        if (presetEditsData[id]) {
            state = normalizeState(cloneData(presetEditsData[id]));
            state.sourcePresetId = id;
            state.activeGameId = null;
        } else {
            state = normalizeState(cloneData(preset.state));
            state.gameName = preset.name || state.gameName;
            state.sourcePresetId = id;
            state.activeGameId = null;
            state.hasCustomEdits = false;
        }
        winnerShownForSession = false;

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
            title: 'Restore Original Set?',
            message: `Reset "${presetName}" back to its original questions?`,
            onConfirm: () => {
                delete presetEditsData[presetId];
                safeSetStorage(STORAGE_KEY_PRESET_EDITS, JSON.stringify(presetEditsData));
                if (setsLib) setsLib.markDirty({ immediateCloud: true });
                renderLandingPage();
                showToast('Original set restored!', 'blue');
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

        els.sys.title.textContent = title || "Notice";
        els.sys.msg.textContent = message || "";
        els.sys.input.value = defaultValue !== undefined ? defaultValue : "";
        els.sys.input.classList.add('hidden');

        const headerClasses = {
            alert: 'bg-blue text-on-blue',
            confirm: 'bg-orange text-on-orange',
            prompt: 'bg-pink text-on-pink'
        };
        els.sys.header.className = `p-4 border-b-4 border-line ${headerClasses[type] || 'bg-blue text-on-blue'}`;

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

        const frag = document.createDocumentFragment();
        if (type !== 'alert') {
            const btnCancel = document.createElement('button');
            btnCancel.type = 'button';
            btnCancel.className = "btn-neo px-4 py-2 rounded-xl font-bold border-2 border-line bg-surface-muted text-ink font-heading text-sm";
            btnCancel.textContent = "Cancel";
            btnCancel.onclick = () => els.modals.system.classList.add('hidden');
            frag.appendChild(btnCancel);
        }

        if (Array.isArray(extraActions)) {
            extraActions.forEach(action => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = `btn-neo px-4 py-2 rounded-xl font-bold border-2 border-line font-heading text-sm ${action.className || 'bg-blue text-on-blue'}`;
                b.textContent = action.label;
                b.onclick = () => {
                    els.modals.system.classList.add('hidden');
                    if (action.onClick) action.onClick();
                };
                frag.appendChild(b);
            });
        }

        const btnConfirm = document.createElement('button');
        btnConfirm.type = 'button';
        btnConfirm.className = "btn-neo px-5 py-2 rounded-xl font-bold border-2 border-line bg-green text-on-green font-heading text-sm";
        btnConfirm.textContent = options.confirmLabel || "Confirm";
        btnConfirm.onclick = triggerConfirm;
        frag.appendChild(btnConfirm);

        els.sys.actions.replaceChildren(frag);
        els.modals.system.classList.remove('hidden');
    }

    // --- Escape HTML helper ---
    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    // --- Render Board (Batched + Delegated) ---
    function renderBoard() {
        const cols = state.categories.length;
        const rows = state.questions.length;
        const gridCols = `repeat(${cols}, minmax(0, 1fr))`;

        els.cats.style.gridTemplateColumns = gridCols;
        els.grid.style.gridTemplateColumns = gridCols;
        els.grid.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;

        // Categories
        const catsFrag = document.createDocumentFragment();
        state.categories.forEach((cat, idx) => {
            const div = document.createElement('div');
            div.dataset.catIdx = String(idx);
            div.className = `${CAT_CLASSES[idx % CAT_CLASSES.length]} border-3 border-line rounded-xl min-h-[46px] sm:min-h-[54px] px-2 py-1.5 flex items-center justify-center shadow-hard-sm relative select-none transition-transform ${isEditMode ? 'cursor-pointer hover:scale-[1.01] active:scale-95' : ''}`;
            div.innerHTML = `<span class="font-heading font-bold uppercase text-center leading-[1.1] tracking-wide line-clamp-2" style="font-size: clamp(0.82rem, 1.5vw, 1.2rem);">${escapeHtml(cat)}</span>${isEditMode ? '<div class="absolute -top-1.5 -right-1.5 bg-card text-ink border-2 border-line rounded-full p-1 shadow-hard-xs"><i data-lucide="edit-2" class="w-3 h-3"></i></div>' : ''}`;
            catsFrag.appendChild(div);
        });
        els.cats.replaceChildren(catsFrag);

        // Grid Cells
        const pointMult = state.pointMultiplier || 100;
        const gridFrag = document.createDocumentFragment();
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const cell = state.questions[r][c];
                const visited = state.visited[r][c];
                const points = typeof cell.points === 'number' && !Number.isNaN(cell.points) ? cell.points : (r + 1) * pointMult;
                const hasText = Boolean(cell && cell.q && cell.q.trim() !== '' && cell.q.trim() !== 'Edit Me');
                const hasImg = Boolean(cell && cell.img && cell.img.trim());
                const isPlaceholder = !hasText && !hasImg;

                const btn = document.createElement('button');
                btn.type = 'button';
                btn.dataset.tileR = String(r);
                btn.dataset.tileC = String(c);

                let cls = "tile-card w-full h-full min-h-[46px] rounded-xl border-3 flex flex-col items-center justify-center font-heading font-bold btn-chunky transition-all relative overflow-hidden px-2.5 py-1.5 ";
                if (visited && !isEditMode) {
                    cls += "bg-surface-muted/60 text-ink-muted/50 cursor-not-allowed border-line-muted opacity-55";
                    btn.disabled = true;
                } else if (isEditMode && isPlaceholder) {
                    cls += "bg-card text-blue-ink border-dashed border-pink hover:z-10";
                } else {
                    cls += "bg-card text-blue-ink border-line hover:z-10";
                }
                btn.className = cls;

                if (isEditMode) {
                    const statusBadge = isPlaceholder
                        ? '<span class="text-[9px] font-body font-black uppercase px-1.5 py-0.5 rounded bg-pink/15 text-pink-ink border border-pink/40">Empty</span>'
                        : '<span class="text-[9px] font-body font-black uppercase px-1.5 py-0.5 rounded bg-green/20 text-green-ink border border-green/40">Ready ✓</span>';
                    const bonusIcon = cell.bonus
                        ? '<span class="text-[10px] bg-orange text-on-orange font-black px-1.5 py-0.5 rounded border border-line" title="Bonus Tile">★</span>'
                        : '';
                    const visitedBadge = visited
                        ? '<span class="text-[9px] bg-surface-muted text-ink-muted font-black px-1.5 py-0.5 rounded border border-line-muted">Played</span>'
                        : '';
                    const imgBadge = hasImg
                        ? '<span class="text-[9px] bg-blue/15 text-blue-ink font-black px-1 py-0.5 rounded border border-blue/30" title="Has image"><i data-lucide="image" class="w-2.5 h-2.5 inline"></i></span>'
                        : '';

                    btn.innerHTML = `
                        <div class="w-full flex items-center justify-between gap-1 z-10">
                            <span class="font-mono font-bold text-xs sm:text-sm text-blue-ink leading-none">$${points}</span>
                            <div class="flex items-center gap-1">${bonusIcon}${imgBadge}${visitedBadge}${statusBadge}</div>
                        </div>
                        <div class="w-full text-left z-10 flex-1 flex flex-col justify-center min-h-0 mt-0.5">
                            <p class="font-body font-bold text-xs text-ink truncate leading-tight">${escapeHtml(isPlaceholder ? 'Click to write question...' : (hasText ? cell.q : 'Image question'))}</p>
                            <p class="font-body font-semibold text-[10px] text-ink-muted truncate leading-tight">A: ${escapeHtml(cell.a || '...')}</p>
                        </div>
                    `;
                } else {
                    btn.innerHTML = `<span class="relative z-10 font-mono font-bold leading-none" style="font-size: clamp(1.25rem, min(3.4vw, 4.4vh), 2.8rem);">$${points}</span>${visited ? '' : '<div class="absolute -bottom-4 -right-4 w-12 h-12 bg-surface-muted rounded-full z-0"></div>'}`;
                }

                if (IS_PLAYER_WINDOW) btn.style.pointerEvents = 'none';
                gridFrag.appendChild(btn);
            }
        }
        els.grid.replaceChildren(gridFrag);
        updateHeaderTitleAndMeta();
        if (isEditMode) {
            safeCreateIcons(els.cats);
            safeCreateIcons(els.grid);
        }
        broadcastState();
    }

    // --- Render Scoreboard (Batched + Delegated) ---
    function renderScoreboard() {
        const teamCount = state.scores.length;
        const step = state.pointMultiplier || 100;
        const maxScore = teamCount > 0 ? Math.max(...state.scores) : 0;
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

        const frag = document.createDocumentFragment();
        state.scores.forEach((score, idx) => {
            const barClass = CAT_CLASSES[idx % CAT_CLASSES.length];
            const teamName = state.teams[idx] || `Team ${idx + 1}`;
            const isLeader = hasLeader && score === maxScore;

            const div = document.createElement('div');
            div.className = `bg-card border-3 border-line shadow-hard-sm rounded-xl px-2.5 py-1.5 flex flex-col items-center relative overflow-hidden transition-colors ${isLeader ? 'team-card-leader' : ''}`;

            div.innerHTML = IS_PLAYER_WINDOW
                ? `
                    <div class="absolute top-0 left-0 w-full h-1.5 ${barClass} border-b border-line"></div>
                    <div class="flex items-center justify-center gap-1 mt-1 max-w-full z-10">
                        ${isLeader ? '<span class="text-xs" title="Current Leader">👑</span>' : ''}
                        <span class="font-heading font-bold text-xs sm:text-sm text-ink truncate max-w-full">${escapeHtml(teamName)}</span>
                    </div>
                    <div class="flex items-center justify-center w-full mt-1 z-10">
                        <span class="text-lg sm:text-xl font-mono font-bold text-ink leading-none">${score}</span>
                    </div>
                `
                : `
                    <div class="absolute top-0 left-0 w-full h-1.5 ${barClass} border-b border-line"></div>
                    <div class="flex items-center justify-center gap-1 mt-1 max-w-full z-10">
                        ${isLeader ? '<span class="text-xs" title="Current Leader">👑</span>' : ''}
                        <button type="button" data-score-action="rename" data-team-idx="${idx}" class="font-heading font-bold text-xs sm:text-sm text-ink hover:text-blue-ink hover:underline decoration-2 underline-offset-2 truncate max-w-full" title="Click to rename team">${escapeHtml(teamName)}</button>
                    </div>
                    <div class="flex items-center justify-between w-full mt-1 z-10 px-0.5">
                        <button type="button" data-score-action="mod" data-team-idx="${idx}" data-delta="-${step}" class="btn-chunky w-7 h-7 shrink-0 rounded-md bg-pink text-on-pink border-2 border-line font-mono font-bold text-sm flex items-center justify-center leading-none" title="Subtract ${step}">-</button>
                        <button type="button" data-score-action="edit" data-team-idx="${idx}" class="text-lg sm:text-xl font-mono font-bold text-ink hover:scale-110 transition-transform cursor-pointer leading-none px-1.5" title="Click to edit score">${score}</button>
                        <button type="button" data-score-action="mod" data-team-idx="${idx}" data-delta="${step}" class="btn-chunky w-7 h-7 shrink-0 rounded-md bg-green text-on-green border-2 border-line font-mono font-bold text-sm flex items-center justify-center leading-none" title="Add ${step}">+</button>
                    </div>
                `;
            frag.appendChild(div);
        });
        els.scores.replaceChildren(frag);
        broadcastState();
    }

    // --- Actions ---
    function handleTileClick(r, c) {
        if (isEditMode) {
            openEditModalForTile(r, c);
            return;
        }
        const cell = state.questions[r][c];
        const pointMult = state.pointMultiplier || 100;
        const points = typeof cell.points === 'number' && !Number.isNaN(cell.points) ? cell.points : (r + 1) * pointMult;
        state.visited[r][c] = true;
        currentPlayTile = { r, c, points };
        save({ immediate: false });
        renderBoard();
        openPlayModal(cell, state.categories[c], points);
    }

    function openEditModalForTile(r, c) {
        currentEdit = { r, c };
        const cell = state.questions[r][c];
        const pointMult = state.pointMultiplier || 100;
        const points = typeof cell.points === 'number' && !Number.isNaN(cell.points) ? cell.points : (r + 1) * pointMult;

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
        safeCreateIcons(els.modals.edit);
        setTimeout(() => {
            if (!els.modals.edit.classList.contains('hidden') && !els.modals.edit.contains(document.activeElement)) {
                els.inputs.q.focus();
            }
        }, 50);
    }

    function commitCurrentEditFields() {
        const { r, c } = currentEdit;
        const pointMult = state.pointMultiplier || 100;
        const defaultPts = (r + 1) * pointMult;
        const rawQ = els.inputs.q.value.trim();
        const rawA = els.inputs.a.value.trim();
        const rawPts = els.inputs.points ? parseInt(els.inputs.points.value, 10) : defaultPts;

        state.questions[r][c] = {
            q: rawQ || (currentEditImg ? "" : "Edit Me"),
            a: rawA || "Answer",
            img: currentEditImg || "",
            points: !Number.isNaN(rawPts) && rawPts >= 0 ? rawPts : defaultPts,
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
                els.inputs.imgError.textContent = 'Enter a valid http(s):// image link.';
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
        save({ immediate: true, markEdited: true, toastMsg: 'Tile saved!' });
        renderBoard();
        closeEditModal();
    }

    function navigateEditTile(direction) {
        if (!validatePendingImageUrl()) return;
        commitCurrentEditFields();
        save({ immediate: true, markEdited: true, toastMsg: 'Tile saved!' });
        renderBoard();

        const rows = state.questions.length;
        const cols = state.categories.length;
        const total = rows * cols;
        const currentFlat = currentEdit.r * cols + currentEdit.c;
        const nextFlat = (currentFlat + direction + total) % total;
        openEditModalForTile(Math.floor(nextFlat / cols), nextFlat % cols);
    }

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
        if (els.inputs.imgError) els.inputs.imgError.classList.add('hidden');
        if (els.inputs.imgUrl && syncUrlInput) {
            els.inputs.imgUrl.value = clean.startsWith('data:') ? '' : clean;
            els.inputs.imgUrl.placeholder = clean.startsWith('data:')
                ? 'Uploaded image attached (paste a link to replace)'
                : 'Or paste an image link (https://...)...';
        }
        if (els.inputs.imgClearBtn) els.inputs.imgClearBtn.classList.toggle('hidden', !clean);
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
            safeCreateIcons(btn);
        }
        try {
            const url = await window.KlassKitMediaInput.uploadFile(file, {
                toolId: 'quiz_block',
                setId: state.activeGameId || (setsLib?.getActiveId && setsLib.getActiveId()) || null
            });
            setEditImage(url);
            showToast(successToast, 'green');
        } catch (err) {
            console.error('Image upload failed:', err);
            showToast(err.message || 'Could not upload image.', 'pink');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origHTML;
                safeCreateIcons(btn);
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
                    els.inputs.imgError.textContent = 'Enter a valid http(s):// image link.';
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
            message: `Enter a name for Team ${idx + 1}:`,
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
            title: 'Set Score',
            message: `Enter score for ${state.teams[idx]}:`,
            defaultValue: state.scores[idx],
            onConfirm: (val) => {
                if (val !== null && val !== '' && !Number.isNaN(Number(val))) {
                    state.scores[idx] = parseInt(val, 10);
                    save({ immediate: true });
                    renderScoreboard();
                }
            }
        });
    }

    function modScore(idx, val) {
        state.scores[idx] += val;
        if (val > 0) SFX.scoreUp();
        else if (val < 0) SFX.scoreDown();
        save({ immediate: false });
        renderScoreboard();
        renderPlayAwardBar();
    }

    // --- Play Mode & Drift-Free Timer ---
    function openPlayModal(data, cat, points) {
        els.play.q.classList.remove('hidden');
        els.play.a.classList.add('hidden');
        els.play.a.classList.remove('flex');

        const qText = (data.q || '').trim();
        const hasImg = Boolean(data.img && data.img.trim());
        const isBonus = Boolean(data.bonus);

        els.play.cat.textContent = cat;
        els.play.points.textContent = `$${points}`;
        els.play.text.textContent = data.q || '';
        els.play.text.classList.toggle('hidden', !qText && hasImg);
        els.play.answer.textContent = data.a;
        setPlayImage(data.img || '');

        if (els.play.bonusBadge) els.play.bonusBadge.classList.toggle('hidden', !isBonus);
        if (els.modals.playCard) els.modals.playCard.classList.toggle('modal-bonus-glow', isBonus);

        playModalState = {
            open: true,
            answerRevealed: false,
            timerRunning: false,
            timerPaused: false,
            cat,
            points,
            q: data.q,
            a: data.a,
            img: data.img || '',
            bonus: isBonus
        };

        stopTimer();
        renderPlayAwardBar();
        els.modals.play.classList.remove('hidden');
        safeCreateIcons(els.modals.play);

        if (isBonus) {
            SFX.bonus();
            fireConfetti({ particleCount: 45, spread: 55, origin: { y: 0.4 } });
        } else {
            SFX.open();
        }
        broadcastState({ immediate: true });
    }

    function renderPlayAwardBar() {
        if (!els.play.awardTeams) return;
        const pts = currentPlayTile.points || 100;
        if (els.play.awardPointsLabel) els.play.awardPointsLabel.textContent = `$${pts}`;

        const frag = document.createDocumentFragment();
        state.teams.forEach((teamName, idx) => {
            const score = state.scores[idx] || 0;
            const card = document.createElement('div');
            card.className = "bg-surface-muted border-2 border-line rounded-xl p-2 flex flex-col items-center gap-1";
            card.innerHTML = `
                <div class="flex items-center justify-between w-full px-1 gap-1">
                    <span class="font-heading font-bold text-xs text-ink truncate">${escapeHtml(teamName)}</span>
                    <span class="font-mono font-bold text-xs text-blue-ink shrink-0">${score}</span>
                </div>
                <div class="flex gap-1.5 w-full">
                    <button type="button" data-award-idx="${idx}" data-award-delta="-${pts}" class="btn-chunky flex-1 py-1 bg-pink text-on-pink rounded-lg border-2 border-line font-mono font-bold text-xs">-${pts}</button>
                    <button type="button" data-award-idx="${idx}" data-award-delta="${pts}" class="btn-chunky flex-1 py-1 bg-green text-on-green rounded-lg border-2 border-line font-mono font-bold text-xs">+${pts}</button>
                </div>
            `;
            frag.appendChild(card);
        });
        els.play.awardTeams.replaceChildren(frag);
    }

    function runTimerLoop() {
        if (timerInterval) clearInterval(timerInterval);
        const duration = Number(state.timerDuration) > 0 ? Number(state.timerDuration) : 15;
        timerInterval = setInterval(() => {
            if (!timerEndAt || timerPaused) return;
            const rem = Math.max(0, Math.ceil((timerEndAt - Date.now()) / 1000));
            const pct = Math.max(0, Math.min(100, ((timerEndAt - Date.now()) / (duration * 1000)) * 100));
            timerRemaining = rem;

            if (els.play.timerBar) {
                els.play.timerBar.style.transition = 'width 0.2s linear';
                els.play.timerBar.style.width = `${pct}%`;
                els.play.timerBar.classList.toggle('timer-bar-urgent', rem <= 5);
            }

            if (rem !== lastTickSecond) {
                lastTickSecond = rem;
                if (rem > 0) {
                    if (els.play.timerReadout) {
                        els.play.timerReadout.textContent = `${rem}s`;
                        els.play.timerReadout.classList.toggle('timer-urgent', rem <= 5);
                    }
                    if (rem <= 5) SFX.tick();
                    broadcastTimerTick();
                } else {
                    clearInterval(timerInterval);
                    timerInterval = null;
                    timerEndAt = null;
                    playModalState.timerRunning = false;
                    playModalState.timerPaused = false;
                    if (els.play.timerReadout) {
                        els.play.timerReadout.textContent = "TIME'S UP!";
                        els.play.timerReadout.classList.add('timer-urgent');
                    }
                    if (els.play.timerPauseBtn) els.play.timerPauseBtn.classList.add('hidden');
                    SFX.timeout();
                    broadcastTimerTick();
                }
            }
        }, 150);
    }

    function startTimer() {
        const duration = Number(state.timerDuration) > 0 ? Number(state.timerDuration) : 15;
        stopTimer();

        timerRemaining = duration;
        lastTickSecond = duration;
        timerPaused = false;
        timerEndAt = Date.now() + duration * 1000;
        playModalState.timerRunning = true;
        playModalState.timerPaused = false;

        if (els.play.timerReadout) {
            els.play.timerReadout.textContent = `${duration}s`;
            els.play.timerReadout.classList.remove('timer-urgent');
        }
        if (els.play.timerBtnLabel) els.play.timerBtnLabel.textContent = "Restart";
        if (els.play.timerPauseBtn) {
            els.play.timerPauseBtn.classList.remove('hidden');
            if (els.play.timerPauseLabel) els.play.timerPauseLabel.textContent = "Pause";
        }
        if (els.play.timerBar) {
            els.play.timerBar.style.transition = 'none';
            els.play.timerBar.style.width = '100%';
            els.play.timerBar.classList.remove('timer-bar-urgent');
        }

        broadcastState({ immediate: true });
        runTimerLoop();
    }

    function togglePauseTimer() {
        if (!playModalState.timerRunning) return;
        if (!timerPaused) {
            timerPaused = true;
            playModalState.timerPaused = true;
            timerRemaining = Math.max(0, Math.ceil((timerEndAt - Date.now()) / 1000));
            if (timerInterval) {
                clearInterval(timerInterval);
                timerInterval = null;
            }
            if (els.play.timerReadout) els.play.timerReadout.textContent = `${timerRemaining}s ❚❚`;
            if (els.play.timerPauseLabel) els.play.timerPauseLabel.textContent = "Resume";
            broadcastTimerTick();
        } else {
            timerPaused = false;
            playModalState.timerPaused = false;
            timerEndAt = Date.now() + timerRemaining * 1000;
            lastTickSecond = -1;
            if (els.play.timerPauseLabel) els.play.timerPauseLabel.textContent = "Pause";
            broadcastTimerTick();
            runTimerLoop();
        }
    }

    function stopTimer() {
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
        timerEndAt = null;
        timerPaused = false;
        lastTickSecond = -1;
        playModalState.timerRunning = false;
        playModalState.timerPaused = false;
        const duration = Number(state.timerDuration) > 0 ? Number(state.timerDuration) : 15;
        timerRemaining = duration;
        if (els.play.timerBar) {
            els.play.timerBar.style.transition = 'none';
            els.play.timerBar.style.width = '100%';
            els.play.timerBar.classList.remove('timer-bar-urgent');
        }
        if (els.play.timerReadout) {
            els.play.timerReadout.textContent = `${duration}s`;
            els.play.timerReadout.classList.remove('timer-urgent');
        }
        if (els.play.timerBtnLabel) els.play.timerBtnLabel.textContent = "Start Timer";
        if (els.play.timerPauseBtn) els.play.timerPauseBtn.classList.add('hidden');
    }

    function revealAnswer() {
        stopTimer();
        playModalState.answerRevealed = true;
        els.play.q.classList.add('hidden');
        els.play.a.classList.remove('hidden');
        els.play.a.classList.add('flex');
        renderPlayAwardBar();
        safeCreateIcons(els.play.a);
        SFX.reveal();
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

        // Celebrate when every tile has been played
        if (!isEditMode && !IS_PLAYER_WINDOW && !winnerShownForSession) {
            const stats = getBoardStats(state);
            if (stats.total > 0 && stats.played >= stats.total) {
                winnerShownForSession = true;
                showWinnerModal();
            }
        }
    }

    // --- Winner / Board Complete Modal ---
    function showWinnerModal() {
        if (!els.modals.winner || !els.winner.standings) return;
        const ranked = state.teams
            .map((name, idx) => ({ name: name || `Team ${idx + 1}`, score: state.scores[idx] || 0, idx }))
            .sort((a, b) => b.score - a.score);

        const topScore = ranked.length > 0 ? ranked[0].score : 0;
        const winners = ranked.filter(r => r.score === topScore);

        if (els.winner.heading) {
            els.winner.heading.textContent = winners.length > 1
                ? "It's a Tie!"
                : `${winners[0]?.name || 'Team'} Wins!`;
        }
        if (els.winner.subtitle) {
            els.winner.subtitle.textContent = `All ${getBoardStats(state).total} tiles played • Final Standings`;
        }

        const medals = ['🥇', '🥈', '🥉'];
        const frag = document.createDocumentFragment();
        ranked.forEach((entry, rank) => {
            const row = document.createElement('div');
            const isTop = entry.score === topScore;
            row.className = `flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border-2 border-line ${isTop ? 'bg-orange/15' : 'bg-surface-muted'}`;
            row.innerHTML = `
                <div class="flex items-center gap-2.5 min-w-0">
                    <span class="text-lg shrink-0">${medals[rank] || `#${rank + 1}`}</span>
                    <span class="font-heading font-bold text-base text-ink truncate">${escapeHtml(entry.name)}</span>
                </div>
                <span class="font-mono font-bold text-lg text-ink shrink-0">${entry.score}</span>
            `;
            frag.appendChild(row);
        });
        els.winner.standings.replaceChildren(frag);
        els.modals.winner.classList.remove('hidden');
        safeCreateIcons(els.modals.winner);
        SFX.win();
        fireConfetti({ particleCount: 110, spread: 80, origin: { y: 0.55 } });
    }

    function closeWinnerModal() {
        if (els.modals.winner) els.modals.winner.classList.add('hidden');
    }

    function replayBoardResetAll() {
        closeWinnerModal();
        winnerShownForSession = false;
        state.visited = createVisitedGrid(state.questions.length, state.categories.length);
        state.scores = state.scores.map(() => 0);
        save({ immediate: true, toastMsg: 'Board & scores reset!' });
        renderBoard();
        renderScoreboard();
    }

    // --- Design Mode Toggle ---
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
            if (track) track.classList.add('bg-green');
            if (dot) dot.style.transform = 'translateX(14px)';
            if (els.status) {
                els.status.textContent = "DESIGN MODE";
                els.status.className = "text-[10px] font-extrabold text-pink-ink uppercase tracking-widest";
            }
            if (btn) btn.classList.add('bg-pink/15');
            if (els.designToolbar) els.designToolbar.classList.remove('hidden');
        } else {
            document.body.classList.remove('edit-active');
            if (track) track.classList.remove('bg-green');
            if (dot) dot.style.transform = 'translateX(0)';
            if (els.status) {
                els.status.textContent = "Ready to Play";
                els.status.className = "text-[10px] font-extrabold text-green-ink uppercase tracking-widest";
            }
            if (btn) btn.classList.remove('bg-pink/15');
            if (els.designToolbar) els.designToolbar.classList.add('hidden');
        }
    }

    function resetBoardState() {
        showSystemModal({
            type: 'confirm',
            title: 'Reset Board or Scores',
            message: "Choose whether to mark all tiles unplayed, or reset both tiles and team scores:",
            confirmLabel: "Reset Tiles Only",
            extraActions: [
                {
                    label: "Reset Tiles + Scores",
                    className: "bg-pink text-on-pink",
                    onClick: replayBoardResetAll
                }
            ],
            onConfirm: () => {
                winnerShownForSession = false;
                state.visited = createVisitedGrid(state.questions.length, state.categories.length);
                save({ immediate: true, toastMsg: 'All tiles marked unplayed!' });
                renderBoard();
            }
        });
    }

    function toggleTheme() {
        const isDark = document.documentElement.classList.toggle('dark');
        const val = isDark ? 'dark' : 'light';
        safeSetStorage('theme_quiz-block', val);
        safeSetStorage(STORAGE_KEY_THEME, val);
        broadcastState({ immediate: true });
    }

    // --- Guided Bulk Import (Plain Text -> Quiz Board) ---
    let bulkImportModal = null;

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

    const QUIZ_BLOCK_IMPORT_TEMPLATE = [
        '// ============================================================',
        '//  KLASSKIT QUIZ BLOCK TEMPLATE',
        '//  Lines starting with // or single # are ignored comments.',
        '//  Optional header: ## Board Title  |  @points 100  @timer 15  @teams 4',
        '//  Categories: == Category Name (2–6 columns, 3–6 rows recommended)',
        '//  Tiles: - Question (optional *bonus or @500)  |  = Answer',
        '// ============================================================',
        '',
        QUIZ_BLOCK_IMPORT_SAMPLE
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
            if (/(?:^|\s)(?:\*bonus|\[bonus\]|★)(?=$|\s)/i.test(clean)) {
                tile.bonus = true;
                clean = clean.replace(/(?:^|\s)(?:\*bonus|\[bonus\]|★)(?=$|\s)/ig, ' ');
            }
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
            if (currentTile.q || currentTile.a) currentCol.items.push(currentTile);
            currentTile = null;
            inAnswer = false;
        };

        lines.forEach((rawLine) => {
            const line = rawLine.trim();
            if (!line) {
                flushTile();
                return;
            }
            if (line.startsWith('//') || (line.startsWith('#') && !line.startsWith('##'))) return;

            const titleMatch = line.match(/^##+\s*(.+)$/);
            if (titleMatch) {
                flushTile();
                gameName = titleMatch[1].trim();
                return;
            }

            if (/^@(?:points|timer|teams)\b/i.test(line)) {
                const ptsM = line.match(/@points\s+(\d+)\b/i);
                const tmrM = line.match(/@timer\s+(\d+)\b/i);
                const tmM = line.match(/@teams\s+(\d+)\b/i);
                if (ptsM && parseInt(ptsM[1], 10) >= 10) pointMultiplier = parseInt(ptsM[1], 10);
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

            const catHeaderEq = line.match(/^==+\s*(.+)$/);
            const catHeaderBracket = (!/^\[bonus\]$/i.test(line)) ? line.match(/^\[([^\]]+)\]$/) : null;
            const catMatch = catHeaderEq || catHeaderBracket;
            if (catMatch) {
                flushTile();
                currentCol = { name: catMatch[1].trim(), items: [] };
                columns.push(currentCol);
                return;
            }

            const ansMatch = line.match(/^(?:=\s*|a(?:nswer)?\s*:\s*)(.*)$/i);
            if (ansMatch) {
                ensureColumn();
                if (!currentTile) currentTile = { q: 'Edit Me', a: '', points: null, bonus: false };
                const cleanedA = stripInlineMeta(ansMatch[1], currentTile);
                currentTile.a = currentTile.a ? `${currentTile.a}\n${cleanedA}` : cleanedA;
                inAnswer = true;
                return;
            }

            const qMatch = line.match(/^(?:-\s+|q(?:uestion)?\s*:\s*|\d+[.)]\s+)(.+)$/i);
            if (qMatch) {
                flushTile();
                ensureColumn();
                currentTile = { q: '', a: '', points: null, bonus: false };
                currentTile.q = stripInlineMeta(qMatch[1], currentTile);
                inAnswer = false;
                return;
            }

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
        if (activeCols.length === 0) return { items: [], warnings, badges: [], board: null };

        const totalParsedTiles = [];
        let missingAnswers = 0;
        let bonusCount = 0;

        activeCols.forEach((col, colIdx) => {
            if (col.items.length === 0) warnings.push(`Category "${col.name || 'Category ' + (colIdx + 1)}" has no questions yet.`);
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
            warnings.push('Only 1 category found — added a 2nd category so the board has at least 2 columns.');
        }

        const numCols = activeCols.length;
        const numRows = Math.max(1, ...activeCols.map(c => c.items.length));

        if (numCols > 6) warnings.push(`${numCols} categories found — Quiz Block layouts fit best with 2–6 columns.`);
        if (numRows > 6) warnings.push(`${numRows} rows detected — Quiz Block boards work best with 3–6 rows.`);
        if (activeCols.some(c => c.items.length < numRows)) {
            warnings.push(`Uneven category lengths — shorter columns padded with blank tiles to fill ${numCols}×${numRows}.`);
        }
        if (missingAnswers > 0) warnings.push(`${missingAnswers} question(s) are missing an "= Answer" line.`);

        const questions = Array.from({ length: numRows }, (_, r) =>
            Array.from({ length: numCols }, (__, c) => {
                const rawItem = activeCols[c].items[r];
                const defaultPts = (r + 1) * pointMultiplier;
                if (!rawItem) return { q: 'Edit Me', a: 'Answer', img: '', points: defaultPts, bonus: false };
                return {
                    q: rawItem.q,
                    a: rawItem.a,
                    img: '',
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
            title: 'PASTE QUIZ BOARD',
            subtitle: 'Paste plain text or AI-generated categories & Q/A pairs to build a full board instantly.',
            accentColor: 'pink',
            unitLabel: 'tile',
            unitLabelPlural: 'tiles',
            guideItems: [
                { label: 'Board Title', syntax: '## My Quiz Title', color: 'blue', desc: 'Optional board title & @points 100 @timer 20 @teams 4.' },
                { label: 'Category Column', syntax: '== Category Name', color: 'pink', desc: 'Starts a new board column (2–6 recommended).' },
                { label: 'Question & Answer', syntax: '- Question\n= Answer', color: 'green', desc: 'One pair per tile. Q:/A: or numbered lines also work.' },
                { label: 'Points & Bonus', syntax: '@400 or *bonus', color: 'orange', desc: 'Optional custom points or ★ surprise bonus tile.' }
            ],
            tips: [
                '<strong>AI Prompt Tip:</strong> Ask any AI to output a 4×4 quiz using <code class="px-1 rounded bg-surface-muted font-mono">== Category</code>, <code class="px-1 rounded bg-surface-muted font-mono">- Question</code>, and <code class="px-1 rounded bg-surface-muted font-mono">= Answer</code>.',
                'Row points default to <code class="px-1 rounded bg-surface-muted font-mono">$100, $200, $300...</code> unless overridden with <code class="px-1 rounded bg-surface-muted font-mono">@500</code>.'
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
            onCopyTemplate: () => showToast('Template copied!', 'orange'),
            onImport: (result, opts) => {
                if (!result || !result.board) return false;
                const b = result.board;
                const targetTeamsCount = b.teamsCount || (state.teams && state.teams.length) || 4;
                const nextTeams = Array.from({ length: targetTeamsCount }, (_, i) => `Team ${i + 1}`);

                state = normalizeState({
                    gameName: b.gameName,
                    activeGameId: null,
                    sourcePresetId: null,
                    hasCustomEdits: true,
                    updatedAt: Date.now(),
                    timerDuration: b.timerDuration,
                    pointMultiplier: b.pointMultiplier,
                    categories: b.categories,
                    teams: nextTeams,
                    questions: b.questions,
                    visited: createVisitedGrid(b.numRows, b.numCols),
                    scores: nextTeams.map(() => 0)
                });
                winnerShownForSession = false;

                if (setsLib) {
                    setsLib.detachActiveSet();
                    setsLib.setActive(null, b.gameName, true);
                }

                isEditMode = Boolean(opts.openInDesign);
                save({
                    immediate: true,
                    markEdited: true,
                    toastMsg: `Imported ${b.numCols}×${b.numRows} board (${result.items.length} tiles)!`
                });
                if (opts.saveToLibrary && setsLib && typeof setsLib.saveSetWithTitle === 'function') {
                    setsLib.saveSetWithTitle(b.gameName);
                }
                hideLandingPage();
                return true;
            }
        });
        return bulkImportModal;
    }

    function openBulkImport() {
        const modal = ensureBulkImportModal();
        if (!modal) {
            showToast('Paste Board is not ready yet.', 'pink');
            return;
        }
        modal.open();
    }

    // --- Keyboard Shortcuts ---
    function setupKeyboardShortcuts() {
        window.addEventListener('keydown', (e) => {
            if (document.querySelector('.kk-import-overlay.open, .kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open')) return;

            const tag = document.activeElement?.tagName;
            const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable;

            if (e.key === 'Escape') {
                if (!els.modals.system.classList.contains('hidden')) {
                    e.preventDefault();
                    els.modals.system.classList.add('hidden');
                    return;
                }
                if (els.modals.winner && !els.modals.winner.classList.contains('hidden')) {
                    e.preventDefault();
                    closeWinnerModal();
                    return;
                }
                if (!els.modals.edit.classList.contains('hidden')) {
                    e.preventDefault();
                    closeEditModal();
                    return;
                }
                if (!els.modals.play.classList.contains('hidden')) {
                    e.preventDefault();
                    closePlayModal();
                    return;
                }
                if (!els.modals.setup.classList.contains('hidden')) {
                    e.preventDefault();
                    closeSetupModal();
                    return;
                }
            }

            if (!els.modals.edit.classList.contains('hidden')) {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    saveEdit();
                }
                return;
            }

            if (!els.modals.play.classList.contains('hidden')) {
                if (e.key === ' ' && tag !== 'BUTTON' && !isTyping) {
                    e.preventDefault();
                    if (!els.play.q.classList.contains('hidden')) {
                        if (playModalState.timerRunning) togglePauseTimer();
                        else startTimer();
                    }
                } else if ((e.key === 'r' || e.key === 'R' || e.key === 'Enter') && tag !== 'BUTTON' && !isTyping) {
                    if (!els.play.q.classList.contains('hidden')) {
                        e.preventDefault();
                        revealAnswer();
                    }
                }
                return;
            }

            if (!isTyping && !e.ctrlKey && !e.metaKey && !e.altKey) {
                if (e.key === 'm' || e.key === 'M') {
                    toggleSound();
                } else if (e.key === 'f' || e.key === 'F') {
                    toggleFullscreen();
                }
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
        togglePauseTimer,
        resetBoardState,
        toggleTheme,
        toggleSound,
        toggleFullscreen,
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
        closeWinnerModal,
        replayBoardResetAll,
        openStudentView
    };
})();

QuizBlock.init();
