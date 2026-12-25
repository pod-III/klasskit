/* ============================================
   TIC-TAC-TOE — Classroom Grid Strategy
   Refactored IIFE Engine with AI, Vanishing Mode,
   Undo, Turn Timer, Web Audio SFX & Keyboard Nav
   ============================================ */
(function (global) {
    'use strict';

    const STORAGE_KEY = 'connect_n';
    const THEME_KEY = 'theme_tic-tac-toe';

    const GRID_WIN_LENGTH = {
        3: 3,
        4: 4,
        5: 4,
        7: 5
    };

    const MARK_PAIRS = [
        { id: 'xo', X: 'X', O: 'O', label: 'X / O' },
        { id: 'star-heart', X: '★', O: '♥', label: '★ / ♥' },
        { id: 'shape', X: '▲', O: '●', label: '▲ / ●' },
        { id: 'bolt-moon', X: '⚡', O: '🌙', label: '⚡ / 🌙' }
    ];

    const DIRECTIONS = [
        { r: 0, c: 1 },
        { r: 1, c: 0 },
        { r: 1, c: 1 },
        { r: 1, c: -1 }
    ];

    const WIN_LINES_3 = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6]
    ];

    const state = {
        gridSize: 3,
        winLength: 3,
        mode: 'pvp',
        aiLevel: 'medium',
        ruleMode: 'classic',
        firstPlayer: 'X',
        nextStarter: 'X',
        timerSec: 0,
        showNumbers: true,
        soundEnabled: true,
        markPairId: 'xo',
        names: { X: 'Team X', O: 'Team O' },
        scores: { X: 0, O: 0, Tie: 0 },
        round: 1,
        currentPlayer: 'X',
        board: [],
        history: [],          // Stack of { player, index, removedIndex, prevRemaining }
        markQueues: { X: [], O: [] },
        isActive: false,
        isAiThinking: false,
        winner: null,
        winPath: null,
        lastIndex: -1,
        focusIndex: 0,
        pending: null,
        aiTimer: null,
        turnInterval: null,
        turnDeadline: 0,
        saveTimer: null,
        drawerOpen: false
    };

    const dom = {};
    let audioCtx = null;
    const reducedMotion = Boolean(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);

    function sizeToWin(n) {
        return GRID_WIN_LENGTH[n] || 3;
    }

    function getMarkPair() {
        return MARK_PAIRS.find(p => p.id === state.markPairId) || MARK_PAIRS[0];
    }

    function getMark(player) {
        const pair = getMarkPair();
        return player === 'X' ? pair.X : pair.O;
    }

    function getPlayerName(player) {
        if (state.mode === 'ai' && player === 'O') {
            return state.names.O === 'Team O' ? 'Computer' : state.names.O;
        }
        if (state.mode === 'ai' && player === 'X' && state.names.X === 'Team X') {
            return 'You';
        }
        return state.names[player] || (player === 'X' ? 'Team X' : 'Team O');
    }

    function maxMarksPerPlayer() {
        return sizeToWin(state.gridSize);
    }

    function getExpiringIndex(player) {
        if (state.ruleMode !== 'vanishing' || !state.isActive) return -1;
        const queue = state.markQueues[player];
        return queue.length >= maxMarksPerPlayer() ? queue[0] : -1;
    }

    function opposite(player) {
        return player === 'X' ? 'O' : 'X';
    }

    /* --- Safe Icon Helper (scoped to avoid full-document thrashing) --- */
    function refreshIcons(rootEl) {
        if (!global.lucide || typeof global.lucide.createIcons !== 'function') return;
        try {
            if (rootEl) {
                global.lucide.createIcons({ root: rootEl });
            } else {
                global.lucide.createIcons();
            }
        } catch (_err) {
            global.lucide.createIcons();
        }
    }

    function setSlotIcon(slotEl, iconName, extraClass) {
        if (!slotEl) return;
        const i = document.createElement('i');
        i.setAttribute('data-lucide', iconName);
        i.className = extraClass || 'w-4 h-4';
        slotEl.replaceChildren(i);
        refreshIcons(slotEl);
    }

    /* --- Lazy Web Audio SFX --- */
    function getAudioCtx() {
        if (!state.soundEnabled) return null;
        if (!audioCtx) {
            const Ctx = global.AudioContext || global.webkitAudioContext;
            if (!Ctx) return null;
            audioCtx = new Ctx();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }
        return audioCtx;
    }

    function playTone(freq, duration, type, volume, delay, slideTo) {
        const ctx = getAudioCtx();
        if (!ctx) return;
        const start = ctx.currentTime + (delay || 0);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type || 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        if (slideTo) {
            osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
        }
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(volume || 0.08, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration + 0.02);
    }

    const sfx = {
        placeX() {
            playTone(392, 0.1, 'triangle', 0.09, 0, 523.25);
        },
        placeO() {
            playTone(329.63, 0.11, 'sine', 0.09, 0, 440);
        },
        vanish() {
            playTone(260, 0.09, 'sine', 0.04, 0.02, 160);
        },
        undo() {
            playTone(340, 0.07, 'triangle', 0.055, 0, 220);
        },
        timeout() {
            playTone(240, 0.12, 'sawtooth', 0.045, 0, 180);
            playTone(200, 0.16, 'sawtooth', 0.04, 0.13, 140);
        },
        win() {
            playTone(523.25, 0.14, 'triangle', 0.085, 0);
            playTone(659.25, 0.14, 'triangle', 0.085, 0.1);
            playTone(783.99, 0.2, 'triangle', 0.09, 0.2);
            playTone(1046.5, 0.34, 'triangle', 0.08, 0.32);
        },
        draw() {
            playTone(349.23, 0.16, 'sine', 0.06, 0);
            playTone(311.13, 0.24, 'sine', 0.055, 0.15);
        }
    };

    /* --- Toast / Confirm Integration --- */
    function notify(message, type) {
        if (global.KlassKitModalToast && typeof global.KlassKitModalToast.toast === 'function') {
            global.KlassKitModalToast.toast(message, type || 'info', { duration: 2200 });
        }
    }

    async function confirmAction(title, message) {
        if (global.KlassKitModalToast && typeof global.KlassKitModalToast.confirm === 'function') {
            return global.KlassKitModalToast.confirm(title, message, {
                variant: 'danger',
                confirmText: 'Reset',
                cancelText: 'Cancel',
                icon: 'rotate-ccw'
            });
        }
        return false;
    }

    /* --- DOM Caching --- */
    function cacheDom() {
        const ids = [
            'controls', 'drawer-backdrop', 'status-text', 'rule-badge', 'round-badge',
            'score-card-x', 'score-card-o', 'mark-badge-x', 'mark-badge-o',
            'name-x-display', 'name-o-display', 'score-x-top', 'score-o-top',
            'score-tie-top', 'vanish-x-hint', 'vanish-o-hint',
            'timer-container', 'timer-fill', 'timer-label',
            'board-shell', 'game-grid', 'win-line-svg', 'win-line-el',
            'play-hints', 'round-result-bar', 'result-summary', 'floating-action-btn',
            'undo-btn', 'sound-btn', 'sound-icon-slot', 'fullscreen-icon-slot', 'theme-icon-slot',
            'ai-level-group', 'win-desc', 'rule-desc', 'nums-toggle-btn',
            'input-name-x', 'input-name-o', 'mark-pair-group', 'save-apply-btn'
        ];
        ids.forEach(id => {
            dom[id] = document.getElementById(id);
        });
    }

    /* --- Persistence (backward compatible with 'connect_n') --- */
    function scheduleSave() {
        if (state.saveTimer) clearTimeout(state.saveTimer);
        state.saveTimer = setTimeout(flushSave, 180);
    }

    function flushSave() {
        if (state.saveTimer) {
            clearTimeout(state.saveTimer);
            state.saveTimer = null;
        }
        if (typeof global.saveProgress !== 'function') return;
        global.saveProgress(STORAGE_KEY, {
            scores: {
                X: Number(state.scores.X) || 0,
                O: Number(state.scores.O) || 0,
                Tie: Number(state.scores.Tie) || 0
            },
            gridSize: state.gridSize,
            mode: state.mode,
            aiLevel: state.aiLevel,
            ruleMode: state.ruleMode,
            firstPlayer: state.firstPlayer,
            timerSec: state.timerSec,
            showNumbers: state.showNumbers,
            soundEnabled: state.soundEnabled,
            markPairId: state.markPairId,
            names: {
                X: String(state.names.X || 'Team X').slice(0, 24),
                O: String(state.names.O || 'Team O').slice(0, 24)
            }
        });
    }

    function sanitizeSaved(saved) {
        if (!saved || typeof saved !== 'object') return;
        if (saved.scores && typeof saved.scores === 'object') {
            state.scores = {
                X: Math.max(0, parseInt(saved.scores.X, 10) || 0),
                O: Math.max(0, parseInt(saved.scores.O, 10) || 0),
                Tie: Math.max(0, parseInt(saved.scores.Tie, 10) || 0)
            };
        }
        if (GRID_WIN_LENGTH[saved.gridSize]) state.gridSize = saved.gridSize;
        state.winLength = sizeToWin(state.gridSize);
        if (saved.mode === 'pvp' || saved.mode === 'ai') state.mode = saved.mode;
        if (saved.aiLevel === 'easy' || saved.aiLevel === 'medium' || saved.aiLevel === 'hard') {
            state.aiLevel = saved.aiLevel;
        }
        if (saved.ruleMode === 'classic' || saved.ruleMode === 'vanishing') {
            state.ruleMode = saved.ruleMode;
        }
        if (saved.firstPlayer === 'X' || saved.firstPlayer === 'O' || saved.firstPlayer === 'alt') {
            state.firstPlayer = saved.firstPlayer;
            state.nextStarter = saved.firstPlayer === 'O' ? 'O' : 'X';
        }
        if ([0, 10, 15, 30].includes(saved.timerSec)) state.timerSec = saved.timerSec;
        if (typeof saved.showNumbers === 'boolean') state.showNumbers = saved.showNumbers;
        if (typeof saved.soundEnabled === 'boolean') state.soundEnabled = saved.soundEnabled;
        if (MARK_PAIRS.some(p => p.id === saved.markPairId)) state.markPairId = saved.markPairId;
        if (saved.names && typeof saved.names === 'object') {
            state.names.X = String(saved.names.X || 'Team X').trim().slice(0, 24) || 'Team X';
            state.names.O = String(saved.names.O || 'Team O').trim().slice(0, 24) || 'Team O';
        }
    }

    function snapshotPendingFromState() {
        state.pending = {
            gridSize: state.gridSize,
            mode: state.mode,
            aiLevel: state.aiLevel,
            ruleMode: state.ruleMode,
            firstPlayer: state.firstPlayer,
            timerSec: state.timerSec,
            showNumbers: state.showNumbers,
            markPairId: state.markPairId,
            names: { X: state.names.X, O: state.names.O }
        };
    }

    /* --- Win Detection --- */
    function findWinningPath(board, size, target, lastIndex, player) {
        if (lastIndex < 0 || board[lastIndex] !== player) return null;
        const row = Math.floor(lastIndex / size);
        const col = lastIndex % size;

        for (let i = 0; i < DIRECTIONS.length; i++) {
            const d = DIRECTIONS[i];
            const path = [lastIndex];

            for (let step = 1; step < target; step++) {
                const r = row + step * d.r;
                const c = col + step * d.c;
                if (r < 0 || r >= size || c < 0 || c >= size) break;
                const idx = r * size + c;
                if (board[idx] !== player) break;
                path.push(idx);
            }

            for (let step = 1; step < target; step++) {
                const r = row - step * d.r;
                const c = col - step * d.c;
                if (r < 0 || r >= size || c < 0 || c >= size) break;
                const idx = r * size + c;
                if (board[idx] !== player) break;
                path.unshift(idx);
            }

            if (path.length >= target) {
                return path;
            }
        }
        return null;
    }

    function checkWin3(board) {
        for (let i = 0; i < WIN_LINES_3.length; i++) {
            const [a, b, c] = WIN_LINES_3[i];
            if (board[a] && board[a] === board[b] && board[a] === board[c]) {
                return board[a];
            }
        }
        return null;
    }

    /* --- AI Engine --- */
    function getAvailableIndices(board) {
        const out = [];
        for (let i = 0; i < board.length; i++) {
            if (!board[i]) out.push(i);
        }
        return out;
    }

    function simulateMove(board, queues, index, player, ruleMode, maxMarks) {
        const nextBoard = board.slice();
        const nextQueue = queues[player].slice();
        let removed = -1;
        if (ruleMode === 'vanishing' && nextQueue.length >= maxMarks) {
            removed = nextQueue.shift();
            nextBoard[removed] = null;
        }
        nextBoard[index] = player;
        nextQueue.push(index);
        return { board: nextBoard, queue: nextQueue, removed };
    }

    function minimax3(board, queues, isMax, depth, alpha, beta, maxDepth, ruleMode) {
        const winner = checkWin3(board);
        if (winner === 'O') return 100 - depth;
        if (winner === 'X') return depth - 100;
        const empty = getAvailableIndices(board);
        if (empty.length === 0 || depth >= maxDepth) return 0;

        if (isMax) {
            let best = -Infinity;
            for (let i = 0; i < empty.length; i++) {
                const idx = empty[i];
                const sim = simulateMove(board, queues, idx, 'O', ruleMode, 3);
                const nextQueues = { X: queues.X, O: sim.queue };
                const score = minimax3(sim.board, nextQueues, false, depth + 1, alpha, beta, maxDepth, ruleMode);
                if (score > best) best = score;
                if (best > alpha) alpha = best;
                if (beta <= alpha) break;
            }
            return best;
        }

        let best = Infinity;
        for (let i = 0; i < empty.length; i++) {
            const idx = empty[i];
            const sim = simulateMove(board, queues, idx, 'X', ruleMode, 3);
            const nextQueues = { X: sim.queue, O: queues.O };
            const score = minimax3(sim.board, nextQueues, true, depth + 1, alpha, beta, maxDepth, ruleMode);
            if (score < best) best = score;
            if (best < beta) beta = best;
            if (beta <= alpha) break;
        }
        return best;
    }

    function scoreLinePotential(board, size, target, idx, player) {
        const row = Math.floor(idx / size);
        const col = idx % size;
        let total = 0;

        for (let dIdx = 0; dIdx < DIRECTIONS.length; dIdx++) {
            const d = DIRECTIONS[dIdx];
            let streak = 1;
            let openEnds = 0;

            for (let dir = -1; dir <= 1; dir += 2) {
                for (let step = 1; step < target; step++) {
                    const r = row + d.r * step * dir;
                    const c = col + d.c * step * dir;
                    if (r < 0 || r >= size || c < 0 || c >= size) break;
                    const cell = board[r * size + c];
                    if (cell === player) {
                        streak++;
                    } else if (cell === null) {
                        openEnds++;
                        break;
                    } else {
                        break;
                    }
                }
            }

            if (streak >= target) {
                total += 100000;
            } else if (openEnds > 0) {
                total += Math.pow(10, streak) * (openEnds === 2 ? 2.4 : 1);
            }
        }
        return total;
    }

    function pickHeuristicMove(board, size, target, ruleMode, maxMarks) {
        const candidates = [];
        const occupied = [];
        for (let i = 0; i < board.length; i++) {
            if (board[i]) occupied.push(i);
        }
        const center = Math.floor(size / 2);
        const centerIdx = center * size + center;

        if (occupied.length === 0) {
            return centerIdx;
        }

        // Only evaluate empty cells within Chebyshev distance 2 of existing marks (huge speedup on 7x7)
        const nearSet = new Set();
        for (let i = 0; i < occupied.length; i++) {
            const r0 = Math.floor(occupied[i] / size);
            const c0 = occupied[i] % size;
            for (let dr = -2; dr <= 2; dr++) {
                for (let dc = -2; dc <= 2; dc++) {
                    const r = r0 + dr;
                    const c = c0 + dc;
                    if (r < 0 || r >= size || c < 0 || c >= size) continue;
                    const idx = r * size + c;
                    if (!board[idx]) nearSet.add(idx);
                }
            }
        }

        nearSet.forEach(idx => candidates.push(idx));
        if (candidates.length === 0) {
            return getAvailableIndices(board)[0];
        }

        // Check immediate win or block respecting vanishing removal
        for (let i = 0; i < candidates.length; i++) {
            const idx = candidates[i];
            const sim = simulateMove(board, state.markQueues, idx, 'O', ruleMode, maxMarks);
            if (findWinningPath(sim.board, size, target, idx, 'O')) return idx;
        }
        for (let i = 0; i < candidates.length; i++) {
            const idx = candidates[i];
            const sim = simulateMove(board, state.markQueues, idx, 'X', ruleMode, maxMarks);
            if (findWinningPath(sim.board, size, target, idx, 'X')) return idx;
        }

        let bestScore = -Infinity;
        let bestMoves = [];
        const half = (size - 1) / 2;

        for (let i = 0; i < candidates.length; i++) {
            const idx = candidates[i];
            const r = Math.floor(idx / size);
            const c = idx % size;
            const simO = simulateMove(board, state.markQueues, idx, 'O', ruleMode, maxMarks);
            const attack = scoreLinePotential(simO.board, size, target, idx, 'O');
            const defense = scoreLinePotential(board, size, target, idx, 'X');
            const centerBias = (size - (Math.abs(r - half) + Math.abs(c - half))) * 1.6;
            const score = attack * 1.15 + defense + centerBias;

            if (score > bestScore + 0.01) {
                bestScore = score;
                bestMoves = [idx];
            } else if (Math.abs(score - bestScore) <= 0.01) {
                bestMoves.push(idx);
            }
        }

        return bestMoves[Math.floor(Math.random() * bestMoves.length)];
    }

    function chooseAiMove() {
        const empty = getAvailableIndices(state.board);
        if (empty.length === 0) return -1;

        const level = state.aiLevel;
        if (level === 'easy') {
            return empty[Math.floor(Math.random() * empty.length)];
        }
        if (level === 'medium' && Math.random() < 0.34) {
            return empty[Math.floor(Math.random() * empty.length)];
        }

        const maxMarks = maxMarksPerPlayer();

        if (state.gridSize === 3) {
            // Instant opening book for classic empty board
            if (empty.length === 9) {
                return [0, 2, 4, 6, 8][Math.floor(Math.random() * 5)];
            }
            const maxDepth = state.ruleMode === 'vanishing' ? 6 : 9;
            let bestScore = -Infinity;
            let bestMoves = [];

            for (let i = 0; i < empty.length; i++) {
                const idx = empty[i];
                const sim = simulateMove(state.board, state.markQueues, idx, 'O', state.ruleMode, 3);
                const nextQueues = { X: state.markQueues.X, O: sim.queue };
                const score = minimax3(sim.board, nextQueues, false, 0, -Infinity, Infinity, maxDepth, state.ruleMode);
                if (score > bestScore) {
                    bestScore = score;
                    bestMoves = [idx];
                } else if (score === bestScore) {
                    bestMoves.push(idx);
                }
            }
            return bestMoves[Math.floor(Math.random() * bestMoves.length)];
        }

        return pickHeuristicMove(state.board, state.gridSize, state.winLength, state.ruleMode, maxMarks);
    }

    /* --- Timers --- */
    function clearAiTimer() {
        if (state.aiTimer) {
            clearTimeout(state.aiTimer);
            state.aiTimer = null;
        }
        state.isAiThinking = false;
    }

    function stopTurnTimer() {
        if (state.turnInterval) {
            clearInterval(state.turnInterval);
            state.turnInterval = null;
        }
    }

    function startTurnTimer() {
        stopTurnTimer();
        if (!state.timerSec || !state.isActive || (state.mode === 'ai' && state.currentPlayer === 'O')) {
            if (dom['timer-container']) dom['timer-container'].classList.add('is-hidden');
            return;
        }

        const totalMs = state.timerSec * 1000;
        state.turnDeadline = Date.now() + totalMs;
        if (dom['timer-container']) dom['timer-container'].classList.remove('is-hidden');
        updateTimerUi(1, state.timerSec);

        state.turnInterval = setInterval(() => {
            if (!state.isActive) {
                stopTurnTimer();
                return;
            }
            const remainingMs = Math.max(0, state.turnDeadline - Date.now());
            const ratio = remainingMs / totalMs;
            const secs = Math.ceil(remainingMs / 1000);
            updateTimerUi(ratio, secs);

            if (remainingMs <= 0) {
                stopTurnTimer();
                handleTurnTimeout();
            }
        }, 100);
    }

    function updateTimerUi(ratio, secs) {
        if (!dom['timer-fill'] || !dom['timer-label']) return;
        dom['timer-fill'].style.transform = `scaleX(${Math.max(0, Math.min(1, ratio))})`;
        dom['timer-fill'].classList.toggle('is-warn', ratio <= 0.45 && ratio > 0.22);
        dom['timer-fill'].classList.toggle('is-danger', ratio <= 0.22);
        dom['timer-label'].textContent = `${secs}s`;
    }

    function handleTurnTimeout() {
        if (!state.isActive) return;
        sfx.timeout();
        const prev = state.currentPlayer;
        if (dom['board-shell'] && !reducedMotion) {
            dom['board-shell'].classList.remove('is-shake');
            void dom['board-shell'].offsetWidth;
            dom['board-shell'].classList.add('is-shake');
        }
        state.currentPlayer = opposite(prev);
        notify(`Time's up! Turn passed to ${getPlayerName(state.currentPlayer)}.`, 'warning');
        syncBoardState();
        startTurnTimer();
        maybeScheduleAiMove();
    }

    /* --- Core Gameplay --- */
    function resolveRoundStarter() {
        if (state.firstPlayer === 'X') return 'X';
        if (state.firstPlayer === 'O') return 'O';
        const starter = state.nextStarter || 'X';
        state.nextStarter = opposite(starter);
        return starter;
    }

    function startNewGame(opts) {
        const isFresh = Boolean(opts && opts.resetRound);
        clearAiTimer();
        stopTurnTimer();

        if (isFresh) {
            state.round = 1;
            state.nextStarter = state.firstPlayer === 'O' ? 'O' : 'X';
        } else if (state.winner !== null || state.history.length > 0) {
            state.round += 1;
        }

        state.winLength = sizeToWin(state.gridSize);
        state.board = new Array(state.gridSize * state.gridSize).fill(null);
        state.history = [];
        state.markQueues = { X: [], O: [] };
        state.isActive = true;
        state.winner = null;
        state.winPath = null;
        state.lastIndex = -1;
        state.focusIndex = Math.floor((state.gridSize * state.gridSize) / 2);
        state.currentPlayer = resolveRoundStarter();

        renderGrid();
        hideWinLine();
        syncBoardState();
        updateScoreboard();
        updateFooter();
        startTurnTimer();
        maybeScheduleAiMove();
    }

    function handleMove(index, fromAi) {
        if (!state.isActive || state.isAiThinking && !fromAi) return;
        if (state.mode === 'ai' && state.currentPlayer === 'O' && !fromAi) return;
        if (index < 0 || index >= state.board.length || state.board[index]) return;

        stopTurnTimer();
        const player = state.currentPlayer;
        const queue = state.markQueues[player];
        let removedIndex = -1;

        if (state.ruleMode === 'vanishing' && queue.length >= maxMarksPerPlayer()) {
            removedIndex = queue.shift();
            state.board[removedIndex] = null;
            updateCellDom(removedIndex, null);
            sfx.vanish();
        }

        state.board[index] = player;
        queue.push(index);
        state.lastIndex = index;
        state.history.push({ player, index, removedIndex });

        if (player === 'X') sfx.placeX();
        else sfx.placeO();

        updateCellDom(index, player);

        const winPath = findWinningPath(state.board, state.gridSize, state.winLength, index, player);
        if (winPath) {
            state.isActive = false;
            state.winner = player;
            state.winPath = winPath;
            state.scores[player]++;
            highlightWin(winPath);
            updateScoreboard();
            syncBoardState();
            updateFooter();
            sfx.win();
            fireConfetti();
            scheduleSave();
            return;
        }

        if (state.ruleMode === 'classic' && !state.board.includes(null)) {
            state.isActive = false;
            state.winner = 'Tie';
            state.scores.Tie++;
            updateScoreboard();
            syncBoardState();
            updateFooter();
            sfx.draw();
            scheduleSave();
            return;
        }

        state.currentPlayer = opposite(player);
        syncBoardState();
        updateFooter();
        startTurnTimer();
        maybeScheduleAiMove();
    }

    function maybeScheduleAiMove() {
        if (!state.isActive || state.mode !== 'ai' || state.currentPlayer !== 'O') return;
        state.isAiThinking = true;
        updateStatusText();
        const delay = state.gridSize === 3 ? 320 : 260;
        state.aiTimer = setTimeout(() => {
            state.aiTimer = null;
            state.isAiThinking = false;
            if (!state.isActive || state.mode !== 'ai' || state.currentPlayer !== 'O') return;
            const move = chooseAiMove();
            if (move >= 0) {
                handleMove(move, true);
            }
        }, delay);
    }

    function undoMove() {
        if (state.history.length === 0) return;
        clearAiTimer();
        stopTurnTimer();

        const popOne = () => {
            const entry = state.history.pop();
            if (!entry) return null;
            state.board[entry.index] = null;
            const q = state.markQueues[entry.player];
            if (q.length && q[q.length - 1] === entry.index) q.pop();
            else {
                const pos = q.lastIndexOf(entry.index);
                if (pos !== -1) q.splice(pos, 1);
            }
            if (entry.removedIndex >= 0) {
                state.board[entry.removedIndex] = entry.player;
                q.unshift(entry.removedIndex);
            }
            return entry;
        };

        // If game just ended, revert scoreboard tally cleanly
        if (state.winner === 'X' || state.winner === 'O') {
            state.scores[state.winner] = Math.max(0, state.scores[state.winner] - 1);
        } else if (state.winner === 'Tie') {
            state.scores.Tie = Math.max(0, state.scores.Tie - 1);
        }

        let last = popOne();
        // In vs Computer mode, undo back to the player's turn
        if (state.mode === 'ai' && last && last.player === 'O' && state.history.length > 0) {
            last = popOne();
        }

        if (!last) return;
        state.isActive = true;
        state.winner = null;
        state.winPath = null;
        state.currentPlayer = last.player;
        state.lastIndex = state.history.length ? state.history[state.history.length - 1].index : -1;

        hideWinLine();
        syncAllCells();
        updateScoreboard();
        syncBoardState();
        updateFooter();
        sfx.undo();
        startTurnTimer();
        scheduleSave();
    }

    /* --- Rendering --- */
    function renderGrid() {
        const gridEl = dom['game-grid'];
        if (!gridEl) return;
        const size = state.gridSize;
        gridEl.dataset.size = String(size);
        gridEl.style.gridTemplateColumns = `repeat(${size}, minmax(0, 1fr))`;
        gridEl.style.gridTemplateRows = `repeat(${size}, minmax(0, 1fr))`;
        gridEl.classList.toggle('hide-nums', !state.showNumbers);

        const frag = document.createDocumentFragment();
        const total = size * size;
        for (let i = 0; i < total; i++) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = `cell-${i}`;
            btn.className = 'cell';
            btn.dataset.index = String(i);
            btn.dataset.ghost = getMark(state.currentPlayer);
            btn.setAttribute('aria-label', `Square ${i + 1}`);

            const num = document.createElement('span');
            num.className = 'cell-num';
            num.textContent = String(i + 1);
            btn.appendChild(num);

            frag.appendChild(btn);
        }
        gridEl.replaceChildren(frag);
    }

    function updateCellDom(index, player) {
        const el = document.getElementById(`cell-${index}`);
        if (!el) return;
        const existing = el.querySelector('.cell-content');
        if (!player) {
            if (existing) existing.remove();
            el.classList.remove('is-taken', 'winner', 'is-expiring', 'is-last-move');
            el.disabled = !state.isActive;
            el.setAttribute('aria-label', `Square ${index + 1}`);
            return;
        }
        el.classList.add('is-taken');
        el.classList.remove('is-expiring');
        el.disabled = true;
        const mark = getMark(player);
        const span = existing || document.createElement('span');
        span.className = `cell-content ${player === 'X' ? 'is-x' : 'is-o'}`;
        span.textContent = mark;
        if (!existing) el.appendChild(span);
        el.setAttribute('aria-label', `Square ${index + 1}, ${getPlayerName(player)}`);
    }

    function syncAllCells() {
        for (let i = 0; i < state.board.length; i++) {
            updateCellDom(i, state.board[i]);
        }
    }

    function syncBoardState() {
        const gridEl = dom['game-grid'];
        if (!gridEl) return;
        gridEl.dataset.turn = state.currentPlayer;
        gridEl.classList.toggle('hide-nums', !state.showNumbers);

        const ghost = getMark(state.currentPlayer);
        const expiringX = getExpiringIndex('X');
        const expiringO = getExpiringIndex('O');
        const nextExpiring = state.currentPlayer === 'X' ? expiringX : expiringO;
        const winSet = state.winPath ? new Set(state.winPath) : null;
        const locked = !state.isActive || (state.mode === 'ai' && state.currentPlayer === 'O');

        const children = gridEl.children;
        for (let i = 0; i < children.length; i++) {
            const el = children[i];
            const val = state.board[i];
            el.dataset.ghost = ghost;
            el.classList.toggle('is-last-move', i === state.lastIndex && Boolean(val));
            el.classList.toggle('is-expiring', i === nextExpiring);
            el.classList.toggle('winner', Boolean(winSet && winSet.has(i)));
            el.classList.toggle('is-disabled', !val && locked);
            if (!val) {
                el.disabled = locked;
            }
        }

        // Update active scoreboard styling
        if (dom['score-card-x']) {
            dom['score-card-x'].classList.toggle('is-active-x', state.isActive && state.currentPlayer === 'X');
            dom['score-card-x'].classList.toggle('is-winner', state.winner === 'X');
            dom['score-card-x'].classList.toggle('is-dimmed', state.isActive && state.currentPlayer !== 'X');
        }
        if (dom['score-card-o']) {
            dom['score-card-o'].classList.toggle('is-active-o', state.isActive && state.currentPlayer === 'O');
            dom['score-card-o'].classList.toggle('is-winner', state.winner === 'O');
            dom['score-card-o'].classList.toggle('is-dimmed', state.isActive && state.currentPlayer !== 'O');
        }

        if (dom['vanish-x-hint']) {
            const show = state.ruleMode === 'vanishing';
            dom['vanish-x-hint'].classList.toggle('is-hidden', !show);
            if (show) dom['vanish-x-hint'].textContent = `${state.markQueues.X.length}/${maxMarksPerPlayer()}`;
        }
        if (dom['vanish-o-hint']) {
            const show = state.ruleMode === 'vanishing';
            dom['vanish-o-hint'].classList.toggle('is-hidden', !show);
            if (show) dom['vanish-o-hint'].textContent = `${state.markQueues.O.length}/${maxMarksPerPlayer()}`;
        }

        if (dom['undo-btn']) {
            dom['undo-btn'].disabled = state.history.length === 0;
        }

        updateStatusText();
        broadcastTttState();
    }

    function updateStatusText() {
        const el = dom['status-text'];
        if (!el) return;

        if (state.winner === 'X' || state.winner === 'O') {
            const name = getPlayerName(state.winner);
            el.textContent = `${name} wins!`;
            el.className = 'font-heading font-bold text-base sm:text-lg leading-tight text-green-ink truncate';
        } else if (state.winner === 'Tie') {
            el.textContent = "It's a draw!";
            el.className = 'font-heading font-bold text-base sm:text-lg leading-tight text-orange-ink truncate';
        } else if (state.isAiThinking) {
            el.textContent = `${getPlayerName('O')} is thinking…`;
            el.className = 'font-heading font-bold text-base sm:text-lg leading-tight text-pink-ink truncate';
        } else {
            const colorCls = state.currentPlayer === 'X' ? 'text-blue-ink' : 'text-pink-ink';
            el.textContent = `${getPlayerName(state.currentPlayer)}'s turn`;
            el.className = `font-heading font-bold text-base sm:text-lg leading-tight ${colorCls} truncate`;
        }

        if (dom['rule-badge']) {
            const ruleLabel = state.ruleMode === 'vanishing' ? 'Vanishing' : 'Classic';
            dom['rule-badge'].textContent = `${state.gridSize}×${state.gridSize} · ${state.winLength} in a row · ${ruleLabel}`;
        }
        if (dom['round-badge']) {
            dom['round-badge'].textContent = `Round ${state.round}`;
        }
    }

    function highlightWin(indices) {
        for (let i = 0; i < indices.length; i++) {
            const el = document.getElementById(`cell-${indices[i]}`);
            if (el) el.classList.add('winner');
        }
        drawWinLine(indices);
    }

    function drawWinLine(indices) {
        const svg = dom['win-line-svg'];
        const line = dom['win-line-el'];
        if (!svg || !line || indices.length < 2) return;

        const size = state.gridSize;
        const first = indices[0];
        const last = indices[indices.length - 1];
        const r1 = Math.floor(first / size);
        const c1 = first % size;
        const r2 = Math.floor(last / size);
        const c2 = last % size;

        // Pure math in normalized 0-100 viewBox (zero layout thrashing)
        const cellPct = 100 / size;
        const x1 = (c1 + 0.5) * cellPct;
        const y1 = (r1 + 0.5) * cellPct;
        const x2 = (c2 + 0.5) * cellPct;
        const y2 = (r2 + 0.5) * cellPct;

        line.setAttribute('x1', x1.toFixed(2));
        line.setAttribute('y1', y1.toFixed(2));
        line.setAttribute('x2', x2.toFixed(2));
        line.setAttribute('y2', y2.toFixed(2));
        line.setAttribute('stroke-width', size === 3 ? '2.4' : size === 5 ? '1.8' : '1.4');

        svg.classList.remove('is-hidden');
        // Restart stroke draw animation without forcing a synchronous layout read
        line.style.animation = 'none';
        if (!reducedMotion) {
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    line.style.animation = '';
                });
            });
        }
    }

    function hideWinLine() {
        if (dom['win-line-svg']) dom['win-line-svg'].classList.add('is-hidden');
    }

    function updateScoreboard() {
        if (dom['score-x-top']) dom['score-x-top'].textContent = String(state.scores.X);
        if (dom['score-o-top']) dom['score-o-top'].textContent = String(state.scores.O);
        if (dom['score-tie-top']) dom['score-tie-top'].textContent = String(state.scores.Tie);
        if (dom['mark-badge-x']) dom['mark-badge-x'].textContent = getMark('X');
        if (dom['mark-badge-o']) dom['mark-badge-o'].textContent = getMark('O');
        if (dom['name-x-display']) dom['name-x-display'].textContent = getPlayerName('X');
        if (dom['name-o-display']) dom['name-o-display'].textContent = getPlayerName('O');
    }

    function updateFooter() {
        const finished = !state.isActive && state.winner !== null;
        if (dom['play-hints']) dom['play-hints'].classList.toggle('is-hidden', finished);
        if (dom['round-result-bar']) dom['round-result-bar'].classList.toggle('is-hidden', !finished);

        if (finished && dom['result-summary']) {
            if (state.winner === 'Tie') {
                dom['result-summary'].textContent = 'Draw!';
                dom['result-summary'].className = 'sticker bg-orange text-on-orange px-3.5 py-2 rounded-xl text-sm';
            } else {
                dom['result-summary'].textContent = `${getMark(state.winner)} ${getPlayerName(state.winner)} wins!`;
                dom['result-summary'].className = 'sticker bg-green text-on-green px-3.5 py-2 rounded-xl text-sm';
            }
        }
        if (finished && dom['floating-action-btn']) {
            dom['floating-action-btn'].classList.toggle('bg-green', state.winner !== 'Tie');
            dom['floating-action-btn'].classList.toggle('text-on-green', state.winner !== 'Tie');
            dom['floating-action-btn'].classList.toggle('bg-orange', state.winner === 'Tie');
            dom['floating-action-btn'].classList.toggle('text-on-orange', state.winner === 'Tie');
        }
    }

    function fireConfetti() {
        if (reducedMotion || typeof global.confetti !== 'function') return;
        const styles = getComputedStyle(document.documentElement);
        const palette = [
            styles.getPropertyValue('--color-green').trim(),
            styles.getPropertyValue('--color-blue').trim(),
            styles.getPropertyValue('--color-pink').trim(),
            styles.getPropertyValue('--color-orange').trim()
        ].filter(Boolean);

        global.confetti({
            particleCount: 110,
            spread: 72,
            origin: { y: 0.62 },
            colors: palette.length ? palette : undefined
        });
    }

    /* --- Setup Drawer --- */
    function toggleSetup(forceOpen) {
        const nextOpen = typeof forceOpen === 'boolean' ? forceOpen : !state.drawerOpen;
        state.drawerOpen = nextOpen;

        if (nextOpen) {
            snapshotPendingFromState();
            refreshDrawer();
        }
        if (dom['controls']) {
            dom['controls'].classList.toggle('is-open', nextOpen);
            dom['controls'].setAttribute('aria-hidden', String(!nextOpen));
        }
        if (dom['drawer-backdrop']) {
            dom['drawer-backdrop'].classList.toggle('is-open', nextOpen);
        }
    }

    function renderMarkPairButtons() {
        const wrap = dom['mark-pair-group'];
        if (!wrap) return;
        const frag = document.createDocumentFragment();
        MARK_PAIRS.forEach(pair => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'option-chip';
            btn.dataset.markPair = pair.id;
            btn.textContent = pair.label;
            frag.appendChild(btn);
        });
        wrap.replaceChildren(frag);
    }

    function refreshDrawer() {
        const p = state.pending;
        if (!p) return;

        // Mode chips
        document.querySelectorAll('[data-mode]').forEach(btn => {
            const active = btn.dataset.mode === p.mode;
            btn.classList.toggle('is-selected', active);
            btn.setAttribute('aria-pressed', String(active));
        });

        if (dom['ai-level-group']) {
            dom['ai-level-group'].classList.toggle('is-hidden', p.mode !== 'ai');
        }
        document.querySelectorAll('[data-ai-level]').forEach(btn => {
            const active = btn.dataset.aiLevel === p.aiLevel;
            btn.classList.toggle('is-selected-pink', active);
            btn.setAttribute('aria-pressed', String(active));
        });

        // Grid size chips
        [3, 4, 5, 7].forEach(size => {
            const btn = document.getElementById(`btn-size-${size}`);
            if (!btn) return;
            const active = p.gridSize === size;
            btn.classList.toggle('is-selected-green', active);
            btn.setAttribute('aria-pressed', String(active));
        });
        if (dom['win-desc']) {
            dom['win-desc'].textContent = `Get ${sizeToWin(p.gridSize)} in a row to win`;
        }

        // Rule mode chips
        document.querySelectorAll('[data-rule]').forEach(btn => {
            const active = btn.dataset.rule === p.ruleMode;
            btn.classList.toggle('is-selected-orange', active);
            btn.setAttribute('aria-pressed', String(active));
        });
        if (dom['rule-desc']) {
            dom['rule-desc'].textContent = p.ruleMode === 'vanishing'
                ? `Each side keeps max ${sizeToWin(p.gridSize)} marks — the oldest fades out next. No draws!`
                : 'Classic rules: fill lines to win, or draw when the board is full.';
        }

        // First player chips
        document.querySelectorAll('[data-first]').forEach(btn => {
            const active = btn.dataset.first === p.firstPlayer;
            btn.classList.toggle('is-selected', active && p.firstPlayer === 'X');
            btn.classList.toggle('is-selected-pink', active && p.firstPlayer === 'O');
            btn.classList.toggle('is-selected-green', active && p.firstPlayer === 'alt');
            btn.setAttribute('aria-pressed', String(active));
        });

        // Timer chips
        document.querySelectorAll('[data-timer]').forEach(btn => {
            const active = Number(btn.dataset.timer) === p.timerSec;
            btn.classList.toggle('is-selected', active);
            btn.setAttribute('aria-pressed', String(active));
        });

        // Numbers toggle
        if (dom['nums-toggle-btn']) {
            dom['nums-toggle-btn'].textContent = p.showNumbers ? 'On' : 'Off';
            dom['nums-toggle-btn'].classList.toggle('is-selected-green', p.showNumbers);
            dom['nums-toggle-btn'].setAttribute('aria-pressed', String(p.showNumbers));
        }

        // Mark pair buttons
        document.querySelectorAll('[data-mark-pair]').forEach(btn => {
            const active = btn.dataset.markPair === p.markPairId;
            btn.classList.toggle('is-selected', active);
            btn.setAttribute('aria-pressed', String(active));
        });

        // Team names
        if (dom['input-name-x']) dom['input-name-x'].value = p.names.X;
        if (dom['input-name-o']) dom['input-name-o'].value = p.names.O;
    }

    function applySettings() {
        const p = state.pending;
        if (!p) return;

        const nameX = dom['input-name-x'] ? dom['input-name-x'].value.trim() : p.names.X;
        const nameO = dom['input-name-o'] ? dom['input-name-o'].value.trim() : p.names.O;
        const structuralChanged =
            p.gridSize !== state.gridSize ||
            p.ruleMode !== state.ruleMode ||
            p.mode !== state.mode;

        state.gridSize = p.gridSize;
        state.winLength = sizeToWin(p.gridSize);
        state.mode = p.mode;
        state.aiLevel = p.aiLevel;
        state.ruleMode = p.ruleMode;
        state.firstPlayer = p.firstPlayer;
        state.timerSec = p.timerSec;
        state.showNumbers = p.showNumbers;
        state.markPairId = p.markPairId;
        state.names.X = (nameX || 'Team X').slice(0, 24);
        state.names.O = (nameO || 'Team O').slice(0, 24);

        toggleSetup(false);
        if (structuralChanged) {
            startNewGame({ resetRound: true });
        } else {
            syncAllCells();
            updateScoreboard();
            syncBoardState();
            updateFooter();
            startTurnTimer();
        }
        scheduleSave();
        notify('Settings applied!', 'success');
    }

    async function resetScores() {
        const ok = await confirmAction(
            'Reset Scoreboard?',
            'This clears wins and draws for both teams and starts Round 1.'
        );
        if (!ok) return;
        state.scores = { X: 0, O: 0, Tie: 0 };
        updateScoreboard();
        startNewGame({ resetRound: true });
        scheduleSave();
        notify('Scoreboard cleared.', 'info');
    }

    /* --- Header Utility Controls --- */
    function updateSoundUi() {
        setSlotIcon(dom['sound-icon-slot'], state.soundEnabled ? 'volume-2' : 'volume-x', state.soundEnabled ? 'w-4 h-4 text-green-ink' : 'w-4 h-4 text-ink-muted');
        if (dom['sound-btn']) {
            dom['sound-btn'].setAttribute('aria-pressed', String(state.soundEnabled));
            dom['sound-btn'].title = state.soundEnabled ? 'Mute Sound (M)' : 'Unmute Sound (M)';
        }
    }

    function toggleSound() {
        state.soundEnabled = !state.soundEnabled;
        updateSoundUi();
        if (state.soundEnabled) sfx.placeX();
        scheduleSave();
    }

    function updateThemeUi() {
        const isDark = document.documentElement.classList.contains('dark');
        setSlotIcon(dom['theme-icon-slot'], isDark ? 'sun' : 'moon', isDark ? 'w-4 h-4 text-orange-ink' : 'w-4 h-4 text-ink');
    }

    function toggleTheme() {
        const nextDark = !document.documentElement.classList.contains('dark');
        if (global.KlassKitTheme && typeof global.KlassKitTheme.setDark === 'function') {
            global.KlassKitTheme.setDark(nextDark);
        } else {
            document.documentElement.classList.toggle('dark', nextDark);
        }
        try {
            localStorage.setItem(THEME_KEY, nextDark ? 'dark' : 'light');
        } catch (_err) {}
        updateThemeUi();
    }

    function updateFullscreenUi() {
        const isFs = Boolean(document.fullscreenElement);
        document.body.classList.toggle('is-stage-fullscreen', isFs);
        setSlotIcon(dom['fullscreen-icon-slot'], isFs ? 'minimize-2' : 'maximize-2', 'w-4 h-4');
    }

    function toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    }

    /* --- Delegated Events & Keyboard Shortcuts --- */
    function bindEvents() {
        // Delegated cell clicks on the board
        dom['game-grid']?.addEventListener('click', (e) => {
            const cell = e.target.closest('.cell');
            if (!cell) return;
            const idx = Number(cell.dataset.index);
            if (!Number.isNaN(idx)) {
                state.focusIndex = idx;
                handleMove(idx, false);
            }
        });

        // Delegated drawer option clicks
        dom['controls']?.addEventListener('click', (e) => {
            const p = state.pending;
            if (!p) return;

            const modeBtn = e.target.closest('[data-mode]');
            if (modeBtn) {
                p.mode = modeBtn.dataset.mode;
                refreshDrawer();
                return;
            }
            const levelBtn = e.target.closest('[data-ai-level]');
            if (levelBtn) {
                p.aiLevel = levelBtn.dataset.aiLevel;
                refreshDrawer();
                return;
            }
            const sizeBtn = e.target.closest('[data-size]');
            if (sizeBtn) {
                p.gridSize = Number(sizeBtn.dataset.size);
                refreshDrawer();
                return;
            }
            const ruleBtn = e.target.closest('[data-rule]');
            if (ruleBtn) {
                p.ruleMode = ruleBtn.dataset.rule;
                refreshDrawer();
                return;
            }
            const firstBtn = e.target.closest('[data-first]');
            if (firstBtn) {
                p.firstPlayer = firstBtn.dataset.first;
                refreshDrawer();
                return;
            }
            const timerBtn = e.target.closest('[data-timer]');
            if (timerBtn) {
                p.timerSec = Number(timerBtn.dataset.timer);
                refreshDrawer();
                return;
            }
            const pairBtn = e.target.closest('[data-mark-pair]');
            if (pairBtn) {
                p.markPairId = pairBtn.dataset.markPair;
                refreshDrawer();
                return;
            }
        });

        dom['nums-toggle-btn']?.addEventListener('click', () => {
            if (!state.pending) return;
            state.pending.showNumbers = !state.pending.showNumbers;
            refreshDrawer();
        });

        dom['drawer-backdrop']?.addEventListener('click', () => toggleSetup(false));
        document.addEventListener('fullscreenchange', updateFullscreenUi);
        global.addEventListener('klasskit:theme-change', updateThemeUi);
        global.addEventListener('beforeunload', () => {
            clearAiTimer();
            stopTurnTimer();
            flushSave();
        });

        // Keyboard navigation & shortcuts
        document.addEventListener('keydown', (e) => {
            const tag = e.target && e.target.tagName;
            const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

            if (e.key === 'Escape' && state.drawerOpen) {
                e.preventDefault();
                toggleSetup(false);
                return;
            }
            if (isTyping || e.metaKey || e.altKey) return;

            const key = e.key.toLowerCase();
            if ((e.ctrlKey && key === 'z') || (!e.ctrlKey && key === 'u')) {
                e.preventDefault();
                undoMove();
                return;
            }
            if (e.ctrlKey) return;

            if (key === 'r' || key === 'n') {
                e.preventDefault();
                startNewGame();
                return;
            }
            if (key === 's') {
                e.preventDefault();
                toggleSetup();
                return;
            }
            if (key === 'm') {
                e.preventDefault();
                toggleSound();
                return;
            }
            if (key === 'f') {
                e.preventDefault();
                toggleFullscreen();
                return;
            }

            if (state.drawerOpen || !state.isActive) return;

            const size = state.gridSize;
            const total = size * size;
            let nextIdx = -1;

            if (e.key === 'ArrowRight') nextIdx = (state.focusIndex + 1) % total;
            else if (e.key === 'ArrowLeft') nextIdx = (state.focusIndex - 1 + total) % total;
            else if (e.key === 'ArrowDown') nextIdx = (state.focusIndex + size) % total;
            else if (e.key === 'ArrowUp') nextIdx = (state.focusIndex - size + total) % total;

            if (nextIdx >= 0) {
                e.preventDefault();
                state.focusIndex = nextIdx;
                document.getElementById(`cell-${nextIdx}`)?.focus();
            }
        });
    }

    /* --- Init --- */
    async function init() {
        cacheDom();
        renderMarkPairButtons();
        bindEvents();

        if (typeof global.requireAuth === 'function') {
            await global.requireAuth();
        }

        if (typeof global.loadProgress === 'function') {
            const saved = await global.loadProgress(STORAGE_KEY);
            sanitizeSaved(saved);
        }

        snapshotPendingFromState();
        refreshIcons();
        updateSoundUi();
        updateThemeUi();
        updateFullscreenUi();
        startNewGame({ resetRound: true });
        initTttBroadcast();
    }

    const IS_SV_PLAYER = new URLSearchParams(location.search).has('player') || new URLSearchParams(location.search).has('sv');
    const tttBc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('tictactoe-sync') : null;

    function broadcastTttState() {
        if (!tttBc || IS_SV_PLAYER) return;
        try {
            tttBc.postMessage({
                type: 'state-update',
                gridSize: state.gridSize,
                winLength: state.winLength,
                ruleMode: state.ruleMode,
                markPairId: state.markPairId,
                showNumbers: state.showNumbers,
                names: state.names,
                scores: state.scores,
                round: state.round,
                currentPlayer: state.currentPlayer,
                board: state.board,
                markQueues: state.markQueues,
                isActive: state.isActive,
                winner: state.winner,
                winPath: state.winPath,
                lastIndex: state.lastIndex
            });
        } catch (_) {}
    }

    function initTttBroadcast() {
        if (!tttBc) return;
        if (IS_SV_PLAYER) {
            let retryId = null;
            tttBc.onmessage = (evt) => {
                const d = evt && evt.data;
                if (!d || d.type !== 'state-update' || !Array.isArray(d.board)) return;
                if (retryId) { clearInterval(retryId); retryId = null; }
                const sizeChanged = state.gridSize !== d.gridSize;
                state.gridSize = d.gridSize || 3;
                state.winLength = d.winLength || sizeToWin(state.gridSize);
                state.ruleMode = d.ruleMode || 'classic';
                state.markPairId = d.markPairId || 'xo';
                state.showNumbers = d.showNumbers !== false;
                if (d.names) state.names = d.names;
                if (d.scores) state.scores = d.scores;
                if (typeof d.round === 'number') state.round = d.round;
                state.currentPlayer = d.currentPlayer === 'O' ? 'O' : 'X';
                state.board = d.board;
                if (d.markQueues) state.markQueues = d.markQueues;
                state.isActive = Boolean(d.isActive);
                state.winner = d.winner || null;
                state.winPath = d.winPath || null;
                state.lastIndex = typeof d.lastIndex === 'number' ? d.lastIndex : -1;
                if (sizeChanged || !dom['game-grid']?.children.length) renderGrid();
                syncAllCells();
                syncBoardState();
                if (typeof updateScoreboard === 'function') updateScoreboard();
                if (state.winPath) drawWinLine(state.winPath);
                else hideWinLine();
            };
            const ping = () => { try { tttBc.postMessage({ type: 'player-ready' }); } catch (_) {} };
            ping();
            retryId = setInterval(ping, 700);
        } else {
            tttBc.onmessage = (evt) => {
                if (evt.data?.type === 'player-ready') broadcastTttState();
            };
            document.querySelector('[data-kk-sv-broadcast]')?.addEventListener('click', () => {
                setTimeout(broadcastTttState, 250);
            });
        }
    }

    const Game = {
        init,
        startNewGame,
        handleMove: (idx) => handleMove(idx, false),
        undoMove,
        toggleSetup,
        applySettings,
        resetScores,
        toggleSound,
        toggleTheme,
        toggleFullscreen,
        setPendingSize: (size) => {
            if (!state.pending) snapshotPendingFromState();
            state.pending.gridSize = size;
            refreshDrawer();
        },
        setPendingPlayer: (player) => {
            if (!state.pending) snapshotPendingFromState();
            state.pending.firstPlayer = player;
            refreshDrawer();
        },
        getState: () => ({ ...state })
    };

    global.Game = Game;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})(window);
