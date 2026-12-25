(() => {
    'use strict';

    const ROWS = 6;
    const COLS = 7;
    const CLOUD_KEY = 'connect_four';
    const THEME_KEY = 'theme_connect-four';
    const SOUND_KEY = 'sound_connect-four';
    const SETTINGS_KEY = 'kk_connect_four_settings';

    const COLORS = {
        pink:   { hex: '#ff4785', onHex: '#ffffff', label: 'Pink' },
        green:  { hex: '#00c85e', onHex: '#0f172a', label: 'Green' },
        orange: { hex: '#ff7426', onHex: '#ffffff', label: 'Orange' },
        blue:   { hex: '#1698f5', onHex: '#ffffff', label: 'Blue' },
        purple: { hex: '#9b48f5', onHex: '#ffffff', label: 'Purple' },
        yellow: { hex: '#eab308', onHex: '#0f172a', label: 'Yellow' }
    };
    const COLOR_KEYS = Object.keys(COLORS);
    const DIRECTIONS = [
        [[0, 1], [0, -1]],
        [[1, 0], [-1, 0]],
        [[1, 1], [-1, -1]],
        [[1, -1], [-1, 1]]
    ];
    const COL_ORDER = [3, 2, 4, 1, 5, 0, 6];

    const dom = {};

    function cacheDom() {
        const ids = [
            'rule-badge', 'undo-btn', 'new-round-btn', 'setup-btn',
            'sound-btn', 'sound-icon-slot', 'fullscreen-btn', 'fullscreen-icon-slot',
            'theme-btn', 'theme-icon-slot',
            'p1-card', 'p2-card', 'p1-disc-badge', 'p2-disc-badge',
            'p1-name-display', 'p2-name-display', 'p1-score', 'p2-score',
            'p1-turn-tag', 'p2-turn-tag', 'round-badge', 'draws-score',
            'status-text', 'timer-wrap', 'timer-bar', 'timer-text',
            'col-bar', 'board-shell', 'game-grid', 'move-count-badge',
            'setup-modal', 'setup-close-btn', 'mode-toggle', 'ai-diff-group',
            'ai-diff-toggle', 'input-p1', 'input-p2', 'label-p2',
            'color-picker-p1', 'color-picker-p2', 'timer-toggle',
            'starter-toggle', 'toggle-col-nums', 'apply-settings-btn',
            'settings-reset-scores-btn',
            'result-modal', 'result-badge', 'result-icon-slot',
            'result-kicker', 'result-title', 'result-subtitle',
            'play-again-btn', 'view-board-btn',
            'reset-modal', 'reset-board-confirm-btn', 'reset-all-confirm-btn', 'reset-cancel-btn'
        ];
        for (const id of ids) {
            dom[id] = document.getElementById(id);
        }
    }

    function refreshIcons(scope) {
        if (!window.lucide || typeof window.lucide.createIcons !== 'function') return;
        if (scope) {
            window.lucide.createIcons({ nodes: [scope] });
        } else {
            window.lucide.createIcons();
        }
    }

    function showToast(message, type = 'info') {
        if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
            window.KlassKitModalToast.toast(message, type);
        } else if (typeof window.showToast === 'function') {
            window.showToast(message, type);
        }
    }

    function setIcon(slotEl, iconName, extraClass = '') {
        if (!slotEl) return;
        const cls = extraClass ? `w-4 h-4 ${extraClass}` : 'w-4 h-4';
        slotEl.innerHTML = `<i data-lucide="${iconName}" class="${cls}"></i>`;
        refreshIcons(slotEl);
    }

    // --- Sound Engine (Lazy AudioContext + Mute Persistence) ---
    const Sound = {
        ctx: null,
        muted: localStorage.getItem(SOUND_KEY) === 'muted',
        pendingTimers: new Set(),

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

        playTone(freq, type, duration, vol = 0.08) {
            if (this.muted) return;
            const ctx = this.ensureCtx();
            if (!ctx) return;
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, now);
            gain.gain.setValueAtTime(vol, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + duration);
        },

        schedule(fn, ms) {
            const id = setTimeout(() => {
                this.pendingTimers.delete(id);
                fn();
            }, ms);
            this.pendingTimers.add(id);
        },

        playClick() {
            this.playTone(760, 'sine', 0.045, 0.06);
        },

        playDrop() {
            this.playTone(165, 'triangle', 0.09, 0.28);
            this.schedule(() => this.playTone(98, 'sine', 0.2, 0.34), 45);
        },

        playTimeout() {
            this.playTone(260, 'sawtooth', 0.14, 0.08);
            this.schedule(() => this.playTone(200, 'sawtooth', 0.18, 0.08), 140);
        },

        playWin() {
            if (this.muted) return;
            const notes = [523.25, 659.25, 783.99, 1046.5];
            notes.forEach((f, i) => {
                this.schedule(() => this.playTone(f, 'triangle', 0.32, 0.16), i * 105);
            });
        },

        playDraw() {
            if (this.muted) return;
            this.playTone(392, 'triangle', 0.2, 0.12);
            this.schedule(() => this.playTone(329.63, 'triangle', 0.28, 0.12), 140);
        },

        toggle() {
            this.muted = !this.muted;
            localStorage.setItem(SOUND_KEY, this.muted ? 'muted' : 'unmuted');
            this.syncUI();
            if (!this.muted) this.playClick();
        },

        syncUI() {
            if (!dom['sound-btn'] || !dom['sound-icon-slot']) return;
            dom['sound-btn'].setAttribute('aria-pressed', String(!this.muted));
            dom['sound-btn'].title = this.muted ? 'Unmute Sound (M)' : 'Mute Sound (M)';
            setIcon(dom['sound-icon-slot'], this.muted ? 'volume-x' : 'volume-2', this.muted ? 'text-ink-muted' : 'text-green-ink');
        }
    };

    // --- Fast Connect Four AI (Minimax + Alpha-Beta) ---
    function getDropRowFromBoard(board, col) {
        for (let r = ROWS - 1; r >= 0; r--) {
            if (board[r][col] === 0) return r;
        }
        return -1;
    }

    function checkWinOnBoard(board, row, col, player) {
        for (let d = 0; d < DIRECTIONS.length; d++) {
            const pair = DIRECTIONS[d];
            const line = [[row, col]];
            for (let p = 0; p < 2; p++) {
                const dr = pair[p][0];
                const dc = pair[p][1];
                let r = row + dr;
                let c = col + dc;
                while (r >= 0 && r < ROWS && c >= 0 && c < COLS && board[r][c] === player) {
                    line.push([r, c]);
                    r += dr;
                    c += dc;
                }
            }
            if (line.length >= 4) return line;
        }
        return null;
    }

    function scoreWindow(a, b, c, d, aiPlayer) {
        const opp = aiPlayer === 1 ? 2 : 1;
        let aiCount = 0;
        let oppCount = 0;
        let empty = 0;
        if (a === aiPlayer) aiCount++; else if (a === opp) oppCount++; else empty++;
        if (b === aiPlayer) aiCount++; else if (b === opp) oppCount++; else empty++;
        if (c === aiPlayer) aiCount++; else if (c === opp) oppCount++; else empty++;
        if (d === aiPlayer) aiCount++; else if (d === opp) oppCount++; else empty++;

        if (aiCount === 4) return 10000;
        if (aiCount === 3 && empty === 1) return 60;
        if (aiCount === 2 && empty === 2) return 8;
        if (oppCount === 3 && empty === 1) return -85;
        if (oppCount === 2 && empty === 2) return -6;
        return 0;
    }

    function evaluateBoard(board, aiPlayer) {
        let score = 0;
        // Center column control bonus
        const centerCol = 3;
        for (let r = 0; r < ROWS; r++) {
            if (board[r][centerCol] === aiPlayer) score += 6;
            else if (board[r][centerCol] !== 0) score -= 5;
        }

        // Horizontal
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c <= COLS - 4; c++) {
                score += scoreWindow(board[r][c], board[r][c + 1], board[r][c + 2], board[r][c + 3], aiPlayer);
            }
        }
        // Vertical
        for (let c = 0; c < COLS; c++) {
            for (let r = 0; r <= ROWS - 4; r++) {
                score += scoreWindow(board[r][c], board[r + 1][c], board[r + 2][c], board[r + 3][c], aiPlayer);
            }
        }
        // Diagonal down-right
        for (let r = 0; r <= ROWS - 4; r++) {
            for (let c = 0; c <= COLS - 4; c++) {
                score += scoreWindow(board[r][c], board[r + 1][c + 1], board[r + 2][c + 2], board[r + 3][c + 3], aiPlayer);
            }
        }
        // Diagonal up-right
        for (let r = 3; r < ROWS; r++) {
            for (let c = 0; c <= COLS - 4; c++) {
                score += scoreWindow(board[r][c], board[r - 1][c + 1], board[r - 2][c + 2], board[r - 3][c + 3], aiPlayer);
            }
        }
        return score;
    }

    function minimax(board, depth, alpha, beta, maximizing, aiPlayer) {
        const opp = aiPlayer === 1 ? 2 : 1;
        const validCols = [];
        for (let i = 0; i < COL_ORDER.length; i++) {
            const c = COL_ORDER[i];
            if (board[0][c] === 0) validCols.push(c);
        }
        if (validCols.length === 0) return { score: 0, col: -1 };
        if (depth === 0) return { score: evaluateBoard(board, aiPlayer), col: validCols[0] };

        let bestCol = validCols[0];

        if (maximizing) {
            let bestScore = -Infinity;
            for (let i = 0; i < validCols.length; i++) {
                const c = validCols[i];
                const r = getDropRowFromBoard(board, c);
                board[r][c] = aiPlayer;
                const won = checkWinOnBoard(board, r, c, aiPlayer);
                const val = won
                    ? 100000 + depth
                    : minimax(board, depth - 1, alpha, beta, false, aiPlayer).score;
                board[r][c] = 0;
                if (val > bestScore) {
                    bestScore = val;
                    bestCol = c;
                }
                if (bestScore > alpha) alpha = bestScore;
                if (alpha >= beta) break;
            }
            return { score: bestScore, col: bestCol };
        } else {
            let bestScore = Infinity;
            for (let i = 0; i < validCols.length; i++) {
                const c = validCols[i];
                const r = getDropRowFromBoard(board, c);
                board[r][c] = opp;
                const won = checkWinOnBoard(board, r, c, opp);
                const val = won
                    ? -100000 - depth
                    : minimax(board, depth - 1, alpha, beta, true, aiPlayer).score;
                board[r][c] = 0;
                if (val < bestScore) {
                    bestScore = val;
                    bestCol = c;
                }
                if (bestScore < beta) beta = bestScore;
                if (alpha >= beta) break;
            }
            return { score: bestScore, col: bestCol };
        }
    }

    function pickAiMove(board, difficulty, aiPlayer) {
        const opp = aiPlayer === 1 ? 2 : 1;
        const validCols = COL_ORDER.filter(c => board[0][c] === 0);
        if (validCols.length === 0) return -1;

        // 1. Always take an immediate winning move
        for (const c of validCols) {
            const r = getDropRowFromBoard(board, c);
            board[r][c] = aiPlayer;
            const won = checkWinOnBoard(board, r, c, aiPlayer);
            board[r][c] = 0;
            if (won) return c;
        }

        // 2. Easy mode: sometimes misses blocks, plays casually
        if (difficulty === 'easy') {
            if (Math.random() < 0.45) {
                for (const c of validCols) {
                    const r = getDropRowFromBoard(board, c);
                    board[r][c] = opp;
                    const threat = checkWinOnBoard(board, r, c, opp);
                    board[r][c] = 0;
                    if (threat) return c;
                }
            }
            // Weighted slight preference toward center
            const pool = validCols.flatMap(c => (c >= 2 && c <= 4 ? [c, c] : [c]));
            return pool[Math.floor(Math.random() * pool.length)];
        }

        // 3. Block immediate opponent win
        for (const c of validCols) {
            const r = getDropRowFromBoard(board, c);
            board[r][c] = opp;
            const threat = checkWinOnBoard(board, r, c, opp);
            board[r][c] = 0;
            if (threat) return c;
        }

        // 4. Medium: depth 3 minimax (with small noise for variety)
        const clone = board.map(row => row.slice());
        if (difficulty === 'medium') {
            const result = minimax(clone, 3, -Infinity, Infinity, true, aiPlayer);
            return result.col;
        }

        // 5. Hard: depth 5 minimax with alpha-beta pruning
        return minimax(clone, 5, -Infinity, Infinity, true, aiPlayer).col;
    }

    // --- Main Game Controller ---
    const Game = {
        board: [],
        cellLayers: [],
        colBtns: [],
        currentPlayer: 1,
        gameActive: true,
        isAiThinking: false,
        hoverCol: 3,
        ghostPos: null,
        lastMove: null,
        moveHistory: [],
        winningCells: [],

        // Persistent state & settings
        mode: 'pvp',          // 'pvp' | 'ai'
        aiDiff: 'medium',     // 'easy' | 'medium' | 'hard'
        timerSec: 0,          // 0 | 10 | 15 | 20 | 30
        starterRule: 'alternate', // 'alternate' | 'p1' | 'loser'
        showColNums: true,
        names: { 1: 'Team 1', 2: 'Team 2' },
        colors: { 1: 'pink', 2: 'green' },
        scores: { 1: 0, 2: 0 },
        draws: 0,
        round: 1,
        lastLoser: 2,

        // Draft settings inside modal
        draft: null,

        // Timers
        dropTimers: new Set(),
        gameOverTimer: null,
        aiTimer: null,
        turnInterval: null,
        turnRemaining: 0,
        syncTimer: null,

        createEmptyBoard() {
            return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
        },

        buildBoardDOM() {
            // Column bar (1-7 buttons + arrow indicators)
            const colFrag = document.createDocumentFragment();
            this.colBtns = [];
            for (let c = 0; c < COLS; c++) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'col-btn';
                btn.dataset.col = String(c);
                btn.setAttribute('aria-label', `Drop disc in column ${c + 1}`);

                const num = document.createElement('span');
                num.className = 'col-num';
                num.textContent = String(c + 1);

                const arrow = document.createElement('span');
                arrow.className = 'col-arrow';
                arrow.setAttribute('aria-hidden', 'true');

                btn.append(num, arrow);
                colFrag.appendChild(btn);
                this.colBtns.push(btn);
            }
            dom['col-bar'].replaceChildren(colFrag);

            // 6x7 Grid cells
            const gridFrag = document.createDocumentFragment();
            this.cellLayers = [];
            for (let r = 0; r < ROWS; r++) {
                this.cellLayers[r] = [];
                for (let c = 0; c < COLS; c++) {
                    const cell = document.createElement('div');
                    cell.className = 'board-cell';
                    cell.dataset.col = String(c);
                    cell.setAttribute('role', 'gridcell');
                    cell.setAttribute('aria-label', `Row ${r + 1}, Column ${c + 1}`);

                    const back = document.createElement('div');
                    back.className = 'cell-back';

                    const pieceLayer = document.createElement('div');
                    pieceLayer.className = 'cell-piece-layer';

                    const mask = document.createElement('div');
                    mask.className = 'cell-mask';

                    cell.append(back, pieceLayer, mask);
                    gridFrag.appendChild(cell);
                    this.cellLayers[r][c] = pieceLayer;
                }
            }
            dom['game-grid'].replaceChildren(gridFrag);
        },

        bindEvents() {
            // Header buttons
            dom['undo-btn'].addEventListener('click', () => this.undoMove());
            dom['new-round-btn'].addEventListener('click', () => this.openResetModal());
            dom['setup-btn'].addEventListener('click', () => this.openSettings());
            dom['sound-btn'].addEventListener('click', () => Sound.toggle());
            dom['fullscreen-btn'].addEventListener('click', () => this.toggleFullscreen());
            dom['theme-btn'].addEventListener('click', () => this.toggleTheme());

            // Delegated board interactions
            dom['game-grid'].addEventListener('click', (e) => {
                const cell = e.target.closest('.board-cell');
                if (!cell) return;
                this.handleHumanMove(Number(cell.dataset.col));
            });
            dom['game-grid'].addEventListener('pointerover', (e) => {
                const cell = e.target.closest('.board-cell');
                if (!cell) return;
                this.setHoverCol(Number(cell.dataset.col));
            });
            dom['game-grid'].addEventListener('pointerleave', () => this.clearGhost());

            dom['col-bar'].addEventListener('click', (e) => {
                const btn = e.target.closest('.col-btn');
                if (!btn) return;
                this.handleHumanMove(Number(btn.dataset.col));
            });
            dom['col-bar'].addEventListener('pointerover', (e) => {
                const btn = e.target.closest('.col-btn');
                if (!btn) return;
                this.setHoverCol(Number(btn.dataset.col));
            });

            // Settings modal
            dom['setup-close-btn'].addEventListener('click', () => this.closeSettings());
            dom['setup-modal'].addEventListener('click', (e) => {
                if (e.target === dom['setup-modal']) this.closeSettings();
            });
            dom['apply-settings-btn'].addEventListener('click', () => this.applySettings());
            dom['settings-reset-scores-btn'].addEventListener('click', () => {
                this.closeSettings();
                this.resetScoresAndBoard();
            });

            dom['mode-toggle'].addEventListener('click', (e) => {
                const btn = e.target.closest('[data-mode]');
                if (!btn || !this.draft) return;
                Sound.playClick();
                this.draft.mode = btn.dataset.mode;
                if (this.draft.mode === 'ai' && (!dom['input-p2'].value.trim() || dom['input-p2'].value.trim() === 'Team 2')) {
                    dom['input-p2'].value = 'Computer';
                } else if (this.draft.mode === 'pvp' && dom['input-p2'].value.trim() === 'Computer') {
                    dom['input-p2'].value = 'Team 2';
                }
                this.syncSettingsDraftUI();
            });

            dom['ai-diff-toggle'].addEventListener('click', (e) => {
                const btn = e.target.closest('[data-diff]');
                if (!btn || !this.draft) return;
                Sound.playClick();
                this.draft.aiDiff = btn.dataset.diff;
                this.syncSettingsDraftUI();
            });

            dom['timer-toggle'].addEventListener('click', (e) => {
                const btn = e.target.closest('[data-timer]');
                if (!btn || !this.draft) return;
                Sound.playClick();
                this.draft.timerSec = Number(btn.dataset.timer);
                this.syncSettingsDraftUI();
            });

            dom['starter-toggle'].addEventListener('click', (e) => {
                const btn = e.target.closest('[data-starter]');
                if (!btn || !this.draft) return;
                Sound.playClick();
                this.draft.starterRule = btn.dataset.starter;
                this.syncSettingsDraftUI();
            });

            dom['color-picker-p1'].addEventListener('click', (e) => {
                const btn = e.target.closest('[data-color]');
                if (!btn || btn.disabled || !this.draft) return;
                Sound.playClick();
                this.draft.colors[1] = btn.dataset.color;
                this.renderColorPickers();
            });

            dom['color-picker-p2'].addEventListener('click', (e) => {
                const btn = e.target.closest('[data-color]');
                if (!btn || btn.disabled || !this.draft) return;
                Sound.playClick();
                this.draft.colors[2] = btn.dataset.color;
                this.renderColorPickers();
            });

            // Enter key inside name inputs applies settings
            [dom['input-p1'], dom['input-p2']].forEach(input => {
                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        this.applySettings();
                    }
                });
            });

            // Result modal
            dom['play-again-btn'].addEventListener('click', () => {
                Sound.playClick();
                this.startNewRound();
            });
            dom['view-board-btn'].addEventListener('click', () => {
                Sound.playClick();
                dom['result-modal'].classList.add('is-hidden');
            });
            dom['result-modal'].addEventListener('click', (e) => {
                if (e.target === dom['result-modal']) dom['result-modal'].classList.add('is-hidden');
            });

            // Reset modal
            dom['reset-board-confirm-btn'].addEventListener('click', () => {
                Sound.playClick();
                this.closeResetModal();
                this.startNewRound();
            });
            dom['reset-all-confirm-btn'].addEventListener('click', () => {
                Sound.playClick();
                this.closeResetModal();
                this.resetScoresAndBoard();
            });
            dom['reset-cancel-btn'].addEventListener('click', () => this.closeResetModal());
            dom['reset-modal'].addEventListener('click', (e) => {
                if (e.target === dom['reset-modal']) this.closeResetModal();
            });

            // Keyboard & Fullscreen
            document.addEventListener('keydown', (e) => this.handleKey(e));
            document.addEventListener('fullscreenchange', () => this.syncFullscreenIcon());
        },

        validateColors(colorsObj) {
            if (!COLORS[colorsObj[1]]) colorsObj[1] = 'pink';
            if (!COLORS[colorsObj[2]]) colorsObj[2] = 'green';
            if (colorsObj[1] === colorsObj[2]) {
                colorsObj[2] = COLOR_KEYS.find(c => c !== colorsObj[1]) || 'green';
            }
        },

        applyTeamVisuals() {
            const c1 = COLORS[this.colors[1]];
            const c2 = COLORS[this.colors[2]];

            dom['p1-card'].style.setProperty('--team-color', c1.hex);
            dom['p1-disc-badge'].style.setProperty('--team-color', c1.hex);
            dom['p1-score'].style.color = c1.hex;
            dom['p1-name-display'].textContent = this.names[1];

            dom['p2-card'].style.setProperty('--team-color', c2.hex);
            dom['p2-disc-badge'].style.setProperty('--team-color', c2.hex);
            dom['p2-score'].style.color = c2.hex;
            dom['p2-name-display'].textContent = this.names[2];

            this.colBtns.forEach(btn => {
                btn.classList.toggle('hide-nums', !this.showColNums);
            });

            const modeLabel = this.mode === 'ai'
                ? `vs AI (${this.aiDiff[0].toUpperCase()}${this.aiDiff.slice(1)})`
                : '2 Teams';
            const timerLabel = this.timerSec > 0 ? ` · ${this.timerSec}s` : '';
            dom['rule-badge'].textContent = `7×6 · 4 in a row · ${modeLabel}${timerLabel}`;
        },

        clearAllTimers() {
            this.dropTimers.forEach(id => clearTimeout(id));
            this.dropTimers.clear();
            if (this.gameOverTimer) {
                clearTimeout(this.gameOverTimer);
                this.gameOverTimer = null;
            }
            if (this.aiTimer) {
                clearTimeout(this.aiTimer);
                this.aiTimer = null;
            }
            this.stopTurnTimer();
        },

        stopTurnTimer() {
            if (this.turnInterval) {
                clearInterval(this.turnInterval);
                this.turnInterval = null;
            }
        },

        startTurnTimer() {
            this.stopTurnTimer();
            if (this.timerSec <= 0 || !this.gameActive || this.isAiTurn()) {
                dom['timer-wrap'].classList.add('is-hidden');
                return;
            }
            this.turnRemaining = this.timerSec;
            dom['timer-wrap'].classList.remove('is-hidden');
            this.renderTimerUI();

            this.turnInterval = setInterval(() => {
                if (!this.gameActive || this.isModalOpen()) return;
                this.turnRemaining = Math.max(0, this.turnRemaining - 0.2);
                this.renderTimerUI();
                if (this.turnRemaining <= 0) {
                    this.stopTurnTimer();
                    Sound.playTimeout();
                    const skippedName = this.names[this.currentPlayer];
                    this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;
                    showToast(`Time's up for ${skippedName}! Turn passed.`, 'warning');
                    this.updateUI();
                    this.setHoverCol(this.hoverCol);
                    this.maybeTriggerAiTurn();
                    this.startTurnTimer();
                }
            }, 200);
        },

        renderTimerUI() {
            const ratio = this.timerSec > 0 ? Math.max(0, Math.min(1, this.turnRemaining / this.timerSec)) : 1;
            dom['timer-bar'].style.transform = `scaleX(${ratio})`;
            dom['timer-bar'].classList.toggle('is-warning', ratio <= 0.5 && ratio > 0.25);
            dom['timer-bar'].classList.toggle('is-danger', ratio <= 0.25);
            dom['timer-text'].textContent = `${Math.ceil(this.turnRemaining)}s`;
        },

        isAiTurn() {
            return this.mode === 'ai' && this.currentPlayer === 2;
        },

        getNextStarter() {
            if (this.starterRule === 'p1') return 1;
            if (this.starterRule === 'loser') return this.lastLoser || 1;
            return this.round % 2 === 1 ? 1 : 2;
        },

        startNewRound() {
            this.clearAllTimers();
            this.isAiThinking = false;
            this.board = this.createEmptyBoard();
            this.moveHistory = [];
            this.lastMove = null;
            this.winningCells = [];
            this.ghostPos = null;
            this.gameActive = true;
            this.currentPlayer = this.getNextStarter();

            for (let r = 0; r < ROWS; r++) {
                for (let c = 0; c < COLS; c++) {
                    this.cellLayers[r][c].replaceChildren();
                }
            }

            dom['result-modal'].classList.add('is-hidden');
            this.applyTeamVisuals();
            this.updateUI();
            this.setHoverCol(3);
            this.startTurnTimer();
            this.maybeTriggerAiTurn();
            this.persist();
        },

        resetScoresAndBoard() {
            this.scores = { 1: 0, 2: 0 };
            this.draws = 0;
            this.round = 1;
            this.lastLoser = 2;
            this.startNewRound();
            showToast('Match scores reset to 0–0.', 'info');
        },

        clearGhost() {
            if (!this.ghostPos) return;
            const [r, c] = this.ghostPos;
            const layer = this.cellLayers[r]?.[c];
            if (layer) {
                const ghost = layer.querySelector('.piece-ghost');
                if (ghost) ghost.remove();
            }
            this.ghostPos = null;
        },

        setHoverCol(col) {
            if (col < 0 || col >= COLS) return;
            this.hoverCol = col;
            const activeColor = COLORS[this.colors[this.currentPlayer]];
            const canPreview = this.gameActive && !this.isAiThinking && !this.isAiTurn();

            for (let c = 0; c < COLS; c++) {
                const btn = this.colBtns[c];
                const isFull = this.board[0][c] !== 0;
                btn.classList.toggle('is-full', isFull);
                const isActive = canPreview && c === col && !isFull;
                btn.classList.toggle('is-active', isActive);
                if (isActive) {
                    btn.style.setProperty('--hover-color', activeColor.hex);
                    btn.style.setProperty('--hover-on-color', activeColor.onHex);
                }
            }

            this.clearGhost();
            if (!canPreview) return;
            const targetRow = getDropRowFromBoard(this.board, col);
            if (targetRow === -1) return;

            const ghost = document.createElement('div');
            ghost.className = 'piece-ghost';
            ghost.style.setProperty('--ghost-color', activeColor.hex);
            this.cellLayers[targetRow][col].appendChild(ghost);
            this.ghostPos = [targetRow, col];
        },

        handleHumanMove(col) {
            if (!this.gameActive || this.isAiThinking || this.isAiTurn()) return;
            this.executeMove(col);
        },

        executeMove(col) {
            if (!this.gameActive) return false;
            const row = getDropRowFromBoard(this.board, col);
            if (row === -1) return false;

            const player = this.currentPlayer;
            this.clearGhost();
            this.stopTurnTimer();
            Sound.playClick();

            this.board[row][col] = player;
            this.moveHistory.push({ row, col, player });
            this.updateLastMoveMarker(row, col);
            this.renderDroppedPiece(row, col, player);

            const winLine = checkWinOnBoard(this.board, row, col, player);
            if (winLine) {
                this.gameActive = false;
                this.winningCells = winLine;
                this.updateUI();
                this.gameOverTimer = setTimeout(() => {
                    this.highlightWin(winLine);
                    Sound.playWin();
                    this.finishGame(player);
                    this.gameOverTimer = null;
                }, 460);
                this.persist();
                return true;
            }

            if (this.board[0].every(cell => cell !== 0)) {
                this.gameActive = false;
                this.updateUI();
                this.gameOverTimer = setTimeout(() => {
                    Sound.playDraw();
                    this.finishGame(0);
                    this.gameOverTimer = null;
                }, 460);
                this.persist();
                return true;
            }

            this.currentPlayer = player === 1 ? 2 : 1;
            this.updateUI();
            this.setHoverCol(col);
            this.startTurnTimer();
            this.maybeTriggerAiTurn();
            this.persist();
            return true;
        },

        maybeTriggerAiTurn() {
            if (!this.gameActive || !this.isAiTurn()) return;
            this.isAiThinking = true;
            this.setHoverCol(this.hoverCol);
            dom['status-text'].textContent = `${this.names[2]} is thinking...`;

            this.aiTimer = setTimeout(() => {
                this.aiTimer = null;
                this.isAiThinking = false;
                if (!this.gameActive || !this.isAiTurn()) return;
                const col = pickAiMove(this.board, this.aiDiff, 2);
                if (col >= 0) this.executeMove(col);
            }, 420);
        },

        updateLastMoveMarker(row, col) {
            if (this.lastMove) {
                const prev = this.cellLayers[this.lastMove.row]?.[this.lastMove.col]?.querySelector('.piece');
                if (prev) prev.classList.remove('is-last-move');
            }
            this.lastMove = { row, col };
        },

        renderDroppedPiece(row, col, player) {
            const layer = this.cellLayers[row][col];
            const piece = document.createElement('div');
            piece.className = `piece disc-${this.colors[player]} is-drop-anim is-last-move`;
            piece.style.setProperty('--start-y', `${-(row + 1.4) * 118}%`);
            layer.replaceChildren(piece);

            const tid = setTimeout(() => {
                this.dropTimers.delete(tid);
                Sound.playDrop();
                const shell = dom['board-shell'];
                if (shell) {
                    shell.classList.remove('shake-anim');
                    void shell.offsetWidth;
                    shell.classList.add('shake-anim');
                }
            }, 390);
            this.dropTimers.add(tid);
        },

        highlightWin(line) {
            for (const [r, c] of line) {
                const piece = this.cellLayers[r]?.[c]?.querySelector('.piece');
                if (piece) piece.classList.add('is-win');
            }
        },

        undoMove() {
            if (this.moveHistory.length === 0) return;
            // Cancel pending AI / end timers
            if (this.aiTimer) {
                clearTimeout(this.aiTimer);
                this.aiTimer = null;
                this.isAiThinking = false;
            }
            if (!this.gameActive) return;

            this.dropTimers.forEach(id => clearTimeout(id));
            this.dropTimers.clear();
            this.clearGhost();

            const steps = (this.mode === 'ai' && this.currentPlayer === 1 && this.moveHistory.length >= 2) ? 2 : 1;
            let lastUndone = null;
            for (let i = 0; i < steps; i++) {
                const move = this.moveHistory.pop();
                if (!move) break;
                this.board[move.row][move.col] = 0;
                this.cellLayers[move.row][move.col].replaceChildren();
                lastUndone = move;
            }

            if (this.moveHistory.length > 0) {
                const prev = this.moveHistory[this.moveHistory.length - 1];
                this.lastMove = { row: prev.row, col: prev.col };
                const prevPiece = this.cellLayers[prev.row][prev.col].querySelector('.piece');
                if (prevPiece) prevPiece.classList.add('is-last-move');
            } else {
                this.lastMove = null;
            }

            if (lastUndone) {
                this.currentPlayer = lastUndone.player;
                this.hoverCol = lastUndone.col;
            }

            Sound.playClick();
            this.updateUI();
            this.setHoverCol(this.hoverCol);
            this.startTurnTimer();
            this.persist();
        },

        finishGame(winner) {
            this.stopTurnTimer();
            this.round++;

            if (winner === 1 || winner === 2) {
                this.scores[winner]++;
                this.lastLoser = winner === 1 ? 2 : 1;
                const winColor = COLORS[this.colors[winner]];
                const name = this.names[winner];

                dom['result-badge'].style.backgroundColor = winColor.hex;
                dom['result-badge'].style.color = winColor.onHex;
                dom['result-badge'].style.transform = 'rotate(6deg)';
                setIcon(dom['result-icon-slot'], 'trophy', 'w-9 h-9');
                dom['result-kicker'].textContent = 'Winner';
                dom['result-title'].textContent = name;
                dom['result-title'].style.color = winColor.hex;
                dom['result-subtitle'].textContent = `Connected four in ${this.moveHistory.length} moves!`;
                dom['status-text'].textContent = `${name} wins!`;

                this.launchConfetti(winColor.hex);
            } else {
                this.draws++;
                dom['result-badge'].style.backgroundColor = 'var(--color-blue)';
                dom['result-badge'].style.color = 'var(--on-blue)';
                dom['result-badge'].style.transform = 'rotate(-4deg)';
                setIcon(dom['result-icon-slot'], 'scale', 'w-9 h-9');
                dom['result-kicker'].textContent = 'Board Full';
                dom['result-title'].textContent = "It's a Draw!";
                dom['result-title'].style.color = 'var(--blue-ink)';
                dom['result-subtitle'].textContent = 'Every column is filled — rematch?';
                dom['status-text'].textContent = 'Draw!';
            }

            this.updateUI();
            dom['p1-card'].classList.toggle('is-winner', winner === 1);
            dom['p2-card'].classList.toggle('is-winner', winner === 2);
            dom['result-modal'].classList.remove('is-hidden');
            this.persist();
        },

        launchConfetti(colorHex) {
            if (typeof window.confetti !== 'function') return;
            if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            window.confetti({
                particleCount: 85,
                spread: 72,
                origin: { y: 0.6 },
                colors: [colorHex, '#ffd166', '#06d6a0', '#118ab2', '#ffffff']
            });
        },

        updateUI() {
            dom['p1-score'].textContent = String(this.scores[1]);
            dom['p2-score'].textContent = String(this.scores[2]);
            dom['draws-score'].textContent = String(this.draws);
            dom['round-badge'].textContent = `Round ${this.round}`;
            dom['move-count-badge'].textContent = `${this.moveHistory.length} ${this.moveHistory.length === 1 ? 'move' : 'moves'}`;

            const canUndo = this.moveHistory.length > 0 && this.gameActive;
            dom['undo-btn'].disabled = !canUndo;

            const p1Active = this.gameActive && this.currentPlayer === 1;
            const p2Active = this.gameActive && this.currentPlayer === 2;

            dom['p1-card'].classList.toggle('is-active', p1Active);
            dom['p1-card'].classList.toggle('is-dimmed', this.gameActive && !p1Active);
            dom['p1-card'].classList.remove('is-winner');
            dom['p1-turn-tag'].textContent = p1Active ? 'Playing' : 'Waiting';

            dom['p2-card'].classList.toggle('is-active', p2Active);
            dom['p2-card'].classList.toggle('is-dimmed', this.gameActive && !p2Active);
            dom['p2-card'].classList.remove('is-winner');
            dom['p2-turn-tag'].textContent = p2Active ? (this.isAiThinking ? 'Thinking' : 'Playing') : 'Waiting';

            if (this.gameActive) {
                const activeName = this.names[this.currentPlayer];
                dom['status-text'].textContent = `${activeName}'s turn`;
                dom['status-text'].style.color = COLORS[this.colors[this.currentPlayer]].hex;
            }
            this.broadcastState?.();
        },

        renderPersistedBoard() {
            for (let r = 0; r < ROWS; r++) {
                for (let c = 0; c < COLS; c++) {
                    const p = this.board[r][c];
                    const layer = this.cellLayers[r][c];
                    if (p === 1 || p === 2) {
                        const piece = document.createElement('div');
                        const isLast = this.lastMove && this.lastMove.row === r && this.lastMove.col === c;
                        piece.className = `piece disc-${this.colors[p]}${isLast ? ' is-last-move' : ''}`;
                        layer.replaceChildren(piece);
                    } else {
                        layer.replaceChildren();
                    }
                }
            }
        },

        // --- Settings Modal ---
        openSettings() {
            Sound.playClick();
            this.draft = {
                mode: this.mode,
                aiDiff: this.aiDiff,
                timerSec: this.timerSec,
                starterRule: this.starterRule,
                showColNums: this.showColNums,
                colors: { 1: this.colors[1], 2: this.colors[2] }
            };
            dom['input-p1'].value = this.names[1];
            dom['input-p2'].value = this.names[2];
            dom['toggle-col-nums'].checked = this.showColNums;
            this.syncSettingsDraftUI();
            this.renderColorPickers();
            dom['setup-modal'].classList.remove('is-hidden');
        },

        closeSettings() {
            dom['setup-modal'].classList.add('is-hidden');
            this.draft = null;
        },

        syncSettingsDraftUI() {
            if (!this.draft) return;
            dom['mode-toggle'].querySelectorAll('[data-mode]').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.mode === this.draft.mode);
            });
            dom['ai-diff-group'].classList.toggle('is-hidden', this.draft.mode !== 'ai');
            dom['label-p2'].textContent = this.draft.mode === 'ai' ? 'Computer Name' : 'Team 2';
            dom['ai-diff-toggle'].querySelectorAll('[data-diff]').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.diff === this.draft.aiDiff);
            });
            dom['timer-toggle'].querySelectorAll('[data-timer]').forEach(btn => {
                btn.classList.toggle('is-active', Number(btn.dataset.timer) === this.draft.timerSec);
            });
            dom['starter-toggle'].querySelectorAll('[data-starter]').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.starter === this.draft.starterRule);
            });
        },

        renderColorPickers() {
            if (!this.draft) return;
            [1, 2].forEach(playerNum => {
                const container = dom[playerNum === 1 ? 'color-picker-p1' : 'color-picker-p2'];
                const frag = document.createDocumentFragment();
                const otherColor = this.draft.colors[playerNum === 1 ? 2 : 1];

                COLOR_KEYS.forEach(key => {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.dataset.color = key;
                    const selected = this.draft.colors[playerNum] === key;
                    const taken = otherColor === key;
                    btn.className = `swatch-btn${selected ? ' is-selected' : ''}`;
                    btn.style.backgroundColor = COLORS[key].hex;
                    btn.disabled = taken;
                    btn.setAttribute('aria-label', `${COLORS[key].label} for Team ${playerNum}`);
                    btn.setAttribute('aria-pressed', String(selected));
                    frag.appendChild(btn);
                });
                container.replaceChildren(frag);
            });
        },

        applySettings() {
            if (!this.draft) return;
            Sound.playClick();
            const modeChanged = this.mode !== this.draft.mode;

            this.mode = this.draft.mode;
            this.aiDiff = this.draft.aiDiff;
            this.timerSec = this.draft.timerSec;
            this.starterRule = this.draft.starterRule;
            this.showColNums = dom['toggle-col-nums'].checked;

            this.names[1] = dom['input-p1'].value.trim() || 'Team 1';
            this.names[2] = dom['input-p2'].value.trim() || (this.mode === 'ai' ? 'Computer' : 'Team 2');
            this.colors = { 1: this.draft.colors[1], 2: this.draft.colors[2] };
            this.validateColors(this.colors);

            this.closeSettings();
            this.applyTeamVisuals();
            this.renderPersistedBoard();
            this.updateUI();
            this.setHoverCol(this.hoverCol);

            if (modeChanged && this.moveHistory.length === 0) {
                this.maybeTriggerAiTurn();
            }
            this.startTurnTimer();
            this.persist();
            showToast('Settings updated.', 'success');
        },

        openResetModal() {
            Sound.playClick();
            dom['reset-modal'].classList.remove('is-hidden');
        },

        closeResetModal() {
            dom['reset-modal'].classList.add('is-hidden');
        },

        // --- Theme & Fullscreen ---
        toggleTheme() {
            const isDark = !document.documentElement.classList.contains('dark');
            if (window.KlassKitTheme && typeof window.KlassKitTheme.setDark === 'function') {
                window.KlassKitTheme.setDark(isDark);
            } else {
                document.documentElement.classList.toggle('dark', isDark);
            }
            localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
            this.syncThemeIcon();
        },

        syncThemeIcon() {
            const isDark = document.documentElement.classList.contains('dark');
            setIcon(dom['theme-icon-slot'], isDark ? 'sun' : 'moon', isDark ? 'text-orange' : '');
        },

        toggleFullscreen() {
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen?.().catch(() => {});
            } else {
                document.exitFullscreen?.().catch(() => {});
            }
        },

        syncFullscreenIcon() {
            const isFull = Boolean(document.fullscreenElement);
            setIcon(dom['fullscreen-icon-slot'], isFull ? 'minimize-2' : 'maximize-2');
        },

        // --- Keyboard Shortcuts ---
        isModalOpen() {
            return !dom['setup-modal'].classList.contains('is-hidden')
                || !dom['result-modal'].classList.contains('is-hidden')
                || !dom['reset-modal'].classList.contains('is-hidden');
        },

        handleKey(e) {
            if (e.key === 'Escape') {
                if (!dom['reset-modal'].classList.contains('is-hidden')) {
                    this.closeResetModal();
                    return;
                }
                if (!dom['result-modal'].classList.contains('is-hidden')) {
                    dom['result-modal'].classList.add('is-hidden');
                    return;
                }
                if (!dom['setup-modal'].classList.contains('is-hidden')) {
                    this.closeSettings();
                    return;
                }
            }

            const tag = e.target?.tagName?.toUpperCase() || '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
            if (this.isModalOpen()) return;

            if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
                e.preventDefault();
                this.undoMove();
                return;
            }
            if (e.ctrlKey || e.metaKey || e.altKey) return;

            const k = e.key.toLowerCase();
            if (k === 'm') {
                e.preventDefault();
                Sound.toggle();
            } else if (k === 'f') {
                e.preventDefault();
                this.toggleFullscreen();
            } else if (k === 's') {
                e.preventDefault();
                this.openSettings();
            } else if (k === 'r') {
                e.preventDefault();
                this.openResetModal();
            } else if (k === 'z' || k === 'u') {
                e.preventDefault();
                this.undoMove();
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                this.setHoverCol(Math.max(0, this.hoverCol - 1));
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                this.setHoverCol(Math.min(COLS - 1, this.hoverCol + 1));
            } else if (e.key === 'Enter' || e.key === ' ') {
                if (tag === 'BUTTON') return;
                e.preventDefault();
                this.handleHumanMove(this.hoverCol);
            } else if (e.key >= '1' && e.key <= '7') {
                e.preventDefault();
                const col = Number(e.key) - 1;
                this.setHoverCol(col);
                this.handleHumanMove(col);
            }
        },

        // --- Persistence (Local + Cloud backward-compatible) ---
        persist() {
            const settings = {
                mode: this.mode,
                aiDiff: this.aiDiff,
                timerSec: this.timerSec,
                starterRule: this.starterRule,
                showColNums: this.showColNums,
                names: this.names,
                colors: this.colors
            };
            try {
                localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
            } catch (_) {}

            if (this.syncTimer) clearTimeout(this.syncTimer);
            this.syncTimer = setTimeout(() => {
                if (typeof window.saveProgress !== 'function') return;
                window.saveProgress(CLOUD_KEY, {
                    names: this.names,
                    colors: this.colors,
                    scores: this.scores,
                    draws: this.draws,
                    round: this.round,
                    board: this.board,
                    currentPlayer: this.currentPlayer,
                    moveHistory: this.moveHistory,
                    gameActive: this.gameActive,
                    mode: this.mode,
                    aiDiff: this.aiDiff,
                    timerSec: this.timerSec,
                    starterRule: this.starterRule,
                    showColNums: this.showColNums
                });
            }, 900);
        },

        loadLocalSettings() {
            try {
                const raw = localStorage.getItem(SETTINGS_KEY);
                if (!raw) return;
                const s = JSON.parse(raw);
                if (s.mode === 'pvp' || s.mode === 'ai') this.mode = s.mode;
                if (s.aiDiff === 'easy' || s.aiDiff === 'medium' || s.aiDiff === 'hard') this.aiDiff = s.aiDiff;
                if ([0, 10, 15, 20, 30].includes(Number(s.timerSec))) this.timerSec = Number(s.timerSec);
                if (['alternate', 'p1', 'loser'].includes(s.starterRule)) this.starterRule = s.starterRule;
                if (typeof s.showColNums === 'boolean') this.showColNums = s.showColNums;
                if (s.names && s.names[1] && s.names[2]) this.names = { 1: s.names[1], 2: s.names[2] };
                if (s.colors) {
                    this.colors = { 1: s.colors[1], 2: s.colors[2] };
                    this.validateColors(this.colors);
                }
            } catch (_) {}
        },

        async boot() {
            cacheDom();
            this.board = this.createEmptyBoard();
            this.loadLocalSettings();
            this.buildBoardDOM();
            this.bindEvents();
            this.applyTeamVisuals();
            this.syncThemeIcon();
            Sound.syncUI();
            refreshIcons();

            this.updateUI();
            this.setHoverCol(3);

            // Auth guard & cloud hydration without blocking initial board render
            if (typeof window.requireAuth === 'function') {
                await window.requireAuth();
            }

            if (typeof window.loadProgress === 'function') {
                try {
                    const cloud = await window.loadProgress(CLOUD_KEY);
                    if (cloud && typeof cloud === 'object') {
                        if (cloud.names) this.names = { 1: cloud.names[1] || 'Team 1', 2: cloud.names[2] || 'Team 2' };
                        if (cloud.colors) {
                            this.colors = { 1: cloud.colors[1], 2: cloud.colors[2] };
                            this.validateColors(this.colors);
                        }
                        if (cloud.scores) {
                            this.scores = { 1: Number(cloud.scores[1]) || 0, 2: Number(cloud.scores[2]) || 0 };
                        }
                        if (typeof cloud.draws === 'number') this.draws = cloud.draws;
                        if (typeof cloud.round === 'number' && cloud.round >= 1) this.round = cloud.round;
                        if (cloud.mode === 'pvp' || cloud.mode === 'ai') this.mode = cloud.mode;
                        if (cloud.aiDiff === 'easy' || cloud.aiDiff === 'medium' || cloud.aiDiff === 'hard') this.aiDiff = cloud.aiDiff;
                        if ([0, 10, 15, 20, 30].includes(Number(cloud.timerSec))) this.timerSec = Number(cloud.timerSec);
                        if (['alternate', 'p1', 'loser'].includes(cloud.starterRule)) this.starterRule = cloud.starterRule;
                        if (typeof cloud.showColNums === 'boolean') this.showColNums = cloud.showColNums;

                        // Restore active in-progress board if user hasn't started making moves yet
                        if (this.moveHistory.length === 0 && cloud.gameActive && Array.isArray(cloud.board) && cloud.board.length === ROWS) {
                            this.board = cloud.board;
                            this.currentPlayer = cloud.currentPlayer === 2 ? 2 : 1;
                            this.moveHistory = Array.isArray(cloud.moveHistory) ? cloud.moveHistory : [];
                            if (this.moveHistory.length > 0) {
                                const last = this.moveHistory[this.moveHistory.length - 1];
                                this.lastMove = { row: last.row, col: last.col };
                            }
                            this.renderPersistedBoard();
                        }
                        this.applyTeamVisuals();
                        this.updateUI();
                        this.setHoverCol(this.hoverCol);
                    }
                } catch (_) {}
            }

            this.startTurnTimer();
            const isSvPlayer = new URLSearchParams(location.search).has('player') || new URLSearchParams(location.search).has('sv');
            const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('connect-four-sync') : null;
            this.broadcastState = () => {
                if (!bc || isSvPlayer) return;
                try {
                    bc.postMessage({
                        type: 'state-update',
                        board: this.board,
                        currentPlayer: this.currentPlayer,
                        scores: this.scores,
                        draws: this.draws,
                        round: this.round,
                        names: this.names,
                        colors: this.colors,
                        lastMove: this.lastMove,
                        moveCount: this.moveHistory.length,
                        gameActive: this.gameActive,
                        statusText: dom['status-text']?.textContent || '',
                        statusColor: dom['status-text']?.style.color || ''
                    });
                } catch (_) {}
            };
            if (bc) {
                if (isSvPlayer) {
                    let retryId = null;
                    bc.onmessage = (evt) => {
                        const d = evt && evt.data;
                        if (!d || d.type !== 'state-update' || !Array.isArray(d.board)) return;
                        if (retryId) { clearInterval(retryId); retryId = null; }
                        this.board = d.board;
                        this.currentPlayer = d.currentPlayer === 2 ? 2 : 1;
                        if (d.scores) this.scores = d.scores;
                        if (typeof d.draws === 'number') this.draws = d.draws;
                        if (typeof d.round === 'number') this.round = d.round;
                        if (d.names) this.names = d.names;
                        if (d.colors) this.colors = d.colors;
                        this.lastMove = d.lastMove || null;
                        this.gameActive = Boolean(d.gameActive);
                        this.applyTeamVisuals();
                        this.renderPersistedBoard();
                        if (dom['p1-score']) dom['p1-score'].textContent = String(this.scores[1]);
                        if (dom['p2-score']) dom['p2-score'].textContent = String(this.scores[2]);
                        if (dom['draws-score']) dom['draws-score'].textContent = String(this.draws);
                        if (dom['round-badge']) dom['round-badge'].textContent = `Round ${this.round}`;
                        if (dom['move-count-badge']) dom['move-count-badge'].textContent = `${d.moveCount || 0} ${(d.moveCount || 0) === 1 ? 'move' : 'moves'}`;
                        if (dom['status-text'] && d.statusText) {
                            dom['status-text'].textContent = d.statusText;
                            if (d.statusColor) dom['status-text'].style.color = d.statusColor;
                        }
                        dom['p1-card']?.classList.toggle('is-active', this.gameActive && this.currentPlayer === 1);
                        dom['p2-card']?.classList.toggle('is-active', this.gameActive && this.currentPlayer === 2);
                        dom['p1-card']?.classList.toggle('is-dimmed', this.gameActive && this.currentPlayer !== 1);
                        dom['p2-card']?.classList.toggle('is-dimmed', this.gameActive && this.currentPlayer !== 2);
                    };
                    const ping = () => { try { bc.postMessage({ type: 'player-ready' }); } catch (_) {} };
                    ping();
                    retryId = setInterval(ping, 700);
                } else {
                    bc.onmessage = (evt) => {
                        if (evt.data?.type === 'player-ready') this.broadcastState();
                    };
                    document.querySelector('[data-kk-sv-broadcast]')?.addEventListener('click', () => {
                        setTimeout(() => this.broadcastState(), 250);
                    });
                }
            }
        }
    };

    window.Game = Game;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => Game.boot());
    } else {
        Game.boot();
    }
})();
