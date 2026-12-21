(() => {
    'use strict';

    // ===== CONSTANTS & PURE LOGIC ============================================

    const WORD_RE = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
    const SENTENCE_RE = /[^.!?]+[.!?]+["'”’)]*|[^.!?]+$/g;
    const LEAD_NUM_RE = /^\d+[\).\s-]+/;
    const EMPTY_BRACKETS_RE = /\[\s*\]/;
    const STRIP_MARKER_RE = /^!strips$/i;
    const POSTER_MARKER_RE = /^!poster$/i;
    const SUBTITLE_MARKER_RE = /^(?:!subtitle\s+|>\s+)(.+)$/i;
    const NUMBERED_LINE_RE = /^\s*\d+[\).\s]/m;
    const BRACKET_TAG_RE = /\[([^\]\n]*)\]/g;
    const HAS_BRACKET_WORD_RE = /\[[^\]\n]+\]/;
    const NON_CLEAN_WORD_RE = /['’]/g;

    const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    const esc = (s) => (s || '').replace(/[&<>"']/g, (c) => ESCAPES[c]);

    const EXAMPLE_TITLE = 'The Secret Garden';
    const EXAMPLE_SUBTITLE = 'Listen to your runner and fill in the missing words.';
    const DEFAULT_PASSAGE = `Last Saturday, Mia and Leo found an old wooden door behind the school library. Inside, there was a quiet garden full of bright sunflowers and small stone benches.

They brought a watering can, planted fresh strawberry seeds, and painted a colourful sign for their classmates.`;

    const STOP_WORDS = new Set((
        'the and a an of to in on at is are was were it for with that this by as be or but from he she they we you i my his her our their not do does did can will so if into'
    ).split(' '));

    const VALID_CEFR_LEVELS = new Set(['A1', 'A2', 'B1', 'B1+', 'B2', 'B2+', 'C1', 'C2']);
    const VIEWS = ['editor', 'wall', 'worksheet', 'key'];

    const STORAGE_KEY = 'klasskit_running_dictation_v1';
    const SETS_KEY = 'klasskit_running_dictation_sets_v1';
    const CLOUD_TOOL_KEY = 'running-dictation';
    const MODE_KEY = 'kk_running-dictation_mode';
    const ZOOM_KEY = 'runningdictation_zoom';
    const THEME_KEY = 'theme_running-dictation';

    const WALL_SIZE_PRESETS = { medium: 20, large: 26, huge: 34 };
    const WS_SIZE_PRESETS = { small: 13, medium: 16, large: 20 };

    const clamp = (v, min, max, fallback) => {
        const n = parseInt(v, 10);
        return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
    };

    function splitSentences(text) {
        if (!text) return [];
        const out = [];
        const paras = text.split(/\n+/);
        for (let p = 0; p < paras.length; p++) {
            const trimmed = paras[p].trim();
            if (!trimmed) continue;
            const matches = trimmed.match(SENTENCE_RE) || [trimmed];
            for (let m = 0; m < matches.length; m++) {
                const clean = matches[m].trim().replace(LEAD_NUM_RE, '').trim();
                if (clean) out.push(clean);
            }
        }
        return out;
    }

    function parse(raw) {
        const text = (raw || '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
        const words = [];
        const lines = [];
        if (!text) return { text, lines, words, sentences: [] };

        const rawLines = text.split('\n');
        for (let li = 0; li < rawLines.length; li++) {
            const line = rawLines[li];
            const items = [];
            if (line.trim()) {
                let last = 0;
                WORD_RE.lastIndex = 0;
                let match;
                while ((match = WORD_RE.exec(line)) !== null) {
                    if (match.index > last) items.push(line.slice(last, match.index));
                    items.push(words.push(match[0]) - 1);
                    last = match.index + match[0].length;
                }
                if (last < line.length) items.push(line.slice(last));
            }
            lines.push(items);
        }
        return { text, lines, words, sentences: splitSentences(text) };
    }

    /** Carry blanks across text edits by matching unchanged words (LCS). */
    function remapBlanked(oldWords, oldBlanked, newWords) {
        const n = oldWords.length;
        const m = newWords.length;
        const out = new Uint8Array(m);
        if (!n || !m || !oldBlanked) return out;
        let hasAny = false;
        for (let k = 0; k < oldBlanked.length; k++) {
            if (oldBlanked[k]) { hasAny = true; break; }
        }
        if (!hasAny) return out;

        if (n * m > 4e6) {
            const lim = Math.min(n, m);
            for (let i = 0; i < lim; i++) {
                if (oldWords[i] === newWords[i]) out[i] = oldBlanked[i];
            }
            return out;
        }

        const W = m + 1;
        const dp = new Uint16Array((n + 1) * W);
        for (let i = n - 1; i >= 0; i--) {
            for (let j = m - 1; j >= 0; j--) {
                dp[i * W + j] = oldWords[i] === newWords[j]
                    ? dp[(i + 1) * W + j + 1] + 1
                    : Math.max(dp[(i + 1) * W + j], dp[i * W + j + 1]);
            }
        }
        let i = 0;
        let j = 0;
        while (i < n && j < m) {
            if (oldWords[i] === newWords[j]) {
                out[j] = oldBlanked[i];
                i++;
                j++;
            } else if (dp[(i + 1) * W + j] >= dp[i * W + j + 1]) {
                i++;
            } else {
                j++;
            }
        }
        return out;
    }

    function isBlankCandidate(word, targetMode) {
        if (targetMode === 'all') return true;
        const clean = (word || '').toLowerCase().replace(NON_CLEAN_WORD_RE, '');
        if (targetMode === 'long') return clean.length >= 5 && !STOP_WORDS.has(clean);
        return clean.length >= 3 && !STOP_WORDS.has(clean);
    }

    function fisherYatesShuffle(arr) {
        const copy = arr.slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = copy[i];
            copy[i] = copy[j];
            copy[j] = tmp;
        }
        return copy;
    }

    function renderLines(lines, renderWord) {
        const parts = new Array(lines.length);
        for (let li = 0; li < lines.length; li++) {
            const items = lines[li];
            if (!items.length) {
                parts[li] = '<div class="ln-gap"></div>';
                continue;
            }
            const segs = new Array(items.length);
            for (let k = 0; k < items.length; k++) {
                const x = items[k];
                segs[k] = typeof x === 'number' ? renderWord(x) : esc(x);
            }
            parts[li] = `<div class="ln">${segs.join('')}</div>`;
        }
        return parts.join('');
    }

    const editorHTML = (parsed, blankArr) =>
        renderLines(parsed.lines, (i) =>
            `<span class="word${blankArr[i] ? ' blanked' : ''}" data-i="${i}">${esc(parsed.words[i])}</span>`
        );

    function formatBlankToken(word, num, style) {
        if (style === 'first') {
            const first = esc(word.slice(0, 1));
            const rest = '_'.repeat(Math.max(4, word.length - 1));
            return `<span class="blank-clue" data-n="${num}">${first}${rest}</span>`;
        }
        if (style === 'dashes') {
            const chars = Array.from(word)
                .map((ch) => (ch === "'" || ch === '’' || ch === '-') ? ch : '_')
                .join(' ');
            return `<span class="blank-clue blank-dashes" data-n="${num}">${esc(chars)}</span>`;
        }
        return `<span class="blank" data-n="${num}">${esc(word)}</span>`;
    }

    function worksheetHTML(parsed, blankArr, style) {
        let n = 0;
        return renderLines(parsed.lines, (i) => {
            if (!blankArr[i]) return esc(parsed.words[i]);
            n++;
            return formatBlankToken(parsed.words[i], n, style);
        });
    }

    function keyPassageHTML(parsed, blankArr) {
        let n = 0;
        return renderLines(parsed.lines, (i) => {
            if (!blankArr[i]) return esc(parsed.words[i]);
            n++;
            return `<span class="key-word"><sup>${n}</sup>${esc(parsed.words[i])}</span>`;
        });
    }

    function parseTaggedDictationSource(rawBody) {
        return window.KlassKitBulkImport.extractTaggedSpans(
            rawBody,
            BRACKET_TAG_RE,
            WORD_RE,
            (m) => {
                const inner = m[1].trim();
                if (!inner) return null;
                return { replacement: inner, value: 1 };
            }
        );
    }

    function parseRunningDictationImport(rawText) {
        const blocks = window.KlassKitBulkImport.splitImportBlocks(rawText);
        const items = [];
        const warnings = [];
        const badges = [];

        blocks.forEach((block, blockIdx) => {
            let level = '';
            let wallFormat = '';
            let subtitle = '';
            const bodyLines = [];

            for (let k = 0; k < block.lines.length; k++) {
                const line = block.lines[k];
                const trimmed = line.trim();
                if (trimmed.startsWith('@') && !/\s/.test(trimmed.slice(1).trim())) {
                    const lvl = trimmed.slice(1).trim().toUpperCase();
                    if (VALID_CEFR_LEVELS.has(lvl)) {
                        level = lvl;
                    } else {
                        warnings.push(`Item ${blockIdx + 1}: Unknown level "${trimmed}" — kept as general text.`);
                    }
                    continue;
                }
                if (STRIP_MARKER_RE.test(trimmed)) {
                    wallFormat = 'strips';
                    continue;
                }
                if (POSTER_MARKER_RE.test(trimmed)) {
                    wallFormat = 'poster';
                    continue;
                }
                const subMatch = trimmed.match(SUBTITLE_MARKER_RE);
                if (subMatch && bodyLines.length === 0 && !subtitle) {
                    subtitle = subMatch[1].trim().slice(0, 140);
                    continue;
                }
                bodyLines.push(line);
            }

            const rawBody = bodyLines.join('\n').trim();
            if (!rawBody) {
                warnings.push(`Item ${blockIdx + 1}${block.title ? ` ("${block.title}")` : ''}: No passage text found — skipped.`);
                return;
            }
            if (EMPTY_BRACKETS_RE.test(rawBody)) {
                warnings.push(`Item ${blockIdx + 1}: Empty "[]" brackets ignored.`);
            }
            const openBrackets = (rawBody.match(/\[/g) || []).length;
            const closeBrackets = (rawBody.match(/\]/g) || []).length;
            if (openBrackets !== closeBrackets) {
                warnings.push(`Item ${blockIdx + 1}: Mismatched [ and ] brackets detected.`);
            }

            const extracted = parseTaggedDictationSource(rawBody);
            const parsedDoc = parse(extracted.cleanText);
            if (!parsedDoc.words.length) {
                warnings.push(`Item ${blockIdx + 1}: No readable words found — skipped.`);
                return;
            }
            if (parsedDoc.words.length < 3) {
                warnings.push(`Item ${blockIdx + 1}: Very short passage (only ${parsedDoc.words.length} word${parsedDoc.words.length === 1 ? '' : 's'}).`);
            }

            const blankedArr = extracted.states.length === parsedDoc.words.length
                ? extracted.states
                : new Array(parsedDoc.words.length).fill(0);
            let markedBlanks = 0;
            for (let b = 0; b < blankedArr.length; b++) {
                if (blankedArr[b]) markedBlanks++;
            }

            const cleanTitle = block.title || '';
            const detectedStrips = wallFormat || (NUMBERED_LINE_RE.test(extracted.cleanText) ? 'strips' : '');

            items.push({
                title: cleanTitle,
                subtitle,
                level,
                wallFormat: detectedStrips,
                source: extracted.cleanText,
                blanked: blankedArr,
                markedBlanks,
                wordCount: parsedDoc.words.length,
            });

            badges.push({
                tag: level || (detectedStrips === 'strips' ? 'STRIPS' : 'TEXT'),
                label: cleanTitle || `Untitled Passage ${items.length}`,
                meta: markedBlanks > 0 ? `${markedBlanks} blanks` : `${parsedDoc.words.length}w · auto`,
                tone: window.KlassKitBulkImport.LEVEL_TONES[level] || 'orange',
                title: `${cleanTitle || 'Untitled'} (${parsedDoc.words.length} words)`,
            });
        });

        return { items, warnings, badges };
    }

    // ===== DOM REFERENCES ====================================================

    const $ = (id) => document.getElementById(id);

    const el = {
        body: document.body,
        btnQcQuick: $('btn-qc-quick'),
        btnQcCustom: $('btn-qc-custom'),
        panelToggleBtn: $('panel-toggle-btn'),

        // Quick Mode Controls
        quickCountBadge: $('quick-word-badge'),
        quickNew: $('quick-new-btn'),
        quickLibrary: $('quick-library-btn'),
        quickExample: $('quick-example-btn'),
        quickImport: $('quick-import-btn'),
        quickClear: $('quick-clear-btn'),
        quickTitle: $('quick-title'),
        quickSource: $('quick-source'),
        quickPickBlanks: $('quick-pick-blanks-btn'),
        quickWallSizeDown: $('quick-wall-down'),
        quickWallSizeUp: $('quick-wall-up'),
        quickWallSizeVal: $('quick-wall-val'),
        quickWsSizeDown: $('quick-ws-down'),
        quickWsSizeUp: $('quick-ws-up'),
        quickWsSizeVal: $('quick-ws-val'),
        quickPrintWall: $('quick-print-wall-btn'),
        quickPrintSheet: $('quick-print-sheet-btn'),
        quickPrintKey: $('quick-print-key-btn'),
        quickPrintAll: $('quick-print-all-btn'),
        quickHelp: $('quick-help-btn'),
        quickTheme: $('quick-theme-btn'),

        // Custom Mode Controls
        title: $('activity-title'),
        subtitle: $('activity-subtitle'),
        source: $('source-text'),
        passageMeta: $('passage-meta'),
        applyBrackets: $('apply-brackets-btn'),
        percentBox: $('percent-box'),
        nthBox: $('nth-box'),
        slider: $('rand-slider'),
        display: $('rand-display'),
        nthInput: $('nth-input'),
        targetSelect: $('blank-target'),
        reroll: $('reroll-btn'),
        undo: $('undo-btn'),
        redo: $('redo-btn'),
        clear: $('clear-btn'),
        stripOptions: $('strip-options'),
        stripNumbers: $('strip-numbers-toggle'),
        shuffleStrips: $('shuffle-strips'),
        reshuffleStrips: $('reshuffle-strips-btn'),
        wallPtSlider: $('wall-pt-slider'),
        wallPtVal: $('wall-pt-val'),
        wsPtSlider: $('ws-pt-slider'),
        wsPtVal: $('ws-pt-val'),
        showMetaToggle: $('show-meta-toggle'),
        wordBankToggle: $('word-bank-toggle'),
        wordBankOrderRow: $('word-bank-order-row'),
        reshuffleBank: $('reshuffle-bank-btn'),
        printWall: $('print-wall-btn'),
        printSheet: $('print-sheet-btn'),
        printKey: $('print-key-btn'),
        printAll: $('print-all-btn'),
        theme: $('theme-btn'),
        help: $('help-btn'),
        loadExample: $('load-example-btn'),
        emptyExample: $('empty-example-btn'),
        openImport: $('open-import-btn'),
        emptyImport: $('empty-import-btn'),
        presetsSlot: $('presets-slot'),
        clearText: $('clear-text-btn'),
        newSet: $('new-set-btn'),

        // Preview & Workspace
        preview: $('preview'),
        pageWrapper: $('page-wrapper'),
        previewTitle: $('preview-title'),
        previewSubtitle: $('preview-subtitle'),
        stats: $('stats'),
        empty: $('preview-empty'),
        notice: $('view-notice'),
        noticeText: $('view-notice-text'),
        area: $('interactive-area'),
        tabButtons: Array.from(document.querySelectorAll('.view-tab')),
        zoomButtons: {
            '0.5': $('zoom-0.5'),
            '0.75': $('zoom-0.75'),
            '1': $('zoom-1'),
            'fit': $('zoom-fit'),
        },

        // Print Area
        printArea: $('print-area'),
        printWallHeader: $('print-wall-header'),
        printWallTitle: $('print-wall-title'),
        printWallSubtitle: $('print-wall-subtitle'),
        printWallBadge: $('print-wall-badge'),
        printWallContent: $('print-wall-content'),
        printWsHeader: $('print-ws-header'),
        printWsTitle: $('print-ws-title'),
        printWsSubtitle: $('print-ws-subtitle'),
        printWsMeta: $('print-ws-meta'),
        printWsContent: $('print-ws-content'),
        printWordBank: $('print-word-bank'),
        printWordBankItems: $('print-word-bank-items'),
        printKeyTitle: $('print-key-title'),
        printKeyPassage: $('print-key-passage'),
        printKeyList: $('print-key-list'),
        pageStyle: $('page-style'),

        // Modals
        helpModal: $('helpModal'),
        helpClose: $('help-close-btn'),
        helpGotIt: $('help-got-it-btn'),
        timerOpenBtn: $('timer-open-btn'),
        timerModal: $('timerModal'),
        timerClose: $('timer-close-btn'),
        timerDisplay: $('timer-display'),
        timerStartBtn: $('timer-start-btn'),
        timerResetBtn: $('timer-reset-btn'),
        timerMuteBtn: $('timer-mute-btn'),
        timerLabel: $('timer-status-label'),
    };

    // ===== STATE =============================================================

    let doc = { text: '', lines: [], words: [], sentences: [] };
    let blanked = new Uint8Array(0);
    let spans = [];
    let blankCount = 0;
    let builtSource = '';
    let rebuildTimer = null;
    let persistTimer = null;
    let resizeRaf = 0;

    let currentMode = readInitialMode();
    let currentView = 'editor';
    let wallPt = WALL_SIZE_PRESETS.large;
    let wsPt = WS_SIZE_PRESETS.medium;
    let stripOrder = [];
    let wordBankOrder = [];
    let cachedBankSig = '';

    let undoStack = [];
    let redoStack = [];
    let stroke = null;
    let printMode = null;
    let rdSetsLib = null;

    // Timer state
    let timerDurationSec = 300;
    let timerRemainingSec = 300;
    let timerInterval = null;
    let timerMuted = false;
    let audioCtx = null;

    // ===== HELPERS ===========================================================

    function readInitialMode() {
        try {
            const saved = localStorage.getItem(MODE_KEY);
            if (saved === 'custom' || saved === 'quick') return saved;
        } catch (e) { /* ignore */ }
        return 'quick';
    }

    const choice = (name, fallback = '') =>
        document.querySelector(`input[name="${name}"]:checked`)?.value || fallback;

    const setRadio = (name, val) => {
        const inputs = document.querySelectorAll(`input[name="${name}"]`);
        for (let i = 0; i < inputs.length; i++) {
            inputs[i].checked = inputs[i].value === val;
        }
    };

    const getTitle = () => el.title.value.trim() || el.title.placeholder || '';
    const getSubtitle = () => el.subtitle.value.trim() || el.subtitle.placeholder || '';

    function refreshIcons(root) {
        if (!window.lucide) return;
        if (root) {
            window.lucide.createIcons({ root });
        } else {
            window.lucide.createIcons();
        }
    }

    function showToast(message, type = 'info') {
        if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
            window.KlassKitModalToast.toast(message, type);
            return;
        }
        const container = $('toast-container');
        if (!container) return;
        const toast = document.createElement('div');
        const colors = {
            success: 'bg-green text-on-green border-line',
            error: 'bg-pink text-on-pink border-line',
            info: 'bg-blue text-on-blue border-line',
            warning: 'bg-orange text-on-orange border-line',
        };
        toast.className = `${colors[type] || colors.info} px-5 py-3 rounded-2xl shadow-hard border-3 font-extrabold text-xs uppercase tracking-wider flex items-center gap-2 pointer-events-auto animate-pop-in`;
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transition = 'opacity 0.25s ease';
            setTimeout(() => toast.remove(), 260);
        }, 2500);
    }

    function showConfirm(title, message, yesLabel = 'Yes, Continue') {
        if (window.KlassKitModalToast && typeof window.KlassKitModalToast.confirm === 'function') {
            return window.KlassKitModalToast.confirm(title, message, {
                variant: 'danger',
                confirmText: yesLabel,
                cancelText: 'Cancel',
                icon: 'triangle-alert',
            });
        }
        if (rdSetsLib) {
            return rdSetsLib.confirm(title, message, yesLabel, 'triangle-alert', 'pink');
        }
        return Promise.resolve(window.confirm(`${title}\n\n${message}`));
    }

    function ensureAuth() {
        if (typeof window.requireAuth === 'function') {
            return Promise.resolve(window.requireAuth()).catch(() => {});
        }
        return Promise.resolve();
    }

    function syncQuickInputsFromCustom() {
        if (el.quickTitle && el.quickTitle.value !== el.title.value) {
            el.quickTitle.value = el.title.value;
        }
        if (el.quickSource && el.quickSource.value !== el.source.value) {
            el.quickSource.value = el.source.value;
        }
    }

    function setUiMode(mode, skipSave = false) {
        currentMode = mode === 'custom' ? 'custom' : 'quick';
        el.body.dataset.mode = currentMode;
        el.body.classList.remove('panel-collapsed');
        const isQuick = currentMode === 'quick';
        el.btnQcQuick?.classList.toggle('active', isQuick);
        el.btnQcQuick?.setAttribute('aria-selected', String(isQuick));
        el.btnQcCustom?.classList.toggle('active', !isQuick);
        el.btnQcCustom?.setAttribute('aria-selected', String(!isQuick));
        updatePanelToggleIcon();
        syncQuickInputsFromCustom();
        if (!skipSave) {
            try { localStorage.setItem(MODE_KEY, currentMode); } catch (e) { /* ignore */ }
        }
        requestAnimationFrame(() => applyPreviewZoom());
    }

    function updatePanelToggleIcon() {
        if (!el.panelToggleBtn) return;
        const collapsed = el.body.classList.contains('panel-collapsed');
        const iconName = collapsed ? 'panel-left-open' : 'panel-left-close';
        el.panelToggleBtn.setAttribute('aria-label', collapsed ? 'Show setup panel' : 'Hide setup panel');
        el.panelToggleBtn.setAttribute('title', collapsed ? 'Show setup panel' : 'Hide setup panel');
        el.panelToggleBtn.innerHTML = `<i data-lucide="${iconName}" class="w-4 h-4"></i>`;
        refreshIcons(el.panelToggleBtn);
    }

    // ===== SIZE, STRIP ORDER & WORD BANK STATE ===============================

    function closestPresetKey(val, map) {
        let bestKey = '';
        let bestDiff = Infinity;
        for (const k in map) {
            const diff = Math.abs(map[k] - val);
            if (diff < bestDiff) {
                bestDiff = diff;
                bestKey = k;
            }
        }
        return bestDiff <= 2 ? bestKey : '';
    }

    function syncSizeControls() {
        el.wallPtSlider.value = String(wallPt);
        el.wallPtVal.textContent = `${wallPt}pt`;
        el.quickWallSizeVal.textContent = `${wallPt}pt`;

        el.wsPtSlider.value = String(wsPt);
        el.wsPtVal.textContent = `${wsPt}pt`;
        el.quickWsSizeVal.textContent = `${wsPt}pt`;

        const wallPreset = closestPresetKey(wallPt, WALL_SIZE_PRESETS);
        document.querySelectorAll('[data-wall-pt]').forEach((btn) => {
            btn.classList.toggle('active', Number(btn.dataset.wallPt) === wallPt);
        });
        if (wallPreset) setRadio('wall-size', wallPreset);

        const wsPreset = closestPresetKey(wsPt, WS_SIZE_PRESETS);
        document.querySelectorAll('[data-ws-pt]').forEach((btn) => {
            btn.classList.toggle('active', Number(btn.dataset.wsPt) === wsPt);
        });
        if (wsPreset) setRadio('ws-size', wsPreset);
    }

    function setWallPt(nextPt, shouldPersist = true) {
        wallPt = clamp(nextPt, 16, 44, 26);
        syncSizeControls();
        if (currentView === 'wall') renderCurrentView();
        if (shouldPersist) persistState();
    }

    function setWsPt(nextPt, shouldPersist = true) {
        wsPt = clamp(nextPt, 11, 24, 16);
        syncSizeControls();
        if (currentView === 'worksheet' || currentView === 'key') renderCurrentView();
        if (shouldPersist) persistState();
    }

    function ensureStripOrder(forceReshuffle = false) {
        const count = doc.sentences.length;
        const shuffleOn = el.shuffleStrips.checked;
        if (!count) {
            stripOrder = [];
            return stripOrder;
        }
        if (!shuffleOn) {
            stripOrder = Array.from({ length: count }, (_, i) => i);
            return stripOrder;
        }
        const validExisting = stripOrder.length === count && new Set(stripOrder).size === count &&
            stripOrder.every((idx) => idx >= 0 && idx < count);
        if (!forceReshuffle && validExisting) return stripOrder;
        stripOrder = fisherYatesShuffle(Array.from({ length: count }, (_, i) => i));
        return stripOrder;
    }

    function getBlankedIndices() {
        const indices = [];
        for (let i = 0; i < doc.words.length; i++) {
            if (blanked[i]) indices.push(i);
        }
        return indices;
    }

    function getBlankedWordsList() {
        const words = [];
        for (let i = 0; i < doc.words.length; i++) {
            if (blanked[i]) words.push(doc.words[i]);
        }
        return words;
    }

    function getOrderedWordBank(forceReshuffle = false) {
        const indices = getBlankedIndices();
        if (!indices.length) {
            wordBankOrder = [];
            cachedBankSig = '';
            return [];
        }
        const orderMode = choice('bank-order', 'shuffled');
        if (orderMode === 'alpha') {
            return indices
                .map((idx) => doc.words[idx])
                .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
        }
        const sig = indices.map((idx) => `${idx}:${doc.words[idx]}`).join('\0');
        if (forceReshuffle || sig !== cachedBankSig || wordBankOrder.length !== indices.length) {
            wordBankOrder = fisherYatesShuffle(indices);
            cachedBankSig = sig;
        }
        return wordBankOrder.map((idx) => doc.words[idx]);
    }

    // ===== PERSISTENCE =======================================================

    function getWorkspaceData() {
        const wallPreset = closestPresetKey(wallPt, WALL_SIZE_PRESETS) || choice('wall-size', 'large');
        const wsPreset = closestPresetKey(wsPt, WS_SIZE_PRESETS) || choice('ws-size', 'medium');
        return {
            title: el.title.value,
            subtitle: el.subtitle.value,
            source: el.source.value,
            blanked: Array.from(blanked),
            blankMode: choice('blank-mode', 'percent'),
            blankTarget: el.targetSelect.value || 'content',
            randPct: clamp(el.slider.value, 10, 60, 25),
            nthStep: clamp(el.nthInput.value, 2, 12, 4),
            wallFormat: choice('wall-format', 'poster'),
            stripCols: choice('strip-cols', '1'),
            stripNumbers: el.stripNumbers.checked,
            shuffleStrips: el.shuffleStrips.checked,
            stripOrder: stripOrder.slice(),
            wallSize: wallPreset,
            wallPt,
            blankStyle: choice('blank-style', 'line'),
            showStudentMeta: el.showMetaToggle.checked,
            wordBank: el.wordBankToggle.checked,
            bankOrder: choice('bank-order', 'shuffled'),
            wsSize: wsPreset,
            wsPt,
            orient: choice('page-orient', 'portrait'),
            view: currentView,
            activeSetId: rdSetsLib ? rdSetsLib.getActiveId() : null,
        };
    }

    function applyWorkspaceData(data, opts = {}) {
        if (!data) return;
        el.title.value = typeof data.title === 'string' ? data.title : '';
        el.subtitle.value = typeof data.subtitle === 'string' ? data.subtitle : '';
        if (typeof data.source === 'string') el.source.value = data.source;
        syncQuickInputsFromCustom();

        if (!opts.keepPrefs) {
            if (data.blankMode) setRadio('blank-mode', data.blankMode);
            if (data.blankTarget && ['content', 'long', 'all'].includes(data.blankTarget)) {
                el.targetSelect.value = data.blankTarget;
            }
            if (typeof data.randPct === 'number') el.slider.value = String(clamp(data.randPct, 10, 60, 25));
            if (typeof data.nthStep === 'number') el.nthInput.value = String(clamp(data.nthStep, 2, 12, 4));
            if (data.wallFormat) setRadio('wall-format', data.wallFormat);
            if (data.stripCols === '2' || data.stripCols === '1') setRadio('strip-cols', data.stripCols);
            if (typeof data.stripNumbers === 'boolean') el.stripNumbers.checked = data.stripNumbers;
            if (typeof data.shuffleStrips === 'boolean') el.shuffleStrips.checked = data.shuffleStrips;
            if (Array.isArray(data.stripOrder)) stripOrder = data.stripOrder.slice();
            if (typeof data.wallPt === 'number') {
                wallPt = clamp(data.wallPt, 16, 44, 26);
            } else if (data.wallSize && WALL_SIZE_PRESETS[data.wallSize]) {
                wallPt = WALL_SIZE_PRESETS[data.wallSize];
            }
            if (data.blankStyle) setRadio('blank-style', data.blankStyle);
            if (typeof data.showStudentMeta === 'boolean') el.showMetaToggle.checked = data.showStudentMeta;
            if (typeof data.wordBank === 'boolean') el.wordBankToggle.checked = data.wordBank;
            if (data.bankOrder === 'alpha' || data.bankOrder === 'shuffled') setRadio('bank-order', data.bankOrder);
            if (typeof data.wsPt === 'number') {
                wsPt = clamp(data.wsPt, 11, 24, 16);
            } else if (data.wsSize && WS_SIZE_PRESETS[data.wsSize]) {
                wsPt = WS_SIZE_PRESETS[data.wsSize];
            }
            if (data.orient === 'portrait' || data.orient === 'landscape') setRadio('page-orient', data.orient);
            if (data.view && VIEWS.includes(data.view)) currentView = data.view;
        } else if (data.wallFormat) {
            setRadio('wall-format', data.wallFormat);
        }

        wordBankOrder = [];
        cachedBankSig = '';
        syncSizeControls();
        syncModeVisibility();
        syncPageSetup();
        updateSliderLabel();
        updateTabs();
        build(Array.isArray(data.blanked) ? data.blanked : null, true);
    }

    function persistState() {
        if (rdSetsLib) {
            rdSetsLib.markDirty();
            return;
        }
        clearTimeout(persistTimer);
        persistTimer = setTimeout(() => {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(getWorkspaceData()));
            } catch (e) { /* ignore */ }
        }, 200);
    }

    function initRdSetsLibrary() {
        if (!window.KlassKitSets) return null;
        return window.KlassKitSets.create({
            id: 'rd-sets-library',
            appId: 'running-dictation',
            title: 'My Library',
            accentColor: 'blue',
            unitLabel: 'passage',
            unitLabelPlural: 'passages',
            untitledLabel: 'Untitled Passage',
            mountBar: '#sets-library-slot',
            storageKey: STORAGE_KEY,
            libraryKey: SETS_KEY,
            cloudToolKey: CLOUD_TOOL_KEY,
            useToolSetsTable: true,
            getWorkspace: () => getWorkspaceData(),
            deserializeSet: (rec) => ({
                ...rec,
                title: rec.sheetTitle ?? rec.title ?? rec.name ?? '',
                subtitle: typeof rec.subtitle === 'string' ? rec.subtitle : '',
            }),
            getSetMeta: (s) => {
                const bCount = Array.isArray(s.blanked) ? s.blanked.reduce((a, b) => a + (b ? 1 : 0), 0) : 0;
                return `${bCount} blanks`;
            },
            applyWorkspace(data, ctx) {
                if (!data || typeof data.source !== 'string') return;
                applyWorkspaceData(data, { keepPrefs: ctx?.source === 'library' });
            },
            createBlankWorkspace() {
                el.title.value = '';
                el.subtitle.value = '';
                el.source.value = '';
                syncQuickInputsFromCustom();
                undoStack = [];
                redoStack = [];
                stripOrder = [];
                wordBankOrder = [];
                cachedBankSig = '';
                build(null, true);
                setView('editor');
                if (currentMode === 'quick') el.quickSource.focus();
                else el.source.focus();
            },
            onToast: (msg, type) => showToast(msg, type),
        });
    }

    // ===== UNDO / REDO =======================================================

    function recountBlanks() {
        let count = 0;
        for (let i = 0; i < blanked.length; i++) if (blanked[i]) count++;
        blankCount = count;
    }

    function pushUndo(snapshot = null) {
        undoStack.push(snapshot ? snapshot : blanked.slice());
        if (undoStack.length > 40) undoStack.shift();
        redoStack.length = 0;
    }

    function undo() {
        if (!undoStack.length) return;
        redoStack.push(blanked.slice());
        blanked = undoStack.pop();
        recountBlanks();
        syncSpans();
        showToast('Undid last blank change', 'info');
    }

    function redo() {
        if (!redoStack.length) return;
        undoStack.push(blanked.slice());
        blanked = redoStack.pop();
        recountBlanks();
        syncSpans();
        showToast('Redid blank change', 'info');
    }

    // ===== RENDERING =========================================================

    function setNotice(msg) {
        el.notice.classList.toggle('hidden', !msg);
        el.noticeText.textContent = msg || '';
    }

    function updateUI() {
        const total = doc.words.length;
        const sentCount = doc.sentences.length;
        const empty = total === 0;
        el.stats.textContent = `${blankCount} / ${total} blanked`;
        el.passageMeta.textContent = `${total} word${total === 1 ? '' : 's'} · ${sentCount} sentence${sentCount === 1 ? '' : 's'}`;
        if (el.quickCountBadge) {
            el.quickCountBadge.textContent = `${total}w · ${blankCount} blank${blankCount === 1 ? '' : 's'}`;
        }
        el.empty.classList.toggle('hidden', !empty);
        el.area.classList.toggle('hidden', empty);
        el.reroll.disabled = empty;
        el.quickPickBlanks.disabled = empty;
        el.undo.disabled = undoStack.length === 0;
        el.redo.disabled = redoStack.length === 0;
        el.clear.disabled = blankCount === 0;
        el.printWall.disabled = empty;
        el.printSheet.disabled = empty;
        el.printKey.disabled = empty;
        el.printAll.disabled = empty;
        el.quickPrintWall.disabled = empty;
        el.quickPrintSheet.disabled = empty;
        el.quickPrintKey.disabled = empty;
        el.quickPrintAll.disabled = empty;
        el.applyBrackets.classList.toggle('hidden', !HAS_BRACKET_WORD_RE.test(el.source.value));
    }

    function buildWallBodyHTML() {
        const format = choice('wall-format', 'poster');
        if (format === 'strips') {
            const order = ensureStripOrder(false);
            const showNums = el.stripNumbers.checked;
            const colsClass = choice('strip-cols', '1') === '2' ? ' cols-2' : '';
            const stripFontPt = Math.max(12, wallPt - 4);
            const cards = order.map((sentIdx) => {
                const text = doc.sentences[sentIdx] || '';
                const numBadge = showNums ? `<span class="strip-num">#${sentIdx + 1}</span>` : '';
                return `<div class="strip-card"><span class="strip-cut-tag">✂ Cut Strip</span>${numBadge}<div class="strip-body" style="font-size:${stripFontPt}pt">${esc(text)}</div></div>`;
            }).join('');
            return `<div class="strips-grid${colsClass}">${cards}</div>`;
        }
        return `<div class="wall-text" style="font-size:${wallPt}pt">${esc(doc.text)}</div>`;
    }

    function buildHeaderTitleBlock(titleStr, subStr, tagName = 'h3') {
        const parts = [];
        if (titleStr) parts.push(`<${tagName} class="print-title-text">${esc(titleStr)}</${tagName}>`);
        if (subStr) parts.push(`<p class="wall-subtitle print-subtitle-text">${esc(subStr)}</p>`);
        return parts.join('');
    }

    function wallPreviewHTML() {
        const titleStr = getTitle();
        const subStr = getSubtitle();
        const isStrips = choice('wall-format', 'poster') === 'strips';
        const badgeText = isStrips
            ? `Cut-Out Sentence Strips (${doc.sentences.length})`
            : 'Wall Reading Poster';
        return `
            <div class="sheet-card">
                <div class="wall-header">
                    ${buildHeaderTitleBlock(titleStr, subStr, 'h3')}
                    <span class="wall-badge">${badgeText}</span>
                </div>
                ${buildWallBodyHTML()}
            </div>`;
    }

    function buildWordBankHTML() {
        const words = getOrderedWordBank(false);
        if (!el.wordBankToggle.checked || !words.length) return '';
        const items = words.map((w) => `<span>• ${esc(w)}</span>`).join('');
        return `<div class="word-bank-box"><h3>Word Bank</h3><div class="word-bank-items">${items}</div></div>`;
    }

    function worksheetPreviewHTML() {
        const titleStr = getTitle();
        const subStr = getSubtitle();
        const showMeta = el.showMetaToggle.checked;
        const style = choice('blank-style', 'line');
        const hasTextHeader = Boolean(titleStr || subStr);

        const headerHTML = (hasTextHeader || showMeta)
            ? `<div class="kk-print-header${!hasTextHeader ? ' only-meta' : ''}">
                   <div class="kk-print-title">
                       ${titleStr ? `<h1 class="print-title-text">${esc(titleStr)}</h1>` : ''}
                       ${subStr ? `<p class="print-subtitle-text">${esc(subStr)}</p>` : ''}
                   </div>
                   ${showMeta ? `
                   <div class="kk-print-meta">
                       <div class="kk-meta-line"><span>Runner:</span><span class="kk-line"></span></div>
                       <div class="kk-meta-line"><span>Writer:</span><span class="kk-line"></span></div>
                       <div class="kk-meta-line"><span>Date:</span><span class="kk-line"></span></div>
                   </div>` : ''}
               </div>`
            : '';

        return `
            <div class="sheet-card">
                ${headerHTML}
                <div class="ws-text" style="font-size:${wsPt}pt">${worksheetHTML(doc, blanked, style)}</div>
                ${buildWordBankHTML()}
            </div>`;
    }

    function keyPreviewHTML() {
        const titleStr = getTitle();
        const blankWords = getBlankedWordsList();
        const keyFontPt = Math.max(12, Math.min(18, wsPt - 1));
        const listItems = blankWords.map((w) => `<li>${esc(w)}</li>`).join('');
        return `
            <div class="sheet-card">
                <div class="kk-print-header">
                    <div class="kk-print-title">
                        ${titleStr ? `<h1 class="print-title-text">${esc(titleStr)}</h1>` : ''}
                        <div class="flex items-center flex-wrap">
                            <span class="kk-print-badge kk-badge-green">Teacher Answer Key</span>
                            <span class="key-count-note">${blankWords.length} answer${blankWords.length === 1 ? '' : 's'}</span>
                        </div>
                    </div>
                </div>
                <div class="ws-text" style="font-size:${keyFontPt}pt">${keyPassageHTML(doc, blanked)}</div>
                ${blankWords.length ? `<ol class="key-list">${listItems}</ol>` : ''}
            </div>`;
    }

    const VIEW_META = {
        editor: ['Interactive Editor', 'Click or drag across words to toggle pink blanks. Pink words become blanks on the Student Worksheet.'],
        wall: ['Wall Poster / Strips (A4)', 'What Runners read on the classroom wall. Matches your printed font size and strip layout.'],
        worksheet: ['Student Worksheet (A4)', 'What Writers fill in at their desks. Customize blank clues, student header, and Word Bank.'],
        key: ['Teacher Answer Key (A4)', 'Numbered answers highlighted in sequence for quick checking.'],
    };

    function renderCurrentView() {
        const [title, sub] = VIEW_META[currentView] || VIEW_META.editor;
        el.previewTitle.textContent = title;
        el.previewSubtitle.textContent = sub;

        if (!doc.words.length) {
            el.area.innerHTML = '';
            spans = [];
            setNotice('');
            return;
        }

        if (currentView === 'editor') {
            setNotice(blankCount === 0 ? 'No words blanked yet. Click words below or press Mix Up in Blank Settings.' : '');
            el.area.className = 'font-body text-xl';
            el.area.innerHTML = editorHTML(doc, blanked);
            spans = Array.from(el.area.querySelectorAll('.word'));
            return;
        }

        spans = [];
        el.area.className = 'font-body';
        if (currentView === 'wall') {
            setNotice('');
            el.area.innerHTML = wallPreviewHTML();
        } else if (currentView === 'worksheet') {
            setNotice(blankCount === 0 ? 'No blanks selected yet — the worksheet currently shows the full text.' : '');
            el.area.innerHTML = worksheetPreviewHTML();
        } else {
            setNotice(blankCount === 0 ? 'No blanks selected yet.' : '');
            el.area.innerHTML = keyPreviewHTML();
        }
    }

    function refreshSpanRange(lo, hi) {
        const end = Math.min(hi, spans.length - 1);
        for (let i = Math.max(0, lo); i <= end; i++) {
            spans[i].classList.toggle('blanked', Boolean(blanked[i]));
        }
    }

    function syncSpans() {
        if (currentView === 'editor' && spans.length === blanked.length && spans.length) {
            refreshSpanRange(0, spans.length - 1);
            setNotice(blankCount === 0 ? 'No words blanked yet. Click words below or press Mix Up in Blank Settings.' : '');
        } else {
            renderCurrentView();
        }
        updateUI();
        persistState();
    }

    function build(initialBlanked = null, skipSave = false) {
        const oldWords = doc.words;
        const oldBlanked = blanked;
        const textChanged = el.source.value !== builtSource;
        doc = parse(el.source.value);
        builtSource = el.source.value;
        if (Array.isArray(initialBlanked) && initialBlanked.length === doc.words.length) {
            blanked = Uint8Array.from(initialBlanked, (x) => (x ? 1 : 0));
        } else if (initialBlanked === null && oldWords.length) {
            blanked = remapBlanked(oldWords, oldBlanked, doc.words);
        } else {
            blanked = new Uint8Array(doc.words.length);
        }
        if (textChanged) {
            undoStack = [];
            redoStack = [];
        }
        ensureStripOrder(false);
        recountBlanks();
        renderCurrentView();
        updateUI();
        if (!skipSave) persistState();
    }

    function scheduleRebuild() {
        clearTimeout(rebuildTimer);
        rebuildTimer = setTimeout(() => build(), 380);
    }

    function flushRebuild() {
        if (el.source.value !== builtSource) {
            clearTimeout(rebuildTimer);
            build();
        }
    }

    // ===== AUTO-BLANKING & INLINE BRACKETS ===================================

    function applyAutoBlanks(silent = false) {
        flushRebuild();
        const n = doc.words.length;
        if (!n) return;
        pushUndo();
        blanked.fill(0);

        const targetMode = el.targetSelect.value || 'content';
        const candidates = [];
        for (let i = 0; i < n; i++) {
            if (isBlankCandidate(doc.words[i], targetMode)) candidates.push(i);
        }
        const pool = candidates.length ? candidates : Array.from({ length: n }, (_, i) => i);
        const mode = choice('blank-mode', 'percent');

        if (mode === 'nth') {
            const step = clamp(el.nthInput.value, 2, 12, 4);
            for (let k = step - 1; k < pool.length; k += step) {
                blanked[pool[k]] = 1;
            }
        } else {
            const pct = clamp(el.slider.value, 10, 60, 25);
            const target = Math.min(pool.length, Math.max(1, Math.round((n * pct) / 100)));
            const shuffled = fisherYatesShuffle(pool);
            for (let k = 0; k < target; k++) {
                blanked[shuffled[k]] = 1;
            }
        }

        recountBlanks();
        syncSpans();
        if (!silent) showToast(`Picked ${blankCount} blank${blankCount === 1 ? '' : 's'}`, 'success');
    }

    function applyInlineBrackets() {
        const raw = el.source.value;
        if (!HAS_BRACKET_WORD_RE.test(raw)) return;
        const extracted = parseTaggedDictationSource(raw);
        const parsedDoc = parse(extracted.cleanText);
        if (!parsedDoc.words.length) return;
        el.source.value = extracted.cleanText;
        syncQuickInputsFromCustom();
        const blankArr = extracted.states.length === parsedDoc.words.length ? extracted.states : null;
        build(blankArr, false);
        showToast(`Applied ${blankCount} [bracket] blank${blankCount === 1 ? '' : 's'}`, 'success');
    }

    // ===== POINTER PAINTING (O(delta) updates) ===============================

    function paintTo(i) {
        const lo = Math.min(stroke.start, i);
        const hi = Math.max(stroke.start, i);
        const prevLo = stroke.lo;
        const prevHi = stroke.hi;
        const dirtyLo = Math.min(prevLo, lo);
        const dirtyHi = Math.max(prevHi, hi);

        for (let k = dirtyLo; k <= dirtyHi; k++) {
            const nextVal = (k >= lo && k <= hi) ? stroke.value : stroke.snapshot[k];
            if (blanked[k] !== nextVal) {
                blankCount += nextVal ? 1 : -1;
                blanked[k] = nextVal;
                if (spans[k]) spans[k].classList.toggle('blanked', Boolean(nextVal));
            }
        }

        stroke.lo = lo;
        stroke.hi = hi;
        el.stats.textContent = `${blankCount} / ${doc.words.length} blanked`;
    }

    el.area.addEventListener('pointerdown', (e) => {
        if (currentView !== 'editor' || (e.pointerType === 'mouse' && e.button !== 0)) return;
        const span = e.target.closest('.word');
        if (!span) return;
        e.preventDefault();
        const i = Number(span.dataset.i);
        stroke = {
            id: e.pointerId,
            start: i,
            last: i,
            lo: i,
            hi: i,
            value: blanked[i] ? 0 : 1,
            snapshot: blanked.slice(),
        };
        try { el.area.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        el.area.classList.add('painting');
        paintTo(i);
    });

    el.area.addEventListener('pointermove', (e) => {
        if (!stroke || e.pointerId !== stroke.id) return;
        const hit = document.elementFromPoint(e.clientX, e.clientY);
        const span = hit && hit.closest ? hit.closest('.word') : null;
        if (!span || !el.area.contains(span)) return;
        const i = Number(span.dataset.i);
        if (i === stroke.last) return;
        stroke.last = i;
        paintTo(i);
    });

    function endStroke(e) {
        if (!stroke || (e && e.pointerId !== stroke.id)) return;
        let changed = false;
        for (let k = 0; k < blanked.length; k++) {
            if (stroke.snapshot[k] !== blanked[k]) { changed = true; break; }
        }
        if (changed) pushUndo(stroke.snapshot);
        stroke = null;
        el.area.classList.remove('painting');
        if (changed) syncSpans();
    }
    el.area.addEventListener('pointerup', endStroke);
    el.area.addEventListener('pointercancel', endStroke);
    el.area.addEventListener('lostpointercapture', endStroke);

    // ===== PRINTING (Strict A4 Parity) =======================================

    function syncPageSetup() {
        const orient = choice('page-orient', 'portrait');
        document.documentElement.dataset.orient = orient;
        el.pageStyle.textContent = `@page { size: A4 ${orient}; margin: 0; }`;
        document.querySelectorAll('[data-q-orient]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.qOrient === orient);
        });
        applyPreviewZoom();
    }

    function applyTitleToNode(node, text) {
        if (!node) return;
        node.textContent = text;
        node.classList.toggle('hidden', !text);
    }

    function preparePrint(mode) {
        flushRebuild();
        if (!doc.words.length) return;
        syncPageSetup();
        document.documentElement.dataset.print = mode;

        const titleStr = getTitle();
        const subStr = getSubtitle();
        const isStrips = choice('wall-format', 'poster') === 'strips';
        const showMeta = el.showMetaToggle.checked;

        // Wall Page
        applyTitleToNode(el.printWallTitle, titleStr);
        applyTitleToNode(el.printWallSubtitle, subStr);
        el.printWallBadge.textContent = isStrips
            ? `Cut-Out Sentence Strips (${doc.sentences.length})`
            : 'Wall Reading Poster';
        el.printWallContent.innerHTML = buildWallBodyHTML();

        // Student Worksheet Page
        const hasWsText = Boolean(titleStr || subStr);
        applyTitleToNode(el.printWsTitle, titleStr);
        applyTitleToNode(el.printWsSubtitle, subStr);
        el.printWsMeta.classList.toggle('hidden', !showMeta);
        el.printWsHeader.classList.toggle('hidden', !hasWsText && !showMeta);
        el.printWsHeader.classList.toggle('only-meta', !hasWsText && showMeta);

        el.printWsContent.style.fontSize = `${wsPt}pt`;
        el.printWsContent.innerHTML = worksheetHTML(doc, blanked, choice('blank-style', 'line'));

        const bankWords = getOrderedWordBank(false);
        if (el.wordBankToggle.checked && bankWords.length > 0) {
            const frag = document.createDocumentFragment();
            for (let i = 0; i < bankWords.length; i++) {
                const s = document.createElement('span');
                s.textContent = `• ${bankWords[i]}`;
                frag.appendChild(s);
            }
            el.printWordBankItems.replaceChildren(frag);
            el.printWordBank.classList.remove('hidden');
        } else {
            el.printWordBank.classList.add('hidden');
        }

        // Teacher Answer Key Page
        applyTitleToNode(el.printKeyTitle, titleStr);
        const keyFontPt = Math.max(12, Math.min(18, wsPt - 1));
        el.printKeyPassage.style.fontSize = `${keyFontPt}pt`;
        el.printKeyPassage.innerHTML = keyPassageHTML(doc, blanked);
        el.printKeyList.innerHTML = getBlankedWordsList().map((w) => `<li>${esc(w)}</li>`).join('');
    }

    function printDocument(mode) {
        flushRebuild();
        if (!doc.words.length) {
            showToast('Add a passage first', 'warning');
            return;
        }
        printMode = mode;
        preparePrint(mode);
        window.print();
    }

    window.addEventListener('beforeprint', () => preparePrint(printMode || 'all'));
    window.addEventListener('afterprint', () => {
        el.printWallContent.textContent = '';
        el.printWsContent.textContent = '';
        el.printWordBankItems.textContent = '';
        el.printKeyPassage.textContent = '';
        el.printKeyList.textContent = '';
        delete document.documentElement.dataset.print;
        printMode = null;
    });

    // ===== VIEW, THEME & VISIBILITY ==========================================

    function syncModeVisibility() {
        const isNth = choice('blank-mode', 'percent') === 'nth';
        el.percentBox.classList.toggle('hidden', isNth);
        el.nthBox.classList.toggle('hidden', !isNth);

        const isStrips = choice('wall-format', 'poster') === 'strips';
        el.stripOptions.classList.toggle('hidden', !isStrips);
        el.reshuffleStrips.classList.toggle('hidden', !isStrips || !el.shuffleStrips.checked);

        const showBank = el.wordBankToggle.checked;
        el.wordBankOrderRow.classList.toggle('hidden', !showBank);
        el.reshuffleBank.classList.toggle('hidden', !showBank || choice('bank-order', 'shuffled') === 'alpha');

        const format = choice('wall-format', 'poster');
        document.querySelectorAll('[data-q-format]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.qFormat === format);
        });
    }

    function updateSliderLabel() {
        el.display.textContent = `${el.slider.value}%`;
    }

    function updateTabs() {
        for (let i = 0; i < el.tabButtons.length; i++) {
            const b = el.tabButtons[i];
            b.setAttribute('aria-selected', String(b.dataset.view === currentView));
        }
    }

    function setView(view) {
        if (!VIEWS.includes(view)) return;
        flushRebuild();
        currentView = view;
        updateTabs();
        renderCurrentView();
        persistState();
    }

    function setTheme(dark) {
        document.documentElement.classList.toggle('dark', dark);
        el.theme?.setAttribute('aria-pressed', String(dark));
        el.quickTheme?.setAttribute('aria-pressed', String(dark));
        try {
            localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
            localStorage.setItem('klasskit-theme', dark ? 'dark' : 'light');
        } catch (e) { /* ignore */ }
    }

    // ===== PREVIEW ZOOM ======================================================

    let currentZoomMode = (() => {
        try { return localStorage.getItem(ZOOM_KEY) || 'fit'; } catch (e) { return 'fit'; }
    })();

    function applyPreviewZoom() {
        if (!el.preview || !el.pageWrapper) return;
        let zoomVal = 1;
        if (currentZoomMode === 'fit') {
            const availW = Math.max(320, el.preview.clientWidth - 64);
            const isLand = document.documentElement.dataset.orient === 'landscape';
            const pagePx = isLand ? 1122 : 794;
            zoomVal = Math.min(1, Math.max(0.35, +(availW / pagePx).toFixed(2)));
        } else {
            zoomVal = parseFloat(currentZoomMode) || 1;
        }
        el.pageWrapper.style.zoom = String(zoomVal);

        for (const k in el.zoomButtons) {
            const btn = el.zoomButtons[k];
            if (!btn) continue;
            const active = currentZoomMode === k;
            btn.classList.toggle('bg-blue', active);
            btn.classList.toggle('text-on-blue', active);
            btn.classList.toggle('text-ink-muted', !active);
        }
    }

    window.setPreviewZoom = function (mode) {
        currentZoomMode = String(mode);
        try { localStorage.setItem(ZOOM_KEY, currentZoomMode); } catch (e) { /* ignore */ }
        applyPreviewZoom();
    };

    window.addEventListener('resize', () => {
        if (currentZoomMode !== 'fit' || resizeRaf) return;
        resizeRaf = requestAnimationFrame(() => {
            resizeRaf = 0;
            applyPreviewZoom();
        });
    });

    // ===== CLASSROOM TIMER (Lazy Web Audio) ==================================

    function playTimerChime() {
        if (timerMuted) return;
        try {
            if (!audioCtx) {
                const Ctx = window.AudioContext || window.webkitAudioContext;
                if (!Ctx) return;
                audioCtx = new Ctx();
            }
            if (audioCtx.state === 'suspended') audioCtx.resume();
            const now = audioCtx.currentTime;
            [523.25, 659.25, 783.99].forEach((freq, i) => {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, now + i * 0.16);
                gain.gain.setValueAtTime(0.001, now + i * 0.16);
                gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.16 + 0.03);
                gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.55);
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.start(now + i * 0.16);
                osc.stop(now + i * 0.16 + 0.58);
            });
        } catch (e) { /* ignore audio failures */ }
    }

    function renderTimer() {
        const mins = Math.floor(timerRemainingSec / 60);
        const secs = timerRemainingSec % 60;
        el.timerDisplay.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        el.timerDisplay.classList.toggle('is-warning', timerRemainingSec > 0 && timerRemainingSec <= 30);
        el.timerDisplay.classList.toggle('is-done', timerRemainingSec === 0);
        if (timerInterval) {
            el.timerLabel.textContent = 'Running — Go!';
            el.timerStartBtn.innerHTML = '<i data-lucide="pause" class="w-4 h-4"></i> Pause';
        } else if (timerRemainingSec === 0) {
            el.timerLabel.textContent = 'Time is up!';
            el.timerStartBtn.innerHTML = '<i data-lucide="play" class="w-4 h-4"></i> Restart';
        } else {
            el.timerLabel.textContent = 'Ready for runners';
            el.timerStartBtn.innerHTML = '<i data-lucide="play" class="w-4 h-4"></i> Start';
        }
        refreshIcons(el.timerStartBtn);
    }

    function stopTimerInterval() {
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
    }

    function toggleTimer() {
        if (timerInterval) {
            stopTimerInterval();
            renderTimer();
            return;
        }
        if (timerRemainingSec === 0) timerRemainingSec = timerDurationSec;
        timerInterval = setInterval(() => {
            if (timerRemainingSec > 0) {
                timerRemainingSec--;
                if (timerRemainingSec === 0) {
                    stopTimerInterval();
                    playTimerChime();
                    showToast('Time is up!', 'warning');
                }
                renderTimer();
            }
        }, 1000);
        renderTimer();
    }

    function setTimerSeconds(sec) {
        stopTimerInterval();
        timerDurationSec = clamp(sec, 30, 3600, 300);
        timerRemainingSec = timerDurationSec;
        renderTimer();
    }

    // ===== MODALS ============================================================

    function openModalEl(modalEl) {
        modalEl.classList.remove('hidden');
        modalEl.classList.add('flex');
        refreshIcons(modalEl);
    }

    function closeModalEl(modalEl) {
        modalEl.classList.add('hidden');
        modalEl.classList.remove('flex');
    }

    // ===== BULK IMPORT & READY-TO-USE PASSAGES ===============================

    const RD_TEMPLATE = `// ============================================================
//  KLASSKIT RUNNING DICTATION IMPORT TEMPLATE
//  Lines starting with // or single # are ignored comments.
// ============================================================
//
// Format per passage (start new passages with ## Title or ---):
// ## Activity Title
// > Optional subtitle or student instructions
// @A1   (optional level: A1, A2, B1, B1+, B2, B2+, C1, C2)
// !poster   or   !strips   (optional Wall layout preference)
// Write your passage or numbered sentences below.
// Wrap words in [brackets] to pre-select Worksheet blanks!
// (If no [brackets] are used, automatic blanks apply.)

## A Rainy Walk Home
> Listen to your runner and fill in the missing words.
@A1
!poster
After school, [Maya] opened her [umbrella] and walked down the quiet [street]. Warm rain splashed on her [yellow] boots as she hurried [home].

At the corner [bakery], her father was waiting with two hot [cinnamon] buns.

---

## Kitchen Safety Rules
@A2
!strips
1. Always [wash] your hands with soap before touching [fresh] food.
2. Keep sharp [knives] away from the edge of the [counter].
3. Turn pot [handles] inward so nobody knocks them [over].
4. Use thick oven [gloves] whenever lifting hot trays.`;

    let importModal = null;

    function initBulkImport() {
        if (!window.KlassKitBulkImport) return null;
        return window.KlassKitBulkImport.create({
            id: 'rd-import-overlay',
            title: 'Paste Passages',
            subtitle: 'Copy AI template or paste marked passages',
            accentColor: 'orange',
            unitLabel: 'passage',
            unitLabelPlural: 'passages',
            guideItems: [
                { label: 'Title & Splitter', syntax: '## My Title', color: 'orange', desc: 'Sets Activity Title and starts a new passage block (or use ---).' },
                { label: 'Subtitle', syntax: '> Instructions', color: 'blue', desc: 'Optional subtitle shown under the worksheet title.' },
                { label: 'Pre-Mark Blanks', syntax: 'a [quiet] street', color: 'pink', desc: 'Words in [brackets] become exact Worksheet blanks. Omit for auto-blanks.' },
                { label: 'Level & Layout', syntax: '@A1 / !strips', color: 'green', desc: 'Optional CEFR badge and Poster/Strips layout preference.' },
            ],
            tips: [
                '<strong>Paragraphs:</strong> Blank lines stay inside a passage until the next <code>## Title</code> or <code>---</code>.',
                '<strong>Comments:</strong> Lines starting with <code>//</code> or single <code>#</code> are ignored.',
            ],
            placeholder: `## My Daily Routine\n> Listen carefully and spell each word.\n@A1\n!poster\nEvery day, Marco [wakes] up at six [thirty] and eats a quick [breakfast].`,
            template: RD_TEMPLATE,
            sample: `## The Night Market\n> Read the wall poster and fill in every blank.\n@A2\n!poster\nEvery [Friday] evening, bright [lanterns] glow above the narrow market lane. Families gather beside steaming noodle [stalls] while street musicians play cheerful [melodies].\n\n---\n\n## Three Morning Habits\n@A1\n!strips\n1. Drink a full [glass] of water right after waking [up].\n2. Open the bedroom [curtains] to let natural sunlight [inside].\n3. Pack your school [backpack] before eating [breakfast].`,
            options: [
                { id: 'saveToLibrary', label: 'Save imported passage(s) to My Library', defaultChecked: true },
            ],
            parse: parseRunningDictationImport,
            onCopyTemplate: () => showToast('Template copied — paste into any AI or editor!', 'success'),
            onImport: async (result, opts) => {
                const items = result.items || [];
                if (!items.length) return false;

                const toPayload = (item) => ({
                    ...getWorkspaceData(),
                    title: item.title || '',
                    subtitle: item.subtitle || '',
                    source: item.source,
                    blanked: item.markedBlanks > 0 ? item.blanked : new Array(item.wordCount).fill(0),
                    wallFormat: item.wallFormat || choice('wall-format', 'poster'),
                });

                const first = items[0];
                const firstPayload = toPayload(first);

                if ((opts.saveToLibrary || items.length > 1) && rdSetsLib) {
                    for (let i = items.length - 1; i >= 1; i--) {
                        const extraItem = items[i];
                        const label = extraItem.title || `Imported Passage ${i + 1}`;
                        const setName = extraItem.level ? `[${extraItem.level}] ${label}` : label;
                        await rdSetsLib.saveSetWithTitle(setName, {
                            saveAsCopy: true,
                            data: toPayload(extraItem),
                            activate: false,
                            silent: true,
                        });
                    }
                    const firstLabel = first.title || 'Imported Passage';
                    const firstName = first.level ? `[${first.level}] ${firstLabel}` : firstLabel;
                    const savedFirst = await rdSetsLib.saveSetWithTitle(firstName, {
                        saveAsCopy: true,
                        data: firstPayload,
                        activate: true,
                        silent: true,
                    });
                    applyWorkspaceData({ ...firstPayload, activeSetId: savedFirst?.id ?? null }, { keepPrefs: !first.wallFormat });
                } else {
                    if (rdSetsLib) rdSetsLib.detachActiveSet();
                    applyWorkspaceData({ ...firstPayload, activeSetId: null }, { keepPrefs: !first.wallFormat });
                }

                if (first.markedBlanks === 0) applyAutoBlanks(true);
                setView('editor');
                persistState();
                rdSetsLib?.renderBar();

                showToast(
                    items.length === 1
                        ? `Imported "${first.title || 'passage'}"`
                        : `Imported ${items.length} passages & saved to My Library`,
                    'success'
                );
                return true;
            },
        });
    }

    async function loadStarterPresets() {
        if (!window.KlassKitBulkImport) return;
        await window.KlassKitBulkImport.mountPresets({
            container: el.presetsSlot,
            url: 'presets.json',
            title: 'Ready-to-Use Passages',
            collapsible: true,
            getMeta: (p) => ({
                icon: p.wallFormat === 'strips' ? 'scissors' : 'file-text',
                label: p.wallFormat === 'strips' ? 'Strips' : 'Poster',
            }),
            onSelect: (preset) => {
                const extracted = parseTaggedDictationSource(preset.taggedSource || '');
                const parsedDoc = parse(extracted.cleanText);
                const blankArr = extracted.states.length === parsedDoc.words.length ? extracted.states : [];

                if (rdSetsLib) rdSetsLib.detachActiveSet();
                applyWorkspaceData({
                    title: preset.title || '',
                    subtitle: preset.subtitle || '',
                    source: extracted.cleanText,
                    blanked: blankArr,
                    wallFormat: preset.wallFormat || 'poster',
                    activeSetId: null,
                }, { keepPrefs: !preset.wallFormat });
                if (!blankArr.some(Boolean)) applyAutoBlanks(true);
                persistState();
                rdSetsLib?.renderBar();
                showToast(`Loaded "${preset.title}" (${preset.level})`, 'success');
            },
        });
    }

    // ===== ACTIONS & EVENT WIRING ============================================

    async function loadExample() {
        if (el.source.value.trim()) {
            const ok = await showConfirm('Load Example?', 'Replace the current passage and blanks with the example story?', 'Load Example');
            if (!ok) return;
        }
        if (rdSetsLib) rdSetsLib.detachActiveSet();
        el.title.value = EXAMPLE_TITLE;
        el.subtitle.value = EXAMPLE_SUBTITLE;
        el.source.value = DEFAULT_PASSAGE;
        syncQuickInputsFromCustom();
        build(null, true);
        applyAutoBlanks(true);
        persistState();
        rdSetsLib?.renderBar();
        showToast('Example passage loaded', 'success');
    }

    async function clearPassageText() {
        if (!el.source.value.trim()) return;
        const ok = await showConfirm('Clear Passage?', 'Remove the passage text and all of its blanks?', 'Clear Text');
        if (!ok) return;
        el.source.value = '';
        syncQuickInputsFromCustom();
        build();
        showToast('Passage cleared', 'info');
        (currentMode === 'quick' ? el.quickSource : el.source).focus();
    }

    function wireEvents() {
        el.btnQcQuick?.addEventListener('click', () => setUiMode('quick'));
        el.btnQcCustom?.addEventListener('click', () => setUiMode('custom'));
        el.panelToggleBtn?.addEventListener('click', () => {
            el.body.classList.toggle('panel-collapsed');
            updatePanelToggleIcon();
            requestAnimationFrame(() => applyPreviewZoom());
        });

        // View tabs (delegated)
        el.tabButtons.forEach((btn) => {
            btn.addEventListener('click', () => setView(btn.dataset.view));
        });

        // Title & subtitle (Custom & Quick)
        el.title.addEventListener('input', () => {
            syncQuickInputsFromCustom();
            if (currentView !== 'editor') renderCurrentView();
            persistState();
        });
        el.quickTitle.addEventListener('input', () => {
            el.title.value = el.quickTitle.value;
            if (currentView !== 'editor') renderCurrentView();
            persistState();
        });
        el.subtitle.addEventListener('input', () => {
            if (currentView !== 'editor') renderCurrentView();
            persistState();
        });

        // Passage text (Custom & Quick)
        el.source.addEventListener('input', () => {
            syncQuickInputsFromCustom();
            updateUI();
            persistState();
            scheduleRebuild();
        });
        el.quickSource.addEventListener('input', () => {
            el.source.value = el.quickSource.value;
            updateUI();
            persistState();
            scheduleRebuild();
        });

        el.applyBrackets.addEventListener('click', applyInlineBrackets);

        // Quick mode buttons
        el.quickNew.addEventListener('click', () => rdSetsLib?.createNew());
        el.quickLibrary.addEventListener('click', () => {
            if (rdSetsLib) rdSetsLib.openLibrary();
            else showToast('Saved Library is still loading', 'info');
        });
        el.quickExample.addEventListener('click', loadExample);
        el.quickImport.addEventListener('click', () => importModal?.open());
        el.quickClear.addEventListener('click', clearPassageText);
        el.quickPickBlanks.addEventListener('click', () => applyAutoBlanks(false));

        document.querySelectorAll('[data-q-orient]').forEach((btn) => {
            btn.addEventListener('click', () => {
                setRadio('page-orient', btn.dataset.qOrient);
                syncPageSetup();
                persistState();
            });
        });

        document.querySelectorAll('[data-q-format]').forEach((btn) => {
            btn.addEventListener('click', () => {
                setRadio('wall-format', btn.dataset.qFormat);
                syncModeVisibility();
                if (currentView === 'wall') renderCurrentView();
                else setView('wall');
                persistState();
            });
        });

        el.quickWallSizeDown.addEventListener('click', () => setWallPt(wallPt - 2));
        el.quickWallSizeUp.addEventListener('click', () => setWallPt(wallPt + 2));
        el.quickWsSizeDown.addEventListener('click', () => setWsPt(wsPt - 1));
        el.quickWsSizeUp.addEventListener('click', () => setWsPt(wsPt + 1));

        // Blank settings
        document.querySelectorAll('input[name="blank-mode"]').forEach((r) => {
            r.addEventListener('change', () => {
                syncModeVisibility();
                applyAutoBlanks(false);
            });
        });
        el.targetSelect.addEventListener('change', () => applyAutoBlanks(false));
        el.slider.addEventListener('input', () => {
            updateSliderLabel();
            persistState();
        });
        el.slider.addEventListener('change', () => applyAutoBlanks(false));
        el.nthInput.addEventListener('change', () => applyAutoBlanks(false));

        el.reroll.addEventListener('click', () => applyAutoBlanks(false));
        el.undo.addEventListener('click', undo);
        el.redo.addEventListener('click', redo);
        el.clear.addEventListener('click', async () => {
            if (!blankCount) return;
            const ok = await showConfirm('Clear All Blanks?', `Remove all ${blankCount} blanks from the worksheet? You can undo this.`, 'Clear All');
            if (!ok) return;
            pushUndo();
            blanked.fill(0);
            recountBlanks();
            syncSpans();
            showToast('All blanks cleared', 'info');
        });

        // Wall & Worksheet settings
        document.querySelectorAll('input[name="wall-format"], input[name="strip-cols"], input[name="blank-style"], input[name="bank-order"]').forEach((r) => {
            r.addEventListener('change', () => {
                syncModeVisibility();
                if (currentView !== 'editor') renderCurrentView();
                persistState();
            });
        });

        el.stripNumbers.addEventListener('change', () => {
            if (currentView === 'wall') renderCurrentView();
            persistState();
        });
        el.shuffleStrips.addEventListener('change', () => {
            ensureStripOrder(el.shuffleStrips.checked);
            syncModeVisibility();
            if (currentView === 'wall') renderCurrentView();
            persistState();
        });
        el.reshuffleStrips.addEventListener('click', () => {
            ensureStripOrder(true);
            if (currentView === 'wall') renderCurrentView();
            persistState();
            showToast('Strips shuffled', 'info');
        });

        el.wallPtSlider.addEventListener('input', () => setWallPt(el.wallPtSlider.value, false));
        el.wallPtSlider.addEventListener('change', () => persistState());
        document.querySelectorAll('[data-wall-pt]').forEach((btn) => {
            btn.addEventListener('click', () => setWallPt(Number(btn.dataset.wallPt)));
        });

        el.wsPtSlider.addEventListener('input', () => setWsPt(el.wsPtSlider.value, false));
        el.wsPtSlider.addEventListener('change', () => persistState());
        document.querySelectorAll('[data-ws-pt]').forEach((btn) => {
            btn.addEventListener('click', () => setWsPt(Number(btn.dataset.wsPt)));
        });

        el.showMetaToggle.addEventListener('change', () => {
            if (currentView === 'worksheet') renderCurrentView();
            persistState();
        });
        el.wordBankToggle.addEventListener('change', () => {
            syncModeVisibility();
            if (currentView === 'worksheet') renderCurrentView();
            persistState();
        });
        el.reshuffleBank.addEventListener('click', () => {
            getOrderedWordBank(true);
            if (currentView === 'worksheet') renderCurrentView();
            showToast('Word bank shuffled', 'info');
        });

        document.querySelectorAll('input[name="page-orient"]').forEach((r) => {
            r.addEventListener('change', () => {
                syncPageSetup();
                persistState();
            });
        });

        // Print actions (Quick + Custom)
        el.printWall.addEventListener('click', () => printDocument('wall'));
        el.printSheet.addEventListener('click', () => printDocument('sheet'));
        el.printKey.addEventListener('click', () => printDocument('key'));
        el.printAll.addEventListener('click', () => printDocument('all'));
        el.quickPrintWall.addEventListener('click', () => printDocument('wall'));
        el.quickPrintSheet.addEventListener('click', () => printDocument('sheet'));
        el.quickPrintKey.addEventListener('click', () => printDocument('key'));
        el.quickPrintAll.addEventListener('click', () => printDocument('all'));

        // Theme toggles
        const toggleDark = () => setTheme(!document.documentElement.classList.contains('dark'));
        el.theme?.addEventListener('click', toggleDark);
        el.quickTheme?.addEventListener('click', toggleDark);

        // Help modal
        el.help?.addEventListener('click', () => openModalEl(el.helpModal));
        el.quickHelp?.addEventListener('click', () => openModalEl(el.helpModal));
        el.helpClose?.addEventListener('click', () => closeModalEl(el.helpModal));
        el.helpGotIt?.addEventListener('click', () => closeModalEl(el.helpModal));
        el.helpModal?.addEventListener('click', (e) => { if (e.target === el.helpModal) closeModalEl(el.helpModal); });

        // Timer modal
        el.timerOpenBtn?.addEventListener('click', () => {
            renderTimer();
            openModalEl(el.timerModal);
        });
        el.timerClose?.addEventListener('click', () => closeModalEl(el.timerModal));
        el.timerModal?.addEventListener('click', (e) => { if (e.target === el.timerModal) closeModalEl(el.timerModal); });
        el.timerStartBtn?.addEventListener('click', toggleTimer);
        el.timerResetBtn?.addEventListener('click', () => setTimerSeconds(timerDurationSec));
        el.timerMuteBtn?.addEventListener('click', () => {
            timerMuted = !timerMuted;
            el.timerMuteBtn.setAttribute('aria-pressed', String(timerMuted));
            el.timerMuteBtn.setAttribute('title', timerMuted ? 'Unmute chime' : 'Mute chime');
            el.timerMuteBtn.innerHTML = `<i data-lucide="${timerMuted ? 'volume-x' : 'volume-2'}" class="w-4 h-4"></i>`;
            refreshIcons(el.timerMuteBtn);
        });
        document.querySelectorAll('[data-timer-set]').forEach((btn) => {
            btn.addEventListener('click', () => setTimerSeconds(Number(btn.dataset.timerSet)));
        });
        document.querySelectorAll('[data-timer-delta]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const delta = Number(btn.dataset.timerDelta);
                if (!timerInterval) {
                    setTimerSeconds(timerDurationSec + delta);
                } else {
                    timerRemainingSec = clamp(timerRemainingSec + delta, 10, 3600, timerRemainingSec);
                    renderTimer();
                }
            });
        });

        // Empty / new / import / example triggers
        el.loadExample.addEventListener('click', loadExample);
        el.emptyExample.addEventListener('click', loadExample);
        el.clearText.addEventListener('click', clearPassageText);
        el.newSet.addEventListener('click', () => rdSetsLib?.createNew());
        el.openImport.addEventListener('click', () => importModal?.open());
        el.emptyImport.addEventListener('click', () => importModal?.open());

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (document.querySelector('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open, #kk-confirm-modal.open')) return;
                if (!el.timerModal.classList.contains('hidden')) { closeModalEl(el.timerModal); return; }
                if (!el.helpModal.classList.contains('hidden')) { closeModalEl(el.helpModal); return; }
                return;
            }
            const t = e.target;
            const typing = t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !['radio', 'checkbox', 'range'].includes(t.type)) || t.tagName === 'SELECT');
            if (typing) return;
            const mod = e.ctrlKey || e.metaKey;
            if (!mod) return;
            const key = e.key.toLowerCase();
            if (key === 'z' && !e.shiftKey) {
                e.preventDefault();
                undo();
            } else if ((key === 'z' && e.shiftKey) || key === 'y') {
                e.preventDefault();
                redo();
            }
        });

        window.addEventListener('pagehide', stopTimerInterval);
    }

    // ===== BOOTSTRAP =========================================================

    async function init() {
        await ensureAuth();

        updateSliderLabel();
        syncSizeControls();
        syncModeVisibility();
        updateTabs();

        importModal = initBulkImport();
        rdSetsLib = initRdSetsLibrary();

        const boot = rdSetsLib ? rdSetsLib.initLocal() : null;
        if (boot && boot.workspace && typeof boot.workspace.source === 'string') {
            applyWorkspaceData(boot.workspace);
        } else {
            // Leave Title & Subtitle empty by default (placeholders only)
            el.title.value = '';
            el.subtitle.value = '';
            el.source.value = DEFAULT_PASSAGE;
            syncQuickInputsFromCustom();
            build(null, true);
            applyAutoBlanks(true);
        }

        wireEvents();
        setUiMode(currentMode, true);
        syncPageSetup();

        const isDark = document.documentElement.classList.contains('dark');
        el.theme?.setAttribute('aria-pressed', String(isDark));
        el.quickTheme?.setAttribute('aria-pressed', String(isDark));

        renderTimer();
        refreshIcons();
        if (window.KlassKitThemePicker && typeof window.KlassKitThemePicker.autoMount === 'function') {
            window.KlassKitThemePicker.autoMount();
        }
        rdSetsLib?.renderBar();

        loadStarterPresets();
        if (rdSetsLib) {
            rdSetsLib.syncFromCloud().catch(() => {});
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
