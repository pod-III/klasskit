/**
 * KlassKit Scoreboard
 * Refactored & overhauled classroom scoreboard with 10-theme Soft Brutalism,
 * leader/tie crowns, goal celebrations, undo stack, keyboard shortcuts,
 * targeted DOM updates, reusable Web Audio, and canvas confetti.
 */
(() => {
    'use strict';

    // --- Constants ---
    const LS_KEY = 'klasskit_scorecounter_data';
    const THEME_KEY = 'theme_scorecounter';
    const CLOUD_KEY = 'scorecounter_data';
    const CLOUD_DEBOUNCE_MS = 900;
    const MAX_UNDO = 25;
    const MAX_STARS_DRAWN = 25;

    const COLORS = ['blue', 'pink', 'green', 'orange'];
    const COLOR_INDEX_MAP = {
        blue: '--color-blue',
        pink: '--color-pink',
        green: '--color-green',
        orange: '--color-orange'
    };
    const LAYOUT_LABELS = ['Auto', '1 Col', '2 Col', '3 Col', '4 Col'];
    const TEAM_ICONS = ['🦁', '🦊', '🐯', '🐺', '🐻', '🐼', '🐨', '🦄', '🐉', '🦅', '🦈', '🐙'];
    const PLAYER_ICONS = ['🧑‍🎓', '👧', '👦', '🧑', '👩', '👨', '🧒', '🧑‍🏫', '🧑‍🔬', '🧑‍🚀', '🧑‍🎨', '⭐'];
    const STAR_ICON_SVG = (filled) =>
        `<svg class="kk-star ${filled ? 'kk-star-filled' : 'kk-star-empty'}" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;

    const DEFAULT_TEAMS = [
        { id: 1, name: 'Team 1', score: 0, color: 'blue', icon: TEAM_ICONS[0], type: 'team' },
        { id: 2, name: 'Team 2', score: 0, color: 'pink', icon: TEAM_ICONS[1], type: 'team' }
    ];

    // --- State ---
    let state = {
        teams: cloneTeams(DEFAULT_TEAMS),
        soundEnabled: true,
        scoringMode: 'number', // 'number' | 'stars' | 'bars'
        scoreStep: 1,
        barTarget: 10,
        autoFitCols: 0, // 0=auto, 1-4=fixed cols
        updatedAt: 0
    };

    let undoStack = [];
    let audioCtx = null;
    let cloudTimer = null;
    let pendingCloudData = null;
    let resizeRaf = null;
    let confettiRaf = null;
    let confettiParticles = [];

    const IS_PLAYER_WINDOW = new URLSearchParams(location.search).has('player') || new URLSearchParams(location.search).has('sv');
    const svBc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('scoreboard-sync') : null;

    function broadcastScoreboard() {
        if (!svBc || IS_PLAYER_WINDOW) return;
        try {
            svBc.postMessage({ type: 'state-update', state: serializeState() });
        } catch (_) {}
    }

    // Cached DOM refs
    const els = {};

    // --- Utilities ---
    function cloneTeams(list) {
        return list.map(t => ({
            id: Number(t.id),
            name: String(t.name ?? 'Team'),
            score: Math.max(0, Number(t.score) || 0),
            color: COLORS.includes(t.color) ? t.color : COLORS[0],
            icon: t.icon || null,
            type: t.type === 'player' ? 'player' : 'team'
        }));
    }

    function escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function normalizeTeams(rawTeams) {
        if (!Array.isArray(rawTeams)) return cloneTeams(DEFAULT_TEAMS);
        const seenIds = new Set();
        let fallbackId = 1;
        return rawTeams.map((t, idx) => {
            const type = t && t.type === 'player' ? 'player' : 'team';
            let id = Number(t && t.id);
            if (!Number.isFinite(id) || seenIds.has(id)) {
                while (seenIds.has(fallbackId)) fallbackId++;
                id = fallbackId;
            }
            seenIds.add(id);
            const pool = type === 'player' ? PLAYER_ICONS : TEAM_ICONS;
            return {
                id,
                name: String((t && t.name) ?? `${type === 'player' ? 'Player' : 'Team'} ${idx + 1}`).slice(0, 48),
                score: Math.max(0, Math.round(Number(t && t.score) || 0)),
                color: t && COLORS.includes(t.color) ? t.color : COLORS[idx % COLORS.length],
                icon: (t && t.icon) || pool[(id - 1) % pool.length],
                type
            };
        });
    }

    function getNextId() {
        let max = 0;
        for (const t of state.teams) {
            if (t.id > max) max = t.id;
        }
        return max + 1;
    }

    function getNextDefaultName(type) {
        const prefix = type === 'player' ? 'Player' : 'Team';
        const used = new Set(state.teams.map(t => t.name.trim().toLowerCase()));
        let n = 1;
        while (used.has(`${prefix.toLowerCase()} ${n}`)) n++;
        return `${prefix} ${n}`;
    }

    function getLeaderMeta() {
        let maxScore = 0;
        let leaderCount = 0;
        for (const t of state.teams) {
            if (t.score > maxScore) {
                maxScore = t.score;
                leaderCount = 1;
            } else if (t.score === maxScore && maxScore > 0) {
                leaderCount++;
            }
        }
        return { maxScore, leaderCount, hasLeader: maxScore > 0, isTie: leaderCount > 1 };
    }

    function refreshIcons(root) {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            try {
                window.lucide.createIcons(root ? { root } : undefined);
            } catch (_) {
                // Ignore icon hydration errors
            }
        }
    }

    function notify(message, type = 'info') {
        if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
            window.KlassKitModalToast.toast(message, type, { duration: 2200 });
        }
    }

    async function confirmAction({ title, message, confirmText = 'Confirm', variant = 'danger', icon = 'alert-circle' }) {
        if (window.KlassKitModalToast && typeof window.KlassKitModalToast.confirm === 'function') {
            return window.KlassKitModalToast.confirm(title, message, {
                variant,
                confirmText,
                cancelText: 'Cancel',
                icon
            });
        }
        if (typeof window.showConfirmModal === 'function') {
            return window.showConfirmModal({ title, message, confirmText });
        }
        return true;
    }

    function promptValue(options) {
        return new Promise((resolve) => {
            if (typeof window.showInputModal !== 'function') {
                resolve(null);
                return;
            }
            window.showInputModal({
                ...options,
                onConfirm: (val) => resolve(val),
                onCancel: () => resolve(null)
            });
        });
    }

    // --- Undo Stack ---
    function pushUndo(label) {
        undoStack.push({ label, teams: cloneTeams(state.teams) });
        if (undoStack.length > MAX_UNDO) undoStack.shift();
        updateUndoUI();
    }

    function updateUndoUI() {
        if (!els.undoBtn) return;
        const hasUndo = undoStack.length > 0;
        els.undoBtn.disabled = !hasUndo;
        els.undoBtn.title = hasUndo
            ? `Undo: ${undoStack[undoStack.length - 1].label} (Ctrl+Z)`
            : 'Undo last change (Ctrl+Z)';
    }

    function undoLastAction() {
        if (undoStack.length === 0) return;
        const entry = undoStack.pop();
        state.teams = entry.teams;
        updateUndoUI();
        renderGrid();
        playTone(390, 'triangle', 0.08, 0.04);
        save();
        notify(`Undid: ${entry.label}`, 'info');
    }

    // --- Audio Engine (single lazy reusable AudioContext) ---
    function getAudioCtx() {
        if (audioCtx) return audioCtx;
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        try {
            audioCtx = new Ctx();
        } catch (_) {
            audioCtx = null;
        }
        return audioCtx;
    }

    function playTone(freq = 440, type = 'sine', duration = 0.1, gainLevel = 0.045, delaySec = 0) {
        if (!state.soundEnabled) return;
        const ctx = getAudioCtx();
        if (!ctx) return;
        try {
            if (ctx.state === 'suspended') {
                ctx.resume().catch(() => {});
            }
            const start = ctx.currentTime + delaySec;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.linearRampToValueAtTime(gainLevel, start + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + duration + 0.02);
        } catch (_) {
            // Audio unavailable
        }
    }

    function playFanfare() {
        if (!state.soundEnabled) return;
        playTone(523.25, 'triangle', 0.16, 0.055, 0);     // C5
        playTone(659.25, 'triangle', 0.16, 0.055, 0.09);  // E5
        playTone(783.99, 'triangle', 0.18, 0.055, 0.18);  // G5
        playTone(1046.5, 'sine', 0.38, 0.065, 0.27);      // C6
    }

    // --- Persistence (immediate localStorage + debounced Supabase) ---
    function serializeState() {
        return {
            teams: state.teams,
            soundEnabled: state.soundEnabled,
            scoringMode: state.scoringMode,
            scoreStep: state.scoreStep,
            barTarget: state.barTarget,
            autoFitCols: state.autoFitCols,
            updatedAt: Date.now()
        };
    }

    function applyLoadedData(data) {
        if (!data || typeof data !== 'object') return false;
        if (Array.isArray(data.teams)) {
            state.teams = normalizeTeams(data.teams);
        }
        if (typeof data.soundEnabled === 'boolean') state.soundEnabled = data.soundEnabled;
        if (['number', 'stars', 'bars'].includes(data.scoringMode)) state.scoringMode = data.scoringMode;
        const parsedStep = parseInt(data.scoreStep, 10);
        if (Number.isFinite(parsedStep) && parsedStep >= 1 && parsedStep <= 999) state.scoreStep = parsedStep;
        const parsedTarget = parseInt(data.barTarget, 10);
        if (Number.isFinite(parsedTarget) && parsedTarget >= 1 && parsedTarget <= 999) state.barTarget = parsedTarget;
        const parsedCols = parseInt(data.autoFitCols, 10);
        if (Number.isFinite(parsedCols) && parsedCols >= 0 && parsedCols <= 4) state.autoFitCols = parsedCols;
        state.updatedAt = Number(data.updatedAt) || 0;
        return true;
    }

    function save() {
        const payload = serializeState();
        state.updatedAt = payload.updatedAt;
        try {
            localStorage.setItem(LS_KEY, JSON.stringify(payload));
        } catch (_) {
            // Storage quota / private mode
        }
        scheduleCloudSave(payload);
        broadcastScoreboard();
    }

    function scheduleCloudSave(payload) {
        pendingCloudData = payload;
        if (cloudTimer) clearTimeout(cloudTimer);
        cloudTimer = setTimeout(() => {
            flushCloudSave();
        }, CLOUD_DEBOUNCE_MS);
    }

    async function flushCloudSave() {
        if (cloudTimer) {
            clearTimeout(cloudTimer);
            cloudTimer = null;
        }
        if (!pendingCloudData || typeof window.saveProgress !== 'function') return;
        const payload = pendingCloudData;
        pendingCloudData = null;
        try {
            await window.saveProgress(CLOUD_KEY, payload);
        } catch (err) {
            console.error('Cloud save failed', err);
        }
    }

    function loadFromLocalStorage() {
        try {
            const raw = localStorage.getItem(LS_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            applyLoadedData(parsed);
        } catch (_) {
            // Ignore corrupt local data
        }
    }

    async function loadFromCloud() {
        if (typeof window.loadProgress !== 'function') return;
        try {
            const data = await window.loadProgress(CLOUD_KEY);
            if (!data || !Array.isArray(data.teams)) return;
            const cloudTime = Number(data.updatedAt) || 0;
            // Only overwrite local state if cloud copy is strictly newer (or local has never saved)
            if (state.updatedAt === 0 || cloudTime > state.updatedAt) {
                applyLoadedData(data);
                try {
                    localStorage.setItem(LS_KEY, JSON.stringify(serializeState()));
                } catch (_) {}
                syncSettingsUI();
                updateSoundUI();
                renderGrid();
            }
        } catch (err) {
            console.error('Cloud load failed', err);
        }
    }

    // --- UI Sync Helpers ---
    function updateSummaryBadge() {
        if (!els.summaryBadge) return;
        const count = state.teams.length;
        if (count === 0) {
            els.summaryBadge.textContent = 'Empty board';
            return;
        }
        let total = 0;
        let teamCount = 0;
        let playerCount = 0;
        for (const t of state.teams) {
            total += t.score;
            if (t.type === 'player') playerCount++;
            else teamCount++;
        }
        const parts = [];
        if (teamCount > 0) parts.push(`${teamCount} ${teamCount === 1 ? 'team' : 'teams'}`);
        if (playerCount > 0) parts.push(`${playerCount} ${playerCount === 1 ? 'player' : 'players'}`);
        els.summaryBadge.textContent = `${parts.join(' · ')} · ${total.toLocaleString()} pts`;
    }

    function updateSoundUI() {
        if (!els.soundBtn) return;
        const iconName = state.soundEnabled ? 'volume-2' : 'volume-x';
        els.soundBtn.setAttribute('aria-pressed', String(state.soundEnabled));
        els.soundBtn.classList.toggle('is-muted', !state.soundEnabled);
        els.soundBtn.innerHTML = `<i data-lucide="${iconName}" class="w-4 h-4 sm:w-5 sm:h-5"></i>`;
        refreshIcons(els.soundBtn);
    }

    function updateThemeUI() {
        if (!els.themeBtn) return;
        const isDark = document.documentElement.classList.contains('dark');
        els.themeBtn.setAttribute('aria-pressed', String(isDark));
    }

    function syncSettingsUI() {
        ['number', 'stars', 'bars'].forEach(mode => {
            const btn = document.getElementById(`mode-${mode}`);
            if (btn) btn.classList.toggle('is-active', state.scoringMode === mode);
        });
        [1, 5, 10].forEach(step => {
            const btn = document.getElementById(`step-${step}`);
            if (btn) btn.classList.toggle('is-active', state.scoreStep === step);
        });
        const customBtn = document.getElementById('step-custom');
        if (customBtn) {
            const isCustom = ![1, 5, 10].includes(state.scoreStep);
            customBtn.classList.toggle('is-active', isCustom);
            customBtn.textContent = isCustom ? `+${state.scoreStep}` : '…';
        }
        const targetCtrl = document.getElementById('bar-target-control');
        if (targetCtrl) {
            targetCtrl.style.display = state.scoringMode === 'bars' ? 'flex' : 'none';
        }
        const targetInput = document.getElementById('barTargetInput');
        if (targetInput && document.activeElement !== targetInput) {
            targetInput.value = state.barTarget;
        }
        if (els.fitLabel) {
            els.fitLabel.textContent = LAYOUT_LABELS[state.autoFitCols] || 'Auto';
        }
    }

    // --- Score Display Rendering ---
    function buildScoreHTML(team) {
        if (state.scoringMode === 'stars') {
            const score = team.score;
            const drawn = Math.min(score, MAX_STARS_DRAWN);
            const remainder = score > MAX_STARS_DRAWN ? score - MAX_STARS_DRAWN : 0;
            const totalSlots = drawn === 0 ? 5 : Math.ceil(drawn / 5) * 5;
            let starsHtml = '';
            for (let i = 0; i < totalSlots; i++) {
                starsHtml += STAR_ICON_SVG(i < drawn);
            }
            const extraBadge = remainder > 0
                ? `<span class="ml-1 px-2 py-0.5 rounded-full text-xs font-black mono-num bg-surface-muted border-2 border-line text-ink">+${remainder}</span>`
                : '';
            return `
                <div class="flex flex-col items-center gap-2.5 w-full px-1">
                    <div class="flex flex-wrap gap-1.5 justify-center items-center">${starsHtml}${extraBadge}</div>
                    <button type="button" data-action="edit-score" class="px-2.5 py-0.5 rounded-full bg-surface-muted border-2 border-line-muted hover:border-line text-xs font-black mono-num text-ink-muted hover:text-ink transition-colors" title="Click to set exact score">
                        ${score} ${score === 1 ? 'pt' : 'pts'}
                    </button>
                </div>
            `;
        }

        if (state.scoringMode === 'bars') {
            const pct = Math.min(100, Math.max(0, (team.score / Math.max(1, state.barTarget)) * 100));
            return `
                <div class="w-full px-1 flex flex-col items-center gap-2.5">
                    <div class="sb-bar-track w-full h-10 flex items-stretch">
                        <div class="sb-bar-fill h-full flex items-center justify-end pr-2.5" style="width: ${pct}%;">
                            ${pct >= 22 ? `<span class="text-sm font-heading font-bold leading-none mono-num">${team.score}</span>` : ''}
                        </div>
                    </div>
                    <button type="button" data-action="edit-score" class="text-sm font-heading font-bold text-ink-muted hover:text-ink transition-colors mono-num" title="Click to set exact score">
                        <span class="text-ink">${team.score}</span> / ${state.barTarget}
                    </button>
                </div>
            `;
        }

        // Number mode (default)
        const digits = String(team.score).length;
        const sizeClass = digits >= 5
            ? 'text-[2.6rem] sm:text-[3rem]'
            : digits === 4
                ? 'text-[3.2rem] sm:text-[3.7rem]'
                : 'text-[4rem] sm:text-[4.6rem]';
        return `
            <button type="button" data-action="edit-score"
                class="score-tile px-6 py-3 min-w-[7.5rem] flex items-center justify-center"
                title="Click to type exact score" aria-label="Edit score for ${escapeHtml(team.name)}, currently ${team.score}">
                <span class="score-display ${sizeClass} font-bold tracking-tight leading-none" id="score-${team.id}">${team.score}</span>
            </button>
        `;
    }

    function buildBadgeHTML(team, leaderMeta) {
        const isGoal = state.scoringMode === 'bars' && team.score >= state.barTarget;
        const isLeader = leaderMeta.hasLeader && team.score === leaderMeta.maxScore;
        const badges = [];
        if (isLeader) {
            badges.push(`<span class="leader-badge">${leaderMeta.isTie ? '🤝 Tie' : '👑 Lead'}</span>`);
        }
        if (isGoal) {
            badges.push(`<span class="leader-badge goal-badge">🎯 Goal</span>`);
        }
        return badges.join('');
    }

    function buildStepLabel(sign) {
        const step = Math.abs(state.scoreStep) || 1;
        return step === 1 ? `${sign}1` : `${sign}${step}`;
    }

    function createCardElement(team, index, leaderMeta) {
        const isGoal = state.scoringMode === 'bars' && team.score >= state.barTarget;
        const isLeader = leaderMeta.hasLeader && team.score === leaderMeta.maxScore;
        const pool = team.type === 'player' ? PLAYER_ICONS : TEAM_ICONS;
        const icon = team.icon || pool[(team.id - 1) % pool.length];
        const shortcutHint = index < 9 ? `<span class="sb-kbd text-[10px] min-w-[1.2rem] px-1 py-0 ml-1 hidden sm:inline-flex" title="Press ${index + 1} to add points">${index + 1}</span>` : '';

        const card = document.createElement('article');
        card.className = `score-card p-4 sm:p-5 flex flex-col items-center justify-between select-none card-enter${isLeader ? ' is-leader' : ''}${isGoal ? ' is-goal' : ''}`;
        card.dataset.id = String(team.id);
        card.dataset.color = team.color;
        card.style.minHeight = '300px';

        const swatches = COLORS.map(c =>
            `<button type="button" class="color-dot${c === team.color ? ' active' : ''}" data-action="color" data-swatch="${c}" aria-label="Set color to ${c}" aria-pressed="${c === team.color}"></button>`
        ).join('');

        card.innerHTML = `
            <div class="w-full flex items-center justify-between gap-2 pt-1.5">
                <div class="flex items-center gap-1 min-w-0">
                    <span class="text-[10px] font-black text-ink-muted uppercase tracking-widest bg-surface-muted border border-line-muted px-2 py-0.5 rounded-md">${team.type}</span>
                    ${shortcutHint}
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <div class="flex items-center gap-1" role="group" aria-label="Card color">
                        ${swatches}
                    </div>
                    <button type="button" data-action="remove" class="sb-remove-btn w-8 h-8 rounded-lg bg-surface-muted border border-line-muted text-ink-muted hover:bg-pink hover:text-on-pink hover:border-line flex items-center justify-center" title="Remove ${escapeHtml(team.name)}" aria-label="Remove ${escapeHtml(team.name)}">
                        <i data-lucide="x" class="w-4 h-4"></i>
                    </button>
                </div>
            </div>

            <div class="w-full flex flex-col items-center mt-2 mb-1 min-h-[1.5rem]" data-role="badges">
                <div class="flex items-center justify-center gap-1.5 flex-wrap">${buildBadgeHTML(team, leaderMeta)}</div>
            </div>

            <div class="w-full flex flex-col items-center mb-2">
                <button type="button" data-action="icon" class="icon-picker-btn text-4xl sm:text-5xl leading-none p-1.5 mb-1" title="Click to change icon" aria-label="Change icon for ${escapeHtml(team.name)}">${icon}</button>
                <input type="text"
                    value="${escapeHtml(team.name)}"
                    maxlength="48"
                    data-action="name"
                    aria-label="Participant name"
                    class="team-name-input w-full text-center text-lg sm:text-xl font-heading font-bold py-1 px-2"
                    spellcheck="false">
            </div>

            <div class="flex-1 flex items-center justify-center w-full py-2 min-h-[5.5rem]" data-role="score-display">
                ${buildScoreHTML(team)}
            </div>

            <div class="flex items-center gap-2.5 w-full justify-center mt-2 pt-3 border-t-2 border-line-muted/70">
                <button type="button" onclick="updateScore(${team.id}, -1)"
                    class="sb-btn-minus h-12 sm:h-13 px-4 min-w-[3.5rem] flex items-center justify-center gap-1 text-base"
                    aria-label="Subtract ${Math.abs(state.scoreStep) || 1} from ${escapeHtml(team.name)}">
                    <span class="mono-num font-bold">${buildStepLabel('−')}</span>
                </button>
                <button type="button" onclick="updateScore(${team.id}, 1)"
                    class="sb-btn-plus h-12 sm:h-13 flex-1 max-w-[10.5rem] flex items-center justify-center gap-1 text-lg"
                    aria-label="Add ${Math.abs(state.scoreStep) || 1} to ${escapeHtml(team.name)}">
                    <span class="mono-num font-bold">${buildStepLabel('+')}</span>
                </button>
            </div>
        `;
        return card;
    }

    function renderGrid() {
        const grid = els.scoreGrid;
        if (!grid) return;

        if (state.teams.length === 0) {
            grid.className = 'w-full max-w-4xl grid grid-cols-1 gap-5 pb-6';
            grid.innerHTML = `
                <div class="bg-card border-[2.5px] border-line shadow-hard rounded-3xl p-8 sm:p-12 mt-8 sm:mt-14 flex flex-col items-center text-center">
                    <div class="w-20 h-20 rounded-2xl bg-surface-muted border-[2.5px] border-line shadow-hard-sm flex items-center justify-center mb-5 -rotate-3 text-blue-ink">
                        <i data-lucide="trophy" class="w-10 h-10"></i>
                    </div>
                    <h2 class="font-heading font-bold text-2xl sm:text-3xl text-ink">Ready to keep score?</h2>
                    <p class="text-ink-muted font-bold mt-2 mb-7 max-w-md">Start quickly with a ready-made setup or add your own teams and players.</p>
                    <div class="flex flex-wrap gap-2.5 justify-center">
                        <button type="button" onclick="applyStarter('two-teams')" class="btn-chunky bg-blue text-on-blue px-4 py-2.5 rounded-xl text-sm gap-1.5">
                            <i data-lucide="users" class="w-4 h-4"></i><span>2 Teams</span>
                        </button>
                        <button type="button" onclick="applyStarter('four-teams')" class="btn-chunky bg-pink text-on-pink px-4 py-2.5 rounded-xl text-sm gap-1.5">
                            <i data-lucide="layout-grid" class="w-4 h-4"></i><span>4 Teams</span>
                        </button>
                        <button type="button" onclick="applyStarter('class-vs-teacher')" class="btn-chunky bg-green text-on-green px-4 py-2.5 rounded-xl text-sm gap-1.5">
                            <i data-lucide="swords" class="w-4 h-4"></i><span>Class vs Teacher</span>
                        </button>
                        <button type="button" onclick="addPlayer()" class="sb-icon-btn px-4 py-2.5 text-sm font-heading font-bold gap-1.5">
                            <i data-lucide="user-plus" class="w-4 h-4"></i><span>Add Player</span>
                        </button>
                    </div>
                </div>
            `;
            refreshIcons(grid);
            updateSummaryBadge();
            return;
        }

        const leaderMeta = getLeaderMeta();
        const frag = document.createDocumentFragment();
        state.teams.forEach((team, idx) => {
            frag.appendChild(createCardElement(team, idx, leaderMeta));
        });
        grid.replaceChildren(frag);
        refreshIcons(grid);
        applyAutoFit();
        updateSummaryBadge();
    }

    function syncAllLeaderBadges() {
        const leaderMeta = getLeaderMeta();
        const cards = els.scoreGrid ? els.scoreGrid.querySelectorAll('.score-card') : [];
        cards.forEach(card => {
            const id = Number(card.dataset.id);
            const team = state.teams.find(t => t.id === id);
            if (!team) return;
            const isGoal = state.scoringMode === 'bars' && team.score >= state.barTarget;
            const isLeader = leaderMeta.hasLeader && team.score === leaderMeta.maxScore;
            card.classList.toggle('is-leader', isLeader);
            card.classList.toggle('is-goal', isGoal);
            const badgeWrap = card.querySelector('[data-role="badges"] > div');
            if (badgeWrap) badgeWrap.innerHTML = buildBadgeHTML(team, leaderMeta);
        });
    }

    function refreshStepLabelsInPlace() {
        const minusLabel = buildStepLabel('−');
        const plusLabel = buildStepLabel('+');
        if (!els.scoreGrid) return;
        els.scoreGrid.querySelectorAll('.sb-btn-minus span').forEach(el => { el.textContent = minusLabel; });
        els.scoreGrid.querySelectorAll('.sb-btn-plus span').forEach(el => { el.textContent = plusLabel; });
    }

    function spawnFloatingDelta(card, text, isPos) {
        const el = document.createElement('span');
        el.className = `score-delta ${isPos ? 'is-pos' : 'is-neg'}`;
        el.textContent = text;
        el.setAttribute('aria-hidden', 'true');
        card.appendChild(el);
        el.addEventListener('animationend', () => el.remove(), { once: true });
    }

    function triggerScoreBump(target, isPos) {
        if (!target) return;
        const cls = isPos ? 'score-bump-up' : 'score-bump-down';
        target.classList.remove('score-bump-up', 'score-bump-down');
        requestAnimationFrame(() => {
            target.classList.add(cls);
        });
    }

    function applyAutoFit() {
        const grid = els.scoreGrid;
        if (!grid || state.teams.length === 0) return;

        const count = state.teams.length;
        const stage = grid.parentElement;
        const containerWidth = (stage ? stage.clientWidth : window.innerWidth) - 32;

        grid.className = 'w-full max-w-7xl grid gap-4 sm:gap-5 pb-4';
        let cols = 1;
        if (state.autoFitCols === 0) {
            if (count >= 2 && containerWidth >= 520) cols = 2;
            if (count >= 3 && containerWidth >= 820) cols = 3;
            if (count >= 4 && containerWidth >= 1100) cols = 4;
            if (count >= 5 && containerWidth >= 1320 && count % 3 === 0) cols = 3;
        } else {
            cols = state.autoFitCols;
        }
        grid.classList.add(`grid-cols-${cols}`);

        // Keep cards tall enough to read clearly from the back row inside 1366x768
        const headerH = document.body.classList.contains('is-focus-mode')
            ? 24
            : (els.header ? els.header.offsetHeight : 64) + (els.toolbarWrap ? els.toolbarWrap.offsetHeight : 76);
        const availableH = Math.max(280, window.innerHeight - headerH - 40);
        const rows = Math.max(1, Math.ceil(count / cols));
        const idealH = Math.max(268, Math.min(440, Math.floor((availableH - (rows - 1) * 20) / rows)));

        const cards = grid.querySelectorAll('.score-card');
        cards.forEach(card => {
            card.style.minHeight = `${idealH}px`;
        });
    }

    // --- Core Actions ---
    function updateScore(id, delta) {
        const team = state.teams.find(t => t.id === Number(id));
        if (!team) return;

        const step = Math.abs(state.scoreStep) || 1;
        const change = delta * step;
        const prevScore = team.score;
        const nextScore = Math.max(0, prevScore + change);
        const actualChange = nextScore - prevScore;
        if (actualChange === 0) {
            playTone(180, 'triangle', 0.08, 0.03);
            return;
        }

        pushUndo(`${team.name} ${actualChange > 0 ? `+${actualChange}` : actualChange}`);
        team.score = nextScore;

        const card = els.scoreGrid ? els.scoreGrid.querySelector(`.score-card[data-id="${team.id}"]`) : null;
        if (card) {
            const scoreWrap = card.querySelector('[data-role="score-display"]');
            if (state.scoringMode === 'number') {
                const scoreEl = card.querySelector(`#score-${team.id}`);
                const prevDigits = String(prevScore).length;
                const nextDigits = String(nextScore).length;
                if (scoreEl && prevDigits === nextDigits) {
                    scoreEl.textContent = String(nextScore);
                    triggerScoreBump(scoreEl, actualChange > 0);
                } else if (scoreWrap) {
                    scoreWrap.innerHTML = buildScoreHTML(team);
                    triggerScoreBump(scoreWrap.querySelector(`#score-${team.id}`), actualChange > 0);
                }
            } else if (scoreWrap) {
                scoreWrap.innerHTML = buildScoreHTML(team);
            }
            spawnFloatingDelta(card, actualChange > 0 ? `+${actualChange}` : `${actualChange}`, actualChange > 0);
        } else {
            renderGrid();
        }

        syncAllLeaderBadges();
        updateSummaryBadge();

        // Check goal crossing in Bars mode
        if (state.scoringMode === 'bars' && prevScore < state.barTarget && nextScore >= state.barTarget) {
            playFanfare();
            launchConfetti(1400);
            notify(`🎯 ${team.name} reached the goal!`, 'success');
        } else if (actualChange > 0) {
            playTone(520 + Math.min(nextScore, 24) * 18, 'sine', 0.1, 0.045);
        } else {
            playTone(260, 'triangle', 0.09, 0.04);
        }

        save();
    }

    async function promptEditScore(id) {
        const team = state.teams.find(t => t.id === Number(id));
        if (!team) return;
        const val = await promptValue({
            title: `Set Score: ${team.name}`,
            description: 'Enter a whole number (0 or higher).',
            placeholder: String(team.score),
            defaultValue: String(team.score),
            confirmText: 'Save Score',
            icon: 'hash',
            iconColor: team.color,
            validation: (raw) => {
                const trimmed = String(raw ?? '').trim();
                if (!/^\d+$/.test(trimmed)) return 'Please enter a whole number (0 or higher).';
                return null;
            }
        });
        if (val === null) return;
        const next = Math.max(0, parseInt(val, 10) || 0);
        if (next === team.score) return;

        pushUndo(`set ${team.name} to ${next}`);
        team.score = next;
        const card = els.scoreGrid ? els.scoreGrid.querySelector(`.score-card[data-id="${team.id}"]`) : null;
        if (card) {
            const scoreWrap = card.querySelector('[data-role="score-display"]');
            if (scoreWrap) scoreWrap.innerHTML = buildScoreHTML(team);
        } else {
            renderGrid();
        }
        syncAllLeaderBadges();
        updateSummaryBadge();
        playTone(587.33, 'sine', 0.09, 0.04);
        save();
    }

    function addParticipant(type) {
        const isPlayer = type === 'player';
        const nextId = getNextId();
        const color = COLORS[state.teams.length % COLORS.length];
        const pool = isPlayer ? PLAYER_ICONS : TEAM_ICONS;
        const icon = pool[(nextId - 1) % pool.length];
        const name = getNextDefaultName(type);

        pushUndo(`add ${name}`);
        state.teams.push({ id: nextId, name, score: 0, color, icon, type });
        playTone(isPlayer ? 620 : 480, 'triangle', 0.09, 0.04);
        renderGrid();
        save();
    }

    function addTeam() { addParticipant('team'); }
    function addPlayer() { addParticipant('player'); }

    async function openBulkAdd() {
        const raw = await promptValue({
            title: 'Add a List of Names',
            description: 'Separate names with commas (for example: Lions, Tigers, Bears).',
            placeholder: 'Lions, Tigers, Bears',
            confirmText: 'Add All',
            icon: 'list-plus',
            iconColor: 'blue',
            validation: (val) => {
                const names = parseNameList(val);
                if (names.length === 0) return 'Please enter at least one name.';
                return null;
            }
        });
        if (raw === null) return;
        const names = parseNameList(raw).slice(0, 24);
        if (names.length === 0) return;

        pushUndo(`add ${names.length} names`);
        names.forEach(name => {
            const nextId = getNextId();
            state.teams.push({
                id: nextId,
                name: name.slice(0, 48),
                score: 0,
                color: COLORS[state.teams.length % COLORS.length],
                icon: TEAM_ICONS[(nextId - 1) % TEAM_ICONS.length],
                type: 'team'
            });
        });
        playTone(660, 'triangle', 0.12, 0.045);
        renderGrid();
        save();
        notify(`Added ${names.length} ${names.length === 1 ? 'card' : 'cards'}`, 'success');
    }

    function parseNameList(raw) {
        return String(raw || '')
            .split(/[,;\n]+/)
            .map(s => s.trim())
            .filter(Boolean);
    }

    async function removeTeam(id) {
        const team = state.teams.find(t => t.id === Number(id));
        if (!team) return;
        const confirmed = await confirmAction({
            title: `Remove ${team.name}?`,
            message: 'This card and its current points will be removed. You can undo right after.',
            confirmText: 'Remove',
            variant: 'danger',
            icon: 'trash-2'
        });
        if (!confirmed) return;

        pushUndo(`remove ${team.name}`);
        state.teams = state.teams.filter(t => t.id !== Number(id));
        playTone(240, 'triangle', 0.12, 0.04);
        renderGrid();
        save();
    }

    async function deleteAllTeams() {
        if (state.teams.length === 0) return;
        const confirmed = await confirmAction({
            title: 'Clear Board?',
            message: 'This removes every team and player card. You can undo right after.',
            confirmText: 'Clear All',
            variant: 'danger',
            icon: 'trash-2'
        });
        if (!confirmed) return;

        pushUndo('clear board');
        state.teams = [];
        playTone(220, 'triangle', 0.16, 0.045);
        renderGrid();
        save();
    }

    async function resetScores() {
        if (state.teams.length === 0) return;
        const hasAnyScore = state.teams.some(t => t.score > 0);
        if (!hasAnyScore) {
            notify('All scores are already at 0', 'info');
            return;
        }
        const confirmed = await confirmAction({
            title: 'Reset All Scores?',
            message: 'Every score will return to 0, keeping your team names and icons.',
            confirmText: 'Reset to 0',
            variant: 'primary',
            icon: 'rotate-ccw'
        });
        if (!confirmed) return;

        pushUndo('reset scores');
        state.teams.forEach(t => { t.score = 0; });
        playTone(330, 'triangle', 0.12, 0.04);
        renderGrid();
        save();
        notify('Scores reset to 0', 'info');
    }

    function sortByScore() {
        if (state.teams.length < 2) return;
        pushUndo('sort by rank');
        state.teams.sort((a, b) => b.score - a.score || a.id - b.id);
        playTone(540, 'sine', 0.08, 0.04);
        renderGrid();
        save();
        notify('Sorted highest to lowest', 'info');
    }

    async function applyStarter(kind) {
        const hasProgress = state.teams.some(t => t.score > 0);
        if (hasProgress) {
            const ok = await confirmAction({
                title: 'Start a New Board?',
                message: 'This replaces the current cards and scores with the starter setup.',
                confirmText: 'Replace Board',
                variant: 'primary',
                icon: 'layout-grid'
            });
            if (!ok) return;
        }

        let next;
        if (kind === 'four-teams') {
            next = [
                { id: 1, name: 'Team 1', score: 0, color: 'blue', icon: '🦁', type: 'team' },
                { id: 2, name: 'Team 2', score: 0, color: 'pink', icon: '🦊', type: 'team' },
                { id: 3, name: 'Team 3', score: 0, color: 'green', icon: '🐯', type: 'team' },
                { id: 4, name: 'Team 4', score: 0, color: 'orange', icon: '🐼', type: 'team' }
            ];
        } else if (kind === 'class-vs-teacher') {
            next = [
                { id: 1, name: 'Class', score: 0, color: 'green', icon: '🧑‍🎓', type: 'team' },
                { id: 2, name: 'Teacher', score: 0, color: 'pink', icon: '🧑‍🏫', type: 'team' }
            ];
        } else {
            next = [
                { id: 1, name: 'Team 1', score: 0, color: 'blue', icon: '🦁', type: 'team' },
                { id: 2, name: 'Team 2', score: 0, color: 'pink', icon: '🦊', type: 'team' }
            ];
        }

        pushUndo('quick start');
        state.teams = next;
        playTone(580, 'triangle', 0.1, 0.04);
        renderGrid();
        save();
    }

    function cycleIcon(id) {
        const team = state.teams.find(t => t.id === Number(id));
        if (!team) return;
        const pool = team.type === 'player' ? PLAYER_ICONS : TEAM_ICONS;
        const idx = pool.indexOf(team.icon);
        team.icon = pool[(idx + 1) % pool.length];
        const btn = els.scoreGrid ? els.scoreGrid.querySelector(`.score-card[data-id="${team.id}"] [data-action="icon"]`) : null;
        if (btn) btn.textContent = team.icon;
        playTone(680, 'sine', 0.05, 0.025);
        save();
    }

    function updateTeamColor(id, color) {
        if (!COLORS.includes(color)) return;
        const team = state.teams.find(t => t.id === Number(id));
        if (!team || team.color === color) return;
        team.color = color;
        const card = els.scoreGrid ? els.scoreGrid.querySelector(`.score-card[data-id="${team.id}"]`) : null;
        if (card) {
            card.dataset.color = color;
            card.querySelectorAll('.color-dot').forEach(dot => {
                const isMatch = dot.dataset.swatch === color;
                dot.classList.toggle('active', isMatch);
                dot.setAttribute('aria-pressed', String(isMatch));
            });
        }
        save();
    }

    function updateName(id, newName) {
        const team = state.teams.find(t => t.id === Number(id));
        if (!team) return;
        const cleaned = String(newName || '').trim().slice(0, 48);
        if (!cleaned) return;
        team.name = cleaned;
        save();
    }

    // --- Options & View ---
    function toggleSettings(forceState) {
        if (!els.settingsPanel) return;
        const willOpen = typeof forceState === 'boolean'
            ? forceState
            : els.settingsPanel.classList.contains('hidden');
        els.settingsPanel.classList.toggle('hidden', !willOpen);
        if (els.settingsBtn) {
            els.settingsBtn.setAttribute('aria-expanded', String(willOpen));
        }
        requestAnimationFrame(() => applyAutoFit());
    }

    function setScoringMode(mode) {
        if (!['number', 'stars', 'bars'].includes(mode)) return;
        state.scoringMode = mode;
        syncSettingsUI();
        renderGrid();
        save();
    }

    function setScoreStep(step) {
        const parsed = parseInt(step, 10);
        if (!Number.isFinite(parsed) || parsed < 1 || parsed > 999) return;
        state.scoreStep = parsed;
        syncSettingsUI();
        refreshStepLabelsInPlace();
        save();
    }

    async function promptCustomStep() {
        const val = await promptValue({
            title: 'Custom Point Step',
            description: 'Choose how many points each tap adds or removes (1–999).',
            placeholder: String(state.scoreStep),
            defaultValue: String(state.scoreStep),
            confirmText: 'Apply',
            icon: 'plus-circle',
            iconColor: 'orange',
            validation: (raw) => {
                const num = Number(String(raw ?? '').trim());
                if (!Number.isInteger(num) || num < 1 || num > 999) return 'Enter a whole number from 1 to 999.';
                return null;
            }
        });
        if (val === null) return;
        setScoreStep(parseInt(val, 10));
    }

    function setBarTarget(val) {
        const parsed = parseInt(val, 10);
        state.barTarget = Math.min(999, Math.max(1, Number.isFinite(parsed) ? parsed : 10));
        syncSettingsUI();
        renderGrid();
        save();
    }

    function autoFitCards() {
        state.autoFitCols = (state.autoFitCols + 1) % LAYOUT_LABELS.length;
        syncSettingsUI();
        applyAutoFit();
        playTone(520, 'sine', 0.06, 0.03);
        save();
    }

    function toggleSound() {
        state.soundEnabled = !state.soundEnabled;
        updateSoundUI();
        if (state.soundEnabled) playTone(600, 'sine', 0.07, 0.035);
        save();
    }

    function toggleTheme() {
        const isDark = document.documentElement.classList.toggle('dark');
        try {
            localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
        } catch (_) {}
        updateThemeUI();
    }

    function toggleFocusMode(forceState) {
        const willEnable = typeof forceState === 'boolean'
            ? forceState
            : !document.body.classList.contains('is-focus-mode');
        document.body.classList.toggle('is-focus-mode', willEnable);
        requestAnimationFrame(() => applyAutoFit());
    }

    // --- Winner Podium & Modals ---
    function openPodium() {
        if (!els.podiumModal || state.teams.length === 0) return;
        const sorted = [...state.teams].sort((a, b) => b.score - a.score || a.id - b.id);
        const topScore = sorted[0].score;
        const winners = sorted.filter(t => t.score === topScore);
        const eyebrow = document.getElementById('podiumEyebrow');
        const title = document.getElementById('podiumTitle');
        const list = document.getElementById('podiumList');

        if (topScore === 0) {
            eyebrow.textContent = 'Scoreboard Check';
            title.textContent = 'All Tied at 0!';
        } else if (winners.length > 1) {
            eyebrow.textContent = `Tie at ${topScore} pts`;
            title.textContent = winners.map(w => w.name).slice(0, 2).join(' & ') + (winners.length > 2 ? ` +${winners.length - 2}` : '');
        } else {
            eyebrow.textContent = 'Champion!';
            title.textContent = `${winners[0].icon || '🏆'} ${winners[0].name}`;
        }

        const medals = ['🥇', '🥈', '🥉'];
        let currentRank = 0;
        let lastScore = null;
        list.innerHTML = sorted.slice(0, 5).map((team, idx) => {
            if (team.score !== lastScore) {
                currentRank = idx + 1;
                lastScore = team.score;
            }
            const medal = medals[currentRank - 1] || `#${currentRank}`;
            const isFirst = topScore > 0 && team.score === topScore;
            return `
                <div class="podium-row${isFirst ? ' is-first' : ''} px-4 py-2.5 flex items-center justify-between gap-3">
                    <div class="flex items-center gap-2.5 min-w-0">
                        <span class="text-xl w-7 text-center shrink-0">${medal}</span>
                        <span class="text-xl shrink-0">${team.icon || '🎯'}</span>
                        <span class="font-heading font-bold text-ink truncate">${escapeHtml(team.name)}</span>
                    </div>
                    <span class="font-heading font-bold text-lg mono-num text-ink shrink-0">${team.score}</span>
                </div>
            `;
        }).join('');

        els.podiumModal.classList.remove('hidden');
        refreshIcons(els.podiumModal);
    }

    function closePodium() {
        if (els.podiumModal) els.podiumModal.classList.add('hidden');
    }

    function openShortcuts() {
        if (!els.shortcutsModal) return;
        els.shortcutsModal.classList.remove('hidden');
        refreshIcons(els.shortcutsModal);
    }

    function closeShortcuts() {
        if (els.shortcutsModal) els.shortcutsModal.classList.add('hidden');
    }

    function celebrate(showPodium = false) {
        if (state.teams.length === 0) {
            notify('Add a team or player first', 'info');
            return;
        }
        playFanfare();
        launchConfetti(2600);
        if (showPodium) openPodium();
    }

    // --- Canvas Confetti (zero DOM node churn, theme-aware, reduced-motion safe) ---
    function getThemePalette() {
        const styles = getComputedStyle(document.documentElement);
        return COLORS
            .map(c => styles.getPropertyValue(COLOR_INDEX_MAP[c]).trim())
            .filter(Boolean);
    }

    function launchConfetti(durationMs = 2400) {
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            return;
        }
        const canvas = els.confettiCanvas;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = window.innerWidth;
        const h = window.innerHeight;
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const palette = getThemePalette();
        const fallback = ['#26468F', '#C2512C', '#E5A229', '#A85C22'];
        const colors = palette.length > 0 ? palette : fallback;

        const count = Math.min(140, Math.max(70, Math.floor(w / 10)));
        for (let i = 0; i < count; i++) {
            confettiParticles.push({
                x: Math.random() * w,
                y: -20 - Math.random() * h * 0.35,
                vx: (Math.random() - 0.5) * 4.2,
                vy: 2.5 + Math.random() * 4.2,
                size: 6 + Math.random() * 7,
                rot: Math.random() * Math.PI * 2,
                vr: (Math.random() - 0.5) * 0.24,
                color: colors[i % colors.length],
                shape: i % 3 === 0 ? 'circle' : 'rect'
            });
        }

        const endAt = performance.now() + durationMs;
        if (confettiRaf) return; // reuse active loop

        const tick = (now) => {
            ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
            const stillSpawning = now < endAt;
            confettiParticles = confettiParticles.filter(p => {
                p.x += p.vx;
                p.y += p.vy;
                p.vy += 0.06;
                p.vx *= 0.992;
                p.rot += p.vr;

                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot);
                ctx.fillStyle = p.color;
                if (p.shape === 'circle') {
                    ctx.beginPath();
                    ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    ctx.fillRect(-p.size * 0.5, -p.size * 0.35, p.size, p.size * 0.7);
                }
                ctx.restore();
                return p.y < window.innerHeight + 30 && (stillSpawning || p.y > -200);
            });

            if (confettiParticles.length > 0) {
                confettiRaf = requestAnimationFrame(tick);
            } else {
                confettiRaf = null;
                ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
            }
        };
        confettiRaf = requestAnimationFrame(tick);
    }

    // --- Event Delegation & Keyboard Shortcuts ---
    function bindEvents() {
        if (els.scoreGrid) {
            els.scoreGrid.addEventListener('click', (e) => {
                const actionEl = e.target.closest('[data-action]');
                if (!actionEl) return;
                const card = actionEl.closest('.score-card');
                if (!card) return;
                const id = Number(card.dataset.id);
                const action = actionEl.dataset.action;

                if (action === 'icon') cycleIcon(id);
                else if (action === 'color') updateTeamColor(id, actionEl.dataset.swatch);
                else if (action === 'remove') removeTeam(id);
                else if (action === 'edit-score') promptEditScore(id);
            });

            els.scoreGrid.addEventListener('change', (e) => {
                const target = e.target;
                if (!target.matches('[data-action="name"]')) return;
                const card = target.closest('.score-card');
                if (!card) return;
                updateName(Number(card.dataset.id), target.value);
            });
        }

        // Backdrop click to close modals
        if (els.podiumModal) {
            els.podiumModal.addEventListener('click', (e) => {
                if (e.target === els.podiumModal) closePodium();
            });
        }
        if (els.shortcutsModal) {
            els.shortcutsModal.addEventListener('click', (e) => {
                if (e.target === els.shortcutsModal) closeShortcuts();
            });
        }

        // Throttled resize
        window.addEventListener('resize', () => {
            if (resizeRaf) return;
            resizeRaf = requestAnimationFrame(() => {
                resizeRaf = null;
                applyAutoFit();
            });
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
            const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);

            if (e.key === 'Escape') {
                if (els.podiumModal && !els.podiumModal.classList.contains('hidden')) {
                    closePodium();
                    return;
                }
                if (els.shortcutsModal && !els.shortcutsModal.classList.contains('hidden')) {
                    closeShortcuts();
                    return;
                }
                if (document.body.classList.contains('is-focus-mode')) {
                    toggleFocusMode(false);
                }
                return;
            }

            if (isTyping) return;

            // Undo: Ctrl+Z / Cmd+Z
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
                e.preventDefault();
                undoLastAction();
                return;
            }

            if (e.ctrlKey || e.metaKey || e.altKey) return;

            // If a modal is open, ignore hotkeys
            if (document.getElementById('universalInputModal') && !document.getElementById('universalInputModal').classList.contains('hidden')) return;
            if (document.getElementById('kk-confirm-modal') && !document.getElementById('kk-confirm-modal').classList.contains('hidden')) return;

            const key = e.key.toLowerCase();
            if (key === 'f') { e.preventDefault(); toggleFocusMode(); return; }
            if (key === 's') { e.preventDefault(); toggleSettings(); return; }
            if (key === 'm') { e.preventDefault(); toggleSound(); return; }
            if (key === 'w') { e.preventDefault(); celebrate(true); return; }
            if (e.key === '?') { e.preventDefault(); openShortcuts(); return; }

            // Number keys 1-9 to award/subtract points
            if (/^[1-9]$/.test(e.key)) {
                const idx = parseInt(e.key, 10) - 1;
                const team = state.teams[idx];
                if (team) {
                    e.preventDefault();
                    updateScore(team.id, e.shiftKey ? -1 : 1);
                }
            }
        });

        // Flush pending cloud save before leaving page
        window.addEventListener('beforeunload', () => {
            if (confettiRaf) {
                cancelAnimationFrame(confettiRaf);
                confettiRaf = null;
            }
            flushCloudSave();
        });
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') flushCloudSave();
        });
    }

    // --- Expose Public Globals (preserves HTML handlers & existing test selectors) ---
    Object.assign(window, {
        addTeam,
        addPlayer,
        openBulkAdd,
        removeTeam,
        deleteAllTeams,
        resetScores,
        sortByScore,
        applyStarter,
        cycleIcon,
        updateTeamColor,
        updateName,
        updateScore,
        toggleSettings,
        setScoringMode,
        setScoreStep,
        promptCustomStep,
        setBarTarget,
        autoFitCards,
        undoLastAction,
        toggleSound,
        toggleTheme,
        toggleFocusMode,
        celebrate,
        closePodium,
        openShortcuts,
        closeShortcuts
    });

    // --- Initialization ---
    document.addEventListener('DOMContentLoaded', async () => {
        els.header = document.getElementById('appHeader');
        els.toolbarWrap = document.getElementById('toolbarWrap');
        els.scoreGrid = document.getElementById('scoreGrid');
        els.settingsPanel = document.getElementById('settingsPanel');
        els.settingsBtn = document.getElementById('settingsBtn');
        els.soundBtn = document.getElementById('soundBtn');
        els.themeBtn = document.getElementById('themeBtn');
        els.undoBtn = document.getElementById('undoBtn');
        els.fitLabel = document.getElementById('fit-label');
        els.summaryBadge = document.getElementById('summaryBadge');
        els.podiumModal = document.getElementById('podiumModal');
        els.shortcutsModal = document.getElementById('shortcutsModal');
        els.confettiCanvas = document.getElementById('confettiCanvas');

        updateThemeUI();
        refreshIcons();
        bindEvents();

        if (typeof window.requireAuth === 'function') {
            await window.requireAuth();
        }

        loadFromLocalStorage();
        syncSettingsUI();
        updateSoundUI();
        updateUndoUI();
        renderGrid();
        await loadFromCloud();
        if (svBc) {
            if (IS_PLAYER_WINDOW) {
                svBc.onmessage = (evt) => {
                    const d = evt && evt.data;
                    if (!d || d.type !== 'state-update' || !d.state) return;
                    if (applyLoadedData(d.state)) {
                        syncSettingsUI();
                        renderGrid();
                    }
                };
                svBc.postMessage({ type: 'player-ready' });
            } else {
                svBc.onmessage = (evt) => {
                    if (evt.data?.type === 'player-ready') broadcastScoreboard();
                };
                document.querySelector('[data-kk-sv-broadcast]')?.addEventListener('click', () => {
                    setTimeout(broadcastScoreboard, 250);
                });
            }
        }
    });
})();
