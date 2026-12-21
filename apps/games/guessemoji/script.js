/**
 * GUESS THE EMOJI — Classroom Edition
 * Core gameplay, progressive hints, live countdown, scoreboard, and KlassKitSets sync.
 */

const PRESETS = [
    {
        name: '⭐ Starter Mix (Simple)',
        id: 'starter',
        questions: [
            { category: 'ANIMALS', answer: 'Cat', emojis: '🐱🐟' },
            { category: 'FOOD', answer: 'Pizza', emojis: '🍕🧀' },
            { category: 'WEATHER', answer: 'Sunny', emojis: '☀️😎' },
            { category: 'SPORTS', answer: 'Soccer', emojis: '⚽🏃' },
            { category: 'SCHOOL', answer: 'Book', emojis: '📚✏️' },
            { category: 'FOOD', answer: 'Ice Cream', emojis: '🍦❄️' }
        ]
    },
    {
        name: '🌍 World Tour',
        id: 'world',
        questions: [
            { category: 'NATIONS', answer: 'Australia', emojis: '🦘🐨🌊☀️' },
            { category: 'NATIONS', answer: 'Japan', emojis: '🍣👘🗻🚄' },
            { category: 'NATIONS', answer: 'Germany', emojis: '🍺🥨⚽🏰' },
            { category: 'NATIONS', answer: 'Italy', emojis: '🍕🍝🍷🏛️' },
            { category: 'CITIES', answer: 'New York', emojis: '🗽🚕🍎🏙️' },
            { category: 'CITIES', answer: 'Paris', emojis: '🥐🥖🍷🗼' },
        ]
    },
    {
        name: '🗣️ English Idioms',
        id: 'idioms',
        questions: [
            { category: 'IDIOMS', answer: 'Cold Feet', emojis: '🥶🦶' },
            { category: 'IDIOMS', answer: 'Break a Leg', emojis: '🔨🦵' },
            { category: 'IDIOMS', answer: 'Piece of Cake', emojis: '🍰😋' },
            { category: 'IDIOMS', answer: 'Study Hard', emojis: '👊📚' },
            { category: 'IDIOMS', answer: 'Time Flies', emojis: '⏰🪽' },
        ]
    },
    {
        name: '🏠 Daily Routines',
        id: 'actions',
        questions: [
            { category: 'VERBS', answer: 'Wake Up', emojis: '⏰☀️' },
            { category: 'VERBS', answer: 'Eat Breakfast', emojis: '🍳☕' },
            { category: 'VERBS', answer: 'Go to School', emojis: '🚌🏫' },
            { category: 'VERBS', answer: 'Play Games', emojis: '🎮😂' },
            { category: 'VERBS', answer: 'Brush Teeth', emojis: '🪥😁✨' },
        ]
    },
    {
        name: '🦁 Animals & Nature',
        id: 'animals',
        questions: [
            { category: 'ANIMALS', answer: 'Butterfly', emojis: '🧈🪰🌸' },
            { category: 'ANIMALS', answer: 'Sea Horse', emojis: '🌊🐴' },
            { category: 'ANIMALS', answer: 'Hot Dog', emojis: '🔥🐶' },
            { category: 'NATURE', answer: 'Rainbow', emojis: '🌧️🏹🌈' },
            { category: 'ANIMALS', answer: 'Starfish', emojis: '⭐🐟🌊' },
        ]
    },
    {
        name: '🍕 Food & Drinks',
        id: 'food',
        questions: [
            { category: 'FOOD', answer: 'Ice Cream', emojis: '🧊🍦' },
            { category: 'FOOD', answer: 'Pineapple', emojis: '🌲🍎🍍' },
            { category: 'FOOD', answer: 'Milkshake', emojis: '🥛🤝🍓' },
            { category: 'FOOD', answer: 'Pancake', emojis: '🍳🎂🍁' },
            { category: 'FOOD', answer: 'Watermelon', emojis: '💧🍈' },
        ]
    },
    {
        name: '🎬 Movies & Stories',
        id: 'movies',
        questions: [
            { category: 'MOVIES', answer: 'The Lion King', emojis: '🦁👑🌅' },
            { category: 'MOVIES', answer: 'Finding Nemo', emojis: '🔍🐠🌊' },
            { category: 'MOVIES', answer: 'Frozen', emojis: '❄️👸⛄' },
            { category: 'MOVIES', answer: 'Toy Story', emojis: '🤠🚀🧸' },
            { category: 'MOVIES', answer: 'Spider-Man', emojis: '🕷️🕸️🧑' },
        ]
    },
    {
        name: '✨ Start Fresh (Empty)',
        id: 'empty',
        questions: [
            { category: 'EXAMPLE', answer: 'Edit Me', emojis: '✏️' }
        ]
    }
];

function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/[&<>"']/g, ch => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[ch]));
}

function getThemeColors() {
    const style = getComputedStyle(document.documentElement);
    return [
        style.getPropertyValue('--color-pink').trim() || '#ff4785',
        style.getPropertyValue('--color-orange').trim() || '#ff7e33',
        style.getPropertyValue('--color-green').trim() || '#00d063',
        style.getPropertyValue('--color-blue').trim() || '#1ea7fd'
    ];
}

async function confirmAction(message, title = 'Are you sure?') {
    if (window.KlassKitModalToast && typeof window.KlassKitModalToast.confirm === 'function') {
        return window.KlassKitModalToast.confirm(title, message, {
            variant: 'danger',
            confirmText: 'Yes, Do it',
            cancelText: 'Cancel',
            icon: 'alert-triangle'
        });
    }
    if (typeof window.showConfirmModal === 'function') {
        return window.showConfirmModal(message, { title, confirmText: 'Yes, Do it' });
    }
    return true;
}

/* ============================================================================
   AUDIO CONTROLLER (Tone.js)
   ============================================================================ */
const SOUND_KEY = 'sound_emoji-game';
const AudioController = {
    enabled: localStorage.getItem(SOUND_KEY) !== 'off',

    async init() {
        try {
            if (typeof Tone !== 'undefined' && Tone.context && Tone.context.state !== 'running') {
                await Tone.start();
            }
        } catch (_) {}
    },

    syncUI() {
        const btn = document.getElementById('sound-toggle');
        if (!btn) return;
        const icon = this.enabled ? 'volume-2' : 'volume-x';
        btn.innerHTML = `<i data-lucide="${icon}" class="w-5 h-5"></i>`;
        btn.setAttribute('aria-pressed', String(this.enabled));
        if (window.lucide) window.lucide.createIcons();
    },

    toggle() {
        this.enabled = !this.enabled;
        localStorage.setItem(SOUND_KEY, this.enabled ? 'on' : 'off');
        this.syncUI();
        if (this.enabled) {
            this.init();
            this.playPop();
        }
    },

    playPop() {
        if (!this.enabled || typeof Tone === 'undefined') return;
        try {
            const synth = new Tone.MembraneSynth().toDestination();
            synth.triggerAttackRelease('C2', '16n');
            setTimeout(() => synth.dispose(), 500);
        } catch (_) {}
    },

    playHint() {
        if (!this.enabled || typeof Tone === 'undefined') return;
        try {
            const synth = new Tone.Synth().toDestination();
            synth.triggerAttackRelease('E5', '16n');
            setTimeout(() => synth.dispose(), 500);
        } catch (_) {}
    },

    playReveal() {
        if (!this.enabled || typeof Tone === 'undefined') return;
        try {
            const synth = new Tone.PolySynth(Tone.Synth).toDestination();
            synth.triggerAttackRelease(['C4', 'E4', 'G4', 'B4'], '8n');
            setTimeout(() => synth.dispose(), 1000);
        } catch (_) {}
    },

    playTimeUp() {
        if (!this.enabled || typeof Tone === 'undefined') return;
        try {
            const synth = new Tone.Synth().toDestination();
            const now = Tone.now();
            synth.triggerAttackRelease('G4', '16n', now);
            synth.triggerAttackRelease('C4', '8n', now + 0.14);
            setTimeout(() => synth.dispose(), 800);
        } catch (_) {}
    },

    playWin() {
        if (!this.enabled || typeof Tone === 'undefined') return;
        try {
            const synth = new Tone.PolySynth(Tone.Synth).toDestination();
            const now = Tone.now();
            synth.triggerAttackRelease(['C4', 'E4', 'G4', 'C5'], '8n', now);
            synth.triggerAttackRelease(['G4', 'B4', 'D5', 'G5'], '8n', now + 0.2);
            synth.triggerAttackRelease(['C5', 'E5', 'G5', 'C6'], '2n', now + 0.4);
            setTimeout(() => synth.dispose(), 3000);
        } catch (_) {}
    }
};

