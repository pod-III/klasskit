/* ============================================
   MAGIC CUPS (find-the-ball) - Shell & Prompt Studio
   KlassKit Modernized Modular Script (Student View Preserved)
   ============================================ */

(function () {
    'use strict';

    const SOUND_KEY = 'sound_find-the-ball';
    const BROADCAST_CHANNEL = 'find-the-ball-sync';
    const IS_PLAYER_WINDOW = new URLSearchParams(window.location ? window.location.search : '').has('player');
    const bc = typeof window.BroadcastChannel === 'function'
        ? new window.BroadcastChannel(BROADCAST_CHANNEL)
        : null;

    const SHUFFLE_PRESETS = {
        chill:   { speed: 0.7, swaps: 6 },
        classic: { speed: 1.1, swaps: 10 },
        turbo:   { speed: 1.8, swaps: 14 },
        chaos:   { speed: 2.4, swaps: 18 }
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

    let setsLib = null;
    let bulkImportModal = null;
    let isHydrating = false;
    let saveTimeout = null;
    let broadcastThrottle = null;
    let lastBroadcastTime = 0;

    const gameState = {
        cupCount: 3,
        ballCount: 1,
        shuffleSpeed: 1.1,
        swapsCount: 10,
        shufflePreset: 'classic',
        isShuffling: false,
        isPlaying: false,
        ballPositions: [],
        cupPositions: [],
        selectedCupIndex: 1,
        selectedBgIndex: 1,
        ballColorIndex: 0,
        foundBallsCount: 0,
        hadWrongPickThisRound: false,
        wins: 0,
        streak: 0,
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
                teamCount: gameState.teamCount
            };
        }
    });

    const stage = document.getElementById('game-stage');

    function refreshIcons() {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }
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
            gain.gain.linearRampToValueAtTime(vol, startAt + 0.015);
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
        playLift() { this.tone(420, 'sine', 0.09, 0.06); },
        playWhoosh() { this.tone(240, 'triangle', 0.06, 0.04); },
        playFound() {
            this.tone(523.25, 'triangle', 0.12, 0.09, 0);
            this.tone(659.25, 'triangle', 0.14, 0.09, 0.08);
            this.tone(783.99, 'triangle', 0.18, 0.09, 0.16);
        },
        playEmpty() {
            this.tone(190, 'sawtooth', 0.12, 0.06, 0);
            this.tone(150, 'sawtooth', 0.14, 0.05, 0.08);
        },
        playWin() {
            this.tone(523.25, 'triangle', 0.14, 0.1, 0);
            this.tone(659.25, 'triangle', 0.14, 0.1, 0.09);
            this.tone(783.99, 'triangle', 0.16, 0.1, 0.18);
            this.tone(1046.5, 'triangle', 0.28, 0.11, 0.27);
        }
    };

    // --- THEME, SOUND & FULLSCREEN ---
    function syncThemeIcon() {
        const isDark = document.documentElement.classList.contains('dark');
        const slot = document.getElementById('theme-icon-slot');
        if (slot) {
            slot.innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="w-4 h-4 ${isDark ? 'text-orange' : ''}"></i>`;
            refreshIcons();
        }
    }

    function toggleTheme() {
        const nextDark = !document.documentElement.classList.contains('dark');
        if (window.KlassKitTheme && typeof window.KlassKitTheme.applyMode === 'function') {
            window.KlassKitTheme.applyMode(nextDark);
        } else {
            document.documentElement.classList.toggle('dark', nextDark);
        }
        try { localStorage.setItem('theme_find-the-ball', nextDark ? 'dark' : 'light'); } catch (_) {}
        syncThemeIcon();
    }

    function syncSoundIcon() {
        const btn = document.getElementById('sound-btn');
        const slot = document.getElementById('sound-icon-slot');
        if (btn) btn.setAttribute('aria-pressed', String(!AudioFX.muted));
        if (slot) {
            slot.innerHTML = `<i data-lucide="${AudioFX.muted ? 'volume-x' : 'volume-2'}" class="w-4 h-4 ${AudioFX.muted ? 'text-ink-muted' : 'text-green-ink'}"></i>`;
            refreshIcons();
        }
    }

    function toggleSound() {
        AudioFX.muted = !AudioFX.muted;
        try { localStorage.setItem(SOUND_KEY, AudioFX.muted ? 'muted' : 'unmuted'); } catch (_) {}
        syncSoundIcon();
        if (!AudioFX.muted) AudioFX.playLift();
    }

    function syncFullscreenIcon() {
        const isFs = Boolean(document.fullscreenElement || document.body.classList.contains('is-stage-fullscreen'));
        const slot = document.getElementById('fullscreen-icon-slot');
        if (slot) {
            slot.innerHTML = `<i data-lucide="${isFs ? 'minimize-2' : 'maximize-2'}" class="w-4 h-4"></i>`;
            refreshIcons();
        }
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
        const cups = [];
        for (let i = 0; i < gameState.cupCount; i++) {
            const el = document.getElementById(`cup-${i}`);
            if (!el) continue;
            cups.push({
                id: i,
                transform: el.style.transform,
                transition: el.style.transition,
                zIndex: el.style.zIndex,
                lifted: el.classList.contains('lifted'),
                ballVisible: el.querySelector('.ball')?.classList.contains('visible') ?? false
            });
        }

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
            cups,
            statusState: document.getElementById('status-text')?.innerText || 'READY'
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
                || gs.ballColorIndex !== gameState.ballColorIndex;

            gameState.cupCount = gs.cupCount;
            gameState.ballCount = gs.ballCount;
            gameState.isShuffling = gs.isShuffling;
            gameState.isPlaying = gs.isPlaying;
            gameState.ballPositions = gs.ballPositions;
            gameState.selectedCupIndex = gs.selectedCupIndex;
            gameState.selectedBgIndex = gs.selectedBgIndex;
            gameState.ballColorIndex = gs.ballColorIndex;
            gameState.foundBallsCount = gs.foundBallsCount;
            gameState.activePrompt = gs.activePrompt || '';

            applyBg();
            if (needsRebuild) renderCups();

            const showLabels = gs.isPlaying && !gs.isShuffling;
            if (showLabels) updateLabelsByPosition();

            data.cups.forEach((c) => {
                const el = document.getElementById(`cup-${c.id}`);
                if (!el) return;
                el.style.transition = c.transition;
                el.style.transform = c.transform;
                el.style.zIndex = c.zIndex;
                el.classList.toggle('lifted', Boolean(c.lifted));
                const ball = el.querySelector('.ball');
                if (ball) ball.classList.toggle('visible', Boolean(c.ballVisible));
                const label = el.querySelector('.cup-label');
                if (label) {
                    label.classList.toggle('opacity-0', !showLabels);
                    label.classList.toggle('opacity-100', showLabels);
                }
            });

            const sd = document.getElementById('student-round-display');
            if (sd) sd.textContent = data.statusState;

            const spBanner = document.getElementById('student-prompt-banner');
            const spText = document.getElementById('student-prompt-text');
            if (spBanner && spText) {
                if (gs.activePrompt) {
                    spText.textContent = gs.activePrompt;
                    spBanner.classList.remove('is-hidden');
                } else {
                    spBanner.classList.add('is-hidden');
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
        const promptsInput = document.getElementById('prompts-input');
        const promptToggle = document.getElementById('prompt-mode-toggle');
        const triggerSel = document.getElementById('prompt-trigger-select');
        const teamSel = document.getElementById('team-mode-select');
        return normalizeWorkspace({
            cupCount: gameState.cupCount,
            ballCount: gameState.ballCount,
            shuffleSpeed: gameState.shuffleSpeed,
            swapsCount: gameState.swapsCount,
            selectedCupIndex: gameState.selectedCupIndex,
            selectedBgIndex: gameState.selectedBgIndex,
            ballColorIndex: gameState.ballColorIndex,
            promptMode: promptToggle ? promptToggle.checked : gameState.promptMode,
            promptTrigger: triggerSel ? triggerSel.value : gameState.promptTrigger,
            promptsText: promptsInput ? promptsInput.value : gameState.promptsText,
            teamCount: teamSel ? teamSel.value : gameState.teamCount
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
            gameState.selectedCupIndex = ws.selectedCupIndex;
            gameState.selectedBgIndex = ws.selectedBgIndex;
            gameState.ballColorIndex = ws.ballColorIndex;
            gameState.promptMode = ws.promptMode;
            gameState.promptTrigger = ws.promptTrigger;
            gameState.promptsText = ws.promptsText;
            gameState.teamCount = ws.teamCount;

            const promptsInput = document.getElementById('prompts-input');
            const promptToggle = document.getElementById('prompt-mode-toggle');
            const triggerSel = document.getElementById('prompt-trigger-select');
            const speedSlider = document.getElementById('speed-slider');
            const teamSel = document.getElementById('team-mode-select');

            if (promptsInput) promptsInput.value = ws.promptsText;
            if (promptToggle) promptToggle.checked = ws.promptMode;
            if (triggerSel) triggerSel.value = ws.promptTrigger;
            if (speedSlider) speedSlider.value = String(Math.round(ws.shuffleSpeed * 10));
            if (teamSel) teamSel.value = String(ws.teamCount);

            resetTeamsState();
            updateStepperUI();
            updateSpeedSetting(true);
            syncPromptPillUI();
            highlightSelectedDesign(gameState.selectedCupIndex);
            highlightSelectedBg(gameState.selectedBgIndex);
            highlightSelectedBallColor(gameState.ballColorIndex);
            applyBg();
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
        const stageTab = document.getElementById('tab-stage');
        const promptsTab = document.getElementById('tab-prompts');
        document.querySelectorAll('[data-drawer-tab]').forEach((btn) => {
            btn.classList.toggle('is-active', btn.dataset.drawerTab === tab);
        });
        if (stageTab) stageTab.classList.toggle('is-hidden', tab !== 'stage');
        if (promptsTab) promptsTab.classList.toggle('is-hidden', tab !== 'prompts');
    }

    function toggleControlPanel(forceHide = null) {
        const controls = document.getElementById('controls');
        if (!controls) return;
        const shouldHide = forceHide === true
            ? true
            : (forceHide === false ? false : !controls.classList.contains('is-collapsed'));
        controls.classList.toggle('is-collapsed', shouldHide);
        setTimeout(() => {
            if (!gameState.isPlaying && !gameState.isShuffling) renderCups();
        }, 300);
    }

    // --- STAGE CONFIG CONTROLS ---
    function changeCups(delta) {
        if (gameState.isPlaying) return;
        const next = gameState.cupCount + delta;
        if (next >= 2 && next <= 8) {
            gameState.cupCount = next;
            if (gameState.ballCount >= gameState.cupCount) gameState.ballCount = gameState.cupCount - 1;
            updateStepperUI();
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
            triggerSave();
        }
    }

    function updateStepperUI() {
        document.getElementById('cup-count-display').innerText = String(gameState.cupCount);
        document.getElementById('ball-count-display').innerText = String(gameState.ballCount);
        document.getElementById('btn-cup-minus').disabled = gameState.cupCount <= 2;
        document.getElementById('btn-cup-plus').disabled = gameState.cupCount >= 8;
        document.getElementById('btn-ball-minus').disabled = gameState.ballCount <= 1;
        document.getElementById('btn-ball-plus').disabled = gameState.ballCount >= gameState.cupCount - 1;
    }

    function updateSpeedSetting(skipSave = false) {
        const slider = document.getElementById('speed-slider');
        if (!slider) return;
        const speedFactor = (parseInt(slider.value, 10) || 11) / 10;
        gameState.shuffleSpeed = speedFactor;
        const disp = document.getElementById('speed-display');
        if (disp) disp.textContent = `${speedFactor.toFixed(1)}x`;
        const swapsBadge = document.getElementById('swaps-badge');
        if (swapsBadge) swapsBadge.textContent = `${gameState.swapsCount} swaps`;
        if (!skipSave) triggerSave();
    }

    function applyShufflePreset(key) {
        const preset = SHUFFLE_PRESETS[key];
        if (!preset || gameState.isPlaying) return;
        gameState.shufflePreset = key;
        gameState.shuffleSpeed = preset.speed;
        gameState.swapsCount = preset.swaps;
        const slider = document.getElementById('speed-slider');
        if (slider) slider.value = String(Math.round(preset.speed * 10));
        document.querySelectorAll('[data-shuffle-preset]').forEach((b) => {
            b.classList.toggle('is-active', b.dataset.shufflePreset === key);
        });
        updateSpeedSetting(false);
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

    function setTeamCount(val) {
        gameState.teamCount = Math.min(4, Math.max(1, parseInt(val, 10) || 1));
        resetTeamsState();
        triggerSave();
    }

    function renderTeamScoreboard() {
        const board = document.getElementById('team-scoreboard');
        if (!board) return;
        const show = gameState.teamCount > 1;
        board.classList.toggle('is-hidden', !show);
        if (!show) return;
        board.innerHTML = '';
        gameState.teams.forEach((team, idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `ftb-team-chip ${idx === gameState.activeTeam ? 'is-active-turn' : ''}`;
            btn.innerHTML = `
                <span>${escapeHTML(team.name)}</span>
                <span class="sticker ${TEAM_COLORS[idx % TEAM_COLORS.length]} px-2 py-0.5 rounded-lg text-xs">${team.score}</span>
            `;
            btn.onclick = () => {
                gameState.activeTeam = idx;
                renderTeamScoreboard();
            };
            board.appendChild(btn);
        });
    }

    function updateWinsHud() {
        const w = document.getElementById('wins-display');
        const s = document.getElementById('streak-display');
        if (w) w.textContent = String(gameState.wins);
        if (s) s.textContent = String(gameState.streak);
    }

    // --- DESIGN & BACKGROUND PICKERS ---
    function renderDesignSelector() {
        const selector = document.getElementById('cup-design-selector');
        selector.innerHTML = '';
        for (let i = 1; i <= 10; i++) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = `cup-select-${i}`;
            btn.className = 'picker-card-btn';
            btn.innerHTML = `
                <div class="w-full aspect-[4/5] bg-canvas rounded-lg flex items-center justify-center">
                    <img src="./cups/cup-${i}.webp" class="w-4/5 h-4/5 object-contain" alt="Cup Design ${i}" draggable="false" />
                </div>
            `;
            btn.onclick = () => selectCupDesign(i);
            selector.appendChild(btn);
        }
        highlightSelectedDesign(gameState.selectedCupIndex);
    }

    function highlightSelectedDesign(index) {
        document.querySelectorAll('#cup-design-selector button').forEach((btn) => {
            btn.classList.toggle('is-selected', btn.id === `cup-select-${index}`);
        });
    }

    function selectCupDesign(index) {
        if (gameState.isPlaying) return;
        gameState.selectedCupIndex = index;
        highlightSelectedDesign(index);
        renderCups();
        triggerSave();
    }

    function renderBgSelector() {
        const selector = document.getElementById('bg-selector');
        selector.innerHTML = '';
        for (let i = 1; i <= 6; i++) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = `bg-select-${i}`;
            btn.className = 'picker-card-btn';
            btn.innerHTML = `
                <div class="w-full aspect-[16/10] bg-canvas rounded-lg overflow-hidden">
                    <img src="./bg/bg-${i}.webp" class="w-full h-full object-cover" alt="Stage Theme ${i}" draggable="false" />
                </div>
            `;
            btn.onclick = () => selectBg(i);
            selector.appendChild(btn);
        }
        highlightSelectedBg(gameState.selectedBgIndex);
        applyBg();
    }

    function highlightSelectedBg(index) {
        document.querySelectorAll('#bg-selector button').forEach((btn) => {
            btn.classList.toggle('is-selected', btn.id === `bg-select-${index}`);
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
        const selector = document.getElementById('ball-color-selector');
        selector.innerHTML = '';
        BALL_COLORS.forEach((color, i) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = `ball-color-select-${i}`;
            btn.className = 'ball-swatch';
            btn.title = color.name;
            btn.innerHTML = `<div class="ball-swatch-inner" style="background: radial-gradient(circle at 30% 30%, ${color.light}, ${color.value}, ${color.dark});"></div>`;
            btn.onclick = () => selectBallColor(i);
            selector.appendChild(btn);
        });
        highlightSelectedBallColor(gameState.ballColorIndex);
    }

    function highlightSelectedBallColor(index) {
        document.querySelectorAll('#ball-color-selector .ball-swatch').forEach((btn, i) => {
            btn.classList.toggle('active', i === index);
        });
    }

    function selectBallColor(index) {
        if (gameState.isPlaying) return;
        gameState.ballColorIndex = index;
        highlightSelectedBallColor(index);
        renderCups();
        triggerSave();
    }

    function applyBg() {
        const gameArea = document.getElementById('game-area');
        if (gameArea) {
            gameArea.style.backgroundImage = `url('./bg/bg-${gameState.selectedBgIndex}.webp')`;
        }
    }

    // --- CUP RENDERING & POSITIONING ---
    function getTranslateX(el) {
        const style = window.getComputedStyle(el);
        const transform = style.transform;
        if (!transform || transform === 'none') return 0;
        if (transform.startsWith('matrix3d')) {
            const values = transform.match(/matrix3d\((.+)\)/);
            return values ? parseFloat(values[1].split(', ')[12]) : 0;
        }
        if (transform.startsWith('matrix')) {
            const values = transform.match(/matrix\((.+)\)/);
            return values ? parseFloat(values[1].split(', ')[4]) : 0;
        }
        return 0;
    }

    function getSortedCupElements() {
        return Array.from(document.querySelectorAll('.cup-container'))
            .map((cup) => ({ element: cup, x: getTranslateX(cup), id: parseInt(cup.dataset.cupId || '0', 10) }))
            .sort((a, b) => a.x - b.x);
    }

    function updateLabelsByPosition() {
        const sorted = getSortedCupElements();
        sorted.forEach((item, index) => {
            const label = item.element.querySelector('.cup-label');
            if (label) label.textContent = `Cup ${index + 1}`;
        });
    }

    function renderCups() {
        if (!stage) return;
        stage.innerHTML = '';
        gameState.cupPositions = [];

        const stageWidth = stage.clientWidth || 720;
        const cupBaseWidth = 180;
        const gap = 28;
        const totalRequiredWidth = (gameState.cupCount * cupBaseWidth) + ((gameState.cupCount - 1) * gap);

        let scale = 1;
        if (totalRequiredWidth > (stageWidth - 28)) {
            scale = Math.max(0.45, (stageWidth - 40) / totalRequiredWidth);
        }

        const actualTotalWidth = totalRequiredWidth * scale;
        const startX = (stageWidth - actualTotalWidth) / 2;

        for (let i = 0; i < gameState.cupCount; i++) {
            const cup = document.createElement('div');
            cup.className = 'cup-container';
            cup.id = `cup-${i}`;
            cup.dataset.cupId = String(i);
            cup.style.left = '0px';
            cup.style.width = `${cupBaseWidth}px`;
            cup.dataset.scale = String(scale);

            const xPos = startX + (i * (cupBaseWidth + gap) * scale);
            gameState.cupPositions.push(xPos);
            cup.style.transform = `translate(${xPos}px, 0) scale(${scale})`;

            const ballColor = BALL_COLORS[gameState.ballColorIndex] || BALL_COLORS[0];
            cup.innerHTML = `
                <div class="cup-label opacity-0" data-original-id="${i}">Cup ${i + 1}</div>
                <img src="./cups/cup-${gameState.selectedCupIndex}.webp" class="cup-img" alt="Cup ${i + 1}" draggable="false" />
                <div class="ball" id="ball-${i}" style="background: radial-gradient(circle at 30% 30%, ${ballColor.light}, ${ballColor.value}, ${ballColor.dark});"></div>
            `;

            cup.onclick = () => handleCupClick(i);
            stage.appendChild(cup);
        }
    }

    // --- ELT PROMPT LOGIC ---
    function syncPromptPillUI() {
        const pill = document.getElementById('stage-prompt-pill');
        const label = document.getElementById('prompt-pill-label');
        if (label) label.textContent = `Prompts: ${gameState.promptMode ? 'ON' : 'OFF'}`;
        if (pill) {
            pill.classList.toggle('bg-orange', gameState.promptMode);
            pill.classList.toggle('text-on-orange', gameState.promptMode);
        }
    }

    function togglePromptQuick() {
        gameState.promptMode = !gameState.promptMode;
        const toggle = document.getElementById('prompt-mode-toggle');
        if (toggle) toggle.checked = gameState.promptMode;
        syncPromptPillUI();
        triggerSave();
    }

    function applyPromptPreset(key) {
        const text = PROMPT_PRESETS[key];
        if (!text) return;
        gameState.promptsText = text;
        gameState.promptMode = true;
        gameState.promptDeckIndex = 0;
        const input = document.getElementById('prompts-input');
        const toggle = document.getElementById('prompt-mode-toggle');
        if (input) input.value = text;
        if (toggle) toggle.checked = true;
        syncPromptPillUI();
        triggerSave();
    }

    function showNextPrompt() {
        const list = getPromptList();
        if (!gameState.promptMode || list.length === 0) return;
        const promptText = list[gameState.promptDeckIndex % list.length];
        gameState.promptDeckIndex = (gameState.promptDeckIndex + 1) % list.length;
        gameState.activePrompt = promptText;

        const banner = document.getElementById('prompt-banner');
        const textEl = document.getElementById('prompt-banner-text');
        if (textEl) textEl.textContent = promptText;
        if (banner) banner.classList.remove('is-hidden');
        refreshIcons();
    }

    function dismissPromptBanner() {
        gameState.activePrompt = '';
        const banner = document.getElementById('prompt-banner');
        if (banner) banner.classList.add('is-hidden');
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
            title: 'Bulk Import Prompts',
            subtitle: 'Add questions or speaking tasks revealed under cups',
            accentColor: 'orange',
            unitLabel: 'prompt',
            unitLabelPlural: 'prompts',
            guideItems: [
                { label: 'One Per Line', syntax: 'Name 3 wild animals.\nSay a past tense sentence.', color: 'orange', desc: 'Each line becomes a Challenge Card shown when lifting cups.' }
            ],
            options: [
                { id: 'replaceExisting', label: 'Replace current prompt list', defaultChecked: true }
            ],
            placeholder: 'Name 3 wild animals.\nSay a past tense sentence.\nSpell the word ELEPHANT.',
            template: PROMPT_PRESETS.speaking,
            sample: PROMPT_PRESETS.speaking,
            parse(rawText) {
                const items = String(rawText || '').split('\n').map((s) => s.trim()).filter(Boolean);
                const warnings = [];
                if (rawText.trim() && items.length === 0) warnings.push('Enter at least 1 prompt line.');
                const badges = items.length ? [{ label: 'Prompts Ready', meta: `${items.length}`, tone: 'orange' }] : [];
                return { items, warnings, badges };
            },
            onImport(result, opts) {
                if (!result || !result.items || !result.items.length) return;
                const input = document.getElementById('prompts-input');
                const joined = result.items.join('\n');
                const nextText = (opts && opts.replaceExisting) || !gameState.promptsText.trim()
                    ? joined
                    : `${gameState.promptsText.trim()}\n${joined}`;
                gameState.promptsText = nextText;
                gameState.promptMode = true;
                gameState.promptDeckIndex = 0;
                if (input) input.value = nextText;
                const toggle = document.getElementById('prompt-mode-toggle');
                if (toggle) toggle.checked = true;
                syncPromptPillUI();
                triggerSave();
            }
        });
    }

    function openBulkImport() {
        if (bulkImportModal) bulkImportModal.open();
    }

    // --- STATUS & GAME FLOW ---
    function updateStatus(state, msg = '') {
        const badge = document.getElementById('status-badge');
        const dot = document.getElementById('status-dot');
        const text = document.getElementById('status-text');
        if (!badge || !dot || !text) return;

        badge.className = 'px-3.5 py-1 rounded-full border-2 border-line text-xs font-heading font-bold uppercase tracking-wider flex items-center gap-2 transition-all';
        dot.className = 'w-2.5 h-2.5 rounded-full transition-colors';

        if (state === 'ready') {
            badge.classList.add('bg-surface-muted', 'text-ink');
            dot.classList.add('bg-blue');
            text.textContent = 'READY';
        } else if (state === 'shuffling') {
            badge.classList.add('bg-blue', 'text-on-blue');
            dot.classList.add('bg-card', 'animate-ping');
            text.textContent = 'SHUFFLING...';
        } else if (state === 'guessing') {
            badge.classList.add('bg-orange', 'text-on-orange');
            dot.classList.add('bg-card', 'animate-pulse');
            text.textContent = gameState.teamCount > 1
                ? `${gameState.teams[gameState.activeTeam].name.toUpperCase()} • PICK A CUP`
                : 'GUESS NOW!';
        } else if (state === 'win') {
            badge.classList.add('bg-green', 'text-on-green');
            dot.classList.add('bg-card');
            text.textContent = 'ALL FOUND!';
        } else if (state === 'progress') {
            badge.classList.add('bg-green', 'text-on-green');
            dot.classList.add('bg-card');
            text.textContent = msg;
        } else if (state === 'empty') {
            badge.classList.add('bg-pink', 'text-on-pink');
            dot.classList.add('bg-card');
            text.textContent = 'EMPTY!';
        }
    }

    async function startGame() {
        if (gameState.isShuffling || gameState.isPlaying) return;

        AudioFX.ensureCtx();
        dismissPromptBanner();
        gameState.isPlaying = true;
        gameState.isShuffling = true;
        gameState.foundBallsCount = 0;
        gameState.hadWrongPickThisRound = false;
        toggleControls(false);
        broadcastState({ immediate: true });

        const startBtn = document.getElementById('start-btn');
        startBtn.innerHTML = '<i data-lucide="loader-2" class="w-5 h-5 animate-spin"></i><span>SHUFFLING...</span>';
        startBtn.className = 'w-full btn-chunky bg-surface-muted text-ink-muted py-3 rounded-2xl text-lg tracking-wider flex items-center justify-center gap-2';
        refreshIcons();

        updateStatus('shuffling');
        if (window.innerWidth < 768) toggleControlPanel(true);

        // Place hidden balls
        gameState.ballPositions = [];
        const available = Array.from({ length: gameState.cupCount }, (_, i) => i);
        for (let i = 0; i < gameState.ballCount; i++) {
            const idx = Math.floor(Math.random() * available.length);
            gameState.ballPositions.push(available.splice(idx, 1)[0]);
        }

        // Reveal briefly
        AudioFX.playLift();
        for (const ballIdx of gameState.ballPositions) {
            const cup = document.getElementById(`cup-${ballIdx}`);
            if (cup) {
                cup.classList.add('lifted');
                cup.querySelector('.ball')?.classList.add('visible');
            }
        }
        broadcastState({ immediate: true });
        await wait(850);

        // Lower cups
        for (const ballIdx of gameState.ballPositions) {
            document.getElementById(`cup-${ballIdx}`)?.classList.remove('lifted');
        }
        broadcastState({ immediate: true });
        await wait(380);

        // Shuffle cups
        await performShuffle();

        // Guessing ready
        gameState.isShuffling = false;
        updateLabelsByPosition();
        document.querySelectorAll('.cup-label').forEach((label) => {
            label.classList.remove('opacity-0');
            label.classList.add('opacity-100');
        });

        updateStatus('guessing');
        broadcastState({ immediate: true });

        startBtn.innerHTML = '<i data-lucide="rotate-ccw" class="w-5 h-5"></i><span>Reset Round</span>';
        startBtn.className = 'w-full btn-chunky bg-pink text-on-pink py-3 rounded-2xl text-lg tracking-wider flex items-center justify-center gap-2';
        startBtn.onclick = resetGame;
        startBtn.disabled = false;
        refreshIcons();
    }

    async function performShuffle() {
        const swaps = gameState.swapsCount || 10;
        const speedMs = Math.max(110, 320 / (gameState.shuffleSpeed || 1));
        const currentOrder = Array.from({ length: gameState.cupCount }, (_, i) => i);

        for (let n = 0; n < swaps; n++) {
            const slotA = Math.floor(Math.random() * gameState.cupCount);
            let slotB = Math.floor(Math.random() * gameState.cupCount);
            while (slotA === slotB) slotB = Math.floor(Math.random() * gameState.cupCount);

            const cupIdA = currentOrder[slotA];
            const cupIdB = currentOrder[slotB];
            const elA = document.getElementById(`cup-${cupIdA}`);
            const elB = document.getElementById(`cup-${cupIdB}`);
            if (!elA || !elB) continue;

            elA.style.zIndex = '25';
            elB.style.zIndex = '10';
            elA.classList.add('swap-arc');

            const scale = elA.dataset.scale || '1';
            elA.style.transition = `transform ${speedMs / 1000}s ease-in-out`;
            elB.style.transition = `transform ${speedMs / 1000}s ease-in-out`;
            elA.style.transform = `translate(${gameState.cupPositions[slotB]}px, 0px) scale(${scale})`;
            elB.style.transform = `translate(${gameState.cupPositions[slotA]}px, 0px) scale(${scale})`;

            AudioFX.playWhoosh();
            broadcastState({ immediate: true });
            await wait(speedMs + 15);

            elA.classList.remove('swap-arc');
            currentOrder[slotA] = cupIdB;
            currentOrder[slotB] = cupIdA;
            elA.style.zIndex = '10';
        }
    }

    function feedbackFlash(type) {
        const area = document.getElementById('game-area');
        if (!area) return;
        const cls = type === 'good' ? 'flash-good' : 'flash-bad';
        area.classList.add(cls);
        setTimeout(() => area.classList.remove(cls), 300);
    }

    function handleCupClick(idIndex) {
        if (!gameState.isPlaying || gameState.isShuffling) return;
        const selectedCup = document.getElementById(`cup-${idIndex}`);
        if (!selectedCup || selectedCup.classList.contains('lifted')) return;

        selectedCup.classList.add('clicked');
        AudioFX.playLift();

        setTimeout(() => {
            selectedCup.classList.remove('clicked');
            selectedCup.classList.add('lifted');

            const isBall = gameState.ballPositions.includes(idIndex);
            feedbackFlash(isBall ? 'good' : 'bad');

            if (isBall) {
                gameState.foundBallsCount++;
                selectedCup.querySelector('.ball')?.classList.add('visible');

                if (gameState.teamCount > 1) {
                    gameState.teams[gameState.activeTeam].score += 1;
                    renderTeamScoreboard();
                }

                if (gameState.promptMode) {
                    showNextPrompt();
                }

                if (gameState.foundBallsCount >= gameState.ballCount) {
                    AudioFX.playWin();
                    gameState.wins++;
                    gameState.streak = gameState.hadWrongPickThisRound ? 1 : gameState.streak + 1;
                    updateWinsHud();
                    updateStatus('win');
                    if (typeof window.confetti === 'function') {
                        window.confetti({ particleCount: 110, spread: 70, origin: { y: 0.65 } });
                    }
                } else {
                    AudioFX.playFound();
                    const remaining = gameState.ballCount - gameState.foundBallsCount;
                    updateStatus('progress', `${gameState.foundBallsCount} FOUND / ${remaining} LEFT`);
                }
            } else {
                AudioFX.playEmpty();
                gameState.hadWrongPickThisRound = true;
                gameState.streak = 0;
                updateWinsHud();
                if (gameState.promptMode && gameState.promptTrigger === 'every') {
                    showNextPrompt();
                }
                if (gameState.teamCount > 1) {
                    gameState.activeTeam = (gameState.activeTeam + 1) % gameState.teams.length;
                    renderTeamScoreboard();
                }
                updateStatus('empty');
                setTimeout(() => {
                    if (gameState.isPlaying && gameState.foundBallsCount < gameState.ballCount) {
                        updateStatus('guessing');
                    }
                }, 1100);
            }

            broadcastState({ immediate: true });
        }, 120);
    }

    function resetGame() {
        gameState.isPlaying = false;
        gameState.isShuffling = false;
        gameState.ballPositions = [];
        gameState.foundBallsCount = 0;
        gameState.activePrompt = '';
        document.getElementById('prompt-banner')?.classList.add('is-hidden');

        toggleControls(true);

        const startBtn = document.getElementById('start-btn');
        startBtn.innerHTML = '<i data-lucide="play" class="w-5 h-5"></i><span>Start Game</span>';
        startBtn.className = 'w-full btn-chunky bg-green text-on-green py-3 rounded-2xl text-lg tracking-wider flex items-center justify-center gap-2';
        startBtn.onclick = startGame;
        startBtn.disabled = false;

        updateStatus('ready');
        renderCups();
        broadcastFullState();
        refreshIcons();
    }

    function toggleControls(enable) {
        document.querySelectorAll('.btn-stepper').forEach((btn) => { btn.disabled = !enable; });
        if (enable) updateStepperUI();

        const slider = document.getElementById('speed-slider');
        if (slider) {
            slider.disabled = !enable;
            slider.style.opacity = enable ? '1' : '0.5';
        }

        document.querySelectorAll('#cup-design-selector button, #bg-selector button, #ball-color-selector .ball-swatch, [data-shuffle-preset]').forEach((btn) => {
            btn.disabled = !enable;
            btn.classList.toggle('opacity-50', !enable);
        });
    }

    // --- INIT ---
    async function init() {
        if (IS_PLAYER_WINDOW) {
            document.documentElement.classList.add('player-mode');
            document.title = 'Student View | Magic Cups';

            ['controls', 'btn-open-player', 'command-center', 'quick-tools', 'stage-hud', 'prompt-banner'].forEach((id) => {
                document.getElementById(id)?.classList.add('is-hidden');
            });
            document.getElementById('player-toolbar')?.classList.remove('is-hidden');

            applyBg();
            renderCups();
            setupStudentReceiver();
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

        window.addEventListener('klasskit:theme-change', syncThemeIcon);
        document.addEventListener('fullscreenchange', syncFullscreenIcon);

        if (window.KlassKitSets && typeof window.KlassKitSets.create === 'function') {
            let hadWorkspace = false;
            setsLib = window.KlassKitSets.create({
                id: 'find-the-ball',
                appId: 'find-the-ball',
                title: 'Saved Prompt Decks',
                accentColor: 'orange',
                unitLabel: 'deck',
                unitLabelPlural: 'decks',
                untitledLabel: 'Untitled Deck',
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
                    return `${n.cupCount} cups • ${count} prompts`;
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

        // Inputs & Listeners
        document.getElementById('prompts-input')?.addEventListener('input', (e) => {
            gameState.promptsText = e.target.value;
            triggerSave();
        });
        document.getElementById('prompt-mode-toggle')?.addEventListener('change', (e) => {
            gameState.promptMode = e.target.checked;
            syncPromptPillUI();
            triggerSave();
        });
        document.getElementById('prompt-trigger-select')?.addEventListener('change', (e) => {
            gameState.promptTrigger = e.target.value === 'every' ? 'every' : 'ball';
            triggerSave();
        });

        if (bc) {
            bc.onmessage = (evt) => {
                if (evt.data?.type === 'player-ready') broadcastFullState();
            };
        }

        document.getElementById('btn-open-player')?.addEventListener('click', () => {
            window.open(
                window.location.pathname + '?player=1',
                'find-the-ball-student-view',
                'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no'
            );
        });

        window.addEventListener('resize', () => {
            if (!gameState.isPlaying && !gameState.isShuffling) renderCups();
        });

        document.addEventListener('keydown', (e) => {
            const inputModal = document.getElementById('universalInputModal');
            const isAlertOpen = inputModal && !inputModal.classList.contains('hidden');
            const isBulkOpen = bulkImportModal && bulkImportModal.overlay && bulkImportModal.overlay.classList.contains('open');

            const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
            if (isBulkOpen || isAlertOpen) return;

            if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault();
                toggleFullscreen();
                return;
            }
            if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey && !e.altKey && gameState.isPlaying && !gameState.isShuffling) {
                e.preventDefault();
                resetGame();
                return;
            }
            if (e.key === ' ' && !e.ctrlKey && !e.metaKey && !e.altKey && tag !== 'BUTTON') {
                e.preventDefault();
                if (!gameState.isPlaying) startGame();
                else if (gameState.foundBallsCount >= gameState.ballCount) resetGame();
                return;
            }
            if (gameState.isPlaying && !gameState.isShuffling && /^[1-8]$/.test(e.key)) {
                const posIdx = parseInt(e.key, 10) - 1;
                const sorted = getSortedCupElements();
                if (sorted[posIdx]) {
                    e.preventDefault();
                    handleCupClick(sorted[posIdx].id);
                }
            }
        });

        updateStatus('ready');
        updateWinsHud();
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
    window.startGame = startGame;
    window.resetGame = resetGame;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
