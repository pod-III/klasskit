/* Info Gap Maker — Paired Student A / Student B Printable Worksheet Maker */
(() => {
    'use strict';

    // ===== PURE LOGIC (no DOM access) =======================================

    const WORD_RE = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
    const SENT_END_RE = /[.!?…]+["'”’)\]]*/;
    const WHITESPACE_ONLY_RE = /^\s*$/;
    const NUMBERS_ONLY_RE = /^\p{N}+$/u;
    const ANSWER_RE = /\s*\((?:answers?|ans|ask about)\s*:\s*(.*)\)\s*$/i;
    const LIST_MARK_RE = /^\s*(?:\d+[.)](?!\d)|[-•*])\s*/;
    const TAG_RE = /\[\s*([AB])\s*:\s*([^\]\n]*?)\s*\]/gi;
    const EMPTY_TAG_RE = /\[\s*[AB]\s*:\s*\]/i;
    const BAD_TAG_RE = /\[\s*([C-Zc-z])\s*:[^\]]*\]/;
    const HELPER_Q_RE = /^([AB])\s*>\s*(.+)$/i;
    const INSTR_DIRECTIVE_RE = /^@instructions?\s*:\s*(.+)$/i;
    const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    const esc = (s) => (s ? String(s).replace(/[&<>"']/g, (c) => ESCAPES[c]) : '');

    const DEFAULT_PASSAGE = `Anna works in a restaurant. She helps her mum every day. They often make cakes together on Sundays.

Bob helps his brother do homework after school. Bob and his brother also play basketball at the weekend.

Nico helps his aunt. He waters the plants, feeds the horses, and feeds the cows.`;

    const DEFAULT_HELPER_A = `Where does Anna work? (Answer: restaurant)\nWhat do they make together on Sundays? (Answer: cakes)`;
    const DEFAULT_HELPER_B = `Who does Bob help do homework after school? (Answer: brother)\nWhat animals does Nico feed? (Answer: horses and cows)`;

    const SPEAKING_TIPS = [
        '“What about number ___?”',
        '“Could you repeat that?”',
        '“How do you spell that?”',
        '“Did you say ___?”',
    ];

    const STOP_WORDS = new Set(
        (
            'the and with from that have this they their there what when where which were been into some ' +
            'a an is are was of to in on at for it he she we you i my his her our but or so as by be not do does did can will'
        ).split(' ')
    );

    const VALID_CEFR_LEVELS = new Set(['A1', 'A2', 'B1', 'B1+', 'B2', 'B2+', 'C1', 'C2']);
    const SIZE_PRESETS = { small: 13, medium: 16, large: 20 };
    const MIN_FONT_PT = 11;
    const MAX_FONT_PT = 24;
    const BLANK_WIDTH_MULT = { compact: 0.78, standard: 1, wide: 1.38 };
    const BLANK_STYLES = ['line', 'dashed', 'box'];
    const BLANK_WIDTHS = ['compact', 'standard', 'wide'];
    const VIEWS = ['editor', 'studentA', 'studentB', 'side', 'key'];
    const BRUSHES = ['cycle', 'a', 'b', 'erase'];
    const MAX_UNDO = 40;

    const STORAGE_KEY = 'klasskit_info_gap_v1';
    const SETS_KEY = 'klasskit_info_gap_sets_v1';
    const MODE_KEY = 'kk_info-gap_mode';
    const ZOOM_KEY = 'infogap_zoom';
    const CLOUD_TOOL_KEY = 'info-gap';

    const BRUSH_HINTS = {
        cycle: 'Click a word: A (pink) → B (blue) → clear. Drag to paint several words.',
        a: 'Paint A: click or drag to create pink Student A blanks.',
        b: 'Paint B: click or drag to create blue Student B blanks.',
        erase: 'Eraser: click or drag across words to clear blanks.',
    };

    const VIEW_SUBTITLES = {
        studentA: 'Student A copy — numbered blanks show the missing words A must ask about.',
        studentB: 'Student B copy — numbered blanks show the missing words B must ask about.',
        side: 'Check both copies side by side — every gap on one sheet should appear on the other.',
        key: 'Pink = missing on A, blue = missing on B. Prints as a separate Teacher Answer Key page.',
    };

    const VIEW_TITLES = {
        editor: 'Interactive Editor',
        studentA: 'Student A Sheet',
        studentB: 'Student B Sheet',
        side: 'Side-by-Side',
        key: 'Teacher Key',
    };

    function parse(raw) {
        const text = (raw || '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
        const words = [];
        const lines = [];
        if (!text) return { text, lines, words };

        for (const line of text.split('\n')) {
            const items = [];
            if (line.trim()) {
                let last = 0;
                for (const m of line.matchAll(WORD_RE)) {
                    if (m.index > last) items.push(line.slice(last, m.index));
                    items.push(words.push(m[0]) - 1);
                    last = m.index + m[0].length;
                }
                if (last < line.length) items.push(line.slice(last));
            }
            lines.push(items);
        }
        return { text, lines, words };
    }

    /** Carry blanks across a passage edit by matching unchanged words (LCS). */
    function remapState(oldWords, oldState, newWords) {
        const n = oldWords.length;
        const m = newWords.length;
        const out = new Uint8Array(m);
        if (!n || !m || !oldState) return out;

        let hasAny = false;
        for (let k = 0; k < oldState.length; k++) {
            if (oldState[k]) {
                hasAny = true;
                break;
            }
        }
        if (!hasAny) return out;

        if (n * m > 4e6) {
            const lim = Math.min(n, m);
            for (let i = 0; i < lim; i++) {
                if (oldWords[i] === newWords[i]) out[i] = oldState[i];
            }
            return out;
        }

        const W = m + 1;
        const dp = new Uint16Array((n + 1) * W);
        for (let i = n - 1; i >= 0; i--) {
            const row = i * W;
            const nextRow = (i + 1) * W;
            const ow = oldWords[i];
            for (let j = m - 1; j >= 0; j--) {
                dp[row + j] = ow === newWords[j]
                    ? dp[nextRow + j + 1] + 1
                    : Math.max(dp[nextRow + j], dp[row + j + 1]);
            }
        }
        let i = 0;
        let j = 0;
        while (i < n && j < m) {
            if (oldWords[i] === newWords[j]) {
                out[j] = oldState[i];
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

    const isContentWord = (w) => NUMBERS_ONLY_RE.test(w) || (w.length >= 3 && !STOP_WORDS.has(w.toLowerCase()));

    /** Evenly select `density`% of content words, alternating A and B. */
    function smartSplit(words, density) {
        const state = new Uint8Array(words.length);
        const pool = [];
        for (let i = 0; i < words.length; i++) {
            if (isContentWord(words[i])) pool.push(i);
        }
        if (!pool.length) return state;

        const k = Math.min(pool.length, Math.max(2, Math.round((pool.length * density) / 100)));
        const step = pool.length / k;
        const phase = Math.random() * step;
        let forA = Math.random() < 0.5;
        let lastIdx = -1;
        for (let j = 0; j < k; j++) {
            const p = Math.min(pool.length - 1, Math.floor(phase + j * step));
            const wordIdx = pool[p];
            if (wordIdx <= lastIdx) continue;
            lastIdx = wordIdx;
            state[wordIdx] = forA ? 1 : 2;
            forA = !forA;
        }
        return state;
    }

    const wordClass = (st) => (st === 1 ? 'word a-blank' : st === 2 ? 'word b-blank' : 'word');

    function editorHTML(doc, state) {
        return doc.lines
            .map((items) => {
                if (!items.length) return '<div class="ln-gap"></div>';
                const parts = new Array(items.length);
                for (let k = 0; k < items.length; k++) {
                    const it = items[k];
                    parts[k] = typeof it === 'number'
                        ? `<span class="${wordClass(state[it])}" data-i="${it}">${esc(doc.words[it])}</span>`
                        : esc(it);
                }
                return `<div class="ln">${parts.join('')}</div>`;
            })
            .join('');
    }

    /** Render Student A or B text WITHOUT putting hidden answer words in the DOM. */
    function studentHTML(doc, state, type) {
        let n = 0;
        const lineStrs = new Array(doc.lines.length);
        for (let r = 0; r < doc.lines.length; r++) {
            const items = doc.lines[r];
            const parts = new Array(items.length);
            for (let k = 0; k < items.length; k++) {
                const it = items[k];
                if (typeof it !== 'number') {
                    parts[k] = esc(it);
                } else if (state[it] === type) {
                    const len = Math.max(4, doc.words[it].length);
                    parts[k] = `<span class="blank" data-n="${++n}" style="--blank-chars:${len}" aria-label="Blank ${n}">&nbsp;</span>`;
                } else {
                    parts[k] = esc(doc.words[it]);
                }
            }
            lineStrs[r] = parts.join('');
        }
        return lineStrs.join('\n');
    }

    function keyPassageHTML(doc, state) {
        let na = 0;
        let nb = 0;
        const lineStrs = new Array(doc.lines.length);
        for (let r = 0; r < doc.lines.length; r++) {
            const items = doc.lines[r];
            const parts = new Array(items.length);
            for (let k = 0; k < items.length; k++) {
                const it = items[k];
                if (typeof it !== 'number') {
                    parts[k] = esc(it);
                } else if (state[it] === 1) {
                    parts[k] = `<span class="kw kw-a"><sup>A${++na}</sup>${esc(doc.words[it])}</span>`;
                } else if (state[it] === 2) {
                    parts[k] = `<span class="kw kw-b"><sup>B${++nb}</sup>${esc(doc.words[it])}</span>`;
                } else {
                    parts[k] = esc(doc.words[it]);
                }
            }
            lineStrs[r] = parts.join('');
        }
        return lineStrs.join('\n');
    }

    function blanksFor(doc, state, type) {
        const out = [];
        for (let i = 0; i < doc.words.length; i++) {
            if (state[i] === type) out.push(doc.words[i]);
        }
        return out;
    }

    function sentencesOf(doc) {
        const out = [];
        let cur = [];
        const flush = () => {
            if (cur.some((it) => typeof it === 'number')) out.push(cur);
            cur = [];
        };
        for (const items of doc.lines) {
            for (const it of items) {
                if (typeof it === 'number') {
                    cur.push(it);
                    continue;
                }
                let s = it;
                let m;
                while ((m = s.match(SENT_END_RE))) {
                    const end = m.index + m[0].length;
                    cur.push(s.slice(0, end));
                    flush();
                    s = s.slice(end);
                }
                if (s) cur.push(s);
            }
            flush();
        }
        return out;
    }

    function draftSentence(doc, state, sent, type) {
        let out = '';
        let sep = '';
        let group = null;
        const answers = [];
        const close = () => {
            answers.push(group.join(' '));
            group = null;
            out += '______';
        };
        for (const it of sent) {
            if (typeof it !== 'number') {
                if (group && WHITESPACE_ONLY_RE.test(it)) {
                    sep += it;
                    continue;
                }
                if (group) close();
                out += sep + it;
                sep = '';
                continue;
            }
            if (state[it] === type) {
                if (group) {
                    group.push(doc.words[it]);
                    sep = '';
                } else {
                    out += sep;
                    sep = '';
                    group = [doc.words[it]];
                }
            } else {
                if (group) close();
                out += sep + doc.words[it];
                sep = '';
            }
        }
        if (group) close();
        return { text: (out + sep).replace(/\s+/g, ' ').trim(), answers };
    }

    function draftQuestions(doc, state, type) {
        const lines = [];
        for (const sent of sentencesOf(doc)) {
            if (!sent.some((it) => typeof it === 'number' && state[it] === type)) continue;
            const d = draftSentence(doc, state, sent, type);
            lines.push(`${lines.length + 1}. "${d.text}" (Ask about: ${d.answers.join(' / ')})`);
        }
        return lines.join('\n');
    }

    function parseHelper(raw) {
        if (!raw) return [];
        const out = [];
        const rawLines = raw.split(/\r?\n/);
        for (let i = 0; i < rawLines.length; i++) {
            const line = rawLines[i].trim();
            if (!line) continue;
            const m = line.match(ANSWER_RE);
            const q = (m ? line.slice(0, m.index) : line).replace(LIST_MARK_RE, '').trim();
            if (q) out.push({ q, a: m ? m[1].trim() : '' });
        }
        return out;
    }

    function helperListHTML(items) {
        if (!items.length) return '';
        return `<ol class="helper-list">${items.map((it) => `<li>${esc(it.q)}</li>`).join('')}</ol>`;
    }

    function tipsHTML() {
        return `<span class="ig-tips-label">Speaking tips:</span>${SPEAKING_TIPS.map((t) => `<span>${esc(t)}</span>`).join('')}`;
    }

    function keyHTML(doc, state, helpers) {
        const column = (title, type, helper) => {
            const words = blanksFor(doc, state, type);
            let html = `<div class="key-col"><h3>${title}</h3>`;
            html += words.length
                ? `<ol class="key-list">${words.map((w) => `<li>${esc(w)}</li>`).join('')}</ol>`
                : '<p class="key-empty">No blanks assigned.</p>';
            if (helper && helper.length) {
                html += `<h4>Question helper</h4><ul class="key-qa">${helper
                    .map((it) => `<li>${esc(it.q)}${it.a ? ` <b>→ ${esc(it.a)}</b>` : ''}</li>`)
                    .join('')}</ul>`;
            }
            return `${html}</div>`;
        };
        return `<div class="key-grid">${column('Student A needs', 1, helpers.a)}${column('Student B needs', 2, helpers.b)}</div>`;
    }

    function clampFontPt(val) {
        const num = Number(val);
        if (!Number.isFinite(num)) return SIZE_PRESETS.medium;
        return Math.min(MAX_FONT_PT, Math.max(MIN_FONT_PT, Math.round(num)));
    }

    function sizeNameForPt(pt) {
        if (pt <= 14) return 'small';
        if (pt >= 19) return 'large';
        return 'medium';
    }

    // ===== UI & STATE =======================================================

    const $ = (id) => document.getElementById(id);

    const el = {
        console: $('game-console'),
        quickPanel: $('ws-quick-panel'),
        quickCollapse: $('ws-quick-collapse-btn'),
        quickNew: $('ws-quick-new-btn'),
        quickLibrary: $('ws-quick-library-btn'),
        quickExample: $('ws-quick-example-btn'),
        quickImport: $('ws-quick-import-btn'),
        quickInput: $('ws-quick-input'),
        quickCount: $('ws-quick-count'),
        quickSizeVal: $('quick-size-val'),
        quickDensity: $('quick-density-slider'),
        quickDensityDisplay: $('quick-density-display'),
        quickBuild: $('ws-quick-build-btn'),
        qcQuick: $('btn-qc-quick'),
        qcCustom: $('btn-qc-custom'),

        sidebar: $('sidebar'),
        toggleSidebar: $('toggle-sidebar-btn'),
        closeSidebarMobile: $('close-sidebar-mobile-btn'),
        tabContent: $('studio-tab-content'),
        tabSheet: $('studio-tab-sheet'),
        newSet: $('new-set-btn'),
        openImport: $('open-import-btn'),
        presetsSlot: $('presets-slot'),

        title: $('activity-title'),
        instructions: $('activity-instructions'),
        source: $('source-text'),
        wordCount: $('word-count'),
        loadExample: $('load-example-btn'),
        clearText: $('clear-text-btn'),
        draft: $('draft-btn'),

        density: $('density-slider'),
        densityDisplay: $('density-display'),
        autoSplit: $('auto-split-btn'),
        fontSizeSlider: $('font-size-slider'),
        fontSizeDisplay: $('font-size-display'),
        showNumbers: $('opt-show-numbers'),
        showTips: $('opt-show-tips'),

        printHint: $('print-hint'),
        printA: $('print-a-btn'),
        printB: $('print-b-btn'),
        printKey: $('print-key-btn'),
        printAll: $('print-all-btn'),

        dockEditQuick: $('ws-dock-edit-quick'),
        dockCustom: $('ws-dock-custom'),
        dockOrient: $('ws-dock-orientation'),
        dockOrientLabel: $('ws-dock-orientation-label'),
        dockSizeDown: $('dock-size-down'),
        dockSizeUp: $('dock-size-up'),
        dockSizeVal: $('dock-size-val'),
        dockPrintA: $('dock-print-a'),
        dockPrintB: $('dock-print-b'),
        dockPrintKey: $('dock-print-key'),
        dockPrintAll: $('dock-print-all'),

        theme: $('theme-btn'),
        themeIconSlot: $('theme-icon-slot'),
        help: $('help-btn'),
        helpModal: $('helpModal'),
        helpClose: $('help-close-btn'),
        helpGotIt: $('help-got-it-btn'),

        preview: $('preview'),
        pageWrapper: $('page-wrapper'),
        sheetFrame: $('sheet-frame'),
        editorToolbar: $('editor-toolbar'),
        sheetViewSubtitle: $('sheet-view-subtitle'),
        stats: $('stats'),
        countA: $('count-a'),
        countB: $('count-b'),
        balanceHint: $('balance-hint'),
        stageSplit: $('stage-split-btn'),
        swap: $('swap-btn'),
        undo: $('undo-btn'),
        redo: $('redo-btn'),
        clear: $('clear-btn'),
        previewTitle: $('preview-title'),
        previewSubtitle: $('preview-subtitle'),
        empty: $('preview-empty'),
        emptyExample: $('empty-example-btn'),
        emptyImport: $('empty-import-btn'),
        notice: $('view-notice'),
        noticeText: $('view-notice-text'),
        area: $('interactive-area'),

        pageStyle: $('page-style'),
        printArea: $('print-area'),
        keyContent: $('print-key-content'),
        keyPassage: $('print-key-passage'),
    };

    const SIDES = {
        a: {
            type: 1,
            on: $('helper-a-on'),
            input: $('helper-a'),
            card: $('helper-card-a'),
            content: $('print-a-content'),
            helperBox: $('print-a-helper'),
            qlist: $('print-a-qlist'),
            tips: $('print-a-tips'),
        },
        b: {
            type: 2,
            on: $('helper-b-on'),
            input: $('helper-b'),
            card: $('helper-card-b'),
            content: $('print-b-content'),
            helperBox: $('print-b-helper'),
            qlist: $('print-b-qlist'),
            tips: $('print-b-tips'),
        },
    };

    // Cached node collections (avoids repeated querySelectorAll in hot paths)
    const viewTabs = Array.from(document.querySelectorAll('.view-tab'));
    const studioTabs = Array.from(document.querySelectorAll('[data-studio-tab]'));
    const brushBtns = Array.from(document.querySelectorAll('[data-brush-pick]'));
    const quickOrientBtns = Array.from(document.querySelectorAll('[data-quick-orient]'));
    const quickSizeBtns = Array.from(document.querySelectorAll('[data-quick-size]'));
    const blankStyleBtns = Array.from(document.querySelectorAll('[data-blank-style-btn]'));
    const blankWidthBtns = Array.from(document.querySelectorAll('[data-blank-width-btn]'));
    const zoomBtns = Array.from(document.querySelectorAll('[data-zoom]'));
    const sizeRadios = Array.from(document.querySelectorAll('input[name="page-size"]'));
    const orientRadios = Array.from(document.querySelectorAll('input[name="page-orient"]'));

    let doc = parse('');
    let state = new Uint8Array(0);
    let spans = [];
    let countA = 0;
    let countB = 0;
    let builtSource = '';
    let printMode = null;

    let uiMode = 'quick';
    let quickCollapsed = false;
    let studioTab = 'content';
    let currentView = 'editor';
    let brush = 'cycle';
    let fontPt = SIZE_PRESETS.medium;
    let pageOrient = 'portrait';
    let blankStyle = 'line';
    let blankWidth = 'standard';
    let showNumbers = true;
    let showTips = false;
    let currentZoomMode = localStorage.getItem(ZOOM_KEY) || 'fit';

    let infoGapSetsLib = null;
    let loadedPresets = [];
    let exampleCursor = 0;
    let rebuildTimer = null;
    let persistTimer = null;
    let resizeRaf = 0;
    let undoStack = [];
    let redoStack = [];
    let stroke = null;

    const helperItems = (side) => (SIDES[side].on.checked ? parseHelper(SIDES[side].input.value) : null);
    const titleText = () => el.title.value.trim();
    const instrText = () => el.instructions.value.trim();

    function refreshIcons(root) {
        if (!window.lucide || typeof window.lucide.createIcons !== 'function') return;
        try {
            window.lucide.createIcons(root ? { root } : undefined);
        } catch (_) {
            // Safe fallback if Lucide options differ in a stub
        }
    }

    // ----- Toasts & Confirmations (reuse shared KlassKitModalToast) -----
    function showToast(message, type = 'info') {
        if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
            window.KlassKitModalToast.toast(message, type, { duration: 2500 });
        }
    }

    function showConfirm(title, message, yesLabel = 'Continue') {
        if (infoGapSetsLib && typeof infoGapSetsLib.confirm === 'function') {
            return infoGapSetsLib.confirm(title, message, yesLabel, 'triangle-alert', 'pink');
        }
        if (window.KlassKitModalToast && typeof window.KlassKitModalToast.confirm === 'function') {
            return window.KlassKitModalToast.confirm(title, message, {
                variant: 'danger',
                confirmText: yesLabel,
                cancelText: 'Cancel',
                icon: 'triangle-alert',
            });
        }
        return Promise.resolve(window.confirm(`${title}\n\n${message}`));
    }

    // ----- UI Mode (Quick / Custom) -----
    function readSavedMode() {
        try {
            const raw = localStorage.getItem(MODE_KEY);
            return raw === 'custom' ? 'custom' : 'quick';
        } catch (_) {
            return 'quick';
        }
    }

    function applyUiMode(mode, { persist = true } = {}) {
        uiMode = mode === 'custom' ? 'custom' : 'quick';
        const isQuick = uiMode === 'quick';

        if (el.console) {
            el.console.classList.toggle('kk-qc-quick', isQuick);
            el.console.classList.toggle('kk-qc-custom', !isQuick);
            el.console.classList.toggle('kk-quick-collapsed', isQuick && quickCollapsed);
        }
        if (el.qcQuick) {
            el.qcQuick.classList.toggle('active', isQuick);
            el.qcQuick.setAttribute('aria-pressed', String(isQuick));
        }
        if (el.qcCustom) {
            el.qcCustom.classList.toggle('active', !isQuick);
            el.qcCustom.setAttribute('aria-pressed', String(!isQuick));
        }
        if (el.sidebar) {
            el.sidebar.classList.toggle('hidden-panel-desktop', isQuick);
        }
        if (el.dockEditQuick) {
            el.dockEditQuick.classList.toggle('hidden', !(isQuick && quickCollapsed));
        }
        if (el.dockCustom) {
            el.dockCustom.classList.toggle('is-active', !isQuick);
        }
        updateSidebarToggleIcon(isQuick || el.sidebar.classList.contains('hidden-panel-desktop'));

        // Seamless state handoff between Quick and Custom inputs
        if (isQuick) {
            el.quickInput.value = el.source.value;
            updateQuickWordCount();
        } else {
            if (el.quickInput.value !== el.source.value && el.quickInput.value.trim()) {
                el.source.value = el.quickInput.value;
                build();
            }
        }

        if (persist) {
            try {
                localStorage.setItem(MODE_KEY, uiMode);
            } catch (_) {
                // Ignore storage quota issues
            }
        }
        scheduleZoom();
    }

    function updateSidebarToggleIcon(collapsed) {
        if (!el.toggleSidebar) return;
        const iconName = uiMode === 'quick'
            ? (quickCollapsed ? 'panel-left-open' : 'sliders-horizontal')
            : (collapsed ? 'panel-left-open' : 'panel-left-close');
        el.toggleSidebar.innerHTML = `<i data-lucide="${iconName}" id="sidebar-toggle-icon" class="w-4 h-4"></i>`;
        refreshIcons(el.toggleSidebar);
    }

    function setStudioTab(tab) {
        studioTab = tab === 'sheet' ? 'sheet' : 'content';
        for (const btn of studioTabs) {
            btn.classList.toggle('is-active', btn.dataset.studioTab === studioTab);
        }
        el.tabContent.classList.toggle('hidden', studioTab !== 'content');
        el.tabSheet.classList.toggle('hidden', studioTab !== 'sheet');
    }

    // ----- Persistence (debounced) -----
    function getWorkspaceData() {
        return {
            source: el.source.value,
            stateSource: builtSource,
            state: Array.from(state),
            title: el.title.value,
            instructions: el.instructions.value,
            helperAOn: SIDES.a.on.checked,
            helperA: SIDES.a.input.value,
            helperBOn: SIDES.b.on.checked,
            helperB: SIDES.b.input.value,
            pageSize: sizeNameForPt(fontPt),
            fontPt,
            pageOrient,
            blankStyle,
            blankWidth,
            showNumbers,
            showTips,
            brush,
            density: Number(el.density.value) || 25,
            view: currentView,
            activeSetId: infoGapSetsLib ? infoGapSetsLib.getActiveId() : null,
        };
    }

    function flushPersist() {
        clearTimeout(persistTimer);
        persistTimer = null;
        if (infoGapSetsLib) {
            infoGapSetsLib.markDirty();
        } else {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(getWorkspaceData()));
            } catch (_) {
                // Ignore storage quota errors
            }
        }
    }

    function schedulePersist() {
        clearTimeout(persistTimer);
        persistTimer = setTimeout(flushPersist, 220);
    }

    function applyWorkspaceData(data, { keepPrefs = false } = {}) {
        if (!data || typeof data !== 'object') return;
        const nextSource = typeof data.source === 'string' ? data.source : '';
        el.source.value = nextSource;
        el.quickInput.value = nextSource;
        el.title.value = typeof data.title === 'string' ? data.title : '';
        el.instructions.value = typeof data.instructions === 'string' ? data.instructions : '';
        SIDES.a.on.checked = typeof data.helperAOn === 'boolean' ? data.helperAOn : true;
        SIDES.a.input.value = typeof data.helperA === 'string' ? data.helperA : '';
        SIDES.b.on.checked = typeof data.helperBOn === 'boolean' ? data.helperBOn : true;
        SIDES.b.input.value = typeof data.helperB === 'string' ? data.helperB : '';

        if (typeof data.fontPt === 'number') {
            fontPt = clampFontPt(data.fontPt);
        } else if (data.pageSize && SIZE_PRESETS[data.pageSize]) {
            fontPt = SIZE_PRESETS[data.pageSize];
        }
        if (data.pageOrient === 'portrait' || data.pageOrient === 'landscape') {
            pageOrient = data.pageOrient;
        }
        if (BLANK_STYLES.includes(data.blankStyle)) blankStyle = data.blankStyle;
        if (BLANK_WIDTHS.includes(data.blankWidth)) blankWidth = data.blankWidth;
        if (typeof data.showNumbers === 'boolean') showNumbers = data.showNumbers;
        if (typeof data.showTips === 'boolean') showTips = data.showTips;

        if (!keepPrefs) {
            if (BRUSHES.includes(data.brush)) setBrush(data.brush, true);
            if (data.density) setDensity(data.density, true);
            if (VIEWS.includes(data.view)) currentView = data.view;
        }

        const parsedCurrent = parse(nextSource);
        const saved = Array.isArray(data.state) ? data.state : null;
        let restored = null;
        if (saved && saved.length) {
            const basis = typeof data.stateSource === 'string' ? data.stateSource : nextSource;
            const basisDoc = basis === nextSource ? parsedCurrent : parse(basis);
            if (saved.length === basisDoc.words.length) {
                restored = basisDoc.text === parsedCurrent.text
                    ? saved
                    : Array.from(remapState(basisDoc.words, saved, parsedCurrent.words));
            }
        }

        undoStack = [];
        redoStack = [];
        doc = parsedCurrent;
        builtSource = nextSource;
        state = restored
            ? Uint8Array.from(restored, (x) => (x === 1 || x === 2 ? x : 0))
            : new Uint8Array(doc.words.length);

        recountBlanks();
        syncControlsFromState();
        syncPageSetup();
        updateHelperCards();
        updateTabs();
        renderCurrentView();
        updateUI();
        updateQuickWordCount();
    }

    function initInfoGapSetsLibrary() {
        if (!window.KlassKitSets) return null;
        return window.KlassKitSets.create({
            id: 'infogap-sets-library',
            appId: 'info-gap',
            title: 'My Library',
            accentColor: 'blue',
            unitLabel: 'activity',
            unitLabelPlural: 'activities',
            untitledLabel: 'Untitled Info Gap',
            mountBar: '#sets-library-slot',
            storageKey: STORAGE_KEY,
            libraryKey: SETS_KEY,
            cloudToolKey: CLOUD_TOOL_KEY,
            useToolSetsTable: true,
            getWorkspace: () => getWorkspaceData(),
            deserializeSet: (rec) => ({
                ...rec,
                title: rec.sheetTitle ?? rec.title ?? rec.name ?? '',
            }),
            getSetMeta: (s) => {
                const st = Array.isArray(s.state) ? s.state : [];
                let a = 0;
                let b = 0;
                for (let i = 0; i < st.length; i++) {
                    if (st[i] === 1) a++;
                    else if (st[i] === 2) b++;
                }
                return `A: ${a} blanks · B: ${b} blanks`;
            },
            applyWorkspace(data, ctx) {
                if (!data || typeof data !== 'object') return;
                applyWorkspaceData(data, { keepPrefs: ctx?.source === 'library' });
            },
            createBlankWorkspace() {
                applyWorkspaceData(
                    {
                        source: '',
                        title: '',
                        instructions: '',
                        helperA: '',
                        helperB: '',
                        helperAOn: true,
                        helperBOn: true,
                        state: [],
                        activeSetId: null,
                    },
                    { keepPrefs: true }
                );
                setView('editor');
                flushPersist();
                if (uiMode === 'quick') el.quickInput.focus();
                else el.source.focus();
            },
            onToast: (msg, type) => showToast(msg, type),
        });
    }

    // ----- Undo / Redo -----
    function pushUndo() {
        undoStack.push(state.slice());
        if (undoStack.length > MAX_UNDO) undoStack.shift();
        redoStack = [];
        updateUndoRedoButtons();
    }

    function updateUndoRedoButtons() {
        el.undo.disabled = !undoStack.length;
        el.redo.disabled = !redoStack.length;
    }

    function undo() {
        if (!undoStack.length) {
            showToast('Nothing to undo', 'warning');
            return;
        }
        const prev = undoStack.pop();
        if (prev.length !== state.length) {
            undoStack = [];
            redoStack = [];
            updateUndoRedoButtons();
            return;
        }
        redoStack.push(state.slice());
        state = prev;
        recountBlanks();
        syncSpans();
        showToast('Undone', 'info');
    }

    function redo() {
        if (!redoStack.length) {
            showToast('Nothing to redo', 'warning');
            return;
        }
        const next = redoStack.pop();
        if (next.length !== state.length) {
            redoStack = [];
            updateUndoRedoButtons();
            return;
        }
        undoStack.push(state.slice());
        state = next;
        recountBlanks();
        syncSpans();
        showToast('Redone', 'info');
    }

    // ----- Sync Controls Across Quick, Custom, Preview & Print -----
    function syncControlsFromState() {
        const sizeName = sizeNameForPt(fontPt);
        for (const r of sizeRadios) r.checked = r.value === sizeName;
        for (const btn of quickSizeBtns) {
            const active = btn.dataset.quickSize === sizeName;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', String(active));
        }
        el.fontSizeSlider.value = String(fontPt);
        el.fontSizeDisplay.textContent = `${fontPt}pt`;
        el.quickSizeVal.textContent = `${fontPt}pt`;
        el.dockSizeVal.textContent = `${fontPt}pt`;

        for (const r of orientRadios) r.checked = r.value === pageOrient;
        for (const btn of quickOrientBtns) {
            const active = btn.dataset.quickOrient === pageOrient;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', String(active));
        }
        el.dockOrientLabel.textContent = pageOrient === 'landscape' ? 'Landscape' : 'Portrait';
        el.dockOrient.setAttribute('aria-pressed', String(pageOrient === 'landscape'));

        for (const btn of blankStyleBtns) btn.classList.toggle('is-active', btn.dataset.blankStyleBtn === blankStyle);
        for (const btn of blankWidthBtns) btn.classList.toggle('is-active', btn.dataset.blankWidthBtn === blankWidth);
        el.showNumbers.checked = showNumbers;
        el.showTips.checked = showTips;

        for (const btn of brushBtns) btn.classList.toggle('is-active', btn.dataset.brushPick === brush);
    }

    function syncPageSetup() {
        const root = document.documentElement;
        root.dataset.orient = pageOrient;
        root.dataset.blankStyle = blankStyle;
        root.dataset.showNumbers = String(showNumbers);
        root.style.setProperty('--ig-ws-size', `${fontPt}pt`);
        root.style.setProperty('--ig-blank-mult', String(BLANK_WIDTH_MULT[blankWidth] || 1));
        el.printArea.style.setProperty('--ws-size', `${fontPt}pt`);
        el.pageStyle.textContent = `@page { size: A4 ${pageOrient}; margin: 0; }`;
        scheduleZoom();
    }

    function setFontPt(nextPt, { skipSave = false } = {}) {
        fontPt = clampFontPt(nextPt);
        syncControlsFromState();
        syncPageSetup();
        if (!skipSave) schedulePersist();
    }

    function setOrientation(nextOrient, { skipSave = false } = {}) {
        pageOrient = nextOrient === 'landscape' ? 'landscape' : 'portrait';
        syncControlsFromState();
        syncPageSetup();
        if (!skipSave) schedulePersist();
    }

    function setDensity(val, silent = false) {
        const clamped = Math.min(50, Math.max(10, Math.round(Number(val) / 5) * 5 || 25));
        el.density.value = String(clamped);
        el.quickDensity.value = String(clamped);
        el.densityDisplay.textContent = `${clamped}%`;
        el.quickDensityDisplay.textContent = `${clamped}%`;
        if (!silent) schedulePersist();
    }

    // ----- Core UI -----
    function recountBlanks() {
        let a = 0;
        let b = 0;
        for (let i = 0; i < state.length; i++) {
            if (state[i] === 1) a++;
            else if (state[i] === 2) b++;
        }
        countA = a;
        countB = b;
    }

    function countWordsFast(str) {
        if (!str) return 0;
        const m = str.match(WORD_RE);
        return m ? m.length : 0;
    }

    function updateQuickWordCount() {
        const n = countWordsFast(el.quickInput.value);
        el.quickCount.textContent = `${n.toLocaleString()} word${n === 1 ? '' : 's'}`;
    }

    function updateUI() {
        const n = doc.words.length;
        const totalBlanks = countA + countB;
        const pending = el.source.value !== builtSource;

        el.stats.textContent = n ? `A: ${countA} · B: ${countB}` : 'No passage';
        el.countA.textContent = String(countA);
        el.countB.textContent = String(countB);
        el.wordCount.textContent = n ? `${n.toLocaleString()} words${pending ? ' · updating…' : ''}` : '';

        const diff = Math.abs(countA - countB);
        const showBalance = Boolean(n && totalBlanks > 0 && diff > 2);
        el.balanceHint.classList.toggle('hidden', !showBalance);
        if (showBalance) {
            el.balanceHint.textContent = `${countA > countB ? 'A' : 'B'} +${diff}`;
        }

        const noBlanks = totalBlanks === 0;
        el.clear.disabled = el.swap.disabled = noBlanks;
        el.autoSplit.disabled = el.stageSplit.disabled = !n;
        el.draft.disabled = noBlanks;
        updateUndoRedoButtons();

        const noWords = !n;
        el.printA.disabled = el.printB.disabled = el.printKey.disabled = el.printAll.disabled = noWords;
        el.dockPrintA.disabled = el.dockPrintB.disabled = el.dockPrintKey.disabled = el.dockPrintAll.disabled = noWords;

        el.printHint.textContent = n && noBlanks ? 'No blanks yet — sheets will print without gaps.' : '';
        el.printHint.classList.toggle('hidden', !(n && noBlanks));
        el.empty.classList.toggle('hidden', n > 0);
        el.empty.classList.toggle('flex', !n);
    }

    function updateHelperCards() {
        for (const s of Object.values(SIDES)) {
            s.card.classList.toggle('opacity-60', !s.on.checked);
        }
    }

    function setNotice(text) {
        const show = Boolean(text);
        el.notice.classList.toggle('hidden', !show);
        el.notice.classList.toggle('flex', show);
        el.noticeText.textContent = text || '';
    }

    function sheetPreviewHTML(side) {
        const isA = side === 'a';
        const items = helperItems(side);
        const count = isA ? countA : countB;
        const title = titleText();
        const instr = instrText();

        let html = `<div class="sheet-card">
            <div class="flex flex-wrap items-end justify-between gap-2 pb-2 mb-3 border-b-3 border-ink">
                <div class="min-w-0">
                    ${title ? `<h3 class="sheet-title-paper font-heading text-xl uppercase leading-tight tracking-tight">${esc(title)}</h3>` : ''}
                    <span class="chip ${isA ? 'chip-a' : 'chip-b'} ${title ? 'mt-1' : ''}">Student ${isA ? 'A' : 'B'}</span>
                </div>
                <span class="text-[11px] font-extrabold" style="color:#475569">${count} blank${count === 1 ? '' : 's'} to ask about</span>
            </div>`;
        if (instr) {
            html += `<p class="sheet-instr-paper">${esc(instr)}</p>`;
        }
        html += `<div class="screen-ws-text ws-blank-host">${studentHTML(doc, state, SIDES[side].type)}</div>`;
        if (items && items.length) {
            html += `<div class="mt-4 pt-3" style="border-top:2px solid #1e293b">
                <h4 class="font-heading text-sm uppercase mb-1.5" style="color:#1e293b">Ask your partner about…</h4>
                <div class="text-sm" style="color:#1e293b">${helperListHTML(items)}</div>
            </div>`;
        }
        if (showTips) {
            html += `<div class="ig-tips-strip">${tipsHTML()}</div>`;
        }
        return `${html}</div>`;
    }

    function keyViewHTML() {
        const renderList = (type) => {
            const words = blanksFor(doc, state, type);
            const helper = parseHelper(SIDES[type === 1 ? 'a' : 'b'].input.value);
            let h = words.length
                ? `<ol class="helper-list text-base" style="color:#1e293b">${words.map((w) => `<li>${esc(w)}</li>`).join('')}</ol>`
                : '<p class="text-sm italic font-semibold" style="color:#64748b">No blanks assigned.</p>';
            if (helper.length) {
                const arrowColor = type === 1 ? '#be123c' : '#0369a1';
                h += `<h5 class="mt-3 mb-1 text-[11px] font-extrabold uppercase tracking-wider" style="color:#475569">Question helper</h5>
                    <ul class="list-disc pl-5 text-sm font-semibold space-y-0.5" style="color:#1e293b">${helper
                        .map((it) => `<li>${esc(it.q)}${it.a ? ` <b style="color:${arrowColor}">→ ${esc(it.a)}</b>` : ''}</li>`)
                        .join('')}</ul>`;
            }
            return h;
        };

        const title = titleText();
        return `<div class="sheet-card">
            <div class="flex flex-wrap items-end justify-between gap-2 pb-2 mb-3 border-b-3 border-ink">
                <div class="min-w-0">
                    ${title ? `<h3 class="sheet-title-paper font-heading text-xl uppercase leading-tight tracking-tight">${esc(title)}</h3>` : ''}
                    <span class="kk-print-badge kk-badge-green">Teacher Answer Key</span>
                </div>
            </div>
            <div class="screen-ws-text mb-5">${keyPassageHTML(doc, state)}</div>
            <div class="grid sm:grid-cols-2 gap-4">
                <div class="p-4 rounded-2xl" style="background:#fff1f5;border:2.5px solid #1e293b">
                    <h4 class="mb-2"><span class="chip chip-a">Student A needs</span></h4>${renderList(1)}
                </div>
                <div class="p-4 rounded-2xl" style="background:#eff8ff;border:2.5px solid #1e293b">
                    <h4 class="mb-2"><span class="chip chip-b">Student B needs</span></h4>${renderList(2)}
                </div>
            </div>
        </div>`;
    }

    function renderCurrentView() {
        const isEditor = currentView === 'editor';
        el.previewTitle.textContent = VIEW_TITLES[currentView] || VIEW_TITLES.editor;
        el.previewSubtitle.textContent = BRUSH_HINTS[brush] || BRUSH_HINTS.cycle;
        el.editorToolbar.classList.toggle('hidden', !isEditor);
        el.sheetViewSubtitle.classList.toggle('hidden', isEditor);
        if (!isEditor) {
            el.sheetViewSubtitle.textContent = VIEW_SUBTITLES[currentView] || '';
        }

        el.area.dataset.brush = brush;
        el.sheetFrame.classList.toggle('editor-mode', isEditor);
        el.sheetFrame.classList.toggle('side-mode', currentView === 'side');

        if (!doc.words.length) {
            el.area.innerHTML = '';
            spans = [];
            setNotice('');
            scheduleZoom();
            return;
        }

        const noBlanks = !(countA + countB);
        if (isEditor) {
            setNotice(noBlanks ? 'No blanks yet. Pick a tool above and click words, or click Split.' : '');
            el.area.className = 'font-body text-xl text-ink flex-1';
            el.area.innerHTML = editorHTML(doc, state);
            spans = Array.from(el.area.querySelectorAll('.word'));
            scheduleZoom();
            return;
        }

        spans = [];
        el.area.className = 'font-body flex-1 flex flex-col';
        if (currentView === 'studentA' || currentView === 'studentB') {
            const isA = currentView === 'studentA';
            setNotice((isA ? countA : countB) ? '' : `Student ${isA ? 'A' : 'B'} has no blanks yet — switch to Editor to add some.`);
            el.area.innerHTML = sheetPreviewHTML(isA ? 'a' : 'b');
        } else if (currentView === 'side') {
            setNotice(noBlanks ? 'No blanks yet — both sheets currently match.' : '');
            el.area.innerHTML = `<div class="side-grid grid lg:grid-cols-2 gap-4">${sheetPreviewHTML('a')}${sheetPreviewHTML('b')}</div>`;
        } else {
            setNotice(noBlanks ? 'No blanks yet — the Teacher Key is empty.' : '');
            el.area.innerHTML = keyViewHTML();
        }
        scheduleZoom();
    }

    function refreshSpanClasses() {
        for (let i = 0; i < spans.length; i++) {
            const c = wordClass(state[i]);
            if (spans[i].className !== c) spans[i].className = c;
        }
    }

    function syncSpans() {
        if (currentView === 'editor' && spans.length === state.length && spans.length) {
            refreshSpanClasses();
            setNotice(!(countA + countB) ? 'No blanks yet. Pick a tool above and click words, or click Split.' : '');
        } else {
            renderCurrentView();
        }
        updateUI();
        schedulePersist();
    }

    function build(initialState = null, skipSave = false) {
        const oldWords = doc.words;
        const oldState = state;
        const textChanged = el.source.value !== builtSource;
        doc = parse(el.source.value);
        builtSource = el.source.value;
        el.quickInput.value = el.source.value;

        if (Array.isArray(initialState) && initialState.length === doc.words.length) {
            state = Uint8Array.from(initialState, (x) => (x === 1 || x === 2 ? x : 0));
        } else if (initialState === null && oldWords.length) {
            state = remapState(oldWords, oldState, doc.words);
        } else {
            state = new Uint8Array(doc.words.length);
        }
        if (textChanged) {
            undoStack = [];
            redoStack = [];
        }
        recountBlanks();
        renderCurrentView();
        updateUI();
        updateQuickWordCount();
        if (!skipSave) schedulePersist();
    }

    function scheduleRebuild() {
        clearTimeout(rebuildTimer);
        rebuildTimer = setTimeout(() => build(), 350);
    }

    function flushRebuild() {
        if (el.source.value !== builtSource) {
            clearTimeout(rebuildTimer);
            build();
        }
    }

    // ----- Painting (click + drag, mouse/touch/pen) -----
    function strokeValue(cur) {
        switch (brush) {
            case 'a':
                return cur === 1 ? 0 : 1;
            case 'b':
                return cur === 2 ? 0 : 2;
            case 'erase':
                return 0;
            default:
                return (cur + 1) % 3;
        }
    }

    function paintTo(i) {
        state.set(stroke.snapshot);
        const lo = Math.min(stroke.start, i);
        const hi = Math.max(stroke.start, i);
        for (let k = lo; k <= hi; k++) state[k] = stroke.value;
        recountBlanks();
        refreshSpanClasses();
        el.countA.textContent = String(countA);
        el.countB.textContent = String(countB);
        el.stats.textContent = `A: ${countA} · B: ${countB}`;
    }

    el.area.addEventListener('pointerdown', (e) => {
        if (currentView !== 'editor' || (e.pointerType === 'mouse' && e.button !== 0)) return;
        const span = e.target.closest('.word');
        if (!span) return;
        e.preventDefault();
        const i = Number(span.dataset.i);
        stroke = { id: e.pointerId, start: i, last: i, value: strokeValue(state[i]), snapshot: state.slice() };
        try {
            el.area.setPointerCapture(e.pointerId);
        } catch (_) {
            // Ignore capture errors on synthetic pointer events
        }
        el.area.classList.add('painting');
        paintTo(i);
    });

    el.area.addEventListener('pointermove', (e) => {
        if (!stroke || e.pointerId !== stroke.id) return;
        const target = document.elementFromPoint(e.clientX, e.clientY);
        const span = target && target.closest ? target.closest('.word') : null;
        if (!span || !el.area.contains(span)) return;
        const i = Number(span.dataset.i);
        if (i === stroke.last) return;
        stroke.last = i;
        paintTo(i);
    });

    function endStroke(e) {
        if (!stroke || (e && e.pointerId !== stroke.id)) return;
        let changed = false;
        for (let k = 0; k < state.length; k++) {
            if (stroke.snapshot[k] !== state[k]) {
                changed = true;
                break;
            }
        }
        if (changed) {
            undoStack.push(stroke.snapshot);
            if (undoStack.length > MAX_UNDO) undoStack.shift();
            redoStack = [];
        }
        stroke = null;
        el.area.classList.remove('painting');
        if (changed) syncSpans();
    }

    el.area.addEventListener('pointerup', endStroke);
    el.area.addEventListener('pointercancel', endStroke);
    el.area.addEventListener('lostpointercapture', endStroke);

    function setBrush(value, silent = false) {
        if (!BRUSHES.includes(value)) return;
        brush = value;
        for (const btn of brushBtns) btn.classList.toggle('is-active', btn.dataset.brushPick === value);
        el.area.dataset.brush = value;
        if (currentView === 'editor') el.previewSubtitle.textContent = BRUSH_HINTS[value];
        if (!silent) schedulePersist();
    }

    // ----- Blank Actions -----
    async function clearBlanks() {
        if (!(countA + countB)) return;
        const ok = await showConfirm('Clear All Blanks?', `Remove all ${countA + countB} blanks from both sheets? You can undo this.`, 'Clear All');
        if (!ok) return;
        pushUndo();
        state.fill(0);
        recountBlanks();
        syncSpans();
        showToast('All blanks cleared', 'info');
    }

    function autoSplit() {
        flushRebuild();
        if (!doc.words.length) return;
        pushUndo();
        state = smartSplit(doc.words, Number(el.density.value) || 25);
        recountBlanks();
        syncSpans();
        if (countA + countB) showToast(`Split ready: A ${countA} · B ${countB} blanks`, 'success');
        else showToast('No suitable words found to blank', 'warning');
    }

    function swapAB() {
        if (!(countA + countB)) return;
        pushUndo();
        for (let i = 0; i < state.length; i++) {
            state[i] = state[i] === 1 ? 2 : state[i] === 2 ? 1 : 0;
        }
        const prevInput = SIDES.a.input.value;
        const prevOn = SIDES.a.on.checked;
        SIDES.a.input.value = SIDES.b.input.value;
        SIDES.a.on.checked = SIDES.b.on.checked;
        SIDES.b.input.value = prevInput;
        SIDES.b.on.checked = prevOn;
        updateHelperCards();
        recountBlanks();
        syncSpans();
        showToast('Swapped Student A and B', 'success');
    }

    async function autoDraft() {
        flushRebuild();
        if (!(countA + countB)) {
            showToast('Add some blanks first', 'warning');
            return;
        }
        const hasText = SIDES.a.input.value.trim() || SIDES.b.input.value.trim();
        if (hasText) {
            const ok = await showConfirm('Replace Question Helpers?', 'Auto-drafting will replace the current Student A and Student B helper questions.', 'Replace');
            if (!ok) return;
        }
        SIDES.a.input.value = draftQuestions(doc, state, 1);
        SIDES.b.input.value = draftQuestions(doc, state, 2);
        if (currentView !== 'editor') renderCurrentView();
        schedulePersist();
        showToast('Draft questions ready to edit', 'success');
    }

    // ----- Quick Mode Build -----
    function buildFromQuickInput() {
        const raw = el.quickInput.value.trim();
        if (!raw) {
            showToast('Paste a reading passage first', 'warning');
            el.quickInput.focus();
            return;
        }

        const hasStructuredTags = /\[\s*[AB]\s*:/i.test(raw) || /^##\s+/m.test(raw) || /^\?\s+/m.test(raw) || /^[AB]\s*>/m.test(raw);
        if (hasStructuredTags && window.KlassKitBulkImport) {
            const parsed = parseInfoGapImport(raw);
            if (parsed.items.length) {
                const item = parsed.items[0];
                const hasMarkers = item.aBlanks + item.bBlanks > 0;
                const nextState = hasMarkers
                    ? item.state
                    : Array.from(smartSplit(parse(item.source).words, Number(el.density.value) || 25));
                if (infoGapSetsLib) infoGapSetsLib.detachActiveSet();
                applyWorkspaceData(
                    {
                        ...getWorkspaceData(),
                        title: item.title,
                        instructions: item.instructions,
                        source: item.source,
                        stateSource: item.source,
                        state: nextState,
                        helperA: item.helperA,
                        helperB: item.helperB,
                        helperAOn: Boolean(item.helperA || !item.helperB),
                        helperBOn: Boolean(item.helperB || !item.helperA),
                        activeSetId: null,
                    },
                    { keepPrefs: true }
                );
                flushPersist();
                showToast(`Built A/B activity (${countA} A · ${countB} B)`, 'success');
                return;
            }
        }

        const prevLen = doc.words.length;
        const prevSource = builtSource;
        el.source.value = el.quickInput.value;
        doc = parse(el.source.value);
        builtSource = el.source.value;
        if (!doc.words.length) {
            showToast('Please add at least a few words', 'warning');
            return;
        }
        if (prevSource === builtSource && prevLen === doc.words.length) {
            pushUndo();
        } else {
            undoStack = [];
            redoStack = [];
        }
        state = smartSplit(doc.words, Number(el.density.value) || 25);
        recountBlanks();
        renderCurrentView();
        updateUI();
        updateQuickWordCount();
        flushPersist();
        showToast(`Ready! A: ${countA} blanks · B: ${countB} blanks`, 'success');
    }

    // ----- Printing -----
    function fillStudent(side) {
        const s = SIDES[side];
        const items = helperItems(side);
        s.content.innerHTML = studentHTML(doc, state, s.type);
        s.qlist.innerHTML = items ? helperListHTML(items) : '';
        s.helperBox.classList.toggle('hidden', !(items && items.length));
        if (s.tips) {
            s.tips.innerHTML = showTips ? tipsHTML() : '';
            s.tips.classList.toggle('hidden', !showTips);
        }
    }

    function preparePrint(mode) {
        flushRebuild();
        if (!doc.words.length) return;
        syncPageSetup();
        document.documentElement.dataset.print = mode;

        const title = titleText();
        const instr = instrText();
        el.printArea.querySelectorAll('.print-title-text').forEach((h) => {
            h.textContent = title;
            h.classList.toggle('hidden', !title);
        });
        el.printArea.querySelectorAll('.print-instr-text').forEach((p) => {
            p.textContent = instr;
            p.classList.toggle('hidden', !instr);
        });

        if (mode === 'all' || mode === 'studentA') fillStudent('a');
        if (mode === 'all' || mode === 'studentB') fillStudent('b');
        if (mode === 'all' || mode === 'teacher') {
            el.keyPassage.innerHTML = keyPassageHTML(doc, state);
            el.keyContent.innerHTML = keyHTML(doc, state, {
                a: parseHelper(SIDES.a.input.value),
                b: parseHelper(SIDES.b.input.value),
            });
        }
    }

    function printDocument(mode) {
        flushRebuild();
        if (!doc.words.length) {
            showToast('Add a reading passage first', 'warning');
            return;
        }
        printMode = mode;
        preparePrint(mode);
        window.print();
    }

    window.addEventListener('beforeprint', () => {
        flushPersist();
        preparePrint(printMode || 'all');
    });
    window.addEventListener('afterprint', () => {
        for (const s of Object.values(SIDES)) {
            s.content.textContent = '';
            s.qlist.textContent = '';
            if (s.tips) {
                s.tips.textContent = '';
                s.tips.classList.add('hidden');
            }
        }
        el.keyContent.textContent = '';
        el.keyPassage.textContent = '';
        delete document.documentElement.dataset.print;
        printMode = null;
    });

    // ----- Preview Zoom -----
    function applyPreviewZoom() {
        if (!el.preview || !el.pageWrapper) return;

        // Editor and Side-by-Side views adapt natively to stage width
        if (currentView === 'editor' || currentView === 'side') {
            el.pageWrapper.style.zoom = '1';
        } else {
            let zoomVal = 1;
            if (currentZoomMode === 'fit') {
                const availW = Math.max(300, el.preview.clientWidth - 48);
                const pagePx = pageOrient === 'landscape' ? 1122 : 794;
                zoomVal = Math.min(1, Math.max(0.35, +(availW / pagePx).toFixed(2)));
            } else {
                zoomVal = parseFloat(currentZoomMode) || 1;
            }
            el.pageWrapper.style.zoom = String(zoomVal);
        }

        for (const btn of zoomBtns) {
            btn.classList.toggle('is-active', btn.dataset.zoom === currentZoomMode);
        }
    }

    function scheduleZoom() {
        if (resizeRaf) cancelAnimationFrame(resizeRaf);
        resizeRaf = requestAnimationFrame(() => {
            resizeRaf = 0;
            applyPreviewZoom();
        });
    }

    function setPreviewZoom(mode) {
        currentZoomMode = String(mode);
        try {
            localStorage.setItem(ZOOM_KEY, currentZoomMode);
        } catch (_) {
            // Ignore storage errors
        }
        applyPreviewZoom();
    }

    // ----- Views & Theme -----
    function updateTabs() {
        for (const b of viewTabs) {
            b.setAttribute('aria-selected', String(b.dataset.view === currentView));
        }
    }

    function setView(view) {
        if (!VIEWS.includes(view)) return;
        flushRebuild();
        currentView = view;
        updateTabs();
        renderCurrentView();
        schedulePersist();
    }

    function updateThemeIcon(dark) {
        if (!el.themeIconSlot) return;
        el.themeIconSlot.innerHTML = `<i data-lucide="${dark ? 'sun' : 'moon'}" class="w-4 h-4"></i>`;
        refreshIcons(el.themeIconSlot);
    }

    function setTheme(dark) {
        if (window.KlassKitTheme) window.KlassKitTheme.setDark(dark);
        else document.documentElement.classList.toggle('dark', dark);
        el.theme.setAttribute('aria-pressed', String(dark));
        updateThemeIcon(dark);
    }

    // ----- Help Modal -----
    function openHelp() {
        el.helpModal.classList.remove('hidden');
        el.helpModal.classList.add('flex');
        refreshIcons(el.helpModal);
        setTimeout(() => el.helpGotIt.focus(), 30);
    }

    function closeHelp() {
        el.helpModal.classList.add('hidden');
        el.helpModal.classList.remove('flex');
    }

    // ----- Bulk Import & Starter Packs -----
    function parseTaggedInfoGapSource(rawBody) {
        return window.KlassKitBulkImport.extractTaggedSpans(rawBody, TAG_RE, WORD_RE, (m) => {
            const side = m[1].toUpperCase() === 'A' ? 1 : 2;
            const inner = m[2].trim();
            return inner ? { replacement: inner, value: side } : null;
        });
    }

    function parseInfoGapImport(rawText) {
        const blocks = window.KlassKitBulkImport.splitImportBlocks(rawText);
        const items = [];
        const warnings = [];
        const badges = [];

        blocks.forEach((block, blockIdx) => {
            let level = '';
            let instructions = '';
            const helperALines = [];
            const helperBLines = [];
            const bodyLines = [];

            for (const line of block.lines) {
                const trimmed = line.trim();
                if (trimmed.startsWith('@')) {
                    const instrMatch = trimmed.match(INSTR_DIRECTIVE_RE);
                    if (instrMatch) {
                        instructions = instrMatch[1].trim();
                        continue;
                    }
                    const lvl = trimmed.slice(1).trim().toUpperCase();
                    if (VALID_CEFR_LEVELS.has(lvl)) level = lvl;
                    else warnings.push(`Activity ${blockIdx + 1}: Unknown label "${trimmed}" ignored.`);
                    continue;
                }
                if (trimmed.startsWith('?')) {
                    const customInstr = trimmed.slice(1).trim();
                    if (customInstr) instructions = customInstr;
                    continue;
                }
                const qMatch = trimmed.match(HELPER_Q_RE);
                if (qMatch) {
                    if (qMatch[1].toUpperCase() === 'A') helperALines.push(qMatch[2].trim());
                    else helperBLines.push(qMatch[2].trim());
                    continue;
                }
                bodyLines.push(line);
            }

            const rawBody = bodyLines.join('\n').trim();
            if (!rawBody) {
                warnings.push(`Activity ${blockIdx + 1}${block.title ? ` ("${block.title}")` : ''}: No passage text found — skipped.`);
                return;
            }

            if (EMPTY_TAG_RE.test(rawBody)) {
                warnings.push(`Activity ${blockIdx + 1}: Empty [A:] or [B:] tag ignored.`);
            }
            const badPrefixMatch = rawBody.match(BAD_TAG_RE);
            if (badPrefixMatch) {
                warnings.push(`Activity ${blockIdx + 1}: Unknown tag "[${badPrefixMatch[1]}:...]" — use [A:...] or [B:...].`);
            }
            const openBrackets = (rawBody.match(/\[/g) || []).length;
            const closeBrackets = (rawBody.match(/\]/g) || []).length;
            if (openBrackets !== closeBrackets) {
                warnings.push(`Activity ${blockIdx + 1}: Unmatched [ or ] bracket found.`);
            }

            const extracted = parseTaggedInfoGapSource(rawBody);
            const parsedDoc = parse(extracted.cleanText);
            if (!parsedDoc.words.length) {
                warnings.push(`Activity ${blockIdx + 1}: No readable words found — skipped.`);
                return;
            }

            const stateArr = extracted.states.length === parsedDoc.words.length
                ? extracted.states
                : new Array(parsedDoc.words.length).fill(0);
            let aBlanks = 0;
            let bBlanks = 0;
            for (let i = 0; i < stateArr.length; i++) {
                if (stateArr[i] === 1) aBlanks++;
                else if (stateArr[i] === 2) bBlanks++;
            }

            if (aBlanks > 0 && bBlanks === 0) warnings.push(`Activity ${blockIdx + 1}: Student B has 0 blanks.`);
            else if (bBlanks > 0 && aBlanks === 0) warnings.push(`Activity ${blockIdx + 1}: Student A has 0 blanks.`);

            const cleanTitle = (block.title || '').trim();
            const displayLabel = cleanTitle || `Activity ${items.length + 1}`;
            items.push({
                title: cleanTitle,
                level,
                instructions,
                source: extracted.cleanText,
                state: stateArr,
                aBlanks,
                bBlanks,
                wordCount: parsedDoc.words.length,
                helperA: helperALines.join('\n'),
                helperB: helperBLines.join('\n'),
            });

            badges.push({
                tag: level || 'PAIR',
                label: displayLabel,
                meta: aBlanks + bBlanks > 0 ? `A:${aBlanks} · B:${bBlanks}` : `${parsedDoc.words.length}w · auto-split`,
                tone: window.KlassKitBulkImport.LEVEL_TONES[level] || 'pink',
                title: `${displayLabel} (A: ${aBlanks}, B: ${bBlanks}, Helpers: ${helperALines.length + helperBLines.length})`,
            });
        });

        return { items, warnings, badges };
    }

    const IG_TEMPLATE = `// ============================================================
//  KLASSKIT INFO GAP GUIDE
//  Lines starting with // or single # are ignored notes.
// ============================================================
//
// Format per activity (start new ones with ## Title or ---):
// ## Activity Title
// @A1                  (optional level: A1, A2, B1, B1+, B2, B2+)
// ? Instructions       (optional student prompt)
// Use [A:word] for Student A blanks and [B:word] for Student B blanks!
// (Without [A:]/[B:] tags, Auto-Split balances blanks automatically.)
// Optional Question Helpers:
// A> Question for Student A to ask? (Answer: word)
// B> Question for Student B to ask? (Answer: word)

## The Weekend Café
@A1
? Work with your partner. Ask questions to fill in every blank!
On [A:Sunday] mornings, Leo works at his aunt's [B:bakery] from [A:seven] o'clock until noon. He bakes warm [B:banana] muffins and pours fresh [A:orange] juice for friendly [B:neighbours].

A> When does Leo work at his aunt's shop? (Answer: Sunday)
A> What time does his shift start? (Answer: seven o'clock)
B> Whose shop does Leo work at? (Answer: his aunt's bakery)
B> What kind of muffins does he bake? (Answer: banana)`;

    let importModal = null;

    function initImportModal() {
        if (!window.KlassKitBulkImport) return;
        importModal = window.KlassKitBulkImport.create({
            id: 'ig-import-overlay',
            title: 'Paste Reading Passages',
            subtitle: 'Copy AI guide or paste [A:...] / [B:...] text',
            accentColor: 'pink',
            unitLabel: 'activity',
            unitLabelPlural: 'activities',
            guideItems: [
                { label: 'Title & New Activity', syntax: '## My Title', color: 'orange', desc: 'Sets Activity Title and starts a new block (or use ---).' },
                { label: 'Student A & B Gaps', syntax: '[A:word]  [B:word]', color: 'pink', desc: 'Marks Pink (A) and Blue (B) blanks. Phrases work too!' },
                { label: 'Helper Questions', syntax: 'A> ...   B> ...', color: 'blue', desc: 'Optional prompt questions shown on Student A / B sheets.' },
                { label: 'Instructions / Level', syntax: '? Prompt  ·  @A1', color: 'green', desc: 'Optional student instruction line and CEFR level.' },
            ],
            tips: [
                '<strong>Auto Balance:</strong> Skip <code>[A:]</code> / <code>[B:]</code> tags to let Auto-Split balance gaps evenly.',
                '<strong>Paragraphs:</strong> Blank lines stay inside the same passage until the next <code>## Title</code> or <code>---</code>.',
            ],
            placeholder: '## The Morning Train\n@A2\nThe express train leaves [A:Platform 3] at [B:8:15 AM]...\n\nA> Where does the train leave from?\nB> What time does the train leave?',
            template: IG_TEMPLATE,
            sample: '## City Aquarium Visit\n@A1\n? Do not look at your partner\'s sheet! Ask clear questions.\nOn [A:Friday] afternoon, Class 4B takes a [B:yellow] bus to the City Aquarium. First, they watch [A:twelve] silver sharks glide above a [B:glass] tunnel.\n\nLater, a keeper feeds crisp [A:fish] to three playful [B:dolphins] at [A:two] thirty.\n\nA> Which day does Class 4B visit the aquarium? (Answer: Friday)\nA> How many sharks do they count? (Answer: twelve)\nB> What colour bus do the students take? (Answer: yellow)\nB> Which playful animals eat at two thirty? (Answer: dolphins)',
            options: [{ id: 'saveToLibrary', label: 'Save imported activity to Library', defaultChecked: true }],
            parse: parseInfoGapImport,
            onCopyTemplate: () => showToast('Guide copied — paste into any AI or editor!', 'success'),
            onImport: async (result, opts) => {
                const items = result.items || [];
                if (!items.length) return false;

                const toPayload = (item) => {
                    const hasMarkers = item.aBlanks + item.bBlanks > 0;
                    const computedState = hasMarkers
                        ? item.state
                        : Array.from(smartSplit(parse(item.source).words, Number(el.density.value) || 25));
                    return {
                        ...getWorkspaceData(),
                        title: item.title,
                        instructions: item.instructions,
                        source: item.source,
                        stateSource: item.source,
                        state: computedState,
                        helperAOn: Boolean(item.helperA || !item.helperB),
                        helperA: item.helperA,
                        helperBOn: Boolean(item.helperB || !item.helperA),
                        helperB: item.helperB,
                    };
                };

                const first = items[0];
                const firstPayload = toPayload(first);

                if ((opts.saveToLibrary || items.length > 1) && infoGapSetsLib) {
                    for (let i = items.length - 1; i >= 1; i--) {
                        const extra = items[i];
                        const baseName = extra.title || extra.source.slice(0, 32).trim() || `Activity ${i + 1}`;
                        const setName = extra.level ? `[${extra.level}] ${baseName}` : baseName;
                        await infoGapSetsLib.saveSetWithTitle(setName, {
                            saveAsCopy: true,
                            data: toPayload(extra),
                            activate: false,
                            silent: true,
                        });
                    }
                    const firstBase = first.title || first.source.slice(0, 32).trim() || 'Untitled Info Gap';
                    const firstName = first.level ? `[${first.level}] ${firstBase}` : firstBase;
                    const savedFirst = await infoGapSetsLib.saveSetWithTitle(firstName, {
                        saveAsCopy: true,
                        data: firstPayload,
                        activate: true,
                        silent: true,
                    });
                    applyWorkspaceData({ ...firstPayload, activeSetId: savedFirst?.id ?? null }, { keepPrefs: true });
                } else {
                    if (infoGapSetsLib) infoGapSetsLib.detachActiveSet();
                    applyWorkspaceData({ ...firstPayload, activeSetId: null }, { keepPrefs: true });
                }

                setView('editor');
                flushPersist();
                infoGapSetsLib?.renderBar();

                showToast(
                    items.length === 1
                        ? `Imported "${first.title || 'passage'}"`
                        : `Imported ${items.length} activities & saved to Library`,
                    'success'
                );
                return true;
            },
        });
    }

    function applyPack(pack) {
        const extracted = parseTaggedInfoGapSource(pack.taggedSource || '');
        const parsedDoc = parse(extracted.cleanText);
        const packState = extracted.states.length === parsedDoc.words.length
            ? extracted.states
            : Array.from(smartSplit(parsedDoc.words, Number(el.density.value) || 25));

        if (infoGapSetsLib) infoGapSetsLib.detachActiveSet();
        applyWorkspaceData(
            {
                title: pack.title || '',
                instructions: pack.instructions || '',
                source: extracted.cleanText,
                stateSource: extracted.cleanText,
                state: packState,
                helperAOn: true,
                helperA: pack.helperA || '',
                helperBOn: true,
                helperB: pack.helperB || '',
                activeSetId: null,
            },
            { keepPrefs: true }
        );
        flushPersist();
        infoGapSetsLib?.renderBar();
        showToast(`Loaded "${pack.title}"${pack.level ? ` (${pack.level})` : ''}`, 'success');
    }

    async function loadStarterPacks() {
        if (!window.KlassKitBulkImport) return;
        const mounted = await window.KlassKitBulkImport.mountPresets({
            container: el.presetsSlot,
            url: 'presets.json',
            title: 'Ready-to-Use Packs',
            collapsible: true,
            getMeta: () => ({ icon: 'split', label: 'A/B Pair' }),
            onSelect: (pack) => applyPack(pack),
        });
        if (mounted && typeof mounted.getPresets === 'function') {
            loadedPresets = mounted.getPresets() || [];
        }
    }

    async function loadExample({ cycle = false } = {}) {
        if (cycle && loadedPresets.length) {
            const pack = loadedPresets[exampleCursor % loadedPresets.length];
            exampleCursor++;
            applyPack(pack);
            return;
        }
        if (el.source.value.trim()) {
            const ok = await showConfirm('Load Example?', 'Replace the current passage, title, instructions and question helpers with the example?', 'Load Example');
            if (!ok) return;
        }
        if (infoGapSetsLib) infoGapSetsLib.detachActiveSet();
        applyWorkspaceData(
            {
                source: DEFAULT_PASSAGE,
                title: '',
                instructions: '',
                helperA: DEFAULT_HELPER_A,
                helperB: DEFAULT_HELPER_B,
                helperAOn: true,
                helperBOn: true,
                activeSetId: null,
            },
            { keepPrefs: true }
        );
        state = smartSplit(doc.words, Number(el.density.value) || 25);
        recountBlanks();
        renderCurrentView();
        updateUI();
        flushPersist();
        showToast('Example loaded with A/B blanks', 'success');
    }

    // ----- Event Wiring -----
    function wireEvents() {
        // Quick / Custom Mode
        el.qcQuick.addEventListener('click', () => {
            quickCollapsed = false;
            applyUiMode('quick');
        });
        el.qcCustom.addEventListener('click', () => applyUiMode('custom'));
        el.quickCollapse.addEventListener('click', () => {
            quickCollapsed = true;
            applyUiMode('quick');
        });
        el.dockEditQuick.addEventListener('click', () => {
            quickCollapsed = false;
            applyUiMode('quick');
        });
        el.dockCustom.addEventListener('click', () => {
            if (uiMode === 'custom') applyUiMode('quick');
            else applyUiMode('custom');
        });

        // Sidebar toggle (toolbar button works in both modes)
        el.toggleSidebar.addEventListener('click', () => {
            if (uiMode === 'quick') {
                if (quickCollapsed) {
                    quickCollapsed = false;
                    applyUiMode('quick');
                } else {
                    applyUiMode('custom');
                }
                return;
            }
            const collapsed = el.sidebar.classList.toggle('hidden-panel-desktop');
            updateSidebarToggleIcon(collapsed);
            scheduleZoom();
        });
        el.closeSidebarMobile?.addEventListener('click', () => {
            applyUiMode('quick');
            quickCollapsed = true;
            applyUiMode('quick');
        });

        // Studio Sub-Tabs
        for (const btn of studioTabs) {
            btn.addEventListener('click', () => setStudioTab(btn.dataset.studioTab));
        }

        // Quick Dock Actions
        el.quickNew.addEventListener('click', () => infoGapSetsLib?.createNew());
        el.quickLibrary.addEventListener('click', () => {
            if (infoGapSetsLib) infoGapSetsLib.openLibrary();
        });
        el.quickExample.addEventListener('click', () => loadExample({ cycle: loadedPresets.length > 0 }));
        el.quickImport.addEventListener('click', () => importModal?.open());
        el.quickBuild.addEventListener('click', buildFromQuickInput);
        el.quickInput.addEventListener('input', updateQuickWordCount);
        el.quickInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                buildFromQuickInput();
            }
        });

        // Quick Options
        for (const btn of quickOrientBtns) {
            btn.addEventListener('click', () => setOrientation(btn.dataset.quickOrient));
        }
        for (const btn of quickSizeBtns) {
            btn.addEventListener('click', () => setFontPt(SIZE_PRESETS[btn.dataset.quickSize] || 16));
        }
        el.quickDensity.addEventListener('input', () => setDensity(el.quickDensity.value));

        // View Tabs
        for (const btn of viewTabs) {
            btn.addEventListener('click', () => setView(btn.dataset.view));
        }

        // Stage Brush Tools & Actions
        for (const btn of brushBtns) {
            btn.addEventListener('click', () => setBrush(btn.dataset.brushPick));
        }
        el.stageSplit.addEventListener('click', autoSplit);
        el.swap.addEventListener('click', swapAB);
        el.undo.addEventListener('click', undo);
        el.redo.addEventListener('click', redo);
        el.clear.addEventListener('click', clearBlanks);

        // Custom Sidebar Inputs
        el.source.addEventListener('input', () => {
            updateUI();
            schedulePersist();
            scheduleRebuild();
        });
        el.source.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                flushRebuild();
            }
        });

        const onSheetTextInput = () => {
            schedulePersist();
            if (currentView !== 'editor') renderCurrentView();
        };
        el.title.addEventListener('input', onSheetTextInput);
        el.instructions.addEventListener('input', onSheetTextInput);
        for (const s of Object.values(SIDES)) {
            s.input.addEventListener('input', onSheetTextInput);
            s.on.addEventListener('change', () => {
                updateHelperCards();
                onSheetTextInput();
            });
        }

        el.density.addEventListener('input', () => setDensity(el.density.value));
        el.autoSplit.addEventListener('click', autoSplit);
        el.draft.addEventListener('click', autoDraft);

        for (const r of sizeRadios) {
            r.addEventListener('change', () => {
                if (r.checked) setFontPt(SIZE_PRESETS[r.value] || 16);
            });
        }
        el.fontSizeSlider.addEventListener('input', () => setFontPt(el.fontSizeSlider.value));
        for (const r of orientRadios) {
            r.addEventListener('change', () => {
                if (r.checked) setOrientation(r.value);
            });
        }

        for (const btn of blankStyleBtns) {
            btn.addEventListener('click', () => {
                blankStyle = btn.dataset.blankStyleBtn;
                syncControlsFromState();
                syncPageSetup();
                schedulePersist();
            });
        }
        for (const btn of blankWidthBtns) {
            btn.addEventListener('click', () => {
                blankWidth = btn.dataset.blankWidthBtn;
                syncControlsFromState();
                syncPageSetup();
                schedulePersist();
            });
        }
        el.showNumbers.addEventListener('change', () => {
            showNumbers = el.showNumbers.checked;
            syncPageSetup();
            schedulePersist();
        });
        el.showTips.addEventListener('change', () => {
            showTips = el.showTips.checked;
            if (currentView === 'studentA' || currentView === 'studentB' || currentView === 'side') {
                renderCurrentView();
            }
            schedulePersist();
        });

        // Bottom Dock Controls
        el.dockOrient.addEventListener('click', () => setOrientation(pageOrient === 'portrait' ? 'landscape' : 'portrait'));
        el.dockSizeDown.addEventListener('click', () => setFontPt(fontPt - 1));
        el.dockSizeUp.addEventListener('click', () => setFontPt(fontPt + 1));
        for (const btn of zoomBtns) {
            btn.addEventListener('click', () => setPreviewZoom(btn.dataset.zoom));
        }

        // Print Buttons (Sidebar & Dock)
        el.printA.addEventListener('click', () => printDocument('studentA'));
        el.printB.addEventListener('click', () => printDocument('studentB'));
        el.printKey.addEventListener('click', () => printDocument('teacher'));
        el.printAll.addEventListener('click', () => printDocument('all'));
        $('ws-quick-print-btn')?.addEventListener('click', () => printDocument('all'));
        el.dockPrintA.addEventListener('click', () => printDocument('studentA'));
        el.dockPrintB.addEventListener('click', () => printDocument('studentB'));
        el.dockPrintKey.addEventListener('click', () => printDocument('teacher'));
        el.dockPrintAll.addEventListener('click', () => printDocument('all'));

        // Other Actions
        el.loadExample.addEventListener('click', () => loadExample({ cycle: false }));
        el.emptyExample.addEventListener('click', () => loadExample({ cycle: false }));
        el.openImport.addEventListener('click', () => importModal?.open());
        el.emptyImport.addEventListener('click', () => importModal?.open());
        el.newSet.addEventListener('click', () => infoGapSetsLib?.createNew());

        el.clearText.addEventListener('click', async () => {
            if (!el.source.value.trim()) return;
            const ok = await showConfirm('Clear Passage?', 'Remove the reading passage and all of its blanks?', 'Clear Text');
            if (!ok) return;
            el.source.value = '';
            build();
            showToast('Passage cleared', 'info');
            el.source.focus();
        });

        el.theme.addEventListener('click', () => setTheme(!document.documentElement.classList.contains('dark')));
        el.help.addEventListener('click', openHelp);
        el.helpClose.addEventListener('click', closeHelp);
        el.helpGotIt.addEventListener('click', closeHelp);
        el.helpModal.addEventListener('click', (e) => {
            if (e.target === el.helpModal) closeHelp();
        });

        // Keyboard shortcuts: 1–4 tools, Ctrl+Z undo, Ctrl+Y / Ctrl+Shift+Z redo, Esc closes help
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !el.helpModal.classList.contains('hidden')) {
                closeHelp();
                return;
            }
            const t = e.target;
            const typing = t && (
                t.tagName === 'TEXTAREA' ||
                (t.tagName === 'INPUT' && !['radio', 'checkbox', 'range'].includes(t.type)) ||
                t.tagName === 'SELECT' ||
                t.isContentEditable
            );
            if (typing) return;
            if (
                document.querySelector('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open, #kk-confirm-modal:not(.hidden)') ||
                !el.helpModal.classList.contains('hidden')
            ) {
                return;
            }
            const lower = e.key.toLowerCase();
            if ((e.ctrlKey || e.metaKey) && !e.shiftKey && lower === 'z') {
                e.preventDefault();
                undo();
                return;
            }
            if ((e.ctrlKey || e.metaKey) && (lower === 'y' || (e.shiftKey && lower === 'z'))) {
                e.preventDefault();
                redo();
                return;
            }
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const idx = ['1', '2', '3', '4'].indexOf(e.key);
            if (idx !== -1) {
                setBrush(BRUSHES[idx]);
                showToast(`Tool: ${['Cycle', 'Paint A', 'Paint B', 'Eraser'][idx]}`, 'info');
            }
        });

        window.addEventListener('resize', () => {
            if (currentZoomMode === 'fit') scheduleZoom();
        });
        window.addEventListener('pagehide', flushPersist);
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') flushPersist();
        });
    }

    // ----- Startup -----
    async function init() {
        if (typeof window.requireAuth === 'function') {
            await window.requireAuth();
        }

        wireEvents();
        setDensity(25, true);
        setStudioTab('content');
        initImportModal();
        infoGapSetsLib = initInfoGapSetsLibrary();

        const boot = infoGapSetsLib ? infoGapSetsLib.initLocal() : null;
        if (boot && boot.workspace) {
            applyWorkspaceData(boot.workspace);
        } else {
            applyWorkspaceData({
                source: DEFAULT_PASSAGE,
                title: '',
                instructions: '',
                helperA: DEFAULT_HELPER_A,
                helperB: DEFAULT_HELPER_B,
                helperAOn: true,
                helperBOn: true,
            });
            state = smartSplit(doc.words, 25);
            recountBlanks();
            renderCurrentView();
            updateUI();
        }

        applyUiMode(readSavedMode(), { persist: false });
        const isDark = document.documentElement.classList.contains('dark');
        el.theme.setAttribute('aria-pressed', String(isDark));
        updateThemeIcon(isDark);
        syncControlsFromState();
        syncPageSetup();
        refreshIcons(document.body);
        infoGapSetsLib?.renderBar();

        loadStarterPacks();
        if (infoGapSetsLib) {
            infoGapSetsLib.syncFromCloud().catch(() => {});
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();
