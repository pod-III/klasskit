/* ============================================
   FILL IN THE BLANK - Cloze Grammar Engine
   KlassKit Modernized Modular Script
   ============================================ */

(function () {
    'use strict';

    var QUESTIONS_KEY = 'englishGameQuestions';
    var SCORE_KEY = 'englishGameScore';
    var THEME_KEY = 'theme_fill-it';
    var PREFS_KEY = 'kk_fill_it_prefs_v2';
    var setsLib = null;
    var bulkImportModal = null;
    var isHydrating = false;

    var ICON_FALLBACKS = {
        'edit-3': 'pen-line',
        'check-circle': 'circle-check',
        'alert-circle': 'triangle-alert',
        'alert-triangle': 'triangle-alert',
        'x-octagon': 'circle-x'
    };

    function tokenizeText(text) {
        var tokens = [];
        var regex = /[\w'-]+|\s+|[^\w\s'-]+/g;
        var match;
        while ((match = regex.exec(String(text || ''))) !== null) {
            var str = match[0];
            var type = 'punctuation';
            if (/^\s+$/.test(str)) type = 'space';
            else if (/^[\w'-]+$/.test(str)) type = 'word';
            tokens.push({ text: str, type: type, isBlank: false, clue: '' });
        }
        return tokens;
    }

    function normalizeToken(t) {
        var out = {
            text: String(t && t.text ? t.text : ''),
            type: (t && t.type) || 'word',
            isBlank: Boolean(t && t.isBlank),
            clue: String(t && t.clue ? t.clue : '')
        };
        if (t && Array.isArray(t.accepted) && t.accepted.length > 0) {
            out.accepted = t.accepted
                .map(function (a) { return String(a || '').trim(); })
                .filter(Boolean);
        }
        return out;
    }

    function migrateOldQuestion(q) {
        if (!q || typeof q !== 'object') return null;
        if (q.rawText !== undefined && Array.isArray(q.tokens)) {
            var item = {
                rawText: String(q.rawText),
                tokens: q.tokens.map(normalizeToken)
            };
            if (typeof q.title === 'string' && q.title.trim()) {
                item.title = q.title.trim();
            }
            return item;
        }
        if (typeof q.sentence === 'string' && typeof q.answer === 'string') {
            var rawText = q.sentence.replace('_', q.answer);
            var tokens = tokenizeText(rawText);
            var answerLower = q.answer.toLowerCase();
            var blankToken = tokens.find(function (t) {
                return t.type === 'word' && t.text.toLowerCase() === answerLower;
            });
            if (blankToken) {
                blankToken.isBlank = true;
                blankToken.clue = String(q.clue || '');
            }
            return { rawText: rawText, tokens: tokens };
        }
        return null;
    }

    function makePassageFromBracketText(bracketText, title) {
        var regex = /\[([^\]]+)\]/g;
        var tokens = [];
        var rawParts = [];
        var lastIdx = 0;
        var match;
        var input = String(bracketText || '');

        while ((match = regex.exec(input)) !== null) {
            var plain = input.slice(lastIdx, match.index);
            if (plain) {
                rawParts.push(plain);
                tokenizeText(plain).forEach(function (t) { tokens.push(t); });
            }

            var inner = match[1].trim();
            var pipeIdx = inner.indexOf('|');
            var ansRaw = pipeIdx === -1 ? inner : inner.slice(0, pipeIdx);
            var clue = pipeIdx === -1 ? '' : inner.slice(pipeIdx + 1).trim();
            var variants = ansRaw.split('/').map(function (v) { return v.trim(); }).filter(Boolean);
            var primary = variants[0] || '';

            if (primary) {
                rawParts.push(primary);
                var tok = {
                    text: primary,
                    type: 'word',
                    isBlank: true,
                    clue: clue
                };
                if (variants.length > 1) {
                    tok.accepted = variants.slice(1);
                }
                tokens.push(tok);
            }
            lastIdx = match.index + match[0].length;
        }

        var tail = input.slice(lastIdx);
        if (tail) {
            rawParts.push(tail);
            tokenizeText(tail).forEach(function (t) { tokens.push(t); });
        }

        var q = {
            rawText: rawParts.join(''),
            tokens: tokens
        };
        if (title && String(title).trim()) {
            q.title = String(title).trim();
        }
        return q;
    }

    function buildDefaultQuestions() {
        var list = [
            {
                rawText: 'Plants need sunlight to grow. They also require water and nutrients from the soil. This process is called photosynthesis.',
                tokens: tokenizeText('Plants need sunlight to grow. They also require water and nutrients from the soil. This process is called photosynthesis.')
            },
            {
                rawText: 'The Great Wall of China is a famous landmark. It was built thousands of years ago to protect the empire. Today, it is visited by millions of tourists.',
                tokens: tokenizeText('The Great Wall of China is a famous landmark. It was built thousands of years ago to protect the empire. Today, it is visited by millions of tourists.')
            },
            {
                rawText: 'I went to the store to buy some groceries. I forgot my wallet at home so I had to go back. It was a very busy afternoon.',
                tokens: tokenizeText('I went to the store to buy some groceries. I forgot my wallet at home so I had to go back. It was a very busy afternoon.')
            }
        ];

        function markDefault(q, word, clue) {
            var tok = q.tokens.find(function (t) {
                return t.type === 'word' && t.text.toLowerCase() === word.toLowerCase() && !t.isBlank;
            });
            if (tok) {
                tok.isBlank = true;
                tok.clue = clue;
            }
        }

        markDefault(list[0], 'sunlight', 'Energy from the sun');
        markDefault(list[0], 'water', 'H2O');
        markDefault(list[0], 'photosynthesis', 'Process of making food');

        markDefault(list[1], 'China', 'Country with the Wall');
        markDefault(list[1], 'protect', 'To keep safe');
        markDefault(list[1], 'tourists', 'People who visit');

        markDefault(list[2], 'store', 'Place to buy things');
        markDefault(list[2], 'wallet', 'Used to carry money');
        markDefault(list[2], 'busy', 'Full of activity');

        return list;
    }

    var PRESETS = [
        {
            id: 'default',
            label: 'Science & World',
            build: buildDefaultQuestions
        },
        {
            id: 'past_simple',
            label: 'Past Simple',
            build: function () {
                return [
                    makePassageFromBracketText('Yesterday Maya [woke|wake] up early and [ate|eat] a healthy breakfast before school.', 'Morning Start'),
                    makePassageFromBracketText('Last weekend our class [visited/went|visit] the museum and [saw|see] giant dinosaur fossils.', 'Museum Trip'),
                    makePassageFromBracketText('Sam [forgot|forget] his umbrella, so he [ran/hurried|run] home in the rain.', 'Rainy Walk')
                ];
            }
        },
        {
            id: 'prepositions',
            label: 'Prepositions',
            build: function () {
                return [
                    makePassageFromBracketText('The sleepy cat is hiding [under|below] the table [near/beside|next to] the warm window.', 'Living Room'),
                    makePassageFromBracketText('Our English club meets [on|day] Fridays [at|clock time] three o\'clock [in|room] Room 4B.', 'Club Schedule')
                ];
            }
        },
        {
            id: 'daily_a1',
            label: 'Daily Routines (A1)',
            build: function () {
                return [
                    makePassageFromBracketText('Every morning I [brush|clean] my teeth, pack my [backpack/bag|school bag], and catch the [bus|transport].', 'School Day'),
                    makePassageFromBracketText('After dinner, my sister [reads|looks at a book] a story while I [practice|train] the guitar.', 'Evening Time')
                ];
            }
        },
        {
            id: 'connectors_b1',
            label: 'Connectors (B1)',
            build: function () {
                return [
                    makePassageFromBracketText('The hike was exhausting; [however|contrast], the view from the summit made every step worthwhile.', 'Mountain Trail'),
                    makePassageFromBracketText('We left twenty minutes early [so|result] we arrived before the theater doors closed, [although|contrast] traffic was heavy.', 'Theater Night')
                ];
            }
        }
    ];

    var state = {
        questions: [],
        editorQuestions: [],
        orderQueue: [],
        queuePos: 0,
        currentQuestionIndex: 0,
        score: 0,
        showWordBank: false,
        orderMode: 'sequential',
        playMode: 'type', // 'type' | 'tap'
        sfxEnabled: true,
        teamMode: false,
        teams: [
            { name: 'Team 1', score: 0 },
            { name: 'Team 2', score: 0 }
        ],
        activeTeamIndex: 0,
        roundAwarded: false,
        currentHintsUsed: 0,
        totalHintsUsed: 0,
        cleanSolvesCount: 0,
        passageOutcomes: {}, // { [qIndex]: 'solved' | 'revealed' }
        focusedInputIndex: null,
        pendingConfirmFn: null,
        syncTimeout: null,
        toastTimer: null,
        isSpeaking: false,
        isFullscreenFallback: false,
        audioCtx: null
    };

    // --- Safe Helpers ---
    function $(id) {
        return document.getElementById(id);
    }

    function escapeHTML(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function safeIcon(name) {
        if (!name || typeof name !== 'string') return 'info';
        return ICON_FALLBACKS[name] || name;
    }

    function refreshIcons() {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }
    }

    function setSlotIcon(slotId, iconName, iconClass) {
        var slot = $(slotId);
        if (!slot) return;
        slot.innerHTML = '<i data-lucide="' + escapeHTML(safeIcon(iconName)) + '" class="' + escapeHTML(iconClass || 'w-4 h-4') + '"></i>';
        refreshIcons();
    }

    function showToast(message, iconName) {
        var banner = $('toastBanner');
        var textEl = $('toastText');
        if (!banner || !textEl) return;

        textEl.textContent = message;
        setSlotIcon('toastIconSlot', iconName || 'info', 'w-4 h-4 text-blue');

        banner.classList.add('open');
        clearTimeout(state.toastTimer);
        state.toastTimer = setTimeout(function () {
            banner.classList.remove('open');
        }, 2500);
    }

    function triggerConfetti() {
        if (typeof window.confetti !== 'function') return;
        try {
            window.confetti({
                particleCount: 85,
                spread: 68,
                origin: { y: 0.62 }
            });
        } catch (e) { /* ignore */ }
    }

    // --- Web Audio SFX ---
    var Sfx = {
        getCtx: function () {
            if (state.audioCtx) return state.audioCtx;
            var Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return null;
            try {
                state.audioCtx = new Ctx();
                return state.audioCtx;
            } catch (e) {
                return null;
            }
        },
        play: function (kind) {
            if (!state.sfxEnabled) return;
            var ctx = this.getCtx();
            if (!ctx) return;
            try {
                if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
                    ctx.resume().catch(function () {});
                }
                var now = ctx.currentTime;
                var patterns = {
                    click: [{ f: 520, d: 0.06, delay: 0, type: 'triangle', v: 0.07 }],
                    correct: [{ f: 587.33, d: 0.09, delay: 0, type: 'triangle', v: 0.1 }, { f: 880, d: 0.14, delay: 0.06, type: 'triangle', v: 0.11 }],
                    wrong: [{ f: 220, d: 0.11, delay: 0, type: 'sawtooth', v: 0.06 }, { f: 165, d: 0.15, delay: 0.08, type: 'sawtooth', v: 0.06 }],
                    win: [
                        { f: 523.25, d: 0.1, delay: 0, type: 'triangle', v: 0.11 },
                        { f: 659.25, d: 0.1, delay: 0.08, type: 'triangle', v: 0.11 },
                        { f: 783.99, d: 0.12, delay: 0.16, type: 'triangle', v: 0.12 },
                        { f: 1046.5, d: 0.24, delay: 0.24, type: 'triangle', v: 0.13 }
                    ]
                };
                var notes = patterns[kind] || patterns.click;
                notes.forEach(function (n) {
                    var osc = ctx.createOscillator();
                    var gain = ctx.createGain();
                    osc.type = n.type;
                    osc.frequency.setValueAtTime(n.f, now + n.delay);
                    gain.gain.setValueAtTime(0.001, now + n.delay);
                    gain.gain.exponentialRampToValueAtTime(n.v, now + n.delay + 0.015);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + n.delay + n.d);
                    osc.connect(gain);
                    gain.connect(ctx.destination);
                    osc.start(now + n.delay);
                    osc.stop(now + n.delay + n.d + 0.02);
                });
            } catch (e) { /* ignore */ }
        }
    };

    // --- Preferences & Cloud Sync ---
    function loadPrefs() {
        try {
            var raw = localStorage.getItem(PREFS_KEY);
            if (!raw) return;
            var parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                if (typeof parsed.showWordBank === 'boolean') state.showWordBank = parsed.showWordBank;
                if (parsed.orderMode === 'shuffle' || parsed.orderMode === 'sequential') state.orderMode = parsed.orderMode;
                if (parsed.playMode === 'type' || parsed.playMode === 'tap') state.playMode = parsed.playMode;
                if (typeof parsed.sfxEnabled === 'boolean') state.sfxEnabled = parsed.sfxEnabled;
                if (typeof parsed.teamMode === 'boolean') state.teamMode = parsed.teamMode;
                if (Array.isArray(parsed.teams) && parsed.teams.length >= 2) {
                    state.teams = parsed.teams.slice(0, 4).map(function (t, i) {
                        return {
                            name: String(t && t.name ? t.name : ('Team ' + (i + 1))).slice(0, 20),
                            score: Number(t && t.score) || 0
                        };
                    });
                }
            }
        } catch (e) { /* ignore */ }
    }

    function savePrefs() {
        try {
            localStorage.setItem(PREFS_KEY, JSON.stringify({
                showWordBank: state.showWordBank,
                orderMode: state.orderMode,
                playMode: state.playMode,
                sfxEnabled: state.sfxEnabled,
                teamMode: state.teamMode,
                teams: state.teams
            }));
        } catch (e) { /* ignore */ }
    }

    function syncToCloud() {
        if (state.syncTimeout) clearTimeout(state.syncTimeout);
        state.syncTimeout = setTimeout(function () {
            if (setsLib) {
                setsLib.syncNow();
            } else if (typeof window.saveProgress === 'function') {
                window.saveProgress('fill_it', {
                    questions: state.questions,
                    score: state.score,
                    theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light'
                });
            }
        }, 1200);
    }

    function persistLocalQuestions() {
        try {
            localStorage.setItem(QUESTIONS_KEY, JSON.stringify(state.questions));
        } catch (e) { /* ignore */ }
    }

    function updateScoreUI() {
        if ($('scoreDisplay')) $('scoreDisplay').textContent = String(state.score);
        try {
            localStorage.setItem(SCORE_KEY, String(state.score));
        } catch (e) { /* ignore */ }
    }

    function markWorkspaceDirty() {
        if (!isHydrating && setsLib) setsLib.markDirty();
    }

    function getWorkspace() {
        var modal = $('manageModal');
        return {
            questions: modal && modal.classList.contains('open') ? state.editorQuestions : state.questions
        };
    }

    function resetSessionMetrics() {
        state.passageOutcomes = {};
        state.cleanSolvesCount = 0;
        state.totalHintsUsed = 0;
    }

    function applyWorkspace(workspace) {
        if (!workspace || !Array.isArray(workspace.questions)) return;
        var wasHydrating = isHydrating;
        isHydrating = true;
        try {
            state.questions = workspace.questions.map(migrateOldQuestion).filter(Boolean);
            state.editorQuestions = JSON.parse(JSON.stringify(state.questions));
            resetSessionMetrics();
            persistLocalQuestions();
            rebuildOrderQueue(false);
            renderEditorList();
            renderQuestionAtIndex(state.orderQueue[0] || 0);
        } finally {
            isHydrating = false;
        }
    }

    function initSetsLibrary() {
        if (!window.KlassKitSets || typeof window.KlassKitSets.create !== 'function') return null;
        setsLib = window.KlassKitSets.create({
            id: 'fill-it',
            appId: 'fill-it',
            title: 'Saved Passage Sets',
            accentColor: 'blue',
            unitLabel: 'passage set',
            unitLabelPlural: 'passage sets',
            untitledLabel: 'Untitled Passage Set',
            unsavedSessionLabel: 'Unsaved Set',
            mountBar: '#sets-library-slot',
            inlineLibrary: true,
            enableCtrlS: true,
            storageKey: 'kk_fill_it_ws',
            libraryKey: 'kk_fill_it_sets',
            metaKey: 'kk_fill_it_meta',
            cloudToolKey: 'fill_it',
            useToolSetsTable: true,
            getWorkspace: getWorkspace,
            serializeSet: function (workspace) { return { questions: workspace.questions || [] }; },
            deserializeSet: function (record) { return { questions: record.questions || [] }; },
            getSetMeta: function (record) {
                var count = Array.isArray(record.questions) ? record.questions.length : 0;
                return count + (count === 1 ? ' passage' : ' passages');
            },
            isWorkspacePristine: function (workspace) {
                if (!workspace || !Array.isArray(workspace.questions) || workspace.questions.length === 0) return true;
                var normalized = workspace.questions.map(migrateOldQuestion).filter(Boolean);
                var defaults = buildDefaultQuestions();
                return JSON.stringify(normalized.map(function (q) { return { rawText: q.rawText, tokens: q.tokens }; })) ===
                    JSON.stringify(defaults);
            },
            applyWorkspace: applyWorkspace,
            createBlankWorkspace: function () { applyWorkspace({ questions: [] }); },
            legacyImport: function (context) {
                return { workspace: context.currentWorkspace ? null : getWorkspace() };
            },
            parseCloudPayload: function (raw) {
                if (!raw || typeof raw !== 'object') return {};
                return { workspace: raw.workspace, sets: raw.sets, meta: raw.meta, deletedIds: raw.deletedIds };
            },
            buildCloudPayload: function (data) {
                var base = {
                    questions: state.questions,
                    score: state.score,
                    theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
                    workspace: data.workspace,
                    meta: data.meta,
                    deletedIds: data.deletedIds
                };
                if (!data.useToolSetsTable) base.sets = data.sets;
                return base;
            }
        });
        return setsLib;
    }

    // --- Theme, Fullscreen & Mode Toggles ---
    function syncThemeIcon() {
        var isDark = document.documentElement.classList.contains('dark');
        setSlotIcon('themeToggleIconSlot', isDark ? 'sun' : 'moon', 'w-4 h-4');
    }

    function toggleDarkMode() {
        var isDark = !document.documentElement.classList.contains('dark');
        document.documentElement.classList.toggle('dark', isDark);
        try {
            localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
        } catch (e) { /* ignore */ }
        if (window.KlassKitTheme && typeof window.KlassKitTheme.applyMode === 'function') {
            window.KlassKitTheme.applyMode(isDark);
        }
        syncThemeIcon();
        syncToCloud();
    }

    function syncFullscreenUI() {
        var active = Boolean(document.fullscreenElement) || state.isFullscreenFallback;
        document.body.classList.toggle('is-stage-fullscreen', active);
        setSlotIcon('fullscreenIconSlot', active ? 'minimize-2' : 'maximize-2', 'w-4 h-4');
    }

    function toggleFullscreen() {
        var active = Boolean(document.fullscreenElement) || state.isFullscreenFallback;
        if (active) {
            state.isFullscreenFallback = false;
            if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
                document.exitFullscreen().catch(function () {});
            }
            syncFullscreenUI();
            return;
        }
        var root = document.documentElement;
        if (root && typeof root.requestFullscreen === 'function') {
            root.requestFullscreen().then(function () {
                syncFullscreenUI();
            }).catch(function () {
                state.isFullscreenFallback = true;
                syncFullscreenUI();
            });
        } else {
            state.isFullscreenFallback = true;
            syncFullscreenUI();
        }
    }

    function syncPreferenceButtons() {
        var isTap = state.playMode === 'tap';
        var bankVisible = isTap || state.showWordBank;

        var bankBtn = $('wordBankToggleBtn');
        var bankBar = $('wordBankBar');
        if (bankBtn) {
            bankBtn.className = bankVisible
                ? 'btn-chunky bg-blue text-on-blue rounded-xl px-2.5 sm:px-3 py-1.5 text-xs flex items-center gap-1.5'
                : 'btn-chunky bg-card text-ink rounded-xl px-2.5 sm:px-3 py-1.5 text-xs flex items-center gap-1.5';
            setSlotIcon('wordBankToggleIconSlot', 'book-open', bankVisible ? 'w-4 h-4' : 'w-4 h-4 text-blue');
        }
        if (bankBar) {
            bankBar.classList.toggle('is-hidden', !bankVisible);
        }
        if ($('wordBankLabel')) {
            $('wordBankLabel').textContent = isTap ? 'Tap a chip to fill selected blank:' : 'Word Bank:';
        }

        if ($('btnModeType')) $('btnModeType').classList.toggle('is-active', !isTap);
        if ($('btnModeTap')) $('btnModeTap').classList.toggle('is-active', isTap);

        var orderLabel = $('orderModeLabel');
        if (orderLabel) {
            orderLabel.textContent = state.orderMode === 'shuffle' ? 'Shuffle' : 'In Order';
        }
        setSlotIcon('orderModeIconSlot', state.orderMode === 'shuffle' ? 'shuffle' : 'list-ordered', 'w-3.5 h-3.5 text-pink');

        setSlotIcon('sfxIconSlot', state.sfxEnabled ? 'volume-2' : 'volume-x', state.sfxEnabled ? 'w-4 h-4 text-green-ink' : 'w-4 h-4 text-ink-muted');

        var teamBtn = $('teamModeToggleBtn');
        if (teamBtn) {
            teamBtn.className = state.teamMode
                ? 'btn-chunky bg-pink text-on-pink rounded-xl px-2.5 sm:px-3 py-1.5 text-xs flex items-center gap-1.5'
                : 'btn-chunky bg-card text-ink rounded-xl px-2.5 sm:px-3 py-1.5 text-xs flex items-center gap-1.5';
            setSlotIcon('teamModeIconSlot', 'users', state.teamMode ? 'w-4 h-4' : 'w-4 h-4 text-pink');
        }
        if ($('teamScoreboardBar')) {
            $('teamScoreboardBar').classList.toggle('is-hidden', !state.teamMode);
        }
    }

    function setPlayMode(mode) {
        if (mode !== 'type' && mode !== 'tap') return;
        state.playMode = mode;
        if (mode === 'tap') state.showWordBank = true;
        savePrefs();
        syncPreferenceButtons();
        Sfx.play('click');
        renderCurrentQuestion();
        showToast(mode === 'tap' ? 'Mode: Tap-to-Fill' : 'Mode: Keyboard Typing', mode === 'tap' ? 'mouse-pointer-click' : 'keyboard');
    }

    function toggleWordBank() {
        if (state.playMode === 'tap') {
            showToast('Word Bank stays visible in Tap-to-Fill mode', 'book-open');
            return;
        }
        state.showWordBank = !state.showWordBank;
        savePrefs();
        syncPreferenceButtons();
        renderWordBank();
    }

    function toggleSfx() {
        state.sfxEnabled = !state.sfxEnabled;
        savePrefs();
        syncPreferenceButtons();
        if (state.sfxEnabled) Sfx.play('click');
        showToast(state.sfxEnabled ? 'Sound effects on' : 'Sound effects muted', state.sfxEnabled ? 'volume-2' : 'volume-x');
    }

    function toggleOrderMode() {
        state.orderMode = state.orderMode === 'shuffle' ? 'sequential' : 'shuffle';
        rebuildOrderQueue(true);
        savePrefs();
        syncPreferenceButtons();
        renderCurrentQuestion();
        showToast(state.orderMode === 'shuffle' ? 'Order: Shuffle Deck' : 'Order: Sequential (1, 2, 3)', state.orderMode === 'shuffle' ? 'shuffle' : 'list-ordered');
    }

    // --- Optional Team Scoreboard ---
    function toggleTeamMode() {
        state.teamMode = !state.teamMode;
        savePrefs();
        syncPreferenceButtons();
        renderTeams();
        Sfx.play('click');
    }

    function selectTeam(idx) {
        if (idx < 0 || idx >= state.teams.length) return;
        state.activeTeamIndex = idx;
        renderTeams();
        Sfx.play('click');
    }

    function adjustTeamScore(idx, delta) {
        if (!state.teams[idx]) return;
        state.teams[idx].score = Math.max(0, (state.teams[idx].score || 0) + delta);
        savePrefs();
        renderTeams();
        Sfx.play('click');
    }

    function renameTeam(idx) {
        var team = state.teams[idx];
        if (!team) return;
        var card = document.querySelector('[data-team-idx="' + idx + '"]');
        var nameEl = card ? card.querySelector('.team-name-label') : null;
        if (!nameEl) return;
        var input = document.createElement('input');
        input.type = 'text';
        input.value = team.name;
        input.maxLength = 18;
        input.className = 'w-20 px-1.5 py-0.5 text-xs font-heading font-bold rounded border-2 border-blue bg-canvas text-ink';
        var commit = function () {
            var val = String(input.value || '').trim();
            if (val) team.name = val;
            savePrefs();
            renderTeams();
        };
        input.addEventListener('blur', commit);
        input.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
            else if (e.key === 'Escape') { e.preventDefault(); renderTeams(); }
        });
        input.addEventListener('click', function (e) { e.stopPropagation(); });
        nameEl.replaceWith(input);
        input.focus();
        input.select();
    }

    function addTeam() {
        if (state.teams.length >= 4) {
            showToast('Maximum 4 teams supported', 'users');
            return;
        }
        state.teams.push({ name: 'Team ' + (state.teams.length + 1), score: 0 });
        savePrefs();
        renderTeams();
    }

    function removeTeam() {
        if (state.teams.length <= 2) {
            showToast('Minimum 2 teams required', 'users');
            return;
        }
        state.teams.pop();
        if (state.activeTeamIndex >= state.teams.length) state.activeTeamIndex = 0;
        savePrefs();
        renderTeams();
    }

    function renderTeams() {
        var list = $('teamCardsList');
        if (!list) return;
        list.innerHTML = '';
        state.teams.forEach(function (team, idx) {
            var isActive = idx === state.activeTeamIndex;
            var card = document.createElement('div');
            card.className = 'team-card' + (isActive ? ' is-active-team' : '');
            card.setAttribute('data-team-idx', String(idx));
            card.onclick = function () { selectTeam(idx); };
            card.innerHTML =
                '<span class="w-2.5 h-2.5 rounded-full shrink-0 ' + (isActive ? 'bg-blue' : 'bg-line-muted') + '"></span>' +
                '<button type="button" class="team-name-label font-heading font-bold text-xs uppercase tracking-wide text-ink hover:text-blue truncate max-w-[90px]" title="Click to rename">' + escapeHTML(team.name) + '</button>' +
                '<span class="font-mono font-bold text-sm px-1.5 py-0.5 rounded bg-surface-muted border border-line-muted text-ink">' + String(team.score) + '</span>' +
                '<div class="flex items-center gap-1">' +
                    '<button type="button" class="team-score-btn" aria-label="Subtract 5 points" data-adj="-5">-5</button>' +
                    '<button type="button" class="team-score-btn" aria-label="Add 5 points" data-adj="5">+5</button>' +
                '</div>';

            var nameBtn = card.querySelector('.team-name-label');
            if (nameBtn) {
                nameBtn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    renameTeam(idx);
                });
            }
            card.querySelectorAll('.team-score-btn').forEach(function (btn) {
                btn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    adjustTeamScore(idx, Number(btn.getAttribute('data-adj')));
                });
            });
            list.appendChild(card);
        });
    }

    // --- Deck Ordering & Stepper ---
    function rebuildOrderQueue(keepCurrent, avoidFirstIndex, explicitIndices) {
        var n = state.questions.length;
        var indices = Array.isArray(explicitIndices)
            ? explicitIndices.filter(function (i) { return i >= 0 && i < n; })
            : [];

        if (!Array.isArray(explicitIndices)) {
            for (var i = 0; i < n; i++) indices.push(i);
            if (state.orderMode === 'shuffle' && n > 1) {
                for (var j = n - 1; j > 0; j--) {
                    var r = Math.floor(Math.random() * (j + 1));
                    var tmp = indices[j];
                    indices[j] = indices[r];
                    indices[r] = tmp;
                }
                if (typeof avoidFirstIndex === 'number' && indices[0] === avoidFirstIndex) {
                    var swapTmp = indices[0];
                    indices[0] = indices[1];
                    indices[1] = swapTmp;
                }
            }
        }

        state.orderQueue = indices;
        if (keepCurrent && indices.indexOf(state.currentQuestionIndex) !== -1) {
            state.queuePos = indices.indexOf(state.currentQuestionIndex);
        } else {
            state.queuePos = 0;
            state.currentQuestionIndex = indices.length > 0 ? indices[0] : 0;
        }
    }

    function renderPassageDots() {
        var container = $('passageDots');
        if (!container) return;
        container.innerHTML = '';
        if (state.orderQueue.length === 0) return;

        state.orderQueue.forEach(function (qIdx, pos) {
            var dot = document.createElement('button');
            dot.type = 'button';
            var outcome = state.passageOutcomes[qIdx];
            var isCurrent = pos === state.queuePos;
            dot.className = 'passage-dot' +
                (isCurrent ? ' is-active' : '') +
                (outcome === 'solved' ? ' is-solved' : outcome === 'revealed' ? ' is-revealed' : '');
            dot.textContent = String(pos + 1);
            dot.title = 'Passage ' + (pos + 1);
            dot.onclick = function () { jumpToPassage(pos); };
            container.appendChild(dot);
        });
    }

    function jumpToPassage(queuePos) {
        if (queuePos < 0 || queuePos >= state.orderQueue.length) return;
        stopSpeaking();
        state.queuePos = queuePos;
        state.currentQuestionIndex = state.orderQueue[queuePos];
        renderCurrentQuestion();
    }

    // --- Passage Rendering & Interactive Gameplay ---
    function loadQuestion(explicitIndex) {
        stopSpeaking();
        var container = $('sentenceContainer');
        if (!container) return;

        if (state.questions.length === 0) {
            state.orderQueue = [];
            state.queuePos = 0;
            container.innerHTML = '<span class="text-orange">No passages available yet. Click Manage to add or import passages.</span>';
            if ($('progressBadge')) $('progressBadge').textContent = '0 / 0';
            if ($('blankStatusText')) $('blankStatusText').textContent = '0 / 0 Blanks Solved';
            if ($('passageTitleBadge')) $('passageTitleBadge').classList.add('is-hidden');
            renderPassageDots();
            renderWordBank();
            return;
        }

        if (state.orderQueue.length === 0) {
            rebuildOrderQueue(false);
        }

        if (typeof explicitIndex === 'number' && explicitIndex >= 0 && explicitIndex < state.questions.length) {
            state.currentQuestionIndex = explicitIndex;
            var pos = state.orderQueue.indexOf(explicitIndex);
            state.queuePos = pos !== -1 ? pos : 0;
        } else if (state.queuePos + 1 < state.orderQueue.length) {
            state.queuePos += 1;
            state.currentQuestionIndex = state.orderQueue[state.queuePos];
        } else {
            var lastIdx = state.currentQuestionIndex;
            resetSessionMetrics();
            rebuildOrderQueue(false, state.orderMode === 'shuffle' ? lastIdx : null);
            state.queuePos = 0;
            state.currentQuestionIndex = state.orderQueue[0];
        }

        renderCurrentQuestion();
    }

    function prevQuestion() {
        stopSpeaking();
        if (state.questions.length === 0) {
            loadQuestion();
            return;
        }
        if (state.orderQueue.length === 0) rebuildOrderQueue(false);
        state.queuePos = (state.queuePos - 1 + state.orderQueue.length) % state.orderQueue.length;
        state.currentQuestionIndex = state.orderQueue[state.queuePos];
        renderCurrentQuestion();
    }

    function nextQuestion() {
        loadQuestion();
    }

    function renderQuestionAtIndex(idx) {
        stopSpeaking();
        if (state.questions.length === 0) {
            loadQuestion();
            return;
        }
        var safeIdx = (idx >= 0 && idx < state.questions.length) ? idx : 0;
        if (state.orderQueue.length === 0) rebuildOrderQueue(false);
        var pos = state.orderQueue.indexOf(safeIdx);
        state.queuePos = pos !== -1 ? pos : 0;
        state.currentQuestionIndex = state.orderQueue[state.queuePos];
        renderCurrentQuestion();
    }

    function getAcceptedAnswers(token) {
        if (!token) return [];
        var list = [String(token.text || '').trim().toLowerCase()];
        if (Array.isArray(token.accepted)) {
            token.accepted.forEach(function (alt) {
                var clean = String(alt || '').trim().toLowerCase();
                if (clean && list.indexOf(clean) === -1) list.push(clean);
            });
        }
        return list.filter(Boolean);
    }

    function renderCurrentQuestion() {
        var container = $('sentenceContainer');
        var currentQ = state.questions[state.currentQuestionIndex];
        if (!container || !currentQ) return;

        state.roundAwarded = false;
        state.currentHintsUsed = 0;
        state.focusedInputIndex = null;

        if ($('progressBadge')) {
            var total = Math.max(1, state.orderQueue.length);
            $('progressBadge').textContent = (state.queuePos + 1) + ' / ' + total;
        }

        var titleBadge = $('passageTitleBadge');
        if (titleBadge) {
            if (currentQ.title && currentQ.title.trim()) {
                titleBadge.textContent = currentQ.title.trim();
                titleBadge.classList.remove('is-hidden');
            } else {
                titleBadge.classList.add('is-hidden');
            }
        }

        var isTap = state.playMode === 'tap';
        var htmlParts = [];
        currentQ.tokens.forEach(function (t, index) {
            if (t.type === 'word' && t.isBlank) {
                var placeholder = t.clue ? escapeHTML(t.clue) : (isTap ? 'Tap chip' : '...');
                var titleAttr = t.clue ? ' title="Clue: ' + escapeHTML(t.clue) + '"' : '';
                var chWidth = Math.max(8, Math.min(18, t.text.length + 3));
                htmlParts.push(
                    '<input type="text" class="blank-input answer-input' + (isTap ? ' is-tap-mode' : '') + '" data-index="' + index + '" ' +
                    (isTap ? 'readonly ' : '') +
                    'style="width:' + chWidth + 'ch;" placeholder="' + placeholder + '"' + titleAttr + ' autocomplete="off" />'
                );
            } else {
                htmlParts.push(escapeHTML(t.text));
            }
        });

        container.innerHTML = htmlParts.join('');

        var textLength = currentQ.rawText.length;
        var fontClass = 'text-3xl sm:text-4xl';
        if (textLength > 450) fontClass = 'text-lg sm:text-xl';
        else if (textLength > 260) fontClass = 'text-xl sm:text-2xl';
        else if (textLength > 150) fontClass = 'text-2xl sm:text-3xl';

        container.className = 'font-body font-bold text-ink w-full ' + fontClass;

        updateBlankStatus();
        renderPassageDots();
        renderWordBank();

        if (isTap) {
            var firstInput = container.querySelector('.answer-input');
            if (firstInput) {
                state.focusedInputIndex = Number(firstInput.getAttribute('data-index'));
                syncTapTargetHighlight();
            }
        } else {
            setTimeout(function () {
                var inputs = container.querySelectorAll('.answer-input');
                if (inputs[0] && typeof inputs[0].focus === 'function') {
                    inputs[0].focus();
                }
            }, 50);
        }
    }

    function getBlankInputs() {
        var container = $('sentenceContainer');
        if (!container) return [];
        return Array.from(container.querySelectorAll('.answer-input'));
    }

    function syncTapTargetHighlight() {
        var inputs = getBlankInputs();
        var isTap = state.playMode === 'tap';
        inputs.forEach(function (inp) {
            var idx = Number(inp.getAttribute('data-index'));
            inp.classList.toggle('is-tap-target', isTap && !inp.disabled && idx === state.focusedInputIndex);
        });
    }

    function updateBlankStatus() {
        var inputs = getBlankInputs();
        var solved = inputs.filter(function (el) {
            return el.classList.contains('is-correct');
        }).length;
        if ($('blankStatusText')) {
            $('blankStatusText').textContent = solved + ' / ' + inputs.length + ' Blanks Solved';
        }
    }

    function renderWordBank() {
        var chipsContainer = $('wordBankChips');
        if (!chipsContainer) return;
        var currentQ = state.questions[state.currentQuestionIndex];
        if (!currentQ) {
            chipsContainer.innerHTML = '';
            return;
        }

        var inputs = getBlankInputs();
        var solvedCounts = {};
        inputs.forEach(function (inp) {
            if (inp.classList.contains('is-correct')) {
                var tok = currentQ.tokens[Number(inp.getAttribute('data-index'))];
                if (tok) {
                    var key = tok.text.toLowerCase();
                    solvedCounts[key] = (solvedCounts[key] || 0) + 1;
                }
            }
        });

        var blanks = currentQ.tokens
            .map(function (t, idx) { return { text: t.text, isBlank: t.isBlank, type: t.type, index: idx }; })
            .filter(function (t) { return t.type === 'word' && t.isBlank; });

        blanks.sort(function (a, b) {
            var cmp = a.text.toLowerCase().localeCompare(b.text.toLowerCase());
            return cmp !== 0 ? cmp : a.index - b.index;
        });

        chipsContainer.innerHTML = '';
        var usedTrack = {};
        blanks.forEach(function (item) {
            var lower = item.text.toLowerCase();
            usedTrack[lower] = (usedTrack[lower] || 0) + 1;
            var isUsed = (solvedCounts[lower] || 0) >= usedTrack[lower];

            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'word-bank-chip' + (isUsed ? ' is-used' : '');
            btn.disabled = isUsed;
            btn.textContent = item.text;
            btn.onclick = function () {
                fillBlankFromBank(item.text);
            };
            chipsContainer.appendChild(btn);
        });
    }

    function fillBlankFromBank(word) {
        var inputs = getBlankInputs();
        var target = inputs.find(function (inp) {
            return !inp.disabled && Number(inp.getAttribute('data-index')) === state.focusedInputIndex;
        }) || inputs.find(function (inp) {
            return !inp.disabled;
        });
        if (!target) return;

        target.value = word;
        checkAnswer(false);

        if (!target.disabled) {
            Sfx.play('wrong');
            target.classList.remove('is-wrong');
            void target.offsetWidth;
            target.classList.add('is-wrong');
            if (state.playMode === 'tap') {
                target.value = '';
                syncTapTargetHighlight();
            } else if (typeof target.focus === 'function') {
                target.focus();
            }
            showToast('"' + word + '" does not match that blank', 'info');
        } else {
            var nextOpen = inputs.find(function (el) { return !el.disabled; });
            state.focusedInputIndex = nextOpen ? Number(nextOpen.getAttribute('data-index')) : null;
            syncTapTargetHighlight();
        }
    }

    function checkAnswer(explicitCheck) {
        if (state.questions.length === 0) return;
        var currentQ = state.questions[state.currentQuestionIndex];
        var inputs = getBlankInputs();
        if (!currentQ || inputs.length === 0) return;

        var allCorrect = true;
        var anyRevealed = false;
        var newlySolvedElement = null;

        inputs.forEach(function (inputEl) {
            var tokenIndex = Number(inputEl.getAttribute('data-index'));
            var token = currentQ.tokens[tokenIndex];
            if (!token) return;

            if (inputEl.classList.contains('is-revealed')) {
                anyRevealed = true;
                allCorrect = false;
                return;
            }

            var userAnswer = String(inputEl.value || '').trim().toLowerCase();
            var accepted = getAcceptedAnswers(token);

            if (accepted.indexOf(userAnswer) !== -1) {
                if (!inputEl.classList.contains('is-correct')) {
                    newlySolvedElement = inputEl;
                }
                inputEl.classList.remove('is-wrong', 'is-tap-target');
                inputEl.classList.add('is-correct');
                inputEl.disabled = true;
            } else {
                allCorrect = false;
                inputEl.classList.remove('is-correct');
                if (explicitCheck) {
                    inputEl.classList.remove('is-wrong');
                    void inputEl.offsetWidth;
                    inputEl.classList.add('is-wrong');
                } else {
                    inputEl.classList.remove('is-wrong');
                }
            }
        });

        updateBlankStatus();
        renderWordBank();

        if (newlySolvedElement && !allCorrect) {
            Sfx.play('correct');
            var nextOpen = inputs.find(function (el) { return !el.disabled; });
            if (nextOpen) {
                state.focusedInputIndex = Number(nextOpen.getAttribute('data-index'));
                syncTapTargetHighlight();
                if (state.playMode === 'type' && typeof nextOpen.focus === 'function') {
                    nextOpen.focus();
                }
            }
        }

        if (allCorrect && !anyRevealed && !state.roundAwarded) {
            state.roundAwarded = true;
            state.passageOutcomes[state.currentQuestionIndex] = 'solved';
            if (state.currentHintsUsed === 0) state.cleanSolvesCount += 1;
            renderPassageDots();

            state.score += 10;
            updateScoreUI();

            if (state.teamMode && state.teams.length > 0) {
                var team = state.teams[state.activeTeamIndex] || state.teams[0];
                team.score += 10;
                savePrefs();
                state.activeTeamIndex = (state.activeTeamIndex + 1) % state.teams.length;
                renderTeams();
            }

            Sfx.play('win');
            triggerConfetti();
            syncToCloud();
            openRoundCompleteModal();
        } else if (explicitCheck && !allCorrect && !anyRevealed) {
            Sfx.play('wrong');
            showToast('Check highlighted blanks and try again', 'info');
        }
    }

    function giveLetterHint() {
        var currentQ = state.questions[state.currentQuestionIndex];
        var inputs = getBlankInputs();
        if (!currentQ || inputs.length === 0) return;

        var target = inputs.find(function (inp) {
            return !inp.disabled && Number(inp.getAttribute('data-index')) === state.focusedInputIndex;
        }) || inputs.find(function (inp) {
            return !inp.disabled;
        });

        if (!target) {
            showToast('All blanks are already complete!', 'circle-check');
            return;
        }

        var tok = currentQ.tokens[Number(target.getAttribute('data-index'))];
        if (!tok) return;

        var full = tok.text;
        var cur = String(target.value || '').trim();
        var revealLen = 1;
        while (revealLen <= cur.length && revealLen <= full.length && cur.slice(0, revealLen).toLowerCase() === full.slice(0, revealLen).toLowerCase()) {
            revealLen++;
        }
        revealLen = Math.min(full.length, Math.max(1, revealLen));
        state.currentHintsUsed += 1;
        state.totalHintsUsed += 1;
        target.value = full.slice(0, revealLen);
        target.classList.remove('is-wrong');
        if (state.playMode === 'type' && typeof target.focus === 'function') target.focus();
        Sfx.play('click');
        checkAnswer(false);
    }

    function revealAnswers() {
        var currentQ = state.questions[state.currentQuestionIndex];
        var inputs = getBlankInputs();
        if (!currentQ || inputs.length === 0) return;

        inputs.forEach(function (inp) {
            if (inp.classList.contains('is-correct')) return;
            var tok = currentQ.tokens[Number(inp.getAttribute('data-index'))];
            if (!tok) return;
            inp.value = tok.text;
            inp.disabled = true;
            inp.classList.remove('is-wrong', 'is-tap-target');
            inp.classList.add('is-revealed');
        });
        state.roundAwarded = true;
        state.passageOutcomes[state.currentQuestionIndex] = 'revealed';
        renderPassageDots();
        Sfx.play('wrong');
        showToast('Answers revealed for review', 'eye');
    }

    // --- Passage TTS Read-Aloud ---
    function stopSpeaking() {
        state.isSpeaking = false;
        if (window.speechSynthesis && typeof window.speechSynthesis.cancel === 'function') {
            try { window.speechSynthesis.cancel(); } catch (e) {}
        }
        setSlotIcon('listenIconSlot', 'volume-2', 'w-4 h-4 text-blue');
        if ($('listenBtnLabel')) $('listenBtnLabel').textContent = 'Hear Passage';
    }

    function speakPassage() {
        if (state.isSpeaking) {
            stopSpeaking();
            return;
        }
        var currentQ = state.questions[state.currentQuestionIndex];
        if (!currentQ) return;
        if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== 'function') {
            showToast('Speech unavailable in this browser', 'volume-x');
            return;
        }

        var inputs = getBlankInputs();
        var inputMap = {};
        inputs.forEach(function (inp) {
            inputMap[Number(inp.getAttribute('data-index'))] = inp;
        });

        var spoken = currentQ.tokens.map(function (t, idx) {
            if (t.type === 'word' && t.isBlank) {
                var el = inputMap[idx];
                if (el && (el.classList.contains('is-correct') || el.classList.contains('is-revealed'))) {
                    return el.value || t.text;
                }
                return ' ... blank ... ';
            }
            return t.text;
        }).join('');

        try {
            window.speechSynthesis.cancel();
            var utter = new window.SpeechSynthesisUtterance(spoken);
            utter.lang = 'en-US';
            utter.rate = 0.94;
            state.isSpeaking = true;
            setSlotIcon('listenIconSlot', 'square', 'w-4 h-4 text-pink');
            if ($('listenBtnLabel')) $('listenBtnLabel').textContent = 'Stop Audio';
            utter.onend = function () { stopSpeaking(); };
            utter.onerror = function () { stopSpeaking(); };
            window.speechSynthesis.speak(utter);
        } catch (e) {
            stopSpeaking();
            showToast('Speech unavailable in this browser', 'volume-x');
        }
    }

    // --- Modals ---
    function getMissedPassageIndices() {
        return state.orderQueue.filter(function (qIdx) {
            return state.passageOutcomes[qIdx] !== 'solved';
        });
    }

    function openRoundCompleteModal() {
        var isFinal = state.orderQueue.length > 0 && state.queuePos === state.orderQueue.length - 1;
        if ($('roundModalTitle')) {
            $('roundModalTitle').textContent = isFinal ? 'Set Complete!' : 'Great Job!';
        }
        if ($('roundModalMessage')) {
            $('roundModalMessage').textContent = isFinal
                ? 'You completed all ' + state.orderQueue.length + ' passages in this set!'
                : 'Every blank in this passage was solved accurately.';
        }
        if ($('roundModalActionLabel')) {
            $('roundModalActionLabel').textContent = isFinal ? 'Play Again' : 'Next Passage';
        }

        var summaryGrid = $('setSummaryGrid');
        var teamStandings = $('setTeamStandings');
        var reviewBtn = $('reviewMissedBtn');

        if (summaryGrid) {
            if (isFinal) {
                var solvedCount = state.orderQueue.filter(function (i) { return state.passageOutcomes[i] === 'solved'; }).length;
                summaryGrid.innerHTML =
                    '<div class="p-2.5 rounded-xl bg-surface-muted border-2 border-line-muted text-center">' +
                        '<div class="font-heading font-bold text-lg text-green-ink">' + solvedCount + ' / ' + state.orderQueue.length + '</div>' +
                        '<div class="text-[10px] font-extrabold uppercase text-ink-muted">Solved</div>' +
                    '</div>' +
                    '<div class="p-2.5 rounded-xl bg-surface-muted border-2 border-line-muted text-center">' +
                        '<div class="font-heading font-bold text-lg text-blue-ink">' + state.cleanSolvesCount + '</div>' +
                        '<div class="text-[10px] font-extrabold uppercase text-ink-muted">No Hints</div>' +
                    '</div>' +
                    '<div class="p-2.5 rounded-xl bg-surface-muted border-2 border-line-muted text-center">' +
                        '<div class="font-heading font-bold text-lg text-orange-ink">' + state.totalHintsUsed + '</div>' +
                        '<div class="text-[10px] font-extrabold uppercase text-ink-muted">Hints Used</div>' +
                    '</div>';
                summaryGrid.classList.remove('is-hidden');
            } else {
                summaryGrid.classList.add('is-hidden');
            }
        }

        if (teamStandings) {
            if (isFinal && state.teamMode && state.teams.length > 0) {
                var sorted = state.teams.slice().sort(function (a, b) { return b.score - a.score; });
                teamStandings.innerHTML = '<div class="uppercase text-[10px] text-ink-muted mb-1">Team Standings</div>' +
                    sorted.map(function (t, i) {
                        return '<span class="inline-flex items-center gap-1 mr-3">' + (i === 0 ? '★ ' : '') + escapeHTML(t.name) + ': ' + t.score + '</span>';
                    }).join('');
                teamStandings.classList.remove('is-hidden');
            } else {
                teamStandings.classList.add('is-hidden');
            }
        }

        if (reviewBtn) {
            var missed = getMissedPassageIndices();
            reviewBtn.classList.toggle('is-hidden', !(isFinal && missed.length > 0));
        }

        var modal = $('roundCompleteModal');
        if (modal) modal.classList.add('open');
    }

    function reviewMissedPassages() {
        var missed = getMissedPassageIndices();
        var modal = $('roundCompleteModal');
        if (modal) modal.classList.remove('open');
        if (missed.length === 0) {
            nextQuestion();
            return;
        }
        resetSessionMetrics();
        rebuildOrderQueue(false, null, missed);
        renderCurrentQuestion();
        showToast('Reviewing ' + missed.length + ' missed passage' + (missed.length === 1 ? '' : 's'), 'rotate-ccw');
    }

    function closeRoundCompleteModal(advance) {
        var modal = $('roundCompleteModal');
        if (modal) modal.classList.remove('open');
        if (advance) nextQuestion();
    }

    function openConfirmModal(opts) {
        state.pendingConfirmFn = typeof opts.onConfirm === 'function' ? opts.onConfirm : null;
        if ($('confirmTitle')) $('confirmTitle').textContent = opts.title || 'Confirm';
        if ($('confirmMessage')) $('confirmMessage').textContent = opts.message || 'Are you sure?';
        if ($('confirmActionBtn')) $('confirmActionBtn').textContent = opts.confirmLabel || 'Confirm';
        setSlotIcon('confirmIconWrap', opts.icon || 'triangle-alert', 'w-7 h-7');
        var modal = $('confirmModal');
        if (modal) modal.classList.add('open');
    }

    function cancelConfirm() {
        state.pendingConfirmFn = null;
        var modal = $('confirmModal');
        if (modal) modal.classList.remove('open');
    }

    function executeConfirm() {
        var fn = state.pendingConfirmFn;
        cancelConfirm();
        if (typeof fn === 'function') fn();
    }

    // --- Presets & Guided Bulk Import ---
    function renderPresets() {
        var container = $('presetChips');
        if (!container) return;
        container.innerHTML = '';
        PRESETS.forEach(function (preset) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'preset-chip-btn';
            btn.textContent = preset.label;
            btn.onclick = function () { loadPreset(preset.id); };
            container.appendChild(btn);
        });
    }

    function loadPreset(presetId) {
        var preset = PRESETS.find(function (p) { return p.id === presetId; });
        if (!preset) return;
        state.editorQuestions = preset.build();
        markWorkspaceDirty();
        renderEditorList();
        showToast('Loaded "' + preset.label + '" — click Save Changes to play', 'sparkles');
    }

    function parseBulkClozeText(rawText) {
        if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.splitImportBlocks !== 'function') {
            return { items: [], warnings: ['Paste List is not ready yet.'], badges: [] };
        }
        var rawBlocks = window.KlassKitBulkImport.splitImportBlocks(rawText);
        var expanded = [];

        rawBlocks.forEach(function (blk) {
            var joined = blk.lines.join('\n').trim();
            if (!joined) return;
            if (!blk.hasExplicitTitle && /\n\s*\n/.test(joined)) {
                joined.split(/\n\s*\n+/).forEach(function (para) {
                    var trimmed = para.trim();
                    if (trimmed) expanded.push({ title: '', text: trimmed });
                });
            } else {
                expanded.push({ title: blk.title || '', text: joined });
            }
        });

        var items = [];
        var warnings = [];
        var badges = [];

        expanded.forEach(function (blk, idx) {
            var q = makePassageFromBracketText(blk.text, blk.title);
            var blanks = q.tokens.filter(function (t) { return t.type === 'word' && t.isBlank; });
            if (!q.rawText.trim()) return;
            if (blanks.length === 0) {
                warnings.push('Passage #' + (idx + 1) + (blk.title ? ' (' + blk.title + ')' : '') + ' has no [blank] brackets and was skipped.');
                return;
            }
            items.push(q);
            badges.push({
                label: blk.title || q.rawText.slice(0, 28) + (q.rawText.length > 28 ? '...' : ''),
                meta: blanks.length + (blanks.length === 1 ? ' blank' : ' blanks'),
                tone: 'blue',
                title: q.rawText
            });
        });

        return { items: items, warnings: warnings, badges: badges };
    }

    function initBulkImport() {
        if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.create !== 'function') return;
        bulkImportModal = window.KlassKitBulkImport.create({
            id: 'fill-it-bulk-import',
            title: 'Paste Cloze Passages',
            subtitle: 'Mark blanks with [word] or [answer|clue] or [ans1/ans2|clue]',
            accentColor: 'blue',
            unitLabel: 'passage',
            unitLabelPlural: 'passages',
            guideItems: [
                { label: 'Simple Blank', syntax: 'The cat [slept] on the sofa.', color: 'blue', desc: 'Turns "slept" into a blank.' },
                { label: 'With Clue', syntax: 'She [went|past of go] home.', color: 'orange', desc: 'Shows clue inside the blank box.' },
                { label: 'Multiple Answers', syntax: 'They [went/walked|moved] fast.', color: 'green', desc: 'Accepts either "went" or "walked".' },
                { label: 'Separate Passages', syntax: '## Title\nText...\n---\nNext...', color: 'pink', desc: 'Use ## Title, ---, or blank lines.' }
            ],
            tips: [
                'Ask an AI: "Write 4 short A2 cloze passages separated by --- with [answer|clue] brackets."'
            ],
            placeholder: '## Morning Routine\nEvery day I [wake|get out of bed] at 6 AM and [brush/clean|wash teeth] my teeth.\n---\n## Weekend Trip\nWe [went/traveled|go] to the mountains [by|transport] train.',
            template: '## Passage Title\nWrite your sentence here with [answer|short clue] and optional [variant1/variant2|clue] blanks.\n\n---\n\n## Second Passage\nSeparate each passage with --- or a blank line, and put [blanks] in square brackets.',
            sample: '## Rainforests\nTropical rainforests [cover|spread over] less than ten percent of Earth, yet they [provide/give|supply] clean oxygen for millions of species.\n---\n## School Science Fair\nYesterday Maya [built|past of build] a solar car and [won|past of win] the first prize!',
            options: [
                { id: 'replaceExisting', label: 'Replace current passages (uncheck to append)', defaultChecked: true }
            ],
            parse: parseBulkClozeText,
            onImport: function (result, opts) {
                var imported = result.items || [];
                if (imported.length === 0) return false;
                if (opts && opts.replaceExisting) {
                    state.editorQuestions = imported;
                } else {
                    state.editorQuestions = state.editorQuestions.concat(imported);
                }
                markWorkspaceDirty();
                renderEditorList();
                showToast('Imported ' + imported.length + ' passage' + (imported.length === 1 ? '' : 's') + '! Click Save Changes to play.', 'circle-check');
                return true;
            }
        });
    }

    function openBulkImport() {
        if (!bulkImportModal) initBulkImport();
        if (bulkImportModal) bulkImportModal.open();
    }

    // --- Question Editor Modal ---
    function openManageModal() {
        state.editorQuestions = JSON.parse(JSON.stringify(state.questions));
        renderPresets();
        renderEditorList();
        var modal = $('manageModal');
        if (modal) modal.classList.add('open');
    }

    function closeManageModal() {
        var modal = $('manageModal');
        if (modal) modal.classList.remove('open');
        if (JSON.stringify(state.editorQuestions) !== JSON.stringify(state.questions)) {
            state.editorQuestions = JSON.parse(JSON.stringify(state.questions));
            markWorkspaceDirty();
        }
    }

    function buildRowTokensHTML(q, rowIndex) {
        var parts = [];
        q.tokens.forEach(function (t, tIndex) {
            if (t.type === 'word') {
                var altsValue = Array.isArray(t.accepted) ? t.accepted.join('/') : '';
                parts.push(
                    '<div class="inline-flex flex-col items-center align-top m-1">' +
                        '<button type="button" onclick="App.toggleTokenBlank(' + rowIndex + ', ' + tIndex + ')" class="token word ' + (t.isBlank ? 'is-blank' : '') + '">' +
                            escapeHTML(t.text) +
                        '</button>' +
                        (t.isBlank
                            ? '<input type="text" class="clue-mini-input" placeholder="Clue (optional)" value="' + escapeHTML(t.clue || '') + '" oninput="App.updateTokenClue(' + rowIndex + ', ' + tIndex + ', this.value)" />' +
                              '<input type="text" class="clue-mini-input" placeholder="Alt: a/b (optional)" value="' + escapeHTML(altsValue) + '" oninput="App.updateTokenAlts(' + rowIndex + ', ' + tIndex + ', this.value)" />'
                            : '') +
                    '</div>'
                );
            } else {
                parts.push('<span class="token ' + escapeHTML(t.type) + '">' + escapeHTML(t.text).replace(/ /g, '&nbsp;') + '</span>');
            }
        });
        return parts.join('');
    }

    function renderEditorList() {
        var listContainer = $('editorList');
        if (!listContainer) return;
        listContainer.innerHTML = '';

        if (state.editorQuestions.length === 0) {
            listContainer.innerHTML = '<div class="rounded-2xl border-2 border-dashed border-line-muted p-8 text-center font-bold text-ink-muted">No passages yet. Click Add Passage, pick a Quick Pack, or use Paste List!</div>';
            return;
        }

        state.editorQuestions.forEach(function (q, index) {
            var blankCount = q.tokens.filter(function (t) { return t.type === 'word' && t.isBlank; }).length;
            var row = document.createElement('div');
            row.className = 'bg-card border-3 border-line rounded-2xl p-4 shadow-hard-sm space-y-3';

            row.innerHTML =
                '<div class="flex flex-wrap items-center justify-between gap-2">' +
                    '<div class="flex items-center gap-2 flex-1 min-w-0">' +
                        '<span class="sticker bg-blue text-on-blue px-2.5 py-0.5 rounded-lg text-xs uppercase shrink-0">Passage #' + (index + 1) + ' · <span id="rowBlankCount-' + index + '">' + blankCount + ' Blanks</span></span>' +
                        '<input type="text" placeholder="Optional Title..." value="' + escapeHTML(q.title || '') + '" oninput="App.updateRowTitle(' + index + ', this.value)" ' +
                            'class="px-2.5 py-1 text-xs font-bold rounded-lg border-2 border-line-muted bg-canvas text-ink min-w-[130px] max-w-[220px] flex-1" />' +
                    '</div>' +
                    '<button type="button" onclick="App.deleteRow(' + index + ')" class="btn-chunky bg-pink text-on-pink rounded-xl px-3 py-1.5 text-xs flex items-center gap-1 shrink-0">' +
                        '<i data-lucide="trash-2" class="w-3.5 h-3.5"></i><span>Delete</span>' +
                    '</button>' +
                '</div>' +
                '<div>' +
                    '<label class="block text-[11px] font-heading font-bold uppercase tracking-wider text-ink-muted mb-1">Paragraph / Sentence</label>' +
                    '<textarea rows="2" oninput="App.updateRowText(' + index + ', this.value)" class="w-full p-3 font-body font-bold border-2 border-line rounded-xl bg-canvas text-ink resize-y">' + escapeHTML(q.rawText) + '</textarea>' +
                '</div>' +
                '<div>' +
                    '<span class="block text-[11px] font-heading font-bold uppercase tracking-wider text-ink-muted mb-1">Click words to toggle blanks</span>' +
                    '<div id="rowTokens-' + index + '" class="flex flex-wrap items-start bg-canvas p-3 border-2 border-line rounded-xl min-h-[56px]">' +
                        buildRowTokensHTML(q, index) +
                    '</div>' +
                '</div>';

            listContainer.appendChild(row);
        });

        refreshIcons();
    }

    function updateRowTitle(qIndex, newTitle) {
        if (!state.editorQuestions[qIndex]) return;
        state.editorQuestions[qIndex].title = String(newTitle || '');
        markWorkspaceDirty();
    }

    function updateRowText(qIndex, newText) {
        var q = state.editorQuestions[qIndex];
        if (!q || q.rawText === newText) return;

        var oldBlanks = q.tokens
            .filter(function (t) { return t.type === 'word' && t.isBlank; })
            .map(function (t) { return { text: t.text.toLowerCase(), clue: t.clue, accepted: t.accepted }; });

        q.rawText = newText;
        q.tokens = tokenizeText(newText);

        q.tokens.forEach(function (t) {
            if (t.type === 'word') {
                var matchIdx = oldBlanks.findIndex(function (b) { return b.text === t.text.toLowerCase(); });
                if (matchIdx !== -1) {
                    t.isBlank = true;
                    t.clue = oldBlanks[matchIdx].clue;
                    if (Array.isArray(oldBlanks[matchIdx].accepted)) {
                        t.accepted = oldBlanks[matchIdx].accepted;
                    }
                    oldBlanks.splice(matchIdx, 1);
                }
            }
        });

        markWorkspaceDirty();
        var tokenBox = $('rowTokens-' + qIndex);
        if (tokenBox) {
            tokenBox.innerHTML = buildRowTokensHTML(q, qIndex);
        } else {
            renderEditorList();
        }
        var countEl = $('rowBlankCount-' + qIndex);
        if (countEl) {
            var count = q.tokens.filter(function (t) { return t.type === 'word' && t.isBlank; }).length;
            countEl.textContent = count + ' Blanks';
        }
    }

    function toggleTokenBlank(qIndex, tIndex) {
        var q = state.editorQuestions[qIndex];
        if (!q || !q.tokens[tIndex]) return;
        q.tokens[tIndex].isBlank = !q.tokens[tIndex].isBlank;
        markWorkspaceDirty();

        var tokenBox = $('rowTokens-' + qIndex);
        if (tokenBox) {
            tokenBox.innerHTML = buildRowTokensHTML(q, qIndex);
        } else {
            renderEditorList();
        }
        var countEl = $('rowBlankCount-' + qIndex);
        if (countEl) {
            var count = q.tokens.filter(function (t) { return t.type === 'word' && t.isBlank; }).length;
            countEl.textContent = count + ' Blanks';
        }
    }

    function updateTokenClue(qIndex, tIndex, newClue) {
        if (state.editorQuestions[qIndex] && state.editorQuestions[qIndex].tokens[tIndex]) {
            state.editorQuestions[qIndex].tokens[tIndex].clue = newClue;
            markWorkspaceDirty();
        }
    }

    function updateTokenAlts(qIndex, tIndex, rawAlts) {
        var tok = state.editorQuestions[qIndex] && state.editorQuestions[qIndex].tokens[tIndex];
        if (!tok) return;
        var parsed = String(rawAlts || '').split('/').map(function (v) { return v.trim(); }).filter(Boolean);
        if (parsed.length > 0) tok.accepted = parsed;
        else delete tok.accepted;
        markWorkspaceDirty();
    }

    function addNewRow() {
        var sample = 'Type your new sentence here.';
        state.editorQuestions.push({
            rawText: sample,
            tokens: tokenizeText(sample)
        });
        renderEditorList();
        markWorkspaceDirty();
        var listContainer = $('editorList');
        if (listContainer) {
            setTimeout(function () {
                listContainer.scrollTop = listContainer.scrollHeight;
            }, 60);
        }
    }

    function deleteRow(index) {
        state.editorQuestions.splice(index, 1);
        renderEditorList();
        markWorkspaceDirty();
    }

    function saveAllQuestions() {
        var invalidIndex = state.editorQuestions.findIndex(function (q) {
            var hasText = q.rawText && q.rawText.trim() !== '';
            var hasBlank = q.tokens && q.tokens.some(function (t) { return t.type === 'word' && t.isBlank; });
            return !hasText || !hasBlank;
        });

        if (invalidIndex !== -1) {
            showToast('Passage #' + (invalidIndex + 1) + ' needs text and at least one blank word', 'triangle-alert');
            return;
        }

        state.questions = JSON.parse(JSON.stringify(state.editorQuestions));
        resetSessionMetrics();
        rebuildOrderQueue(false);
        persistLocalQuestions();
        markWorkspaceDirty();
        syncToCloud();
        closeManageModal();
        renderQuestionAtIndex(state.orderQueue[0] || 0);
        showToast('Passages saved!', 'circle-check');
    }

    function promptResetData() {
        openConfirmModal({
            title: 'Reset to Defaults?',
            message: 'Restore default passages and reset your score to 0? This cannot be undone.',
            icon: 'rotate-ccw',
            confirmLabel: 'Reset Data',
            onConfirm: function () {
                try {
                    localStorage.removeItem(QUESTIONS_KEY);
                    localStorage.removeItem(SCORE_KEY);
                } catch (e) { /* ignore */ }
                state.questions = buildDefaultQuestions();
                resetSessionMetrics();
                rebuildOrderQueue(false);
                state.editorQuestions = JSON.parse(JSON.stringify(state.questions));
                state.score = 0;
                persistLocalQuestions();
                updateScoreUI();
                renderEditorList();
                renderQuestionAtIndex(state.orderQueue[0] || 0);
                markWorkspaceDirty();
                syncToCloud();
                closeManageModal();
                showToast('Default passages restored', 'rotate-ccw');
            }
        });
    }

    // --- Export / Import JSON ---
    function exportJSON() {
        if (state.questions.length === 0) {
            showToast('No passages available to export', 'triangle-alert');
            return;
        }
        var dataStr = JSON.stringify(state.questions, null, 2);
        var blob = new Blob([dataStr], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'english_blanks_questions.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('Backup file saved', 'download');
    }

    function importJSON(event) {
        var input = event && event.target ? event.target : $('importFile');
        var file = input && input.files ? input.files[0] : null;
        if (!file) return;

        var reader = new FileReader();
        reader.onload = function (e) {
            try {
                var parsed = JSON.parse(e.target.result);
                if (!Array.isArray(parsed)) {
                    showToast('This backup file must contain a list of passages', 'triangle-alert');
                    return;
                }
                var migrated = [];
                for (var i = 0; i < parsed.length; i++) {
                    var item = migrateOldQuestion(parsed[i]);
                    if (!item) {
                        showToast('Invalid passage format inside this backup file', 'triangle-alert');
                        return;
                    }
                    migrated.push(item);
                }
                state.questions = migrated;
                resetSessionMetrics();
                rebuildOrderQueue(false);
                state.editorQuestions = JSON.parse(JSON.stringify(migrated));
                persistLocalQuestions();
                markWorkspaceDirty();
                syncToCloud();
                renderEditorList();
                renderQuestionAtIndex(state.orderQueue[0] || 0);
                showToast('Imported ' + migrated.length + ' passages!', 'circle-check');
            } catch (err) {
                showToast('Could not open this backup file', 'circle-x');
            } finally {
                if (input) input.value = '';
            }
        };
        reader.readAsText(file);
    }

    // --- Global Listeners & Boot ---
    function isAnyModalOpen() {
        return Boolean(document.querySelector(
            '.modal-overlay.open, .kk-import-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-drawer-overlay.open, .kk-sets-confirm-overlay.open'
        ));
    }

    function bindGlobalEvents() {
        var checkTimer = null;

        document.addEventListener('focusin', function (e) {
            if (e.target && e.target.classList && e.target.classList.contains('answer-input')) {
                state.focusedInputIndex = Number(e.target.getAttribute('data-index'));
                syncTapTargetHighlight();
            }
        });

        document.addEventListener('click', function (e) {
            var inputEl = e.target && e.target.closest ? e.target.closest('.answer-input') : null;
            if (!inputEl) return;
            if (state.playMode === 'tap' && !inputEl.disabled) {
                state.focusedInputIndex = Number(inputEl.getAttribute('data-index'));
                inputEl.classList.remove('is-wrong');
                syncTapTargetHighlight();
            }
        });

        document.addEventListener('input', function (e) {
            if (e.target && e.target.classList && e.target.classList.contains('answer-input')) {
                if (checkTimer) clearTimeout(checkTimer);
                checkTimer = setTimeout(function () {
                    checkAnswer(false);
                }, 140);
            }
        });

        document.addEventListener('fullscreenchange', syncFullscreenUI);
        window.addEventListener('klasskit:theme-change', syncThemeIcon);

        document.addEventListener('keydown', function (e) {
            if (document.querySelector('.kk-import-overlay.open, .kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open')) {
                return;
            }

            if (e.key === 'Escape') {
                if ($('confirmModal') && $('confirmModal').classList.contains('open')) {
                    cancelConfirm();
                    return;
                }
                if ($('roundCompleteModal') && $('roundCompleteModal').classList.contains('open')) {
                    closeRoundCompleteModal(true);
                    return;
                }
                if ($('manageModal') && $('manageModal').classList.contains('open')) {
                    closeManageModal();
                    return;
                }
                if (state.isFullscreenFallback) {
                    toggleFullscreen();
                }
                return;
            }

            if (e.key === 'Enter') {
                if ($('roundCompleteModal') && $('roundCompleteModal').classList.contains('open')) {
                    e.preventDefault();
                    closeRoundCompleteModal(true);
                    return;
                }
                if (e.target && e.target.classList && e.target.classList.contains('answer-input')) {
                    e.preventDefault();
                    if (checkTimer) clearTimeout(checkTimer);
                    checkAnswer(true);
                }
                return;
            }

            if (isAnyModalOpen()) return;
            var active = document.activeElement;
            var tag = active && active.tagName ? active.tagName.toUpperCase() : '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (active && active.isContentEditable)) {
                return;
            }

            if (String(e.key || '').toUpperCase() === 'F') {
                e.preventDefault();
                toggleFullscreen();
            }
        });
    }

    async function init() {
        loadPrefs();
        syncThemeIcon();
        syncPreferenceButtons();
        renderTeams();
        renderPresets();
        bindGlobalEvents();
        refreshIcons();

        if (typeof window.requireAuth === 'function') {
            await window.requireAuth();
        }

        var cloudData = null;
        if (typeof window.loadProgress === 'function') {
            try {
                cloudData = await window.loadProgress('fill_it');
            } catch (e) {
                cloudData = null;
            }
        }

        if (cloudData) {
            if (cloudData.theme) {
                var hasLocalTheme = false;
                try {
                    hasLocalTheme = Boolean(localStorage.getItem(THEME_KEY) || localStorage.getItem('theme_hub'));
                } catch (e) {}
                if (!hasLocalTheme) {
                    var isDark = cloudData.theme === 'dark';
                    document.documentElement.classList.toggle('dark', isDark);
                    try { localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light'); } catch (e) {}
                    syncThemeIcon();
                }
            }
            if (Array.isArray(cloudData.questions)) {
                state.questions = cloudData.questions.map(migrateOldQuestion).filter(Boolean);
                persistLocalQuestions();
            }
            if (cloudData.score !== undefined) {
                state.score = parseInt(cloudData.score, 10) || 0;
            }
        }

        if (state.questions.length === 0) {
            try {
                var savedQ = localStorage.getItem(QUESTIONS_KEY);
                if (savedQ) {
                    var parsedQ = JSON.parse(savedQ);
                    if (Array.isArray(parsedQ)) {
                        state.questions = parsedQ.map(migrateOldQuestion).filter(Boolean);
                    }
                }
            } catch (e) {
                state.questions = [];
            }

            if (state.questions.length === 0) {
                state.questions = buildDefaultQuestions();
                persistLocalQuestions();
            }

            try {
                var savedScore = localStorage.getItem(SCORE_KEY);
                if (savedScore !== null) {
                    state.score = parseInt(savedScore, 10) || 0;
                }
            } catch (e) { /* ignore */ }
        }

        updateScoreUI();
        rebuildOrderQueue(false);
        renderQuestionAtIndex(state.orderQueue[0] || 0);

        if (initSetsLibrary()) {
            isHydrating = true;
            try {
                var boot = setsLib.initLocal();
                if (boot && boot.workspace) applyWorkspace(boot.workspace);
                setsLib.renderBar();
                await setsLib.runLegacyImport();
                await setsLib.syncFromCloud();
            } finally {
                isHydrating = false;
            }
        }
    }

    window.App = {
        init: init,
        toggleDarkMode: toggleDarkMode,
        toggleFullscreen: toggleFullscreen,
        toggleSfx: toggleSfx,
        toggleWordBank: toggleWordBank,
        toggleOrderMode: toggleOrderMode,
        setPlayMode: setPlayMode,
        speakPassage: speakPassage,
        toggleTeamMode: toggleTeamMode,
        selectTeam: selectTeam,
        adjustTeamScore: adjustTeamScore,
        addTeam: addTeam,
        removeTeam: removeTeam,
        renameTeam: renameTeam,
        jumpToPassage: jumpToPassage,
        reviewMissedPassages: reviewMissedPassages,
        prevQuestion: prevQuestion,
        nextQuestion: nextQuestion,
        checkAnswer: checkAnswer,
        giveLetterHint: giveLetterHint,
        revealAnswers: revealAnswers,
        openManageModal: openManageModal,
        closeManageModal: closeManageModal,
        openBulkImport: openBulkImport,
        loadPreset: loadPreset,
        updateRowTitle: updateRowTitle,
        updateRowText: updateRowText,
        toggleTokenBlank: toggleTokenBlank,
        updateTokenClue: updateTokenClue,
        updateTokenAlts: updateTokenAlts,
        addNewRow: addNewRow,
        deleteRow: deleteRow,
        saveAllQuestions: saveAllQuestions,
        promptResetData: promptResetData,
        exportJSON: exportJSON,
        importJSON: importJSON,
        closeRoundCompleteModal: closeRoundCompleteModal,
        cancelConfirm: cancelConfirm,
        executeConfirm: executeConfirm,
        _getState: function () { return state; }
    };

    document.addEventListener('DOMContentLoaded', function () {
        init();
    });
})();
