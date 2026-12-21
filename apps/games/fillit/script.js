/* ============================================
   FILL IT - Fill-in-the-Blank Game Engine
   KlassKit Modular Classroom Script
   ============================================ */

(function () {
    'use strict';

    var QUESTIONS_KEY = 'englishGameQuestions';
    var SCORE_KEY = 'englishGameScore';
    var THEME_KEY = 'theme_fill-it';
    var PREFS_KEY = 'kk_fill_it_prefs_v2';

    var TOKEN_RE = /[\w'-]+|\s+|[^\w\s'-]+/g;
    var SPACE_RE = /^\s+$/;
    var WORD_RE = /^[\w'-]+$/;
    var BRACKET_RE = /\[([^\]]+)\]/g;
    var BLANK_LINE_SPLIT_RE = /\n\s*\n+/;
    var BLANK_LINE_TEST_RE = /\n\s*\n/;

    var MODAL_OPEN_SELECTOR =
        '.modal-overlay.open, .kk-import-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-drawer-overlay.open, .kk-sets-confirm-overlay.open';
    var SHARED_OVERLAY_OPEN_SELECTOR =
        '.kk-import-overlay.open, .kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open';

    var FONT_SCALE_CLASSES = [
        ['text-lg sm:text-xl', 'text-xl sm:text-2xl', 'text-2xl sm:text-3xl', 'text-3xl sm:text-4xl'], // length > 450, > 260, > 150, short
        ['text-base sm:text-lg', 'text-lg sm:text-xl', 'text-xl sm:text-2xl', 'text-2xl sm:text-3xl'], // -1
        ['text-xl sm:text-2xl', 'text-2xl sm:text-3xl', 'text-3xl sm:text-4xl', 'text-3xl sm:text-5xl'], // +1
        ['text-2xl sm:text-3xl', 'text-2xl sm:text-4xl', 'text-3xl sm:text-5xl', 'text-4xl sm:text-5xl']  // +2
    ];
    // Map fontScale (-1, 0, 1, 2) -> index in FONT_SCALE_CLASSES
    var FONT_SCALE_INDEX = { '-1': 1, '0': 0, '1': 2, '2': 3 };

    var SFX_PATTERNS = {
        click: [{ f: 520, d: 0.06, delay: 0, type: 'triangle', v: 0.07 }],
        correct: [
            { f: 587.33, d: 0.09, delay: 0, type: 'triangle', v: 0.1 },
            { f: 880, d: 0.14, delay: 0.06, type: 'triangle', v: 0.11 }
        ],
        wrong: [
            { f: 220, d: 0.11, delay: 0, type: 'sawtooth', v: 0.06 },
            { f: 165, d: 0.15, delay: 0.08, type: 'sawtooth', v: 0.06 }
        ],
        win: [
            { f: 523.25, d: 0.1, delay: 0, type: 'triangle', v: 0.11 },
            { f: 659.25, d: 0.1, delay: 0.08, type: 'triangle', v: 0.11 },
            { f: 783.99, d: 0.12, delay: 0.16, type: 'triangle', v: 0.12 },
            { f: 1046.5, d: 0.24, delay: 0.24, type: 'triangle', v: 0.13 }
        ]
    };

    var ICON_FALLBACKS = {
        'edit-3': 'pen-line',
        'check-circle': 'circle-check',
        'alert-circle': 'triangle-alert',
        'alert-triangle': 'triangle-alert',
        'x-octagon': 'circle-x'
    };

    var setsLib = null;
    var bulkImportModal = null;
    var isHydrating = false;
    var checkTimer = null;
    var lastWordBankSignature = '';
    var dom = {};

    // --- Core Text Parsing & Migration ---
    function tokenizeText(text) {
        var tokens = [];
        TOKEN_RE.lastIndex = 0;
        var input = String(text || '');
        var match;
        while ((match = TOKEN_RE.exec(input)) !== null) {
            var str = match[0];
            var type = 'punctuation';
            if (SPACE_RE.test(str)) type = 'space';
            else if (WORD_RE.test(str)) type = 'word';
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
            var clean = [];
            for (var i = 0; i < t.accepted.length; i++) {
                var val = String(t.accepted[i] || '').trim();
                if (val) clean.push(val);
            }
            if (clean.length > 0) out.accepted = clean;
        }
        return out;
    }

    function countBlanks(q) {
        if (!q || !Array.isArray(q.tokens)) return 0;
        var n = 0;
        for (var i = 0; i < q.tokens.length; i++) {
            var t = q.tokens[i];
            if (t.type === 'word' && t.isBlank) n++;
        }
        return n;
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
            for (var i = 0; i < tokens.length; i++) {
                if (tokens[i].type === 'word' && tokens[i].text.toLowerCase() === answerLower) {
                    tokens[i].isBlank = true;
                    tokens[i].clue = String(q.clue || '');
                    break;
                }
            }
            return { rawText: rawText, tokens: tokens };
        }
        return null;
    }

    function makePassageFromBracketText(bracketText, title) {
        var tokens = [];
        var rawParts = [];
        var lastIdx = 0;
        var input = String(bracketText || '');
        BRACKET_RE.lastIndex = 0;
        var match;

        while ((match = BRACKET_RE.exec(input)) !== null) {
            var plain = input.slice(lastIdx, match.index);
            if (plain) {
                rawParts.push(plain);
                var plainTokens = tokenizeText(plain);
                for (var p = 0; p < plainTokens.length; p++) tokens.push(plainTokens[p]);
            }

            var inner = match[1].trim();
            var pipeIdx = inner.indexOf('|');
            var ansRaw = pipeIdx === -1 ? inner : inner.slice(0, pipeIdx);
            var clue = pipeIdx === -1 ? '' : inner.slice(pipeIdx + 1).trim();
            var variants = ansRaw.split('/').map(function (v) { return v.trim(); }).filter(Boolean);
            var primary = variants[0] || '';

            if (primary) {
                rawParts.push(primary);
                var tok = { text: primary, type: 'word', isBlank: true, clue: clue };
                if (variants.length > 1) tok.accepted = variants.slice(1);
                tokens.push(tok);
            }
            lastIdx = match.index + match[0].length;
        }

        var tail = input.slice(lastIdx);
        if (tail) {
            rawParts.push(tail);
            var tailTokens = tokenizeText(tail);
            for (var t = 0; t < tailTokens.length; t++) tokens.push(tailTokens[t]);
        }

        var q = { rawText: rawParts.join(''), tokens: tokens };
        if (title && String(title).trim()) q.title = String(title).trim();
        return q;
    }

    function cloneQuestions(list) {
        return JSON.parse(JSON.stringify(Array.isArray(list) ? list : []));
    }

    function buildDefaultQuestions() {
        var list = [
            makePassageFromBracketText(
                'Plants need [sunlight|Energy from the sun] to grow. They also require [water|H2O] and nutrients from the soil. This process is called [photosynthesis|Process of making food].'
            ),
            makePassageFromBracketText(
                'The Great Wall of [China|Country with the Wall] is a famous landmark. It was built thousands of years ago to [protect|To keep safe] the empire. Today, it is visited by millions of [tourists|People who visit].'
            ),
            makePassageFromBracketText(
                'I went to the [store|Place to buy things] to buy some groceries. I forgot my [wallet|Used to carry money] at home so I had to go back. It was a very [busy|Full of activity] afternoon.'
            )
        ];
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
            id: 'articles_a1',
            label: 'Articles (a / an / the)',
            build: function () {
                return [
                    makePassageFromBracketText('Lena packed [an|vowel sound] apple and [a|consonant sound] sandwich for lunch, then sat under [the|specific] big oak tree.', 'Park Picnic'),
                    makePassageFromBracketText('We saw [an|vowel sound] elephant at the zoo. [The|already mentioned] elephant splashed water with its trunk.', 'At the Zoo')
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
            id: 'present_perfect',
            label: 'Present Perfect (B1)',
            build: function () {
                return [
                    makePassageFromBracketText('Have you [ever|at any time] visited Japan? I have [already|before now] bought my plane ticket!', 'Travel Plans'),
                    makePassageFromBracketText('Our team has [worked|work] on this science project [since|starting point] Monday and we have not finished [yet|until now].', 'Science Project')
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
        showClues: true,
        fontScale: 0, // -1, 0, 1, 2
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
        audioCtx: null,
        presetsRendered: false,
        draggedWord: null
    };

    // --- Safe DOM, Storage & Icon Helpers ---
    function $(id) {
        return dom[id] || document.getElementById(id);
    }

    function cacheDom() {
        var ids = [
            'topBar', 'scoreDisplay', 'progressBadge', 'manageBtn', 'sfxToggleBtn', 'sfxIconSlot',
            'fullscreenBtn', 'fullscreenIconSlot', 'themeToggleBtn', 'themeToggleIconSlot',
            'teamScoreboardBar', 'teamCardsList', 'challengeCard', 'deckProgressFill',
            'passageTitleBadge', 'blankStatusText', 'stageCluesBtn', 'stageCluesIconSlot',
            'stageCluesLabel', 'fontDownBtn', 'fontUpBtn', 'resetPassageBtn', 'prevBtn', 'nextBtn',
            'passageDots', 'wordBankBar', 'wordBankLabel', 'wordBankChips', 'stageWell',
            'sentenceContainer', 'listenPassageBtn', 'listenIconSlot', 'listenBtnLabel',
            'hintBtn', 'revealBtn', 'checkBtn', 'skipBtn', 'skipIconSlot', 'skipBtnLabel',
            'manageModal', 'btnModeType', 'btnModeTap', 'wordBankToggleBtn', 'wordBankToggleIconSlot',
            'cluesToggleBtn', 'cluesToggleIconSlot', 'cluesToggleLabel', 'orderModeBtn',
            'orderModeIconSlot', 'orderModeLabel', 'teamModeToggleBtn', 'teamModeIconSlot',
            'presetChips', 'editorList', 'importFile',
            'roundCompleteModal', 'roundRewardBadge', 'roundModalTitle', 'roundModalMessage',
            'setSummaryGrid', 'setTeamStandings', 'roundCompleteActionBtn', 'roundModalActionLabel',
            'reviewMissedBtn',
            'confirmModal', 'confirmIconWrap', 'confirmTitle', 'confirmMessage', 'confirmActionBtn',
            'toastBanner', 'toastIconSlot', 'toastText'
        ];
        for (var i = 0; i < ids.length; i++) {
            dom[ids[i]] = document.getElementById(ids[i]);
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

    function readStorageJSON(key) {
        try {
            var raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    }

    function writeStorageValue(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch (e) { /* ignore quota/privacy errors */ }
    }

    function safeIcon(name) {
        if (!name || typeof name !== 'string') return 'info';
        return ICON_FALLBACKS[name] || name;
    }

    function refreshIcons(scopeEl) {
        if (!window.lucide || typeof window.lucide.createIcons !== 'function') return;
        if (scopeEl && scopeEl.nodeType === 1) {
            try {
                window.lucide.createIcons({ root: scopeEl });
                return;
            } catch (e) { /* fallback below */ }
        }
        window.lucide.createIcons();
    }

    function setSlotIcon(slotId, iconName, iconClass) {
        var slot = $(slotId);
        if (!slot) return;
        slot.innerHTML =
            '<i data-lucide="' + escapeHTML(safeIcon(iconName)) + '" class="' + escapeHTML(iconClass || 'w-4 h-4') + '"></i>';
        refreshIcons(slot);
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
            window.confetti({ particleCount: 85, spread: 68, origin: { y: 0.62 } });
        } catch (e) { /* ignore */ }
    }

    function isManageModalOpen() {
        var modal = $('manageModal');
        return Boolean(modal && modal.classList.contains('open'));
    }

    // --- Web Audio SFX (lazy AudioContext) ---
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
                var notes = SFX_PATTERNS[kind] || SFX_PATTERNS.click;
                for (var i = 0; i < notes.length; i++) {
                    var n = notes[i];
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
                }
            } catch (e) { /* ignore */ }
        }
    };

    // --- Preferences & Cloud Sync ---
    function loadPrefs() {
        var parsed = readStorageJSON(PREFS_KEY);
        if (!parsed || typeof parsed !== 'object') return;
        if (typeof parsed.showWordBank === 'boolean') state.showWordBank = parsed.showWordBank;
        if (typeof parsed.showClues === 'boolean') state.showClues = parsed.showClues;
        if (typeof parsed.fontScale === 'number' && parsed.fontScale >= -1 && parsed.fontScale <= 2) {
            state.fontScale = parsed.fontScale;
        }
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

    function savePrefs() {
        writeStorageValue(PREFS_KEY, JSON.stringify({
            showWordBank: state.showWordBank,
            showClues: state.showClues,
            fontScale: state.fontScale,
            orderMode: state.orderMode,
            playMode: state.playMode,
            sfxEnabled: state.sfxEnabled,
            teamMode: state.teamMode,
            teams: state.teams
        }));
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
        writeStorageValue(QUESTIONS_KEY, JSON.stringify(state.questions));
    }

    function updateScoreUI() {
        var el = $('scoreDisplay');
        if (el) el.textContent = String(state.score);
        writeStorageValue(SCORE_KEY, String(state.score));
    }

    function markWorkspaceDirty() {
        if (!isHydrating && setsLib) setsLib.markDirty();
    }

    function getWorkspace() {
        return {
            questions: isManageModalOpen() ? state.editorQuestions : state.questions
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
            state.editorQuestions = cloneQuestions(state.questions);
            resetSessionMetrics();
            persistLocalQuestions();
            rebuildOrderQueue(false);
            if (isManageModalOpen()) renderEditorList();
            renderQuestionAtIndex(state.orderQueue[0] || 0);
        } finally {
            isHydrating = wasHydrating;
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
        writeStorageValue(THEME_KEY, isDark ? 'dark' : 'light');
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
            root.requestFullscreen().then(syncFullscreenUI).catch(function () {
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
                ? 'btn-chunky bg-blue text-on-blue rounded-xl px-2.5 py-1.5 text-xs flex items-center gap-1.5'
                : 'btn-chunky bg-card text-ink rounded-xl px-2.5 py-1.5 text-xs flex items-center gap-1.5';
            setSlotIcon('wordBankToggleIconSlot', 'book-open', bankVisible ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5 text-blue');
        }
        if (bankBar) bankBar.classList.toggle('is-hidden', !bankVisible);
        if ($('wordBankLabel')) {
            $('wordBankLabel').textContent = isTap ? 'Tap or drag a word:' : 'Word Bank:';
        }

        // Clues toggle (both stage & editor modal)
        var cluesBtn = $('cluesToggleBtn');
        if (cluesBtn) {
            cluesBtn.className = state.showClues
                ? 'btn-chunky bg-orange text-on-orange rounded-xl px-2.5 py-1.5 text-xs flex items-center gap-1.5'
                : 'btn-chunky bg-card text-ink rounded-xl px-2.5 py-1.5 text-xs flex items-center gap-1.5';
            setSlotIcon('cluesToggleIconSlot', state.showClues ? 'help-circle' : 'eye-off', state.showClues ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5 text-ink-muted');
        }
        var stageCluesBtn = $('stageCluesBtn');
        if (stageCluesBtn) {
            stageCluesBtn.className = state.showClues
                ? 'btn-chunky bg-card text-ink rounded-xl px-2.5 h-8 text-[11px] flex items-center gap-1'
                : 'btn-chunky bg-surface-muted text-ink-muted rounded-xl px-2.5 h-8 text-[11px] flex items-center gap-1';
            setSlotIcon('stageCluesIconSlot', state.showClues ? 'help-circle' : 'eye-off', state.showClues ? 'w-3.5 h-3.5 text-orange' : 'w-3.5 h-3.5 text-ink-muted');
        }
        if ($('stageCluesLabel')) $('stageCluesLabel').textContent = state.showClues ? 'Clues On' : 'Clues Off';

        if ($('fontDownBtn')) $('fontDownBtn').disabled = state.fontScale <= -1;
        if ($('fontUpBtn')) $('fontUpBtn').disabled = state.fontScale >= 2;

        if ($('btnModeType')) $('btnModeType').classList.toggle('is-active', !isTap);
        if ($('btnModeTap')) $('btnModeTap').classList.toggle('is-active', isTap);

        if ($('orderModeLabel')) {
            $('orderModeLabel').textContent = state.orderMode === 'shuffle' ? 'Shuffle' : 'In Order';
        }
        setSlotIcon('orderModeIconSlot', state.orderMode === 'shuffle' ? 'shuffle' : 'list-ordered', 'w-3.5 h-3.5 text-pink');
        setSlotIcon('sfxIconSlot', state.sfxEnabled ? 'volume-2' : 'volume-x', state.sfxEnabled ? 'w-4 h-4 text-green-ink' : 'w-4 h-4 text-ink-muted');

        var teamBtn = $('teamModeToggleBtn');
        if (teamBtn) {
            teamBtn.className = state.teamMode
                ? 'btn-chunky bg-pink text-on-pink rounded-xl px-2.5 py-1.5 text-xs flex items-center gap-1.5'
                : 'btn-chunky bg-card text-ink rounded-xl px-2.5 py-1.5 text-xs flex items-center gap-1.5';
            setSlotIcon('teamModeIconSlot', 'users', state.teamMode ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5 text-pink');
        }
        if ($('teamScoreboardBar')) {
            $('teamScoreboardBar').classList.toggle('is-hidden', !state.teamMode);
        }
    }

    function applySentenceFontClass() {
        var container = $('sentenceContainer');
        var currentQ = state.questions[state.currentQuestionIndex];
        if (!container || !currentQ) return;
        var textLength = currentQ.rawText.length;
        var bucket = textLength > 450 ? 0 : textLength > 260 ? 1 : textLength > 150 ? 2 : 3;
        var scaleIdx = FONT_SCALE_INDEX[String(state.fontScale)] || 0;
        container.className = 'font-body font-bold text-ink w-full ' + FONT_SCALE_CLASSES[scaleIdx][bucket];
    }

    function applyBlankPlaceholders() {
        var currentQ = state.questions[state.currentQuestionIndex];
        if (!currentQ) return;
        var isTap = state.playMode === 'tap';
        var inputs = getBlankInputs();
        for (var i = 0; i < inputs.length; i++) {
            var inp = inputs[i];
            var tok = currentQ.tokens[Number(inp.getAttribute('data-index'))];
            if (!tok) continue;
            var hasClue = state.showClues && Boolean(tok.clue);
            inp.placeholder = hasClue ? tok.clue : (isTap ? 'Tap chip' : '...');
            if (hasClue) inp.setAttribute('title', 'Clue: ' + tok.clue);
            else inp.removeAttribute('title');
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
        showToast(mode === 'tap' ? 'Mode: Tap-to-Fill' : 'Mode: Type Answers', mode === 'tap' ? 'mouse-pointer-click' : 'keyboard');
    }

    function toggleWordBank() {
        if (state.playMode === 'tap') {
            showToast('Word Bank stays visible in Tap-to-Fill mode', 'book-open');
            return;
        }
        state.showWordBank = !state.showWordBank;
        savePrefs();
        syncPreferenceButtons();
        lastWordBankSignature = '';
        renderWordBank(true);
    }

    function toggleClues() {
        state.showClues = !state.showClues;
        savePrefs();
        syncPreferenceButtons();
        applyBlankPlaceholders();
        Sfx.play('click');
        showToast(state.showClues ? 'Clues shown inside blanks' : 'Clues hidden (challenge mode)', state.showClues ? 'help-circle' : 'eye-off');
    }

    function adjustFontScale(delta) {
        var next = Math.max(-1, Math.min(2, state.fontScale + delta));
        if (next === state.fontScale) return;
        state.fontScale = next;
        savePrefs();
        syncPreferenceButtons();
        applySentenceFontClass();
        Sfx.play('click');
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
        showToast(
            state.orderMode === 'shuffle' ? 'Order: Shuffled deck' : 'Order: Sequential (1, 2, 3)',
            state.orderMode === 'shuffle' ? 'shuffle' : 'list-ordered'
        );
    }

    // --- Optional Team Scoreboard ---
    function toggleTeamMode() {
        state.teamMode = !state.teamMode;
        savePrefs();
        syncPreferenceButtons();
        if (state.teamMode) renderTeams();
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
        var list = $('teamCardsList');
        if (!team || !list) return;
        var card = list.querySelector('[data-team-idx="' + idx + '"]');
        var nameEl = card ? card.querySelector('.team-name-label') : null;
        if (!nameEl) return;

        var input = document.createElement('input');
        input.type = 'text';
        input.value = team.name;
        input.maxLength = 18;
        input.className = 'w-20 px-1.5 py-0.5 text-xs font-heading font-bold rounded border-2 border-blue bg-canvas text-ink';
        var done = false;
        var commit = function () {
            if (done) return;
            done = true;
            var val = String(input.value || '').trim();
            if (val) team.name = val;
            savePrefs();
            renderTeams();
        };
        input.addEventListener('blur', commit);
        input.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
            else if (e.key === 'Escape') { e.preventDefault(); done = true; renderTeams(); }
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
        var html = [];
        for (var idx = 0; idx < state.teams.length; idx++) {
            var team = state.teams[idx];
            var isActive = idx === state.activeTeamIndex;
            html.push(
                '<div class="team-card' + (isActive ? ' is-active-team' : '') + '" data-team-idx="' + idx + '">' +
                    '<span class="w-2.5 h-2.5 rounded-full shrink-0 ' + (isActive ? 'bg-blue' : 'bg-line-muted') + '"></span>' +
                    '<button type="button" data-team-action="rename" data-team-idx="' + idx + '" class="team-name-label font-heading font-bold text-xs uppercase tracking-wide text-ink hover:text-blue truncate max-w-[90px]" title="Click to rename">' + escapeHTML(team.name) + '</button>' +
                    '<span class="font-mono font-bold text-sm px-1.5 py-0.5 rounded bg-surface-muted border border-line-muted text-ink">' + String(team.score) + '</span>' +
                    '<div class="flex items-center gap-1">' +
                        '<button type="button" class="team-score-btn" aria-label="Subtract 5 points" data-team-action="score" data-team-idx="' + idx + '" data-adj="-5">-5</button>' +
                        '<button type="button" class="team-score-btn" aria-label="Add 5 points" data-team-action="score" data-team-idx="' + idx + '" data-adj="5">+5</button>' +
                    '</div>' +
                '</div>'
            );
        }
        list.innerHTML = html.join('');
    }

    // --- Deck Ordering, Progress Bar & Stepper ---
    function rebuildOrderQueue(keepCurrent, avoidFirstIndex, explicitIndices) {
        var n = state.questions.length;
        var indices = [];

        if (Array.isArray(explicitIndices)) {
            for (var k = 0; k < explicitIndices.length; k++) {
                var eIdx = explicitIndices[k];
                if (eIdx >= 0 && eIdx < n) indices.push(eIdx);
            }
        } else {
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
        var foundPos = keepCurrent ? indices.indexOf(state.currentQuestionIndex) : -1;
        if (foundPos !== -1) {
            state.queuePos = foundPos;
        } else {
            state.queuePos = 0;
            state.currentQuestionIndex = indices.length > 0 ? indices[0] : 0;
        }
    }

    function updateDeckProgressBar() {
        var fill = $('deckProgressFill');
        if (!fill) return;
        var total = state.orderQueue.length;
        if (total === 0) {
            fill.style.width = '0%';
            return;
        }
        var done = 0;
        for (var i = 0; i < total; i++) {
            if (state.passageOutcomes[state.orderQueue[i]]) done++;
        }
        fill.style.width = Math.round((done / total) * 100) + '%';
    }

    function renderPassageDots() {
        var container = $('passageDots');
        if (!container) return;
        var len = state.orderQueue.length;
        if (len === 0) {
            container.innerHTML = '';
            updateDeckProgressBar();
            return;
        }
        var frag = document.createDocumentFragment();
        for (var pos = 0; pos < len; pos++) {
            var qIdx = state.orderQueue[pos];
            var dot = document.createElement('button');
            dot.type = 'button';
            var outcome = state.passageOutcomes[qIdx];
            dot.className = 'passage-dot' +
                (pos === state.queuePos ? ' is-active' : '') +
                (outcome === 'solved' ? ' is-solved' : outcome === 'revealed' ? ' is-revealed' : '');
            dot.textContent = String(pos + 1);
            dot.title = 'Passage ' + (pos + 1);
            dot.setAttribute('data-pos', String(pos));
            frag.appendChild(dot);
        }
        container.replaceChildren(frag);
        updateDeckProgressBar();
    }

    function jumpToPassage(queuePos) {
        if (queuePos < 0 || queuePos >= state.orderQueue.length) return;
        cancelPendingCheck();
        stopSpeaking();
        state.queuePos = queuePos;
        state.currentQuestionIndex = state.orderQueue[queuePos];
        renderCurrentQuestion();
    }

    // --- Passage Rendering & Interactive Gameplay ---
    function cancelPendingCheck() {
        if (checkTimer) {
            clearTimeout(checkTimer);
            checkTimer = null;
        }
    }

    function syncAdvanceButton(isDone) {
        var btn = $('skipBtn');
        var label = $('skipBtnLabel');
        if (!btn || !label) return;
        label.textContent = isDone ? 'Next' : 'Skip';
        setSlotIcon('skipIconSlot', isDone ? 'arrow-right' : 'skip-forward', 'w-4 h-4');
        btn.className = isDone
            ? 'btn-chunky bg-green text-on-green rounded-xl px-4 py-2 text-xs sm:text-sm flex items-center gap-1.5'
            : 'btn-chunky bg-blue text-on-blue rounded-xl px-4 py-2 text-xs sm:text-sm flex items-center gap-1.5';
    }

    function loadQuestion(explicitIndex) {
        cancelPendingCheck();
        stopSpeaking();
        var container = $('sentenceContainer');
        if (!container) return;

        if (state.questions.length === 0) {
            state.orderQueue = [];
            state.queuePos = 0;
            container.className = 'font-body font-bold text-ink w-full text-xl sm:text-2xl text-center';
            container.innerHTML =
                '<div class="flex flex-col items-center gap-3 py-6">' +
                    '<p class="text-orange-ink">No passages yet. Open Passage Setup to add sentences or pick a Starter Pack!</p>' +
                    '<button type="button" onclick="App.openManageModal()" class="btn-chunky bg-orange text-on-orange rounded-xl px-4 py-2 text-sm flex items-center gap-1.5">' +
                        '<i data-lucide="sliders-horizontal" class="w-4 h-4"></i><span>Open Setup</span>' +
                    '</button>' +
                '</div>';
            refreshIcons(container);
            if ($('progressBadge')) $('progressBadge').textContent = '0 / 0';
            if ($('blankStatusText')) $('blankStatusText').textContent = '0 / 0 Blanks Solved';
            if ($('passageTitleBadge')) $('passageTitleBadge').classList.add('is-hidden');
            renderPassageDots();
            renderWordBank(true);
            syncAdvanceButton(false);
            return;
        }

        if (state.orderQueue.length === 0) rebuildOrderQueue(false);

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
        cancelPendingCheck();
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
        cancelPendingCheck();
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

    function resetCurrentPassage() {
        if (state.questions.length === 0) return;
        cancelPendingCheck();
        stopSpeaking();
        delete state.passageOutcomes[state.currentQuestionIndex];
        renderCurrentQuestion();
        Sfx.play('click');
        showToast('Passage cleared — ready to try again!', 'rotate-ccw');
    }

    function getAcceptedAnswers(token) {
        if (!token) return [];
        var list = [String(token.text || '').trim().toLowerCase()];
        if (Array.isArray(token.accepted)) {
            for (var i = 0; i < token.accepted.length; i++) {
                var clean = String(token.accepted[i] || '').trim().toLowerCase();
                if (clean && list.indexOf(clean) === -1) list.push(clean);
            }
        }
        return list.filter(Boolean);
    }

    function renderCurrentQuestion() {
        cancelPendingCheck();
        var container = $('sentenceContainer');
        var currentQ = state.questions[state.currentQuestionIndex];
        if (!container || !currentQ) return;

        state.roundAwarded = false;
        state.currentHintsUsed = 0;
        state.focusedInputIndex = null;
        lastWordBankSignature = '';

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
        for (var i = 0; i < currentQ.tokens.length; i++) {
            var t = currentQ.tokens[i];
            if (t.type === 'word' && t.isBlank) {
                var hasClue = state.showClues && Boolean(t.clue);
                var placeholder = hasClue ? escapeHTML(t.clue) : (isTap ? 'Tap chip' : '...');
                var titleAttr = hasClue ? ' title="Clue: ' + escapeHTML(t.clue) + '"' : '';
                var chWidth = Math.max(8, Math.min(18, t.text.length + 3));
                htmlParts.push(
                    '<input type="text" class="blank-input answer-input' + (isTap ? ' is-tap-mode' : '') + '" data-index="' + i + '" ' +
                    (isTap ? 'readonly ' : '') +
                    'style="width:' + chWidth + 'ch;" placeholder="' + placeholder + '"' + titleAttr + ' autocomplete="off" spellcheck="false" />'
                );
            } else {
                htmlParts.push(escapeHTML(t.text));
            }
        }

        container.innerHTML = htmlParts.join('');
        applySentenceFontClass();
        updateBlankStatus();
        renderPassageDots();
        renderWordBank(true);
        syncAdvanceButton(false);

        if (isTap) {
            var firstInput = container.querySelector('.answer-input');
            if (firstInput) {
                state.focusedInputIndex = Number(firstInput.getAttribute('data-index'));
                syncTapTargetHighlight();
            }
        } else {
            setTimeout(function () {
                var first = container.querySelector('.answer-input');
                if (first && typeof first.focus === 'function' && !isManageModalOpen()) {
                    first.focus();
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
        for (var i = 0; i < inputs.length; i++) {
            var inp = inputs[i];
            var idx = Number(inp.getAttribute('data-index'));
            inp.classList.toggle('is-tap-target', isTap && !inp.disabled && idx === state.focusedInputIndex);
        }
    }

    function updateBlankStatus(statusOverride) {
        var el = $('blankStatusText');
        if (!el) return;
        if (statusOverride) {
            el.textContent = statusOverride;
            return;
        }
        var inputs = getBlankInputs();
        var solved = 0;
        for (var i = 0; i < inputs.length; i++) {
            if (inputs[i].classList.contains('is-correct')) solved++;
        }
        el.textContent = solved + ' / ' + inputs.length + ' Blanks Solved';
    }

    function triggerShakeBatch(elements) {
        if (!elements || elements.length === 0) return;
        for (var i = 0; i < elements.length; i++) {
            elements[i].classList.remove('is-wrong');
        }
        // Single layout read to restart CSS keyframe animation across all wrong blanks at once
        void elements[0].offsetWidth;
        for (var j = 0; j < elements.length; j++) {
            elements[j].classList.add('is-wrong');
        }
    }

    function renderWordBank(force) {
        var chipsContainer = $('wordBankChips');
        if (!chipsContainer) return;
        var currentQ = state.questions[state.currentQuestionIndex];
        if (!currentQ) {
            chipsContainer.innerHTML = '';
            lastWordBankSignature = '';
            return;
        }

        var inputs = getBlankInputs();
        var solvedCounts = Object.create(null);
        for (var i = 0; i < inputs.length; i++) {
            if (inputs[i].classList.contains('is-correct')) {
                var tok = currentQ.tokens[Number(inputs[i].getAttribute('data-index'))];
                if (tok) {
                    var key = tok.text.toLowerCase();
                    solvedCounts[key] = (solvedCounts[key] || 0) + 1;
                }
            }
        }

        var blanks = [];
        for (var t = 0; t < currentQ.tokens.length; t++) {
            var itemTok = currentQ.tokens[t];
            if (itemTok.type === 'word' && itemTok.isBlank) {
                blanks.push({ text: itemTok.text, index: t });
            }
        }
        blanks.sort(function (a, b) {
            var cmp = a.text.toLowerCase().localeCompare(b.text.toLowerCase());
            return cmp !== 0 ? cmp : a.index - b.index;
        });

        var sigParts = [String(state.currentQuestionIndex)];
        var usedTrack = Object.create(null);
        for (var b = 0; b < blanks.length; b++) {
            var lower = blanks[b].text.toLowerCase();
            usedTrack[lower] = (usedTrack[lower] || 0) + 1;
            var isUsed = (solvedCounts[lower] || 0) >= usedTrack[lower];
            blanks[b].isUsed = isUsed;
            sigParts.push(blanks[b].text + ':' + (isUsed ? '1' : '0'));
        }
        var sig = sigParts.join('|');
        if (!force && sig === lastWordBankSignature) return;
        lastWordBankSignature = sig;

        var frag = document.createDocumentFragment();
        for (var c = 0; c < blanks.length; c++) {
            var item = blanks[c];
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'word-bank-chip' + (item.isUsed ? ' is-used' : '');
            btn.disabled = item.isUsed;
            btn.draggable = !item.isUsed;
            btn.textContent = item.text;
            btn.setAttribute('data-word', item.text);
            frag.appendChild(btn);
        }
        chipsContainer.replaceChildren(frag);
    }

    function fillBlankFromBank(word, explicitTarget) {
        var inputs = getBlankInputs();
        var target = (explicitTarget && !explicitTarget.disabled)
            ? explicitTarget
            : inputs.find(function (inp) {
                return !inp.disabled && Number(inp.getAttribute('data-index')) === state.focusedInputIndex;
            }) || inputs.find(function (inp) {
                return !inp.disabled;
            });
        if (!target) return;

        target.value = word;
        checkAnswer(false);

        if (!target.disabled) {
            Sfx.play('wrong');
            triggerShakeBatch([target]);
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
        var wrongToShake = [];

        for (var i = 0; i < inputs.length; i++) {
            var inputEl = inputs[i];
            var tokenIndex = Number(inputEl.getAttribute('data-index'));
            var token = currentQ.tokens[tokenIndex];
            if (!token) continue;

            if (inputEl.classList.contains('is-revealed')) {
                anyRevealed = true;
                allCorrect = false;
                continue;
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
                if (explicitCheck) wrongToShake.push(inputEl);
                else inputEl.classList.remove('is-wrong');
            }
        }

        if (wrongToShake.length > 0) triggerShakeBatch(wrongToShake);

        updateBlankStatus();
        renderWordBank(false);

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
            updateBlankStatus('All Blanks Solved!');
            syncAdvanceButton(true);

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
        while (
            revealLen <= cur.length &&
            revealLen <= full.length &&
            cur.slice(0, revealLen).toLowerCase() === full.slice(0, revealLen).toLowerCase()
        ) {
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
        cancelPendingCheck();
        var currentQ = state.questions[state.currentQuestionIndex];
        var inputs = getBlankInputs();
        if (!currentQ || inputs.length === 0) return;

        for (var i = 0; i < inputs.length; i++) {
            var inp = inputs[i];
            if (inp.classList.contains('is-correct')) continue;
            var tok = currentQ.tokens[Number(inp.getAttribute('data-index'))];
            if (!tok) continue;
            inp.value = tok.text;
            inp.disabled = true;
            inp.classList.remove('is-wrong', 'is-tap-target');
            inp.classList.add('is-revealed');
            if (Array.isArray(tok.accepted) && tok.accepted.length > 0) {
                inp.setAttribute('title', 'Also accepts: ' + tok.accepted.join(', '));
            }
        }
        state.roundAwarded = true;
        state.passageOutcomes[state.currentQuestionIndex] = 'revealed';
        renderPassageDots();
        updateBlankStatus('Revealed — Ready for Next');
        syncAdvanceButton(true);
        Sfx.play('wrong');
        showToast('Answers revealed for review', 'eye');
    }

    // --- Passage Read-Aloud (Web Speech API) ---
    function stopSpeaking() {
        state.isSpeaking = false;
        if (window.speechSynthesis && typeof window.speechSynthesis.cancel === 'function') {
            try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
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
            showToast('Read-aloud is unavailable in this browser', 'volume-x');
            return;
        }

        var inputs = getBlankInputs();
        var inputMap = Object.create(null);
        for (var i = 0; i < inputs.length; i++) {
            inputMap[Number(inputs[i].getAttribute('data-index'))] = inputs[i];
        }

        var parts = [];
        for (var t = 0; t < currentQ.tokens.length; t++) {
            var tok = currentQ.tokens[t];
            if (tok.type === 'word' && tok.isBlank) {
                var el = inputMap[t];
                if (el && (el.classList.contains('is-correct') || el.classList.contains('is-revealed'))) {
                    parts.push(el.value || tok.text);
                } else {
                    parts.push(' ... blank ... ');
                }
            } else {
                parts.push(tok.text);
            }
        }

        try {
            window.speechSynthesis.cancel();
            var utter = new window.SpeechSynthesisUtterance(parts.join(''));
            utter.lang = 'en-US';
            utter.rate = 0.94;
            state.isSpeaking = true;
            setSlotIcon('listenIconSlot', 'square', 'w-4 h-4 text-pink');
            if ($('listenBtnLabel')) $('listenBtnLabel').textContent = 'Stop Audio';
            utter.onend = stopSpeaking;
            utter.onerror = stopSpeaking;
            window.speechSynthesis.speak(utter);
        } catch (e) {
            stopSpeaking();
            showToast('Read-aloud is unavailable in this browser', 'volume-x');
        }
    }

    // --- Round Complete & Confirm Modals ---
    function getMissedPassageIndices() {
        var missed = [];
        for (var i = 0; i < state.orderQueue.length; i++) {
            var qIdx = state.orderQueue[i];
            if (state.passageOutcomes[qIdx] !== 'solved') missed.push(qIdx);
        }
        return missed;
    }

    function openRoundCompleteModal() {
        var isFinal = state.orderQueue.length > 0 && state.queuePos === state.orderQueue.length - 1;
        if ($('roundModalTitle')) $('roundModalTitle').textContent = isFinal ? 'Set Complete!' : 'Great Job!';
        if ($('roundModalMessage')) {
            $('roundModalMessage').textContent = isFinal
                ? 'You completed all ' + state.orderQueue.length + ' passages in this set!'
                : 'Every blank in this passage was solved accurately.';
        }
        if ($('roundModalActionLabel')) $('roundModalActionLabel').textContent = isFinal ? 'Play Again' : 'Next Passage';

        var summaryGrid = $('setSummaryGrid');
        var teamStandings = $('setTeamStandings');
        var reviewBtn = $('reviewMissedBtn');

        if (summaryGrid) {
            if (isFinal) {
                var solvedCount = 0;
                for (var i = 0; i < state.orderQueue.length; i++) {
                    if (state.passageOutcomes[state.orderQueue[i]] === 'solved') solvedCount++;
                }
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
            reviewBtn.classList.toggle('is-hidden', !(isFinal && getMissedPassageIndices().length > 0));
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

    // --- Starter Packs & Guided Bulk Import ---
    function renderPresets() {
        var container = $('presetChips');
        if (!container) return;
        var frag = document.createDocumentFragment();
        for (var i = 0; i < PRESETS.length; i++) {
            var preset = PRESETS[i];
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'preset-chip-btn';
            btn.textContent = preset.label;
            btn.setAttribute('data-preset-id', preset.id);
            frag.appendChild(btn);
        }
        container.replaceChildren(frag);
        state.presetsRendered = true;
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

        for (var i = 0; i < rawBlocks.length; i++) {
            var blk = rawBlocks[i];
            var joined = blk.lines.join('\n').trim();
            if (!joined) continue;
            if (!blk.hasExplicitTitle && BLANK_LINE_TEST_RE.test(joined)) {
                var paras = joined.split(BLANK_LINE_SPLIT_RE);
                for (var p = 0; p < paras.length; p++) {
                    var trimmed = paras[p].trim();
                    if (trimmed) expanded.push({ title: '', text: trimmed });
                }
            } else {
                expanded.push({ title: blk.title || '', text: joined });
            }
        }

        var items = [];
        var warnings = [];
        var badges = [];

        for (var idx = 0; idx < expanded.length; idx++) {
            var entry = expanded[idx];
            var q = makePassageFromBracketText(entry.text, entry.title);
            if (!q.rawText.trim()) continue;
            var blanks = countBlanks(q);
            if (blanks === 0) {
                warnings.push('Passage #' + (idx + 1) + (entry.title ? ' (' + entry.title + ')' : '') + ' has no [blank] brackets and was skipped.');
                continue;
            }
            items.push(q);
            badges.push({
                label: entry.title || q.rawText.slice(0, 28) + (q.rawText.length > 28 ? '...' : ''),
                meta: blanks + (blanks === 1 ? ' blank' : ' blanks'),
                tone: 'blue',
                title: q.rawText
            });
        }

        return { items: items, warnings: warnings, badges: badges };
    }

    function initBulkImport() {
        if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.create !== 'function') return;
        bulkImportModal = window.KlassKitBulkImport.create({
            id: 'fill-it-bulk-import',
            title: 'Paste Passages',
            subtitle: 'Mark blanks with [word], [answer|clue], or [ans1/ans2|clue]',
            accentColor: 'blue',
            unitLabel: 'passage',
            unitLabelPlural: 'passages',
            guideItems: [
                { label: 'Simple Blank', syntax: 'The cat [slept] on the sofa.', color: 'blue', desc: 'Turns "slept" into a blank.' },
                { label: 'With Clue', syntax: 'She [went|past of go] home.', color: 'orange', desc: 'Shows clue inside the blank box.' },
                { label: 'Extra Answers', syntax: 'They [went/walked|moved] fast.', color: 'green', desc: 'Accepts either "went" or "walked".' },
                { label: 'Separate Passages', syntax: '## Title\nText...\n---\nNext...', color: 'pink', desc: 'Use ## Title, ---, or blank lines.' }
            ],
            tips: [
                'Ask an AI: "Write 4 short A2 fill-in-the-blank passages separated by --- with [answer|clue] brackets."'
            ],
            placeholder: '## Morning Routine\nEvery day I [wake|get out of bed] at 6 AM and [brush/clean|wash teeth] my teeth.\n---\n## Weekend Trip\nWe [went/traveled|go] to the mountains [by|transport] train.',
            template: '## Passage Title\nWrite your sentence here with [answer|short clue] and optional [variant1/variant2|clue] blanks.\n\n---\n\n## Second Passage\nSeparate each passage with --- or a blank line, and put [blanks] in square brackets.',
            sample: '## Rainforests\nTropical rainforests [cover|spread over] less than ten percent of Earth, yet they [provide/give|supply] clean oxygen for millions of species.\n---\n## School Science Fair\nYesterday Maya [built|past of build] a solar car and [won|past of win] the first prize!',
            options: [
                { id: 'replaceExisting', label: 'Replace current passages (uncheck to add to end)', defaultChecked: true }
            ],
            parse: parseBulkClozeText,
            onImport: function (result, opts) {
                var imported = result.items || [];
                if (imported.length === 0) return false;
                state.editorQuestions = (opts && opts.replaceExisting)
                    ? imported
                    : state.editorQuestions.concat(imported);
                markWorkspaceDirty();
                renderEditorList();
                showToast('Added ' + imported.length + ' passage' + (imported.length === 1 ? '' : 's') + '! Click Save Changes to play.', 'circle-check');
                return true;
            }
        });
    }

    function openBulkImport() {
        if (!bulkImportModal) initBulkImport();
        if (bulkImportModal) bulkImportModal.open();
    }

    // --- Passage Setup Modal & Delegated Editor ---
    function openManageModal() {
        state.editorQuestions = cloneQuestions(state.questions);
        if (!state.presetsRendered) renderPresets();
        renderEditorList();
        var modal = $('manageModal');
        if (modal) modal.classList.add('open');
    }

    function closeManageModal() {
        var modal = $('manageModal');
        if (modal) modal.classList.remove('open');
        // Discard unsaved edits cleanly without marking workspace dirty
        state.editorQuestions = cloneQuestions(state.questions);
    }

    function buildRowTokensHTML(q, rowIndex) {
        var parts = [];
        for (var tIndex = 0; tIndex < q.tokens.length; tIndex++) {
            var t = q.tokens[tIndex];
            if (t.type === 'word') {
                var altsValue = Array.isArray(t.accepted) ? t.accepted.join('/') : '';
                parts.push(
                    '<div class="inline-flex flex-col items-center align-top m-1">' +
                        '<button type="button" data-ed-action="toggle-blank" data-row="' + rowIndex + '" data-tok="' + tIndex + '" class="token word ' + (t.isBlank ? 'is-blank' : '') + '">' +
                            escapeHTML(t.text) +
                        '</button>' +
                        (t.isBlank
                            ? '<input type="text" class="clue-mini-input" data-ed-input="clue" data-row="' + rowIndex + '" data-tok="' + tIndex + '" placeholder="Clue (optional)" value="' + escapeHTML(t.clue || '') + '" />' +
                              '<input type="text" class="clue-mini-input" data-ed-input="alts" data-row="' + rowIndex + '" data-tok="' + tIndex + '" placeholder="Also accept: a/b" value="' + escapeHTML(altsValue) + '" />'
                            : '') +
                    '</div>'
                );
            } else {
                parts.push('<span class="token ' + escapeHTML(t.type) + '">' + escapeHTML(t.text).replace(/ /g, '&nbsp;') + '</span>');
            }
        }
        return parts.join('');
    }

    function refreshEditorRowTokens(qIndex) {
        var q = state.editorQuestions[qIndex];
        if (!q) return;
        var tokenBox = document.getElementById('rowTokens-' + qIndex);
        if (tokenBox) {
            tokenBox.innerHTML = buildRowTokensHTML(q, qIndex);
        } else {
            renderEditorList();
            return;
        }
        var count = countBlanks(q);
        var countEl = document.getElementById('rowBlankCount-' + qIndex);
        if (countEl) countEl.textContent = count + (count === 1 ? ' Blank' : ' Blanks');
        var rowCard = document.getElementById('editorRow-' + qIndex);
        if (rowCard) rowCard.classList.toggle('editor-row-invalid', count === 0 || !q.rawText.trim());
    }

    function renderEditorList() {
        var listContainer = $('editorList');
        if (!listContainer) return;

        if (state.editorQuestions.length === 0) {
            listContainer.innerHTML =
                '<div class="rounded-2xl border-2 border-dashed border-line-muted p-8 text-center font-bold text-ink-muted">' +
                    'No passages yet. Click Add Passage, pick a Starter Pack above, or use Paste List!' +
                '</div>';
            return;
        }

        var lastIdx = state.editorQuestions.length - 1;
        var html = [];
        for (var index = 0; index < state.editorQuestions.length; index++) {
            var q = state.editorQuestions[index];
            var blankCount = countBlanks(q);
            var isInvalid = blankCount === 0 || !String(q.rawText || '').trim();
            html.push(
                '<div id="editorRow-' + index + '" class="bg-card border-3 border-line rounded-2xl p-4 shadow-hard-sm space-y-3' + (isInvalid ? ' editor-row-invalid' : '') + '">' +
                    '<div class="flex flex-wrap items-center justify-between gap-2">' +
                        '<div class="flex items-center gap-2 flex-1 min-w-0">' +
                            '<span class="sticker bg-blue text-on-blue px-2.5 py-0.5 rounded-lg text-xs uppercase shrink-0">#' + (index + 1) + ' · <span id="rowBlankCount-' + index + '">' + blankCount + (blankCount === 1 ? ' Blank' : ' Blanks') + '</span></span>' +
                            '<input type="text" placeholder="Optional Title..." value="' + escapeHTML(q.title || '') + '" data-ed-input="title" data-row="' + index + '" ' +
                                'class="px-2.5 py-1 text-xs font-bold rounded-lg border-2 border-line-muted bg-canvas text-ink min-w-[120px] max-w-[220px] flex-1" />' +
                        '</div>' +
                        '<div class="flex items-center gap-1 flex-wrap shrink-0">' +
                            '<button type="button" class="editor-mini-btn" data-ed-action="move-up" data-row="' + index + '" title="Move up"' + (index === 0 ? ' disabled' : '') + '><i data-lucide="arrow-up" class="w-3.5 h-3.5"></i></button>' +
                            '<button type="button" class="editor-mini-btn" data-ed-action="move-down" data-row="' + index + '" title="Move down"' + (index === lastIdx ? ' disabled' : '') + '><i data-lucide="arrow-down" class="w-3.5 h-3.5"></i></button>' +
                            '<button type="button" class="editor-mini-btn" data-ed-action="duplicate" data-row="' + index + '" title="Duplicate passage"><i data-lucide="copy" class="w-3.5 h-3.5"></i></button>' +
                            '<button type="button" class="btn-chunky bg-pink text-on-pink rounded-xl px-2.5 py-1 text-xs flex items-center gap-1" data-ed-action="delete" data-row="' + index + '" title="Delete passage">' +
                                '<i data-lucide="trash-2" class="w-3.5 h-3.5"></i><span>Delete</span>' +
                            '</button>' +
                        '</div>' +
                    '</div>' +
                    '<div>' +
                        '<label class="block text-[11px] font-heading font-bold uppercase tracking-wider text-ink-muted mb-1">Paragraph / Sentence</label>' +
                        '<textarea rows="2" data-ed-input="text" data-row="' + index + '" class="w-full p-3 font-body font-bold border-2 border-line rounded-xl bg-canvas text-ink resize-y">' + escapeHTML(q.rawText) + '</textarea>' +
                    '</div>' +
                    '<div>' +
                        '<div class="flex flex-wrap items-center justify-between gap-2 mb-1">' +
                            '<span class="text-[11px] font-heading font-bold uppercase tracking-wider text-ink-muted">Click words to make blanks</span>' +
                            '<div class="flex items-center gap-1">' +
                                '<button type="button" class="editor-mini-btn" data-ed-action="auto-blank" data-row="' + index + '" title="Automatically blank every 5th word">Every 5th Word</button>' +
                                '<button type="button" class="editor-mini-btn" data-ed-action="clear-blanks" data-row="' + index + '" title="Clear all blanks in this passage">Clear Blanks</button>' +
                            '</div>' +
                        '</div>' +
                        '<div id="rowTokens-' + index + '" class="flex flex-wrap items-start bg-canvas p-3 border-2 border-line rounded-xl min-h-[56px]">' +
                            buildRowTokensHTML(q, index) +
                        '</div>' +
                    '</div>' +
                '</div>'
            );
        }

        listContainer.innerHTML = html.join('');
        refreshIcons(listContainer);
    }

    function updateRowTitle(qIndex, newTitle) {
        if (!state.editorQuestions[qIndex]) return;
        state.editorQuestions[qIndex].title = String(newTitle || '');
        markWorkspaceDirty();
    }

    function updateRowText(qIndex, newText) {
        var q = state.editorQuestions[qIndex];
        if (!q || q.rawText === newText) return;

        // O(1) Map lookup to preserve existing clues & accepted alternatives by word
        var savedBlanks = new Map();
        for (var i = 0; i < q.tokens.length; i++) {
            var oldTok = q.tokens[i];
            if (oldTok.type === 'word' && oldTok.isBlank) {
                var key = oldTok.text.toLowerCase();
                if (!savedBlanks.has(key)) savedBlanks.set(key, []);
                savedBlanks.get(key).push({ clue: oldTok.clue, accepted: oldTok.accepted });
            }
        }

        q.rawText = newText;
        q.tokens = tokenizeText(newText);

        for (var j = 0; j < q.tokens.length; j++) {
            var tok = q.tokens[j];
            if (tok.type === 'word') {
                var bucket = savedBlanks.get(tok.text.toLowerCase());
                if (bucket && bucket.length > 0) {
                    var meta = bucket.shift();
                    tok.isBlank = true;
                    tok.clue = meta.clue;
                    if (Array.isArray(meta.accepted)) tok.accepted = meta.accepted;
                }
            }
        }

        markWorkspaceDirty();
        refreshEditorRowTokens(qIndex);
    }

    function toggleTokenBlank(qIndex, tIndex) {
        var q = state.editorQuestions[qIndex];
        if (!q || !q.tokens[tIndex]) return;
        q.tokens[tIndex].isBlank = !q.tokens[tIndex].isBlank;
        markWorkspaceDirty();
        refreshEditorRowTokens(qIndex);
    }

    function autoBlankRow(qIndex) {
        var q = state.editorQuestions[qIndex];
        if (!q) return;
        var wordSeen = 0;
        var blanked = 0;
        for (var i = 0; i < q.tokens.length; i++) {
            var tok = q.tokens[i];
            if (tok.type === 'word') {
                wordSeen++;
                // Blank every 5th word of length >= 3; keep short words readable
                var makeBlank = (wordSeen % 5 === 0) && tok.text.length >= 3;
                tok.isBlank = makeBlank;
                if (makeBlank) blanked++;
            }
        }
        // Guarantee at least one blank if passage is short
        if (blanked === 0) {
            for (var j = q.tokens.length - 1; j >= 0; j--) {
                if (q.tokens[j].type === 'word') {
                    q.tokens[j].isBlank = true;
                    blanked = 1;
                    break;
                }
            }
        }
        markWorkspaceDirty();
        refreshEditorRowTokens(qIndex);
        showToast('Marked ' + blanked + ' blank' + (blanked === 1 ? '' : 's') + ' automatically', 'sparkles');
    }

    function clearRowBlanks(qIndex) {
        var q = state.editorQuestions[qIndex];
        if (!q) return;
        for (var i = 0; i < q.tokens.length; i++) {
            q.tokens[i].isBlank = false;
        }
        markWorkspaceDirty();
        refreshEditorRowTokens(qIndex);
    }

    function updateTokenClue(qIndex, tIndex, newClue) {
        var tok = state.editorQuestions[qIndex] && state.editorQuestions[qIndex].tokens[tIndex];
        if (!tok) return;
        tok.clue = newClue;
        markWorkspaceDirty();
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
        state.editorQuestions.push({ rawText: sample, tokens: tokenizeText(sample) });
        renderEditorList();
        markWorkspaceDirty();
        var listContainer = $('editorList');
        if (listContainer) {
            requestAnimationFrame(function () {
                listContainer.scrollTop = listContainer.scrollHeight;
            });
        }
    }

    function duplicateRow(index) {
        var q = state.editorQuestions[index];
        if (!q) return;
        state.editorQuestions.splice(index + 1, 0, JSON.parse(JSON.stringify(q)));
        renderEditorList();
        markWorkspaceDirty();
        showToast('Passage duplicated', 'copy');
    }

    function moveRow(index, delta) {
        var target = index + delta;
        if (target < 0 || target >= state.editorQuestions.length) return;
        var temp = state.editorQuestions[index];
        state.editorQuestions[index] = state.editorQuestions[target];
        state.editorQuestions[target] = temp;
        renderEditorList();
        markWorkspaceDirty();
    }

    function deleteRow(index) {
        state.editorQuestions.splice(index, 1);
        renderEditorList();
        markWorkspaceDirty();
    }

    function saveAllQuestions() {
        var invalidIndex = -1;
        for (var i = 0; i < state.editorQuestions.length; i++) {
            var q = state.editorQuestions[i];
            if (!q.rawText || !q.rawText.trim() || countBlanks(q) === 0) {
                invalidIndex = i;
                break;
            }
        }

        if (invalidIndex !== -1) {
            var rowEl = document.getElementById('editorRow-' + invalidIndex);
            if (rowEl && typeof rowEl.scrollIntoView === 'function') {
                rowEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            showToast('Passage #' + (invalidIndex + 1) + ' needs text and at least one blank word', 'triangle-alert');
            return;
        }

        state.questions = cloneQuestions(state.editorQuestions);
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
            title: 'Start Fresh?',
            message: 'Restore the starter passages and reset your score to 0? This cannot be undone.',
            icon: 'rotate-ccw',
            confirmLabel: 'Start Fresh',
            onConfirm: function () {
                try {
                    localStorage.removeItem(QUESTIONS_KEY);
                    localStorage.removeItem(SCORE_KEY);
                } catch (e) { /* ignore */ }
                state.questions = buildDefaultQuestions();
                resetSessionMetrics();
                rebuildOrderQueue(false);
                state.editorQuestions = cloneQuestions(state.questions);
                state.score = 0;
                persistLocalQuestions();
                updateScoreUI();
                renderQuestionAtIndex(state.orderQueue[0] || 0);
                markWorkspaceDirty();
                syncToCloud();
                closeManageModal();
                showToast('Starter passages restored', 'rotate-ccw');
            }
        });
    }

    // --- Backup Save / Load (.json) ---
    function exportJSON() {
        if (state.questions.length === 0) {
            showToast('No passages available to save', 'triangle-alert');
            return;
        }
        var dataStr = JSON.stringify(state.questions, null, 2);
        var blob = new Blob([dataStr], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'fill_it_passages_backup.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('Backup file saved (.json)', 'download');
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
                        showToast('Could not read a passage inside this backup file', 'triangle-alert');
                        return;
                    }
                    migrated.push(item);
                }
                state.questions = migrated;
                resetSessionMetrics();
                rebuildOrderQueue(false);
                state.editorQuestions = cloneQuestions(migrated);
                persistLocalQuestions();
                markWorkspaceDirty();
                syncToCloud();
                if (isManageModalOpen()) renderEditorList();
                renderQuestionAtIndex(state.orderQueue[0] || 0);
                showToast('Loaded ' + migrated.length + ' passages!', 'circle-check');
            } catch (err) {
                showToast('Could not open this backup file', 'circle-x');
            } finally {
                if (input) input.value = '';
            }
        };
        reader.readAsText(file);
    }

    // --- Event Delegation & Global Shortcuts ---
    function isAnyModalOpen() {
        return Boolean(document.querySelector(MODAL_OPEN_SELECTOR));
    }

    function bindDelegatedEvents() {
        // Passage stepper dots
        var dots = $('passageDots');
        if (dots) {
            dots.addEventListener('click', function (e) {
                var btn = e.target.closest('.passage-dot');
                if (btn) jumpToPassage(Number(btn.getAttribute('data-pos')));
            });
        }

        // Team scoreboard cards
        var teamsList = $('teamCardsList');
        if (teamsList) {
            teamsList.addEventListener('click', function (e) {
                var actionBtn = e.target.closest('[data-team-action]');
                if (actionBtn) {
                    e.stopPropagation();
                    var action = actionBtn.getAttribute('data-team-action');
                    var idx = Number(actionBtn.getAttribute('data-team-idx'));
                    if (action === 'rename') renameTeam(idx);
                    else if (action === 'score') adjustTeamScore(idx, Number(actionBtn.getAttribute('data-adj')));
                    return;
                }
                var card = e.target.closest('[data-team-idx]');
                if (card) selectTeam(Number(card.getAttribute('data-team-idx')));
            });
        }

        // Word Bank chips (click + drag)
        var bank = $('wordBankChips');
        if (bank) {
            bank.addEventListener('click', function (e) {
                var chip = e.target.closest('.word-bank-chip');
                if (chip && !chip.disabled) {
                    fillBlankFromBank(chip.getAttribute('data-word') || chip.textContent);
                }
            });
            bank.addEventListener('dragstart', function (e) {
                var chip = e.target.closest('.word-bank-chip');
                if (!chip || chip.disabled) return;
                var word = chip.getAttribute('data-word') || chip.textContent;
                state.draggedWord = word;
                chip.classList.add('is-dragging');
                if (e.dataTransfer) {
                    e.dataTransfer.setData('text/plain', word);
                    e.dataTransfer.effectAllowed = 'copy';
                }
            });
            bank.addEventListener('dragend', function (e) {
                var chip = e.target.closest('.word-bank-chip');
                if (chip) chip.classList.remove('is-dragging');
                state.draggedWord = null;
                var overs = document.querySelectorAll('.blank-input.is-drag-over');
                for (var i = 0; i < overs.length; i++) overs[i].classList.remove('is-drag-over');
            });
        }

        // Sentence stage blanks (focus, tap, typing, drop)
        var stage = $('sentenceContainer');
        if (stage) {
            stage.addEventListener('focusin', function (e) {
                if (e.target.classList && e.target.classList.contains('answer-input')) {
                    state.focusedInputIndex = Number(e.target.getAttribute('data-index'));
                    syncTapTargetHighlight();
                }
            });
            stage.addEventListener('click', function (e) {
                var inputEl = e.target.closest('.answer-input');
                if (!inputEl) return;
                if (state.playMode === 'tap' && !inputEl.disabled) {
                    state.focusedInputIndex = Number(inputEl.getAttribute('data-index'));
                    inputEl.classList.remove('is-wrong');
                    syncTapTargetHighlight();
                }
            });
            stage.addEventListener('input', function (e) {
                if (e.target.classList && e.target.classList.contains('answer-input')) {
                    cancelPendingCheck();
                    checkTimer = setTimeout(function () {
                        checkTimer = null;
                        checkAnswer(false);
                    }, 140);
                }
            });
            stage.addEventListener('dragover', function (e) {
                var inputEl = e.target.closest('.answer-input');
                if (!inputEl || inputEl.disabled) return;
                e.preventDefault();
                if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
                inputEl.classList.add('is-drag-over');
            });
            stage.addEventListener('dragleave', function (e) {
                var inputEl = e.target.closest('.answer-input');
                if (inputEl) inputEl.classList.remove('is-drag-over');
            });
            stage.addEventListener('drop', function (e) {
                var inputEl = e.target.closest('.answer-input');
                if (!inputEl || inputEl.disabled) return;
                e.preventDefault();
                inputEl.classList.remove('is-drag-over');
                var word = (e.dataTransfer && e.dataTransfer.getData('text/plain')) || state.draggedWord;
                state.draggedWord = null;
                if (word) {
                    state.focusedInputIndex = Number(inputEl.getAttribute('data-index'));
                    fillBlankFromBank(word, inputEl);
                }
            });
        }

        // Starter pack chips
        var presets = $('presetChips');
        if (presets) {
            presets.addEventListener('click', function (e) {
                var btn = e.target.closest('[data-preset-id]');
                if (btn) loadPreset(btn.getAttribute('data-preset-id'));
            });
        }

        // Passage editor list
        var editorList = $('editorList');
        if (editorList) {
            editorList.addEventListener('click', function (e) {
                var btn = e.target.closest('[data-ed-action]');
                if (!btn || btn.disabled) return;
                var action = btn.getAttribute('data-ed-action');
                var row = Number(btn.getAttribute('data-row'));
                if (action === 'toggle-blank') toggleTokenBlank(row, Number(btn.getAttribute('data-tok')));
                else if (action === 'auto-blank') autoBlankRow(row);
                else if (action === 'clear-blanks') clearRowBlanks(row);
                else if (action === 'duplicate') duplicateRow(row);
                else if (action === 'move-up') moveRow(row, -1);
                else if (action === 'move-down') moveRow(row, 1);
                else if (action === 'delete') deleteRow(row);
            });
            editorList.addEventListener('input', function (e) {
                var target = e.target;
                var kind = target && target.getAttribute ? target.getAttribute('data-ed-input') : null;
                if (!kind) return;
                var row = Number(target.getAttribute('data-row'));
                if (kind === 'title') updateRowTitle(row, target.value);
                else if (kind === 'text') updateRowText(row, target.value);
                else if (kind === 'clue') updateTokenClue(row, Number(target.getAttribute('data-tok')), target.value);
                else if (kind === 'alts') updateTokenAlts(row, Number(target.getAttribute('data-tok')), target.value);
            });
        }
    }

    function bindGlobalEvents() {
        document.addEventListener('fullscreenchange', syncFullscreenUI);
        window.addEventListener('klasskit:theme-change', syncThemeIcon);

        document.addEventListener('keydown', function (e) {
            if (document.querySelector(SHARED_OVERLAY_OPEN_SELECTOR)) return;

            if (e.key === 'Escape') {
                if ($('confirmModal') && $('confirmModal').classList.contains('open')) {
                    cancelConfirm();
                } else if ($('roundCompleteModal') && $('roundCompleteModal').classList.contains('open')) {
                    closeRoundCompleteModal(true);
                } else if (isManageModalOpen()) {
                    closeManageModal();
                } else if (state.isFullscreenFallback) {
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
                    cancelPendingCheck();
                    checkAnswer(true);
                    return;
                }
                if (!isAnyModalOpen() && state.roundAwarded) {
                    var activeTag = document.activeElement && document.activeElement.tagName;
                    if (!activeTag || activeTag.toUpperCase() === 'BODY') {
                        e.preventDefault();
                        nextQuestion();
                    }
                }
                return;
            }

            if (isAnyModalOpen()) return;
            var active = document.activeElement;
            var tag = active && active.tagName ? active.tagName.toUpperCase() : '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (active && active.isContentEditable)) {
                return;
            }

            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                prevQuestion();
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                nextQuestion();
            } else if (String(e.key || '').toUpperCase() === 'F') {
                e.preventDefault();
                toggleFullscreen();
            }
        });
    }

    // --- Boot ---
    async function init() {
        cacheDom();
        loadPrefs();
        syncThemeIcon();
        syncPreferenceButtons();
        if (state.teamMode) renderTeams();
        bindDelegatedEvents();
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
                } catch (e) { /* ignore */ }
                if (!hasLocalTheme) {
                    var isDark = cloudData.theme === 'dark';
                    document.documentElement.classList.toggle('dark', isDark);
                    writeStorageValue(THEME_KEY, isDark ? 'dark' : 'light');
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
            var parsedQ = readStorageJSON(QUESTIONS_KEY);
            if (Array.isArray(parsedQ)) {
                state.questions = parsedQ.map(migrateOldQuestion).filter(Boolean);
            }
            if (state.questions.length === 0) {
                state.questions = buildDefaultQuestions();
                persistLocalQuestions();
            }
            try {
                var savedScore = localStorage.getItem(SCORE_KEY);
                if (savedScore !== null) state.score = parseInt(savedScore, 10) || 0;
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
        toggleClues: toggleClues,
        adjustFontScale: adjustFontScale,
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
        resetCurrentPassage: resetCurrentPassage,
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
        autoBlankRow: autoBlankRow,
        clearRowBlanks: clearRowBlanks,
        updateTokenClue: updateTokenClue,
        updateTokenAlts: updateTokenAlts,
        addNewRow: addNewRow,
        duplicateRow: duplicateRow,
        moveRow: moveRow,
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
        var IS_SV_PLAYER = new URLSearchParams(location.search).has('player') || new URLSearchParams(location.search).has('sv');
        var bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('fillit-sync') : null;
        if (!bc) return;
        var raf = null;
        function pushSnapshot() {
            if (IS_SV_PLAYER) return;
            var main = document.getElementById('stageMain');
            if (!main) return;
            try {
                bc.postMessage({ type: 'stage-snapshot', html: main.innerHTML });
            } catch (_) {}
        }
        function schedulePush() {
            if (raf) return;
            raf = requestAnimationFrame(function () { raf = null; pushSnapshot(); });
        }
        if (IS_SV_PLAYER) {
            var retryId = null;
            bc.onmessage = function (evt) {
                var d = evt && evt.data;
                if (!d || d.type !== 'stage-snapshot') return;
                if (retryId) { clearInterval(retryId); retryId = null; }
                var main = document.getElementById('stageMain');
                if (main && typeof d.html === 'string') {
                    main.innerHTML = d.html;
                    if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons();
                }
            };
            var ping = function () { try { bc.postMessage({ type: 'player-ready' }); } catch (_) {} };
            ping();
            retryId = setInterval(ping, 700);
        } else {
            bc.onmessage = function (evt) { if (evt.data && evt.data.type === 'player-ready') pushSnapshot(); };
            var main = document.getElementById('stageMain');
            if (main && typeof MutationObserver !== 'undefined') {
                new MutationObserver(schedulePush).observe(main, { childList: true, subtree: true, attributes: true, characterData: true });
            }
            document.querySelector('[data-kk-sv-broadcast]')?.addEventListener('click', function () { setTimeout(pushSnapshot, 250); });
        }
    });
})();