/* ============================================================================
   CLASSROOM SCOREBOARD
   ============================================================================ */
const SCORE_KEY = 'kk_emoji_game_scores';
const Scoreboard = {
    visible: false,
    teams: [
        { name: 'Team A', score: 0 },
        { name: 'Team B', score: 0 }
    ],

    init() {
        try {
            const raw = localStorage.getItem(SCORE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed.teams) && parsed.teams.length > 0) {
                    this.teams = parsed.teams.slice(0, 4).map((t, i) => ({
                        name: String(t.name || `Team ${String.fromCharCode(65 + i)}`),
                        score: Number.isFinite(Number(t.score)) ? Number(t.score) : 0
                    }));
                }
                this.visible = Boolean(parsed.visible);
            }
        } catch (_) {}
        this.render();
    },

    save() {
        try {
            localStorage.setItem(SCORE_KEY, JSON.stringify({
                visible: this.visible,
                teams: this.teams
            }));
        } catch (_) {}
    },

    toggle() {
        this.visible = !this.visible;
        this.save();
        this.render();
        AudioController.playPop();
    },

    addTeam() {
        if (this.teams.length >= 4) {
            window.KlassKitModalToast?.toast('Maximum 4 teams supported.', 'info');
            return;
        }
        const letter = String.fromCharCode(65 + this.teams.length);
        this.teams.push({ name: `Team ${letter}`, score: 0 });
        this.save();
        this.render();
        AudioController.playPop();
    },

    removeTeam(idx) {
        if (this.teams.length <= 2) return;
        this.teams.splice(idx, 1);
        this.save();
        this.render();
        AudioController.playPop();
    },

    adjust(idx, delta) {
        if (!this.teams[idx]) return;
        this.teams[idx].score = Math.max(0, this.teams[idx].score + delta);
        this.save();
        this.render();
        AudioController.playPop();
    },

    rename(idx, name) {
        if (!this.teams[idx]) return;
        this.teams[idx].name = name.trim() || `Team ${String.fromCharCode(65 + idx)}`;
        this.save();
    },

    resetScores() {
        this.teams.forEach(t => { t.score = 0; });
        this.save();
        this.render();
        AudioController.playPop();
    },

    getSummaryText() {
        if (!this.visible) return '';
        return this.teams.map(t => `${t.name}: ${t.score}`).join(' · ');
    },

    render() {
        const strip = document.getElementById('scoreboard-strip');
        const btn = document.getElementById('btn-scoreboard');
        const container = document.getElementById('scoreboard-teams');
        if (!strip || !container) return;

        strip.classList.toggle('hidden', !this.visible);
        if (btn) {
            btn.setAttribute('aria-pressed', String(this.visible));
            btn.classList.toggle('bg-green', this.visible);
            btn.classList.toggle('text-on-green', this.visible);
        }

        const accents = ['border-blue', 'border-pink', 'border-green', 'border-orange'];
        container.innerHTML = this.teams.map((t, idx) => `
            <div class="flex items-center gap-2 bg-surface-muted border-2 ${accents[idx % accents.length]} rounded-xl px-2.5 py-1">
                <input type="text" value="${escapeHtml(t.name)}" aria-label="Team name"
                    onchange="Scoreboard.rename(${idx}, this.value)"
                    class="w-20 sm:w-24 bg-transparent font-heading text-xs sm:text-sm font-bold text-ink outline-none border-b border-transparent focus:border-blue truncate" />
                <button type="button" onclick="Scoreboard.adjust(${idx}, -1)" aria-label="Subtract point"
                    class="w-6 h-6 rounded-lg bg-card border border-line text-ink font-bold text-xs flex items-center justify-center hover:bg-pink/15">−</button>
                <span class="font-mono font-bold text-sm sm:text-base min-w-[1.5rem] text-center text-ink">${t.score}</span>
                <button type="button" onclick="Scoreboard.adjust(${idx}, 1)" aria-label="Add point"
                    class="w-6 h-6 rounded-lg bg-card border border-line text-ink font-bold text-xs flex items-center justify-center hover:bg-green/20">+</button>
                ${this.teams.length > 2 ? `
                <button type="button" onclick="Scoreboard.removeTeam(${idx})" aria-label="Remove team"
                    class="text-ink-muted hover:text-pink-ink text-xs px-1">×</button>
                ` : ''}
            </div>
        `).join('');

        if (window.lucide) window.lucide.createIcons();
    }
};

/* ============================================================================
   UI CONTROLLER
   ============================================================================ */
