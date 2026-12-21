/* ============================================
   MAGIC CUPS (find-the-ball) - Shell & Challenge Cards
   Refactored, Table-Grounded, Student View Synced
   ============================================ */

(function () {
    'use strict';

    const ASSET_VER = 'v=8';
    const SOUND_KEY = 'sound_find-the-ball';
    const STATS_KEY = 'kk_find_the_ball_stats';
    const THEME_KEY = 'theme_find-the-ball';
    const BROADCAST_CHANNEL = 'find-the-ball-sync';
    const IS_PLAYER_WINDOW = new URLSearchParams(window.location ? window.location.search : '').has('player');
    const REDUCED_MOTION = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    const CUP_BASE_WIDTH = 184;
    const CUP_GAP = 32;

    const bc = typeof window.BroadcastChannel === 'function'
        ? new window.BroadcastChannel(BROADCAST_CHANNEL)
        : null;

    const CUP_STYLES = [
        'Star Cup', 'Traffic Cone', 'Party Hat', 'Magic Hat', 'Flower Pot',
        'Gift Box', 'Metal Barrel', 'Waffle Cone', 'Gold Chalice', 'Teacup'
    ];

    const BG_THEMES = [
        'Classroom', 'Cozy Kids', 'Sunny Beach', 'City Park', 'Mars Base', 'Royal Castle'
    ];

    const SHUFFLE_PRESETS = {
        chill:   { label: 'Chill',   speed: 0.7, swaps: 6 },
        classic: { label: 'Classic', speed: 1.1, swaps: 10 },
        turbo:   { label: 'Turbo',   speed: 1.8, swaps: 14 },
        chaos:   { label: 'Chaos',   speed: 2.4, swaps: 18 }
    };

    const PROMPT_PRESETS = {
        speaking: [
            'What did you do last weekend?',
            'Name 3 animals that live in the ocean.',
            'Describe your favorite meal using 2 adjectives.',
            'Ask your classmate a question using "Have you ever...?"',
            'Tell us one thing you want to learn this year.'
        ].join('\n'),
        actions: [
            'Do 5 jumping jacks while counting aloud!',
            'Pretend to swim like a penguin for 5 seconds.',
            'Point to something blue and say a sentence about it.',
            'Give a high-five to the person on your left!',
            'Strike a superhero pose and introduce yourself!'
        ].join('\n'),
        vocab: [
            'Spell the word ELEPHANT aloud.',
            'Name 3 things inside your school backpack.',
            'Give the opposite of: FAST, HAPPY, BIG.',
            'Name 4 fruits in 5 seconds!',
            'Use the word "because" in a complete sentence.'
        ].join('\n'),
        grammar: [
            'Fix: "She go to school yesterday."',
            'Change to future tense: "I eat lunch at noon."',
            'Make a question: "They are playing soccer."',
            'Use a comparative adjective (bigger / faster / better).',
            'Complete: "If it rains tomorrow, I will..."'
        ].join('\n')
    };

    const BALL_COLORS = [
        { name: 'Orange', value: '#FF8C42', light: '#FFB74D', dark: '#E65100' },
        { name: 'Red',    value: '#FF5252', light: '#FF8A80', dark: '#C62828' },
        { name: 'Yellow', value: '#FFD740', light: '#FFF59D', dark: '#FBC02D' },
        { name: 'Green',  value: '#69F0AE', light: '#B9F6CA', dark: '#2E7D32' },
        { name: 'Blue',   value: '#448AFF', light: '#82B1FF', dark: '#1565C0' },
        { name: 'Purple', value: '#E040FB', light: '#EA80FC', dark: '#8E24AA' },
        { name: 'Pink',   value: '#FF6B95', light: '#FFAB91', dark: '#C2185B' }
    ];

    const TEAM_COLORS = ['bg-pink text-on-pink', 'bg-blue text-on-blue', 'bg-orange text-on-orange', 'bg-green text-on-green'];

    const STATUS_META = {
        ready:     { badge: 'bg-surface-muted text-ink', dot: 'bg-blue', text: 'READY' },
        watch:     { badge: 'bg-orange text-on-orange',  dot: 'bg-card animate-pulse', text: 'WATCH THE BALL!' },
        shuffling: { badge: 'bg-blue text-on-blue',      dot: 'bg-card animate-ping',  text: 'SHUFFLING...' },
        guessing:  { badge: 'bg-orange text-on-orange',  dot: 'bg-card animate-pulse', text: 'GUESS NOW!' },
        win:       { badge: 'bg-green text-on-green',    dot: 'bg-card', text: 'ALL FOUND!' },
        progress:  { badge: 'bg-green text-on-green',    dot: 'bg-card', text: '' },
        empty:     { badge: 'bg-pink text-on-pink',      dot: 'bg-card', text: 'EMPTY!' },
        revealed:  { badge: 'bg-blue text-on-blue',      dot: 'bg-card', text: 'REVEALED' }
    };

    const dom = {};
    let cupNodes = []; // [{ id, el, img, ball, label }]
    let currentOrder = []; // cup IDs ordered left-to-right
    let currentScale = 1;
    let currentBgRendered = 0;
    let setsLib = null;
    let bulkImportModal = null;
    let isHydrating = false;
    let saveTimeout = null;
    let broadcastThrottle = null;
    let lastBroadcastTime = 0;
    let resizeRaf = 0;
    let resizeObserver = null;
    let roundToken = 0;
    let feedbackTimer = null;
    let emptyRevertTimer = null;
    let assetsPreloaded = false;

    const loadStats = () => {
        try {
            const raw = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
            return { bestStreak: Math.max(0, parseInt(raw.bestStreak, 10) || 0) };
        } catch (_) {
            return { bestStreak: 0 };
        }
    };

    const saveStats = (bestStreak) => {
        try {
            localStorage.setItem(STATS_KEY, JSON.stringify({ bestStreak }));
        } catch (_) {}
    };

    const initialStats = loadStats();

    const gameState = {
        cupCount: 3,
        ballCount: 1,
        shuffleSpeed: 1.1,
        swapsCount: 10,
        shufflePreset: 'classic',
        isShuffling: false,
        isPlaying: false,
        isRevealed: false,
        ballPositions: [],
        ballPositionSet: new Set(),
        cupPositions: [],
        selectedCupIndex: 1,
        selectedBgIndex: 1,
        ballColorIndex: 0,
        foundBallsCount: 0,
        hadWrongPickThisRound: false,
        wins: 0,
        streak: 0,
        bestStreak: initialStats.bestStreak,
        teamCount: 1,
        teams: [{ name: 'Solo', score: 0 }],
        activeTeam: 0,
        promptMode: false,
        promptTrigger: 'ball', // 'ball' | 'every'
        promptsText: PROMPT_PRESETS.speaking,
        promptDeckIndex: 0,
        activePrompt: ''
    };

    Object.defineProperty(window, '__FTB_TEST_STATE__', {
        configurable: true,
        get() {
            return {
                isPlaying: gameState.isPlaying,
                isShuffling: gameState.isShuffling,
                isRevealed: gameState.isRevealed,
                cupCount: gameState.cupCount,
                ballCount: gameState.ballCount,
                ballPositions: gameState.ballPositions.slice(),
                foundBallsCount: gameState.foundBallsCount,
                promptMode: gameState.promptMode,
                activePrompt: gameState.activePrompt,
                shuffleSpeed: gameState.shuffleSpeed,
                swapsCount: gameState.swapsCount,
                wins: gameState.wins,
                streak: gameState.streak,
                bestStreak: gameState.bestStreak,
                teamCount: gameState.teamCount
            };
        }
    });

    function cacheDom() {
        const ids = [
            'main-console', 'controls', 'game-area', 'game-stage', 'start-btn', 'peek-btn',
            'status-badge', 'status-dot', 'status-text', 'summary-chip-text',
            'cup-count-display', 'ball-count-display', 'btn-cup-minus', 'btn-cup-plus',
            'btn-ball-minus', 'btn-ball-plus', 'speed-slider', 'speed-display', 'swaps-badge',
            'team-mode-select', 'team-scoreboard', 'wins-display', 'streak-display', 'best-streak-display',
            'cup-design-selector', 'cup-style-name', 'bg-selector', 'bg-theme-name',
            'ball-color-selector', 'ball-color-name', 'prompts-input', 'prompt-mode-toggle',
            'prompt-trigger-select', 'prompt-count-label', 'stage-prompt-pill', 'prompt-pill-label',
            'prompt-banner', 'prompt-banner-text', 'sound-btn', 'sound-icon-slot',
            'fullscreen-icon-slot', 'theme-icon-slot', 'tab-stage', 'tab-prompts',
            'btn-open-player', 'student-prompt-banner', 'student-prompt-text', 'student-round-display',
            'player-toolbar'
        ];
        ids.forEach((id) => { dom[id] = document.getElementById(id); });
    }

    function cupSrc(index) {
        return `./cups/cup-${index}.webp?${ASSET_VER}`;
    }

    function bgSrc(index) {
        return `./bg/bg-${index}.webp?${ASSET_VER}`;
    }

    function ballGradient(index) {
        const c = BALL_COLORS[index] || BALL_COLORS[0];
        return `radial-gradient(circle at 30% 30%, ${c.light}, ${c.value}, ${c.dark})`;
    }

    function refreshIcons(root) {
        if (!window.lucide || typeof window.lucide.createIcons !== 'function') return;
        if (root) window.lucide.createIcons({ root });
        else window.lucide.createIcons();
    }

    function escapeHTML(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    function preloadAllAssets() {
        if (assetsPreloaded) return;
        assetsPreloaded = true;
        const schedule = typeof window.requestIdleCallback === 'function'
            ? (fn) => window.requestIdleCallback(fn, { timeout: 1500 })
            : (fn) => setTimeout(fn, 600);
        schedule(() => {
            for (let i = 1; i <= 10; i++) {
                const img = new Image();
                img.src = cupSrc(i);
            }
            for (let i = 1; i <= 6; i++) {
                const img = new Image();
                img.src = bgSrc(i);
            }
        });
    }

    // --- ZERO-LEAK WEB AUDIO ENGINE ---
    const AudioFX = {
        ctx: null,
        muted: localStorage.getItem(SOUND_KEY) === 'muted',
        ensureCtx() {
            if (!this.ctx) {
                const Ctx = window.AudioContext || window.webkitAudioContext;
                if (Ctx) this.ctx = new Ctx();
            }
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
            return this.ctx;
        },
        tone(freq, type, duration, vol = 0.08, delay = 0) {
            if (this.muted) return;
            const ctx = this.ensureCtx();
            if (!ctx) return;
            const startAt = ctx.currentTime + delay;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, startAt);
            gain.gain.setValueAtTime(0.001, startAt);
            gain.gain.linearRampToValueAtTime(vol, startAt + 0.014);
            gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.onended = () => {
                osc.disconnect();
                gain.disconnect();
            };
            osc.start(startAt);
            osc.stop(startAt + duration + 0.02);
        },
        playLift() { this.tone(440, 'sine', 0.085, 0.06); },
        playWhoosh() { this.tone(235, 'triangle', 0.055, 0.036); },
        playReveal() {
            this.tone(392, 'sine', 0.08, 0.055, 0);
            this.tone(523.25, 'sine', 0.1, 0.055, 0.06);
        },
        playFound() {
            this.tone(523.25, 'triangle', 0.11, 0.09, 0);
            this.tone(659.25, 'triangle', 0.13, 0.09, 0.075);
            this.tone(783.99, 'triangle', 0.18, 0.09, 0.15);
        },
        playEmpty() {
            this.tone(190, 'sawtooth', 0.11, 0.055, 0);
            this.tone(150, 'sawtooth', 0.13, 0.05, 0.08);
        },
        playWin() {
            this.tone(523.25, 'triangle', 0.13, 0.095, 0);
            this.tone(659.25, 'triangle', 0.13, 0.095, 0.085);
            this.tone(783.99, 'triangle', 0.15, 0.095, 0.17);
            this.tone(1046.5, 'triangle', 0.28, 0.11, 0.255);
        }
    };

    // --- THEME, SOUND & FULLSCREEN ---
    function syncThemeIcon() {
        const isDark = document.documentElement.classList.contains('dark');
        if (!dom['theme-icon-slot']) return;
        dom['theme-icon-slot'].innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="w-4 h-4 ${isDark ? 'text-orange' : ''}"></i>`;
        refreshIcons(dom['theme-icon-slot']);
    }

    function toggleTheme() {
        const nextDark = !document.documentElement.classList.contains('dark');
        if (window.KlassKitTheme && typeof window.KlassKitTheme.applyMode === 'function') {
            window.KlassKitTheme.applyMode(nextDark);
        } else {
            document.documentElement.classList.toggle('dark', nextDark);
        }
        try { localStorage.setItem(THEME_KEY, nextDark ? 'dark' : 'light'); } catch (_) {}
        syncThemeIcon();
    }

    function syncSoundIcon() {
        if (dom['sound-btn']) dom['sound-btn'].setAttribute('aria-pressed', String(!AudioFX.muted));
        if (!dom['sound-icon-slot']) return;
        dom['sound-icon-slot'].innerHTML = `<i data-lucide="${AudioFX.muted ? 'volume-x' : 'volume-2'}" class="w-4 h-4 ${AudioFX.muted ? 'text-ink-muted' : 'text-green-ink'}"></i>`;
        refreshIcons(dom['sound-icon-slot']);
    }

    function toggleSound() {
        AudioFX.muted = !AudioFX.muted;
        try { localStorage.setItem(SOUND_KEY, AudioFX.muted ? 'muted' : 'unmuted'); } catch (_) {}
        syncSoundIcon();
        if (!AudioFX.muted) AudioFX.playLift();
    }

    function syncFullscreenIcon() {
        const isFs = Boolean(document.fullscreenElement || document.body.classList.contains('is-stage-fullscreen'));
        if (!dom['fullscreen-icon-slot']) return;
        dom['fullscreen-icon-slot'].innerHTML = `<i data-lucide="${isFs ? 'minimize-2' : 'maximize-2'}" class="w-4 h-4"></i>`;
        refreshIcons(dom['fullscreen-icon-slot']);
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

    // --- BROADCAST CHANNEL (STUDENT VIEW SYNC) ---
    function broadcastState(options = {}) {
        if (!bc || IS_PLAYER_WINDOW) return;
        const now = performance.now();
        const minInterval = options.immediate ? 0 : 16;
        if (broadcastThrottle) clearTimeout(broadcastThrottle);
        const run = () => {
            lastBroadcastTime = performance.now();
            performBroadcast();
        };
        const elapsed = now - lastBroadcastTime;
        if (elapsed >= minInterval) run();
        else broadcastThrottle = setTimeout(run, minInterval - elapsed);
    }

    function performBroadcast() {
        const cups = cupNodes.map((node) => ({
            id: node.id,
            slot: currentOrder.indexOf(node.id),
            transition: node.el.style.transition,
            zIndex: node.el.style.zIndex,
            lifted: node.el.classList.contains('lifted'),
            found: node.el.classList.contains('is-found'),
            arcHigh: node.el.classList.contains('swap-arc-high'),
            arcLow: node.el.classList.contains('swap-arc-low'),
            ballVisible: node.ball.classList.contains('visible')
        }));

        bc.postMessage({
            type: 'state-update',
            gameState: {
                cupCount: gameState.cupCount,
                ballCount: gameState.ballCount,
                isShuffling: gameState.isShuffling,
                isPlaying: gameState.isPlaying,
                ballPositions: gameState.ballPositions,
                selectedCupIndex: gameState.selectedCupIndex,
                selectedBgIndex: gameState.selectedBgIndex,
                ballColorIndex: gameState.ballColorIndex,
                foundBallsCount: gameState.foundBallsCount,
                promptMode: gameState.promptMode,
                activePrompt: gameState.activePrompt
            },
            currentOrder,
            cups,
            statusState: dom['status-text']?.textContent || 'READY'
        });
    }

    function broadcastFullState() {
        broadcastState({ immediate: true });
    }

    function setupStudentReceiver() {
        if (!bc || !IS_PLAYER_WINDOW) return;
        bc.onmessage = ({ data }) => {
            if (!data || data.type !== 'state-update') return;

            if (window._playerRetryInterval) {
                clearInterval(window._playerRetryInterval);
                window._playerRetryInterval = null;
            }
            window._playerLoadingEl?.remove();
            window._playerLoadingEl = null;

            const gs = data.gameState;
            const needsRebuild = gs.cupCount !== gameState.cupCount
                || gs.selectedCupIndex !== gameState.selectedCupIndex
                || gs.selectedBgIndex !== gameState.selectedBgIndex
                || gs.ballColorIndex !== gameState.ballColorIndex
                || cupNodes.length !== gs.cupCount;

            gameState.cupCount = gs.cupCount;
            gameState.ballCount = gs.ballCount;
            gameState.isShuffling = gs.isShuffling;
            gameState.isPlaying = gs.isPlaying;
            gameState.ballPositions = gs.ballPositions;
            gameState.ballPositionSet = new Set(gs.ballPositions);
            gameState.selectedCupIndex = gs.selectedCupIndex;
            gameState.selectedBgIndex = gs.selectedBgIndex;
            gameState.ballColorIndex = gs.ballColorIndex;
            gameState.foundBallsCount = gs.foundBallsCount;
            gameState.activePrompt = gs.activePrompt || '';

            if (Array.isArray(data.currentOrder) && data.currentOrder.length === gs.cupCount) {
                currentOrder = data.currentOrder.slice();
            }

            applyBg();
            if (needsRebuild) renderCups();

            const showLabels = gs.isPlaying && !gs.isShuffling;
            if (showLabels) updateLabelsByPosition();

            data.cups.forEach((c) => {
                const node = cupNodes[c.id];
                if (!node) return;
                const slot = c.slot >= 0 ? c.slot : c.id;
                const xPos = gameState.cupPositions[slot] ?? 0;
                node.el.style.transition = c.transition;
                node.el.style.transform = `translate(${xPos}px, 0) scale(${currentScale})`;
                node.el.style.zIndex = c.zIndex || '10';
                node.el.classList.toggle('lifted', Boolean(c.lifted));
                node.el.classList.toggle('is-found', Boolean(c.found));
                node.el.classList.toggle('swap-arc-high', Boolean(c.arcHigh));
                node.el.classList.toggle('swap-arc-low', Boolean(c.arcLow));
                node.ball.classList.toggle('visible', Boolean(c.ballVisible));
                node.label.classList.toggle('opacity-0', !showLabels);
                node.label.classList.toggle('opacity-100', showLabels);
            });

            if (dom['student-round-display']) dom['student-round-display'].textContent = data.statusState;
            if (dom['student-prompt-banner'] && dom['student-prompt-text']) {
                if (gs.activePrompt) {
                    dom['student-prompt-text'].textContent = gs.activePrompt;
                    dom['student-prompt-banner'].classList.remove('is-hidden');
                } else {
                    dom['student-prompt-banner'].classList.add('is-hidden');
                }
            }
        };
    }

    // --- WORKSPACE, SETS & PERSISTENCE ---
    function getPromptList() {
        return String(gameState.promptsText || '')
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean);
    }

    function updatePromptCountLabel() {
        if (!dom['prompt-count-label']) return;
        const count = getPromptList().length;
        dom['prompt-count-label'].textContent = `${count} ${count === 1 ? 'card' : 'cards'}`;
    }

    function findMatchingPresetKey(speed, swaps) {
        for (const [key, preset] of Object.entries(SHUFFLE_PRESETS)) {
            if (Math.abs(preset.speed - speed) < 0.05 && preset.swaps === swaps) return key;
        }
        return 'custom';
    }

    function syncPresetButtons() {
        document.querySelectorAll('[data-shuffle-preset]').forEach((b) => {
            b.classList.toggle('is-active', b.dataset.shufflePreset === gameState.shufflePreset);
        });
    }

    function updateSummaryChip() {
        if (!dom['summary-chip-text']) return;
        const speedLabel = SHUFFLE_PRESETS[gameState.shufflePreset]?.label || `${gameState.shuffleSpeed.toFixed(1)}x`;
        const cupWord = gameState.cupCount === 1 ? 'Cup' : 'Cups';
        const ballWord = gameState.ballCount === 1 ? 'Ball' : 'Balls';
        dom['summary-chip-text'].textContent = `${gameState.cupCount} ${cupWord} • ${gameState.ballCount} ${ballWord} • ${speedLabel}`;
    }

    function normalizeWorkspace(ws) {
        const cupCount = Math.min(8, Math.max(2, parseInt(ws?.cupCount, 10) || 3));
        const ballCount = Math.min(cupCount - 1, Math.max(1, parseInt(ws?.ballCount, 10) || 1));
        const shuffleSpeed = Math.min(2.5, Math.max(0.5, Number(ws?.shuffleSpeed) || 1.1));
        const swapsCount = Math.min(24, Math.max(4, parseInt(ws?.swapsCount, 10) || 10));
        return {
            cupCount,
            ballCount,
            shuffleSpeed,
            swapsCount,
            selectedCupIndex: Math.min(10, Math.max(1, parseInt(ws?.selectedCupIndex, 10) || 1)),
            selectedBgIndex: Math.min(6, Math.max(1, parseInt(ws?.selectedBgIndex, 10) || 1)),
            ballColorIndex: Math.min(BALL_COLORS.length - 1, Math.max(0, parseInt(ws?.ballColorIndex, 10) || 0)),
            promptMode: Boolean(ws?.promptMode),
            promptTrigger: ws?.promptTrigger === 'every' ? 'every' : 'ball',
            promptsText: typeof ws?.promptsText === 'string' && ws.promptsText.trim()
                ? ws.promptsText
                : PROMPT_PRESETS.speaking,
            teamCount: Math.min(4, Math.max(1, parseInt(ws?.teamCount, 10) || 1))
        };
    }

    function getWorkspace() {
        return normalizeWorkspace({
            cupCount: gameState.cupCount,
            ballCount: gameState.ballCount,
            shuffleSpeed: gameState.shuffleSpeed,
            swapsCount: gameState.swapsCount,
            selectedCupIndex: gameState.selectedCupIndex,
            selectedBgIndex: gameState.selectedBgIndex,
            ballColorIndex: gameState.ballColorIndex,
            promptMode: dom['prompt-mode-toggle'] ? dom['prompt-mode-toggle'].checked : gameState.promptMode,
            promptTrigger: dom['prompt-trigger-select'] ? dom['prompt-trigger-select'].value : gameState.promptTrigger,
            promptsText: dom['prompts-input'] ? dom['prompts-input'].value : gameState.promptsText,
            teamCount: dom['team-mode-select'] ? dom['team-mode-select'].value : gameState.teamCount
        });
    }

    function applyWorkspace(raw) {
        const wasHydrating = isHydrating;
        isHydrating = true;
        try {
            const ws = normalizeWorkspace(raw);
            gameState.cupCount = ws.cupCount;
            gameState.ballCount = ws.ballCount;
            gameState.shuffleSpeed = ws.shuffleSpeed;
            gameState.swapsCount = ws.swapsCount;
            gameState.shufflePreset = findMatchingPresetKey(ws.shuffleSpeed, ws.swapsCount);
            gameState.selectedCupIndex = ws.selectedCupIndex;
            gameState.selectedBgIndex = ws.selectedBgIndex;
            gameState.ballColorIndex = ws.ballColorIndex;
            gameState.promptMode = ws.promptMode;
            gameState.promptTrigger = ws.promptTrigger;
            gameState.promptsText = ws.promptsText;
            gameState.teamCount = ws.teamCount;

            if (dom['prompts-input']) dom['prompts-input'].value = ws.promptsText;
            if (dom['prompt-mode-toggle']) dom['prompt-mode-toggle'].checked = ws.promptMode;
            if (dom['prompt-trigger-select']) dom['prompt-trigger-select'].value = ws.promptTrigger;
            if (dom['speed-slider']) dom['speed-slider'].value = String(Math.round(ws.shuffleSpeed * 10));
            if (dom['team-mode-select']) dom['team-mode-select'].value = String(ws.teamCount);

            resetTeamsState();
            updateStepperUI();
            updateSpeedSetting(true);
            syncPresetButtons();
            syncPromptPillUI();
            updatePromptCountLabel();
            highlightSelectedDesign(gameState.selectedCupIndex);
            highlightSelectedBg(gameState.selectedBgIndex);
            highlightSelectedBallColor(gameState.ballColorIndex);
            applyBg();
            updateSummaryChip();
            if (!gameState.isPlaying) renderCups();
        } finally {
            isHydrating = wasHydrating;
        }
    }

    function triggerSave() {
        if (isHydrating) return;
        if (setsLib) {
            setsLib.markDirty();
            setsLib.flush();
        }
        if (saveTimeout) clearTimeout(saveTimeout);
        saveTimeout = setTimeout(() => {
            if (setsLib) {
                setsLib.syncNow();
            } else if (typeof window.saveProgress === 'function') {
                window.saveProgress('magic_cups', getWorkspace()).catch(() => {});
            }
        }, 900);
    }

    // --- DRAWER & TABS ---
    function switchDrawerTab(tab) {
        document.querySelectorAll('[data-drawer-tab]').forEach((btn) => {
            const active = btn.dataset.drawerTab === tab;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-selected', String(active));
        });
        dom['tab-stage']?.classList.toggle('is-hidden', tab !== 'stage');
        dom['tab-prompts']?.classList.toggle('is-hidden', tab !== 'prompts');
    }

    function toggleControlPanel(forceHide = null) {
        const controls = dom['controls'];
        if (!controls) return;
        const shouldHide = forceHide === true
            ? true
            : (forceHide === false ? false : !controls.classList.contains('is-collapsed'));
        controls.classList.toggle('is-collapsed', shouldHide);
        if (!shouldHide) preloadAllAssets();
        scheduleLayout();
    }

    // --- STAGE SETUP CONTROLS ---
    function changeCups(delta) {
        if (gameState.isPlaying) return;
        const next = gameState.cupCount + delta;
        if (next >= 2 && next <= 8) {
            gameState.cupCount = next;
            if (gameState.ballCount >= gameState.cupCount) gameState.ballCount = gameState.cupCount - 1;
            updateStepperUI();
            updateSummaryChip();
            renderCups();
            triggerSave();
        }
    }

    function changeBalls(delta) {
        if (gameState.isPlaying) return;
        const next = gameState.ballCount + delta;
        if (next >= 1 && next < gameState.cupCount) {
            gameState.ballCount = next;
            updateStepperUI();
            updateSummaryChip();
            triggerSave();
        }
    }

    function updateStepperUI() {
        if (dom['cup-count-display']) dom['cup-count-display'].textContent = String(gameState.cupCount);
        if (dom['ball-count-display']) dom['ball-count-display'].textContent = String(gameState.ballCount);
        if (dom['btn-cup-minus']) dom['btn-cup-minus'].disabled = gameState.cupCount <= 2;
        if (dom['btn-cup-plus']) dom['btn-cup-plus'].disabled = gameState.cupCount >= 8;
        if (dom['btn-ball-minus']) dom['btn-ball-minus'].disabled = gameState.ballCount <= 1;
        if (dom['btn-ball-plus']) dom['btn-ball-plus'].disabled = gameState.ballCount >= gameState.cupCount - 1;
    }

    function updateSpeedSetting(skipSave = false) {
        const slider = dom['speed-slider'];
        if (!slider) return;
        const speedFactor = (parseInt(slider.value, 10) || 11) / 10;
        gameState.shuffleSpeed = speedFactor;
        if (!skipSave) {
            gameState.shufflePreset = findMatchingPresetKey(speedFactor, gameState.swapsCount);
            syncPresetButtons();
        }
        if (dom['speed-display']) dom['speed-display'].textContent = `${speedFactor.toFixed(1)}x`;
        if (dom['swaps-badge']) dom['swaps-badge'].textContent = `${gameState.swapsCount} moves`;
        updateSummaryChip();
        if (!skipSave) triggerSave();
    }

    function applyShufflePreset(key) {
        const preset = SHUFFLE_PRESETS[key];
        if (!preset || gameState.isPlaying) return;
        gameState.shufflePreset = key;
        gameState.shuffleSpeed = preset.speed;
        gameState.swapsCount = preset.swaps;
        if (dom['speed-slider']) dom['speed-slider'].value = String(Math.round(preset.speed * 10));
        syncPresetButtons();
        updateSpeedSetting(true);
        triggerSave();
    }

    // --- TEAMS & STATS HUD ---
    function resetTeamsState() {
        gameState.teams = Array.from({ length: gameState.teamCount }, (_, i) => ({
            name: gameState.teamCount === 1 ? 'Solo' : `Team ${i + 1}`,
            score: 0
        }));
        gameState.activeTeam = 0;
        renderTeamScoreboard();
    }

    function resetScores() {
        gameState.wins = 0;
        gameState.streak = 0;
        gameState.teams.forEach((t) => { t.score = 0; });
        gameState.activeTeam = 0;
        updateWinsHud();
        renderTeamScoreboard();
    }

    function setTeamCount(val) {
        if (gameState.isShuffling) return;
        gameState.teamCount = Math.min(4, Math.max(1, parseInt(val, 10) || 1));
        resetTeamsState();
        triggerSave();
    }

    function renderTeamScoreboard() {
        const board = dom['team-scoreboard'];
        if (!board) return;
        const show = gameState.teamCount > 1;
        board.classList.toggle('is-hidden', !show);
        if (!show) return;

        const frag = document.createDocumentFragment();
        gameState.teams.forEach((team, idx) => {
            const chip = document.createElement('div');
            chip.role = 'button';
            chip.tabIndex = 0;
            chip.dataset.teamIdx = String(idx);
            chip.className = `ftb-team-chip ${idx === gameState.activeTeam ? 'is-active-turn' : ''}`;
            chip.innerHTML = `
                <span>${escapeHTML(team.name)}</span>
                <span class="sticker ${TEAM_COLORS[idx % TEAM_COLORS.length]} px-2 py-0.5 rounded-lg text-xs">${team.score}</span>
                <button type="button" class="team-adj-btn" data-team-adj="-1" data-team-idx="${idx}" aria-label="Subtract point from ${escapeHTML(team.name)}" title="-1 point">−</button>
                <button type="button" class="team-adj-btn" data-team-adj="1" data-team-idx="${idx}" aria-label="Add point to ${escapeHTML(team.name)}" title="+1 point">+</button>
            `;
            frag.appendChild(chip);
        });
        board.replaceChildren(frag);
    }

    function updateWinsHud() {
        if (dom['wins-display']) dom['wins-display'].textContent = String(gameState.wins);
        if (dom['streak-display']) dom['streak-display'].textContent = String(gameState.streak);
        if (dom['best-streak-display']) dom['best-streak-display'].textContent = String(gameState.bestStreak);
    }

    // --- DESIGN & BACKGROUND PICKERS ---
    function renderDesignSelector() {
        const selector = dom['cup-design-selector'];
        if (!selector) return;
        const frag = document.createDocumentFragment();
        for (let i = 1; i <= 10; i++) {
            const label = CUP_STYLES[i - 1] || `Cup ${i}`;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = `cup-select-${i}`;
            btn.dataset.cupDesign = String(i);
            btn.className = 'picker-card-btn';
            btn.title = label;
            btn.setAttribute('aria-label', label);
            btn.innerHTML = `
                <div class="w-full aspect-[4/5] bg-canvas rounded-lg flex items-center justify-center">
                    <img src="${cupSrc(i)}" class="w-[86%] h-[86%] object-contain" alt="${label}" draggable="false" loading="lazy" />
                </div>
            `;
            frag.appendChild(btn);
        }
        selector.replaceChildren(frag);
        highlightSelectedDesign(gameState.selectedCupIndex);
    }

    function highlightSelectedDesign(index) {
        if (dom['cup-style-name']) dom['cup-style-name'].textContent = CUP_STYLES[index - 1] || `Cup ${index}`;
        if (!dom['cup-design-selector']) return;
        Array.from(dom['cup-design-selector'].children).forEach((btn) => {
            btn.classList.toggle('is-selected', btn.dataset.cupDesign === String(index));
        });
    }

    function selectCupDesign(index) {
        if (gameState.isPlaying) return;
        gameState.selectedCupIndex = index;
        highlightSelectedDesign(index);
        const src = cupSrc(index);
        if (cupNodes.length === gameState.cupCount) {
            cupNodes.forEach((n) => { n.img.src = src; });
        } else {
            renderCups();
        }
        triggerSave();
    }

    function renderBgSelector() {
        const selector = dom['bg-selector'];
        if (!selector) return;
        const frag = document.createDocumentFragment();
        for (let i = 1; i <= 6; i++) {
            const label = BG_THEMES[i - 1] || `Scene ${i}`;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = `bg-select-${i}`;
            btn.dataset.bgIndex = String(i);
            btn.className = 'picker-card-btn';
            btn.title = label;
            btn.setAttribute('aria-label', label);
            btn.innerHTML = `
                <div class="w-full aspect-[16/10] bg-canvas rounded-lg overflow-hidden">
                    <img src="${bgSrc(i)}" class="w-full h-full object-cover object-bottom" alt="${label}" draggable="false" loading="lazy" />
                </div>
            `;
            frag.appendChild(btn);
        }
        selector.replaceChildren(frag);
        highlightSelectedBg(gameState.selectedBgIndex);
        applyBg();
    }

    function highlightSelectedBg(index) {
        if (dom['bg-theme-name']) dom['bg-theme-name'].textContent = BG_THEMES[index - 1] || `Scene ${index}`;
        if (!dom['bg-selector']) return;
        Array.from(dom['bg-selector'].children).forEach((btn) => {
            btn.classList.toggle('is-selected', btn.dataset.bgIndex === String(index));
        });
    }

    function selectBg(index) {
        if (gameState.isPlaying) return;
        gameState.selectedBgIndex = index;
        highlightSelectedBg(index);
        applyBg();
        triggerSave();
    }

    function cycleCupDesign() {
        if (gameState.isPlaying) return;
        selectCupDesign(gameState.selectedCupIndex >= 10 ? 1 : gameState.selectedCupIndex + 1);
    }

    function cycleBackground() {
        if (gameState.isPlaying) return;
        selectBg(gameState.selectedBgIndex >= 6 ? 1 : gameState.selectedBgIndex + 1);
    }

    function renderBallColorPicker() {
        const selector = dom['ball-color-selector'];
        if (!selector) return;
        const frag = document.createDocumentFragment();
        BALL_COLORS.forEach((color, i) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = `ball-color-select-${i}`;
            btn.dataset.ballIndex = String(i);
            btn.className = 'ball-swatch';
            btn.title = color.name;
            btn.setAttribute('aria-label', `${color.name} ball`);
            btn.innerHTML = `<div class="ball-swatch-inner" style="background: ${ballGradient(i)};"></div>`;
            frag.appendChild(btn);
        });
        selector.replaceChildren(frag);
        highlightSelectedBallColor(gameState.ballColorIndex);
    }

    function highlightSelectedBallColor(index) {
        if (dom['ball-color-name']) dom['ball-color-name'].textContent = BALL_COLORS[index]?.name || 'Orange';
        if (!dom['ball-color-selector']) return;
        Array.from(dom['ball-color-selector'].children).forEach((btn, i) => {
            btn.classList.toggle('active', i === index);
        });
    }

    function selectBallColor(index) {
        if (gameState.isPlaying) return;
        gameState.ballColorIndex = index;
        highlightSelectedBallColor(index);
        const grad = ballGradient(index);
        if (cupNodes.length === gameState.cupCount) {
            cupNodes.forEach((n) => { n.ball.style.background = grad; });
        } else {
            renderCups();
        }
        triggerSave();
    }

    function applyBg() {
        if (!dom['game-area'] || currentBgRendered === gameState.selectedBgIndex) return;
        currentBgRendered = gameState.selectedBgIndex;
        dom['game-area'].style.backgroundImage = `url('${bgSrc(gameState.selectedBgIndex)}')`;
    }

    // --- CUP RENDERING & NON-DESTRUCTIVE RESPONSIVE LAYOUT ---
    function computeLayoutMetrics() {
        const stage = dom['game-stage'];
        const stageWidth = stage?.clientWidth || 960;
        const stageHeight = stage?.clientHeight || 640;

        const totalRequiredWidth = (gameState.cupCount * CUP_BASE_WIDTH) + ((gameState.cupCount - 1) * CUP_GAP);
        const widthScale = (stageWidth - 40) / totalRequiredWidth;
        // Ensure lifted cups + label always fit below top HUD & above bottom dock
        const heightScale = (stageHeight * 0.56) / 248;
        const scale = Math.max(0.42, Math.min(1.18, widthScale, heightScale));

        const actualTotalWidth = totalRequiredWidth * scale;
        const startX = (stageWidth - actualTotalWidth) / 2;
        const positions = [];
        for (let slot = 0; slot < gameState.cupCount; slot++) {
            positions.push(startX + (slot * (CUP_BASE_WIDTH + CUP_GAP) * scale));
        }

        // Plant cups comfortably on the wooden table surface across viewports
        const bottomPx = Math.round(Math.max(82, Math.min(stageHeight * 0.2, 162)));
        // Scale lift distance so ball is clearly revealed without going under top bar
        const liftPx = -Math.round(Math.min(156, Math.max(96, stageHeight * 0.24 / Math.max(scale, 0.5))));

        return { scale, positions, bottomPx, liftPx };
    }

    function layoutCups() {
        const stage = dom['game-stage'];
        if (!stage || cupNodes.length === 0) return;
        const { scale, positions, bottomPx, liftPx } = computeLayoutMetrics();
        currentScale = scale;
        gameState.cupPositions = positions;

        stage.style.setProperty('--cup-bottom', `${bottomPx}px`);
        stage.style.setProperty('--cup-lift-y', `${liftPx}px`);

        cupNodes.forEach((node) => {
            const slot = currentOrder.indexOf(node.id);
            const xPos = positions[slot >= 0 ? slot : node.id] ?? 0;
            node.el.style.transform = `translate(${xPos}px, 0) scale(${scale})`;
        });
    }

    function scheduleLayout() {
        if (resizeRaf) cancelAnimationFrame(resizeRaf);
        resizeRaf = requestAnimationFrame(() => {
            resizeRaf = 0;
            layoutCups();
        });
    }

    function updateLabelsByPosition() {
        currentOrder.forEach((cupId, slotIdx) => {
            const node = cupNodes[cupId];
            if (node) node.label.textContent = `Cup ${slotIdx + 1}`;
        });
    }

    function renderCups() {
        const stage = dom['game-stage'];
        if (!stage) return;

        cupNodes = [];
        currentOrder = [];
        const frag = document.createDocumentFragment();
        const src = cupSrc(gameState.selectedCupIndex);
        const grad = ballGradient(gameState.ballColorIndex);
        const styleName = CUP_STYLES[gameState.selectedCupIndex - 1] || 'Cup';

        for (let i = 0; i < gameState.cupCount; i++) {
            const el = document.createElement('div');
            el.className = 'cup-container';
            el.id = `cup-${i}`;
            el.dataset.cupId = String(i);
            el.style.width = `${CUP_BASE_WIDTH}px`;
            el.style.zIndex = '10';

            const label = document.createElement('div');
            label.className = 'cup-label opacity-0';
            label.dataset.originalId = String(i);
            label.textContent = `Cup ${i + 1}`;

            const img = document.createElement('img');
            img.src = src;
            img.className = 'cup-img';
            img.alt = `${styleName} ${i + 1}`;
            img.draggable = false;

            const ball = document.createElement('div');
            ball.className = 'ball';
            ball.id = `ball-${i}`;
            ball.style.background = grad;

            el.append(label, img, ball);
            frag.appendChild(el);
            cupNodes.push({ id: i, el, img, ball, label });
            currentOrder.push(i);
        }

        stage.replaceChildren(frag);
        layoutCups();
    }

    // --- CHALLENGE CARD LOGIC ---
    function syncPromptPillUI() {
        if (dom['prompt-pill-label']) dom['prompt-pill-label'].textContent = `Cards: ${gameState.promptMode ? 'ON' : 'OFF'}`;
        if (dom['stage-prompt-pill']) {
            dom['stage-prompt-pill'].classList.toggle('bg-orange', gameState.promptMode);
            dom['stage-prompt-pill'].classList.toggle('text-on-orange', gameState.promptMode);
            dom['stage-prompt-pill'].classList.toggle('bg-card', !gameState.promptMode);
            dom['stage-prompt-pill'].classList.toggle('text-ink', !gameState.promptMode);
        }
    }

    function togglePromptQuick() {
        gameState.promptMode = !gameState.promptMode;
        if (dom['prompt-mode-toggle']) dom['prompt-mode-toggle'].checked = gameState.promptMode;
        syncPromptPillUI();
        triggerSave();
    }

    function applyPromptPreset(key) {
        const text = PROMPT_PRESETS[key];
        if (!text) return;
        gameState.promptsText = text;
        gameState.promptMode = true;
        gameState.promptDeckIndex = 0;
        if (dom['prompts-input']) dom['prompts-input'].value = text;
        if (dom['prompt-mode-toggle']) dom['prompt-mode-toggle'].checked = true;
        syncPromptPillUI();
        updatePromptCountLabel();
        triggerSave();
    }

    function showNextPrompt() {
        const list = getPromptList();
        if (!gameState.promptMode || list.length === 0) return;
        const promptText = list[gameState.promptDeckIndex % list.length];
        gameState.promptDeckIndex = (gameState.promptDeckIndex + 1) % list.length;
        gameState.activePrompt = promptText;

        if (dom['prompt-banner-text']) dom['prompt-banner-text'].textContent = promptText;
        if (dom['prompt-banner']) {
            dom['prompt-banner'].classList.remove('is-hidden');
            refreshIcons(dom['prompt-banner']);
        }
    }

    function dismissPromptBanner() {
        gameState.activePrompt = '';
        dom['prompt-banner']?.classList.add('is-hidden');
        broadcastState({ immediate: true });
    }

    function speakActivePrompt() {
        if (!gameState.activePrompt) return;
        if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') return;
        try {
            window.speechSynthesis.cancel();
            const utter = new window.SpeechSynthesisUtterance(gameState.activePrompt);
            utter.lang = 'en-US';
            utter.rate = 0.96;
            window.speechSynthesis.speak(utter);
        } catch (_) {}
    }

    function setupBulkImport() {
        if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.create !== 'function') return;
        bulkImportModal = window.KlassKitBulkImport.create({
            id: 'ftb-bulk-import',
            title: 'Paste Questions',
            subtitle: 'Add speaking or grammar cards revealed under cups',
            accentColor: 'orange',
            unitLabel: 'card',
            unitLabelPlural: 'cards',
            guideItems: [
                { label: 'One Per Line', syntax: 'Name 3 wild animals.\nSay a past tense sentence.', color: 'orange', desc: 'Each line becomes a Challenge Card shown when lifting cups.' }
            ],
            options: [
                { id: 'replaceExisting', label: 'Replace current question list', defaultChecked: true }
            ],
            placeholder: 'Name 3 wild animals.\nSay a past tense sentence.\nSpell the word ELEPHANT.',
            template: PROMPT_PRESETS.speaking,
            sample: PROMPT_PRESETS.speaking,
            parse(rawText) {
                const items = String(rawText || '').split('\n').map((s) => s.trim()).filter(Boolean);
                const warnings = [];
                if (rawText.trim() && items.length === 0) warnings.push('Please add at least 1 question line.');
                const badges = items.length ? [{ label: 'Cards Ready', meta: `${items.length}`, tone: 'orange' }] : [];
                return { items, warnings, badges };
            },
            onImport(result, opts) {
                if (!result || !result.items || !result.items.length) return;
                const joined = result.items.join('\n');
                const nextText = (opts && opts.replaceExisting) || !gameState.promptsText.trim()
                    ? joined
                    : `${gameState.promptsText.trim()}\n${joined}`;
                gameState.promptsText = nextText;
                gameState.promptMode = true;
                gameState.promptDeckIndex = 0;
                if (dom['prompts-input']) dom['prompts-input'].value = nextText;
                if (dom['prompt-mode-toggle']) dom['prompt-mode-toggle'].checked = true;
                syncPromptPillUI();
                updatePromptCountLabel();
                triggerSave();
            }
        });
    }

    function openBulkImport() {
        if (bulkImportModal) bulkImportModal.open();
    }

    // --- STATUS & START BUTTON ---
    function updateStatus(state, customMsg = '') {
        const badge = dom['status-badge'];
        const dot = dom['status-dot'];
        const text = dom['status-text'];
        if (!badge || !dot || !text) return;

        const meta = STATUS_META[state] || STATUS_META.ready;
        badge.className = `px-3 py-1 rounded-full border-2 border-line text-[11px] sm:text-xs font-heading font-bold uppercase tracking-wider flex items-center gap-2 shrink-0 transition-colors ${meta.badge}`;
        dot.className = `w-2.5 h-2.5 rounded-full shrink-0 ${meta.dot}`;

        if (state === 'guessing' && gameState.teamCount > 1) {
            text.textContent = `${gameState.teams[gameState.activeTeam].name.toUpperCase()} • PICK A CUP`;
        } else {
            text.textContent = customMsg || meta.text;
        }
    }

    function setStartBtnMode(mode) {
        const btn = dom['start-btn'];
        if (!btn) return;
        const base = 'btn-chunky px-5 sm:px-7 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-sm sm:text-base tracking-wider flex items-center justify-center gap-2 min-w-[156px] sm:min-w-[180px]';
        if (mode === 'start') {
            btn.className = `${base} bg-green text-on-green`;
            btn.innerHTML = '<i data-lucide="play" class="w-4 h-4 sm:w-5 sm:h-5"></i><span>Start Game</span>';
            btn.disabled = false;
        } else if (mode === 'shuffling') {
            btn.className = `${base} bg-surface-muted text-ink-muted`;
            btn.innerHTML = '<i data-lucide="loader-2" class="w-4 h-4 sm:w-5 sm:h-5 animate-spin"></i><span>Shuffling...</span>';
            btn.disabled = true;
        } else if (mode === 'reset') {
            btn.className = `${base} bg-pink text-on-pink`;
            btn.innerHTML = '<i data-lucide="rotate-ccw" class="w-4 h-4 sm:w-5 sm:h-5"></i><span>Reset Round</span>';
            btn.disabled = false;
        } else if (mode === 'next') {
            btn.className = `${base} bg-green text-on-green`;
            btn.innerHTML = '<i data-lucide="play" class="w-4 h-4 sm:w-5 sm:h-5"></i><span>Next Round</span>';
            btn.disabled = false;
        }
        refreshIcons(btn);
    }

    function handleStartBtnClick() {
        if (gameState.isShuffling) return;
        if (!gameState.isPlaying) startGame();
        else resetGame();
    }

    // --- GAME LOOP ---
    async function startGame() {
        if (gameState.isShuffling || gameState.isPlaying) return;
        const token = ++roundToken;

        AudioFX.ensureCtx();
        dismissPromptBanner();
        gameState.isPlaying = true;
        gameState.isShuffling = true;
        gameState.isRevealed = false;
        gameState.foundBallsCount = 0;
        gameState.hadWrongPickThisRound = false;
        toggleControls(false);
        setStartBtnMode('shuffling');
        dom['peek-btn']?.classList.add('is-hidden');
        updateStatus('watch');
        if (window.innerWidth < 768) toggleControlPanel(true);

        // Place hidden balls randomly
        const available = Array.from({ length: gameState.cupCount }, (_, i) => i);
        gameState.ballPositions = [];
        for (let i = 0; i < gameState.ballCount; i++) {
            const idx = Math.floor(Math.random() * available.length);
            gameState.ballPositions.push(available.splice(idx, 1)[0]);
        }
        gameState.ballPositionSet = new Set(gameState.ballPositions);

        // Reset cup visuals cleanly before reveal
        cupNodes.forEach((node) => {
            node.el.style.transition = '';
            node.el.classList.remove('lifted', 'is-found', 'swap-arc-high', 'swap-arc-low');
            node.ball.classList.remove('visible');
            node.label.classList.remove('opacity-100');
            node.label.classList.add('opacity-0');
        });
        layoutCups();

        // Brief reveal so the whole class spots the ball
        AudioFX.playLift();
        gameState.ballPositions.forEach((ballIdx) => {
            const node = cupNodes[ballIdx];
            if (node) {
                node.el.classList.add('lifted');
                node.ball.classList.add('visible');
            }
        });
        broadcastState({ immediate: true });
        await wait(REDUCED_MOTION ? 450 : 900);
        if (token !== roundToken) return;

        // Lower cups
        gameState.ballPositions.forEach((ballIdx) => {
            cupNodes[ballIdx]?.el.classList.remove('lifted');
        });
        broadcastState({ immediate: true });
        await wait(REDUCED_MOTION ? 120 : 380);
        if (token !== roundToken) return;

        // Shuffle cups
        updateStatus('shuffling');
        await performShuffle(token);
        if (token !== roundToken) return;

        // Ready for guesses
        gameState.isShuffling = false;
        updateLabelsByPosition();
        cupNodes.forEach((node) => {
            node.label.classList.remove('opacity-0');
            node.label.classList.add('opacity-100');
        });

        updateStatus('guessing');
        setStartBtnMode('reset');
        dom['peek-btn']?.classList.remove('is-hidden');
        broadcastState({ immediate: true });
    }

    async function performShuffle(token) {
        const swaps = gameState.swapsCount || 10;
        const speedMs = Math.max(105, Math.round(320 / (gameState.shuffleSpeed || 1)));
        const waitMs = REDUCED_MOTION ? Math.min(speedMs, 95) : speedMs + 18;
        let lastPairKey = '';

        for (let n = 0; n < swaps; n++) {
            if (token !== roundToken) return;

            let slotA = 0;
            let slotB = 1;
            // Avoid immediately undoing the exact same pair when 3+ cups exist
            for (let attempt = 0; attempt < 6; attempt++) {
                slotA = Math.floor(Math.random() * gameState.cupCount);
                slotB = Math.floor(Math.random() * gameState.cupCount);
                while (slotA === slotB) slotB = Math.floor(Math.random() * gameState.cupCount);
                const key = slotA < slotB ? `${slotA}-${slotB}` : `${slotB}-${slotA}`;
                if (gameState.cupCount <= 2 || key !== lastPairKey) {
                    lastPairKey = key;
                    break;
                }
            }

            const cupIdA = currentOrder[slotA];
            const cupIdB = currentOrder[slotB];
            const nodeA = cupNodes[cupIdA];
            const nodeB = cupNodes[cupIdB];
            if (!nodeA || !nodeB) continue;

            const trans = REDUCED_MOTION ? 'none' : `transform ${speedMs / 1000}s cubic-bezier(0.42, 0, 0.58, 1)`;
            nodeA.el.style.zIndex = '25';
            nodeB.el.style.zIndex = '10';
            nodeA.el.style.transition = trans;
            nodeB.el.style.transition = trans;
            nodeA.el.style.transform = `translate(${gameState.cupPositions[slotB]}px, 0) scale(${currentScale})`;
            nodeB.el.style.transform = `translate(${gameState.cupPositions[slotA]}px, 0) scale(${currentScale})`;

            // Update logical order immediately before broadcast so Student View mirrors destination slots
            currentOrder[slotA] = cupIdB;
            currentOrder[slotB] = cupIdA;

            AudioFX.playWhoosh();
            broadcastState({ immediate: true });
            await wait(waitMs);
            if (token !== roundToken) return;

            nodeA.el.style.zIndex = '10';
        }
    }

    function feedbackFlash(type) {
        const area = dom['game-area'];
        if (!area) return;
        const cls = type === 'good' ? 'flash-good' : 'flash-bad';
        area.classList.remove('flash-good', 'flash-bad');
        area.classList.add(cls);
        if (feedbackTimer) clearTimeout(feedbackTimer);
        feedbackTimer = setTimeout(() => area.classList.remove(cls), 280);
    }

    function revealAllCups() {
        if (!gameState.isPlaying || gameState.isShuffling) return;
        AudioFX.playReveal();
        gameState.isRevealed = true;
        cupNodes.forEach((node) => {
            node.el.classList.add('lifted');
            if (gameState.ballPositionSet.has(node.id)) {
                node.ball.classList.add('visible');
                node.el.classList.add('is-found');
            }
        });
        dom['peek-btn']?.classList.add('is-hidden');
        if (gameState.foundBallsCount < gameState.ballCount) {
            updateStatus('revealed');
            setStartBtnMode('next');
        }
        broadcastState({ immediate: true });
    }

    function handleCupClick(idIndex) {
        if (!gameState.isPlaying || gameState.isShuffling) return;
        const node = cupNodes[idIndex];
        if (!node || node.el.classList.contains('lifted')) return;

        const token = roundToken;
        node.el.classList.add('clicked');
        AudioFX.playLift();

        setTimeout(() => {
            if (token !== roundToken) return;
            node.el.classList.remove('clicked');
            node.el.classList.add('lifted');

            const isBall = gameState.ballPositionSet.has(idIndex);
            feedbackFlash(isBall ? 'good' : 'bad');

            if (isBall) {
                gameState.foundBallsCount++;
                node.ball.classList.add('visible');
                node.el.classList.add('is-found');

                if (gameState.teamCount > 1) {
                    gameState.teams[gameState.activeTeam].score += 1;
                    renderTeamScoreboard();
                }

                if (gameState.promptMode) showNextPrompt();

                if (gameState.foundBallsCount >= gameState.ballCount) {
                    AudioFX.playWin();
                    gameState.wins++;
                    gameState.streak = gameState.hadWrongPickThisRound ? 1 : gameState.streak + 1;
                    if (gameState.streak > gameState.bestStreak) {
                        gameState.bestStreak = gameState.streak;
                        saveStats(gameState.bestStreak);
                    }
                    updateWinsHud();
                    updateStatus('win');
                    setStartBtnMode('next');
                    dom['peek-btn']?.classList.add('is-hidden');
                    // Lift remaining empty cups softly after victory for closure
                    cupNodes.forEach((other) => {
                        if (!other.el.classList.contains('lifted')) other.el.classList.add('lifted');
                    });
                    if (typeof window.confetti === 'function' && !REDUCED_MOTION) {
                        window.confetti({ particleCount: 110, spread: 70, origin: { y: 0.62 } });
                    }
                } else {
                    AudioFX.playFound();
                    const remaining = gameState.ballCount - gameState.foundBallsCount;
                    updateStatus('progress', `${gameState.foundBallsCount} FOUND • ${remaining} LEFT`);
                }
            } else {
                AudioFX.playEmpty();
                gameState.hadWrongPickThisRound = true;
                gameState.streak = 0;
                updateWinsHud();
                if (gameState.promptMode && gameState.promptTrigger === 'every') showNextPrompt();
                if (gameState.teamCount > 1) {
                    gameState.activeTeam = (gameState.activeTeam + 1) % gameState.teams.length;
                    renderTeamScoreboard();
                }
                updateStatus('empty');
                if (emptyRevertTimer) clearTimeout(emptyRevertTimer);
                emptyRevertTimer = setTimeout(() => {
                    if (token === roundToken && gameState.isPlaying && !gameState.isRevealed && gameState.foundBallsCount < gameState.ballCount) {
                        updateStatus('guessing');
                    }
                }, 1050);
            }

            broadcastState({ immediate: true });
        }, REDUCED_MOTION ? 10 : 100);
    }

    function resetGame() {
        roundToken++;
        if (emptyRevertTimer) clearTimeout(emptyRevertTimer);
        if (feedbackTimer) clearTimeout(feedbackTimer);
        dom['game-area']?.classList.remove('flash-good', 'flash-bad');

        gameState.isPlaying = false;
        gameState.isShuffling = false;
        gameState.isRevealed = false;
        gameState.ballPositions = [];
        gameState.ballPositionSet.clear();
        gameState.foundBallsCount = 0;
        gameState.activePrompt = '';
        dom['prompt-banner']?.classList.add('is-hidden');
        dom['peek-btn']?.classList.add('is-hidden');

        toggleControls(true);
        setStartBtnMode('start');
        updateStatus('ready');
        renderCups();
        broadcastFullState();
    }

    function toggleControls(enable) {
        document.querySelectorAll('.btn-stepper').forEach((btn) => { btn.disabled = !enable; });
        if (enable) updateStepperUI();

        if (dom['speed-slider']) {
            dom['speed-slider'].disabled = !enable;
            dom['speed-slider'].style.opacity = enable ? '1' : '0.5';
        }
        if (dom['team-mode-select']) {
            dom['team-mode-select'].disabled = !enable;
            dom['team-mode-select'].style.opacity = enable ? '1' : '0.5';
        }

        document.querySelectorAll('#cup-design-selector button, #bg-selector button, #ball-color-selector .ball-swatch, [data-shuffle-preset]').forEach((btn) => {
            btn.disabled = !enable;
            btn.classList.toggle('opacity-50', !enable);
        });
    }

    // --- EVENT DELEGATION ---
    function bindEvents() {
        dom['start-btn']?.addEventListener('click', handleStartBtnClick);

        dom['game-stage']?.addEventListener('click', (e) => {
            const cupEl = e.target.closest('.cup-container');
            if (!cupEl) return;
            const id = parseInt(cupEl.dataset.cupId || '', 10);
            if (!Number.isNaN(id)) handleCupClick(id);
        });

        dom['cup-design-selector']?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-cup-design]');
            if (!btn) return;
            selectCupDesign(parseInt(btn.dataset.cupDesign, 10));
        });

        dom['bg-selector']?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-bg-index]');
            if (!btn) return;
            selectBg(parseInt(btn.dataset.bgIndex, 10));
        });

        dom['ball-color-selector']?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-ball-index]');
            if (!btn) return;
            selectBallColor(parseInt(btn.dataset.ballIndex, 10));
        });

        dom['team-scoreboard']?.addEventListener('click', (e) => {
            const adjBtn = e.target.closest('[data-team-adj]');
            if (adjBtn) {
                e.stopPropagation();
                const idx = parseInt(adjBtn.dataset.teamIdx, 10);
                const delta = parseInt(adjBtn.dataset.teamAdj, 10);
                if (gameState.teams[idx]) {
                    gameState.teams[idx].score = Math.max(0, gameState.teams[idx].score + delta);
                    renderTeamScoreboard();
                }
                return;
            }
            const chip = e.target.closest('[data-team-idx]');
            if (!chip) return;
            gameState.activeTeam = parseInt(chip.dataset.teamIdx, 10);
            renderTeamScoreboard();
            if (gameState.isPlaying && !gameState.isShuffling && !gameState.isRevealed && gameState.foundBallsCount < gameState.ballCount) {
                updateStatus('guessing');
            }
        });

        dom['speed-slider']?.addEventListener('input', () => updateSpeedSetting(false));
        dom['team-mode-select']?.addEventListener('change', (e) => setTeamCount(e.target.value));

        dom['prompts-input']?.addEventListener('input', (e) => {
            gameState.promptsText = e.target.value;
            updatePromptCountLabel();
            triggerSave();
        });
        dom['prompt-mode-toggle']?.addEventListener('change', (e) => {
            gameState.promptMode = e.target.checked;
            syncPromptPillUI();
            triggerSave();
        });
        dom['prompt-trigger-select']?.addEventListener('change', (e) => {
            gameState.promptTrigger = e.target.value === 'every' ? 'every' : 'ball';
            triggerSave();
        });

        dom['btn-open-player']?.addEventListener('click', () => {
            if (window.KlassKitStudentView) {
                window.KlassKitStudentView.broadcast({
                    appId: 'findball',
                    appTitle: 'Magic Cups',
                    url: location.href
                });
                return;
            }
            window.open(
                window.location.pathname + '?player=1',
                'find-the-ball-student-view',
                'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no'
            );
        });

        if (typeof window.ResizeObserver === 'function' && dom['game-stage']) {
            resizeObserver = new window.ResizeObserver(scheduleLayout);
            resizeObserver.observe(dom['game-stage']);
        }
        window.addEventListener('resize', scheduleLayout);
        window.addEventListener('klasskit:theme-change', syncThemeIcon);
        document.addEventListener('fullscreenchange', syncFullscreenIcon);

        document.addEventListener('keydown', (e) => {
            const inputModal = document.getElementById('universalInputModal');
            const isAlertOpen = inputModal && !inputModal.classList.contains('hidden');
            const isBulkOpen = bulkImportModal && bulkImportModal.overlay && bulkImportModal.overlay.classList.contains('open');

            const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
            if (isBulkOpen || isAlertOpen || e.ctrlKey || e.metaKey || e.altKey) return;

            const key = e.key.toLowerCase();
            if (key === 'f') {
                e.preventDefault();
                toggleFullscreen();
            } else if (key === 'r' && gameState.isPlaying && !gameState.isShuffling) {
                e.preventDefault();
                resetGame();
            } else if (key === 'p' && gameState.isPlaying && !gameState.isShuffling && !gameState.isRevealed) {
                e.preventDefault();
                revealAllCups();
            } else if (e.key === ' ' && tag !== 'BUTTON') {
                e.preventDefault();
                if (!gameState.isPlaying) startGame();
                else if (gameState.foundBallsCount >= gameState.ballCount || gameState.isRevealed) resetGame();
            } else if (gameState.isPlaying && !gameState.isShuffling && /^[1-8]$/.test(e.key)) {
                const posIdx = parseInt(e.key, 10) - 1;
                const targetCupId = currentOrder[posIdx];
                if (typeof targetCupId === 'number') {
                    e.preventDefault();
                    handleCupClick(targetCupId);
                }
            }
        });

        window.addEventListener('beforeunload', () => {
            roundToken++;
            if (saveTimeout) clearTimeout(saveTimeout);
            if (broadcastThrottle) clearTimeout(broadcastThrottle);
            if (feedbackTimer) clearTimeout(feedbackTimer);
            if (emptyRevertTimer) clearTimeout(emptyRevertTimer);
            if (resizeRaf) cancelAnimationFrame(resizeRaf);
            if (resizeObserver) resizeObserver.disconnect();
            if (window._playerRetryInterval) clearInterval(window._playerRetryInterval);
            try { window.speechSynthesis?.cancel(); } catch (_) {}
            try { bc?.close(); } catch (_) {}
        });
    }

    // --- INIT ---
    async function init() {
        cacheDom();

        if (IS_PLAYER_WINDOW) {
            document.documentElement.classList.add('player-mode');
            document.title = 'Student View | Magic Cups';

            ['controls', 'btn-open-player', 'command-center', 'quick-tools', 'stage-hud', 'prompt-banner'].forEach((id) => {
                document.getElementById(id)?.classList.add('is-hidden');
            });
            dom['player-toolbar']?.classList.remove('is-hidden');

            applyBg();
            renderCups();
            setupStudentReceiver();
            if (typeof window.ResizeObserver === 'function' && dom['game-stage']) {
                resizeObserver = new window.ResizeObserver(scheduleLayout);
                resizeObserver.observe(dom['game-stage']);
            }
            window.addEventListener('resize', scheduleLayout);
            refreshIcons();

            const loadingEl = document.createElement('div');
            loadingEl.id = 'player-loading';
            loadingEl.className = 'fixed top-4 right-4 z-[9999] flex items-center gap-2 px-4 py-2 glass-pill rounded-full';
            loadingEl.innerHTML = '<span class="font-heading font-bold text-xs text-ink-muted uppercase tracking-widest">Connecting to teacher...</span>';
            document.body.appendChild(loadingEl);
            window._playerLoadingEl = loadingEl;

            const ping = () => bc?.postMessage({ type: 'player-ready' });
            ping();
            window._playerRetryInterval = setInterval(ping, 1500);
            return;
        }

        if (typeof window.requireAuth === 'function') {
            try { await window.requireAuth(); } catch (_) {}
        }

        syncThemeIcon();
        syncSoundIcon();
        syncFullscreenIcon();
        renderDesignSelector();
        renderBgSelector();
        renderBallColorPicker();
        setupBulkImport();
        bindEvents();

        if (bc) {
            bc.onmessage = (evt) => {
                if (evt.data?.type === 'player-ready') broadcastFullState();
            };
        }

        if (window.KlassKitSets && typeof window.KlassKitSets.create === 'function') {
            let hadWorkspace = false;
            setsLib = window.KlassKitSets.create({
                id: 'find-the-ball',
                appId: 'find-the-ball',
                title: 'Saved Question Sets',
                accentColor: 'orange',
                unitLabel: 'set',
                unitLabelPlural: 'sets',
                untitledLabel: 'Untitled Set',
                unsavedSessionLabel: 'Unsaved Session',
                mountBar: '#sets-library-slot',
                inlineLibrary: true,
                enableCtrlS: true,
                storageKey: 'kk_find_the_ball_ws',
                libraryKey: 'kk_find_the_ball_sets',
                metaKey: 'kk_find_the_ball_meta',
                cloudToolKey: 'magic_cups',
                useToolSetsTable: true,
                getWorkspace,
                serializeSet: (ws) => normalizeWorkspace(ws),
                deserializeSet: (rec) => normalizeWorkspace(rec),
                getSetMeta: (rec) => {
                    const n = normalizeWorkspace(rec);
                    const count = String(n.promptsText || '').split('\n').filter((s) => s.trim()).length;
                    return `${n.cupCount} cups • ${count} cards`;
                },
                isWorkspacePristine: () => false,
                applyWorkspace,
                createBlankWorkspace: () => applyWorkspace({}),
                legacyImport: async () => {
                    if (typeof window.loadProgress !== 'function') return { workspace: null };
                    try {
                        const legacy = await window.loadProgress('magic_cups');
                        if (legacy && typeof legacy === 'object') return { workspace: normalizeWorkspace(legacy) };
                    } catch (_) {}
                    return { workspace: null };
                },
                parseCloudPayload: (raw) => {
                    if (!raw || typeof raw !== 'object') return {};
                    if (raw.workspace || Array.isArray(raw.sets) || raw.meta || raw.deletedIds) {
                        return {
                            workspace: raw.workspace ? normalizeWorkspace(raw.workspace) : null,
                            sets: Array.isArray(raw.sets) ? raw.sets : [],
                            meta: raw.meta,
                            deletedIds: raw.deletedIds
                        };
                    }
                    return { workspace: !hadWorkspace ? normalizeWorkspace(raw) : null };
                },
                buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
                    const ws = normalizeWorkspace(workspace);
                    const base = {
                        cupCount: ws.cupCount,
                        ballCount: ws.ballCount,
                        shuffleSpeed: ws.shuffleSpeed,
                        selectedCupIndex: ws.selectedCupIndex,
                        selectedBgIndex: ws.selectedBgIndex,
                        ballColorIndex: ws.ballColorIndex,
                        workspace: ws,
                        meta,
                        deletedIds
                    };
                    return useToolSetsTable ? base : { ...base, sets };
                }
            });

            isHydrating = true;
            try {
                const boot = setsLib.initLocal();
                hadWorkspace = Boolean(boot?.workspace);
                applyWorkspace(boot?.workspace || {});
                setsLib.renderBar();
                await setsLib.runLegacyImport();
                await setsLib.syncFromCloud();
            } finally {
                isHydrating = false;
            }
        } else {
            let saved = null;
            if (typeof window.loadProgress === 'function') {
                try { saved = await window.loadProgress('magic_cups'); } catch (_) {}
            }
            applyWorkspace(saved || {});
        }

        updateStatus('ready');
        updateWinsHud();
        updateSummaryChip();
        refreshIcons();
    }

    // Export public window API for inline attributes
    window.switchDrawerTab = switchDrawerTab;
    window.toggleControlPanel = toggleControlPanel;
    window.changeCups = changeCups;
    window.changeBalls = changeBalls;
    window.updateSpeedSetting = updateSpeedSetting;
    window.applyShufflePreset = applyShufflePreset;
    window.setTeamCount = setTeamCount;
    window.resetScores = resetScores;
    window.cycleCupDesign = cycleCupDesign;
    window.cycleBackground = cycleBackground;
    window.toggleTheme = toggleTheme;
    window.toggleSound = toggleSound;
    window.toggleFullscreen = toggleFullscreen;
    window.togglePromptQuick = togglePromptQuick;
    window.applyPromptPreset = applyPromptPreset;
    window.openBulkImport = openBulkImport;
    window.speakActivePrompt = speakActivePrompt;
    window.dismissPromptBanner = dismissPromptBanner;
    window.revealAllCups = revealAllCups;
    window.startGame = startGame;
    window.resetGame = resetGame;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
