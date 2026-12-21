/* ==========================================================================
   Bingo Maker — Application Script
   Refactored for speed, clean modular helpers, dual-mode Quick/Custom UX,
   printable orientation/layout fidelity, and projector-ready Caller Mode.
   ========================================================================== */

(() => {
    'use strict';

    // --- CONSTANTS & STORAGE KEYS (backward compatible) ---
    const BINGO_WS_KEY = 'klasskit_bingo_workspace_v1';
    const BINGO_SETS_KEY = 'klasskit_bingo_sets_v1';
    const BINGO_CLOUD_KEY = 'bingo_presets_data';
    const UI_MODE_KEY = 'kk_qc_mode_bingo';
    const DB_NAME = 'KlassKitBingoDB';
    const DB_VERSION = 1;
    const STORE_NAME = 'presets';

    const DEFAULT_WORDS = 'Apple, Banana, Cherry, Date, Elderberry, Fig, Grape, Honeydew, Kiwi, Lemon, Mango, Nectarine, Orange, Papaya, Quince, Raspberry, Strawberry, Tangerine, Ugli Fruit, Vanilla, Watermelon, Xigua, Yam, Zucchini';

    const PAPER_DIMS = {
        'A4 portrait': { w: '210mm', h: '297mm', pxW: 794, pxH: 1123 },
        'A4 landscape': { w: '297mm', h: '210mm', pxW: 1123, pxH: 794 },
        'Letter portrait': { w: '8.5in', h: '11in', pxW: 816, pxH: 1056 },
        'Letter landscape': { w: '11in', h: '8.5in', pxW: 1056, pxH: 816 }
    };

    const CARD_COLOR_CLASSES = {
        pink: { tab: 'bg-pink', tabOn: 'text-on-pink', accent: 'bingo-accent-pink', free: 'bingo-free-pink' },
        orange: { tab: 'bg-orange', tabOn: 'text-on-orange', accent: 'bingo-accent-orange', free: 'bingo-free-orange' },
        green: { tab: 'bg-green', tabOn: 'text-on-green', accent: 'bingo-accent-green', free: 'bingo-free-green' },
        blue: { tab: 'bg-blue', tabOn: 'text-on-blue', accent: 'bingo-accent-blue', free: 'bingo-free-blue' }
    };

    const PRINT_DEFAULTS = {
        paperBase: 'A4',
        orientation: 'portrait',
        cardsPerPage: 4,
        count: 20
    };

    const OPTION_DEFAULTS = {
        gridSize: 5,
        freeSpace: 'center',
        freeSpaceLabel: '',
        cardHeading: '',
        theme: 'pink',
        fontSize: 100,
        fontAutoFit: true,
        orientation: 'portrait',
        paperBase: 'A4',
        cardsPerPage: 4,
        printCount: 20,
        cutLines: true,
        cardNumbers: true,
        callerSheet: false,
        showBrand: true
    };

    // --- STATE ---
    const state = {
        words: [],
        wordClues: new Map(),
        title: '',
        subtitle: '',
        gridSize: OPTION_DEFAULTS.gridSize,
        freeSpace: OPTION_DEFAULTS.freeSpace,
        freeSpaceLabel: OPTION_DEFAULTS.freeSpaceLabel,
        cardHeading: OPTION_DEFAULTS.cardHeading,
        theme: OPTION_DEFAULTS.theme,
        fontSize: OPTION_DEFAULTS.fontSize,
        fontAutoFit: OPTION_DEFAULTS.fontAutoFit,
        orientation: OPTION_DEFAULTS.orientation,
        paperBase: OPTION_DEFAULTS.paperBase,
        cardsPerPage: OPTION_DEFAULTS.cardsPerPage,
        printCount: OPTION_DEFAULTS.printCount,
        cutLines: OPTION_DEFAULTS.cutLines,
        cardNumbers: OPTION_DEFAULTS.cardNumbers,
        callerSheet: OPTION_DEFAULTS.callerSheet,
        showBrand: OPTION_DEFAULTS.showBrand,
        // Caller runtime state
        callerQueue: [],
        calledHistory: [],
        calledSet: new Set(),
        callerWordsSig: '',
        callerPanel: 'history',
        callerFilter: '',
        speechEnabled: false,
        sfxEnabled: true,
        autoCallTimer: null,
        // UI state
        activeTab: 'setup',
        uiMode: 'quick',
        printDirty: true
    };

    let bingoSetsLib = null;
    let quickPresetsCache = null;
    let quickExampleIdx = 0;
    let toastTimer = null;
    let saveTimer = null;
    let printScaleObserver = null;
    let audioCtx = null;

    // --- CACHED DOM REFS ---
    const dom = {};
    function cacheDom() {
        const ids = [
            'bingoTitle', 'bingoSubtitle', 'wordInput', 'wordCount',
            'quickWordInput', 'quickWordCount', 'quickGridSize',
            'quickPreviewCard', 'quickPreviewFrame', 'quickOrientationBadge',
            'customOrientationBadge', 'previewCard',
            'gridSize', 'freeSpace', 'freeSpaceLabel', 'cardHeading',
            'fontSizeSlider', 'fontSizeValue', 'fontAutoFit',
            'printFontSizeSlider', 'printFontSizeValue', 'printQuickFontValue',
            'optCutLines', 'optCardNumbers', 'optCallerSheet', 'optShowBrand',
            'btn-qc-quick', 'btn-qc-custom', 'bingo-quick-panel', 'bingo-custom-grid',
            'printAdvancedOptions', 'printQuickFontRow', 'btnResetPrint',
            'printPaperSize', 'printCardsPerPage', 'printCount', 'printGrid', 'printSummaryText',
            'view-setup', 'view-print', 'view-caller',
            'tab-setup', 'tab-print', 'tab-caller',
            'currentCall', 'currentClue', 'itemsRemaining', 'callerProgressBar',
            'btnCallNext', 'btnUndoCall', 'btnAutoCall', 'autoCallIcon',
            'btnSfxToggle', 'sfxIcon', 'btnSpeakToggle', 'speakIcon',
            'btnCallerFullscreen', 'fullscreenIcon',
            'callerTabHistory', 'callerTabBoard', 'callerSearchInput',
            'callHistory', 'callBoard', 'callBoardGrid',
            'modal', 'modalContent', 'modalIcon', 'modalTitle', 'modalMsg',
            'toast', 'toastIcon', 'toastMsg'
        ];
        for (const id of ids) dom[id] = document.getElementById(id);
    }

    // --- HELPERS ---
    function refreshIcons(root) {
        if (!window.lucide || typeof window.lucide.createIcons !== 'function') return;
        try {
            if (root && root !== document) {
                window.lucide.createIcons({ root });
            } else {
                window.lucide.createIcons();
            }
        } catch {
            window.lucide.createIcons();
        }
    }

    function escapeHTML(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function shuffleArray(arr) {
        const copy = arr.slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = copy[i];
            copy[i] = copy[j];
            copy[j] = tmp;
        }
        return copy;
    }

    function clampFontSize(val) {
        const n = parseInt(val, 10);
        if (Number.isNaN(n)) return 100;
        return Math.min(160, Math.max(60, n));
    }

    function clampCount(val) {
        const n = parseInt(val, 10);
        if (Number.isNaN(n) || n < 1) return 1;
        return Math.min(100, n);
    }

    function getPaperKey() {
        const base = state.paperBase === 'Letter' ? 'Letter' : 'A4';
        const orient = state.orientation === 'landscape' ? 'landscape' : 'portrait';
        return `${base} ${orient}`;
    }

    function parseWordList(rawText) {
        const words = [];
        const clues = new Map();
        const raw = String(rawText || '');
        if (!raw.trim()) return { words, clues };

        // Support lines with optional "Word : Clue" or "Word | Clue", or comma-separated lists
        const lines = raw.replace(/\r\n?/g, '\n').split('\n');
        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;

            // Treat line as a single Term/Clue pair if it contains "|" or " : "
            if (trimmed.includes('|') || /\s:\s/.test(trimmed)) {
                const sepIdx = trimmed.includes('|') ? trimmed.indexOf('|') : trimmed.search(/\s:\s/);
                const sepLen = trimmed.includes('|') ? 1 : 3;
                const term = trimmed.slice(0, sepIdx).trim();
                const clue = trimmed.slice(sepIdx + sepLen).trim();
                if (term) {
                    words.push(term);
                    if (clue) clues.set(term.toLowerCase(), clue);
                }
                continue;
            }

            // Otherwise split on commas
            const parts = trimmed.split(',');
            for (let i = 0; i < parts.length; i++) {
                const w = parts[i].trim();
                if (w) words.push(w);
            }
        }
        return { words, clues };
    }

    function countWordsFromValue(val) {
        if (Array.isArray(val)) return val.length;
        return parseWordList(val).words.length;
    }

    function minWordsForGrid(gridSize, freeSpace) {
        return gridSize * gridSize - (freeSpace === 'center' && gridSize % 2 !== 0 ? 1 : 0);
    }

    function scheduleSave(immediate = false) {
        clearTimeout(saveTimer);
        if (immediate) {
            bingoSetsLib?.markDirty();
            bingoSetsLib?.flush?.();
            return;
        }
        saveTimer = setTimeout(() => {
            bingoSetsLib?.markDirty();
        }, 120);
    }

    // --- LAZY WEB AUDIO SFX ---
    function playDing(kind = 'call') {
        if (!state.sfxEnabled) return;
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) return;
        try {
            if (!audioCtx) audioCtx = new AudioCtor();
            if (audioCtx.state === 'suspended') audioCtx.resume();
            const now = audioCtx.currentTime;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = kind === 'done' ? 'triangle' : 'sine';
            if (kind === 'done') {
                osc.frequency.setValueAtTime(523.25, now);
                osc.frequency.setValueAtTime(659.25, now + 0.11);
                osc.frequency.setValueAtTime(783.99, now + 0.22);
                gain.gain.setValueAtTime(0.001, now);
                gain.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.start(now);
                osc.stop(now + 0.54);
            } else {
                osc.frequency.setValueAtTime(660, now);
                osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
                gain.gain.setValueAtTime(0.001, now);
                gain.gain.exponentialRampToValueAtTime(0.12, now + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.start(now);
                osc.stop(now + 0.24);
            }
        } catch {
            // Silently skip audio errors on restricted devices
        }
    }

    // --- INDEXEDDB LEGACY MIGRATION ---
    function openDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);
            request.onerror = (event) => reject(event.target.error);
            request.onsuccess = (event) => resolve(event.target.result);
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME, { keyPath: 'id' });
                }
            };
        });
    }

    async function getAllLegacyPresets() {
        try {
            const db = await openDB();
            return await new Promise((resolve, reject) => {
                const tx = db.transaction([STORE_NAME], 'readonly');
                const req = tx.objectStore(STORE_NAME).getAll();
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error);
            });
        } catch (err) {
            console.error('Failed to read legacy presets', err);
            return [];
        }
    }

    // --- WORKSPACE SERIALIZATION ---
    function getBingoWorkspaceData() {
        return {
            title: dom.bingoTitle?.value ?? '',
            subtitle: dom.bingoSubtitle?.value ?? '',
            words: dom.wordInput?.value ?? '',
            gridSize: parseInt(dom.gridSize?.value || '5', 10) || 5,
            freeSpace: dom.freeSpace?.value || 'center',
            freeSpaceLabel: dom.freeSpaceLabel?.value ?? '',
            cardHeading: dom.cardHeading?.value ?? '',
            theme: state.theme || 'pink',
            fontSize: clampFontSize(state.fontSize),
            fontAutoFit: state.fontAutoFit !== false,
            orientation: state.orientation === 'landscape' ? 'landscape' : 'portrait',
            paperBase: state.paperBase === 'Letter' ? 'Letter' : 'A4',
            cardsPerPage: parseInt(dom.printCardsPerPage?.value || state.cardsPerPage, 10) || 4,
            printCount: clampCount(dom.printCount?.value || state.printCount),
            cutLines: dom.optCutLines ? dom.optCutLines.checked : state.cutLines,
            cardNumbers: dom.optCardNumbers ? dom.optCardNumbers.checked : state.cardNumbers,
            callerSheet: dom.optCallerSheet ? dom.optCallerSheet.checked : state.callerSheet,
            showBrand: dom.optShowBrand ? dom.optShowBrand.checked : state.showBrand,
            activeSetId: bingoSetsLib ? bingoSetsLib.getActiveId() : null
        };
    }

    function applyBingoWorkspaceData(data, { fromBlank = false } = {}) {
        if (!data || typeof data !== 'object') return;
        if (dom.bingoTitle) dom.bingoTitle.value = typeof data.title === 'string' ? data.title : '';
        if (dom.bingoSubtitle) dom.bingoSubtitle.value = typeof data.subtitle === 'string' ? data.subtitle : '';
        if (dom.wordInput) {
            if (typeof data.words === 'string') dom.wordInput.value = data.words;
            else if (Array.isArray(data.words)) dom.wordInput.value = data.words.join(', ');
            else if (fromBlank) dom.wordInput.value = '';
        }
        if (dom.gridSize && data.gridSize !== undefined) dom.gridSize.value = String(data.gridSize);
        if (dom.freeSpace && data.freeSpace !== undefined) dom.freeSpace.value = String(data.freeSpace);
        if (dom.freeSpaceLabel) dom.freeSpaceLabel.value = typeof data.freeSpaceLabel === 'string' ? data.freeSpaceLabel : '';
        if (dom.cardHeading) dom.cardHeading.value = typeof data.cardHeading === 'string' ? data.cardHeading : '';

        state.theme = CARD_COLOR_CLASSES[data.theme] ? data.theme : 'pink';
        state.fontSize = clampFontSize(data.fontSize);
        state.fontAutoFit = data.fontAutoFit !== false;
        state.orientation = data.orientation === 'landscape' ? 'landscape' : 'portrait';
        state.paperBase = data.paperBase === 'Letter' ? 'Letter' : 'A4';
        state.cardsPerPage = [1, 2, 4, 6].includes(parseInt(data.cardsPerPage, 10)) ? parseInt(data.cardsPerPage, 10) : 4;
        state.printCount = clampCount(data.printCount ?? 20);
        state.cutLines = data.cutLines !== false;
        state.cardNumbers = data.cardNumbers !== false;
        state.callerSheet = Boolean(data.callerSheet);
        state.showBrand = data.showBrand !== false;

        if (dom.optCutLines) dom.optCutLines.checked = state.cutLines;
        if (dom.optCardNumbers) dom.optCardNumbers.checked = state.cardNumbers;
        if (dom.optCallerSheet) dom.optCallerSheet.checked = state.callerSheet;
        if (dom.optShowBrand) dom.optShowBrand.checked = state.showBrand;
        if (dom.printPaperSize) dom.printPaperSize.value = getPaperKey();
        if (dom.printCardsPerPage) dom.printCardsPerPage.value = String(state.cardsPerPage);
        if (dom.printCount) dom.printCount.value = String(state.printCount);

        syncOrientationUI();
        syncFontSizeUI();
        updateStateFromInputs(false);
        state.printDirty = true;
    }

    function getBingoSeedSets() {
        return [{
            id: 'seed_bingo_default',
            isSeed: true,
            title: 'Fruit Vocabulary',
            name: 'Fruit Vocabulary',
            subtitle: '',
            words: DEFAULT_WORDS,
            gridSize: 5,
            freeSpace: 'center',
            freeSpaceLabel: '',
            cardHeading: '',
            theme: 'pink',
            fontSize: 100,
            fontAutoFit: true,
            orientation: 'portrait',
            paperBase: 'A4',
            cardsPerPage: 4,
            printCount: 20,
            cutLines: true,
            cardNumbers: true,
            callerSheet: false,
            showBrand: true,
            updatedAt: Date.now() - 86400000
        }];
    }

    function initBingoSetsLibrary() {
        if (!window.KlassKitSets) return null;
        return window.KlassKitSets.create({
            id: 'bingo-sets-library',
            appId: 'bingo',
            title: 'My Library',
            accentColor: 'blue',
            unitLabel: 'set',
            unitLabelPlural: 'sets',
            untitledLabel: 'Untitled Bingo',
            mountBar: '#sets-library-slot',
            storageKey: BINGO_WS_KEY,
            libraryKey: BINGO_SETS_KEY,
            cloudToolKey: BINGO_CLOUD_KEY,
            useToolSetsTable: true,
            getWorkspace: () => getBingoWorkspaceData(),
            deserializeSet: (rec) => ({
                ...rec,
                title: rec.sheetTitle ?? rec.title ?? rec.name ?? ''
            }),
            getSetMeta: (s) => {
                const count = countWordsFromValue(s.words);
                const orient = s.orientation === 'landscape' ? 'L' : 'P';
                return `${s.gridSize || 5}×${s.gridSize || 5} · ${count} words · ${orient}`;
            },
            seedSets: getBingoSeedSets,
            applyWorkspace(data) {
                applyBingoWorkspaceData(data);
            },
            createBlankWorkspace() {
                applyBingoWorkspaceData({
                    title: '',
                    subtitle: '',
                    words: '',
                    gridSize: OPTION_DEFAULTS.gridSize,
                    freeSpace: OPTION_DEFAULTS.freeSpace,
                    freeSpaceLabel: '',
                    cardHeading: '',
                    theme: OPTION_DEFAULTS.theme,
                    fontSize: OPTION_DEFAULTS.fontSize,
                    fontAutoFit: true,
                    orientation: state.orientation,
                    paperBase: state.paperBase,
                    cardsPerPage: state.cardsPerPage,
                    printCount: state.printCount,
                    cutLines: state.cutLines,
                    cardNumbers: state.cardNumbers,
                    callerSheet: state.callerSheet,
                    showBrand: state.showBrand
                }, { fromBlank: true });
                dom.bingoTitle?.focus();
            },
            async legacyImport({ deletedIds }) {
                const legacyList = await getAllLegacyPresets();
                const imported = [];
                if (Array.isArray(legacyList)) {
                    for (const p of legacyList) {
                        if (!p || !p.id || (deletedIds && deletedIds[String(p.id)])) continue;
                        imported.push({
                            ...p,
                            name: p.title || p.name || 'Untitled Bingo',
                            title: p.title || p.name || '',
                            subtitle: p.subtitle || '',
                            updated: p.lastAccessed || p.updatedAt || Date.now()
                        });
                    }
                }
                if (!imported.length) {
                    const oldTitle = localStorage.getItem('kk_legacy_bingo_title');
                    const oldWords = localStorage.getItem('kk_legacy_bingo_words');
                    if (oldTitle || oldWords) {
                        imported.push({
                            id: 'preset_default',
                            title: oldTitle || '',
                            name: oldTitle || 'English Vocab Bingo',
                            subtitle: '',
                            words: oldWords || DEFAULT_WORDS,
                            gridSize: 5,
                            freeSpace: 'center',
                            theme: 'pink',
                            fontSize: 100,
                            fontAutoFit: true,
                            updated: Date.now()
                        });
                    }
                }
                if (!imported.length) return null;
                const mostRecent = imported.slice().sort((a, b) => (b.lastAccessed || b.updated || 0) - (a.lastAccessed || a.updated || 0))[0];
                return {
                    sets: imported,
                    workspace: mostRecent || null,
                    activeId: mostRecent ? mostRecent.id : null
                };
            },
            buildCloudPayload({ workspace, sets, meta, deletedIds, useToolSetsTable }) {
                if (useToolSetsTable) {
                    return { workspace, meta, deletedIds, updatedAt: Date.now() };
                }
                return { presets: sets, sets, workspace, meta, deletedIds, updatedAt: Date.now() };
            },
            parseCloudPayload(cloudRaw) {
                if (!cloudRaw) return null;
                if (Array.isArray(cloudRaw)) return { sets: cloudRaw };
                return {
                    sets: Array.isArray(cloudRaw.sets)
                        ? cloudRaw.sets
                        : (Array.isArray(cloudRaw.presets) ? cloudRaw.presets : undefined),
                    workspace: cloudRaw.workspace,
                    meta: cloudRaw.meta,
                    deletedIds: cloudRaw.deletedIds
                };
            },
            onToast: (msg, type) => showToast(msg, type === 'warning' ? 'error' : (type || 'info'))
        });
    }

    // --- BULK IMPORT & READY-TO-USE PACKS ---
    function initBulkImportAndPacks() {
        if (!window.KlassKitBulkImport) return;
        const bulkModal = window.KlassKitBulkImport.create({
            id: 'bingo-bulk-import-overlay',
            title: 'Paste Bingo Words',
            subtitle: 'Add words one per line, comma-separated, or with optional clues (Word : Clue)',
            accentColor: 'pink',
            unitLabel: 'word',
            unitLabelPlural: 'words',
            confirmText: 'Add Words',
            guideItems: [
                { label: 'Title (Optional)', syntax: '## Unit 2 Food Bingo', color: 'pink', desc: 'Sets the card title.' },
                { label: 'Subtitle (Optional)', syntax: '### Listen and cross out', color: 'blue', desc: 'Sets the subtitle / instructions.' },
                { label: 'Words or Clues', syntax: 'Apple : A red fruit\nBanana, Cherry', color: 'green', desc: 'Separate with commas, lines, or Word : Clue.' },
                { label: 'Comments', syntax: '// or # note', color: 'orange', desc: 'Lines starting with // or single # are ignored.' }
            ],
            tips: [
                '<strong>Recommended Count:</strong> <b>3×3</b> needs 8–9 words, <b>4×4</b> needs 16 words, and <b>5×5</b> needs 24–25 words.',
                '<strong>Caller Clues:</strong> Add <code>Word : Clue</code> on any line to show hints in Caller Mode while cards display only the word.'
            ],
            placeholder: '## Food & Drinks Bingo\n### Listen and mark each word\nApple, Banana, Bread, Cheese\n1. Coffee : A hot morning drink\n2. Orange Juice\n3. Pasta',
            template: `// ============================================================
//  KLASSKIT BINGO MAKER TEMPLATE
//  Lines starting with // or single # are ignored comments.
// ============================================================
//
// ## Bingo Title          (optional)
// ### Subtitle            (optional)
// One word/phrase per line, comma-separated, or "Word : Clue".
// Recommended: 8–9 (3×3), 16 (4×4), or 24–25 (5×5).

## Food & Drinks Bingo
### Listen carefully and cross out each word you hear
Apple : A crisp red or green fruit
Banana : A long yellow fruit
Bread
Butter
Cheese
Chicken
Coffee
Cookie
Egg
Fish
Grape
Honey
Ice Cream
Juice
Lemon
Milk
Noodles
Orange
Pasta
Pizza
Rice
Salad
Soup
Tea
Tomato`,
            sample: 'Apple, Banana, Bread, Butter, Cheese, Chicken, Coffee, Cookie, Egg, Fish, Grape, Honey, Ice Cream, Juice, Lemon, Milk, Noodles, Orange, Pasta, Pizza, Rice, Salad, Soup, Tea, Tomato, Water',
            options: [
                { id: 'append', label: 'Add to existing word list', defaultChecked: false },
                { id: 'dedupe', label: 'Remove duplicates automatically', defaultChecked: true }
            ],
            onCopyTemplate: () => showToast('Template copied — paste into any AI or editor!', 'success'),
            parse(rawText, optionValues) {
                const lines = String(rawText || '').replace(/\r\n?/g, '\n').split('\n');
                const items = [];
                const displayItems = [];
                const seen = new Set();
                const warnings = [];
                let title = '';
                let subtitle = '';
                const dedupe = optionValues ? optionValues.dedupe !== false : true;

                for (const line of lines) {
                    const trimmed = line.trim();
                    if (!trimmed || trimmed.startsWith('//')) continue;
                    if (trimmed.startsWith('###')) {
                        subtitle = trimmed.slice(3).trim();
                        continue;
                    }
                    if (trimmed.startsWith('##')) {
                        title = trimmed.slice(2).trim();
                        continue;
                    }
                    if (/^title\s*:/i.test(trimmed)) {
                        title = trimmed.replace(/^title\s*:\s*/i, '').trim();
                        continue;
                    }
                    if (/^subtitle\s*:/i.test(trimmed)) {
                        subtitle = trimmed.replace(/^subtitle\s*:\s*/i, '').trim();
                        continue;
                    }
                    if (trimmed.startsWith('#')) continue;

                    const cleanedLine = trimmed
                        .replace(/^[-*•]\s+/, '')
                        .replace(/^\d+[\).\]]\s+/, '');

                    if (cleanedLine.includes('|') || /\s:\s/.test(cleanedLine)) {
                        const parsed = parseWordList(cleanedLine);
                        for (const w of parsed.words) {
                            const key = w.toLowerCase();
                            if (dedupe && seen.has(key)) continue;
                            seen.add(key);
                            items.push(cleanedLine);
                            displayItems.push(w);
                        }
                        continue;
                    }

                    const parts = cleanedLine.split(',');
                    for (let part of parts) {
                        part = part.trim()
                            .replace(/^[-*•]\s+/, '')
                            .replace(/^\d+[\).\]]\s+/, '');
                        if (!part) continue;
                        const key = part.toLowerCase();
                        if (dedupe && seen.has(key)) continue;
                        seen.add(key);
                        items.push(part);
                        displayItems.push(part);
                    }
                }

                const needed = minWordsForGrid(state.gridSize, state.freeSpace);
                if (displayItems.length > 0 && displayItems.length < needed) {
                    warnings.push(`Add ${needed - displayItems.length} more word${needed - displayItems.length > 1 ? 's' : ''} for a ${state.gridSize}×${state.gridSize} card.`);
                }

                return {
                    items,
                    title,
                    subtitle,
                    warnings,
                    badges: displayItems.map((w) => ({ label: w, tone: 'pink' }))
                };
            },
            onImport(result, optionValues) {
                const imported = result.items || [];
                if (!imported.length) return false;

                const isAppend = Boolean(optionValues && optionValues.append && dom.wordInput.value.trim());

                // Sync title & subtitle on replace (clear stale values when absent from import)
                if (isAppend) {
                    if (result.title) dom.bingoTitle.value = result.title;
                    if (result.subtitle) dom.bingoSubtitle.value = result.subtitle;
                } else {
                    dom.bingoTitle.value = result.title || '';
                    dom.bingoSubtitle.value = result.subtitle || '';
                }

                const hasClues = imported.some((item) => item.includes('|') || /\s:\s/.test(item));
                let finalList = imported;

                if (isAppend) {
                    const existing = dom.wordInput.value
                        .split(hasClues ? /\n+/ : /[\n,]+/)
                        .map((w) => w.trim())
                        .filter(Boolean);
                    finalList = [...existing, ...imported];
                    if (optionValues.dedupe !== false) {
                        const seen = new Set();
                        finalList = finalList.filter((entry) => {
                            const word = parseWordList(entry).words[0] || entry;
                            const k = word.toLowerCase();
                            if (seen.has(k)) return false;
                            seen.add(k);
                            return true;
                        });
                    }
                }

                dom.wordInput.value = finalList.join(hasClues ? '\n' : ', ');
                updateStateFromInputs(true);
                showToast(`Added ${finalList.length} word${finalList.length > 1 ? 's' : ''}!`, 'success');
                return true;
            }
        });

        document.getElementById('btnBulkImport')?.addEventListener('click', () => bulkModal.open());

        window.KlassKitBulkImport.mountPresets({
            container: '#cefrPresetsSlot',
            url: 'presets.json',
            title: 'Ready-to-Use Packs',
            collapsible: true,
            getMeta: (p) => ({ icon: 'grid-3x3', label: `${(p.words || []).length} words` }),
            onSelect: (pack) => {
                bingoSetsLib?.detachActiveSet();
                dom.bingoTitle.value = pack.title || '';
                dom.bingoSubtitle.value = pack.subtitle || '';
                dom.wordInput.value = (pack.words || []).join(', ');
                updateStateFromInputs(true);
                showToast(`Loaded "${pack.title}"${pack.level ? ` (${pack.level})` : ''}`, 'success');
            }
        });
    }

    // --- FONT SIZE & ORIENTATION SYNC ---
    function computeCellFontSizeStyle(content, isFree) {
        const scale = clampFontSize(state.fontSize) / 100;
        let baseFactor = 16;
        if (isFree) {
            baseFactor = 18;
        } else if (state.fontAutoFit) {
            const len = String(content || '').length;
            baseFactor = len > 20 ? 11.5 : (len > 12 ? 14.5 : 18);
        }
        const cqw = +(baseFactor * scale).toFixed(2);
        const minRem = +(0.48 * Math.max(0.75, scale)).toFixed(2);
        const maxRem = +(2.2 * scale).toFixed(2);
        return `font-size: clamp(${minRem}rem, ${cqw}cqw, ${maxRem}rem);`;
    }

    function syncFontSizeUI() {
        const size = clampFontSize(state.fontSize);
        state.fontSize = size;
        if (dom.fontSizeSlider) dom.fontSizeSlider.value = String(size);
        if (dom.fontSizeValue) dom.fontSizeValue.textContent = `${size}%`;
        if (dom.printFontSizeSlider) dom.printFontSizeSlider.value = String(size);
        if (dom.printFontSizeValue) dom.printFontSizeValue.textContent = `${size}%`;
        if (dom.printQuickFontValue) dom.printQuickFontValue.textContent = `${size}%`;
        if (dom.fontAutoFit) dom.fontAutoFit.checked = Boolean(state.fontAutoFit);

        document.querySelectorAll('.font-preset-btn').forEach((btn) => {
            const active = parseInt(btn.dataset.fontPreset, 10) === size;
            btn.classList.toggle('bg-blue', active);
            btn.classList.toggle('text-on-blue', active);
            btn.classList.toggle('bg-surface-muted', !active);
            btn.classList.toggle('text-ink', !active);
        });
    }

    function applyFontSizeToExistingCards() {
        document.querySelectorAll('#previewCard .bingo-cell-text, #quickPreviewCard .bingo-cell-text, #printGrid .bingo-cell-text').forEach((el) => {
            const isFree = el.dataset.isFree === '1';
            el.setAttribute('style', computeCellFontSizeStyle(el.textContent || '', isFree));
        });
    }

    function syncOrientationUI() {
        const isLandscape = state.orientation === 'landscape';
        const label = isLandscape ? 'Landscape' : 'Portrait';

        document.querySelectorAll('[data-orientation]').forEach((btn) => {
            const active = btn.getAttribute('data-orientation') === state.orientation;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        if (dom.quickOrientationBadge) dom.quickOrientationBadge.textContent = label;
        if (dom.customOrientationBadge) dom.customOrientationBadge.textContent = label;
        if (dom.printPaperSize) {
            const nextKey = getPaperKey();
            if (dom.printPaperSize.value !== nextKey) dom.printPaperSize.value = nextKey;
        }
        updateDynamicPrintPageRule();
    }

    function setOrientation(nextOrientation, shouldPersist = true) {
        state.orientation = nextOrientation === 'landscape' ? 'landscape' : 'portrait';
        syncOrientationUI();
        updatePreview();
        state.printDirty = true;
        if (dom['view-print'] && !dom['view-print'].classList.contains('hidden')) {
            generatePrintCards({ silent: true });
        }
        if (shouldPersist) scheduleSave();
    }

    function setFontSizePreset(val) {
        state.fontSize = clampFontSize(val);
        syncFontSizeUI();
        applyFontSizeToExistingCards();
        scheduleSave();
    }

    function adjustFontSize(delta) {
        setFontSizePreset(clampFontSize((state.fontSize || 100) + delta));
    }

    // --- THEME / CARD COLOR ---
    function updateThemeSwatchUI() {
        document.querySelectorAll('.theme-swatch').forEach((btn) => {
            const active = btn.dataset.themeBtn === state.theme;
            btn.classList.toggle('ring-4', active);
            btn.classList.toggle('ring-blue', active);
            btn.classList.toggle('ring-offset-2', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
    }

    function updateActiveTabStyle() {
        const colors = CARD_COLOR_CLASSES[state.theme] || CARD_COLOR_CLASSES.pink;
        document.querySelectorAll('.tab-btn').forEach((btn) => {
            btn.classList.remove(
                'bg-pink', 'bg-orange', 'bg-green', 'bg-blue',
                'text-on-pink', 'text-on-orange', 'text-on-green', 'text-on-blue',
                'border-ink', 'shadow-neo'
            );
            btn.classList.add('border-transparent');
        });

        const activeBtn = dom[`tab-${state.activeTab}`];
        if (activeBtn) {
            activeBtn.classList.remove('border-transparent');
            activeBtn.classList.add(colors.tab, colors.tabOn, 'border-ink', 'shadow-neo');
        }
    }

    function setCardColor(color) {
        if (!CARD_COLOR_CLASSES[color]) return;
        state.theme = color;
        updateThemeSwatchUI();
        updateActiveTabStyle();
        updatePreview();
        state.printDirty = true;
        scheduleSave();
    }

    // --- STATE SYNC ---
    function updateStateFromInputs(shouldSave = true) {
        const rawText = dom.wordInput ? dom.wordInput.value : '';
        const parsed = parseWordList(rawText);
        state.words = parsed.words;
        state.wordClues = parsed.clues;
        state.title = dom.bingoTitle ? dom.bingoTitle.value.trim() : '';
        state.subtitle = dom.bingoSubtitle ? dom.bingoSubtitle.value.trim() : '';
        state.gridSize = parseInt(dom.gridSize?.value || '5', 10) || 5;
        state.freeSpace = dom.freeSpace?.value || 'center';
        state.freeSpaceLabel = dom.freeSpaceLabel ? dom.freeSpaceLabel.value.trim() : '';
        state.cardHeading = dom.cardHeading ? dom.cardHeading.value.trim() : '';
        if (dom.fontAutoFit) state.fontAutoFit = dom.fontAutoFit.checked;
        if (dom.optCutLines) state.cutLines = dom.optCutLines.checked;
        if (dom.optCardNumbers) state.cardNumbers = dom.optCardNumbers.checked;
        if (dom.optCallerSheet) state.callerSheet = dom.optCallerSheet.checked;
        if (dom.optShowBrand) state.showBrand = dom.optShowBrand.checked;
        state.fontSize = clampFontSize(state.fontSize);

        const needed = minWordsForGrid(state.gridSize, state.freeSpace);
        const countLabel = `${state.words.length} word${state.words.length === 1 ? '' : 's'} (Need ${needed})`;
        const enough = state.words.length >= needed;

        if (dom.wordCount) {
            dom.wordCount.textContent = countLabel;
            dom.wordCount.className = enough ? 'text-green-ink font-bold whitespace-nowrap' : 'text-pink-ink font-bold whitespace-nowrap';
        }
        if (dom.quickWordInput && dom.quickWordInput.value !== rawText) dom.quickWordInput.value = rawText;
        if (dom.quickGridSize && dom.quickGridSize.value !== String(state.gridSize)) dom.quickGridSize.value = String(state.gridSize);
        if (dom.quickWordCount) {
            dom.quickWordCount.textContent = countLabel;
            dom.quickWordCount.className = enough ? 'text-xs font-bold text-green-ink' : 'text-xs font-bold text-pink-ink';
        }

        syncFontSizeUI();
        syncOrientationUI();
        updateThemeSwatchUI();
        updatePreview();
        state.printDirty = true;

        if (shouldSave) scheduleSave();
    }

    function dedupeWords() {
        const rawText = dom.wordInput.value;
        const hasClues = rawText.includes('|') || /\s:\s/.test(rawText);
        const lines = hasClues
            ? rawText.split(/\r?\n+/).map((s) => s.trim()).filter(Boolean)
            : rawText.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);

        const seen = new Set();
        const unique = [];
        for (const entry of lines) {
            const word = parseWordList(entry).words[0] || entry;
            const key = word.toLowerCase();
            if (!seen.has(key)) {
                seen.add(key);
                unique.push(entry);
            }
        }
        const removed = lines.length - unique.length;
        if (removed === 0) {
            showToast('No duplicate words found', 'info');
            return;
        }
        dom.wordInput.value = unique.join(hasClues ? '\n' : ', ');
        updateStateFromInputs(true);
        showToast(`Removed ${removed} duplicate${removed > 1 ? 's' : ''}`, 'success');
    }

    function resetSettings() {
        if (dom.gridSize) dom.gridSize.value = String(OPTION_DEFAULTS.gridSize);
        if (dom.freeSpace) dom.freeSpace.value = OPTION_DEFAULTS.freeSpace;
        if (dom.freeSpaceLabel) dom.freeSpaceLabel.value = OPTION_DEFAULTS.freeSpaceLabel;
        if (dom.cardHeading) dom.cardHeading.value = OPTION_DEFAULTS.cardHeading;
        if (dom.optCutLines) dom.optCutLines.checked = OPTION_DEFAULTS.cutLines;
        if (dom.optCardNumbers) dom.optCardNumbers.checked = OPTION_DEFAULTS.cardNumbers;
        if (dom.optCallerSheet) dom.optCallerSheet.checked = OPTION_DEFAULTS.callerSheet;
        if (dom.optShowBrand) dom.optShowBrand.checked = OPTION_DEFAULTS.showBrand;

        state.theme = OPTION_DEFAULTS.theme;
        state.fontSize = OPTION_DEFAULTS.fontSize;
        state.fontAutoFit = OPTION_DEFAULTS.fontAutoFit;
        state.orientation = OPTION_DEFAULTS.orientation;
        state.paperBase = OPTION_DEFAULTS.paperBase;

        syncFontSizeUI();
        syncOrientationUI();
        updateThemeSwatchUI();
        updateActiveTabStyle();
        updateStateFromInputs(true);
        showToast('Card options restored to defaults', 'info');
    }

    function resetPrintSettings() {
        state.paperBase = PRINT_DEFAULTS.paperBase;
        state.orientation = PRINT_DEFAULTS.orientation;
        state.cardsPerPage = PRINT_DEFAULTS.cardsPerPage;
        state.printCount = PRINT_DEFAULTS.count;
        state.fontSize = 100;

        if (dom.printPaperSize) dom.printPaperSize.value = getPaperKey();
        if (dom.printCardsPerPage) dom.printCardsPerPage.value = String(state.cardsPerPage);
        if (dom.printCount) dom.printCount.value = String(state.printCount);

        syncOrientationUI();
        syncFontSizeUI();
        generatePrintCards({ silent: true });
        scheduleSave();
        showToast('Print options restored to defaults', 'info');
    }

    // --- QUICK / CUSTOM MODE ---
    function setUiMode(mode, shouldPersist = true) {
        const nextMode = mode === 'custom' ? 'custom' : 'quick';
        const prevMode = state.uiMode;
        state.uiMode = nextMode;

        // State handoff between Quick & Custom
        if (shouldPersist && prevMode === 'quick' && nextMode === 'custom') {
            if (dom.quickWordInput && dom.wordInput) dom.wordInput.value = dom.quickWordInput.value;
            if (dom.quickGridSize && dom.gridSize) dom.gridSize.value = dom.quickGridSize.value;
            updateStateFromInputs(true);
        } else {
            if (dom.wordInput && dom.quickWordInput) dom.quickWordInput.value = dom.wordInput.value;
            if (dom.gridSize && dom.quickGridSize) dom.quickGridSize.value = dom.gridSize.value;
        }

        dom['btn-qc-quick']?.classList.toggle('active', nextMode === 'quick');
        dom['btn-qc-custom']?.classList.toggle('active', nextMode === 'custom');

        dom['bingo-quick-panel']?.classList.toggle('hidden', nextMode !== 'quick');
        dom['bingo-custom-grid']?.classList.toggle('hidden', nextMode !== 'custom');
        dom.printAdvancedOptions?.classList.toggle('hidden', nextMode !== 'custom');
        dom.btnResetPrint?.classList.toggle('hidden', nextMode !== 'custom');
        dom.printQuickFontRow?.classList.toggle('hidden', nextMode !== 'quick');

        if (shouldPersist) {
            try { localStorage.setItem(UI_MODE_KEY, nextMode); } catch { /* ignore */ }
            scheduleSave(true);
        }
        updatePreview();
        refreshIcons(dom['view-setup']);
    }

    function quickBuildAndPrint() {
        if (dom.quickWordInput && dom.wordInput) dom.wordInput.value = dom.quickWordInput.value;
        if (dom.quickGridSize && dom.gridSize) dom.gridSize.value = dom.quickGridSize.value;
        updateStateFromInputs(true);
        switchTab('print');
        generatePrintCards();
    }

    function createNewQuickSet() {
        if (bingoSetsLib && typeof bingoSetsLib.createNew === 'function') {
            bingoSetsLib.createNew();
        } else {
            applyBingoWorkspaceData({ title: '', subtitle: '', words: '' }, { fromBlank: true });
        }
    }

    function openQuickSetsLibrary() {
        if (bingoSetsLib && typeof bingoSetsLib.openLibrary === 'function') {
            bingoSetsLib.openLibrary();
        } else {
            document.querySelector('#sets-library-slot [data-kk-bar="open-library"]')?.click();
        }
    }

    async function loadQuickExample() {
        const hasWords = dom.quickWordInput && dom.quickWordInput.value.trim().length > 0;
        if (hasWords) {
            const ok = typeof showConfirmModal === 'function'
                ? await showConfirmModal('Load Example Pack?', 'Loading an example pack will replace your current word list. Continue?', 'Load Example', 'Cancel')
                : (bingoSetsLib ? await bingoSetsLib.confirm('Load Example Pack?', 'Loading an example pack will replace your current word list. Continue?', { confirmText: 'Load Example' }) : true);
            if (!ok) return;
        }
        if (!quickPresetsCache) {
            try {
                const res = await fetch('presets.json');
                if (res.ok) quickPresetsCache = await res.json();
            } catch { /* fallback below */ }
        }
        const packs = Array.isArray(quickPresetsCache) && quickPresetsCache.length
            ? quickPresetsCache
            : [{ title: 'Food & Drinks', level: 'A1', words: DEFAULT_WORDS.split(', ') }];
        const pack = packs[quickExampleIdx % packs.length];
        quickExampleIdx += 1;

        bingoSetsLib?.detachActiveSet();
        if (dom.bingoTitle) dom.bingoTitle.value = pack.title || '';
        if (dom.bingoSubtitle) dom.bingoSubtitle.value = pack.subtitle || '';
        const wordsText = (pack.words || []).join(', ');
        if (dom.wordInput) dom.wordInput.value = wordsText;
        if (dom.quickWordInput) dom.quickWordInput.value = wordsText;
        updateStateFromInputs(true);
        showToast(`Loaded "${pack.title}"${pack.level ? ` (${pack.level})` : ''}`, 'success');
    }

    // --- TABS ---
    function switchTab(tabId) {
        if (tabId !== 'caller') stopAutoCall();
        state.activeTab = tabId;

        document.querySelectorAll('.view-section').forEach((el) => el.classList.add('hidden'));
        const target = dom[`view-${tabId}`];
        if (target) {
            target.classList.remove('hidden');
            target.classList.add('animate-fade-in');
        }

        updateActiveTabStyle();

        if (tabId === 'print') {
            if (state.printDirty || !dom.printGrid?.querySelector('.print-page')) {
                generatePrintCards({ silent: true });
            } else {
                scalePrintPages();
            }
        } else if (tabId === 'caller') {
            const sig = state.words.join('\x1f');
            if (sig !== state.callerWordsSig || state.callerQueue.length === 0 && state.calledHistory.length === 0) {
                resetCaller({ silent: true });
            } else {
                renderCallerBoard();
            }
        }
    }

    // --- CARD GENERATION ---
    function buildCardWords(size, hasFreeSpace, seenSignatures) {
        const totalCells = size * size;
        const source = state.words.length > 0 ? state.words : ['Add Words'];
        const centerIndex = Math.floor(totalCells / 2);

        const attempts = seenSignatures && source.length >= totalCells ? 12 : 1;
        let chosen = null;

        for (let a = 0; a < attempts; a++) {
            let pool = source.slice();
            while (pool.length < totalCells) {
                pool = pool.concat(shuffleArray(source));
            }
            pool = shuffleArray(pool).slice(0, totalCells);
            if (!seenSignatures) return pool;

            const sig = pool.map((w, i) => (hasFreeSpace && i === centerIndex ? '\x00FREE' : w)).join('\x1f');
            chosen = pool;
            if (!seenSignatures.has(sig)) {
                seenSignatures.add(sig);
                return pool;
            }
        }
        return chosen;
    }

    function generateCardHTML({ cardNumber = null, isPreview = false, seenSignatures = null } = {}) {
        const size = state.gridSize;
        const totalCells = size * size;
        const centerIndex = Math.floor(totalCells / 2);
        const hasFreeSpace = state.freeSpace === 'center' && size % 2 !== 0;
        const colors = CARD_COLOR_CLASSES[state.theme] || CARD_COLOR_CLASSES.pink;

        const pool = buildCardWords(size, hasFreeSpace, seenSignatures);
        const heading = state.cardHeading || 'BINGO';
        const freeLabel = state.freeSpaceLabel || 'FREE';

        const orientClass = isPreview
            ? `bingo-card-preview ${state.orientation === 'landscape' ? 'is-landscape' : 'is-portrait'}`
            : '';

        const hasTitle = Boolean(state.title);
        const hasSubtitle = Boolean(state.subtitle);
        const showNum = !isPreview && state.cardNumbers && cardNumber !== null;
        const showFooter = hasTitle || hasSubtitle || showNum;

        let cellsHTML = '';
        for (let i = 0; i < totalCells; i++) {
            const isFree = hasFreeSpace && i === centerIndex;
            const isLastCol = (i % size) === size - 1;
            const isLastRow = i >= totalCells - size;
            const content = isFree ? freeLabel : pool[i];
            const cellClasses = `bingo-card-cell${isFree ? ' is-free' : ''}${isLastCol ? ' is-last-col' : ''}${isLastRow ? ' is-last-row' : ''}`;
            cellsHTML += `<div class="${cellClasses}"><span class="bingo-cell-text${isFree ? ` ${colors.free}` : ''}" data-is-free="${isFree ? '1' : '0'}" style="${computeCellFontSizeStyle(content, isFree)}">${escapeHTML(content)}</span></div>`;
        }

        const footerHTML = showFooter
            ? `<div class="bingo-card-footer">
                    <div class="bingo-card-footer-text">${hasTitle ? `<span class="bingo-card-footer-title">${escapeHTML(state.title)}</span>` : ''}${hasSubtitle ? `<span class="bingo-card-footer-sub">${escapeHTML(state.subtitle)}</span>` : ''}</div>
                    ${showNum ? `<span class="bingo-card-num">#${String(cardNumber).padStart(2, '0')}</span>` : ''}
               </div>`
            : '';

        return `<div class="bingo-card ${orientClass}">
            <div class="bingo-card-header ${colors.accent}">
                <div class="bingo-card-header-title">${escapeHTML(heading)}</div>
            </div>
            <div class="bingo-card-grid" style="grid-template-columns: repeat(${size}, minmax(0, 1fr)); grid-template-rows: repeat(${size}, minmax(0, 1fr));">
                ${cellsHTML}
            </div>
            ${footerHTML}
        </div>`;
    }

    function updatePreview() {
        const html = generateCardHTML({ isPreview: true });
        if (dom.previewCard) dom.previewCard.innerHTML = html;
        if (dom.quickPreviewCard) dom.quickPreviewCard.innerHTML = html;
    }

    // --- PRINT GENERATION & RESPONSIVE SCALING ---
    function updateDynamicPrintPageRule() {
        const paperKey = getPaperKey();
        const dims = PAPER_DIMS[paperKey] || PAPER_DIMS['A4 portrait'];
        let styleEl = document.getElementById('dynamicPrintStyles');
        if (!styleEl) {
            styleEl = document.createElement('style');
            styleEl.id = 'dynamicPrintStyles';
            document.head.appendChild(styleEl);
        }
        styleEl.textContent = `@media print {
            @page { size: ${paperKey}; margin: 0; }
            .print-page { width: ${dims.w} !important; height: ${dims.h} !important; }
            .print-page:last-child { page-break-after: auto !important; break-after: auto !important; }
        }`;
    }

    function scalePrintPages() {
        const stage = dom.printGrid;
        if (!stage) return;
        const availableWidth = Math.max(260, stage.clientWidth - 32);
        const scalers = stage.querySelectorAll('.print-page-scaler');
        if (!scalers.length) return;

        // Read target page px width once from paper dims (no layout thrashing inside loop)
        const paperKey = getPaperKey();
        const dims = PAPER_DIMS[paperKey] || PAPER_DIMS['A4 portrait'];
        const scale = Math.min(1, availableWidth / dims.pxW);
        const scaledH = Math.ceil(dims.pxH * scale);

        scalers.forEach((scaler) => {
            const page = scaler.firstElementChild;
            if (!page) return;
            page.style.transform = scale < 1 ? `scale(${scale.toFixed(4)})` : '';
            scaler.style.height = `${scaledH}px`;
        });
    }

    function buildCallerSheetPage(paperKey, dims) {
        const scaler = document.createElement('div');
        scaler.className = 'print-page-scaler';

        const page = document.createElement('div');
        page.className = 'print-page';
        page.style.cssText = `width:${dims.w};height:${dims.h};padding:12mm;page-break-after:auto;break-after:auto;`;

        const words = state.words.length ? state.words : ['Add words in Setup'];
        const isLandscape = paperKey.includes('landscape');
        const headingText = state.title ? `${state.title} — Caller Sheet` : 'Bingo Caller Sheet';
        const subText = state.subtitle || `Check off each word as you call it (${words.length} total).`;

        const itemsHTML = words.map((w) => {
            const clue = state.wordClues.get(w.toLowerCase());
            return `<div class="caller-sheet-item">
                <span class="caller-sheet-checkbox"></span>
                <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;">${escapeHTML(w)}${clue ? `<span style="display:block;font-size:0.72rem;font-weight:700;color:#64748b;">${escapeHTML(clue)}</span>` : ''}</span>
            </div>`;
        }).join('');

        page.innerHTML = `<div class="caller-sheet-wrap">
            <div class="kk-print-header">
                <div class="kk-print-title">
                    <h1>${escapeHTML(headingText)}</h1>
                    <p>${escapeHTML(subText)}</p>
                </div>
                <div class="kk-print-meta" style="min-width:160px;">
                    <div class="kk-meta-line"><span>Class:</span><span class="kk-line"></span></div>
                    <div class="kk-meta-line"><span>Date:</span><span class="kk-line"></span></div>
                </div>
            </div>
            <div class="caller-sheet-grid${isLandscape ? ' cols-4' : ''}">
                ${itemsHTML}
            </div>
            ${state.showBrand ? '<div class="kk-print-brand-footer"><span class="kk-print-footer-note">Teacher Master Checklist</span><span class="kk-print-brand-mark">Made with <strong>KlassKit</strong></span></div>' : ''}
        </div>`;

        scaler.appendChild(page);
        return scaler;
    }

    function generatePrintCards({ silent = false } = {}) {
        if (!dom.printGrid) return;

        const count = clampCount(dom.printCount ? dom.printCount.value : state.printCount);
        state.printCount = count;
        if (dom.printCount) dom.printCount.value = String(count);

        const cardsPerPage = parseInt(dom.printCardsPerPage?.value || state.cardsPerPage, 10) || 4;
        state.cardsPerPage = cardsPerPage;

        if (dom.printPaperSize) {
            const val = dom.printPaperSize.value;
            state.paperBase = val.startsWith('Letter') ? 'Letter' : 'A4';
            state.orientation = val.includes('landscape') ? 'landscape' : 'portrait';
            syncOrientationUI();
        }

        const paperKey = getPaperKey();
        const dims = PAPER_DIMS[paperKey] || PAPER_DIMS['A4 portrait'];
        const isLandscape = state.orientation === 'landscape';

        let cols = 1;
        let rows = 1;
        if (cardsPerPage === 2) {
            cols = isLandscape ? 2 : 1;
            rows = isLandscape ? 1 : 2;
        } else if (cardsPerPage === 4) {
            cols = 2;
            rows = 2;
        } else if (cardsPerPage === 6) {
            cols = isLandscape ? 3 : 2;
            rows = isLandscape ? 2 : 3;
        }

        const totalCardPages = Math.ceil(count / cardsPerPage);
        const includeCaller = Boolean(state.callerSheet);
        const seenSignatures = new Set();
        const fragment = document.createDocumentFragment();

        let cardIndex = 0;
        for (let p = 0; p < totalCardPages; p++) {
            const isLast = p === totalCardPages - 1 && !includeCaller;
            const scaler = document.createElement('div');
            scaler.className = 'print-page-scaler';

            const page = document.createElement('div');
            page.className = `print-page${state.cutLines && cardsPerPage > 1 ? ' has-cut-lines' : ''}`;
            page.style.cssText = `width:${dims.w};height:${dims.h};padding:9mm;page-break-after:${isLast ? 'auto' : 'always'};break-after:${isLast ? 'auto' : 'page'};`;

            const grid = document.createElement('div');
            grid.className = 'print-page-grid';
            const gapMm = cardsPerPage > 1 ? (state.cutLines ? 9 : 6) : 0;
            grid.style.cssText = `grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr));gap:${gapMm}mm;`;

            for (let slot = 0; slot < cardsPerPage && cardIndex < count; slot++) {
                cardIndex += 1;
                const slotDiv = document.createElement('div');
                slotDiv.className = 'print-page-slot';
                slotDiv.innerHTML = generateCardHTML({ cardNumber: cardIndex, seenSignatures });
                grid.appendChild(slotDiv);
            }

            page.appendChild(grid);

            if (state.showBrand) {
                const footer = document.createElement('div');
                footer.className = 'kk-print-brand-footer';
                footer.innerHTML = `<span class="kk-print-footer-note">${state.title ? escapeHTML(state.title) : ''}</span><span class="kk-print-brand-mark">Made with <strong>KlassKit</strong></span>`;
                page.appendChild(footer);
            }

            scaler.appendChild(page);
            fragment.appendChild(scaler);
        }

        if (includeCaller) {
            fragment.appendChild(buildCallerSheetPage(paperKey, dims));
        }

        dom.printGrid.replaceChildren(fragment);
        updateDynamicPrintPageRule();
        scalePrintPages();
        state.printDirty = false;

        const totalSheets = totalCardPages + (includeCaller ? 1 : 0);
        if (dom.printSummaryText) {
            dom.printSummaryText.textContent = `${count} unique card${count > 1 ? 's' : ''} · ${totalSheets} ${paperKey} page${totalSheets > 1 ? 's' : ''}${includeCaller ? ' (incl. Caller Sheet)' : ''}`;
        }
        if (!silent) {
            showToast(`Created ${count} card${count > 1 ? 's' : ''} (${totalSheets} page${totalSheets > 1 ? 's' : ''})`, 'success');
        }
    }

    function handleBingoPrint() {
        if (state.printDirty || !dom.printGrid?.querySelector('.print-page')) {
            generatePrintCards({ silent: true });
        }
        window.print();
    }

    // --- CALLER MODE ---
    function animateCurrentCall() {
        const el = dom.currentCall;
        if (!el) return;
        if (typeof el.animate === 'function') {
            el.getAnimations().forEach((a) => a.cancel());
            el.animate([
                { transform: 'scale(0.86) translateY(8px)', opacity: 0.45 },
                { transform: 'scale(1.04) translateY(-2px)', opacity: 1, offset: 0.65 },
                { transform: 'scale(1) translateY(0)', opacity: 1 }
            ], { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        }
    }

    function updateCallerStats() {
        const total = state.words.length;
        const called = state.calledHistory.length;
        const pct = total > 0 ? Math.min(100, Math.round((called / total) * 100)) : 0;
        if (dom.itemsRemaining) dom.itemsRemaining.textContent = `${called} / ${total} Called`;
        if (dom.callerProgressBar) dom.callerProgressBar.style.width = `${pct}%`;
        if (dom.btnUndoCall) dom.btnUndoCall.disabled = called === 0;
        if (dom.btnCallNext) dom.btnCallNext.disabled = total > 0 && state.callerQueue.length === 0;
    }

    function setCallerClue(word) {
        if (!dom.currentClue) return;
        const clue = word ? state.wordClues.get(String(word).toLowerCase()) : '';
        if (clue) {
            dom.currentClue.textContent = clue;
            dom.currentClue.classList.remove('hidden');
        } else {
            dom.currentClue.textContent = '';
            dom.currentClue.classList.add('hidden');
        }
    }

    function renderCallerHistory() {
        const container = dom.callHistory;
        if (!container) return;
        const filter = state.callerFilter.toLowerCase();

        if (!state.calledHistory.length) {
            container.innerHTML = '<div class="text-center text-ink-muted italic mt-4 font-bold text-sm">No words called yet.</div>';
            return;
        }

        const total = state.calledHistory.length;
        const fragment = document.createDocumentFragment();
        let shown = 0;

        for (let i = 0; i < total; i++) {
            const word = state.calledHistory[i];
            if (filter && !word.toLowerCase().includes(filter)) continue;
            shown += 1;

            const row = document.createElement('div');
            row.className = `p-2.5 bg-card border-2 border-ink rounded-xl shadow-neo-sm font-bold text-ink flex items-center justify-between gap-2${i === 0 ? ' ring-2 ring-pink' : ''}`;

            const wSpan = document.createElement('span');
            wSpan.className = 'truncate text-sm';
            wSpan.textContent = word;

            const nSpan = document.createElement('span');
            nSpan.className = 'text-xs font-mono text-ink-muted shrink-0';
            nSpan.textContent = `#${total - i}`;

            row.appendChild(wSpan);
            row.appendChild(nSpan);
            fragment.appendChild(row);
        }

        if (shown === 0) {
            container.innerHTML = '<div class="text-center text-ink-muted italic mt-4 font-bold text-sm">Not called yet.</div>';
        } else {
            container.replaceChildren(fragment);
        }
    }

    function renderCallerBoard() {
        const grid = dom.callBoardGrid;
        if (!grid) return;
        const filter = state.callerFilter.toLowerCase();
        const latestKey = state.calledHistory.length ? state.calledHistory[0].toLowerCase() : '';

        if (!state.words.length) {
            grid.innerHTML = '<div class="col-span-full text-center text-ink-muted italic mt-4 font-bold text-sm">Add words in Setup first.</div>';
            return;
        }

        const fragment = document.createDocumentFragment();
        for (const word of state.words) {
            const key = word.toLowerCase();
            if (filter && !key.includes(filter)) continue;
            const chip = document.createElement('div');
            chip.className = 'caller-board-chip';
            if (key === latestKey) chip.classList.add('is-latest');
            else if (state.calledSet.has(key)) chip.classList.add('is-called');
            chip.textContent = word;
            fragment.appendChild(chip);
        }
        grid.replaceChildren(fragment);
    }

    function setCallerPanel(panel) {
        state.callerPanel = panel === 'board' ? 'board' : 'history';
        const isBoard = state.callerPanel === 'board';

        dom.callHistory?.classList.toggle('hidden', isBoard);
        dom.callBoard?.classList.toggle('hidden', !isBoard);

        if (dom.callerTabHistory) {
            dom.callerTabHistory.className = isBoard
                ? 'px-2.5 py-1 rounded-md font-heading font-bold text-xs text-card/80 hover:text-card transition-colors'
                : 'px-2.5 py-1 rounded-md font-heading font-bold text-xs bg-card text-ink transition-colors';
        }
        if (dom.callerTabBoard) {
            dom.callerTabBoard.className = isBoard
                ? 'px-2.5 py-1 rounded-md font-heading font-bold text-xs bg-card text-ink transition-colors'
                : 'px-2.5 py-1 rounded-md font-heading font-bold text-xs text-card/80 hover:text-card transition-colors';
        }

        if (isBoard) renderCallerBoard();
        else renderCallerHistory();
    }

    function resetCaller({ silent = false } = {}) {
        stopAutoCall();
        if ('speechSynthesis' in window) window.speechSynthesis.cancel();
        state.callerQueue = shuffleArray(state.words);
        state.calledHistory = [];
        state.calledSet.clear();
        state.callerWordsSig = state.words.join('\x1f');

        if (dom.currentCall) dom.currentCall.textContent = state.words.length ? 'Ready?' : 'Add Words';
        setCallerClue('');
        updateCallerStats();
        renderCallerHistory();
        renderCallerBoard();
        if (!silent) showToast('Caller reset and shuffled', 'info');
    }

    function callNext() {
        if (!state.words.length) {
            showToast('Add some words in Setup first!', 'error');
            return;
        }
        if (!state.callerQueue.length) {
            stopAutoCall();
            if (dom.currentCall) dom.currentCall.textContent = 'All Done!';
            setCallerClue('');
            updateCallerStats();
            playDing('done');
            return;
        }

        const word = state.callerQueue.pop();
        state.calledHistory.unshift(word);
        state.calledSet.add(word.toLowerCase());

        if (dom.currentCall) dom.currentCall.textContent = word;
        setCallerClue(word);
        animateCurrentCall();
        playDing('call');
        speakWord(word);

        updateCallerStats();
        renderCallerHistory();
        renderCallerBoard();
    }

    function undoLastCall() {
        if (!state.calledHistory.length) return;
        const removed = state.calledHistory.shift();
        state.callerQueue.push(removed);
        // Only remove from calledSet if no duplicate of same word remains in calledHistory
        const key = removed.toLowerCase();
        if (!state.calledHistory.some((w) => w.toLowerCase() === key)) {
            state.calledSet.delete(key);
        }

        const nextTop = state.calledHistory[0] || '';
        if (dom.currentCall) dom.currentCall.textContent = nextTop || 'Ready?';
        setCallerClue(nextTop);
        updateCallerStats();
        renderCallerHistory();
        renderCallerBoard();
        showToast(`Undid "${removed}"`, 'info');
    }

    function stopAutoCall() {
        if (state.autoCallTimer) {
            clearInterval(state.autoCallTimer);
            state.autoCallTimer = null;
        }
        if (dom.btnAutoCall) {
            dom.btnAutoCall.setAttribute('aria-pressed', 'false');
            dom.btnAutoCall.classList.remove('bg-blue', 'text-on-blue');
            dom.btnAutoCall.classList.add('bg-card', 'text-ink');
        }
        if (dom.autoCallIcon) {
            dom.autoCallIcon.className = 'w-6 h-6 text-ink-muted';
        }
    }

    function toggleAutoCall() {
        if (state.autoCallTimer) {
            stopAutoCall();
            showToast('Auto-call paused', 'info');
            return;
        }
        if (!state.words.length || !state.callerQueue.length) {
            showToast('No remaining words to call', 'info');
            return;
        }
        callNext();
        state.autoCallTimer = setInterval(() => {
            if (!state.callerQueue.length) {
                stopAutoCall();
                playDing('done');
                return;
            }
            callNext();
        }, 5000);
        dom.btnAutoCall?.setAttribute('aria-pressed', 'true');
        dom.btnAutoCall?.classList.remove('bg-card', 'text-ink');
        dom.btnAutoCall?.classList.add('bg-blue', 'text-on-blue');
        if (dom.autoCallIcon) dom.autoCallIcon.className = 'w-6 h-6';
        showToast('Auto-call every 5s ON', 'success');
    }

    function toggleSfx() {
        state.sfxEnabled = !state.sfxEnabled;
        dom.btnSfxToggle?.setAttribute('aria-pressed', state.sfxEnabled ? 'true' : 'false');
        if (dom.sfxIcon) {
            dom.sfxIcon.setAttribute('data-lucide', state.sfxEnabled ? 'bell' : 'bell-off');
            dom.sfxIcon.className = state.sfxEnabled ? 'w-6 h-6 text-orange-ink' : 'w-6 h-6 text-ink-muted';
            refreshIcons(dom.btnSfxToggle);
        }
        showToast(state.sfxEnabled ? 'Sound effects ON' : 'Sound effects OFF', 'info');
    }

    function toggleSpeech() {
        if (!('speechSynthesis' in window)) {
            showToast('Voice readout is not supported in this browser', 'error');
            return;
        }
        state.speechEnabled = !state.speechEnabled;
        dom.btnSpeakToggle?.setAttribute('aria-pressed', state.speechEnabled ? 'true' : 'false');
        if (state.speechEnabled) {
            dom.btnSpeakToggle?.classList.remove('bg-card', 'text-ink');
            dom.btnSpeakToggle?.classList.add('bg-blue', 'text-on-blue');
            dom.speakIcon?.setAttribute('data-lucide', 'volume-2');
            if (dom.speakIcon) dom.speakIcon.className = 'w-6 h-6';
            showToast('Voice readout ON', 'success');
        } else {
            window.speechSynthesis.cancel();
            dom.btnSpeakToggle?.classList.remove('bg-blue', 'text-on-blue');
            dom.btnSpeakToggle?.classList.add('bg-card', 'text-ink');
            dom.speakIcon?.setAttribute('data-lucide', 'volume-x');
            if (dom.speakIcon) dom.speakIcon.className = 'w-6 h-6 text-ink-muted';
            showToast('Voice readout OFF', 'info');
        }
        refreshIcons(dom.btnSpeakToggle);
    }

    function speakWord(text) {
        if (!state.speechEnabled || !('speechSynthesis' in window)) return;
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(String(text));
        utter.rate = 0.95;
        window.speechSynthesis.speak(utter);
    }

    function copyCallHistory() {
        if (!state.calledHistory.length) {
            showToast('No words called yet to copy', 'info');
            return;
        }
        const text = state.calledHistory.slice().reverse().map((w, idx) => `${idx + 1}. ${w}`).join('\n');
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text)
                .then(() => showToast('Call history copied!', 'success'))
                .catch(() => showToast('Could not copy to clipboard', 'error'));
        } else {
            showToast('Clipboard not available', 'error');
        }
    }

    function toggleCallerFullscreen() {
        const el = dom['view-caller'];
        if (!el) return;
        if (!document.fullscreenElement) {
            el.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    }

    // --- MODAL, TOAST, DARK MODE ---
    function showModal(title, msg, icon = 'trophy') {
        if (dom.modalTitle) dom.modalTitle.textContent = title;
        if (dom.modalMsg) dom.modalMsg.textContent = msg;
        dom.modalIcon?.setAttribute('data-lucide', icon);
        dom.modal?.classList.remove('hidden');
        requestAnimationFrame(() => {
            dom.modal?.classList.remove('opacity-0');
            dom.modalContent?.classList.add('scale-100');
            dom.modalContent?.classList.remove('scale-95');
            refreshIcons(dom.modal);
        });
    }

    function closeModal() {
        dom.modal?.classList.add('opacity-0');
        dom.modalContent?.classList.remove('scale-100');
        dom.modalContent?.classList.add('scale-95');
        setTimeout(() => dom.modal?.classList.add('hidden'), 240);
    }

    function showToast(msg, type = 'info') {
        if (!dom.toast || !dom.toastMsg || !dom.toastIcon) return;
        clearTimeout(toastTimer);
        dom.toastMsg.textContent = msg;

        if (type === 'success') {
            dom.toastIcon.setAttribute('data-lucide', 'check-circle');
            dom.toastIcon.className = 'w-4 h-4 text-green-ink';
        } else if (type === 'error') {
            dom.toastIcon.setAttribute('data-lucide', 'alert-circle');
            dom.toastIcon.className = 'w-4 h-4 text-pink-ink';
        } else {
            dom.toastIcon.setAttribute('data-lucide', 'info');
            dom.toastIcon.className = 'w-4 h-4 text-blue-ink';
        }
        refreshIcons(dom.toast);

        dom.toast.classList.remove('translate-y-20', 'opacity-0');
        toastTimer = setTimeout(() => {
            dom.toast?.classList.add('translate-y-20', 'opacity-0');
        }, 2800);
    }

    function toggleTheme() {
        const nextDark = !document.documentElement.classList.contains('dark');
        if (window.KlassKitTheme) window.KlassKitTheme.setDark(nextDark);
        else document.documentElement.classList.toggle('dark', nextDark);
    }

    // --- EXPOSE HANDLERS FOR INLINE ATTRIBUTES ---
    Object.assign(window, {
        switchTab,
        setUiMode,
        setOrientation,
        setFontSizePreset,
        adjustFontSize,
        setCardColor,
        dedupeWords,
        resetSettings,
        resetPrintSettings,
        quickBuildAndPrint,
        createNewQuickSet,
        openQuickSetsLibrary,
        loadQuickExample,
        updatePreview,
        generatePrintCards,
        handleBingoPrint,
        callNext,
        undoLastCall,
        toggleAutoCall,
        toggleSfx,
        toggleSpeech,
        resetCaller,
        copyCallHistory,
        setCallerPanel,
        toggleCallerFullscreen,
        showModal,
        closeModal,
        showToast,
        toggleTheme
    });

    // --- BOOTSTRAP ---
    function wireListeners() {
        dom.wordInput?.addEventListener('input', () => updateStateFromInputs(true));
        dom.bingoTitle?.addEventListener('input', () => updateStateFromInputs(true));
        dom.bingoSubtitle?.addEventListener('input', () => updateStateFromInputs(true));
        dom.gridSize?.addEventListener('change', () => updateStateFromInputs(true));
        dom.freeSpace?.addEventListener('change', () => updateStateFromInputs(true));
        dom.freeSpaceLabel?.addEventListener('input', () => updateStateFromInputs(true));
        dom.cardHeading?.addEventListener('input', () => updateStateFromInputs(true));

        dom.quickWordInput?.addEventListener('input', (e) => {
            if (dom.wordInput) dom.wordInput.value = e.target.value;
            updateStateFromInputs(true);
        });
        dom.quickGridSize?.addEventListener('change', (e) => {
            if (dom.gridSize) dom.gridSize.value = e.target.value;
            updateStateFromInputs(true);
        });

        dom.fontSizeSlider?.addEventListener('input', (e) => {
            state.fontSize = clampFontSize(e.target.value);
            syncFontSizeUI();
            applyFontSizeToExistingCards();
            scheduleSave();
        });
        dom.printFontSizeSlider?.addEventListener('input', (e) => {
            state.fontSize = clampFontSize(e.target.value);
            syncFontSizeUI();
            applyFontSizeToExistingCards();
            scheduleSave();
        });
        dom.fontAutoFit?.addEventListener('change', (e) => {
            state.fontAutoFit = e.target.checked;
            applyFontSizeToExistingCards();
            scheduleSave();
        });

        ['optCutLines', 'optCardNumbers', 'optCallerSheet', 'optShowBrand'].forEach((id) => {
            dom[id]?.addEventListener('change', () => {
                updateStateFromInputs(true);
                if (dom['view-print'] && !dom['view-print'].classList.contains('hidden')) {
                    generatePrintCards({ silent: true });
                }
            });
        });

        dom.printPaperSize?.addEventListener('change', (e) => {
            const val = e.target.value;
            state.paperBase = val.startsWith('Letter') ? 'Letter' : 'A4';
            state.orientation = val.includes('landscape') ? 'landscape' : 'portrait';
            syncOrientationUI();
            updatePreview();
            generatePrintCards({ silent: true });
            scheduleSave();
        });
        dom.printCardsPerPage?.addEventListener('change', (e) => {
            state.cardsPerPage = parseInt(e.target.value, 10) || 4;
            generatePrintCards({ silent: true });
            scheduleSave();
        });
        dom.printCount?.addEventListener('change', (e) => {
            state.printCount = clampCount(e.target.value);
            e.target.value = String(state.printCount);
            generatePrintCards({ silent: true });
            scheduleSave();
        });

        dom.callerSearchInput?.addEventListener('input', (e) => {
            state.callerFilter = e.target.value.trim();
            if (state.callerPanel === 'board') renderCallerBoard();
            else renderCallerHistory();
        });

        document.addEventListener('fullscreenchange', () => {
            const isFs = Boolean(document.fullscreenElement);
            dom.fullscreenIcon?.setAttribute('data-lucide', isFs ? 'minimize-2' : 'maximize-2');
            refreshIcons(dom.btnCallerFullscreen);
        });

        window.addEventListener('beforeprint', () => {
            if (state.printDirty || !dom.printGrid?.querySelector('.print-page')) {
                generatePrintCards({ silent: true });
            }
        });

        window.addEventListener('beforeunload', () => {
            if (saveTimer) {
                clearTimeout(saveTimer);
                bingoSetsLib?.markDirty();
                bingoSetsLib?.flush?.();
            }
        });

        document.addEventListener('keydown', (e) => {
            const isModalOpen = dom.modal && !dom.modal.classList.contains('hidden');
            const isSetsOpen = Boolean(document.querySelector('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open, .kk-bi-overlay.open'));

            if (e.key === 'Escape') {
                if (!isSetsOpen && isModalOpen) closeModal();
                return;
            }
            if (isModalOpen || isSetsOpen) return;

            const tag = (document.activeElement?.tagName || '').toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

            if (dom['view-caller'] && !dom['view-caller'].classList.contains('hidden')) {
                if ((e.code === 'Space' || e.key === 'Enter') && tag !== 'button') {
                    e.preventDefault();
                    callNext();
                } else if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') {
                    e.preventDefault();
                    undoLastCall();
                } else if (e.key === 'r' || e.key === 'R') {
                    e.preventDefault();
                    resetCaller();
                } else if (e.key === 'm' || e.key === 'M') {
                    e.preventDefault();
                    toggleSfx();
                } else if (e.key === 'v' || e.key === 'V') {
                    e.preventDefault();
                    toggleSpeech();
                } else if (e.key === 'f' || e.key === 'F') {
                    e.preventDefault();
                    toggleCallerFullscreen();
                }
            }
        });

        if (window.ResizeObserver && dom.printGrid) {
            printScaleObserver = new ResizeObserver(() => {
                if (dom['view-print'] && !dom['view-print'].classList.contains('hidden')) {
                    scalePrintPages();
                }
            });
            printScaleObserver.observe(dom.printGrid);
        }
    }

    document.addEventListener('DOMContentLoaded', async () => {
        cacheDom();
        refreshIcons();
        initBulkImportAndPacks();

        // 1. Local-first boot — empty Title/Subtitle by default, ready-to-play word list
        bingoSetsLib = initBingoSetsLibrary();
        const boot = bingoSetsLib ? bingoSetsLib.initLocal() : null;
        if (boot && boot.workspace) {
            applyBingoWorkspaceData(boot.workspace);
        } else {
            applyBingoWorkspaceData({
                title: '',
                subtitle: '',
                words: DEFAULT_WORDS,
                ...OPTION_DEFAULTS
            });
        }

        // 2. Wire listeners & restore UI mode (default Quick)
        wireListeners();
        let savedUiMode = 'quick';
        try { savedUiMode = localStorage.getItem(UI_MODE_KEY) || 'quick'; } catch { /* ignore */ }
        setUiMode(savedUiMode === 'custom' ? 'custom' : 'quick', false);

        switchTab('setup');
        bingoSetsLib?.renderBar();

        // 3. Legacy IDB migration & cloud sync in background
        if (bingoSetsLib) {
            await bingoSetsLib.runLegacyImport();
            await bingoSetsLib.syncFromCloud();
        }
    });
})();