const THEME_KEY = 'theme_emoji-game';
const MODE_KEY = 'kk_guessemoji_mode';
const UI = {
    activeEmojiInput: null,
    activePickerButton: null,
    mode: localStorage.getItem(MODE_KEY) === 'custom' ? 'custom' : 'quick',
    isPlaying: false,

    init() {
        AudioController.syncUI();
        Scoreboard.init();
        this.syncPickerTheme();

        new MutationObserver(() => this.syncPickerTheme()).observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['class']
        });

        if (window.lucide) window.lucide.createIcons();

        const pickerEl = document.querySelector('emoji-picker');
        if (pickerEl) {
            pickerEl.addEventListener('emoji-click', event => {
                this.insertEmoji(event.detail.unicode);
            });
        }

        document.addEventListener('click', (e) => {
            const picker = document.getElementById('emoji-picker-container');
            if (picker && picker.style.display === 'block' &&
                !picker.contains(e.target) &&
                e.target !== this.activePickerButton) {
                this.hideEmojiPicker();
            }
        });

        // Populate Preset List in Custom Builder Sidebar
        const presetListEl = document.getElementById('custom-preset-list');
        if (presetListEl) {
            presetListEl.innerHTML = PRESETS.map(p => `
                <button type="button" onclick="GameLogic.loadPreset('${p.id}')"
                    class="btn-chunky bg-surface-muted hover:bg-orange hover:text-on-orange text-ink p-2.5 rounded-xl border-2 border-line shadow-hard-xs text-left font-heading font-bold text-sm transition-colors flex items-center justify-between gap-2 shrink-0">
                    <span class="truncate">${escapeHtml(p.name)}</span>
                    <span class="text-[11px] font-mono opacity-75 shrink-0">${p.questions.length}</span>
                </button>
            `).join('');
        }

        // Populate 1-Click Quick Starter Deck Pills
        const pillsWrap = document.getElementById('quick-preset-pills');
        if (pillsWrap) {
            const quickPills = [
                { id: 'starter', label: 'Starter (6)', cls: 'bg-green text-on-green' },
                { id: 'world', label: 'World Tour', cls: 'bg-pink text-on-pink' },
                { id: 'idioms', label: 'Idioms', cls: 'bg-surface-muted text-ink' },
                { id: 'actions', label: 'Routines', cls: 'bg-surface-muted text-ink' },
                { id: 'animals', label: 'Animals', cls: 'bg-surface-muted text-ink' },
                { id: 'food', label: 'Food', cls: 'bg-surface-muted text-ink' },
                { id: 'movies', label: 'Movies', cls: 'bg-surface-muted text-ink' }
            ];
            pillsWrap.innerHTML = quickPills.map(p => `
                <button type="button" onclick="GameLogic.quickLoadPreset('${p.id}')"
                    class="btn-chunky px-3 py-1.5 rounded-xl ${p.cls} border-2 border-line text-xs font-heading font-bold shadow-hard-xs">
                    ${p.label}
                </button>
            `).join('');
        }

        this.syncQuickTextarea();
        this.applyMode(this.mode, false);
    },

    setMode(nextMode) {
        this.applyMode(nextMode, true);
    },

    applyMode(nextMode, persist = true) {
        this.mode = nextMode === 'custom' ? 'custom' : 'quick';
        if (persist) {
            try { localStorage.setItem(MODE_KEY, this.mode); } catch (_) {}
        }

        const isCustom = this.mode === 'custom';
        const btnQuick = document.getElementById('btn-mode-quick');
        const btnCustom = document.getElementById('btn-mode-custom');
        const welcomeView = document.getElementById('welcome-view');
        const stagePanel = document.getElementById('stage-panel');
        const editorModal = document.getElementById('editor-modal');
        const gameOver = document.getElementById('game-over-view');
        const exitBtn = document.getElementById('exitBtn');
        const scoreBtn = document.getElementById('btn-scoreboard');

        document.getElementById('game-view')?.classList.remove('hidden');
        if (gameOver) gameOver.classList.add('hidden');

        if (btnQuick) {
            btnQuick.className = `px-3 md:px-4 py-1.5 rounded-lg font-heading font-bold text-xs md:text-sm uppercase tracking-wide transition-all flex items-center gap-1.5 ${!isCustom ? 'bg-blue text-on-blue shadow-hard-xs' : 'text-ink-muted hover:text-ink'}`;
            btnQuick.setAttribute('aria-selected', String(!isCustom));
        }
        if (btnCustom) {
            btnCustom.className = `px-3 md:px-4 py-1.5 rounded-lg font-heading font-bold text-xs md:text-sm uppercase tracking-wide transition-all flex items-center gap-1.5 ${isCustom ? 'bg-blue text-on-blue shadow-hard-xs' : 'text-ink-muted hover:text-ink'}`;
            btnCustom.setAttribute('aria-selected', String(isCustom));
        }

        if (isCustom) {
            welcomeView?.classList.add('hidden');
            stagePanel?.classList.add('hidden');
            editorModal?.classList.remove('hidden');
            exitBtn?.classList.add('hidden');
            scoreBtn?.classList.add('hidden');

            const presetEl = document.getElementById('preset-selector');
            if (presetEl) presetEl.value = GameLogic.currentPresetId;
            this.renderEditorRows();
            if (GameLogic.setsLib) GameLogic.setsLib.renderBar();
        } else {
            this.hideEmojiPicker();
            editorModal?.classList.add('hidden');
            if (this.isPlaying) {
                welcomeView?.classList.add('hidden');
                stagePanel?.classList.remove('hidden');
                exitBtn?.classList.remove('hidden');
                scoreBtn?.classList.remove('hidden');
                GameLogic.renderCard();
            } else {
                stagePanel?.classList.add('hidden');
                welcomeView?.classList.remove('hidden');
                exitBtn?.classList.add('hidden');
                scoreBtn?.classList.add('hidden');
                this.syncQuickTextarea();
            }
        }
        this.updateDeckStatus();
    },

    syncQuickTextarea() {
        const input = document.getElementById('quickRiddlesInput');
        if (input && document.activeElement !== input) {
            input.value = (GameLogic.questions || [])
                .filter(q => (q.answer || '').trim() || (q.emojis || '').trim())
                .map(q => {
                    const cat = (q.category || '').trim();
                    return cat && cat !== 'GENERAL' && cat !== 'NEW'
                        ? `${cat} | ${q.answer} | ${q.emojis}`
                        : `${q.answer} | ${q.emojis}`;
                })
                .join('\n');
        }
        this.updateDeckStatus();
    },

    updateDeckStatus() {
        const statusEl = document.getElementById('startDeckStatusText');
        const count = (GameLogic.questions || []).filter(q => (q.answer || '').trim() || (q.emojis || '').trim()).length;
        if (statusEl) {
            statusEl.textContent = `${count} ${count === 1 ? 'Riddle' : 'Riddles'} Ready`;
        }
        const titleEl = document.getElementById('custom-deck-title');
        if (titleEl) {
            const setTitle = GameLogic.setsLib?.getActiveTitle?.();
            const preset = PRESETS.find(p => p.id === GameLogic.currentPresetId);
            titleEl.textContent = setTitle || (preset ? preset.name : 'Custom Deck');
        }
    },

    exitToStart() {
        GameLogic._clearTimerInterval();
        this.isPlaying = false;
        this.applyMode('quick');
    },

    syncPickerTheme() {
        const pickerEl = document.querySelector('emoji-picker');
        if (!pickerEl) return;
        const isDark = document.documentElement.classList.contains('dark');
        pickerEl.classList.toggle('dark', isDark);
        pickerEl.classList.toggle('light', !isDark);
    },

    toggleTheme() {
        const isDark = document.documentElement.classList.toggle('dark');
        localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
        this.syncPickerTheme();
        if (window.lucide) window.lucide.createIcons();
        AudioController.playPop();
    },

    toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    },

    showWelcome() {
        this.exitToStart();
    },

    showGame() {
        this.isPlaying = true;
        this.applyMode('quick');
    },

    openSetupFromEmpty() {
        this.showEditor();
    },

    showEditor() {
        this.applyMode('custom');
    },

    closeEditor() {
        this.applyMode('quick');
    },

    hideAll() {
        document.getElementById('game-over-view')?.classList.add('hidden');
        this.hideEmojiPicker();
    },

    toggleBonusInput(index) {
        const row = document.getElementById(`bonus-row-${index}`);
        if (!row) return;
        row.classList.toggle('hidden');
        if (!row.classList.contains('hidden')) {
            row.querySelector('input')?.focus();
        }
    },

    renderEditorRows() {
        const container = document.getElementById('editor-list');
        if (!container) return;
        container.innerHTML = '';
        const questions = GameLogic.questions;
        const countEl = document.getElementById('editor-count');
        if (countEl) {
            countEl.textContent = `${questions.length} ${questions.length === 1 ? 'question' : 'questions'}`;
        }

        const borderColors = ['border-l-pink', 'border-l-orange', 'border-l-green', 'border-l-blue'];

        questions.forEach((q, index) => {
            const div = document.createElement('div');
            const color = borderColors[index % borderColors.length];
            const hasBonus = Boolean((q.bonus || '').trim());

            div.className = `bg-card p-3 rounded-xl border-2 border-line-muted border-l-[6px] ${color} hover:border-line transition-colors`;

            div.innerHTML = `
                <div class="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                    <div class="hidden md:flex md:col-span-1 items-center justify-center">
                        <span class="w-7 h-7 rounded-lg bg-surface-muted border border-line-muted font-mono font-bold text-xs text-ink flex items-center justify-center">${index + 1}</span>
                    </div>

                    <div class="md:col-span-4 flex items-center gap-1.5">
                        <span class="md:hidden w-6 h-6 rounded-md bg-surface-muted border border-line-muted font-mono font-bold text-xs text-ink flex items-center justify-center shrink-0">${index + 1}</span>
                        <input type="text" id="emoji-input-${index}" value="${escapeHtml(q.emojis)}"
                            oninput="GameLogic.updateQuestion(${index}, 'emojis', this.value)"
                            aria-label="Emojis for question ${index + 1}"
                            class="emoji-font w-full px-3 py-1.5 rounded-lg bg-surface-muted border-2 border-line-muted focus:border-orange outline-none text-xl tracking-widest text-ink" placeholder="🏃💨">
                        <button type="button" aria-label="Open emoji picker" title="Choose emoji"
                            onclick="event.stopPropagation(); UI.showEmojiPicker(document.getElementById('emoji-input-${index}'), this);"
                            class="shrink-0 w-9 h-9 bg-surface-muted hover:bg-card text-ink rounded-lg border-2 border-line-muted hover:border-orange transition-all flex items-center justify-center">
                            ✨
                        </button>
                    </div>

                    <div class="md:col-span-4">
                        <input type="text" value="${escapeHtml(q.answer)}" onchange="GameLogic.updateQuestion(${index}, 'answer', this.value)"
                            aria-label="Answer for question ${index + 1}"
                            class="w-full px-3 py-1.5 rounded-lg bg-surface-muted border-2 border-line-muted focus:border-green outline-none font-bold text-sm text-ink transition-colors" placeholder="Answer word...">
                    </div>

                    <div class="md:col-span-2">
                        <input type="text" value="${escapeHtml(q.category)}" onchange="GameLogic.updateQuestion(${index}, 'category', this.value)"
                            aria-label="Category for question ${index + 1}"
                            class="w-full px-2.5 py-1.5 rounded-lg bg-surface-muted border-2 border-line-muted focus:border-blue outline-none text-xs font-bold uppercase text-ink transition-colors" placeholder="CATEGORY">
                    </div>

                    <div class="md:col-span-1 flex items-center justify-end gap-0.5">
                        <button type="button" onclick="UI.toggleBonusInput(${index})" title="Custom bonus prompt"
                            aria-label="Toggle bonus prompt"
                            class="p-1.5 rounded-lg transition ${hasBonus ? 'text-orange-ink bg-orange/15' : 'text-ink-muted hover:text-ink'}">
                            <i data-lucide="star" class="w-4 h-4"></i>
                        </button>
                        <button type="button" onclick="GameLogic.moveQuestion(${index}, -1)" ${index === 0 ? 'disabled' : ''}
                            aria-label="Move question up" title="Move up"
                            class="p-1.5 text-ink-muted hover:text-ink disabled:opacity-30 rounded-lg transition">
                            <i data-lucide="chevron-up" class="w-4 h-4"></i>
                        </button>
                        <button type="button" onclick="GameLogic.moveQuestion(${index}, 1)" ${index === questions.length - 1 ? 'disabled' : ''}
                            aria-label="Move question down" title="Move down"
                            class="p-1.5 text-ink-muted hover:text-ink disabled:opacity-30 rounded-lg transition">
                            <i data-lucide="chevron-down" class="w-4 h-4"></i>
                        </button>
                        <button type="button" onclick="GameLogic.removeQuestion(${index})"
                            aria-label="Delete question ${index + 1}" title="Delete"
                            class="p-1.5 text-ink-muted hover:text-pink-ink rounded-lg transition">
                            <i data-lucide="trash-2" class="w-4 h-4"></i>
                        </button>
                    </div>
                </div>

                <div id="bonus-row-${index}" class="${hasBonus ? '' : 'hidden'} mt-2 pt-2 border-t border-line-muted">
                    <input type="text" value="${escapeHtml(q.bonus || '')}" onchange="GameLogic.updateQuestion(${index}, 'bonus', this.value)"
                        class="w-full px-3 py-1.5 rounded-lg bg-surface-muted border border-line-muted focus:border-orange outline-none text-xs text-ink placeholder:text-ink-muted/70"
                        placeholder="Optional Bonus Prompt (default: Make a full sentence using the answer!)">
                </div>
            `;
            container.appendChild(div);
        });
        if (window.lucide) window.lucide.createIcons();
    },

    addEditorRow() {
        GameLogic.questions.push({ category: 'NEW', answer: '', emojis: '', bonus: '' });
        GameLogic.autoSave();
        this.renderEditorRows();
        setTimeout(() => {
            const list = document.getElementById('editor-list');
            list?.lastElementChild?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
    },

    showSaveConfirmation() {
        const status = document.getElementById('save-status');
        if (!status) return;
        status.classList.remove('opacity-0');
        setTimeout(() => status.classList.add('opacity-0'), 2000);
    },

    showEmojiPicker(input, button) {
        this.activeEmojiInput = input;
        this.activePickerButton = button;

        const picker = document.getElementById('emoji-picker-container');
        const rect = button.getBoundingClientRect();

        picker.style.display = 'block';
        const maxLeft = Math.max(10, window.innerWidth - 336);
        const maxTop = Math.max(10, window.innerHeight - 416);
        const left = Math.max(10, Math.min(rect.left - 280, maxLeft));
        const top = Math.max(10, Math.min(rect.bottom + 10, maxTop));
        picker.style.top = `${top}px`;
        picker.style.left = `${left}px`;
    },

    hideEmojiPicker() {
        const el = document.getElementById('emoji-picker-container');
        if (el) el.style.display = 'none';
        this.activeEmojiInput = null;
        this.activePickerButton = null;
    },

    insertEmoji(char) {
        if (!this.activeEmojiInput) return;

        const input = this.activeEmojiInput;
        const start = input.selectionStart;
        const end = input.selectionEnd;
        const text = input.value;
        const newText = text.substring(0, start) + char + text.substring(end);

        input.value = newText;

        const index = parseInt(input.id.split('-')[2], 10);
        GameLogic.updateQuestion(index, 'emojis', newText);

        input.selectionStart = input.selectionEnd = start + char.length;
        input.focus();
    }
};

/* ============================================================================
   BULK IMPORT MODAL
   ============================================================================ */
let emojiBulkModal = null;

const EMOJI_IMPORT_TEMPLATE = `// ============================================================
//  KLASSKIT GUESS THE EMOJI TEMPLATE
//  Classroom riddle game: students guess the word/phrase from emoji clues.
//  Lines starting with // or single # are ignored comments.
// ============================================================
//
// Format 1 (single line): Category | Answer | Emojis
// Format 2 (with bonus):  Category | Answer | Emojis | Bonus Prompt
// Format 3 (grouped):     [CATEGORY] on one line, then Answer | Emojis below
// Both formats can be mixed in the same paste.

NATIONS | Australia | 🦘🐨🌊☀️
CITIES | Paris | 🥐🥖🍷🗼 | Name 2 landmarks in Paris!
FOOD | Pizza | 🍕🧀🇮🇹

[ANIMALS]
Cat | 🐱🐟🥛
Dog | 🐶🦴🎾

[SPORTS]
Basketball | 🏀⛹️🏆
Soccer | ⚽🏃🥅`;

const EMOJI_IMPORT_SAMPLE = `NATIONS | Australia | 🦘🐨🌊☀️
CITIES | Paris | 🥐🥖🍷🗼
FOOD | Pizza | 🍕🧀🇮🇹

[ANIMALS]
Cat | 🐱🐟🥛
Dog | 🐶🦴🎾`;

function parseBulkImport(text) {
    const questions = [];
    const warnings = [];
    const rawLines = String(text || '').replace(/\r\n?/g, '\n').split('\n');

    let currentCategory = '';

    for (let i = 0; i < rawLines.length; i++) {
        const line = rawLines[i].trim();
        if (!line || line.startsWith('//') || line.startsWith('#')) continue;

        const categoryMatch = line.match(/^\[(.+)\]$/);
        if (categoryMatch) {
            currentCategory = categoryMatch[1].trim();
            continue;
        }

        const parts = line.split('|').map(p => p.trim());

        if (parts.length >= 3) {
            const category = parts[0];
            const answer = parts[1];
            const emojis = parts[2];
            const bonus = parts.length >= 4 ? parts.slice(3).join(' | ') : '';
            if (category && answer && emojis) {
                questions.push({ category: category.toUpperCase(), answer, emojis, bonus });
            } else {
                warnings.push(`Line ${i + 1}: Missing data — Category, Answer, and Emojis are required.`);
            }
        } else if (parts.length === 2) {
            const answer = parts[0];
            const emojis = parts[1];
            if (!currentCategory) {
                warnings.push(`Line ${i + 1}: "${line.slice(0, 32)}" needs a [CATEGORY] header above it, or use 3 columns.`);
                continue;
            }
            if (answer && emojis) {
                questions.push({ category: currentCategory.toUpperCase(), answer, emojis, bonus: '' });
            } else {
                warnings.push(`Line ${i + 1}: Missing answer or emojis.`);
            }
        } else {
            warnings.push(`Line ${i + 1}: Could not read "${line.slice(0, 32)}". Use "Category | Answer | Emojis" or "[Category]" then "Answer | Emojis".`);
        }
    }

    const badges = questions.map((q) => ({
        tag: q.category,
        label: q.answer,
        meta: q.emojis,
        tone: 'blue',
        title: `${q.category}: ${q.answer} (${q.emojis})`
    }));

    return { items: questions, questions, warnings, badges };
}

function ensureEmojiBulkModal() {
    if (emojiBulkModal || !window.KlassKitBulkImport) return emojiBulkModal;
    emojiBulkModal = window.KlassKitBulkImport.create({
        id: 'emoji-bulk-import-overlay',
        title: 'Paste Emoji Questions',
        subtitle: 'Emoji clue riddles — copy AI template or paste below',
        accentColor: 'orange',
        unitLabel: 'question',
        unitLabelPlural: 'questions',
        confirmText: 'Import Questions',
        guideItems: [
            { label: '3-Column Line', syntax: 'CATEGORY | Answer | Emojis', color: 'blue', desc: 'Pipe | separates category, answer, and emoji clue.' },
            { label: 'Grouped Category', syntax: '[ANIMALS]\nCat | 🐱🐟🥛', color: 'green', desc: 'Set [CATEGORY] once, then paste Answer | Emojis lines.' },
            { label: 'Optional Bonus', syntax: 'CAT | Answer | 🍕 | Bonus', color: 'orange', desc: 'Add a 4th column for a custom bonus challenge.' }
        ],
        tips: [
            '<strong>Mix Styles:</strong> Single-line and <code>[CATEGORY]</code> groups can be pasted together.',
            '<strong>Clear Clues:</strong> 2–4 emojis per riddle work best on classroom screens.'
        ],
        placeholder: 'NATIONS | Australia | 🦘🐨🌊☀️\n\n[ANIMALS]\nCat | 🐱🐟🥛\nDog | 🐶🦴🎾',
        template: EMOJI_IMPORT_TEMPLATE,
        sample: EMOJI_IMPORT_SAMPLE,
        options: [
            { id: 'replaceExisting', label: 'Replace existing questions in this set', defaultChecked: false }
        ],
        parse: parseBulkImport,
        onCopyTemplate: () => AudioController.playPop(),
        onImport: (result, opts) => {
            const items = result.items || [];
            if (!items.length) return false;
            const existing = opts && opts.replaceExisting
                ? []
                : GameLogic.questions.filter(q => q.answer.trim() !== '' || q.emojis.trim() !== '');
            GameLogic.questions = [...existing, ...items];

            GameLogic.autoSave();
            UI.renderEditorRows();
            AudioController.playPop();
            setTimeout(() => AudioController.playPop(), 120);

            setTimeout(() => {
                const list = document.getElementById('editor-list');
                list?.lastElementChild?.scrollIntoView({ behavior: 'smooth' });
            }, 100);
            return true;
        }
    });
    return emojiBulkModal;
}

function openImportModal() {
    const modal = ensureEmojiBulkModal();
    if (modal) modal.open();
}

function closeImportModal() {
    if (emojiBulkModal) emojiBulkModal.close();
}

/* ============================================================================
   STORAGE MANAGER (Backward-compatible legacy keys)
   ============================================================================ */
const Storage = {
    KEY_SETS: 'emojiGame_Sets_v2',
    KEY_ACTIVE_ID: 'emojiGame_ActiveSetId',
    KEY_DATA_OLD: 'emojiGame_Questions',
    KEY_TIMER_OLD: 'emojiGame_Timer',
    KEY_PRESET_OLD: 'emojiGame_PresetId',

    saveSets(sets) {
        localStorage.setItem(this.KEY_SETS, JSON.stringify(sets));
    },
    loadSets() {
        const data = localStorage.getItem(this.KEY_SETS);
        if (!data) return null;
        try {
            const sets = JSON.parse(data);
            sets.forEach(s => {
                if (!s.lastUsed) s.lastUsed = s.createdAt || Date.now();
                if (!s.usageCount) s.usageCount = 0;
                if (!s.presetId) s.presetId = 'empty';
            });
            return sets;
        } catch (e) { return null; }
    },
    saveActiveId(id) {
        localStorage.setItem(this.KEY_ACTIVE_ID, id || '');
    },
    loadActiveId() {
        const id = localStorage.getItem(this.KEY_ACTIVE_ID);
        return id ? id : null;
    },
    migrateOldData() {
        const oldQuestions = localStorage.getItem(this.KEY_DATA_OLD);
        if (!oldQuestions) return null;
        const oldTimer = localStorage.getItem(this.KEY_TIMER_OLD);
        const oldPreset = localStorage.getItem(this.KEY_PRESET_OLD);
        return {
            questions: JSON.parse(oldQuestions),
            timer: oldTimer ? parseInt(oldTimer, 10) : 10,
            presetId: oldPreset || 'world'
        };
    },
    clearOldData() {
        localStorage.removeItem(this.KEY_DATA_OLD);
        localStorage.removeItem(this.KEY_TIMER_OLD);
        localStorage.removeItem(this.KEY_PRESET_OLD);
    }
};

/* ============================================================================
   MAIN GAME LOGIC
   ============================================================================ */
const GameLogic = {
    setsLib: null,
    isHydrating: false,
    questions: [],
    currentIndex: 0,
    timerDuration: 10,
    timerRemainingMs: 10000,
    timerRunning: false,
    timerInterval: null,
    hintLevel: 0,
    currentPresetId: 'starter',
    shuffleOnStart: false,
    dirty: false,

    _makeId() {
        return Date.now() + '-' + Math.random().toString(36).slice(2, 9);
    },

    _clearTimerInterval() {
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
        }
        this.timerRunning = false;
    },

    _clampTimer(val) {
        const parsed = parseInt(val, 10);
        return Number.isFinite(parsed) ? Math.min(60, Math.max(5, parsed)) : 10;
    },

    _shuffleArray(arr) {
        const copy = [...arr];
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    },

    getWorkspaceSnapshot() {
        return {
            questions: JSON.parse(JSON.stringify(this.questions || [])),
            timer: this.timerDuration || 10,
            presetId: this.currentPresetId || 'world',
            updatedAt: Date.now()
        };
    },

    _syncPresetSelects() {
        const p1 = document.getElementById('preset-selector');
        const p2 = document.getElementById('quick-preset-select');
        if (p1) p1.value = this.currentPresetId;
        if (p2) p2.value = this.currentPresetId;
    },

    async applyWorkspace(ws) {
        this.isHydrating = true;
        try {
            const src = ws && typeof ws === 'object' ? ws : {};
            this._clearTimerInterval();
            this.questions = Array.isArray(src.questions) && src.questions.length > 0
                ? JSON.parse(JSON.stringify(src.questions))
                : JSON.parse(JSON.stringify((PRESETS.find(p => p.id === 'starter') || PRESETS[0]).questions));
            this.timerDuration = this._clampTimer(src.timer ?? src.timerDuration ?? 10);
            this.timerRemainingMs = this.timerDuration * 1000;
            this.currentPresetId = src.presetId || 'empty';
            this.currentIndex = 0;
            this.dirty = false;
            const timerEl = document.getElementById('timer-setting');
            if (timerEl) timerEl.value = this.timerDuration;
            this._syncPresetSelects();
            UI.syncQuickTextarea();

            const editorModal = document.getElementById('editor-modal');
            if (editorModal && !editorModal.classList.contains('hidden')) {
                UI.renderEditorRows();
            } else if (!document.getElementById('game-view')?.classList.contains('hidden')) {
                this.renderCard();
            }
        } finally {
            this.isHydrating = false;
        }
    },

    async init() {
        await requireAuth();

        const def = PRESETS.find(p => p.id === 'starter') || PRESETS[0];
        this.questions = JSON.parse(JSON.stringify(def.questions));
        this.timerRemainingMs = this.timerDuration * 1000;
        const timerInput = document.getElementById('timer-setting');
        if (timerInput) timerInput.value = this.timerDuration;

        document.getElementById('sound-toggle')?.addEventListener('click', () => AudioController.toggle());
        document.addEventListener('keydown', (e) => this.handleKey(e));

        UI.init();

        if (window.KlassKitSets && typeof window.KlassKitSets.create === 'function') {
            this.setsLib = window.KlassKitSets.create({
                id: 'emoji-game',
                appId: 'emoji-game',
                title: 'Saved Emoji Sets',
                accentColor: 'orange',
                unitLabel: 'emoji set',
                unitLabelPlural: 'emoji sets',
                untitledLabel: 'Untitled Emoji Set',
                unsavedSessionLabel: 'Unsaved Set',
                mountBar: '#sets-library-slot',
                inlineLibrary: true,
                enableCtrlS: true,
                storageKey: 'kk_emoji_game_ws',
                libraryKey: 'kk_emoji_game_sets',
                metaKey: 'kk_emoji_game_meta',
                cloudToolKey: 'emoji_game',
                useToolSetsTable: true,
                getWorkspace: () => this.getWorkspaceSnapshot(),
                serializeSet: (ws, title) => ({
                    name: title,
                    questions: Array.isArray(ws.questions) ? ws.questions : [],
                    timer: ws.timer || 10,
                    presetId: ws.presetId || 'empty'
                }),
                deserializeSet: (rec) => ({
                    questions: Array.isArray(rec.questions) ? rec.questions : [],
                    timer: rec.timer ?? rec.timerDuration ?? 10,
                    presetId: rec.presetId || 'empty'
                }),
                getSetMeta: (s) => `${(s.questions || []).length} items · ${s.timer ?? s.timerDuration ?? 10}s`,
                isWorkspacePristine: (ws) => !Array.isArray(ws?.questions) || ws.questions.length === 0 || ((ws.presetId === 'starter' || ws.presetId === 'world') && ws.questions.every(q => q.answer === '' && q.emojis === '')),
                applyWorkspace: (ws) => this.applyWorkspace(ws),
                createBlankWorkspace: async () => {
                    this.isHydrating = true;
                    try {
                        this._clearTimerInterval();
                        this.questions = [{ category: 'NEW', answer: '', emojis: '', bonus: '' }];
                        this.timerDuration = 10;
                        this.timerRemainingMs = 10000;
                        this.currentPresetId = 'empty';
                        this.currentIndex = 0;
                        this.dirty = false;
                        document.getElementById('timer-setting').value = 10;
                        this._syncPresetSelects();
                        UI.renderEditorRows();
                    } finally {
                        this.isHydrating = false;
                    }
                },
                legacyImport: async () => {
                    let importedSets = Storage.loadSets() || [];
                    let activeId = Storage.loadActiveId();
                    let workspace = null;

                    if (!importedSets.length) {
                        const migrated = Storage.migrateOldData();
                        if (migrated && Array.isArray(migrated.questions) && migrated.questions.length) {
                            importedSets = [{
                                id: 'legacy_eg_' + this._makeId(),
                                title: 'My Questions',
                                name: 'My Questions',
                                questions: migrated.questions,
                                timer: migrated.timer || 10,
                                presetId: migrated.presetId || 'world',
                                createdAt: Date.now(),
                                updated: Date.now(),
                                updatedAt: Date.now()
                            }];
                            workspace = {
                                questions: migrated.questions,
                                timer: migrated.timer || 10,
                                presetId: migrated.presetId || 'world',
                                updatedAt: Date.now()
                            };
                            activeId = importedSets[0].id;
                        }
                    } else if (activeId) {
                        const active = importedSets.find(s => String(s.id) === String(activeId));
                        if (active) {
                            workspace = {
                                questions: active.questions || [],
                                timer: active.timer || 10,
                                presetId: active.presetId || 'empty',
                                updatedAt: active.lastUsed || Date.now()
                            };
                        }
                    }
                    return { sets: importedSets, workspace, activeId };
                },
                parseCloudPayload: (raw) => {
                    if (!raw || typeof raw !== 'object') return {};
                    if (raw.workspace || Array.isArray(raw.sets) || raw.meta || raw.deletedIds) {
                        return {
                            workspace: raw.workspace || (raw.questions ? { questions: raw.questions, timer: raw.timer || 10, presetId: raw.presetId || 'world' } : null),
                            sets: Array.isArray(raw.sets) ? raw.sets : [],
                            meta: raw.meta,
                            deletedIds: raw.deletedIds
                        };
                    }
                    if (Array.isArray(raw.questions)) {
                        return {
                            workspace: {
                                questions: raw.questions,
                                timer: raw.timer || 10,
                                presetId: raw.presetId || 'world',
                                updatedAt: 0
                            },
                            sets: [{
                                id: 'cloud_eg_legacy',
                                title: 'My Questions',
                                name: 'My Questions',
                                questions: raw.questions,
                                timer: raw.timer || 10,
                                presetId: raw.presetId || 'world',
                                createdAt: Date.now(),
                                updated: Date.now(),
                                updatedAt: Date.now()
                            }]
                        };
                    }
                    return {};
                },
                buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
                    if (useToolSetsTable) {
                        return {
                            workspace,
                            meta,
                            deletedIds,
                            activeId: meta?.id || null,
                            timer: workspace?.timer || 10,
                            presetId: workspace?.presetId || 'world'
                        };
                    }
                    return {
                        workspace,
                        sets,
                        meta,
                        deletedIds,
                        activeId: meta?.id || null,
                        questions: workspace?.questions || [],
                        timer: workspace?.timer || 10,
                        presetId: workspace?.presetId || 'world'
                    };
                }
            });

            this.isHydrating = true;
            try {
                const boot = this.setsLib.initLocal();
                if (boot && boot.workspace) {
                    await this.applyWorkspace(boot.workspace);
                }
                this.setsLib.renderBar();
                await this.setsLib.runLegacyImport();
                await this.setsLib.syncFromCloud();
            } finally {
                this.isHydrating = false;
            }
        }

        // Boot onto Quick landing screen (or Custom builder if saved)
        UI.syncQuickTextarea();
        UI.applyMode(UI.mode, false);

        document.body.addEventListener('click', () => {
            AudioController.init();
        }, { once: true });
    },

    shuffleQuestions() {
        if (this.questions.length < 2) return;
        this.questions = this._shuffleArray(this.questions);
        this.autoSave();
        UI.renderEditorRows();
        AudioController.playPop();
    },

    shuffleDeck() {
        if (this.questions.length < 2) return;
        this._clearTimerInterval();
        this.questions = this._shuffleArray(this.questions);
        this.currentIndex = 0;
        this.autoSave();
        this.renderCard();
        AudioController.playPop();
        window.KlassKitModalToast?.toast('Deck shuffled!', 'info', { duration: 1400 });
    },

    autoSave() {
        const timerInput = document.getElementById('timer-setting');
        if (timerInput) this.timerDuration = this._clampTimer(timerInput.value);
        this.dirty = true;
        if (!this.isHydrating && this.setsLib) this.setsLib.markDirty();
    },

    saveCurrentToLibrary() {
        if (this.setsLib) this.setsLib.manualSave();
    },

    onTimerChange() {
        const input = document.getElementById('timer-setting');
        const clamped = this._clampTimer(input.value);
        input.value = clamped;
        this.timerDuration = clamped;
        this.timerRemainingMs = clamped * 1000;
        this.autoSave();
    },

    toggleShuffleOnStart() {
        this.shuffleOnStart = !this.shuffleOnStart;
        const btn = document.getElementById('shuffleOnStartBtn');
        if (btn) {
            btn.className = `btn-chunky py-2 px-3 rounded-xl border-2 text-xs font-heading font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-hard-xs ${this.shuffleOnStart ? 'bg-green text-on-green border-line' : 'bg-surface-muted border-line-muted text-ink-muted'}`;
        }
        AudioController.playPop();
    },

    handleQuickTextInput() {
        const input = document.getElementById('quickRiddlesInput');
        if (!input) return;
        const lines = input.value.replace(/\r\n?/g, '\n').split('\n');
        const parsed = [];
        for (const raw of lines) {
            const line = raw.trim();
            if (!line || line.startsWith('//') || line.startsWith('#')) continue;
            const parts = line.split('|').map(p => p.trim()).filter(Boolean);
            if (parts.length >= 3) {
                parsed.push({ category: parts[0].toUpperCase(), answer: parts[1], emojis: parts[2], bonus: parts.slice(3).join(' | ') });
            } else if (parts.length === 2) {
                parsed.push({ category: 'GENERAL', answer: parts[0], emojis: parts[1], bonus: '' });
            }
        }
        if (parsed.length > 0) {
            this.questions = parsed;
            this.currentIndex = 0;
            this.autoSave();
        }
        UI.updateDeckStatus();
    },

    async startGame() {
        const valid = this.questions.filter(q => (q.emojis || '').trim() || (q.answer || '').trim());
        if (valid.length === 0) {
            await showAlertModal('Please add at least one riddle first!', {
                title: 'No Questions',
                icon: 'alert-circle',
                iconColor: 'orange'
            });
            return false;
        }
        if (this.shuffleOnStart && this.questions.length > 1) {
            this.questions = this._shuffleArray(this.questions);
        }
        this.currentIndex = 0;
        UI.showGame();
        this.renderCard();
        AudioController.playPop();
        return true;
    },

    replayDeck(shuffle = false) {
        if (shuffle && this.questions.length > 1) {
            this.questions = this._shuffleArray(this.questions);
        }
        this.currentIndex = 0;
        UI.showGame();
        this.renderCard();
        AudioController.playPop();
    },

    renderCard() {
        const q = this.questions[this.currentIndex];
        const emptyEl = document.getElementById('empty-stage');
        const container = document.getElementById('emoji-container');
        const answerOverlay = document.getElementById('answer-container');

        if (!q || (!q.emojis?.trim() && !q.answer?.trim())) {
            container?.classList.add('hidden');
            answerOverlay?.classList.add('hidden');
            emptyEl?.classList.remove('hidden');
            return;
        }

        emptyEl?.classList.add('hidden');
        container?.classList.remove('hidden');

        this.hintLevel = 0;
        const hintEl = document.getElementById('hint-display');
        if (hintEl) {
            hintEl.classList.add('hidden');
            hintEl.textContent = '';
        }

        const els = {
            category: document.getElementById('category-display'),
            emoji: document.getElementById('emoji-display'),
            answer: document.getElementById('answer-text'),
            progress: document.getElementById('progress-display'),
            btnReveal: document.getElementById('btn-reveal'),
            btnNext: document.getElementById('btn-next'),
            bonus: document.getElementById('bonus-box'),
            bonusText: document.getElementById('bonus-text'),
            bonusBtn: document.getElementById('btn-show-bonus'),
            btnPrev: document.getElementById('btn-prev')
        };

        els.category.innerHTML = `<span class="w-2 h-2 rounded-full bg-orange animate-pulse"></span> ${escapeHtml(q.category || 'GENERAL')}`;
        els.emoji.innerText = q.emojis || '❓';
        els.answer.innerText = q.answer || '—';
        els.progress.innerText = `${this.currentIndex + 1} / ${this.questions.length}`;
        if (els.bonusText) {
            els.bonusText.innerText = q.bonus?.trim() || '"Make a full sentence using the answer!"';
        }

        answerOverlay.classList.add('hidden');
        container.style.transform = '';
        container.classList.remove('opacity-20', 'blur-sm', 'scale-90');

        els.btnReveal.classList.remove('hidden');
        els.btnNext.classList.add('hidden');
        els.bonus.classList.add('hidden');
        els.bonusBtn.classList.remove('hidden');
        els.btnPrev.disabled = this.currentIndex === 0;

        this.resetTimer();

        els.emoji.classList.remove('animate-slide-up');
        void els.emoji.offsetWidth;
        els.emoji.classList.add('animate-slide-up');
    },

    _buildHintString(answer, level) {
        const words = String(answer || '').trim().split(/\s+/);
        return words.map(word => {
            const chars = [...word];
            return chars.map((ch, idx) => {
                if (!/[a-zA-Z0-9]/.test(ch)) return ch;
                if (level === 1) return '_';
                if (level === 2) return idx === 0 ? ch : '_';
                return (idx === 0 || idx === chars.length - 1) ? ch : '_';
            }).join(' ');
        }).join('   ');
    },

    revealHint() {
        const q = this.questions[this.currentIndex];
        if (!q || !q.answer) return;
        const isRevealed = !document.getElementById('answer-container').classList.contains('hidden');
        if (isRevealed) return;

        this.hintLevel = this.hintLevel >= 3 ? 1 : this.hintLevel + 1;
        const hintEl = document.getElementById('hint-display');
        if (!hintEl) return;

        hintEl.textContent = this._buildHintString(q.answer, this.hintLevel);
        hintEl.classList.remove('hidden');
        AudioController.playHint();
    },

    revealAnswer() {
        this._clearTimerInterval();
        AudioController.playReveal();
        const container = document.getElementById('emoji-container');
        container.classList.add('opacity-20', 'blur-sm', 'scale-90');
        container.style.transform = 'translateY(-24px)';

        document.getElementById('answer-container').classList.remove('hidden');
        document.getElementById('btn-reveal').classList.add('hidden');
        document.getElementById('btn-next').classList.remove('hidden');
    },

    showBonus() {
        AudioController.playPop();
        document.getElementById('btn-show-bonus').classList.add('hidden');
        document.getElementById('bonus-box').classList.remove('hidden');
    },

    nextQuestion() {
        if (this.currentIndex < this.questions.length - 1) {
            this._clearTimerInterval();
            this.currentIndex++;
            this.renderCard();
            AudioController.playPop();
        } else {
            this.endGame();
        }
    },

    prevQuestion() {
        if (this.currentIndex > 0) {
            this._clearTimerInterval();
            this.currentIndex--;
            this.renderCard();
            AudioController.playPop();
        }
    },

    endGame() {
        this._clearTimerInterval();
        AudioController.playWin();
        document.getElementById('game-view').classList.add('hidden');
        document.getElementById('game-over-view').classList.remove('hidden');

        const summaryEl = document.getElementById('game-over-summary');
        if (summaryEl) {
            const scores = Scoreboard.getSummaryText();
            summaryEl.textContent = scores
                ? `${this.questions.length} Rounds · ${scores}`
                : `${this.questions.length} Rounds Completed`;
        }

        if (typeof confetti === 'function') {
            confetti({
                particleCount: 180,
                spread: 115,
                origin: { y: 0.6 },
                colors: getThemeColors()
            });
        }
    },

    _renderTimerUI() {
        const bar = document.getElementById('timer-bar');
        const secEl = document.getElementById('timer-seconds');
        const resetBtn = document.getElementById('btn-timer-reset');
        const totalMs = this.timerDuration * 1000;
        const pct = totalMs > 0 ? Math.max(0, Math.min(100, (this.timerRemainingMs / totalMs) * 100)) : 0;
        const secs = Math.ceil(this.timerRemainingMs / 1000);

        if (secEl) secEl.textContent = `${secs}s`;
        if (bar) {
            bar.style.transition = 'width 100ms linear';
            bar.style.width = `${pct}%`;
            bar.classList.toggle('timer-warn', pct <= 50 && pct > 20);
            bar.classList.toggle('timer-danger', pct <= 20);
        }
        if (resetBtn) {
            resetBtn.classList.toggle('hidden', this.timerRemainingMs >= totalMs && !this.timerRunning);
        }
    },

    resetTimer() {
        this._clearTimerInterval();
        this.timerRemainingMs = this.timerDuration * 1000;
        const bar = document.getElementById('timer-bar');
        if (bar) {
            bar.style.transition = 'none';
            bar.style.width = '100%';
            bar.classList.remove('timer-warn', 'timer-danger');
        }
        this._renderTimerUI();
    },

    toggleTimer() {
        if (this.timerRunning) {
            this._clearTimerInterval();
            AudioController.playPop();
            return;
        }
        this.startTimer();
    },

    startTimer() {
        if (this.timerRunning) return;
        if (this.timerRemainingMs <= 0) {
            this.timerRemainingMs = this.timerDuration * 1000;
        }
        this.timerRunning = true;
        AudioController.playPop();

        let lastTick = Date.now();
        this._renderTimerUI();

        this.timerInterval = setInterval(() => {
            const now = Date.now();
            const delta = now - lastTick;
            lastTick = now;
            this.timerRemainingMs = Math.max(0, this.timerRemainingMs - delta);
            this._renderTimerUI();

            if (this.timerRemainingMs <= 0) {
                this._clearTimerInterval();
                AudioController.playTimeUp();
            }
        }, 100);
    },

    // --- Preset & Question Editing ---
    async quickLoadPreset(id) {
        const preset = PRESETS.find(p => p.id === id);
        if (!preset) return;

        this._clearTimerInterval();
        this.currentPresetId = id;
        this.questions = JSON.parse(JSON.stringify(preset.questions));
        this.currentIndex = 0;
        if (this.setsLib) {
            this.setsLib.detachActiveSet();
            this.setsLib.setActive(null, preset.name, true);
        }
        this._syncPresetSelects();
        this.autoSave();
        this.dirty = false;
        UI.syncQuickTextarea();
        if (UI.isPlaying) this.renderCard();
        AudioController.playPop();
    },

    async loadPreset(id) {
        const preset = PRESETS.find(p => p.id === id);
        if (!preset) return;

        const msg = this.dirty
            ? `Discard unsaved changes and load "${preset.name}"? This will overwrite your current list.`
            : `Load "${preset.name}"? This will overwrite your current list.`;

        const yes = await confirmAction(msg, 'Load Preset?');
        if (!yes) {
            this._syncPresetSelects();
            return;
        }

        this._clearTimerInterval();
        this.currentPresetId = id;
        this.questions = JSON.parse(JSON.stringify(preset.questions));
        this.currentIndex = 0;
        if (this.setsLib) {
            this.setsLib.detachActiveSet();
            this.setsLib.setActive(null, preset.name, true);
        }
        this._syncPresetSelects();
        this.autoSave();
        UI.renderEditorRows();
        UI.updateDeckStatus();
    },

    updateQuestion(index, field, value) {
        if (!this.questions[index]) return;
        this.questions[index][field] = value;
        this.autoSave();
    },

    moveQuestion(index, dir) {
        const target = index + dir;
        if (target < 0 || target >= this.questions.length) return;
        const [item] = this.questions.splice(index, 1);
        this.questions.splice(target, 0, item);
        this.autoSave();
        UI.renderEditorRows();
        AudioController.playPop();
    },

    async removeQuestion(index) {
        if (this.questions.length <= 1) return;
        const yes = await confirmAction('Delete this question permanently?', 'Delete Question?');
        if (yes) {
            this.questions.splice(index, 1);
            if (this.currentIndex >= this.questions.length) {
                this.currentIndex = Math.max(0, this.questions.length - 1);
            }
            this.autoSave();
            UI.renderEditorRows();
        }
    },

    async saveData(launch = false) {
        const timerInput = document.getElementById('timer-setting');
        const clamped = this._clampTimer(timerInput.value);
        timerInput.value = clamped;
        this.timerDuration = clamped;
        this.timerRemainingMs = clamped * 1000;
        this.autoSave();
        this.dirty = false;
        if (launch) {
            await this.startGame();
        } else {
            UI.showSaveConfirmation();
        }
    },

    saveAndLaunch() {
        this.saveData(true);
    },

    handleKey(e) {
        if (document.querySelector('.kk-import-overlay.open, .kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open, #kk-confirm-modal:not(.hidden)')) return;

        if (e.code === 'Escape') {
            if (!document.getElementById('editor-modal').classList.contains('hidden')) {
                const picker = document.getElementById('emoji-picker-container');
                if (picker && picker.style.display === 'block') {
                    UI.hideEmojiPicker();
                } else {
                    UI.closeEditor();
                }
                return;
            }
        }

        if (!document.getElementById('editor-modal').classList.contains('hidden')) return;
        if (document.getElementById('stage-panel').classList.contains('hidden')) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;

        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

        const triggerBtn = (id) => {
            const btn = document.getElementById(id);
            if (btn) {
                btn.classList.add('active-press');
                setTimeout(() => btn.classList.remove('active-press'), 150);
                btn.click();
            }
        };

        switch (e.code) {
            case 'ArrowRight': triggerBtn('btn-skip'); break;
            case 'ArrowLeft': triggerBtn('btn-prev'); break;
            case 'KeyH':
                e.preventDefault();
                triggerBtn('btn-hint');
                break;
            case 'KeyT':
                e.preventDefault();
                triggerBtn('btn-timer');
                break;
            case 'KeyF':
                e.preventDefault();
                UI.toggleFullscreen();
                break;
            case 'Space':
            case 'Enter': {
                if (tag === 'BUTTON') return;
                e.preventDefault();
                const isRevealed = !document.getElementById('answer-container').classList.contains('hidden');
                if (!isRevealed) triggerBtn('btn-reveal');
                else triggerBtn('btn-next');
                break;
            }
        }
    }
};

