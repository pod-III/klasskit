(function () {
    'use strict';

    var UI_MODE_KEY = 'kk_fixem_printable_ui_mode';
    var PREFS_KEY = 'kk_fixem_printable_prefs_v1';
    var PRESETS_URL = '../../games/fixem/presets.json';

    var VALID_LEVELS = ['A1', 'A2', 'B1', 'B1+', 'B2', 'B2+', 'C1', 'C2'];

    var PRESET_META = [
        { key: 'a1_english', label: 'A1 Starter' },
        { key: 'a2_english', label: 'A2 Elementary' },
        { key: 'b1_english', label: 'B1 Mastery' },
        { key: 'b1plus_english', label: 'B1+ Upper' },
        { key: 'b2_english', label: 'B2 Advanced' },
        { key: 'b2plus_english', label: 'B2+ Proficient' }
    ];

    var FALLBACK_PASSAGES = [
        {
            id: 'p_default_1',
            title: 'My Daily Routine',
            level: 'A1',
            text: 'Every day, I gets up at 7:00 AM. I eats breakfast with my family. My brother like milk, but I prefers coffee. After breakfast, we goes to school by bus. The school are big and fun.',
            errors: [
                { errorText: 'gets up', correction: 'get up', explanation: 'Incorrect third-person -s on a first-person pronoun.' },
                { errorText: 'eats', correction: 'eat', explanation: 'Same subject-verb agreement issue.' },
                { errorText: 'like', correction: 'likes', explanation: 'Missing the third-person -s for "he".' },
                { errorText: 'prefers', correction: 'prefer', explanation: 'Incorrect -s on first-person.' },
                { errorText: 'goes', correction: 'go', explanation: 'Incorrect third-person plural form.' },
                { errorText: 'are', correction: 'is', explanation: 'The school is singular.' }
            ]
        }
    ];

    var DEFAULT_SHEET_TITLE = 'Fix-Em: Grammar Detective';
    var DEFAULT_SHEET_SUBTITLE = 'Find the grammar mistakes in each passage and write the correct form.';

    var state = {
        setName: 'A1 English Starter',
        passages: [],
        editorPassages: [],
        presets: {},
        uiMode: 'quick',
        stageView: 'worksheet',
        studioTab: 'passages',
        quickCollapsed: false,
        sheetPrefs: {
            title: '',
            subtitle: '',
            orientation: 'portrait',
            errorStyle: 'natural',
            textSize: 'standard',
            showErrorCount: true,
            showLines: true,
            showClues: false,
            answerKey: false
        }
    };

    var RE_TOKEN = /(\s+|[\w'’-]+|[^\s\w'’-]+)/g;
    var RE_SPACE = /^\s+$/;
    var RE_WORD = /^[\w'’-]+$/;
    var RE_NEWLINE = /\n/g;
    var RE_INLINE_TAG = /\[([^\[\]]+)\]/g;
    var RE_HAS_INLINE_TAG = /\[[^\[\]]+\]/;

    var setsLib = null;
    var bulkModal = null;
    var isHydrating = false;
    var editorDirty = false;
    var confirmActionCallback = null;
    var toastTimer = null;
    var fitRaf = null;
    var isPrinting = false;
    var sheetEls = null;
    var pageStyleEl = null;
    var orientButtons = null;

    function $(id) {
        return document.getElementById(id);
    }

    function debounce(fn, wait) {
        var timer = null;
        return function () {
            var ctx = this;
            var args = arguments;
            if (timer) clearTimeout(timer);
            timer = setTimeout(function () {
                timer = null;
                fn.apply(ctx, args);
            }, wait);
        };
    }

    function clonePassages(list) {
        return (list || []).map(function (p) {
            return {
                id: p.id,
                title: p.title,
                level: p.level,
                text: p.text,
                errors: (p.errors || []).map(function (e) {
                    return {
                        errorText: e.errorText,
                        correction: e.correction,
                        explanation: e.explanation
                    };
                })
            };
        });
    }

    function escapeHTML(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function refreshIcons(rootEl) {
        if (!window.lucide || typeof window.lucide.createIcons !== 'function') return;
        try {
            window.lucide.createIcons(rootEl ? { root: rootEl } : undefined);
        } catch (e) {
            window.lucide.createIcons();
        }
    }

    function showToast(msg, iconName) {
        var banner = $('toastBanner');
        var text = $('toastText');
        var slot = $('toastIconSlot');
        if (!banner || !text) return;
        text.textContent = msg;
        if (slot) {
            slot.innerHTML = '<i data-lucide="' + escapeHTML(iconName || 'info') + '" class="w-4 h-4 text-orange-ink"></i>';
            refreshIcons(slot);
        }
        banner.classList.add('show');
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
            banner.classList.remove('show');
        }, 2600);
    }

    function openConfirm(title, message, confirmLabel, onConfirm) {
        var modal = $('confirmModal');
        if (!modal) {
            if (typeof onConfirm === 'function') onConfirm();
            return;
        }
        if ($('confirmTitle')) $('confirmTitle').textContent = title || 'Confirm';
        if ($('confirmMessage')) $('confirmMessage').textContent = message || 'Are you sure?';
        if ($('confirmActionBtn')) $('confirmActionBtn').textContent = confirmLabel || 'Confirm';
        confirmActionCallback = onConfirm;
        modal.classList.add('open');
    }

    function cancelConfirm() {
        var modal = $('confirmModal');
        if (modal) modal.classList.remove('open');
        confirmActionCallback = null;
    }

    function executeConfirm() {
        var cb = confirmActionCallback;
        cancelConfirm();
        if (typeof cb === 'function') cb();
    }

    // --- Theme ---
    function syncThemeIcon() {
        var isDark = document.documentElement.classList.contains('dark');
        var slot = $('themeToggleIconSlot');
        if (slot) {
            slot.innerHTML = '<i data-lucide="' + (isDark ? 'sun' : 'moon') + '" class="w-5 h-5"></i>';
            refreshIcons(slot);
        }
    }

    function toggleDarkMode() {
        var isDark = document.documentElement.classList.toggle('dark');
        try { localStorage.setItem('theme_hub', JSON.stringify(isDark ? 'dark' : 'light')); } catch (e) { /* ignore */ }
        syncThemeIcon();
    }

    // --- Passage Normalization & Parsing ---
    function makeDefaultPassage() {
        return {
            id: 'p_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
            title: '',
            level: 'A1',
            text: '',
            errors: []
        };
    }

    function normalizePassage(p, idx) {
        if (!p || typeof p !== 'object') return null;
        var text = typeof p.text === 'string' ? p.text : '';
        var errors = Array.isArray(p.errors)
            ? p.errors
                .filter(function (e) { return e && typeof e === 'object'; })
                .map(function (e) {
                    return {
                        errorText: String(e.errorText || '').trim(),
                        correction: String(e.correction || '').trim(),
                        explanation: String(e.explanation || '').trim()
                    };
                })
                .filter(function (e) { return e.errorText || e.correction; })
            : [];
        return {
            id: p.id || ('p_' + Date.now() + '_' + (idx || 0)),
            title: String(p.title || ''),
            level: VALID_LEVELS.indexOf(p.level) >= 0 ? p.level : 'A1',
            text: text,
            errors: errors
        };
    }

    function isPassageValid(p) {
        return Boolean(
            p &&
            typeof p.text === 'string' &&
            p.text.trim() &&
            Array.isArray(p.errors) &&
            p.errors.some(function (e) { return e.errorText && e.errorText.trim(); })
        );
    }

    function countValidErrors(passages) {
        var total = 0;
        var list = passages || [];
        for (var i = 0; i < list.length; i++) {
            var errs = list[i] && list[i].errors;
            if (!Array.isArray(errs)) continue;
            for (var j = 0; j < errs.length; j++) {
                if (errs[j] && errs[j].errorText && errs[j].errorText.trim()) total++;
            }
        }
        return total;
    }

    function isErrorInPassage(passageText, errorText) {
        if (!passageText || !errorText || !errorText.trim()) return null;
        return passageText.toLowerCase().indexOf(errorText.trim().toLowerCase()) >= 0;
    }

    function parseQuickOrBulkText(rawText) {
        var normalized = String(rawText || '').replace(/\r\n?/g, '\n');
        var blocks = normalized.split(/\n(?:\s*---+\s*\n|\s*\n+)/);
        var passages = [];
        var warnings = [];
        var hasExplicitMarkers = false;

        for (var b = 0; b < blocks.length; b++) {
            var block = blocks[b];
            var lines = block
                .split('\n')
                .map(function (l) { return l.trim(); })
                .filter(function (l) { return l && !l.startsWith('//') && !(l.startsWith('#') && !l.startsWith('##')); });
            if (lines.length === 0) continue;

            var title = '';
            var level = 'A1';
            var passageText = '';
            var errors = [];
            var currentError = null;

            for (var i = 0; i < lines.length; i++) {
                var line = lines[i];
                if (line.startsWith('##')) {
                    title = line.slice(2).trim();
                    continue;
                }
                if (line.startsWith('@')) {
                    var lvl = line.slice(1).trim().toUpperCase();
                    if (VALID_LEVELS.indexOf(lvl) >= 0) level = lvl;
                    else warnings.push('Passage ' + (passages.length + 1) + ': Unknown level "@' + lvl + '" — defaulted to A1.');
                    continue;
                }
                if (line.startsWith('>')) {
                    hasExplicitMarkers = true;
                    var expl = line.slice(1).trim();
                    if (currentError) currentError.explanation = expl;
                    continue;
                }
                if (line.startsWith('-')) {
                    hasExplicitMarkers = true;
                    var rest = line.slice(1).trim();
                    var eqIdx = rest.indexOf('=');
                    var errText = eqIdx >= 0 ? rest.slice(0, eqIdx).trim() : rest;
                    var corr = eqIdx >= 0 ? rest.slice(eqIdx + 1).trim() : '';
                    currentError = { errorText: errText, correction: corr, explanation: '' };
                    errors.push(currentError);
                    continue;
                }
                if (line.startsWith('=')) {
                    hasExplicitMarkers = true;
                    var corrOnly = line.slice(1).trim();
                    if (currentError && !currentError.correction) currentError.correction = corrOnly;
                    continue;
                }
                passageText += (passageText ? ' ' : '') + line;
            }

            if (!passageText && errors.length === 0 && !title) continue;
            if (!passageText) {
                warnings.push('Passage ' + (passages.length + 1) + ': No passage text found — skipped.');
                continue;
            }

            // Support inline [wrong=right|note] or [wrong|right] syntax
            if (RE_HAS_INLINE_TAG.test(passageText)) {
                hasExplicitMarkers = true;
                RE_INLINE_TAG.lastIndex = 0;
                passageText = passageText.replace(RE_INLINE_TAG, function (_, inner) {
                    var pipeIdx = inner.indexOf('|');
                    var mainPart = pipeIdx >= 0 ? inner.slice(0, pipeIdx).trim() : inner.trim();
                    var notePart = pipeIdx >= 0 ? inner.slice(pipeIdx + 1).trim() : '';
                    var eqIdx2 = mainPart.indexOf('=');
                    var errWord = eqIdx2 >= 0 ? mainPart.slice(0, eqIdx2).trim() : mainPart;
                    var corrWord = eqIdx2 >= 0 ? mainPart.slice(eqIdx2 + 1).trim() : '';
                    if (errWord) {
                        errors.push({ errorText: errWord, correction: corrWord, explanation: notePart });
                    }
                    return errWord;
                });
            }

            passages.push({
                id: 'p_imp_' + Date.now() + '_' + passages.length,
                title: title || ('Passage ' + (passages.length + 1)),
                level: level,
                text: passageText,
                errors: errors
            });
        }

        var levelTones = (window.KlassKitBulkImport && window.KlassKitBulkImport.LEVEL_TONES) || {};
        var badges = passages.map(function (p) {
            var cnt = p.errors.filter(function (e) { return e.errorText.trim(); }).length;
            return {
                tag: p.level,
                label: p.title,
                meta: cnt + 'E',
                tone: levelTones[p.level] || 'orange',
                title: p.title
            };
        });

        return {
            items: passages,
            passages: passages,
            warnings: warnings,
            badges: badges,
            hasExplicitMarkers: hasExplicitMarkers
        };
    }

    function passagesToQuickText(passages) {
        return (passages || []).map(function (p) {
            var out = [];
            if (p.title && p.title.trim()) out.push('## ' + p.title.trim());
            if (p.level && p.level !== 'A1') out.push('@' + p.level);
            if (p.text && p.text.trim()) out.push(p.text.trim());
            (p.errors || []).forEach(function (e) {
                if (!e.errorText || !e.errorText.trim()) return;
                out.push('- ' + e.errorText.trim() + (e.correction ? ' = ' + e.correction.trim() : ' = '));
                if (e.explanation && e.explanation.trim()) {
                    out.push('> ' + e.explanation.trim());
                }
            });
            return out.join('\n');
        }).join('\n---\n');
    }

    function syncQuickInputFromPassages() {
        var input = $('ws-quick-input');
        if (input && document.activeElement !== input) {
            input.value = passagesToQuickText(state.passages);
        }
        updateQuickCountLabel();
    }

    function updateQuickCountLabel() {
        var el = $('ws-quick-count');
        if (!el) return;
        var input = $('ws-quick-input');
        var raw = input ? input.value : '';
        var parsed = parseQuickOrBulkText(raw);
        var pCount = parsed.passages.length;
        var eCount = countValidErrors(parsed.passages);
        el.textContent = pCount + ' passage' + (pCount === 1 ? '' : 's') + ' · ' + eCount + ' error' + (eCount === 1 ? '' : 's');
    }

    // --- Tokenization & Error Span Matching ---
    function tokenizePassageText(text) {
        var tokens = [];
        RE_TOKEN.lastIndex = 0;
        var m;
        var str = String(text || '');
        while ((m = RE_TOKEN.exec(str)) !== null) {
            var val = m[0];
            var type = RE_SPACE.test(val) ? 'space' : (RE_WORD.test(val) ? 'word' : 'punct');
            tokens.push({
                index: tokens.length,
                type: type,
                text: val,
                start: m.index,
                end: m.index + val.length
            });
        }
        return tokens;
    }

    function findErrorSpansInText(text, errors) {
        var spans = [];
        var lowerText = String(text || '').toLowerCase();
        var usedRanges = [];

        (errors || []).forEach(function (err, eIdx) {
            if (!err || !err.errorText || !err.errorText.trim()) return;
            var needle = err.errorText.trim().toLowerCase();
            var searchFrom = 0;
            while (searchFrom < lowerText.length) {
                var idx = lowerText.indexOf(needle, searchFrom);
                if (idx < 0) break;
                var end = idx + needle.length;
                var overlaps = usedRanges.some(function (r) {
                    return !(end <= r.start || idx >= r.end);
                });
                if (!overlaps) {
                    usedRanges.push({ start: idx, end: end });
                    spans.push({
                        start: idx,
                        end: end,
                        errorIndex: eIdx,
                        error: err
                    });
                    break;
                }
                searchFrom = idx + 1;
            }
        });

        spans.sort(function (a, b) { return a.start - b.start; });
        return spans;
    }

    // --- Persistence & Shared KlassKitSets ---
    function getFixEmWorkspace() {
        return {
            name: state.setName || 'Untitled Grammar Set',
            passages: Array.isArray(state.passages) ? state.passages : [],
            updatedAt: Date.now()
        };
    }

    function applyPassages(rawPassages, opts) {
        var normalized = (rawPassages || []).map(normalizePassage).filter(Boolean);
        state.passages = normalized.length > 0 ? normalized : [makeDefaultPassage()];
        state.editorPassages = clonePassages(state.passages);
        editorDirty = false;
        if (!opts || opts.dirty !== false) markWorkspaceDirty();
        if (!opts || opts.syncQuick !== false) syncQuickInputFromPassages();
        renderEditorList();
        renderInteractiveEditor();
        renderWorksheet();
    }

    async function applyFixEmWorkspace(ws, ctx) {
        isHydrating = true;
        try {
            var src = ws && typeof ws === 'object' ? ws : {};
            state.setName = (ctx && ctx.record && ctx.record.title) || src.name || src.title || 'New Grammar Set';
            var rawPassages = Array.isArray(src.passages) && src.passages.length > 0
                ? src.passages
                : FALLBACK_PASSAGES;
            applyPassages(rawPassages, { dirty: false });
        } finally {
            isHydrating = false;
        }
    }

    function markWorkspaceDirty() {
        if (!isHydrating && setsLib) setsLib.markDirty();
    }

    function saveSheetPrefs() {
        try {
            localStorage.setItem(PREFS_KEY, JSON.stringify(state.sheetPrefs));
        } catch (e) { /* ignore */ }
    }

    function resetSheetHeader(titleVal, subtitleVal) {
        state.sheetPrefs.title = typeof titleVal === 'string' ? titleVal : '';
        state.sheetPrefs.subtitle = typeof subtitleVal === 'string' ? subtitleVal : '';
        saveSheetPrefs();
        syncSheetPrefInputs();
    }

    function applyPrintOrientation() {
        var isLandscape = state.sheetPrefs.orientation === 'landscape';
        var printArea = (sheetEls && sheetEls.printArea) || $('print-area');
        if (printArea) printArea.classList.toggle('is-landscape', isLandscape);

        if (!pageStyleEl) {
            pageStyleEl = $('kk-print-page-style');
            if (!pageStyleEl) {
                pageStyleEl = document.createElement('style');
                pageStyleEl.id = 'kk-print-page-style';
                document.head.appendChild(pageStyleEl);
            }
        }
        pageStyleEl.textContent = '@page { size: A4 ' + (isLandscape ? 'landscape' : 'portrait') + '; margin: 10mm; }';
    }

    function loadSheetPrefs() {
        try {
            var raw = localStorage.getItem(PREFS_KEY);
            if (!raw) return;
            var parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                Object.assign(state.sheetPrefs, parsed);
                state.sheetPrefs.orientation = parsed.orientation === 'landscape' ? 'landscape' : 'portrait';
                if (typeof state.sheetPrefs.title !== 'string') state.sheetPrefs.title = '';
                if (typeof state.sheetPrefs.subtitle !== 'string') state.sheetPrefs.subtitle = '';
            }
        } catch (e) { /* ignore */ }
    }

    function syncSheetPrefInputs() {
        var sp = state.sheetPrefs;
        var titleEl = $('sheetTitleInput');
        var subtitleEl = $('sheetSubtitleInput');
        var errStyleEl = $('sheetErrorStyle');
        var textSizeEl = $('sheetTextSize');
        var countEl = $('sheetCountToggle');
        var linesEl = $('sheetLinesToggle');
        var cluesEl = $('sheetCluesToggle');
        var keyEl = $('sheetAnswerKeyToggle');
        var clueModeEl = $('sheetClueMode');
        var dockLines = $('ws-dock-lines');
        var dockClues = $('ws-dock-clues');
        var dockKey = $('ws-dock-key');
        var dockOrient = $('ws-dock-orientation');
        var dockOrientLabel = $('ws-dock-orientation-label');

        if (titleEl && titleEl.value !== (sp.title || '')) titleEl.value = sp.title || '';
        if (subtitleEl && subtitleEl.value !== (sp.subtitle || '')) subtitleEl.value = sp.subtitle || '';
        if (errStyleEl) errStyleEl.value = sp.errorStyle || 'natural';
        if (textSizeEl) textSizeEl.value = sp.textSize || 'standard';
        if (countEl) countEl.checked = Boolean(sp.showErrorCount);
        if (linesEl) linesEl.checked = Boolean(sp.showLines);
        if (cluesEl) cluesEl.checked = Boolean(sp.showClues);
        if (keyEl) keyEl.checked = Boolean(sp.answerKey);

        if (clueModeEl) {
            var mode = 'none';
            if (sp.showLines && sp.showClues) mode = 'both';
            else if (sp.showLines) mode = 'lines';
            else if (sp.showClues) mode = 'clues';
            clueModeEl.value = mode;
        }

        if (dockLines) {
            dockLines.classList.toggle('is-active', Boolean(sp.showLines));
            dockLines.setAttribute('aria-pressed', sp.showLines ? 'true' : 'false');
        }
        if (dockClues) {
            dockClues.classList.toggle('is-active', Boolean(sp.showClues));
            dockClues.setAttribute('aria-pressed', sp.showClues ? 'true' : 'false');
        }
        if (dockKey) {
            dockKey.classList.toggle('is-active', Boolean(sp.answerKey));
            dockKey.setAttribute('aria-pressed', sp.answerKey ? 'true' : 'false');
        }

        var isLandscape = sp.orientation === 'landscape';
        if (dockOrient) {
            dockOrient.classList.toggle('is-active', isLandscape);
            dockOrient.setAttribute('aria-pressed', isLandscape ? 'true' : 'false');
        }
        if (dockOrientLabel) {
            dockOrientLabel.textContent = isLandscape ? 'Landscape' : 'Portrait';
        }
        if (!orientButtons) {
            orientButtons = document.querySelectorAll('[data-orientation]');
        }
        for (var i = 0; i < orientButtons.length; i++) {
            var btn = orientButtons[i];
            var on = btn.getAttribute('data-orientation') === (isLandscape ? 'landscape' : 'portrait');
            btn.classList.toggle('is-active', on);
            btn.classList.toggle('active', on);
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        }

        var size = sp.textSize || 'standard';
        document.querySelectorAll('[data-size-btn]').forEach(function (btn) {
            var match = btn.getAttribute('data-size-btn') === size;
            btn.classList.toggle('active', match);
            btn.setAttribute('aria-pressed', match ? 'true' : 'false');
        });

        var errStyle = sp.errorStyle || 'natural';
        document.querySelectorAll('[data-error-style-btn]').forEach(function (btn) {
            var match = btn.getAttribute('data-error-style-btn') === errStyle;
            btn.classList.toggle('active', match);
            btn.setAttribute('aria-pressed', match ? 'true' : 'false');
        });

        if ($('q-toggle-lines')) $('q-toggle-lines').checked = Boolean(sp.showLines);
        if ($('q-toggle-clues')) $('q-toggle-clues').checked = Boolean(sp.showClues);
        if ($('q-toggle-key')) $('q-toggle-key').checked = Boolean(sp.answerKey);

        var customKeyBtn = $('fx-custom-key-btn');
        if (customKeyBtn) {
            customKeyBtn.classList.toggle('is-active', Boolean(sp.answerKey));
            customKeyBtn.setAttribute('aria-pressed', sp.answerKey ? 'true' : 'false');
        }
    }

    function initSetsLibrary() {
        if (!window.KlassKitSets || typeof window.KlassKitSets.create !== 'function') return false;

        setsLib = window.KlassKitSets.create({
            id: 'fix-em',
            appId: 'fix-em',
            title: 'Saved Grammar Sets',
            accentColor: 'orange',
            unitLabel: 'grammar set',
            unitLabelPlural: 'grammar sets',
            untitledLabel: 'Untitled Grammar Set',
            unsavedSessionLabel: 'Unsaved Grammar Set',
            mountBar: '#sets-library-slot',
            inlineLibrary: false,
            enableCtrlS: true,
            storageKey: 'kk_fix_em_ws',
            libraryKey: 'kk_fix_em_sets',
            metaKey: 'kk_fix_em_meta',
            cloudToolKey: 'fix_em',
            useToolSetsTable: true,
            getWorkspace: getFixEmWorkspace,
            serializeSet: function (ws, title) {
                return {
                    name: title,
                    passages: Array.isArray(ws.passages) ? ws.passages : [],
                    timestamp: Date.now()
                };
            },
            deserializeSet: function (rec) {
                return {
                    name: rec.title || rec.name || 'Untitled Grammar Set',
                    passages: Array.isArray(rec.passages) && rec.passages.length > 0
                        ? rec.passages
                        : [makeDefaultPassage()]
                };
            },
            getSetMeta: function (s) {
                var cnt = Array.isArray(s.passages) ? s.passages.filter(isPassageValid).length : 0;
                return cnt + ' passage' + (cnt === 1 ? '' : 's');
            },
            isWorkspacePristine: function (ws) {
                return !Array.isArray(ws && ws.passages) || ws.passages.every(function (p) {
                    return !(p.title && p.title.trim()) && !(p.text && p.text.trim());
                });
            },
            applyWorkspace: applyFixEmWorkspace,
            createBlankWorkspace: async function () {
                isHydrating = true;
                try {
                    state.setName = 'New Grammar Set';
                    resetSheetHeader('', '');
                    applyPassages([makeDefaultPassage()], { dirty: false });
                    var qInput = $('ws-quick-input');
                    if (qInput) qInput.value = '';
                    updateQuickCountLabel();
                } finally {
                    isHydrating = false;
                }
            },
            onStateChange: function (st) {
                if (st && st.currentId !== null && st.currentTitle) {
                    state.setName = st.currentTitle;
                }
            },
            legacyImport: async function () {
                var rawLegacyCol = localStorage.getItem('fix_em_collections');
                var legacyId = localStorage.getItem('fix_em_last_id');
                var rawProg = localStorage.getItem('prog_fix_em');

                var importedSets = [];
                var workspace = null;
                var activeId = null;

                function ingestCollections(cols, lastId) {
                    if (!Array.isArray(cols)) return;
                    cols.forEach(function (c) {
                        if (!c || typeof c !== 'object') return;
                        importedSets.push({
                            id: c.id || ('fixem_' + importedSets.length),
                            title: c.name || 'Untitled Grammar Set',
                            name: c.name || 'Untitled Grammar Set',
                            passages: Array.isArray(c.passages) ? c.passages : [],
                            createdAt: c.timestamp || Date.now(),
                            updated: c.timestamp || Date.now(),
                            updatedAt: c.timestamp || Date.now(),
                            timestamp: c.timestamp || Date.now()
                        });
                    });
                    if (lastId) activeId = lastId;
                    var active = cols.find(function (c) { return String(c.id) === String(lastId); }) || cols[0];
                    if (active && !workspace) {
                        workspace = {
                            name: active.name || 'Untitled Grammar Set',
                            passages: active.passages || [],
                            updatedAt: active.timestamp || Date.now()
                        };
                    }
                }

                if (rawProg) {
                    try {
                        var p = JSON.parse(rawProg);
                        ingestCollections(p && p.collections, p && p.lastId);
                    } catch (e) { /* ignore */ }
                }
                if (rawLegacyCol) {
                    try {
                        ingestCollections(JSON.parse(rawLegacyCol), legacyId);
                    } catch (e) { /* ignore */ }
                }
                return { sets: importedSets, workspace: workspace, activeId: activeId };
            },
            parseCloudPayload: function (raw) {
                if (!raw || typeof raw !== 'object') return {};
                if (Array.isArray(raw.sets) || raw.workspace) {
                    return {
                        workspace: raw.workspace,
                        sets: Array.isArray(raw.sets) ? raw.sets : [],
                        meta: raw.meta,
                        deletedIds: raw.deletedIds
                    };
                }
                if (Array.isArray(raw.collections)) {
                    var mappedSets = raw.collections.map(function (c, idx) {
                        return {
                            id: c.id || ('cloud_fixem_' + idx),
                            title: c.name || c.title || 'Untitled Grammar Set',
                            name: c.name || c.title || 'Untitled Grammar Set',
                            passages: Array.isArray(c.passages) ? c.passages : [],
                            createdAt: c.timestamp || Date.now(),
                            updated: c.timestamp || raw.updatedAt || Date.now(),
                            updatedAt: c.timestamp || raw.updatedAt || Date.now(),
                            timestamp: c.timestamp || Date.now()
                        };
                    });
                    var active = raw.collections.find(function (c) { return String(c.id) === String(raw.lastId); }) || raw.collections[0];
                    return {
                        sets: mappedSets,
                        workspace: active ? { name: active.name || 'Untitled Grammar Set', passages: active.passages || [], updatedAt: raw.updatedAt || 0 } : null,
                        meta: raw.lastId ? { id: raw.lastId } : undefined,
                        deletedIds: raw.deletedIds
                    };
                }
                return {};
            },
            buildCloudPayload: function (arg) {
                if (arg.useToolSetsTable) {
                    return {
                        workspace: arg.workspace,
                        meta: arg.meta,
                        deletedIds: arg.deletedIds,
                        lastId: (arg.meta && arg.meta.id) || null,
                        updatedAt: Date.now()
                    };
                }
                return {
                    workspace: arg.workspace,
                    sets: arg.sets,
                    meta: arg.meta,
                    deletedIds: arg.deletedIds,
                    lastId: (arg.meta && arg.meta.id) || null,
                    updatedAt: Date.now()
                };
            },
            onToast: function (msg) { showToast(msg, 'bookmark-check'); }
        });

        return Boolean(setsLib);
    }

    // --- Scaled A4 Worksheet Viewport ---
    function scheduleFit() {
        if (isPrinting) return;
        if (fitRaf) cancelAnimationFrame(fitRaf);
        fitRaf = requestAnimationFrame(fitWorksheet);
    }

    function fitWorksheet() {
        fitRaf = null;
        if (isPrinting) return;
        var els = sheetEls || {
            viewport: $('sheet-viewport'),
            scaled: $('sheet-scaled'),
            printArea: $('print-area')
        };
        var viewport = els.viewport;
        var scaled = els.scaled;
        var printArea = els.printArea;
        if (!viewport || !scaled || !printArea) return;
        if (printArea.parentElement !== scaled) {
            scaled.appendChild(printArea);
        }
        printArea.classList.remove('hidden');

        var padX = 24;
        var padY = 84;
        try {
            var cs = window.getComputedStyle(viewport);
            padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
            padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
        } catch (e) { /* ignore */ }

        var vw = viewport.clientWidth - padX - 24;
        var vh = viewport.clientHeight - padY - 24;
        if (vw <= 0 || vh <= 0) return;

        var isLandscape = state.sheetPrefs.orientation === 'landscape';
        var sheetW = printArea.offsetWidth || (isLandscape ? 1123 : 794);
        var sheetH = printArea.offsetHeight || printArea.scrollHeight || (isLandscape ? 794 : 1123);
        var scale = Math.min(1, vw / sheetW, vh / sheetH);
        if (!isFinite(scale) || scale <= 0) scale = 0.25;
        scaled.style.width = sheetW + 'px';
        scaled.style.height = sheetH + 'px';
        scaled.style.transform = 'scale(' + scale.toFixed(4) + ')';
        scaled.style.transformOrigin = 'center center';
        viewport.style.setProperty('--sheet-scale', scale.toFixed(4));
    }

    function initWorksheetScaler() {
        var viewport = $('sheet-viewport');
        var scaled = $('sheet-scaled');
        var printArea = $('print-area');
        if (!viewport || !scaled || !printArea) return;
        sheetEls = { viewport: viewport, scaled: scaled, printArea: printArea };

        scaled.appendChild(printArea);
        window.__kkWorksheetView = { fit: scheduleFit };

        if (typeof ResizeObserver !== 'undefined') {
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
            if (printArea.parentElement !== document.body) {
                document.body.appendChild(printArea);
            }
        });
        window.addEventListener('afterprint', function () {
            isPrinting = false;
            printArea.classList.add('hidden');
            scaled.appendChild(printArea);
            scheduleFit();
        });
    }

    // --- Direct Interactive Word-Click Editor ---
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
    }

    function commitStageErrorEdits() {
        state.editorPassages = clonePassages(state.passages);
        markWorkspaceDirty();
        syncQuickInputFromPassages();
        renderEditorList();
        renderWorksheet();
    }

    var debouncedCommitStageEdits = debounce(commitStageErrorEdits, 150);

    function toggleWordError(pIdx, wordText, makeError) {
        var p = state.passages[pIdx];
        if (!p || !wordText) return false;
        if (!Array.isArray(p.errors)) p.errors = [];
        var lower = wordText.toLowerCase();
        var existingIdx = p.errors.findIndex(function (e) {
            return e.errorText && e.errorText.trim().toLowerCase() === lower;
        });

        if (makeError) {
            if (existingIdx >= 0) return false;
            p.errors.push({ errorText: wordText, correction: '', explanation: '' });
            return true;
        } else {
            if (existingIdx < 0) return false;
            p.errors.splice(existingIdx, 1);
            return true;
        }
    }

    function removeErrorByIndex(pIdx, eIdx) {
        var p = state.passages[pIdx];
        if (!p || !Array.isArray(p.errors) || eIdx < 0 || eIdx >= p.errors.length) return;
        p.errors.splice(eIdx, 1);
        commitStageErrorEdits();
        renderInteractiveEditor();
    }

    function updateLiveErrorField(pIdx, eIdx, field, val) {
        var p = state.passages[pIdx];
        if (!p || !Array.isArray(p.errors) || !p.errors[eIdx]) return;
        p.errors[eIdx][field] = val;
        debouncedCommitStageEdits();
    }

    function autoPickErrors() {
        var changed = false;
        state.passages.forEach(function (p, pIdx) {
            var tokens = tokenizePassageText(p.text);
            var existing = new Set();
            (p.errors || []).forEach(function (e) {
                if (e.errorText) existing.add(e.errorText.trim().toLowerCase());
            });
            var wordCount = 0;
            var candidates = [];
            for (var t = 0; t < tokens.length; t++) {
                var tok = tokens[t];
                if (tok.type !== 'word') continue;
                wordCount++;
                if (tok.text.length >= 4 && !existing.has(tok.text.toLowerCase())) {
                    candidates.push(tok);
                }
            }
            if (wordCount === 0 || candidates.length === 0) return;
            var targetCount = Math.max(1, Math.min(4, Math.round(wordCount * 0.14)));
            var step = Math.max(1, Math.floor(candidates.length / targetCount));
            if (!Array.isArray(p.errors)) p.errors = [];
            var picked = 0;
            for (var i = 0; i < candidates.length && picked < targetCount; i += step) {
                var w = candidates[i].text;
                var lw = w.toLowerCase();
                if (existing.has(lw)) continue;
                existing.add(lw);
                p.errors.push({ errorText: w, correction: '', explanation: '' });
                picked += 1;
                changed = true;
            }
        });
        if (changed) {
            commitStageErrorEdits();
            renderInteractiveEditor();
            showToast('Auto-picked target words!', 'wand-2');
        } else {
            showToast('No new words to pick.', 'info');
        }
    }

    function clearAllErrors() {
        var changed = false;
        state.passages.forEach(function (p) {
            if (Array.isArray(p.errors) && p.errors.length > 0) {
                p.errors = [];
                changed = true;
            }
        });
        if (changed) {
            commitStageErrorEdits();
            renderInteractiveEditor();
            showToast('Cleared all marked errors', 'eraser');
        }
    }

    function renderInteractiveEditor() {
        var area = $('interactive-area');
        var statusEl = $('ie-status-text');
        if (!area) return;

        var totalErrors = 0;
        if (!state.passages || state.passages.length === 0) {
            area.innerHTML = '<div class="fx-ie-card text-center py-8 text-sm font-bold text-ink-muted">No passages yet. Paste text on the left and click Build Worksheet!</div>';
            if (statusEl) statusEl.textContent = '0 errors marked';
            return;
        }

        area.innerHTML = state.passages.map(function (p, pIdx) {
            var tokens = tokenizePassageText(p.text);
            var spans = findErrorSpansInText(p.text, p.errors);
            var spanByTokenIdx = {};
            var sIdx = 0;
            for (var tIdx = 0; tIdx < tokens.length && sIdx < spans.length; tIdx++) {
                var tok = tokens[tIdx];
                while (sIdx < spans.length && spans[sIdx].end <= tok.start) sIdx++;
                if (sIdx < spans.length && tok.start >= spans[sIdx].start && tok.end <= spans[sIdx].end) {
                    spanByTokenIdx[tok.index] = spans[sIdx];
                }
            }

            var validErrs = [];
            (p.errors || []).forEach(function (e, eIdx) {
                if (e && e.errorText && e.errorText.trim()) {
                    validErrs.push({ err: e, eIdx: eIdx });
                }
            });
            totalErrors += validErrs.length;

            var wordsHtml = tokens.map(function (tok) {
                var sp = spanByTokenIdx[tok.index];
                if (tok.type === 'word') {
                    if (sp) {
                        return '<button type="button" data-p="' + pIdx + '" data-word="' + escapeHTML(tok.text) + '" data-err-idx="' + sp.errorIndex + '" class="fx-ie-word is-error">' +
                            escapeHTML(tok.text) +
                        '</button>';
                    }
                    return '<button type="button" data-p="' + pIdx + '" data-word="' + escapeHTML(tok.text) + '" class="fx-ie-word">' +
                        escapeHTML(tok.text) +
                    '</button>';
                }
                if (tok.type === 'space') {
                    return tok.text.indexOf('\n') >= 0 ? '<br>' : ' ';
                }
                return '<span class="text-ink-muted">' + escapeHTML(tok.text) + '</span>';
            }).join('');

            var trayHtml = validErrs.length > 0
                ? '<div class="fx-ie-errors-tray">' +
                    validErrs.map(function (item, numIdx) {
                        var e = item.err;
                        var eIdx = item.eIdx;
                        return '<div class="fx-ie-token-wrap">' +
                            '<span class="fx-ie-err-pill"><span>' + (numIdx + 1) + '.</span><span>' + escapeHTML(e.errorText) + '</span></span>' +
                            '<span class="text-xs font-black text-ink-muted">&rarr;</span>' +
                            '<input type="text" class="fx-ie-clue-input" placeholder="Correction..." value="' + escapeHTML(e.correction || '') + '" oninput="App.updateLiveErrorField(' + pIdx + ', ' + eIdx + ', \'correction\', this.value)" />' +
                            '<input type="text" class="fx-ie-clue-input" placeholder="Rule note (opt.)" value="' + escapeHTML(e.explanation || '') + '" oninput="App.updateLiveErrorField(' + pIdx + ', ' + eIdx + ', \'explanation\', this.value)" />' +
                            '<button type="button" onclick="App.removeErrorByIndex(' + pIdx + ', ' + eIdx + ')" class="text-ink-muted hover:text-pink-ink p-1 rounded-lg" title="Remove error"><i data-lucide="x" class="w-4 h-4"></i></button>' +
                        '</div>';
                    }).join('') +
                  '</div>'
                : '';

            var titleHtml = (p.title && String(p.title).trim())
                ? '<span class="font-heading font-bold text-sm uppercase tracking-wider text-ink">' + escapeHTML(p.title.trim()) + '</span>'
                : '';

            return '<div class="fx-ie-card">' +
                '<div class="flex items-center justify-between gap-2 mb-2.5">' +
                    '<div class="flex items-center gap-2">' +
                        '<span class="sticker bg-blue text-on-blue px-2.5 py-0.5 rounded-lg text-[11px] uppercase">Passage #' + (pIdx + 1) + '</span>' +
                        titleHtml +
                    '</div>' +
                    '<span class="text-[11px] font-mono font-extrabold uppercase tracking-wider text-ink-muted">' + validErrs.length + (validErrs.length === 1 ? ' error' : ' errors') + '</span>' +
                '</div>' +
                '<div class="fx-ie-text">' + (wordsHtml || '<span class="text-sm text-ink-muted">Empty passage text.</span>') + '</div>' +
                trayHtml +
            '</div>';
        }).join('');

        refreshIcons(area);
        if (statusEl) {
            statusEl.textContent = totalErrors + (totalErrors === 1 ? ' error marked' : ' errors marked');
        }
    }

    // --- A4 Worksheet Rendering ---
    function renderPassageBodyForPrint(p, sp) {
        var text = String(p.text || '');
        var spans = findErrorSpansInText(text, p.errors);
        if (spans.length === 0) {
            return escapeHTML(text).replace(RE_NEWLINE, '<br>');
        }

        var out = '';
        var cursor = 0;
        spans.forEach(function (s) {
            if (s.start > cursor) {
                out += escapeHTML(text.slice(cursor, s.start)).replace(RE_NEWLINE, '<br>');
            }
            var segment = text.slice(s.start, s.end);
            if (sp.answerKey) {
                var corr = s.error.correction ? s.error.correction : '___';
                out += '<span class="fx-print-error is-key-wrong">' + escapeHTML(segment) + '</span>' +
                    '<span class="fx-print-error-fix">' + escapeHTML(corr) + '</span>';
            } else {
                var styleClass = sp.errorStyle === 'underline'
                    ? 'style-underline'
                    : (sp.errorStyle === 'box' ? 'style-box' : 'style-natural');
                out += '<span class="fx-print-error ' + styleClass + '">' + escapeHTML(segment) + '</span>';
            }
            cursor = s.end;
        });
        if (cursor < text.length) {
            out += escapeHTML(text.slice(cursor)).replace(RE_NEWLINE, '<br>');
        }
        return out;
    }

    function renderWorksheet() {
        var headingEl = $('print-heading');
        var subheadingEl = $('print-subheading');
        var badgeEl = $('print-mode-badge');
        var passagesEl = $('print-passages');
        var cluesEl = $('print-clues-box');
        var sp = state.sheetPrefs;

        applyPrintOrientation();
        if (headingEl) headingEl.textContent = (sp.title && sp.title.trim()) || DEFAULT_SHEET_TITLE;
        if (subheadingEl) subheadingEl.textContent = (sp.subtitle && sp.subtitle.trim()) || DEFAULT_SHEET_SUBTITLE;
        if (badgeEl) {
            badgeEl.hidden = !sp.answerKey;
            badgeEl.classList.toggle('hidden', !sp.answerKey);
        }

        var allClues = [];

        if (passagesEl) {
            passagesEl.className = 'fx-print-passages size-' + (sp.textSize || 'standard');
            if (!state.passages || state.passages.length === 0) {
                passagesEl.innerHTML = '<div class="fx-print-passage"><p class="fx-print-passage-body">No passages yet. Add passages in Quick or Custom mode.</p></div>';
            } else {
                passagesEl.innerHTML = state.passages.map(function (p, pIdx) {
                    var validErrs = (p.errors || []).filter(function (e) { return e.errorText && e.errorText.trim(); });
                    validErrs.forEach(function (e) {
                        if (e.explanation && e.explanation.trim()) {
                            allClues.push({
                                passageNum: pIdx + 1,
                                explanation: e.explanation.trim()
                            });
                        }
                    });

                    var titleHtml = (p.title && String(p.title).trim())
                        ? '<span class="fx-print-passage-title">' + escapeHTML(p.title.trim()) + '</span>'
                        : '';
                    var countBadge = (sp.showErrorCount && validErrs.length > 0)
                        ? '<span class="fx-print-count-badge">' + validErrs.length + ' error' + (validErrs.length === 1 ? '' : 's') + '</span>'
                        : '';

                    var linesHtml = '';
                    if (sp.showLines && validErrs.length > 0) {
                        linesHtml = '<div class="fx-print-correction-lines">' +
                            validErrs.map(function (e) {
                                if (sp.answerKey) {
                                    return '<div class="fx-print-corr-row">' +
                                        '<span class="fx-print-corr-key">' + escapeHTML(e.errorText) + ' &rarr; ' + escapeHTML(e.correction || '___') + '</span>' +
                                    '</div>';
                                }
                                return '<div class="fx-print-corr-row">' +
                                    '<span class="fx-print-corr-blank"></span>' +
                                    '<span>&rarr;</span>' +
                                    '<span class="fx-print-corr-blank"></span>' +
                                '</div>';
                            }).join('') +
                        '</div>';
                    }

                    return '<div class="fx-print-passage">' +
                        '<div class="fx-print-passage-head">' +
                            '<div class="fx-print-passage-head-left">' +
                                '<span class="fx-print-num">' + (pIdx + 1) + '</span>' +
                                titleHtml +
                            '</div>' +
                            countBadge +
                        '</div>' +
                        '<div class="fx-print-passage-body">' + renderPassageBodyForPrint(p, sp) + '</div>' +
                        linesHtml +
                    '</div>';
                }).join('');
            }
        }

        if (cluesEl) {
            if (sp.showClues && allClues.length > 0) {
                cluesEl.classList.remove('hidden');
                cluesEl.innerHTML = '<div class="fx-print-clues-title">Grammar Hints</div>' +
                    '<div class="fx-print-clues-grid">' +
                    allClues.map(function (c) {
                        return '<div><strong>#' + c.passageNum + ':</strong> ' + escapeHTML(c.explanation) + '</div>';
                    }).join('') +
                    '</div>';
            } else {
                cluesEl.classList.add('hidden');
                cluesEl.innerHTML = '';
            }
        }

        syncSheetPrefInputs();
        scheduleFit();
    }

    // --- Quick / Custom Mode Switching ---
    function syncQuickDockVisibility() {
        var consoleEl = $('game-console');
        var quickPanel = $('ws-quick-panel');
        var sidebar = $('sidebar');
        var dockEditQuick = $('ws-dock-edit-quick');
        var isQuick = state.uiMode === 'quick';

        if (consoleEl) {
            consoleEl.classList.toggle('kk-qc-quick', isQuick);
            consoleEl.classList.toggle('kk-qc-custom', !isQuick);
            consoleEl.classList.toggle('kk-quick-collapsed', isQuick && Boolean(state.quickCollapsed));
        }
        if (quickPanel) quickPanel.classList.toggle('hidden', !isQuick || state.quickCollapsed);
        if (sidebar) sidebar.classList.toggle('hidden', isQuick);
        if (dockEditQuick) dockEditQuick.classList.toggle('hidden', !isQuick || !state.quickCollapsed);

        if ($('btn-qc-quick')) $('btn-qc-quick').classList.toggle('active', isQuick);
        if ($('btn-qc-custom')) $('btn-qc-custom').classList.toggle('active', !isQuick);

        setTimeout(scheduleFit, 60);
    }

    function setUiMode(mode, persist) {
        if (mode !== 'quick' && mode !== 'custom') return;
        var prev = state.uiMode;
        if (prev === 'quick' && mode === 'custom') {
            var qInput = $('ws-quick-input');
            if (qInput && qInput.value.trim()) {
                buildFromQuickInput(true);
            }
        } else if (prev === 'custom' && mode === 'quick') {
            if (editorDirty && state.editorPassages.length > 0) {
                state.passages = clonePassages(state.editorPassages);
                editorDirty = false;
                renderWorksheet();
            }
            syncQuickInputFromPassages();
        }

        state.uiMode = mode;
        if (mode === 'quick') state.quickCollapsed = false;
        if (persist !== false) {
            try { localStorage.setItem(UI_MODE_KEY, mode); } catch (e) { /* ignore */ }
        }
        if (mode === 'custom') {
            state.editorPassages = clonePassages(state.passages);
            renderPresets();
            renderEditorList();
        }
        syncQuickDockVisibility();
    }

    function toggleControlPanel(forceHide) {
        var sidebar = $('sidebar');
        if (!sidebar) return;
        if (state.uiMode === 'quick') {
            setUiMode('custom', true);
            return;
        }
        var isMobile = window.innerWidth < 768;
        if (isMobile) {
            sidebar.classList.toggle('hidden', forceHide === true ? true : !sidebar.classList.contains('hidden'));
        } else {
            sidebar.classList.toggle('hidden-panel-desktop', forceHide === true ? true : !sidebar.classList.contains('hidden-panel-desktop'));
        }
        setTimeout(scheduleFit, 220);
    }

    function openQuickEditor() {
        state.quickCollapsed = false;
        setUiMode('quick', true);
    }

    function openCustomSettings() {
        setUiMode('custom', true);
        var sidebar = $('sidebar');
        if (sidebar) {
            sidebar.classList.remove('hidden');
            sidebar.classList.remove('hidden-panel-desktop');
        }
    }

    function toggleDockQuickCustom() {
        if (state.uiMode === 'quick') openCustomSettings();
        else toggleControlPanel();
    }

    function openQuickSetsLibrary() {
        if (setsLib && typeof setsLib.openLibrary === 'function') {
            setsLib.openLibrary();
        }
    }

    function startNewSet() {
        var doNew = function () {
            if (setsLib && typeof setsLib.createNew === 'function') {
                setsLib.createNew();
                return;
            }
            state.setName = 'New Grammar Set';
            resetSheetHeader('', '');
            applyPassages([makeDefaultPassage()], { dirty: false });
            var qInput = $('ws-quick-input');
            if (qInput) qInput.value = '';
            updateQuickCountLabel();
            showToast('Started a new blank set', 'file-plus-2');
        };
        if (state.passages.some(isPassageValid)) {
            openConfirm('Start New Set?', 'Clear the current worksheet and start a fresh blank set?', 'New Set', doNew);
        } else {
            doNew();
        }
    }

    function buildFromQuickInput(silent) {
        var input = $('ws-quick-input');
        if (!input) return false;
        var raw = input.value || '';
        if (!raw.trim()) {
            if (!silent) showToast('Paste or type at least one passage first!', 'alert-circle');
            return false;
        }

        var parsed = parseQuickOrBulkText(raw);
        if (parsed.passages.length === 0) {
            if (!silent) showToast('Could not find any valid passage text.', 'alert-circle');
            return false;
        }

        applyPassages(parsed.passages, { syncQuick: false });

        if (!silent) {
            if (!parsed.hasExplicitMarkers) {
                setStageView('editor');
                showToast('Click words to mark grammar errors!', 'mouse-pointer-click');
            } else {
                setStageView('worksheet');
                showToast('Worksheet updated!', 'file-check-2');
            }
        }
        return true;
    }

    function loadQuickExample() {
        var exampleText = passagesToQuickText(FALLBACK_PASSAGES);
        var input = $('ws-quick-input');
        var currentVal = input ? input.value.trim() : '';
        var applyExample = function () {
            state.setName = 'A1 English Starter';
            applyPassages(FALLBACK_PASSAGES);
            setStageView('worksheet');
            showToast('Loaded example passage!', 'sparkles');
        };

        if (currentVal && currentVal !== exampleText.trim()) {
            openConfirm('Load Example?', 'Replace your current passage text with the A1 example?', 'Load Example', applyExample);
        } else {
            applyExample();
        }
    }

    // --- Custom Sidebar Editor & Presets ---
    function setStudioTab(tab) {
        if (tab !== 'passages' && tab !== 'options') return;
        state.studioTab = tab;
        document.querySelectorAll('[data-fx-tab]').forEach(function (btn) {
            var active = btn.getAttribute('data-fx-tab') === tab;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        if ($('fx-panel-passages')) $('fx-panel-passages').classList.toggle('hidden', tab !== 'passages');
        if ($('fx-panel-options')) $('fx-panel-options').classList.toggle('hidden', tab !== 'options');
    }

    function renderPresets() {
        var container = $('presetChips');
        if (!container) return;
        container.innerHTML = PRESET_META.map(function (pm) {
            return '<button type="button" onclick="App.loadPreset(\'' + pm.key + '\', \'' + escapeHTML(pm.label) + '\')" ' +
                'class="btn-chunky bg-card text-ink px-2.5 py-1 rounded-lg text-[11px] font-bold hover:bg-blue hover:text-on-blue transition-colors">' +
                escapeHTML(pm.label) +
            '</button>';
        }).join('');
    }

    function loadPreset(key, label) {
        var list = state.presets[key];
        if (!Array.isArray(list) || list.length === 0) {
            list = FALLBACK_PASSAGES;
        }
        var apply = function () {
            state.setName = label || key;
            applyPassages(list);
            showToast('Loaded ' + (label || key) + '!', 'sparkles');
        };
        if (state.passages.some(isPassageValid)) {
            openConfirm('Load Quick Pack?', 'Replace current passages with "' + (label || key) + '"?', 'Load Pack', apply);
        } else {
            apply();
        }
    }

    function renderEditorList() {
        var container = $('editorList');
        if (!container) return;
        container.innerHTML = state.editorPassages.map(function (p, pIdx) {
            var errorsHtml = (p.errors || []).map(function (e, eIdx) {
                var matched = isErrorInPassage(p.text, e.errorText);
                var badge = matched === null
                    ? ''
                    : (matched
                        ? '<span class="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-green/15 text-green-ink">Matched</span>'
                        : '<span class="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-pink/15 text-pink-ink">Not in text</span>');
                return '<div class="p-2 rounded-xl bg-canvas border border-line-muted space-y-1.5">' +
                    '<div class="flex items-center gap-1.5">' +
                        '<input type="text" value="' + escapeHTML(e.errorText || '') + '" oninput="App.updateEditorError(' + pIdx + ',' + eIdx + ',\'errorText\',this.value)" placeholder="Wrong word(s)" class="flex-1 min-w-0 px-2 py-1 rounded-lg bg-card border border-line-muted text-xs font-bold text-ink focus:border-pink outline-none" />' +
                        '<span class="text-xs font-black text-ink-muted">&rarr;</span>' +
                        '<input type="text" value="' + escapeHTML(e.correction || '') + '" oninput="App.updateEditorError(' + pIdx + ',' + eIdx + ',\'correction\',this.value)" placeholder="Fix" class="flex-1 min-w-0 px-2 py-1 rounded-lg bg-card border border-line-muted text-xs font-bold text-ink focus:border-green outline-none" />' +
                        '<button type="button" onclick="App.removeEditorError(' + pIdx + ',' + eIdx + ')" class="text-ink-muted hover:text-pink-ink p-1" title="Remove error"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>' +
                    '</div>' +
                    '<div class="flex items-center gap-1.5">' +
                        '<input type="text" value="' + escapeHTML(e.explanation || '') + '" oninput="App.updateEditorError(' + pIdx + ',' + eIdx + ',\'explanation\',this.value)" placeholder="Grammar clue (optional)" class="flex-1 min-w-0 px-2 py-1 rounded-lg bg-card border border-line-muted text-[11px] font-semibold text-ink focus:border-blue outline-none" />' +
                        badge +
                    '</div>' +
                '</div>';
            }).join('');

            return '<div class="p-3 rounded-2xl bg-card border-2 border-line shadow-hard-sm space-y-2.5">' +
                '<div class="flex items-center gap-2">' +
                    '<span class="w-6 h-6 rounded-lg bg-blue text-on-blue text-xs font-heading font-bold flex items-center justify-center shrink-0">' + (pIdx + 1) + '</span>' +
                    '<input type="text" value="' + escapeHTML(p.title || '') + '" oninput="App.updateEditorField(' + pIdx + ',\'title\',this.value)" placeholder="Passage title..." class="flex-1 min-w-0 bg-transparent border-b border-line-muted focus:border-orange outline-none font-heading text-sm font-bold text-ink" />' +
                    '<button type="button" onclick="App.deletePassage(' + pIdx + ')" class="text-ink-muted hover:text-pink-ink p-1" title="Delete passage"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>' +
                '</div>' +
                '<textarea rows="3" oninput="App.updateEditorField(' + pIdx + ',\'text\',this.value)" placeholder="Passage text..." class="w-full px-2.5 py-2 rounded-xl bg-canvas border border-line-muted text-xs font-semibold text-ink focus:border-orange outline-none resize-none">' + escapeHTML(p.text || '') + '</textarea>' +
                '<div class="space-y-1.5">' + errorsHtml + '</div>' +
                '<button type="button" onclick="App.addEditorError(' + pIdx + ')" class="text-[11px] font-extrabold uppercase tracking-wider text-pink-ink hover:underline flex items-center gap-1">' +
                    '<i data-lucide="plus" class="w-3 h-3"></i> Add Error' +
                '</button>' +
            '</div>';
        }).join('');
        refreshIcons(container);
    }

    function updateEditorField(pIdx, field, val) {
        if (!state.editorPassages[pIdx]) return;
        state.editorPassages[pIdx][field] = val;
        editorDirty = true;
    }

    function updateEditorError(pIdx, eIdx, field, val) {
        if (!state.editorPassages[pIdx] || !state.editorPassages[pIdx].errors[eIdx]) return;
        state.editorPassages[pIdx].errors[eIdx][field] = val;
        editorDirty = true;
    }

    function addEditorError(pIdx) {
        if (!state.editorPassages[pIdx]) return;
        if (!Array.isArray(state.editorPassages[pIdx].errors)) state.editorPassages[pIdx].errors = [];
        state.editorPassages[pIdx].errors.push({ errorText: '', correction: '', explanation: '' });
        editorDirty = true;
        renderEditorList();
    }

    function removeEditorError(pIdx, eIdx) {
        if (!state.editorPassages[pIdx] || !Array.isArray(state.editorPassages[pIdx].errors)) return;
        state.editorPassages[pIdx].errors.splice(eIdx, 1);
        editorDirty = true;
        renderEditorList();
    }

    function addNewPassage() {
        state.editorPassages.push(makeDefaultPassage());
        editorDirty = true;
        renderEditorList();
    }

    function deletePassage(pIdx) {
        if (state.editorPassages.length <= 1) {
            state.editorPassages[0] = makeDefaultPassage();
        } else {
            state.editorPassages.splice(pIdx, 1);
        }
        editorDirty = true;
        renderEditorList();
    }

    function saveAllPassages() {
        applyPassages(state.editorPassages);
        setStageView('worksheet');
        showToast('Worksheet updated!', 'check');
    }

    // --- Sheet Options ---
    function updateSheetPref(key, val) {
        state.sheetPrefs[key] = val;
        saveSheetPrefs();
        renderWorksheet();
    }

    function setSheetClueMode(mode) {
        if (mode === 'lines') {
            state.sheetPrefs.showLines = true;
            state.sheetPrefs.showClues = false;
        } else if (mode === 'clues') {
            state.sheetPrefs.showLines = false;
            state.sheetPrefs.showClues = true;
        } else if (mode === 'both') {
            state.sheetPrefs.showLines = true;
            state.sheetPrefs.showClues = true;
        } else {
            state.sheetPrefs.showLines = false;
            state.sheetPrefs.showClues = false;
        }
        saveSheetPrefs();
        renderWorksheet();
    }

    function toggleSheetLines() {
        state.sheetPrefs.showLines = !state.sheetPrefs.showLines;
        saveSheetPrefs();
        renderWorksheet();
    }

    function toggleSheetClues() {
        state.sheetPrefs.showClues = !state.sheetPrefs.showClues;
        saveSheetPrefs();
        renderWorksheet();
    }

    function toggleOrientation() {
        updateSheetPref('orientation', state.sheetPrefs.orientation === 'landscape' ? 'portrait' : 'landscape');
    }

    function toggleWorksheetAnswerKey() {
        state.sheetPrefs.answerKey = !state.sheetPrefs.answerKey;
        saveSheetPrefs();
        renderWorksheet();
    }

    // --- Bulk Import ---
    function ensureBulkModal() {
        if (bulkModal || !window.KlassKitBulkImport) return bulkModal;
        bulkModal = window.KlassKitBulkImport.create({
            id: 'fix-em-bulk-import',
            title: 'Paste Passages',
            subtitle: 'Grammar error-hunt passages — copy AI template or paste below',
            accentColor: 'orange',
            unitLabel: 'passage',
            unitLabelPlural: 'passages',
            confirmText: 'Import Passages',
            guideItems: [
                { label: 'Passage Title', syntax: '## My Daily Routine', color: 'orange', desc: 'Optional title for the passage.' },
                { label: 'CEFR Level', syntax: '@A1 … @B2+', color: 'blue', desc: 'Optional level tag.' },
                { label: 'Passage & Errors', syntax: 'I gets up at 7.\n- gets up = get up\n> Rule note', color: 'green', desc: 'Wrong word = correction, plus optional > rule note.' }
            ],
            tips: [
                '<strong>Separator:</strong> Leave a blank line or write <code>---</code> between passages.',
                '<strong>Inline option:</strong> You can also write <code>[gets up=get up|note]</code> directly in text.'
            ],
            placeholder: '## My Daily Routine\n@A1\nEvery day, I gets up at 7:00 AM.\n- gets up = get up\n> Use base verb with "I".',
            template: '## Passage Title\n@A1\nWrite your reading passage with grammar errors here.\n- wrong word = right word\n> Short grammar explanation.',
            sample: '## My Daily Routine\n@A1\nEvery day, I gets up at 7:00 AM. My brother like milk.\n- gets up = get up\n> Use base verb with "I".\n- like = likes\n> Add -s for third-person singular.',
            parse: parseQuickOrBulkText,
            onImport: function (result) {
                var imported = (result && result.passages) ? result.passages : [];
                if (imported.length === 0) return;
                resetSheetHeader(result && result.title, result && result.subtitle);
                applyPassages(imported);
                setStageView('worksheet');
                showToast('Imported ' + state.passages.length + ' passage(s)!', 'file-up');
            }
        });
        return bulkModal;
    }

    function openBulkImport() {
        var modal = ensureBulkModal();
        if (modal && typeof modal.open === 'function') modal.open();
    }

    // --- Export / Import / Reset ---
    function exportJSON() {
        var data = getFixEmWorkspace();
        var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'fixem-worksheet-set.json';
        a.click();
        URL.revokeObjectURL(a.href);
    }

    function importJSON(e) {
        var file = e.target && e.target.files && e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function (ev) {
            try {
                var parsed = JSON.parse(ev.target.result);
                var list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.passages) ? parsed.passages : []);
                if (list.length === 0) {
                    showToast('No passages found in JSON file.', 'alert-circle');
                    return;
                }
                state.setName = parsed.name || 'Imported Set';
                applyPassages(list);
                showToast('Imported JSON set!', 'upload');
            } catch (err) {
                showToast('Invalid JSON file.', 'alert-circle');
            }
        };
        reader.readAsText(file);
        e.target.value = '';
    }

    function promptResetData() {
        openConfirm('Reset Passages?', 'Restore the default A1 English Starter passage?', 'Reset', function () {
            state.setName = 'A1 English Starter';
            applyPassages(FALLBACK_PASSAGES);
            showToast('Restored default passage.', 'rotate-ccw');
        });
    }

    // --- Global Events ---
    var debouncedQuickCount = debounce(updateQuickCountLabel, 120);

    function bindGlobalEvents() {
        var qInput = $('ws-quick-input');
        if (qInput) {
            qInput.addEventListener('input', debouncedQuickCount);
            qInput.addEventListener('keydown', function (e) {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    buildFromQuickInput(false);
                }
            });
        }
        if ($('ws-quick-build-btn')) {
            $('ws-quick-build-btn').addEventListener('click', function () {
                buildFromQuickInput(false);
            });
        }
        if ($('ws-quick-collapse-btn')) {
            $('ws-quick-collapse-btn').addEventListener('click', function () {
                state.quickCollapsed = true;
                syncQuickDockVisibility();
            });
        }

        // Direct Interactive Editor: click or click-and-drag across words to toggle errors
        var ieArea = $('interactive-area');
        if (ieArea) {
            var dragTargetState = null;
            var dragChanged = false;

            var applyPaintOnEl = function (btn) {
                var pIdx = parseInt(btn.getAttribute('data-p'), 10);
                var word = btn.getAttribute('data-word');
                if (isNaN(pIdx) || !word) return;
                if (toggleWordError(pIdx, word, dragTargetState)) {
                    btn.classList.toggle('is-error', dragTargetState);
                    dragChanged = true;
                }
            };

            ieArea.addEventListener('pointerdown', function (e) {
                var btn = e.target && e.target.closest ? e.target.closest('.fx-ie-word') : null;
                if (!btn) return;
                e.preventDefault();
                dragTargetState = !btn.classList.contains('is-error');
                dragChanged = false;
                ieArea.classList.add('painting');
                applyPaintOnEl(btn);
            });

            ieArea.addEventListener('pointerover', function (e) {
                if (dragTargetState === null) return;
                var btn = e.target && e.target.closest ? e.target.closest('.fx-ie-word') : null;
                if (btn) applyPaintOnEl(btn);
            });

            var finishPaint = function () {
                if (dragTargetState === null) return;
                dragTargetState = null;
                ieArea.classList.remove('painting');
                if (dragChanged) {
                    dragChanged = false;
                    commitStageErrorEdits();
                    renderInteractiveEditor();
                }
            };

            window.addEventListener('pointerup', finishPaint);
            window.addEventListener('pointercancel', finishPaint);
        }

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && $('confirmModal') && $('confirmModal').classList.contains('open')) {
                cancelConfirm();
            }
        });
    }

    async function init() {
        loadSheetPrefs();
        syncThemeIcon();
        bindGlobalEvents();
        initWorksheetScaler();

        var savedUiMode = 'quick';
        try {
            var stored = localStorage.getItem(UI_MODE_KEY);
            if (stored === 'custom' || stored === 'quick') savedUiMode = stored;
        } catch (e) { /* ignore */ }
        setUiMode(savedUiMode, false);
        refreshIcons();

        if (typeof window.requireAuth === 'function') {
            await window.requireAuth();
        }

        try {
            var res = await fetch(PRESETS_URL);
            if (res.ok) state.presets = await res.json();
        } catch (e) {
            state.presets = {};
        }

        var initialPassages = Array.isArray(state.presets.a1_english) && state.presets.a1_english.length > 0
            ? state.presets.a1_english
            : FALLBACK_PASSAGES;
        applyPassages(initialPassages, { dirty: false });
        renderPresets();

        if (initSetsLibrary()) {
            isHydrating = true;
            try {
                var boot = setsLib.initLocal();
                if (boot && boot.workspace) {
                    await applyFixEmWorkspace(boot.workspace);
                }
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
        setUiMode: setUiMode,
        setStageView: setStageView,
        setStudioTab: setStudioTab,
        toggleControlPanel: toggleControlPanel,
        openQuickEditor: openQuickEditor,
        openCustomSettings: openCustomSettings,
        toggleDockQuickCustom: toggleDockQuickCustom,
        openQuickSetsLibrary: openQuickSetsLibrary,
        startNewSet: startNewSet,
        loadQuickExample: loadQuickExample,
        openBulkImport: openBulkImport,
        loadPreset: loadPreset,
        addNewPassage: addNewPassage,
        deletePassage: deletePassage,
        updateEditorField: updateEditorField,
        updateEditorError: updateEditorError,
        addEditorError: addEditorError,
        removeEditorError: removeEditorError,
        saveAllPassages: saveAllPassages,
        autoPickErrors: autoPickErrors,
        clearAllErrors: clearAllErrors,
        removeErrorByIndex: removeErrorByIndex,
        updateLiveErrorField: updateLiveErrorField,
        updateSheetPref: updateSheetPref,
        setSheetClueMode: setSheetClueMode,
        toggleSheetLines: toggleSheetLines,
        toggleSheetClues: toggleSheetClues,
        toggleOrientation: toggleOrientation,
        toggleWorksheetAnswerKey: toggleWorksheetAnswerKey,
        exportJSON: exportJSON,
        importJSON: importJSON,
        promptResetData: promptResetData,
        cancelConfirm: cancelConfirm,
        executeConfirm: executeConfirm,
        _getState: function () { return state; }
    };

    document.addEventListener('DOMContentLoaded', function () {
        init();
    });
})();
