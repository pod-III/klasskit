(function () {
    'use strict';

    var DB_NAME = 'WordSortDB';
    var DB_VERSION = 1;
    var LS_KEY_THEME = 'theme_word-sort';
    var LS_KEY_MODE = 'kk_word_sort_printable_mode';

    var STARTER_PACKS = [
        {
            id: 'pos',
            label: 'Nouns, Verbs & Adjectives',
            batch: 'Nouns: teacher, apple, library, guitar\nVerbs: run, study, build, whisper\nAdjectives: happy, bright, noisy, brave'
        },
        {
            id: 'phonics-a',
            label: 'Short A vs Long A',
            batch: 'Short A (/æ/): cat, hat, map, bag, clap\nLong A (/eɪ/): cake, train, rain, play, snake'
        },
        {
            id: 'past-tense',
            label: 'Regular vs Irregular Past',
            batch: 'Regular (-ed): walked, played, jumped, cooked\nIrregular: went, ate, saw, wrote, took'
        },
        {
            id: 'countability',
            label: 'Countable vs Uncountable',
            batch: 'Countable: apple, chair, book, coin, egg\nUncountable: water, rice, music, sugar, information'
        },
        {
            id: 'topics',
            label: 'Food, Animals & Places',
            batch: 'Food: pizza, mango, bread, soup\nAnimals: tiger, dolphin, eagle, panda\nPlaces: school, museum, beach, market'
        }
    ];

    var DEFAULT_SHEET_OPTIONS = {
        title: 'Word Sort',
        subtitle: 'Sort each word from the word bank into the correct category.',
        orientation: 'portrait',
        blankStyle: 'line',
        textSize: 'standard',
        clueMode: 'wordbank',
        showAnswerKey: false
    };

    var state = {
        categories: [],
        words: [], // { id, text, category, placed, currentZone, isBlank, clue, alt }
        batchInput: '',
        uiMode: 'quick',
        quickCollapsed: false,
        stageView: 'worksheet',
        studioTab: 'words',
        sheetOptions: Object.assign({}, DEFAULT_SHEET_OPTIONS)
    };

    var setsLib = null;
    var isHydrating = false;
    var isPrinting = false;
    var fitRaf = 0;
    var toastTimer = 0;
    var dragState = { active: false, targetBlank: true, changed: false };
    var nextWordId = 1;

    function $(id) {
        return document.getElementById(id);
    }

    function escapeHtml(str) {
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

    function setSlotIcon(slotId, iconName, cls) {
        var el = $(slotId);
        if (!el) return;
        el.innerHTML = '<i data-lucide="' + iconName + '" class="' + (cls || 'w-4 h-4') + '"></i>';
        refreshIcons();
    }

    function showToast(msg, iconName) {
        var banner = $('toastBanner');
        var textEl = $('toastText');
        if (!banner || !textEl) return;
        textEl.textContent = msg;
        setSlotIcon('toastIconSlot', iconName || 'info', 'w-4 h-4');
        banner.classList.remove('hidden');
        banner.classList.add('flex');
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
            banner.classList.add('hidden');
            banner.classList.remove('flex');
        }, 2600);
    }

    // --- Legacy IndexedDB Reader (shared with Word Sort Game) ---
    function readLegacyWordSortIDB() {
        return new Promise(function (resolve) {
            if (typeof indexedDB === 'undefined') {
                resolve([]);
                return;
            }
            var req;
            try {
                req = indexedDB.open(DB_NAME, DB_VERSION);
            } catch (e) {
                resolve([]);
                return;
            }
            req.onerror = function () { resolve([]); };
            req.onupgradeneeded = function (event) {
                var database = event.target.result;
                if (!database.objectStoreNames.contains('presets')) {
                    var store = database.createObjectStore('presets', { keyPath: 'id', autoIncrement: true });
                    store.createIndex('name', 'name', { unique: false });
                }
            };
            req.onsuccess = function () {
                var db = req.result;
                if (!db.objectStoreNames.contains('presets')) {
                    resolve([]);
                    return;
                }
                try {
                    var tx = db.transaction('presets', 'readonly');
                    var store = tx.objectStore('presets');
                    var getAll = store.getAll();
                    getAll.onsuccess = function () {
                        resolve(Array.isArray(getAll.result) ? getAll.result : []);
                    };
                    getAll.onerror = function () { resolve([]); };
                } catch (e) {
                    resolve([]);
                }
            };
        });
    }

    // --- Normalization & Parsing ---
    function normalizeSheetOptions(rawOpts) {
        var src = rawOpts && typeof rawOpts === 'object' ? rawOpts : {};
        return {
            title: typeof src.title === 'string' && src.title.trim() ? src.title.trim() : DEFAULT_SHEET_OPTIONS.title,
            subtitle: typeof src.subtitle === 'string' ? src.subtitle : DEFAULT_SHEET_OPTIONS.subtitle,
            orientation: src.orientation === 'landscape' ? 'landscape' : 'portrait',
            blankStyle: ['line', 'box', 'dashed'].indexOf(src.blankStyle) >= 0 ? src.blankStyle : DEFAULT_SHEET_OPTIONS.blankStyle,
            textSize: ['compact', 'standard', 'large'].indexOf(src.textSize) >= 0 ? src.textSize : DEFAULT_SHEET_OPTIONS.textSize,
            clueMode: ['wordbank', 'both', 'clues', 'none'].indexOf(src.clueMode) >= 0 ? src.clueMode : DEFAULT_SHEET_OPTIONS.clueMode,
            showAnswerKey: Boolean(src.showAnswerKey)
        };
    }

    function normalizeWordSortPayload(raw, options) {
        var opts = options || {};
        var src = raw && typeof raw === 'object' ? raw : {};
        var cats = Array.isArray(src.categories)
            ? src.categories
                .map(function (c) { return typeof c === 'string' ? c : (c && c.name ? String(c.name) : ''); })
                .map(function (s) { return s.trim(); })
                .filter(Boolean)
            : [];
        var preserveProgress = opts.preserveProgress !== false;
        var wordList = Array.isArray(src.words)
            ? src.words
                .filter(function (w) { return w && typeof w.text === 'string' && w.text.trim(); })
                .map(function (w) {
                    var cz = preserveProgress && w.placed && w.currentZone ? String(w.currentZone).trim() : null;
                    var validZone = cz && cats.indexOf(cz) >= 0 ? cz : null;
                    return {
                        text: String(w.text).trim(),
                        category: String(w.category || cats[0] || '').trim(),
                        placed: Boolean(validZone),
                        currentZone: validZone,
                        isBlank: w.isBlank !== false,
                        clue: typeof w.clue === 'string' ? w.clue : '',
                        alt: typeof w.alt === 'string' ? w.alt : ''
                    };
                })
            : [];
        var batchInput = typeof src.batchInput === 'string' ? src.batchInput : '';
        var out = { categories: cats, words: wordList, batchInput: batchInput };
        if (src.sheetOptions && typeof src.sheetOptions === 'object') {
            out.sheetOptions = normalizeSheetOptions(src.sheetOptions);
        }
        return out;
    }

    function serializeCategoriesToBatch(cats, words) {
        return cats.map(function (cat) {
            var items = words
                .filter(function (w) { return w.category === cat; })
                .map(function (w) {
                    var label = w.text;
                    if (w.alt && w.alt.trim()) label += '/' + w.alt.trim();
                    if (w.clue && w.clue.trim()) label += '|' + w.clue.trim();
                    return label;
                });
            return cat + ': ' + items.join(', ');
        }).join('\n');
    }

    function parseWordToken(rawToken) {
        var cleaned = String(rawToken || '').trim();
        var bracketMatch = cleaned.match(/^\[([^\]]+)\]$/);
        if (bracketMatch) cleaned = bracketMatch[1].trim();
        var parts = cleaned.split('|');
        var mainPart = (parts[0] || '').trim();
        var clue = parts.slice(1).join('|').trim();
        var slashParts = mainPart.split('/').map(function (s) { return s.trim(); }).filter(Boolean);
        var text = slashParts[0] || '';
        var alt = slashParts.slice(1).join(' / ');
        return { text: text, alt: alt, clue: clue };
    }

    function parseTextInput(rawText) {
        var text = String(rawText || '').trim();
        if (!text) {
            return { categories: [], words: [], isPlainText: false };
        }

        var lines = text.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
        var hasCategoryColon = lines.some(function (l) { return /^[^:\n]{1,48}:\s*.+$/.test(l); });
        var hasHeadingMarker = lines.some(function (l) { return /^##\s+.+$/.test(l); });
        var hasBrackets = /\[[^\]]+\]/.test(text);

        if (hasCategoryColon) {
            var cats = [];
            var words = [];
            lines.forEach(function (line) {
                var m = line.match(/^([^:]+):\s*(.+)$/);
                if (!m) return;
                var catName = m[1].trim();
                if (!catName) return;
                if (cats.indexOf(catName) < 0) {
                    if (cats.length >= 6) return;
                    cats.push(catName);
                }
                m[2].split(',').forEach(function (chunk) {
                    var parsed = parseWordToken(chunk);
                    if (!parsed.text) return;
                    words.push({
                        id: nextWordId++,
                        text: parsed.text,
                        category: catName,
                        placed: false,
                        currentZone: null,
                        isBlank: true,
                        clue: parsed.clue,
                        alt: parsed.alt
                    });
                });
            });
            return { categories: cats, words: words, isPlainText: false };
        }

        if (hasHeadingMarker) {
            var hCats = [];
            var hWords = [];
            var activeCat = 'Sort Items';
            lines.forEach(function (line) {
                var hm = line.match(/^##\s+(.+)$/);
                if (hm) {
                    activeCat = hm[1].trim() || 'Sort Items';
                    if (hCats.indexOf(activeCat) < 0 && hCats.length < 6) hCats.push(activeCat);
                    return;
                }
                if (hCats.indexOf(activeCat) < 0 && hCats.length < 6) hCats.push(activeCat);
                line.split(',').forEach(function (chunk) {
                    var parsed = parseWordToken(chunk);
                    if (!parsed.text) return;
                    hWords.push({
                        id: nextWordId++,
                        text: parsed.text,
                        category: activeCat,
                        placed: false,
                        currentZone: null,
                        isBlank: true,
                        clue: parsed.clue,
                        alt: parsed.alt
                    });
                });
            });
            return { categories: hCats, words: hWords, isPlainText: false };
        }

        if (hasBrackets) {
            var bCat = 'Sort Items';
            var bWords = [];
            var seen = {};
            var re = /\[([^\]]+)\]/g;
            var match;
            while ((match = re.exec(text)) !== null) {
                var parsedB = parseWordToken(match[1]);
                if (!parsedB.text || seen[parsedB.text.toLowerCase()]) continue;
                seen[parsedB.text.toLowerCase()] = true;
                bWords.push({
                    id: nextWordId++,
                    text: parsedB.text,
                    category: bCat,
                    placed: false,
                    currentZone: null,
                    isBlank: true,
                    clue: parsedB.clue,
                    alt: parsedB.alt
                });
            }
            return { categories: bWords.length ? [bCat] : [], words: bWords, isPlainText: false };
        }

        // Plain text without markers: split words/phrases, start unselected for Interactive Editor
        var rawTokens = text.indexOf(',') >= 0
            ? text.split(',').map(function (s) { return s.trim(); }).filter(Boolean)
            : text.split(/\s+/).map(function (s) { return s.replace(/^[,.;:!?()"']+|[,.;:!?()"']+$/g, '').trim(); }).filter(Boolean);

        var pWords = rawTokens.map(function (tok) {
            return {
                id: nextWordId++,
                text: tok,
                category: 'Sort Items',
                placed: false,
                currentZone: null,
                isBlank: false,
                clue: '',
                alt: ''
            };
        });
        return {
            categories: pWords.length ? ['Sort Items'] : [],
            words: pWords,
            isPlainText: true
        };
    }

    // --- Workspace Sync & KlassKitSets ---
    function markDirty() {
        if (!isHydrating && setsLib) setsLib.markDirty({ syncBar: true });
    }

    function getWorkspace() {
        return {
            categories: state.categories.slice(),
            words: state.words.map(function (w) {
                return {
                    text: w.text,
                    category: w.category,
                    placed: Boolean(w.placed),
                    currentZone: w.currentZone || null,
                    isBlank: w.isBlank !== false,
                    clue: w.clue || '',
                    alt: w.alt || ''
                };
            }),
            batchInput: state.batchInput || '',
            sheetOptions: Object.assign({}, state.sheetOptions)
        };
    }

    function applyWorkspace(wsData, ctx) {
        isHydrating = true;
        try {
            var norm = normalizeWordSortPayload(wsData, { preserveProgress: true });
            state.categories = norm.categories.slice();
            state.words = norm.words.map(function (w) {
                return {
                    id: nextWordId++,
                    text: w.text,
                    category: w.category,
                    placed: Boolean(w.placed),
                    currentZone: w.currentZone || null,
                    isBlank: w.isBlank !== false,
                    clue: w.clue || '',
                    alt: w.alt || ''
                };
            });
            state.batchInput = norm.batchInput || (state.categories.length ? serializeCategoriesToBatch(state.categories, state.words) : '');
            if (norm.sheetOptions) {
                state.sheetOptions = normalizeSheetOptions(norm.sheetOptions);
            } else if (ctx && ctx.source === 'blank') {
                state.sheetOptions = Object.assign({}, DEFAULT_SHEET_OPTIONS);
            }

            syncInputsFromState();
            syncSheetOptionControls();
            renderInteractiveEditor();
            renderWorksheet();
            updateQuickCount();
        } finally {
            isHydrating = false;
        }
    }

    function createSetsLibrary() {
        if (!window.KlassKitSets) return null;
        return window.KlassKitSets.create({
            id: 'word-sort',
            appId: 'word-sort',
            title: 'Word Sort Sets',
            accentColor: 'pink',
            unitLabel: 'word',
            unitLabelPlural: 'words',
            untitledLabel: 'Untitled Sort Set',
            unsavedSessionLabel: 'Unsaved Word Sort',
            mountBar: '#sets-library-slot',
            enableCtrlS: true,
            storageKey: 'kk_word_sort_workspace_v1',
            libraryKey: 'kk_word_sort_sets_v1',
            metaKey: 'kk_word_sort_meta_v1',
            cloudToolKey: 'word_sort',
            useToolSetsTable: true,
            prepareCloudSet: function (s) {
                return Object.assign({}, s, normalizeWordSortPayload(s, { preserveProgress: false }));
            },
            hydrateCloudSet: function (s) {
                return Object.assign({}, s, normalizeWordSortPayload(s, { preserveProgress: false }));
            },
            onToast: function (msg, type) {
                var icon = type === 'error' ? 'alert-circle' : type === 'success' ? 'circle-check' : 'info';
                showToast(msg, icon);
            },
            getWorkspace: getWorkspace,
            applyWorkspace: applyWorkspace,
            createBlankWorkspace: function () {
                return applyWorkspace({ categories: [], words: [], batchInput: '' }, { source: 'blank' });
            },
            isWorkspacePristine: function (ws) {
                var norm = normalizeWordSortPayload(ws);
                return norm.categories.length === 0 && norm.words.length === 0 && !norm.batchInput.trim();
            },
            serializeSet: function (payload, title) {
                return Object.assign({ title: title }, normalizeWordSortPayload(payload, { preserveProgress: false }));
            },
            deserializeSet: function (rec) {
                return normalizeWordSortPayload(rec, { preserveProgress: false });
            },
            getSetMeta: function (rec) {
                var norm = normalizeWordSortPayload(rec, { preserveProgress: false });
                return norm.words.length === 1 ? '1 word' : norm.words.length + ' words';
            },
            exportSetPayload: function (rawOrWs, title) {
                return Object.assign({
                    app: 'klasskit-word-sort',
                    version: 2,
                    title: title
                }, normalizeWordSortPayload(rawOrWs, { preserveProgress: false }));
            },
            importSetPayload: function (parsed) {
                if (!parsed || typeof parsed !== 'object' || (!Array.isArray(parsed.categories) && typeof parsed.batchInput !== 'string')) {
                    showToast('Invalid Word Sort backup file', 'alert-circle');
                    return false;
                }
                return normalizeWordSortPayload(parsed, { preserveProgress: false });
            },
            legacyImport: {
                markerKey: 'kk_word_sort_legacy_idb_migrated_v1',
                readLegacy: async function () {
                    var rows = await readLegacyWordSortIDB();
                    return rows
                        .filter(function (p) { return p && p.name && (Array.isArray(p.categories) || Array.isArray(p.words)); })
                        .map(function (p) {
                            return {
                                id: 'legacy_' + p.id,
                                title: String(p.name).trim(),
                                updatedAt: p.timestamp || Date.now(),
                                data: normalizeWordSortPayload({
                                    categories: p.categories || [],
                                    words: p.words || [],
                                    batchInput: ''
                                }, { preserveProgress: false })
                            };
                        });
                }
            }
        });
    }

    function syncInputsFromState() {
        var qi = $('ws-quick-input');
        var bi = $('batch-input');
        if (qi && qi.value !== state.batchInput) qi.value = state.batchInput;
        if (bi && bi.value !== state.batchInput) bi.value = state.batchInput;
        var countEl = $('sidebar-cat-count');
        if (countEl) countEl.textContent = state.categories.length + '/6';
    }

    function updateQuickCount() {
        var qi = $('ws-quick-input');
        var el = $('ws-quick-count');
        if (!el) return;
        var parsed = parseTextInput(qi ? qi.value : state.batchInput);
        var cCount = parsed.categories.length;
        var wCount = parsed.words.length;
        el.textContent = cCount + (cCount === 1 ? ' category · ' : ' categories · ') + wCount + (wCount === 1 ? ' word' : ' words');
    }

    // --- Quick / Custom Mode & Layout ---
    function applyUiMode(mode) {
        var isQuick = mode !== 'custom';
        state.uiMode = isQuick ? 'quick' : 'custom';
        try {
            localStorage.setItem(LS_KEY_MODE, state.uiMode);
        } catch (e) { /* ignore */ }

        var consoleEl = $('game-console');
        var quickPanel = $('ws-quick-panel');
        var sidebar = $('sidebar');
        var btnQuick = $('btn-qc-quick');
        var btnCustom = $('btn-qc-custom');
        var dockQuickBtn = $('ws-dock-edit-quick');
        var dockCustomBtn = $('ws-dock-custom');

        if (consoleEl) {
            consoleEl.classList.toggle('kk-qc-quick', isQuick);
            consoleEl.classList.toggle('kk-qc-custom', !isQuick);
            consoleEl.classList.toggle('kk-quick-collapsed', !isQuick || Boolean(state.quickCollapsed));
        }

        if (btnQuick) btnQuick.classList.toggle('is-active', isQuick);
        if (btnCustom) btnCustom.classList.toggle('is-active', !isQuick);

        if (isQuick) {
            if (sidebar) sidebar.classList.add('hidden-panel-desktop');
            if (quickPanel) quickPanel.classList.toggle('is-collapsed', Boolean(state.quickCollapsed));
            if (dockQuickBtn) dockQuickBtn.classList.toggle('hidden', !state.quickCollapsed);
            if (dockCustomBtn) dockCustomBtn.classList.remove('is-active');
        } else {
            if (quickPanel) quickPanel.classList.add('is-collapsed');
            if (sidebar) sidebar.classList.remove('hidden-panel-desktop');
            if (dockQuickBtn) dockQuickBtn.classList.add('hidden');
            if (dockCustomBtn) dockCustomBtn.classList.add('is-active');
        }
        scheduleFit();
    }

    function setUiMode(mode) {
        if (mode === 'quick') state.quickCollapsed = false;
        applyUiMode(mode);
    }

    function toggleControlPanel(forceHide) {
        if (state.uiMode !== 'custom') {
            setUiMode('custom');
            return;
        }
        var sidebar = $('sidebar');
        if (!sidebar) return;
        if (forceHide === true) {
            sidebar.classList.add('hidden-panel-desktop');
        } else if (forceHide === false) {
            sidebar.classList.remove('hidden-panel-desktop');
        } else {
            sidebar.classList.toggle('hidden-panel-desktop');
        }
        scheduleFit();
    }

    function openQuickEditor() {
        state.quickCollapsed = false;
        setUiMode('quick');
    }

    function toggleDockQuickCustom() {
        if (state.uiMode === 'custom') {
            setUiMode('quick');
        } else {
            setUiMode('custom');
        }
    }

    function setStudioTab(tab) {
        state.studioTab = tab === 'sheet' ? 'sheet' : 'words';
        document.querySelectorAll('[data-studio-tab]').forEach(function (btn) {
            btn.classList.toggle('is-active', btn.getAttribute('data-studio-tab') === state.studioTab);
        });
        if ($('studio-tab-words')) $('studio-tab-words').classList.toggle('hidden', state.studioTab !== 'words');
        if ($('studio-tab-sheet')) $('studio-tab-sheet').classList.toggle('hidden', state.studioTab !== 'sheet');
    }

    // --- Build from Text Inputs ---
    function buildFromText(rawText, fromQuick) {
        var text = String(rawText || '').trim();
        if (!text) {
            showToast('Enter some categories and words first', 'alert-circle');
            return false;
        }
        var parsed = parseTextInput(text);
        if (!parsed.categories.length || !parsed.words.length) {
            showToast('Could not find any words to sort', 'alert-circle');
            return false;
        }

        state.categories = parsed.categories;
        state.words = parsed.words;
        state.batchInput = text;
        syncInputsFromState();
        updateQuickCount();
        markDirty();

        if (fromQuick && parsed.isPlainText) {
            setStageView('editor');
            showToast('Click or drag words to pick sort items!', 'mouse-pointer-click');
        } else {
            renderInteractiveEditor();
            renderWorksheet();
            setStageView('worksheet');
            showToast('Worksheet updated!', 'circle-check');
        }
        return true;
    }

    function applySidebarBatch() {
        var bi = $('batch-input');
        return buildFromText(bi ? bi.value : state.batchInput, false);
    }

    function addCategoryFromInput() {
        var inp = $('new-category-input');
        if (!inp) return;
        var name = inp.value.trim();
        if (!name) return;
        if (state.categories.length >= 6) {
            showToast('Maximum 6 categories supported', 'alert-circle');
            return;
        }
        if (state.categories.indexOf(name) >= 0) {
            showToast('Category already exists', 'info');
            return;
        }
        state.categories.push(name);
        state.batchInput = serializeCategoriesToBatch(state.categories, state.words);
        inp.value = '';
        syncInputsFromState();
        updateQuickCount();
        markDirty();
        renderInteractiveEditor();
        renderWorksheet();
    }

    function loadStarterPack(packId) {
        var pack = STARTER_PACKS.find(function (p) { return p.id === packId; });
        if (!pack) return;
        buildFromText(pack.batch, false);
    }

    async function loadQuickExample() {
        var exampleText = STARTER_PACKS[0].batch;
        var qi = $('ws-quick-input');
        if (!qi) return;
        var current = qi.value.trim();
        if (current && current !== exampleText.trim()) {
            if (typeof window.showConfirmModal === 'function') {
                var ok = await window.showConfirmModal('This will replace your current text in the Quick box.', {
                    title: 'Load Example Word Sort?',
                    confirmText: 'Load Example',
                    cancelText: 'Cancel',
                    icon: 'sparkles',
                    iconColor: 'orange'
                });
                if (!ok) return;
            }
        }
        qi.value = exampleText;
        buildFromText(exampleText, false);
    }

    function openQuickSetsLibrary() {
        if (!setsLib) {
            showToast('Sets Library is unavailable', 'alert-circle');
            return;
        }
        if (typeof setsLib.openModal === 'function') {
            setsLib.openModal();
        } else {
            var btn = document.querySelector('#sets-library-slot button');
            if (btn) btn.click();
        }
    }

    function openBulkImport() {
        if (!window.KlassKitBulkImport) {
            showToast('Paste List is unavailable', 'alert-circle');
            return;
        }
        var modal = window.KlassKitBulkImport.create({
            id: 'word-sort-printable-bulk',
            title: 'Paste Word Categories',
            subtitle: 'Paste categories and comma-separated words',
            accentColor: 'orange',
            unitLabel: 'category',
            unitLabelPlural: 'categories',
            guideItems: [
                { label: 'Category', syntax: 'Nouns: cat, dog, tree', color: 'blue', desc: 'Up to 6 categories, words separated by commas' },
                { label: 'With Clues', syntax: 'Verbs: run|move fast, eat', color: 'green', desc: 'Add |clue after any word (optional)' }
            ],
            tips: ['One category per line using Category: word1, word2, word3.'],
            placeholder: STARTER_PACKS[0].batch,
            template: STARTER_PACKS[0].batch,
            parse: function (text) {
                var parsed = parseTextInput(text);
                return {
                    items: parsed.categories.map(function (c) { return { name: c }; }),
                    warnings: parsed.categories.length >= 6 ? ['Maximum 6 categories shown on a sheet.'] : []
                };
            },
            onImport: function (text) {
                buildFromText(text, state.uiMode === 'quick');
            }
        });
        if (modal && typeof modal.open === 'function') modal.open();
    }

    // --- Interactive Editor (Click & Drag to Toggle Targets + Clue/Alt Inputs) ---
    function setStageView(view) {
        if (view !== 'editor' && view !== 'worksheet') return;
        state.stageView = view;
        var isEditor = view === 'editor';
        var stageMain = $('stageMain');
        if (stageMain) stageMain.classList.toggle('kk-worksheet-mode', !isEditor);
        if ($('interactive-editor-view')) $('interactive-editor-view').classList.toggle('hidden', !isEditor);
        if ($('worksheet-view')) $('worksheet-view').classList.toggle('hidden', isEditor);
        document.querySelectorAll('#stage-view-switch [data-stage-view]').forEach(function (btn) {
            var on = btn.getAttribute('data-stage-view') === view;
            btn.classList.toggle('is-active', on);
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        if (isEditor) {
            renderInteractiveEditor();
        } else {
            renderWorksheet();
            scheduleFit();
        }
        refreshIcons();
    }

    function getActiveWords() {
        return state.words.filter(function (w) { return w.isBlank !== false; });
    }

    function commitEditorChanges() {
        state.batchInput = serializeCategoriesToBatch(state.categories, state.words);
        syncInputsFromState();
        updateQuickCount();
        markDirty();
        renderWorksheet();
    }

    function updateIeStatus() {
        var el = $('ie-status-text');
        if (!el) return;
        var active = getActiveWords().length;
        el.textContent = active + ' of ' + state.words.length + ' items selected';
    }

    function renderInteractiveEditor() {
        var area = $('interactive-area');
        if (!area) return;
        updateIeStatus();

        if (!state.categories.length || !state.words.length) {
            area.innerHTML = '<div class="ws-ie-card text-center py-10 space-y-2">' +
                '<p class="font-heading font-bold text-base text-ink">No items loaded yet</p>' +
                '<p class="text-xs font-semibold text-ink-muted">Enter categories and words on the left, or click Example to get started.</p>' +
                '</div>';
            return;
        }

        area.innerHTML = state.categories.map(function (cat, catIdx) {
            var catWords = state.words
                .map(function (w, idx) { return { w: w, idx: idx }; })
                .filter(function (entry) { return entry.w.category === cat; });

            var tokensHtml = catWords.map(function (entry) {
                var selected = entry.w.isBlank !== false;
                return '<button type="button" class="ws-ie-word' + (selected ? ' is-selected' : '') + '" data-word-idx="' + entry.idx + '">' +
                    '<span>' + escapeHtml(entry.w.text) + '</span>' +
                    '</button>';
            }).join('');

            var selectedRows = catWords.filter(function (entry) { return entry.w.isBlank !== false; });
            var metaHtml = selectedRows.length
                ? '<div class="ws-ie-meta-list">' + selectedRows.map(function (entry) {
                    return '<div class="ws-ie-meta-row">' +
                        '<span class="ws-ie-meta-word">' + escapeHtml(entry.w.text) + '</span>' +
                        '<input type="text" class="ws-ie-meta-input" data-meta-clue="' + entry.idx + '" value="' + escapeHtml(entry.w.clue || '') + '" placeholder="Clue / hint (optional)..." />' +
                        '<input type="text" class="ws-ie-meta-input" data-meta-alt="' + entry.idx + '" value="' + escapeHtml(entry.w.alt || '') + '" placeholder="Alt / note (optional)..." />' +
                        '</div>';
                }).join('') + '</div>'
                : '';

            return '<div class="ws-ie-card">' +
                '<div class="ws-ie-card-head">' +
                '<input type="text" class="ws-ie-cat-input" data-cat-rename="' + catIdx + '" value="' + escapeHtml(cat) + '" aria-label="Category name" />' +
                '<span class="text-[11px] font-bold text-ink-muted">' + selectedRows.length + '/' + catWords.length + ' active</span>' +
                '</div>' +
                '<div class="ws-ie-tokens">' + tokensHtml + '</div>' +
                metaHtml +
                '</div>';
        }).join('');
    }

    function autoPickItems() {
        if (!state.words.length) return;
        var limit = Math.min(state.words.length, 12);
        var step = state.words.length > 12 ? Math.ceil(state.words.length / 12) : 1;
        var picked = 0;
        state.words.forEach(function (w, idx) {
            var shouldPick = step === 1 ? true : (idx % step === 0 && picked < limit);
            w.isBlank = shouldPick;
            if (shouldPick) picked++;
        });
        commitEditorChanges();
        renderInteractiveEditor();
    }

    function clearAllItems() {
        state.words.forEach(function (w) { w.isBlank = false; });
        commitEditorChanges();
        renderInteractiveEditor();
    }

    function bindInteractiveAreaEvents() {
        var area = $('interactive-area');
        if (!area) return;

        area.addEventListener('pointerdown', function (e) {
            var btn = e.target.closest('[data-word-idx]');
            if (!btn) return;
            e.preventDefault();
            var idx = Number(btn.getAttribute('data-word-idx'));
            var word = state.words[idx];
            if (!word) return;
            var nextBlank = !(word.isBlank !== false);
            word.isBlank = nextBlank;
            dragState = { active: true, targetBlank: nextBlank, changed: true };
            area.classList.add('painting');
            btn.classList.toggle('is-selected', nextBlank);
            updateIeStatus();
        });

        area.addEventListener('pointerover', function (e) {
            if (!dragState.active) return;
            var btn = e.target.closest('[data-word-idx]');
            if (!btn) return;
            var idx = Number(btn.getAttribute('data-word-idx'));
            var word = state.words[idx];
            if (!word || (word.isBlank !== false) === dragState.targetBlank) return;
            word.isBlank = dragState.targetBlank;
            dragState.changed = true;
            btn.classList.toggle('is-selected', dragState.targetBlank);
            updateIeStatus();
        });

        window.addEventListener('pointerup', function () {
            if (!dragState.active) return;
            dragState.active = false;
            area.classList.remove('painting');
            if (dragState.changed) {
                commitEditorChanges();
                renderInteractiveEditor();
            }
        });

        area.addEventListener('input', function (e) {
            var clueIdx = e.target.getAttribute('data-meta-clue');
            if (clueIdx !== null) {
                var w1 = state.words[Number(clueIdx)];
                if (w1) {
                    w1.clue = e.target.value;
                    commitEditorChanges();
                }
                return;
            }
            var altIdx = e.target.getAttribute('data-meta-alt');
            if (altIdx !== null) {
                var w2 = state.words[Number(altIdx)];
                if (w2) {
                    w2.alt = e.target.value;
                    commitEditorChanges();
                }
            }
        });

        area.addEventListener('change', function (e) {
            var catIdx = e.target.getAttribute('data-cat-rename');
            if (catIdx !== null) {
                var idx = Number(catIdx);
                var oldName = state.categories[idx];
                var newName = e.target.value.trim();
                if (!newName || oldName === newName) {
                    e.target.value = oldName || '';
                    return;
                }
                state.categories[idx] = newName;
                state.words.forEach(function (w) {
                    if (w.category === oldName) w.category = newName;
                });
                commitEditorChanges();
                renderInteractiveEditor();
            }
        });
    }

    // --- Sheet Options & Worksheet Rendering ---
    function syncSheetOptionControls() {
        var o = state.sheetOptions;
        if ($('opt-title') && $('opt-title').value !== o.title) $('opt-title').value = o.title;
        if ($('opt-subtitle') && $('opt-subtitle').value !== o.subtitle) $('opt-subtitle').value = o.subtitle;
        if ($('opt-answer-key')) $('opt-answer-key').checked = Boolean(o.showAnswerKey);

        document.querySelectorAll('[data-orientation]').forEach(function (b) {
            var active = b.getAttribute('data-orientation') === o.orientation;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        document.querySelectorAll('[data-blank-style]').forEach(function (b) {
            var active = b.getAttribute('data-blank-style') === o.blankStyle;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        document.querySelectorAll('[data-text-size]').forEach(function (b) {
            var active = b.getAttribute('data-text-size') === o.textSize;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        document.querySelectorAll('[data-clue-mode]').forEach(function (b) {
            var active = b.getAttribute('data-clue-mode') === o.clueMode;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        var showBank = o.clueMode === 'wordbank' || o.clueMode === 'both';
        var isLandscape = o.orientation === 'landscape';
        if ($('q-opt-wordbank')) $('q-opt-wordbank').checked = showBank;
        if ($('q-opt-answer-key')) $('q-opt-answer-key').checked = Boolean(o.showAnswerKey);
        if ($('ws-dock-wordbank')) {
            $('ws-dock-wordbank').classList.toggle('is-active', showBank);
            $('ws-dock-wordbank').setAttribute('aria-pressed', showBank ? 'true' : 'false');
        }
        if ($('ws-dock-orientation')) {
            $('ws-dock-orientation').classList.toggle('is-active', isLandscape);
            $('ws-dock-orientation').setAttribute('aria-pressed', isLandscape ? 'true' : 'false');
        }
        if ($('ws-dock-orientation-label')) {
            $('ws-dock-orientation-label').textContent = isLandscape ? 'Landscape' : 'Portrait';
        }
        if ($('ws-dock-key')) {
            $('ws-dock-key').classList.toggle('is-active', Boolean(o.showAnswerKey));
            $('ws-dock-key').setAttribute('aria-pressed', o.showAnswerKey ? 'true' : 'false');
        }
    }

    function applyPrintPageOrientation(orientation) {
        var isLandscape = orientation === 'landscape';
        var printArea = $('print-area');
        if (printArea) printArea.classList.toggle('is-landscape', isLandscape);
        var styleEl = document.getElementById('ws-print-page-style');
        if (!styleEl) {
            styleEl = document.createElement('style');
            styleEl.id = 'ws-print-page-style';
            document.head.appendChild(styleEl);
        }
        styleEl.textContent = '@media print { @page { size: A4 ' + (isLandscape ? 'landscape' : 'portrait') + '; margin: 10mm; } }';
    }

    function updateSheetPref(key, val) {
        state.sheetOptions[key] = val;
        syncSheetOptionControls();
        markDirty();
        renderWorksheet();
    }

    function setSheetClueMode(mode) {
        updateSheetPref('clueMode', mode);
    }

    function toggleSheetWordBank() {
        var cur = state.sheetOptions.clueMode;
        var hasBank = cur === 'wordbank' || cur === 'both';
        setSheetClueMode(hasBank ? 'none' : 'wordbank');
    }

    function toggleOrientation() {
        var next = state.sheetOptions.orientation === 'landscape' ? 'portrait' : 'landscape';
        updateSheetPref('orientation', next);
    }

    function toggleWorksheetAnswerKey() {
        updateSheetPref('showAnswerKey', !state.sheetOptions.showAnswerKey);
    }

    function deterministicShuffle(list) {
        var arr = list.slice();
        for (var i = arr.length - 1; i > 0; i--) {
            var j = (i * 7 + arr[i].text.length * 3) % (i + 1);
            var tmp = arr[i];
            arr[i] = arr[j];
            arr[j] = tmp;
        }
        return arr;
    }

    function renderWorksheet() {
        var o = state.sheetOptions;
        applyPrintPageOrientation(o.orientation);
        var heading = $('print-heading');
        var subheading = $('print-subheading');
        var badge = $('print-mode-badge');
        var wbEl = $('print-word-bank');
        var catsEl = $('print-categories');
        var cluesEl = $('print-clues-box');

        if (heading) heading.textContent = o.title || 'Word Sort';
        if (subheading) subheading.textContent = o.subtitle || '';
        if (badge) {
            badge.classList.toggle('hidden', !o.showAnswerKey);
            badge.hidden = !o.showAnswerKey;
        }

        var activeWords = getActiveWords();
        var showBank = (o.clueMode === 'wordbank' || o.clueMode === 'both') && activeWords.length > 0;
        var cluesList = activeWords.filter(function (w) { return w.clue && w.clue.trim(); });
        var showClues = (o.clueMode === 'clues' || o.clueMode === 'both') && cluesList.length > 0;

        if (wbEl) {
            wbEl.classList.toggle('hidden', !showBank);
            if (showBank) {
                var mixed = deterministicShuffle(activeWords);
                wbEl.innerHTML = '<div class="ws-print-wb-title">Word Bank (' + mixed.length + ')</div>' +
                    '<div class="ws-print-wb-chips">' +
                    mixed.map(function (w) {
                        return '<span class="ws-print-wb-chip">' + escapeHtml(w.text) + '</span>';
                    }).join('') +
                    '</div>';
            } else {
                wbEl.innerHTML = '';
            }
        }

        if (catsEl) {
            var catCount = state.categories.length;
            var isLandscape = o.orientation === 'landscape';
            var colCls = catCount === 1 ? 'cols-1' : (isLandscape && catCount === 4) ? 'cols-4' : (catCount === 3 || catCount >= 5) ? 'cols-3' : '';
            catsEl.className = 'ws-print-categories size-' + o.textSize + (colCls ? ' ' + colCls : '');

            if (!catCount || !activeWords.length) {
                catsEl.innerHTML = '<div class="ws-print-empty">Add categories &amp; words on the left (or click <strong>Example</strong>) to build your printable Word Sort worksheet.</div>';
            } else {
                catsEl.innerHTML = state.categories.map(function (cat) {
                    var items = activeWords.filter(function (w) { return w.category === cat; });
                    var slotCount = items.length || 1;
                    var slotsHtml = '';
                    for (var i = 0; i < slotCount; i++) {
                        var item = items[i];
                        if (o.showAnswerKey && item) {
                            slotsHtml += '<div class="ws-print-blank is-key">' +
                                '<span>' + escapeHtml(item.text) + '</span>' +
                                (item.alt ? '<span class="ws-print-blank-alt">(' + escapeHtml(item.alt) + ')</span>' : '') +
                                '</div>';
                        } else {
                            slotsHtml += '<div class="ws-print-blank style-' + o.blankStyle + '"></div>';
                        }
                    }
                    return '<div class="ws-print-cat-box">' +
                        '<div class="ws-print-cat-head">' + escapeHtml(cat) + '</div>' +
                        '<div class="ws-print-cat-slots">' + slotsHtml + '</div>' +
                        '</div>';
                }).join('');
            }
        }

        if (cluesEl) {
            cluesEl.classList.toggle('hidden', !showClues);
            if (showClues) {
                cluesEl.innerHTML = '<div class="ws-print-clues-title">Word Clues</div>' +
                    '<div class="ws-print-clues-grid">' +
                    cluesList.map(function (w) {
                        return '<div>• ' + escapeHtml(w.clue) + '</div>';
                    }).join('') +
                    '</div>';
            } else {
                cluesEl.innerHTML = '';
            }
        }

        scheduleFit();
    }

    // --- A4 Viewport Scaling & Print Lifecycle ---
    function scaleWorksheetToFit() {
        fitRaf = 0;
        if (isPrinting) return;
        var printArea = $('print-area');
        var viewport = $('sheet-viewport');
        var host = $('sheet-scaled');
        if (!printArea || !viewport || !host) return;
        if (printArea.parentElement !== host) host.appendChild(printArea);

        var vw = viewport.clientWidth - 24;
        var vh = viewport.clientHeight - 24;
        if (vw <= 0 || vh <= 0) return;

        var w = printArea.offsetWidth || 794;
        var h = printArea.offsetHeight || 1123;
        var scale = Math.min(vw / w, vh / h, 1);
        host.style.transform = 'scale(' + scale.toFixed(4) + ')';
        host.style.width = w + 'px';
        host.style.height = h + 'px';
        viewport.style.setProperty('--sheet-scale', scale.toFixed(4));
    }

    function scheduleFit() {
        if (fitRaf) cancelAnimationFrame(fitRaf);
        fitRaf = requestAnimationFrame(scaleWorksheetToFit);
    }

    function mountWorksheetViewport() {
        var printArea = $('print-area');
        var viewport = $('sheet-viewport');
        var host = $('sheet-scaled');
        if (!printArea || !viewport || !host) return;
        host.appendChild(printArea);
        scheduleFit();

        if (window.ResizeObserver) {
            var ro = new ResizeObserver(scheduleFit);
            ro.observe(viewport);
        } else {
            window.addEventListener('resize', scheduleFit);
        }
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(scheduleFit);
        }
        window.addEventListener('load', scheduleFit);
        window.addEventListener('beforeprint', function () {
            isPrinting = true;
            printArea.classList.remove('hidden');
            if (printArea.parentElement !== document.body) document.body.appendChild(printArea);
        });
        window.addEventListener('afterprint', function () {
            isPrinting = false;
            printArea.classList.add('hidden');
            host.appendChild(printArea);
            scheduleFit();
        });
    }

    // --- Theme Toggle ---
    function syncThemeIcon() {
        var isDark = document.documentElement.classList.contains('dark');
        setSlotIcon('themeToggleIconSlot', isDark ? 'sun' : 'moon', 'w-5 h-5');
    }

    function toggleDarkMode() {
        var isDark = document.documentElement.classList.toggle('dark');
        try {
            localStorage.setItem(LS_KEY_THEME, isDark ? 'dark' : 'light');
        } catch (e) { /* ignore */ }
        syncThemeIcon();
    }

    // --- Render Starter Packs ---
    function renderStarterPacks() {
        var container = $('starter-packs-pills');
        if (!container) return;
        container.innerHTML = STARTER_PACKS.map(function (pack) {
            return '<button type="button" onclick="App.loadStarterPack(\'' + pack.id + '\')" ' +
                'class="px-2.5 py-1 rounded-xl bg-surface-muted hover:bg-orange hover:text-on-orange border-2 border-line text-[11px] font-bold transition-colors">' +
                escapeHtml(pack.label) +
                '</button>';
        }).join('');
    }

    // --- Initialization ---
    async function init() {
        renderStarterPacks();
        syncThemeIcon();
        mountWorksheetViewport();
        bindInteractiveAreaEvents();

        var savedMode = 'quick';
        try {
            savedMode = localStorage.getItem(LS_KEY_MODE) || 'quick';
        } catch (e) { /* ignore */ }
        applyUiMode(savedMode);

        var qi = $('ws-quick-input');
        if (qi) {
            qi.addEventListener('input', function () {
                state.batchInput = qi.value;
                updateQuickCount();
                markDirty();
            });
            qi.addEventListener('keydown', function (e) {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    buildFromText(qi.value, true);
                }
            });
        }

        var bi = $('batch-input');
        if (bi) {
            bi.addEventListener('input', function () {
                state.batchInput = bi.value;
                updateQuickCount();
                markDirty();
            });
        }

        if ($('ws-quick-build-btn')) {
            $('ws-quick-build-btn').addEventListener('click', function () {
                buildFromText(qi ? qi.value : state.batchInput, true);
            });
        }

        if ($('ws-quick-collapse-btn')) {
            $('ws-quick-collapse-btn').addEventListener('click', function () {
                state.quickCollapsed = true;
                applyUiMode('quick');
            });
        }

        setsLib = createSetsLibrary();
        if (setsLib) {
            var boot = setsLib.initLocal();
            await setsLib.runLegacyImport();
            if (boot && boot.workspace) {
                applyWorkspace(boot.workspace, { source: 'init' });
            }
            setsLib.renderBar();
        }

        if (typeof window.requireAuth === 'function') {
            await window.requireAuth();
        }

        if (setsLib) {
            await setsLib.syncFromCloud();
        }

        syncSheetOptionControls();
        renderWorksheet();
        refreshIcons();
    }

    window.App = {
        setUiMode: setUiMode,
        toggleControlPanel: toggleControlPanel,
        openQuickEditor: openQuickEditor,
        toggleDockQuickCustom: toggleDockQuickCustom,
        setStudioTab: setStudioTab,
        setStageView: setStageView,
        applySidebarBatch: applySidebarBatch,
        addCategoryFromInput: addCategoryFromInput,
        loadStarterPack: loadStarterPack,
        loadQuickExample: loadQuickExample,
        openQuickSetsLibrary: openQuickSetsLibrary,
        openBulkImport: openBulkImport,
        autoPickItems: autoPickItems,
        clearAllItems: clearAllItems,
        updateSheetPref: updateSheetPref,
        setSheetClueMode: setSheetClueMode,
        toggleSheetWordBank: toggleSheetWordBank,
        toggleOrientation: toggleOrientation,
        toggleWorksheetAnswerKey: toggleWorksheetAnswerKey,
        toggleDarkMode: toggleDarkMode,
        importJSON: function (ev) {
            if (setsLib && typeof setsLib.importJSON === 'function') setsLib.importJSON(ev);
        }
    };

    document.addEventListener('DOMContentLoaded', init);
})();
