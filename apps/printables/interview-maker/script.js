(() => {
    'use strict';

    // ===== CONSTANTS & PRESERVE BACKWARD-COMPATIBLE KEYS ====================

    const MAX_COLS = 8;
    const MIN_COLS = 1;
    const MAX_ROWS = 30;
    const MIN_ROWS = 1;
    const MIN_FONT = 12;
    const MAX_FONT = 22;
    const MIN_ROW_HEIGHT = 40;
    const MAX_ROW_HEIGHT = 150;
    const MAX_HISTORY = 40;

    // Preserved keys so existing saved handouts & cloud sets keep loading seamlessly
    const STORAGE_KEY = 'klasskit_interview_maker_v1';
    const SETS_KEY = 'klasskit_interview_maker_sets_v1';
    const CLOUD_TOOL_KEY = 'interview-maker';
    const MODE_KEY = 'kk_interview-maker_mode';
    const ZOOM_KEY = 'interviewmaker_zoom';
    const THEME_KEY = 'theme_interview-maker';

    const DEFAULT_TITLE_PLACEHOLDER = 'Class Survey';
    const DEFAULT_INSTRUCTION_PLACEHOLDER = 'Walk around and ask your classmates, then write their answers.';
    const DEFAULT_REPORT_PROMPT = 'Write 2–3 sentences about what you learned from your classmates:';
    const VALID_ACCENTS = new Set(['bw', 'blue', 'green', 'orange', 'pink']);

    const TEMPLATES = {
        fsw: {
            title: 'Find Someone Who…',
            instruction: 'Walk around and ask Yes/No questions. When someone says "Yes", write their name and ask one more question. Use each name only once!',
            headers: ['Find someone who…', 'Name', 'Extra Detail'],
            rows: [
                ['…can swim', 'Budi', 'Where? At the beach'],
                ['…has a pet'],
                ['…can play an instrument'],
                ['…likes spicy food'],
                ['…was born in the same month as you'],
                ['…has been to another country'],
                ['…gets up before 6 a.m.'],
                ['…can speak three languages'],
            ],
            rowHeight: 60,
            fontSize: 16,
            orient: 'portrait',
            accent: 'blue',
            exampleRow: true,
            autoNumber: true,
            showPrompts: true,
            promptAsk: 'Can you swim? / Do you have a pet?',
            promptAnswer: "Yes, I can. / No, I don't.",
            showReport: true,
            reportPrompt: DEFAULT_REPORT_PROMPT,
            reportLines: 3,
        },
        survey: {
            title: 'Class Survey: Favourites',
            instruction: 'Survey five classmates about their favourite things and write down their answers in short phrases.',
            headers: ['Classmate Name', 'Favourite Food', 'Favourite Hobby', 'Dream Travel Spot'],
            rows: [
                ['Sarah', 'Spicy Ramen', 'Playing Badminton', 'Tokyo, Japan'],
                [], [], [], [], [],
            ],
            rowHeight: 60,
            fontSize: 16,
            orient: 'portrait',
            accent: 'blue',
            exampleRow: true,
            autoNumber: true,
            showPrompts: true,
            promptAsk: 'What is your favourite…?',
            promptAnswer: 'My favourite … is …',
            showReport: true,
            reportPrompt: 'Which answer was the most popular? Write 2–3 sentences about your results:',
            reportLines: 4,
        },
        getknow: {
            title: 'Get to Know You',
            instruction: 'Meet new classmates! Ask each person the questions and write their answers.',
            headers: ['Name', 'Birthday', 'Hometown', 'Hobby', 'Favourite Food'],
            rows: [
                ['Ms. Rina', '12 May', 'Batam', 'Reading', 'Fried rice'],
                [], [], [], [], [], [],
            ],
            rowHeight: 60,
            fontSize: 15,
            orient: 'portrait',
            accent: 'green',
            exampleRow: true,
            autoNumber: true,
            showPrompts: true,
            promptAsk: 'When is your birthday? / Where are you from?',
            promptAnswer: "My birthday is on… / I'm from…",
            showReport: true,
            reportPrompt: DEFAULT_REPORT_PROMPT,
            reportLines: 3,
        },
        pastweekend: {
            title: 'Last Weekend',
            instruction: 'Ask your classmates about last weekend. Use the past simple tense in your questions and answers.',
            headers: ['Name', 'Where did you go?', 'What did you do?', 'Who with?', 'How was it?'],
            rows: [
                ['Andi', 'The beach', 'Swam and played football', 'My family', 'Amazing!'],
                [], [], [], [], [],
            ],
            rowHeight: 70,
            fontSize: 15,
            orient: 'portrait',
            accent: 'orange',
            exampleRow: true,
            autoNumber: true,
            showPrompts: true,
            promptAsk: 'What did you do last weekend?',
            promptAnswer: 'I went to… / I played…',
            showReport: true,
            reportPrompt: 'Who had the best weekend? Write 2–3 sentences:',
            reportLines: 4,
        },
        weekend: {
            title: 'Weekend Plans Survey',
            instruction: 'Ask your classmates what they are going to do this weekend. Practice using "going to".',
            headers: ['Name', 'Saturday Morning', 'Saturday Evening', 'Sunday Activity'],
            rows: [
                ['Leo', 'Visit grandparents', 'Watch a movie', 'Finish homework'],
                [], [], [], [],
            ],
            rowHeight: 60,
            fontSize: 16,
            orient: 'portrait',
            accent: 'blue',
            exampleRow: true,
            autoNumber: false,
            showPrompts: true,
            promptAsk: 'What are you going to do on Saturday?',
            promptAnswer: "I'm going to…",
            showReport: false,
            reportPrompt: DEFAULT_REPORT_PROMPT,
            reportLines: 4,
        },
        landmark: {
            title: 'Landmark Survey',
            instruction: 'Go around the class and ask other students about the landmark they will be presenting.',
            headers: ['Student', 'Landmark', 'Description', 'Can Do'],
            rows: [
                ['Mr. Fahrul', 'Barelang Bridge', 'Big, Cool, Grey', 'You can buy things'],
                [], [], [], [],
            ],
            rowHeight: 60,
            fontSize: 16,
            orient: 'portrait',
            accent: 'pink',
            exampleRow: true,
            autoNumber: false,
            showPrompts: false,
            promptAsk: 'What landmark are you presenting? What can you do there?',
            promptAnswer: 'I am presenting… / You can…',
            showReport: false,
            reportPrompt: DEFAULT_REPORT_PROMPT,
            reportLines: 4,
        },
        book: {
            title: 'Book Club Survey',
            instruction: 'Ask your partners about a book or story they read recently and why they recommend it.',
            headers: ['Reader', 'Book Title', 'Main Character', 'Why Read It?'],
            rows: [
                ['Maya', 'The Little Prince', 'The Prince & Fox', 'Very meaningful story'],
                [], [], [], [],
            ],
            rowHeight: 70,
            fontSize: 16,
            orient: 'portrait',
            accent: 'orange',
            exampleRow: true,
            autoNumber: false,
            showPrompts: false,
            promptAsk: 'What book did you read? Who is the main character?',
            promptAnswer: 'I read… / The main character is…',
            showReport: false,
            reportPrompt: DEFAULT_REPORT_PROMPT,
            reportLines: 4,
        },
    };

    // Blank / default workspace intentionally uses empty title & instruction
    // so sidebar inputs stay clean and preview/print fall back to placeholders.
    const BLANK = {
        title: '',
        instruction: '',
        headers: ['Student Name', 'Question 1', 'Question 2', 'Question 3'],
        rows: [[], [], [], [], []],
        rowHeight: 60,
        fontSize: 16,
        orient: 'portrait',
        accent: 'blue',
        exampleRow: false,
        autoNumber: false,
        showPrompts: false,
        promptAsk: '',
        promptAnswer: '',
        showReport: false,
        reportPrompt: DEFAULT_REPORT_PROMPT,
        reportLines: 4,
    };

    // ===== HELPERS ==========================================================

    const $ = (id) => document.getElementById(id);
    const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
    const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
    const todayString = () =>
        new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    const spaceLabel = (px) => (px < 50 ? 'Small' : px < 90 ? 'Medium' : px < 120 ? 'Large' : 'Extra large');

    const refreshIcons = (root) => {
        if (!window.lucide) return;
        if (root && root.querySelectorAll) {
            const nodes = root.querySelectorAll('[data-lucide]');
            if (nodes.length) window.lucide.createIcons({ nodes });
            return;
        }
        window.lucide.createIcons();
    };

    const readStorage = (key, fallback = '') => {
        try {
            return localStorage.getItem(key) ?? fallback;
        } catch {
            return fallback;
        }
    };

    const writeStorage = (key, val) => {
        try {
            localStorage.setItem(key, val);
        } catch {
            /* ignore storage quota / private mode */
        }
    };

    // Compiled regexes hoisted outside parse loops
    const PIPE_SEP_RE = /^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?\s*$/;
    const ASK_RE = /^ask\s*:/i;
    const ANSWER_RE = /^answer\s*:/i;
    const NAME_COL_RE = /^(?:name|student|classmate)/i;

    // ===== DOM CACHE ========================================================

    const el = {
        body: document.body,
        panelToggle: $('panel-toggle-btn'),
        qcQuick: $('btn-qc-quick'),
        qcCustom: $('btn-qc-custom'),
        undoBtn: $('undo-btn'),
        redoBtn: $('redo-btn'),
        printTop: $('print-btn'),
        quickPrint: $('quick-print-btn'),
        customPrint: $('custom-print-btn'),
        quickTheme: $('quick-theme-btn'),
        customTheme: $('theme-btn'),
        quickHelp: $('quick-help-btn'),
        customHelp: $('help-btn'),

        // Quick inputs
        quickBadge: $('quick-table-badge'),
        quickNew: $('quick-new-btn'),
        quickLibrary: $('quick-library-btn'),
        quickExample: $('quick-example-btn'),
        quickTitle: $('quick-title'),
        quickSubtitle: $('quick-subtitle'),
        quickFontDown: $('quick-font-down'),
        quickFontUp: $('quick-font-up'),
        quickFontVal: $('quick-font-val'),
        quickSpaceDown: $('quick-space-down'),
        quickSpaceUp: $('quick-space-up'),
        quickSpaceVal: $('quick-space-val'),
        quickAddCol: $('quick-add-col-btn'),
        quickImport: $('quick-import-btn'),
        quickAddRow: $('quick-add-row-btn'),
        quickRemoveRow: $('quick-remove-row-btn'),
        quickToggleExample: $('quick-toggle-example'),
        quickToggleNumber: $('quick-toggle-number'),

        // Custom inputs
        newSet: $('new-set-btn'),
        bulkImport: $('bulk-import-btn'),
        customTitle: $('custom-title'),
        customSubtitle: $('custom-subtitle'),
        addCol: $('add-col-btn'),
        addRow: $('add-row-btn'),
        add5Rows: $('add-5-rows-btn'),
        shuffleRows: $('shuffle-rows-btn'),
        removeRow: $('remove-row-btn'),
        clearAnswers: $('clear-answers-btn'),
        toggleExample: $('toggle-example'),
        toggleNumber: $('toggle-number'),
        togglePrompts: $('toggle-prompts'),
        toggleReport: $('toggle-report'),
        reportLinesWrap: $('report-lines-wrap'),
        reportLinesSlider: $('report-lines-slider'),
        reportLinesDisplay: $('report-lines-display'),
        fontSlider: $('font-slider'),
        fontDisplay: $('font-display'),
        spaceSlider: $('spacing-slider'),
        spaceDisplay: $('spacing-display'),
        hint: $('col-hint'),
        newBlank: $('new-blank-btn'),
        resetBtn: $('reset-btn'),

        // Preview / paper
        previewArea: $('previewArea'),
        paper: $('paper-sheet'),
        docTitle: $('doc-title'),
        docDate: $('doc-date'),
        docInstruction: $('doc-instruction'),
        table: $('interview-table'),
        controlsRow: $('col-controls-row'),
        headersRow: $('headers-row'),
        tableBody: $('table-body'),
        promptsBox: $('prompts-box'),
        reportBox: $('report-box'),
        reportLines: $('report-lines'),
        tableCounter: $('table-counter'),
        toolbarCounter: $('toolbar-counter'),
        pageStyle: $('page-style'),

        // Modal / zoom
        helpModal: $('helpModal'),
        helpClose: $('help-close-btn'),
        helpGotIt: $('help-got-it-btn'),
        zoomBar: $('zoom-bar'),
    };

    const quickOrientBtns = [...document.querySelectorAll('[data-q-orient]')];
    const customOrientRadios = [...document.querySelectorAll('input[name="page-orient"]')];
    const accentBtns = [...document.querySelectorAll('.accent-swatch[data-accent]')];
    const zoomBtns = [...el.zoomBar.querySelectorAll('[data-zoom]')];

    // ===== STATE & HISTORY ==================================================

    let state = null;
    let setsLib = null;
    let undoStack = [];
    let redoStack = [];
    let saveTimer = null;
    let historyTimer = null;
    let resizeRaf = 0;
    let currentZoomMode = readStorage(ZOOM_KEY, 'fit') || 'fit';

    function showToast(message, type = 'info') {
        if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
            window.KlassKitModalToast.toast(message, type);
            return;
        }
        const container = $('toast-container');
        if (!container) return;
        const toast = document.createElement('div');
        const tones = {
            success: 'bg-green text-on-green border-line',
            error: 'bg-pink text-on-pink border-line',
            warning: 'bg-orange text-on-orange border-line',
            info: 'bg-blue text-on-blue border-line',
        };
        toast.className = `${tones[type] || tones.info} px-5 py-2.5 rounded-2xl shadow-hard border-2 font-extrabold text-xs uppercase tracking-wider pointer-events-auto`;
        toast.setAttribute('role', 'status');
        toast.textContent = message;
        container.appendChild(toast);
        while (container.children.length > 3) container.firstElementChild.remove();
        setTimeout(() => toast.remove(), 2600);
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
        if (setsLib && typeof setsLib.confirm === 'function') {
            return setsLib.confirm(title, message, yesLabel, 'triangle-alert', 'pink');
        }
        return Promise.resolve(window.confirm(`${title}\n\n${message}`));
    }

    function cloneState(src = state) {
        return {
            ...src,
            headers: src.headers.slice(),
            rows: src.rows.map((r) => r.slice()),
        };
    }

    function syncHistoryButtons() {
        el.undoBtn.disabled = undoStack.length === 0;
        el.redoBtn.disabled = redoStack.length === 0;
    }

    function pushHistorySnapshot(snapshot) {
        if (!snapshot) return;
        const serialized = JSON.stringify(snapshot);
        if (undoStack.length && undoStack[undoStack.length - 1] === serialized) return;
        undoStack.push(serialized);
        if (undoStack.length > MAX_HISTORY) undoStack.shift();
        redoStack = [];
        syncHistoryButtons();
    }

    function recordBeforeChange() {
        if (!state) return;
        pushHistorySnapshot(cloneState(state));
    }

    function scheduleHistorySnapshot() {
        if (!state) return;
        const snap = cloneState(state);
        if (historyTimer) clearTimeout(historyTimer);
        historyTimer = setTimeout(() => {
            historyTimer = null;
            pushHistorySnapshot(snap);
        }, 450);
    }

    function applyUndo() {
        if (!undoStack.length) return;
        if (historyTimer) {
            clearTimeout(historyTimer);
            historyTimer = null;
        }
        redoStack.push(JSON.stringify(cloneState(state)));
        const prev = JSON.parse(undoStack.pop());
        loadHandout(prev, { skipSave: false, skipHistory: true });
        syncHistoryButtons();
        showToast('Undone', 'info');
    }

    function applyRedo() {
        if (!redoStack.length) return;
        if (historyTimer) {
            clearTimeout(historyTimer);
            historyTimer = null;
        }
        undoStack.push(JSON.stringify(cloneState(state)));
        const next = JSON.parse(redoStack.pop());
        loadHandout(next, { skipSave: false, skipHistory: true });
        syncHistoryButtons();
        showToast('Redone', 'info');
    }

    // ===== STATE NORMALISATION & PERSISTENCE ================================

    function normalize(data) {
        const d = data || {};
        const headers = Array.isArray(d.headers) && d.headers.length
            ? d.headers.slice(0, MAX_COLS).map((h) => String(h ?? ''))
            : BLANK.headers.slice();
        const srcRows = Array.isArray(d.rows) && d.rows.length ? d.rows.slice(0, MAX_ROWS) : BLANK.rows;
        const rows = srcRows.map((r) => headers.map((_, i) => String((Array.isArray(r) ? r[i] : '') ?? '')));
        const bool = (v, def) => (typeof v === 'boolean' ? v : def);
        const str = (v, def) => (typeof v === 'string' ? v : def);
        const accent = VALID_ACCENTS.has(d.accent) ? d.accent : 'blue';

        return {
            title: str(d.title, ''),
            date: str(d.date, '') || todayString(),
            instruction: str(d.instruction, ''),
            headers,
            rows,
            rowHeight: clamp(Number(d.rowHeight) || 60, MIN_ROW_HEIGHT, MAX_ROW_HEIGHT),
            fontSize: clamp(Number(d.fontSize) || 16, MIN_FONT, MAX_FONT),
            orient: d.orient === 'landscape' ? 'landscape' : 'portrait',
            accent,
            exampleRow: bool(d.exampleRow, false),
            autoNumber: bool(d.autoNumber, false),
            showPrompts: bool(d.showPrompts, false),
            promptAsk: str(d.promptAsk, 'What is your favourite…?'),
            promptAnswer: str(d.promptAnswer, 'My favourite … is …'),
            showReport: bool(d.showReport, false),
            reportPrompt: str(d.reportPrompt, DEFAULT_REPORT_PROMPT),
            reportLines: clamp(parseInt(d.reportLines, 10) || 4, 2, 8),
        };
    }

    const serializeHandout = () => ({
        ...cloneState(state),
        activeSetId: setsLib ? setsLib.getActiveId() : null,
    });

    function flushPersist() {
        if (saveTimer) {
            clearTimeout(saveTimer);
            saveTimer = null;
        }
        if (!state) return;
        if (setsLib) {
            setsLib.markDirty();
        } else {
            writeStorage(STORAGE_KEY, JSON.stringify(serializeHandout()));
        }
    }

    function persistState(immediate = false) {
        if (!state) return;
        if (immediate) {
            flushPersist();
            return;
        }
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(flushPersist, 220);
    }

    // ===== RENDERING ========================================================

    function editableCell(tag, text, placeholder) {
        const cell = document.createElement(tag);
        cell.setAttribute('contenteditable', 'plaintext-only');
        cell.textContent = text || '';
        if (placeholder) cell.dataset.placeholder = placeholder;
        return cell;
    }

    function spacerCell(tag, extraClass = '') {
        const cell = document.createElement(tag);
        cell.className = extraClass ? `control-cell ${extraClass}` : 'control-cell';
        return cell;
    }

    function ctlButton(action, icon, label, extraClass, disabled, data) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = extraClass ? `ctl-btn ${extraClass}` : 'ctl-btn';
        btn.dataset.action = action;
        for (const [k, v] of Object.entries(data)) btn.dataset[k] = v;
        btn.title = label;
        btn.setAttribute('aria-label', label);
        btn.disabled = disabled;
        btn.innerHTML = `<i data-lucide="${icon}" stroke-width="3" class="w-3.5 h-3.5"></i>`;
        return btn;
    }

    function renderTable() {
        const n = state.headers.length;
        const numbered = state.autoNumber;

        // Column controls row
        const ctlFrag = document.createDocumentFragment();
        if (numbered) ctlFrag.appendChild(spacerCell('th', 'num-col'));
        for (let c = 0; c < n; c++) {
            const th = spacerCell('th');
            const wrap = document.createElement('div');
            wrap.className = 'flex items-center justify-center gap-1';
            wrap.append(
                ctlButton('col-left', 'chevron-left', 'Move column left', 'move', c === 0, { c }),
                ctlButton('col-del', 'x', 'Delete column', '', n <= MIN_COLS, { c }),
                ctlButton('col-right', 'chevron-right', 'Move column right', 'move', c === n - 1, { c }),
            );
            th.appendChild(wrap);
            ctlFrag.appendChild(th);
        }
        ctlFrag.appendChild(spacerCell('th', 'corner'));
        el.controlsRow.replaceChildren(ctlFrag);

        // Headers row
        const headFrag = document.createDocumentFragment();
        if (numbered) {
            const th = document.createElement('th');
            th.className = 'num-col';
            th.textContent = '#';
            headFrag.appendChild(th);
        }
        for (let c = 0; c < n; c++) {
            const th = editableCell('th', state.headers[c], 'Column title…');
            th.dataset.c = c;
            headFrag.appendChild(th);
        }
        headFrag.appendChild(spacerCell('th', 'corner'));
        el.headersRow.replaceChildren(headFrag);

        // Body rows
        const bodyFrag = document.createDocumentFragment();
        const rowsCount = state.rows.length;
        let counter = 0;
        for (let r = 0; r < rowsCount; r++) {
            const row = state.rows[r];
            const tr = document.createElement('tr');
            const isExample = state.exampleRow && r === 0;
            if (isExample) tr.className = 'example-row';
            if (numbered) {
                const td = document.createElement('td');
                td.className = 'num-col';
                td.textContent = isExample ? 'e.g.' : String(++counter);
                tr.appendChild(td);
            }
            for (let c = 0; c < n; c++) {
                const txt = row[c] || '';
                const td = editableCell('td', txt, isExample && txt === '' ? 'Model answer…' : '');
                td.dataset.r = r;
                td.dataset.c = c;
                if (isExample && c === 0) td.className = 'example-first';
                tr.appendChild(td);
            }
            const del = spacerCell('td');
            del.appendChild(ctlButton('row-del', 'x', isExample ? 'Delete example row' : 'Delete row', '', rowsCount <= MIN_ROWS, { r }));
            tr.appendChild(del);
            bodyFrag.appendChild(tr);
        }
        el.tableBody.replaceChildren(bodyFrag);

        syncCounters();
        refreshIcons(el.table);
    }

    function syncCounters() {
        const n = state.headers.length;
        const m = state.rows.length;
        const students = state.exampleRow ? Math.max(0, m - 1) : m;
        const shortText = `${plural(n, 'col')} · ${plural(m, 'row')}`;
        const fullText = `${plural(n, 'column')} · ${plural(m, 'row')}`;
        el.quickBadge.textContent = shortText;
        el.tableCounter.textContent = fullText;
        el.toolbarCounter.textContent = state.exampleRow
            ? `${shortText} · ${plural(students, 'classmate')} + e.g.`
            : `${shortText} · ${plural(students, 'classmate')}`;
        const atMaxCols = n >= MAX_COLS;
        const atMaxRows = m >= MAX_ROWS;
        const atMinRows = m <= MIN_ROWS;
        el.addCol.disabled = atMaxCols;
        el.quickAddCol.disabled = atMaxCols;
        el.hint.classList.toggle('hidden', !atMaxCols);
        el.addRow.disabled = atMaxRows;
        el.quickAddRow.disabled = atMaxRows;
        el.add5Rows.disabled = atMaxRows;
        el.removeRow.disabled = atMinRows;
        el.quickRemoveRow.disabled = atMinRows;
    }

    function renderSections() {
        el.promptsBox.classList.toggle('hidden', !state.showPrompts);
        el.reportBox.classList.toggle('hidden', !state.showReport);
        el.reportLinesWrap.classList.toggle('hidden', !state.showReport);
        el.reportLinesSlider.value = String(state.reportLines);
        el.reportLinesDisplay.textContent = plural(state.reportLines, 'line');
        const frag = document.createDocumentFragment();
        for (let i = 0; i < state.reportLines; i++) {
            const div = document.createElement('div');
            div.className = 'ruled-line';
            frag.appendChild(div);
        }
        el.reportLines.replaceChildren(frag);
    }

    function syncTitleAndSubtitleInputs(source) {
        if (source !== 'quick-title' && el.quickTitle.value !== state.title) el.quickTitle.value = state.title;
        if (source !== 'custom-title' && el.customTitle.value !== state.title) el.customTitle.value = state.title;
        if (source !== 'doc-title' && el.docTitle.textContent !== state.title) el.docTitle.textContent = state.title;

        if (source !== 'quick-subtitle' && el.quickSubtitle.value !== state.instruction) el.quickSubtitle.value = state.instruction;
        if (source !== 'custom-subtitle' && el.customSubtitle.value !== state.instruction) el.customSubtitle.value = state.instruction;
        if (source !== 'doc-instruction' && el.docInstruction.textContent !== state.instruction) el.docInstruction.textContent = state.instruction;
    }

    function fillDocFields() {
        const nodes = el.paper.querySelectorAll('[data-field]');
        for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i];
            node.textContent = state[node.dataset.field] ?? '';
        }
        syncTitleAndSubtitleInputs();
    }

    function syncSidebarControls() {
        el.toggleExample.checked = state.exampleRow;
        el.quickToggleExample.checked = state.exampleRow;
        el.toggleNumber.checked = state.autoNumber;
        el.quickToggleNumber.checked = state.autoNumber;
        el.togglePrompts.checked = state.showPrompts;
        el.toggleReport.checked = state.showReport;

        for (let i = 0; i < customOrientRadios.length; i++) {
            customOrientRadios[i].checked = customOrientRadios[i].value === state.orient;
        }
        for (let i = 0; i < quickOrientBtns.length; i++) {
            const active = quickOrientBtns[i].dataset.qOrient === state.orient;
            quickOrientBtns[i].classList.toggle('active', active);
            quickOrientBtns[i].setAttribute('aria-pressed', String(active));
        }
        for (let i = 0; i < accentBtns.length; i++) {
            accentBtns[i].classList.toggle('active', accentBtns[i].dataset.accent === state.accent);
        }
    }

    function applyFontSize(px, skipSave = false) {
        state.fontSize = clamp(Number(px) || 16, MIN_FONT, MAX_FONT);
        const valText = `${state.fontSize}px`;
        document.documentElement.style.setProperty('--sheet-font-size', valText);
        el.fontSlider.value = String(state.fontSize);
        el.fontDisplay.textContent = valText;
        el.quickFontVal.textContent = valText;
        el.quickFontDown.disabled = state.fontSize <= MIN_FONT;
        el.quickFontUp.disabled = state.fontSize >= MAX_FONT;
        if (!skipSave) persistState();
    }

    function applyRowHeight(px, skipSave = false) {
        state.rowHeight = clamp(Number(px) || 60, MIN_ROW_HEIGHT, MAX_ROW_HEIGHT);
        document.documentElement.style.setProperty('--row-height', `${state.rowHeight}px`);
        el.spaceSlider.value = String(state.rowHeight);
        const label = spaceLabel(state.rowHeight);
        el.spaceDisplay.textContent = label;
        el.spaceSlider.setAttribute('aria-valuetext', label);
        el.quickSpaceVal.textContent = `${state.rowHeight}px`;
        el.quickSpaceDown.disabled = state.rowHeight <= MIN_ROW_HEIGHT;
        el.quickSpaceUp.disabled = state.rowHeight >= MAX_ROW_HEIGHT;
        if (!skipSave) persistState();
    }

    function applyAccent(accent, skipSave = false) {
        state.accent = VALID_ACCENTS.has(accent) ? accent : 'blue';
        el.paper.dataset.accent = state.accent;
        for (let i = 0; i < accentBtns.length; i++) {
            accentBtns[i].classList.toggle('active', accentBtns[i].dataset.accent === state.accent);
        }
        if (!skipSave) persistState();
    }

    function applyOrientation(skipSave = false) {
        document.documentElement.dataset.orient = state.orient;
        el.pageStyle.textContent = `@page { size: A4 ${state.orient}; margin: 0; }`;
        el.paper.classList.toggle('landscape-paper', state.orient === 'landscape');
        syncSidebarControls();
        applyPreviewZoom();
        if (!skipSave) persistState();
    }

    function loadHandout(data, { skipSave = false, skipHistory = false } = {}) {
        if (!skipHistory && state) recordBeforeChange();
        state = normalize(data);
        fillDocFields();
        syncSidebarControls();
        renderTable();
        renderSections();
        applyAccent(state.accent, true);
        applyFontSize(state.fontSize, true);
        applyRowHeight(state.rowHeight, true);
        applyOrientation(true);
        if (!skipSave) persistState(true);
    }

    // ===== MODE & THEME =====================================================

    function setMode(mode) {
        const next = mode === 'custom' ? 'custom' : 'quick';
        el.body.dataset.mode = next;
        const isQuick = next === 'quick';
        el.qcQuick.classList.toggle('active', isQuick);
        el.qcQuick.setAttribute('aria-selected', String(isQuick));
        el.qcCustom.classList.toggle('active', !isQuick);
        el.qcCustom.setAttribute('aria-selected', String(!isQuick));
        writeStorage(MODE_KEY, next);
        // Re-fit A4 preview after sidebar width settles
        requestAnimationFrame(applyPreviewZoom);
    }

    function setTheme(dark) {
        document.documentElement.classList.toggle('dark', dark);
        el.quickTheme.setAttribute('aria-pressed', String(dark));
        el.customTheme.setAttribute('aria-pressed', String(dark));
        writeStorage(THEME_KEY, dark ? 'dark' : 'light');
        writeStorage('klasskit-theme', dark ? 'dark' : 'light');
    }

    function togglePanelCollapsed() {
        const collapsed = el.body.classList.toggle('panel-collapsed');
        const label = collapsed ? 'Show setup panel' : 'Hide setup panel';
        el.panelToggle.title = label;
        el.panelToggle.setAttribute('aria-label', label);
        el.panelToggle.innerHTML = `<i data-lucide="${collapsed ? 'panel-left-open' : 'panel-left-close'}" class="w-4 h-4"></i>`;
        refreshIcons(el.panelToggle);
        setTimeout(() => {
            if (currentZoomMode === 'fit') applyPreviewZoom();
        }, 260);
    }

    // ===== PREVIEW ZOOM =====================================================

    function applyPreviewZoom() {
        if (!el.previewArea) return;
        let zoomVal = 1;
        if (currentZoomMode === 'fit') {
            const availW = Math.max(300, el.previewArea.clientWidth - 64);
            const pagePx = state && state.orient === 'landscape' ? 1122 : 794;
            zoomVal = Math.min(1, Math.max(0.35, +(availW / pagePx).toFixed(2)));
        } else {
            zoomVal = parseFloat(currentZoomMode) || 1;
        }
        const wrapper = el.paper.parentElement;
        if (wrapper) wrapper.style.zoom = String(zoomVal);
        for (let i = 0; i < zoomBtns.length; i++) {
            const btn = zoomBtns[i];
            const active = btn.dataset.zoom === currentZoomMode;
            btn.classList.toggle('bg-blue', active);
            btn.classList.toggle('text-on-blue', active);
            btn.classList.toggle('text-ink-muted', !active);
        }
    }

    // ===== TABLE ACTIONS ====================================================

    function focusAndSelect(node) {
        if (!node) return;
        node.focus();
        const sel = window.getSelection && window.getSelection();
        if (!sel) return;
        const range = document.createRange();
        range.selectNodeContents(node);
        sel.removeAllRanges();
        sel.addRange(range);
    }

    const columnHasContent = (c) =>
        (state.headers[c] || '').trim() !== '' && state.rows.some((r) => (r[c] || '').trim() !== '');
    const rowHasContent = (r) => state.rows[r].some((t) => (t || '').trim() !== '');

    function addColumn() {
        if (state.headers.length >= MAX_COLS) {
            showToast(`Max ${MAX_COLS} columns fit on A4`, 'warning');
            return;
        }
        recordBeforeChange();
        state.headers.push('New Column');
        for (let i = 0; i < state.rows.length; i++) state.rows[i].push('');
        renderTable();
        persistState(true);
        const c = state.headers.length - 1;
        focusAndSelect(el.headersRow.querySelector(`th[data-c="${c}"]`));
        if (state.headers.length >= 6 && state.orient === 'portrait') {
            showToast('Tip: Switch to Landscape for 6–8 columns', 'info');
        } else {
            showToast('Column added — type its title', 'success');
        }
    }

    function moveColumn(c, dir) {
        const to = c + dir;
        if (to < 0 || to >= state.headers.length) return;
        recordBeforeChange();
        const swap = (arr) => {
            const tmp = arr[c];
            arr[c] = arr[to];
            arr[to] = tmp;
        };
        swap(state.headers);
        for (let i = 0; i < state.rows.length; i++) swap(state.rows[i]);
        renderTable();
        persistState(true);
        const btn = el.controlsRow.querySelector(`[data-action="${dir < 0 ? 'col-left' : 'col-right'}"][data-c="${to}"]`);
        if (btn && !btn.disabled) btn.focus();
    }

    async function removeColumn(c) {
        if (state.headers.length <= MIN_COLS) {
            showToast('A sheet needs at least 1 column', 'warning');
            return;
        }
        const name = (state.headers[c] || '').trim() || `Column ${c + 1}`;
        if (columnHasContent(c)) {
            const ok = await showConfirm('Delete Column?', `"${name}" contains text. Delete this column and everything in it?`, 'Delete');
            if (!ok) return;
        }
        recordBeforeChange();
        state.headers.splice(c, 1);
        for (let i = 0; i < state.rows.length; i++) state.rows[i].splice(c, 1);
        renderTable();
        persistState(true);
        showToast(`Deleted "${name}"`, 'info');
    }

    function addRows(k) {
        const space = MAX_ROWS - state.rows.length;
        if (space <= 0) {
            showToast(`Max ${MAX_ROWS} rows reached`, 'warning');
            return;
        }
        recordBeforeChange();
        const count = Math.min(k, space);
        for (let i = 0; i < count; i++) state.rows.push(state.headers.map(() => ''));
        renderTable();
        persistState(true);
        const lastRow = el.tableBody.rows[el.tableBody.rows.length - count];
        if (lastRow && lastRow.scrollIntoView) lastRow.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        showToast(count < k ? `Added ${plural(count, 'row')} (max ${MAX_ROWS})` : `Added ${plural(count, 'row')}`, count < k ? 'warning' : 'success');
    }

    async function removeRow(r) {
        if (state.rows.length <= MIN_ROWS) {
            showToast('A sheet needs at least 1 row', 'warning');
            return;
        }
        if (rowHasContent(r)) {
            const label = state.exampleRow && r === 0 ? 'The example row' : `Row ${r + 1}`;
            const ok = await showConfirm('Delete Row?', `${label} has text in it. Delete it?`, 'Delete');
            if (!ok) return;
        }
        recordBeforeChange();
        state.rows.splice(r, 1);
        renderTable();
        persistState(true);
        showToast('Row removed', 'info');
    }

    function shuffleRows() {
        const start = state.exampleRow ? 1 : 0;
        const pool = state.rows.slice(start);
        if (pool.length < 2) {
            showToast('Add at least 2 student rows to shuffle', 'warning');
            return;
        }
        recordBeforeChange();
        for (let i = pool.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = pool[i];
            pool[i] = pool[j];
            pool[j] = tmp;
        }
        state.rows = start ? [state.rows[0], ...pool] : pool;
        renderTable();
        persistState(true);
        showToast('Rows shuffled!', 'success');
    }

    async function clearAnswersOnly() {
        const start = state.exampleRow ? 1 : 0;
        const hasAny = state.rows.slice(start).some((r) => r.some((cell) => cell.trim() !== ''));
        if (!hasAny) {
            showToast('Student rows are already blank', 'info');
            return;
        }
        const ok = await showConfirm('Clear Answers?', 'Empty all student rows while keeping column headers and your example row?', 'Clear');
        if (!ok) return;
        recordBeforeChange();
        for (let r = start; r < state.rows.length; r++) {
            state.rows[r] = state.headers.map(() => '');
        }
        renderTable();
        persistState(true);
        showToast('Student rows cleared', 'success');
    }

    async function startNewSet() {
        const ok = await showConfirm('Start New Set?', 'Replace the current survey with a fresh blank sheet and clear the title and instructions?', 'New Set');
        if (!ok) return;
        if (setsLib) setsLib.detachActiveSet();
        loadHandout({ ...BLANK, date: todayString() });
        showToast('Fresh blank survey ready', 'success');
    }

    async function loadExampleSurvey() {
        const tpl = TEMPLATES.fsw;
        if (setsLib) setsLib.detachActiveSet();
        loadHandout({ ...tpl, date: todayString() });
        showToast(`Loaded "${tpl.title}" example`, 'success');
    }

    function printSheet() {
        if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
        }
        flushPersist();
        applyOrientation(true);
        window.print();
    }

    // ===== SETS LIBRARY & BULK IMPORT =======================================

    function initSetsLibrary() {
        if (!window.KlassKitSets) return null;
        return window.KlassKitSets.create({
            id: 'interview-sets-library',
            appId: CLOUD_TOOL_KEY,
            title: 'My Library',
            accentColor: 'blue',
            unitLabel: 'survey',
            unitLabelPlural: 'surveys',
            untitledLabel: 'Untitled Survey',
            mountBar: '#sets-library-slot',
            storageKey: STORAGE_KEY,
            libraryKey: SETS_KEY,
            cloudToolKey: CLOUD_TOOL_KEY,
            useToolSetsTable: true,
            getWorkspace: () => (state ? serializeHandout() : null),
            deserializeSet: (rec) => ({
                ...rec,
                title: rec.sheetTitle ?? rec.title ?? rec.name ?? '',
            }),
            getSetMeta: (s) => {
                const cCount = Array.isArray(s.headers) ? s.headers.length : 0;
                const rCount = Array.isArray(s.rows) ? s.rows.length : 0;
                return `${plural(cCount, 'col')} · ${plural(rCount, 'row')}`;
            },
            applyWorkspace(data) {
                if (!data || !Array.isArray(data.headers) || !data.headers.length) return;
                loadHandout(data, { skipSave: true });
            },
            createBlankWorkspace() {
                loadHandout({ ...BLANK, date: todayString() }, { skipSave: true });
            },
            onToast: (msg, type) => showToast(msg, type),
        });
    }

    function initBulkImport() {
        if (!window.KlassKitBulkImport) return null;
        return window.KlassKitBulkImport.create({
            id: 'interview-bulk-import-overlay',
            title: 'Paste Survey Questions',
            subtitle: 'Printable A4 classroom survey / Find Someone Who — copy AI template or paste below',
            accentColor: 'blue',
            unitLabel: 'item',
            unitLabelPlural: 'items',
            confirmText: 'Build Survey',
            guideItems: [
                {
                    label: 'Header & Prompts',
                    syntax: '## Survey Title\n? Student instructions\nAsk: Question?\nAnswer: My answer is...',
                    color: 'blue',
                    desc: 'Optional sheet title (##), instructions (?), and Ask:/Answer: speaking frames.',
                },
                {
                    label: 'Pipe Table',
                    syntax: 'Name | Food | Hobby\nMia | Tacos | Painting',
                    color: 'green',
                    desc: 'First pipe line sets column headers; following pipe lines pre-fill rows.',
                },
                {
                    label: 'Question List',
                    syntax: 'has a pet.\ncan play the piano.',
                    color: 'orange',
                    desc: 'One prompt per line fills rows or columns depending on the option below.',
                },
            ],
            tips: [
                '<strong>A4 Print Limits:</strong> Supports up to <b>8 columns</b> and <b>30 rows</b> per worksheet.',
                '<strong>Comments:</strong> Lines starting with <code>//</code> or single <code>#</code> are ignored.',
            ],
            placeholder: '## Weekend Survey\n? Survey 5 classmates about their weekend.\nAsk: What did you do on Saturday?\nAnswer: On Saturday, I...\n\nName | Saturday Activity | Favorite Food | Notes\nLeo (e.g.) | Visited grandma | Pizza | Fun!',
            template: `// ============================================================
//  KLASSKIT SURVEY MAKER (CLASSROOM SURVEY / FIND SOMEONE WHO) TEMPLATE
//  Lines starting with // or single # are ignored comments.
// ============================================================
//
// Optional Header:
// ## Survey Title         (worksheet heading)
// ? Instructions          (student directions)
// Ask: Question frame?    (speaking prompt box)
// Answer: Answer frame... (response frame box)
//
// Mode 1 — Pipe Table (first pipe line = Column Headers; next lines = Rows):
// Name | Prompt | Extra Details
// Maya (e.g.) | ...plays a musical instrument | Guitar (4 years)
//
// Mode 2 — Question List (one prompt per line, without pipes):
// Limits: Max 8 columns, max 30 rows.

## Find Someone Who...
? Talk to your classmates and write their name when the sentence is true!
Ask: Do you...?
Answer: Yes, I do! / No, I don't.

Name | Prompt | Extra Details
Maya (e.g.) | ...plays a musical instrument | Guitar (4 years)
 | ...has visited another country |
 | ...woke up before 7:00 AM |
 | ...loves spicy food |
 | ...has a pet at home |`,
            sample: '## Getting to Know You\n? Survey your classmates and fill in each column!\nAsk: What is your favorite...?\nAnswer: My favorite ... is ...\n\nClassmate | Favorite Season | Dream Job | Weekend Hobby\nSam (e.g.) | Autumn | Architect | Sketching\n | | | \n | | | \n | | | \n | | | ',
            options: [
                { id: 'asColumns', label: 'Use plain questions as Column Headers (instead of Find-Someone-Who rows)', defaultChecked: false },
                { id: 'appendRows', label: 'Add rows to the current table (keep existing title & headers)', defaultChecked: false },
            ],
            onCopyTemplate: () => showToast('Template copied — paste into any AI or editor!', 'success'),
            parse(rawText, opts) {
                const lines = String(rawText || '').replace(/\r\n?/g, '\n').split('\n');
                let title = '';
                let instruction = '';
                let promptAsk = '';
                let promptAnswer = '';
                const dataLines = [];
                const warnings = [];

                for (let i = 0; i < lines.length; i++) {
                    const t = lines[i].trim();
                    if (!t) continue;
                    if (t.startsWith('##')) { title = t.slice(2).trim(); continue; }
                    if (t.startsWith('?')) { instruction = t.slice(1).trim(); continue; }
                    if (ASK_RE.test(t)) { promptAsk = t.replace(ASK_RE, '').trim(); continue; }
                    if (ANSWER_RE.test(t)) { promptAnswer = t.replace(ANSWER_RE, '').trim(); continue; }
                    if (t.startsWith('#') || t.startsWith('//')) continue;
                    dataLines.push(t);
                }

                const isPipeTable = dataLines.some((l) => l.includes('|'));
                if (isPipeTable) {
                    const tableLines = dataLines.filter((l) => !PIPE_SEP_RE.test(l));
                    if (!tableLines.length) {
                        return { items: [], mode: 'table', headers: [], rows: [], title, instruction, promptAsk, promptAnswer, warnings, badges: [] };
                    }
                    const splitBoxed = (l) => l.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
                    const headerLine = tableLines[0];
                    const headerBoxed = headerLine.startsWith('|') && headerLine.endsWith('|') && splitBoxed(headerLine).some(Boolean);
                    const rawHeaders = headerBoxed ? splitBoxed(headerLine) : headerLine.split('|').map((c) => c.trim());
                    const headers = rawHeaders.slice(0, MAX_COLS);
                    if (rawHeaders.length > MAX_COLS) warnings.push(`First row trimmed to ${MAX_COLS} columns (A4 max).`);
                    const parsedBody = tableLines.slice(1).map((l) => {
                        if (headerBoxed) return splitBoxed(l);
                        const cells = l.split('|').map((c) => c.trim());
                        if (cells.length === headers.length + 2 && cells[0] === '' && cells[cells.length - 1] === '') {
                            return cells.slice(1, -1);
                        }
                        return cells;
                    });
                    const bodyRows = parsedBody.slice(0, MAX_ROWS);
                    if (parsedBody.length > MAX_ROWS) warnings.push(`Rows trimmed to ${MAX_ROWS} maximum.`);
                    let rows = bodyRows.map((r) => headers.map((_, ci) => r[ci] || ''));
                    if (rows.length === 0) rows = Array.from({ length: 5 }, () => headers.map(() => ''));
                    return {
                        items: rows,
                        mode: 'table',
                        headers,
                        rows,
                        title,
                        instruction,
                        promptAsk,
                        promptAnswer,
                        warnings,
                        badges: [
                            { tag: 'COLS', label: headers.join(' | '), tone: 'blue' },
                            ...rows.slice(0, 8).map((r, i) => ({ tag: `R${i + 1}`, label: r.join(' · ') || '(blank row)', tone: 'slate' })),
                        ],
                    };
                }

                const asCols = Boolean(opts && opts.asColumns);
                const limit = asCols ? MAX_COLS : MAX_ROWS;
                const plain = dataLines.slice(0, limit);
                if (dataLines.length > limit) {
                    warnings.push(asCols ? `Column headers trimmed to ${MAX_COLS} (A4 max).` : `List trimmed to ${MAX_ROWS} items.`);
                }
                return {
                    items: plain,
                    mode: 'list',
                    title,
                    instruction,
                    promptAsk,
                    promptAnswer,
                    warnings,
                    badges: plain.map((q, i) => ({
                        tag: asCols ? `COL ${i + 1}` : `ROW ${i + 1}`,
                        label: q,
                        tone: asCols ? 'blue' : 'green',
                    })),
                };
            },
            onImport(result, opts) {
                if (!result || !Array.isArray(result.items) || !result.items.length) return false;
                const append = Boolean(opts && opts.appendRows);
                const asColumns = Boolean(opts && opts.asColumns);
                const nextData = serializeHandout();

                // Always sync title & subtitle on replace so stale values never leak
                if (append) {
                    if (result.title) nextData.title = result.title;
                    if (result.instruction) nextData.instruction = result.instruction;
                } else {
                    nextData.title = result.title || '';
                    nextData.instruction = result.instruction || '';
                    nextData.date = todayString();
                }

                if (result.promptAsk || result.promptAnswer) {
                    nextData.showPrompts = true;
                    nextData.promptAsk = result.promptAsk || '';
                    nextData.promptAnswer = result.promptAnswer || '';
                } else if (!append) {
                    nextData.showPrompts = false;
                }

                if (result.mode === 'table') {
                    if (append) {
                        const mergedCols = nextData.headers.length >= result.headers.length ? nextData.headers : result.headers;
                        nextData.headers = mergedCols.slice(0, MAX_COLS);
                        const padded = result.rows.map((r) => nextData.headers.map((_, i) => r[i] || ''));
                        nextData.rows = [...nextData.rows.map((r) => nextData.headers.map((_, i) => r[i] || '')), ...padded].slice(0, MAX_ROWS);
                    } else {
                        nextData.headers = result.headers;
                        nextData.rows = result.rows;
                    }
                } else if (asColumns) {
                    const rawCols = result.items;
                    const cols = NAME_COL_RE.test(rawCols[0] || '') ? rawCols.slice(0, MAX_COLS) : ['Student Name', ...rawCols].slice(0, MAX_COLS);
                    nextData.headers = cols;
                    nextData.rows = append
                        ? nextData.rows.map((r) => cols.map((_, i) => r[i] || ''))
                        : Array.from({ length: 5 }, () => cols.map(() => ''));
                } else {
                    const headers = append ? nextData.headers : ['Name', 'Find someone who / Prompt', 'Details'];
                    const promptIdx = headers.length > 1 ? 1 : 0;
                    const newRows = result.items.map((q) => headers.map((_, ci) => (ci === promptIdx ? q : '')));
                    nextData.headers = headers;
                    nextData.rows = append
                        ? [...nextData.rows.map((r) => headers.map((_, i) => r[i] || '')), ...newRows].slice(0, MAX_ROWS)
                        : newRows.slice(0, MAX_ROWS);
                }

                if (setsLib && !append) setsLib.detachActiveSet();
                loadHandout(nextData);
                showToast(`Imported ${result.items.length} item(s) into Survey Maker`, 'success');
                return true;
            },
        });
    }

    // ===== MODAL ============================================================

    const openHelpModal = () => {
        el.helpModal.classList.remove('hidden');
        el.helpModal.classList.add('flex');
        refreshIcons(el.helpModal);
        setTimeout(() => el.helpGotIt.focus(), 30);
    };

    const closeHelpModal = () => {
        el.helpModal.classList.add('hidden');
        el.helpModal.classList.remove('flex');
    };

    // ===== EVENT WIRING =====================================================

    function bindEvents(bulkModal) {
        // Mode switch
        el.qcQuick.addEventListener('click', () => setMode('quick'));
        el.qcCustom.addEventListener('click', () => setMode('custom'));

        // Workspace topbar
        el.panelToggle.addEventListener('click', togglePanelCollapsed);
        el.undoBtn.addEventListener('click', applyUndo);
        el.redoBtn.addEventListener('click', applyRedo);
        el.printTop.addEventListener('click', printSheet);
        el.quickPrint.addEventListener('click', printSheet);
        el.customPrint.addEventListener('click', printSheet);
        window.addEventListener('beforeprint', () => applyOrientation(true));

        // Theme & Help
        const toggleTheme = () => setTheme(!document.documentElement.classList.contains('dark'));
        el.quickTheme.addEventListener('click', toggleTheme);
        el.customTheme.addEventListener('click', toggleTheme);
        el.quickHelp.addEventListener('click', openHelpModal);
        el.customHelp.addEventListener('click', openHelpModal);
        el.helpClose.addEventListener('click', closeHelpModal);
        el.helpGotIt.addEventListener('click', closeHelpModal);
        el.helpModal.addEventListener('click', (e) => {
            if (e.target === el.helpModal) closeHelpModal();
        });

        // Two-way Title & Instructions sync
        const bindMetaInput = (node, field, sourceKey) => {
            node.addEventListener('input', () => {
                if (!state) return;
                scheduleHistorySnapshot();
                state[field] = node.value;
                syncTitleAndSubtitleInputs(sourceKey);
                persistState();
            });
        };
        bindMetaInput(el.quickTitle, 'title', 'quick-title');
        bindMetaInput(el.customTitle, 'title', 'custom-title');
        bindMetaInput(el.quickSubtitle, 'instruction', 'quick-subtitle');
        bindMetaInput(el.customSubtitle, 'instruction', 'custom-subtitle');

        // Direct edits on paper (delegated)
        el.paper.addEventListener('input', (e) => {
            const t = e.target.closest('[contenteditable]');
            if (!t || !state) return;
            if (t.textContent === '' && t.innerHTML !== '') t.innerHTML = '';
            scheduleHistorySnapshot();
            const text = t.textContent;
            if (t.dataset.field) {
                state[t.dataset.field] = text;
                if (t.dataset.field === 'title') syncTitleAndSubtitleInputs('doc-title');
                if (t.dataset.field === 'instruction') syncTitleAndSubtitleInputs('doc-instruction');
            } else if (t.dataset.r !== undefined && t.dataset.c !== undefined) {
                const row = state.rows[Number(t.dataset.r)];
                if (row) row[Number(t.dataset.c)] = text;
            } else if (t.dataset.c !== undefined) {
                state.headers[Number(t.dataset.c)] = text;
            }
            persistState();
        });

        el.paper.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && e.target.closest('[data-single-line]')) e.preventDefault();
        });

        // Delegated table controls
        el.table.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-action]');
            if (!btn || btn.disabled) return;
            const c = Number(btn.dataset.c);
            const r = Number(btn.dataset.r);
            switch (btn.dataset.action) {
                case 'col-left': moveColumn(c, -1); break;
                case 'col-right': moveColumn(c, 1); break;
                case 'col-del': removeColumn(c); break;
                case 'row-del': removeRow(r); break;
            }
        });

        // Quick essentials
        el.quickNew.addEventListener('click', startNewSet);
        el.newSet.addEventListener('click', startNewSet);
        el.quickExample.addEventListener('click', loadExampleSurvey);
        el.quickLibrary.addEventListener('click', () => {
            if (setsLib && typeof setsLib.openLibrary === 'function') {
                setsLib.openLibrary();
            } else {
                showToast('Library is loading…', 'info');
            }
        });

        // Bulk import triggers
        const openImport = () => bulkModal?.open();
        el.quickImport.addEventListener('click', openImport);
        el.bulkImport.addEventListener('click', openImport);

        // Quick & Custom table actions
        el.quickAddCol.addEventListener('click', addColumn);
        el.addCol.addEventListener('click', addColumn);
        el.quickAddRow.addEventListener('click', () => addRows(1));
        el.addRow.addEventListener('click', () => addRows(1));
        el.add5Rows.addEventListener('click', () => addRows(5));
        el.quickRemoveRow.addEventListener('click', () => removeRow(state.rows.length - 1));
        el.removeRow.addEventListener('click', () => removeRow(state.rows.length - 1));
        el.shuffleRows.addEventListener('click', shuffleRows);
        el.clearAnswers.addEventListener('click', clearAnswersOnly);

        // Toggles (synced between Quick & Custom)
        const setExampleRow = (checked) => {
            recordBeforeChange();
            state.exampleRow = checked;
            el.toggleExample.checked = checked;
            el.quickToggleExample.checked = checked;
            renderTable();
            persistState(true);
            showToast(checked ? 'Row 1 is now the example row' : 'Example row turned off', 'info');
        };
        el.toggleExample.addEventListener('change', () => setExampleRow(el.toggleExample.checked));
        el.quickToggleExample.addEventListener('change', () => setExampleRow(el.quickToggleExample.checked));

        const setAutoNumber = (checked) => {
            recordBeforeChange();
            state.autoNumber = checked;
            el.toggleNumber.checked = checked;
            el.quickToggleNumber.checked = checked;
            renderTable();
            persistState(true);
            showToast(checked ? 'Row numbers on' : 'Row numbers off', 'info');
        };
        el.toggleNumber.addEventListener('change', () => setAutoNumber(el.toggleNumber.checked));
        el.quickToggleNumber.addEventListener('change', () => setAutoNumber(el.quickToggleNumber.checked));

        el.togglePrompts.addEventListener('change', () => {
            recordBeforeChange();
            state.showPrompts = el.togglePrompts.checked;
            renderSections();
            persistState(true);
            showToast(state.showPrompts ? 'Target Language box added — click to edit' : 'Target Language box hidden', 'info');
        });

        el.toggleReport.addEventListener('change', () => {
            recordBeforeChange();
            state.showReport = el.toggleReport.checked;
            renderSections();
            persistState(true);
            showToast(state.showReport ? 'Report-Back writing added' : 'Report-Back writing hidden', 'info');
        });

        el.reportLinesSlider.addEventListener('input', () => {
            state.reportLines = clamp(parseInt(el.reportLinesSlider.value, 10) || 4, 2, 8);
            renderSections();
            persistState();
        });

        // Font size & Handwriting space (synced between Quick & Custom)
        el.fontSlider.addEventListener('input', () => applyFontSize(Number(el.fontSlider.value)));
        el.quickFontDown.addEventListener('click', () => applyFontSize(state.fontSize - 1));
        el.quickFontUp.addEventListener('click', () => applyFontSize(state.fontSize + 1));

        el.spaceSlider.addEventListener('input', () => applyRowHeight(Number(el.spaceSlider.value)));
        el.quickSpaceDown.addEventListener('click', () => applyRowHeight(state.rowHeight - 10));
        el.quickSpaceUp.addEventListener('click', () => applyRowHeight(state.rowHeight + 10));

        // Orientation (synced between Quick & Custom)
        const changeOrient = (orient) => {
            const next = orient === 'landscape' ? 'landscape' : 'portrait';
            if (state.orient === next) return;
            recordBeforeChange();
            state.orient = next;
            applyOrientation(false);
            showToast(`${next === 'landscape' ? 'Landscape' : 'Portrait'} A4`, 'info');
        };
        for (let i = 0; i < customOrientRadios.length; i++) {
            customOrientRadios[i].addEventListener('change', (e) => changeOrient(e.target.value));
        }
        for (let i = 0; i < quickOrientBtns.length; i++) {
            quickOrientBtns[i].addEventListener('click', (e) => changeOrient(e.currentTarget.dataset.qOrient));
        }

        // Header color accent
        for (let i = 0; i < accentBtns.length; i++) {
            accentBtns[i].addEventListener('click', (e) => {
                applyAccent(e.currentTarget.dataset.accent, false);
            });
        }

        // Ready-to-Use Templates (delegated)
        document.querySelectorAll('[data-template]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const tpl = TEMPLATES[btn.dataset.template];
                if (!tpl) return;
                const ok = await showConfirm('Load Ready-to-Use Survey?', `Replace the current sheet with "${tpl.title}"? Save your current survey first if you need it.`, 'Load Survey');
                if (!ok) return;
                if (setsLib) setsLib.detachActiveSet();
                loadHandout({ ...tpl, date: todayString() });
                showToast(`Loaded "${tpl.title}"`, 'success');
            });
        });

        el.newBlank.addEventListener('click', startNewSet);

        el.resetBtn.addEventListener('click', async () => {
            const ok = await showConfirm('Reset to Example?', 'Replace the current sheet with the "Find Someone Who" example?', 'Reset');
            if (!ok) return;
            loadExampleSurvey();
        });

        // Zoom controls (delegated)
        el.zoomBar.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-zoom]');
            if (!btn) return;
            currentZoomMode = btn.dataset.zoom;
            writeStorage(ZOOM_KEY, currentZoomMode);
            applyPreviewZoom();
        });

        window.addEventListener('resize', () => {
            if (currentZoomMode !== 'fit' || resizeRaf) return;
            resizeRaf = requestAnimationFrame(() => {
                resizeRaf = 0;
                applyPreviewZoom();
            });
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (document.querySelector('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open')) return;
                if (!el.helpModal.classList.contains('hidden')) closeHelpModal();
                return;
            }
            const mod = e.ctrlKey || e.metaKey;
            if (!mod) return;
            const inEditable = e.target.closest('input, textarea, [contenteditable]');
            if (!inEditable && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                if (e.shiftKey) applyRedo();
                else applyUndo();
            } else if (!inEditable && e.key.toLowerCase() === 'y') {
                e.preventDefault();
                applyRedo();
            }
        });
    }

    // ===== BOOTSTRAP ========================================================

    function init() {
        // Non-blocking auth guard per KlassKit printable standard
        if (typeof window.requireAuth === 'function') {
            Promise.resolve(window.requireAuth()).catch(() => {});
        }

        setsLib = initSetsLibrary();
        const bulkModal = initBulkImport();

        const boot = setsLib ? setsLib.initLocal() : null;
        if (boot && boot.workspace && Array.isArray(boot.workspace.headers) && boot.workspace.headers.length) {
            loadHandout(boot.workspace, { skipSave: true, skipHistory: true });
        } else {
            // Default to clean empty title/instruction placeholders on first load
            loadHandout({ ...BLANK, date: todayString() }, { skipSave: true, skipHistory: true });
        }

        const isDark = document.documentElement.classList.contains('dark');
        el.quickTheme.setAttribute('aria-pressed', String(isDark));
        el.customTheme.setAttribute('aria-pressed', String(isDark));

        const savedMode = readStorage(MODE_KEY, 'quick');
        setMode(savedMode === 'custom' ? 'custom' : 'quick');

        bindEvents(bulkModal);
        syncHistoryButtons();
        applyPreviewZoom();
        refreshIcons();
        setsLib?.renderBar();

        if (setsLib) {
            setsLib.syncFromCloud().catch(() => {});
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
