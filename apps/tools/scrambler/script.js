/* ============================================
   SCRAMBLER - Word & Sentence Scramble Engine
   KlassKit 1.9.1 Modular Script
   ============================================ */

(function () {
    'use strict';

    var LS_KEY_TEXT = 'scramblerInputText_Desktop_v1';
    var PREFS_KEY = 'kk_scrambler_prefs_v2';
    var THEME_KEY = 'theme_word-scrambler';

    var SEPARATORS = {
        slash: ' / ',
        comma: ', ',
        pipe: ' | ',
        space: '   '
    };

    var PRESETS = {
        word: [
            { name: 'Vocab List', text: 'Elephant, Classroom, Jakarta, Teacher, Student', cls: 'bg-green text-white' },
            { name: 'Sentences', text: 'The quick brown fox jumps over the lazy dog.', cls: 'bg-pink text-white' },
            { name: 'Punctuation', text: "What's wrong? I'm fine. Don't worry, friend.", cls: 'bg-orange text-white' },
            { name: 'Simple Words', text: 'Code, Book, Tree, Apple, Word', cls: 'bg-white dark:bg-slate-800 text-dark dark:text-white' }
        ],
        sentence: [
            { name: 'Simple', text: 'I am a boy\nShe is my teacher\nWe play soccer after school', cls: 'bg-green text-white' },
            { name: 'Questions', text: 'Where do you live?\nWhat is your favorite color?\nCan you help me please?', cls: 'bg-pink text-white' },
            { name: 'Past Tense', text: 'Yesterday I went to the market.\nThey watched a movie last night.', cls: 'bg-orange text-white' },
            { name: 'Classroom', text: 'Open your books to page ten.\nPlease raise your hand first.', cls: 'bg-white dark:bg-slate-800 text-dark dark:text-white' }
        ]
    };

    var state = {
        mode: 'word',
        separator: 'slash',
        hideClues: false,
        numberLines: false,
        showAnswerKey: false,
        inputHidden: false,
        fontStep: 2,
        toastTimer: null,
        cloudSyncTimer: null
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
        }, 2200);
    }

    // --- Scramble Core Algorithms ---
    function shuffleArrayNonIdentity(items) {
        var arr = items.slice();
        var uniqueCount = new Set(arr).size;
        var origKey = arr.join('\u0000');

        for (var attempt = 0; attempt < 12; attempt++) {
            for (var i = arr.length - 1; i > 0; i--) {
                var j = Math.floor(Math.random() * (i + 1));
                var tmp = arr[i];
                arr[i] = arr[j];
                arr[j] = tmp;
            }
            if (uniqueCount <= 1 || arr.join('\u0000') !== origKey) break;
        }
        return arr;
    }

    function scrambleSingleWord(word) {
        var str = String(word || '');
        if (str.length <= 1) return str;

        var leadMatch = str.match(/^([("'“‘«]+)(.*)$/);
        var lead = leadMatch ? leadMatch[1] : '';
        var tailStr = leadMatch ? leadMatch[2] : str;

        var trailMatch = tailStr.match(/^(.*?)([.,!?;:)"'”’»]+)$/);
        var core = trailMatch ? trailMatch[1] : tailStr;
        var trail = trailMatch ? trailMatch[2] : '';

        if (core.length <= 1) return str;
        var scrambledCore = shuffleArrayNonIdentity(core.split('')).join('');
        return lead + scrambledCore + trail;
    }

    function scrambleWordMode(inputText) {
        var lines = String(inputText || '').split(/\r?\n/);
        var itemCount = 0;

        var scrambledLines = lines.map(function (line) {
            if (line.trim() === '') return '';
            var items = line.split(',');
            var outItems = items.map(function (item) {
                var trimmed = item.trim();
                if (!trimmed) return '';
                itemCount += 1;
                var parts = trimmed.split(/(\s+)/);
                return parts.map(function (part) {
                    return part.trim() === '' ? part : scrambleSingleWord(part);
                }).join('');
            });
            return outItems.join(', ');
        });

        return {
            text: scrambledLines.join('\n'),
            count: itemCount
        };
    }

    function normalizeTokenForHideClues(token, isFirstToken) {
        var clean = token.replace(/[.,!?;:]+$/g, '');
        if (!clean) return '';
        if (!isFirstToken) return clean;

        // Keep standalone "I" / "I'm" / "I've" and all-caps acronyms like "USA" capitalized
        if (/^I($|['’])/.test(clean) || /^[A-Z]{2,}$/.test(clean)) {
            return clean;
        }
        return clean.charAt(0).toLowerCase() + clean.slice(1);
    }

    function scrambleSingleSentence(line) {
        var trimmed = String(line || '').trim();
        if (!trimmed) return '';

        var tokens = trimmed.split(/\s+/).filter(Boolean);
        if (state.hideClues) {
            tokens = tokens.map(function (tok, idx) {
                return normalizeTokenForHideClues(tok, idx === 0);
            }).filter(Boolean);
        }

        if (tokens.length === 0) return '';
        var shuffled = shuffleArrayNonIdentity(tokens);
        var sep = SEPARATORS[state.separator] || SEPARATORS.slash;
        return shuffled.join(sep);
    }

    function scrambleSentenceMode(inputText) {
        var rawLines = String(inputText || '').split(/\r?\n/);
        var outLines = [];
        var sentenceCount = 0;

        rawLines.forEach(function (line) {
            var res = scrambleSingleSentence(line);
            if (!res) return;
            sentenceCount += 1;
            outLines.push(state.numberLines ? (sentenceCount + '. ' + res) : res);
        });

        return {
            text: outLines.join('\n'),
            count: sentenceCount
        };
    }

    // --- Persistence & Cloud ---
    function loadPrefs() {
        try {
            var raw = localStorage.getItem(PREFS_KEY);
            if (!raw) return;
            var parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') return;
            if (parsed.mode === 'word' || parsed.mode === 'sentence') state.mode = parsed.mode;
            if (SEPARATORS[parsed.separator]) state.separator = parsed.separator;
            if (typeof parsed.hideClues === 'boolean') state.hideClues = parsed.hideClues;
            if (typeof parsed.numberLines === 'boolean') state.numberLines = parsed.numberLines;
            if (typeof parsed.showAnswerKey === 'boolean') state.showAnswerKey = parsed.showAnswerKey;
            if (typeof parsed.fontStep === 'number' && parsed.fontStep >= 0 && parsed.fontStep <= 3) {
                state.fontStep = parsed.fontStep;
            }
        } catch (e) {}
    }

    function savePrefs() {
        try {
            localStorage.setItem(PREFS_KEY, JSON.stringify({
                mode: state.mode,
                separator: state.separator,
                hideClues: state.hideClues,
                numberLines: state.numberLines,
                showAnswerKey: state.showAnswerKey,
                fontStep: state.fontStep
            }));
        } catch (e) {}
    }

    function saveText(text) {
        try {
            localStorage.setItem(LS_KEY_TEXT, text);
        } catch (e) {}

        if (state.cloudSyncTimer) clearTimeout(state.cloudSyncTimer);
        state.cloudSyncTimer = setTimeout(function () {
            if (typeof window.saveProgress === 'function') {
                window.saveProgress('word_scrambler_data', {
                    text: text,
                    mode: state.mode,
                    separator: state.separator,
                    updatedAt: Date.now()
                });
            }
        }, 1000);
    }

    // --- UI Synchronization ---
    function syncThemeIcon() {
        var isDark = document.documentElement.classList.contains('dark');
        setSlotIcon('themeToggleIconSlot', isDark ? 'sun' : 'moon', 'w-4 h-4');
    }

    function toggleTheme() {
        var isDark = !document.documentElement.classList.contains('dark');
        document.documentElement.classList.toggle('dark', isDark);
        try {
            localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
        } catch (e) {}
        syncThemeIcon();
    }

    function renderPresets() {
        var container = $('presetsContainer');
        if (!container) return;
        var list = PRESETS[state.mode] || PRESETS.word;

        container.innerHTML = list.map(function (preset, idx) {
            return '<button type="button" onclick="App.loadPreset(' + idx + ')" ' +
                'class="btn-chunky rounded-xl px-3 py-1.5 text-xs ' + escapeHTML(preset.cls) + '">' +
                escapeHTML(preset.name) +
                '</button>';
        }).join('');
    }

    function loadPreset(idx) {
        var list = PRESETS[state.mode] || PRESETS.word;
        var preset = list[idx];
        var input = $('textInput');
        if (!preset || !input) return;

        input.value = preset.text;
        saveText(preset.text);
        scrambleText();
        if (typeof input.focus === 'function') input.focus();
    }

    function syncModeAndOptionsUI() {
        var isSentence = state.mode === 'sentence';

        if ($('modeWordBtn')) {
            $('modeWordBtn').classList.toggle('is-active', !isSentence);
            $('modeWordBtn').setAttribute('aria-selected', !isSentence ? 'true' : 'false');
        }
        if ($('modeSentenceBtn')) {
            $('modeSentenceBtn').classList.toggle('is-active', isSentence);
            $('modeSentenceBtn').setAttribute('aria-selected', isSentence ? 'true' : 'false');
        }

        if ($('sentenceOptionsBar')) {
            $('sentenceOptionsBar').classList.toggle('is-hidden', !isSentence);
        }

        Object.keys(SEPARATORS).forEach(function (sepKey) {
            var btn = $('sepBtn-' + sepKey);
            if (btn) btn.classList.toggle('is-active', state.separator === sepKey);
        });

        if ($('hideCluesBtn')) $('hideCluesBtn').classList.toggle('is-active', state.hideClues);
        if ($('numberLinesBtn')) $('numberLinesBtn').classList.toggle('is-active', state.numberLines);

        var input = $('textInput');
        if (input) {
            input.placeholder = isSentence
                ? 'Type one sentence per line:\nI am a boy\nShe is my teacher'
                : 'Type or paste words separated by commas...';
        }

        var hint = $('shortcutHint');
        if (hint) {
            hint.innerHTML = isSentence
                ? 'One sentence per line • <kbd class="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 border border-dark dark:border-slate-500 font-heading text-[10px]">Ctrl+Enter</kbd> reshuffles'
                : 'Press <kbd class="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 border border-dark dark:border-slate-500 font-heading text-[10px]">Enter</kbd> to reshuffle';
        }

        if ($('answerKeyBtn')) {
            $('answerKeyBtn').className = state.showAnswerKey
                ? 'btn-chunky bg-green text-white rounded-xl px-3 py-1.5 text-xs flex items-center gap-1'
                : 'btn-chunky bg-white dark:bg-slate-800 text-dark dark:text-white rounded-xl px-3 py-1.5 text-xs flex items-center gap-1';
            setSlotIcon('answerKeyIconSlot', state.showAnswerKey ? 'eye-off' : 'eye', state.showAnswerKey ? 'w-3.5 h-3.5 text-white' : 'w-3.5 h-3.5 text-blue');
        }
        syncAnswerKeyBox();

        var pre = $('scrambledOutput');
        if (pre) {
            pre.classList.remove('output-size-0', 'output-size-1', 'output-size-2', 'output-size-3');
            pre.classList.add('output-size-' + state.fontStep);
        }

        renderPresets();
    }

    function syncAnswerKeyBox() {
        var box = $('answerKeyBox');
        var pre = $('answerKeyText');
        var input = $('textInput');
        var raw = input ? String(input.value || '').trim() : '';

        if (pre) pre.textContent = raw;
        if (box) box.classList.toggle('is-hidden', !(state.showAnswerKey && raw.length > 0));
    }

    function updateOutputDisplay(text, count) {
        var out = $('scrambledOutput');
        var emptyState = $('emptyState');
        var meta = $('outputMeta');

        var hasContent = Boolean(text && text.trim().length > 0);
        if (out) out.textContent = hasContent ? text : '';
        if (emptyState) emptyState.classList.toggle('is-hidden', hasContent);

        if (meta) {
            var noun = state.mode === 'sentence' ? (count === 1 ? 'Sentence' : 'Sentences') : (count === 1 ? 'Item' : 'Items');
            var modeLabel = state.mode === 'sentence' ? 'Unscramble Sentence' : 'Unscramble Word';
            meta.textContent = (count || 0) + ' ' + noun + ' • ' + modeLabel;
        }
        syncAnswerKeyBox();
    }

    function scrambleText() {
        var input = $('textInput');
        var raw = input ? String(input.value || '') : '';
        if (raw.trim() === '') {
            updateOutputDisplay('', 0);
            return;
        }

        var result = state.mode === 'sentence'
            ? scrambleSentenceMode(raw)
            : scrambleWordMode(raw);

        updateOutputDisplay(result.text, result.count);
    }

    // --- Interactive Controls ---
    function setMode(mode) {
        if (mode !== 'word' && mode !== 'sentence') return;
        if (state.mode === mode) return;
        state.mode = mode;
        savePrefs();
        syncModeAndOptionsUI();
        scrambleText();
    }

    function setSeparator(sepKey) {
        if (!SEPARATORS[sepKey]) return;
        state.separator = sepKey;
        savePrefs();
        syncModeAndOptionsUI();
        scrambleText();
    }

    function toggleHideClues() {
        state.hideClues = !state.hideClues;
        savePrefs();
        syncModeAndOptionsUI();
        scrambleText();
    }

    function toggleNumberLines() {
        state.numberLines = !state.numberLines;
        savePrefs();
        syncModeAndOptionsUI();
        scrambleText();
    }

    function toggleAnswerKey() {
        state.showAnswerKey = !state.showAnswerKey;
        savePrefs();
        syncModeAndOptionsUI();
    }

    function adjustFontSize(delta) {
        state.fontStep = Math.min(3, Math.max(0, state.fontStep + Number(delta || 0)));
        savePrefs();
        syncModeAndOptionsUI();
    }

    function toggleInputPanel() {
        state.inputHidden = !state.inputHidden;
        var panel = $('inputPanel');
        var grid = $('contentGrid');
        var btn = $('toggleInputBtn');

        if (panel) panel.classList.toggle('is-hidden', state.inputHidden);
        if (grid) {
            grid.classList.toggle('md:grid-cols-2', !state.inputHidden);
            grid.classList.toggle('md:grid-cols-1', state.inputHidden);
        }
        if (btn) btn.title = state.inputHidden ? 'Show Input Panel' : 'Hide Input Panel';
        setSlotIcon('toggleInputIconSlot', state.inputHidden ? 'panel-left-open' : 'panel-left-close', 'w-4 h-4');
    }

    function clearInput() {
        var input = $('textInput');
        if (input) {
            input.value = '';
            if (typeof input.focus === 'function') input.focus();
        }
        try { localStorage.removeItem(LS_KEY_TEXT); } catch (e) {}
        saveText('');
        updateOutputDisplay('', 0);
    }

    function clearOutput() {
        updateOutputDisplay('', 0);
    }

    function copyToClipboard() {
        var out = $('scrambledOutput');
        var text = out ? out.textContent : '';
        if (!text || !text.trim()) {
            showToast('Nothing to copy yet', 'info');
            return;
        }

        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            navigator.clipboard.writeText(text).then(function () {
                showToast('Copied scrambled output!', 'check');
            }).catch(function () {
                fallbackCopy(text);
            });
        } else {
            fallbackCopy(text);
        }
    }

    function fallbackCopy(text) {
        try {
            var ta = document.createElement('textarea');
            ta.value = text;
            document.body.appendChild(ta);
            if (typeof ta.select === 'function') ta.select();
            if (typeof document.execCommand === 'function') document.execCommand('copy');
            document.body.removeChild(ta);
            showToast('Copied scrambled output!', 'check');
        } catch (e) {
            showToast('Copy failed on this browser', 'triangle-alert');
        }
    }

    // --- Event Binding & Init ---
    function bindEvents() {
        var input = $('textInput');
        if (input) {
            input.addEventListener('input', function (e) {
                var val = e && e.target ? e.target.value : input.value;
                saveText(val);
                if (val.trim() === '') {
                    updateOutputDisplay('', 0);
                } else {
                    scrambleText();
                }
            });

            input.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    scrambleText();
                    return;
                }
                if (e.key === 'Enter' && !e.shiftKey && state.mode === 'word') {
                    e.preventDefault();
                    scrambleText();
                }
            });
        }
    }

    async function init() {
        loadPrefs();
        syncThemeIcon();
        syncModeAndOptionsUI();
        bindEvents();
        refreshIcons();

        if (typeof window.requireAuth === 'function') {
            await window.requireAuth();
        }

        var localText = '';
        try {
            localText = localStorage.getItem(LS_KEY_TEXT) || '';
        } catch (e) {}

        var input = $('textInput');
        if (input && localText) {
            input.value = localText;
            scrambleText();
        }

        if (typeof window.loadProgress === 'function') {
            try {
                var cloudData = await window.loadProgress('word_scrambler_data');
                if (cloudData) {
                    if ((cloudData.mode === 'word' || cloudData.mode === 'sentence') && !localStorage.getItem(PREFS_KEY)) {
                        state.mode = cloudData.mode;
                    }
                    if (cloudData.separator && SEPARATORS[cloudData.separator] && !localStorage.getItem(PREFS_KEY)) {
                        state.separator = cloudData.separator;
                    }
                    syncModeAndOptionsUI();

                    if (cloudData.text && !localText && input) {
                        input.value = cloudData.text;
                        try { localStorage.setItem(LS_KEY_TEXT, cloudData.text); } catch (e) {}
                        scrambleText();
                    }
                }
            } catch (e) {}
        }

        if (input && typeof input.focus === 'function') input.focus();
    }

    window.App = {
        init: init,
        setMode: setMode,
        setSeparator: setSeparator,
        toggleHideClues: toggleHideClues,
        toggleNumberLines: toggleNumberLines,
        toggleAnswerKey: toggleAnswerKey,
        adjustFontSize: adjustFontSize,
        toggleInputPanel: toggleInputPanel,
        toggleTheme: toggleTheme,
        loadPreset: loadPreset,
        clearInput: clearInput,
        clearOutput: clearOutput,
        copyToClipboard: copyToClipboard,
        scrambleText: scrambleText,
        scrambleSingleSentence: scrambleSingleSentence,
        scrambleSingleWord: scrambleSingleWord,
        _getState: function () { return state; }
    };

    document.addEventListener('DOMContentLoaded', function () {
        init();
    });
})();
