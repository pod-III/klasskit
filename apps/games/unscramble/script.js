/* ============================================
   UNSCRAMBLE WORD - Classroom Scramble Engine
   KlassKit 1.9.1 Modular Script
   ============================================ */

(function () {
    'use strict';

    var LS_WORDS = 'klasskit_scramble_words';
    var LS_SENTENCES = 'klasskit_scramble_sentences';
    var THEME_KEY = 'theme_unscramble';
    var PREFS_KEY = 'kk_unscramble_prefs_v2';
    var BROADCAST_CHANNEL = 'unscramble-sync';
    var setsLib = null;
    var isHydrating = false;
    var hasLibraryWorkspace = false;
    var pendingWorkspaceMode = null;

    var IS_PLAYER_WINDOW = typeof location !== 'undefined' &&
        typeof location.search === 'string' &&
        new URLSearchParams(location.search).has('player');

    var DEFAULT_WORDS = 'elephant, giraffe, computer, backpack, school, teacher, student, pencil, window, garden';
    var DEFAULT_SENTENCES = 'The car was slightly dented\nI like to play football\nThe cat is sleeping\nWhere is the library\nI am happy today\nCan I help you';

    var PRESETS = {
        word: [
            { name: 'Classroom', text: DEFAULT_WORDS, cls: 'bg-green text-white' },
            { name: 'Animals', text: 'dolphin, kangaroo, penguin, cheetah, butterfly, octopus, Squirrel, Flamingo', cls: 'bg-pink text-white' },
            { name: 'Food & Drink', text: 'pineapple, sandwich, chocolate, spaghetti, pancake, lemonade, strawberry', cls: 'bg-orange text-white' },
            { name: 'Verbs', text: 'explore, imagine, discover, celebrate, practice, organize, whisper', cls: 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white' }
        ],
        sentence: [
            { name: 'Warm-up Mix', text: DEFAULT_SENTENCES, cls: 'bg-green text-white' },
            { name: 'Daily Habits', text: 'She brushes her teeth every morning\nWe walk to school together\nThey always eat dinner at seven', cls: 'bg-pink text-white' },
            { name: 'Questions', text: 'Where did you buy that backpack\nWhat time does the movie start\nCould you open the window please', cls: 'bg-orange text-white' },
            { name: 'Short Phrases', text: 'I am a boy\nLook at the blue sky\nThis book belongs to me', cls: 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white' }
        ]
    };

    var gameData = {
        words: DEFAULT_WORDS,
        sentences: DEFAULT_SENTENCES
    };

    var state = {
        currentMode: 'word',
        orderMode: 'sequential', // 'sequential' | 'shuffled'
        soundEnabled: true,
        items: [],
        currentIndex: 0,
        isRevealed: false,
        currentScrambledKey: '',
        confirmCallback: null,
        toastTimer: null,
        cloudSyncTimer: null,
        broadcastChannel: null,
        audioCtx: null
    };

    // --- Safe DOM & Helper Utilities ---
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

    function refreshIcons() {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }
    }

    function setSlotIcon(slotId, iconName, iconClass) {
        var slot = $(slotId);
        if (!slot) return;
        slot.innerHTML = '<i data-lucide="' + escapeHTML(iconName) + '" class="' + escapeHTML(iconClass || 'w-4 h-4') + '"></i>';
        refreshIcons();
    }

    function readJSONStorage(key, fallback) {
        try {
            var raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) {
            return fallback;
        }
    }

    function showToast(message, iconName) {
        var banner = $('toastBanner');
        var textEl = $('toastText');
        if (!banner || !textEl) return;

        textEl.textContent = message;
        setSlotIcon('toastIconSlot', iconName || 'info', 'w-4 h-4 text-blue');
        banner.classList.add('open');

        if (state.toastTimer) clearTimeout(state.toastTimer);
        state.toastTimer = setTimeout(function () {
            banner.classList.remove('open');
        }, 2500);
    }

    // --- Web Audio SFX Engine (Zero external dependency) ---
    function getAudioCtx() {
        if (state.audioCtx) return state.audioCtx;
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        try {
            state.audioCtx = new Ctx();
            return state.audioCtx;
        } catch (e) {
            return null;
        }
    }

    function playTone(type) {
        if (!state.soundEnabled || IS_PLAYER_WINDOW) return;
        var ctx = getAudioCtx();
        if (!ctx) return;

        try {
            if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
                ctx.resume();
            }
            var now = ctx.currentTime;
            var notes = {
                click: [{ freq: 520, dur: 0.06, delay: 0, wave: 'triangle', vol: 0.08 }],
                flip: [{ freq: 440, dur: 0.07, delay: 0, wave: 'sine', vol: 0.08 }, { freq: 660, dur: 0.09, delay: 0.05, wave: 'sine', vol: 0.09 }],
                reveal: [{ freq: 523.25, dur: 0.1, delay: 0, wave: 'triangle', vol: 0.11 }, { freq: 659.25, dur: 0.12, delay: 0.08, wave: 'triangle', vol: 0.12 }, { freq: 783.99, dur: 0.18, delay: 0.16, wave: 'triangle', vol: 0.12 }],
                win: [
                    { freq: 523.25, dur: 0.12, delay: 0, wave: 'triangle', vol: 0.12 },
                    { freq: 659.25, dur: 0.12, delay: 0.1, wave: 'triangle', vol: 0.12 },
                    { freq: 783.99, dur: 0.12, delay: 0.2, wave: 'triangle', vol: 0.12 },
                    { freq: 1046.5, dur: 0.3, delay: 0.3, wave: 'triangle', vol: 0.14 }
                ],
                error: [{ freq: 240, dur: 0.12, delay: 0, wave: 'sawtooth', vol: 0.06 }, { freq: 190, dur: 0.16, delay: 0.1, wave: 'sawtooth', vol: 0.06 }]
            };

            var seq = notes[type] || notes.click;
            seq.forEach(function (n) {
                var osc = ctx.createOscillator();
                var gain = ctx.createGain();
                osc.type = n.wave;
                osc.frequency.setValueAtTime(n.freq, now + n.delay);
                gain.gain.setValueAtTime(0.001, now + n.delay);
                gain.gain.exponentialRampToValueAtTime(n.vol, now + n.delay + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.001, now + n.delay + n.dur);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + n.delay);
                osc.stop(now + n.delay + n.dur + 0.02);
            });
        } catch (e) {
            // Audio playback unavailable in non-interactive environments
        }
    }

    // --- Theme & Preferences ---
    function savePrefs() {
        try {
            localStorage.setItem(PREFS_KEY, JSON.stringify({
                mode: state.currentMode,
                orderMode: state.orderMode,
                soundEnabled: state.soundEnabled
            }));
        } catch (e) { /* storage quota guard */ }
    }

    function updateThemeUI() {
        var isDark = document.documentElement.classList.contains('dark');
        setSlotIcon('themeToggleIconSlot', isDark ? 'sun' : 'moon', 'w-4 h-4');
        var btn = $('themeToggleBtn');
        if (btn) btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
    }

    function toggleTheme() {
        var nextDark = !document.documentElement.classList.contains('dark');
        document.documentElement.classList.toggle('dark', nextDark);
        try {
            localStorage.setItem(THEME_KEY, nextDark ? 'dark' : 'light');
        } catch (e) { /* ignore */ }
        updateThemeUI();
        playTone('click');
        broadcastState();
    }

    function updateSoundUI() {
        setSlotIcon('soundIconSlot', state.soundEnabled ? 'volume-2' : 'volume-x', 'w-4 h-4');
        var btn = $('soundToggleBtn');
        if (btn) btn.setAttribute('aria-pressed', state.soundEnabled ? 'true' : 'false');
    }

    function toggleSound() {
        state.soundEnabled = !state.soundEnabled;
        updateSoundUI();
        savePrefs();
        if (state.soundEnabled) playTone('click');
        showToast(state.soundEnabled ? 'Sound effects on' : 'Sound effects muted', state.soundEnabled ? 'volume-2' : 'volume-x');
    }

    function updateOrderUI() {
        var isShuffled = state.orderMode === 'shuffled';
        setSlotIcon('orderModeIconSlot', isShuffled ? 'shuffle' : 'list-ordered', 'w-4 h-4 text-orange');
        var lbl = $('orderModeLabel');
        if (lbl) lbl.textContent = isShuffled ? 'Shuffled Order' : 'Sequential';
        var pill = $('orderStatusPill');
        if (pill) pill.textContent = isShuffled ? 'Shuffled Order' : 'Sequential';
    }

    function toggleOrderMode() {
        state.orderMode = state.orderMode === 'sequential' ? 'shuffled' : 'sequential';
        updateOrderUI();
        savePrefs();
        playTone('click');
    }

    // --- Persistence & Cloud Sync ---
    function persistLocalLists() {
        try {
            localStorage.setItem(LS_WORDS, gameData.words);
            localStorage.setItem(LS_SENTENCES, gameData.sentences);
        } catch (e) { /* ignore */ }
    }

    function queueCloudSync() {
        if (IS_PLAYER_WINDOW || setsLib || typeof window.saveProgress !== 'function') return;
        if (state.cloudSyncTimer) clearTimeout(state.cloudSyncTimer);
        state.cloudSyncTimer = setTimeout(function () {
            try {
                window.saveProgress('unscramble', {
                    words: gameData.words,
                    sentences: gameData.sentences
                });
            } catch (e) { /* ignore */ }
        }, 500);
    }

    async function hydrateCloudData() {
        if (IS_PLAYER_WINDOW) return;
        try {
            if (typeof window.requireAuth === 'function') {
                await window.requireAuth();
            }
            if (typeof window.loadProgress === 'function') {
                var cloudData = await window.loadProgress('unscramble');
                if (cloudData && typeof cloudData === 'object') {
                    var changed = false;
                    if (typeof cloudData.words === 'string' && cloudData.words.trim()) {
                        gameData.words = cloudData.words;
                        changed = true;
                    }
                    if (typeof cloudData.sentences === 'string' && cloudData.sentences.trim()) {
                        gameData.sentences = cloudData.sentences;
                        changed = true;
                    }
                    if (changed) {
                        persistLocalLists();
                        var setupPanel = $('setupPanel');
                        var wordInput = $('wordInput');
                        if (setupPanel && !setupPanel.classList.contains('is-hidden') && wordInput) {
                            wordInput.value = state.currentMode === 'word' ? gameData.words : gameData.sentences;
                            updateItemCountBadge();
                        }
                    }
                }
            }
        } catch (e) {
            // Silent offline fallback
        }
    }

    function getWorkspace() {
        var words = gameData.words;
        var sentences = gameData.sentences;
        var setup = $('setupPanel');
        var input = $('wordInput');
        if (setup && !setup.classList.contains('is-hidden') && input) {
            if (state.currentMode === 'word') words = input.value;
            else sentences = input.value;
        }
        return { words: words, sentences: sentences, mode: pendingWorkspaceMode || state.currentMode };
    }

    function applyWorkspace(ws, options) {
        var setup = $('setupPanel');
        if (options && options.source === 'cloud' && setup && setup.classList.contains('is-hidden')) {
            gameData.words = typeof ws.words === 'string' ? ws.words : '';
            gameData.sentences = typeof ws.sentences === 'string' ? ws.sentences : '';
            pendingWorkspaceMode = ws.mode === 'sentence' ? 'sentence' : 'word';
            persistLocalLists();
            return;
        }
        pendingWorkspaceMode = null;
        isHydrating = true;
        try {
            gameData.words = typeof ws.words === 'string' ? ws.words : '';
            gameData.sentences = typeof ws.sentences === 'string' ? ws.sentences : '';
            state.currentMode = ws.mode === 'sentence' ? 'sentence' : 'word';
            var input = $('wordInput');
            if (input) input.value = state.currentMode === 'word' ? gameData.words : gameData.sentences;
            setMode(state.currentMode);
            persistLocalLists();
            state.items = [];
            state.currentIndex = 0;
            state.isRevealed = false;
            broadcastState();
        } finally {
            isHydrating = false;
        }
    }

    async function initSetsLibrary() {
        if (!window.KlassKitSets || typeof window.KlassKitSets.create !== 'function') {
            await hydrateCloudData();
            return;
        }
        setsLib = window.KlassKitSets.create({
            id: 'unscramble',
            appId: 'unscramble',
            title: 'Saved Lists',
            accentColor: 'blue',
            unitLabel: 'list',
            unitLabelPlural: 'lists',
            untitledLabel: 'Untitled List',
            unsavedSessionLabel: 'Unsaved List',
            mountBar: '#sets-library-slot',
            inlineLibrary: true,
            enableCtrlS: true,
            storageKey: 'kk_unscramble_ws',
            libraryKey: 'kk_unscramble_sets',
            metaKey: 'kk_unscramble_meta',
            cloudToolKey: 'unscramble',
            useToolSetsTable: true,
            getWorkspace: getWorkspace,
            serializeSet: function (ws) {
                return { words: ws.words, sentences: ws.sentences, mode: ws.mode };
            },
            deserializeSet: function (rec) {
                return { words: rec.words, sentences: rec.sentences, mode: rec.mode };
            },
            getSetMeta: function (rec) {
                var mode = rec.mode === 'sentence' ? 'sentence' : 'word';
                var count = parseInputItems(mode === 'word' ? rec.words : rec.sentences, mode).length;
                return count + ' ' + (mode === 'word' ? (count === 1 ? 'word' : 'words') : (count === 1 ? 'sentence' : 'sentences'));
            },
            isWorkspacePristine: function (ws) {
                if (setsLib && setsLib.isDirty()) return false;
                return (!String(ws.words || '').trim() && !String(ws.sentences || '').trim()) ||
                    (ws.words === DEFAULT_WORDS && ws.sentences === DEFAULT_SENTENCES);
            },
            applyWorkspace: applyWorkspace,
            createBlankWorkspace: function () {
                applyWorkspace({ words: '', sentences: '', mode: state.currentMode });
            },
            legacyImport: function () { return {}; },
            parseCloudPayload: function (raw) {
                if (!raw || typeof raw !== 'object') return {};
                var workspace = raw.workspace;
                if (!workspace && (typeof raw.words === 'string' || typeof raw.sentences === 'string')) {
                    var current = getWorkspace();
                    workspace = {
                        words: typeof raw.words === 'string' && raw.words.trim() ? raw.words : current.words,
                        sentences: typeof raw.sentences === 'string' && raw.sentences.trim() ? raw.sentences : current.sentences,
                        mode: current.mode,
                        updatedAt: hasLibraryWorkspace ? 0 : Date.now()
                    };
                }
                return { workspace: workspace, sets: raw.sets, meta: raw.meta, deletedIds: raw.deletedIds };
            },
            buildCloudPayload: function (data) {
                var base = {
                    words: data.workspace.words,
                    sentences: data.workspace.sentences,
                    workspace: data.workspace,
                    meta: data.meta,
                    deletedIds: data.deletedIds
                };
                if (!data.useToolSetsTable) base.sets = data.sets;
                return base;
            }
        });
        var boot = setsLib.initLocal();
        hasLibraryWorkspace = Boolean(boot && boot.workspace);
        if (hasLibraryWorkspace) applyWorkspace(boot.workspace);
        setsLib.renderBar();
        await setsLib.runLegacyImport();
        await setsLib.syncFromCloud();
    }

    // --- Scrambling Engine (Non-identity Guarantee) ---
    function shuffleArrayNonIdentity(arr, previousKey) {
        if (!Array.isArray(arr) || arr.length <= 1) return arr.slice();
        var originalKey = arr.join('\x00').toLowerCase();
        var distinct = new Set(arr.map(function (item) { return String(item).toLowerCase(); }));
        if (distinct.size <= 1) return arr.slice();

        var copy = arr.slice();
        for (var attempt = 0; attempt < 16; attempt++) {
            copy = arr.slice();
            for (var i = copy.length - 1; i > 0; i--) {
                var j = Math.floor(Math.random() * (i + 1));
                var tmp = copy[i];
                copy[i] = copy[j];
                copy[j] = tmp;
            }
            var candidateKey = copy.join('\x00').toLowerCase();
            if (candidateKey !== originalKey && (!previousKey || candidateKey !== previousKey || distinct.size <= 2)) {
                return copy;
            }
        }

        // Deterministic fallback swap if random draws collided with identity
        copy = arr.slice();
        for (var k = 0; k < copy.length - 1; k++) {
            if (copy[k].toLowerCase() !== copy[k + 1].toLowerCase()) {
                var swap = copy[k];
                copy[k] = copy[k + 1];
                copy[k + 1] = swap;
                break;
            }
        }
        return copy;
    }

    function scrambleSingleToken(token, previousWordKey) {
        var match = String(token).match(/^([^A-Za-z0-9\u00C0-\u024F]*)([A-Za-z0-9\u00C0-\u024F'-]+)([^A-Za-z0-9\u00C0-\u024F]*)$/);
        if (!match) return token;
        var lead = match[1];
        var core = match[2];
        var tail = match[3];
        if (core.length <= 1) return token;
        var scrambledChars = shuffleArrayNonIdentity(core.split(''), previousWordKey);
        return lead + scrambledChars.join('') + tail;
    }

    function buildScrambledWordMarkup(rawItem, previousKey) {
        var clean = String(rawItem || '').trim().toUpperCase();
        var words = clean.split(/\s+/).filter(Boolean);
        var totalLetters = clean.replace(/\s+/g, '').length;

        var scrambledWords = words.map(function (w) {
            return scrambleSingleToken(w, previousKey);
        });
        var nextKey = scrambledWords.join(' ').toLowerCase();

        var sizeClass = totalLetters <= 8
            ? 'display-word-xl'
            : totalLetters <= 13
                ? 'display-word-lg'
                : 'display-word-md';

        var html = scrambledWords.map(function (w) {
            return '<span class="scramble-chunk scramble-word-text">' + escapeHTML(w) + '</span>';
        }).join('');

        return {
            html: html,
            key: nextKey,
            className: sizeClass + ' flex flex-wrap items-center justify-center gap-x-6 gap-y-2 w-full text-center'
        };
    }

    function buildScrambledSentenceMarkup(rawSentence, previousKey) {
        var clean = String(rawSentence || '').trim();
        var tokens = clean.split(/\s+/).filter(Boolean);
        var scrambledTokens = shuffleArrayNonIdentity(tokens, previousKey);
        var nextKey = scrambledTokens.join('\x00').toLowerCase();

        var len = clean.length;
        var sizeClass = len <= 28
            ? 'display-sentence-xl'
            : len <= 55
                ? 'display-sentence-lg'
                : 'display-sentence-md';

        var html = scrambledTokens.map(function (tok, idx) {
            var tile = '<span class="scramble-chunk sentence-word-chunk">' + escapeHTML(tok) + '</span>';
            var sep = idx < scrambledTokens.length - 1
                ? '<span class="scramble-sep" aria-hidden="true">/</span>'
                : '';
            return tile + sep;
        }).join('');

        return {
            html: html,
            key: nextKey,
            className: sizeClass + ' flex flex-wrap items-center justify-center gap-x-2 gap-y-2 w-full text-center'
        };
    }

    // --- Input Parsing & Presets ---
    function parseInputItems(rawText, mode) {
        var text = String(rawText || '');
        if (mode === 'word') {
            return text.split(/[\n,]+/).map(function (s) { return s.trim(); }).filter(Boolean);
        }
        return text.split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    }

    function updateItemCountBadge() {
        var inputEl = $('wordInput');
        var countEl = $('inputItemCount');
        if (!inputEl || !countEl) return;

        var items = parseInputItems(inputEl.value, state.currentMode);
        var noun = state.currentMode === 'word'
            ? (items.length === 1 ? 'word' : 'words')
            : (items.length === 1 ? 'sentence' : 'sentences');
        countEl.textContent = items.length + ' ' + noun + ' ready';
    }

    function renderPresets() {
        var container = $('presetsContainer');
        if (!container) return;
        var list = PRESETS[state.currentMode] || [];
        container.innerHTML = list.map(function (preset, idx) {
            return '<button type="button" onclick="App.applyPreset(' + idx + ')" class="btn-chunky px-3 py-1.5 rounded-xl border-2 border-dark dark:border-slate-500 shadow-hard-sm font-heading text-xs font-bold uppercase tracking-wider ' + preset.cls + '">' +
                escapeHTML(preset.name) +
                '</button>';
        }).join('');
    }

    function applyPreset(idx) {
        var list = PRESETS[state.currentMode] || [];
        var preset = list[idx];
        var inputEl = $('wordInput');
        if (!preset || !inputEl) return;

        inputEl.value = preset.text;
        saveCurrentTextareaToData();
        updateItemCountBadge();
        playTone('click');
        showToast('Loaded preset: ' + preset.name, 'sparkles');
    }

    function clearInput() {
        var inputEl = $('wordInput');
        if (!inputEl) return;
        inputEl.value = '';
        saveCurrentTextareaToData();
        updateItemCountBadge();
        playTone('click');
        inputEl.focus();
    }

    function saveCurrentTextareaToData() {
        var inputEl = $('wordInput');
        if (!inputEl) return;
        if (state.currentMode === 'word') {
            gameData.words = inputEl.value;
        } else {
            gameData.sentences = inputEl.value;
        }
        persistLocalLists();
        queueCloudSync();
        if (!isHydrating && setsLib) setsLib.markDirty();
    }

    function setMode(mode) {
        var previousMode = state.currentMode;
        var inputEl = $('wordInput');
        if (inputEl && $('setupPanel') && !$('setupPanel').classList.contains('is-hidden')) {
            if (state.currentMode === 'word') gameData.words = inputEl.value;
            else gameData.sentences = inputEl.value;
        }

        state.currentMode = mode === 'sentence' ? 'sentence' : 'word';
        savePrefs();

        var btnWord = $('btnModeWord');
        var btnSent = $('btnModeSentence');
        var label = $('inputLabel');

        if (btnWord) btnWord.classList.toggle('is-active', state.currentMode === 'word');
        if (btnSent) btnSent.classList.toggle('is-active', state.currentMode === 'sentence');

        if (label) {
            label.textContent = state.currentMode === 'word'
                ? 'Enter Vocabulary Words (comma or newline separated)'
                : 'Enter Sentences (one sentence per line)';
        }

        if (inputEl) {
            inputEl.placeholder = state.currentMode === 'word'
                ? 'elephant, giraffe, computer, school, pencil...'
                : 'I am a boy\nWhere is the library\nShe is reading a book';
            inputEl.value = state.currentMode === 'word' ? gameData.words : gameData.sentences;
        }

        renderPresets();
        updateItemCountBadge();
        if (!isHydrating && setsLib && previousMode !== state.currentMode) setsLib.markDirty();
        playTone('click');
    }

    // --- Panel Switching ---
    function showScreen(screenName) {
        var setupPanel = $('setupPanel');
        var gamePanel = $('gamePanel');
        var endPanel = $('endPanel');
        var setupNavBtn = $('setupNavBtn');

        if (setupPanel) setupPanel.classList.toggle('is-hidden', screenName !== 'setup');
        if (gamePanel) gamePanel.classList.toggle('is-hidden', screenName !== 'game');
        if (endPanel) endPanel.classList.toggle('is-hidden', screenName !== 'end');

        if (setupNavBtn && !IS_PLAYER_WINDOW) {
            setupNavBtn.classList.toggle('is-hidden', screenName === 'setup');
        }
    }

    // --- Game Lifecycle ---
    function startGame() {
        var inputEl = $('wordInput');
        var rawText = inputEl ? inputEl.value : (state.currentMode === 'word' ? gameData.words : gameData.sentences);

        if (state.currentMode === 'word') gameData.words = rawText;
        else gameData.sentences = rawText;

        persistLocalLists();
        queueCloudSync();

        var parsed = parseInputItems(rawText, state.currentMode);
        if (parsed.length === 0) {
            playTone('error');
            showToast(
                state.currentMode === 'word'
                    ? 'Please enter at least one word to start.'
                    : 'Please enter at least one sentence to start.',
                'triangle-alert'
            );
            if (inputEl) inputEl.focus();
            return;
        }

        state.items = state.orderMode === 'shuffled'
            ? shuffleArrayNonIdentity(parsed)
            : parsed.slice();
        state.currentIndex = 0;

        var totalEl = $('totalCount');
        if (totalEl) totalEl.textContent = String(state.items.length);

        var badge = $('modeBadge');
        if (badge) {
            badge.innerHTML = state.currentMode === 'word'
                ? '<i data-lucide="type" class="w-3.5 h-3.5"></i><span>Word Mode</span>'
                : '<i data-lucide="align-left" class="w-3.5 h-3.5"></i><span>Sentence Mode</span>';
            badge.classList.toggle('bg-pink', state.currentMode === 'word');
            badge.classList.toggle('bg-blue', state.currentMode === 'sentence');
            refreshIcons();
        }

        showScreen('game');
        loadItem();
        playTone('flip');
    }

    function renderCurrentScramble(previousKey) {
        var currentItem = state.items[state.currentIndex];
        var displayEl = $('displayWord');
        if (!displayEl || currentItem == null) return;

        var result = state.currentMode === 'word'
            ? buildScrambledWordMarkup(currentItem, previousKey)
            : buildScrambledSentenceMarkup(currentItem, previousKey);

        state.currentScrambledKey = result.key;
        displayEl.className = result.className;
        displayEl.innerHTML = result.html;
    }

    function loadItem() {
        if (!state.items.length || state.currentIndex >= state.items.length) return;
        state.isRevealed = false;
        state.currentScrambledKey = '';

        var currentItem = state.items[state.currentIndex];
        var currentEl = $('currentCount');
        var totalEl = $('totalCount');
        var progressBar = $('gameProgressBar');
        var answerBox = $('answerReveal');
        var realWordEl = $('realWord');
        var statusEl = $('statusText');
        var btnReveal = $('btnReveal');
        var btnNextLabel = $('btnNextLabel');

        if (currentEl) currentEl.textContent = String(state.currentIndex + 1);
        if (totalEl) totalEl.textContent = String(state.items.length);
        if (progressBar) {
            var pct = Math.round(((state.currentIndex + 1) / state.items.length) * 100);
            progressBar.style.width = pct + '%';
        }

        if (answerBox) answerBox.classList.add('is-hidden');
        if (realWordEl) realWordEl.textContent = currentItem;
        if (statusEl) {
            statusEl.innerHTML = state.currentMode === 'word'
                ? 'Press <kbd class="status-kbd">SPACE</kbd> to Reveal • <kbd class="status-kbd">ENTER</kbd> for Next'
                : 'Unscramble word order • Press <kbd class="status-kbd">SPACE</kbd> to Reveal';
        }

        if (btnReveal) btnReveal.disabled = false;
        if (btnNextLabel) {
            btnNextLabel.textContent = state.currentIndex === state.items.length - 1
                ? 'Finish Round'
                : 'Next ' + (state.currentMode === 'word' ? 'Word' : 'Sentence');
        }

        renderCurrentScramble('');
        broadcastState();
    }

    function reshuffleCurrent() {
        if (state.isRevealed || !state.items.length) return;
        renderCurrentScramble(state.currentScrambledKey);
        playTone('flip');
        broadcastState();
    }

    function speakCurrent() {
        if (!state.items.length) return;
        var text = state.items[state.currentIndex];
        if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== 'function') {
            showToast('Speech synthesis is unavailable in this browser.', 'info');
            return;
        }
        try {
            window.speechSynthesis.cancel();
            var utter = new window.SpeechSynthesisUtterance(text);
            utter.rate = 0.9;
            window.speechSynthesis.speak(utter);
        } catch (e) { /* ignore speech errors */ }
    }

    function revealWord() {
        if (state.isRevealed || !state.items.length) return;
        state.isRevealed = true;

        var answerBox = $('answerReveal');
        var statusEl = $('statusText');
        var btnReveal = $('btnReveal');

        if (answerBox) answerBox.classList.remove('is-hidden');
        if (statusEl) {
            statusEl.innerHTML = state.currentIndex === state.items.length - 1
                ? 'Final item revealed! Press <kbd class="status-kbd">ENTER</kbd> to Finish'
                : 'Answer revealed! Press <kbd class="status-kbd">ENTER</kbd> for Next';
        }
        if (btnReveal) btnReveal.disabled = true;

        playTone('reveal');
        broadcastState();
    }

    function advanceGame() {
        if (!state.items.length) return;
        if (state.currentIndex < state.items.length - 1) {
            state.currentIndex++;
            loadItem();
            playTone('flip');
        } else {
            finishGame();
        }
    }

    function finishGame() {
        showScreen('end');
        var summaryEl = $('endSummaryText');
        if (summaryEl) {
            var noun = state.currentMode === 'word'
                ? (state.items.length === 1 ? 'word' : 'words')
                : (state.items.length === 1 ? 'sentence' : 'sentences');
            summaryEl.textContent = 'Awesome work! You completed all ' + state.items.length + ' ' + noun + '.';
        }
        playTone('win');

        if (typeof window.confetti === 'function') {
            try {
                window.confetti({
                    particleCount: 110,
                    spread: 75,
                    origin: { y: 0.62 }
                });
            } catch (e) { /* ignore confetti failures */ }
        }
        broadcastState();
    }

    function restartRound() {
        if (!state.items.length) {
            returnToSetup();
            return;
        }
        if (state.orderMode === 'shuffled') {
            state.items = shuffleArrayNonIdentity(state.items);
        }
        state.currentIndex = 0;
        showScreen('game');
        loadItem();
        playTone('flip');
    }

    function returnToSetup() {
        if (pendingWorkspaceMode) {
            state.currentMode = pendingWorkspaceMode;
            pendingWorkspaceMode = null;
            var pendingInput = $('wordInput');
            if (pendingInput) pendingInput.value = state.currentMode === 'word' ? gameData.words : gameData.sentences;
            setMode(state.currentMode);
        }
        showScreen('setup');
        var inputEl = $('wordInput');
        if (inputEl) {
            inputEl.value = state.currentMode === 'word' ? gameData.words : gameData.sentences;
            updateItemCountBadge();
        }
        playTone('click');
        broadcastState();
    }

    // --- Confirm Modal ---
    function openConfirm(title, message, onConfirm) {
        var modal = $('confirmModal');
        var titleEl = $('confirmTitle');
        var msgEl = $('confirmMessage');
        if (!modal || !titleEl || !msgEl) {
            if (typeof onConfirm === 'function') onConfirm();
            return;
        }
        titleEl.textContent = title;
        msgEl.textContent = message;
        state.confirmCallback = onConfirm;
        modal.classList.add('open');
    }

    function cancelConfirm() {
        var modal = $('confirmModal');
        if (modal) modal.classList.remove('open');
        state.confirmCallback = null;
        playTone('click');
    }

    function executeConfirm() {
        var cb = state.confirmCallback;
        var modal = $('confirmModal');
        if (modal) modal.classList.remove('open');
        state.confirmCallback = null;
        if (typeof cb === 'function') cb();
    }

    function promptExitToSetup() {
        var endPanel = $('endPanel');
        if (endPanel && !endPanel.classList.contains('is-hidden')) {
            returnToSetup();
            return;
        }
        openConfirm(
            'Return to Setup?',
            'Exit the current round and edit your word or sentence list?',
            returnToSetup
        );
    }

    // --- Dual-Window Student View BroadcastChannel ---
    function initBroadcastChannel() {
        if (typeof window.BroadcastChannel !== 'function') return;
        try {
            state.broadcastChannel = new window.BroadcastChannel(BROADCAST_CHANNEL);
        } catch (e) {
            state.broadcastChannel = null;
            return;
        }

        if (IS_PLAYER_WINDOW) {
            state.broadcastChannel.onmessage = function (ev) {
                var data = ev.data;
                if (!data || data.type !== 'state-update') return;
                applyPlayerStateUpdate(data);
            };
            state.broadcastChannel.postMessage({ type: 'player-ready' });
        } else {
            state.broadcastChannel.onmessage = function (ev) {
                if (ev.data && ev.data.type === 'player-ready') {
                    broadcastState();
                }
            };
        }
    }

    function broadcastState() {
        if (IS_PLAYER_WINDOW || !state.broadcastChannel) return;

        var gamePanel = $('gamePanel');
        var endPanel = $('endPanel');
        var displayEl = $('displayWord');
        var realWordEl = $('realWord');
        var statusEl = $('statusText');
        var answerReveal = $('answerReveal');

        try {
            state.broadcastChannel.postMessage({
                type: 'state-update',
                items: state.items,
                currentIndex: state.currentIndex,
                isRevealed: state.isRevealed,
                currentMode: state.currentMode,
                scrambledHTML: displayEl ? displayEl.innerHTML : '',
                scrambledClassName: displayEl ? displayEl.className : '',
                realWord: realWordEl ? realWordEl.textContent : '',
                answerVisible: answerReveal ? !answerReveal.classList.contains('is-hidden') : false,
                statusHTML: statusEl ? statusEl.textContent : '',
                gameVisible: gamePanel ? !gamePanel.classList.contains('is-hidden') : false,
                endVisible: endPanel ? !endPanel.classList.contains('is-hidden') : false,
                isDark: document.documentElement.classList.contains('dark')
            });
        } catch (e) { /* ignore clone/channel error */ }
    }

    function applyPlayerStateUpdate(data) {
        document.documentElement.classList.toggle('dark', !!data.isDark);

        var studentRound = $('studentRoundDisplay');
        var total = Array.isArray(data.items) ? data.items.length : 0;

        if (data.endVisible) {
            showScreen('end');
            var endSummary = $('endSummaryText');
            if (endSummary) {
                endSummary.textContent = 'Great job! Round completed (' + total + ' items).';
            }
            if (studentRound) studentRound.textContent = 'Round Complete';
            return;
        }

        if (!data.gameVisible || !total) {
            showScreen('game');
            var displayWait = $('displayWord');
            var ansWait = $('answerReveal');
            var statusWait = $('statusText');
            if (displayWait) {
                displayWait.className = 'w-full flex items-center justify-center';
                displayWait.innerHTML = '<span class="font-heading text-2xl sm:text-3xl font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Waiting for teacher to start...</span>';
            }
            if (ansWait) ansWait.classList.add('is-hidden');
            if (statusWait) statusWait.textContent = 'Watch this screen when the game begins.';
            if (studentRound) studentRound.textContent = 'Standby';
            return;
        }

        showScreen('game');

        var currentEl = $('currentCount');
        var totalEl = $('totalCount');
        var progressBar = $('gameProgressBar');
        var badge = $('modeBadge');
        var displayEl = $('displayWord');
        var answerReveal = $('answerReveal');
        var realWordEl = $('realWord');
        var statusEl = $('statusText');

        if (currentEl) currentEl.textContent = String((data.currentIndex || 0) + 1);
        if (totalEl) totalEl.textContent = String(total);
        if (studentRound) studentRound.textContent = 'Item ' + ((data.currentIndex || 0) + 1) + ' / ' + total;
        if (progressBar) {
            progressBar.style.width = Math.round((((data.currentIndex || 0) + 1) / total) * 100) + '%';
        }

        if (badge) {
            var isWord = data.currentMode !== 'sentence';
            badge.innerHTML = isWord
                ? '<i data-lucide="type" class="w-3.5 h-3.5"></i><span>Word Mode</span>'
                : '<i data-lucide="align-left" class="w-3.5 h-3.5"></i><span>Sentence Mode</span>';
            badge.classList.toggle('bg-pink', isWord);
            badge.classList.toggle('bg-blue', !isWord);
            refreshIcons();
        }

        if (displayEl) {
            if (data.scrambledClassName) displayEl.className = data.scrambledClassName;
            displayEl.innerHTML = data.scrambledHTML || '';
        }
        if (realWordEl) realWordEl.textContent = data.realWord || '';
        if (answerReveal) answerReveal.classList.toggle('is-hidden', !data.answerVisible);
        if (statusEl) {
            statusEl.textContent = data.answerVisible ? 'Answer revealed!' : 'Can you unscramble it?';
        }
    }

    function openStudentView() {
        playTone('click');
        if (window.KlassKitStudentView) {
            window.KlassKitStudentView.broadcast({
                appId: 'unscramble',
                appTitle: 'Unscramble',
                url: location.href
            });
            return;
        }
        window.open(
            location.pathname + '?player=1',
            'unscramble-student',
            'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no'
        );
    }

    // --- Keyboard Shortcuts ---
    function handleKeyDown(e) {
        if (IS_PLAYER_WINDOW) return;

        var modal = $('confirmModal');
        if (modal && modal.classList.contains('open')) {
            if (e.key === 'Escape') {
                e.preventDefault();
                cancelConfirm();
            }
            return;
        }

        var activeTag = document.activeElement && document.activeElement.tagName
            ? document.activeElement.tagName.toUpperCase()
            : '';
        if (activeTag === 'TEXTAREA' || activeTag === 'INPUT') return;

        var gamePanel = $('gamePanel');
        if (!gamePanel || gamePanel.classList.contains('is-hidden')) return;

        if (e.code === 'Space' || e.key === ' ') {
            e.preventDefault();
            if (!state.isRevealed) revealWord();
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (!state.isRevealed) revealWord();
            else advanceGame();
        } else if (e.key === 'r' || e.key === 'R') {
            e.preventDefault();
            reshuffleCurrent();
        } else if (e.key === 's' || e.key === 'S') {
            e.preventDefault();
            speakCurrent();
        }
    }

    // --- Boot ---
    function init() {
        var storedWords = null;
        var storedSentences = null;
        try {
            storedWords = localStorage.getItem(LS_WORDS);
            storedSentences = localStorage.getItem(LS_SENTENCES);
        } catch (e) { /* ignore */ }

        if (storedWords && storedWords.trim()) gameData.words = storedWords;
        if (storedSentences && storedSentences.trim()) gameData.sentences = storedSentences;

        var prefs = readJSONStorage(PREFS_KEY, {});
        if (prefs.mode === 'sentence' || prefs.mode === 'word') state.currentMode = prefs.mode;
        if (prefs.orderMode === 'shuffled' || prefs.orderMode === 'sequential') state.orderMode = prefs.orderMode;
        if (typeof prefs.soundEnabled === 'boolean') state.soundEnabled = prefs.soundEnabled;

        updateThemeUI();
        updateSoundUI();
        updateOrderUI();

        if (IS_PLAYER_WINDOW) {
            var topBar = $('topBar');
            var setupPanel = $('setupPanel');
            var hostBar = $('hostActionBar');
            var playerToolbar = $('playerToolbar');
            var mainCard = $('mainCard');
            if (topBar) topBar.classList.add('is-hidden');
            if (setupPanel) setupPanel.classList.add('is-hidden');
            if (hostBar) hostBar.classList.add('is-hidden');
            if (playerToolbar) playerToolbar.classList.remove('is-hidden');
            if (mainCard) mainCard.classList.add('is-student-stage');

            applyPlayerStateUpdate({ gameVisible: false, endVisible: false, isDark: document.documentElement.classList.contains('dark') });
            initBroadcastChannel();
            refreshIcons();
            return;
        }

        // Teacher mode setup
        var initialInput = $('wordInput');
        if (initialInput) initialInput.value = state.currentMode === 'word' ? gameData.words : gameData.sentences;
        setMode(state.currentMode);
        showScreen('setup');

        var wordInput = $('wordInput');
        if (wordInput) {
            wordInput.addEventListener('input', function () {
                saveCurrentTextareaToData();
                updateItemCountBadge();
            });
        }

        var confirmModal = $('confirmModal');
        if (confirmModal) {
            confirmModal.addEventListener('click', function (ev) {
                if (ev.target === confirmModal) cancelConfirm();
            });
        }

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('storage', function (e) {
            if (e.key === THEME_KEY || e.key === 'theme_hub' || e.key === 'theme' || e.key === 'klasskit-theme') {
                updateThemeUI();
                broadcastState();
            }
        });

        initBroadcastChannel();
        refreshIcons();
        initSetsLibrary();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    window.App = {
        setMode: setMode,
        toggleOrderMode: toggleOrderMode,
        applyPreset: applyPreset,
        clearInput: clearInput,
        startGame: startGame,
        reshuffleCurrent: reshuffleCurrent,
        speakCurrent: speakCurrent,
        revealWord: revealWord,
        advanceGame: advanceGame,
        restartRound: restartRound,
        returnToSetup: returnToSetup,
        promptExitToSetup: promptExitToSetup,
        cancelConfirm: cancelConfirm,
        executeConfirm: executeConfirm,
        openStudentView: openStudentView,
        toggleSound: toggleSound,
        toggleTheme: toggleTheme
    };
})();