window.onload = () => {
    const IS_SV_PLAYER = new URLSearchParams(location.search).has('player') || new URLSearchParams(location.search).has('sv');
    if (IS_SV_PLAYER) {
        document.documentElement.classList.add('sv-player-mode');
        const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('guessemoji-sync') : null;
        if (!bc) return;
        let retryId = null;
        const setWaiting = (show) => {
            let waitEl = document.getElementById('sv-waiting-screen');
            if (show) {
                if (!waitEl) {
                    waitEl = document.createElement('div');
                    waitEl.id = 'sv-waiting-screen';
                    waitEl.className = 'fixed inset-0 z-30 flex flex-col items-center justify-center bg-canvas text-center p-6';
                    waitEl.innerHTML =
                        '<div class="neo-card bg-card px-8 py-7 max-w-md w-full border-4 border-line shadow-hard">' +
                        '<div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-green text-on-green border-2 border-line font-heading text-xs font-bold uppercase tracking-widest mb-4">Ready</div>' +
                        '<h2 class="font-heading text-3xl text-ink mb-2">Guess the Emoji</h2>' +
                        '<p class="text-ink-muted font-bold text-sm">Waiting for teacher to start the game...</p>' +
                        '</div>';
                    document.body.appendChild(waitEl);
                }
                waitEl.classList.remove('hidden');
            } else if (waitEl) {
                waitEl.classList.add('hidden');
            }
        };
        setWaiting(true);
        bc.onmessage = (evt) => {
            const d = evt && evt.data;
            if (!d || d.type !== 'stage-snapshot') return;
            if (retryId) { clearInterval(retryId); retryId = null; }
            document.getElementById('welcome-view')?.classList.add('hidden');
            document.getElementById('editor-modal')?.classList.add('hidden');
            const stage = document.getElementById('stage-panel');
            if (d.hidden) {
                if (stage) stage.classList.add('hidden');
                setWaiting(true);
            } else {
                setWaiting(false);
                if (stage && typeof d.html === 'string') {
                    stage.classList.remove('hidden');
                    stage.innerHTML = d.html;
                    if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons();
                }
            }
            const gameOver = document.getElementById('game-over-view');
            if (gameOver && typeof d.gameOver === 'boolean') {
                gameOver.classList.toggle('hidden', !d.gameOver);
                const summary = document.getElementById('game-over-summary');
                if (summary && d.gameOverSummary) summary.textContent = d.gameOverSummary;
            }
        };
        const ping = () => { try { bc.postMessage({ type: 'player-ready' }); } catch (_) {} };
        ping();
        retryId = setInterval(ping, 700);
        return;
    }

    GameLogic.init();
    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('guessemoji-sync') : null;
    if (!bc) return;
    let raf = null;
    const pushSnapshot = () => {
        const stage = document.getElementById('stage-panel');
        const gameOver = document.getElementById('game-over-view');
        if (!stage) return;
        try {
            bc.postMessage({
                type: 'stage-snapshot',
                html: stage.innerHTML,
                hidden: stage.classList.contains('hidden'),
                gameOver: gameOver ? !gameOver.classList.contains('hidden') : false,
                gameOverSummary: document.getElementById('game-over-summary')?.textContent || ''
            });
        } catch (_) {}
    };
    const schedulePush = () => {
        if (raf) return;
        raf = requestAnimationFrame(() => { raf = null; pushSnapshot(); });
    };
    bc.onmessage = (evt) => { if (evt.data?.type === 'player-ready') pushSnapshot(); };
    const stage = document.getElementById('stage-panel');
    if (stage && typeof MutationObserver !== 'undefined') {
        new MutationObserver(schedulePush).observe(stage, { childList: true, subtree: true, attributes: true, characterData: true });
    }
    const gameOver = document.getElementById('game-over-view');
    if (gameOver && typeof MutationObserver !== 'undefined') {
        new MutationObserver(schedulePush).observe(gameOver, { attributes: true, attributeFilter: ['class'] });
    }
    document.querySelector('[data-kk-sv-broadcast]')?.addEventListener('click', () => setTimeout(pushSnapshot, 250));
};
